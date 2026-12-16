"use strict";
/* Lesson 2: which data does which job; find and close the coverage gap. */
LESSON_UI[2] = function (root, ctx) {
  const L = state.learn;
  const roles = [
    ["retrieval", "Retrieval corpus", "rag", "Source of truth. Searched at answer time and cited."],
    ["behaviour", "Behaviour examples", "style_only", "Show the reply to copy: tone, format, refusals."],
    ["evaluation", "Evaluation requests", "hybrid", "Held out. Only used to measure the system."],
  ];
  const inspect = h("div", { class: "roles" }, roles.map(([key, name, strat, blurb]) => {
    const items = key === "retrieval" ? sessionDocs().map((d) => [d.title, d.text, d.doc_id])
      : key === "behaviour" ? sessionExamples().map((e) => [`${e.intent}: "${e.user}"`, e.assistant, e.intent])
      : L.requests.map((r) => [r.question, `Expected source: ${r.expected_doc}. Tone: ${r.preferred_tone}.`, r.request_id]);
    return h("section", { class: "role", vars: { "--c": color(strat) } },
      h("h4", {}, name, h("span", {}, `${items.length} records`)), h("p", {}, blurb),
      items.map(([t, body]) => h("details", {}, h("summary", {}, t), h("p", {}, body))));
  }));

  /* sorting game: six mixed records */
  const pool = [
    ["Refund policy", "retrieval", `Document · ${L.documents[0].doc_id}`],
    ["I need more time.", "behaviour", "Example · programme"],
    ["How should I ask for more time on a project deadline?", "evaluation", "Request · q5"],
    ["API rate limits", "retrieval", `Document · api-rate-limit`],
    ["Our client gets HTTP 429.", "behaviour", "Example · technical"],
    ["I changed phones and lost MFA. Can I send my passport in chat?", "evaluation", "Request · q3"],
  ];
  const result = h("p", { class: "live-obs", role: "status", "aria-live": "polite" });
  let right = 0, tried = 0;
  const game = pool.map(([text, role, tag]) => {
    const row = h("div", { class: "sortrow" }, h("div", { class: "what" }, text, h("small", {}, tag)), h("div", { class: "pick", role: "group", "aria-label": `Role for: ${text}` }));
    const pick = row.querySelector(".pick");
    roles.forEach(([key, name]) => pick.append(h("button", { type: "button", onclick: () => {
      tried++; const ok = key === role; if (ok) right++;
      pick.querySelectorAll("button").forEach((b) => (b.disabled = true));
      const btns = [...pick.children];
      btns[roles.findIndex((r) => r[0] === role)].classList.add("right");
      if (!ok) btns[roles.findIndex((r) => r[0] === key)].classList.add("wrong");
      pick.append(h("span", { class: "sr" }, ok ? "Correct" : `Not quite, it is ${role}`));
      result.textContent = `${right} of ${tried} sorted correctly.${tried === pool.length ? (right === pool.length ? " Every record has one job." : " Re-read the three jobs above and try the grid below.") : ""}`;
      if (tried === pool.length) ctx.done();
    } }, key === "retrieval" ? "Retrieval" : key === "behaviour" ? "Behaviour example" : "Evaluation")));
    return row;
  });

  /* coverage grid and the gap */
  const grid = h("div", {}), form = h("div", {});
  async function drawGrid() {
    let data;
    try { data = await api("/api/readiness", { docs: state.session.docs, examples: state.session.examples }); } catch (e) { grid.textContent = e.message; return; }
    const gaps = data.gaps;
    grid.replaceChildren(
      h("div", { class: "table-scroll" }, h("table", { class: "cov" },
        h("caption", { class: "sr" }, "Coverage by intent: evaluation requests against behaviour examples"),
        h("thead", {}, h("tr", {}, h("th", {}, "Intent"), h("th", {}, "Evaluation requests"), h("th", {}, "Behaviour examples"), h("th", {}, "Status"))),
        h("tbody", {}, data.coverage.map((c) => h("tr", {}, h("td", {}, c.intent), h("td", {}, c.requests), h("td", { class: c.gap ? "gap" : "" }, c.examples),
          h("td", {}, c.gap ? h("span", { class: "zero" }, "✗ gap: requests but no example") : "✓ covered")))))),
      gaps.length ? h("div", { class: "callout bad" }, h("b", {}, `Gap found: ${gaps.join(", ")}. `), "These requests are evaluated, but no example teaches the desired reply. A model trained or prompted on this data has never seen that behaviour.") : h("div", { class: "callout good" }, h("b", {}, "No gaps. "), "Every evaluated intent now has an example. It is saved for this session and appears in the Playground."),
      h("h4", {}, "Policy wording copied into examples"),
      data.overlaps.length ? h("ul", {}, data.overlaps.map((o) => h("li", {}, h("code", {}, `"${o.phrase}"`), ` appears in the ${o.intent} example and in ${o.doc_id}. If that fact changes, the example keeps teaching the old one.`)))
        : h("p", { class: "sub" }, "None found."));
    form.replaceChildren(gaps.length ? gapForm(gaps[0]) : h("button", { class: "ghost", type: "button", onclick: () => { state.session.examples = null; drawGrid(); } }, "Remove my example and show the gap again"));
    if (!gaps.length) ctx.done("Adding one billing example closed the gap. The data is ready for that intent.");
  }
  function gapForm(intent) {
    const user = h("textarea", { id: "gap-user", rows: 2, maxlength: 300 }, "My invoice has the wrong company name.");
    const asst = h("textarea", { id: "gap-asst", rows: 3, maxlength: 500 }, "Thanks for flagging it. Please send the correct legal company name and billing address, and we will correct the invoice. Your plan and amount stay the same.");
    if (window.LAB_DEMO) { user.readOnly = true; asst.readOnly = true; }
    return h("div", { class: "panel" }, h("h4", {}, `Write the missing ${intent} example`),
      h("label", { class: "field", for: "gap-user" }, "Customer says", user),
      h("label", { class: "field", for: "gap-asst" }, "The reply you want repeated", asst),
      window.LAB_DEMO ? h("p", { class: "sub" }, "Demo: the example text is fixed so the recorded coverage check applies.") : null,
      h("p", { class: "sub" }, "Keep the pattern in the reply and leave changing facts (days, limits) to the policy documents."),
      h("button", { class: "primary", type: "button", onclick: () => {
        const base = state.session.examples || sessionExamples().map((e) => ({ ...e }));
        state.session.examples = [...base, { intent, tone: "concise", user: user.value.trim() || "Billing question", assistant: asst.value.trim() || "Please send the details." }];
        drawGrid();
      } }, "Add to this session"));
  }
  drawGrid();

  root.append(
    h("h4", {}, "1. Inspect the three kinds of data"), inspect,
    h("h4", {}, "2. Give each record its job"), h("div", {}, game), result,
    h("h4", {}, "3. Spot the gap"), grid, form);
};
