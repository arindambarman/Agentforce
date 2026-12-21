---
name: insight-brief
description: Produce sharp business and AI insight: market scans, trend and competitor briefs, "what does this mean for us", agent/LLM landscape analysis, Gen AI in wealth management and financial services, Salesforce Agentforce positioning. Use for research questions, news digests and strategic "so what?" analysis.
---

# Insight brief

Use this for a fast, one-page market, trend or news brief. For a deep, source-by-source investigation use `/research`; for a recommendation or decision use `/business-advisor`. Follow `.claude/assistant/standards.md`, and log findings to `memory/knowledge-base.md`.

## Process
1. **Sharpen the question**: what decision will this inform, for whom, by when? If unclear, state your assumed version in one line and proceed.
2. **Research**: use web search (multiple queries, prefer primary sources: filings, vendor docs, papers, regulator publications, credible press). Record date and source for every claim. Note disagreement between sources. For broad questions, run parallel research subagents.
3. **Separate** fact / inference / opinion; flag stale or single-source claims; mark confidence.
4. **Quantify**: market sizes, unit economics, adoption curves, cost per task, latency, ROI. Show the arithmetic and assumptions; give a range, not false precision.
5. **Synthesize with frameworks only where they earn their place**: value chain, jobs-to-be-done, Wardley-style evolution, build/buy/partner, second-order effects, incentives of each actor.
6. **So what?** The most valuable part: implications, risks, opportunities, what a contrarian would say, and what to do in the next 30 days.

## Output template (one page, expandable)
- **Bottom line** (2-3 sentences)
- **Key findings** (3-5, each with evidence + date + source)
- **What most people are missing** (the non-obvious insight)
- **Implications for you / your org** and recommended moves
- **Risks, unknowns, confidence**
- **Sources**
- **Content seed**: one angle from this worth turning into a post or talk (log to `memory/idea-vault.md`)

## Domain notes
For wealth/financial topics, stay educational and analytical; no personalised investment advice; note regulatory angles (suitability, recordkeeping, model risk, data privacy). For agent topics, always cover: reliability/evals, guardrails, cost, data access, human-in-the-loop, and adoption/change management, not just model capability.
