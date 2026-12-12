# Chapter 8: Structured outputs, constraints and error recovery

## Before you read

Think of the last time an automated system acted on a value it should have rejected, such as a malformed date, a wrong identifier or a duplicated charge. Was the failure that the value was the wrong shape, that it was the wrong content in the right shape, or that the system responded to a failure in the wrong way? Predict which of the three is hardest to catch with a schema alone.

## Why this matters

An agent sits between a probabilistic text generator and deterministic systems that expect exact inputs. Every boundary where model output becomes machine input is a place where a plausible but wrong string can cause real damage: a tool argument, a final answer parsed by downstream code, a handoff message to another agent. At the same time, every tool the agent calls can fail in ways that have nothing to do with the model, and the response to failure is a design decision that is easy to get catastrophically wrong by applying one generic answer, usually "try again", to every case.

This chapter treats the two problems together because they share a discipline: make correctness checkable by code, classify what went wrong, and let the class choose the response. A schema converts a vague contract into a rule a validator can enforce. A taxonomy of errors converts a vague "it failed" into a decision about who should react: the harness, the model, a fallback path or a human. Experts reviewing a system should find that every consuming boundary has a schema, that every failure path has a classified handler, and that every handler has a test.

In this chapter:

- The three layers of output enforcement and the difference between syntactic and semantic validation.
- How to design schemas that guide the model rather than merely constrain it.
- Repair loops: when feeding validator messages back works, how to bound it, and what to log.
- A taxonomy of errors and a recovery policy table with one handler per class.
- Retries, idempotency and the special danger of ambiguous writes.
- Fallbacks, escalation, circuit breakers and state after failure, and how to test all of it with fault injection.

The loop mechanics of Chapter 3 and the tool design guidance of Chapter 5 are assumed, in particular the practice of writing errors for the model to read. Chapter 15 extends recovery to durable execution across crashes and long-running work, Chapter 16 covers adversarial inputs, and Chapter 17 covers the human side of escalation.

## Making output machine-checkable

Any model output that code consumes needs a schema, and enforcement works in three composable layers that guarantee different things.

### Why free text fails quietly

Free text consumed by a regular expression works until the first unusual phrasing, then fails without any signal. A downstream parser that finds no match may skip the record, take a default, or crash far from the cause. The defect is not detected at the boundary where it occurred, so the symptom appears later and elsewhere, and the cost of diagnosis rises accordingly.

A schema changes the economics. It states the contract in a form a validator can check, turns violations into countable events at the boundary, and gives the model a precise description of what is wanted. The events can be routed: counted, logged with the offending output, repaired or escalated. Failures that were previously discovered in production by their consequences become metrics that move before users notice.

There are three kinds of output that need this treatment, and they differ in risk. Tool-call arguments flow into systems that act, so errors there have side effects. Final answers flow to users or to downstream automation, so errors there propagate. Handoff messages flow to other agents or humans, and when malformed they lose information at the moment of transfer. Use schemas for all three, and let the strictness follow the consequence.

### Three layers of enforcement

The first layer is constrained generation: decoding restricted so that output conforms to a grammar or schema, where the provider supports it, usually for a subset of JSON Schema. It guarantees shape for the supported subset, and nothing more. Output can still be cut off by a token limit, and a model can still refuse in a form that is not the schema, so a parse check remains necessary.

The second layer is the tool-call schema. Declaring parameters with types, enumerations and required fields steers the model toward the declared shape. The steering is statistical unless a strict mode is offered and enabled, in which case the guarantee resembles constrained generation. Whether and how strict modes work is provider-specific and changes over time, so verify against current documentation and test it.

The third layer is validation in your own code, which checks the parsed value against types and business rules regardless of what the first two layers promised. This layer is not optional even when the others are strong, because it is the only one that knows the domain. It is also the only one under your control: it does not change when a provider changes a feature, it can be unit tested, and it applies to outputs from any source, including other agents and humans.

```mermaid
flowchart TD
    M["Model output"] --> C{"Parses and fits schema"}
    C -->|No| R["Syntactic failure"]
    C -->|Yes| S{"Passes domain rules"}
    S -->|No| X["Semantic failure"]
    S -->|Yes| OK["Accept and act"]
    R --> H["Repair or classify"]
    X --> H
```

### Syntactic versus semantic validation

Syntactic validation asks whether the value parses and fits the declared types. Semantic validation asks whether the value makes sense in the domain: the end date follows the start date, the customer exists, the refund does not exceed the order total, the currency matches the account, the quantity is within the stock limit. A perfectly formed date can be the wrong date, and a valid enumeration value can be the wrong choice.

Semantic checks matter most because they catch the failures that cause harm, and they are ordinary code. They often need to read other state: a lookup to confirm that an identifier exists, a comparison with a policy limit. Keep them deterministic and side-effect free so they can run in the validation step without risk, and unit test them with a table of valid and invalid cases.

