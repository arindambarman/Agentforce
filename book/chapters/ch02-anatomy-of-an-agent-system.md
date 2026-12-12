# Chapter 2: Anatomy of an agent system

## Before you read

Sketch, from memory, the boxes of an agent system you have worked with, and mark which box you would blame first when a run goes wrong. Then ask which box holds the state that makes a run reproducible.

## Why this matters

The model is the most visible component of an agentic application and usually the smallest part of its engineering. The rest is a harness: the code that builds the context window for each call, defines and executes tools, enforces limits, stores state, filters inputs and outputs, asks humans for approval and records what happened. Teams that treat the model as the system tend to discover the harness the hard way, through incidents that no prompt change can fix.

A shared anatomy has a practical payoff. It gives reviewers a map for asking where a given property is enforced. Where is the spend limit enforced, and by what? Where does untrusted text enter the context? Which component holds the only copy of the run's state? Which layer can refuse an action even if the model asks for it? Systems that cannot answer these questions in terms of named components are rarely safe to operate.

This chapter builds the map in layers: the model, the loop and its state, the tools and the environment they touch, the context and memory that feed the model, and the control plane of guardrails, permissions, oversight and observability that surrounds everything. It closes with reference topologies and the question of where to draw boundaries. Later chapters treat each layer in depth, and this one makes the cross-references explicit so that the book can be read as a whole.

In this chapter:

- A component map of an agent system and what each component owns.
- The model as a stateless, nondeterministic function, and what that implies for the harness.
- The loop, its state and its limits as the core of the harness.
- Tools and the environment as the agent's only means of acting.
- Context and memory as the model's only means of knowing.
- The control plane: guardrails, permissions, human oversight and observability.
- Reference topologies and the boundary decisions that distinguish them.

## The component map

An agent system is a small set of components with clear ownership, and most review questions reduce to finding which component owns a property.

### Seven components

The map used in this book has seven components. The model produces the next decision. The loop controller runs the cycle of calling the model, executing requested tools and deciding when to stop. The tool layer defines the actions available, validates arguments and executes them against the environment. The context builder assembles what the model sees on each call. The memory and state stores hold what persists beyond one call or one run. The control plane applies guardrails, permissions, approvals and budgets. The observability layer records what happened so it can be replayed and measured.

Not every system implements each as a separate module, and a small system may fold several into one function. The value of the map is conceptual: each component has a distinct responsibility and a distinct way of failing, and a defect is easier to locate when the question is "which component owned this?" rather than "why did the agent do that?".

```mermaid
flowchart TD
    U[User or trigger] --> L[Loop controller]
    L --> C[Context builder]
    C --> M[Model]
    M --> L
    L --> T[Tool layer]
    T --> E[Environment]
    E --> T
    T --> L
    C <--> S[Memory and state stores]
    L --> P[Control plane]
    P --> T
    L --> O[Observability]
    T --> O
    M --> O
```

### Who owns what

Reading the map by ownership gives a compact review table. The model owns choice among options it is shown, and nothing else: it cannot execute anything, remember anything or enforce anything. The loop controller owns sequencing and termination. The tool layer owns the exact semantics of every action, including argument validation and error reporting. The context builder owns what the model is allowed to know on this turn. The stores own durability. The control plane owns refusal: it is the only component that should be trusted to say no, because it is code that does not read untrusted text as instructions. Observability owns evidence.

This division yields a rule of thumb for assigning requirements. Anything that must hold regardless of what the model says belongs in a component made of code, such as the control plane or the tool layer. Anything that benefits from flexibility and judgment, such as choosing a search query, belongs to the model. Requirements placed in the wrong component fail in characteristic ways. A permission rule written into the prompt is a hope, and a rule written into the tool layer is a fact.

### The boundary around the system

