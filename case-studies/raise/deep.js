/* Cohort / Raise case study: the figures that go deeper.

   Fig. 3 the letter as word shapes, Fig. 5 the 4 lights, Fig. 6 the app fan
   on a laptop and on phones, Fig. 7 the question list, Fig. 9 one frame of
   the graph, Fig. 10 how the graph grows, Fig. 12 the page's tweens.
   Every number comes from the investor page itself.
*/

const S = window.Study || {
  reduce: matchMedia("(prefers-reduced-motion: reduce)").matches,
  hover: matchMedia("(hover: hover)").matches,
  onVisible: (el, a) => { a && a(); return () => {}; },
};
const REDUCE = S.reduce;
const NS = "http://www.w3.org/2000/svg";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const now = () => performance.now() / 1000;
const num = (n) => Math.round(n).toLocaleString("en-GB");
const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
};
const h = (tag, cls, parent, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
};
const once = (fig, fn) => {
  let done = false;
  S.onVisible(fig, () => { if (!done) { done = true; fn(); } });
};

/* GSAP 3 eases: PowerN has exponent N + 1, Back overshoots. */
const E = {
  linear: (p) => p,
  p2in: (p) => p ** 3,
  p2out: (p) => 1 - (1 - p) ** 3,
  p3out: (p) => 1 - (1 - p) ** 4,
  p2io: (p) => (p < 0.5 ? (2 * p) ** 3 / 2 : 1 - (2 * (1 - p)) ** 3 / 2),
  p3io: (p) => (p < 0.5 ? (2 * p) ** 4 / 2 : 1 - (2 * (1 - p)) ** 4 / 2),
  backOut: (s = 1.70158) => (p) => { const q = 1 - p; return 1 - (q ? q * q * ((s + 1) * q - s) : 0); },
};
/* CSS cubic-bezier(x1, y1, x2, y2) as a function of time. */
function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t) => ((ax * t + bx) * t + cx) * t;
  const sy = (t) => ((ay * t + by) * t + cy) * t;
  const dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const e = sx(t) - x;
      if (Math.abs(e) < 1e-6) return sy(t);
      const d = dx(t);
      if (Math.abs(d) < 1e-6) break;
      t -= e / d;
    }
    let lo = 0, hi = 1;
    t = x;
    while (hi - lo > 1e-6) { if (sx(t) < x) lo = t; else hi = t; t = (lo + hi) / 2; }
    return sy(t);
  };
}
const SLIDE = bezier(0.16, 1, 0.3, 1);

/* A tween on its own frame loop. Returns { kill }. */
function tween({ dur, delay = 0, update, done }) {
  const t0 = now() + delay;
  let dead = false;
  const f = () => {
    if (dead) return;
    const p = dur > 0 ? clamp((now() - t0) / dur, 0, 1) : 1;
    if (now() >= t0) update(p);
    if (p >= 1) { dead = true; done && done(); return; }
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
  return { kill() { dead = true; } };
}
/* a seeded random, so the drawn word shapes stay the same on every visit */
const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

/* ==================================================================
   Fig. 3: the letter as word shapes
   ================================================================== */
const TOKENS = [[50,100,70,20,70,70,20,100,30,40,50,70,30,31,41,60,30,90,60,50,20,30,40,40,30,30,51,61,70,30,80,40,50,50],[20,60,20,31,81,60,50,90,32,32,12,92,52,32,32,72,112,22,52,72,112,32,52,52,22,22,22,42,62,32,42,82,32,42,40,50,50,40,80,20,120,80,30,100],[20,20,50,61,10,90,20,90,90,70,80,121,72,52,22,92,72,52,62,42,42,92,132,62,42,52,62,32,52,62,62,62,62,70,40,60,10,61,71],[50,40,50,20,10,70,30,10,70,31,71,91,50,70,50,30,50,61,12,62,52,52,72,72,62,62,32,62,72,22,52,22,22,72,22,12,42,22,42,32,72,22,92,32,42,42],[40,40,70,20,90,101,40,30,40,50,100,22,72,82,92,72,32,92,32,12,42,52,72,80,30,130,40,30,20,30,20,30,60],[30,20,40,70,111,62,62,122,62,52,102,102,30,34,30,40,60,20,30,20],[30,61,32,32,32,32,32,32,20,40,80,30,10,120,70,60,30,60,30,80,30,30,40,40,100,30,20,50,40,30,81,42,22,32,82,42,42,112,32,82,112,62,22,22,62,22,52,32,62,52,23,43,23,33,83,43,43,43,53,30,41,42,82,32,32,72,62,32,42,22,62,72,32,52,32,72,42,62,33,33,23,83,33,53,43],[40,70,40,20,20,70,20,50,30,80,60,11,81,82,72,42,82,20,20,60,30,30,20,60,10,40,60,20,30,40]];
function wordsFig() {
  const fig = document.getElementById("wordsfig");
  if (!fig) return;
  const page = fig.querySelector(".rz-words-page");
  const tabs = [...fig.querySelectorAll(".tabs button")];
  const out = fig.querySelector('[data-k="w"]');
  const rows = [...fig.querySelectorAll(".rz-words-scale p")];
  const NAMES = ["a word of the letter", "a chip", "opened by a chip", "a summary that steps aside", "a word of the letter, crossed out"];
  TOKENS.forEach((para) => {
    const p = h("p", null, page);
    para.forEach((v) => {
      const t = v % 10, len = (v - t) / 10;
      const i = h("i", "t" + t, p);
      i.style.setProperty("--l", len);
      i.title = `${len} letter${len === 1 ? "" : "s"}, ${NAMES[t]}`;
    });
  });
  const COUNT = { closed: 191, open: 315 };
  let state = "closed", shown = 191, tw = null;
  const set = (s) => {
    if (s === state) return;
    const from = shown, to = COUNT[s];
    state = s;
    fig.dataset.state = s;
    tabs.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.state === s)));
    rows.forEach((r, i) => r.classList.toggle("is-on", i === (s === "closed" ? 0 : 1)));
    tw && tw.kill();
    if (REDUCE) { shown = to; out.textContent = num(to); return; }
    tw = tween({ dur: 0.5, update: (p) => { shown = lerp(from, to, E.p2out(p)); out.textContent = num(shown); } });
  };
  fig.dataset.state = "closed";
  rows[0].classList.add("is-on");
  tabs.forEach((b) => b.addEventListener("click", () => set(b.dataset.state)));
}

