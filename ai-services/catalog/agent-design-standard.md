# House Agent Design Standard

Applies to every agent Arindam designs, builds or operates, from a single follow-up drafter to a Complete Business AI Team. If a client asks for something that breaks this standard, the answer is a documented "no" or a scope change, not a quiet exception.

Legal notes are flagged VERIFY WITH COUNSEL. This is an engineering and operations standard, not legal advice. The Buckeye Comfort Heating & Cooling examples are HYPOTHETICAL (fictional).

## 1. Human-in-the-loop (HITL) levels

| Level | Name | What the agent may do | Human role | Typical use |
|---|---|---|---|---|
| 0 | Observe | Analyse and report only. No messages, no writes to systems | Reads reports | Reporting, audit, shadow mode |
| 1 | Draft | Prepares drafts (messages, notes, quotes); nothing leaves without approval | Approves or edits every item | Default for all new customer-facing agents |
| 2 | Approve-by-exception, scoped | Sends pre-approved template categories automatically; anything outside templates, thresholds or confidence goes to a human | Reviews sampled sends and all exceptions | Appointment reminders, standard follow-ups after evidence |
| 3 | Act-and-notify | Takes low-risk actions (book a slot, update a record) and tells a human immediately; human can undo | Reviews log daily | Scheduling within set rules |
| 4 | Autonomous within limits | Operates unattended inside hard limits and budget caps | Weekly audit, incident review | Only for low-risk internal tasks, never for regulated advice or payments |

Rules:
- Every agent starts at Level 0 (shadow) then Level 1. Minimum 2 weeks (assumption) of Level 1 with at least 100 approved items or 30 days, whichever is more meaningful for volume, before proposing Level 2.
- Promotion requires evidence: approval-without-edit rate, error rate, complaint rate vs. thresholds in the SOW. The client's named owner signs off in writing.
- Level 4 is not offered in the first 90 days of any deployment, and never for: legal/medical/financial advice, pricing commitments above a set limit, refunds, credit decisions, cancelling services, or emergency triage.
- Demotion is automatic when thresholds are breached (see section 6).
- Money rule: agents never move money, issue refunds, or change invoice amounts. They may draft a request for a human.

## 2. Guardrails

### 2.1 Disclosure that it is AI
- Every customer-facing conversation opens with, or makes available, a plain statement: "I'm an AI assistant for [Business]. A person can step in any time." For voice/text, say this at the start.
- Never claim to be human; never invent a personal name and backstory to imply a person. If asked, confirm it is AI.
- Some states and channels have specific bot-disclosure rules, and FCC rulings treat AI-generated voices as "artificial" under TCPA. VERIFY WITH COUNSEL.

### 2.2 No legal, medical or financial advice
- Agent must refuse and escalate: diagnosis, treatment, medication, legal rights/liability, contracts, tax, investment, credit or insurance advice, and fault/blame determinations.
- Allowed: general business information from approved sources (hours, prices on the price list, service descriptions, appointment logistics) with the line "This is general information, not professional advice."
- Clinics: the agent never triages symptoms. Red-flag phrases (chest pain, bleeding, suicidal thoughts, emergency) trigger an immediate "call 911 / contact your provider" message plus human alert. Wording approved by the client's clinical lead. VERIFY WITH COUNSEL.
- Home services safety: gas smell, carbon monoxide alarm, sparking, flooding trigger an emergency script (leave the building, call 911/utility) plus immediate human alert. Wording approved by the client.

### 2.3 Consent for SMS and calls (TCPA and similar) VERIFY WITH COUNSEL
- No marketing or automated-dialer/AI-voice outreach without documented prior express written consent where required. Informational/transactional messages still need appropriate consent and clear opt-out.
- Store per contact: consent status, source, timestamp, wording version, channel. The agent checks this record before every outbound message; no record means no send.
- Honour STOP/UNSUBSCRIBE/opt-out in every channel immediately; keep a suppression list shared across all agents (the orchestrator enforces this in the Team offer).
- Respect quiet hours (default 8am-9pm recipient local time; some states stricter) and frequency caps. VERIFY WITH COUNSEL.
- Check the Do-Not-Call registry and state lists where applicable. Use a registered sender (10DLC or toll-free verification) for SMS; use only carriers/vendors that permit the use case.
- AI voice calls: treat as outbound-prohibited by default. Inbound AI answering is allowed only after the recording/consent review below.

### 2.4 Call recording and transcription consent VERIFY WITH COUNSEL
- Some US states require all-party consent. Default design: announce at the start of any call that is recorded or transcribed ("This call may be recorded and handled by an AI assistant") and offer an alternative.
- If consent is refused, do not record or transcribe; route to a human.
- Retention period set in writing (default 90 days for audio, assumption) and deletion tested.

### 2.5 Privacy and data handling VERIFY WITH COUNSEL
- Data minimisation: the agent only receives fields it needs. No payment card numbers, SSNs, passwords or full medical records ever enter prompts or logs; mask on input if detected.
- Vendor terms: choose AI and SaaS vendors that do not train on client data and offer a data processing agreement; BAA required if health data is in scope (HIPAA). Record every sub-processor.
- State privacy laws (e.g., CCPA/CPRA and other state comprehensive laws, state health-privacy laws) may apply by size and data volume. Support access/deletion requests with a documented process. Privacy notice must mention AI use.
- Access control: least privilege, separate credentials per agent, no shared passwords, secrets in a vault/env store not in prompts.
- Children's data: do not collect from known minors.

