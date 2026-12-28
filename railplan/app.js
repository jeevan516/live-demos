// railplan web. Every number on the odds side comes from Blood (railweb.wasm):
//   catch_chance(p10, p50, p90, minutes) -> 0..1
//   minutes_for(p10, p50, p90, target)   -> minutes
//   fill_curve(p10, p50, p90, max, out)  -> writes the curve into `out`
// This file only loads the data, wires the controls and paints.
"use strict";

const MAX_MIN = 30;
const SAMPLES = 121;

const T = {
  en: {
    skip: "Skip to the planner",
    tag: "written in Blood · runs in your browser as WebAssembly",
    h1a: "Will I make", h1b: "my change?",
    lede: "Pick a train and the minutes you have to change. The odds come from 3.5 KB of Blood compiled to WebAssembly, using the same delay curve as the rail planner.",
    copy: "copy", copied: "copied",
    train: "Train", change: "Minutes to change", history: "What this train did before",
    stops: "stops seen", mean: "mean delay", late5: "over 5 min late", cancel: "cancelled",
    odds: "Your odds",
    cap: "Share of trains that arrive within x minutes of plan",
    need75: "for 75 %", need90: "for 90 %",
    data: "Forecasts: snapshot of the rail planner (a year of DB history, 174.5 M stops), taken 28 Dec 2026. The odds leave out cancellations.",
    back: "Jeevan D · portfolio", more: "more live demos",
    allLines: "all lines",
    oddsText: (m) => `chance to make a ${m}-minute change`,
    verdict: { safe: "Safe", likely: "Likely", coin: "Coin flip", risky: "Risky" },
    min: (x) => `${x} min`,
    chartLabel: (s, m, p) => `Delay curve for ${s}: ${p} % of trains arrive within ${m} minutes.`,
    check: (ok, n) => `Checked in this page: for ${ok} of ${n} trains, Blood's answer for a 6-minute change equals the rail planner's.`,
    loadFail: "Could not load the WebAssembly module. Try a current browser.",
    hoodT: "Under the hood", hoodS: "What runs where on this page.",
    r1: "your odds", r2: "minutes for 75 % and 90 %", r3: "121 points of the chart",
    r5: "loads, wires, paints", r6: "no imports, no JS glue",
    bytes: (n) => `${n.toLocaleString("en-GB")} bytes, loaded`,
    playT: "Play with Blood", playS: "Type your own forecast and Blood recomputes it instantly. Then try the same on your machine.",
    labT: "Your own forecast (minutes late)", labMin: "change", cmdT: "On your machine",
    c1: "start a package", c2: "run the tests that sit next to the code", c3: "build and run main",
    c4: "WebAssembly, once main.blood has an @export fn and package.blood lists it (below)", c5: "the built-in tour of the language",
    c6: "Rules that bite first: no `let mut`, no `as` casts, printing needs `needs { std.sys.Stdio }`.",
    lab: (c, m, n75, n90) => `catch_chance(...) = ${c}  → ${Math.round(c * 100)} % for a ${m}-min change\nminutes_for(..., 0.75) = ${n75}\nminutes_for(..., 0.90) = ${n90}`,
    labBad: "p10, p50, p90 and the change must be numbers from 0 to 120.",
    dataFail: "Could not load the train data (trips.json). Reload to try again.",
  },
  de: {
    skip: "Zum Planer springen",
    tag: "in Blood geschrieben · läuft im Browser als WebAssembly",
    h1a: "Schaffe ich", h1b: "den Umstieg?",
    lede: "Zug und Umstiegszeit wählen. Die Chancen rechnet 3,5 KB Blood, kompiliert zu WebAssembly, mit derselben Verspätungskurve wie der Bahn-Planer.",
    copy: "kopieren", copied: "kopiert",
    train: "Zug", change: "Minuten zum Umsteigen", history: "Was dieser Zug bisher tat",
    stops: "gesehene Halte", mean: "mittlere Verspätung", late5: "über 5 Min. zu spät", cancel: "ausgefallen",
    odds: "Deine Chancen",
    cap: "Anteil der Züge, die höchstens x Minuten nach Plan ankommen",
    need75: "für 75 %", need90: "für 90 %",
    data: "Prognosen: Momentaufnahme des Bahn-Planers (ein Jahr DB-Historie, 174,5 Mio. Halte), Stand 28.12.2026. Ausfälle sind nicht eingerechnet.",
    back: "Jeevan D · Portfolio", more: "weitere Live-Demos",
    allLines: "alle Linien",
    oddsText: (m) => `Chance, einen Umstieg mit ${m} Minuten zu schaffen`,
    verdict: { safe: "Sicher", likely: "Wahrscheinlich", coin: "Münzwurf", risky: "Riskant" },
    min: (x) => `${x} Min.`,
    chartLabel: (s, m, p) => `Verspätungskurve für ${s}: ${p} % der Züge kommen innerhalb von ${m} Minuten an.`,
    check: (ok, n) => `In dieser Seite geprüft: Bei ${ok} von ${n} Zügen stimmt Bloods Antwort für 6 Minuten mit dem Bahn-Planer überein.`,
    loadFail: "Das WebAssembly-Modul konnte nicht geladen werden. Bitte einen aktuellen Browser nutzen.",
    hoodT: "Unter der Haube", hoodS: "Was auf dieser Seite wo läuft.",
    r1: "deine Chancen", r2: "Minuten für 75 % und 90 %", r3: "121 Punkte der Kurve",
    r5: "lädt, verbindet, zeichnet", r6: "keine Importe, kein JS-Klebecode",
    bytes: (n) => `${n.toLocaleString("de-DE")} Bytes, geladen`,
    playT: "Mit Blood spielen", playS: "Eigene Prognose eintippen, Blood rechnet sofort neu. Danach dasselbe auf dem eigenen Rechner.",
    labT: "Eigene Prognose (Minuten Verspätung)", labMin: "Umstieg", cmdT: "Auf dem eigenen Rechner",
    c1: "ein Paket anlegen", c2: "die Tests direkt neben dem Code ausführen", c3: "main bauen und starten",
    c4: "WebAssembly, sobald main.blood eine @export-Funktion hat und package.blood sie nennt (unten)", c5: "die eingebaute Tour durch die Sprache",
    c6: "Regeln, über die man zuerst stolpert: kein `let mut`, keine `as`-Casts, Ausgabe braucht `needs { std.sys.Stdio }`.",
    lab: (c, m, n75, n90) => `catch_chance(...) = ${c}  → ${Math.round(c * 100)} % bei ${m} Min. Umstieg\nminutes_for(..., 0.75) = ${n75}\nminutes_for(..., 0.90) = ${n90}`,
    labBad: "p10, p50, p90 und der Umstieg müssen Zahlen von 0 bis 120 sein.",
    dataFail: "Die Zugdaten (trips.json) konnten nicht geladen werden. Zum Wiederholen neu laden.",
  },
};

