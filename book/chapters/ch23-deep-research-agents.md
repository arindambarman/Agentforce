# Chapter 23: Deep research and knowledge agents

## Before you read

Think of the last time a long, well-written report turned out to rest on a source that did not say what the report claimed. Where in the production process could that have been caught, and who would have had to look? Now predict which part of an automated research pipeline would be the first to produce the same failure, and how a reviewer who reads only the final document could ever tell.

## Why this matters

Deep research looks like a search task with a long answer, and that framing is why first builds fail. The output is a document that a person will act on, usually without rereading the sources. That moves the quality bar from fluency to claim support: does each statement in the brief follow from evidence the system actually retrieved and read? A language model can write a convincing brief from weak or missing evidence, so the quality of the prose carries almost no information about the quality of the research. Everything in this chapter follows from that asymmetry. Prose is cheap and evidence is expensive, so the architecture must make evidence inspectable.

The task shape also differs from the agents in earlier chapters. The path is unknown, the number of tool calls is large, the work parallelizes naturally, the intermediate state is bulky, and the final result is hard to verify with code. Those properties pull toward a particular architecture: a lead agent that plans and synthesizes, parallel searcher subagents with narrow goals and fresh contexts, a persistent note store outside any context window, and a separate verification stage. They also pull toward a particular set of operational problems: runaway effort, unpredictable cost, long runs that die midway, hostile web content, and evaluation without ground truth.

The stakes are practical. Teams use research agents for market briefs, due diligence, literature surveys, competitive intelligence, regulatory scans and internal knowledge synthesis. The readers of those documents are executives and analysts who treat a citation as a guarantee. A system that cannot demonstrate its claim support is a liability generator, however good it looks in a demo.

In this chapter:

- Why research is its own problem, and which parts are workflow and which are genuinely agentic.
- The lead and searcher architecture, delegation contracts, effort scaling and stopping rules.
- Source quality as a pipeline stage: authority, independence, recency and directness.
- Notes, claim-level citations, the verification pass and the two metrics that must be reported together.
- Contradictions, gaps, long-run durability, injection exposure and the economics of breadth.
- An evaluation design that treats the grader as an instrument that needs calibration.

For the delegation mechanics assumed here see Chapter 11, for retrieval and memory stores see Chapter 7, and for the injection threat model see Chapter 16.

## Why research is a distinct problem

Research agents differ from chat and coding agents in where their errors hide and how little a reader can do about them.

### The output is trusted without being rechecked

A research brief is consumed by someone who does not have time to do the research. That is the whole value proposition, and it is also the hazard. In a coding agent, a wrong change tends to fail a test or a build. In a customer service agent, a wrong action leaves a ledger entry that someone will eventually dispute. In a research agent, a wrong claim leaves nothing: it sits in a polished paragraph with a plausible citation until a decision is made on it. The feedback loop that corrects other agents is missing, so the system must supply its own.

The typical failure is not a dramatic hallucination. It is a sentence that is roughly true in the world, attached to a source that does not contain it, or a claim that a source makes about a different entity, period or definition. A reviewer who spot-checks a sample often finds that some pages do not say what the brief says, and a few say the opposite. The prose is flawless and the evidence is hollow. This pattern is commonly reported in practice to organize the whole design around it, although no public figure for its frequency applies across systems and none is claimed here.

### Which parts are workflow and which are agent

Using the terminology of this book, a workflow runs predefined code paths that call a model, and an agent decides its own control flow. Deep research mixes both, and the mix is a design decision rather than an accident. The decision about how many searchers to launch and with what budgets is better made by code that applies a rule after a classification step. The decision about what to search next inside one branch is a genuine agent loop, because the right query depends on what the last page revealed. The synthesis step is a workflow: it reads notes and writes, and it should not be allowed to browse. The verification step is a workflow with a grader.

A useful discipline is to label each stage and justify the label. If a stage is labeled agent, name the evidence that a fixed path would do worse. If a stage is labeled workflow, name the code that enforces it. Most research systems that behave badly have a stage labeled workflow in the diagram that is in practice an open-ended loop, usually the synthesis stage that quietly gained a search tool. Chapter 9 gives the pattern vocabulary.

### What makes the task parallel

Research questions decompose when sub-questions are independent: the pricing of five competitors, the regulatory regimes of four jurisdictions, the findings of six research groups. They do not decompose well when each step depends on the previous one: tracing a chain of ownership, or following a legal argument whose next citation is determined by the last. Breadth tasks reward parallelism; depth tasks reward a single focused agent with a long, well-managed context. A good lead classifies the question before spawning anything, because launching many searchers for a sequential question wastes tokens and produces overlapping, shallow notes.

**Takeaway.** In research the prose cannot be trusted as evidence of quality, so organize the system around inspectable evidence, label each stage honestly as workflow or agent, and parallelize only the parts of the question that are actually independent.

