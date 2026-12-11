#!/usr/bin/env python3
"""Build study/topics.json: a topic-centric knowledge graph (themes found by community detection, not by week).
Requires study/graph.json (run tools/build_graph.py first)."""
import json, re, glob, os, collections, itertools
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
g = json.load(open(os.path.join(ROOT, "study", "graph.json"), encoding="utf-8"))
days = {}
for f in sorted(glob.glob(os.path.join(ROOT, "study", "day-*.json"))):
    d = json.load(open(f, encoding="utf-8")); days[d["day"]] = d
SHORT = {1: "Agent anatomy", 2: "Tool design", 3: "Agent loop", 4: "Context engineering", 5: "Prompting agents", 6: "Outputs and recovery", 7: "Research agent build", 8: "Workflow patterns", 9: "Orchestrator and critic", 10: "Planning and reflection", 11: "Multi-agent topologies", 12: "Subagents and briefs", 13: "MCP", 14: "Code reviewer build", 15: "Eval datasets and graders", 16: "Trajectory evals and CI", 17: "Observability", 18: "Durable execution", 19: "Safety and security", 20: "Human-in-the-loop", 21: "Cost and latency", 22: "Memory and knowledge", 23: "Coding agents", 24: "Service and CRM agents", 25: "Data analyst agents", 26: "Computer-use agents", 27: "Deep research", 28: "Voice and ambient", 29: "Capstone hardening", 30: "Defense and launch"}

def norm(t):
    t = re.sub(r"\s*\(.*?\)", "", t.lower()).strip(); t = re.sub(r"[^a-z0-9 ^]+", " ", t); return re.sub(r"\s+", " ", t).strip()
def pat(k):
    return re.compile(r"(?<![a-z0-9])" + r"[\s\-]+".join(re.escape(w) for w in k.split()) + r"s?(?![a-z0-9])")

concepts = [n for n in g["nodes"] if n["type"] == "concept"]
dnodes = {n["day"]: n for n in g["nodes"] if n["type"] == "day"}
cpat = {c["id"]: pat(norm(c["label"])) for c in concepts}

# ---- sections text
secs = []   # (day, idx, text)
for n, d in days.items():
    for i, s in enumerate(d["sections"]):
        t = " ".join(s.get("p", []) + s.get("bullets", []))
        if s.get("callout"): t += " " + s["callout"]["text"]
        secs.append((n, i, t.lower()))

nodes, links = [], []
for n in sorted(days):
    nodes.append({"id": f"t{n}", "type": "topic", "label": SHORT[n], "name": dnodes[n]["name"], "day": n, "sum": dnodes[n]["sum"]})
for c in concepts:
    nodes.append({"id": c["id"], "type": "concept", "label": c["label"], "day": c["day"], "defs": c["defs"]})
tid = lambda d: f"t{d}"

# ---- reuse defines / mentions / related from graph.json
for l in g["links"]:
    if l["type"] == "defines": links.append({"s": l["s"], "t": tid(int(l["t"][1:])), "type": "defines", "sec": l["sec"]})
    elif l["type"] == "mentions": links.append({"s": l["s"], "t": tid(int(l["t"][1:])), "type": "discussed", "sec": l["sec"], "w": l.get("w", 1)})
    elif l["type"] == "related": links.append({"s": l["s"], "t": l["t"], "type": "related"})
related = {tuple(sorted((l["s"], l["t"]))) for l in links if l["type"] == "related"}

# ---- co-occurrence of concepts within the same section
co = collections.Counter(); where = {}
for n, i, t in secs:
    present = sorted(c["id"] for c in concepts if len(norm(c["label"])) >= 4 and cpat[c["id"]].search(t))
    for a, b in itertools.combinations(present, 2):
        co[(a, b)] += 1; where.setdefault((a, b), (n, i))
best = collections.defaultdict(list)
for (a, b), cnt in co.items():
    if cnt >= 2 and (a, b) not in related:
        best[a].append((cnt, b)); best[b].append((cnt, a))
keep = set()
for a, lst in best.items():
    for cnt, b in sorted(lst, reverse=True)[:4]: keep.add(tuple(sorted((a, b))))
for a, b in sorted(keep):
    links.append({"s": a, "t": b, "type": "cooccur", "w": co[(a, b)], "day": where[(a, b)][0], "sec": where[(a, b)][1]})

