# Chapter 5: Tool design and the agent-computer interface

## Before you read

Recall an agent you have seen choose the wrong tool, pass a malformed argument, or drown in a large response. Before reading on, decide where you would have looked first for the cause: the system prompt, the model, or the tool definition. Then estimate how many tool calls a competent human would need to complete the agent's most common task, and write the number down.

## Why this matters

A tool definition is the only documentation a model will ever read about an action. It sees a name, a description, a parameter schema and whatever the tool returns. It cannot skim a wiki, ask a colleague or infer conventions from years of habit. The quality of those four artifacts therefore sets a ceiling on agent behavior that a system prompt rarely lifts. Teams that spend weeks tuning prompts while leaving tool definitions untouched are frequently optimizing the wrong layer, and the same teams often discover that a one-sentence change to a tool description removes a failure that dozens of prompt edits did not.

The stakes are practical. Tool design determines how many turns a task takes, how many tokens each turn re-reads, how often the model picks the wrong action, and how bad the consequence is when it does. A tool set shaped like a backend API forces the model to orchestrate your services, carrying identifiers between turns and deciding sequence it has no reason to know. A tool set shaped like the tasks the agent actually performs lets the model spend its judgment on the problem instead of on plumbing. This is the agent-computer interface, and it deserves the care that teams give to human-facing interfaces: user research, iteration, testing and documentation.

In this chapter:

- Why tools are an interface for a capable, literal reader with no institutional memory, and what that implies for every field you write.
- How to choose the tool surface: consolidating call chains, splitting by risk, and keeping the set small enough that descriptions never overlap.
- How to write names, descriptions, schemas and examples that carry meaning, and how to use types to remove ambiguity.
- Poka-yoke: making misuse hard and the safe path the default, including dry runs and confirmation tokens.
- Response design under a context budget: filtering, pagination, truncation markers and response formats.
- Error messages that teach, and a method for evaluating tools with tasks and transcripts rather than intuition.

The loop that calls tools is covered in Chapter 3, and the budget that tool output consumes in Chapter 4. Chapter 6 extends this chapter to tools exposed over a protocol, Chapter 8 to structured outputs and error recovery, and Chapter 16 to the security consequences of tool access.

## Tools are the interface the agent lives in

The first claim of this chapter is that a tool is not a function that happens to be callable by a model, but an interface whose reader has unusual properties, and that design should start from those properties.

### The reader you are designing for

The reader of a tool definition is capable, literal and stateless. Capable means it can reason about a description, follow a schema and recover from a clear error. Literal means it takes names and descriptions at face value: a parameter called `q` is a mystery, and a description that says "searches records" is silent about which records, in what order and with what limits. Stateless means it has no memory of previous projects. It will not remember that the `status` field was once free text, that the `id` column in one table is not the `id` in another, or that the delete endpoint is dangerous. Whatever it needs to know must be present in the definition or in the response it just received.

A useful exercise is to hand the tool definitions, and nothing else, to a capable engineer who has never seen your system, and ask them to complete three typical tasks on paper. The places where they hesitate, ask a question or guess are the places where the model will do the same, except that the model will not ask. It will pick the most plausible reading and proceed, which is correct often enough to hide the problem during demos and wrong often enough to hurt in production.

### The four artifacts

Every tool presents the model with four artifacts, and each deserves deliberate design. The name is a handle and a first signal for selection. The description is a miniature prompt that says what the tool does, when to use it, when not to, and what it returns. The parameter schema defines the shape of valid input and, through names, types, enums and constraints, much of the meaning. The output is the feedback channel: it determines what the model knows after the call and what it will do next.

Most teams invest in the first two and neglect the other two. Schemas are generated from code types and never edited by a human who thinks about the model, and outputs are whatever the backend returned. Yet the output is read on every later turn, as Chapter 4 explained, so it is both the most expensive and the most influential artifact. Treat all four as one design problem with one owner.

### Why the prompt cannot compensate

A system prompt can state general policies, but it is a poor place for per-tool guidance. Instructions about a specific tool placed far from its definition compete for attention with everything else, drift out of sync when the tool changes, and are invisible to anyone who reuses the tool in another agent. Guidance attached to the tool travels with it. This is the same locality argument that makes good code comments sit next to the code. When a tool is wrongly chosen, the first fix to try is the description of that tool and of its nearest neighbor, because it is cheaper, more local and easier to test than a prompt change.

