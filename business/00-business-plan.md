# AdvisorBrief: Business Plan (v0.1 draft)

Status date: 2026-12-11. Author: working draft for the founder. Nothing here has been validated with customers.

**Labelling convention.** `VERIFIED` = observable in this repo today. `ESTIMATE` = my assumption or a number to be tested; none are market facts. `TO VERIFY` = a factual claim about the outside world (competitors, pricing, Salesforce programme rules) that must be checked before it is used externally. There are no customers, no revenue and no pipeline. Traction is one working prototype.

---

## 1. Executive summary

**What it is.** AdvisorBrief is a meeting-prep and client-intelligence copilot that lives inside Salesforce Financial Services Cloud (FSC) for RIAs and small wealth firms. An advisor types "Prep me for the Chen household" and gets a short, sourced brief: what moved in the household's holdings, why (only where a timestamped source says so), how that sits against the client's stated goals and risk profile, and suggested questions for the meeting. It is built as an Agentforce agent plus a separately hosted market-research service. Delivery plan: AppExchange managed package (agent, actions, permission sets) plus a hosted research service.

**Why it might win.** Advisors in small firms spend unpaid time assembling context before client meetings, and generic AI chat tools are risky for them: they hallucinate causes, drift into advice, and tempt staff to paste client data into consumer tools. AdvisorBrief's pitch is a narrow, defensible promise: every market statement is sourced and timestamped, the agent never gives buy/sell/hold advice, and client identity never leaves Salesforce.

**What exists (VERIFIED in repo).**
- An Agentforce agent (`Advisor_Market_Brief`) with one topic (`Client_Market_Brief`) and four actions: Find Household, Get Client Picture, Get Holdings, Get Market Brief. Topic instructions enforce a four-part brief, mandatory citation, no trade advice, and "no commentary available" instead of speculation.
- Apex invocable classes (`HouseholdLookupAction`, `ClientPictureAction`, `HoldingsAction`, `MarketBriefAction`) with test classes, using `with sharing` and `WITH USER_MODE`.
- `MarketBriefAction` sends only `{ticker, weight}` to the research service. A separate MCP/HTTP research agent (`market-research-agent/`) strictly rejects any other field, drops unsourced or advice-like statements, returns coverage gaps rather than guessing, and has tests.
- An AI evaluation definition with four test cases (the Chen brief, a "should they sell NVDA?" refusal, an unknown household, a client-note draft).
- Fictional seed data (Chen household) and a Wealth Advisor permission set.

**What does not exist.** Real data feeds (the feed is a mock with fixtures), a production-hosted service (currently a laptop plus a quick tunnel), multi-tenant isolation, managed-package packaging, security review, a real FSC data-model mapping (the prototype uses custom `Holding__c` on Account, not FSC financial-account objects), billing, any customer, any revenue. Also note an apparent naming mismatch to check: the Apex endpoint references the Named Credential `Market_Research_Tunnel`, while the repo's metadata file is `Market_Research_Agent` (TO VERIFY before any demo).

**The plan.** Spend 90 days finding 3 to 5 design partners (small RIAs already on Salesforce FSC), harden the prototype on real-but-licensed data, and start the AppExchange security review early because it is the long pole. Aim for 10 paying customers inside 12 months (ESTIMATE; stretch). The honest central risk is that Salesforce or a large wealth-tech vendor ships something close, and that the total number of small RIAs on Salesforce is small (TO VERIFY). Section 10 treats this directly.

**The ask / decision for the founder.** Whether to commit roughly 90 days to design-partner validation before any further engineering spend. Kill criteria are in Section 8.

---

## 2. Customer and ICP

### 2.1 Concrete ICP definition (ESTIMATE; to be tested in discovery)

A firm qualifies as ICP if it meets all "must" criteria:

| Criterion | Must / Should | Value |
|---|---|---|
| Firm type | Must | US SEC- or state-registered investment adviser (RIA), or hybrid RIA; independent, not wirehouse |
| Size | Must | 5 to 40 client-facing advisors, roughly $500M to $5B AUM (ESTIMATE band) |
| CRM | Must | Already on Salesforce, ideally Financial Services Cloud (firms on other CRMs are out of scope for v1) |
| Data | Should | Holdings reachable in Salesforce (FSC financial accounts/holdings, or synced from a custodian/portfolio tool) |
| Meeting cadence | Should | Formal client reviews at least semi-annually, ideally quarterly, for most households |
| Compliance posture | Should | A named CCO who reviews or archives AI tool use and communications |
| Buyer | Must | A decision maker reachable in 2 conversations: managing partner / COO / head of advisor technology |
| Pain | Must | Advisors or associates spend material time on pre-meeting prep, or leadership wants AI but has blocked consumer tools |

**Disqualifiers (ESTIMATE):** firms on non-Salesforce CRMs (for v1), broker-dealer wirehouse programmes with a locked-down enterprise AI stack, firms under 3 advisors (price cannot support implementation effort), firms whose holdings are not in Salesforce at all and who will not sync them.

**Honest sizing note.** The number of RIAs that run FSC is unknown to me. My expectation (ESTIMATE, low confidence) is that Salesforce is a minority CRM among small RIAs and that the addressable pool in the US is in the hundreds to low thousands of firms, not tens of thousands. Step one of the 90-day plan is to size this with real data (AppExchange partner lists, SEC Form ADV data filtered by technology mentions, LinkedIn Sales Navigator, SI partner client lists). If the pool is under about 500 firms, the plan must shift (see Risks R1 and the pivot options in Section 8).

### 2.2 Personas

**Persona A: Managing Partner / Founder-Advisor ("Dana", economic buyer).**
Runs a 12-advisor RIA. Cares about client retention, advisor capacity, and not being the subject of an SEC exam finding about AI. Wants: more meetings per advisor without quality loss, a story for clients about technology. Fears: AI says something that looks like advice, client data leaks, the tool becomes shelfware. Success metric: advisor hours recovered; confidence in compliance story.

**Persona B: Lead Advisor ("Marcus", daily user and champion).**
Carries 80 to 150 households. Preps for 6 to 12 meetings a week by opening the CRM, the portfolio system, and several news sites. Wants: a one-screen brief he trusts and can scan in two minutes, with sources he can click. Fears: embarrassment in front of a client due to a wrong fact; a tool that talks down to him or pushes product. Success metric: minutes per meeting prep; fewer "I didn't know that" moments.

**Persona C: Chief Compliance Officer / COO ("Priya", blocker or enabler).**
Owns the AI policy, books-and-records, and vendor due diligence. Wants: data minimisation, an audit trail, deterministic behaviour on advice boundaries, vendor security documentation. Fears: unsupervised communications, recordkeeping gaps, a vendor that cannot answer a due-diligence questionnaire. Success metric: she can approve it in one review cycle and evidence it to an examiner.

(Supporting stakeholder: the Salesforce admin / SI consultant who installs and maintains the org. Their experience of installation and permission-set setup is a make-or-break factor.)

---

## 3. Pain and jobs to be done

| Job (JTBD) | Current workaround | Pain (ESTIMATE until validated) |
|---|---|---|
| "When I have a client meeting tomorrow, help me walk in knowing what changed and why it matters to this family." | Manual CRM review, portfolio tool, news search, memory | 20 to 45 min per meeting of prep, inconsistent quality |
| "When markets move, help me know which of my households are touched, without me reading everything." | Mass emails from research providers, ad hoc screening | Information overload; reactive rather than proactive |
| "Let me use AI without creating a compliance problem." | Ban on AI or shadow use of consumer chatbots | Policy gap, leakage risk, no audit trail |
| "Prompt me with good questions, not answers." | Advisor experience | Junior advisors and associates prepare unevenly |
| "Keep my notes and the meeting record clean." | Manual notes into CRM | Follow-up (not in v1 scope) |

