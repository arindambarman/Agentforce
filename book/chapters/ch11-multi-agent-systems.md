# Chapter 11: Multi-agent systems and delegation

## Before you read

Think of a task you would hand to a team of three or four people rather than one. Before reading on, write down what the team would need that a single person would not: shared notes, a meeting, a written brief, a person who merges the pieces. Then predict which of those costs would also appear if each team member were a language model with its own context window and no memory of the others.

## Why this matters

Multi-agent designs are the most over-adopted pattern in agentic engineering. They look natural, because organizations are made of specialists and diagrams of cooperating boxes are easy to draw. But every additional agent adds messages, duplicated context, a new place for assumptions to diverge and a new place for cost to accumulate. A system that splits a coupled task across five agents can spend several times the tokens of a single loop, produce inconsistent edits, and, when finally measured against a single-agent baseline, deliver no better quality. The common failure is not that multi-agent systems cannot work. It is that teams adopt them before establishing that one agent is insufficient, and then have no instrument to tell whether the added structure is paying for itself.

The opposite error exists too. Some problems really do exceed what one context window and one sequential loop can do: research across hundreds of sources, review of a repository too large to hold in memory, or independent investigations that would take hours if serialized. For those, delegation to subagents is often the difference between a feasible and an infeasible design. The skill is to recognize the shape of the problem, choose the smallest topology that fits it, specify the interface between agents as carefully as an interface between services, and measure the result against the simpler alternative.

In this chapter:

- When one agent is enough, which two problem shapes justify more, and which cheaper fixes to try first.
- The four topologies (supervisor, hierarchy, handoff or swarm, blackboard), their control and failure properties, and how real systems blend them.
- The sources of coordination overhead: tokens, latency, compounding error and diverging assumptions.
- How to design the messages and shared state that cross agent boundaries, including ownership rules.
- The delegation contract: what a brief must contain, how to set effort budgets and stopping rules, and what a result must return so the lead can trust it.
- How to choose a topology and measure it against a single-agent baseline.

The loop that every agent runs is covered in Chapter 3, the budget that messages consume in Chapter 4, and the workflow patterns that often substitute for multi-agent designs in Chapter 9. Chapter 13 covers trajectory-level evaluation of multi-agent runs, Chapter 14 tracing across agent boundaries, Chapter 16 the security consequences of agents trusting each other, and Chapter 18 the cost arithmetic.

## When one agent is enough

A single agent with good tools is the correct default, and a multi-agent design has to earn its place against it.

### The default and why it holds

A single loop keeps all relevant context in one window, produces one trajectory to read, and fails in ways an engineer can reason about. When something goes wrong, there is one sequence of model and tool steps to inspect, and the cause is usually visible in it. A multi-agent system replaces that single trajectory with several, plus the messages between them, and the cause of a failure may be in the brief that one agent wrote for another, which neither trajectory shows in full.

Published accounts from teams that built multi-agent research systems report that these systems consume far more tokens than a single chat interaction and that they pay off on tasks where the value of the answer justifies the spend. The exact multiples depend on the system and are not something to import into a plan; the direction is consistent across practitioner reports. Treat extra cost as a given and ask what buys it back.

There is also a quieter cost, the loss of shared understanding. Within one context, the model that made a design decision on turn four can see that decision on turn forty. Across agents, the decision has to be written into a message, and whatever the message omits is lost to the receiver. The more tightly coupled the work, the more that omitted material matters.

### Two problem shapes that clear the bar

Two shapes of problem reliably justify more than one agent. The first is breadth-first work: many independent directions to explore, where each direction can proceed without seeing the others. Researching a question across many sources, surveying a set of vendors, or checking a list of independent claims all have this shape. Parallel agents cover more ground in less wall-clock time, and each can pursue a direction deeply without crowding the others out of a shared window.

The second is context overflow: the relevant material exceeds what one window can hold or reason over well, so separate contexts each hold a slice and return a distilled result. Reviewing a large codebase module by module, or reading a long document set section by section, fits this shape. In both shapes the gain comes from isolation and parallelism, and in both the subtasks are mostly independent. That independence is the property to test for before anything else.

### Shapes that usually lose

Tightly coupled work usually loses. Most feature-level coding tasks involve many interdependent edits that need a shared model of the code: a change to a function signature affects callers, tests and documentation that must stay consistent. Splitting those edits across agents invites each to make locally reasonable and globally inconsistent choices. If subtasks need to see each other's intermediate decisions constantly, the communication cost exceeds the parallel gain.

A useful screening question is how often one worker would need to read another worker's partial output to do its own job well. If the answer is rarely, parallel delegation is plausible. If the answer is constantly, either keep the work in one loop or use a pipeline where one agent finishes before the next starts, which is a workflow in the sense of Chapter 9 rather than a multi-agent swarm.

### Cheaper options to exhaust first

