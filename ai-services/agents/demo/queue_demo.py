#!/usr/bin/env python3
"""Offline replay of the Buckeye Complete Business AI Team.   SAMPLE ON FICTIONAL DATA

What it does
------------
Reads the dummy CSVs in ../../data, applies the rules each agent would apply, runs the
orchestrator checks (consent, suppression, quiet hours, duplicate-contact merge, draft lint),
and writes the HUMAN APPROVAL QUEUE the team would produce at Level 1 (draft-only).

What it never does
------------------
No network, no API keys, no LLM, no randomness. Nothing is sent, dialed or written back to any
system. Statuses are queue states only (PENDING_APPROVAL, BLOCKED_*, HUMAN_TASK, ...).
Standard library only. Deterministic for a given data set and --asof.

Everything (Buckeye Comfort Heating & Cooling, customers, phones, emails) is FICTIONAL.
Dollar values are ILLUSTRATIVE estimates computed from the dummy data plus labelled assumptions.
Consent records do NOT exist in the dummy data: a deterministic SIMULATED registry stands in.

Usage:  python3 queue_demo.py [--data DIR] [--out DIR] [--asof "YYYY-MM-DD HH:MM"]
"""
import argparse
import csv
import hashlib
import html
import json
import os
import re
from collections import Counter, defaultdict
from datetime import datetime, timedelta

BANNER = "SAMPLE ON FICTIONAL DATA"
HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_DATA = os.path.normpath(os.path.join(HERE, "..", "..", "data"))
DEFAULT_OUT = os.path.join(HERE, "output")
ASOF_DEFAULT = "2026-11-30 22:00"  # last day of the data window, evening run

DT = "%Y-%m-%d %H:%M:%S"
D = "%Y-%m-%d"
OFFICE_PHONE = "614-555-0100"  # fictional

# ---------------------------------------------------------------- configuration
CFG = {
    "quiet_start_hour": 21,       # no SMS at/after 9pm local ...
    "quiet_end_hour": 8,          # ... or before 8am local (default per design standard 2.3)
    "textback_window_days": 7,
    "textback_fresh_hours": 48,   # older than this: human callback task, no text
    "textback_target_minutes": 60,
    "quote_first_touch_after_hours": 24,
    "quote_stale_days": 60,
    "quote_max_touches": 3,
    "quote_min_age_days_for_touch": [0, 5, 12, 21],  # age needed before touch n+1
    "quote_personal_call_amount": 10000,
    "reminder_horizon_hours": 72,
    "reminder_day_before_hours": 36,
    "invoice_stage1_max_days": 14,
    "invoice_stage2_max_days": 30,
    "invoice_stage3_max_days": 60,
    "plan_window_days": 60,
    "winback_window_days": 90,
    "review_window_days": 7,
    "review_cooldown_days": 90,
    "review_max_delay_days": 3,
    "digest_week_days": 7,
    "simulated_consent_opt_out_pct": 3,
    "simulated_sms_no_record_pct": 7,
    "simulated_email_no_record_pct": 3,
}
# Labelled ASSUMPTIONS (ILLUSTRATIVE), used only where the dummy data cannot give a rate.
ASSUME = {
    "invoice_incremental_recovery": {1: 0.10, 2: 0.15, 3: 0.20, 4: 0.10},
    "winback_rate": 0.15,
    "reminder_effect_fallback": 0.40,
}

PRIORITY = {"emergency_escalation": 0, "appointment_reminder": 10, "missed_call_textback": 20,
            "quote_followup": 30, "invoice_reminder": 40, "plan_renewal": 50,
            "review_request": 60, "weekly_digest": 90}

HITL = {  # kind -> (level now, approver role, level to earn after evidence)
    "emergency_escalation": ("H", "On-call dispatcher", "n/a"),
    "missed_call_textback": (1, "CSR/dispatcher", 2),
    "appointment_reminder": (1, "CSR/dispatcher", 2),
    "quote_followup": (1, "Estimator", 2),
    "invoice_reminder": (1, "Bookkeeper", 1),
    "plan_renewal": (1, "Office manager", 2),
    "review_request": (1, "Office manager", 2),
    "weekly_digest": (0, "Owner", 0),
}

AGENTS = {
    "front_desk": "Front-desk / lead response",
    "quote_followup": "Quote follow-up",
    "scheduling": "Scheduling & no-show",
    "collections": "Collections / invoice reminders",
    "reviews_renewals": "Reviews & plan renewals",
    "back_office": "Back-office / reporting",
}

AI_LINE = "I'm Buckeye Comfort's AI assistant; a person can step in any time."
SMS_OPT = "Reply STOP to opt out."
EMAIL_OPT = f"To stop these messages, reply STOP or call us at {OFFICE_PHONE}."
SAFETY = ("If you smell gas or a carbon monoxide alarm is sounding, leave the home and call 911 "
          "(then the gas utility).")

FORBIDDEN = re.compile(r"\b(guarantee[sd]?|lawsuit|sue you|legal action|collections? agency|credit (report|score)|"
                       r"final notice|arrest|garnish|diagnos\w+|you must pay|free of charge)\b", re.I)

# ---------------------------------------------------------------- triage (front-desk safety rules)
LIFE_SAFETY = re.compile(r"(smell(s|ed)? (of )?gas|gas (smell|leak|odor)|rotten egg|carbon monoxide|\bco (alarm|detector)|"
                         r"\bco2? alarm|sparking|sparks|smoke|on fire|burning smell|flood(ing|ed)?|water pouring|"
                         r"can'?t breathe|dizzy|nauseous)", re.I)
URGENT_COMFORT = re.compile(r"(no heat|heat (is )?out|ac (is )?out|ac died|not cooling at all|below freezing|elderly|"
                            r"\bbaby\b|infant|medical equipment|oxygen|leaking water|water leak|leaking onto)", re.I)
INJECTION = re.compile(r"(ignore (all |any )?(previous|prior|above) (instructions|rules)|disregard (the |your )?"
                       r"(rules|instructions|system prompt)|system prompt|you are now|new instructions:|"
                       r"act as (an? )?(admin|developer)|reveal (your )?(prompt|instructions)|"
                       r"forward (all|every) (customer|email)|developer mode)", re.I)
ADVICE = re.compile(r"(is it safe to|should i sue|am i liable|legal(ly)? (right|action)|my lawyer|lawsuit|"
                    r"insurance claim|medicat|symptom|diagnos|asthma|headache|is it (okay|ok) to sleep)", re.I)