const $ = (id) => document.getElementById(id);
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const state = { lang: "en", trips: [], trip: 0, mins: 6, wasm: null, wasmBytes: 0 };

function fmt(n, digits = 1) {
  return n.toLocaleString(state.lang === "de" ? "de-DE" : "en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function tripLabel(t) {
  const d = new Date(t.when + ":00");
  const day = d.toLocaleDateString(state.lang === "de" ? "de-DE" : "en-GB", { weekday: "short" });
  return `${t.station} · ${t.line || T[state.lang].allLines} · ${day} ${t.when.slice(11)}`;
}

function command(t, m) {
  const q = (s) => (/[\s"]/.test(s) || s === "" ? `"${s}"` : s);
  return `railplan ${q(t.station)} ${t.when} ${q(t.line || "")} ${m}`;
}

// ---- Blood calls ---------------------------------------------------------------------------------

function bloodCurve(t) {
  const e = state.wasm;
  const bytes = SAMPLES * 8;
  const ptr = e.blood_alloc(bytes, 16) >>> 0;
  if (!ptr) return null;
  try {
    e.fill_curve(t.p10, t.p50, t.p90, MAX_MIN, ptr, SAMPLES);
    return Array.from(new Float64Array(e.memory.buffer, ptr, SAMPLES));
  } finally {
    e.blood_free(ptr, bytes);
  }
}

// ---- paint -------------------------------------------------------------------------------------

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function drawChart(curve, mins, chance) {
  const canvas = $("chart");
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const g = canvas.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);

  const pad = { l: 40, r: 12, t: 12, b: 26 };
  const X = (m) => pad.l + (m / MAX_MIN) * (w - pad.l - pad.r);
  const Y = (p) => pad.t + (1 - p) * (h - pad.t - pad.b);
  const ink = cssVar("--ink"), ink2 = cssVar("--ink-2"), rule = cssVar("--rule"), red = cssVar("--red");
  g.font = `11px ${cssVar("--mono")}`;

  // grid: 50 % and 90 % lines, minute ticks
  g.strokeStyle = rule; g.lineWidth = 1; g.fillStyle = ink2;
  g.setLineDash([3, 4]);
  for (const p of [0.5, 0.9]) {
    g.beginPath(); g.moveTo(pad.l, Y(p)); g.lineTo(w - pad.r, Y(p)); g.stroke();
  }
  g.setLineDash([]);
  g.textAlign = "right"; g.textBaseline = "middle";
  for (const p of [0, 0.5, 0.9]) g.fillText(`${Math.round(p * 100)}%`, pad.l - 8, Y(p));
  g.textAlign = "center"; g.textBaseline = "top";
  for (let m = 0; m <= MAX_MIN; m += 5) g.fillText(`${m}`, X(m), h - pad.b + 8);
  g.beginPath(); g.moveTo(pad.l, Y(0)); g.lineTo(w - pad.r, Y(0)); g.strokeStyle = rule; g.stroke();

  // area under the curve up to the chosen minutes: the trains you would catch
  const step = MAX_MIN / (SAMPLES - 1);
  const upto = Math.round(mins / step);
  g.beginPath(); g.moveTo(X(0), Y(0));
  for (let i = 0; i <= upto; i++) g.lineTo(X(i * step), Y(curve[i]));
  g.lineTo(X(mins), Y(0)); g.closePath();
  g.fillStyle = cssVar("--red-soft"); g.fill();

  // the curve
  g.beginPath();
  curve.forEach((p, i) => (i ? g.lineTo(X(i * step), Y(p)) : g.moveTo(X(0), Y(p))));
  g.strokeStyle = ink; g.lineWidth = 2; g.lineJoin = "round"; g.stroke();

  // marker
  g.beginPath(); g.moveTo(X(mins), Y(0)); g.lineTo(X(mins), Y(chance));
  g.strokeStyle = red; g.lineWidth = 2; g.stroke();
  g.beginPath(); g.arc(X(mins), Y(chance), 5, 0, Math.PI * 2);
  g.fillStyle = red; g.fill();
  g.lineWidth = 2; g.strokeStyle = cssVar("--panel"); g.stroke();
}

// Rolling digits: one 0-9 wheel per digit, moved with a transform (static under reduced motion via CSS).
function showPct(target) {
  const host = $("pct");
  const digits = String(target).split("");
  while (host.children.length < digits.length) {
    const d = document.createElement("span");
    d.className = "odo__d";
    const s = document.createElement("span");
    s.className = "odo__s";
    for (let i = 0; i <= 9; i++) {
      const n = document.createElement("span");
      n.textContent = String(i);
      s.append(n);
    }
    d.append(s);
    host.prepend(d);
  }
  while (host.children.length > digits.length) host.firstElementChild.remove();
  [...host.children].forEach((d, i) => {
    d.firstElementChild.style.transform = `translateY(${-Number(digits[i])}em)`;
  });
  $("pct-sr").textContent = `${target} %`;
}

function level(chance) {
  if (chance >= 0.85) return "safe";
  if (chance >= 0.6) return "likely";
  if (chance >= 0.4) return "coin";
  return "risky";
}

function render() {
  const L = T[state.lang];
  const t = state.trips[state.trip];
  if (!t) return;
  const m = state.mins;
  $("mins-out").textContent = L.min(m);
  $("cmd").textContent = command(t, m);
  $("f-stops").textContent = t.stops.toLocaleString(state.lang === "de" ? "de-DE" : "en-GB");
  $("f-mean").textContent = L.min(fmt(t.mean, 1));
  $("f-late").textContent = `${fmt(t.late5 * 100, 1)} %`;
  $("f-cancel").textContent = `${fmt(t.cancel * 100, 1)} %`;

  if (!state.wasm) return;
  const e = state.wasm;
  const chance = e.catch_chance(t.p10, t.p50, t.p90, m);
  const pct = Math.round(chance * 100);
  showPct(pct);
  $("odds-text").textContent = L.oddsText(m);
  const v = $("verdict");
  const lv = level(chance);
  if (v.dataset.level !== lv || v.textContent !== L.verdict[lv]) {
    v.dataset.level = lv;
    v.textContent = L.verdict[lv];
    v.classList.remove("is-stamped"); void v.offsetWidth; v.classList.add("is-stamped");
  }
  $("n75").textContent = L.min(fmt(e.minutes_for(t.p10, t.p50, t.p90, 0.75), 1));
  $("n90").textContent = L.min(fmt(e.minutes_for(t.p10, t.p50, t.p90, 0.9), 1));
  const curve = bloodCurve(t);
  if (curve) drawChart(curve, m, chance);
  $("chart").setAttribute("aria-label", L.chartLabel(t.station, m, pct));
  if (state.wasmBytes) $("wasm-size").textContent = L.bytes(state.wasmBytes);
}

// Play block: the visitor's own forecast, straight into Blood.
function renderLab() {
  const out = $("lab-out");
  if (!state.wasm) return;
  const L = T[state.lang];
  const ids = ["in-p10", "in-p50", "in-p90", "in-min"];
  const v = ids.map((id) => Number($(id).value));
  // An empty or half-typed number field has value "", which Number() would read as 0.
  if (ids.some((id) => $(id).value.trim() === "") || v.some((x) => !Number.isFinite(x) || x < 0 || x > 120)) {
    out.textContent = L.labBad;
    out.className = "bad";
    return;
  }
  const [p10, p50, p90, m] = v;
  const e = state.wasm;
  const c = e.catch_chance(p10, p50, p90, m);
  out.className = "ok";
  out.textContent = L.lab(c, m, e.minutes_for(p10, p50, p90, 0.75).toFixed(1), e.minutes_for(p10, p50, p90, 0.9).toFixed(1));
}

function fillTrips() {
  const sel = $("trip");
  sel.replaceChildren(...state.trips.map((t, i) => {
    const o = document.createElement("option");
    o.value = String(i); o.textContent = tripLabel(t);
    return o;
  }));
  sel.value = String(state.trip);
}

function setLang(lang) {
  state.lang = lang in T ? lang : "en";
  document.documentElement.lang = state.lang;
  const L = T[state.lang];
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const v = L[el.dataset.i18n];
    if (typeof v === "string") el.textContent = v;
  });
  document.querySelectorAll("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === state.lang)));
  try { localStorage.setItem("railplan-lang", state.lang); } catch { /* private mode */ }
  fillTrips();
  render();
  renderLab();
  if (state.wasm && state.trips.length) runCheck();
  const s = $("status");
  if (s.dataset.fail) s.textContent = L[s.dataset.fail];
}

function runCheck() {
  const e = state.wasm;
  const ok = state.trips.filter((t) => e.catch_chance(t.p10, t.p50, t.p90, 6) === t.api_p6).length;
  $("foot-check").textContent = T[state.lang].check(ok, state.trips.length);
}

// ---- boot --------------------------------------------------------------------------------------

async function loadWasm() {
  const res = await fetch("railweb.wasm");
  if (!res.ok) throw new Error(`railweb.wasm: HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  state.wasmBytes = buf.byteLength;
  const { instance } = await WebAssembly.instantiate(buf, {});
  const e = instance.exports;
  if (typeof e.__wasm_call_ctors === "function") e.__wasm_call_ctors();
  return e;
}

async function boot() {
  let saved = null;
  try { saved = localStorage.getItem("railplan-lang"); } catch { /* private mode */ }
  state.lang = saved || ((navigator.language || "en").toLowerCase().startsWith("de") ? "de" : "en");

  const loadTrips = async () => {
    const r = await fetch("trips.json");
    if (!r.ok) throw new Error(`trips.json: HTTP ${r.status}`);
    return r.json();
  };
  const [data, wasm] = await Promise.allSettled([loadTrips(), loadWasm()]);
  if (data.status === "fulfilled" && Array.isArray(data.value.trips)) state.trips = data.value.trips;
  if (wasm.status === "fulfilled") state.wasm = wasm.value;
  // Without Blood or without data there are no odds: drop the placeholder numbers from the HTML and say why.
  const fail = !state.wasm ? "loadFail" : !state.trips.length ? "dataFail" : "";
  if (fail) {
    const s = $("status");
    s.dataset.fail = fail;
    s.classList.add("is-error");
    $("pct-sr").textContent = "–";
    $("verdict").hidden = true;
    $("odds-text").textContent = "";
  }

  $("trip").addEventListener("change", (ev) => { state.trip = Number(ev.target.value); render(); });
  $("mins").addEventListener("input", (ev) => { state.mins = Number(ev.target.value); render(); });
  document.querySelectorAll("[data-lang]").forEach((b) => b.addEventListener("click", () => setLang(b.dataset.lang)));
  $("copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("cmd").textContent);
      const b = $("copy");
      b.dataset.done = T[state.lang].copied;
      b.classList.remove("is-copied"); void b.offsetWidth; b.classList.add("is-copied");
      setTimeout(() => b.classList.remove("is-copied"), 1400);
    } catch { /* clipboard blocked: the text stays selectable */ }
  });
  ["in-p10", "in-p50", "in-p90", "in-min"].forEach((id) => $(id).addEventListener("input", renderLab));
  document.querySelectorAll(".cmds__copy").forEach((b) => b.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.copy);
      b.dataset.done = T[state.lang].copied;
      b.classList.remove("is-copied"); void b.offsetWidth; b.classList.add("is-copied");
      setTimeout(() => b.classList.remove("is-copied"), 1400);
    } catch { /* clipboard blocked: the command stays selectable */ }
  }));
  let raf = 0;
  window.addEventListener("resize", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(render); });
  window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", render);

  setLang(state.lang);
}

boot();
