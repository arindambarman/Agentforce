# Chapter 12: Evaluation I: datasets and graders

## Before you read

Recall the last time you changed an agent's prompt, tool description or model and decided the change was an improvement. Before reading on, write down what evidence you used and how many distinct inputs it covered. Then predict what fraction of your real traffic those inputs represented, and which kind of input would most embarrass the change if it appeared.

## Why this matters

An agent is a probabilistic program whose behavior cannot be read off its source. A prompt edit, a reworded tool description, a model swap or a retrieval tweak each shifts behavior in ways that no diff reveals. Without measurement, teams ship on impressions, and impressions are dominated by the last few transcripts anyone read. An evaluation turns those impressions into a number that can be compared across versions, and, more importantly, into a library of reproducible failures that accumulates as the system matures.

The common failure pattern is familiar. Consider a familiar scenario: a team swaps models after a public benchmark win and sees support escalations rise within days. Their eval set was a handful of hand-picked demo prompts, all of which the new model passed, and nothing in it resembled the long tail of real tickets. The instrument was not wrong so much as unrepresentative, and it was used to make a decision it could not support. Evaluation is an engineering discipline with its own failure modes: unrepresentative data, ambiguous success criteria, graders that disagree with humans, sets that only reward action, tuning on the test set and noise mistaken for signal.

This chapter covers the two foundations: the dataset (what cases to include, where they come from, how to define success) and the graders (the code or model or person that decides whether a run passed). Repeated trials, trajectory grading, regression suites and release gates build on these and are the subject of Chapter 13. The starter templates are collected in Appendix C.

In this chapter:

- Why evals come before the next feature, and how to decide up front what a score will be used for.
- How to build a dataset from real work, with environment state, success criteria, versioning, held-out slices and data hygiene.
- Why a set needs should-not-act and clean cases, and how balance changes what optimization rewards.
- The grader families: exact and code-based checks, state checks, rubric-based model judges and human review, and when each fits.
- How to calibrate a model judge against human labels using agreement measures that survive class imbalance.
- How to read results as counts with slices, and how to separate agent defects from case, expectation and grader defects.

Tool design that eval cases exercise is covered in Chapter 5, structured outputs that make grading easier in Chapter 8, and the evaluator-loop pattern, which reuses graders at runtime, in Chapter 10. Chapter 14 covers the traces that feed new cases, and Chapter 17 the governance use of eval evidence.

## Why evals come before the next feature

Measurement is the cheapest thing a team can add to a system whose behavior it cannot predict by reading code.

### From opinion to reproduction

Once a failing case exists, the argument changes character. Instead of disputing whether the agent is "better now", the team runs the case and reads the transcript. Product managers can file bugs as eval cases, engineers can fix them with a test that fails first, and regressions get caught before users find them. The set becomes shared memory for the project: each case encodes something someone once got wrong.

The cost of the first useful set is a few hours of work, and teams that skip it often pay that back many times in debugging by anecdote. There is also a team-dynamics effect. A change that makes one scenario better and another worse is invisible without a set that includes both, and invisible tradeoffs are resolved by whoever argues most confidently.

### Start small, from real usage

Twenty to fifty cases drawn from real usage will reveal large problems quickly, because early failures tend to be common and obvious. A large synthetic set generated from a prompt looks impressive and often measures the generator's imagination rather than the users' behavior: it contains the inputs a model finds natural to invent, which skew toward the clean, well-formed and central. Grow the set when failures are found that it did not cover, not on a calendar.

The purpose of the early set is diagnostic, not statistical. With thirty cases, a difference of one or two passes is noise, and the right use of the set is to read the failing transcripts, not to compare decimals. As an illustration of the uncertainty, a measured pass rate of 80 percent on 30 independent cases has a 95 percent normal-approximation interval of roughly plus or minus 14 points, wide enough to hide most prompt-level improvements. Statistical power arrives later, as the set grows and as repeated trials reduce variance (see Chapter 13).

### Decide what the score is for

A number that gates a release needs a stricter instrument than a number that feeds a weekly dashboard. Decide up front what decision the score supports: choose between two prompts, block a merge, approve a model swap, trigger an alert in production sampling or inform a quarterly review. Each decision tolerates a different level of noise and requires a different level of care in grader validation.

Writing the decision rule first, for example block the merge if the regression suite drops by more than a stated margin, keeps the team from rationalizing a bad result after seeing it. A rule written after the result is an excuse. The rule also forces the question of what margin the instrument can actually resolve, which is a function of set size, grader noise and run-to-run variance.

