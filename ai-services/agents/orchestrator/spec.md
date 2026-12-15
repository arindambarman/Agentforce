# Spec: Orchestrator (shared rules layer)

> **SAMPLE ON FICTIONAL DATA.** Buckeye Comfort Heating & Cooling is hypothetical. Legal items: VERIFY WITH COUNSEL.

The orchestrator is deterministic code and configuration, not an LLM. It sits between the six agents and every outside channel, so no agent can bypass consent, suppression, quiet hours or the kill switch. Offer 4 of `catalog/service-catalog.md`; standard sections 2.3, 4, 5.

## Responsibilities

| Rule | Behaviour | Demo implementation (`demo/queue_demo.py`) |
|---|---|---|
| Consent gate | Check the consent record (status, source, timestamp, wording version, channel) at queue time and again at send time. No record, no send. | `consent_for()` (simulated registry), status `BLOCKED_NO_CONSENT` |
| Suppression list | One list shared by all agents and channels. STOP from any channel updates it within seconds. | `BLOCKED_OPTED_OUT` |
| Quiet hours | No SMS or email before 8:00 am or at/after 9:00 pm recipient local time (Eastern). Held items get `send_not_before` = next 8:00 am. | `next_open()`, `in_quiet_hours()` |
| One message per customer per day | Highest priority wins; others are held and merged. Priority: emergency 0, reminder 10, text-back 20, quote 30, invoice 40, renewal 50, review 60. Weekly cap per customer set in the SOW. | `HELD_MERGED` |
| Draft lint | AI disclosure present, opt-out present, forbidden wording absent (guarantee, lawsuit, collections, credit report, diagnosis), SMS length. | `lint_draft()`, `BLOCKED_LINT` |
| Channel choice | text = SMS, email = email, phone = human call task (AI voice outbound is off). | `channel_for()` |
| Emergency fast path | Emergency events from any agent skip the queue: static script is sent, on-call human paged, all other pending drafts for that customer are frozen. | `ESCALATE_HUMAN` items (replay) |
| Approval console | One queue, HITL level per agent per item type, owner and backup approvers, SLA (urgent 15 minutes in business hours, normal same day; assumptions). | `queue.csv`, `dashboard.html` |
| Logging | Append-only log of every event, decision, edit and send. Weekly summary to the owner. | n/a (offline) |
| Kill switch | Global and per agent; stops sends and tool writes within 1 minute (target); inbound routes to a human or the static "we'll call you back" message; queued drafts are held. Automatic triggers: complaint or opt-out rate above 2% weekly, any send without consent, red-line violation, vendor outage, cost cap. | documented, not simulated |

## Event routing

| Event | Source | Goes to |
|---|---|---|
| missed_call, voicemail, web_lead, inbound message | phone system, forms, SMS | Front-desk |
| emergency_keyword_detected | any agent or inbound text | Orchestrator fast path, then on-call human |
| estimate_visit_completed / quote_sent | field app | Quote follow-up (timers) |
| appointment_booked / changed / freed | dispatch calendar | Scheduling |
| appointment_no_show | dispatch | Scheduling (draft), Reviews (suppress ask) |
| job_completed | field app | Reviews & renewals (after issue check), Back-office (notes) |
| invoice_past_due / payment_posted | accounting export | Collections (payment cancels drafts) |
| plan_renewal_window | plan table | Reviews & renewals |
| stop_received | any channel | Orchestrator suppression list |
| weekly_schedule (Mon 07:00) | scheduler | Back-office digest |

## Conflict rules
- An open complaint, dispute or service-recovery task freezes review requests, renewal pushes and quote follow-ups for that customer.
- A customer with an active collections stage 3 or 4 item gets no review request or renewal upsell.
- A pending human-approval item for a customer blocks a second draft of the same kind.
- Opt-out on one channel suppresses that channel for all agents; "STOP" with no channel suppresses all channels.

## Governance
Named approvers and backup, escalation SLA, monthly kill-switch drill, monthly spot-check of 10 digest figures, quarterly HITL level review. Promotion only with evidence and the client owner's written sign-off.
