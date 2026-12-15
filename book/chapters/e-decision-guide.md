# Appendix E: Architecture decision guide

This appendix compresses the book's design trade-offs into decision aids for the moment a team has to choose. It does not replace the chapters, which give the mechanisms and the evidence behind each rule. Use it to get to a defensible first answer quickly, then follow the chapter references to test that answer. Every threshold here is a starting point to be replaced by measurements from your own evaluation set. Numbers shown are illustrative and are labelled "for example". Anything that depends on current models, providers or products is marked Version-sensitive and must be re-verified.

A companion interactive chooser exists as a data file (data/wizard.json). It walks through a subset of these tables as questions and ends in a named pattern with first steps. This appendix is the long form of the same reasoning.

## 1. The simplicity ladder

The central rule of the book is that each rung of autonomy buys flexibility with cost, variance and review burden, so a system should sit on the lowest rung whose measured failure rate is acceptable (see Chapter 1 and Chapter 9). Climbing is justified by evidence from a failing eval set, not by a feeling that the next rung is more modern.

```mermaid
flowchart TD
    A["Rung 0: deterministic code, no model"] --> B["Rung 1: single model call"]
    B --> C["Rung 2: prompt chain with gates"]
    C --> D["Rung 3: router or parallel branches"]
    D --> E["Rung 4: single agent loop with tools"]
    E --> F["Rung 5: planner with workers or evaluator loop"]
    F --> G["Rung 6: multi agent system"]
```

### The rungs, the evidence to climb, and the evidence to stay

| Rung | What it is | Climb when (evidence) | Stay when |
|---|---|---|---|
| 0. Code only | Rules, queries, templates | The input is free text, or the rules cannot be enumerated and the miss rate of rules is measured and unacceptable | A rule table or query solves the task with a measured error rate below the bar |
| 1. Single call | One prompt, one structured output | Error analysis shows failures from prompt overload (several distinct jobs in one prompt), or missing external facts | A prompt with examples passes the eval set and the failure cases are rare and cheap |
| 2. Chain with gates | Fixed sequence, checks between steps | Failures cluster at a specific sub-step that can be given its own prompt and a checkable output | Each step has a verifiable output and the sequence never changes with the input |
| 3. Router or parallel | Classify then dispatch, or fan out fixed branches | Input types need different handling, or independent checks can run side by side to cut latency | The set of categories is small and stable and rules plus a classifier cover them |
| 4. Single agent | Model chooses tools and order in a loop | The path depends on what earlier tool calls return, and enumerating the paths in code produced a combinatorial or constantly edited flowchart | A fixed flowchart handles at least the large majority of cases and the rest can be escalated |
| 5. Planner, workers or evaluator | Separate planning, execution or critique | The single agent loses the thread on long tasks (measurable as drift or repeated work), or a critic has an external signal the generator lacks | A single agent with notes and a step budget meets the bar |
| 6. Multi agent | Several loops with delegation | A single-agent baseline measurably fails on breadth, context overflow or required isolation (for example permissions that differ per specialist) | The single-agent baseline is within noise of the multi-agent design on the same eval set |

### Rules for climbing

1. Write the single-rung-lower baseline first and record its pass rate on the same eval set. A proposal for a higher rung without a lower-rung number is incomplete (see Chapter 11).
2. Climb one rung at a time. Skipping from rung 1 to rung 6 removes the ability to say which added component earned its cost.
3. Climb only for a named failure cluster. "It feels limited" is not evidence. "Eleven of the thirty failing cases need a second lookup chosen from the first lookup's result" is evidence.
4. After climbing, measure cost per successful task and latency, not only pass rate. A rung that raises pass rate by a small margin and triples cost may fail the business case (see Chapter 18).
5. Revisit downward too. When a stable agent path appears in traces, freeze it into a chain. This is often the cheapest reliability win available (see Chapter 9).

Version-sensitive: the boundary between rungs moves as models improve. A task that needed a chain with gates last year may pass as a single call now. Re-run the lower-rung baseline when the model changes.

## 2. Ten decision tables

