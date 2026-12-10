/* Fig. 11: the 4 boats through the same manoeuvres.

     stepBoat (nitro, steering, speed), polar, turnAuthority, NO_GO,
                               BOOST_DRAIN 1, BOOST_RAMP 3.2
     the 4 tunings, numbers unchanged
     WIND_FROM (out to sea), angleOffWind

   Only what these manoeuvres touch is ported: no hull damage (a new boat), no collisions,
   no heel or trim, which are looks and don't move the boat. Every run is stepped at 60 Hz
   once on mount; the figure only replays it. */
import { Study, s, txt, fitSvg, tabs, num } from "./util.js";

const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };

/* ---------------- Boat physics ---------------- */
const NO_GO = 38, BOOST_DRAIN = 1, BOOST_RAMP = 3.2;
function polar(awa) {
  const d = (awa * 180) / Math.PI;
  if (d < NO_GO) return 0.14 + 0.34 * smoothstep(0, NO_GO, d);
  if (d < 90) return lerp(0.48, 1, smoothstep(NO_GO, 90, d));
  if (d < 150) return lerp(1, 0.93, smoothstep(90, 150, d));
  return lerp(0.93, 0.76, smoothstep(150, 180, d));
}
// the wind comes from out at sea, +r, so heading 0 points straight into it
const angleOffWind = (h) => Math.acos(clamp(Math.cos(h), -1, 1));
const wrap = (a) => { let x = (a + Math.PI) % (2 * Math.PI); if (x < 0) x += 2 * Math.PI; return x - Math.PI; };
const authority = (v, t) => clamp(v / t.turnSpeedRef, 0.16, 1);

function stepBoat(b, helm, dt, t) {
  const step = Math.min(dt, 0.05);
  const firing = helm.boost && b.boost > 0;
  if (firing) b.boost = Math.max(0, b.boost - BOOST_DRAIN * step);
  else b.boost = Math.min(t.boostCapacity, b.boost + t.boostRegen * step);
  b.blend = lerp(b.blend, firing ? 1 : 0, 1 - Math.exp(-BOOST_RAMP * step));
  b.heading = wrap(b.heading + helm.rudder * t.turnRate * authority(b.speed, t) * step);
  const rig = t.usesWind ? polar(angleOffWind(b.heading)) : 1;
  const target = t.topSpeed * rig * lerp(1, t.boostPower, b.blend) * clamp(helm.throttle, 0, 1);
  b.speed = lerp(b.speed, target, 1 - Math.exp(-(target > b.speed ? t.accel : t.decel) * step));
  b.r += Math.cos(b.heading) * b.speed * step;
  b.s += Math.sin(b.heading) * b.speed * step;
}

/* ---------------- Boat kinds, in the picker's order ---------------- */
const BOATS = [
  { id: "speedboat", name: "Speedboat", short: "Speedboat", c: "#2a6db0",
    t: { topSpeed: 19.5, accel: 1.5, decel: 0.85, turnRate: 0.95, turnSpeedRef: 8, usesWind: false, boostPower: 1.42, boostCapacity: 4.2, boostRegen: 0.2 } },
  { id: "rib", name: "RIB", short: "RIB", c: "#e0602a",
    t: { topSpeed: 15, accel: 2.3, decel: 1.6, turnRate: 1.85, turnSpeedRef: 3, usesWind: false, boostPower: 1.35, boostCapacity: 3.4, boostRegen: 0.26 } },
  { id: "launch", name: "Harbour launch", short: "Launch", c: "#1f9a7a",
    t: { topSpeed: 14, accel: 1.0, decel: 0.55, turnRate: 1.3, turnSpeedRef: 5, usesWind: false, boostPower: 1.55, boostCapacity: 6.5, boostRegen: 0.3 } },
  { id: "yacht", name: "Sailing yacht", short: "Yacht", c: "#e6ac00",
    t: { topSpeed: 9.4, accel: 0.9, decel: 1.35, turnRate: 1.25, turnSpeedRef: 4.2, usesWind: true, boostPower: 1.22, boostCapacity: 2.6, boostRegen: 0.14 } },
];

/* ---------------- the runs ---------------- */
const HZ = 60, DT = 1 / HZ;
const BEAM = Math.PI / 2; // 90° off the wind: the yacht's fastest heading, and any heading for an engine
const fresh = (t, speed) => ({ r: 0, s: 0, heading: BEAM, speed, boost: t.boostCapacity, blend: 0 });
const LAUNCH_S = 10, NITRO_S = 12;

