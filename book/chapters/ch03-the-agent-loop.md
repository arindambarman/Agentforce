# Chapter 3: The agent loop and its mechanics

## Before you read

Suppose a model emits a request to call a tool and then your process crashes before the tool finishes. What does the model know about that request when you restart, and what would you need to have saved to answer correctly? Separately, name the last time a run in a system you operate ended for a reason nobody could explain from the logs.

## Why this matters

Every agent system, however elaborate its framework, reduces to one repeated operation: send a list of messages to a model, read what comes back, act on it, append the outcome, and decide whether to go around again. The loop is small, perhaps forty lines in a minimal form. Its smallness is deceptive, because nearly every production incident in an agentic application passes through it: a truncated tool call executed with garbage arguments, a result paired with the wrong call, a spend ceiling checked after the money was gone, a retry that repeated a side effect, a framework upgrade that changed how parallel results were ordered.

Experts who have never written the loop themselves tend to debug the wrong layer. A harness bug looks identical to a model bug from the outside, and the usual response, rewriting the prompt, can consume days without touching the cause. Understanding the loop at the level of message shapes, stop reasons and termination conditions gives a reviewer a precise map of where behavior can diverge from intent, and where safety controls must sit.

In this chapter:

- The loop invariant, the five steps of an iteration, and why stop reasons are the control signal.
- The gap between a tool request and a tool effect, where validation, permission and logging live.
- Parallel tool calls, ordering, and the difference between reads and writes.
- Hard limits, budget guards, and how to terminate a run so that the reason is auditable.
- Testing a loop that wraps a nondeterministic model, and what changes between forty lines and production.

This chapter assumes the definitions from Chapter 1 and the component view from Chapter 2. It supplies the mechanics that Chapter 4 (context), Chapter 5 (tools), Chapter 14 (observability) and Chapter 15 (durable execution) build on.

## The loop as a state machine

The loop is a controlled way of appending to a list and deciding when to stop, and everything an agent appears to remember is a property of that list.

### The invariant: the message list is the only state

A model call is stateless. The model retains nothing between calls, so everything it knows about the run is whatever the harness sends in the request: the system prompt, the tool definitions, and the ordered list of messages so far. This is the single most useful fact in the chapter. If the harness can print the full request at any turn, any behavior can be reproduced and examined. If it cannot, behavior can only be guessed at.

Two consequences follow. First, the harness owns the truth about what happened. If the harness records a tool as having run when it did not, the model will reason from a false history, and no amount of prompt tuning will repair that. Second, any state the run needs that is not in the list must live somewhere the harness controls, such as a database row, a file, or a counter in a variable, and must be written into the list again if the model is to use it. Budgets, retry counts and approvals are harness state. The model sees them only if the harness chooses to tell it.

A subtle corollary concerns hidden state in frameworks. Graph-based and callback-based frameworks keep their own state objects, and some of them rewrite or reorder messages before sending them. Whenever behavior surprises, the first diagnostic move is to capture the literal payload that crossed the wire to the provider and compare it with what the application code believes it sent.

### One iteration, five steps

Each pass through the loop does five things, in this order.

1. Send the messages and tool definitions to the model.
2. Read the response and append the assistant message to the list exactly as returned, including any tool call blocks. Modifying it, for example by dropping blocks that look like internal reasoning, can break provider rules about what must be echoed back.
3. Inspect why generation stopped.
4. If the model requested tools, validate and execute each request and append all the results together as the next message.
5. Return the final text if the model finished its turn, otherwise go around again.

```mermaid
sequenceDiagram
    participant H as Harness
    participant M as Model
    participant T as Tool
    H->>M: messages and tool definitions
    M-->>H: assistant message and stop reason
    H->>H: check limits and validate arguments
    H->>T: execute approved call
    T-->>H: result or error
    H->>M: tool results keyed by call id
    M-->>H: end of turn and final text
```

The diagram shows what the model does not do: it never runs a tool. It emits a structured request. The harness decides whether to honor it, runs it, and reports the outcome. This separation is what makes agentic systems governable, and it is why Chapter 16 places permission checks, argument validation and approval gates in the harness rather than in the prompt. A prompt can ask the model not to call a dangerous tool, but only code between the request and the execution can guarantee that it does not happen.

### Stop reasons are the control signal

Providers expose a field that says why generation ended. The common cases are a natural end of turn, a request to use tools, reaching the output token limit, hitting a custom stop sequence, a refusal, and on some interfaces a paused turn that the caller must resume. Exact names and the full set of values differ by provider and change over time, so a harness should isolate them in one adapter function that maps provider values into a small internal enumeration.

