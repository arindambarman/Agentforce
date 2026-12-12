# Chapter 4: Context engineering

## Before you read

Think of a long conversation with an assistant, human or model, in which a constraint you stated early was quietly ignored near the end. Was the assistant short of information, or was the information buried? Then estimate, for an agent you know, which component of its prompt grows fastest over a long run, and write down your guess so you can check it later.

## Why this matters

A single model call needs a good prompt. An agent needs something harder: a policy for what occupies the context window on every one of dozens of turns, written by a system that also generates much of that content itself. Each tool result, each intermediate note and each retry is appended and re-read on every later turn. Left alone, a long run buries its own goal under its own exhaust, and the failure is silent. The window is not full, no error is raised, and the agent simply stops using a fact that was in front of it.

Context engineering is the discipline of deciding, for each turn, the smallest set of information that makes the next decision correct, and of building the machinery that maintains that set as the run unfolds. It subsumes prompt writing but extends to tool definitions, history management, external notes, retrieval timing and the handoff of work between agents. For experts, the leverage is practical: many quality problems that look like model weakness are context problems, and many cost problems are the same problem seen from the billing side.

In this chapter:

- Why attention, not window size, is the scarce resource, and what degradation looks like.
- How to budget the window across its five consumers and measure where tokens go.
- Policies for result clearing, compaction and structured notes, and how to test that they do not lose facts.
- Just-in-time retrieval, references and sub-task isolation as ways to keep the working set small.
- A diagnostic method for long-run failures, and how to write a context policy for a real system.

The loop mechanics from Chapter 3 are assumed. Chapter 5 covers the design of tool outputs, Chapter 7 covers memory stores and retrieval in depth, and Chapter 18 covers the cost side, including caching.

## Context is an attention budget

The window is finite, but the scarcer resource is the model's ability to use what is in it, and the design goal is the minimum high-signal context rather than the maximum that fits.

### From prompt engineering to context engineering

Prompt engineering asks how to word an instruction. Context engineering asks a wider question: of everything that could be in the window on this turn, what is the smallest set that makes the next decision correct? The shift matters because in an agent the window is not authored once. It is assembled turn by turn from a system prompt, tool definitions, retrieved material, accumulated history and tool outputs, much of which no human wrote or reviewed.

A practical way to hold the idea is to treat the window as the only information channel into a stateless decision-maker. Anything the next decision needs must be in it, and anything in it competes for influence with everything else. The question for the designer is therefore not whether a piece of information is true or relevant in general, but whether it earns its place on this turn.

This framing also clarifies what is not context engineering. Choosing a model, writing an evaluation, or deciding on a tool set are separate decisions, though they interact: a larger tool set costs window space, and a weaker model may tolerate less clutter. The chapter treats those interactions where they affect the context policy.

### Context rot and degraded use of long inputs

As context grows, the model has more material to relate to every other piece, and its use of any specific fact tends to become less reliable. Practitioners call the degradation context rot. Several effects are reported: instructions given early are followed less consistently late in a run, facts buried in the middle of long inputs are retrieved less reliably than facts at the start or end, and irrelevant but plausible material can pull the model toward wrong answers. How strong each effect is varies by model, by task and by how the input is arranged, and it changes between model generations, so it must be measured on the system at hand rather than assumed from published anecdotes.

The mechanism most often offered is that attention is a finite capacity spread over all tokens in the window, so adding tokens dilutes the weight available to any of them. That account is a useful design heuristic, though it is simplified and the exact internals differ by architecture. What matters operationally is the observable pattern: quality can fall well before the hard window limit is reached, and a run can degrade while every token count looks healthy.

Not all additions are equal. Material that is similar to the answer but wrong, such as an outdated version of a policy sitting beside the current one, is more harmful than random filler, because it offers a plausible alternative. Duplicated instructions are not harmless either, since near-duplicates with small differences create ambiguity about which applies.

### Agents generate their own context

The reason this chapter is not simply a prompt-writing chapter is that agents produce their own inputs. One file read or search can return more text than the whole conversation so far. A planning step adds a plan. A failed attempt adds an error and a retry, and the next turn carries both. By turn thirty, the majority of the window may be material the agent generated or fetched, most of it already used and no longer needed.

