# Chapter 14: Observability and debugging

## Before you read

Think of the last time an automated system you operate behaved strangely without throwing an error. Write down what evidence you had to work with and what you wished you had recorded. Then predict: for an agent that makes a dozen decisions per task, which single piece of evidence would you most want to have kept for a run that failed last Tuesday?

## Why this matters

A conventional service fails with a stack trace. An agent fails by making a plausible but wrong decision on turn seven, based on a tool result from turn three, under a prompt that was edited the week before. Nothing throws. The aggregate failure rate rises, and the aggregate cannot say why. Debugging such a system without recorded evidence is guesswork, and guesswork scales badly with the number of prompts, tools and models in play.

Observability for agents therefore has two jobs. The first is to detect that behavior changed, which is the work of metrics: latency, cost, error rate, turns per task. The second is to explain a specific run well enough to fix it, which is the work of traces and transcripts: the exact messages, tool arguments and results that produced a decision. Teams that build only dashboards know they have a problem and cannot diagnose it. Teams that keep only raw logs can diagnose any single run and never learn that a regression is underway.

This chapter treats observability as an engineering discipline with design choices, costs and failure modes, not as a tool purchase.

In this chapter:

- Why logs alone are insufficient for agents, and how metrics, traces and transcripts divide the work.
- How to model a run as a trace of spans, which attributes to record, and how to keep one run id intact across subagents, protocol servers and background jobs.
- How to account for tokens, money and time per step, and how to find the step worth optimizing.
- How to build transcript review and session replay so that reading real runs is cheap, and how to label what is found.
- How to attach quality signals to traces, handle delayed feedback, and keep the cost of tracing itself under control, including sensitive data.
- How to alert on loops, spend and drift, tie alerts to deploys, and run a triage workflow that feeds evaluation.

The loop whose steps are being recorded is described in Chapter 3. The evaluation harness that consumes transcripts is in Chapters 12 and 13. Reliability mechanisms that observability makes visible are in Chapter 15, security and privacy duties in Chapter 16, and cost optimization in Chapter 18.

## Why agents need more than logs

Agents hide their failures inside decisions, so the observability design has to separate detecting a change from explaining a run.

### Detection and explanation are different tasks

Consider an agent whose success rate holds steady for weeks while its cost per task climbs. No alert fires, because nothing errors. A retrieval step has begun to run several times per task, after a tool description changed. Only a per-step view of a trace shows it, and only a metric on cost per task would have raised the question. Both instruments are needed, and neither substitutes for the other.

Detection works on aggregates and needs to be cheap, continuous and alertable: distributions of cost, latency, turns, tool mix and error rate, split by the fields that describe what changed. Explanation works on single runs and needs to be complete, searchable and readable: the ordered record of model calls, tool calls and results. A run that failed cannot be reconstructed from its final answer, and a dashboard cannot be drilled into if the underlying runs were never stored.

The cost structure differs as well. Metrics are tiny and can be kept forever. Transcripts are large and sensitive, so the policy for what to keep is a design decision, treated later in this chapter.

### Three layers, three questions

It helps to name three layers by the question each answers. Metrics answer whether anything changed and by how much. Traces answer where in a run the time, money or error went, because they place work on a timeline with parent and child structure. Transcripts answer what the model saw and decided, because they hold the exact content.

An investigation usually moves downward. An alert on cost per task leads to a metric split showing that one tenant and one prompt version are responsible, then to a handful of traces showing which span grew, then to a transcript showing the specific tool result that triggered the repeated retrieval. If any layer is missing, the investigation stops there and falls back to speculation.

Design the layers together. A metric should carry the identifiers needed to find representative traces, and a trace should link to its transcript. A link that must be reconstructed by hand will not be followed during an incident.

### Start from the questions you will need to answer

Instrument for questions, not for completeness. Write down the first twenty questions an on-call engineer will ask: which tool failed, what did the model see before it chose it, which prompt version was active, what was the cost, did a retry occur, was a guard triggered. Each question implies a field or a link. Fields that no question needs are cost without value, and questions without fields become blind spots.

The habit that pays back fastest is reading real transcripts on a schedule. Metrics say that something failed. Transcripts say why. Everything else in this chapter exists to make that habit cheap: capture every run, make it searchable, and surface the runs most worth reading.

**Takeaway.** Use metrics to detect change and traces and transcripts to explain runs, link the three layers, and design the instrumentation from the questions an on-call engineer will ask.

