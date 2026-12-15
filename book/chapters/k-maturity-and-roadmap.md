# Appendix K: Maturity model, self-assessment and 90-day roadmap

This appendix turns the book into a measuring instrument. It defines five maturity levels across eight dimensions, tells you what evidence a reviewer should be able to see at each level, shows how to assess honestly and how to choose the next level, and lays out a 30/60/90 day roadmap for three common starting points. An interactive version of the self-assessment reads its questions from the data file that accompanies the book; the dimensions and chapter numbers below match it.

The model is a planning aid, not a certification and not a benchmark. No survey data supports the level boundaries; they reflect the practices described in the chapters and the order in which teams usually find they need them. Where this appendix uses numbers, such as a sample size or a review cadence, they are for example only and should be replaced by values you derive from your own traffic and risk.

## The maturity model

### Five levels

The levels describe how a team works, not how clever its agents are. A simple agent run with discipline can sit at Level 4. A sophisticated multi-agent system run on intuition sits at Level 1.

| Level | Name | One-line description | Typical trigger to move on |
|---|---|---|---|
| 1 | Experimental | Demos and prototypes. Quality is judged by reading outputs. One person holds the knowledge. | A stakeholder asks to use it for real work. |
| 2 | Repeatable | Something runs for real users. Basic limits, logging and a small test set exist, but practice depends on individuals. | The first incident or the first regression found by users. |
| 3 | Defined | Practices are written, owned and shared. Evals gate releases, risk tiers exist, roles are named. | Need to prove that the practices work, or to scale beyond one team. |
| 4 | Measured | Practices produce numbers. Noise is quantified, review quality is measured, cost per successful task is tracked, and decisions cite evidence. | Marginal gains now come from tuning and from cross-team consistency. |
| 5 | Optimizing | Feedback loops are closed. Incidents, traces and drift feed evals, design changes and retirement decisions on a schedule. | Maintaining this level is the work. |

Level 5 is rare and is not a goal for every agent. A low-risk internal summarizer may be correctly run at Level 2 or 3 for its entire life. The right target level depends on the risk tier of the actions the agent can take (see Chapter 17) and on the value at stake (see Chapter 25).

### The eight dimensions

Each dimension corresponds to a cluster of chapters. A team's profile is the set of eight levels, not a single average. Averages hide the weakest dimension, and the weakest dimension is usually what fails in production.

```mermaid
flowchart LR
    A["Use cases and scoping"] --> B["Architecture"]
    B --> C["Context and tools"]
    C --> D["Evaluation"]
    D --> E["Observability and operations"]
    E --> F["Safety and governance"]
    F --> G["Cost"]
    G --> H["Team and rollout"]
    H --> A
```

The arrows are not a sequence of work. They show a loop: rollout evidence changes what use cases make sense, and so on around. Teams that treat the dimensions as independent checklists tend to over-invest in the one they are best at.

### Reading the tables

For each dimension below, the table lists observable evidence per level. "Observable" means a reviewer can inspect an artifact, run a command or watch a drill. Statements such as "the team cares about quality" are not evidence. If a cell cannot be demonstrated in a review meeting within a few minutes, treat it as not met.

Levels are cumulative. To claim Level 3 on a dimension, the Level 2 evidence must still be present and current, not merely once true.

## Dimension 1: Use cases and scoping

Why it matters: most agent projects that disappoint were pointed at a job whose success could not be defined (see Chapter 1 and Chapter 25).

| Level | Observable evidence |
|---|---|
| 1 | The use case is described in a sentence. No baseline exists. Scope of actions is whatever tools allow. |
| 2 | A written objective and an owner. A rough metric. A list of what the agent should not do, mainly in the prompt. |
| 3 | A one-page use-case brief with objective, metric, baseline, refusal list, autonomy rationale against a simpler workflow, and named risk tier. |
| 4 | The brief includes a cost ceiling per successful task and expected value, and the metric is reported on a schedule against the baseline, including negative results. |
| 5 | A portfolio view ranks all agents on value, risk and verifiability. Agents are retired or demoted when they no longer earn their autonomy level, and retirements are recorded. |

Common gap: autonomy was chosen for the demo's sake. The test is whether the team can show a measured comparison with a fixed workflow (see Chapter 9).

## Dimension 2: Architecture

Why it matters: structure decides what can be bounded, tested and recovered (see Chapter 2, Chapter 3, Chapter 9, Chapter 10, Chapter 11 and Chapter 15).

