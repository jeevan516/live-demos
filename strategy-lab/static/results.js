"use strict";
/* Results: your learning progress, your Playground runs, and the measured notebook 05 scores. */
const CHECKS = [["expected_source_cited", "Expected source cited"], ["citation_ids_valid", "Citation IDs valid"], ["concise", "Concise"], ["format_valid", "Format valid"]];

function renderResults() {
  const root = $("#view");
  root.className = "view results";
  const L = state.learn;
  const nb = L.notebook05;
  const done = L.lessons.filter((l) => progress.score(l.id, l).done).length;
  const right = L.lessons.reduce((n, l) => n + progress.score(l.id, l).right, 0);
  const total = L.lessons.reduce((n, l) => n + l.quiz.length, 0);
  const runs = runLog.get();
  const cites = runs.reduce((n, r) => n + Object.values(r.results).filter((x) => x.cited).length, 0);
  const flagged = runs.reduce((n, r) => n + Object.values(r.results).filter((x) => x.flags).length, 0);

  const stats = h("div", { class: "stat-row" },
    h("div", { class: "stat" }, h("b", {}, `${done}/5`), h("span", {}, "lessons finished")),
    h("div", { class: "stat" }, h("b", {}, `${right}/${total}`), h("span", {}, "quiz answers right")),
    h("div", { class: "stat" }, h("b", {}, runs.length), h("span", {}, "Playground runs this tab")),
    h("div", { class: "stat" }, h("b", {}, `${cites}`), h("span", {}, `answers that cited the expected source (${flagged} had invented facts)`)));

  const progressTable = h("div", { class: "table-scroll" }, h("table", {},
    h("caption", { class: "sr" }, "Lesson progress"),
    h("thead", {}, h("tr", {}, h("th", {}, "Lesson"), h("th", {}, "Experiment"), h("th", {}, "Quiz"))),
    h("tbody", {}, L.lessons.map((l) => { const sc = progress.score(l.id, l); return h("tr", {}, h("td", {}, h("a", { href: `#/learn/${l.id}` }, `${l.id}. ${l.title}`)), h("td", {}, progress.lesson(l.id).tried ? "✓ tried" : "not yet"), h("td", {}, sc.done ? `${sc.right}/${sc.total}` : sc.answered ? `${sc.answered}/${sc.total} answered` : "not started")); }))));

  root.replaceChildren(
    h("h2", { tabindex: "-1" }, "Results"), h("p", { class: "sub" }, "What you have done, and what the notebooks measured."), stats,
    h("section", { class: "panel" }, h("h2", {}, "Your progress"), h("p", { class: "sub" }, "Saved in this browser."), progressTable),
    nb ? scoresPanels(nb) : h("section", { class: "panel" }, h("h2", {}, "No notebook 05 results yet"), h("p", { class: "sub" }, "Run notebook 05 to create reports/notebook05_results.json.")),
    h("section", { class: "panel" }, h("h2", {}, "How to read these"), h("p", {}, "The rubric checks format and citation IDs, not tone or whether a sentence is truly supported. A model reviewer drafted a recommendation in the notebook, but the table is the evidence. Answers in the Lab say whether they were live, cached or offline, so you always know what produced them.")));
}

function scoresPanels(nb) {
  const strategies = STRATS;
  const W = 760, H = 300, L = 44, B = 36, T = 14, gw = (W - L - 10) / CHECKS.length;
  const svg = s("svg", { class: "chart", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Share of the six requests passing each check, by strategy. A table follows." });
  for (let i = 0; i <= 6; i += 2) {
    const y = T + (H - T - B) * (1 - i / 6);
    svg.append(s("line", { class: "grid", x1: L, x2: W, y1: y, y2: y }), s("text", { x: L - 8, y: y + 4, "text-anchor": "end" }, `${i}/6`));
  }
  const tip = h("div", { class: "tip" });
  CHECKS.forEach(([key, label], gi) => {
    const gx = L + gi * gw + 14, bw = (gw - 28) / 3;
    strategies.forEach((sk, si) => {
      const n = nb.per_strategy[sk]?.[key] ?? 0, hgt = (H - T - B) * (n / 6), x = gx + si * bw, y = H - B - hgt;
      const rect = n === 0
        ? s("rect", { class: "m", x, y: H - B - 3, width: bw - 2, height: 3, rx: 1.5, fill: color(sk), tabindex: 0, "aria-label": `${SC[sk]}, ${label}: 0 of 6` })
        : s("path", { class: "m", d: `M${x} ${H - B} V${y + 4} a4 4 0 0 1 4 -4 h${bw - 10} a4 4 0 0 1 4 4 V${H - B} Z`, fill: color(sk), tabindex: 0, "aria-label": `${SC[sk]}, ${label}: ${n} of 6` });
      const show = () => { const r = svg.getBoundingClientRect(); tip.textContent = `${SC[sk]} · ${label}: ${n}/6`; tip.style.left = Math.min(r.width - 150, x * r.width / W) + "px"; tip.style.top = Math.max(0, y * r.height / H - 34) + "px"; tip.style.opacity = 1; };
      rect.addEventListener("mouseenter", show); rect.addEventListener("focus", show);
      rect.addEventListener("mouseleave", () => (tip.style.opacity = 0)); rect.addEventListener("blur", () => (tip.style.opacity = 0));
      svg.append(rect, s("text", { x: x + bw / 2 - 2, y: y - 5, "text-anchor": "middle" }, n));
    });
    svg.append(s("text", { x: gx + gw / 2 - 14, y: H - 12, "text-anchor": "middle" }, label));
  });
  const legend = h("div", { class: "legend" }, strategies.map((k) => h("span", {}, h("i", { class: "lg-" + k }), SC[k])));
  const table = h("div", { class: "table-scroll" }, h("table", {},
    h("caption", { class: "sr" }, "Notebook 05 checks passed out of six requests"),
    h("thead", {}, h("tr", {}, h("th", {}, "Strategy"), CHECKS.map(([, l]) => h("th", {}, l)), h("th", {}, "Live rows"))),
    h("tbody", {}, strategies.map((k) => h("tr", {}, h("td", {}, SC[k]), CHECKS.map(([key]) => h("td", {}, `${nb.per_strategy[k][key]}/6`)), h("td", {}, `${nb.per_strategy[k].live_rows}/6`))))));
  const provs = Object.entries(nb.providers || {}).map(([k, v]) => `${k}: ${v}`).join(" · ");
  return h("div", {},
    h("section", { class: "panel" }, h("h2", {}, "Measured in notebook 05"),
      h("p", { class: "sub" }, `Six requests, three strategies, one rubric. Generated ${nb.generated}. Live comparison complete: ${nb.live_comparison_complete ? "yes" : "no"}. Replies: ${provs || "n/a"}.`),
      legend, h("div", { class: "chart-wrap" }, svg, tip)),
    h("section", { class: "panel" }, h("h2", {}, "Table view"), h("p", { class: "sub" }, "The same numbers as the chart."), table));
}
