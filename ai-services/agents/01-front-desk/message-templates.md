# Message templates: Front-desk / Lead Response Agent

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

## FD-1 Missed-call text-back (SMS)

```
Hi [FIRST], sorry we missed your call on [WHEN]. I'm Buckeye Comfort's AI assistant; a person can step in any time. Tell me what's going on with your system and a good time for a call back, or reply CALL and the office will ring you. If you smell gas or a carbon monoxide alarm is sounding, leave the home and call 911 (then the gas utility). Reply STOP to opt out.
```

## FD-1e Missed-call text-back (email)

```
Subject: Sorry we missed your call - Buckeye Comfort

Hi [FIRST],

Sorry we missed your call on [WHEN]. I'm Buckeye Comfort's AI assistant; a person can step in any time. Tell me what's going on with your system and a good time for a call back, or reply CALL and the office will ring you.

If you smell gas or a carbon monoxide alarm is sounding, leave the home and call 911 (then the gas utility).

-- Buckeye Comfort Heating & Cooling
To stop these messages, reply STOP or call us at 614-555-0100.
```

## FD-2 Capture question (SMS)

```
Thanks, [FIRST]. Is the system not heating, not cooling, or making a noise? And what city are you in? Reply STOP to opt out.
```

## FD-3 Slot offer (SMS)

```
Here are the openings I can see: [SLOT_1], [SLOT_2], [SLOT_3]. Reply 1, 2 or 3 and the office will confirm. This is general scheduling information, not a diagnosis. Reply STOP to opt out.
```

## FD-4 After-hours acknowledgement (web chat/SMS reply to customer-initiated message)

```
Thanks for reaching out. I'm Buckeye Comfort's AI assistant; a person can step in any time. The office opens at [OPEN_TIME]; a dispatcher will contact you by [COMMITTED_TIME]. If you smell gas or a carbon monoxide alarm is sounding, leave the home and call 911 (then the gas utility). Reply STOP to opt out.
```

## FD-5 Emergency script (static, pre-approved, sent immediately)

```
SAFETY FIRST: If anyone smells gas, hears a carbon monoxide alarm, or sees smoke or sparks, leave the home now, call 911 from outside, then call the gas utility. Do not use light switches or phones inside. A Buckeye team member has been alerted and will call you right away. (Buckeye AI assistant)
```

## FD-6 Handoff (SMS)

```
Thanks for your patience. I'm passing this to a person on our team, who will call you by [TIME]. If anything feels unsafe, call 911. Reply STOP to opt out.
```

## FD-7 Outside service area

```
Thanks for asking. We currently serve [CITY_LIST] and nearby. That address is outside our area, so a person on our team will follow up if we can help. Reply STOP to opt out.
```

## FD-8 STOP confirmation (once)

```
You're opted out of texts from Buckeye Comfort and won't get more. You can still call us any time at 614-555-0100.
```

