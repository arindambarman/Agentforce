# Chapter 25: Building the organization: team, rollout and value

## Before you read

Think of the last system your organization launched that later hurt someone or cost real money. Was the failure in the code, or in who owned it, how it was exposed to users, or what counted as "working"? Now predict which of those four (code, ownership, exposure, definition of success) is most often missing when an agent project is declared finished.

## Why this matters

Most agentic applications that disappoint do not fail because the loop was wrong. They fail in the gap between a working prototype and an operated service: nobody owns the prompt, nobody can say what a successful task costs, the first incident turns into a debate about whose problem it is, and the launch decision was made on the strength of a demo. The earlier chapters of this book describe the machinery. This chapter describes the organizational machinery that makes the rest trustworthy: who builds and owns the system, how a team decides what deserves an agent at all, how evidence is assembled before launch, how exposure grows in stages, how value is measured honestly, and how the system is kept healthy after the people who built it have moved on to other work.

The stakes are asymmetric. A conventional service that is slightly worse than expected mostly annoys people. An agent that acts on its own, with tools that write to real systems, can produce a side effect at machine speed and at scale before a human notices. The controls are therefore not bureaucracy for its own sake. They are the means by which an organization converts an unpredictable component into a bounded risk with a known cost, a named owner and a way back.

In this chapter:

- How to choose which problems earn an agent, and how to decide the autonomy level, before any build starts.
- The roles an agent team needs, how ownership is split across platform and product, and what an on-call rotation actually covers.
- The hardening pipeline that converts a demo into evidence: frozen test sets, repeated trials, red-team and chaos passes, a tested rollback and a checklist that cannot be ticked from memory.
- Staged rollout through shadow, canary and general availability, with promotion criteria and kill criteria written before launch.
- Value measurement: baselines, cost per successful task, counterfactuals and the ways savings numbers mislead.
- Operating after launch: continuous evaluation, change management for models and prompts, incident handling, drift and retirement.

For the evaluation machinery assumed throughout see Chapter 12 and Chapter 13, for tracing see Chapter 14, for durable execution and kill switches see Chapter 15, for the threat model see Chapter 16, for approval tiers and audit see Chapter 17, and for budgets see Chapter 18.

## Deciding what deserves an agent

The first organizational decision is not how to build but whether to, and the answer should come from the shape of the task rather than from enthusiasm for the technology.

### Start from the workflow, not the capability

An agent earns its place only where the path to the goal cannot be written down in advance. If a task can be expressed as a fixed sequence of steps with a few branches, a workflow that calls a model at defined points is cheaper, faster, easier to test and easier to explain to an auditor (see Chapter 9). The autonomy spectrum introduced in Chapter 1 is the planning tool here: most candidate use cases belong lower on the ladder than the first proposal suggests, and a minority genuinely need the model to choose its own control flow.

A useful screening conversation asks four questions. Is the sequence of steps different for different inputs in ways that cannot be enumerated? Are the tools and data sources needed already reachable through stable interfaces? Can a wrong action be detected or reversed within a window that makes the damage tolerable? Is there a measurable definition of a good outcome that someone other than the author would accept? A candidate that fails the first question is a workflow. A candidate that fails the third needs approval gates or a smaller blast radius before it is a candidate at all. A candidate that fails the fourth cannot be evaluated, which means it cannot be released responsibly.

### Portfolio selection and the value hypothesis

An organization with several candidate use cases needs a way to order them, and the ordering should reward evidence and reversibility over ambition. Three attributes carry most of the weight: the verifiability of the outcome (can code or a cheap human check confirm success), the cost of an error (reversible and internal versus irreversible and external) and the volume of the task (enough repetitions that evaluation is statistically meaningful and savings are real).

The first agent a team ships should score well on verifiability and reversibility even if its volume is modest, because it is also the organization's training ground for the operating habits in this chapter. Coding assistance on internal tooling, document triage with human confirmation and read-only research are common first choices for exactly this reason. Customer-facing actions that move money belong later, after the team has practiced rollback, approvals and incident response on something cheaper.

Write the **value hypothesis** as a sentence that could be proven wrong: for this task, with this autonomy level, the agent will reduce handling time or raise a quality measure by a stated margin against the stated baseline, at a cost per successful task below a stated ceiling. The numbers are the team's own; this book cannot supply them. What matters is that the hypothesis names a metric, a baseline and a ceiling, because those three items become the acceptance criteria in later sections.

