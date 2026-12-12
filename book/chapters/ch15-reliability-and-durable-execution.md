# Chapter 15: Reliability and durable execution

## Before you read

Think of the longest agent run your system has performed and ask what happens to it if the host process is killed at the worst possible moment, halfway through a tool call that sends something to a customer. Predict, before reading on, whether your system would resume, restart from the top, or silently lose the run, and whether any outside effect would happen twice.

## Why this matters

A short agent run finishes in seconds and can be retried from the top without much thought. A long run is a different kind of object. It may last many minutes or hours, call dozens of tools, wait for a person, and touch the outside world at many points. Over that window processes are killed by deploys, containers are rescheduled, providers return server errors, tools hang, sockets are reset and users close tabs. The question is never whether a run will be interrupted. The question is what happens to the work already done and to the side effects already caused.

The characteristic failure is easy to describe. A long research and outreach agent is killed mid-run by a routine deploy. The job queue notices the missing worker and retries the whole job from the beginning. The new attempt repeats the model calls it already paid for, re-sends the emails it had already sent, and files a second set of tickets. Nothing about the model's behavior was wrong. The harness had no memory of what the run had already done, so it could not tell the difference between a fresh start and a resumption.

Reliability engineering for agents is mostly ordinary distributed-systems engineering applied to a new kind of workload: logs, idempotence, leases, timeouts, retries with limits, and tests that inject faults. What is new is that the central component, the model, is a nondeterministic remote operation whose output cannot be regenerated identically, which changes how replay has to work, and that the model's choices decide which side effects exist at all.

In this chapter:

- Why restarting from scratch is unsafe for runs with side effects, and how to classify tools so each class gets the right recovery rule.
- How idempotency keys, outbox records and effect ledgers turn at-least-once delivery into effectively-once outcomes.
- How checkpoints and event-sourced run logs work, and the ordering rule that makes crash recovery decidable.
- How to choose between a durable workflow engine and a small homegrown design, and what each leaves for the team to own.
- Deadlines, retries, cancellation, leases and fencing, and how to stop retry layers from multiplying.
- Fault injection and chaos testing for resumable agents, and the reliability metrics worth tracking.

Observability that makes resumed runs visible is covered in Chapter 14. The agent loop being made durable is described in Chapter 3, the structured error design that feeds failures back to the model in Chapter 8, workflow engines as a pattern in Chapter 9, human approval pauses in Chapter 17, and cost ceilings in Chapter 18.

## Why long runs break

Long runs fail for mundane reasons, and the design response is to make interruption a normal event rather than an exception.

### The shape of an interruption

Four classes of interruption account for most real incidents. Infrastructure events kill workers: deploys, autoscaling, node eviction, out-of-memory kills and host failures. Dependency failures return errors or never return at all: rate limits, server errors, expired credentials, a tool that hangs on a slow network call. Human events change the situation: a user cancels, closes a browser, edits the request or fails to answer an approval for two days. Budget events stop the run on purpose: a step limit, a token ceiling, a wall-clock deadline.

Only the first class is a surprise in the sense that the harness did not choose it, but all four share one property: the run stops at an arbitrary point between two operations, or inside one. Reliable design therefore starts by enumerating what operations a run consists of and asking, for each boundary, what state exists on disk and what has already happened in the world.

A useful habit is to write the interruption table for a run as a list of crash points. For a three-step run (call model, send email, record result) there are at least five points: before the model call, after the model call but before the send, during the send, after the send but before the record, and after the record. Each point needs a defined recovery. The third and fourth are where most incidents live, because the harness cannot know whether the send took effect.

### Why restarting from scratch fails

Restarting from the top fails for two distinct reasons. It repeats cost: model calls are paid for again, and long retrieval or analysis steps are redone. That is an annoyance. The serious reason is that it repeats side effects: the emails, payments, tickets, record updates and file writes that already happened. An agent that is safe to run once is not automatically safe to run twice, and the model will not necessarily choose the same actions the second time, so the second run may do something different in addition to the repeat.

This second point is specific to agents. In a classical batch job, a re-run executes the same code path and produces the same effect sequence, so deduplication can be keyed on position. A re-run of an agent regenerates its decisions, and a regenerated plan may send a similar but not identical email, create a ticket with a slightly different title, or take an additional action it skipped the first time. The duplicate is not a copy. It is a near-copy that defeats naive deduplication.

