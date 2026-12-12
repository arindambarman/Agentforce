# Chapter 10: Planning, reflection and evaluator loops

## Before you read

Recall an agent run you have watched in which an early step returned nothing useful and the agent carried on as if it had. Predict what would have caught that: a better plan written up front, a check after each step, or a second model reviewing the final answer. Then predict whether asking a model to critique its own answer, with no new information, would more often fix an error or defend it.

## Why this matters

Workflows, covered in Chapter 9, fix the shape of the work in advance. Open agent loops, covered in Chapter 3, leave the shape entirely to the model. Between them sits a family of architectures that give the model controlled decisions at run time: how to divide a task, whether to commit to a plan, when to revise it, and when an output is good enough. Orchestrator-workers lets a model discover subtasks from the input. Evaluator-optimizer lets one call generate and another critique. Planning structures decide how far ahead the agent commits. Reflection lets an attempt learn from an earlier one.

These are the mechanisms behind most of what is described as agentic reasoning, and they are also where much unearned confidence lives. Visible planning text can look like planning without causing better behavior. A critique can read as rigorous while merely rephrasing the original answer. A plan can be confident and wrong, and a model asked to review its own work with no new evidence often defends it. An expert reviewing such a system should therefore ask a single question of each mechanism: what new information or independent check enters the loop here, and what stops it?

In this chapter:

- Orchestrator-workers: dynamic decomposition, plan validation, worker contracts and merge.
- ReAct and plan-and-execute, with their costs, and plan repair driven by explicit expectations.
- The evaluator-optimizer loop: roles, rubrics, exit rules and how it stalls.
- Reflection, what research shows about self-correction without external signals, and when lessons carried between attempts help.
- A protocol for comparing architectures on the same tasks, and how to instrument plans and replans.

Chapter 9 is assumed, particularly gates and budgets. Chapter 11 extends orchestration to separate agents with their own tools and contexts. Chapter 12 covers the graders that evaluator loops depend on, and Chapter 15 covers resuming long plans after failure.

## Controlled decisions at run time

These architectures differ from a chain in that the model decides something the designer could not fix in advance, and from an open agent in that code still owns the limits.

### Where the loop lives

A workflow has no loop except a capped retry. An open agent has one loop, and the model chooses every iteration. The architectures in this chapter sit between. In orchestrator-workers, a planning step runs once, or at defined replan points, and workers then execute bounded subtasks. In evaluator-optimizer, the structure is a fixed pair of roles with an explicit exit rule. In plan-and-execute, the plan is a data structure that code walks through, checking each step. In every case the model's freedom is in content, such as which subtasks exist or what the critique says, while the existence of the loop, its limits and its exit conditions are properties of the harness.

This placement is the reason these patterns can be tested and shipped before an organization is ready for open multi-agent systems. A reviewer can state the maximum number of model calls, enumerate the tools reachable in each role, and read the plan or critique produced in a given run. The model has more latitude than in a chain and the system is still describable.

### Four mechanisms, four questions

Each mechanism answers a different question about the task. Orchestrator-workers answers: how many pieces are there, and what are they? Evaluator-optimizer answers: how good is this output, and what should change? Plan-and-execute answers: what order of steps will reach the goal, and what should happen if one fails? Reflection answers: what went wrong in the previous attempt, and what should be done differently next time? Mixing the questions leads to confused designs. A team that wants consistent formatting does not need a planner, and a team whose problem is that the subtask structure varies by input does not need an evaluator.

Because they answer different questions they also combine. A production coding system may use an orchestrator to split a change across files, plan-and-execute within each worker, ReAct-style local adaptation within each step, and an evaluator loop driven by the test suite on the result. The skill is knowing which mechanism is carrying which load, so that a failure can be attributed to the right layer.

```mermaid
flowchart TD
    T[Task] --> Q{What varies at run time}
    Q -->|number and content of subtasks| O[Orchestrator-workers]
    Q -->|quality of the output| E[Evaluator-optimizer]
    Q -->|order of steps and recovery| P[Plan and execute with repair]
    Q -->|lessons across attempts| R[Reflection with external signal]
    Q -->|nothing known in advance| A[ReAct loop with budget]
```

### Extended reasoning is a different level

A related idea is extended reasoning inside a single model turn, where the model produces intermediate reasoning before it acts. That improves individual decisions, but it does not change the loop's structure. The architectures here operate at the level of the whole run: what is decided up front, what is revisited, and what carries between attempts. Keep the two levels separate when debugging. A bad plan and a bad single decision need different fixes, and giving more reasoning budget to a step will not repair a plan that is structurally wrong.

The same separation applies to evaluation. A model that reasons at length before answering may do better on a single-turn task, and an architecture that decomposes the same task may or may not add anything further. The only reliable way to know is a controlled comparison with the same tasks and tools, described later in this chapter. Claims that one level makes the other unnecessary are version-sensitive and should be re-tested when models change.

