# Appendix J: Myths, rules of thumb and review questions

This appendix is a working tool for reviewers and builders. It has four parts: twenty-five myths with the corrected statement, the mechanism behind the correction and a test that distinguishes the two; sixty rules of thumb, each with its scope and the conditions under which it fails; eighty pointed architecture-review questions grouped by area, with what a good answer sounds like and a red-flag answer; and a one-page glossary of anti-patterns. Every entry points to the chapter that grounds it. Where a claim depends on current models or products it is marked Version-sensitive, and the reader must re-verify it. Illustrative numbers are labelled "for example".

How to use it: read the myths once to calibrate arguments you will hear in design meetings, keep the rules as defaults that need a reason to override, and carry the questions into reviews. A rule of thumb is a default under uncertainty, not a law. The "fails when" column is the part to read first.

```mermaid
flowchart TD
    A["Claim heard in a design meeting"] --> B{"Is it in Part 1 as a myth?"}
    B -->|yes| C["Run the listed test on your own system"]
    B -->|no| D{"Is there a rule in Part 2?"}
    D -->|yes| E["Check scope and fails-when before applying"]
    D -->|no| F["Ask the Part 3 question for that area"]
    C --> G["Record the evidence in the design review"]
    E --> G
    F --> G
```

## Part 1: Twenty-five myths

Each myth is stated the way it is usually heard. The correction says what holds instead. The mechanism explains why. The test is something a team can run or inspect, not an opinion.

### Myths about what agents are

| # | Myth | Corrected statement and mechanism | Test | Chapter |
|---|------|-----------------------------------|------|---------|
| 1 | Any system that calls a model with tools is an agent. | An agent is defined by who owns control flow. If code fixes the path and the model fills in steps, it is a workflow, with structural rather than statistical confidence in its sequence. | List every branch decision. If code makes all of them, it is a workflow and should be reviewed as one. | 1 |
| 2 | More autonomy is always more capable, so a mature system is a fully autonomous one. | Autonomy adds variance, debugging surface, latency and governance load. It pays only when the path is unknowable and the result is verifiable. | Try to enumerate the path on a whiteboard. If you can, a workflow or router is enough. | 1, 9 |
| 3 | A stronger model removes the need for harness engineering. | The model is stateless between calls and nondeterministic. State, limits, validation, permissions and logging must be supplied by code however strong the model is. | Remove the harness limits in a test environment and replay a hard case. Observe what bounds the run. | 2, 3 |
| 4 | Multi-agent designs are the natural next step after a single agent. | A single agent with good tools is the right default. Delegation adds a coordination tax and more tokens, and helps mainly on breadth-first or context-overflow problems. | Compare against a measured single-agent baseline on the same tasks, with cost reported. | 11 |

### Myths about context, tools and memory

| # | Myth | Corrected statement and mechanism | Test | Chapter |
|---|------|-----------------------------------|------|---------|
| 5 | A larger context window means context management is no longer needed. | Quality can degrade before the window is full, and every turn re-sends the history. Tool results dominate growth in most long runs. | Run probe questions that need early facts late in the run at several context fill levels on your model. | 4 |
| 6 | Put every rule in the system prompt and the model will follow it. | A prompt is a request, not a guarantee. Rules with financial, legal or safety effect must be enforced in code, with the prompt used for explanation and tone. | Try to violate the rule with an adversarial input. If only the prompt stops it, it is not enforced. | 2, 20 |
| 7 | Wrapping every API endpoint as a tool gives the agent full capability. | One-to-one wrappers bloat definitions, overlap in descriptions and force the model to chain calls it never inspects. Task-shaped tools reduce turns and errors. | Count tool calls per task and look for chains whose intermediate results are never used. | 5 |
| 8 | Adopting MCP makes tools safe and well designed. | MCP standardizes plumbing, discovery and transport. It does not fix tool design, evaluation or trust, and third-party servers are untrusted input with host authority. | Review a server's descriptions and results for instructions, and test its definitions against your policies. | 6, 16 |
| 9 | Vector search is retrieval, and retrieval is memory. | Knowledge (reviewed, shared) and memory (runtime, per user or task) have different trust, admission and deletion rules. Retrieval quality is a separate measurable property. | Compute recall and rank metrics on labeled questions before generation, and check that each store has its own admission rule. | 7 |
| 10 | Long-term memory always makes agents better. | Memory adds stale, wrong or poisoned entries, and writes from untrusted content are an injection vector. Public evidence for autonomous consolidation in production is thin. | A/B the agent with and without memory on your tasks, and inject an adversarial payload into a memory write path. | 7 |

### Myths about quality and evaluation

