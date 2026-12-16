"use strict";
/* Lesson 4: examples change the voice, not the facts. Includes the notebook 05 hallucination. */
LESSON_UI[4] = function (root, ctx) {
  const L = state.learn;
  const packKeys = Object.keys(L.style_packs);
  const user = { pack: "original", q: L.requests[0], examples: L.style_packs.original.examples.map((e) => ({ ...e })), on: [true, true, true, true] };
  const out = h("div", { class: "cols" });
  const exBox = h("div", { class: "cols" });
  const status = ctx.status;
  const packBar = h("div", { class: "packs", role: "group", "aria-label": "Example set" });

  const chosen = () => user.examples.filter((_, i) => user.on[i]);
  function drawPacks() {
    packBar.replaceChildren(...packKeys.map((k) => h("button", { type: "button", "aria-pressed": String(user.pack === k), onclick: () => { user.pack = k; user.examples = L.style_packs[k].examples.map((e) => ({ ...e })); user.on = user.examples.map(() => true); drawPacks(); drawEx(); } }, L.style_packs[k].label)),
      user.pack === "mine" ? h("button", { type: "button", "aria-pressed": "true" }, "Edited by you") : null);
  }
  function drawEx() {
    exBox.replaceChildren(...user.examples.map((e, i) => {
      const t = h("textarea", { id: "ex-" + i, rows: 3, maxlength: 500 }, e.assistant);
      t.addEventListener("input", () => { e.assistant = t.value; if (user.pack !== "mine") { user.pack = "mine"; drawPacks(); } });
      const cb = h("input", { type: "checkbox", id: "exon-" + i, checked: user.on[i] });
      cb.addEventListener("change", () => { user.on[i] = cb.checked; });
      if (window.LAB_DEMO) { t.readOnly = true; cb.disabled = true; }
      return h("div", { class: "ex" }, h("label", { class: "inc", for: "exon-" + i }, cb, `Use this example (${e.intent})`), h("small", { class: "sub" }, `Customer: "${e.user}"`), h("label", { class: "field", for: "ex-" + i }, "Reply to copy", t));
    }));
  }
  async function answer(all) {
    out.replaceChildren(...(all ? packKeys : [user.pack]).map(() => loadingCard("style_only")));
    const sets = all ? packKeys.map((k) => [L.style_packs[k].label, L.style_packs[k].examples]) : [[user.pack === "mine" ? "Your edited examples" : L.style_packs[user.pack].label, chosen()]];
    const cards = [];
    for (const [label, examples] of sets) {
      const res = await ask({ question: user.q.question, strategies: ["style_only"], examples, style_prompt: true }, status);
      if (!res) { out.replaceChildren(); return; }
      cards.push(answerCard(res.results[0], { title: label, noEvidence: true, noChecks: true }));
      out.replaceChildren(...cards, ...sets.slice(cards.length).map(() => loadingCard("style_only")));
    }
    ctx.done("The voice follows the examples. Look at the facts: anything marked is stated but written in none of the policy documents.");
  }

  /* the notebook 05 hallucination */
  const hallu = h("div", { class: "cols" });
  async function showHallucination() {
    const q1 = L.requests[0];
    const res = await ask({ question: q1.question, strategies: ["rag", "style_only"] }, null);
    if (!res) return;
    const [rag, few] = [res.results.find((r) => r.strategy === "rag"), res.results.find((r) => r.strategy === "style_only")];
    const doc = L.documents.find((d) => d.doc_id === "refund-policy");
    hallu.replaceChildren(
      h("div", { class: "callout" }, h("b", {}, "What the policy actually says. "), doc.text),
      answerCard(few, { title: "Few-shot (no documents)", noEvidence: true, noChecks: true }),
      answerCard(rag, { title: "RAG (with the document)", noEvidence: true, noChecks: true }));
  }

  root.append(
    h("h4", {}, "A. Same facts, different voice"),
    h("p", { class: "sub" }, window.LAB_DEMO ? "Pick a set of examples, then ask. Editing replies is off in the demo; only the recorded questions are available." : "Pick a set of examples, edit a reply or untick one, then ask. Examples never carry today's policy to the model."),
    packBar, exBox,
    h("label", { class: "field", for: "q4" }, "Question", (() => { const s2 = h("select", { id: "q4" }, L.requests.filter((r) => !window.LAB_DEMO || window.LAB_DEMO.styleQuestions.includes(r.request_id)).map((r) => h("option", { value: r.request_id }, `${r.request_id}: ${r.question}`))); s2.addEventListener("change", () => { user.q = L.requests.find((r) => r.request_id === s2.value); }); return s2; })()),
    h("div", { class: "row" }, h("button", { class: "primary", type: "button", onclick: () => answer(false) }, "Answer in this style"), h("button", { class: "btn", type: "button", onclick: () => answer(true) }, "Compare all three voices")),
    out,
    h("h4", {}, "B. The hallucination from notebook 05"),
    h("p", { class: "sub" }, "Asked the refund question with examples but no documents, the few-shot model invented a delay and a source."),
    h("div", { class: "row" }, h("button", { class: "btn", type: "button", onclick: () => { showHallucination(); ctx.done("Without documents the model sounded sure and invented '5 to 7 business days' and a source called billing-terms. The policy says three business days."); } }, "Show the refund case")),
    hallu,
    h("div", { class: "callout good" }, h("b", {}, "Real fine-tuning does the same, for longer. "),
      "A LoRA adapter bakes the voice into the weights. It also bakes in whatever facts were in the training data, and neither updates when a policy changes. ",
      window.LAB_DEMO ? "Running a real LoRA training needs the Tuning Bench on a local machine (see the repository and slides)." : [h("a", { href: L.tuning_bench_url, target: "_blank", rel: "noopener noreferrer" }, "Open Tuning Bench (port 8825) to run a real LoRA training"), " on your machine, if it is running."]));
  drawPacks(); drawEx();
};
