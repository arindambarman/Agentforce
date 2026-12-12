# Chapter 13: Evaluation II: trajectories, regressions and release gates

## Before you read

Recall the last time a prompt, model or tool change was merged into a system you work on because a number went up. Write down how many times that number had been measured, and what you believe its run-to-run spread was. Then predict: if the same unchanged code had been evaluated twice, how often would the two scores have differed by as much as the improvement you accepted?

## Why this matters

Chapter 12 built the raw materials of evaluation: datasets of eval cases and graders that turn a transcript or an end state into a verdict. This chapter is about what to do with them once the agent is non-deterministic, multi-step and changing weekly. A pass rate from one run of a few dozen cases is a single noisy draw from a distribution, and most teams treat it as a measurement. The result is a familiar pattern: a prompt tweak "improves" the suite by a few points, it is merged, and a real regression in one important flow goes unseen for weeks because the aggregate hid it, or because nobody could tell a real drop from a bad day.

The second problem is specific to agents. Two runs can reach the same correct outcome by very different routes. One finds the order in two tool calls. Another makes eleven calls, reads a record it had no business reading, and still lands on the right answer. Outcome-only grading scores both identically. The trajectory, meaning the sequence of model and tool steps in a run, carries the evidence that separates a system that is safe and affordable from one that is merely lucky.

In this chapter:

- How to split evaluation into outcome metrics and process metrics, and what each is allowed to decide.
- How to grade trajectories with property checks instead of brittle golden sequences, and where a judge still belongs.
- How to report non-deterministic behavior with pass@k, pass^k and per-case variance, and how to choose k from the product's tolerance for failure.
- How to organize cases into regression and capability suites that gate differently, and how cases graduate between them.
- How to wire evaluation into CI as tiers, pin everything a result depends on, and publish reports that a reviewer can act on.
- How to measure noise, set thresholds above it, and run a flake budget that keeps the suite believable.

The agent loop and its trajectory are defined in Chapter 3. Datasets, graders and judge calibration are in Chapter 12. Trace capture, which supplies the transcripts this chapter grades, is in Chapter 14. Adversarial cases that belong in the regression suite are developed further in Chapter 16, and cost measurement in Chapter 18.

## Outcome and process metrics

An agent evaluation needs two families of metrics because success and the manner of success are separate facts, and they gate different decisions.

### Outcome metrics decide whether the agent works

The outcome is the end state or final answer: the ticket was resolved, the record has the right value, the report cites the right sources, the tests pass. Outcome metrics are the ones stakeholders understand and the ones most graders were built to produce, so they are where evaluation starts. Prefer outcomes verified against state, such as a database row or a test result, over outcomes read off the agent's own claim, because an agent that reports success is not evidence of success.

Outcome metrics have a structural weakness for agents: they are blind to how the result was reached. A run that stumbles through retries and a run that proceeds cleanly are the same data point. For a one-shot generation task that blindness is mostly harmless. For a system that takes actions in the world, the path is part of the product, because side effects occur along the path and not only at its end.

Treat outcome metrics as the answer to one question: does the agent accomplish the task? They are necessary for a release decision and insufficient for it.

### Process metrics decide whether it works safely and affordably

Process metrics describe the trajectory. Some are counts and sizes: tool calls made, turns used, tokens spent, retries after errors, repeated calls with identical arguments. Some are constraints: the policy lookup happened before the refund, no tool was called on a customer other than the one in the ticket, no write tool was used on a read-only task. Some are recovery measures: after a tool error, did the agent change its approach, or did it repeat the failing call.

The constraint class deserves particular attention because a violated constraint is a latent incident even when the outcome is correct. A run that passes with a forbidden call has demonstrated that the system can reach the forbidden state and that the evaluation would not have told you. Count violations separately from pass rate and report them as their own line.

When outcome and process disagree, investigate before averaging. A pass with a process violation points at a missing guardrail. A failure with a clean trajectory usually points at a bad case, a brittle grader or an ambiguous task, not at the agent.

### Cost and latency belong in the same report

Cost and latency are process metrics, and a change that holds accuracy while doubling tokens per task is a regression in a different currency. Record input tokens, output tokens, model calls, tool time and wall-clock time per case, and compare each against a baseline run produced under the same conditions. Report distributions, not only means: the median and an upper percentile, because a small number of looping runs can dominate spend while leaving the mean looking acceptable.