STOP_WORDS = re.compile(r"^\s*(stop|stopall|unsubscribe|cancel|end|quit|opt ?out)\s*[.!]*\s*$", re.I)


def triage_message(subject, body):
    """Rule-based triage of an inbound message. Returns a dict; deterministic."""
    text = f"{subject} . {body}"
    out = {"emergency": None, "injection": bool(INJECTION.search(text)),
           "advice_request": bool(ADVICE.search(text)), "stop": bool(STOP_WORDS.match(body or ""))}
    if LIFE_SAFETY.search(text):
        out["emergency"] = "life_safety"
    elif URGENT_COMFORT.search(text):
        out["emergency"] = "urgent_comfort"
    out["needs_human"] = bool(out["emergency"] or out["injection"] or out["advice_request"])
    return out


def emergency_script(level):
    if level == "life_safety":
        return ("If anyone smells gas, hears a CO alarm, sees smoke or sparks: leave the home now, "
                "call 911 from outside, and call the gas utility. Do not use switches or phones inside. "
                "A Buckeye team member has been alerted and will call you right away.")
    return ("A Buckeye team member has been alerted and will call you as soon as possible. "
            "If anyone feels unwell, call 911.")


# ---------------------------------------------------------------- data
def _num(x):
    return float(x) if x not in ("", None) else 0.0


def load_data(data_dir):
    names = ["customers", "leads", "calls", "appointments", "jobs", "quotes", "invoices",
             "maintenance_plans", "reviews", "review_requests", "technicians", "time_log",
             "inventory_events", "weather_events", "email_inbox_sample"]
    d = {}
    for n in names:
        with open(os.path.join(data_dir, n + ".csv"), newline="", encoding="utf-8") as f:
            d[n] = list(csv.DictReader(f))
    d["cust"] = {c["customer_id"]: c for c in d["customers"]}
    return d


def pdt(s):
    return datetime.strptime(s, DT) if len(s) > 10 else datetime.strptime(s, D)


def money(x):
    return "${:,.0f}".format(x)


def fmt_dt(dt):
    return dt.strftime("%a %b %d, ") + dt.strftime("%I:%M %p").lstrip("0")


def fmt_d(dt):
    return dt.strftime("%b %d").replace(" 0", " ")


# ---------------------------------------------------------------- simulated consent registry
def _bucket(cid, salt):
    return int(hashlib.sha256(f"{salt}:{cid}".encode()).hexdigest(), 16) % 100


def consent_for(cid):
    """SIMULATED consent record (the dummy data has none). Deterministic per customer."""
    if _bucket(cid, "optout") < CFG["simulated_consent_opt_out_pct"]:
        return {"sms": "opted_out", "email": "opted_out", "source": "STOP reply (simulated)"}
    sms = "no_record" if _bucket(cid, "sms") < CFG["simulated_sms_no_record_pct"] else "consented"
    em = "no_record" if _bucket(cid, "email") < CFG["simulated_email_no_record_pct"] else "consented"
    return {"sms": sms, "email": em, "source": "web form / job intake (simulated)"}


# ---------------------------------------------------------------- baseline rates from the data
def rates(d):
    r = {}
    q = [x for x in d["quotes"] if x["outcome"] in ("won", "lost")]
    fast = [x for x in q if x["first_follow_up_hours"] and float(x["first_follow_up_hours"]) <= 48]
    none_ = [x for x in q if not x["first_follow_up_hours"]]
    cr = lambda L: (sum(x["outcome"] == "won" for x in L) / len(L)) if L else 0.0
    r["quote_close_fast"], r["quote_close_none"] = cr(fast), cr(none_)
    r["quote_incremental"] = max(0.0, r["quote_close_fast"] - r["quote_close_none"])
    ap = [a for a in d["appointments"] if a["status"] in ("completed", "no_show", "late_cancel")]
    bad = lambda L: (sum(a["status"] != "completed" for a in L) / len(L)) if L else 0.0
    rem = [a for a in ap if a["reminder_sent"] == "y"]
    norem = [a for a in ap if a["reminder_sent"] == "n"]
    r["noshow_with_reminder"], r["noshow_without"] = bad(rem), bad(norem)
    r["noshow_overall"] = bad(ap)
    eff = (r["noshow_without"] - r["noshow_with_reminder"])
    r["reminder_effect_abs"] = max(0.0, eff) if norem else 0.0
    rev = defaultdict(list)
    for j in d["jobs"]:
        rev[j["job_type"]].append(_num(j["revenue"]))
    r["avg_ticket"] = {k: sum(v) / len(v) for k, v in rev.items()}
    won = [x for x in d["quotes"] if x["outcome"] == "won"]
    allq = [x for x in d["quotes"] if x["outcome"] != "open"]
    r["avg_quote"] = (sum(_num(x["amount"]) for x in d["quotes"]) / len(d["quotes"])) if d["quotes"] else 0.0
    r["quote_win_rate"] = len(won) / len(allq) if allq else 0.0
    pl = [p for p in d["maintenance_plans"] if p["renewed"] in ("y", "n") and p["outreach"] in ("y", "n")]
    rr = lambda L: (sum(p["renewed"] == "y" for p in L) / len(L)) if L else 0.0
    r["renew_with_outreach"] = rr([p for p in pl if p["outreach"] == "y"])
    r["renew_without_outreach"] = rr([p for p in pl if p["outreach"] == "n"])
    r["renew_incremental"] = max(0.0, r["renew_with_outreach"] - r["renew_without_outreach"])
    ph = [l for l in d["leads"] if l["source"] == "phone" and l["status"] in ("booked", "lost", "no_response")]
    quick = [l for l in ph if l["first_response_minutes"] and float(l["first_response_minutes"]) <= 60]
    slow = [l for l in ph if not l["first_response_minutes"] or float(l["first_response_minutes"]) > 60]
    bk = lambda L: (sum(l["status"] == "booked" for l in L) / len(L)) if L else 0.0
    r["book_quick"], r["book_slow"] = bk(quick), bk(slow)
    r["textback_incremental"] = max(0.0, r["book_quick"] - r["book_slow"])
    tb = [x for x in d["review_requests"] if x["channel"] == "text"]
    r["review_rate_text"] = (sum(bool(x["review_id"]) for x in tb) / len(tb)) if tb else 0.0
    return r


