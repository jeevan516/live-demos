"use strict";
/* Lesson 3: a retrieval playground, abstention, and the freshness demo (edits stay in this tab's memory). */
LESSON_UI[3] = function (root, ctx) {
  const D = state.learn.defaults;
  const view = { query: state.learn.requests[0].question, top_k: D.top_k, threshold: D.threshold };
  const list = h("div", { class: "cols1" });
  const banner = h("div", { role: "status", "aria-live": "polite" });
  const terms = h("div", { class: "terms", "aria-label": "Words in your query" });
  const AX = 0.6; // score axis 0..0.6
  let moved = 0;

  async function search() {
    let v;
    try { v = await api("/api/retrieve", { query: view.query || " ", docs: state.session.docs, top_k: view.top_k, threshold: view.threshold }); }
    catch (e) { banner.replaceChildren(h("p", { class: "status err" }, e.message)); return; }
    terms.replaceChildren(h("span", { class: "sub" }, "Query words: "), ...v.query_terms.map((t) => h("span", { class: "term" }, t)));
    banner.replaceChildren(v.abstain
      ? h("div", { class: "callout" }, h("b", {}, "Abstain. "), `The best score is ${v.rows[0].score}, below the threshold ${view.threshold}. When even the best document is that weak, nothing goes into the prompt and the model is not called.`)
      : h("div", { class: "callout good" }, h("b", {}, `${v.rows.filter((r) => r.selected).length} document(s) go into the prompt. `), `Best score ${v.rows[0].score}, threshold ${view.threshold}, top-k ${view.top_k}.`));
    list.replaceChildren(...v.rows.map((r) => {
      const why = r.selected ? "in the prompt" : v.abstain ? "not used (abstained)" : "cut by top-k";
      return h("div", { class: "rrow " + (r.selected ? "in" : "out") },
        h("div", { class: "rhead" }, h("span", { class: "sub" }, `#${r.rank}`), h("b", {}, r.title), h("code", {}, r.doc_id), h("span", { class: "rstate" }, (r.selected ? "✓ " : "✗ ") + why), h("span", { class: "sub" }, `score ${r.score}`)),
        h("div", { class: "track", role: "img", "aria-label": `Score ${r.score} on a scale to ${AX}; threshold at ${view.threshold}` }, h("i", { vars: { "--w": Math.min(100, r.score / AX * 100) + "%" } }), h("u", { vars: { "--t": Math.min(100, view.threshold / AX * 100) + "%" } })),
        h("p", { class: "rtext" }, r.segments.map(([t, hit]) => (hit ? h("mark", { class: "hit" }, t) : t))),
        r.matched_terms.length ? h("p", { class: "sub" }, `Shared words: ${r.matched_terms.join(", ")}`) : h("p", { class: "sub" }, "No shared words."));
    }));
    moved++; if (moved > 1) ctx.done(v.abstain ? "With this threshold nothing matched, so the system abstained instead of guessing." : `Top result: ${v.rows[0].title} (${v.rows[0].score}).`);
  }
  const go = debounce(search, 180);
  const q = h("input", { type: "text", id: "rq", value: view.query, maxlength: 400, "aria-label": "Your query" });
  q.addEventListener("input", () => { view.query = q.value; go(); });
  if (window.LAB_DEMO) { q.readOnly = true; q.title = "Demo: pick one of the sample questions below"; }
  const tryIt = h("div", { class: "row" }, ...[state.learn.requests[0].question, "Where should I park my bicycle?", "How many API requests per minute?", "Can I send my passport in chat?"].map((t) => h("button", { class: "ghost", type: "button", onclick: () => { q.value = t; view.query = t; search(); ctx.done(); } }, t)));

  /* freshness demo */
  const E = state.learn.freshness_edit;
  const orig = state.learn.documents;
  const sel = h("select", { id: "doc-pick", "aria-label": "Document to edit" }, orig.map((d) => h("option", { value: d.doc_id }, `${d.title} (${d.doc_id})`)));
  sel.value = E.doc_id;
  const area = h("textarea", { class: "doc", id: "doc-text", maxlength: 1200, "aria-label": "Document text (session only)" });
  const fq = h("select", { id: "fresh-q", "aria-label": "Question to ask" }, state.learn.requests.map((r) => h("option", { value: r.question }, `${r.request_id}: ${r.question}`)));
  fq.value = E.question;
  const out = h("div", { class: "cols" });
  const fstatus = h("p", { class: "status", role: "status", "aria-live": "polite" });
  const current = () => (state.session.docs || orig).find((d) => d.doc_id === sel.value);
  const load = () => { area.value = current().text; };
  sel.addEventListener("change", load); load();
  const saveEdit = () => {
    const base = state.session.docs || orig.map((d) => ({ ...d }));
    state.session.docs = base.map((d) => (d.doc_id === sel.value ? { ...d, text: area.value } : d));
  };
  const preset = h("button", { class: "ghost", type: "button", onclick: () => { sel.value = E.doc_id; const d = orig.find((x) => x.doc_id === E.doc_id); area.value = d.text.replace(E.find, E.replace); fq.value = E.question; } }, `Change "${E.find}" to "${E.replace}"`);
  const reset = h("button", { class: "ghost", type: "button", onclick: () => { state.session.docs = null; load(); out.replaceChildren(); fstatus.textContent = "Edits cleared. The documents are back to the originals."; } }, "Reset my edits");
  const askBtn = h("button", { class: "primary", type: "button" }, "Ask again with my edit");
  if (window.LAB_DEMO) { area.readOnly = true; sel.disabled = true; fq.disabled = true; askBtn.disabled = true; preset.addEventListener("click", () => { askBtn.disabled = false; }); reset.addEventListener("click", () => { askBtn.disabled = true; }); }
  askBtn.addEventListener("click", async () => {
    saveEdit();
    askBtn.disabled = true;
    out.replaceChildren(loadingCard("rag", "RAG, original doc"), loadingCard("rag", "RAG, your edit"), loadingCard("style_only", "Few-shot, unchanged"));
    const base = await ask({ question: fq.value, strategies: ["rag", "style_only"], docs: orig.map((d) => ({ ...d })) }, fstatus);
    const edited = base && await ask({ question: fq.value, strategies: ["rag"], docs: state.session.docs }, fstatus);
    askBtn.disabled = false;
    if (!base || !edited) { out.replaceChildren(); return; }
    const [ragO, fewO] = [base.results.find((r) => r.strategy === "rag"), base.results.find((r) => r.strategy === "style_only")];
    const ragE = edited.results[0];
    out.replaceChildren(answerCard(ragO, { title: "RAG, original doc", noTokens: true, noChecks: true }), answerCard(ragE, { title: "RAG, your edit", noTokens: true, noChecks: true }), answerCard(fewO, { title: "Few-shot, unchanged", noTokens: true, noChecks: true }));
    const changed = ragO.answer.trim() !== ragE.answer.trim();
    ctx.done(changed ? "The RAG answer changed with your edit. The few-shot answer did not, because it never reads the document." : "Your edit did not change the RAG answer. Try changing a number that the question asks about.");
    fstatus.append(" Your edit lives in this tab only; the Playground uses it too until you reset.");
  });

  root.append(
    h("h4", {}, "A. Retrieval playground"),
    h("label", { class: "field", for: "rq" }, "Type a question", q), tryIt,
    h("div", { class: "cols" },
      slider("k", "Top-k: documents allowed into the prompt", 1, 6, 1, view.top_k, (v) => { view.top_k = v; go(); }),
      slider("thr", "Relevance threshold: best score below this means abstain", 0, 0.5, 0.01, view.threshold, (v) => { view.threshold = v; go(); }, (v) => v.toFixed(2))),
    terms, banner, list,
    h("h4", {}, "B. Freshness: edit a policy and ask again"),
    h("p", { class: "sub" }, "The edit stays in your browser tab's memory. Nothing is written to the data files."),
    h("div", { class: "cols" }, h("label", { class: "field", for: "doc-pick" }, "Policy document", sel), h("label", { class: "field", for: "fresh-q" }, "Question", fq)),
    h("label", { class: "field", for: "doc-text" }, "Document text", area),
    h("div", { class: "row" }, preset, reset, askBtn), fstatus, out);
  search();
};