| # | Myth | Corrected statement and mechanism | Test | Chapter |
|---|------|-----------------------------------|------|---------|
| 11 | Structured output or constrained decoding guarantees correct output. | It guarantees shape, not truth. Domain and cross-field checks are still needed, and validation in your own code is required either way. | Feed a schema-valid but semantically wrong case, such as a refund above the order total, and see what rejects it. | 8 |
| 12 | If it worked in the demo, it will work in production. | A demo set contains cases chosen to succeed. A balanced eval needs should-not-act, clean and adversarial cases with pinned environments. | Compare demo cases with a sample of real traffic. Count how many production cases look nothing like the demo. | 12, 25 |
| 13 | A passing run proves the change is safe. | A single run of a nondeterministic agent is a noisy estimate. Gates need repeated trials, with the count reported, and thresholds above measured noise. | Run the same suite several times unchanged. If the spread overlaps your gate margin, the gate is not informative. | 13 |
| 14 | An LLM judge agrees with humans, so it can grade everything. | Raw agreement is inflated by class imbalance, and judges drift when versions change. Calibration needs chance-corrected measures against human labels and recalibration. | Compute a chance-corrected agreement on a labeled sample and rerun it after any judge change. | 12, 13 |
| 15 | Grading the final answer is enough. | Agents take actions. The final text can look right while the state is wrong or a constraint was violated along the way. | Grade by system state and by constraint properties on the trajectory, then compare with outcome-only grading. | 13, 20 |
| 16 | Tuning the prompt until the eval passes is the same as improving the agent. | Repeated tuning against a fixed set overfits it. Held-out data and fresh cases from production incidents detect this. | Score on a held-out set that no one looked at during tuning and compare to the development score. | 12, 13 |

### Myths about safety and operations

| # | Myth | Corrected statement and mechanism | Test | Chapter |
|---|------|-----------------------------------|------|---------|
| 17 | A good system prompt, delimiters or a classifier stops prompt injection. | Injection cannot currently be eliminated by prompting or training alone. Design must bound the damage: least privilege, egress control, isolation and confirmation. | Plant an instruction in a retrieved page and ask what the worst reachable action is, with the model fully persuaded. | 16 |
| 18 | Asking for human approval on every action is the safe default. | Constant prompts cause rubber-stamping. A gate must be justified by information or accountability, bound to the exact payload, and expire. | Measure approval rate, time to approve and the share of approvals with edits. Near-total instant approval signals a rubber stamp. | 17 |
| 19 | Retrying makes a flaky call reliable. | Retrying a non-idempotent write without a key or an evidence check duplicates side effects, and stacked retries multiply load. | Kill the process between the effect and the result record, resume, and count the side effects. | 8, 15 |
| 20 | Tracing the final answer is enough observability. | Failures live in intermediate steps. Step-level records, one run id and per-step cost are needed, and transcripts are sensitive data. | Pick a bad production run and try to explain it from logs alone, without rerunning it. | 14 |
| 21 | Averages describe latency and cost well enough. | Agent runs have heavy tails from loops and serial tool chains. Percentiles, per-step attribution and a join to quality are needed. | Plot the percentile distribution per run and find the cause of the slowest runs. | 14, 18 |
| 22 | Switching to a cheaper model cuts cost. | Cost is dominated by turns and re-sent input, and must be judged per successful task under an eval gate. A cheap path can ship silent errors. | Compute cost per successful task before and after, with the same quality gate. | 18 |

### Myths about people and rollout

| # | Myth | Corrected statement and mechanism | Test | Chapter |
|---|------|-----------------------------------|------|---------|
| 23 | Containment or deflection rate shows a service agent is working. | Containment can rise while resolution and satisfaction fall. It must be read with resolution, repeat contact and satisfaction. | Sample contained conversations and check whether the customer's problem was actually resolved. | 20, 25 |
| 24 | Prompt, model and retrieval changes are configuration, not releases. | Each one changes behavior and can regress it. Each needs an evaluation, a version record and a rollback. | Ask whether the last prompt edit had a recorded eval result and a named approver. | 13, 25 |
| 25 | Because agents resemble human cognition, human learning findings transfer to designing them. | Human analogies are a source of design hypotheses, not evidence. Agents have no biology, no rest state and no human-style understanding. | Convert each analogy into a testable mechanism and measure it on the system. | 26 |

## Part 2: Sixty rules of thumb

A rule of thumb compresses experience into a default. Each rule below names its scope, meaning where it is reasonable to apply it, and when it fails, meaning the conditions under which following it blindly causes harm. None of the rules contains an invented number. Where a rule would need a quantity, the quantity is yours to measure.