The conclusion is that resumption must reuse recorded decisions and recorded results instead of regenerating them. The rest of the chapter is the machinery for that.

**Takeaway.** Interruption is certain, and a restart that regenerates model decisions can cause near-duplicate side effects, so a run must be a recoverable record rather than a fragile process.

## Classifying tools by what a retry does

Reliability design begins with a classification of every tool, because the correct recovery action depends entirely on what repeating the call would do.

### Read, idempotent write and non-idempotent write

Three classes cover nearly every tool. A **read** has no external effect, so repeating it is always safe, though it may return different data. An **idempotent write** produces the same end state when applied twice with the same inputs, for example setting a field to a value, upserting by a natural key, or creating a resource with a client-supplied identifier. A **non-idempotent write** changes the world a little more each time it is applied: sending a message, charging a card, appending a row, creating a ticket without a deduplication key, triggering a deployment.

The classification should be stored with the tool definition, next to its schema, so the harness can enforce policy mechanically. A registry entry might carry fields such as the effect class, whether the target supports an idempotency key, the timeout, and the retry budget. Recovery, approval gating and chaos tests all read it.

### Recovery rules per class

Once classified, recovery becomes a lookup. For a read, resume by simply rerunning it, or better, by reading the recorded result if one exists. For an idempotent write, resume by repeating the call with the same key, because the target absorbs the duplicate. For a non-idempotent write that the target can deduplicate, supply an idempotency key and treat it as idempotent from then on. For a non-idempotent write that cannot be deduplicated, the harness must look for evidence of the effect before repeating: query the target for a message with that correlation identifier, check the ledger, or ask a person.

The hardest class is the last. If there is no key, no query surface, and no human available, the safe default is to stop and mark the run as needing review rather than guess. A stuck run costs a ticket. A guessed repeat can cost a customer relationship.

| Tool class | Example | Repeat is safe? | Resume rule |
|---|---|---|---|
| Read | search, fetch record | Yes | Use recorded result, or rerun |
| Idempotent write | set field, upsert by key | Yes, with same inputs | Repeat with same key |
| Non-idempotent write with dedup support | payment with idempotency key | Yes, if key reused | Repeat with same derived key |
| Non-idempotent write without dedup | send email through a plain relay | No | Check for evidence, else halt for review |

**Takeaway.** Classify every tool as read, idempotent write or non-idempotent write and store the class with the definition, since every recovery decision is a lookup on that class.

## Idempotency and the exactly-once illusion

Networks offer at-most-once or at-least-once delivery, and exactly-once outcomes are built by combining at-least-once retries with idempotent receivers.

### The timeout trap

The classic trap is the timeout. A caller sends a request and receives no response. Either the request never arrived, or it arrived and took effect and the response was lost, or it is still executing. The caller cannot distinguish these cases. If it retries blindly, a payment may be charged twice. If it gives up blindly, a payment may be lost. Neither choice is safe without extra information.

The extra information is supplied by making the operation idempotent. With an idempotency key, the receiving service records the key with the outcome of the first application and returns the stored outcome for any later request with the same key. The caller can then retry freely until it receives a definite answer. This converts an undecidable situation into a decidable one, at the cost of the receiver storing keys for some retention window.

### Deriving keys correctly

A key should be stable across retries of the same logical action and different across different actions. A workable derivation is the run identifier, the step index within the run, and a hash of the canonicalized arguments. Because the step index and arguments come from the recorded event log rather than from regenerated model output, a resumed run produces the same key for the same step.

The error to avoid is deriving the key from the model's free text. If the model rephrases an email subject on the second attempt, a key built from the raw output changes, and the duplicate passes straight through. Keys come from structured step identity and canonicalized arguments, never from prose.

```python
import hashlib, json

def effect_key(run_id: str, step: int, tool: str, args: dict) -> str:
    # canonical form: sorted keys, no whitespace, so equal args hash equally
    canon = json.dumps(args, sort_keys=True, separators=(",", ":"))
    digest = hashlib.sha256(canon.encode()).hexdigest()[:16]
    return f"{run_id}:{step}:{tool}:{digest}"
```

### The outbox pattern and the effect ledger

When the target system offers no idempotency support, the caller builds it. The **outbox** pattern writes an intent record before the call, performs the call, then marks the record complete. After a crash, a record in the intent state means the outcome is unknown, and the recovery path runs: query the target for evidence, or escalate. A record marked complete is never repeated.

