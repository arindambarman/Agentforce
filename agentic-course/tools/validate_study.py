#!/usr/bin/env python3
"""Validate study/day-NN.json files. Usage: validate_study.py [files...]  (default: all). Exit 1 on errors."""
import json, re, sys, glob, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TONES = {"teal","indigo","amber","rose","green","accent","neutral","plain","red"}
DT = {"flow","layers","compare","matrix","decision","sequence","bars"}

def titles():
    src = open(os.path.join(ROOT, "data.js"), encoding="utf-8").read()
    return re.findall(r'\{ t: "([^"]+)", uc:', src)

def words(d):
    t = d.get("hook","") + " "
    for s in d.get("sections", []):
        t += " ".join(s.get("p", [])) + " " + " ".join(s.get("bullets", [])) + " "
    return len(t.split())

def leaves(n):
    if "a" in n: return 1
    return leaves(n["yes"]) + leaves(n["no"])

def depth(n):
    return 0 if "a" in n else 1 + max(depth(n["yes"]), depth(n["no"]))

def check_diagram(g, i, err):
    p = f"diagrams[{i}]"
    t = g.get("type")
    if t not in DT: err.append(f"{p}: bad type {t}"); return
    if not g.get("title") or not g.get("caption"): err.append(f"{p}: needs title and caption")
    def tn(x, where):
        if x is not None and x not in TONES: err.append(f"{p}: bad tone {x} in {where}")
    if t == "flow":
        s = g.get("steps", [])
        if not 3 <= len(s) <= 8: err.append(f"{p}: flow needs 3-8 steps")
        for x in s:
            tn(x.get("tone"), "step")
            if len(x.get("label","")) > 28 or len(x.get("sub","")) > 40: err.append(f"{p}: step text too long: {x.get('label')}")
    elif t == "layers":
        s = g.get("layers", [])
        if not 3 <= len(s) <= 8: err.append(f"{p}: layers needs 3-8")
        for x in s: tn(x.get("tone"), "layer")
    elif t == "compare":
        c = g.get("columns", [])
        if not 2 <= len(c) <= 3: err.append(f"{p}: compare needs 2-3 columns")
        for col in c:
            tn(col.get("tone"), "col")
            if not 3 <= len(col.get("items", [])) <= 6: err.append(f"{p}: column items 3-6")
            for it in col.get("items", []):
                if len(it) > 90: err.append(f"{p}: item too long: {it[:30]}")
    elif t == "matrix":
        for k in ("xAxis","yAxis"):
            if not all(x in g.get(k, {}) for x in ("label","low","high")): err.append(f"{p}: {k} needs label/low/high")
        q = g.get("quadrants", {})
        for k in ("tl","tr","bl","br"):
            if k not in q or "title" not in q[k]: err.append(f"{p}: quadrant {k} missing")
            elif len(q[k].get("note","")) > 150: err.append(f"{p}: quadrant note too long")
        for pt in g.get("points", []):
            if not (0 <= pt.get("x", -1) <= 1 and 0 <= pt.get("y", -1) <= 1): err.append(f"{p}: point out of range")
    elif t == "decision":
        r = g.get("root")
        try:
            if leaves(r) > 5: err.append(f"{p}: more than 5 leaves")
            if depth(r) > 3: err.append(f"{p}: depth > 3")
        except Exception: err.append(f"{p}: malformed decision tree (every question needs yes and no)")
    elif t == "sequence":
        a, m = g.get("actors", []), g.get("messages", [])
        if not 2 <= len(a) <= 5: err.append(f"{p}: 2-5 actors")
        if not 4 <= len(m) <= 12: err.append(f"{p}: 4-12 messages")
        for x in m:
            if x.get("from") not in a or x.get("to") not in a: err.append(f"{p}: message actor not in actors: {x}")
            if len(x.get("text","")) > 44: err.append(f"{p}: message too long: {x.get('text')}")
    elif t == "bars":
        b = g.get("bars", [])
        if not 3 <= len(b) <= 7: err.append(f"{p}: 3-7 bars")
        if not g.get("illustrative") and not g.get("source"): err.append(f"{p}: bars need illustrative:true or source")
        for x in b:
            if not isinstance(x.get("value"), (int, float)): err.append(f"{p}: bar value must be number")

