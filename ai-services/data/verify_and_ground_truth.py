#!/usr/bin/env python3
"""Reads the generated CSVs, checks foreign keys and planted patterns, and
writes GROUND-TRUTH.md (the answer key). Every number is computed here.
Standard library only.  Run:  python3 verify_and_ground_truth.py
"""
import csv
import os
import statistics as st
import sys
from collections import Counter, defaultdict
from datetime import date, datetime

D = os.path.dirname(os.path.abspath(__file__))
ASOF = date(2026, 11, 30)


def load(name):
    with open(os.path.join(D, name), newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def dt(s):
    return datetime.strptime(s, "%Y-%m-%d %H:%M:%S") if s else None


def dd(s):
    return datetime.strptime(s, "%Y-%m-%d").date() if s else None


def pct(a, b):
    return 100.0 * a / b if b else float("nan")


T = {n: load(n + ".csv") for n in [
    "customers", "leads", "calls", "appointments", "jobs", "quotes", "invoices", "maintenance_plans", "reviews",
    "review_requests", "technicians", "time_log", "inventory_events", "weather_events", "email_inbox_sample"]}

# ------------------------------------------------------------------ FK checks
ids = {n: set(r[n[:-1] + "_id"] if False else list(r.values())[0] for r in rows) for n, rows in T.items()}
FK = [
    ("calls", "customer_id", "customers"), ("calls", "lead_id", "leads"),
    ("leads", "customer_id", "customers"), ("leads", "call_id", "calls"),
    ("customers", "lead_id", "leads"),
    ("appointments", "customer_id", "customers"), ("appointments", "lead_id", "leads"),
    ("appointments", "tech_id", "technicians"), ("appointments", "plan_id", "maintenance_plans"),
    ("appointments", "quote_id", "quotes"),
    ("jobs", "appointment_id", "appointments"), ("jobs", "customer_id", "customers"), ("jobs", "tech_id", "technicians"),
    ("jobs", "inventory_event_id", "inventory_events"), ("jobs", "quote_id", "quotes"), ("jobs", "plan_id", "maintenance_plans"),
    ("quotes", "customer_id", "customers"), ("quotes", "appointment_id", "appointments"),
    ("quotes", "salesperson_tech_id", "technicians"), ("quotes", "install_job_id", "jobs"),
    ("invoices", "job_id", "jobs"), ("invoices", "customer_id", "customers"),
    ("maintenance_plans", "customer_id", "customers"),
    ("reviews", "job_id", "jobs"), ("reviews", "customer_id", "customers"), ("reviews", "tech_id", "technicians"),
    ("reviews", "request_id", "review_requests"),
    ("review_requests", "job_id", "jobs"), ("review_requests", "customer_id", "customers"),
    ("review_requests", "sent_by_tech_id", "technicians"), ("review_requests", "review_id", "reviews"),
    ("time_log", "tech_id", "technicians"), ("inventory_events", "reported_by_tech_id", "technicians"),
]
fk_rows, fk_bad = [], 0
for child, col, parent in FK:
    n = bad = 0
    for r in T[child]:
        v = r[col]
        if v:
            n += 1
            if v not in ids[parent]:
                bad += 1
    fk_bad += bad
    fk_rows.append((child, col, parent, n, bad))
# PK uniqueness
pk_bad = 0
for n, rows in T.items():
    if n in ("time_log",):
        continue
    col = list(rows[0].keys())[0]
    if len(set(r[col] for r in rows)) != len(rows):
        pk_bad += 1
# temporal sanity
cust_since = {r["customer_id"]: dd(r["customer_since"]) for r in T["customers"]}
tmp_bad = sum(1 for a in T["appointments"] if dd(a["scheduled_start"][:10]) < cust_since[a["customer_id"]])
tmp_bad += sum(1 for a in T["appointments"] if dt(a["booked_at"]).date() < cust_since[a["customer_id"]])
job_by = {j["job_id"]: j for j in T["jobs"]}
appt_by = {a["appointment_id"]: a for a in T["appointments"]}
tmp_bad += sum(1 for i in T["invoices"] if dd(i["issued_date"]) < dd(job_by[i["job_id"]]["completed_date"]))
tmp_bad += sum(1 for r in T["reviews"] if dd(r["review_date"]) < dd(job_by[r["job_id"]]["completed_date"]))
tmp_bad += sum(1 for j in T["jobs"] if appt_by[j["appointment_id"]]["status"] != "completed")
phone_bad = sum(1 for tb in ("customers", "calls") for r in T[tb] for c in ("phone", "caller_phone")
                if c in r and not (r[c].startswith("614-555-01") and len(r[c]) == 12))
email_bad = sum(1 for r in T["customers"] if not r["email"].endswith("@example.com"))

M = []   # (section, lines)


def sec(title, lines):
    M.append((title, lines))


# ------------------------------------------------------------------ 1 calls
calls = T["calls"]
for c in calls:
    c["_ts"] = dt(c["call_start"])
n = len(calls)
cs = Counter(c["status"] for c in calls)
miss = [c for c in calls if c["status"] != "answered"]
miss_rate = pct(len(miss), n)


def slot(c):
    t = c["_ts"]
    if t.weekday() == 6:
        return "Sunday"
    if t.weekday() == 5:
        return "Saturday"
    if t.hour < 8:
        return "Weekday before 8am"
    if t.hour < 12:
        return "Weekday 8am-12pm"
    if t.hour < 17:
        return "Weekday 12pm-5pm"
    return "Weekday after 5pm"


by_slot = defaultdict(lambda: [0, 0])
for c in calls:
    s = slot(c)
    by_slot[s][0] += 1
    by_slot[s][1] += c["status"] != "answered"
peak_m = {6, 7, 8, 12, 1, 2}
wk_am = [c for c in calls if c["_ts"].weekday() < 5 and 8 <= c["_ts"].hour < 12]
am_peak = [c for c in wk_am if c["_ts"].month in peak_m]
am_off = [c for c in wk_am if c["_ts"].month not in peak_m]
bh = [c for c in calls if c["_ts"].weekday() < 5 and 8 <= c["_ts"].hour < 17]
ah = [c for c in calls if not (c["_ts"].weekday() < 5 and 8 <= c["_ts"].hour < 17)]
cb = [c for c in miss if c["callback_minutes"]]
cb60 = [c for c in cb if int(c["callback_minutes"]) <= 60]
miss_ni = [c for c in miss if c["reason"] == "new_inquiry"]
ans_ni = [c for c in calls if c["reason"] == "new_inquiry" and c["status"] == "answered"]
lead_by = {l["lead_id"]: l for l in T["leads"]}
sec("1. Inbound calls (missed ~22%, evening/weekend/peak-morning skew)", [
    "Total calls: %d; answered %d, missed %d, voicemail %d." % (n, cs["answered"], cs["missed"], cs["voicemail"]),
    "**Missed rate (missed + voicemail): %.1f%%** (missed only %.1f%%, voicemail only %.1f%%)." % (miss_rate, pct(cs["missed"], n), pct(cs["voicemail"], n)),
    "Miss rate during business hours (Mon-Fri 8-17): %.1f%%; outside business hours: %.1f%%; share of all missed calls that are outside business hours: %.1f%%." % (
        pct(sum(c["status"] != "answered" for c in bh), len(bh)), pct(sum(c["status"] != "answered" for c in ah), len(ah)),
        pct(sum(c["status"] != "answered" for c in ah), len(miss))),
    "Miss rate by slot: " + "; ".join("%s %.1f%% (n=%d)" % (k, pct(v[1], v[0]), v[0]) for k, v in sorted(by_slot.items())),
    "Weekday 8am-12pm miss rate in peak months (Dec-Feb, Jun-Aug): %.1f%% vs other months: %.1f%%." % (
        pct(sum(c["status"] != "answered" for c in am_peak), len(am_peak)), pct(sum(c["status"] != "answered" for c in am_off), len(am_off))),
    "Missed/voicemail calls that got any callback: %.1f%%; **callback within 60 min: %.1f%% of missed calls** (%d of %d); no callback at all: %.1f%%. Median callback for those called back: %.0f minutes." % (
        pct(len(cb), len(miss)), pct(len(cb60), len(miss)), len(cb60), len(miss), pct(len(miss) - len(cb), len(miss)),
        st.median(int(c["callback_minutes"]) for c in cb)),
    "New-inquiry (prospect) calls missed: %d of %d (%.1f%%); of those, never called back: %d." % (
        len(miss_ni), len(miss_ni) + len(ans_ni), pct(len(miss_ni), len(miss_ni) + len(ans_ni)),
        sum(1 for c in miss_ni if not c["callback_minutes"])),
])
miss_total = len(miss)

# ------------------------------------------------------------------ 2 leads
leads = T["leads"]
for l in leads:
    l["_r"] = int(l["first_response_minutes"]) if l["first_response_minutes"] else None
src = Counter(l["source"] for l in leads)
conv = {s: pct(sum(1 for l in leads if l["source"] == s and l["status"] == "booked"), src[s]) for s in src}
fast = [l for l in leads if l["_r"] is not None and l["_r"] <= 30 and l["source"] in ("web", "ads")]
slow = [l for l in leads if l["_r"] is not None and l["_r"] > 1440 and l["source"] in ("web", "ads")]
phone_cb = [l for l in leads if l["source_detail"].endswith("callback")]
phone_live = [l for l in leads if l["source_detail"] == "inbound_call"]
sec("2. Leads", [
    "Total leads: %d (%s)." % (len(leads), ", ".join("%s %d" % (k, v) for k, v in sorted(src.items()))),
    "Booked rate by source: " + "; ".join("%s %.1f%%" % (k, v) for k, v in sorted(conv.items())),
    "Never contacted (no_response): %d (%.1f%%)." % (sum(1 for l in leads if l["status"] == "no_response"), pct(sum(1 for l in leads if l["status"] == "no_response"), len(leads))),
    "Web/ads leads answered within 30 min book at %.1f%% (n=%d) vs %.1f%% when first response took more than 24h (n=%d)." % (
        pct(sum(l["status"] == "booked" for l in fast), len(fast)), len(fast), pct(sum(l["status"] == "booked" for l in slow), len(slow)), len(slow)),
    "Phone leads answered live book at %.1f%% (n=%d); phone leads recovered by callback book at %.1f%% (n=%d)." % (
        pct(sum(l["status"] == "booked" for l in phone_live), len(phone_live)), len(phone_live),
        pct(sum(l["status"] == "booked" for l in phone_cb), len(phone_cb)), len(phone_cb)),
])

# ------------------------------------------------------------------ 3 quotes
q = T["quotes"]
nq = len(q)
for x in q:
    x["_amt"] = float(x["amount"])
    x["_fu"] = int(x["follow_up_count"])
    x["_h"] = float(x["first_follow_up_hours"]) if x["first_follow_up_hours"] else None
never = [x for x in q if x["_fu"] == 0]
f48 = [x for x in q if x["_h"] is not None and x["_h"] <= 48]
late = [x for x in q if x["_h"] is not None and x["_h"] > 48]
dec = lambda L: [x for x in L if x["outcome"] != "open"]
win = lambda L: sum(1 for x in L if x["outcome"] == "won")
wr = lambda L: pct(win(L), len(dec(L)))
rest = never + late
lost_never = [x for x in never if x["outcome"] != "won"]
uplift_conv = (wr(f48) - wr(never)) / 100.0
sec("3. Replacement quotes (follow-up gap)", [
    "Total quotes: %d; won %d, lost %d, open %d. Average quote amount: $%.0f." % (nq, win(q), sum(x["outcome"] == "lost" for x in q), sum(x["outcome"] == "open" for x in q), st.mean(x["_amt"] for x in q)),
    "**Never followed up after first send: %d of %d = %.1f%%.**" % (len(never), nq, pct(len(never), nq)),
    "Follow-up within 48h: %d (%.1f%% of quotes); follow-up later than 48h: %d (%.1f%%)." % (len(f48), pct(len(f48), nq), len(late), pct(len(late), nq)),
    "Win rate of decided quotes: **within 48h %.1f%%** (n=%d decided); after 48h %.1f%% (n=%d); never followed up %.1f%% (n=%d); all quotes without a 48h follow-up %.1f%%; overall %.1f%%." % (
        wr(f48), len(dec(f48)), wr(late), len(dec(late)), wr(never), len(dec(never)), wr(rest), wr(q)),
    "**Ratio, within-48h win rate vs no-48h-follow-up win rate: %.2fx** (vs never-followed-up only: %.2fx)." % (wr(f48) / wr(rest), wr(f48) / wr(never)),
    "Quote dollars in never-followed-up quotes that were not won: $%s across %d quotes. Illustrative recovery if those had converted at the 48h-follow-up rate instead of the never-followed rate (+%.1f pts, decided quotes only): about $%s." % (
        format(int(sum(x["_amt"] for x in lost_never)), ","), len(lost_never), uplift_conv * 100,
        format(int(sum(x["_amt"] for x in dec(never)) * uplift_conv), ",")),
    "Quotes won per month (avg over 23 months): %.1f." % (win(q) / 23.0),
])

# ------------------------------------------------------------------ 4 appointments
ap = T["appointments"]
stc = Counter(a["status"] for a in ap)
done = stc["completed"] + stc["no_show"] + stc["late_cancel"]
ns = stc["no_show"] + stc["late_cancel"]
by_type = defaultdict(Counter)
for a in ap:
    if a["status"] != "booked":
        by_type[a["appt_type"]][a["status"]] += 1
by_rem = defaultdict(Counter)
for a in ap:
    if a["status"] != "booked" and a["emergency"] == "n":
        by_rem[a["reminder_sent"]][a["status"]] += 1
lt = lambda a: int(a["lead_time_days"])
long_ = [a for a in ap if a["status"] != "booked" and lt(a) > 7]
short_ = [a for a in ap if a["status"] != "booked" and lt(a) <= 7]
rep_rev = st.mean(float(j["revenue"]) for j in T["jobs"] if j["job_type"] == "repair")
sec("4. Appointments (no-shows and late cancels ~9%)", [
    "Total appointments: %d (completed %d, no_show %d, late_cancel %d, booked-future %d)." % (len(ap), stc["completed"], stc["no_show"], stc["late_cancel"], stc["booked"]),
    "**No-show + late cancel rate: %.1f%% of appointments that reached their date** (no_show %.1f%%, late_cancel %.1f%%)." % (pct(ns, done), pct(stc["no_show"], done), pct(stc["late_cancel"], done)),
    "By type: " + "; ".join("%s %.1f%% (n=%d)" % (k, pct(v["no_show"] + v["late_cancel"], sum(v.values())), sum(v.values())) for k, v in sorted(by_type.items())),
    "Non-emergency visits by reminder text: " + "; ".join("reminder=%s %.1f%% (n=%d)" % (k, pct(v["no_show"] + v["late_cancel"], sum(v.values())), sum(v.values())) for k, v in sorted(by_rem.items())),
    "Lead time over 7 days: %.1f%% miss rate (n=%d) vs 7 days or less: %.1f%% (n=%d)." % (
        pct(sum(a["status"] in ("no_show", "late_cancel") for a in long_), len(long_)), len(long_),
        pct(sum(a["status"] in ("no_show", "late_cancel") for a in short_), len(short_)), len(short_)),
    "Average repair ticket $%.0f, so %d lost slots is roughly $%s of unfilled repair-equivalent capacity (ILLUSTRATIVE)." % (rep_rev, ns, format(int(ns * rep_rev), ",")),
])

# ------------------------------------------------------------------ 5 invoices / AR
inv = T["invoices"]
for i in inv:
    i["_d"] = int(i["days_outstanding"])
    i["_a"] = float(i["amount"])
over = [i for i in inv if i["_d"] > 45]
cust_inv = defaultdict(list)
for i in inv:
    cust_inv[i["customer_id"]].append(i)
crow = {c["customer_id"]: c for c in T["customers"]}
rep = []
for cid, L in cust_inv.items():
    k = sum(1 for i in L if i["_d"] > 45)
    if len(L) >= 5 and k / len(L) >= 0.4 and k >= 4:
        rep.append((cid, len(L), k))
rep.sort(key=lambda r: -r[2])
rep_over = sum(r[2] for r in rep)
unpaid = [i for i in inv if i["status"] != "paid"]
bk = defaultdict(lambda: [0, 0.0])
for i in unpaid:
    bk[i["aging_bucket_asof_2026_11_30"]][0] += 1
    bk[i["aging_bucket_asof_2026_11_30"]][1] += i["_a"]
sec("5. Invoices and accounts receivable (~12% over 45 days, repeat late payers)", [
    "Invoices: %d, total billed $%s." % (len(inv), format(int(sum(i["_a"] for i in inv)), ",")),
    "**Invoices outstanding more than 45 days (paid after 45 days, or unpaid and older than 45 days at 2026-11-30): %d = %.1f%%.** Their value: $%s (%.1f%% of billed dollars)." % (
        len(over), pct(len(over), len(inv)), format(int(sum(i["_a"] for i in over)), ","), pct(sum(i["_a"] for i in over), sum(i["_a"] for i in inv))),
    "Status mix: " + ", ".join("%s %d" % (k, v) for k, v in sorted(Counter(i["status"] for i in inv).items())) + ".",
    "Open AR as of 2026-11-30 by aging bucket: " + "; ".join("%s: %d invoices, $%s" % (k, v[0], format(int(v[1]), ",")) for k, v in sorted(bk.items())) + ".",
    "**Repeat late payers (>=5 invoices and >=40%% of them over 45 days): %d customers**, producing %d late invoices = %.1f%% of all over-45-day invoices. Customer IDs: %s." % (
        len(rep), rep_over, pct(rep_over, len(over)), ", ".join("%s (%s, %d/%d late)" % (cid, crow[cid]["segment"], k, n_) for cid, n_, k in rep)),
    "payer_profile = chronic_late in customers.csv: %s." % ", ".join(sorted(c["customer_id"] for c in T["customers"] if c["payer_profile"] == "chronic_late")),
    "Over-45-day rate for all other customers (excluding the repeat late payers above): %.1f%%." % pct(
        len(over) - rep_over, len(inv) - sum(r[1] for r in rep)),
])

# ------------------------------------------------------------------ 6 plans
pl = T["maintenance_plans"]
decided = [p for p in pl if p["renewed"] in ("y", "n")]
lapsed = [p for p in decided if p["renewed"] == "n"]
o_y = [p for p in decided if p["outreach"] == "y"]
o_n = [p for p in decided if p["outreach"] == "n"]
lap_no = [p for p in lapsed if p["outreach"] == "n"]
sec("6. Maintenance plans (~35% lapse, no outreach)", [
    "Plan terms: %d (renewal decided %d, pending %d). Distinct plan customers: %d." % (len(pl), len(decided), len(pl) - len(decided), len(set(p["customer_id"] for p in pl))),
    "**Lapse rate of terms whose renewal date has passed: %.1f%%** (%d of %d)." % (pct(len(lapsed), len(decided)), len(lapsed), len(decided)),
    "Outreach made before renewal: %.1f%% of decided terms. **Lapsed with no outreach: %d = %.1f%% of all lapses.**" % (pct(len(o_y), len(decided)), len(lap_no), pct(len(lap_no), len(lapsed))),
    "Lapse rate when outreach = y: %.1f%% (n=%d); when outreach = n: %.1f%% (n=%d)." % (
        pct(sum(p["renewed"] == "n" for p in o_y), len(o_y)), len(o_y), pct(sum(p["renewed"] == "n" for p in o_n), len(o_n)), len(o_n)),
    "Annual plan value lost to lapses: $%s (%d lapsed terms); of which lapses with no outreach: $%s." % (
        format(int(sum(float(p["annual_price"]) for p in lapsed)), ","), len(lapsed), format(int(sum(float(p["annual_price"]) for p in lap_no)), ",")),
])

# ------------------------------------------------------------------ 7 reviews
jobs = T["jobs"]
rv = T["reviews"]
rq = T["review_requests"]
rt = [int(r["rating"]) for r in rv]
asked = Counter(r["sent_by_tech_id"] for r in rq)
jt = Counter(j["tech_id"] for j in jobs)
delayed_jobs = {j["job_id"] for j in jobs if int(j["delay_days"]) > 0}
dr = [int(r["rating"]) for r in rv if r["job_id"] in delayed_jobs]
ndr = [int(r["rating"]) for r in rv if r["job_id"] not in delayed_jobs]
sec("7. Reviews (~6% review rate, 4.6 average)", [
    "Completed jobs: %d. Reviews: %d. **Review rate: %.2f%% of completed jobs.** **Average rating: %.2f.**" % (len(jobs), len(rv), pct(len(rv), len(jobs)), st.mean(rt)),
    "Rating distribution: " + ", ".join("%d-star %d" % (k, v) for k, v in sorted(Counter(rt).items(), reverse=True)) + ".",
    "Review requests sent: %d (%.1f%% of jobs); %.1f%% of requests produced a review; unsolicited reviews: %d." % (
        len(rq), pct(len(rq), len(jobs)), pct(sum(1 for r in rq if r["review_id"]), len(rq)), sum(1 for r in rv if not r["request_id"])),
    "Request rate by tech (inconsistent): " + "; ".join("%s %.0f%%" % (t, pct(asked[t], jt[t])) for t in sorted(jt)) + ".",
    "Average rating for reviews on jobs delayed by a parts stock-out: %.2f (n=%d) vs %.2f otherwise (n=%d)." % (
        st.mean(dr) if dr else float("nan"), len(dr), st.mean(ndr), len(ndr)),
    "If 25%% of jobs generated a request at the observed request-to-review rate, reviews would be about %d instead of %d (ILLUSTRATIVE)." % (
        int(0.25 * len(jobs) * sum(1 for r in rq if r["review_id"]) / len(rq)), len(rv)),
])

# ------------------------------------------------------------------ 8 time log
tl = T["time_log"]
for r in tl:
    for k in ("driving_hours", "on_site_hours", "paperwork_hours", "parts_run_hours", "total_hours", "overtime_hours"):
        r[k] = float(r[k])
pp = [r["paperwork_hours"] for r in tl]
ptech = defaultdict(list)
for r in tl:
    ptech[r["tech_id"]].append(r["paperwork_hours"])
tnames = {t["tech_id"]: t["name"] for t in T["technicians"]}
so_w = [r["parts_run_hours"] for r in tl if r["stockout_week"] == "y"]
no_w = [r["parts_run_hours"] for r in tl if r["stockout_week"] == "n"]
nwk = len(set(r["week_start"] for r in tl))
sec("8. Technician time (6-8 hours/week on paperwork)", [
    "Rows: %d (%d weeks x %d techs)." % (len(tl), nwk, len(ptech)),
    "**Average paperwork hours per tech per week: %.2f** (min %.1f, max %.1f; share of tech-weeks between 6 and 8 hours: %.1f%%)." % (
        st.mean(pp), min(pp), max(pp), pct(sum(1 for x in pp if 6 <= x <= 8), len(pp))),
    "By tech: " + "; ".join("%s %.2f" % (tnames[t], st.mean(v)) for t, v in sorted(ptech.items())) + ".",
    "Average weekly split per tech: driving %.1f, on-site %.1f, paperwork %.1f, parts runs %.1f, total %.1f (overtime %.1f)." % (
        st.mean(r["driving_hours"] for r in tl), st.mean(r["on_site_hours"] for r in tl), st.mean(pp),
        st.mean(r["parts_run_hours"] for r in tl), st.mean(r["total_hours"] for r in tl), st.mean(r["overtime_hours"] for r in tl)),
    "Paperwork + parts runs = %.1f hours/tech/week = %.1f%% of logged time; across 6 techs about %s hours per year (ILLUSTRATIVE capacity)." % (
        st.mean(pp) + st.mean(r["parts_run_hours"] for r in tl), pct(st.mean(pp) + st.mean(r["parts_run_hours"] for r in tl), st.mean(r["total_hours"] for r in tl)),
        format(int((st.mean(pp) + st.mean(r["parts_run_hours"] for r in tl)) * 6 * 52), ",")),
    "Parts-run hours in stock-out weeks: %.1f vs %.1f in other weeks." % (st.mean(so_w), st.mean(no_w)),
    "Paperwork alone for 6 techs: about %s hours/year." % format(int(st.mean(pp) * 6 * 52), ","),
])

# ------------------------------------------------------------------ 9 inventory
ev = T["inventory_events"]
by_part = defaultdict(list)
for e in ev:
    by_part[e["part_name"]].append(e)
repairs = [j for j in jobs if j["job_type"] == "repair"]
dj = [j for j in jobs if int(j["delay_days"]) > 0]
sec("9. Inventory stock-outs", [
    "Stock-out events: %d across %d part types; average delay (days to restock) %.1f." % (len(ev), len(by_part), st.mean(int(e["delay_days"]) for e in ev)),
    "Events by part: " + "; ".join("%s %d (avg %.1f days)" % (k, len(v), st.mean(int(e["delay_days"]) for e in v)) for k, v in sorted(by_part.items(), key=lambda kv: -len(kv[1]))) + ".",
    "Top 3 parts (capacitor, igniter, filter): %d of %d events (%.1f%%)." % (sum(len(by_part[k]) for k in ("capacitor", "igniter", "air_filter")), len(ev), pct(sum(len(by_part[k]) for k in ("capacitor", "igniter", "air_filter")), len(ev))),
    "**Jobs delayed by a stock-out: %d = %.1f%% of repair jobs;** average added delay %.1f days; total delayed job-days %d." % (
        len(dj), pct(len(dj), len(repairs)), st.mean(int(j["delay_days"]) for j in dj), sum(int(j["delay_days"]) for j in dj)),
])

# ------------------------------------------------------------------ 10 seasonality
mon = lambda s: s[:7]
cm, am, jm, rm = Counter(), Counter(), Counter(), defaultdict(float)
reqm, repreq, ltm, repjob = Counter(), Counter(), defaultdict(list), Counter()
for c in calls:
    cm[mon(c["call_start"])] += 1
for a in ap:
    am[mon(a["scheduled_start"])] += 1
    reqm[mon(a["booked_at"])] += 1
    if a["appt_type"] == "repair":
        repreq[mon(a["booked_at"])] += 1
        ltm[mon(a["booked_at"])].append(int(a["lead_time_days"]))
for j in jobs:
    jm[mon(j["completed_date"])] += 1
    rm[mon(j["completed_date"])] += float(j["revenue"])
    if j["job_type"] == "repair":
        repjob[mon(j["completed_date"])] += 1
months = sorted(cm)
wx = {}
for w in T["weather_events"]:
    d0, d1 = dd(w["start_date"]), dd(w["end_date"])
    for i in range((d1 - d0).days + 1):
        wx[date.fromordinal(d0.toordinal() + i)] = w["event_type"]
call_day = Counter(c["_ts"].date() for c in calls)
wxd = [d for d in wx if wx[d] in ("heat_wave", "cold_snap")]
wx_calls = [c for c in calls if c["_ts"].date() in wx and wx[c["_ts"].date()] in ("heat_wave", "cold_snap")]
nw_calls = [c for c in calls if c["_ts"].date() not in wx and c["_ts"].month in {c2["_ts"].month for c2 in wx_calls}]
def _wx_day(a):
    return wx.get(dt(a["booked_at"]).date()) in ("heat_wave", "cold_snap")
lt_peak = [int(a["lead_time_days"]) for a in ap if a["appt_type"] == "repair" and a["emergency"] == "n" and _wx_day(a)]
lt_off = [int(a["lead_time_days"]) for a in ap if a["appt_type"] == "repair" and a["emergency"] == "n" and not _wx_day(a)]
peakc = [cm[m] for m in months if m[5:] in ("06", "07", "08", "12", "01", "02")]
offc = [cm[m] for m in months if m[5:] in ("03", "04", "05", "09", "10", "11")]
wxm = [(w["event_type"], w["start_date"], w["end_date"], w["demand_multiplier"]) for w in T["weather_events"]]
sec("10. Seasonality and weather spikes", [
    "Monthly demand and output (Appt requests and avg repair lead time are by the month the appointment was booked; Appts, Jobs, Revenue by the month of the visit/completion):",
    "| Month | Calls | Appt requests | Repair requests | Avg repair lead time (days) | Appts | Jobs | Repair jobs | Revenue |", "|---|---|---|---|---|---|---|---|---|",
] + ["| %s | %d | %d | %d | %.1f | %d | %d | %d | $%s |" % (m, cm[m], reqm[m], repreq[m], st.mean(ltm[m]) if ltm[m] else 0, am[m], jm[m], repjob[m], format(int(rm[m]), ",")) for m in months if m < "2026-12"] + [
    "",
    "Average monthly calls in peak months (Jun-Aug, Dec-Feb): %.0f vs shoulder months: %.0f (ratio %.2fx). Busiest month: %s (%d calls); quietest: %s (%d calls)." % (
        st.mean(peakc), st.mean(offc), st.mean(peakc) / st.mean(offc), max(months, key=lambda m: cm[m]), max(cm.values()), min(months, key=lambda m: cm[m]), min(cm.values())),
    "Weather events (heat waves and cold snaps) average %.1f calls/day vs %.1f on all days." % (
        len(wx_calls) / max(1, len(wxd)), len(calls) / 700.0),
    "Miss rate on heat-wave/cold-snap days: %.1f%% vs %.1f%% overall." % (pct(sum(c["status"] != "answered" for c in wx_calls), len(wx_calls)), miss_rate),
    "Average booking lead time for non-emergency repairs booked on heat-wave/cold-snap days: %.1f days (n=%d) vs %.1f days on other days (n=%d); share waiting 4+ days: %.1f%% vs %.1f%%." % (st.mean(lt_peak), len(lt_peak), st.mean(lt_off), len(lt_off), pct(sum(1 for x in lt_peak if x >= 4), len(lt_peak)), pct(sum(1 for x in lt_off if x >= 4), len(lt_off))),
    "Weather events: " + "; ".join("%s %s to %s x%s" % w for w in wxm) + ".",
])

# ------------------------------------------------------------------ 11 business mix
rev_y = defaultdict(float)
rev_t = defaultdict(float)
cnt_t = Counter()
for j in jobs:
    y = j["completed_date"][:4]
    rev_y[y] += float(j["revenue"])
    if y == "2025":
        rev_t[j["job_type"]] += float(j["revenue"])
    cnt_t[j["job_type"]] += 1
t25 = sum(rev_t.values())
margin = defaultdict(list)
for j in jobs:
    margin[j["job_type"]].append(float(j["revenue"]) - float(j["parts_cost"]))
sec("11. Business shape", [
    "Customers: %d (%d with customer_since in the window)." % (len(T["customers"]), sum(1 for c in T["customers"] if c["customer_since"] >= "2025-01-01")),
    "Job revenue 2025: $%s; Jan-Nov 2026: $%s." % (format(int(rev_y["2025"]), ","), format(int(rev_y["2026"]), ",")),
    "2025 revenue mix measured from jobs.csv: " + ", ".join("%s %.1f%%" % (k, pct(v, t25)) for k, v in sorted(rev_t.items())) + ". (Profile estimate: repair 45%, install 35%, maintenance 15%, other 5%; 'other' is not modeled.)",
    "Jobs by type: " + ", ".join("%s %d" % (k, v) for k, v in sorted(cnt_t.items())) + ". Average revenue per job: " + ", ".join(
        "%s $%.0f" % (k, st.mean(float(j["revenue"]) for j in jobs if j["job_type"] == k)) for k in sorted(cnt_t)) + ".",
    "Installs completed from won quotes: %d; won quotes: %d (rest scheduled after 2026-11-30)." % (cnt_t["install"], win(q)),
])

# ------------------------------------------------------------------ 12 emails
em = T["email_inbox_sample"]
sec("12. Email inbox sample", [
    "Messages: %d. Category counts: " % len(em) + ", ".join("%s %d" % (k, v) for k, v in sorted(Counter(e["category"] for e in em).items(), key=lambda kv: -kv[1])) + ".",
    "Urgent: %d; needs a human: %d; after-hours arrival: %d." % (sum(e["urgency"] == "urgent" for e in em), sum(e["needs_human"] == "y" for e in em), sum(e["after_hours"] == "y" for e in em)),
])

# ------------------------------------------------------------------ checks (assertions on planted targets)
checks = [
    ("Missed call rate 20-24%", 20 <= miss_rate <= 24),
    ("Callback within 60 min under 20% of missed", pct(len(cb60), len(miss)) < 20),
    ("Never-followed quotes 38-42%", 38 <= pct(len(never), nq) <= 42),
    ("48h follow-up win rate 1.7x-2.4x the rest", 1.7 <= wr(f48) / wr(rest) <= 2.4),
    ("No-show + late cancel 8-10%", 8 <= pct(ns, done) <= 10),
    ("Invoices >45 days 11-13%", 11 <= pct(len(over), len(inv)) <= 13),
    ("Plan lapse 33-37%", 33 <= pct(len(lapsed), len(decided)) <= 37),
    ("Lapses without outreach >= 80%", pct(len(lap_no), len(lapsed)) >= 80),
    ("Review rate 5.5-6.5%", 5.5 <= pct(len(rv), len(jobs)) <= 6.5),
    ("Average rating 4.55-4.65", 4.55 <= st.mean(rt) <= 4.65),
    ("Paperwork 6-8 h/tech/week avg", 6 <= st.mean(pp) <= 8),
    ("Repeated stock-outs (every top part >= 5 events)", all(len(by_part[k]) >= 5 for k in ("capacitor", "igniter", "air_filter"))),
    ("Seasonal ratio peak/shoulder calls >= 1.3", st.mean(peakc) / st.mean(offc) >= 1.3),
    ("Foreign keys consistent", fk_bad == 0),
    ("Primary keys unique", pk_bad == 0),
    ("Temporal sanity", tmp_bad == 0),
    ("Phones 555-01xx and emails example.com", phone_bad == 0 and email_bad == 0),
]
ok_all = all(ok for _, ok in checks)

out = ["# GROUND TRUTH (hidden answer key for QA): Buckeye Comfort Heating & Cooling (FICTIONAL)", "",
       "Do not share with prospects. Every value below is computed from the generated CSVs by `verify_and_ground_truth.py`; none is typed by hand.",
       "All figures are ILLUSTRATIVE (computed from dummy data). Window: 2025-01-01 to 2026-11-30; AR as of 2026-11-30.", "",
       "## Verification summary", "", "| Check | Result |", "|---|---|"]
for name, ok in checks:
    out.append("| %s | %s |" % (name, "PASS" if ok else "FAIL"))
out += ["", "### Foreign key checks", "", "| Child column | Parent | Non-null refs | Orphans |", "|---|---|---|---|"]
for child, col, parent, n_, bad in fk_rows:
    out.append("| %s.%s | %s | %d | %d |" % (child, col, parent, n_, bad))
out += ["", "Row counts: " + ", ".join("%s %d" % (k, len(v)) for k, v in T.items()) + ".", ""]
for title, lines in M:
    out.append("## " + title)
    out.append("")
    for l in lines:
        out.append(l if (l.startswith("|") or l == "") else "- " + l)
    out.append("")
with open(os.path.join(D, "GROUND-TRUTH.md"), "w", encoding="utf-8") as f:
    f.write("\n".join(out) + "\n")
print("\n".join("%-55s %s" % (n_, "PASS" if ok else "FAIL") for n_, ok in checks))
print("FK orphans: %d | PK dup tables: %d | temporal issues: %d | phone issues: %d | email issues: %d" % (fk_bad, pk_bad, tmp_bad, phone_bad, email_bad))
sys.exit(0 if ok_all else 1)