/* ==================================================================
   Fig. 5: the top of the letter in its 4 lights
   ================================================================== */
function lightsFig() {
  const fig = document.getElementById("lightsfig");
  if (!fig) return;
  const LIGHTS = {
    morning: { h: "5 to 10", p: "#E0C0A0", i: "#2A1508", a: "#C2410C", say: "in the morning: warm sand paper, dark brown type and a burnt orange accent" },
    day: { h: "10 to 5", p: "#EDE8DC", i: "#1A1A14", a: "#2D5BE3", say: "by day: off-white paper, near-black type and a blue accent" },
    evening: { h: "5 to 9", p: "#1C0A02", i: "#F0C87A", a: "#D2560A", say: "in the evening: dark brown paper, amber type and an orange accent" },
    night: { h: "9 to 5", p: "#090909", i: "#F0EDE8", a: "#1C34F5", say: "at night: near-black paper, off-white type and a deep blue accent" },
  };
  const img = fig.querySelector("img");
  const tabs = [...fig.querySelectorAll(".tabs button")];
  const read = {};
  fig.querySelectorAll("[data-k]").forEach((b) => { read[b.dataset.k] = b; });
  const set = (l) => {
    const L = LIGHTS[l];
    img.src = `media/raise/light-${l}.webp`;
    img.alt = `The top of the investor letter ${L.say}. The greeting, the first paragraph with its 2 chips, and the corner clock under the lamp.`;
    tabs.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.l === l)));
    read.h.textContent = L.h; read.p.textContent = L.p; read.i.textContent = L.i; read.a.textContent = L.a;
  };
  const hr = new Date().getHours();
  set(hr >= 5 && hr < 10 ? "morning" : hr >= 10 && hr < 17 ? "day" : hr >= 17 && hr < 21 ? "evening" : "night");
  once(fig, () => Object.keys(LIGHTS).forEach((l) => { const i = new Image(); i.src = `media/raise/light-${l}.webp`; }));
  tabs.forEach((b) => b.addEventListener("click", () => set(b.dataset.l)));
}

/* ==================================================================
   Fig. 6: the app fan on a laptop, and its 3 versions on a phone
   ================================================================== */
