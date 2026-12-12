# Chapter 17: Human oversight and governance

## Before you read

Recall the last time a system asked you to confirm something, and estimate how many seconds you spent reading the prompt before clicking. Predict what fraction of the confirmations your own organization's agents receive are ever rejected, and what would have to be true for that number to be healthy.

## Why this matters

Human-in-the-loop is usually presented as a safety feature, a box on the architecture diagram that makes reviewers comfortable. In practice it is a control with a catch rate, a cost in reviewer time, and a failure mode of its own. When people approve nearly everything that reaches them, the gate adds latency and false assurance and catches nothing. The characteristic incident is a team that adds a confirmation dialog to every agent action, watches reviewers settle into clicking approve within a second or two, and then discovers that a seeded bad refund passed straight through. They built a ritual, not a control.

Governance is the surrounding discipline. Auditors, security teams and regulators ask who authorized an action, what that person saw when deciding, which policy classified the action, and whether the policy was applied consistently. An agent that acts on behalf of a company without a defensible answer to those questions is a liability even when it behaves well, because the organization cannot demonstrate that it behaved well. The same artifacts that make review effective, namely concrete previews, bound payloads and recorded decisions, also answer the audit questions, so the two concerns share a design.

The chapter treats oversight as an engineering problem with measurable properties. A gate is placed where a person adds information the system lacks or accountability the business requires, it is built so that reading is easy and reflexive clicking is hard, it is tested with known-bad inputs, and it is wrapped in policy that is versioned, reviewed and enforced in code. The goal is not maximum human involvement. It is the least involvement that still produces the required level of control.

In this chapter:

- Why approval is a control to be measured, and how rubber-stamping defeats it.
- How to tier tools by reversibility and impact, and how arguments change the tier.
- How to design previews, diffs and payload-bound approvals that reviewers can actually evaluate.
- How to reduce approval fatigue through batching, scoped grants and distinctive prompts.
- How to suspend and resume runs for a human, with expiry and queue service levels.
- How to measure review quality with canary actions and interpret the numbers honestly.
- How to build audit trails, express policy as versioned data, and satisfy separation of duties.

Structural security controls that hold when the model is fooled are covered in Chapter 16. Durable suspension of runs is the subject of Chapter 15, trace data that feeds audit records is in Chapter 14, tool risk metadata appears in Chapter 5, and the organizational side of accountability is in Chapter 25.

## Approval as a measurable control

Approval is only a control if reviewers find bad actions at a rate that can be estimated, so the first design step is to treat it as a system with metrics.

### What a gate is supposed to do

A human gate does one of three jobs. It supplies context the system lacks: the reviewer knows that this customer is in a dispute, that this vendor was just acquired, that this branch is frozen for a release. It supplies accountability the business requires: a regulated action needs a named person who authorized it, regardless of whether the system could have decided correctly. Or it supplies a second opinion on a decision the system is known to be weak at, in which case the gate is a compensating control for a model limitation and should shrink as the limitation does.

If a gate does none of these, it is theater. The test is simple to state: would the reviewer ever decide differently from a default rule, and does the reviewer have the information to do so? When the honest answer is no, remove the gate or replace it with a deterministic check, and spend human attention elsewhere.

### Rubber-stamping and why it happens

Rubber-stamping is the predictable outcome of volume, sameness and low base rates. If ninety-nine of a hundred requests are fine, a reviewer who approves everything is right ninety-nine percent of the time, and the behavior is reinforced by every correct approval. Prompts that look identical train the eye to skip them. Prompts that lead with the model's justification invite agreement with a fluent story. Prompts without consequences for a wrong approval, and without feedback when a rejection was right, give the reviewer nothing to learn from.

The effect is invisible in the aggregate unless it is measured. A high approval rate is consistent with an excellent agent and with an inattentive reviewer, and the two cannot be told apart without independent evidence, which a later section supplies through canary actions. The practical rule is that no gate counts toward a risk argument until its catch rate has been measured at least roughly.

### Who the reviewer should be