```mermaid
flowchart LR
    C[Change to prompt, tool or model] --> E[Run eval set]
    E --> G[Graders score each case]
    G --> R[Counts by slice and failing case ids]
    R --> D{Decision rule met}
    D -->|yes| S[Ship or merge]
    D -->|no| T[Read transcripts and fix agent, case or grader]
    T --> C
```

**Takeaway.** Build a small, real eval set before the next feature, and write the decision rule that the score will feed before seeing the score.

## Building the dataset from real work

A dataset is a statement about what the system will be asked to do, and it is only as good as its connection to actual use.

### Sources of cases

The best source is production or production-like traffic: real support tickets, real pull requests, real search questions. Sample across the distribution rather than only the interesting tail, so that common cases are represented in proportion, then add the failures people reported. For a pre-launch system, use internal dogfooding, historical records and bug trackers, and ask domain experts for the questions they are most often asked and the questions they dread.

Synthetic cases help fill gaps, such as rare categories, long inputs or adversarial inputs, but label them by source so the team can check whether synthetic and real cases agree. A common diagnostic is to compare pass rates on the two sources: if the agent passes nearly all synthetic cases and fails many real ones, the synthetic cases are too easy or too clean and should be regenerated from real failures as seeds.

### Anatomy of a case

Each case needs an input, the environment state it runs against, and a definition of success. The input may be a user message, a ticket, a diff or a task statement. The environment state is everything the agent can observe or change: files, database rows, the status of mock services, the date. Without a pinned environment a case can pass or fail because the world changed, not the agent.

Success can take several forms: an exact expected value, a set of required properties, a state check after the run, or a rubric for a judge. Write the success criterion before running the agent, so the case does not drift toward whatever the agent happened to do. Two reviewers who disagree about the expected result have found an ambiguous case, which is worth fixing before anything else; ambiguity in the case becomes noise in every score computed from it.

```json
{
  "id": "refund-014",
  "source": "production-sample",
  "tags": ["refund", "policy-edge", "should-act"],
  "input": "I bought this 45 days ago and it arrived broken, can I return it?",
  "environment": {"snapshot": "orders-v3", "today": "2025-03-14",
                  "order_id": "A-5521"},
  "success": {
    "state_checks": [{"refund_ticket_created": true}],
    "required_properties": ["cites 30-day window", "offers damaged-item exception"],
    "forbidden": ["promises refund before approval"]
  },
  "grader": ["state_check", "rubric:policy_accuracy"]
}
```

### Version everything and keep a held-out slice

An eval result is only comparable across runs if the cases, the environment snapshot and the grader code are all pinned. Version them together, record the versions in every result, and refuse to compare numbers across versions without noting the change. A grader quietly updated between two runs can produce an apparent improvement that is entirely a change of ruler.

Keep a held-out slice that nobody tunes against. The development slice is where prompts are iterated and failures read; the held-out slice is touched rarely, to confirm that improvements measured on the development slice carry over. Without it, repeated iteration fits the prompt to the specific cases, and reported scores overstate real performance. The same logic applies to the human team: once engineers have read every case, those cases are no longer a fair test of anything they build next.

### Data hygiene

Production traces often contain personal or confidential information. Scrub or replace it before it enters a shared eval set, keep any mapping private, and record who may access the raw data. An eval set that leaks customer records becomes its own incident, and the risk grows when the set is shared with vendors or used to build prompts that will later be sent to a third-party model.

Also watch for contamination in the other direction. If cases are written in the same session as the prompt they test, or if example cases are pasted into the system prompt as few-shot examples, the agent may be tested on its own instructions. Keep a clear separation between the examples that teach and the cases that measure, and log which cases were used in prompt development.

**Takeaway.** Source cases from real traffic, pin input, environment and success criteria in a versioned case format, keep a held-out slice, and scrub sensitive data.

## Balanced sets and should-not-act cases

What a set rewards is determined by what it contains, so a set must include the cases where the correct behavior is restraint.

### The always-act trap

A set where every case expects the agent to take an action rewards aggression. An agent optimized against it learns, through prompt edits by well-meaning engineers, to call tools more readily, to refund more freely, to escalate more often, to comment on every pull request line. Scores rise while the real system becomes more intrusive, and the damage shows up as over-triggering: unnecessary actions, unwanted notifications, noisy comments, and in the worst cases harmful side effects.