function fanFig() {
  const fig = document.getElementById("fanfig");
  if (!fig) return;
  const ICONS = ["app-canvas.webp", "app-mail.webp", "app-calendar.webp", "app-messages.webp", "app-notion.webp", "app-discord.svg"];
  const SZ = 52, R = 120, BASE = [-75, -45, -15, 15, 45, 75], STAG = 0.055, POP = E.backOut(1.8);
  const PW = 390, PH = 400, PAD = 120, CY = 214; // a 390 pixel phone, with room either side for what falls off it
  const DW = 1000, DH = 320, DX = 500, DY = 224; // the laptop: the chip sits on the 4th of 5 lines
  const range = fig.querySelector("#fan-x"), outEl = fig.querySelector("output");

  /* the letter's lines as word shapes, with a gap where the chip sits */
  function lines(world, w, x0, y0, rows, chipRow, chipX, chipW) {
    const rnd = seeded(7);
    const g = h("div", "rz-fan-lines", world);
    for (let r = 0; r < rows; r++) {
      const y = y0 + r * 38;
      let x = x0;
      while (x < x0 + w - 30) {
        const len = 18 + Math.floor(rnd() * 70);
        if (x + len > x0 + w) break;
        if (r === chipRow && x + len > chipX - chipW / 2 - 10 && x < chipX + chipW / 2 + 10) { x = chipX + chipW / 2 + 12; continue; }
        const b = h("i", null, g);
        b.style.cssText = `left:${x}px;top:${y - 5}px;width:${len}px`;
        x += len + 9;
      }
    }
    return g;
  }
  function panel(host, W, H) {
    const world = h("div", "rz-fan-world", host);
    world.style.width = W + "px"; world.style.height = H + "px";
    const fit = () => { const k = host.clientWidth / W; world.style.transform = `scale(${k})`; host.style.height = H * k + "px"; };
    new ResizeObserver(fit).observe(host);
    fit();
    return world;
  }
  const chip = (world) => { const c = h("span", "rz-chip rz-chip--static rz-fan-chip", world, "six apps"); c.setAttribute("aria-hidden", "true"); return c; };
  const icons = (world) => ICONS.map((s) => { const i = h("img", "rz-fan-ic", world); i.src = "raise/" + s; i.alt = ""; i.decoding = "async"; return i; });

  /* the laptop */
  const desk = fig.querySelector(".rz-fan-desk");
  const dw = panel(desk, DW, DH);
  const screen = h("div", "rz-fan-screen rz-fan-screen--desk", dw);
  screen.style.cssText = `left:0;top:0;width:${DW}px;height:${DH}px`;
  const CHW = 104;
  lines(dw, 760, 120, 110, 5, 3, DX, CHW);
  const dchip = chip(dw);
  dchip.style.cssText = `left:${DX - CHW / 2}px;top:${DY - 17}px;width:${CHW}px`;
  const dic = icons(dw);
  const dLbl = h("p", "rz-fan-tag", desk);
  dLbl.setAttribute("aria-hidden", "true");
  dLbl.innerHTML = 'On a laptop<span class="hover-only">: point along the chip to turn the fan</span>';
  let rot = 0, rotT = 0, rotRaf = 0;

  /* the 3 phones */
  const phones = [...fig.querySelectorAll(".rz-fan-phones > div")].map((host) => {
    const v = host.dataset.v;
    const wrap = h("div", "rz-fan-cell", host);
    const world = panel(wrap, PW + PAD * 2, PH);
    const scr = h("div", "rz-fan-screen", world);
    scr.style.cssText = `left:${PAD}px;top:0;width:${PW}px;height:${PH}px`;
    const ln = h("div", "rz-fan-lineswrap", world);
    const c = chip(world);
    const ics = icons(world);
    const st = h("p", "rz-fan-state", host);
    st.setAttribute("aria-live", "polite");
    host.appendChild(host.querySelector("p")); // the version's name goes under its status
    return { v, world, ln, chip: c, ics, st };
  });

  /* positions, from the real fan: angle 0 is straight up, each icon tilted by 13% of its angle */
  const at = (cx, cy, a) => { const r = (a * Math.PI) / 180; return { x: cx + Math.sin(r) * R - SZ / 2, y: cy - Math.cos(r) * R - SZ / 2, r: a * 0.13 }; };
  function phoneLayout(v, cx) {
    const off = v === "turned" ? (cx < PW / 2 ? 90 : -90) : 0;
    return BASE.map((b) => {
      const p = at(cx, CY, b + off);
      if (v === "held") { p.x = clamp(p.x, 6, PW - 6 - SZ); p.y = clamp(p.y, 6, PH - 6 - SZ); }
      return p;
    });
  }
  const offScreen = (ps) => ps.filter((p) => p.x < 0 || p.x + SZ > PW).length;
  const piled = (ps) => {
    const hit = new Set();
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      if (Math.abs(ps[i].x - ps[j].x) < SZ - 2 && Math.abs(ps[i].y - ps[j].y) < SZ - 2) { hit.add(i); hit.add(j); }
    }
    return hit.size;
  };
  const place = (img, p, k, x0, y0, cx, cy, a = 1) => {
    // k is the pop: 0 in the chip, 1 in place (back.out runs past 1)
    const x = lerp(cx - SZ / 2, p.x, k) + x0, y = lerp(cy - SZ / 2, p.y, k) + y0;
    img.style.transform = `translate(${x}px, ${y}px) rotate(${lerp(p.r0 || 0, p.r, k)}deg) scale(${lerp(0.3, 1, k)})`;
    img.style.opacity = clamp(k, 0, 1) * a;
  };

  let cx = +range.value, prog = REDUCE ? 1 : 0;
  function phoneLines(ph) {
    const key = Math.round(cx / 4);
    if (ph.lnKey === key) return;
    ph.lnKey = key;
    ph.ln.textContent = "";
    lines(ph.ln, PW - 48, PAD + 24, CY - 3 * 38, 7, 3, PAD + cx, 96);
  }
  function render(t) {
    // t: seconds since the pop started (Infinity = settled)
    const k = (i) => (t === Infinity ? 1 : POP(clamp((t - i * STAG) / 0.5, 0, 1)));
    // laptop
    BASE.forEach((b, i) => place(dic[i], { ...at(DX, DY, b + rot), r0: dic[i].r0 }, k(i), 0, 0, DX, DY));
    // phones
    phones.forEach((ph) => {
      ph.chip.style.cssText = `left:${PAD + cx - 48}px;top:${CY - 17}px;width:96px`;
      phoneLines(ph);
      const ps = phoneLayout(ph.v, cx);
      ps.forEach((p, i) => {
        p.r0 = ph.ics[i].r0;
        const off = p.x < 0 || p.x + SZ > PW;
        place(ph.ics[i], p, k(i), PAD, 0, cx, CY, off ? 0.3 : 1);
        ph.ics[i].classList.toggle("is-off", off);
      });
      const o = offScreen(ps), pl = piled(ps);
      ph.st.textContent = ph.v === "none" ? (o ? `${o} of 6 off the screen` : "all 6 on the screen")
        : ph.v === "held" ? (pl ? `${pl} of 6 on top of each other` : "all 6 apart")
        : (o || pl ? `${o} off, ${pl} piled up` : "all 6 apart and on the screen");
      ph.st.classList.toggle("is-bad", ph.v === "turned" ? o + pl > 0 : ph.v === "none" ? o > 0 : pl > 0);
    });
  }
  let popT0 = null, raf = 0;
  function pop() {
    [...dic, ...phones.flatMap((p) => p.ics)].forEach((i) => { i.r0 = (Math.random() - 0.5) * 20; });
    if (REDUCE) { render(Infinity); return; }
    popT0 = now();
    cancelAnimationFrame(raf);
    const f = () => {
      const t = now() - popT0;
      render(t);
      if (t < 0.5 + 5 * STAG + 0.05) raf = requestAnimationFrame(f);
      else { popT0 = null; render(Infinity); }
    };
    raf = requestAnimationFrame(f);
  }
  const settled = () => render(popT0 === null ? (prog ? Infinity : 0) : now() - popT0);

  range.addEventListener("input", () => {
    cx = +range.value;
    outEl.textContent = cx + " px";
    range.setAttribute("aria-valuetext", `${cx} pixels from the left of a 390 pixel screen`);
    prog = 1;
    settled();
  });
  fig.querySelector('[data-act="replay"]').addEventListener("click", () => { prog = 1; pop(); });

  /* moving along the chip turns the fan, up to 30° either way */
  const turnTo = (target) => {
    rotT = target;
    if (REDUCE) { rot = rotT; settled(); return; }
    if (rotRaf) return;
    const f = () => {
      rot += (rotT - rot) * 0.22;
      if (Math.abs(rotT - rot) < 0.05) rot = rotT;
      settled();
      rotRaf = rot === rotT ? 0 : requestAnimationFrame(f);
    };
    rotRaf = requestAnimationFrame(f);
  };
  desk.addEventListener("pointermove", (e) => {
    const b = desk.getBoundingClientRect(), k = b.width / DW;
    const px = (e.clientX - b.left) / k;
    turnTo(clamp(((px - DX) / (CHW * 2.5)) * 60, -30, 30));
  });
  desk.addEventListener("pointerleave", () => turnTo(0));

  outEl.textContent = cx + " px";
  render(REDUCE ? Infinity : 0);
  if (!REDUCE) once(fig, pop);
}