The reviewer is a design variable. An agent acting for one end user can ask that user, who has the context and the standing to decide. An agent acting for a company may need a role such as a finance approver or a security officer. The requester must not approve their own request, which is separation of duties, and it is enforceable in code by comparing identities on the request and the decision. Escalation paths matter too: if the first-line reviewer is unavailable or conflicted, the request needs a defined route rather than sitting in a queue.

Reviewer competence is part of the control. Someone asked to approve a database migration must be able to read it. If the realistic reviewer cannot evaluate the action, the gate produces an approval without understanding, and the design should either supply a better preview, route to a competent person, or reduce the agent's authority so the decision is not needed.

**Takeaway.** Approval is a control with a catch rate and a cost, and it earns its place only where a person adds context, accountability or a needed second opinion that can be measured.

## Risk tiers by reversibility and impact

Classifying every action by how hard it is to undo and how much harm it can cause turns the question of where to put gates into a lookup.

### Two axes and four tiers

Each tool is rated on two properties. **Reversibility** asks whether the effect can be undone cheaply and completely. **Impact** asks how much harm or cost follows if the action is wrong, counting third parties, money, legal exposure and reputation. Reads of non-sensitive data need no gate. Reversible, low-impact writes, such as drafting a document or adding an internal note, can run automatically with logging and an undo path. Irreversible or high-impact actions, such as sending external messages, moving money, deleting data or changing production systems, need explicit approval.

A fourth tier sits outside the scale: actions the agent must never take alone whatever approval says. Examples are changing its own permissions, disabling its own logging, approving its own requests, and altering the policy that governs it. These are denied by policy in code. A prompt line asking the model not to do them is not a control, because Chapter 16 showed that prompt text cannot be relied on when the model is manipulated.

```mermaid
flowchart TD
    A[Proposed action] --> B{Self-governance action}
    B -- yes --> X[Deny by policy]
    B -- no --> C{Effect reversible}
    C -- yes --> D{Impact above threshold}
    C -- no --> G[Require approval]
    D -- no --> E[Auto run with log and undo]
    D -- yes --> G
    G --> H{Approver role satisfied}
    H -- yes --> I[Execute bound payload]
    H -- no --> J[Escalate or reject]
```

### Arguments change the tier

Tool name alone is a blunt classifier. A refund under a small threshold may be auto-approved while a larger one routes to a person. An email to an internal address differs from one to an external domain, and one to a never-contacted recipient differs from a reply in an existing thread. A file write inside a scratch directory differs from one to a configuration path. The tier function therefore takes the tool and its resolved arguments, plus context such as the requester's role and recent history.

Resolution matters. The classifier should run on the values that will actually execute, after aliases, redirects and defaults are expanded, not on the strings the model produced. A command that names a symbolic target, a short link, or a relative path must be resolved before the tier is computed, or the gate classifies something other than what will happen.

### Cumulative and compound risk

Per-action tiers miss aggregate risk. Ten small refunds in a minute can equal one large one, and a sequence of individually reversible edits can add up to an irreversible state. Add counters and budgets to the policy: total value per run, per user and per day, number of external messages per hour, number of records changed per task. When a budget is exhausted the next action escalates regardless of its individual tier.

Compound risk also arises from tool combinations. A read tool that returns private data plus a write tool that sends external email forms an exfiltration path even though each is low risk alone. Chapter 16 develops this as a combination of capabilities. For governance, the lesson is that tiers are reviewed per tool set, not only per tool.

### Tier data in a policy file

Encode the tier logic as data that code evaluates, not as conditionals scattered across tool implementations. A reviewed configuration change then updates a threshold, and the diff is auditable.

```python
POLICY = {
  "version": "2025-03-v7",
  "tools": {
    "refund.create": {
      "tier_rules": [
        {"when": "amount <= 50", "tier": "auto"},
        {"when": "amount <= 500", "tier": "approve", "role": "support_lead"},
        {"when": "amount > 500", "tier": "approve", "role": "finance"},
      ],
      "daily_cap_per_user": 1000,
      "expiry_minutes": 120,
    },
    "agent.set_permission": {"tier": "deny"},
  },
}

# evaluate() is assumed: a safe expression evaluator over args, never eval().
def classify(tool, args, ctx):
    rules = POLICY["tools"][tool]
    if rules.get("tier") == "deny":
        return {"tier": "deny", "policy": POLICY["version"]}
    for r in rules["tier_rules"]:
        if evaluate(r["when"], args):
            return {**r, "policy": POLICY["version"]}
    return {"tier": "approve", "role": "default", "policy": POLICY["version"]}
```

