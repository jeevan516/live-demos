"use strict";
/* Playground: free-form questions, strategy toggles, settings, per-doc and per-example switches, run history. */
const pg = { question: "", strategies: new Set(STRATS), temperature: 0.2, top_k: 3, threshold: null, expected: "", docOff: new Set(), exOff: new Set(), result: null, picked: new Set() };
const HIST_KEY = "lab-history-v1";
const runLog = {
  get() { try { return JSON.parse(sessionStorage.getItem(HIST_KEY)) || []; } catch { return []; } },
  add(rec) { const all = [rec, ...this.get()].slice(0, 20); sessionStorage.setItem(HIST_KEY, JSON.stringify(all)); },
  clear() { sessionStorage.removeItem(HIST_KEY); },
};

function renderPlayground() {
  const L = state.learn;
  if (pg.threshold === null) { pg.threshold = L.defaults.threshold; pg.question = L.requests[0].question; }
  const root = $("#view");
  root.className = "view pg";
  const status = h("p", { class: "status", role: "status", "aria-live": "polite" });
  const results = h("div", { class: "cols" });
  const histBox = h("section", { class: "panel", "aria-labelledby": "hist-h" });
  const cmpBox = h("div", {});

  /* controls */
  const qa = h("textarea", { id: "pq", rows: 3, maxlength: 400 }, pg.question);
  qa.addEventListener("input", () => { pg.question = qa.value; });
  const sample = h("select", { id: "psample", "aria-label": "Load a sample request" }, h("option", { value: "" }, "Load a sample request…"), L.requests.map((r) => h("option", { value: r.request_id }, `${r.request_id}: ${r.question}`)));
  sample.addEventListener("change", () => { const r = L.requests.find((x) => x.request_id === sample.value); if (r) { pg.question = r.question; qa.value = r.question; } });
  const exp = h("select", { id: "pexp" }, h("option", { value: "" }, "Auto (known sample requests only)"), h("option", { value: "__none__" }, "Nothing in the corpus: should abstain"), sessionDocs().map((d) => h("option", { value: d.doc_id }, `Should cite ${d.doc_id}`)));
  exp.value = pg.expected;
  exp.addEventListener("change", () => { pg.expected = exp.value; });
  const strat = h("fieldset", { class: "checklist" }, h("legend", {}, "Strategies"), STRATS.map((k) => {
    const cb = h("input", { type: "checkbox", id: "ps-" + k, checked: pg.strategies.has(k) });
    cb.addEventListener("change", () => { cb.checked ? pg.strategies.add(k) : pg.strategies.delete(k); });
    return h("label", { for: "ps-" + k }, cb, h("span", { class: "k", vars: { "--c": color(k) } }), SC[k]);
  }));
  const docsBox = h("fieldset", { class: "checklist" }, h("legend", {}, "Documents in the corpus"), sessionDocs().map((d) => {
    const cb = h("input", { type: "checkbox", id: "pd-" + d.doc_id, checked: !pg.docOff.has(d.doc_id) });
    cb.addEventListener("change", () => { cb.checked ? pg.docOff.delete(d.doc_id) : pg.docOff.add(d.doc_id); });
    const orig = L.documents.find((x) => x.doc_id === d.doc_id);
    return h("label", { for: "pd-" + d.doc_id }, cb, d.title, orig && orig.text !== d.text ? h("em", {}, "edited") : null);
  }));
  const exBox = h("fieldset", { class: "checklist" }, h("legend", {}, "Style examples"), sessionExamples().map((e, i) => {
    const cb = h("input", { type: "checkbox", id: "pe-" + i, checked: !pg.exOff.has(i) });
    cb.addEventListener("change", () => { cb.checked ? pg.exOff.delete(i) : pg.exOff.add(i); });
    return h("label", { for: "pe-" + i }, cb, `${e.intent}: "${e.user}"`);
  }));
  if (window.LAB_DEMO) { // recorded runs only: free text and engine settings are fixed
    qa.readOnly = true; exp.disabled = true;
    for (const el of [...docsBox.querySelectorAll("input"), ...exBox.querySelectorAll("input")]) el.disabled = true;
  }
  const edited = docsEdited() || examplesEdited();
  const resetEdits = h("button", { class: "ghost", type: "button", onclick: () => { state.session.docs = null; state.session.examples = null; pg.docOff.clear(); pg.exOff.clear(); renderPlayground(); } }, "Reset session edits");
  const runBtn = h("button", { class: "primary", type: "button" }, "Run");
  runBtn.addEventListener("click", run);

  const rail = h("aside", { class: "pgrail", "aria-label": "Playground controls" },
    h("h2", {}, "Ask anything"),
    h("label", { class: "field", for: "psample" }, "Sample", sample),
    h("label", { class: "field", for: "pq" }, "Your question", qa),
    h("label", { class: "field", for: "pexp" }, "What should happen (for the checks)", exp),
    strat,
    window.LAB_DEMO ? h("p", { class: "note" }, "Demo: this replays recorded real runs for the sample requests. Free text, settings and live provider calls are off; they need the local server (see the repository and slides).") : null,
    slider("ptemp", "Temperature (randomness)", 0, 1, 0.05, pg.temperature, (v) => { pg.temperature = v; }, (v) => v.toFixed(2)),
    slider("pk", "Top-k documents", 1, 6, 1, pg.top_k, (v) => { pg.top_k = v; }),
    slider("pthr", "Relevance threshold", 0, 0.5, 0.01, pg.threshold, (v) => { pg.threshold = v; }, (v) => v.toFixed(2)),
    docsBox, exBox,
    edited ? h("p", { class: "note" }, "Your lesson edits are in use here: ", docsEdited() ? "edited documents. " : "", examplesEdited() ? "edited examples." : "") : null,
    h("div", { class: "row" }, runBtn, edited ? resetEdits : null),
    status);
  if (window.LAB_DEMO) for (const el of rail.querySelectorAll("input[type=range]")) el.disabled = true;

  async function run() {
    const q = qa.value.trim();
    if (q.length < 3) { status.textContent = "Type a question first."; status.className = "status err"; return; }
    if (!pg.strategies.size) { status.textContent = "Switch on at least one strategy."; status.className = "status err"; return; }
    const docs = sessionDocs().filter((d) => !pg.docOff.has(d.doc_id));
    if (!docs.length) { status.textContent = "Keep at least one document in the corpus."; status.className = "status err"; return; }
    const examples = sessionExamples().filter((_, i) => !pg.exOff.has(i));
    runBtn.disabled = true;
    results.replaceChildren(...[...pg.strategies].map((k) => loadingCard(k)));
    const settings = { top_k: pg.top_k, threshold: pg.threshold, temperature: pg.temperature };
    const res = await ask({ question: q, strategies: [...pg.strategies], docs, examples, expected: pg.expected, ...settings }, status);
    runBtn.disabled = false;
    if (!res) { results.replaceChildren(); return; }
    pg.result = res;
    results.replaceChildren(...res.results.map((r) => answerCard(r)));
    runLog.add({
      id: Date.now(), question: q, expected: pg.expected, settings: { ...res.settings, docsOff: [...pg.docOff], examplesOff: [...pg.exOff], edited: docsEdited() || examplesEdited() },
      results: Object.fromEntries(res.results.map((r) => [r.strategy, { answer: r.answer, label: r.label_source, cited: r.checks.cited_expected, abstainOk: r.checks.abstained_correctly, abstained: r.abstained, tokens: r.tokens.total, flags: r.grounding.invented_citations.length + r.grounding.unseen_numbers.length }])),
    });
    drawHistory();
  }

  /* history and compare */
  const mark = (v) => (v === null || v === undefined ? "–" : v ? "✓" : "✗");
  function drawHistory() {
    const all = runLog.get();
    histBox.replaceChildren(
      h("h2", { id: "hist-h" }, "Compare runs"),
      h("p", { class: "sub" }, all.length ? "Tick two runs to see them side by side. Cited = cited the expected document; Right call = answered or abstained as it should; tokens = prompt size." : "Your runs appear here. Change a setting between two runs to see what it does."),
      all.length ? h("div", { class: "table-scroll" }, h("table", { class: "hist" },
        h("caption", { class: "sr" }, "Run history, newest first"),
        h("thead", {}, h("tr", {}, h("th", {}, "Pick"), h("th", {}, "Question"), h("th", {}, "Settings"), ...STRATS.map((k) => h("th", {}, SC[k])))),
        h("tbody", {}, all.map((rec) => {
          const cb = h("input", { type: "checkbox", "aria-label": `Compare run: ${rec.question}`, checked: pg.picked.has(rec.id) });
          cb.addEventListener("change", () => { if (cb.checked) pg.picked.add(rec.id); else pg.picked.delete(rec.id); if (pg.picked.size > 2) { pg.picked = new Set([...pg.picked].slice(-2)); drawHistory(); } else drawCompare(); });
          const st = rec.settings;
          return h("tr", {}, h("td", {}, cb), h("td", { class: "q" }, rec.question),
            h("td", {}, `T ${st.temperature} · k ${st.top_k} · thr ${st.threshold}${st.docsOff.length ? ` · ${st.docsOff.length} doc off` : ""}${st.examplesOff.length ? ` · ${st.examplesOff.length} ex off` : ""}${st.edited ? " · edited" : ""}`),
            ...STRATS.map((k) => { const r = rec.results[k]; return h("td", {}, r ? [h("span", { class: "res-chip", vars: { "--c": color(k) }, title: "Cited the expected document" }, `cited ${mark(r.cited)}`), h("span", { class: "res-chip", vars: { "--c": color(k) }, title: "Answered or abstained as it should" }, `right call ${mark(r.abstainOk)}`), h("span", { class: "res-chip", vars: { "--c": color(k) } }, `${r.tokens} tok`), r.flags ? h("span", { class: "res-chip", vars: { "--c": "var(--bad)" } }, `${r.flags} invented`) : null] : "not run"); }));
        })))) : null,
      all.length ? h("button", { class: "ghost", type: "button", onclick: () => { runLog.clear(); pg.picked.clear(); drawHistory(); } }, "Clear history") : null,
      cmpBox);
    drawCompare();
  }
  function drawCompare() {
    const recs = runLog.get().filter((r) => pg.picked.has(r.id)).sort((a, b) => a.id - b.id);
    if (recs.length !== 2) { cmpBox.replaceChildren(pg.picked.size ? h("p", { class: "sub" }, "Pick one more run.") : ""); return; }
    const [a, b] = recs;
    const diffs = ["temperature", "top_k", "threshold", "docs", "examples"].filter((k) => a.settings[k] !== b.settings[k]).map((k) => `${k}: ${a.settings[k]} → ${b.settings[k]}`);
    if (JSON.stringify(a.settings.docsOff) !== JSON.stringify(b.settings.docsOff)) diffs.push("documents switched off differ");
    if (JSON.stringify(a.settings.examplesOff) !== JSON.stringify(b.settings.examplesOff)) diffs.push("examples switched off differ");
    const col = (rec, name, k) => { const r = rec.results[k]; return h("div", { class: "col" }, h("h4", {}, `${name}: ${SC[k]}`), r ? [h("p", { class: "answer" }, r.answer || "(abstained or empty)"), h("p", { class: "meta" }, h("span", {}, r.label), h("span", {}, `${r.tokens} tokens`), h("span", {}, `cited ${mark(r.cited)}`), h("span", {}, `right call ${mark(r.abstainOk)}`))] : h("p", { class: "sub" }, "Not run in this one.")); };
    const strats = STRATS.filter((k) => a.results[k] || b.results[k]);
    cmpBox.replaceChildren(h("div", { class: "callout" }, h("b", {}, "What changed between the two runs: "), a.question !== b.question ? "the question. " : "", diffs.length ? diffs.join("; ") : (a.question === b.question ? "nothing, so differences come from the model." : "only the question.")),
      ...strats.map((k) => h("div", { class: "cmp" }, col(a, "Run A", k), col(b, "Run B", k))));
  }

  const emptyState = h("div", { class: "empty" }, h("div", { class: "sweep", "aria-hidden": "true" }, h("span"), h("span"), h("span")), h("h2", { tabindex: "-1" }, "Playground"), h("p", {}, "Ask a question, switch strategies, settings, documents and examples on or off, and run. Try excluding the refund policy and asking the refund question."));
  results.append(emptyState);
  root.replaceChildren(rail, h("div", { class: "pgmain" }, results, histBox));
  drawHistory();
}
