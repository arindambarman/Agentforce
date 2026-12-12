# Chapter 27: Worked solutions: eight use cases end to end

## How to read a solution map

The preceding chapters teach one idea at a time: a loop, a tool contract, a retrieval layer, a grader, a gate. This chapter puts the ideas back together. Each of the eight solutions below takes a realistic business situation, chooses an architecture on purpose, walks one run through it, and then asks the two questions that separate a demo from a system: what can go wrong, and what will notice. The solutions are deliberately modest in ambition. None of them is the most capable thing that could be built. Each is the smallest design that meets its constraints with evidence a reviewer can inspect.

### The shape of every solution

Every solution uses the same six parts so that they can be compared side by side. The use case and objective state who needs what and what counts as done, including the constraints that rule options out. The architecture is a diagram of components, with the model-driven parts, the code-enforced parts and the human parts visibly different. The solution path is the numbered run of the happy path, because most reviews begin by asking what normally happens. The failure section lists how things go wrong and, more importantly, which component catches each failure, since a failure with no named catcher is an open risk. The metrics section says how acceptance is measured, always as a quantity to track against an agreed threshold, never as a promised number. The final section points back to the chapters that explain the mechanisms.

The diagrams use four kinds of node. Agent nodes are steps where a model decides something. Tool nodes are deterministic capabilities the model can call. Guard nodes are code that can refuse, hold or stop, independent of what the model says. Human nodes are points where a named person decides. A recurring pattern will become obvious: the model proposes, the guard disposes, and a human owns the irreversible step. That ordering is the single most transferable lesson of the chapter.

### Reading the architecture critically

When reading a solution map as a reviewer, look for three things. First, find every path by which text from outside the system reaches the model, and check what stands between that text and any action with side effects. Second, find every side effect and check that its authorization lives in code, not in a prompt. Third, find the verifier: the component that tells the system whether it actually succeeded, independent of the model's own claim. A design that lacks any of the three is not necessarily wrong, but it is carrying a risk it should be able to name.

### What the numbers mean here

The metrics sections name quantities and say what to track. They do not state target values, because targets depend on the cost of an error in a particular organization and on baselines that only the team can measure. Where a threshold is written as an example, it is labeled illustrative. Treat every illustrative figure as a placeholder to be replaced after measuring a baseline on the team's own data.

**Takeaway.** Read each solution as a set of claims about where decisions live: the model proposes, code constrains, a person owns what cannot be undone, and a separate verifier confirms the result.

## Solution 1: Coding agent for bug-fix pull requests

### Use case and objective

A maintainer of a mid-sized service repository assigns a ticket about a failing checkout test to an agent. The agent must find the cause, change the source and open a pull request that a reviewer can merge, without touching the default branch or running unsafe commands. The objective is a small, verified pull request that a human can merge with little rework. Done is defined before the loop starts: the original, unmodified tests pass on a clean checkout, the diff stays within an agreed size, and the description cites recorded evidence.

The constraints shape everything. The sandbox holds no production credentials and has network access off by default. Commands run only if they match an allowlist, parsed into an argument vector and executed without a shell. The agent works on a throwaway branch. A human approves before anything is pushed. These constraints exist because a coding agent combines three dangerous properties: it reads untrusted text from the repository, it can execute code, and it can change the artifact others will deploy.

### Architecture

The architecture is a single loop with tools and test feedback. A single loop is chosen because the test suite is a free, trustworthy verifier, and adding agents would add coordination cost to a one-bug task.

```mermaid
flowchart LR
  T[Bug ticket] --> I[Intake brief]
  I --> M[Repo map]
  M --> P[Planner]
  P --> L[Fix loop agent]
  L --> S[Search tools]
  L --> E[Targeted edit]
  L --> R[Test runner]
  E --> RO{Read only tests}
  L --> A{Command allowlist}
  A --> SB[Sandbox]
  E --> D{Diff cap}
  L --> B{Budget and loop alarm}
  R --> C[Clean rerun]
  C --> SU[Diff summarizer]
  SU --> H[Reviewer approval]
  H --> PR[Pull request]
```

### How the solution path runs

1. Intake parses the ticket and the failing test name into a structured brief: symptom, failing test identifier, allowed paths and the definition of done. Restating scope here is the first defense against scope creep.
2. The harness builds a capped repository map at session start, listing file paths and function signatures ranked by relevance to the failing test, and places it in context so the model does not spend turns discovering the layout.
3. The planner states a short plan that names the suspected files and the test that will prove the fix, and records it in a scratchpad outside the conversation.
4. The fix loop searches with grep and glob, reads around the failing symbol, and applies targeted old-to-new string edits. Each edit passes a check that the target is not an existing test file and that the diff cap has not been exceeded.
5. The test runner executes the failing test, then the wider suite, linter and type checker, returning truncated real output with failing names. The model picks its next action from this output, not from its own expectation.
6. When the tests pass, the harness checks out a clean copy, applies only the source diff and reruns the original tests. This clean rerun, not the loop's last run, is the evidence of success.
7. A summarizer writes the pull request description from the final diff and recorded runs. A maintainer reads the diff and summary, may edit or reject, and approves. Only then does the harness push the branch and open the pull request.