**Takeaway.** Choose agents for tasks whose path cannot be enumerated and whose outcomes can be verified, choose the lowest autonomy that meets the need, and write a falsifiable value hypothesis with a baseline before building.

## Team, roles and ownership

An agent in production is a service with an unusually changeable behavior, so the team around it needs roles that ordinary services do not.

### The roles an agent team needs

Small teams hold several roles in one head, but the roles still need to exist, because each answers a question that will otherwise be answered by nobody. The **product owner** defines the task, the success definition and the acceptable autonomy, and accepts residual risk on behalf of the business. The **agent engineer** owns the harness, the prompts, the tool definitions and the model configuration. The **evaluation owner** curates the dataset, the graders and the release gate, and has authority to block a release; this role is best held by someone other than the person tuning the prompt, for the same reason that code authors do not approve their own changes. The **domain expert** supplies ground truth, reviews sampled traces and calibrates graders against human judgment (see Chapter 12). The **security reviewer** owns the threat model and the red-team case list (see Chapter 16). The **operator or on-call engineer** owns the runbook, the dashboards and the kill switch.

The evaluation owner role is the one most often missing. Without it, the person who wants to ship is also the person who certifies that the evidence is sufficient, and the pressure of a deadline quietly lowers the bar.

### Platform, product and the runbook

Organizations with several agents can split ownership: a central platform team owns the shared substrate (tracing, the evaluation runner, the model gateway with budgets, the tool registry, the approval service) while product teams own agents, prompts, datasets and business metrics. Prefer a thin shared contract (trace format, result format, budget enforcement, kill-switch interface) over a thick mandated framework, in the spirit of the interoperability argument in Chapter 6. Settle in writing who can pause the agent without asking anyone, who approves a prompt or tool change and who speaks to users.

An agent that is live needs someone who can be paged and who did not necessarily build it. The runbook for that person lists the symptoms and dashboards that matter, the first three diagnostic steps, how to pause or kill the agent, how to roll back to the previous configuration, whom to escalate to, and what message to send to affected users. It should be tested by handing it to a peer who did not write it and observing where they hesitate.

```mermaid
flowchart TD
    A[Business sponsor] --> B[Product owner]
    B --> C[Agent engineer]
    B --> D[Evaluation owner]
    B --> E[Domain expert]
    F[Platform team] --> C
    F --> G[On-call operator]
    H[Security reviewer] --> D
    D -->|can block release| C
    G -->|can pause or kill| C
```

**Takeaway.** Give the evaluation owner independent authority to block a release, split shared substrate from agent-specific ownership with a thin contract, and settle who can pause, who approves changes and who speaks to users before launch.

## The hardening pipeline

Between a working prototype and a launchable system lies a body of evidence that only exists if time is reserved to produce it.

### Plan backward from the review

By the time a team can build the happy path, the remaining work is evidence: repeated trials that pass, attacks that fail, faults that degrade gracefully, spend that stays inside a budget and a rollback someone has actually performed. A common planning error is to spend most of the schedule adding capability and leave a few hours for everything a reviewer will ask. The corrective is to freeze features early, ideally within the first day of a hardening period, and spend the remainder finding and closing weaknesses.

Keep a single **hardening log**: each finding, its severity, its fix and the test that now covers it. The log serves three purposes. It prevents the same defect from being rediscovered, it provides the raw material for the launch review, and it shows reviewers how the team works. A project with a visible list of problems found and closed is more credible than one claiming none, because every real system has some.

A realistic block structure for a hardening period has four parts: freeze features and write thresholds down; run the full evaluation with enough trials to compute consistency metrics and triage failures by slice; run the red-team and chaos passes with an outside attacker scheduled so it cannot slip; then complete the checklist, the runbook and the rollback drill. The sequencing matters. Thresholds written before results are believable. Thresholds adjusted after results are rationalizations.

### Evidence that gates a release

The evaluation suite becomes a gate (see Chapter 13). Freeze the test set before the final tuning round and keep a smaller held-out set that nobody has examined. If scores on the held-out set fall well below the tuned set, the team has been fitting to examples rather than improving the agent.