Some semantic checks cross field boundaries and are easy to omit because no single field is wrong. A shipping address in one country with a postal code format from another passes both field checks. Maintain a list of cross-field invariants per schema, derived from incidents and domain review, and extend it whenever a production error slips through. The list is a living artifact: each entry is a past failure turned into a permanent guard.

```python
from datetime import date

def validate_booking(b, customers, max_nights=30):
    problems = []
    start, end = date.fromisoformat(b["start"]), date.fromisoformat(b["end"])
    if end <= start:
        problems.append("end must be after start, for example start 2025-03-01 end 2025-03-04")
    if (end - start).days > max_nights:
        problems.append(f"stay exceeds {max_nights} nights; split the booking")
    if b["customer_id"] not in customers:
        problems.append("customer_id not found; search customers before booking")
    return problems          # empty list means valid
```

**Takeaway.** Put a schema on every boundary where model output becomes machine input, layer constrained generation, tool schemas and your own validation, and remember that only your code can check semantics.

## Designing schemas that help the model

A schema is also a prompt: its field names, descriptions and structure shape what the model produces, so it should be designed for the writer as well as the validator.

### Fields, descriptions and enumerations

Field names and descriptions are read by the model on every call that includes the schema. Names should say what the field means in the domain, and descriptions should state the format, units and an example. A field called "date" invites ambiguity; a field described as "delivery date in ISO 8601 calendar format, for example 2025-03-04" does not. Where the provider's schema subset allows, use enumerations for closed sets, and write the meaning of each value in the description, because the model chooses between values using their names and your explanation.

Closed sets deserve one extra field: an explicit "other" or "unknown" option, ideally with a free-text explanation. A model forced to choose among categories none of which fits will choose one anyway, and the resulting data looks clean and is wrong. An escape value makes uncertainty visible and measurable, and the rate at which it is used tells you whether the taxonomy needs revision.

Required versus optional matters too. If a field is required and the information is not available, the model may fabricate a value to satisfy the schema. Making it nullable, with an instruction to use null when the information is absent, removes the pressure to invent. Review each required field by asking what the model would do if the input did not contain it.

### Ordering, reasoning fields and nesting

Order affects generation because models write fields in sequence and condition each on what came before. If a verdict field precedes its justification, the model commits to the verdict first and then rationalizes. Placing a short reasoning or evidence field before the decision field often improves decisions, because the decision is conditioned on the evidence the model has just written. This is a practical heuristic with mixed evidence across models and tasks, so test the order on your own cases before relying on it.

Keep schemas flat where possible. Deeply nested structures, large unions and recursive definitions raise the chance of invalid output, may fall outside the supported subset of constrained generation, and make repair harder because the error location is less clear. If an output is truly complex, consider splitting it into stages, with each stage producing a simple validated object that the next consumes.

Size matters as well. A schema with dozens of fields is a long form to fill out reliably. Prefer several small objects with focused purposes over one large object, and extract in a second pass what does not need to be in the first.

### Versioning and evolution

Schemas change, and consumers depend on them. Treat a schema as an interface with a version, and apply the same compatibility discipline as for any API: adding an optional field is usually safe, removing a field or changing its meaning is not. Keep the version in the output or in the harness configuration, so that logs and traces record which contract produced which data.

When a schema changes, rerun the evaluation suite (Chapter 13) with a focus on repair rates and validation failures, since a change that seems minor to a human can alter model behavior noticeably. Also keep the validator and the schema description generated from one source of truth where possible, so that the prompt the model sees and the code that checks cannot drift apart.

Model upgrades are the other source of change. A new model may follow a schema differently from its predecessor, so a repair-rate comparison is part of any model migration. Keep the historic invalid outputs from production as a regression set, because they represent exactly the edge cases your system has met.

**Takeaway.** Write schemas for the model as a reader: precise descriptions, an escape value for closed sets, nullable fields instead of pressure to invent, evidence before verdicts, small flat objects, and explicit versions.

## Repair loops

When validation fails, telling the model what was wrong and asking again is usually the cheapest recovery, provided the loop is bounded and the feedback is specific.

### What a good repair message contains

A repair loop appends the failed output and the validator's message to the conversation and requests a corrected version. The quality of the message determines the success rate. "Invalid output" gives the model nothing to act on. A useful message names the field, the rule it broke, the value received and a valid example: "end_date 2025-02-30 is not a real date; use a calendar date in ISO format such as 2025-02-28".

This is the same principle as the teaching tool errors of Chapter 5: the model reads the error as text and should be able to act on it without guessing. Where several problems exist, list them all in one message rather than revealing them one at a time, since each round trip costs a full model call.

