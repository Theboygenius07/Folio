/* Fig. 13 (walking the square) and Fig. 14 (her feet on the ground).

     WALK_SPEED 4.6, RUN_SPEED 8.2, ACCEL 12, MAX_STEP 1.5,
                                  the 50 ms step clamp, tryMove (1 axis at a time), canStand,
                                  and the asymmetric ground follow (instant up, 18 down)
     the town's blockers, read out of createTown() in a browser
                                  (103 circles; nothing else in the square stops her)

   "Both at once" is the version tryMove replaced: one test for the whole diagonal step.
   The figure's view is from above with north up, so W walks north rather than forward. */
import { heightAt, surfaceColor, SEA_LEVEL, WATER, DEEP, VISTAS } from "./world.js";
import { Study, s, txt, fitSvg, tabs, readout, num } from "./util.js";

const WALK_SPEED = 4.6, RUN_SPEED = 8.2, ACCEL = 12, MAX_STEP = 1.5;
const SPAWN = { x: 0, z: 4.5 };

// x, z, radius, in metres, as createTown() leaves them
const RAW = [0.195,1.083,1.739,0,0,1.739,-0.195,-1.083,1.739,1.919,3.031,0.701,2.475,2.475,0.701,3.031,1.919,0.701,-3.012,1.938,0.693,-2.475,2.475,0.693,-1.938,3.012,0.693,-1.934,-3.015,0.695,-2.475,-2.475,0.695,-3.015,-1.934,0.695,3.012,-1.937,0.693,2.475,-2.475,0.693,1.937,-3.012,0.693,2.505,-12.243,0.447,2.895,-12.157,0.447,-12.407,1.495,0.447,-12.449,1.098,0.447,12.287,-2.279,0.447,12.354,-1.884,0.447,-4.129,11.795,0.447,-4.505,11.657,0.447,3.52,15.6,3.319,1.76,15.6,3.319,0,15.6,3.319,-1.76,15.6,3.319,-3.52,15.6,3.319,1.9,11.85,1.5,0,11.85,1.5,-1.9,11.85,1.5,-4.803,12.2,0.72,-5.6,12.2,0.72,-6.397,12.2,0.72,6.275,12.2,0.688,5.6,12.2,0.688,4.925,12.2,0.688,-11.967,15.058,3.182,-13.056,13.953,3.182,-14.144,12.847,3.182,-15.233,11.742,3.182,-10.545,8.256,0.368,-10.924,7.871,0.368,-11.303,7.487,0.368,-11.682,7.102,0.368,-12.061,6.718,0.368,-6.895,11.96,0.368,-7.274,11.576,0.368,-7.653,11.191,0.368,-8.032,10.806,0.368,-8.411,10.422,0.368,15.228,10.886,2.882,14.009,12.162,2.882,12.791,13.438,2.882,11.572,14.714,2.882,8.414,10.139,0.368,8.041,10.53,0.368,7.668,10.92,0.368,7.295,11.311,0.368,6.922,11.701,0.368,12.006,6.379,0.368,11.633,6.77,0.368,11.26,7.16,0.368,10.887,7.551,0.368,10.514,7.941,0.368,-17.582,1.432,3.061,-17.461,-0.323,3.061,-17.339,-2.077,3.061,-17.218,-3.832,3.061,17.943,2.738,2.97,17.471,4.169,2.97,17,5.6,2.97,16.529,7.031,2.97,16.057,8.462,2.97,-12.169,-14.019,2.719,-10.884,-14.81,2.719,-9.6,-15.6,2.719,-8.316,-16.39,2.719,-7.031,-17.181,2.719,-5.521,-11.872,0.368,-5.061,-12.155,0.368,-4.602,-12.438,0.368,-4.142,-12.721,0.368,-3.682,-13.004,0.368,-9.95,-9.147,0.368,-9.49,-9.43,0.368,-9.03,-9.713,0.368,-8.57,-9.996,0.368,-8.11,-10.279,0.368,7.369,-16.973,2.978,8.856,-16.058,2.978,10.344,-15.142,2.978,11.831,-14.227,2.978,7.987,-10.079,0.368,8.447,-9.796,0.368,8.907,-9.513,0.368,9.367,-9.23,0.368,9.827,-8.947,0.368,3.558,-12.804,0.368,4.018,-12.521,0.368,4.478,-12.238,0.368,4.938,-11.955,0.368,5.398,-11.672,0.368];
const BLOCKERS = [];
for (let i = 0; i < RAW.length; i += 3) BLOCKERS.push({ x: RAW[i], z: RAW[i + 1], r: RAW[i + 2] });

