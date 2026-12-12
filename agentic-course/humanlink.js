/* Links from the agentic course to the Mind and memory app (human learning system).
   Data: study/xmap.json (built by shared/build_shared.py). Cross-app links open in a new tab. */
(function () {
  const HU = "https://claude.ai/artifact/DKvfs6o4RJvs2ViqYZRYg3";
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const XT = { analog: "Analog", design_lever: "Design lever", contrast: "Contrast" };
  let cache = null;
  const load = () => cache || (cache = fetch("study/xmap.json").then((r) => { if (!r.ok) throw 0; return r.json(); }).catch(() => ({ pairs: [], days: {}, approaches: {} })));
  const LEARN = {
    "retrieval-quizzes": "Answer the quiz and flashcards from memory before you look anything up, then check. Repeat the flashcards tomorrow and again in a week.",
    "hands-on-labs": "Do the lab yourself and change one thing to see what breaks before you read the solution.",
    "concept-maps-and-chunking": "Redraw the concept map from memory, then compare it with the original and fix the gaps.",
    "narrative-case-stories": "Read the opening failure story and write down which design choice would have prevented it.",
    "reflection-prompts": "Answer the design review questions in writing and rate how sure you are before you check.",
    "coaching-feedback": "Score your work against the rubric, then ask a peer or mentor to score it too and compare.",
    "worked-examples-faded": "Study a complete example first, then redo it with the middle steps hidden.",
    "scenario-simulations": "Run a realistic scenario and decide each step before you see the outcome.",
    "interleaved-problem-sets": "Mix today's problems with ones from earlier days instead of doing them in blocks.",
    "peer-teaching-discussion": "Explain today's idea to a colleague without notes and note where you got stuck.",
    "multimedia-explainers": "Watch or sketch a short narrated visual of the idea before the details.",
    "curiosity-hooks": "Write a prediction for the day's question before reading, then compare.",
    "microlearning-spaced-pushes": "Split the review into short sessions spread over several days.",
    "gamified-challenges": "Set a small timed challenge and track your progress across days."
  };
  const row = (p, mode) => `<div class="hrow"><div><a class="pchip" style="--wc:#6d28d9" target="_blank" rel="noopener" href="${HU}#n-${p.human}">${esc(p.human_label)}</a><span class="rrel">${XT[p.type]}</span><span class="m">${p.strength}</span>${mode === "day" ? ` <span class="m">for ${esc(p.agent_label)}</span>` : ""}</div><p>${esc(p.mapping)}</p><p class="sub"><b>Design takeaway:</b> ${esc(p.design_takeaway)}</p><p class="sub"><b>Where it breaks:</b> ${esc(p.breaks)}</p></div>`;
  window.humanElement = function (id, host) {
    if (!host) return;
    load().then((X) => {
      const ps = X.pairs.filter((p) => p.agent === id); if (!ps.length || !document.body.contains(host)) return;
      host.innerHTML = `<h2>Human parallel</h2><div class="card hbox"><p class="sub">From the shared concept map. Links open the Mind and memory app in a new tab. Analogies are thinking aids, not equivalences.</p>${ps.map((p) => row(p)).join("")}</div>`;
    });
  };
  window.humanDay = function (n, body) {
    load().then((X) => {
      if (!body || !document.body.contains(body)) return;
      const ps = X.pairs.filter((p) => p.agent_day === n), d = X.days[n] || { approaches: [], suggest: [] };
      let h = "";
      if (ps.length) h += `<section class="sec hday"><h2>Human parallels for this day</h2><p class="sub">What learning science says about the human counterpart, and where the comparison stops. Links open Mind and memory in a new tab.</p><div class="card hbox">${ps.map((p) => row(p, "day")).join("")}</div></section>`;
      const steps = d.approaches.filter((id) => LEARN[id]);
      if (steps.length) h += `<section class="sec hday"><h2>How to study this day</h2><div class="card hbox"><ol class="rq">${steps.map((id) => `<li><b>${esc((X.approaches[id] || {}).name || id)}.</b> ${esc(LEARN[id])}</li>`).join("")}</ol>${d.suggest.length ? `<p class="sub"><b>Worth adding:</b> ${d.suggest.map((id) => esc((X.approaches[id] || {}).name || id)).join(", ")}. ${esc(d.suggest_why || "")}</p>` : ""}<p class="sub">Tags are a draft from the day's content: ${esc(d.evidence || "")}</p></div></section>`;
      if (h) body.insertAdjacentHTML("beforeend", h);
    });
  };
})();
