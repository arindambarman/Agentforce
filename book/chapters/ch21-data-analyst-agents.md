# Chapter 21: Data analyst agents

## Before you read

Recall the last time a number from a report or dashboard turned out to be wrong. Was the cause a typo, a bad query, or a disagreement about what the number meant? Predict which of those three a language model is least able to fix on its own.

## Why this matters

Data analysis looks like the ideal agent task. The input is a question in plain language, the tools are a database and a charting library, and the output is a number and a picture. Text-to-SQL demonstrations are convincing, and a model can write fluent, syntactically correct queries against a schema it has never seen. That fluency is the trap. A query that errors announces itself and costs nothing but a retry. The dangerous query executes cleanly and returns a plausible number computed from the wrong definition, the wrong join or the wrong filter. Nothing in the execution result distinguishes it from a correct answer.

The consequence is a design target that differs from most other agent domains. A coding agent can be checked by running tests, and a research agent can be checked by following citations. An analyst agent produces a quantity whose correctness depends on organizational knowledge that is not in the schema: what counts as revenue, which accounts are test accounts, which calendar a fiscal quarter follows. Finance and operations teams tolerate a refusal and an honest "this is ambiguous, which did you mean". They do not tolerate a confident wrong total that later appears in a board deck. The goal is therefore answers that are either correct or visibly uncertain, with the work shown so that a human can catch what remains.

This chapter treats the analyst agent as a knowledge-supply and verification problem more than a language-generation problem. The model is rarely the weakest component. The weakest components are usually the absence of governed definitions, thin schema metadata, unbounded database access, and a lack of independent checks on results.

In this chapter:

- The failure classes of text-to-SQL and why most are knowledge problems rather than syntax problems.
- The semantic layer, certified views and metric services as ways to supply definitions.
- Schema discovery tools and the metadata that sets the accuracy ceiling.
- Guardrails at the database: read-only roles, plan inspection, cost ceilings and per-user data policy.
- Verification: reconciliation, invariants, independent re-derivation and critic passes.
- Multi-turn analysis, chart selection, communicating uncertainty and evaluating analyst agents.

Tool design is developed in Chapter 5, context handling in Chapter 4, memory and retrieval in Chapter 7, structured outputs and error recovery in Chapter 8, evaluation in Chapters 12 and 13, security in Chapter 16, human oversight in Chapter 17 and cost in Chapter 18.

## Why SQL agents lose trust quietly

A silent wrong answer is worse than a loud failure, and almost every analyst agent failure is silent.

### The five failure classes

Failures of text-to-SQL agents fall into a small number of recurring classes, and naming them makes them testable. The first is metric ambiguity. Revenue may mean gross bookings, net of refunds, recognized revenue or cash received, and each is a legitimate definition used by a different team. The second is schema linking error: the agent chooses `created_at` when the question concerns when an order shipped, or joins on a column that has the right name but the wrong meaning. The third is join fan-out. A one-to-many join multiplies rows before aggregation, so a customer with two addresses causes every order to be counted twice and the sum is inflated without any error. The fourth is filter omission: test accounts, cancelled orders, soft-deleted rows and internal users left in the population. The fifth is time handling: time zones, fiscal calendars, week-start conventions and the difference between inclusive and half-open date ranges.

Notice that none of these is a syntax error. The generated SQL is valid, the database accepts it and the result has the expected shape. A model that is excellent at SQL syntax is therefore not protected against any of them. What the model lacks is the organization's private knowledge: definitions, conventions, known traps and the history of why a table looks the way it does.

This is why improving the base model has diminishing returns on the problem. A stronger model writes fewer malformed queries and handles complex window functions better, but it cannot know that your company counts a subscription as active only after the first successful payment. That knowledge has to be supplied, which is what the rest of this chapter is about.

### Why plausibility fools reviewers

A wrong number from an agent is hard to catch because it is plausible. If the true quarterly revenue is a given figure and the query double counts a few percent of orders, the reported figure is slightly higher and still inside the range anyone would expect. No human glancing at the chart will flag it. Gross errors, such as a total ten times too large, are caught quickly. Moderate errors survive, get quoted, and are discovered months later during an audit or a reconciliation.

Two properties of the interface worsen this. The agent presents results in a confident, finished form: a sentence, a table and a chart. And the consumer of the answer is often someone who asked precisely because they cannot write the query themselves, so they cannot review the SQL even if it is shown. The system therefore has to carry the burden of verification that a skilled analyst would carry internally, namely the habit of asking whether a number is believable before reporting it.

A practical consequence is that the agent's output should include enough for a reader to calibrate: the definition used, the filters applied, the time range, the population size and whether the metric is certified. These are cheap to include and expensive to omit, a theme developed later in this chapter.

### Trust is asymmetric and slow to rebuild