**Takeaway.** These patterns hand the model specific run-time decisions while code keeps the loop limits, so match each mechanism to the question it answers and attribute failures to the right layer.

## Orchestrator-workers

An orchestrator earns its place when the number and content of subtasks depend on the input, and it stays safe only if code validates the plan and constrains the workers.

### Dynamic decomposition

The defining move is subtask discovery. A refactor that touches three files needs three workers, and one that touches thirty needs a different plan, and no fixed chain can express that. The orchestrator reads the task, inspects what it needs, and emits a plan in a schema: a list of subtasks, each with a brief, the resources it may touch, and any dependencies on other subtasks.

Give the orchestrator enough information to plan without reading everything. A file listing, symbol index, table of contents or database schema is usually enough to propose subtasks, and workers read the details. An orchestrator that loads every file into its own context to plan is paying the cost the split was supposed to avoid, and it will plan worse as its context fills, a problem described in Chapter 4. Planning from summaries and delegating the reading is the central economy of the pattern.

Decide how plans change. A one-shot plan is simplest and cheapest, and it fails when a worker discovers the plan was wrong. The alternative is to let the orchestrator replan after results arrive. Bound this with a replan limit, and give it the failed worker's structured report, not the whole history, so the new plan is based on what was learned and not on the clutter of how it was learned.

### Validating the plan before it runs

Treat the plan as untrusted data until code validates it. The checks are cheap and each blocks a class of silent corruption. The subtask count must be under a cap. Where workers write, the sets of resources they write must be disjoint. Every referenced resource must exist. Dependencies must form no cycle. Each subtask must name a worker type that exists and a tool set that is a subset of what that type may use.

The disjointness check is the one most often skipped, and the failure it prevents is vivid. Imagine a rename orchestrator that splits work across several workers, two of which edit the same file. Both finish, both report success, and the merge keeps whichever result arrived last. The plan looked reasonable and each worker did its job. Nothing in the harness checked that subtasks were independent, so a change vanished without any error. A validation step of a few lines turns this into an immediate, debuggable rejection of the plan.

Validation failures should return to the orchestrator with a specific message, within the replan limit. A plan that fails validation twice is a signal that the task is outside what the pattern handles, and the right response is to stop and escalate, not to loosen the validator.

```python
def validate_plan(plan, repo_files, max_tasks=12):
    errors, writers = [], {}
    if len(plan["tasks"]) > max_tasks:
        errors.append("too many subtasks")
    ids = {t["id"] for t in plan["tasks"]}
    for t in plan["tasks"]:
        for f in t["writes"]:
            if f not in repo_files:
                errors.append(f"{t['id']}: unknown file {f}")
            if f in writers:
                errors.append(f"{f} written by {writers[f]} and {t['id']}")
            writers[f] = t["id"]
        for d in t.get("depends_on", []):
            if d not in ids:
                errors.append(f"{t['id']}: unknown dependency {d}")
    deps = {t["id"]: set(t.get("depends_on", [])) & ids for t in plan["tasks"]}
    while deps:  # peel tasks with no unmet dependencies; leftovers form a cycle
        ready = [i for i, d in deps.items() if not d]
        if not ready:
            errors.append(f"dependency cycle among {sorted(deps)}")
            break
        deps = {i: d - set(ready) for i, d in deps.items() if i not in ready}
    return errors
```

### Worker contracts and merge

Workers are only as useful as the contract between them and the orchestrator. The contract states the input the worker receives, the tools it may use, the output schema it must return, and what counts as done or blocked. A worker's task must be self-contained, because workers do not share the orchestrator's context. Every fact a worker needs must be in its brief, and a brief that says "as discussed above" refers to nothing.

Result schemas matter more than prose summaries. A status field with a small closed set of values, such as ok, blocked and bad output, lets code branch on results without a model reading them. A short summary plus the artifact, such as a diff, gives the orchestrator what it needs. Long free-text returns inflate the orchestrator's context and defeat one purpose of splitting the work, and a summary the orchestrator must interpret reintroduces ambiguity at the point where determinism is most valuable.

Plan for partial failure. In a fan-out of eight, expect that sometimes one worker returns malformed output, one reports blocked, and one succeeds with a wrong result. Decide in advance whether the run fails, retries that worker once, or completes with the failures flagged for review. The merge itself should be code where possible, such as applying non-overlapping diffs, and a model only where judgment is needed, with a final verification step, such as running the test suite, that does not depend on the workers' own claims. Chapter 11 expands this into full delegation contracts for subagents.

### Testing workers apart from the orchestrator

Workers should be testable alone. Give each a fixed brief and check its output against the schema and a reference. If a worker fails in isolation, no change to orchestration will fix it. If workers pass alone and fail together, the defect is in the plan, the briefs or the merge. This split is the diagnostic that keeps debugging bounded.

