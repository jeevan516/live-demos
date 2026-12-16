"use strict";
/* Router, header controls and boot. */
function route() {
  const [, section = "learn", arg] = location.hash.split("/");
  for (const n of ["learn", "playground", "results"]) { const a = $("#n-" + n); a.toggleAttribute("aria-current", n === section); if (n === section) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); }
  document.title = "Strategy Lab · " + section[0].toUpperCase() + section.slice(1);
  if (section === "playground") renderPlayground();
  else if (section === "results") renderResults();
  else renderLearn(Math.min(Math.max(parseInt(arg || "0", 10) || 0, 0), 5));
  const target = $("#view h2");
  if (target && !route.first) target.focus({ preventScroll: true });
  route.first = false;
  $("#view").scrollTop = 0;
}
route.first = true;
window.addEventListener("hashchange", route);

$("#theme").addEventListener("click", () => {
  const cur = document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const next = cur === "dark" ? "light" : "dark";
  localStorage.setItem("lab-theme", next); applyTheme(next);
});
function paintOffline() { const b = $("#offline"); b.setAttribute("aria-pressed", String(state.offline)); b.textContent = state.offline ? "Offline: on" : "Offline"; paintProvider(); }
function paintProvider() {
  const p = state.learn.provider; const chip = $("#provider");
  if (window.LAB_DEMO) { chip.textContent = "demo · recorded real runs"; chip.className = "chip sim"; return; }
  if (state.offline) { chip.textContent = "offline · cached examples only"; chip.className = "chip sim"; }
  else if (p.live) { chip.textContent = `${p.chain} · live`; chip.className = "chip live"; }
  else { chip.textContent = "no key · cached and offline examples"; chip.className = "chip sim"; }
}
$("#offline").addEventListener("click", () => { state.offline = !state.offline; localStorage.setItem("lab-offline", state.offline ? "1" : "0"); paintOffline(); });

(async function () {
  try {
    state.learn = await api("/api/learn");
  } catch (e) {
    $("#view").replaceChildren(h("p", { class: "status err" }, "The Lab could not load: " + e.message));
    return;
  }
  paintOffline();
  route();
})();