The rule is to branch on that field, never on whether the text looks final. A reply can read as a conclusion while the model also emitted a tool call, and a reply can trail off while the model was actually done. Text inspection is a heuristic that fails in both directions.

The most dangerous case is the output limit. If the model reaches the maximum output tokens while writing a tool call, the arguments are truncated. A truncated JSON object either fails to parse or, worse, parses into something valid but wrong. A naive loop that executes whatever tool blocks it finds will run garbage. The correct handling is to treat the output limit as an error state with its own policy: discard the partial call, raise the limit, or ask the model to continue, and record that this happened.

A minimal mapping looks like this.

```python
from enum import Enum

class Stop(Enum):
    DONE = "done"
    TOOLS = "tools"
    TRUNCATED = "truncated"
    REFUSED = "refused"
    OTHER = "other"

def classify(provider_reason: str) -> Stop:
    table = {
        "end_turn": Stop.DONE,
        "tool_use": Stop.TOOLS,
        "max_tokens": Stop.TRUNCATED,
        "refusal": Stop.REFUSED,
    }
    return table.get(provider_reason, Stop.OTHER)
```

Treating unknown values as a distinct case, rather than defaulting to done, means a new provider behavior surfaces as an alert instead of a silent early exit.

**Takeaway.** The message list is the only state, the model proposes and the harness disposes, and the provider's stop reason, not the look of the text, decides what happens next.

## Between request and effect: executing tool calls safely

The interval between a model's request and the execution of that request is the only place a harness can enforce policy, so it deserves the most careful engineering in the loop.

### The pairing rule and results as information

Every tool call the model emits carries an identifier, and every result must reference that identifier. Major providers enforce the pairing, and the reason is sound: the model needs an unambiguous record of what happened to each request. An orphaned call either triggers an API error or leaves the model unsure whether the action ran, which can lead it to repeat a side effect, such as sending a notification twice.

The pairing rule changes how failures should be handled. A tool that raises an exception must not let the exception escape the loop. The harness catches it, converts it into an error result with the matching identifier, and sends it back. The same applies when the harness refuses a call on policy grounds: the result states that the call was denied and why. A missing result is a protocol violation. A denial is simply information the model can use to choose another path or ask the user.

How errors are worded matters, because the model will read them. An error that says only that something failed gives the model nothing to act on. An error that names the problem, such as a missing required argument, an out-of-range value, or an unknown record identifier, with a hint at what a valid call looks like, often lets the model correct itself on the next turn. Chapter 5 covers the design of these messages, and Chapter 8 covers recovery strategies in depth. At the loop level the obligation is narrower: every call id gets exactly one result, and failures are data, not control flow.

```python
def execute(call, tools, policy):
    spec = tools.get(call.name)
    if spec is None:
        return result(call.id, f"error: unknown tool {call.name}", error=True)
    verdict = policy.check(call)           # permissions, rate limits, approvals
    if not verdict.allowed:
        return result(call.id, f"denied: {verdict.reason}", error=True)
    try:
        spec.validate(call.args)           # schema and range checks
        out = spec.run(**call.args)
    except Exception as exc:               # never let this escape the loop
        return result(call.id, f"error: {type(exc).__name__}: {exc}", error=True)
    return result(call.id, truncate(out, limit=20000), error=False)
```

### Validation, permissions and approvals

Validation belongs in the harness even if the provider offers constrained generation of arguments. Schema conformance says the arguments are well formed; it does not say they are allowed or sensible. A refund of an amount larger than the order total is well formed. A file path outside the working directory is well formed. A recipient address that belongs to an external domain is well formed. The harness is where such rules are checked, and they should be written as code that runs on every call, not as prose in the system prompt.

Permission decisions belong here too. A common design assigns each tool a risk class, for example read-only, reversible write, irreversible write, and external communication, and attaches a policy to each class: allow, allow with logging, require approval, or deny. Approval gates pause the loop. That pause has to be modeled explicitly, because the run may wait for hours, and the harness must persist enough state to resume it. Chapter 17 treats the human side of this, and Chapter 15 treats resumption.

Two details are easy to miss. The first is idempotency. If the harness retries a call after a timeout, a non-idempotent tool may run twice. Tools that mutate state should accept an idempotency key that the harness derives from the call id, so that a replay is recognized. The second is logging before execution. The record that a call was requested and approved should be written before the tool runs, not after, so that a crash during execution leaves evidence of what may have happened.

### Bounding what comes back