Many problems that look like they need more agents are really tool, retrieval or context defects. An agent that does poorly because its search tool returns noisy results will not do better when three copies of it search in parallel. An agent that loses track of its goal on long tasks may need better context management (see Chapter 4) or a plan file rather than a supervisor. A task with fixed, known steps may need a prompt chain or a routing workflow (see Chapter 9) rather than any agent topology at all.

Teams often add an agent to fix what is really a retrieval defect, and the symptom moves rather than disappears: the new agent now receives the same poor evidence and produces a confident summary of it. A sound order of operations is to fix tool descriptions, then context handling, then try a workflow pattern, and only then consider adding agents, with a measured single-agent baseline in hand.

**Takeaway.** Start with one agent and a measured baseline; add agents only for breadth-first or context-overflow problems whose subtasks are largely independent, after cheaper fixes have failed.

## The four topologies

Each topology is a different answer to who owns control, who owns context, and who may talk to whom.

### Supervisor

In the supervisor topology, one agent receives the task, delegates pieces to specialists or workers, and merges the results. Published vendor guidance on agent patterns calls the single-level version orchestrator-workers, and it is the most common production shape. Control and context ownership are centralized, which makes behavior predictable: the supervisor decides what gets done, in what order, and when the work is finished. Debugging is straightforward because every delegation passes through one place.

The costs are equally centralized. The supervisor is a bottleneck, since workers wait for it to read their results and decide the next step. It is a single point of failure: if it misreads one result or drifts from the goal, nothing downstream corrects it. And it must carry enough context to merge well, which limits how much each worker can usefully return. A supervisor whose window fills with raw worker output is back to the context overflow problem it was meant to solve, so the result contract (below) matters more than the topology.

```mermaid
flowchart TD
    U[User task] --> S[Supervisor]
    S -->|brief A| W1[Worker A]
    S -->|brief B| W2[Worker B]
    S -->|brief C| W3[Worker C]
    W1 -->|distilled result| S
    W2 -->|distilled result| S
    W3 -->|distilled result| S
    S --> R[Merged answer]
```

### Hierarchy

A hierarchy is supervisors of supervisors. Large problems decompose recursively, so no single agent coordinates more workers than it can manage. A research product might have a lead that assigns topics to section leads, each of which fans out to source-reading workers. The recursion limits fan-out per node and lets each level work at its own granularity.

The price is depth. Every level adds latency, since a result must travel up through each summarizer, and every level loses detail, since each summary drops something. Information degrades as it moves toward the root, and a fact that mattered to the top-level decision may have been judged unimportant three levels down. Most systems that call themselves hierarchical are two levels deep; deeper trees need strong evidence that the width they handle could not be handled by a flatter design with a larger fan-out.

### Handoff or swarm

In a handoff topology, peer agents pass control directly to one another, each deciding who goes next. A triage agent hands a customer to billing, and billing hands to a refund specialist. The conversation continues with whichever agent now holds control, usually with the history or a summary passed along. There is no central owner, so no bottleneck, and each agent can be small, with a narrow prompt and a narrow tool set, which often improves tool selection (see Chapter 5).

The weakness is diffuse responsibility. No single agent is accountable for the whole outcome, and loops are possible: two agents can hand a case back and forth, each believing the other is the right owner. Handoffs need explicit rules, such as a maximum number of transfers, a rule that a handoff must include a reason, and a terminal agent or human escalation path. In customer-facing systems the handoff is also visible to the user as inconsistent tone or repeated questions, which makes a clean transfer of context a product requirement, not only an engineering one.

### Blackboard

In a blackboard topology, agents read and write a shared store and react to changes, often through events. A document, a task board or a database acts as the common workspace, and agents pick up work that matches their specialty. It decouples agents in time and suits asynchronous or long-running work, where agents come and go.

Shared state invites the classic problems of concurrent systems: conflicting writes, stale reads, unclear ordering and no one responsible for consistency. A blackboard needs the same discipline as any shared data structure: schemas for what may be written, versioning or compare-and-set on updates, and ownership rules saying which agent may modify which field. Without them, one agent's assumption silently overwrites another's, and the failure surfaces much later as an unexplained inconsistency in the output.

### Blending shapes

Real systems blend these shapes. A research product might use a supervisor with parallel workers, each of which runs its own small loop, with results posted to a shared store for a final writer to read. A support product might use handoffs among front-line agents and a supervisor-style escalation agent for hard cases. The labels are useful for reasoning, not for classification.

The practical advice is to draw the message flow for the specific system before building it and to mark every arrow with what it carries. Arrows that carry full transcripts are a warning sign, since they duplicate context and cost tokens at every hop. Arrows that carry short, structured results are healthy. An arrow with no clear payload usually signals an agent boundary that has no reason to exist.

