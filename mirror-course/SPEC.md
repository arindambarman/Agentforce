# Mirror: a 30-day accelerated agentic mastery course (design spec)

Subject matter is the existing 30-day Agentic systems mastery course (agentic-course/data.js: day titles, objectives, labs; agentic-course/study/*.json: study guides; study/topics.json: element ids). What changes is HOW it is taught. The design draws on three sources: the human learning knowledge graph (learning-brain/data/graph.json, 110 nodes), the shared bridge (shared/pairs-*.json), and practices from other fields.

## The Mirror principle (the unique idea)
Every day the learner applies the day's agent concept to their OWN learning, so the technique they use to learn is the thing they are studying. Example: on context engineering day, the learner keeps a one-page "working memory budget" for the day and curates what they hold in mind; on memory day they run their own consolidation (sleep-bookended review). The agent concept becomes a lived experience, which is also an emotional and procedural anchor. Mirror pairs must be honest: the analogy is a thinking aid, not an equivalence, and every mirror states where it stops.

## The daily session: six beats (about 3 to 4 hours of focused time)
1. cold_open (10 min): recall yesterday's material from memory, before any notes (retrieval, spacing).
2. prime (10-15 min): predict, then meet a puzzle or failure that makes the learner want the answer (prediction error, curiosity).
3. encode (30-45 min): small chunks, worked example with a diagram, narrated or sketched (working memory limits, chunking, dual coding).
4. forge (60-110 min): hands-on lab with guidance faded by week: week 1 full example (shu), week 2 half faded, week 3-4 blank with constraints (ha), week 5 own design (ri). Notifications off. Desirable difficulty.
5. debrief (20-30 min): after-action review, confidence ledger update, failure case clinic or teach-back (metacognition, emotional tagging, feedback).
6. echo (10-20 min): write 4 echo cards, schedule them (+1, +3, +7, +14 days), and close the day with a sleep-aware shutdown (consolidation).

## The 30-day arc (Shu-Ha-Ri with periodized load)
- Week 1 days 1-7 Shu, copy the form. Load wave 2,3,3,4,3,4,5. Day 7 boss build.
- Week 2 days 8-14 Shu to Ha, vary the form. Load 2,3,4,3,4,4,5. Day 14 boss build. Interleaving begins: every day mixes 20 percent from earlier days.
- Week 3 days 15-22 Ha, break the form (evals, safety, red team). Load 2,3,3,4,4,3,4,5. Day 22 boss incident.
- Week 4 days 23-28 Ha to Ri, transfer to six domains. Load 3,4,4,4,4,5. Day 28 boss incident. Each day mixes a past use case.
- Week 5 days 29-30 Ri, leave the form (capstone and defense). Load 5,5.
Boss days (7, 14, 22, 28) end with a live incident scenario the learner has not seen. Progress is shown as mastery and calibration, not points.

## Technique ids (cross-field practices; use these ids only)
predict-first (education science: predict-observe-explain), see-one-build-one-teach-one (medical training), flight-sim-scenarios (aviation simulators), after-action-review (military AAR), pre-mortem (decision research), failure-case-clinic (medical morbidity and mortality conference), shu-ha-ri (Japanese martial arts progression), slow-loop-drill (music practice), trace-puzzles (chess position puzzles, using real agent traces), periodized-load (sports training), immersion-hour (language immersion), red-team-hypotheses (intelligence analysis, red teaming), pre-flight-checklist (aviation and surgical checklists), confidence-ledger (forecasting calibration), sleep-bookends (sleep research and athlete recovery), teach-back-pairs (Feynman technique, peer teaching), echo-schedule (spaced repetition), interleaved-blend (motor learning, variable practice), boss-incident (game design, mastery not points), mirror-practice (the course's own principle).

## Day file schema (data/days-N.json = {"days":[...]})
```
{ "day": 4, "title": "Context engineering",            // exact title from agentic-course/data.js
  "week": 1, "stage": "shu|shu-ha|ha|ha-ri|ri", "load": 4, "boss": false,
  "mirror": { "human": "working-memory",               // node id in learning-brain/data/graph.json, theme A-H
              "agent": "c49",                          // id in agentic-course/study/topics.json
              "principle": "One sentence: you learn X by doing X to yourself.",
              "self_exercise": "One or two sentences: what the learner concretely does to their own learning today.",
              "stops": "One sentence: where the mirror stops being true." },
  "neuro": [ { "node": "retrieval", "why": "one sentence on how today's design engages it" } ],   // 4 to 6, ids in graph.json, no myth-theme (I) nodes
  "beats": { "cold_open": {"minutes":10, "technique":"echo-schedule", "activity":"..."},
             "prime":     {"minutes":12, "technique":"predict-first", "activity":"..."},
             "encode":    {"minutes":40, "technique":"see-one-build-one-teach-one", "activity":"..."},
             "forge":     {"minutes":90, "technique":"shu-ha-ri", "activity":"..."},
             "debrief":   {"minutes":25, "technique":"after-action-review", "activity":"..."},
             "echo":      {"minutes":15, "technique":"sleep-bookends", "activity":"..."} },   // each activity 1 to 2 sentences, specific to TODAY's topic, never generic
  "lab": { "title": "...", "deliverable": "...", "fading": "full example|half example|constraints only|own design", "steps": ["3 to 5 steps"] },
  "echo_cards": [ {"q":"...","a":"..."} ],             // exactly 4, each answerable in two sentences
  "calibration": "A prediction the learner writes before the lab, e.g. expected result and confidence 0 to 100.",
  "teachback": "One prompt for explaining today's core idea to a peer in 3 minutes.",
  "recovery": "One sentence on sleep, movement or attention hygiene tied to today's load.",
  "techniques": ["ids used today, 4 to 7"],
  "incident": "only on boss days: a one-sentence live incident description, else omit" }
```
Rules: no em dashes; no URLs; do not promise speedups or outcomes; never claim agents have neurons or feelings; tie activities to the actual day topic from agentic-course/data.js (read the day's t, s, obj, lab). Technique ids must come from the list above.

## Techniques file (data/techniques.json)
{"techniques":[{"id","name","origin_field","origin_practice":"1-2 accurate sentences on what that field actually does","in_course":"1-2 sentences how it is adapted here","neuro":[node ids, 2-4],"evidence":"established|strong|emerging|contested","caveat":"one honest sentence","steps":[3-4 short steps],"minutes":number}]} for all 20 ids.
