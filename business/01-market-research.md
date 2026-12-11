# AdvisorBrief: Market Research and Verdict

Date: 2026-12-11. Scope: is "AdvisorBrief" (a compliance-safe, sourced-only meeting-prep and client-intelligence copilot for RIAs and small wealth firms, sold as a Salesforce-native AppExchange add-on) a good business?

## 0. Method and evidence limits (read first)

- Sources are URLs returned by web search, with the figures quoted from the search result summaries. The direct page-fetch tool could not reach investmentadviser.org or investmentnews.com (DNS blocked in this sandbox). I therefore did not open any primary page in full. Treat every figure as "seen in search results, not independently verified against the primary document".
- Anything labelled **ESTIMATE** is my own reasoning, not a sourced fact. Anything labelled **UNVERIFIED** came from a weak or secondary source (vendor blog, affiliate comparison site).
- Many pricing figures come from third-party comparison sites that may be affiliate-driven. Vendor pricing pages were not opened.
- Staleness: the CRM share data is 2023 to 2026 and the definitions differ by survey. The AppExchange revenue-share data is from 2017/2018 documents. These are flagged where used.

## 1. What the repo actually is (assets)

- `force-app/main/default/genAiPlugins/Client_Market_Brief.genAiPlugin-meta.xml`: one Agentforce topic. Actions: Find Household, Get Client Picture, Get Holdings, Get Market Brief. Output has four headings (What moved / Why / What it means for their goals / Suggested questions). Every market statement must carry source title, URL and timestamp. It bans buy/sell/hold, judgement words ("diversified", "likely", "on track") and leading questions ("review", "rebalance", "Should we"). It cannot send client messages.
- `market-research-agent/README.md`: an MCP/HTTP service that accepts tickers and weights only (rejects any other field), drops unsourced or advice-style statements, turns slow or failed feeds into coverage gaps, and logs request IDs only. Its feed is a `MockFeed` with illustrative fixtures. No licensed data is connected.
- `README.md`: the Salesforce side is a Developer Edition org. The market-brief action currently reads a static mock file on GitHub Pages. The README describes serving the agent from a laptop through a Cloudflare quick tunnel.
- `Renewal_Case__c` starter object (Status picklist, Request ID, Facility lookup to Account) is a lending-renewal skeleton, unrelated to wealth.
- Honest read: this is a well-designed guardrail and prompt layer plus a PII-minimising pattern. It is a demo, not a product. Real data feeds, hosting, multi-tenant packaging, security review, evaluation and audit logging do not exist yet.

## 2. Market size

### 2.1 Count, AUM, headcount

| Metric | Value | Source |
|---|---|---|
| SEC-registered investment advisers, end 2025 | 16,544 (+674, +4.2% vs 2024) | IAA/COMPLY Snapshot 2026, via https://www.investmentadviser.org/iaatoday/press-release/2026-investment-adviser-industry-snapshot-shows-continued-growth-in-demand-for-adviser-services/ and https://www.investmentnews.com/practice-management/ria-industry-hits-record-highs-across-the-board-in-2025-as-assets-surge-22/266865 |
| Their AUM, end 2025 | $176.8T (+22.3% from $144.6T); 73.7M clients | same sources; prior year in https://www.investmentnews.com/ria-news/industry-snapshot-more-advisors-more-clients-1446t-aum/260706 |
| Non-clerical employees at SEC RIAs | 1.1M (+7.5%). This is all non-clerical staff, not only advisors. | same IAA sources |
| Firms under $1B AUM / under $5B AUM | 67.4% / 87.3%; median AUM $446.9M | same IAA sources |
| Concentration | Firms over $1B are 22% of firms by count and 88% of capital (Dakota). $5B+ firms employ 38% of RIA advisors (Cerulli). | https://www.dakota.com/reports-blog/the-state-of-the-ria-market-2025-year-end-review and https://www.investmentnews.com/ria-news/enterprise-rias-need-more-than-scale-to-compete-cerulli-says/268814 |
| Median RIA assets vs clients | Assets +14.5%, clients about +2% (Paithos, 14,000+ ADV filings) | https://www.investmentnews.com/goria/practice-management/rias-grew-assets-sharply-in-2025-but-barely-added-clients/267635 |
| State-registered advisers (under $100M) | Not captured here. NASAA report exists at https://www.nasaa.org/wp-content/uploads/2025/09/IA-Section-2025-Report-FINAL.pdf but I did not extract the count. | |

