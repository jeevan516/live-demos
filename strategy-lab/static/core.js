"use strict";
/* Strategy Lab core: DOM helpers, session state, API calls, shared components. No inline styles or scripts (strict CSP). */
const $ = (s, root = document) => root.querySelector(s);
const SC = { rag: "RAG-only", style_only: "Few-shot", hybrid: "Hybrid" };
const STRATS = ["rag", "style_only", "hybrid"];
const color = (k) => `var(--s-${k})`;

function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === "class") e.className = v;
    else if (k === "vars") for (const [n, val] of Object.entries(v)) e.style.setProperty(n, val); // CSSOM, allowed by the CSP
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat(Infinity)) e.append(kid instanceof Node ? kid : document.createTextNode(String(kid ?? "")));
  return e;
}
const svgNS = "http://www.w3.org/2000/svg";
function s(tag, attrs, ...kids) {
  const e = document.createElementNS(svgNS, tag);
  for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v);
  for (const kid of kids.flat()) e.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  return e;
}

/* Session state. Edits live in memory only (never written to data/); the server is stateless. */
const state = {
  learn: null,
  boot: null,
  session: { docs: null, examples: null }, // null = shipped data
  offline: localStorage.getItem("lab-offline") === "1",
  run: null,
};
const sid = (() => {
  let v = localStorage.getItem("lab-session");
  if (!v) { v = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem("lab-session", v); }
  return v;
})();
const sessionDocs = () => state.session.docs || state.learn.documents;
const sessionExamples = () => state.session.examples || state.learn.style_packs.original.examples;
const docsEdited = () => !!state.session.docs && JSON.stringify(state.session.docs) !== JSON.stringify(state.learn.documents);
const examplesEdited = () => !!state.session.examples && JSON.stringify(state.session.examples) !== JSON.stringify(state.learn.style_packs.original.examples);