Orchestrator quality is measured differently. Hold the workers constant, for example with recorded outputs, and evaluate the plans: are the subtasks complete and non-overlapping, is the count reasonable, did the plan miss files that needed to change? A plan can be scored against a reference decomposition for cases where one exists, or by the downstream outcome with workers fixed. Reporting plan validity rate, replan rate, and end-to-end success separately shows which layer is the weakest.

**Takeaway.** Let the orchestrator discover subtasks from summaries, treat its plan as untrusted until code checks count, disjointness, existence and dependencies, bind workers with self-contained briefs and closed result schemas, and test plans and workers separately.

## ReAct, plan-and-execute and plan repair

The choice between interleaved action and up-front planning is a choice about when the model commits, and both need explicit mechanisms to notice when reality has diverged.

### ReAct: adapting one step at a time

ReAct, introduced by Yao and colleagues in 2022, interleaves reasoning and action. The model writes a short thought, takes one action, reads the observation and thinks again, with no plan beyond the next step. This is the loop of Chapter 3 viewed as a planning strategy. Each observation feeds the next decision, so the agent adapts immediately when a tool returns something unexpected. It is robust where the path is unclear and cheap to start, since there is no plan to write or maintain.

The costs are local myopia and token growth. With no global plan, the agent can wander, repeat searches with small variations, or drift from the original goal as the history lengthens. Each turn re-reads the history, so long runs become expensive, and accumulated reasoning that was useful early becomes clutter later. ReAct suits short and medium tasks with high uncertainty, such as exploring an unfamiliar codebase or answering a question whose evidence location is unknown.

Pair it with a step budget, a repeated-call detector that flags the same tool with near-identical arguments, and a periodic restatement of the goal. A practical tactic is a scratch note the agent maintains: a short running summary of findings, open questions and next intent, rewritten every few turns and kept near the top of context. It recovers much of what an explicit plan offers, a compact statement of intent, without the brittleness of a fixed step list, and it survives context compaction better than raw thought text.

### Plan-and-execute: separating deciding from doing

Plan-and-execute separates deciding from doing. A planner writes an ordered list of steps, each with an expected result. An executor performs them in order. The benefits are structure and inspectability. The plan can be shown to a person before anything runs, cost can be estimated in advance, independent steps can run in parallel, and a smaller model can execute steps whose instructions are narrow. The plan also serves as a compact summary of intent that survives context trimming.

The weakness is brittleness. A plan is written under uncertainty and the world rarely cooperates. If step three returns nothing and the executor mechanically proceeds to step four, the run produces confident nonsense. This is the failure pattern in which an agent keeps following a plan for several steps after an early step returned an empty result: no component was responsible for noticing.

A useful plan format makes each step checkable. A step names its action, its inputs, its expected result in a form that can be tested, and its dependencies. For example, a step might state that a search for open invoices for a named customer is expected to return at least one record with a status field. The expectation is what makes the next section's repair possible, since it gives the harness something to compare an observation against.

```python
plan = [
  {"id": 1, "do": "find_customer", "args": {"email": "..."},
   "expect": "exactly one customer record"},
  {"id": 2, "do": "list_invoices", "args": {"customer": "$1.id"},
   "expect": "list, possibly empty, each with status",
   "depends_on": [1]},
  {"id": 3, "do": "issue_credit", "args": {"invoice": "$2.oldest_open"},
   "expect": "credit confirmation with id", "depends_on": [2]},
]
```

### Plan repair and partial planning

Plan repair means that after each step the harness compares the observation with the step's expected result and replans when they diverge. Define the trigger as a cheap, specific check. Three classes work well: a tool error or empty result where one was not expected, a contradiction between the observation and the expectation, and a budget breach such as a step costing far more than planned. Avoid triggers based on the model's vague sense that something is off, because that cannot be tested or tuned.

Replanning should be bounded and informed. Cap the number of replans per run. Pass the completed work and the divergence report into the new planning call, so it repairs the remainder instead of restarting blind. When the cap is reached, escalate to a person with the plan history attached. A run that replans three times per task probably costs more than ReAct would have, which is itself a finding about the task.

Planning can also be partial. When the first three steps are obvious and the rest depend on what they find, plan only the near horizon and extend the plan as evidence arrives. This keeps the benefits of an inspectable plan for the known part, and avoids writing detailed steps for a future that does not exist yet. Planning has its own cost layer, the planner call, plan storage and replans, and these must be counted in any comparison with ReAct.

```mermaid
stateDiagram-v2
    [*] --> Planning
    Planning --> Executing: plan accepted
    Executing --> Checking: step done
    Checking --> Executing: matches expectation
    Checking --> Repairing: diverged
    Repairing --> Executing: repaired plan
    Repairing --> Escalated: replan cap reached
    Checking --> Done: all steps complete
    Done --> [*]
    Escalated --> [*]
```