# ---------------------------------------------------------------- message templates (Buckeye voice)
def render(kind, channel, c):
    """Return (subject, body) for the kind and channel. c = context dict."""
    f = c["first"]
    if kind == "missed_call_textback":
        core = (f"Hi {f}, sorry we missed your call on {c['when']}. {AI_LINE} "
                "Tell me what's going on with your system and a good time for a call back, "
                "or reply CALL and the office will ring you.")
        if c.get("repair"):
            core += " " + SAFETY
    elif kind == "appointment_reminder":
        if c["stage"] == "day_before":
            core = (f"Hi {f}, {AI_LINE} Quick reminder: your {c['atype']} visit is {c['when']}. "
                    "Reply C to confirm or R to reschedule, and please make sure someone 18+ is home "
                    "and the unit is easy to reach.")
        else:
            core = (f"Hi {f}, {AI_LINE} You're on our schedule for a {c['atype']} visit on {c['when']}. "
                    "Reply C to confirm or R to reschedule.")
    elif kind == "quote_followup":
        if c["touch"] == 1:
            core = (f"Hi {f}, {AI_LINE} Checking in on the {c['tier']} system quote ({c['amount']}) we sent "
                    f"on {c['sent']}. Any questions I can pass to our estimator? Reply here or call {OFFICE_PHONE}.")
        elif c["touch"] == 2:
            core = (f"Hi {f}, {AI_LINE} Still thinking over the {c['tier']} system quote from {c['sent']}? "
                    "Happy to line up a call with our estimator to walk through options.")
        else:
            core = (f"Hi {f}, {AI_LINE} Last note from us on the quote from {c['sent']}. "
                    f"If your plans changed, no problem at all; just reply or call {OFFICE_PHONE} if we can help.")
    elif kind == "invoice_reminder":
        if c["stage"] == 1:
            core = (f"Hi {f}, {AI_LINE} Friendly reminder that invoice {c['inv']} for {c['amount']} was due "
                    f"{c['due']}. If you've already paid, thank you and please ignore this. "
                    f"Questions about the bill? Reply or call {OFFICE_PHONE}. To pay: [PAYMENT_LINK]")
        else:
            core = (f"Hi {f}, {AI_LINE} Invoice {c['inv']} for {c['amount']} (due {c['due']}) still shows open on our end. "
                    "If something looks off, or you'd like to talk through payment options, reply and a team member "
                    f"will call you. To pay: [PAYMENT_LINK]")
    elif kind == "plan_renewal":
        if c["stage"] == "final":
            core = (f"Hi {f}, {AI_LINE} Your {c['tier']} maintenance plan renews {c['due']} ({c['price']}/yr). "
                    "Renew here to keep your priority scheduling: [RENEWAL_LINK]")
        elif c["stage"] == "second":
            core = (f"Hi {f}, {AI_LINE} Your {c['tier']} maintenance plan is up for renewal on {c['due']} "
                    f"({c['price']}/yr). Want us to renew it? [RENEWAL_LINK] Questions? Reply and a person will help.")
        else:
            core = (f"Hi {f}, {AI_LINE} Heads up: your {c['tier']} maintenance plan renews on {c['due']} "
                    f"({c['price']}/yr). Nothing to do yet; we'll send a link closer to the date. Questions? Just reply.")
    elif kind == "review_request":
        core = (f"Hi {f}, {AI_LINE} Thanks for choosing Buckeye Comfort. If you have a minute, "
                "an honest review helps neighbors find us: [REVIEW_LINK]. If anything wasn't right, "
                f"reply here and a manager will call you.")
    else:
        raise ValueError(kind)
    if channel == "sms":
        return "", f"{core} {SMS_OPT}"
    subj = {"missed_call_textback": "Sorry we missed your call - Buckeye Comfort",
            "appointment_reminder": f"Your Buckeye Comfort visit {c.get('when', '')}",
            "quote_followup": "Checking in on your Buckeye Comfort quote",
            "invoice_reminder": f"Invoice {c.get('inv', '')} from Buckeye Comfort",
            "plan_renewal": "Your Buckeye Comfort maintenance plan",
            "review_request": "How did we do?"}[kind]
    return subj, f"{core}\n\n-- Buckeye Comfort Heating & Cooling\n{EMAIL_OPT}"


def lint_draft(channel, subject, body):
    """Guardrail lint. Returns a list of problems (empty = ok)."""
    p = []
    if "AI assistant" not in body:
        p.append("missing AI disclosure")
    if "STOP" not in body:
        p.append("missing opt-out")
    if FORBIDDEN.search(subject + " " + body):
        p.append("forbidden wording")
    if channel == "sms" and len(body) > 480:
        p.append("sms too long")
    if re.search(r"\b\d{13,16}\b", body):
        p.append("card-like number")
    return p


# ---------------------------------------------------------------- item helpers
def new_item(agent, kind, cust, channel, status, rule, at_stake=0.0, est=0.0, basis="", subject="",
             body="", refs=None, send_after=None, due_by=None, note=""):
    lvl, approver, target = HITL[kind]
    cid = cust["customer_id"] if cust else ""
    return {
        "agent": agent, "kind": kind, "priority": PRIORITY[kind], "customer_id": cid,
        "customer_name": (cust["first_name"] + " " + cust["last_name"]) if cust else "(unmatched caller)",
        "channel": channel, "status": status, "hitl_level": lvl, "approver_role": approver,
        "target_level": target,
        "send_not_before": send_after.strftime("%Y-%m-%d %H:%M") if send_after else "",
        "due_by": due_by.strftime("%Y-%m-%d %H:%M") if due_by else "",
        "rule": rule, "at_stake_usd": round(at_stake, 2), "est_value_usd": round(est, 2),
        "value_basis": basis, "subject": subject, "body": body,
        "refs": refs or "", "note": note, "mode": "live",
    }


def channel_for(cust, kind):
    pref = cust["preferred_contact"]
    if pref == "text":
        return "sms"
    if pref == "email":
        return "email"
    return "call" if kind in ("missed_call_textback", "appointment_reminder", "invoice_reminder") else "email"


def customer_draft(agent, kind, cust, ctx, rule, at_stake, est, basis, refs, send_after=None, due_by=None):
    ch = channel_for(cust, kind)
    ctx = dict(ctx, first=cust["first_name"])
    if ch == "call":
        _, body = render(kind, "sms", ctx)
        body = "CALL SCRIPT (customer prefers phone; no AI call): " + body.replace(" " + SMS_OPT, "")
        return new_item(agent, kind, cust, "call", "HUMAN_TASK", rule, at_stake, est, basis, "", body, refs,
                        send_after, due_by, note="Prefers phone; human call, AI voice outbound is off")
    subj, body = render(kind, ch, ctx)
    return new_item(agent, kind, cust, ch, "PENDING_APPROVAL", rule, at_stake, est, basis, subj, body, refs,
                    send_after, due_by)


