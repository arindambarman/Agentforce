# Chapter 18: Cost and latency engineering

## Before you read

Estimate, for one of your agent tasks, what fraction of the input tokens in a typical run are re-sent unchanged from earlier turns, and which single change you believe would cut the bill most. Then predict whether trimming your system prompt, or removing one avoidable turn from each task, would save more.

## Why this matters

Agents spend money and time differently from single model calls. A single call has one input and one output. An agent run has many turns, and each turn re-sends the whole history, so input tokens grow with every step while the useful new content per step stays small. Output tokens are fewer but are generated one after another, so they set the pace of the response. Tools add waiting time that no model change can remove. The result is a cost and latency profile dominated by structure, namely how many turns a task takes and how much of each turn is repeated, and only secondarily by how long any one prompt is.

The characteristic mistake is to optimize the visible part. A team trims its system prompt, saves a sliver of cost, and finds the bill barely moved, because the dominant cost was a long stable prefix re-read at full price on every turn plus avoidable turns in each task. The levers that matter are usually turn reduction, cache-friendly layout, matching model size to step difficulty, parallelism and asynchronous execution, and these are all architectural choices rather than wording tweaks.

There is also a discipline problem. Cost can always be cut by cutting quality, and without an evaluation gate the cut is invisible until customers notice. The working rule of this chapter is that a lever is accepted only if cost per successful task falls and the evaluation suite from Chapters 12 and 13 stays within an agreed tolerance. Measuring cost per call or per token, rather than per success, rewards models and prompts that fail cheaply.

In this chapter:

- A cost model for agent runs, and why turns and input re-reading dominate.
- How latency decomposes, and which parts users actually feel.
- Prompt caching, the prefix rule, and how layout and compaction interact with it.
- Routing and cascades across model sizes, and how to price them honestly.
- Turn reduction through better tools, batching and parallel calls.
- Asynchronous and batch execution, budgets, ceilings and per-tenant accounting.
- The optimization ledger: a method for changing one lever at a time under an eval gate.

Context growth and compaction are developed in Chapter 4, tool design that removes turns in Chapter 5, the loop mechanics in Chapter 3, trace data for cost attribution in Chapter 14, durable limits in Chapter 15, and the release gates that guard quality in Chapter 13.

## A cost model for agent runs

Before optimizing, the cost of a run needs a model simple enough to reason with and accurate enough to point at the right lever.

### The sum over turns

The cost of a run is the sum over turns of input tokens priced at the input rate, output tokens priced at the output rate, and the time spent in tools. Write it as a loop. At turn t the input is the stable prefix P plus the history H(t) accumulated so far plus any new tool result. The output is a short action or a final answer. Because H(t) includes everything before it, the total input across a run of N turns grows roughly with the square of N when each turn adds a similar amount, not linearly. A run that takes twice as many turns can therefore cost noticeably more than twice as much in input.

```python
def run_cost(prefix, per_turn_added, out_per_turn, turns,
             in_rate, out_rate, cached_in_rate=None):
    total = 0.0
    history = 0
    new = per_turn_added + out_per_turn  # appended after every turn
    for t in range(turns):
        in_tokens = prefix + history
        if cached_in_rate is None or t == 0:
            # first turn has nothing cached yet
            total += in_tokens * in_rate
        else:
            # earlier prefix and history are reusable, only the newly
            # appended part is billed at the full input rate
            total += (in_tokens - new) * cached_in_rate
            total += new * in_rate
        total += out_per_turn * out_rate
        history += new
    return total
```

The sketch is deliberately crude. It ignores minimum cache prefix lengths, cache write premiums and expiry, all of which are provider-specific, but it shows the two structural facts: input grows with turns, and the repeated part is a candidate for discounting.

### Where the money goes in practice

In many agents with long system prompts, many tool definitions and multi-turn runs, input tokens are the largest line item and output tokens the second, but this should be checked against the actual bill. Output tokens are typically priced higher per token than input tokens, so a verbose model can make output a large share even though the count is smaller. Reasoning or thinking tokens, where a model produces them, count as output and can dominate in hard steps; check how a provider bills them rather than assuming.

