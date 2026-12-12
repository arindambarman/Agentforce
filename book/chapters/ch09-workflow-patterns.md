# Chapter 9: Workflow patterns

## Before you read

Think of a task in your own organization that an agent could do but that a person could also draw as a flowchart on a whiteboard, such as triaging a support ticket or extracting fields from a contract. Before reading on, predict which would fail more often in production, a free-running agent or a fixed pipeline of model calls, and write down which kind of failure you expect from each.

## Why this matters

The most valuable lesson in agentic engineering is also the least glamorous: most tasks do not need an agent. A workflow, meaning predefined code paths that call a model, keeps control flow in ordinary software. The model supplies judgment inside steps, such as interpreting free text or judging tone, but it never decides which step comes next. Because the path is drawn in advance, every run can be logged, replayed, unit tested and costed before it ships. Teams that skip this step and reach for a free-running loop frequently report, anecdotally, that cost per task, tail latency and variance rise without a matching gain on their own test set, although systematic evidence is thin and the outcome depends on the task.

This chapter covers the three patterns that sit just below the agent loop on the autonomy ladder introduced in Chapter 1: prompt chaining with gates, routing, and parallelization. They are the building blocks of most production systems that call a model, and they compose. A real pipeline often routes first, chains within each route, and fans out in parallel inside one step. The skill is not memorizing three names. It is looking at a task and deciding which steps need a model, which need code, and which can run at the same time.

In this chapter:

- Why code-owned control flow is the default, and the test for whether a step deserves a model call.
- Prompt chaining, with gates that turn a sequence of calls into a checked pipeline.
- Routing, including confidence thresholds, escape paths and measuring the router alone.
- Parallelization in its two forms, sectioning and voting, and what independence really requires.
- How to compose patterns, carry state between steps, and test each step in isolation.
- How to decide when a workflow is no longer enough and an agent loop is justified.

The agent loop itself is treated in Chapter 3, the next architectural step (orchestrator-workers and evaluator loops) in Chapter 10, and delegation among several agents in Chapter 11. Structured outputs, which this chapter relies on at every step boundary, are the subject of Chapter 8.

## Workflows and the autonomy ladder

Workflows are the right default because they trade open-ended flexibility for paths that can be drawn, tested and costed, and that trade is usually favorable.

### Where the control flow lives

The definition that matters is about who decides the next step. In a workflow, the application code decides: step two always follows step one, a branch is taken when a classifier returns a given label, a fan-out always has the same shape. In an agent, the model decides at run time, within the limits the harness imposes. Everything else, including how many model calls are made, whether tools are involved and how long the run takes, is a consequence of that choice.

This framing replaces a vague spectrum of "how agentic is it" with a concrete question: which decisions are made by code and which by the model? A system can be mostly workflow with one small agentic step, for example a fixed pipeline in which a research step is allowed a bounded tool loop. It can also be an agent whose tools are themselves workflows. Describing the boundaries explicitly is more useful than assigning a label to the whole system.

The autonomy ladder, from Chapter 1, runs from a single call, through chains, routers and parallel fan-outs, to orchestrator-workers and evaluator loops, and finally to the open agent loop. Each rung hands the model more decisions. The engineering rule is to climb only as far as the task demands, and to be able to say which measured failure of the lower rung justified the climb.

### What code buys that a model cannot

Moving control flow into code removes a whole class of failure: the model choosing a wrong, redundant or missing step. What remains are the ordinary failures of software, which have ordinary remedies. A fixed path can be unit tested step by step. Its cost can be bounded by construction, since the number of calls is known. Its latency is the sum or maximum of known stages. Its trajectory can be compared run to run, so a regression in one step shows up as a regression in that step, not as a vague change in overall behavior.

There is also a governance benefit that experts reviewing a system tend to value. A reviewer can read a workflow and say what it can do. The set of reachable actions is a property of the code, not of a probability distribution over model outputs. For regulated or high-consequence domains, being able to enumerate the paths is frequently the deciding factor, independent of accuracy.

None of this makes workflows rigid in a harmful way. Inside each step the model still handles variation in language, format and intent. What is fixed is the skeleton, and for many business tasks the skeleton genuinely is fixed: triage, extraction, moderation, report generation and routing of requests all have structure that someone can write down.

```mermaid
flowchart LR
    A[Single call] --> B[Chain with gates]
    B --> C[Router]
    C --> D[Parallel fan-out]
    D --> E[Orchestrator-workers]
    E --> F[Evaluator loop]
    F --> G[Open agent loop]
```

### The test for a model step

A practical test decides whether a step deserves a model call: could a regular expression, a lookup table, a database query or a small deterministic function do it with the same accuracy? If so, use code. Models earn their place on steps with fuzzy inputs, such as interpreting free text, judging tone, summarizing, or mapping varied phrasing onto a fixed vocabulary. They should be the exception inside an otherwise ordinary program, not the frame around it.