/* theme */
function applyTheme(t) { if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
applyTheme(localStorage.getItem("lab-theme"));

/* progress, saved in localStorage */
const PROG_KEY = "lab-progress-v1";
const progress = {
  get() { try { return JSON.parse(localStorage.getItem(PROG_KEY)) || {}; } catch { return {}; } },
  save(p) { localStorage.setItem(PROG_KEY, JSON.stringify(p)); },
  lesson(id) { const p = this.get(); return p[id] || { tried: false, answers: {} }; },
  set(id, fn) { const p = this.get(); const cur = p[id] || { tried: false, answers: {} }; fn(cur); p[id] = cur; this.save(p); document.dispatchEvent(new CustomEvent("progress")); },
  score(id, lesson) {
    const cur = this.lesson(id); const total = lesson.quiz.length;
    const answered = Object.keys(cur.answers).length;
    const right = lesson.quiz.reduce((n, qq, i) => n + (cur.answers[i] === qq.answer ? 1 : 0), 0);
    return { answered, total, right, done: answered === total };
  },
};

/* API */
async function api(path, body, opts = {}) {
  if (window.LAB_DEMO) return window.LAB_DEMO.api(path, body); // static demo build only (lab/demo/demo.js)
  const res = await fetch(path, body === undefined ? {} : { method: "POST", headers: { "content-type": "application/json", "x-lab-session": sid }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const err = new Error(data.detail || `HTTP ${res.status}`); err.status = res.status; err.retryAfter = data.retry_after; throw err; }
  return data;
}

/* ask with the friendly busy state: show a countdown, retry once, then point at offline mode */
async function ask(params, statusEl) {
  const body = { offline: state.offline, ...params };
  const say = (text, cls = "") => { if (statusEl) { statusEl.textContent = text; statusEl.className = "status " + cls; } };
  say(state.offline ? "Offline mode: using cached and offline examples." : "Asking the models…");
  try {
    const out = await api("/api/ask", body);
    const notes = [...new Set(out.results.map((r) => r.note).filter(Boolean))];
    say(notes.join(" ") || "Done.", notes.length ? "warn" : "");
    return out;
  } catch (e) {
    if (e.status === 429) {
      const wait = Math.min(e.retryAfter || 10, 25);
      for (let left = wait; left > 0; left--) { say(`Busy: the live models are rate-limited. Retrying in ${left} s…`, "warn"); await new Promise((r) => setTimeout(r, 1000)); }
      try { const out = await api("/api/ask", body); say("Done after a short wait.", ""); return out; }
      catch (e2) {
        try { const out = await api("/api/ask", { ...body, offline: true }); say("Still busy, so these are cached or offline examples. Wait a minute for live answers.", "warn"); return out; }
        catch (e3) { say(String(e3.message || e3), "err"); return null; }
      }
    }
    say(String(e.message || e), "err");
    return null;
  }
}

/* answer card: used by every lesson and the playground */
function originClass(r) { return r.origin === "live" ? "live" : r.origin === "cached" ? "cached" : r.origin === "offline" ? "offline" : "none"; }
function yn(v) { return v === null || v === undefined ? ["u", "n/a"] : v ? ["y", "yes"] : ["n", "no"]; }

/* text with the facts the policies do not contain marked up */
function markAnswer(text, g) {
  const bad = new Set((g && g.invented_citations) || []); const nums = new Set((g && g.unseen_numbers) || []);
  const out = [];
  for (const piece of String(text).split(/(\[[^\[\]]*\]|\d+)/)) {
    const inner = piece.startsWith("[") ? piece.slice(1, -1) : piece;
    if (piece.startsWith("[") && bad.has(inner)) out.push(h("mark", { class: "flag", title: "Not a document in the corpus" }, piece, h("span", { class: "sr" }, " (invented citation)")));
    else if (/^\d+$/.test(piece) && nums.has(piece)) out.push(h("mark", { class: "flag", title: "This number is in none of the policy documents" }, piece, h("span", { class: "sr" }, " (number not in any document)")));
    else out.push(piece);
  }
  return out;
}

function tokenBar(t, label) {
  const parts = [["system", "System rules"], ["examples", "Examples"], ["context", "Documents"], ["question", "Question"]];
  const total = Math.max(t.total, 1);
  return h("div", { class: "tokbar-wrap" },
    h("div", { class: "tokbar", role: "img", "aria-label": `${label || "Prompt"}: ${t.total} tokens. ` + parts.map(([k, n]) => `${n} ${t[k]}`).join(", ") },
      parts.filter(([k]) => t[k] > 0).map(([k]) => h("i", { class: "tk tk-" + k, vars: { "--w": (t[k] / total * 100).toFixed(2) + "%" } }))),
    h("div", { class: "tok-legend" }, parts.filter(([k]) => t[k] > 0).map(([k, n]) => h("span", {}, h("b", { class: "sw tk-" + k }), `${n} ${t[k]}`))));
}

function answerCard(r, opts = {}) {
  const c = r.checks || {};
  const rows = [["Cited the expected doc", c.cited_expected], ["Abstained correctly", c.abstained_correctly], ["Citation IDs consistent", r.scores.citation_ids_valid], ["Concise (80 words or fewer)", r.scores.concise]];
  const cites = r.source_ids.length
    ? r.source_ids.map((id) => h("span", { class: "cite" + (r.evidence.some((e) => e.doc_id === id && e.selected) ? " ok" : (r.grounding.invented_citations.includes(id) ? " bad" : "")) }, `[${id}]`))
    : [h("span", { class: "cite none" }, "no citation")];
  const g = r.grounding || { invented_citations: [], unseen_numbers: [] };
  const warn = [];
  if (g.invented_citations.length) warn.push(`Invented citation: ${g.invented_citations.join(", ")}`);
  if (g.unseen_numbers.length) warn.push(`Numbers in no policy document: ${g.unseen_numbers.join(", ")}`);
  return h("article", { class: "card", vars: { "--c": color(r.strategy) } },
    h("h3", {}, opts.title || r.label, h("span", { class: "badge src-" + originClass(r), title: r.model ? `${r.provider} · ${r.model}` : "" }, r.label_source)),
    r.abstained ? h("p", { class: "abstain" }, "Abstained: it would not answer without evidence.") : null,
    h("p", { class: "answer" }, r.answer ? markAnswer(r.answer, g) : "(empty or unparseable reply)"),
    h("div", { class: "cites", "aria-label": "Citations" }, cites),
    warn.length && !opts.noWarn ? h("p", { class: "ground" }, h("span", { "aria-hidden": "true" }, "! "), warn.join(". "), ". Not found in the policy text.") : null,
    opts.noChecks ? null : h("ul", { class: "checks" }, rows.map(([l, v]) => { const [k, t] = yn(v); return h("li", {}, h("span", { class: k, "aria-hidden": "true" }, k === "y" ? "✓" : k === "n" ? "✗" : "–"), `${l}: ${t}`); })),
    h("div", { class: "meta" }, h("span", {}, `${r.tokens.total} prompt tokens`), r.model ? h("span", {}, r.model) : null),
    r.note ? h("p", { class: "note" }, r.note) : null,
    opts.noTokens ? null : tokenBar(r.tokens),
    opts.noEvidence ? null : h("details", { class: "evidence" }, h("summary", {}, r.strategy === "style_only" ? "Documents seen: none" : `Documents in the prompt (${r.evidence.filter((e) => e.selected).length} of ${r.evidence.length})`),
      h("ul", {}, r.evidence.map((e) => h("li", { class: e.selected ? "" : "off" }, `${e.selected ? "in" : "out"} · ${e.doc_id} · ${e.score}`, h("span", { class: "bar", vars: { "--w": Math.min(100, e.score * 160) + "px" } }))))));
}
function loadingCard(k, title) {
  return h("article", { class: "card loading", vars: { "--c": color(k) } }, h("h3", {}, title || SC[k], h("span", { class: "badge" }, "running")), h("p", { class: "answer" }, "Waiting for the model"));
}

/* quiz and lesson helpers live in learn.js; shared small widgets */
function slider(id, label, min, max, step, value, onInput, fmt = (v) => v) {
  const out = h("output", { for: id }, fmt(value));
  const inp = h("input", { type: "range", id, min, max, step, value });
  inp.addEventListener("input", () => { out.textContent = fmt(+inp.value); onInput(+inp.value); });
  return h("label", { class: "slider", for: id }, h("span", {}, label, " ", out), inp);
}
function debounce(fn, ms = 200) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
function questionPicker(onPick, selectedId = "q1", name = "q") {
  const reqs = state.learn.requests;
  const box = h("div", { class: "samples", role: "radiogroup", "aria-label": "Support requests" });
  const draw = (sel) => box.replaceChildren(...reqs.map((r) => h("button", { class: "sample", type: "button", role: "radio", "aria-checked": String(r.request_id === sel), onclick: () => { draw(r.request_id); onPick(r); } },
    r.question, h("small", {}, `${r.request_id} · ${r.intent} · expects ${r.expected_doc}`))));
  draw(selectedId);
  return box;
}