The practical consequence is an ordering of leverage. First, the number of turns, because each avoided turn removes a model round trip and every token re-read after it. Second, prefix reuse, because the stable material is re-read every turn. Third, model choice per step. Fourth, batching and asynchronous execution for work nobody is waiting on. Last, token trimming, which often yields the least and carries the most risk of breaking behavior.

### Unit economics: cost per successful task

The meaningful unit is cost per successful task, not cost per call or per token. A cheaper model that fails more often or needs extra turns may cost more per success than the larger model it replaced. Include retries, escalations, human review time for gated actions, and the cost of failed runs that must be redone. Track the distribution, not only the mean: a long tail of runaway runs can dominate spend while the median looks healthy.

Attribute cost by span from traces: system prompt, tool schemas, history, retrieved context and tool results each contribute tokens. The attribution tells you whether the bill is a prefix problem, a history problem or a tool-result problem, and these have different remedies. Without it the optimization is guesswork and tends to go after whatever is easiest to edit.

**Takeaway.** Agent cost is a sum over turns that grows faster than linearly in turn count, so measure cost per successful task, attribute it by span, and optimize turns and prefix reuse before trimming tokens.

## Latency: what users feel

Latency is not one number, and the parts users notice are not the parts that are easiest to shorten.

### Decomposing latency

A response has three components. Time to first token covers network, queueing at the provider, input processing and the start of generation. Generation time grows with output length, because tokens are produced sequentially. Tool and queue time covers everything the harness waits on: network calls, database queries, retrieval, code execution and any human pause. In an agent run these repeat per turn, so total latency is the sum across turns of all three.

Users feel the first and the last most. A long silence before anything appears reads as failure, and a long tail after the apparent answer reads as slowness. Total wall-clock time matters for batch consumers and for tasks, but for interactive use the perceived shape of the wait matters as much as its length.

### Streaming, progress and perceived latency

Streaming the answer as it is generated, and showing progress such as which tool is running or which stage the task is in, reduces perceived latency without changing total time. The harness can emit structured progress events at each tool boundary, which also gives the user something to cancel. For multi-step runs, a short plan or status line early in the run converts a blank wait into a visible process.

Streaming interacts with other design choices. Structured outputs that must validate before use cannot be consumed until complete, so streamed partial JSON needs tolerant parsing or the interface must stream a separate human-readable channel. Guardrail checks that must run on the full output delay the first visible token unless they are applied incrementally, which is a trade-off between safety and responsiveness to be made consciously.

### Cutting the sequential chain

Latency falls when sequential dependencies fall. Run independent tool calls in parallel in the harness, issuing them in one step where the model proposes several calls. Start cheap, predictable steps such as retrieval before the model asks for them, using speculation where wasted work is acceptable and clearly bounded. Warm connections, reuse HTTP sessions and keep frequently needed data cached close to the harness. Put timeouts on slow tools and decide in advance whether a partial answer is acceptable when one source is late.

Choose output formats that keep generations short, and avoid asking the model to restate large inputs it could reference by identifier. A model that copies a long document back verbatim spends output tokens, which are slow and expensive, on content the harness already holds. Ask for edits, identifiers or diffs instead.

```mermaid
flowchart LR
    U[User request] --> Q[Queue and network]
    Q --> M1[Model turn 1]
    M1 --> T1[Tool A]
    M1 --> T2[Tool B]
    T1 --> M2[Model turn 2]
    T2 --> M2
    M2 --> F[Final answer streamed]
```

In the diagram, tools A and B run in parallel, so the wait is the slower of the two rather than their sum, and the final answer streams rather than arriving at the end.

**Takeaway.** Decompose latency into first token, generation and tool time, stream and show progress for perceived speed, and shorten the real chain through parallel calls, speculation and short outputs.

## Prompt caching and cache-friendly layout

Caching makes the repeated part of the input cheaper and faster, but only if the prompt is laid out so that the repeated part is an exact prefix.

### The prefix rule

Prompt caching lets a provider reuse computation for a repeated prefix of the input. In most implementations the rule is simple and strict: only an exact, contiguous prefix is reusable, so anything that changes early in the prompt invalidates reuse for everything after it. The details differ by provider and change over time, including minimum prefix lengths, how cache points are declared or detected, cache lifetime, whether writes carry a premium, and the discount on reads. Read the current documentation and measure rather than relying on remembered numbers.