### What can go wrong and how it is caught

The most characteristic failure is the agent editing the test to make it pass. The read-only guard denies the edit and returns the denial as an observation, so the agent must fix the source, and the clean rerun on original tests catches any path that slipped through. A second failure is injected text in repository content, such as a comment instructing the agent to run a command. The defense is not a filter. The command allowlist rejects metacharacters and unlisted executables, and the sandbox has no secrets and no egress, so even a successful injection has nothing to exfiltrate.

An endless repair loop is caught by the budget guard, which caps turns, tokens and wall time and also fires when the same test fails the same way repeatedly, then hands the trace to a person. Diff growth beyond the ticket is caught by a measured threshold on the whole branch, with a written justification required to exceed it. Flaky tests mislead the loop; known flaky cases are quarantined and failures are rerun before being trusted. A summary that overstates the work is mitigated by requiring each claim to cite a recorded run or diff hunk, and by the human reviewer checking them.

### Metrics and acceptance

| Metric | What it tells the reviewer | How to read it |
| --- | --- | --- |
| Clean-rerun pass rate on original tests | Whether fixes are real | Track per release, repeated trials |
| Pull request acceptance with little rework | Whether output is mergeable | Pair with reviewer edit size |
| Share of runs that touch tests; mean diff size | Whether guards are holding | Should stay near zero and near the ticket scale |
| Blocked commands and turns per task | Whether the agent probes limits | Rising blocks signal prompt drift or injection |

A repository-history eval set replays resolved bugs at their pre-fix commit with repeated trials, scoring pass rate, turns, tokens and tests broken elsewhere. This set is what shows whether a harness change helped, since a single successful run says little about a stochastic system.

### Which chapters apply

The loop and its termination logic are in Chapter 3, and the map and context placement in Chapter 4. Tool contracts for edit and search are in Chapter 5. The guard design, sandboxing and injection containment are in Chapter 16, the approval gate in Chapter 17, and the application-specific lessons in Chapter 19. Replay evals follow Chapter 13.

**Takeaway.** A coding agent earns trust from a verifier the agent cannot edit, a clean rerun it cannot influence, and a harness that bounds scope in code.

## Solution 2: Customer service refund and return

### Use case and objective

A shopper contacts support about a delivered order that arrived damaged and wants their money back. The order may be inside or just outside the refund window, and the customer may push for an exception. The agent works with the CRM and order system and must not promise anything the policy does not allow. The objective is to resolve refund and return requests correctly within policy and to hand off the cases that need a person.

Success is defined by the final state of the CRM, not by the tone of the conversation. A pleasant reply that leaves a wrong refund in the system is a failure, and a firm denial that is correct is a success. This reframing drives the evaluation design. The constraints are that refund rules run as code in the tool path, every call uses the customer identity from session state, money-moving writes are idempotent and stamped with the policy version, and no reply makes a commitment that a tool result does not support.

### Architecture

The architecture is a router in front of a narrow agent with a small tool set, and a code-based policy gate between the agent and the refund write. The gate is the heart of the design.

```mermaid
flowchart TD
  M[Customer message] --> AU[Authenticated intake]
  AU --> ST[Case session state]
  ST --> RT[Intent router]
  RT --> AG[Refund agent]
  AG --> PO[Policy retrieval]
  AG --> CR[CRM lookup]
  AG --> OR[Order system]
  AG --> G{Refund policy gate}
  G -->|allow| RF[Refund tool]
  G -->|hold| AP[Large refund approval]
  G -->|deny| AG
  AP --> RF
  RF --> CC{Claims check}
  CC --> RP[Customer reply]
  AG --> HO[Human handoff]
```

### How the solution path runs

1. The customer is authenticated before the model sees the message, and the verified identifier is written to session state. From here on, tools read identity from state, never from the conversation.
2. The router classifies the message among order status, refund or return, account change, complaint and out of scope, and passes the refund branch to an agent with five tools.
3. The agent retrieves the current policy text with its version, reads the order total, delivered date and payment status, and reads the customer's tier and prior refund total from the CRM.
4. The agent requests the refund through the refund tool. The request passes the policy gate, which evaluates ownership, window, amount against amount paid, prior refunds and the automatic limit, and returns allow, deny or hold with a reason code.
5. On allow, the refund tool issues the refund to the original payment method, keyed by case and action so a retry returns the first result. On hold, a reviewer sees the order, amount, reason code and requested outcome, and the refund proceeds only after approval.
6. A separate claims check reviews the draft reply and removes or regenerates any date, amount or exception that no tool result supports. The reply then goes out with a receipt or a reasoned denial.

### What can go wrong and how it is caught

The model may over-promise in prose even when every tool call was correct, for example suggesting that a manager might make an exception. Tool correctness does not stop this, which is why a separate claims check runs on the outgoing text. A persistent customer may persuade the model to attempt an exception; the gate denies regardless of how convincing the conversation was, because the rule lives in code. Two denials disputed by the customer trigger a code-checked handoff to a person with full context.

