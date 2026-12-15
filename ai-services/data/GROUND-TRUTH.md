# GROUND TRUTH (hidden answer key for QA): Buckeye Comfort Heating & Cooling (FICTIONAL)

Do not share with prospects. Every value below is computed from the generated CSVs by `verify_and_ground_truth.py`; none is typed by hand.
All figures are ILLUSTRATIVE (computed from dummy data). Window: 2025-01-01 to 2026-11-30; AR as of 2026-11-30.

## Verification summary

| Check | Result |
|---|---|
| Missed call rate 20-24% | PASS |
| Callback within 60 min under 20% of missed | PASS |
| Never-followed quotes 38-42% | PASS |
| 48h follow-up win rate 1.7x-2.4x the rest | PASS |
| No-show + late cancel 8-10% | PASS |
| Invoices >45 days 11-13% | PASS |
| Plan lapse 33-37% | PASS |
| Lapses without outreach >= 80% | PASS |
| Review rate 5.5-6.5% | PASS |
| Average rating 4.55-4.65 | PASS |
| Paperwork 6-8 h/tech/week avg | PASS |
| Repeated stock-outs (every top part >= 5 events) | PASS |
| Seasonal ratio peak/shoulder calls >= 1.3 | PASS |
| Foreign keys consistent | PASS |
| Primary keys unique | PASS |
| Temporal sanity | PASS |
| Phones 555-01xx and emails example.com | PASS |

### Foreign key checks

| Child column | Parent | Non-null refs | Orphans |
|---|---|---|---|
| calls.customer_id | customers | 12650 | 0 |
| calls.lead_id | leads | 1189 | 0 |
| leads.customer_id | customers | 951 | 0 |
| leads.call_id | calls | 1189 | 0 |
| customers.lead_id | leads | 951 | 0 |
| appointments.customer_id | customers | 7114 | 0 |
| appointments.lead_id | leads | 951 | 0 |
| appointments.tech_id | technicians | 7114 | 0 |
| appointments.plan_id | maintenance_plans | 1015 | 0 |
| appointments.quote_id | quotes | 970 | 0 |
| jobs.appointment_id | appointments | 5700 | 0 |
| jobs.customer_id | customers | 5700 | 0 |
| jobs.tech_id | technicians | 5700 | 0 |
| jobs.inventory_event_id | inventory_events | 281 | 0 |
| jobs.quote_id | quotes | 209 | 0 |
| jobs.plan_id | maintenance_plans | 851 | 0 |
| quotes.customer_id | customers | 756 | 0 |
| quotes.appointment_id | appointments | 756 | 0 |
| quotes.salesperson_tech_id | technicians | 756 | 0 |
| quotes.install_job_id | jobs | 209 | 0 |
| invoices.job_id | jobs | 5700 | 0 |
| invoices.customer_id | customers | 5700 | 0 |
| maintenance_plans.customer_id | customers | 833 | 0 |
| reviews.job_id | jobs | 342 | 0 |
| reviews.customer_id | customers | 342 | 0 |
| reviews.tech_id | technicians | 342 | 0 |
| reviews.request_id | review_requests | 327 | 0 |
| review_requests.job_id | jobs | 1467 | 0 |
| review_requests.customer_id | customers | 1467 | 0 |
| review_requests.sent_by_tech_id | technicians | 1467 | 0 |
| review_requests.review_id | reviews | 327 | 0 |
| time_log.tech_id | technicians | 594 | 0 |
| inventory_events.reported_by_tech_id | technicians | 62 | 0 |

Row counts: customers 1800, leads 2669, calls 14428, appointments 7114, jobs 5700, quotes 756, invoices 5700, maintenance_plans 833, reviews 342, review_requests 1467, technicians 6, time_log 594, inventory_events 62, weather_events 20, email_inbox_sample 150.

## 1. Inbound calls (missed ~22%, evening/weekend/peak-morning skew)

- Total calls: 14428; answered 11254, missed 1667, voicemail 1507.
- **Missed rate (missed + voicemail): 22.0%** (missed only 11.6%, voicemail only 10.4%).
- Miss rate during business hours (Mon-Fri 8-17): 13.3%; outside business hours: 38.1%; share of all missed calls that are outside business hours: 60.7%.
- Miss rate by slot: Saturday 34.1% (n=1412); Sunday 44.2% (n=847); Weekday 12pm-5pm 10.3% (n=4716); Weekday 8am-12pm 16.4% (n=4656); Weekday after 5pm 40.0% (n=2031); Weekday before 8am 33.8% (n=766)
- Weekday 8am-12pm miss rate in peak months (Dec-Feb, Jun-Aug): 19.9% vs other months: 10.3%.
- Missed/voicemail calls that got any callback: 68.0%; **callback within 60 min: 9.2% of missed calls** (293 of 3174); no callback at all: 32.0%. Median callback for those called back: 720 minutes.
- New-inquiry (prospect) calls missed: 290 of 1370 (21.2%); of those, never called back: 67.