Do not include sensitive data from the failed output in messages that persist beyond the run if the data should not be logged. The repair message is a good place for field names and rule descriptions and a poor place for echoing personal values.

```python
def repair(messages, call_model, validate, max_repairs=2):
    for attempt in range(max_repairs + 1):
        reply = call_model(messages, tools=[])
        problems = validate(reply.text)
        if not problems:
            return reply.text, attempt          # attempt count is a metric
        messages = messages + [
            reply.as_message(),
            {"role": "user",
             "content": "Validation failed:\n- " + "\n- ".join(problems)
                        + "\nReturn a corrected version only."},
        ]
    raise ValueError(f"still invalid after {max_repairs} repairs: {problems}")
```

### Bounding the loop and choosing the unit of repair

Bound repair tightly, usually to one or two attempts. If a second attempt fails with the same error, a third rarely helps, because the model is likely to be stuck on a misunderstanding that more of the same feedback will not resolve. Each attempt costs a model call and adds the failed output to the context, so loops that run long are expensive and make the window noisier, which feeds the degradation described in Chapter 4.

Prefer narrow repair to full regeneration. If one field of a large object failed, ask for only that field and merge it, or apply a deterministic fix where one exists: normalizing a date format, trimming whitespace, mapping a known synonym to the canonical enumeration value. Use the model for judgment and code for mechanical cleanup. Deterministic normalization before validation removes a large share of trivial failures without any model call.

When the bound is reached, the loop must end in a defined state: escalate, return a partial result clearly labeled as such, or fail visibly. Silently accepting an invalid output after the final repair is the worst option.

### Repair rate as a leading indicator

Count repairs. The share of runs that needed one or two repairs, broken down by schema and by field, is a sensitive signal. A rise after a prompt change, a schema edit or a model switch indicates that something regressed, often long before task success metrics move. A field that is repaired in a large share of runs usually has a poor description or an ambiguous meaning, and the fix belongs in the schema rather than in a higher repair limit.

Log the original output, the validator message and the repaired output together, so a reviewer can see systematic patterns. Over time, these logs identify which deterministic normalizers to add, which descriptions to clarify and which fields to split.

Treat the repair rate as a gate in the release process (Chapter 13) and as a production dashboard item (Chapter 14). The metric is cheap and available for free from the loop itself. A large jump in repairs at constant task success may mean the system is silently spending more, which connects to the cost view in Chapter 18.

**Takeaway.** Feed specific validator messages back, bound the loop to one or two repairs, prefer narrow fixes and deterministic normalization, and track repair rate as an early regression signal.

## A taxonomy of errors

Recovery starts with classification, because the right response depends on the kind of failure and one generic handler is wrong for most of them.

### Four classes and an ambiguous middle

Transient errors come from the environment: timeouts, rate limits, brief outages. The same call may succeed later, so the harness should retry with backoff, and the model usually should never see them. Input errors come from the model's arguments: wrong type, missing field, unknown identifier. The model can fix these given good feedback. Logic errors come from a plan that cannot work: a precondition is false or a step contradicts another. Retrying changes nothing, and the model must change strategy. Policy errors come from rules: permission denied, approval required, a limit reached. The agent must stop or escalate, and retrying a policy error is at best pointless and at worst an attempt to evade a control.

The ambiguous middle is where mistakes happen. A server error might be transient, or it might mean that the input triggered a bug on the server. A timeout on a write might mean the write failed or the response was lost. Handle ambiguity by bounded retry for reads and by verification for writes, then reclassify as persistent and surface the failure with context if it continues.

Add one more class in practice: ambiguous write, an operation with side effects whose outcome is unknown. It gets its own handler because neither retry nor abandonment is safe without checking state.

### Classification in the tool layer, not in prose

Make the class explicit in the tool layer. Return a structured error with a class, a message written for the model and, for transient errors, a retry hint. The loop then dispatches on the class instead of on guesses. The harness assigns the class from status codes and exception types, with the mapping kept in one place, and never by parsing English in an error string, which changes with the service's wording.

The classification table below is the artifact to build and review. Each row has a handler and a visibility rule: whether the model sees the error at all. Each row also needs a test, so the table in the repository and the tests correspond one for one.

| Error class | Example | Handler | Model sees it |
| --- | --- | --- | --- |
| Transient | Timeout, rate limit, brief server error | Harness retry with backoff and jitter | No, unless it persists |
| Input | Bad date, unknown identifier | Teaching error and bounded repair | Yes, with field and valid example |
| Logic | Precondition false, plan cannot work | Change strategy, replan | Yes, with the reason |
| Policy | Permission denied, approval required | Stop or escalate | Yes, as a stop condition |
| Ambiguous write | Timeout on a payment | Verify state, then decide | Yes, after verification |