| Topology | Control | Strength | Typical failure |
|---|---|---|---|
| Supervisor | Central | Predictable, easy to debug | Bottleneck, merge errors |
| Hierarchy | Recursive | Bounded fan-out per node | Latency and detail loss per level |
| Handoff or swarm | Distributed | Small focused agents | Loops, diffuse accountability |
| Blackboard | Shared state | Asynchronous, decoupled | Conflicting writes, stale reads |

**Takeaway.** Choose the topology by who must own control and context; draw every arrow with its payload, and treat full-transcript arrows as defects.

## Coordination overhead

Every boundary between agents has a price, and the price is paid in tokens, time, correctness and debuggability.

### Token and latency cost

Each agent starts with its own system prompt, its own tool definitions and whatever brief it receives, and it re-reads that material on every turn of its own loop. A supervisor with four workers therefore pays for five copies of fixed context (for example, if each copy is 6,000 tokens and each agent runs ten turns, the fixed context alone is about 300,000 tokens read, before any task content), plus the brief and result of each delegation, plus the supervisor's own reading of results. Parallelism reduces wall-clock time only if subtasks are really independent and the supervisor does not wait on the slowest worker to proceed.

Latency has a structure worth understanding. A fan-out runs at the speed of its slowest member, so a single worker that takes ten turns where its siblings take three sets the pace for the whole stage. Retries compound this, and so does depth in a hierarchy. Setting per-worker turn and time budgets, and designing the supervisor to proceed with partial results when one worker exceeds its budget, are the two most effective controls (see Chapter 18 for the arithmetic).

### Compounding error

A chain of steps, each correct with some probability, is correct end to end with a probability that is the product. Multi-agent systems add steps: a brief that is slightly wrong, a worker that slightly misreads it, a result that slightly misrepresents what was found, a merge that slightly overweights one source. Each step may look acceptable on its own and the product still be poor.

Compounding is one reason to prefer structured, checkable interfaces between agents. A result contract that requires sources and a confidence note lets the supervisor catch some errors at the boundary rather than carrying them forward. It is also a reason to be skeptical of long chains, since an arithmetic illustration helps: if each of six stages is right nine times in ten, the chain is right about half the time. The numbers are illustrative; the shape of the argument is not.

### Diverging assumptions

The failure that is hardest to see is silent divergence. Two agents working on related subtasks each fill gaps in their briefs with plausible assumptions, and those assumptions differ. One assumes prices are quoted in a given currency and the other does not; one treats a date range as inclusive and the other as exclusive. Nothing errors. The merged output contains a contradiction, or worse, a consistent-looking blend of incompatible facts.

The defense is to make shared assumptions explicit in every brief that touches them and to have the supervisor own a short list of common definitions and conventions, passed to all workers. A second defense is a consistency check at merge time, which can be a code-based validator for typed fields or a reviewer agent for narrative content (see Chapter 10 for evaluator loops).

### The coordination tax in practice

A team splits one coding task across five cooperating agents. Token spend climbs sharply, two agents silently overwrite each other's assumptions, and a single-agent baseline measured later matches the quality. This pattern is common enough to treat as the default hypothesis when a multi-agent system underperforms: the structure added cost without adding capability.

The remedy is not to avoid multi-agent designs but to price them. Before building, estimate the number of agents, turns per agent and fixed context per agent, and compare the total with the single-agent estimate. After building, compare quality and cost on the same eval set. If the multi-agent version does not win on quality or on a metric the business values, such as time to answer, it should not ship.

**Takeaway.** Coordination costs tokens, time and correctness; price the design before building and compare it with the single-agent baseline afterwards.

## Context, state and message design

What crosses an agent boundary, and who owns what, determine whether the system behaves like a team or like a rumor chain.

### What a message should carry

Messages between agents are the interface of the system, and they deserve the care given to an API. A good message states the task or result, the evidence or reasoning needed to use it, and the assumptions it relies on. It does not carry the sender's full history. Passing the whole transcript to the receiver reproduces the context overflow the split was meant to avoid and exposes the receiver to the sender's mistakes and dead ends.

There are two failure directions. Under-specified messages leave the receiver guessing. Over-specified ones bury the signal. A practical heuristic is to write the message so that a competent person with no access to the sender's history could act on it, and then remove anything that person would not need. Chapter 4 describes the same budgeting discipline applied to a single window.

### Shared state and ownership

When agents share state, such as a plan, a file set or a table of findings, each piece of state needs one owner who may change it, and others read only or propose changes. Ownership removes the ambiguity that produces silent overwrites. In a coding setting this may mean assigning each agent a disjoint set of files; in a research setting, each worker writes to its own section of a findings store and only the supervisor edits the synthesis.

Where multiple writers are unavoidable, treat the state like a database: use version numbers or compare-and-set so a stale write fails visibly, and keep an append-only log of changes so the history can be reconstructed. The point of these mechanisms is not elegance; it is that a conflict becomes an error message the harness can handle rather than a silent corruption someone finds next week.