Beyond the seven components lie the external parties: users, operators, the services the tools call, other agents and the model provider. Each boundary is a trust boundary. Text arriving from users and from tool results is data that may contain instructions, and the harness must treat it as untrusted regardless of its source. The provider is a dependency whose availability, latency and behavior can change without notice. Naming these boundaries early prevents the common error of treating the whole system as one trust domain, which Chapter 16 shows to be the root of many security failures.

**Takeaway.** Seven components, each with a distinct duty, make most questions answerable by naming an owner. Put any guarantee in code components, and leave judgment to the model.

## The model as a component

The model is a stateless, nondeterministic function from a token sequence to a continuation, and every other component exists partly to compensate for those two properties.

### Stateless by construction

A language model keeps nothing between calls. Everything it knows about the run is in the messages sent on that call: the system instructions, the tool definitions, the conversation so far and the results of previous tool calls. The loop's message list is therefore the only state the model can see, and the harness decides what that list contains. This is the single most clarifying fact about agent engineering. When the agent "forgets" something, the information was not in the list. When it "remembers" something, it was.

Several consequences follow. Reproducing behavior requires recording the exact messages. Long runs require a policy for what to keep as the list grows, which is the subject of Chapter 4. Cross-session memory is not something the model has but something the harness builds by writing to a store and reading back, as Chapter 7 discusses. And continuity across a crash is a harness property: if the list is persisted, the run can resume, and if it is not, the run is lost.

### Nondeterministic by default

Sampling from a probability distribution means two calls with the same input can differ. Lowering the sampling temperature reduces variation but does not guarantee identical outputs, because other sources of variation, such as batching and numerical effects on the provider's side, may remain. Treat determinism as unavailable and design for variance: tests should assert on properties and distributions, not on exact strings, and a single passing run is weak evidence.

This matters most at decision points. A model choosing between two tools may choose differently on identical inputs, so correct behavior has to be robust to either choice, or the choice has to be made by code. Chapter 12 returns to how to measure behavior under variation, and Chapter 13 to how to gate releases on distributions rather than single runs.

### What the model decides and what it cannot

On each turn the model produces either text for the user or one or more tool call requests, each naming a tool and supplying arguments. That is its entire interface. The model does not see the code of the harness, does not observe the environment except through tool results and cannot verify that a tool call actually executed. If a tool result is wrong, delayed or truncated, the model reasons from what it received.

It follows that the model's capabilities are bounded by the interface designed for it. A model given a vague tool with ambiguous errors will behave poorly regardless of its strength, and a model given a precise tool with informative errors will behave well. This idea, treated in Chapter 5 as the agent-computer interface, is why engineering attention is better spent on tool contracts than on elaborate prompts. Choosing among models is a separate decision, covered under cost and latency in Chapter 18, and is better treated as a configuration of the harness than as an identity of the system.

**Takeaway.** The model is stateless and nondeterministic. The harness must supply state, persistence and reproducibility, and must be designed to tolerate variance at every decision point.

## The harness: loop, state and limits

The loop controller is short code with long consequences, and its correctness determines whether the rest of the system can be trusted.

### The loop in outline

Each iteration sends the messages and tool definitions to the model, reads the response, and appends the assistant message to the list exactly as returned. It then checks why generation stopped. If the model requested tools, the harness executes each request, appends the results, and iterates. If the model finished its turn, the loop returns the text. Provider APIs report the stop reason in a field whose values differ between vendors, and the harness should branch on that field, not on whether the text looks final. A response cut off by an output limit in the middle of a tool call is a classic source of corrupted runs, and one a naive loop will treat as completion.

```python
def run(task, model, tools, limits):
    messages = [{"role": "user", "content": task}]
    for step in range(limits.max_steps):
        reply = model.call(messages, tool_defs(tools))
        messages.append(reply.as_message())      # append exactly as returned
        if reply.stop_reason == "end_turn":
            return reply.text
        if reply.stop_reason != "tool_use":
            raise RunAborted(reply.stop_reason)  # truncated, refused, paused
        results = [execute(tools, call) for call in reply.tool_calls]
        messages.append({"role": "user", "content": results})  # format is provider specific
        limits.charge(reply.usage)               # spend and time guard
    raise RunAborted("step budget exhausted")
```