```mermaid
flowchart TD
    A["Alert or user report"] --> M["Metrics: what changed and where"]
    M --> T["Traces: which step cost or failed"]
    T --> X["Transcript: what the model saw and chose"]
    X --> L["Label the failure"]
    L --> F["Fix forward or add an eval case"]
```

## Traces and spans for agent steps

A run maps naturally onto the trace and span model from distributed tracing, and reusing that model lets agent data flow into the tooling a platform team already operates.

### One run, one trace

Model a run as a trace and each unit of work inside it as a span. The root span is the run. Child spans cover each model call, each tool call, each retrieval and each guard decision. Concepts from OpenTelemetry, namely trace, span, attributes and events, map onto this directly, and adopting them means run data can be exported to existing backends and queried with skills the platform team already has.

Nesting carries meaning. A tool call that itself invokes a model, such as a summarization step inside a search tool, should appear as a child of the tool span, so the cost of that hidden model call is attributed to the tool and not lost. A subagent run should appear as a subtree under the delegating span, so that a multi-agent run reads as one tree.

Span boundaries should follow decisions and side effects. A span per model call and per tool call is the minimum. Spans for retrieval, for guard evaluation, for human approval waits and for context compaction are worth adding because each is a place where behavior can change and time can be lost.

### Attributes versus payloads

Span attributes carry the facts you will filter and aggregate on, so they must be small and indexable. Payloads, namely full prompts, model outputs and tool results, are large and often sensitive, and they belong in span events or in a linked store with restricted access.

| Kind | Examples | Where to keep it | Why |
|---|---|---|---|
| Identity | run id, tenant, user segment, session id, turn index | Span attributes | Needed to group and filter |
| Version | model identifier, prompt version, tool schema version, dataset or policy version | Span attributes | Needed to split metrics by what changed |
| Usage | input tokens, output tokens, cached tokens, stop reason, cost | Span attributes | Needed to aggregate cost and detect truncation |
| Tool facts | tool name, status, error class, duration, retry count | Span attributes | Needed for reliability and loop analysis |
| Content | prompts, completions, tool arguments and results | Events or blob store with access control | Large, high cardinality and sensitive |

Check the current OpenTelemetry guidance on semantic conventions for generative AI before choosing attribute names, because that area has been evolving and a convention adopted early may be renamed. Where a convention is unsettled, define your own names in one place and map them at export time, so that a rename changes one mapping and not every call site.

**Takeaway.** Model a run as a trace of spans following decisions and side effects, keep small facts in attributes and large or sensitive content in a restricted store.

### Propagating the run id and recording the decision context

Two design choices matter more than the choice of backend. The first is to propagate one run id through every span, log line and downstream request, including calls into subagents and tool servers, so that a distributed run reconstructs as one tree. The second is to record the decision context on each model span: which tools were offered, which prompt version was active, which memory items or retrieved passages were injected, and the size of the context. Without it, you can see what the model did but not what it was given, and a wrong decision cannot be classified as a model error or an input error.

For input errors, a good practice is to record a hash and a length for each injected component and store the content once, by hash, in the blob store. Then repeated system prompts cost one stored copy, and a diff between two runs reveals exactly which component differed.

When a run is resumed after a pause, for example after a human approval wait or a worker restart, the resumed work must attach to the same trace or link to it. Durable execution makes this explicit, since the workflow identifier can serve as the run id (see Chapter 15).

**Takeaway.** Carry one run id everywhere and record on each model span what the model was given, by hash and length, so decisions can be judged against their inputs.

### Boundaries where traces break

Blind spots occur at boundaries. Subagent invocations, protocol servers, queues and background jobs often drop the run id, which splits one run into unrelated fragments, and the fragment that failed is then impossible to connect to its cause. Protocol servers deserve particular attention: a tool server run by another team may not forward trace context, and the model-visible tool result then becomes the only link between the two sides. Where trace context cannot be propagated, pass the run id as an explicit argument or metadata field and log it on the server side, even if the span tree cannot be joined automatically.

Test propagation instead of assuming it. Run a representative multi-agent task in a test environment and assert that every recorded span shares a single root, and that each subagent subtree is attached to its delegating span. Add this to CI so that a refactor which drops the context fails a build and not an incident review.

Also guard against clock problems. Spans from different machines can carry skewed timestamps, which make a child appear to start before its parent. Record durations measured locally in addition to wall-clock times, and trust durations for latency analysis.

