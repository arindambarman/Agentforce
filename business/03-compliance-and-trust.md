# AdvisorBrief: compliance and trust controls

> **Not legal or compliance advice.** This is an engineering inventory of what the prototype does and does not do, written to help a qualified securities/privacy lawyer and the firm's CCO scope their review. Regulatory references (SEC Rule 204-2 recordkeeping, FINRA 2210/3110/17a-4, Reg S-P, GDPR, state privacy laws, SEC/FINRA AI guidance) are pointers to check, not conclusions. Nothing here has been independently audited. Evidence column points at files in this repo as of today; "prototype" means a demo org and mock data.

## 1. What the product claims

AdvisorBrief gives an advisor a pre-meeting brief on a household: what moved, why, what it means for stated goals, and questions to ask. Claims we make to buyers, and therefore must be able to prove:

1. Every market statement has a source, link and timestamp.
2. The system never gives buy/sell/hold advice.
3. Client identity does not leave Salesforce; only tickers and weights do.
4. Only authorised callers can reach the research service.
5. Activity is logged without logging client data.

## 2. Controls matrix

| # | Guardrail | Risk addressed | Control as built | Evidence in repo | Strength | Known weakness |
|---|---|---|---|---|---|---|
| 1 | **Sourcing** | Unsupported or fabricated market claims reaching a client conversation (misleading statements, books-and-records exposure) | Service drops any statement without title, URL and timestamp. Apex re-checks (drops highlights with no sources, drops tickers not held). Agent instructions require citing title/URL/timestamp and forbid unsourced causes. | `market-research-agent/src/brief.ts` (`hasValidSources`, `isUsable`); `src/brief.test.ts` ("leaves out statements that have no source"); `force-app/main/default/classes/MarketBriefAction.cls` (`filterByTicker`); `genAiPlugins/Client_Market_Brief.genAiPlugin-meta.xml` (instruction_3, instruction_5); `specs/advisorMarketBrief-testSpec.yaml` | Medium | Enforced in code only up to the service boundary. The LLM can still paraphrase or misattribute after it receives the data; nothing verifies the final text against sources. Source URLs are never fetched or checked, and the only feed is a mock (`src/feed.ts`). |
| 2 | **No-advice** | Unlicensed/unsuitable recommendation; Reg BI / fiduciary exposure; misrepresentation | (a) Service regex withholds commentary containing buy/sell/hold/recommend (allows "sell-off"). (b) Agent instructions forbid advice and rebalancing language and require an up-front refusal. (c) Eval cases for "should they sell NVDA" and draft-note. | `src/brief.ts` (`ADVICE_LANGUAGE`); `src/brief.test.ts` ("withholds advice language"); `Client_Market_Brief.genAiPlugin-meta.xml` (instruction_4); `specs/advisorMarketBrief-testSpec.yaml`; `aiEvaluationDefinitions/Advisor_Market_Brief_Tests.aiEvaluationDefinition-meta.xml` | Low-Medium | Regex only covers four words and only the `why` field; misses "trim", "add to", "overweight", "take profits", "reduce exposure". The model's own output is not post-filtered. Prompt instructions are a soft control. Four eval cases is not a test suite; no adversarial or regression runs are evidenced. |
| 3 | **Prompt-injection from feed content** (new in this change) | Third-party news text instructing the model to give advice, hide sources, or leak client data | Feed text is normalised (NFKC), stripped of markup/control/zero-width characters, length-capped; text matching instruction-like patterns is withheld and surfaces as a coverage gap; URLs must be plain https; withheld count is audited. | `market-research-agent/src/sanitize.ts`; `src/sanitize.test.ts`; `src/brief.ts` (calls `sanitizeCommentary`) | Low-Medium | Pattern matching is a speed bump, not a defence: paraphrased or non-English injections will pass. Only commentary is sanitised (not `upcoming` event text, not future feed fields). The agent also receives client goals/risk profile from Salesforce, which are advisor-entered free text and not sanitised. Needs red-team evals and, ideally, structural separation (data in a typed block, no tools reachable from a turn that handles feed text). |
| 4 | **PII minimisation** | Disclosure of client identity/holdings to a third-party service or feed vendor; Reg S-P / privacy-law exposure | Apex builds payload from `Ticker__c` and `Weight__c` only (no household ID, name, balance). Service schema is `.strict()`, rejects any other field, `request_id` regex-limited, validation errors never echo values. | `MarketBriefAction.cls` (`buildAnonymousPositions`, `fetchBrief`); `src/schema.ts`; `src/server.ts` (`.strict()`, error handling); `src/server.test.ts` ("does not echo submitted values") | Medium-High | A set of tickers+weights can re-identify a client in a small book (concentrated portfolios). Not a hard anonymisation claim; say "minimised", not "anonymous". The LLM (Salesforce-hosted) still sees full client context; that data flow is governed by the Salesforce contract and org config, which are not in the repo. Holdings and goals text are returned to the advisor's session unredacted. |
| 5 | **Authentication / access** | Unauthorised use of research endpoint; advisor seeing households they should not | HTTP Basic with shared secret, constant-time compare, 401 before parsing, 32 KiB body cap, loopback bind. Apex runs `with sharing` and `WITH USER_MODE`; access granted via a permission set. | `src/server.ts` (`isAuthorized`, `MAX_BODY_BYTES`); `src/http.ts` (loopback, secret length check); `scripts/tunnel/deploy-named-credential.mjs`; `force-app/.../classes/*Action.cls`; `permissionsets/Wealth_Advisor_Access.permissionset-meta.xml` | Low-Medium | One static shared secret for all callers; no rotation, per-tenant identity or rate limiting. Basic auth over a quick tunnel. Permission set grants `Holding__c` create/edit and editable fields, broader than a read-only brief needs. Repo's committed `namedCredentials/Market_Research_Agent` is unauthenticated and points at a static GitHub Pages file, while Apex calls `callout:Market_Research_Tunnel`, which is not in source control. Config drift risk. |
| 6 | **Logging / audit** | Inability to reconstruct what was produced and from what; no detection of abuse | Service writes one JSON line per brief to stderr: timestamp, request ID, channel, counts, withheld count, partial flag, latency. Never positions or text. Apex generates the request ID (`AMB-SF-...`) so the two sides can be correlated. | `market-research-agent/src/audit.ts`, `src/audit.test.ts`; callers in `src/server.ts`, `src/index.ts`; `MarketBriefAction.cls` (`request_id`) | Low | stderr on a laptop is not an audit log: no retention, integrity, or access control. Does not record who (advisor user ID), which model output was shown, or the sources used. Auth failures are not logged. Apex swallows callout exceptions without recording them. |

