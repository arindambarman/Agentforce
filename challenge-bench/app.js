(function () {
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const main = document.getElementById("main"), top = document.getElementById("top");
  const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } } };
  const LVL = { 1: ["Foundation", "var(--p6)"], 2: ["Advanced", "var(--p1)"], 3: ["Expert", "var(--p4)"] };
  const DIMCH = { "Control flow": [9, 10, 11], "Context and memory": [4, 7], "Tools and permissions": [5, 6, 16], "Safety and oversight": [16, 17], "Evaluation and operations": [12, 13, 14, 15, 18] };
  const STAGES = [["", "Brief"], ["design", "Design"], ["solution", "Solution"], ["twists", "Twists"], ["check", "Self-check"]];
  let C = [], byId = {}, seq = 0;
  const cv = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const st = () => ls.get("cb-state", {}), save = (s) => ls.set("cb-state", s), get = (id) => st()[id] || {};
  const put = (id, o) => { const s = st(); s[id] = { ...(s[id] || {}), ...o }; save(s); };
  const score = (c) => { const g = get(c.id); if (!g.locked) return null; return c.design.reduce((a, d, i) => a + ({ best: 2, ok: 1, poor: 0 })[(d.options[(g.pick || {})[i]] || {}).fit || "poor"], 0); };
  const pcOf = (c) => LVL[c.difficulty][1];

  function initMermaid() {
    window.mermaid.initialize({ startOnLoad: false, securityLevel: "loose", theme: "base", themeVariables: { fontFamily: "Archivo, Helvetica, Arial, sans-serif", fontSize: "15px", background: cv("--surface"), primaryColor: cv("--s2"), primaryTextColor: cv("--ink"), primaryBorderColor: cv("--accent"), lineColor: cv("--mu"), secondaryColor: cv("--surface"), tertiaryColor: cv("--surface"), noteBkgColor: cv("--s2"), noteTextColor: cv("--ink"), actorBkg: cv("--s2"), actorBorder: cv("--accent"), actorTextColor: cv("--ink"), signalColor: cv("--mu"), signalTextColor: cv("--ink"), labelBoxBkgColor: cv("--s2"), clusterBkg: cv("--surface"), clusterBorder: cv("--ln"), edgeLabelBackground: cv("--surface"), cScale0: cv("--p1"), cScale1: cv("--p2"), cScale2: cv("--p3"), cScale3: cv("--p4"), cScale4: cv("--p5"), cScale5: cv("--p6"), cScaleLabel0: "#fff", cScaleLabel1: "#fff", cScaleLabel2: "#fff", cScaleLabel3: "#fff", cScaleLabel4: "#fff", cScaleLabel5: "#fff", quadrant1Fill: cv("--s2"), quadrant2Fill: cv("--surface"), quadrant3Fill: cv("--s2"), quadrant4Fill: cv("--surface"), quadrantPointFill: cv("--accent"), quadrantTitleFill: cv("--ink"), quadrantXAxisTextFill: cv("--mu"), quadrantYAxisTextFill: cv("--mu"), quadrantInternalBorderStrokeFill: cv("--ln"), quadrantExternalBorderStrokeFill: cv("--ln"), quadrantQuadrantTextFill: cv("--mu"), quadrantPointTextFill: cv("--ink") }, flowchart: { htmlLabels: true, useMaxWidth: false, curve: "basis", padding: 14 }, sequence: { useMaxWidth: false }, timeline: { useMaxWidth: false }, journey: { useMaxWidth: false } });
  }
  function header(crumb, color) {
    top.style.setProperty("--pc", color || "var(--accent)");
    top.innerHTML = `<a class="brand" href="#home"><i></i>Challenge Bench</a><span class="crumb">${crumb || ""}</span><span class="sp"></span><button id="th" type="button">Theme</button>`;
    document.getElementById("th").onclick = () => { const d = document.documentElement.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); document.documentElement.setAttribute("data-theme", d === "dark" ? "light" : "dark"); initMermaid(); route(); };
  }

  // ------------------------------------------------------------ home
  function home() {
    const s = st(), done = C.filter((c) => s[c.id] && s[c.id].locked), tot = done.reduce((a, c) => a + score(c), 0);
    const dims = Object.keys(DIMCH), dstat = dims.map((d, i) => { const n = done.length; const best = done.filter((c) => { const g = s[c.id]; return c.design[i].options[(g.pick || {})[i]] && c.design[i].options[g.pick[i]].fit === "best"; }).length; return { d, n, best }; });
    const domains = [...new Set(C.map((c) => c.domain))].sort(), F = window.__f || { lvl: 0, dom: "" };
    const list = C.filter((c) => (!F.lvl || c.difficulty === F.lvl) && (!F.dom || c.domain === F.dom));
    return `<div class="home"><section class="hero"><div class="eb">The next level</div><h1>Agentic <em>Challenge</em> Bench</h1><p>${C.length} hard problems from real-world settings. Read the brief, commit to a design on five dimensions, then see the reference solution as diagrams, flows and analysis, face the twist rounds and grade yourself against a rubric.</p><div class="btns"><a class="btn p" href="#${(C.find((c) => !(s[c.id] || {}).locked) || C[0]).id}">${done.length ? "Next challenge" : "Start with a challenge"}</a></div></section>
    ${done.length ? `<section class="hsec"><h2>Your skill profile</h2><p class="lead">${done.length} challenge${done.length > 1 ? "s" : ""} done, design score ${tot} of ${done.length * 10}. Share of best-supported choices per dimension:</p><div class="skills">${dstat.map((x) => `<div class="sk"><b>${x.d}</b><div class="bar"><i style="width:${x.n ? (x.best / x.n) * 100 : 0}%"></i></div><small>${x.best} of ${x.n} · read Ch ${DIMCH[x.d].join(", ")}</small></div>`).join("")}</div></section>` : ""}
    <section class="hsec"><h2>The challenges</h2><div class="fbar"><span class="chip ${!F.lvl ? "on" : ""}" data-l="0">All levels</span>${[1, 2, 3].map((l) => `<span class="chip ${F.lvl === l ? "on" : ""}" data-l="${l}">${LVL[l][0]}</span>`).join("")}<select id="fd" aria-label="Domain"><option value="">All domains</option>${domains.map((d) => `<option ${F.dom === d ? "selected" : ""}>${esc(d)}</option>`).join("")}</select></div><div class="jgrid">${list.map((c) => { const sc = score(c); return `<a class="ccard" style="--pc:${pcOf(c)}" href="#${c.id}"><span class="n">${c.id.toUpperCase()} · <span class="lvl" style="--c:${pcOf(c)}">${LVL[c.difficulty][0]}</span></span><h3>${esc(c.title)}</h3><span class="dm">${esc(c.domain)}</span><div class="meta">${c.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div><span class="stat">${sc == null ? "Not attempted" : "Design score " + sc + " of 10"}</span></a>`; }).join("")}</div></section>
    <div class="note"><b>Status.</b> Scenarios are composites of patterns from the book, not real events; numbers are illustrative. Reference solutions are one defensible design, not the only one. They were drafted with AI assistance and reviewed by further AI passes; a domain expert should check them before they inform decisions.</div></div>`;
  }

  // ------------------------------------------------------------ challenge
  function stages(c, cur) {
    const g = get(c.id), has = { "": 1, design: g.locked, solution: g.locked, twists: g.twistsSeen, check: g.rubric && g.rubric.some(Boolean) };
    return `<div class="stages">${STAGES.map(([k, n], i) => `<a class="${k === cur ? "cur" : has[k] ? "dn" : ""}" href="#${c.id}${k ? "-" + k : ""}">${i + 1}. ${n}</a>`).join("")}</div>`;
  }
  function head(c, cur) { return `<div class="cv" style="--pc:${pcOf(c)}"><span class="tag">${c.id.toUpperCase()}</span> <span class="lvl" style="--c:${pcOf(c)}">${LVL[c.difficulty][0]}</span> <span class="tag">${esc(c.domain)}</span><h1>${esc(c.title)}</h1><div class="tags">${c.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}<span class="tag">Book: ${c.chapters.map((n) => "Ch " + n).join(", ")}</span></div>${stages(c, cur)}`; }
  const nextC = (c) => C[C.findIndex((x) => x.id === c.id) + 1];
  function brief(c) {
    const b = c.brief;
    return `${head(c, "")}<div class="two"><div><div class="goal"><small>The goal</small>${esc(b.goal)}</div><div class="card"><h2>The situation</h2><p>${esc(b.situation)}</p><h3>What the agent can reach</h3><ul>${b.systems.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div><div class="card"><h2>Hard constraints</h2><ul>${b.constraints.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><h3>Definition of success (illustrative)</h3>${b.success.map((x) => `<div class="crit">${esc(x)}</div>`).join("")}</div></div><div><div class="card"><h2>Tempting designs that fail</h2>${b.traps.map((x) => `<div class="trap">${esc(x)}</div>`).join("")}</div><div class="card"><h2>Think before you design</h2><ul>${c.think.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><h3>Your notes</h3><textarea class="notes" id="notes" placeholder="Sketch your approach here. It stays in this browser.">${esc(get(c.id).notes || "")}</textarea><div class="nav"><a class="btn p" href="#${c.id}-design">Commit to a design</a></div></div></div></div></div>`;
  }
  function design(c) {
    const g = get(c.id), pick = g.pick || {}, locked = g.locked;
    return `${head(c, "design")}<div class="card"><p>Choose one option per dimension. You can change them until you lock your design. Then the reference solution unlocks and your choices are compared with it.</p>${c.design.map((d, i) => `<div class="dim"><h3>${i + 1}. ${esc(d.dim)}</h3><p class="q">${esc(d.q)}</p>${d.options.map((o, k) => `<button class="opt ${pick[i] === k ? "sel" : ""}" data-d="${i}" data-o="${k}" ${locked ? "disabled" : ""}>${esc(o.label)}</button>`).join("")}</div>`).join("")}<div class="nav"><button class="btn p" id="lock" ${locked || Object.keys(pick).length < 5 ? "disabled" : ""}>${locked ? "Design locked" : "Lock my design and see the solution"}</button>${locked ? `<a class="btn" href="#${c.id}-solution">Go to the solution</a><button class="btn" id="redo">Redo this design</button>` : ""}<span id="dh" class="meta">${Object.keys(pick).length} of 5 chosen</span></div></div></div>`;
  }
  function pan(canvas, inner) {
    const svg = inner.querySelector("svg"); if (!svg) return null;
    const vb = svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width ? [svg.viewBox.baseVal.width, svg.viewBox.baseVal.height] : [svg.getBoundingClientRect().width, svg.getBoundingClientRect().height];
    svg.setAttribute("width", vb[0]); svg.setAttribute("height", vb[1]); svg.style.maxWidth = "none";
    let k = 1, x = 0, y = 0; const apply = () => (inner.style.transform = `translate(${x}px,${y}px) scale(${k})`);
    const fit = () => { const w = canvas.clientWidth, h = canvas.clientHeight; k = Math.min((w - 24) / vb[0], (h - 24) / vb[1], 2); x = (w - vb[0] * k) / 2; y = (h - vb[1] * k) / 2; apply(); };
    const zoom = (f, cx, cy) => { const nk = Math.max(0.15, Math.min(6, k * f)); cx = cx == null ? canvas.clientWidth / 2 : cx; cy = cy == null ? canvas.clientHeight / 2 : cy; x = cx - ((cx - x) / k) * nk; y = cy - ((cy - y) / k) * nk; k = nk; apply(); };
    let d = null; canvas.onpointerdown = (e) => { d = [e.clientX, e.clientY, x, y]; canvas.setPointerCapture(e.pointerId); canvas.classList.add("drag"); };
    canvas.onpointermove = (e) => { if (!d) return; x = d[2] + e.clientX - d[0]; y = d[3] + e.clientY - d[1]; apply(); };
    canvas.onpointerup = canvas.onpointercancel = () => { d = null; canvas.classList.remove("drag"); };
    canvas.onwheel = (e) => { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); const r = canvas.getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top); };
    fit(); return { fit, zoom };
  }
  function solution(c) {
    const g = get(c.id), s = c.solution, sc = score(c);
    if (!g.locked) return `${head(c, "solution")}<div class="card"><h2>Commit first</h2><p>The solution is more useful after you have committed to your own design. Reading it first turns the exercise into recognition rather than recall.</p><div class="nav"><a class="btn p" href="#${c.id}-design">Make my design choices</a><button class="btn" id="peek">Show the solution anyway</button></div></div></div>`;
    const cmp = c.design.map((d, i) => { const pk = (g.pick || {})[i], mine = d.options[pk], best = d.options.find((o) => o.fit === "best"); return `<div class="dim"><h3>${i + 1}. ${esc(d.dim)}</h3><p class="q">${esc(d.q)}</p>${d.options.map((o, k) => `<div class="opt ${o.fit === "best" ? "best" : ""} ${k === pk ? "sel " + o.fit : ""}"><span class="fb ${o.fit}">${o.fit === "best" ? "Best supported" : o.fit === "ok" ? "Workable" : "Weak"}</span>${k === pk ? `<span class="fb you">Your pick</span>` : ""}${esc(o.label)}<span class="why">${esc(o.why)}</span></div>`).join("")}</div>`; }).join("");
    return `${head(c, "solution")}${sc == null ? "" : `<div class="score"><b>${sc}/10</b><p>Design score: 2 points for each best-supported choice, 1 for a workable one. Compare your picks below, then study how the reference design fits together. ${sc >= 8 ? "A strong design." : sc >= 5 ? "A reasonable design with gaps." : "Several choices would hurt in production; the explanations show why."}</p></div>`}<div class="card"><h2>The core idea</h2><p>${esc(s.summary)}</p></div><div class="card"><h2>Reference solution, in four views</h2><div class="tabs" id="tabs">${s.views.map((v, i) => `<button class="${i ? "" : "on"}" data-v="${i}">${esc(v.title)}</button>`).join("")}</div><div class="stage"><div class="sh"><h2 id="vt"></h2><div class="zbtn"><button id="zo" aria-label="Zoom out">−</button><button id="zi" aria-label="Zoom in">+</button><button id="zf" aria-label="Fit">⤢</button></div></div><div class="canvas" id="cvs"><div class="inner" id="inner"></div></div><div class="vnotes" id="vn"></div></div></div>
    <div class="card"><h2>Decisions and what was rejected</h2><div class="twrap"><table class="tw"><thead><tr><th>Decision</th><th>Choice</th><th>Because</th><th>Rejected</th></tr></thead><tbody>${s.decisions.map((d) => `<tr><td>${esc(d.decision)}</td><td>${esc(d.choice)}</td><td>${esc(d.because)}</td><td>${esc(d.rejected)}</td></tr>`).join("")}</tbody></table></div></div>
    <div class="card"><h2>Why it works</h2>${s.analysis.why.map((w) => `<p><b>${esc(w.t)}.</b> ${esc(w.d)}</p>`).join("")}<h3>Risks and how you would notice</h3><div class="twrap"><table class="tw"><thead><tr><th>Risk</th><th>Signal</th><th>Mitigation</th></tr></thead><tbody>${s.analysis.risks.map((r) => `<tr><td>${esc(r.risk)}</td><td>${esc(r.signal)}</td><td>${esc(r.mitigation)}</td></tr>`).join("")}</tbody></table></div><h3>Metrics (targets illustrative)</h3><div class="twrap"><table class="tw"><thead><tr><th>Metric</th><th>Target</th><th>How measured</th></tr></thead><tbody>${s.analysis.metrics.map((r) => `<tr><td>${esc(r.metric)}</td><td>${esc(r.target)}</td><td>${esc(r.how)}</td></tr>`).join("")}</tbody></table></div><h3>Cost and latency</h3><p>${esc(s.analysis.cost)}</p><h3>Rollout</h3><div class="phases">${s.analysis.rollout.map((r, i) => `<div><b>${i + 1}. ${esc(r.phase)}</b>${esc(r.scope)}<em>Exit: ${esc(r.exit)}</em></div>`).join("")}</div></div>
    <div class="card"><h2>Your design, dimension by dimension</h2>${cmp}</div><div class="nav"><a class="btn p" href="#${c.id}-twists">Face the twists</a></div></div>`;
  }
  async function drawView(c, i) {
    const v = c.solution.views[i], inner = document.getElementById("inner"), cvs = document.getElementById("cvs"); if (!inner) return;
    document.getElementById("vt").textContent = v.title; document.getElementById("vn").textContent = v.notes;
    try { const r = await window.mermaid.render("m" + ++seq, v.diagram); inner.innerHTML = r.svg; } catch (e) { inner.innerHTML = `<p style="padding:20px;color:var(--bad)">This diagram could not be drawn.</p>`; return; }
    const p = pan(cvs, inner); if (!p) return; const b = (id, f) => { const el = document.getElementById(id); if (el) el.onclick = f; }; b("zi", () => p.zoom(1.25)); b("zo", () => p.zoom(0.8)); b("zf", p.fit);
  }
  function twists(c) {
    const g = get(c.id), tw = g.tw || {};
    return `${head(c, "twists")}<div class="card"><p>A design is only as good as its ability to absorb change. For each twist, write what you would change before you open the answer.</p></div>${c.solution.twists.map((t, i) => `<div class="twist"><div class="tq"><small>Twist ${i + 1} · Chapter ${t.chapter}</small>${esc(t.change)}</div><textarea data-t="${i}" placeholder="What would you change?">${esc(tw[i] || "")}</textarea><div style="padding:0 18px 14px"><button class="btn" data-r="${i}">Show the adaptation</button></div><div class="ta" data-a="${i}" hidden>${esc(t.adaptation)}</div></div>`).join("")}<div class="nav"><a class="btn p" href="#${c.id}-check">Self-check against the rubric</a></div></div>`;
  }
  function check(c) {
    const g = get(c.id), rb = g.rubric || [], n = rb.filter(Boolean).length, nx = nextC(c);
    return `${head(c, "check")}<div class="card"><h2>Rubric</h2><p>Tick every statement your own answer satisfied, honestly. Anything unticked is where to read next.</p>${c.solution.rubric.map((r, i) => `<label class="rub"><input type="checkbox" data-k="${i}" ${rb[i] ? "checked" : ""}><span>${esc(r)}</span></label>`).join("")}<p class="meta" id="rs">${n} of 8 satisfied</p></div><div class="card"><h2>Carry this into your system</h2><ul>${c.carry.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><p>Read next in the book: ${c.chapters.map((n) => "Chapter " + n).join(", ")}.</p><div class="nav">${nx ? `<a class="btn p" href="#${nx.id}">Next challenge: ${esc(nx.title)}</a>` : ""}<a class="btn" href="#home">All challenges</a></div></div></div>`;
  }

  // ------------------------------------------------------------ router
  function route() {
    if (!C.length) return; const h = location.hash.slice(1) || "home", m = /^(c\d+)(?:-(design|solution|twists|check))?$/.exec(h);
    if (m && byId[m[1]]) {
      const c = byId[m[1]], stg = m[2] || ""; header(`<span style="color:${pcOf(c)}">●</span> ${c.id.toUpperCase()} · ${esc(c.title)}`, pcOf(c)); document.title = c.title + " · Challenge Bench";
      main.innerHTML = { "": brief, design, solution, twists, check }[stg](c); window.scrollTo(0, 0); window.__ready = Promise.resolve();
      const $ = (s) => document.querySelector(s);
      if (stg === "") $("#notes").oninput = (e) => put(c.id, { notes: e.target.value });
      if (stg === "design") { document.querySelectorAll(".opt").forEach((b) => (b.onclick = () => { const g = get(c.id), pk = { ...(g.pick || {}) }; pk[+b.dataset.d] = +b.dataset.o; put(c.id, { pick: pk }); route(); })); const lk = $("#lock"); if (lk) lk.onclick = () => { put(c.id, { locked: true }); location.hash = `#${c.id}-solution`; }; const rd = $("#redo"); if (rd) rd.onclick = () => { put(c.id, { locked: false, pick: {} }); route(); }; }
      if (stg === "solution") { const pk = $("#peek"); if (pk) pk.onclick = () => { put(c.id, { locked: true, pick: {} }); route(); }; if ($("#tabs")) { document.querySelectorAll("#tabs button").forEach((b) => (b.onclick = () => { document.querySelectorAll("#tabs button").forEach((x) => x.classList.toggle("on", x === b)); drawView(c, +b.dataset.v); })); window.__ready = drawView(c, 0); } }
      if (stg === "twists") { put(c.id, { twistsSeen: true }); document.querySelectorAll("textarea[data-t]").forEach((t) => (t.oninput = () => { const tw = { ...(get(c.id).tw || {}) }; tw[t.dataset.t] = t.value; put(c.id, { tw }); })); document.querySelectorAll("[data-r]").forEach((b) => (b.onclick = () => { document.querySelector(`[data-a="${b.dataset.r}"]`).hidden = false; b.hidden = true; })); }
      if (stg === "check") document.querySelectorAll("input[data-k]").forEach((i) => (i.onchange = () => { const rb = (get(c.id).rubric || []).slice(); rb[+i.dataset.k] = i.checked; put(c.id, { rubric: rb }); $("#rs").textContent = rb.filter(Boolean).length + " of 8 satisfied"; }));
      return;
    }
    header("", 0); document.title = "Agentic Challenge Bench"; main.innerHTML = home(); window.__ready = Promise.resolve();
    document.querySelectorAll(".chip").forEach((c) => (c.onclick = () => { window.__f = { ...(window.__f || { dom: "" }), lvl: +c.dataset.l }; route(); })); const fd = document.getElementById("fd"); if (fd) fd.onchange = () => { window.__f = { ...(window.__f || { lvl: 0 }), dom: fd.value }; route(); };
  }
  fetch("data/challenges.json").then((r) => r.json()).then((d) => { C = d.challenges; C.forEach((c) => (byId[c.id] = c)); initMermaid(); route(); }).catch(() => (main.innerHTML = `<div class="home"><p>The challenge data could not be loaded.</p></div>`));
  window.addEventListener("hashchange", route);
})();