Each table has a Choose-when column and a Cost-or-risk column. Read the rows as a menu ordered roughly from simplest to most capable. A row is a default, not a mandate: an eval result that contradicts the row wins.

### Table 1: Single call, workflow or agent

| Option | Choose when | Cost or risk |
|---|---|---|
| Single call | One job, input fits the context window, the output can be checked by code or a quick review | Fails silently on prompt overload; no recovery path if the first answer is wrong |
| Workflow (chain, router, parallel) | The steps are known in advance and each has a checkable output | Flowchart maintenance; rigid when inputs vary; gates need their own tests |
| Agent | The next step depends on what was just discovered, and the set of possible paths is too large to enumerate | Higher variance, more spend per task, harder debugging, needs budgets and a verification signal |
| Workflow with one agentic step | Only one stage is open-ended (for example investigate), the rest is fixed | Boundary between code and agent needs a typed contract; often the best trade |

Decision rule: if you can draw the complete flowchart on one page without a node labelled "figure it out", build the workflow. If one node needs real exploration, use the hybrid. Use a full agent only when exploration is the task (see Chapter 1, Chapter 9).

### Table 2: Single agent or multiple agents

| Option | Choose when | Cost or risk |
|---|---|---|
| Single agent with subroutines | Work is tightly coupled and shared context matters | Context grows; one tool set must serve every sub-task |
| Supervisor with workers | Work is broad and parallelizable, or exploration output would flood the main context | Token multiplication; the supervisor must merge results; coordination errors |
| Handoff between specialists | Specialties are clean and the user conversation moves between them | Handoff loops; context lost at each transfer; ownership of the final answer is unclear |
| Separate agents for isolation | Permissions or data classification differ (reader of untrusted text versus actor with privileges) | Extra latency and schema design; the typed channel between them is the security boundary |
| Blackboard or shared workspace | Many contributors refine one artifact over time | Write conflicts and echo effects; needs disjoint write scopes or merge rules |

Decision rule: split for context isolation, parallel breadth, or privilege separation. Do not split to mirror an org chart. Require a single-agent baseline number first (see Chapter 11, Chapter 16).

### Table 3: Retrieval, long context, fine-tuning or tools

| Option | Choose when | Cost or risk |
|---|---|---|
| Put it in the prompt (long context) | The knowledge is small, stable, needed on most runs | Paid on every turn; dilutes attention as it grows; stale until redeployed |
| Retrieval pipeline (fixed) | A large, fairly stable, fuzzy text corpus; questions map to passages | Misses multi-hop questions; index freshness; chunking quality dominates results |
| Agentic search (tools over the corpus) | Structured or fast-changing sources, or questions that need follow-up queries | Extra turns, variable latency, aimless searching without budgets |
| Live tool or API | The answer is a current fact or a computation owned by a system | Latency, rate limits, tool errors; needs idempotency for writes |
| Fine-tuning | Stable style, format or narrow behavior that prompting cannot reach, and labelled data exists | Data and eval burden, retraining on model change, does not reliably add current facts |
| Memory store | Facts about a user or task that persist across sessions | Poisoning and staleness risk; provenance and expiry needed (see Table 10) |

Decision rule: facts that change belong in tools or retrieval, never in weights. Behavior that is stubborn after prompt and example work is the main case for fine-tuning. Check the cheapest option first (see Chapter 4, Chapter 7).

Version-sensitive: context window sizes, long-context quality and fine-tuning availability differ by provider and model. Measure on your own cases.

### Table 4: Synchronous, asynchronous or durable

| Option | Choose when | Cost or risk |
|---|---|---|
| Synchronous request and response | The run finishes within the user's patience and a crash can simply be retried | Timeouts kill long runs; no resume; retries may repeat side effects |
| Streaming synchronous | Output is long or the user benefits from partial progress | Partial output may be retracted; harder to validate before showing |
| Asynchronous job with notification | Runs take minutes and the user can leave | Needs a job store, status API and a notification path |
| Durable execution (engine or run store) | Runs span hours, wait for approvals, or include side effects that must happen once | Platform dependency; determinism rules; versioning of in-flight runs |
| Batch | Offline work with no one waiting and a relaxed deadline | Long turnaround; failures found late |

