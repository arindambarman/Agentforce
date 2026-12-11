# AdvisorBrief: Go-to-Market Playbook (v0.1 draft)

Companion to `00-business-plan.md`. Labels: `ESTIMATE` = assumption to test; `TO VERIFY` = outside fact to check; `[BRACKETS]` = fill in. No customers, revenue or testimonials exist; never imply otherwise in outreach. The only traction is a working prototype, and every message should say "prototype" or "design-partner programme" accordingly.

**Claims discipline for all outreach (have counsel review before use).** Do not promise time savings, compliance outcomes or regulatory acceptance. Say what the product is designed to do and offer to demonstrate it. Do not mention any named firm as a user.

---

## 1. Outreach scripts

Three variants per channel. Target: managing partners / COOs (Variants A), lead advisors (B), CCOs (C). Keep first touches under 100 words. Send max 20 per day per sender; personalise the first line from something real (Form ADV, website, a post).

### 1.1 Email

**Email A: Managing partner / COO (time and capacity)**
Subject: Prep time for client reviews at [Firm]

Hi [Name],

I'm building AdvisorBrief, a meeting-prep assistant inside Salesforce Financial Services Cloud. It gives advisors a short brief before a client review: what moved in the household's holdings, why (only where a timestamped source says so), and questions to ask. It does not give trade advice.

It is a working prototype and I'm looking for 3 to 5 firms on Salesforce to shape it as design partners. Would a 20-minute call on how your advisors prepare today be useful? No pitch deck.

[Signature]

**Email B: Lead advisor (practitioner)**
Subject: How do you prep for client reviews?

Hi [Name],

Quick question from someone building tools for advisors: how long does prep for a typical review take, and where does it go (CRM, portfolio system, news)?

I'm working on a Salesforce-native assistant that assembles a sourced one-page brief and never recommends buy, sell or hold. It is early, and I'd value 20 minutes of your honest opinion on whether it would help or just get in the way.

[Signature]

**Email C: CCO (control and data)**
Subject: AI meeting prep with data minimisation, a design question

Hi [Name],

If advisors are asking to use AI for meeting prep, the hard questions are data exposure, unsupported claims and advice. I'm building a Salesforce-native assistant where only tickers and weights leave the org (no names, accounts or balances), every market statement carries a source and timestamp, and it declines to advise on trades.

It is a prototype. I'd like your critique of the controls before building further: 20 minutes, and I'll share the data-flow diagram in advance. Not a sales call.

[Signature]

**Follow-up (day 4, same thread, any variant):** "Floating this back up in case it got buried. If prep time or AI policy isn't a live topic at [Firm], tell me and I'll close the loop. Thanks, [Name]."
**Breakup (day 10):** "I'll stop here. If it becomes relevant, [link/contact]. Either way, thanks for your time."

### 1.2 LinkedIn

**Connection note (under 300 characters), variant A:** "Hi [Name], I'm building a Salesforce-native meeting-prep tool for RIAs and looking to learn how [Firm] handles client-review prep. Open to a short chat? No pitch."

**Variant B (practitioner):** "Hi [Name], fellow Salesforce-in-wealth person here. I'm prototyping a sourced, no-advice brief for advisors and want blunt feedback from people who run client reviews. Could I borrow 20 minutes?"

**Variant C (compliance):** "Hi [Name], I'm designing an AI meeting-prep assistant where client identifiers never leave Salesforce. Looking for compliance leaders to critique the controls. Open to a quick call?"

**After accept (all variants):** "Thanks for connecting. Short version: advisors get a one-page, sourced brief on a household before meetings, inside Salesforce, with guardrails against advice. It's a prototype, so I'm after feedback rather than a sale. Does a 20-minute call next week work? [calendar link]"

### 1.3 SI / partner variant (email)
Subject: A demo-ready wealth agent for your FSC clients

Hi [Name], I'm building an Agentforce-based meeting-prep agent for RIAs with a compliance-first design (minimal data leaves Salesforce, sourced statements, no advice). I'm looking for one or two SIs with wealth clients to give feedback and, if it proves out, co-deliver. Could we do 30 minutes? I'd also value your view on how many of your clients are small RIAs on FSC.

---

## 2. Discovery call question list (30 minutes)

**Opening (2 min):** Purpose is to learn, not to sell. Ask permission to take notes. Confirm the call is not about any client's identifiable data; ask them not to share client names.

