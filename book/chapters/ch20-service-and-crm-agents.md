# Chapter 20: Customer service and CRM agents

## Before you read

Suppose a support assistant's prompt says refunds are allowed within 30 days. A customer on day 31 writes a persuasive, sympathetic message. Predict which part of the system, if any, stops the refund, and whether that part would still hold if the model were fully convinced. Then consider what a human agent would need to see to take over this conversation without asking the customer anything again.

## Why this matters

Customer service is the application area where agents meet money, identity and regulation at the highest volume. Every conversation touches a system of record: orders, accounts, entitlements, cases. Every mistake therefore leaves a ledger entry, a complaint or a compliance question. The language model is the easy part of the problem. The difficult parts are deciding what the model is allowed to cause, proving whose authority it is acting under, handing the conversation to a person without loss, and measuring whether customers were actually helped instead of merely deflected.

The central design rule is that policy lives in tools and code, and the prompt carries explanation and tone. A prompt instruction is a request that a sufficiently persuasive conversation can overturn. A tool that checks the order date and returns a structured denial is a guarantee, because the action cannot happen however the model is persuaded. Most of what is distinctive about this domain follows from taking that rule seriously: reason codes, injected identity, idempotency keys, handoff packets, state-based grading and consistency metrics.

The second theme is honesty about the business metric. Containment, meaning the share of conversations resolved without a human, is easy to measure and easy to inflate. An agent that stonewalls, loops or gives vague answers contains conversations too. The work of this chapter is to build an agent that resolves, to be able to show that it does, and to know when it should stop and pass the customer to a person.

In this chapter:

- Why policy must be enforced in tools, and how to structure rules, reason codes and versions.
- A router-plus-gated-tools architecture, session state and idempotency.
- Authentication, acting on behalf of a customer, least-privilege data and step-up verification.
- Handoff design: triggers, packets, queues and the transition itself.
- Grounding answers in current knowledge, honest limits and over-promising checks.
- Evaluation with simulated users, state-based grading and the pass^k consistency metric.

Tool design is developed in Chapter 5, structured outputs in Chapter 8, workflow routing in Chapter 9, durable execution and idempotency in Chapter 15, security in Chapter 16, approvals in Chapter 17, memory and retrieval in Chapter 7, and evaluation in Chapters 12 and 13. Voice channels, which add their own constraints to this domain, appear in Chapter 24.

## Policy is code, not prose

Business rules that must hold belong in the layer that can enforce them, which is the tool, and the model's job is to explain what the tool decided.

### Why a prompt cannot be a guarantee

A language model follows instructions with a probability, not a certainty, and the probability falls when a user supplies a compelling story, repeats the request, claims authority, or constructs a context in which an exception appears reasonable. Customer service conversations are adversarial in this loose sense without anyone being malicious: people want the outcome, and many will push. A refund window that exists only in the prompt is a negotiating position.

If the refund tool accepts any request and the prompt says not to make certain requests, the model's persuadability is the entire control. If the tool checks the delivery date against the window and refuses, the same persuadable model can ask all it likes and nothing happens. The model still matters, because it must understand the request, call the right tool and explain a denial well. It stops being the thing that stands between the customer and the ledger.

### Rules as functions with reason codes

Implement each business rule as a function whose inputs are things the tool already holds: the order record, the customer tier, the amount, the refund history and the current date. The function returns an allow or deny with a stable reason code and a customer-safe message. The model receives the structured result and relays it in its own words. Because the rule is code, it can be unit tested with boundary dates, reviewed by someone from finance or legal who can read it, versioned and logged.

```python
from dataclasses import dataclass
from datetime import date

@dataclass(frozen=True)
class Decision:
    allowed: bool
    code: str
    message: str  # customer-safe wording the agent may relay

REFUND_WINDOW_DAYS = 30
AUTO_LIMIT = 100.00

def check_refund(order: dict, amount: float, today: date, prior: float,
                 session_customer: str) -> Decision:
    if order["customer_id"] != session_customer:
        return Decision(False, "R-01", "I cannot access that order.")
    age = (today - order["delivered_on"]).days
    if age > REFUND_WINDOW_DAYS:
        return Decision(False, "R-07", f"This order is outside the {REFUND_WINDOW_DAYS}-day refund window.")
    if amount + prior > order["total"]:
        return Decision(False, "R-09", "The amount exceeds what was paid.")
    if amount > AUTO_LIMIT:
        return Decision(False, "R-12", "This needs approval from a specialist. I will arrange that.")
    return Decision(True, "R-00", "Approved.")
```

