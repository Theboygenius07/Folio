/* Fig. 16: the thumbstick and the look zone, on a phone held sideways.

     STICK_RADIUS 58, DEADZONE 0.14, STICK_ZONE 0.45, the stick that
                                  centres under the thumb, every pointer tracked on its own
     ui/touchcontrols.css         the resting stick: 116 px, left 84 px, bottom 26 px
     RUN_AT 0.82, WALK_SPEED 4.6, RUN_SPEED 8.2, ACCEL 12,
                                  TOUCH_LOOK_SENSITIVITY 0.0035

   The screen is drawn at 844 by 390, the phone's own CSS pixels, so the ring is to scale. */
import { Study, s, txt, fitSvg, readout, num } from "./util.js";

const W = 844, H = 390;
const STICK_RADIUS = 58, DEADZONE = 0.14, STICK_ZONE = 0.45;
const RUN_AT = 0.82, WALK_SPEED = 4.6, RUN_SPEED = 8.2, ACCEL = 12, LOOK = 0.0035;
const REST = { x: 84, y: H - 26 - STICK_RADIUS };
const ZONE_X = W * STICK_ZONE;
// the raw push at which the rescaled stick reaches RUN_AT
const JOG_AT = DEADZONE + RUN_AT * (1 - DEADZONE);

/** PlayerController's speed for a stick deflection, after the dead zone. */
const speedFor = (stick) => (stick <= 0 ? 0 : stick < RUN_AT ? WALK_SPEED * (stick / RUN_AT) : WALK_SPEED + (RUN_SPEED - WALK_SPEED) * ((stick - RUN_AT) / (1 - RUN_AT)));
/** TouchControls.dragStick, as numbers: how far, and what's left after the dead zone. */
const deflect = (dist) => { const mag = Math.min(dist, STICK_RADIUS) / STICK_RADIUS; return { mag, scaled: mag <= DEADZONE ? 0 : (mag - DEADZONE) / (1 - DEADZONE) }; };

const ink = "#1d1b18", ink3 = "#9a958b", rule = "#e0dbd0";
const white = "#fdfcf9";