The fallthrough defaults to approval, which is the safe direction: an unclassified case asks a person rather than running silently.

**Takeaway.** Tier actions by reversibility and impact using resolved arguments, add cumulative budgets, keep self-governance actions denied in code, and hold the rules as versioned data.

## Designing the review: previews, diffs and bound approvals

A reviewer decides well only when the interface shows the facts that matter in seconds and the system guarantees that what was approved is what runs.

### What a preview must answer

A good preview answers three questions quickly: what exactly will happen, to what, and what is different from before. For a record update, show a field-by-field diff with old and new values. For a message, show the rendered text, the real recipient addresses and any attachments. For a deployment or destructive command, show the resolved target, not the alias. Show the computed consequence where it exists, such as the balance before and after a payment.

Lead with what is unusual. Highlight deviations from the norm: an amount far above recent history, a recipient never contacted, a field outside the usual set, a target outside the usual environment. The reviewer's attention is scarce and should land on the part of the request that differs from the thousand routine ones.

### Evidence versus the model's story

The model's account of why it wants an action is a narrative it generated. It may be coherent and wrong, and under injection it may be a persuasive justification for an attacker's goal. Presenting that narrative as the primary evidence invites agreement. Show facts that the harness computed or fetched directly: the actual diff, the actual recipient, the retrieved source that the action relies on, the policy rule that triggered the gate. The model's rationale can appear as secondary text, visibly labeled as the agent's explanation, and never as the reason to approve.

A related practice is to show the provenance of the inputs. If the action was influenced by content from an untrusted source, such as an inbound email or a web page, the reviewer should see that flag. It changes how skeptically the request should be read.

### Binding approval to the exact payload

Approval must apply to a specific payload, not to an intent. When the gate triggers, the harness serializes the resolved arguments canonically, computes a hash, stores it with the request, and displays the payload derived from it. On approval, execution proceeds only if the payload to be executed hashes to the stored value. If a retry, a model regeneration or an attacker-influenced step changed anything between preview and execution, the hashes differ and execution is refused.

Without binding, a time-of-check to time-of-use gap opens. The reviewer approves a refund of one amount to one account, and a later step executes a different amount to a different account under the same approval. The fix is cheap and should be treated as mandatory for any gate that guards money, data or external communication.

```mermaid
sequenceDiagram
    participant A as Agent harness
    participant S as Approval service
    participant R as Reviewer
    participant T as Tool
    A->>S: propose action with resolved payload
    S->>S: classify and hash payload
    S->>R: show diff and unusual fields
    R->>S: approve or reject or edit
    S->>A: decision with payload hash
    A->>A: recompute hash of payload to run
    A->>T: execute only if hash matches
    T->>A: result recorded with approver id
```

### Three responses, not two

Offer approve, reject with a reason, and edit then approve. A binary choice forces a reviewer who sees a small error either to reject a mostly right request or to approve a flawed one. An edit produces a new payload and therefore a new hash and a new record. Rejection reasons should be structured where possible, such as wrong recipient, amount too high, missing evidence, policy violation, because clusters of the same reason are signals. A repeated rejection for the same cause is a defect in the agent or its tools that should feed the backlog, not noise to absorb.

When a request is rejected, return the decision and reason to the model as a tool result so it can adapt, ask for clarification or stop. Do not simply drop the branch. The model cannot adapt to a silent failure inside one run, and the pattern across runs is what informs prompt and tool changes.

**Takeaway.** Show the reviewer the resolved, unusual facts rather than the model's story, bind approval to a payload hash, and support reject and edit as first-class outcomes.

## Reducing fatigue without losing control

Fatigue comes from volume and sameness, so the remedies reduce the number of prompts and make the remaining ones distinctive.

### Fewer prompts: move, batch, scope

