#!/usr/bin/env python3
"""Deterministic synthetic data generator for the FICTIONAL client
"Buckeye Comfort Heating & Cooling" (see ../00-client/PROFILE.md).

Standard library only.  Fixed seed.  Run:  python3 generate_data.py
Writes CSV files plus README.md into this folder (data/).
Everything is invented: fictional names, phones 555-01xx, emails @example.com,
no street addresses.  ILLUSTRATIVE data for sales practice/demos only.
"""
import bisect
import csv
import math
import os
import random
from collections import defaultdict
from datetime import date, datetime, timedelta

SEED = 20250101
OUT = os.path.dirname(os.path.abspath(__file__))
rnd = random.Random(SEED)

START = date(2025, 1, 1)
END = date(2026, 11, 30)
END_DT = datetime(2026, 11, 30, 23, 59, 59)
N_CUSTOMERS = 1800

# ---------------------------------------------------------------- tunables
SEASON = {1: 1.30, 2: 1.20, 3: 0.85, 4: 0.68, 5: 0.82, 6: 1.25,
          7: 1.60, 8: 1.45, 9: 0.85, 10: 0.68, 11: 0.85, 12: 1.15}
GROWTH = {2025: 1.00, 2026: 1.04}
MAINT_SEASON = {1: .5, 2: .6, 3: 1.6, 4: 2.0, 5: 1.6, 6: .8, 7: .5, 8: .6,
                9: 1.6, 10: 2.0, 11: 1.2, 12: .5}
DOW_F = [1.0, 1.0, 1.0, 1.0, 0.95, 0.55, 0.35]
TARGET_MISS = 0.22          # missed + voicemail share of inbound calls
TARGET_NOSHOW = 0.090       # no_show + late_cancel (non-install appts, tuned so overall ~9%)
TARGET_NEVER_FU = 0.40      # quotes never followed up
TARGET_LATE_INV = 0.12      # invoices outstanding > 45 days
TARGET_LAPSE = 0.35         # plan renewals lapsed
TARGET_REVIEW = 0.060       # reviews / completed jobs
TARGET_RATING = 4.60
REPAIR_MEDIAN = 500
QUOTE_MEDIAN = 9200

# ---------------------------------------------------------------- helpers
def daterange(a, b):
    d = a
    while d <= b:
        yield d
        d += timedelta(days=1)

def fdt(x):
    return x.strftime("%Y-%m-%d %H:%M:%S") if x else ""

def fd(x):
    return x.strftime("%Y-%m-%d") if x else ""

def wchoice(items, weights):
    return rnd.choices(items, weights=weights, k=1)[0]

def poisson(lam):
    if lam <= 0:
        return 0
    if lam > 25:
        return max(0, int(round(rnd.gauss(lam, math.sqrt(lam)))))
    L = math.exp(-lam)
    k, p = 0, 1.0
    while True:
        k += 1
        p *= rnd.random()
        if p <= L:
            return k - 1

def lognorm(median, sigma):
    return median * math.exp(rnd.gauss(0, sigma))

def clamp(x, lo, hi):
    return max(lo, min(hi, x))

def next_open(dt):
    """Minutes from dt until the next weekday 08:00 (office open)."""
    d = dt
    cand = datetime(d.year, d.month, d.day, 8, 0)
    if d.weekday() < 5 and d < cand:
        return (cand - d).total_seconds() / 60
    nd = d.date() + timedelta(days=1)
    while nd.weekday() >= 5:
        nd += timedelta(days=1)
    return (datetime(nd.year, nd.month, nd.day, 8, 0) - d).total_seconds() / 60

def is_open(dt):
    return dt.weekday() < 5 and 8 <= dt.hour < 17

def calibrate(base_ps, target, hi=0.97):
    """Scale factor k so mean(min(hi, k*p)) == target (bisection)."""
    lo_k, hi_k = 0.0, 50.0
    for _ in range(80):
        k = (lo_k + hi_k) / 2
        m = sum(min(hi, k * p) for p in base_ps) / len(base_ps)
        if m < target:
            lo_k = k
        else:
            hi_k = k
    return (lo_k + hi_k) / 2