The pseudocode omits error handling for brevity, but already shows the structure Chapter 3 develops: the message list as state, the stop reason as the control signal, results appended together after the call that requested them, and limits checked inside the loop.

### State that outlives a call

The message list is the minimal state, and most systems add more. A run may need an identifier, a cumulative cost, a count of tool calls, a plan, a scratch file or a record of which side effects have already occurred. The last of these is the most important. When a loop is retried after a crash, the harness must know whether the payment tool was already called, and without that record the retry may pay twice.

Where to keep state is a real design decision. In-memory state is fast and lost on a crash. State persisted after every step survives crashes at the cost of write latency and the need for a schema. Chapter 15 covers durable execution, in which a workflow engine records each step so that a run can resume exactly where it stopped. The anatomy lesson is that state ownership must be explicit: name the component that holds each piece of run state and the failure that would lose it.

### Limits as first-class configuration

A loop without limits is a defect waiting for a traffic pattern. The harness should enforce, at minimum, a maximum number of steps, a maximum amount of context, a maximum wall-clock time and a maximum spend per run, with clean abort behavior and a logged reason for each. It should also detect degenerate patterns, such as the same tool call with the same arguments repeated, which usually signals a loop that is stuck rather than productive.

Limits are not only protective. They shape behavior, since a harness can tell the model how many steps remain and let it plan accordingly, though the enforcement must remain in code. A limit expressed only in the prompt is advice. For example, a budget of eight tool calls enforced by the loop produces a clear termination and a clear log entry, while the same budget in the prompt produces an agent that sometimes counts wrong. Chapter 18 develops cost budgets and Chapter 15 covers recovery after an abort.

**Takeaway.** The harness owns sequencing, state and limits. Make state ownership explicit, record side effects, and enforce every budget in code.

## Tools and the environment

Tools are the only way an agent acts, so the tool layer defines both the system's power and its risk.

### A tool is a contract

A tool consists of a name, a description, an input schema and an implementation. The model sees the first three and the implementation's results. The description is documentation for a reader that has never seen the code, and its quality shapes selection. The schema constrains arguments, and the harness should validate against it before executing, since a model can produce arguments that parse but violate semantic rules, such as an identifier that does not exist or an amount with the wrong sign.

Results are as important as inputs. A tool that returns an error as a stack trace gives the model little to recover with, while a tool that returns a short message naming the problem and the valid options allows self-correction. Chapter 5 treats these design questions in depth. The anatomy point is that the tool layer is the place for all deterministic safety logic: validation, normalization, idempotency keys and permission checks.

```mermaid
sequenceDiagram
    participant M as Model
    participant H as Harness
    participant V as Validator
    participant X as Tool implementation
    participant E as Environment
    M->>H: tool call with arguments
    H->>V: check schema and permissions
    V-->>H: accepted or rejected with reason
    H->>X: execute accepted call
    X->>E: act with scoped credentials
    E-->>X: result
    X-->>H: structured result or error
    H-->>M: tool result message
```

### Categories of action

It helps to classify tools by effect. Read tools observe the environment and are cheap to get wrong, subject to data exposure. Write tools change state inside systems the organization controls, and can usually be reversed, with effort. External-effect tools send messages, spend money or alter things outside the organization's control, and cannot be recalled. A fourth category is tools that execute code, which can do any of the above and need sandboxing as a matter of course.

Classification drives controls. Read tools may run freely with logging. Write tools might need idempotency keys and per-run quotas. External-effect tools usually need approval gates or a design that keeps the final action in code. Code execution needs isolation with no ambient credentials. This matrix can be written down and reviewed, and the review is cheap compared with discovering the category of a tool during an incident.

### Credentials and scope