def validate(path, ts):
    err, warn = [], []
    try: d = json.load(open(path, encoding="utf-8"))
    except Exception as e: return [f"invalid JSON: {e}"], []
    m = re.search(r"day-(\d+)\.json", path); n = int(m.group(1))
    if d.get("day") != n: err.append(f"day field {d.get('day')} != {n}")
    if d.get("title") != ts[n-1]: err.append(f"title must equal data.js title: {ts[n-1]!r}")
    h = d.get("hook","")
    if not h or len(h) > 320: err.append("hook missing or > 320 chars")
    s = d.get("sections", [])
    if not 5 <= len(s) <= 7: err.append(f"sections: need 5-7, have {len(s)}")
    w = words(d)
    if not 1400 <= w <= 2800: err.append(f"word count {w} outside 1400-2800")
    D, Tb, C = d.get("diagrams", []), d.get("tables", []), d.get("code", [])
    if not 2 <= len(D) <= 3: err.append("diagrams: need 2-3")
    if not 1 <= len(Tb) <= 2: err.append("tables: need 1-2")
    if not 1 <= len(C) <= 2: err.append("code: need 1-2")
    for i, g in enumerate(D): check_diagram(g, i, err)
    used = {x.get("fig") for x in s if "fig" in x}
    for i in range(len(D)):
        if i not in used: err.append(f"diagrams[{i}] not referenced by any section fig")
    for k, arr in (("fig", D), ("table", Tb), ("code", C)):
        for x in s:
            if k in x and not (isinstance(x[k], int) and 0 <= x[k] < len(arr)): err.append(f"section {x.get('h')}: bad {k} index")
    for x in s:
        if not x.get("h") or not x.get("p"): err.append(f"section needs h and p: {x.get('h')}")
        for para in x.get("p", []):
            if not 25 <= len(para.split()) <= 180: warn.append(f"paragraph length {len(para.split())} in '{x.get('h')}'")
    for t in Tb:
        if not t.get("headers") or not t.get("rows") or any(len(r) != len(t["headers"]) for r in t["rows"]): err.append(f"table {t.get('title')}: ragged rows")
    for c in C:
        if c.get("lang") == "python":
            try: compile(c.get("code",""), c.get("title","code"), "exec")
            except SyntaxError as ex: err.append(f"python syntax error in {c.get('title')}: {ex}")
        L = len(c.get("code","").splitlines())
        if not 12 <= L <= 90: err.append(f"code {c.get('title')}: {L} lines")
    mm = d.get("mindmap")
    if not mm: err.append("mindmap missing")
    else:
        b = mm.get("branches", [])
        if not 4 <= len(b) <= 6: err.append("mindmap: 4-6 branches")
        if not 1 <= len(mm.get("center", [])) <= 2: err.append("mindmap center: 1-2 lines")
        for x in b:
            if not 3 <= len(x.get("k", [])) <= 4: err.append(f"mindmap branch {x.get('n')}: 3-4 leaves")
            if x.get("c") not in (1,2,3,4,5): err.append("mindmap c must be 1-5")
            if len(x.get("n","")) > 14 or any(len(k) > 22 for k in x.get("k", [])): err.append(f"mindmap text too long in {x.get('n')}")
    if len(d.get("pitfalls", [])) != 4: err.append("pitfalls: exactly 4")
    if not 4 <= len(d.get("review", [])) <= 6: err.append("review: 4-6")
    q = d.get("quiz", [])
    if len(q) != 5: err.append("quiz: exactly 5")
    for x in q:
        if len(x.get("options", [])) != 4 or x.get("answer") not in (0,1,2,3) or not x.get("why"): err.append(f"quiz malformed: {x.get('q','')[:40]}")
    if len({x.get("answer") for x in q}) < 3: warn.append("quiz answers not varied")
    if not 8 <= len(d.get("flashcards", [])) <= 10: err.append("flashcards: 8-10")
    if not 4 <= len(d.get("glossary", [])) <= 8: err.append("glossary: 4-8")
    if not 3 <= len(d.get("sources", [])) <= 6: err.append("sources: 3-6")
    blob = json.dumps(d, ensure_ascii=False)
    if "—" in blob: warn.append("contains em dash (style: avoid)")
    if re.search(r"https?://", blob): err.append("no URLs allowed")
    return err, warn

if __name__ == "__main__":
    ts = titles()
    files = sys.argv[1:] or sorted(glob.glob(os.path.join(ROOT, "study", "day-*.json")))
    bad = 0
    for f in files:
        e, w = validate(f, ts)
        print(("FAIL " if e else "ok   ") + os.path.basename(f) + (f"  words={words(json.load(open(f)))}" if not e or True else ""))
        for x in e: print("   ERROR:", x)
        for x in w: print("   warn: ", x)
        bad += bool(e)
    sys.exit(1 if bad else 0)