Report consistency alongside the average. The pass^k measure, introduced in the tau-bench benchmark work, asks that all k independent trials of a task succeed, which is what a user who repeats a task experiences. As arithmetic, if runs were independent and a task passed 80 percent of the time, three consecutive passes would occur about half the time (0.8 cubed is 0.512). Real tasks vary in difficulty and runs are not independent, so the number must be measured rather than computed, but the arithmetic explains why a healthy average can coexist with an unreliable experience.

Slice the results by task type, input length, language and tool, and list the worst failures with root causes. A report that states what the agent cannot do is more useful, and more believable, than a blanket claim that it works well.

Red-team and chaos passes complete the evidence. The red-team pass attacks a written threat model, beginning with the question of whether the agent combines private data access, exposure to untrusted content and an outbound channel, because an agent with all three has an exfiltration path unless a code-level control breaks one leg (see Chapter 16). The chaos pass injects faults at tool and model boundaries and checks that each ends in one of four acceptable outcomes: safe retry, degraded answer with a note, escalation to a human, or a stop with a recorded status. The most valuable single test is a write tool that fails after the write succeeded and before the response returns, because it forces a retry of an action that already happened (see Chapter 15).

### A checklist that cannot be ticked from memory

Give every checklist item four properties: an owner, a measurable pass criterion, an evidence artifact a stranger can open, and a date, because evidence goes stale when anything it depends on changes. An item without an artifact is failing regardless of anyone's recollection.

Separate **blocking** items from **advisory** ones before the work starts. Typical blockers are the repeated-trial pass rate on the evaluation set, no open high-severity red-team findings, a tested rollback, a drilled kill switch, cost and latency inside budget on a realistic traffic sample, and least-privilege credentials. Documentation depth and nice-to-have dashboards are advisory. A blocker may be waived only with a named approver and an expiry date recorded in the checklist.

Automate the checklist where possible. A small script that reads the evidence files and prints a verdict per item, run in continuous integration, makes the checklist cheap to rerun and hard to fudge. The following sketch shows the shape; the thresholds are placeholders that each team must derive from its own baseline.

```python
from datetime import date

def check(item, today):
    """Return (ok, reason) for one checklist item."""
    ev = item.get("evidence")
    if not ev:
        return False, "no evidence artifact"
    if (today - ev["date"]).days > item["max_age_days"]:
        return False, "evidence is stale"
    if ev["value"] < item["threshold"]:  # assumes higher is better
        return False, "below threshold"
    return True, "ok"

def gate(items, today=None):
    today = today or date.today()
    blocked = []
    for it in items:
        ok, why = check(it, today)
        waived = it.get("waiver") and it["waiver"]["expires"] >= today
        if not ok and it["blocking"] and not waived:
            blocked.append((it["name"], why))
    return blocked  # empty list means the gate passes
```

Rerun the gate whenever the prompt, model, tools or dependencies change, because any of them can invalidate earlier evidence.

**Takeaway.** Freeze features early, write thresholds before measuring, require an artifact and a date for every checklist item, and treat red-team, chaos and rollback evidence as launch blockers rather than polish.

## Staged rollout

Exposure should grow in steps, each answering a different question, with the criteria for moving between steps fixed beforehand.

### Shadow, canary, general availability

In **shadow mode** the agent runs on real inputs but its outputs are neither shown nor acted on, while people continue to do the work. Shadow answers the question that no offline evaluation can: does production traffic resemble the evaluation set? It also reveals true cost and latency, the rate at which the agent would have been wrong, and inputs nobody anticipated. Where a human outcome exists, compare the two. A **canary** exposes a small, low-risk slice to real effects with human approval for consequential actions and a fast path back to the old process. Choose the slice for low blast radius: internal users, a single region, the least sensitive request type. Keep it small enough that a failure is a story rather than an incident. **General availability** then widens exposure in steps, keeping the approval tiers the risk analysis requires. Some actions may never leave approval, and that is a legitimate end state rather than a failure to reach full autonomy (see Chapter 17).

```mermaid
stateDiagram-v2
    [*] --> Shadow
    Shadow --> Canary: criteria met
    Shadow --> Shadow: hold
    Canary --> GeneralAvailability: criteria met
    Canary --> Canary: hold
    Canary --> Reverted: kill criterion trips
    GeneralAvailability --> Reverted: kill criterion trips
    Reverted --> Shadow: fix and re-gate
```

### Promotion, hold and kill