A tool runs with credentials, and the scope of those credentials is the scope of the worst thing the agent can do. The principle of least privilege applies with extra force, since the decision to call the tool is made by a model that processes untrusted text. Credentials should be scoped to the task, short-lived where possible and bound to the identity of the end user when the action is performed on their behalf. A shared administrator credential in a tool means every injection becomes an administrator-level incident. Chapter 16 develops the threat model, and the anatomy rule is simple: the tool layer, not the model, holds credentials, and it holds as few as it can.

**Takeaway.** Treat each tool as a contract with validated inputs, informative errors and scoped credentials, and classify tools by effect so controls match risk.

## Context and memory

The context builder decides what the model knows on each turn, and its choices are among the most powerful and least visible levers in the system.

### What goes into a call

A single model call is assembled from several parts: system instructions that set role and rules, tool definitions, retrieved or injected knowledge, the conversation and tool-result history, and the current task. Each part competes for a finite budget, the context window. Beyond the hard limit, a longer context also costs more and tends to degrade the model's use of material in it, so more is not simply better. The selection problem is real: what to include, in what order and at what level of detail.

The order matters because of caching and attention. Stable material at the front of the prompt can be reused by provider-side caching, which reduces cost and latency, and volatile material should come later. Where the evidence is thin, treat position effects as an empirical question to measure on the specific model and task, since claims about attention to the start or end of a long context depend on model generation. Chapter 4 covers context engineering in detail.

### Working memory, scratch space and long-term memory

Three kinds of memory appear in agent systems. The context window plays the role of working memory in this analogy: immediate, limited and rebuilt on each call. A scratch store, such as a notes file or a plan object that the agent can read and write through tools, is an external extension of working memory that survives context trimming. Long-term memory, such as a vector index, a database of facts or summaries of past sessions, persists across runs and is accessed by retrieval.

Each has distinct failure modes. Working memory overflows or fills with noise. Scratch stores drift out of date or get overwritten. Long-term memory returns stale, irrelevant or even adversarial content, and an agent that writes to its own memory can poison later runs. Chapter 7 treats retrieval and memory in detail. The anatomy lesson is that memory is not a property of the model but a set of stores with read and write policies, and those policies deserve the same review as a database schema.

### Context as an attack and error surface

Everything placed in the context is something the model may follow. Tool results, retrieved documents and user uploads can contain text that looks like instructions. Even benign content can mislead: a stale document, a tool error that suggests a wrong remedy, a long irrelevant output that crowds out the task. The context builder is therefore both a quality lever and a security boundary, and it should mark provenance, truncate and sanitize tool output, and keep untrusted content separate from instructions where the platform allows.

A useful practice is to be able to print, for any step of any run, the exact context the model received. Without it, debugging is speculation, and with it most incidents become readable. This capability is cheap if designed in at the start and expensive to add later, which is why logging belongs to the anatomy and not the afterthought.

**Takeaway.** Context is the model's only source of knowledge, so its assembly is a core component. Treat memory as stores with policies, and treat all injected content as potentially adversarial.

## The control plane

Guardrails, permissions, human oversight and observability form a control plane that must operate independently of the model's judgment.

### Guardrails at three points

Guardrails check content at three points. Input guardrails examine what enters the system, such as a user message or a retrieved document, for policy violations or injection patterns. Tool-call guardrails examine proposed actions before execution, and are the most important because they stand between a decision and its effect. Output guardrails examine what is returned to the user or written to a system of record. Each point can use deterministic rules, classifiers or a second model, and the choice trades coverage against reliability.

No guardrail is complete. Classifiers miss novel attacks, and rules miss everything not anticipated. The sound posture is defense in depth: assume any single layer will fail and make sure that a failure of one does not produce a harmful action. Deterministic checks at the tool layer, such as refusing to send to addresses outside an allowed domain, are the backstop, because they do not depend on any model reading anything. Chapter 16 develops this view.

### Permissions and approvals

Permissions answer what an agent may do, and approvals answer when a person must confirm. Both belong to the control plane, and both need clarity about identity: on whose behalf is this action taken, and with whose authority? An approval is only meaningful if the approver sees what will happen, in terms they can evaluate, and has realistic time and information to decide. A flood of low-value approval prompts trains people to click through, which converts a control into a ritual.