Caveats:
- The $176.8T figure is regulatory AUM including institutional and hedge fund assets. It is not the addressable wealth-management pool. The "private wealth RIA" figure of $8.4T (Astraeus, April 2026) comes from the same search summary, with the source link not captured, so it is **UNVERIFIED**.
- I found no sourced count of US financial advisors (people). Do not use the 1.1M staff figure as an advisor count.

**ESTIMATE (serviceable firm count):** 67.4% of 16,544 SEC RIAs is about 11,150 firms under $1B. This is arithmetic on sourced numbers. The state-registered tail is not counted, so the real small-firm universe is larger.

### 2.2 Advisor tech spend

- Kitces 2025 technology study: "Technology That Independent Financial Advisors Actually Use (And Like)", Vol 1, 2025. https://www.advyzon.com/wp-content/uploads/2025/08/The-Kitces-Report-The-Technology-That-Independent-Financial-Advisors-Actually-Use-And-Like-Vol-1-2025-4.pdf
- Tech spend as a share of revenue: conflicting secondary figures. 4% to 6% (Snappy Kraken, https://snappykraken.com/blog/a-few-key-takeaways-kitces-report) and 2% to 5% (a Kitces article, https://www.kitces.com/blog/financial-advisor-technology-wellbeing-research-hiring-efficiency-automation/). **UNVERIFIED; I did not read the report.** I could not find a dollar total of advisor tech spend.
- Satisfaction fell in all but 3 of 23 comparable AdvisorTech categories between the 2023 and 2025 reports (ThinkAdvisor, https://www.thinkadvisor.com/amp/2025/09/08/advisors-tech-use-is-up-but-satisfaction-is-down-kitces/). That signals buyer fatigue and a bar of proven ROI.
- AI notetaker adoption in the 2025 study: top two advisor-specific tools (Jump and Zocks) 12.8% combined, top two generic tools (Zoom AI, Fathom) 7.6% combined (https://www.investmentnews.com/advisor-tech/is-50-the-new-120-price-compression-comes-to-ai-notetakers/264773). The same article is titled around price compression ("Is $50 the new $120?"). I could not read its body, so the price points inside it are not captured.

### 2.3 Salesforce FSC in wealth (the real constraint on this thesis)

- RIA CRM share, Comply 2023 survey: Redtail 43%, Wealthbox 18%, Salesforce 10% (https://www.comply.com/resource/2023-ria-tech-survey-top-customer-relationship-management-crm-systems-at-ria-firms/, as summarised in search results).
- 2026 T3 figure reported by a vendor comparison site: Redtail 42.53%, Wealthbox 17.48%, Salesforce FSC 5.30% (https://revisorgroup.com/top-ria-crm-software-for-financial-advisors/). **UNVERIFIED (vendor site).**
- 2025 T3 figure reported by RIABiz: Redtail 26.32%, Wealthbox 21.62%, Salesforce incl. overlays about 15.4% (https://riabiz.com/a/2025/7/31/john-rourke-just-sold-half-his-company-to-take-biggest-shot-of-his-life-combining-200-million-and-artificial-intelligence-to-exploit-salesforces-supposed-achilles-heel-with-rias-implementation).
- The definitions differ (FSC only versus with overlays such as Practifi, Concenter, Salentica), so these figures cannot be reconciled. Salesforce is strongest at larger firms. Salesforce FSC list price is per-user, for example Sales Core $325, Sales Advanced $500, Sales Max $700 per user per month (https://www.salesforce.com/financial-services/sales-service-pricing/). One secondary blog says "$150 and up" for wealth use, which conflicts and is **UNVERIFIED**.
- **ESTIMATE (reachable Salesforce-based RIAs):** applying a 5% to 15% Salesforce share to the roughly 11,150 sub-$1B SEC RIAs gives about 560 to 1,670 firms. The share may be lower for small firms (Salesforce skews large) but those firms may also skew to broker-dealer and bank wealth units that this count excludes. Treat this as a range of hundreds to low thousands, not tens of thousands.
- Implication: a Salesforce-native product caps the market at the minority of firms that already run Salesforce. The small independent RIA, the stated target, mostly runs Redtail or Wealthbox. Those firms are not reachable through AppExchange.

## 3. Competitors and alternatives

| Alternative | What it is | Price (source) | Threat to AdvisorBrief |
|---|---|---|---|
| Salesforce Agentforce for Financial Services (Financial Advisor Assistance, Meeting Concierge) | Pre-built advisor agent: client research, portfolio analysis, meeting prep and follow-up. A Salesforce page lists Meeting Concierge as generally available June 2026 (https://www.salesforce.com/agentforce/use-cases/financial-services/financial-advisor-assistance/, https://www.salesforce.com/blog/agentic-advisor-agentforce-financial-services/). RBC reportedly built a meeting-prep agent in about 6 weeks and reports about 60 minutes saved per meeting (https://www.salesforce.com/customer-stories/rbc-wealth-management/; vendor-reported). | Agentforce actions: 20 Flex Credits = $0.10 per action; $500 per 100k credits (https://www.salesforce.com/news/press-releases/2025/05/15/agentforce-flexible-pricing-news/; the current rate card was not verified) | Very high. It is the platform owner and sits in the same slot AdvisorBrief would occupy. |
| Jump | AI notetaker plus advisor workflows | About $100 per advisor per month annual, $120 monthly; add-ons $50 (https://scribbl.co/post/jump-ai-notetaker-alternative; third-party, UNVERIFIED) | High on meeting capture and follow-up. Not a sourced-brief product. |
| Zocks | AI notetaker, CRM write-back | Tiers $80 / $140 / $220 per user per month ($67 / $117 / $184 annual) (https://www.layer3labs.io/comparisons/zocks-vs-jump-ai; third-party, UNVERIFIED) | High. Integrates with Salesforce and others. |
| Zeplyn | AI notetaker/assistant (Envestnet-linked) | Not published (https://www.ampup.ai/wealth/compare/jump-ai-alternatives, third-party) | Medium |
| Finny | AI assistant | About $50 per seat per month plus usage (20 bps on assets of new clients it is credited with winning) (https://deliberatedirections.com/ai-tools-financial-advisors/; third-party, UNVERIFIED) | Medium |
| Microsoft 365 Copilot | Horizontal assistant | $21 per user per month Copilot Business (up to 300 users); about $30 enterprise (https://www.microsoft.com/en-us/microsoft-365/blog/2025/12/02/microsoft-365-copilot-business-the-future-of-work-for-small-businesses/). A partner article claims lower mid-2026 bundles, unconfirmed. | Medium. Generic, no suitability or sourcing guardrails by default. |
| Anthropic "Claude for Financial Advisors" | Connectors to Addepar, Schwab, Envestnet, Orion, Wealthbox, Wealth.com, Zocks and others (https://www.wealthsolutionsreport.com/wealthtech-roundup-anthropic-envestnet-orion-bento-and-more/) | Not captured | High long-term: a horizontal model plus connectors can reproduce a prompt-and-guardrail layer. |
| Orion (Denali AI; meeting-agenda generation, 2025) | Platform-native AI | https://www.thinkadvisor.com/amp/2025/02/04/ai-powered-meeting-prep-among-new-orion-platform-upgrades/ ; https://www.investmentnews.com/fintech/fintech-bytes-orion-unveils-umh-ai-updates-for-advisors/265475 | High where the firm uses Orion |
| Envestnet / Tamarac (AI meeting prep, Insights AI), Addepar (Addison AI, launched March 2026; meeting capture via Contio) | Platform-native AI | https://www.thewealthadvisor.com/article/envestnet-builds-its-ai-strategy-around-giving-advisors-their-day-back ; https://www.wealthmanagement.com/advisor-support-platforms/addepar-unveils-ai-agents-data-tools-at-addeconf26 | High at larger firms |
| Advisor360 "Meeting Prep" | Claims 60% cut in prep time (https://www.familywealthreport.com/article.php/Digital-Digest%3A-Advisor360-Launches-%E2%80%9CMeeting-Prep%E2%80%9D%3B-Envestnet%2C-Vanguard-Expand-Partnership?id=208188) | Not captured | Medium |
| Wealth.com, Holistiplan | Estate and tax-document AI. Different job (planning documents), adjacent not head-on. | Wealth.com: per-seat annual, no figures (https://www.wealth.com/pricing). Holistiplan: unpublished; third-party lists $1,599 to $1,999 per year per 75 households (https://theaicareerlab.com/blog/best-ai-tools-for-financial-advisors; UNVERIFIED) | Low |
| Morningstar / FactSet (data) | These are suppliers, not competitors. Morningstar says it is shifting toward AI-use monetisation and MCP connectors (https://www.sec.gov/Archives/edgar/data/1289419/000128941925000062/a2024morningstarannualre.htm and its 2026 investor Q&A at https://s25.q4cdn.com/634000362/files/doc_downloads/2026/11/EXTERNAL-2026-YTD-INVESTOR-QUESTIONS.pdf). No licence terms or prices found. | Unknown | Cost-of-goods risk, see section 5. |

Observations:
1. Price anchor: advisor-facing AI tools sit around $50 to $220 per advisor per month and there is documented price compression. A brief-only add-on cannot plausibly charge much above that ceiling. **ESTIMATE:** $30 to $80 per advisor per month.
2. The exact job AdvisorBrief does (CRM-grounded meeting prep) is already shipped, or being shipped, by Salesforce itself, plus every major platform. The differentiator left is "sourced-only, no-advice, auditable". That is real, but it is a feature that platforms can copy in a prompt.
3. Nobody I found markets a sourced-only brief with licensed market data attached. The market-commentary half (the "Why" with citations) is the thinnest-covered piece in these results. I did not search for it exhaustively, so this is a gap in my search, not proof of whitespace.

## 4. Regulation (as of 2026-12-11)

| Item | Status | Source |
|---|---|---|
| SEC predictive data analytics (PDA) rule | Proposed July 2023, withdrawn 2025-06-12 with 13 other proposals. SEC says any future action needs a new proposal. Existing conflict-of-interest duties still apply. | https://www.govinfo.gov/content/pkg/FR-2025-06-17/html/2025-11110.htm ; https://www.paulhastings.com/thought-leadership/sec-withdraws-14-pending-rule-proposals |
| FINRA Regulatory Notice 24-09 (2024-06-27) | Guidance only: existing rules, including Rule 2210 (communications content standards) and Rule 3110 (supervision), apply to generative AI whether built or bought. Applies to broker-dealer members, so it matters to RIAs affiliated with a BD or dually registered. | https://www.finra.org/rules-guidance/notices/24-09 ; https://news.bloombergtax.com/litigation/finra-reminds-financial-firms-how-ai-use-poses-significant-risks |
| SEC Marketing Rule (206(4)-1) and exam priorities | FY2026 priorities released November 2025. Commentary says examiners will check AI claims and substantiation. A December 2025 risk alert on the Marketing Rule focused on testimonials, endorsements and third-party ratings, not AI. | https://www.afslaw.com/perspectives/alerts/2026-sec-examination-priorities-investment-advisers ; https://whitecase.com/insight-alert/new-priorities-2026-what-investment-advisers-and-broker-dealers-can-expect |
| Reg S-P amendments | Incident response and service-provider oversight. Compliance date for smaller entities was June 3, 2026 (larger: Dec 3, 2025). A vendor handling client data will be a "service provider" to be diligenced. | https://www.dwt.com/blogs/privacy--security-law-blog/2026/05/reg-sp-smaller-entities-june-2026-deadline ; https://www.hklaw.com/en/insights/publications/2026/05/regulation-s-p-amendments-compliance-deadline-approaching |
| Recordkeeping (17a-4 BDs; 204-2 advisers) | Technology-neutral. Law-firm commentary says to assume AI outputs used in client communications fall under books-and-records. No source says so directly, so treat as **UNVERIFIED / ESTIMATE of how a regulator would read it**. | same SEC-priorities commentary as above |

Implications for the product:
- The design already fits the regulatory direction: sourcing and timestamps, human review, no advice, no outbound messaging, minimal data sent to the research service. This is a sales advantage with compliance officers.
- There is no AI-specific rule, and the PDA withdrawal removed what would have been the strongest regulatory tailwind for "compliant-by-design" products. The pitch is therefore "reduces exam risk", not "required by law".
- Obligations the product itself creates: Reg S-P vendor due diligence, a retention story for generated briefs (archiving each brief, its sources and prompts), and a supervisory review path. None of these exist in the repo today.
- I have not checked state-level AI rules or Colorado-style AI laws, so those are open items.

## 5. Economics sketch (all ESTIMATE)

- Price: $30 to $80 per advisor per month (see section 3). Anchored on Jump, Zocks and Finny and on compression reported by InvestmentNews.
- Illustrative: 300 firms x 8 users x $75 x 12 = $2.16M ARR. The count of 300 equals roughly 18% to 54% of the 560 to 1,670 Salesforce-based small RIAs estimated in 2.3, which is aggressive for a first product.
- Salesforce take: historical AppExchange partner revenue share is 15% (baseline since 2017), 20% for Premier and 25% for OEM models; security review $999 per attempt (https://www.salesforce.com/news/press-releases/2017/05/02/salesforce-launches-new-appexchange-partner-program-empowering-millions-of-developers-and-isvs-to-blaze-new-trails-in-the-389-billion-salesforce-economy/ ; https://www.salesforce.com/en-us/wp-content/uploads/sites/4/documents/partners/readiness/the_appexchange_starter_pack_for_isvs.pdf). **Stale (2017/2018); confirm current terms.**
- Per-action cost: Agentforce consumption at $0.10 per action means a brief with four actions costs about $0.40 to the customer's Salesforce bill on top of the licence (arithmetic on the sourced $0.10 figure; the real action count per brief is unmeasured). A customer paying for FSC at $325 or more per user plus this plus AdvisorBrief will compare against the bundled Salesforce agent.
- Market data cost: no feed licence price found. Redistribution/AI-use terms from Morningstar or FactSet are a gating, unknown cost. The README itself warns that licences "must cover AI use and display to advisors".
- Hosting: the demo path runs on a laptop and quick tunnel. A production, SOC 2-grade, multi-tenant service is a significant fixed cost (no sourced figure; ESTIMATE only that it is non-trivial).

## 6. Two alternatives from the same repo assets

### Alt A: Commercial-loan renewal / annual-review agent (`Renewal_Case__c` with Facility lookup)
- Buyer: community and regional banks. FDIC-insured institutions numbered 4,205 at Q3 2026 (https://bankingjournal.aba.com/?p=68980, article dated 2026-11-24; I did not find the community-bank count).
- Competitors are entrenched and well funded: nCino (claims 60% to 70% reduction in relationship-review effort, vendor-reported; https://www.ncino.com/blog/commercial-relationship-reviews-two-days-agentic-ai), Abrigo (agentic platform launched July 2026, Old National reported about 31% efficiency, vendor-reported; https://press.aboutamazon.com/aws/2026/7/abrigo-launches-agentic-ai-platform), Datagrid, Creatio's Renewal Agent (https://www.creatio.com/no-code/insights/creatio-renewal-agent-ai-driven-renewal-management-for-banks).
- Repo fit: weak. The object is a starter skeleton. The sourced-only, no-advice guardrails and market-research service carry little over. Credit workflow needs document extraction, spreading, and model-risk governance that we do not have. Bank vendor-management and model-risk reviews are long, which pushes sales cycles out (ESTIMATE, based on industry norm and not sourced).
- Verdict: larger ACVs per customer are plausible but incumbents are stronger and our reusable assets are smaller. Not recommended.

### Alt B: Generic horizontal "guardrailed agent" kit (sourced-only, no-advice pattern as a reusable layer)
- Idea: sell the pattern (citation-or-omit, forbidden-claim filters, PII-minimising MCP bridge) to any regulated vertical on Agentforce.
- Competitors: Salesforce's own Trust Layer and AgentExchange (13K+ partner solutions per a regional Salesforce page, https://www.salesforce.com/partners/; Salesforce launched AgentExchange in March 2025 with 200+ partners), plus consultancies. Horizontal tooling is a crowded, low-differentiation category and customers can write a prompt.
- Verdict: weakest. A pattern, not a product, with no wedge. Better used as the engineering foundation of A or of AdvisorBrief rather than a business.

### Comparison

| Criterion | AdvisorBrief (wealth) | Alt A lending renewals | Alt B horizontal kit |
|---|---|---|---|
| Fit to repo assets | High | Low | Medium |
| Buyer pain evidence | Medium (prep-time claims are vendor-reported) | Medium (vendor-reported) | Low |
| Platform-owner overlap | Very high (Agentforce for FS, Meeting Concierge) | Medium | Very high |
| Specialist incumbents | Many, cheap ($50 to $220 per seat) | nCino, Abrigo, well funded | Many |
| Addressable base via Salesforce | Hundreds to low thousands of firms (ESTIMATE) | Unknown | Large but undifferentiated |
| Time to a sellable product | Months (data licence, hosting, packaging) | Longer | Medium |

## 7. One-page verdict

**Is AdvisorBrief the best business of the three? Only conditionally, and probably not as a standalone AppExchange product.** It is the best fit to what we built, but the thesis has three structural problems.

1. The slot is occupied. Salesforce ships a financial-advisor agent and Meeting Concierge (GA listed June 2026), and the notetaker/platform vendors (Jump, Zocks, Orion, Envestnet, Addepar, Advisor360) ship prep features. A buyer on Salesforce will ask why it cannot get this from Salesforce.
2. The reachable market is narrower than the headline. 16,544 SEC RIAs and $176.8T AUM are real, but small independent RIAs mostly run Redtail or Wealthbox (Salesforce 5% to 15% depending on the survey and definition). My ESTIMATE of reachable Salesforce-based small RIAs is hundreds to low thousands.
3. The moat is a prompt plus a filter. The defensible parts are (a) a licensed, redistributable, auditable market-commentary feed and (b) a compliance evidence trail (archived briefs, sources, review). Neither exists yet, and (a) has an unknown cost.

What is good: the no-advice, sourced-or-omitted behaviour matches where regulators are focusing (FINRA 24-09, SEC AI-claims exam focus, Reg S-P vendor oversight). The PII-minimising design is a legitimate selling point. The idea works best as a compliance-grade feature set, not a general meeting-prep tool.

**Recommended path (ESTIMATE-based, to be validated):** do not build the full product yet. Run a 6 to 8 week validation: (i) interview 15 to 20 Salesforce-based RIA or small wealth-firm compliance officers and ops leads; (ii) get written quotes and AI-use/redistribution terms from at least two market-data vendors; (iii) test the brief against 100 real-world-style household scenarios for violations and unsupported statements; (iv) price-test $30 to $80 per advisor per month.

**Kill criteria (stop or pivot if any is true by the end of validation):**
1. Fewer than 5 of 15 to 20 target firms say they would pay at least $30 per advisor per month, with a named budget owner, after seeing Salesforce's own advisor agent and Meeting Concierge demo.
2. No market-data vendor will grant a redistribution/AI-display licence at a cost under roughly 30% of expected revenue per seat (ESTIMATE threshold; set it properly once quotes exist), or the only licence terms forbid LLM use.
3. In the scenario test, the guardrail layer cannot hold at or near zero advice/unsourced violations across at least 100 scenarios (a blocking criterion given the product promise), or needs human review on more than a small fraction of briefs.
4. Salesforce documents sourced-citation and forbidden-advice controls as native Agentforce functionality, or a named competitor (for example Jump, Zocks, Orion, Envestnet) ships licensed-source citations in briefs before we sign design partners.
5. Fewer than 3 design-partner firms sign a paid pilot within 4 months of starting outreach.
6. AppExchange economics or security-review requirements make the unit margin after revenue share, data licence and hosting fall below about 60% at $50 per seat (ESTIMATE threshold).

**If it passes:** go to market as a compliance-first add-on for Salesforce-based wealth teams (bank and trust wealth units and mid-size RIAs), with the archive/audit trail as the headline and data licence as a bundled cost. **If it fails on criterion 1 or 4,** reuse the guardrail and PII-minimising pattern as a consulting or partner-delivered accelerator rather than a product. Alt A and Alt B are not recommended.

## 8. Open items I could not verify

- Count of US financial advisors (people); state-registered adviser count.
- Dollar total of advisor tech spend; the actual Kitces tech-spend percentage.
- Current Agentforce rate card; current AppExchange revenue-share terms.
- Any licence terms or prices for Morningstar or FactSet.
- Vendor-list prices for Jump, Zocks, Finny and Holistiplan from the vendors' own pages.
- State-level AI rules.