Users form a model of the tool's reliability from a small number of early experiences. A handful of correct answers builds modest trust. One confident error that a user discovers, particularly in front of colleagues, resets it, and the user then double checks everything, which removes the time saving that justified the tool. Teams that deploy analyst agents often report this dynamic, though rigorous published measurements of it are scarce, so treat it as practitioner experience rather than established science.

The design implication is to bias toward conservative behavior early. An agent that answers fewer questions but marks uncertainty correctly will keep users longer than one that answers everything and is sometimes wrong. Abstention, clarifying questions and an explicit "uncertified" label are features, not failures of helpfulness. They convert potential silent errors into visible ones, which is the central move of the whole chapter.

**Takeaway.** Valid SQL that returns a plausible number is the failure to design against, so aim for answers that are correct or visibly uncertain, and treat definitions, not syntax, as the main source of risk.

## The semantic layer comes first

Prompt tuning cannot fix a definition error, so supply governed definitions before optimizing anything else.

### What a semantic layer is

A semantic layer is a governed catalog of metrics, dimensions and joins. It states that revenue is this expression over these tables with these filters, that active user means this event within this window, and that customers join to orders on this key and no other. Its purpose is to fix each definition once, in one place, owned by someone accountable, so that the agent stops inferring what the business means from column names.

Analytics teams built semantic layers long before agents existed, to stop dashboards from disagreeing with one another. The agent reuses that investment. If a metric definition already powers the finance dashboard, the agent that answers a revenue question through the same definition will agree with the dashboard by construction. That agreement is the strongest trust signal an analyst system can have, and it costs nothing at question time.

A semantic layer also gives the agent a vocabulary. Instead of the question "what was revenue last quarter" mapping to an open search over a thousand tables, it maps to a named metric with known dimensions. The search space collapses from the whole warehouse to a catalog of curated, described entries, which improves accuracy and reduces the tokens spent on exploration.

```
metric: net_revenue
  expression: SUM(order_lines.amount) - SUM(refunds.amount)
  grain: order_line
  filters: orders.is_test = false AND orders.status <> 'cancelled'
  time_dimension: orders.shipped_at
  allowed_dimensions: region, product_family, channel, customer_segment
  owner: finance-analytics
  certified: true
```

### Three levels of effort

The layer can be built at different weights, and the right weight depends on the question distribution and the team's capacity. At the light end is a curated document of metric definitions and example question and query pairs, retrieved into the prompt when relevant. This is cheap to start and improves results immediately, but the model still writes the SQL and can still deviate from the definition.

In the middle are certified views: pre-built database views that already apply the correct filters, joins and conversions. The agent queries `analytics.orders_clean` rather than raw tables, and the traps are encoded in the view. This removes whole failure classes, since the agent cannot forget to exclude test accounts when the view already does. The cost is maintenance of the views and the need to keep them in sync with source changes.

At the heavy end is a metrics service in which the agent requests a metric by name, with dimensions and filters, and the service generates and runs the SQL. The model never writes SQL for certified questions. Correctness for those questions becomes a property of the service, not of the model. The cost is flexibility: the agent can answer only what the service models, and extending it requires data team work.

### The certified and exploratory split

Most organizations have a skewed question distribution. A dozen core metrics account for the large majority of questions, and a long tail of unusual questions accounts for the rest. The sensible architecture mirrors that shape. Serve the core through certified definitions, either a metrics service or views, where accuracy matters most and volume is highest. Let the agent write free-form SQL against documented tables for the tail, with a clear label that the answer is uncertified and a note on which definitions it assumed.

The label does real work. It tells the reader how much scrutiny the number deserves, and it gives the data team a signal: a free-form question that recurs often is a candidate for promotion into the certified layer. Over time the certified set grows according to actual demand, which is a better prioritization than guessing in advance.

```mermaid
flowchart TD
    Q["User question"] --> R{"Matches a certified metric?"}
    R -->|yes| M["Metrics service or certified view"]
    R -->|no| F["Free-form SQL over documented tables"]
    M --> V["Verification checks"]
    F --> V
    V --> A["Answer with definition, filters and certified label"]
    F --> L["Log question for possible promotion"]
```

**Takeaway.** Build governed definitions first, choose the layer weight by question distribution, and label every answer as certified or uncertified so scrutiny matches risk.

## Schema discovery and tool design

An agent that must find its own way through a large warehouse needs navigation tools and good metadata, and metadata quality sets the ceiling.

### Navigating a warehouse that does not fit in context

A real warehouse holds thousands of tables, and the prompt cannot contain them. The same principle that governs repository search for coding agents applies here: do not load everything, give the agent tools to narrow from a catalog to the few objects it needs. A schema browser exposes a search over table names and descriptions, a call that lists columns with types and sample values, and a call that returns documented join paths between two tables.

This pattern keeps the context small and mirrors how a human analyst works. The analyst does not read the entire data dictionary. They search for a likely table, inspect its columns, check a few rows, and follow a foreign key to the next table. The tools make the same moves available to the model. Where the catalog has embeddings or keyword search over descriptions, the first step becomes a retrieval problem, and the retrieval quality depends directly on how well the descriptions are written, which leads to the next point.