**Takeaway.** Design the name, description, schema and output of each tool as one interface for a capable, literal reader with no memory, and fix tool problems at the tool before reaching for the system prompt.

## Choosing the tool surface

The second claim is that the unit of tool design is the task the model is trying to finish, not the endpoint your backend happens to expose, and that the right surface is usually smaller and richer than the API behind it.

### Why endpoint-shaped tools fail

REST design favors thin, resource-shaped endpoints: list users, list events, create event. An agent asked to schedule a meeting with three colleagues must call the user lookup, the availability check and the event creation, carrying identifiers between turns and deciding the order itself. Each hop is a chance to choose wrongly, a round trip of latency, and a payload appended to a context that every later turn will re-read. A common failure pattern is a thin wrapper over every endpoint of a large service, where the agent chains a long series of calls to answer a single question and then pastes a large unfiltered result into its own context.

Consolidating around the task fixes this. A `schedule_meeting` tool that resolves attendees, checks availability and books the slot removes three decisions and two payloads from the trajectory. The backend still has the thin endpoints, and the tool is a thin layer of orchestration code that composes them deterministically. This is the same instinct that separates workflows from agents in Chapter 1: whatever sequence is fixed and well understood belongs in code, and the model's judgment is reserved for the parts that need it.

```python
# Endpoint-shaped surface: the model orchestrates
find_user(email) -> user_id
get_free_busy(user_ids, window) -> slots
create_event(title, slot, user_ids) -> event_id

# Task-shaped surface: code orchestrates, model decides intent
schedule_meeting(title, attendee_emails, earliest, latest,
                 duration_minutes=30, dry_run=True)
    -> {"proposed_slot": ..., "conflicts": [...], "event_id": null}
```

### Where consolidation stops

Consolidation has limits, and the main one is ambiguity. A tool with fifteen parameters that branches on a mode flag is not richer, it is a set of hidden tools sharing a name, and the model will guess at combinations nobody tested. Split when two behaviors differ in risk, in required inputs or in success criteria. A read-only search and a destructive delete should never share a tool even when they act on the same resource, because the approval policy, the logging and the failure handling all differ, and a merged tool forces the policy to apply to the worst case.

A second limit is interleaving. Some call chains are ones where the model genuinely needs to inspect an intermediate result and decide what to do next: a search whose results determine which document to open. Merging those would hide the decision inside code. The test is whether, across your transcripts, the output of call A is only ever the input of call B. If so, merge. If the model regularly branches on it, keep them apart.

### Counting and sizing the set

A workable heuristic is to count how many calls a human expert would make for a typical task and aim near that number. Another is to read failed transcripts for runs of near-identical calls, which signal either a missing consolidation or a response that fails to give the model what it needs to proceed. There is no universal ceiling on the number of tools, and claims of a specific safe number should be treated as local findings, but the mechanism is clear: every definition costs tokens on every turn, and every additional tool adds candidates for confusion. The practical limit is the point at which two descriptions can no longer be written so that each says clearly how it differs from the other.

When a large tool set is unavoidable, route: expose only the subset relevant to the current phase or intent, or let the model discover definitions on demand. Both add machinery and a way to omit a needed tool, so they should follow measurement of the overhead, not precede it.

```mermaid
flowchart TD
    A["Cluster endpoints by user intent"] --> B["Map each old endpoint to a candidate tool"]
    B --> C{"Does the model inspect the intermediate result?"}
    C -->|"No"| D["Merge the chain into one tool"]
    C -->|"Yes"| E["Keep separate tools"]
    D --> F{"Do merged behaviors differ in risk or inputs?"}
    F -->|"Yes"| G["Split by risk"]
    F -->|"No"| H["Keep merged tool"]
    E --> I["Check descriptions for overlap"]
    G --> I
    H --> I
```

**Takeaway.** Build tools around user-visible intents, merge chains whose intermediate results the model never inspects, and split anything that differs in risk, required inputs or success criteria.

## Names, descriptions, schemas and examples

