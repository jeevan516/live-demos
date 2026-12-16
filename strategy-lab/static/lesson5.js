"use strict";
/* Lesson 5: weigh the criteria, watch the recommendation flip, compare prompt size and cost. */
LESSON_UI[5] = function (root, ctx) {
  const L = state.learn;
  const ratings = L.ratings;
  let weights = { ...L.scenarios[0].weights };
  let scen = L.scenarios[0].key;
  const sliders = h("div", { class: "weights" });
  const scenBar = h("div", { class: "scen", role: "group", "aria-label": "Scenarios" });
  const verdict = h("section", { class: "verdict", "aria-live": "polite" });
  const flip = h("div", { class: "table-scroll" });
  let clicks = 0;

  const pips = (n, k) => h("span", { class: "pips", vars: { "--c": color(k) }, role: "img", "aria-label": `${n} of 5` }, [1, 2, 3, 4, 5].map((i) => h("b", { class: i <= n ? "on" : "" })));
  const matrix = h("div", { class: "table-scroll" }, h("table", {},
    h("caption", { class: "sr" }, "Ratings per criterion, 5 is best"),
    h("thead", {}, h("tr", {}, h("th", {}, "Criterion"), STRATS.map((k) => h("th", {}, SC[k])))),
    h("tbody", {}, L.criteria.map((c) => h("tr", {}, h("td", {}, h("b", {}, c.label), h("br"), h("small", {}, c.meaning)), STRATS.map((k) => h("td", {}, pips(ratings[k][c.key], k))))))));

  async function recompute() {
    let r;
    try { r = await api("/api/recommend", { weights, ratings }); } catch (e) { verdict.textContent = e.message; return; }
    const best = Math.max(...Object.values(r.totals));
    verdict.style.setProperty("--c", color(r.strategy));
    verdict.replaceChildren(h("h3", {}, "Recommendation for these priorities"), h("p", { class: "win" }, r.label), h("p", {}, r.why), h("p", {}, h("b", {}, "Revisit when: "), r.revisit_trigger),
      h("div", { class: "totals", role: "list", "aria-label": "Weighted score out of 5" }, STRATS.map((k) => h("div", { class: "trow" + (r.totals[k] === best ? " win" : ""), role: "listitem", vars: { "--c": color(k) } },
        h("b", {}, SC[k]), h("div", { class: "t" }, h("i", { vars: { "--w": (r.totals[k] / 5 * 100) + "%" } })), h("span", {}, `${r.totals[k]}/5`, r.totals[k] === best ? h("span", { class: "crown" }, " ★ best") : null)))));
  }
  function drawScen() {
    scenBar.replaceChildren(...L.scenarios.map((s2) => h("button", { type: "button", "aria-pressed": String(scen === s2.key), onclick: () => {
      scen = s2.key; weights = { ...s2.weights }; drawScen(); drawSliders(); recompute(); clicks++;
      if (clicks >= 2) ctx.done(`"${s2.title}" recommends ${s2.recommendation.label}. Different priorities, different answer.`);
    } }, h("b", {}, s2.title), h("small", {}, s2.blurb))));
  }
  function drawSliders() {
    sliders.replaceChildren(...L.criteria.map((c) => slider("w-" + c.key, c.label + " weight", 0, 5, 1, weights[c.key], (v) => { weights[c.key] = v; scen = ""; drawScen(); recompute(); })));
  }
  flip.append(h("table", { class: "flip" },
    h("caption", { class: "sr" }, "Which strategy each scenario recommends"),
    h("thead", {}, h("tr", {}, h("th", {}, "Scenario"), h("th", {}, "Recommended"))),
    h("tbody", {}, L.scenarios.map((s2) => h("tr", {}, h("td", {}, s2.title), h("td", {}, h("span", { class: "chipx", vars: { "--c": color(s2.recommendation.strategy) } }, s2.recommendation.label)))))));

  /* tokens and cost */
  const tok = h("div", { class: "tok-grid" });
  const price = h("input", { type: "number", id: "price", min: 0, step: "0.01", value: "0.10" });
  const volume = h("input", { type: "number", id: "volume", min: 0, step: "1000", value: "100000" });
  let tdata = null;
  function drawTokens() {
    if (!tdata) return;
    const p = parseFloat(price.value) || 0, v = parseFloat(volume.value) || 0;
    const t = tdata.strategies;
    tok.replaceChildren(
      ...STRATS.map((k) => h("div", { class: "framed" }, h("p", { class: "frame-cap", vars: { "--c": color(k) } }, h("b", {}, SC[k]), h("span", {}, `${t[k].total} tokens per request`)), tokenBar(t[k], SC[k]))),
      h("div", { class: "table-scroll wide" }, h("table", {},
        h("caption", { class: "sr" }, "Prompt size and estimated monthly input cost"),
        h("thead", {}, h("tr", {}, h("th", {}, "Strategy"), h("th", {}, "Prompt tokens"), h("th", {}, "vs RAG"), h("th", {}, "Input cost per month"))),
        h("tbody", {}, STRATS.map((k) => h("tr", {}, h("td", {}, SC[k]), h("td", {}, t[k].total), h("td", {}, k === "rag" ? "baseline" : `${t[k].total >= t.rag.total ? "+" : ""}${t[k].total - t.rag.total}`), h("td", {}, `$${(t[k].total * v * p / 1e6).toFixed(2)}`)))))));
  }
  const tq = h("select", { id: "tq", "aria-label": "Question for the prompt sizes" }, L.requests.map((r) => h("option", { value: r.question }, `${r.request_id}: ${r.question}`)));
  async function loadTokens() { tdata = await api("/api/tokens?question=" + encodeURIComponent(tq.value)); drawTokens(); }
  tq.addEventListener("change", loadTokens); price.addEventListener("input", drawTokens); volume.addEventListener("input", drawTokens);

  root.append(
    h("h4", {}, "A. Pick a situation"), scenBar,
    h("details", { class: "how" }, h("summary", {}, "Fine-tune the weights yourself"), h("div", { class: "stage" }, sliders)),
    verdict,
    h("h4", {}, "Which scenario recommends what"), flip,
    h("h4", {}, "The ratings behind it (course ratings, 5 is best)"), matrix,
    h("h4", {}, "B. What each strategy costs in tokens"),
    h("p", { class: "sub" }, "Prompt size is counted from the real prompts (characters divided by four). Hybrid carries documents and examples, so it is the longest."),
    h("label", { class: "field", for: "tq" }, "Question", tq),
    h("div", { class: "cost-in" }, h("label", { class: "field", for: "price" }, "Example price per 1M input tokens (USD, edit to your provider)", price), h("label", { class: "field", for: "volume" }, "Requests per month", volume)),
    tok,
    h("p", { class: "sub" }, "Real fine-tuning adds a one-off training run, and a new one whenever behaviour must change. Output tokens are not counted here."));
  drawScen(); drawSliders(); recompute(); loadTokens();
};