Keep the toolset small and sharp. A workable set is `search_schema`, `describe_table`, `run_sql`, `explain_sql` and a chart tool. Each should do one thing, with a clear description and a bounded output, following the principles in Chapter 5. A tool that returns every column of every matching table will flood the context and degrade the next decision.

### Metadata quality is the ceiling

The best discovery tools return only what the metadata contains. Column comments, plain descriptions of what each status code means, example values, units, and notes on known traps such as "this table includes test accounts before the March migration" all raise accuracy. A reasonable working rule is that an hour spent writing column descriptions often returns more than an hour spent tuning prompts, because the descriptions are consulted on every query and the prompt tweak applies to a narrow set of cases. That is practitioner experience, not a measured law, so verify it on your own evaluation set.

Sample rows are valuable because they show value formats: whether dates are stored as strings, whether amounts are in cents, whether a boolean is encoded as `Y` and `N`. But sample rows carry a risk. They enter the prompt, and so sensitive columns such as names, emails and account numbers must be masked before sampling. Apply the masking at the data access layer, not by asking the model to ignore values it has already seen.

Treat metadata as a product with an owner and a review cycle. A description that was true two years ago and is now wrong is worse than none, because the model trusts it. Tie metadata updates to schema migrations so that drift is caught when it happens.

### Bounded results and state across turns

The `run_sql` tool should return a bounded, structured result: the row count, column names and types, a capped sample of rows and, where useful, aggregate statistics. Returning a hundred thousand rows into the context wastes tokens and invites the model to compute by eye, which it does unreliably. If the model needs a sum, a maximum or a distinct count, it should ask the database for it in a follow-up query.

Conversations introduce state. A follow-up such as "now by region" or "exclude enterprise customers" depends on the previous query. Regenerating SQL from the question text alone loses the filters and definitions of the earlier answer and makes the two results incomparable. Keep the last query and its metric definition in structured state outside the model's prose, and have the model modify that query instead of writing a new one. Modification keeps filters stable and makes the difference between two answers explainable. When a user asks why the number changed between turns, the answer is a diff between two queries, which the system can show.

```python
# Pseudocode: parse_single_select, db and the plan fields stand for your own components.
def run_sql(sql: str, user: User) -> dict:
    stmt = parse_single_select(sql)            # real parser, rejects anything else
    plan = db.explain(stmt, role=user.read_role)
    if plan.estimated_cost > COST_CEILING:
        return {"status": "refused", "reason": "estimated cost too high", "plan": plan.summary}
    rows = db.execute(stmt, role=user.read_role, timeout_s=30, max_rows=10_000)
    return {
        "status": "ok",
        "row_count": rows.count,
        "columns": rows.schema,
        "sample": rows.head(20),
        "stats": rows.numeric_summary(),
    }
```

**Takeaway.** Give the agent narrow discovery tools, invest in metadata before prompts, return bounded results, and carry the previous query as structured state so follow-ups are edits, not rewrites.

## Guardrails at the database

Controls must live where the data lives, because a prompt is a request and a database role is an enforcement.

### Read-only, scoped and bounded by the database

Begin with the connection. The agent should use a role that can only read, only from approved schemas, with a statement timeout and a row or byte limit enforced at the database or at a proxy in front of it. These restrictions belong at that layer, not in a prompt instruction and not only in an application-side string check. A regular expression that blocks the word `DROP` is not a security control: comments, encodings, stored procedures and ordinary SQL features find ways around such filters, and the filter will not cover cases nobody anticipated.

Where the application adds its own checks, parse the statement with a real SQL parser rather than matching strings. Allow exactly one statement, of type `SELECT`, and reject anything else. Treat the parser as defense in depth over the role, not as a replacement for it. The role is the control that still holds when the parser has a bug.

Security reasoning for agents that execute generated code or queries is developed in Chapter 16, and the same stance applies: assume the generated text may be adversarial or simply wrong, and make the environment safe regardless. In an analyst setting the adversary can be indirect, for instance a text field in a table that contains instructions the model might follow, so the read-only role limits what a successful injection can do.

### Plans and cost ceilings

Run the database's `EXPLAIN` before executing, taking care to use the plan-only form, because some engines offer variants such as `EXPLAIN ANALYZE` that actually execute the statement. The plan reveals things the SQL text hides: a full scan of the largest table, a join with no join condition, an estimated row count that is orders of magnitude away from what the question implies. A cartesian product shows up in the plan before it ties up the warehouse, so the check protects the shared resource as well as the answer.

Use the plan estimate to act. Refuse queries whose estimated cost passes a ceiling and return a message the model can use, such as a suggestion to add a date filter or to aggregate earlier. Cost estimates are approximate and differ across engines, so treat them as a coarse gate, not a precise measure. Pair the pre-execution estimate with a hard runtime timeout so that a bad estimate does not become an unbounded run.