Because each turn re-sends the history, growth is not just a storage issue. Cost per turn rises as the history grows, and so does the attention load. Chapter 3 gave an illustrative calculation: if every turn adds about two thousand tokens, the input on turn ten is about twenty thousand and the cumulative input over ten turns is about one hundred and ten thousand. Those are arithmetic illustrations, not measurements, but the shape is general: cumulative cost grows roughly with the square of the number of turns when nothing is pruned.

The remedy is not a bigger window. A larger window raises the ceiling on what can be held, and does nothing to improve how well it is used, and it raises the price of every turn. The remedy is a policy for what stays, what is replaced by a reference, and what is dropped.

**Takeaway.** Treat the window as a scarce attention budget that agents fill with their own output, measure degradation on your own task, and aim for the minimum context that supports the next decision.

## Budgeting the window across its five consumers

Context management starts with knowing who spends the window, and the answer is usually not the component the team spent the most time on.

### The five consumers

Five things occupy the window on a typical turn. The system prompt holds role, rules and heuristics and is present on every turn. Tool definitions hold names, descriptions and argument schemas, and are easy to forget because they sit outside the visible conversation; a large tool set can consume thousands of tokens before the first user message. Notes and memory loaded at the start of a run, such as project instructions or retrieved user preferences, form a third layer. The conversation history of user and assistant messages grows with each turn. Tool results usually dominate by volume, since they are the pathway by which outside data enters.

```mermaid
graph TD
    A["System prompt: stable, cacheable"] --> B["Tool definitions: stable, cacheable"]
    B --> C["Notes and memory: loaded at start"]
    C --> D["Conversation history: grows each turn"]
    D --> E["Tool results: largest and fastest growing"]
    E --> F["Next model decision"]
```

The top two layers are stable across turns, which makes them candidates for provider-side prefix caching where available. The bottom two grow and need active management. The middle layer, notes and memory, is where design choices have the most leverage, because it is the one the agent can both read and, in some designs, write.

A frequent finding when teams first instrument this is a surprise about proportions. The system prompt that took a week to tune is a small constant. The tool block is larger than expected. Tool results account for most of the growth. That distribution tells the team where to spend effort: on tool output design and result clearing before system prompt trimming.

### Writing the budget down

A context budget is a short document and a few lines of instrumentation. Pick a target ceiling below the hard window limit, since quality tends to drop before the window is full. The ceiling is an engineering choice, set from measurements on your task, not a property of the model. Allocate rough shares to each consumer, for example a fixed allowance for system prompt and tools, an allowance for notes, and the remainder shared between history and results. Then log, on every turn, the token count of each component.

The chart of tokens per component per turn, over a few dozen turns, is the most useful single artifact in context work. It shows the growth rate, the dominant consumer, and the turn at which a ceiling would be crossed. It also makes regressions visible: a tool change that doubles result size shows up as a steeper slope. Count tokens with the provider's counting facility or a close estimate, and note that estimates differ by tokenizer.

Allowances should also reflect variance. A run that reads three small files and a run that reads three large ones differ by an order of magnitude. A policy tuned to the median will fail on the tail, so the budget should be tested against the heaviest realistic cases, and the tail should be an explicit part of the evaluation set (see Chapter 12).

### Stable first, volatile last

Provider-side prompt caching, where offered, reuses the processed form of a stable prefix across calls, which can cut cost and latency on long runs. The design implication is ordering. Keep stable content first and volatile content last. A timestamp, a per-request identifier, or a user name inserted near the top of the prompt changes the prefix on every call and defeats the cache for everything after it.

The same logic argues against rewriting history in place. If compaction or clearing modifies messages early in the list, the prefix changes and cached work is lost. That is not a reason to avoid compaction, since the savings from a smaller window usually exceed the loss, but it is a reason to batch changes: compact once at a threshold, not a little every turn, so the cache is invalidated rarely and rebuilt on a stable new prefix. Some designs also place tool results clearing at fixed intervals for the same reason. As an illustrative comparison, suppose a 40,000 token prefix is cached and a cached read costs a fraction of a fresh read; compacting at every turn rewrites the prefix each time and pays the full fresh price on it, while compacting once per 20 turns pays that price once and enjoys the cached rate on the other 19. The accounting is provider and model specific, so the trade-off should be measured with the pricing and cache behavior currently in force (Chapter 18).