def write_csv(name, cols, rows):
    with open(os.path.join(OUT, name), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(cols)
        for r in rows:
            w.writerow(["" if r.get(c) is None else r.get(c) for c in cols])
    return len(rows)

# ---------------------------------------------------------------- name data
FIRST = ("Alana Barrett Cora Dexter Elise Felix Gwen Hollis Imogen Jasper Kira Lennox Maren Nolan Odette "
         "Perrin Quinn Rhea Silas Tamsin Ulrich Vera Wendell Xena Yara Zane Abby Brent Carla Derek Ella "
         "Frank Grace Henry Irene Jonas Karen Louis Megan Neil Opal Peter Rosa Scott Tessa Victor Wanda "
         "Adrian Bridget Calvin Dana Eli Fiona Grant Holly Ivan Joanne Kyle Lydia Marco Nadia Owen "
         "Paula Raj Sandra Trent Una Vince Willa Yusuf Zoe").split()
LAST = ("Ashford Bellamy Carraway Dunmore Eastwick Fairbanks Galloway Hartwell Ingram Jessup Kingsley "
        "Lockridge Marlowe Northcott Oakhurst Pemberton Quillan Ravenscroft Stanhope Thorne Underhill "
        "Vandermeer Whitlock Yardley Zimmerman Albrecht Brandt Castellano Dellinger Engstrom Fontaine "
        "Gutierrez Halvorsen Iverson Jankowski Kowalczyk Lindqvist Mendoza Novak Okafor Petrov Quigley "
        "Rasmussen Sorensen Tillman Ulloa Vasquez Wojcik Xiong Yamamoto Zielinski Abernathy Bishop "
        "Crowley Delacroix Ellery Finch Garrick Hobart Isley Kessler Lamont Merriweather Nash Orton "
        "Prescott Radcliffe Sinclair Tennant Upshaw Vickers Whitaker Yost Zeller Hargrove Linden "
        "Moreau Pruitt Rowan Sutter Tolliver Voss Wexler").split()
CITIES = ["Dublin", "Hilliard", "Grove City", "Gahanna", "Westerville", "Reynoldsburg", "Worthington",
          "Powell", "Delaware", "Pickerington", "Canal Winchester", "Upper Arlington", "Bexley",
          "New Albany", "Lewis Center", "Groveport", "Whitehall", "Grandview Heights", "Obetz", "Galena"]
COMPANY = ["Brookview Dental Group", "Cedar Lane Bakery", "Maple Ridge Chiropractic", "Hilltop Daycare Center",
           "Northfield Accounting", "Riverbend Veterinary", "Sunrise Pilates Studio", "Oak Hollow Church Office",
           "Prairie Wind Insurance", "Lakeside Barber Co", "Evergreen Property Mgmt", "Cobblestone Pizza House",
           "Redbird Fitness", "Stonebridge Law Office", "Harvest Table Cafe", "Pinecrest Senior Apartments",
           "Willow Creek Pediatrics", "Copper Kettle Diner", "Summit Dance Academy", "Ironwood Storage Units",
           "Sparrow Hill Books", "Clearwater Laundromat", "Ridgeline Realty", "Mockingbird Montessori",
           "Fieldstone Optometry", "Blue Heron Salon", "Tamarack Hardware", "Meadowlark Daycare",
           "Foxglove Florist", "Granite Peak Climbing Gym", "Larkspur Pharmacy", "Quarry Road Auto Repair",
           "Starling Yoga", "Birchwood Condo Assoc", "Juniper Tax Service", "Beacon Hill Dental",
           "Orchard Lane Bistro", "Harbor Light Insurance", "Crescent Moon Cafe", "Windmill Farm Market",
           "Thistle & Thread Quilts", "Cardinal Tutoring Center", "Silverleaf Spa", "Sandstone Title Co",
           "Bluebonnet Bakery", "Aspen Court Offices", "Ember Grill", "Poplar Street Pediatric Therapy",
           "Kestrel Insurance", "Lantern Hall Event Space", "Whistle Stop Ice Cream", "Falcon Crest Chiropractic",
           "Daybreak Coffee House", "Pewter Mug Pub", "Alder Grove Preschool", "Cinder Block Brewery",
           "Rosewood Funeral Home", "Marigold Thrift Shop", "Heron Pond Golf Pro Shop", "Linden Row Salon",
           "Opal Street Gallery", "Tidewater Insurance", "Sable Ridge Dental", "Wrenfield Tutoring",
           "Quail Run Apartments Office", "Dovetail Furniture Gallery", "Peony Nail Studio", "Amber Gate Storage",
           "Cobalt Creek Physio", "Hazel Dell Nursery", "Plumtree Pet Boarding", "Westbrook Vision Care",
           "Olive Branch Deli", "Gable End Realty", "Tern Point Marketing Studio", "Fernhill Counseling",
           "Bramble Bakery", "Saddlebrook Equestrian Office", "Cottonwood Dental", "Pioneer Trail Insurance",
           "Moonstone Jewelers", "Applewood Learning Center", "Kingfisher Fitness", "Halcyon Wellness",
           "Eastbank Credit Counseling", "Gilded Oak Antiques", "Harrow Street Pharmacy", "Loon Lake Marina Office",
           "Magnolia Tea Room", "Nutmeg Bakery", "Primrose Preschool", "Quiet Pines Veterinary"]

# ---------------------------------------------------------------- technicians
TECHS = [
    dict(tech_id="T01", name="Marcus Hale", role="Lead Service Tech / Install Crew Lead", hire_date=date(2013, 3, 4),
         hourly_cost=46.0, certifications="EPA 608 Universal; NATE", paperwork_base=6.6, review_ask=0.55),
    dict(tech_id="T02", name="Priya Venkataraman", role="Senior Service Tech / Install Crew Lead", hire_date=date(2015, 6, 15),
         hourly_cost=42.0, certifications="EPA 608 Universal; NATE", paperwork_base=7.2, review_ask=0.40),
    dict(tech_id="T03", name="Dominic Reyes", role="Senior Service Tech / Estimator Ride-along", hire_date=date(2017, 9, 11),
         hourly_cost=39.0, certifications="EPA 608 Universal", paperwork_base=7.5, review_ask=0.30),
    dict(tech_id="T04", name="Hannah Brightwater", role="Service Tech (Heating specialist)", hire_date=date(2019, 4, 22),
         hourly_cost=35.0, certifications="EPA 608 Type II", paperwork_base=7.0, review_ask=0.22),
    dict(tech_id="T05", name="Tyrell Okonkwo-Bell", role="Service Tech (Cooling specialist)", hire_date=date(2021, 2, 8),
         hourly_cost=32.0, certifications="EPA 608 Type II", paperwork_base=6.3, review_ask=0.12),
    dict(tech_id="T06", name="Lucia Fernsby", role="Junior Service Tech", hire_date=date(2023, 7, 17),
         hourly_cost=27.0, certifications="EPA 608 Core; apprenticeship graduate", paperwork_base=7.9, review_ask=0.08),
]
TECH_IDS = [t["tech_id"] for t in TECHS]
TECH = {t["tech_id"]: t for t in TECHS}

# ---------------------------------------------------------------- weather events
weather_events = []
day_weather = {}

def add_weather(start, length, etype, mult):
    for i in range(length):
        d = start + timedelta(days=i)
        if START <= d <= END:
            day_weather[d] = max(day_weather.get(d, 1.0), round(mult, 2))
    if START <= start <= END:
        weather_events.append(dict(start_date=start, end_date=min(END, start + timedelta(days=length - 1)),
                                   event_type=etype, demand_multiplier=round(mult, 2)))

for yr in (2025, 2026):
    for _ in range(rnd.randint(3, 4)):   # heat waves
        add_weather(date(yr, rnd.choice([6, 7, 7, 8]), rnd.randint(1, 24)), rnd.randint(3, 6), "heat_wave", rnd.uniform(1.7, 2.3))
    for _ in range(rnd.randint(2, 3)):   # winter cold snaps
        add_weather(date(yr, rnd.choice([1, 2]), rnd.randint(2, 24)), rnd.randint(2, 4), "cold_snap", rnd.uniform(1.8, 2.4))
    if yr == 2025:
        add_weather(date(yr, 12, rnd.randint(5, 20)), rnd.randint(2, 4), "cold_snap", rnd.uniform(1.8, 2.4))
    for _ in range(3):                   # minor storms
        add_weather(date(yr, rnd.randint(3, 11), rnd.randint(1, 26)), rnd.randint(1, 2), "storm", rnd.uniform(1.25, 1.5))
weather_events.sort(key=lambda e: e["start_date"])
for i, e in enumerate(weather_events, 1):
    e["event_id"] = "WX%03d" % i

ALL_DAYS = list(daterange(START, END))
DAY_IDX = {d: SEASON[d.month] * GROWTH[d.year] * day_weather.get(d, 1.0) for d in ALL_DAYS}

# ================================================================= CALLS
WD_H = [0.12] * 6 + [0.5, 3, 6, 7, 7, 6, 5, 5.5, 5.5, 5, 4.5, 3.5, 2.5, 2, 1.5, 1, 0.5, 0.25]
WE_H = [0.1] * 7 + [1, 3, 4, 5, 5, 5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5, 0.25, 0.1]
REASONS = ["repair_request", "new_inquiry", "maintenance_scheduling", "quote_or_estimate", "billing",
           "reschedule_cancel", "plan_question", "parts_or_warranty", "wrong_number_spam"]
REASON_W = [43, 10, 12, 7, 6, 8, 4, 3, 7]

def base_miss_p(dt, idx):
    dow, h = dt.weekday(), dt.hour
    if dow == 6:
        p = 0.62
    elif dow == 5:
        p = 0.42 if 8 <= h < 16 else 0.62
    else:
        if h < 7:
            p = 0.85
        elif h < 8:
            p = 0.32
        elif h < 12:
            p = 0.17
        elif h < 17:
            p = 0.13
        elif h < 18:
            p = 0.40
        elif h < 21:
            p = 0.58
        else:
            p = 0.80
        if 8 <= h < 12 and idx >= 1.3:      # peak mornings: phones swamped
            p += 0.13
    if idx >= 1.3:
        p += 0.04
    return p

calls = []
for d in ALL_DAYS:
    n = poisson(21.0 * DAY_IDX[d] * DOW_F[d.weekday()])
    hw = WD_H if d.weekday() < 5 else WE_H
    for _ in range(n):
        h = wchoice(range(24), hw)
        ts = datetime(d.year, d.month, d.day, h, rnd.randint(0, 59), rnd.randint(0, 59))
        after = h < 7 or h >= 20
        rw = list(REASON_W)
        if after:
            rw[0] *= 2.2
            rw[1] *= 0.6
        reason = wchoice(REASONS, rw)
        calls.append(dict(ts=ts, reason=reason, idx=DAY_IDX[d],
                          caller_type="new" if reason == "new_inquiry" else ("unknown" if reason == "wrong_number_spam" else "existing")))
calls.sort(key=lambda c: c["ts"])
K_MISS = calibrate([base_miss_p(c["ts"], c["idx"]) for c in calls], TARGET_MISS)
for c in calls:
    c["p"] = min(0.97, K_MISS * base_miss_p(c["ts"], c["idx"]))
    c["miss"] = rnd.random() < c["p"]
tgt = int(round(TARGET_MISS * len(calls)))
cur = sum(1 for c in calls if c["miss"])
if cur < tgt:
    pool = sorted([c for c in calls if not c["miss"]], key=lambda c: rnd.random() ** (1.0 / max(c["p"], 0.01)), reverse=True)
    for c in pool[:tgt - cur]:
        c["miss"] = True
elif cur > tgt:
    pool = sorted([c for c in calls if c["miss"]], key=lambda c: rnd.random() ** (1.0 / max(1.0 - c["p"], 0.01)), reverse=True)
    for c in pool[:cur - tgt]:
        c["miss"] = False
for c in calls:
    p = c["p"]
    after = c["ts"].hour < 7 or c["ts"].hour >= 18 or c["ts"].weekday() >= 5
    if c["miss"]:
        c["status"] = "voicemail" if rnd.random() < (0.60 if after else 0.35) else "missed"
    else:
        c["status"] = "answered"
    if c["status"] == "answered":
        c["duration_sec"] = int(clamp(lognorm(250, 0.6), 35, 1500))
    elif c["status"] == "voicemail":
        c["duration_sec"] = rnd.randint(12, 75)
    else:
        c["duration_sec"] = 0
    c["callback_minutes"] = None
    if c["status"] != "answered" and c["reason"] != "wrong_number_spam" and rnd.random() < 0.74:
        if rnd.random() < 0.13:
            cb = rnd.uniform(4, 58)
        else:
            if is_open(c["ts"]):
                cb = rnd.uniform(65, 330)
            else:
                cb = next_open(c["ts"]) + rnd.uniform(10, 150)
            if rnd.random() < 0.16:
                cb += 1440 * rnd.uniform(1, 3)
        c["callback_minutes"] = int(round(cb))
for i, c in enumerate(calls, 1):
    c["call_id"] = "CL%06d" % i
    if c["caller_type"] == "new":
        c["_phone"] = "614-555-01%02d" % rnd.randint(0, 99)

# ================================================================= LEADS
leads = []

def resp_minutes_nonphone(ts, source):
    if rnd.random() < (0.05 if source == "referral" else 0.14):
        return None
    if is_open(ts):
        return int(clamp(lognorm(25, 0.9), 2, 600))
    return int(next_open(ts) + rnd.uniform(0, 150))

def book_prob(source, resp):
    base = {"referral": .55, "phone": .42, "web": .28, "ads": .22}[source]
    if resp is None:
        return 0.0
    m = 1.25 if resp <= 30 else (1.0 if resp <= 240 else (0.62 if resp <= 1440 else 0.38))
    return min(0.9, base * m)

def make_lead(ts, source, detail, interest, resp, call=None):
    L = dict(created_at=ts, source=source, source_detail=detail, service_interest=interest,
             first_response_minutes=resp, call=call)
    pb = book_prob(source, resp)
    booked = rnd.random() < pb
    book_dt = None
    if booked and resp is not None:
        book_dt = ts + timedelta(minutes=resp + rnd.randint(5, 120))
        if book_dt > END_DT:
            booked = False
    L["booked"] = booked
    L["book_dt"] = book_dt
    if booked:
        L["status"], L["lost_reason"] = "booked", None
    elif resp is None:
        L["status"], L["lost_reason"] = "no_response", "never_contacted"
    elif (END_DT - ts).days < 30 and rnd.random() < 0.6:
        L["status"], L["lost_reason"] = "open", None
    else:
        L["status"] = "lost"
        L["lost_reason"] = wchoice(["price", "went_with_competitor", "bad_timing", "stopped_responding"], [30, 25, 20, 25])
    leads.append(L)
    return L

INTEREST = ["repair", "replacement", "maintenance"]
for c in calls:
    if c["reason"] != "new_inquiry":
        continue
    interest = wchoice(INTEREST, [52, 28, 20])
    if c["status"] == "answered":
        if rnd.random() < 0.92:
            c["lead"] = make_lead(c["ts"], "phone", "inbound_call", interest, rnd.randint(0, 3), call=c)
    elif c["callback_minutes"] is not None and rnd.random() < 0.85:
        ts = c["ts"] + timedelta(minutes=c["callback_minutes"])
        if ts <= END_DT:
            c["lead"] = make_lead(ts, "phone", "inbound_call_missed_then_callback", interest, c["callback_minutes"], call=c)

NONPHONE = [("web", 800, ["contact_form", "quote_form", "chat_widget_form"]),
            ("ads", 420, ["google_ads", "facebook_ads", "local_services_ads"]),
            ("referral", 260, ["customer_referral", "neighbor_referral", "contractor_referral"])]
day_w = [DAY_IDX[d] * DOW_F[d.weekday()] for d in ALL_DAYS]
for src, n, details in NONPHONE:
    for _ in range(n):
        d = rnd.choices(ALL_DAYS, weights=day_w, k=1)[0]
        h = wchoice(range(24), [0.3] * 6 + [1, 2, 3, 4, 4, 4, 4, 3.5, 3, 3, 3, 3, 3, 3.5, 4, 4, 3, 2][:18])
        ts = datetime(d.year, d.month, d.day, h, rnd.randint(0, 59), rnd.randint(0, 59))
        interest = wchoice(INTEREST, [45, 38, 17] if src == "ads" else [50, 28, 22])
        make_lead(ts, src, rnd.choice(details), interest, resp_minutes_nonphone(ts, src))

leads.sort(key=lambda L: L["created_at"])
for i, L in enumerate(leads, 1):
    L["lead_id"] = "LD%06d" % i
    if L["call"] is not None:
        L["call"]["lead_id"] = L["lead_id"]

# ================================================================= CUSTOMERS
def rand_phone():
    return "614-555-01%02d" % rnd.randint(0, 99)

used_emails = set()

def make_identity(company=None):
    f, l = rnd.choice(FIRST), rnd.choice(LAST)
    base = "%s.%s" % (f.lower(), l.lower())
    n = 0
    email = "%s@example.com" % base
    while email in used_emails:
        n += 1
        email = "%s%d@example.com" % (base, n)
    used_emails.add(email)
    return f, l, email

booked_leads = [L for L in leads if L["booked"]]
n_new = len(booked_leads)
assert n_new < N_CUSTOMERS - 400, n_new
n_legacy = N_CUSTOMERS - n_new
customers = []
for L in booked_leads:
    customers.append(dict(created=L["book_dt"].date(), lead=L, legacy=False))
for _ in range(n_legacy):
    days_back = int((rnd.random() ** 1.5) * 5000) + 1
    customers.append(dict(created=date(2024, 12, 31) - timedelta(days=days_back), lead=None, legacy=True))
customers.sort(key=lambda c: (c["created"], rnd.random()))

commercial_names = list(COMPANY)
rnd.shuffle(commercial_names)
cn_i = 0
for i, c in enumerate(customers, 1):
    c["customer_id"] = "C%04d" % i
    seg = "commercial_light" if rnd.random() < (0.05 if c["legacy"] else 0.03) else "residential"
    f, l, email = make_identity()
    if seg == "commercial_light" and cn_i < len(commercial_names):
        c["company"] = commercial_names[cn_i]
        cn_i += 1
    else:
        seg, c["company"] = "residential", ""
    c.update(segment=seg, first_name=f, last_name=l, email=email,
             phone=(c["lead"]["call"]["_phone"] if (c["lead"] and c["lead"]["call"] and "_phone" in c["lead"]["call"]) else rand_phone()),
             city=wchoice(CITIES, [10, 8, 8, 7, 7, 6, 6, 5, 5, 5, 4, 4, 3, 3, 3, 3, 3, 2, 2, 2]),
             system_type=wchoice(["central_ac_and_gas_furnace", "heat_pump", "gas_furnace_only", "central_ac_only", "dual_fuel"], [52, 14, 14, 8, 12]),
             system_age=int(clamp(rnd.gauss(11, 5.5), 1, 28)),
             preferred_contact=wchoice(["phone", "text", "email"], [45, 35, 20]),
             acquisition_source=(c["lead"]["source"] if c["lead"] else wchoice(["referral", "phone", "web", "ads", "legacy_unknown"], [30, 25, 15, 8, 22])),
             lead_id=c["lead"]["lead_id"] if c["lead"] else None)
    if c["lead"]:
        c["lead"]["customer_id"] = c["customer_id"]
CUST = {c["customer_id"]: c for c in customers}
COMM = [c for c in customers if c["segment"] == "commercial_light"]
# chronic late payers: handful of commercial-ish + a few residential repeat offenders
chronic = set()
elig_comm = [c for c in COMM if c["created"] <= date(2025, 6, 1)]
for c in rnd.sample(elig_comm, min(9, len(elig_comm))):
    chronic.add(c["customer_id"])
elig_res = [c for c in customers if c["segment"] == "residential" and c["created"] <= date(2025, 6, 1)]
for c in rnd.sample(elig_res, 3):
    chronic.add(c["customer_id"])
slow = set()
for c in rnd.sample(customers, 45):
    if c["customer_id"] not in chronic:
        slow.add(c["customer_id"])
for c in customers:
    c["payer_profile"] = "chronic_late" if c["customer_id"] in chronic else ("slow" if c["customer_id"] in slow else "normal")
    w = lognorm(1.0, 0.5)
    if c["segment"] == "commercial_light":
        w *= 3
    if c["customer_id"] in chronic:
        w *= 3
    c["w"] = w
created_dates = [c["created"] for c in customers]
cum_all, cum_est = [], []
a = b = 0.0
for c in customers:
    a += c["w"]
    b += c["w"] * (3.0 if c["system_age"] >= 10 else 1.0)
    cum_all.append(a)
    cum_est.append(b)

def pick_customer(d, cum):
    m = bisect.bisect_right(created_dates, d)
    r = rnd.random() * cum[m - 1]
    return customers[bisect.bisect_left(cum, r, 0, m)]

# phones/customer for existing-caller calls
for c in calls:
    if c["caller_type"] == "existing":
        cu = pick_customer(c["ts"].date(), cum_all)
        c["customer_id"], c["caller_phone"] = cu["customer_id"], cu["phone"]
    elif c["caller_type"] == "new":
        c["caller_phone"] = c["_phone"]
        if c.get("lead") and c["lead"].get("customer_id"):
            c["customer_id"] = c["lead"]["customer_id"]
    else:
        c["caller_phone"] = rand_phone()

# ================================================================= INVENTORY (stock-outs)
PARTS = [  # name, sku, count, season weights by month, restock days range
    ("capacitor", "CAP-45-5", 13, {6: 3, 7: 4, 8: 3, 9: 1}, (3, 9)),
    ("igniter", "IGN-HSI-01", 11, {11: 1, 12: 3, 1: 4, 2: 3}, (4, 12)),
    ("air_filter", "FLT-16X25", 9, {3: 2, 4: 3, 5: 2, 9: 2, 10: 3}, (2, 6)),
    ("contactor", "CON-2P-30A", 8, {6: 3, 7: 4, 8: 3}, (3, 8)),
    ("blower_motor", "BLW-HP50", 5, {1: 2, 2: 1, 7: 2, 8: 2}, (5, 14)),
    ("flame_sensor", "FLM-SNS-02", 6, {12: 2, 1: 3, 2: 2}, (3, 9)),
    ("thermostat", "TST-PRG-01", 5, {m: 1 for m in range(1, 13)}, (4, 10)),
    ("condensate_pump", "CPM-110", 5, {6: 2, 7: 3, 8: 2}, (3, 8)),
]
inv_events = []
for name, sku, cnt, sw, (lo, hi) in PARTS:
    picked = []
    tries = 0
    while len(picked) < cnt and tries < 5000:
        tries += 1
        d = rnd.choices(ALL_DAYS, weights=[sw.get(x.month, 0.15) for x in ALL_DAYS], k=1)[0]
        if all(abs((d - p).days) >= 25 for p in picked):
            picked.append(d)
    picked.sort()
    for n, d in enumerate(picked, 1):
        dd = rnd.randint(lo, hi)
        inv_events.append(dict(part_name=name, sku=sku, stockout_date=d, restock_date=d + timedelta(days=dd),
                               delay_days=dd, recurrence_index=n, reported_by=rnd.choice(TECH_IDS),
                               supplier=rnd.choice(["Supplier A (fictional)", "Supplier B (fictional)"])))
inv_events.sort(key=lambda e: (e["stockout_date"], e["part_name"]))
for i, e in enumerate(inv_events, 1):
    e["event_id"] = "SO%03d" % i
    e["jobs_delayed"] = 0
INV_BY_PART = defaultdict(list)
for e in inv_events:
    INV_BY_PART[e["part_name"]].append(e)

def active_stockout(part, d):
    for e in INV_BY_PART.get(part, []):
        if e["stockout_date"] <= d < e["restock_date"]:
            return e
    return None

# ================================================================= MAINTENANCE PLANS
TIERS = [("Basic", 299), ("Plus", 419), ("Premium", 599)]
plans = []
plan_requests = []   # (customer, target_date, plan)
P_OUTREACH, R_OUT_Y = 0.28, 0.90
R_OUT_N = (1 - TARGET_LAPSE - P_OUTREACH * R_OUT_Y) / (1 - P_OUTREACH)

_acc = {"out": rnd.random(), "ry": rnd.random(), "rn": rnd.random()}

def strat(key, p):
    """Systematic (stratified) Bernoulli draw: hits rate p almost exactly over many calls."""
    _acc[key] += p
    if _acc[key] >= 1.0:
        _acc[key] -= 1.0
        return True
    return False

def build_chain(cust, start):
    tier, price = wchoice(TIERS, [50, 35, 15])
    term = 1
    while start <= END:
        due = start + timedelta(days=365)
        row = dict(customer_id=cust["customer_id"], plan_tier=tier, annual_price=price, term_no=term,
                   start_date=start, renewal_due=due)
        if due <= END:
            out = strat("out", P_OUTREACH)
            ren = strat("ry", R_OUT_Y) if out else strat("rn", R_OUT_N)
            row.update(outreach="y" if out else "n", renewed="y" if ren else "n",
                       outreach_date=due - timedelta(days=rnd.randint(10, 35)) if out else None)
        else:
            row.update(outreach=None, renewed="pending", outreach_date=None)
            if due - timedelta(days=30) <= END and rnd.random() < P_OUTREACH:
                row.update(outreach="y", outreach_date=min(END, due - timedelta(days=rnd.randint(10, 29))))
        if due >= START:
            plans.append(row)
        if row["renewed"] != "y":
            break
        start, term = due, term + 1

for c in customers:
    if c["legacy"] and rnd.random() < 0.45:
        build_chain(c, date(2023, 12, 1) + timedelta(days=rnd.randint(0, (END - date(2023, 12, 1)).days)))
    elif (not c["legacy"]) and rnd.random() < 0.25:
        s = c["created"] + timedelta(days=rnd.randint(0, 90))
        if s <= END:
            build_chain(c, s)
plans.sort(key=lambda p: (p["start_date"], p["customer_id"]))
for i, p in enumerate(plans, 1):
    p["plan_id"] = "MP%04d" % i

# ================================================================= APPOINTMENT REQUESTS
requests = []   # dict(req_dt, earliest, type, customer, lead, emergency, plan, via)

def biz_time(d):
    h = wchoice(range(7, 20), [2, 5, 6, 6, 5, 4, 4, 4, 3, 3, 2, 1, 1])
    return datetime(d.year, d.month, d.day, h, rnd.randint(0, 59))

for d in ALL_DAYS:
    idx, f = DAY_IDX[d], DOW_F[d.weekday()]
    for _ in range(poisson(5.2 * idx * f)):                 # repair demand (existing customers)
        t = biz_time(d)
        emerg = rnd.random() < (0.38 if idx >= 1.3 else 0.25)
        earliest = t.date() if (emerg and t.hour < 16) else t.date() + timedelta(days=1 if emerg else rnd.randint(0, 2))
        requests.append(dict(req_dt=t, earliest=earliest, type="repair", customer=pick_customer(d, cum_all),
                             lead=None, emergency=emerg, plan=None))
    for _ in range(poisson(0.88 * idx * f)):                # replacement estimates
        t = biz_time(d)
        requests.append(dict(req_dt=t, earliest=t.date() + timedelta(days=rnd.randint(1, 4)), type="estimate",
                             customer=pick_customer(d, cum_est), lead=None, emergency=False, plan=None))
    for _ in range(poisson(1.1 * MAINT_SEASON[d.month] * f)):   # non-member tune-ups
        t = biz_time(d)
        requests.append(dict(req_dt=t, earliest=t.date() + timedelta(days=rnd.randint(2, 9)), type="maintenance",
                             customer=pick_customer(d, cum_all), lead=None, emergency=False, plan=None))
for c in customers:           # first appointment for customers won from leads
    L = c["lead"]
    if L:
        typ = {"repair": "repair", "replacement": "estimate", "maintenance": "maintenance"}[L["service_interest"]]
        emerg = typ == "repair" and rnd.random() < 0.25
        t = L["book_dt"]
        earliest = t.date() if (emerg and t.hour < 16) else t.date() + timedelta(days=1 if emerg else rnd.randint(1, 4))
        requests.append(dict(req_dt=t, earliest=earliest, type=typ, customer=c, lead=L, emergency=emerg, plan=None))
for p in plans:               # plan tune-up visits (spring cooling, fall heating)
    c = CUST[p["customer_id"]]
    cands = []
    for y in (2024, 2025, 2026):
        cands.append(date(y, 4, 1) + timedelta(days=rnd.randint(0, 60)))
        cands.append(date(y, 9, 15) + timedelta(days=rnd.randint(0, 45)))
    for target in cands:
        if p["start_date"] + timedelta(days=10) <= target <= p["renewal_due"] - timedelta(days=10) and START <= target <= END:
            if rnd.random() < 0.88:
                t = datetime(target.year, target.month, target.day, rnd.randint(8, 16), rnd.randint(0, 59)) - timedelta(days=rnd.randint(5, 28))
                if t.date() < p["start_date"]:
                    t = datetime(p["start_date"].year, p["start_date"].month, p["start_date"].day, 10, 0)
                requests.append(dict(req_dt=t, earliest=target, type="maintenance", customer=c, lead=None,
                                     emergency=False, plan=p))
requests.sort(key=lambda r: r["req_dt"])

# ================================================================= SCHEDULER
load = defaultdict(int)
_off = {}

def tech_off(d, t):
    """~9% of tech-days unavailable (PTO, training, sick); deterministic per (day, tech)."""
    k = (d, t)
    if k not in _off:
        _off[k] = d.weekday() < 5 and rnd.random() < 0.09
    return _off[k]

UNITS = {"repair": 1, "maintenance": 1, "estimate": 1, "install": 2}
ALLOWED = {"repair": TECH_IDS, "maintenance": TECH_IDS, "estimate": ["T01", "T02", "T03"], "install": ["T01", "T02"]}

def schedule(atype, earliest, emergency):
    u = UNITS[atype]
    d = earliest
    for _ in range(400):
        dow = d.weekday()
        cands = []
        if dow < 5:
            cands = [(t, 4) for t in ALLOWED[atype] if not tech_off(d, t)]
        elif dow == 5 and atype != "install" and (emergency or (d - earliest).days >= 5):
            wk = d.isocalendar()[1]
            i = (wk * 2) % 6
            cands = [(t, 2) for t in (TECH_IDS[i], TECH_IDS[(i + 1) % 6]) if t in ALLOWED[atype]]
        elif dow == 6 and emergency and atype == "repair":
            cands = [(TECH_IDS[d.isocalendar()[1] % 6], 1)]
        best, bl = [], 99
        for t, cap in cands:
            l = load[(d, t)]
            if l + u <= cap:
                if l < bl:
                    best, bl = [t], l
                elif l == bl:
                    best.append(t)
        if best:
            t = rnd.choice(best)
            slot = load[(d, t)]
            load[(d, t)] += u
            hour = 8 + 2 * slot if d.weekday() < 5 else 9 + 2 * slot
            return d, t, hour
        d += timedelta(days=1)
    raise RuntimeError("no capacity")

appts = []
for r in requests:
    d, t, hour = schedule(r["type"], r["earliest"], r["emergency"])
    cust = r["customer"]
    sched = datetime(d.year, d.month, d.day, hour, rnd.choice([0, 0, 0, 30]))
    reminder = "na" if r["emergency"] else ("y" if rnd.random() < 0.82 else "n")
    via = r["lead"]["source"] if r["lead"] else wchoice(["phone", "web", "text"], [72, 20, 8])
    appts.append(dict(customer=cust, lead=r["lead"], type=r["type"], booked_at=r["req_dt"], sched=sched, tech=t,
                      reminder=reminder, emergency=r["emergency"], plan=r["plan"], via=via, quote=None))

# statuses for non-install appts
def risk(a):
    base = {"repair": 0.07, "maintenance": 0.12, "estimate": 0.14}[a["type"]]
    if a["emergency"]:
        base = 0.02
    if a["reminder"] == "n":
        base *= 2.2
    if (a["sched"].date() - a["booked_at"].date()).days > 7:
        base *= 1.4
    if a["sched"].weekday() == 0:
        base *= 1.2
    return base

in_window = [a for a in appts if a["sched"].date() <= END]
K_NS = calibrate([risk(a) for a in in_window], TARGET_NOSHOW, hi=0.6)
for a in appts:
    if a["sched"].date() > END:
        a["status"] = "booked"
    elif rnd.random() < min(0.6, K_NS * risk(a)):
        a["status"] = "no_show" if rnd.random() < 0.66 else "late_cancel"
    else:
        a["status"] = "completed"

# ================================================================= QUOTES
estimates_done = sorted([a for a in appts if a["type"] == "estimate" and a["status"] == "completed"],
                        key=lambda a: a["sched"])
quotes = []
for a in estimates_done:
    cust = a["customer"]
    amount = clamp(lognorm(QUOTE_MEDIAN, 0.28) * (1.0 + 0.012 * (cust["system_age"] - 11)), 4800, 19500)
    sent = a["sched"] + timedelta(hours=rnd.randint(2, 40))
    if sent > END_DT:
        sent = a["sched"] + timedelta(hours=3)
    quotes.append(dict(appt=a, customer=cust, tech=a["tech"], amount=int(round(amount, -1)),
                       sent_at=sent, tier=wchoice(["good", "better", "best"], [25, 50, 25])))
nq = len(quotes)
order = list(range(nq))
rnd.shuffle(order)
n_never = int(round(TARGET_NEVER_FU * nq))
n_fast = int(round(0.62 * (nq - n_never)))
for k, qi in enumerate(order):
    q = quotes[qi]
    if k < n_never:
        q["bucket"] = "none"
    elif k < n_never + n_fast:
        q["bucket"] = "within_48h"
    else:
        q["bucket"] = "late"
    if q["bucket"] == "none":
        q["fu_count"], q["fu_hours"] = 0, None
    elif q["bucket"] == "within_48h":
        q["fu_count"] = wchoice([1, 2, 3, 4], [45, 35, 15, 5])
        q["fu_hours"] = round(clamp(lognorm(18, 0.8), 1, 48), 1)
    else:
        q["fu_count"] = wchoice([1, 2, 3, 4], [55, 28, 12, 5])
        q["fu_hours"] = round(clamp(lognorm(110, 0.6), 49.5, 336), 1)
    age = (END_DT - q["sent_at"]).days
    p_open = 0.8 if age < 14 else (0.5 if age < 30 else (0.2 if age < 45 else 0.04))
    q["open"] = rnd.random() < p_open
WIN_P = {"within_48h": 0.44, "late": 0.235, "none": 0.215}
for bucket, p in WIN_P.items():
    dec = [q for q in quotes if q["bucket"] == bucket and not q["open"]]
    nwin = int(round(p * len(dec)))
    keyed = sorted(dec, key=lambda q: rnd.random() ** (1.0 / (1.15 if q["amount"] < 8000 else (0.85 if q["amount"] > 11500 else 1.0))), reverse=True)
    wins = set(id(q) for q in keyed[:nwin])
    for q in dec:
        q["outcome"] = "won" if id(q) in wins else "lost"
for q in quotes:
    if q["open"]:
        q["outcome"], q["decided_at"], q["lost_reason"] = "open", None, None
    elif q["outcome"] == "won":
        days = rnd.randint(2, 12) if q["bucket"] == "within_48h" else rnd.randint(6, 35)
        q["decided_at"] = min(END_DT, q["sent_at"] + timedelta(days=days, hours=rnd.randint(0, 8)))
        q["lost_reason"] = None
    else:
        q["decided_at"] = min(END_DT, q["sent_at"] + timedelta(days=rnd.randint(14, 60)))
        q["lost_reason"] = wchoice(["price", "went_with_competitor", "no_response_to_us", "deferred_project"],
                                   [12, 22, 56, 10] if q["bucket"] == "none" else [40, 30, 8, 22])
quotes.sort(key=lambda q: q["sent_at"])
for i, q in enumerate(quotes, 1):
    q["quote_id"] = "Q%05d" % i
    q["appt"]["quote"] = q

# install appointments for won quotes
for q in sorted([q for q in quotes if q["outcome"] == "won"], key=lambda q: q["decided_at"]):
    req = q["decided_at"] + timedelta(days=rnd.randint(0, 2))
    earliest = req.date() + timedelta(days=rnd.randint(5, 21))
    d, t, hour = schedule("install", earliest, False)
    sched = datetime(d.year, d.month, d.day, 8, 0)
    a = dict(customer=q["customer"], lead=None, type="install", booked_at=min(req, END_DT), sched=sched, tech=t,
             reminder="y", emergency=False, plan=None, via="phone", quote=q,
             status="booked" if d > END else "completed")
    appts.append(a)

reached = [a for a in appts if a["sched"].date() <= END]
tgt = int(round(0.090 * len(reached)))
cur = sum(1 for a in reached if a["status"] in ("no_show", "late_cancel"))
flex = [a for a in reached if a["type"] in ("repair", "maintenance") and not a["emergency"]]
if cur < tgt:
    pool = sorted([a for a in flex if a["status"] == "completed"], key=lambda a: rnd.random() ** (1.0 / risk(a)), reverse=True)
    for a in pool[:tgt - cur]:
        a["status"] = "no_show" if rnd.random() < 0.66 else "late_cancel"
elif cur > tgt:
    pool = sorted([a for a in flex if a["status"] in ("no_show", "late_cancel")], key=lambda a: rnd.random() ** (1.0 / (1.0 - risk(a))), reverse=True)
    for a in pool[:cur - tgt]:
        a["status"] = "completed"

appts.sort(key=lambda a: (a["sched"], a["customer"]["customer_id"]))
for i, a in enumerate(appts, 1):
    a["appointment_id"] = "AP%06d" % i

# ================================================================= JOBS
PART_NEED = [("capacitor", 18), ("igniter", 8), ("air_filter", 10), ("contactor", 9), ("blower_motor", 4),
             ("flame_sensor", 4), ("thermostat", 6), ("condensate_pump", 3), ("none", 38)]
SEASON_PART = {"capacitor": {6: 2, 7: 2.5, 8: 2.2}, "contactor": {6: 2, 7: 2.5, 8: 2.2}, "condensate_pump": {7: 2, 8: 2},
               "igniter": {12: 3, 1: 3.5, 2: 3}, "flame_sensor": {12: 3, 1: 3.5, 2: 3},
               "air_filter": {3: 1.5, 4: 2, 5: 1.5, 9: 1.8, 10: 2}}
jobs = []
for a in appts:
    if a["status"] != "completed" or a["type"] == "estimate":
        continue
    d = a["sched"].date()
    j = dict(appt=a, customer=a["customer"], tech=a["tech"], type=a["type"], job_date=d,
             part_needed=None, delay_days=0, event=None, quote=a["quote"], plan=a["plan"])
    if a["type"] == "repair":
        major = rnd.random() < 0.07
        rev = lognorm(1900, 0.35) if major else lognorm(REPAIR_MEDIAN, 0.5)
        if a["emergency"]:
            rev *= 1.2
        rev = clamp(rev, 89, 6500)
        j["parts_cost"] = rev * rnd.uniform(0.22, 0.40)
        j["labor_hours"] = round(clamp(rnd.uniform(4, 8) if major else lognorm(1.7, 0.4), 0.75, 8), 1)
        pw = [w * SEASON_PART.get(n, {}).get(d.month, 1.0) for n, w in PART_NEED]
        part = wchoice([n for n, _ in PART_NEED], pw)
        if part != "none":
            j["part_needed"] = part
            ev = active_stockout(part, d)
            if ev and rnd.random() < 0.9:
                dly = (ev["restock_date"] - d).days + rnd.randint(0, 1)
                dly = max(1, min(dly, (END - d).days))
                j["delay_days"], j["event"] = dly, ev
                ev["jobs_delayed"] += 1
    elif a["type"] == "maintenance":
        if a["plan"]:
            rev = a["plan"]["annual_price"] / 2.0 * rnd.uniform(0.95, 1.05)
        else:
            rev = rnd.uniform(189, 289)
        j["parts_cost"] = rev * rnd.uniform(0.04, 0.10)
        j["labor_hours"] = round(rnd.uniform(0.8, 1.7), 1)
    else:
        q = a["quote"]
        rev = q["amount"] * rnd.uniform(0.97, 1.04)
        j["parts_cost"] = rev * rnd.uniform(0.40, 0.52)
        j["labor_hours"] = round(clamp(14 + rev / 1000.0 * 1.6 + rnd.gauss(0, 3), 12, 42), 1)
        q["install_job"] = j
    j["revenue"] = round(rev, 2)
    j["parts_cost"] = round(j["parts_cost"], 2)
    j["completed_date"] = d + timedelta(days=j["delay_days"])
    jobs.append(j)
jobs.sort(key=lambda j: (j["job_date"], j["appt"]["appointment_id"]))
for i, j in enumerate(jobs, 1):
    j["job_id"] = "J%06d" % i

# ================================================================= INVOICES
invoices = []
for j in jobs:
    c = j["customer"]
    issued = j["completed_date"]
    terms = 30 if c["segment"] == "commercial_light" else 15
    invoices.append(dict(job=j, customer=c, amount=j["revenue"], issued=issued, due=issued + timedelta(days=terms),
                         terms=terms, late45=False))
invoices.sort(key=lambda v: (v["issued"], v["job"]["job_id"]))
for i, v in enumerate(invoices, 1):
    v["invoice_id"] = "IV%06d" % i
N_INV = len(invoices)
quota = int(round(TARGET_LATE_INV * N_INV))
elig = [v for v in invoices if v["issued"] <= END - timedelta(days=46)]
for v in elig:
    pr = v["customer"]["payer_profile"]
    if pr == "chronic_late" and rnd.random() < 0.68:
        v["late45"] = True
    elif pr == "slow" and rnd.random() < 0.30:
        v["late45"] = True
have = sum(1 for v in invoices if v["late45"])
assert have < quota, (have, quota)
rest = [v for v in elig if not v["late45"]]
rest.sort(key=lambda v: rnd.random() ** (1.0 / (1.0 + v["amount"] / 4000.0)), reverse=True)
for v in rest[:quota - have]:
    v["late45"] = True
for v in invoices:
    iss = v["issued"]
    if v["late45"]:
        pr = v["customer"]["payer_profile"]
        dp = rnd.randint(55, 125) if pr == "chronic_late" else int(clamp(46 + abs(rnd.gauss(0, 28)), 46, 150))
        if iss <= END - timedelta(days=180) and rnd.random() < 0.06:
            dp = None   # written off / never collected
    else:
        r = rnd.random()
        if r < 0.50:
            dp = rnd.randint(0, 2)
        elif r < 0.80:
            dp = rnd.randint(3, 14)
        else:
            dp = rnd.randint(15, 45)
        if v["customer"]["payer_profile"] == "chronic_late":
            dp = rnd.randint(25, 45)
    if dp is None:
        v["paid"], v["status"] = None, "written_off"
    else:
        paid = iss + timedelta(days=dp)
        if paid > END:
            v["paid"] = None
            v["status"] = "overdue" if v["due"] < END else "open"
        else:
            v["paid"], v["status"] = paid, "paid"
    end_ref = v["paid"] if v["paid"] else END
    v["days_out"] = (end_ref - iss).days
    if v["status"] == "paid":
        v["bucket"] = "paid"
    else:
        d_ = v["days_out"]
        v["bucket"] = "0-30" if d_ <= 30 else ("31-45" if d_ <= 45 else ("46-60" if d_ <= 60 else ("61-90" if d_ <= 90 else "90+")))
    v["method"] = wchoice(["card", "check", "ach", "cash"], [50, 25, 20, 5]) if v["paid"] else None

# ================================================================= REVIEWS
REQ_TECH = {t["tech_id"]: t["review_ask"] for t in TECHS}
requests_rv = []
for j in jobs:
    if rnd.random() < REQ_TECH[j["tech"]]:
        requests_rv.append(dict(job=j, sent_at=datetime(j["completed_date"].year, j["completed_date"].month, j["completed_date"].day, 17, 0)
                                + timedelta(hours=rnd.randint(1, 48)),
                                channel=wchoice(["text", "email", "verbal_ask"], [55, 25, 20]), review=None))
req_by_job = {id(r["job"]): r for r in requests_rv}
n_rev = int(round(TARGET_REVIEW * len(jobs)))
cutoff = END - timedelta(days=14)
req_pool = [r for r in requests_rv if r["job"]["completed_date"] <= cutoff]
unsol_pool = [j for j in jobs if id(j) not in req_by_job and j["completed_date"] <= cutoff]
n_unsol = int(round(0.045 * n_rev))
chosen = rnd.sample(req_pool, n_rev - n_unsol)
reviews = []

def rating_for(j):
    if j["delay_days"] > 0:
        return wchoice([5, 4, 3, 2, 1], [40, 25, 15, 12, 8])
    if j["type"] == "install":
        return wchoice([5, 4, 3, 2, 1], [82, 14, 3, 0.5, 0.5])
    return wchoice([5, 4, 3, 2, 1], [74.5, 16, 5, 2.5, 2])

for r in chosen:
    reviews.append(dict(job=r["job"], req=r))
for j in rnd.sample(unsol_pool, n_unsol):
    reviews.append(dict(job=j, req=None))
for rv in reviews:
    rv["rating"] = rating_for(rv["job"])
# adjust mean to exactly TARGET_RATING (to 2 decimals)
def mean_rating():
    return sum(r["rating"] for r in reviews) / len(reviews)
guard = 0
while abs(mean_rating() - TARGET_RATING) >= 0.004 and guard < 5000:
    guard += 1
    if mean_rating() < TARGET_RATING:
        pool = [r for r in reviews if r["rating"] < 5 and r["job"]["delay_days"] == 0]
        rnd.choice(pool)["rating"] += 1
    else:
        pool = [r for r in reviews if r["rating"] > 3 and r["job"]["delay_days"] == 0]
        rnd.choice(pool)["rating"] -= 1
TXT = {5: ["Showed up on time and fixed it fast.", "Friendly, clean and explained everything clearly.",
           "Great service, system is running perfectly.", "Very professional crew, would recommend.",
           "Quick diagnosis and fair price.", "Install was tidy and done ahead of schedule.",
           "Techs were courteous and left no mess.", "Called back quickly and got us cooled down same day."],
       4: ["Good work, just a little wait for the appointment window.", "Solid repair, communication could be a bit faster.",
           "Job done well, arrival was slightly late.", "Happy with the result, pricing was a bit high."],
       3: ["Fixed the issue but took two visits.", "Okay service, had to call to confirm the appointment.",
           "Work was fine, scheduling was confusing."],
       2: ["Had to wait days for a part before it was fixed.", "Tech was nice but the problem came back."],
       1: ["No one called back for days and the part never arrived on time.", "Missed appointment and no heads-up."]}
for rv in reviews:
    base = rv["job"]["completed_date"]
    rv["date"] = min(END, base + timedelta(days=rnd.randint(1, 10) if rv["req"] else rnd.randint(2, 21)))
    rv["text"] = rnd.choice(TXT[rv["rating"]])
    if rv["rating"] <= 3 and rv["job"]["delay_days"] > 0:
        rv["text"] = rnd.choice(["Had to wait days for a part before it was fixed.", "Part was out of stock, system down longer than expected.",
                                 "Fixed eventually but the delay was frustrating."])
    rv["platform"] = wchoice(["google", "facebook", "yelp_style_site"], [70, 22, 8])
reviews.sort(key=lambda r: (r["date"], r["job"]["job_id"]))
for i, rv in enumerate(reviews, 1):
    rv["review_id"] = "RV%05d" % i
    if rv["req"]:
        rv["req"]["review"] = rv
requests_rv.sort(key=lambda r: (r["sent_at"], r["job"]["job_id"]))
for i, r in enumerate(requests_rv, 1):
    r["request_id"] = "RR%05d" % i

# ================================================================= TIME LOG
week0 = START + timedelta(days=(7 - START.weekday()) % 7)   # first Monday
weeks = []
w = week0
while w + timedelta(days=6) <= END:
    weeks.append(w)
    w += timedelta(days=7)
jobs_by_tw = defaultdict(list)
for j in jobs:
    wk = j["completed_date"] - timedelta(days=j["completed_date"].weekday())
    jobs_by_tw[(wk, j["tech"])].append(j)
time_log = []
for wk in weeks:
    so_active = any(e["stockout_date"] - timedelta(days=3) <= wk + timedelta(days=6) and e["restock_date"] > wk
                    and e["part_name"] in ("capacitor", "igniter", "air_filter", "contactor") for e in inv_events)
    for t in TECHS:
        js = jobs_by_tw.get((wk, t["tech_id"]), [])
        labor = sum(min(j["labor_hours"], 11.0) for j in js)
        nrep = sum(1 for j in js if j["type"] == "repair")
        onsite = clamp(labor * 1.12 + rnd.gauss(0, 1.5), 6, 34)
        driving = clamp(3.5 + 0.55 * len(js) + rnd.gauss(0, 0.9), 3, 16)
        paper = clamp(t["paperwork_base"] + rnd.gauss(0, 0.7) + (0.4 if SEASON[wk.month] > 1.2 else 0), 5.0, 9.5)
        parts = clamp(2.1 + 0.09 * nrep + rnd.gauss(0, 0.5) + (1.6 if so_active else 0), 1.0, 8.5)
        total = onsite + driving + paper + parts
        time_log.append(dict(week_start=wk, tech_id=t["tech_id"], driving_hours=round(driving, 1),
                             on_site_hours=round(onsite, 1), paperwork_hours=round(paper, 1),
                             parts_run_hours=round(parts, 1), total_hours=round(total, 1),
                             overtime_hours=round(max(0, total - 40), 1), jobs_completed=len(js),
                             stockout_week="y" if so_active else "n"))

# ================================================================= EMAILS
SYM = ["the AC is blowing warm air", "the furnace will not ignite", "there is a loud rattling from the outdoor unit",
       "the thermostat screen is blank", "water is pooling near the indoor unit", "the system keeps short cycling",
       "the heat pump is stuck in defrost", "one room never gets cool", "there is a burning smell when the heat starts",
       "the upstairs is much warmer than downstairs"]
WHEN = ["since yesterday", "since this morning", "for about a week", "off and on for a few days", "since the storm last night"]
DAYS = ["Tuesday", "Wednesday", "Thursday", "Friday", "next Monday", "this weekend", "early next week"]
EMAIL_SPEC = [
    ("service_request", 30, "normal", "n", [
        ("Service request", "Hello, {sym} {when}. Could someone come take a look? Mornings work best for us."),
        ("Need a repair visit", "Hi, I would like to schedule a repair visit. {Sym} {when}. Please let me know the next opening."),
        ("System not working right", "Hi there, {sym} {when}. We have a plan with you and would like a visit when possible."),
        ("Repair appointment", "Good afternoon. Requesting an appointment because {sym}. Any availability {day}?")]),
    ("quote_request", 18, "normal", "n", [
        ("Replacement estimate", "We are thinking about replacing our system, it is about {age} years old. Can we get an estimate?"),
        ("Quote for new system", "Hello, we got a quote from another company and would like a second price for a full replacement."),
        ("Following up on the estimate", "We got your estimate a couple of weeks ago and still have a few questions before deciding."),
        ("Estimate question", "Is financing available for a new furnace and AC? Looking to get a quote this month.")]),
    ("reschedule_cancel", 22, "normal", "n", [
        ("Need to reschedule", "Something came up. Can we move our appointment to {day} instead?"),
        ("Cancel my appointment", "Please cancel the visit we had booked, we will call again later."),
        ("Running late", "We are running behind today, can the tech come later this afternoon instead?"),
        ("Change appointment time", "Could we change the appointment window to the afternoon? Thanks.")]),
    ("billing_question", 18, "normal", "n", [
        ("Question about my invoice", "I received an invoice and I think the labor time looks higher than what we discussed. Can someone review it?"),
        ("Payment options", "Can we pay our invoice by card over the phone, or do you only take checks?"),
        ("Duplicate charge?", "I think I was charged twice for the same visit. Please check and let me know."),
        ("Receipt request", "Could you send a receipt for our last visit? We need it for our records.")]),
    ("plan_renewal", 12, "normal", "n", [
        ("Maintenance plan renewal", "Our maintenance plan was supposed to renew and we never heard anything. Is it still active?"),
        ("Plan question", "What is included in the plan and when is the next tune-up due?"),
        ("Cancel plan?", "We would like to know the cost to renew the plan for another year."),
        ("Missed my tune-up", "I think I missed the spring tune-up under my plan, can we still schedule it?")]),
    ("complaint", 10, "urgent", "y", [
        ("Unhappy with service", "The problem came back two days after the repair and nobody has returned my call."),
        ("Waiting on a part", "We were told a part was on backorder and have had no update for over a week. This is unacceptable."),
        ("Missed appointment", "Nobody showed up during the window we were given and we were not called."),
        ("Very disappointed", "Our call went to voicemail three times and we still have no callback.")]),
    ("praise_review", 10, "low", "n", [
        ("Thank you", "Just wanted to say thank you, the technician was great and everything is working again."),
        ("Great job", "The installation crew did a wonderful job and left everything clean."),
        ("Happy customer", "Thanks for the quick repair. Where can I leave a review?"),
        ("Appreciate the help", "Fast and friendly service, will recommend you to the neighbors.")]),
    ("parts_warranty", 8, "normal", "n", [
        ("Warranty question", "Is the new compressor still under warranty? Installed a few years ago."),
        ("Part status", "Do you know when the part for our job will arrive? We were told a few days."),
        ("Registered warranty", "How do I register the warranty on the unit you installed?"),
        ("Filter size", "What size air filter does my system use and do you sell them?")]),
    ("vendor_spam", 12, "low", "n", [
        ("Boost your search ranking", "We can get your business to page one of search results for a low monthly fee."),
        ("Exclusive lead offer", "Buy exclusive HVAC leads in your area. Limited time pricing, reply for details."),
        ("Business loan pre-approved", "You are pre-approved for working capital funding. No credit check."),
        ("Website redesign", "We noticed your website could use a refresh. Free mockup if you reply today.")]),
    ("job_inquiry", 4, "low", "n", [
        ("Interested in a position", "I am an HVAC apprentice looking for work in the area. Are you hiring service technicians?"),
        ("Hiring?", "Do you have any openings for installers? I have two years of experience.")]),
    ("emergency", 6, "urgent", "y", [
        ("NO HEAT - urgent", "No heat at all and it is below freezing tonight. We have a baby at home. Please call us right away."),
        ("AC is out, elderly parent", "The AC died and it is very hot in the house. We have an elderly family member. Need someone today."),
        ("Gas smell near furnace", "We smell gas near the furnace. We shut it off. Please advise immediately."),
        ("Water leaking everywhere", "The indoor unit is leaking water onto the ceiling. Need help now.")]),
]
emails = []
for cat, n, urg, human, tmpls in EMAIL_SPEC:
    for _ in range(n):
        subj, body = rnd.choice(tmpls)
        sym, when, day, age = rnd.choice(SYM), rnd.choice(WHEN), rnd.choice(DAYS), rnd.randint(12, 22)
        body = body.format(sym=sym, Sym=sym[0].upper() + sym[1:], when=when, day=day, age=age)
        if cat in ("service_request", "emergency") and rnd.random() < 0.4:
            body += " " + rnd.choice(["Thanks!", "Appreciate it.", "Please reply by email.", "Text is fine too."])
        d = rnd.choice(ALL_DAYS)
        hr = rnd.choice(list(range(24)) if cat in ("emergency", "vendor_spam") else list(range(6, 23)))
        ts = datetime(d.year, d.month, d.day, hr, rnd.randint(0, 59))
        emails.append(dict(received_at=ts, channel=wchoice(["email", "web_form", "facebook_message", "sms"], [55, 25, 12, 8]),
                           subject=subj, body=body, category=cat, urgency=urg, needs_human=human,
                           after_hours="y" if (ts.weekday() >= 5 or ts.hour < 8 or ts.hour >= 17) else "n"))
rnd.shuffle(emails)
emails.sort(key=lambda e: e["received_at"])
for i, e in enumerate(emails, 1):
    e["message_id"] = "EM%03d" % i
    e["from_masked"] = "sender%03d@example.com" % rnd.randint(1, 999)

# ================================================================= WRITE CSVs
counts = {}
counts["technicians.csv"] = write_csv("technicians.csv",
    ["tech_id", "name", "role", "hire_date", "hourly_cost", "certifications"],
    [dict(t, hire_date=fd(t["hire_date"])) for t in TECHS])

counts["weather_events.csv"] = write_csv("weather_events.csv",
    ["event_id", "start_date", "end_date", "event_type", "demand_multiplier"],
    [dict(e, start_date=fd(e["start_date"]), end_date=fd(e["end_date"])) for e in weather_events])

counts["customers.csv"] = write_csv("customers.csv",
    ["customer_id", "first_name", "last_name", "company", "segment", "phone", "email", "city", "customer_since",
     "acquisition_source", "lead_id", "system_type", "system_age_years", "preferred_contact", "payer_profile"],
    [dict(c, customer_since=fd(c["created"]), system_age_years=c["system_age"]) for c in customers])

counts["leads.csv"] = write_csv("leads.csv",
    ["lead_id", "created_at", "source", "source_detail", "service_interest", "first_response_at", "first_response_minutes",
     "status", "lost_reason", "customer_id", "call_id"],
    [dict(L, created_at=fdt(L["created_at"]),
          first_response_at=fdt(L["created_at"] + timedelta(minutes=L["first_response_minutes"])) if L["first_response_minutes"] is not None else None,
          customer_id=L.get("customer_id"), call_id=L["call"]["call_id"] if L["call"] else None) for L in leads])

counts["calls.csv"] = write_csv("calls.csv",
    ["call_id", "call_start", "caller_phone", "caller_type", "reason", "status", "duration_sec", "callback_minutes",
     "customer_id", "lead_id"],
    [dict(c, call_start=fdt(c["ts"])) for c in calls])

counts["appointments.csv"] = write_csv("appointments.csv",
    ["appointment_id", "customer_id", "lead_id", "appt_type", "booked_at", "scheduled_start", "lead_time_days", "status",
     "tech_id", "reminder_sent", "emergency", "booked_via", "plan_id", "quote_id"],
    [dict(appointment_id=a["appointment_id"], customer_id=a["customer"]["customer_id"],
          lead_id=a["lead"]["lead_id"] if a["lead"] else None, appt_type=a["type"], booked_at=fdt(a["booked_at"]),
          scheduled_start=fdt(a["sched"]), lead_time_days=(a["sched"].date() - a["booked_at"].date()).days, status=a["status"],
          tech_id=a["tech"], reminder_sent=a["reminder"], emergency="y" if a["emergency"] else "n", booked_via=a["via"],
          plan_id=a["plan"]["plan_id"] if a["plan"] else None, quote_id=a["quote"]["quote_id"] if a["quote"] else None) for a in appts])

counts["jobs.csv"] = write_csv("jobs.csv",
    ["job_id", "appointment_id", "customer_id", "tech_id", "job_type", "job_date", "completed_date", "revenue", "parts_cost",
     "labor_hours", "part_needed", "delay_days", "inventory_event_id", "quote_id", "plan_id"],
    [dict(job_id=j["job_id"], appointment_id=j["appt"]["appointment_id"], customer_id=j["customer"]["customer_id"],
          tech_id=j["tech"], job_type=j["type"], job_date=fd(j["job_date"]), completed_date=fd(j["completed_date"]),
          revenue=j["revenue"], parts_cost=j["parts_cost"], labor_hours=j["labor_hours"], part_needed=j["part_needed"],
          delay_days=j["delay_days"], inventory_event_id=j["event"]["event_id"] if j["event"] else None,
          quote_id=j["quote"]["quote_id"] if j["quote"] else None, plan_id=j["plan"]["plan_id"] if j["plan"] else None) for j in jobs])

counts["quotes.csv"] = write_csv("quotes.csv",
    ["quote_id", "customer_id", "appointment_id", "salesperson_tech_id", "system_tier", "amount", "sent_at", "follow_up_count",
     "first_follow_up_hours", "outcome", "decided_at", "lost_reason", "install_job_id"],
    [dict(quote_id=q["quote_id"], customer_id=q["customer"]["customer_id"], appointment_id=q["appt"]["appointment_id"],
          salesperson_tech_id=q["tech"], system_tier=q["tier"], amount=q["amount"], sent_at=fdt(q["sent_at"]),
          follow_up_count=q["fu_count"], first_follow_up_hours=q["fu_hours"], outcome=q["outcome"],
          decided_at=fdt(q["decided_at"]), lost_reason=q["lost_reason"],
          install_job_id=q["install_job"]["job_id"] if q.get("install_job") else None) for q in quotes])

counts["invoices.csv"] = write_csv("invoices.csv",
    ["invoice_id", "job_id", "customer_id", "amount", "issued_date", "due_date", "paid_date", "status", "days_outstanding",
     "aging_bucket_asof_2026_11_30", "payment_method"],
    [dict(invoice_id=v["invoice_id"], job_id=v["job"]["job_id"], customer_id=v["customer"]["customer_id"], amount=v["amount"],
          issued_date=fd(v["issued"]), due_date=fd(v["due"]), paid_date=fd(v["paid"]), status=v["status"],
          days_outstanding=v["days_out"], payment_method=v["method"],
          **{"aging_bucket_asof_2026_11_30": v["bucket"]}) for v in invoices])

counts["maintenance_plans.csv"] = write_csv("maintenance_plans.csv",
    ["plan_id", "customer_id", "plan_tier", "annual_price", "term_no", "start_date", "renewal_due", "renewed", "outreach",
     "outreach_date"],
    [dict(p, start_date=fd(p["start_date"]), renewal_due=fd(p["renewal_due"]), outreach_date=fd(p["outreach_date"])) for p in plans])

counts["reviews.csv"] = write_csv("reviews.csv",
    ["review_id", "job_id", "customer_id", "tech_id", "rating", "review_text", "review_date", "platform", "request_id"],
    [dict(review_id=r["review_id"], job_id=r["job"]["job_id"], customer_id=r["job"]["customer"]["customer_id"],
          tech_id=r["job"]["tech"], rating=r["rating"], review_text=r["text"], review_date=fd(r["date"]), platform=r["platform"],
          request_id=r["req"]["request_id"] if r["req"] else None) for r in reviews])

counts["review_requests.csv"] = write_csv("review_requests.csv",
    ["request_id", "job_id", "customer_id", "sent_by_tech_id", "sent_at", "channel", "review_id"],
    [dict(request_id=r["request_id"], job_id=r["job"]["job_id"], customer_id=r["job"]["customer"]["customer_id"],
          sent_by_tech_id=r["job"]["tech"], sent_at=fdt(r["sent_at"]), channel=r["channel"],
          review_id=r["review"]["review_id"] if r["review"] else None) for r in requests_rv])

counts["time_log.csv"] = write_csv("time_log.csv",
    ["week_start", "tech_id", "driving_hours", "on_site_hours", "paperwork_hours", "parts_run_hours", "total_hours",
     "overtime_hours", "jobs_completed", "stockout_week"],
    [dict(r, week_start=fd(r["week_start"])) for r in time_log])

counts["inventory_events.csv"] = write_csv("inventory_events.csv",
    ["event_id", "part_name", "sku", "stockout_date", "restock_date", "delay_days", "recurrence_index", "jobs_delayed",
     "reported_by_tech_id", "supplier"],
    [dict(e, stockout_date=fd(e["stockout_date"]), restock_date=fd(e["restock_date"]), reported_by_tech_id=e["reported_by"]) for e in inv_events])

counts["email_inbox_sample.csv"] = write_csv("email_inbox_sample.csv",
    ["message_id", "received_at", "channel", "from_masked", "subject", "body", "category", "urgency", "needs_human", "after_hours"],
    [dict(e, received_at=fdt(e["received_at"])) for e in emails])

# ================================================================= README
SCHEMA = [
    ("customers.csv", "One row per customer (existing base + customers won in the window). Phones reuse the 555-0100..0199 block, so they are NOT unique.",
     "customer_id (PK), first_name, last_name, company (blank for residential), segment (residential|commercial_light), phone, email, city, customer_since, acquisition_source, lead_id (FK leads, new customers only), system_type, system_age_years, preferred_contact (phone|text|email), payer_profile (normal|slow|chronic_late)"),
    ("leads.csv", "Inbound leads from phone (from calls), web, ads, referral.",
     "lead_id (PK), created_at, source (web|phone|referral|ads), source_detail, service_interest (repair|replacement|maintenance), first_response_at, first_response_minutes (blank = never contacted), status (booked|lost|open|no_response), lost_reason, customer_id (FK, booked leads only), call_id (FK calls, phone leads)"),
    ("calls.csv", "Inbound call log.",
     "call_id (PK), call_start, caller_phone, caller_type (new|existing|unknown), reason, status (answered|missed|voicemail), duration_sec, callback_minutes (blank = no callback), customer_id (FK, if matched), lead_id (FK, if a lead was created)"),
    ("appointments.csv", "Every scheduled visit (repair, maintenance, estimate, install).",
     "appointment_id (PK), customer_id (FK), lead_id (FK), appt_type (repair|maintenance|estimate|install), booked_at, scheduled_start, lead_time_days, status (completed|no_show|late_cancel|booked = still in the future after 2026-11-30), tech_id (FK), reminder_sent (y|n|na), emergency (y|n), booked_via, plan_id (FK), quote_id (FK; estimate and install visits)"),
    ("jobs.csv", "One row per completed repair/maintenance/install visit.",
     "job_id (PK), appointment_id (FK), customer_id (FK), tech_id (FK), job_type (repair|install|maintenance), job_date, completed_date (later than job_date when a part stock-out delayed it), revenue, parts_cost, labor_hours (install = crew hours), part_needed, delay_days, inventory_event_id (FK), quote_id (FK, installs), plan_id (FK, member tune-ups)"),
    ("quotes.csv", "Replacement quotes issued after estimate visits.",
     "quote_id (PK), customer_id (FK), appointment_id (FK estimate visit), salesperson_tech_id (FK), system_tier, amount, sent_at, follow_up_count, first_follow_up_hours (blank = never followed up), outcome (won|lost|open), decided_at, lost_reason, install_job_id (FK jobs, won quotes installed in window)"),
    ("invoices.csv", "One invoice per job. AR as of 2026-11-30.",
     "invoice_id (PK), job_id (FK), customer_id (FK), amount, issued_date, due_date, paid_date (blank = unpaid), status (paid|open|overdue|written_off), days_outstanding (to paid_date, or to 2026-11-30 if unpaid), aging_bucket_asof_2026_11_30 (paid|0-30|31-45|46-60|61-90|90+), payment_method"),
    ("maintenance_plans.csv", "One row per plan term (renewals create a new row).",
     "plan_id (PK), customer_id (FK), plan_tier (Basic|Plus|Premium), annual_price, term_no, start_date, renewal_due, renewed (y|n|pending), outreach (y|n, blank = not yet determined), outreach_date"),
    ("reviews.csv", "Public reviews tied to jobs.",
     "review_id (PK), job_id (FK), customer_id (FK), tech_id (FK), rating (1-5), review_text, review_date, platform, request_id (FK review_requests; blank = unsolicited)"),
    ("review_requests.csv", "Manual review asks.",
     "request_id (PK), job_id (FK), customer_id (FK), sent_by_tech_id (FK), sent_at, channel, review_id (FK; blank = no review resulted)"),
    ("technicians.csv", "Six service techs with roles.",
     "tech_id (PK), name, role, hire_date, hourly_cost, certifications"),
    ("time_log.csv", "Weekly hours per tech (Mon-start weeks, 99 full weeks). on_site hours track each tech's jobs; other splits are modeled.",
     "week_start, tech_id (FK), driving_hours, on_site_hours, paperwork_hours, parts_run_hours, total_hours, overtime_hours, jobs_completed, stockout_week (y|n)"),
    ("inventory_events.csv", "Parts stock-outs; delay_days = days until restock.",
     "event_id (PK), part_name, sku, stockout_date, restock_date, delay_days, recurrence_index (nth stock-out of that part), jobs_delayed, reported_by_tech_id (FK), supplier"),
    ("weather_events.csv", "Heat waves, cold snaps, storms that spike demand.",
     "event_id (PK), start_date, end_date, event_type, demand_multiplier"),
    ("email_inbox_sample.csv", "150 short PII-free messages with a category label (service_request, quote_request, reschedule_cancel, billing_question, plan_renewal, complaint, praise_review, parts_warranty, vendor_spam, job_inquiry, emergency).",
     "message_id (PK), received_at, channel, from_masked, subject, body, category, urgency, needs_human, after_hours"),
]
lines = ["# Synthetic data: Buckeye Comfort Heating & Cooling (FICTIONAL)", "",
         "All data is invented for sales practice and demos. Names are fictional, phones use 555-01xx, emails use example.com, no street addresses.",
         "Everything is ILLUSTRATIVE; numbers are only meaningful as computed from these files.", "",
         "- Window: 2025-01-01 to 2026-11-30 (23 months), seasonal (peaks Jun-Aug and Dec-Feb).",
         "- Regenerate: `python3 generate_data.py` (standard library only, fixed seed %d, fully deterministic)." % SEED,
         "- Verify and rebuild the answer key: `python3 verify_and_ground_truth.py` (writes GROUND-TRUTH.md).",
         "- Datetimes are `YYYY-MM-DD HH:MM:SS` (local time, no timezone); dates are `YYYY-MM-DD`. Blank cell = null.",
         "- Revenue note: the data is scaled so 2025 job revenue lands near the profile's ~2.6M USD estimate; the repair/install/maintenance mix is measured in GROUND-TRUTH.md.", "",
         "## Row counts", "", "| File | Rows |", "|---|---|"]
for fn, _, _ in SCHEMA:
    lines.append("| %s | %d |" % (fn, counts[fn]))
lines += ["", "## Schemas", ""]
for fn, desc, cols in SCHEMA:
    lines += ["### %s" % fn, desc, "", "Columns: " + cols, ""]
lines += ["## Relationships", "",
          "calls.lead_id -> leads; leads.call_id -> calls; leads.customer_id -> customers; appointments.customer_id/lead_id/tech_id/plan_id/quote_id; "
          "jobs.appointment_id/customer_id/tech_id/inventory_event_id/quote_id/plan_id; quotes.appointment_id/customer_id/install_job_id; "
          "invoices.job_id/customer_id; reviews.job_id/request_id; review_requests.job_id/review_id; time_log.tech_id; inventory_events.reported_by_tech_id.", "",
          "## Modeling notes", "",
          "- Installs are performed by crew leads T01/T02 in this data (the profile's separate installers are not modeled); labor_hours for installs is crew hours.",
          "- Missed call rate counts both `missed` and `voicemail` statuses.",
          "- Appointments with status `booked` are scheduled after 2026-11-30 and have no job yet.",
          "- Planted patterns and their measured values are in GROUND-TRUTH.md (hidden answer key, do not share with prospects)."]
with open(os.path.join(OUT, "README.md"), "w", encoding="utf-8") as f:
    f.write("\n".join(lines) + "\n")

print("Generated:")
for fn, n in counts.items():
    print("  %-26s %6d" % (fn, n))