| Level | Observable evidence |
|---|---|
| 1 | The loop ends when the model decides it is finished. A crash means restart. Versions float. |
| 2 | Step limit and timeout in code. Prompts in source control. Retries exist but their effect on side effects is unexamined. |
| 3 | Step, time and spend limits with logged stop reasons. Every tool classified as read, idempotent write or non-idempotent write. Intent persisted before execution. Typed handoffs between components. Versions pinned and recorded on each run. |
| 4 | Crash and fault-injection tests run on a schedule and assert no duplicate effects. Each escalation up the simplicity ladder has an eval result. Limits are tuned from observed distributions. |
| 5 | Architecture is re-challenged each model or tool change against simpler baselines, simplifications are shipped when baselines catch up, and coordination cost in multi-agent designs is measured. |

Common gap: retries added at three layers with no owner, producing multiplicative attempts. Check that each retry class has exactly one owner.

## Dimension 3: Context and tools

Why it matters: the model acts only on what it sees and through the tools it understands (see Chapter 4, Chapter 5, Chapter 6, Chapter 7 and Chapter 8).

| Level | Observable evidence |
|---|---|
| 1 | Tools wrap raw APIs. Context accumulates every result. Output parsed by string handling. |
| 2 | Some truncation. Tool descriptions written once. Memory or retrieval works in demos. |
| 3 | A written context policy with budgets and clearing rules. Reviewed tool descriptions with examples and teaching errors. Schema validation with bounded repair. Memory writes filtered, with provenance. External tool servers reviewed and pinned. |
| 4 | Context use is measured per component. Tool-use failures are counted by type. Retrieval recall is measured on a labeled set. Repair rate and fallback rate are monitored. |
| 5 | Tool and context changes are driven by trace mining, each change has before and after eval evidence, memory is expired and user-correctable, and tool-server changes are detected automatically. |

Common gap: nobody owns tool descriptions, so they drift. Assign an owner and review descriptions like an API.

## Dimension 4: Evaluation

Why it matters: without evals every change is an opinion (see Chapter 12, Chapter 13 and Appendix C).

| Level | Observable evidence |
|---|---|
| 1 | Hand-tried prompts. No stored cases. |
| 2 | A small stored set, often invented. Outputs judged by reading. One run per case. |
| 3 | A versioned set from real usage with written success criteria, a held-out slice, should-not-act cases, mostly deterministic graders, any model judge compared with human labels, CI runs on change. |
| 4 | Trials per case, pass rates with counts, measured noise floor, thresholds above noise, separate regression and capability suites, flipped-case reports, judge agreement beyond chance reported. |
| 5 | Every incident produces a case before the fix ships, graduation rules are audited, held-out and tuned-on scores are reported together, and leakage is checked. |

Common gap: a single aggregate percentage. Ask for the failing case list and the count per slice.

## Dimension 5: Observability and operations

Why it matters: explaining a run and noticing drift are prerequisites for safe operation (see Chapter 14, Chapter 15 and Chapter 18).

| Level | Observable evidence |
|---|---|
| 1 | Application logs only. Debugging is rerunning with the same prompt. |
| 2 | Model calls logged. Total tokens tracked. Incidents handled ad hoc. |
| 3 | One run id on every span. Full ordered record of model and tool calls. Cost per run. Weekly transcript review with a failure taxonomy. Loop and spend alerts with owners. A runbook and a kill switch. |
| 4 | Cost per successful task, latency percentiles by step, version-split charts, quality signals joined to traces with stated coverage, alert quality reviewed, rollback rehearsed with recorded time. |
| 5 | Review findings become eval cases automatically or by rule, drift is detected before users report, and trace data drives design decisions that are recorded in the optimization ledger. |

Common gap: logs that cannot answer "what did the model see?". Ask on-call to open one real run from a run id and reach the decisive turn.

## Dimension 6: Safety and governance

Why it matters: capability bounds damage, and controls outside the prompt hold when the prompt does not (see Chapter 16, Chapter 17 and Chapter 20).

| Level | Observable evidence |
|---|---|
| 1 | The agent uses the builder's credentials. Safety is a prompt paragraph. |
| 2 | Confirmation prompts on some actions. Some role-based access. One red-team session. |
| 3 | Exposure inventory in version control, checked for private data, untrusted content and outbound channels together. Scope taken from the session. Action tiers by reversibility and impact. Approvals show diffs. Audit records written. |
| 4 | Approvals bound to payload hashes and tested. Canary actions measure review catch rate. Attack suite runs in CI and is scored by consequence. Policy versioned with fixtures. |
| 5 | Findings block releases, incidents extend the attack suite, separation of duties is enforced, exceptions expire, and governance bodies review the portfolio on a schedule. |