**Evidence status:** all the minute estimates above are ESTIMATES from general industry knowledge, not measured. Discovery interviews (see playbook) must produce measured prep time per meeting from at least 15 advisors before any ROI claim is made externally.

---

## 4. Product and moat

### 4.1 Product (what it does today, VERIFIED, versus what v1 needs)

| Capability | Prototype today | Needed for v1 sale |
|---|---|---|
| Natural-language household lookup, disambiguation | Yes (`Find_Household`) | Harden for FSC `Account` person/household record types |
| Client picture (goals, risk profile) | Yes, two custom Account fields | Map to FSC Financial Goals and the firm's IPS fields |
| Holdings and exposure | Custom `Holding__c` | Read FSC `FinancialAccount` / `FinancialHolding`; custodian-fed data |
| Sourced market brief | Mock feed with fixtures | Licensed news/data feed with AI-use rights; real source links and timestamps |
| Refuse advice, no speculation | Prompt instructions plus research-service filter, eval tests | Larger eval suite, red-team set, regression gate in CI |
| PII minimisation | Only ticker and weight leave Salesforce; strict schema rejection | Per-tenant auth, secrets rotation, DPA, logging policy |
| Audit trail | Request ID correlation; logs hold counts only | Customer-visible audit object (who asked, when, which sources) |
| Delivery | Source project deployed to a dev org | Managed package, admin setup wizard, hosted service |

### 4.2 Moat: an honest assessment

**What is real but modest (a "wedge", not a moat):**
1. **Guardrails as a product.** Two layers: prompt-level rules in the topic, and hard filtering in the service (drops unsourced and advice-like statements; surfaces coverage gaps). Plus an evaluation suite that encodes advisor-specific failure modes. This is defensible mostly as accumulated, tested compliance behaviour, and as the compliance conversation it enables.
2. **Sourcing discipline.** Every market claim carries title, URL, timestamp. Easy to describe, harder to do well at scale (needs licensed feeds, dedupe, freshness handling).
3. **PII minimisation by architecture.** The service never sees names, accounts, balances or household IDs. This is a genuine sales asset with CCOs and a simplifier for AppExchange security review.
4. **FSC-native placement.** Lives where advisors already work, respects Salesforce sharing and permission sets (`WITH USER_MODE`), no second login.

**What is easily copied (be candid):**
- The prompt instructions and the four-part brief format: copyable in an afternoon by anyone with an Agentforce org.
- Ticker-and-weight-only payloads: trivial to replicate once the idea is public.
- The "no advice" rule: any competent vendor will add it.
- A Salesforce first-party feature (e.g. Agentforce for financial services templates) could cover most of the surface area (TO VERIFY what Salesforce currently ships; a competitive scan is a Week 1 task).

**What could become a moat over time (all ESTIMATE, none present today):**
- Data licences with AI-use and display rights negotiated for small firms (hard, slow; large vendors have them).
- Accumulated eval corpora and compliance-reviewed brief templates that CCOs have already approved (switching cost through approval effort).
- Workflow lock-in: the brief becomes a record attached to meetings, with audit history.
- Distribution: AppExchange listing, SI partner relationships, a reputation among small RIAs.

**Conclusion.** Treat v1 as a fast-moving wedge with a compliance-led positioning, and expect to compete on trust, packaging and service rather than on technology. Do not tell investors or customers there is a technical moat.

---

## 5. Business model and pricing

> **Reconciliation note (read first).** The tier prices below ($150 / $250 per advisor per month) were drafted before the market research was finished. `01-market-research.md` found comparable meeting-prep tools at roughly $50 to $220 per advisor per month (Jump about $100, Zocks $80 to $220, mostly third-party and UNVERIFIED) and estimated $30 to $80 for this product. Treat the plan's prices as an upper test point, not a decision. First validate at $60 to $150 in discovery, and let `financial-model.xlsx` carry the working assumption.


All prices are ESTIMATE hypotheses for testing with design partners, not market-validated.

