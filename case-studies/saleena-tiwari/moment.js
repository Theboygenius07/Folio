/* Fig. 8: one card's life, as the shipped code shapes it (cards.js
   updateCards, via rig.js). Three readings of the same u:
     - where the card is round her, seen from above, with the camera below
     - its height on screen, and what "peak whenever it faces you" would do
     - its lean, and what switching the lean at the crossing did */
import { K, focusTiming, sizeAt, clamp, DEG } from "./rig.js";
import { el, text, pts, fitSvg, bindRange, smoothstep } from "./svgkit.js";

const ft = focusTiming();
const U2 = (720 + K.SWEEP_FROM) / -K.SWEEP_ARC;           // second square-on crossing, 0.731
const phiAt = (u) => K.SWEEP_FROM + K.SWEEP_ARC * u;      // degrees from the camera's side of her
const front = (u) => (1 + Math.cos(phiAt(u) * DEG)) / 2;
const bankShip = (u) => {                                  // cards.js:445-453
  let s;
  if (u <= ft.uFocus) s = Math.pow(front(u), K.PEAK_SHARP);
  else { const kb = Math.min(1, (u - ft.uFocus) / (ft.uFocusOut - ft.uFocus)); s = 1 - smoothstep(0, 1, kb); }
  return K.LEAN_MAX * (1 - s) / DEG;
};
const bankSnap = (u) => {                                  // the first version: straighten dropped to 0 past the crossing
  const s = u <= ft.uFocus ? Math.pow(front(u), K.PEAK_SHARP) : 0;
  return K.LEAN_MAX * (1 - s) / DEG;
};
const sizeShip = (u) => sizeAt(u).h;
const sizeFront = (u) => {                                 // peaking on facing alone, enveloped to S_MIN at both ends
  const env = Math.min(smoothstep(0, ft.uFocus, u), 1 - smoothstep(0.85, 1, u));
  return K.S_MIN + (K.S_MAX - K.S_MIN) * Math.pow(front(u), K.PEAK_SHARP) * env;
};
const focusShip = (u) => {                                 // cards.js:523-528, the caption's gate
  if (u <= ft.uFocus) return Math.pow(front(u), K.PEAK_SHARP) * Math.min(1, smoothstep(0, 1, u / ft.uFocus) / 0.55);
  const k = Math.min(1, (u - ft.uFocus) / (ft.uFocusOut - ft.uFocus));
  return 1 - smoothstep(0, 1, k);
};