```python
class SharedStore:
    """Versioned key-value store: a stale write fails loudly."""
    def __init__(self):
        self.data = {}      # key -> (version, value, owner)
        self.log = []       # append-only history

    def read(self, key):
        return self.data.get(key, (0, None, None))

    def write(self, key, value, owner, expected_version):
        version, _, current_owner = self.data.get(key, (0, None, owner))
        if current_owner != owner:
            raise PermissionError(f"{key} is owned by {current_owner}")
        if version != expected_version:
            raise ValueError(f"stale write to {key}: have {version}")
        self.data[key] = (version + 1, value, owner)
        self.log.append((key, version + 1, owner))
```

### Handing off conversational state

In handoff topologies the receiving agent must know what has been established. Passing the full conversation is simple and wasteful; passing a summary is cheaper and risks dropping something. A middle path is a structured handoff record with fixed fields: the user's goal, facts already confirmed, actions already taken, what is pending and why the transfer occurred. The receiving agent then starts from a compact, checkable state, and the user is not asked to repeat themselves.

A handoff record also gives the harness something to validate. A transfer that arrives without a reason, or that names an agent that does not exist, can be rejected before the receiving loop starts. Loop prevention then becomes an ordinary check, such as a counter on transfers per conversation.

### Isolation as a security boundary

Agent boundaries can also be trust boundaries. A worker that reads untrusted web pages should not hold credentials or tools that can take consequential actions, because an injected instruction in a page may steer it. Separating a reader with no write tools from an actor with write tools but no direct contact with untrusted content is one of the more effective structural defenses (see Chapter 16). Note that this works only if the messages crossing the boundary are treated as untrusted data by the receiver, not as instructions.

**Takeaway.** Treat inter-agent messages as an API: compact, structured, assumption-bearing, with one owner per piece of shared state and untrusted content kept on the safe side of a boundary.

## The delegation contract

A delegation is a contract between two programs that share no memory, and its quality is the main determinant of whether subagents help.

### Isolation is the feature

A subagent is a fresh model loop with its own context window, started by a lead agent to complete one bounded subtask. The central benefit is context isolation: the subagent can read twenty pages, run forty searches and chase three dead ends without any of that debris entering the lead's window. The lead receives a distilled answer and keeps its context for coordination and synthesis. Parallelism is a frequent bonus, not the point.

The cost mirrors the benefit. The subagent knows nothing the lead has not written down, so every missing detail in the brief becomes a guess, and it cannot ask clarifying questions cheaply because each round trip costs the lead a turn. A practical test of whether isolation is paying off compares the lead's context size at the end of a run with what it would have been had the lead done the work itself. If the difference is small, the subagents add overhead without protection.

### Anatomy of a brief

Vague briefs are the most common cause of subagent failure. A brief such as "research the competitor landscape" gives no stopping rule, no format and no way to avoid overlap with a sibling. A useful brief has five parts: an objective stated as a single answerable question, an output format the harness can check, a tool allowlist, boundaries that name what is out of scope, and an effort budget that says how much work is proportionate.

Beyond the five parts, two additions pay off. The first is the reason the answer is needed, since a worker who knows the downstream use makes better judgment calls about what to include. The second is the names of sibling tasks, so the worker knows what to leave alone and does not duplicate work another worker is doing. Write the brief for a competent contractor who has never seen the project.

```text
OBJECTIVE: What are the published list prices of vendors X, Y and Z
  for the entry-level plan, as of the vendors' own pricing pages?
WHY: The lead is building a cost comparison table; only prices matter.
OUTPUT: JSON list of {vendor, plan, price, billing_period, source_title,
  retrieved_note}. At most 150 words of notes in total.
TOOLS: web_search, fetch_page. No other tools.
OUT OF SCOPE: features, reviews, enterprise pricing (sibling task B covers
  features; sibling task C covers enterprise).
BUDGET: up to 8 tool calls. Stop when all three vendors have a price with
  a source, or when the budget is spent; report what is missing.
```

### Effort budgets and stopping rules

Models cannot reliably judge proportion on their own. Without guidance, a subagent given a simple lookup may run a dozen searches, while one given a hard question may stop after two. Put scaling rules in the brief: for example one source and two turns for a fact check, a handful of sources for a comparison, a larger allocation for a broad survey. The numbers are starting points to tune against measured results, not constants.

A budget is a ceiling, and a completion criterion is the target. State what a complete answer looks like, such as three named vendors each with a price and a source, so the worker can tell when it is done instead of searching until the turn cap. Workers given only a ceiling tend to use all of it. The harness should also enforce the ceiling in code, because a brief is a request, not a control (see Chapter 3 on loop limits and Chapter 15 on enforcing budgets).

### Writing for non-overlap