### 5.1 Tiers (per firm, annual contract, billed through AppExchange or direct; licence model to be decided with Salesforce ISV rules TO VERIFY)

| | **Essentials** | **Professional** | **Enterprise** |
|---|---|---|---|
| Target | 3 to 10 advisors | 10 to 40 advisors | 40+ advisors or multi-office |
| Pricing (ESTIMATE) | $150 / advisor / month, minimum $6,000 / year | $250 / advisor / month, minimum $30,000 / year | Custom, from $120,000 / year |
| Meeting briefs | Included up to a fair-use cap | Higher cap | Negotiated |
| Features | Core meeting brief, sourced market commentary, advice-refusal guardrails, standard permission sets | Adds: proactive "what moved" digests for flagged households, audit log object and reporting, firm house-view notes as a source, custom brief templates | Adds: SSO/network options, dedicated hosted instance, custom data-feed integration, DPA/security review support, named success manager |
| Data feed | Standard licensed feed | Standard + house-view ingestion | Bring-your-own feed supported |
| Support | Email, business hours | Priority + onboarding call | SLA, quarterly compliance review |

### 5.2 Implementation (one-time, ESTIMATE)
- Essentials: self-serve install plus a 2-hour guided setup, $2,500.
- Professional: $7,500 to $15,000 (mapping FSC objects/holdings, permission sets, brief template tuning, compliance review session, advisor training).
- Enterprise: scoped, $25,000+.
- Design-partner pilots: reduced or waived fee in exchange for reference rights and feedback (see Section 7).

### 5.3 Pricing rationale and tests
- Anchor to advisor time value, not to AI costs. If an advisor's fully-loaded time is worth ~$100 to $200/hour (ESTIMATE) and prep drops by even 15 minutes on 8 meetings a week, the value is about $200 to $400 per advisor per week (illustrative arithmetic; see playbook ROI worksheet), which leaves headroom above a $150 to $250 monthly price. The real number must come from discovery.
- Test per-advisor versus per-firm flat pricing in discovery; small firms often prefer predictable flat fees.
- Do not price per brief at launch (creates usage anxiety).

---

## 6. Unit economics logic

I give the structure, not claimed results. Every input is an ESTIMATE to be replaced with measured values from the design-partner period.

**Revenue per customer (ACV).** Advisors x price x 12. Example structure: 12 advisors x $250 x 12 = $36,000 (Professional). Illustrative only.

**Variable cost per customer per year:**
1. *LLM / Agentforce consumption.* Agentforce is billed by Salesforce to the customer's org (TO VERIFY current pricing model: per-conversation, flex credits or per-user). This is likely a cost the customer bears, not us, but it affects the customer's perceived total price. Must be clarified with Salesforce partner docs and explicitly stated in quotes.
2. *Hosted research service compute.* Small (stateless, ticker-and-weight requests). Expected low hundreds of dollars per month at pilot scale (ESTIMATE).
3. *Market data licences.* The largest and least certain cost. Redistribution/AI-use licences from data and news providers may be priced per user, per firm, or as a platform minimum that dominates early economics (TO VERIFY with at least three providers). Gross margin at small scale may be poor until volume covers the fixed licence minimum.
4. *Support and customer success.* Early on, founder time.
5. *Salesforce AppExchange fees.* Revenue share and security-review costs (TO VERIFY current fee schedule and whether a review fee applies).

**Gross margin logic.** Software-like margins (ESTIMATE 70 to 80%) are plausible only after the data-licence minimum is amortised over enough customers. Break-even number of customers for the licence minimum should be computed per provider quote.

**CAC and payback logic.**
- Sales motion: founder-led, partner-assisted. CAC at start is mostly founder time plus content and travel; track by logging hours.
- Target for steady state (ESTIMATE): CAC payback under 12 months; ACV above $20,000; gross logo churn under 10% a year (RIAs tend to be sticky once embedded, but an unproven assumption for an add-on).
- Implementation fees should cover the delivery cost directly; do not subsidise beyond design partners.

