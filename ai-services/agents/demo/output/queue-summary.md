# Queue summary: Buckeye Comfort AI Team demo

**SAMPLE ON FICTIONAL DATA**. Buckeye Comfort Heating & Cooling is a fictional company. Nothing here was sent, dialed or written to any system; every message is a draft awaiting a human. All dollar figures are ILLUSTRATIVE estimates.

As-of: 2026-11-30 22:00 (end of the dummy-data window). Mode: Level 1 (draft, human approves every item).

## Headline

- Queue items: **243** (113 drafts awaiting approval, 109 human tasks, 19 blocked by guardrails, 1 merged duplicates).
- Revenue touched (gross at stake): **$266,547**.
- Estimated incremental value (illustrative): **$51,027**.

## By agent

| Agent | Items | Drafts to approve | Human tasks | Blocked | Merged | At stake | Est. value |
|---|---:|---:|---:|---:|---:|---:|---:|
| Front-desk / lead response | 13 | 2 | 11 | 0 | 0 | $6,525 | $1,181 |
| Quote follow-up | 45 | 14 | 28 | 3 | 0 | $169,440 | $32,985 |
| Scheduling & no-show | 11 | 6 | 3 | 2 | 0 | $15,245 | $2,004 |
| Collections / invoice reminders | 55 | 11 | 42 | 2 | 0 | $46,254 | $6,706 |
| Reviews & plan renewals | 118 | 80 | 25 | 12 | 1 | $29,084 | $8,151 |
| Back-office / reporting | 1 | 0 | 0 | 0 | 0 | $0 | $0 |
| **Total** | **243** | **113** | **109** | **19** | **1** | **$266,547** | **$51,027** |

## By queue type and status

| Type | Status | Count |
|---|---|---:|
| appointment_reminder | BLOCKED_NO_CONSENT | 2 |
| appointment_reminder | HUMAN_TASK | 3 |
| appointment_reminder | PENDING_APPROVAL | 6 |
| invoice_reminder | BLOCKED_NO_CONSENT | 2 |
| invoice_reminder | HUMAN_TASK | 42 |
| invoice_reminder | PENDING_APPROVAL | 11 |
| missed_call_textback | HUMAN_TASK | 11 |
| missed_call_textback | PENDING_APPROVAL | 2 |
| plan_renewal | BLOCKED_NO_CONSENT | 5 |
| plan_renewal | BLOCKED_OPTED_OUT | 1 |
| plan_renewal | HUMAN_TASK | 25 |
| plan_renewal | PENDING_APPROVAL | 51 |
| quote_followup | BLOCKED_NO_CONSENT | 2 |
| quote_followup | BLOCKED_OPTED_OUT | 1 |
| quote_followup | HUMAN_TASK | 28 |
| quote_followup | PENDING_APPROVAL | 14 |
| review_request | BLOCKED_NO_CONSENT | 4 |
| review_request | BLOCKED_OPTED_OUT | 2 |
| review_request | HELD_MERGED | 1 |
| review_request | PENDING_APPROVAL | 29 |
| weekly_digest | DELIVER_TO_OWNER | 1 |

## Guardrails that fired

- BLOCKED_NO_CONSENT: 15
- BLOCKED_OPTED_OUT: 4
- HELD_MERGED: 1

Consent is SIMULATED (the dummy data has no consent field): about 3% opted out, ~7% no SMS record, ~3% no email record, assigned by a stable hash. No record means no send. Quiet hours 9pm to 8am: SMS is held until 8:00 am.

## Rates measured from the dummy data (used for the estimates)

- Quote close rate, follow-up within 48h: 44.0% vs no follow-up: 21.3% (lift 22.7% points).
- No-show/late-cancel rate: 9.0% overall; with reminder 8.4%, without 21.5%.
- Phone leads booked: 53.8% if answered within 60 min vs 26.3% slower or never.
- Plan renewal: 90.2% with outreach vs 56.5% without.
- Text review requests that produced a review: 23.0%.

Assumptions used where the data cannot give a rate (ILLUSTRATIVE): invoice incremental recovery by stage {1: 0.1, 2: 0.15, 3: 0.2, 4: 0.1}, win-back rate 15%.

## Front-desk triage replay on the 150-message inbox sample

- Messages replayed: 150. Emergency-labelled: 6, caught by rules: 6. Over-triaged to emergency (other categories, errs on the safe side): 3.
- Life-safety (gas/CO/smoke/flood) keyword hits: 6. Prompt-injection patterns flagged: 0. Vendor spam ignored: 12.
- Emergencies always route to a human with the 911/leave-the-home script; the agent never triages beyond that.

