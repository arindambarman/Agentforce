/* Knowledge graph views (one engine, two modes):
   "course": phases > days > concepts, colored by week.   data: study/graph.json
   "topics": topics and concepts, colored by discovered theme, with typed relationships.   data: study/topics.json
   Force layout, zoom and pan, searchable checkbox dropdown, multi-select, isolate, full screen, deep links into study sections. */
(function () {
  const C = window.COURSE;
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const NS = "http://www.w3.org/2000/svg";
  const cache = {};
  const load = (url) => cache[url] || (cache[url] = fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }));

  window.openStudy = function (day, sec) {
    window.__pendingSec = sec == null ? null : sec;
    location.hash = "day-" + day + "-study";
  };

  // ------------------------------------------------------------------ mode configuration
  const MODES = {
    course: {
      url: "study/graph.json",
      eyebrow: "Knowledge graph", title: "Every concept, linked to where it is taught",
      lead: "Built from all 30 study guides, grouped by phase. Search for any element, tick it in the list, and open its study guide section.",
      placeholder: "Search phases, days and concepts", groupLabel: "Phases",
      group: (n) => n.week, color: (g) => `var(--w${g})`,
      hubs: ["week", "day"], structural: ["contains", "next"],
      layers: [
        { key: "related", label: "Concept links", types: ["related"], on: true },
        { key: "mentions", label: "Cross-day mentions", types: ["mentions"], on: true },
        { key: "next", label: "Day order", types: ["next"], on: false }],
      groups: () => C.weeks.map((w) => ({ id: w.id, label: (w.id === 5 ? "Capstone" : "Week " + w.id) + ": " + w.name })),
      dropdown: [["week", "Phases"], ["day", "Days"], ["concept", "Concepts"]],
      charge: { week: 4200, day: 1500, concept: 330 }, radius: { week: 24, day: 13 }, crossK: 1, pull: 0.012, edgeLabels: false,
      spring: { contains: [150, 0.07], next: [90, 0.008], defines: [46, 0.1], related: [130, 0.006], mentions: [220, 0.0015] },
      legend: `<span><i class="lw"></i>Phase</span><span><i class="ld"></i>Day</span><span><i class="lc"></i>Concept</span><span><i class="lm"></i>Mentioned in</span>`,
      ariaLabel: "Knowledge graph of the course by phase"
    },
    topics: {
      url: "study/topics.json",
      eyebrow: "Topic knowledge graph", title: "Topics and how they relate, beyond the weekly order",
      lead: "Themes are discovered from the relationships themselves, so ideas taught weeks apart sit together. Search, tick elements, and open the study guide section behind any link.",
      placeholder: "Search topics and concepts", groupLabel: "Themes",
      group: (n) => n.cl, color: (g) => `var(--k${g})`,
      hubs: ["topic"], structural: [],
      layers: [
        { key: "related", label: "Defined in terms of", types: ["related"], on: true },
        { key: "discussed", label: "Discussed in", types: ["discussed"], on: true },
        { key: "refs", label: "Topic references", types: ["refs"], on: true },
        { key: "shares", label: "Shared concepts", types: ["shares"], on: true },
        { key: "cooccur", label: "Appears with", types: ["cooccur"], on: false }],
      groups: (g) => g.clusters.map((c) => ({ id: c.id, label: c.name })),
      dropdown: [["topic", "Topics"], ["concept", "Concepts"]],
      charge: { topic: 2600, concept: 360 }, radius: { topic: 15 }, crossK: 0.3, pull: 0.024, edgeLabels: true,
      spring: { defines: [48, 0.1], related: [120, 0.008], discussed: [210, 0.002], cooccur: [110, 0.004], refs: [170, 0.006], shares: [190, 0.004] },
      legend: `<span><i class="ld"></i>Topic</span><span><i class="lc"></i>Concept</span><span><i class="lr"></i>Topic reference</span><span><i class="ls"></i>Shared concepts</span><span><i class="lm"></i>Discussed in</span>`,
      ariaLabel: "Topic knowledge graph with relationships between topics and concepts"
    }
  };

  window.renderGraphPage = function (mode) {
    const cfg = MODES[mode || "course"];
    const layers = cfg.layers.map((l) => `<button class="gchip${l.on ? " on" : ""}" data-l="${l.key}" aria-pressed="${l.on}">${esc(l.label)}</button>`).join("");
    return `<div class="hero ghero" style="padding-bottom:10px;gap:8px"><div class="eyebrow">${cfg.eyebrow}</div><h1>${cfg.title}</h1>
      <p class="lead">${cfg.lead}</p></div>
      <div id="gapp" class="gapp">
      <div class="gtools">
        <div class="grow1">
          <div class="gcombo" id="gcombo">
            <label class="gsearch"><span class="sr">Search elements</span><input id="gq" type="text" role="combobox" aria-expanded="false" aria-controls="gdrop" aria-autocomplete="list" placeholder="${cfg.placeholder}" autocomplete="off"></label>
            <button class="gbtn" id="gsel" aria-haspopup="listbox" aria-expanded="false">Selected: <b id="gcount">0</b></button>
            <div class="gdrop" id="gdrop" hidden>
              <div class="gdrophead"><span id="gdinfo" class="m"></span><span><button class="glink" id="gall" type="button">Tick all shown</button><button class="glink" id="gnone" type="button">Clear</button><button class="glink" id="gdone" type="button">Done</button></span></div>
              <div class="gdroplist" id="glist" role="listbox" aria-multiselectable="true"></div>
            </div>
          </div>
          <button class="gbtn" id="gfull" aria-pressed="false">Open full screen</button>
          <button class="gbtn" id="greset">Show complete graph</button>
        </div>
        <div class="gchips" id="ggroups" role="group" aria-label="${cfg.groupLabel}"></div>
        <div class="gchips" role="group" aria-label="Relationship layers">${layers}
          <button class="gchip on" data-l="labels" aria-pressed="true">Concept labels</button>
          <button class="gchip" data-l="isolate" aria-pressed="false">Show only selection and neighbors</button>
        </div>
      </div>
      <div class="gwrap">
        <div class="gstage"><svg id="gsvg" viewBox="0 0 1000 680" role="img" aria-label="${cfg.ariaLabel}. Use the search box or the side panel to explore."></svg>
          <div class="gzoom"><button id="gz-in" aria-label="Zoom in">+</button><button id="gz-out" aria-label="Zoom out">−</button><button id="gz-fit" aria-label="Fit graph">Fit</button></div>
          <div class="glegend">${cfg.legend}</div>
        </div>
        <aside class="gpanel" id="gpanel" aria-live="polite"></aside>
      </div></div>`;
  };

  window.initGraph = function (mode) {
    mode = mode || "course";
    const svg = document.getElementById("gsvg"), panel = document.getElementById("gpanel");
    if (!svg) return;
    panel.innerHTML = `<p class="sub">Loading graph...</p>`;
    load(MODES[mode].url).then((g) => { if (document.getElementById("gsvg") === svg) build(mode, JSON.parse(JSON.stringify(g)), svg, panel); })
      .catch(() => { panel.innerHTML = `<div class="callout warn"><b>Graph data is not available.</b> If you opened this file from disk, serve the folder over HTTP.</div>`; });
  };

  // ------------------------------------------------------------------ engine
  function build(mode, g, svg, panel) {
    const cfg = MODES[mode], token = (window.__gtoken = (window.__gtoken || 0) + 1);
    const alive = () => token === window.__gtoken && document.getElementById("gapp");
    const grp = (n) => cfg.group(n), col = (n) => cfg.color(grp(n));
    const isHub = (n) => cfg.hubs.includes(n.type), isStruct = (t) => cfg.structural.includes(t);
    const byId = {}; g.nodes.forEach((n) => (byId[n.id] = n));
    const links = g.links.map((l) => ({ ...l, a: byId[l.s], b: byId[l.t] })).filter((l) => l.a && l.b);
    const adj = {}; g.nodes.forEach((n) => (adj[n.id] = []));
    links.forEach((l) => { if (!isStruct(l.type)) { adj[l.s].push(l); adj[l.t].push(l); } });
    const secTitle = (day, sec) => (g.sections[day] && g.sections[day][sec]) || "";
    const groups = cfg.groups(g), groupIds = groups.map((x) => x.id);
    const groupName = (id) => (groups.find((x) => x.id === id) || {}).label || "";
    const dayNode = (day) => byId[(mode === "course" ? "d" : "t") + day];

    // ---- initial layout: group anchors on a ring, hubs around them, concepts around their defining hub
    const ang = (i, n) => (i / n) * Math.PI * 2 - Math.PI / 2;
    const rx = mode === "course" ? 330 : 380, ry = mode === "course" ? 270 : 300;
    const anchor = {}; groupIds.forEach((id, i) => { anchor[id] = { x: Math.cos(ang(i, groupIds.length)) * rx * 1.25, y: Math.sin(ang(i, groupIds.length)) * ry * 1.25 }; });
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
    if (mode === "course") {
      const weeks = g.nodes.filter((n) => n.type === "week");
      weeks.forEach((w, i) => { w.x = Math.cos(ang(i, weeks.length)) * rx; w.y = Math.sin(ang(i, weeks.length)) * ry; });
      weeks.forEach((w) => { const ds = g.nodes.filter((n) => n.type === "day" && n.week === w.week); ds.forEach((d, i) => { const t = ang(i, ds.length); d.x = w.x + Math.cos(t) * 110; d.y = w.y + Math.sin(t) * 90; }); });
    } else {
      g.nodes.filter((n) => n.type === "topic").forEach((t) => { const a = anchor[grp(t)]; t.x = a.x * 0.8 + rnd() * 160; t.y = a.y * 0.8 + rnd() * 160; });
    }
    g.nodes.filter((n) => n.type === "concept").forEach((c) => { const d = dayNode(c.day); c.x = d.x + rnd() * 90; c.y = d.y + rnd() * 90; });
    g.nodes.forEach((n) => { n.r = n.type === "concept" ? 4.5 + Math.min(n.deg, 10) * 0.55 : cfg.radius[n.type]; n.vx = 0; n.vy = 0; });

    const charge = cfg.charge, spring = cfg.spring;
    function tick(alpha, nodes) {
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy + 40;
          if (d2 > 90000) continue;
          const d = Math.sqrt(d2), gap = a.r + b.r + 7;
          const f = (((charge[a.type] + charge[b.type]) * 0.5) / d2 + (d < gap ? (gap - d) * 0.09 : 0)) * alpha;
          const fx = (dx / d) * f, fy = (dy / d) * f;
          if (!a.fixed) { a.vx -= fx; a.vy -= fy; } if (!b.fixed) { b.vx += fx; b.vy += fy; }
        }
        a.vx -= a.x * 0.0006 * alpha; a.vy -= a.y * 0.0008 * alpha;
        const an = anchor[grp(a)], kc = a.type === "week" ? 0.06 : cfg.pull;
        a.vx += (an.x - a.x) * kc * alpha; a.vy += (an.y - a.y) * kc * alpha;
      }
      links.forEach((l) => {
        const [len, k] = spring[l.type], a = l.a, b = l.b, dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        const f = (d - len) * k * alpha * (grp(a) === grp(b) ? 1 : cfg.crossK), fx = (dx / d) * f, fy = (dy / d) * f;
        if (!a.fixed) { a.vx += fx; a.vy += fy; } if (!b.fixed) { b.vx -= fx; b.vy -= fy; }
      });
      nodes.forEach((n) => { if (n.fixed) { n.vx = n.vy = 0; return; } n.vx *= 0.82; n.vy *= 0.82; n.x += n.vx * 4; n.y += n.vy * 4; });
    }
    for (let i = 0, a = 1; i < 520; i++, a = Math.max(0.03, a * 0.99)) tick(a, g.nodes);

    // ---- draw
    const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); (parent || svg).appendChild(e); return e; };
    svg.innerHTML = "";
    const vp = el("g", { id: "gvp" });
    const lg = el("g", {}, vp), ng = el("g", {}, vp), lbg = el("g", {}, vp);
    const REL = { defines: "defines", related: "uses", discussed: "discussed in", cooccur: "appears with", refs: "refers to", shares: "shares concepts", mentions: "mentioned in" };
    links.forEach((l, i) => { l._i = i; l.el = el("line", { class: "gl gl-" + l.type }, lg); if (cfg.edgeLabels && REL[l.type]) { l.lbl = el("text", { class: "gel", "text-anchor": "middle" }, lbg); l.lbl.textContent = REL[l.type]; } });
    const kindLabel = (n) => (n.type === "day" ? "Day " + n.day + ": " : n.type === "topic" ? "Topic: " : n.type === "week" ? "" : "Concept: ");
    g.nodes.forEach((n) => {
      const gr = el("g", { class: "gn gn-" + n.type, style: "--wcol:" + col(n), tabindex: "0", role: "button", "aria-label": kindLabel(n) + (n.name || n.label) }, ng);
      el("circle", { r: n.r }, gr);
      if (n.type === "day") { const t = el("text", { "text-anchor": "middle", dy: "4", class: "gt-day" }, gr); t.textContent = n.label; }
      if (n.type === "topic") { const t = el("text", { "text-anchor": "middle", dy: "4", class: "gt-day" }, gr); t.textContent = n.day; const t2 = el("text", { x: n.r + 5, dy: "4", class: "gt-topic" }, gr); t2.textContent = n.label; }
      if (n.type === "week") { const t = el("text", { "text-anchor": "middle", dy: "-30", class: "gt-week" }, gr); t.textContent = n.label; const t2 = el("text", { "text-anchor": "middle", dy: "5", class: "gt-weekin" }, gr); t2.textContent = n.week === 5 ? "C" : "W" + n.week; }
      if (n.type === "concept") { const t = el("text", { x: n.r + 4, dy: "3.5", class: "gt-c" }, gr); t.textContent = n.label; }
      const ti = el("title", {}, gr); ti.textContent = n.type === "concept" ? n.label : (n.type === "day" ? "Day " + n.day + ": " + n.name : n.type === "topic" ? "Day " + n.day + ": " + n.name : n.label + ": " + n.name);
      n.el = gr; gr.__n = n;
    });

    // ---- view state
    let VW = 1000, VH = 680;
    const sizeSvg = () => { const r = svg.getBoundingClientRect(); if (r.width > 50 && r.height > 50) { VW = r.width; VH = r.height; svg.setAttribute("viewBox", `0 0 ${VW} ${VH}`); } };
    sizeSvg();
    let view = { x: 0, y: 0, k: 1 }, hoverN = null;
    const sel = new Set(); let active = null, typeFocus = null, emphLink = null;
    const layerOn = {}; cfg.layers.forEach((l) => (layerOn[l.key] = l.on));
    const state = { groups: new Set(groupIds), labels: true, isolate: false, q: "" };
    const typeLayer = {}; cfg.layers.forEach((l) => l.types.forEach((t) => (typeLayer[t] = l.key)));
    const apply = () => vp.setAttribute("transform", `translate(${view.x} ${view.y}) scale(${view.k})`);
    function fit() {
      const vis = g.nodes.filter((n) => state.groups.has(grp(n)));
      if (!vis.length) return;
      const q = (a, p) => { const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.max(0, Math.round(p * (b.length - 1))))]; };
      const xs = vis.map((n) => n.x), ys = vis.map((n) => n.y), x0 = q(xs, 0.02) - 40, x1 = q(xs, 0.98) + 150, y0 = q(ys, 0.02) - 50, y1 = q(ys, 0.98) + 40;
      const k = Math.min(VW / (x1 - x0), VH / (y1 - y0));
      view = { k, x: VW / 2 - ((x0 + x1) / 2) * k, y: VH / 2 - ((y0 + y1) / 2) * k }; apply(); refresh();
    }
    function focusOn(n) { const near = new Set(); neighborsOf(n, near); const list = [...near].map((id) => byId[id]).filter((x) => nodeVisible(x)); if (list.length > 1) fitNodes(list); else { const k = Math.max(view.k, 1.4); view = { k, x: VW / 2 - n.x * k, y: VH / 2 - n.y * k }; apply(); refresh(); } }
    function fitNodes(list) { if (!list.length) return fit(); const xs = list.map((n) => n.x), ys = list.map((n) => n.y), x0 = Math.min(...xs) - 70, x1 = Math.max(...xs) + 170, y0 = Math.min(...ys) - 60, y1 = Math.max(...ys) + 60; const k = Math.max(0.35, Math.min(2.2, VW / (x1 - x0), VH / (y1 - y0))); view = { k, x: VW / 2 - ((x0 + x1) / 2) * k, y: VH / 2 - ((y0 + y1) / 2) * k }; apply(); refresh(); }
    function neighborsOf(n, set, only) {
      set.add(n.id);
      links.forEach((l) => { if (isStruct(l.type)) { if (!only && isHub(n) && (l.s === n.id || l.t === n.id)) { set.add(l.s); set.add(l.t); } } else if ((!only || l.type === only) && (l.s === n.id || l.t === n.id)) { set.add(l.s); set.add(l.t); } });
    }
    let isoSet = null;
    function computeIso() { isoSet = null; if (state.isolate && sel.size) { isoSet = new Set(); sel.forEach((id) => neighborsOf(byId[id], isoSet, typeFocus)); } }
    const nodeVisible = (n) => state.groups.has(grp(n)) && (!isoSet || isoSet.has(n.id));
    function linkVisible(l) {
      if (!nodeVisible(l.a) || !nodeVisible(l.b)) return false;
      const k = typeLayer[l.type]; return k ? layerOn[k] : true;
    }
    const fullName = (n) => (n.type === "day" || n.type === "topic" ? "Day " + n.day + " " + n.name + " " + n.label : n.label);
    const matches = (n) => !!state.q && fullName(n).toLowerCase().includes(state.q);
    function refresh() {
      const tf = hoverN ? null : typeFocus;
      const focusList = hoverN ? [hoverN] : [...sel].map((id) => byId[id]), near = new Set(), hasFocus = focusList.length > 0;
      focusList.forEach((f) => neighborsOf(f, near, tf));
      const showAllLabels = view.k >= 1.5 && !hasFocus && !state.q;
      g.nodes.forEach((n) => {
        const vis = nodeVisible(n); n.el.style.display = vis ? "" : "none";
        n.el.setAttribute("transform", `translate(${n.x} ${n.y})`);
        const dim = (hasFocus && !near.has(n.id)) || (state.q && !matches(n) && !(hasFocus && near.has(n.id)));
        n.el.classList.toggle("dim", !!dim);
        n.el.classList.toggle("sel", sel.has(n.id));
        n.el.classList.toggle("hit", matches(n));
        n.el.classList.toggle("emph", !!emphLink && (n === emphLink.a || n === emphLink.b));
        n.el.classList.toggle("lbl", n.type === "concept" && ((state.labels && showAllLabels) || (hasFocus && near.has(n.id)) || sel.has(n.id) || matches(n) || (!!emphLink && (n === emphLink.a || n === emphLink.b))));
      });
      let onCount = 0;
      links.forEach((l) => { l._on = !isStruct(l.type) && linkVisible(l) && focusList.some((f) => l.s === f.id || l.t === f.id) && (!tf || l.type === tf); if (l._on) onCount++; });
      links.forEach((l) => {
        const vis = linkVisible(l); l.el.style.display = vis ? "" : "none";
        if (l.lbl) l.lbl.style.display = "none";
        if (!vis) return;
        l.el.setAttribute("x1", l.a.x); l.el.setAttribute("y1", l.a.y); l.el.setAttribute("x2", l.b.x); l.el.setAttribute("y2", l.b.y);
        l.el.classList.toggle("on", !!l._on);
        l.el.classList.toggle("emph", l === emphLink);
        l.el.classList.toggle("dim", !!((hasFocus && !l._on) || (!hasFocus && state.q)) && l !== emphLink);
        if (l.lbl && ((l._on && onCount <= 40) || l === emphLink)) { l.lbl.style.display = ""; l.lbl.setAttribute("x", (l.a.x + l.b.x) / 2); l.lbl.setAttribute("y", (l.a.y + l.b.y) / 2 - 3); }
      });
    }

    // ---- panel
    const chip = (n) => `<button class="pchip" data-id="${n.id}" style="--wc:${col(n)}">${esc(n.label)}</button>`;
    const other = (l, n) => (l.a === n ? l.b : l.a);
    const tag = (n) => (mode === "course" ? (n.week === 5 ? "Capstone" : "Week " + n.week) : "Theme " + grp(n));
    const hubName = (day) => (dayNode(day) || {}).name || "";
    const pconcepts = (title, arr) => (arr.length ? `<h4>${title}</h4><div class="pchips">${arr.map(chip).join("")}</div>` : "");
    function showPanel(n) {
      let head = "";
      if (sel.size > 1) head = `<div class="pselhead"><h4>${sel.size} elements selected</h4><div class="pchips">${[...sel].map((id) => { const x = byId[id]; return `<span class="pselchip${x === n ? " cur" : ""}" style="--wc:${col(x)}"><button data-id="${x.id}" class="pselb">${esc(x.type === "day" || x.type === "topic" ? "Day " + x.day : x.label)}</button><button data-rm="${x.id}" aria-label="Remove ${esc(x.label)}" class="pselx">×</button></span>`; }).join("")}</div></div>`;
      if (!n) {
        const nc = g.nodes.filter((x) => x.type === "concept").length;
        const legendT = mode === "topics" ? `<h4>Themes</h4><div class="pchips">${groups.map((x) => `<button class="pchip" data-theme="${x.id}" style="--wc:${cfg.color(x.id)}">${esc(x.label)}</button>`).join("")}</div>` : "";
        panel.innerHTML = `<h3>Explore the graph</h3><p class="sub">Click a ${mode === "topics" ? "topic or concept" : "phase, day or concept"}. Definitions come from the study guides, and each links to the section where it is taught.</p><p class="sub">Scroll to zoom, drag the background to pan, drag a node to rearrange. Shift-click adds to the selection. Labels for all concepts appear when you zoom in.</p><div class="gstats"><div><b>${nc}</b><span>concepts</span></div><div><b>30</b><span>${mode === "topics" ? "topics" : "days"}</span></div><div><b>${links.filter((l) => !isStruct(l.type) && l.type !== "defines").length}</b><span>relationships</span></div></div>${legendT}`;
        return;
      }
      if (mode === "topics") { panel.innerHTML = head + pairsHTML() + topicsDetail(n); if (n.type === "concept" && window.solUsage) window.solUsage(n.id, panel.querySelector("#gsolx")); return; }
      let h = "";
      if (n.type === "concept") {
        h += `<span class="eyebrow">Concept · ${esc(mode === "topics" ? groupName(grp(n)) : tag(n))}</span><h3>${esc(n.label)}</h3>`;
        n.defs.forEach((d) => {
          h += `<div class="pdef"><span class="m">Day ${d.day} · ${esc(hubName(d.day))}</span><p>${esc(d.def)}</p><button class="btn primary pbtn" data-open="${d.day}" data-sec="${d.sec}">Open in study guide: ${esc(secTitle(d.day, d.sec))}</button></div>`;
        });
        const ment = adj[n.id].filter((l) => l.type === "mentions" || l.type === "discussed");
        if (ment.length) h += `<h4>Also discussed in</h4><div class="plist">${ment.map((l) => { const d = other(l, n); return `<button class="plink" data-open="${d.day}" data-sec="${l.sec}"><b>Day ${d.day}</b> ${esc(secTitle(d.day, l.sec))}</button>`; }).join("")}</div>`;
        h += pconcepts("Defined in terms of or defining", adj[n.id].filter((l) => l.type === "related").map((l) => other(l, n)));
        const co = adj[n.id].filter((l) => l.type === "cooccur");
        if (co.length) h += `<h4>Often taught alongside</h4><div class="plist">${co.sort((a, b) => b.w - a.w).map((l) => { const o = other(l, n); return `<button class="plink" data-id="${o.id}"><b>${esc(o.label)}</b> <span class="m">in ${l.w} sections</span></button>`; }).join("")}</div>`;
      } else if (n.type === "day" || n.type === "topic") {
        h += `<span class="eyebrow">Day ${n.day} · ${esc(mode === "topics" ? groupName(grp(n)) : tag(n))}</span><h3>${esc(n.name)}</h3><p>${esc(n.sum || "")}</p>
          <div class="pbtns"><button class="btn primary pbtn" data-open="${n.day}">Study guide</button><a class="btn" href="#day-${n.day}">Overview</a><a class="btn" href="#day-${n.day}-practice">Quiz</a></div>
          <h4>Jump to a section</h4><div class="plist">${(g.sections[n.day] || []).map((s, i) => `<button class="plink" data-open="${n.day}" data-sec="${i}">${esc(s)}</button>`).join("")}</div>`;
        h += pconcepts("Concepts defined here", adj[n.id].filter((l) => l.type === "defines").map((l) => other(l, n)));
        h += pconcepts("Concepts discussed here", adj[n.id].filter((l) => l.type === "mentions" || l.type === "discussed").map((l) => other(l, n)));
        if (mode === "topics") {
          const out = adj[n.id].filter((l) => l.type === "refs" && l.a === n), inc = adj[n.id].filter((l) => l.type === "refs" && l.b === n);
          const tl = (l, o) => `<button class="plink" data-open="${l.a.day}" data-sec="${l.sec}"><b>Day ${o.day}</b> ${esc(o.label)} <span class="m">${l.w}×</span></button>`;
          if (out.length) h += `<h4>Refers to</h4><div class="plist">${out.map((l) => tl(l, l.b)).join("")}</div>`;
          if (inc.length) h += `<h4>Referred to by</h4><div class="plist">${inc.map((l) => tl(l, l.a)).join("")}</div>`;
          const sh = adj[n.id].filter((l) => l.type === "shares");
          if (sh.length) h += `<h4>Shares concepts with</h4><div class="plist">${sh.sort((a, b) => b.w - a.w).map((l) => { const o = other(l, n); return `<button class="plink" data-id="${o.id}"><b>${esc(o.label)}</b> <span class="m">via ${esc(l.via.slice(0, 3).join(", "))}</span></button>`; }).join("")}</div>`;
        }
      } else {
        const w = C.weeks.find((x) => x.id === n.week), ds = g.nodes.filter((d) => d.type === "day" && d.week === n.week);
        h += `<span class="eyebrow">${n.label}</span><h3>${esc(n.name)}</h3><p>${esc(w.goal)}</p><p class="sub"><b>Ships:</b> ${esc(w.build)}</p><h4>Days</h4><div class="pchips">${ds.map((d) => `<button class="pchip" data-id="${d.id}" style="--wc:${col(d)}">${d.day}. ${esc(d.name)}</button>`).join("")}</div>`;
      }
      panel.innerHTML = head + h;
    }
    // ---- explained connections (topic graph): what links this node to each neighbor, with the evidence
    const REL_CHIP = { defines: "Defines", related: "Defined in terms of", discussed: "Discussed in", cooccur: "Appears with", refs: "Topic references", shares: "Shared concepts" };
    function why(l, n, o) {
      const plural = (k) => (k > 1 ? "s" : "");
      switch (l.type) {
        case "defines": return n.type === "topic" ? `Day ${n.day} introduces ${o.label} here.` : `${n.label} is defined on Day ${o.day}, in "${o.name}".`;
        case "discussed": return n.type === "topic" ? `Day ${n.day} uses ${o.label} without defining it. It is defined on Day ${o.day}.` : `${n.label} (defined on Day ${n.day}) comes up again on Day ${o.day}, in "${o.name}".`;
        case "related": { if (l.dir === "both") return `${n.label} and ${o.label} are defined in terms of each other.`; const nUses = (l.dir === "s>t") === (l.s === n.id); return nUses ? `The definition of ${n.label} relies on ${o.label}.` : `The definition of ${o.label} relies on ${n.label}.`; }
        case "cooccur": return `They appear together in ${l.w} section${plural(l.w)}, so the guides teach them side by side.`;
        case "refs": return n === l.a ? `Day ${n.day} points to Day ${o.day} (${o.label})${l.w > 1 ? ", " + l.w + " times" : ""}.` : `Day ${o.day} (${o.label}) points back to Day ${n.day}${l.w > 1 ? ", " + l.w + " times" : ""}.`;
        case "shares": return `They overlap on ${l.w} concepts, for example ${l.via.slice(0, 4).join(", ")}.`;
      }
      return "";
    }
    function rowHTML(l, n) {
      const o = other(l, n);
      const src = l.evd != null ? `<button class="rsrc" data-open="${l.evd}" data-sec="${l.evs}">Read in Day ${l.evd}: ${esc(secTitle(l.evd, l.evs))}</button>` : "";
      return `<div class="rrow" data-lk="${l._i}"><div class="rhead"><button class="pchip" data-id="${o.id}" style="--wc:${col(o)}">${esc(o.type === "topic" ? "Day " + o.day + ": " + o.label : o.label)}</button><span class="rrel gk-${l.type}">${REL[l.type]}</span></div><p class="rwhy">${esc(why(l, n, o))}</p>${(o.type === "concept" ? (o.defs[0] || {}).def : o.sum) ? `<p class="edef"><b>${esc(o.label)}:</b> ${esc(((o.type === "concept" ? o.defs[0].def : o.sum)).slice(0, 150))}</p>` : ""}${l.ev ? `<blockquote class="rev">${esc(l.ev)}</blockquote>` : ""}${src}</div>`;
    }
    function topicsDetail(n) {
      const L = adj[n.id]; let h = "";
      if (n.type === "concept") {
        h += `<span class="eyebrow">Concept · ${esc(groupName(grp(n)))}</span><h3>${esc(n.label)}</h3>`;
        n.defs.forEach((d) => { h += `<div class="pdef"><span class="m">Day ${d.day} · ${esc(hubName(d.day))}</span><p>${esc(d.def)}</p><button class="btn primary pbtn" data-open="${d.day}" data-sec="${d.sec}">Open in study guide: ${esc(secTitle(d.day, d.sec))}</button></div>`; });
      } else {
        h += `<span class="eyebrow">Day ${n.day} · ${esc(groupName(grp(n)))}</span><h3>${esc(n.name)}</h3><p>${esc(n.sum || "")}</p><div class="pbtns"><button class="btn primary pbtn" data-open="${n.day}">Study guide</button><a class="btn" href="#el-${n.id}">Element page</a><a class="btn" href="#day-${n.day}">Overview</a><a class="btn" href="#day-${n.day}-practice">Quiz</a></div>`;
      }
      if (n.type === "concept") h += `<div class="pbtns"><a class="btn" href="#el-${n.id}">Open element page: mind map and all relationships</a></div>`;
      const counts = {}; L.forEach((l) => (counts[l.type] = (counts[l.type] || 0) + 1));
      const order = ["defines", "discussed", "refs", "related", "shares", "cooccur"].filter((t) => counts[t]);
      h += `<h4>How it connects · ${L.length} link${L.length === 1 ? "" : "s"}</h4><p class="sub" style="font-size:13px">Highlighted in the chart. Hover a row to find its link, or filter by type.</p><div class="pchips"><button class="rsum${typeFocus ? "" : " on"}" data-tf="">All ${L.length}</button>${order.map((t) => `<button class="rsum${typeFocus === t ? " on" : ""}" data-tf="${t}">${REL_CHIP[t]} ${counts[t]}</button>`).join("")}</div>`;
      const spec = n.type === "concept"
        ? [["Where it is defined", (l) => l.type === "defines"], ["Where it is discussed", (l) => l.type === "discussed"], ["Defined in terms of each other", (l) => l.type === "related"], ["Taught alongside", (l) => l.type === "cooccur"]]
        : [["Concepts it defines", (l) => l.type === "defines"], ["Concepts it discusses without defining", (l) => l.type === "discussed"], ["Points back to", (l) => l.type === "refs" && l.a === n], ["Referred to by", (l) => l.type === "refs" && l.b === n], ["Topics with overlapping concepts", (l) => l.type === "shares"]];
      spec.forEach(([title, f]) => {
        let rows = L.filter(f); if (typeFocus) rows = rows.filter((l) => l.type === typeFocus); if (!rows.length) return;
        rows.sort((x, y) => (y.w || 0) - (x.w || 0));
        h += `<details class="rgroup" ${rows.length <= 6 || typeFocus ? "open" : ""}><summary>${title} <span class="m">${rows.length}</span></summary>${rows.map((l) => rowHTML(l, n)).join("")}</details>`;
      });
      if (n.type === "concept") h += `<div id="gsolx"></div>`;
      if (n.type === "topic") h += `<h4>Jump to a section</h4><div class="plist">${(g.sections[n.day] || []).map((s, i) => `<button class="plink" data-open="${n.day}" data-sec="${i}">${esc(s)}</button>`).join("")}</div>`;
      return h;
    }
    function pairsHTML() {
      if (sel.size < 2) return "";
      const ids = [...sel], pairs = [];
      for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) pairs.push([byId[ids[i]], byId[ids[j]]]);
      const nbrs = (x) => new Set(adj[x.id].map((l) => other(l, x).id));
      let h = `<div class="pairs"><h4>How the selected elements connect</h4>`;
      pairs.slice(0, 10).forEach(([a, b]) => {
        const direct = adj[a.id].filter((l) => other(l, a) === b);
        h += `<div class="pair"><div class="ptitle"><b>${esc(a.label)}</b> <span class="m">and</span> <b>${esc(b.label)}</b></div>`;
        if (direct.length) h += direct.map((l) => rowHTML(l, a)).join("");
        else { const na = nbrs(a), common = [...nbrs(b)].filter((x) => na.has(x) && !sel.has(x)).map((x) => byId[x]); h += `<p class="rwhy">No direct link.${common.length ? " They are connected through:" : " They share no neighbors."}</p>${common.length ? `<div class="pchips">${common.slice(0, 8).map(chip).join("")}</div>` : ""}`; }
        h += `</div>`;
      });
      if (pairs.length > 10) h += `<p class="sub">Showing 10 of ${pairs.length} pairs.</p>`;
      return h + `</div>`;
    }
    // selection API: replace (default) or toggle (add), keeps dropdown checkboxes in sync
    const last = () => (sel.size ? byId[[...sel].pop()] : null);
    const visSel = () => [...isoSet].map((id) => byId[id]).filter((x) => state.groups.has(grp(x)));
    function setSel(n, add, center) {
      typeFocus = null; emphLink = null;
      if (!n) { sel.clear(); active = null; }
      else if (add) { if (sel.has(n.id)) { sel.delete(n.id); active = last(); } else { sel.add(n.id); active = n; } }
      else { sel.clear(); sel.add(n.id); active = n; }
      computeIso(); showPanel(active); syncList(); refresh();
      if (center && n && sel.has(n.id)) focusOn(n);
      if (state.isolate && sel.size) fitNodes(visSel());
    }
    const select = (n, center, add) => setSel(n, add, center);
    panel.onmouseover = (e) => { const r = e.target.closest(".rrow"); const l = r ? links[+r.dataset.lk] : null; if (l !== emphLink) { emphLink = l; refresh(); } };
    panel.onmouseleave = () => { if (emphLink) { emphLink = null; refresh(); } };
    panel.onclick = (e) => {
      const tfb = e.target.closest("[data-tf]"); if (tfb) { typeFocus = tfb.dataset.tf || null; emphLink = null; computeIso(); showPanel(active); refresh(); return; }
      const o = e.target.closest("[data-open]");
      if (o) return window.openStudy(+o.dataset.open, o.dataset.sec === undefined ? null : +o.dataset.sec);
      const th = e.target.closest("[data-theme]");
      if (th) { const id = +th.dataset.theme; sel.clear(); g.nodes.forEach((x) => { if (grp(x) === id) sel.add(x.id); }); active = last(); computeIso(); showPanel(active); syncList(); refresh(); fitNodes([...sel].map((i) => byId[i])); return; }
      const rm = e.target.closest("[data-rm]"); if (rm) { sel.delete(rm.dataset.rm); active = last(); computeIso(); showPanel(active); syncList(); refresh(); return; }
      const c = e.target.closest("[data-id]"); if (c) { const n = byId[c.dataset.id]; if (sel.has(n.id) && sel.size > 1) { active = n; showPanel(n); refresh(); focusOn(n); } else select(n, true, e.shiftKey || e.ctrlKey || e.metaKey); }
    };

    // ---- pointer interaction: pan, zoom, node drag
    const pt = (ev) => { const r = svg.getBoundingClientRect(); return { x: ((ev.clientX - r.left) / r.width) * VW, y: ((ev.clientY - r.top) / r.height) * VH }; };
    let drag = null, moved = false, raf = 0, alpha = 0;
    function reheat() { alpha = 0.35; if (!raf) raf = requestAnimationFrame(loop); }
    function loop() { tick(alpha, g.nodes); alpha *= 0.94; refresh(); raf = alpha > 0.02 ? requestAnimationFrame(loop) : 0; }
    svg.addEventListener("pointerdown", (ev) => {
      const gn = ev.target.closest(".gn"), p = pt(ev); moved = false;
      drag = gn ? { node: gn.__n, p } : { pan: true, p, v: { ...view } };
      svg.setPointerCapture(ev.pointerId);
    });
    svg.addEventListener("pointermove", (ev) => {
      if (!drag) { const gn = ev.target.closest && ev.target.closest(".gn"); const n = gn ? gn.__n : null; if (n !== hoverN) { hoverN = n; refresh(); } return; }
      const p = pt(ev), dx = p.x - drag.p.x, dy = p.y - drag.p.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
      if (drag.pan) { view.x = drag.v.x + dx; view.y = drag.v.y + dy; apply(); }
      else if (moved) { drag.node.fixed = true; drag.node.x = (p.x - view.x) / view.k; drag.node.y = (p.y - view.y) / view.k; reheat(); }
    });
    const end = (ev) => {
      if (!drag) return;
      if (drag.node) { drag.node.fixed = false; if (!moved) select(drag.node, false, ev.shiftKey || ev.ctrlKey || ev.metaKey); }
      else if (!moved) select(null);
      drag = null;
    };
    svg.addEventListener("pointerup", end); svg.addEventListener("pointercancel", end);
    svg.addEventListener("pointerleave", () => { if (!drag && hoverN) { hoverN = null; refresh(); } });
    svg.addEventListener("wheel", (ev) => {
      ev.preventDefault(); const p = pt(ev), f = ev.deltaY < 0 ? 1.15 : 1 / 1.15, k = Math.min(5, Math.max(0.25, view.k * f)), r = k / view.k;
      view.x = p.x - (p.x - view.x) * r; view.y = p.y - (p.y - view.y) * r; view.k = k; apply(); refresh();
    }, { passive: false });
    svg.addEventListener("keydown", (ev) => { if ((ev.key === "Enter" || ev.key === " ") && ev.target.closest(".gn")) { ev.preventDefault(); select(ev.target.closest(".gn").__n, true); } });
    const zoomBy = (f) => { const k = Math.min(5, Math.max(0.25, view.k * f)), r = k / view.k; view.x = VW / 2 - (VW / 2 - view.x) * r; view.y = VH / 2 - (VH / 2 - view.y) * r; view.k = k; apply(); refresh(); };
    document.getElementById("gz-in").onclick = () => zoomBy(1.3);
    document.getElementById("gz-out").onclick = () => zoomBy(1 / 1.3);
    document.getElementById("gz-fit").onclick = fit;

    // ---- toolbar: group chips (phases or themes) and relationship layers
    const gbox = document.getElementById("ggroups");
    gbox.innerHTML = groups.map((x) => `<button class="gchip on" data-g="${x.id}" style="--wc:${cfg.color(x.id)}" aria-pressed="true">${esc(x.label)}</button>`).join("");
    gbox.querySelectorAll(".gchip").forEach((b) => b.onclick = () => {
      const id = +b.dataset.g; state.groups.has(id) ? state.groups.delete(id) : state.groups.add(id);
      b.classList.toggle("on", state.groups.has(id)); b.setAttribute("aria-pressed", state.groups.has(id));
      if (!state.groups.has(id)) { [...sel].forEach((s) => { if (grp(byId[s]) === id) sel.delete(s); }); active = last(); syncList(); showPanel(active); }
      computeIso(); refresh();
    });
    document.querySelectorAll(".gchip[data-l]").forEach((b) => b.onclick = () => {
      const k = b.dataset.l, on = !(k in layerOn ? layerOn[k] : state[k]);
      if (k in layerOn) layerOn[k] = on; else state[k] = on;
      b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); computeIso(); refresh();
      if (k === "isolate") { if (state.isolate && sel.size) fitNodes(visSel()); else fit(); }
    });

    // ---- searchable checkbox dropdown
    const q = document.getElementById("gq"), drop = document.getElementById("gdrop"), list = document.getElementById("glist"), info = document.getElementById("gdinfo"), count = document.getElementById("gcount");
    const rank = {}; cfg.dropdown.forEach(([t], i) => (rank[t] = i));
    const items = g.nodes.filter((n) => n.type in rank).sort((x, y) => (rank[x.type] - rank[y.type]) || (x.day != null && y.day != null && x.type !== "concept" ? x.day - y.day : x.type === "week" ? x.week - y.week : x.label.localeCompare(y.label)));
    const nm = (n) => (n.type === "day" || n.type === "topic" ? "Day " + n.day + ": " + n.name : n.type === "week" ? n.label + ": " + n.name : n.label);
    let shown = [];
    function renderList() {
      const t = state.q; shown = items.filter((n) => !t || nm(n).toLowerCase().includes(t));
      list.innerHTML = cfg.dropdown.map(([ty, title]) => { const rows = shown.filter((n) => n.type === ty); if (!rows.length) return ""; return `<div class="ggroup" role="presentation">${title} <span class="m">${rows.length}</span></div>` + rows.map((n) => `<label class="grow" role="option" aria-selected="${sel.has(n.id)}"><input type="checkbox" data-id="${n.id}" ${sel.has(n.id) ? "checked" : ""}><i class="gdot" style="--wc:${col(n)}"></i><span class="gtxt">${esc(nm(n))}</span><span class="gmeta">${n.type === "concept" ? "Day " + n.day : ""}</span></label>`).join(""); }).join("") || `<p class="sub" style="padding:10px 12px">No elements match.</p>`;
      info.textContent = shown.length + " of " + items.length + " shown";
    }
    function syncList() { count.textContent = sel.size; list.querySelectorAll("input[type=checkbox]").forEach((c) => { const on = sel.has(c.dataset.id); c.checked = on; c.closest(".grow").setAttribute("aria-selected", on); }); }
    const selBtn = document.getElementById("gsel");
    const openDrop = () => { if (!drop.hidden) return; drop.hidden = false; q.setAttribute("aria-expanded", "true"); selBtn.setAttribute("aria-expanded", "true"); };
    const closeDrop = () => { drop.hidden = true; q.setAttribute("aria-expanded", "false"); selBtn.setAttribute("aria-expanded", "false"); };
    renderList(); syncList();
    q.onfocus = openDrop; q.onclick = openDrop;
    q.oninput = () => { state.q = q.value.trim().toLowerCase(); openDrop(); renderList(); refresh(); };
    q.onkeydown = (ev) => {
      if (ev.key === "Enter") { ev.preventDefault(); const m = shown[0]; if (m) setSel(m, true, true); }
      else if (ev.key === "Escape") { if (!drop.hidden) closeDrop(); else if (state.q) { q.value = ""; state.q = ""; renderList(); refresh(); } }
      else if (ev.key === "ArrowDown") { const f = list.querySelector("input"); if (f) { ev.preventDefault(); f.focus(); } }
    };
    selBtn.onclick = () => (drop.hidden ? (openDrop(), q.focus()) : closeDrop());
    list.onchange = (ev) => {
      const c = ev.target.closest("input[type=checkbox]"); if (!c) return; const n = byId[c.dataset.id];
      if (c.checked) { sel.add(n.id); active = n; } else { sel.delete(n.id); active = last(); }
      computeIso(); showPanel(active); syncList(); refresh();
      if (sel.size === 1 && c.checked) focusOn(n); else if (sel.size > 1) fitNodes([...sel].map((id) => byId[id]));
    };
    document.getElementById("gall").onclick = () => { shown.forEach((n) => sel.add(n.id)); active = shown.length ? shown[shown.length - 1] : active; computeIso(); showPanel(active); syncList(); refresh(); if (sel.size) fitNodes([...sel].map((id) => byId[id])); };
    document.getElementById("gnone").onclick = () => setSel(null);
    document.getElementById("gdone").onclick = closeDrop;
    const outside = (ev) => { if (!alive()) return document.removeEventListener("pointerdown", outside); if (!ev.target.closest("#gcombo")) closeDrop(); };
    document.addEventListener("pointerdown", outside);

    // ---- full screen (CSS overlay, works inside sandboxed frames) and reset
    const app = document.getElementById("gapp"), fullBtn = document.getElementById("gfull");
    function setFull(on) { app.classList.toggle("full", on); document.body.classList.toggle("gnoscroll", on); fullBtn.textContent = on ? "Exit full screen" : "Open full screen"; fullBtn.setAttribute("aria-pressed", on); requestAnimationFrame(() => { sizeSvg(); fit(); }); }
    fullBtn.onclick = () => setFull(!app.classList.contains("full"));
    const escKey = (ev) => { if (!alive()) { document.removeEventListener("keydown", escKey); document.body.classList.remove("gnoscroll"); return; } if (ev.key === "Escape" && app.classList.contains("full") && drop.hidden) setFull(false); };
    document.addEventListener("keydown", escKey);
    const onResize = () => { if (!alive()) return window.removeEventListener("resize", onResize); sizeSvg(); refresh(); };
    window.addEventListener("resize", onResize);
    document.getElementById("greset").onclick = () => {
      sel.clear(); active = null; state.q = ""; q.value = ""; state.isolate = false; state.labels = true; state.groups = new Set(groupIds);
      cfg.layers.forEach((l) => (layerOn[l.key] = l.on));
      gbox.querySelectorAll(".gchip").forEach((b) => { b.classList.add("on"); b.setAttribute("aria-pressed", "true"); });
      document.querySelectorAll(".gchip[data-l]").forEach((b) => { const k = b.dataset.l, on = k === "labels" ? true : k === "isolate" ? false : layerOn[k]; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
      computeIso(); renderList(); syncList(); showPanel(null); closeDrop(); fit();
    };

    showPanel(null); fit();
    if (window.__focusNode && byId[window.__focusNode]) { const fid = window.__focusNode; window.__focusNode = null; setTimeout(() => alive() && setSel(byId[fid], false, true), 700); }
    window.__graph = { mode, select: (id) => setSel(byId[id], false, true), add: (id) => setSel(byId[id], true, true), count: g.nodes.length, selSize: () => sel.size };
  }
})();