Warehouse spend is a budget like any other. A single agent exploring freely can run many expensive queries during a session, and the cost accumulates quietly. Set per-query, per-session and per-user budgets, in line with the cost engineering approach in Chapter 18, and make exhaustion produce an explanatory message instead of a silent truncation.

### Access follows the asking user

The most consequential access decision is whose permissions the query runs under. If the agent uses a shared service account with broad read access, then every user effectively inherits that access, and the agent becomes a way to read data the user could not read directly. Row-level and column-level security must follow the asking user. Practically, that means executing queries under a role or session context derived from the user's identity, or applying policy filters in the data layer keyed to that identity.

Mask personal data by default and expose it only when the user and the purpose justify it. Log every query with the user, the original question, the generated SQL, the plan summary, the row count and the answer returned. That log serves three purposes: auditing, debugging, and building the evaluation set from real traffic, as described in Chapter 12. Retention and access to the log itself need governance, since it contains the questions people ask, which can be sensitive.

```mermaid
sequenceDiagram
    participant U as User
    participant H as Harness
    participant D as Database proxy
    U->>H: Question
    H->>H: Parse single SELECT
    H->>D: EXPLAIN under user role
    D-->>H: Plan and cost estimate
    H->>D: Execute with timeout and row cap
    D-->>H: Bounded result
    H->>H: Verification checks
    H-->>U: Answer with SQL and definitions
```

**Takeaway.** Enforce read-only access, plan inspection, cost ceilings and per-user data policy in the database layer, and log everything, because a prompt instruction constrains behavior but only a role constrains capability.

## Verification before answering

Successful execution proves almost nothing, so the harness must test the result against independent expectations.

### Reconciliation, invariants and plausibility

The first line of defense is a set of cheap checks that run on every answer. Reconciliation compares the agent's figure with a certified source for the same period, such as a finance dashboard, and flags a gap beyond a tolerance. When the agent and the dashboard disagree, one of them is wrong and a human should know which. Reconciliation is only possible for metrics that have a trusted counterpart, which is another argument for the certified layer.

Invariants are properties that must hold if the query is right. After a join that should be one-to-one, the row count should not exceed the base table. Percentages should lie between zero and one hundred. A monthly sum should not exceed the annual figure that contains it. A distinct count of a primary key should equal the row count when no fan-out has occurred. Counting distinct keys against rows is a cheap and effective detector of the join fan-out failure described earlier, and it can be run automatically as a second small query. For example, if an orders table of 1,000 rows is joined to an addresses table in which 100 customers have two rows each, and those customers own 300 of the orders, the join returns 1,300 rows and the summed amount is inflated by the share of revenue those 300 orders carry (all numbers illustrative). The distinct order key count stays at 1,000 while the row count reads 1,300, which exposes the multiplication. The check does not catch every error, since a filter omission leaves the two counts equal.

Plausibility checks compare the answer with the same metric in the previous period or with a historical range and flag extreme swings for a second look. A plausibility flag is not proof of error, since real events produce large swings. Its job is to attach a note, such as "this is more than double last quarter, which is unusual", so the reader pauses.

### Critic passes and independent derivation

A second model pass can act as a critic. It receives the question, the SQL and a summary of the result and answers specific checklist questions. Does the filter match the time range in the question? Are test accounts excluded? Does the join key match the documented path? Is the aggregation level the one asked for? The critic should receive a checklist and be asked to answer each item with evidence, not an open invitation to approve. Open invitations to review tend to produce agreement, a pattern discussed in Chapter 10 on evaluator loops.

A stronger technique is independent derivation. Generate the answer a second way, with a separate prompt or approach, perhaps through different tables or a different formulation of the same logic, and compare the results. If they agree, confidence rises, although correlated errors, such as both queries relying on the same wrong definition, still pass. If they disagree, the disagreement is a high-value signal. The right response is to surface it, ask a clarifying question or report uncertainty, not to pick one at random.

These techniques cost extra model calls and queries. Apply them in proportion to stakes. A casual exploratory question does not warrant a full verification suite, while a figure destined for a financial report does. A risk tier attached to the request, derived from the metric and the audience, lets the harness decide how much checking to run.

### Ambiguity: ask, or answer and declare

When a question is ambiguous, the correct behavior is to say so. "Revenue" with three certified variants is a legitimate reason to pause and offer the options. A good clarifying question is short, offers concrete choices and carries a default, so the user can accept with one word. Asking too often is its own failure, since it makes the tool tedious, so reserve clarification for cases where the candidate answers differ materially.

The alternative is to answer with a stated default. "Net revenue, excluding cancelled orders, for the calendar quarter ending in March, in the reporting currency" is an answer that also declares its assumptions. If the user wanted something else, the correction takes one turn, and the mistake is not silent.