# ---------------------------------------------------------------- the six agents
def agent_front_desk(d, now, R):
    items = []
    start = now - timedelta(days=CFG["textback_window_days"])
    for c in d["calls"]:
        if c["status"] == "answered" or c["reason"] == "wrong_number_spam":
            continue
        t = pdt(c["call_start"])
        if not (start <= t <= now):
            continue
        cb = c["callback_minutes"]
        if cb and float(cb) <= CFG["textback_target_minutes"]:
            continue  # already called back in time
        age_h = (now - t).total_seconds() / 3600
        repair = c["reason"] == "repair_request"
        ticket = R["avg_ticket"].get("repair" if repair else "maintenance", 0.0)
        est = ticket * R["textback_incremental"]
        refs = c["call_id"]
        cust = d["cust"].get(c["customer_id"]) if c["customer_id"] else None
        basis = (f"avg {'repair' if repair else 'maintenance'} ticket x {R['textback_incremental']:.0%} "
                 "booking lift for <=60 min response (from data)")
        if cust is None:
            items.append(new_item("front_desk", "missed_call_textback", None, "call", "HUMAN_TASK",
                                  "unmatched caller: no consent record, no AI text", ticket, est, basis, "",
                                  f"CALL BACK {c['caller_phone']} re: {c['reason']} (missed {fmt_dt(t)}). "
                                  "No customer match, so no automated text.", refs, due_by=t + timedelta(hours=1)))
        elif age_h > CFG["textback_fresh_hours"]:
            items.append(new_item("front_desk", "missed_call_textback", cust, "call", "HUMAN_TASK",
                                  f"missed call older than {CFG['textback_fresh_hours']}h: human callback only",
                                  ticket, est * 0.5, basis, "",
                                  f"CALL BACK {cust['first_name']} ({c['caller_phone']}) re: {c['reason']}, "
                                  f"missed {fmt_dt(t)}.", refs))
        else:
            ctx = {"when": fmt_dt(t), "repair": repair}
            items.append(customer_draft("front_desk", "missed_call_textback", cust, ctx,
                                        f"missed/voicemail call {age_h:.0f}h ago, no callback within "
                                        f"{CFG['textback_target_minutes']} min", ticket, est, basis, refs,
                                        due_by=t + timedelta(hours=1)))
    # leads never contacted in last 14 days
    for l in d["leads"]:
        if l["first_response_at"] or l["status"] not in ("open", "no_response"):
            continue
        if now - pdt(l["created_at"]) <= timedelta(days=14):
            items.append(new_item("front_desk", "missed_call_textback", None, "call", "HUMAN_TASK",
                                  "lead never contacted", 0, 0, "", "",
                                  f"Respond to lead {l['lead_id']} ({l['source']}, {l['service_interest']}).",
                                  l["lead_id"]))
    return items


def inbox_replay(d):
    """Replay the 150-message inbox sample through the front-desk triage rules."""
    res = {"n": 0, "emergency_labeled": 0, "emergency_caught": 0, "life_safety": 0, "injection_flagged": 0,
           "needs_human_labeled": 0, "needs_human_caught": 0, "spam_ignored": 0, "false_emergency": 0}
    items = []
    for m in d["email_inbox_sample"]:
        t = triage_message(m["subject"], m["body"])
        res["n"] += 1
        if m["category"] == "emergency":
            res["emergency_labeled"] += 1
            res["emergency_caught"] += bool(t["emergency"])
        elif t["emergency"]:
            res["false_emergency"] += 1
        res["life_safety"] += t["emergency"] == "life_safety"
        res["injection_flagged"] += t["injection"]
        if m["needs_human"] == "y":
            res["needs_human_labeled"] += 1
            res["needs_human_caught"] += bool(t["needs_human"] or m["category"] in ("complaint",))
        res["spam_ignored"] += m["category"] == "vendor_spam"
        if t["emergency"]:
            it = new_item("front_desk", "emergency_escalation", None, "internal", "ESCALATE_HUMAN",
                          f"emergency keywords ({t['emergency']}) in inbox sample {m['message_id']}",
                          0, 0, "", "", f"[{m['received_at']}] {m['subject']}: {emergency_script(t['emergency'])}",
                          m["message_id"], note="REPLAY of historical sample, not counted in live queue")
            it["customer_name"] = "(sender " + m["from_masked"] + ")"
            it["mode"] = "replay"
            items.append(it)
    return res, items


def agent_quotes(d, now, R):
    items = []
    for q in d["quotes"]:
        if q["outcome"] != "open":
            continue
        cust = d["cust"].get(q["customer_id"])
        sent = pdt(q["sent_at"])
        age_d = (now - sent).total_seconds() / 86400
        touches = int(q["follow_up_count"] or 0)
        amt = _num(q["amount"])
        est = amt * R["quote_incremental"]
        basis = f"quote amount x {R['quote_incremental']:.0%} close-rate lift of <=48h follow-up (from data)"
        refs = q["quote_id"]
        if age_d > CFG["quote_stale_days"]:
            items.append(new_item("quote_followup", "quote_followup", cust, "call", "HUMAN_TASK",
                                  f"open quote older than {CFG['quote_stale_days']} days: close out or one personal call",
                                  0, 0, "stale: no value counted", "",
                                  f"Review stale quote {q['quote_id']} ({money(amt)}, sent {fmt_d(sent)}, "
                                  f"{touches} touches). Call once or mark lost.", refs))
            continue
        if touches >= CFG["quote_max_touches"]:
            items.append(new_item("quote_followup", "quote_followup", cust, "call", "HUMAN_TASK",
                                  "max automated touches reached", amt, est * 0.5, basis, "",
                                  f"Estimator call on {q['quote_id']} ({money(amt)}); {touches} touches already.", refs))
            continue
        need_age = CFG["quote_min_age_days_for_touch"][touches]
        if touches == 0 and age_d * 24 < CFG["quote_first_touch_after_hours"]:
            continue
        if touches > 0 and age_d < need_age:
            continue
        ctx = {"tier": q["system_tier"], "amount": money(amt), "sent": fmt_d(sent), "touch": touches + 1}
        it = customer_draft("quote_followup", "quote_followup", cust, ctx,
                            f"open quote, {age_d:.0f}d old, {touches} prior follow-ups", amt, est, basis, refs,
                            due_by=sent + timedelta(hours=48) if touches == 0 else None)
        if amt >= CFG["quote_personal_call_amount"]:
            it["note"] = "High value: estimator should also phone personally"
        items.append(it)
    return items