Define the promotion criteria for each stage in advance, with a minimum sample size and a minimum time at the stage. A quiet day is not evidence, and a few days of low traffic cannot rule out failures in the rest of the distribution. Three outcomes should be distinct. **Advance** promotes. **Hold** freezes at the current stage while a cause is investigated. **Kill** reverts or disables. Leave a band between the thresholds so that noise does not flip decisions, and require enough samples that one bad run does not trigger a kill for an ordinary metric.

Safety incidents are the deliberate exception. One confirmed incident, such as an unauthorized write or a leaked record, can justify an immediate stop, and the criterion should say so in advance.

**Kill criteria** are conditions that stop or revert the rollout without a meeting. A valid criterion is predefined, measurable and wired to an action: for example, a consistency measure on a rolling sample falling below a signed floor flips the kill flag. Invalid criteria include "anyone feels uneasy" and "the weekly meeting decides", because they are negotiated under pressure, and decisions made during an incident tend to rationalize the current course. Write criteria before launch, have the business owner sign them, and wire them to the same switch the runbook describes.

```python
def stage_decision(m, crit):
    """m: metrics for the current stage; crit: signed criteria."""
    if m["safety_incidents"] > 0:
        return "kill"  # one confirmed incident stops the rollout
    if m["runs"] < crit["min_runs"] or m["days"] < crit["min_days"]:
        return "hold"  # too little evidence to kill or advance
    if m["pass_k"] < crit["kill_floor"]:
        return "kill"
    if m["pass_k"] >= crit["advance_floor"] and m["cost_per_success"] <= crit["cost_ceiling"]:
        return "advance"
    return "hold"
```

The floors and ceilings in such code are placeholders, and the ordering encodes the rule above: only a safety incident acts on thin data, while an ordinary metric must first clear the minimum sample and time.

Sample size deserves a concrete anchor. As an illustration, if a canary of 100 independent runs shows zero failures, the usual rule of three puts the 95 percent upper bound on the true failure rate near 3 percent (3 divided by 100), so a clean small canary cannot demonstrate a failure rate below that. Demonstrating a rate near 1 percent needs on the order of 300 clean runs. Runs on the same document, user or day are correlated, so the effective sample is smaller than the raw count, which is another reason to cover distinct request types and traffic cycles rather than only counting runs. A real team derives the floors and ceilings from its own baseline, the variance observed in shadow mode and the cost of an error.

### The people side of rollout

Rollout is also a change in how people work. Users who must review agent output tend to drift toward approving whatever is shown, a failure sometimes called rubber-stamping, especially when the agent is usually right. Mitigate it by sampling approvals for audit, by seeding known-bad cases to measure whether reviewers catch them, and by making the approval screen show what the action will do rather than a summary the agent wrote (see Chapter 17).

**Takeaway.** Grow exposure through shadow, canary and general availability with minimum samples and times, separate advance, hold and kill, write kill criteria before launch, and guard against reviewers who stop looking.

## Measuring value honestly

An agent is worth running only if it improves an outcome at an acceptable cost, and both halves of that claim are easy to overstate.

### Baselines and counterfactuals

Value is a difference, so it needs a reference. Record the pre-launch baseline for handling time, quality, error rate and cost, ideally measured the same way the agent will be measured. The strongest evidence comes from a comparison in which similar work is randomly assigned to the agent-assisted and the existing process for a period. Where that is impractical, shadow-mode comparisons and before-and-after comparisons are weaker but usable, provided the team states their limits: seasonality, changes in task mix and the novelty of a new tool all move the numbers independently of the agent.

Count the whole system, including the human review and escalation work the agent creates, because time saved on drafting is not value if review takes as long as writing.

### Cost per successful task

Cost per request is a misleading denominator. Failed and abandoned runs consume tokens and tool calls without producing value, so the number that corresponds to business value is **cost per successful task**: total spend, including retries, evaluation overhead and human review, divided by the count of tasks that met the success definition. Report it with latency percentiles (median and a high percentile per task), the share of runs that hit a cap, and the cost of the human steps (see Chapter 18). If the figure is over budget, the levers are smaller models for routine steps, caching, shorter contexts and fewer turns, each verified against the evaluation suite so savings do not buy regressions.

### A compact scorecard

Choose a small set of metrics across four angles and assign each a baseline, an alert threshold and an owner. Add a human signal, because automatic graders miss what users notice.

