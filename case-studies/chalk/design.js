/*
 * chalk, the case study: the Design section's live figures. Plain JS, no build step.
 * Each one runs chalk's own values: the inks and grounds, the board's type tokens, the tab bar's corners,
 * the hand-drawn wobble, the face, and the icon set's 2 hands.
 */
(() => {
  "use strict";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const f = (n) => (Math.round(n * 10) / 10).toString();
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

  /** A row of radio buttons (the page's u-seg): click or arrow keys pick one. */
  function seg(group, attr, on) {
    const bs = $$("button", group);
    const pick = (b, focus) => {
      bs.forEach((x) => { const sel = x === b; x.setAttribute("aria-checked", String(sel)); x.tabIndex = sel ? 0 : -1; });
      if (focus) b.focus();
      on(b.dataset[attr], b);
    };
    bs.forEach((b) => {
      b.tabIndex = b.getAttribute("aria-checked") === "true" ? 0 : -1;
      b.addEventListener("click", () => pick(b));
      b.addEventListener("keydown", (e) => {
        const i = bs.indexOf(b);
        const n = e.key === "ArrowRight" || e.key === "ArrowDown" ? (i + 1) % bs.length
          : e.key === "ArrowLeft" || e.key === "ArrowUp" ? (i - 1 + bs.length) % bs.length : -1;
        if (n < 0) return;
        e.preventDefault();
        pick(bs[n], true);
      });
    });
    return (value) => { const b = bs.find((x) => x.dataset[attr] === value); if (b) pick(b); };
  }

  /* ================================================================ 4 inks, measured */
  // WCAG relative luminance and contrast, from the hex alone.
  const lum = (h) => {
    const c = [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const r1 = (r) => (Math.floor(r * 10) / 10).toFixed(1);

  (function inks() {
    const fig = $("#fig-ink");
    if (!fig) return;
    // The board's grounds (the drawn theme) and the landing's table.
    const GROUND = { sheet: ["Sheet", "#FFFFFF"], well: ["Well", "#F6F2EA"], table: ["Table", "#F6F0E2"] };
    const INKS = [
      { n: "Ink 1", h: "#1E2B40", j: "Titles, values, code", t: "What binary search is" },
      { n: "Ink 2", h: "#3B465A", j: "Body", t: "Halve the range you’re still searching." },
      { n: "Ink 3", h: "#636B7F", j: "Labels and ticks", t: "Binary steps · 10 to 1000" },
      { n: "Ink 4", h: "#9AA0AE", j: "Only what is also said another way", t: "Tap or press space to flip", aside: true },
    ];
    // A crayon, then the same hue deepened until it reads as text on a sheet.
    const PAIRS = [
      ["Green", "#148F48", "Right", "#0E7A3B"],
      ["Vermilion", "#E4492A", "Wrong", "#C23A1D"],
      ["Marigold", "#F8A81B", "Warning", "#9A6200"],
      ["Jade", "#29A383", "Jade as words", "#1B6E58"],
    ];
    const rows = $(".ik-rows", fig), pairs = $(".ik-pairs", fig), board = $(".ik-board", fig);
    pairs.innerHTML = PAIRS.map(([a, ah, b, bh]) =>
      `<li><span class="ik-p" style="color:${ah}">${a}<small>${r1(ratio(ah, "#FFFFFF"))}:1</small></span><span class="ik-arrow" aria-hidden="true">→</span>` +
      `<span class="ik-p is-after" style="color:${bh}">${b}<small>${r1(ratio(bh, "#FFFFFF"))}:1</small></span></li>`).join("");
    $(".ik-hues .ik-k", fig).textContent = "Crayon, then deepened to be read, on a sheet";
    const draw = (g) => {
      const [name, hex] = GROUND[g];
      board.style.setProperty("--g", hex);
      rows.innerHTML = INKS.map((k) => {
        const r = ratio(k.h, hex);
        const mark = k.aside ? `<small class="is-aside">Never alone</small>` : r >= 4.5 ? `<small class="is-pass">Clears 4.5</small>` : `<small>Below 4.5</small>`;
        return `<li><span><span class="ik-k">${k.n} · <code>${k.h}</code></span><br><span class="ik-t" style="color:${k.h}">${esc(k.t)}</span></span>` +
          `<span class="ik-r" aria-label="${r1(r)} to 1 on the ${name.toLowerCase()}">${r1(r)}:1${mark}</span><span class="ik-j">${k.j}</span></li>`;
      }).join("");
    };
    seg($(".ik-pick", fig), "g", draw);
    draw("sheet");
  })();

  /* ================================================================ the board's type, then and now */
  (function ramp() {
    const fig = $("#fig-ramp");
    if (!fig) return;
    // [name, weight, size, line height, mono, caps, ink, sample]
    const SEP = [
      ["Section", 400, 30, 34, 0, 0, "#14181B", "What binary search is"],
      ["Block", 500, 20, 27, 0, 0, "#14181B", "The idea"],
      ["Body", 400, 16, 25, 0, 0, "#3C4149", "Halve the range you’re still searching."],
      ["Cell", 400, 14, 22, 1, 0, "#14181B", "low = 0, high = n"],
      ["Caption", 450, 13, 18, 0, 0, "#6F6E77", "Each step halves what’s left."],
      ["Label", 600, 11, 16, 0, 1, "#6F6E77", "Binary steps"],
      ["Designator", 600, 11, 16, 1, 1, "#6F6E77", "Definition"],
    ];
    const NOW = [
      ["Section", 600, 26, 32, 0, 0, "#1E2B40", "What binary search is"],
      ["Block", 600, 20, 26, 0, 0, "#1E2B40", "The idea"],
      ["Body", 400, 16, 25, 0, 0, "#3B465A", "Halve the range you’re still searching."],
      ["Cell", 400, 14, 22, 1, 0, "#1E2B40", "low = 0, high = n"],
      ["Tag", 600, 13, 20, 0, 0, "#1E2B40", "Definition"],
      ["Caption", 400, 13, 18, 0, 0, "#636B7F", "Each step halves what’s left."],
      ["Label", 600, 12, 16, 0, 0, "#636B7F", "Binary steps"],
      ["Designator", 500, 11, 16, 1, 0, "#636B7F", "10 to 1000"],
    ];
    const list = $(".rp-rows", fig);
    const draw = (k) => {
      const set = k === "sep" ? SEP : NOW;
      list.innerHTML = set.map(([n, w, s, lh, mono, caps, ink, t]) =>
        `<li><span class="rp-k">${n}<br>${w} ${s}/${lh}</span><span class="rp-t${mono ? " is-mono" : ""}${caps ? " is-caps" : ""}" style="font-weight:${w};font-size:${s}px;line-height:${lh}px;color:${ink}">${esc(t)}</span></li>`).join("");
    };
    seg($(".rp-pick", fig), "rp", draw);
    draw("now");
  })();

  /* ================================================================ O(1) */
  (function calt() {
    const fig = $("#fig-calt");
    if (!fig) return;
    const sw = $("[data-ct]", fig);
    sw.addEventListener("click", () => {
      const on = sw.getAttribute("aria-pressed") !== "true";
      sw.setAttribute("aria-pressed", String(on));
      fig.classList.toggle("is-calt", on);
    });
  })();

  /* ================================================================ corners nest */
  (function nest() {
    const fig = $("#fig-nest");
    if (!fig) return;
    const bar = $(".ns-bar", fig), read = $(".ns-read", fig);
    const draw = (k) => {
      if (k === "same") { bar.style.setProperty("--ri", "var(--r)"); read.textContent = "Bar 20 · padding 5 · tab 20: the gap swells at every corner"; }
      else { bar.style.removeProperty("--ri"); read.textContent = "Bar 20 · padding 5 · tab 20 − 5 = 15: an even gap all the way round"; }
    };
    seg($(".ns-pick", fig), "ns", draw);
    draw("nest");
    // The bar is drawn at twice its size; where the card is narrower than that, zoom it to fit.
    const stage = $(".ns-stage", fig);
    const fit = () => {
      bar.style.zoom = "";
      const room = stage.clientWidth - 16, need = bar.offsetWidth;
      if (room > 0 && need > room) bar.style.zoom = String(room / need);
    };
    new ResizeObserver(fit).observe(stage);
  })();

  /* ================================================================ exact where it's data */
  (function rough() {
    const fig = $("#fig-rough");
    if (!fig) return;
    const svg = $(".rg-svg", fig);
    // chalk's ink: an FNV-seeded Lehmer generator, so a stroke draws the same on every visit.
    const rngs = (seed) => {
      let s = 2166136261;
      for (let i = 0; i < seed.length; i++) s = Math.imul(s ^ seed.charCodeAt(i), 16777619);
      s = (s >>> 0) || 1;
      return () => { s = (Math.imul(s, 48271) % 2147483647) >>> 0; return s / 2147483647; };
    };
    // One sample per ~14px, a wobble that peaks mid-segment and vanishes at the ends.
    function humanise(points, seed, amount) {
      if (amount <= 0) return points.slice();
      const rand = rngs(seed), out = [];
      for (let i = 0; i < points.length - 1; i++) {
        const a = points[i], b = points[i + 1];
        const steps = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 14));
        for (let s = 0; s < steps; s++) {
          const t = s / steps, k = amount * 1.15 * Math.sin(t * Math.PI);
          out.push([a[0] + (b[0] - a[0]) * t + (rand() - 0.5) * k, a[1] + (b[1] - a[1]) * t + (rand() - 0.5) * k]);
        }
      }
      out.push(points[points.length - 1]);
      return out;
    }
    const ROUGH = { sticky: 1, graph: 0 }; // chalk's table: text, slot, dial, sticky, quiz 1; graph, chart, matrix, table, code, image 0
    const X = 3; // drawn at 3x so the wobble shows
    const path = (pts) => pts.map((p, i) => `${i ? "L" : "M"}${f(p[0] * X)} ${f(p[1] * X)}`).join("");
    const line = (pts, seed, r, colour, w, fill = "none") =>
      `<path d="${path(humanise(pts, seed, r * 1.6))}${fill !== "none" ? "Z" : ""}" fill="${fill}" stroke="${colour}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const draw = (k) => {
      const rs = k === "all" ? 1 : ROUGH.sticky, rg = k === "all" ? 1 : ROUGH.graph;
      const note = [[8, 8], [58, 8], [58, 52], [8, 52], [8, 8]];
      const lines = [[[14, 20], [50, 20]], [[14, 29], [46, 29]], [[14, 38], [38, 38]]];
      // a parabola through the graph's box, sampled every 2 units
      const ox = 76, oy = 52, para = [];
      for (let x = 0; x <= 44; x += 2) para.push([ox + 4 + x, oy - 4 - (38 - 0.0785 * (x - 22) * (x - 22))]);
      svg.innerHTML =
        line(note, "note", rs, "#1E2B40", 2.2, "#FFE5A0") +
        lines.map((l, i) => line(l, `note-line-${i}`, rs, "#8D5C00", 2)).join("") +
        `<rect x="${ox * X - 12}" y="12" width="${56 * X + 12}" height="156" rx="12" fill="#fff"/>` +
        line([[ox, oy], [ox + 52, oy]], "axis-x", rg, "#636B7F", 2) +
        line([[ox, oy], [ox, oy - 44]], "axis-y", rg, "#636B7F", 2) +
        line(para, "curve", rg, "#3A62A8", 2.6) +
        `<text x="${33 * X}" y="182" text-anchor="middle" class="rg-t">Sticky · rough ${rs}</text>` +
        `<text x="${(ox + 26) * X}" y="182" text-anchor="middle" class="rg-t">Graph · rough ${rg}</text>`;
    };
    seg($(".rg-pick", fig), "rg", draw);
    draw("kind");
  })();

  /* ================================================================ one face, every body */
  (function face() {
    const fig = $("#fig-face");
    if (!fig) return;
    // chalk's own: expressions are situations, each eyes + mouth (+ where the eyes look).
    const EX = {
      smile: { eyes: "open", mouth: "smile" },
      listen: { eyes: "wide", mouth: "oh" },
      think: { eyes: "open", mouth: "flat", gaze: [0.7, -0.8] },
      point: { eyes: "open", mouth: "small", gaze: [-0.75, -0.75] },
      patient: { eyes: "open", mouth: "small", gaze: [0, 0.6] },
      delight: { eyes: "happy", mouth: "grin" },
      sorry: { eyes: "open", mouth: "flat", gaze: [0, 0.8] },
    };
    const FOR = { idle: "smile", listening: "listen", thinking: "think", pointing: "point", held: "patient", typed: "delight", failed: "sorry" };
    const SAY = {
      smile: "<b>smile</b>: open eyes, a smile. Nothing is happening yet.",
      listen: "<b>listen</b>: wide eyes and an open mouth, while you hold ⌘⌥ and talk.",
      think: "<b>think</b>: eyes up and to the side, mouth flat, while it works the answer out.",
      point: "<b>point</b>: eyes up toward what it’s pointing at, a small mouth.",
      patient: "<b>patient</b>: eyes down at what you’re doing, while it waits for you to do the step.",
      delight: "<b>delight</b>: happy eyes and a grin, when a step is done.",
      sorry: "<b>sorry</b>: eyes down, mouth flat, when something didn’t work.",
    };
    const LAYOUT = {
      wide: { vw: 48, ex1: 14, ex2: 34, ey: 9, er: 3.6, mx: 24, my: 16.5, mw: 12, sw: 2.4 },
      nib: { vw: 22, ex1: 5.3, ex2: 8.9, ey: 7.6, er: 1.05, mx: 7.1, my: 11.2, mw: 3.8, sw: 1.3 },
    };
    const MOUTH_MIN = 0.26;
    // The legibility floor: drawn at `width` px, a line stays >= 1px, a pupil >= 1.1px, the quietest mouth >= 1.6px.
    const fit = (b, width) => {
      if (!width) return b;
      const k = width / b.vw;
      return { ...b, sw: b.sw * k < 1 ? 1 / k : b.sw, er: b.er * k < 1.1 ? 1.1 / k : b.er, mw: (b.mw / 2) * MOUTH_MIN * k < 1.6 ? (1.6 / MOUTH_MIN / k) * 2 : b.mw };
    };
    function features(L, ex, gaze, ink) {
      const { ex1, ex2, ey, er, mx, my, mw, sw } = L;
      const dot = (x, y, r) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${ink}" data-open=""/>`;
      const happy = (x, y) => `<path d="M${f(x - er - 0.8)} ${f(y + 1.4)} Q${f(x)} ${f(y - er - 1.2)} ${f(x + er + 0.8)} ${f(y + 1.4)}" fill="none" stroke="${ink}" stroke-width="${f(sw)}" data-open=""/>`;
      const lid = (x, y) => `<path d="M${f(x - er - 0.4)} ${f(y)} L${f(x + er + 0.4)} ${f(y)}" fill="none" stroke="${ink}" stroke-width="${f(sw)}" data-shut=""/>`;
      let eyes;
      if (ex.eyes === "wide") eyes = dot(ex1, ey, er * 1.3) + dot(ex2, ey, er * 1.3);
      else if (ex.eyes === "happy") eyes = happy(ex1, ey) + happy(ex2, ey);
      else eyes = dot(ex1, ey, er) + dot(ex2, ey, er);
      const g = gaze || ex.gaze || [0, 0], k = er * 1.05;
      const half = mw / 2;
      let mouth;
      if (ex.mouth === "grin") mouth = `<path d="M${f(mx - half)} ${f(my)} Q${f(mx)} ${f(my + half * 1.4)} ${f(mx + half)} ${f(my)} Z" fill="${ink}" stroke="${ink}" stroke-width="${f(sw)}"/>`;
      else if (ex.mouth === "oh") mouth = `<circle cx="${f(mx)}" cy="${f(my + 2)}" r="${f(half * 0.55)}" fill="none" stroke="${ink}" stroke-width="${f(sw)}"/>`;
      else if (ex.mouth === "flat") mouth = `<path d="M${f(mx - half * 0.7)} ${f(my + 1)} L${f(mx + half * 0.7)} ${f(my + 1)}" fill="none" stroke="${ink}" stroke-width="${f(sw)}"/>`;
      else if (ex.mouth === "small") mouth = `<path d="M${f(mx - half * 0.55)} ${f(my)} Q${f(mx)} ${f(my + half * 0.5)} ${f(mx + half * 0.55)} ${f(my)}" fill="none" stroke="${ink}" stroke-width="${f(sw)}"/>`;
      else mouth = `<path d="M${f(mx - half)} ${f(my)} Q${f(mx)} ${f(my + half * 0.9)} ${f(mx + half)} ${f(my)}" fill="none" stroke="${ink}" stroke-width="${f(sw)}"/>`;
      return `<g stroke-linecap="round" stroke-linejoin="round"><g transform="translate(${f(g[0] * k)} ${f(g[1] * k)})">${eyes}${lid(ex1, ey + 1)}${lid(ex2, ey + 1)}</g>${mouth}</g>`;
    }
    const NIB_D = "M3 2 L3 19 Q3 20.5 4.4 19.6 L8 16.6 L11 23.4 Q11.6 24.8 12.9 24.2 L14.6 23.4 Q15.9 22.8 15.3 21.5 L12.2 15 L16.4 14.6 Q18 14.4 16.9 13.2 L4.9 1.4 Q3 -0.4 3 2 Z";
    const svgs = $$(".fc-svg", fig);
    const BODY = {
      nib: { lay: "nib", at: [0, 0], center: [7, 9], under: () => `<path d="${NIB_D}" fill="#29A383" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>` },
      notch: { lay: "wide", at: [36, 9], center: [60, 22], under: () => `<path d="M0 0 H120 V22 Q120 44 98 44 H22 Q0 44 0 22 Z" fill="#0C0D10"/>` },
      bubble: { lay: "wide", at: [8, 11], center: [32, 24], under: () => `<path d="M17 4 H47 Q60 4 60 17 V33 Q60 46 47 46 H22 L11 54 L13 45 Q4 42 4 32 V17 Q4 4 17 4 Z" fill="#29A383"/>` },
    };
    let state = "smile", gazeAt = null, nibW = 48;
    const sizeIn = $(".fc-size input", fig), px = $(".fc-px", fig), say = $(".fc-say", fig);
    function draw() {
      const ex = EX[state];
      svgs.forEach((svg) => {
        const b = BODY[svg.dataset.body];
        let gz = null;
        if (gazeAt) {
          const r = svg.getBoundingClientRect();
          const vb = svg.viewBox.baseVal, sx = r.width / vb.width, sy = r.height / vb.height, s = Math.min(sx, sy);
          const cx = r.left + (b.center[0] - vb.x) * s + (r.width - vb.width * s) / 2, cy = r.top + (b.center[1] - vb.y) * s + (r.height - vb.height * s) / 2;
          const dx = gazeAt[0] - cx, dy = gazeAt[1] - cy, d = Math.hypot(dx, dy) || 1, m = Math.min(1, d / 160);
          gz = [(dx / d) * m, (dy / d) * m];
        }
        const L = b.lay === "nib" ? fit(LAYOUT.nib, nibW) : LAYOUT.wide;
        svg.innerHTML = b.under() + `<g transform="translate(${b.at[0]} ${b.at[1]})">${features(L, ex, gz, "#fff")}</g>`;
        if (b.lay === "nib") svg.style.width = `${f(nibW * (34 / 22))}px`;
      });
    }
    function words() {
      const k = nibW / 22, L = fit(LAYOUT.nib, nibW);
      const held = L.sw !== LAYOUT.nib.sw || L.er !== LAYOUT.nib.er || L.mw !== LAYOUT.nib.mw;
      say.innerHTML = `${SAY[state]} The nib at ${nibW}px draws its lines at ${f(L.sw * k)}px and its eyes at ${f(L.er * k)}px${held ? ", held up at the floor." : "."}`;
      px.textContent = `${nibW}px`;
    }
    // A blink: one per 3.4 s slot, at an offset every face agrees on, so 2 faces on a screen blink together.
    const blink = (ms) => { svgs.forEach((s) => s.classList.add("is-blink")); setTimeout(() => svgs.forEach((s) => s.classList.remove("is-blink")), ms); };
    function nextBlinkIn(now) {
      const SLOT = 3400, slot = Math.floor(now / SLOT) + 1, h = Math.sin(slot * 12.9898) * 43758.5453;
      return Math.max(60, slot * SLOT + (h - Math.floor(h)) * 1400 - now);
    }
    if (!reduce) (function loop() { setTimeout(() => { if (fig.offsetParent) blink(120); loop(); }, nextBlinkIn(Date.now())); })();
    seg($(".fc-pick", fig), "at", (at) => {
      const next = FOR[at] || "smile";
      if (next === state) return;
      // A change of expression happens behind a 130ms blink, so the face never snaps.
      if (!reduce) { blink(130); setTimeout(() => { state = next; draw(); words(); }, 65); }
      else { state = next; draw(); words(); }
    });
    let raf = 0;
    fig.addEventListener("pointermove", (e) => { gazeAt = [e.clientX, e.clientY]; if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); });
    fig.addEventListener("pointerleave", () => { gazeAt = null; draw(); });
    sizeIn.addEventListener("input", () => { nibW = +sizeIn.value; draw(); words(); });
    draw(); words();
  })();

  /* ================================================================ one set of icons, 2 hands */
  (function icons() {
    const fig = $("#fig-icons");
    if (!fig) return;
    const INK = "#1E2B40", CREAM = "#F6F0E2", MARIGOLD = "#F8A81B";
    // chalk's drawings, on a 24 grid, as drawn: closed outlines, open lines, a hatch where a solid would be, solid dots.
    const D = {
      board: { s: ["M4.2 4.4L19.8 4.2C20.6 4.2 21 4.6 21 5.4L21 14.6C21 15.4 20.6 15.8 19.8 15.8L4.3 16C3.5 16 3.1 15.6 3.1 14.8L3 5.6C3 4.8 3.4 4.4 4.5 4.4"], i: ["M8 16L6.2 20.6", "M16 15.9L17.8 20.5", "M6 12.6C7.4 10.4 8.6 9.4 10 10.6C11.2 11.6 12.2 9 13.6 8.2C15 7.4 16.4 8.6 18 7.2"] },
      learn: { s: ["M12 6.8C9.6 5.2 6.6 4.9 3.4 5.4L3.5 17.8C6.8 17.3 9.6 17.7 12 19.3Z", "M12 6.8C14.4 5.2 17.4 4.9 20.6 5.4L20.4 17.8C17.2 17.3 14.4 17.7 12 19.3Z"], i: ["M6 9.4C7.4 9.1 8.6 9.3 9.7 9.8", "M6 12.4C7.4 12.1 8.6 12.3 9.7 12.8", "M14.3 9.8C15.5 9.3 16.7 9.1 18 9.4"] },
      spatial: { s: ["M4.6 4.7L19.5 4.5C20.5 4.5 20.9 5 20.9 6L21 14.9C21 15.9 20.5 16.3 19.5 16.3L4.6 16.4C3.6 16.4 3.2 15.9 3.2 14.9L3.1 6.1C3.1 5.1 3.6 4.7 4.9 4.7"], h: "M9.6 7.4L15.4 10.4L12.9 11.1L11.8 13.6Z", i: ["M12 16.4L12 19.3", "M8.4 19.7C10.8 19.3 13.2 19.3 15.7 19.7", "M9.6 7.4L15.4 10.4L12.9 11.1L11.8 13.6L9.7 7.6"] },
      cursor: { s: ["M5.2 4.3C4.6 4.1 4.3 4.6 4.5 5.2L9.1 19.1C9.4 20 10.4 20 10.7 19.1L12.6 13.6L18.3 11.9C19.3 11.6 19.3 10.6 18.4 10.2L5.6 4.4"], h: "M5.2 4.3C4.6 4.1 4.3 4.6 4.5 5.2L9.1 19.1C9.4 20 10.4 20 10.7 19.1L12.6 13.6L18.3 11.9C19.3 11.6 19.3 10.6 18.4 10.2Z", i: ["M16.4 15.8L18.4 17.8", "M18.9 14.5L20.5 15", "M15.3 18L15.7 19.8"] },
      step: { s: ["M3.4 20.2L3.5 15.6L8.6 15.5L8.7 10.6L13.6 10.5L13.7 5.5L20.1 5.3C20.5 5.3 20.7 5.5 20.7 5.9L20.6 19.6C20.6 20 20.4 20.2 20 20.2L4.6 20.3"], h: "M13.7 5.5L20.1 5.3L20.6 10.6L13.6 10.5Z", i: ["M13.6 10.5L20.6 10.4"] },
      example: { s: ["M10.4 4.3C13.9 4.3 16.2 6.8 16.2 10.1C16.2 13.5 13.7 15.9 10.3 15.9C6.9 15.9 4.4 13.5 4.4 10.2C4.4 6.8 6.9 4.3 10.9 4.4", "M14.6 15.2L18.4 19.4C18.9 19.9 19.6 19.9 20 19.5C20.4 19.1 20.4 18.4 19.9 17.9L15.7 14.1"], i: ["M7.5 9.4C7.8 8 8.8 7.1 10.1 6.9"] },
      warning: { s: ["M10.9 4.7C11.4 3.8 12.5 3.8 13 4.7L20.6 18.4C21.1 19.3 20.6 20.1 19.6 20.1L4.4 20.2C3.4 20.2 2.9 19.4 3.4 18.5L10.7 5.1"], i: ["M12 9.3L12.1 14"], d: ["M10.9 16.8a1.15 1.15 0 1 0 2.3 0a1.15 1.15 0 1 0 -2.3 0"] },
      insight: { s: ["M12 3.6C15.6 3.6 18 6.1 18 9.3C18 11.6 16.8 13.1 15.6 14.3C15 14.9 14.8 15.5 14.8 16.3L9.2 16.4C9.2 15.6 9 14.9 8.4 14.3C7.2 13.1 6 11.6 6 9.4C6 6.2 8.4 3.6 12.5 3.7"], i: ["M9.4 18.6L14.6 18.5", "M10.5 20.6L13.5 20.5", "M10.2 12.2L11.1 13.2L12 12.2L12.9 13.2L13.8 12.3", "M3.1 4.4L4.5 5.4", "M20.9 4.4L19.5 5.4", "M2.4 10L3.8 10.1"] },
      question: { s: ["M5.4 4.2L18.6 4.1C19.8 4.1 20.5 4.8 20.5 6L20.6 14.1C20.6 15.3 19.9 16 18.7 16L11.2 16.1L7 19.7L7.3 16.1L5.4 16.1C4.2 16.1 3.5 15.4 3.5 14.2L3.4 6.1C3.4 4.9 4.1 4.2 5.8 4.2"], i: ["M9.9 8.1C10.1 6.9 11 6.3 12.1 6.3C13.3 6.3 14.2 7.1 14.1 8.2C14.1 9.2 13.4 9.6 12.6 10.1C12.1 10.4 11.9 10.8 11.9 11.5"], d: ["M10.9 13.5a1.05 1.05 0 1 0 2.1 0a1.05 1.05 0 1 0 -2.1 0"] },
      code: { s: ["M4.8 4.6L19.3 4.4C20.4 4.4 20.9 5 20.9 6.1L21 17.9C21 19 20.5 19.6 19.4 19.6L4.7 19.7C3.6 19.7 3.1 19.1 3.1 18L3 6.3C3 5.2 3.6 4.6 5.2 4.6"], h: "M3 4.7L21 4.5L21 8.2L3 8.3Z", i: ["M3.1 8.3L20.9 8.1", "M9.2 11.1L6.9 13.6L9.3 16", "M14.8 11.1L17.1 13.6L14.7 16", "M12.9 10.7L11.1 16.4"] },
      globe: { s: ["M12.2 3.7C16.8 3.7 20.4 7.4 20.3 12.1C20.2 16.7 16.6 20.3 12 20.3C7.4 20.3 3.7 16.6 3.8 12C3.9 7.4 7.5 3.8 12.6 3.8"], i: ["M3.9 12.1L20.2 12", "M12 3.8C9.4 7 9.4 17.1 12 20.2", "M12.1 3.8C14.7 7 14.6 17.1 12 20.2", "M5.5 7.7C9.4 8.9 14.7 8.9 18.6 7.6", "M5.5 16.4C9.4 15.2 14.7 15.2 18.6 16.5"] },
      clock: { s: ["M12.2 3.7C16.8 3.7 20.4 7.4 20.3 12.1C20.2 16.7 16.6 20.3 12 20.3C7.4 20.3 3.7 16.6 3.8 12C3.9 7.4 7.5 3.8 12.6 3.8"], i: ["M12 7.2L12 12.2L15.4 14.2"] },
    };
    const SET = [["board", "#148F48"], ["learn", "#B6DFE6"], ["spatial", "#E4492A"], ["cursor", "#46B4A6"], ["step", "#148F48"], ["example", "#46B4A6"],
      ["warning", "#E4492A"], ["insight", "#F8A81B"], ["question", "#E86FA0"], ["code", "#8A8BCB"], ["globe", "#B6DFE6"], ["clock", "#F8A81B"]];
    // Diagonal strokes across the 24 box, clipped to whatever they hatch.
    const HATCH = Array.from({ length: 22 }, (_, i) => `M${f(-10 + i * 2.1)} 24L${f(14 + i * 2.1)} 0`).join("");
    // The filters, in each drawing's own units, so a doodle wobbles the same at 20px and at 110px.
    const defs = document.createElement("div");
    defs.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>` +
      `<filter id="dla-wobble" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.32" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="0.55" xChannelSelector="R" yChannelSelector="G"/></filter>` +
      `<filter id="dla-crayon" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="9" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="0.7" xChannelSelector="R" yChannelSelector="G"/></filter>` +
      `</defs></svg>`;
    fig.appendChild(defs.firstChild);
    const grid = $(".ic-grid", fig), sizeIn = $(".ic-size input", fig), px = $(".ic-px", fig), say = $(".ic-say", fig);
    let hand = "tile", size = 56;
    function doodle(id, d, s) {
      const w = 1.8;
      return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none"><g filter="url(#dla-wobble)" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">` +
        (d.h ? `<clipPath id="dla-c-${id}"><path d="${d.h}"/></clipPath><path d="${HATCH}" clip-path="url(#dla-c-${id})" stroke-width="${f(w * 0.55)}"/>` : "") +
        d.s.map((p) => `<path d="${p}"/>`).join("") + (d.i || []).map((p) => `<path d="${p}"/>`).join("") + (d.d || []).map((p) => `<path d="${p}" fill="${INK}"/>`).join("") + `</g></svg>`;
    }
    function tile(id, d, s, colour) {
      // Thin tiles lose the outline: below ~28px the 1.35 stroke renders under a device pixel.
      const line = s < 28 ? 1.7 : 1.35, inner = Math.round(s * 0.74);
      return `<span class="ic-tile" style="width:${s}px;height:${s}px;border-radius:${Math.round(s * 0.24)}px;background:${colour}">` +
        `<svg width="${inner}" height="${inner}" viewBox="0 0 24 24" fill="none" style="overflow:visible"><g filter="url(#dla-crayon)" stroke="${INK}" stroke-width="${line}" stroke-linecap="round" stroke-linejoin="round">` +
        d.s.map((p) => `<path d="${p}" fill="${CREAM}"/>`).join("") +
        (d.h ? `<clipPath id="dla-t-${id}"><path d="${d.h}"/></clipPath><path d="${HATCH}" clip-path="url(#dla-t-${id})" stroke="${MARIGOLD}" stroke-width="0.9"/><path d="${d.h}"/>` : "") +
        (d.i || []).map((p) => `<path d="${p}"/>`).join("") + (d.d || []).map((p) => `<path d="${p}" fill="${INK}"/>`).join("") + `</g></svg></span>`;
    }
    function draw() {
      grid.innerHTML = SET.map(([id, c]) => `<li>${hand === "tile" ? tile(id, D[id], size, c) : doodle(id, D[id], size)}<span class="ic-n">${id}</span></li>`).join("");
      px.textContent = `${size}px`;
      say.innerHTML = hand === "tile"
        ? `Crayon tile at ${size}px: corners ${Math.round(size * 0.24)}, the drawing ${Math.round(size * 0.74)}px, a navy outline of ${size < 28 ? "1.7, thickened because the tile is under 28px" : "1.35"}, paper inside and a marigold hatch.`
        : `Doodle at ${size}px: one navy line at 1.8 in the drawing’s own units, round caps, and a hatch at 0.55 of the line where a solid would be.`;
    }
    seg($(".ic-pick", fig), "ic", (k) => { hand = k; draw(); });
    sizeIn.addEventListener("input", () => { size = +sizeIn.value; draw(); });
    draw();
  })();
})();