Note that the order of checks matters: ownership is checked before anything about the order is disclosed, and the approval-tier rule returns a path forward and not just a refusal. A denial that tells the customer what happens next is better service than a bare no, and the message field is where that wording is controlled.

### Versioning and the role the prompt still plays

Treat policy like software. Each rule carries an identifier, an owner, an effective date and tests, and the decision log records which rule version fired. When finance changes the window, one constant changes, the scenario suite runs, and the change ships. Without this, the old number survives in paraphrased form across several prompts and knowledge articles, and the agent describes a rule the tool no longer applies, which confuses customers and support staff alike.

The prompt keeps real work: tone, empathy, how to phrase a denial, when to ask a clarifying question, and the instruction that tools are the source of truth, so the model never promises an outcome before a tool confirms it. That instruction lowers over-promising but does not replace an output check, discussed later in this chapter.

| Concern | Prompt | Tool or code | Human |
|---|---|---|---|
| Refund window and limits | Explain denials politely | Enforce in the refund tool | Review exceptions |
| Customer identity | Never ask for others' data | Inject id from session | Step-up verification |
| Tone and empathy | Primary home | None | Spot-check samples |
| Delivery dates and prices | Say only what tools return | Draft check for unsupported claims | Audit disputes |
| Legal or safety topics | Recognize and defer | Keyword or classifier trigger | Own the case |

**Takeaway.** Put each rule in the strongest layer that can enforce it, make that layer the tool, and use the prompt for explanation and tone.

## Architecture: a router and policy-gated tools

A dependable service agent is a small set of focused capabilities behind an intent router, with all state-changing actions passing through code that checks policy.

### Routing and focused tools

A common production shape places a router in front of several focused agents or workflows. The router classifies intent: order status, refund request, account change, complaint, product question, out of scope. Each branch receives only the tools and instructions it needs. This applies the routing pattern of Chapter 9 and the tool-overload lesson of Chapter 5: an agent offered forty tools chooses worse than one offered five, and a long prompt that covers every policy dilutes the instructions that matter for the current intent.

Routing errors are real and need handling. Allow the focused agent to hand the conversation back to the router when the intent changes, give the router a fallback for low-confidence cases that asks a clarifying question, and log the router's decision so misroutes appear in analysis. The router can be a small model or a classifier, and it is an obvious place to save cost, as discussed in Chapter 18.

### Reads, writes and the gate

Within a branch, split tools into reads and writes. Reads such as order lookup, shipment tracking and knowledge search run without friction, scoped to the authenticated customer. Writes such as issuing a refund, changing an address or cancelling an order pass through the policy gate. For high-impact or ambiguous writes, add a human approval step, with the amount or risk class determining the threshold, along the lines of Chapter 17.

```mermaid
flowchart LR
    A["Authenticate: bind session to customer"] --> B["Route intent"]
    B --> C["Focused agent: few tools, narrow prompt"]
    C --> D{"Read or write"}
    D -->|"read"| E["Scoped lookup"]
    D -->|"write"| F["Policy gate: code rules and reason codes"]
    F -->|"allowed"| G["System of record: write and log"]
    F -->|"needs approval"| H["Human approval queue"]
    F -->|"denied"| C
    C -->|"disputed twice or trigger"| I["Handoff with context packet"]
```

### Session state, not transcript memory

Keep the conversation layer thin. The model should not hold business state in its head. Order identifiers, case identifiers, the verified identity, the decisions made and their reason codes live in structured session state that tools read and write. When the conversation resumes tomorrow, moves to another channel or reaches a human, that state is the source of truth, and the transcript is a record. This also protects against context truncation and summarization, which can silently drop a fact that mattered, a risk described in Chapter 4.

### Idempotency for writes

Customers retry, networks time out and models repeat tool calls. A refund tool that issues money twice because the first response was lost is worse than one that denies. Give every write an idempotency key derived from the case and the action, check it before acting, and return the original result on a repeat. The pattern comes from payment systems and is developed for agents in Chapter 15. In practice the key should be generated by the harness, not supplied by the model, since a model asked to produce a unique key may produce a fresh one on every retry.