The third claim is that names, descriptions and schemas are the real API, and that most selection and argument errors are documentation errors that can be repaired with text.

### Names and namespacing

A name is read before anything else and often decides selection alone. Prefer verbs and objects that describe the intent, such as `search_invoices` over `query` or `invoices_v2`. Name parameters for meaning rather than for your database: `customer_email` beats `q`, and `start_date_iso` beats `s`. When many tools come from several systems, a shared prefix, such as `crm_search` and `crm_update`, groups related tools and reduces confusion between systems that both have a notion of a contact. Some published tool-design guidance reports that prefix versus suffix naming affects selection, with effects that vary by model. That is a hypothesis to test on your own task set, not a rule.

Avoid names that differ by a single qualifier, such as `get_customer` and `get_customer_details`, unless the description of each states the difference. The model cannot infer from the names alone which is the cheap summary and which is the heavy record.

### Descriptions as miniature prompts

A good description answers four questions in a few sentences: what the tool does, when to use it, when not to use it, and what it returns. The third question is the one most often skipped and the one that most reduces wrong-tool errors. Where two tools sound alike, each description should say how it differs from the other and name the other. A single sentence of disambiguation often repairs a recurring wrong-tool failure faster than any prompt change.

```text
search_orders: Find orders by customer email, status or date range.
Use when the user asks about past or open orders and you do not yet
have an order_id. Do not use to change an order (use update_order)
or to fetch one order whose order_id you already know (use
get_order). Returns at most 20 orders, newest first, each with
order_id, status, total and placed_at, plus a total_count.
```

Keep descriptions factual and bounded. They should say what the tool does and when to use it, and they should not instruct the model to take unrelated actions. Chapter 6 explains why that restraint is also a security property.

### Types, enums and examples

Use enums and constrained types wherever the value set is finite. A free-text `status` field invites `Open`, `open`, `OPEN` and `opened`, whereas an enum of three strings leaves one valid answer and lets the schema validator reject the rest before the call reaches your code. Use formats for dates and identifiers, minimum and maximum values for numbers, and required flags for fields without which the call is meaningless. Describe each parameter, including its unit and format, in the schema itself.

Examples carry format information that prose describes poorly. One or two short, realistic examples for any parameter with a non-obvious format, such as a date range or a filter expression, usually outperform a paragraph of explanation. Choose examples that cover the common case and one edge, and keep them consistent with the schema, because an example that violates the schema teaches the wrong thing with great reliability.

### Identifiers in and out

Return identifiers in the form the next tool needs, under the same key. If the next tool takes `order_id`, the output should contain `order_id`, not `id` in one place and `orderNumber` in another. Where the model must reason about identifiers, prefer short human-readable slugs or names to long opaque hashes. In practice models tend to copy short meaningful strings more reliably than long hashes (check this on your model), and a wrong character in a copied identifier produces a confusing downstream error that looks like a data problem.

**Takeaway.** Write each description to say what the tool does, when to use it, when not to, and what it returns, constrain inputs with types and enums, and keep identifiers consistent across tools.

## Poka-yoke: making misuse hard

The fourth claim is that where an error is predictable, the interface should be changed so the error cannot occur, instead of asking the model to avoid it.

### Removing the possibility of the mistake

Poka-yoke is the manufacturing idea of designing a part so it can only be assembled correctly. A model will eventually pass a relative path, a value in the wrong unit, or an identifier from the wrong table. A prompt that warns against each of these is long, brittle and costs attention on every turn. A better approach is to change the tool. Require absolute paths and reject others with a precise message. Accept one currency unit and name it in the parameter. Validate that an `invoice_id` exists and belongs to the caller before acting on it. Each such check is a few lines of code that remove a class of failures permanently and for every agent that uses the tool.

One lesson reported in published write-ups on coding agents is that changing a tool to require absolute file paths removed a family of errors that arose when the working directory changed during a run. The general point is that the tool, not the prompt, is the right place to enforce invariants.

### Safe defaults and preview-then-commit

Make the safe path the default. The model usually leaves optional parameters alone, so whatever default you choose is what will happen most of the time. A `dry_run` parameter that defaults to true returns what would change without changing it. A two-step commit has the first call return a preview and a short-lived `confirm_token`, and the second call require that token, which guarantees that the model and the user saw the same plan. A permission scope that limits writes to one project means that a mistaken identifier cannot reach another.

