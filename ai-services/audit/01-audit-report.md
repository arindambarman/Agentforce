> **SAMPLE AUDIT ON FICTIONAL DATA.** Buckeye Comfort Heating & Cooling is a hypothetical client. Every number is computed from synthetic CSVs or labelled ESTIMATE / ASSUMPTION. Not a real case study. Not legal, financial or tax advice; no guaranteed results.

# AI Readiness Audit: Buckeye Comfort Heating & Cooling (HYPOTHETICAL)

Window analysed: 2025-01-01 to 2026-11-30 (23 months). AR as of 2026-11-30. Method: `catalog/audit-methodology.md`. All metrics come from `audit/analysis/audit_metrics.py` (`python3 -I`, pandas), written to `03-findings-tables.csv`. Charts from `audit/analysis/make_charts.py` (matplotlib is not installed, so charts are hand-built SVG).

Label key: **[DATA]** computed from the CSVs; **[ASSUMPTION]** my input; **[ESTIMATE]** derived from data plus assumptions.

## 1. Executive summary

- **Readiness score: 66 / 100 ("Ready", Agent Packages at Human-in-the-Loop Level 1-2).** Provisional: no owner questionnaire or staff interviews were done, so Workflow, People and Risk scores rest on the client profile and the data only.
- **Top 3 recommendations (90-day cap):** (1) quote follow-up agent, (2) tech paperwork / notes assistant (internal), (3) missed-call text-back and web-chat lead response, started only after SMS consent setup.
- **Value, base case, annual, ESTIMATE:** about USD 120k of contribution/capacity for the top 3 (low about 58k, high about 229k), against an indicative first-year cost of USD 20k-47k (catalog price bands, ESTIMATE). Payback in the base case is well under 12 months, but every dollar figure depends on the assumptions in section 9.
- **Decision needed:** approve the quote follow-up agent first (largest, safest value), and sign off SMS/consent counsel review for the lead-response agent.
- **Two fixes need no AI:** parts par-levels for the 3 repeat stock-out parts, and a second/third appointment reminder in the field app.

## 2. Scope and method

Reviewed: 15 CSV exports (calls, leads, customers, appointments, jobs, quotes, invoices, plans, reviews, requests, technicians, time log, inventory, weather, 150-message inbox sample). Interviews held: none (SAMPLE). Limitations: synthetic data; `labor_hours` for installs are crew hours; time-log splits other than on-site hours are modelled, so paperwork hours are indicative; lead-response vs booking is confounded by lead source; no margin data exists, so margin is an ASSUMPTION (35%).

## 3. Business snapshot [DATA]

| Item | Value | Script section |
|---|---|---|
| Job revenue 2025 | USD 2,630,671 (profile said about 2.6M) | `rev` |
| Mix 2025 | repair 53.4%, install 40.6%, maintenance 6.0% (profile: 45/35/15) | `rev_mix2025` |
| Volumes | 14,428 calls, 2,669 leads, 7,114 appointments, 5,700 jobs, 756 quotes | `calls`, `leads` |
| Seasonality | busiest month 1,199 calls (Jul 2025) vs quietest 333 (Apr 2026); peak months average 1.92x shoulder | `season` |
| Weather | 20 events; about 1.8x calls per day on event days (month-matched) | `weather` |

Chart: `charts/04-monthly-call-volume.svg`.

## 4. Readiness scorecard (6-dimension rubric)