## 2. Leads

- Total leads: 2669 (ads 420, phone 1189, referral 260, web 800).
- Booked rate by source: ads 15.2%; phone 49.9%; referral 43.5%; web 22.6%
- Never contacted (no_response): 183 (6.9%).
- Web/ads leads answered within 30 min book at 37.4% (n=270) vs 14.7% when first response took more than 24h (n=177).
- Phone leads answered live book at 53.9% (n=990); phone leads recovered by callback book at 29.6% (n=199).

## 3. Replacement quotes (follow-up gap)

- Total quotes: 756; won 214, lost 493, open 49. Average quote amount: $9697.
- **Never followed up after first send: 302 of 756 = 39.9%.**
- Follow-up within 48h: 281 (37.2% of quotes); follow-up later than 48h: 173 (22.9%).
- Win rate of decided quotes: **within 48h 44.0%** (n=266 decided); after 48h 23.2% (n=155); never followed up 21.3% (n=286); all quotes without a 48h follow-up 22.0%; overall 30.3%.
- **Ratio, within-48h win rate vs no-48h-follow-up win rate: 2.00x** (vs never-followed-up only: 2.06x).
- Quote dollars in never-followed-up quotes that were not won: $2,374,000 across 241 quotes. Illustrative recovery if those had converted at the 48h-follow-up rate instead of the never-followed rate (+22.7 pts, decided quotes only): about $640,015.
- Quotes won per month (avg over 23 months): 9.3.

## 4. Appointments (no-shows and late cancels ~9%)

- Total appointments: 7114 (completed 6456, no_show 421, late_cancel 217, booked-future 20).
- **No-show + late cancel rate: 9.0% of appointments that reached their date** (no_show 5.9%, late_cancel 3.1%).
- By type: estimate 14.4% (n=883); install 0.0% (n=209); maintenance 14.5% (n=1934); repair 5.7% (n=4068)
- Non-emergency visits by reminder text: reminder=n 21.5% (n=998); reminder=y 8.4% (n=4845)
- Lead time over 7 days: 13.9% miss rate (n=1313) vs 7 days or less: 7.9% (n=5781).
- Average repair ticket $708, so 638 lost slots is roughly $451,981 of unfilled repair-equivalent capacity (ILLUSTRATIVE).

## 5. Invoices and accounts receivable (~12% over 45 days, repeat late payers)

- Invoices: 5700, total billed $5,125,378.
- **Invoices outstanding more than 45 days (paid after 45 days, or unpaid and older than 45 days at 2026-11-30): 684 = 12.0%.** Their value: $962,346 (18.8% of billed dollars).
- Status mix: open 36, overdue 55, paid 5564, written_off 45.
- Open AR as of 2026-11-30 by aging bucket: 0-30: 49 invoices, $51,718; 31-45: 7 invoices, $2,463; 46-60: 17 invoices, $16,315; 61-90: 15 invoices, $5,817; 90+: 48 invoices, $51,412.
- **Repeat late payers (>=5 invoices and >=40% of them over 45 days): 12 customers**, producing 169 late invoices = 24.7% of all over-45-day invoices. Customer IDs: C0367 (commercial_light, 30/40 late), C0053 (commercial_light, 27/31 late), C0595 (commercial_light, 19/31 late), C0933 (commercial_light, 18/25 late), C0732 (commercial_light, 16/25 late), C0152 (commercial_light, 16/23 late), C0604 (residential, 13/17 late), C0057 (commercial_light, 10/15 late), C0179 (commercial_light, 8/15 late), C0716 (residential, 4/5 late), C0650 (residential, 4/10 late), C0586 (residential, 4/5 late).
- payer_profile = chronic_late in customers.csv: C0053, C0057, C0152, C0179, C0367, C0535, C0586, C0595, C0604, C0732, C0783, C0933.
- Over-45-day rate for all other customers (excluding the repeat late payers above): 9.4%.

## 6. Maintenance plans (~35% lapse, no outreach)