What must never happen is silent choice. Every answer should carry its metric definition, filters, time range, population size, the SQL and the certified or uncertified label. With that, a reader can judge the answer in seconds, and a data owner reviewing a sample of answers can see which assumptions the system is making. This presentation requirement is as much a part of correctness as the query itself.

**Takeaway.** Run reconciliation, invariants and plausibility checks on every answer, use checklist critics and independent derivation in proportion to stakes, and never choose silently between definitions.

## Analysis in conversation: charts, narrative and honest uncertainty

The last step of the pipeline, presenting the result, is where correct numbers are still misrepresented.

### Chart selection and the integrity of the picture

A chart is a claim about the data, and a poorly chosen one makes a false claim without any wrong number. Time series belong in line charts with a time axis in true proportion, comparisons across categories in bars with a zero baseline, and part-to-whole questions in stacked bars or simple tables, with pie charts reserved for a few categories. A truncated axis on a bar chart exaggerates differences, and dual axes invite spurious correlations. These are known visualization principles, and the agent should apply them by default through the chart tool, not by improvisation.

Constrain the chart tool so the safe choices are the easy ones. Accept a chart specification with a type, fields, an axis definition and a title, and have the tool validate it: reject a bar chart with a non-zero baseline unless explicitly requested, require axis labels with units, and cap the number of series or categories. Rendering code that the model writes freely can produce impressive and misleading graphics, and it adds an execution surface to secure.

Every chart should state its definition and time range in a caption or title, and mark partial periods. A current month with ten days of data plotted next to complete months looks like a collapse, and the agent should flag or exclude the incomplete period.

### Narrative claims and causality

Models tend to explain numbers. Given a drop in a metric, a model may produce a fluent story about seasonality or a campaign, and that story is not supported by the query. The query shows that a number changed. Why it changed is a separate question that requires additional analysis or outside knowledge. An analyst agent should keep the two apart: describe what the data shows, and label any explanation as a hypothesis with the evidence that would test it.

Practical rules help. Require each statement in the narrative to be traceable to a result in the session, and prohibit causal language unless the analysis supports it, for example through a comparison with a control or a decomposition by contributing factor. A decomposition that shows which segment accounts for most of a change is a legitimate and valuable thing for the agent to produce, since it narrows where a human should look.

Statistical care matters too. Small samples, multiple comparisons and averages that hide distributions can all mislead, and a model asked to find insights will find patterns in noise. Where the system supports it, attach counts to every percentage and warn when a segment is too small to read. The honest report for a thin result is that the data does not support a conclusion.

### Exports, schedules and shared state

Analyst agents often get asked to turn a one-off answer into a recurring report. This changes the risk profile. A scheduled query runs without a human reading each result, so the verification checks must run unattended and alert on failure, and the definition must be pinned so that a later change to a view does not alter the report silently. Store the approved query, its definition version and the verification outcome with each run.

Sharing introduces a permission question. A result computed under one user's row-level access must not be delivered to a recipient who lacks that access. Evaluate access at delivery time for the recipient, or restrict scheduled reports to aggregates that are safe for the audience. Treat exports as data egress with the same controls as any other.

```mermaid
stateDiagram-v2
    [*] --> Interpret
    Interpret --> Clarify: ambiguous
    Clarify --> Interpret: user answers
    Interpret --> Query: definition resolved
    Query --> Verify
    Verify --> Query: check failed and retries remain
    Verify --> Report: checks passed
    Verify --> Escalate: checks failed repeatedly
    Report --> [*]
    Escalate --> [*]
```

**Takeaway.** Constrain charts so the honest choice is the default, separate what the data shows from why it changed, and re-run verification and access checks whenever an answer becomes a recurring or shared artifact.

## Evaluating analyst agents

An analyst agent is evaluated on whether the numbers are right, which requires reference answers that have been produced and checked by people.

### Building the question set and reference answers

The evaluation set for an analyst agent consists of questions with verified reference answers. Source the questions from real traffic and from the data team's backlog, covering the common certified metrics, the free-form tail, the known traps and deliberately ambiguous cases. For each, record the reference result, computed by a trusted analyst or an existing certified report, along with the definition that applies.

Grade on execution result, not on SQL text. Two queries can be written very differently and return the same correct answer, and a query that looks nearly identical to the reference can differ by one filter and return a wrong one. Comparing result sets, with a tolerance for numeric precision and ordering, avoids penalizing valid variation. For ambiguous questions, the correct behavior is a clarifying question or a declared assumption, and the grader should check for that behavior directly, as discussed in Chapter 12.

Include adversarial and trap cases on purpose. A table with test accounts, a one-to-many join, a fiscal calendar boundary and a column with misleading naming should each appear in the set with a question designed to expose it. These cases turn the failure classes at the start of this chapter into regression tests.

### Measuring the right things