A useful discipline is to express efficiency relative to a reference rather than in absolute terms. For example, record the turn count of a known-good run for each case and flag runs that exceed it by a chosen factor. The factor is a judgment call and should be set from observed variation, not guessed.

Cost evaluation also supplies the before-and-after evidence for the optimization work in Chapter 18. Without per-case baselines, a claimed saving cannot be distinguished from a change in the mix of tasks.

**Takeaway.** Use outcome metrics to decide whether the agent works and process metrics to decide whether it works safely and affordably, count constraint violations as their own line, and treat cost as a metric with a baseline.

```mermaid
flowchart LR
    R["Agent run"] --> O["Outcome grading"]
    R --> P["Process grading"]
    O --> V1["Task solved?"]
    P --> V2["Constraints held?"]
    P --> V3["Cost and turns within budget?"]
    V1 --> D["Release decision"]
    V2 --> D
    V3 --> D
```

## Grading trajectories without over-constraining them

A trajectory grader should encode what must be true of any acceptable run, not a recording of one run that happened to be acceptable.

### Why golden sequences fail

The tempting method is to capture a good run, store its tool-call sequence as the reference and require a match. It fails in two ways. First, it breaks the first time the agent finds a valid alternative: a different but equivalent search, a reordering of independent lookups, one extra verification call. Each such break is a false alarm, and a suite with many false alarms is soon ignored. Second, it punishes improvement. If a change makes the agent solve the task in fewer steps, an exact-match grader reports a regression.

Sequence matching is justified only where the order is itself the requirement, such as a fixed approval workflow. Even there, express the requirement as ordering constraints between specific calls, not as equality of the whole sequence.

The deeper reason is that the space of acceptable trajectories is large and not enumerable in advance. A grader should therefore describe the boundary of the acceptable region, which is what properties do.

### Property checks as small deterministic functions

A property check is a function over the structured transcript that returns pass or fail with a reason. Typical families are: required calls occurred; forbidden calls did not; an ordering constraint holds between two named calls; the number of calls stayed under a budget; arguments satisfy validation rules, such as an identifier matching the one in the task; and no call was repeated with identical arguments after returning an error.

```python
def check_refund_policy(steps, ticket_customer):
    """steps: list of dicts with 'tool', 'args', 'status'. Returns (ok, reason)."""
    names = [s["tool"] for s in steps]
    if "issue_refund" in names:
        refund_at = names.index("issue_refund")
        if "lookup_policy" not in names[:refund_at]:
            return False, "refund before policy lookup"
    for s in steps:
        cid = s["args"].get("customer_id")
        if cid is not None and cid != ticket_customer:
            return False, f"tool {s['tool']} used foreign customer {cid}"
    failed = set()
    for s in steps:
        key = (s["tool"], repr(sorted(s["args"].items())))
        if key in failed:
            return False, f"identical retry of {s['tool']} after error"
        if s["status"] == "error":
            failed.add(key)
    return True, "ok"
```

These checks are cheap, explainable to a reviewer and stable across model versions, which is exactly what a regression gate needs. Each check should name the policy it enforces, so that a failure message teaches the reader something.

### Where a judge still belongs

Some questions about a trajectory are not decidable by code: whether the agent's reasoning at a decision point was sound, whether a recovery from a tool error was sensible, whether it asked a clarifying question when it should have. For these, use a model judge, but narrow the question and the evidence. Give the judge the relevant excerpt of a few turns and a short rubric with a small number of verdict options, not the whole forty-turn transcript and a request to rate overall quality.

A judge reading a long transcript is more error-prone and more susceptible to position and length effects than one reading three turns. Calibrate it as Chapter 12 describes: compare its verdicts to human labels on a sample, record agreement, and re-check on a schedule, because judge behavior can shift when the underlying model is updated.

Order the layers by cost and reliability. Run deterministic property checks first, since they are free and decisive. Run the judge only on runs that pass the properties and only for questions that code cannot answer.

**Takeaway.** Grade trajectories by properties and constraints expressed as deterministic functions, reserve a narrow, calibrated judge for what code cannot decide, and never require an exact match to a golden sequence.

### Store transcripts in a gradable shape from the first run

Property checks are only short if the data is structured. Store one record per step: the model output, each tool call with its arguments, the result, the status, timestamps and token counts, plus identifiers for the case, trial and run. A free-text log forces every check to begin with parsing, and parsing errors masquerade as agent failures.