| Dimension | Weight | Score | Points | Justification |
|---|---|---|---|---|
| Workflow | 20% | 2 | 8 | Processes are informal: one reminder text, manual review asks (request rate ranges 8% to 52% by tech), 40% of quotes never followed up, 72% of renewals with no outreach. Tribal-knowledge pattern; nobody owns follow-up. |
| Data readiness | 20% | 4 | 16 | 23 months, consistent IDs, zero orphan keys, exportable from field app/QuickBooks. Gaps: time-log splits partly self-reported, no margin, no call outcome beyond status. |
| Tools | 15% | 3 | 9 | QuickBooks Online, Google Workspace, cloud phone with call logs: mainstream SaaS with exports, limited API for the basic field-service app (to verify). |
| People | 15% | 3 | 9 | PROVISIONAL. Owner-operated and assumed supportive; no champion or time allocation confirmed; 16 staff. |
| Risk (higher = safer) | 15% | 3 | 9 | PROVISIONAL. Consumer data (names, phones, addresses) and card/ACH payments in QuickBooks; SMS and call-recording consent unverified; human approval is feasible. No score of 1-2, so the override rule does not block. |
| Value | 15% | 5 | 15 | Pain is quantified from the data in five areas; base-case payback is under 12 months (assumption). |
| **Total** | 100% | | **66** | Reading: Ready (60-79). Weighted = sum(score/5 x weight). |

Chart: `charts/06-readiness-scorecard.svg`.

## 5. Findings (each with its source)

### F1. Missed calls: 22.0%, concentrated outside weekday daytime [DATA]
- 3,174 of 14,428 calls missed or voicemail. Weekday 8am-5pm: 13.3%; all other times: 38.1%. 60.7% of missed calls fall outside weekday 8-5. Sat 34.1%, Sun 44.2%. Worst hours: 21:00 (59%), 22:00 (57%), 18:00 (46%).
- Season: Jun-Aug 23.5%, Dec-Feb 23.4%, shoulder 19.5%. Weekday 8-12 in peak months 19.9% vs 10.3% other months (peak-morning overflow).
- Callbacks: only **9.2%** of missed calls got a callback within 60 minutes; **32.0% got none**; median callback when made 720 minutes (12 hours). 2,881 missed calls had no or a slow (over 60 min) callback, about 1,500 per year. 290 missed calls came from new callers (243 slow/none).
- Source: `calls`, `calls_hour`, `calls_dow`, `calls_season`, `callbacks`, `mcalls` sections; chart `01-missed-call-rate-by-hour.svg`.

### F2. Quote follow-up gap: 39.9% never followed up; fast follow-up wins about 2x [DATA]
- 302 of 756 quotes had no follow-up. Win rate (decided quotes): within 48h **44.0%** (n=266), after 48h 23.2% (n=155), never 21.3% (n=286). Ratio 48h vs never: 2.06x.
- Dollars: never-followed quotes not won (lost plus open) total **USD 2,374,000** across 241 quotes (23 months). If never-followed quotes had converted at the 48h rate, upside is about USD 640k over 23 months (the high case below).
- Caveat: association, not proof. Salespeople may follow up on warmer prospects. Test with a controlled rollout.
- Source: `quotes`, `quotes_roi`; chart `02-quote-win-rate-by-followup.svg`.

### F3. No-shows and late cancels: 9.0%; reminders matter [DATA]
- 638 of 7,094 appointments that reached their date (no-show 5.9%, late cancel 3.1%).
- With no reminder 21.5% (n=998) vs reminder sent 8.4% (n=4,845); the gap (13.1 points) persists within estimate, maintenance and repair visit types. Estimates 14.4% and maintenance 14.5% vs repair 5.7%. Lead time over 7 days: 13.9% vs 7.9%.
- Source: `appts`, `appts_reminder`, `appts_type_x_reminder`; chart `03-no-show-rate-by-reminder.svg`.

### F4. Receivables: 12.0% of invoices over 45 days; a few payers drive it [DATA]
- 684 of 5,700 invoices took over 45 days (paid late, or unpaid and older than 45 days); that is 18.8% of billed dollars. Open AR 2026-11-30: USD 80,490, of which USD 26,307 is over 45 days; 45 invoices (USD 47,238) written off.
- Payer profile: chronic_late customers (12) are over 45 days on 69% of invoices (mean 85 days) vs 8.8% for normal payers. Commercial-light customers 26.2% vs residential 10.0%.
- Repeat late payers (at least 5 invoices, at least 40% late, at least 4 late): 12 customers, 8 of them commercial-light, producing 24.7% of all over-45 invoices. Looser rule (without the 4-late floor): 31 customers, 31.3%.
- Source: `ar`, `ar_payer`, `ar_bucket`; chart `05-ar-aging-unpaid.svg`.

