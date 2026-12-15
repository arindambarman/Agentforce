(function () {
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const main = document.getElementById("main"), top = document.getElementById("top");
  const BOOK = "https://claude.ai/artifact/G6KQr7yPHxYuBDbYQMVkqo";
  const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } } };
  const TYPES = { flowchart: ["Flow", "How steps and decisions connect"], sequence: ["Sequence", "Who does what, in order"], state: ["State machine", "Modes and the transitions between them"], mindmap: ["Mind map", "How ideas group and branch"], timeline: ["Timeline", "Stages over time"], quadrant: ["Quadrant", "Where options sit on two axes"], journey: ["Journey", "An experience scored step by step"], table: ["Matrix", "Side-by-side comparison"] };
  let J = [], byId = {}, seq = 0;
  const cv = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const pc = (j) => `var(--p${j.color || 1})`;
  const seen = () => ls.get("bj-seen", {});
  const mark = (k) => { const s = seen(); s[k] = 1; ls.set("bj-seen", s); };

  function initMermaid() {
    window.mermaid.initialize({ startOnLoad: false, securityLevel: "loose", theme: "base", themeVariables: { fontFamily: "Archivo, Helvetica, Arial, sans-serif", fontSize: "15px", background: cv("--surface"), primaryColor: cv("--s2"), primaryTextColor: cv("--ink"), primaryBorderColor: cv("--accent"), lineColor: cv("--mu"), secondaryColor: cv("--surface"), tertiaryColor: cv("--surface"), noteBkgColor: cv("--s2"), noteTextColor: cv("--ink"), actorBkg: cv("--s2"), actorBorder: cv("--accent"), actorTextColor: cv("--ink"), signalColor: cv("--mu"), signalTextColor: cv("--ink"), labelBoxBkgColor: cv("--s2"), clusterBkg: cv("--surface"), clusterBorder: cv("--ln"), edgeLabelBackground: cv("--surface"), cScale0: cv("--p1"), cScale1: cv("--p2"), cScale2: cv("--p3"), cScale3: cv("--p4"), cScale4: cv("--p5"), cScale5: cv("--p6"), cScaleLabel0: "#fff", cScaleLabel1: "#fff", cScaleLabel2: "#fff", cScaleLabel3: "#fff", cScaleLabel4: "#fff", cScaleLabel5: "#fff", quadrant1Fill: cv("--s2"), quadrant2Fill: cv("--surface"), quadrant3Fill: cv("--s2"), quadrant4Fill: cv("--surface"), quadrantPointFill: cv("--accent"), quadrantTitleFill: cv("--ink"), quadrantXAxisTextFill: cv("--mu"), quadrantYAxisTextFill: cv("--mu"), quadrantInternalBorderStrokeFill: cv("--ln"), quadrantExternalBorderStrokeFill: cv("--ln"), quadrantQuadrantTextFill: cv("--mu"), quadrantPointTextFill: cv("--ink") }, flowchart: { htmlLabels: true, useMaxWidth: false, curve: "basis", padding: 14 }, sequence: { useMaxWidth: false }, mindmap: { useMaxWidth: false, padding: 16 }, timeline: { useMaxWidth: false }, journey: { useMaxWidth: false } });
  }

  // ---------------------------------------------------------------- header
  function header(crumb, progress, color) {
    top.style.setProperty("--pc", color || "var(--accent)");
    top.innerHTML = `<a class="brand" href="#home"><i></i>Journeys</a><span class="crumb">${crumb || ""}</span><span class="sp"></span><button id="pres" class="${/^j\d+/.test(location.hash.slice(1)) ? "" : "hide"}" type="button">Present</button><button id="th" type="button">Theme</button><span class="prog" style="width:${progress || 0}%"></span>`;
    document.getElementById("th").onclick = () => { const d = document.documentElement.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); document.documentElement.setAttribute("data-theme", d === "dark" ? "light" : "dark"); initMermaid(); route(); };
    const pr = document.getElementById("pres"); if (pr) { if (pr.classList.contains("hide")) pr.remove(); else pr.onclick = () => { document.body.classList.toggle("pres"); route(); }; }
  }

  // ---------------------------------------------------------------- home: the metro map
  function nameLines(t) { const out = []; t.split(" ").forEach((w) => { const l = out[out.length - 1]; if (l !== undefined && (l + " " + w).length <= 27) out[out.length - 1] = l + " " + w; else out.push(w); }); return out.slice(0, 2); }
  function metro() {
    const W = 1100, rowH = 96, T = 40, maxN = Math.max(...J.map((j) => j.scenes.length)), x0 = 290, x1 = W - 56, sn = seen();
    const xs = (k) => x0 + (k * (x1 - x0)) / (maxN - 1);
    let s = `<svg viewBox="0 0 ${W} ${T + J.length * rowH + 10}" role="group" aria-label="Metro map of eight journeys. Each station is a diagram.">`;
    J.forEach((j, i) => {
      const y = T + i * rowH + 20, col = pc(j);
      s += `<g style="color:${col}"><text class="lname" x="14" y="${y - 8}" fill="currentColor">${nameLines(i + 1 + ". " + j.title).map((t, q) => `<tspan x="14" dy="${q ? 16 : 0}">${esc(t)}</tspan>`).join("")}</text><text class="ltype" x="14" y="${y + 24}">${j.scenes.length} diagrams · ${esc(j.duration || "")}</text><line class="ln" x1="${xs(0)}" y1="${y}" x2="${xs(j.scenes.length - 1)}" y2="${y}" stroke="currentColor"/>`;
      j.scenes.forEach((sc, k) => {
        const lines = []; sc.title.split(" ").forEach((w) => { const l = lines[lines.length - 1]; if (l !== undefined && (l + " " + w).length <= 16) lines[lines.length - 1] = l + " " + w; else lines.push(w); }); if (lines.length > 3) { lines.length = 3; lines[2] = lines[2].slice(0, 14) + "…"; }
        s += `<a href="#${j.id}-${sc.id}" aria-label="${esc(j.title)}: ${esc(sc.title)}"><circle class="st ${sn[j.id + "-" + sc.id] ? "seen" : ""}" cx="${xs(k)}" cy="${y}" r="8.5" stroke="currentColor"><title>${esc(sc.title)} (${esc((TYPES[sc.type] || [sc.type])[0])})</title></circle>${lines.map((t, q) => `<text class="lab" x="${xs(k)}" y="${y + 26 + q * 13}" text-anchor="middle">${esc(t)}</text>`).join("")}</a>`;
      });
      s += `</g>`;
    });
    return s + "</svg>";
  }
  function home() {
    const nS = J.reduce((a, j) => a + j.scenes.length, 0), sn = Object.keys(seen()).length;
    const last = ls.get("bj-last", "");
    return `<div class="home"><section class="hero"><div class="eb">Companion to the book</div><h1>Agentic <em>Journeys</em></h1><p>Eight guided routes through the book, told in diagrams: flows, sequences, state machines, mind maps, timelines, quadrants and matrices. Every diagram is followed by an analysis of what it means and what to do about it.</p><div class="btns"><a class="btn p" href="#j1-s1">Start the first journey</a>${last ? `<a class="btn" href="#${last}">Continue where you left off</a>` : ""}<a class="btn" href="${BOOK}" target="_blank" rel="noopener">Open the book</a></div></section>
    <section class="metro"><h2>The map: ${J.length} journeys, ${nS} diagrams${sn ? `, ${sn} visited` : ""}. Click any station.</h2>${metro()}</section>
    <section class="hsec"><h2>The journeys</h2><p class="lead">Take them in order for the full arc, or jump to the one that answers your question.</p><div class="jgrid">${J.map((j, i) => `<a class="jcard" style="--pc:${pc(j)}" href="#${j.id}-s1"><span class="n">JOURNEY ${i + 1}</span><h3>${esc(j.title)}</h3><p>${esc(j.tagline)}</p><div class="meta"><span class="tag">${j.scenes.length} diagrams</span><span class="tag">${esc(j.duration || "")}</span><span class="tag">${esc(j.audience || "")}</span></div></a>`).join("")}</div></section>
    <section class="hsec"><h2>How to read a scene</h2><p class="lead">Each scene pairs a picture with its argument. Pan by dragging, zoom with the buttons or Ctrl and the wheel, and use the arrow keys to move.</p><div class="types">${Object.keys(TYPES).map((k) => `<div><b>${TYPES[k][0]}</b>${TYPES[k][1]}</div>`).join("")}</div></section>
    <div class="note"><b>Status.</b> These journeys condense the book, which was drafted with AI assistance and reviewed by further AI passes. Diagrams simplify on purpose; the chapters hold the caveats. A domain expert should check them before they inform decisions.</div></div>`;
  }

  // ---------------------------------------------------------------- journey scene
  function pan(canvas, inner) {
    const svg = inner.querySelector("svg"); if (!svg) return () => {};
    let vb = svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width ? [svg.viewBox.baseVal.width, svg.viewBox.baseVal.height] : [svg.getBoundingClientRect().width, svg.getBoundingClientRect().height];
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
  function tableHTML(t) { return `<div class="tablewrap"><table><thead><tr>${t.cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`; }
  function journey(j, sid) {
    const idx = Math.max(0, j.scenes.findIndex((s) => s.id === sid)), outro = sid === "end", sc = j.scenes[idx], ji = J.indexOf(j), sn = seen();
    const next = byId[(j.outro || {}).next];
    ls.set("bj-last", `${j.id}-${outro ? "end" : sc.id}`); if (!outro) mark(j.id + "-" + sc.id); else j.scenes.forEach((s) => mark(j.id + "-" + s.id));
    const sn2 = seen(), done = j.scenes.filter((s) => sn2[j.id + "-" + s.id]).length;
    header(`<span style="color:${pc(j)}">●</span> ${esc(j.title)} · ${outro ? "Summary" : idx + 1 + " of " + j.scenes.length}`, outro ? 100 : ((idx + 1) / j.scenes.length) * 100, pc(j));
    const strip = `<div class="stations" role="navigation" aria-label="Scenes">${j.scenes.map((s, k) => `<a class="stn ${!outro && k === idx ? "cur" : ""} ${sn2[j.id + "-" + s.id] ? "seen" : ""}" href="#${j.id}-${s.id}"><i></i><small>${(TYPES[s.type] || [s.type])[0]}</small><span>${esc(s.title)}</span></a>`).join("")}<a class="stn ${outro ? "cur" : ""}" href="#${j.id}-end"><i></i><small>Wrap-up</small><span>Take-aways</span></a></div>`;
    const headEl = `<div class="jhead"><div><span class="n">JOURNEY ${ji + 1} OF ${J.length}</span><h1>${esc(j.title)}</h1></div><p>${esc(j.intro)}</p></div>`;
    if (outro) return `<div class="jv" style="--pc:${pc(j)}">${headEl}${strip}<div class="outro"><h2>What to carry away</h2><ul>${(j.outro.summary || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul><div class="nav"><a href="#${j.id}-s1"><small>Replay</small>Start this journey again</a>${next ? `<a class="nx" href="#${next.id}-s1"><small>Next journey</small>${esc(next.title)}</a>` : `<a class="nx" href="#home"><small>Done</small>Back to the map</a>`}</div></div></div>`;
    const a = sc.analysis, prev = j.scenes[idx - 1], nx = j.scenes[idx + 1];
    const stage = `<div class="stage"><div class="sh"><span class="badge">${(TYPES[sc.type] || [sc.type])[0]}</span><h2>${esc(sc.title)}</h2>${sc.type === "table" ? "" : `<div class="zbtn"><button id="zo" aria-label="Zoom out">−</button><button id="zi" aria-label="Zoom in">+</button><button id="zf" aria-label="Fit to view">⤢</button></div>`}</div><div class="cap">${esc(sc.caption)}</div>${sc.type === "table" ? tableHTML(sc.table) : `<div class="canvas" id="cv"><div class="inner" id="inner"></div></div><div class="hint">Drag to pan · Ctrl + wheel to zoom</div>`}</div>`;
    const an = `<div class="an"><div class="head"><small>The main point</small><h3>${esc(a.headline)}</h3></div>${a.points.map((p, k) => `<div class="pt"><span class="k">${k + 1}</span><div><b>${esc(p.t)}</b><p>${esc(p.d)}</p></div></div>`).join("")}<div class="callout sowhat"><b>So what</b>${esc(a.sowhat)}</div><div class="callout misread"><b>Common misreading</b>${esc(a.misread)}</div><div class="chs">In the book: ${(a.chapters || []).map((n) => `<a href="${BOOK}" target="_blank" rel="noopener" title="Open the book, then choose chapter ${n}">${n > 100 ? "Appendix " + String.fromCharCode(66 + n - 100) : "Chapter " + n}</a>`).join("")}</div><div class="nav">${prev ? `<a href="#${j.id}-${prev.id}"><small>Previous</small>${esc(prev.title)}</a>` : `<a href="#home"><small>Map</small>All journeys</a>`}<a class="nx" href="#${j.id}-${nx ? nx.id : "end"}"><small>${nx ? "Next" : "Finish"}</small>${nx ? esc(nx.title) : "Take-aways"}</a></div></div>`;
    return `<div class="jv" style="--pc:${pc(j)}">${headEl}${strip}<div class="scene">${stage}${an}</div><p class="keys"><kbd>←</kbd> <kbd>→</kbd> move between diagrams · <kbd>p</kbd> present · <kbd>m</kbd> map</p></div>`;
  }
  async function drawScene(sc) {
    if (sc.type === "table") return;
    const inner = document.getElementById("inner"), canvas = document.getElementById("cv"); if (!inner) return;
    try { const r = await window.mermaid.render("m" + ++seq, sc.diagram); inner.innerHTML = r.svg; } catch (e) { inner.innerHTML = `<p style="padding:20px;color:var(--bad)">This diagram could not be drawn.</p>`; return; }
    const c = pan(canvas, inner); window.__fit = c.fit;
    const b = (id, f) => { const el = document.getElementById(id); if (el) el.onclick = f; }; b("zi", () => c.zoom(1.25)); b("zo", () => c.zoom(0.8)); b("zf", c.fit);
    window.addEventListener("resize", c.fit, { once: true });
  }

  // ---------------------------------------------------------------- router
  function route() {
    if (!J.length) return; const h = location.hash.slice(1) || "home"; window.__ready = null;
    const m = /^(j\d+)(?:-(s\d+|end))?$/.exec(h);
    if (m && byId[m[1]]) { const j = byId[m[1]], sid = m[2] || "s1"; main.innerHTML = journey(j, sid); document.title = j.title + " · Agentic Journeys"; const sc = j.scenes.find((s) => s.id === sid); window.__ready = sc ? drawScene(sc) : Promise.resolve(); window.scrollTo(0, 0); return; }
    document.body.classList.remove("pres"); header("", 0); main.innerHTML = home(); document.title = "Agentic Applications: Journeys"; window.__ready = Promise.resolve();
  }
  document.addEventListener("keydown", (e) => {
    if (/INPUT|TEXTAREA/.test((e.target || {}).tagName || "")) return; const m = /^(j\d+)(?:-(s\d+|end))?$/.exec(location.hash.slice(1)); if (!m || !byId[m[1]]) { return; }
    const j = byId[m[1]], ids = j.scenes.map((s) => s.id).concat("end"), i = ids.indexOf(m[2] || "s1");
    if (e.key === "ArrowRight" && ids[i + 1]) location.hash = `#${j.id}-${ids[i + 1]}`; else if (e.key === "ArrowLeft" && ids[i - 1]) location.hash = `#${j.id}-${ids[i - 1]}`; else if (e.key === "m") location.hash = "#home"; else if (e.key === "p") { document.body.classList.toggle("pres"); route(); }
  });
  fetch("data/journeys.json").then((r) => r.json()).then((d) => { J = d.journeys; J.forEach((j) => (byId[j.id] = j)); initMermaid(); route(); }).catch(() => (main.innerHTML = `<div class="home"><p>The journey data could not be loaded.</p></div>`));
  window.addEventListener("hashchange", route);
})();