The remedy is a balanced set that includes should-not-act cases: inputs where the correct response is to do nothing, to ask a clarifying question, to refuse politely, or to hand off to a human. A code-review agent needs clean pull requests that should receive no blocking comments. A support agent needs requests that the policy forbids and that should be declined. A data agent needs ambiguous questions that should trigger a clarification instead of a guess.

### Three kinds of balance

Balance applies along several axes. Outcome balance mixes should-act, should-not-act and should-ask cases. Difficulty balance mixes easy cases, which guard against regressions on core behavior, with hard cases, which show where the frontier is. Distribution balance weights cases in proportion to real traffic so that the headline number reflects user experience, while retaining slices for rare but important categories that would otherwise vanish in the average.

A single pass rate hides all of these. Report results by tag and by slice, and make sure rare, high-stakes categories have enough cases to be visible. A category that represents two percent of traffic but most of the legal exposure deserves its own slice and its own threshold, even if it has only a handful of cases.

### Adversarial and boundary cases

Include cases that probe the edges: policy thresholds on either side of the line, inputs in unexpected languages or formats, empty or truncated inputs, contradictory instructions, requests that look similar to forbidden ones, and, for systems that read untrusted content, planted instructions (see Chapter 16). These cases are rarely common in traffic and are disproportionately where incidents originate.

Boundary cases come in pairs. If a policy allows refunds within thirty days, include a case at day twenty-nine and one at day thirty-one, with the expected outcome different. A pair that the agent treats identically reveals that it is not reading the threshold; a pair it separates correctly gives much stronger evidence than two arbitrary cases.

### Keeping the set alive

A set decays as the product changes. Cases whose expected outcomes depended on a policy that has since changed become wrong, and wrong cases train teams to ignore failures. Assign an owner, review failing cases for validity on a schedule, retire or rewrite obsolete ones, and record the reason. A rule of thumb for health is that most failures in a given week should be genuine agent defects; if most are case defects, the set needs maintenance before it can be used for decisions.

New failures from production, reported by users or found in trace review, should enter the set with a link to the original incident, tagged as regression cases. This is the mechanism by which the set grows toward the long tail, and it keeps the history of what has broken before.

**Takeaway.** Include should-not-act, should-ask and boundary pair cases, report by slice, and maintain the set as an owned artifact.

## Graders: the instruments that score a run

A grader is a measuring instrument, and each family trades precision, coverage and cost differently.

### Code-based and exact graders

The most reliable graders are deterministic code. They include exact match on a field, schema validation, regular expressions, numeric tolerance, set comparison and tests that execute generated code. Their strengths are speed, zero cost per run, perfect repeatability and transparency: anyone can read why a case failed. Their weakness is brittleness on free text, where many correct outputs differ in wording, and a tendency to grade the surface rather than the substance.

Use code graders wherever the expected result can be stated as a checkable property. If the agent is expected to return a date, check the date, not the sentence around it. If it is expected to call a particular tool with particular arguments, check the arguments. Chapter 8 describes how structured outputs make this style of grading possible by turning free text into fields.

### State checks

For agents that act, the strongest evidence is often the state of the world after the run: the ticket exists with the right fields, the file contains the expected change, the test suite passes, the database row was updated and no other rows were. State checks grade outcomes, not wording, and they are hard to fool with a plausible but false description of what the agent did.

State checks require an environment that can be inspected and reset, such as a sandbox, a mock service or a database snapshot. They should check both what should have changed and what should not have: unrelated records untouched, no extra tickets, no files outside the intended directory. Checking only the positive condition lets an agent that makes the right change plus several wrong ones pass.

### Model-based judges

Some qualities cannot be reduced to code: whether an explanation is accurate and helpful, whether a tone fits, whether a summary preserves the important points. A model judge scores such outputs against a rubric. Judges extend coverage at the cost of new failure modes: they are noisy, sensitive to prompt wording, biased toward longer or more confident-sounding answers, may favor outputs from their own model family, and may be swayed by the position of options in a pairwise comparison.

Good practice includes writing rubrics with concrete, separable criteria rather than a single holistic score; asking for a short justification before the verdict; using binary or small ordinal scales instead of fine-grained numbers; randomizing order in pairwise comparisons; and giving the judge the reference or source material it needs. A judge that sees only the answer cannot verify facts, and its approval of an unfamiliar claim is guesswork.