/* ==================================================================
   Fig. 7: the question list, its words blanked
   ================================================================== */
const ANSWERS = [[4, 2, 8, 6, 3, 5, 8, 5, 3, 5, 9, 8, 2, 3, 5, 2, 10, 4, 13, 5, 3, 5, 10, 3, 2, 6, 2, 2, 4, 3, 4, 2, 7, 3, 2, 7, 3, 7, 12, 4, 6, 5, 3, 2, 3, 4, 7, 9, 3, 3, 7, 6, 3, 9, 3, 3, 8, 6, 6], [7, 7, 5, 4, 5, 11, 5, 7, 4, 6, 5, 6, 6, 7, 3, 3, 5, 5, 4, 4, 3, 3, 2, 7, 4, 3, 1, 9, 4, 7, 3, 5, 2, 6, 3, 6, 4, 1, 7, 5, 5, 5, 5, 2, 5, 4, 2, 5, 8, 7, 3, 7, 4, 3, 14, 5, 7, 4, 2, 4, 7, 7, 7, 2, 4, 5, 7, 2, 4, 6, 8, 3, 2, 4, 2, 3, 4, 5, 5, 5, 7, 1, 13, 18, 6, 4, 3, 11, 8, 7, 4, 2, 8, 4], [2, 5, 5, 4, 2, 4, 5, 9, 9, 4, 4, 2, 4, 3, 6, 4, 3, 5, 4, 5, 7, 1, 3, 8, 7, 7, 10, 7, 3, 5, 3, 4, 7, 1, 4, 8, 4, 5, 4, 5, 5, 2, 3, 4, 3, 4, 9, 5, 4, 3, 7, 4, 2, 10, 2, 4, 5, 4, 5, 6, 1, 4, 6, 7, 3, 8, 7, 9, 3, 2, 5, 3, 9, 2, 6, 4, 3, 11, 9, 7, 3, 5, 5], [3, 8, 5, 1, 7, 2, 6, 4, 2, 7, 2, 1, 9, 6, 2, 3, 10, 2, 9, 3, 3, 5, 2, 3, 2, 9, 10, 3, 5, 3, 2, 6, 2, 4, 4, 5, 5, 3, 3, 8, 3, 4, 5, 3, 2, 3, 4, 4, 4, 4, 5, 11, 3, 6, 6, 11, 5, 1, 4, 3, 7, 2, 9, 6, 2, 5, 6, 6, 4, 8, 5, 4, 5, 10, 6, 8, 3, 12, 4, 4, 5, 4, 13, 5, 9, 8, 7, 8, 3, 4, 2, 10, 5, 3, 9, 2, 5, 4, 5, 2, 4, 2, 2, 4, 2, 2, 4, 4, 4, 6, 7], [3, 7, 5, 8, 2, 10, 3, 16, 1, 7, 6, 3, 7, 7, 7, 4, 5, 5, 2, 5, 3, 2, 5, 4, 5, 6, 2, 7, 3, 8, 2, 3, 6, 6, 5, 3, 6, 3, 3, 6, 4, 4, 4, 8, 17, 5, 2, 9, 1, 2, 6, 4, 5, 4, 10, 9, 7, 4, 13, 8, 9, 4, 12, 3, 4, 6, 8, 5, 4, 5, 2, 5, 5, 4, 3, 9, 9, 3, 4, 9, 2, 2, 4, 16, 6, 2, 8, 3, 8]];
function qsFig() {
  const fig = document.getElementById("qsfig");
  if (!fig) return;
  const list = fig.querySelector(".rz-qs-list");
  const items = ANSWERS.map((words, i) => {
    const li = h("li", null, list);
    const btn = h("button", "rz-qs-q", li);
    btn.type = "button";
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-controls", "rzq-" + (i + 1));
    h("span", null, btn, `Question ${i + 1}`);
    h("i", "rz-plus", btn).setAttribute("aria-hidden", "true");
    const a = h("div", "rz-qs-a", li);
    a.id = "rzq-" + (i + 1);
    a.setAttribute("role", "region");
    a.setAttribute("aria-label", `Answer ${i + 1}, ${words.length} words, blanked`);
    const inner = h("div", "rz-qs-in", a);
    const bars = h("p", "rz-qs-bars", inner);
    words.forEach((len) => { const b = h("i", null, bars); b.style.setProperty("--l", len); });
    h("span", "rz-qs-n", inner, `${words.length} words`);
    return { li, btn };
  });

  /* the curve beside it: height against time over 0.38 s */
  const svgEl = fig.querySelector(".rz-qs-curve svg");
  const X0 = 28, Y0 = 172, SW = 160, SH = 150;
  const g = el("g", {}, svgEl);
  el("line", { x1: X0, y1: Y0, x2: X0 + SW, y2: Y0, class: "rz-ax" }, g);
  el("line", { x1: X0, y1: Y0, x2: X0, y2: Y0 - SH, class: "rz-ax" }, g);
  el("line", { x1: X0, y1: Y0 - SH, x2: X0 + SW, y2: Y0 - SH, class: "rz-grid" }, g);
  let d = "";
  for (let i = 0; i <= 80; i++) { const x = i / 80; d += (i ? "L" : "M") + (X0 + x * SW).toFixed(1) + " " + (Y0 - SLIDE(x) * SH).toFixed(1); }
  el("path", { d, class: "rz-curve" }, g);
  // 90% of the height arrives by this point
  let t90 = 0; while (SLIDE(t90) < 0.9) t90 += 0.001;
  const mx = X0 + t90 * SW, my = Y0 - 0.9 * SH;
  el("line", { x1: mx, y1: Y0, x2: mx, y2: my, class: "rz-guide" }, g);
  const lbl = el("text", { x: mx + 6, y: Y0 - 8, class: "ann" }, g);
  lbl.textContent = `90% by ${(t90 * 0.38).toFixed(2)} s`;
  const t0 = el("text", { x: X0, y: Y0 + 16, class: "ann", "text-anchor": "middle" }, g); t0.textContent = "0";
  const t1 = el("text", { x: X0 + SW, y: Y0 + 16, class: "ann", "text-anchor": "middle" }, g); t1.textContent = "0.38 s";
  const tf = el("text", { x: X0 - 6, y: Y0 - SH + 4, class: "ann", "text-anchor": "end" }, g); tf.textContent = "full";
  const dot = el("circle", { cx: X0, cy: Y0, r: 5, class: "rz-dot" }, g);
  let tw = null;
  const runDot = (up) => {
    tw && tw.kill();
    const go = (p) => { const x = up ? p : 1 - p; dot.setAttribute("cx", X0 + x * SW); dot.setAttribute("cy", Y0 - SLIDE(x) * SH); };
    if (REDUCE) { go(1); return; }
    tw = tween({ dur: 0.38, update: go });
  };

  let open = -1;
  const set = (i) => {
    const was = open;
    open = i === open ? -1 : i;
    items.forEach((it, j) => {
      const on = j === open;
      it.li.classList.toggle("is-open", on);
      it.btn.setAttribute("aria-expanded", String(on));
    });
    runDot(open !== -1 || was === -1);
  };
  items.forEach((it, i) => it.btn.addEventListener("click", () => set(i)));
  if (!REDUCE) once(fig, () => setTimeout(() => { if (open === -1) set(0); }, 500));
}