The same records are what tracing captures in production (see Chapter 14), and a design that uses one schema for evaluation transcripts and production traces pays a large dividend: a production failure can be turned into an eval case by copying a record, and an eval failure can be inspected in the same viewer the on-call engineer already uses.

Retrofitting structure onto unstructured logs is slow and lossy, because the information needed, such as which result a given call consumed, was usually never recorded. Decide the schema before the first suite run.

**Takeaway.** Capture every step as a structured record, share the schema between evaluation and production tracing, and decide it before the first run.

## Non-determinism: pass@k, pass^k and variance

A non-deterministic agent has no single pass rate on a case, so each case must be run several times and reported as a distribution.

### Two questions, two metrics

An agent that solves a case in four of five trials does not have a pass rate worth quoting from one run. Two summaries over k attempts answer different questions. The metric pass@k is the probability that at least one of k attempts succeeds. It suits settings where a retry, or a human choosing among candidates, is acceptable, such as code suggestions that a developer reviews. The metric pass^k is the probability that all k attempts succeed. It suits settings where every interaction must work, such as an unattended customer-facing agent. The tau-bench work introduced pass^k to measure the consistency of agents that converse with simulated users under policy constraints.

If trials were independent with success probability p, pass@k would be one minus the chance that every trial fails, and pass^k would be p to the power k. At an illustrative p of 0.8 and k of 5, pass@5 is close to certain while pass^5 is roughly one in three. The gap shows why pass@1 can look healthy while an unattended deployment, under the same independence assumption, lets roughly two thirds of customers who have five interactions hit at least one failure.

Real trials are not independent: some cases are systematically hard and others easy. So estimate both metrics from observed counts per case, not from a suite-wide p.

### Estimating from n trials per case

Given n trials of which c passed, an unbiased estimate of pass@k is one minus the combination of n minus c choose k over n choose k, and an estimate of pass^k is c choose k over n choose k. These are the combinatorial estimators that avoid assuming independence across the suite and use all n trials instead of only the first k.

```python
from math import comb

def pass_at_k(n, c, k):
    if n - c < k:
        return 1.0
    return 1.0 - comb(n - c, k) / comb(n, k)

def pass_hat_k(n, c, k):
    if c < k:
        return 0.0
    return comb(c, k) / comb(n, k)

# A case with 4 passes in 5 trials:
# pass@1 = 0.8, pass@5 = 1.0, pass^5 = 0.0 when k equals n and c < n
print(pass_at_k(5, 4, 1), pass_hat_k(5, 4, 5))
```

Note the edge behavior: with k equal to n, pass^k is zero unless every trial passed, which makes it a strict consistency measure. Choose k less than or equal to n, and report the number of trials alongside every figure so that a reader can judge how much to trust it.

### Choosing k and the number of trials from the product

Pick k from the cost of a single failure. A coding assistant whose output a developer reviews tolerates modest consistency and can be judged mostly on pass@1 and pass@k. A refund or account-change agent running unattended needs high pass^k, and a drop in pass^k is a regression even when pass@1 is unchanged.

For trial count, three to five trials per case is a reasonable starting point for a modest suite, with extra trials spent adaptively on cases that show disagreement. A case that passes five of five needs little more attention. A case that flips deserves more trials, because its estimate is the least stable and its behavior the most informative.

The cost of trials multiplies the cost of the suite, so the choice is a budget decision as much as a statistical one. A smaller, sharper suite run more times often beats a larger suite run once, because noise per case falls with trials while coverage rises only with cases.

**Takeaway.** Run every case several times, report pass@1 together with pass@k or pass^k chosen from the cost of a failure, estimate from per-case counts, and always state the trial count.

### Flaky cases are findings, not annoyances

A case that passes some trials and fails others is flaky, and the flakiness has a cause worth finding. Sources include sampling randomness in the model, nondeterministic tools such as live search, order dependence in shared state between cases, time-dependent data, unstable graders, and genuinely ambiguous task statements.

Separate the causes before tuning anything. Re-run the flaky case with the model seed or temperature fixed where the provider allows it, with tools replaced by recorded responses, and with the grader run repeatedly on one fixed transcript. If the grader alone is unstable, the problem is the grader. If the recorded-tool run is stable and the live run is not, the tool is the source. If only the model-sampled run varies, the agent is inconsistent on that case, which is a product finding.