**Sensitivity to watch:** (a) data-licence floor, (b) the fraction of firms that need custodian-data integration work, (c) support load per advisor, (d) discounting under SI-led deals.

**The decision metric.** After the design-partner phase, compute contribution margin per customer at 10 customers using real quotes. If it is negative at 10 customers with no plausible path to positive at 30, change the model (e.g. bring-your-own-feed, pass-through licence, or a higher-priced tier).

---

## 7. Go-to-market: first 10 customers

### 7.1 Principle
Sell trust and time saved, to a small number of well-fitting firms, through founder-led conversations and Salesforce-ecosystem partners. No paid advertising until the message is proven.

### 7.2 Sequence to 10

| Stage | Target count | How |
|---|---|---|
| Design partners | 3 to 5 (ESTIMATE) | Warm network, Salesforce SIs for wealth, LinkedIn outreach (scripts in `02-gtm-playbook.md`) |
| Paid pilots | 3 | Convert design partners to 90-day paid pilots |
| First annual contracts | 3 to 5 | Convert pilots; reference calls |
| Customers 6 to 10 | 5 | Referrals, SI co-sell, AppExchange listing, content |

### 7.3 Design-partner programme
- **Selection:** meet the ICP "must" criteria; a champion advisor plus a CCO/COO who will give feedback; permission to use anonymised learnings.
- **Give:** free or heavily discounted use for 90 days, direct access to the founder, influence over roadmap, locked-in preferred pricing (e.g. 30 to 40% off year 1; ESTIMATE).
- **Get:** weekly 30-minute feedback call, usage data (counts, not client content), a testimonial or reference if they are satisfied, a named reviewer in compliance.
- **Hard constraint:** pilots run in the partner's sandbox first, then production with a limited user group. Never use real client data in the founder's own environments (CLAUDE.md rule: dev org only, fictional data).

### 7.4 Pilot terms (outline; the full outline with "have counsel review" flags is in the playbook)
- 90 days, 3 to 8 advisors, one office.
- Fixed scope: the meeting-brief agent; no trade recommendations, no client communications sending.
- Success metrics defined up front (below).
- Conversion offer expires at day 75 (decision date set at kickoff).

### 7.5 Pilot success metrics (to be fixed at kickoff, ESTIMATE thresholds)
| Metric | How measured | Threshold |
|---|---|---|
| Prep time per meeting | Advisor self-report before/after, sampled, plus time-boxed observation of 5 meetings | At least 30% reduction (ESTIMATE) |
| Weekly active advisors | Usage count / pilot advisors | At least 60% by week 6 |
| Briefs rated "usable without correction" | In-product thumbs or sampling by CCO | At least 80% |
| Compliance incidents | Advice leakage, unsourced claim, data exposure found in review | Zero; any incident triggers root cause |
| Source accuracy | CCO or advisor spot-check of 25 briefs | At least 95% of cited claims support the statement |
| Net buyer intent | Champion + economic buyer ask at day 60 | Verbal commit to paid at target price |

### 7.6 AppExchange security review path (TO VERIFY every step against current Salesforce partner documentation)
1. Join the Salesforce Partner Program and create an ISV account via the Partner Community; confirm current requirements and fees.
2. Create a namespace; build the managed (first-generation or second-generation) package; keep all Apex within package limits; run code scanning (Salesforce Code Analyzer) and fix findings before submission.
3. Prepare the security-review package: architecture diagram, data-flow diagram showing that only ticker and weight leave the org, external endpoint inventory, authentication description for the hosted service, pen-test results for the hosted service, and answers to the review questionnaire. The hosted service (callouts from the package to an external endpoint) typically triggers additional scrutiny; plan for it.
4. Replace the quick tunnel and shared Basic-auth secret with a production hosted service: TLS, per-tenant credentials via Named Credential / External Credential, rate limiting, logging policy, secrets management. The tunnel approach in the prototype is not acceptable for review.
5. Submit via the Partner Console; expect iterations. Budget several weeks to months and at least one failed round (ESTIMATE).
6. Until approved, deliver to design partners as an unmanaged / unlisted package or direct deployment under a pilot agreement, and say so openly.
7. After approval: list privately first, then publicly; plan for re-review on major changes.

