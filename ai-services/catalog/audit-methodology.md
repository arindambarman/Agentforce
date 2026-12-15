# AI Readiness Audit: Methodology

Used for Offer 1. Everything here is the seller's working method, not a certified framework. Scores are judgement-based and must be explained. Example numbers are ILLUSTRATIVE. The Buckeye Comfort Heating & Cooling client is HYPOTHETICAL (fictional) wherever it appears.

## 1. Process (exact steps)

| Day | Step | Output |
|---|---|---|
| 0 (pre-kickoff) | Signed SOW and mutual NDA; confirm data-sharing method; send data request list and pre-read | Signed docs, access plan |
| 1 | 60-90 min kickoff with owner: goals, constraints, 30-question questionnaire (section 3) | Notes, goal statement |
| 1-2 | Client sends data (section 4). Seller logs what arrived, what is missing, quality issues | Data inventory |
| 2-4 | 30-45 min interviews with 3-5 staff (front desk, field/ops, finance/admin, one frontline skeptic). Shadow one real workflow for 1-2 hours if possible | Interview notes, process maps |
| 3-5 | Baseline metrics from data (missed calls, response time, quote follow-up, no-shows, receivables, etc.). Flag any figure as "client-reported" or "computed from data" | Baseline sheet |
| 5-6 | Score six dimensions (section 2); build long list of opportunities (aim for 10-20); rank (section 5) | Scorecard, ranked list |
| 6-7 | Risk review: privacy, consent, regulated content, vendor terms. List items for counsel. Draft ROI for top 3 with low/base/high cases | Risk register, ROI sheet |
| 7-9 | Write report (section 6); internal check that every number has a source or label | Draft report |
| 9-10 | 60-min readout; capture decisions; send fixed-price quote for next step | Final report, quote |

Rules:
- No tool changes in the client's systems during the audit. Read-only access only.
- Label every number: CLIENT-REPORTED, COMPUTED FROM DATA, ASSUMPTION, or ESTIMATE.
- If data is too poor to baseline, say so and make "fix the data" an opportunity rather than guessing.
- Recommend NOT automating when the case is weak. Honest "no" findings build trust.

## 2. Scoring rubric

Score each dimension 1-5 (1 = major gap, 5 = strong). Record evidence for each score. Weighted total is out of 100.

| Dimension | Weight | What it measures |
|---|---|---|
| Workflow | 20% | Are processes defined, repeatable, and owned? |
| Data readiness | 20% | Is the data accessible, reasonably clean, and structured? |
| Tools | 15% | Do current systems have APIs/exports, and can they integrate? |
| People | 15% | Sponsor, capacity, and openness to change |
| Risk | 15% | Exposure from regulated data, customer-facing automation, consent (5 = low risk/controls in place) |
| Value | 15% | Size of identifiable, measurable pain |

Weighted score = sum of (score / 5 x weight).

### Anchors

**Workflow**
- 1: Tribal knowledge, differs by person, no owner.
- 3: Main steps known, some written SOPs, inconsistent in practice.
- 5: Documented, owned, measured, followed.

**Data readiness**
- 1: Paper or memory; no exports.
- 3: Data in software but with gaps/duplicates; exports possible (CSV).
- 5: Clean, consistent IDs, API access, history of 12+ months.

**Tools**
- 1: No software or locked systems with no export/API.
- 3: Mainstream SaaS with CSV export; limited API.
- 5: Modern stack with documented APIs, webhooks, admin access available.

**People**
- 1: Owner disengaged or staff hostile; no capacity.
- 3: Owner supportive, staff neutral, one champion with limited time.
- 5: Active sponsor, named approvers, staff involved, time allocated.

**Risk (higher = safer)**
- 1: Sensitive data (health, financial) flowing to consumer AI tools, no policies, wants unattended customer messaging.
- 3: Some personal data, basic policies, human review feasible.
- 5: Low-sensitivity data, policies exist, human approval planned.

**Value**
- 1: Pain unquantified or trivial.
- 3: Pain evident; value estimated with big error bars.
- 5: Pain quantified from data; payback clearly under 12 months in the base case (assumption).