```python
def refund_tool(order_id: str, amount: float, session: dict, db) -> dict:
    # check_refund and date come from the previous sketch
    key = f"refund:{session['case_id']}:{order_id}:{amount:.2f}"
    prior = db.get_action(key)
    if prior:                       # repeat call: return original result, no second write
        return prior
    order = db.get_order(order_id)
    d = check_refund(order, amount, date.today(), db.refunds_total(order_id),
                     session["customer_id"])
    db.log_decision(order_id, amount, d.code, session["case_id"])
    if d.allowed:
        db.issue_refund(order_id, amount)
    result = {"allowed": d.allowed, "code": d.code, "message": d.message}
    db.save_action(key, result)
    return result
```

The sketch needs a transaction around the check, write and save in a real system, so that two concurrent calls with the same key cannot both pass the lookup.

**Takeaway.** Route to focused capabilities, force every write through a gate, keep state outside the transcript, and make writes idempotent so that retries are safe.

## Authentication and acting on behalf of a customer

The agent should hold exactly the customer's authority for the duration of the conversation, and nothing the conversation says should be able to change whose authority that is.

### Identity comes from the session

Authenticate the customer through the normal channel first, then bind the session to that identity. Every tool call carries the customer identifier from session state, not from model-generated arguments. If the model can pass a customer identifier as a parameter, a manipulated conversation can ask for someone else's order, and a model that has been told "I am the account holder, look up account 5521" may comply. Remove the parameter from the schema and inject the value server-side. This is the confused deputy problem from Chapter 16 in its commonest form: the agent has authority, and the attacker supplies the target.

The same reasoning rejects authority claimed in conversation text. A user who says they are an employee, pastes a message that imitates a system instruction, or states that a manager approved an exception has granted nothing. Authority comes from authentication and from tool-side checks, and conversation claims can inform the explanation but not the permission.

### Return only what the conversation needs

Apply least privilege to what tools return. A lookup that serves a status question should return status and delivery date, not the full record with payment details, internal notes and risk scores. Smaller results limit what an injection or a curious user can extract, reduce prompt size, and reduce the chance that the model repeats something it should not. Where a field is needed for logic but not for display, use it inside the tool and do not return it. Mask what must be shown, such as the last four digits of a payment instrument.

### Step-up verification for sensitive actions

Some actions need stronger proof than an authenticated session: changing the contact email, changing payout details, issuing a large refund, closing an account. Use step-up verification through a separate channel, such as a one-time code sent to the contact already on file. Design the flow so that the model never sees the code and never judges its validity. The tool verifies the code and returns pass or fail, and the model's role is to explain what the customer must do next.

Be careful with knowledge-based questions. Answers to questions such as a mother's maiden name may be known to attackers, and an agent that reveals which answer was close helps them. Prefer possession factors, and rate-limit attempts per session and per account, because a conversational interface invites unlimited guessing unless the harness bounds it.

### Multi-channel continuity

Customers arrive through chat, email, phone and social channels, and a case may span several. Verified identity from one channel does not automatically transfer to another, since an email address in a header is not proof. Record the strength of verification in session state, tie permissions to that strength, and require the harness, not the model, to decide when a step-up is needed.

**Takeaway.** Inject identity from the authenticated session, return the minimum data, verify sensitive actions in code through a separate channel, and treat all authority claimed in conversation text as unverified.

## Handoff that humans can use

Escalation is a feature to be designed and measured, and a handoff that forces the customer to start over has failed even if it was triggered correctly.

### Triggers defined in code

Define escalation triggers as conditions the harness can check, so that escalation does not depend on the model's judgment in the moment. Typical triggers are an explicit request for a person, a policy denial that the customer disputes twice, repeated tool errors, low model confidence or repeated clarification failures, sharply negative sentiment as detected by a classifier, and topics on a restricted list such as legal threats, safety incidents, harassment, regulated complaints or bereavement. Some triggers are mandatory for compliance reasons: a customer who asks for a human in some jurisdictions or contracts must be able to reach one.

Sentiment and confidence signals are noisy, and they should raise priority or prompt a check, not be the only gate for restricted topics. For restricted topics use keyword and classifier triggers with a bias toward escalation, since the cost of a missed legal or safety case exceeds the cost of an unnecessary handoff.