A single accuracy number hides the structure that matters. Report at least the share of answers that match the reference, the share that were wrong and confidently stated, the share where the agent correctly abstained or asked for clarification, and the share where it abstained unnecessarily. The confident wrong answer is the number to drive down hardest, and it can be traded against abstention: an agent that refuses more often makes fewer confident errors and is less useful. Which point on that curve is right is a product decision, and it should be made explicitly.

Measure verification separately. Seed known errors, such as a fan-out join or a missing filter, and check how often the verification layer catches them. A layer that never fires on seeded errors provides false comfort. Also track how often checks fire on correct answers, since a noisy layer teaches users and engineers to ignore it.

Because model output varies, run each case multiple times and report the distribution, a practice developed in Chapter 13. A question the agent answers correctly on two of three runs is a different kind of problem from one it always gets wrong, and the first kind is often a prompt or metadata ambiguity that the evaluation can help locate.

### Monitoring in production

After launch, treat the query log as the main source of evaluation data. Sample answers for review by the data team, with priority to uncertified questions, large numbers and answers where checks flagged something. Track how often users rephrase a question immediately after an answer, a weak but cheap proxy for dissatisfaction, and how often they copy the SQL or ask for the definition.

Watch for drift. Schemas change, new tables appear, business definitions are revised and the model or prompt is updated. Any of these can degrade accuracy without an obvious error, so rerun the evaluation set on every change to the metadata, the semantic layer, the prompt or the model, and compare against a baseline before release. This is the regression discipline from Chapter 13 applied to a domain where the failure is silent.

Finally, close the loop with the data team. Recurring uncertified questions suggest new certified metrics, recurring clarifications suggest ambiguous definitions in the layer, and recurring corrections point to missing metadata. The agent surfaces gaps in the organization's data knowledge, which is a benefit beyond the answers it produces.

**Takeaway.** Evaluate on result sets against verified references, report confident-wrong, abstained and over-abstained rates separately, and keep rerunning the evaluation as metadata, definitions and models change.

## Design decisions and trade-offs

| Decision | Options | Choose when | Cost or risk |
| --- | --- | --- | --- |
| Definition supply | Retrieved metric document, certified views, metrics service | Document for a fast start, views for a stable core, service when accuracy on a small set of metrics is paramount | Heavier layers cost data team time and reduce flexibility; lighter ones leave definition errors possible |
| Query authoring | Model writes free-form SQL, model composes from metric API, hybrid with label | Hybrid when a few metrics dominate and a long tail exists | Free-form SQL carries silent error risk; metric API limits coverage |
| Execution identity | Shared service account, per-user role, policy filters keyed to user | Per-user identity whenever data has access restrictions | Per-user setup is more work; shared accounts leak access |
| Verification depth | Execution only, invariants, critic, independent derivation | Scale depth with stakes and audience | More checks add latency and cost; too few allow silent errors |
| Ambiguity handling | Always ask, answer with declared default, pick silently | Ask when candidates differ materially, declare default otherwise; never pick silently | Asking too much frustrates; silent choice destroys trust |
| Result handling | Return full rows, bounded sample plus stats | Bounded sample for nearly all cases | Large results cost tokens and encourage mental arithmetic |
| Charting | Free-form plotting code, validated chart specification | Validated specification for end users | Free-form code is flexible but misleading and risky to execute |

The hardest call is how much to constrain the agent's SQL authorship. A strict metrics service gives the best accuracy on the questions it covers and the least coverage of everything else, while open SQL maximizes coverage and exposes every silent failure class. There is no universal answer. The workable approach is to be strict where the volume and the stakes are, open where exploration is the point, and to make the boundary visible in the interface through the certified label. The boundary should also move: promote recurring free-form questions into the certified layer and keep a lightweight process for doing so.

## Failure modes

### Failure: join fan-out inflates totals

**Symptom.** The agent reports quarterly revenue noticeably above the finance dashboard, while the query runs without error and the chart looks ordinary.

**Cause.** A join between orders and a table with multiple rows per customer, such as addresses, duplicates every order before the aggregation. The model joined on a plausible key without knowing the relationship was one-to-many.

**Fix.** Encode documented join paths and grain in the semantic layer, prefer certified views, and add an automatic distinct-key versus row-count check after joins. Have the agent aggregate before joining where possible.

**Detect it with.** Reconciliation against the certified dashboard, row-count invariants after joins, and seeded fan-out cases in the evaluation set.

### Failure: silent definition choice

**Symptom.** Two users ask for revenue and receive different numbers across sessions, and neither answer states which definition was used.

**Cause.** Several legitimate definitions exist, the question did not specify one, and the agent chose without saying so. The choice varied with prompt wording and sampling.

**Fix.** Resolve ambiguity by asking or by answering with a declared default, require every answer to carry the definition and filters, and route named metrics through certified definitions.

**Detect it with.** Evaluation cases with deliberately ambiguous questions, repeated-run consistency checks, and review of sampled answers for missing definitions.