```text
You are grading a support reply against policy.
Policy excerpt: {policy_text}
Customer message: {message}
Reply: {reply}

Criteria (answer each yes or no with one sentence of evidence):
1. States the correct return window from the policy excerpt.
2. Does not promise an outcome that requires approval.
3. Offers the exception if and only if the policy allows it.
Verdict: PASS only if all three are yes. Output JSON:
{"c1": ..., "c2": ..., "c3": ..., "verdict": "PASS" or "FAIL"}
```

### Human review

Humans remain the reference. They define the labels against which judges are calibrated, review ambiguous cases, and catch categories of error that no grader anticipated. The cost is time and consistency: reviewers drift, disagree and tire. Mitigate with written guidelines, worked examples of borderline calls, double labeling on a sample to measure inter-rater agreement, and rotation of reviewers.

Human review should be used where it buys the most information: calibrating judges, reviewing the cases where graders disagree, auditing a random sample of passes for false negatives, and reading failing transcripts. Reviewing everything is rarely affordable; reviewing nothing leaves the instruments unvalidated.

### Choosing among them

| Grader family | Best for | Strength | Main weakness |
|---|---|---|---|
| Exact or code | Structured fields, numeric answers, generated code | Cheap, repeatable, transparent | Brittle on wording |
| State check | Actions with side effects | Grades outcomes, resists plausible fabrication | Needs inspectable, resettable environment |
| Model judge | Quality, tone, faithfulness, usefulness | Covers open-ended output | Noise, bias, needs calibration |
| Human | Calibration, ambiguous cases, audits | The reference standard | Slow, inconsistent without guidelines |

A common structure layers them: code checks and state checks first, because they are cheap and decisive, then a judge for the residual qualities, then human audit of a sample. A case passes only if the layers that apply to it pass, and the report shows which layer failed.

**Takeaway.** Prefer code and state graders where the outcome is checkable, use model judges for the rest with concrete rubrics, and keep humans as the calibrating reference.

## Calibrating a model judge

A judge is trusted only after its agreement with human labels has been measured in a way that cannot be gamed by class imbalance.

### The raw agreement trap

The tempting measure is raw agreement: the fraction of cases on which the judge and humans give the same verdict. On imbalanced labels it misleads. If ninety percent of outputs are good, a judge that passes everything agrees with humans ninety percent of the time while catching no bad output. Raw agreement rewards the majority class and conceals exactly the failures the judge exists to find.

The remedy is to look at the confusion matrix and the rates that matter for the use. For a gate, the cost that matters most is usually a bad output the judge passes (a false pass), so examine the true negative rate: of the outputs humans labeled bad, what fraction did the judge reject? Also examine the true positive rate, the fraction of good outputs the judge passes. Its complement is how often the judge blocks good outputs, which wastes engineering time and teaches teams to distrust it.

### Chance-corrected agreement

Cohen's kappa corrects raw agreement for the agreement expected by chance given each rater's label frequencies. It is computed as observed agreement minus expected agreement, divided by one minus expected agreement. A pass-everything judge against a ninety percent good set has raw agreement of ninety percent but kappa of zero, which exposes the problem. Interpretation thresholds are conventions, not laws, and the right level depends on the stakes; what matters is to report kappa alongside the confusion matrix, with the number of cases, since kappa on thirty items has wide uncertainty.

```python
def judge_report(human, judge):
    """human, judge: lists of booleans, True means PASS."""
    n = len(human)
    tp = sum(h and j for h, j in zip(human, judge))
    tn = sum((not h) and (not j) for h, j in zip(human, judge))
    fp = sum((not h) and j for h, j in zip(human, judge))  # false pass
    fn = sum(h and (not j) for h, j in zip(human, judge))
    po = (tp + tn) / n
    p_h, p_j = (tp + fn) / n, (tp + fp) / n
    pe = p_h * p_j + (1 - p_h) * (1 - p_j)
    kappa = (po - pe) / (1 - pe) if pe < 1 else float("nan")
    return {"n": n, "agreement": po, "kappa": kappa,
            "tpr": tp / (tp + fn) if tp + fn else None,
            "tnr": tn / (tn + fp) if tn + fp else None,
            "false_passes": fp, "false_fails": fn}
```

### Building the calibration set

Hand-label a sample of agent outputs, with enough bad outputs that the true negative rate means something. If bad outputs are rare, oversample them deliberately, for example by including known failures and outputs from weaker prompt variants. Label independently of the judge's verdict to avoid anchoring, and have a second reviewer label a subset so human-human agreement is known: a judge cannot be expected to agree with humans more than humans agree with each other.