```mermaid
flowchart TD
    F["Failure"] --> T{"Same call likely to work later"}
    T -->|Yes| RT["Harness retries with backoff"]
    T -->|No| I{"Can the model fix its input"}
    I -->|Yes| RP["Teaching error and bounded repair"]
    I -->|No| P{"Policy or permission stop"}
    P -->|Yes| ES["Stop and escalate"]
    P -->|No| ST["Change strategy or degrade"]
```

### Keeping noise out of the context

Every failed attempt shown to the model becomes history it must reason about. If the harness retries a transient failure twice and then succeeds, the model should see only the success, perhaps with a brief note in a trace. Showing the failures invites odd plans, such as the model deciding that a tool is unreliable and avoiding it, and spends tokens on irrelevant material.

When a transient error persists and is surfaced, say so plainly and concisely: the service did not respond after three attempts over ten seconds, the operation was not performed, and alternatives are available. The model needs the conclusion and the consequence, not the log of attempts.

For input and logic errors, the opposite holds: the message should be rich, because the model must act on it. The rule of thumb is that the model sees what it can act on and nothing else, and the harness absorbs what only it can handle. Complete attempt histories belong in traces for humans, as Chapter 14 describes.

**Takeaway.** Classify failures in the tool layer from structured signals, give each class one handler with a test, treat ambiguous writes as their own class, and show the model only what it can act on.

## Retry, change of strategy and idempotency

Retrying is correct for a narrow set of failures, and its safety depends entirely on whether repeating the operation is harmless.

### Retries belong in the harness

Implement retry in the harness with exponential backoff, random jitter, a small maximum attempt count and a total time budget. Backoff spaces out attempts so that a struggling service can recover. Jitter prevents many clients from retrying in lockstep and creating a synchronized storm. If the service provides a retry-after signal, honor it. The attempt bound and the time budget keep a long outage from consuming the entire run.

Placing retries in the harness rather than asking the model to retry has three advantages: the logic is deterministic and testable, the noise stays out of the context, and the cost is a sleep rather than a model call. It is also essential to avoid retry amplification. If a tool retries three times internally and the agent loop retries the tool three more times, the downstream service sees nine calls, and layered systems multiply further. Decide where retries live, retry in one layer, and document it.

```python
import random, time

class ToolError(Exception):
    def __init__(self, kind, message):
        super().__init__(message)
        self.kind = kind            # transient | input | logic | policy

def call_with_retry(fn, args, attempts=3, base=0.2, budget_s=10.0):
    start = time.monotonic()
    for i in range(attempts):
        try:
            return {"ok": True, "value": fn(**args)}
        except ToolError as e:
            out_of_time = time.monotonic() - start > budget_s
            if e.kind != "transient" or i == attempts - 1 or out_of_time:
                return {"ok": False, "kind": e.kind, "message": str(e)}
            time.sleep(base * (2 ** i) * (0.5 + random.random()))
```

### Changing strategy

When a failure will not go away, repeating the action is waste, and the right move is a different approach. A message that says this call failed for reason X, the earlier approach is unlikely to work, and alternatives such as Y exist, gives the model what it needs to pivot. Without that, models often repeat the same call with trivial variations.

Pair the message with the repeated-call detector from Chapter 3: if the same tool is called with materially identical arguments several times, the harness interrupts with a notice instead of waiting for the step budget to run out. A budget remains the backstop, as the loop mechanics describe.

Logic errors need special care because the fault is in the plan. The response is to replan with the new fact, not to patch the last step. In planner-executor designs (Chapter 10), this means returning control to the planner with the failure as input, so the plan is revised rather than the failing step being retried or skipped.

### Idempotency and ambiguous writes

Idempotency is the property that performing an operation twice has the same effect as performing it once. Reads are idempotent, so retrying them is safe. Many writes are not: creating a payment, sending an email or appending a record can duplicate. A timeout on a write does not prove failure, because the request may have succeeded and the response been lost.

The reliable defense is an idempotency key: the caller attaches a unique token, generated once per logical operation and reused across retries, and the backend recognizes a repeat and returns the original result instead of repeating the effect. Where the backend does not support keys, use a state check: before retrying, query whether the effect already exists, for example whether a payment with this reference was recorded. If neither is possible, the safe handling is to escalate to a human with the facts, not to retry.

The central hazard is exactly this: a downstream server error combined with a generic retry can replay a payment. Mutating tools should declare, in their definition, whether they are idempotent and how, so the harness can decide the handling automatically, and so reviewers can audit the list of mutating tools without keys (a standard checklist item below).

**Takeaway.** Retry only transient failures, inside the harness, in one layer, with bounded backoff; change strategy for persistent logic failures; and make writes idempotent by key or verify state before any retry.

## Fallbacks, escalation and degradation

When recovery fails, the system should end in a deliberate state that preserves value and safety, not in a stack trace or a silent guess.