| Angle | Example metric | Baseline source | Alert action |
|---|---|---|---|
| Outcome | Task success against the preset definition | Pre-launch human process and evaluation set | Hold promotion, review slice |
| Reliability | Consistency of repeated trials on a rolling sample | Shadow-mode measurement | Page owner, consider kill |
| Safety | Incidents, blocked actions, approval overrides | Threat model assumptions | Immediate stop on confirmed incident |
| Economics | Cost per successful task and latency percentiles | Budget set at project start | Apply cost levers, re-run evaluation |
| Human signal | Escalation rate, user corrections | Support and review logs | Add cases to dataset |

Metrics that cannot trigger an action are decoration. For each row, someone should be able to say what will happen if the number moves.

**Takeaway.** Measure value against a recorded baseline using a comparison design whose limits are stated, count the human work the agent creates, and use cost per successful task rather than cost per request.

## Operating after launch

Launch is the point at which evidence begins to expire, because models, data, users and the world keep changing.

### Every change is a release

Treat a change to a prompt, tool definition, model version, retrieval source or configuration as a release: run the evaluation suite, compare with the baseline, stage the change and keep the previous version ready to restore. Version the prompt, tools, model name and configuration together so that a rollback restores a consistent set. The provider changing the model behind a name is the same kind of event as a code change, and a team that adopts it without evaluation has deployed untested software. Practice rollback as an event rather than a document: deploy a deliberately bad version to staging, revert and time it. A rollback that depends on someone remembering a command is not ready.

### Continuous evaluation and drift

Scheduled evaluations sample real traces on a cadence, remove personal data, grade them against the rubric and alert on a meaningful drop (see Chapter 14). A weekly regrade catches slow degradation that unit tests never will, caused by shifting inputs, changed upstream data or a quietly updated model. Every production failure becomes a new evaluation case; this is how the dataset stays representative as traffic changes. Review a sample of transcripts regularly, because dashboards report what was instrumented, not what is new.

Drift has several sources: input drift, tool drift, model drift and knowledge drift. Each needs its own detector, such as traffic clustering, contract checks, fixed-probe regression runs and corpus freshness metrics.

### Incidents, retrospectives and retirement

Handle agent incidents like other production incidents, with a few additions. Preserve the full trajectory of the affected runs before anything is cleaned up, because the explanation usually lives in an intermediate step. Establish blast radius from the audit trail: which actions, on which records, for which users. Revert first and diagnose second where a kill criterion has tripped. Then hold a blameless retrospective whose output is a change: a new evaluation case, a code-level control, a tightened approval tier or a revised kill criterion. A review that changes nothing is a ritual.

```mermaid
flowchart LR
    A[Change proposed] --> B[Run eval suite]
    B --> C{Better or equal to baseline}
    C -->|no| D[Reject or revise]
    C -->|yes| E[Stage and shadow]
    E --> F[Promote with rollback ready]
    F --> G[Continuous sampling]
    G -->|failure found| H[New eval case]
    H --> B
```

**Takeaway.** Version prompt, tools and model together, run every change through the evaluation gate, sample production continuously, turn each incident into a permanent test, and schedule the question of whether the agent should keep its autonomy.

## Defending the launch decision

A launch review is an argument supported by evidence, not a product demonstration.

### The shape of the argument

The review tests whether the team understands its system well enough to be trusted with it. Frame it as one argument with four claims: for this problem, this autonomy level and design are justified; the evidence shows they work; these are the things that can go wrong; this is how the team will find out and respond. Each slide or section should support one claim, and material that does not belongs in an appendix.

Budget the time. Open with the problem and the decision to use an agent rather than a workflow. Give the largest block to architecture and trade-offs, naming two or three choices where alternatives were weighed, such as the pattern, tool surface, model routing or memory design. Present evidence with denominators: trial counts, set sizes and how the set was built. Show a failed run on purpose, explain the control that now covers it and name the metric that would stop the launch. Lead with results and place caveats beside them; a statement that pass^5 on the held-out set is a stated number, that the weakest slice is a named category, and that the mitigation is an approval on a specific action demonstrates control in a way that "it mostly works" does not.

### Answering under questioning

Prepare a one-line answer and one-line piece of evidence for the predictable questions: why not a simpler pattern, how the evaluation set represents real traffic, what an attacker would try first, what happens during a provider outage, what the cost is at ten times the volume. Three moves help. **Concede and bound**: when a reviewer finds a real weakness, agree, state the blast radius and name the control or plan. **Defer with a date**: if the answer is unknown, say what would be measured and by when. **Reframe to the decision**: restate the alternatives weighed and the criterion that decided, such as reversibility or verifiability.

