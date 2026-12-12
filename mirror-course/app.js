/* Mirror: 30-day accelerated agentic mastery course. Hash-routed vanilla JS, no build step.
   Routes: #home #method #plan #day-N #techniques #tech-<id> #echo #coverage */
(function () {
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const HU = "https://claude.ai/artifact/DKvfs6o4RJvs2ViqYZRYg3", AG = "https://claude.ai/artifact/DeK3B2Z4h1BKJ7Nb7avd96";
  const main = document.getElementById("main"), rail = document.getElementById("rail");
  let C = null, N = {}, T = {};
  const BEATS = [
    ["cold_open", "Cold open", "var(--b1)", "Retrieve yesterday before you look at notes.", ["retrieval", "spaced-practice"]],
    ["prime", "Prime", "var(--b2)", "Predict first, then meet the puzzle or failure.", ["curiosity", "dopamine-and-reward-prediction-error"]],
    ["encode", "Encode", "var(--b3)", "Small chunks, one diagram, one worked example.", ["working-memory", "chunking", "dual-coding"]],
    ["forge", "Forge", "var(--b4)", "Hands-on build, guidance faded by week, no interruptions.", ["deliberate-practice", "desirable-difficulties", "attention"]],
    ["debrief", "Debrief", "var(--b5)", "After-action review, calibration, teach-back.", ["metacognition", "feedback", "emotional-tagging"]],
    ["echo", "Echo and shutdown", "var(--b6)", "Write the cards, schedule repeats, then sleep on it.", ["systems-consolidation", "sleep", "spaced-practice"]]];
  const STAGE = { shu: "Shu: copy", "shu-ha": "Shu to Ha: vary", ha: "Ha: break", "ha-ri": "Ha to Ri: transfer", ri: "Ri: leave" };
  const sc = (s) => `var(--st-${s})`;
  const route = () => (location.hash || "#home").slice(1) || "home";
  const nm = (id) => (N[id] || {}).label || id;
  const hu = (id) => `<a class="chip" target="_blank" rel="noopener" href="${HU}#n-${id}" title="${esc((N[id] || {}).summary || "")}">${esc(nm(id))}</a>`;
  const tn = (id) => (T[id] || {}).name || id;
  const load = (n) => `<span class="load" title="Load ${n} of 5">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</span>`;
  const NAV = [["home", "Overview"], ["method", "The method"], ["plan", "30-day plan"], ["techniques", "Technique library"], ["echo", "Echo planner and ledger"], ["coverage", "Learning-science coverage"]];

  function renderRail(r) {
    const cur = (k) => r === k || (k === "plan" && /^day-/.test(r)) || (k === "techniques" && /^tech-/.test(r));
    rail.innerHTML = `<div class="brand">Mirror<small>30-day accelerated agentic mastery</small></div><nav class="nav" aria-label="Sections">${NAV.map(([k, t]) => `<a href="#${k}" ${cur(k) ? 'aria-current="page"' : ""}>${t}</a>`).join("")}</nav>
    <p class="sub">Related apps (open in a new tab)</p><nav class="nav"><a target="_blank" rel="noopener" href="${AG}">Agentic systems mastery</a><a target="_blank" rel="noopener" href="${HU}">Mind and memory</a></nav><button id="sw">Switch theme</button>`;
    document.getElementById("sw").onclick = () => { const d = document.documentElement.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); document.documentElement.setAttribute("data-theme", d === "dark" ? "light" : "dark"); };
    rail.classList.remove("open");
  }
  document.getElementById("burger").onclick = () => rail.classList.toggle("open");

  // ------------------------------------------------------------ visuals
  function loadWave() {
    const W = 900, H = 190, bw = W / 30;
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Training load for each of the 30 days, colored by stage">`;
    C.days.forEach((d, i) => { const h = d.load * 24, x = i * bw; s += `<a href="#day-${d.day}"><rect x="${x + 3}" y="${150 - h}" width="${bw - 6}" height="${h}" rx="4" fill="${sc(d.stage)}" opacity="${d.boss ? 1 : 0.8}"><title>Day ${d.day}: ${esc(d.title)} · load ${d.load}</title></rect><text x="${x + bw / 2}" y="168" text-anchor="middle" style="font-size:10px">${d.day}</text>${d.boss ? `<text x="${x + bw / 2}" y="${142 - h}" text-anchor="middle" style="font-size:14px">★</text>` : ""}</a>`; });
    C.weeks.forEach((w) => { const x0 = (w.days[0] - 1) * bw; s += `<text x="${x0 + 4}" y="184" style="font-size:11px;font-weight:700;fill:${sc(w.stage)}">Week ${w.id}</text>`; });
    return s + `</svg>`;
  }
  function rhythm() {
    const avg = BEATS.map(([k]) => Math.round(C.days.reduce((a, d) => a + d.beats[k].minutes, 0) / C.days.length)), tot = avg.reduce((a, b) => a + b, 0);
    return `<div class="beats">${BEATS.map((b, i) => `<i style="background:${b[2]};width:${(avg[i] / tot) * 100}%" title="${b[1]} ${avg[i]} min">${avg[i]}</i>`).join("")}</div><p class="sub">Average minutes per beat across the course, about ${tot} minutes in total. Forge is the longest because skill comes from doing.</p>`;
  }

  // ------------------------------------------------------------ pages
  function home() {
    const eng = C.engaged.length, old = C.oldcov.length, techFields = [...new Set(C.techniques.map((t) => t.origin_field))].length;
    const ex = C.days.find((d) => d.day === 4) || C.days[3];
    return `<div class="hero"><div class="eb">Course design</div><h1>Mirror: learn each agentic idea by doing it to your own learning</h1><p class="lead">A 30-day program for working professionals. It keeps the content of the Agentic systems mastery course and changes how it is taught, using what the human learning knowledge graph says about memory, attention, emotion and practice, plus methods proven in aviation, medicine, the military, music, sport and language learning.</p><a class="btn primary" href="#method">See the method</a> <a class="btn" href="#day-1">Open Day 1</a> <a class="btn" href="#echo">Try the echo planner</a></div>
    <div class="stats"><div><b>30</b><span>days, 4 boss days</span></div><div><b>6</b><span>beats every day</span></div><div><b>${C.techniques.length}</b><span>techniques from ${techFields} fields</span></div><div><b>${eng}</b><span>of ${C.nodes.length} learning elements engaged by design (was ${old})</span></div></div>
    <section class="blk"><h2>Three sources, one design</h2><div class="grid"><div class="card"><h3>The learning knowledge graph</h3><p class="sub">Every day names the memory, attention, emotion and practice elements it deliberately engages, and why. Source: Mind and memory, 110 elements with evidence ratings.</p></div><div class="card"><h3>The bridge to agents</h3><p class="sub">The shared concept map pairs each agent idea with a human counterpart. Mirror turns the pair into a daily exercise on yourself, and says where the analogy stops.</p></div><div class="card"><h3>Other fields</h3><p class="sub">Flight simulators, surgical checklists, after-action reviews, pre-mortems, chess puzzles, slow music practice, sport periodization and language immersion, each adapted to agent engineering.</p></div></div></section>
    <section class="blk"><h2>The Mirror principle</h2><div class="mirror"><p><b class="t">Day ${ex.day}, ${esc(ex.title)}.</b> ${esc(ex.mirror.principle)}</p><p>${esc(ex.mirror.self_exercise)}</p><p class="sub"><b>Where the mirror stops:</b> ${esc(ex.mirror.stops)}</p></div><p class="sub">Every one of the 30 days has its own mirror exercise. It turns the concept into something you feel and do, which makes it easier to remember and easier to explain.</p></section>
    <section class="blk"><h2>One day, six beats</h2><div class="fig">${rhythm()}<div class="grid" style="margin-top:8px">${BEATS.map((b) => `<div class="card bcard" style="--bc:${b[2]}"><h3>${b[1]}</h3><p class="sub">${b[3]}</p></div>`).join("")}</div></div></section>
    <section class="blk"><h2>The 30-day arc</h2><div class="fig">${loadWave()}</div><p class="sub">Bar height is the day's load. Stars mark boss days: a live incident you have not seen before. Guidance fades across the arc: copy the form (Shu), vary it, break it (Ha), then leave it (Ri). Load rises and falls in weekly waves so recovery is built in.</p></section>
    <div class="note"><b>Honest status.</b> This is a design built on learning-science findings, not a proven result. It has not been trialled with learners, so there is no measured speedup. The Method page includes a way to test it, and the day plans are drafts to refine with real cohorts.</div>`;
  }
  function method() {
    const per = BEATS.map(([k, name, col, why, nodes]) => `<div class="card bcard" style="--bc:${col}"><div class="h"><h3>${name}</h3><span class="m">${Math.round(C.days.reduce((a, d) => a + d.beats[k].minutes, 0) / C.days.length)} min avg</span></div><p>${why}</p><p class="sub">Engages: ${nodes.filter((i) => N[i]).map(hu).join("")}</p><p class="sub">Techniques: ${[...new Set(C.days.map((d) => d.beats[k].technique))].map((t) => `<a class="chip" href="#tech-${t}">${esc(tn(t))}</a>`).join("")}</p></div>`).join("");
    const arc = C.weeks.map((w) => `<div class="card week" style="--wc:${sc(w.stage)}"><div class="eb">Days ${w.days[0]} to ${w.days[1]} · ${STAGE[w.stage]}</div><h3>${esc(w.name)}</h3><p class="sub">${esc(w.blurb)}</p></div>`).join("");
    return `<div class="hero"><div class="eb">The method</div><h1>How the course makes learning faster</h1><p class="lead">The aim is faster, deeper learning per hour, by removing known time-wasters (rereading, passive watching, cramming) and adding practices the evidence supports. Each element below is rated for evidence strength in the technique library.</p></div>
    <section class="blk"><h2>The daily session</h2><div class="grid">${per}</div></section>
    <section class="blk"><h2>The arc</h2><div class="grid">${arc}</div></section>
    <section class="blk"><h2>Rules of the room</h2><div class="grid"><div class="card"><h3>Forge time is protected</h3><p class="sub">Notifications off, one task, phone away. Task switching has a real cost, so the longest block is the most protected.</p></div><div class="card"><h3>Calibrate, do not just score</h3><p class="sub">You rate your confidence before each answer. Good calibration is a skill that also drives agent evals.</p></div><div class="card"><h3>Mastery, not points</h3><p class="sub">Boss days and progress charts show what you can do. Points and rewards can undermine motivation for people who already enjoy the work.</p></div><div class="card"><h3>Sleep is part of the lesson</h3><p class="sub">Each day ends with a shutdown and starts with a cold recall. Sleep supports consolidation, so the schedule protects it.</p></div></div></section>
    <section class="blk"><h2>How to test whether it works</h2><div class="card"><ol class="steps"><li>Run two cohorts on the same content: this design and the original course.</li><li>Measure before and after: a practical build task scored on a fixed rubric, plus a short concept test.</li><li>Measure retention again at 7 and 30 days after the course, without review.</li><li>Track hours spent, calibration error from the ledger, and time to first working agent.</li><li>Read the results as evidence for or against specific techniques, then change the design.</li></ol><p class="sub">Until this is done, treat claims of speed as hypotheses.</p></div></section>`;
  }
  function plan() {
    return `<div class="hero"><div class="eb">30-day plan</div><h1>Every day, at a glance</h1><p class="lead">Pick a day to see the mirror exercise, the six beats with minutes, the lab, the learning elements engaged, and the echo cards.</p></div>` + C.weeks.map((w) => `<section class="blk"><div class="eb" style="color:${sc(w.stage)}">Week ${w.id} · ${STAGE[w.stage]}</div><h2>${esc(w.name)}</h2><p class="sub">${esc(w.blurb)}</p><div class="days">${C.days.filter((d) => d.day >= w.days[0] && d.day <= w.days[1]).map((d) => `<a class="dcell" style="--wc:${sc(d.stage)}" href="#day-${d.day}"><b>DAY ${d.day} ${d.boss ? "★ BOSS" : ""}</b>${esc(d.title)}<br>${load(d.load)}</a>`).join("")}</div></section>`).join("");
  }
  function day(n) {
    const d = C.days.find((x) => x.day === n); if (!d) return `<div class="note">No such day. <a href="#plan">Back to the plan</a></div>`;
    const tot = BEATS.reduce((a, b) => a + d.beats[b[0]].minutes, 0);
    const bar = `<div class="beats">${BEATS.map((b) => `<i style="background:${b[2]};width:${(d.beats[b[0]].minutes / tot) * 100}%" title="${b[1]}">${d.beats[b[0]].minutes}</i>`).join("")}</div>`;
    const cards = BEATS.map((b) => { const x = d.beats[b[0]]; return `<div class="card bcard" style="--bc:${b[2]}"><div class="h"><h3>${b[1]}</h3><span class="m">${x.minutes} min</span></div><p>${esc(x.activity)}</p><p class="sub">Technique: <a class="chip" href="#tech-${x.technique}">${esc(tn(x.technique))}</a></p></div>`; }).join("");
    const prev = n > 1 ? `<a class="btn" href="#day-${n - 1}">Day ${n - 1}</a>` : "<span></span>", next = n < 30 ? `<a class="btn" href="#day-${n + 1}">Day ${n + 1}</a>` : "<span></span>";
    return `<div class="hero"><div class="eb" style="color:${sc(d.stage)}">Day ${d.day} · Week ${d.week} · ${STAGE[d.stage]} ${d.boss ? "· ★ boss day" : ""}</div><h1>${esc(d.title)}</h1><p class="lead">${esc(d.old.summary)}</p><p class="sub">Load ${load(d.load)} · about ${tot} minutes focused time · original objective: ${esc(d.old.objective)}</p><a class="btn" target="_blank" rel="noopener" href="${AG}#day-${d.day}-study">Original study guide</a></div>
    <div class="mirror"><p><b class="t">Mirror exercise.</b> ${esc(d.mirror.principle)}</p><p>${esc(d.mirror.self_exercise)}</p><p class="sub">Agent side: <a class="chip" target="_blank" rel="noopener" href="${AG}#el-${d.mirror.agent}">${esc(nm2(d.mirror.agent))}</a> Human side: ${hu(d.mirror.human)}</p><p class="sub"><b>Where the mirror stops:</b> ${esc(d.mirror.stops)}</p></div>
    ${d.boss ? `<div class="note"><b>Boss incident.</b> ${esc(d.incident)}</div>` : ""}
    <section class="blk"><h2>The session</h2><div class="fig">${bar}</div><div class="grid" style="margin-top:10px;grid-template-columns:repeat(auto-fill,minmax(330px,1fr))">${cards}</div></section>
    <section class="blk row2"><div class="card"><h2>Lab: ${esc(d.lab.title)}</h2><p><b>Deliverable.</b> ${esc(d.lab.deliverable)}</p><p class="sub">Guidance level: ${esc(d.lab.fading)}</p><ol class="steps">${d.lab.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol></div>
    <div class="card"><h2>Learning elements engaged</h2>${d.neuro.map((x) => `<p>${hu(x.node)} <span class="sub">${esc(x.why)}</span></p>`).join("")}</div></section>
    <section class="blk row2"><div class="card"><h3>Calibration, before the lab</h3><p>${esc(d.calibration)}</p><h3>Teach-back</h3><p>${esc(d.teachback)}</p></div><div class="card"><h3>Recovery</h3><p>${esc(d.recovery)}</p><h3>Techniques today</h3>${d.techniques.map((t) => `<a class="chip" href="#tech-${t}">${esc(tn(t))}</a>`).join("")}</div></section>
    <section class="blk"><h2>Echo cards</h2><p class="sub">Revisit on days ${[1, 3, 7, 14].map((k) => d.day + k).filter((x) => x <= 30).join(", ")}${d.day > 16 ? " (the course ends first, so schedule them after)" : ""}. The echo planner serves them on those days.</p><div class="grid">${d.echo_cards.map((c) => `<div class="cardq"><b>${esc(c.q)}</b><details><summary class="sub">Show answer</summary><div class="a" style="display:block">${esc(c.a)}</div></details></div>`).join("")}</div></section>
    <div class="pager">${prev}<a class="btn" href="#plan">All days</a>${next}</div>`;
  }
  const nm2 = (id) => (C.agentLabels && C.agentLabels[id]) || id;
  function techniques() {
    const fields = {}; C.techniques.forEach((t) => (fields[t.origin_field] = fields[t.origin_field] || []).push(t));
    return `<div class="hero"><div class="eb">Technique library</div><h1>${C.techniques.length} practices borrowed from other fields</h1><p class="lead">Each technique says what the original field really does, how it is adapted here, which learning elements it engages, how strong the evidence is, and its main caveat.</p></div><div class="grid">${C.techniques.map((t) => `<a class="card" style="text-decoration:none;color:inherit" href="#tech-${t.id}"><div class="eb">${esc(t.origin_field)}</div><h3>${esc(t.name)}</h3><p class="sub">${esc(t.in_course)}</p><span class="badge ev-${t.evidence}">${t.evidence}</span> <span class="m">${t.minutes || ""} min</span></a>`).join("")}</div>`;
  }
  function tech(id) {
    const t = C.techniques.find((x) => x.id === id); if (!t) return `<div class="note">No such technique. <a href="#techniques">Library</a></div>`;
    const ds = C.days.filter((d) => d.techniques.includes(id) || BEATS.some((b) => d.beats[b[0]].technique === id));
    return `<div class="hero"><div class="eb">${esc(t.origin_field)}</div><h1>${esc(t.name)}</h1><span class="badge ev-${t.evidence}">${t.evidence}</span></div>
    <div class="row2"><div class="card"><h3>What the original field does</h3><p>${esc(t.origin_practice)}</p></div><div class="card"><h3>How it is used in this course</h3><p>${esc(t.in_course)}</p><ol class="steps">${t.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol></div></div>
    <div class="note"><b>Caveat.</b> ${esc(t.caveat)}</div><section class="blk"><h3>Learning elements engaged</h3>${t.neuro.map(hu).join("")}</section>
    <section class="blk"><h3>Days that use it (${ds.length})</h3>${ds.map((d) => `<a class="chip" href="#day-${d.day}">Day ${d.day}</a>`).join("") || "<span class='sub'>none</span>"}</section><a class="btn" href="#techniques">All techniques</a>`;
  }

  // ------------------------------------------------------------ echo planner and ledger
  const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } } };
  let eday = 1;
  function echo() {
    eday = ls.get("mirror-day", 1);
    return `<div class="hero"><div class="eb">Echo planner</div><h1>Spaced review and confidence ledger</h1><p class="lead">Tell the planner which course day you are on. It serves the echo cards from 1, 3, 7 and 14 days ago. Rate your confidence before you reveal each answer. Your ratings stay in this browser only.</p></div>
    <div class="card"><label for="eday"><b>I am on day</b></label> <select id="eday">${[...Array(30)].map((_, i) => `<option value="${i + 1}" ${i + 1 === eday ? "selected" : ""}>${i + 1}</option>`).join("")}</select> <button class="btn" id="ereset">Clear my ledger</button></div>
    <section class="blk"><h2>Due today</h2><div id="edue" class="grid" style="grid-template-columns:repeat(auto-fill,minmax(340px,1fr))"></div></section>
    <section class="blk"><h2>Calibration</h2><div id="ecal" class="card"></div></section>
    <section class="blk"><h2>Schedule</h2><div class="fig"><table><thead><tr><th>Card from day</th><th>+1</th><th>+3</th><th>+7</th><th>+14</th></tr></thead><tbody>${[...Array(16)].map((_, i) => `<tr><td>${i + 1}</td>${[1, 3, 7, 14].map((k) => `<td>day ${i + 1 + k}</td>`).join("")}</tr>`).join("")}</tbody></table></div><p class="sub">Days 17 to 30 produce cards whose later repeats fall after the course. Keep going with them.</p></section>`;
  }
  function echoInit() {
    const sel = document.getElementById("eday"); if (!sel) return;
    const due = document.getElementById("edue"), cal = document.getElementById("ecal");
    const draw = () => {
      const items = []; [1, 3, 7, 14].forEach((k) => { const d = C.days.find((x) => x.day === eday - k); if (d) d.echo_cards.forEach((c, i) => items.push({ k, d, c, id: d.day + ":" + i })); });
      const led = ls.get("mirror-ledger", {});
      due.innerHTML = items.length ? items.map((it, j) => { const key = it.id + "@" + eday, r = led[key]; return `<div class="cardq" data-key="${key}"><span class="m">From day ${it.d.day} (+${it.k})</span><b>${esc(it.c.q)}</b>${r ? `<div class="a" style="display:block"><b>Answer.</b> ${esc(it.c.a)}<p class="sub">You rated ${r.conf}% confident and marked it ${r.res}.</p></div>` : `<label class="sub">Confidence before revealing: <output>50</output>%<input type="range" min="0" max="100" value="50" class="conf" style="width:100%"></label><button class="btn show">Reveal answer</button><div class="a">${esc(it.c.a)}<p class="res sub">How did you do? <button class="btn" data-r="got">Got it</button><button class="btn" data-r="partly">Partly</button><button class="btn" data-r="missed">Missed</button></p></div>`}</div>`; }).join("") : `<div class="note">Nothing due. Cards appear from day 2. Pick a later day to see the schedule in action.</div>`;
      due.querySelectorAll(".cardq").forEach((cq) => {
        const rg = cq.querySelector(".conf"); if (rg) rg.oninput = () => (cq.querySelector("output").textContent = rg.value);
        const sh = cq.querySelector(".show"); if (sh) sh.onclick = () => { cq.classList.add("show"); cq.querySelector(".a").style.display = "block"; sh.style.display = "none"; };
        cq.querySelectorAll("[data-r]").forEach((b) => (b.onclick = () => { const l = ls.get("mirror-ledger", {}); l[cq.dataset.key] = { conf: +cq.querySelector(".conf").value, res: b.dataset.r }; ls.set("mirror-ledger", l); draw(); }));
      });
      const es = Object.values(ls.get("mirror-ledger", {}));
      if (!es.length) { cal.innerHTML = `<p class="sub">Rate a few cards and your calibration shows here: how often you were right when you felt sure, versus when you felt unsure.</p>`; return; }
      const score = (r) => (r.res === "got" ? 1 : r.res === "partly" ? 0.5 : 0), B = [[0, 33, "Unsure (0 to 33)"], [34, 66, "Medium (34 to 66)"], [67, 100, "Sure (67 to 100)"]];
      cal.innerHTML = `<table><thead><tr><th>Confidence</th><th>Cards</th><th>Right</th><th>Gap</th></tr></thead><tbody>${B.map(([a, b, l]) => { const g = es.filter((r) => r.conf >= a && r.conf <= b); if (!g.length) return `<tr><td>${l}</td><td>0</td><td>-</td><td>-</td></tr>`; const right = Math.round((g.reduce((s, r) => s + score(r), 0) / g.length) * 100), mid = Math.round((a + b) / 2); return `<tr><td>${l}</td><td>${g.length}</td><td>${right}%</td><td>${right - mid > 10 ? "underconfident" : mid - right > 10 ? "overconfident" : "well calibrated"}</td></tr>`; }).join("")}</tbody></table><p class="sub">A gap of more than 10 points between confidence and accuracy is a signal. Agent evals have the same problem when a grader trusts its own judgments too much.</p>`;
    };
    sel.onchange = () => { eday = +sel.value; ls.set("mirror-day", eday); draw(); };
    document.getElementById("ereset").onclick = () => { ls.set("mirror-ledger", {}); draw(); };
    draw();
  }

  // ------------------------------------------------------------ coverage
  function coverage() {
    const eng = new Set(C.engaged), old = new Set(C.oldcov);
    const rows = C.themes.map((t) => { const ns = C.nodes.filter((n) => n.theme === t.id), a = ns.filter((n) => eng.has(n.id)).length, b = ns.filter((n) => old.has(n.id)).length; return `<div class="cov"><span>${esc(t.name)}</span><div class="bar"><i style="width:${(a / ns.length) * 100}%;background:var(--accent)"></i><i style="width:${(b / ns.length) * 100}%;background:var(--teal);height:5px;top:auto;opacity:.95"></i></div><b>${a} vs ${b} / ${ns.length}</b></div>`; }).join("");
    const added = C.nodes.filter((n) => eng.has(n.id) && !old.has(n.id) && !"IJ".includes(n.theme)), missed = C.nodes.filter((n) => !eng.has(n.id) && !"IJ".includes(n.theme));
    return `<div class="hero"><div class="eb">Coverage</div><h1>Which learning elements the design engages</h1><p class="lead">Each day names the elements of the human learning system it is designed to engage. Orange bars are this design, teal bars are the original course, counted with the same learning-science mapping. This measures design intent, not learning outcomes.</p></div>
    <div class="stats"><div><b>${eng.size}</b><span>elements engaged by design</span></div><div><b>${old.size}</b><span>by the original course</span></div><div><b>${added.length}</b><span>newly engaged</span></div></div>
    <div class="fig">${rows}</div>
    <section class="blk"><h2>Newly engaged</h2>${added.map((n) => hu(n.id)).join("") || "<p class='sub'>None</p>"}</section>
    <section class="blk"><h2>Still not engaged (excluding myths and agent analogs)</h2>${missed.map((n) => hu(n.id)).join("") || "<p class='sub'>None</p>"}<p class="sub">Some of these are structural brain facts that training content cannot change, so gaps are not always a flaw.</p></section>`;
  }

  // ------------------------------------------------------------ router
  function render() {
    const r = route(); let m, after = null, html;
    if (!C) { main.innerHTML = `<p class="sub">Loading...</p>`; return; }
    if (r === "home") html = home(); else if (r === "method") html = method(); else if (r === "plan") html = plan();
    else if ((m = /^day-(\d+)$/.exec(r))) html = day(+m[1]); else if (r === "techniques") html = techniques();
    else if ((m = /^tech-([\w-]+)$/.exec(r))) html = tech(m[1]); else if (r === "echo") { html = echo(); after = echoInit; } else if (r === "coverage") html = coverage(); else html = home();
    main.innerHTML = html; renderRail(r); if (after) after(); window.scrollTo(0, 0);
  }
  fetch("data/course.json").then((x) => x.json()).then((c) => { C = c; C.nodes.forEach((n) => (N[n.id] = n)); C.techniques.forEach((t) => (T[t.id] = t)); render(); }).catch(() => (main.innerHTML = `<div class="note">Course data could not be loaded. Serve the folder over HTTP.</div>`));
  window.addEventListener("hashchange", render);
})();
