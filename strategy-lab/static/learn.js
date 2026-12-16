"use strict";
/* Learn path: lesson list, lesson frame, quiz. Each lesson's experiment is registered by lessonN.js. */
const LESSON_UI = {};

function lessonNav(current) {
  const L = state.learn.lessons;
  return h("nav", { class: "lesson-list", "aria-label": "Lessons" },
    h("h2", {}, "Learn path"),
    h("p", { class: "sub" }, "Five short lessons that mirror the five notebooks."),
    h("ol", {}, L.map((l) => {
      const sc = progress.score(l.id, l);
      const tried = progress.lesson(l.id).tried;
      return h("li", {}, h("a", { href: `#/learn/${l.id}`, "aria-current": l.id === current ? "page" : false },
        h("span", { class: "num" + (sc.done ? " done" : "") }, sc.done ? "✓" : l.id),
        h("span", { class: "lt" }, l.title, h("small", {}, l.short)),
        h("span", { class: "sc" }, sc.done ? `${sc.right}/${sc.total}` : tried ? "tried" : "")));
    })),
    h("button", { class: "ghost reset-progress", type: "button", onclick: () => { if (confirm("Clear lesson progress and quiz answers on this device?")) { localStorage.removeItem(PROG_KEY); renderLearn(current); } } }, "Reset progress"));
}

function quizBlock(lesson) {
  const box = h("section", { class: "quiz", "aria-labelledby": "quiz-h" });
  const draw = () => {
    const cur = progress.lesson(lesson.id);
    const sc = progress.score(lesson.id, lesson);
    box.replaceChildren(...[
      h("h3", { id: "quiz-h" }, "Check yourself"),
      sc.done ? h("p", { class: "quiz-score", role: "status" }, `You got ${sc.right} of ${sc.total}.`, " ", h("button", { class: "ghost", type: "button", onclick: () => { progress.set(lesson.id, (c) => { c.answers = {}; }); draw(); } }, "Try again")) : null,
      ...lesson.quiz.map((qq, qi) => {
        const picked = cur.answers[qi];
        const answered = picked !== undefined;
        return h("fieldset", { class: "q", disabled: answered },
          h("legend", {}, `${qi + 1}. ${qq.q}`),
          qq.options.map((opt, oi) => {
            const cls = answered ? (oi === qq.answer ? "right" : oi === picked ? "wrong" : "") : "";
            return h("button", { type: "button", class: "opt " + cls, "aria-pressed": String(picked === oi), onclick: () => { progress.set(lesson.id, (c) => { c.answers[qi] = oi; }); draw(); const f = box.querySelectorAll("fieldset")[qi]; const fb = f && f.querySelector(".fb"); if (fb) fb.focus(); } },
              h("span", { class: "mk", "aria-hidden": "true" }, answered && oi === qq.answer ? "✓" : answered && oi === picked ? "✗" : "○"), opt);
          }),
          answered ? h("p", { class: "fb " + (picked === qq.answer ? "ok" : "no"), tabindex: "-1", role: "status" }, h("b", {}, picked === qq.answer ? "Correct. " : "Not quite. "), qq.why) : null);
      })].filter(Boolean));
  };
  draw();
  return box;
}

function renderLesson(id) {
  const lesson = state.learn.lessons.find((l) => l.id === id);
  const idx = state.learn.lessons.indexOf(lesson);
  const saw = h("section", { class: "saw", hidden: true, "aria-labelledby": "saw-h" },
    h("h3", { id: "saw-h" }, "What you just saw"),
    h("p", { class: "live-obs", role: "status", "aria-live": "polite" }),
    h("ul", {}, lesson.takeaway.map((t) => h("li", {}, t))));
  const seen = progress.lesson(id).tried;
  saw.hidden = !seen;
  const ctx = {
    lesson,
    observe(text) { saw.querySelector(".live-obs").textContent = text || ""; },
    done(text) { saw.hidden = false; if (text !== undefined) this.observe(text); if (!progress.lesson(id).tried) progress.set(id, (c) => { c.tried = true; }); },
    status: h("p", { class: "status", role: "status", "aria-live": "polite" }),
  };
  const stage = h("div", { class: "stage" });
  const prev = state.learn.lessons[idx - 1], next = state.learn.lessons[idx + 1];
  const frame = h("article", { class: "lesson" },
    h("header", { class: "lesson-head" },
      h("p", { class: "eyebrow" }, `Lesson ${lesson.id} of 5 · notebook ${String(lesson.id).padStart(2, "0")}`),
      h("h2", { tabindex: "-1", id: "lesson-title" }, lesson.title),
      h("p", { class: "sub" }, lesson.short)),
    h("section", { class: "explain", "aria-label": "Explanation" }, lesson.explain.map((p) => h("p", {}, p))),
    h("section", { class: "try", "aria-labelledby": "try-h" }, h("h3", { id: "try-h" }, "Try it"), h("p", { class: "task" }, lesson.experiment), stage, ctx.status),
    saw,
    quizBlock(lesson),
    h("nav", { class: "pager", "aria-label": "Lesson navigation" },
      prev ? h("a", { class: "btn", href: `#/learn/${prev.id}` }, "← ", prev.title) : h("span", {}),
      next ? h("a", { class: "btn primary-link", href: `#/learn/${next.id}` }, next.title, " →") : h("a", { class: "btn primary-link", href: "#/playground" }, "Open the Playground →")));
  LESSON_UI[id](stage, ctx);
  return frame;
}

function renderLearn(id) {
  const root = $("#view");
  root.className = "view learn";
  if (!id) {
    // landing: the map of the path
    root.replaceChildren(lessonNav(0), h("div", { class: "lesson-wrap" }, h("article", { class: "lesson welcome" },
      h("p", { class: "eyebrow" }, "Start here"),
      h("h2", { tabindex: "-1", id: "lesson-title" }, "When to use RAG, fine-tuning or both"),
      h("p", {}, "This Lab lets you find out by trying things. Each lesson has a short explanation, one experiment on a small support-desk example, and a quick quiz. Answers come from real models when they are available, and from saved examples when they are not, and every answer says which."),
      h("div", { class: "path-cards" }, state.learn.lessons.map((l) => h("a", { class: "path-card", href: `#/learn/${l.id}` }, h("b", {}, `${l.id}. ${l.title}`), h("span", {}, l.short)))),
      h("a", { class: "btn primary-link", href: "#/learn/1" }, "Start lesson 1 →"))));
    return;
  }
  const frame = renderLesson(id);
  root.replaceChildren(lessonNav(id), h("div", { class: "lesson-wrap" }, frame));
  document.title = `${state.learn.lessons[id - 1].title} · Strategy Lab`;
}
document.addEventListener("progress", () => { const nav = $(".lesson-list"); if (nav && state.learn) { const cur = $(".lesson-list a[aria-current]"); const id = cur ? +cur.getAttribute("href").split("/").pop() : 0; nav.replaceWith(lessonNav(id)); } });
