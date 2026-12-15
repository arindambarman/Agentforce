/* Interactive tools: failure library, spaced review, architecture chooser, readiness assessment, cost model, field cards */
window.BookTools = (function () {
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } } };
  const cid = (n) => "ch-" + String(n).padStart(2, "0");
  const PI = (n) => (n <= 4 ? 1 : n <= 8 ? 2 : n <= 11 ? 3 : n <= 18 ? 4 : n <= 24 ? 5 : 6);
  const link = (n, B) => { const c = B.chapters.find((x) => x.num === n); return c ? `<a class="chip" style="--pc:var(--p${PI(n)})" href="#${c.id}">Ch ${n}</a>` : ""; };
  const shell = (h, b) => `<div class="plain tool">${h}${b}</div>`;

  // ---------------------------------------------------------------- failure library
  function failures(B, wire) {
    const F = B.failures || [];
    const html = shell(`<h1>Failure library</h1><p class="lead">${F.length} failure modes from all chapters in one searchable place. Search by what you see (the symptom), then follow the cause, fix and detection method. This is the fastest way to use the book when something is already going wrong.</p>`, `<div class="filters"><input id="fq" type="search" placeholder="Describe the symptom, e.g. repeated calls, wrong answer after long run" aria-label="Search failures"><select id="fp" aria-label="Part"><option value="">All parts</option><option value="1">I Foundations</option><option value="2">II Interfaces</option><option value="3">III Architectures</option><option value="4">IV Quality, safety, operation</option><option value="5">V Applications</option><option value="6">VI Practice</option></select></div><p class="meta" id="fcount"></p><div id="flist" class="flist"></div>`);
    wire(() => {
      const q = document.getElementById("fq"), p = document.getElementById("fp"), L = document.getElementById("flist"), C = document.getElementById("fcount");
      const draw = () => { const t = q.value.toLowerCase().split(/\s+/).filter(Boolean), pp = p.value; const r = F.filter((f) => (!pp || PI(f.ch) === +pp) && t.every((w) => (f.name + " " + f.symptom + " " + f.cause + " " + f.fix + " " + f.detect).toLowerCase().includes(w)));
        C.textContent = r.length + " of " + F.length + " failure modes";
        L.innerHTML = r.slice(0, 80).map((f) => `<details class="fcard" style="--pc:var(--p${PI(f.ch)})"><summary><span class="fch">Ch ${f.ch}</span><b>${esc(f.name)}</b><span class="fsym">${esc(f.symptom)}</span></summary><div class="fbody"><p><b>Cause</b>${esc(f.cause)}</p><p class="fx"><b>Fix</b>${esc(f.fix)}</p><p class="fd"><b>Detect it with</b>${esc(f.detect)}</p><a class="chip" href="#${cid(f.ch)}">Open chapter ${f.ch}</a></div></details>`).join("") + (r.length > 80 ? `<p class="meta">Showing the first 80. Narrow the search to see the rest.</p>` : ""); };
      q.oninput = draw; p.onchange = draw; draw();
    });
    return html;
  }

  // ---------------------------------------------------------------- spaced review (Leitner 1,3,7,14 days)
  const DAY = 864e5, STEPS = [1, 3, 7, 14, 30];
  function review(B, wire) {
    const E = B.echo || [], st = ls.get("book-rev", {}), now = Date.now(), done = ls.get("book-done", {}), seen = ls.get("book-seen", {});
    const key = (e) => e.ch + ":" + E.indexOf(e);
    const inScope = (e) => done[cid(e.ch)] || seen[cid(e.ch)];
    const due = E.filter((e) => inScope(e) && (!st[key(e)] || st[key(e)].due <= now));
    const learned = Object.keys(st).length;
    const html = shell(`<h1>Review queue</h1><p class="lead">Spaced retrieval: questions from chapters you have opened or marked as read come back after 1, 3, 7, 14 and 30 days. Answer from memory first, then reveal. Progress is stored only in this browser.</p>`, `<div class="rstats"><div><b>${due.length}</b><span>due now</span></div><div><b>${learned}</b><span>in rotation</span></div><div><b>${E.filter(inScope).length}</b><span>available questions</span></div></div><div id="rq"></div>`);
    wire(() => {
      const box = document.getElementById("rq"); let queue = due.slice().sort(() => Math.random() - 0.5);
      const next = () => {
        if (!queue.length) { box.innerHTML = `<div class="rdone"><h3>${E.filter(inScope).length ? "Nothing due. Come back tomorrow." : "Open a chapter first."}</h3><p>${E.filter(inScope).length ? "Reviews are scheduled at widening gaps; that spacing is what makes recall durable." : "Questions appear here once you have opened a chapter."}</p></div>`; return; }
        const e = queue[0], c = B.chapters.find((x) => x.num === e.ch);
        box.innerHTML = `<div class="rcard" style="--pc:var(--p${PI(e.ch)})"><small>Chapter ${e.ch}: ${esc(c ? c.title.replace(/^Chapter \d+: /, "") : "")} · ${queue.length} left</small><h3>${esc(e.q)}</h3><textarea placeholder="Answer from memory, then reveal" aria-label="Your answer"></textarea><button class="btn p" id="rv">Reveal answer</button><div id="ra" hidden><p class="ans">${esc(e.a)}</p><div class="rbtn"><button class="btn" data-g="0">Missed it</button><button class="btn p" data-g="1">Got it</button></div></div></div>`;
        document.getElementById("rv").onclick = () => { document.getElementById("ra").hidden = false; document.getElementById("rv").hidden = true; };
        box.querySelectorAll("[data-g]").forEach((b) => (b.onclick = () => { const s = ls.get("book-rev", {}), k = key(e), cur = s[k] || { box: -1 }; const bx = b.dataset.g === "1" ? Math.min(STEPS.length - 1, cur.box + 1) : 0; s[k] = { box: bx, due: Date.now() + STEPS[bx] * DAY }; ls.set("book-rev", s); queue.shift(); next(); }));
      };
      next();
    });
    return html;
  }

  // ---------------------------------------------------------------- architecture chooser
  function choose(B, wire) {
    const W = B.wizard; if (!W) return shell("<h1>Architecture chooser</h1>", "<p>Not available.</p>");
    const html = shell(`<h1>Architecture chooser</h1><p class="lead">Answer a few questions about the task and its risks. You get a recommended starting pattern, first steps, what to avoid, and where to read more. It is a starting point for design discussion, not a verdict.</p>`, `<div id="wz"></div>`);
    wire(() => {
      const box = document.getElementById("wz"); let path = [];
      const go = (id) => {
        if (W.results[id]) { const r = W.results[id];
          box.innerHTML = `<div class="wres"><small>Recommended starting pattern</small><h2>${esc(r.title)}</h2><p class="pat">${esc(r.pattern)}</p><p>${esc(r.why)}</p><div class="two"><div><h4>Build first</h4><ol>${(r.build || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ol></div><div><h4>Avoid</h4><ul>${(r.avoid || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div></div><p><b>Read:</b> ${(r.chapters || []).map((n) => link(n, B)).join(" ")} ${(r.appendix || []).map((l) => `<a class="chip" href="#app-${String(l).toLowerCase()}">Appendix ${esc(l)}</a>`).join(" ")}</p><div class="trail"><b>Your answers</b>${path.map((p) => `<span>${esc(p[0])}: ${esc(p[1])}</span>`).join("")}</div><button class="btn" id="wr">Start again</button></div>`;
          document.getElementById("wr").onclick = () => { path = []; go(W.start); }; return; }
        const n = W.nodes[id]; if (!n) return;
        box.innerHTML = `<div class="wq"><small>Question ${path.length + 1}</small><h2>${esc(n.q)}</h2>${n.help ? `<p class="hp">${esc(n.help)}</p>` : ""}<div class="wopts">${n.opts.map((o, i) => `<button class="wopt" data-i="${i}">${esc(o.label)}</button>`).join("")}</div>${path.length ? `<button class="btn" id="wb">Back</button>` : ""}</div>`;
        box.querySelectorAll(".wopt").forEach((b) => (b.onclick = () => { const o = n.opts[+b.dataset.i]; path.push([n.q, o.label]); go(o.result || o.next); }));
        const bk = document.getElementById("wb"); if (bk) bk.onclick = () => { path.pop(); const p = path.slice(); path = []; let cur = W.start; p.forEach((pp) => { const nn = W.nodes[cur]; const o = nn.opts.find((x) => x.label === pp[1]); path.push(pp); cur = o.result || o.next; }); go(cur); };
      };
      go(W.start);
    });
    return html;
  }

  // ---------------------------------------------------------------- readiness assessment
  function radar(dims, vals) {
    const n = dims.length, R = 118, cx = 170, cy = 150, pt = (i, r) => { const a = (i / n) * 2 * Math.PI - Math.PI / 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
    let s = `<svg viewBox="0 0 340 310" class="radar" role="img" aria-label="Readiness radar chart">`;
    [0.25, 0.5, 0.75, 1].forEach((f) => (s += `<polygon fill="none" stroke="var(--ln)" points="${dims.map((_, i) => pt(i, R * f).join(",")).join(" ")}"/>`));
    dims.forEach((d, i) => { const [x, y] = pt(i, R), [lx, ly] = pt(i, R + 22); s += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="var(--ln)"/><text x="${lx}" y="${ly + 4}" text-anchor="${lx < cx - 8 ? "end" : lx > cx + 8 ? "start" : "middle"}" font-size="10.5" fill="var(--ink)" style="font-family:var(--d);font-weight:700">${esc(d.name.split(" and ")[0])}</text>`; });
    s += `<polygon fill="var(--accent)" fill-opacity=".22" stroke="var(--accent)" stroke-width="2" points="${vals.map((v, i) => pt(i, R * Math.max(0.02, v)).join(",")).join(" ")}"/>` + vals.map((v, i) => { const [x, y] = pt(i, R * Math.max(0.02, v)); return `<circle cx="${x}" cy="${y}" r="3.5" fill="var(--accent)"/>`; }).join("") + `</svg>`;
    return s;
  }
  function assess(B, wire) {
    const A = B.assessment; if (!A) return shell("<h1>Readiness assessment</h1>", "<p>Not available.</p>");
    const html = shell(`<h1>Readiness assessment</h1><p class="lead">Rate your own team on each statement. Be strict: score what you can show evidence for, not what you intend. Scores are saved in this browser only.</p>`, `<div class="asgrid"><div id="asq"></div><aside class="asside"><div id="asr"></div></aside></div>`);
    wire(() => {
      const st = ls.get("book-assess", {}), D = A.dimensions, box = document.getElementById("asq");
      box.innerHTML = D.map((d) => `<section class="adim" data-d="${esc(d.id)}"><h3>${esc(d.name)}</h3><p class="why">${esc(d.why)}</p>${d.items.map((it, i) => `<div class="aitem"><p>${esc(it.q)}</p><div class="aopts">${it.levels.map((lv, k) => `<label title="${esc(lv)}"><input type="radio" name="${esc(d.id)}-${i}" value="${k}" ${st[d.id + "-" + i] === k ? "checked" : ""}><span>${k}</span></label>`).join("")}</div><small class="lv"></small></div>`).join("")}</section>`).join("");
      const upd = () => {
        const vals = D.map((d) => { const m = d.items.length * 3; const sc = d.items.reduce((a, it, i) => a + (st[d.id + "-" + i] || 0), 0); return sc / m; });
        box.querySelectorAll(".aitem").forEach((el) => { const [dd, i] = [el.closest(".adim").dataset.d, [...el.parentNode.querySelectorAll(".aitem")].indexOf(el)]; const d = D.find((x) => x.id === dd); const v = st[dd + "-" + i]; el.querySelector(".lv").textContent = v == null ? "" : d.items[i].levels[v]; });
        const ans = D.reduce((a, d) => a + d.items.filter((_, i) => st[d.id + "-" + i] != null).length, 0), tot = D.reduce((a, d) => a + d.items.length, 0);
        document.getElementById("asr").innerHTML = `${radar(D, vals)}<p class="meta">${ans} of ${tot} answered</p>` + D.map((d, i) => { const p = Math.round(vals[i] * 100), band = p >= 75 ? "high" : p >= 40 ? "mid" : "low"; return `<div class="arow"><b>${esc(d.name)}</b><span class="bar"><i style="width:${p}%"></i></span><em>${p}%</em><p>${esc((d.next || {})[band] || "")} ${(d.chapters || []).map((n) => link(n, B)).join(" ")}</p></div>`; }).join("") + `<button class="btn" id="ars">Reset</button>`;
        document.getElementById("ars").onclick = () => { Object.keys(st).forEach((k) => delete st[k]); ls.set("book-assess", {}); box.querySelectorAll("input").forEach((i) => (i.checked = false)); upd(); };
      };
      box.onchange = (e) => { if (e.target.type === "radio") { st[e.target.name] = +e.target.value; ls.set("book-assess", st); upd(); } };
      upd();
    });
    return html;
  }

  // ---------------------------------------------------------------- cost and latency model
  function cost(B, wire) {
    const f = (id, label, v, hint, step) => `<label class="cf"><span>${label}</span><input id="${id}" type="number" min="0" step="${step || 1}" value="${v}"><small>${hint}</small></label>`;
    const html = shell(`<h1>Cost and latency model</h1><p class="lead">Why agent cost is not linear: each step re-reads the whole growing context. Enter your own numbers and prices; the page holds no price data. Use it to see how steps, tool-result size, caching and compaction change cost and wall-clock time.</p>`, `<div class="cgrid"><div class="cin"><h3>Run shape</h3>${f("c_steps", "Model steps per run", 12, "Calls to the model in one run")}${f("c_fix", "Fixed prompt tokens", 3000, "System prompt plus tool definitions")}${f("c_res", "Tool result tokens per step", 1500, "Average size added per step")}${f("c_out", "Output tokens per step", 300, "Model output each step")}<h3>Prices and speed (yours)</h3>${f("c_pin", "Input price per million tokens", 3, "Enter your current price", "0.01")}${f("c_pout", "Output price per million tokens", 15, "Enter your current price", "0.01")}${f("c_cache", "Share of input served from cache, percent", 0, "Fixed prefix that is cache-eligible")}${f("c_cdisc", "Cached input price as percent of normal", 10, "Your provider's cached-read ratio")}${f("c_lat", "Seconds per model step", 6, "Average latency")}${f("c_tool", "Seconds per tool call", 1.5, "Average tool latency", "0.1")}<h3>Volume and levers</h3>${f("c_runs", "Runs per day", 2000, "")}${f("c_comp", "Compaction: cap on history tokens, 0 for none", 0, "History above this is summarised away")}</div><div class="cout"><div id="cres"></div></div></div>`);
    wire(() => {
      const g = (id) => +document.getElementById(id).value || 0, fmt = (x, d) => x.toLocaleString(undefined, { maximumFractionDigits: d == null ? 2 : d }), money = (x) => "$" + fmt(x, x < 1 ? 4 : 2);
      const calc = () => {
        const n = Math.max(1, Math.round(g("c_steps"))), fix = g("c_fix"), res = g("c_res"), out = g("c_out"), cap = g("c_comp"), pin = g("c_pin") / 1e6, pout = g("c_pout") / 1e6, cs = Math.min(100, g("c_cache")) / 100, cd = g("c_cdisc") / 100;
        let hist = 0, rows = [], tin = 0, tout = 0, cost = 0;
        for (let i = 1; i <= n; i++) { const ctx = fix + hist; const cached = Math.min(fix, ctx) * cs, fresh = ctx - cached; const c = (fresh * pin + cached * pin * cd) + out * pout; rows.push({ i, ctx, c }); tin += ctx; tout += out; cost += c; hist += res + out; if (cap && hist > cap) hist = cap; }
        const lat = n * g("c_lat") + n * g("c_tool"), day = cost * g("c_runs"), max = Math.max(...rows.map((r) => r.c)), lin = rows[0].c * n;
        document.getElementById("cres").innerHTML = `<div class="rstats"><div><b>${money(cost)}</b><span>per run</span></div><div><b>${money(day)}</b><span>per day</span></div><div><b>${money(day * 30)}</b><span>per 30 days</span></div><div><b>${fmt(lat, 0)}s</b><span>wall clock per run</span></div></div><p class="meta">${fmt(tin, 0)} input tokens and ${fmt(tout, 0)} output tokens per run. A naive linear estimate (first-step cost times steps) would say ${money(lin)}, which is ${fmt(cost / lin, 2)}x off.</p><div class="cchart" role="img" aria-label="Cost per step grows as context grows">${rows.map((r) => `<div title="Step ${r.i}: context ${fmt(r.ctx, 0)} tokens, ${money(r.c)}"><i style="height:${Math.max(3, (r.c / max) * 100)}%"></i><span>${r.i}</span></div>`).join("")}</div><p class="meta">Cost of each step. The rising bars are the re-read context; levers that flatten them are caching the fixed prefix, truncating or clearing tool results, and compaction (see Chapter 4 and Chapter 18).</p><p class="note">Illustrative arithmetic only. It ignores retries, parallel calls, tool fees and reasoning tokens; real traces from your system (Chapter 14) are the source of truth.</p>`;
      };
      document.querySelectorAll(".cin input").forEach((i) => (i.oninput = calc)); calc();
    });
    return html;
  }

  // ---------------------------------------------------------------- field cards
  function cardHTML(c, n, B) {
    if (!c) return "";
    const li = (a) => (a || []).map((x) => `<li>${esc(x)}</li>`).join("");
    return `<div class="fc" style="--pc:var(--p${PI(n)})"><div class="fc-h"><span>Field card</span><b>${esc(c.oneline)}</b></div><div class="fc-g"><div><h4>Rules</h4><ul>${li(c.rules)}</ul></div><div><h4>Ask the team</h4><ul>${li(c.ask)}</ul></div><div class="rf"><h4>Red flags</h4><ul>${li(c.redflags)}</ul></div><div><h4>Do not</h4><ul>${li(c.dont)}</ul></div><div><h4>Remember</h4><ul>${li(c.remember)}</ul></div><div><h4>Related</h4><ul>${(c.related || []).map((r) => { const m = /ch-(\d+)/.exec(r.ch || ""); const nn = m ? +m[1] : 0; return `<li><a href="#${esc(r.ch)}">Chapter ${nn}</a>: ${esc(r.why)}</li>`; }).join("")}</ul></div></div></div>`;
  }
  function cards(B) {
    const C = B.cards || {}, ks = Object.keys(C).sort();
    return shell(`<h1>Field cards</h1><p class="lead">One page per chapter: the rules, the questions to ask, the red flags. Use them in design reviews and onboarding. Print this page for a set.</p>`, ks.length ? ks.map((k) => { const n = +k.slice(3), c = B.chapters.find((x) => x.id === k); return `<h3 class="fch3"><a href="#${k}">Chapter ${n}: ${esc(c ? c.title.replace(/^Chapter \d+: /, "") : "")}</a></h3>${cardHTML(C[k], n, B)}`; }).join("") : "<p>Not available.</p>");
  }
  return { failures, review, choose, assess, cost, cards, cardHTML };
})();
