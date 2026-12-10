/* Fig. 17: the marble, built up a step at a time. The vein texture is the
   source's fbmCanvas (materials.js:11-52) with every stage exposed: value
   noise, 5 octaves of it, the sine that turns it into streaks, the lift that
   keeps the streaks faint, then the base colour 0xe2ebea over it.
   Beside it, the fresnel rim the shader adds, pow(1 - n.v, 2.6), for the three
   colours it has had. */
import { el, text, legend, pts, fitSvg, bindTabs } from "./svgkit.js";

const SIZE = 256;
const hash = (x, y, s) => { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); };
const smooth = (t) => t * t * (3 - 2 * t);
const noise = (x, y, s) => {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = smooth(xf), v = smooth(yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
};
const BASE = [0xe2, 0xeb, 0xea];

/* every stage at once, one pass */
function build() {
  const N = SIZE * SIZE, one = new Float32Array(N), five = new Float32Array(N), vein = new Float32Array(N), lift = new Float32Array(N);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    let amp = 0.5, freq = 4, sum = 0;
    for (let o = 0; o < 5; o++) {
      sum += noise((x / SIZE) * freq, (y / SIZE) * freq, o) * amp;
      if (o === 0) one[y * SIZE + x] = sum / 0.5;
      amp *= 0.5; freq *= 2.07;
    }
    const k = y * SIZE + x, v = Math.abs(Math.sin((x / SIZE) * 3.1 + sum * 5.5));
    five[k] = sum; vein[k] = v; lift[k] = 0.86 + 0.14 * Math.pow(v, 0.6);
  }
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < N; i++) { lo = Math.min(lo, five[i]); hi = Math.max(hi, five[i]); }
  return { one, five, vein, lift, lo, hi };
}

export function mountMarble(fig) {
  const cv = fig.querySelector(".mb-tex");
  const read = fig.querySelector(".mb-read");
  const plot = fig.querySelector(".mb-rim");
  const ctx = cv.getContext("2d");
  cv.width = cv.height = SIZE;
  let S = null, stage = "color";

  const NOTES = {
    one: () => "1 octave of value noise, 4 cells across",
    five: () => `5 octaves, each 2.07 times finer and half as strong: ${S.lo.toFixed(2)} to ${S.hi.toFixed(2)}`,
    vein: () => "|sin(x × 3.1 + noise × 5.5)|: the noise bends straight bands into streaks",
    lift: () => "0.86 + 0.14 × vein^0.6: the streaks stay within 14% of white",
    color: () => "times the base colour 0xe2ebea, repeated 2.2 times across her",
  };
  function paint() {
    if (!S) S = build();
    const img = ctx.createImageData(SIZE, SIZE), d = img.data;
    for (let i = 0; i < SIZE * SIZE; i++) {
      let r, g, b;
      if (stage === "one") r = g = b = 255 * S.one[i];
      else if (stage === "five") r = g = b = 255 * (S.five[i] - S.lo) / (S.hi - S.lo);
      else if (stage === "vein") r = g = b = 255 * S.vein[i];
      else {
        const v = S.lift[i];
        r = 255 * v; g = 255 * v * 0.998; b = 255 * v * 0.986;
        if (stage === "color") { r = r * BASE[0] / 255; g = g * BASE[1] / 255; b = b * BASE[2] / 255; }
      }
      d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    read.textContent = NOTES[stage]();
  }
  bindTabs(fig, "[data-mb]", (b) => { stage = b.dataset.mb; paint(); });

  // the rim: added brightness against the angle between the surface and the view
  const RIMS = [
    { c: [0.16, 0.20, 0.15], t: "0.16, 0.20, 0.15", cls: "pl-line pl-thin pl-dash", label: "before the first version" },
    { c: [0.098, 0.106, 0.104], t: "0.098, 0.106, 0.104", cls: "pl-line pl-thin", label: "first version" },
    { c: [0.070, 0.075, 0.075], t: "0.070, 0.075, 0.075", cls: "pl-line pl-line--tint", label: "shipped" },
  ];
  fitSvg(plot, (W, H) => {
    const L = 44, R = 12, T = 26, B = 30, hi = 0.21;
    const X = (deg) => L + (deg / 90) * (W - L - R), Y = (v) => H - B - (v / hi) * (H - T - B);
    text(plot, L, 14, "rim light added, green channel", "ann pl-title");
    [0, 0.1, 0.2].forEach((v) => { el("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: "pl-grid" }, plot); text(plot, L - 6, Y(v) + 4, v.toFixed(1), "ann", "end"); });
    el("line", { x1: L, x2: W - R, y1: H - B, y2: H - B, class: "pl-axis" }, plot);
    [[0, "facing you"], [45, "45°"], [90, "edge on"]].forEach(([d, s]) => text(plot, X(d), H - B + 17, s, "ann", d === 0 ? "start" : d === 90 ? "end" : "middle"));
    const f = (deg) => Math.pow(1 - Math.cos(deg * Math.PI / 180), 2.6);
    RIMS.forEach((r) => {
      const p = []; for (let i = 0; i <= 90; i++) p.push([X(i), Y(r.c[1] * f(i))]);
      el("polyline", { points: pts(p), class: r.cls }, plot);
    });
    // the hover boost on the shipped colour, x1.26
    const p = []; for (let i = 0; i <= 90; i++) p.push([X(i), Y(0.075 * 1.26 * f(i))]);
    el("polyline", { points: pts(p), class: "pl-line pl-thin pl-ghost" }, plot);
    // the key sits top left, where every curve is still flat; colours only if there's room
    const wide = W - L - R > 400;
    legend(plot, L + 8, Y(0.2) + 24, [
      ...RIMS.map((r) => ({ cls: r.cls, label: r.label + (wide ? ", " + r.t : "") + " · B/G " + (r.c[2] / r.c[1]).toFixed(2) })),
      { cls: "pl-line pl-thin pl-ghost", label: "shipped, while you point at her" },
    ]);
  });

  return { start() { if (!S) paint(); }, stop() {} };
}