An **effect ledger** generalizes this. It is a table of every external effect the run has caused, keyed by the effect key, with status, timestamps, and the target's response or reference identifier. The ledger serves three purposes at once. It enforces deduplication inside the harness, it supports audit questions such as which emails did this run send, and it is the data source for chaos tests that assert no key produced two effects.

**Takeaway.** Exactly-once outcomes come from at-least-once retries plus idempotent receivers, with keys derived from structured step identity and an effect ledger that records the intent before the call.

## Checkpointing and event-sourced runs

A run is recoverable if its decisions and results are persisted in an order that lets a fresh process decide, at every possible crash point, what to do next.

### What a checkpoint contains

A checkpoint stores enough state to continue. For an agent this is the message history, the step counter, accumulated budget usage (tokens, tool calls, elapsed time), the pending tool calls, the effect ledger, and the configuration the run started with, including the model identifier, the prompt version and the tool definitions in force. That last item matters: if a prompt or tool changes while a run is paused for two days, the resumed run must either continue under the version it began with or be deliberately migrated.

There are two broad ways to persist this. A **snapshot** design writes the full state after each step. It is simple to reason about, and storage cost grows with history length times step count unless snapshots are incremental. An **event-sourced** design appends events to an immutable log: model response received, tool call requested, tool call started, tool result recorded, budget updated, run cancelled. State is rebuilt by folding the log. This costs more design effort but yields replay, audit and debugging from one artifact, and it matches how traces are already structured (see Chapter 14).

### The ordering rule

The rule that makes recovery decidable is short. Persist the model's decision and the tool's intent before executing. Persist the result immediately after. If the process dies between, the fresh process finds an intent without a result and runs the recovery path for that tool's class. If the system only checkpointed after results, a crash during a tool call would leave no trace that the call was attempted, and the harness could not tell whether it ran.

```mermaid
sequenceDiagram
    participant H as Harness
    participant L as Run log
    participant M as Model
    participant T as Tool target
    H->>M: messages so far
    M-->>H: decision to call tool X
    H->>L: append intent with key
    H->>T: execute with key
    T-->>H: result
    H->>L: append result
    H->>M: messages plus result
```

Each arrow into the log is a durable write, and each durable write is a place where a crash is survivable. The window of ambiguity is exactly the span between the intent append and the result append, and recovery logic exists to resolve that window.

### Replay on resume

On resume, the harness must not call the model again for steps already in the log. It rebuilds the message list from recorded model responses and recorded tool results and continues from the first unrecorded step. Because model outputs are read from the log instead of regenerated, replay up to the frontier is deterministic: the harness reconstructs exactly the state the original run had at the crash point, which also makes failures reproducible: the same log can be replayed in a debugger.

Two cautions apply. First, a run that is resumed still pays for the model call at the frontier, the first unrecorded step, and that call sees the full history, so it may decide differently than a counterfactual uninterrupted run would have. That is acceptable, since the history is identical and the decision is made fresh. Second, replay is only deterministic for the model side if the log stores raw responses, including tool call arguments, not summaries. Store the raw payloads, perhaps compressed, and reconstruct from those.

**Takeaway.** Record intent before the effect and the result right after it, replay recorded model output on resume, and treat the log as a versioned interface.

## Durable engines versus homegrown

Whether to adopt a workflow engine or build a small run store depends on how long runs last, how many dependencies they wait on, and how much operational surface the team can own.

### What a durable engine provides

A durable workflow engine persists each step, retries with backoff, supports timers and external signals, and resumes after worker death by replaying history. The programming model usually requires orchestration code to be deterministic, so that replay reaches the same state, which means nondeterministic operations such as model calls, clock reads, random numbers and network access must be wrapped as recorded activities whose results are stored. This maps well to agents: a model call is an activity, a tool call is an activity, and the loop is the orchestration function.

The benefits are timers that survive restarts, cheap waiting for human approval, visibility into stuck runs, and tested retry and lease behavior. The costs are a restrictive programming model, a deployment dependency that has its own operations and upgrade story, limits on history size per run that long agent loops can approach, and the discipline of versioning orchestration code so in-flight runs replay correctly. Details differ between engines and between versions of the same engine, so the current documentation of whatever is under evaluation is the authority, not this chapter.

### What a homegrown design involves

