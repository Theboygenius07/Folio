/* The figures added in the deeper version of the page: the visitor ticks (Fig. 2),
   the help popup (Fig. 4), the 2 corridors (Fig. 14), the parts (Fig. 16) and the hand
   maths (Fig. 18). Every number is the site's own; see the notes beside each one. */
import { ease, fmt, clamp, tween } from "./util.js?v=2";
import { DEAD, PAGE_DEAD, SMOOTH, joystick } from "./handmath.js";

const NS = "http://www.w3.org/2000/svg";
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const mk = (tag, attrs, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
};
const reduce = () => !!(window.Study && Study.reduce);

/* ---------------- Fig. 2: 42 weeks, 1,000 visitors ----------------
   The site's ticker: ticks 1.72 px wide, 6.88 px apart (style.css), 21.5 px tall at rest. */
export function initTicks(fig) {
  const svg = $("[data-ticks]", fig);
  const TW = 1.72, GAP = 6.88, P = TW + GAP, TH = 21.5;
  let per = 0;
  function draw() {
    // 84 to a row where there's room; on a phone, 42, a year to a row, so it draws at 1 to 1
    const want = (svg.getBoundingClientRect().width || fig.clientWidth) < 600 ? 42 : 84;
    if (want === per) return;
    per = want;
    const ROWGAP = per === 42 ? 6 : 10;
    const W = per * P - GAP;
    const rows = Math.ceil(1000 / per);
    const y0 = 22, y1 = y0 + TH + 46, H = y1 + rows * (TH + ROWGAP) - ROWGAP + 4;
    svg.setAttribute("viewBox", `0 0 ${W.toFixed(2)} ${H.toFixed(1)}`);
    svg.innerHTML = "";
    const line = (n, x0, y, cls) => {
      let d = "";
      for (let i = 0; i < n; i++) { const x = x0 + i * P + TW / 2; d += `M${x.toFixed(2)} ${y}v${TH}`; }
      mk("path", { d, class: cls, "stroke-width": TW }, svg);
    };
    mk("text", { x: 0, y: y0 - 9, class: "tk-l" }, svg).textContent = "the year";
    mk("text", { x: 42 * P - GAP, y: y0 - 9, class: "tk-n", "text-anchor": "end" }, svg).textContent = "42";
    line(42, 0, y0, "tk-year");
    mk("text", { x: 0, y: y1 - 9, class: "tk-l" }, svg).textContent = "the first 2 days";
    mk("text", { x: W, y: y1 - 9, class: "tk-n", "text-anchor": "end" }, svg).textContent = "1,000";
    for (let r = 0; r < rows; r++) line(Math.min(per, 1000 - r * per), 0, y1 + r * (TH + ROWGAP), "tk-vis");
  }
  new ResizeObserver(draw).observe(fig);
  draw();
}

/* ---------------- Fig. 4: the help popup ----------------
   main.js, the about popup: circle(0% → 150%) at the info button, 0.7 s expo.out; backdrop
   rgba(0,0,0,0.30) 0 → 1 over 0.5 s power2.out; inner opacity 0 → 1, y 6 → 0, 0.35 s, delay
   0.28, power2.out. Close: inner → 0, y 4, 0.18 s; backdrop → 0, 0.4 s power2.in; circle → 0%,
   0.5 s expo.in. Popup on a 1440 × 900 screen: x 1076, y 107, 340 × 459.5; button centre 1401, 80. */