First, move low-risk actions to the automatic tier. Each prompt that never changes an outcome is a candidate. The data to find them comes from the approval records: actions with a near-zero rejection rate and low impact are the ones to move, with an undo path and logging in place.

Second, batch related approvals. Ten similar record updates can be presented as one decision with a summary, the distribution of changes and a sample the reviewer can inspect. Batching only works when the items are genuinely homogeneous and the summary is honest, so the batch view should surface outliers explicitly rather than averaging them away.

Third, allow scoped, expiring grants. A user may allow writes to one project for an hour, or allow a specific class of action up to a stated amount for a session. The grant is recorded, bounded in scope and time, and revocable. It reduces prompts without turning approval into a standing blanket permission, which would be a different and weaker control.

### Making each remaining prompt distinctive

Identical-looking prompts train skipping. Vary the presentation with risk: a routine confirmation looks plain, a high-risk one is visually distinct and requires more than a reflex click. For high-risk actions, ask the reviewer to type the amount, the recipient or the target name, so that confirmation requires reading the value. Default to the safe choice, with reject or hold as the focused option. These measures add friction deliberately where friction buys safety, and nowhere else.

Be wary of dark patterns in the opposite direction. A review screen that makes rejection laborious, such as demanding a long justification, biases toward approval and will be reflected in the numbers. A short structured reason list is enough.

### The queue as a product

A review queue has a service level. Set a target decision time per tier, route by availability and role, and escalate when a request ages past its target. If approvers are unavailable overnight, decide in advance what the agent does: wait, narrow its task to the ungated part, or fail safe and report. Without that plan, backlogs form, and the human response to a backlog is bulk approval to clear it, which degrades the control exactly when volume is highest.

Capacity planning applies. If the agent will generate more gated actions than reviewers can attend to at a careful pace, the design is wrong, and the fix is fewer or better gated actions, not faster clicking. Track queue depth and age as operational metrics alongside the decision statistics.

**Takeaway.** Reduce prompts by tiering, batching and scoped grants, make the remaining ones distinctive and effortful where risk is high, and run the queue as a service with defined overflow behavior.

## Suspending runs and measuring review

A gated run waits for a person, which makes it a long-running process, and the quality of the whole arrangement has to be measured instead of assumed.

### Suspend, persist, resume

Approval turns an agent run into a process that may wait for hours or days. It inherits the requirements of durable execution from Chapter 15. When the agent proposes a gated action, the harness persists the pending request with its payload hash, its run identifier and its context, suspends the run without holding a worker or an open connection, and resumes when a decision arrives. The decision is delivered as an event keyed by the request identifier and applied once, so a double click or a retried delivery cannot approve twice.

Set an expiry on every request. A decision made next week about a proposal generated from stale data is a hazard: the account balance, the ticket state or the document may have changed. On expiry, the harness either cancels the request or re-proposes with fresh data and a fresh hash. For long waits, store enough state that a different worker, possibly on a newer code version, can resume safely, and keep policy version on the request so the decision is judged under the rules that applied when it was made.

Decide what the agent does while waiting. Often it can continue independent work and park only the gated branch. Where later steps depend on the gated one, the run waits, and the user should be told what is pending and from whom, so that waiting is visible rather than mysterious.

### Canary actions and catch rate

To separate a good agent from an inattentive reviewer, seed canary actions: known-bad proposals injected into the queue at a low rate, flagged internally, and blocked from executing even if approved. The fraction that reviewers reject is a measured catch rate. This is a practical technique, not an established standard, and it should be adapted to the organization's risk tolerance and to the labor-relations expectations around monitoring staff. Reviewers should know that canaries exist as a program, even if not which items are canaries.

Design canaries to resemble real failures: an amount that is plausible but wrong, a recipient with a lookalike domain, an update that violates a business rule the reviewer is expected to know. Trivially absurd canaries measure nothing useful. Rotate them so they cannot be memorized, and keep them safe by construction, since a canary that executes is an incident.

Interpret results with humility. A handful of canaries and a few reviewers produce a rough estimate with wide uncertainty. A catch rate far below expectation is a clear signal even from small samples, while a high rate on easy canaries says little about hard real cases. Report intervals, not single numbers, and track the trend.