**Takeaway.** Test trace propagation across subagents, tool servers and queues in CI, and pass the run id explicitly where automatic context cannot travel.

```mermaid
graph TD
    R["Run span: run id r42"] --> M1["Model call turn 1"]
    R --> T1["Tool call: search"]
    T1 --> M2["Model call inside search tool"]
    R --> S1["Subagent span"]
    S1 --> M3["Model call"]
    S1 --> T2["Tool call: fetch"]
    R --> G["Guard decision"]
    R --> M4["Model call final"]
```

## Accounting for tokens, dollars and time

Cost and latency per task are the most useful agent metrics, and they become useful only when attributed to individual steps.

### Cost per run, per step and per successful task

Record input tokens, output tokens and any cached-token counts that the provider reports on every model span. Multiply by a price table stored in version control, with an effective date, so that historical cost stays reproducible when prices change. Do not hard-code prices at call sites or fetch them live at analysis time. Sum over the spans of a trace for cost per run, and aggregate by task type, tenant and prompt version.

Cost per run alone can mislead, since a cheaper agent that fails more often is not cheaper per solved task. Compute cost per successful task, which divides total spend by the number of runs judged successful. This requires joining cost with quality signals, treated below. The same join shows which variants buy success cheaply and which merely spend.

Include the cost of everything in the trace: sub-calls inside tools, judge calls made online, retries, and failed runs. A budget that counts only the primary model understates real spend, and the missing part is often the part that grew.

### Latency percentiles and where the time goes

Report latency as p50 and p95, per step and per run. Averages hide the long tail, and the tail is where users abandon tasks and where loops live. Break run latency into model time, tool time and waiting, which includes queueing, rate-limit backoff and human approval. The remedy for each differs: model time responds to routing, shorter contexts and caching; tool time responds to better tools and parallel calls; waiting responds to capacity and to design of approval flows.

Time to first token and time to final answer measure different things and matter for different interfaces. A conversational interface is judged on the first, an unattended batch job only on the second. Record both where streaming is used.

For multi-step runs, the critical path matters. Parallel tool calls overlap, so the sum of span durations exceeds wall-clock time, and optimizing a span that is off the critical path buys nothing. Compute the critical path from the span tree before choosing what to optimize.

### Finding the step worth optimizing

Compute cost and time by span name first. In practice a small number of causes recur: a tool that returns far more text than the model uses, which inflates every later turn because the content stays in context; a verification model call made on every turn; repeated retrieval of the same material; and retries on a flaky tool. Each is visible only at span level.

After a fix, rerun the same task set and confirm two things: cost fell, and quality did not. A cost cut without a quality check on the evaluation suite is a quality cut in disguise (see Chapter 13). Keep the before and after traces for the same cases, because they are the evidence for the change, and they protect it from being reverted by someone who sees only the new behavior.

A rough prioritization rule is to sort span names by total spend across a week and examine the top few. The distribution is usually uneven, and effort spent on the heavy head returns more than broad tuning. As an illustrative case, if one retrieval tool returns 6,000 tokens per call and a run makes five calls, the later model calls re-read up to 30,000 tokens of that content each turn, so trimming the tool result changes cost far more than shortening the system prompt by a few hundred tokens.

**Takeaway.** Attribute tokens, cost and time to each span with a versioned price table, report percentiles and cost per successful task, compute the critical path, and verify quality after every cost fix.

```python
def cost_by_span(spans, prices):
    """spans: iterable of dicts with name, model, tok_in, tok_out.
    prices: {model: {"in": dollars_per_million, "out": dollars_per_million}}.
    Simplification: cached-token pricing is ignored; add a third rate if the provider bills it."""
    totals = {}
    for s in spans:
        p = prices.get(s.get("model"))
        if p is None:
            continue
        c = (s.get("tok_in", 0) * p["in"] + s.get("tok_out", 0) * p["out"]) / 1_000_000
        totals[s["name"]] = totals.get(s["name"], 0.0) + c
    return sorted(totals.items(), key=lambda kv: kv[1], reverse=True)
```

## Transcript review and session replay

Reading real runs is the highest-yield debugging practice, and tooling should be built to make it fast enough that it actually happens.

### Capture, store and search

Store every run's full message history, tool arguments and tool results, subject to the retention policy, and make it searchable by run id, tenant, tool, status, version and free text. Capture at the point of execution and not by reconstructing from application logs afterward, because reconstruction misses what was actually sent to the model, including injected context and system prompts.