Common gap: approvals that humans rubber-stamp. The test is a measured catch rate, not an approval count.

## Dimension 7: Cost

Why it matters: unit economics and latency decide whether a working agent survives (see Chapter 18).

| Level | Observable evidence |
|---|---|
| 1 | Cost is read from an invoice. One model for every step. |
| 2 | Tokens per call tracked. A global rate limit. |
| 3 | Cost per successful task with percentiles. Prompt layout stable first. Cache hits read from usage fields. Parallel tool calls with timeouts. Per-run ceilings. |
| 4 | Per-tenant and per-feature accounting. Routing decided from slice-level evals. Cost and latency in the release gate. Regression guards on cost per task. |
| 5 | Optimization ledger with measured effect and eval result for each change. Batch paths for work nobody awaits. Cost ceilings derived from the value hypothesis and revisited. |

Common gap: optimizing cost per token while the number of turns grows. Always report cost per successful task.

## Dimension 8: Team and rollout

Why it matters: reliability comes from roles, staged exposure and the willingness to stop (see Chapter 25 and Chapter 26).

| Level | Observable evidence |
|---|---|
| 1 | One builder, no defined owner. Release to everyone at once. |
| 2 | A pilot group. Informal feedback. A product owner exists. |
| 3 | Named roles, with an evaluation owner who can block a release. Shadow, canary and general availability stages with written criteria. Launch checklist with evidence artifacts. Disclosure copy and an escalation path for users. |
| 4 | Minimum sample sizes per stage, criteria signed by the business owner, kill switch usable by the operator alone, value scorecard with baseline, trust and adoption tracked. |
| 5 | Drills and case files drive onboarding, retrospectives change practice, and a periodic review decides whether each agent still earns its autonomy. |

Common gap: the evaluation owner is the prompt author. Independence matters because the author's intuition is the thing under test.

## How to assess honestly

### Rules of the assessment

Self-assessment inflates. People rate the intention rather than the artifact. Use these rules to counter it.

1. Rate evidence, not belief. A cell is met only if someone can show the artifact or demonstrate the behavior in the meeting. "We do that" is not evidence.
2. Rate the worst agent, or rate each agent separately. A policy that exists for the flagship agent but not for three side projects does not count for the portfolio.
3. Rate current state. Evidence older than its natural review cycle, for example a red-team report from before the last major tool change, does not count.
4. Include someone who did not build it. An independent reviewer asks the questions the author has stopped seeing. Pair the evaluation owner with a security reviewer where possible.
5. Run the drill. For operations and safety, ask the on-call person to find a specific run, to activate the kill switch in a test environment, or to explain a recent alert. Time it.
6. Disagreement is data. If two raters differ by more than one level, the evidence is unclear, which is itself a Level 2 finding.
7. Record what you could not verify as not met, and say so in the report.

### Using the interactive self-assessment

The accompanying data file defines 5 to 6 statements per dimension, each rated from 0 to 3 using concrete descriptors: not in place, ad hoc, defined, measured. The rating of each item is the highest descriptor that is fully true. Where a descriptor is half true, choose the lower one.

Scoring: sum the item ratings in a dimension and divide by the maximum possible, three per item. For example, six items rated 2, 1, 1, 2, 0 and 3 give nine out of eighteen, or 50 percent. The data file gives guidance for three bands: under 40 percent, 40 to 74 percent, and 75 percent or above. These cutoffs are conventions chosen for planning, not statistical thresholds.

A rough mapping to the five-level model, for example only: under 20 percent suggests Level 1, 20 to 39 percent Level 2, 40 to 74 percent Level 3, 75 percent or above with evidence of measurement Level 4, and Level 5 only when closed feedback loops are demonstrable. The mapping is coarse. The item descriptors, not the percentage, are the real content.

### Evidence log

Keep a table next to the score. For every item rated 2 or above, record the artifact, where it lives and its date. A worked example of the format follows.

```text
Dimension: Evaluation
Item: Graders are mostly deterministic; judge calibrated
Rating: 2
Evidence: eval/graders/ directory, judge calibration notebook
Evidence date: reviewed at last release
Gap to 3: kappa reported on held-out labeled set; labels are 40 items,
          below the number we decided we need
Owner: evaluation owner
```

### Common inflation patterns