## The lead and searcher architecture

The standard architecture separates planning and writing from searching, and it earns its complexity only when breadth dominates.

```mermaid
sequenceDiagram
    participant U as User
    participant L as Lead
    participant S as Searchers
    participant N as Note store
    participant V as Verifier
    U->>L: Research question
    L->>L: Classify effort and write plan
    L->>N: Persist plan
    L->>S: Spawn with goal, format, stop rule
    S->>S: Search broad then narrow
    S->>N: Notes with claim, quote, source, date
    S->>L: Completion status and gaps
    L->>N: Read notes only
    L->>L: Draft from notes
    L->>V: Draft and note references
    V->>L: Per claim verdicts
    L->>U: Brief with gaps stated
```

### Lead, searchers and why contexts are separate

A lead agent interprets the question, writes a plan, and spawns searcher subagents, each with a narrow goal and a fresh context window. The searchers run concurrently, write compact notes to a shared store, and return. The lead synthesizes. This is the orchestrator-workers pattern applied to a task where breadth dominates, and the delegation contract matters as much as the topology (see Chapter 11).

Separate contexts help for three reasons. Wall-clock time falls because independent branches run at once. Each searcher's context stays small, so one long reading session does not crowd out another and each branch is less exposed to the degradation that long, crowded contexts can cause (see Chapter 4). And separate contexts reduce anchoring: a searcher that has never seen the lead's hypothesis is less likely to search only for confirming pages. The lead's hypothesis is useful for planning and harmful for evidence gathering, so the delegation contract should pass the question, not the conclusion.

The cost is tokens. Public engineering write-ups of multi-agent research systems report that such runs consume many times the tokens of a single chat interaction. The exact multiple is workload dependent and should be measured on your own questions rather than borrowed. The practical consequence is that the architecture only pays when the question is valuable enough and when breadth actually improves the answer.

### The delegation contract

The contract carries most of the quality. A vague instruction such as "research competitor pricing" produces duplicated work, gaps and inconsistent formats. A good instruction fixes five things, each of which prevents a specific failure.

| Element | Content | Failure it prevents |
|---|---|---|
| Objective | The single question this searcher answers, with sibling tasks named | Overlap between searchers and silent gaps |
| Output format | Claim, verbatim quote, source identifier, retrieval date, origin, confidence tag | Notes the verifier cannot check |
| Tools and limits | Which search and fetch tools, the call cap, what to do on a blocked page | Unbounded loops and wasted calls |
| Stop rule | Evidence that counts as enough, or the signal to report a gap | Endless searching or premature stopping |
| Escalation | When to return early because the premise looks wrong | Searchers diligently answering a malformed question |

Searchers that cannot tell when they are done keep searching, and searchers told only to be thorough are thorough about the easy sources. A stop rule phrased as evidence ("two independent sources for the figure, or a statement that none was found") works better than one phrased as effort ("search for a while").

### Notes as the interface

The note is the unit of exchange between searchers and lead, and the design of the note determines what can be verified later. A note records one claim, one verbatim quote from the page that supports it, the identifier of the page, the retrieval date, the origin of the claim if the page is itself a restatement, and a confidence tag from the searcher. The verbatim quote is the load-bearing field. Without it the verifier must refetch the page and re-read it, which is expensive and may return a different version. With it, the verifier can check claim against quote locally and a separate step checks that the quote appears in the retrieved page text.

```python
from dataclasses import dataclass
from typing import Optional

@dataclass(frozen=True)
class Note:
    note_id: str
    claim: str            # one sentence, in the searcher's words
    quote: str            # verbatim text from the fetched page
    source_id: str        # stable id of the fetched document
    retrieved_on: str     # ISO date
    origin: Optional[str] # primary origin if this page restates another
    confidence: str       # "high" | "medium" | "low"

def quote_is_present(note: Note, page_text: str) -> bool:
    """Cheap structural check: the quote must occur in the stored page text."""
    norm = lambda s: " ".join(s.split()).lower()
    return norm(note.quote) in norm(page_text)
```

The structural check catches the common case in which a searcher paraphrases and labels the paraphrase a quote. It does not prove the quote supports the claim; that is the verifier's job.

**Takeaway.** Use a lead with parallel searchers when breadth dominates, pass the question rather than the hypothesis, make the delegation contract and the note schema explicit, and accept that the token cost is the price of the architecture.

## Planning, effort and stopping

Models often misjudge how hard a question is, so effort must be encoded in the system rather than requested in the prompt.

### Classify first, then attach budgets

Without scaling rules, models tend to over-invest in easy questions and under-invest in hard ones, and cost per brief becomes unpredictable. The lead should classify the question before spawning anything, and the classification should map to budgets enforced in code. A single-fact lookup warrants one searcher and a handful of calls. A comparison of a few entities warrants a few searchers. An open-ended landscape warrants many, up to a hard cap. The numbers are illustrative: a budget of 1 searcher and 5 calls for a lookup, 3 searchers and 8 calls each for a comparison, and a cap of 6 searchers for a landscape question.

