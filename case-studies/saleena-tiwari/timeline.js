/* Fig. 4: one scroll, every timer on it. The x axis is the page: the 600vh
   track minus one screen, so 500vh of travel. Everything is computed from the
   showcase's own constants:
     main.js    HOLD 0.16 (readScroll), the wordmark bookend smoothsteps,
                warpScroll (the opening spring)
     cards.js   LIFE_SPAN, FOCUS_FIRST/LAST, the sweep (via rig.js)
     camera-path.js  the keyframe table
   Linked to rig.progress, so it moves with Figs. 1, 5 and 7. */
import { K, sampleCamera, warpScroll, unwarpScroll, shippedCards, progress, clamp } from "./rig.js";
import { el, text, pts, fitSvg, bindRange, smoothstep } from "./svgkit.js";

const HOLD = 0.16;          // main.js: the tail of the track is a hold
const TRAVEL_VH = 500;      // 600vh track minus the 100vh stage
const cards = shippedCards(21);
const camT = (page) => Math.min(1, page / (1 - HOLD));          // main.js readScroll
const pageOf = (t) => t * (1 - HOLD);
const nameOpacity = (s) => Math.max(1 - smoothstep(0.06, 0.20, s), smoothstep(0.80, 0.95, s)); // main.js:1027
const alive = (s) => { const r = warpScroll(s); return cards.filter((c) => r >= c.phase && r <= c.phase + K.LIFE_SPAN); };
const featured = (s) => {
  const r = warpScroll(s);
  let best = null, bf = 0.05;
  for (const c of cards) {
    const u = (r - c.phase) / K.LIFE_SPAN;
    if (u < 0 || u > 1) continue;
    // focus as cards.js computes it, reduced to its timing (frontness peaks at uFocus)
    const f = u <= c.uFocus ? Math.pow((1 + Math.cos((c.sweepFrom + K.SWEEP_ARC * u) * Math.PI / 180)) / 2, K.PEAK_SHARP) * Math.min(1, smoothstep(0, 1, u / c.uFocus) / 0.55)
      : 1 - smoothstep(0, 1, Math.min(1, (u - c.uFocus) / (c.uFocusOut - c.uFocus)));
    if (f > bf) { bf = f; best = c; }
  }
  return best;
};

export function mountTimeline(fig) {
  const svg = fig.querySelector(".tl-svg");
  const read = fig.querySelector(".tl-read");
  let page = pageOf(progress.t), dyn = {}, map = null;
  let scrub = null; // bound below; draw() can run first, from the SVG's first layout

  const ROWS = [
    { k: "push", label: "Camera push" },
    { k: "orbit", label: "Camera turn" },
    { k: "spring", label: "Opening spring" },
    { k: "alive", label: "Cards alive" },
    { k: "feat", label: "Featured moments" },
    { k: "name", label: "Her name" },
    { k: "hold", label: "Hold" },
  ];

  fitSvg(svg, (W, H) => {
    const narrow = W < 560;
    const L = narrow ? 8 : 132, R = 12, T = 30, B = 30;
    const rowH = (H - T - B) / ROWS.length;
    const X = (p) => L + p * (W - L - R);
    const top = (i) => T + i * rowH + (narrow ? 18 : 6);
    const bh = rowH - (narrow ? 22 : 12);
    map = { X, L, R, T, B, W, H };
    // axis: vh of travel along the top
    [0, 100, 200, 300, 400, 500].forEach((vh) => {
      const x = X(vh / TRAVEL_VH);
      el("line", { x1: x, x2: x, y1: T - 6, y2: H - B, class: "pl-grid" }, svg);
      text(svg, x, T - 12, vh + (vh === 500 ? " vh" : ""), "ann", vh === 0 ? "start" : vh === 500 ? "end" : "middle");
    });
    text(svg, X(1 - HOLD), H - B + 18, "turn complete", "ann", "middle");
    el("line", { x1: X(1 - HOLD), x2: X(1 - HOLD), y1: T - 6, y2: H - B + 6, class: "pl-axis" }, svg);
    ROWS.forEach((r, i) => {
      const y = top(i);
      if (narrow) text(svg, X(0) + 6, y - 7, r.label, "ann pl-title"); // clear of the 0 line and the lane
      else text(svg, L - 12, y + bh / 2 + 4, r.label, "ann pl-title", "end");
      const g = el("g", {}, svg);
      if (r.k === "push") el("rect", { x: X(0), y, width: X(pageOf(0.12)) - X(0), height: bh, class: "tl-bar" }, g);
      if (r.k === "spring") el("rect", { x: X(0), y, width: Math.max(2, X(pageOf(0.055)) - X(0)), height: bh, class: "tl-bar" }, g);
      if (r.k === "hold") el("rect", { x: X(1 - HOLD), y, width: X(1) - X(1 - HOLD), height: bh, class: "tl-bar" }, g);
      if (r.k === "orbit") {
        const p = []; for (let k = 0; k <= 200; k++) { const pg = k / 200; p.push([X(pg), y + bh - ((sampleCamera(camT(pg)).orbit - 60) / 360) * bh]); }
        el("polyline", { points: pts(p), class: "pl-line pl-line--tint" }, g);
        text(svg, X(1) - 2, y + 9, "420°", "ann", "end");
        text(svg, X(0) + 3, y + bh - 2, "60°", "ann");
      }
      if (r.k === "alive") {
        const p = []; for (let k = 0; k <= 400; k++) { const pg = k / 400; p.push([X(pg), y + bh - (alive(camT(pg)).length / 9) * bh]); }
        el("polyline", { points: pts(p), class: "pl-line" }, g);
        text(svg, X(1) - 2, y + 9, "9", "ann", "end");
      }
      if (r.k === "feat") cards.forEach((c) => {
        const x = X(pageOf(unwarpScroll(c.focusAt)));
        el("line", { x1: x, x2: x, y1: y + 2, y2: y + bh - 2, class: "tl-tick" }, g);
      });
      if (r.k === "name") {
        const p = []; for (let k = 0; k <= 200; k++) { const pg = k / 200; p.push([X(pg), y + bh - nameOpacity(camT(pg)) * bh]); }
        el("polyline", { points: pts(p), class: "pl-line" }, g);
      }
    });
    dyn.line = el("line", { y1: T - 6, y2: H - B, class: "tl-play" }, svg);
    draw();
  });

  scrub = bindRange(fig.querySelector(".tl-scrub"), (v) => { page = v; progress.set(camT(v), "tl"); draw(); });

  function draw() {
    if (!map || !dyn.line) return;
    const x = map.X(page);
    dyn.line.setAttribute("x1", x); dyn.line.setAttribute("x2", x);
    const t = camT(page), s = sampleCamera(t), a = alive(t), f = featured(t);
    scrub && scrub.show(page, Math.round(page * TRAVEL_VH) + " vh");
    read.innerHTML = `<li>camera <b>${t.toFixed(3)}</b></li><li>orbit <b>${s.orbit.toFixed(0)}°</b></li><li>cards alive <b>${a.length}</b></li><li>featured <b>${f ? "card " + f.i : "none"}</b></li><li>her name <b>${Math.round(nameOpacity(t) * 100)}%</b></li>`;
  }

  progress.on((t, from) => {
    if (from === "tl") return;
    // only follow the other figures while the camera is still turning
    if (t < 1 || page < 1 - HOLD) page = pageOf(t);
    draw();
  });
  draw();
  return { start() {}, stop() {} };
}