The test has a subtle second half: could the step be made deterministic by changing its input? Often the answer is yes. If an upstream system can supply an account tier or a language code, the router does not need to infer them. If a form can collect a required field, the extractor does not need to guess it. Reducing ambiguity at the source is cheaper than resolving it with a model, and it removes an error source rather than managing it.

When a model step is justified, it should be a small, focused one with a defined input schema and a defined output schema. A step that is allowed to do anything is hard to test, and a step that does one thing can be evaluated against a short list of labeled examples. This is the same discipline Chapter 5 applies to tool design, applied to prompts: narrow contracts make behavior checkable.

**Takeaway.** Keep control flow in code, give the model only the judgment inside steps, and ask of every step whether a deterministic function could do it before spending a model call.

## Prompt chaining with gates

A chain turns one overloaded prompt into several focused ones, and the gates between them are what turn a sequence of calls into a checked pipeline.

### Why decomposition helps

A chain splits a task into sequential calls where each consumes the previous output. The reason to chain is that a focused prompt on a smaller subtask tends to be more reliable than one prompt that does everything, and the splits create checkpoints. Drafting then critiquing, extracting then validating, outlining then expanding, and translating then adapting tone are all chains.

There are two mechanisms behind the gain. First, instruction load: a single prompt that asks for extraction, classification, summarization and formatting must balance all four, and the model may trade one against another. Second, observability: when the output is wrong, a chain tells you which step produced the wrong intermediate value, whereas a monolithic prompt gives only a bad final answer. The second benefit is often worth more than the first, because it makes debugging a matter of reading intermediate outputs rather than guessing.

Chaining is not free. Latency is the sum of the steps, so a five-step chain at a couple of seconds per call feels slow to a person waiting for it. Errors also compound: a subtly wrong extraction passes through every later step looking legitimate, and later steps will often elaborate on it fluently. The design response to both costs is the same: put checks where errors enter, and keep chains as short as the task allows. A chain of two or three well-chosen steps typically beats a chain of eight steps created because decomposition felt rigorous.

### Gates: checks between steps

A gate is a programmatic check placed between steps. It may be pure code, such as whether the output parses as JSON, whether the total equals the sum of the line items, or whether the reply is under the length limit. It may be a cheap model call with a binary verdict, such as whether a summary contains any claim absent from the source. It may be both, in that order. Deterministic checks go first because they are free, fast and exact, and a failure there makes the model check unnecessary.

Gates belong early. The natural instinct is to validate the final output, but the final output is the least informative place to find a problem, since by then the error has been transformed by several steps. Put the first gate right after the step most likely to introduce bad data, typically the one that interprets raw input. A cheap check at that point can stop a doomed run before it spends the cost of the remaining steps.

A gate that fails must lead somewhere. There are three options: retry the previous step with the failure reason appended, route to a fallback path, or escalate to a human. Choose one per gate and cap retries, usually at one or two, because an uncapped retry is an unbounded loop in disguise. Without a cap, a gate that can never be satisfied will burn the entire budget on one input.

```python
def run_chain(ticket, max_retries=1):
    facts = extract_facts(ticket)               # model step, returns dict
    for attempt in range(max_retries + 1):
        problems = check_facts(facts, ticket)   # pure code: schema, ranges
        if not problems:
            break
        if attempt == max_retries:
            return escalate(ticket, reason=problems)
        facts = extract_facts(ticket, feedback=problems)
    draft = write_reply(ticket, facts)          # model step
    verdict = judge_grounding(draft, facts)     # cheap model gate, binary
    if verdict != "grounded":
        return escalate(ticket, reason="ungrounded reply")
    return draft
```

### Structured hand-offs and retry feedback

Intermediate outputs should be structured. Passing free text from step to step invites format drift, where each step interprets and rephrases the previous one, and invites the downstream prompt to treat instructions embedded in the text as its own. Have each step emit a small object with named fields that the next step and the gate can parse. Chapter 8 covers the mechanics of schema-constrained output and what to do when parsing still fails.

Structure pays a second dividend in retries. When a gate fails on a structured output, the failure can be stated precisely: the date field is in the past, the currency code is not in the allowed set, the sum differs from the total by a specific amount. Appending that reason to the retry prompt makes the second attempt meaningfully better than the first, whereas a retry with no feedback is mostly a re-roll of the dice. For the same reason, gate messages should be written for the model's benefit as well as the logs: concrete, short, and about the output rather than about the model.

One caution applies to all retry designs. Feedback from a model-based gate is itself model output and can be wrong. A critic that falsely flags a correct draft, followed by a retry that "fixes" it, can make the result worse. Where the gate is a model, measure its false-positive rate on known-good outputs before trusting it to drive retries. Chapter 12 describes how to build and calibrate such graders.