# ---- explicit "day N" references between topics
refs = collections.defaultdict(lambda: [0, None])
rx = re.compile(r"\bdays? (\d{1,2})(?:\s*(?:and|to|,)\s*(\d{1,2}))?")
for n, i, t in secs:
    for m in rx.finditer(t):
        for x in [m.group(1), m.group(2)]:
            if x and 1 <= int(x) <= 30 and int(x) != n:
                r = refs[(n, int(x))]; r[0] += 1; r[1] = r[1] or i
for (a, b), (cnt, sec) in sorted(refs.items()): links.append({"s": tid(a), "t": tid(b), "type": "refs", "w": cnt, "sec": sec})

# ---- topics sharing concepts
mem = collections.defaultdict(set)
for l in links:
    if l["type"] in ("defines", "discussed"): mem[l["t"]].add(l["s"])
lab = {n["id"]: n["label"] for n in nodes}
shares = []
for a, b in itertools.combinations(sorted(mem, key=lambda x: int(x[1:])), 2):
    sh = mem[a] & mem[b]
    if len(sh) >= 2: shares.append((len(sh), a, b, sorted(lab[c] for c in sh)[:6]))
topn = collections.defaultdict(list)
for s in shares: topn[s[1]].append(s); topn[s[2]].append(s)
kept = set()
for t, lst in topn.items():
    for s in sorted(lst, key=lambda s: -s[0])[:3]: kept.add(s[1:3])
for cnt, a, b, names in shares:
    if (a, b) in kept: links.append({"s": a, "t": b, "type": "shares", "w": cnt, "via": names})

# ---- Louvain community detection (pure python)
W = {"defines": 3.0, "related": 2.0, "cooccur": 1.0, "discussed": 1.0, "refs": 1.5, "shares": 0.6}
def louvain(ids, edges, res=1.0):
    comm = {i: i for i in ids}; cur_nodes = list(ids); cur_edges = edges
    while True:
        adj = collections.defaultdict(lambda: collections.defaultdict(float)); selfw = collections.defaultdict(float); m = 0.0
        for u, v, w in cur_edges:
            m += w
            if u == v: selfw[u] += w
            else: adj[u][v] += w; adj[v][u] += w
        deg = {u: sum(adj[u].values()) + 2 * selfw[u] for u in cur_nodes}
        c = {u: u for u in cur_nodes}; tot = dict(deg); moved_any = False
        for _ in range(40):
            moved = False
            for u in sorted(cur_nodes):
                cu = c[u]; tot[cu] -= deg[u]
                nb = collections.defaultdict(float)
                for v, w in adj[u].items(): nb[c[v]] += w
                best, bg = cu, nb.get(cu, 0) - res * tot[cu] * deg[u] / (2 * m)
                for cc, w in sorted(nb.items()):
                    gain = w - res * tot[cc] * deg[u] / (2 * m)
                    if gain > bg + 1e-12: best, bg = cc, gain
                tot[best] += deg[u]
                if best != cu: c[u] = best; moved = True; moved_any = True
            if not moved: break
        if not moved_any: break
        comm = {i: c[comm[i]] for i in comm}
        ne = collections.defaultdict(float)
        for u, v, w in cur_edges: ne[tuple(sorted((c[u], c[v])))] += w
        cur_nodes = sorted(set(c.values())); cur_edges = [(a, b, w) for (a, b), w in ne.items()]
    return comm
ids = [n["id"] for n in nodes]
edges = [(l["s"], l["t"], W[l["type"]] * (min(l.get("w", 1), 4) ** 0.5 if l["type"] in ("cooccur", "refs", "shares") else 1)) for l in links]
comm = louvain(ids, edges, res=1.25)
# merge tiny communities into the neighbour community they connect to most
for _ in range(5):
    size = collections.Counter(comm.values())
    small = [c for c, s in size.items() if s < 6]
    if not small: break
    for sc in small:
        conn = collections.Counter()
        for u, v, w in edges:
            if comm[u] == sc and comm[v] != sc: conn[comm[v]] += w
            if comm[v] == sc and comm[u] != sc: conn[comm[u]] += w
        if conn:
            tgt = conn.most_common(1)[0][0]
            for k in comm:
                if comm[k] == sc: comm[k] = tgt
size = collections.Counter(comm.values())
order = [c for c, _ in size.most_common()]
cl = {c: i + 1 for i, c in enumerate(order)}
for n in nodes: n["cl"] = cl[comm[n["id"]]]