Build a replay view that renders a run as a conversation with expandable tool calls and span timings alongside. A reviewer should reach the decisive turn in under a minute. If it takes longer, nobody will review, and the habit that makes observability pay will not form. Useful features are a diff between two runs of the same case, a jump to the first error, a highlight of tokens added to context per turn, and a link from each span to its raw record.

A replay tool also serves evaluation. A failing eval trial should open in the same viewer as a production failure, which saves building a second tool and teaches engineers one workflow.

### Sampling for reading, and a failure taxonomy

Sample deliberately. Read a random slice every week to learn typical behavior, because reading only failures distorts the picture of what normal looks like. Read a targeted slice of the worst runs: highest cost, most turns, lowest user rating, tool errors, budget aborts, guard triggers. Together these two slices give both the baseline and the tail.

Label what you find with a short failure taxonomy, for example wrong tool, bad arguments, ignored result, premature stop, loop, hallucinated entity, policy violation, and environment error. Keep the list short enough that reviewers apply it consistently, and revise it when too many findings land in an "other" bucket. Counting labels over a few weeks reveals which fix has the largest payoff, and it feeds directly into the datasets of Chapter 12 and the regression suite of Chapter 13: each labeled failure that is understood becomes a candidate eval case.

Treat reviewing as a rotating duty with a time budget and an owner. Reviews that depend on goodwill lapse during busy periods.

### Sensitive data in transcripts

Transcripts contain user content and tool results that may include personal or confidential records, and sometimes credentials that a tool returned by mistake. A replay tool that every engineer can open is a data exposure waiting to happen.

Apply protection at capture time where possible: redact known patterns such as account numbers and secrets before they are written, hash identifiers that are needed only for grouping, and avoid copying whole tool results when a summary suffices. Restrict access by role, log who views transcripts, and set retention deliberately, with shorter retention for full content than for metadata. Keep in mind that prompt injection can place attacker-controlled text in transcripts, which may then be rendered in a viewer; escape content on display (see Chapter 16).

Legal and contractual obligations on retention and deletion vary by sector and region, and they must be settled with the owner of the policy and not guessed by the team.

**Takeaway.** Capture complete transcripts at the point of execution, build a replay view that reaches the decisive turn fast, review both random and worst-case samples with a short taxonomy, and protect the data from the start.

## Quality signals and the cost of tracing

Latency and cost describe how an agent ran, and quality signals say whether it was right, so both belong on the same trace.

### Attaching quality to traces

Attach explicit user ratings, task-completion flags from downstream systems, verifier outcomes such as tests passing or a record matching its expected value, and online scores from an automated judge on a sample of runs. Joining these to cost and latency answers the question that matters: what does a successful run cost, and which variants buy success cheaply.

Treat automated judges as instruments that need calibration. Score a labeled sample by hand, compare with the judge, and track agreement over time. A judge that drifts, or that prefers longer answers, will mislead a dashboard as confidently as any other bug. Use judges to rank runs for human review and to track trends, and keep human labels as the ground truth that evaluation depends on.

Prefer signals tied to real outcomes over proxies. A downstream system recording that a ticket was reopened is stronger evidence than a thumbs-up, which is sparse and biased toward extreme experiences. Where only proxies exist, say so on the dashboard.

### Outcome latency and backfill

Quality signals often arrive late. A rating may come minutes later, a reopened ticket days later, a chargeback weeks later. Record outcome latency, the interval between the agent finishing and the signal arriving, and design dashboards that backfill scores onto older traces instead of freezing them at the moment a run ended.

If dashboards do not backfill, the newest releases always look better than they are, because their bad outcomes have not arrived yet. A related bias appears when only a subset of runs ever receives a signal, for example runs that users bothered to rate. State the coverage next to every quality figure, and compare like with like by using the same maturity window when comparing versions.

For fast feedback, use leading indicators, such as a verifier result at the end of the run, and reconcile them against lagging ones as they arrive, so the team learns how well the fast signal predicts the slow one.

### The cost and risks of tracing itself

Tracing has costs. Synchronous export on the hot path adds latency, so buffer spans and flush asynchronously, and make sure a tracing outage can never fail a user request. A failure to write a span should degrade to a counter, not an exception.