### Scoping and architecture rules

| # | Rule | Scope | Fails when | Chapter |
|---|------|-------|-----------|---------|
| 1 | Start at the simplest rung of the ladder that could work and move up only on measured failure. | New projects with a measurable task. | The simplest design cannot meet a hard requirement, such as a long unknowable path, so a measurement would only waste a cycle. | 1 |
| 2 | If you can enumerate the path, write a workflow. | Tasks with a stable, known structure. | The path is enumerable in principle but changes weekly, and maintaining the code costs more than the variance. | 1, 9 |
| 3 | Confine the agent to the variable step and keep the rest in code. | Hybrid designs with one open-ended step. | The variable step touches the others so tightly that the boundary leaks state in both directions. | 1, 9 |
| 4 | Enforce must-hold invariants in code and leave judgment calls to the model. | Anything with money, law, safety or tenancy. | The invariant cannot be expressed as a check, in which case route to a human decision instead. | 2, 20 |
| 5 | Use deterministic checks before model-based checks. | Validation and gating steps. | The property is genuinely semantic and no cheap deterministic proxy exists. | 9 |
| 6 | Place a gate right after the step most likely to introduce bad data. | Chains of dependent model steps. | The gate adds a failure path nobody defined, turning it into an unbounded retry loop. | 9 |
| 7 | Give a router a closed label set with an explicit other path. | Classification and routing. | The label space is genuinely open, in which case route by retrieval or by human triage. | 9 |
| 8 | Parallelize only branches proven independent. | Fan-out workflows. | Independence holds for the data but not for shared rate limits, shared state or shared assumptions. | 9 |
| 9 | Default to one agent with good tools before adding agents. | Any multi-agent proposal. | The context genuinely overflows or the work is breadth-first and parallel, as in broad research. | 11 |
| 10 | Do not delegate tightly coupled edits. | Coding or document editing by several workers. | Workers own disjoint files or sections, with versioned shared state. | 11 |
| 11 | Treat an orchestrator's plan as untrusted data and validate it before dispatch. | Orchestrator-worker systems. | Validation is too shallow to catch semantic overlap between subtasks, which needs a second check, or the plan is fixed and trivial. | 10, 11 |
| 12 | Prefer an API to a GUI agent when one exists. | Computer-use and browser automation. | The API is missing, gated or does not expose the needed capability. | 22 |

### Context, tools and memory rules

| # | Rule | Scope | Fails when | Chapter |
|---|------|-------|-----------|---------|
| 13 | Measure tokens by component before optimizing context. | Any long-running agent. | The system is short-lived and the budget is nowhere near binding. | 4 |
| 14 | Clear stale tool results before summarizing. | Long runs dominated by tool output. | Cleared results are needed later and the agent has no way to refetch them. | 4 |
| 15 | Order the prompt stable first and volatile last. | Systems that benefit from prefix caching. | The provider offers no prefix reuse, or personalization forces early volatility. | 4, 18 |
| 16 | Compaction needs a keep-verbatim list and a probe test. | Long runs that compact. | Probes only cover facts you thought of, so unanticipated constraints are still lost. | 4 |
| 17 | Keep a small always-loaded core and fetch the rest on demand. | Large corpora or tool catalogs. | Extra turns cost more than the saved tokens, or the model fails to ask for what it needs. | 4, 7 |
| 18 | Fix the tool before fixing the prompt. | Tool misuse and argument errors. | The failure is in task decomposition or policy, which no tool change can reach. | 5 |
| 19 | A tool description says what it does, when to use it, when not to, and what it returns. | All model-facing tools. | The description grows so long that it dominates context and hides the key sentence. | 5 |
| 20 | Use enums and constrained types for closed sets. | Arguments with a finite domain. | The set changes often and the schema falls out of sync with the backend. | 5, 8 |
| 21 | Never truncate silently. State totals and how to get more. | Any tool that returns lists or text. | A hard transport limit forces cutting and the tool cannot signal it. | 5 |
| 22 | Make every write tool safe to retry. | Any mutating tool. | The downstream system offers no idempotency or lookup, so the tool must verify state instead. | 5, 8, 15 |
| 23 | Error messages say what happened, what is valid and what to try next. | Tool errors read by a model. | Messages leak internals or secrets, so detail must be filtered. | 5, 8 |
| 24 | Separate knowledge from memory and give each its own trust level. | Systems with retrieval and persistent state. | Both are trivial and read-only, so the split adds paperwork. | 7 |
| 25 | Measure retrieval separately from generation. | RAG systems. | There are no labeled questions yet, in which case build a small labeled set first. | 7 |
| 26 | Start retrieval from hybrid keyword and vector search with a rerank step. | Mixed prose corpora. | Structured or freshly changing data, where agentic search or direct queries do better. | 7 |
| 27 | Every memory entry carries provenance, scope and expiry. | Persistent memory stores. | The store holds only a short-lived scratch note that is discarded with the run. | 7 |

