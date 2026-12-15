# Message templates: Scheduling & No-Show Agent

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

## SC-1 48-hour confirmation (SMS)

```
Hi [FIRST], I'm Buckeye Comfort's AI assistant; a person can step in any time. You're on our schedule for a [TYPE] visit on [WHEN]. Reply C to confirm or R to reschedule. Reply STOP to opt out.
```

## SC-2 Day-before reminder (SMS)

```
Hi [FIRST], I'm Buckeye Comfort's AI assistant; a person can step in any time. Quick reminder: your [TYPE] visit is [WHEN]. Reply C to confirm or R to reschedule, and please make sure someone 18+ is home and the unit is easy to reach. Reply STOP to opt out.
```

## SC-2e Day-before reminder (email)

```
Subject: Your Buckeye Comfort visit [WHEN]

Hi [FIRST],

I'm Buckeye Comfort's AI assistant; a person can step in any time. A reminder that your [TYPE] visit is [WHEN] (arrival window: [WINDOW]). Reply C to confirm or R to reschedule.

Before we arrive: [PREP_NOTE_FROM_RULES_FILE].

-- Buckeye Comfort Heating & Cooling
To stop these messages, reply STOP or call us at 614-555-0100.
```

## SC-3 Reschedule options (SMS)

```
No problem. Here are the next openings: [SLOT_1], [SLOT_2], [SLOT_3]. Reply 1, 2 or 3. Reply STOP to opt out.
```

## SC-4 Reschedule confirmed (SMS)

```
Done. Your visit is now [NEW_WHEN]. Reply R any time to change it again. Reply STOP to opt out.
```

## SC-5 Cancellation acknowledged, human follows

```
Thanks for letting us know. A person on our team will call you by [TIME] to help with this. If you'd rather move the visit, reply R. Reply STOP to opt out.
```

## SC-6 Missed visit follow-up (draft for human approval)

```
Hi [FIRST], I'm Buckeye Comfort's AI assistant; a person can step in any time. We missed you at [WHEN] and hope everything is okay. Reply R and I'll show you new times, or call 614-555-0100. Reply STOP to opt out.
```

## SC-7 Waitlist offer (SMS)

```
Hi [FIRST], I'm Buckeye Comfort's AI assistant; a person can step in any time. A [TYPE] opening just came up on [WHEN]. Reply YES to claim it; first reply gets it. Reply STOP to opt out.
```