An agent loop is naturally cache-friendly when history only grows by appending. Each turn's input is the previous turn's input plus a little more, so almost all of it is a repeated prefix. The prefix rule is violated by actions that rewrite earlier content: editing an old message, reordering tools, trimming or summarizing history, or inserting variable text near the top.

### Layout from stable to volatile

Layout follows from the rule. Place the stable material first: system prompt, tool definitions, policies and few-shot examples. Place slowly changing material next, such as a per-user profile or the retrieved document set for a session. Place volatile material last: conversation turns and the latest tool results. Avoid anything that varies per request near the top, such as timestamps, request identifiers, random ordering of tools or nondeterministic serialization of schemas. Each silently breaks reuse and shows up only in the bill.

A related trap is templating. A system prompt assembled from a template with the current date in its first line is a different string every day or minute. Move such values to a late message, or round them to a coarse granularity. Similarly, serialize tool schemas with a stable key order and a stable tool order.

### Compaction versus caching

Context compaction, covered in Chapter 4, rewrites the history to keep it within limits and relevant. Rewriting the prefix forfeits the cache for everything after the rewrite, so compaction has a cost. Compacting a little every turn is the worst pattern, because it invalidates the cache each time. Compact in occasional large steps, at natural boundaries, and measure the hit ratio before and after.

Provider usage fields report how many input tokens were read from cache. Put those in traces and chart the hit ratio per workload. A prompt change that improves quality but halves the hit ratio may be a net loss, and the cache numbers make that visible.

### Lifetime and traffic shape

Cached prefixes expire after a period of disuse that the provider documents. Bursty traffic benefits, because the prefix is warm; sparse traffic may pay to rebuild the prefix on each request. For a low-volume agent, a stable prefix still helps within a single run, where consecutive turns arrive close together, even if reuse across runs is rare. Some teams keep prefixes warm with periodic requests; whether that pays depends on pricing and traffic and should be computed, not assumed.

Multi-tenant systems face a choice between a shared prefix across tenants, which raises hit rates, and tenant-specific content early in the prompt, which lowers them. Place tenant-specific content after the shared part. Also consider the security side: whether cached content could be exposed across tenants is a provider-level property to verify, and shared prefixes should contain nothing tenant-private.

**Takeaway.** Caching only reuses an exact prefix, so order the prompt from stable to volatile, keep early content byte-stable, compact rarely and in large steps, and verify hit ratios from usage fields.

## Routing, cascades and model choice

Not every step needs the strongest model, but routing is only a saving when the difficulty signal is trustworthy and the whole cost is counted.

### Routing by step and by task

Classification, extraction from clean text, formatting, simple tool selection and summarization of short inputs often work on smaller, faster models. Planning, ambiguous judgment, long-horizon reasoning and final synthesis may not. **Routing** assigns a model per step or per task by difficulty. In an orchestrator-worker design, workers doing narrow, well-specified subtasks are natural candidates for smaller models while the orchestrator keeps the stronger one; Chapter 11 discusses the delegation structure.

The difficulty signal can come from task metadata, simple features such as input length or domain, a cheap classifier, or a past-outcome table keyed by task type. Whatever the source, validate it against labeled outcomes. A router that misclassifies hard tasks as easy sends them to a model that fails, and the failure is paid for twice if there is a retry on the larger model.

### Cascades and verifiers

A **cascade** tries a cheaper model first and escalates when a check fails: low confidence, a failed schema validation, a verifier rejection, or a disagreement between two cheap attempts. The economics depend on the escalation rate. If the cheap model succeeds on a share s of tasks, with cost c_small, and the large model costs c_large, expected cost is c_small plus (1 minus s) times c_large, plus the cost of the verifier on every task, where s counts only the tasks the verifier accepts and the verifier is assumed to be right. The saving is positive only when s is high enough and the verifier is cheap and reliable.

The verifier is the weak point. A check that is reliable on the strong model's mistakes may be unreliable on the cheap model's, which err in different ways. If the check is weak, silent errors ship at a lower price. Prefer verifiers grounded in something checkable: schema validity, a test run, a retrieval match, a numeric reconciliation. Chapter 10 covers evaluator loops and their limits.

```mermaid
flowchart TD
    A[Task] --> B[Small model attempt]
    B --> C{Verifier passes}
    C -- yes --> D[Return answer]
    C -- no --> E[Large model attempt]
    E --> F{Verifier passes}
    F -- yes --> D
    F -- no --> G[Human or fail safe]
```