## Weekly digest (Back-office agent, Level 0)

| Metric | Value |
|---|---|
| week | 2026-11-23 to 2026-11-29 |
| calls_excl_spam | 93 |
| missed_or_voicemail | 13 |
| missed_rate | 0.14 |
| callbacks_within_60min | 2 |
| jobs_completed | 38 |
| job_revenue_usd | 27028.15 |
| open_invoices | 91 |
| open_ar_usd | 80489.73 |
| invoices_over_45d | 35 |
| ar_over_45d_usd | 26307.06 |
| stockouts_last_60d | 3 |
| avg_paperwork_hours_per_tech | 7.0 |
| plans_renewing_30d_no_outreach | 28 |

Flags: Repeat stock-outs (3rd+ time, last 60 days): air_filter, capacitor, igniter | Tech paperwork averages 7.0 h/week (illustrative threshold 6 h)

## Sample drafts (pending approval)

**scheduling / appointment_reminder** to Perrin Dellinger via sms (send not before 2026-12-01 08:00; approver: CSR/dispatcher; rule: repair visit in 10h, stage day_before)

> Hi Perrin, I'm Buckeye Comfort's AI assistant; a person can step in any time. Quick reminder: your repair visit is Tue Dec 01, 8:00 AM. Reply C to confirm or R to reschedule, and please make sure someone 18+ is home and the unit is easy to reach. Reply STOP to opt out.

**front_desk / missed_call_textback** to Dana Hartwell via email (send not before 2026-12-01 08:00; approver: CSR/dispatcher; rule: missed/voicemail call 34h ago, no callback within 60 min)

> Sorry we missed your call - Buckeye Comfort | Hi Dana, sorry we missed your call on Sun Nov 29, 12:22 PM. I'm Buckeye Comfort's AI assistant; a person can step in any time. Tell me what's going on with your system and a good time for a call back, or reply CALL and the office will ring you.
> 
> -- Buckeye Comfort Heating & Cooling
> To stop these messages, reply STOP or call us at 614-555-0100.

**quote_followup / quote_followup** to Frank Dunmore via email (send not before 2026-12-01 08:00; approver: Estimator; rule: open quote, 30d old, 2 prior follow-ups)

> Checking in on your Buckeye Comfort quote | Hi Frank, I'm Buckeye Comfort's AI assistant; a person can step in any time. Last note from us on the quote from Nov 1. If your plans changed, no problem at all; just reply or call 614-555-0100 if we can help.
> 
> -- Buckeye Comfort Heating & Cooling
> To stop these messages, reply STOP or call us at 614-555-0100.

**collections / invoice_reminder** to Nolan Underhill via sms (send not before 2026-12-01 08:00; approver: Bookkeeper; rule: 24 days past due, reminder stage 2)

> Hi Nolan, I'm Buckeye Comfort's AI assistant; a person can step in any time. Invoice IV005247 for $100.30 (due Nov 6) still shows open on our end. If something looks off, or you'd like to talk through payment options, reply and a team member will call you. To pay: [PAYMENT_LINK] Reply STOP to opt out.

**reviews_renewals / plan_renewal** to Peter Linden via sms (send not before 2026-12-01 08:00; approver: Office manager; rule: plan due in 2d, no outreach yet, stage final)

> Hi Peter, I'm Buckeye Comfort's AI assistant; a person can step in any time. Your Basic maintenance plan renews Dec 2 ($299/yr). Renew here to keep your priority scheduling: [RENEWAL_LINK] Reply STOP to opt out.

**reviews_renewals / review_request** to Brent Yardley via email (send not before 2026-12-01 08:00; approver: Office manager; rule: job J005654 completed Nov 23, no prior ask)

> How did we do? | Hi Brent, I'm Buckeye Comfort's AI assistant; a person can step in any time. Thanks for choosing Buckeye Comfort. If you have a minute, an honest review helps neighbors find us: [REVIEW_LINK]. If anything wasn't right, reply here and a manager will call you.
> 
> -- Buckeye Comfort Heating & Cooling
> To stop these messages, reply STOP or call us at 614-555-0100.

## Method and limits

- Rule-based and deterministic; no LLM, no network, no randomness. The production agents add language understanding, but every rule above (consent, quiet hours, escalation, merge) stays in the orchestrator.
- 'Est. value' = gross at stake x a lift measured in the dummy data (or a labelled assumption). It is not a forecast or a promise.
- Full queue: `queue.csv` and `queue.json` (SAMPLE ON FICTIONAL DATA).