For a single service with moderate scale and runs of minutes, a small design is reasonable: a runs table with status, lease owner and lease expiry, and an events table with an append-only sequence per run. A worker claims a run by atomically updating the lease, executes steps appending events, and renews the lease on a heartbeat. A reaper process finds runs whose leases expired and makes them claimable again.

The team then owns the hard parts: lease expiry races, double-claimed runs, poison runs that crash every worker, migration of in-flight state when the schema changes, backpressure under load, and the debugging tools. These are well-understood problems, but they are bugs the team writes and fixes, and each takes a few real incidents to get right.

### Choosing

The decision turns on the shape of the problem. If runs last minutes, a queue and a relational database already exist, and the effect surface is small, the small version is proportionate. If runs last hours or days, wait on people or timers, fan out into many subtasks, or need strong visibility into stuck runs, an engine pays for itself quickly. 

Whichever is chosen, keep the agent loop itself an ordinary function that takes recorded history and returns the next action. That keeps the core testable without infrastructure and lets the team move between the two approaches later. 

| Dimension | Durable engine | Homegrown run store |
|---|---|---|
| Time to first working version | Slower, learn the model | Faster for a narrow case |
| Long waits and timers | Native | Must be built |
| Operational surface | Another system to run | Own schema and reaper |
| Visibility into stuck runs | Usually built in | Must be built |
| Programming constraints | Determinism rules | Few |

**Takeaway.** Match the mechanism to the run: a small run store suits minutes-long single-service runs, an engine suits long, waiting or fan-out runs, and the loop stays a plain function either way.

## Deadlines, retries, cancellation and zombies

A reliable harness bounds every wait, owns every retry, and stops cleanly at defined boundaries.

### Deadlines and retry classes

Every call needs a deadline. Per-call timeouts on model requests and tool calls prevent a hung dependency from holding a worker indefinitely, and a wall-clock budget on the whole run bounds total exposure. Deadlines should nest: the tool timeout must be shorter than the step timeout, which must be shorter than the run budget, or an outer layer will cut off work that an inner layer is still waiting on.

Failures split into **retryable** and **terminal**. Timeouts, connection resets, rate limits and server errors are retryable, usually with exponential backoff, jitter and a small attempt cap. Validation errors, authorization failures and "not found" for a required resource are terminal, and retrying them wastes budget. A rate limit response that carries a wait hint should be honored rather than guessed around.

### One owner per retry class

Retries stack. If the harness retries a tool three times, the model re-attempts the tool call up to three times after seeing an error, and the job queue retries the whole run three times, one broken dependency produces 3 x 3 x 3 = 27 attempts, each of which may bill tokens and hit a struggling service. The remedy is to assign each class of retry to exactly one layer and document it.

A sensible allocation: the harness owns transient infrastructure failures, invisible to the model, with a tight cap. The model owns argument and strategy errors, which it sees as structured error messages (see Chapter 8). The queue owns whole-run recovery after worker death, and resumes from the log instead of restarting. A **circuit breaker** wraps flaky dependencies so that after repeated failures calls stop for a cooling period, which protects the dependency and fails fast for the run.

### Cancellation

Cancellation must be cooperative and visible. When a user cancels or a budget trips, the loop stops at the next safe boundary, records a terminal status with the reason, and releases held resources. A cancelled run must not execute tool calls queued from its last model response, which is a common bug: the model returned three parallel calls, the user cancelled after the first started, and the other two still fire.

Long tools should accept a cancellation signal so they can stop mid-flight. For writes that already happened, cancellation does not undo them. Define **compensating actions** explicitly, such as a refund for a charge or a deletion for a created resource, record whether they ran, and be honest in the terminal status about what was and was not completed.

### Leases, heartbeats and fencing

A **zombie run** is recorded as active while its worker is gone. Leases prevent this: a worker claims a run for a short period and renews it with heartbeats, and if the lease expires another worker may claim the run and resume from the log.

The subtle hazard is the opposite case, a worker that is slow but not dead. It may pause for garbage collection or a network partition, lose its lease, and then wake up and continue, so two workers believe they own the run. The defense is **fencing**: each claim increments a monotonically increasing token, and every side effect checks that the token it holds is still current, ideally at the target or at least at the ledger. An action carrying a stale token is rejected.