**Takeaway.** Chain only as many steps as the task needs, emit structured intermediates, and place deterministic gates immediately after the step most likely to introduce bad data, with a capped retry or an escalation behind each.

## Routing

A router sends each input down the path best suited to it, which lets every path stay short and tuned but moves a hidden risk into the classification step.

### Why route

A router classifies the input and dispatches it to one of several specialized paths. The paths can differ in prompt, tool set, model or entire sub-pipeline. A billing question goes to a branch that has the billing tools and a billing-specific prompt, a bug report to a branch with diagnostic tools, and a general question to a lightweight answering path. This beats a single prompt that tries to hold every case, because each specialized prompt stays short, each path can be tuned and evaluated alone, and a change to one path cannot silently degrade another.

Routing is also a cost and latency lever. Easy, high-volume cases can go to a small fast model while hard ones go to a stronger and slower one. The saving depends on the traffic mix and on how reliably the router identifies difficulty, which is harder than identifying topic. A router that sends hard cases to the cheap path saves money by producing bad answers, and the saving looks like a success on a cost dashboard.

The router also has a security role. Paths can carry different permissions. A branch that only answers questions from public documentation does not need, and should not have, tools that change customer records. Routing then becomes a way of applying least privilege: the classification decides what capabilities the rest of the run can reach, a theme developed in Chapter 16. That makes the router a security-relevant component, since an attacker who can steer the classification can steer the capabilities.

### Non-model routers and thresholds

The router does not have to be a model. Account tier, channel, language, product line, request metadata and keyword rules can decide many cases with certainty, and they are free, instant and exact. A good design uses a deterministic pre-router for what metadata can decide, and a model classifier only for the residue. This also shortens the label set the model must discriminate, which raises its accuracy.

When a model classifier is used, ask it for a label and a confidence indication, and define what happens below a threshold. Options are escalating to a stronger model, asking the user a clarifying question, or handing the case to a human. Raw model-stated confidence is not a calibrated probability, so thresholds should be set against measured accuracy on labeled data rather than taken at face value. A more dependable signal is often agreement between repeated classifications, or a margin between the top two labels when the system exposes them.

Whichever approach is used, the router's output should be a closed set of labels validated by code, with unknown or malformed output mapped to the escape path, not to a default branch chosen arbitrarily. A silent default is how misrouted cases become fluent, confident, wrong answers.

```mermaid
flowchart TD
    I[Incoming request] --> P{Deterministic rules}
    P -->|decided| X[Specialized path]
    P -->|undecided| M[Model classifier]
    M -->|high confidence| X
    M -->|low confidence| H[Human or stronger path]
    M -->|none of the labels| O[Other path]
```

### Router failure modes and measurement

The failure modes are specific. A fixed label set will eventually meet an input that fits none of its labels, so an explicit other path is mandatory. Overlapping label definitions produce unstable routing in which the same ticket flips between branches across runs, and the fix is sharper definitions with contrasting examples for the confusable pairs. Inputs that contain two intents, such as a billing complaint that is also a bug report, need a policy: split them into two runs, route by primary intent, or send to a path designed for mixed cases.

Misroutes are invisible downstream. The branch that received the wrong ticket does its job competently and produces a polished reply to the wrong problem, so no error is raised. This is why the router must be measured on its own, with a labeled set that includes ambiguous and out-of-scope inputs, reporting a confusion matrix rather than a single accuracy figure. The matrix shows which pairs are confused, which is where definitions or examples need work, and which confusions are costly, since sending a refund request to a general-information path is worse than the reverse.

Router drift is the slow version of the same problem. Traffic changes, new products appear and old labels shift in meaning, so a router that was accurate at launch degrades without any code change. Sampling live classifications for periodic human review, and watching the share of traffic on the other path, give early warning. A rising other share usually means a missing label, not a failing model.

**Takeaway.** Use deterministic rules wherever metadata can decide, give the model classifier a closed label set with an explicit other path and a measured threshold, and evaluate the router alone with a confusion matrix because its errors are invisible downstream.

## Parallelization

Parallel execution reduces latency or raises confidence, but only when the branches are genuinely independent and the merge step is designed, not assumed.

### Sectioning: independent subtasks at the same time

Sectioning splits a task into independent parts that run concurrently and are then merged by code. A contract review that checks liability, termination and data-protection clauses separately is a typical case: the three checks do not depend on each other, so wall-clock latency is the slowest branch rather than the sum. Document extraction over many files, running several guardrail checks beside the main response, and generating independent sections of a report all follow the same shape.