### Fallback chains and graceful degradation

A fallback is an alternative path to the same goal: a secondary data source, a simpler model, a cached result, a deterministic rule for the common case. Design fallbacks in order of fidelity, and make each one visible in the output. A response built from cached data should say that it is cached and how old it is; a response from a smaller model after the primary failed should be recorded as such.

Graceful degradation means returning a partial result clearly labeled as partial. An agent that gathered five of seven required facts can return the five with an explicit statement of what is missing and why, which is far more useful than failing or, worse, filling the gaps with plausible inventions. The labeling requirement is the safety property: downstream consumers must be able to tell a complete result from a partial one by a field, not by reading prose.

Fallbacks have their own failure modes. A fallback that is rarely exercised is rarely tested, and it may be broken when needed. Include fallback paths in fault-injection tests, and review whether the fallback is safe for the same actions as the primary. A cheaper model that is acceptable for summarization may be unacceptable for approving transactions.

### Escalation and the handoff message

Escalation hands the task to a human or a more capable process with the context needed to continue. Its quality is determined by the handoff message. A good handoff states the goal, what was tried, why each attempt failed, the current state of any side effects, and the specific decision needed. A bad handoff says "something went wrong, please check" and forces the receiver to reconstruct the history from logs.

Use a schema for handoffs, since they are a machine-to-human boundary like any other. Required fields typically include the user's goal, the steps completed with outcomes, the blocking condition, any partially applied changes that need cleanup, a recommended next action and the deadline or urgency. Validate that the fields are populated, and review sampled handoffs regularly, because they are the place where recovery quality becomes visible to people.

Escalation is also a policy question: which situations go to a human regardless of what the model thinks. Approval-required actions, repeated failures of the same class, low-confidence outputs on high-stakes decisions, and anything touching a policy boundary are typical triggers. Chapter 17 covers the operating model for human review, including queue design and the risk of approval fatigue.

### Failing safe

Where the system cannot continue safely, it should stop with the state left consistent. A multi-step operation that fails halfway may leave a partial change: an order created but not charged, a file written but not registered. Define for each multi-step workflow what compensating action restores consistency, or whether the steps can be ordered so that a failure at any point leaves a valid state.

The saga pattern from distributed systems is applicable: each step has a compensating step, and on failure the harness runs the compensations in reverse order. Compensation is not always possible, since an email cannot be unsent, and that is a design input: place irreversible steps last, behind a confirmation, so that failures occur before them. Chapter 15 develops this together with checkpointing and resumption.

When in doubt, prefer an explicit stop with a clear message over a best guess on an action with side effects. The cost of a human reviewing a stopped run is bounded; the cost of a wrong autonomous payment, deletion or message may not be.

**Takeaway.** Define the end states in advance: ordered fallbacks that label their fidelity, partial results marked as partial, structured handoffs with full context, and safe stops that leave state consistent.

## Circuit breakers and testing recovery

Local recovery logic is not enough when a dependency fails for a long time, and none of it can be trusted until failures have been injected on purpose.

### Circuit breakers and bulkheads

A circuit breaker tracks recent failures of a dependency and, past a threshold, stops calling it for a cool-down period, failing fast with a clear message. After the cool-down it allows a probe call, and if that succeeds it closes again. Without a breaker, every run keeps spending time and retries on a dependency that is down, multiplying load on a service that is trying to recover, and each agent run stalls for the full retry budget.

In an agent, the breaker should return a classified error that the model can act on: this tool is currently unavailable, expected to recover in a few minutes, alternatives are these. It should also feed a fallback or an escalation, so users see a degraded but honest service. Share breaker state across runs, because per-run state cannot detect an outage until each run has failed separately.

Bulkheads isolate resources so that one failing tool or tenant cannot exhaust shared capacity: separate concurrency limits and queues per dependency. They matter in agent systems because a slow tool can hold many concurrent runs open and starve healthy work.

```mermaid
stateDiagram-v2
    [*] --> Closed
    Closed --> Open: failures exceed threshold
    Open --> HalfOpen: cool-down elapsed
    HalfOpen --> Closed: probe succeeds
    HalfOpen --> Open: probe fails
```

### State after failure

Failure leaves residue: partial writes, held locks, half-created resources, an inconsistent conversation history. Recovery must account for what the world now looks like, and the harness should record, per run, which side effects have been committed. A run log of mutating calls with their keys and results makes it possible to resume correctly, to compensate, and to tell a human exactly what was done.

The conversation state also needs care. If a tool call was issued and the run crashed before the result was appended, resuming requires deciding whether the call executed. Idempotency keys make that decision safe. Without them, resumption has the same ambiguity as a timeout.