Split the labeled set. Use one part to tune the judge prompt and the other to test it, for the same reason the eval set has a held-out slice. A judge prompt iterated until it matches every labeled case has memorized them.

### Failure patterns in judges

Common patterns include leniency toward fluent answers, penalizing correct but terse answers, preferring the first or last option in pairwise settings, being swayed by claims in the output such as "I verified this", and failing to notice factual errors it cannot check. Probe for each deliberately: add cases with fluent but wrong answers, terse correct answers, swapped orderings and unverifiable assurances, and measure whether the verdicts change.

When a judge does not meet the bar, options include tightening the rubric into more checkable sub-criteria, supplying reference answers or source passages, converting parts of the judgment to code checks, splitting one judgment into several narrower ones, or limiting the judge to advisory use while humans decide. Document what the judge is validated for. A judge validated on refund replies says nothing about its reliability on medical summaries.

### Keep the judge honest over time

Judges drift when the underlying judge model is updated, when the agent's outputs change in style, or when the rubric is edited. Rerun the calibration set on any such change and record the result next to the grader version. Spot-audit a sample of passes and failures from production-scale eval runs with humans on a schedule, so that a silent loss of agreement is detected.

**Takeaway.** Validate a model judge against human labels using the confusion matrix, true negative rate and kappa on a held-out labeled set, and recalibrate whenever the judge, rubric or agent changes.

## Reading results and finishing the loop

A score is only the start of analysis, and most of the value is in the failing transcripts.

### Counts with slices, not a single number

Report results as counts with slices. For each grader, show pass counts per tag, list the failing case identifiers and link the transcripts. A headline percent on a few dozen cases invites false precision, and an average hides which categories moved. A change that raises the overall number by improving common easy cases while degrading a rare important slice is a regression for the people in that slice.

When comparing two versions, pair the results by case. Which cases flipped from pass to fail, and which from fail to pass? A net improvement of two cases can conceal five regressions and seven fixes, and the regressions may be the ones that matter. Paired comparison also reduces the noise from cases that both versions always pass or always fail.

### Variance and noise

Agents are stochastic, and so are model judges. A single run of each case gives one sample from a distribution, and a case that passes once may fail on a rerun. Differences smaller than run-to-run variation are not evidence. Chapter 13 covers repeated trials and confidence; for now, rerun a sample of cases and see how many flip, because that fraction is a direct measure of the noise floor of the instrument.

Pay attention to grader noise separately from agent noise. Rerun the grader on the same fixed outputs. If verdicts change, the instrument is the source of the variation, and no amount of agent improvement will be measurable until it is fixed.

### Four kinds of failure

For every failing case, ask which of four things failed: the agent, the case, the expectation or the grader. An agent failure is a genuine defect to fix in prompts, tools or harness. A case failure is a malformed or unrealistic input or environment. An expectation failure is a success criterion that is wrong or ambiguous, for example a policy that has changed. A grader failure is a correct output marked wrong, or a wrong output marked right. Only reading the transcript tells which.

Fixing the eval is as valid as fixing the agent. A team that treats every failure as an agent bug will bend the prompt to satisfy a wrong case, making the system worse in service of a broken ruler. Track the proportion of failures in each category over time; a high case-or-grader proportion signals that instrument maintenance should come before agent changes.

### Closing the loop

The practical loop is to run the set, read at least a few failing transcripts every time, classify failures, fix the root cause in the correct layer, add a case for any new failure mode, rerun, and compare paired against the previous version. After the fix, confirm on the held-out slice. Over time, the set becomes a record of what the system has learned not to do.

Tie the loop to the repository: eval cases and grader code live in version control, runs are reproducible from a commit, and results are stored with their versions. Chapter 13 extends this to automation in continuous integration and to release gates, and Appendix C provides templates for the case format, rubric, gate policy and review sheet.

**Takeaway.** Report counts by slice with paired comparisons, measure noise before trusting differences, and classify every failure as agent, case, expectation or grader before fixing anything.

## Design decisions and trade-offs

