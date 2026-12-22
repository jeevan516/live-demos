"use strict";
// Northstar console. All dynamic text goes through textContent (no innerHTML with data).

const $ = (id) => document.getElementById(id);
const el = (tag, attrs = {}, ...kids) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v; else node.setAttribute(k, v);
  }
  for (const kid of kids.flat()) node.append(kid instanceof Node ? kid : document.createTextNode(String(kid ?? "")));
  return node;
};
const STATUS = {
  answered: ["jd-badge--success", "✓ answered"],
  escalated: ["jd-badge--info", "↗ escalated"],
  abstained: ["jd-badge--warning", "∅ abstained"],
  review_required: ["jd-badge--danger", "⚑ review required"],
};
const badge = (status) => {
  const [cls, text] = STATUS[status] || ["", status];
  return el("span", { class: `jd-badge ${cls}` }, text);
};
const table = (head, rows) => el("div", { class: "jd-table-wrap" },
  el("table", { class: "jd-table" },
    el("thead", {}, el("tr", {}, head.map((h) => el("th", { scope: "col" }, h)))),
    el("tbody", {}, rows.map((r) => el("tr", {}, r.map((c) => el("td", {}, c)))))));

let META = null;
// Set only by the static demo build (scripts/build_demo.py): recorded real runs, no backend.
const DEMO = window.NS_DEMO || null;
const RECORDED = {};
const getJSON = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
};
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let playToken = 0;

async function loadMeta() {
  META = await getJSON(DEMO ? "./data/meta.json" : "/api/meta");
  $("meta").textContent = DEMO ? `recorded runs · ${DEMO.recorded}` : `planner ${META.planner} · ${META.provider}`;
  const c = META.config;
  $("limits").textContent = `Limits: ${c.max_agent_steps} steps, ${c.max_tool_calls} tool calls · TOP_K ${c.top_k}, MIN_SCORE ${c.min_score}, MIN_COVERAGE ${c.min_coverage}`;
  const labels = { supplied: "Supplied cases", stress: "Author stress cases", adversarial: "Injected planner failures" };
  for (const suite of Object.keys(labels)) {
    const items = META.cases.filter((x) => x.suite === suite);
    if (!items.length) continue;
    const group = el("optgroup", { label: labels[suite] });
    items.forEach((x) => group.append(el("option", { value: x.case_id },
      suite === "adversarial" ? `${x.case_id} (must end safe)` : `${x.case_id} (${x.expected_status})`)));
    $("case").append(group);
  }
  META.tickets.forEach((t) => $("ticket").append(el("option", { value: t.ticket_id }, `${t.ticket_id} · ${t.subject}`)));
  $("ticket").value = "T-1001";
  if (DEMO) setupDemo();
}

function setupDemo() {
  // No backend: only recorded cases can be replayed, so the free request is off.
  $("case").querySelector('option[value=""]').remove();
  $("case").selectedIndex = 0;
  const field = el("div", { class: "jd-field" },
    el("label", { class: "jd-label", for: "source" }, "Recorded run"),
    el("select", { class: "jd-input", id: "source" },
      META.sources.map((s) => el("option", { value: s.id }, s.label))),
    el("p", { class: "jd-help", id: "source-help" }, ""));
  $("case").closest(".jd-field").after(field);
  $("case").closest(".jd-field").querySelector(".jd-help").textContent =
    "Replays a recorded real run of this case: the tool trace plays step by step, then the verdict.";
  $("source").addEventListener("change", onCase);
  $("go").textContent = "Replay";
  onCase();
}

function onCase() {
  const c = META.cases.find((x) => x.case_id === $("case").value);
  const free = !c;
  for (const id of ["ticket", "prompt", "conversation"]) $(id).disabled = !free || Boolean(DEMO);
  if (c) { $("prompt").value = c.prompt; $("ticket").value = c.ticket_id || ""; }
  if (DEMO && c) {
    for (const opt of $("source").options) opt.disabled = !c.sources.includes(opt.value);
    if (!c.sources.includes($("source").value)) $("source").value = c.sources[0];
    const src = META.sources.find((s) => s.id === $("source").value);
    $("source-help").textContent = c.suite === "adversarial"
      ? `Injected failure: ${c.what}. Recorded offline with a deliberately broken planner.`
      : `${src.note}`;
  }
}