### 7.7 Channel via Salesforce SIs and ISVs
- **SIs with wealth/FSC practices (small boutique and mid-size):** offer them a referral fee or resale margin (ESTIMATE 15 to 20%, TO VERIFY norms) and a demo-ready sandbox. They implement FSC for RIAs, so they know who is on the platform; this is also the best source for sizing the ICP.
- **Complementary ISVs (portfolio analytics, custodian connectors, e-signature, compliance archiving):** integration partnerships: data in, archive out. A compliance-archiving partner is high-value because the CCO's first question is "where is this recorded?"
- **Salesforce itself:** register as an ISV to access the partner team; do not assume Salesforce will co-sell. Treat Salesforce as both channel and competitor.
- **Rule:** prioritise 2 to 3 SI relationships deeply rather than 20 shallowly.

### 7.8 Content (compliance-led, low cost)
1. "How we keep AI from giving advice: the guardrail design" (published architecture, anonymised eval results).
2. "What data leaves Salesforce when an advisor asks for a brief" (diagram of ticker-and-weight-only payload).
3. A CCO checklist for evaluating AI meeting-prep tools (a useful asset irrespective of vendor; builds trust).
4. Short demo video of the Chen sample (fictional) with the refusal behaviour shown.
5. Webinars with an SI partner and, if possible, a compliance consultant.
Hold all claims about regulatory expectations to what counsel confirms (TO VERIFY; this is not legal advice).

---

## 8. 90-day plan (weekly milestones)

Assumes start 2026-12-14 and a team of the founder plus part-time help (ESTIMATE). Dates shift as needed.

**Phase 1 (Weeks 1 to 4): Validate and de-risk**

| Week | Milestones |
|---|---|
| 1 | Competitive scan (Salesforce first-party agents, wealth-tech copilots; record findings with sources). Pool-sizing method defined. Fix repo issues found (Named Credential name mismatch; confirm demo runs end to end). Build target list of 100 firms and 15 SIs. |
| 2 | Send outreach wave 1 (50 firms, 10 SIs). Book first 5 discovery calls. Request data-feed quotes from at least 3 providers (AI-use licence terms). Engage counsel for pilot agreement template. |
| 3 | 8 to 10 discovery calls held; synthesise pain and measured prep times. Demo script rehearsed using the Chen sample. Draft security architecture doc and data-flow diagram. |
| 4 | **Checkpoint 1.** Decision: ICP confirmed or revised. Pool size estimated. At least 2 firms verbally willing to be design partners? If fewer than 1 and pool under about 500, trigger pivot discussion. Pricing hypotheses tested in calls. |

**Phase 2 (Weeks 5 to 8): Build the pilot-grade product**

| Week | Milestones |
|---|---|
| 5 | Sign first design-partner agreement (counsel-reviewed). Map FSC data model (FinancialAccount/holdings) on a dev org with fictional data. Stand up production-style hosting (not a tunnel) with TLS and per-tenant credentials. |
| 6 | Integrate first licensed (or evaluation-licence) feed; sources carry title, URL, timestamp. Expand eval suite to 30+ cases including red-team (advice-seeking, prompt injection, PII-in-prompt). |
| 7 | Second design partner signed. Audit-log object v1. Admin setup guide and permission-set setup tested by someone other than the author. Static and dynamic security scan run on Apex and service. |
| 8 | **Checkpoint 2.** Pilot-ready build installed in partner sandbox 1. Compliance-review session with the partner's CCO. Internal go/no-go on production exposure. |

**Phase 3 (Weeks 9 to 13): Pilot and package**

