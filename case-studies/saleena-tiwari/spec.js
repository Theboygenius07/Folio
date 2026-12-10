/* Fig. 10: every moving part of the showcase, plotted from its own code.
   Time-based rows are simulated frame by frame at 60fps with the same
   update rules the showcase runs; scroll-based rows are the functions
   themselves. Replay walks a dot along the time-based rows in real time.
     main.js     smoothing (4.5/s), flex (7/s), pointer (3/s), CAP_FADE (12,
                 first 5.5), warpScroll, the card breath, the wordmark
     loading.js  the counter's milestone easing; loading.css the glyph turn */
import { warpScroll, SPRING_SCROLL } from "./rig.js";
import { el, text, pts, fitSvg, smoothstep } from "./svgkit.js";

const DT = 1 / 60;
const follow = (rate, T = 2) => { const out = []; let v = 0; for (let t = 0; t <= T + 1e-9; t += DT) { out.push([t, v]); v += (1 - v) * Math.min(1, DT * rate); } return out; };
const t95 = (rate) => { let v = 0, t = 0; while (v < 0.95) { v += (1 - v) * Math.min(1, DT * rate); t += DT; } return t; };

/* main.js:961-973. The words change at t = 0.1 s; the panel must fade out
   fully (below 0.03) before the new words go on, then fades back in. */
function captionSwap(rate, T = 2) {
  const out = []; let shown = 1, swapped = null;
  for (let t = 0; t <= T + 1e-9; t += DT) {
    const pending = t >= 0.1 && swapped == null;
    const target = pending ? 0 : 1;
    shown += (target - shown) * Math.min(1, DT * rate);
    if (pending && shown < 0.03) swapped = t;
    out.push([t, shown]);
  }
  let back = null; for (const [t, v] of out) if (swapped != null && t > swapped && v >= 0.95) { back = t; break; }
  return { out, swapped, back };
}

/* loading.js tick(): milestones raise a ceiling; the number eases toward it,
   never past it, and only reaches 100 once the scene says it's ready. */
function counter(draco = 0.3, ready = 1.4, T = 2.4) {
  const out = []; let shown = 0, ceiling = 12, done = null;
  for (let t = 0; t <= T + 1e-9; t += DT) {
    const isReady = t >= ready;
    if (t >= draco) ceiling = Math.max(ceiling, 34);
    if (isReady) ceiling = 100;
    const tau = isReady ? 0.16 : 0.55, floorRate = isReady ? 55 : 9;
    shown += Math.max((ceiling - shown) * (1 - Math.exp(-DT / tau)), ceiling > shown ? floorRate * DT : 0);
    if (shown > ceiling) shown = ceiling;
    if (isReady && shown > 98.5 && done == null) done = t;
    out.push([t, done != null && t >= done + 0.26 ? 100 : Math.min(99, Math.floor(shown))]);
  }
  return { out, done };
}

/* CSS cubic-bezier(0.45, 0, 0.55, 1), solved for y at x */
function bezier(x1, y1, x2, y2) {
  const B = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x) => { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (B(x1, x2, m) < x) lo = m; else hi = m; } return B(y1, y2, (lo + hi) / 2); };
}
const turnEase = bezier(0.45, 0, 0.55, 1);
const glyph = (t) => { const k = (t % 9) / 4.5; return k < 1 ? -26 + 52 * turnEase(k) : 26 - 52 * turnEase(k - 1); };

const cap12 = captionSwap(12), cap55 = captionSwap(5.5), cnt = counter();

export const ROWS = [
  { k: "smooth", title: "The camera follows your scroll", x: [0, 1.5], y: [0, 1], xl: "s", time: true,
    line: follow(4.5, 1.5), note: `Eases toward where you are at 4.5 per second. 95% there in ${t95(4.5).toFixed(2)} s.` },
  { k: "spring", title: "The opening spring", x: [0, 0.12], y: [0, 0.3], xl: "scroll", xt: [0, SPRING_SCROLL, 0.12], yt: [0, 0.19],
    fn: (s) => warpScroll(s), ref: (s) => s, note: `The first ${SPRING_SCROLL * 100}% of the scroll runs the cards to 0.19 with a cubic ease-out, then hands over 1:1.` },
  { k: "flex", title: "The bend follows your speed", x: [0, 1.5], y: [0, 1], xl: "s", time: true,
    line: follow(7, 1.5), note: `Speed × 6, clamped to ±1, eased at 7 per second. 95% in ${t95(7).toFixed(2)} s.` },
  { k: "hover", title: "Anything you point at", x: [0, 1.5], y: [0, 1], xl: "s", time: true,
    line: follow(3, 1.5), note: `Rim, dolly, parallax and card colour all ease at 3 per second, so they land together. 95% in ${t95(3).toFixed(2)} s.` },
  { k: "cap", title: "A caption changes", x: [0, 2], y: [0, 1], xl: "s", time: true,
    line: cap12.out, was: cap55.out, marks: [[cap12.swapped, "words change"]],
    note: `Out, swap, back in at 12 per second: new words at ${(cap12.swapped - 0.1).toFixed(2)} s, settled by ${(cap12.back - 0.1).toFixed(2)} s. Dashed is the first rate, 5.5: ${(cap55.back - 0.1).toFixed(2)} s.` },
  { k: "breath", title: "A card under your pointer", x: [0, 6], y: [1, 1.025], xl: "s", time: true, yt: [1, 1.016, 1.023],
    fn: (t) => 1 + 0.016 + 0.007 * Math.sin(t * 0.38 * Math.PI * 2), note: "Swells 1.6%, then breathes ±0.7% at 0.38 Hz, about 2.6 s a breath. Never below its own size." },
  { k: "name", title: "Her name", x: [0, 1], y: [0, 1], xl: "scroll", xt: [0, 0.2, 0.8, 1], // 0.06 and 0.95 sit too close to the ends to label; the note gives them
    fn: (s) => Math.max(1 - smoothstep(0.06, 0.2, s), smoothstep(0.8, 0.95, s)), note: "Smoothstep out from 0.06 to 0.20 of the scroll, back from 0.80 to 0.95." },
  { k: "glyph", title: "The loading letter turns", x: [0, 9], y: [-30, 30], xl: "s", time: true, yt: [-26, 0, 26],
    fn: glyph, note: "±26° on cubic-bezier(0.45, 0, 0.55, 1), 9 s a cycle. Still, at −10°, with reduced motion." },
  { k: "count", title: "The loading counter", x: [0, 2.4], y: [0, 100], xl: "s", time: true, yt: [12, 34, 100],
    line: cnt.out, step: true, note: `Here the decoder lands at 0.3 s and the scene at 1.4 s. The number can't pass the next milestone, so it never claims what hasn't happened.` },
];

