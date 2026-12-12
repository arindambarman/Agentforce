/* Book reader. Routes: #home #preface #ch-NN #app-c #app-d #glossary #checklists #search #print */
(function () {
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const main = document.getElementById("main"), rail = document.getElementById("rail");
  let B = null, byId = {};
  const route = () => (location.hash || "#home").slice(1) || "home";
  const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } } };
  const rt = (w) => Math.max(1, Math.round(w / 230)) + " min read";
  const label = (c) => (c.num > 0 && c.num < 100 ? c.title : c.title);

  function renderRail(r) {
    const done = ls.get("book-done", {}), item = (c) => `<a href="#${c.id}" class="${done[c.id] ? "done" : ""}" ${r === c.id ? 'aria-current="page"' : ""}>${esc(label(c))}</a>`;
    const front = B.chapters.filter((c) => c.num === 0), apps = B.chapters.filter((c) => c.num > 100);
    rail.innerHTML = `<div class="t"><a href="#home" style="padding:0">Agentic Applications</a></div><input id="q" type="search" placeholder="Search the book" aria-label="Search the book"><div class="tools"><button id="sw">Theme</button><button id="fs1">A-</button><button id="fs2">A+</button></div>
    ${front.map(item).join("")}${B.parts.map((p) => `<h4>Part ${p.id} · ${esc(p.name)}</h4>${B.chapters.filter((c) => c.num >= p.from && c.num <= p.to).map(item).join("")}`).join("")}
    <h4>Appendices</h4>${apps.map(item).join("")}<a href="#glossary" ${r === "glossary" ? 'aria-current="page"' : ""}>Appendix A: Glossary</a><a href="#checklists" ${r === "checklists" ? 'aria-current="page"' : ""}>Appendix B: Review checklists</a>`;
    const q = document.getElementById("q"); q.onkeydown = (e) => { if (e.key === "Enter" && q.value.trim()) { window.__q = q.value.trim(); location.hash = "#search"; } };
    document.getElementById("sw").onclick = () => { const d = document.documentElement.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); document.documentElement.setAttribute("data-theme", d === "dark" ? "light" : "dark"); drawMermaid(); };
    const fs = (d) => { const v = Math.max(15, Math.min(24, (ls.get("book-fs", 18)) + d)); ls.set("book-fs", v); document.documentElement.style.setProperty("--fs", v + "px"); };
    document.getElementById("fs1").onclick = () => fs(-1); document.getElementById("fs2").onclick = () => fs(1);
    rail.classList.remove("open");
  }
  document.getElementById("burger").onclick = () => rail.classList.toggle("open");
  document.documentElement.style.setProperty("--fs", ls.get("book-fs", 18) + "px");

  function drawMermaid() {
    if (!window.mermaid) return;
    const dark = (document.documentElement.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark" && route() !== "print";
    window.mermaid.initialize({ startOnLoad: false, theme: dark ? "dark" : "default", securityLevel: "loose", flowchart: { htmlLabels: true, useMaxWidth: true } });
    const nodes = [...main.querySelectorAll("pre.mermaid")]; nodes.forEach((n) => { if (!n.dataset.src) n.dataset.src = n.textContent; else { n.textContent = n.dataset.src; n.removeAttribute("data-processed"); } });
    return window.mermaid.run({ nodes, suppressErrors: true }).catch(() => {});
  }
  function bindChecks() {
    const st = ls.get("book-ck", {}), pre = route();
    main.querySelectorAll("input[data-ck]").forEach((b, i) => { const k = pre + ":" + i; b.checked = !!st[k]; b.onchange = () => { const s = ls.get("book-ck", {}); s[k] = b.checked; ls.set("book-ck", s); }; });
  }
  const chapterHTML = (c, pr) => {
    const eb = c.num > 0 && c.num < 100 ? `Part ${esc(c.part)}` : esc(c.part);
    return `<article><div class="eb">${eb}</div><h1>${esc(c.title)}</h1><p class="meta">${rt(c.words)} · ${c.words.toLocaleString()} words</p>${pr ? "" : `<div class="ol-box noprint"><b>In this chapter:</b> ${c.heads.map((h) => `<a href="#" data-h="${h[0]}">${esc(h[1])}</a>`).join("")}</div>`}${c.html}</article>`;
  };
  function chapter(c) {
    const i = B.chapters.indexOf(c), prev = B.chapters[i - 1], next = B.chapters[i + 1], done = ls.get("book-done", {});
    return chapterHTML(c) + `<div class="pager noprint">${prev ? `<a class="btn" href="#${prev.id}">Previous: ${esc(prev.title)}</a>` : "<span></span>"}<button class="btn" id="mark">${done[c.id] ? "Marked as read" : "Mark as read"}</button>${next ? `<a class="btn p" href="#${next.id}">Next: ${esc(next.title)}</a>` : `<a class="btn p" href="#glossary">Glossary</a>`}</div>`;
  }
  function home() {
    const total = B.chapters.reduce((a, c) => a + c.words, 0);
    return `<div class="cover"><div class="eb">A book for experts</div><h1>Agentic Applications</h1><p class="sub">Architecture, engineering and operation</p><p class="meta">${B.chapters.filter((c) => c.num > 0 && c.num < 100).length} chapters · ${total.toLocaleString()} words · glossary and review checklists</p><p><a class="btn p" href="#preface">Start with the preface</a> <a class="btn" href="#ch-01">Chapter 1</a> <a class="btn" href="#checklists">Review checklists</a> <a class="btn" href="#print">Print or save as PDF view</a></p></div>
    <p>This book covers how to design, build, secure, evaluate and run applications in which a language model uses tools in a loop. It is written for people who will make or review those decisions. Each chapter follows the same scaffold, built on how experts actually retain complex material:</p>
    <ul><li><b>Before you read:</b> two prediction questions to answer from experience.</li><li><b>Small chunks</b> with one idea each, a takeaway line, diagrams, tables and a worked example.</li><li><b>Failure modes</b> written as a clinic: symptom, cause, fix, how to detect it.</li><li><b>A pre-flight checklist</b> you can use in a design review.</li><li><b>The human mirror:</b> what learning and cognitive science suggest for the design, and where the analogy stops.</li><li><b>Settled, contested and version-sensitive:</b> an explicit statement of what to trust.</li><li><b>Echo questions</b> for review after one, three, seven and fourteen days.</li></ul>
    ${B.parts.map((p) => `<h2>Part ${p.id}: ${esc(p.name)}</h2><div class="grid">${B.chapters.filter((c) => c.num >= p.from && c.num <= p.to).map((c) => `<div class="card"><a href="#${c.id}"><b>${esc(c.title)}</b><span class="meta">${rt(c.words)}</span></a></div>`).join("")}</div>`).join("")}
    <div class="callout"><b>Status.</b> The field moves quickly. Claims that depend on specific products or model versions are collected under "Version-sensitive" in each chapter so you can re-verify them. The text was drafted with AI assistance and reviewed by further AI passes, so it should be checked by a domain expert before it is used for decisions.</div>`;
  }
  function glossary() {
    return `<h1>Appendix A: Glossary</h1><p class="meta">${B.glossary.length} terms. Terms defined in a chapter list the chapter numbers.</p><input id="gq" type="search" placeholder="Filter terms" style="width:100%;padding:8px;border:1px solid var(--ln);border-radius:8px;background:var(--surface);color:var(--ink);font:inherit"><dl class="gl" id="gl">${B.glossary.map((g) => `<div data-q="${esc((g.term + " " + g.def).toLowerCase())}"><dt>${esc(g.term)} ${g.ch.length ? `<span class="m">${g.ch.map((n) => `<a href="#ch-${String(n).padStart(2, "0")}">Ch ${n}</a>`).join(" ")}</span>` : ""}</dt><dd>${esc(g.def)}</dd></div>`).join("")}</dl>`;
  }
  function checklists() {
    return `<h1>Appendix B: Review checklists</h1><p>Every chapter's pre-flight checklist in one place. Tick items during a design review; ticks are saved in this browser only.</p>${B.checklists.map((c) => `<h2>Chapter ${c.n}: ${esc(c.title)}</h2><ul>${c.items.map((x) => `<li class="ck"><label><input type="checkbox" data-ck> ${esc(x)}</label></li>`).join("")}</ul>`).join("")}`;
  }
  function search() {
    const q = (window.__q || "").trim(); if (!q) return `<h1>Search</h1><p class="meta">Type in the search box and press Enter.</p>`;
    const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), out = [];
    B.chapters.forEach((c) => { const m = c.text.match(re); if (!m) return; const i = c.text.search(re), sn = c.text.slice(Math.max(0, i - 90), i + 160); out.push({ c, n: m.length, sn }); });
    out.sort((a, b) => b.n - a.n);
    return `<h1>Search: ${esc(q)}</h1><p class="meta">${out.length} chapter${out.length === 1 ? "" : "s"} match.</p>${out.map((o) => `<div class="res"><a href="#${o.c.id}"><b>${esc(o.c.title)}</b></a> <small>${o.n} match${o.n === 1 ? "" : "es"}</small><br>${esc(o.sn).replace(new RegExp(esc(q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), (x) => `<mark class="hit">${x}</mark>`)}</div>`).join("")}`;
  }
  function printAll() {
    return `<div class="noprint callout">Print view: use your browser's Print command and choose Save as PDF.</div><div class="cover"><div class="eb">A book for experts</div><h1>Agentic Applications</h1><p class="sub">Architecture, engineering and operation</p></div>` + B.chapters.map((c) => `<div class="pbreak">${chapterHTML(c, true)}</div>`).join("") + `<div class="pbreak">${glossary()}</div><div class="pbreak">${checklists()}</div>`;
  }
  function render() {
    if (!B) return; const r = route(); let html, c;
    if (r === "home") html = home(); else if ((c = byId[r])) html = chapter(c); else if (r === "glossary") html = glossary(); else if (r === "checklists") html = checklists(); else if (r === "search") html = search(); else if (r === "print") html = printAll(); else html = home();
    main.innerHTML = html; renderRail(r);
    const mk = document.getElementById("mark"); if (mk) mk.onclick = () => { const d = ls.get("book-done", {}); d[r] = !d[r]; ls.set("book-done", d); mk.textContent = d[r] ? "Marked as read" : "Mark as read"; renderRail(r); };
    main.querySelectorAll("[data-h]").forEach((a) => (a.onclick = (e) => { e.preventDefault(); const t = document.getElementById(a.dataset.h); if (t) t.scrollIntoView({ behavior: "smooth" }); }));
    const gq = document.getElementById("gq"); if (gq) gq.oninput = () => { const t = gq.value.toLowerCase(); document.querySelectorAll("#gl > div").forEach((d) => (d.style.display = !t || d.dataset.q.includes(t) ? "" : "none")); };
    bindChecks(); const p = drawMermaid(); window.__ready = Promise.resolve(p).then(() => true); window.scrollTo(0, 0);
  }
  fetch("data/book.json").then((x) => x.json()).then((b) => { B = b; B.chapters.forEach((c) => (byId[c.id] = c)); render(); }).catch(() => (main.innerHTML = `<p>The book data could not be loaded. Serve the folder over HTTP.</p>`));
  window.addEventListener("hashchange", render);
})();