**Takeaway.** Use ReAct for short uncertain tasks with a budget and a scratch note, use plan-and-execute where inspection and cost estimates matter, and give every plan step an explicit expectation so cheap, bounded repair is possible.

## The evaluator-optimizer loop

An evaluator loop improves output only when the evaluator applies a standard the generator cannot satisfy by merely sounding confident, and when code decides when to stop.

### Roles and structure

The loop has two roles. A generator produces an output. An evaluator judges it against a stated standard and returns a structured verdict and specific feedback. If the verdict fails, the generator revises with the feedback in hand, and the loop repeats until the output passes or a stop rule fires. Typical uses are translation with a fluency and fidelity rubric, writing against a style guide, code against tests, and extraction against a schema plus a consistency check.

The loop earns its cost under two conditions. First, there must be a definition of better that can be written down and applied, so the evaluator is not left to improvise taste. Second, iteration must actually help, meaning the generator can use feedback to improve. If the first draft is already adequate in most cases, the evaluator is overhead. If the generator cannot act on feedback, because it lacks the knowledge to fix what the critic found, the loop spins.

The evaluator output should be structured: a pass or fail verdict, scores on a small number of named criteria, and a short list of concrete defects each tied to a location in the output. Free-form praise or vague advice such as "make it more engaging" gives the generator nothing to act on and makes the loop hard to log or test. The criteria should come from the rubric, not from the evaluator's improvisation, and the rubric should be in code or configuration so it can be versioned and audited.

### Rubrics, independence and exit rules

Independence matters. An evaluator that shares the generator's prompt, context and blind spots tends to approve what the generator would produce. Ways to add independence include a different prompt that states only the rubric and the output, a different model, programmatic checks that do not involve a model at all, and external signals such as tests, a type checker or a database lookup. External signals are strongest because they carry information the generator did not have.

Exit rules are mandatory. A loop needs at least four: pass, a maximum iteration count, a stall detector, and a budget. The stall detector watches for lack of progress, for example the same defects being reported on two consecutive rounds, or the score failing to improve by a threshold. Without it, a generator that cannot fix a defect will rewrite the output differently each round without resolving it, consuming budget. On exhaustion the system should return the best attempt so far with its outstanding defects labeled, or escalate, but never present an unresolved draft as passed.

Watch for regression across rounds. Revisions that fix one defect often introduce another, so the evaluator should assess the whole output each round against the full rubric, and the loop should keep the best-scoring version, not necessarily the latest. Where scores are noisy, a small margin of improvement should be required before accepting a revision as better.

### What the loop can and cannot improve

Evaluator loops are effective at defects that are visible in the output and checkable against the rubric: format violations, missing required elements, unsupported claims when sources are supplied, and failing tests. They are far weaker at defects that need knowledge the generator lacks. A critic that has no more information than the generator cannot reliably tell that a factual claim is false, so a loop that polishes prose while leaving a wrong fact untouched produces a more convincing wrong answer.

Cost scales with rounds. A loop that averages two rounds roughly doubles generation cost and adds evaluation cost, and tail latency is set by the worst case. Measure the distribution of rounds and the share of runs that reach the cap, and measure the quality gain per round. In many tasks most of the gain comes from the first revision, though this varies, and a cap of two or three rounds is a reasonable starting point that should then be tuned on the team's own data, not adopted as a rule.

An evaluator is itself a model component with error rates, and its use in the loop propagates those errors. A false failure triggers a needless revision that can degrade a good output. A false pass lets a bad output through. Calibrate evaluators against human labels before relying on them, as Chapter 12 describes, and monitor their pass rate in production because a sudden shift usually means something upstream changed.

```mermaid
flowchart LR
    G[Generator] --> O[Output]
    O --> E[Evaluator with rubric and external checks]
    E -->|pass| D[Done]
    E -->|defects| F[Structured feedback]
    F --> G
    E -->|cap or stall| X[Best attempt flagged or escalate]
```

**Takeaway.** Use an evaluator loop when quality is definable and revision can act on the feedback, make the evaluator independent and its output structured, and require explicit pass, cap, stall and budget exits that keep the best attempt.

## Reflection and its limits

Reflection helps when it carries information the first attempt lacked, and tends to fail when it is only the same model reconsidering the same evidence.

### Self-correction without new information

Reflection is a retrospective pass in which the model critiques an attempt and tries again. The intuition is attractive: people improve by reviewing their work. The evidence for models is more qualified. Work by Huang and colleagues in 2023, titled Large Language Models Cannot Self-Correct Reasoning Yet, reported that when models were asked to revise reasoning answers without any external feedback, performance did not improve and could get worse, in part because prior comparisons had leaked information about correct answers into the revision. The finding is specific to intrinsic self-correction on reasoning tasks, and it should not be overgeneralized, but it is a sound reason to treat self-critique with no new signal as unproven for a given task.

