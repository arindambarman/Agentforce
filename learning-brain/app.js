/* Mind and memory: the human learning system. Hash-routed single page app (no build step).
   Routes: #home #graph #journeys #journey-j1 #bridge #myths #all #n-<id> */
(function () {
  const { esc, themeCol, EVD, EV, LTN, phrase, GROUPS, LT } = window.BG;
  const main = document.getElementById("main"), rail = document.getElementById("rail");
  let G = null, byId = {}, adj = {};
  const loadP = fetch("data/graph.json").then((r) => r.json()).then((g) => {
    G = g; g.nodes.forEach((n) => (byId[n.id] = n)); g.nodes.forEach((n) => (adj[n.id] = []));
    g.links.forEach((l, i) => { l.i = i; l.a = byId[l.s]; l.b = byId[l.t]; if (l.a && l.b) { adj[l.s].push(l); adj[l.t].push(l); } });
  });
  const route = () => (location.hash || "#home").slice(1) || "home";
  const themeName = (id) => (G.themes.find((t) => t.id === id) || {}).name || "";
  const other = (l, n) => (l.a === n ? l.b : l.a);
  const badge = (n) => `<span class="badge ev-${n.evidence}" title="${esc(EVD[n.evidence])}">${n.evidence}</span>`;
  const dayLine = (d) => `Day ${d}: ${esc(G.days[d - 1] || "")}`;

  const NAV = [["home", "Overview"], ["graph", "Knowledge graph"], ["journeys", "Learning journeys"], ["train", "Training influence map"], ["approaches", "Approach library"], ["course", "Course design check"], ["bridge", "Bridge to agentic systems"], ["myths", "Myths and facts"], ["all", "All elements"]];
  function renderRail(r) {
    const theme = localStorage.getItem("brain-theme");
    rail.className = "rail" + (rail.classList.contains("open") ? " open" : "");
    rail.innerHTML = `<a class="brand" href="#home"><b>Mind and memory</b><span>The human learning system</span></a><button class="menu-btn" id="menu">Menu</button>
      <div class="collapsible"><nav class="nav" aria-label="Sections">${NAV.map(([k, t]) => `<a href="#${k}" ${r === k || (k === "journeys" && /^journey-/.test(r)) || (k === "train" && /^train-/.test(r)) || (k === "all" && /^n-/.test(r)) ? 'aria-current="page"' : ""}>${t}</a>`).join("")}</nav>
      <div><h4>Evidence levels</h4><div class="pchips">${EV.map((e) => `<span class="badge ev-${e}" title="${esc(EVD[e])}">${e}</span>`).join("")}</div></div>
      <p class="note">A study aid, not medical or clinical advice. The science keeps moving, so treat ratings as the current picture.</p>
      <button class="sw" id="sw">${theme === "dark" ? "Switch to light" : "Switch to dark"}</button></div>`;
    document.getElementById("menu").onclick = () => rail.classList.toggle("open");
    document.getElementById("sw").onclick = () => { const cur = document.documentElement.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); const nx = cur === "dark" ? "light" : "dark"; document.documentElement.setAttribute("data-theme", nx); localStorage.setItem("brain-theme", nx); renderRail(route()); };
  }
  { const t = localStorage.getItem("brain-theme"); if (t) document.documentElement.setAttribute("data-theme", t); }

  // ---------------------------------------------------------------- pages
  function home() {
    const nodes = G.nodes, bridges = nodes.filter((n) => n.bridge).length;
    return `<div class="hero"><div class="eyebrow">Knowledge graph</div><h1>How humans learn: memory, emotion and the brain</h1><p class="lead">${nodes.length} connected elements across ${G.themes.length} themes, from synapses to study strategies, each rated for how well the evidence supports it. Click through the graph, follow a learning journey, and see where human learning offers design ideas for agentic AI systems.</p>
      <div class="pchips"><a class="btn primary" href="#graph">Open the knowledge graph</a><a class="btn" href="#journey-j1">Start with: how a memory is made</a><a class="btn" href="#bridge">Bridge to agentic systems</a></div></div>
    <div class="stats"><div><b>${nodes.length}</b><span>elements</span></div><div><b>${G.links.length}</b><span>relationships, each explained</span></div><div><b>${G.journeys.length}</b><span>guided journeys</span></div><div><b>${bridges}</b><span>agentic analogies</span></div><div><b>${nodes.filter((n) => n.kind === "myth").length}</b><span>myths checked</span></div></div>
    <section class="blk"><h2>Themes</h2><div class="grid">${G.themes.map((t) => { const ns = nodes.filter((n) => n.theme === t.id); return `<div class="card tcard" style="--wc:${themeCol(t.id)}"><h3>${esc(t.name)}</h3><p class="sub">${ns.length} elements</p><div class="pchips">${ns.slice(0, 7).map((n) => `<a class="pchip" href="#n-${n.id}" style="--wc:${themeCol(t.id)}">${esc(n.label)}</a>`).join("")}${ns.length > 7 ? `<span class="m">+${ns.length - 7} more</span>` : ""}</div></div>`; }).join("")}</div></section>
    <section class="blk"><h2>How to use this</h2><div class="grid"><div class="card"><h3>Explore</h3><p class="sub">Search any element, tick several in the list, and the graph shows how they connect, with the reason for every link.</p></div><div class="card"><h3>Follow a journey</h3><p class="sub">Guided paths such as how a memory is made, why emotion shapes memory, or how to study with the science.</p></div><div class="card"><h3>Read the evidence level</h3><p class="sub">Every element is marked established, strong, emerging, contested or myth, with the caveat when it matters.</p></div><div class="card"><h3>Cross to agents</h3><p class="sub">Working memory, consolidation and metacognition have loose counterparts in agent design. Each bridge says where the analogy breaks.</p></div></div></section>
    <div class="callout warn"><b>Analogies are not equivalences.</b> Language models have no neurons, emotions or sleep. The bridge is a thinking aid for design, not a claim that agents learn like people.</div>`;
  }
  function graphPage(focus) {
    return graphShell(`<div class="eyebrow">Knowledge graph</div><h1>Every element and how it connects</h1><p class="lead">Search or tick elements in the list. Click a node for what it is, how it works and every relationship with its reason. Shift-click to compare several.</p>`);
  }
  function graphShell(heroHtml, lens) {
    return `<div class="hero">${heroHtml}</div>
    <div class="gtools"><div class="gcombo"><input id="gq" type="search" placeholder="Search elements, then tick to select" aria-label="Search elements" autocomplete="off"><div class="gdrop" id="gdrop" hidden></div></div><button class="tl" id="gcount" type="button">Selected: 0</button><button class="tl" id="giso" type="button">Show only selection and neighbors</button><button class="tl on" id="glabels" type="button">Labels</button><button class="tl" id="gfull" type="button">Open full screen</button><button class="tl" id="greset" type="button">Show complete graph</button></div>
    <div class="gfilters" id="glens"></div><div class="gfilters" id="glens2"></div>
    <div class="gfilters" id="gthemes"></div><div class="gfilters" id="gtypes"></div><div class="gfilters" id="gev"></div>
    <div class="gapp" id="gapp"><div class="gstage"><svg id="gsvg" role="group" aria-label="Knowledge graph"></svg><div class="gzoom"><button id="gz-in" aria-label="Zoom in">+</button><button id="gz-out" aria-label="Zoom out">−</button><button id="gz-fit">Fit</button></div></div><aside class="gpanel" id="gpanel" aria-live="polite"></aside></div>
    <div class="glegend"><span><svg><line x1="0" y1="4" x2="28" y2="4" stroke="currentColor" stroke-width="2"/></svg>Link</span><span><svg><line x1="0" y1="4" x2="28" y2="4" stroke="var(--accent)" stroke-width="2" stroke-dasharray="6 3"/></svg>Agentic analog</span><span><svg><line x1="0" y1="4" x2="28" y2="4" stroke="var(--ev-myth)" stroke-width="2" stroke-dasharray="2 3"/></svg>Impairs</span><span>Node size is the number of links. Dashed ring: contested or myth.</span></div>`;
  }
  function trainPage() {
    return graphShell(`<div class="eyebrow">Training influence map</div><h1>Which elements can training reach?</h1><p class="lead">Choose one or more training approaches and the graph colours every element they can influence, from high to low, with red where an approach can work against it. Switch to Trainability to see which elements content can and cannot move.</p>`);
  }
  function approachesPage() {
    const A = G.approaches, SC = BG.SC, groups = [...new Set(A.map((a) => a.group))];
    const cell = (a, t) => { const ns = G.nodes.filter((n) => n.theme === t.id), es = a.effects.filter((e) => byId[e.node] && byId[e.node].theme === t.id), up = es.filter((e) => e.direction !== "may_impair"), bad = es.length - up.length; if (!es.length) return `<td class="mx0">·</td>`; const best = Math.max(0, ...up.map((e) => SC[e.strength])); return `<td class="mx${best}" title="${up.length} influenced, ${bad} may impair"><a href="#train-${a.id}">${up.length}${bad ? `<sup class="bad">−${bad}</sup>` : ""}</a></td>`; };
    const covered = new Set(); A.forEach((a) => a.effects.forEach((e) => { if (e.direction !== "may_impair") covered.add(e.node); }));
    const unc = G.nodes.filter((n) => ["direct", "indirect", "state"].includes((G.trainability[n.id] || {}).level) && !covered.has(n.id));
    return `<div class="hero"><div class="eyebrow">Training content</div><h1>Approach library</h1><p class="lead">${A.length} kinds of training content, what each looks like, how to design it, and which elements of the human learning system it can influence. Open any approach in the influence map to see it coloured on the graph.</p></div>
    <section class="blk"><h2>Approach by theme</h2><div class="scroll"><table class="mx"><thead><tr><th>Approach</th>${G.themes.map((t) => `<th title="${esc(t.name)}" style="--wc:${themeCol(t.id)}">${t.id}</th>`).join("")}</tr></thead><tbody>${A.map((a) => `<tr><th><a href="#train-${a.id}">${esc(a.name)}</a></th>${G.themes.map((t) => cell(a, t)).join("")}</tr>`).join("")}</tbody></table></div><p class="sub">Numbers are elements influenced in each theme, shade shows the strongest effect, red minus numbers are elements the approach may impair. ${G.themes.map((t) => t.id + " " + esc(t.name)).join(" · ")}.</p></section>
    ${groups.map((g) => `<section class="blk"><h2>${esc(g)}</h2><div class="grid">${A.filter((a) => a.group === g).map((a) => `<div class="card"><h3>${esc(a.name)}</h3><span class="badge ev-${a.evidence}">${a.evidence}</span><p class="sub">${esc(a.description)}</p><h5 class="m">Example content</h5><ul class="sub">${a.examples.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><div class="keep"><b>Watch out.</b> ${esc(a.watch_out)}</div><p><a class="btn primary" href="#train-${a.id}">Highlight in graph</a> <span class="m">${a.effects.length} elements mapped</span></p></div>`).join("")}</div></section>`).join("")}
    <section class="blk"><h2>Trainable elements no approach reaches</h2>${unc.length ? `<div class="pchips">${unc.map((n) => `<a class="pchip" href="#n-${n.id}" style="--wc:${themeCol(n.theme)}">${esc(n.label)}</a>`).join("")}</div>` : `<p class="sub">Every directly, indirectly or state-trainable element is reached by at least one approach.</p>`}</section>
    <div class="callout warn"><b>Influence is not rewiring.</b> These effects describe how content design changes attention, practice, motivation and habits. Strengths are qualitative and vary by learner, subject and context.</div>`;
  }
  // ---- course design check
  const courseUnion = (ds) => { const s = new Set(); ds.forEach((d) => (((G.dayappr || {})[d] || {}).approaches || []).forEach((x) => s.add(x))); return [...s]; };
  const csel = new Set([...Array(30)].map((_, i) => i + 1));
  function coursePage() {
    const DA = G.dayappr || {};
    if (!Object.keys(DA).length) return `<div class="hero"><div class="eyebrow">Course design check</div><h1>Course design check</h1><p class="lead">Day tags are not available yet.</p></div>`;
    return `<div class="hero"><div class="eyebrow">Course design check</div><h1>Which learning processes does the 30-day course reach?</h1><p class="lead">Each study day is tagged with the training approaches its content really uses. Select days to see which elements of the learning system those approaches can influence, what they leave out, and which approach would add the most. The tags are a draft from the day content and need your review.</p></div>
    <section class="blk"><h2>Days</h2><div class="pchips" id="cdays">${[...Array(30)].map((_, i) => `<button class="pchip sm" data-d="${i + 1}" aria-pressed="true" title="${esc(G.days[i] || "")}">${i + 1}</button>`).join("")}<button class="pchip sm" data-all="1">All</button><button class="pchip sm" data-none="1">None</button></div><p class="sub" id="cdaytxt"></p></section>
    <div id="cres"></div><div class="callout warn"><b>Read with care.</b> Tags show what content contains, not whether learners learn. Suggestions come from the approach library mapping and are qualitative.</div>`;
  }
  function courseCalc() {
    const DA = G.dayappr, ds = [...csel], used = courseUnion(ds), A = G.approaches, SC = BG.SC, byA = {}; A.forEach((a) => (byA[a.id] = a));
    const cov = {}; used.forEach((id) => byA[id] && byA[id].effects.forEach((e) => { if (e.direction !== "may_impair") cov[e.node] = Math.max(cov[e.node] || 0, SC[e.strength]); }));
    const trainable = G.nodes.filter((n) => ["direct", "indirect", "state"].includes((G.trainability[n.id] || {}).level));
    const gaps = trainable.filter((n) => !cov[n.id]).sort((x, y) => y.deg - x.deg);
    const adds = A.filter((a) => !used.includes(a.id)).map((a) => { const g = new Set(a.effects.filter((e) => e.direction !== "may_impair" && !cov[e.node] && trainable.some((n) => n.id === e.node)).map((e) => e.node)); return { a, g: [...g] }; }).filter((x) => x.g.length).sort((x, y) => y.g.length - x.g.length).slice(0, 5);
    const days = {}; used.forEach((id) => (days[id] = ds.filter((d) => ((DA[d] || {}).approaches || []).includes(id))));
    const sug = {}; ds.forEach((d) => ((DA[d] || {}).suggest || []).forEach((id) => (sug[id] = sug[id] || []).push(d)));
    return { used, cov, gaps, adds, days, sug, byA, trainable };
  }
  function courseDraw() {
    const host = document.getElementById("cres"); if (!host) return;
    const c = courseCalc(), tn = (id) => (c.byA[id] || {}).name || id;
    const theme = G.themes.map((t) => { const ns = G.nodes.filter((n) => n.theme === t.id), k = ns.filter((n) => c.cov[n.id]).length; return `<div class="cov"><span>${esc(t.name)}</span><div class="bar"><i style="width:${Math.round((k / ns.length) * 100)}%;background:${themeCol(t.id)}"></i></div><b>${k}/${ns.length}</b></div>`; }).join("");
    host.innerHTML = `<div class="stats"><div><b>${csel.size}</b><span>days selected</span></div><div><b>${c.used.length}</b><span>of ${G.approaches.length} approaches used</span></div><div><b>${Object.keys(c.cov).length}</b><span>elements strengthened</span></div><div><b>${c.gaps.length}</b><span>trainable elements missed</span></div></div>
    <div class="row"><section class="blk"><h2>Coverage by theme</h2><div class="covs">${theme}</div><p class="sub">Elements strengthened by at least one approach used on the selected days.</p><a class="btn primary" href="#train-course" id="cgraph">Colour the graph with these approaches</a></section>
    <section class="blk"><h2>Approaches the course uses</h2>${c.used.length ? c.used.map((id) => `<div class="cov" style="grid-template-columns:1fr auto"><a href="#train-${id}">${esc(tn(id))}</a><b>${c.days[id].length} day${c.days[id].length === 1 ? "" : "s"}</b></div>`).join("") : `<p class="sub">No days selected.</p>`}</section></div>
    <section class="blk"><h2>Best additions</h2>${c.adds.length ? `<div class="grid">${c.adds.map((x) => `<div class="card"><h3>${esc(x.a.name)}</h3><p class="sub">Would add ${x.g.length} trainable element${x.g.length === 1 ? "" : "s"} the course does not reach yet:</p><div class="pchips">${x.g.slice(0, 8).map((id) => `<a class="pchip" href="#n-${id}" style="--wc:${themeCol(byId[id].theme)}">${esc(byId[id].label)}</a>`).join("")}</div><p><a href="#train-${x.a.id}">See it in the graph</a></p></div>`).join("")}</div>` : `<p class="sub">The selected approaches already reach every trainable element.</p>`}</section>
    <section class="blk"><h2>Trainable elements not reached</h2>${c.gaps.length ? `<div class="pchips">${c.gaps.slice(0, 24).map((n) => `<a class="pchip" href="#n-${n.id}" style="--wc:${themeCol(n.theme)}">${esc(n.label)}</a>`).join("")}${c.gaps.length > 24 ? `<span class="m">+${c.gaps.length - 24} more</span>` : ""}</div>` : `<p class="sub">None.</p>`}</section>
    <section class="blk"><h2>Day-level suggestions</h2>${Object.keys(c.sug).length ? Object.keys(c.sug).map((id) => `<div class="cov" style="grid-template-columns:1fr auto"><span><b>${esc(tn(id))}</b> <span class="m">suggested on days ${c.sug[id].join(", ")}</span></span></div>`).join("") : `<p class="sub">No suggestions for the selected days.</p>`}</section>`;
    document.getElementById("cdaytxt").textContent = csel.size ? "Tagged approaches per day: hover a day number." : "";
    window.__courseAp = c.used;
  }
  function courseInit() {
    const box = document.getElementById("cdays"); if (!box) return;
    const sync = () => box.querySelectorAll("[data-d]").forEach((b) => { b.setAttribute("aria-pressed", csel.has(+b.dataset.d)); const t = (((G.dayappr || {})[b.dataset.d] || {}).approaches || []).map((id) => (G.approaches.find((x) => x.id === id) || {}).name).join(", "); b.title = "Day " + b.dataset.d + ": " + (G.days[b.dataset.d - 1] || "") + " | " + (t || "no approach tagged"); });
    box.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.d) { const d = +b.dataset.d; csel.has(d) ? csel.delete(d) : csel.add(d); } else if (b.dataset.all) [...Array(30)].forEach((_, i) => csel.add(i + 1)); else if (b.dataset.none) csel.clear(); sync(); courseDraw(); };
    sync(); courseDraw();
  }
  function journeysPage() {
    return `<div class="hero"><div class="eyebrow">Guided paths</div><h1>Learning journeys</h1><p class="lead">Each journey walks a path through the graph, highlighting the elements in order with a short explanation at every step.</p></div><div class="grid">${G.journeys.map((j, i) => `<a class="card jcard" href="#journey-${j.id}"><span class="eyebrow">Journey ${i + 1} · ${j.steps.length} steps</span><h3>${esc(j.name)}</h3><p class="sub">${esc(j.blurb)}</p><ol>${j.steps.slice(0, 5).map((s) => `<li>${esc(byId[s.id].label)}</li>`).join("")}${j.steps.length > 5 ? "<li>...</li>" : ""}</ol></a>`).join("")}</div>`;
  }
  function journeyPage(id) {
    const j = G.journeys.find((x) => x.id === id); if (!j) return `<div class="callout warn">No such journey. <a href="#journeys">All journeys</a></div>`;
    return graphShell(`<div class="eyebrow">Learning journey</div><h1>${esc(j.name)}</h1><p class="lead">${esc(j.blurb)}</p>`);
  }
  function bridgePage() {
    const rows = G.nodes.filter((n) => n.bridge && n.theme !== "J").sort((a, b) => a.theme.localeCompare(b.theme) || a.label.localeCompare(b.label));
    const jn = G.nodes.filter((n) => n.theme === "J");
    return `<div class="hero"><div class="eyebrow">Bridge</div><h1>From human learning to agentic systems</h1><p class="lead">Where ideas about human memory and learning give useful design vocabulary for agents built on language models, and where the comparison stops being safe.</p></div>
    <div class="callout warn"><b>Read these as design analogies.</b> Agents have no neurons, emotions or sleep, and their weights do not change while they run. Each row states what lines up and where it breaks.</div>
    <section class="blk"><h2>Human concept to agentic concept</h2><div class="figure tscroll"><table class="btable"><thead><tr><th>Human learning concept</th><th>Agentic counterpart</th><th>What lines up</th><th>Where it breaks</th><th>Course days</th></tr></thead><tbody>${rows.map((n) => `<tr><td><a href="#n-${n.id}">${esc(n.label)}</a><br>${badge(n)}</td><td><b>${esc(n.bridge.analog)}</b></td><td>${esc(n.bridge.mapping)}</td><td class="lim">${esc(n.bridge.limit)}</td><td>${(n.bridge.days || []).map(dayLine).join("<br>") || "<span class='m'>none</span>"}</td></tr>`).join("")}</tbody></table></div></section>
    <section class="blk"><h2>The agentic side, seen from the human side</h2><div class="figure tscroll"><table class="btable"><thead><tr><th>Agentic concept</th><th>Human parallel</th><th>What lines up</th><th>Where it breaks</th><th>Course days</th></tr></thead><tbody>${jn.map((n) => `<tr><td><a href="#n-${n.id}">${esc(n.label)}</a></td><td><b>${esc(n.bridge.analog)}</b></td><td>${esc(n.bridge.mapping)}</td><td class="lim">${esc(n.bridge.limit)}</td><td>${(n.bridge.days || []).map(dayLine).join("<br>")}</td></tr>`).join("")}</tbody></table></div></section>
    <section class="blk"><h2>Design takeaways</h2><div class="grid">${[["Limited working space","Both people and agents do worse when the active workspace is crowded. Curate what goes in: summarize, retrieve selectively, and keep instructions short."],["Memory needs a write policy","Humans consolidate selectively, partly guided by emotion and reward. An agent's store needs rules for what to keep, how to summarize it and when to forget."],["Retrieval changes what is remembered","In people, recalling a memory can update it. In agents, retrieved text shapes the next step, so poor retrieval quietly steers behavior."],["Practice needs feedback","Deliberate practice depends on timely feedback. Agent improvement depends on evals and independent checks, not self-reports."],["Know what you do not know","Metacognition helps people calibrate. Agents need explicit abstention and confidence checks, ideally verified externally."],["Keep a human in the loop","People learn with coaches and review. High-stakes agent actions need approval gates for the same reason: errors are cheaper to catch before they land."]].map(([t, d]) => `<div class="card"><h3>${t}</h3><p class="sub">${d}</p></div>`).join("")}</div></section>`;
  }
  function mythsPage() {
    const ms = G.nodes.filter((n) => n.kind === "myth");
    return `<div class="hero"><div class="eyebrow">Fact check</div><h1>Myths and facts about learning</h1><p class="lead">Popular beliefs the evidence does not support, what is actually known, and what to do instead. Each links to the real mechanisms that contradict it.</p></div><div class="mythgrid">${ms.map((n) => { const real = adj[n.id].filter((l) => l.type === "debunks" && l.s === n.id).map((l) => l.b); return `<div class="card mythcard"><h3>${esc(n.label)}</h3><dl><dt>What people believe and what the evidence shows</dt><dd>${esc(n.explain)}</dd><dt>Do this instead</dt><dd>${esc(n.for_learning)}</dd>${n.caveat ? `<dt>Nuance</dt><dd>${esc(n.caveat)}</dd>` : ""}<dt>Contradicted by</dt><dd class="pchips">${real.map((r) => `<a class="pchip" href="#n-${r.id}" style="--wc:${themeCol(r.theme)}">${esc(r.label)}</a>`).join("") || "<span class='m'>see page</span>"}</dd></dl><a class="btn" href="#n-${n.id}">Full page</a></div>`; }).join("")}</div>`;
  }
  function allPage() {
    const card = (n) => `<a class="ecard" href="#n-${n.id}" data-q="${esc((n.label + " " + n.summary + " " + (n.terms || []).join(" ")).toLowerCase())}" style="--wc:${themeCol(n.theme)}"><b>${esc(n.label)}</b><span>${esc(n.summary)}</span>${badge(n)}</a>`;
    return `<div class="hero"><div class="eyebrow">Reference</div><h1>All elements</h1><p class="lead">One page for each of the ${G.nodes.length} elements, with the explanation, evidence rating, every relationship and a mind map of connected elements.</p></div><input id="eq" class="search" type="search" placeholder="Search elements and summaries" aria-label="Search elements"><p id="ecount" class="sub"></p>${G.themes.map((t) => `<section class="blk ethm" style="--wc:${themeCol(t.id)}"><h2>${esc(t.name)}</h2><div class="egrid">${G.nodes.filter((n) => n.theme === t.id).sort((a, b) => a.label.localeCompare(b.label)).map(card).join("")}</div></section>`).join("")}`;
  }
  // element page with mind map
  const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s);
  function mindmap(n) {
    const L = adj[n.id], gs = [];
    LT.forEach((t) => { [[L.filter((l) => l.type === t && l.s === n.id), 0], [L.filter((l) => l.type === t && l.t === n.id), 1]].forEach(([rows, k]) => { if (rows.length) gs.push({ title: GROUPS[t][k], short: clip(GROUPS[t][k], 18), items: rows }); }); });
    const LEAF = 9, rowH = 30, gap = 18, W = 1160, cx = W / 2, bdx = 175, ldx = 300;
    const br = gs.map((x, i) => ({ ...x, i, leaves: x.items.slice(0, LEAF).map((l) => ({ l, o: other(l, n) })), more: Math.max(0, x.items.length - LEAF) }));
    const left = [], right = []; let sl = 0, sr = 0; br.forEach((b) => { const h = (b.leaves.length + (b.more ? 1 : 0)) * rowH; if (sr <= sl) { right.push(b); sr += h + gap; } else { left.push(b); sl += h + gap; } });
    const tot = (side) => side.reduce((a, b) => a + (b.leaves.length + (b.more ? 1 : 0)) * rowH + gap, -gap), H = Math.max(360, tot(left), tot(right)) + 80, cy = H / 2;
    const text = (x, y, t, c, a) => `<text x="${x}" y="${y}" text-anchor="${a || "middle"}" class="${c || ""}">${esc(t)}</text>`;
    let s = "";
    [[right, 1], [left, -1]].forEach(([side, dir]) => { let y = cy - tot(side) / 2; side.forEach((b) => {
      const rows = b.leaves.length + (b.more ? 1 : 0), h = rows * rowH, my = y + h / 2, bx = cx + dir * bdx;
      s += `<path d="M${cx} ${cy} C${cx + dir * 70} ${cy} ${bx - dir * 70} ${my} ${bx} ${my}" class="ln" stroke-width="2.4"/>`;
      b.leaves.forEach(({ l, o }, j) => { const ly = y + j * rowH + rowH / 2, lab = clip(o.label, 28), w = lab.length * 7.6 + 26, x1 = bx + dir * 70, lx = dir > 0 ? cx + ldx : cx - ldx - w, ex = dir > 0 ? lx : lx + w;
        s += `<path d="M${x1} ${my} C${x1 + dir * 30} ${my} ${ex - dir * 30} ${ly} ${ex} ${ly}" class="ln"/><a href="#n-${o.id}"><title>${esc(l.why)}</title><rect x="${lx}" y="${ly - 13}" width="${w}" height="26" rx="13" class="mb mb${b.i % 6}"/>${text(lx + w / 2, ly + 4, lab, "ml")}</a>`; });
      if (b.more) { const ly = y + b.leaves.length * rowH + rowH / 2; s += text(dir > 0 ? cx + ldx : cx - ldx, ly + 4, `+ ${b.more} more below`, "ml", dir > 0 ? "start" : "end"); }
      s += `<rect x="${bx - 70}" y="${my - 20}" width="140" height="40" rx="20" class="mb mb${b.i % 6} mbb"/>` + text(bx, my + 4, b.short, "ml");
      y += h + gap; }); });
    const words = n.label.split(/\s+/), l1 = [], l2 = []; words.forEach((w) => ((l1.join(" ") + " " + w).trim().length <= 13 && !l2.length ? l1 : l2).push(w));
    const lines = [l1.join(" "), clip(l2.join(" "), 14)].filter(Boolean);
    s += `<circle cx="${cx}" cy="${cy}" r="72" class="ac"/>` + lines.map((t, i) => text(cx, cy + (lines.length > 1 ? -6 + i * 16 : 4), t, "ml mc")).join("");
    const x0 = left.length ? 0 : cx - 110, x1 = right.length ? W : cx + 110;
    return `<svg viewBox="${x0} 0 ${x1 - x0} ${H}" role="img" aria-label="Mind map of elements connected to ${esc(n.label)}" class="emm" style="min-width:${Math.min(900, x1 - x0)}px">${s}</svg>`;
  }
  function elementPage(id) {
    const n = byId[id]; if (!n) return `<div class="callout warn">No such element. <a href="#all">Browse all elements</a></div>`;
    const L = adj[n.id];
    const rel = (l) => { const o = other(l, n), ph = l.s === n.id ? phrase(l, n.label, o.label) : phrase(l, o.label, n.label); return `<div class="rrow"><div><a class="pchip" href="#n-${o.id}" style="--wc:${themeCol(o.theme)}">${esc(o.label)}</a><span class="rrel">${esc(LTN[l.type])}</span> ${badge(o)}</div><p class="m" style="font-size:12px">${esc(ph)}</p><p>${esc(l.why)}</p><p class="sub">${esc(o.summary)}</p></div>`; };
    let groups = ""; LT.forEach((t) => [[L.filter((l) => l.type === t && l.s === n.id), 0], [L.filter((l) => l.type === t && l.t === n.id), 1]].forEach(([rows, k]) => { if (rows.length) groups += `<details class="rgroup" ${rows.length <= 5 ? "open" : ""}><summary>${GROUPS[t][k]} <span class="m">${rows.length}</span></summary>${rows.map(rel).join("")}</details>`; }));
    const b = n.bridge;
    return `<div class="hero"><div class="eyebrow">${esc(themeName(n.theme))} · ${esc(n.kind)}</div><h1>${esc(n.label)}</h1><div>${badge(n)} <span class="sub">${esc(EVD[n.evidence])}</span></div><p class="lead">${esc(n.summary)}</p><div class="pchips"><a class="btn" href="#all">All elements</a><a class="btn primary" href="#graph" data-focus="${n.id}">Show in knowledge graph</a></div></div>
    <section class="blk"><h2>How it works</h2><div class="card"><p>${esc(n.explain)}</p></div></section>
    <section class="blk"><h2>What it means for learning</h2><div class="card"><p>${esc(n.for_learning)}</p><p class="sub"><b>Example.</b> ${esc(n.example)}</p></div>${n.caveat ? `<div class="keep"><b>Keep in mind.</b> ${esc(n.caveat)}</div>` : ""}</section>
    ${BG.xmapBox(G, n) ? `<section class="blk"><h2>Agentic parallels</h2>${BG.xmapBox(G, n)}</section>` : ""}
    ${b ? `<section class="blk"><h2>${n.theme === "J" ? "Human parallel" : "Agentic systems parallel"}</h2><div class="bridgebox"><b>${esc(b.analog)}</b><span>${esc(b.mapping)}</span><span class="sub"><b>Where it breaks:</b> ${esc(b.limit)}</span>${(b.days || []).length ? `<span class="sub"><b>In the Agentic systems mastery course:</b> ${b.days.map(dayLine).join("; ")}</span>` : ""}</div></section>` : ""}
    <section class="blk"><h2>Training influence</h2>${BG.trainBox(G, n, true)}</section>
    <section class="blk"><h2>Connected elements</h2><figure class="figure" style="margin:0"><div class="scroll">${mindmap(n)}</div><figcaption class="sub" style="padding:6px">Click any element to open its page. Hover a leaf to read why it connects.</figcaption></figure></section>
    <section class="blk"><h2>How it connects · ${L.length} link${L.length === 1 ? "" : "s"}</h2>${groups}</section>`;
  }

  // ---------------------------------------------------------------- router
  function render() {
    const r = route();
    loadP.then(() => {
      let html, after = null, m;
      if (r === "home") html = home();
      else if (r === "graph") { html = graphPage(); after = () => BrainGraph.init(G, { focus: window.__bgFocus }); }
      else if (r === "approaches") html = approachesPage();
      else if (r === "course") { html = coursePage(); after = courseInit; }
      else if ((m = /^train(?:-([\w-]+))?$/.exec(r))) { html = trainPage(); const ap = m[1] === "course" ? (window.__courseAp || courseUnion([...Array(30)].map((_, i) => i + 1))) : m[1] && G.approaches.some((x) => x.id === m[1]) ? [m[1]] : []; after = () => BrainGraph.init(G, { lens: "approach", ap }); }
      else if (r === "journeys") html = journeysPage();
      else if ((m = /^journey-(\w+)$/.exec(r))) { html = journeyPage(m[1]); const j = G.journeys.find((x) => x.id === m[1]); if (j) after = () => BrainGraph.init(G, { journey: j }); }
      else if (r === "bridge") html = bridgePage();
      else if (r === "myths") html = mythsPage();
      else if (r === "all") { html = allPage(); after = () => { const q = document.getElementById("eq"), cards = [...main.querySelectorAll(".ecard")], c = document.getElementById("ecount"); q.oninput = () => { const t = q.value.trim().toLowerCase(); let k = 0; cards.forEach((x) => { const on = !t || x.dataset.q.includes(t); x.style.display = on ? "" : "none"; if (on) k++; }); main.querySelectorAll(".ethm").forEach((s) => (s.style.display = [...s.querySelectorAll(".ecard")].some((x) => x.style.display !== "none") ? "" : "none")); c.textContent = t ? k + " matching elements" : ""; }; }; }
      else if ((m = /^n-([\w-]+)$/.exec(r))) { html = elementPage(m[1]); after = () => { const a = main.querySelector("[data-focus]"); if (a) a.onclick = () => (window.__bgFocus = a.dataset.focus); }; }
      else html = home();
      main.innerHTML = html; renderRail(r); window.__bgFocusUsed = window.__bgFocus; if (after) after(); if (r !== "graph") window.__bgFocus = null; window.scrollTo(0, 0);
    });
  }
  window.addEventListener("hashchange", render); render();
})();
