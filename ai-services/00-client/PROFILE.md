# Hypothetical client: Buckeye Comfort Heating & Cooling (FICTIONAL)

Everything about this company, its people, numbers and data is invented for sales practice and demos. Any resemblance to a real business is accidental. Never present it as a real client, case study or testimonial.

## Snapshot
- Residential HVAC repair, install and maintenance plans, suburbs of Columbus, Ohio. Founded 2011. Owner-operated (owner: "Dale Rutherford", fictional).
- 16 staff: owner, office manager, 2 CSR/dispatchers, 1 estimator/salesperson, 6 service techs, 3 installers, 1 apprentice, 1 part-time bookkeeper.
- About 2.6M USD revenue in 2025. Mix: repair 45%, replacement/install 35%, maintenance plans 15%, other 5%. Peak seasons: Jun-Aug (cooling) and Dec-Feb (heating).
- Tools today: QuickBooks Online, a basic field-service app (jobs, invoices), Google Workspace, a cloud phone system with call logs, Google Business Profile, Facebook page, a CSV export of leads from web forms.
- No chatbot, no automated follow-up, review requests are manual and inconsistent.

## Pain points to encode in the data (planted patterns, deliberate)
1. After-hours and overflow calls go unanswered; about 22% of inbound calls are missed, worst on evenings, weekends and peak mornings. Missed callers rarely get a callback within 1 hour.
2. Quotes for replacements: about 40% never get a follow-up after the first send; follow-up within 48h roughly doubles close rate.
3. No-shows and late cancellations around 9% of booked appointments, no reminder process beyond one text.
4. Accounts receivable: about 12% of invoices are over 45 days; a handful of commercial-ish customers pay late repeatedly.
5. Maintenance-plan renewals: about 35% lapse with no outreach.
6. Reviews: only about 6% of completed jobs lead to a review; ratings are good (4.6 average) so there is upside.
7. Techs spend an estimated 6 to 8 hours a week on paperwork, notes and parts lookups (include a time-log table).
8. Parts stock-outs on common items (capacitors, igniters, filters) delay jobs; inventory data should show repeated stock-outs.
9. Seasonality and weather demand spikes the office cannot absorb.
Plant them as real, measurable patterns in the CSVs, and write a hidden answer key (data/GROUND-TRUTH.md) for QA.

## Rules
- Fictional names only; phone numbers must use 555-01xx; emails use example.com; Ohio place names are fine.
- Everything ESTIMATE or ILLUSTRATIVE unless computed from the dummy data.