- Plan terms: 833 (renewal decided 404, pending 429). Distinct plan customers: 567.
- **Lapse rate of terms whose renewal date has passed: 34.2%** (138 of 404).
- Outreach made before renewal: 27.7% of decided terms. **Lapsed with no outreach: 127 = 92.0% of all lapses.**
- Lapse rate when outreach = y: 9.8% (n=112); when outreach = n: 43.5% (n=292).
- Annual plan value lost to lapses: $54,762 (138 lapsed terms); of which lapses with no outreach: $49,973.

## 7. Reviews (~6% review rate, 4.6 average)

- Completed jobs: 5700. Reviews: 342. **Review rate: 6.00% of completed jobs.** **Average rating: 4.60.**
- Rating distribution: 5-star 260, 4-star 50, 3-star 17, 2-star 6, 1-star 9.
- Review requests sent: 1467 (25.7% of jobs); 22.3% of requests produced a review; unsolicited reviews: 15.
- Request rate by tech (inconsistent): T01 52%; T02 37%; T03 28%; T04 23%; T05 12%; T06 8%.
- Average rating for reviews on jobs delayed by a parts stock-out: 4.12 (n=16) vs 4.62 otherwise (n=326).
- If 25% of jobs generated a request at the observed request-to-review rate, reviews would be about 317 instead of 342 (ILLUSTRATIVE).

## 8. Technician time (6-8 hours/week on paperwork)

- Rows: 594 (99 weeks x 6 techs).
- **Average paperwork hours per tech per week: 7.23** (min 5.0, max 9.5; share of tech-weeks between 6 and 8 hours: 74.6%).
- By tech: Marcus Hale 6.75; Priya Venkataraman 7.37; Dominic Reyes 7.61; Hannah Brightwater 7.07; Tyrell Okonkwo-Bell 6.55; Lucia Fernsby 8.03.
- Average weekly split per tech: driving 8.8, on-site 21.7, paperwork 7.2, parts runs 3.8, total 41.5 (overtime 5.1).
- Paperwork + parts runs = 11.0 hours/tech/week = 26.6% of logged time; across 6 techs about 3,440 hours per year (ILLUSTRATIVE capacity).
- Parts-run hours in stock-out weeks: 4.3 vs 2.6 in other weeks.
- Paperwork alone for 6 techs: about 2,255 hours/year.

## 9. Inventory stock-outs

- Stock-out events: 62 across 8 part types; average delay (days to restock) 6.3.
- Events by part: capacitor 13 (avg 7.1 days); igniter 11 (avg 7.6 days); air_filter 9 (avg 3.9 days); contactor 8 (avg 5.2 days); flame_sensor 6 (avg 6.2 days); condensate_pump 5 (avg 4.2 days); blower_motor 5 (avg 9.2 days); thermostat 5 (avg 7.0 days).
- Top 3 parts (capacitor, igniter, filter): 33 of 62 events (53.2%).
- **Jobs delayed by a stock-out: 281 = 7.3% of repair jobs;** average added delay 5.0 days; total delayed job-days 1395.

## 10. Seasonality and weather spikes