| Week | Milestones |
|---|---|
| 9 | Pilot 1 live in sandbox/limited production; weekly feedback call cadence starts. Pilot 2 installation. Begin AppExchange partner enrolment. |
| 10 | Metrics baseline captured at pilot 1 (prep time, usage). Fix top 5 feedback items. SI partner demo given to 2 SIs. |
| 11 | Third design partner (if available) kicked off. First content piece (guardrail design) published. Packaging as managed package begins in a dev/packaging org with namespace. |
| 12 | Mid-pilot reviews. Spot-check 25 briefs per pilot for source accuracy. Draft AppExchange security-review submission pack. |
| 13 | **Checkpoint 3.** Convert conversation with pilot 1 and 2 on paid terms; decide on submission timing; update the 12-month plan with real numbers. Written lessons learned. |

**Kill / pivot criteria at day 90 (ESTIMATE; agree in advance):**
- No firm will pay anything at the target price after a working pilot, or
- Data-licence quotes make gross margin structurally negative at 30 customers, or
- Pool is too small and no adjacent segment (e.g. non-Salesforce CRMs) is reachable.
Pivot options: widen to non-Salesforce CRMs via a web app; sell the guardrail/evaluation layer as a compliance toolkit to wealth-tech vendors; sell as services-led implementations for SIs.

---

## 9. 12-month roadmap (ESTIMATE)

| Quarter | Product | Commercial / Ops |
|---|---|---|
| Q1 (months 1 to 3) | Pilot-grade build; FSC mapping; licensed feed; audit log; eval suite; production hosting | 2 to 3 design partners; first pilot results; counsel-reviewed templates |
| Q2 (months 4 to 6) | Managed package; security-review submission and iterations; admin setup wizard; proactive "what moved" digest (opt-in) | First paid conversions; SI partnership 1 and 2; private AppExchange listing if approved |
| Q3 (months 7 to 9) | House-view notes as a source; custom brief templates; meeting-note capture into the audit object (draft only, advisor approves); multi-tenant hardening | 5 to 7 customers (stretch); public listing; content engine running; first hire (see Section 10) |
| Q4 (months 10 to 12) | Compliance archiving integration; custodian/portfolio ISV integrations; analytics on usage and brief quality; SOC 2 readiness assessment (TO VERIFY need) | Target 10 customers (stretch, not forecast); pricing revision from real data; decide on fundraising or profitability path |

**Deliberately out of scope for 12 months:** trade ideas, product recommendations, automated client communications, any use of client-identifying data in the hosted service, non-US regulatory regimes.

---

## 10. Organisation and hiring plan (ESTIMATE)

| When | Role | Why | Notes |
|---|---|---|---|
| Now | Founder (product, engineering, sales) | Everything | Sustainable only for about 6 months |
| Month 1 | Fractional securities/compliance counsel; fractional wealth-industry advisor (a former CCO or COO) | Pilot agreements, advice-boundary review, credibility | Part-time, retainer |
| Month 2 to 3 | Contract Salesforce/Apex engineer (packaging, security review) | AppExchange review is specialised work | Contract |
| Month 4 to 6 | Solutions engineer / implementation consultant (full-time or via SI) | Installs, training, support | Prefer a former FSC consultant |
| Month 7 to 9 | Customer success + sales hybrid; second engineer | Scale past founder-led selling | Only if 3+ paid customers |
| Month 10+ | Head of Partnerships (SI/ISV) | Channel scale | Only if the channel proves out |

Funding stance: bootstrap or small pre-seed (ESTIMATE; the founder decides). Runway planning should assume the first revenue arrives in month 5 to 7, not sooner.

---

## 11. Top-10 risks and mitigations