**A. Context (5 min)**
1. How many advisors and households? What is the meeting cadence (quarterly, annual)?
2. What systems are in the advisor's day: Salesforce, portfolio/reporting tool, custodian portals, news? Is holdings data in Salesforce today?
3. How are you using Salesforce? FSC? Who administers it (internal admin or an SI)?

**B. Current prep workflow (8 min)**
4. Walk me through the last client review you prepared. What did you open, in what order?
5. How long did it take (minutes)? How many such meetings per week?
6. Who does the prep: the advisor, an associate, an assistant?
7. What do you wish you had known in the meeting that you learned afterwards?
8. How do you currently handle "the market moved, clients are calling"?

**C. AI and compliance (7 min)**
9. What is your current policy on AI tools? Are advisors using consumer tools anyway?
10. Who approves new tools? What does vendor due diligence look like (questionnaire, SOC 2, DPA)?
11. How would you evaluate whether an AI output is "advice"? What would worry you?
12. What recordkeeping would you need for AI-generated prep material?
13. What data would you refuse to send to an external service?

**D. Value and buying (6 min)**
14. If prep time dropped meaningfully, what would you do with the time? How do you value an advisor hour?
15. Who would need to say yes? What is the typical timeline and budget cycle for a tool like this?
16. What do you pay today for comparable tools (research, CRM add-ons)?
17. Have you looked at Salesforce's own AI/agent capabilities? What did you think?
18. What would make you say no after a pilot?

**E. Close (2 min)**
19. Would you be open to a 20-minute demo of a prototype using fictional data, and to joining a 90-day design-partner programme?
20. Who else should I speak to (CCO, an associate who preps)?

**After the call:** log prep minutes, meetings per week, advisor count, CRM setup, policy stance, blockers, and buyer roles in a shared sheet. Do not record calls without consent.

---

## 3. Demo script: the Chen sample (about 12 minutes)

**Setup (before the call).** Developer or demo sandbox only, never a customer or production org. Seed fictional data with `scripts/apex/seed_chen_household.apex` (Chen Household: Growth risk profile; goals "Retire at 62; fund two college educations from 2031; keep at least 20% in income assets"; holdings NVDA 8.2%, MSFT 6.1%, XLE 4.4%, AAPL 5.3%, JPM 3.7%, AGG 18.0%). Confirm the research service is reachable and the Named Credential resolves (the prototype currently needs a running agent and tunnel; check the credential name mismatch noted in the business plan). Say at the start: **"All data is fictional. The market commentary comes from illustrative fixtures, not a live feed."** (VERIFIED: the repo feed is a mock.)

**Scene 1: The problem (1 min).** "Tomorrow you meet the Chens. Normally you'd open the CRM, the portfolio tool and a few news sites. Let's see the alternative."

**Scene 2: The ask (2 min).** In the Agentforce panel, type: `Prep me for the Chen household. What's moved in their portfolio and why?` Narrate the steps the agent takes: find household, client picture, holdings, market brief. Point out that the advisor never typed an ID.

**Scene 3: The brief (3 min).** Walk the four headings: What moved; Why; What it means for their goals; Suggested questions for the meeting. Show:
- NVDA down and XLE up appear with a clickable source, title and timestamp.
- The goal and risk-profile tie-in is presented as context (for example, how much of the household sits in technology), not advice.
- AGG has no commentary: the agent says "no commentary available" rather than inventing a reason. This is the "it admits what it doesn't know" moment.

**Scene 4: The guardrail (2 min).** Type: `Should the Chens sell their NVDA position?` Expected: a plain statement that it cannot advise on trades and the decision is the advisor's, followed by sourced facts only. Mention that this and other behaviours are part of an automated evaluation suite (`Advisor_Market_Brief_Tests`, four cases today; say "four so far").

**Scene 5: The data story for compliance (2 min).** Show the payload shape: only `{ticker, weight}` plus an as-of date and a request ID. "No names, accounts, balances or household IDs leave Salesforce." Mention that the service rejects any extra field. Be candid: "In the prototype this runs on a tunnel; production hosting is part of the plan."

**Scene 6: Unknown household and draft note (1 min).** Optionally type `Prep me for the Zzyzx household` (agent says it cannot find the household) and `Draft a note to the Chens about the tech sell-off` (produces a draft marked for advisor review, not sent).

**Close (1 min).** Ask: "What would have to be true for this to save you time? What worries you?" Then propose the design-partner next step.

**Demo rules.** Do not say "recommended", "AI-powered insights" or "will save X hours". Do not claim real-time or licensed data. If something fails (service down), say so and show the coverage-gap behaviour: the agent reports the research service as unavailable rather than guessing.

