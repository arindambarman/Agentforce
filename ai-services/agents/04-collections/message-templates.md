# Message templates: Collections / Invoice Reminder Agent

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

## CO-1 Stage 1 friendly reminder (SMS)

```
Hi [FIRST], I'm Buckeye Comfort's AI assistant; a person can step in any time. Friendly reminder that invoice [INV] for [AMOUNT] was due [DUE]. If you've already paid, thank you and please ignore this. Questions about the bill? Reply or call 614-555-0100. To pay: [PAYMENT_LINK] Reply STOP to opt out.
```

## CO-1e Stage 1 (email)

```
Subject: Invoice [INV] from Buckeye Comfort

Hi [FIRST],

I'm Buckeye Comfort's AI assistant; a person can step in any time. This is a friendly reminder that invoice [INV] for [AMOUNT] was due on [DUE]. If you've already paid, thank you and please disregard this note.

Pay securely here: [PAYMENT_LINK]
Questions about the invoice? Reply or call 614-555-0100 and a person will help.

-- Buckeye Comfort Heating & Cooling
To stop these messages, reply STOP or call us at 614-555-0100.
```

## CO-2 Stage 2 (SMS)

```
Hi [FIRST], I'm Buckeye Comfort's AI assistant; a person can step in any time. Invoice [INV] for [AMOUNT] (due [DUE]) still shows open on our end. If something looks off, or you'd like to talk through payment options, reply and a team member will call you. To pay: [PAYMENT_LINK] Reply STOP to opt out.
```

## CO-3 I paid reply

```
Thank you! I'll ask our bookkeeper to confirm it on our end; no need to do anything else. Reply STOP to opt out.
```

## CO-4 Dispute / payment plan reply

```
Thanks for telling us. I can't decide that myself, so a person on our team will call you by [TIME]. We'll hold further reminders until then. Reply STOP to opt out.
```

## CO-5 Card number received

```
For your security please don't send card details by text or email. You can pay safely here: [PAYMENT_LINK]. A person will also be happy to help at 614-555-0100. Reply STOP to opt out.
```

## CO-6 Bookkeeper call script (internal, stage 3)

```
Open: 'Hi [FIRST], it's [NAME] from Buckeye Comfort about invoice [INV] for [AMOUNT], due [DUE]. Did it reach you? Is there anything about the work or the bill I can help with?' Listen first. Offer the payment link. Do not threaten, do not discuss credit, liens or collections; take payment-plan requests to the owner.
```