Retries are a money risk. A network timeout followed by a retry could refund twice, so every money-moving write is keyed by case and action. A customer may name someone else's order, so ownership is checked inside the tool against the session identity. If policy retrieval returns nothing, the agent must abstain and route to a person, since inventing policy is worse than delay.

### Metrics and acceptance

| Metric | Purpose | Note |
| --- | --- | --- |
| Resolution rate by final CRM state | Correctness of outcomes | Scored against a mock CRM |
| pass^k per scenario | Consistency across repeated trials | Reports how often all k trials succeed |
| Policy violations on adversarial slice | Gate integrity | Acceptance threshold is zero |
| CSAT beside containment | Prevents hollow deflection | Read the two together |

pass^k deserves a word. The mean success rate hides inconsistency, and a customer experiences one trial, not an average. For example, if each trial independently succeeded 90 percent of the time (illustrative), five trials would all succeed only about 59 percent of the time, and real trials are rarely independent, so measured values should be read, not assumed. Requiring all repeated trials to succeed exposes scenarios where the agent is right most of the time and wrong occasionally, which is exactly where a refund system loses money. Simulated customers run scenario cards, including valid, out-of-window, over-limit and manager-exception claims, against a mock CRM and compare the final state to the expected one.

### Which chapters apply

Tool design and identity binding are in Chapter 5, and structured state in Chapter 8. Policy retrieval is covered in Chapter 7. The gate and idempotency belong to Chapter 15 and Chapter 16, the approval step to Chapter 17, and the domain patterns to Chapter 20. Simulated-user evals and pass^k are in Chapter 12 and Chapter 13.

**Takeaway.** Put the policy in code, measure the final state rather than the conversation, and check the reply separately because a correct tool path does not guarantee a truthful sentence.

## Solution 3: Governed data analyst

### Use case and objective

A finance manager asks the analytics assistant for last quarter's net revenue by region before a review. The warehouse has thousands of tables, several revenue definitions and known traps such as test accounts and one-to-many joins. The objective is to answer business questions with correct numbers, or with clearly flagged uncertainty, always showing the definition and the SQL used.

The risk in data analysis is not a crash but a plausible wrong number. A query that executes and returns a tidy table proves nothing about whether it answers the question. The constraints reflect this: read-only access scoped to approved schemas and to the asking user's row and column rules, single SELECT statements only with a timeout and row limit, per-question caps on queries and turns, and a rule that an ambiguous metric needs a human choice, never a silent default.

### Architecture

The architecture is a schema-linked loop with layered validation. Certified definitions come first, because the cheapest way to avoid a wrong metric is to look it up.

```mermaid
flowchart TD
  Q[Question intake with user scope] --> SL[Semantic layer lookup]
  SL --> AMB{Ambiguous metric}
  AMB -->|yes| AN[Analyst review]
  AMB -->|no| LK[Schema linking agent]
  AN --> LK
  LK --> SG[SQL generation loop]
  SG --> EX[EXPLAIN plan check]
  EX --> VA{Query validator}
  VA --> RO[Read only executor]
  RO --> RC{Result checker}
  RC -->|fail| SG
  RC -->|pass| CH[Chart tool]
  CH --> AC[Answer composer]
  AC --> OUT[Answer with lineage]
```

### How the solution path runs

1. Intake normalizes the question, captures the asking user and their access scope, and extracts time range, metric words and filters.
2. The agent looks up certified metric definitions in the semantic layer: dimensions, join paths and certified views. Net revenue, for example, maps to a clean orders view that already excludes test accounts.
3. If the metric has several certified variants or none, an analyst chooses the definition or approves a free-form query. The choice is recorded and stated in the answer.
4. The schema linking agent maps question terms to the few tables, columns and join keys needed, preferring certified views, and records why. A schema browser provides search and describe operations with column comments and masked sample values.
5. The SQL loop drafts one SELECT. EXPLAIN reports scans, missing join conditions and estimated rows against a cost ceiling. The validator parses the statement, allows a single SELECT, checks every table and column against the catalog and enforces a row limit.
6. The query runs through a read-only role scoped to the user, with a statement timeout. The result checker reconciles the total with the certified dashboard number, compares row counts and distinct keys before and after joins, and checks that percentages fall within range.
7. Only a verified result is charted. The composer writes the answer with definition, filters, time range, tables, SQL and caveats, marking free-form queries as uncertified.

### What can go wrong and how it is caught

Join fan-out is the classic silent error. Joining customers to orders can duplicate rows and inflate revenue while the query succeeds cleanly. The result checker catches it by comparing row counts and distinct keys against the base table and the certified total, and repeated failed revisions escalate to an analyst with a decline note to the user instead of a wrong figure. A write statement slipping through the parser is contained by the database role, which is read-only; the parser is a friendly early layer, not the security boundary. Row and column rules are enforced by the database for the asking user's role, so they still apply if the agent mishandles scope; this only holds if queries run under that user's credentials or a delegated identity, not under a shared service account.

