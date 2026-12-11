/* Solution maps: a use case drawn as a knowledge graph (use case > objective > solution > process nodes),
   with highlighted solution paths (happy, exception, human, learn). Click a node to see what it does and how it fits the process.
   Data: solutions/uc-N.json (see solutions/SCHEMA.md). Routes: #solutions and #sol-N. */
(function () {
  const C = window.COURSE;
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const NS = "http://www.w3.org/2000/svg";
  const cache = {};
  const load = (n) => cache[n] || (cache[n] = fetch(`solutions/uc-${n}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }));
  let topicsMap = null;
  const loadTopics = () => topicsMap || (topicsMap = fetch("study/topics.json").then((r) => r.json()).then((t) => { const m = {}; t.nodes.filter((n) => n.type === "concept").forEach((n) => (m[n.label.toLowerCase()] = n.id)); return m; }).catch(() => ({})));

  const TYPE = {
    usecase: ["Use case", "var(--accent)"], objective: ["Objective", "var(--k7, #8b5cf6)"], solution: ["Solution", "var(--k3, #d9822b)"],
    input: ["Input", "var(--k2, #4f6bed)"], agent: ["Agent", "var(--k1, #0e6b7a)"], tool: ["Tool", "var(--k9, #3d8b3d)"], memory: ["Memory", "var(--k4, #7a5af8)"],
    data: ["Data", "var(--k6, #5a7184)"], guardrail: ["Guardrail", "var(--k11, #c2410c)"], human: ["Human checkpoint", "var(--k12, #be185d)"],
    eval: ["Evaluation", "var(--k8, #0f766e)"], output: ["Output", "var(--k10, #15803d)"], metric: ["Metric", "var(--k5, #a16207)"]
  };
  const PK = { happy: ["Happy path", "#1f9d6b"], exception: ["Exception path", "#d9822b"], human: ["Human path", "#8b5cf6"], learn: ["Learning loop", "#2b8fd9"] };
  const NW = 156, NH = 52, GX = 52, GY = 20;

  window.renderSolutions = (idx) => `<div id="solpage"><p class="sub">Loading...</p></div>`;

  window.initSolutions = function (idx) {
    const host = document.getElementById("solpage"); if (!host) return;
    const token = (window.__soltoken = (window.__soltoken || 0) + 1);
    const alive = () => token === window.__soltoken && document.getElementById("solpage") === host;
    const chips = C.useCases.map((u, i) => `<a class="solchip${idx === i + 1 ? " on" : ""}" href="#sol-${i + 1}">${esc(u.name)}</a>`).join("");
    if (!idx) {
      host.innerHTML = `<div class="hero"><div class="eyebrow">Solution maps</div><h1>A use case as a knowledge graph</h1><p class="lead">Pick a use case. Each map starts with the use case, then the objective, then the overall solution, and shows every component of the agentic system as a node. Highlight a path to see how the problem gets solved, including what happens when something goes wrong and where a human steps in.</p></div>
      <div class="solgrid">${C.useCases.map((u, i) => `<a class="card solcard" href="#sol-${i + 1}"><span class="m">Day ${u.day}</span><h3>${esc(u.name)}</h3><p>${esc(u.pattern)}</p><p class="sub">Risk: ${esc(u.risk)}</p></a>`).join("")}</div>`;
      return;
    }
    Promise.all([load(idx), loadTopics()]).then(([D, tmap]) => { if (alive()) build(host, idx, D, tmap, chips, alive); })
      .catch(() => { host.innerHTML = `<div class="callout warn"><b>This solution map is not available yet.</b> <a href="#solutions">Back to all use cases</a></div>`; });
  };

  function build(host, idx, D, tmap, chips, alive) {
    const byId = {}; D.nodes.forEach((n) => (byId[n.id] = n));
    const edges = D.edges.map((e, i) => ({ ...e, i }));
    const out = {}, inn = {}; D.nodes.forEach((n) => { out[n.id] = []; inn[n.id] = []; });
    edges.forEach((e) => { out[e.s].push(e); inn[e.t].push(e); });

    // ---- layered layout: longest path over non-feedback edges, rows ordered by barycenter
    const layer = {}; const fwd = edges.filter((e) => e.kind !== "feedback");
    D.nodes.forEach((n) => (layer[n.id] = 0));
    for (let k = 0; k < D.nodes.length; k++) fwd.forEach((e) => { if (layer[e.t] < layer[e.s] + 1) layer[e.t] = layer[e.s] + 1; });
    const L = Math.max(...Object.values(layer)) + 1, cols = Array.from({ length: L }, () => []);
    D.nodes.forEach((n) => cols[layer[n.id]].push(n));
    cols.forEach((c, ci) => c.forEach((n, i) => (n.row = i)));
    for (let pass = 0; pass < 6; pass++) cols.forEach((c, ci) => {
      if (!ci) return;
      c.forEach((n) => { const ps = fwd.filter((e) => e.t === n.id).map((e) => byId[e.s].row); n.bc = ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : n.row; });
      c.sort((a, b) => a.bc - b.bc || a.row - b.row).forEach((n, i) => (n.row = i));
    });
    // wrap the long left-to-right chain into bands that snake (left to right, then right to left)
    const maxRowsAll = Math.max(...cols.map((c) => c.length)), PER = 4, BGAP = 54;
    const nb = Math.ceil(L / PER), bandRows = Array.from({ length: nb }, (_, b) => Math.max(...cols.slice(b * PER, b * PER + PER).map((c) => c.length)));
    const bandY = []; let acc = 0; bandRows.forEach((r, b) => { bandY[b] = acc; acc += r * (NH + GY) - GY + BGAP; });
    D.nodes.forEach((n) => {
      const li = layer[n.id], bd = Math.floor(li / PER), pos = li % PER, col = bd % 2 ? PER - 1 - pos : pos, c = cols[li];
      n.band = bd; n.x = col * (NW + GX) + NW / 2; n.y = bandY[bd] + (n.row + (bandRows[bd] - c.length) / 2) * (NH + GY) + NH / 2;
    });
    const VW = PER * (NW + GX) - GX, VH = acc - BGAP;

    // ---- page frame
    const useCase = D.useCase, obj = D.objective, sol = D.solution;
    host.innerHTML = `<div class="hero"><div class="eyebrow">Solution map · Day ${D.day}</div><h1>${esc(D.name)}</h1><div class="solchips">${chips}</div></div>
      <div class="solbrief">
        <section class="card sb sb1"><span class="eyebrow">1 · Use case</span><h3>${esc(useCase.title)}</h3><p>${esc(useCase.scenario)}</p><p class="sub"><b>Who is involved:</b> ${useCase.actors.map(esc).join(", ")}</p></section>
        <section class="card sb sb2"><span class="eyebrow">2 · Objective</span><h3>${esc(obj.goal)}</h3><h4>Success looks like</h4><ul>${obj.success.map((s) => `<li>${esc(s)}</li>`).join("")}</ul><h4>Constraints</h4><ul>${obj.constraints.map((s) => `<li>${esc(s)}</li>`).join("")}</ul></section>
        <section class="card sb sb3"><span class="eyebrow">3 · Overall solution</span><h3>${esc(sol.pattern)}</h3><p>${esc(sol.summary)}</p><p class="sub">Course source: <a href="#day-${D.day}-study">Day ${D.day} study guide</a></p></section>
      </div>
      <div class="solpaths" id="solpaths"></div>
      <div class="solapp"><div class="solstage"><svg id="solsvg" role="group" aria-label="Solution graph"></svg><div class="solzoom"><button id="sz-in" aria-label="Zoom in">+</button><button id="sz-out" aria-label="Zoom out">−</button><button id="sz-fit">Fit</button></div></div><aside class="gpanel solpanel" id="solpanel" aria-live="polite"></aside></div>
      <div class="sollegend" id="sollegend"></div>`;
    const svg = host.querySelector("#solsvg"), panel = host.querySelector("#solpanel"), pathBar = host.querySelector("#solpaths");
    const el = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a || {}) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };

    // ---- svg
    svg.innerHTML = `<defs><marker id="sarr" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="sar"/></marker><marker id="sarrh" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="13" markerHeight="13" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>`;
    const vp = el("g", {}, svg), eg = el("g", {}, vp), lg = el("g", {}, vp), ng = el("g", {}, vp);
    const edgePath = (e) => {
      const a = byId[e.s], b = byId[e.t], back = e.kind === "feedback" || layer[b.id] <= layer[a.id];
      if (a.band === b.band) {
        if (back || a.x === b.x) { const y = Math.min(a.y, b.y) - NH / 2 - 22 - (e.i % 3) * 6; return `M${a.x} ${a.y - NH / 2} C${a.x} ${y - 20} ${b.x} ${y - 20} ${b.x} ${b.y - NH / 2 - 3}`; }
        const dir = b.x > a.x ? 1 : -1, x1 = a.x + dir * NW / 2, x2 = b.x - dir * (NW / 2 + 3), dx = Math.max(20, Math.abs(x2 - x1) / 2) * dir;
        return `M${x1} ${a.y} C${x1 + dx} ${a.y} ${x2 - dx} ${b.y} ${x2} ${b.y}`;
      }
      if (b.band > a.band) { const y1 = a.y + NH / 2, y2 = b.y - NH / 2 - 3, dy = Math.max(30, (y2 - y1) / 2); return `M${a.x} ${y1} C${a.x} ${y1 + dy} ${b.x} ${y2 - dy} ${b.x} ${y2}`; }
      const y1 = a.y - NH / 2, y2 = b.y + NH / 2 + 3, dy = Math.max(30, (y1 - y2) / 2); return `M${a.x} ${y1} C${a.x} ${y1 - dy} ${b.x} ${y2 + dy} ${b.x} ${y2}`;
    };
    edges.forEach((e) => {
      e.el = el("path", { d: edgePath(e), class: "se se-" + e.kind, "marker-end": "url(#sarr)" }, eg);
      const a = byId[e.s], b = byId[e.t], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      e.lbl = el("text", { class: "sel", "text-anchor": "middle", x: mx, y: my - 4 }, lg); e.lbl.textContent = e.label; e.lbl.style.display = "none";
    });
    const wrap = (s) => { const w = s.split(" "), l = [""]; w.forEach((x) => { if ((l[l.length - 1] + " " + x).trim().length > 21 && l.length < 2) l.push(x); else l[l.length - 1] = (l[l.length - 1] + " " + x).trim(); }); return l; };
    D.nodes.forEach((n) => {
      const g = el("g", { class: "sn sn-" + n.type, transform: `translate(${n.x - NW / 2} ${n.y - NH / 2})`, tabindex: 0, role: "button", "aria-label": n.label + ", " + TYPE[n.type][0], style: `--tc:${TYPE[n.type][1]}` }, ng);
      el("rect", { width: NW, height: NH, rx: 12, class: "snr" }, g);
      el("rect", { width: 5, height: NH - 14, x: 0, y: 7, rx: 2.5, class: "snb" }, g);
      const tag = el("text", { x: 14, y: 14, class: "snt" }, g); tag.textContent = TYPE[n.type][0].toUpperCase();
      wrap(n.label).forEach((ln, i, arr) => { const t = el("text", { x: 14, y: (arr.length > 1 ? 29 : 35) + i * 14, class: "snl" }, g); t.textContent = ln; });
      el("circle", { cx: NW - 4, cy: 4, r: 10, class: "snbadge" }, g); const bt = el("text", { x: NW - 4, y: 8, "text-anchor": "middle", class: "snbt" }, g);
      g.__n = n; n.el = g; n.bt = bt; n.bd = g.querySelector(".snbadge"); n.bd.style.display = "none";
    });

    // ---- state
    let activePath = null, step = -1, selected = null, hover = null;
    const pathById = {}; D.paths.forEach((p) => (pathById[p.id] = p));
    const onPaths = (id) => D.paths.filter((p) => p.steps.includes(id));
    const stepEdges = (p) => { const s = new Set(); p.steps.forEach((x, i) => { if (i) { const e = edges.find((q) => q.s === p.steps[i - 1] && q.t === x); if (e) s.add(e.i); } }); return s; };

    function refresh() {
      const p = activePath ? pathById[activePath] : null, pe = p ? stepEdges(p) : null, pc = p ? PK[p.kind][1] : "";
      const nb = new Set(); const f = hover || selected;
      if (f) { out[f].forEach((e) => nb.add(e.t)); inn[f].forEach((e) => nb.add(e.s)); }
      D.nodes.forEach((n) => {
        const idxs = p ? p.steps.indexOf(n.id) : -1, on = p ? idxs >= 0 : true;
        n.el.classList.toggle("dim", p ? !on : !!f && n.id !== f && !nb.has(n.id));
        n.el.classList.toggle("sel", selected === n.id);
        n.el.classList.toggle("cur", p && step >= 0 && p.steps[step] === n.id);
        n.el.style.setProperty("--pc", pc);
        n.bd.style.display = p && on ? "" : "none";
        if (p && on) { const all = p.steps.map((x, i) => (x === n.id ? i + 1 : 0)).filter(Boolean); n.bt.textContent = all[0]; n.bd.style.fill = pc; }
      });
      edges.forEach((e) => {
        const hi = p ? pe.has(e.i) : false, near = !p && f && (e.s === f || e.t === f);
        e.el.classList.toggle("hi", hi); e.el.classList.toggle("near", !!near);
        e.el.classList.toggle("dim", p ? !hi : !!f && !near);
        e.el.style.stroke = hi ? pc : ""; e.el.style.color = hi ? pc : "";
        e.el.setAttribute("marker-end", hi ? "url(#sarrh)" : "url(#sarr)");
        e.lbl.style.display = hi || near ? "" : "none";
      });
    }

    // ---- path bar
    function drawPathBar() {
      const p = activePath ? pathById[activePath] : null;
      pathBar.innerHTML = `<div class="pbrow"><span class="m">Highlight a solution path</span><button class="pbtn2${p ? "" : " on"}" data-path="">Whole solution</button>${D.paths.map((q) => `<button class="pbtn2${activePath === q.id ? " on" : ""}" data-path="${q.id}" style="--pc:${PK[q.kind][1]}"><i></i>${esc(q.name)}</button>`).join("")}</div>
      ${p ? `<div class="pbstory" style="--pc:${PK[p.kind][1]}"><p><b>${esc(p.name)}.</b> ${esc(p.story)}</p><div class="pbctl"><button id="sprev" ${step <= 0 ? "disabled" : ""}>Previous step</button><span class="m">Step ${Math.max(step + 1, 0)} of ${p.steps.length}</span><button id="snext" ${step >= p.steps.length - 1 ? "disabled" : ""}>Next step</button><button id="splay">Play</button></div></div>` : `<p class="sub pbhint">Click any node to see what it does and how it connects, or choose a path above to follow the solution step by step.</p>`}`;
    }
    pathBar.onclick = (e) => {
      const b = e.target.closest("[data-path]"); if (b) { setPath(b.dataset.path || null); return; }
      if (e.target.id === "sprev") go(step - 1); if (e.target.id === "snext") go(step + 1); if (e.target.id === "splay") play();
    };
    let timer = null;
    const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
    function play() { stop(); const p = pathById[activePath]; if (!p) return; let i = -1; timer = setInterval(() => { if (!alive()) return stop(); i++; if (i >= p.steps.length) return stop(); go(i); }, 1500); }
    function go(i) { const p = pathById[activePath]; if (!p) return; step = Math.max(0, Math.min(p.steps.length - 1, i)); selected = p.steps[step]; drawPathBar(); showPanel(); refresh(); centerOn(byId[selected]); }
    function setPath(id) { stop(); activePath = id; step = -1; if (id) { selected = null; fit(); } drawPathBar(); showPanel(); refresh(); }

    // ---- panel
    const chipN = (id) => { const n = byId[id]; return `<button class="pchip" data-node="${id}" style="--wc:${TYPE[n.type][1]}">${esc(n.label)}</button>`; };
    function showPanel() {
      const p = activePath ? pathById[activePath] : null;
      if (!selected) {
        panel.innerHTML = p ? `<span class="eyebrow">${esc(p.name)}</span><h3>${p.steps.length} steps</h3><ol class="solsteps">${p.steps.map((s, i) => `<li><button data-node="${s}" data-step="${i}"><b>${esc(byId[s].label)}</b></button></li>`).join("")}</ol>` : `<span class="eyebrow">How to read this map</span><h3>${esc(D.name)}</h3><p class="sub">Nodes are the parts of the solution. Arrows show what flows from one part to the next. Dashed arrows loop back to an earlier step.</p><h4>Paths in this solution</h4><div class="plist">${D.paths.map((q) => `<button class="plink" data-path="${q.id}"><b style="color:${PK[q.kind][1]}">${esc(q.name)}</b> ${esc(q.story)}</button>`).join("")}</div>`;
        return;
      }
      const n = byId[selected];
      let h = `<span class="eyebrow" style="color:${TYPE[n.type][1]}">${TYPE[n.type][0]}</span><h3>${esc(n.label)}</h3>`;
      if (p && p.steps.includes(n.id)) h += `<p class="sub">Step ${p.steps.indexOf(n.id) + 1} of ${p.steps.length} on the ${esc(p.name.toLowerCase())}.</p>`;
      if (n.type === "usecase") h += `<p>${esc(useCase.scenario)}</p><p class="sub"><b>Actors:</b> ${useCase.actors.map(esc).join(", ")}</p>`;
      else if (n.type === "objective") h += `<p>${esc(obj.goal)}</p><h4>Success looks like</h4><ul>${obj.success.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>`;
      else if (n.type === "solution") h += `<p>${esc(sol.summary)}</p>`;
      if (n.does) h += `<h4>What it does</h4><p>${esc(n.does)}</p><h4>Why the solution needs it</h4><p>${esc(n.why)}</p>`;
      if (n.inputs && n.inputs.length) h += `<div class="siorow"><div><h4>Takes in</h4><ul>${n.inputs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div><div><h4>Hands on</h4><ul>${n.outputs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div></div>`;
      if (n.risk) h += `<h4>What can go wrong</h4><p class="srisk">${esc(n.risk)}</p>`;
      const line = (e, other) => `<li><span class="rrel gk-${e.kind}">${esc(e.label)}</span> ${chipN(other)}<span class="m"> ${e.kind}</span></li>`;
      h += `<h4>Where it sits in the process</h4>`;
      h += inn[n.id].length ? `<p class="sub">Receives from</p><ul class="slist">${inn[n.id].map((e) => line(e, e.s)).join("")}</ul>` : `<p class="sub">This is where the map starts.</p>`;
      h += out[n.id].length ? `<p class="sub">Passes on to</p><ul class="slist">${out[n.id].map((e) => line(e, e.t)).join("")}</ul>` : `<p class="sub">This is an end point of the process.</p>`;
      const ps = onPaths(n.id);
      if (ps.length) h += `<h4>Paths that use it</h4><div class="pchips">${ps.map((q) => `<button class="pchip" data-path="${q.id}" style="--wc:${PK[q.kind][1]}">${esc(q.name)} · step ${q.steps.indexOf(n.id) + 1}</button>`).join("")}</div>`;
      const conc = (n.concepts || []).map((c) => ({ c, id: tmap[c.toLowerCase()] }));
      if ((n.days && n.days.length) || conc.length) h += `<h4>Learn more in the course</h4><div class="pchips">${(n.days || []).map((d) => `<a class="pchip" href="#day-${d}-study" style="--wc:var(--accent)">Day ${d} study guide</a>`).join("")}${conc.map((x) => (x.id ? `<a class="pchip" href="#el-${x.id}" style="--wc:var(--k2, #4f6bed)">${esc(x.c)}</a>` : `<span class="pchip">${esc(x.c)}</span>`)).join("")}</div>`;
      panel.innerHTML = h;
    }
    panel.onclick = (e) => {
      const pb = e.target.closest("[data-path]"); if (pb) return setPath(pb.dataset.path);
      const nb = e.target.closest("[data-node]"); if (nb) { const s = nb.dataset.step; if (s !== undefined && activePath) return go(+s); select(nb.dataset.node, true); }
    };

    // ---- selection and view
    function select(id, center) { selected = id; if (activePath && pathById[activePath].steps.includes(id)) step = pathById[activePath].steps.indexOf(id); if (activePath) drawPathBar(); showPanel(); refresh(); if (center) centerOn(byId[id]); }
    svg.addEventListener("click", (e) => { const g = e.target.closest(".sn"); if (g && !moved) select(g.__n.id); else if (!g && !moved) { selected = null; showPanel(); refresh(); } });
    svg.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.__n) { e.preventDefault(); select(e.target.__n.id); } });
    svg.addEventListener("mouseover", (e) => { const g = e.target.closest(".sn"); const id = g ? g.__n.id : null; if (id !== hover) { hover = id; refresh(); } });
    svg.addEventListener("mouseleave", () => { if (hover) { hover = null; refresh(); } });

    let view = { x: 0, y: 0, k: 1 }, SW = 900, SH = 600, moved = false;
    const apply = () => vp.setAttribute("transform", `translate(${view.x} ${view.y}) scale(${view.k})`);
    function size() { const r = svg.getBoundingClientRect(); SW = Math.max(300, r.width); SH = Math.max(300, r.height); svg.setAttribute("viewBox", `0 0 ${SW} ${SH}`); }
    function fit() { const st = svg.parentNode; st.style.height = "10px"; size(); const k = Math.min(SW / (VW + 40), 1.1); st.style.height = Math.max(420, Math.round(VH * k + 70)) + "px"; size(); view = { k, x: (SW - VW * k) / 2, y: 30 }; apply(); }
    function centerOn(n) { size(); if (VW * view.k <= SW && VH * view.k <= SH) return; const sx = n.x * view.k + view.x, sy = n.y * view.k + view.y, mx = SW * 0.2, my = SH * 0.2; if (sx < mx || sx > SW - mx || sy < my || sy > SH - my) { view.x = SW / 2 - n.x * view.k; view.y = SH / 2 - n.y * view.k; apply(); } }
    const zoomAt = (f, cx, cy) => { const k = Math.max(0.3, Math.min(2.5, view.k * f)), r = k / view.k; view.x = cx - (cx - view.x) * r; view.y = cy - (cy - view.y) * r; view.k = k; apply(); };
    svg.addEventListener("wheel", (e) => { e.preventDefault(); const r = svg.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.12 : 0.89, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    let drag = null;
    svg.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y }; moved = false; });
    window.addEventListener("pointermove", (e) => { if (!drag || !alive()) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 4) moved = true; if (moved) { view.x = drag.vx + dx; view.y = drag.vy + dy; apply(); } });
    window.addEventListener("pointerup", () => { drag = null; setTimeout(() => (moved = false), 0); });
    host.querySelector("#sz-in").onclick = () => zoomAt(1.25, SW / 2, SH / 2);
    host.querySelector("#sz-out").onclick = () => zoomAt(0.8, SW / 2, SH / 2);
    host.querySelector("#sz-fit").onclick = fit;
    window.addEventListener("resize", () => alive() && fit());

    const types = [...new Set(D.nodes.map((n) => n.type))];
    host.querySelector("#sollegend").innerHTML = types.map((t) => `<span class="lg"><i style="background:${TYPE[t][1]}"></i>${TYPE[t][0]}</span>`).join("") + `<span class="lg"><svg width="26" height="8"><path d="M0 4H26" class="se se-feedback"/></svg>Feedback loop</span>`;

    drawPathBar(); showPanel(); fit(); refresh();
    window.__solution = { select: (id) => select(id, true), path: setPath, step: go, state: () => ({ activePath, step, selected }) };
  }
})();
