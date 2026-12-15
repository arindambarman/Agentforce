/* Book reader. Routes: #home #preface #ch-NN #app-c #app-d #glossary #checklists #search #print */
(function () {
  const TOOLS = ["labs", "impact", "choose", "failures", "review", "assess", "cost", "cards"];
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const main = document.getElementById("main"), rail = document.getElementById("rail"), prog = document.getElementById("prog");
  let B = null, byId = {}, spy = null;
  const route = () => (location.hash || "#home").slice(1) || "home";
  const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } } };
  const rt = (w) => Math.max(1, Math.round(w / 230)) + " min read";
  const PI = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6 };
  const pidx = (c) => (c.num >= 1 && c.num <= 27 ? PI[c.part.split(" ")[0]] : 0);
  const pcol = (c) => (pidx(c) ? `var(--p${pidx(c)})` : "var(--accent)");
  const shortT = (c) => c.title.replace(/^Chapter \d+: /, "").replace(/^Preface: /, "Preface: ").replace(/^Appendix \w: /, "");
  const cid = (n) => "ch-" + String(n).padStart(2, "0");

  // ------------------------------------------------------------ rail
  function renderRail(r) {
    const done = ls.get("book-done", {}), last = ls.get("book-last", "");
    const it = (c) => `<a class="it ${done[c.id] ? "done" : ""} ${last === c.id ? "cur" : ""}" style="--pc:${pcol(c)}" href="#${c.id}" ${r === c.id ? 'aria-current="page"' : ""}><b>${c.num > 0 && c.num < 100 ? String(c.num).padStart(2, "0") : c.num === 0 ? "P" : c.id.slice(4).toUpperCase()}</b><span>${esc(shortT(c))}</span><em></em></a>`;
    rail.innerHTML = `<a class="brand" href="#home">Agentic Applications<small>Architecture, engineering and operation</small></a><input id="q" type="search" placeholder="Search the book" aria-label="Search the book"><div class="tools"><button id="sw">Theme</button><button id="fs1" aria-label="Smaller text">A-</button><button id="fs2" aria-label="Larger text">A+</button><button id="fc">Focus</button></div>
    ${B.chapters.filter((c) => c.num === 0).map(it).join("")}${B.parts.map((p) => `<h4 style="--pc:var(--p${PI[p.id]})"><i></i>Part ${p.id} · ${esc(p.name)}</h4>${B.chapters.filter((c) => c.num >= p.from && c.num <= p.to).map(it).join("")}`).join("")}
    <h4 style="--pc:var(--mu)"><i></i>Appendices</h4>${B.chapters.filter((c) => c.num > 100).map(it).join("")}<h4 style="--pc:var(--accent)"><i></i>Tools</h4>${[["labs","Scenario labs"],["impact","Impact profile"],["choose","Architecture chooser"],["failures","Failure library"],["review","Review queue"],["assess","Readiness assessment"],["cost","Cost and latency model"],["cards","Field cards"]].map((t) => `<a class="plain" href="#${t[0]}" ${r === t[0] ? 'aria-current="page"' : ""}>${t[1]}</a>`).join("")}<a class="plain" href="#glossary" ${r === "glossary" ? 'aria-current="page"' : ""}>A · Glossary</a><a class="plain" href="#checklists" ${r === "checklists" ? 'aria-current="page"' : ""}>B · Review checklists</a>`;
    const q = document.getElementById("q"); q.onkeydown = (e) => { if (e.key === "Enter" && q.value.trim()) { window.__q = q.value.trim(); if (route() === "search") render(); else location.hash = "#search"; } };
    document.getElementById("sw").onclick = () => { const d = document.documentElement.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); document.documentElement.setAttribute("data-theme", d === "dark" ? "light" : "dark"); drawMermaid(); };
    const fs = (d) => { const v = Math.max(15, Math.min(25, ls.get("book-fs", 19) + d)); ls.set("book-fs", v); document.documentElement.style.setProperty("--fs", v + "px"); };
    document.getElementById("fs1").onclick = () => fs(-1); document.getElementById("fs2").onclick = () => fs(1);
    document.getElementById("fc").onclick = () => document.body.classList.toggle("focus");
    rail.classList.remove("open");
  }
  { const x = document.createElement("button"); x.className = "exitfocus"; x.type = "button"; x.textContent = "Exit focus mode (f)"; x.onclick = () => document.body.classList.remove("focus"); document.body.appendChild(x); }
  document.getElementById("burger").onclick = () => rail.classList.toggle("open");
  document.documentElement.style.setProperty("--fs", ls.get("book-fs", 19) + "px");

  // ------------------------------------------------------------ diagrams and code
  const cv = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  function drawMermaid() {
    if (!window.mermaid) return Promise.resolve();
    const dk = (document.documentElement.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark" && route() !== "print";
    const t = route() === "print" ? { surface: "#ffffff", ink: "#0c1a2e", mu: "#44526a", ln: "#c9d1df", ac: "#2f4fd8", s2: "#eef1f8" } : { surface: cv("--surface"), ink: cv("--ink"), mu: cv("--mu"), ln: cv("--ln"), ac: cv("--accent"), s2: cv("--s2") };
    window.mermaid.initialize({ startOnLoad: false, securityLevel: "loose", theme: "base", themeVariables: { fontFamily: "Archivo, Helvetica, Arial, sans-serif", fontSize: "14px", background: t.surface, primaryColor: t.s2, primaryTextColor: t.ink, primaryBorderColor: t.ac, lineColor: t.mu, secondaryColor: t.surface, tertiaryColor: t.surface, noteBkgColor: t.s2, noteTextColor: t.ink, actorBkg: t.s2, actorBorder: t.ac, actorTextColor: t.ink, signalColor: t.mu, signalTextColor: t.ink, labelBoxBkgColor: t.s2, clusterBkg: t.surface, clusterBorder: t.ln, edgeLabelBackground: t.surface }, flowchart: { htmlLabels: true, useMaxWidth: true, curve: "basis", padding: 12 } });
    const nodes = [...document.querySelectorAll("pre.mermaid")]; nodes.forEach((n) => { if (!n.dataset.src) n.dataset.src = n.textContent; else { n.textContent = n.dataset.src; n.removeAttribute("data-processed"); } });
    return window.mermaid.run({ nodes, suppressErrors: true }).catch(() => {});
  }
  function codeBlocks(root) {
    root.querySelectorAll("pre > code").forEach((c) => {
      const pre = c.parentElement, lang = ((c.className.match(/language-(\w+)/) || [])[1]) || "text", w = document.createElement("div"); w.className = "code";
      if (window.hljs && lang !== "text") { try { window.hljs.highlightElement(c); } catch (e) { /* ignore */ } }
      w.innerHTML = `<div class="bar"><span>${esc(lang)}</span><button type="button">Copy</button></div>`; pre.replaceWith(w); w.appendChild(pre);
      w.querySelector("button").onclick = (e) => { try { navigator.clipboard.writeText(c.textContent).then(() => (e.target.textContent = "Copied"), () => (e.target.textContent = "Select text")); } catch (x) { e.target.textContent = "Select text"; } };
    });
  }
  const lb = document.getElementById("lightbox");
  lb.onclick = () => { lb.hidden = true; lb.innerHTML = ""; }; document.addEventListener("keydown", (e) => { if (e.key === "Escape") lb.onclick(); });

  // ------------------------------------------------------------ chapter enhancement
  const KIND = { "before you read": "prime", "why this matters": "why", "design decisions and trade-offs": "trade", "failure modes": "fails", "pre-flight checklist": "pre", "worked example": "worked", "the human mirror": "mirror", "what is settled and what is not": "settled", "key terms": "terms", "echo questions": "echo" };
  const KICK = { prime: "Prime · answer first", why: "Orientation", trade: "Decide", fails: "Failure-case clinic", pre: "Review aid", worked: "In practice", mirror: "Human mirror", settled: "Evidence", terms: "Vocabulary", echo: "Retrieval practice" };
  function enhance(root, c, print) {
    const strict = c.num >= 1 && c.num <= 26, chapNo = c.num;
    const kids = [...root.children], secs = []; let cur = null; const pre = [];
    kids.forEach((k) => { if (k.tagName === "H2") { cur = { h: k, els: [] }; secs.push(cur); } else if (cur) cur.els.push(k); else pre.push(k); });
    root.innerHTML = ""; pre.forEach((p) => root.appendChild(p));
    let fig = 0;
    secs.forEach((s) => {
      const key = s.h.textContent.trim().toLowerCase(), kind = strict ? (KIND[key] || "core") : "core";
      const sec = document.createElement("section"); sec.className = "sec " + kind + (kind === "prime" ? " prime" : ""); sec.id = s.h.id || ""; sec.dataset.title = s.h.textContent.trim();
      if (KICK[kind]) { const k = document.createElement("span"); k.className = "kicker"; k.textContent = KICK[kind]; sec.appendChild(k); }
      sec.appendChild(s.h); const body = document.createElement("div"); body.className = "sbody"; s.els.forEach((e) => body.appendChild(e)); sec.appendChild(body); root.appendChild(sec);
      if (kind === "prime") { const k = "pred:" + c.id, ta = document.createElement("div"); ta.innerHTML = `<p class="hint">Write your guesses below, then check them as you read. They stay on this device.</p><textarea id="pred" aria-label="Your predictions" placeholder="My predictions"></textarea>`; body.appendChild(ta); const t = ta.querySelector("textarea"); t.value = ls.get(k, ""); t.oninput = () => ls.set(k, t.value); if (print) ta.remove(); }
      if (kind === "why") { [...body.querySelectorAll("p")].forEach((p) => { if (/^in this chapter/i.test(p.textContent) && p.nextElementSibling && p.nextElementSibling.tagName === "UL") { const o = document.createElement("div"); o.className = "outcomes"; p.replaceWith(o); o.appendChild(p); o.appendChild(o.nextElementSibling || document.createElement("span")); } }); const u = body.querySelector(".outcomes"); if (u && u.nextElementSibling && u.nextElementSibling.tagName === "UL" && !u.querySelector("ul")) u.appendChild(u.nextElementSibling); }
      if (kind === "fails") {
        const wrap = document.createElement("div"); wrap.className = "fails"; let card = null;
        [...body.children].forEach((e) => {
          if (e.tagName === "H3") { card = document.createElement("div"); card.className = "fail"; const h = document.createElement("h3"); h.innerHTML = `<small>FAILURE</small>${esc(e.textContent.replace(/^Failure:\s*/, ""))}`; card.appendChild(h); wrap.appendChild(card); }
          else if (card && e.tagName === "P") { const st = e.querySelector("strong"), lab = st ? st.textContent.replace(/\.$/, "") : ""; const row = document.createElement("div"); row.className = "row " + (/fix/i.test(lab) ? "fix" : /detect/i.test(lab) ? "det" : ""); const p = document.createElement("p"); p.innerHTML = e.innerHTML.replace(/^<strong>.*?<\/strong>\s*/, ""); row.innerHTML = `<b>${esc(lab)}</b>`; row.appendChild(p); card.appendChild(row); }
          else if (!card) wrap.before(e);
        });
        const intro = [...body.children].filter((e) => e.tagName === "P" && !e.querySelector("strong")); body.innerHTML = ""; intro.forEach((e) => body.appendChild(e)); body.appendChild(wrap);
      }
      if (kind === "pre") {
        const ul = body.querySelector("ul"); if (ul) { const n = ul.querySelectorAll("input").length, bar = document.createElement("div"); bar.className = "pbar"; bar.innerHTML = `<span class="cnt">0 of ${n}</span><i><b></b></i><span>Tick items during a design review</span>`; body.insertBefore(bar, ul); window.__pbar = bar; }
      }
      if (kind === "worked") { const w = document.createElement("div"); w.className = "wbody"; while (body.firstChild) w.appendChild(body.firstChild); body.appendChild(w); }
      if (kind === "mirror") {
        const ps = [...body.children], stop = ps.filter((p) => /where the analogy stops/i.test(p.textContent)), main = ps.filter((p) => !stop.includes(p));
        const g = document.createElement("div"); g.className = "mgrid"; const h = document.createElement("div"); h.className = "mh"; h.innerHTML = `<span class="lab">What people can teach designers</span>`; main.forEach((p) => h.appendChild(p)); const st = document.createElement("div"); st.className = "ms"; st.innerHTML = `<span class="lab">Where the analogy stops</span>`; stop.forEach((p) => { p.innerHTML = p.innerHTML.replace(/^<strong>\s*where the analogy stops\.?\s*<\/strong>\s*/i, ""); st.appendChild(p); }); g.appendChild(h); if (stop.length) g.appendChild(st); body.innerHTML = ""; body.appendChild(g);
      }
      if (kind === "settled") {
        const kids2 = [...body.children], g = document.createElement("div"); g.className = "sgrid"; const cfg = [[/^settled/i, "Settled", "var(--good)"], [/^contested/i, "Contested or evolving", "var(--warn)"], [/^version/i, "Version-sensitive", "var(--bad)"]];
        cfg.forEach(([re, name, col]) => { const i = kids2.findIndex((e) => e.tagName === "P" && re.test(e.textContent.trim())); if (i < 0) return; const d = document.createElement("div"); d.style.setProperty("--c", col); d.innerHTML = `<h4>${name}</h4>`; if (kids2[i + 1] && kids2[i + 1].tagName === "UL") d.appendChild(kids2[i + 1]); g.appendChild(d); });
        if (g.children.length === 3) { body.innerHTML = ""; body.appendChild(g); }
      }
      if (kind === "terms") { const ul = body.querySelector("ul"); if (ul) { ul.className = "terms"; ul.querySelectorAll("li").forEach((li) => { const st = li.querySelector("strong"); if (st) { const b = document.createElement("b"); b.textContent = st.textContent; st.replaceWith(b); li.innerHTML = li.innerHTML.replace(/^(<b>.*?<\/b>):\s*/, "$1"); } }); } }
      if (kind === "echo") { body.querySelectorAll("ol > li").forEach((li) => { if (li.querySelector("details")) return; const st = li.firstElementChild; if (!st || st.tagName !== "STRONG") return; const d = document.createElement("details"), sm = document.createElement("summary"); sm.textContent = st.textContent; st.remove(); const p = document.createElement("p"); p.innerHTML = li.innerHTML.trim(); li.innerHTML = ""; d.appendChild(sm); d.appendChild(p); li.appendChild(d); }); s.h.after(Object.assign(document.createElement("p"), { className: "hint", innerHTML: "Answer from memory before you open each card. Return to these after one, three, seven and fourteen days." })); const sc = document.createElement("div"); sc.className = "sched"; sc.innerHTML = "<span>+1 day</span><span>+3 days</span><span>+7 days</span><span>+14 days</span>"; sec.insertBefore(sc, body); sec.classList.add("echo"); }
      if (kind === "core") { body.querySelectorAll("p").forEach((p) => { const st = p.firstElementChild; if (st && st.tagName === "STRONG" && /^takeaway\.?$/i.test(st.textContent.trim()) && p.firstChild === st) p.classList.add("takeaway"); }); }
    });
    root.querySelectorAll("table").forEach((t) => { const w = document.createElement("div"); w.className = "tablewrap"; t.replaceWith(w); w.appendChild(t); });
    root.querySelectorAll("pre.mermaid").forEach((m) => { const f = document.createElement("figure"); f.className = "fig"; fig++; m.replaceWith(f); f.appendChild(m); const cap = document.createElement("figcaption"); cap.innerHTML = `<span>Figure ${chapNo > 0 && chapNo < 100 ? chapNo + "." : ""}${fig}</span><button type="button" class="noprint">Enlarge</button>`; f.appendChild(cap); cap.querySelector("button").onclick = () => { const svg = m.querySelector("svg"); if (!svg) return; lb.innerHTML = `<div class="box"></div>`; lb.firstChild.appendChild(svg.cloneNode(true)); lb.hidden = false; }; });
    codeBlocks(root);
  }
  function wireChecks(root, key) {
    const st = ls.get("book-ck", {}), all = [...root.querySelectorAll("input[data-ck]")];
    const upd = () => { const bar = root.querySelector(".pbar"); if (!bar) return; const n = all.length, k = all.filter((b) => b.checked).length; bar.querySelector(".cnt").textContent = k + " of " + n; bar.querySelector("b").style.width = (n ? (k / n) * 100 : 0) + "%"; };
    all.forEach((b, i) => { const k = key + ":" + i; b.checked = !!st[k]; b.onchange = () => { const s = ls.get("book-ck", {}); s[k] = b.checked; ls.set("book-ck", s); upd(); }; }); upd();
  }

  // ------------------------------------------------------------ pages
  const eyebrow = (c) => (c.num >= 1 && c.num <= 27 ? `Part ${esc(c.part)}` : esc(c.part));
  function chapterHTML(c, print) {
    const big = c.num >= 1 && c.num <= 27 ? `<div class="num" aria-hidden="true">${String(c.num).padStart(2, "0")}</div>` : "";
    return `<article class="read" style="--pc:${pcol(c)}"><header class="chead">${big}<div class="eb">${eyebrow(c)}</div><h1>${esc(shortT(c))}</h1><div class="meta"><span>${rt(c.words)}</span><span>${c.words.toLocaleString()} words</span>${c.num >= 1 && c.num <= 26 ? "<span>Prime, clinic, checklist, echo</span>" : ""}</div></header><div class="body">${c.html}</div></article>`;
  }
  function chapter(c) {
    const i = B.chapters.indexOf(c), prev = B.chapters[i - 1], next = B.chapters[i + 1], done = ls.get("book-done", {});
    const nav = `<nav class="pager noprint" style="--pc:${pcol(c)}">${prev ? `<a href="#${prev.id}"><small>Previous</small>${esc(shortT(prev))}</a>` : "<span></span>"}${next ? `<a class="nx" href="#${next.id}" style="--pc:${pcol(next)}"><small>Next</small>${esc(shortT(next))}</a>` : `<a class="nx" href="#glossary"><small>Next</small>Glossary</a>`}<div class="markrow"><button class="mk ${done[c.id] ? "on" : ""}" id="mark" type="button">${done[c.id] ? "Marked as read" : "Mark chapter as read"}</button></div></nav><p class="hint2 noprint">Keys: <kbd>[</kbd> previous · <kbd>]</kbd> next · <kbd>f</kbd> focus mode</p>`;
    const a = chapterHTML(c).replace("</header>", "</header>" + (B.cards && B.cards[c.id] ? `<details class="fcwrap" open><summary>Field card: the chapter in one page</summary>${window.BookTools.cardHTML(B.cards[c.id], c.num, B)}</details>` : "") + (B.labs && B.labs[c.num] ? `<a class="labcard" href="#lab-${String(c.num).padStart(2, "0")}"><span>Scenario lab</span><b>${esc(B.labs[c.num].title)}</b><em>${esc(B.labs[c.num].industry)} · three decisions, real consequences</em></a>` : "")); return `<div class="page"><div style="min-width:0;--pc:${pcol(c)}">${a}${nav}</div><aside class="toc" id="toc" style="--pc:${pcol(c)}"></aside></div>`;
  }
  const MAP = [
    { r: 1, items: [["Context", 4], ["Tools", 5], ["MCP", 6], ["Memory", 7], ["Outputs", 8]] },
    { r: 2, items: [["Workflows", 9], ["Planning", 10], ["Multi-agent", 11], ["Evals", 12], ["Traj. evals", 13], ["Observability", 14], ["Reliability", 15], ["Security", 16], ["Oversight", 17], ["Cost", 18]] }];
  function systemMap() {
    const W = 760, H = 690, cx = W / 2, cy = 290, pt = (r, k, n, off) => { const a = ((k / n) * 360 + (off || -90)) * Math.PI / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.86]; };
    const col = (n) => { const c = byId[cid(n)]; return pcol(c); };
    let s = `<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="System map: click a component to open its chapter"><circle class="ring" cx="${cx}" cy="${cy}" r="140"/><ellipse class="ring" cx="${cx}" cy="${cy}" rx="262" ry="225"/>`;
    const nodes = [];
    MAP[0].items.forEach((it, k) => { const [x, y] = pt(140, k, 5, -90); nodes.push({ l: it[0], n: it[1], x, y, w: 92 }); });
    MAP[1].items.forEach((it, k) => { const [x, y] = pt(262, k, 10, -90 + 18); nodes.push({ l: it[0], n: it[1], x, y, w: it[0].length > 11 ? 122 : 104 }); });
    nodes.forEach((n) => (s += `<line class="spoke" x1="${cx}" y1="${cy}" x2="${n.x}" y2="${n.y}"/>`));
    s += `<a href="#ch-03" class="node core" aria-label="Chapter 3 the agent loop"><g><circle cx="${cx}" cy="${cy}" r="62" fill="var(--p1)"/><text x="${cx}" y="${cy - 4}" text-anchor="middle">Agent loop</text><text x="${cx}" y="${cy + 14}" text-anchor="middle" style="font-weight:600;font-size:11px;fill:var(--ainv)">model + harness</text></g></a>`;
    nodes.forEach((n) => { const c = byId[cid(n.n)]; s += `<a href="#${cid(n.n)}" class="node" data-t="${esc(shortT(c))}" data-n="${n.n}"><g><rect x="${n.x - n.w / 2}" y="${n.y - 15}" width="${n.w}" height="30" rx="15" fill="${col(n.n)}"/><text x="${n.x}" y="${n.y + 4.5}" text-anchor="middle">${n.n}  ${esc(n.l)}</text></g></a>`; });
    const bands = [["Applications", "19 to 24", 560, 5, [19, 20, 21, 22, 23, 24], ["Coding", "Service", "Data", "Computer", "Research", "Voice"]], ["Practice", "25 to 27", 604, 6, [25, 26, 27], ["Organization", "Learning", "Worked cases"]]];
    s += `<text class="lbl" x="${cx}" y="586" text-anchor="middle">Applications built on the system</text>`;
    const row = (y, ns, ls2, p) => { const w = 116, gap = 6, tot = ns.length * w + (ns.length - 1) * gap, x0 = cx - tot / 2; return ns.map((n, k) => `<a href="#${cid(n)}" class="node" data-t="${esc(shortT(byId[cid(n)]))}" data-n="${n}"><g><rect x="${x0 + k * (w + gap)}" y="${y}" width="${w}" height="30" rx="9" fill="var(--p${p})"/><text x="${x0 + k * (w + gap) + w / 2}" y="${y + 19}" text-anchor="middle">${n}  ${esc(ls2[k])}</text></g></a>`).join(""); };
    s += row(596, bands[0][4], bands[0][5], 5) + row(640, bands[1][4], bands[1][5], 6) + `</svg>`;
    return s;
  }
  const PATHS = [["Architects", "Decide what to build and how it fits together.", [1, 2, 9, 10, 11, 15, 18, 27]], ["Engineers", "Build the loop, the tools and the context.", [3, 4, 5, 6, 7, 8, 12, 13, 14]], ["Security and risk", "Threats, controls and accountability.", [16, 17, 15, 14, 22]], ["Product owners", "Scope, quality bar and value.", [1, 20, 21, 12, 25, 27]], ["Executives", "What it takes and what to ask.", [1, 17, 25, 18]], ["Learning to build", "How to practise and retain this material.", [26, 4, 12, 25]]];
  function home() {
    const done = ls.get("book-done", {}), last = ls.get("book-last", ""), chs = B.chapters.filter((c) => c.num >= 1 && c.num <= 27), k = chs.filter((c) => done[c.id]).length, total = B.chapters.reduce((a, c) => a + c.words, 0), lc = byId[last];
    return `<div class="home"><section class="hero"><div><div class="eb">A book for experts</div><h1>Agentic <em>Applications</em></h1><p class="sub">Architecture, engineering and operation of systems where a model uses tools in a loop.</p><div class="stats"><div><b>${chs.length}</b><span>chapters</span></div><div><b>${Math.round(total / 1000)}k</b><span>words</span></div><div><b>${B.glossary.length}</b><span>glossary terms</span></div><div><b>${B.checklists.reduce((a, c) => a + c.items.length, 0)}</b><span>review checks</span></div></div><div class="btns"><a class="btn p" href="#preface">Start with the preface</a><a class="btn" href="#ch-01">Chapter 1</a><a class="btn" href="#checklists">Review checklists</a><a class="btn" href="#print">Print or save as PDF</a></div></div>
    <div><div class="map" id="map">${systemMap()}<div class="maptip" id="maptip">The system map: each component links to its chapter. Hover to preview.</div></div></div></section>
    ${lc ? `<div class="resume" style="--pc:${pcol(lc)}"><span>Continue where you left off:</span><a href="#${lc.id}"><b>${esc(shortT(lc))}</b></a><span class="sub">${k} of ${chs.length} chapters marked read</span></div>` : ""}
    <section class="hsec"><h2>Scenario labs</h2><p class="lead">Learn each chapter by living its consequences: a realistic situation, three decisions, four meters and a before-and-after flow of the real-world impact.</p><div class="paths tools6"><a class="path tl" href="#labs"><h3>${Object.keys(B.labs || {}).length} scenario labs</h3>One per chapter, across fifteen industries. Composite scenarios, illustrative numbers.</a><a class="path tl" href="#impact"><h3>Your impact profile</h3>See which trade-offs you make most often across labs.</a></div></section>\n    <section class="hsec"><h2>Tools for working engineers</h2><p class="lead">Interactive aids built from the book. They run in your browser and keep nothing outside it.</p><div class="paths tools6"><a class="path tl" href="#choose"><h3>Architecture chooser</h3>Answer a few questions, get a starting pattern with first steps and pitfalls.</a><a class="path tl" href="#failures"><h3>Failure library</h3>Search every failure mode by symptom, with cause, fix and detection.</a><a class="path tl" href="#assess"><h3>Readiness assessment</h3>Score your team on eight dimensions and see where to focus.</a><a class="path tl" href="#cost"><h3>Cost and latency model</h3>See why cost per run is not linear, and what flattens it.</a><a class="path tl" href="#review"><h3>Review queue</h3>Spaced recall of the chapters you have read.</a><a class="path tl" href="#cards"><h3>Field cards</h3>Rules, questions and red flags for every chapter on one page.</a></div></section>
    <section class="hsec"><h2>The field guide</h2><p class="lead">Appendices for doing the work: decide, design, template, code, learn from incidents, review, and assess.</p><div class="paths tools6">${B.chapters.filter((c) => c.num > 100 && c.num < 110).map((c) => `<a class="path tl" href="#${c.id}"><h3>${esc(c.title.replace(/^Appendix /, "Appendix "))}</h3>${c.words.toLocaleString()} words</a>`).join("")}</div></section>
    <section class="hsec"><h2>Choose a reading path</h2><p class="lead">You do not need to read in order. These paths are suggestions by role; each chapter stands on its own and points to the others it depends on.</p><div class="paths">${PATHS.map((p) => `<div class="path"><h3>${p[0]}</h3>${p[1]}<div class="chs">${p[2].map((n) => `<a href="#${cid(n)}" title="${esc(shortT(byId[cid(n)]))}">${String(n).padStart(2, "0")}</a>`).join("")}</div></div>`).join("")}</div></section>
    <section class="hsec"><h2>Every chapter works the same way</h2><p class="lead">The scaffold follows how experts actually retain complex material: predict, learn in small chunks, examine failures, review, then recall again later.</p><div class="scaffold"><div><b>Prime</b>Two prediction questions before you read.</div><div><b>Chunks</b>One idea at a time, with a key line and diagrams.</div><div><b>Decide</b>A trade-off table for the hardest calls.</div><div><b>Clinic</b>Failures as symptom, cause, fix and detection.</div><div><b>Check</b>A checklist for design reviews.</div><div><b>Apply</b>A worked example traced end to end.</div><div><b>Mirror</b>What human cognition suggests, and where it stops.</div><div><b>Evidence</b>Settled, contested and version-sensitive.</div><div><b>Echo</b>Four recall questions for days 1, 3, 7 and 14.</div></div></section>
    <section class="hsec"><h2>The chapters</h2><div class="parts">${B.parts.map((p) => `<div class="part" style="--pc:var(--p${PI[p.id]})"><div class="ph"><b>${p.id}</b><h3>${esc(p.name)}</h3></div><div class="tiles">${B.chapters.filter((c) => c.num >= p.from && c.num <= p.to).map((c) => `<a class="tile ${done[c.id] ? "done" : ""}" href="#${c.id}"><span class="n">${String(c.num).padStart(2, "0")}</span><span><b>${esc(shortT(c))}</b><span>${rt(c.words)}</span></span></a>`).join("")}</div></div>`).join("")}</div></section>
    <div class="note"><b>Status.</b> The field moves quickly. Claims that depend on specific products or model versions are collected under "Version-sensitive" in each chapter so you can re-verify them. The text was drafted with AI assistance and reviewed by further AI passes, so a domain expert should check it before it informs decisions.</div></div>`;
  }
  const plainPage = (h) => `<div class="plain">${h}</div>`;
  function glossary() { return plainPage(`<h1>Glossary</h1><p class="meta"><span>${B.glossary.length} terms</span></p><input id="gq" type="search" placeholder="Filter terms" aria-label="Filter terms"><dl class="gl" id="gl">${B.glossary.map((g) => `<div data-q="${esc((g.term + " " + g.def).toLowerCase())}"><dt>${esc(g.term)}${g.ch.length ? `<span class="m">${g.ch.map((n) => `<a href="#${cid(n)}">Ch ${n}</a>`).join(" ")}</span>` : ""}</dt><dd>${esc(g.def)}</dd></div>`).join("")}</dl>`); }
  function checklists() { return plainPage(`<h1>Review checklists</h1><p>Every chapter's pre-flight checklist in one place. Tick items during a design review; ticks are saved in this browser only.</p>${B.checklists.map((c) => `<div class="ckchap" style="--pc:${pcol(byId[cid(c.n)])}"><h2>Chapter ${c.n}: ${esc(c.title)}</h2><ul>${c.items.map((x) => `<li><label><input type="checkbox" data-ck> ${esc(x)}</label></li>`).join("")}</ul></div>`).join("")}`); }
  function search() {
    const q = (window.__q || "").trim(); if (!q) return plainPage(`<h1>Search</h1><p>Type in the search box and press Enter.</p>`);
    const rx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), re = new RegExp(rx(q), "gi"), out = [];
    B.chapters.forEach((c) => { const m = c.text.match(re); if (!m) return; const i = c.text.search(re); out.push({ c, n: m.length, sn: c.text.slice(Math.max(0, i - 100), i + 180) }); }); out.sort((a, b) => b.n - a.n);
    return plainPage(`<h1>Search: ${esc(q)}</h1><p class="meta"><span>${out.length} chapter${out.length === 1 ? "" : "s"} match</span></p>${out.map((o) => `<div class="res"><a href="#${o.c.id}">${esc(shortT(o.c))}</a> <small>${o.n} match${o.n === 1 ? "" : "es"}</small><br>…${esc(o.sn).replace(new RegExp(rx(esc(q)), "gi"), (x) => `<mark class="hit">${x}</mark>`)}…</div>`).join("")}`);
  }
  function printAll() {
    return `<div class="noprint plain"><div class="note">Print view. Use your browser's Print command and choose Save as PDF.</div></div><section class="pcover"><div class="eb" style="font:800 12px var(--d);letter-spacing:.16em;text-transform:uppercase;color:var(--accent)">A book for experts</div><h1>Agentic <em style="font-style:normal;color:transparent;-webkit-text-stroke:2px var(--accent)">Applications</em></h1><p style="font:500 18pt var(--b);color:var(--mu)">Architecture, engineering and operation</p></section>` + B.chapters.map((c) => `<div class="pbreak page wide">${chapterHTML(c, true)}</div>`).join("") + `<div class="pbreak">${glossary()}</div><div class="pbreak">${checklists()}</div>`;
  }

  // ------------------------------------------------------------ router
  function setupToc(c) {
    const toc = document.getElementById("toc"); if (!toc) return; const secs = [...main.querySelectorAll(".sec")];
    toc.innerHTML = `<h5>On this page</h5>` + secs.map((s, i) => `<a href="#" data-i="${i}">${esc(s.dataset.title)}</a>`).join("");
    const links = [...toc.querySelectorAll("a")]; links.forEach((a) => (a.onclick = (e) => { e.preventDefault(); secs[+a.dataset.i].scrollIntoView({ behavior: "smooth" }); }));
    if (spy) spy.disconnect(); spy = new IntersectionObserver((es) => { es.forEach((e) => { if (e.isIntersecting) { links.forEach((l) => l.classList.remove("on")); const l = links[secs.indexOf(e.target)]; if (l) l.classList.add("on"); } }); }, { rootMargin: "-10% 0px -75% 0px" }); secs.forEach((s) => spy.observe(s));
  }
  function onScroll() { const d = document.documentElement, h = d.scrollHeight - d.clientHeight; prog.style.width = (h > 0 ? (d.scrollTop / h) * 100 : 0) + "%"; }
  window.addEventListener("scroll", onScroll, { passive: true });
  function render() {
    if (!B) return; const r = route(); let html, c, toolWire = null; const pr = r === "print";
    if (r === "home") html = home(); else if ((c = byId[r])) html = chapter(c); else if (/^lab-\d+$/.test(r)) html = window.BookTools.lab(B, +r.slice(4), (f) => (toolWire = f)); else if (TOOLS.includes(r)) html = (r === "labs" ? window.BookTools.labsIndex : window.BookTools[r])(B, (f) => (toolWire = f)); else if (r === "glossary") html = glossary(); else if (r === "checklists") html = checklists(); else if (r === "search") html = search(); else if (pr) html = printAll(); else html = home();
    main.innerHTML = html; renderRail(r); document.title = c ? shortT(c) + " · Agentic Applications" : "Agentic Applications";
    prog.style.setProperty("--pc", c ? pcol(c) : "var(--accent)"); prog.style.width = "0";
    if (c) { ls.set("book-last", c.id); const sn = ls.get("book-seen", {}); sn[c.id] = 1; ls.set("book-seen", sn); main.querySelectorAll(".body").forEach((b) => enhance(b, c)); setupToc(c); wireChecks(main, r); }
    if (pr) { B.chapters.forEach((cc) => { const art = main.querySelectorAll(".pbreak .body")[B.chapters.indexOf(cc)]; if (art) enhance(art, cc, true); }); wireChecks(main, "print"); }
    if (toolWire) toolWire();
    const mk = document.getElementById("mark"); if (mk) mk.onclick = () => { const d = ls.get("book-done", {}); d[r] = !d[r]; ls.set("book-done", d); mk.className = "mk" + (d[r] ? " on" : ""); mk.textContent = d[r] ? "Marked as read" : "Mark chapter as read"; renderRail(r); };
    const gq = document.getElementById("gq"); if (gq) { gq.oninput = () => { const t = gq.value.toLowerCase(); document.querySelectorAll("#gl > div").forEach((d) => (d.style.display = !t || d.dataset.q.includes(t) ? "" : "none")); }; }
    if (r === "checklists") { const st = ls.get("book-ck", {}); main.querySelectorAll("input[data-ck]").forEach((b, i) => { const k = "cl:" + i; b.checked = !!st[k]; b.onchange = () => { const s = ls.get("book-ck", {}); s[k] = b.checked; ls.set("book-ck", s); }; }); }
    const tip = document.getElementById("maptip"); if (tip) main.querySelectorAll(".map .node[data-n]").forEach((n) => { const f = () => (tip.innerHTML = `<b>Chapter ${n.dataset.n}.</b> ${esc(n.dataset.t)}`); n.addEventListener("mouseenter", f); n.addEventListener("focus", f); });
    const p = drawMermaid(); window.__ready = Promise.resolve(p).then(() => true); window.scrollTo(0, 0);
  }
  document.addEventListener("keydown", (e) => {
    if (/INPUT|TEXTAREA/.test((e.target || {}).tagName || "")) return; const c = byId[route()]; if (!c) return; const i = B.chapters.indexOf(c);
    if (e.key === "]" && B.chapters[i + 1]) location.hash = "#" + B.chapters[i + 1].id; else if (e.key === "[" && B.chapters[i - 1]) location.hash = "#" + B.chapters[i - 1].id; else if (e.key === "f") document.body.classList.toggle("focus");
  });
  fetch("data/book.json").then((x) => x.json()).then((b) => { B = b; B.chapters.forEach((c) => (byId[c.id] = c)); render(); }).catch(() => (main.innerHTML = `<div class="plain"><p>The book data could not be loaded. Serve the folder over HTTP.</p></div>`));
  window.addEventListener("hashchange", render);
})();
