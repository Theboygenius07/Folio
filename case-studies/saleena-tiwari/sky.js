/* Fig. 16: the sky, first version against shipped. Both are the source's own
   CSS (style.css #world and #vignette, first commit and shipped), stacked the
   same way: a radial ramp behind a transparent canvas, a vignette over it.
   The plot evaluates the same gradients in JS, the way the browser blends
   them, along the line from the glow to the bottom-left corner of a 16:9
   frame. The dots are the reference, measured in the first ramp's units. */
import { el, text, pts, legend, fitSvg } from "./svgkit.js";

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const SKY = {
  first: {
    world: { rx: 1.20, ry: 0.90, cx: 0.50, cy: 0.44, stops: [["#4d664f", 0], ["#475f49", 0.26], ["#405541", 0.52], ["#384b3a", 0.76], ["#324333", 1]] },
    vig: { rx: 1.15, ry: 0.85, cx: 0.50, cy: 0.48, stops: [[[0, 0, 0, 0], 0.52], [[8, 17, 10, 0.07], 0.78], [[6, 13, 8, 0.16], 1]] },
  },
  shipped: {
    world: { rx: 1.08, ry: 0.84, cx: 0.50, cy: 0.44, stops: [["#5d785f", 0], ["#546c56", 0.20], ["#475c49", 0.45], ["#38493a", 0.70], ["#2e3c2f", 0.88], ["#263127", 1]] },
    vig: { rx: 1.12, ry: 0.82, cx: 0.50, cy: 0.48, stops: [[[0, 0, 0, 0], 0.46], [[8, 17, 10, 0.10], 0.72], [[6, 13, 8, 0.24], 0.88], [[5, 11, 7, 0.38], 1]] },
  },
};
// reference profile, peak to corner (style.css comment): r in the first ramp's units
const REF = [[0.05, 91], [0.20, 83], [0.40, 77], [0.60, 67], [0.70, 66]];

const rAt = (g, fx, fy) => Math.hypot((fx - g.cx) / g.rx, (fy - g.cy) / g.ry);
function ramp(stops, r) {
  if (r <= stops[0][1]) return stops[0][0];
  for (let i = 1; i < stops.length; i++) {
    if (r <= stops[i][1]) {
      const [a, pa] = stops[i - 1], [b, pb] = stops[i], k = (r - pa) / (pb - pa);
      return a.map((v, j) => v + (b[j] - v) * k);
    }
  }
  return stops[stops.length - 1][0];
}
/* the colour on screen at a point of the frame (fractions of width, height) */
export function skyAt(v, fx, fy) {
  const w = ramp(v.world.stops.map(([h, p]) => [hex(h), p]), rAt(v.world, fx, fy));
  // CSS blends rgba stops premultiplied
  const pm = v.vig.stops.map(([c, p]) => [[c[0] * c[3], c[1] * c[3], c[2] * c[3], c[3]], p]);
  const g = ramp(pm, rAt(v.vig, fx, fy));
  return [0, 1, 2].map((j) => w[j] * (1 - g[3]) + g[j]);
}
export const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