function runLaunch(t) {
  const b = fresh(t, 0), v = [0];
  for (let i = 1; i <= LAUNCH_S * HZ; i++) { stepBoat(b, { rudder: 0, throttle: 1, boost: false }, DT, t); v.push(b.speed); }
  const t95 = v.findIndex((x) => x >= 0.95 * t.topSpeed) / HZ;
  return { v, t95, dist: Math.hypot(b.r, b.s) };
}
function runTurn(t) {
  // full rudder from top speed, turning away from the wind, until she's turned round
  const b = fresh(t, t.topSpeed * (t.usesWind ? polar(BEAM) : 1));
  const pts = [[0, 0, 0]];
  let turned = 0, prev = b.heading, slow = b.speed;
  while (turned < Math.PI && pts.length < 40 * HZ) {
    stepBoat(b, { rudder: 1, throttle: 1, boost: false }, DT, t);
    turned += wrap(b.heading - prev); prev = b.heading;
    slow = Math.min(slow, b.speed);
    // screen frame: she starts heading up and turns right; across is r, ahead is s
    pts.push([b.r, b.s, turned]);
  }
  return { pts, across: Math.abs(b.r), secs: (pts.length - 1) / HZ, slow };
}
function runNitro(t) {
  const b = fresh(t, t.topSpeed), v = [b.speed];
  let lit = true, gain = 0;
  for (let i = 1; i <= NITRO_S * HZ; i++) {
    stepBoat(b, { rudder: 0, throttle: 1, boost: lit }, DT, t);
    if (b.boost <= 0) lit = false; // lit until the tank runs dry, then let go
    v.push(b.speed);
    gain += (b.speed - t.topSpeed) * DT;
  }
  return { v, peak: Math.max(...v), gain };
}
const RUNS = BOATS.map((B) => ({ launch: runLaunch(B.t), turn: runTurn(B.t), nitro: runNitro(B.t) }));
const speedAt = (B, deg) => B.t.topSpeed * (B.t.usesWind ? polar((deg * Math.PI) / 180) : 1);

const R = (id) => RUNS[BOATS.findIndex((b) => b.id === id)];
const m0 = (x) => num(x, 0), m1 = (x) => num(x, 1);
const SAY = {
  launch: () => `From rest, the RIB reaches 95% of its top speed in ${m1(R("rib").launch.t95)} s, the speedboat in ${m1(R("speedboat").launch.t95)}, the launch in ${m1(R("launch").launch.t95)}. The speedboat still covers the most water: ${m0(R("speedboat").launch.dist)} m in 10 s to the RIB's ${m0(R("rib").launch.dist)}. The yacht has the wind on its side, its fastest heading.`,
  turn: () => `Full rudder at top speed until each boat has turned round. The speedboat needs ${m0(R("speedboat").turn.across)} m of water to do it, the launch ${m0(R("launch").turn.across)}, the RIB ${m0(R("rib").turn.across)}. The yacht, turning away from the wind, needs ${m0(R("yacht").turn.across)}, and loses speed as it turns downwind.`,
  nitro: () => `Lit at top speed until the tank is empty. The launch has the biggest tank, 6.5 s, and ends ${m0(R("launch").nitro.gain)} m ahead of where it would have been, peaking at ${m1(R("launch").nitro.peak)} m/s: faster than a speedboat that isn't using its own.`,
  wind: () => `An engine doesn't care where the wind is; the yacht's speed is all about it. Within 38° of the wind it still crawls, at 14% to 48% of its speed. It's fastest with the wind on its side, ${m1(speedAt(BOATS[3], 90))} m/s, and slower again dead downwind, ${m1(speedAt(BOATS[3], 180))}.`,
};
const KEY = {
  launch: (i) => `95% in ${m1(RUNS[i].launch.t95)} s`,
  turn: (i) => `${m0(RUNS[i].turn.across)} m to turn round`,
  nitro: (i) => `${m0(RUNS[i].nitro.gain)} m gained, ${BOATS[i].t.boostCapacity} s tank`,
  wind: (i) => (BOATS[i].t.usesWind ? `${m1(speedAt(BOATS[i], 0))} to ${m1(speedAt(BOATS[i], 90))} m/s` : `${m1(BOATS[i].t.topSpeed)} m/s at any angle`),
};