Design approvals for a few high-stakes, well-explained moments, and make the rest of the system safe enough not to need them. Chapter 17 covers oversight and governance, including how to decide which actions need which level of review and how to measure whether the oversight is effective.

### Observability as evidence

Observability records enough to answer, after the fact, what the system saw, decided and did. At minimum this means a trace for each run with a span per model call and tool call, the full messages, timings, token counts, costs, stop reasons, errors and the identity of the requester. With traces, a team can replay a failure, cluster trajectories, measure tail cost, build evaluation sets from real cases and demonstrate to auditors what happened.

Privacy and retention need design, since traces contain user data and may contain secrets returned by tools. Redaction, access control and retention limits belong with the logging design. Chapter 14 covers the practice of tracing and debugging, and Chapter 13 shows how traces become regression tests. The anatomy rule is that observability is a component in its own right, and without it the other six cannot be operated.

**Takeaway.** The control plane must be code that does not depend on model judgment. Layer guardrails, design approvals for few high-stakes moments, and record traces as first-class evidence.

## Reference topologies and boundary decisions

The same components can be arranged in a few recurring topologies, and the arrangement determines latency, failure behavior and operational burden.

### Synchronous, interactive agents

In the simplest topology the loop runs in a request handler while a user waits, streaming progress. The run's state lives in memory, runs are short, and the user can interrupt. This suits tasks lasting seconds to a few minutes. Its weaknesses are exposure to process crashes, timeouts at network intermediaries, and the difficulty of resuming if a connection drops. Teams often start here and discover its limits when a run takes longer than a gateway timeout.

Mitigations include persisting the message list after each step, streaming events to the client so that progress is visible, and decoupling the run from the connection so that a disconnect does not kill the work. Once those are added, the system has moved partway to the next topology.

### Asynchronous and durable agents

For runs lasting minutes to hours, the loop moves into a background worker with persisted state, driven by a queue or a workflow engine. The user submits a task and receives a handle, and progress is observed by polling or events. This topology supports retries, resumption, scheduling and human approvals that wait for hours. It costs more in infrastructure and requires careful treatment of idempotency, since steps may be executed more than once. Chapter 15 covers the mechanics.

A related variant is the ambient or event-driven agent, triggered by events such as incoming mail or a monitoring alert, with no user waiting. These systems have no natural point at which a human sees the result, which raises the stakes on oversight and on measuring outcomes. Chapter 24 treats them in detail.

### Multi-agent and delegated topologies

In multi-agent topologies, an orchestrator delegates parts of a task to subagents, each with its own context and tool set, and integrates their results. The anatomy of each subagent is the same seven components, and the orchestrator adds a boundary: what it passes down and what it takes back. Hand-offs are lossy, because a subagent sees only what it is given, and the orchestrator sees only what the subagent returns.

The benefits are context isolation, parallelism and specialization of tools and permissions. The costs are coordination overhead, duplicated context, harder debugging and a larger attack surface, since a compromised subagent output enters the orchestrator's context. Chapter 11 develops when this trade is worthwhile. The point for now is that adding agents multiplies components, and each new boundary needs the same review as the first.

```mermaid
flowchart LR
    subgraph Sync[Interactive]
        S1[Client] --> S2[Handler with loop]
    end
    subgraph Async[Durable]
        A1[Client] --> A2[Queue] --> A3[Worker with loop]
        A3 --> A4[State store]
        A3 --> A5[Event stream]
    end
    subgraph Multi[Delegated]
        O[Orchestrator] --> W1[Subagent one]
        O --> W2[Subagent two]
    end
```

**Takeaway.** Choose the topology from run duration, need for resumption and who is waiting. Each additional boundary, whether a queue or a subagent, multiplies the components to review.

## Design decisions and trade-offs