/* ==================================================================
   Fig. 9: one frame, with the counts from Fig. 8
   ================================================================== */
function frameFig() {
  const fig = document.getElementById("framefig");
  if (!fig) return;
  const k = {};
  fig.querySelectorAll("[data-k]").forEach((b) => { k[b.dataset.k] = b; });
  let last = "";
  const show = ({ n, e, w }) => {
    const key = n + "/" + e + "/" + w;
    if (key === last) return;
    last = key;
    const put = (b, v, one, many) => { b.textContent = num(v); if (one) b.nextSibling.textContent = " " + (v === 1 ? one : many); };
    put(k.pairs, (n * (n - 1)) / 2, "pair", "pairs");
    put(k.springs, e, "spring", "springs");
    put(k.nodes, n, "node", "nodes");
    put(k.wall, w);
    put(k.draws, e + 2 * n, "shape", "shapes");
  };
  const net = document.getElementById("netfig");
  const read = (key) => { const b = net && net.querySelector(`#net-read [data-k="${key}"]`); return b ? parseInt(b.textContent, 10) || 0 : 0; };
  show({ n: read("n"), e: read("e"), w: read("w") });
  document.addEventListener("rz:netcount", (ev) => show(ev.detail));
}

/* ==================================================================
   Fig. 10: the growth schedule, and the rule that grows hubs
   ================================================================== */