### Quality and evaluation rules

| # | Rule | Scope | Fails when | Chapter |
|---|------|-----------------------------------|-----------|---------|
| 28 | Validate structured output in your own code even with constrained decoding. | All machine-consumed output. | Deep validation of very large outputs costs more than the risk it covers, so validate the fields the consumer acts on. | 8 |
| 29 | Bound repair loops to one or two attempts and feed back specific errors. | Schema or validation failures. | The failure is systematic, so a repair only masks a prompt or schema defect. | 8 |
| 30 | Classify errors by who can act on them, and give each class one handler. | Tool and API failures. | Provider error codes are unreliable, so classification itself needs verification. | 8 |
| 31 | Write the success criterion before running the evaluation. | Every eval and release gate. | Criteria are impossible to state beforehand for exploratory work, which then needs a labeled exploration phase. | 12 |
| 32 | Include should-not-act cases in every set. | Agents that can take actions. | The agent is read-only and cannot act in error. | 12 |
| 33 | Prefer code and state graders wherever outcomes are mechanically checkable. | Tasks with checkable results. | Quality is semantic, so a model judge or human review is the only grader. | 12 |
| 34 | Calibrate every model judge against human labels with a chance-corrected measure. | LLM-as-judge setups. | The labeled sample is too small or unrepresentative to calibrate against. | 12, 13 |
| 35 | Classify a failing case as agent, case, expectation or grader defect before fixing. | Eval triage. | The team lacks time to triage, so fixes get applied to the wrong layer. | 12 |
| 36 | Report the trial count with every pass rate. | Any metric from a nondeterministic agent. | Cost limits the trials, in which case say so and widen the margin. | 13 |
| 37 | Keep regression cases and capability cases in separate suites. | CI for agents. | The suite is tiny, so splitting leaves each part too small to be informative. | 13 |
| 38 | Turn every production incident into a permanent eval case. | Any system with an incident process. | The incident cannot be reproduced in a pinned environment, so it needs a simulator first. | 13, 25 |
| 39 | Grade constraints on the trajectory, not only the outcome. | Action-taking agents. | The trajectory is so variable that constraint checks yield many false alarms. | 13 |
| 40 | Pin model, judge and tool versions when you want reproducible results. | Regression comparisons. | The provider does not guarantee stability behind an identifier. This is Version-sensitive. | 13 |

### Safety, reliability and oversight rules

| # | Rule | Scope | Fails when | Chapter |
|---|------|-----------------------------------|-----------|---------|
| 41 | Enforce step, token, time and spend limits in the harness before each model call. | Every agent loop. | Limits are so tight that they cut off legitimate hard runs, so tune them from measured distributions. | 3, 18 |
| 42 | Return failures and denials to the model as results, not exceptions. | The tool-call layer. | The failure is fatal to the run and should end it with a recorded reason. | 3 |
| 43 | Run read-only calls concurrently and mutating calls serially. | Parallel tool calls. | Reads depend on a prior write, so the calls are not independent. | 3, 18 |
| 44 | Persist intent before the effect and the result after it. | Long runs with side effects. | The storage write itself can fail between the two, which still needs a reconciliation path. | 15 |
| 45 | Give every call a deadline, and put retries in exactly one layer. | Layered clients. | A legacy layer retries internally and cannot be disabled, so the budget must be reduced elsewhere. | 8, 15 |
| 46 | Test recovery by crashing between intent and result. | Durable workflows. | The effect is naturally idempotent and a crash window is harmless. | 15 |
| 47 | Assume a model that reads untrusted content can be persuaded and bound what it can reach. | Agents with tools. | The agent has no tools and no private data, so the blast radius is low. | 16 |
| 48 | Never let private data, untrusted content and an external channel meet in one run unguarded. | Assistants with browsing or email. | A human reviews every outbound message, which narrows but does not remove the path. | 16 |
| 49 | Take tenant and user scope from authenticated state, not from model arguments. | Multi-tenant tools. | A legacy tool takes identifiers directly and cannot be changed, so a wrapper must inject and check scope first. | 16, 20 |
| 50 | Treat model output as untrusted input to every downstream consumer. | Rendering, SQL, shell and HTML paths. | The sanitizer is chosen for the wrong sink, so valid-looking output still injects, which makes sink-specific encoding the test. | 16 |
| 51 | Gate irreversible or high-impact actions and let reversible ones run with logging and undo. | Approval design. | Reversibility is only apparent, as with emails sent or money moved. | 17 |
| 52 | Bind approval to the exact resolved payload and let it expire. | Human approval steps. | The payload changes legitimately after approval, so the change must trigger reapproval. | 17 |
| 53 | Test the kill switch. | Ambient and unattended agents. | The switch relies on the same infrastructure that has failed. | 24 |