The benefit is latency and focus. Each branch gets a prompt specialized to its part, which tends to be more reliable than one prompt covering all parts. The costs are total token spend, which is the sum of all branches and is often higher than a sequential design because shared context is sent several times, and concurrency limits, since provider rate limits and tool backends cap how many calls can run at once.

Independence is the property to verify, and it is easy to get wrong. If branch B quietly needs a fact that branch A discovers, the branches are not independent, and running them in parallel produces inconsistent results that merge into a plausible but contradictory whole. A useful check is to ask whether any branch's output could change another branch's correct output. If yes, either order them or provide the shared fact in every branch brief up front.

### Voting and aggregation

Voting runs the same task several times, possibly with different prompts or models, and combines the outputs to raise confidence. Uses include reviewing code for vulnerabilities with several independent passes, classifying borderline content, and checking a claim by several routes. Aggregation can be majority vote for categorical outputs, union for recall-oriented review where any finding is worth surfacing, or intersection when precision matters more.

Voting is not a free accuracy gain. Its value depends on the errors being at least partly independent. If all runs share the same prompt, model and blind spot, they fail together and the vote only adds cost. Diversity helps: different prompt framings, different models, different evidence retrieved. Even then, the evidence that voting improves a given task should come from measurement on that task and not from general expectation. The cost is multiplied by the number of votes, so it belongs on the decisions where an error is expensive, not on every step.

Aggregation needs its own rule for disagreement. A two-to-one split may be accepted, or may route to a human. A three-way split is information: the input is probably ambiguous, and a human or a clarifying question is a better response than an arbitrary pick. Logging the split rate gives a cheap signal of how often the task is genuinely hard.

### Merging, ordering and partial failure

The merge step is part of the design. Results arrive in nondeterministic order, so code must sort or key them before combining, and must not depend on arrival order for correctness. When branches return structured results, the merge can validate each against its schema independently and check cross-branch invariants, such as that the page ranges covered by the extraction branches are disjoint and together complete.

Plan for partial failure explicitly. In a fan-out of eight, there will be days when one branch times out, one returns malformed output and one returns something wrong but well formed. Decide in advance which policy applies: fail the whole run, retry only the failed branch once, or finish with failures flagged for review. The right choice depends on whether a partial result is useful. A report with a missing section may be acceptable with a visible marker, whereas a risk assessment with a missing check is not.

Set a deadline for the group, not only for each call. Parallel designs are vulnerable to stragglers, where one slow branch holds up everything. A global timeout with a defined fallback, such as proceeding without the slowest optional branch, keeps tail latency bounded. Chapter 15 covers timeouts, retries and idempotency in depth, and Chapter 18 covers how fan-out interacts with cost.

```python
import asyncio

async def review(doc, checks, deadline_s=20):
    tasks = {name: asyncio.create_task(fn(doc)) for name, fn in checks.items()}
    done, pending = await asyncio.wait(tasks.values(), timeout=deadline_s)
    for t in pending:
        t.cancel()
    report = {}
    for name, t in tasks.items():
        if t in done and not t.exception():
            report[name] = t.result()
        else:
            report[name] = {"status": "missing"}   # flagged, never silent
    return report
```

**Takeaway.** Parallelize only branches proven independent, use voting where errors are decorrelated and expensive, and design the merge, the group deadline and the partial-failure policy as deliberately as the branches themselves.

## Composing and testing workflows

Real systems combine the patterns, and the discipline that keeps them maintainable is explicit state, per-step contracts and per-step evaluation.

### Composition in practice

A realistic support pipeline illustrates composition. A deterministic pre-router handles messages from known automated senders. A model router classifies the rest into billing, technical, account and other. The technical branch chains: extract the product, version and symptom, gate on required fields, retrieve candidate documentation, draft a reply, check that every claim cites a retrieved passage. Inside the draft step, two reviewers run in parallel, one for policy compliance and one for tone, and their results merge before the reply is released or escalated. Four patterns appear, nested, and each is individually simple.

Composition produces a combinatorial space of paths, so documentation matters. Maintain a diagram of the pipeline as a first-class artifact next to the code, and make the logged trace use the same step names as the diagram. When an incident occurs, the question is which path this run took and which gate it passed, and that question should be answerable from a log line, not from reading the code. Chapter 14 describes the tracing structures that support this.

Resist composing more than the task needs. Each additional branch is a new place for the label set to be wrong, a new prompt to maintain and a new evaluation to run. The pipeline that survives is usually the one where each pattern was added in response to a measured failure, not the one designed to be complete on a whiteboard.

### State, schemas and budgets

State should be explicit, typed and small. A workflow run carries a record of inputs, intermediate outputs, decisions taken and counters. Keeping it as a structured object, not as a growing text transcript, makes steps independent: each step reads only the fields it needs, which keeps prompts short, makes tests easy, and limits what injected text can influence. This is the same context discipline described in Chapter 4, applied to a pipeline.