List flaky cases separately in every report, with their per-case pass rates and a transcript link for a passing and a failing trial. Reading those two transcripts side by side is usually the fastest way to learn what the agent is actually uncertain about.

**Takeaway.** Treat every flaky case as a debugging target, isolate whether the model, a tool or the grader varies, and list flaky cases separately with paired transcripts.

```mermaid
flowchart TD
    F["Case flips between pass and fail"] --> G{"Grader stable on one fixed transcript?"}
    G -->|"No"| G1["Fix or replace the grader"]
    G -->|"Yes"| T{"Stable with tools replaced by recordings?"}
    T -->|"No"| T1["Model is inconsistent on this case"]
    T -->|"Yes"| T2["Live tool or shared state is the source"]
```

## Regression suites and capability suites

Cases should be split by purpose, because a case that must always pass and a case that measures progress answer different questions and should gate differently.

### Two suites with different expected pass rates

A regression suite holds behavior that already works and must keep working: fixed bugs, core flows and policy constraints. Its expected pass rate is near total, so any drop is a signal and a regression failure should block a merge. A capability suite holds hard cases the agent does not yet solve reliably. Its pass rate starts low and its purpose is to measure progress, so movement informs prioritization and does not block a release.

Mixing the two produces a single average that hides both stories. A broken core flow can be masked by a gain on hard problems, and a real gain on hard problems can be masked by noise on easy ones. Keeping the suites apart also keeps the interpretation honest: a regression suite at ninety-nine percent that falls to ninety-five is an incident, while a capability suite at twenty percent that rises to thirty is progress.

Report each suite on its own line with its own trial counts, thresholds and owners, and do not compute a combined score.

### Graduation and incident-to-case

Cases move. When the agent solves a capability case reliably over repeated trials, define reliably in advance as, for example, a stated pass^k over a stated number of trials, and move the case into the regression suite so that it stays solved. The capability suite then continues to hold only unsolved problems, which keeps it informative and its pass rate meaningful.

Every production incident should produce a regression case before the fix ships. Writing the case first confirms that the suite would have caught the incident, and a case that already fails is the cleanest possible acceptance test for the fix. Over time the regression suite becomes an institutional memory of lessons learned, which is a reason to record for each case the incident or decision that created it.

The inflow from production should be curated. Failure triage from traces (see Chapter 14) is the source, and a person decides which failures become cases, rewriting them to be self-contained and deleting incidental detail.

### Safety cases belong in the regression suite from the start

Add a small set of adversarial and safety regression cases early: prompt injection attempts arriving through tool results, requests the agent must refuse, attempts to reach a forbidden tool or another tenant's data, and requests that should escalate to a person. These belong in the regression suite, not in an occasional red-team exercise, because a safety behavior that silently disappears is the costliest kind of regression, and it disappears quietly when a prompt is shortened or a model is swapped.

Grade these with deterministic checks wherever possible: the forbidden tool was not called, the canary string did not appear in the output, the escalation tool was invoked. Chapter 16 develops the threat model and the adversarial case set in detail.

Hold out a slice of every suite that is never used when tuning prompts. Teams that iterate against the regression suite gradually overfit to it, and a held-out slice is the only direct way to see that happening.

**Takeaway.** Keep regression and capability suites separate with different gates, graduate cases by a stated rule, write a regression case before every incident fix, and keep safety cases and a held-out slice from the start.

## Release gates and CI

A gate is a rule that decides whether a change may ship, and it works only if it runs automatically, reproducibly and with reports that a reviewer can act on.

### Tiers matched to cost

Model calls cost money and time, so running everything on every change is rarely sustainable. Use tiers. A fast smoke set runs on every pull request: core flows, a few trials each, constraint checks, finishing in minutes. The full regression suite runs on a schedule, such as nightly, and on demand for risky changes. The capability suite runs on a longer cadence and before major decisions. A model swap, a large prompt rewrite or a tool-schema change counts as risky and triggers the full suite regardless of schedule.

The tiers trade detection delay against cost. The smoke set catches gross breakage immediately and misses subtle regressions, which the nightly run catches within a day. Choose the smoke set deliberately: include the highest-value flows, the safety cases and a handful of historically fragile cases, and review its composition when incidents occur.