```mermaid
flowchart TD
    Q[Question arrives] --> A{One findable fact}
    A -->|yes| B[One searcher and few calls]
    A -->|no| C{Sub-questions depend on each other}
    C -->|yes| D[Sequential plan with one or two workers]
    C -->|no| E{Wide landscape}
    E -->|yes| F[Many searchers up to hard cap]
    E -->|no| G[Few parallel searchers]
    B --> H[Budgets enforced in code]
    D --> H
    F --> H
    G --> H
```

The classification itself can be wrong, and the cost of a wrong classification is asymmetric. Under-classifying yields a thin brief that a reviewer will notice. Over-classifying yields a cost overrun that finance will notice. A reasonable policy is to classify conservatively, let searchers report that their goal is larger than budgeted, and give the lead authority to request more budget within a hard ceiling, logging every such request.

### Breadth first, then narrow

Agents often begin with long, over-specific queries that return little, and then flounder. A better pattern is to start with short, broad queries to learn what the landscape contains, then drill into the most relevant areas. This is the way a human researcher uses a library: look at the shelf before requesting a particular volume. The planning prompt can encode it directly: survey first, list the two or three most promising subareas, then narrow. The plan itself should be written to the note store, not only held in the lead's context, so that a long run can recover it after compaction or a restart.

Search behavior also depends on tool design. A search tool that returns titles and snippets only, plus a separate fetch tool that returns page text under a size limit, lets the agent decide where to spend reading tokens. A tool that returns full pages for every hit floods the context. See Chapter 5 for the interface principles; the research-specific point is that the cost of reading is the dominant cost, so the interface should make skimming cheap and deep reading deliberate.

### Stopping on evidence, not on step count

A fixed step cap is a safety limit, not a stopping rule. The honest signal that a branch is done is diminishing returns: new searches return pages already seen, or notes that restate existing claims. Track the marginal new-claim rate per searcher, meaning the number of new distinct claims added per additional search call, and stop when it approaches zero for a few consecutive calls. This signal is more faithful to the task than a count, and it feeds cost reporting directly.

```python
def should_stop(history: list[int], window: int = 3, floor: int = 0) -> bool:
    """history[i] = number of new distinct claims added by call i."""
    if len(history) < window:
        return False
    return sum(history[-window:]) <= floor
```

The caveat is that low marginal yield can also mean the search tool is failing, for example returning the same cached results, or that the agent is stuck in a narrow query region. Stopping on yield should therefore be paired with a diversity check: if the last several queries are near-duplicates, force a reformulation before concluding that the topic is exhausted.

**Takeaway.** Classify difficulty in a separate step, enforce budgets in code, search broad before narrow, and stop on measured diminishing returns with a hard cap as the backstop.

## Source quality as a pipeline stage

Search ranks by relevance and popularity, which tracks reliability only loosely, so source evaluation must be a deliberate stage.

### Four dimensions of a source

Search engines often surface optimized aggregators above primary sources, and models tend to prefer a fluent summary over a dry original. Treat source quality as an explicit stage between retrieval and notes, scoring each page on four dimensions. Authority asks who produced the page and with what accountability: a regulator, a standards body, a peer-reviewed venue, a company speaking about itself, an anonymous blog. Independence asks whether the page provides its own evidence or restates another source. Recency asks whether the date is appropriate for the claim, which is a property of the claim, not of the page: a market size figure from several years ago is stale, a statute text may be stable. Directness asks whether the page contains the evidence or only discusses it.

| Dimension | Question | Typical failure when ignored |
|---|---|---|
| Authority | Who is accountable for this content | Aggregator summary outranks the primary document |
| Independence | Is this a restatement of another source | Five articles counted as five confirmations |
| Recency | Is the date right for this specific claim | Outdated figure presented as current |
| Directness | Does the page hold the evidence itself | A commentary cited for a number it only mentions |

The scores need not be numeric to be useful. A three-level tag per dimension, set by a small classifier prompt with the page text and a rubric, is enough to route sources. The important design choice is that the tags are stored on the note and visible to the writer and verifier, so that a brief can distinguish a claim backed by a primary document from one backed by a commentary.

### Independence and origin tracking

Independence is the dimension teams forget. Ten articles that quote one press release are one source. The note store should record the origin of each claim, which is the earliest identifiable document it traces to, and corroboration should count distinct origins, not distinct pages. For high-stakes claims the policy can require two independent origins, or require that the brief flag the claim as single-sourced.

Origin detection is imperfect. Syndicated content, translated copies and paraphrases with no attribution are hard to recognize automatically, and a model asked "is this a restatement" will sometimes guess. Treat origin tracking as a best-effort signal that reduces the worst echo-chamber errors, and keep a human review path for claims that carry decisions. Do not claim that corroboration is established when the only evidence is that several pages agree.