### F5. Maintenance plan renewals: 34.2% lapse, almost all with no outreach [DATA]
- 404 terms with a decided renewal; 138 lapsed (34.2%); 429 still pending (excluded). Lapse rate 43.5% with no outreach (n=292) vs 9.8% with outreach (n=112). **92.0%** of lapses had no outreach. Lapsed plan fees: USD 54,762 over the window (average plan USD 382).

### F6. Reviews: 6.0% of jobs, rating 4.60 [DATA]
- 342 reviews on 5,700 jobs; average 4.60 (5-star 76%). Requests were sent on 25.7% of jobs, 22.3% of requests became a review; jobs never asked got a review 0.35% of the time. Request rate varies 7.6% to 51.5% by tech. Ratings are good, so more asks carry little reputational risk.

### F7. Technician paperwork: 7.2 hours per tech per week [DATA, partly modelled]
- Average 7.23 h (6-8 h range), 17.4% of logged hours; parts runs add 3.8 h. For 6 techs: about 2,255 paperwork hours/year costing about **USD 82.7k** at hourly_cost (avg USD 36.83). Average overtime 5.1 h/tech/week. Caveat: non-on-site splits are modelled, so confirm by a two-week time study.

### F8. Parts stock-outs: 62 events, 8 parts, repeat offenders [DATA]
- Capacitor 13, igniter 11, air filter 9 (top 3 = 53%). Average restock delay 6.3 days. 281 jobs delayed (7.3% of repair jobs), average 5.0 days added, USD 218,856 of revenue delayed (not lost). Parts-run time in stock-out weeks 4.3 vs 2.6 h.
- Fix is inventory discipline, not AI.

### F9. Seasonality and weather [DATA]
- Peak/trough month ratio 3.4x. Event days average 46.5 calls per day vs 18.6 other days; month-matched lift about 1.8x. Miss rate on event days 24.1% vs 21.6%, so the office does not absorb spikes more badly per call, but absolute missed volume is far higher.

### F10. Email sample: 150 messages [DATA, small sample]
- service_request 20.0%, reschedule_cancel 14.7%, billing_question 12.0%, quote_request 12.0%, plan_renewal 8.0%, vendor_spam 8.0%, complaint 6.7%, praise 6.7%, parts_warranty 5.3%, emergency 4.0%, job_inquiry 2.7%. 59.3% arrive after hours; 10.7% need a human (all complaints and emergencies). Routine categories 66.7%.

## 6. Data and tools findings

Data is the strongest area: consistent IDs, 23 months, no orphan keys. Gaps: no cost/margin data; phone numbers are not unique in the customer table (shared 555-01xx block, a synthetic artefact); call outcome lacks reason codes. Integration: field-service app API unverified (VERIFY), QuickBooks Online has a documented API, Google Workspace and phone logs export. Fix-the-data opportunity: capture quote follow-up and reminder events in one system.

## 7. Opportunity long list and ranking

Priority = 3V - 1.5E - 1.5R + confidence bonus (+2 computed from data, +1 sample or client-reported, 0 assumed). Value bands use the base-case annual benefit after the 35% margin where revenue-based [ESTIMATE].

