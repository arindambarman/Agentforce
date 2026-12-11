/* Study guide renderer. Turns study/day-NN.json into HTML plus SVG visuals from declarative specs. */
(function () {
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const inline = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  const TONE = { teal: "w1", indigo: "w2", amber: "w3", rose: "w4", green: "w5", accent: "ac", neutral: "bx2", plain: "bx", red: "bad" };
  const tone = (t) => TONE[t] || "bx";
  const DEFS = `<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="arrowhead"/></marker></defs>`;
  const svgWrap = (w, h, body, label) => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label || "diagram")}">${DEFS}${body}</svg>`;
  const T = (x, y, s, cls = "", anchor = "middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}">${esc(s)}</text>`;
  const R = (x, y, w, h, cls, rx = 10) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" class="${cls}"/>`;
  const wrap = (s, n) => {
    const out = []; let line = "";
    String(s).split(/\s+/).forEach((w) => { if ((line + " " + w).trim().length > n && line) { out.push(line); line = w; } else line = (line + " " + w).trim(); });
    if (line) out.push(line); return out;
  };
  // Box with wrapped label and sub text, vertically centered.
  function boxT(x, y, w, h, label, sub, cls) {
    const lines = wrap(label, Math.floor(w / 7.4)).slice(0, 3).map((t) => ({ t, c: "b" }));
    if (sub) wrap(sub, Math.floor(w / 6.4)).slice(0, 3).forEach((t) => lines.push({ t, c: "m" }));
    const y0 = y + h / 2 - (lines.length * 15) / 2 + 11;
    return R(x, y, w, h, cls) + lines.map((l, i) => T(x + w / 2, y0 + i * 15, l.t, l.c)).join("");
  }
  const arrow = (d, dash) => `<path d="${d}" class="ln" marker-end="url(#ah)" ${dash ? 'stroke-dasharray="5 4"' : ""}/>`;

  const V = {};

  V.flow = (s) => {
    const n = s.steps.length, per = n <= 4 ? n : n <= 6 ? 3 : 4, rows = Math.ceil(n / per), bw = 200, bh = 74, gx = 44, gy = 50;
    const W = per * bw + (per - 1) * gx + 40, H = rows * (bh + gy) + (s.loop ? 40 : 0) + 10;
    let b = "";
    s.steps.forEach((st, i) => {
      const r = Math.floor(i / per), c = i % per, x = 20 + c * (bw + gx), y = 10 + r * (bh + gy);
      b += boxT(x, y, bw, bh, st.label, st.sub, tone(st.tone));
      if (i < n - 1) {
        if (c < per - 1) b += arrow(`M${x + bw} ${y + bh / 2} H${x + bw + gx}`);
        else b += arrow(`M${x + bw / 2} ${y + bh} V${y + bh + gy / 2} H${20 + bw / 2} V${y + bh + gy}`);
      }
    });
    if (s.loop) {
      const last = n - 1, r = Math.floor(last / per), c = last % per, x = 20 + c * (bw + gx), yb = 10 + r * (bh + gy) + bh;
      b += arrow(`M${x + bw / 2} ${yb} V${yb + 26} H8 V${10 + bh / 2} H20`, true) + T(W / 2, yb + 38, s.loop, "m");
    }
    return svgWrap(W, H, b, s.title);
  };

  V.layers = (s) => {
    const n = s.layers.length, W = 860, lh = 56;
    let b = "";
    s.layers.forEach((l, i) => {
      const y = 8 + i * (lh + 8);
      b += R(20, y, W - 40, lh, tone(l.tone)) + T(40, y + 24, l.label, "b", "start") + (l.sub ? T(40, y + 43, l.sub, "m", "start") : "");
    });
    return svgWrap(W, n * (lh + 8) + 10, b, s.title);
  };

  V.compare = (s) => {
    const k = s.columns.length, W = 880, gap = 20, cw = (W - 40 - (k - 1) * gap) / k, chars = Math.floor(cw / 6.7);
    let maxH = 0, b = "";
    s.columns.forEach((col, ci) => {
      const x = 20 + ci * (cw + gap); let y = 10;
      b += R(x, y, cw, 42, tone(col.tone)) + T(x + cw / 2, y + 26, col.title, "b"); y += 52;
      col.items.forEach((it) => {
        const ls = wrap(it, chars), h = ls.length * 16 + 14;
        b += R(x, y, cw, h, "bx") + ls.map((t, i) => T(x + 12, y + 20 + i * 16, t, "", "start")).join(""); y += h + 8;
      });
      maxH = Math.max(maxH, y);
    });
    return svgWrap(W, maxH + 6, b, s.title);
  };

  V.matrix = (s) => {
    const W = 880, H = 500, x0 = 80, y0 = 14, cw = 380, ch = 190, q = s.quadrants;
    const cells = [[q.tl, 0, 0], [q.tr, 1, 0], [q.bl, 0, 1], [q.br, 1, 1]];
    let b = "";
    cells.forEach(([c, i, j]) => {
      const x = x0 + i * cw, y = y0 + j * ch;
      b += R(x, y, cw - 6, ch - 6, c.tone ? tone(c.tone) : "bx2") + T(x + 14, y + 24, c.title, "b", "start");
      wrap(c.note || "", 52).slice(0, 3).forEach((l, k) => { b += T(x + 14, y + 44 + k * 15, l, "m", "start"); });
    });
    (s.points || []).forEach((p) => {
      const px = x0 + 20 + p.x * (2 * cw - 46), py = y0 + 20 + (1 - p.y) * (2 * ch - 46);
      b += `<circle cx="${px}" cy="${py}" r="7" class="ac"/>` + T(px + 12, py + 4, p.label, "s12", "start");
    });
    b += T(x0 + cw, H - 34, s.xAxis.label, "b") + T(x0, H - 12, s.xAxis.low, "m", "start") + T(x0 + 2 * cw - 6, H - 12, s.xAxis.high, "m", "end");
    b += `<text transform="translate(26 ${y0 + ch}) rotate(-90)" text-anchor="middle" class="b">${esc(s.yAxis.label)}</text>`;
    b += `<text transform="translate(52 ${y0 + 2 * ch - 8}) rotate(-90)" text-anchor="start" class="m">${esc(s.yAxis.low)}</text>`;
    b += `<text transform="translate(52 ${y0 + 8}) rotate(-90)" text-anchor="end" class="m">${esc(s.yAxis.high)}</text>`;
    return svgWrap(W, H, b, s.title);
  };

  V.decision = (s) => {
    const LW = 200, GY = 112; let leaf = 0, maxD = 0, b = "", edges = "";
    const lay = (n, d) => {
      maxD = Math.max(maxD, d);
      if (n.a !== undefined) { n._x = leaf++ * LW + LW / 2; n._d = d; return; }
      lay(n.yes, d + 1); lay(n.no, d + 1); n._x = (n.yes._x + n.no._x) / 2; n._d = d;
    };
    lay(s.root, 0);
    const X = (n) => 20 + n._x, Y = (n) => 14 + n._d * GY;
    const draw = (n) => {
      if (n.a !== undefined) { b += boxT(X(n) - 86, Y(n), 172, 58, n.a, n.sub, tone(n.tone || "green")); return; }
      b += boxT(X(n) - 96, Y(n), 192, 62, n.q, "", "bx2");
      [["yes", "Yes"], ["no", "No"]].forEach(([k, lab]) => {
        const c = n[k], x1 = X(n) + (k === "yes" ? -50 : 50), y1 = Y(n) + 62, x2 = X(c), y2 = Y(c);
        edges += arrow(`M${x1} ${y1} C${x1} ${y1 + 26} ${x2} ${y2 - 26} ${x2} ${y2}`) + T((x1 + x2) / 2 + (k === "yes" ? -14 : 14), (y1 + y2) / 2 + 4, lab, "m");
        draw(c);
      });
    };
    draw(s.root);
    return svgWrap(leaf * LW + 40, 14 + maxD * GY + 80, edges + b, s.title);
  };

  V.sequence = (s) => {
    const n = s.actors.length, W = 880, cw = (W - 40) / n, top = 12, rowH = 46;
    const ax = (name) => 20 + s.actors.indexOf(name) * cw + cw / 2;
    const H = top + 50 + s.messages.length * rowH + 20;
    let b = "";
    s.actors.forEach((a) => {
      b += boxT(ax(a) - 70, top, 140, 38, a, "", "ac") + `<line x1="${ax(a)}" y1="${top + 38}" x2="${ax(a)}" y2="${H - 8}" class="ln" stroke-dasharray="3 5" stroke-width="1"/>`;
    });
    s.messages.forEach((m, i) => {
      const y = top + 74 + i * rowH, x1 = ax(m.from), x2 = ax(m.to);
      if (m.from === m.to) { const left = x1 > W / 2; b += arrow(left ? `M${x1} ${y - 10} h-44 v22 h44` : `M${x1} ${y - 10} h44 v22 h-44`) + (left ? T(x1 - 54, y + 4, m.text, "s12", "end") : T(x1 + 54, y + 4, m.text, "s12", "start")); }
      else b += arrow(`M${x1} ${y} H${x2}`, m.dashed) + T((x1 + x2) / 2, y - 7, m.text, "s12");
    });
    return svgWrap(W, H, b, s.title);
  };

  V.bars = (s) => {
    const W = 880, lw = 240, bw = 400, rh = 40, max = Math.max(...s.bars.map((x) => x.value));
    let b = "";
    s.bars.forEach((x, i) => {
      const y = 10 + i * rh, w = Math.max(3, (x.value / max) * bw);
      b += T(lw - 12, y + 20, x.label, "", "end") + R(lw, y + 4, w, 24, tone(x.tone || "teal"), 5) + T(lw + w + 8, y + 21, x.value + (s.unit ? " " + s.unit : ""), "m", "start");
    });
    const note = s.illustrative ? "Illustrative values for comparison, not benchmarks." : (s.source ? "Source: " + s.source : "");
    b += T(20, 10 + s.bars.length * rh + 22, note, "m", "start");
    return svgWrap(W, 10 + s.bars.length * rh + 34, b, s.title);
  };

  function figure(spec) {
    const f = V[spec.type];
    if (!f) return "";
    let svg = ""; try { svg = f(spec); } catch (e) { svg = `<p class="sub">Diagram could not be drawn.</p>`; }
    return `<figure class="diagram" style="margin:0"><h3>${esc(spec.title || "")}</h3><div class="scroll">${svg}</div>${spec.caption ? `<figcaption>${inline(spec.caption)}</figcaption>` : ""}</figure>`;
  }

  function table(t) {
    return `<figure class="diagram" style="margin:0"><h3>${esc(t.title)}</h3><div class="scroll"><table class="tbl"><thead><tr>${t.headers.map((h) => `<th>${inline(h)}</th>`).join("")}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((c, i) => `<td>${i === 0 ? "<b>" + inline(c) + "</b>" : inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>${t.caption ? `<figcaption>${inline(t.caption)}</figcaption>` : ""}</figure>`;
  }

  function code(c, idx) {
    return `<figure class="codefig" style="margin:0"><div class="codebar"><span>${esc(c.title)}</span><span class="m">${esc(c.lang || "")}</span><button class="copy" data-code="${idx}">Copy</button></div><pre><code>${esc(c.code)}</code></pre>${c.notes && c.notes.length ? `<ul class="notes">${c.notes.map((n) => `<li>${inline(n)}</li>`).join("")}</ul>` : ""}</figure>`;
  }

  const words = (d) => {
    let t = (d.hook || "") + " ";
    (d.sections || []).forEach((s) => { t += (s.p || []).join(" ") + " " + (s.bullets || []).join(" ") + " "; });
    return t.split(/\s+/).filter(Boolean).length;
  };

  window.renderStudy = function (d) {
    const mins = Math.max(5, Math.round(words(d) / 200));
    const toc = d.sections.map((s, i) => `<button class="tocb" data-sec="${i}">${esc(s.h)}</button>`).join("");
    const secs = d.sections.map((s, i) => `<section class="sec" id="sec-${i}">
      <h2>${esc(s.h)}</h2>
      ${(s.p || []).map((p) => `<p>${inline(p)}</p>`).join("")}
      ${s.bullets ? `<ul>${s.bullets.map((b) => `<li>${inline(b)}</li>`).join("")}</ul>` : ""}
      ${s.callout ? `<div class="callout ${s.callout.kind === "warn" ? "warn" : ""}"><b>${s.callout.kind === "warn" ? "Watch out." : "Tip."}</b> ${inline(s.callout.text)}</div>` : ""}
      ${s.fig !== undefined && d.diagrams && d.diagrams[s.fig] ? figure(d.diagrams[s.fig]) : ""}
      ${s.table !== undefined && d.tables && d.tables[s.table] ? table(d.tables[s.table]) : ""}
      ${s.code !== undefined && d.code && d.code[s.code] ? code(d.code[s.code], s.code) : ""}
    </section>`).join("");
    const used = new Set(d.sections.map((s) => s.fig));
    const extra = (d.diagrams || []).map((g, i) => used.has(i) ? "" : figure(g)).join("");
    const mm = d.mindmap ? `<section class="sec"><h2>Concept map</h2><figure class="diagram" style="margin:0"><div class="scroll"><div class="mm">${window.buildMindMap(d.mindmap.branches, { center: d.mindmap.center, compact: true })}</div></div><figcaption>${esc(d.mindmap.caption || "How today's ideas connect.")}</figcaption></figure></section>` : "";
    return `<div class="study">
      <div class="callout"><b>Read time about ${mins} minutes.</b> ${inline(d.hook)}</div>
      <div class="toc">${toc}</div>
      ${secs}${extra ? `<section class="sec"><h2>More visuals</h2><div style="display:grid;gap:16px">${extra}</div></section>` : ""}
      ${mm}
      ${d.pitfalls ? `<section class="sec"><h2>Common pitfalls</h2><div class="grid">${d.pitfalls.map((p) => `<div class="card pit"><h3>${inline(p.title)}</h3><p>${inline(p.text)}</p></div>`).join("")}</div></section>` : ""}
      ${d.review ? `<section class="sec"><h2>Design review questions</h2><ol class="rq">${d.review.map((r) => `<li>${inline(r)}</li>`).join("")}</ol></section>` : ""}
      ${d.sources ? `<section class="sec"><h2>Go deeper</h2><ul>${d.sources.map((r) => `<li>${inline(r)}</li>`).join("")}</ul></section>` : ""}
    </div>`;
  };

  window.renderPractice = function (d, n, saved) {
    const quiz = d.quiz.map((q, i) => `<div class="card qz" data-q="${i}"><h3>${i + 1}. ${inline(q.q)}</h3><div class="opts">${q.options.map((o, j) => `<button class="opt" data-q="${i}" data-o="${j}">${inline(o)}</button>`).join("")}</div><p class="why" hidden></p></div>`).join("");
    const cards = d.flashcards.map((f, i) => `<button class="fc" aria-label="Flashcard ${i + 1}, press to flip"><span class="front">${inline(f.front)}</span><span class="back">${inline(f.back)}</span></button>`).join("");
    return `<div class="study"><section class="sec"><h2>Recall quiz</h2><p class="sub">Answer all ${d.quiz.length}. Wrong answers explain why. ${saved != null ? `Last score: ${saved} of ${d.quiz.length}.` : ""}</p><div style="display:grid;gap:12px">${quiz}</div><p class="score" id="score" aria-live="polite"></p></section>
    <section class="sec"><h2>Flashcards</h2><p class="sub">Press a card to flip it.</p><div class="fcgrid">${cards}</div></section></div>`;
  };

  window.renderGlossary = function (all) {
    const rows = [];
    all.forEach(({ n, d }) => (d.glossary || []).forEach((g) => rows.push({ term: g.term, def: g.def, n })));
    rows.sort((a, b) => a.term.localeCompare(b.term));
    return rows.map((r) => `<div class="gl"><b>${esc(r.term)}</b><span>${inline(r.def)}</span><a href="#day-${r.n}-study">Day ${r.n}</a></div>`).join("");
  };
})();