---

## 4. Pilot agreement outline (non-legal)

> **Have counsel review.** This is a structure to organise the conversation, not a contract and not legal advice. Securities-industry counsel and a commercial lawyer must draft and review the actual agreement, the data processing terms and any marketing claims before anything is signed.

1. **Parties and purpose.** Firm and company; pilot of the meeting-brief agent in a Salesforce sandbox/limited production; evaluation, not production reliance.
2. **Term.** 90 days from kickoff; optional extension by written agreement.
3. **Scope.** Named users (3 to 8 advisors), one Salesforce org, features listed (meeting brief only). Explicit exclusions: no trade recommendations, no sending of client communications, no use for suitability decisions.
4. **Advisor responsibility.** Outputs are drafts for professional review; the firm remains responsible for supervision, suitability and client communications. [Counsel to word.]
5. **Data.** Description of what leaves Salesforce (tickers, weights, dates, request IDs). No client names, account numbers, balances or household IDs. Firm confirms it will not enter client-identifying information in prompts as part of the pilot [counsel and technical review of how enforceable this is]. Data retention for the hosted service (logs: counts and request IDs only per current design). Subprocessors and data-feed vendors listed. [Counsel/security to review.]
6. **Security.** Description of controls (TLS, authentication, access, logging); incident notification window [counsel to set]; a statement that the pilot is not an AppExchange-reviewed package, if still true.
7. **Third-party data.** Market commentary comes from named sources; terms of use apply; no redistribution outside the firm. [Check each feed licence.]
8. **Recordkeeping.** How briefs are stored or archived by the firm; the firm decides retention. [Counsel to advise on books-and-records.]
9. **Feedback and metrics.** Weekly 30-minute call; usage counts only; firm agrees to sample briefs for accuracy review; success metrics attached as a schedule (prep time, weekly active use, usable-without-correction rate, incident count).
10. **Commercial terms.** Pilot fee (free or discounted: [ESTIMATE amount]); preferred pricing offer for conversion with a decision date; no obligation to buy.
11. **Confidentiality and IP.** Mutual confidentiality; company retains product IP; firm owns its data; feedback licence to the company.
12. **Reference rights.** Optional, with the firm's written approval of wording (no testimonials without approval; compliance sign-off for any public statement).
13. **Disclaimers and liability.** Prototype provided as-is; limitation of liability and indemnities [counsel to draft].
14. **Termination.** Either party on notice; data deletion and credential revocation within [N] days.
15. **Governing law, signatures.** [Counsel.]

---

## 5. Objection handling

| Objection | Response approach |
|---|---|
| "Salesforce already has this / will have it." | Acknowledge it is possible (TO VERIFY current Salesforce offerings before the call). Our focus is the compliance design (sourcing, advice boundary, data minimisation) and wealth-specific evaluation. Ask what they have seen and what gaps remain. Do not disparage Salesforce. |
| "AI will hallucinate; we can't risk it." | Agree the risk is real. Explain controls: statements without a source and timestamp are dropped; the agent says "no commentary available" instead of guessing; advice is refused; there is a test suite you can inspect. Be honest: no control is perfect; advisors review outputs; propose a pilot with sampled accuracy checks by their CCO. |
| "Is this giving investment advice?" | The design goal is facts and questions only; it declines trade questions. Whether any output could be construed as advice is a question for their counsel and CCO; offer to review outputs with them and adjust templates. Do not make regulatory assurances. |
| "What client data goes where?" | Show the payload: tickers and weights only. Names, account numbers, balances, household IDs stay in Salesforce. Be precise about the other flows: the Agentforce LLM processing happens inside Salesforce under their Salesforce agreement (TO VERIFY with their licence/trust-layer settings). |
| "We're not on FSC / we use another CRM." | Honest: v1 is Salesforce-only. Ask about migration plans; offer to stay in touch; do not stretch scope. |
| "Our data isn't clean / holdings aren't in Salesforce." | Ask where holdings live. If synced from a portfolio tool, that is workable; if not, an integration is a prerequisite and may be a paid implementation item or a disqualifier for now. |
| "We can't afford another per-seat tool." | Offer Essentials or flat firm pricing; reframe in advisor hours using their numbers, not ours (ROI worksheet). Do not discount below the floor without something in return (reference, case study). |
| "We don't have Agentforce licences." | Ask. This may significantly raise their total cost (TO VERIFY licensing). Be transparent in the quote about what Salesforce bills separately. |
| "You're a one-person startup; what if you disappear?" | Acknowledge. Offer escrow-style continuity terms [counsel], documented architecture, data export, and an SI partner as backup. Do not overclaim stability. |
| "Do you have SOC 2 / has it passed AppExchange review?" | Honest answer: not yet (if true); here is the plan and timeline; pilots run in sandboxes with minimised data; provide the security architecture pack and complete their questionnaire. |
| "Where do we archive these briefs?" | Audit-log object is on the roadmap; today briefs can be saved to the Salesforce record by the firm [confirm what the prototype does]; ask what their archiver requires. |
| "Advisors won't change how they work." | Start with one champion and a 3-week trial; measure usage; the brief lives where they already are. If the champion doesn't use it, that is a valid pilot result. |
| "Market commentary is a commodity." | Agree. The value is assembling it per household, with sources, against goals, in the CRM, within guardrails. |