Decision rule: the moment a run waits for a human or performs a non-idempotent write that cannot be repeated, move to durable execution with a step journal (see Chapter 15). For example, a run that takes more than a minute of wall time may deserve persistence per step; set the line from your own interruption rate.

### Table 5: Autonomy level by action risk

| Action class | Autonomy level | Choose when | Cost or risk |
|---|---|---|---|
| Read-only, reversible, internal | Fully automatic | Data scope is bounded by identity and the output stays internal | Data exposure via output if scopes are wrong |
| Reversible write with cheap undo | Automatic with logging and undo window | Undo is tested, and impact per action is small | Undo that is not tested is not an undo |
| Externally visible or costly write | Approval of the exact payload | Recipient, amount or target varies, and a person can judge it in seconds | Approval fatigue and rubber-stamping |
| Irreversible or high value | Dual control or second reviewer | Loss from one wrong action exceeds the cost of delay | Slower, needs approver coverage |
| Safety or legal critical | Agent proposes only; human executes | Regulation or contract requires a named human decision | Agent value limited to drafting and triage |

Decision rule: classify by tool plus arguments plus context, not by tool name alone, because a refund of a small amount and a refund of a large amount are the same tool (see Chapter 17). Start strict at launch and relax only on measured rejection rates.

### Table 6: Build or buy for each layer

| Layer | Buy or adopt when | Build when | Cost or risk |
|---|---|---|---|
| Model access | Almost always buy; hosted models are the default | Data residency or isolation rules forbid hosted use and the team can run models | Provider dependence, behavior change on upgrade; pin and evaluate |
| Loop and orchestration | A library or managed runtime whose state model the team understands | Requirements are narrow, audit is strict, or the loop is small enough to be fully understood by the team (for example, a couple of hundred lines) | Libraries hide behavior and change on upgrade; own loops need maintenance |
| Durable execution | A workflow engine when runs wait or retry for hours | A run store is enough when runs last minutes in one service | Engines add a platform; home-grown stores add owned bugs |
| Tool and integration layer | MCP servers for shared, standard integrations after review | Wrappers for sensitive systems where you need control of descriptions and scopes | Third-party text enters context with host authority (see Chapter 6) |
| Retrieval and vector store | A managed index for typical text corpora | Custom pipeline when access control per document or freshness is hard | Index quality and permission mirroring are the real costs |
| Evaluation harness | Adopt a harness for runs and storage | Build graders, datasets and release gates, because they encode your domain | Off-the-shelf graders rarely match your definition of correct |
| Observability | Adopt tracing and storage; map to open conventions where they exist | Build redaction and retention rules, because they are policy | Vendor lock-in versus convention churn (see Chapter 14) |
| Guardrails and policy | Adopt classifiers as risk signals | Build authorization, spend limits and approval policy as code | Classifiers are not gates; policy must live in the tool layer |

Decision rule: buy commodity plumbing, build what encodes your domain and your risk policy. Never outsource the definition of "correct" or the authorization decision.

### Table 7: Model tiering and routing

| Option | Choose when | Cost or risk |
|---|---|---|
| One strong model everywhere | Early stage, low volume, quality dominates | Highest unit cost; no pressure to simplify steps |
| Static tiers by step | Step difficulty is predictable (classify with a small model, synthesize with a larger one) | Each tier needs its own eval slice; the split goes stale on model change |
| Cascade with verifier | A reliable verifier exists (code check, schema, test) | Weak verifiers let cheap-model errors through silently |
| Learned or classifier routing | Large volume, heterogeneous difficulty, enough labelled outcomes | Router errors are silent; needs ongoing monitoring |
| Reasoning effort per step | The provider exposes an effort control and difficulty varies | Under-thinking hard steps; retuning per model version |
| Failover model | Availability matters | The fallback must be evaluated, or it fails in ways nobody has seen |