export function mountStick(fig) {
  const phone = fig.querySelector(".sk-phone");
  const plot = fig.querySelector(".sk-plot");
  const rd = readout(fig);
  const T = getComputedStyle(document.body).getPropertyValue("--tint-ink").trim() || "#2a6db0";

  /* ---------- the phone ---------- */
  phone.setAttribute("viewBox", `-16 -16 ${W + 32} ${H + 32}`);
  s("rect", { x: -16, y: -16, width: W + 32, height: H + 32, rx: 58, fill: "#121210" }, phone);
  s("rect", { x: 0, y: 0, width: W, height: H, rx: 40, fill: "#2f3a35" }, phone);
  s("path", { d: `M40 0 H${ZONE_X} V${H} H40 a40 40 0 0 1 -40 -40 V40 a40 40 0 0 1 40 -40 Z`, fill: "#36433d" }, phone);
  s("line", { x1: ZONE_X, x2: ZONE_X, y1: 0, y2: H, stroke: "rgba(253,252,249,0.35)", "stroke-width": 2, "stroke-dasharray": "8 8" }, phone);
  const lab = { fill: white, "font-size": 24, "font-weight": 600, style: "font-family: var(--font)" };
  txt(phone, 32, 46, "Walk: the left 45%", lab);
  txt(phone, W - 32, 46, "Look: the rest", { ...lab, "text-anchor": "end" });
  txt(phone, 32, 76, "press anywhere here", { ...lab, "font-weight": 400, "font-size": 20, opacity: 0.75 });
  txt(phone, W - 32, 76, "drag to turn", { ...lab, "text-anchor": "end", "font-weight": 400, "font-size": 20, opacity: 0.75 });

  // the horizon in the look zone, sliding as she turns
  const clip = s("clipPath", { id: "skLookClip" }, s("defs", {}, phone));
  s("rect", { x: ZONE_X + 2, y: 100, width: W - ZONE_X - 2, height: 200 }, clip);
  const horizon = s("g", { "clip-path": "url(#skLookClip)" }, phone);
  const PXDEG = 5.2, HY = 205;
  const lookDot = s("circle", { r: 26, fill: "rgba(253,252,249,0.25)", stroke: white, "stroke-width": 2, visibility: "hidden" }, phone);

  // the stick, at rest bottom left
  const stick = s("g", { transform: `translate(${REST.x} ${REST.y})`, opacity: 0.55 }, phone);
  s("circle", { r: STICK_RADIUS, fill: "rgba(12,15,22,0.25)", stroke: "rgba(253,252,249,0.55)", "stroke-width": 1.5 }, stick);
  s("circle", { r: STICK_RADIUS * DEADZONE, fill: "none", stroke: "rgba(253,252,249,0.6)", "stroke-width": 1.2, "stroke-dasharray": "3 3" }, stick);
  s("circle", { r: STICK_RADIUS * JOG_AT, fill: "none", stroke: "rgba(253,252,249,0.6)", "stroke-width": 1.2, "stroke-dasharray": "3 3" }, stick);
  const knob = s("circle", { r: 26, fill: "rgba(253,252,249,0.85)" }, stick);

  /* ---------- the state: 1 stick thumb, 1 look thumb ---------- */
  let PL = null;
  let stickId = null, lookId = null, origin = { ...REST }, knobAt = { x: 0, y: 0 }, lookX = 0, kbd = null;
  let yaw = 0, speed = 0, stop = null, visible = false;
  const toScreen = (e) => {
    const m = phone.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };
  const push = () => { const dist = Math.hypot(knobAt.x, knobAt.y); return { dist, ...deflect(dist) }; };

  function paint() {
    const p = push(), active = stickId !== null || kbd !== null;
    const k = p.dist > STICK_RADIUS ? STICK_RADIUS / p.dist : 1;
    stick.setAttribute("transform", `translate(${origin.x.toFixed(1)} ${origin.y.toFixed(1)})`);
    stick.setAttribute("opacity", active ? 0.95 : 0.55);
    knob.setAttribute("cx", (knobAt.x * k).toFixed(1)); knob.setAttribute("cy", (knobAt.y * k).toFixed(1));
    // the horizon: a tick every 10°, the compass points named
    horizon.textContent = "";
    s("line", { x1: ZONE_X, x2: W, y1: HY, y2: HY, stroke: "rgba(253,252,249,0.45)", "stroke-width": 2 }, horizon);
    const mid = (ZONE_X + W) / 2, deg = (yaw * 180) / Math.PI;
    for (let a = Math.floor((deg - 50) / 10) * 10; a <= deg + 50; a += 10) {
      const x = mid + (a - deg) * PXDEG, name = { 0: "N", 90: "E", 180: "S", 270: "W" }[((a % 360) + 360) % 360];
      s("line", { x1: x, x2: x, y1: HY - (name ? 16 : 8), y2: HY, stroke: "rgba(253,252,249,0.6)", "stroke-width": 2 }, horizon);
      if (name) txt(horizon, x, HY - 24, name, { "text-anchor": "middle", fill: white, "font-size": 24, "font-weight": 600, style: "font-family: var(--font)" });
    }
    s("path", { d: `M${mid} ${HY + 8} l-8 14 h16 z`, fill: white }, horizon);
    const turned = Math.round(deg);
    rd("raw", `${Math.round(p.mag * 100)}%`);
    rd("cut", `${Math.round(p.scaled * 100)}%`);
    rd("v", `${num(speed, 1)} m/s`);
    rd("turn", turned === 0 ? "0°" : `${Math.abs(turned)}° ${turned > 0 ? "right" : "left"}`);
    if (PL) { PL.dot.setAttribute("cx", PL.X(p.mag)); PL.dot.setAttribute("cy", PL.Y(speedFor(p.scaled))); }
  }

  const loop = (t, dt) => {
    const target = speedFor(push().scaled);
    speed += (target - speed) * (1 - Math.exp(-ACCEL * Math.min(dt, 0.05)));
    paint();
    if (stickId === null && kbd === null && lookId === null && Math.abs(speed - target) < 0.01) { speed = target; paint(); stop = null; return false; }
  };
  const wake = () => { if (visible && !stop) stop = Study.raf(loop); };
  const settle = () => { if (!visible || Study.reduce) { speed = speedFor(push().scaled); paint(); } };

  phone.addEventListener("pointerdown", (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    const p = toScreen(e);
    if (p.x < ZONE_X && stickId === null) {
      kbd = null;
      stickId = e.pointerId; origin = { x: p.x, y: p.y }; knobAt = { x: 0, y: 0 };
    } else if (lookId === null) {
      lookId = e.pointerId; lookX = p.x;
      lookDot.setAttribute("cx", p.x); lookDot.setAttribute("cy", p.y); lookDot.setAttribute("visibility", "visible");
    } else return;
    phone.setPointerCapture(e.pointerId);
    e.preventDefault();
    wake(); settle();
  });
  phone.addEventListener("pointermove", (e) => {
    if (e.pointerId === stickId) { const p = toScreen(e); knobAt = { x: p.x - origin.x, y: p.y - origin.y }; }
    else if (e.pointerId === lookId) {
      const p = toScreen(e);
      // the game reads CSS pixels, and this screen is drawn in them
      yaw += (p.x - lookX) * LOOK; lookX = p.x;
      lookDot.setAttribute("cx", p.x); lookDot.setAttribute("cy", p.y);
    } else return;
    settle();
  });
  const end = (e) => {
    if (e.pointerId === stickId) { stickId = null; origin = { ...REST }; knobAt = { x: 0, y: 0 }; }
    else if (e.pointerId === lookId) { lookId = null; lookDot.setAttribute("visibility", "hidden"); }
    else return;
    wake(); settle();
  };
  phone.addEventListener("pointerup", end);
  phone.addEventListener("pointercancel", end);

  // the arrow keys push the resting stick a tenth of the ring at a time; Escape lets go
  phone.addEventListener("keydown", (e) => {
    const m = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (e.key === "Escape" || e.key === " ") { if (kbd) { kbd = null; knobAt = { x: 0, y: 0 }; origin = { ...REST }; wake(); settle(); e.preventDefault(); } return; }
    if (!m || stickId !== null) return;
    e.preventDefault();
    kbd = kbd || { x: 0, y: 0 };
    kbd.x += m[0] * STICK_RADIUS * 0.1; kbd.y += m[1] * STICK_RADIUS * 0.1;
    const d = Math.hypot(kbd.x, kbd.y);
    if (d > STICK_RADIUS) { kbd.x *= STICK_RADIUS / d; kbd.y *= STICK_RADIUS / d; }
    if (Math.hypot(kbd.x, kbd.y) < 0.5) kbd = null;
    origin = { ...REST }; knobAt = kbd ? { ...kbd } : { x: 0, y: 0 };
    wake(); settle();
  });
  phone.addEventListener("blur", () => { if (kbd) { kbd = null; knobAt = { x: 0, y: 0 }; wake(); settle(); } });

  /* ---------- the curve ---------- */
  fitSvg(plot, (w) => Math.round(Math.min(230, Math.max(180, w * 0.62))), (w, h) => {
    plot.textContent = "";
    const L = 30, R = w - 6, Tp = 28, B = h - 34;
    const X = (p) => L + p * (R - L), Y = (v) => B - (v / 9) * (B - Tp);
    txt(plot, 0, 12, "Her speed against the push", { class: "ann", fill: ink });
    s("rect", { x: X(0), y: Tp, width: X(DEADZONE) - X(0), height: B - Tp, fill: "#ebe6da" }, plot);
    s("rect", { x: X(JOG_AT), y: Tp, width: X(1) - X(JOG_AT), height: B - Tp, fill: "#e4ecf4" }, plot);
    for (const [v, l] of [[WALK_SPEED, "walk"], [RUN_SPEED, "jog"]]) {
      s("line", { x1: L, x2: R, y1: Y(v), y2: Y(v), stroke: rule, "stroke-dasharray": "2 3" }, plot);
      txt(plot, L - 5, Y(v) + 4, num(v, 1), { class: "ann", "text-anchor": "end", "font-size": 11 });
      txt(plot, X(DEADZONE) + 4, Y(v) - 4, l, { class: "ann", "font-size": 11 });
    }
    s("line", { x1: L, x2: R, y1: B, y2: B, stroke: ink3 }, plot);
    txt(plot, L - 5, B + 4, "0", { class: "ann", "text-anchor": "end", "font-size": 11 });
    txt(plot, X(DEADZONE), B + 15, "14%", { class: "ann", "text-anchor": "middle", "font-size": 11 });
    txt(plot, X(JOG_AT), B + 15, `${Math.round(JOG_AT * 100)}%`, { class: "ann", "text-anchor": "middle", "font-size": 11 });
    txt(plot, X(DEADZONE / 2), B + 29, "dead", { class: "ann", "text-anchor": "middle", "font-size": 11 });
    txt(plot, X((DEADZONE + JOG_AT) / 2), B + 29, "push, % of the ring", { class: "ann", "text-anchor": "middle", "font-size": 11 });
    txt(plot, X((JOG_AT + 1) / 2), B + 29, "jog", { class: "ann", "text-anchor": "middle", "font-size": 11 });
    let d = "";
    for (let i = 0; i <= 200; i++) { const p = i / 200; d += (i ? "L" : "M") + X(p).toFixed(1) + " " + Y(speedFor(deflect(p * STICK_RADIUS).scaled)).toFixed(1); }
    s("path", { d, fill: "none", stroke: T, "stroke-width": 2, "stroke-linejoin": "round" }, plot);
    const dot = s("circle", { r: 5, fill: T, stroke: "#f3f1ea", "stroke-width": 2 }, plot);
    PL = { X, Y, dot };
    paint();
  });

  paint();
  return {
    start() { visible = true; },
    stop() { visible = false; stop && stop(); stop = null; speed = speedFor(push().scaled); paint(); },
  };
}