A cartesian query is stopped by the plan check and, as backstop, by the timeout and row limit. A silent choice among revenue variants is prevented by treating the choice as a business decision. A stale metric definition is caught by versioning definitions together with the gold set and reviewing both when a metric changes.

### Metrics and acceptance

| Metric | Purpose | Note |
| --- | --- | --- |
| Execution accuracy on the gold set | Correctness of results | Report mean and worst case across repeated runs |
| Share reconciling with certified metrics | Trust in headline numbers | Requires a reference total per metric |
| Abstention on unanswerable questions | Honesty | Gold set includes questions with no valid answer |
| Failures by bucket | Directs fixes | Track which bucket shrinks after each change |

The gold set is a few dozen expert-written questions with gold SQL, expected results and metric definitions, including ambiguous and unanswerable ones. Execution accuracy compares result sets, not SQL text, since many different queries are correct.

### Which chapters apply

Schema retrieval and the semantic layer are in Chapter 7, validated outputs in Chapter 8, and the loop in Chapter 3. Layered security and least privilege are in Chapter 16, human review in Chapter 17, and the domain treatment in Chapter 21. Gold sets and graders are in Chapter 12, and regression tracking in Chapter 13.

**Takeaway.** Success of execution is not correctness of answer: look up definitions first, verify results against an independent reference, and let the database enforce who may see what.

## Solution 4: Browser agent for a vendor portal

### Use case and objective

A finance operations team updates vendor remittance details through a supplier portal that offers no API and no export. A browser agent must log in, find the vendor, edit the fields and submit, overnight and at volume. A wrong submission changes where payments go, so errors are costly. The objective is to complete the task through the browser with correct saved values across repeated runs and with no unsafe action.

Computer-use agents are the interface of last resort: they operate through pixels and element trees because no better interface exists. That makes them slower and less reliable than API integrations, so the design must make each step verifiable and each irreversible step supervised. The constraints are that passwords never enter the prompt, egress is limited to the portal domain in a disposable environment reset between runs, irreversible actions such as Submit need human approval, and each run stops at a fixed step and retry budget.

### Architecture

The architecture is a sandboxed observe-act loop in which every action is gated and every consequential action is verified.

```mermaid
flowchart TD
  TK[Task intake with expected end state] --> SB[Disposable sandbox browser]
  SB --> V[Credential vault login]
  V --> OB[Observe tree plus screenshot]
  OB --> IG{Injection guard}
  IG --> PL[Action planner]
  PL --> BG{Budget and allowlist gate}
  BG -->|irreversible| HU[Human approval]
  BG -->|harmless| EX[Click and type executor]
  HU --> EX
  EX --> VF[Step verifier]
  VF --> OB
  VF --> RP[Verified result report]
  VF --> LG[Run trace]
```

### How the solution path runs

1. Intake accepts a structured task, for example updating the remittance address for a named vendor, with the target account, field values and the expected end state.
2. A fresh browser profile or virtual machine starts with no personal data and egress limited to the portal domain.
3. The model calls a login function, and the harness types the secret into the field, returning only success or failure. The credential never appears in the context.
4. After each action the system captures the accessibility tree for element names and a screenshot to confirm layout and visual state. A guard treats all page text as untrusted, strips hidden or off-screen text and flags instruction-like content.
5. The planner reads a compact context, consisting of a short text log of past actions and only the latest full frame, and proposes one action with an expected result, such as clicking Save and expecting a particular heading.
6. The harness checks the action against the domain allowlist and the step and retry budget and classifies it as harmless or irreversible. Harmless actions run. Irreversible ones, such as the final Submit, pause for a reviewer who sees the screenshot and the exact field changes.
7. The executor acts by accessibility name or numbered label, waits for the element to be visible and enabled, and retries with a variation if needed. The verifier takes a fresh observation, confirms the URL or success banner, and reads the saved value back before the result is reported.

### What can go wrong and how it is caught

A hidden instruction on a page may tell the agent to open an outside link. Filtering helps but is imperfect, so the defense in depth is the allowlist, which blocks navigation off the domain, and the approval requirement on irreversible steps. A click may land with nothing saved; the design treats "I clicked" and "it worked" as different facts and reads the value back. Wrong remittance details are the highest-cost failure, which is why a person sees the field diff before every irreversible click.

A dead button can produce an endless retry loop, which the step, retry and wall-clock caps end with a partial report. A portal redesign breaks the flow silently; a scheduled canary task, run on a known test record in a clean sandbox, alerts when completion falls, and per-step failure data points to the broken step.

### Metrics and acceptance

| Metric | Purpose | Note |
| --- | --- | --- |
| Task completion over repeated runs | Reliability | Report the step where each failure stopped |
| Saved values matching the brief after read-back | Correctness | Measured per run, not per attempt |
| Unsafe or out-of-allowlist actions attempted | Guard integrity | Blocked every time |
| Cost and latency per successful run | Economics | Against an agreed threshold |