Decision rule: exhaust turn reduction, caching layout and context hygiene before routing, because they carry little quality risk (see Chapter 18). Add routing last and measure per-tier pass rates.

Version-sensitive: model names, tier boundaries, effort controls and prices change. Re-measure rather than reuse a tiering from a prior generation.

### Table 8: Where to put human approval

| Placement | Choose when | Cost or risk |
|---|---|---|
| Before a tool call (per action) | Each action is irreversible or externally visible, and the payload is previewable | Fatigue when volume is high |
| Per plan | Steps are interdependent and cheap to preview together | Step-level detail hidden; plan drifts after approval |
| After a run (outcome review) | Actions are reversible and undo is reliable | Damage occurs before review if undo fails |
| Sampled retrospective audit | Volume is high and per-action review is impossible | Finds problems after the fact |
| Escalation on uncertainty or policy hit | The agent can tell when it is out of scope (budget hit, low confidence signals from verifiers, policy rule) | Model-reported uncertainty is unreliable; prefer rule-based triggers |
| Human as the executor | Law or contract requires it | Lowest throughput |

Decision rule: approval gates belong in code on the tool boundary, show the exact payload, and park the branch when independent work exists. Measure approval quality with canary actions that should be rejected (see Chapter 17).

### Table 9: Evaluation depth by risk tier

| Risk tier | Example | Minimum evaluation | Cost or risk |
|---|---|---|---|
| Tier 1: internal, reversible, low blast radius | Drafting assistant for staff | Tens of cases from real use, code graders, manual spot checks | Thin coverage; ok if outputs are reviewed |
| Tier 2: customer facing, reads only | Support answer drafting with citations | Hundreds of cases including should-not-act cases, calibrated judge for residue, regression suite in CI | Judge drift; dataset staleness |
| Tier 3: writes with undo or limits | Order changes under a cap | Everything in Tier 2 plus trajectory property checks, state-based graders, pass^k for critical flows, shadow mode before launch | Higher suite cost and maintenance |
| Tier 4: irreversible, financial or regulated | Payments, clinical or legal actions | Everything in Tier 3 plus adversarial and injection cases, separate evaluation owner, canary rollout, automatic kill criteria, periodic audit | Slowest to ship; required for trust |

Decision rule: set the tier by the worst plausible action the agent can take, not by the typical one (see Chapter 12, Chapter 13). A per-case critical set sits on top of any aggregate gate.

### Table 10: Memory type selection

| Option | Choose when | Cost or risk |
|---|---|---|
| None (stateless) | Each task stands alone | No personalization; repeats questions |
| Conversation history only | Single session coherence | Overflows; needs compaction (see Chapter 4) |
| Notes file or scratchpad | Long task that crosses context resets | Stale or poisoned notes mislead later turns; schema-bind them |
| Episodic memory (ttl) | Recent interactions help the next one | Accumulates noise; needs expiry |
| Semantic memory (facts, table or index) | Stable facts about users or domain | Needs provenance, correction and deletion path |
| Procedural memory (reusable skills or procedures) | Repeated tasks where the procedure can be replayed and tested | Highest leverage and blast radius; stale procedures fail silently; require replay tests and approval |
| Shared team memory | Several agents or users benefit | Cross-tenant leakage and poisoning spread; strict scoping |

Decision rule: allow autonomous writes only for low-impact episodic notes; require confirmation for personal facts and approval for procedures (see Chapter 7).

## 3. The first-week decision sequence for a new project

The first week should produce decisions and evidence, not a demo. The sequence below is ordered so that each decision constrains the next. A team that does these seven things has a defensible starting architecture and a measurement loop.

```mermaid
flowchart LR
    D1["Day 1: task and success"] --> D2["Day 2: risk tier"]
    D2 --> D3["Day 3: baseline rung"]
    D3 --> D4["Day 4: tools and data"]
    D4 --> D5["Day 5: controls"]
    D5 --> D6["Day 6: eval seed set"]
    D6 --> D7["Day 7: go or no go review"]
```

### Day 1: define the task and what success means