### Interpretation (guidance, not guarantees)

| Weighted total | Reading | Typical next step |
|---|---|---|
| 0-39 | Not ready | Foundations first: data hygiene, SOPs, policy workshop |
| 40-59 | Partly ready | Quick-Win Sprint on 1-2 items |
| 60-79 | Ready | Agent Package(s) with HITL Level 1-2 |
| 80-100 | Strong | Agent Package or Team; consider retainer |

Override rule: a Risk score of 1 or 2 blocks customer-facing automation until controls exist, regardless of total.

## 3. Discovery questionnaire (30 questions)

**A. Business and goals (1-5)**
1. What does the business sell, to whom, and how do customers usually find you?
2. What are your top three goals for the next 12 months?
3. Where do you feel you lose the most money or time today?
4. Which months or seasons are busiest, and what breaks at peak?
5. What have you already tried with software or AI, and what happened?

**B. Workflow (6-12)**
6. Walk me through what happens from first enquiry to paid invoice.
7. Who answers phones, texts, web forms and email, and when are they not covered?
8. How quickly do new enquiries get a first response? How do you know?
9. What happens to a quote after it is sent? Who follows up and when?
10. How do you handle scheduling, reminders, cancellations and no-shows?
11. How are invoices sent and chased? Who decides when to escalate?
12. What repetitive tasks do staff complain about most?

**C. Data and tools (13-19)**
13. List every software tool you use (phone, CRM, accounting, scheduling, email, reviews, spreadsheets).
14. Which one is the "source of truth" for customers? For jobs? For money?
15. Can you export data from each tool? In what format?
16. How many customer records do you have, and how complete are phone, email and address fields?
17. Do you record calls or keep chat/email history? How long?
18. Where are your SOPs, price lists and manuals kept?
19. Who has admin access to each system?

**D. People (20-24)**
20. Who would own an AI project day to day, and how many hours a week can they give?
21. How do staff feel about AI? Any concerns about jobs?
22. Does anyone already use ChatGPT or similar for work? For what? With what data?
23. Who must approve customer-facing messages?
24. What training have staff had on tools in the past, and how did it go?