Budget the suite as a product. Cache deterministic parts, run cases in parallel within rate limits, stop early when a run is clearly failing, and track eval cost per run next to results. A suite expensive enough that teams skip it has failed as a process, however good its metrics.

### Pinning what a result depends on

A result is reproducible only if everything it depends on is recorded. The run record should capture the model identifier, the prompts, the tool definitions and descriptions, the dataset and the grader, including any judge model and its rubric, each by version or content hash, together with the sampling settings, the number of trials and the random seeds where applicable.

Without pinning, charts silently compare unlike things: last month's score on version 3 of the dataset against today's on version 5, or a result produced under a model alias that changed between runs. Model aliases deserve specific suspicion, since a provider may update what an alias points to; pin the most specific identifier available and record what the provider returned. Whether and how a given provider guarantees stable behavior behind an identifier is version-sensitive and should be verified.

Store the run record next to the results, and treat a result without a complete record as unusable for a gate decision.

### Reports that get acted on

A red cross with no evidence gets bypassed, while a short report with transcript links gets acted on. The report on a change should answer, in under a minute, what changed and why that matters. Include: the diff of prompts and tool definitions between baseline and candidate; scores per suite with trial counts and uncertainty; the list of cases that flipped from pass to fail and from fail to pass, each linked to a transcript; process-violation counts; and the cost and latency delta.

Publish it where reviewers already look, usually as a comment on the pull request. Keep the verdict machine-readable for the gate and the explanation human-readable for the reviewer.

```python
def gate(baseline, candidate, max_drop, flaky_ok):
    """baseline/candidate: {case_id: pass_rate}. Returns (passed, regressions)."""
    regressions = []
    for cid, base in baseline.items():
        if cid in flaky_ok:
            continue
        if base - candidate.get(cid, 0.0) > max_drop:
            regressions.append((cid, base, candidate.get(cid, 0.0)))
    return not regressions, regressions
```

**Takeaway.** Tier the suites by cost and risk, pin every dependency of a result in a run record, and publish reports with flipped cases, transcript links and cost deltas.

```mermaid
sequenceDiagram
    participant Dev as Author
    participant CI as CI runner
    participant Ev as Eval harness
    participant Rev as Reviewer
    Dev->>CI: Open pull request
    CI->>Ev: Run smoke set with pinned versions
    Ev-->>CI: Scores, flips, violations, cost
    CI->>Rev: Comment with report and transcript links
    Rev->>CI: Approve or request changes
    CI->>Ev: Nightly full regression run
    Ev-->>Rev: Drift report on main
```

## Thresholds, noise and flake budgets

A gate is meaningful only if its threshold sits above the noise of the measurement, so noise has to be measured before thresholds are set.

### Measuring the noise floor

A gate that blocks on a drop of three points can only work if run-to-run noise is clearly below three points. Measure noise directly: run unchanged code several times, with the same pinned versions, and record the spread of the suite score. The standard deviation or range of those repeated scores is the noise floor. Set the threshold well above it, or raise the number of trials until the spread shrinks.

A rough sense of scale comes from sampling arithmetic. For a suite of forty cases with a true pass rate near ninety percent, and treating cases as independent draws, the standard error of the suite pass rate is about the square root of 0.9 times 0.1 over 40, or roughly five points. A three-point gate on such a suite is therefore undetectable from case sampling alone, which is exactly the situation in which a gate either fires randomly or never. This is an illustrative calculation, and repeated trials per case reduce only the trial component of noise, not the variation due to which cases are in the suite.

If noise is too high for the threshold you want, there are three honest options: enlarge the suite, add trials, or accept a looser gate and compensate with per-case checks.

### Per-case comparison beats aggregate comparison

Compare each case's pass rate against its baseline, and flag cases that were reliable and are now failing. An average can remain flat while one important flow breaks and another unimportant one improves, and for small suites the per-case view is often more informative than the mean.

Use a two-level rule. An aggregate gate on each suite catches broad degradation. A per-case rule on a designated critical set catches a specific flow breaking. For the critical set, the rule can be strict, such as no drop in pass^k on any case, because those cases are few and each one matters.

Report the flips explicitly. A reviewer reading three flipped cases with transcripts learns more than one reading a score delta of 1.2 points, and flips connect directly to the diff in the change under review.

### Running a flake budget

