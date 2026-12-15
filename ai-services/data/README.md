# Synthetic data: Buckeye Comfort Heating & Cooling (FICTIONAL)

All data is invented for sales practice and demos. Names are fictional, phones use 555-01xx, emails use example.com, no street addresses.
Everything is ILLUSTRATIVE; numbers are only meaningful as computed from these files.

- Window: 2025-01-01 to 2026-11-30 (23 months), seasonal (peaks Jun-Aug and Dec-Feb).
- Regenerate: `python3 generate_data.py` (standard library only, fixed seed 20250101, fully deterministic).
- Verify and rebuild the answer key: `python3 verify_and_ground_truth.py` (writes GROUND-TRUTH.md).
- Datetimes are `YYYY-MM-DD HH:MM:SS` (local time, no timezone); dates are `YYYY-MM-DD`. Blank cell = null.
- Revenue note: the data is scaled so 2025 job revenue lands near the profile's ~2.6M USD estimate; the repair/install/maintenance mix is measured in GROUND-TRUTH.md.

## Row counts

| File | Rows |
|---|---|
| customers.csv | 1800 |
| leads.csv | 2669 |
| calls.csv | 14428 |
| appointments.csv | 7114 |
| jobs.csv | 5700 |
| quotes.csv | 756 |
| invoices.csv | 5700 |
| maintenance_plans.csv | 833 |
| reviews.csv | 342 |
| review_requests.csv | 1467 |
| technicians.csv | 6 |
| time_log.csv | 594 |
| inventory_events.csv | 62 |
| weather_events.csv | 20 |
| email_inbox_sample.csv | 150 |

## Schemas

### customers.csv
One row per customer (existing base + customers won in the window). Phones reuse the 555-0100..0199 block, so they are NOT unique.

Columns: customer_id (PK), first_name, last_name, company (blank for residential), segment (residential|commercial_light), phone, email, city, customer_since, acquisition_source, lead_id (FK leads, new customers only), system_type, system_age_years, preferred_contact (phone|text|email), payer_profile (normal|slow|chronic_late)

### leads.csv
Inbound leads from phone (from calls), web, ads, referral.

Columns: lead_id (PK), created_at, source (web|phone|referral|ads), source_detail, service_interest (repair|replacement|maintenance), first_response_at, first_response_minutes (blank = never contacted), status (booked|lost|open|no_response), lost_reason, customer_id (FK, booked leads only), call_id (FK calls, phone leads)

### calls.csv
Inbound call log.

Columns: call_id (PK), call_start, caller_phone, caller_type (new|existing|unknown), reason, status (answered|missed|voicemail), duration_sec, callback_minutes (blank = no callback), customer_id (FK, if matched), lead_id (FK, if a lead was created)

### appointments.csv
Every scheduled visit (repair, maintenance, estimate, install).

Columns: appointment_id (PK), customer_id (FK), lead_id (FK), appt_type (repair|maintenance|estimate|install), booked_at, scheduled_start, lead_time_days, status (completed|no_show|late_cancel|booked = still in the future after 2026-11-30), tech_id (FK), reminder_sent (y|n|na), emergency (y|n), booked_via, plan_id (FK), quote_id (FK; estimate and install visits)

### jobs.csv
One row per completed repair/maintenance/install visit.

Columns: job_id (PK), appointment_id (FK), customer_id (FK), tech_id (FK), job_type (repair|install|maintenance), job_date, completed_date (later than job_date when a part stock-out delayed it), revenue, parts_cost, labor_hours (install = crew hours), part_needed, delay_days, inventory_event_id (FK), quote_id (FK, installs), plan_id (FK, member tune-ups)

### quotes.csv
Replacement quotes issued after estimate visits.

Columns: quote_id (PK), customer_id (FK), appointment_id (FK estimate visit), salesperson_tech_id (FK), system_tier, amount, sent_at, follow_up_count, first_follow_up_hours (blank = never followed up), outcome (won|lost|open), decided_at, lost_reason, install_job_id (FK jobs, won quotes installed in window)

### invoices.csv
One invoice per job. AR as of 2026-11-30.

Columns: invoice_id (PK), job_id (FK), customer_id (FK), amount, issued_date, due_date, paid_date (blank = unpaid), status (paid|open|overdue|written_off), days_outstanding (to paid_date, or to 2026-11-30 if unpaid), aging_bucket_asof_2026_11_30 (paid|0-30|31-45|46-60|61-90|90+), payment_method

### maintenance_plans.csv
One row per plan term (renewals create a new row).

Columns: plan_id (PK), customer_id (FK), plan_tier (Basic|Plus|Premium), annual_price, term_no, start_date, renewal_due, renewed (y|n|pending), outreach (y|n, blank = not yet determined), outreach_date

### reviews.csv
Public reviews tied to jobs.

Columns: review_id (PK), job_id (FK), customer_id (FK), tech_id (FK), rating (1-5), review_text, review_date, platform, request_id (FK review_requests; blank = unsolicited)

### review_requests.csv
Manual review asks.

Columns: request_id (PK), job_id (FK), customer_id (FK), sent_by_tech_id (FK), sent_at, channel, review_id (FK; blank = no review resulted)

### technicians.csv
Six service techs with roles.

Columns: tech_id (PK), name, role, hire_date, hourly_cost, certifications

### time_log.csv
Weekly hours per tech (Mon-start weeks, 99 full weeks). on_site hours track each tech's jobs; other splits are modeled.

Columns: week_start, tech_id (FK), driving_hours, on_site_hours, paperwork_hours, parts_run_hours, total_hours, overtime_hours, jobs_completed, stockout_week (y|n)

### inventory_events.csv
Parts stock-outs; delay_days = days until restock.

Columns: event_id (PK), part_name, sku, stockout_date, restock_date, delay_days, recurrence_index (nth stock-out of that part), jobs_delayed, reported_by_tech_id (FK), supplier

### weather_events.csv
Heat waves, cold snaps, storms that spike demand.

Columns: event_id (PK), start_date, end_date, event_type, demand_multiplier

### email_inbox_sample.csv
150 short PII-free messages with a category label (service_request, quote_request, reschedule_cancel, billing_question, plan_renewal, complaint, praise_review, parts_warranty, vendor_spam, job_inquiry, emergency).

Columns: message_id (PK), received_at, channel, from_masked, subject, body, category, urgency, needs_human, after_hours

## Relationships

calls.lead_id -> leads; leads.call_id -> calls; leads.customer_id -> customers; appointments.customer_id/lead_id/tech_id/plan_id/quote_id; jobs.appointment_id/customer_id/tech_id/inventory_event_id/quote_id/plan_id; quotes.appointment_id/customer_id/install_job_id; invoices.job_id/customer_id; reviews.job_id/request_id; review_requests.job_id/review_id; time_log.tech_id; inventory_events.reported_by_tech_id.

## Modeling notes

- Installs are performed by crew leads T01/T02 in this data (the profile's separate installers are not modeled); labor_hours for installs is crew hours.
- Missed call rate counts both `missed` and `voicemail` statuses.
- Appointments with status `booked` are scheduled after 2026-11-30 and have no job yet.
- Planted patterns and their measured values are in GROUND-TRUTH.md (hidden answer key, do not share with prospects).