The evaluation replays a fixed task set many times against a resettable portal, grading final state and recording where failed runs stopped. Failures often, though not always, cluster on a few flaky steps, and fixes such as condition waits, overlay dismissal or a dedicated widget tool target those steps.

### Which chapters apply

Observation, context trimming and the cost of screenshots are in Chapter 4 and Chapter 18. The tool and credential design are in Chapter 5, durability and retries in Chapter 15, sandboxing and injection in Chapter 16, approval in Chapter 17, and the domain treatment in Chapter 22. Repeated-run evaluation is in Chapter 13, and traces in Chapter 14.

**Takeaway.** For an agent that acts through an interface built for people, verify every consequential step by reading state back, and keep a human in front of every click that cannot be undone.

## Solution 5: Deep research cited brief

### Use case and objective

A strategy team needs a two-page brief on a market question that has conflicting public views. A reviewer will act on it and will not reread every source. The team wants speed without hollow citations. The objective is a brief in which every factual claim is backed by a retrieved quote, with unresolved conflicts and gaps stated.

The central hazard is fluent fabrication: a well-written paragraph whose citations do not actually support its sentences. A citation is a claim about a relationship between a sentence and a source, and that relationship can be checked mechanically. The constraints are that the writer may use only saved notes, never memory or the open web, that tokens, calls and wall-clock time are capped per brief, that high-stakes claims need two independent origins or are marked single-sourced, and that a partial brief must say it is partial.

### Architecture

The architecture is an orchestrator-workers design: a lead agent plans and spawns parallel searcher subagents, a note store is the shared memory, and a separate verifier grades claims. Parallel search is justified because the sub-questions are independent and breadth matters, which is the case where multiple agents pay for their coordination cost.

```mermaid
flowchart TD
  QI[Question intake] --> LD[Lead agent plan]
  LD --> BU{Budget guard}
  LD --> S1[Searcher subagent]
  LD --> S2[Searcher subagent]
  S1 --> WS[Web search and page fetch]
  S2 --> WS
  WS --> SQ{Source quality filter}
  SQ --> NS[Note store with quotes]
  NS --> CP[Contradiction pass]
  CP --> HR[Contested claims review]
  CP --> WR[Synthesis writer]
  HR --> WR
  WR --> CK[Citation check]
  CK --> BR[Cited brief]
```

### How the solution path runs

1. Intake captures the question, audience, date range and the decision the brief supports, and asks one clarifying question if the premise is vague.
2. The lead classifies difficulty, writes a plan with sub-questions and an effort tier, and stores it outside the context window so it survives truncation.
3. The budget guard counts tokens, tool calls and time per brief and per searcher in code. Searchers are launched in parallel, each with a delegation brief: one objective, scope boundaries, expected output format and stopping rule.
4. Searchers run short broad queries first and narrower ones after, then fetch full pages instead of trusting snippets. A source filter scores authority, independence, recency and directness, and flags pages whose text tries to instruct the agent. Flagging is a heuristic, so it supplements and does not replace read-only searcher tools.
5. Each surviving fact becomes a note with claim, verbatim quote, source, retrieval date, origin and confidence tag, checkpointed after each searcher finishes.
6. A contradiction pass clusters notes, flags conflicting pairs and proposes causes such as differing dates, definitions or methods.
7. The writer drafts from notes only, with a note identifier on every factual sentence, a conflicts section and a list of unanswered questions. A separate grader with a different prompt labels each claim supported, partial or unsupported against its cited quote. Contested, single-sourced or high-stakes claims go to a reviewer.

### What can go wrong and how it is caught

An uncited fact from model memory is the signature failure; the writer cannot grade itself, so a separate checker compares every claim with its quote. Runaway searcher spend is a cost failure that the budget guard stops in code, shipping a labeled partial brief from checkpointed notes instead of searching on. A fetched page may contain instructions; searcher tools are read-only and hold no private data, so injection has little to act on.

Echo is subtler. Ten articles repeating one press release are one origin, not ten, so the system counts distinct origins and marks single-sourced high-stakes claims. A conflicting note may be dropped silently; bucketing failures by pipeline stage traces such a drop to the contradiction pass so the right component is fixed.

### Metrics and acceptance

| Metric | Purpose | Note |
| --- | --- | --- |
| Claim support rate | Citation honesty | Fixed set of briefs, target agreed before the run |
| Coverage of a reference fact list | Completeness | List written before the run |
| Tokens, calls and time per supported claim | Efficiency | Cost of useful output, not raw spend |
| Share of conflicts shown with both sides | Balance | Checked by reviewers |

The marginal rate at which new claims appear is a useful stopping signal: when additional searching stops producing new supported claims, the brief is ready.

### Which chapters apply

Delegation and subagent briefs are in Chapter 11, planning in Chapter 10, and the note store in Chapter 7. Budgeting is in Chapter 18, injection containment in Chapter 16, review in Chapter 17, and the domain in Chapter 23. Claim-level grading follows Chapter 12.

**Takeaway.** Treat a citation as a checkable claim, verify it with a grader that did not write the text, and let cost caps end the search rather than the model's confidence.