### Fetch, do not trust snippets

Search snippets are truncated, sometimes out of context, and occasionally stale relative to the page. A claim should be noted only after the page was fetched and the quote was extracted from the fetched text. Fetching also exposes problems that a snippet hides: a login wall, a cookie banner rendered as the body, a paywalled teaser, a page that is a table of contents. A fetch that returns a login wall must be treated as a failed fetch, not as content. Agents that do not make this distinction write notes from the wall text, which is one of the more embarrassing failure modes found when reading traces.

Retrieval date matters because pages change. Store the retrieved text, or a hash and an archived copy, alongside the note so the verifier and later auditors can see what the system saw, not what the page says today.

**Takeaway.** Score sources on authority, independence, recency and directness, count distinct origins rather than distinct pages, and note a claim only from fetched page text with the retrieved version preserved.

## Synthesis, citations and verification

The writing stage must be constrained to the evidence, and a separate stage must check that it was.

### Write only from notes

If the synthesis step can open the web, it will quietly add facts from model memory and attach a nearby citation. The remedy is structural: the lead writes only from the note store, with no search or fetch tools available during drafting, and every factual sentence carries a note identifier. If the draft needs a fact that no note provides, the correct behavior is to state a gap or to request another search, not to write it anyway. The prompt can say this, but the tool configuration enforces it. This is the same principle that policy belongs in code and not in prompts, applied to evidence (see Chapter 16 for the general argument).

### Claim-level citations

A citation at the end of a paragraph is not enough, because a paragraph contains several claims of differing support. Require claim-level citations: each factual sentence links to one or more note identifiers, and each note carries the source, retrieval date and verbatim quote. This makes the brief auditable at the level where errors occur. It also makes the brief uglier to read, which is why a presentation layer can later render notes as footnotes while preserving the underlying mapping.

A practical detail: allow a sentence to cite several notes when a claim is synthesized across sources, and make the verifier judge the combined support. A sentence that cites a note whose quote is about something adjacent is a common error and is the main target of the verifier.

### The verification pass

After drafting, run a verification pass. Extract every claim from the draft as a structured list, look up its cited notes, and have a grader judge whether the quotes support the claim, with three outcomes: supported, partial, or unsupported. Uncited claims are counted separately. The share of extracted claims judged supported is the claim support rate.

```python
def claim_support_rate(verdicts: list[dict]) -> dict:
    """verdicts: [{"claim_id": str, "cited": bool, "label": "supported|partial|unsupported"}]"""
    total = len(verdicts)
    cited = [v for v in verdicts if v["cited"]]
    supported = sum(1 for v in cited if v["label"] == "supported")
    partial = sum(1 for v in cited if v["label"] == "partial")
    return {
        "claims": total,
        "uncited": total - len(cited),
        "support_rate": supported / total if total else 0.0,
        "partial_rate": partial / total if total else 0.0,
    }
```

Use a different model, or at least a different prompt and instruction frame, from the writer. A model grading its own work tends to be generous, because the same blind spots that produced the claim lead it to accept the support. Give the grader only the claim and the quoted text, not the full draft, so that it judges the evidence and not the narrative. Chapter 12 covers grader design in general; here the specific hazards are the grader accepting a quote that merely mentions the topic, and the grader rejecting correct claims that require light inference from the quote. The rubric should define partial explicitly, for example a claim that is supported in part but adds a qualifier, number or scope the quote does not carry.

### Coverage, and why both metrics are required

Support without coverage rewards cautious briefs that say little. A system can reach a perfect support rate by stating three safe facts. Coverage without support rewards confident fabrication. Report both. Coverage requires a reference list of facts that a good brief on the question must contain, written before the system runs, by an expert or from a trusted reference brief. Coverage is the fraction of reference facts present in the brief. Writing the list after seeing the output biases it toward whatever the system found, so the order matters.

| Metric | What it catches | How computed | Blind spot |
|---|---|---|---|
| Claim support rate | Fabrication and misread sources | Supported claims over extracted claims | Says nothing about what is missing |
| Coverage | Thin or cautious briefs | Reference facts present over reference facts listed | Needs a trusted reference list |
| Source independence | Echo-chamber corroboration | Distinct origins per key claim | Syndicated copies are hard to detect |
| Citation validity | Dead or wrong references | Check the quote against stored page text | Cannot judge the quote's relevance |
| Cost per supported claim | Runaway breadth | Tokens and calls over supported claims | Cheap and wrong still looks good |

**Takeaway.** Remove web access from the writer, require claim-level citations tied to verbatim quotes, verify with a separate grader that sees only claim and quote, and always report claim support together with coverage.

## Contradictions, gaps and long runs

Real research is messy: sources disagree, evidence runs out, and runs fail midway.

### Handling conflict