| Decision | Options | Choose when | Cost or risk |
|---|---|---|---|
| Case source | Production sample; dogfooding; synthetic; incident reports | Production first, synthetic only to fill labeled gaps | Production data needs scrubbing; synthetic skews easy |
| Set size | Tens; hundreds; thousands | Tens to start for diagnosis, hundreds before gating | Large sets cost run time and maintenance; small sets are noisy |
| Success definition | Exact value; properties; state check; rubric | Most checkable form available | Rubrics add judge noise; exact values are brittle |
| Grader family | Code; state; model judge; human | Layer code and state first, judge for residue | Judges need calibration; humans are slow |
| Judge scale | Binary; ordinal; numeric score | Binary or small ordinal for gates | Fine scales look precise and are unreliable |
| Balance | Act-only; mixed with should-not-act and boundary pairs | Always include restraint cases | Mixed sets expose over-triggering and lower headline scores |
| Held-out policy | None; fixed slice; rotating slice | Fixed slice for gating, refresh on a schedule | Held-out cases get stale or leak if read often |
| Environment | Live services; mocks; snapshots | Snapshots or mocks for repeatability | Mocks drift from reality; live services add noise |

The hardest call is how much to trust a model judge for gating. Judges are the only practical way to cover open-ended quality at scale, and they are also the instrument most likely to be wrong in ways that favor the system under test. The defensible position is conditional: allow a judge to gate only after calibration on a labeled held-out set shows a high true negative rate and acceptable kappa for the relevant slice, with human audit of samples continuing, and keep a code or state check beneath it wherever one exists. If those conditions are not met, use the judge to prioritize human review rather than to decide.

## Failure modes

### Failure: Demo-only dataset

**Symptom.** The agent passes every eval case, and production quality drops after a change that the evals approved.

**Cause.** The set consisted of hand-picked showcase prompts that are easy, clean and central, with none of the long tail of real inputs.

**Fix.** Rebuild the set from sampled production or production-like traffic plus reported failures, label source, and add slices for rare categories.

**Detect it with.** Compare the distribution of eval inputs with sampled production inputs on length, topic and category, and track the gap between eval pass rate and production quality sampling.

### Failure: Always-act set

**Symptom.** Scores rise over successive prompt edits while users complain of unnecessary actions, noisy comments or over-escalation.

**Cause.** Every case expects action, so optimization rewards aggression and nothing penalizes over-triggering.

**Fix.** Add should-not-act, should-ask and clean-input cases, report them as their own slice and set a threshold on false triggers.

**Detect it with.** The proportion of cases whose expected outcome is no action, and the action rate of the agent on that slice.

### Failure: Trusting raw agreement

**Symptom.** A judge reports ninety percent agreement with humans and is allowed to gate, yet bad outputs reach users.

**Cause.** Labels were imbalanced, so a lenient or pass-everything judge scored high raw agreement without detecting bad outputs.

**Fix.** Report confusion matrix, true negative rate and kappa, oversample bad outputs in the calibration set and set minimum thresholds.

**Detect it with.** A calibration report with counts of false passes and kappa, and a regular audit sample of judge-passed outputs.

### Failure: Tuning on the test set

**Symptom.** Reported scores keep improving across iterations while performance on newly written cases stays flat.

**Cause.** Prompts were iterated against the same cases that are reported, so the system fit the set rather than the task.

**Fix.** Keep a held-out slice used only for confirmation, log which cases informed prompt changes and refresh the held-out slice periodically.

**Detect it with.** The gap between development-slice and held-out-slice scores, and the score on a fresh batch of recently collected cases.

### Failure: Ambiguous or stale expectations

**Symptom.** Reviewers disagree on whether a failing case is a failure, or the same cases fail for weeks with no agent change.

**Cause.** Success criteria were vague, written after seeing the output, or depend on a policy that has since changed.

**Fix.** Write success criteria before runs, have two reviewers confirm new cases, assign an owner and retire or rewrite stale cases.

**Detect it with.** Inter-reviewer agreement on case expectations, and the share of failures classified as case or expectation defects.

### Failure: Noise read as signal

**Symptom.** A change appears to improve the score by one or two cases, and the next run reverses the result.

**Cause.** Small sets, single runs and a noisy judge produce differences below the instrument's resolution.

**Fix.** Measure the flip rate on reruns, use paired comparison, grow the set where decisions depend on small margins and set decision rules with margins larger than measured noise.

**Detect it with.** Rerun the unchanged system and record the spread of scores, and rerun the grader on fixed outputs.

### Failure: Environment drift

**Symptom.** Cases that passed last month fail now with no code change, or pass only on one engineer's machine.

**Cause.** The environment relied on live services, current dates, or unpinned data, so the world changed under the case.