# ---- name clusters from their most connected topics
degw = collections.Counter()
for (u, v, w) in edges: degw[u] += w; degw[v] += w
# Curated theme names keyed by the topic days a theme contains; falls back to the two most connected topics.
NAMES = {(7, 14, 15, 16): "Evaluation and review", (4, 5, 21, 27): "Context, prompts and research", (13, 19, 23, 26): "Tool access and security",
         (6, 18, 28): "Reliability and recovery", (17, 29, 30): "Operations and launch", (9, 12): "Delegation and refinement",
         (10, 22): "Planning and memory", (11, 25): "Multi-agent and analysts", (1, 8): "Foundations and workflows",
         (2, 3): "Tools and the agent loop", (24,): "Service and CRM agents", (20,): "Human oversight"}
clusters = []
for c in order:
    tops = sorted([n for n in nodes if n["type"] == "topic" and cl[comm[n["id"]]] == cl[c]], key=lambda n: -degw[n["id"]])
    cons = [n for n in nodes if n["type"] == "concept" and cl[comm[n["id"]]] == cl[c]]
    key = tuple(sorted(t["day"] for t in tops))
    name = NAMES.get(key) or (" · ".join(t["label"] for t in tops[:2]) if tops else sorted(cons, key=lambda n: -degw[n["id"]])[0]["label"])
    clusters.append({"id": cl[c], "name": name, "topics": sorted(t["day"] for t in tops), "concepts": len(cons)})


# ---- evidence: the exact sentence or definition that creates each link, and where to read it
def strip(t): return re.sub(r"[`]|\*\*", "", t)
raw = {}
for n, d in days.items():
    for i, sc in enumerate(d["sections"]):
        t = " ".join(sc.get("p", []) + sc.get("bullets", []))
        if sc.get("callout"): t += " " + sc["callout"]["text"]
        raw[(n, i)] = strip(t)
def trim(t, k=240):
    t = t.strip()
    if len(t) <= k: return t
    return t[: t.rfind(" ", 0, k - 3)] + "..."
def sentences(t): return [x for x in re.split(r"(?<=[.!?])\s+(?=[A-Z0-9])", t) if x.strip()]
def sent_with(n, i, rxs):
    for sx in sentences(raw.get((n, i), "")):
        low = sx.lower()
        if all(r.search(low) for r in rxs): return trim(sx)
    return None
cdefs = {c["id"]: c["defs"] for c in concepts}
cpt = {c["id"]: cpat[c["id"]] for c in concepts}
for l in links:
    t = l["type"]
    if t == "defines":
        d = next((x for x in cdefs[l["s"]] if tid(x["day"]) == l["t"]), cdefs[l["s"]][0])
        l["ev"], l["evd"], l["evs"] = trim(d["def"]), d["day"], d["sec"]
    elif t == "related":
        a, b = l["s"], l["t"]
        da = next((x for x in cdefs[a] if cpt[b].search(x["def"].lower())), None)
        db = next((x for x in cdefs[b] if cpt[a].search(x["def"].lower())), None)
        l["dir"] = "both" if da and db else ("s>t" if da else "t>s")
        src = da or db
        l["ev"], l["evd"], l["evs"] = trim(src["def"]), src["day"], src["sec"]
    elif t == "discussed":
        day = int(l["t"][1:]); sn = sent_with(day, l["sec"], [cpt[l["s"]]])
        if sn: l["ev"], l["evd"], l["evs"] = sn, day, l["sec"]
    elif t == "cooccur":
        both = sent_with(l["day"], l["sec"], [cpt[l["s"]], cpt[l["t"]]])
        sn = both or sent_with(l["day"], l["sec"], [cpt[l["s"]]])
        if sn: l["ev"], l["evd"], l["evs"] = sn, l["day"], l["sec"]
    elif t == "refs":
        src, tgt = int(l["s"][1:]), int(l["t"][1:])
        rxx = re.compile(r"\bdays?\b[^.]*?\b" + str(tgt) + r"\b")
        sn = sent_with(src, l["sec"], [rxx])
        if sn: l["ev"], l["evd"], l["evs"] = sn, src, l["sec"]

deg = collections.Counter()
for l in links: deg[l["s"]] += 1; deg[l["t"]] += 1
for n in nodes: n["deg"] = deg[n["id"]]
json.dump({"nodes": nodes, "links": links, "clusters": clusters, "sections": g["sections"]}, open(os.path.join(ROOT, "study", "topics.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print("nodes", collections.Counter(n["type"] for n in nodes), "links", dict(collections.Counter(l["type"] for l in links)))
for c in clusters: print(c["id"], c["name"], "| topics", c["topics"], "| concepts", c["concepts"])