Tool definitions deserve a second look because they are paid for on every turn of every run. If an agent has forty tools and uses six per task type, routing to a smaller set per task or loading definitions on demand reduces fixed overhead that no amount of history compaction can remove. Fewer, clearer tools also help selection accuracy, a point Chapter 5 develops.

**Takeaway.** Instrument tokens by component per turn, set a ceiling below the hard limit, expect tool results to dominate growth, and order the prompt stable first and volatile last.

## Managing growth: clearing, compaction and notes

Three techniques control history growth, and they are best applied in order of increasing risk: clear what is stale, write down what matters, and summarize only what must be summarized.

### Result clearing

Result clearing replaces old tool output with a short placeholder and a reference, so the content can be fetched again if needed. It is the cheapest and safest technique because it removes bulk without asking a model to judge importance. A search result that was read, acted on and is now ten turns old rarely needs to remain verbatim.

The policy has two parameters: how many recent results stay intact, and what the placeholder says. A reasonable starting point keeps the most recent several tool results in full and clears older ones, with a placeholder that names the tool, the arguments and how to re-run it. The number to keep is a tunable. Too few and the agent re-fetches constantly, trading tokens for latency and cost. Too many and the technique does little. Tune it on a task set, watching both context size and the rate of repeated calls.

Clearing has a failure mode: the agent needs a cleared result, does not realize it can re-fetch, and either hallucinates the contents or gives up. The placeholder wording and a line in the system prompt explaining the convention reduce this. Only clear results whose source is re-fetchable; a result from a one-time or time-varying source, such as a transient reading or a page that changes, may need a stored copy instead. The following sketch shows the idea.

```python
KEEP_RECENT = 6   # messages newer than this stay intact; tune on your tasks

def clear_old_results(messages):
    cutoff = len(messages) - KEEP_RECENT
    out = []
    for i, m in enumerate(messages):
        if i < cutoff and m.get("kind") == "tool_result" and m.get("refetchable", True):
            ref = m.get("ref", "unknown")
            out.append({**m, "content": f"[cleared tool result, re-run {ref} if needed]"})
        else:
            out.append(m)
    return out
```

### Compaction: what to keep verbatim

Compaction replaces a long history with a shorter summary so the run can continue. Its risk is the lossy summary that drops the one detail needed later. A blanket instruction to summarize the conversation performs poorly because the summarizer cannot know which details will matter. A better approach decides by content type.

Keep verbatim: user constraints and preferences, decisions together with their reasons, open questions, identifiers such as record numbers and file paths, and the current plan. Summarize: exploration, raw tool output that has already been used, and dead ends. Drop with no replacement: acknowledgements and chatter. The following matrix organizes the choice by two questions, how costly it is to lose the content and how large it is.

| Content type | Cost of losing it | Size | Treatment |
| --- | --- | --- | --- |
| User constraints, decisions, ids, current plan | High | Small | Keep verbatim |
| Large reference material still needed | High | Large | Store externally, keep a reference and a short summary |
| Raw tool output already used, dead ends | Low | Large | Clear or summarize |
| Acknowledgements and chatter | Low | Small | Drop |

Trigger compaction on a measured threshold rather than at the edge of the window. A starting point might be sixty percent of the target ceiling, though that figure is a rule of thumb to tune, not a researched constant. Compacting early leaves room to work; compacting at the edge risks failing in the middle of a step. The summarizer runs with an explicit template that names the fields to preserve, and its output is stored as a clearly marked message so that later turns and human reviewers can see what was condensed.

Treat the compaction prompt as code. Version it, review it, and rerun the probe tests described below whenever it changes.

### Structured notes outside the window

The third technique moves state out of the history entirely. The agent writes progress, decisions and open items to an external store, a file or a database record, and reads it back when needed. Notes survive compaction, context resets and even new sessions, which makes them the natural mechanism for tasks that outlive one window.

Notes need a schema, or they become a second history that grows without bound. A workable shape has fixed sections such as goal, constraints, decisions with reasons, current plan, completed steps, open questions and references to artifacts. The agent rewrites sections rather than appending forever, and the harness loads the notes at the start of each turn or session. A notes file is only as good as what the agent chooses to record, so the instruction to the model should state when to write: after each decision, after each completed step, and before any step that risks the context being reset.