A tool that returns two hundred thousand characters will pass every unit test and then destroy a production run, by exhausting the context window or the budget, or by burying the instructions that matter. Individual tools should be designed to return concise, relevant output, and Chapter 5 gives the principles. The loop adds a backstop: a hard cap on the size of any result, applied after the tool returns, with a clear marker that truncation occurred and, where possible, a hint on how to narrow the request.

The marker matters. A silent cut makes the model believe it saw everything. A marker such as a note that the first twenty thousand characters are shown and that a narrower query is possible lets the model react. For structured results, truncating by records is safer than truncating by characters, since a cut in the middle of a JSON document yields something unparseable.

Results can also carry content that is dangerous for reasons other than size. A web page or a document retrieved by a tool may contain text that looks like instructions. The loop does not interpret content, but it is the right place to label provenance, for example marking results from untrusted sources so downstream policy can treat them differently. Chapter 16 develops this under prompt injection. The point for this chapter is that the result-handling step of the loop is a security boundary, not just a formatting step.

**Takeaway.** Every call gets exactly one result, failures and denials are returned as information rather than raised, validation and policy are code in the harness, and result size is capped with a visible marker.

## Parallel tool calls and ordering

Models can request several tool calls in one response, and a harness that handles them well gains latency without giving up correctness.

### Why parallelism pays and where it bites

Independent lookups finish faster when they run concurrently. Three lookups of one second each cost about one second when run together and three when run in sequence. For agents that gather information before deciding, this can remove a large share of wall-clock time, and it is one of the cheapest latency improvements available (Chapter 18 returns to this).

The risk is that the model's judgment about independence is not the harness's guarantee. The model may request two updates to the same record in one response, or a write and a read that depends on it. If the harness runs them concurrently, the outcome depends on timing. The harness therefore needs its own knowledge of which tools are safe to run together. A simple and robust approach is to mark each tool as read-only or mutating in its definition. Read-only calls run concurrently up to a cap. Mutating calls run one at a time in the order the model emitted them, or the harness may refuse more than one mutating call per turn and ask the model to proceed step by step.

Concurrency caps matter in their own right. A model that asks for fifty parallel fetches can overload a downstream service or exhaust rate limits. A cap, perhaps eight in flight, is a harness setting and should be tuned against what the dependencies tolerate.

### Order, completeness and one message

Providers are strict about shape here. The usual requirement is that all results for the calls in one assistant message appear together in the next message, each matched by identifier, and that none is missing. Some interfaces use a single message with multiple result blocks, and others use one message per result. Whichever convention applies, the harness should build the results from the original list of calls, not from the order in which tasks completed.

```python
import concurrent.futures as cf

def run_batch(calls, tools, policy, max_workers=8):
    reads = [c for c in calls if c.name in tools and tools[c.name].read_only]
    slots = {c.id: None for c in calls}
    with cf.ThreadPoolExecutor(max_workers=max_workers) as pool:
        futures = {pool.submit(execute, c, tools, policy): c for c in reads}
        for fut in cf.as_completed(futures):
            slots[futures[fut].id] = fut.result()
    for c in calls:                       # mutating or unknown calls run serially
        if slots[c.id] is None:
            slots[c.id] = execute(c, tools, policy)
    return [slots[c.id] for c in calls]   # original order, one result per call
```

Building from the original list makes transcripts readable, makes replay deterministic, and avoids breaking hand-written code that assumes positional order. Note also that exceptions inside a worker are already converted by `execute`, so one failing call never discards the others. When three calls are requested and the second fails, the model receives three results, one of them an error, and can usually continue with partial success.

### Interactions with approvals and cancellation

Parallelism complicates approval gates. If one of three calls in a batch needs human approval, the harness must decide whether to run the other two now and wait on the third, or hold the batch. Running the approved reads immediately and returning all results together after the approval resolves is simplest to reason about, because the model sees a single consistent message. The cost is that a slow approval delays information the model could have used.

Cancellation is the other awkward case. When a run is aborted by a budget guard, a user, or a timeout, calls in flight may still complete. The harness should record them as completed or abandoned in the transcript, and mutating calls that were in flight need compensation or at least a flag for human review. A run that is cancelled after a write was issued but before its result was recorded leaves the world in a state the transcript does not describe, which is one of the cases Chapter 15 addresses with durable execution.

**Takeaway.** Run read-only calls concurrently under a cap, run mutating calls serially, build results from the original call list in one message, and plan for what happens to calls in flight when a run is cancelled.

## Termination: limits, budgets and honest endings