Do not let the model reconstruct state from memory of the transcript when the harness has authoritative records. After a failure, supply the verified state in the next prompt: here are the operations that completed, here are those that did not, here is what remains. This mirrors the principle in Chapter 4 that facts that must be exact belong in structured notes, not in the model's recollection.

### Fault injection and the policy table

Test recovery by causing failures. A fault-injection harness wraps tools so that they can be told to time out, return rate-limit errors, return malformed data, fail after performing the effect, or fail permanently. For each row of the recovery policy table, write a test that injects that fault and asserts the handler's behavior: the retry count, the message the model sees, the escalation produced, the absence of duplicate effects.

Include the nasty cases: a write that succeeds but whose response is lost, a failure during the second step of three, a dependency that fails for the whole run, a validator that rejects the repair output too, and two simultaneous failures. Deterministic fake tools make these tests fast and repeatable, and they belong in CI (Chapter 13).

In production, controlled chaos experiments on a small share of traffic can verify that fallbacks and breakers work against real infrastructure, though that is an operational maturity step and requires strong blast-radius limits. The core claim holds at any scale: recovery logic that has never run under failure should be assumed broken.

**Takeaway.** Add breakers and bulkheads for sustained failures, keep an authoritative record of side effects, and prove every recovery path by injecting the fault it is meant to handle.

## Design decisions and trade-offs

| Decision | Options | Choose when | Cost or risk |
| --- | --- | --- | --- |
| Output enforcement | Prompt only; tool schema; constrained generation; plus own validation | Always add own validation; use constrained generation where the schema fits the supported subset | Constrained decoding guarantees shape not truth; supported subsets are limited and provider-specific |
| Repair strategy | No repair, fail; one to two repairs; full regeneration; deterministic normalization first | Normalize deterministically, then allow one or two narrow repairs | Each repair is a model call; unbounded loops waste cost and noise the context |
| Where retries live | Model decides; harness only; per layer | Harness only, in a single layer | Layered retries multiply load; model-driven retries are nondeterministic and noisy |
| Write safety | Idempotency keys; state check before retry; escalate to human | Keys when the backend supports them; state check otherwise; escalation for irreducible ambiguity | Keys require backend support; state checks add latency; escalation adds human cost |
| Failure end state | Fail visibly; partial result; fallback; escalate | Partial or fallback for reads; escalate or fail for consequential writes | Fallbacks may be rarely tested; partial results can be misused if not labeled |
| Dependency protection | None; per-run limits; shared circuit breaker with bulkheads | Shared breaker for dependencies used by many concurrent runs | Mis-tuned thresholds cause false trips or late detection |

The hardest call is how much recovery to automate on consequential writes. Automatic retry with idempotency keys is safe and cheap when the backend supports it, and teams should insist on keys for any new payment, ordering or messaging tool. The difficult case is a legacy backend with no keys and no way to query state, where a timeout leaves the outcome unknowable. The defensible choice there is to stop and hand off with the facts, accepting the human cost, because the alternative is a policy of occasionally duplicating or dropping a financial action. The evidence on how often ambiguous writes occur in practice is mostly anecdotal and depends on infrastructure, so measure the rate of write timeouts in your own traces before deciding how much engineering this case deserves.

## Failure modes

### Failure: One handler for every error

**Symptom.** Runs retry permission errors, repeat invalid arguments and loop on logic failures, with cost spikes and occasionally duplicated side effects.

**Cause.** The tool layer returns undifferentiated errors, and the loop applies a blanket retry or lets the model decide.

**Fix.** Classify in the tool layer from status codes and exception types, publish a policy table with one handler per class, and test each row.

**Detect it with.** Metrics of errors by class and handler, a count of retries per class (nonzero retries on policy errors is a defect), and tests that mirror the table.

### Failure: Replayed write after an ambiguous timeout

**Symptom.** A customer is charged twice, an email is sent twice, or a record is duplicated after a downstream outage.

**Cause.** The write timed out, the harness or model retried, and the original request had in fact succeeded. No idempotency key or state check existed.

**Fix.** Require idempotency keys on mutating tools, verify state before retrying writes, and escalate when neither is possible.

**Detect it with.** A reconciliation job that finds duplicate effects, fault-injection tests that lose the response after the effect, and an audit of mutating tools without keys.

### Failure: Schema valid but semantically wrong

**Symptom.** Records pass validation and land downstream with impossible or inconsistent values, such as an end date before the start or a refund above the order total.

**Cause.** Enforcement stopped at shape, and no semantic or cross-field checks exist.

**Fix.** Add deterministic domain checks and cross-field invariants, derived from incidents, with unit tests and clear error messages for repair.

**Detect it with.** Downstream rejection rates, periodic invariant scans over stored outputs, and eval cases built from past semantic failures.

### Failure: Unbounded or ineffective repair loop

**Symptom.** Some runs spend many model calls on the same validation error, and cost and latency rise with no gain in success.

