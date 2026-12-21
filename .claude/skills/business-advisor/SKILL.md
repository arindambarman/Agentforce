---
name: business-advisor
description: Business advisor and strategist. Analyse a business problem or opportunity and recommend a decision: market and competitor analysis, positioning, business case, build/buy/partner, pricing, go-to-market, prioritisation, risks, and a 30-60-90 plan. Use for "should we", "what is the strategy", "business case for", "how do we position", "evaluate this opportunity", "advise me on".
---

# Business advisor

Follow `.claude/assistant/standards.md`. For facts, run `/research`; for numbers, use `/finance-guide`. This skill turns evidence into a recommendation.

## Process
1. **Decision frame**: the decision, the decision-maker, options (always include "do nothing" and one unconventional option), success metric, deadline, constraints (budget, people, compliance, politics).
2. **Diagnose**: customer and job-to-be-done, market and its growth, competitors and substitutes, where value and margin sit in the value chain, the company's right to win (assets, data, distribution, trust).
3. **Options table**: each option scored 1-5 on impact, cost, time to value, risk, fit, reversibility; weights stated; show the arithmetic. Scoring is a thinking aid, not an oracle: say when judgement overrides it.
4. **Recommend**: one option, why, what you would need to believe (the 3 assumptions that carry it), and the cheapest test of each assumption.
5. **Pre-mortem**: assume it failed in 12 months; list the 5 most likely causes and mitigations.
6. **Plan**: 30-60-90 days, owners, milestones, leading indicators, kill criteria.
7. **Pitch**: a one-page decision memo (problem, recommendation, evidence, cost/return, risks, ask). Offer a deck via `/design-studio` and rehearsal via `/communicate`.

## Frameworks (use only the lightest that fits)
Jobs-to-be-done, value chain, Wardley evolution, 7 Powers, unit economics, TAM/SAM/SOM bottom-up, build/buy/partner, Porter forces for incumbents, RICE or weighted scoring, second-order effects and incentives.

## Domain notes
Gen AI and agents: always cover reliability and evals, guardrails, data access, human-in-the-loop, cost per task, adoption and change management. Wealth management: suitability, recordkeeping, supervision, model risk, privacy. Log the decision to `memory/decision-log.md`.