A loop with no hard limits will eventually run forever, and a loop that stops without recording why cannot be improved.

### The four hard limits

Four limits belong in every harness: a maximum number of turns, a maximum number of tokens, a wall-clock time limit, and a spend ceiling. They catch different failures. The turn cap catches cycles and endless exploration. The token cap catches oversized contexts and outputs. The wall-clock cap catches slow tools and stuck workers. The spend ceiling catches runaway cost from long runs, which grows faster than linearly because every turn re-sends the whole history.

That superlinear growth is worth a worked illustration, labelled as arithmetic rather than measurement. If each turn adds about two thousand tokens to the history, then the input processed on turn ten is about twenty thousand tokens, and the cumulative input across ten turns is about one hundred and ten thousand tokens, roughly five times what ten independent calls of the first turn's size would cost. Caching of stable prefixes reduces the price of the repeated part, but does not remove the growth in attention load (Chapter 4 and Chapter 18).

Limits should be checked before the model call, not after. A guard that runs after a response has already spent the money for one more expensive request. Checking first means the harness never starts work it has already decided not to afford. Spend is updated after each response from the usage report, and the next iteration's pre-check uses the updated figure. Because the pre-check sees only past spend, a run can still overshoot by the cost of the one call it was allowed to start; when the context is large, add a conservative estimate of the coming call (input tokens times the input rate plus the maximum output allowance) to the check, and treat the ceiling as a bound on the estimate rather than on the past.

| Guard | Checked when | Catches | On fire |
| --- | --- | --- | --- |
| Turn cap | Top of each iteration | Cycles and endless exploration | Summarize progress or stop |
| Token cap | Before each call and after usage | Oversized context and outputs | Compact or stop |
| Wall-clock cap | Top of each iteration | Slow tools and stuck workers | Stop and report |
| Spend ceiling | Before each call, using usage from the last response | Runaway cost | Abort and log why |
| Repeat detector | Before executing a call | Identical failing calls | Nudge the model or stop |

### Repeat detection and stuck runs

Hard caps stop disasters but do not detect that a run is going nowhere. The most common stuck pattern is repetition: the model issues the same call with the same arguments, receives the same error or empty result, and tries again. A repeat detector counts identical pairs of tool name and canonicalized arguments within a run. After a small number of repeats, perhaps three, the harness intervenes. The first intervention is usually a message appended to the next result saying that this call has been tried and returned the same outcome, and asking the model to change approach. The second is to stop the run with a clear reason.

Canonicalization matters: sort keys, normalize whitespace, and ignore volatile fields, or trivial variations will evade the detector. The detector should also look at near-repeats, such as the same tool with a slightly different query, which a simple count misses. That calls for a similarity threshold or a count per tool within a window, and is an area where practitioners disagree on how much sophistication pays.

Other stuck patterns exist. Oscillation between two states, where one step undoes the other, produces no identical repeats. Progress without convergence, where each turn does something different and none of it helps, can only be caught by a measure of progress relative to the goal, which is task specific. For such cases a turn cap with a useful ending is the pragmatic defense.

### Ending honestly

What the harness does when a limit fires is a design decision, not an afterthought. Raising an exception and discarding the run wastes the work and leaves the user with nothing. Better designs return a structured outcome: the reason for stopping, what was completed, what remains, and the transcript identifier. Where appropriate, the harness can give the model one last turn with tools disabled and an instruction to summarize progress and state what it could not finish, so the user gets a partial result with an honest account.

The reason code belongs in telemetry. Aggregated across runs, the distribution of termination reasons is one of the most informative operational signals available: a rising share of turn-cap endings after a prompt change, or of spend endings after a tool change, points at the cause directly. Chapter 14 builds on this. A run that ends by hitting a limit is a different event from one that ends by finishing, and dashboards should never merge them.

**Takeaway.** Check turns, tokens, time and spend before each model call, detect repetition, and on any limit return a structured, partial, reasoned ending instead of an exception.

## Testing a loop around a nondeterministic model

The model is the one nondeterministic component in the loop, so the harness is tested by replacing the model with something deterministic.

### The fake model

A fake model is a scripted stand-in with the same interface as the real call. Given a list of prepared responses, it returns them in order, each with a stop reason, text, tool calls and a usage report. With it, every branch of the loop can be exercised in milliseconds, without cost, and with exact assertions.

