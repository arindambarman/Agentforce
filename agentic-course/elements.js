/* Element pages: one page per topic or concept of the topic graph.
   Definition, where it is taught, every relationship with the reason and the source sentence, and a mind map of connected elements.
   Routes: #elements (index) and #el-t7 / #el-c12 (one element). Data: study/topics.json (shared with the topic graph). */
(function () {
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  let cache = null;
  const load = () => cache || (cache = fetch("study/topics.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(prep));

  const REL = { defines: "defines", related: "uses", discussed: "discussed in", cooccur: "appears with", refs: "refers to", shares: "shares concepts" };
  const ORDER = ["defines", "discussed", "related", "refs", "shares", "cooccur"];
  const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s);

  function prep(g) {
    const byId = {}; g.nodes.forEach((n) => (byId[n.id] = n));
    const adj = {}; g.nodes.forEach((n) => (adj[n.id] = []));
    g.links.forEach((l) => { l.a = byId[l.s]; l.b = byId[l.t]; if (l.a && l.b) { adj[l.s].push(l); adj[l.t].push(l); } });
    const theme = {}; g.clusters.forEach((c) => (theme[c.id] = c.name));
    return { g, byId, adj, theme };
  }
  const other = (l, n) => (l.a === n ? l.b : l.a);
  const nm = (n) => n.label;
  const defOf = (n) => (n.type === "concept" ? (n.defs[0] || {}).def || "" : n.sum || "");
  const href = (n) => "#el-" + n.id;
  const secT = (D, day, sec) => (D.g.sections[day] && D.g.sections[day][sec]) || "";

  function why(l, n, o) {
    const pl = (k) => (k > 1 ? "s" : "");
    switch (l.type) {
      case "defines": return n.type === "topic" ? `Day ${n.day} introduces ${nm(o)} as a new concept.` : `${nm(n)} is defined on Day ${o.day}, in "${o.name}".`;
      case "discussed": return n.type === "topic" ? `Day ${n.day} relies on ${nm(o)} without defining it; it is defined on Day ${o.day}.` : `${nm(n)}, defined on Day ${n.day}, is used again on Day ${o.day} (${o.name}).`;
      case "related": {
        if (l.dir === "both") return `${nm(n)} and ${nm(o)} are defined in terms of each other.`;
        const nUses = (l.dir === "s>t") === (l.s === n.id);
        return nUses ? `The definition of ${nm(n)} relies on ${nm(o)}, so you need ${nm(o)} to read it.` : `The definition of ${nm(o)} relies on ${nm(n)}, so ${nm(n)} is a prerequisite for it.`;
      }
      case "cooccur": return `They appear together in ${l.w} section${pl(l.w)} of the guides, so the course teaches them side by side.`;
      case "refs": return n === l.a ? `Day ${n.day} points forward or back to Day ${o.day} (${o.name})${l.w > 1 ? ", " + l.w + " times" : ""}.` : `Day ${o.day} (${o.name}) points to Day ${n.day}${l.w > 1 ? ", " + l.w + " times" : ""}, so this topic is a building block for it.`;
      case "shares": return `They overlap on ${l.w} concepts, for example ${l.via.slice(0, 4).join(", ")}.`;
    }
    return "";
  }

  function row(D, l, n) {
    const o = other(l, n);
    const label = o.type === "topic" ? `Day ${o.day}: ${o.label}` : o.label;
    const d = defOf(o);
    const src = l.evd != null ? `<a class="rsrc" href="#day-${l.evd}-study" data-sec="${l.evs}">Read in Day ${l.evd}: ${esc(secT(D, l.evd, l.evs))}</a>` : "";
    return `<div class="erow"><div class="rhead"><a class="pchip" href="${href(o)}" style="--wc:var(--k${o.cl || 1})">${esc(label)}</a><span class="rrel gk-${l.type}">${REL[l.type]}</span></div>
      <p class="rwhy">${esc(why(l, n, o))}</p>${d ? `<p class="edef"><b>${esc(nm(o))}:</b> ${esc(clip(d, 170))}</p>` : ""}${l.ev ? `<blockquote class="rev">${esc(l.ev)}</blockquote>` : ""}${src}</div>`;
  }

  // ---- groups of relationships shown on the page and in the mind map
  function groups(n, D) {
    const L = D.adj[n.id], pick = (f) => L.filter(f).sort((a, b) => (b.w || 0) - (a.w || 0));
    if (n.type === "concept") return [
      { k: "def", title: "Defined in", short: "Defined in", items: pick((l) => l.type === "defines") },
      { k: "disc", title: "Used again in", short: "Used again in", items: pick((l) => l.type === "discussed") },
      { k: "rel", title: "Defined in terms of each other", short: "Defined via", items: pick((l) => l.type === "related") },
      { k: "co", title: "Taught alongside", short: "Taught with", items: pick((l) => l.type === "cooccur") }].filter((x) => x.items.length);
    return [
      { k: "def", title: "Concepts introduced", short: "Introduces", items: pick((l) => l.type === "defines") },
      { k: "disc", title: "Concepts used without being defined", short: "Uses", items: pick((l) => l.type === "discussed") },
      { k: "out", title: "Builds on / points to", short: "Builds on", items: pick((l) => l.type === "refs" && l.a === n) },
      { k: "in", title: "Referred to by", short: "Used by", items: pick((l) => l.type === "refs" && l.b === n) },
      { k: "sh", title: "Topics with overlapping concepts", short: "Overlaps with", items: pick((l) => l.type === "shares") }].filter((x) => x.items.length);
  }

  // ---- mind map: centre = the element, branches = relationship groups, leaves = connected elements (clickable)
  function mindmap(n, D, gs) {
    const LEAF = 9, rowH = 30, gap = 18, W = 1160, cx = W / 2, bdx = 165, ldx = 285;
    const br = gs.map((x, i) => ({ ...x, i, leaves: x.items.slice(0, LEAF).map((l) => ({ l, o: other(l, n) })), more: Math.max(0, x.items.length - LEAF) }));
    const left = [], right = []; let sl = 0, sr = 0;
    br.forEach((b) => { const h = (b.leaves.length + (b.more ? 1 : 0)) * rowH; if (sr <= sl) { right.push(b); sr += h + gap; } else { left.push(b); sl += h + gap; } });
    const tot = (side) => side.reduce((a, b) => a + (b.leaves.length + (b.more ? 1 : 0)) * rowH + gap, -gap);
    const H = Math.max(360, tot(left), tot(right)) + 80, cy = H / 2;
    let s = "";
    const text = (x, y, t, cls, anchor) => `<text x="${x}" y="${y}" text-anchor="${anchor || "middle"}" class="${cls || ""}">${esc(t)}</text>`;
    [[right, 1], [left, -1]].forEach(([side, dir]) => {
      let y = cy - tot(side) / 2;
      side.forEach((b) => {
        const rows = b.leaves.length + (b.more ? 1 : 0), h = rows * rowH, my = y + h / 2, bx = cx + dir * bdx;
        s += `<path d="M${cx} ${cy} C${cx + dir * 70} ${cy} ${bx - dir * 70} ${my} ${bx} ${my}" class="ln" stroke-width="2.4"/>`;
        b.leaves.forEach(({ l, o }, j) => {
          const ly = y + j * rowH + rowH / 2, lab = clip(o.type === "topic" ? "Day " + o.day + " " + o.label : o.label, 28), w = lab.length * 7.6 + 26;
          const x1 = bx + dir * 66, lx = dir > 0 ? cx + ldx : cx - ldx - w, ex = dir > 0 ? lx : lx + w;
          s += `<path d="M${x1} ${my} C${x1 + dir * 30} ${my} ${ex - dir * 30} ${ly} ${ex} ${ly}" class="ln" stroke-width="1.2"/>`;
          s += `<a href="${href(o)}"><title>${esc(why(l, n, o))}</title><rect x="${lx}" y="${ly - 13}" width="${w}" height="26" rx="13" class="mb mb${b.i % 6}"/>${text(lx + w / 2, ly + 4, lab, "ml")}</a>`;
        });
        if (b.more) { const ly = y + b.leaves.length * rowH + rowH / 2, lx = dir > 0 ? cx + ldx : cx - ldx - 80; s += text(lx + (dir > 0 ? 0 : 80), ly + 4, `+ ${b.more} more below`, "ml mm-more", dir > 0 ? "start" : "end"); }
        s += `<rect x="${bx - 66}" y="${my - 20}" width="132" height="40" rx="20" class="mb mb${b.i % 6} mbb"/>` + text(bx, my + 4, b.short, "ml mbt") + text(bx, my + 17, "", "ml");
        y += h + gap;
      });
    });
    const words = nm(n).split(/\s+/), l1 = [], l2 = []; words.forEach((w) => ((l1.join(" ") + " " + w).trim().length <= 13 && !l2.length ? l1 : l2).push(w));
    const lines = [l1.join(" "), clip(l2.join(" "), 14)].filter(Boolean);
    s += `<circle cx="${cx}" cy="${cy}" r="72" class="ac"/>` + (n.type === "topic" ? text(cx, cy - 36 + 4, "Day " + n.day, "ml mc") : "") + lines.map((t, i) => text(cx, cy + (lines.length > 1 ? -6 + i * 16 : 4) + (n.type === "topic" ? 6 : 0), t, "ml mc")).join("");
    const x0 = left.length ? 0 : cx - 110, x1 = right.length ? W : cx + 110;
    return `<svg viewBox="${x0} 0 ${x1 - x0} ${H}" role="img" aria-label="Mind map of elements connected to ${esc(nm(n))}" class="emm" style="min-width:${Math.min(900, x1 - x0)}px">${s}</svg>`;
  }

  // ---------------------------------------------------------------- pages
  function elementHTML(n, D) {
    const gs = groups(n, D), L = D.adj[n.id], themeName = D.theme[n.cl] || "";
    let h = `<div class="hero"><div class="eyebrow">${n.type === "topic" ? "Topic · Day " + n.day : "Concept"} · ${esc(themeName)}</div><h1>${esc(n.type === "topic" ? n.name : n.label)}</h1>
      <div class="pbtns"><a class="btn" href="#elements">All elements</a><a class="btn" href="#topics" data-graph="${n.id}">Show in topic graph</a>${n.type === "topic" ? `<a class="btn primary" href="#day-${n.day}-study">Study guide</a><a class="btn" href="#day-${n.day}">Overview</a>` : ""}</div></div>`;
    if (n.type === "concept") {
      h += `<section class="blk"><h2>Definition</h2>` + n.defs.map((d, i) => `<div class="card edefcard"><span class="m">${n.defs.length > 1 ? "Day " + d.day + " · " + esc(D.byId["t" + d.day].label) : "Day " + d.day + " · " + esc(D.byId["t" + d.day].label)}</span><p class="${i === 0 ? "lead" : ""}">${esc(d.def)}</p><a class="rsrc" href="#day-${d.day}-study" data-sec="${d.sec}">Open in study guide: ${esc(d.secTitle || secT(D, d.day, d.sec))}</a></div>`).join("") + (n.defs.length > 1 ? `<p class="sub">This concept is defined on ${n.defs.length} days. Each definition stresses the part that matters for that day's task.</p>` : "") + `</section>`;
      const disc = L.filter((l) => l.type === "discussed" && l.ev);
      if (disc.length) h += `<section class="blk"><h2>How the course uses it</h2><div class="card"><ul class="eus">${disc.map((l) => { const o = other(l, n); return `<li><b>Day ${o.day}, ${esc(secT(D, l.evd, l.evs))}.</b> ${esc(l.ev)}</li>`; }).join("")}</ul></div></section>`;
    } else {
      h += `<section class="blk"><h2>What this day covers</h2><div class="card"><p class="lead">${esc(n.sum || "")}</p><ol class="esec">${(D.g.sections[n.day] || []).map((s, i) => `<li><a href="#day-${n.day}-study" data-sec="${i}">${esc(s)}</a></li>`).join("")}</ol></div></section>`;
    }
    if (n.type === "concept") h += `<section class="blk" id="elsol"></section>`;
    h += `<section class="blk" id="elhuman"></section>`;
    h += `<section class="blk"><h2>Connected elements</h2><figure class="diagram" style="margin:0"><div class="scroll"><div class="mm">${mindmap(n, D, gs)}</div></div><figcaption>Click any element to open its page. Hover a leaf for the reason it connects.</figcaption></figure></section>`;
    h += `<section class="blk"><h2>How it connects · ${L.length} link${L.length === 1 ? "" : "s"}</h2>${gs.map((x) => `<details class="rgroup" ${x.items.length <= 6 ? "open" : ""}><summary>${x.title} <span class="m">${x.items.length}</span></summary>${x.items.map((l) => row(D, l, n)).join("")}</details>`).join("")}</section>`;
    return h;
  }

  function indexHTML(D) {
    const topics = D.g.nodes.filter((n) => n.type === "topic"), concepts = D.g.nodes.filter((n) => n.type === "concept");
    const card = (n) => `<a class="ecard" href="${href(n)}" data-q="${esc((nm(n) + " " + (n.name || "") + " " + defOf(n)).toLowerCase())}" style="--wc:var(--k${n.cl})"><b>${n.type === "topic" ? "Day " + n.day + ": " : ""}${esc(nm(n))}</b><span>${esc(clip(defOf(n), 120))}</span><i>${D.adj[n.id].length} links</i></a>`;
    const themes = D.g.clusters.map((c) => `<section class="blk ethm" style="--wc:var(--k${c.id})"><h2>${esc(c.name)}</h2><div class="egrid">${topics.filter((t) => t.cl === c.id).sort((a, b) => a.day - b.day).map(card).join("")}${concepts.filter((x) => x.cl === c.id).sort((a, b) => a.label.localeCompare(b.label)).map(card).join("")}</div></section>`).join("");
    return `<div class="hero"><div class="eyebrow">Reference</div><h1>Element pages</h1><p class="lead">One page for each of the ${topics.length} topics and ${concepts.length} concepts. Each page has the definition, where it is taught, every relationship with the reason and the source sentence, and a mind map of connected elements.</p></div>
      <input id="eq" class="search" type="search" placeholder="Search elements and definitions" aria-label="Search elements"><p id="ecount" class="sub"></p>${themes}`;
  }

  window.renderElements = () => `<div id="elpage"><p class="sub">Loading...</p></div>`;
  window.initElements = function (id) {
    const host = document.getElementById("elpage"); if (!host) return;
    load().then((D) => {
      if (document.getElementById("elpage") !== host) return;
      const n = id && D.byId[id];
      if (id && !n) { host.innerHTML = `<div class="callout warn">No such element. <a href="#elements">Browse all elements</a>.</div>`; return; }
      host.innerHTML = n ? elementHTML(n, D) : indexHTML(D);
      if (n && window.humanElement) window.humanElement(n.id, host.querySelector("#elhuman"));
      if (n && n.type === "concept" && window.solUsage) window.solUsage(n.id, host.querySelector("#elsol"));
      if (n) {
        host.addEventListener("click", (e) => { const a = e.target.closest("a[data-sec]"); if (a) window.__pendingSec = +a.dataset.sec; const gA = e.target.closest("a[data-graph]"); if (gA) window.__focusNode = gA.dataset.graph; });
      } else {
        const q = document.getElementById("eq"), cards = [...host.querySelectorAll(".ecard")], cnt = document.getElementById("ecount");
        const go = () => { const t = q.value.trim().toLowerCase(); let k = 0; cards.forEach((c) => { const on = !t || c.dataset.q.includes(t); c.style.display = on ? "" : "none"; if (on) k++; }); host.querySelectorAll(".ethm").forEach((s) => (s.style.display = [...s.querySelectorAll(".ecard")].some((c) => c.style.display !== "none") ? "" : "none")); cnt.textContent = t ? k + " matching elements" : ""; };
        q.oninput = go;
      }
    }).catch(() => { host.innerHTML = `<div class="callout warn"><b>Element data is not available.</b> Serve the folder over HTTP.</div>`; });
  };
})();