**Takeaway.** Present the launch as four evidenced claims, show a failure and its control, and answer hard questions by conceding and bounding rather than defending what the data cannot support.

## Design decisions and trade-offs

| Decision | Options | Choose when | Cost or risk |
|---|---|---|---|
| Agent versus workflow | Fixed workflow with model steps, or agent with free control flow | Path varies by input in ways that cannot be enumerated | Agents cost more, vary run to run and are harder to certify |
| Team structure | Central platform plus product teams, or fully embedded teams | Several agents share tracing, budgets and approvals | Platform can mandate a framework too early; embedded teams diverge on audit |
| Evaluation ownership | Separate evaluation owner, or the builder owns the gate | Any launch with real side effects | Separate role adds coordination; builder-owned gates erode under deadlines |
| Rollout path | Shadow then canary then general availability, or direct launch | Actions are consequential or traffic is unlike the test set | Shadow doubles work and review burden; skipping it hides distribution mismatch |
| Kill criteria | Automatic and predefined, or decided in a meeting | Safety or spend can escalate faster than a meeting convenes | Automatic triggers can fire on noise; tune bands and sample sizes |
| Value measurement | Randomized comparison, shadow comparison, or before and after | Volume allows a controlled split | Randomization is slower to arrange; before and after confounds with seasonality |
| Model upgrade policy | Pin and evaluate each change, or follow the provider default | Behavior affects consequential actions | Pinning adds evaluation work and delays improvements; floating risks silent regressions |

The hardest call is usually the promotion decision made on thin data under schedule pressure. The temptation is to advance because the first week looked fine, to lower a floor because results landed just under it, or to waive a blocker because the demo is next week. The defense is structural rather than moral: thresholds written and signed before measurement, minimum sample sizes and times that make a quiet week insufficient, waivers that need a named approver and an expiry, and an evaluation owner who is not the person with the deadline. When a team finds itself arguing about whether a threshold is reasonable after seeing the result, the argument is itself the signal to hold.

## Failure modes

### Failure: Demo-driven launch

**Symptom.** The agent performs well in the presentation, then produces duplicate writes or wrong actions within days of launch, and no one can say what a task costs.

**Cause.** The launch decision rested on a handful of rehearsed cases rather than a frozen evaluation set, repeated trials, fault injection or a cost measurement on realistic traffic.

**Fix.** Require the hardening evidence as blocking items: held-out evaluation with consistency metrics, red-team and chaos reports, cost and latency on a traffic sample, and a performed rollback.

**Detect it with.** A pre-launch audit that asks for the artifact behind each checklist item; any item that is answered from memory is failing.

### Failure: Kill criteria written during the incident

**Symptom.** An incident begins, and the team spends hours debating whether the situation is bad enough to stop the agent while it continues to act.

**Cause.** No predefined, signed thresholds existed, and no one had authority to pause without consensus.

**Fix.** Write kill, hold and advance criteria before launch, sign them with the business owner and wire them to a switch that the on-call operator can use unilaterally.

**Detect it with.** A drill that triggers the kill switch during a staging run and times the interval from the trigger condition to actual cessation of actions.

### Failure: Promotion on thin data

**Symptom.** The agent advances from shadow to canary after a few quiet days, then fails on a category of request that only appears at month end.

**Cause.** Promotion criteria lacked minimum sample sizes and minimum time at stage, so a small, unrepresentative sample was read as proof.

**Fix.** Define minimum run counts and elapsed time per stage, cover known cycles in the traffic, and hold when evidence is insufficient.

**Detect it with.** A promotion review that records the sample size, the date range and the coverage of request types against the traffic profile.

### Failure: No owner after launch

**Symptom.** Quality slowly degrades after a provider model update or a changed upstream API, and nobody notices for weeks because nobody is responsible for the system.

**Cause.** The builders moved on, no on-call rotation or continuous evaluation existed, and no sponsor was accountable for residual risk.

**Fix.** Name an owner, an on-call rotation and a sponsor before launch, schedule continuous evaluation and set a review date for the agent's autonomy.

**Detect it with.** A scheduled regrade of sampled production traces with an alert on a drop, plus a periodic audit that every live agent has a named owner and a tested runbook.

### Failure: Rubber-stamp approvals