```python
class FakeModel:
    def __init__(self, replies):
        self.replies = list(replies)
        self.seen = []                        # requests received, for assertions
    def __call__(self, messages, tools):
        self.seen.append([m for m in messages])
        return self.replies.pop(0)

def test_truncated_tool_call_is_not_executed():
    ran = []
    tools = {"charge": Tool(run=lambda **a: ran.append(a), read_only=False)}
    model = FakeModel([Reply(stop="max_tokens", tool_calls=[Call("c1", "charge", {"amt": 1})])])
    try:
        run("pay", tools, model)
    except RuntimeError:
        pass
    assert ran == []                          # the partial call never ran
```

The awkward paths are the valuable ones. A good suite includes a truncated tool call, an unknown tool name, a tool that raises, a denial from policy, a parallel batch with one failure, a result larger than the cap, a repeated identical call, each guard firing, and a final text with no tool calls. It also checks the shape of what the model was shown on the next turn, for example that every call id has a result and that the results appear in the original order. These are assertions about the harness, and they hold regardless of model behavior.

### Replay and golden transcripts

The second technique is replay. Every run saves its transcript: the full list of messages, usage, timings and the termination reason. Replay feeds a saved transcript back through the harness with the recorded model replies standing in for live calls. This reproduces production failures on a laptop, lets a fix be verified against the exact sequence that failed, and turns incidents into permanent regression cases. Replay depends on determinism in the tools as well, so tool results must be recorded and returned from the transcript rather than recomputed.

Golden transcripts extend the idea. A transcript of a known good run is stored with its expected outcome. When the harness changes, replaying the golden set should produce the same sequence of tool executions and the same final result. Differences are either bugs or intended changes that require the golden file to be updated deliberately. This catches the framework-upgrade failure from the opening of the chapter: a changed handling of parallel results shows up as a diff in a replayed transcript.

Replay has limits. It tests the harness against past model outputs, not against what a changed prompt or a new model would produce. For that, run evals against the live model (Chapter 12 and Chapter 13). The two layers complement each other: harness tests ask whether the machine behaves correctly for any model output, and evals ask whether the model drives the machine well.

### What to test against the live model

Some loop properties can only be checked with the real model. Does it use parallel calls when it should? Does it recover from a denial or an error result by changing approach? Does it stop when it has enough information, or does it keep searching? These are behavioral and statistical, so they need repeated trials and thresholds rather than single assertions. Small suites run on every change, with larger ones on a schedule. Nondeterminism means a single passing run is weak evidence, a point Chapter 13 makes quantitative. Where cost permits, run each case several times and track the pass rate rather than the outcome of one run.

A useful practice is to keep a short list of loop-level invariants as live checks, evaluated on every production run from telemetry: every call has a result, no run exceeded its declared limits, no run ended with an unknown stop reason, and no mutating call executed after a truncated response. Violations are bugs by definition and can be alerted on without any judgment about quality.

**Takeaway.** Replace the model with a scripted fake to test every harness branch, save transcripts so that failures replay deterministically, and reserve live-model runs for behavioral questions that need repeated trials.

## From forty lines to production

The minimal loop is a correct core; production adds persistence, streaming, concurrency control and observability around it without changing the invariant.

### What production adds

A production harness keeps the same five steps and wraps them. It persists the message list after each turn, so a crash resumes from the last completed step. It streams output to a user interface while still collecting the full message for the list. It attaches a trace identifier and structured events to every model call and tool call. It enforces per-user and per-tenant rate and budget limits as well as per-run limits. It applies timeouts to each tool and to each model call, since a hung request must not hold the run indefinitely. It manages secrets so that credentials are available to tool code but never to the model. And it carries an explicit run state, such as running, waiting for approval, completed, failed or cancelled, that operators and other systems can query.

The following state diagram shows a run lifecycle that is common enough to be a useful default.

```mermaid
stateDiagram-v2
    [*] --> Running
    Running --> WaitingApproval: gated call
    WaitingApproval --> Running: approved
    WaitingApproval --> Cancelled: denied or timed out
    Running --> Completed: end of turn
    Running --> LimitReached: guard fired
    Running --> Failed: unrecoverable error
    LimitReached --> Completed: partial result returned
    Completed --> [*]
    Failed --> [*]
    Cancelled --> [*]
```

Two transitions deserve emphasis. A run that waits for approval is no longer a process; it is a record. This is the point where the loop stops being a function and becomes a durable workflow, which Chapter 15 develops. And the limit-reached state is not terminal until the partial result has been delivered, because that delivery is part of the harness's obligation to the user.

### Streaming, cancellation and partial output