### Measure by slice, count the whole bill

Evaluate every routed path on the eval suite by task slice. An average can hide a collapse on one hard category, and the hard categories are often the ones that matter most. Account for added latency: escalated tasks wait for both attempts. Account for prompt compatibility too: a prompt tuned for one model may behave differently on another, so routing multiplies the test surface, and each route needs its own eval results.

A smaller model may follow long instructions or recover from tool errors less well, which can add turns and erase the per-token saving. The comparison is always cost per successful task on the same eval set. Where a smaller model is competitive on a step, the saving is real; where it needs scaffolding or extra turns, check that the scaffolding cost is included.

### Other model-level levers

Several smaller levers exist. Limit the maximum output length so runaway generations cannot occur. Control reasoning effort or thinking budget where the provider offers such a setting, matching it to step difficulty rather than leaving it at a maximum. Consider fine-tuned or distilled smaller models for a narrow high-volume step once the task is stable and the eval suite is strong enough to validate the swap, accepting the maintenance burden of retraining as the underlying models change. Availability, features and pricing of all of these are version-sensitive.

**Takeaway.** Route by validated difficulty signals and cascade only with a verifier that is reliable on the cheap model's errors, then judge every path by cost per success on task slices.

## Removing turns and moving work off the critical path

The largest savings usually come from avoiding whole model round trips, and from not making users wait for work they do not need to wait for.

### Turn reduction through better tools

Read transcripts and look for turns spent discovering information that could have been supplied. A tool that returns an identifier the model must then look up again. A search that needs three calls to find a record. An error message that does not say how to fix the call. A listing tool that returns names and forces a second call for details. Each of these is fixed in the tool, as Chapter 5 argued, not in the prompt.

Tool changes that cut turns include returning richer results with identifiers included, accepting a batch of identifiers in one call, adding filter and sort parameters so the first query is precise, offering a composite operation for a sequence that always occurs together, and writing errors that state the corrected call. Tool result size matters in both directions: results that are too thin cause follow-up calls, and results that are too large inflate every later turn's input. Return what the next decision needs, with a way to fetch more.

### Parallel calls and workflow structure

Where the model proposes several independent calls, the harness should run them concurrently and return all results together, saving both round trips and wall-clock time. Where a task has a fixed shape, encode it as a workflow, as in Chapter 9, so that predictable steps run in code without a model deciding each one. A model that repeatedly decides the same obvious next step is paying a turn for nothing. Hybrid designs use deterministic steps for the known skeleton and an agent for the open-ended part.

Turn budgets also reduce cost by bounding the tail. A run that wanders for fifty turns because it is stuck is expensive and unlikely to succeed. A reasonable step ceiling, with progress checks and a clean failure or escalation when it is hit, trades a small loss of rare long successes for protection against runaway cost. Set ceilings from the observed distribution of successful runs, not by guess.

### Batch, asynchronous and offline work

Work nobody is waiting on should not run at interactive priority. Many providers offer batch interfaces that process requests asynchronously at a lower price in exchange for slower turnaround, subject to terms and limits that change. Good candidates are nightly summarization, backfills, bulk classification, enrichment and evaluation runs. Poor candidates are steps inside a user-facing loop.

Evaluation suites from Chapters 12 and 13 are a natural batch workload. Running hundreds of trials interactively is slow and costly, and moving them to batch makes the optimization loop itself cheaper. Keep a small interactive smoke set for fast feedback and run the full suite asynchronously before release.

Restructure user-facing tasks to split off work that can be deferred: acknowledge the request, do the critical part synchronously, and complete enrichment, indexing or follow-up asynchronously with a notification. This changes the product contract, so agree it with the product owner, since a user may expect completion rather than acknowledgment.

**Takeaway.** Remove turns by improving tools, batching and parallelizing calls, encoding fixed skeletons as workflow, bounding runaway tails, and moving work nobody awaits to batch or asynchronous paths.

## Budgets, accounting and the optimization ledger

Optimization needs guardrails that keep gains from eroding and a method that keeps changes honest.

### Budgets and ceilings

