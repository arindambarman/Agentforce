# Study guide schema (one JSON file per day: `study/day-NN.json`)

Audience: practitioners who already ship LLM features. No beginner padding. Python examples, raw SDK first.
Voice: direct, specific, active. No em dashes, no hype, no "not X but Y" flourishes. Real trade-offs and real failure modes.
Never invent statistics, benchmarks, quotes or URLs. If you cite a number, mark it as a rule of thumb in the prose or use a `bars` chart with `"illustrative": true`.
Cite sources by title only (papers, engineering posts, specs you are confident exist).

Inline markup allowed in any prose string: `code` and **bold**. Nothing else (no HTML, no markdown links).

```jsonc
{
  "day": 1,
  "title": "must equal the title in data.js",
  "hook": "1-2 sentences: a concrete failure story or tension that motivates today (max 320 chars)",
  "sections": [                       // 5 to 7 sections, 1,500 to 2,400 words total across p+bullets
    { "h": "Section heading",
      "p": ["paragraph", "paragraph"],           // 1-4 paragraphs, each 40-140 words
      "bullets": ["optional list items"],
      "callout": { "kind": "tip|warn", "text": "..." },   // optional
      "fig": 0,                                  // optional: index into diagrams[] shown after this section
      "table": 0,                                // optional: index into tables[]
      "code": 0 }                                // optional: index into code[]
  ],
  "diagrams": [ /* 2 to 3 specs, see below. Every diagram must be referenced by a section's fig */ ],
  "tables": [ { "title": "", "headers": ["A","B"], "rows": [["a1","b1"]], "caption": "" } ],   // 1 to 2
  "code": [ { "title": "file or snippet name", "lang": "python", "code": "real, runnable-looking code, 20-70 lines", "notes": ["what to notice"] } ],  // 1 to 2 (design-heavy days may use 1)
  "mindmap": { "center": ["Line1","Line2"], "caption": "", "branches": [ { "n": "Branch", "c": 1, "k": ["leaf","leaf","leaf"] } ] },
  "pitfalls": [ { "title": "", "text": "" } ],          // 4 items
  "review": ["design review question", "..."],          // 4 to 6
  "quiz": [ { "q": "", "options": ["A","B","C","D"], "answer": 0, "why": "" } ],   // exactly 5, mix of recall and scenario judgment; vary the answer index
  "flashcards": [ { "front": "", "back": "" } ],        // 8 to 10
  "glossary": [ { "term": "", "def": "" } ],            // 4 to 8
  "sources": ["Title (author or publisher, year if sure)"]   // 3 to 6
}
```

## Mind map
`center`: one or two short lines (<= 14 chars each). 4 to 6 branches, 3 to 4 leaves each, leaf text <= 22 chars, branch name <= 14 chars.
`c` is the color: use the day's week number (1 to 5).

## Diagram specs (all have `type`, `title`, `caption`)
Tones: `teal indigo amber rose green accent neutral plain red`.
Keep label text short: box label <= 28 chars, sub <= 40 chars. The renderer wraps but does not shrink.

- `flow`: `{ "type":"flow", "steps":[{"label","sub","tone"}], "loop":"optional label for dashed return arrow" }` 3 to 8 steps.
- `layers`: `{ "type":"layers", "layers":[{"label","sub","tone"}] }` 3 to 8 layers, top to bottom.
- `compare`: `{ "type":"compare", "columns":[{"title","tone","items":["..."]}] }` 2 to 3 columns, 3 to 6 items each, items <= 90 chars.
- `matrix`: `{ "type":"matrix", "xAxis":{"label","low","high"}, "yAxis":{"label","low","high"}, "quadrants":{"tl":{"title","note","tone"},"tr":{...},"bl":{...},"br":{...}}, "points":[{"label","x":0..1,"y":0..1}] }` notes <= 150 chars; points optional, y=1 is the top.
- `decision`: `{ "type":"decision", "root": NODE }` where NODE is either `{"q":"question?","yes":NODE,"no":NODE}` or a leaf `{"a":"answer","sub":"optional","tone":"green"}`. Max 5 leaves, depth <= 3, question <= 60 chars.
- `sequence`: `{ "type":"sequence", "actors":["User","Agent","Tool"], "messages":[{"from","to","text","dashed":false}] }` 2 to 5 actors, 4 to 12 messages, text <= 44 chars. Great for loops, handoffs, approvals, MCP.
- `bars`: `{ "type":"bars", "unit":"turns", "bars":[{"label","value","tone"}], "illustrative":true }` 3 to 7 bars. Must set `"illustrative": true` or give a `"source"` string.

Use a variety of diagram types across days. Pick the type that fits the idea (sequence for protocols and loops, decision for choosing, matrix for trade-offs, layers for stacks, flow for pipelines, compare for contrasts).

## Code
Plain Python (or pseudo-config where the topic demands). No imaginary APIs presented as real: use a small `call_model(messages, tools)` helper and say in the notes that it wraps your provider's SDK. Real library names only when you are sure of them.

## Quality bar
- Opens with why it matters in production, then mechanism, then trade-offs, then how it fails.
- Every section teaches something an experienced engineer might not already do.
- Quiz questions test judgment, not trivia. Wrong options are plausible. `why` explains the right answer.
- Ties back to the day's lab in data.js (`lab` field) so the study guide prepares the lab.