Streaming improves perceived latency, and it complicates the loop because the message is built incrementally. The harness must assemble tool call arguments from fragments and must not execute a call until its block is complete and validated. Streaming also exposes text to users before the stop reason is known, so a response later found to be a refusal or a truncation may already be partly visible. Interface design should allow for this, for example by marking streamed text as provisional.

User cancellation should propagate: stop reading the stream, cancel in-flight tools where possible, and record the state. The loop should treat cancellation like any other termination, with a reason code and a transcript, so that a cancelled run can be inspected and, if safe, resumed.

### Frameworks, and what to ask of them

Frameworks wrap the loop in graphs, callbacks and state objects. They are worth using when they provide durable state, observability hooks and orchestration of multiple agents. They carry a cost: the loop becomes harder to read, and behavior depends on the library's version. Writing the loop once, raw, makes every framework legible, since the reader can ask where in the framework each of the five steps happens.

When evaluating a framework, ask concrete questions. Can the exact request payload be captured? How are stop reasons surfaced, and what happens with an unknown one? How are parallel results ordered, and is that documented as a guarantee? Where do limits and approvals attach? Can a run be replayed from a saved transcript without network access? What changes in behavior across minor versions, and is there a changelog that treats loop semantics as a compatibility surface? Which of these answers will remain true after the next upgrade is not something to assume. It should be pinned by tests that exercise the loop, which is another use for the golden transcripts above.

There is a legitimate disagreement about how thin a harness should be. One school favors a small, readable loop with few abstractions so that the model's capabilities, rather than scaffolding, do the work, and so that harness code is easy to delete as models improve. Another favors richer orchestration structure for control and auditability. The evidence does not settle it, and the right choice depends on how much determinism, audit and parallelism the application requires.

**Takeaway.** Production wraps the same loop with persistence, streaming, tracing, timeouts and run states, and any framework should be judged by whether it exposes the five steps, the stop reasons and the ordering rules for inspection and testing.

## Design decisions and trade-offs

| Decision | Options | Choose when | Cost or risk |
| --- | --- | --- | --- |
| Loop ownership | Raw loop in your code, or a framework | Raw when requirements are simple or audit is strict; framework when durable state and orchestration are needed | Raw loops duplicate plumbing; frameworks hide behavior and couple you to versions |
| Parallel execution | Serial only, parallel reads with serial writes, fully parallel | Parallel reads with serial writes for most tool sets | Fully parallel risks races; serial only gives up latency |
| Limit enforcement | Hard abort, soft warning to the model, graceful wrap-up turn | Graceful wrap-up for user-facing runs, hard abort for unattended batch work | Wrap-up spends extra tokens; hard abort loses partial work |
| Error reporting to the model | Terse codes, descriptive messages with hints, raw exceptions | Descriptive messages with hints | Verbose errors cost tokens; raw exceptions can leak internals |
| Persistence granularity | In memory only, after each turn, after each tool call | After each turn for most; after each tool call when side effects are costly | More writes add latency and storage; coarse writes risk repeating effects |
| Repeat handling | None, count identical calls, similarity detection | Count identical calls as a default | Counts miss near-repeats; similarity logic adds false positives |
| Output truncation | Fail the run, retry with a higher limit, ask to continue | Retry with a higher limit for tool calls; continue for long text | Retries cost money; continuation can splice badly |

The hardest call is how much of the control flow to give to the harness versus the model when a run seems stuck. Intervening early, with nudges, caps and forced wrap-ups, protects budget and users but can cut off a run that was about to succeed through a long but sound path. Intervening late allows more autonomy and risks cost and confusion. There is no universal setting. A defensible approach is to set conservative limits at launch, record how often each limit fires and how often the run was nonetheless on a good path, judged from sampled transcripts, and widen only where the data supports it. Limits are a tuned parameter of the system, not a constant of nature, and they should be reviewed whenever the model or the task changes.

## Failure modes

### Failure: executing a truncated tool call

**Symptom.** A tool runs with missing or odd arguments, such as an empty recipient or a partial path, and the model later behaves as if the action was correct.

**Cause.** The model hit the output token limit while writing the call, the loop did not branch on the stop reason, and the partial arguments parsed into something that passed weak validation.

**Fix.** Treat the truncation stop reason as its own state. Discard the partial call, retry with a higher output limit or a continuation request, and never execute from a truncated response. Validate arguments strictly against the schema.

**Detect it with.** A telemetry alert on any run in which a mutating tool executed immediately after a truncation stop reason, and a unit test with a fake model that returns a truncated call.

### Failure: orphaned or mismatched tool results

