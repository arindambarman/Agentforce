(function () {
  const C = window.COURSE, D = window.DIAGRAMS;
  const main = document.getElementById("main"), rail = document.getElementById("rail");
  const KEY = "agentic-course-done-v1", THEME = "agentic-course-theme";
  let done = new Set();
  try { done = new Set(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify([...done])); } catch (e) {} };
  try { const t = localStorage.getItem(THEME); if (t) document.documentElement.setAttribute("data-theme", t); } catch (e) {}

  const weekOf = (n) => C.weeks.find((w) => n >= w.range[0] && n <= w.range[1]);
  const wc = (w) => `var(--w${w.id})`;
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const total = C.days.length;

  const dayOf = (r) => { const sm = /^sol-(\d+)$/.exec(r);
    const em = /^el-([tc]\d+)$/.exec(r);
    const m = /^day-(\d+)/.exec(r); return m ? +m[1] : 0; };
  function routeName() { return (location.hash || "#home").slice(1) || "home"; }

  function renderRail(route) {
    const pct = Math.round((done.size / total) * 100);
    const links = [["home", "Overview"], ["roadmap", "30-day roadmap"], ["diagrams", "Diagrams"], ["mindmap", "Mind map"], ["usecases", "Use case playbooks"], ["graph", "Knowledge graph"], ["topics", "Topic graph"], ["solutions", "Solution maps"], ["elements", "Element pages"], ["glossary", "Glossary"], ["capstone", "Capstone"], ["assess", "Assessment"], ["reading", "Reading list"]];
    const chips = C.days.map((d, i) => {
      const n = i + 1, w = weekOf(n);
      return `<a class="chip ${done.has(n) ? "done" : ""}" style="--wc:${wc(w)}" href="#day-${n}" title="Day ${n}: ${esc(d.t)}" ${dayOf(route) === n ? 'aria-current="page"' : ""}>${n}</a>`;
    }).join("");
    rail.className = "rail" + (rail.classList.contains("open") ? " open" : "");
    rail.innerHTML = `
      <a class="brand" href="#home"><b>Agentic systems mastery</b><span>30 days for practitioners</span></a>
      <button class="menu-btn" id="menu" aria-expanded="${rail.classList.contains("open")}">Menu and days</button>
      <div class="collapsible">
        <nav class="nav" aria-label="Sections">${links.map((l) => `<a href="#${l[0]}" ${route === l[0] || (l[0] === "elements" && /^el-/.test(route)) || (l[0] === "solutions" && /^sol-/.test(route)) ? 'aria-current="page"' : ""}>${l[1]}</a>`).join("")}</nav>
        <div><h4>Days</h4><div class="chips">${chips}</div></div>
        <div class="prog"><span>${done.size} of ${total} days complete (${pct}%)</span><div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div></div>
        <button class="theme" id="theme">Switch theme</button>
      </div>`;
    rail.querySelector("#menu").onclick = () => { rail.classList.toggle("open"); renderRail(routeName()); };
    rail.querySelector("#theme").onclick = () => {
      const dark = document.documentElement.getAttribute("data-theme") === "dark" || (!document.documentElement.getAttribute("data-theme") && matchMedia("(prefers-color-scheme: dark)").matches);
      const next = dark ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem(THEME, next); } catch (e) {}
    };
  }

  const fig = (d) => `<figure class="diagram" style="margin:0"><h3>${d.title}</h3><div class="scroll">${d.svg}</div><figcaption>${d.cap}</figcaption></figure>`;

  function rhythmBar() {
    const seg = [["Concept", 30, "var(--w1)"], ["Lab", 70, "var(--w2)"], ["Review", 15, "var(--w3)"], ["Reflect", 5, "var(--w5)"]];
    return `<div class="rhythm" role="img" aria-label="Daily rhythm: 30 minutes concept, 70 lab, 15 review, 5 reflect">${seg.map((s) => `<div style="flex:${s[1]};background:${s[2]}">${s[1]}m</div>`).join("")}</div>
    <p class="sub">Concept, lab, review, reflect. 120 minutes a day. Labs are the core; skip reading before skipping a lab.</p>`;
  }

  function home() {
    const next = C.days.findIndex((_, i) => !done.has(i + 1)) + 1 || 1;
    return `
    <div class="hero">
      <div class="eyebrow">Advanced course · 30 days · 2 hours a day</div>
      <h1>Go from building agents to engineering them.</h1>
      <p class="lead">For practitioners who already ship LLM features. Thirty daily labs take you from the raw agent loop to multi-agent systems, evaluation, security and six domain use cases, ending with a defended capstone.</p>
      <div class="cta"><a class="btn primary" href="#day-${next}">${done.size ? "Continue with day " + next : "Start day 1"}</a><a class="btn" href="#roadmap">See the roadmap</a><a class="btn" href="#day-1-study">Read the day 1 study guide</a></div>
    </div>
    <div class="stats">
      <div class="stat"><b>30</b><span>daily labs with deliverables</span></div>
      <div class="stat"><b>5</b><span>phases, one build each</span></div>
      <div class="stat"><b>8</b><span>use case playbooks</span></div>
      <div class="stat"><b>30</b><span>study guides with diagrams, code and quizzes</span></div>
    </div>
    <section class="blk"><h2>Your learning arc</h2><p class="sub">Each phase ends with something you ship. Skills compound: the week 3 harness hardens the week 2 system, which extends the week 1 loop.</p>
      <div class="grid">${C.weeks.map((w) => {
        const dd = []; for (let n = w.range[0]; n <= w.range[1]; n++) dd.push(n);
        return `<div class="card wk" style="--wc:${wc(w)}"><span class="tag">${w.id === 5 ? "Finale" : "Week " + w.id} · days ${w.range[0]} to ${w.range[1]}</span><h3>${w.name}</h3><p>${w.goal}</p><p><b>Ship:</b> ${w.build}</p><div class="days">${dd.map((n) => `<a href="#day-${n}" class="${done.has(n) ? "done" : ""}">${n}</a>`).join("")}</div></div>`;
      }).join("")}</div></section>
    <section class="blk"><h2>How each day works</h2>${rhythmBar()}</section>
    <section class="blk"><h2>What you will be able to do</h2>
      <div class="grid">
        <div class="card"><h3>Design</h3><p>Choose the simplest architecture for a task, justify it with measurements and write tool interfaces models use correctly.</p></div>
        <div class="card"><h3>Evaluate</h3><p>Build datasets and graders, measure reliability with repeated trials and block regressions in CI.</p></div>
        <div class="card"><h3>Operate</h3><p>Trace, budget, cache, resume and roll back agents running on real traffic.</p></div>
        <div class="card"><h3>Secure</h3><p>Threat-model agents, remove dangerous capability by design and place human approvals where they matter.</p></div>
        <div class="card"><h3>Apply</h3><p>Deliver coding, service, analytics, research, computer-use and ambient agents with domain-specific metrics.</p></div>
        <div class="card"><h3>Lead</h3><p>Write the decision memo, run the review and plan a staged rollout with kill criteria.</p></div>
      </div></section>
    <section class="blk"><h2>Course principles</h2>
      <div class="grid">
        <div class="card"><h3>Simplest thing first</h3><p>Every pattern is introduced with the cost of using it. You earn autonomy with evidence.</p></div>
        <div class="card"><h3>Build before abstraction</h3><p>Week 1 uses no framework. You will pick and judge frameworks with full knowledge of what they hide.</p></div>
        <div class="card"><h3>Evals from day 6</h3><p>Measurement is not a late-stage topic. Every build ships with a question set and a report.</p></div>
        <div class="card"><h3>Read transcripts</h3><p>Failure review is a daily ritual. Metrics tell you that, transcripts tell you why.</p></div>
      </div></section>`;
  }

  function roadmap() {
    return `<div class="hero"><div class="eyebrow">Roadmap</div><h1>30 days, five builds</h1><p class="lead">Click any day. Colored bars mark phases; filled badges mark completed days.</p></div>` +
      C.weeks.map((w) => {
        let rows = "";
        for (let n = w.range[0]; n <= w.range[1]; n++) {
          const d = C.days[n - 1];
          rows += `<a class="dayrow" style="--wc:${wc(w)}" href="#day-${n}"><span class="n">${String(n).padStart(2, "0")}</span><span><span class="tt">${d.t}</span><span class="ss">${d.s}</span></span><span class="pill ${done.has(n) ? "done" : ""}">${done.has(n) ? "done" : d.uc}</span></a>`;
        }
        return `<section class="road-week blk" style="--wc:${wc(w)}"><h3 style="color:${wc(w)}">${w.id === 5 ? "Capstone" : "Week " + w.id}: ${w.name} <small>${w.goal}</small></h3>${rows}</section>`;
      }).join("");
  }

  const tabs = (n, cur) => `<nav class="tabs" aria-label="Day sections">${[["", "Overview"], ["-study", "Study guide"], ["-practice", "Quiz and flashcards"]].map((t) => `<a href="#day-${n}${t[0]}" ${cur === t[0] ? 'aria-current="page"' : ""}>${t[1]}</a>`).join("")}</nav>`;
  const cache = {};
  const loadDay = (n) => cache[n] || (cache[n] = fetch("study/day-" + String(n).padStart(2, "0") + ".json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }));
  const QK = "agentic-course-quiz-v1";
  const getQ = () => { try { return JSON.parse(localStorage.getItem(QK) || "{}"); } catch (e) { return {}; } };
  const head = (n) => { const d = C.days[n - 1], w = weekOf(n); return `<div class="dayhead" style="--wc:${wc(w)}"><span class="big">${w.id === 5 ? "Capstone" : "Week " + w.id} · Day ${n} of ${total} · ${esc(d.uc)}</span><h1>${d.t}</h1><p class="lead sub">${d.s}</p></div>`; };

  function study(n, part) {
    const d = C.days[n - 1];
    if (!d) return day(n);
    const w = weekOf(n);
    const out = `<article style="--wc:${wc(w)}">${head(n)}${tabs(n, part === "study" ? "-study" : "-practice")}<div class="solstrip" id="solstrip"></div><div id="studybody"><p class="sub">Loading...</p></div></article>`;
    setTimeout(() => {
      const body = document.getElementById("studybody"); if (!body) return;
      loadDay(n).then((data) => {
        if (routeName() !== "day-" + n + "-" + part) return;
        if (part === "study") {
          body.innerHTML = renderStudy(data) + studyNav(n);
          if (window.humanDay) { const hd = document.createElement("div"); body.insertBefore(hd, body.querySelector(".pager")); window.humanDay(n, hd); }
          if (window.__pendingSec != null) { const t = document.getElementById("sec-" + window.__pendingSec); window.__pendingSec = null; if (t) { t.scrollIntoView(); t.classList.add("flash"); setTimeout(() => t.classList.remove("flash"), 2200); } }
          body.querySelectorAll(".tocb").forEach((b) => b.onclick = () => document.getElementById("sec-" + b.dataset.sec).scrollIntoView({ behavior: "smooth" }));
          body.querySelectorAll(".copy").forEach((b) => b.onclick = () => { try { navigator.clipboard.writeText(data.code[+b.dataset.code].code).then(() => { b.textContent = "Copied"; }, () => { b.textContent = "Select text"; }); } catch (e) { b.textContent = "Select text"; } });
        } else {
          const q = getQ();
          body.innerHTML = renderPractice(data, n, q[n] != null ? q[n] : null) + studyNav(n);
          let answered = 0, right = 0;
          body.querySelectorAll(".opt").forEach((b) => b.onclick = () => {
            const qi = +b.dataset.q, oi = +b.dataset.o, qd = data.quiz[qi], card = b.closest(".qz");
            if (card.dataset.done) return; card.dataset.done = 1; answered++;
            const ok = oi === qd.answer; if (ok) right++;
            card.querySelectorAll(".opt").forEach((x, j) => { x.disabled = true; if (j === qd.answer) x.classList.add("right"); else if (x === b) x.classList.add("wrong"); });
            const why = card.querySelector(".why"); why.hidden = false; why.textContent = (ok ? "Correct. " : "Not quite. ") + qd.why;
            if (answered === data.quiz.length) {
              document.getElementById("score").textContent = "Score: " + right + " of " + data.quiz.length;
              const all = getQ(); all[n] = right; try { localStorage.setItem(QK, JSON.stringify(all)); } catch (e) {}
            }
          });
          body.querySelectorAll(".fc").forEach((b) => b.onclick = () => b.classList.toggle("flipped"));
        }
      }).catch(() => { body.innerHTML = `<div class="callout warn"><b>Study content is not available yet for day ${n}.</b> If you opened this file directly from disk, serve the folder over HTTP so the page can load its study files.</div>`; });
    }, 0);
    return out;
  }
  const studyNav = (n) => `<div class="pager" style="margin-top:28px">${n > 1 ? `<a class="btn" href="#day-${n - 1}-study">Day ${n - 1} study guide</a>` : "<span></span>"}<a class="btn" href="#day-${n}">Back to day ${n} overview</a>${n < total ? `<a class="btn" href="#day-${n + 1}-study">Day ${n + 1} study guide</a>` : "<span></span>"}</div>`;

  function glossary() {
    setTimeout(() => {
      const el = document.getElementById("glbody"); if (!el) return;
      Promise.all(C.days.map((_, i) => loadDay(i + 1).then((d) => ({ n: i + 1, d })).catch(() => null))).then((all) => {
        const ok = all.filter(Boolean); if (routeName() !== "glossary") return;
        el.innerHTML = ok.length ? renderGlossary(ok) : "<p class='sub'>No glossary entries yet.</p>";
      });
    }, 0);
    return `<div class="hero"><div class="eyebrow">Reference</div><h1>Glossary</h1><p class="lead">Every term defined across the study guides, alphabetical, with the day that teaches it.</p></div><div id="glbody"><p class="sub">Loading...</p></div>`;
  }

  function day(n) {
    const d = C.days[n - 1];
    if (!d) return `<div class="hero"><h1>Day not found</h1><a class="btn" href="#roadmap">Back to roadmap</a></div>`;
    const w = weekOf(n), prev = n > 1 ? n - 1 : null, nxt = n < total ? n + 1 : null;
    const isDone = done.has(n);
    return `<article style="--wc:${wc(w)}">
      ${head(n)}${tabs(n, "")}<div class="solstrip" id="solstrip"></div>
      <section class="blk"><div class="cols">
        <div class="card"><h3>Objectives</h3><ul>${d.obj.map((o) => `<li>${o}</li>`).join("")}</ul></div>
        <div class="card"><h3>Core concepts</h3><ul>${d.con.map((o) => `<li>${o}</li>`).join("")}</ul></div>
      </div></section>
      <section class="blk"><div class="card lab"><span class="eyebrow">Hands-on lab · about 70 minutes</span><h3>Lab</h3><p style="color:var(--ink)">${d.lab}</p><div class="deliv">Deliverable: ${d.out}</div></div></section>
      <section class="blk"><details class="check"><summary>Knowledge check: ${d.q}</summary><p class="ans">${d.a}</p></details>
        <div class="callout"><b>Stretch.</b> ${d.st}</div></section>
      <section class="blk"><h3>Today's rhythm</h3>${rhythmBar()}</section>
      <div class="pager">
        ${prev ? `<a class="btn" href="#day-${prev}">Day ${prev}: ${C.days[prev - 1].t}</a>` : "<span></span>"}
        <button class="btn primary" id="mark">${isDone ? "Mark as not done" : "Mark day complete"}</button>
        ${nxt ? `<a class="btn" href="#day-${nxt}">Day ${nxt}: ${C.days[nxt - 1].t}</a>` : `<a class="btn" href="#assess">Go to assessment</a>`}
      </div></article>`;
  }

  function diagrams() {
    return `<div class="hero"><div class="eyebrow">Visual reference</div><h1>Architecture diagrams</h1><p class="lead">Six diagrams you will use in design reviews. Each is introduced in the day that teaches it.</p></div>
    <div style="display:grid;gap:18px">${[D.spectrum, D.loop, D.patterns, D.topologies, D.stack, D.evals].map(fig).join("")}</div>`;
  }

  function mindmap() {
    return `<div class="hero"><div class="eyebrow">Concept map</div><h1>The whole field on one page</h1><p class="lead">Seven branches colored by the phase that teaches them. Scroll sideways on small screens.</p></div>
    <figure class="diagram" style="margin:0"><div class="scroll"><div class="mm">${window.buildMindMap(C.mindmap)}</div></div>
    <figcaption>Teal: week 1. Indigo: week 2. Amber: week 3 (evaluation, production, safety). Pink: week 4 use cases.</figcaption></figure>`;
  }

  function usecases() {
    return `<div class="hero"><div class="eyebrow">Playbooks</div><h1>Eight use cases, one template</h1><p class="lead">Each playbook states the pattern, tools, dominant risk and the metric that decides success. Use it as a design-review checklist.</p></div>
    <div class="ucgrid">${C.useCases.map((u, i) => `<div class="card"><h3>${u.name}</h3><a class="btn solbtn" href="#sol-${i + 1}">Open solution map</a><dl class="kv"><dt>Pattern</dt><dd>${u.pattern}</dd><dt>Risk</dt><dd>${u.risk}</dd><dt>Metric</dt><dd>${u.metric}</dd><dt>Tools</dt><dd class="tools">${u.tools.map((t) => `<span>${t}</span>`).join("")}</dd></dl><a href="#day-${u.day}">Taught on day ${u.day}</a></div>`).join("")}</div>`;
  }

  function capstone() {
    return `<div class="hero"><div class="eyebrow">Days 29 and 30</div><h1>Capstone</h1><p class="lead">Choose a track, or bring a real workflow from your organization. You build to a written spec and defend it to a panel.</p></div>
    <div class="grid">${C.capstones.map((c, i) => `<div class="card"><span class="eyebrow">Track ${i + 1}</span><h3>${c.n}</h3><p>${c.d}</p></div>`).join("")}</div>
    <section class="blk"><h2>Production readiness checklist</h2><div class="grid">
      <div class="card"><h3>Evidence</h3><ul><li>Eval set of at least 50 cases</li><li>pass^5 meets threshold</li><li>Regression gate in CI</li></ul></div>
      <div class="card"><h3>Safety</h3><ul><li>Threat model and red-team log</li><li>Least-privilege credentials</li><li>Tiered approvals and kill switch</li></ul></div>
      <div class="card"><h3>Operations</h3><ul><li>Traces and cost dashboard</li><li>Resume after crash proven</li><li>Runbook and rollback tested</li></ul></div>
    </div></section>`;
  }

  function assess() {
    return `<div class="hero"><div class="eyebrow">Certification</div><h1>How mastery is assessed</h1><p class="lead">The panel scores your capstone on six criteria. A total of 80 or more earns the mastery credential; every score is accompanied by written feedback.</p></div>
    <div class="rub">${C.rubric.map((r) => `<div class="rubrow"><b>${r.k}</b><p>${r.d}</p><span class="w">${r.w}</span></div>`).join("")}</div>
    <p class="sub">Weights total ${C.rubric.reduce((a, r) => a + r.w, 0)}.</p>
    <section class="blk"><h2>Weekly checkpoints</h2><div class="grid">
      <div class="card"><h3>Day 7</h3><p>Research agent runs against 25 questions with a baseline report.</p></div>
      <div class="card"><h3>Day 14</h3><p>Multi-agent reviewer with measured precision and recall.</p></div>
      <div class="card"><h3>Day 22</h3><p>Hardened agent passing a CI eval gate and a red-team pass.</p></div>
      <div class="card"><h3>Day 28</h3><p>One domain agent with domain metrics, ready to be your capstone base.</p></div>
    </div></section>`;
  }

  function reading() {
    return `<div class="hero"><div class="eyebrow">Reference</div><h1>Reading list</h1><p class="lead">Primary sources worth reading in full. Search the titles to find current versions.</p></div>
    <div class="card"><ul>${C.reading.map((r) => `<li>${r}</li>`).join("")}</ul></div>`;
  }

  function render() {
    const r = routeName();
    let html;
    const sm = /^sol-(\d+)$/.exec(r);
    const em = /^el-([tc]\d+)$/.exec(r);
    const m = /^day-(\d+)(?:-(study|practice))?$/.exec(r);
    if (sm) html = renderSolutions(+sm[1]);
    else if (em) html = renderElements();
    else if (m) html = m[2] ? study(+m[1], m[2]) : day(+m[1]);
    else html = ({ home, roadmap, diagrams, mindmap, usecases, capstone, assess, reading, glossary, graph: () => renderGraphPage("course"), topics: () => renderGraphPage("topics"), elements: () => renderElements(), solutions: () => renderSolutions() }[r] || home)();
    main.innerHTML = html;
    renderRail(r);
    const mark = document.getElementById("mark");
    if (mark) mark.onclick = () => {
      const n = dayOf(r);
      done.has(n) ? done.delete(n) : done.add(n);
      save(); render();
    };
    if (m) fillSolStrip(+m[1]);
    if (sm) initSolutions(+sm[1]); if (r === "solutions") initSolutions(0);
    if (em) initElements(em[1]); if (r === "elements") initElements(null);
    if (r === "graph") initGraph("course"); if (r === "topics") initGraph("topics");
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", render);
  render();
})();