These patterns compose with approval gates, covered in Chapter 17. A preview is also the natural thing to show a human reviewer, since it describes the proposed effect rather than the raw call.

```python
def refund_order(order_id: str, amount_cents: int,
                 confirm_token: str | None = None) -> dict:
    order = orders.get(order_id)          # raises NotFound with guidance
    if amount_cents <= 0 or amount_cents > order.refundable_cents:
        raise ToolError(
            f"amount_cents must be between 1 and {order.refundable_cents} "
            f"for order {order_id}")
    if confirm_token is None:
        token = issue_token(order_id, amount_cents, ttl_seconds=300)
        return {"status": "preview", "would_refund_cents": amount_cents,
                "confirm_token": token,
                "next": "call refund_order again with confirm_token"}
    check_token(confirm_token, order_id, amount_cents)
    return {"status": "refunded", **payments.refund(order_id, amount_cents)}
```

### Idempotency and retries

Write tools will be retried, by the harness after a timeout, by the model after an ambiguous error, or by a durable execution engine after a crash. A tool that creates a duplicate on retry is a latent incident. Accept an idempotency key, or derive one from the request contents, and return the original result when the same key arrives again. Chapter 15 develops this in depth, but the design obligation starts at the tool: it must be safe to call twice with the same arguments, or must say plainly that it is not.

**Takeaway.** Enforce invariants in the tool, make previews and dry runs the default for consequential actions, and make every write safe to retry.

## Responses that respect the context budget

The fifth claim is that everything a tool returns lands in the window and is re-read on every later turn, so response design is a recurring cost decision, not a formatting detail.

### The tax of the raw payload

The common failure is to return the raw backend payload: every field, every row, internal identifiers, audit timestamps and metadata nobody asked about. The model spends attention on noise, the token bill grows with every subsequent turn, and the useful fields are harder to find. Chapter 4 explained that tool results are often the largest source of context growth in long runs, which makes this the largest lever a tool author has. Design each response as if every byte costs money, because it does.

A practical discipline is to write down, for each tool, the decision the response is meant to support, and return only the fields that decision needs. If a downstream step needs a detail, give an identifier and a way to fetch it. This moves the agent toward just-in-time retrieval, the pattern from Chapter 4, and keeps the working set small.

### Filter, paginate, truncate, format

Four techniques cover most cases. Filter server-side with parameters, so the tool returns matching rows only, and so the model does not have to read 300 records to find three. Paginate with a small default page and a clear cursor. Truncate with an explicit marker. Offer a `response_format` parameter with a concise mode returning names and key fields and a detailed mode returning everything, so depth is requested only when needed.

Truncation deserves particular care. Silent truncation is a trap: the model assumes it saw everything and answers confidently from a partial list. Always return the total count and a note that says what was cut and how to get the rest, such as `showing 20 of 312; refine filters or pass cursor`. For search-like tools, return a compact summary with identifiers for drill-down.

```json
{
  "results": [{"order_id": "ord-8841", "status": "shipped",
               "total": "42.10", "placed_at": "2026-03-02"}],
  "shown": 20,
  "total_count": 312,
  "truncated": true,
  "hint": "Refine with status or date range, or pass cursor c-20."
}
```

### Format and legibility

The shape of the output matters beyond its size. Prefer a consistent structure across tools, with the same field names for the same concepts. Convert opaque codes to labels the model can reason about, such as a status name in place of a numeric enum, because a model that sees `3` has to remember what it means. Strip or flag content that could be read as instructions when the data comes from untrusted sources, a topic for Chapter 16. When returning large artifacts such as files or logs, save them to a location and return a reference plus a short head and tail, and let a second tool read ranges.

Reported effects of these changes are often larger than those of prompt edits, but they are system specific. Compare token counts per task before and after, on the same task set, and keep the winners.

**Takeaway.** Return only what the next decision needs, filter and paginate on the server, never truncate silently, and give the model a concise default with a way to ask for detail.

## Errors that teach

The sixth claim is that an error message is part of the interface, the one the model reads precisely when it is most likely to be confused, and that it should be written to enable the next correct action.