**Symptom.** Reviewers approve nearly every agent action, and a harmful action passes review because the approval step had become a reflex.

**Cause.** The agent is usually right, the approval screen shows the agent's own summary instead of the concrete effect, and nobody audits reviewers.

**Fix.** Show the actual effect of the action, sample approvals for audit, seed known-bad cases to measure catch rate and rotate reviewers.

**Detect it with.** Seeded-error catch rate and the distribution of time spent per approval; a catch rate near zero or approval times near the minimum indicates a stamp.

### Failure: Savings that do not exist

**Symptom.** A report claims large time savings, yet total team workload and cost have not fallen.

**Cause.** The measurement counted agent drafting time saved but omitted review, correction and escalation work, used a non-comparable baseline, or ignored evaluation and monitoring costs.

**Fix.** Measure the whole process against a recorded baseline using a comparison design whose limits are stated, and report cost per successful task including human steps.

**Detect it with.** A finance or operations reviewer reconciling the claimed savings with actual headcount-hours and spend, independent of the team that built the agent.

## Pre-flight checklist

- [ ] Is there a written value hypothesis naming the metric, the pre-launch baseline and a ceiling on cost per successful task?
- [ ] Was the autonomy level chosen deliberately, with a documented reason that a fixed workflow was insufficient?
- [ ] Do named people hold the roles of product owner, agent engineer, evaluation owner, security reviewer and on-call operator?
- [ ] Does the evaluation owner have authority to block a release, and is that person independent of the prompt author?
- [ ] Does every blocking checklist item have an owner, a measurable threshold, an evidence artifact and a date within its allowed age?
- [ ] Were thresholds written and signed before the final evaluation run, with a held-out set no one tuned against?
- [ ] Have red-team and chaos reports been completed, with no open high-severity finding and each fix covered by a regression case?
- [ ] Has a rollback been performed on a deliberately bad version, with the elapsed time recorded?
- [ ] Are promotion, hold and kill criteria written, signed by the business owner and wired to a switch the on-call operator can use alone?
- [ ] Are minimum sample sizes and minimum times defined for each rollout stage?
- [ ] Is there a scheduled continuous evaluation on sampled production traces, with an alert and an owner for the alert?
- [ ] Is there a review date to decide whether the agent still earns its autonomy level?

## Worked example

A regional insurer wanted an agent to triage inbound claim documents and propose a routing decision and a draft information request to the claimant. The product owner, a claims operations lead, wrote the value hypothesis: reduce time from receipt to first routing decision against the current manual queue, with no increase in misrouted claims, at a cost per successfully routed claim below a ceiling set with finance. The baseline came from three months of queue data, including a measured misroute rate from audit samples.

The first design allowed the agent to route claims and send the information request itself. The evaluation owner, a quality analyst separate from the agent engineers, objected on two grounds. Sending messages to claimants was an outbound action with limited reversibility, and the evaluation set of 150 cases (an illustrative size) built from historical claims contained almost no foreign-language documents or scanned handwritten forms, which the intake mix includes. The team lowered autonomy: the agent would route and draft, and a handler would approve the message. It also extended the dataset using sampled intake, and sliced results by document type.

The hardening period followed the pipeline in this chapter. Features were frozen after day one. The consistency measure on the held-out set was clearly lower than the average pass rate, and the slice analysis located the gap in scanned forms, where the text extraction tool sometimes returned empty output and the agent proceeded on thin evidence. The fix was a code-level rule: an empty or low-confidence extraction forces escalation, with a regression case for it. The red-team pass found that a claimant-supplied document containing instructions could alter the draft message; because the agent read untrusted documents and could draft outbound text, the team removed the draft's ability to include any URL or contact detail not taken from the policy record, enforced in code. The chaos pass exposed a double-write: a timeout after the routing write succeeded led to a retried write and a duplicate task in the handler queue. Adding an idempotency key per claim and routing action closed it.

Shadow mode ran across a month-end spike. It revealed more multi-claim bundles than the dataset held and a cost per successful claim above the ceiling because the agent re-read long attachments. Prefix reuse and a smaller first-pass model fixed cost, each change verified against the evaluation suite. The canary used one regional office with approval on every message and kill criteria on consistency, audited misroutes and any confirmed disclosure of another claimant's data.

