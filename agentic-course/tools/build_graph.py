#!/usr/bin/env python3
"""Build study/graph.json: knowledge graph of the course from data.js and study/day-NN.json."""
import json, re, glob, os, collections
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(ROOT, "data.js"), encoding="utf-8").read()
titles = re.findall(r'\{ t: "([^"]+)", uc:', src)
summ = re.findall(r'\{ t: "[^"]+", uc: "[^"]+",\s*s: "([^"]+)"', src)
WEEKS = [(1, "Foundations", 1, 7), (2, "Patterns and multi-agent", 8, 14), (3, "Production engineering", 15, 22), (4, "Use case masterclass", 23, 28), (5, "Capstone", 29, 30)]
wk = lambda n: next(w[0] for w in WEEKS if w[2] <= n <= w[3])
days = {}
for f in sorted(glob.glob(os.path.join(ROOT, "study", "day-*.json"))):
    d = json.load(open(f, encoding="utf-8")); days[d["day"]] = d

def norm(t):
    t = re.sub(r"\s*\(.*?\)", "", t.lower()).strip()
    t = re.sub(r"[^a-z0-9 ^]+", " ", t); t = re.sub(r"\s+", " ", t).strip()
    return t
def stem(t): return t[:-1] if t.endswith("s") and not t.endswith("ss") and len(t) > 4 else t

# --- concepts from glossary and short noun-like flashcard fronts
concepts = {}
def add(term, d, day, kind):
    k = stem(norm(term))
    if not k: return
    c = concepts.setdefault(k, {"label": term.strip(), "defs": [], "kinds": set()})
    if not any(x["day"] == day for x in c["defs"]): c["defs"].append({"day": day, "def": d})
    c["kinds"].add(kind)
    if kind == "term" and c["label"] != term.strip() and day <= min(x["day"] for x in c["defs"]): c["label"] = term.strip()
for n, d in days.items():
    for g in d.get("glossary", []): add(g["term"], g["def"], n, "term")
    for fc in d.get("flashcards", []):
        f = fc["front"].strip()
        if "?" not in f and len(f.split()) <= 5 and not f.endswith(":"): add(f, fc["back"], n, "card")

# --- section text per day for mention scanning
def sec_texts(d):
    out = []
    for s in d["sections"]:
        t = " ".join(s.get("p", []) + s.get("bullets", []))
        if s.get("callout"): t += " " + s["callout"]["text"]
        out.append(t.lower())
    return out
texts = {n: sec_texts(d) for n, d in days.items()}
def pat(k):
    words = k.split()
    return re.compile(r"(?<![a-z0-9])" + r"[\s\-]+".join(re.escape(w) for w in words) + r"s?(?![a-z0-9])")
for k, c in concepts.items():
    c["pat"] = pat(k)
    for x in c["defs"]:
        cnt = [len(c["pat"].findall(t)) for t in texts.get(x["day"], [])]
        x["sec"] = int(max(range(len(cnt)), key=lambda i: cnt[i])) if cnt and max(cnt) > 0 else 0
        x["secTitle"] = days[x["day"]]["sections"][x["sec"]]["h"]
    c["defs"].sort(key=lambda x: x["day"])
    c["inprose"] = any(len(c["pat"].findall(t)) for x in c["defs"] for t in texts.get(x["day"], []))

nodes, links = [], []
for w in WEEKS: nodes.append({"id": f"w{w[0]}", "type": "week", "label": ("Week %d" % w[0]) if w[0] < 5 else "Capstone", "name": w[1], "week": w[0]})
for n in sorted(days): nodes.append({"id": f"d{n}", "type": "day", "label": str(n), "name": titles[n - 1], "day": n, "week": wk(n), "sum": summ[n - 1] if n - 1 < len(summ) else ""})
for w in WEEKS:
    for n in range(w[2], w[3] + 1): links.append({"s": f"w{w[0]}", "t": f"d{n}", "type": "contains"})
for n in range(1, 30): links.append({"s": f"d{n}", "t": f"d{n+1}", "type": "next"})

concepts = {k: c for k, c in concepts.items() if "term" in c["kinds"] or c["inprose"]}
cid = {}
for i, (k, c) in enumerate(sorted(concepts.items())):
    nid = f"c{i}"; cid[k] = nid
    first = c["defs"][0]["day"]
    nodes.append({"id": nid, "type": "concept", "label": c["label"], "week": wk(first), "day": first, "defs": c["defs"], "term": "term" in c["kinds"]})
    for x in c["defs"]: links.append({"s": nid, "t": f"d{x['day']}", "type": "defines", "sec": x["sec"]})

# related: concept name appears in another concept's definition
rel = set()
for k, c in concepts.items():
    if len(k) < 4: continue
    for k2, c2 in concepts.items():
        if k2 == k: continue
        if any(c["pat"].search(x["def"].lower()) for x in c2["defs"]): rel.add(tuple(sorted((cid[k], cid[k2]))))
for a, b in sorted(rel): links.append({"s": a, "t": b, "type": "related"})

# mentions: concept discussed in prose of days that do not define it (top 4 by count)
for k, c in concepts.items():
    if len(k) < 5: continue
    defd = {x["day"] for x in c["defs"]}; scores = []
    for n, ts in texts.items():
        if n in defd: continue
        cnt = [len(c["pat"].findall(t)) for t in ts]
        tot = sum(cnt)
        if tot >= 2 or (tot >= 1 and len(k) >= 9):
            scores.append((tot, n, int(max(range(len(cnt)), key=lambda i: cnt[i]))))
    for tot, n, sec in sorted(scores, reverse=True)[:4]:
        links.append({"s": cid[k], "t": f"d{n}", "type": "mentions", "sec": sec, "w": tot})

deg = collections.Counter()
for l in links:
    if l["type"] in ("defines", "mentions", "related"): deg[l["s"]] += 1; deg[l["t"]] += 1
for nd in nodes: nd["deg"] = deg[nd["id"]]
# day section titles for deep links
daysec = {n: [s["h"] for s in d["sections"]] for n, d in days.items()}
json.dump({"nodes": nodes, "links": links, "sections": daysec}, open(os.path.join(ROOT, "study", "graph.json"), "w"), ensure_ascii=False, separators=(",", ":"))
tc = collections.Counter(l["type"] for l in links); nc = collections.Counter(n["type"] for n in nodes)
print("nodes", dict(nc), "links", dict(tc), "bytes", os.path.getsize(os.path.join(ROOT, "study", "graph.json")))
