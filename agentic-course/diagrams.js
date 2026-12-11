/* Inline SVG diagrams, themed through CSS classes in style.css. */
(function () {
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const DEFS = `<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="arrowhead"/></marker></defs>`;
  const T = (x, y, s, cls = "", anchor = "middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}">${esc(s)}</text>`;
  const R = (x, y, w, h, cls = "bx", rx = 10) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" class="${cls}"/>`;
  const L = (x1, y1, x2, y2, arrow = true, dash = false) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="ln" ${arrow ? 'marker-end="url(#ah)"' : ""} ${dash ? 'stroke-dasharray="5 4"' : ""}/>`;
  const box = (x, y, w, h, label, cls = "bx", sub) => R(x, y, w, h, cls) + T(x + w / 2, y + h / 2 + (sub ? -3 : 4), label, "b") + (sub ? T(x + w / 2, y + h / 2 + 12, sub, "m") : "");
  const wrap = (vb, body, label) => `<svg viewBox="${vb}" role="img" aria-label="${esc(label)}">${DEFS}${body}</svg>`;

  const D = {};

  D.spectrum = {
    title: "The autonomy spectrum",
    cap: "Move right only when the task path cannot be known in advance. Each step adds cost, latency and variance.",
    svg: (() => {
      const names = [["Single call", "one prompt"], ["Chain", "fixed steps"], ["Router", "pick a branch"], ["Agent loop", "model picks steps"], ["Multi-agent", "agents delegate"]];
      const cls = ["w1", "w1", "w2", "w3", "w4"];
      let s = "";
      names.forEach((n, i) => {
        const x = 20 + i * 172;
        s += box(x, 60, 150, 62, n[0], cls[i], n[1]);
        if (i < 4) s += L(x + 150, 91, x + 172, 91);
      });
      s += L(20, 170, 860, 170) + T(20, 196, "Code owns control flow", "m", "start") + T(860, 196, "Model owns control flow", "m", "end");
      s += T(440, 30, "Predictability and low cost", "m") + T(440, 232, "Flexibility and open-ended tasks", "m");
      return wrap("0 0 880 250", s, "Autonomy spectrum from single call to multi-agent");
    })()
  };

  D.loop = {
    title: "The agent loop",
    cap: "Everything an agent does is this cycle. Harness code owns the limits; the model owns the choices.",
    svg: (() => {
      let s = "";
      s += box(40, 30, 190, 56, "Goal and context", "bx2", "system prompt, task, memory");
      s += box(330, 30, 190, 56, "Model decides", "ac", "reason, pick tool or finish");
      s += box(620, 30, 190, 56, "Tool call", "w2", "validated by harness");
      s += box(620, 190, 190, 56, "Observation", "w2", "result appended to context");
      s += box(330, 190, 190, 56, "Stop check", "w3", "done? budget? error?");
      s += box(40, 190, 190, 56, "Final answer", "w5", "or escalate to a human");
      s += L(230, 58, 330, 58) + L(520, 58, 620, 58) + L(715, 86, 715, 190) + L(620, 218, 520, 218) + L(330, 218, 230, 218, true, false);
      s += `<path d="M425 190 C425 150 425 130 425 90" class="ln" marker-end="url(#ah)" stroke-dasharray="5 4"/>`;
      s += T(438, 145, "continue", "m", "start") + T(280, 240, "stop", "m");
      s += T(425, 275, "Guards: max turns, token and spend ceilings, wall-clock timeout, permission checks", "m");
      return wrap("0 0 850 290", s, "Agent loop cycle");
    })()
  };

  const mini = (title, body, cls) => `<g>${T(0, -14, title, "b", "start")}${body}</g>`;
  D.patterns = {
    title: "Five workflow patterns",
    cap: "Anthropic's catalog of composable building blocks. Start here before reaching for a free-running agent.",
    svg: (() => {
      const g = (x, y, inner) => `<g transform="translate(${x},${y})">${inner}</g>`;
      let s = "";
      // chain
      s += g(20, 40, T(0, -14, "1  Prompt chaining", "b", "start") + box(0, 0, 70, 38, "Step 1", "w1") + L(70, 19, 100, 19) + box(100, 0, 60, 38, "Gate", "w3") + L(160, 19, 190, 19) + box(190, 0, 70, 38, "Step 2", "w1") + L(260, 19, 290, 19) + box(290, 0, 60, 38, "Out", "w5"));
      // routing
      s += g(400, 40, T(0, -14, "2  Routing", "b", "start") + box(0, 25, 80, 38, "Classify", "ac") + L(80, 35, 130, 8) + L(80, 44, 130, 44) + L(80, 53, 130, 80) + box(130, -10, 110, 36, "Specialist A", "w2") + box(130, 26, 110, 36, "Specialist B", "w2") + box(130, 62, 110, 36, "Specialist C", "w2"));
      // parallel
      s += g(20, 190, T(0, -14, "3  Parallelization", "b", "start") + box(0, 25, 70, 38, "Split", "ac") + L(70, 35, 120, 8) + L(70, 44, 120, 44) + L(70, 53, 120, 80) + box(120, -10, 80, 36, "Worker", "w1") + box(120, 26, 80, 36, "Worker", "w1") + box(120, 62, 80, 36, "Worker", "w1") + L(200, 8, 250, 35) + L(200, 44, 250, 44) + L(200, 80, 250, 53) + box(250, 25, 80, 38, "Merge", "w5"));
      // orchestrator
      s += g(400, 190, T(0, -14, "4  Orchestrator-workers", "b", "start") + box(0, 25, 100, 38, "Orchestrator", "w4") + L(100, 35, 150, 8) + L(100, 44, 150, 44) + L(100, 53, 150, 80) + box(150, -10, 90, 36, "Worker 1", "w2") + box(150, 26, 90, 36, "Worker 2", "w2") + box(150, 62, 90, 36, "Worker n", "w2") + `<path d="M150 -4 C110 -20 50 -10 50 25" class="ln" stroke-dasharray="5 4" marker-end="url(#ah)"/>` + T(120, -22, "plans at run time", "m", "start"));
      // evaluator
      s += g(220, 340, T(0, -14, "5  Evaluator-optimizer", "b", "start") + box(0, 0, 110, 38, "Generator", "w1") + L(110, 19, 190, 19) + box(190, 0, 110, 38, "Evaluator", "w3") + L(300, 19, 360, 19) + box(360, 0, 70, 38, "Accept", "w5") + `<path d="M245 38 C245 75 55 75 55 38" class="ln" stroke-dasharray="5 4" marker-end="url(#ah)"/>` + T(150, 88, "feedback until criteria met", "m"));
      return wrap("0 0 800 450", s, "Five workflow patterns");
    })()
  };

  D.stack = {
    title: "The production agent stack",
    cap: "A model call is the smallest layer. Most of the engineering effort sits above it.",
    svg: (() => {
      const layers = [["Governance and audit", "policies, approvals, retention", "w4"], ["Safety and permissions", "sandbox, least privilege, injection defenses", "w4"], ["Evaluation and observability", "datasets, graders, traces, alerts", "w3"], ["Orchestration and durability", "workflows, retries, checkpoints, subagents", "w2"], ["Context and memory", "prompts, compaction, retrieval, notes", "w1"], ["Tools and integrations", "APIs, MCP servers, databases, browsers", "w1"], ["Foundation models", "routing, caching, fallbacks", "w5"]];
      let s = "";
      layers.forEach((l, i) => {
        const y = 10 + i * 56;
        s += R(30, y, 560, 48, l[2]) + T(50, y + 22, l[0], "b", "start") + T(50, y + 38, l[1], "m", "start");
      });
      s += T(640, 40, "Policy", "m", "start") + T(640, 150, "Quality", "m", "start") + T(640, 262, "Capability", "m", "start") + T(640, 372, "Core", "m", "start");
      return wrap("0 0 720 410", s, "Seven-layer production stack for agents");
    })()
  };

  D.evals = {
    title: "The eval pyramid",
    cap: "Many cheap checks at the base, few expensive judgments at the top. Gate releases on the middle.",
    svg: (() => {
      const rows = [["Human review and red team", "w4", 200], ["Production monitoring and sampling", "w3", 300], ["Trajectory and reliability, pass^k", "w2", 400], ["End-to-end outcome evals", "w1", 500], ["Component evals: retrieval, tools, routers", "w1", 600], ["Unit tests on tools and parsers", "w5", 700]];
      let s = "";
      rows.forEach((r, i) => {
        const w = r[2] - 40, x = (800 - w) / 2, y = 10 + i * 50;
        s += R(x, y, w, 42, r[1]) + T(400, y + 26, r[0], "b");
      });
      s += T(790, 30, "few, slow, costly", "m", "end") + T(790, 70, "↑", "m", "end") + T(790, 270, "many, fast, cheap", "m", "end");
      return wrap("0 0 800 320", s, "Evaluation pyramid");
    })()
  };

  D.topologies = {
    title: "Multi-agent topologies",
    cap: "Coordination costs tokens. Pick the lightest topology that gives you isolation or parallelism.",
    svg: (() => {
      const g = (x, y, inner) => `<g transform="translate(${x},${y})">${inner}</g>`;
      const a = (x, y, l, c = "w2") => `<circle cx="${x}" cy="${y}" r="20" class="${c}"/>` + T(x, y + 4, l, "m");
      let s = "";
      s += g(10, 30, T(100, -6, "Supervisor", "b") + a(100, 30, "S", "w4") + [[30, 110], [100, 110], [170, 110]].map((p) => L(100, 50, p[0], p[1] - 20) + a(p[0], p[1], "W")).join(""));
      s += g(230, 30, T(100, -6, "Hierarchy", "b") + a(100, 24, "L", "w4") + [[50, 78], [150, 78]].map((p) => L(100, 44, p[0], p[1] - 20) + a(p[0], p[1], "M", "w3")).join("") + [[20, 140], [80, 140], [120, 140], [180, 140]].map((p, i) => L(i < 2 ? 50 : 150, 98, p[0], p[1] - 20) + a(p[0], p[1], "W")).join(""));
      s += g(450, 30, T(100, -6, "Swarm and handoff", "b") + [[100, 20], [30, 80], [170, 80], [60, 140], [140, 140]].map((p, i) => a(p[0], p[1], "A" + (i + 1))).join("") + L(100, 40, 38, 62, false) + L(100, 40, 162, 62, false) + L(30, 100, 54, 122, false) + L(170, 100, 146, 122, false) + L(80, 140, 120, 140, false) + L(48, 80, 152, 80, false, true));
      s += g(670, 30, T(100, -6, "Blackboard", "b") + R(40, 52, 120, 52, "ac") + T(100, 82, "Shared state", "b") + [[30, 10], [170, 10], [30, 150], [170, 150]].map((p) => L(p[0], p[1] + (p[1] < 50 ? 20 : -20), p[0] < 100 ? 70 : 130, p[1] < 50 ? 52 : 104, true, true) + a(p[0], p[1], "A")).join(""));
      s += T(450, 230, "Cost multiplier vs one agent:  supervisor 3x to 6x  ·  hierarchy 5x to 15x  ·  swarm varies  ·  blackboard 2x to 5x", "m");
      s += T(450, 252, "Ranges are rules of thumb from published reports and practitioner measurements; measure your own.", "m");
      return wrap("0 0 880 270", s, "Four multi-agent topologies");
    })()
  };

  D.rhythm = { title: "Daily rhythm", cap: "", svg: "" };

  window.DIAGRAMS = D;

  // Mind map: two-sided tree. opts: {center: [line1, line2], compact: bool}
  window.buildMindMap = function (data, opts) {
    opts = opts || {};
    const compact = !!opts.compact, W = compact ? 900 : 1200, cx = W / 2, rowH = compact ? 32 : 34, gap = compact ? 22 : 26;
    const bdx = compact ? 125 : 150, ldx = compact ? 235 : 290, center = opts.center || ["Agentic", "systems"];
    const split = compact ? Math.ceil(data.length / 2) : 4;
    const sides = [{ items: data.slice(0, split), dir: 1 }, { items: data.slice(split), dir: -1 }];
    const tot = (side) => side.items.reduce((a, b) => a + b.k.length * rowH, 0) + gap * Math.max(0, side.items.length - 1);
    const H = Math.max(compact ? 360 : 800, Math.max(tot(sides[0]), tot(sides[1])) + 70), cy = H / 2;
    let s = "";
    sides.forEach((side) => {
      let y = cy - tot(side) / 2;
      side.items.forEach((b) => {
        const h = b.k.length * rowH, my = y + h / 2, bx = cx + side.dir * bdx;
        s += `<path d="M${cx} ${cy} C${cx + side.dir * 70} ${cy} ${bx - side.dir * 70} ${my} ${bx} ${my}" class="ln" stroke-width="2.4"/>`;
        b.k.forEach((k, j) => {
          const ly = y + j * rowH + rowH / 2, w = k.length * 7 + 26;
          const x1 = bx + side.dir * 62, lx = side.dir > 0 ? cx + ldx : cx - ldx - w;
          const ex = side.dir > 0 ? lx : lx + w;
          s += `<path d="M${x1} ${my} C${x1 + side.dir * 30} ${my} ${ex - side.dir * 30} ${ly} ${ex} ${ly}" class="ln" stroke-width="1.2"/>`;
          s += R(lx, ly - 14, w, 28, "w" + b.c, 14) + T(lx + w / 2, ly + 4, k);
        });
        s += R(bx - 62, my - 20, 124, 40, "w" + b.c, 20) + T(bx, my + 5, b.n, "b");
        y += h + gap;
      });
    });
    s += `<circle cx="${cx}" cy="${cy}" r="62" class="ac"/>` + T(cx, cy - (center.length > 1 ? 3 : -4), center[0], "b") + (center[1] ? T(cx, cy + 14, center[1], "b") : "");
    return wrap("0 0 " + W + " " + H, s, "Mind map");
  };
})();