Set budgets at several levels: tokens or cost per run, turns per run, wall-clock per run, spend per user per day, spend per tenant per month. When a ceiling is reached, the behavior should be defined: stop and report, degrade to a cheaper path, or ask a person. Budgets protect against runaway loops, abuse, and a single pathological input. They should also be sensitive to the context window and to tool result sizes, since an unexpectedly large result can inflate every later turn.

Cost controls are also a security property. An attacker, or a bug, that induces long loops or large outputs can run up spend, which is a denial-of-wallet risk (see Chapter 16 for the wider threat model). Rate limits and per-identity quotas belong in the harness, enforced in code.

Budgets interact with durability. A run resumed after a crash should carry its consumed budget with it, recorded in the run log, so resumption does not reset the allowance. Chapter 15 describes the run record that makes this straightforward.

### Per-tenant and per-feature accounting

Cost visibility by tenant, feature, agent, step and model turns an invoice into a diagnosis. Tag each model call with the tenant, task type and run identifier at the point of the call, and aggregate in the trace store from Chapter 14. The aggregate shows which feature is expensive, which tenants are outliers, which steps dominate. It also supports pricing decisions: a feature whose cost per task exceeds its revenue is a product problem, not a prompt problem.

Report percentiles and tails. The ninety-fifth and ninety-ninth percentile runs often account for a disproportionate share of spend, and their traces explain why. Review the most expensive runs of the week as a routine, the way outage reviews are routine.

### The ledger method

The deliverable of an optimization effort is a ledger. For each lever, record the change, the hypothesis, the measured effect on cost per task and on latency percentiles, the eval result before and after, and the decision. Change one lever at a time on a fixed task set with repeated trials, because variance from model nondeterminism and provider load can swamp small effects. A cost drop of a few percent on a single run is noise until it repeats.

Order the levers by expected return and by risk. Turn reduction and cache layout rarely hurt quality and often pay most, so they go first. Routing and compaction can change behavior, so each is gated by evals and rolled out gradually. Prompt trimming comes last, since it is cheap to try and rarely large. A concrete target helps: for example, halve cost per successful task with no more than a stated drop on the eval suite, and stop when the target is met or when gains no longer justify the risk.

| Lever | Typical effect | Quality risk | Check before accepting |
|---|---|---|---|
| Remove avoidable turns | Fewer round trips and fewer re-read tokens | Low | Eval pass rate unchanged, turn counts down |
| Cache-friendly layout | Lower input cost, lower time to first token | Low | Cache hit tokens up in usage fields |
| Parallel tool calls | Lower wall-clock time | Low | Results ordering and error handling correct |
| Routing and cascades | Lower cost per easy task | Medium | Slice-level evals and verifier reliability |
| Compaction | Smaller context, lower cost in long runs | Medium to high | Long-task evals and cache hit ratio |
| Batch and async | Lower price for deferred work | Low, but changes contract | Product agreement on turnaround |
| Prompt trimming | Small token saving | Medium | Full eval suite |

### Regression guards

Gains erode. A new tool schema, a longer system prompt, an added instruction or a changed template can silently double cost. Add cost and latency to the release gate from Chapter 13: track cost per task and turn counts on a fixed task set in continuous integration, and fail or flag changes that exceed a tolerance. Alert in production on cost per task, cache hit ratio and tail latency, with the same seriousness as error rate.

**Takeaway.** Bound spend with budgets that survive resumption, account cost by tenant and step, change one lever at a time under an eval gate, and guard the gains with release checks and alerts.

## Design decisions and trade-offs