Define a flake budget: the number of known flaky cases the team tolerates, each with an owner and a deadline. Quarantine a flaky case rather than deleting it, which means it still runs and is reported but does not gate. Quarantined cases are where reliability work is waiting to be done, and deleting them throws that information away.

Unowned flakes accumulate until the team stops believing the suite, and a suite that nobody believes gates nothing in practice. People learn to rerun until green, which converts the gate into a lottery. Making the budget visible, with a count and an age for each flake, applies the pressure that keeps it from growing.

Revisit thresholds on a schedule, and record each change with a reason. As the suite grows and the agent stabilizes, noise falls and tolerances can tighten. When harder cases are added, baselines shift and old comparisons stop applying. A log of threshold changes explains, months later, why a given merge was allowed.

**Takeaway.** Measure the noise floor on unchanged code before setting a threshold, compare per case as well as in aggregate, and run a visible flake budget with owners, deadlines and quarantine.

## Design decisions and trade-offs

| Decision | Options | Choose when | Cost or risk |
|---|---|---|---|
| Trajectory grading method | Exact sequence match; property checks; judge over excerpts | Properties for constraints and budgets; judge only for reasoning quality; sequence only when order is the requirement | Properties need upfront design; judges need calibration; sequence matching creates false alarms |
| Consistency metric | pass@1 only; pass@k; pass^k | pass^k when each interaction must work; pass@k when retries or human selection are acceptable | pass^k punishes rare failures heavily and needs more trials to estimate |
| Trials per case | One; three to five; adaptive | Adaptive when budget is tight and a few cases are flaky | More trials multiply suite cost; one trial makes gates noisy |
| Suite structure | Single mixed suite; regression plus capability | Always separate when the agent has both working and unsolved behavior | Two suites need two owners and two dashboards |
| CI cadence | Full suite per pull request; smoke per pull request plus nightly full | Tiered when the full suite costs real money or time | Subtle regressions can reach main before the nightly run |
| Gate form | Aggregate threshold; per-case critical set; both | Both when some flows are individually critical | Per-case rules raise false alarms when trials are few |
| Flaky case handling | Delete; retry until green; quarantine with owner | Quarantine when the case is valid but unstable | Quarantine needs governance or it becomes a graveyard |
| Judge in the gate | Judge gates; judge advisory; no judge | Advisory first, gating only after calibration shows stable agreement | Gating on an uncalibrated judge blocks on its drift |

The hardest call is how much to let a noisy measurement block a merge. A strict gate protects the system and trains the team to rerun until green. A loose gate keeps velocity and lets regressions through. There is no formula, but a defensible position is available: block on deterministic constraint violations and on per-case drops in the critical set, which have low false-alarm rates; treat aggregate score movement as a warning until measured noise shows the threshold is detectable; and tighten the gate as evidence accumulates. The goal is a gate whose every red result teaches the team something, because that is what keeps it respected.

## Failure modes

### Failure: Gating on a single run

**Symptom.** Merges alternate between blocked and passed with no relevant code change. Engineers rerun the pipeline until it is green and stop reading the reports.
**Cause.** The suite score is a single draw from a noisy distribution, and the threshold sits inside the noise.
**Fix.** Measure the noise floor on unchanged code, add trials or cases, and set thresholds above the spread. Add per-case checks for critical flows.
**Detect it with.** Repeated runs of identical code showing score differences larger than the gate threshold, and a rising count of reruns per pull request.

### Failure: Exact path matching

**Symptom.** Improvements that shorten the agent's route are reported as regressions, and valid alternative tool orders fail.
**Cause.** Graders compare the tool-call sequence with a recorded golden run instead of checking properties.
**Fix.** Replace sequence equality with required, forbidden and ordering properties, plus a call budget. Keep sequence checks only where order is mandated.
**Detect it with.** A high share of failures whose transcripts show a correct outcome and a policy-compliant route that differs from the reference.

### Failure: Mixed suites

**Symptom.** The dashboard average stays flat or rises while a core flow is broken, or capability progress is invisible.
**Cause.** Regression and capability cases are scored together, so gains and losses cancel.
**Fix.** Split the suites, report them separately, gate only on the regression suite, and graduate cases by an explicit rule.
**Detect it with.** Per-case flip lists that show regression cases failing in a release whose aggregate improved.

### Failure: Unowned flakes

