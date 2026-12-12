# Content spec (shared by all content agents)
App: "Idea Expander" – a 25-step branching discussion starting from the top AI topic "Agentic AI".
Each step (stage) has 4 nodes, one per LENS (lane): 0=Technical, 1=Business, 2=Society & Ethics, 3=Frontier & Human. Stage 1 has ONE node (lane "root"). 
Edges are computed by code: from lane i at stage s the user may pick lanes i, (i+1)%4, (i+2)%4 at stage s+1 (stage 1 -> all four lanes at stage 2).
So every node must be SELF-CONTAINED (reachable via several paths): never say "as you chose" or reference a previous node by name. The node should only be about its stage THEME seen through its LENS.
Option cards shown to users are built from the target node's entryLabel + teaser, so those must read as an enticing path to take.
Timeless, hedge-free-but-honest content; no invented statistics, no fabricated citations/quotes. Audience: a Gen-AI analyst. Date context: Dec 2026.
Node JSON:
{ "id":"s{stage}_{lane}" (stage 1: "s1_root"), "stage":N, "lane":0-3 or "root", "title":"<=8 words", "entryLabel":"<=10 words, phrased as a path to take",
  "teaser":"<=22 words", "discussion":["para1 (50-80 words)","para2 (50-80 words)","optional para3"], "insight":"one-sentence key takeaway",
  "ponder":"one probing question for the analyst", "tags":["2-3 short tags"] }
Stage 25 nodes ALSO include "blueprint": {"idea":"a concrete, named idea/product/research agenda (1 sentence)","bullets":["3-4 concrete next-step bullets"]} – the final synthesis for that lens.
Output file: a JSON array of nodes, ordered by stage then lane (0..3). Valid JSON only (no comments). Verify with python3 -c 'import json;json.load(open(path))' and check counts.