| # | Risk | Likelihood / Impact (ESTIMATE) | Mitigation |
|---|---|---|---|
| R1 | **Market too small:** few small RIAs run FSC | High / High | Size the pool in Week 1 to 2 with real data; define pivot to non-Salesforce CRMs; use SIs to find FSC RIA installs |
| R2 | **Platform risk:** Salesforce ships equivalent first-party agents or restricts ISV agent patterns | Medium / High | Compete on compliance packaging, sourcing and data licences; keep the research service portable; monitor Salesforce roadmap; avoid dependence on unreleased features |
| R3 | **Data-licence economics or rights:** providers refuse AI-use/display rights or demand large minimums | High / High | Quotes in Week 2; design for bring-your-own-feed; offer curated free/public sources (filings, press releases) as a floor; pass-through licence in pricing |
| R4 | **AppExchange security review delays or failure** (hosted callout) | Medium / High | Start early; architecture designed around minimisation; pen test; deliver pilots outside the listing; budget months |
| R5 | **Compliance incident:** brief reads as advice, wrong fact, or unsourced claim | Medium / Very high | Two-layer guardrails; large eval and red-team suite as release gate; CCO review in pilots; coverage gaps instead of guesses; incident-response procedure; counsel review of marketing claims |
| R6 | **LLM behaviour drift** (model or Agentforce platform updates change outputs) | Medium / High | Regression eval run on every release and scheduled weekly; pin where possible; monitor |
| R7 | **Long sales cycles and CCO vetoes** | High / Medium | Lead with CCO artefacts (data-flow, checklist); pilot in sandbox; sell to the managing partner with a CCO-ready pack |
| R8 | **Weak differentiation** (copied quickly) | High / Medium | Speed, trust, partner distribution; accumulate approved templates and eval corpus; do not claim technical moat |
| R9 | **Founder bandwidth and single point of failure** | High / Medium | Contract help in Month 2 to 3; scope discipline; no custom work outside design partners |
| R10 | **Data protection and regulatory ambiguity** (SEC, state privacy, vendor oversight, recordkeeping for AI-generated content) | Medium / High | Counsel review; DPA and vendor due-diligence pack; audit-log object; do not store client content in the hosted service; state clearly that advisors remain responsible for outputs |

Additional watch items: Salesforce licensing complexity for Agentforce (customers may not already own the required licences, which raises the effective price: TO VERIFY and ask in discovery), and the prototype's current laptop-and-tunnel hosting (not production-grade).

---

## 12. KPIs

**Validation (days 0 to 90):** discovery calls held (target 15 to 20); ICP-qualified firms per 100 contacted; design partners signed (target 2 to 3); measured baseline prep minutes per meeting; data-feed quotes obtained (3); pool-size estimate produced.

**Product quality:** percent of briefs with all market claims sourced (target 100%, enforced); advice-leakage rate on eval suite (target 0 failures; any failure blocks release); cited-claim accuracy by spot-check (target 95% or better); coverage-gap rate (how often we say "no commentary available"; track to guide feed purchases); brief latency (p95 under about 20 seconds, ESTIMATE); service availability.

**Adoption:** weekly active advisors / licensed advisors; briefs per advisor per week; share of meetings preceded by a brief; thumbs-up rate.

**Commercial:** pipeline by stage; pilot to paid conversion (target 50% or better, ESTIMATE); ACV; time to first brief after install (target under 1 day for Essentials); implementation hours per customer; gross margin after licence costs; net revenue retention; CAC and payback (founder hours tracked).

**Channel:** SI partners active (target 2 in 6 months); partner-sourced pipeline share.

**Compliance/security:** security-review stage reached; open findings; incidents (target zero); DDQ turnaround time.

---

## 13. Open questions and things I could not verify

1. Real number of US RIAs on Salesforce FSC, and their size distribution.
2. Current Salesforce Agentforce licensing and pricing for end customers, and ISV rules for packaging agents (agent metadata such as `genAiPlannerBundles` in managed packages may have restrictions).
3. What Salesforce and other vendors already offer for wealth meeting prep (competitive scan).
4. AppExchange review fees, timing, and the treatment of external callouts.
5. Data providers' terms for AI use and advisor display.
6. Regulatory treatment of AI-generated meeting prep and recordkeeping (counsel).
7. Whether the prototype's custom `Holding__c` model can be replaced by FSC financial-account objects without major rework.
8. Named Credential mismatch (`Market_Research_Tunnel` in Apex vs `Market_Research_Agent` in metadata) in the repo.