const ink = "#1d1b18", ink2 = "#67625a", ink3 = "#9a958b", rule = "#e0dbd0", paper = "#f3f1ea";
const tintInk = () => getComputedStyle(document.body).getPropertyValue("--tint-ink").trim() || "#2a6db0";

/* ---------------- Fig. 13 ---------------- */
const REGION = { x0: -24, z0: -24, size: 48 };
// a walk that meets the east house at an angle: found by trying every start in the square
const DEMO = { from: { x: 11, z: 11 }, dir: [1, -1], secs: 3 };
const ROUTES = [["to the Tech Tower", 0, -1], ["to Kiel", -0.9487, 0.3162], ["to Nepal", 0.9267, -0.3757], ["to the museum", -0.1346, 0.9909]];
const SPAN = 3;

export function mountWalk(fig) {
  const plate = fig.querySelector(".wk-plate");
  const svg = fig.querySelector(".wk-svg");
  const plot = fig.querySelector(".wk-plot");
  const demoBtn = fig.querySelector(".wk-demo");
  const resetBtn = fig.querySelector(".wk-reset");
  const rd = readout(fig);
  const T = tintInk();
  // a phone has no keys to mention
  const hint = fig.querySelector(".wk-hint");
  if (hint && matchMedia("(pointer: coarse)").matches) hint.textContent = "Press and hold on the square, and she walks toward your finger.";

  /* the ground under the square, baked the way the map is */
  const canvas = document.createElement("canvas");
  canvas.className = "wk-ground"; canvas.setAttribute("aria-hidden", "true");
  plate.insertBefore(canvas, svg);
  const PX = 4, N = REGION.size * PX;
  canvas.width = N; canvas.height = N;
  (function bake() {
    const ctx = canvas.getContext("2d"), img = ctx.createImageData(N, N), c = [0, 0, 0];
    const H = new Float32Array((N + 2) * (N + 2));
    for (let j = -1; j <= N; j++) for (let i = -1; i <= N; i++) H[(j + 1) * (N + 2) + i + 1] = heightAt(REGION.x0 + (i + 0.5) / PX, REGION.z0 + (j + 0.5) / PX);
    const step = 1 / PX, lx = -0.52, ly = 0.74, lz = -0.43;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = (j + 1) * (N + 2) + i + 1, h = H[k];
      const nx = H[k - 1] - H[k + 1], ny = 2 * step, nz = H[k - (N + 2)] - H[k + (N + 2)];
      const inv = 1 / Math.hypot(nx, ny, nz);
      surfaceColor(REGION.x0 + (i + 0.5) / PX, REGION.z0 + (j + 0.5) / PX, h, 1 - Math.min(1, Math.max(0, ny * inv)), c);
      let sh = 0.74 + 0.46 * ((nx * lx + ny * ly + nz * lz) * inv);
      if (h < SEA_LEVEL) { for (let m = 0; m < 3; m++) c[m] = WATER[m] + (DEEP[m] - WATER[m]) * Math.min(1, (SEA_LEVEL - h) / 7); sh = 1; }
      const o = (j * N + i) * 4;
      img.data[o] = Math.min(255, c[0] * 255 * sh); img.data[o + 1] = Math.min(255, c[1] * 255 * sh); img.data[o + 2] = Math.min(255, c[2] * 255 * sh); img.data[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  })();

  /* the circles, the roads out, her */
  svg.setAttribute("viewBox", `${REGION.x0} ${REGION.z0} ${REGION.size} ${REGION.size}`);
  // one layer at one opacity, so a house reads as one grey shape with its circles drawn on it
  const solid = s("g", { opacity: 0.5 }, svg);
  const circles = BLOCKERS.map((b) => s("circle", { cx: b.x, cy: b.z, r: b.r, fill: "#3a3833", stroke: "#fdfcf9", "stroke-width": 0.12 }, solid));
  const edge = REGION.size / 2 - 1.6;
  for (const [name, dx, dz] of ROUTES) {
    const k = edge / Math.max(Math.abs(dx), Math.abs(dz));
    const x = dx * k, z = dz * k + (dz > 0.5 ? 0.4 : dz < -0.5 ? 0.6 : 0.45);
    txt(svg, x, z, name, { "text-anchor": Math.abs(dx) < 0.5 ? "middle" : dx < 0 ? "start" : "end", fill: "#fdfcf9", "font-size": 1.5, "font-weight": 600, "paint-order": "stroke", stroke: "rgba(10,12,18,0.6)", "stroke-width": 0.3, "stroke-linejoin": "round", style: "font-family: var(--font)" });
  }
  const trail = s("polyline", { fill: "none", stroke: "#fdfcf9", "stroke-width": 0.22, "stroke-linecap": "round", "stroke-linejoin": "round", opacity: 0.9 }, svg);
  const aim = s("line", { stroke: "#fdfcf9", "stroke-width": 0.12, "stroke-dasharray": "0.5 0.4", visibility: "hidden" }, svg);
  const me = s("g", {}, svg);
  s("circle", { r: 0.62, fill: ink, stroke: "#fdfcf9", "stroke-width": 0.22 }, me);
  const nose = s("path", { d: "M0 -1.25 L0.42 -0.55 L-0.42 -0.55 Z", fill: "#fdfcf9" }, me);

  /* the system */
  let mode = "axis", pos, vel, walked, slid, dead, wasDead, hist, clock, trailPts, heading, demo, keys = new Set(), jog = false, target = null;
  const flash = new Map();
  function blockerAt(x, z) {
    for (let i = 0; i < BLOCKERS.length; i++) { const b = BLOCKERS[i]; if ((x - b.x) ** 2 + (z - b.z) ** 2 < b.r * b.r) return i; }
    return heightAt(x, z) - heightAt(pos.x, pos.z) < MAX_STEP ? -1 : -2;
  }
  function reset() {
    pos = { ...SPAWN }; vel = { x: 0, z: 0 }; walked = 0; slid = 0; dead = 0; wasDead = false;
    hist = []; clock = 0; trailPts = [[pos.x, pos.z]]; heading = Math.PI; demo = null;
    flash.clear();
    paint();
  }

  /* stepped at a fixed 60 Hz, so a slow frame here doesn't change where she ends up */
  const STEP = 1 / 60;
  let acc = 0;
  function update(dt) {
    acc = Math.min(acc + dt, 0.1);
    let busy = false, moved = 0, n = 0;
    while (acc >= STEP) { acc -= STEP; const r = stepOnce(STEP); busy = busy || r.busy; moved += r.moved; n++; }
    if (!n) return true;
    hist.push({ t: clock, v: moved / (n * STEP) });
    while (hist.length && clock - hist[0].t > SPAN + 0.5) hist.shift();
    return busy;
  }
  function stepOnce(step) {
    clock += step;
    let ix = 0, iz = 0;
    if (keys.has("n")) iz -= 1;
    if (keys.has("s")) iz += 1;
    if (keys.has("w")) ix -= 1;
    if (keys.has("e")) ix += 1;
    if (demo) { [ix, iz] = DEMO.dir; demo.t += step; if (demo.t >= DEMO.secs) demo = null; }
    else if (target && !ix && !iz) {
      const dx = target.x - pos.x, dz = target.z - pos.z;
      if (Math.hypot(dx, dz) > 0.35) { ix = dx; iz = dz; }
    }
    const len = Math.hypot(ix, iz);
    if (len > 0) { ix /= len; iz /= len; }
    const speed = jog ? RUN_SPEED : WALK_SPEED;
    const t = 1 - Math.exp(-ACCEL * step);
    vel.x += (ix * speed - vel.x) * t;
    vel.z += (iz * speed - vel.z) * t;
    const dx = vel.x * step, dz = vel.z * step, ox = pos.x, oz = pos.z;
    let bx = false, bz = false;
    if (mode === "axis") {
      // tryMove: x, then z, each refused on its own
      const a = blockerAt(pos.x + dx, pos.z);
      if (a === -1) pos.x += dx; else { bx = true; if (a >= 0) flash.set(a, 0.45); }
      const b = blockerAt(pos.x, pos.z + dz);
      if (b === -1) pos.z += dz; else { bz = true; if (b >= 0) flash.set(b, 0.45); }
    } else {
      const a = blockerAt(pos.x + dx, pos.z + dz);
      if (a === -1) { pos.x += dx; pos.z += dz; } else { bx = bz = true; if (a >= 0) flash.set(a, 0.45); }
    }
    const moved = Math.hypot(pos.x - ox, pos.z - oz);
    walked += moved;
    if (mode === "axis" && bx !== bz) slid += moved;
    const trying = Math.hypot(dx, dz) > 1e-3 && len > 0;
    const isDead = trying && moved < 1e-6;
    if (isDead && !wasDead) dead++;
    wasDead = isDead;
    if (moved > 1e-4) {
      heading = Math.atan2(pos.x - ox, -(pos.z - oz));
      const last = trailPts[trailPts.length - 1];
      if (Math.hypot(pos.x - last[0], pos.z - last[1]) > 0.25) { trailPts.push([pos.x, pos.z]); if (trailPts.length > 160) trailPts.shift(); }
    }
    for (const [i, f] of flash) { const n = f - step; if (n <= 0) flash.delete(i); else flash.set(i, n); }
    return { moved, busy: len > 0 || moved > 1e-4 || Math.hypot(vel.x, vel.z) > 0.02 };
  }

  function paint() {
    me.setAttribute("transform", `translate(${pos.x.toFixed(3)} ${pos.z.toFixed(3)}) rotate(${((heading * 180) / Math.PI).toFixed(1)})`);
    trail.setAttribute("points", trailPts.map((p) => p[0].toFixed(2) + "," + p[1].toFixed(2)).join(" ") + ` ${pos.x.toFixed(2)},${pos.z.toFixed(2)}`);
    if (target && !demo) { aim.setAttribute("visibility", "visible"); aim.setAttribute("x1", pos.x); aim.setAttribute("y1", pos.z); aim.setAttribute("x2", target.x); aim.setAttribute("y2", target.z); }
    else aim.setAttribute("visibility", "hidden");
    circles.forEach((c, i) => {
      const on = flash.has(i);
      if ((c.dataset.on === "1") === on) return;
      c.dataset.on = on ? "1" : "0";
      c.setAttribute("stroke-width", on ? 0.3 : 0.12);
      c.setAttribute("fill", on ? "#2a6db0" : "#3a3833");
    });
    const v = hist.length ? hist[hist.length - 1].v : 0;
    rd("v", `${num(v, 1)} m/s`);
    rd("d", `${num(walked, 0)} m`);
    rd("slid", `${num(slid, 1)} m`);
    rd("dead", String(dead));
    drawPlot();
  }

  /* the plot: speed over the last 3 s */
  let PL = null;
  fitSvg(plot, () => 150, (w, h) => {
    plot.textContent = "";
    const L = 30, R = w - 4, Tp = 26, B = h - 20, vmax = 9;
    const Y = (v) => B - (v / vmax) * (B - Tp);
    txt(plot, 0, 12, "Her speed, last 3 seconds", { class: "ann", fill: ink });
    s("line", { x1: L, x2: R, y1: B, y2: B, stroke: rule }, plot);
    for (const [v, l] of [[WALK_SPEED, "walk"], [RUN_SPEED, "jog"]]) {
      s("line", { x1: L, x2: R, y1: Y(v), y2: Y(v), stroke: rule, "stroke-dasharray": "2 3" }, plot);
      txt(plot, L - 5, Y(v) + 4, num(v, 1), { class: "ann", "text-anchor": "end", "font-size": 11 });
      txt(plot, R, Y(v) - 4, l, { class: "ann", "text-anchor": "end", "font-size": 11 });
    }
    txt(plot, L - 5, B + 4, "0", { class: "ann", "text-anchor": "end", "font-size": 11 });
    txt(plot, L, B + 15, "−3 s", { class: "ann", "font-size": 11 });
    txt(plot, R, B + 15, "now", { class: "ann", "text-anchor": "end", "font-size": 11 });
    const line = s("path", { fill: "none", stroke: T, "stroke-width": 2, "stroke-linejoin": "round" }, plot);
    PL = { L, R, B, Y, line };
    drawPlot();
  });
  function drawPlot() {
    if (!PL || !hist) return;
    const { L, R, Y, line } = PL, X = (t) => R - ((clock - t) / SPAN) * (R - L);
    // averaged over 0.1 s: sliding along a chain of circles alternates a free step and a refused
    // one, and drawn raw that flicker hides the speed she actually keeps
    let d = "";
    for (let i = 0; i < hist.length; i++) {
      const p = hist[i];
      if (clock - p.t > SPAN) continue;
      let sum = 0, n = 0;
      for (let j = i; j >= 0 && p.t - hist[j].t < 0.1; j--) { sum += hist[j].v; n++; }
      d += (d ? "L" : "M") + X(p.t).toFixed(1) + " " + Y(sum / n).toFixed(1);
    }
    line.setAttribute("d", d || `M${L} ${Y(0)}L${R} ${Y(0)}`);
  }

  /* input: keys on the focused square, or a press held on it */
  const KEYMAP = { KeyW: "n", ArrowUp: "n", KeyS: "s", ArrowDown: "s", KeyA: "w", ArrowLeft: "w", KeyD: "e", ArrowRight: "e" };
  plate.addEventListener("keydown", (e) => {
    jog = e.shiftKey;
    const k = KEYMAP[e.code];
    if (!k) return;
    e.preventDefault(); demo = null; keys.add(k); wake();
  });
  plate.addEventListener("keyup", (e) => { jog = e.shiftKey; const k = KEYMAP[e.code]; if (k) keys.delete(k); });
  plate.addEventListener("blur", () => { keys.clear(); jog = false; });
  const toWorld = (e) => {
    const rc = plate.getBoundingClientRect();
    return { x: REGION.x0 + ((e.clientX - rc.left) / rc.width) * REGION.size, z: REGION.z0 + ((e.clientY - rc.top) / rc.height) * REGION.size };
  };
  plate.addEventListener("pointerdown", (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    plate.setPointerCapture(e.pointerId);
    demo = null; target = toWorld(e); jog = e.shiftKey; wake();
  });
  plate.addEventListener("pointermove", (e) => { if (target) target = toWorld(e); });
  const up = () => { target = null; };
  plate.addEventListener("pointerup", up); plate.addEventListener("pointercancel", up);

  demoBtn.addEventListener("click", () => {
    keys.clear(); target = null;
    reset();
    pos = { ...DEMO.from }; trailPts = [[pos.x, pos.z]];
    demo = { t: 0 }; jog = false;
    // with reduced motion, run the whole walk at once and show where it ends
    if (Study.reduce) { while (demo) update(STEP); for (let i = 0; i < 30; i++) update(STEP); paint(); return; }
    paint(); wake();
  });
  resetBtn.addEventListener("click", () => { reset(); });
  tabs(fig.querySelector('[aria-label="How a blocked step is handled"]'), "data-rule", (v) => { mode = v; });

  /* the loop runs while she moves, and until the plot has run flat */
  let stop = null, visible = false, still = 0;
  const loop = (t, dt) => {
    const busy = update(dt);
    paint();
    still = busy ? 0 : still + dt;
    if (still > SPAN + 0.2) { stop = null; return false; }
  };
  function wake() { still = 0; if (visible && !stop) stop = Study.raf(loop); }

  reset();
  return {
    start() { visible = true; },
    stop() { visible = false; keys.clear(); target = null; demo = null; stop && stop(); stop = null; },
  };
}

/* ---------------- Fig. 14 ---------------- */
const GOAL = VISTAS.nepal;
const WALK_LEN = Math.hypot(GOAL.x, GOAL.z);

/** The walk, stepped at 60 Hz: the ground, and her feet under each rule. */
function follow(pace) {
  const dt = 1 / 60, ux = GOAL.x / WALK_LEN, uz = GOAL.z / WALK_LEN;
  let d = 0, v = 0, both = heightAt(0, 0), ship = both;
  const out = { d: [0], g: [both], both: [0], ship: [0], sunkBoth: 0, sunkShip: 0, float: 0 };
  const ease = 1 - Math.exp(-18 * dt);
  while (d < WALK_LEN) {
    v += (pace - v) * (1 - Math.exp(-ACCEL * dt));
    d = Math.min(WALK_LEN, d + v * dt);
    const g = heightAt(ux * d, uz * d);
    both += (g - both) * ease;                       // eased both ways
    ship = g > ship ? g : ship + (g - ship) * ease;  // up at once, down eased
    out.d.push(d); out.g.push(g);
    out.both.push((both - g) * 100); out.ship.push((ship - g) * 100);
    out.sunkBoth = Math.max(out.sunkBoth, (g - both) * 100);
    out.sunkShip = Math.max(out.sunkShip, (g - ship) * 100);
    out.float = Math.max(out.float, (ship - g) * 100);
  }
  return out;
}

export function mountFollow(fig) {
  const svg = fig.querySelector(".gf-plot");
  const rd = readout(fig);
  const RUNS = { walk: follow(WALK_SPEED), jog: follow(RUN_SPEED) };
  let pace = "jog";

  const view = fitSvg(svg, (w) => (w < 560 ? 330 : 320), (w, h) => {
    svg.textContent = "";
    const T = tintInk(), run = RUNS[pace], narrow = w < 560;
    const L = 46, R = w - (narrow ? 6 : 112);
    const X = (d) => L + (d / WALK_LEN) * (R - L);
    let gmin = Infinity, gmax = -Infinity;
    for (const g of run.g) { gmin = Math.min(gmin, g); gmax = Math.max(gmax, g); }
    gmin = Math.floor(gmin); gmax = Math.ceil(gmax);
    // top: the ground
    const t0 = 22, t1 = 108, Yg = (g) => t1 - ((g - gmin) / (gmax - gmin)) * (t1 - t0);
    txt(svg, 0, 12, "The ground, metres", { class: "ann", fill: ink });
    for (let g = Math.ceil(gmin / 2) * 2; g <= gmax; g += 2) {
      s("line", { x1: L, x2: R, y1: Yg(g), y2: Yg(g), stroke: rule }, svg);
      txt(svg, L - 6, Yg(g) + 4, `${g}`, { class: "ann", "text-anchor": "end", "font-size": 11 });
    }
    let dg = "";
    for (let i = 0; i < run.d.length; i += 3) dg += (i ? "L" : "M") + X(run.d[i]).toFixed(1) + " " + Yg(run.g[i]).toFixed(1);
    s("path", { d: dg + `L${X(WALK_LEN)} ${t1}L${L} ${t1}Z`, fill: "#e4ddc9" }, svg);
    s("path", { d: dg, fill: "none", stroke: ink2, "stroke-width": 1.5 }, svg);
    // bottom: feet against the ground, centimetres
    const cmin = -12, cmax = 6, b0 = 140, b1 = h - (narrow ? 56 : 34), Yc = (c) => b0 + ((cmax - c) / (cmax - cmin)) * (b1 - b0);
    txt(svg, 0, b0 - 14, "Her feet against the ground, centimetres", { class: "ann", fill: ink });
    s("rect", { x: L, y: Yc(0), width: R - L, height: Yc(cmin) - Yc(0), fill: "#efe9dc" }, svg);
    for (const c of [5, 0, -5, -10]) {
      s("line", { x1: L, x2: R, y1: Yc(c), y2: Yc(c), stroke: c ? rule : ink3, "stroke-width": c ? 1 : 1.2 }, svg);
      txt(svg, L - 6, Yc(c) + 4, c > 0 ? `+${c}` : c < 0 ? `−${-c}` : "0", { class: "ann", "text-anchor": "end", "font-size": 11 });
    }
    txt(svg, L + 6, Yc(cmin) - 6, narrow ? "below: sinking into the hill" : "below the line: her eyeline sinking into the hill", { class: "ann", "font-size": 11 });
    const line = (arr, attrs) => {
      let d = "";
      for (let i = 0; i < arr.length; i += 2) d += (i ? "L" : "M") + X(run.d[i]).toFixed(1) + " " + Yc(Math.max(cmin, Math.min(cmax, arr[i]))).toFixed(1);
      return s("path", { d, fill: "none", "stroke-linejoin": "round", ...attrs }, svg);
    };
    line(run.both, { stroke: ink3, "stroke-width": 1.6, "stroke-dasharray": "4 3" });
    line(run.ship, { stroke: T, "stroke-width": 2 });
    // direct labels at the right end, or a small key when there's no room
    const endBoth = run.both[run.both.length - 1], endShip = run.ship[run.ship.length - 1];
    const lab = { "font-size": 12, "font-weight": 600, style: "font-family: var(--font)" };
    if (!narrow) {
      let yb = Yc(endBoth) + 4, ys = Yc(endShip) + 4;
      if (Math.abs(yb - ys) < 15) { if (yb > ys) yb = ys + 15; else ys = yb + 15; }
      txt(svg, R + 8, ys, "shipped", { ...lab, fill: ink });
      txt(svg, R + 8, yb, "eased both ways", { ...lab, fill: ink2 });
    } else {
      const ky = h - 8;
      s("line", { x1: L, x2: L + 18, y1: ky - 4, y2: ky - 4, stroke: T, "stroke-width": 2 }, svg);
      txt(svg, L + 24, ky, "shipped", { class: "ann", "font-size": 11 });
      s("line", { x1: L + 90, x2: L + 108, y1: ky - 4, y2: ky - 4, stroke: ink3, "stroke-width": 1.6, "stroke-dasharray": "4 3" }, svg);
      txt(svg, L + 114, ky, "eased both ways", { class: "ann", "font-size": 11 });
    }
    // the ends of the walk
    const ay = narrow ? b1 + 16 : h - 10;
    txt(svg, L, ay, "town square", { class: "ann", "font-size": 11 });
    txt(svg, R, ay, `Nepal overlook, ${num(WALK_LEN, 0)} m`, { class: "ann", "text-anchor": "end", "font-size": 11 });
    // a crosshair for reading any point off the walk
    const cross = s("g", { visibility: "hidden" }, svg);
    const cl = s("line", { y1: t0, y2: b1, stroke: ink2 }, cross);
    const ct = txt(cross, 0, t0 - 4, "", { class: "ann", fill: ink, "font-size": 11 });
    svg.onpointermove = (e) => {
      const rc = svg.getBoundingClientRect(), x = ((e.clientX - rc.left) / rc.width) * w;
      if (x < L || x > R) { cross.setAttribute("visibility", "hidden"); return; }
      const d = ((x - L) / (R - L)) * WALK_LEN;
      let i = 0;
      while (i < run.d.length - 1 && run.d[i] < d) i++;
      cross.setAttribute("visibility", "visible");
      cl.setAttribute("x1", x); cl.setAttribute("x2", x);
      ct.setAttribute("x", x + (x > (L + R) / 2 ? -6 : 6));
      ct.setAttribute("text-anchor", x > (L + R) / 2 ? "end" : "start");
      ct.textContent = narrow ? `${num(d, 0)} m: eased ${num(run.both[i], 1)}, shipped ${num(run.ship[i], 1)} cm` : `${num(d, 0)} m along: ground ${num(run.g[i], 1)} m, eased ${num(run.both[i], 1)} cm, shipped ${num(run.ship[i], 1)} cm`;
    };
    svg.onpointerleave = () => cross.setAttribute("visibility", "hidden");
    rd("sunk", `${num(run.sunkBoth, 1)} cm`);
    rd("ship", `${num(run.sunkShip, 1)} cm`);
    rd("float", `${num(run.float, 1)} cm`);
  });
  tabs(fig.querySelector('[aria-label="Pace"]'), "data-pace", (v) => { pace = v; view.redraw(); });
  return { start() {}, stop() {} };
}