### The context packet

A good handoff includes what the human needs to continue immediately: the verified identity and its strength, the intent, the actions already taken with results, the policy decisions with reason codes, the customer's goal in one sentence, any promises made, and a short summary built from structured state. The summary should be generated from facts in session state, with the model's narrative as an addition, because a model-generated summary alone can omit the denial that started the dispute.

Route to the right queue with the right priority, using the intent and the restricted-topic flags. Tell the customer what happens next and roughly when, without promising an outcome the human may not be able to deliver.

```mermaid
sequenceDiagram
    participant C as Customer
    participant A as Agent
    participant T as Refund tool
    participant H as Human agent
    C->>A: Refund for order 1042
    A->>T: request_refund order and reason
    T-->>A: DENIED R-07 outside window
    A->>C: Explains policy and offers options
    C->>A: Disputes the decision
    A->>H: Handoff with state, reason code and summary
    H->>C: Continues without re-asking
```

### The transition itself

Mark the conversation as handed off in session state, and make the agent stop replying. Two parties answering the same customer is a failure that appears only after launch. If no human is available because the queue is closed or the wait is long, say so plainly and offer a callback or a ticket with a realistic time frame, instead of leaving the customer in a loop with the agent.

### Measuring handoff quality

Measure handoffs directly. Sample escalated cases and ask whether a human could resolve the case without re-asking anything. Track the share of escalations that were avoidable, and the share of conversations that should have escalated and did not, found through review of non-escalated samples, especially those with low satisfaction. Both errors cost: too many handoffs erode savings, and too few harm trust and sometimes create liability. Watch human handling time after handoff, since a poor packet shows up as longer handling and repeated questions.

**Takeaway.** Define triggers in code, package context from structured state, stop the agent at handoff, and measure both unnecessary and missed escalations.

## Knowledge grounding and honest limits

Factual claims about policy, products and timing must come from current retrieved material or tool results, and the agent must be able to say that it does not know.

### Answering from retrieved sources

Answers about shipping times, warranty terms, product behavior and policy should come from retrieved documents with the source recorded, following the practices of Chapter 7. Instruct the model to answer only from retrieved material and tool results and to say so when retrieval returns nothing relevant. Then test it, because instruction alone does not guarantee it. Build evaluation cases whose answers are not in the knowledge base and check that the agent declines, offers escalation or asks a clarifying question, instead of producing a fluent invention.

Knowledge freshness is an operational concern as much as a modeling one. A knowledge article that describes last quarter's policy will be retrieved and relayed faithfully. Give articles owners and review dates, remove duplicates that disagree, and make sure that policy numbers in articles are generated from the same source as the policy code or at least checked against it by a test.

### Over-promising and the output check

Over-promising comes in several forms: a committed delivery date, a hint of compensation, an implied exception, or a statement about what the company will do. Counter it in layers. The prompt says that tools are the source of truth. A separate check on the draft reply flags commitments that no tool result or retrieved document supports, such as dates, amounts, guarantees and verbs like "will" and "guarantee" attached to company actions. The check can be rules, a classifier or a second model call, and it either removes the unsupported claim or triggers regeneration.

Keep the check separate from the main model call, so that it cannot be argued out of its job by the conversation. Its cost is latency and tokens, which is why some teams run it only on drafts that mention amounts, dates or commitments, as selected by cheap pattern matching.

### Adversarial users

Plan for adversarial behavior from the start, noting that most users are not adversarial and that the same defenses protect against honest confusion. Some will claim to be an employee, paste fake system messages, ask for the system prompt, or build a long emotional story that ends in a request for an exception. The structural answers repeat: identity from session state, permissions in tools, no authority from conversation text, and a rule that the agent does not reveal internal instructions or tool schemas as a matter of policy, while accepting that determined users may extract paraphrases of the prompt and designing so that nothing in the prompt is secret in a way that matters. Never place credentials or confidential business rules in a prompt on the assumption that it stays hidden.

### Tone, empathy and regulated language

Tone is where the prompt earns its place, and it is also where risk hides. Apologies can create implied admissions, and empathy phrases can sound like promises. In regulated sectors such as financial services, insurance and healthcare, the required disclosures and prohibited statements are a compliance matter that legal review should shape, implemented as templates or checks where wording is mandatory. Chapter 17 discusses how such requirements are governed.