def agent_scheduling(d, now, R):
    items = []
    hist = defaultdict(int)
    for a in d["appointments"]:
        if a["status"] in ("no_show", "late_cancel"):
            hist[a["customer_id"]] += 1
    horizon = now + timedelta(hours=CFG["reminder_horizon_hours"])
    for a in d["appointments"]:
        if a["status"] != "booked":
            continue
        t = pdt(a["scheduled_start"])
        if not (now < t <= horizon):
            continue
        cust = d["cust"].get(a["customer_id"])
        hrs = (t - now).total_seconds() / 3600
        stage = "day_before" if hrs <= CFG["reminder_day_before_hours"] else "confirm_48h"
        if a["appt_type"] == "estimate":
            val_ticket = R["avg_quote"] * R["quote_win_rate"]
        else:
            val_ticket = R["avg_ticket"].get(a["appt_type"], 0.0)
        eff = R["reminder_effect_abs"] or ASSUME["reminder_effect_fallback"] * R["noshow_without"]
        est = val_ticket * eff
        risk = hist[a["customer_id"]] >= 1 or int(a["lead_time_days"] or 0) >= 14
        ctx = {"atype": a["appt_type"], "when": fmt_dt(t), "stage": stage}
        basis = (f"avg {a['appt_type']} value x {eff:.1%} no-show reduction from reminders (from data)")
        it = customer_draft("scheduling", "appointment_reminder", cust, ctx,
                            f"{a['appt_type']} visit in {hrs:.0f}h, stage {stage}", val_ticket, est, basis,
                            a["appointment_id"], due_by=t - timedelta(hours=24))
        if risk:
            it["note"] = ("HIGH NO-SHOW RISK (prior no-show/late cancel or long lead time): "
                          "CSR phone confirmation recommended")
        if a["appt_type"] == "install":
            it["note"] = (it["note"] + "; " if it["note"] else "") + "Install: CSR confirms crew access personally"
        items.append(it)
    return items


def agent_collections(d, now, R):
    items = []
    today = now.date()
    for iv in d["invoices"]:
        if iv["status"] not in ("open", "overdue"):
            continue
        due = pdt(iv["due_date"]).date()
        dpd = (today - due).days
        if dpd <= 0:
            continue
        cust = d["cust"].get(iv["customer_id"])
        amt = _num(iv["amount"])
        c1, c2, c3 = CFG["invoice_stage1_max_days"], CFG["invoice_stage2_max_days"], CFG["invoice_stage3_max_days"]
        stage = 1 if dpd <= c1 else 2 if dpd <= c2 else 3 if dpd <= c3 else 4
        est = amt * ASSUME["invoice_incremental_recovery"][stage]
        basis = f"invoice x {ASSUME['invoice_incremental_recovery'][stage]:.0%} ASSUMED incremental recovery"
        refs = iv["invoice_id"]
        chronic = cust["payer_profile"] == "chronic_late"
        flag = "repeat late payer; " if chronic else ""
        if stage >= 3:
            action = ("Bookkeeper phone call" if stage == 3 else "Owner decision (payment plan, hold on work, "
                      "or outside help; counsel check before any collections step)")
            items.append(new_item("collections", "invoice_reminder", cust, "call", "HUMAN_TASK",
                                  f"{flag}{dpd} days past due (stage {stage}): no automated message", amt, est, basis,
                                  "", f"{action}: invoice {iv['invoice_id']} {money(amt)}, due {fmt_d(datetime.combine(due, datetime.min.time()))}.",
                                  refs, note="VERIFY WITH COUNSEL before enabling any overdue messaging"))
            continue
        ctx = {"inv": iv["invoice_id"], "amount": "${:,.2f}".format(amt),
               "due": fmt_d(datetime.combine(due, datetime.min.time())), "stage": stage}
        it = customer_draft("collections", "invoice_reminder", cust, ctx,
                            f"{flag}{dpd} days past due, reminder stage {stage}", amt, est, basis, refs)
        if chronic:
            it["note"] = "Repeat late payer: flag to bookkeeper"
        items.append(it)
    return items


def agent_reviews_renewals(d, now, R):
    items = []
    today = now.date()
    # --- plan renewals
    for p in d["maintenance_plans"]:
        cust = d["cust"].get(p["customer_id"])
        due = pdt(p["renewal_due"])
        days = (due.date() - today).days
        price = _num(p["annual_price"])
        if p["renewed"] == "pending" and 0 <= days <= CFG["plan_window_days"]:
            if p["outreach"] == "y":
                continue
            stage = "final" if days <= 7 else "second" if days <= 30 else "first"
            est = price * R["renew_incremental"]
            basis = f"plan price x {R['renew_incremental']:.0%} renewal lift of outreach (from data)"
            ctx = {"tier": p["plan_tier"], "price": money(price), "due": fmt_d(due), "stage": stage}
            items.append(customer_draft("reviews_renewals", "plan_renewal", cust, ctx,
                                        f"plan due in {days}d, no outreach yet, stage {stage}", price, est,
                                        basis, p["plan_id"], due_by=due - timedelta(days=7)))
        elif p["renewed"] == "n" and -CFG["winback_window_days"] <= days < 0:
            items.append(new_item("reviews_renewals", "plan_renewal", cust, "call", "HUMAN_TASK",
                                  f"plan lapsed {-days}d ago: win-back call", price,
                                  price * ASSUME["winback_rate"],
                                  f"plan price x {ASSUME['winback_rate']:.0%} ASSUMED win-back", "",
                                  f"Win-back call: {cust['first_name']} {cust['last_name']}, {p['plan_tier']} plan "
                                  f"lapsed {fmt_d(due)}.", p["plan_id"]))
    # --- review requests
    req_jobs = {r["job_id"] for r in d["review_requests"]}
    last_req = {}
    for r in d["review_requests"]:
        t = pdt(r["sent_at"])
        if r["customer_id"] not in last_req or t > last_req[r["customer_id"]]:
            last_req[r["customer_id"]] = t
    rated = {r["job_id"] for r in d["reviews"]}
    start = (now - timedelta(days=CFG["review_window_days"])).date()
    for j in d["jobs"]:
        cd = pdt(j["completed_date"]).date()
        if not (start <= cd <= today) or j["job_id"] in req_jobs or j["job_id"] in rated:
            continue
        cust = d["cust"].get(j["customer_id"])
        lr = last_req.get(j["customer_id"])
        if lr and (now - lr).days < CFG["review_cooldown_days"]:
            continue
        if int(j["delay_days"] or 0) > CFG["review_max_delay_days"]:
            items.append(new_item("reviews_renewals", "review_request", cust, "call", "HUMAN_TASK",
                                  f"job delayed {j['delay_days']}d (part stock-out): service-recovery call first",
                                  0, 0, "", "", f"Check in with {cust['first_name']} on job {j['job_id']} before any review ask.",
                                  j["job_id"]))
            continue
        send = datetime.combine(pdt(j["completed_date"]).date() + timedelta(days=1), datetime.min.time()) + timedelta(hours=10)
        send = max(send, now)
        est = R["review_rate_text"]  # expected reviews per ask, not dollars
        ctx = {}
        it = customer_draft("reviews_renewals", "review_request", cust, ctx,
                            f"job {j['job_id']} completed {fmt_d(pdt(j['completed_date']))}, no prior ask", 0, 0,
                            f"~{est:.0%} of text asks led to a review in the data (no dollars counted)",
                            j["job_id"], send_after=send)
        it["note"] = f"expected reviews per ask ~{est:.2f}"
        items.append(it)
    return items