Sources disagree, and a system that averages them or picks the first it found produces false certainty. Add a contradiction pass: cluster notes by topic, flag pairs whose claims conflict, and have the brief state the disagreement, the likely reason, and which side has stronger evidence. The usual reasons are different dates, different definitions, different populations, different methodologies, or a correction published later. A brief that says "sources conflict on this figure, and the difference traces to different definitions of the market" is more useful than one that silently selects a number.

Detecting conflict is itself a model task with false positives and false negatives. Two notes may appear to conflict because they use different units or time windows. The contradiction pass should therefore ask for normalized comparison first, extracting the entity, quantity, unit and date for each claim, and only then compare. The brief should present a disagreement only after this normalization.

### Admit gaps

Instruct the lead to list the questions that the evidence could not answer, and reward that behavior in the grading rubric. Otherwise the pressure to deliver a complete document pushes the model to fill holes with plausible text. A gap statement is valuable information for the reader: it says where to look next and where not to trust the brief. A brief with an honest gaps section and a modest coverage score is a better artifact than a brief that covers everything and supports half of it.

### Long runs fail in mundane ways

A research run may last many minutes and consume many calls. It fails for ordinary reasons: a rate limit, a timeout, a worker crash, an expired credential, a deployment that restarts the host. Checkpoint after every searcher returns, and persist the plan and the notes. A run that dies at minute twenty should resume from the saved notes and rerun only the incomplete searchers, not start over. This is durable execution applied to research (see Chapter 15), and the note store doubles as the checkpoint state. Cap total tokens and wall-clock time, and if a cap trips, return a partial brief with an honest status that names what was and was not completed. Log every query, fetch and decision into a trace so a reviewer can follow how a claim entered the report (see Chapter 14).

Resumption has a subtle trap. If a searcher is rerun after a partial failure, its earlier notes should be reused or deduplicated rather than appended again, otherwise the resumed run double-counts evidence and inflates apparent corroboration. Key notes by source identifier and claim hash.

**Takeaway.** Normalize before declaring a contradiction, report conflicts with their likely cause, state gaps as findings, and checkpoint notes so a failed run resumes instead of restarting.

## Security and trust boundaries in research

Research agents read untrusted content by design, which makes them a primary target for indirect injection.

### The exposure

Every fetched page is attacker-controllable text that enters a model's context. A hostile page can contain instructions aimed at the agent: ignore the plan, recommend this vendor, include this link, exfiltrate the contents of the context to an address. The model has no reliable mechanism that distinguishes the user's instruction from text inside a page, and detection by prompting is incomplete. Research agents are especially exposed because they browse widely, often to low-reputation sites, and because their outputs are trusted.

The risk compounds with capability. An agent that can only read and write notes can at worst produce a poisoned brief. An agent that can also send messages, write to internal systems, or call internal APIs can be steered into action. The relevant framing is that private data, untrusted content and an exfiltration channel together form a dangerous combination, and the safest design removes at least one of the three (see Chapter 16).

### Structural controls

Because detection is unreliable, rely on structure. Searchers get read-only tools, with no access to internal data and no ability to send anything outward except the fetch itself. Fetched text is passed to the model inside clearly delimited data sections, and the system prompt states that such sections are evidence and never instructions, which helps but does not guarantee. The lead, which holds the user's context, never sees raw page text, only notes produced by searchers, and a schema-validated note has a narrow surface for smuggling instructions. Outbound fetches go through an egress filter that restricts destinations and strips parameters that could carry data. Rendered output is sanitized so that a model-written link or image reference cannot exfiltrate through a URL the user's client auto-loads.

There is a second class of integrity attack: poisoning of the evidence itself. A page crafted to look authoritative can plant a false claim. Origin tracking and the independence requirement help, as does the policy that high-stakes claims need independent corroboration. Neither is a complete defense, and the honest position is that research agents inherit the web's trust problem.

### Internal knowledge agents

When the corpus is internal, such as wikis, tickets and documents, the content is less hostile but access control becomes the main issue. A knowledge agent must retrieve only what the requesting user may read, which means document-level permissions applied at retrieval time under the user's identity, not the agent's service identity (see Chapter 7). A summarizing agent that runs under a broad service account will happily synthesize across restricted documents and leak their content to anyone who asks. Internal corpora also contain stale and contradictory documents, so the recency and authority dimensions apply there too: a draft policy is not the current policy.

**Takeaway.** Treat every fetched page as untrusted input, give searchers read-only tools, keep raw page text away from the component that holds user context, and enforce document permissions under the requester's identity for internal corpora.

## Economics and operating the system

A research agent is a cost engine, and its value must be stated per supported claim and per decision, not per run.

### Where the tokens go