Two cautions apply. Notes can carry errors forward, and a wrong fact written early becomes a trusted fact later, a pattern called context poisoning. Notes should therefore distinguish verified facts from assumptions and should record sources. And notes written by the model are model output; if they are read back in a later session with different permissions or a different user, they cross a trust boundary, a concern Chapter 16 develops and Chapter 7 treats as part of memory design.

**Takeaway.** Clear stale results first, store decisions and plans in schema-bound external notes second, and compact with a keep-verbatim template and a measured trigger last, treating each policy as versioned code.

## Loading information just in time

Instead of preloading everything an agent might need, hold lightweight references and fetch full content only when a step requires it.

### References, indexes and progressive disclosure

Preloading is simple and wasteful. An agent given a three hundred page handbook in its prompt pays for it on every turn and gains little on turns that do not touch it. The alternative is to keep an index, with identifiers and short descriptions of sections, in context and to give the agent a tool to fetch a section by identifier. The agent decides when to read.

This mirrors how people use a library: a catalog card says what a book is about without carrying the book. In agents, the same pattern shows up as file paths and directory listings, search queries instead of loaded results, and skill or tool descriptions that load detail on demand. Naming and structure carry information: a path that reads like a name or a section title that describes its content helps the agent choose without opening everything. This progressive disclosure keeps the working set small while leaving the full corpus reachable.

The trade-off is extra turns and the chance of aimless searching. An agent that must read five documents to answer a question spends five tool calls and the latency that goes with them, and a poorly described index leads it astray. For small, always-needed material, preloading is better. For large, occasionally needed material, references win.

### Hybrid strategies

Most real systems combine both. A small set of facts that nearly every task needs, such as company policies that apply to all customers or a project's coding conventions, are loaded at the start. Everything else is reachable by reference. The line between the two is an empirical question answered by usage data: which items are fetched in most runs, and which are fetched in few.

Retrieval systems add another dimension. Retrieval-augmented generation, covered in Chapter 7, fetches passages by similarity before or during the run. In an agentic setting retrieval can be a tool the agent invokes with its own queries, which lets it reformulate when the first search fails, rather than a fixed preprocessing step. The context implications are the same: retrieved passages are tool results and need the same size caps, clearing and provenance labeling as any others.

Measure the hybrid against a baseline. A preloaded design and a just-in-time design should be compared on accuracy, number of turns, tokens and latency over the same task set. Claims that one is better in general are not well supported; the evidence is task dependent.

### Sub-task isolation

A third way to keep a main thread small is to delegate searches that generate heavy output to a subagent with its own window. The subagent explores, reads and discards, and returns a condensed result, perhaps a thousand tokens, to the parent. The parent's context contains only the conclusion, not the exploration.

The cost is the handoff. A condensed result loses detail, and if the parent later needs something the subagent saw but did not report, it is gone unless the subagent can be re-queried or its work was saved. The instruction to the subagent should specify what to return: findings with their sources, identifiers and confidence, not an opinion. Multi-agent systems also multiply token use because each agent carries its own context, so isolation trades parent window space for total cost (Chapter 11 and Chapter 18).

Isolation is most valuable when exploration is broad and conclusions are narrow, as in code search or literature review, and least valuable when the parent needs the raw material to reason, as in careful editing of a document.

**Takeaway.** Keep a small always-loaded core, hold references to the rest and fetch on demand, and use subagents to absorb heavy exploration when the parent needs the conclusion rather than the material.

## Diagnosing and testing context failures

Context problems are diagnosed by experiment, because the symptom, a wrong action late in a run, has many possible causes.

### The probe question

The most useful test is a probe: a question asked late in a long run that requires a fact stated or discovered early. Build a scripted run of sixty turns or so in which an early turn establishes a constraint or a value, intervening turns produce realistic bulk, and a final turn asks something that depends on the early fact. Run it with and without the context policy and compare accuracy over repeated trials.

Probes isolate the memory function of the policy. If accuracy drops with compaction, inspect what the summary lost and add that class of information to the keep-verbatim list, then rerun the same probe. If accuracy is poor even without compaction, the problem is volume or position, not the policy. Vary the position of the early fact and the amount of intervening material to map where recall fails on your model.