### Cost, operations and organization rules

| # | Rule | Scope | Fails when | Chapter |
|---|------|-----------------------------------|-----------|---------|
| 54 | Judge cost per successful task under an eval gate. | Cost optimization. | Success is not measurable, so cost cannot be normalized. | 18 |
| 55 | Look at turn count before switching to a smaller model. | Agent cost control. | Each turn is already minimal and the model tier is the real lever. | 18 |
| 56 | Report latency as percentiles and budget it by stage. | Interactive and voice agents. | Traffic is too low for percentiles to stabilize. | 14, 18, 24 |
| 57 | Make queue handlers idempotent with durable keys. | Event-driven and ambient agents. | Delivery is exactly once end to end and the effect is naturally idempotent, which is rare and should be verified, not assumed. | 24 |
| 58 | Grow exposure in stages with promotion and kill criteria written beforehand. | Rollouts. | Traffic is too small to reach any stage with enough data, so staged exposure needs time rather than numbers. | 25 |
| 59 | Name an owner and an on-call path before launch. | Every production agent. | An internal prototype with no users and no side effects. | 25 |
| 60 | Verify every product-specific claim against the current release before building on it. | Frameworks, platforms and models. | Verification itself is costly, so keep the list of dependencies short. | 6, 25 |

## Part 3: Eighty architecture-review questions

Ask these in order within an area. A good answer names a mechanism, an artifact or a measurement. A red-flag answer relies on a promise, an adjective or the prompt. The chapter column is where to send a team that cannot answer.

### Scope (questions 1 to 7)

| # | Question | A good answer sounds like | Red-flag answer | Chapter |
|---|----------|--------------------------|-----------------|---------|
| 1 | Who owns control flow in this system? | The decision list names which branches code owns and which the model owns. | "The agent decides everything" with no list. | 1 |
| 2 | Can you enumerate the path for the common case? | Yes, and it is a workflow. Or no, here is why the path varies. | "It could be anything" without examples. | 1, 9 |
| 3 | What would a workflow baseline score? | A measured baseline exists on the same tasks. | No baseline was built. | 1, 9 |
| 4 | What is the blast radius of the worst action? | A named worst action with who is affected and how it is undone. | "It only reads" while holding write tools. | 1, 17 |
| 5 | How will you know the task was done correctly? | A verifier: state check, test or reference answer. | "A human will look at it sometimes." | 12 |
| 6 | What is out of scope, and what does the agent do when asked? | A refusal or escalation path that is tested. | The agent tries anything it is asked. | 2, 20 |
| 7 | Which rung of the simplicity ladder is this and why not the one below? | Evidence of a failure on the lower rung. | "Agents are the future." | 1 |

### Context (questions 8 to 14)

| # | Question | A good answer sounds like | Red-flag answer | Chapter |
|---|----------|--------------------------|-----------------|---------|
| 8 | What fills the context in a typical long run? | A token breakdown by component per turn. | "Mostly the prompt" with no measurement. | 4 |
| 9 | What is the compaction trigger and what survives it? | A threshold, a template and a keep-verbatim list. | "The model summarizes when it is full." | 4 |
| 10 | How do you know compaction did not lose a constraint? | Probe questions that need early facts late in the run. | No probes. | 4 |
| 11 | Is the prompt ordered for prefix reuse? | Stable content first, volatile last, with cache hit rate monitored. | Timestamps or user names at the top. | 4, 18 |
| 12 | Which parts of context come from untrusted sources? | A map of provenance with labels in the prompt. | "It is all trusted." | 4, 16 |
| 13 | What does the agent do when a fact in context is stale or contradicted? | Facts carry source and time, and conflicts are surfaced. | Latest message always wins. | 4, 7 |
| 14 | Is the context policy versioned with the prompts? | Yes, with metrics tied to versions. | The policy lives in someone's head. | 4 |

### Tools (questions 15 to 22)