Every workflow should carry budgets enforced in code: a maximum number of model calls per run, a maximum total tokens or cost, a wall-clock deadline, and a retry cap per gate. Because paths are fixed, these bounds can be computed in advance, and a run that approaches them is a signal worth logging. Budgets turn a runaway into an error with a clear name. They also provide the denominator for cost reporting, which Chapter 18 builds on.

Durable state matters when runs are long or involve side effects. A pipeline that sends an email at step four and then fails at step five must not send the email again on retry. Recording completed steps with idempotency keys lets a restart resume after the last completed step without repeating effects, which is the core of durable execution covered in Chapter 15. Workflows are well suited to this because their step boundaries are already defined.

### Testing at three levels

Test at the level of the step, the pattern and the pipeline. Step tests feed fixed inputs to one model step and check the output against its schema and a small set of labeled examples. They are cheap, can run on every prompt change, and localize failures. Pattern tests check the surrounding logic with mocked model responses: that a failed gate retries once and then escalates, that an unknown label goes to the other path, that a branch timeout produces a flagged result and not an exception. These are ordinary unit tests and should be numerous.

Pipeline tests run end to end on a representative dataset and measure what the business cares about: correct outcomes, cost per run, latency percentiles and escalation rate. They are the expensive tests, so run them on a schedule and before release, and keep the dataset versioned. Chapter 12 describes how to build such datasets and Chapter 13 how to turn results into a release gate.

The ordering matters for diagnosis. If a pipeline test fails, look first at the step tests, then at the router's confusion matrix, then at gate behavior, and only then at the whole. Because the workflow's structure is known, the search for the defect is a bounded search, which is the practical meaning of the claim that workflows are easier to debug than agents.

**Takeaway.** Compose patterns only in response to measured failures, carry small typed state with code-enforced budgets, and test steps, patterns and the pipeline separately so a failure localizes quickly.

## When a workflow is not enough

The signal to move beyond a workflow is a measured failure that structure cannot fix, not a feeling that the system should be more capable.

### Signals that justify more autonomy

Some tasks have a path that cannot be written in advance. The number of steps depends on what earlier steps find, the tools needed vary by input, or the right next action requires reading an observation that the designer could not foresee. Debugging an unfamiliar failure, researching an open question, or operating a user interface of unknown layout are examples. When the flowchart you try to draw keeps growing exceptions, and the exceptions themselves have exceptions, the task is telling you its structure is dynamic.

The next rungs add dynamism in controlled form. Orchestrator-workers lets a model decide how to split work at run time, and evaluator loops let a model critique and revise toward a defined standard, both covered in Chapter 10. An open agent loop, Chapter 3, hands the model the whole control flow. Each step up should be justified by a comparison on the team's own evaluation set: the same tasks, the same tools, the simpler design versus the more autonomous one, with success rate, cost and latency reported for both.

An important variant of this decision is to go up by one step inside one part of the pipeline, not across the whole system. A workflow that routes and chains but allows its research step a bounded tool loop with a step cap gets flexibility where it is needed and keeps determinism elsewhere. This hybrid is the most common shape of mature production systems.

### Signals that justify less autonomy

The decision runs in both directions. An agent that has been in production for some time often reveals that most of its traffic follows a handful of repeated trajectories. When trace analysis shows that eighty percent of runs, say, follow the same four steps, those runs can be moved into a workflow, leaving the agent for the residual. The result is lower cost, lower latency and better predictability for the bulk of the traffic, with the open loop reserved for the long tail.

Other signs that autonomy should be reduced include trajectories that are expensive for the value delivered, variance in outcome across identical inputs that users or auditors cannot accept, and security reviews that cannot enumerate reachable actions. In each case the remedy is to fix the path where it is known and to keep the model's freedom only where uncertainty is real.

This is why a measured baseline matters from the start. Building the simplest workflow that could work, even if it is expected to be replaced, provides the comparison point that every later, more autonomous design must beat. Without it, claims that an agent is better are untestable, and complexity enters the system on the strength of an impression.

### A decision procedure

A short procedure keeps the decision honest. First, write the task as a flowchart and mark which steps need a model. If the flowchart is complete and stable, build the workflow and stop. Second, for each place where the flowchart cannot be written, decide whether the unknown is the number of subtasks, the choice of tool, or the quality of the output, because these map to orchestrator-workers, a bounded tool loop and an evaluator loop respectively. Third, build the smallest version and compare it to the workflow baseline on a labeled set. Fourth, add budgets and a human escalation path before widening autonomy.

Record the decision and its evidence in the design document, including the measured failure that justified each step up. When models or tools improve, the same document tells the team which boundary to test again, because a failure that forced structure last year may no longer occur, and a workflow that was necessary then may now be optional.