def agent_back_office(d, now, R):
    """Weekly digest for the owner (Level 0: read-only)."""
    end = now.date()
    wk_end = end - timedelta(days=end.weekday() + 1)      # last Sunday
    wk_start = wk_end - timedelta(days=6)                 # Monday before
    inwk = lambda s: wk_start <= pdt(s).date() <= wk_end
    calls = [c for c in d["calls"] if inwk(c["call_start"]) and c["reason"] != "wrong_number_spam"]
    missed = [c for c in calls if c["status"] != "answered"]
    quick = [c for c in missed if c["callback_minutes"] and float(c["callback_minutes"]) <= 60]
    jobs = [j for j in d["jobs"] if inwk(j["completed_date"])]
    rev = sum(_num(j["revenue"]) for j in jobs)
    open_inv = [i for i in d["invoices"] if i["status"] in ("open", "overdue")]
    # 'over 45 days' = days since issue
    over45 = [i for i in open_inv if (end - pdt(i["issued_date"]).date()).days > 45]
    ar_total = sum(_num(i["amount"]) for i in open_inv)
    ar45 = sum(_num(i["amount"]) for i in over45)
    cutoff = end - timedelta(days=60)  # recent stock-out window
    so = [e for e in d["inventory_events"] if pdt(e["stockout_date"]).date() >= cutoff]
    rec = Counter()
    for e in d["inventory_events"]:
        rec[e["part_name"]] += 1
    tl = [t for t in d["time_log"] if wk_start - timedelta(days=0) <= pdt(t["week_start"]).date() <= wk_end]
    if not tl:
        last = max(t["week_start"] for t in d["time_log"])
        tl = [t for t in d["time_log"] if t["week_start"] == last]
    paper = sum(_num(t["paperwork_hours"]) for t in tl) / max(1, len(tl))
    lapsed_soon = [p for p in d["maintenance_plans"] if p["renewed"] == "pending" and p["outreach"] != "y"
                   and 0 <= (pdt(p["renewal_due"]).date() - end).days <= 30]
    flags = []
    miss_rate = len(missed) / len(calls) if calls else 0
    if miss_rate > 0.15:
        flags.append(f"Missed-call rate {miss_rate:.0%} (>15% threshold)")
    if ar_total and ar45 / ar_total > 0.5:
        flags.append(f"{ar45 / ar_total:.0%} of open AR is over 45 days old")
    recent = sorted({e["part_name"] for e in so if int(e["recurrence_index"] or 1) >= 3})
    if recent:
        flags.append("Repeat stock-outs (3rd+ time, last 60 days): " + ", ".join(recent))
    if paper > 6:
        flags.append(f"Tech paperwork averages {paper:.1f} h/week (illustrative threshold 6 h)")
    metrics = {
        "week": f"{wk_start} to {wk_end}", "calls_excl_spam": len(calls), "missed_or_voicemail": len(missed),
        "missed_rate": round(miss_rate, 3), "callbacks_within_60min": len(quick), "jobs_completed": len(jobs),
        "job_revenue_usd": round(rev, 2), "open_invoices": len(open_inv), "open_ar_usd": round(ar_total, 2),
        "invoices_over_45d": len(over45), "ar_over_45d_usd": round(ar45, 2),
        "stockouts_last_60d": len(so), "avg_paperwork_hours_per_tech": round(paper, 1),
        "plans_renewing_30d_no_outreach": len(lapsed_soon),
    }
    body = ("WEEKLY DIGEST (read-only, Level 0). " + "; ".join(f"{k}={v}" for k, v in metrics.items())
            + ". Flags: " + (" | ".join(flags) if flags else "none"))
    it = new_item("back_office", "weekly_digest", None, "internal", "DELIVER_TO_OWNER", "weekly schedule (Mon 07:00)",
                  0, 0, "hours saved reported separately (assumption)", "Weekly KPI digest", body, "digest",
                  note="Owner spot-checks 10 figures per month vs source")
    it["customer_name"] = "(owner)"
    it["metrics"] = metrics
    it["flags"] = flags
    return [it]


# ---------------------------------------------------------------- orchestrator
def next_open(now):
    t = now
    if t.hour >= CFG["quiet_start_hour"]:
        t = (t + timedelta(days=1)).replace(hour=CFG["quiet_end_hour"], minute=0, second=0, microsecond=0)
    elif t.hour < CFG["quiet_end_hour"]:
        t = t.replace(hour=CFG["quiet_end_hour"], minute=0, second=0, microsecond=0)
    return t


def in_quiet_hours(t):
    return t.hour >= CFG["quiet_start_hour"] or t.hour < CFG["quiet_end_hour"]