function growFig() {
  const fig = document.getElementById("growfig");
  if (!fig) return;
  const MAX = 32;
  const spawnDelay = (n) => (n < 5 ? 500 : n < 14 ? 280 : n < 24 ? 160 : 100);
  const LINES_AT = [4, 14, 25]; // the first count past 12%, 42% and 75% of 32
  const sched = (jit) => { const t = [0, 0.4]; for (let n = 2; n < MAX; n++) t.push(t[n - 1] + (spawnDelay(n) + jit(n)) / 1000); return t; };
  const FAST = sched(() => 0), SLOW = sched(() => 80);

  /* left: node count against time */
  const L = fig.querySelector(".rz-grow-time svg");
  L.setAttribute("viewBox", "0 0 500 300");
  const lx = (t) => 44 + (t / 10) * 416, ly = (n) => 262 - (n / MAX) * 236;
  const axes = el("g", {}, L);
  [0, 2, 4, 6, 8, 10].forEach((t) => {
    el("line", { x1: lx(t), y1: 262, x2: lx(t), y2: 267, class: "rz-ax" }, axes);
    const tx = el("text", { x: lx(t), y: 284, class: "ann", "text-anchor": "middle" }, axes); tx.textContent = t === 10 ? "10 s" : t;
  });
  [8, 16, 24, 32].forEach((n) => {
    el("line", { x1: 44, y1: ly(n), x2: 460, y2: ly(n), class: "rz-grid" }, axes);
    const tx = el("text", { x: 36, y: ly(n) + 4, class: "ann", "text-anchor": "end" }, axes); tx.textContent = n;
  });
  el("line", { x1: 44, y1: 262, x2: 460, y2: 262, class: "rz-ax" }, axes);
  const yl = el("text", { x: 44, y: 16, class: "ann" }, axes); yl.textContent = "nodes";
  const stair = (ts, upto = ts.length, tEnd) => {
    let d = `M${lx(0)} ${ly(1)}`;
    for (let i = 1; i < upto; i++) d += `H${lx(ts[i]).toFixed(1)}V${ly(i + 1).toFixed(1)}`;
    if (tEnd != null) d += `H${lx(tEnd).toFixed(1)}`;
    return d;
  };
  el("path", { d: stair(FAST), class: "rz-bound" }, L);
  el("path", { d: stair(SLOW), class: "rz-bound" }, L);
  const fastL = el("text", { x: lx(FAST[31]), y: ly(32) - 9, class: "ann", "text-anchor": "middle" }, L); fastL.textContent = FAST[31].toFixed(1) + " s";
  const slowL = el("text", { x: lx(SLOW[31]), y: ly(32) - 9, class: "ann", "text-anchor": "middle" }, L); slowL.textContent = SLOW[31].toFixed(1) + " s";
  const key = h("p", "rz-key-line", L.parentNode);
  key.setAttribute("aria-hidden", "true");
  key.innerHTML = '<span><i class="k-run"></i>this run</span><span><i class="k-bound"></i>fastest and slowest it can be</span>';
  L.parentNode.insertBefore(key, L.nextSibling);
  const run = el("path", { class: "rz-run" }, L);
  const marks = LINES_AT.map((n, i) => {
    const g = el("g", { class: "rz-mark" }, L);
    el("circle", { r: 4.5 }, g);
    const t = el("text", { class: "ann", dx: -10, dy: -8, "text-anchor": "end" }, g); t.textContent = `line ${i + 1}`;
    return g;
  });
  const tip = el("g", { class: "rz-tip" }, L);
  const tipLine = el("line", { y1: 26, y2: 262, class: "rz-guide" }, tip);
  const tipText = el("text", { class: "ann rz-tip-t", y: 40 }, tip);
  tip.style.display = "none";
  const sumEl = fig.querySelector('[data-k="t"]');
  let cur = FAST, tw = null;
  const drawRun = (tNow) => {
    let k = 1;
    while (k < MAX && cur[k] <= tNow) k++;
    run.setAttribute("d", stair(cur, k, Math.min(tNow, cur[MAX - 1])));
    marks.forEach((m, i) => {
      const n = LINES_AT[i], on = k >= n;
      m.setAttribute("transform", `translate(${lx(cur[n - 1])} ${ly(n)})`);
      m.classList.toggle("is-on", on);
    });
  };
  const newRun = () => {
    cur = sched(() => Math.random() * 80);
    tw && tw.kill();
    const total = cur[MAX - 1];
    if (REDUCE) { drawRun(total); sumEl.textContent = total.toFixed(1); return; }
    sumEl.textContent = "…";
    tw = tween({ dur: total, update: (p) => drawRun(p * total), done: () => { sumEl.textContent = total.toFixed(1); } });
  };
  // a still first run, so the figure reads before it plays
  cur = sched((n) => ((n * 37) % 80));
  drawRun(cur[MAX - 1]);
  sumEl.textContent = cur[MAX - 1].toFixed(1);
  fig.querySelector('[data-act="run"]').addEventListener("click", newRun);
  if (!REDUCE) once(fig, newRun);
  L.addEventListener("pointermove", (e) => {
    const b = L.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * 500;
    const t = clamp(((x - 44) / 416) * 10, 0, 10);
    let k = 1;
    while (k < MAX && cur[k] <= t) k++;
    const tx = lx(t);
    tip.style.display = "";
    tipLine.setAttribute("x1", tx); tipLine.setAttribute("x2", tx);
    tipText.setAttribute("x", tx + (tx > 330 ? -8 : 8));
    tipText.setAttribute("text-anchor", tx > 330 ? "end" : "start");
    tipText.setAttribute("y", 46);
    tipText.textContent = `${t.toFixed(1)} s · ${k} node${k === 1 ? "" : "s"}`;
  });
  L.addEventListener("pointerleave", () => { tip.style.display = "none"; });

  /* right: the chance of each node becoming the next one's parent */
  const Rg = fig.querySelector(".rz-grow-rule svg");
  Rg.setAttribute("viewBox", "0 0 480 300");
  const F = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x - x * Math.log(x)); // P(random × random ≤ x)
  const range = fig.querySelector("#grow-n"), outEl = fig.querySelector('.rz-grow-rule output');
  const rd = {}; fig.querySelectorAll(".rz-grow-rule [data-k]").forEach((b) => { rd[b.dataset.k] = b; });
  const RX = 52, RW = 410, RY = 262, RH = 228;
  const grid = el("g", {}, Rg), bars = el("g", {}, Rg), picks = el("g", {}, Rg), over = el("g", {}, Rg);
  const fair = el("line", { class: "rz-fair" }, over);
  const fairT = el("text", { class: "ann", "text-anchor": "end" }, over);
  const rTip = el("text", { class: "ann rz-tip-t" }, over);
  const xl = el("text", { x: RX, y: 290, class: "ann" }, over);
  const xr = el("text", { x: RX + RW, y: 290, class: "ann", "text-anchor": "end" }, over);
  let n = 31, counts = null, top = 0.2;
  const nice = (v) => { const s = [0.05, 0.1, 0.2, 0.25, 0.5, 1]; return s.find((x) => x >= v) || 1; };
  const by = (p) => RY - (p / top) * RH;
  function drawRule() {
    const P = Array.from({ length: n }, (_, j) => F((j + 1) / n) - F(j / n));
    top = nice(Math.max(P[0], counts ? Math.max(...counts) / 1000 : 0) * 1.08);
    grid.textContent = "";
    const step = top <= 0.2 ? 0.05 : top <= 0.5 ? 0.1 : 0.25;
    for (let v = step; v <= top + 1e-9; v += step) {
      el("line", { x1: RX, x2: RX + RW, y1: by(v), y2: by(v), class: "rz-grid" }, grid);
      const t = el("text", { x: RX - 8, y: by(v) + 4, class: "ann", "text-anchor": "end" }, grid); t.textContent = Math.round(v * 100) + "%";
    }
    el("line", { x1: RX, x2: RX + RW, y1: RY, y2: RY, class: "rz-ax" }, grid);
    bars.textContent = "";
    const bw = RW / n, gap = Math.min(2, bw * 0.2);
    P.forEach((p, j) => {
      const x = RX + j * bw + gap / 2, w = bw - gap, y = by(p), hgt = RY - y, rr = Math.min(4, w / 2, hgt);
      const path = `M${x} ${RY}V${y + rr}Q${x} ${y} ${x + rr} ${y}H${x + w - rr}Q${x + w} ${y} ${x + w} ${y + rr}V${RY}Z`;
      const b = el("path", { d: path, class: "rz-bar" + (j === 0 ? " is-first" : "") }, bars);
      const hit = el("rect", { x: RX + j * bw, y: RY - RH, width: bw, height: RH, class: "rz-hit" }, bars);
      const say = () => {
        rTip.textContent = `node ${j + 1}: ${(p * 100).toFixed(1)}%` + (counts ? ` · picked ${counts[j]} times` : "");
        const tx = clamp(x + w / 2, RX + 70, RX + RW - 70);
        rTip.setAttribute("x", tx); rTip.setAttribute("y", RY - RH - 2); rTip.setAttribute("text-anchor", "middle");
        b.classList.add("is-hot");
      };
      hit.addEventListener("pointerenter", say);
      hit.addEventListener("pointerleave", () => { rTip.textContent = ""; b.classList.remove("is-hot"); });
    });
    fair.setAttribute("x1", RX); fair.setAttribute("x2", RX + RW);
    fair.setAttribute("y1", by(1 / n)); fair.setAttribute("y2", by(1 / n));
    fairT.setAttribute("x", RX + RW); fairT.setAttribute("y", by(1 / n) - 6); fairT.textContent = "fair share";
    xl.textContent = "oldest"; xr.textContent = `newest, node ${n}`;
    picks.textContent = "";
    if (counts) counts.forEach((c, j) => {
      const x = RX + j * bw, y = by(c / 1000);
      el("line", { x1: x + 1, x2: x + bw - 1, y1: y, y2: y, class: "rz-pick" }, picks);
    });
    rd.p0.textContent = (P[0] * 100).toFixed(1) + "%";
    rd.fair.textContent = ((1 / n) * 100).toFixed(1) + "%";
    if (rd.pick) rd.pick.textContent = counts ? num(counts[0]) : "none yet";
  }
  range.addEventListener("input", () => {
    n = +range.value; counts = null;
    outEl.textContent = n;
    range.setAttribute("aria-valuetext", `${n} nodes`);
    drawRule();
  });
  const readout = fig.querySelector(".rz-grow-rule .readout");
  const rkey = h("p", "rz-key-line");
  rkey.setAttribute("aria-hidden", "true");
  rkey.innerHTML = '<span><i class="k-bar"></i>chance of being the parent</span><span><i class="k-pick"></i>share of 1,000 picks</span>';
  Rg.parentNode.insertBefore(rkey, Rg.nextSibling);
  let pickTw = null;
  fig.querySelector('[data-act="pick"]').addEventListener("click", () => {
    if (!rd.pick) { const li = h("li", null, readout, "first node picked "); rd.pick = h("b", null, li); }
    pickTw && pickTw.kill();
    counts = new Array(n).fill(0);
    let done = 0;
    const add = (k) => { for (; done < k; done++) counts[Math.floor(Math.random() * Math.random() * n)]++; drawRule(); };
    if (REDUCE) { add(1000); return; }
    pickTw = tween({ dur: 1.2, update: (p) => add(Math.round(p * 1000)) });
  });
  drawRule();
}