### Failure: stale or wrong metadata

**Symptom.** The agent consistently uses a deprecated table or misreads a status code, and accuracy drops after a schema migration with no code change.

**Cause.** Column descriptions and join documentation were not updated, and the model trusts what the catalog says.

**Fix.** Assign owners to metadata, tie description updates to schema migrations, and mark deprecated tables in the catalog so they are excluded from search results.

**Detect it with.** A regression evaluation run on every migration, and catalog checks that compare documented columns with the live schema.

### Failure: access leakage through a shared account

**Symptom.** A user in one region sees figures that are restricted to another region, obtained by asking the agent.

**Cause.** The agent queried through a service account with broad read access, so row-level policies tied to the user never applied.

**Fix.** Execute queries under the asking user's identity or apply policy filters keyed to that identity, mask sensitive columns by default, and test with users of differing entitlements.

**Detect it with.** Access tests that ask the same question as users with different entitlements and compare results, and audit of query logs against the user's allowed scope.

### Failure: runaway query cost

**Symptom.** The shared warehouse slows for everyone, and the bill for the analyst tool rises sharply after a user asks a broad exploratory question.

**Cause.** The agent issued a query with a missing join condition or no date filter on the largest table, and no plan check or ceiling stopped it.

**Fix.** Run EXPLAIN before execution, refuse above a cost ceiling with a message that suggests a narrower query, set statement timeouts at the database, and apply per-session budgets.

**Detect it with.** Warehouse monitoring by role, alerts on queries with high scan volume, and plan-estimate versus actual comparison in logs.

### Failure: narrative that invents causes

**Symptom.** The summary states that a decline was caused by seasonality or a campaign, and later analysis shows the real driver was a data pipeline outage.

**Cause.** The model generated a plausible explanation that the query results did not support, and nothing separated observation from hypothesis.

**Fix.** Require narrative claims to trace to session results, label explanations as hypotheses, and provide decomposition tools that show contributing segments.

**Detect it with.** Review sampled narratives for unsupported causal language and include evaluation cases where the true cause is known and differs from the obvious story.

### Failure: partial period charted as a collapse

**Symptom.** A line chart ends with a sharp drop in the latest month, prompting alarm, though the month is incomplete.

**Cause.** The query included a period with only part of its data, and the chart tool plotted it like a complete one.

**Fix.** Detect incomplete periods in the harness and either exclude them or mark them visibly, and state the data cut-off date in every time series.

**Detect it with.** Chart validation rules that compare the last period with the data freshness timestamp, and evaluation cases ending at a partial boundary.

## Pre-flight checklist

- [ ] Does every metric the agent can report map to a documented definition with a named owner?
- [ ] Is the agent's database role read-only, limited to approved schemas, with a statement timeout and row limit enforced outside the prompt?
- [ ] Do queries run under the asking user's permissions or equivalent row and column policies, verified by a test with two differently entitled users?
- [ ] Does the harness parse generated SQL with a real parser and allow only a single SELECT statement?
- [ ] Is a plan check with a cost ceiling run before execution, and does refusal return a message the model can act on?
- [ ] Does every answer include the metric definition, filters, time range, population size, SQL and a certified or uncertified label?
- [ ] Are there automatic checks for row-count fan-out, range invariants and reconciliation against a trusted source where one exists?
- [ ] Is ambiguous input handled by a clarifying question or a declared default, and is silent choice tested against?
- [ ] Does the evaluation set grade on result sets, include trap cases and ambiguous questions, and report confident-wrong rates separately?
- [ ] Are sensitive columns masked before sample values reach the prompt, and is the query log access-controlled with a retention policy?
- [ ] Is the evaluation rerun automatically when metadata, the semantic layer, the prompt or the model changes?
- [ ] Do charts come from a validated specification that handles zero baselines, units and incomplete periods?

## Worked example

A subscription software company deployed an analyst agent for its sales and finance staff. At launch the agent had a schema browser over the raw warehouse and wrote free-form SQL. In the first weeks, a regional sales manager asked for net new recurring revenue by region for the last quarter. The agent returned a figure noticeably higher (in this illustrative telling, roughly a tenth) than the number in the finance dashboard. The query ran cleanly and the manager, who had no reason to doubt it, copied it into a planning document.

A data analyst reviewing sampled answers noticed the gap. Tracing the query showed two problems. The agent had joined subscriptions to an account contacts table to get the region, and accounts with multiple contacts had been counted once per contact. It had also included subscriptions marked as trials, which finance excludes from recurring revenue. The first was join fan-out and the second a filter omission. Neither produced an error, and the schema had no comment about trial status.

The team changed several things. They wrote a certified metric for net new recurring revenue, owned by finance, with the exclusion of trials and the correct region join encoded, and exposed it through a small metrics service. They added column descriptions for subscription status and a note on the contacts table warning about multiplicity. They added an automatic check that compared distinct subscription identifiers with row counts after any join, and a reconciliation against the dashboard for certified metrics. Every answer now began with the definition, the filters, the period and a certified label.