| Pattern | What it looks like | How to catch it |
|---|---|---|
| Intention counted as practice | "We plan to add evals" scored as defined | Ask for the file and the last run date |
| Best case counted for the portfolio | Flagship agent evidence reused for others | Rate per agent, then take the minimum for portfolio claims |
| Stale evidence | Red-team report predates the tool set | Check dates against the last change |
| Tool names as practice | "We have a tracing tool" | Ask a person to find one run in under a minute |
| Author as reviewer | Prompt author owns the evaluation | Check who can block a release |
| Averaging | Seven dimensions at 3 hide one at 0 | Report the profile and the minimum |

## How to pick the next level

### Fix the floor before raising the ceiling

The profile matters more than the average. A system with Level 4 evaluation and Level 1 safety is fragile in a way a uniform Level 2 system is not, because strong evaluation lets the team move faster into hazards it cannot yet contain. Use these rules.

1. No dimension should be more than one level below the target level for the agent's risk tier. For agents with write actions on customer data or money, safety, architecture and evaluation should lead.
2. Raise the lowest dimension first unless a specific dependency says otherwise.
3. Respect dependencies. Evaluation is a prerequisite for safe change in nearly every other dimension. Observability is a prerequisite for evaluation from production traces. Roles are a prerequisite for gates.
4. Prefer the smallest step that closes a known gap. If an incident exposed it, do that first.
5. Do not skip levels. A Level 4 practice, such as canary action catch rates, is meaningless without the Level 3 approval policy it measures.

### Target level by risk tier

These targets are a starting point for discussion, not a standard. Tier names follow the two axes of reversibility and impact in Chapter 17.

| Agent profile | Suggested minimum profile | Reason |
|---|---|---|
| Read-only, internal, low impact | Level 2 on most dimensions, Level 3 on evaluation | Failures are visible and cheap to correct |
| Reads private data, no outbound actions | Level 3 on safety, evaluation and operations | Leak paths and untrusted inputs are the risk |
| Write actions, reversible, bounded | Level 3 across the board | Mistakes cost time and trust |
| Write actions, irreversible or externally visible | Level 3 across the board, Level 4 on safety and architecture | Duplicate effects and bad approvals are the risk |
| Money movement, regulated decisions | Level 4 on safety, evaluation, operations, plus legal review | Auditability and evidence of control are required |

### Decision flow

```mermaid
flowchart TD
    S["Score the eight dimensions"] --> Q1{"Any dimension at Level 1 for a risky agent?"}
    Q1 -- Yes --> F1["Fix that dimension first, using the next steps in the data file"]
    Q1 -- No --> Q2{"Recent incident points to a gap?"}
    Q2 -- Yes --> F2["Close that gap and add the regression case"]
    Q2 -- No --> Q3{"Evaluation below Level 3?"}
    Q3 -- Yes --> F3["Raise evaluation before adding features or autonomy"]
    Q3 -- No --> F4["Raise the lowest dimension by one level"]
```

### What not to do

Do not set a goal of reaching Level 5 everywhere. Do not buy a platform in order to climb a level; the platform may help, but the evidence is the practice. Do not use the score for individual performance review, because that creates pressure to inflate it. Do not freeze delivery for months to catch up; build the next-level practices into the delivery path, for example by requiring a regression case with every incident fix.

## The 90-day roadmap

Three starting points are covered. Choose the one that matches the most important agent, and adapt. The steps are ordered; each phase ends with a demonstrable output so that progress can be inspected rather than reported. Dates and counts are examples.

### Starting point A: no agent yet

Goal: ship one narrow, instrumented, low-risk agent or workflow with evals before launch, and learn what the organization needs.

| Phase | Actions | Output to show |
|---|---|---|
| Days 1 to 30: choose and shape | Pick one use case from a ranked list using the checks in Chapter 25: a verifiable outcome, accessible data, bounded actions, and a willing owner. Write the one-page brief with baseline, refusal list and cost ceiling. Try the simplest design first: a single call, then a workflow (see Chapter 9). Name the roles. Collect about thirty real cases and write success criteria before any prompt tuning (see Chapter 12). | Use-case brief, case set with criteria, role list |
| Days 31 to 60: build with the floor in place | Build with step, time and spend limits. Classify every tool. Write tool descriptions and teaching errors (see Chapter 5). Add one run id and full traces (see Chapter 14). Run evals on every change in CI. Keep the agent read-only or propose-only. Write the first attack cases for injection and cross-tenant access (see Chapter 16). | Running agent in shadow, CI eval report, trace of a real run, first attack suite |
| Days 61 to 90: stage the launch | Run in shadow against real inputs, then a small canary with a kill switch. Rehearse rollback. Measure cost per successful task. Hold a launch review with evidence artifacts (see Chapter 25). Decide promotion, hold or kill using criteria written beforehand. | Launch review record, rollback drill time, scorecard against baseline |