```mermaid
stateDiagram-v2
    [*] --> Queued
    Queued --> Claimed: worker takes lease
    Claimed --> Running: heartbeat ok
    Running --> Running: step recorded
    Running --> Claimed: lease expired
    Running --> Waiting: awaiting human or timer
    Waiting --> Claimed: signal arrives
    Running --> Done: success
    Running --> Failed: terminal error
    Running --> Cancelled: user or budget
    Claimed --> Quarantined: repeated worker crashes
    Done --> [*]
    Failed --> [*]
    Cancelled --> [*]
    Quarantined --> [*]
```

The quarantine state handles **poison runs**: a run whose payload crashes every worker that touches it. A counter of claims without progress moves such a run aside for human review before it takes down the fleet.

**Takeaway.** Bound every wait, assign each retry class to one owner, stop cooperatively, and use leases with fencing tokens so a slow worker cannot act after losing the run.

## Failure semantics inside the loop

Not every failure belongs to the harness, and sending the right failures to the right layer is a design decision rather than an implementation detail.

### Three destinations for a failure

A failure can be absorbed, shown to the model, or escalated. A transient fault such as a connection reset should be retried by the harness and never appear in the transcript, because showing it invites the model to improvise around something that will heal itself. A correctable fault, such as a validation error with a clear message, should reach the model as a structured result so it can fix its arguments. A permanent fault, such as a revoked permission or a dependency that is down after the breaker opened, should reach the model as a clear, final failure, so it can choose another route or stop and report, and it should also reach the operators.

The distinction between these destinations is the same as the distinction between retryable and terminal, with one addition: terminal failures still need a message the model can act on. A bare exception string leads to confused behavior. A message that states what failed, whether retrying can help, and what alternatives exist leads to a sensible next step.

### Degraded modes and failover

Plan the degraded path before it is needed. When the primary model is unavailable, the options are to fail over to a second model, queue the run until recovery, or return an honest failure. Each has costs. Failover changes behavior: a different model may format tool calls differently, follow instructions differently, or fail on cases the primary handled, so the fallback must be evaluated against the same evals as the primary before it is trusted (see Chapter 13). Queuing preserves quality and costs latency. An honest failure preserves safety and costs the task.

### Bounds for the unattended run

An unattended run needs hard bounds on steps, cost and time, enforced in code the model cannot override, because a model stuck in a loop will not reliably notice it is stuck.

```python
def should_stop(run) -> str | None:
    if run.steps >= run.limits.max_steps:
        return "step_budget"
    if run.elapsed() >= run.limits.wall_clock:
        return "deadline"
    if run.tokens_used >= run.limits.max_tokens:
        return "token_budget"
    recent = run.last_tool_calls(4)
    if len(recent) == 4 and len({c.canonical() for c in recent}) == 1:
        return "repeated_call"
    return None
```

**Takeaway.** Absorb transient faults in the harness, show correctable faults to the model, escalate permanent ones, and enforce hard step, cost and time bounds in code.

## Testing reliability: fault injection and chaos

A durability design that has never been crashed on purpose should be assumed to be broken.

### The deterministic harness for crash tests

Chaos testing for agents needs determinism, which real models do not offer, so the test uses a scripted model that returns a fixed sequence of decisions, and a fake tool backend that records every effect with its idempotency key. The backend fails the test if any key produces two effects. With these in place, a crash can be injected at a chosen point, a fresh process started, the run resumed from storage, and the outcome compared with an uninterrupted run.

Three assertions define success after each injected crash. The final set of effects equals the effects of an uninterrupted run. No key was applied twice. The resumed run reports the same terminal status. 

### Where to crash

Crash at every step boundary, which is the easy case, and also inside a tool call between intent and result, which is where bugs hide. The scripted backend can be configured so that a given call takes effect and then the process dies before the result is recorded, and, separately, so that it dies before the effect. Both must recover correctly.

Add the crash points that laptop tests rarely cover: lease expiry during a slow tool, two workers claiming one run, a duplicate message from the queue, a model response arriving after cancellation, a log write that fails, and a resume after the tool definitions changed. Each is cheap to simulate against the same fake backend.

Randomized crash placement over many seeds finds ordering bugs that a handful of manual kills miss. A few hundred iterations is a reasonable starting scale for a suite, though that is a rule of thumb for the team's own calibration, not a threshold with statistical backing. Record the seed of every failure so it can be replayed.

### Reliability metrics