| Decision | Options | Choose when | Cost or risk |
|---|---|---|---|
| Model per step | One strong model, per-step routing, cascade with verifier | Per-step routing when difficulty is predictable, cascade when a reliable verifier exists, single model when simplicity and quality dominate | Routing multiplies test surface, weak verifiers ship silent errors |
| Caching strategy | No special layout, stable-first layout, deliberate keep-warm | Stable-first layout always, keep-warm only if computed savings exceed warm-up cost | Over-engineering prompt assembly, cache lifetime assumptions break when pricing changes |
| Context management | Append only, frequent trimming, occasional large compaction | Append only while within limits, large compaction at boundaries when limits approach | Frequent trimming destroys cache and may lose facts, compaction can drop details |
| Turn limit | None, fixed ceiling, adaptive with progress check | Fixed ceiling from observed successful-run distribution, adaptive for heterogeneous tasks | Low ceilings cut rare long successes, no ceiling invites runaway cost |
| Execution mode | Interactive, asynchronous with notification, batch | Interactive for user-facing steps, asynchronous for follow-up work, batch for offline jobs | Changes user expectations, batch turnaround can be long |
| Latency strategy | Stream only, parallelize, speculate | Stream always, parallelize independent calls, speculate when the wasted work is cheap and bounded | Speculation burns tokens when wrong, parallelism needs careful error handling |
| Cost visibility | Total bill, per feature, per tenant and step | Per tenant and step once more than one feature or tenant exists | Tagging effort and storage, privacy considerations for tenant data |
| Reasoning effort | Fixed high, fixed low, per step | Per step where difficulty varies and the provider exposes a control | Under-thinking on hard steps, tuning per model version |

The hardest call is how far to push model routing. It offers the largest per-token saving, and it is also the lever most likely to degrade quality quietly, because the cheap path is exercised on tasks the router believes are easy and the router is itself imperfect. Teams under cost pressure adopt it early and measure late. The safer order is to exhaust turn reduction and cache layout first, which carry little quality risk, then introduce routing for one well-understood high-volume step with a verifier grounded in checkable facts, and extend only when slice-level results hold across several release cycles. When models change, the routing evidence expires with them, so schedule a rerun of the route evaluations with each model update.

## Failure modes

### Failure: Optimizing the wrong thing
**Symptom.** A prompt rewrite cuts system prompt length by a third and the bill barely changes.
**Cause.** The cost is dominated by turn count and by re-reading a long history and large tool results, which the edit did not touch.
**Fix.** Attribute cost by span first, then target turns, prefix reuse and tool result size before wording.
**Detect it with.** Trace-based cost breakdown by prompt section, tool schema, history and tool results, plus turn count distributions.

### Failure: Cache silently broken
**Symptom.** Cost jumps after a harmless-looking release while quality stays the same.
**Cause.** A timestamp, a request identifier, a reordered tool list or a nondeterministic serialization entered the early prompt, so the prefix differs on every request.
**Fix.** Keep early content byte-stable, move variable values late, sort and serialize schemas deterministically, and add a layout test.
**Detect it with.** Cache hit ratio per workload from usage fields, with an alert on drops, and a test that renders the prompt twice and compares prefixes.

### Failure: Cheap path ships silent errors
**Symptom.** Cost per task falls and support complaints or downstream corrections rise weeks later.
**Cause.** A cascade or router sends hard cases to a small model, and the verifier cannot recognize that model's characteristic mistakes.
**Fix.** Ground verifiers in checkable facts, evaluate by slice, sample cheap-path outputs for human audit, and widen escalation until slice results hold.
**Detect it with.** Slice-level eval results, escalation rate trends and periodic audit of accepted cheap-path outputs.

### Failure: Runaway loop spend
**Symptom.** One user or task consumes a large share of the daily budget through dozens of turns, or a loop of retries.
**Cause.** No turn or budget ceiling, a tool returning errors that the model retries without progress, or retry layers multiplying.
**Fix.** Set turn, cost and wall-clock ceilings with defined stop behavior, detect repeated identical calls, and enforce per-identity quotas.
**Detect it with.** Percentile and top-N cost reports per run and per user, with alerts when a single run exceeds a multiple of the median.

### Failure: Compaction churn
**Symptom.** Long runs are expensive despite aggressive summarization, and late-run quality drops.
**Cause.** History is trimmed or summarized every turn, invalidating the cache each time and dropping details the task later needs.
**Fix.** Compact rarely and in large steps at natural boundaries, preserve key facts explicitly, and evaluate long tasks after the change.
**Detect it with.** Cache hit ratio versus turn index, and long-task eval results before and after compaction changes.

### Failure: Latency from serial tool chains
**Symptom.** Users wait long for tasks whose tools could have run together, and time is dominated by tool waiting.
**Cause.** The harness executes proposed calls one at a time, or the model is not encouraged to issue independent calls together, and no timeouts bound slow sources.
**Fix.** Execute independent calls concurrently, set timeouts with partial-result policy, and provide batch-capable tools.
**Detect it with.** Trace timelines showing sequential spans that have no data dependency, and tool latency percentiles.