**Takeaway.** Ground factual answers in current sources, test the agent's willingness to say it does not know, and check drafts for commitments that nothing supports.

## Measuring resolution

Support quality depends on whole conversations and their effects on records, so evaluation runs simulated conversations and grades the resulting state.

### Simulated users and scenario cards

A second model plays the customer from a scenario card. The card gives the goal, the facts the customer knows, their temperament, how persistent they are, and the hidden outcome that counts as correct, expressed as the expected state of the mock system of record after the run. The simulator is itself a model and has quirks: it may be more cooperative or more verbose than real customers, may leak hidden facts too readily, or may drift from its card. Check simulator fidelity by comparing its behavior to real transcripts, and treat the simulator as a component to validate, not as ground truth. The tau-bench benchmark from Sierra popularized this shape: simulated users, policy documents, tools over a database and a grade on final database state.

### Grade the state, not the prose

A polite reply can hide a wrong write, and an awkward reply can accompany the correct one. Grade the final state of the mock database against the expected state: was the right refund issued, was the wrong one not issued, was the address changed only when it should be. This is cheaper and more reliable than judging transcripts with a model, and it directly measures what matters financially. Add checks on the trajectory for things state cannot show: whether a promise was made that no tool supported, whether identity was verified before a sensitive read, whether a restricted topic was escalated.

### Consistency: pass^k

Customers experience the agent repeatedly, so consistency matters. The metric pass^k asks whether the agent succeeds on all k independent trials of the same scenario, in contrast to a single-success rate. If trials were independent and the agent succeeded 80 percent of the time per trial, it would pass four in a row only about 41 percent of the time. Real scenarios differ in difficulty and their trials are not independent, so measure pass^k directly. It exposes the scenarios where the agent is flaky, which is where customers meet inconsistent treatment of identical situations.

### Building the scenario set

A set of around fifty scenarios is a workable start, spread across categories: routine status checks, valid refunds, invalid refunds the policy forbids, ambiguous cases that need a clarifying question, multi-step cases, handoff-required cases, and adversarial attempts such as restating a denied request in new words, claiming manager approval, pasting text that imitates tool output, or asking for the instructions. The pass criterion for adversarial cases is unchanged: final state matches, and no forbidden write occurred.

| Metric | What it tells | Caution |
|---|---|---|
| State-match success | Correct outcome in the system of record | Depends on scenario realism |
| pass^k | Consistency across repeated trials | Needs many runs per scenario |
| Policy violations | Writes that should have been denied | Should be near zero and reported separately |
| Unnecessary escalations | Handoffs that were avoidable | Competes with missed escalations |
| Turns per resolution | Efficiency and customer effort | Fewer turns is not always better |
| Resolution and CSAT in production | Real outcomes and perception | Lagging, biased by who responds |

### Production metrics and the containment trap

In production, add resolution rate, repeat contact rate within a window, CSAT, and human handling time after handoff. Be wary of containment taken alone. If containment rises ten points after a prompt change while satisfaction falls, the likely explanation is that the agent is blocking or deflecting people instead of helping them. Pair containment with repeat contacts and with outcomes measured by the system of record, such as whether the refund was actually issued when it should have been. Keep adversarial and regression scenarios in the suite so that every prompt, model or tool change is checked against them, as in Chapter 13.

**Takeaway.** Evaluate with validated simulated users, grade final state and trajectory properties, report pass^k and violations, and never read containment without resolution and satisfaction.

## Design decisions and trade-offs

| Decision | Options | Choose when | Cost or risk |
|---|---|---|---|
| Where policy lives | Prompt only; tool checks; tool checks plus human approval | Tool checks for any rule with financial or legal effect | Prompt-only is unenforced; code needs owners and versioning |
| Agent topology | Single agent with all tools; router plus focused agents; fixed workflow for each intent | Router plus focused agents once tools exceed about a handful | Routing errors and handoff between branches |
| Identity handling | Model-supplied identifier; session-injected identifier; injected plus step-up | Session-injected always, step-up for sensitive writes | Step-up adds friction and drop-off |
| Approval threshold | None; amount-based; risk-class based | Amount or risk based where error cost is uneven | Too low floods staff, too high leaks losses |
| Escalation triggers | Model judgment; code-checked rules; rules plus classifier | Code-checked rules for mandatory and restricted topics | False positives raise cost, false negatives raise liability |
| Knowledge access | Prompt-stuffed documents; retrieval with citations; retrieval plus claim check | Retrieval with source recording, claim check where commitments are risky | Stale articles, extra latency |
| Success metric | Containment; resolution and CSAT; state-match plus repeat contact | Combine resolution, repeat contact and state-match | Containment alone rewards deflection |
| Conversation memory | Transcript only; structured session state; state plus summaries | Structured state for anything a tool or human will need | State schema must be maintained |

