# Human learning knowledge graph: content schema

Each author writes ONE file `data/part-<THEME>.json` (THEME = letter A..J from data/skeleton.json) with this shape:

```
{
 "nodes": [
  { "id": "hippocampus",                 // exactly an id from data/skeleton.json belonging to your theme
    "kind": "structure|system|process|mechanism|state|strategy|factor|myth|analog",
    "summary": "ONE plain-language sentence, 12-28 words",
    "explain": "3-4 sentences on how it works. Mechanism level, careful, correct.",
    "for_learning": "2-3 sentences: what this means for someone who studies or trains for a skill.",
    "example": "one concrete everyday or study example, 1-2 sentences",
    "evidence": "established|strong|emerging|contested|myth",
    "caveat": "1 sentence on limits, nuance or what is still debated. REQUIRED for emerging, contested and myth; otherwise optional but encouraged.",
    "terms": ["common synonyms or abbreviations", ...],             // 0-4
    "bridge": null | { "analog": "closest concept in agentic AI systems", "mapping": "1-2 sentences on what lines up", "limit": "1 sentence: where the analogy breaks", "days": [7, 18] }
  }
 ],
 "links": [
  { "s": "id", "t": "id", "type": "part_of|supports|impairs|requires|exploits|debunks|analog_of|precedes",
    "why": "ONE sentence explaining the relationship concretely, readable standalone" }
 ]
}
```

## Link type meanings (direction matters: s -> t)
- part_of: s is a component, region or subtype of t.
- supports: s promotes, strengthens or enables t.
- impairs: s weakens, disrupts or competes with t.
- requires: s depends on t to work.
- exploits: strategy s works because it uses mechanism t (s is a strategy, t a mechanism or process).
- debunks: myth s is contradicted by what is known about t (s must be a myth node).
- analog_of: human concept s has a rough counterpart t in agentic systems (s human node, t bridge node in theme J) or the reverse is NOT allowed.
- precedes: s comes before t in a process (e.g. encoding precedes consolidation).

## Rules
- Every node of your theme must appear exactly once, with all required fields.
- Write 18-32 links for your theme. Each of your nodes needs at least 2 links. At least HALF of your links must connect to nodes of OTHER themes (cross-theme links are the point of the graph). You may link to any id in data/skeleton.json. Never link a node to itself. No duplicate (s,t,type).
- Be scientifically careful. Prefer well-replicated findings. Mark evidence honestly: established = textbook consensus; strong = replicated, broadly accepted; emerging = promising or mixed; contested = active scientific dispute; myth = popular belief not supported. Do not invent numbers, study names, authors, years or percentages. No URLs. No em dashes. Use plain, precise words.
- Bridge: only fill `bridge` where a real, useful parallel exists with the design of agentic AI systems (agents built on language models with tools, memory, evals and human oversight). Say honestly where it breaks. Theme J nodes (analog kind) describe the agentic side: for them set `bridge` to { "analog": "the human learning concept they parallel", "mapping": ..., "limit": ..., "days": [...] }. `days` are study days 1-30 of an agentic course; read ../agentic-course/data.js (window.COURSE.days titles) to pick 1-3 fitting days; for non-J nodes use [] when unsure.
- Myth nodes (theme I): kind "myth", evidence "myth"; explain says what people believe, what the evidence shows; for_learning says what to do instead; include a `debunks` link to the real concept(s).
- Everything must be original wording (no copying from sources).