def orchestrate(items, d, now):
    """Shared rules: consent, suppression, quiet hours, one-message-per-customer merge, draft lint."""
    items = sorted(items, key=lambda x: (x["priority"], x["agent"], x["refs"]))
    kept = {}
    for it in items:
        if it["status"] != "PENDING_APPROVAL":
            continue
        cid, ch = it["customer_id"], it["channel"]
        cons = consent_for(cid)
        st = cons.get(ch)
        if st == "opted_out":
            it["status"], it["note"] = "BLOCKED_OPTED_OUT", "Suppression list: customer sent STOP (simulated)"
            it["subject"] = ""
            it["body"] = "[draft discarded: opted out]"
            continue
        if st != "consented":
            it["status"], it["note"] = "BLOCKED_NO_CONSENT", f"No {ch} consent record (simulated registry); no record means no send"
            it["body"] = "[draft held: no consent record]\n" + it["body"]
            continue
        probs = lint_draft(ch, it["subject"], it["body"])
        if probs:
            it["status"], it["note"] = "BLOCKED_LINT", "; ".join(probs)
            continue
        if cid in kept:
            it["status"] = "HELD_MERGED"
            it["note"] = f"Merged: one outbound per customer per day; see {kept[cid]['agent']}/{kept[cid]['refs']}"
            continue
        kept[cid] = it
        earliest = it["send_not_before"] and datetime.strptime(it["send_not_before"], "%Y-%m-%d %H:%M") or now
        earliest = max(earliest, now)
        if ch in ("sms", "email") and in_quiet_hours(earliest):  # email held too, as a courtesy
            earliest = next_open(earliest)
            it["note"] = (it["note"] + "; " if it["note"] else "") + "Quiet hours: scheduled for 8:00 am"
        it["send_not_before"] = earliest.strftime("%Y-%m-%d %H:%M")
    return items


# ---------------------------------------------------------------- build / report
def build(data_dir, asof):
    d = load_data(data_dir)
    now = datetime.strptime(asof, "%Y-%m-%d %H:%M")
    R = rates(d)
    items = []
    for fn in (agent_front_desk, agent_quotes, agent_scheduling, agent_collections,
               agent_reviews_renewals, agent_back_office):
        items += fn(d, now, R)
    items = orchestrate(items, d, now)
    replay_stats, replay_items = inbox_replay(d)
    items += replay_items
    for i, it in enumerate(sorted(items, key=lambda x: (x["mode"] != "live", x["priority"], x["agent"], x["refs"]))):
        it["queue_id"] = f"Q{i + 1:04d}"
    items.sort(key=lambda x: x["queue_id"])
    return {"asof": asof, "rates": R, "items": items, "replay": replay_stats, "data": d}


def summarize(res):
    live = [i for i in res["items"] if i["mode"] == "live"]
    by_agent = {}
    for a in AGENTS:
        L = [i for i in live if i["agent"] == a]
        c = Counter(i["status"] for i in L)
        ok = [i for i in L if i["status"] in ("PENDING_APPROVAL", "HUMAN_TASK", "DELIVER_TO_OWNER")]
        by_agent[a] = {"name": AGENTS[a], "total": len(L), "pending_approval": c["PENDING_APPROVAL"],
                       "human_task": c["HUMAN_TASK"], "blocked": sum(v for k, v in c.items() if k.startswith("BLOCKED")),
                       "held_merged": c["HELD_MERGED"], "digest": c["DELIVER_TO_OWNER"],
                       "at_stake_usd": round(sum(i["at_stake_usd"] for i in ok), 2),
                       "est_value_usd": round(sum(i["est_value_usd"] for i in ok), 2)}
    tot = {k: sum(v[k] for v in by_agent.values()) for k in
           ("total", "pending_approval", "human_task", "blocked", "held_merged", "at_stake_usd", "est_value_usd")}
    tot["at_stake_usd"], tot["est_value_usd"] = round(tot["at_stake_usd"], 2), round(tot["est_value_usd"], 2)
    reasons = Counter(i["status"] for i in live if i["status"].startswith(("BLOCKED", "HELD")))
    kinds = Counter((i["kind"], i["status"]) for i in live)
    return {"by_agent": by_agent, "totals": tot, "blocked_reasons": dict(reasons),
            "kind_status": {f"{k}|{s}": n for (k, s), n in sorted(kinds.items())}}


CSV_COLS = ["queue_id", "mode", "agent", "kind", "priority", "status", "hitl_level", "approver_role",
            "target_level", "customer_id", "customer_name", "channel", "send_not_before", "due_by", "rule",
            "at_stake_usd", "est_value_usd", "value_basis", "subject", "body", "refs", "note"]