**Takeaway.** Climb the autonomy ladder only to fix a measured failure of the lower rung, prefer hybrids that confine autonomy to the uncertain step, and move stable agent trajectories back into workflows when traces show they repeat.

## Design decisions and trade-offs

| Decision | Options | Choose when | Cost or risk |
|---|---|---|---|
| Architecture rung | Single call, chain, router, parallel, agent loop | The flowchart is complete and stable: stay low. Path depends on observations: climb one rung | Too low underfits dynamic tasks, too high adds cost, variance and review burden |
| Chain length | Two to three steps, five or more steps | Each split has a distinct checkable output, so short chains | Long chains add latency and compound errors, short chains overload each prompt |
| Gate type | Pure code, cheap model verdict, both | Code first for anything checkable, model gate for semantic claims | Model gates have false positives and negatives and can push retries the wrong way |
| Gate failure policy | Retry with feedback, fallback path, human escalation | Retry for format and arithmetic, fallback for known alternates, human for high consequence | Uncapped retries become loops, over-escalation drowns reviewers |
| Router implementation | Rules, model classifier, hybrid | Rules where metadata decides, a classifier for the residue | Rules go stale, classifiers are silent when wrong |
| Parallel merge | Union, intersection, majority vote, human review | Union for recall review, intersection for precision, vote for categories | Votes with correlated errors add cost without confidence |
| Group deadline | Wait for all, proceed without stragglers | Optional branches may be dropped, required ones may not | Dropping branches hides missing checks if not flagged |
| State carrier | Typed record, growing transcript | Typed record for almost all pipelines | A transcript is easy to start with and hard to test or secure |

The hardest call is usually how much structure to impose on a task that is on the border. Teams feel the pull of two opposite errors. One is to build an elaborate pipeline of many gates and branches for a task whose real difficulty is a single hard judgment, so that maintenance cost swamps the benefit. The other is to give an agent open tools for a task that a short chain would handle, and then spend months adding guardrails to recover the determinism that was given away. The tiebreaker that has held up in practice is measurement on the team's own cases: build the simpler design first, find the specific cases where it fails, and let the pattern of those failures say what to add. If the failures are format and consistency errors, add gates. If they are input-type confusion, add a router. If they are latency, add parallelism. If they are genuinely unpredictable paths, only then consider autonomy.

## Failure modes

### Failure: Error propagation through a long chain

**Symptom.** Final outputs are fluent and confident but wrong, and the wrongness traces to a detail that appears in the first step and is repeated, elaborated and never questioned afterwards.

**Cause.** An early extraction or interpretation step introduced an error, no gate sat after it, and each later step treated its input as ground truth.

**Fix.** Add a deterministic gate directly after the step that interprets raw input, validate against the source text where possible, and shorten the chain so fewer steps can inherit the error.

**Detect it with.** Step-level evaluation of the first step against labeled inputs, and trace review that compares the first intermediate output with the original input for cases that failed at the end.

### Failure: Unbounded gate retry loop

**Symptom.** A small share of runs consume many times the normal tokens and time, and occasionally hit a global timeout, while most runs are normal.

**Cause.** A gate can fail on inputs it can never accept, such as a validator stricter than the data allows, and the retry has no cap or the cap is shared across the whole pipeline.

**Fix.** Cap retries per gate, route to a defined fallback or human when the cap is reached, and review gates whose failure rate is high because the gate itself may be wrong.

**Detect it with.** A histogram of model calls per run with an alert on the upper tail, and a per-gate counter of failures and retry exhaustion.

### Failure: Silent misrouting

**Symptom.** Customers receive polished answers to a different question than the one asked, escalations mention that the system did not understand, and nothing appears in error logs.

**Cause.** The classifier assigned a plausible but wrong label, overlapping label definitions, or an input that fits no label was forced into the nearest one with no other path.

**Fix.** Add an explicit other path, sharpen label definitions with contrasting examples, add a deterministic pre-router for metadata-decidable cases, and send low-margin classifications to a stronger path or a person.

**Detect it with.** A labeled router test set with a confusion matrix, periodic human review of sampled live classifications, and monitoring of the share of traffic on the other path.

### Failure: Parallel branches that were not independent

**Symptom.** The merged result contradicts itself, for example two sections giving different values for the same contract term, though each branch looks reasonable alone.

**Cause.** Branches depended on a shared fact that each inferred separately, or one branch's finding should have changed another's work, and the merge simply concatenated.

**Fix.** Establish shared facts before the fan-out and pass them to every branch, order dependent branches sequentially, and add cross-branch invariant checks in the merge step.

**Detect it with.** Merge-time consistency checks that compare overlapping fields, and eval cases built deliberately with cross-section dependencies.

### Failure: Correlated votes

