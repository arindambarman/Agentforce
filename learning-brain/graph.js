/* Force-directed knowledge graph of the human learning system. Dependency-free.
   BrainGraph.init(G, opts): G = data/graph.json, opts = { journey, focus }. */
(function () {
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const NS = "http://www.w3.org/2000/svg";
  const col = (t) => `var(--k${t})`;
  const THEME_IDX = { A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8, I: 9, J: 10 };
  const themeCol = (id) => `var(--k${THEME_IDX[id] || 10})`;
  const EV = ["established", "strong", "emerging", "contested", "myth"];
  const EVD = { established: "Textbook consensus", strong: "Replicated and broadly accepted", emerging: "Promising or mixed evidence", contested: "Active scientific dispute", myth: "Popular belief the evidence does not support" };
  const LT = ["part_of", "supports", "impairs", "requires", "exploits", "debunks", "analog_of", "precedes"];
  const LTN = { part_of: "Part of", supports: "Supports", impairs: "Impairs", requires: "Requires", exploits: "Exploits", debunks: "Debunks", analog_of: "Agentic analog", precedes: "Comes before" };
  const SHORT = { part_of: "part of", supports: "supports", impairs: "impairs", requires: "requires", exploits: "exploits", debunks: "debunks", analog_of: "analog", precedes: "then" };
  const phrase = (l, a, b) => ({ part_of: `${a} is part of ${b}`, supports: `${a} supports ${b}`, impairs: `${a} impairs ${b}`, requires: `${a} requires ${b}`, exploits: `${a} exploits ${b}`, debunks: `${a} is contradicted by ${b}`, analog_of: `${a} has a rough agentic counterpart in ${b}`, precedes: `${a} comes before ${b}` }[l.type]);
  const GROUPS = { part_of: ["Is part of", "Has as parts"], supports: ["Supports", "Supported by"], impairs: ["Impairs", "Impaired by"], requires: ["Requires", "Needed by"], exploits: ["Strategies and mechanisms it exploits", "Strategies that exploit it"], debunks: ["Contradicted by", "Myths it contradicts"], analog_of: ["Agentic analog", "Human counterpart"], precedes: ["Leads to", "Comes after"] };
  const TL = { direct: ["Directly trainable", "#059669", "Learner behaviour or skill that content and practice can build directly."], indirect: ["Indirectly influenced", "#0284c7", "Shifted through other elements or conditions rather than targeted itself."], state: ["Momentary state", "#d97706", "A short-lived condition that design can nudge but not lock in."], structural: ["Structural, not a content lever", "#64748b", "Brain structure or mechanism that training content cannot directly manipulate."], myth: ["Myth", "#dc2626", "A belief to correct, not a process to train."], analog: ["Agentic analog", "#7c3aed", "A design lever in agent systems, not a human trait."] };
  const SC = { high: 3, medium: 2, low: 1 };
  function effBy(G) { const m = {}; (G.approaches || []).forEach((a) => a.effects.forEach((e) => (m[e.node] = m[e.node] || []).push({ a, e }))); return m; }
  function trainBox(G, n, link) {
    const t = (G.trainability || {})[n.id]; if (!t) return "";
    const L = TL[t.level] || TL.indirect, list = (effBy(G)[n.id] || []).slice().sort((x, y) => (x.e.direction === "may_impair") - (y.e.direction === "may_impair") || SC[y.e.strength] - SC[x.e.strength]);
    let h = `<div class="trainbox"><h4>Can training influence this?</h4><div><span class="lvl" style="--lc:${L[1]}">${esc(L[0])}</span></div><p>${esc(t.note)}</p>`;
    if (list.length) h += `<h4>Approaches that influence it · ${list.length}</h4>` + list.map(({ a, e }) => { const bad = e.direction === "may_impair"; return `<div class="rrow"><div>${link ? `<a class="pchip" href="#train-${a.id}">${esc(a.name)}</a>` : `<button class="pchip" data-ap="${a.id}">${esc(a.name)}</button>`}<span class="rrel${bad ? " bad" : ""}">${bad ? "may impair" : e.strength}</span></div><p>${esc(e.how)}</p></div>`; }).join("");
    else h += `<p class="sub">No approach in the library is mapped to this element.</p>`;
    return h + `</div>`;
  }
  const AGENT_URL = "https://claude.ai/artifact/DeK3B2Z4h1BKJ7Nb7avd96", XT = { analog: "Analog", design_lever: "Design lever", contrast: "Contrast" };
  function xmapBox(G, n) {
    const ps = (G.xmap || []).filter((p) => p.human === n.id); if (!ps.length) return "";
    return `<div class="bridgebox xm"><b>Agentic parallels · ${ps.length}</b><span class="sub">From the shared concept map. Opens the agentic course in a new tab.</span>${ps.map((p) => `<div class="xrow"><div><a class="pchip" target="_blank" rel="noopener" href="${AGENT_URL}#el-${p.agent}">${esc(p.agent_label)}</a><span class="rrel">${XT[p.type]}</span><span class="m">${p.strength}</span> <a target="_blank" rel="noopener" href="${AGENT_URL}#day-${p.agent_day}-study">Day ${p.agent_day} study guide</a></div><p>${esc(p.mapping)}</p><p class="sub"><b>Design takeaway:</b> ${esc(p.design_takeaway)}</p><p class="sub"><b>Where it breaks:</b> ${esc(p.breaks)}</p></div>`).join("")}</div>`;
  }
  window.BG = { xmapBox, AGENT_URL, esc, themeCol, EV, EVD, LTN, SHORT, phrase, GROUPS, LT, TL, SC, effBy, trainBox };

  window.BrainGraph = { init };
  function init(G, opts) {
    opts = opts || {};
    const host = document.getElementById("gapp"), svg = document.getElementById("gsvg"), panel = document.getElementById("gpanel");
    if (!svg) return null;
    const token = (window.__gtoken = (window.__gtoken || 0) + 1);
    const alive = () => token === window.__gtoken && document.getElementById("gsvg") === svg;
    const nodes = G.nodes.map((n) => ({ ...n })), byId = {}; nodes.forEach((n) => (byId[n.id] = n));
    const links = G.links.map((l, i) => ({ ...l, i, a: byId[l.s], b: byId[l.t] })).filter((l) => l.a && l.b);
    const adj = {}; nodes.forEach((n) => (adj[n.id] = [])); links.forEach((l) => { adj[l.s].push(l); adj[l.t].push(l); });
    const other = (l, n) => (l.a === n ? l.b : l.a);
    const themeName = (id) => (G.themes.find((t) => t.id === id) || {}).name || "";
    const state = { q: "", themes: new Set(G.themes.map((t) => t.id)), types: new Set(LT), evs: new Set(EV), isolate: false, labels: true };
    const sel = new Set(); let active = null, hover = null, emph = null, typeFocus = null, isoSet = null;
    const journey = opts.journey || null; let jstep = -1;
    const APS = G.approaches || [], TR = G.trainability || {}, apById = {}; APS.forEach((a) => (apById[a.id] = a));
    state.lens = opts.lens || "themes"; state.ap = new Set(opts.ap || []); state.lv = new Set(Object.keys(TL));
    function computeInf() {
      nodes.forEach((n) => { n._i = 0; n._bad = false; });
      if (state.lens === "approach") APS.filter((a) => state.ap.has(a.id)).forEach((a) => a.effects.forEach((e) => { const n = byId[e.node]; if (!n) return; if (e.direction === "may_impair") n._bad = true; else n._i = Math.max(n._i, SC[e.strength]); }));
    }

    // ---- layout
    const ids = G.themes.map((t) => t.id), ang = (i) => (i / ids.length) * Math.PI * 2 - Math.PI / 2;
    const anchor = {}; ids.forEach((id, i) => (anchor[id] = { x: Math.cos(ang(i)) * 430, y: Math.sin(ang(i)) * 330 }));
    let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
    nodes.forEach((n) => { const a = anchor[n.theme]; n.x = a.x + rnd() * 200; n.y = a.y + rnd() * 200; n.vx = 0; n.vy = 0; n.r = 7 + Math.min(n.deg, 14) * 0.75; });
    function tick(alpha, pinned) {
      for (let i = 0; i < nodes.length; i++) { const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) { const b = nodes[j]; let dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy; if (d2 > 160000) continue; if (d2 < 1) { dx = rnd(); dy = rnd(); d2 = 1; } const d = Math.sqrt(d2), f = (2200 / d2) * alpha, min = a.r + b.r + 22, c = d < min ? (min - d) * 0.5 * alpha : 0; const fx = (dx / d) * (f + c), fy = (dy / d) * (f + c); a.vx += fx; a.vy += fy; b.vx -= fx; b.vy -= fy; } }
      links.forEach((l) => { const same = l.a.theme === l.b.theme, len = same ? 80 : 190, k = same ? 0.05 : 0.014, dx = l.b.x - l.a.x, dy = l.b.y - l.a.y, d = Math.sqrt(dx * dx + dy * dy) || 1, f = (d - len) * k * alpha; l.a.vx += (dx / d) * f; l.a.vy += (dy / d) * f; l.b.vx -= (dx / d) * f; l.b.vy -= (dy / d) * f; });
      nodes.forEach((n) => { const an = anchor[n.theme]; n.vx += (an.x - n.x) * 0.028 * alpha - n.x * 0.002 * alpha; n.vy += (an.y - n.y) * 0.028 * alpha - n.y * 0.002 * alpha; if (n === pinned) { n.vx = 0; n.vy = 0; return; } n.vx *= 0.62; n.vy *= 0.62; n.x += n.vx; n.y += n.vy; });
    }
    for (let it = 0; it < 420; it++) tick(Math.max(0.05, 1 - it / 380));

    // ---- svg elements
    const el = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a || {}) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
    svg.innerHTML = `<defs><marker id="garr" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="9" markerHeight="9" orient="auto"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>`;
    const vp = el("g", {}, svg), lg = el("g", {}, vp), jg = el("g", {}, vp), ng = el("g", {}, vp), tg = el("g", {}, vp);
    links.forEach((l) => { l.el = el("line", { class: "gl gl-" + l.type, "marker-end": "url(#garr)", style: "color:var(--muted)" }, lg); l.lbl = el("text", { class: "gel", "text-anchor": "middle" }, tg); l.lbl.textContent = SHORT[l.type]; l.lbl.style.display = "none"; });
    nodes.forEach((n) => {
      const g = el("g", { class: "gn " + (n.evidence === "contested" || n.evidence === "myth" ? n.evidence : ""), style: `--wc:${themeCol(n.theme)}`, tabindex: 0, role: "button", "aria-label": n.label }, ng);
      el("circle", { r: n.r }, g); const t = el("text", { y: n.r + 12, "text-anchor": "middle" }, g); t.textContent = n.label; g.__n = n; n.el = g;
    });
    const jlines = [], jbadges = [];

    // ---- state helpers
    const matches = (n) => state.q && (n.label + " " + (n.terms || []).join(" ")).toLowerCase().includes(state.q.toLowerCase());
    function neighborsOf(n, set, only) { set.add(n.id); adj[n.id].forEach((l) => { if (state.types.has(l.type) && (!only || l.type === only)) { set.add(l.s); set.add(l.t); } }); }
    const nodeVisible = (n) => state.themes.has(n.theme) && state.evs.has(n.evidence) && (!isoSet || isoSet.has(n.id));
    const linkVisible = (l) => state.types.has(l.type) && nodeVisible(l.a) && nodeVisible(l.b);
    function computeIso() { isoSet = null; if (state.isolate && sel.size) { isoSet = new Set(); sel.forEach((id) => neighborsOf(byId[id], isoSet, typeFocus)); } }
    const jIds = journey ? journey.steps.map((s) => s.id) : [];

    let view = { x: 0, y: 0, k: 1 }, SW = 900, SH = 600, moved = false;
    const apply = () => vp.setAttribute("transform", `translate(${view.x} ${view.y}) scale(${view.k})`);
    function size() { const r = svg.getBoundingClientRect(); SW = Math.max(300, r.width); SH = Math.max(300, r.height); svg.setAttribute("viewBox", `0 0 ${SW} ${SH}`); }
    function fitNodes(list, pad) {
      size(); if (!list.length) return; const xs = list.map((n) => n.x).sort((a, b) => a - b), ys = list.map((n) => n.y).sort((a, b) => a - b);
      const x0 = xs[0] - 40, x1 = xs[xs.length - 1] + 40, y0 = ys[0] - 40, y1 = ys[ys.length - 1] + 50, k = Math.max(0.3, Math.min((SW - (pad || 30)) / (x1 - x0), (SH - (pad || 30)) / (y1 - y0), 2.2));
      view = { k, x: SW / 2 - ((x0 + x1) / 2) * k, y: SH / 2 - ((y0 + y1) / 2) * k }; apply(); refresh();
    }
    const visNodes = () => nodes.filter(nodeVisible);
    const fit = () => fitNodes(journey ? jIds.map((i) => byId[i]) : visNodes());

    function refresh() {
      const focus = hover ? [hover] : [...sel].map((id) => byId[id]), near = new Set(), tf = hover ? null : typeFocus; focus.forEach((f) => neighborsOf(f, near, tf));
      const hasFocus = focus.length > 0, showAll = view.k >= 1.25 && !hasFocus && !state.q, topLabel = (n) => n.deg >= 9;
      nodes.forEach((n) => {
        const vis = nodeVisible(n); n.el.style.display = vis ? "" : "none"; n.el.setAttribute("transform", `translate(${n.x} ${n.y})`);
        let dim = (hasFocus && !near.has(n.id)) || (!!state.q && !matches(n) && !(hasFocus && near.has(n.id)));
        if (journey) dim = !jIds.includes(n.id);
        n.el.classList.toggle("dim", !!dim); n.el.classList.toggle("sel", sel.has(n.id)); n.el.classList.toggle("hit", matches(n));
        n.el.classList.toggle("jn", !!journey && jIds.includes(n.id));
        const lensOn = state.lens !== "themes" && !journey; n.el.classList.toggle("lens", lensOn);
        if (lensOn) { let v; if (state.lens === "approach") v = n._i ? String(n._i) : n._bad ? "x" : "0"; else { const lv = (TR[n.id] || {}).level; v = lv && state.lv.has(lv) ? lv : "0"; } n.el.setAttribute("data-inf", v); if (n._bad && n._i) n.el.setAttribute("data-bad", "1"); else n.el.removeAttribute("data-bad"); } else { n.el.removeAttribute("data-inf"); n.el.removeAttribute("data-bad"); }
        const em = emph && (n === emph.a || n === emph.b); n.el.classList.toggle("emph", !!em);
        const lab = state.labels && (journey ? jIds.includes(n.id) : false) || state.labels && !journey && (showAll || topLabel(n) || sel.has(n.id) || matches(n) || (hasFocus && near.has(n.id)) || em || (journey && jIds.includes(n.id))) || (state.labels && !journey && state.lens === "approach" && (n._i === 3 || n._bad));
        n.el.querySelector("text").style.display = lab ? "" : "none";
      });
      let onCount = 0; links.forEach((l) => { l._on = linkVisible(l) && focus.some((f) => l.s === f.id || l.t === f.id) && (!tf || l.type === tf); if (l._on) onCount++; });
      links.forEach((l) => {
        const vis = linkVisible(l); l.el.style.display = vis ? "" : "none"; l.lbl.style.display = "none"; if (!vis) return;
        const dx = l.b.x - l.a.x, dy = l.b.y - l.a.y, d = Math.sqrt(dx * dx + dy * dy) || 1, ex = l.b.x - (dx / d) * (l.b.r + 3), ey = l.b.y - (dy / d) * (l.b.r + 3);
        l.el.setAttribute("x1", l.a.x); l.el.setAttribute("y1", l.a.y); l.el.setAttribute("x2", ex); l.el.setAttribute("y2", ey);
        l.el.classList.toggle("on", !!l._on); l.el.classList.toggle("emph", l === emph);
        l.el.classList.toggle("dim", !!((hasFocus && !l._on) || (!hasFocus && state.q) || journey) && l !== emph);
        l.el.style.color = l._on || l === emph ? "var(--accent)" : "var(--muted)"; l.el.setAttribute("marker-end", l._on || l === emph ? "url(#garr)" : "");
        if ((l._on && onCount <= 28) || l === emph) { l.lbl.style.display = ""; l.lbl.setAttribute("x", (l.a.x + l.b.x) / 2); l.lbl.setAttribute("y", (l.a.y + l.b.y) / 2 - 3); }
      });
      if (journey) drawJourney();
    }
    function drawJourney() {
      jg.innerHTML = ""; jlines.length = 0;
      for (let i = 1; i < jIds.length; i++) { const a = byId[jIds[i - 1]], b = byId[jIds[i]]; if (i - 1 > Math.max(jstep, journey.steps.length)) break; const ln = el("line", { class: "gl jp", x1: a.x, y1: a.y, x2: b.x, y2: b.y, style: `opacity:${jstep < 0 || i <= jstep ? 1 : 0.25}` }, jg); }
      jIds.forEach((id, i) => { const n = byId[id], g = el("g", { class: "jbadge", transform: `translate(${n.x + n.r * 0.8} ${n.y - n.r * 0.8})`, style: `opacity:${jstep < 0 || i <= jstep ? 1 : 0.35}` }, jg); el("circle", { r: 9 }, g); const t = el("text", { y: 3.5, "text-anchor": "middle" }, g); t.textContent = i + 1; });
    }

    // ---- panel
    const chip = (n) => `<button class="pchip" data-id="${n.id}" style="--wc:${themeCol(n.theme)}">${esc(n.label)}</button>`;
    const badge = (n) => `<span class="badge ev-${n.evidence}" title="${esc(EVD[n.evidence])}">${n.evidence}</span>`;
    const dayLine = (d) => `Day ${d}: ${esc(G.days[d - 1] || "")}`;
    function bridgeBox(n) {
      const b = n.bridge; if (!b) return "";
      return `<div class="bridgebox"><b>${n.theme === "J" ? "Human parallel" : "Agentic systems parallel"}: ${esc(b.analog)}</b><span>${esc(b.mapping)}</span><span class="sub"><b>Where it breaks:</b> ${esc(b.limit)}</span>${(b.days || []).length ? `<span class="sub"><b>In the Agentic systems mastery course:</b> ${b.days.map(dayLine).join("; ")}</span>` : ""}</div>`;
    }
    function relRow(l, n) {
      const o = other(l, n), ph = l.s === n.id ? phrase(l, n.label, o.label) : phrase(l, o.label, n.label);
      return `<div class="rrow" data-lk="${l.i}"><div><button class="pchip" data-id="${o.id}" style="--wc:${themeCol(o.theme)}">${esc(o.label)}</button><span class="rrel">${esc(LTN[l.type])}</span></div><p class="m" style="font-size:12px">${esc(ph)}</p><p>${esc(l.why)}</p></div>`;
    }
    function detail(n) {
      let h = `<span class="eyebrow">${esc(themeName(n.theme))} · ${esc(n.kind)}</span><h3>${esc(n.label)}</h3><div>${badge(n)} <span class="sub">${esc(EVD[n.evidence])}</span></div><p class="lead" style="font-size:1.02rem">${esc(n.summary)}</p>`;
      h += `<div class="pchips"><a class="btn" href="#n-${n.id}">Open full page with mind map</a></div>`;
      h += `<h4>How it works</h4><p>${esc(n.explain)}</p><h4>What it means for learning</h4><p>${esc(n.for_learning)}</p><h4>Example</h4><p>${esc(n.example)}</p>`;
      if (n.caveat) h += `<div class="keep"><b>Keep in mind.</b> ${esc(n.caveat)}</div>`;
      h += bridgeBox(n) + xmapBox(G, n) + trainBox(G, n);
      const L = adj[n.id], counts = {}; L.forEach((l) => (counts[l.type] = (counts[l.type] || 0) + 1));
      h += `<h4>How it connects · ${L.length} links</h4><p class="sub">The linked elements are highlighted in the graph. Hover a row to find its link.</p><div class="pchips"><button class="rsum${typeFocus ? "" : " on"}" data-tf="">All ${L.length}</button>${LT.filter((t) => counts[t]).map((t) => `<button class="rsum${typeFocus === t ? " on" : ""}" data-tf="${t}">${esc(LTN[t])} ${counts[t]}</button>`).join("")}</div>`;
      LT.forEach((t) => { if (typeFocus && typeFocus !== t) return; [[L.filter((l) => l.type === t && l.s === n.id), 0], [L.filter((l) => l.type === t && l.t === n.id), 1]].forEach(([rows, k]) => { if (!rows.length) return; h += `<details class="rgroup" ${rows.length <= 5 || typeFocus ? "open" : ""}><summary>${GROUPS[t][k]} <span class="m">${rows.length}</span></summary>${rows.map((l) => relRow(l, n)).join("")}</details>`; }); });
      return h;
    }
    function pairs() {
      if (sel.size < 2) return ""; const idl = [...sel], ps = [];
      for (let i = 0; i < idl.length; i++) for (let j = i + 1; j < idl.length; j++) ps.push([byId[idl[i]], byId[idl[j]]]);
      let h = `<div class="pairs" style="display:grid;gap:10px"><h4>How the selected elements connect</h4>`;
      ps.slice(0, 10).forEach(([a, b]) => {
        const direct = adj[a.id].filter((l) => other(l, a) === b); h += `<div class="pair"><div class="ptitle"><b>${esc(a.label)}</b> <span class="m">and</span> <b>${esc(b.label)}</b></div>`;
        if (direct.length) h += direct.map((l) => relRow(l, a)).join("");
        else { const na = new Set(adj[a.id].map((l) => other(l, a).id)), com = [...new Set(adj[b.id].map((l) => other(l, b).id))].filter((x) => na.has(x) && !sel.has(x)).map((x) => byId[x]); h += `<p class="sub" style="padding:8px 12px">No direct link.${com.length ? " They are connected through:" : " They share no neighbors."}</p>${com.length ? `<div class="pchips" style="padding:0 12px 10px">${com.slice(0, 8).map(chip).join("")}</div>` : ""}`; }
        h += `</div>`;
      });
      return h + `</div>`;
    }
    function journeyPanel() {
      const J = journey, st = jstep >= 0 ? J.steps[jstep] : null, n = st ? byId[st.id] : null;
      let h = `<span class="eyebrow">Learning journey</span><h3>${esc(J.name)}</h3><p class="sub">${esc(J.blurb)}</p><div class="jctl"><button id="jprev" ${jstep <= 0 ? "disabled" : ""}>Previous</button><span class="m">${jstep < 0 ? "Start" : "Step " + (jstep + 1) + " of " + J.steps.length}</span><button id="jnext" ${jstep >= J.steps.length - 1 ? "disabled" : ""}>${jstep < 0 ? "Start" : "Next"}</button></div>`;
      if (st) h += `<div class="callout"><b>${esc(n.label)}.</b> ${esc(st.text)}</div><p class="sub">${esc(n.summary)}</p><div class="pchips"><button class="pchip" data-id="${n.id}" style="--wc:${themeCol(n.theme)}">Open details for ${esc(n.label)}</button></div>`;
      h += `<h4>All steps</h4><ol class="jsteps">${J.steps.map((s, i) => `<li class="${i === jstep ? "cur" : ""}"><button data-jstep="${i}">${esc(byId[s.id].label)}</button></li>`).join("")}</ol><a class="btn" href="#journeys">All journeys</a>`;
      return h;
    }
    const legendLens = () => state.lens === "approach"
      ? `<div class="llegend"><span><i style="background:#0d9488"></i>High</span><span><i style="background:color-mix(in srgb,#0d9488 62%,var(--surface))"></i>Medium</span><span><i style="background:color-mix(in srgb,#0d9488 32%,var(--surface));border:1.5px solid #0d9488"></i>Low</span><span><i style="background:#dc2626"></i>May impair</span><span><i style="background:var(--surface2);border:1px solid var(--line)"></i>Not influenced</span></div>`
      : `<div class="llegend">${Object.keys(TL).map((k) => `<span><i style="background:${TL[k][1]}"></i>${esc(TL[k][0])}</span>`).join("")}</div>`;
    function coverage(sA) {
      const inf = {}; sA.forEach((a) => a.effects.forEach((e) => { if (e.direction !== "may_impair") inf[e.node] = Math.max(inf[e.node] || 0, SC[e.strength]); }));
      const rows = G.themes.map((t) => { const ns = nodes.filter((n) => n.theme === t.id), c = ns.filter((n) => inf[n.id]).length; return `<div class="cov"><span>${esc(t.name)}</span><div class="bar"><i style="width:${Math.round((c / ns.length) * 100)}%;background:${themeCol(t.id)}"></i></div><b>${c}/${ns.length}</b></div>`; }).join("");
      const gaps = nodes.filter((n) => ["direct", "indirect", "state"].includes((TR[n.id] || {}).level) && !inf[n.id]).sort((a, b) => b.deg - a.deg).slice(0, 8);
      const total = Object.keys(inf).length;
      return `<h4>Coverage of this mix</h4><p class="sub">${total} of ${nodes.length} elements are strengthened by at least one selected approach.</p><div class="covs">${rows}</div>` + (gaps.length ? `<h4>Trainable elements this mix leaves out</h4><div class="pchips">${gaps.map(chip).join("")}</div>` : `<p class="sub">Every directly or indirectly trainable element is touched by this mix.</p>`);
    }
    function apBlock(a, open) {
      const by = { high: [], medium: [], low: [], bad: [] }; a.effects.forEach((e) => (e.direction === "may_impair" ? by.bad : by[e.strength]).push(e));
      const lab = { high: "High influence", medium: "Medium influence", low: "Low influence", bad: "May impair" };
      const grp = ["high", "medium", "low", "bad"].filter((k) => by[k].length).map((k) => `<h5 class="${k === "bad" ? "bad" : ""}">${lab[k]} · ${by[k].length}</h5>` + by[k].map((e) => { const n = byId[e.node]; return n ? `<div class="rrow"><div><button class="pchip" data-id="${n.id}" style="--wc:${themeCol(n.theme)}">${esc(n.label)}</button></div><p>${esc(e.how)}</p></div>` : ""; }).join("")).join("");
      return `<details class="apd" ${open ? "open" : ""}><summary><b>${esc(a.name)}</b> <span class="m">${esc(a.group)}</span> <span class="badge ev-${a.evidence}">${a.evidence}</span></summary><p>${esc(a.description)}</p><h5>Example training content</h5><ul>${a.examples.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><h5>Design tips</h5><ul>${a.design_tips.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>${grp}<div class="keep"><b>Watch out.</b> ${esc(a.watch_out)}</div><a class="btn" href="#approaches">Approach library</a></details>`;
    }
    function lensPanel() {
      if (state.lens === "approach") {
        const sA = APS.filter((a) => state.ap.has(a.id));
        if (!sA.length) return `<h3>Training approaches</h3><p class="sub">Pick one or more approaches above. Elements light up where that kind of training content can influence them. Darker means a stronger effect, red means the approach can work against it, grey elements are untouched.</p>${legendLens()}<div class="callout warn"><b>What "influence" means.</b> Training content shapes attention, practice, motivation and habits. It does not rewire brain regions directly, and effect sizes vary by learner and context.</div>`;
        return `<span class="eyebrow">${sA.length} approach${sA.length > 1 ? "es" : ""} selected</span>${legendLens()}${sA.length > 1 ? coverage(sA) : ""}<h4>${sA.length > 1 ? "Each approach" : "Approach"}</h4>${sA.map((a) => apBlock(a, sA.length === 1)).join("")}${sA.length === 1 ? coverage(sA) : ""}`;
      }
      const cnt = {}; nodes.forEach((n) => { const l = (TR[n.id] || {}).level; cnt[l] = (cnt[l] || 0) + 1; });
      return `<h3>Trainability</h3><p class="sub">Which elements can training content influence, and how? Toggle a level above to focus on it. Click any element for the specific note and the approaches that reach it.</p>${legendLens()}${Object.keys(TL).map((k) => `<div class="trow"><span class="lvl" style="--lc:${TL[k][1]}">${esc(TL[k][0])} · ${cnt[k] || 0}</span><p class="sub">${esc(TL[k][2])}</p></div>`).join("")}`;
    }
    function showPanel() {
      const n = active && sel.has(active) ? byId[active] : null;
      if (!n && !sel.size) {
        if (journey) { panel.innerHTML = journeyPanel(); return; }
        if (state.lens !== "themes" && APS.length) { panel.innerHTML = lensPanel(); return; }
        panel.innerHTML = `<h3>Explore the graph</h3><p class="sub">Click an element to see what it is, how it works, what it means for learning and every relationship with the reason. Shift-click to select several and see how they connect.</p><div class="stats"><div><b>${nodes.length}</b><span>elements</span></div><div><b>${links.length}</b><span>relationships</span></div><div><b>${G.themes.length}</b><span>themes</span></div></div><h4>Evidence levels</h4><div class="pchips">${EV.map((e) => `<span class="badge ev-${e}" title="${esc(EVD[e])}">${e}</span>`).join("")}</div><p class="sub">Dashed rings mark contested and myth elements. Evidence ratings reflect how the field currently sees each idea.</p><h4>Themes</h4><div class="pchips">${G.themes.map((t) => `<button class="pchip" data-theme="${t.id}" style="--wc:${themeCol(t.id)}">${esc(t.name)}</button>`).join("")}</div>`;
        return;
      }
      let head = ""; if (sel.size > 1) head = `<h4>${sel.size} elements selected</h4><div class="pchips">${[...sel].map((id) => `<span class="pchip" style="--wc:${themeCol(byId[id].theme)}"><button data-id="${id}" style="all:unset;cursor:pointer">${esc(byId[id].label)}</button> <button data-rm="${id}" aria-label="Remove" style="all:unset;cursor:pointer">×</button></span>`).join("")}</div>`;
      panel.innerHTML = (state.lens !== "themes" && !journey ? `<button class="jctl" style="border:1px solid var(--line);border-radius:8px;padding:5px 12px;background:var(--surface2)" data-lback="1">Back to ${state.lens === "approach" ? "approach" : "trainability"} view</button>` : "") + (journey ? `<button class="jctl" style="border:1px solid var(--line);border-radius:8px;padding:5px 12px;background:var(--surface2)" data-jback="1">Back to journey</button>` : "") + head + pairs() + detail(n || byId[[...sel][0]]);
    }
    panel.onclick = (e) => {
      const t = e.target;
      let b;
      if (t.closest("[data-lback]")) { sel.clear(); active = null; syncChecks(); computeIso(); showPanel(); refresh(); return; }
      if ((b = t.closest("[data-ap]"))) { state.lens = "approach"; state.ap = new Set([b.dataset.ap]); sel.clear(); active = null; syncChecks(); computeIso(); computeInf(); drawLens(); showPanel(); refresh(); return; }
      if ((b = t.closest("[data-tf]"))) { typeFocus = b.dataset.tf || null; emph = null; computeIso(); showPanel(); refresh(); return; }
      if ((b = t.closest("[data-rm]"))) { sel.delete(b.dataset.rm); if (active === b.dataset.rm) active = [...sel].pop() || null; syncChecks(); computeIso(); showPanel(); refresh(); return; }
      if ((b = t.closest("[data-theme]"))) { state.themes = new Set([b.dataset.theme]); syncFilters(); computeIso(); refresh(); fit(); return; }
      if ((b = t.closest("[data-jstep]"))) { goStep(+b.dataset.jstep); return; }
      if (t.closest("#jprev")) { goStep(jstep - 1); return; } if (t.closest("#jnext")) { goStep(jstep + 1); return; }
      if (t.closest("[data-jback]")) { sel.clear(); active = null; syncChecks(); showPanel(); refresh(); return; }
      if ((b = t.closest("[data-id]"))) { setSel(byId[b.dataset.id], false, true); return; }
    };
    panel.onmouseover = (e) => { const r = e.target.closest(".rrow"), l = r ? links[+r.dataset.lk] : null; if (l !== emph) { emph = l || null; refresh(); } };
    panel.onmouseleave = () => { if (emph) { emph = null; refresh(); } };

    // ---- selection
    function setSel(n, add, center) {
      if (!n) return; typeFocus = null; emph = null;
      if (add) { if (sel.has(n.id)) { sel.delete(n.id); active = [...sel].pop() || null; } else { sel.add(n.id); active = n.id; } } else { sel.clear(); sel.add(n.id); active = n.id; }
      syncChecks(); computeIso(); showPanel(); refresh();
      if (center && active) { const nb = new Set(); neighborsOf(byId[active], nb); fitNodes([...nb].map((i) => byId[i]).filter(nodeVisible), 80); }
      const url = new URL(location.href); void url;
    }
    function goStep(i) { if (!journey) return; jstep = Math.max(-1, Math.min(journey.steps.length - 1, i)); sel.clear(); active = null; showPanel(); refresh(); }

    // ---- toolbar: search + checkbox dropdown
    const q = document.getElementById("gq"), drop = document.getElementById("gdrop");
    function drawDrop() {
      const t = state.q.toLowerCase(); let h = "";
      G.themes.forEach((th) => { const rows = nodes.filter((n) => n.theme === th.id && (!t || (n.label + " " + (n.terms || []).join(" ")).toLowerCase().includes(t))).sort((a, b) => a.label.localeCompare(b.label)); if (!rows.length) return; h += `<h5>${esc(th.name)} (${rows.length})</h5>` + rows.map((n) => `<label class="grow" style="--wc:${themeCol(n.theme)}"><input type="checkbox" data-n="${n.id}" ${sel.has(n.id) ? "checked" : ""}><i></i>${esc(n.label)}</label>`).join(""); });
      drop.innerHTML = h || `<p class="sub" style="padding:8px">No matches</p>`;
    }
    function syncChecks() { drop.querySelectorAll("input[data-n]").forEach((c) => (c.checked = sel.has(c.dataset.n))); document.getElementById("gcount").textContent = "Selected: " + sel.size; }
    q.addEventListener("focus", () => { drawDrop(); drop.hidden = false; });
    q.addEventListener("input", () => { state.q = q.value.trim(); drawDrop(); drop.hidden = false; computeIso(); refresh(); });
    drop.addEventListener("change", (e) => { const c = e.target.closest("input[data-n]"); if (!c) return; const n = byId[c.dataset.n]; if (c.checked) { sel.add(n.id); active = n.id; } else { sel.delete(n.id); if (active === n.id) active = [...sel].pop() || null; } typeFocus = null; computeIso(); showPanel(); refresh(); syncChecks(); if (sel.size === 1) { const nb = new Set(); neighborsOf(n, nb); fitNodes([...nb].map((i) => byId[i]).filter(nodeVisible), 80); } });
    document.addEventListener("click", (e) => { if (alive() && !e.target.closest(".gcombo")) drop.hidden = true; });
    q.addEventListener("keydown", (e) => { if (e.key === "Escape") { drop.hidden = true; q.blur(); } });

    // ---- lens controls
    const lensBox = document.getElementById("glens"), lensSub = document.getElementById("glens2");
    function drawLens() {
      if (!lensBox || !APS.length || journey) return;
      lensBox.innerHTML = `<span class="m">Colour nodes by</span>` + [["themes", "Theme"], ["approach", "Training approach"], ["train", "Trainability"]].map(([k, t]) => `<button class="pchip" data-lens="${k}" aria-pressed="${state.lens === k}">${t}</button>`).join("");
      let h = "";
      if (state.lens === "approach") { [...new Set(APS.map((a) => a.group))].forEach((g) => { h += `<div class="lgrp"><span class="m">${esc(g)}</span>` + APS.filter((a) => a.group === g).map((a) => `<button class="pchip sm" data-apc="${a.id}" aria-pressed="${state.ap.has(a.id)}" title="${esc(a.description)}">${esc(a.name)}</button>`).join("") + `</div>`; }); h += `<div class="lgrp"><button class="pchip sm" data-apclear="1">Clear selection</button></div>`; }
      else if (state.lens === "train") h = `<div class="lgrp"><span class="m">Levels</span>` + Object.keys(TL).map((k) => `<button class="pchip" data-lv="${k}" aria-pressed="${state.lv.has(k)}" style="--wc:${TL[k][1]}">${esc(TL[k][0])}</button>`).join("") + `</div>`;
      lensSub.innerHTML = h; ["gthemes", "gtypes", "gev"].forEach((i) => { const e = document.getElementById(i); if (e) e.style.display = state.lens === "themes" ? "" : "none"; });
    }
    function lensChanged() { computeInf(); drawLens(); if (!sel.size) showPanel(); refresh(); }
    [lensBox, lensSub].forEach((f) => f && f.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.lens) { state.lens = b.dataset.lens; sel.clear(); active = null; syncChecks(); computeIso(); showPanel(); }
      else if (b.dataset.apc) tog(state.ap, b.dataset.apc); else if (b.dataset.apclear) state.ap.clear(); else if (b.dataset.lv) tog(state.lv, b.dataset.lv);
      lensChanged();
    }));

    // ---- filter chips
    const fTheme = document.getElementById("gthemes"), fType = document.getElementById("gtypes"), fEv = document.getElementById("gev");
    const tog = (set, v) => (set.has(v) ? set.delete(v) : set.add(v));
    function syncFilters() {
      fTheme.innerHTML = `<span class="m">Themes</span>` + G.themes.map((t) => `<button class="pchip${state.themes.has(t.id) ? "" : " off"}" data-t="${t.id}" aria-pressed="${state.themes.has(t.id)}" style="--wc:${themeCol(t.id)}">${esc(t.name)}</button>`).join("");
      fType.innerHTML = `<span class="m">Relationships</span>` + LT.map((t) => `<button class="pchip${state.types.has(t) ? "" : " off"}" data-lt="${t}" aria-pressed="${state.types.has(t)}">${esc(LTN[t])}</button>`).join("");
      fEv.innerHTML = `<span class="m">Evidence</span>` + EV.map((e) => `<button class="pchip${state.evs.has(e) ? "" : " off"}" data-ev="${e}" aria-pressed="${state.evs.has(e)}" style="--wc:var(--ev-${e})">${e}</button>`).join("") + `<button class="pchip" data-allf="1">Reset filters</button>`;
    }
    [fTheme, fType, fEv].forEach((f) => f.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.t) tog(state.themes, b.dataset.t); else if (b.dataset.lt) tog(state.types, b.dataset.lt); else if (b.dataset.ev) tog(state.evs, b.dataset.ev);
      else if (b.dataset.allf) { state.themes = new Set(G.themes.map((t) => t.id)); state.types = new Set(LT); state.evs = new Set(EV); }
      syncFilters(); computeIso(); refresh(); if (b.dataset.t || b.dataset.allf) fit();
    }));
    const iso = document.getElementById("giso"), full = document.getElementById("gfull"), reset = document.getElementById("greset");
    iso.onclick = () => { state.isolate = !state.isolate; iso.classList.toggle("on", state.isolate); computeIso(); refresh(); fit(); };
    reset.onclick = () => { sel.clear(); active = null; typeFocus = null; state.q = ""; q.value = ""; state.isolate = false; iso.classList.remove("on"); state.themes = new Set(G.themes.map((t) => t.id)); state.types = new Set(LT); state.evs = new Set(EV); isoSet = null; if (journey) jstep = -1; syncFilters(); syncChecks(); showPanel(); refresh(); fit(); };
    full.onclick = () => { host.classList.toggle("full"); full.textContent = host.classList.contains("full") ? "Exit full screen" : "Open full screen"; setTimeout(fit, 60); };
    document.addEventListener("keydown", (e) => { if (alive() && e.key === "Escape" && host.classList.contains("full")) full.onclick(); });

    // ---- pointer
    const zoomAt = (f, cx, cy) => { const k = Math.max(0.25, Math.min(3, view.k * f)), r = k / view.k; view.x = cx - (cx - view.x) * r; view.y = cy - (cy - view.y) * r; view.k = k; apply(); refresh(); };
    svg.addEventListener("wheel", (e) => { e.preventDefault(); const r = svg.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.12 : 0.89, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    let drag = null;
    svg.addEventListener("pointerdown", (e) => { const gn = e.target.closest(".gn"); drag = gn ? { n: gn.__n, sx: e.clientX, sy: e.clientY } : { bg: true, x: e.clientX, y: e.clientY, vx: view.x, vy: view.y }; moved = false; });
    window.addEventListener("pointermove", (e) => {
      if (!alive()) return;
      if (!drag) { const gn = e.target.closest && e.target.closest(".gn"); const n = gn ? gn.__n : null; if (svg.contains(e.target) && n !== hover) { hover = n; refresh(); } else if (!svg.contains(e.target) && hover) { hover = null; refresh(); } return; }
      const dx = e.clientX - (drag.sx !== undefined ? drag.sx : drag.x), dy = e.clientY - (drag.sy !== undefined ? drag.sy : drag.y); if (Math.abs(dx) + Math.abs(dy) > 4) moved = true; if (!moved) return;
      if (drag.bg) { view.x = drag.vx + dx; view.y = drag.vy + dy; apply(); } else { const r = svg.getBoundingClientRect(); drag.n.x = (e.clientX - r.left - view.x) / view.k; drag.n.y = (e.clientY - r.top - view.y) / view.k; tick(0.15, drag.n); refresh(); }
    });
    window.addEventListener("pointerup", () => { drag = null; setTimeout(() => (moved = false), 0); });
    svg.addEventListener("click", (e) => { if (moved) return; const gn = e.target.closest(".gn"); if (gn) setSel(gn.__n, e.shiftKey || e.metaKey, false); else if (!journey) { sel.clear(); active = null; syncChecks(); computeIso(); showPanel(); refresh(); } });
    svg.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.__n) { e.preventDefault(); setSel(e.target.__n, e.shiftKey, true); } });
    document.getElementById("gz-in").onclick = () => zoomAt(1.25, SW / 2, SH / 2); document.getElementById("gz-out").onclick = () => zoomAt(0.8, SW / 2, SH / 2); document.getElementById("gz-fit").onclick = fit;
    window.addEventListener("resize", () => alive() && fit());
    document.getElementById("glabels").onclick = (e) => { state.labels = !state.labels; e.target.classList.toggle("on", state.labels); refresh(); };

    computeInf(); drawLens(); syncFilters(); syncChecks(); showPanel(); fit();
    if (journey) goStep(0);
    if (opts.focus && byId[opts.focus]) setTimeout(() => alive() && setSel(byId[opts.focus], false, true), 50);
    window.__bg = { lens: (k, aps) => { state.lens = k; if (aps) state.ap = new Set(aps); lensChanged(); showPanel(); }, select: (id) => setSel(byId[id], false, true), add: (id) => setSel(byId[id], true, false), step: goStep, count: nodes.length, sel: () => sel.size, state: () => ({ jstep, sel: [...sel] }) };
    return window.__bg;
  }
})();