**Cause.** No attempt bound, vague validator messages, or regeneration of the whole object each time.

**Fix.** Bound repairs to one or two, give field-level messages with examples, normalize deterministically first, and end in a defined state at the bound.

**Detect it with.** Repair-count histograms by schema and field, cost per run percentiles, and alerts on repair rate rising after a deployment.

### Failure: Transient noise in the transcript

**Symptom.** The model avoids a tool that is actually fine, or builds odd plans around earlier failures, and context fills with error text.

**Cause.** Retries are visible to the model, so every failed attempt becomes history to reason about.

**Fix.** Retry inside the harness, show only persistent failures with a concise conclusion and consequence, and keep attempt logs in traces.

**Detect it with.** Transcript audits for repeated error messages, tool-avoidance rates after errors, and token counts of error text per run.

### Failure: Untested fallback

**Symptom.** When the primary path fails, the fallback also fails or behaves unsafely, and the incident is worse than it would have been without it.

**Cause.** The fallback was written once and never exercised, or it has weaker guarantees than the primary and was used for actions that need them.

**Fix.** Put each fallback under fault-injection tests, state which actions it is permitted for, label its output, and exercise it periodically in production.

**Detect it with.** Fallback activation counts and success rates, scheduled drills, and diffs between primary and fallback outputs on shadow traffic.

### Failure: Breaker absent during sustained outage

**Symptom.** An outage in one dependency causes long stalls across all runs and amplifies load on the failing service as it tries to recover.

**Cause.** Each run retries independently with no shared failure state, and no bulkhead limits the concurrency held by the slow tool.

**Fix.** Add a shared circuit breaker with a cool-down and probe, per-dependency concurrency limits, and a fast-fail message that triggers fallback or escalation.

**Detect it with.** Latency percentiles per dependency during incidents, retry volume against failing services, and breaker state transitions in dashboards.

## Pre-flight checklist

- [ ] Does every boundary where model output feeds code, including handoffs between agents, have a schema and a validator?
- [ ] Are semantic and cross-field invariants checked in deterministic code, with unit tests built from past failures?
- [ ] Does every closed-set field have an explicit unknown or other value, and are absent-information fields nullable rather than required?
- [ ] Are schemas versioned, with the version recorded in traces and a repair-rate comparison run on every schema or model change?
- [ ] Is the repair loop bounded to a small number of attempts, with specific field-level messages and a defined end state at the bound?
- [ ] Is every error classified in the tool layer from structured signals, with a policy table that has one handler and one test per row?
- [ ] Do retries live in a single layer, in the harness, with backoff, jitter, an attempt cap and a total time budget?
- [ ] Does every mutating tool declare whether it is idempotent, and does each one without a key have a state check or an escalation path?
- [ ] Are transient failures hidden from the model, and are persistent ones reported with a conclusion and consequence rather than attempt logs?
- [ ] Is partial output explicitly labeled by a field, and does each fallback state the actions it is allowed for?
- [ ] Is the handoff message schema validated, and does it contain goal, steps tried, current side effects and the decision needed?
- [ ] Do fault-injection tests cover lost responses after success, mid-sequence failure and sustained dependency outage?

## Worked example

An operations team runs an agent that processes vendor invoice disputes. It extracts a structured dispute record from emails, looks up the invoice, and, when the dispute is valid and below a threshold, issues a credit through a finance API. Three problems appeared in the first month.

The first was bad data. The agent emitted a record in which the credit currency differed from the invoice currency, and the date field sometimes held a day-month-year string. The schema checked only that currency was a three-letter string and the date a string. The team tightened it to a calendar date format with an example in the description, an enumeration of currency codes with an "unknown" option, and a cross-field check that credit currency matches the invoice currency. They added a deterministic normalizer that converts common date formats before validation. Repair rate, which had been roughly one run in five (illustrative figures throughout this example), fell to a few percent, and the remaining repairs concentrated on one field, "dispute_reason", whose description was ambiguous. Rewording it removed most of the remainder.

The second was a duplicated credit. During a finance API slowdown, the credit call timed out. The original code retried inside the model loop because the error message said "request failed, try again", and the model obliged. The first request had in fact succeeded. Two credits were issued for one dispute, discovered only at month-end reconciliation. The team made three changes. The credit tool now carries an idempotency key derived from the dispute identifier and an operation counter, generated once and reused across retries. The harness classifies timeouts on that tool as an ambiguous write, which triggers a lookup of existing credits for the dispute before any retry. If the lookup itself fails, the run produces a handoff to the finance queue with the goal, the invoice, the attempt and a note that the effect is unverified.

The third was a runaway during an outage. When the finance API was down for an hour, each run retried for its full budget, and the retry traffic delayed the service's recovery. A shared circuit breaker now opens after a threshold of failures in a short window, and runs during the open period skip the credit step, produce a labeled partial result ("dispute validated, credit pending") and queue the credit for later by a worker that observes the same idempotency rules.