The mechanism is plausible on engineering grounds. A model reviewing its own answer sees the same context and applies the same tendencies. If its first answer was a product of a flawed inference, a second pass often reproduces the inference with more elaborate justification. Where models do change answers, they may change correct ones to incorrect ones as readily as the reverse. A long defense of the original answer is a recognizable result of reflection added without an external check.

None of this says critique is useless. It says the value depends on what enters the loop. A reflection pass that is given a test failure, a retrieval result, a validation error or a human correction has information that the first attempt lacked, and revision can use it. A reflection pass with only the original answer has nothing new to use.

### External signals

The practical rule is to feed reflection from an external signal, which is ground-truth information from outside the model. Examples include test results, compiler errors, schema validation, a lookup against a system of record, a retrieval of the cited source, a second tool's independent measurement, or a human reviewer's comment. The best signals are cheap, fast and hard to argue with. The critique then works as interpretation: which of these failures matter, what do they imply, what should change.

Where no external signal exists, the options are weaker. A separate critic with a different prompt or model adds some independence, and checking an answer against retrieved sources adds evidence. A verification step that is easier than generation can help, such as checking a proposed solution rather than producing one, since for some problems verification is genuinely simpler. Each of these should be validated on the task, because the generator-verifier gap is task-dependent.

When designing the loop, ask what the signal is before building the reflection step. If the answer is that the model will simply look again, treat the step as unproven, measure it against a baseline without reflection, and be ready to remove it. Many systems carry reflection stages that add latency and cost without a measured gain, retained because the transcripts look thoughtful.

### Reflexion: lessons across attempts

Reflexion, by Shinn and colleagues in 2023, extends reflection across trials. After a failed attempt, the agent writes a short verbal lesson about what went wrong, stores it in memory, and includes it in the context of the next attempt. The mechanism is about carrying the lesson, not retraining the model, and its signal comes from the environment's feedback on the failed trial, such as a failing test or a task outcome.

In engineering terms, this is a small memory system with an obvious write policy: lessons are written after failures that have an external signal, they are short, they are scoped to a task or task type, and they expire. The same risks described for memory in Chapter 7 apply. A wrong lesson persists and misleads later attempts, and a lesson derived from untrusted text could carry an injected instruction. Lessons should therefore have provenance and be reviewed or sampled, and should be evaluated by whether runs that include them improve over runs that do not.

Use the pattern where tasks repeat with the same structure and failures are informative, such as a coding task retried against a test suite, or a procedure that fails at a particular tool quirk. It is a poor fit for one-off tasks where there is no second attempt, and for tasks where feedback is delayed or ambiguous, which makes the lesson a guess.

**Takeaway.** Add reflection only where an external signal gives the second attempt information the first lacked, treat pure self-critique as unproven until measured against a no-reflection baseline, and store cross-attempt lessons with provenance, scope and expiry.

## Choosing, measuring and instrumenting

The architecture that belongs in production is the one that wins a controlled comparison on the team's own tasks, and plans need instrumentation that records decisions as well as calls.

### A controlled comparison

Opinions about which structure is best are cheap and often wrong, so run the experiment. Fix a set of tasks that represent real work, with a scoring function that does not depend on the architecture. Fix the tools and the model. Vary only the control structure: ReAct with a step budget, plan-and-execute with repair, plan-and-execute without repair, and optionally an evaluator or reflection layer on top. Report for each arm the completion rate, the number of steps, the cost, the latency percentiles and the rate of escalation.

Inject surprises deliberately. A fair test includes cases where a tool returns an empty result, where a document is missing, where a record contradicts the plan's assumption, and where a tool errors. These are the conditions under which architectures differ most. A plan without repair will look excellent on the clean cases and fail on the surprises, and a ReAct agent may handle surprises well but spend more. Stratify the results by case type so the differences are visible and not averaged away.

Run enough repetitions to see variance. Agent runs are not deterministic, so a single pass per task can mislead. Where cost permits, run each task several times and report the spread. Differences smaller than the spread are not evidence. Chapter 13 describes the statistics and release gating for these comparisons in more detail.

### Instrument decisions, not only calls

Logging model calls and tool calls is necessary and not sufficient. For these architectures log the decisions: the plan version and its contents, each step's expectation and observation, the trigger that caused each replan, the evidence given to each reflection, the verdict of each evaluator round and whether the retry passed. With these records, the question of why a run did what it did becomes answerable from the trace. Chapter 14 describes trace structure and the views that make this practical.

A plan-diff view, showing what changed between plan versions and why, is often revealing. It can show that the planner is rewriting the same failing step with different words, which points at a tool or context problem and not at a planning one. It can also show the opposite pattern, where plans never change despite repeated divergences, which means the repair trigger is not wired in.

Count the planning layer in cost. The planner call, plan storage, replans and evaluator rounds each add tokens. A plan that a large model takes several seconds to write and that rarely changes may still save money overall if a small model executes it, whereas a plan rewritten three times per run probably costs more than ReAct. Chapter 18 gives the framework for attributing cost to stages.