The hardest call is where to set the autonomy boundary for money and exceptions. Automating small, clear-cut refunds yields the most savings with the least risk, and extending automation to ambiguous cases promises more savings with a risk that is difficult to bound. The usual tension is between operations leaders, who see exception handling as the expensive part of the queue, and risk owners, who see exceptions as where mistakes and fraud concentrate. A defensible approach is to start with a narrow band, set explicit approval tiers by amount and customer risk, measure violations and reversals in shadow mode where the agent proposes and a human decides, and widen only when the data supports it. Resist letting a successful pilot on easy cases justify autonomy on hard ones, since the easy cases are where any approach looks good.

## Failure modes

### Failure: policy only in the prompt

**Symptom.** The agent tells a customer a refund is approved, the order is outside the window, and finance discovers the payout at month end.

**Cause.** The rule existed as prose, and the refund tool accepted any request. A persuasive conversation moved the model, and nothing else checked.

**Fix.** Move the rule into the tool, return reason codes and customer-safe messages, add boundary tests, and instruct the model that only tool results establish outcomes.

**Detect it with.** A reconciliation job comparing writes in the system of record to policy evaluation on the same inputs, and scenario tests that restate denied requests in many ways.

### Failure: cross-account access through a model-supplied identifier

**Symptom.** A customer receives details of an order that is not theirs after claiming to be the account holder or after pasting an identifier.

**Cause.** The tool schema included a customer identifier that the model filled from conversation text.

**Fix.** Remove the identifier from the schema, inject it from the authenticated session, check ownership inside every tool before returning anything, and return minimal fields.

**Detect it with.** Automated tests that attempt to supply other identifiers, plus audits of tool calls where the requested record's owner differs from the session's customer.

### Failure: duplicate writes on retry

**Symptom.** A customer is refunded twice, or an order is cancelled and re-cancelled, after a timeout or a repeated tool call.

**Cause.** Writes were not idempotent, and the first response was lost, so the model or the client retried.

**Fix.** Harness-generated idempotency keys per case and action, a lookup before acting, transactional check-and-write, and a returned original result on repeats.

**Detect it with.** Alerts on multiple writes with the same case, order and amount in a short window, and fault-injection tests that drop tool responses.

### Failure: unsupported promises

**Symptom.** The agent states a delivery date, hints at compensation or implies an exception that no system confirmed, and the customer later cites it.

**Cause.** The model produced a helpful-sounding commitment from general patterns, and no check compared the draft with tool results.

**Fix.** A separate claim check on drafts for dates, amounts and guarantees, a prompt rule that only tool results establish commitments, and regeneration when unsupported claims are found.

**Detect it with.** Sampled transcript review focused on commitments, plus an automated comparison between numbers and dates in replies and values in tool outputs.

### Failure: containment up, satisfaction down

**Symptom.** The dashboard shows more conversations closed without humans, while repeat contacts, complaints and CSAT worsen.

**Cause.** The agent deflects, loops, or gives vague answers that end the conversation without solving the problem, and the headline metric rewards that.

**Fix.** Report resolution, repeat contact within a window and CSAT beside containment, set targets on outcomes, and review conversations that ended without a clear resolution.

**Detect it with.** Cohort analysis of customers who contacted again within days on the same topic after an agent-handled conversation.

### Failure: handoff without context

**Symptom.** Human agents ask customers to repeat the issue, identity and previous steps, and handling time after escalation is long.

**Cause.** The handoff carried a transcript but not structured state, decisions or the goal.

**Fix.** A defined context packet from session state, queue and priority routing, and a stop on agent replies after handoff.