### Reading the other metrics

Approval time per tier, approval rate, edit rate and reject rate are useful together. Very fast approvals on high-tier actions suggest reflexive clicking. A near-100 percent approval rate means either the gate can be relaxed or reviewers are not looking, and canaries disambiguate. A rising edit rate points to a systematic agent flaw that a prompt or tool change can fix. Differences between reviewers on the same case type indicate unclear policy, which is a governance finding in its own right.

Close the loop. Each rejection cluster becomes a ticket against the agent, its tools or the policy, and a successful fix lowers the reject rate and, over time, the case for the gate. A healthy program has gates that shrink where the agent earns trust and tighten where it does not.

**Takeaway.** Suspend gated runs durably with expiry, estimate review quality with realistic canaries, and read approval statistics together rather than singly.

## Audit, policy and accountability

Governance turns the review mechanism into evidence, rules and responsibilities that survive staff changes and external scrutiny.

### What an audit record contains

For every gated or denied action, record the requester, the run identifier, the exact resolved payload and its hash, the policy version and rule that classified it, the approver and their role, the time of the decision, what the approver was shown, the decision and any edits, and the outcome of execution. Include a pointer to the trace, so the surrounding trajectory from Chapter 14 can be reconstructed. Store records append-only, separate from application logs, with access controls that prevent the agent and ordinary operators from altering them, and with retention set by regulatory and contractual needs.

The item most often missing is what the approver saw. Without a stored rendering or a reproducible one, an auditor cannot tell whether the reviewer was informed or misled. Store the rendered preview or the data and template version needed to regenerate it.

### Policy as versioned data

Express policy as data: tiers per tool, argument thresholds, approver roles, expiry times, budgets and prohibited actions. Version it, review changes the way code changes are reviewed, log the policy version on every decision, and test it with fixtures that assert expected tiers for representative actions. A policy change is then a diff with an author and an approver, and an incident review can ask which version was live.

Policy tests are cheap and valuable. A table of example actions with the expected tier catches the accidental widening of an auto threshold, and the table doubles as documentation. When a model or tool change alters how arguments are formed, rerun the table.

### Separation of duties, least privilege and exceptions

Enforce that requester and approver differ, that approvers hold the required role, and that the agent's own credentials cannot approve. Apply least privilege to the agent: its tool permissions should cover the task, not the user's entire authority. Time-bound elevation for exceptional tasks should itself be a gated, logged action.

Exceptions will occur: an urgent case, an outage, a reviewer who must act outside normal rules. Provide a break-glass path that is explicit, rate-limited, loudly logged and reviewed afterward. An ungoverned workaround will appear anyway if the official path cannot handle urgency, and it will be invisible.

### Accountability and regulatory context

Someone must own each agent's behavior: a named product owner, a named risk owner, and a defined escalation. Document intended use, prohibited uses, the tiers, the review design and the known limits. Regulatory and contractual obligations around automated decision making, record keeping and notification vary by jurisdiction and sector and change over time, so this book gives no legal advice; the reader should check current requirements with counsel. What is stable is the engineering shape: decisions are attributable, reproducible and reviewable.

Incident handling belongs here too. Define what counts as an agent incident, who can disable an agent or a tool quickly through a kill switch, how affected users are notified, and how the post-incident review feeds back into tiers, previews and evals.

**Takeaway.** Keep append-only audit records that include what the approver saw, hold policy as versioned and tested data, enforce separation of duties in code, and assign named owners and a kill switch.

## Design decisions and trade-offs