### Fixable and unfixable errors

Separate errors the model can fix from errors it cannot. A malformed argument, an unknown identifier or an out-of-range date is fixable, so return a specific message and let the model retry. A downstream outage or a permissions failure is not fixable by rephrasing, so return a short statement of the situation and what to do next, such as stopping and reporting to the user. If both look the same to the model, it will retry the unfixable, spending turns and sometimes tripping rate limits or lockouts. Chapter 8 builds a fuller taxonomy, but the habit starts at the tool.

### The three-part message

A reliable pattern is for every error string to answer three questions: what happened, what is valid, and what to try. Compare the two messages below. The first produces a repeated identical retry. The second names the field, shows the accepted format and suggests the next call.

```text
Bad:  Invalid input.
Good: start_date must be ISO 8601 (YYYY-MM-DD) and not later than
      end_date. Received start_date="03/04/2026". Example: "2026-04-03".
      If you meant a range ending today, omit end_date.
```

When an identifier is not found, include nearby valid options, such as the three closest customer names or the list of valid statuses. When a limit is exceeded, say what the limit is. When access is denied, say so plainly and do not leak information about whether the resource exists if that itself is sensitive.

### Distinguishing tool errors from results

Return errors as errors, not as successful outputs containing the word "error", so the harness and the model can tell the difference and so your traces count them correctly. Where the protocol or SDK provides a flag for error results, use it. Keep stack traces and internal details out of the model-visible message, but log them with a correlation identifier that the message can mention so that an engineer can find the full detail. Observability for this is covered in Chapter 14.

**Takeaway.** Classify errors as fixable or not, make every message say what happened, what is valid and what to try, and return failures as failures.

## Evaluating tools

The seventh claim is that tool quality is an empirical property, measured with realistic tasks and transcripts, and that intuition about which design will win is unreliable.

### Build a task set that exercises the tools

Create a set of realistic tasks that require several tool calls and that resemble real usage, including ambiguous requests, requests that need two tools, and requests the tools cannot satisfy. Run them and record success, the number of calls, tokens and the distribution of errors. Simple single-call tasks are useful for regression but weak for design, because they rarely reveal overlap or consolidation problems. This is the tool-level instance of the eval design in Chapter 12, and the trajectory-level analysis in Chapter 13 applies directly.

### Read the transcripts

Metrics tell you that something is wrong, and transcripts tell you what. Repeated wrong-tool choices point to overlapping descriptions. Repeated invalid arguments point to a schema or example gap. Long runs of near-identical calls point to a missing consolidation or a response that does not give the model what it needs. The model can help as a reviewer: paste a failed transcript and ask which parts of the tool descriptions confused it. Treat the answer as a hypothesis and confirm by changing the description and rerunning. Models can also draft first versions of descriptions and examples, which a human then edits and tests.

### Change one thing at a time

Agent runs vary, so each configuration needs several runs per task, and changes need to be made singly to be attributable. Hold the model, the prompt and the tasks constant and vary only the tool interface. If a redesign improves success but increases tokens, look at response size first, because over-rich responses are the usual cause. Keep a mapping from each old endpoint to the new tool that covers it, so that nothing is silently dropped.

```mermaid
flowchart LR
    A["Realistic task set"] --> B["Run on tool set A and B"]
    B --> C["Metrics: success, calls, tokens, errors"]
    C --> D["Read failed transcripts"]
    D --> E["Hypothesis about description or schema"]
    E --> F["Change one thing"]
    F --> B
```

**Takeaway.** Measure tool sets on realistic multi-call tasks, read the transcripts of failures, and change one variable at a time.

## Design decisions and trade-offs