### Turning results into a rule

End the comparison with a recommendation framed as a rule, with evidence for each clause. For example: use plan-and-execute with repair for tasks of more than eight steps that have a checker, otherwise ReAct with a step budget. The rule should record which injected surprises hurt which architecture most, so it can be revisited when models or tools change. It should also record the decision about reflection and evaluator layers: which external signal feeds them, and what gain they showed.

Rules like these age. A planning scaffold that compensated for a model's weakness with long tasks may become unnecessary as models improve, and conversely a design that works on current tasks can fail when tasks grow. Keep the comparison harness as a permanent asset, rerun it on model or tool changes, and treat architectural complexity as a cost that must keep justifying itself.

**Takeaway.** Compare architectures on the same tasks with injected surprises and repeated runs, log plan versions, triggers and verdicts as well as calls, count the planning layer's cost, and record the result as a rule that is retested when models change.

## Design decisions and trade-offs

| Decision | Options | Choose when | Cost or risk |
|---|---|---|---|
| Control structure | ReAct, plan-and-execute, plan with repair | ReAct for short uncertain tasks, plan with repair for long tasks with checkable steps | ReAct drifts and grows context, plans are brittle without repair |
| Replan trigger | Tool error, expectation mismatch, budget breach, model judgment | Use the first three, which are testable | Model-judged triggers fire inconsistently and cannot be tuned |
| Plan horizon | Full plan, near-horizon plan | Full when steps are known, near horizon when later steps depend on findings | Long plans go stale, short plans lose inspectability |
| Orchestrator input | Full material, summaries and indexes | Summaries when material is large | Summaries can hide a file that needed to change |
| Worker write scope | Disjoint resources, shared with merge | Disjoint wherever possible | Shared writes cause silent overwrite or costly merges |
| Evaluator source | Same model, different prompt, different model, external signal | External signal first, then independent critic | Same-context evaluators approve their own errors |
| Loop exit rules | Pass only, pass plus cap, pass plus cap plus stall plus budget | Always the full set | Missing exits allow runaway loops that return unresolved drafts |
| Reflection memory | None, per-run, persisted lessons | Persist only lessons backed by external signals on repeating tasks | Persisted wrong lessons mislead and may carry injected text |

The hardest call is whether to add a reflection or evaluator layer at all. It is tempting because it looks like quality control, the transcripts read well, and the cost appears modest. The decision should rest on one question: what does this layer know that the generator did not? If the answer is a test result, a retrieved source or a human comment, the layer is likely to help and should be measured. If the answer is nothing, the layer is expected to be neutral at best and harmful at worst, and it must beat a no-layer baseline on the team's own tasks before it stays. The cheapest honest experiment is to run the same cases with and without the layer, and keep it only if the difference exceeds run-to-run variance.

## Failure modes

### Failure: Plan followed past a divergence

**Symptom.** The agent produces a final answer built on a step that returned nothing or an error, with no mention of the gap, and later steps reference data that was never retrieved.

**Cause.** The plan has no per-step expectations and the executor proceeds mechanically, so nothing in the harness is responsible for noticing that an observation contradicted the plan.

**Fix.** Add an expected result to every step, compare each observation with it in code, and trigger a bounded replan or an escalation on a mismatch, an error or an unexpected empty result.

**Detect it with.** Eval cases that inject empty results and tool errors at specific steps, and a metric for steps whose observation did not meet the expectation but where the run continued.

### Failure: Overlapping worker edits

**Symptom.** After a multi-worker change, one worker's edits are missing or two edits conflict, while every worker reported success.

**Cause.** The orchestrator's plan assigned the same resource to more than one writing worker and no code checked disjointness before dispatch.

**Fix.** Validate that write sets are disjoint, serialize dependent subtasks, apply merges with code that detects conflicts, and run an independent verification such as a test suite on the combined result.

**Detect it with.** A plan validator rejection count, tests that construct tasks with overlapping files, and post-merge diff checks that compare each worker's reported changes with what landed.

### Failure: Replan thrash

**Symptom.** Runs spend most of their budget rewriting plans, the plan-diff shows nearly identical steps under different wording, and completion rate is no better than a simple ReAct baseline.

**Cause.** The underlying problem is a broken tool, missing data or poor context, and the planner is asked to solve it by rephrasing. The trigger fires but no new information arrives.

**Fix.** Cap replans, pass the divergence report so the planner knows what was tried, escalate when the cap is reached, and fix the tool or data the replans are circling around.

**Detect it with.** Replans per run, a plan-diff view that highlights repeated steps, and a comparison of the cost per completed task against the ReAct baseline.

### Failure: Reflection that defends the answer

**Symptom.** A critique step produces a longer, more elaborate justification of the first answer, and accuracy with reflection is equal to or lower than without it.