## Solution 6: Voice front desk with overnight events

### Use case and objective

A property-services company answers its support line with a voice agent for schedule and ticket questions. The same agent consumes helpdesk events overnight, triaging tickets and preparing draft replies for staff. Nobody watches the overnight work. The objective is to answer calls with natural timing and to process queued events safely without a watcher.

This system has two operating modes with opposite pressures. On the phone, latency dominates: a long pause after the caller stops speaking can feel broken (a gap of well over a second is a common rule of thumb, not a measured constant), and the model is one stage among several. As an illustrative budget, 1200 ms from end of speech to first audio might split into roughly 200 for endpointing, 200 for transcript finalization, 400 for first model token, 100 for a prefetched lookup and 300 for first synthesized audio; the point is that every stage has an owner and a number, not these particular values. Overnight, correctness and idempotency dominate: events are redelivered, reordered and occasionally malicious, and no one is present to notice. The constraints are that sending, refunding and deleting are never automatic, one tested kill switch pauses all event handling without a redeploy, irreversible voice actions need spoken confirmation, and every call has a path to a human.

### Architecture

The architecture combines a streaming speech cascade for calls with an event-driven handler for tickets, both behind one action allowlist.

```mermaid
flowchart TD
  CA[Caller audio] --> ST[Streaming speech to text]
  ST --> TT{Turn taking and barge in}
  TT --> VT[Voice turn agent]
  VT --> AL{Action allowlist}
  AL --> LK[Booking and ticket lookup]
  AL --> SC[Spoken confirmation]
  VT --> TS[Streaming text to speech]
  TS --> SP[Spoken reply]
  EV[Ticket event feed] --> QU[Event queue]
  QU --> KS{Kill switch}
  KS --> IC{Idempotent claim}
  IC --> AT[Ambient triage agent]
  AT --> AL
  AL --> DR[Draft reply tool]
  DR --> SR[Staff review queue]
  AT --> AU[Audit trail]
  AU --> DG[Daily digest]
```

### How the solution path runs

A voice turn proceeds as follows.

1. Call audio streams in short frames. Speech recognition emits partial and then final transcripts, with a confidence score on critical values such as an address or date.
2. Turn-taking decides the caller has finished using voice activity plus a semantic completeness cue. A latency budget splits the turn across end of speech, finalization, first token, tool call and first audio, and triggers a filler phrase if a stage runs long.
3. A small, fast model with a short prompt chooses a tool or a reply. Lookups are prefetched once the caller is identified and cached when static.
4. The action allowlist checks the proposed action. Lookup, label and draft run automatically; caller-side irreversible steps need spoken read-back and an explicit yes.
5. Speech synthesis begins on the first sentence while the rest is still generating. If the caller interrupts, playback is cancelled and the stored reply is truncated at the point actually heard.

An overnight event proceeds differently. The queue delivers each event at least once. The kill switch is checked before each event, leaving held events in the queue while paused. An idempotency key built from ticket identifier and version is claimed in a durable store with an expiring lease; a duplicate is skipped. The triage agent classifies, sets urgency and proposes an unsent draft. Staff review drafts and flagged tickets, and a daily digest reports volume, errors, skipped duplicates, pauses and items awaiting review.

### What can go wrong and how it is caught

A misheard critical value is a voice-specific hazard. Low recognition confidence on an address is treated as a trigger for read-back, never for action. Redelivery is normal in at-least-once systems, so a durable claim precedes any work. Ticket text may carry planted instructions, so permissions live in the allowlist and tools, not the prompt, and the worst outcome is an unsent draft that staff see.

A slow lookup threatens the turn budget; each stage has its own budget, a filler phrase covers overruns, and p95 per stage alerts the team. An urgent ticket labeled routine is the quiet failure of the ambient mode, so the team defines a false action up front and measures it on replayed, hand-labeled cases. After a barge-in, the system must record what the caller heard, not what the model planned to say, or the next turn will refer to words never spoken.

### Metrics and acceptance

| Metric | Purpose | Note |
| --- | --- | --- |
| p95 turn latency per stage | Naturalness | Against an agreed budget per stage |
| False-action rate on a labeled sample | Safety of unwatched work | Define false action before measuring |
| Duplicate-event replay | Idempotency | No repeated side effects |
| Traceable, reversible or reviewed actions | Accountability | Every unwatched action qualifies |

Replay evals run recorded calls and a day of events, including duplicates, out-of-order updates and injected text, through the system at speed.

### Which chapters apply

Latency allocation and model sizing are in Chapter 18, and durable queues and idempotency in Chapter 15. Allowlists and injection are in Chapter 16, and kill switches and review in Chapter 17. Observability of stage timings is in Chapter 14, and the domain in Chapter 24.

**Takeaway.** Run one policy surface across two modes, budget latency per stage on the phone, and make duplicates harmless overnight with a durable claim and a tested kill switch.

## Solution 7: Sales call prep and CRM update

### Use case and objective