| Decision | Options | Choose when | Cost or risk |
| --- | --- | --- | --- |
| Tool granularity | One tool per endpoint, one per task, one generic tool with modes | One per task for common workflows, with thin tools kept for exploration | Merged tools hide decisions and can become ambiguous; thin tools inflate trajectories |
| Read and write separation | Combined tool, separate tools | Separate whenever approval, logging or risk differ | More definitions in context; combined tools force worst-case policy |
| Response richness | Full record, concise by default with detail option, summary plus reference | Concise by default for most tools | Concise modes can omit a needed field and cost an extra call |
| Safety mechanism | Prompt warning, validation, dry run, confirmation token | Validation always; dry run and tokens for consequential writes | Tokens add a turn and state to manage; prompt warnings alone are unreliable |
| Error style | Generic message, specific message, specific with suggestions | Specific with suggestions for fixable errors | Suggestions can leak data or mislead if wrong |
| Tool exposure | All tools, routed subsets, on-demand definitions | Routed subsets when overhead or confusion is measured | Routing can omit a needed tool; machinery adds failure points |
| Identifier style | Opaque hashes, human-readable slugs | Slugs where the model must reason about them | Slugs may collide or leak meaning |

The hardest call is how far to consolidate. Consolidation reduces turns, tokens and decision points, and for common workflows it usually wins. But every merge moves a decision from the model, where it is visible in the trajectory and adjustable by a description, into code, where it is hidden and rigid. When the merged logic is wrong for an unusual case, the model has no way to override it, and the failure is harder to diagnose because the trajectory shows one call that did the wrong thing internally. The defensible approach is to consolidate where transcripts show chains whose intermediates are never inspected, keep thin tools for exploration and edge cases, measure both, and prefer a small number of well-described tools to a clever universal one. When consolidation and ambiguity trade off, choose the version whose behavior a reviewer can predict from the description alone.

## Failure modes

### Failure: the one-to-one API wrapper

**Symptom.** Trajectories run long, with many calls where each output is only the input of the next, and the agent loses the thread or exhausts its budget on questions a human answers in two steps.

**Cause.** Tools were generated from the endpoint list, so the model orchestrates the backend and carries identifiers across turns.

**Fix.** Cluster endpoints by user intent, merge chains whose intermediates are never inspected, and keep a mapping table so nothing is silently dropped.

**Detect it with.** Mean tool calls per task compared with a human expert baseline, and a transcript scan for sequences where each call consumes only the previous call's output.

### Failure: silent truncation

**Symptom.** The agent answers confidently from a partial list, for example reporting that only a few matching records exist when many more do.

**Cause.** The tool cut its output at a limit without telling the model, so the model treated the visible rows as the complete set.

**Fix.** Return total count, a truncated flag and a hint on how to refine or page, and add filters so the model can narrow before reading.

**Detect it with.** Eval cases where the true answer lies beyond the first page, and a check that every list-returning tool includes a count and a truncation marker.

### Failure: overlapping descriptions

**Symptom.** The model hesitates between two tools, picks the wrong one intermittently, or alternates between them within a run.

**Cause.** Two descriptions that sound alike, with no statement of how they differ or which to prefer.

**Fix.** Add a when-not-to-use sentence to each that names the other, merge the tools if they cannot be distinguished, or rename them to reflect the difference.

**Detect it with.** A confusion matrix of expected versus chosen tool across the task set, and transcript review of wrong-tool runs.

### Failure: vague errors and retry loops

**Symptom.** The agent repeats the same failing call several times, then gives up or fabricates a result.

**Cause.** The error said only that input was invalid, giving the model nothing to change, or it used the same wording for fixable and unfixable conditions.

**Fix.** Return messages that name the field, show a valid example and say whether to retry or stop, and cap identical retries in the harness.

**Detect it with.** A count of consecutive identical calls per run and the distribution of error messages by tool.

### Failure: ambiguous mode flags

**Symptom.** Calls succeed but do the wrong thing, such as a delete action running when the model intended a search, or parameters being ignored without notice.

**Cause.** A tool with many parameters and a mode switch, where some combinations are meaningless or never tested and the schema allows them.

**Fix.** Split by behavior and risk, make mutually exclusive parameters impossible to combine through the schema, and reject unused parameters explicitly.

**Detect it with.** Fuzzed or sampled argument combinations in tests, and a review of the argument distribution seen in production traces.

### Failure: unsafe write defaults

**Symptom.** A write happens on a vague request, or runs twice after a timeout, creating duplicates or unintended changes.

**Cause.** The default behavior of the tool is to commit, no preview exists, and the call is not idempotent.

**Fix.** Default to dry run for consequential actions, use confirmation tokens, accept idempotency keys and scope write permissions narrowly.

