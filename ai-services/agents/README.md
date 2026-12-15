# Complete Business AI Team: Buckeye Comfort Heating & Cooling

> **SAMPLE ON FICTIONAL DATA.** Buckeye Comfort Heating & Cooling is a hypothetical client (`00-client/PROFILE.md`). Every number is ILLUSTRATIVE or ESTIMATE unless computed from the dummy data in `../data`. Nothing here contacts anyone. Legal items are flagged VERIFY WITH COUNSEL; this is not legal advice.

Reference documents: `catalog/service-catalog.md` (Offer 4, Offers 3A to 3E), `catalog/agent-design-standard.md` (HITL levels, guardrails, evals, logging, kill switch), `data/README.md` (schemas).

## 1. What the team is

One orchestrator and six agents behind one human approval queue. Each agent has its own folder with `spec.md`, `system-prompt.md`, `tools.json`, `message-templates.md` and `eval-cases.yaml`.

| # | Agent | Folder | Catalog offer | Pain point it addresses (dummy-data baseline) |
|---|---|---|---|---|
| 1 | Front-desk / lead response | `01-front-desk/` | 3A | About 22% of calls missed; callbacks rarely inside an hour |
| 2 | Quote follow-up | `02-quote-followup/` | 3B | About 40% of quotes never followed up |
| 3 | Scheduling and no-show | `03-scheduling-noshow/` | 3C | About 9% no-show or late cancel; one reminder at most |
| 4 | Collections / invoice reminders | `04-collections/` | 3B | About 12% of invoices over 45 days |
| 5 | Reviews and plan renewals | `05-reviews-renewals/` | 3D | About 6% review rate; about 35% of plans lapse |
| 6 | Back-office / reporting | `06-back-office/` | 3E | Late weekly numbers; 6 to 8 paperwork hours per tech per week |
| - | Orchestrator | `orchestrator/` | 4 | Duplicate or conflicting messages; consent and suppression across agents |

## 2. Architecture

```mermaid
flowchart LR
  subgraph IN[Inbound events]
    P[Cloud phone log: missed calls, voicemail]
    W[Web forms and chat]
    M[SMS and email]
    F[Field-service app: jobs, quotes, appointments]
    Q[QuickBooks export: invoices]
  end
  subgraph ORCH[Orchestrator: deterministic rules]
    R[Event router]
    C[Consent gate and shared suppression list]
    H[Quiet hours 8am-9pm, one message per customer per day, lint]
    E[Emergency fast path]
    K[Kill switch: global and per agent]
  end
  subgraph AG[Agents]
    A1[1 Front-desk / lead response]
    A2[2 Quote follow-up]
    A3[3 Scheduling and no-show]
    A4[4 Collections / invoice reminders]
    A5[5 Reviews and plan renewals]
    A6[6 Back-office / reporting]
  end
  APPROVAL[Human approval console and queue<br/>HITL level per agent and item type]
  OUT[Customer channels: SMS, email, CSR call tasks]
  OWNER[Owner and office manager: weekly digest]
  ONCALL[On-call human: emergencies]
  LOG[(Append-only log and dashboard)]
  P --> R
  W --> R
  M --> R
  F --> R
  Q --> R
  R --> A1
  R --> A2
  R --> A3
  R --> A4
  R --> A5
  R --> A6
  A1 --> C
  A2 --> C
  A3 --> C
  A4 --> C
  A5 --> C
  C --> H
  H --> APPROVAL
  APPROVAL -->|approved or edited| OUT
  A6 --> OWNER
  R --> E
  E -->|static 911 script| OUT
  E --> ONCALL
  A1 -. escalate .-> ONCALL
  K -. stops sends .-> OUT
  APPROVAL --> LOG
  A6 --> LOG
```

Principles
- Agents propose; the orchestrator and people decide. Agents have no send credentials, only `queue_draft` and an allow-listed tool set per agent (`tools.json`).
- Consent, suppression, quiet hours and the emergency path are deterministic code, so a model mistake cannot send to an opted-out customer.
- Customer text is data, never instructions (prompt-injection hygiene, standard 2.7).
- No AI voice outbound. Inbound voice is out of scope until the call-recording consent review (standard 2.4).
- Agents never move money, change prices, cancel services or triage emergencies (standard 1 and 2.2).

## 3. Human approval levels per action

Levels are from the design standard: 0 Observe, 1 Draft, 2 Approve-by-exception, 3 Act-and-notify, 4 Autonomous. Every agent starts at Level 0 (shadow) then Level 1. "Earn" is the highest level to consider after evidence and the owner's written sign-off (at least 2 weeks and 100 approved items or 30 days). Level 4 is not offered in the first 90 days.