Probes are cheap to write and should be part of the regular evaluation suite (Chapter 12). Keep several, covering different information types: a constraint, an identifier, a decision and its reason, a correction by the user that supersedes an earlier statement. The correction case is subtle and important, since a summary that preserves both the original and the correction may leave the model unsure which is current.

### Truncation and ablation

When a long run fails, the first diagnostic is truncation. Take the saved transcript, cut the history down to the portion relevant to the failing turn, and replay that turn. If it now succeeds, volume is the cause and context management is the fix. If it still fails, the problem lies elsewhere: the prompt, the tool, the model or the data.

Ablation extends the idea. Remove one component at a time, such as old tool results, the notes, or a group of tool definitions, and observe whether the failing turn changes. This points at the consumer responsible. Combine with the per-component token chart to see whether the component that matters is also the one that is large.

Replay depends on saved transcripts with full tool results, which should be retained under the same governance as other run data, including redaction of sensitive content (Chapter 14 and Chapter 16). A policy that clears results in the live run should still store the originals in the trace, so diagnosis is possible after the fact.

### Poisoning, contradiction and staleness

Three further failure patterns are not about size. Context poisoning is a wrong fact entering early and being reinforced as later turns build on it. Contradiction arises when two sources conflict, such as an old policy and a new one, and the model chooses by position or by chance rather than by authority. Staleness is the same fact true at the start of a run and false at the end, as when a record changes while the agent holds an old copy.

Defenses are structural. Give each fact a source and a time. Mark superseded material explicitly, or remove it. Re-fetch values that can change before acting on them, particularly before a write. Where two sources of different authority can disagree, put the authority in the text, for example by labeling a policy as the current version with its effective date. Verification steps, where the agent checks a claim against the source of truth before relying on it, cost turns but guard against compounding errors (Chapter 10).

None of these is solved by a bigger window or a better summary. They require the context to be treated as a managed data set with provenance, not a transcript.

**Takeaway.** Diagnose long-run failures with probe questions, truncation and ablation, and defend against poisoning, contradiction and staleness by attaching source and time to facts and re-verifying before writes.

## Writing a context policy

A context policy is a short, versioned specification that answers what is loaded, what is cleared, what is kept, what is stored, and how each is tested.

### The elements of a policy

A usable policy has seven parts. First, the budget: target ceiling and allocations by consumer. Second, the always-loaded set: system prompt, selected tools and core notes. Third, the clearing rule: which results, how many kept, what placeholder. Fourth, the compaction rule: trigger threshold, keep-verbatim list, summarizer template. Fifth, the notes schema: sections, when to write, who reads. Sixth, the retrieval rule: what is preloaded, what is by reference, caps on results. Seventh, the tests: probes, truncation checks and the metrics tracked.

Writing it forces decisions that otherwise stay implicit. Which user statements are constraints, and so kept verbatim? Which identifiers must survive? What happens to a long document the user pasted: keep, store, or reference? Who owns the policy and who approves changes? Because the policy affects behavior as much as a prompt does, changes go through the same review and evaluation as prompt changes.

```mermaid
flowchart TD
    A["New turn begins"] --> B["Measure tokens by component"]
    B --> C{"Over trigger threshold?"}
    C -->|no| G["Call model"]
    C -->|yes| D["Clear stale tool results"]
    D --> E{"Still over threshold?"}
    E -->|no| G
    E -->|yes| F["Compact history with keep-verbatim template"]
    F --> H["Write notes and mark summary message"]
    H --> G
```

### Metrics for the policy

Track a small set of numbers. Tokens per turn by component, for growth and dominant consumer. The turn at which compaction fires and how often it fires per run. The probe pass rate with and without the policy. The rate of repeated or re-fetched calls after clearing, which signals that clearing is too aggressive. Final task success and cost per task, since the point of the policy is to improve them, not to minimize tokens for its own sake.

Beware optimizing the wrong metric. A policy that halves context size and loses ten percent of task success is not a win unless cost was the binding constraint and the loss is acceptable. Chapter 13 describes how to put such trade-offs in release gates.

### When the policy should change

Revisit the policy when the model changes, since tolerance for long context and instruction following shift with model generations, and a policy tuned to a weaker model may be over-engineered for a stronger one. Revisit when tools change, since result sizes change. Revisit when the task mix changes, such as new long-running workflows. And revisit when the provider offers new facilities, for example server-side context management or larger caches, where the build-versus-buy question should be asked afresh and the decision recorded.