**Detect it with.** Replay tests that call each write tool twice with the same arguments and an audit of tools whose default path mutates state.

### Failure: tool definition bloat

**Symptom.** Costs rise, latency grows and tool selection degrades as integrations are added, even though tasks have not changed.

**Cause.** Every definition is re-sent on every turn, and large sets add candidates for confusion.

**Fix.** Trim descriptions to what is needed, route subsets by phase or intent, and remove tools that transcripts show are never used.

**Detect it with.** A token breakdown by prompt component, per-tool usage frequency and selection accuracy as the set grows.

## Pre-flight checklist

- [ ] Does each tool correspond to a user-visible task or intent rather than to a backend endpoint, and is there a mapping from every old endpoint to a tool that covers it?
- [ ] Does each description state what the tool does, when to use it, when not to use it and what it returns?
- [ ] For every pair of similar tools, does each description name the other and state the difference?
- [ ] Are finite value sets expressed as enums, and do non-obvious formats carry a short, schema-consistent example?
- [ ] Are read-only and destructive operations in separate tools, with approval and logging policy attached to each?
- [ ] Do consequential write tools default to a dry run or a confirmation token, and are they safe to call twice with the same arguments?
- [ ] Does every list-returning tool filter on the server, paginate by default, and return a total count with an explicit truncation marker?
- [ ] Is there a concise default response and a way to request detail, and are identifiers returned under the key the next tool expects?
- [ ] Does every error message say what happened, what is valid and what to try, and does it distinguish fixable from unfixable conditions?
- [ ] Has the tool set been run against a realistic multi-call task set with success, calls, tokens and error counts recorded, and have failed transcripts been read?
- [ ] Are descriptions free of instructions that go beyond the tool's purpose, so that nothing in them can be read as a directive to take unrelated actions?

## Worked example

A support team has an internal billing service with twenty endpoints, and an agent that answers account questions and issues small refunds. The first version exposes all twenty as tools, generated from the service specification. Tasks such as "why was this customer charged twice last month and can you refund the duplicate" take eleven to fifteen calls in sample runs (illustrative numbers): look up the customer, list invoices, fetch each invoice, list payments, fetch payments, compare, then refund. The agent sometimes confuses the invoice identifier with the payment identifier, and on one run it lists every invoice for a long-standing customer and pastes all of them into context. Success on a twenty-task set is mediocre, and cost per task is high.

The team clusters the endpoints by the intents they see in support tickets and arrives at five tools: `find_customer`, `get_account_summary`, `list_charges`, `preview_refund` and `confirm_refund`. `get_account_summary` returns a concise view with plan, balance and the last six charges. `list_charges` takes a customer, a date range and a status enum, returns twenty rows by default with a total count and a truncation hint, and identifies each charge with a `charge_id` that is also the key `preview_refund` expects. Refund is split into a preview that returns the amount, the card ending and a five minute token, and a confirm that requires the token. Descriptions say when not to use each tool, and the refund tools name each other. A mapping table assigns each of the twenty old endpoints to one of the five tools, and three rarely used administrative endpoints are deliberately left out and documented as out of scope.

They run both tool sets behind the same harness with the same model, prompt and twenty tasks, five runs each. Success rises, mean calls fall to roughly the number a human would make, and token use falls because responses are smaller. But the transcripts show two surprises. One task about disputed charges now fails more often: the concise summary hides dispute status, and the agent, trusting the summary, answers without checking. The team adds a `has_open_dispute` field to the summary and a sentence to the description of `list_charges` about disputes. A second surprise is that the refund preview was being confirmed immediately on ambiguous requests, because the model treated the token as an obstacle rather than a decision point. The team changes the preview text to state the exact amount and recipient and adds an approval step for refunds above a small threshold, which Chapter 17 treats in detail.

Two annotated transcripts go into the review: one where consolidation clearly helped, and one where it did nothing because the task needed a field that the consolidated response had trimmed. The second is kept in the regression set. A later change to the underlying billing service renames a field, and the failure shows up in the task set the same day because the harness checks the schema of every tool result. The lessons the team records are that the redesign was driven by transcripts rather than taste, that response contents mattered as much as tool boundaries, and that every tool change is rerun against the same task set.

## The human mirror