| # | Question | A good answer sounds like | Red-flag answer | Chapter |
|---|----------|--------------------------|-----------------|---------|
| 15 | Are tools shaped around user intents or around endpoints? | Task-shaped tools with chains merged where the model never inspected the middle. | One tool per REST route. | 5 |
| 16 | Do any two tool descriptions overlap, and how do they differ? | Descriptions state when not to use each tool. | The team has not compared them. | 5 |
| 17 | What does each tool return when output is large? | A concise default, totals and a way to request more. | Silent truncation or full dumps. | 5 |
| 18 | What happens on a tool error? | A message that says what happened, what is valid and what to try. | A raw stack trace or "error". | 5, 8 |
| 19 | Which tools mutate state and how is each made retry-safe? | Idempotency keys or state verification per write tool. | "Retries are rare." | 5, 15 |
| 20 | Which tool descriptions come from third parties? | A catalog with pinned, reviewed definitions. | Servers are added by individual developers. | 6 |
| 21 | How many tool definitions load per turn, and is that measured? | A count and a token cost, with on-demand loading where large. | All tools loaded always. | 4, 6 |
| 22 | Has the tool set been evaluated on multi-step tasks with transcript review? | Yes, with one variable changed at a time. | Tested only through single calls. | 5 |

### Memory (questions 23 to 29)

| # | Question | A good answer sounds like | Red-flag answer | Chapter |
|---|----------|--------------------------|-----------------|---------|
| 23 | What kinds of memory exist and where does each live? | A classification by type, scope and store. | "We use a vector database." | 7 |
| 24 | Who can write to memory and from what content? | Code-enforced admission control that rejects directive-like untrusted text. | The model writes whatever it chooses. | 7, 16 |
| 25 | Does every entry have provenance and expiry? | Source, time, scope and expiry fields are set in code. | Entries are bare text. | 7 |
| 26 | How does a user correct or delete a memory? | A user-visible path, with derivatives also removed. | Deletion removes only the source row. | 7 |
| 27 | How is one user's memory kept from another's? | Scope is enforced at the store, not by the model. | Namespacing by prompt. | 7, 16 |
| 28 | Has memory been shown to improve outcomes? | An A/B on your tasks. | "It feels more personal." | 7 |
| 29 | What happens to stored procedures when tools change? | Replay tests and review before activation. | Procedures accumulate unreviewed. | 7 |

### Orchestration (questions 30 to 36)

| # | Question | A good answer sounds like | Red-flag answer | Chapter |
|---|----------|--------------------------|-----------------|---------|
| 30 | Why is this multi-agent? | A measured gain over a single-agent baseline, with cost. | "It mirrors our org chart." | 11 |
| 31 | What does a delegation brief contain? | Objective, output format, tool boundaries, scope limits and effort budget. | One sentence of instruction. | 11 |
| 32 | How is a worker's output validated before the lead uses it? | A typed contract and a check. | Raw text is pasted into the lead context. | 11 |
| 33 | What stops handoff loops? | A hop limit and an owner field. | Agents can hand back and forth indefinitely. | 11 |
| 34 | Who owns shared state and how are conflicts resolved? | Ownership and versioning rules. | Everyone writes to the same scratchpad. | 11 |
| 35 | What is the exit of each loop, and what does the system say when it hits it? | An iteration cap, a budget and an honest unresolved state. | Loops run until the evaluator is satisfied. | 10 |
| 36 | How does the system notice that a plan has diverged from reality? | Explicit expectations checked by code. | The model decides whether it is on track. | 10 |

### Evals (questions 37 to 43)

| # | Question | A good answer sounds like | Red-flag answer | Chapter |
|---|----------|--------------------------|-----------------|---------|
| 37 | Where did the eval cases come from? | Real traffic and incidents, with some synthetic cases labeled as such. | Written by the builder to show it works. | 12 |
| 38 | Are there cases where the right answer is to do nothing? | Yes, a stated share of the set. | Every case expects an action. | 12 |
| 39 | Is there a held-out set nobody tunes against? | Yes, with a documented access rule. | The same set is used to tune and to report. | 12 |
| 40 | How were the judges calibrated? | Chance-corrected agreement against human labels, rerun on change. | "It agrees about eighty percent" with no chance correction. | 12 |
| 41 | How many trials stand behind each reported pass rate? | The trial count and the observed spread are reported. | One run. | 13 |
| 42 | What blocks a release and how was the threshold set? | A gate with a margin above measured noise, written before measurement. | "We eyeball the dashboard." | 13 |
| 43 | Who owns flaky cases and judge versions? | A named owner and pinned versions. | Flakes are rerun until green. | 13 |

### Observability (questions 44 to 49)