| Decision | Options | Choose when | Cost or risk |
|---|---|---|---|
| Gate placement | Per action, per plan, per run outcome | Per action for irreversible effects, per plan when steps are interdependent and cheap to preview together, outcome review for reversible low-impact work | Per action invites fatigue, per plan hides step-level detail, outcome review needs a reliable undo |
| Tier signal | Tool name only, tool plus arguments, plus context and budgets | Arguments and budgets whenever amounts, recipients or targets vary | More policy to maintain and test, risk of misclassification from unresolved arguments |
| Reviewer identity | End user, role-based approver, dual control | User for personal actions, role for company actions, dual control for high-value or irreversible ones | Dual control doubles latency and load; end user may lack expertise |
| Prompt volume reduction | Batching, scoped grants, auto tier with undo | Homogeneous items for batching, repeated trusted work for grants, low impact for auto | Batches can hide outliers, grants can become standing permissions, auto tier needs reliable undo |
| Friction on approval | Single click, typed confirmation, second reviewer | Single click for low tier, typed values for high tier, second reviewer for the highest | Friction slows legitimate work and can push users to workarounds |
| Measuring review | Approval rate only, canary actions, sampled retrospective audit | Canaries where volume allows, sampling where canaries are unsafe or impractical | Canaries need realistic design and staff awareness; sampling finds problems after the fact |
| Wait behavior | Block the run, park the branch, fail safe | Park when independent work exists, block when dependent, fail safe when approvers are unavailable and risk is high | Parking adds state complexity; failing safe costs completion rate |
| Audit storage | Application logs, dedicated append-only store | Dedicated store whenever records must support audits or disputes | Extra infrastructure and retention obligations |

The hardest call is how much to gate in the early life of an agent. Gating generously at launch produces data: rejection clusters, edit patterns and canary results. Gating sparingly produces speed and risk. The defensible position is to start with approvals on every irreversible action, measure for a defined period, and relax tiers only where measured rejection rates, canary performance and undo capability justify it. The pressure to remove gates arrives early and usually before the evidence, so write the relaxation criteria in advance, and make the relaxation itself a reviewed policy change. Equally, resist the opposite failure of gating everything forever; a gate that never rejects anything is a cost that should be retired with the same discipline.

## Failure modes

### Failure: Rubber-stamp gate
**Symptom.** Approval rate near 100 percent, decision times of a second or two, and a seeded bad action passes.
**Cause.** Volume, identical prompts, model-written justifications leading the screen, and no feedback to reviewers about wrong approvals.
**Fix.** Reduce the volume through tiers and batching, lead with computed diffs and unusual fields, require typed values for high-risk actions, and give reviewers feedback on canary results.
**Detect it with.** Canary actions with a measured catch rate, and approval time distributions by tier.

### Failure: Approval not bound to payload
**Symptom.** An action executes with arguments different from those the reviewer saw, or an old approval authorizes a later, different request.
**Cause.** The approval references an intent or request identifier rather than a hash of the resolved payload, and arguments can change between preview and execution.
**Fix.** Canonicalize and hash the resolved payload, store the hash with the request, and refuse execution when the hash differs. Make edits create new requests.
**Detect it with.** A test that mutates arguments after approval and asserts refusal, and audit queries comparing displayed and executed payloads.

### Failure: Stale approval
**Symptom.** A refund or update is approved days after proposal and executes against changed state, such as a closed account.
**Cause.** Pending requests have no expiry and no revalidation on resume.
**Fix.** Set expiry per tier, revalidate preconditions at execution, and re-propose with fresh data when the request ages out.
**Detect it with.** Metrics on the age of decisions at execution and tests that resume requests after simulated state changes.

### Failure: Self-approval and confused authority
**Symptom.** The person who requested an action also approved it, or the agent used a credential that let it approve its own request.
**Cause.** Identity is not compared on request and decision, or the approval endpoint accepts the agent's service credential.
**Fix.** Enforce requester and approver difference in code, give approvals a separate credential path the agent cannot reach, and deny self-governance actions by policy.
**Detect it with.** Audit queries for equal requester and approver identifiers and negative tests that attempt self-approval through the agent.

### Failure: Backlog bulk-approval
**Symptom.** Queue depth grows during peaks and reviewers clear it with quick bulk approvals, after which incidents appear.
**Cause.** No service level, no overflow plan and no capacity relation between agent volume and reviewers.
**Fix.** Define decision targets and escalation, plan overflow behavior in advance, and reduce gated volume rather than speeding review.
**Detect it with.** Queue age and depth dashboards alongside approval time and reject rate, with alerts on aging requests.