export function mountSpec(fig) {
  const Study = window.Study;
  const host = fig.querySelector(".sp-grid");
  const btn = fig.querySelector(".sp-play");
  const rows = ROWS.map((r) => {
    const li = document.createElement("li");
    li.className = "sp-row";
    li.innerHTML = `<b>${r.title}</b>`;
    const svg = el("svg", { class: "sp-svg", role: "img", "aria-label": r.title + ". " + r.note }, li);
    const p = document.createElement("p"); p.textContent = r.note.replace(/(\d) (s|ms|Hz)\b/g, "$1\u00a0$2"); li.appendChild(p); // a number never wraps away from its unit
    host.appendChild(li);
    const row = { r, svg, dot: null, map: null };
    fitSvg(svg, (W, H) => {
      const L = 34, R = 8, T = 8, B = 20;
      const X = (v) => L + ((v - r.x[0]) / (r.x[1] - r.x[0])) * (W - L - R);
      const Y = (v) => H - B - ((v - r.y[0]) / (r.y[1] - r.y[0])) * (H - T - B);
      row.map = { X, Y };
      (r.yt || [r.y[0], r.y[1]]).forEach((v) => {
        el("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: "pl-grid" }, svg);
        text(svg, L - 5, Y(v) + 4, r.k === "breath" ? "×" + v.toFixed(3).replace(/0+$/, "").replace(/\.$/, "") : String(v), "ann", "end");
      });
      el("line", { x1: L, x2: W - R, y1: H - B, y2: H - B, class: "pl-axis" }, svg);
      (r.xt || [r.x[0], r.x[1]]).forEach((v, i, a) => text(svg, X(v), H - B + 15, String(v) + (i === a.length - 1 ? " " + r.xl : ""), "ann", i === 0 ? "start" : i === a.length - 1 ? "end" : "middle"));
      const sample = (fn) => { const a = []; for (let i = 0; i <= 240; i++) { const v = r.x[0] + (i / 240) * (r.x[1] - r.x[0]); a.push([v, fn(v)]); } return a; };
      const data = r.line || sample(r.fn);
      if (r.ref) el("polyline", { points: pts(sample(r.ref).map(([a, b]) => [X(a), Y(Math.min(b, r.y[1]))])), class: "pl-line pl-ghost" }, svg);
      if (r.was) el("polyline", { points: pts(r.was.map(([a, b]) => [X(a), Y(b)])), class: "pl-line pl-thin pl-dash" }, svg);
      const line = r.step ? data.flatMap(([a, b], i) => (i ? [[X(a), Y(data[i - 1][1])], [X(a), Y(b)]] : [[X(a), Y(b)]])) : data.map(([a, b]) => [X(a), Y(b)]);
      el("polyline", { points: pts(line), class: "pl-line pl-line--tint" }, svg);
      (r.marks || []).forEach(([v]) => el("line", { x1: X(v), x2: X(v), y1: T, y2: H - B, class: "pl-grid pl-dash" }, svg));
      row.data = data;
      row.dot = r.time ? el("circle", { r: 4.5, class: "pl-dot", cx: X(data[0][0]), cy: Y(data[0][1]) }, svg) : null;
    });
    return row;
  });

  const valueAt = (row, t) => {
    const d = row.data; if (!d) return null;
    if (row.r.fn) return row.r.fn(t);
    const i = Math.min(d.length - 1, Math.max(0, Math.round((t - d[0][0]) / DT)));
    return d[i][1];
  };
  let on = false, playing = false, t0 = null, stopper = null;
  const loop = (now) => {
    if (!on || !playing) return false;
    if (t0 == null) t0 = now;
    const el_ = (now - t0) / 1000;
    let any = false;
    rows.forEach((row) => {
      if (!row.dot || !row.map) return;
      const span = row.r.x[1] - row.r.x[0];
      const t = Math.min(span, el_);
      if (el_ < span) any = true;
      row.dot.setAttribute("cx", row.map.X(row.r.x[0] + t));
      row.dot.setAttribute("cy", row.map.Y(valueAt(row, row.r.x[0] + t)));
    });
    if (!any) { playing = false; btn.hidden = false; return false; }
    return true;
  };
  const play = () => { playing = true; t0 = null; btn.hidden = true; btn.textContent = "Play them again"; stopper && stopper(); stopper = Study.raf(loop); };
  btn.addEventListener("click", play);
  btn.hidden = false;
  if (Study.reduce) btn.textContent = "Play them"; // nothing has played yet
  let played = false;
  return {
    start() { on = true; if (!played && !Study.reduce) { played = true; play(); } else if (playing) { stopper = Study.raf(loop); } },
    stop() { on = false; stopper && stopper(); },
  };
}