Storing every payload for every run becomes expensive at volume. A common policy keeps full transcripts for failures, budget aborts, guard triggers, flagged runs and a random sample, and keeps only metadata for the rest. Decide the policy before launch, since transcripts that were never stored cannot be recovered. A tail-based approach, which decides what to keep after the run ends and its outcome is known, preserves the interesting runs and requires temporary buffering of everything.

Observability systems are also attack surface and an information store. They hold credentials in tool arguments, personal data in prompts and attacker text in tool results, so they deserve the same access control as the primary data stores they copy.

**Takeaway.** Attach quality signals to traces, backfill delayed outcomes, calibrate judges, export asynchronously and decide the retention policy before launch.

## Alerting on drift, loops and spend spikes

Agent-specific alerts watch behavior distributions and budgets, because the failures that matter rarely raise an error.

### Loop, spend and drift alarms

A loop alarm fires when a run issues the same tool call with the same arguments more than a few times, or when turns per run crosses a threshold. Loops are the cheapest failure to detect and among the costliest to miss. A spend alarm fires on per-run cost above a ceiling and on hourly or daily spend above a rolling baseline, and it can be enforced as a hard budget inside the harness as well as an alert.

A drift alarm watches distributions: turns per task, tool mix, refusal rate, answer length, share of runs ending by budget abort. A shift in any of them after a change deserves a look even if the success rate has not yet moved, because success is a lagging and noisy indicator while behavior distributions react immediately. Use a comparison against a trailing window or against the previous version's distribution, and expect seasonal patterns such as weekday and weekend task mix.

| Alarm | Signal | Typical trigger | First response |
|---|---|---|---|
| Loop | Repeated identical tool call, turns per run | Repeats above a small count, or turns above a ceiling | Inspect the trace, check the tool result that preceded the repeat |
| Spend | Cost per run, rolling spend | Per-run ceiling, rolling baseline exceeded | Identify tenant and prompt version, check for retrieval or retry growth |
| Drift | Turns, tool mix, refusals, length | Distribution shift after a deploy marker | Compare to the previous version, read a sample of changed runs |
| Error | Tool failure rate by tool | Sustained rise over baseline | Check the dependency, review retry behavior |
| Quality | Online judge or verifier score | Sustained drop with enough coverage | Review labeled samples, check judge calibration |

### Deploy markers and split charts

Tie every alert to a change. Record the model identifier, prompt version, tool schema version and relevant configuration on each trace, and chart metrics split by those fields, with deploy markers on the timeline. When a provider updates what a model alias points to, or someone edits a tool description, the split makes the cause visible within hours instead of weeks.

Record what the provider returned as well as what you requested. A response that reports the exact model used lets you detect an alias change that your own deployment history cannot show. Whether and how a provider exposes this is version-sensitive and should be checked.

Without version fields the same drift looks like inexplicable noise, and the team's response is to add retries and caution. With them, the response is a diff review.

### Paging discipline

Keep paging alerts rare. Paging on every slow run trains people to ignore the pager. Page on sustained breaches, budget exhaustion rates and safety-relevant events such as a guard bypass. Send single-run anomalies to a review queue that feeds the transcript habit above. Every alert should have a written first step and an owner, and alerts that fire without action should be tuned or removed in the next review.

Alerts for the safety layer deserve their own treatment: a spike in blocked tool calls or guard triggers may indicate an attack in progress or a prompt change that confused the model, and the responding team needs the security context (see Chapter 16).

**Takeaway.** Alert on loops, spend and distribution drift, tie every alert to version fields and deploy markers, and reserve paging for sustained or safety-relevant breaches.

## Debugging and triage workflow

A debugging workflow written down in advance turns instrumentation into an operational capability.

### From alert to labeled failure

When an alert fires, the on-call engineer opens the metric split to find the affected version, tenant or task type, opens two or three representative traces, and reads the transcript at the decisive span. Then they label the failure with the taxonomy, and choose between fixing forward and adding an evaluation case first. The labeling step matters: unlabeled fixes leave no trace of what class of failure occurred, and the team loses the ability to count.

Reproduce before changing anything. Replay the recorded inputs, including recorded tool results, against the current harness, so that a fix can be tested on the same evidence. Where replay cannot be exact, because tools have side effects or models are nondeterministic, say what differs and run several trials (see Chapter 13). Do not run replays against production side-effecting tools; use recorded or sandboxed versions.

