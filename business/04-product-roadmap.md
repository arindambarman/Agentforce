# AdvisorBrief: roadmap from prototype to sellable v1

Sizing: **S** = days to ~1 week, **M** = 2-4 weeks, **L** = 1-3 months, for one or two engineers. Estimates are rough and exclude vendor/legal lead time, which is often the real critical path. Status is as read from the repo today.

## 1. Honest starting point

What works: an Agentforce agent in one Developer Edition org that, for a household, looks up holdings and goals (Apex invocable actions, `with sharing`, `WITH USER_MODE`), sends tickers and weights to a research service, and writes a four-part sourced brief that refuses trade advice. The research service (`market-research-agent/`) has strict input validation, source and advice filters, a timeout/partial-result path, shared-secret auth, and 35 passing tests.

What it is not:

- **Data is fictional.** `src/feed.ts` is a mock with five tickers; the Salesforce side may even read a static JSON file on GitHub Pages (`namedCredentials/Market_Research_Agent`, `advisor-market-brief/market-brief.json`). Nothing here proves we can get real, licensed, timely commentary.
- **Hosting is a laptop plus a Cloudflare quick tunnel** with a URL that changes on restart, redeployed by hand via `scripts/tunnel/deploy-named-credential.mjs`.
- **Single tenant, hard-coded.** Window 30 days, max 5 items, one endpoint, one secret, in Apex constants.
- **Config drift.** Apex calls `callout:Market_Research_Tunnel`, which is not in `force-app`; the committed credential is a different one.
- **Thin evidence of quality.** Four eval utterances, no scoring history, no regression gate.
- **No persistence.** Nothing about a generated brief is stored.
- **Custom objects are demo-shaped** (`Holding__c`, two Account fields). Real firms hold positions in Wealth Cloud/FSC, custodians and portfolio systems.

## 2. Gap analysis

| # | Workstream | Gap | Size | Depends on |
|---|---|---|---|---|
| 1 | **Real feed adapter** | Implement `FeedAdapter` against one licensed source (news/price/earnings, plus house-view notes). Handle rate limits, caching within licence terms, symbology (tickers, CUSIPs, share classes, funds with no news such as AGG), error taxonomy, and per-source attribution. Quality bar: coverage rate on real books, staleness limits. | L | Licence signed (compliance doc, gap 4) |
| 2 | **Real hosting** | Replace laptop + quick tunnel with managed container/serverless hosting, stable domain, TLS, health checks, autoscale, IaC, CI/CD, staging and prod. Replace Basic shared secret with per-tenant credentials (see 5). | M | none; do early |
| 3 | **Multi-tenant secrets and isolation** | Per-tenant secret/key issuance and rotation in a secret manager, Named/External Credential per subscriber org, tenant ID on every request and log line, per-tenant rate limits and feed entitlements, no cross-tenant caching. Remove plaintext secret handling from the deploy script. | M | 2 |
| 4 | **Tenant configuration** | Move constants (window, max items, endpoint) to Custom Metadata/Custom Settings; configurable position source (custom `Holding__c` vs Financial Services Cloud objects), field mapping, house-view sources, disclaimers, allowed topics, and advice-word lists per firm policy. | M | FSC data-model decision |
| 5 | **Audit log and AI-output records** | Persist per brief: request ID, advisor, household reference, sources returned, final text, prompt/model version, supervisor status; retention and export; capture auth failures and swallowed Apex errors. Basic structured service log shipped by this work (`src/audit.ts`) is the first step only. | M-L | tenant ID (3); compliance sign-off on schema |
| 6 | **Supervisory review** | Reviewer queue/sampling, flagging, and attestation for briefs and client-note drafts. | M | 5 |
| 7 | **Observability** | Metrics (latency, partial rate, coverage-gap rate, withheld count, feed errors), tracing keyed on `request_id`, dashboards, alerting, SLOs; log shipping with retention. | M | 2 |
| 8 | **Evals and release gate** | Grow the 4-case spec to a versioned suite (golden briefs, advice-bypass, injection, unknown household, no-coverage, partial feed, long portfolios); automated run in CI against a scratch org; track refusal, citation-match and hallucination rates; output-side validator (citations match returned sources; advice classifier). | M | scratch-org CI; deploy tooling |
| 9 | **Prompt-injection hardening** | Current regex sanitiser is first step. Add red-team corpus, sanitise remaining fields (`upcoming`, advisor free text), output validator, and isolate feed text from any action-capable turn. | M | 8 |
| 10 | **AppExchange packaging and security review** | Managed 2GP package for metadata (objects, Apex, agent assets, permission sets), namespace, install/upgrade tests, 75%+ coverage with real assertions, Code Analyzer/PMD clean, Checkmarx-style scan, security-review submission (including documentation of the external callout and data flows), listing, licensing (LMA). Replace the permission set's broad create/edit grants. Verify which agent metadata types are packageable at the time. | L | 1-4, 8; legal entity and partner programme enrolment |
| 11 | **Dependency and supply-chain hygiene** | Fix `npm audit` findings (MCP SDK, body-parser and others), pin versions, add Dependabot/SCA, SBOM, lockfile review. | S | none; do now |
| 12 | **Model-risk and compliance pack** | Model card, data-flow diagram, DDQ, DPA, sub-processor list, policies (see `03-compliance-and-trust.md`). | M | counsel; parallel track |
| 13 | **Onboarding and support** | Setup wizard/runbook, sandbox seed, admin guide, usage metering/billing, support process. | M | 4, 10 |
| 14 | **Pen test and SOC 2 plan** | External test; start evidence collection. | M (calendar time long) | 2, 3 |

## 3. Sequence

**Phase 0: this month, low regret (S-M)**
- Fix config drift: put the intended Named/External Credential in source, remove the dead one.
- Dependency updates (11); CI running `npm test` and Apex tests on a scratch org.
- Start licence conversations with 1-2 feed vendors; start counsel engagement (12).
- Done in this change: shared audit line, feed-text sanitiser with tests.

**Phase 1: make it real for one design partner (L total)**
1. Real hosting (2), then tenant secrets (3).
2. Real feed adapter (1) against one vendor.
3. Observability (7) and eval suite with CI gate (8) in parallel.
4. Injection hardening (9) alongside evals.
Exit: one friendly RIA runs briefs on its own sandbox book with real data, with measured coverage and refusal rates.

**Phase 2: regulated-ready (L)**
5. Audit log and AI-output records (5), supervisory review (6).
6. Tenant configuration (4) including the FSC mapping.
7. Compliance pack (12), pen test (14).
Exit: a compliance officer at the design partner signs off for production use.

**Phase 3: distribution (L)**
8. AppExchange packaging and security review (10), onboarding and billing (13).
Exit: listing live, second and third customers onboarded without engineering involvement.

## 4. Top risks to the plan

1. **Data licensing** may be slow, costly, or forbid the AI use we need. Whether real feeds give usable "why" commentary per ticker (versus raw headlines we must summarise, which creates sourcing and advice risk) is untested.
2. **Salesforce platform fit.** Agentforce metadata packaging, per-subscriber callouts, and what the security review accepts for an external service are things to verify early with a spike, not assume.
3. **Compliance posture** may demand features (retention, review) that dominate the schedule.
4. **Soft guardrails.** Advice refusal rests partly on prompts; a regulated buyer will want measured, gated evidence.
5. **Differentiation:** large platforms may ship similar briefs. The defensible parts are the guardrail evidence, the compliance pack, and the feed relationships.
