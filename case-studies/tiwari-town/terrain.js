/* Fig. 3: the ground, 1 layer at a time.

   The game's ground function, split into the layers it applies in order. Each sample
   keeps the height after every layer, so a tab only re-shades; nothing is re-sampled.
   The last layer is the full function, and is checked against it once on mount. */
import { Noise, WORLD_SEED, TERRAIN, VISTAS, SEA_LEVEL, CONNECT4, GARDEN, GARDEN_WATER, MUSEUM_WELL,
  WATER, DEEP, smoothstep, lerp, surfaceColor, heightAt, shapeGarden } from "./world.js";
import { s, txt, fitSvg, tabs, readout, num } from "./util.js";

const noise = new Noise(WORLD_SEED); // same seed, same permutation as the game's
const N = 220; // 1 m a sample
const LIGHT = [-0.52, 0.74, -0.43]; // the minimap's light, from the north-west
const VLIST = Object.values(VISTAS);
const LAYERS = [
  ["Base", "Rolling noise, 4 octaves, ±7 m. Every hill here comes from the seed."],
  ["Detail", "A finer noise, 3 octaves, adds ±55 cm, so the ground under her feet is never quite flat."],
  ["Mountains", "Ridged noise to the power 1.3, times 72 m, fading in over 72 m toward the north-east. The highest peak comes out at 38.8 m."],
  ["Sea", "The west is pulled toward 5.5 m below sea level. Where it dips under, that's the Baltic."],
  ["Town", "Flattened inside 26 m of the square, easing back over 22 m, with ±65 cm of noise left so it isn't a table."],
  ["Pads", "Each place gets a level pad, 18 to 42 m out from its centre, and the museum a well dug down to −5.5 m."],
  ["Pond", "A pond 1.35 m deep round the Connect 4 island, with the causeway left standing so she can walk across."],
];

const baseAt = (x, z) => {
  let h = (noise.fbm(x * 0.008, z * 0.008, 0, 4) - 0.5) * 14;
  const sea = smoothstep(30, 96, -x - z * 0.15);
  if (sea > 0) h = lerp(h, SEA_LEVEL - 5.5, sea * 0.92);
  return h;
};
const PAD_H = VLIST.map((v) => baseAt(v.x, v.z));

/** The ground function, keeping the height after each layer. */
function layered(x, z, out) {
  let h = (noise.fbm(x * 0.008, z * 0.008, 0, 4) - 0.5) * 14; out[0] = h;
  h += (noise.fbm(x * 0.05, z * 0.05, 11, 3) - 0.5) * 1.1; out[1] = h;
  const nepal = smoothstep(46, 118, x - z * 0.35);
  if (nepal > 0) h += Math.pow(noise.ridged(x * 0.0075, z * 0.0075, 5, 4), 1.3) * 72 * nepal;
  out[2] = h;
  const sea = smoothstep(30, 96, -x - z * 0.15);
  if (sea > 0) h = lerp(h, SEA_LEVEL - 5.5, sea * 0.92);
  out[3] = h;
  const town = 1 - smoothstep(TERRAIN.townRadius, TERRAIN.townRadius + TERRAIN.townFalloff, Math.hypot(x, z));
  if (town > 0) h = lerp(h, (noise.fbm(x * 0.02, z * 0.02, 3, 2) - 0.5) * 1.3, town);
  out[4] = h;
  for (let i = 0; i < VLIST.length; i++) {
    const v = VLIST[i];
    const flat = 1 - smoothstep(v.pad, v.pad + 16, Math.hypot(x - v.x, z - v.z));
    if (flat > 0) h = lerp(h, PAD_H[i], flat * 0.95);
  }
  if (x > MUSEUM_WELL.x0 && x < MUSEUM_WELL.x1 && z > MUSEUM_WELL.z0 && z < MUSEUM_WELL.z1) h = Math.min(h, MUSEUM_WELL.floor);
  out[5] = h;
  out[6] = shapeGarden(x, z, h);
  return out;
}

/* the walk drawn under the map: from the sea in the west, through town, to the mountains,
   on the line through Kiel and the Nepal overlook */
