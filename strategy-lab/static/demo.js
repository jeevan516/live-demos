"use strict";
/* Static demo backend: answers the Lab's API calls from JSON recorded off the real running app (data/*.json).
   Loaded only by the demo build, before core.js. Nothing here calls a model; unrecorded inputs are refused. */
window.LAB_DEMO = (() => {
  const STRATEGIES = ["rag", "style_only", "hybrid"];
  const LABELS = { rag: "RAG-only", style_only: "Few-shot", hybrid: "Hybrid" };
  const cache = {};
  const load = (name) => (cache[name] ||= fetch(`data/${name}.json`).then((r) => { if (!r.ok) throw new Error(`demo data ${name}.json missing`); return r.json(); }));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const refuse = (msg) => { const e = new Error(msg); e.status = 400; throw e; };
  const NOT_RECORDED = "Demo: this combination was not recorded. It needs the local server (see the repository and slides).";
  const docKey = (docs) => docs.map((d) => [d.doc_id, d.text]);

  /* the same rule as lab/engine.py recommend(): weighted sum, ties go to the simpler strategy */
  const WHY = {
    rag: "Facts that change are cheapest and safest to keep outside the model; every claim cites a document.",
    style_only: "Only behaviour matters here and facts are not at stake. Remember real fine-tuning still needs a held-out set and re-training.",
    hybrid: "Both fresh cited facts and consistent behaviour matter enough to pay for the longer prompt and extra upkeep.",
  };
  const TRIGGER = {
    rag: "Revisit if held-out requests keep failing on tone or format after better prompts.",
    style_only: "Revisit as soon as an answer must state a fact that can change.",
    hybrid: "Revisit if the hybrid does not beat RAG-only on repeated live runs; then drop the examples.",
  };
  /* Python's round(x, 2) is half-even on exact ties; Math.round is half-up */
  const pyRound2 = (v) => { const x = v * 100, f = Math.floor(x); return (x - f === 0.5 ? (f % 2 === 0 ? f : f + 1) : Math.round(x)) / 100; };
  function recommend(weights, ratings, criteria) {
    const w = (k) => Math.max(Number(weights[k]) || 0, 0);
    const total = criteria.reduce((n, c) => n + w(c.key), 0) || 1;
    const totals = {};
    for (const s of STRATEGIES) totals[s] = pyRound2(criteria.reduce((n, c) => n + ratings[s][c.key] * w(c.key), 0) / total);
    let best = STRATEGIES[0];
    for (const s of STRATEGIES) if (totals[s] > totals[best]) best = s;
    return { strategy: best, label: LABELS[best], totals, why: WHY[best], revisit_trigger: TRIGGER[best] };
  }

  async function ask(body) {
    const [data, learn] = await Promise.all([load("ask"), load("learn")]);
    const wanted = body.strategies || STRATEGIES;
    const pick = (rec) => {
      const by = Object.fromEntries(rec.results.map((r) => [r.strategy, r]));
      if (!wanted.every((k) => by[k])) refuse(NOT_RECORDED);
      return { ...rec, results: wanted.map((k) => by[k]) };
    };
    if (body.style_prompt) {
      const pack = Object.keys(learn.style_packs).find((k) => same(learn.style_packs[k].examples, body.examples));
      const qid = learn.requests.find((r) => r.question === body.question)?.request_id;
      const rec = pack && qid && data.style[pack][qid];
      if (!rec) refuse(NOT_RECORDED);
      return rec;
    }
    const qid = learn.requests.find((r) => r.question === body.question)?.request_id;
    if (!qid) refuse("Demo: free-text questions are off. Pick one of the sample requests.");
    if (body.docs && !same(docKey(body.docs), docKey(learn.documents))) {
      if (same(docKey(body.docs), docKey(data.edited_docs)) && body.question === data.fresh_edited.question) return pick(data.fresh_edited);
      refuse(NOT_RECORDED + " Use Reset session edits.");
    }
    return pick(data.default[qid]);
  }

  async function retrieve(body) {
    const [data, learn] = await Promise.all([load("retrieve"), load("ask")]);
    const orig = await load("learn");
    let variant = "original";
    if (body.docs && !same(docKey(body.docs), docKey(orig.documents))) {
      if (!same(docKey(body.docs), docKey(learn.edited_docs))) refuse(NOT_RECORDED);
      variant = "edited";
    }
    const rec = data[variant][body.query];
    if (!rec) refuse("Demo: free text is off. Pick one of the sample questions.");
    const topK = Math.max(1, Math.min(body.top_k, rec.rows.length));
    const best = rec.rows[0].score;
    const rows = rec.rows.map((r, i) => ({ ...r, selected: i < topK && best >= body.threshold }));
    return { ...rec, threshold: body.threshold, top_k: body.top_k, abstain: best < body.threshold, rows };
  }

  async function api(path, body) {
    const url = new URL(path, "http://x");
    switch (url.pathname) {
      case "/api/learn": return load("learn");
      case "/api/ask": return ask(body);
      case "/api/retrieve": return retrieve(body);
      case "/api/readiness": return (await load("readiness"))[body.examples ? "closed" : "original"];
      case "/api/recommend": { const l = await load("learn"); return recommend(body.weights || {}, body.ratings || l.ratings, l.criteria); }
      case "/api/tokens": {
        const [l, t] = await Promise.all([load("learn"), load("tokens")]);
        const r = l.requests.find((x) => x.question === url.searchParams.get("question"));
        if (!r) refuse("Demo: free text is off. Pick one of the sample requests.");
        return t[r.request_id];
      }
      default: refuse("Demo: not available in the static build.");
    }
  }
  return { api, recommend, styleQuestions: ["q1", "q2"] };
})();