export function initAbout(fig) {
  const dim = $(".ab-dim", fig), pop = $(".ab-pop", fig), full = $(".ab-full", fig);
  const ring = $("[data-ab-ring]", fig), btn = $("[data-ab-toggle]", fig), out = $("[data-ab-readout]", fig);
  const speedTabs = $$("[data-ab-speed]", fig);
  const PX = 1076, PY = 107, PW = 340, PH = 459.5, BX = 1401, BY = 80;
  const OX = ((BX - PX) / PW) * 100, OY = ((BY - PY) / PH) * 100;
  const REF = Math.hypot(PW, PH) / Math.SQRT2;            // what a circle()'s % is a share of
  const svg = ring.ownerSVGElement;
  const defs = mk("defs", {}, svg);
  const cp = mk("clipPath", { id: "ab-clip" }, defs);
  mk("rect", { x: PX, y: PY, width: PW, height: PH }, cp);
  ring.setAttribute("clip-path", "url(#ab-clip)");
  const power1Out = (p) => 1 - (1 - p) * (1 - p);
  let open = false, speed = 1, raf = 0;
  const st = { r: 0, dim: 0, inner: 0, y: 6 };
  function paint(t, label) {
    pop.style.clipPath = `circle(${st.r.toFixed(2)}% at ${OX.toFixed(2)}% ${OY.toFixed(2)}%)`;
    dim.style.opacity = st.dim.toFixed(3);
    full.style.opacity = st.inner.toFixed(3);
    full.style.transform = `translateY(${((st.y / PH) * 100).toFixed(3)}%)`;
    ring.setAttribute("r", ((st.r / 100) * REF).toFixed(1));
    ring.style.opacity = st.r > 0.5 && st.r < 149.5 ? 0.85 : 0;
    out.innerHTML = `<li>${label}</li><li>t <b>${t.toFixed(2)} s</b></li><li>circle <b>${st.r.toFixed(0)}%</b></li><li>page dim <b>${(st.dim * 30).toFixed(0)}%</b> black</li><li>text <b>${(st.inner * 100).toFixed(0)}%</b></li>`;
  }
  const seg = (t, delay, dur, from, to, e) => {
    const p = clamp((t - delay) / dur, 0, 1);
    return from + (to - from) * e(p);
  };
  function run(toOpen) {
    cancelAnimationFrame(raf);
    open = toOpen;
    btn.setAttribute("aria-pressed", String(open));
    btn.textContent = open ? "Close the help" : "Open the help";
    const s0 = { ...st };
    const total = open ? 0.7 : 0.5;
    if (reduce()) {
      Object.assign(st, open ? { r: 150, dim: 1, inner: 1, y: 0 } : { r: 0, dim: 0, inner: 0, y: 6 });
      paint(total, open ? "open" : "closed");
      return;
    }
    const t0 = performance.now();
    const step = (now) => {
      const t = ((now - t0) / 1000) / speed;
      if (open) {
        st.r = seg(t, 0, 0.7, s0.r, 150, ease["expo.out"]);
        st.dim = seg(t, 0, 0.5, s0.dim, 1, ease["power2.out"]);
        st.inner = seg(t, 0.28, 0.35, s0.inner, 1, ease["power2.out"]);
        st.y = seg(t, 0.28, 0.35, 6, 0, ease["power2.out"]);
      } else {
        st.inner = seg(t, 0, 0.18, s0.inner, 0, power1Out);
        st.y = seg(t, 0, 0.18, s0.y, 4, power1Out);
        st.dim = seg(t, 0, 0.4, s0.dim, 0, ease["power2.in"]);
        st.r = seg(t, 0, 0.5, s0.r, 0, ease["expo.in"]);
      }
      const done = t >= total;
      paint(Math.min(t, total), done ? (open ? "open" : "closed") : open ? "opening" : "closing");
      if (!done) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  btn.addEventListener("click", () => run(!open));
  speedTabs.forEach((b) => b.addEventListener("click", () => {
    speed = +b.dataset.abSpeed;
    speedTabs.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  }));
  paint(0, "closed");
}

/* ---------------- Fig. 14: the 2 corridors ----------------
   gallery.js now: ROOM_D 110, each wall spaced on its own, shift sin(i·2.618)·0.30, 24 lights.
   The first gallery.js: ROOM_D 62, 1 list down both walls, shift ·0.55, 14 lights.
   Both: 5 heights from sin(i·7.3219 + 1.618), 16:9, even i on the left wall, 3 m in from each end. */
const photoH = (i) => {
  const r = (Math.sin(i * 7.3219 + 1.618) + 1) / 2;
  return r < 0.22 ? 0.68 : r < 0.52 ? 0.95 : r < 0.76 ? 1.25 : r < 0.93 ? 1.60 : 1.95;
};
const CORRIDORS = {
  first: { D: 62, perWall: false, shift: 0.55, lights: 14 },
  shipped: { D: 110, perWall: true, shift: 0.30, lights: 24 },
};
function hang(n, c) {
  const wallCount = Math.ceil(n / 2), S = c.D - 6;
  return Array.from({ length: n }, (_, i) => {
    const t = c.perWall ? Math.floor(i / 2) / (wallCount - 1) : i / (n - 1);
    const h = photoH(i), w = h * 16 / 9;
    return { i, h, w, side: i % 2 === 0 ? -1 : 1, z: c.D / 2 - 3 - t * S + Math.sin(i * 2.618) * c.shift };
  });
}
function overlaps(ps) {
  const out = []; let min = Infinity;
  for (const side of [-1, 1]) {
    const wall = ps.filter((p) => p.side === side).sort((a, b) => b.z - a.z);
    for (let k = 1; k < wall.length; k++) {
      const a = wall[k - 1], b = wall[k];
      const gap = (a.z - b.z) - (a.w + b.w) / 2;
      min = Math.min(min, gap);
      if (gap < 0) out.push({ a, b, side, from: b.z + b.w / 2, to: a.z - a.w / 2 });
    }
  }
  return { list: out, min };
}
export function initWalls(fig) {
  const svg = $("[data-walls]", fig), out = $("[data-walls-readout]", fig);
  const tabs = $$("[data-walls]", fig).filter((b) => b.tagName === "BUTTON");
  const N = 42, MAXD = 110, ROOM_W = 14, DEPTH = 0.5;
  let which = "shipped", pick = -1;
  function draw() {
    const w = svg.getBoundingClientRect().width || 1000;
    const VW = 1120, px = VW / w;                      // drawing units per screen pixel
    const left = 4 * px, k = (VW - 8 * px) / MAXD;
    // across the room the scale may stretch (at least 84 screen pixels for its 14 m), so on
    // a phone the 2 walls stay apart; along it, the only axis the overlaps live on, it's true
    const ky = Math.max(k, (84 * px) / ROOM_W), dep = Math.max(DEPTH * ky, 5 * px);
    const roomH = ROOM_W * ky, top = 22 * px, H = top + roomH + 44 * px;
    svg.setAttribute("viewBox", `0 0 ${VW} ${H.toFixed(1)}`);
    svg.innerHTML = "";
    const c = CORRIDORS[which];
    const X = (z) => left + (c.D / 2 - z) * k;          // distance from the entrance
    const fs = 11.5 * px;
    if (which === "first") mk("rect", { class: "wl-ghost", x: left, y: top, width: MAXD * k, height: roomH }, svg);
    mk("rect", { class: "wl-room", x: left, y: top, width: c.D * k, height: roomH }, svg);
    mk("line", { class: "wl-mid", x1: left, x2: left + c.D * k, y1: top + roomH / 2, y2: top + roomH / 2 }, svg);
    for (let i = 0; i < c.lights; i++) {
      const lz = c.D / 2 - 1.5 - (i / (c.lights - 1)) * (c.D - 3);
      mk("circle", { class: "wl-light", cx: X(lz), cy: top + roomH / 2, r: 2.6 * px }, svg);
    }
    const ps = hang(N, c), ov = overlaps(ps);
    const bad = new Set(ov.list.flatMap((o) => [o.a.i, o.b.i]));
    ps.forEach((p) => {
      const y = p.side < 0 ? top : top + roomH - dep;
      const r = mk("rect", { class: "wl-ph" + (bad.has(p.i) ? " is-bad" : "") + (p.i === pick ? " is-on" : ""), x: X(p.z + p.w / 2), y, width: p.w * k, height: dep, "data-i": p.i }, svg);
      r.addEventListener("pointerenter", () => say(p));
      r.addEventListener("click", () => { pick = p.i; say(p); draw(); });
    });
    ov.list.forEach((o) => {
      const y = o.side < 0 ? top + dep + 1.5 * px : top + roomH - dep - 4.5 * px;
      mk("rect", { class: "wl-ov", x: X(o.to), y, width: Math.max(1.5 * px, (o.to - o.from) * k), height: 3 * px }, svg);
    });
    for (let m = 0; m <= MAXD; m += 10) {
      const x = left + m * k, y = top + roomH + 10 * px;
      mk("line", { class: "wl-tick", x1: x, x2: x, y1: y, y2: y + 5 * px }, svg);
      if (w < 600 ? m === 0 || m === 50 || m === MAXD : m % 20 === 0 || m === MAXD) mk("text", { class: "wl-t", x, y: y + 19 * px, "text-anchor": m === 0 ? "start" : m === MAXD ? "end" : "middle", "font-size": fs }, svg).textContent = m === 0 ? "0 m, the entrance" : `${m} m`;
    }
    mk("text", { class: "wl-t", x: left, y: top - 8 * px, "font-size": fs }, svg).textContent = "left wall";
    mk("text", { class: "wl-t", x: left + c.D * k, y: top - 8 * px, "font-size": fs, "text-anchor": "end" }, svg).textContent = `${c.D} m`;
    const spacing = (c.D - 3) / (c.lights - 1);
    out.innerHTML = `<li>overlaps <b>${ov.list.length}</b></li><li>closest 2 on a wall <b>${ov.min < 0 ? "−" : ""}${Math.abs(ov.min).toFixed(2)} m</b>${ov.min < 0 ? " (overlapping)" : ""}</li><li>${c.lights} lights, every <b>${spacing.toFixed(2)} m</b></li><li data-wl-pick>${pick >= 0 ? "" : "hover a photo"}</li>`;
    if (pick >= 0) say(ps[pick]);
  }
  function say(p) {
    const li = $("[data-wl-pick]", fig);
    if (li) li.innerHTML = `photo ${p.i + 1} of 42: <b>${p.h.toFixed(2)} × ${p.w.toFixed(2)} m</b>, ${p.side < 0 ? "left" : "right"} wall`;
  }
  tabs.forEach((b) => b.addEventListener("click", () => {
    which = b.dataset.walls;
    tabs.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    draw();
  }));
  new ResizeObserver(() => draw()).observe(svg);
  draw();
}

/* ---------------- Fig. 16: the parts and the paths through them ---------------- */
const FLOWS = {
  build: [
    ["data", "upload", "The <b>upload script</b> reads the data file and finds a week with no photo address."],
    ["disk", "upload", "It picks up that week&rsquo;s photo from disk."],
    ["upload", "cloud", "It uploads it to <b>Cloudinary</b> under the week&rsquo;s own id, with overwriting turned off."],
    ["cloud", "data", "The address Cloudinary sends back is written into the data file."],
    ["data", "host", "The data file deploys with the site. There&rsquo;s no database and no server."],
  ],
  boot: [
    ["host", "main", "<b>Vercel</b> sends the page, the styles, the main script and the data file, each checked with the server on every visit."],
    ["cdn", "main", "three.js and GSAP arrive from the <b>CDN</b>, and MediaPipe&rsquo;s library starts loading in the background."],
    ["main", "views", "The main script sets your saved theme and builds 1 view, the film strip."],
    ["cloud", "views", "The strip asks <b>Cloudinary</b> for each photo at the width it&rsquo;s drawn: small for a neighbour, full size in the middle."],
  ],
  photo: [
    ["views", "card", "On the canvas or the globe, a click hands the photo&rsquo;s rectangle on screen to the <b>focus card</b>."],
    ["cloud", "card", "The card asks Cloudinary for a 1600 pixel copy while it grows to 90% of the width."],
    ["card", "views", "Escape or a click outside sends it back to the same rectangle, and the view carries on."],
  ],
  hand: [
    ["main", "hand", "The hand button starts the <b>tracker</b>, and the browser asks for the camera."],
    ["cdn", "hand", "The hand model loads, on top of the library that loaded when the site opened."],
    ["hand", "views", "Every camera frame, the tracker sends the view 1 event: pointer, pinch, joystick and depth."],
    ["hand", "card", "A pinch held for a second opens a photo, and the card tilts with your hand."],
  ],
};
export function initArch(fig) {
  const arch = $("[data-arch]", fig), svg = $("[data-arch-wires]", fig), steps = $("[data-arch-steps]", fig);
  const tabs = $$("[data-flow]", fig);
  const node = (n) => $(`[data-n="${n}"]`, arch);
  let flow = (tabs.find((b) => b.getAttribute("aria-pressed") === "true") || tabs[0]).dataset.flow;
  function draw() {
    const box = arch.getBoundingClientRect();
    if (!box.width) return;
    const colEls = $$(".arch-col", arch);
    const stacked = new Set(colEls.map((c) => Math.round(c.getBoundingClientRect().left))).size === 1;
    svg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
    svg.innerHTML = "";
    const defs = mk("defs", {}, svg);
    const m = mk("marker", { id: "aw-arrow", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }, defs);
    mk("path", { d: "M0 1 L9 5 L0 9 z", class: "aw-dot" }, m);
    const list = FLOWS[flow];
    $$(".arch-n", arch).forEach((n) => n.classList.remove("is-on"));
    arch.classList.add("is-flow");
    const R = (el) => { const r = el.getBoundingClientRect(); return { l: r.left - box.left, t: r.top - box.top, w: r.width, h: r.height, r: r.right - box.left, b: r.bottom - box.top }; };
    const colOf = (el) => colEls.indexOf(el.closest(".arch-col"));
    // the gaps between the middle column's boxes, for wires that cross the whole figure
    const mid = $$(".arch-n", colEls[1]).map(R);
    const gaps = mid.slice(1).map((r, i) => ({ y: (mid[i].b + r.t) / 2, used: false }));
    const midL = mid[0].l, midR = mid[0].r;
    // 1: work out each wire's ends and which side of each box they use
    const wires = list.map(([a, b]) => {
      const A = node(a), B = node(b), ra = R(A), rb = R(B);
      A.classList.add("is-on"); B.classList.add("is-on");
      const same = stacked || colOf(A) === colOf(B);
      let sa, sb;
      if (same) { const down = rb.t > ra.t; sa = sb = down ? "l" : "r"; }   // down on the left, up on the right
      else if (colOf(B) > colOf(A)) { sa = "r"; sb = "l"; } else { sa = "l"; sb = "r"; }
      return { a, b, ra, rb, same, sa, sb, skip: !same && Math.abs(colOf(A) - colOf(B)) === 2 };
    });
    // in 1 column every wire loops round the side; shorter loops sit inside longer ones
    if (stacked) ["l", "r"].forEach((side) => wires.filter((w) => w.sa === side)
      .sort((p, q) => Math.abs(p.rb.t - p.ra.t) - Math.abs(q.rb.t - q.ra.t))
      .forEach((w, i) => { w.reach = 11 + i * 9; }));
    // 2: where several wires meet the same side of a box, spread them out
    const ports = new Map();
    wires.forEach((w, i) => [[w.a, w.sa, "ya", w.ra], [w.b, w.sb, "yb", w.rb]].forEach(([n, side, k, r]) => {
      const key = n + side; if (!ports.has(key)) ports.set(key, []); ports.get(key).push({ i, k, r });
    }));
    ports.forEach((ps) => ps.forEach((p, j) => { wires[p.i][p.k] = p.r.t + p.r.h / 2 + (j - (ps.length - 1) / 2) * 12; }));
    // 3: draw, keeping each number clear of the ones already placed
    const badges = [];
    wires.forEach((w, idx) => {
      const { ra, rb, ya: y1, yb: y2 } = w;
      const x1 = w.sa === "r" ? ra.r : ra.l, x2 = w.sb === "r" ? rb.r + 3 : rb.l - 3;
      let segs;                                             // cubic pieces: [p0, c1, c2, p1]
      if (w.same) {
        const reach = w.reach || 26 + Math.min(40, Math.abs(y2 - y1) * 0.12);
        const bow = (w.sa === "l" ? -1 : 1) * reach;
        segs = [[[x1, y1], [x1 + bow, y1], [x2 + bow, y2], [x2, y2]]];
      } else if (w.skip) {
        const want = (y1 + y2) / 2;
        const g = gaps.filter((q) => !q.used).sort((p, q) => Math.abs(p.y - want) - Math.abs(q.y - want))[0] || { y: want };
        g.used = true;
        const right = x2 > x1, inL = right ? midL : midR, inR = right ? midR : midL;
        const c1 = (inL - x1) * 0.55, c2 = (x2 - inR) * 0.55;
        segs = [[[x1, y1], [x1 + c1, y1], [inL - c1, g.y], [inL, g.y]], [[inL, g.y], [inL, g.y], [inR, g.y], [inR, g.y]], [[inR, g.y], [inR + c2, g.y], [x2 - c2, y2], [x2, y2]]];
      } else {
        const c = (x2 - x1) * 0.5;
        segs = [[[x1, y1], [x1 + c, y1], [x2 - c, y2], [x2, y2]]];
      }
      const d = segs.map(([p0, c1, c2, p1], i) => `${i ? "" : `M${p0[0].toFixed(1)} ${p0[1].toFixed(1)}`}C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}`).join("");
      mk("path", { d, class: "aw-path", "marker-end": "url(#aw-arrow)" }, svg);
      const at = (t) => {                                   // a point t of the way along the pieces
        const u = Math.min(segs.length - 1e-6, t * segs.length), s = segs[Math.floor(u)], v = u - Math.floor(u), q = 1 - v;
        return [0, 1].map((k) => q ** 3 * s[0][k] + 3 * q * q * v * s[1][k] + 3 * q * v * v * s[2][k] + v ** 3 * s[3][k]);
      };
      const tries = [0.5, 0.38, 0.62, 0.28, 0.72, 0.2, 0.8].map(at);
      const [mx, my] = tries.find(([x, y]) => badges.every(([bx, by]) => Math.hypot(x - bx, y - by) >= 23)) || tries[0];
      badges.push([mx, my]);
      mk("circle", { cx: mx, cy: my, r: 10, class: "aw-nb" }, svg);
      mk("text", { x: mx, y: my + 3.8, "text-anchor": "middle", class: "aw-n" }, svg).textContent = idx + 1;
    });
    steps.innerHTML = list.map(([, , t]) => `<li>${t}</li>`).join("");
  }
  tabs.forEach((b) => b.addEventListener("click", () => {
    flow = b.dataset.flow;
    tabs.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    draw();
  }));
  new ResizeObserver(() => draw()).observe(arch);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  draw();
}

/* ---------------- Fig. 18: joystick and smoothing ----------------
   tracking.js: joystick dead zone 0.07; pointer EMA 0.35, joystick EMA 0.45, span (depth)
   EMA 0.2; horizontal.js and vertical.js: ignore |joy| < 0.04, move joy × 0.20 photos a frame. */
const RATES = [[SMOOTH, "pointer", "em-1", "em-d1"], [0.45, "joystick", "em-2", "em-d2"], [0.2, "depth", "em-3", "em-d3"]];
const to90 = (a) => Math.ceil(Math.log(0.1) / Math.log(1 - a));
export function initJoy(fig) {
  const jsvg = $("[data-joy]", fig), esvg = $("[data-ema]", fig), out = $("[data-joy-readout]", fig);
  const slider = $("[data-joy-x]", fig), sOut = $("[data-joy-out]", fig);
  const deadTabs = $$("[data-dead]", fig), play = $("[data-ema-play]", fig);
  let dead = DEAD, frame = -1;
  const X0 = 34, X1 = 308, Y0 = 18, Y1 = 170;
  /* the joystick */
  const jx = (v) => X0 + v * (X1 - X0), jy = (v) => (Y0 + Y1) / 2 - v * (Y1 - Y0) / 2;
  const jg = mk("g", {}, jsvg);
  function drawJoy() {
    jg.innerHTML = "";
    mk("rect", { class: "jy-dead", x: jx(0.5 - dead), y: Y0, width: jx(0.5 + dead) - jx(0.5 - dead), height: Y1 - Y0 }, jg);
    [Y0, (Y0 + Y1) / 2, Y1].forEach((y) => mk("line", { class: "jy-grid", x1: X0, x2: X1, y1: y, y2: y }, jg));
    mk("line", { class: "jy-axis", x1: X0, x2: X0, y1: Y0, y2: Y1 }, jg);
    mk("line", { class: "jy-axis", x1: X0, x2: X1, y1: Y1, y2: Y1 }, jg);
    let d = "";
    for (let i = 0; i <= 200; i++) { const v = i / 200; d += (i ? "L" : "M") + jx(v).toFixed(1) + " " + jy(joystick(v, dead)).toFixed(1); }
    mk("path", { class: "jy-curve", d }, jg);
    [["1", Y0], ["0", (Y0 + Y1) / 2], ["−1", Y1]].forEach(([t, y]) => mk("text", { class: "jy-t", x: X0 - 6, y: y + 4, "text-anchor": "end" }, jg).textContent = t);
    [["0", 0], ["0.5", 0.5], ["1", 1]].forEach(([t, v]) => mk("text", { class: "jy-t", x: jx(v), y: Y1 + 16, "text-anchor": "middle" }, jg).textContent = t);
    mk("text", { class: "jy-t jy-t--b", x: jx(0.5), y: Y0 - 6, "text-anchor": "middle" }, jg).textContent = `dead zone ±${dead}`;
    const v = +slider.value, j = joystick(v, dead);
    mk("line", { class: "jy-guide", x1: jx(v), x2: jx(v), y1: Y1, y2: jy(j) }, jg);
    mk("line", { class: "jy-guide", x1: X0, x2: jx(v), y1: jy(j), y2: jy(j) }, jg);
    mk("circle", { class: "jy-dot", cx: jx(v), cy: jy(j), r: 5 }, jg);
    sOut.textContent = v.toFixed(2);
    return j;
  }
  /* the smoothing */
  const F = 16;
  const ex = (n) => X0 + (n / F) * (X1 - X0), ey = (v) => Y1 - v * (Y1 - Y0);
  const eg = mk("g", {}, esvg), head = mk("g", {}, esvg);
  (function drawEma() {
    [0, 0.5, 0.9, 1].forEach((v) => mk("line", { class: v === 0.9 ? "jy-guide" : "jy-grid", x1: X0, x2: X1, y1: ey(v), y2: ey(v) }, eg));
    mk("line", { class: "jy-axis", x1: X0, x2: X0, y1: Y0, y2: Y1 }, eg);
    mk("line", { class: "jy-axis", x1: X0, x2: X1, y1: Y1, y2: Y1 }, eg);
    [["0", 0], ["90%", 0.9], ["1", 1]].forEach(([t, v]) => mk("text", { class: v === 0.9 ? "jy-t jy-t--b" : "jy-t", x: X0 - 6, y: ey(v) + (v === 1 ? 2 : 4), "text-anchor": "end" }, eg).textContent = t);
    for (let n = 0; n <= F; n += 4) mk("text", { class: "jy-t", x: ex(n), y: Y1 + 16, "text-anchor": "middle" }, eg).textContent = n === 0 ? "0" : `${n}`;
    mk("text", { class: "jy-t", x: X1, y: Y1 + 30, "text-anchor": "end" }, eg).textContent = "frames";
    RATES.forEach(([a, name, cls, dcls]) => {
      let d = `M${ex(0)} ${ey(0)}`;
      for (let n = 1; n <= F; n++) d += `L${ex(n).toFixed(1)} ${ey(1 - (1 - a) ** n).toFixed(1)}`;
      mk("path", { class: cls, d }, eg);
      const n9 = to90(a);
      mk("circle", { class: dcls, cx: ex(n9), cy: ey(1 - (1 - a) ** n9), r: 4 }, eg);
      const up = name === "joystick";                       // below it runs the pointer's curve
      mk("text", { class: "jy-t", x: ex(n9) - (up ? 7 : 0), y: ey(1 - (1 - a) ** n9) + (up ? -6 : 17), "text-anchor": up ? "end" : "middle" }, eg).textContent = n9;
    });
  })();
  function paintHead() {
    head.innerHTML = "";
    if (frame < 0) return;
    mk("line", { class: "em-head", x1: ex(frame), x2: ex(frame), y1: Y0, y2: Y1 }, head);
    RATES.forEach(([a, , , dcls]) => mk("circle", { class: dcls, cx: ex(frame), cy: ey(frame ? 1 - (1 - a) ** frame : 0), r: 5.5 }, head));
  }
  function readout() {
    const j = drawJoy();
    const strip = Math.abs(j) < 0.04 ? "the strip ignores it" : `the strip moves <b>${fmt(j * 0.2, 3)}</b> photos a frame`;
    const f = frame < 0 ? null : frame;
    const em = f === null
      ? RATES.map(([a, name]) => `${name} 90% in <b>${to90(a)}</b> frames`).join("</li><li>")
      : `frame <b>${f}</b>: ` + RATES.map(([a, name]) => `${name} <b>${Math.round((f ? 1 - (1 - a) ** f : 0) * 100)}%</b>`).join(", ");
    out.innerHTML = `<li>joystick <b>${fmt(j, 2)}</b></li><li>${strip}</li><li>${em}</li>`;
  }
  slider.addEventListener("input", readout);
  deadTabs.forEach((b) => b.addEventListener("click", () => {
    dead = +b.dataset.dead;
    deadTabs.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    readout();
  }));
  let stop = null;
  play.addEventListener("click", () => {
    if (stop) stop();
    if (reduce()) { frame = F; paintHead(); readout(); return; }
    const p = { f: 0 };
    stop = tween(p, { f: F }, {
      duration: F * 0.12, ease: "linear",
      onUpdate: () => { const n = Math.floor(p.f); if (n !== frame) { frame = n; paintHead(); readout(); } },
      onDone: () => { frame = F; paintHead(); readout(); stop = null; },
    });
  });
  readout();
}

export { PAGE_DEAD };