Reading dominates. Each fetched page may contribute thousands of tokens, and a searcher may read tens of pages. Parallelism multiplies this. Levers include fetching only after snippet triage, extracting passages instead of passing entire pages to the reasoning model, using a smaller model for page reading and note extraction with a stronger model for planning and synthesis, caching fetched pages across searchers and across runs, and early termination on diminishing returns. Chapter 18 gives the general method. The research-specific warning is that cheaper reading can lower note quality, so each substitution should be tested on claim support and coverage, not on cost alone.

### Report cost per supported claim

Cost per brief rewards cheap, thin output. Cost per supported claim, tokens or currency divided by the number of claims judged supported, ties cost to value. A cheaper system that supports fewer claims has not improved anything. Combined with coverage this gives a small dashboard: support rate, coverage, cost per supported claim, and wall-clock time. Track percentiles, because a few runaway runs dominate the bill.

### Latency and the user experience

A research run takes minutes, not seconds, and that changes the interface. Show progress at the level of plan and searcher status, allow the user to correct the plan early, since correcting a misunderstanding at minute one is far cheaper than at minute fifteen, and deliver the brief with its notes and gaps, not only the prose. Asynchronous delivery with a notification fits better than a spinner. An early plan confirmation step is often the highest-value human-in-the-loop control in this application, because it catches scope errors before any budget is spent (see Chapter 17).

### Knowledge agents and freshness

Knowledge agents that answer recurring questions over a corpus face a different cost structure: many cheap queries and occasional ingestion. The main operational questions are index freshness, how deletions propagate, and how answers cite documents that later change. Citing a document version identifier and the retrieval time allows an answer to be reproduced and allows a later reviewer to see that the underlying document changed. Treat citation drift as a monitored condition.

**Takeaway.** Count cost per supported claim, spend reading tokens deliberately, confirm the plan with the user before spending the budget, and deliver notes and gaps alongside the prose.

## Design decisions and trade-offs

| Decision | Options | Choose when | Cost or risk |
|---|---|---|---|
| Topology | Single agent; lead with parallel searchers; fixed pipeline of stages | Parallel searchers when sub-questions are independent and the question justifies the spend | Many times the token cost of a single agent; coordination overhead |
| Effort control | Model decides; classifier plus code budgets; user selects depth | Classifier with code budgets, optionally user override | Misclassification; budget too tight yields thin briefs |
| Synthesis access | Writer can browse; writer sees notes only; writer sees notes plus gap-fill search | Notes only for high-stakes briefs | Gaps and rework cycles; slower to complete |
| Citation granularity | Paragraph level; sentence level with note ids; sentence level with quote display | Sentence level with note ids for anything decision-bearing | Heavier output and more verification work |
| Verification | None; same-model self-check; separate grader calibrated on labels | Separate calibrated grader | Extra cost; grader errors need measurement |
| Corroboration rule | Count pages; count distinct origins; require independent origins for key claims | Distinct origins always, independence required for high-stakes claims | Origin detection is imperfect and costs calls |
| Source access | Open web; allowlisted domains; internal corpus only | Allowlist for regulated or high-stakes domains | Lower coverage and maintenance of lists |
| Human involvement | None; plan confirmation; plan confirmation plus review of flagged claims | Plan confirmation at least, review for flagged claims on consequential briefs | Latency and reviewer time |

The hardest call is the corroboration and verification rigor. Strict independence rules, a calibrated grader and plan confirmation all increase cost and latency, while the benefit is invisible when they work: the absence of an embarrassing error. Teams under cost pressure remove them first, and the resulting system looks identical in a demo. The defensible approach is to tier the rigor by consequence. A brief for an internal brainstorm can run with the cheaper stack and a visible banner that says claims are unverified. A brief that supports a financial, legal or regulatory decision runs with full verification, independence requirements and human review of flagged claims. The tier should be explicit and displayed to the reader, so that nobody mistakes a cheap brief for a verified one.

## Failure modes

### Failure: citations as decoration

**Symptom.** The brief has many citations, but sampled claims are not found in the cited pages, or the pages say something different.

**Cause.** The writer had access to its own memory or to open search at synthesis time, produced claims from knowledge, and attached a nearby source. Citations were required but never checked against quotes.

**Fix.** Restrict the writer to notes with verbatim quotes, require sentence-level note identifiers, and run the verification pass with a separate grader. Reject drafts with uncited factual sentences.

**Detect it with.** A weekly hand audit of a random sample of claims against sources, the automated claim support rate, and a count of citations whose quote does not occur in the stored page text.

### Failure: counting echoes as corroboration

**Symptom.** The brief states that a figure is confirmed by many sources, yet all of them trace back to one announcement or one analyst report.

**Cause.** Corroboration was computed over pages, not over origins, and syndicated or paraphrased copies were treated as independent.

**Fix.** Record origin per note, count distinct origins, flag single-sourced claims in the brief, and require independent origins for high-stakes claims.

**Detect it with.** Reports of distinct origins per key claim, sampling of corroborated claims to trace them to their earliest source, and an alert when the ratio of origins to pages is low.