Parallel workers waste effort when their briefs overlap, and the lead then pays to read duplicate results. Non-overlap has to be designed: partition the space by entity (one vendor per worker), by source type (documentation, forums, filings), or by time range, and state the partition in each brief. Where partitions cannot be clean, say which worker owns the boundary cases.

The lead should also decide how many workers to launch from the shape of the question, not by habit. A simple question may warrant one worker or none; a comparison across several entities may warrant one per entity; a broad survey may warrant more. Unconditional fan-out of a fixed number of workers is a common source of waste.

**Takeaway.** A brief needs a single objective, a checkable output format, a tool allowlist, explicit boundaries, an effort budget and a completion criterion, with the budget enforced by the harness.

## Result contracts and synthesis

The return path matters as much as the brief, because the lead's judgment is only as good as what it receives.

### What a result must contain

A result contract defines what the subagent returns. The aim is a distilled answer the lead can use without rereading the work. A useful contract has a status field (complete, partial or failed), the answer in a fixed structure, the evidence for each claim with a pointer to its source, a note on what was not found or could not be verified, and a short account of anything surprising. Returning pointers to artifacts, such as a saved file path, rather than the artifact contents keeps the lead's window clear.

Structured results let the harness validate before the lead reads. A result that fails its schema can be sent back to the worker for repair with a specific error, which costs far less than letting the lead reason over malformed text. Chapter 8 covers the mechanics of schema enforcement and repair.

### Honest partial results

A worker that cannot finish should say so. A contract that rewards only complete answers teaches the worker, through its prompt, to fabricate completeness: to fill gaps with plausible guesses or to omit the fact that a source was unavailable. Make partial and failed statuses legitimate outcomes, and require the worker to state what is missing and what it tried.

The lead, for its part, needs a policy for partial results: proceed with what exists and flag the gap in the final answer, retry with a narrower brief, or escalate to a human. The right choice depends on the stakes. For a customer-facing answer, an acknowledged gap is better than a confident error; for an internal exploration, proceeding is usually fine.

### Verifying before trusting

The lead should not accept a result simply because it is well formatted. Cheap checks catch many problems: do the cited sources exist and support the claim, do numbers in the result agree with each other, does the answer address the objective in the brief rather than a nearby question? One failure pattern is a worker that answers a different question from the one asked, often because the brief was ambiguous; a lead that checks the answer against its own objective catches this at once.

For high-stakes claims, use an independent check: a second worker with a different approach, a code-based validator, or a human reviewer. The additional cost is justified where an error is expensive and diminishes where it is not. Avoid the pattern in which the lead asks the same worker to verify its own result; the worker tends to confirm.

### Synthesis without reading everything

The lead's job is synthesis, and its window is the scarce resource. If three workers each return a page-long dump, the lead burns context reading and then reasons poorly over a pile it cannot finish. Cap result sizes in the contract, require the most important findings first, and have the harness truncate with a visible marker if a worker exceeds the cap.

A good synthesis step also tracks provenance, so that each claim in the final answer can be traced to a worker and a source. That requirement is useful for users and also for evaluation: when the final answer is wrong, provenance shows whether the error came from a worker, from the brief or from the merge.

**Takeaway.** Define what a result must contain, allow honest partial results, verify against the original objective, and cap result size so the lead can synthesize without drowning.

## Choosing and measuring a topology

A topology is a hypothesis about where structure helps, and it should be tested like one.

### Establish the baseline first

Before building a multi-agent design, build or approximate the single-agent version and run it on a representative eval set (see Chapter 12). That baseline gives a quality score, a cost per task and a latency distribution. Every multi-agent variant is then judged by what it adds over the baseline, per task type. It is common to find that the multi-agent version wins on the breadth-first slice of cases and ties or loses on the rest, which suggests routing: send breadth-first queries to the multi-agent path and others to the single agent.

If building a baseline is hard because the task does not fit in one window, approximate it by giving the single agent the same tools and a generous budget, and note the limitation when reporting results.

### What to measure

Quality, cost and latency are the three headline metrics, but multi-agent systems need a few more. Track tokens per task broken down by agent, so that cost concentrations are visible. Track the number of delegations and the proportion that returned partial or failed results. Track duplicate work, for example the overlap in sources visited by different workers. Track handoff counts and loops in handoff topologies. Track the size of the lead's context at the end of the run, which indicates whether isolation is working.

Trajectory-level grading matters here because a correct final answer can hide a wasteful path, such as five workers doing work one could have done. Chapter 13 describes how to grade trajectories and run repeated trials, which are essential because multi-agent runs vary more from run to run than single-agent runs.

### Ablations

To learn which parts of the design matter, remove them one at a time. Run with half the workers, with a smaller effort budget, with the verification step disabled, or with a flatter hierarchy, and compare. An ablation that changes nothing identifies a component that is not paying for itself and can be removed. An ablation that degrades quality sharply identifies a load-bearing element, and a reviewer should check that it is robust.