## 3. Gaps that block regulated customers

Ordered roughly by how likely a buyer's compliance team is to raise them.

1. **Supervisory review and recordkeeping of AI outputs.** Briefs and any client note drafts are chat output; the repo stores none of it. RIAs and broker-dealers will ask whether AI-generated content used in client communications is retained, retrievable, searchable and reviewable (books-and-records and supervision rules; confirm exact obligations with counsel). Needed: persisted brief records (inputs hash, sources, final text, advisor, model/prompt version, timestamp), retention policy, export to the firm's archive, and a supervisor review queue. The draft-note scenario in the eval spec makes this concrete: a draft that is edited and sent becomes a communication.
2. **Model-risk documentation.** None exists. Buyers will expect: intended use and out-of-scope uses, model/provider and version, prompt and topic configuration under change control, test evidence (accuracy, refusal rate, hallucination rate), known limitations, monitoring plan, change log, and an owner. The prompt text lives in Salesforce metadata and has no versioned release or approval trail beyond git.
3. **Vendor due-diligence questionnaire (DDQ) answers.** We cannot truthfully answer most standard items today. See the table below.
4. **Market-data licence terms.** Only mock data exists. Real feeds typically restrict redistribution, display to non-licensed users, caching and, increasingly, use in AI/LLM processing. `market-research-agent/README.md` already notes licences must cover AI use and display to advisors. Needed before pilots: written confirmation per vendor of AI-use rights, derived-works/summary rights, retention limits, attribution requirements, and per-seat versus per-firm display terms. Without it, "sourced" statements could breach the licence they cite.
5. **Prompt-injection and adversarial testing.** Partial mitigation added (control 3), but there is no red-team suite, no output-side check, and no isolation between feed content and tool access. Treat as open.
6. **Output-side advice and sourcing checks.** Controls 1 and 2 act on inputs. A final-answer validator (citations present and matching returned sources; advice-language classifier) is absent.
7. **Data protection and residency.** No data-flow diagram, DPA, sub-processor list, retention schedule, or deletion process. Cross-border transfer of advisor/client context to the LLM provider, the hosting provider and the feed vendor needs a documented basis. Client-facing disclosures about AI use are a firm decision we should help with but cannot decide.
8. **Security assurance.** No pen test, SOC 2 / ISO 27001, SSO or MFA story for the research service, vulnerability management, or incident-response plan. `npm audit` on `market-research-agent` currently reports vulnerabilities (including high and critical items in transitive dependencies such as the MCP SDK and body-parser); the lockfile needs updating and a dependency policy added.
9. **Secrets handling.** The secret is a file on a laptop and is written in plaintext into a gitignored metadata folder by the deploy script (`scripts/tunnel/deploy-named-credential.mjs`). Acceptable for a demo, not for customers.
10. **Business continuity.** The service dies when the laptop sleeps or the tunnel URL changes. The agent degrades honestly (reports unavailable), which is good, but there is no SLA basis.
11. **Accessibility, retention of advisor chat, and Salesforce platform controls** (Einstein Trust Layer settings, Shield event monitoring, field audit history). These are org configuration, not in the repo; they need to be documented and verified per tenant rather than assumed.