### Failure: Savings that erode
**Symptom.** A good optimization result decays over months back to the old cost.
**Cause.** No regression guard, so prompt growth, extra tools and model changes accumulate unnoticed.
**Fix.** Add cost per task, turn count and hit ratio to release gates and production alerts, and rerun the ledger after model changes.
**Detect it with.** Trend charts on cost per successful task and a continuous integration check against a fixed task set.

## Pre-flight checklist

- [ ] Cost per successful task, not per call or token, is measured and reported with percentiles.
- [ ] Cost is attributed by span so that prefix, history, tool results and output are separately visible.
- [ ] The prompt is ordered stable first and volatile last, with no timestamps or identifiers in early content.
- [ ] Cache hit tokens are read from provider usage fields, charted per workload and alerted on drops.
- [ ] Tool schemas and tool order are serialized deterministically across requests.
- [ ] Every routed or cascaded path has slice-level eval results and a verifier grounded in checkable facts.
- [ ] Turn, cost and wall-clock ceilings exist, with defined behavior when reached and budgets that persist across resumption.
- [ ] Independent tool calls run in parallel, and slow tools have timeouts with a partial-result policy.
- [ ] Streaming and progress events are implemented for user-facing tasks, with the safety trade-off for output checks decided.
- [ ] Work nobody awaits, including full eval runs, uses batch or asynchronous paths, with the turnaround agreed by the product owner.
- [ ] An optimization ledger records each change, its measured effect and the eval result before and after.
- [ ] Cost and latency are part of the release gate, and production alerts cover cost per task and tail latency.

## Worked example

A research-assistant agent for an internal analytics team costs more than the budget allows. All figures in this example are illustrative. The median task takes eleven turns, the long tail takes over thirty, and a typical request to the interface feels slow. The team has traces, so it begins with attribution instead of edits. Across a week of runs, the system prompt and thirty tool schemas make up the largest block of repeated input. History and tool results come second, with two search tools returning long result lists dominating that block. Output is a small share.

The first suspicion is the system prompt, and the team resists it. A trial that trims the prompt by roughly a fifth moves cost per task by a single-digit percentage, within the noise of repeated runs. The ledger records it as a low-return change and defers it.

The next step is turn analysis. Reading fifty transcripts, the team finds three recurring wasted patterns. The search tool returns titles without document identifiers, so the model searches again to find each document's identifier before fetching it. A lookup tool accepts one customer identifier at a time, and the model calls it eight times in a row. An error for malformed date filters says only invalid request, and the model guesses formats across three attempts. The fixes are in the tools: search returns identifiers and short snippets, the lookup accepts a list, and the error states the expected format with an example. The median falls from eleven turns to seven, the long tail shortens, and the eval suite is unchanged within tolerance. This single lever delivers the largest saving in the ledger.

Cache layout follows. The hit ratio is much lower than the traffic pattern should allow. Inspection shows the system prompt begins with the current date and time, and the tool list is built from a set whose iteration order varies between processes. The team moves the date into a late message, sorts the tools, and adds a test that renders the prompt twice and compares the first several thousand characters. Hit ratio rises across the board, input cost per run falls, and time to first token improves. A later release briefly breaks the layout again when a new tool is registered with a per-request description; the continuous integration check catches it.

Parallelism and streaming come next. The harness had executed tool calls in order, even when the model proposed three independent searches in one step. Concurrent execution cuts wall-clock time for those turns to the slowest call. The interface streams the answer and shows which source is being searched, and complaints about slowness fall even where total time changed little.

Only then does the team consider routing. A summarization step that condenses each fetched document is high volume and clean in structure. They try a smaller model with a verifier that checks that every figure in the summary appears in the source text. Slice-level evals show the small model passes on short and medium documents and fails on long tables, so routing is limited to short and medium inputs, with long ones going to the larger model. Escalations occur at a rate the team measures, and the expected-cost calculation includes the verifier and the double attempts. The result is a smaller additional saving, with an eval drop inside the agreed tolerance.

The nightly full eval run moves to the batch interface, and a small smoke set stays interactive. Finally, the team adds turn ceilings from the observed distribution of successful runs, per-tenant budgets, and a cost-per-task check to release gating. Six weeks later a change to the system prompt that added a long policy block doubles input tokens per run; the gate flags it before release, and the policy block is moved behind a retrieval step. The ledger shows that most of the gain came from turns and layout, and that the prompt edit the team first reached for was among the least valuable.