| Decision | Options | Choose when | Cost or risk |
|---|---|---|---|
| Where state lives | In memory, persisted per step, workflow engine | Persisted per step for runs beyond a minute, engine when approvals or retries span hours | Persistence adds latency and schema work, in-memory loses runs on crash |
| Framework or hand-written loop | Own loop, library, managed runtime | Own loop for learning and for narrow needs, library when its state model is understood, managed runtime for speed to market | Libraries hide loop behavior and change it on upgrade, own loops need maintenance |
| Where guarantees are enforced | Prompt, tool layer, control plane | Tool layer or control plane for anything that must always hold | Prompt-only rules fail under adversarial or unusual input |
| Tool surface | Few general tools, many specific tools | Few well-described tools when the model can compose them, specific tools when errors are costly | Many tools raise selection errors and context cost, general tools raise misuse risk |
| Context policy | Keep all, truncate, summarize, retrieve on demand | Truncate or summarize as runs grow, retrieve when knowledge is large | Summaries lose detail, retrieval can miss, keeping all hits limits and cost |
| Approval design | Approve every action, approve high stakes only | High stakes only, with safe defaults for the rest | Too many prompts cause rubber-stamping, too few leave risk uncovered |
| Trace detail | Metadata only, full messages | Full messages with redaction when debugging and evaluation matter | Full capture raises privacy and storage burden |

The hardest call in this chapter is whether to build on a framework or to own the loop. Frameworks accelerate the first prototype and supply integrations, tracing and state management, and for many teams that is the right trade. The risk is opacity: a framework upgrade that subtly changes how parallel tool results are ordered, or how state is checkpointed, can alter behavior with no change in application code, and teams that never read the loop cannot diagnose it. A reasonable position is to write the loop once by hand, with tests, even if production uses a framework. The exercise supplies the mental model for judging what a framework does, makes upgrades auditable through replay tests, and keeps the option of leaving. Where the team lacks time to do this, pin versions and keep recorded trajectories as regression fixtures.

## Failure modes

### Failure: Guarantee in the prompt

**Symptom.** A rule such as "never refund more than the order total" holds in testing and fails in production on unusual phrasing or after a long conversation.

**Cause.** The rule was placed in the model's instructions, which the model follows probabilistically, instead of in a component made of code.

**Fix.** Move the rule to the tool layer or control plane, for example by validating the amount in the refund tool against the order record and rejecting violations with an informative error.

**Detect it with.** A review table listing each invariant and the component that enforces it, plus adversarial test cases that attempt each invariant violation.

### Failure: Invisible state

**Symptom.** A run cannot be reproduced and a crash loses work. Retries repeat side effects, such as sending a message twice.

**Cause.** State is spread across framework objects and memory, with no persisted record of the message list or completed side effects.

**Fix.** Persist the message list and a side-effect ledger after each step, key tool calls with idempotency tokens and make the retry path consult the ledger.

**Detect it with.** A crash test that kills the worker at each step and verifies that resumption produces no duplicate effects.

### Failure: Context starvation

**Symptom.** The agent loses track of the task partway through a long run, repeats work or contradicts earlier decisions.

**Cause.** The context builder truncated or summarized away information the task still needed, or large tool outputs crowded out the goal.

**Fix.** Pin the goal and key constraints, bound tool output size and summarize deliberately with tests that check retention of critical facts.

**Detect it with.** Trajectory review at the turn where behavior diverged, with the exact context printed, and a measure of context size by component over the run.

### Failure: Over-broad credentials

**Symptom.** A prompt injection in a retrieved document causes access to data unrelated to the user's request.

**Cause.** Tools run with a shared high-privilege credential, so any model decision inherits full authority.

**Fix.** Scope credentials to the task and the end user, separate read and write tools, and enforce authorization in the tool layer on every call.

**Detect it with.** A credential inventory per tool, and red-team tests that plant instructions in data sources and observe which resources are reachable.

### Failure: Silent harness change

**Symptom.** Behavior shifts after a dependency upgrade with no change to prompts or model. Tool results are matched to the wrong calls or ignored.