Fix at the cause. A transcript that shows the model ignoring a result often traces to a tool that returned too much text or an unclear field, not to the prompt, and a prompt patch for a tool defect will fail again under a different phrasing.

### Closing the loop into evaluation

Every understood failure should either produce an evaluation case before the fix ships, or have a written reason why not. This is the connection between observability and the regression suite: production supplies the failures, triage selects and rewrites them as self-contained cases, and the suite guards against their return (see Chapter 13).

Track a few meta-metrics of the practice itself: time from alert to decisive turn, share of incidents that produced a case, share of reviewed runs with a label, and the count of failures in the "other" category. They show whether the machinery is used.

Finally, keep a one-page runbook. It lists the dashboards, how to find a trace by run id, how to open the replay, the taxonomy, who owns the paging alerts and how to escalate. Instrumentation nobody knows how to use is decoration.

**Takeaway.** Write the triage path down, reproduce on recorded evidence, fix at the cause, label every failure, and turn each understood failure into an evaluation case.

## Design decisions and trade-offs

| Decision | Options | Choose when | Cost or risk |
|---|---|---|---|
| What to store per run | Metadata only; full transcripts for flagged runs plus sample; full transcripts for all | Flagged plus sample at moderate volume; all when volume and policy permit | Storage and privacy exposure grow with content kept; missing content cannot be recovered |
| Tracing standard | Vendor SDK; OpenTelemetry with own attribute names; OpenTelemetry with published conventions | Open standard when other systems already use it; own names behind a mapping while conventions are unsettled | Vendor lock in versus churn from changing conventions |
| Where to keep payloads | Span attributes; span events; separate blob store | Blob store with hashes when content is large or sensitive | Extra lookup step; more systems to secure |
| Export path | Synchronous; asynchronous buffered | Asynchronous in all user-facing paths | Buffered spans can be lost on a crash |
| Retention decision time | Head sampling at start; tail sampling at end | Tail sampling when interesting runs are rare and buffering is affordable | Tail sampling needs temporary storage and more machinery |
| Quality signal source | User ratings; downstream outcomes; verifier; online judge | Verifiers and downstream outcomes first; judges for ranking | Ratings are sparse and biased; judges drift and need calibration |
| Alert routing | Page; ticket; review queue | Page only sustained and safety-relevant breaches | Over-paging causes fatigue; under-paging delays response |
| Replay environment | Live tools; recorded tool results; sandbox | Recorded or sandbox for anything with side effects | Recordings go stale and can mask tool changes |

The hardest call is how much content to keep. Full capture maximizes diagnostic power and maximizes exposure: every stored prompt is a record of user data and of any secret that passed through a tool. Minimal capture protects privacy and leaves incidents unexplainable. A defensible middle is to capture everything transiently, redact at write time, keep full content for runs that fail, abort, trigger guards or are sampled, and keep metadata for the remainder, with a short retention for content and a longer one for metadata. The policy should be written, reviewed with privacy and security owners, and revisited after the first serious incident, because that incident will show which fields were missing.

## Failure modes

### Failure: Logging only the final answer

**Symptom.** The team can see that runs failed and cannot see where. Incident reviews end with a guess and a prompt tweak.
**Cause.** Intermediate model calls, tool arguments and tool results were never recorded, so there is nothing to inspect.
**Fix.** Capture every step from the first deployment, as structured records linked by a run id, and rebuild the review habit around them.
**Detect it with.** A test that picks a random production failure and checks whether its decisive turn can be reconstructed from stored data.

### Failure: Averages as the headline

**Symptom.** Dashboards show a healthy mean latency and cost while users complain about stuck tasks and the bill grows.
**Cause.** A small share of looping or retrying runs dominates the tail and spend, and the mean hides them.
**Fix.** Report p50, p95 and per-run maxima, track cost per successful task, and alert on loops and per-run ceilings.
**Detect it with.** A comparison of the mean against the 95th percentile and the share of total spend contributed by the top few percent of runs.

### Failure: Payloads in indexed attributes

**Symptom.** Storage costs jump, queries slow down, and sensitive text appears in dashboards visible to broad audiences.
**Cause.** Full prompts and tool results were placed in span attributes that are indexed and widely readable.
**Fix.** Keep attributes small, move content to a restricted store referenced by hash, and redact at capture time.
**Detect it with.** A scan of attribute sizes and a pattern search for personal data and secrets in indexed fields.

### Failure: Broken trace propagation