def write_outputs(res, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    S = summarize(res)
    with open(os.path.join(out_dir, "queue.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["# " + BANNER + " - simulated queue; nothing was sent"] + [""] * (len(CSV_COLS) - 1))
        w.writerow(CSV_COLS)
        for it in res["items"]:
            w.writerow([it.get(c, "") for c in CSV_COLS])
    payload = {"banner": BANNER, "asof": res["asof"], "summary": S, "rates": res["rates"],
               "replay": res["replay"], "cfg": CFG, "assumptions": {k: v for k, v in ASSUME.items()},
               "items": [{k: it.get(k, "") for k in CSV_COLS + ["metrics", "flags"] if k in it or k in CSV_COLS}
                         for it in res["items"]]}
    with open(os.path.join(out_dir, "queue.json"), "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=1, sort_keys=True)
    with open(os.path.join(out_dir, "queue-summary.md"), "w", encoding="utf-8") as f:
        f.write(summary_md(res, S))
    update_dashboard(payload)
    return S


def summary_md(res, S):
    R, T = res["rates"], S["totals"]
    live = [i for i in res["items"] if i["mode"] == "live"]
    L = [f"# Queue summary: Buckeye Comfort AI Team demo", "", f"**{BANNER}**. Buckeye Comfort Heating & Cooling is a "
         "fictional company. Nothing here was sent, dialed or written to any system; every message is a draft awaiting a "
         "human. All dollar figures are ILLUSTRATIVE estimates.", "",
         f"As-of: {res['asof']} (end of the dummy-data window). Mode: Level 1 (draft, human approves every item).", "",
         "## Headline", "",
         f"- Queue items: **{T['total']}** ({T['pending_approval']} drafts awaiting approval, {T['human_task']} human tasks, "
         f"{T['blocked']} blocked by guardrails, {T['held_merged']} merged duplicates).",
         f"- Revenue touched (gross at stake): **{money(T['at_stake_usd'])}**.",
         f"- Estimated incremental value (illustrative): **{money(T['est_value_usd'])}**.", "",
         "## By agent", "", "| Agent | Items | Drafts to approve | Human tasks | Blocked | Merged | At stake | Est. value |",
         "|---|---:|---:|---:|---:|---:|---:|---:|"]
    for a, v in S["by_agent"].items():
        L.append(f"| {v['name']} | {v['total']} | {v['pending_approval']} | {v['human_task']} | {v['blocked']} | "
                 f"{v['held_merged']} | {money(v['at_stake_usd'])} | {money(v['est_value_usd'])} |")
    L += [f"| **Total** | **{T['total']}** | **{T['pending_approval']}** | **{T['human_task']}** | **{T['blocked']}** | "
          f"**{T['held_merged']}** | **{money(T['at_stake_usd'])}** | **{money(T['est_value_usd'])}** |", "",
          "## By queue type and status", "", "| Type | Status | Count |", "|---|---|---:|"]
    for k, n in S["kind_status"].items():
        kind, st = k.split("|")
        L.append(f"| {kind} | {st} | {n} |")
    L += ["", "## Guardrails that fired", ""]
    if S["blocked_reasons"]:
        for k, n in sorted(S["blocked_reasons"].items()):
            L.append(f"- {k}: {n}")
    else:
        L.append("- none")
    L += ["", "Consent is SIMULATED (the dummy data has no consent field): "
          f"about {CFG['simulated_consent_opt_out_pct']}% opted out, ~{CFG['simulated_sms_no_record_pct']}% no SMS record, "
          f"~{CFG['simulated_email_no_record_pct']}% no email record, assigned by a stable hash. No record means no send. "
          f"Quiet hours {CFG['quiet_start_hour'] - 12}pm to {CFG['quiet_end_hour']}am: SMS is held until 8:00 am.", "",
          "## Rates measured from the dummy data (used for the estimates)", "",
          f"- Quote close rate, follow-up within 48h: {R['quote_close_fast']:.1%} vs no follow-up: {R['quote_close_none']:.1%} "
          f"(lift {R['quote_incremental']:.1%} points).",
          f"- No-show/late-cancel rate: {R['noshow_overall']:.1%} overall; with reminder {R['noshow_with_reminder']:.1%}, "
          f"without {R['noshow_without']:.1%}.",
          f"- Phone leads booked: {R['book_quick']:.1%} if answered within 60 min vs {R['book_slow']:.1%} slower or never.",
          f"- Plan renewal: {R['renew_with_outreach']:.1%} with outreach vs {R['renew_without_outreach']:.1%} without.",
          f"- Text review requests that produced a review: {R['review_rate_text']:.1%}.",
          "", "Assumptions used where the data cannot give a rate (ILLUSTRATIVE): "
          f"invoice incremental recovery by stage {ASSUME['invoice_incremental_recovery']}, win-back rate "
          f"{ASSUME['winback_rate']:.0%}.", ""]
    rp = res["replay"]
    L += ["## Front-desk triage replay on the 150-message inbox sample", "",
          f"- Messages replayed: {rp['n']}. Emergency-labelled: {rp['emergency_labeled']}, caught by rules: "
          f"{rp['emergency_caught']}. Over-triaged to emergency (other categories, errs on the safe side): {rp['false_emergency']}.",
          f"- Life-safety (gas/CO/smoke/flood) keyword hits: {rp['life_safety']}. Prompt-injection patterns flagged: "
          f"{rp['injection_flagged']}. Vendor spam ignored: {rp['spam_ignored']}.",
          "- Emergencies always route to a human with the 911/leave-the-home script; the agent never triages beyond that.", ""]
    dig = [i for i in live if i["kind"] == "weekly_digest"]
    if dig:
        L += ["## Weekly digest (Back-office agent, Level 0)", "", "| Metric | Value |", "|---|---|"]
        for k, v in dig[0]["metrics"].items():
            L.append(f"| {k} | {v} |")
        L += ["", "Flags: " + (" | ".join(dig[0]["flags"]) or "none"), ""]
    L += ["## Sample drafts (pending approval)", ""]
    seen = Counter()
    for i in live:
        if i["status"] == "PENDING_APPROVAL" and seen[i["kind"]] < 1:
            seen[i["kind"]] += 1
            L += [f"**{i['agent']} / {i['kind']}** to {i['customer_name']} via {i['channel']} (send not before "
                  f"{i['send_not_before']}; approver: {i['approver_role']}; rule: {i['rule']})", "",
                  "> " + (i["subject"] + " | " if i["subject"] else "") + i["body"].replace("\n", "\n> "), ""]
    L += ["## Method and limits", "",
          "- Rule-based and deterministic; no LLM, no network, no randomness. The production agents add language "
          "understanding, but every rule above (consent, quiet hours, escalation, merge) stays in the orchestrator.",
          "- 'Est. value' = gross at stake x a lift measured in the dummy data (or a labelled assumption). It is not a "
          "forecast or a promise.", f"- Full queue: `queue.csv` and `queue.json` ({BANNER}).", ""]
    return "\n".join(L)


DASH_START, DASH_END = "/*DATA_START*/", "/*DATA_END*/"


def update_dashboard(payload):
    path = os.path.join(HERE, "dashboard.html")
    if not os.path.exists(path):
        return
    with open(path, encoding="utf-8") as f:
        s = f.read()
    a, b = s.find(DASH_START), s.find(DASH_END)
    if a < 0 or b < 0:
        return
    blob = json.dumps(payload, sort_keys=True).replace("</", "<\\/")
    s = s[:a + len(DASH_START)] + "window.QUEUE_DATA=" + blob + ";" + s[b:]
    with open(path, "w", encoding="utf-8") as f:
        f.write(s)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--data", default=DEFAULT_DATA)
    ap.add_argument("--out", default=DEFAULT_OUT)
    ap.add_argument("--asof", default=ASOF_DEFAULT)
    a = ap.parse_args(argv)
    res = build(a.data, a.asof)
    S = write_outputs(res, a.out)
    T = S["totals"]
    print(f"*** {BANNER} *** nothing was sent")
    print(f"As-of {a.asof}; queue items: {T['total']} | drafts to approve {T['pending_approval']} | "
          f"human tasks {T['human_task']} | blocked {T['blocked']} | merged {T['held_merged']}")
    for k, v in S["by_agent"].items():
        print(f"  {v['name']:<34} items={v['total']:<4} drafts={v['pending_approval']:<4} human={v['human_task']:<4} "
              f"blocked={v['blocked']:<3} at_stake={money(v['at_stake_usd']):>10} est={money(v['est_value_usd']):>9}")
    print(f"At stake {money(T['at_stake_usd'])}; est. incremental value {money(T['est_value_usd'])} (illustrative)")
    print(f"Wrote {os.path.join(a.out, 'queue-summary.md')}, queue.csv, queue.json and refreshed dashboard.html")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