| # | Question | A good answer sounds like | Red-flag answer | Chapter |
|---|----------|--------------------------|-----------------|---------|
| 44 | Can you reconstruct any run step by step? | A trace with one run id across model calls, tool calls and results. | Only the final answer is logged. | 14 |
| 45 | What versions are stamped on each run? | Prompt, model, tool and policy versions. | No version fields. | 14 |
| 46 | Which alerts exist for loops, spend and drift? | Alerts on repeated calls, per-run spend and quality signals by version. | Alerts on server errors only. | 14 |
| 47 | How are percentiles and per-step cost reported? | Percentiles per stage, joined to quality outcomes. | Average latency. | 14, 18 |
| 48 | What is in the transcripts and who can read them? | Redaction, access control and retention policy. | Everything is stored indefinitely for engineers. | 14 |
| 49 | How do production failures get back into the evals? | A routine that turns incidents into cases. | They are fixed and forgotten. | 13, 14 |

### Reliability (questions 50 to 56)

| # | Question | A good answer sounds like | Red-flag answer | Chapter |
|---|----------|--------------------------|-----------------|---------|
| 50 | What happens if the process dies mid-run? | Resume from a journal with intents and results recorded. | It restarts from scratch. | 15 |
| 51 | What happens on an ambiguous timeout of a write? | The key or a lookup resolves whether it happened. | The call is retried blindly. | 8, 15 |
| 52 | Where do retries live and what bounds them? | One layer, with caps, backoff and jitter. | Retries at every layer. | 8, 15 |
| 53 | How do two workers avoid owning one run? | A lease or lock with fencing. | Both may continue. | 15 |
| 54 | What does the agent do under a sustained outage? | A breaker, an ordered fallback that labels fidelity, and a handoff. | It keeps retrying. | 8 |
| 55 | Which recovery paths have been proven by fault injection? | A list with injected faults and results. | They have never been exercised. | 8, 15 |
| 56 | What happens to a resumed run after a code change? | Versioned journals and a compatibility rule. | Resume under changed code is untested. | 15 |

### Security (questions 57 to 64)

| # | Question | A good answer sounds like | Red-flag answer | Chapter |
|---|----------|--------------------------|-----------------|---------|
| 57 | If injection fully succeeds, what is the worst reachable action? | A named action and the controls in front of it. | "The model will not follow it." | 16 |
| 58 | Does any run combine private data, untrusted content and an external channel? | A map showing which controls break the combination. | Not analyzed. | 16 |
| 59 | Where does tenant or user identity come from in each tool? | Authenticated session state. | An argument supplied by the model. | 16, 20 |
| 60 | What credentials does the agent or sandbox hold? | Scoped, short-lived credentials per task. | Ambient developer credentials. | 16, 19 |
| 61 | What can the agent send out of the network? | An egress allowlist. | Open internet access. | 16, 22 |
| 62 | How is model output sanitized before rendering, SQL or shell? | Sink-specific encoding and validation. | Output is rendered as is. | 16 |
| 63 | What is the threat model for third-party servers and descriptions? | Review, pinning and change detection. | Trust by reputation. | 6, 16 |
| 64 | Is untrusted content isolated from consequential tools? | A reader and actor split or an equivalent boundary. | One agent reads pages and sends payments. | 11, 16 |

### Oversight (questions 65 to 70)

| # | Question | A good answer sounds like | Red-flag answer | Chapter |
|---|----------|--------------------------|-----------------|---------|
| 65 | Which actions require approval and why those? | A policy tied to impact and reversibility. | Everything, or whatever engineering felt like. | 17 |
| 66 | What does the approver see? | The exact resolved payload and its context. | A summary written by the model. | 17 |
| 67 | How is approval fatigue measured? | Approval time, edit rate and sampled audits. | Not measured. | 17 |
| 68 | Who can approve their own request? | Nobody, enforced in code. | The requester often approves. | 17 |
| 69 | How does a human take over mid-run? | A handoff with a context packet, and the agent stops. | The agent keeps replying after handoff. | 20 |
| 70 | What evidence would relax a gate? | A stated reliability measure and review period. | "We feel it is safe now." | 17, 25 |

### Cost (questions 71 to 75)

| # | Question | A good answer sounds like | Red-flag answer | Chapter |
|---|----------|--------------------------|-----------------|---------|
| 71 | What does one successful task cost, and what drives it? | A breakdown by turns, input re-send and tool use. | Only the monthly invoice is known. | 18 |
| 72 | What are the per-run ceilings and what happens when hit? | Turn, spend and time limits with a structured partial ending. | A prompt line saying be efficient. | 3, 18 |
| 73 | Is the cache working? | Hit rate is monitored and prefix stability is tested. | Unknown. | 18 |
| 74 | What does a cheaper path cost in quality? | A routing eval against the same gate. | Savings are assumed. | 18 |
| 75 | Which latency is waiting on serial calls that could be parallel? | A trace-based list. | Not examined. | 18 |