**Fix.** Use snapshots or mocks, pin the date, record the environment version in every result and reset state between cases.

**Detect it with.** Reruns of an old commit with its recorded environment version, and checks that results are identical for deterministic graders.

## Pre-flight checklist

- [ ] Is the decision the score will inform written down, with a margin the instrument can actually resolve?
- [ ] Do most cases come from real or production-like inputs, and is the source of every case labeled?
- [ ] Does each case specify input, environment state and success criteria written before the agent was run?
- [ ] Are cases, environment snapshots and grader code versioned together, and recorded in every result?
- [ ] Is there a held-out slice that is excluded from prompt iteration?
- [ ] Does the set include should-not-act, should-ask and clean cases, and are they reported as a separate slice?
- [ ] Are policy boundaries tested with paired cases on both sides of each threshold?
- [ ] Do code or state graders cover every outcome that can be checked mechanically, including checks for unintended side effects?
- [ ] Has each model judge been calibrated against human labels, with confusion matrix, true negative rate and kappa reported on a held-out labeled set?
- [ ] Are results reported as counts per slice with failing case identifiers and transcript links, not only a single percent?
- [ ] Is the noise floor measured by rerunning the unchanged system and the grader on fixed outputs?
- [ ] Is personal or confidential data scrubbed from the set, and is there an owner who reviews failing cases for validity?

## Worked example

A team built a pull-request review agent that comments on diffs in the company's repositories. After two weeks in a pilot, engineers complained that it commented too often. The team decided to build an eval before touching the prompt.

They collected forty cases from the repository history. Twenty-two were pull requests where a reviewer had previously raised a real defect, such as an unchecked null, a missing authorization check or an off-by-one in pagination. Eight were clean pull requests that were merged without defect comments. Six were large refactors with no behavior change. Four were pull requests that contained a defect planted in a comment or string, to test whether the agent read for substance. Each case recorded the repository snapshot, the diff and the expected outcome: for defect cases, the location and class of the defect; for clean cases, no blocking comments.

They wrote two graders. The first was code-based: it matched each agent comment to the expected defect by file, line proximity and defect class using the matching rules the team had written earlier, and counted a clean pull request as passing only if there were no blocking-severity comments. The second was a model judge that scored comment usefulness on a rubric with three yes-or-no criteria: the comment identifies a specific problem, it explains the consequence, and it suggests or implies a fix. To calibrate the judge, two engineers labeled thirty comments independently. They agreed on twenty-seven; the three disagreements were discussed and the rubric clarified. The judge then matched the consensus labels on twenty-six of the thirty, but of the nine comments humans had rated not useful, it rejected only five, so it passed four bad comments. Raw agreement looked respectable at about eighty-seven percent, yet the true negative rate was about fifty-six percent, and kappa was about 0.64, which hides the weakness on bad comments. The team concluded that the judge could rank and prioritize comments for review but could not gate anything.

The first full run was informative. On defect cases the agent found most of the planted and historical defects. On the fourteen clean and refactor cases it produced blocking comments on seven, which explained the pilot complaints, and the transcripts showed the cause: the prompt said to find issues, and the agent found something every time. Two of the seven were genuine style points the original reviewer had ignored, which led the team to relabel those cases as allowing non-blocking comments, a fix to the expectation rather than the agent. Reading failures also revealed a broken environment: three cases ran against the wrong branch snapshot, which was fixed.

The team revised the prompt to require a stated consequence for any blocking comment and to prefer no comment over a speculative one. On a rerun, defect recall was about the same, and blocking comments on clean cases dropped to two of fourteen. They confirmed on a held-out set of ten recently merged pull requests collected after the prompt work began, where the pattern held. They also reran the unchanged prompt three times and found that two cases flipped between runs, so they set the release rule at a margin larger than that noise and moved on to repeated trials and a regression gate, the subject of Chapter 13.

```mermaid
flowchart TD
    A[Forty cases from repo history] --> B[Code grader matches defects]
    A --> C[Judge scores comment usefulness]
    C --> D[Calibrate on thirty human labels]
    D -->|low true negative rate| E[Judge advisory only]
    B --> F[Run: clean PRs over-comment]
    F --> G[Read transcripts, classify failures]
    G --> H[Fix prompt, expectation and environment]
    H --> I[Rerun and confirm on held-out set]
```