Ablations also guard against a subtle failure: improvements attributed to the topology that come from a better prompt or better tools introduced in the same change. Change one thing at a time, and use the same eval set and the same grader versions throughout.

### A decision procedure

A workable procedure is as follows. Characterize the task: is it breadth-first, context-bound, tightly coupled or sequential? If tightly coupled or sequential, stay with a single agent or a workflow. If breadth-first or context-bound, start with a supervisor and workers, one level deep. Add handoffs only where the domain naturally divides into specialties with clean transfers, and add a blackboard only where work is asynchronous and long-running. Add levels to a hierarchy only when fan-out per node is demonstrably too large. At each step, measure against the previous design.

Document the decision and the numbers behind it. A topology chosen with evidence can be revisited when models or tools change; one chosen by enthusiasm is hard to defend or retire. As models improve at holding long context and following long plans, some multi-agent designs that were once necessary may become unnecessary, which is another reason to keep the baseline alive.

**Takeaway.** Build the single-agent baseline first, measure per-agent cost and delegation outcomes, run ablations, and let evidence decide the topology.

## Design decisions and trade-offs

| Decision | Options | Choose when | Cost or risk |
|---|---|---|---|
| Single agent or multiple | One loop; supervisor with workers; handoffs | Single for coupled work; supervisor for breadth or overflow | Multiple agents multiply tokens and failure surfaces |
| Topology | Supervisor, hierarchy, handoff, blackboard | Supervisor by default; handoff for clean specialties | Hierarchy loses detail; handoff risks loops; blackboard risks conflicts |
| Fan-out width | Fixed number; scaled to the question | Scale to question shape with a cap | Fixed fan-out wastes tokens; unbounded fan-out blows budgets |
| Worker context | Full history; brief only; brief plus shared notes | Brief only unless the worker needs history | Full history duplicates cost and spreads mistakes |
| Result format | Free text; schema with evidence; artifact pointer | Schema with evidence for anything the lead must merge | Free text is hard to validate; schemas need maintenance |
| Verification | None; code checks; independent worker; human | Match to stakes; code checks first | Independent checks add cost; none lets errors propagate |
| Worker autonomy | Read-only; scoped write; full tools | Least privilege matching the brief | Broad tools raise blast radius under injection |

The hardest call is usually whether to split at all, because the pressure to split is organizational and the evidence against it is statistical. A diagram with many specialist boxes is easy to present and review, while a measured finding that one agent matches the quality takes an eval set and discipline to produce. The defensible stance for a review is to require a single-agent baseline number alongside any proposal for more agents, and to treat a missing baseline as an open defect. When the baseline is genuinely infeasible, state that plainly and set a cost and latency budget the design must meet in production, with a plan to simplify if the budget is exceeded.

## Failure modes

### Failure: Overlapping or ambiguous delegation

**Symptom.** Two workers return overlapping page-long dumps, and a third answers a different question than the one the lead had in mind.

**Cause.** Briefs lacked a single answerable objective, boundaries and sibling awareness, so each worker interpreted the task broadly and independently.

**Fix.** Rewrite briefs with the five-part structure, partition the space explicitly, name sibling tasks and add a completion criterion. Have the harness reject results that do not fit the result schema.

**Detect it with.** Measure source or entity overlap between workers per run, review a sample of briefs against the five-part checklist, and compare each result against its brief's objective in trajectory review.

### Failure: Coordination tax without a quality gain

**Symptom.** Token spend and latency climb after splitting a task across agents, while quality on the eval set is unchanged from the single-agent version.

**Cause.** The task was tightly coupled, so the agents spent effort communicating and reconciling, and no isolation benefit was realized.

**Fix.** Return to the single-agent design or a prompt chain, or restrict delegation to the breadth-first portion of the task. Keep the baseline in the eval suite.

**Detect it with.** Cost and quality compared per task type against the single-agent baseline, plus the lead's end-of-run context size relative to an inline run.

### Failure: Silent divergence of assumptions

**Symptom.** The merged output contains contradictions or a blend of incompatible facts, such as mixed currencies or inconsistent date ranges, with no error raised anywhere.

**Cause.** Workers filled gaps in their briefs with different plausible assumptions, and nothing checked consistency at merge time.

**Fix.** Pass shared definitions and conventions in every brief, require units and scope fields in results, and add a merge-time consistency check by code or by a reviewing agent.

**Detect it with.** Consistency validators on typed fields, and trajectory review that compares assumptions stated in each worker's result.

### Failure: Handoff loops and orphaned conversations

**Symptom.** A case bounces between two agents, or ends with no agent accountable for the outcome and the user repeating themselves.

**Cause.** Handoff rules lacked a transfer limit, a required reason and a terminal owner, and the handoff record omitted what had been established.