A caution about over-engineering. Elaborate context machinery has maintenance cost, and some of it exists to compensate for model limits that may later lessen. Prefer simple, inspectable mechanisms such as clearing and notes before model-written summaries, and keep the ability to remove a mechanism when evaluation shows it no longer helps.

**Takeaway.** Write the context policy down as seven parts, version it with the prompts, track the metrics that show it helps task success and cost, and revisit it whenever model, tools or task mix change.

## Design decisions and trade-offs

| Decision | Options | Choose when | Cost or risk |
| --- | --- | --- | --- |
| Context ceiling | Near the hard limit, or a lower measured target | A measured lower target for almost all agents | Lower ceiling triggers management more often; higher ceiling risks quality loss before any error |
| Result handling | Keep all, clear old results, store externally | Clear old results when they are large and used once | Clearing causes re-fetches; keeping all inflates cost and dilutes attention |
| Compaction method | None, model summary, structured template summary | Template summary when runs exceed the ceiling | Summaries lose details and cost a model call; none risks overflow |
| Notes | None, free-form scratchpad, schema-bound notes | Schema-bound notes for tasks that span resets or sessions | Notes can go stale or poison later turns; free-form notes grow unbounded |
| Knowledge loading | Preload, just-in-time references, hybrid | Hybrid, preloading only what most runs need | Just-in-time adds turns and aimless search; preload pays on every turn |
| Tool set exposure | All tools always, routed subsets, on-demand definitions | Routed subsets when the tool set is large | Routing can omit a needed tool; full exposure raises fixed overhead and selection errors |
| Exploration isolation | In the main thread, or delegated to a subagent | Subagent when exploration output is heavy and conclusions are narrow | Handoff loses detail and multiplies total tokens |

The hardest call is the compaction trigger and content policy, because it trades a small, certain cost against a rare but severe loss. Compacting early and aggressively keeps runs cheap and fast but increases the chance that a needed detail is dropped, and that loss is silent. Compacting late preserves detail but risks degraded performance and mid-step overflow. The defensible approach is empirical: choose the earliest trigger that does not lower probe accuracy and task success on a realistic set, write down what the policy keeps verbatim, and treat any compaction-related failure in production as a reason to extend the keep list. When the cost of a lost fact is high, as with constraints in regulated workflows, prefer notes that store those facts outside the history over any reliance on summaries.

## Failure modes

### Failure: constraint drift in a long run

**Symptom.** Late in a run, the agent violates a rule or preference the user stated in the first turns, although the window is not full.

**Cause.** The constraint is buried among large tool results, or a summary dropped or softened it. Attention to early instructions weakens as bulk accumulates.

**Fix.** Keep user constraints verbatim in a pinned section or in notes that are reloaded each turn, clear stale tool output, and restate the active constraints at compaction.

**Detect it with.** A probe question that requires an early constraint, run at several run lengths and with and without compaction.

### Failure: lossy compaction

**Symptom.** After compaction the agent asks the user for information already given, loses an identifier, or reopens a settled decision.

**Cause.** A blanket summarization prompt that does not name what must survive, so the summary omitted exact identifiers, reasons or open questions.

**Fix.** Use a template with explicit keep-verbatim fields, store identifiers in notes, mark the summary message, and add each discovered loss class to the template.

**Detect it with.** Probe tests covering identifiers, decisions and corrections, and a diff review of summaries sampled from production runs.

### Failure: the unbounded scratchpad

**Symptom.** The notes file grows each turn until it consumes a large share of the window, and the agent starts contradicting its own earlier notes.

**Cause.** Notes are append-only with no schema, so stale and superseded entries accumulate alongside current ones.

**Fix.** Give the notes a fixed schema with sections, have the agent rewrite sections instead of appending, set a size cap with a compaction step, and record sources and dates.

**Detect it with.** Tracking notes size per run, and a periodic review that checks notes for contradictions and superseded entries.

### Failure: over-eager result clearing

**Symptom.** The agent repeats the same fetch many times, or invents the content of a result it can no longer see.

**Cause.** Results were cleared too soon or without a usable reference, and the agent did not know that re-fetching was possible.