Measure reliability as rates, in the way Chapter 12 treats quality. Useful measures include the share of runs that complete after at least one interruption, the share that resume without duplicate effects, the time from crash to resumed progress, the lease-expiry rate, the quarantine rate, and the share of runs ending in each terminal status. Tag resumed runs in traces so their cost and outcomes can be compared with uninterrupted runs. A rising duplicate-effect count is an incident regardless of anything else.

**Takeaway.** Test durability with a scripted model, a fake backend that detects duplicate keys, and random crashes inside tool calls, then track resume and duplicate rates in production.

## Design decisions and trade-offs

| Decision | Options | Choose when | Cost or risk |
|---|---|---|---|
| Persistence model | Snapshot per step; event-sourced log | Snapshot for short runs and small state; event log when audit, replay or long histories matter | Snapshots grow and lose history; event logs need schema versioning and folding code |
| Orchestration | Durable engine; homegrown run store; plain queue | Engine for hours-long or waiting runs; run store for minutes-long single service; plain queue only if runs are safe to restart | Engine adds a platform and determinism rules; run store adds owned bugs; plain queue risks duplicate effects |
| Effect safety | Provider idempotency keys; outbox with evidence check; human check | Keys where supported; outbox where a query surface exists; human where neither | Keys expire; outbox needs a reliable evidence query; human review adds latency |
| Retry ownership | Harness only; model only; queue only; layered with caps | Layered with one owner per class and a global attempt budget | Unowned layers multiply attempts and cost |
| Degraded mode | Failover model; queue; honest failure | Failover when the fallback is evaluated; queue when latency is tolerable; failure when correctness dominates | Failover shifts behavior; queue grows backlog; failure loses the task |
| Resume policy | Resume from log; restart with ledger dedup; discard | Resume by default; restart only for trivially cheap runs; discard when the request is stale | Resume replays old context; restart repeats cost; discard loses work |

The hardest call is what to do with a non-idempotent write whose outcome is unknown and cannot be checked. The temptation is to repeat it to avoid dropping work, since the stuck run is visible and the duplicate may not be noticed for a while. The disciplined answer is to halt that run, label it, and route it to a person with the ledger entry and the context, accepting the cost of operational load in exchange for never double-sending. Teams that decide this in advance, by tool class, are calm during incidents. Where the business can afford it, the better long-term investment is to remove the ambiguity: negotiate a deduplication key with the target, or add a query endpoint, so the case disappears.

## Failure modes

### Failure: Restart-from-scratch duplicates

**Symptom.** After a deploy, customers receive two near-identical emails or two tickets appear for one request, and the second differs slightly in wording.

**Cause.** The job queue retried the whole run on worker death. The agent regenerated its plan and re-executed non-idempotent tools, and keys, if any, were derived from regenerated text.

**Fix.** Resume from a persisted log rather than restarting, reuse recorded decisions, and derive effect keys from run identifier, step index and canonicalized arguments.

**Detect it with.** A ledger query for runs with more than one effect of the same tool and target, a chaos test asserting no key produces two effects, and a trace tag that marks resumed runs.

### Failure: Ambiguous timeout retried blindly

**Symptom.** Occasional double charges or double writes that correlate with slow periods at a dependency.

**Cause.** The tool timed out after the target had already applied the effect, and the harness retried without an idempotency key or evidence check.

**Fix.** Require idempotency keys for non-idempotent writes, or implement an outbox with an evidence query before repeat, and treat unknown outcomes as a defined state.

**Detect it with.** Alerts on intent records older than a threshold with no result, and reconciliation between the ledger and the target system.

### Failure: Retry multiplication

**Symptom.** A single failing dependency produces a surge of calls and a large unexpected bill, and the dependency takes longer to recover.

**Cause.** Retries at the harness, model and queue layers each multiply, with no shared budget and no jitter.

**Fix.** Assign each retry class to one owner, cap attempts, add jittered backoff, install circuit breakers, and set a per-run attempt budget.

**Detect it with.** A metric of tool attempts per logical call, per-run cost outliers, and traces that show repeated identical calls.

### Failure: Zombie and double-owner runs

**Symptom.** A run shows active for hours with no progress, or two workers append conflicting events to one run.

**Cause.** No lease, a lease without heartbeat, or a slow worker that resumed after losing its lease with no fencing check.

**Fix.** Use leases with heartbeats, increment a fencing token on each claim, and have effects and log appends reject stale tokens.

**Detect it with.** A reaper dashboard of runs with expired leases, a conflict counter on log appends, and chaos tests for double claims.