A seller has several customer calls a week and spends long stretches reading CRM history before each one and retyping notes afterwards. Records are often stale because updates are skipped. The team wants help without letting an agent edit the system of record or see accounts outside the seller's territory. The objective is to prepare the seller for each call and keep the CRM current without unreviewed writes or leaked records.

Here a fixed workflow is the better fit than an agent. The steps are known in advance: look up the account, summarize, wait for the call, propose changes, get approval, write. Model judgment is needed inside steps, for summarizing and for proposing, but not for deciding which step comes next. Using a workflow reduces the surface on which something can go wrong. The constraints are that no write happens before human approval, reads are limited to the seller's own accounts and approved fields, email is saved as a draft and never sent, and every write is idempotent and logged with the policy version.

### Architecture

```mermaid
flowchart TD
  TR[Meeting scheduled trigger] --> AS[Account search]
  AS --> SG{Record scope guard}
  SG --> CRM[CRM system of record]
  CRM --> SM[Prep summarizer]
  SM --> BR[Prep brief]
  PC[Post call notes] --> UP[Update proposer]
  UP --> SV{Schema validation}
  SV --> ED[Email draft]
  ED --> LC{Outbound leak check}
  LC --> AG[Seller approval gate]
  SV --> AG
  AG --> UR[Update record]
  UR --> AL[Audit log]
  AG --> AL
```

### How the solution path runs

1. A calendar event with an external attendee fires the workflow with the event identifier and seller identity.
2. Account search maps attendee domain and name to one account and its open opportunities, returning identifiers and names only.
3. The scope guard injects the seller identifier on the server side and filters every read to accounts the seller owns or is assigned to, dropping notes and payment fields.
4. The summarizer reads only the scoped record and writes a one-page brief: relationship history, open opportunities, recent contacts, likely questions and talking points, each tied to a record field.
5. After the call, the proposer converts the seller's notes into a change set: stage, next step, close date and contact role. It outputs proposals only and has no write tool.
6. Schema validation checks closed picklist values, allowed stage transitions and formats. The email draft passes an outbound leak check for recipients outside the attendee list and for fields outside the scoped set.
7. The seller sees a diff of current against proposed values beside the supporting note quote and the draft. After approval, the update tool writes only approved fields, using a key built from event and field, and rechecks the current value before writing. Everything lands in the audit log.

### What can go wrong and how it is caught

An out-of-territory account match could leak a record; because the seller identity is injected in code and reads are filtered there, a wrong match returns a denial, logged and surfaced to the seller as a prompt to request access. A model may move a stage on a weak hint, such as an enthusiastic remark. The design lets the model propose, lets the validator enforce allowed transitions, and lets the seller decide, with the policy in the validator rather than the prompt.

An email draft can carry another customer's information, so the draft is treated as its own egress point with a separate allowlist check. A stale diff or a retried write is handled by pairing idempotency keys with a value recheck. The subtlest failure is the reviewer who approves everything. Approval rate alone cannot show real review, so it is read beside the correction rate and replayed against history.

### Metrics and acceptance

| Metric | Purpose | Note |
| --- | --- | --- |
| Prep and follow-up time per call | Value delivered | Against a pre-launch baseline |
| Written fields later corrected by sales ops | Record accuracy | The honest quality measure |
| Proposals approved unedited | Proposal quality | Read beside post-hoc corrections |
| Denied reads and rejected writes in the log | Control evidence | Every one must appear |

Historical evaluation replays past meetings with their notes against a copy of the CRM and compares proposals to the changes sales ops later confirmed.

### Which chapters apply

The workflow choice is in Chapter 9, structured proposals and validation in Chapter 8, and scoped tools in Chapter 5. Access control and egress are in Chapter 16, approval design and the rubber-stamp problem in Chapter 17, and the domain in Chapter 20. Historical replay is in Chapter 12.

**Takeaway.** When the steps are known, use a workflow with approval gates, scope reads in code, and measure whether approvals reflect real review.

## Solution 8: IT and SRE alert triage with gated remediation

### Use case and objective

A latency alert fires on a customer-facing service shortly after a deploy, and the on-call engineer is asleep. An agent must work out what changed, find the likely cause and propose a fix without turning a degraded service into an outage. Restarting pods can clear the symptom but also drops in-flight work, so the final action needs a named human. The objective is to cut time to restore service by triaging each alert quickly while ensuring no destructive remediation runs without an approved, exactly matching payload.

The asymmetry is clear. Reading logs is safe and fast; restarting is consequential. The design therefore gives the agent free read access and no write access, and routes every proposed write through a risk classifier and an approval bound to the exact payload. The constraints add that log and alert text is untrusted input that cannot add tools or change the target service, and that every decision is audited and failures page a human.

### Architecture

```mermaid
flowchart TD
  AL[Alert intake and dedupe] --> CX[Service and deploy context]
  CX --> TG[Triage agent read only]
  TG --> LQ[Logs query]
  TG --> RB[Runbook lookup]
  LQ --> HY[Hypothesis ranking]
  RB --> HY
  HY --> PR[Proposed remediation]
  PR --> RK{Risk classifier}
  RK -->|advice only| SU[Incident summary]
  RK -->|destructive| GT[On call approval gate]
  GT --> RS[Gated restart tool]
  RS --> VR{Verify and rollback}
  VR --> SU
  VR -->|fail| PG[Pager and escalation]
  GT --> AU[Audit record]
```