**Symptom.** Voting multiplies cost but the accuracy on the evaluation set does not improve, and the votes agree even on cases that are wrong.

**Cause.** All voters share the same prompt, model and context, so they share the same blind spots, and agreement reflects shared bias, not independent confirmation.

**Fix.** Diversify voters by prompt framing, model or evidence, restrict voting to decisions where errors are costly, and measure the gain before keeping it.

**Detect it with.** Comparing single-run accuracy to voted accuracy on the same labeled set, and measuring pairwise agreement among voters on cases the group got wrong.

### Failure: Partial results presented as complete

**Symptom.** Reports are issued with a missing check or section, and the omission is discovered later by a reader or an auditor.

**Cause.** A branch timed out or returned malformed output, and the merge code skipped it without marking the gap.

**Fix.** Make missing branches explicit in the output schema, set a policy per branch of required or optional, and fail the run when a required branch is absent.

**Detect it with.** Pattern tests that inject branch failures and assert on the merged output, and a metric for runs completed with any missing branch.

### Failure: Pipeline sprawl

**Symptom.** Changes to one prompt cause unexpected differences elsewhere, nobody can state all the paths, and each release requires manual regression checking.

**Cause.** Branches and gates were added as new problems appeared, with no pipeline diagram, no per-step tests and shared prompt fragments that couple the paths.

**Fix.** Maintain a diagram next to the code, give each step its own prompt, schema and test set, and remove branches whose traffic and value are low.

**Detect it with.** A trace analysis of path frequencies that shows rarely used branches, and a count of steps without their own tests.

## Pre-flight checklist

- [ ] Does the design document state, for each decision in the system, whether code or the model makes it, and why?
- [ ] Has a simpler baseline, such as a single call or a short chain, been built and measured on the team's own cases before any more autonomous design is justified?
- [ ] Is every model step one with fuzzy input that a deterministic function could not handle with the same accuracy?
- [ ] Does each step emit a schema-validated structured object, not free text, to the next step?
- [ ] Is there a deterministic gate directly after the step that interprets raw input, with a capped retry and a defined escalation path?
- [ ] Does the router have a closed label set, an explicit other path, and a measured confidence or margin threshold?
- [ ] Has the router been evaluated on its own labeled set, including ambiguous and out-of-scope inputs, with a confusion matrix reviewed by a person?
- [ ] For each parallel fan-out, has independence of the branches been checked, and is there a merge policy for disagreement, timeouts and malformed branch output?
- [ ] Are budgets for model calls, tokens or cost, wall-clock time and retries enforced in code and logged?
- [ ] Do side-effecting steps carry idempotency keys so a retry or resume cannot repeat the effect?
- [ ] Do trace logs use the same step names as the pipeline diagram, so the path of any run can be read from the log?
- [ ] Are there step-level, pattern-level and pipeline-level tests, with the pipeline set versioned and run before release?

## Worked example

A mid-sized lender wants to automate the first response to inbound customer emails about loan statements. The first design, built quickly, is a single prompt with the full policy handbook pasted in, asked to classify the email, extract the account details, decide whether a fee reversal is allowed and draft a reply. In this illustrative scenario, on a sample of two hundred historical emails (all counts and percentages in this example are illustrative) reviewed by a senior agent, it produces good drafts most of the time, but the reviewers find three recurring problems: fee reversals are sometimes offered when policy forbids them, replies occasionally cite an account number from a different part of the email thread, and a few emails that are really complaints about a third party get a cheerful template answer.

The team replaces the single prompt with a workflow, built one measured failure at a time. A deterministic pre-router handles automatic out-of-office replies and messages from the bank's own systems. A model router with four labels, statement question, fee dispute, complaint and other, handles the rest. Its first evaluation on a labeled set of three hundred emails shows that complaints are frequently labeled as fee disputes because definitions overlap. Contrasting examples are added to the router prompt, and complaints that mention a regulator are caught by a keyword rule that bypasses the model and sends the case to a human queue.

The fee dispute branch is a chain. Step one extracts the account identifier, the fee in question and the date from the email, emitting a small object. A gate checks that the account identifier exists in the customer database and that the fee and date match a real charge. Here the second problem is fixed: when the identifier from the quoted older thread does not match the sender's account, the gate fails with a specific message, the extraction retries once with that message appended, and then it escalates. Step three is not a model call at all. The decision whether a reversal is allowed is a function of fee type, customer tenure and prior reversals, written as ordinary code against the policy table, which eliminates the first problem completely. Step four drafts the reply from the extracted facts and the code's decision. A cheap model gate checks that the draft contains no amount or date absent from the facts.

In the statement-question branch, two independent lookups, the statement metadata and the payment history, run in parallel with a ten second group deadline. If the payment history call times out, the draft is produced without it and flagged with a visible note for the agent who reviews it.