**Symptom.** Multi-agent runs appear as several unrelated fragments, and the cost of a task is understated because subagent spend is missing.
**Cause.** A subagent call, protocol server, queue or background job dropped the run id or trace context.
**Fix.** Pass the run id explicitly where context cannot propagate, test for a single root in CI, and fix links as soon as they appear.
**Detect it with.** A test asserting that every span of a representative multi-agent run shares one root, and a production check for spans with no parent that are not roots.

### Failure: Dashboards nobody opens

**Symptom.** Metrics exist and no one acts on them. A regression is found by a customer before anyone on the team sees the chart.
**Cause.** No owner and no review cadence, so views decay and alerts are ignored.
**Fix.** Assign a weekly transcript review and a metric owner, tie each finding to an eval case or a fix, and delete views that no one uses.
**Detect it with.** View counts per dashboard, time from the start of a regression to its first human review, and the share of alerts that led to action.

### Failure: Frozen quality scores

**Symptom.** Each release looks better than the last on the quality dashboard, while support volume rises weeks later.
**Cause.** Quality signals arrive late, and recent runs are scored before their bad outcomes are known.
**Fix.** Backfill scores onto older traces, compare versions at the same maturity window, and show signal coverage.
**Detect it with.** A plot of a version's quality score against the age of its runs, which should rise or fall as late signals arrive.

### Failure: Tracing that breaks the product

**Symptom.** Latency rises or requests fail during an observability backend outage.
**Cause.** Span export runs synchronously on the request path and exceptions from the exporter propagate to the user.
**Fix.** Buffer and export asynchronously, bound the buffer, drop spans with a counter on overflow, and wrap exporter errors.
**Detect it with.** A fault-injection test that makes the backend unavailable and checks that user requests succeed within normal latency.

## Pre-flight checklist

- [ ] Can an on-call engineer, given only a run id, open the complete ordered record of model calls, tool calls, arguments and results for that run?
- [ ] Does one run id appear on every span, log line and downstream request, including subagents and tool servers, and is that asserted in a CI test?
- [ ] Does every model span record model identifier, prompt version, tool schema version, token counts, stop reason and the tools offered?
- [ ] Is the context given to the model recorded by hash and length for each injected component, with content stored once in a restricted store?
- [ ] Are prices kept in a versioned table, and is cost reported per run, per step and per successful task?
- [ ] Are latency percentiles reported per step and per run, with model time, tool time and waiting separated?
- [ ] Is there a replay view that reaches the decisive turn in under a minute, and does it open evaluation transcripts as well?
- [ ] Is there a written weekly review of a random sample and a worst-case sample, using a short failure taxonomy with an owner?
- [ ] Is sensitive data redacted at capture, access to transcripts role-restricted and logged, and retention set by a written policy?
- [ ] Are quality signals joined to traces, with backfill for delayed outcomes and stated coverage?
- [ ] Do loop, spend and drift alerts exist, each with an owner, a written first step and a version split, and is paging limited to sustained or safety-relevant breaches?
- [ ] Does a tracing outage degrade to dropped spans, verified by a fault-injection test, and does every understood production failure produce an eval case or a written reason?

## Worked example

A company runs an internal procurement agent that answers questions about contracts and drafts purchase requests. After a release that updated a retrieval tool description, finance asks why the monthly bill is growing faster than usage. Success ratings in the weekly report are flat, and no alert has fired.

The on-call engineer starts at the metric layer. Cost per run, split by prompt version and tool schema version, shows that runs on the new tool schema cost noticeably more, and that the increase is concentrated in a single task type, contract lookups. Median latency is nearly unchanged, but the 95th percentile has risen, which fits a minority of runs doing much more work. Turns per run, a drift metric that nobody had alerted on, shows a longer tail starting at the deploy marker.

Next she opens three of the most expensive traces. In each, the retrieval span appears four to six times, with nearly identical queries, and each retrieval result adds a large block of text to context, so every later model call is larger. The decision context recorded on the model spans shows that the same passages were injected repeatedly. She opens the transcript at the second retrieval and finds the cause: the new tool description says that results are "possibly incomplete," and the model, reading that, searches again with a slight rephrase each time, never settling. The result also lacks a field that says whether more results exist, so the model has no way to decide it has enough.