export function mountSky(fig) {
  const box = fig.querySelector(".sk-box");
  const top = box.querySelector(".sk-ship");
  const split = box.querySelector(".sk-split");
  const input = fig.querySelector(".sk-scrub input");
  const read = fig.querySelector(".sk-read");
  const plot = fig.querySelector(".sk-plot");
  let at = 0.5, probe = { fx: 0.5, fy: 0.44 };

  // along the line glow -> bottom-left corner: f = 0 at the glow, 1 at the corner
  const line = (f) => ({ fx: 0.5 - 0.5 * f, fy: 0.44 + 0.56 * f });
  const rCorner = rAt(SKY.first.world, 0, 1); // where the corner sits in the first ramp's units

  fitSvg(plot, (W, H) => {
    const L = 40, R = 12, T = 26, B = 30, lo = 40, hi = 120;
    const X = (f) => L + f * (W - L - R), Y = (v) => H - B - ((v - lo) / (hi - lo)) * (H - T - B);
    text(plot, L, 14, "brightness from the glow to the corner", "ann pl-title");
    [40, 80, 120].forEach((v) => { el("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: "pl-grid" }, plot); text(plot, L - 6, Y(v) + 4, String(v), "ann", "end"); });
    el("line", { x1: L, x2: W - R, y1: H - B, y2: H - B, class: "pl-axis" }, plot);
    text(plot, X(0), H - B + 17, "glow", "ann", "start");
    text(plot, X(1), H - B + 17, "corner", "ann", "end");
    const curve = (v) => { const p = []; for (let i = 0; i <= 80; i++) { const f = i / 80, q = line(f); p.push([X(f), Y(luma(skyAt(v, q.fx, q.fy)))]); } return p; };
    el("polyline", { points: pts(curve(SKY.first)), class: "pl-line pl-thin pl-dash" }, plot);
    el("polyline", { points: pts(curve(SKY.shipped)), class: "pl-line pl-line--tint" }, plot);
    REF.forEach(([r, l]) => el("circle", { cx: X(r / rCorner), cy: Y(l), r: 3.2, class: "pl-dot pl-dot--ink" }, plot));
    const q0 = line(0), q1 = line(1);
    const a = luma(skyAt(SKY.first, q0.fx, q0.fy)), b = luma(skyAt(SKY.first, q1.fx, q1.fy));
    const c = luma(skyAt(SKY.shipped, q0.fx, q0.fy)), d = luma(skyAt(SKY.shipped, q1.fx, q1.fy));
    // the key sits top right, where all 3 series are low
    legend(plot, Math.max(X(0.5), W - R - 150), T + 14, [
      { cls: "pl-line pl-line--tint", label: `shipped, ${Math.round(c)} → ${Math.round(d)}` },
      { cls: "pl-line pl-thin pl-dash", label: `first, ${Math.round(a)} → ${Math.round(b)}` },
      { dot: "pl-dot pl-dot--ink", label: "reference" },
    ]);
  });

  function paint() {
    const W = box.clientWidth;
    const x = Math.round(W * at);
    top.style.clipPath = `inset(0 0 0 ${x}px)`;
    split.style.left = x + "px";
    input.value = String(Math.round(at * 1000));
    const side = probe.fx * W >= x ? "shipped" : "first";
    const c = skyAt(SKY[side], probe.fx, probe.fy);
    const R = Math.round(c[0]), G = Math.round(c[1]), Bc = Math.round(c[2]);
    read.innerHTML = `<li>${side === "shipped" ? "shipped" : "first version"}</li><li>rgb <b>${R}, ${G}, ${Bc}</b></li><li>brightness <b>${Math.round(luma(c))}</b></li><li>R/G <b>${(c[0] / c[1]).toFixed(3)}</b></li><li>B/G <b>${(c[2] / c[1]).toFixed(3)}</b></li>`;
  }

  let drag = null;
  const frac = (e) => { const r = box.getBoundingClientRect(); return { fx: clamp((e.clientX - r.left) / r.width), fy: clamp((e.clientY - r.top) / r.height) }; };
  box.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, moved: false }; box.setPointerCapture(e.pointerId); probe = frac(e); paint(); });
  box.addEventListener("pointermove", (e) => {
    if (drag) {
      if (Math.abs(e.clientX - drag.x) > 4) drag.moved = true;
      if (drag.moved) { at = frac(e).fx; probe = frac(e); paint(); }
    } else if (e.pointerType === "mouse") { probe = frac(e); paint(); }
  });
  box.addEventListener("pointerup", () => (drag = null));
  box.addEventListener("pointercancel", () => (drag = null));
  input.addEventListener("input", () => { at = +input.value / 1000; paint(); });
  new ResizeObserver(paint).observe(box);
  paint();
  return { start() {}, stop() {} };
}