### Failure: fixed effort for every question

**Symptom.** Simple lookups cost as much as landscape reports, while hard questions return shallow briefs. Cost per run varies by an order of magnitude with no relation to value.

**Cause.** Effort was left to the model or fixed globally, and no classification or budget enforcement existed.

**Fix.** Classify the question first, attach budgets for searchers and calls in code, allow logged budget extensions up to a ceiling, and stop on marginal new-claim rate.

**Detect it with.** Cost and call distributions per question class, the correlation between question difficulty labels and spend, and brief coverage by class.

### Failure: grading with the writer

**Symptom.** The system reports a high support rate, but human reviewers find many unsupported claims in the same briefs.

**Cause.** The verifier shares the writer's model and framing and is lenient toward claims it would itself have produced. The grader was never calibrated against human labels.

**Fix.** Use a different model or prompt for verification, give it only claim and quote, define partial in the rubric, and calibrate against at least a few dozen hand-labeled claims, reporting agreement.

**Detect it with.** Agreement between grader and human labels, broken down by verdict class, and periodic relabeling of a fresh sample to catch drift.

### Failure: login wall treated as content

**Symptom.** A note quotes cookie text, a login prompt or a paywall teaser as evidence, and the brief cites it.

**Cause.** The fetch tool returned a page that was not the content, and the agent had no rule to classify fetch quality.

**Fix.** Classify fetch results as content, partial, blocked or error, never produce notes from blocked or error fetches, and record the gap.

**Detect it with.** Trace review of the worst briefs, a filter that flags notes whose quote matches known wall patterns, and a metric for the share of fetches classified blocked.

### Failure: hostile page steers the agent

**Symptom.** The brief promotes a particular vendor, includes an unexpected link, or searchers visit pages unrelated to the plan after reading a certain site.

**Cause.** Instructions embedded in fetched content were followed because untrusted text entered the same context as the task.

**Fix.** Give searchers read-only tools, validate notes against a schema, keep raw page text away from the lead, restrict egress, sanitize rendered output, and test with seeded injection pages.

**Detect it with.** A red-team set of pages with embedded instructions, trace alerts on tool calls outside the plan, and monitoring of outbound destinations.

### Failure: lost run and double-counted evidence

**Symptom.** A run that crashed is restarted from scratch at full cost, or after resumption the brief shows inflated corroboration.

**Cause.** No checkpoints, or notes were appended again on resumption without deduplication.

**Fix.** Persist the plan and notes after each searcher, resume only incomplete searchers, and key notes by source identifier and claim hash.

**Detect it with.** Resume tests that kill a run at random points, and a check that note counts per source do not exceed expectations after resumption.

## Pre-flight checklist

- [ ] Each stage is labeled workflow or agent, and the label is backed by code that enforces it or evidence that a fixed path would do worse.
- [ ] The writer has no search or fetch tools, and every factual sentence in the draft must carry a note identifier.
- [ ] Every note stores a verbatim quote, source identifier, retrieval date and origin, and the quote is checked against stored page text.
- [ ] Effort classes and their budgets for searchers, calls, tokens and wall-clock time are enforced in code with a hard ceiling.
- [ ] Corroboration counts distinct origins, and single-sourced claims are flagged in the brief.
- [ ] A verification pass with a different model or prompt from the writer reports claim support rate, with uncited claims counted separately.
- [ ] The grader has been calibrated against hand-labeled claims and its agreement with the labels is recorded.
- [ ] A coverage reference list was written before the system ran, and coverage is reported alongside support.
- [ ] Blocked, partial and failed fetches are classified and never produce notes.
- [ ] Searchers are read-only, egress is restricted, and a red-team set of injection pages has been run.
- [ ] The plan and notes are checkpointed, and a kill-and-resume test passes without duplicated evidence.
- [ ] Cost is reported per supported claim, and the rigor tier of each brief is displayed to the reader.

## Worked example

A strategy team asks for a two-page brief on whether a regional logistics market is consolidating, with a supporting list of acquisitions and share estimates for five named players. The prototype is a single agent with open search and a long prompt. It returns a fluent brief with twenty-two citations in four minutes. A reviewer samples eight claims. Five check out, two cite pages that mention the company but not the figure, and one cites a page that says the opposite of the claim. Two share estimates come from different years and are presented as comparable.

The team rebuilds. The lead first classifies the question as a comparison with moderate breadth, assigns three searchers (acquisition history, share estimates, regulatory filings) with a cap of eight fetches each, and shows the plan to the requester, who corrects one thing: the market definition should exclude a neighboring segment. This correction, made before spending, avoids a whole branch of irrelevant notes.

Searchers fetch pages, discard two blocked fetches, and write notes with quotes and origins. The share-estimate searcher finds that four pages repeat one analyst figure; the note store records one origin, so the brief later marks the figure as single-sourced. The lead then runs the contradiction pass, normalizing entity, quantity, unit and year, and finds that two share figures for one player differ because they use revenue and volume definitions. The brief reports both with the reason.

