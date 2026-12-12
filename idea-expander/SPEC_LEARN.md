# Learning-content spec (addendum)
For each node in the stage files named in your task (read them: data/stage_XX-YY.json), write learning material that reinforces THAT node's content. Output: a JSON OBJECT keyed by node id, e.g.
{ "s2_0": { "quiz": {"q":"question","options":["A","B","C","D"],"answer":0-3,"explain":"1-2 sentences why, referencing the node's idea"},
            "terms":[{"term":"short term","def":"<=25 words plain definition"},{"term":"...","def":"..."}],
            "exercise":"A concrete 'try it' activity for a Gen-AI analyst, 1-2 sentences, <=45 words, doable in 10-20 minutes with no special access" } }
Rules: quiz must be answerable from the node's discussion/insight (not trivia); exactly 4 options, one clearly best, plausible distractors, similar lengths; spread the correct answer index roughly evenly (0,1,2,3) across nodes, do not always use the same index. Exactly 2 terms per node (terms actually used in the node). No invented statistics, quotes, URLs or citations. Cover EVERY node id in your files. Valid JSON only. Verify with python3 (json.load, every id present, 4 options, answer in 0-3, 2 terms).
Output file: data/learn_XX-YY.json (same range as your input file).