### Rollout (questions 76 to 80)

| # | Question | A good answer sounds like | Red-flag answer | Chapter |
|---|----------|--------------------------|-----------------|---------|
| 76 | What are the promotion and kill criteria, and when were they written? | Written before launch, with named owners. | Decided during the incident. | 25 |
| 77 | Who is on call and what is the rollback? | A named rotation and a rehearsed rollback. | The builder, informally. | 25 |
| 78 | How is every prompt or model change released? | Eval, version record, approval and rollback. | Edited directly in production. | 25 |
| 79 | How will you know the claimed value is real? | A comparison design, such as shadow mode or before and after, with the limits stated. | Anecdotes. | 25 |
| 80 | What happens to human skill and review quality over time? | Sampled audits and training for reviewers. | Not considered. | 25, 26 |

## Part 4: Glossary of anti-patterns

Each name is the label used in the failure clinics of the chapter listed. Using the name in a review keeps the conversation short.

| Anti-pattern | One-line description | Chapter |
|--------------|---------------------|---------|
| Autonomy without need | An agent is used where a workflow would do. | 1 |
| Pipeline sprawl | Chains of steps grow without measured justification. | 1, 9 |
| Unverifiable agent | The task has no check that would show failure. | 1 |
| Unbounded run | No harness limit on turns, spend or time. | 1, 3 |
| Guarantee in the prompt | A must-hold rule lives only in the instructions. | 2 |
| Invisible state | State exists that no one can inspect or replay. | 2 |
| Orphaned tool result | A tool call without exactly one matching result. | 3 |
| Retry storm | Layered retries multiply load during a failure. | 3, 15 |
| Lossy compaction | A summary drops a constraint the run still needs. | 4 |
| Tool definition bloat | Too many or too long definitions crowd the context. | 4, 5 |
| One-to-one API wrapper | One tool per endpoint, with chains the model never inspects. | 5 |
| Silent truncation | Output is cut without saying so. | 5 |
| Poisoned tool description | A third-party description carries hostile instructions. | 6 |
| Confused deputy | A shared credential lets one caller act with another's authority. | 6 |
| Memory poisoning | Untrusted content is written into persistent memory. | 7 |
| Stale index | Retrieval serves superseded content. | 7 |
| Schema valid but wrong | Output passes shape checks and fails meaning. | 8 |
| Replayed write | A retried write duplicates its effect. | 8, 15 |
| Correlated votes | Voters share the same blind spot, so agreement is cheap. | 9 |
| Replan thrash | The plan is rewritten repeatedly without progress. | 10 |
| Reflection that defends | A self-critique justifies the first answer. | 10 |
| Coordination tax | Added agents cost more and add no quality. | 11 |
| Demo-only dataset | An eval built from cases chosen to succeed. | 12 |
| Tuning on the test set | Repeated optimization against a fixed set. | 12, 13 |
| Gating on a single run | A release decision from one noisy sample. | 13 |
| Outcome-only grading | The final text is graded and the actions are not. | 13 |
| Logging only the answer | No step-level records exist. | 14 |
| Zombie run | Two owners continue the same run. | 15 |
| Persuaded model, privileged tool | A model is talked into using a powerful tool. | 16 |
| Rubber-stamp gate | Approvals are given without real review. | 17 |
| Savings that erode | Cost savings that fade after launch as traffic and prompts change. | 18 |
| Tests edited to pass | The agent changes the verifier instead of the code. | 19 |
| Containment up, satisfaction down | A deflection metric rises while outcomes worsen. | 20 |
| Join fan-out | A join inflates totals in an analyst answer. | 21 |
| Layout-shift click | A GUI action lands on the wrong element. | 22 |
| Citations as decoration | References that do not support the claim. | 23 |
| Stale state after barge-in | The stored state does not match what the user heard. | 24 |
| Demo-driven launch | Launch decided by an impressive demo. | 25 |
| Analogy as evidence | A human-learning analogy used as proof about agents. | 26 |

## Where this connects

- Chapter 1: the control-flow definition behind myths 1 and 2 and the first scoping questions.
- Chapter 2: why guarantees belong in code, behind myth 6 and rule 4.
- Chapter 4: context measurement and compaction, behind the context questions.
- Chapter 5: tool design rules and the tool questions.
- Chapter 7: memory and retrieval, behind the memory section.
- Chapter 12: dataset and grader practice for the evaluation questions.
- Chapter 13: trials, gates and regressions, behind rules 36 to 40.
- Chapter 16: security design and the injection myths.
- Chapter 17: approval design and the oversight questions.
- Chapter 25: rollout, ownership and value evidence for the final questions.