/* ==================================================================
   Fig. 12: 16 tweens in 4 families
   ================================================================== */
function twFig() {
  const fig = document.getElementById("twfig");
  if (!fig) return;
  const FAM = [
    { name: "Leave", ease: "power2.in", items: [["corner leaves", 0.2, E.p2in], ["fan closes", 0.28, E.p2in], ["letter fades for the graph", 0.4, E.p2in], ["notes fall, from", 0.9, E.p2in]] },
    { name: "Arrive", ease: "power2.out, power3.out", items: [["corner arrives", 0.3, E.p2out], ["chip text opens", 0.35, E.p2out], ["graph fades in", 0.5, E.p3out], ["panel opens", 0.55, E.p3out]] },
    { name: "Pop", ease: "back.out", items: [["note pops", 0.32, E.backOut(1.7), "1.7"], ["node grows", 0.45, E.backOut(1.8), "1.8"], ["new node", 0.5, E.backOut(1.6), "1.6"], ["app fan", 0.5, E.backOut(1.8), "1.8"]] },
    { name: "Cross", ease: "power2.inOut, power3.inOut", items: [["face hides", 0.26, E.p2io], ["panel closes", 0.38, E.p3io], ["logo returns", 0.45, E.p3io], ["pen stroke", 0.65, E.p2io]] },
  ];
  const T = 0.9, VW = 260, VH = 180, X0 = 30, X1 = 248, Y0 = 150, Y1 = 26; // progress 0 at Y0, 1 at Y1
  const px = (t) => X0 + (t / T) * (X1 - X0), py = (v) => Y0 - v * (Y0 - Y1);
  const grid = fig.querySelector(".rz-tw-grid");
  const all = [];
  FAM.forEach((f) => {
    const box = h("div", "rz-tw", grid);
    const hd = h("p", "rz-tw-h", box);
    h("b", null, hd, f.name);
    h("span", null, hd, f.ease);
    const s = el("svg", { viewBox: `0 0 ${VW} ${VH}`, "aria-hidden": "true" }, box);
    el("line", { x1: X0, x2: X1, y1: Y0, y2: Y0, class: "rz-ax" }, s);
    el("line", { x1: X0, x2: X1, y1: Y1, y2: Y1, class: "rz-grid" }, s);
    [0, 0.3, 0.6, 0.9].forEach((t) => {
      el("line", { x1: px(t), x2: px(t), y1: Y0, y2: Y0 + 4, class: "rz-ax" }, s);
      const tx = el("text", { x: px(t), y: Y0 + 18, class: "ann", "text-anchor": "middle" }, s); tx.textContent = t === 0.9 ? "0.9 s" : t;
    });
    const play = el("line", { y1: Y1 - 14, y2: Y0, class: "rz-play" }, s);
    play.style.display = "none";
    const ul = h("ul", "rz-tw-list", box);
    f.items.forEach(([name, dur, ease, s2]) => {
      let d = "";
      for (let i = 0; i <= 60; i++) { const p = i / 60; d += (i ? "L" : "M") + px(p * dur).toFixed(1) + " " + py(ease(p)).toFixed(1); }
      const tail = el("path", { d: `M${px(dur)} ${py(1)}H${X1}`, class: "rz-tail" }, s);
      const path = el("path", { d, class: "rz-tw-c" }, s);
      const hit = el("path", { d, class: "rz-tw-hit" }, s);
      const dot = el("circle", { r: 4, class: "rz-tw-dot", cx: px(0), cy: py(0) }, s);
      dot.style.display = "none";
      const li = h("li", null, ul);
      const b = h("button", null, li);
      b.type = "button";
      h("span", null, b, name);
      h("em", null, b, `${dur} s${s2 ? ` · ${s2}` : ""}`);
      const it = { path, tail, dot, b, dur, ease, box, play };
      all.push(it);
      const on = () => pick(it), off = () => pick(null);
      [hit, b].forEach((x) => { x.addEventListener("pointerenter", on); x.addEventListener("pointerleave", off); });
      b.addEventListener("focus", on); b.addEventListener("blur", off);
      b.addEventListener("click", () => playAll([it]));
    });
  });
  function pick(it) {
    fig.classList.toggle("has-pick", !!it);
    all.forEach((x) => { const on = x === it; x.path.classList.toggle("is-pick", on); x.tail.classList.toggle("is-pick", on); x.b.classList.toggle("is-pick", on); });
  }
  let raf = 0;
  function playAll(list) {
    cancelAnimationFrame(raf);
    const t0 = now();
    const boxes = new Set(list.map((x) => x.box));
    all.forEach((x) => { x.dot.style.display = list.includes(x) ? "" : "none"; x.play.style.display = boxes.has(x.box) ? "" : "none"; });
    const f = () => {
      const t = REDUCE ? T : Math.min(T, now() - t0);
      list.forEach((x) => {
        const p = clamp(t / x.dur, 0, 1);
        x.dot.setAttribute("cx", px(Math.min(t, x.dur)));
        x.dot.setAttribute("cy", py(x.ease(p)));
        x.play.setAttribute("x1", px(t)); x.play.setAttribute("x2", px(t));
      });
      if (t < T) raf = requestAnimationFrame(f);
      else setTimeout(() => all.forEach((x) => { x.play.style.display = "none"; }), 400);
    };
    raf = requestAnimationFrame(f);
  }
  fig.querySelector('[data-act="play"]').addEventListener("click", () => playAll(all));
}

/* ------------------------------------------------------------------ */
const boot = () => {
  [wordsFig, lightsFig, fanFig, qsFig, frameFig, growFig, twFig].forEach((f) => {
    try { f(); } catch (err) { console.error(f.name, err); }
  });
};
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