1. Write the task as a user story with inputs, outputs and the people affected.
2. Write the success definition as something checkable: an exact value, a property, a state change, or a rubric. Prefer the most checkable form (see Chapter 12).
3. List ten real examples, including three that the agent should decline or escalate.
4. Name an owner for quality and an owner for risk. They may be different people.

Exit test: two engineers independently label the same five examples and agree.

### Day 2: set the risk tier

1. List every action the system could take, then mark each reversible or not, internal or external, and its worst-case impact.
2. Assign the tier from Table 9 using the worst plausible action.
3. Check the lethal combination: private data, untrusted input and an outbound channel in one session. If all three are present, plan a reader and actor split or hard limits (see Chapter 16).

Exit test: a written statement of the worst thing the agent could do and the control that prevents it.

### Day 3: build the lowest-rung baseline

1. Build rung 1 or rung 2 only. A single call or a short chain with a code gate.
2. Run it on the ten examples and record what fails and why.
3. Write down the failure clusters. Each cluster justifies, or does not justify, a climb.

Exit test: a pass rate on the seed examples and a list of failure causes, even if the pass rate is poor.

### Day 4: inventory tools and data

1. For each needed capability, decide: direct function, MCP server, or retrieval (Table 3, Table 6).
2. Define each tool with a narrow purpose, typed arguments, specific errors and a read or write label (see Chapter 5).
3. Decide identity: whose credentials does each call use? Prefer per-user delegation or per-task scopes.
4. Record data classification and retention for everything the traces will contain.

Exit test: a tool table with owner, scope, read or write, idempotency support and failure behavior.

### Day 5: choose the controls

1. Set budgets: steps, tokens, wall time and spend per run, enforced in the harness (see Chapter 3).
2. Choose approval placement from Table 8 and write the autonomy matrix.
3. Choose the execution mode from Table 4. If runs wait or have non-idempotent effects, decide the durable approach now.
4. Decide what is logged and how it is redacted (see Chapter 14).

Exit test: a one-page controls summary that a security reviewer can mark up.

### Day 6: seed the evaluation set

1. Convert the ten examples to eval cases with graders (code or state first).
2. Add restraint cases and boundary pairs.
3. Hold out a slice that nobody reads while tuning.
4. Run the baseline and record the number.

Exit test: a rerunnable command that prints a pass rate and per-case results.

### Day 7: the go or no-go review

1. Present the baseline number, the failure clusters, the tier, the controls and the proposed next rung with its justification.
2. Decide: stop (the task does not need an agent), stay (the baseline is enough), or climb (named cluster, named rung, expected measurable gain).
3. Write the decision in an architecture decision record (Appendix G).

Exit test: a decision recorded with the evidence that would reverse it.

If the team cannot complete Day 1 or Day 6 because no one can say what correct looks like, stop. Building more architecture on top of an undefined success criterion produces expensive demos.

## 4. The fifteen most common architecture mistakes

Each entry gives the mistake, how it shows, and the smallest fix. "Smallest" is deliberate: reach for the cheapest change that removes the failure before redesigning.