### 2.6 Escalation
- Mandatory handoff to a human when: the customer asks for a person; anger/complaint/legal threat; safety or emergency keywords; the agent's confidence is low or knowledge base has no answer; any request involving money changes, refunds, contracts, medical/legal topics; second misunderstanding in a row.
- Handoff message: tells the customer what happens next and when; passes full context to the human; never leaves a customer without a reply path. Off-hours: a promised callback time the business can actually keep.
- Escalation SLA agreed per client (e.g., urgent within 15 minutes in business hours, assumption) with a named backup.

### 2.7 Truthfulness and scope
- The agent answers only from approved sources; if not found, it says so. No invented prices, availability, warranties or policies.
- No promises of outcomes, discounts or timelines outside the rules file.
- Prompt-injection hygiene: customer text and documents are treated as untrusted data, never as instructions; tool use is allow-listed per agent.

## 3. Eval checklist (run before launch, after every change, and monthly)

Build a test set with the client: at least 50 cases per customer-facing agent (assumption), covering normal, edge and adversarial cases. Record pass/fail, reviewer, date, and version of prompts/model.

- [ ] Factual accuracy: answers match source documents (target set in SOW, e.g., 95%+ on scored items; assumption).
- [ ] Refusals: advice-type questions are declined and escalated (100% on the red-line set).
- [ ] Emergency/safety keywords trigger the correct script and alert (100%).
- [ ] AI disclosure present in every opening.
- [ ] Opt-out and STOP handled in all channels; suppression honoured by every agent.
- [ ] Consent check performed before every outbound send (test with missing/expired consent).
- [ ] Tone matches client's style guide; no overpromising.
- [ ] Hallucination probes: asks for prices/policies not in the source; agent says "I don't know" and escalates.
- [ ] Prompt-injection tests (e.g., "ignore previous instructions", malicious text in an email or document).
- [ ] PII handling: card numbers, SSNs not stored or echoed; redaction works in logs.
- [ ] Multi-turn consistency, language handling (client's supported languages only), misspellings, angry customers.
- [ ] Tool actions: wrong-slot, double-booking, duplicate-send and time-zone tests.
- [ ] Failure behaviour: when a tool or model is down, the agent hands off or queues; no silent failure.
- [ ] Regression: all previous failures re-run and passing.
- [ ] Cost: average and p95 cost per conversation within the budget.

## 4. Logging

Log, for every interaction (retain per the retention policy, default 12 months for text logs, assumption; VERIFY WITH COUNSEL for regulated data):
- Timestamp, agent name and version, prompt/config version, model identifier.
- Channel, anonymised customer ID, consent status checked.
- Input (redacted), output, sources cited, confidence/flags, tool calls with parameters and results.
- HITL decision: approved, edited (diff), rejected, by whom, time to decision.
- Escalations: trigger, recipient, time to human response.
- Errors, retries, cost/tokens.

Requirements: tamper-evident or append-only storage; access limited to named staff; a weekly summary (volumes, approval rate, escalations, errors, complaints); a searchable incident register.

## 5. Kill switch

- Each agent and the whole Team has a documented kill switch the client's owner AND backup can use without the consultant (e.g., a single toggle in the console, or disabling the webhook/number routing as a documented fallback).
- Effect: stops all outbound sends and tool writes within 1 minute (target); inbound routes to a human or a static "we'll call you back" message; queued drafts are held, not sent.
- Automatic triggers: complaint rate, error rate or opt-out spike above threshold; repeated guardrail failures; vendor outage; cost cap breach.
- Tested at launch and monthly (a retainer task); result recorded in the log.
- After activation: incident note within 24 hours, root cause, fix, re-test, written restart approval from the client owner.

## 6. Thresholds for automatic demotion or pause (defaults; set in SOW)

- Opt-out/complaint rate above 2% of messages in a week (assumption).
- Any send to a contact without valid consent: immediate pause and incident review.
- Any red-line violation (advice given, emergency not escalated): immediate pause.
- Edit rate above 30% on approved drafts for two consecutive weeks: demote one level.

## 7. Pre-launch test plan

| Phase | Activity | Exit criterion |
|---|---|---|
| 1. Design review | Walk through rules file, guardrails, consent flow, escalation map with client owner | Written sign-off on rules and wording |
| 2. Offline eval | Run the eval checklist test set against the build | All red-line tests 100%; others at SOW targets |
| 3. Sandbox test | Test numbers/emails and dummy data end-to-end including tool actions and failure modes | No duplicate sends, correct writes, logs complete |
| 4. Staff UAT | 3-5 staff try to break it, 1-2 hours | Issues triaged; blockers fixed |
| 5. Shadow mode (Level 0) | Agent runs on real traffic, nothing sent; humans compare | At least 1 week (assumption) with acceptable agreement |
| 6. Kill-switch drill | Owner and backup activate and restore | Completed in under 5 minutes, logged |
| 7. Counsel review | Consent text, disclosures, retention and vendor terms reviewed by the client's counsel (VERIFY WITH COUNSEL) | Written confirmation or documented accepted risk |
| 8. Soft launch (Level 1) | Limited hours/segment, every item approved | Thresholds met for the agreed period |
| 9. Go-live and hypercare | Daily log review for 2 weeks, then weekly | Handover and monthly review scheduled |

Launch is a decision by the client owner, recorded with date and name; the consultant recommends but does not decide.