export function mountMoment(fig) {
  const ring = fig.querySelector(".mo-ring");
  const sizeSvg = fig.querySelector(".mo-size");
  const bankSvg = fig.querySelector(".mo-bank");
  const read = fig.querySelector(".mo-read");
  let u = ft.uFocus;
  const dyn = {};
  let scrub = null; // bound below; draw() can run first, from the SVG's first layout

  const plot = (svg, key, opts) => fitSvg(svg, (W, H) => {
    const L = 40, R = 12, T = 26, B = 26;
    const X = (v) => L + v * (W - L - R), Y = (v) => H - B - ((v - opts.lo) / (opts.hi - opts.lo)) * (H - T - B);
    text(svg, L, 13, opts.title, "ann pl-title");
    opts.ticks.forEach((v) => { el("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: "pl-grid" }, svg); text(svg, L - 6, Y(v) + 4, opts.fmt(v), "ann", "end"); });
    el("line", { x1: L, x2: W - R, y1: H - B, y2: H - B, class: "pl-axis" }, svg);
    [[0, "born"], [1, "gone"]].forEach(([v, s]) => text(svg, X(v), H - B + 17, s, "ann", v ? "end" : "start"));
    [[ft.uFocus, "1st square-on"], [U2, "2nd"]].forEach(([v, s]) => {
      el("line", { x1: X(v), x2: X(v), y1: T, y2: H - B, class: "pl-grid pl-dash" }, svg);
      text(svg, X(v), H - B + 17, s, "ann", "middle");
    });
    const line = (fn, cls) => { const p = []; for (let i = 0; i <= 240; i++) { const v = i / 240; p.push([X(v), Y(fn(v))]); } el("polyline", { points: pts(p), class: cls }, svg); };
    line(opts.was, "pl-line pl-thin pl-dash");
    line(opts.ship, "pl-line pl-line--tint");
    dyn[key] = { X, Y, fn: opts.ship, line: el("line", { y1: T, y2: H - B, class: "pl-play-line" }, svg), dot: el("circle", { r: 5, class: "pl-dot" }, svg) };
    draw();
  });

  plot(sizeSvg, "size", { title: "height on screen", lo: 0.1, hi: 0.42, ticks: [0.15, 0.25, 0.4], fmt: (v) => Math.round(v * 100) + "%", ship: sizeShip, was: sizeFront });
  plot(bankSvg, "bank", { title: "lean", lo: 0, hi: 14, ticks: [0, 6, 13], fmt: (v) => v + "°", ship: bankShip, was: bankSnap });

  fitSvg(ring, (W, H) => {
    const cx = W / 2, cy = H * 0.44, r = Math.min(W, H) * 0.32;
    el("circle", { cx, cy, r, class: "pl-ring" }, ring);
    el("circle", { cx, cy, r: r * 0.16, class: "pl-her" }, ring);
    text(ring, cx, cy + 4, "her", "ann", "middle");
    el("circle", { cx, cy: cy + r * 1.42, r: 4, class: "pl-dot pl-dot--ink" }, ring);
    text(ring, cx, cy + r * 1.42 + 18, "camera", "ann", "middle");
    text(ring, 4, 13, "from above", "ann pl-title");
    dyn.ring = { cx, cy, r, trail: el("polyline", { class: "mo-trail" }, ring), card: el("line", { class: "mo-card" }, ring) };
    draw();
  });

  scrub = bindRange(fig.querySelector(".mo-scrub"), (v) => { u = v; draw(); });

  function draw() {
    for (const k of ["size", "bank"]) {
      const d = dyn[k]; if (!d) continue;
      d.line.setAttribute("x1", d.X(u)); d.line.setAttribute("x2", d.X(u));
      d.dot.setAttribute("cx", d.X(u)); d.dot.setAttribute("cy", d.Y(d.fn(u)));
    }
    const g = dyn.ring;
    if (g) {
      // camera sits at the bottom of the ring; phi = 0 is square-on in front of her
      const at = (v) => { const a = phiAt(v) * DEG; return [g.cx + Math.sin(a) * g.r, g.cy + Math.cos(a) * g.r]; };
      const p = []; for (let i = 0; i <= Math.round(u * 160); i++) p.push(at(i / 160));
      g.trail.setAttribute("points", pts(p));
      const [x, y] = at(u), a = phiAt(u) * DEG, hw = 7 + 18 * (sizeShip(u) - K.S_MIN) / (K.S_MAX - K.S_MIN);
      // the card faces outward, along its radius
      g.card.setAttribute("x1", x - Math.cos(a) * hw); g.card.setAttribute("y1", y + Math.sin(a) * hw);
      g.card.setAttribute("x2", x + Math.cos(a) * hw); g.card.setAttribute("y2", y - Math.sin(a) * hw);
    }
    scrub && scrub.show(u);
    read.innerHTML = `<li>turned <b>${Math.round(-K.SWEEP_ARC * u)}°</b></li><li>facing you <b>${Math.round(front(u) * 100)}%</b></li><li>height <b>${(sizeShip(u) * 100).toFixed(1)}%</b> of frame</li><li>lean <b>${bankShip(u).toFixed(1)}°</b></li><li>caption <b>${Math.round(smoothstep(0.46, 0.68, focusShip(u)) * 100)}%</b></li>`;
  }
  draw();
  return { start() {}, stop() {} };
}