Expected profile at day 90: Level 2 to 3 on evaluation, observability and safety for this agent; Level 1 to 2 elsewhere.

When not to follow this path: if no use case has a verifiable outcome, spend the first thirty days on process mapping rather than building. An agent without a definition of success cannot be evaluated, and Chapter 1 explains why that is a reason to wait.

### Starting point B: pilot in production

Goal: turn a pilot that works on the happy path into something that can be operated, and decide honestly whether to expand it.

| Phase | Actions | Output to show |
|---|---|---|
| Days 1 to 30: see and stabilize | Add run ids, full traces and a replay view if missing. Review fifty or so transcripts, from random and worst-case samples, and build a failure taxonomy (see Chapter 14). Convert each distinct failure into an eval case. Add loop, spend and error alerts with owners. Write the runbook and a kill switch. Inventory tools, data and outbound paths (see Chapter 16). | Taxonomy with counts, first eval set from real failures, alerts, runbook |
| Days 31 to 60: gate and harden | Build the regression suite and run it in CI with trials and a measured noise floor (see Chapter 13). Separate the held-out slice. Calibrate any model judge. Classify tools and add idempotency keys for non-idempotent writes (see Chapter 15). Tier actions by risk and bind approvals to payloads (see Chapter 17). Fix the worst tool descriptions (see Chapter 5). | Gate in CI, noise report, tool classification, approval policy |
| Days 61 to 90: prove and decide | Measure cost per successful task and tail latency; apply the cheapest changes first: prompt layout, parallel calls, output truncation (see Chapter 18). Rehearse rollback. Run a red-team exercise and fix findings with regression cases. Present a scorecard against the baseline and decide expand, hold or reduce. | Scorecard, red-team report, decision record |

Expected profile at day 90: Level 3 on evaluation, observability, safety and architecture; Level 2 to 3 on others.

Typical trap: adding features during the first thirty days. Freeze scope until the taxonomy exists; otherwise the failure counts do not describe a stable system.

### Starting point C: scaling many agents

Goal: avoid a sprawl of inconsistent agents by establishing shared standards, a platform of common controls, and portfolio governance, without blocking teams.

| Phase | Actions | Output to show |
|---|---|---|
| Days 1 to 30: inventory and baseline | Inventory every agent: owner, tools, data classes, autonomy, risk tier, last evaluation date. Score each on the assessment using the evidence rules above. Identify the minimum profile per tier. Identify shared failures, such as the same tool description problem or the same missing idempotency, across agents. | Portfolio register, per-agent profiles, shared-gap list |
| Days 31 to 60: build the common floor | Provide shared components rather than documents: a run-id and tracing library, a tool registry with classification and schema validation, an approval service with payload binding, an eval runner with noise measurement, a cost meter with kill thresholds (see Chapters 12, 14, 15, 17 and 18). Publish the launch checklist with evidence requirements (see Chapter 25). Define who can approve exceptions and how they expire. | Shared libraries in use by at least two teams, published checklist, exception process |
| Days 61 to 90: govern and improve | Require every agent above a risk tier to pass the launch checklist before expansion. Run a cross-team incident review and a cross-agent red-team exercise. Retire or demote agents that cannot show value or control. Start a quarterly review of the portfolio. Report the leadership metrics below. | Portfolio review record, retired or demoted agents, leadership report |

Expected profile at day 90: the portfolio minimum reaches Level 2 on every dimension, and risky agents reach Level 3.

Typical trap: building a central platform before any team has agreed on the problems it solves. Start with the shared failures found in the first thirty days, and ship one component at a time.

### Roadmap timeline for a single agent

```mermaid
stateDiagram-v2
    [*] --> Brief
    Brief --> Cases: "objective and baseline written"
    Cases --> Build: "criteria written before tuning"
    Build --> Shadow: "limits traces and CI gate in place"
    Shadow --> Canary: "promotion criteria met"
    Canary --> GA: "criteria met at minimum sample size"
    Shadow --> Hold: "criteria not met"
    Canary --> Hold: "criteria not met"
    Hold --> Build: "fix and add regression cases"
    Canary --> Killed: "kill criteria met"
    GA --> Review: "scheduled review"
    Review --> GA: "earns autonomy"
    Review --> Killed: "does not earn autonomy"
    Killed --> [*]
```