### Failure: Policy drift
**Symptom.** An incident review cannot tell which rules applied, or thresholds differ across tools without anyone deciding so.
**Cause.** Tier logic lives in scattered code conditionals and prompts, with no version recorded on decisions.
**Fix.** Centralize policy as versioned data, log the version on each decision, review changes, and keep a fixture table of expected tiers.
**Detect it with.** Policy fixture tests in continuous integration and an audit query that every decision carries a known policy version.

### Failure: Ungoverned exception path
**Symptom.** Staff routinely bypass the agent's gates with a shared credential or a direct database edit during urgent cases.
**Cause.** The official path cannot meet urgency, so an informal one grows outside logging.
**Fix.** Provide an explicit break-glass route with rate limits, loud logging and mandatory after-the-fact review.
**Detect it with.** Access logs on privileged credentials and reconciliation between source-system changes and audit records.

## Pre-flight checklist

- [ ] Every tool carries a documented reversibility and impact rating, and the tier is computed from resolved arguments, not tool name alone.
- [ ] Self-governance actions such as changing permissions, disabling logging and approving one's own requests are denied in code.
- [ ] Each gate states which of context, accountability or second opinion it provides, and a reviewer able to evaluate the action is assigned.
- [ ] Previews show a computed diff, the real targets and unusual fields, and present the model's explanation only as secondary text.
- [ ] Approvals are bound to a hash of the exact resolved payload, and a test proves that changed arguments are refused.
- [ ] Requester and approver identities are compared in code, and the agent's credentials cannot reach the approval path.
- [ ] Pending requests carry an expiry, are revalidated at execution, and resume safely on a different worker.
- [ ] A review-quality measurement exists, such as canary actions, with a reported catch rate and interval.
- [ ] The queue has target decision times, escalation, and a defined behavior when approvers are unavailable.
- [ ] Audit records capture requester, payload, hash, policy version, approver, what was shown, decision and outcome, stored append-only.
- [ ] Policy is versioned data with fixture tests, and every decision logs the version.
- [ ] A kill switch, a break-glass path, a named owner and an incident process are documented and exercised.

## Worked example

A payments-support team deploys an agent that handles refund and goodwill-credit requests. All figures in this example are illustrative. In the first release every write action prompts the on-duty lead. Within two weeks the lead is approving in about two seconds on average, and a periodic review shows 99.6 percent of requests approved. The team seeds twelve canary refunds over a month, each plausible but wrong in a realistic way: an amount ten times the order value, a refund to an account other than the payer, a duplicate of one issued the day before. The lead catches three of twelve. The control is mostly a ritual.

The redesign proceeds in steps. First, tiering. Refunds at or below a small threshold with a matching payer and no recent duplicate run automatically with an undo path and daily caps per customer. Mid-range refunds route to a support lead, large ones to finance, and any change to account ownership or payment method is denied to the agent entirely. This removes roughly four in five prompts, a figure the team reads from the approval log rather than guesses, since those actions had almost no rejections.

Second, the preview. Instead of showing the agent's paragraph about why the customer deserves a refund, the screen shows a diff: order value, amount requested, prior refunds on the order, the payer account against the destination account, and a highlighted line when any of these deviates. High-tier approvals require typing the amount. The payload is hashed, and the execution step refuses a mismatch. A test mutates the amount after approval and confirms the refusal.

Third, durability and queue. Pending requests persist with a two-hour expiry. At execution the harness revalidates that the order is still open and that no duplicate refund has appeared. Targets are defined: five minutes for support leads during staffed hours. Outside those hours the agent tells the customer the request is queued and parks the branch.

Fourth, measurement. Canaries continue at a low rate, now harder to spot because the volume is lower and the screens are distinct. After a month the catch rate on canaries rises to ten of fourteen. The four misses are all lookalike-domain cases in goodwill emails, which the team addresses by showing the domain with a trust indicator and by adding a policy rule that new external recipients always require approval. An incident review later asks why a particular credit was issued; the audit record shows the policy version, the preview as rendered, the approver and the hash, and the question is answered in minutes.

Two things went wrong along the way and are worth recording. A batch view that summarized ten goodwill credits averaged away one outlier, and a reviewer approved the batch; the fix was to list outliers above the summary. A scoped grant for the support lead lasted a full shift and covered more actions than intended; the team narrowed it to a class and an amount cap with a shorter lifetime. Neither failure was dramatic, and both were found because the program measured outcomes instead of assuming the gate worked.