**Cause.** The reflection has no external signal, so the same model reviews the same evidence with the same tendencies, and may also talk itself out of correct answers.

**Fix.** Feed reflection with tests, retrieval, validation or human feedback, use an independent verifier where possible, and remove the step if it does not beat a no-reflection baseline.

**Detect it with.** An ablation on the evaluation set with and without the reflection step, and a count of answers changed by reflection split by whether the change was correct.

### Failure: Evaluator loop that never converges

**Symptom.** Some runs hit the iteration cap with a draft that has been rewritten many times, and the feedback each round repeats the same complaint.

**Cause.** The generator lacks the knowledge or tools to fix the defect, the rubric is unsatisfiable for that input, or the evaluator shifts its criticisms between rounds.

**Fix.** Add a stall detector that stops after repeated identical defects, return the best attempt with defects labeled or escalate, and review inputs that routinely hit the cap for missing tools or rubric errors.

**Detect it with.** The distribution of rounds per run, the share of cap exits, and clustering of defect text across rounds.

### Failure: Lenient or biased evaluator

**Symptom.** The loop passes outputs that human reviewers reject, or pass rate climbs with no gain in human-rated quality.

**Cause.** The evaluator shares context and blind spots with the generator, favors fluent text, or applies a rubric too loose to discriminate.

**Fix.** Make the evaluator independent in prompt or model, add programmatic and external checks, calibrate against human labels, and tighten the rubric with examples of failures.

**Detect it with.** Agreement between evaluator verdicts and a human-labeled sample, with attention to false passes, and a drift monitor on the evaluator's pass rate.

### Failure: Poisoned or stale lesson

**Symptom.** A repeated mistake appears across unrelated runs and traces back to a stored lesson that is incorrect, out of date, or contains instruction-like text from a tool result.

**Cause.** Lessons were written without an external signal or provenance and were injected into later contexts as trusted history.

**Fix.** Write lessons only after externally validated failures, attach source and time, scope them narrowly, expire them, and sample them for review.

**Detect it with.** A trace query for runs that included a given lesson, with success rate compared against runs without it, and a periodic audit of stored lessons.

## Pre-flight checklist

- [ ] Does each mechanism in the design answer a distinct, stated question about the task, and has each been justified by a measured failure of a simpler design?
- [ ] Is every plan step written with an explicit, testable expected result?
- [ ] Are replan triggers limited to tool errors, expectation mismatches and budget breaches, with a cap on replans and an escalation path at the cap?
- [ ] Does code validate orchestrator plans for subtask count, resource existence, disjoint write sets and acyclic dependencies before any worker runs?
- [ ] Does each worker receive a self-contained brief and return a schema with a closed status field, and have workers been tested alone against fixed briefs?
- [ ] Is the final result of a multi-worker run verified by a check that does not rely on the workers' own reports, such as tests?
- [ ] Does every evaluator loop have pass, iteration cap, stall detection and budget exits, and does it return the best attempt with defects labeled when it does not pass?
- [ ] Is each evaluator independent of the generator in prompt, model or external signal, and has its verdict been compared with human labels?
- [ ] For every reflection step, can the team name the external signal it uses, and has it been measured against a no-reflection baseline?
- [ ] Are stored lessons written only after externally validated failures, with provenance, scope and expiry?
- [ ] Do traces record plan versions, replan triggers, evaluator verdicts and reflection inputs, not only model and tool calls?
- [ ] Has the architecture been compared with alternatives on the same tasks with injected surprises and repeated runs, with the result recorded as a rule that will be retested when models change?

## Worked example

A software team builds an assistant that makes a cross-cutting change in a mid-sized service: replace a deprecated date-handling helper with a standard library call in every module and update tests. The first version is a single ReAct agent with file tools and a test runner. In this illustrative scenario, on ten historical tasks of this kind (all counts here are illustrative) it completes six. Reading the traces, the team finds that failures cluster in two patterns. On large changes the agent loses track of which files it has done, because the context fills with diffs. On two tasks it declares success after running only a subset of the tests.

The team restructures. An orchestrator receives the task and a generated symbol index, not file contents, and emits a plan of subtasks, each listing the files it will write. A validator rejects any plan in which a file appears in two subtasks, any plan with more than twelve subtasks, and any plan naming a file absent from the repository. In the first week this rejects two plans, one of which is a real overlap in a utility module that two subtasks would have edited. The orchestrator replans, putting the shared module into a single subtask that runs first.

Each worker is a plan-and-execute agent with a short plan, steps with expectations such as that a search for the helper in a file returns at least one match. A step whose search returns none produces an immediate divergence report, which is how the team discovers that some call sites reach the helper through an alias. The worker replans once with that report, and in a handful of cases escalates to the orchestrator as blocked. The replan cap is two.