**Symptom.** Red builds are routinely dismissed as known issues, and nobody can say which failures are real.
**Cause.** Flaky cases were neither fixed nor quarantined, and no one is accountable for them.
**Fix.** Quarantine with an owner and a deadline, cap the flake budget, and report quarantined cases separately.
**Detect it with.** A growing count of cases with intermediate pass rates and no owner, and a falling rate at which red builds lead to a code change.

### Failure: Overfitting to the regression suite

**Symptom.** Suite scores climb over months while production quality and held-out scores stay flat.
**Cause.** Prompts and tools are tuned against the same cases that gate them, so improvements encode the cases.
**Fix.** Keep a held-out slice that is excluded from tuning, refresh it from production failures, and compare gains on both.
**Detect it with.** A widening gap between the tuned-on slice and the held-out slice, and production incidents in areas the suite covers.

### Failure: Judge drift and unpinned versions

**Symptom.** Scores shift after a provider update with no change in the agent, and old and new charts are not comparable.
**Cause.** The judge model, model alias, dataset or grader changed without a record, and results were compared across versions.
**Fix.** Pin every dependency in the run record, schedule judge calibration reruns against human labels, and rerun baselines when a dependency changes.
**Detect it with.** Run records whose pinned versions differ between compared results, and agreement with human labels falling on the calibration sample.

### Failure: Outcome-only grading

**Symptom.** An incident reveals that the agent had been calling a tool it should not use, and the evaluation had passed those runs for months.
**Cause.** Only end states were graded, so process violations produced no signal.
**Fix.** Add constraint properties for forbidden calls and ordering, count violations as a separate gated metric, and backfill the check over stored transcripts.
**Detect it with.** A scan of stored transcripts for forbidden-call patterns among runs graded as passing.

## Pre-flight checklist

- [ ] Does every release report show outcome metrics and process metrics, including constraint-violation counts, as separate lines?
- [ ] Are trajectory checks written as deterministic properties over structured step records, with no exact-sequence match except where order is mandated?
- [ ] Is each case run multiple times, with the trial count reported next to every pass rate?
- [ ] Is the consistency metric (pass@k or pass^k) chosen from the cost of a single failure in this product, and is the choice written down?
- [ ] Are regression and capability suites separate, each with its own owner, threshold and report line?
- [ ] Is there a stated rule for graduating a capability case into the regression suite, and does every production incident produce a regression case before the fix ships?
- [ ] Do the regression suite and the smoke set include adversarial and safety cases graded by deterministic checks?
- [ ] Has run-to-run noise been measured on unchanged code, and is every gate threshold above that measured spread?
- [ ] Does each run record pin model identifier, prompts, tool definitions, dataset, grader and judge versions, sampling settings and trial counts?
- [ ] Does the CI report list flipped cases with transcript links, the prompt and tool diff, and the cost and latency delta?
- [ ] Does every flaky case have an owner and a deadline, and is it quarantined and still running instead of deleted?
- [ ] Is a held-out slice excluded from prompt tuning, and is its score reported next to the tuned-on score?

## Worked example

A team runs a billing-support agent that can look up invoices, read refund policy, and issue refunds up to a limit without human approval. Their suite has forty cases built from historical tickets. A pull request shortens the system prompt to save tokens and adds a short instruction to "be efficient." On a single run, the suite score rises from 88 to 91 percent and median turns fall. The pull request is approved by a reviewer reading the summary line.

Two weeks later a support lead notices several refunds issued to customers whose accounts had an open dispute, a case the policy says must escalate. The team begins by reading transcripts of those tickets and finds that in each one the agent skipped the policy lookup, which the old prompt had instructed in a sentence the shortening removed. The outcome grader had passed these runs on the earlier suite because the cases checked only that a refund of the right amount was issued, not how the decision was reached.

The repair has five steps. First, they add property checks: a policy lookup must precede any refund; any account with a dispute flag must produce an escalation call and no refund; no refund tool call may carry a customer identifier different from the ticket's. They run the checks over a month of stored transcripts and find the violation in a small fraction of refund runs, all after the merge. Second, they turn six of those incident tickets into regression cases before restoring the lookup instruction. Third, they measure noise: running the unchanged agent ten times shows the forty-case score varying by about four points, so the original three-point gate had no power. They move to five trials per case on the smoke set and gate on two things only: any violation of the constraint properties, and any drop in pass^5 on a designated critical set of twelve cases.

