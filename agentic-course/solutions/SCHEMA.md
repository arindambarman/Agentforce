# Solution map schema (solutions/uc-<n>.json)

One file per use case. Rendered by `solutions.js` as a knowledge graph with highlighted solution paths.
Write plain JSON. No URLs, no em dashes, no invented statistics (success criteria are targets to measure, phrase them as "Track X" or "X stays below an agreed threshold").

```
{
 "id": "uc-1",
 "name": "Coding agent",
 "day": 23,                               // primary study day
 "useCase": {
   "title": "short title",
   "scenario": "2-3 sentences. A composite, realistic situation. No named companies, no figures.",
   "actors": ["who or what interacts with the agent", ...]      // 2-4
 },
 "objective": {
   "goal": "one sentence: what the solution must achieve",
   "success": ["3-4 measurable criteria, no invented numbers", ...],
   "constraints": ["3-4 hard limits: safety, cost, latency, policy", ...]
 },
 "solution": {
   "pattern": "name of the architecture pattern, e.g. single loop with tools and test feedback",
   "summary": "3-4 sentences describing the overall solution end to end"
 },
 "nodes": [
   { "id": "n1", "type": "...", "label": "2-4 words",
     "does": "1-2 sentences: what this node does at run time",
     "why": "1 sentence: why the solution needs it",
     "inputs": ["..."], "outputs": ["..."],          // 1-3 short items each
     "risk": "1 sentence: how it fails and the control that contains it",
     "days": [23, 6],                                // study days that teach it, 1-3
     "concepts": ["Idempotency"]                     // 0-3 course concept names (exact labels from study/topics.json when possible)
   }
 ],
 "edges": [
   { "s": "n1", "t": "n2", "label": "1-3 words", "kind": "flow" }
 ],
 "paths": [
   { "id": "p1", "name": "Happy path", "kind": "happy",
     "story": "2-3 sentences narrating this path in plain language",
     "steps": ["n1", "n2", "..."] }                  // consecutive node ids; each consecutive pair must be an edge s->t
 ]
}
```

## Rules
- Node types (`type`): usecase, objective, solution, input, agent, tool, memory, data, guardrail, human, eval, output, metric.
- Exactly one node each of type `usecase` (id `uc`), `objective` (id `obj`) and `solution` (id `sol`).
- Required spine edges: `uc` -> `obj` (label "must achieve"), `obj` -> `sol` (label "met by"), `sol` -> first process node(s) (label "starts with").
- 16 to 24 nodes in total. At least: 1 input, 2 agents, 3 tools or data or memory, 2 guardrails or human checkpoints, 1 eval or metric, 1 output.
- Edge `kind`: flow (control moves on), data (information or tool result is passed), guard (a check allows or blocks), feedback (loops back to an earlier node), eval (measurement). Every node must have at least one edge. Feedback edges go to an earlier node and are excluded from layering, so all other edges must form a DAG (no cycles without a feedback kind).
- 3 to 5 paths. Required: a `happy` path, an `exception` path (something fails and the system recovers or stops safely), and a `human` path (human approval or handoff). Optional: `learn` (eval and improvement loop). Every path starts at `uc` and runs through `obj` and `sol`. Paths must be 7 to 14 nodes.
- Every node should sit on at least one path.
- Ground the content in the study guides of the days you cite (`study/day-NN.json`): reuse their terms, controls and failure modes. Do not contradict them.
- `does` and `why` must be different information, concrete, and specific to this use case, not generic.

## Failure scenarios (`failures`, added in the review pass)
Top-level array of 4 to 6 objects. Each describes one realistic way the solution can go wrong and which nodes contain it.
```
"failures": [
  { "id": "f1", "name": "short name (3-6 words)",
    "story": "2 sentences: what goes wrong at run time, concretely.",
    "at": "n7",                         // node where the failure starts (must exist)
    "caught_by": ["n9", "n12"],         // 1-3 node ids that detect or contain it (guardrail, human, eval, tool or agent nodes); must exist and differ from `at`
    "path": "p2",                       // id of the existing path that shows the recovery or safe stop, or null
    "without": "1-2 sentences: what happens if no node catches it.",
    "lesson": "1 sentence takeaway a practitioner can reuse." }
]
```
Cover different failure classes (e.g. bad model output, tool error, unsafe action, bad data, runaway cost or loops, injection or leaks). Each `caught_by` node must really be able to do that, according to its `does` text.