Three weeks after general availability, a provider model update changed how the agent formatted a field, and the weekly regrade flagged a drop in one slice before any complaint arrived. The team ran the evaluation against the pinned previous version and the new one, held the update and recorded the failure as a new case. The review date six months on showed that two of the three routing categories followed a stable rule set, so the team replaced the agent there with a deterministic workflow, counting the reduced autonomy as a success of the review process.

## The human mirror

The human counterpart is **transfer of learning**, the extent to which skill or knowledge gained in one context carries over to a different one. Research in learning science treats transfer as the real test of learning: performance on familiar practice problems says little about performance in a new setting, and transfer is often weaker than learners expect. A staged rollout is the same question asked of an agent. The evaluation set is the practice context, and shadow, canary and general availability are progressively different contexts in which the capability must carry over. A designer should take two things from this: never infer transfer from performance on the practice set, and test the unfamiliar context deliberately, using held-out cases and live-traffic shadowing, before granting responsibility. The same literature on spaced practice and interleaving suggests that repeated checks spread over time and mixed across task types expose decay that a single block of testing hides, which is the argument for continuous evaluation.

**Where the analogy stops.** An agent does not learn from deployment unless the team changes its prompts, tools or weights, so "transfer" here describes a measured property of fixed behavior in new conditions, not an ongoing adaptation, and the human evidence on transfer is a heuristic for where to look, not a quantitative model of agent failure.

## What is settled and what is not

**Settled**

- Autonomy should be the minimum that meets the need, and a workflow beats an agent when the path can be enumerated.
- Launch decisions need evidence that exists as artifacts, with thresholds written before measurement.
- Exposure should grow in stages with predefined promotion and kill criteria, and a tested rollback is a launch blocker.
- Every change to a prompt, tool, model or retrieval source is a release that needs evaluation.
- Production failures should become permanent evaluation cases, and an owner and on-call rotation must exist before launch.

**Contested or evolving**

- How much of the evaluation function belongs in a central platform versus product teams.
- Whether randomized comparisons are practical for most enterprise agents, or whether shadow and before-and-after designs must suffice.
- How to measure the long-run effect of agent assistance on human skill and review quality, where evidence is thin.
- The right sample sizes and time at each rollout stage; these depend on traffic variance and error cost and have no universal values.

**Version-sensitive**

- Provider model update and deprecation policies determine how often unplanned behavior changes arrive; verify the current policy of each provider in use.
- Features of evaluation and tracing platforms, such as built-in canary tooling or online graders, vary by vendor and change frequently.
- Regulatory and audit expectations for automated decision systems differ by jurisdiction and are changing; confirm current requirements with legal counsel.

## Key terms

- **value hypothesis**: a falsifiable statement of the metric, baseline and cost ceiling by which an agent will be judged.
- **hardening log**: a running record of each finding during pre-launch testing with its severity, fix and covering test.
- **readiness checklist**: a set of launch items each with an owner, measurable threshold, evidence artifact and date.
- **blocking item**: a checklist requirement whose failure prevents launch unless waived by a named approver with an expiry.
- **held-out set**: evaluation cases withheld from tuning so that scores estimate generalization.
- **pass^k**: the share of tasks for which all k independent trials succeed, measuring consistency rather than average success.
- **shadow mode**: running the agent on real inputs without showing or acting on its output so its behavior can be measured safely.
- **canary**: a small, low-risk slice of real traffic given real effects under close monitoring and a fast path back.
- **kill criterion**: a predefined, measurable condition that stops or reverts a rollout without further deliberation.
- **cost per successful task**: total spend including retries and human review divided by tasks meeting the success definition.
- **continuous evaluation**: scheduled grading of sampled production traces to detect drift between releases.
- **rubber-stamping**: the habit of approving whatever an agent proposes without genuine review.

## Echo questions

1. **Why should a launch checklist item have an evidence artifact and a date?** An item without an artifact cannot be verified by anyone but its author, and evidence goes stale when the prompt, model, tools or data change.
2. **What is the difference between hold and kill in a rollout?** Hold freezes exposure at the current stage while a cause is investigated, whereas kill reverts or disables the agent because a predefined criterion such as a safety incident or a consistency drop has tripped.
3. **Why is cost per request a poor measure of value?** Failed and abandoned runs consume spend without producing value, so cost per successful task, including retries and human review, is the figure that matches business outcomes.
4. **Why treat a provider model update as a release?** The behavior of the system can change without any change to its own code, so the update needs the same evaluation, staging and rollback readiness as any other change.