- Monthly demand and output (Appt requests and avg repair lead time are by the month the appointment was booked; Appts, Jobs, Revenue by the month of the visit/completion):
| Month | Calls | Appt requests | Repair requests | Avg repair lead time (days) | Appts | Jobs | Repair jobs | Revenue |
|---|---|---|---|---|---|---|---|---|
| 2025-01 | 888 | 352 | 256 | 1.0 | 336 | 264 | 235 | $197,040 |
| 2025-02 | 581 | 237 | 166 | 1.3 | 233 | 175 | 154 | $173,184 |
| 2025-03 | 449 | 246 | 116 | 1.1 | 212 | 175 | 115 | $234,268 |
| 2025-04 | 356 | 261 | 111 | 1.3 | 254 | 220 | 104 | $155,932 |
| 2025-05 | 458 | 270 | 141 | 1.6 | 299 | 240 | 128 | $166,738 |
| 2025-06 | 666 | 295 | 219 | 1.3 | 304 | 231 | 198 | $202,526 |
| 2025-07 | 1199 | 478 | 336 | 1.9 | 460 | 362 | 327 | $296,671 |
| 2025-08 | 767 | 319 | 208 | 1.1 | 306 | 250 | 201 | $404,542 |
| 2025-09 | 470 | 334 | 120 | 1.3 | 288 | 226 | 118 | $263,382 |
| 2025-10 | 397 | 263 | 101 | 1.5 | 341 | 286 | 97 | $172,446 |
| 2025-11 | 456 | 186 | 112 | 1.2 | 183 | 138 | 100 | $135,712 |
| 2025-12 | 726 | 278 | 206 | 1.2 | 290 | 236 | 201 | $228,225 |
| 2026-01 | 760 | 267 | 196 | 1.1 | 261 | 210 | 176 | $236,371 |
| 2026-02 | 832 | 321 | 244 | 1.4 | 314 | 252 | 227 | $216,000 |
| 2026-03 | 499 | 295 | 130 | 1.4 | 230 | 196 | 133 | $195,212 |
| 2026-04 | 333 | 352 | 100 | 1.2 | 336 | 270 | 88 | $176,448 |
| 2026-05 | 436 | 268 | 109 | 1.5 | 339 | 275 | 92 | $148,822 |
| 2026-06 | 807 | 317 | 235 | 1.2 | 336 | 271 | 231 | $220,650 |
| 2026-07 | 1126 | 459 | 346 | 1.8 | 450 | 356 | 323 | $283,469 |
| 2026-08 | 850 | 372 | 242 | 1.1 | 333 | 262 | 229 | $325,641 |
| 2026-09 | 493 | 421 | 129 | 1.3 | 337 | 271 | 127 | $271,414 |
| 2026-10 | 401 | 311 | 123 | 1.9 | 430 | 361 | 107 | $188,337 |
| 2026-11 | 478 | 212 | 125 | 1.4 | 222 | 173 | 126 | $232,337 |

- Average monthly calls in peak months (Jun-Aug, Dec-Feb): 837 vs shoulder months: 436 (ratio 1.92x). Busiest month: 2025-07 (1199 calls); quietest: 2026-04 (333 calls).
- Weather events (heat waves and cold snaps) average 48.8 calls/day vs 20.6 on all days.
- Miss rate on heat-wave/cold-snap days: 23.9% vs 22.0% overall.
- Average booking lead time for non-emergency repairs booked on heat-wave/cold-snap days: 1.8 days (n=406) vs 1.8 days on other days (n=2414); share waiting 4+ days: 10.8% vs 12.7%.
- Weather events: cold_snap 2025-01-11 to 2025-01-13 x2.02; cold_snap 2025-01-22 to 2025-01-23 x2.3; cold_snap 2025-01-24 to 2025-01-25 x2.21; storm 2025-04-23 to 2025-04-23 x1.32; heat_wave 2025-06-22 to 2025-06-24 x1.78; heat_wave 2025-07-01 to 2025-07-06 x2.06; heat_wave 2025-07-02 to 2025-07-06 x2.3; storm 2025-07-14 to 2025-07-15 x1.43; storm 2025-07-19 to 2025-07-19 x1.31; heat_wave 2025-07-23 to 2025-07-25 x2.02; cold_snap 2025-12-07 to 2025-12-09 x2.38; cold_snap 2026-01-16 to 2026-01-17 x1.85; cold_snap 2026-02-09 to 2026-02-12 x2.12; cold_snap 2026-02-23 to 2026-02-25 x2.31; heat_wave 2026-06-19 to 2026-06-24 x1.88; heat_wave 2026-07-04 to 2026-07-07 x2.07; heat_wave 2026-07-24 to 2026-07-27 x1.83; storm 2026-08-12 to 2026-08-12 x1.39; storm 2026-08-24 to 2026-08-24 x1.4; storm 2026-09-06 to 2026-09-06 x1.46.

## 11. Business shape

- Customers: 1800 (951 with customer_since in the window).
- Job revenue 2025: $2,630,671; Jan-Nov 2026: $2,494,707.
- 2025 revenue mix measured from jobs.csv: install 40.6%, maintenance 6.0%, repair 53.4%. (Profile estimate: repair 45%, install 35%, maintenance 15%, other 5%; 'other' is not modeled.)
- Jobs by type: install 209, maintenance 1654, repair 3837. Average revenue per job: install $9820, maintenance $214, repair $708.
- Installs completed from won quotes: 209; won quotes: 214 (rest scheduled after 2026-11-30).

## 12. Email inbox sample

- Messages: 150. Category counts: service_request 30, reschedule_cancel 22, billing_question 18, quote_request 18, plan_renewal 12, vendor_spam 12, complaint 10, praise_review 10, parts_warranty 8, emergency 6, job_inquiry 4.
- Urgent: 16; needs a human: 16; after-hours arrival: 89.