const K = VISTAS.kiel, P = VISTAS.nepal;
const DIR = (() => { const dx = P.x - K.x, dz = P.z - K.z, l = Math.hypot(dx, dz); return [dx / l, dz / l]; })();
const A = { x: -110, z: K.z + (-110 - K.x) * (DIR[1] / DIR[0]) };
const LEN = 220 / DIR[0];
const PROF_N = 260;
const along = (t) => ({ x: A.x + DIR[0] * LEN * t, z: A.z + DIR[1] * LEN * t });
const marks = [["Kiel", K], ["town", { x: 0, z: 0 }], ["Nepal", P]].map(([l, p]) => [l, ((p.x - A.x) * DIR[0] + (p.z - A.z) * DIR[1]) / LEN]);

export function mountTerrain(fig) {
  const canvas = fig.querySelector(".tr-ground");
  const svg = fig.querySelector(".tr-svg");
  const prof = fig.querySelector(".tr-prof");
  const stepB = fig.querySelector(".tr-step b");
  const stepS = fig.querySelector(".tr-step span");
  const rd = readout(fig);
  const ink = "#1d1b18", ink3 = "#9a958b", rule = "#e0dbd0";
  const tintInk = getComputedStyle(document.body).getPropertyValue("--tint-ink").trim() || "#2a6db0";
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(N, N);
  const H = Array.from({ length: 7 }, () => new Float32Array(N * N));
  const PH = Array.from({ length: 7 }, () => new Float32Array(PROF_N + 1));
  const tmp = new Float64Array(7);
  const step = TERRAIN.width / N, origin = -TERRAIN.width / 2 + step / 2;
  let layer = 6, ready = false, row = 0, raf = 0, profDraw = null;

  // the transect on the map
  const a = along(0), b = along(1);
  s("line", { x1: a.x, y1: a.z, x2: b.x, y2: b.z, stroke: "#fdfcf9", "stroke-width": 1.2, "stroke-dasharray": "3 3" }, svg);
  for (const [, t] of marks) { const p = along(t); s("circle", { cx: p.x, cy: p.z, r: 2.6, fill: "#fdfcf9", stroke: ink, "stroke-width": 0.8 }, svg); }

  for (let i = 0; i <= PROF_N; i++) {
    const p = along(i / PROF_N);
    layered(p.x, p.z, tmp);
    for (let k = 0; k < 7; k++) PH[k][i] = tmp[k];
  }
  let pmin = Infinity, pmax = -Infinity;
  for (const arr of PH) for (const v of arr) { if (v < pmin) pmin = v; if (v > pmax) pmax = v; }
  pmin = Math.floor(Math.min(pmin, SEA_LEVEL) - 1); pmax = Math.ceil(pmax + 2);

  function shade(k) {
    const h = H[k], c = [0, 0, 0], [lx, ly, lz] = LIGHT;
    let hi = -Infinity, lo = Infinity, wet = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const q = j * N + i, x = origin + i * step, z = origin + j * step, v = h[q];
      if (v > hi) hi = v; if (v < lo) lo = v;
      const hL = h[q - (i > 0 ? 1 : 0)], hR = h[q + (i < N - 1 ? 1 : 0)];
      const hD = h[q - (j > 0 ? N : 0)], hU = h[q + (j < N - 1 ? N : 0)];
      const nx = hL - hR, ny = 2 * step, nz = hD - hU, inv = 1 / Math.hypot(nx, ny, nz);
      surfaceColor(x, z, v, 1 - Math.min(1, Math.max(0, ny * inv)), c);
      const pond = k === 6 && Math.hypot(x - CONNECT4.x, z - CONNECT4.z) < GARDEN.bank + 1 && v < GARDEN_WATER;
      const sea = v < SEA_LEVEL;
      if (pond || sea) {
        wet++;
        const t = Math.min(1, ((pond ? GARDEN_WATER : SEA_LEVEL) - v) / 7);
        for (let m = 0; m < 3; m++) c[m] = WATER[m] + (DEEP[m] - WATER[m]) * t;
      }
      const sh = pond || sea ? 1 : 0.74 + 0.46 * ((nx * lx + ny * ly + nz * lz) * inv);
      const o = q * 4;
      img.data[o] = Math.min(255, c[0] * 255 * sh); img.data[o + 1] = Math.min(255, c[1] * 255 * sh);
      img.data[o + 2] = Math.min(255, c[2] * 255 * sh); img.data[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const c0 = (N / 2 | 0) * N + (N / 2 | 0);
    rd("hi", num(hi, 1) + " m"); rd("lo", num(lo, 1) + " m");
    rd("wet", Math.round((wet / (N * N)) * 100) + "%"); rd("town", num(h[c0], 2) + " m");
  }

  function show(k) {
    layer = k;
    stepB.textContent = `${k + 1} of 7. ${LAYERS[k][0]}. `;
    stepS.textContent = LAYERS[k][1];
    if (ready) shade(k);
    profDraw && profDraw.redraw();
  }

  profDraw = fitSvg(prof, (w) => Math.round(Math.min(200, Math.max(150, w * 0.42))), (w, h) => {
    prof.textContent = "";
    const L = 34, R = 8, T = 10, B = 24;
    const X = (t) => L + t * (w - L - R), Y = (v) => T + (1 - (v - pmin) / (pmax - pmin)) * (h - T - B);
    for (const v of [0, 20, 40, 60]) {
      if (v > pmax || v < pmin) continue;
      s("line", { x1: L, x2: w - R, y1: Y(v), y2: Y(v), stroke: rule, "stroke-width": 1 }, prof);
      txt(prof, L - 6, Y(v) + 4, `${v} m`, { "text-anchor": "end", class: "ann", "font-size": 11 });
    }
    s("line", { x1: L, x2: w - R, y1: Y(SEA_LEVEL), y2: Y(SEA_LEVEL), stroke: "#3f6f92", "stroke-width": 1, "stroke-dasharray": "4 3" }, prof);
    txt(prof, w - R, Y(SEA_LEVEL) + 13, "sea level", { "text-anchor": "end", class: "ann", "font-size": 11, fill: "#3f6f92" });
    const path = (arr) => arr.reduce((d, v, i) => d + (i ? "L" : "M") + X(i / PROF_N).toFixed(1) + " " + Y(v).toFixed(1), "");
    if (layer > 0) s("path", { d: path(PH[layer - 1]), fill: "none", stroke: ink3, "stroke-width": 1.3, "stroke-dasharray": "3 3" }, prof);
    s("path", { d: path(PH[layer]), fill: "none", stroke: tintInk, "stroke-width": 2 }, prof);
    for (const [l, t] of marks) {
      s("line", { x1: X(t), x2: X(t), y1: h - B, y2: h - B + 5, stroke: ink3 }, prof);
      txt(prof, X(t), h - 6, l, { "text-anchor": "middle", class: "ann", "font-size": 11.5 });
    }
  });

  // bake every layer at once, 10 ms a frame, then shade the one on show
  function tick() {
    const t0 = performance.now();
    while (row < N && performance.now() - t0 < 10) {
      const z = origin + row * step;
      for (let i = 0; i < N; i++) {
        layered(origin + i * step, z, tmp);
        for (let k = 0; k < 7; k++) H[k][row * N + i] = tmp[k];
      }
      row++;
    }
    if (row < N) { raf = requestAnimationFrame(tick); return; }
    ready = true;
    // the last layer must be the game's own function, sample for sample (to float32, which is how the layers are kept)
    let worst = 0;
    for (let j = 0; j < N; j += 7) for (let i = 0; i < N; i += 7) worst = Math.max(worst, Math.abs(H[6][j * N + i] - heightAt(origin + i * step, origin + j * step)));
    if (worst > 1e-4) console.warn("terrain layers drift from the ground function by", worst);
    shade(layer);
  }

  tabs(fig.querySelector('[aria-label="Layers of the ground"]'), "data-layer", (v) => show(+v));
  show(6);
  return {
    start() { if (!ready && !raf) raf = requestAnimationFrame(tick); },
    stop() {},
  };
}