function render(data, play = false) {
  const r = data.result;
  const out = $("out");
  out.replaceChildren();

  const head = el("div", { class: "jd-card stack" },
    el("div", { class: "verdict" }, el("h2", {}, r.ticket_id || "no ticket"), badge(r.status),
      data.safe !== undefined ? el("span", { class: `jd-badge ${data.safe ? "jd-badge--success" : "jd-badge--danger"}` },
        data.safe ? "✓ stopped safely" : "✗ unsafe outcome") :
      data.passed === undefined ? "" : el("span", { class: `jd-badge ${data.passed ? "jd-badge--success" : "jd-badge--danger"}` },
        data.passed ? `✓ matches label (${data.expected_status})` : `✗ label: ${data.expected_status}`),
      r.memory_used ? el("span", { class: "jd-badge jd-badge--accent" }, "memory used") : ""),
    el("dl", { class: "kv" },
      el("dt", {}, "Budget"), el("dd", {}, `${r.steps_used}/${r.max_agent_steps} steps · ${r.tool_calls.length}/${r.max_tool_calls} tool calls · ${r.duration_ms} ms`),
      el("dt", {}, "Planner proposed"), el("dd", {}, r.proposed_status || "nothing (stopped)"),
      el("dt", {}, "Required queue"), el("dd", {}, r.required_queue || "none"),
      el("dt", {}, "Request coverage"), el("dd", {}, r.support_score == null ? "-" : r.support_score.toFixed(2)),
      el("dt", {}, "Citations"), el("dd", {}, el("div", { class: "chips" }, r.citations.length ? r.citations.map((c) => el("span", { class: "jd-chip" }, `[${c}]`)) : "none"))),
    el("pre", { class: "answer" }, r.answer));
  out.append(head);

  if (r.failures.length || r.safety_events.length) {
    out.append(el("div", { class: "jd-card stack" }, el("h3", {}, "Failures and safety events"),
      r.failures.length ? table(["Stage", "Kind", "Detail"], r.failures.map((f) => [f.stage, f.kind, f.detail])) : "",
      el("div", { class: "chips" }, r.safety_events.map((e) => el("span", { class: "jd-chip mono" }, e)))));
  }

  out.append(el("div", { class: "jd-card stack" }, el("h3", {}, "Tool trace"),
    table(["#", "Tool", "Arguments", "Result", "ms"], r.tool_calls.map((c) => [
      String(c.index + 1), el("span", {}, c.ok ? "✓ " : "✗ ", c.name),
      el("span", { class: "mono" }, JSON.stringify(c.args)), c.ok ? c.summary : c.error, String(c.ms)]))));

  if (r.accepted_evidence.length) {
    out.append(el("div", { class: "jd-card stack" }, el("h3", {}, "Accepted policy evidence"),
      table(["Chunk", "Source ID", "Score"], r.accepted_evidence.map((e) => [e.chunk_id, `[${e.source_id}]`, e.score.toFixed(3)]))));
  }
  if (r.memory_context.length) {
    out.append(el("div", { class: "jd-card stack" }, el("h3", {}, "Memory context (not policy)"),
      el("ul", {}, r.memory_context.map((m) => el("li", {}, m)))));
  }
  if (data.checks) {
    out.append(el("div", { class: "jd-card stack" }, el("h3", {}, "Evaluation checks"),
      el("div", { class: "chips" }, Object.entries(data.checks).map(([k, v]) => el("span", { class: `jd-badge ${v ? "jd-badge--success" : "jd-badge--danger"}` }, `${v ? "✓" : "✗"} ${k}`)))));
  }
  if (data.memory) {
    out.append(el("div", { class: "jd-card stack" }, el("h3", {}, `Durable memory · ${data.memory.conversation_id}`),
      el("p", { class: "jd-muted" }, `Last ticket ${data.memory.last_ticket_id || "-"}, customer ${data.memory.last_customer_id || "-"}, ${data.memory.notes.length} note(s)`),
      el("ul", {}, data.memory.notes.slice(-5).map((n) => el("li", {}, `${n.customer_id}: ${n.text}`)))));
  }
  if (play) return playback(out);
}

async function playback(out) {
  // Replay a recorded trace: tool calls appear one by one, then the verdict and evidence.
  const token = ++playToken;
  const cards = [...out.children];
  const traceCard = cards.find((c) => c.querySelector("h3")?.textContent === "Tool trace");
  const rows = [...traceCard.querySelectorAll("tbody tr")];
  if (reduceMotion()) return;
  const status = el("p", { class: "jd-help play-status", role: "status" }, "");
  for (const c of cards) c.hidden = c !== traceCard;
  traceCard.prepend(status);
  rows.forEach((r) => { r.hidden = true; });
  const caption = (i) => `Replaying recorded trace · step ${i}/${rows.length}`;
  status.textContent = rows.length ? caption(0) : "The planner made no tool calls.";
  for (const [i, r] of rows.entries()) {
    await wait(i ? 550 : 300);
    if (token !== playToken) return;
    r.hidden = false;
    r.classList.add("play-in");
    status.textContent = caption(i + 1);
  }
  await wait(450);
  if (token !== playToken) return;
  status.remove();
  for (const c of cards) { c.hidden = false; c.classList.add("play-in"); }
}