### Failure: Cancellation leaves queued effects

**Symptom.** After a user cancels, an email or write still goes out a few seconds later.

**Cause.** Parallel tool calls from one model response were already queued, and the cancel flag was checked only between model turns.

**Fix.** Check cancellation before every side effect, pass the signal into long tools, and record which compensating actions ran.

**Detect it with.** A test that cancels during a multi-call response, and a query for effects with timestamps after the cancel event.

### Failure: Poison run takes down the fleet

**Symptom.** Workers crash in a repeating pattern, and the same run identifier appears in each crash report.

**Cause.** A payload triggers a crash, and the lease reaper keeps handing the run to the next worker.

**Fix.** Count claims without progress and quarantine the run after a threshold, with alerting and a manual release path.

**Detect it with.** Alerts on a run claimed more than a few times without a new event, and crash reports grouped by run identifier.

### Failure: Resume under changed code

**Symptom.** A resumed run behaves oddly or fails to load, or silently uses new tool definitions with old history.

**Cause.** The log schema, prompt or tool definitions changed while the run was paused, and no version was recorded with the run.

**Fix.** Store prompt, tool and schema versions in the run header, replay under the recorded versions or migrate deliberately, and test migrations on real logs.

**Detect it with.** A version mismatch counter on resume, and a staging replay of recent production logs before each release.

## Pre-flight checklist

- [ ] Is every tool classified as read, idempotent write or non-idempotent write, with the class stored next to its definition?
- [ ] Does every non-idempotent write either carry an idempotency key or have a defined evidence check before repeat?
- [ ] Are effect keys derived from run identifier, step index and canonicalized arguments, and never from model free text?
- [ ] Is the model decision and tool intent persisted before execution and the result persisted immediately after?
- [ ] Does resume replay recorded model responses instead of regenerating them, and are raw payloads stored?
- [ ] Do run headers record the prompt, tool and event schema versions in force, with a migration path?
- [ ] Does every model call, tool call and run have a deadline, and are the deadlines nested correctly?
- [ ] Is each retry class owned by exactly one layer, with jittered backoff, attempt caps and circuit breakers?
- [ ] Are leases, heartbeats and fencing tokens in place, with a quarantine path for runs that crash workers?
- [ ] Does cancellation stop before the next side effect, and are compensating actions defined and recorded?
- [ ] Has a chaos suite crashed the run between intent and result, and asserted no duplicate keys across many seeds?
- [ ] Are resume rate, duplicate-effect count and time to resumed progress measured in production?

## Worked example

A company runs an outreach agent that takes a list of accounts, researches each, drafts a personalized email, sends it through a relay, and logs the activity in the customer relationship system. A run for fifty accounts takes about forty minutes. The first version ran as a single job on a queue with automatic retry of failed jobs.

In week three, a routine deploy restarted the workers while a run was at account thirty-one. The queue retried the job. The new attempt researched accounts again and drafted fresh emails. Since the model's wording differed, the relay, which deduplicated nothing, sent thirty-one second emails to people who had already been contacted. Two replied asking why, and one escalated to an account executive. 

The post-incident review produced a short list of changes. First, tools were classified. Research and fetch were reads. The activity log was an upsert keyed by account and date, so an idempotent write. Email send was a non-idempotent write, and the relay offered no key but did expose a message lookup by a custom header.

Second, the run became event-sourced. Each account step wrote an intent event containing the effect key, which was the run identifier, account index and a hash of the canonicalized recipient and template identifier, not the drafted text. The send tool added the key as a header, and recovery for an intent without a result queried the relay by that header. If a message existed, the harness recorded the result without sending. If none existed, it sent.

Third, the harness added a lease with a heartbeat and a fencing token, and a limit of two harness-level retries on relay timeouts, with the model never seeing those. Cancellation was checked immediately before the send.

The team then wrote the chaos test. A scripted model produced drafts for six accounts, the fake relay recorded headers, and the test crashed the worker at each boundary and, separately, after the relay accepted a message but before the result was written. The first run of the suite exposed a bug: on resume, the harness regenerated the draft for the account in flight, producing a different body with the same key, and the relay lookup found the first message, but the harness had already overwritten the recorded draft in the activity log with the new one, so the log no longer matched what was sent. Fixing it meant reading the stored draft from the log instead of regenerating, which the replay rule already required and which had been missed for that one step.