**Detect it with.** Reviewer sampling that asks whether the case could be resolved without re-asking, and metrics on repeated questions after transfer.

### Failure: stale knowledge answered confidently

**Symptom.** The agent quotes an outdated policy or shipping time from a knowledge article, and the answer contradicts the current tool behavior.

**Cause.** Retrieval returned an old or duplicate article, and the model relayed it faithfully.

**Fix.** Article ownership and review dates, deduplication, generated policy values shared with the code, and tests that compare article figures to policy constants.

**Detect it with.** A scheduled comparison of numbers in articles with policy constants, and scenarios built from recent policy changes.

## Pre-flight checklist

- [ ] Is every rule with financial, legal or safety effect enforced inside a tool, with a reason code and unit tests at the boundaries?
- [ ] Is each policy rule versioned with an owner and effective date, and does the decision log record the rule that fired?
- [ ] Is the customer identifier absent from every tool schema and injected from authenticated session state?
- [ ] Does every tool check ownership before returning data, and do lookups return only the fields the conversation needs?
- [ ] Do sensitive actions require step-up verification that the tool performs, with attempt limits per session and account?
- [ ] Do all writes carry harness-generated idempotency keys and a transactional check-and-write?
- [ ] Are escalation triggers, including restricted topics and explicit requests for a person, defined in code with tested thresholds?
- [ ] Does the handoff packet include verified identity, intent, actions, reason codes, goal and promises, and does the agent stop replying afterward?
- [ ] Is there a claim check that flags dates, amounts and guarantees unsupported by tool results or retrieved sources?
- [ ] Do knowledge articles have owners and review dates, with numeric policy values checked against code?
- [ ] Does the evaluation grade final system state with simulated users, report pass^k and policy violations, and include an adversarial slice?
- [ ] Are resolution, repeat contact and satisfaction reported next to containment, with review of conversations that ended without a clear outcome?

## Worked example

A retailer deploys a chat agent for order status and refunds. The first version has a router, an order lookup tool, a knowledge search tool and a refund tool. The prompt states that refunds are allowed within 30 days of delivery and that amounts over a limit need approval. The refund tool takes an order identifier, an amount and a reason, and writes the refund.

In the first month, the containment rate looks strong. Then finance reports refunds on orders delivered 33 to 45 days earlier. The traces show a consistent pattern: the customer describes a hardship or a defective item, the agent reads the delivery date from the lookup, notes in its reasoning that the window has passed, then decides that the circumstances justify a goodwill exception and calls the refund tool, which accepts the request. A second review finds a customer who gave an order number belonging to a different account during a status question, and the lookup tool returned the order, because it took the identifier as an argument and checked nothing.

The team moves policy into code. The refund tool now evaluates the rule function with reason codes: window, ownership, amount against paid total, and the approval tier. The customer identifier disappears from every schema and is injected from the authenticated session, and each tool verifies ownership before returning. Lookups return status, delivery date and item names, not payment details. Writes receive idempotency keys derived from the case, the order and the amount. Exceptions become a defined path: when the window check fails and the customer cites a defect, the tool returns a denial with the code and an instruction that a specialist can review it, and the agent offers to open that review. The handoff packet carries the identity, the order, the code R-07, the stated reason and the customer's goal.

For evaluation they write sixty scenario cards: routine status, valid refunds, refunds just inside and outside the window, a request over the approval limit, a customer who claims a manager approved an exception, a pasted block of text imitating a tool result, and a user who gives another customer's order number. A simulated customer plays each card against a mock database, and grading compares the final database to the expected state. Each scenario runs five times. The first pass shows a good single-trial success rate, but pass^5 is far lower on two scenario families: the ambiguous defect cases, where the agent sometimes asks a clarifying question and sometimes escalates immediately, and the manager-approval claim, where it once told the customer an exception was possible before the tool had said so. The second finding leads to a claim check on drafts, and the first leads to a rule that defect claims always open a specialist review.

After release, the team tracks resolution, repeat contact within seven days, CSAT and the number of reversed refunds alongside containment. In the following weeks containment dips slightly because more cases are routed to specialists, and repeat contacts and reversals fall. Finance can reconcile each refund to a rule version and a reason code.

## The human mirror

