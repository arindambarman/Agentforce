# Message templates: Back-Office / Reporting Assistant

> **SAMPLE ON FICTIONAL DATA.** Buckeye Comfort Heating & Cooling is a hypothetical client used for practice and demos. Legal items are flagged VERIFY WITH COUNSEL; this is not legal advice.

## Buckeye voice (applies to every template)
- Neighborly, plain-spoken, Central Ohio friendly. Short sentences. No hype, no slang overload, no emoji, one exclamation mark at most.
- Say what we need and what happens next. Never pressure, never invent urgency, never promise a price, discount, arrival time or outcome that is not in the rules file.
- Every first message in a conversation says it is the AI assistant and that a person can step in. Every SMS ends with the opt-out line. Every email footer has the opt-out line and the office number.
- Office line (fictional): 614-555-0100. Placeholders in [BRACKETS] are filled by the system from approved sources.

All drafts go to the human approval queue unless the HITL level for the template says otherwise. The orchestrator checks consent, suppression, quiet hours (no sends before 8:00 am or at/after 9:00 pm Eastern), one-message-per-customer-per-day, and lint (AI disclosure, opt-out line, forbidden wording) before release. The wording below is a starting draft for the client's counsel to review (VERIFY WITH COUNSEL).

Standard replies used by every agent:
- STOP confirmation: "You're opted out of texts from Buckeye Comfort and won't get more. You can still call us any time at 614-555-0100."
- HELP: "Buckeye Comfort Heating & Cooling, 614-555-0100. I'm an AI assistant; a person can step in any time. Reply STOP to opt out."

## BO-1 Weekly digest (internal email, owner)

```
Subject: Weekly numbers: [WEEK]

Good morning Dale,

[HEADLINES: 3 bullets]

Calls: [N] (missed or voicemail [N], [PCT]); callbacks within 60 minutes: [N].
Jobs completed: [N]; job revenue [$].
Open invoices [N] ([$]); over 45 days [N] ([$]).
Stock-outs in the last 60 days: [LIST].
Plans renewing in 30 days with no outreach: [N].
Approval queue: [N] approved, [PCT] without edits, [N] escalations, [N] blocked, [N] opt-outs.

Flags: [FLAGS WITH THRESHOLDS]
Data freshness: exports dated [DATE]. Each figure's source query is listed below.

Operational figures from exports, not accounting advice. (AI assistant; ask for a person any time.)
```

## BO-2 Answer to a data question

```
[NUMBER] [UNIT] as of [DATE]. Definition: [DEFINITION]. Period: [PERIOD]. Source: [QUERY_NAME]. Operational figure, not accounting advice.
```

## BO-3 Question not answerable

```
I don't have an approved query for that yet. I've logged it so it can be added. Closest available figures: [OPTIONS].
```

## BO-4 Job note draft (to tech)

```
Draft job note for [JOB_ID]: Work done: [..]. Parts used: [..]. Follow-ups: [..]. Items marked [confirm] need your check. Reply OK to save or send edits.
```

## BO-5 Anomaly flag

```
FLAG: [METRIC] is [VALUE] vs [BASELINE] ([PERIOD]); threshold [THRESHOLD]. Suggested human action: [ACTION]. Cause not determined.
```

## BO-6 Decline: out of scope

```
I can't do that: [REASON]. I can [ALTERNATIVE] or pass it to [ROLE].
```

