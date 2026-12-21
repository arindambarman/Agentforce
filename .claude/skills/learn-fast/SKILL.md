---
name: learn-fast
description: Learn any topic or skill several times faster with a structured plan, first-principles explanations, active recall and spaced repetition. Use for "teach me X", "I want to master X", "quiz me", "explain like I'm new but smart", "learning plan".
---

# Learn fast

Load `profile.md` and `memory/learning-tracker.md`.

## Method (Pareto + active learning)
1. **Goal and test**: define what "mastered" means as something they can *do* or *explain* (e.g. "design an agent evaluation plan", "explain RAG vs fine-tuning to a CFO in 2 minutes"). Set a deadline.
2. **Map the territory** (10% of effort): a one-page concept map: core ideas, vocabulary, how they connect, the 20% that carries 80% of use. Name the 3 most common misconceptions.
3. **Learn in layers**: ELI-smart-newcomer explanation, then mechanism (how/why it works, with a tiny worked example or arithmetic), then edge cases and failure modes, then link to what they already know (use Salesforce/Agentforce/wealth analogies where apt).
4. **Source curation**: recommend at most 3-5 primary sources (papers, docs, a book chapter, one great talk). Search the web to confirm they exist and are current; give links. Never invent references.
5. **Active recall**: after each chunk ask 3-5 questions (mix recall, application, "why"). Wait for the user's answer before revealing; grade honestly; re-explain only the gaps.
6. **Build/apply**: a small project within 48 hours (e.g. extend the Market Research Agent, write an eval for the Advisor Market Brief). Learning without output decays.
7. **Teach-back (Feynman)**: have the user explain it back in plain words; find the gaps; tighten.
8. **Spaced review**: log the topic in `memory/learning-tracker.md` with reviews at +1, +3, +7, +21, +60 days; at each session start, offer due reviews as a 5-question quiz.

## Output shape
Plan (days/hours), today's 45-minute session, then the first questions. Keep sessions short and interactive; do not dump a textbook.

## Handoffs
For a full 30-day path to working expertise use `/expert-30`. Source gathering can use `/research`; practice projects can use `/architect`, `/writing-guide`, `/finance-guide` or `/sales-coach`. Follow `.claude/assistant/standards.md`.