On top, the team adds an evaluator loop whose signal is external: the project's test suite and type checker run on the merged result. The critic model is used only to summarize failures into feedback for a targeted fix, and the loop has a cap of three rounds with a stall detector that stops when the same test fails twice in a row. A reflection step was initially proposed in which the generator would review its own diff; the team tests it as an ablation, finds no difference in pass rate on the evaluation set beyond run-to-run spread, and leaves it out.

The measured outcome across the same ten tasks, run three times each, is that completion rises, the runs that fail do so mostly through blocked workers rather than silent wrong results, and cost per task rises moderately because of the orchestrator and test runs. The architectural rule the team records is: orchestrator-workers with disjoint writes for changes spanning more than a few files, plan-and-execute with repair inside workers, an evaluator loop driven by tests for the final merge, and no pure self-reflection. The rule is scheduled for retesting after the next model change.

## The human mirror

The human counterparts here are executive function and metacognition. Executive function, the goal maintenance, step selection and replanning that people do when a plan meets surprises, loosely resembles plan-and-execute with repair, and its lesson for designers is to make goals, stopping conditions and replanning explicit parts of the system that can be inspected and tested. The shared pairs also map Reflexion to self-explanation, since people who explain their steps to themselves find gaps they would otherwise miss, which suggests prompting for short lessons after failures. Metacognition, the monitoring of one's own understanding, also cautions: people are often poor at judging their own errors without outside feedback, which supports the design choice of preferring a calibrated external signal over introspection in an evaluator loop.

**Where the analogy stops.** People bring goals, fatigue and tacit knowledge to planning and can notice that they are confused, while an agent's plan is a generated text artifact and its critique is another generation, with no inner monitor that notices error.

## What is settled and what is not

**Settled**

- Plans should carry explicit expectations so that divergence can be detected by code and not by the model's impression.
- Orchestrator plans are untrusted data and must be validated for size, existence, disjointness and dependency order before dispatch.
- Every loop needs bounded exits, including an iteration cap and a budget, and should not present an unresolved result as passed.
- Reflection and evaluation gain their value from external signals such as tests, retrieval and validation results.
- Architectures should be compared on the same tasks with injected failures, not chosen by preference.

**Contested or evolving**

- How much intrinsic self-correction can help, which research suggests is limited for reasoning without outside feedback but which may differ by task and training.
- Whether explicit plans add value for strong models on medium-length tasks, compared with an interleaved loop and a scratch note.
- How best to detect stalls and divergence cheaply without a model call.
- Whether lessons stored across attempts generalize beyond tightly repeating tasks.

**Version-sensitive**

- How well a given model sustains a long plan or loop before drift, which determines where plan-and-execute starts to pay off.
- How reliably a given model produces plans and verdicts in a strict schema.
- Any claim that a built-in reasoning mode replaces an explicit planner or critic, which should be retested whenever the model or its settings change.
- Reported gains from published methods, which were measured on specific models and benchmarks and may not transfer.

## Key terms

- **orchestrator**: the agent that decomposes a task into subtasks at run time, delegates them to workers and merges their results.
- **worker**: A bounded executor, model or tool driven, that carries out one subtask from a self-contained brief and returns a structured result.
- **subtask discovery**: The orchestrator's derivation of the number and content of subtasks from the input.
- **disjoint write set**: A property of a plan in which no two workers that write are assigned the same resource.
- **ReAct**: An agent pattern that interleaves reasoning text with tool actions and observations in a single loop.
- **plan-and-execute**: A pattern in which a planner produces an ordered list of steps and an executor carries them out.
- **plan repair**: Revising a plan after a step when the observation diverges from the step's expected result.
- **replan trigger**: A defined condition under which the harness revises the plan.
- **evaluator-optimizer**: A loop in which one call generates, another evaluates against a rubric, and the generator revises until the output passes or a stop rule fires.
- **stall detector**: A check that ends a loop when successive rounds report the same defects or show no measurable improvement.
- **external signal**: Ground-truth information from outside the model, such as tests or retrieved facts, that reflection can act on.
- **Reflexion**: A method in which an agent writes short verbal lessons from failed trials and stores them for later attempts.

## Echo questions

1. **Why must plan steps carry explicit expected results?** The expectation gives the harness something to compare each observation against, which makes divergence detectable by code and replanning a bounded, testable action.
2. **What does validation of an orchestrator plan need to check, and why is disjointness the check most often missed?** It must check subtask count, resource existence, acyclic dependencies and that no two writers share a resource, and disjointness is skipped because plans look reasonable and workers each report success while one result silently overwrites another.
3. **What are the minimum exit rules for an evaluator-optimizer loop?** A pass condition, an iteration cap, a stall detector and a budget, with the best attempt returned and its outstanding defects labeled if none passes.
4. **When does reflection help, and when is it unproven?** It helps when it receives an external signal such as a test failure or retrieved evidence that the first attempt lacked, and it is unproven when the same model simply reviews its own answer with no new information, in which case it should be measured against a no-reflection baseline.