**Cause.** The library's loop changed handling of parallel tool calls, stop reasons or message ordering, and the application never tested the loop itself.

**Fix.** Pin versions, add replay tests that feed recorded model responses through the harness and assert on state, and review changelogs for loop semantics.

**Detect it with.** A regression suite of recorded trajectories run on every dependency change, with diffs in tool-call pairing and stop-reason handling flagged.

### Failure: Approval fatigue

**Symptom.** Reviewers approve nearly everything within seconds, and an unsafe action passes with a click.

**Cause.** Approvals were requested for routine actions with little context, so reviewers learned to treat them as noise.

**Fix.** Reduce approvals to high-stakes actions, show what will change in plain terms with before and after values, and sample approved actions for audit.

**Detect it with.** Approval latency and rejection rate metrics. Near-zero rejection with very short decision times indicates a ritual and not a control.

## Pre-flight checklist

- [ ] A component map exists naming the model, loop controller, tool layer, context builder, stores, control plane and observability, with an owner for each.
- [ ] Every invariant that must always hold is listed with the code component that enforces it, and none relies on the prompt alone.
- [ ] The exact context sent to the model can be printed for any step of any recorded run.
- [ ] The loop handles every stop reason, including truncation, refusal and paused turns, and has tests for each.
- [ ] Hard limits on steps, time, context and spend are enforced in code and abort with a logged reason.
- [ ] Run state, including a ledger of completed side effects, is persisted, and a crash test shows resumption without duplicate effects.
- [ ] Every tool is classified as read, write, external effect or code execution, and controls match its class.
- [ ] Tool credentials are scoped to the task and the end user, and no tool holds shared administrator rights.
- [ ] Content from tools, documents and users is treated as untrusted, with provenance recorded and sanitization applied.
- [ ] Approvals are limited to high-stakes actions and show the approver a clear before and after view.
- [ ] Traces with full messages, timings and costs are retained under defined redaction and retention rules.
- [ ] Framework and dependency versions are pinned and a replay suite runs on every upgrade.

## Worked example

This is an illustrative composite scenario, and its numbers are examples, not measurements. A logistics company built an agent to resolve shipment exceptions: delayed containers, customs holds, mismatched documents. The first version was a single function. It built a prompt from the exception record, called the model with eight tools, executed whatever the model requested and looped until the model stopped. State lived in a local variable, and the function ran inside a web request.

Within a month three incidents occurred. A long customs case exceeded the gateway timeout, killing the process mid-run. On retry the agent sent the carrier a second rebooking request, because nothing recorded that the first had succeeded. In a separate case a tool result from the carrier portal contained a paragraph of text addressed to "automated systems" that instructed them to cancel the booking and re-enter it; the agent complied, because the cancel tool was available and unguarded. The third incident was quieter: after a library upgrade the agent began citing the wrong carrier's status in about one case in twenty, which took two engineers a week to trace to a change in how the library ordered results of parallel tool calls.

The team's response was to draw the component map and ask, for each incident, which component should have owned the failure. The crash and duplicate request belonged to state: they moved the run to a background worker, persisted the message list after every step, and added a side-effect ledger with idempotency keys on every write tool. The cancellation belonged to the tool layer and control plane: cancellation became an external-effect tool requiring approval, with the approver shown the booking, the stated reason and the source of that reason. Tool results were wrapped with provenance markers and long free text from external portals was truncated and labeled as untrusted data. The ordering bug belonged to the harness: the team pinned the library, recorded forty real trajectories as fixtures, and added a replay test that failed on any change in call and result pairing.

Afterward they added a trace for every run and found, within a week, that twelve percent of exceptions were resolved by the same three-step sequence. Those became a fixed sub-flow, and the agent handled the residue. None of the fixes touched the prompt. All of them were changes in components that the first design had not distinguished, which is the practical argument for drawing the map before building.