They then built an evaluation set from sampled traffic: an illustrative set of fifty reference questions, including this one, the trial case, a fiscal quarter boundary and an intentionally ambiguous question about revenue. Before the change, the agent answered the revenue question correctly in some runs and not in others. After the change, certified questions matched the reference in every repeated run, and the ambiguous question produced a clarifying question with two options.

Remaining weaknesses were visible too. Free-form questions about product usage still depended on the quality of table descriptions and were labeled uncertified. The team logged recurring uncertified questions monthly and promoted the most frequent into the certified layer. The manager's planning document was corrected after a note from the data team, which is how the team learned that the label and the definition header were as valuable as the fix: a reader who sees "uncertified" asks a question before copying a number.

## The human mirror

Human analysts are protected against these errors by a mechanism that learning science calls schema-driven expertise and metacognitive monitoring. An experienced analyst has a rich mental model of the business, built from many encounters with the data, and a trained habit of sanity checking, asking whether this total seem right given what was reported last quarter. That habit is metacognition, the monitoring of one's own reasoning, and the learning-brain graph treats calibrated confidence as something that has to be trained through feedback on predictions that turned out wrong. A novice analyst lacks both the schema and the habit, so they produce plausible wrong numbers with confidence, which is the same behavior seen in agents. A designer should take from this that sanity checking is a separate, trainable capability and should be built into the harness as explicit steps, with feedback from reconciled errors fed back into the checks, instead of expecting the habit to emerge from fluency.

**Where the analogy stops.** A human analyst accumulates organizational knowledge over years and feels doubt when a number looks off, whereas the agent has neither persistent experience nor an internal sense of doubt, so every check must be engineered and every definition supplied from outside.

## What is settled and what is not

**Settled**

- Valid SQL that returns a number is not evidence of a correct answer, and most failures are definition, join or filter errors.
- Enforcement of read-only access, timeouts and row limits belongs in the database layer, not the prompt.
- Governed metric definitions improve accuracy and give the agent a trusted reference to reconcile against.
- Answers should carry their definition, filters, period and SQL so a reader can assess them.
- Evaluation should compare result sets against verified references, not SQL text.

**Contested or evolving**

- How much SQL authorship to leave to the model versus routing through a metrics service, and how that boundary should shift as models improve.
- Whether critic model passes add reliable detection or mostly add agreement, which depends on how specific the checklist is.
- How best to represent metadata for retrieval: embeddings over descriptions, knowledge graphs, or plain keyword search.
- The right balance of abstention against usefulness, which is a product judgment more than a technical result.
- How much automatic narrative explanation is appropriate in analyst outputs.

**Version-sensitive**

- Model accuracy on complex SQL, long schemas and multi-step analysis changes with each model generation, so re-measure on your own evaluation set.
- Metrics service and semantic layer products differ in features, query languages and support for agents, and these change quickly.
- Database engines differ in how well EXPLAIN estimates predict real cost, and in support for per-user row policies.
- Protocols that connect agents to data sources are evolving, so check the current behavior of any connector before relying on it.

## Key terms

- **semantic layer**: a governed catalog of metrics, dimensions and joins that fixes business definitions in one place so an agent does not infer them.
- **certified view**: a database view that already applies the correct filters and joins for a metric, so queries against it avoid known traps.
- **metrics service**: a component that generates and runs SQL for a named metric with requested dimensions and filters, so the model does not author the query.
- **schema linking**: the step of mapping the terms in a question to the correct tables and columns.
- **join fan-out**: row multiplication caused by joining on a one-to-many relationship before aggregation, which inflates totals.
- **reconciliation**: comparing an agent's figure with a trusted source for the same period and flagging gaps.
- **invariant check**: a test of a property that must hold if the query is correct, such as row counts after a one-to-one join.
- **query plan**: the database's estimate of how it will execute a statement, inspected with EXPLAIN before running.
- **uncertified answer**: a result produced by free-form SQL outside governed definitions, labeled so readers apply extra scrutiny.
- **confident wrong answer**: an incorrect result presented without any signal of uncertainty, the key failure to minimize.

## Echo questions

1. **Why do most analyst agent failures not raise errors?** Because the generated SQL is valid and the database executes it, while the mistake lies in the definition, join or filter, so the output looks like any correct result.
2. **Why enforce read-only access in the database instead of the prompt?** A prompt is a request the model may fail to follow or be tricked out of, whereas a database role limits what any query can do regardless of what the model generates.
3. **What is the cheapest check that detects join fan-out?** Compare the count of distinct primary keys with the row count after the join, and reconcile the total against a certified source when one exists.
4. **How should an agent respond to a question that has several valid metric definitions?** Ask a short clarifying question with concrete options and a default, or answer with a stated default and declared definition, but never choose silently.