**Symptom.** The provider rejects the next request, or the model repeats an action it already took, or it answers from the wrong lookup after a framework upgrade.

**Cause.** A call id has no result, results are matched by position rather than id, or results were built in completion order after parallel execution.

**Fix.** Build results from the original call list keyed by id, produce exactly one result per call including errors and denials, and send them together.

**Detect it with.** A harness invariant check on every request that each call id in the last assistant message appears once in the results, and golden transcript replays after dependency upgrades.

### Failure: limits checked after the spend

**Symptom.** Runs routinely exceed their declared budget by one expensive turn, and cost reports show ceilings overshot.

**Cause.** The spend or token guard runs after the model response is received, so the request that crosses the ceiling has already been made.

**Fix.** Evaluate every guard at the top of the iteration using the latest usage figures, and estimate the cost of the coming request when the context is large.

**Detect it with.** A report of final run cost against ceiling, with an alert on any run above the ceiling, and a unit test that sets a ceiling just below the next turn's expected cost.

### Failure: the retry storm

**Symptom.** The run issues the same failing call many times, burns its turn cap and ends with no useful result, or a downstream service reports a burst of identical requests.

**Cause.** Error results carry no guidance, and nothing detects repetition, so the model keeps trying the same call.

**Fix.** Add a repeat detector keyed on tool name and canonical arguments, return descriptive errors, and after a threshold append an explicit instruction to change approach or stop with a reason.

**Detect it with.** A metric of the maximum repeat count per run and the share of runs ending at the turn cap, broken down by tool.

### Failure: exceptions that escape the loop

**Symptom.** A single flaky tool crashes the whole run, or the conversation is left in a state the provider refuses to continue.

**Cause.** Tool exceptions propagate instead of being converted into error results with the matching call id.

**Fix.** Wrap execution so every failure, including timeouts and validation errors, becomes an error result. Apply per-tool timeouts.

**Detect it with.** Counting runs that terminate with an unhandled exception class, and fault injection tests in which each tool raises in turn.

### Failure: side effects duplicated by retry or resume

**Symptom.** A customer receives two emails, or a record is updated twice after a timeout or a restart.

**Cause.** The harness retried or resumed a call whose first attempt had in fact succeeded, and the tool was not idempotent.

**Fix.** Derive an idempotency key from the call id, log intent before execution and outcome after, and on resume check the log before re-running any mutating call.

**Detect it with.** A reconciliation job comparing executed mutating calls with downstream effects, and crash-injection tests that kill the process between request and result.

## Pre-flight checklist

- [ ] Does the harness branch on the provider stop reason through a single adapter, with an explicit case for output truncation and for unknown values?
- [ ] Is it impossible for a truncated tool call to be executed, and is there a test proving it?
- [ ] Does every tool call id receive exactly one result, including errors, denials and timeouts, in the original call order?
- [ ] Are argument validation and permission checks implemented as code between request and execution, rather than as prompt instructions?
- [ ] Are tools classified as read-only or mutating, with mutating calls serialized and given idempotency keys?
- [ ] Are turn, token, wall-clock and spend limits all checked before each model call, with the reason recorded when one fires?
- [ ] Is there a repeat detector with a defined intervention and a defined stop?
- [ ] Is tool result size capped in the loop with a visible truncation marker?
- [ ] Can any production run be replayed from a saved transcript without network access?
- [ ] Does the test suite use a scripted fake model to cover each guard, each error path and each parallel case?
- [ ] When a limit fires, does the user receive a structured partial result and a reason, and does telemetry record the termination reason?

## Worked example

A support team runs an agent that looks up orders, checks refund eligibility and issues refunds. It has four tools: order lookup and policy lookup, both read-only, a refund tool that mutates, and a notification tool that sends an email. The harness is built on a popular framework and had run without incident for months.

After a routine dependency upgrade, the team notices an increase in refund conversations where the agent cites the wrong order. No prompt changed. A reviewer pulls the saved payload of one bad run and finds that on a turn where the model requested two order lookups for two different orders, the results arrived in the next message in completion order, and the framework, after the upgrade, no longer matched them by call id when rendering the message. The slower lookup finished second, and the model read the second result as belonging to the first call.

The team makes four changes. First, they replace the framework's result assembly with a small function that builds results from the original call list keyed by id, and they add the invariant check that every call id in the last assistant message is paired exactly once. Second, they add a golden transcript from the failing run to the replay suite, with the expected sequence of tool executions. Third, while reading the loop they find the spend guard runs after the response is received, so two runs that cycled between lookup and policy tools had overshot their ceiling by a full expensive turn. They move all guards to the top of the iteration. Fourth, they notice the refund tool has no idempotency key and, on a timeout, the harness retried it. They add a key derived from the call id and log intent before execution.