**Fix.** Add a transfer counter with escalation to a human at a threshold, require a reason and a structured handoff record, and designate a terminal agent or queue.

**Detect it with.** Alerts on transfers per conversation, a dashboard of handoff graphs, and eval cases that deliberately create ambiguous ownership.

### Failure: Shared-state conflicts

**Symptom.** One agent's update disappears, or a final artifact reflects stale data that another agent had already corrected.

**Cause.** Multiple writers had no ownership rules, versioning or compare-and-set, so last write won.

**Fix.** Assign one owner per field or file, use versioned writes that fail on staleness, and keep an append-only change log.

**Detect it with.** Replaying the change log, tests that run two writers concurrently, and alerts on rejected stale writes.

### Failure: Lead context flooded by results

**Symptom.** The lead degrades late in a run, misses early instructions or produces a thin synthesis despite rich worker output.

**Cause.** Result contracts allowed unbounded payloads, so the lead's window filled with raw worker output.

**Fix.** Cap result sizes, return artifact pointers instead of contents, require key findings first and truncate with a visible marker.

**Detect it with.** Track lead context size over the run, and compare synthesis quality as a function of total result tokens received.

### Failure: Injection crossing agent boundaries

**Symptom.** A worker that read an untrusted page returns text containing instructions, and the lead or a downstream agent acts on them.

**Cause.** Inter-agent messages were treated as trusted instructions, and the reading worker shared tools or credentials with an acting worker.

**Fix.** Separate readers from actors, treat all worker output as data, and require confirmation for consequential actions (see Chapter 16).

**Detect it with.** Red-team cases that plant instructions in sources, and policy checks on tool calls that originated after untrusted content was read.

## Pre-flight checklist

- [ ] Does the design record a measured single-agent baseline for quality, cost and latency on the same eval set?
- [ ] Can the task be classified as breadth-first or context-bound, with subtasks that rarely need each other's intermediate output?
- [ ] Is every inter-agent arrow annotated with its payload, and are full-transcript arrows absent or justified?
- [ ] Does each delegation brief state one answerable objective, an output format, a tool allowlist, boundaries and an effort budget?
- [ ] Does each brief include a completion criterion in addition to a budget ceiling?
- [ ] Are budgets for turns, tokens and time enforced by the harness rather than only requested in the prompt?
- [ ] Does the result contract allow partial and failed statuses and require evidence and a note on what is missing?
- [ ] Is the size of results capped, with truncation visible to the lead?
- [ ] Does each piece of shared state have one owner, and do writes fail loudly when stale?
- [ ] Are handoffs limited by a transfer counter with a human escalation path?
- [ ] Are untrusted-content readers separated from agents holding consequential tools?
- [ ] Is there a trajectory-level eval that compares delegation quality, duplicate work and per-agent cost against the baseline?

## Worked example

A product team built a competitive-pricing assistant for sales engineers. The first design had a lead agent and six specialists: a searcher, a reader, a price extractor, a feature comparer, a writer and a critic, with the lead handing work to each in sequence. On a set of forty questions, quality matched the team's earlier single-agent prototype, but cost per question was several times higher and latency had roughly doubled in the team's own measurements.

Trajectory review explained why. The work was sequential, not parallel: the reader needed the searcher's results, the extractor needed the reader's, and so on. Each handoff passed a long summary, and the critic usually restated the writer's draft with minor edits. The searcher and reader had been separated because they sounded like different jobs, yet the split added a message hop and lost the context the reader needed to judge which pages mattered.

The team re-examined the task shapes. Questions about a single vendor were sequential and fit one agent with search and fetch tools. Questions comparing five or more vendors were breadth-first: each vendor could be researched independently. They rebuilt as a router plus two paths. Single-vendor questions went to one agent. Comparison questions went to a supervisor that launched one worker per vendor, each with a brief naming the vendor, the exact fields to return (plan, price, billing period, source), a budget of eight tool calls and a completion criterion. Workers returned a schema-validated record with a status field. The supervisor merged the records, ran a code check that currencies and billing periods were consistent, and wrote the answer with sources.

Results on the same forty questions showed that the single-agent path matched the old quality on single-vendor questions at much lower cost. The supervisor path improved completeness on comparison questions, since vendors previously dropped for lack of window space were now covered. One new failure appeared: two workers returned prices in different billing periods, which the consistency check flagged and which the team fixed by adding the period convention to every brief. The critic agent was removed after an ablation showed no change in quality. The final system had fewer agents than the first design, a documented baseline and a rule that any new agent must beat the current system on the eval set before it ships.

```mermaid
flowchart TD
    Q[Question] --> R{Router}
    R -->|single vendor| A[Single agent]
    R -->|five or more vendors| S[Supervisor]
    S --> V1[Vendor worker 1]
    S --> V2[Vendor worker 2]
    S --> V3[Vendor worker N]
    V1 --> M[Merge and consistency check]
    V2 --> M
    V3 --> M
    A --> F[Answer with sources]
    M --> F
```