The nearest human counterparts are cognitive load and the way procedural skills depend on the environment's affordances. A person working with a cluttered interface spends limited working memory on figuring out the tool instead of the task, which maps to tool definitions and responses that burden the context with noise. Research on cognitive load separates load intrinsic to the task from load added by poor presentation, and tool design is largely the removal of the second kind. The shared pairs in this book's learning scaffold relate the agent's skills and tools to procedural memory, where practiced routines run without conscious effort once the right cue appears. The designer should take two things from this: remove avoidable burden from the interface so the model's limited attention is spent on the problem, and package well-understood sequences as single operations the way people compile practiced steps into one action.

**Where the analogy stops.** A person improves with practice and carries a skill from one project to the next, whereas a model with fixed weights does not learn from using your tool, so every improvement must come from the definition, the response or the harness, and every run starts with only what is written down.

## What is settled and what is not

Settled:

- The tool definition and tool outputs are central determinants of agent behavior, and improving them is usually cheaper and more durable than prompt tuning.
- Consolidating call chains the model never inspects into task-shaped tools reduces turns and tokens.
- Descriptions should say when to use and when not to use a tool, and similar tools should say how they differ.
- Constrained types and enums reduce argument errors, and examples help with non-obvious formats.
- Silent truncation causes confident wrong answers, and responses should state totals and how to get more.
- Error messages should say what happened, what is valid and what to do next, and write tools should be safe to retry.
- Tool sets should be evaluated on realistic multi-step tasks with transcript review.

Contested or evolving:

- The best granularity for a given domain, and whether many small tools with routing beat fewer rich tools.
- Whether prefix or suffix namespacing affects selection and how much, which varies by model and task.
- The right format for tool outputs, including structured data versus prose, and how much formatting the model benefits from.
- How much of tool selection should be handled by the model versus a router or retrieval step over tool definitions.
- Whether models can reliably write and improve their own tool descriptions and how much human editing is still needed.

Version-sensitive:

- How many tools a given model can choose among reliably, and how selection quality changes as the set grows, depends on the model and must be measured.
- Provider features for on-demand tool loading, programmatic tool calling, parallel calls and tool result clearing change over time; check current documentation.
- How strictly a model follows a schema, and whether the provider offers schema-constrained decoding for arguments, differs by provider and model.
- The effect of examples inside descriptions on argument accuracy can differ across model generations.
- Limits on definition size and the handling of error flags in results depend on the SDK or protocol revision in use.

## Key terms

- **agent-computer interface**: the set of tool definitions, parameter schemas and responses through which a model acts on systems, designed with the same care as a human interface.
- **tool schema**: the machine-readable description of a tool's name, parameters, types and constraints that the model reads and the harness validates against.
- **consolidation**: merging chains of endpoint-level operations into one task-shaped tool whose internal orchestration is done by code.
- **poka-yoke**: designing an interface so that a predictable mistake cannot be made, instead of warning against it.
- **dry run**: a mode in which a tool reports what it would change without changing it, ideally the default for consequential actions.
- **confirmation token**: a short-lived value returned by a preview call and required by the commit call, binding the action to the plan that was shown.
- **pagination**: returning results in bounded pages with a cursor so the model can request more only when needed.
- **truncation marker**: an explicit statement in a tool response of how much was omitted and how to retrieve the rest.
- **response format**: a parameter that lets the model choose between a concise and a detailed response.
- **namespacing**: giving related tools a shared prefix so tools from different systems are easier to distinguish.
- **idempotency key**: a caller-supplied value that makes repeated identical requests produce one effect and the same result.

## Echo questions

1. **Why is a tool description often a better first fix than a prompt change?** The description travels with the tool, sits next to the decision it influences, and can be tested in isolation, whereas prompt guidance competes for attention and drifts out of sync.
2. **When should two tools be merged and when should they be split?** Merge chains whose intermediate output is only ever the input of the next call, and split behaviors that differ in risk, required inputs or success criteria, such as reads and destructive writes.
3. **What makes a truncated response safe?** It states how many items were returned, the total available and how to refine or page, so the model never mistakes a partial list for a complete one.
4. **What should an error message contain?** What happened, what input is valid, and what to try next, along with a clear signal on whether retrying can help.