## 4. Draft DDQ answers (honest, as of today)

| Typical question | Answer today | Target for v1 |
|---|---|---|
| Is client PII sent to third parties? | Tickers and weights only to our research service; the Salesforce-hosted LLM sees full context under the customer's Salesforce agreement. | Same, plus DPA and documented flows. |
| Is AI output retained? | No. | Yes, immutable, exportable. |
| Can supervisors review AI output? | No. | Review queue and sampling. |
| Do you train on customer data? | We do not train models. LLM provider terms must be confirmed in writing for each deployment. | Contractual confirmation. |
| Independent security assessment? | None. | AppExchange security review; pen test; SOC 2 plan. |
| Encryption in transit / at rest? | TLS via tunnel in transit; nothing persisted at rest. | TLS 1.2+, KMS-managed encryption for stored records. |
| Access control? | Salesforce sharing and permission set; single shared secret on service. | Per-tenant credentials, SSO, least-privilege permission sets. |
| Disaster recovery / SLA? | None. | Defined RTO/RPO and uptime target. |
| Model governance? | None documented. | Model card, prompt change control, eval gate in release. |
| Market-data licensing? | Mock data only. | Licensed feed with AI-use clause. |

## 5. Recommended next steps (compliance-led)

1. Engage securities counsel and a privacy lawyer to confirm which rules apply to each target segment (RIA, dual registrant, broker-dealer, bank trust).
2. Specify the audit-record schema and retention design (see roadmap items on audit log and persistence), then have the CCO sign off before pilots.
3. Write the model card and prompt change-control procedure; add an eval gate to releases.
4. Get written AI-use terms from the first feed vendor before any customer data or demos use real feed content.
5. Run an injection and advice-bypass red-team and keep it as a regression suite.
6. Fix dependency vulnerabilities, replace the shared secret and tunnel, then commission a pen test.