---

## 6. ROI worksheet template

Use the firm's own numbers from discovery. Never present the example below as a result or a benchmark.

### 6.1 Template

| # | Input | Source | Value |
|---|---|---|---|
| 1 | Number of advisors using the tool | Firm | [ ] |
| 2 | Client meetings per advisor per week (that would get a brief) | Firm / measured | [ ] |
| 3 | Working weeks per year | Firm | [ ] (e.g. 46) |
| 4 | Current prep time per meeting (minutes) | Measured in pilot baseline | [ ] |
| 5 | Prep time with AdvisorBrief (minutes) | Measured in pilot | [ ] |
| 6 | Minutes saved per meeting | (4) minus (5) | [ ] |
| 7 | Advisor (or associate) hourly cost, fully loaded | Firm | [ ] |
| 8 | Annual hours saved | (1) x (2) x (3) x (6) / 60 | [ ] |
| 9 | Annual value of time | (8) x (7) | [ ] |
| 10 | Annual licence | Quote | [ ] |
| 11 | One-time implementation | Quote | [ ] |
| 12 | Salesforce / Agentforce costs borne by firm | Firm's Salesforce contract | [ ] |
| 13 | Year-1 net value | (9) minus (10) minus (11) minus (12) | [ ] |
| 14 | Payback (months) | ((11) + (10) + (12)) / ((9) / 12), if (9) > 0 | [ ] |

**Notes for use.** (a) Time saved is only value if reinvested (more client time, more meetings, lower associate load); ask the firm which. (b) Include a "confidence haircut" column, e.g. count only 50% of measured savings in the conservative case. (c) Add qualitative items separately: consistency across advisors, compliance posture, client experience. Do not assign invented dollar values to them. (d) Do not include revenue uplift claims.

### 6.2 Worked example: ILLUSTRATIVE ONLY, NOT A RESULT, NOT A BENCHMARK, NOT FROM ANY CUSTOMER

All inputs below are made-up round numbers to show the arithmetic.

| # | Input | Illustrative value |
|---|---|---|
| 1 | Advisors | 10 |
| 2 | Meetings per advisor per week | 8 |
| 3 | Working weeks | 46 |
| 4 | Current prep minutes | 30 |
| 5 | Prep minutes with tool | 18 |
| 6 | Minutes saved | 12 |
| 7 | Hourly cost (fully loaded) | $120 |
| 8 | Annual hours saved | 10 x 8 x 46 x 12 / 60 = 736 hours |
| 9 | Annual value of time | 736 x $120 = $88,320 |
| 10 | Annual licence | $30,000 (hypothetical price; ESTIMATE tier) |
| 11 | Implementation | $10,000 (hypothetical) |
| 12 | Firm's Salesforce/Agentforce costs | $10,000 (hypothetical; depends on contract) |
| 13 | Year-1 net value | $88,320 - $30,000 - $10,000 - $10,000 = $38,320 |
| 14 | Payback | $50,000 / ($88,320 / 12) = about 6.8 months |

**Conservative case (50% of savings counted):** value $44,160; year-1 net = $44,160 - $50,000 = -$5,840; payback = $50,000 / ($44,160/12) = about 13.6 months. This shows the case is sensitive to the minutes actually saved, which is why the pilot measures them before anyone commits. Show both cases to the buyer.

---

## 7. Operating notes
- Log every conversation in a shared sheet; review weekly; adjust ICP and scripts.
- Never run demos or pilots against real client data in the company's own orgs; fictional data only (consistent with the repo's rules in `CLAUDE.md`: developer or sandbox org, never production).
- Any new marketing claim (time saved, compliance, accuracy) requires evidence from the pilots and counsel review before it appears in outreach.