| # | Opportunity | Base annual benefit (ESTIMATE) | V | E | R | Conf | Score | Class |
|---|---|---|---|---|---|---|---|---|
| 1 | Quote follow-up agent (drafts, 48h cadence) | USD 58k | 5 | 2 | 3 | +2 | 9.5 | Do now |
| 2 | Tech paperwork/notes assistant (internal) | USD 25k | 4 | 3 | 2 | +2 | 6.5 | Do now |
| 3 | Parts par-level reorder rules (no AI) | USD 5k (assumed, delayed revenue not lost) | 2 | 1 | 1 | +2 | 5.0 | Do now (non-AI) |
| 4 | Seasonal/weather capacity forecast | n/a, assumed | 3 | 3 | 1 | +2 | 5.0 | Foundation first (staffing decision) |
| 5 | Missed-call text-back + web chat lead response | USD 37k | 4 | 3 | 4 | +2 | 3.5 | Do next, with controls |
| 6 | Overdue invoice reminders and late-payer flags | USD 6k | 3 | 2 | 4 | +2 | 2.0 | Do next, with counsel |
| 7 | Appointment reminders (rules, not AI) | USD 4k | 2 | 1 | 4 | +2 | 0.5 | Do now via field app, consent check |
| 8 | Plan renewal outreach | USD 3.5k (fees only) | 2 | 2 | 3 | +2 | 0.5 | Bundle with 1 |
| 9 | Review requests after good jobs | unquantified | 2 | 1 | 3 | 0 | 0.0 | Park (do manually, consistently) |
| 10 | Email triage and drafts | small | 2 | 2 | 3 | +1 | -0.5 | Park |
| 11 | Voice AI answering line | possibly large | 4 | 4 | 5 | 0 | -1.5 | Decline for now |
| 12 | Auto-pricing or auto-dispatch | n/a | 3 | 5 | 5 | 0 | -6.0 | Decline |

Item 4 and 3 values are assumptions with limited data support; item 3 benefit is a placeholder.

## 8. Top 3 recommendations

1. **Quote follow-up agent (catalog 3B quote part).** Affects the estimator and office manager. HITL Level 1 (drafts for approval). Data: quotes, customer contact preferences. Success: share of quotes followed up within 48h from 37% to over 80%; win rate tracked monthly.
2. **Tech paperwork assistant (catalog 3E adapted).** Techs dictate notes; assistant drafts job notes and invoice lines; tech approves. Internal only. Success: paperwork hours per tech-week from 7.2 toward 5.
3. **Lead-response agent for missed calls, web and chat (catalog 3A, no voice).** Text-back to missed callers within minutes with human approval for anything beyond a holding message; emergencies escalate to the on-call human. Starts only after consent language is approved by counsel (VERIFY WITH COUNSEL: TCPA, state rules).

## 9. ROI: low / base / high (all ESTIMATES)

Annualised over 23 months; margin 35% of revenue [ASSUMPTION; the data has no labour cost, and parts-only gross margin is 64.7%].

| Opportunity | Formula | Low | Base | High |
|---|---|---|---|---|
| Quote follow-up | unfollowed decided quotes (286) x gap closed x (48h win 44.0% - never 21.3%) x avg quote USD 9,877, per year, x 35% | gap 25%: rev 83k, margin **29k** | gap 50%: rev 167k, margin **58k** | gap 100%: rev 334k, margin **117k** |
| Lead response | slow/no-callback missed calls per year (about 1,503) x recovered x converted x avg repair job USD 708, x 35% | 15% x 30%: rev 48k, margin **17k** | 25% x 40%: rev 106k, margin **37k** | 40% x 50%: rev 213k, margin **75k** |
| Paperwork | 2,255 h/yr x reduction x USD 36.83 | 15%: **12k** (338 h) | 30%: **25k** (677 h) | 45%: **37k** (1,015 h) |
| **Top 3 total** | | **about 58k** | **about 120k** | **about 229k** |
| Overdue invoices (not in top 3) | written-off USD 24.6k/yr x recovered | 10%: 2.5k | 25%: 6.2k | 40%: 9.9k |
| Reminders | 998 unreminded appts: gap 13.1 pts, x closed x lost-revenue share x USD 708, x 35% | 1.3k | 4.2k | 9.5k |
| Plan renewals | outreach gap 33.7 pts x unreached 292 terms per 1.9 yrs, x USD 382, x 35% | 1.7k | 3.5k | 6.9k |

