# Training approaches layer: schema

Goal: show WHICH nodes of the knowledge graph (data/graph.json, 110 elements) a given kind of training content or instructional approach can influence, how, and how strongly, so that a designer can color the graph by approach. Read data/graph.json (nodes: id, label, theme, kind, summary, explain, for_learning, evidence, caveat) first and use only its node ids.

## Approach files: data/appr-<N>.json
```
{ "approaches": [
  { "id": "retrieval-quizzes",                 // kebab-case id from the assignment list
    "name": "Retrieval quizzes and flashcards",
    "group": "Practice design | Content format | Social and coaching | Context and pacing | Contrast case",
    "description": "2 sentences: what this approach is as training content.",
    "examples": ["3 concrete training content examples, each 8-20 words, aimed at professionals learning technical or workplace skills"],
    "design_tips": ["3 short, actionable, evidence-informed design tips"],
    "effects": [
      { "node": "retrieval", "strength": "high|medium|low", "direction": "strengthens|may_impair",
        "how": "ONE sentence: the mechanism by which this approach acts on that node (concrete, not generic)." } ],
    "watch_out": "1-2 sentences: limits, boundary conditions, or ways this approach backfires.",
    "evidence": "established|strong|emerging|contested   // how well the approach itself is supported for learning outcomes"
  } ] }
```
Rules
- 8 to 15 `effects` per approach, covering several themes (not only strategies). Each `node` must exist in data/graph.json. No duplicate nodes within an approach.
- strength: high = this approach is a primary, well-supported lever on that node; medium = meaningful but secondary or less certain; low = plausible indirect or modest effect.
- direction `may_impair` is for real downsides (e.g. high-stakes timed pressure on retrieval under test anxiety; multitasking on encoding). Use it honestly; contrast-case approaches should have several.
- "Influence" means the approach can change that process, state or behaviour of a learner, not that a brain region is physically altered. Do not claim anatomical change from short training. Be careful and hedged where evidence is emerging or mixed. No invented studies, numbers, names. No URLs. No em dashes.
- Use the node's own `evidence` rating as a guide: do not give "high" strength to a node whose evidence is contested or emerging unless the approach effect itself is well supported.

## Trainability file: data/trainability.json
```
{ "nodes": { "<node id>": { "level": "direct|indirect|state|structural", "note": "ONE sentence: what, if anything, training content can do about this node and how." } } }
```
Levels: direct = a learner's behaviour or skill, trainable by designing practice and content (e.g. retrieval practice use, metacognitive monitoring); indirect = can be shifted through other nodes or conditions (e.g. consolidation via sleep and spacing); state = a momentary condition that design can nudge but not set (e.g. arousal, test anxiety, flow); structural = a brain structure, network, mechanism or developmental process not directly manipulable by content (e.g. hippocampus, LTP, critical periods); myth = a myth node (note says what to do instead); analog = an agentic-side node (note says what design lever exists in an agent system). Allowed values: direct, indirect, state, structural, myth, analog. Cover ALL 110 nodes exactly once.