```mermaid
sequenceDiagram
    participant L as Lead
    participant W as Worker
    participant H as Harness
    L->>W: Brief with objective, format, tools, budget
    W->>W: Loop within budget
    W->>H: Structured result with status and evidence
    H->>H: Validate schema and size cap
    H->>L: Validated result or repair request
    L->>L: Check against objective and merge
```

## The human mirror

The closest human counterpart is working memory and its limits, together with what the learning literature calls cognitive load. A person coordinating a group faces the same constraint the lead agent does: only a few items can be held and compared at once, so a manager who reads every team member's full notes cannot also think about the whole. Good managers delegate with a clear scope and expect a short report, which is the human version of the brief and the result contract. The graph nodes for working memory and cognitive load in this book's learning scaffold suggest the design lesson: protect the coordinator's limited workspace by moving detail into worker contexts and return only what the next decision needs. The human literature on shared mental models in teams also supports making assumptions explicit, since teams without them diverge in ways no one notices until the pieces are joined.

**Where the analogy stops.** People in a team carry shared history, culture and the ability to ask a quick question in the hallway, whereas subagents share nothing unless it is written into the brief, and a model's context window is a mechanical limit on what it can read, not an attentional state that tires or recovers.

## What is settled and what is not

Settled:

- A single agent with good tools is the right default, and multi-agent designs should be justified against a measured baseline.
- Breadth-first and context-overflow problems are the clearest cases for delegation; tightly coupled edits are the clearest cases against.
- Briefs need an objective, output format, tool boundaries, scope limits and an effort budget, and results need a defined structure.
- Multi-agent runs cost more tokens than single-agent runs of the same task, and the cost must be justified by value.
- Shared mutable state needs ownership and versioning, and untrusted content should be isolated from consequential tools.

Contested or evolving:

- How much quality multi-agent designs add on tasks such as coding, where reports are mixed and measurement is hard.
- Whether peer-to-peer handoff or central supervision scales better in customer-facing systems, since the evidence is mostly case studies.
- How deep a hierarchy can go before summarization loss outweighs the benefit.
- How best to evaluate multi-agent systems, given higher run-to-run variance and a lack of shared benchmarks for coordination.
- Whether agents should negotiate or debate with each other to improve answers, where gains are reported in some settings and are sensitive to the setup.

Version-sensitive:

- The break-even point between one agent and many shifts as models handle longer contexts and longer plans; re-run the baseline comparison when the model changes.
- Framework and product support for handoffs, subagents and shared state differs by vendor and changes often; check current documentation for supported patterns and limits.
- Any published token multiples or speedups for multi-agent systems depend on the specific model, task and harness and should be re-measured, not imported.
- Parallel tool or subagent execution limits, and how a platform bills them, are vendor-specific.

## Key terms

- **subagent**: a fresh model loop with its own context window, started by another agent to complete one bounded subtask and return a distilled result.
- **orchestrator**: the agent that decomposes a task, delegates pieces to workers and merges their results.
- **supervisor**: a central agent that owns control and context in a delegation topology and routes work to specialists.
- **hierarchy**: a topology of supervisors managing supervisors, which bounds fan-out per node at the cost of latency and detail loss.
- **handoff**: a direct transfer of control and conversational state from one peer agent to another.
- **blackboard**: a shared store that agents read and write, reacting to changes, which decouples them in time.
- **delegation brief**: the message that defines a subagent's objective, output format, tools, boundaries and effort budget.
- **result contract**: the agreed structure of what a subagent returns, including status, evidence and gaps.
- **context isolation**: keeping a worker's intermediate material out of the lead's window so the lead retains room to coordinate.
- **coordination overhead**: the extra tokens, latency and error exposure created by splitting work across agents.
- **effort budget**: a bound on turns, tool calls or tokens that tells a worker how much work is proportionate.

## Echo questions

1. **When does a multi-agent design clear the bar over a single agent?** When the problem is breadth-first or exceeds one context window and its subtasks are largely independent, and a measured single-agent baseline shows the added structure buys quality or time worth its cost.
2. **What five parts should a delegation brief contain, and what should be added?** An objective, an output format, a tool allowlist, boundaries and an effort budget, plus a completion criterion, the reason the answer is needed and the names of sibling tasks.
3. **Why is silent divergence of assumptions hard to detect, and how is it controlled?** Each worker fills brief gaps differently and nothing errors, so it is controlled by explicit shared conventions in every brief and a merge-time consistency check.
4. **What does a good result contract include?** A status that permits partial and failed outcomes, a structured answer with evidence and sources, a note on what is missing, and a size cap so the lead can synthesize without flooding its context.