After the change, the next production deploy interrupted a run at account nineteen. The new worker claimed the run after lease expiry, replayed eighteen recorded steps without model calls, found an intent for account nineteen, queried the relay, found the message already sent, recorded the result, and continued. No duplicate went out. The duplicate-effect count stayed at zero.

## The human mirror

The human counterpart is prospective memory, remembering to carry out an intended action at a later time or after an interruption. People are poor at this when they rely on internal resolve alone: an interrupted task is often resumed incorrectly, skipped, or repeated, which is why surgeons, pilots and nurses use checklists, handoff notes and external cues to hold the state of an intention. The learning scaffold's prospective memory node suggests the design lesson directly: do not rely on the performer to remember what was done and what was pending, put that state in an external record that is consulted at the point of resumption, and write the intention down before acting so an interruption cannot erase it. A durable run log and an intent-before-effect rule are the engineering form of the same discipline.

**Where the analogy stops.** A person who is interrupted often retains some memory of what they were doing, while a crashed process retains nothing beyond what was persisted, so the external record must hold everything, and a harness can replay a log exactly, which a person reading a note does not.

## What is settled and what is not

**Settled**

- Interruption of long runs is certain, so recovery design is required rather than optional.
- Retrying a non-idempotent write without a key or an evidence check can duplicate side effects.
- Exactly-once outcomes are built from at-least-once delivery plus idempotent receivers.
- Persisting intent before the effect and the result after it makes crash recovery decidable.
- Every call needs a deadline, and retries need caps, backoff with jitter, and one owner per layer.
- Fault injection that crashes between intent and result finds bugs that ordinary tests miss.

**Contested or evolving**

- Whether a durable engine or a small run store is better for typical agent workloads.
- How much of a long conversation history to keep verbatim in the log versus compact, given storage and privacy.
- How to treat model failover, given that behavior shifts between models and fallback evals are costly.
- Whether to let the model see transient infrastructure failures or hide them entirely.
- How to checkpoint and resume inside streaming model responses and long-running sub-processes.

**Version-sensitive**

- History size limits, determinism rules and versioning features of any specific workflow engine.
- Idempotency key support, retention windows and rate limit semantics of specific providers and APIs.
- Whether a model provider offers server-side state or resumable responses, and what that guarantees.
- Behavior of specific agent frameworks on checkpointing and replay, which changes between releases.

## Key terms

- **at-least-once delivery**: a guarantee that a message or request arrives one or more times, so receivers must tolerate duplicates.
- **idempotency key**: a stable identifier sent with a request so the receiver can recognize and deduplicate repeats of the same logical action.
- **outbox pattern**: recording an intent durably before performing an external call, then marking it complete afterward, so an unknown outcome is visible after a crash.
- **effect ledger**: a durable table of every external effect a run has caused, keyed by effect key, used for deduplication, audit and testing.
- **checkpoint**: persisted run state sufficient to continue after interruption.
- **event sourcing**: storing an append-only log of everything that happened in a run and rebuilding state by replaying it.
- **lease**: a time-limited claim on a run that a worker renews with heartbeats.
- **fencing token**: a monotonically increasing number issued with each claim and checked before side effects so a stale worker cannot act.
- **circuit breaker**: a guard that stops calls to a failing dependency for a cooling period instead of hammering it.
- **compensating action**: an explicit operation that undoes or offsets an earlier side effect, such as a refund.
- **poison run**: a run that crashes every worker that picks it up and needs quarantine.
- **zombie run**: a run recorded as active whose worker is gone.

## Echo questions

1. **Why can a restarted agent run cause near-duplicate side effects that a restarted batch job would not?** Because the agent regenerates its decisions, so the repeat may differ in wording or choice and slip past deduplication keyed on content, which is why resume must reuse recorded decisions.
2. **What is the ordering rule for persisting a tool call, and what does it buy?** Persist the decision and intent before executing and the result immediately after, so a crash leaves an intent without a result that recovery can resolve according to the tool's class.
3. **Why should an idempotency key never be derived from the model's output text?** The model may rephrase on retry, which changes the key and lets the duplicate through, so keys come from run identifier, step index and canonicalized arguments.
4. **How can a slow worker cause a double side effect even with leases, and what prevents it?** It may wake up after its lease expired while a second worker resumed the run, and a fencing token checked before each effect lets the target or ledger reject the stale worker.