## The human mirror

The human counterpart is vigilance and attention under monotony, which in the learning-brain graph connects to attention and working memory as limited resources. People asked to monitor a stream of mostly correct events lose sensitivity to the rare error, partly because the repeated pattern is processed with little conscious effort and partly because expectation shapes what is perceived. The shared pairs on attention make the same point from the learning side: selective attention is a budget, and material that looks the same is filtered out. A designer should take three things from this. Reserve human attention for the cases where it adds information. Make the distinctive facts visually distinctive so they win the attention contest. Require an active act, such as typing a value, so the check cannot complete without reading.

**Where the analogy stops.** A human reviewer can be trained, rested and motivated by accountability, whereas the agent has no stake in being reviewed and may produce persuasive justifications without any intent; and unlike a tired person, a gate that is mis-specified fails identically every time, so measurement of the gate is the substitute for trusting the reviewer's conscience.

## What is settled and what is not

**Settled.**
- Approval prompts on every action produce rubber-stamping, and a gate must be justified by information or accountability.
- Irreversible and high-impact actions warrant approval, and reversible low-impact ones can run with logging and undo.
- Approval should bind to the exact resolved payload and expire.
- Audit records should be append-only and capture what the approver saw.
- Separation of duties and least privilege should be enforced in code, not in prompts.

**Contested or evolving.**
- How much autonomy to grant as measured reliability grows, and what evidence suffices to relax a gate.
- Whether model-generated explanations help or harm reviewers; evidence is thin and context dependent.
- Canary-based measurement is a practitioner technique without a standard, and its ethics and statistics are still being worked out.
- How automated decision-making obligations map onto agent workflows in each legal regime.
- The right balance between per-action approval and plan-level or outcome-level review for long runs.

**Version-sensitive.**
- Any claim that a given model reliably judges its own risk, since this changes with models and prompts and must be retested.
- Product features for approval flows, permission scopes and human-review interfaces in vendor platforms and agent frameworks.
- Regulatory text, retention periods and notification duties, which differ by jurisdiction and change.
- Protocol-level support for confirmation and elicitation in tool interfaces, which varies by implementation.

## Key terms

- **human-in-the-loop**: a design in which a person reviews, approves, edits or rejects some agent actions before or after they take effect.
- **rubber-stamping**: approving requests reflexively without evaluating them, which leaves a gate in place but ineffective.
- **catch rate**: the measured fraction of known-bad proposals that reviewers reject.
- **canary action**: a known-bad proposal injected into the review queue at a low rate and blocked from executing, used to measure review quality.
- **risk tier**: a classification of an action by reversibility and impact that determines whether it runs automatically, needs approval or is denied.
- **payload hash binding**: tying an approval to a hash of the exact resolved arguments so that any change before execution is refused.
- **separation of duties**: a rule that the person or system requesting an action may not be the one that approves it.
- **policy as code**: expressing tiers, thresholds, roles and prohibitions as versioned data evaluated by the harness.
- **audit trail**: an append-only record of who requested, approved and executed each gated action, with what they saw and which policy applied.
- **break-glass path**: an explicit, rate-limited and reviewed route for acting outside normal rules in an emergency.
- **kill switch**: a control that quickly disables an agent or tool without a deployment.

## Echo questions

1. **Why is a high approval rate ambiguous?** It is consistent with an accurate agent and with an inattentive reviewer, so independent evidence such as canary actions is needed to tell them apart.
2. **Why bind approval to a payload hash?** It closes the gap between preview and execution, so a changed amount, recipient or target after approval is refused rather than executed under the old consent.
3. **What belongs on the review screen, and what does not lead?** The computed diff, real targets and unusual fields lead, and the model's own explanation is secondary because it is a generated narrative that can be wrong or manipulated.
4. **How should the review queue behave when approvers are unavailable?** The design decides in advance whether to park the gated branch, narrow the task or fail safe, because an unplanned backlog leads to bulk approval that defeats the control.