| # | Mistake | How it shows up | Smallest fix | Chapter |
|---|---|---|---|---|
| 1 | Agent chosen for a fixed flowchart | Same tool sequence in nearly every trace; cost and variance higher than needed | Freeze the observed path into a chain with gates; keep an agentic step only where paths vary | 9 |
| 2 | Limits stated in the prompt only | Runs that exceed "at most 5 calls" when stuck | Enforce step, token, time and spend budgets in the harness, with a graceful wrap-up turn | 3 |
| 3 | Success never defined | Everyone "likes" the demo; nobody can say if a change helped | Write ten checkable cases and a grader before any redesign | 12 |
| 4 | Multi-agent without a baseline | Many boxes, high cost, no evidence of gain | Run the single-agent version on the same eval set and compare cost per success | 11 |
| 5 | Too many or overlapping tools | Wrong tool selection, long tool list in every turn | Merge overlapping tools, rewrite descriptions, route subsets by task | 5 |
| 6 | Guarantees enforced by prompt | Rules obeyed in tests, broken under odd input or attack | Move the rule into the tool layer or control plane as code | 2, 16 |
| 7 | Unbounded context growth | Quality sags late in long runs; cost per turn climbs | Clear old bulky tool results, set a measured ceiling, add a templated compaction with a keep list | 4 |
| 8 | Retries at every layer | A single outage produces a storm of attempts and duplicate effects | Give each failure class one retry owner, add a global attempt budget and idempotency keys | 8, 15 |
| 9 | Non-idempotent writes retried blindly | Duplicate emails, tickets or charges after a timeout | Idempotency key or state check before retry; escalate when outcome is unknowable | 15 |
| 10 | Model judge used as a gate without calibration | Scores look precise, bad outputs pass | Calibrate on a labelled held-out set, then use binary verdicts, keep the judge advisory until stable | 12, 13 |
| 11 | Approval prompts on everything | Reviewers click through; approval rate near 100 percent | Tier by tool plus arguments, batch homogeneous items, test with canary actions | 17 |
| 12 | Untrusted text and privileged tools in one session | Injection through a page, file or email triggers a real action | Split reader and actor with a typed channel; remove the outbound leg or add payload previews | 16 |
| 13 | Shared service credentials | Users can reach data they should not; wrong-tenant exposure | Delegate per-user identity or per-task scoped tokens; check permission in the tool, not the prompt | 6, 16 |
| 14 | Memory written freely and never expired | Stale or poisoned entries steer future runs | Add provenance, expiry and a review path; confirm personal facts; no autonomous procedure writes | 7 |
| 15 | No trace content or no redaction policy | Incidents cannot be explained, or logs hold sensitive data | Capture transiently, redact on write, keep full content for failed and flagged runs plus a sample | 14 |

### Using the mistake list in a review

Read the table as an audit script. For each row, ask the team for one artifact (a config line, a trace, a test) that shows the mistake is absent. An answer of "we plan to" counts as a finding. The list is also a good order for remediation: rows 2, 6 and 9 usually have the cheapest fixes and the highest protection per hour of work.

## 5. Putting the guide to work

### Reading the tables together

A single design touches several tables at once. A customer service agent with refunds, for example, lands on rung 4 or a workflow with one agentic step (Table 1), single agent (Table 2), tools for account facts and retrieval for policy text (Table 3), durable execution because refunds are non-idempotent writes (Table 4), approval above an amount threshold (Tables 5 and 8), Tier 3 evaluation (Table 9), and episodic memory only with expiry (Table 10). The result is a short written decision per table, not a diagram.

### Conflicts between tables

When two tables point in different directions, resolve in this order of precedence: safety and authorization first (Tables 5 and 8), correctness and evaluation next (Tables 1 and 9), reliability then (Table 4), and cost last (Table 7). Cost optimization that weakens a control is a regression, not a saving.

### Recording the decision

Write each choice as an architecture decision record: context, options considered, decision, evidence, consequences and the trigger that would reverse it (template in Appendix G). Reversal triggers matter most. They convert "we chose this" into "we will revisit when this measurement crosses this line", which is what keeps an architecture honest as models and traffic change.

### What this guide does not decide

It does not choose a vendor, a model or a framework. Those choices depend on facts that change quickly and on constraints specific to your organization, and are Version-sensitive. It also cannot replace measurement: where a row and your eval data disagree, trust the data after checking the eval for leakage and noise (see Chapter 12, Chapter 13).

## Where this connects

- Chapter 1: the autonomy ladder and why the leftmost acceptable rung wins.
- Chapter 9: workflow patterns, gates and the test for whether a step needs a model.
- Chapter 10: planning, replanning and when an evaluator layer adds information.
- Chapter 11: when splitting into multiple agents is justified and how to prove it.
- Chapter 15: durable execution, idempotency and unknown-outcome writes.
- Chapter 16: the lethal combination, reader and actor split, credential models.
- Chapter 17: approval placement, tiering and measuring review quality.
- Chapter 18: model routing, caching and turn reduction in the right order.
- Chapter 12 and Chapter 13: evaluation depth, judges and release gates.
