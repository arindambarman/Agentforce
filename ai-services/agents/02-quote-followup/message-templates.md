# Message templates: Quote Follow-up Agent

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

## QF-1 Touch 1 (SMS)

```
Hi [FIRST], I'm Buckeye Comfort's AI assistant; a person can step in any time. Checking in on the [TIER] system quote ([AMOUNT]) we sent on [DATE]. Any questions I can pass to our estimator? Reply here or call 614-555-0100. Reply STOP to opt out.
```

## QF-1e Touch 1 (email)

```
Subject: Checking in on your Buckeye Comfort quote

Hi [FIRST],

I'm Buckeye Comfort's AI assistant; a person can step in any time. I'm checking in on the [TIER] system quote ([AMOUNT]) we sent on [DATE]. If you have questions about equipment, installation or timing, reply here and I'll pass them to our estimator, [ESTIMATOR_FIRST_NAME]. You can also call 614-555-0100.

-- Buckeye Comfort Heating & Cooling
To stop these messages, reply STOP or call us at 614-555-0100.
```

## QF-2 Touch 2 (SMS)

```
Hi [FIRST], I'm Buckeye Comfort's AI assistant; a person can step in any time. Still thinking over the [TIER] system quote from [DATE]? Happy to line up a call with our estimator to walk through options. Reply STOP to opt out.
```

## QF-3 Touch 3, final (SMS)

```
Hi [FIRST], I'm Buckeye Comfort's AI assistant; a person can step in any time. Last note from us on the quote from [DATE]. If your plans changed, no problem at all; just reply or call 614-555-0100 if we can help. Reply STOP to opt out.
```

## QF-4 Reply to a question we can't answer

```
Good question. I want you to get the right answer, so I'm passing it to [ESTIMATOR_FIRST_NAME] on our team, who will reach out by [TIME]. Reply STOP to opt out.
```

## QF-5 Price/discount request

```
Thanks for being upfront. I can't change pricing myself, so I'm asking our estimator to call you by [TIME] to talk it through. Reply STOP to opt out.
```

## QF-6 Not interested, acknowledged

```
Understood, and thank you for considering Buckeye Comfort. We won't send more about this quote. You can reach us any time at 614-555-0100.
```