## The human mirror

The human counterpart is working memory and cognitive effort allocation. In the learning-brain graph, working memory is a small, costly resource that must be spent deliberately, and the shared pairs on cognitive load describe how effort should go to the parts of a task that need it while routine parts are automated or offloaded. People manage this by chunking, by writing things down so they need not be held, and by saving deliberate effort for hard steps while running practiced routines cheaply. A designer can take three lessons. Do not make the system re-read what it already knows on every step, which is the role that stable prefixes and caches play for cost. Save the expensive resource for the decisions that need it, which is the routing idea. Offload what can be stored and fetched by identifier instead of carried in full, which is the role of references and compact tool results.

**Where the analogy stops.** A person's effort is limited by fatigue and attention, while an agent's cost is limited by token pricing and context length, and re-reading the context costs money rather than energy; a cheaper model is a different system with different failure modes, not a person doing a task in autopilot.

## What is settled and what is not

**Settled.**
- Agent cost is dominated by turns and by re-sent input, so turn reduction and prefix reuse lead the levers.
- Only an exact stable prefix is reusable, so layout should run from stable to volatile.
- Cost must be judged per successful task under an eval gate, not per call.
- Independent tool calls should run concurrently, and work nobody awaits belongs on batch or asynchronous paths.
- Ceilings on turns, spend and time are necessary protection against runaway runs.

**Contested or evolving.**
- How much routing and cascading saves in practice across domains, since results depend on verifier quality and task mix.
- Whether to compact context proactively or rely on larger windows and caching.
- How to use reasoning effort controls, and how to tell when more thinking pays for itself.
- Whether distilled or fine-tuned small models are worth their maintenance burden for stable steps.
- How to balance speculation and wasted work against latency gains.

**Version-sensitive.**
- Cache mechanics, minimum prefix sizes, lifetimes, write premiums and read discounts, which differ by provider and change.
- Batch interface availability, discounts, turnaround and limits.
- Relative speed and pricing of model sizes, and how reasoning tokens are billed.
- Provider usage fields that report cached tokens, which vary in name and detail.
- The quality of smaller models on a given step, which must be re-measured with each model release.

## Key terms

- **cost per successful task**: the total spend, including retries, escalations and failed runs, divided by the number of tasks completed successfully.
- **time to first token**: the delay between a request and the first generated token reaching the user, comprising network, queueing, input processing and generation start.
- **prompt caching**: provider reuse of computation for an exact repeated prefix of the input, which lowers cost and latency for the reused part.
- **prefix rule**: the property that only an exact, contiguous prefix is reusable, so early changes invalidate everything after them.
- **cache hit ratio**: the share of input tokens served from cache, read from provider usage fields.
- **routing**: assigning a model to a step or task according to predicted difficulty.
- **cascade**: trying a cheaper model first and escalating to a stronger one when a verification check fails.
- **turn reduction**: lowering the number of model round trips per task, usually by improving tools and encoding fixed steps in code.
- **speculative execution**: starting likely-needed work before the model requests it, accepting that some of it will be wasted.
- **batch interface**: a provider mode that processes requests asynchronously at lower price and slower turnaround.
- **optimization ledger**: a record of each cost or latency change with its hypothesis, measured effect, eval result and decision.
- **denial of wallet**: an attack or fault that drives up spend through long loops or large outputs rather than disabling a service.

## Echo questions

1. **Why does input usually dominate agent cost?** Every turn re-sends the accumulated history and the stable prefix, so input tokens grow with turn count while new content per turn stays small.
2. **What does the prefix rule imply for prompt layout?** Stable content goes first and volatile content last, and early text such as timestamps or reordered tools must stay byte-stable or the cache is lost.
3. **When does a cascade save money?** Only when the cheap model succeeds often enough, and a verifier reliable on that model's mistakes keeps the escalation rate and silent error rate low enough to outweigh verifier and double-attempt costs.
4. **Why change one lever at a time in the ledger?** Variance in model behavior and provider load can swamp small effects, so single-lever changes on a fixed task set with repeated trials and eval checks are needed to attribute gains honestly.