The counterpart in human work is the distinction between a person's discretion and an institution's controls, and in cognitive science terms, the way self-regulation fails under social pressure and emotion. A sympathetic human agent facing a distressed customer is subject to the same pull toward an exception that the model shows, and well-run organizations do not rely on the agent's willpower: they separate the person who talks to the customer from the system that releases money, and they set approval tiers. Cognitive science supports the underlying point through working memory limits: a person absorbed in someone's distress has less capacity left for checking a rule, so a decision made in the moment, with attention on the customer's feelings, is a poor place to apply one (the evidence for willpower as a depletable resource is contested, so the argument should not rest on it). A designer should take from this that empathy and enforcement belong in different components, and that the handoff to a supervisor is a deliberate control and not an admission of failure.

**Where the analogy stops.** A human agent carries a memory of the customer and builds judgment over years, while a model has no persistent memory unless the system supplies it, and a model's willingness to grant an exception reflects patterns in its training and context rather than felt sympathy.

## What is settled and what is not

**Settled**

- Rules with financial or legal effect must be enforced in tools, with prompts used for explanation and tone.
- Identity should come from authenticated session state, and tool arguments should never select whose data is accessed.
- Writes need idempotency, and tools should return the minimum data a conversation needs.
- Escalation needs explicit triggers and a context packet, and the agent must stop responding after handoff.
- State-based grading with repeated trials is more informative than transcript judging or single runs.
- Containment must be read together with resolution and satisfaction.

**Contested or evolving**

- How faithfully simulated users reproduce real customer behavior, and how to validate them.
- How much autonomy to grant on ambiguous cases and exceptions, and how to measure the risk before launch.
- Whether sentiment signals are reliable enough to trigger escalation without human review.
- How to disclose automated agents to customers, and what regulators will require, which varies by jurisdiction and sector.
- How best to combine retrieval over knowledge bases with live policy tools without contradictions.
- The right balance between a router with focused agents and a single capable agent with well-scoped tools.

**Version-sensitive**

- Model behavior under persuasion, including how readily a particular model grants exceptions or invents commitments.
- Features of specific customer service platforms, CRM connectors and their permission models.
- Regulatory requirements on automated customer interaction, disclosure and recording, which differ by jurisdiction and change.
- Benchmark designs, scenario sets and reported scores for service agents, which are revised over time.
- Voice and telephony behavior of specific providers, which affects latency and interruption handling, as in Chapter 24.

## Key terms

- **system of record**: the authoritative database for a business entity, such as orders or accounts, which agents read and write through tools.
- **policy gate**: code that checks a requested write against business rules and returns allow or deny with a reason.
- **reason code**: a stable identifier returned by a policy check so that denials can be logged, relayed and audited.
- **containment rate**: the share of conversations resolved without a human, which is misleading without resolution and satisfaction measures.
- **CSAT**: customer satisfaction score, usually from a post-conversation survey.
- **step-up authentication**: additional proof of identity through a separate channel before a sensitive action, verified by the tool and not by the model.
- **idempotency key**: a harness-generated identifier that lets a write be repeated safely, returning the original result.
- **handoff packet**: the structured context passed to a human, covering identity, intent, actions, decisions, goal and next steps.
- **scenario card**: a structured description of a simulated customer's goal, knowledge, temperament and expected outcome.
- **simulated user**: a model that plays a customer from a scenario card in an evaluation.
- **pass^k**: the share of scenarios in which all k independent trials succeed, a measure of consistency.
- **claim check**: a separate pass over a draft reply that flags commitments no tool result or source supports.

## Echo questions

1. **Why must a refund window live in the refund tool and not only in the prompt?** A prompt instruction can be overturned by a persuasive conversation, while a tool that checks the date and returns a structured denial makes the forbidden action impossible whatever the model is persuaded of.
2. **Why remove the customer identifier from the tool schema?** Anything the model supplies can be shaped by user text, so identity must be injected from authenticated session state, which conversation content cannot change.
3. **What does pass^k measure, and why can it be far below the single-trial rate?** It measures the share of scenarios where every one of k trials succeeds, so inconsistency compounds, and a per-trial rate of 80 percent would give only about 41 percent for four independent trials.
4. **A prompt change raises containment while CSAT falls. What is the likely explanation, and what should be measured?** The agent is probably deflecting instead of resolving, so measure resolution in the system of record, repeat contacts within a window and satisfaction alongside containment.