const ink = "#1d1b18", ink2 = "#67625a", ink3 = "#9a958b", rule = "#e0dbd0", paper = "#f3f1ea";
const ann = (extra = {}) => ({ class: "ann", "font-size": 11, ...extra });
const label = (extra = {}) => ({ fill: ink, "font-size": 12, "font-weight": 600, style: "font-family: var(--font)", "paint-order": "stroke", stroke: paper, "stroke-width": 4, "stroke-linejoin": "round", ...extra });

export function mountBoats(fig) {
  const svg = fig.querySelector(".bt-plot");
  const say = fig.querySelector(".bt-say");
  const keys = fig.querySelector(".bt-keys");
  let test = "launch", prog = 1, stop = null, visible = false, G = null;

  keys.innerHTML = BOATS.map((B) => `<li><i style="background:${B.c}"></i><b>${B.name}</b><span></span></li>`).join("");
  const keySpans = [...keys.querySelectorAll("span")];
  const setKeys = (f) => keySpans.forEach((sp, i) => { const v = f(i); if (sp.textContent !== v) sp.textContent = v; });

  const heightFor = (w) => {
    if (test === "turn") return Math.round(Math.min(380, Math.max(230, w * 0.46)));
    if (test === "wind") return Math.round(Math.min(330, (w - 40) / 2) + 96);
    return Math.round(Math.min(360, Math.max(250, w * 0.42)));
  };
  const view = fitSvg(svg, heightFor, (w, h) => { svg.textContent = ""; G = { w, h, narrow: w < 560 }; build(); paint(); });

  /* ---------- speed over time: flat out and nitro ---------- */
  function buildLines() {
    const { w, h, narrow } = G, secs = test === "launch" ? LAUNCH_S : NITRO_S;
    const vmax = test === "launch" ? 20 : 30;
    const L = 34, Rt = w - (narrow ? 8 : 96), T = 26, B = h - 30;
    const X = (sec) => L + (sec / secs) * (Rt - L), Y = (v) => B - (v / vmax) * (B - T);
    for (let v = 0; v <= vmax; v += 5) {
      s("line", { x1: L, x2: Rt, y1: Y(v), y2: Y(v), stroke: v ? rule : ink3, "stroke-width": 1 }, svg);
      txt(svg, L - 6, Y(v) + 4, String(v), ann({ "text-anchor": "end" }));
    }
    txt(svg, L - 6, T - 14, "m/s", ann({ "text-anchor": "end" }));
    for (let sec = 0; sec <= secs; sec += 2) txt(svg, X(sec), B + 16, sec + (sec === secs ? " s" : ""), ann({ "text-anchor": sec === secs ? "end" : "middle" }));
    if (test === "nitro") {
      // when each tank runs dry
      BOATS.forEach((Bt) => s("line", { x1: X(Bt.t.boostCapacity), x2: X(Bt.t.boostCapacity), y1: B - 6, y2: B + 5, stroke: Bt.c, "stroke-width": 2 }, svg));
      txt(svg, L + 8, Y(3), "the ticks: each tank running dry", ann());
    }
    const paths = BOATS.map((Bt) => s("path", { fill: "none", stroke: Bt.c, "stroke-width": Bt.id === "yacht" ? 2.5 : 2, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg));
    // direct labels at the line ends, nudged apart
    const ends = BOATS.map((Bt, i) => ({ i, y: Y(RUNS[i][test].v[secs * HZ]) })).sort((a, b) => a.y - b.y);
    for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 15) ends[k].y = ends[k - 1].y + 15;
    const labels = narrow ? null : ends.map(({ i, y }) => txt(svg, Rt + 8, y + 4, BOATS[i].short, label({ "font-size": 12 })));
    const cross = s("g", { visibility: "hidden" }, svg);
    const cl = s("line", { y1: T, y2: B, stroke: ink2, "stroke-width": 1 }, cross);
    const dots = BOATS.map((Bt) => s("circle", { r: 4.5, fill: Bt.c, stroke: paper, "stroke-width": 2 }, cross));
    const ct = txt(cross, 0, T + 10, "", ann({ fill: ink }));
    G.lines = { secs, X, Y, L, Rt, T, B, paths, labels, cross, cl, dots, ct };
    svg.onpointermove = (e) => {
      const rc = svg.getBoundingClientRect(), x = ((e.clientX - rc.left) / rc.width) * w;
      if (x < L || x > Rt) return hover(null);
      hover(((x - L) / (Rt - L)) * secs);
    };
    svg.onpointerleave = () => hover(null);
  }
  function hover(sec) {
    const Ln = G && G.lines;
    if (!Ln) return;
    if (sec === null) { Ln.cross.setAttribute("visibility", "hidden"); setKeys(KEY[test]); return; }
    const i = Math.round(sec * HZ), x = Ln.X(i / HZ);
    Ln.cross.setAttribute("visibility", "visible");
    Ln.cl.setAttribute("x1", x); Ln.cl.setAttribute("x2", x);
    Ln.dots.forEach((d, k) => { d.setAttribute("cx", x); d.setAttribute("cy", Ln.Y(RUNS[k][test].v[i])); });
    Ln.ct.setAttribute("x", x + (x > (Ln.L + Ln.Rt) / 2 ? -6 : 6));
    Ln.ct.setAttribute("text-anchor", x > (Ln.L + Ln.Rt) / 2 ? "end" : "start");
    Ln.ct.textContent = `${num(i / HZ, 1)} s`;
    setKeys((k) => `${num(RUNS[k][test].v[i], 1)} m/s`);
  }
  function paintLines() {
    const { secs, X, Y, paths, labels } = G.lines, n = Math.round(prog * secs * HZ);
    paths.forEach((p, k) => {
      const v = RUNS[k][test].v;
      let d = "";
      for (let i = 0; i <= n; i += 2) d += (i ? "L" : "M") + X(i / HZ).toFixed(1) + " " + Y(v[i]).toFixed(1);
      p.setAttribute("d", d);
    });
    if (labels) labels.forEach((l) => l.setAttribute("opacity", prog >= 1 ? 1 : 0));
  }

  /* ---------- seen from above: the hard turn ---------- */
  function buildTurn() {
    const { w, h, narrow } = G;
    const across = Math.max(...RUNS.map((r) => r.turn.across));
    const up = Math.max(...RUNS.map((r) => Math.max(...r.turn.pts.map((p) => p[1]))));
    const padL = 18, padR = 18, padT = 34, padB = narrow ? 44 : 40;
    const sc = Math.min((w - padL - padR) / (across + 4), (h - padT - padB) / (up + 2));
    const ox = padL + (w - padL - padR - (across + 4) * sc) / 2 + 2 * sc, oy = h - padB;
    const X = (r) => ox + Math.abs(r) * sc, Y = (sv) => oy - sv * sc;
    // a 10 m grid, and the line she starts on
    for (let m = 0; m <= across + 2; m += 10) s("line", { x1: X(m), x2: X(m), y1: Y(up + 1), y2: oy, stroke: rule }, svg);
    for (let m = 10; m <= up + 1; m += 10) s("line", { x1: X(0), x2: X(across + 2), y1: Y(m), y2: Y(m), stroke: rule }, svg);
    s("line", { x1: X(0), x2: X(across + 2), y1: oy, y2: oy, stroke: ink3 }, svg);
    // a scale bar and the wind, which only the yacht feels, across the top
    const wx = X(across + 2), wy = padT - 18;
    s("path", { d: `M${X(0)} ${wy - 4} v4 H${X(10)} v-4`, fill: "none", stroke: ink2, "stroke-width": 1.5 }, svg);
    txt(svg, X(10) + 6, wy + 4, "10 m", ann());
    s("path", { d: `M${wx - 46} ${wy} H${wx - 2} m-7 -4 l7 4 l-7 4`, fill: "none", stroke: ink2, "stroke-width": 1.5 }, svg);
    txt(svg, wx - 52, wy + 4, narrow ? "wind" : "wind, for the yacht", ann({ "text-anchor": "end" }));
    s("path", { d: `M${X(0)} ${oy} l-4 7 h8 z`, fill: ink }, svg);
    txt(svg, X(0) - 6, oy + 22, "start", ann());
    const paths = BOATS.map((Bt) => s("path", { fill: "none", stroke: Bt.c, "stroke-width": Bt.id === "yacht" ? 2.5 : 2, "stroke-linecap": "round" }, svg));
    const boats = BOATS.map((Bt) => s("circle", { r: 5, fill: Bt.c, stroke: paper, "stroke-width": 2 }, svg));
    // labels where each finishes turning round, alternating rows so neighbours don't collide
    const order = BOATS.map((Bt, i) => i).sort((a, b) => RUNS[a].turn.across - RUNS[b].turn.across);
    const labels = order.map((i, k) => {
      const x = X(RUNS[i].turn.across), y = oy + (k % 2 ? 34 : 22) + (narrow ? 4 : 0);
      return txt(svg, x, y, narrow ? BOATS[i].short : `${BOATS[i].short}, ${num(RUNS[i].turn.across, 0)} m`, label({ "text-anchor": i === 0 ? "end" : "middle", "font-size": narrow ? 11 : 12 }));
    });
    G.turn = { X, Y, paths, boats, labels, secs: Math.max(...RUNS.map((r) => r.turn.secs)) };
    svg.onpointermove = null; svg.onpointerleave = null;
  }
  function paintTurn() {
    const { X, Y, paths, boats, labels, secs } = G.turn, n = Math.round(prog * secs * HZ);
    paths.forEach((p, k) => {
      const pts = RUNS[k].turn.pts, m = Math.min(n, pts.length - 1);
      let d = "";
      for (let i = 0; i <= m; i++) d += (i ? "L" : "M") + X(pts[i][0]).toFixed(1) + " " + Y(pts[i][1]).toFixed(1);
      p.setAttribute("d", d);
      boats[k].setAttribute("cx", X(pts[m][0])); boats[k].setAttribute("cy", Y(pts[m][1]));
      boats[k].setAttribute("visibility", prog >= 1 ? "hidden" : "visible");
    });
    labels.forEach((l) => l.setAttribute("opacity", prog >= 1 ? 1 : 0));
  }

  /* ---------- the wind: speed at every angle off it ---------- */
  function buildWind() {
    const { w, h, narrow } = G;
    const Rr = Math.min(330, (w - 40) / 2), cx = w / 2, cy = h - 62, vmax = 20;
    const P = (deg, v) => { const a = (deg * Math.PI) / 180, r = (v / vmax) * Rr; return [cx - r * Math.cos(a), cy - r * Math.sin(a)]; };
    // the no-go zone
    const ng = [[cx, cy], ...Array.from({ length: 20 }, (_, i) => P((i / 19) * NO_GO, vmax))];
    s("path", { d: "M" + ng.map((p) => p.map((n) => n.toFixed(1)).join(" ")).join("L") + "Z", fill: "#e9e4d8" }, svg);
    for (const v of [5, 10, 15, 20]) {
      const [x0, y0] = P(0, v), [x1, y1] = P(180, v);
      s("path", { d: `M${x0} ${y0} A${(v / vmax) * Rr} ${(v / vmax) * Rr} 0 0 1 ${x1} ${y1}`, fill: "none", stroke: rule }, svg);
      txt(svg, cx + (v / vmax) * Rr, cy + 14, v === vmax ? `${v} m/s` : String(v), ann({ "text-anchor": "middle", fill: ink2 }));
    }
    for (const deg of [0, 38, 90, 135, 180]) { const [x, y] = P(deg, vmax); s("line", { x1: cx, y1: cy, x2: x, y2: y, stroke: rule }, svg); }
    s("line", { x1: cx - Rr - 10, x2: cx + Rr + 10, y1: cy, y2: cy, stroke: ink3 }, svg);
    const [nx, ny] = P(NO_GO / 2, narrow ? 7.5 : vmax * 0.8); // on a phone the gap between the outer rings is too thin
    txt(svg, nx, ny, "no-go", ann({ "text-anchor": "middle", fill: ink2 }));
    // the wind arrow, blowing in from the left
    s("path", { d: `M${cx - Rr - 10} ${cy + 22} H${cx - Rr + 40} m-7 -4 l7 4 l-7 4`, fill: "none", stroke: ink2, "stroke-width": 1.5 }, svg);
    txt(svg, cx - Rr + 46, cy + 26, "wind", ann());
    txt(svg, cx - Rr - 10, cy + 44, "into the wind", ann());
    txt(svg, cx + Rr + 10, cy + 44, narrow ? "downwind" : "dead downwind", ann({ "text-anchor": "end" }));
    txt(svg, cx, cy - Rr - 12, "wind on the side", ann({ "text-anchor": "middle" }));
    // engines: the same speed whatever the angle
    BOATS.forEach((Bt) => {
      if (Bt.t.usesWind) return;
      const [x0, y0] = P(0, Bt.t.topSpeed), [x1, y1] = P(180, Bt.t.topSpeed), r = (Bt.t.topSpeed / vmax) * Rr;
      s("path", { d: `M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`, fill: "none", stroke: Bt.c, "stroke-width": 2 }, svg);
    });
    // the yacht's polar
    const pts = Array.from({ length: 181 }, (_, d) => P(d, speedAt(BOATS[3], d)));
    s("path", { d: `M${cx} ${cy}L` + pts.map((p) => p.map((n) => n.toFixed(1)).join(" ")).join("L") + "Z", fill: "#e6ac00", "fill-opacity": 0.16, stroke: "none" }, svg);
    s("path", { d: "M" + pts.map((p) => p.map((n) => n.toFixed(1)).join(" ")).join("L"), fill: "none", stroke: "#e6ac00", "stroke-width": 2.5 }, svg);
    // direct labels: the engines up the 120° spoke, the yacht at its beam reach
    if (!narrow) {
      BOATS.forEach((Bt, i) => {
        if (Bt.t.usesWind) return;
        const [x, y] = P(118 + i * 9, Bt.t.topSpeed);
        txt(svg, x + 4, y - 4, Bt.short, label({ "font-size": 11.5 }));
      });
    }
    const [yx, yy] = P(90, speedAt(BOATS[3], 90));
    txt(svg, yx, yy - 8, "Yacht", label({ "text-anchor": "middle", "font-size": narrow ? 11 : 12 }));
    const cross = s("g", { visibility: "hidden" }, svg);
    const cl = s("line", { x1: cx, y1: cy, stroke: ink2, "stroke-width": 1 }, cross);
    const dots = BOATS.map((Bt) => s("circle", { r: 4.5, fill: Bt.c, stroke: paper, "stroke-width": 2 }, cross));
    const ct = txt(cross, 0, 0, "", ann({ fill: ink }));
    G.wind = { P, cx, cy, cl, dots, ct, cross };
    svg.onpointermove = (e) => {
      const rc = svg.getBoundingClientRect(), x = ((e.clientX - rc.left) / rc.width) * w, y = ((e.clientY - rc.top) / rc.height) * h;
      if (y > cy + 4) return hoverWind(null);
      hoverWind(Math.round((Math.atan2(cy - y, cx - x) * 180) / Math.PI));
    };
    svg.onpointerleave = () => hoverWind(null);
  }
  function hoverWind(deg) {
    const W = G.wind;
    if (deg === null || deg < 0 || deg > 180) { W.cross.setAttribute("visibility", "hidden"); setKeys(KEY.wind); return; }
    W.cross.setAttribute("visibility", "visible");
    const [ex, ey] = W.P(deg, 20);
    W.cl.setAttribute("x2", ex); W.cl.setAttribute("y2", ey);
    BOATS.forEach((Bt, i) => { const [x, y] = W.P(deg, speedAt(Bt, deg)); W.dots[i].setAttribute("cx", x); W.dots[i].setAttribute("cy", y); });
    W.ct.setAttribute("x", ex); W.ct.setAttribute("y", ey - 6);
    W.ct.setAttribute("text-anchor", deg < 60 ? "start" : deg > 120 ? "end" : "middle");
    W.ct.textContent = `${deg}° off the wind`;
    setKeys((i) => `${num(speedAt(BOATS[i], deg), 1)} m/s`);
  }

  function build() {
    G.lines = G.turn = G.wind = null;
    if (test === "turn") buildTurn(); else if (test === "wind") buildWind(); else buildLines();
  }
  function paint() {
    if (!G) return;
    if (G.lines) paintLines(); else if (G.turn) paintTurn();
  }

  /* ---------- replay: flat out and nitro drawn in 4 s, the turn at real time ---------- */
  const PLAY = { launch: 4, nitro: 4.5, turn: Math.max(...RUNS.map((r) => r.turn.secs)) };
  function play() {
    stop && stop(); stop = null;
    if (!PLAY[test] || Study.reduce) { prog = 1; paint(); return; }
    prog = 0; paint();
    if (!visible) { prog = 1; paint(); return; }
    stop = Study.raf((t, dt) => {
      prog = Math.min(1, prog + dt / PLAY[test]);
      paint();
      if (prog >= 1) { stop = null; return false; }
    });
  }

  function show(v) {
    test = v;
    say.textContent = SAY[v]();
    setKeys(KEY[v]);
    view.redraw();
    play();
  }
  tabs(fig.querySelector('[aria-label="Which manoeuvre"]'), "data-test", show);
  test = "launch"; say.textContent = SAY.launch(); setKeys(KEY.launch); view.redraw();
  let played = false;
  return {
    start() { visible = true; if (!played) { played = true; play(); } },
    stop() { visible = false; if (stop) { stop(); stop = null; prog = 1; paint(); } },
  };
}