After release, the team samples live router decisions weekly. In the third week the other share rises from, for example, two to nine percent. Reading those emails shows a new product launch has produced a class of questions about a promotional rate, which fit none of the labels. A fifth label and branch are added, with its own evaluation set, and the other share falls. On a held-out set, the fee decision is correct whenever the extraction was correct, which is expected because it is now deterministic code, so the remaining errors are concentrated in extraction and routing, which is where effort goes next. The lesson the team records is that the largest gain came not from a better prompt but from moving one decision into code and putting a gate where raw input first becomes data.

## The human mirror

The closest human counterpart to this chapter is executive function, the set of processes that keep a goal in mind, select the next step and adjust when a step goes wrong, which maps loosely onto the planning structure of agent systems. A related learning-science node, cognitive load, explains why decomposition helps in both cases: a worker, human or model, given one task that demands too many simultaneous considerations performs worse than one given a focused subtask with a checkpoint. People follow checklists and standard procedures for the same reason, to offload sequencing and verification from limited attention to a structure that does not tire. The design lesson is that a workflow plays the role of an external procedure that carries the control burden, leaving the model's capacity for the part that requires judgment.

**Where the analogy stops.** Human executive function is effortful and degraded by fatigue, while a workflow is an explicit program that runs the same way each time. A model step does not hold goals across calls beyond what its prompt states, so a checklist does not help it in the way it helps a person.

## What is settled and what is not

**Settled**

- Moving control flow into code removes a class of failure and makes behavior testable, so workflows are the default for tasks with known structure.
- Deterministic checks belong before model-based checks, and gates belong right after the step most likely to introduce bad data.
- Retries need caps, and a gate with no defined failure path is an unbounded loop.
- A router needs an explicit path for inputs that fit no label and must be evaluated separately from the downstream steps.
- Parallel branches must be independent, and the merge, the deadline and the partial-failure policy are part of the design.

**Contested or evolving**

- How much decomposition is optimal: some practitioners favor many tiny steps, others find that stronger models make longer, fewer steps adequate.
- Whether voting among model calls improves accuracy enough to justify cost, which appears to vary strongly by task and by how independent the voters are.
- Where the boundary between a workflow with a bounded tool loop and an agent should be drawn, and whether the distinction is useful in highly hybrid systems.
- The reliability of model-stated confidence for routing thresholds, which is generally weaker than measured accuracy and needs local calibration.

**Version-sensitive**

- How reliably a given model follows a strict output schema, which affects how many gates a chain needs.
- The accuracy gap between small and large models on classification, which determines how much routing by difficulty saves.
- Provider rate limits and concurrency behavior, which bound practical fan-out width.
- Any specific claim about which tasks still need decomposition, since capabilities that required a chain with one model generation may not with the next.

## Key terms

- **workflow**: predefined code paths that call a model, with control flow owned by code rather than the model.
- **prompt chaining**: A pattern that splits a task into sequential model calls, each consuming the previous output.
- **gate**: A programmatic check between steps that decides whether a run continues, retries, falls back or escalates.
- **routing**: A pattern in which an input is classified and dispatched to one of several specialized paths.
- **router**: The component, rule-based or model-based, that assigns an input to a path.
- **parallelization**: Running model calls concurrently, either as independent subtasks or as repeated attempts whose results are combined.
- **sectioning**: A form of parallelization that splits a task into independent parts executed at the same time and merged by code.
- **voting**: A form of parallelization that runs the same task several times and aggregates the outputs to raise confidence.
- **confidence threshold**: A cutoff below which a classification is escalated or clarified instead of acted on.
- **escape path**: An explicit route for inputs that fit none of a router's labels or that fail a gate.
- **autonomy ladder**: The ordered range of designs from a single call to an open agent loop, ranked by how many decisions the model makes.
- **idempotency key**: An identifier that lets a repeated step recognize it has already run and avoid repeating its side effect.

## Echo questions

1. **What distinguishes a workflow from an agent in this book's terms?** In a workflow, application code decides the order of steps and the model supplies judgment inside steps, whereas in an agent the model decides control flow at run time within harness limits.
2. **Why should a gate sit directly after the step that interprets raw input instead of only at the end?** Errors entering at that step are transformed and elaborated by later steps, so by the end they look legitimate and are costly to diagnose, while an early check stops the run cheaply.
3. **Why must a router be evaluated separately from the pipeline it feeds?** A misrouted input is handled competently by the wrong branch and produces a fluent wrong answer with no error raised, so only a labeled test of the router and its confusion matrix reveals the fault.
4. **What must be true of parallel branches before running them concurrently, and what must the merge handle?** The branches must be independent, meaning no branch's finding changes another's correct output, and the merge must handle arrival order, timeouts, malformed results and disagreement explicitly.