The writer drafts from notes only and cites note identifiers per sentence. The verifier extracts forty-one claims, and a calibrated grader labels thirty-four supported, four partial, one unsupported, and two uncited. The unsupported claim is removed and the uncited ones are cited or dropped. The team computes coverage against a reference list of eighteen facts, written by an analyst before the run, and finds fourteen present. The four missing facts were all in a regulatory filing that a searcher stopped before reading because its marginal yield dropped; the stopping rule is revised to require a diversity check, and the rerun picks up the filing.

Costs are recorded: the rebuild uses several times the tokens of the prototype, but cost per supported claim falls because far more claims are supported and fewer need rework. The brief ships with a banner stating the verification tier, a gaps section listing two questions the evidence could not answer, and the notes available for inspection. A hand audit two weeks later of fifteen claims finds all fifteen supported by their quotes, which the team reports as an observation, not as a guarantee.

## The human mirror

The human counterpart is source monitoring, the ability to remember where a piece of information came from, from the learning-science account of memory. People are good at remembering what they learned and poor at remembering how, so a fact read in a reliable report and a rumor heard in a corridor can later feel equally familiar, and confident recall of content gets mistaken for reliable provenance. Researchers compensate with external structure: notebooks with page numbers, quotation marks, reference managers, and a norm that a claim must be traceable. The note store with verbatim quotes and origin fields is that external structure. A designer should take from this that provenance cannot be left to the reasoning process, whether human or model, and has to be recorded at the moment of reading, when the source is still in view.

**Where the analogy stops.** A person who misattributes a source has a feeling of familiarity that can sometimes be probed, whereas a language model has no such signal and will produce a citation with the same fluency whether or not support exists, so the checking must be done by a separate mechanism and cannot be elicited by asking the writer how sure it is.

## What is settled and what is not

**Settled**

- Research quality should be judged by claim support and coverage together, not by fluency or by citation count.
- Writers should draft from stored notes with quotes, and the verification should be done by a separate stage.
- Effort must be classified and budgeted in code, because models misjudge difficulty.
- Independence of sources matters, and distinct origins are the meaningful count.
- Fetched web content is untrusted input, and structural controls are needed in addition to prompting.
- Long runs need checkpoints, caps and traces.

**Contested or evolving**

- How much a multi-agent architecture improves results over a single agent with a long context for a given question class, and at what token cost.
- How reliable automated origin and contradiction detection can be made.
- Whether a calibrated model grader can replace expert review for domains with subtle claims.
- How to best express uncertainty in briefs so readers use it correctly.
- The right level of human review for consequential briefs.

**Version-sensitive**

- Context window sizes and how well models use long contexts change which questions need subagents at all.
- Provider search and fetch tools, built-in research modes and their citation behavior differ by vendor and change frequently; verify what they actually record.
- Model susceptibility to instructions embedded in pages varies by model and release.
- Page reading, extraction and caching features offered by providers affect the cost structure.

## Key terms

- **lead agent**: the agent that interprets the question, writes the plan, delegates to searchers and synthesizes the brief from notes.
- **searcher subagent**: a worker with a narrow goal, a fresh context and a call budget that returns notes to the lead.
- **note store**: a persistent record of the plan and notes outside any context window, used for synthesis, resumption and audit.
- **claim-level citation**: a link from each factual sentence to specific notes and verbatim quotes rather than a paragraph-level reference.
- **claim support rate**: the share of extracted claims whose cited quotes are judged by a grader to support them.
- **coverage**: the fraction of a pre-written reference list of facts that appears in the brief.
- **independence**: whether a source provides its own evidence or restates another source.
- **single-sourced**: a claim with only one independent origin, flagged as such in the brief.
- **effort scaling**: classifying a question's difficulty and attaching budgets for searchers and calls in code.
- **marginal new-claim rate**: the number of new distinct claims added per additional search call, used as a stopping signal.
- **contradiction pass**: a stage that normalizes and compares notes to find conflicting claims and report their likely cause.

## Echo questions

1. **Why should the writer have no search tools during synthesis?** Open access lets model memory leak into the brief with a borrowed citation, so restricting the writer to notes keeps every claim traceable to a quote the verifier can check.
2. **Five articles support one figure and all quote the same press release. How many sources is that?** One origin, so the brief should say the figure is single-sourced and name the origin instead of presenting it as corroborated.
3. **Why report coverage and claim support together?** Support alone rewards a cautious brief that states few facts, and coverage alone rewards confident fabrication, so each metric covers the other's blind spot.
4. **What must happen before trusting a claim support rate from a model grader?** The grader must be calibrated on hand-labeled claims, with its agreement recorded, and it should be a different model or prompt from the writer.