They then reproduce the original failure with the fake model: two parallel lookups whose completion order is reversed by an injected delay. Before the fix the test fails, and after it passes. Over the following weeks, the telemetry shows the share of runs ending at the turn cap fall slightly, while the share ending by spend ceiling is stable and now arrives with a reason code. The team did not need a new model or prompt. They needed visibility into the loop.

The incident illustrates a general lesson: the framework's behavior was part of the system's behavior, and only tests at the loop level, with call ids and ordering as first-class assertions, would have caught it before users did.

## The human mirror

The nearest human counterpart to the loop's discipline is the interplay of working memory and executive function, as described in cognitive science: a bounded workspace holds only what is in play for the next step, while a control process decides what to do with it, checks results against intentions and decides when to stop. Working memory loses information when overfilled, which is why people write things down, and the loop's invariant that the message list is the only state parallels the way a person who keeps no external notes can act only on what they currently hold in mind. Executive function, with its monitoring of progress and inhibition of repeated unproductive actions, corresponds loosely to the repeat detector and the guards, and metacognition, the monitoring of one's own thinking, corresponds to the harness's ability to notice that a run is stuck. The design lesson is to supply the control that the workspace cannot supply for itself: externalize state, check progress against the goal on a schedule, and interrupt perseveration.

**Where the analogy stops.** A person senses fatigue and frustration and changes approach unprompted, whereas the loop has no internal signal of being stuck and detects it only through counters and rules that the harness designer wrote.

## What is settled and what is not

Settled:

- The message list is the only state, and the harness owns the truth about what happened.
- The model requests and the harness executes, so validation, permissions, limits and logging belong in the harness.
- Branch on the provider's stop reason, and treat output truncation during a tool call as an error state.
- Every tool call needs exactly one matching result, and failures and denials are returned as results.
- Check hard limits before each model call and record why a run ended.
- Test the harness with a scripted fake model and with replayed transcripts.

Contested or evolving:

- How thin the harness should be, and how much orchestration structure to add around the model.
- Whether and how to let the model run mutating calls in parallel, and how much to trust its own judgment of independence.
- How sophisticated repetition and progress detection should be, given false positives.
- Whether a grace turn after a limit improves user outcomes enough to justify its cost.
- How to compare frameworks fairly, since behavior differs in details that are rarely documented as guarantees.

Version-sensitive:

- Stop reason names and the full set of values, and which interfaces pause turns or return refusals, differ by provider and change over time.
- The message shapes for tool results, including whether results go in one message or several, are provider conventions.
- Whether providers stream tool arguments incrementally, and how they treat partial blocks, should be re-verified.
- Parallel tool call behavior, including how often models issue parallel calls, depends on the model and the API settings in use.
- Framework behavior for ordering, retries and state is version dependent and should be pinned by tests.

## Key terms

- **agent loop**: the repeated cycle in which the harness sends messages to the model, executes requested tools, appends results and decides whether to continue.
- **stop reason**: provider metadata stating why generation ended, used as the control signal for what the harness does next.
- **tool result**: the message block that reports a tool's output or error to the model, matched to a request by call id.
- **pairing rule**: the requirement that every tool call id have exactly one result referencing it.
- **budget guard**: a check that aborts or redirects a run when turns, tokens, time or spend pass a ceiling.
- **repeat detector**: a harness check that counts identical tool and argument pairs and intervenes after a small number of repeats.
- **transcript**: the saved message list, usage and termination reason for a run, used for replay and evals.
- **fake model**: a scripted stand-in for the model call that makes the harness deterministic for testing.
- **idempotency key**: a value that lets a tool recognize and ignore a repeated request for the same action.
- **harness**: the code and configuration around the model that runs the loop.

## Echo questions

1. **Why is the model's request to call a tool not itself an action?** The model only emits a structured request, and the harness decides whether to validate, approve and execute it, which is where safety controls live.
2. **What should the loop do when generation stops at the output token limit in the middle of a tool call?** Treat it as an error state, discard the partial call, and retry with a higher limit or a continuation, never executing truncated arguments.
3. **Why build parallel results from the original call list rather than in completion order?** Providers require each result to be paired by id and complete, and original order keeps transcripts readable and replay deterministic.
4. **Why check spend and turn limits before the model call?** A check after the response has already paid for one more request, while a pre-check ensures the harness never starts work it has decided not to afford.