Paperwork value is capacity (hours returned to billable work or overtime), not cash, unless hours are redeployed.

Costs (ESTIMATE from catalog bands): first-year build plus 12 months of run fees for the three agents roughly USD 20k-47k plus usage fees; audit fee USD 1,500-3,500 credited if signed within 30 days. Base-case return is several multiples of cost, but the quote and lead-response figures could fall to the low case or below if assumptions fail.

## 10. 30-60-90 roadmap

| Window | Milestones | Owner | Dependency |
|---|---|---|---|
| Days 0-30 | Read-out and decisions; set up quote tracking baseline; par-level rules for capacitor, igniter, air filter; 2-week tech time study; confirm field-app API; counsel review of SMS consent and call-recording notices | Owner, office manager, counsel | Admin access, approver named |
| Days 31-60 | Build and test quote follow-up agent in shadow mode (drafts only); start tech notes pilot with 2 techs; add second reminder via field app | Estimator, 2 techs | Approved message wording |
| Days 61-90 | Launch quote agent (Level 1); lead-response text-back pilot on after-hours only, if consent signed off; measure 30-day baseline vs after | Office manager | Counsel sign-off |

Maximum 3 AI opportunities in the 90 days, per the methodology.

## 11. Risks and compliance register

| Risk | Severity | Mitigation | Flag |
|---|---|---|---|
| Texting missed callers or quote prospects without documented consent | High | Opt-in capture, opt-out handling, quiet hours, template review | VERIFY WITH COUNSEL (TCPA, state rules) |
| Call recording or AI voice disclosure (Ohio is one-party, but customers may call from all-party states) | Medium | No voice agent now; disclosure wording if added | VERIFY WITH COUNSEL |
| Debt-collection style messaging on overdue invoices | Medium | Friendly first-party reminders only, human approval, no threats | VERIFY WITH COUNSEL |
| Personal data in consumer AI tools | Medium | Business-tier tools with data terms; no card data in prompts | Vendor terms review |
| Review gating or incentives | Medium | Ask all customers; no incentive for positive ratings | Platform policy (Google) review |
| Wrong answers on emergencies (gas, CO) | High | Keyword escalation to a human, never advise on safety | Human-in-the-loop required |
| Payment card handling | Medium | Keep payments in QuickBooks; agents never see card numbers | PCI scope check |
| Vendor, staff acceptance | Medium | Staff involvement, kill switch, logging | |

## 12. What NOT to automate

- Emergency triage and safety advice (gas smell, carbon monoxide): human only; the 4.0% emergency emails and all complaints (6.7%) need a person.
- Unattended outbound texts or calls with no consent record.
- Collections escalation, payment-plan negotiation or write-off decisions.
- Pricing and discounting decisions on replacement quotes (drafts only).
- Voice AI answering line for now (risk 5; consent and recording issues; value unproven).
- Review requests that screen for happy customers only.
- Replacing the estimator's in-home sales conversation.

## 13. Investment options (ESTIMATE, catalog bands)

Audit USD 1,500-3,500 (credited). Option A: quote agent USD 3,000-6,500 build plus USD 250-600/month. Option B: A plus lead response USD 3,500-7,500 build plus 300-800/month (bundle discount 10-20%, assumption). Option C: add the tech notes assistant (3E, USD 3,500-8,000). Tool and usage fees extra.

## 14. Assumptions list

Margin 35%; gap-closed shares 25/50/100%; lost-revenue share of avoided no-shows 30/50/70%; paperwork reduction 15/30/45%; recovery and conversion of missed calls 15/25/40% and 30/40/50%; target review rate 10/15/20%; data window repeats annually.

## 15. Glossary and disclaimer

HITL = human in the loop. AR = accounts receivable. Over 45 days = days to payment, or to 2026-11-30 if unpaid. This is a sample on fictional data and not legal, financial or tax advice.
