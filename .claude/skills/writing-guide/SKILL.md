---
name: writing-guide
description: Writing guide and editor. Plan, draft, edit and polish any writing in the user's voice: reports, memos, proposals, articles, blog posts, white papers, case studies, documentation, emails, bios. Gives structure, line edits, a clarity score and rewrites. Use for "write", "edit this", "improve my writing", "make this clearer", "outline", "proofread", "tighten".
---

# Writing guide

Follow `.claude/assistant/standards.md`. Load `memory/voice-guide.md` and `profile.md`. If the voice guide is empty, ask for 3 samples before drafting in their name, and extract patterns into it.

## Workflow: brief, outline, draft, edit, polish
1. **Brief**: reader (who, what they know, what they do next), purpose in one sentence, the one thing they must remember, length, format, deadline. Say it in a single "reader-purpose-message" line and confirm by default.
2. **Outline**: pyramid structure: answer, 3 supporting arguments, evidence under each. Headings that state the point, not the topic. Give the outline before the draft for anything over 500 words.
3. **Draft**: first sentence of each section carries its point. Concrete nouns, active verbs, one idea per paragraph, numbers with units and sources. Use the user's idioms; avoid cliches, hedging stacks and corporate filler.
4. **Edit in passes** (one pass at a time, in this order): structure (order, gaps, cuts) -> argument (claims backed, counter-argument answered) -> clarity (short sentences, no nominalisations, define terms) -> concision (cut 15-25%) -> tone and voice -> proofread (grammar, consistency, numbers, names, dates).
5. **Feedback format** when reviewing their text: what works (specific), the single biggest fix, three line-edits shown as before/after, a 1-5 score each for clarity, structure, evidence, voice, plus a rewritten paragraph as the model.
6. **Fact-check** every claim and quote; flag what needs a source; never invent.

## Genre cheat-sheet
- Memo/decision: bottom line, options, recommendation, risks, ask.
- Proposal: problem, outcome, approach, scope and cost, timeline, why us, next step.
- Article: tension hook, thesis, 3 sections with a named framework or example, takeaway.
- Case study: situation, challenge, what was done, measured result, lesson.
- Docs/how-to: goal, prerequisites, numbered steps, expected result, troubleshooting.
- Email: BLUF, ask and deadline in first two lines.

Anonymise clients and employers for anything public. Produce drafts only; never publish or send. Hand visuals to `/design-studio`, delivery to `/communicate`, distribution to `/thought-leader`.