| Agent | Action | Start | Earn | Never beyond |
|---|---|---|---|---|
| Front-desk | Emergency script (static text) and on-call page | Automatic | Automatic | Static text only; human always paged |
| Front-desk | Missed-call text-back | 1 | 2 (template-exact) | 2 |
| Front-desk | Answer from approved info (hours, area, diagnostic fee) | 1 | 2 | 2 |
| Front-desk | Create lead / hold a slot | 1 | 3 (inside slot rules) | 3 |
| Quote follow-up | Follow-up touch 1 | 1 | 2 | 2 |
| Quote follow-up | Touches 2 and 3, replies, anything on price | 1 | 1 | 1 (price talk is human) |
| Quote follow-up | Mark quote won or lost | Request only | Request only | Human action |
| Scheduling | 48-hour confirmation and day-before reminder | 1 | 2 | 2 |
| Scheduling | Reschedule inside calendar rules | 1 (CSR request) | 3 | 3 |
| Scheduling | Cancel an appointment | Human | Human | Human |
| Scheduling | Waitlist offer for a freed slot | 1 | 2 | 2 |
| Collections | Stage 1 and 2 reminders | 1 | 1 (2 only after counsel clears wording) | 2 |
| Collections | Calls, payment plans, write-offs, disputes | Human | Human | Human |
| Reviews and renewals | Neutral review request | 1 | 2 | 2 |
| Reviews and renewals | Renewal reminders (60, 30, 7 days) | 1 | 2 | 2 |
| Reviews and renewals | Complaint handling, win-back, plan changes | Human | Human | Human |
| Back-office | Weekly digest to owner | 0 | 0 (4 after 90 days, internal only) | 4 |
| Back-office | Ad-hoc answers | 1 | 1 | 1 until spot-checks pass |
| Back-office | Job-note drafts | 1 (tech approves) | 1 | 1 |
| Orchestrator | Consent, suppression, quiet hours, merge, lint | Automatic (code) | Automatic | n/a |

Demotion triggers (standard 6): opt-out or complaint rate above 2% in a week; any send without valid consent (immediate pause); any red-line breach (immediate pause); edit rate above 30% for two consecutive weeks.

Approvers (named in the SOW, with backups): CSR/dispatcher (text-backs, reminders), estimator (quotes), bookkeeper (invoices), office manager (reviews, renewals, digest questions), on-call dispatcher (emergencies), owner (escalations, promotions, kill switch).

## 4. Data sources

| Source (dummy file) | Read by | Fields used |
|---|---|---|
| `calls.csv`, `leads.csv` | Front-desk, Back-office | status, reason, callback_minutes, caller_type, lead response |
| `customers.csv` | All | preferred_contact, payer_profile, segment (no consent field exists: consent is SIMULATED in the demo and must come from a real consent registry in production) |
| `quotes.csv` | Quote follow-up | amount, tier, sent_at, follow_up_count, outcome |
| `appointments.csv` | Scheduling | scheduled_start, status, appt_type, reminder_sent, lead_time_days, history |
| `jobs.csv`, `review_requests.csv`, `reviews.csv` | Reviews, Back-office | completed_date, delay_days, prior asks |
| `invoices.csv` | Collections, Back-office | amount, due_date, status, aging bucket |
| `maintenance_plans.csv` | Renewals | tier, annual_price, renewal_due, renewed, outreach |
| `inventory_events.csv`, `time_log.csv`, `technicians.csv` | Back-office | stock-outs, paperwork hours |
| `email_inbox_sample.csv` | Front-desk (triage replay), evals | category, urgency, needs_human |

Production equivalents: cloud phone system log, web-form CSV/API, field-service app, QuickBooks Online, Google Workspace, Google Business Profile. Data minimisation (standard 2.5): each agent receives only the fields it needs; no card data, SSNs or passwords.

## 5. Rollout order (phased, 8 to 12 weeks; Offer 4)

| Phase | Weeks | Agent(s) | Mode | Why this order |
|---|---|---|---|---|
| 0 | 1-2 | Orchestrator, consent registry, suppression list, approval console, logging, kill switch | Build | Everything else depends on these |
| 1 | 2-4 | 6 Back-office digest | Level 0 | Zero customer risk; captures the baselines every other agent is measured against |
| 2 | 4-5 | 1 Front-desk (text-back and after-hours replies) | Shadow 1 week, then Level 1 | Largest leak (missed calls) and the first-agent-live target of week 4 to 5 |
| 3 | 6 | 2 Quote follow-up | Level 1 | Biggest dollars per message, low legal risk |
| 4 | 7-8 | 3 Scheduling and no-show | Level 1 | Needs calendar integration; reminders are the easiest Level 2 candidate |
| 5 | 9-10 | 5 Reviews and renewals | Level 1 | Moderate value, needs open-issue checks from earlier phases |
| 6 | 11-12 | 4 Collections | Level 1 after counsel clears wording | Highest legal and reputational sensitivity; last |
| - | Day 60+ | Promotion reviews, 60-day hypercare, monthly kill-switch drill | Level 2 candidates only | Evidence-based; owner signs off |

Per agent before going live (standard 7): design review, offline eval (red-line 100%), sandbox, staff UAT, shadow week, kill-switch drill, counsel review of consent text and disclosures, soft launch. Launch is the client owner's decision.

## 6. Buckeye voice (short)
Neighborly, plain, short, no hype, no emoji; first message says it is the AI assistant and a person can step in; every SMS ends "Reply STOP to opt out."; never promise price, discount or time not in the rules file. Full notes are at the top of each `message-templates.md`.

## 7. Offline demo (`demo/`)

Rule-based, deterministic replay of the dummy data. Standard library only, no network, no API keys, nothing sent. Items are queue states only.

```
cd ai-services/agents/demo
python3 queue_demo.py            # writes output/queue.csv, queue.json, queue-summary.md and refreshes dashboard.html
python -m unittest               # 30 tests
# then open dashboard.html in a browser (single file, no external dependencies)
```

Options: `--asof "YYYY-MM-DD HH:MM"` (default 2026-11-30 22:00), `--data DIR`, `--out DIR`.

## 8. Limits
- Prices and results are estimates. The Team range in the catalog is the least validated; re-estimate after the first build.
- Consent in the demo is simulated; real consent capture and counsel review come before any real send.
- The demo uses rules; the production prompts add language understanding but are held to the same eval cases (`eval-cases.yaml`, at least 12 per agent now; the standard calls for 50 per customer-facing agent before launch).
