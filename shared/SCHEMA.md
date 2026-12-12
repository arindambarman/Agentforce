# Shared concept map: agentic course <-> human learning system

Both apps read the same pairs. Canonical files: `shared/pairs-1.json`, `shared/pairs-2.json`.
Each file: `{ "pairs": [ ... ] }`.

```
{ "id": "p-context-window-working-memory",   // unique, kebab-case, starts with p-
  "agent": "c49",                            // id in agentic-course/study/topics.json (cNN concept or tNN topic)
  "human": "working-memory",                 // id in learning-brain/data/graph.json, theme A-H only (not I myths, not J analog nodes)
  "type": "analog",                          // analog | design_lever | contrast
  "mapping": "One sentence: what plays a similar role.",
  "design_takeaway": "One sentence: what an agent designer should do or check because of the human-side finding.",
  "breaks": "One sentence: where the analogy fails.",
  "strength": "close"                        // close | loose  (be honest: loose when the parallel is only a thinking aid)
}
```
Types: analog = similar functional role; design_lever = a human learning finding that suggests a design choice (the agent side is the thing you design); contrast = the two differ on purpose, say what a reader should NOT carry over.
Rules: 18 to 22 pairs per file; no em dashes; no URLs; each text field one sentence, under 220 characters; never claim agents have neurons, feelings, sleep or understanding; never claim the human science proves the agent design works. Reuse of an agent element or human node in several pairs is fine, a duplicate (agent, human) pair is not.
Validate: `python3 shared/validate_pairs.py`