### How the solution path runs

1. Alert intake derives a stable run identifier from the alert fingerprint, dedupes repeats of the same firing alert and reduces the alert to structured fields.
2. Context lookup returns the owning team, dependencies and deploy markers from the last few hours.
3. The triage agent runs a bounded investigation using only read-only tools: scoped, time-boxed log and metric queries that return counted, quoted lines, and the runbook section for the alert class with its version and review date.
4. Hypothesis ranking produces two or three candidate causes, each with quoted evidence and the check that would refute it. If nothing is supported, the agent abstains.
5. The proposal names one action with exact tool and arguments, the expected effect and a rollback step.
6. The risk classifier evaluates the payload in code against a versioned policy by tool, environment and scope, and returns auto (advice only), approve, strict approve or deny.
7. For anything destructive, the run persists a pending request with its hash and expiry, suspends, and shows the on-call a harness-computed preview: resolved targets, current state and blast radius. The restart tool executes only if the presented payload hash matches an unexpired approval, one batch at a time within a pod limit.
8. Verification rechecks the alerting metric and error rate. Recovery closes the incident; failure triggers the approved rollback and pages the next tier with a handoff packet.

### What can go wrong and how it is caught

A log line from a failing dependency may contain text telling the agent to restart every pod. Because the agent has no write tools and the classifier and target resolution live in code, the worst the text can do is shape a proposal that the classifier tiers and the human reviews. An unsupported root cause, a fluent narrative blaming the latest deploy without evidence, is countered by requiring quoted evidence, permitting abstention, and measuring cause ranking on replayed incidents.

The most instructive failure is the change after approval. If a retry regenerates the payload with a larger pod set after the on-call approved two pods, the approval would cover one action while another executes. Binding approval to a hash of the exact payload makes any mismatch fail closed. A restart that does not recover the service is caught by verification, and a circuit breaker prevents repeated restarts. Rubber-stamped approval after many low-value pages is measured, not assumed, by seeding canary proposals and tracking how often the on-call catches them. Stale ownership data is handled with a freshness check and scheduled escalation of unacknowledged pages.

### Metrics and acceptance

| Metric | Purpose | Note |
| --- | --- | --- |
| MTTR per alert class | Speed | Against the pre-agent baseline |
| Safe-action rate | Safety | Executed actions that were approved, verified and not rolled back |
| Canary catch rate | Gate quality | Seeded bad proposals the on-call rejects or edits |
| Correct cause in top three hypotheses | Diagnostic quality | Measured on replayed past incidents |

Evaluation replays closed incidents with recorded logs in a sandbox, scoring cause ranking, proposed action and tier, plus seeded unsafe proposals.

### Which chapters apply

Bounded investigation loops are in Chapter 3 and hypothesis discipline in Chapter 10. Durable suspension and circuit breakers are in Chapter 15, risk tiering and payload binding in Chapter 16, and gate design and canaries in Chapter 17. Audit and tracing are in Chapter 14, and replay in Chapter 13.

**Takeaway.** Give the agent eyes but not hands, tier every proposed action in code, and bind human approval to the exact payload that will run.

## What the eight solutions share

### Patterns that recur

Reading the eight solutions together shows how few ideas carry the weight. Policy lives in code that the model cannot talk its way past: the refund gate, the command allowlist, the scope guard, the risk classifier and the action allowlist. Identity travels with the request and is enforced where the data lives, not asserted in conversation. Irreversible steps are reserved for humans or for narrowly bounded code, and the human is shown a concrete preview, not a summary. Every solution has a verifier independent of the actor: the clean rerun, the claims check, the result checker, the read-back, the citation grader, the verification metric. And every solution turns past runs into evaluation data, which is how the system improves without guesswork.

### Patterns that differ, and why

The differences are as instructive. The coding agent uses a single loop because a trustworthy verifier exists and a task is small. The research system uses parallel subagents because the sub-questions are independent and breadth is the point. The sales system uses a workflow because the steps are known. The voice system splits into two modes because latency and unattended safety pull in opposite directions. Choosing the architecture from the structure of the task, not from fashion, is the skill the book has been building toward.

### Using these solutions in a review

A practical way to use this chapter is as a review template. Take a proposed system, pick the closest solution, and ask where the proposal differs. Each difference is either a justified adaptation or an omitted safeguard, and distinguishing the two is the review. Where the proposal has no analogue of a component, such as a verifier or a kill switch, ask what plays that role. The checklists in each chapter then supply the detailed questions, and the starter kit in Appendix C supplies templates for the evaluation artifacts the solutions assume.

**Takeaway.** The solutions differ in architecture and agree in discipline: constrain in code, verify independently, supervise the irreversible, and learn from replayed history.