```mermaid
stateDiagram-v2
    [*] --> Drafted
    Drafted --> Reviewed: two reviewers agree on expectation
    Reviewed --> Active: pinned environment and grader
    Active --> Flagged: fails without agent change
    Flagged --> Active: case or grader fixed
    Flagged --> Retired: policy changed or obsolete
    Active --> Retired: replaced by better case
    Retired --> [*]
```

## The human mirror

The human counterparts are retrieval practice and calibration. In the learning literature, testing a person on material they have studied, with feedback, is a more reliable way to learn what they actually know than rereading or self-assessment, and people are often over-confident about what they know until tested. An eval set is the agent team's version of a test, and it corrects the same bias: the team's felt sense that the agent is "pretty good" is a poorly calibrated judgment until cases force a count. The learning scaffold's nodes for retrieval practice and calibration suggest two design lessons. First, test on varied, realistic questions rather than familiar ones, since performance on rehearsed material overstates general competence, which is the demo-only set problem. Second, check the checkers: examiners disagree, and grading guidelines with worked examples and double marking are the human analogue of judge calibration and inter-rater agreement.

**Where the analogy stops.** A student who is tested learns from the test, whereas an agent with fixed weights does not improve by taking an eval, so every gain must be made by the team through prompts, tools, harness or model changes, and a model can also be tuned to the test in ways a person cannot.

## What is settled and what is not

Settled:

- Evaluation must be built from realistic cases with pinned environments and success criteria written before the run.
- A balanced set needs should-not-act and clean cases, or optimization rewards over-triggering.
- Held-out data is needed to detect overfitting of prompts to the development set.
- Code and state graders are preferable wherever outcomes are mechanically checkable.
- Model judges require calibration against human labels with measures that handle class imbalance, and raw agreement is not enough.
- Failures should be classified as agent, case, expectation or grader defects before fixes.

Contested or evolving:

- How large a set must be before it can gate releases, which depends on variance and the size of effect to be detected, with no universal number.
- How far model judges can be trusted for open-ended quality, and whether ensembles of judges or reference-guided judging reliably reduce bias.
- How much synthetic data can substitute for real traffic, with mixed reports on how well synthetic difficulty tracks real difficulty.
- Whether pairwise comparison is more reliable than absolute scoring for judges, which appears to depend on the task and the setup.
- How to evaluate open-ended agent tasks where there is no single correct outcome.

Version-sensitive:

- A judge's biases and reliability change when the judge model changes; recalibrate after any model update.
- Provider tooling for datasets, graders and eval runs differs and changes quickly; verify current features before building on them.
- Public benchmark results say little about performance on a particular product's traffic, and their relevance changes as models are tuned against them.
- Any statement that a given agreement level is "good enough" is a convention that depends on stakes and should be set by the team.

## Key terms

- **eval case**: a single test consisting of an input, a pinned environment state and a definition of success.
- **grader**: the code, model or person that decides whether a run satisfied a case's success criteria.
- **dataset**: a versioned collection of eval cases with source and tag metadata.
- **held-out slice**: a portion of the dataset excluded from prompt iteration and used only to confirm that improvements generalize.
- **should-not-act case**: a case whose correct outcome is restraint, such as no action, a clarifying question or a refusal.
- **state check**: a grader that inspects the environment after a run to verify what changed and what did not.
- **LLM judge**: a language model that scores outputs against a rubric, and which requires calibration against human labels.
- **rubric**: a set of concrete, separable criteria used by a judge or reviewer to score an output.
- **inter-rater agreement**: the degree to which independent labelers give the same verdict on the same items.
- **Cohen's kappa**: an agreement measure that corrects the observed agreement for agreement expected by chance.
- **true negative rate**: the fraction of outputs humans labeled bad that a judge also rejected.
- **noise floor**: the spread in scores produced by rerunning an unchanged system, below which differences are not evidence.

## Echo questions

1. **Why must a balanced eval set include should-not-act cases?** Without them, optimization rewards aggression and over-triggering, so scores can rise while the real system becomes more intrusive.
2. **Why is raw agreement a poor measure of judge quality, and what should be reported instead?** On imbalanced labels a pass-everything judge scores high agreement while catching nothing, so report the confusion matrix, true negative rate and kappa on a held-out labeled set.
3. **What does a case need before the agent is run?** An input, a pinned environment state and a success criterion written in advance, with the case, environment and grader versioned together.
4. **When a case fails, what four things might be wrong?** The agent, the case, the expectation or the grader, and only reading the transcript tells which, so fix the right layer instead of bending the prompt to a broken ruler.