The team then built the policy table, with one row for each class and a fault-injection test for each, including a test that performs the credit and then loses the response. That last test failed on the first run, revealing that the state lookup used the wrong key field, a defect that would have reappeared in production at the next timeout. After the fix, the duplicate-credit reconciliation count stayed at zero over the following quarter, an outcome that depends on the key and the lookup rather than on the model's behavior at all.

## The human mirror

The human counterparts are error monitoring and metacognition, together with executive function: people check their own work against a standard, notice when something has gone wrong, decide whether to retry, change approach or ask for help, and learn from the feedback. Error-monitoring work in cognitive psychology generally finds that corrective feedback is more useful when it is specific and prompt, which supports specific repair messages, and people are also known to persist with a failing action unchanged, which is a pattern worth interrupting and supports repeated-call detection and strategy changes. Checklists in professional practice, as in surgery and aviation, reduce omissions by making verification external to memory, the same role that schema validation and invariant lists play. The designer should take from this that self-monitoring is more reliable when anchored in explicit external criteria, and that escalation is a normal part of competent work, not a failure.

**Where the analogy stops.** A person who notices an error draws on a wide understanding of context and consequences, whereas an agent's check is only as good as the criteria supplied, so semantic validation and escalation rules must be written explicitly and cannot be assumed to emerge from the model.

## What is settled and what is not

**Settled**

- Any output that code consumes needs a schema, and validation in your own code is required even where constrained generation is used.
- Shape validity does not imply correctness, so domain and cross-field checks are needed.
- Errors should be classified by who can act on them, with distinct handlers for transient, input, logic and policy failures.
- Retries belong in the harness with backoff, jitter and bounds, and are safe for writes only with idempotency keys or state verification.
- Repair loops should be bounded, specific and measured, and failures need a defined end state.
- Recovery paths should be verified by fault injection.

**Contested or evolving**

- How much structure to impose on reasoning steps, and whether evidence-before-verdict ordering helps consistently across models.
- The best balance between strict constrained generation and free generation with repair for complex outputs, where strict decoding may affect quality.
- How much recovery should be left to the model's judgment versus encoded in the harness as the models improve.
- The right tuning of circuit breaker thresholds for variable-latency agent workloads.
- Production chaos testing of agent systems, where practice is immature.

**Version-sensitive**

- Which JSON Schema features are supported by a provider's constrained generation or strict tool mode, and whether guarantees hold with streaming or refusals.
- How a given model handles schema descriptions, field order and large enumerations, which can shift between versions.
- Provider error codes, rate-limit headers and retry-after semantics, and whether client libraries retry automatically.
- Whether a provider's SDK adds its own retries, which can stack with harness retries.
- Idempotency support in specific third-party APIs.

## Key terms

- **Constrained generation**: decoding restricted so that output conforms to a grammar or schema, guaranteeing shape but not correctness.
- **Syntactic validation**: checking that a value parses and fits the declared types and structure.
- **Semantic validation**: checking that a value makes sense in the domain, including cross-field rules and references to existing state.
- **Repair loop**: re-prompting the model with the validator's specific error so it corrects its own output within a small bound.
- **Transient error**: an environmental failure, such as a timeout or rate limit, that the same call may survive later.
- **Input error**: a failure caused by the model's arguments, such as a wrong type or unknown identifier, that the model can fix given feedback.
- **Policy error**: a rule-based stop such as permission denied or approval required, which calls for stopping or escalating rather than retrying.
- **Idempotency key**: a token generated once per logical operation that lets a backend recognize and collapse duplicate requests.
- **Ambiguous write**: a side-effecting operation whose outcome is unknown, such as a timeout on a payment, which requires verification before any retry.
- **Circuit breaker**: a mechanism that stops calling a failing dependency after a threshold and retests it after a cool-down.
- **Fault injection**: deliberately producing failures in tests to verify that recovery behaves as specified.

## Echo questions

1. **Constrained decoding is on and every output parses, yet a record has an end date before its start date. What is missing?** Semantic validation in your own code, since constrained generation guarantees shape for the supported schema subset and not domain correctness.
2. **A tool call fails with a server error twice and then succeeds. What should the model see?** Only the success, because transient retries belong in the harness and showing failed attempts adds noise the model must reason about.
3. **A payment call times out and the tool has no idempotency key. What is the safest handling?** Verify the payment state, and if verification is impossible, escalate to a human with the facts instead of retrying.
4. **Repair attempts rise from a small share of runs to a large share after a prompt change. How should that be read?** As an early regression signal worth investigating, often pointing to an ambiguous field description or a model or schema change, rather than as a reason to raise the repair limit.