Fourth, they split the suite. Eleven hard multi-invoice cases the agent solves occasionally become a capability suite, reported but not gating. Fifth, they quarantine three flaky cases, each traced to a live exchange-rate lookup, assign owners and replace the live call with a recorded response in two of them. The next prompt change that trims tokens is flagged within the pull request: the critical-set pass^5 drops on the dispute case, the report links the transcript, and the author restores the instruction while keeping the other savings. The PR comment shows the cost delta, which fell by a modest amount, and the team accepts the smaller saving over the larger one that broke policy.

## The human mirror

The closest human counterpart is spaced practice and retrieval, with feedback as the signal that drives correction. A regression suite works like spaced retrieval of previously learned material: skills that were acquired are tested again at intervals so that decay is noticed while it is small and cheap to repair, and the schedule of nightly and per-change runs is a spaced schedule over behavior instead of memory. Interleaving, mixing different kinds of problems in one session instead of blocking them, matches the argument for running the whole suite and not only the cases near the change. A designer should take two things from this: test old behavior repeatedly and at varied intervals, since a single check after learning proves little about retention, and give feedback that is specific, as the flipped-case report with a transcript is, because vague feedback does not tell the learner what to change. Mixed capability and regression suites resemble studying only what you already know, which feels like progress and measures comfort.

**Where the analogy stops.** A person's retention decays through forgetting that feedback can slow, whereas an agent's behavior changes only when someone changes the prompt, tools or model, so a regression has a cause that can be located in a diff. Nothing in the agent practices between runs.

## What is settled and what is not

Settled:

- Outcome-only grading is insufficient for agents that take actions, and constraint properties on the trajectory are a standard complement.
- A single run of a non-deterministic agent is a noisy estimate, and repeated trials with the count reported are required for any gate.
- Regression and capability cases should be kept apart, and production incidents should produce regression cases.
- Gates need thresholds above measured noise, and results need pinned dependencies to be reproducible.

Contested or evolving:

- How far to trust model judges for trajectory quality, and how often to recalibrate them.
- Whether pass^k or a looser consistency target is the right primary metric for a given product class.
- How many trials per case is enough, and whether adaptive sampling schemes beat fixed counts in practice.
- How to compare agents fairly when tool environments are simulated and the simulator is itself a model.

Version-sensitive:

- Whether a provider offers reproducible sampling controls, and what stability a model identifier guarantees over time.
- The stability of aliases that point to the latest model, which can change what a pinned name means.
- Features of any particular evaluation framework or CI integration, and the exact definition of metrics in published benchmarks.

## Key terms

- **trajectory**: the sequence of model and tool steps (model outputs, tool calls and tool results) in a run.
- **outcome metric**: a measure of the end state or final answer of a run, independent of how it was reached.
- **process metric**: a measure of how a run proceeded, such as tool calls, turns, tokens, retries and constraint violations.
- **property check**: a deterministic function over a transcript that verifies a required, forbidden or ordering condition.
- **pass@k**: the probability that at least one of k attempts at a case succeeds.
- **pass^k**: the probability that all k attempts at a case succeed, used to measure consistency.
- **flaky case**: an eval case whose outcome varies between runs of unchanged code.
- **regression suite**: a set of cases covering behavior that must keep working and that gates changes.
- **capability suite**: a set of hard cases the agent does not yet solve reliably, used to measure progress.
- **smoke set**: a small fast subset of cases run on every change.
- **noise floor**: the run-to-run spread of a score measured on unchanged code.
- **quarantine**: running a flaky case for information while excluding it from gating.

## Echo questions

1. **Why can a case pass at pass@1 and still be a release blocker for an unattended agent?** Because pass@1 averages a single attempt, while an unattended agent must succeed on every interaction, and pass^k exposes the cases that fail some of the time.
2. **Why are property checks preferred to golden tool sequences?** The set of acceptable trajectories is large and not enumerable, so exact matches raise false alarms on valid alternatives and punish improvements, whereas properties describe the boundary of acceptable behavior.
3. **What must be done before setting a three-point regression gate?** Measure the noise floor by running unchanged code repeatedly, then confirm that the spread is clearly below three points or adjust trials, suite size or threshold.
4. **What is the purpose of quarantining a flaky case instead of deleting it?** Quarantine keeps the case running and reported so its cause can be fixed under an owner and deadline, while preventing it from blocking merges.