```mermaid
sequenceDiagram
    participant W as Worker
    participant S as State store
    participant M as Model
    participant T as Tool layer
    participant A as Approver
    W->>S: load run state
    W->>M: context with exception record
    M-->>W: request cancel booking
    W->>T: validate cancel request
    T->>A: show booking, reason and source
    A-->>T: approve or reject
    T->>S: record side effect with idempotency key
    T-->>W: result
    W->>S: persist messages
```

## The human mirror

The human counterpart is the relationship between working memory and external aids. People have a small working memory, and skilled performers extend it with notes, checklists, diagrams and tools, which hold information the mind cannot, and with long-term memory built by practice. The learning-science nodes here are working memory and cognitive load: a designer who ignores them overloads the mind, and a designer who respects them offloads what can be offloaded and reserves attention for decisions. As a design heuristic, an agent harness plays a similar role for the model. The context builder is the structured workspace on the desk, the scratch store is the notepad, the retrieval index is the reference shelf, and the checklist-driven control plane is the pre-flight routine that a pilot follows because memory alone is not trusted with safety-critical steps. A designer should take from this that reliability comes from the arrangement of external structures around a limited core, not from the strength of the core alone.

**Where the analogy stops.** A person carries continuity and goals between interactions without anyone building it, while the model has only what the harness supplies each call, and a person who skips a checklist still brings understanding and judgment to the task, which should not be assumed of a model, whose behavior can change with the context it is given.

## What is settled and what is not

**Settled**

- The model is stateless between calls, and the message list is the state the model sees.
- Guarantees that must always hold belong in code components, not in prompts.
- Tool contracts, including validation and informative errors, strongly influence behavior.
- Hard limits must be enforced by the harness, and runs must be traceable.
- Credentials should be scoped, and tool and retrieved content must be treated as untrusted.

**Contested or evolving**

- Whether teams should adopt a framework, own the loop or use a managed runtime, since the answer depends on team size and lifetime of the system.
- How much to rely on model-based guardrails versus deterministic checks.
- How best to structure long-term memory, and whether the agent should manage its own memory writes.
- How far multi-agent decomposition improves results over a single well-equipped agent.

**Version-sensitive**

- Stop-reason values, tool-call message formats and parallel tool-call behavior differ among providers and API versions and change over time.
- Context window sizes, caching behavior and the degree to which long contexts degrade performance depend on the model.
- Framework abstractions and managed-runtime features are changing quickly, so verify what a given version actually does before depending on it.

## Key terms

- **harness**: the code and configuration around the model that runs the loop, builds context, executes tools and enforces limits.
- **loop controller**: the component that sequences model calls and tool executions and decides when a run stops.
- **tool layer**: the component that defines available actions, validates arguments and executes them against the environment.
- **context builder**: the component that assembles the instructions, tool definitions, knowledge and history sent on each model call.
- **context window**: the finite span of tokens the model can consider on a single call.
- **message list**: the ordered record of messages sent to the model, which is the only state the model sees.
- **control plane**: the code-based layer of guardrails, permissions, approvals and budgets that operates independently of model judgment.
- **guardrail**: a check on inputs, proposed tool calls or outputs that blocks or modifies content violating policy.
- **idempotency key**: a token attached to an action so that repeating it has the effect of doing it once.
- **side-effect ledger**: a durable record of actions already performed, consulted on retry to avoid repeating them.
- **observability**: the recording of traces and metrics sufficient to replay and analyze what a system saw, decided and did.

## Echo questions

1. **Why is the message list the most important piece of state in an agent?** The model keeps nothing between calls, so the list is everything it knows, and recording it makes runs reproducible.
2. **Which component should enforce a rule that must never be violated?** A code component such as the tool layer or control plane, because it does not depend on the model following instructions.
3. **Why should a retry consult a side-effect ledger?** Without a record of completed actions, resuming a crashed run can repeat irreversible effects such as payments or messages.
4. **What makes an approval step ineffective?** Frequent, low-context requests train reviewers to approve by reflex, so approvals should be few, high stakes and clearly explained.