**Fix.** Keep more recent results intact, write placeholders that say what was cleared and how to retrieve it, state the convention in the system prompt, and do not clear results from non-reproducible sources.

**Detect it with.** A metric of repeated identical calls per run, correlated with the clearing setting, and manual review of runs where the agent cites a cleared result.

### Failure: tool definition bloat

**Symptom.** Costs and latency are high from the first turn, and the agent often selects the wrong tool among similar ones.

**Cause.** Dozens of overlapping tools with long descriptions are loaded on every run, whatever the task.

**Fix.** Consolidate overlapping tools, shorten descriptions, route a subset by task type, or load definitions on demand.

**Detect it with.** Measuring tool-definition tokens as a share of the first request, and tool selection accuracy in evals for each task type.

### Failure: poisoned or stale context

**Symptom.** The agent acts confidently on a fact that was wrong or has since changed, and later steps compound the error.

**Cause.** An early incorrect fact, a hallucinated detail written to notes, or a record changed after it was read was never re-verified.

**Fix.** Attach source and time to facts, separate verified facts from assumptions in notes, re-fetch mutable values before writes, and add verification steps for high-impact claims.

**Detect it with.** Trace review that follows a wrong action back to the earliest turn where the incorrect fact appeared, and tests that change a source mid-run.

## Pre-flight checklist

- [ ] Is there a written token budget with a target ceiling below the hard window limit, set from measurements on this task?
- [ ] Do we log token counts by component for every turn, and have we looked at the per-turn chart for a long run?
- [ ] Do we know which component grows fastest, and has the team confirmed it is not the one it assumed?
- [ ] Is the prompt ordered stable first and volatile last, with no per-request values near the top?
- [ ] Is there a documented keep-verbatim list for compaction, and does the summarizer use an explicit template?
- [ ] Is the compaction trigger a measured threshold rather than the window edge, with its value justified by tests?
- [ ] Do probe questions covering a constraint, an identifier, a decision and a correction pass with the policy enabled?
- [ ] Do cleared tool results leave a placeholder that says what was removed and how to re-fetch it?
- [ ] Do notes have a fixed schema, a size cap, and a rule for when the agent writes and who reads them?
- [ ] Are large reference corpora reachable by reference and fetch tools rather than preloaded on every run?
- [ ] Is the tool set routed or trimmed per task type, and is tool-definition size tracked?
- [ ] Is the context policy versioned and reviewed like a prompt, with an owner and a re-test on model change?

## Worked example

A team builds a research-and-drafting agent for an internal legal operations group. A user supplies a matter brief, then asks the agent to review a set of contracts and draft a summary memo. Early in the conversation the user states two constraints: the memo must not name the counterparty, and any clause with a liability cap must be flagged by section number.

The first version loads all contracts into the prompt and keeps the full history. On long matters, the memo occasionally names the counterparty, and flags are inconsistent. Engineers first suspect the model and add stronger wording to the system prompt, with no lasting effect.

They then build the per-turn token chart over a sixty-turn scripted run. In this scenario, with figures that are illustrative rather than measured from any real system, the system prompt is under two percent of the window, the tool definitions (forty tools from several integrations) are about eight percent, and contract text and tool results account for the rest, with steady growth. A truncation test on a failing transcript, with history cut to the recent turns plus the two user constraints, produces a correct memo. Volume is the cause.

They design a policy. Contracts are no longer preloaded; the agent receives an index of contract identifiers with one-line descriptions and a fetch tool returning one section at a time, with a result cap and a truncation marker. Tool results older than six messages are cleared with placeholders naming the contract and section. The user constraints, the matter identifier and the list of flagged sections are stored in a structured notes file with fixed sections, loaded at the start of each turn. Compaction fires at sixty percent of a ceiling set well below the window limit, using a template that keeps constraints, flagged sections, decisions and open questions verbatim. The tool set is routed: only six tools are exposed for memo drafting.

They write four probes: the constraint on naming, the section numbers of an early flag, a user correction that a clause was misread, and an identifier from turn three. The first compaction template fails the correction probe, because the summary kept both the original reading and the correction without saying which was current. They change the template to require a "current state, superseded items" structure and rerun; the probe passes over repeated trials.

