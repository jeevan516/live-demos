"use strict";
/* Lesson 1: the same question answered three ways. */
LESSON_UI[1] = function (root, ctx) {
  const frames = {
    rag: ["Open book", "The top documents are in the prompt. It can read and cite them."],
    style_only: ["Closed book, trained habits", "Only example replies, no documents. It copies the voice and guesses the facts."],
    hybrid: ["Open book, trained habits", "Documents plus examples that also show how to cite."],
  };
  const out = h("div", { class: "cards" });
  let token = 0;
  async function show(r) {
    const mine = ++token;
    out.replaceChildren(...STRATS.map((k) => loadingCard(k)));
    const res = await ask({ question: r.question, strategies: STRATS }, ctx.status);
    if (mine !== token) return;
    if (!res) { out.replaceChildren(); return; }
    out.replaceChildren(...res.results.map((x) => h("div", { class: "framed" }, h("p", { class: "frame-cap", vars: { "--c": color(x.strategy) } }, h("b", {}, frames[x.strategy][0]), h("span", {}, frames[x.strategy][1])), answerCard(x, { noEvidence: false }))));
    const cited = res.results.filter((x) => x.checks.cited_expected).map((x) => SC[x.strategy]);
    const invented = res.results.filter((x) => x.grounding.invented_citations.length || x.grounding.unseen_numbers.length).map((x) => SC[x.strategy]);
    ctx.done(`For "${r.question}" the expected source is ${r.expected_doc}. Cited it: ${cited.join(", ") || "none"}.${invented.length ? ` Stated facts that are in no document: ${invented.join(", ")}.` : " No invented facts were found."}`);
  }
  root.append(h("p", { class: "hint" }, "Pick a request. The same question goes to all three strategies."),
    questionPicker(show, ""), out);
};