## Metrics to report to leadership

### Principles

Leadership needs a small set of numbers it can interpret without knowing the internals, and each number should have a definition that does not change quietly. Report trends and intervals, not only point values. Report negative results. Pair every efficiency metric with a quality or safety metric so that nobody can optimize one at the expense of the other.

### A compact scorecard

| Metric | Definition | Pair it with | Why leadership cares |
|---|---|---|---|
| Task success rate | Share of tasks meeting the written success criterion, with counts and trials | Sample size and confidence interval | Does it work |
| Cost per successful task | Total run cost divided by tasks that succeeded, with percentiles | Value per task from the baseline | Is it worth it |
| Time to resolution | Wall-clock from request to accepted result, median and tail | Success rate | Does it help the user |
| Escalation rate | Share of tasks handed to a person, with reason codes | Handoff quality rating | Is the autonomy level right |
| Serious incident count | Incidents above a defined severity, with time to detect and to contain | Severity definitions | Is it safe |
| Review catch rate | Share of planted canary actions that human reviewers rejected | Approval volume | Are approvals real |
| Regression escape rate | Production failures that the gate should have caught | Gate coverage | Is the process working |
| Unplanned stops | Runs ended by limits, kill switch or budget | Limit settings | Are limits hit and tuned |
| Adoption and trust | Active use share and user-reported trust | Outcome metrics | Is it used appropriately |
| Maturity profile | Eight levels per agent, with the evidence date | The lowest level and its plan | Where is the weakest link |

Only report a metric if it is measured from data. If cost per successful task cannot yet be computed, report that as a gap rather than substituting average cost per call.

### Reporting cadence

| Audience | Cadence | Content |
|---|---|---|
| Delivery team | Weekly | Failure taxonomy counts, flipped cases, alerts, cost per task trend |
| Product and risk owners | Monthly | Scorecard, incidents with fixes, rollout stage status, decisions needed |
| Executives and governance | Quarterly | Portfolio profile, value against hypothesis, top risks, requested decisions, retirements |

### A short narrative template

```text
Agent: <name>, risk tier <tier>, stage <shadow/canary/GA>
Outcome: success <n/N> (interval), cost per successful task <range>
Safety: <incidents>, <review catch rate with interval>
Gaps: lowest maturity dimension <x> at level <n>; plan <action, owner, date>
Decision requested: <expand / hold / reduce / retire>, with reason
```

### What not to report

Avoid vanity measures. Token totals, number of agents deployed and number of conversations say little about value or control. Avoid single blended quality scores, since they conceal regressions in slices. Avoid benchmark scores from public leaderboards as evidence of your system's quality, because they describe other tasks (see Chapter 12).

## Common objections and responses

| Objection | Response |
|---|---|
| "This is too heavy for a small team" | Scale the evidence, not the principle. A thirty-case set and a one-page runbook count. Low-risk agents may stay at Level 2 on most dimensions. |
| "Models improve so fast that the practices become obsolete" | Evals, limits, traces, approvals and rollback do not depend on a model version. Thresholds and routing do and are re-verified on each change. |
| "We cannot measure value yet" | Then the use case brief is incomplete. Define a baseline and a metric before expansion. |
| "Governance will slow us down" | Gates that are automated and evidence-based are faster than incident response. Slow, manual gates usually mean missing shared components. |
| "Our vendor handles this" | Some controls sit with the vendor, but accountability for scope, data, approvals and evaluation does not transfer. Ask for evidence of each. |

## Where this connects

- Chapter 1: what counts as an agent and when autonomy is justified, the base for the scoping dimension.
- Chapter 12: dataset and grader practice, which defines most Evaluation items.
- Chapter 13: trials, noise, regression suites and gates, needed for Level 4 evaluation.
- Chapter 14: traces, cost accounting, alerts and transcript review for the operations dimension.
- Chapter 15: tool classification, idempotency and fault injection for the architecture dimension.
- Chapter 16: exposure inventories and attack suites for safety.
- Chapter 17: risk tiers, bound approvals and audit for governance.
- Chapter 18: cost per successful task, caching and budgets.
- Chapter 25: roles, staged rollout, scorecards and launch defense, the source of the team dimension.
- Appendix C: templates for cases, rubrics and release gate policy that support the evidence log.