**E. Risk and compliance (25-28)**
25. What sensitive data do you hold (health, payment cards, IDs, minors' data, financial)?
26. Do you have written consent for texts, calls and email marketing? How is opt-out handled? (VERIFY WITH COUNSEL: TCPA/CAN-SPAM and state rules.)
27. Do you record calls, and do you announce it? Do you serve customers in all-party-consent states? (VERIFY WITH COUNSEL.)
28. Do you have a privacy policy, vendor agreements (BAA if health data), and cyber insurance? Any past complaints or incidents?

**F. Value and constraints (29-30)**
29. If one thing improved by 20% this year, what should it be, and what is that worth to you?
30. What budget, timeline and non-negotiables (never automate X, never say Y) should I respect?

## 4. Data request list

Ask for read-only exports, redacted where possible. Ranges are the last 12 months unless stated. Share via an agreed secure method (not plain email attachments for personal data; VERIFY WITH COUNSEL for sensitive data).

| # | Item | Format | Used for |
|---|---|---|---|
| 1 | Call log: timestamp, direction, duration, answered/missed, caller number (hash or last 4 digits ok) | CSV | Missed-call rate, response time |
| 2 | Web form / lead list with timestamp and source | CSV | Lead volume, response speed |
| 3 | Quotes: ID, date, amount, status, follow-up dates | CSV | Quote follow-up and close rate |
| 4 | Jobs/appointments: booked date, status (completed/no-show/cancelled), type, tech | CSV | No-show rate, utilisation |
| 5 | Invoices: date, amount, due date, paid date | CSV | Ageing, DSO |
| 6 | Customer list with plan/membership start and end dates | CSV | Renewal/lapse rate |
| 7 | Review export or counts by month (Google, Facebook) | CSV/screenshot | Review rate |
| 8 | Sample of 20 anonymised emails or chat threads, 10 calls or transcripts (if recorded and lawful) | Files | Tone, common questions |
| 9 | SOPs, price list, FAQ, policy documents | PDF/Docs | Knowledge assistant feasibility |
| 10 | Staff time estimate or timesheet snippet for admin work (2 weeks) | Sheet | Admin hours baseline |
| 11 | Inventory/stock-out log (if relevant) | CSV | Back-office reporting use cases |
| 12 | Org chart, role list, software list with admin owner | Doc | People and tools scoring |
| 13 | Existing privacy policy, consent wording, vendor contracts for key tools | PDF | Risk review |

Do NOT request: payment card numbers, government IDs, passwords, or full medical records. Use API keys only in later build phases, never during the audit.

## 5. Ranking opportunities: value / effort / risk

Score each candidate opportunity 1-5 on three axes, using these definitions.

- **Value (V):** 1 = under USD 2k/yr, 2 = 2-6k, 3 = 6-15k, 4 = 15-40k, 5 = over 40k annual benefit (revenue gained at margin plus cost saved, base case). Bands are an assumption; rescale for client size.
- **Effort (E):** 1 = under 20 hours, 2 = 20-40, 3 = 40-80, 4 = 80-150, 5 = over 150 hours or heavy integration.
- **Risk (R):** 1 = internal only, no personal data; 2 = internal with personal data; 3 = customer-facing with human approval; 4 = customer-facing, regulated channel (SMS/voice) or sensitive data; 5 = unattended, regulated advice area.

**Priority score = (V x 3) - (E x 1.5) - (R x 1.5) + confidence bonus**
where confidence bonus = +2 if baseline computed from data, +1 if client-reported, 0 if assumed. These weights are the seller's own convention; tune them as evidence accumulates.

Worked ILLUSTRATIVE example (hypothetical Buckeye Comfort, numbers invented for practice):
- Missed-call follow-up: V4, E2, R4, data-based (+2): 12 - 3 - 6 + 2 = 5.0
- Quote follow-up: V4, E2, R3, data-based (+2): 12 - 3 - 4.5 + 2 = 6.5
- Review requests: V3, E2, R3, client-reported (+1): 9 - 3 - 4.5 + 1 = 2.5

Then classify:
- **Do now:** high score, effort at most 3, risk at most 3.
- **Do next, with controls:** high value but risk 4+ (needs consent setup, counsel, HITL Level 1).
- **Foundation first:** blocked by data/tool/people gaps.
- **Park/Decline:** low value or risk outweighs benefit. Say so explicitly.

Recommend at most 3 opportunities in the 90-day roadmap.

## 6. Audit report outline

1. **Cover and one-page executive summary:** readiness score, top 3 recommendations, expected value range (labelled estimate), investment, decision needed.
2. **Scope and method:** what was reviewed, interviews held, data received, limitations.
3. **Business snapshot:** goals, volumes, seasonality (client-reported vs. computed).
4. **Baseline metrics:** table with source label per figure.
5. **Readiness scorecard:** six dimensions, scores with evidence, weighted total, chart.
6. **Workflow findings:** process maps, pain points with examples.
7. **Data and tools findings:** inventory, quality issues, integration options.
8. **People findings:** sponsor, capacity, training needs.
9. **Risk and compliance register:** each item with severity, mitigation, and "VERIFY WITH COUNSEL" flags (TCPA, call-recording consent, state privacy laws, HIPAA/PCI if applicable, platform/review policies).
10. **Opportunity long list and ranking:** V/E/R scores and classification.
11. **Top 3 recommendations:** for each: description, who is affected, HITL level, data needed, ROI low/base/high with formulas and assumptions, success measures.
12. **Not recommended now:** items parked and why.
13. **90-day roadmap:** milestones, owners, dependencies.
14. **Investment options:** fixed-price quote referencing the catalog, plus third-party running costs.
15. **Appendices:** questionnaire answers, data inventory, assumptions list, glossary, disclaimer (not legal, financial or tax advice; no guaranteed results).