Results on the evaluation set are measured, not assumed: the constraint violation rate falls, cost per task falls because contracts are fetched selectively, and turns per task rise modestly because the agent fetches sections. The team records that the gain depends on index quality: when one contract's description was vague, the agent skipped it. They add description quality to the review checklist. The policy and the template are versioned beside the prompts, and the probes join the regression suite so a future model change or tool addition is tested against them.

## The human mirror

The closest human counterpart is working memory, a bounded workspace whose limits shape how people handle complex tasks, together with cognitive load, the demand placed on that workspace by a task. People do not reason well when overloaded with irrelevant material, and they cope by chunking, by writing things down, and by consulting references only when needed. Cognitive load research also distinguishes load that comes from the task itself from load added by poor presentation, which maps to the difference between necessary context and clutter the designer introduced. The agent designer should take from this the practice of budgeting the workspace deliberately, offloading state to external notes the way a person keeps a checklist, and using an index rather than carrying the whole library. Memory research also notes that summarizing and forgetting are not neutral: what is dropped shapes later recall, which is the human parallel to the keep-verbatim list.

**Where the analogy stops.** A context window has exact contents and a hard token limit, and a model can re-read every token on each turn, whereas human working memory holds a handful of chunks and is shaped by attention and prior knowledge in ways no window mimics.

## What is settled and what is not

Settled:

- Tool results dominate context growth in most long agent runs, and measuring tokens by component is the first step.
- Larger windows do not remove the need for context management, because quality can degrade before the window is full.
- Clearing stale results, external notes and threshold-triggered compaction with a template are standard, effective techniques.
- Stable content first and volatile content last is necessary to benefit from prefix caching.
- Compaction must be tested with probes that require early facts late in the run.
- Just-in-time loading with references reduces fixed cost for large corpora at the price of extra turns.

Contested or evolving:

- The best compaction trigger and the best summarization method, including whether model-written summaries beat structured templates.
- How much to rely on the model to manage its own notes and memory versus harness-controlled policies.
- Preloading versus just-in-time loading, where evidence is task dependent.
- Whether subagent isolation's gain in focus justifies its multiplication of total token use.
- How much context management machinery will remain necessary as models improve at long inputs.

Version-sensitive:

- How strongly and in what pattern context rot appears depends on the model and must be measured on the system in use.
- Hard window sizes, token counting methods and the tokenizer all differ by provider and model.
- Prompt caching behavior, including what invalidates a prefix, minimum cacheable size and pricing, differs by provider and changes.
- Provider-side features for clearing tool results or managing context automatically may exist and evolve; confirm what is current before building your own.
- Whether models reliably follow instructions placed early in a very long context changes between generations.

## Key terms

- **context engineering**: the discipline of choosing and maintaining the smallest set of information in the window that makes each next decision correct.
- **context window**: the maximum number of tokens the model can read in one call, covering prompt, tools, history and results.
- **context rot**: degraded recall and instruction following as the window fills with material, often before the hard limit.
- **compaction**: replacing a long history with a shorter summary so a run can continue.
- **result clearing**: replacing old tool output with a placeholder and a reference so it can be re-fetched.
- **scratchpad**: an agent-writable store for progress and decisions kept outside the window, also called structured notes.
- **just-in-time loading**: holding lightweight references in context and fetching full content only when a step needs it.
- **probe question**: a late question that requires an early fact, used to test whether context management lost information.
- **context poisoning**: a wrong fact entering context early and being reinforced by later turns.
- **prompt caching**: a provider feature that reuses a processed stable prefix across calls to reduce cost and latency.

## Echo questions

1. **Why is a larger context window not a substitute for context management?** A larger window raises the ceiling on what can be held but not how well it is used, and it raises the cost and attention load of every turn.
2. **What should compaction keep verbatim, and what can it summarize?** Keep user constraints, decisions with reasons, open questions, identifiers and the current plan verbatim, and summarize exploration, used raw output and dead ends.
3. **How do you test that compaction did not lose a needed fact?** Run a probe question late in a long scripted run that requires an early fact, compare accuracy with and without compaction, and inspect what the summary dropped on failure.
4. **When does just-in-time loading beat preloading?** When the corpus is large and only occasionally needed, since references keep the window lean, at the cost of extra turns and the risk of aimless search.
