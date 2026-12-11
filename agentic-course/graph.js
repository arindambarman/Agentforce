/* Knowledge graph view: force layout, zoom and pan, search, filters, deep links into study guide sections. */
(function () {
  const C = window.COURSE;
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const NS = "http://www.w3.org/2000/svg";
  let G = null, loading = null;
  const load = () => loading || (loading = fetch("study/graph.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }));

  window.openStudy = function (day, sec) {
    window.__pendingSec = sec == null ? null : sec;
    location.hash = "day-" + day + "-study";
  };

  window.renderGraphPage = function () {
    const phases = C.weeks.map((w) => `<button class="gchip on" data-w="${w.id}" style="--wc:var(--w${w.id})" aria-pressed="true">${w.id === 5 ? "Capstone" : "Week " + w.id}: ${esc(w.name)}</button>`).join("");
    return `<div class="hero ghero" style="padding-bottom:10px;gap:8px"><div class="eyebrow">Knowledge graph</div><h1>Every concept, linked to where it is taught</h1>
      <p class="lead">Built from all 30 study guides. Search for any element, tick it in the list, and open its study guide section.</p></div>
      <div id="gapp" class="gapp">
      <div class="gtools">
        <div class="grow1">
          <div class="gcombo" id="gcombo">
            <label class="gsearch"><span class="sr">Search elements</span><input id="gq" type="text" role="combobox" aria-expanded="false" aria-controls="gdrop" aria-autocomplete="list" placeholder="Search phases, days and concepts" autocomplete="off"></label>
            <button class="gbtn" id="gsel" aria-haspopup="listbox" aria-expanded="false">Selected: <b id="gcount">0</b></button>
            <div class="gdrop" id="gdrop" hidden>
              <div class="gdrophead"><span id="gdinfo" class="m"></span><span><button class="glink" id="gall" type="button">Tick all shown</button><button class="glink" id="gnone" type="button">Clear</button><button class="glink" id="gdone" type="button">Done</button></span></div>
              <div class="gdroplist" id="glist" role="listbox" aria-multiselectable="true"></div>
            </div>
          </div>
          <button class="gbtn" id="gfull" aria-pressed="false">Open full screen</button>
          <button class="gbtn" id="greset">Show complete graph</button>
        </div>
        <div class="gchips" role="group" aria-label="Phases">${phases}</div>
        <div class="gchips" role="group" aria-label="Link layers">
          <button class="gchip on" data-l="related" aria-pressed="true">Concept links</button>
          <button class="gchip on" data-l="mentions" aria-pressed="true">Cross-day mentions</button>
          <button class="gchip" data-l="next" aria-pressed="false">Day order</button>
          <button class="gchip on" data-l="labels" aria-pressed="true">Concept labels</button>
          <button class="gchip" data-l="isolate" aria-pressed="false">Show only selection and neighbors</button>
        </div>
      </div>
      <div class="gwrap">
        <div class="gstage"><svg id="gsvg" viewBox="0 0 1000 680" role="img" aria-label="Knowledge graph of the course. Use the search box or the side panel to explore."></svg>
          <div class="gzoom"><button id="gz-in" aria-label="Zoom in">+</button><button id="gz-out" aria-label="Zoom out">−</button><button id="gz-fit" aria-label="Fit graph">Fit</button></div>
          <div class="glegend"><span><i class="lw"></i>Phase</span><span><i class="ld"></i>Day</span><span><i class="lc"></i>Concept</span><span><i class="lm"></i>Mentioned in</span></div>
        </div>
        <aside class="gpanel" id="gpanel" aria-live="polite"></aside>
      </div></div>`;
  };

  window.initGraph = function () {
    const svg = document.getElementById("gsvg"), panel = document.getElementById("gpanel");
    if (!svg) return;
    panel.innerHTML = `<p class="sub">Loading graph...</p>`;
    load().then((g) => { if (document.getElementById("gsvg") === svg) build(g, svg, panel); })
      .catch(() => { panel.innerHTML = `<div class="callout warn"><b>Graph data is not available.</b> If you opened this file from disk, serve the folder over HTTP.</div>`; });
  };

  function build(g, svg, panel) {
    G = g;
    const byId = {}; g.nodes.forEach((n) => (byId[n.id] = n));
    const links = g.links.map((l) => ({ ...l, a: byId[l.s], b: byId[l.t] })).filter((l) => l.a && l.b);
    const adj = {}; g.nodes.forEach((n) => (adj[n.id] = []));
    links.forEach((l) => { if (l.type !== "next" && l.type !== "contains") { adj[l.s].push(l); adj[l.t].push(l); } });
    const secTitle = (day, sec) => (g.sections[day] && g.sections[day][sec]) || "";
    const weekInfo = (id) => C.weeks.find((w) => w.id === id);

    // ---- initial layout: phases on a ring, days around phases, concepts around their day
    const ang = (i, n) => (i / n) * Math.PI * 2 - Math.PI / 2;
    const weeks = g.nodes.filter((n) => n.type === "week");
    weeks.forEach((w, i) => { w.x = Math.cos(ang(i, weeks.length)) * 330; w.y = Math.sin(ang(i, weeks.length)) * 270; });
    const daysOf = (w) => g.nodes.filter((n) => n.type === "day" && n.week === w);
    weeks.forEach((w) => daysOf(w.week).forEach((d, i, a) => { const t = ang(i, a.length); d.x = w.x + Math.cos(t) * 110; d.y = w.y + Math.sin(t) * 90; }));
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
    g.nodes.filter((n) => n.type === "concept").forEach((c) => { const d = byId["d" + c.day]; c.x = d.x + rnd() * 90; c.y = d.y + rnd() * 90; });

    const anchor = {}; weeks.forEach((w) => { anchor[w.week] = { x: w.x * 1.25, y: w.y * 1.25 }; });
    const R = { week: 24, day: 13 };
    g.nodes.forEach((n) => { n.r = n.type === "concept" ? 4.5 + Math.min(n.deg, 10) * 0.55 : R[n.type]; });
    const charge = { week: 4200, day: 1500, concept: 330 };
    const spring = { contains: [150, 0.07], next: [90, 0.008], defines: [46, 0.1], related: [130, 0.006], mentions: [220, 0.0015] };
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
        const an = anchor[a.week], kc = a.type === "week" ? 0.06 : 0.012;
        a.vx += (an.x - a.x) * kc * alpha; a.vy += (an.y - a.y) * kc * alpha;
      }
      links.forEach((l) => {
        const [len, k] = spring[l.type], a = l.a, b = l.b, dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        const f = (d - len) * k * alpha, fx = (dx / d) * f, fy = (dy / d) * f;
        if (!a.fixed) { a.vx += fx; a.vy += fy; } if (!b.fixed) { b.vx -= fx; b.vy -= fy; }
      });
      nodes.forEach((n) => { if (n.fixed) { n.vx = n.vy = 0; return; } n.vx *= 0.82; n.vy *= 0.82; n.x += n.vx * 4; n.y += n.vy * 4; });
    }
    g.nodes.forEach((n) => { n.vx = 0; n.vy = 0; });
    for (let i = 0, a = 1; i < 520; i++, a = Math.max(0.03, a * 0.99)) tick(a, g.nodes);

    // ---- draw
    const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); (parent || svg).appendChild(e); return e; };
    svg.innerHTML = "";
    const vp = el("g", { id: "gvp" });
    const lg = el("g", {}, vp), ng = el("g", {}, vp);
    links.forEach((l) => { l.el = el("line", { class: "gl gl-" + l.type }, lg); });
    g.nodes.forEach((n) => {
      const grp = el("g", { class: "gn gn-" + n.type + " gw" + n.week, tabindex: "0", role: "button", "aria-label": (n.type === "day" ? "Day " + n.day + ": " : n.type === "week" ? "" : "Concept: ") + (n.name || n.label) }, ng);
      el("circle", { r: n.r }, grp);
      if (n.type === "day") { const t = el("text", { "text-anchor": "middle", dy: "4", class: "gt-day" }, grp); t.textContent = n.label; }
      if (n.type === "week") { const t = el("text", { "text-anchor": "middle", dy: "-30", class: "gt-week" }, grp); t.textContent = n.label; const t2 = el("text", { "text-anchor": "middle", dy: "5", class: "gt-weekin" }, grp); t2.textContent = "W" + n.week; if (n.week === 5) t2.textContent = "C"; }
      if (n.type === "concept") { const t = el("text", { x: n.r + 4, dy: "3.5", class: "gt-c" }, grp); t.textContent = n.label; }
      const ti = el("title", {}, grp); ti.textContent = n.type === "concept" ? n.label : (n.type === "day" ? "Day " + n.day + ": " + n.name : n.label + ": " + n.name);
      n.el = grp; grp.__n = n;
    });

    // ---- view state
    let VW = 1000, VH = 680;
    const sizeSvg = () => { const r = svg.getBoundingClientRect(); if (r.width > 50 && r.height > 50) { VW = r.width; VH = r.height; svg.setAttribute("viewBox", `0 0 ${VW} ${VH}`); } };
    sizeSvg();
    let view = { x: 0, y: 0, k: 1 }, hoverN = null;
    const sel = new Set(); let active = null;
    const state = { weeks: new Set([1, 2, 3, 4, 5]), related: true, mentions: true, next: false, labels: true, isolate: false, q: "" };
    const apply = () => vp.setAttribute("transform", `translate(${view.x} ${view.y}) scale(${view.k})`);
    function fit() {
      const vis = g.nodes.filter((n) => state.weeks.has(n.week));
      if (!vis.length) return;
      const q = (a, p) => { const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.max(0, Math.round(p * (b.length - 1))))]; };
      const xs = vis.map((n) => n.x), ys = vis.map((n) => n.y), x0 = q(xs, 0.02) - 40, x1 = q(xs, 0.98) + 120, y0 = q(ys, 0.02) - 50, y1 = q(ys, 0.98) + 40;
      const k = Math.min(VW / (x1 - x0), VH / (y1 - y0));
      view = { k, x: VW / 2 - ((x0 + x1) / 2) * k, y: VH / 2 - ((y0 + y1) / 2) * k }; apply(); refresh();
    }
    function focusOn(n) { const k = Math.max(view.k, 1.6); view = { k, x: VW / 2 - n.x * k, y: VH / 2 - n.y * k }; apply(); refresh(); }
    function fitNodes(list) { if (!list.length) return fit(); const xs = list.map((n) => n.x), ys = list.map((n) => n.y), x0 = Math.min(...xs) - 70, x1 = Math.max(...xs) + 150, y0 = Math.min(...ys) - 60, y1 = Math.max(...ys) + 60; const k = Math.min(2.2, VW / (x1 - x0), VH / (y1 - y0)); view = { k, x: VW / 2 - ((x0 + x1) / 2) * k, y: VH / 2 - ((y0 + y1) / 2) * k }; apply(); refresh(); }
    function neighborsOf(n, set) {
      set.add(n.id);
      links.forEach((l) => { if (l.type === "contains" || l.type === "next") { if (n.type !== "concept" && (l.s === n.id || l.t === n.id)) { set.add(l.s); set.add(l.t); } } else if (l.s === n.id || l.t === n.id) { set.add(l.s); set.add(l.t); } });
    }
    let isoSet = null;
    function computeIso() { isoSet = null; if (state.isolate && sel.size) { isoSet = new Set(); sel.forEach((id) => neighborsOf(byId[id], isoSet)); } }
    function nodeVisible(n) { return state.weeks.has(n.week) && (!isoSet || isoSet.has(n.id)); }
    function linkVisible(l) {
      if (!nodeVisible(l.a) || !nodeVisible(l.b)) return false;
      if (l.type === "related") return state.related; if (l.type === "mentions") return state.mentions; if (l.type === "next") return state.next; return true;
    }
    const matches = (n) => state.q && n.type === "concept" && n.label.toLowerCase().includes(state.q) || (state.q && n.type === "day" && ("day " + n.day + " " + n.name).toLowerCase().includes(state.q));
    function refresh() {
      const focusList = hoverN ? [hoverN] : [...sel].map((id) => byId[id]), near = new Set(), hasFocus = focusList.length > 0;
      focusList.forEach((f) => neighborsOf(f, near));
      const showAllLabels = view.k >= 1.5 && !hasFocus && !state.q;
      g.nodes.forEach((n) => {
        const vis = nodeVisible(n); n.el.style.display = vis ? "" : "none";
        n.el.setAttribute("transform", `translate(${n.x} ${n.y})`);
        const dim = (hasFocus && !near.has(n.id)) || (state.q && !matches(n) && !(hasFocus && near.has(n.id)));
        n.el.classList.toggle("dim", !!dim);
        n.el.classList.toggle("sel", sel.has(n.id));
        n.el.classList.toggle("hit", !!matches(n));
        n.el.classList.toggle("lbl", n.type === "concept" && ((state.labels && showAllLabels) || (hasFocus && near.has(n.id)) || sel.has(n.id) || matches(n)));
      });
      links.forEach((l) => {
        const vis = linkVisible(l); l.el.style.display = vis ? "" : "none"; if (!vis) return;
        l.el.setAttribute("x1", l.a.x); l.el.setAttribute("y1", l.a.y); l.el.setAttribute("x2", l.b.x); l.el.setAttribute("y2", l.b.y);
        const on = focusList.some((f) => l.s === f.id || l.t === f.id);
        l.el.classList.toggle("on", !!on);
        l.el.classList.toggle("dim", !!((hasFocus && !on) || (!hasFocus && state.q)));
      });
    }

    // ---- panel
    const chip = (n) => `<button class="pchip" data-id="${n.id}" style="--wc:var(--w${n.week})">${esc(n.label)}</button>`;
    function showPanel(n) {
      let head = "";
      if (sel.size > 1) head = `<div class="pselhead"><h4>${sel.size} elements selected</h4><div class="pchips">${[...sel].map((id) => { const x = byId[id]; return `<span class="pselchip${x === n ? " cur" : ""}" style="--wc:var(--w${x.week})"><button data-id="${x.id}" class="pselb">${esc(x.type === "day" ? "Day " + x.day : x.label)}</button><button data-rm="${x.id}" aria-label="Remove ${esc(x.label)}" class="pselx">×</button></span>`; }).join("")}</div></div>`;
      if (!n) { panel.innerHTML = `<h3>Explore the graph</h3><p class="sub">Click a phase, day or concept. Concept definitions come from the study guides, and each links to the section where it is taught.</p><p class="sub">Tips: scroll to zoom, drag the background to pan, drag a node to rearrange. Labels for all concepts appear when you zoom in.</p><div class="gstats"><div><b>${g.nodes.filter((x) => x.type === "concept").length}</b><span>concepts</span></div><div><b>30</b><span>days</span></div><div><b>${links.filter((l) => l.type === "mentions" || l.type === "related").length}</b><span>cross links</span></div></div>`; return; }
      let h = "";
      if (n.type === "concept") {
        h += `<span class="eyebrow">Concept · ${n.week === 5 ? "Capstone" : "Week " + n.week}</span><h3>${esc(n.label)}</h3>`;
        n.defs.forEach((d) => {
          h += `<div class="pdef"><span class="m">Day ${d.day} · ${esc(g.nodes.find((x) => x.id === "d" + d.day).name)}</span><p>${esc(d.def)}</p><button class="btn primary pbtn" data-open="${d.day}" data-sec="${d.sec}">Open in study guide: ${esc(secTitle(d.day, d.sec))}</button></div>`;
        });
        const ment = adj[n.id].filter((l) => l.type === "mentions");
        if (ment.length) h += `<h4>Also discussed in</h4><div class="plist">${ment.map((l) => { const d = l.a === n ? l.b : l.a; return `<button class="plink" data-open="${d.day}" data-sec="${l.sec}"><b>Day ${d.day}</b> ${esc(secTitle(d.day, l.sec))}</button>`; }).join("")}</div>`;
        const rel = adj[n.id].filter((l) => l.type === "related").map((l) => (l.a === n ? l.b : l.a));
        if (rel.length) h += `<h4>Related concepts</h4><div class="pchips">${rel.map(chip).join("")}</div>`;
      } else if (n.type === "day") {
        h += `<span class="eyebrow">Day ${n.day} · ${n.week === 5 ? "Capstone" : "Week " + n.week}</span><h3>${esc(n.name)}</h3><p>${esc(n.sum)}</p>
          <div class="pbtns"><button class="btn primary pbtn" data-open="${n.day}">Study guide</button><a class="btn" href="#day-${n.day}">Overview</a><a class="btn" href="#day-${n.day}-practice">Quiz</a></div>
          <h4>Jump to a section</h4><div class="plist">${(g.sections[n.day] || []).map((s, i) => `<button class="plink" data-open="${n.day}" data-sec="${i}">${esc(s)}</button>`).join("")}</div>`;
        const defd = adj[n.id].filter((l) => l.type === "defines").map((l) => l.a === n ? l.b : l.a);
        if (defd.length) h += `<h4>Concepts defined here</h4><div class="pchips">${defd.map(chip).join("")}</div>`;
        const ment = adj[n.id].filter((l) => l.type === "mentions").map((l) => l.a === n ? l.b : l.a);
        if (ment.length) h += `<h4>Concepts discussed here</h4><div class="pchips">${ment.map(chip).join("")}</div>`;
      } else {
        const w = weekInfo(n.week);
        h += `<span class="eyebrow">${n.label}</span><h3>${esc(n.name)}</h3><p>${esc(w.goal)}</p><p class="sub"><b>Ships:</b> ${esc(w.build)}</p><h4>Days</h4><div class="pchips">${daysOf(n.week).map((d) => `<button class="pchip" data-id="${d.id}" style="--wc:var(--w${d.week})">${d.day}. ${esc(d.name)}</button>`).join("")}</div>`;
      }
      panel.innerHTML = head + h;
    }
    // selection API: replace (default) or toggle (add), keeps dropdown checkboxes in sync
    function setSel(n, add, center) {
      if (!n) { sel.clear(); active = null; }
      else if (add) { if (sel.has(n.id)) { sel.delete(n.id); active = sel.size ? byId[[...sel].pop()] : null; } else { sel.add(n.id); active = n; } }
      else { sel.clear(); sel.add(n.id); active = n; }
      computeIso(); showPanel(active); syncList(); refresh();
      if (center && n && sel.has(n.id)) focusOn(n);
      if (state.isolate && sel.size) fitNodes([...isoSet].map((id) => byId[id]).filter((x) => state.weeks.has(x.week)));
    }
    const select = (n, center, add) => setSel(n, add, center);
    panel.onclick = (e) => {
      const o = e.target.closest("[data-open]");
      if (o) return window.openStudy(+o.dataset.open, o.dataset.sec === undefined ? null : +o.dataset.sec);
      const rm = e.target.closest("[data-rm]"); if (rm) { const n = byId[rm.dataset.rm]; sel.delete(n.id); active = sel.size ? byId[[...sel].pop()] : null; computeIso(); showPanel(active); syncList(); refresh(); return; }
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

    // ---- toolbar
    document.querySelectorAll(".gchip[data-w]").forEach((b) => b.onclick = () => {
      const w = +b.dataset.w; state.weeks.has(w) ? state.weeks.delete(w) : state.weeks.add(w);
      b.classList.toggle("on", state.weeks.has(w)); b.setAttribute("aria-pressed", state.weeks.has(w)); if (!state.weeks.has(w)) { [...sel].forEach((id) => { if (byId[id].week === w) sel.delete(id); }); active = sel.size ? byId[[...sel].pop()] : null; syncList(); showPanel(active); } computeIso(); refresh();
    });
    document.querySelectorAll(".gchip[data-l]").forEach((b) => b.onclick = () => {
      const k = b.dataset.l; state[k] = !state[k]; b.classList.toggle("on", state[k]); b.setAttribute("aria-pressed", state[k]); computeIso(); refresh(); if (k === "isolate") { if (state.isolate && sel.size) fitNodes([...isoSet].map((id) => byId[id]).filter((x) => state.weeks.has(x.week))); else fit(); }
    });
    // ---- searchable checkbox dropdown
    const q = document.getElementById("gq"), drop = document.getElementById("gdrop"), list = document.getElementById("glist"), info = document.getElementById("gdinfo"), count = document.getElementById("gcount");
    const items = g.nodes.slice().sort((x, y) => ({ week: 0, day: 1, concept: 2 }[x.type] - { week: 0, day: 1, concept: 2 }[y.type]) || (x.type === "day" ? x.day - y.day : x.type === "week" ? x.week - y.week : x.label.localeCompare(y.label)));
    const nm = (n) => (n.type === "day" ? "Day " + n.day + ": " + n.name : n.type === "week" ? n.label + ": " + n.name : n.label);
    let shown = [];
    function renderList() {
      const t = state.q; shown = items.filter((n) => !t || nm(n).toLowerCase().includes(t));
      const groups = [["week", "Phases"], ["day", "Days"], ["concept", "Concepts"]];
      list.innerHTML = groups.map(([ty, title]) => { const rows = shown.filter((n) => n.type === ty); if (!rows.length) return ""; return `<div class="ggroup" role="presentation">${title} <span class="m">${rows.length}</span></div>` + rows.map((n) => `<label class="grow" role="option" aria-selected="${sel.has(n.id)}"><input type="checkbox" data-id="${n.id}" ${sel.has(n.id) ? "checked" : ""}><i class="gdot" style="--wc:var(--w${n.week})"></i><span class="gtxt">${esc(nm(n))}</span><span class="gmeta">${n.type === "concept" ? "Day " + n.day : ""}</span></label>`).join(""); }).join("") || `<p class="sub" style="padding:10px 12px">No elements match.</p>`;
      info.textContent = shown.length + " of " + items.length + " shown";
    }
    function syncList() { count.textContent = sel.size; list.querySelectorAll("input[type=checkbox]").forEach((c) => { const on = sel.has(c.dataset.id); c.checked = on; c.closest(".grow").setAttribute("aria-selected", on); }); }
    const openDrop = () => { if (!drop.hidden) return; drop.hidden = false; q.setAttribute("aria-expanded", "true"); document.getElementById("gsel").setAttribute("aria-expanded", "true"); };
    const closeDrop = () => { drop.hidden = true; q.setAttribute("aria-expanded", "false"); document.getElementById("gsel").setAttribute("aria-expanded", "false"); };
    renderList(); syncList();
    q.onfocus = openDrop; q.onclick = openDrop;
    q.oninput = () => { state.q = q.value.trim().toLowerCase(); openDrop(); renderList(); refresh(); };
    q.onkeydown = (ev) => {
      if (ev.key === "Enter") { ev.preventDefault(); const m = shown[0]; if (m) { setSel(m, true, true); } }
      else if (ev.key === "Escape") { if (!drop.hidden) closeDrop(); else if (state.q) { q.value = ""; state.q = ""; renderList(); refresh(); } }
      else if (ev.key === "ArrowDown") { const f = list.querySelector("input"); if (f) { ev.preventDefault(); f.focus(); } }
    };
    document.getElementById("gsel").onclick = () => (drop.hidden ? (openDrop(), q.focus()) : closeDrop());
    list.onchange = (ev) => {
      const c = ev.target.closest("input[type=checkbox]"); if (!c) return; const n = byId[c.dataset.id];
      if (c.checked) { sel.add(n.id); active = n; } else { sel.delete(n.id); active = sel.size ? byId[[...sel].pop()] : null; }
      computeIso(); showPanel(active); syncList(); refresh();
      if (sel.size === 1 && c.checked) focusOn(n); else if (sel.size > 1) fitNodes([...sel].map((id) => byId[id]));
    };
    document.getElementById("gall").onclick = () => { shown.forEach((n) => sel.add(n.id)); active = shown.length ? shown[shown.length - 1] : active; computeIso(); showPanel(active); syncList(); refresh(); if (sel.size) fitNodes([...sel].map((id) => byId[id])); };
    document.getElementById("gnone").onclick = () => { setSel(null); };
    document.getElementById("gdone").onclick = closeDrop;
    const outside = (ev) => { if (!document.getElementById("gcombo")) return document.removeEventListener("pointerdown", outside); if (!ev.target.closest("#gcombo")) closeDrop(); };
    document.addEventListener("pointerdown", outside);

    // ---- full screen (CSS overlay, works inside sandboxed frames) and reset
    const app = document.getElementById("gapp"), fullBtn = document.getElementById("gfull");
    function setFull(on) { app.classList.toggle("full", on); document.body.classList.toggle("gnoscroll", on); fullBtn.textContent = on ? "Exit full screen" : "Open full screen"; fullBtn.setAttribute("aria-pressed", on); requestAnimationFrame(() => { sizeSvg(); fit(); }); }
    fullBtn.onclick = () => setFull(!app.classList.contains("full"));
    const escKey = (ev) => { if (!document.getElementById("gapp")) { document.removeEventListener("keydown", escKey); document.body.classList.remove("gnoscroll"); return; } if (ev.key === "Escape" && app.classList.contains("full") && drop.hidden) setFull(false); };
    document.addEventListener("keydown", escKey);
    const onResize = () => { if (!document.getElementById("gsvg")) return window.removeEventListener("resize", onResize); sizeSvg(); refresh(); };
    window.addEventListener("resize", onResize);
    document.getElementById("greset").onclick = () => {
      sel.clear(); active = null; state.q = ""; q.value = ""; state.isolate = false; state.related = true; state.mentions = true; state.next = false; state.labels = true; state.weeks = new Set([1, 2, 3, 4, 5]);
      document.querySelectorAll(".gchip[data-w]").forEach((b) => { b.classList.add("on"); b.setAttribute("aria-pressed", "true"); });
      document.querySelectorAll(".gchip[data-l]").forEach((b) => { const on = ["related", "mentions", "labels"].includes(b.dataset.l); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
      computeIso(); renderList(); syncList(); showPanel(null); closeDrop(); fit();
    };

    showPanel(null); fit();
    window.__graph = { select: (id) => setSel(byId[id], false, true), add: (id) => setSel(byId[id], true, true), count: g.nodes.length, selSize: () => sel.size };
  }
})();