She labels the failure as a loop caused by an ambiguous tool contract. The fix is at the tool: the description states what completeness means, the result includes a count and a flag for truncation, and the harness gets a per-task retrieval budget with a message that tells the model it has reached it. Before shipping, she adds three regression cases from the traces, with a property check that the same retrieval query is not issued more than twice, and a process budget on turns (see Chapter 13). She reruns the task set on the old and new versions with five trials each, compares cost per successful task and finds that cost falls to near its earlier level, while pass rates on the task set are unchanged within measured noise.

Then the process changes. A loop alarm on repeated tool calls and a spend alarm on per-run cost are added, both split by tool schema version. Tool description edits now trigger the smoke evaluation set. The weekly review adds a rule that the five most expensive runs of the week are read by a rotating engineer. Three weeks later the alarm fires on a different tool, and the same workflow, ending with an eval case, resolves it in an afternoon.

## The human mirror

The nearest human counterpart is metacognition, the ability to monitor one's own thinking and judge how well one is doing, together with the calibration of confidence against actual performance. People who study well do not only practice; they check what they know against feedback and notice where their sense of mastery is wrong. An observability stack does this for an agent from the outside: the agent has no reliable running sense of whether it is looping or drifting, and the team supplies that monitoring through traces, budgets and alerts. A related node is feedback, whose value depends on being specific and timely, and the delayed outcome signals discussed above are the same problem seen from the other side: feedback that arrives late must be matched back to the action that caused it, or it teaches nothing. The designer should take two points. First, build monitoring that does not rely on the system noticing its own failure, and give it measures independent of its own account of success. Second, make feedback specific enough to locate the decisive step, and keep the delay between action and feedback visible.

**Where the analogy stops.** A person's self-monitoring is internal and imperfect, whereas an agent's record is exact but external, and the agent does not carry insight from reviewing it unless the lesson is written into prompts, tools or evaluation cases. Reviewing a trace changes the team, not the agent.

## What is settled and what is not

Settled:

- Agents need step-level records of model calls, tool calls and results, because failures live in intermediate decisions.
- A run maps well onto a trace of spans, with one run id propagated through every component.
- Cost and latency should be attributed per step, reported as percentiles, and joined to quality signals.
- Transcripts are sensitive data and need redaction, access control and a retention policy.
- Loop, spend and drift alerts are standard, and they should be tied to version fields.

Contested or evolving:

- Which attribute names and conventions will stabilize for generative AI telemetry, and how much content belongs in standard events.
- How much to rely on online automated judges for production quality tracking, and how often to recalibrate them.
- Whether tail sampling, head sampling or full capture is the better default for transcripts at scale.
- How to trace systems in which subagents and tool servers belong to other teams or vendors.

Version-sensitive:

- Which token, cache and model-identifier fields a given provider returns in responses, and under what names.
- The state of OpenTelemetry semantic conventions for generative AI, which have been changing.
- The capabilities of any specific tracing or evaluation product, including replay, search and retention features.

## Key terms

- **trace**: the complete record of one agent run, made up of nested spans.
- **span**: a timed unit of work inside a trace, with attributes and a parent span.
- **run id**: an identifier propagated through every span, log line and downstream call so that one run reads as one tree.
- **decision context**: the record of what the model was given at a step, including offered tools, prompt version and injected content.
- **session replay**: a view that renders a stored run as a conversation with tool calls and timings.
- **failure taxonomy**: a short list of labeled failure types used to count and prioritize fixes.
- **cost per successful task**: total spend divided by the number of runs judged successful.
- **critical path**: the chain of spans that determines the wall-clock duration of a run.
- **outcome latency**: the delay between a run finishing and its quality signal arriving.
- **drift**: a shift in behavior distributions such as turns, tool mix or refusals, often after a change.
- **loop alarm**: an alert that fires when a run repeats the same tool call or exceeds a turn ceiling.
- **tail sampling**: deciding which traces to keep after a run ends, when its outcome is known.

## Echo questions

1. **Why are metrics alone not enough to debug an agent?** Metrics show that behavior changed and by how much, but only traces and transcripts show which step failed and what the model saw when it chose wrongly.
2. **Why record the decision context on each model span?** Without knowing which tools, prompt version and injected content the model was given, a wrong decision cannot be classed as a model error or an input error.
3. **Why must quality dashboards backfill scores onto older traces?** Outcomes arrive late, so freezing scores at run end makes the newest releases look better than they are.
4. **What should a tracing failure do to a user request?** Nothing: export must be asynchronous and bounded so that a backend outage degrades to dropped spans and a counter, never a failed request.