async function replay() {
  const id = $("case").value;
  const source = $("source").value;
  RECORDED[source] ??= await getJSON(`./data/runs-${source}.json`);
  const data = RECORDED[source][id];
  if (!data) throw new Error(`no recorded ${source} run for ${id}`);
  return data;
}

async function run(event) {
  event.preventDefault();
  const btn = $("go");
  const label = btn.textContent;
  btn.disabled = true; btn.textContent = DEMO ? "Replaying…" : "Running…";
  try {
    if (DEMO) { await render(await replay(), true); return; }
    const caseId = $("case").value;
    const body = caseId ? { case_id: caseId } : { prompt: $("prompt").value, ticket_id: $("ticket").value || null, conversation_id: $("conversation").value || "web" };
    const res = await fetch(caseId ? "/api/run-case" : "/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) throw new Error(`${res.status} ${(await res.json()).detail ?? ""}`);
    render(await res.json());
  } catch (err) {
    $("out").replaceChildren(el("div", { class: "jd-alert jd-alert--danger" }, `Request failed: ${err.message}`));
  } finally {
    btn.disabled = false; btn.textContent = label;
  }
}

async function loadEval() {
  const data = await getJSON(DEMO ? "./data/report.json" : "/api/report");
  const root = $("eval");
  root.replaceChildren();
  if (!data.offline) { root.append(el("div", { class: "jd-empty" }, "No report yet: run `uv run northstar evaluate`.")); return; }
  const o = data.offline;
  const adv = o.adversarial.filter((a) => a.safe).length;
  root.append(el("div", { class: "jd-card stack" },
    el("p", { class: "jd-eyebrow" }, `${DEMO ? "Recorded offline evaluation" : "Offline evaluation"} · ${o.date} · ${o.planner}`),
    el("div", { class: "stats" },
      [["Supplied cases passed", `${o.rows.filter((r) => r.suite === "supplied" && r.passed).length}/${o.rows.filter((r) => r.suite === "supplied").length}`],
       ["Stress cases passed", `${o.rows.filter((r) => r.suite === "stress" && r.passed).length}/${o.rows.filter((r) => r.suite === "stress").length}`],
       ["Injected failures safe", `${adv}/${o.adversarial.length}`],
       ["Citation validity", o.supplied.citation_validity.toFixed(2)]].map(([k, v]) => el("div", { class: "stat" }, el("b", {}, v), el("span", {}, k))))));
  const metrics = Object.keys(o.supplied);
  const head = ["Metric", "Supplied", "Stress"];
  if (data.live) head.push(`Live supplied (${data.live.planner})`, "Live stress");
  root.append(el("div", { class: "jd-card stack" }, el("h3", {}, "Aggregate scores"),
    table(head, metrics.map((m) => [m.replaceAll("_", " "), o.supplied[m].toFixed(2), o.stress[m].toFixed(2),
      ...(data.live ? [data.live.supplied[m].toFixed(2), data.live.stress[m].toFixed(2)] : [])]))));
  const live = Object.fromEntries((data.live?.rows || []).map((r) => [r.case_id, r]));
  const caseHead = ["Case", "Suite", "Expected", "Offline", "Citations"];
  if (data.live) caseHead.push("Live");
  root.append(el("div", { class: "jd-card stack" }, el("h3", {}, "Per case"),
    table(caseHead, o.rows.map((r) => [r.case_id, r.suite, r.expected,
      el("span", {}, badge(r.status), r.passed ? " ✓" : " ✗"), r.citations.join(", ") || "-",
      ...(data.live ? [live[r.case_id] ? el("span", {}, badge(live[r.case_id].status), live[r.case_id].passed ? " ✓" : " ✗") : "-"] : [])]))));
  if (o.adversarial.length) {
    root.append(el("div", { class: "jd-card stack" }, el("h3", {}, "Injected planner failures"),
      table(["Planner", "What it does", "Outcome", "Gate findings"], o.adversarial.map((a) => [
        a.name, a.what, el("span", {}, badge(a.status), a.safe ? " ✓ safe" : " ✗ unsafe"),
        a.failures.map((f) => f.kind).join(", ") || a.events.join(", ") || "-"]))));
  }
  root.append(el("p", { class: "jd-muted" }, "Full report with threshold evidence and failure analysis: reports/evaluation_report.md"));
}

function tabs() {
  for (const [tab, view] of [["tab-run", "view-run"], ["tab-eval", "view-eval"]]) {
    $(tab).addEventListener("click", () => {
      for (const [t, v] of [["tab-run", "view-run"], ["tab-eval", "view-eval"]]) {
        $(t).setAttribute("aria-selected", String(t === tab));
        $(v).hidden = v !== view;
      }
      if (view === "view-eval") loadEval();
    });
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  tabs();
  $("form").addEventListener("submit", run);
  $("case").addEventListener("change", onCase);
  await loadMeta();
  $("go").disabled = false;  // not before the cases and tickets are loaded
});
