/* Saleena case study: the live figures.
   Each one is ported from the live site's own components, with the site's own
   timings, sizes and colours. */

const S = window.Study || { reduce: matchMedia("(prefers-reduced-motion: reduce)").matches, hover: matchMedia("(hover: hover)").matches, onVisible: (el, a) => a && a(), raf: (fn) => { const f = (t) => { if (fn(t, 1 / 60) !== false) requestAnimationFrame(f); }; requestAnimationFrame(f); } };
const REDUCE = S.reduce;
const NS = "http://www.w3.org/2000/svg";
const DPR = Math.min(2, window.devicePixelRatio || 1); // nothing here draws to a canvas, but keep the cap for any raster work
void DPR;

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const svgEl = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const minus = (s) => String(s).replace("-", "−");
const fmt = (v, d = 1) => minus((Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d));

/* GSAP, pinned, loaded only when a figure that needs it comes near the screen */
let gsapP;
const loadGsap = () => gsapP || (gsapP = new Promise((res, rej) => {
  if (window.gsap) return res(window.gsap);
  const s = document.createElement("script");
  s.src = "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js";
  s.onload = () => res(window.gsap);
  s.onerror = rej;
  document.head.appendChild(s);
}));

/* CSS `ease` is cubic-bezier(0.25, 0.1, 0.25, 1). y for a given x, by bisection. */
const bez = (p1, p2) => (t) => 3 * (1 - t) * (1 - t) * t * p1 + 3 * (1 - t) * t * t * p2 + t * t * t;
const bx = bez(0.25, 0.25), by = bez(0.1, 1);
const cssEase = (x) => {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  let lo = 0, hi = 1, t = x;
  for (let i = 0; i < 24; i++) { t = (lo + hi) / 2; if (bx(t) < x) lo = t; else hi = t; }
  return by(t);
};
/* GSAP power3.out is a quartic: 1 - (1 - p)^4 */
const power3Out = (p) => 1 - Math.pow(1 - clamp(p, 0, 1), 4);

/* keep an SVG sized to its box in real pixels, so text never stretches */
const sized = (svg, h, draw) => {
  let w = 0;
  const go = () => {
    const nw = Math.round(svg.getBoundingClientRect().width);
    if (!nw || nw === w) return;
    w = nw;
    const H = typeof h === "function" ? h(w) : h;
    svg.setAttribute("viewBox", `0 0 ${w} ${H}`);
    svg.setAttribute("height", H);
    draw(w, H);
  };
  new ResizeObserver(go).observe(svg); // fires once on observe, after the figure's code has run
};

/* ======================================================================
   The reveal. Two flags, as on the site: hovered and closed;
   the card shows when hovered && !closed, and the spin pauses while hovered.
   The mouse drives them by hovering; here touch and keyboard drive them too.
   ====================================================================== */
const reveals = new Set();
function makeReveal(item, { onChange } = {}) {
  const thing = $(".sl-thing", item), pill = $(".sl-pill", item);
  const r = { item, hovered: false, closed: false, ptype: "mouse", changedAt: 0, open: false };
  const render = () => {
    const open = r.hovered && !r.closed;
    if (open !== r.open) { r.open = open; r.changedAt = performance.now(); }
    item.classList.toggle("is-hover", r.hovered);
    item.classList.toggle("is-open", open);
    thing.setAttribute("aria-expanded", String(open));
    onChange && onChange(r);
  };
  r.set = (hovered, closed = false) => { r.hovered = hovered; r.closed = closed; render(); };
  r.closeOthers = () => reveals.forEach((o) => { if (o !== r && o.hovered && o.ptype !== "mouse") o.set(false); });
  thing.addEventListener("pointerdown", (e) => { r.ptype = e.pointerType; });
  item.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { r.ptype = "mouse"; r.set(true); } });
  item.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") r.set(false); });
  thing.addEventListener("click", (e) => {
    if (r.ptype === "mouse" && e.detail > 0) return; // a mouse already opened it by hovering
    if (e.detail === 0) r.ptype = "key";
    const open = r.hovered && !r.closed;
    if (!open) r.closeOthers();
    r.set(!open);
  });
  // the pill closes the card
  pill.addEventListener("click", (e) => {
    e.stopPropagation();
    const byMouse = r.ptype === "mouse" && e.detail > 0;
    r.set(byMouse ? r.hovered : false, true);
    if (!byMouse) thing.focus();
  });
  item.addEventListener("keydown", (e) => { if (e.key === "Escape" && r.open) { r.set(false); thing.focus(); } });
  reveals.add(r);
  render();
  return r;
}
// a tap anywhere else puts a tapped card away
document.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "mouse" || (e.target.closest && e.target.closest("[data-keep]"))) return;
  reveals.forEach((r) => { if (r.hovered && r.ptype !== "mouse" && !r.item.contains(e.target)) r.set(false); });
});

/* angle of a CSS rotation animation, read from the animation itself */
const angleOf = (img) => {
  const a = img.getAnimations ? img.getAnimations()[0] : null;
  if (!a || a.currentTime == null) return 0;
  return ((a.currentTime % 8000) / 8000) * 360;
};

/* ======================================================================
   Fig. 1: the field
   ====================================================================== */
(function hero() {
  const fig = $(".sl-hero");
  if (!fig) return;
  const field = $(".sl-field", fig);
  const items = $$(".sl-item", field);
  const record = $(".sl-item--record img", field);
  const out = { angle: $("[data-r=angle]", fig), state: $("[data-r=state]", fig), open: $("[data-r=open]", fig) };
  const play = $(".sl-play", fig);
  const names = { postcard: "postcard", calendar: "calendar", flag: "flag", record: "record", racket: "racket", cutlery: "spoon and fork", croissant: "croissant", drink: "drink" };

  const update = () => {
    const open = items.filter((i) => i.classList.contains("is-open"));
    out.open.textContent = open.length ? `the ${names[open[0].dataset.key]}` : "none";
  };
  const rs = items.map((it) => makeReveal(it, { onChange: update }));
  void rs;

  // keep each card inside the field: the original centres it on the drawing (left 50%)
  const place = () => {
    const fr = field.getBoundingClientRect();
    items.forEach((it) => {
      const card = $(".sl-card", it);
      it.style.setProperty("--dx", "0px");
      const ir = it.getBoundingClientRect();
      const cw = card.offsetWidth, cx = ir.left + ir.width / 2;
      const l = cx - cw / 2, rr = cx + cw / 2;
      const dx = l < fr.left ? fr.left - l : rr > fr.right ? fr.right - rr : 0;
      it.style.setProperty("--dx", `${dx.toFixed(1)}px`);
    });
  };
  new ResizeObserver(place).observe(field);
  document.fonts && document.fonts.ready.then(place);

  // which drawings turn: on the page, the record
  const setMode = (mode) => {
    fig.dataset.mode = mode;
    $$(".tabs button", fig).forEach((b) => b.setAttribute("aria-selected", String(b.dataset.mode === mode)));
    items.forEach((it) => {
      const img = $(".sl-thing img", it);
      const spin = mode === "all" || it.dataset.key === "record";
      if (spin && !img.classList.contains("is-spin")) {
        img.classList.add("is-spin");
        // they all start together, so they turn in step
        const a = img.getAnimations()[0], ra = record.getAnimations()[0];
        if (a && ra && ra.currentTime != null) a.currentTime = ra.currentTime;
      } else if (!spin) img.classList.remove("is-spin");
    });
  };
  $$(".tabs button", fig).forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));
  setMode("published");

  let still = REDUCE;
  fig.classList.toggle("is-still", still);
  if (REDUCE) {
    play.hidden = false;
    play.addEventListener("click", () => {
      still = !still;
      fig.classList.toggle("is-still", still);
      play.textContent = still ? "Play the spin" : "Stop the spin";
    });
  }

  let on = false;
  fig.classList.add("is-idle");
  S.onVisible(fig, () => {
    on = true;
    fig.classList.remove("is-idle");
    S.raf(() => {
      const a = angleOf(record);
      out.angle.textContent = `${Math.round(a)}°`;
      const rec = items.find((i) => i.dataset.key === "record");
      out.state.textContent = still ? "still" : rec.classList.contains("is-hover") ? "paused while you're on it" : "turning";
      return on;
    });
  }, () => { on = false; fig.classList.add("is-idle"); });
})();

/* ======================================================================
   Fig. 5: the language map. Block positions measured on the live page at
   the recording's width; the recording's timeline matched to scroll
   positions frame by frame.
   ====================================================================== */
(function map() {
  const fig = $(".sl-map");
  if (!fig) return;
  const PAGE_H = 13213, VIEW_H = 955, MAX_Y = PAGE_H - VIEW_H; // 12,258
  // [top, height, language, kind]; "hidden" are the reveal cards' captions
  const BLOCKS = [
    [317, 85, "DE", "headline"], [442, 168, "NP", "line"], [665, 26, "EN", "button"],
    [1094, 77, "EN", "heading"], [1191, 126, "EN", "paragraph"],
    [2612, 69, "EN", "hidden"], [2695, 46, "EN", "hidden"], [3308, 46, "EN", "hidden"], [3685, 46, "EN", "hidden"],
    [3941, 46, "EN", "hidden"], [4294, 23, "EN", "hidden"], [4772, 46, "EN", "hidden"], [5136, 46, "EN", "hidden"],
    [5708, 30, "EN", "line"], [6139, 120, "EN", "heading"], [6360, 540, "EN", "paragraph"],
    [7080, 150, "EN", "heading"], [7248, 42, "EN", "line"], [9431, 151, "EN", "heading"],
    [10957, 172, "DE", "line"], [11497, 360, "EN", "line"], [12420, 120, "EN", "heading"], [12610, 60, "DE", "paragraph"],
  ];
  // [centre y, d = drawing | p = photograph, r = opens a card]
  const PICS = [[196,"p"],[253,"d"],[421,"d"],[526,"d"],[619,"d"],[870,"d"],[954,"d"],[2016,"p"],[2500,"dr"],[2470,"pr"],[3115,"dr"],[3542,"dr"],[3569,"dr"],[3780,"dr"],[4144,"dr"],[4587,"dr"],[4955,"dr"],[5233,"d"],[5447,"d"],[6349,"p"],[7425,"d"],[7657,"p"],[7728,"p"],[8012,"p"],[8340,"p"],[8364,"p"],[8878,"p"],[9008,"p"],[9341,"d"],[9524,"d"],[9573,"d"],[10057,"p"],[9758,"d"],[10406,"d"],[10432,"d"],[10921,"d"],[11870,"d"],[12299,"d"],[12308,"d"],[12980,"d"],[13126,"d"],[13138,"d"]];
  // recording time (s) → scroll top (px), from matching each quarter second of the recording to the page
  const T2Y = [[0,0],[2.5,21],[2.75,218],[3,324],[3.25,500],[3.5,755],[3.75,814],[4,1011],[4.25,1128],[4.5,1276],[5,1441],[5.25,1628],[5.5,1872],[5.75,1925],[6,2101],[6.25,2229],[7.5,2229],[7.75,2564],[8,2606],[8.25,2675],[8.5,2888],[8.75,2888],[9,3096],[9.25,3681],[9.5,3830],[9.75,4239],[10,4404],[10.25,4744],[10.5,5069],[10.75,5133],[11,5388],[11.25,5489],[11.5,5723],[11.75,6074],[12,6154],[12.25,6510],[12.5,6760],[12.75,6920],[13,7218],[15.25,7228],[15.5,7351],[15.75,7994],[16,8223],[16.25,8531],[16.5,8803],[16.75,8872],[17,9329],[17.25,9462],[17.75,9499],[18,9287],[18.5,9170],[18.75,9414],[19,9552],[19.25,9824],[19.5,10127],[19.75,10201],[20,10526],[20.25,10616],[20.5,11106],[20.75,11318],[21,11462],[21.25,11925],[21.5,12068],[22,12249],[23.2,12249]];
  const yAt = (t) => {
    for (let i = 1; i < T2Y.length; i++) {
      const [t1, y1] = T2Y[i];
      if (t <= t1) { const [t0, y0] = T2Y[i - 1]; return y0 + (y1 - y0) * ((t - t0) / (t1 - t0 || 1)); }
    }
    return T2Y[T2Y.length - 1][1];
  };
  const tAt = (y) => {
    for (let i = 1; i < T2Y.length; i++) {
      const [t0, y0] = T2Y[i - 1], [t1, y1] = T2Y[i];
      if (y1 >= y && y1 > y0) return t0 + (t1 - t0) * clamp((y - y0) / (y1 - y0), 0, 1);
      if (y1 >= y && y1 === y0) return t0;
    }
    return 22;
  };
  const LANG = { DE: "German", NP: "Nepali", EN: "English" };
  const onScreen = (y) => {
    const s = new Set(BLOCKS.filter((b) => b[3] !== "hidden" && b[0] < y + VIEW_H && b[0] + b[1] > y).map((b) => b[2]));
    const l = ["DE", "NP", "EN"].filter((k) => s.has(k)).map((k) => LANG[k]);
    return l.length ? l.join(" · ") : "pictures only";
  };

  const svg = $(".sl-map-svg", fig);
  const frame = $(".sl-map-frame", fig);
  const playBtn = $(".sl-map-play", fig);
  const out = { y: $("[data-m=y]", fig), lang: $("[data-m=lang]", fig), t: $("[data-m=t]", fig) };
  // it opens at 10 s, the stretch of drawings, matching the still in the HTML
  let geo = null, win = null, cur = 4404, dragging = false;

  sized(svg, (w) => (w < 560 ? 150 : 160), (W, H) => {
    svg.textContent = "";
    const narrow = W < 560;
    const L = narrow ? 58 : 74, R = 6, top = 34, lane = 24;
    const x0 = L, pw = W - L - R;
    const X = (y) => x0 + (y / PAGE_H) * pw;
    const lanes = ["DE", "NP", "EN", "pic"];
    const names = { DE: "German", NP: "Nepali", EN: "English", pic: "Pictures" };
    const laneY = (k) => top + lanes.indexOf(k) * lane + lane / 2;
    lanes.forEach((k) => {
      svgEl("line", { x1: x0, x2: x0 + pw, y1: laneY(k), y2: laneY(k), class: "ax" }, svg);
      svgEl("text", { x: 0, y: laneY(k) + 4, class: "lane" }, svg).textContent = names[k];
    });
    BLOCKS.forEach(([y, h, lang, kind]) => {
      const w = Math.max(2.5, (h / PAGE_H) * pw);
      svgEl("rect", { x: X(y), y: laneY(lang) - 6, width: w, height: 12, class: kind === "hidden" ? "bar-hidden" : `bar-${lang}` }, svg);
    });
    PICS.forEach(([y, t]) => {
      const cx = X(y), cy = laneY("pic");
      if (t[0] === "p") svgEl("rect", { x: cx - 3, y: cy - 3, width: 6, height: 6, class: "pic-photo" }, svg);
      else svgEl("circle", { cx, cy, r: 3, class: "pic-draw" }, svg);
      if (t[1] === "r") svgEl("circle", { cx, cy, r: 6, class: "pic-ring" }, svg);
    });
    // the one line of her page reproduced here is the public headline
    const hl = svgEl("text", { x: X(317), y: 16, class: "hl-de", lang: "de" }, svg);
    hl.textContent = "Für die süßeste Frau, die ich kenne.";
    svgEl("line", { x1: X(317) + 1, x2: X(317) + 1, y1: 21, y2: laneY("DE") - 7, class: "ax-ink" }, svg);
    if (!narrow) {
      const g1 = svgEl("text", { x: X(10957), y: 16, class: "ann", "text-anchor": "end" }, svg);
      g1.textContent = "German again";
      svgEl("line", { x1: X(10957) + 1, x2: X(10957) + 1, y1: 21, y2: laneY("DE") - 7, class: "ax-ink" }, svg);
      svgEl("line", { x1: X(12610) + 1, x2: X(10957) + 1, y1: 21, y2: 21, class: "ax-ink" }, svg);
      svgEl("line", { x1: X(12610) + 1, x2: X(12610) + 1, y1: 21, y2: laneY("DE") - 7, class: "ax-ink" }, svg);
    }
    const axY = top + lanes.length * lane + 8;
    const ticks = narrow ? [0, 6000, 12000] : [0, 2000, 4000, 6000, 8000, 10000, 12000];
    ticks.forEach((v) => {
      svgEl("line", { x1: X(v), x2: X(v), y1: axY - 4, y2: axY, class: "ax-ink" }, svg);
      svgEl("text", { x: X(v), y: axY + 13, class: "tick", "text-anchor": v === 0 ? "start" : "middle" }, svg).textContent = v === 0 ? "0 px" : v.toLocaleString("en-GB");
    });
    svgEl("text", { x: x0 + pw, y: axY + 13, class: "tick", "text-anchor": "end" }, svg).textContent = narrow ? "" : "13,213";
    win = svgEl("rect", { x: X(0), y: top - 3, width: (VIEW_H / PAGE_H) * pw, height: lanes.length * lane + 6, class: "win" }, svg);
    geo = { X, x0, pw };
    show(cur);
  });

  const show = (y) => {
    cur = y;
    if (win && geo) win.setAttribute("x", geo.X(y));
    out.y.textContent = Math.round(y).toLocaleString("en-GB");
    const l = onScreen(y);
    out.lang.textContent = l;
    svg.setAttribute("aria-valuenow", String(Math.round(y)));
    svg.setAttribute("aria-valuetext", `${Math.round(y).toLocaleString("en-GB")} pixels down, ${l} on screen`);
  };
  const showT = (t) => { out.t.textContent = `0:${t.toFixed(1).padStart(4, "0")}`; };

  // The recording, as 93 still frames, one every 0.25 s.
  // Stills scrub instantly and never stall on a seek.
  const FPS = 4, NF = 93, DUR = 23.2;
  const url = (i) => `saleena/rec/${String(i).padStart(3, "0")}.webp`;
  let shown = 40, loaded = false, t = 10, playing = false;
  const preload = () => {
    if (loaded) return;
    loaded = true;
    let next = 0;
    const one = () => { if (next >= NF) return; const im = new Image(); im.onload = im.onerror = one; im.src = url(next++); };
    for (let k = 0; k < 4; k++) one();
  };
  const showFrame = (tt) => {
    const i = clamp(Math.round(tt * FPS), 0, NF - 1);
    if (i !== shown) { shown = i; frame.src = url(i); }
  };
  const seekY = (y) => {
    y = clamp(y, 0, MAX_Y);
    show(y);
    t = tAt(y);
    showT(t);
    showFrame(t);
  };
  const yFromEvent = (e) => {
    const r = svg.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * parseFloat(svg.getAttribute("viewBox").split(" ")[2]);
    return ((x - geo.x0) / geo.pw) * PAGE_H - VIEW_H / 2;
  };
  const setBtn = () => { playBtn.textContent = playing ? "Pause" : "Play"; };
  let held = false; // the reader stopped it, so scrolling back doesn't restart it
  const stopPlay = () => { playing = false; setBtn(); };
  svg.addEventListener("pointerdown", (e) => {
    if (!geo) return;
    dragging = true; held = true; svg.setPointerCapture(e.pointerId);
    stopPlay();
    seekY(yFromEvent(e));
  });
  svg.addEventListener("pointermove", (e) => { if (dragging) seekY(yFromEvent(e)); });
  const end = () => { dragging = false; };
  svg.addEventListener("pointerup", end);
  svg.addEventListener("pointercancel", end);
  svg.addEventListener("keydown", (e) => {
    const step = { ArrowRight: 250, ArrowDown: 250, ArrowLeft: -250, ArrowUp: -250, PageDown: VIEW_H, PageUp: -VIEW_H }[e.key];
    const go = (y) => { e.preventDefault(); held = true; stopPlay(); seekY(y); };
    if (step != null) go(cur + step);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(MAX_Y);
  });

  let on = false;
  const loop = () => S.raf((now, dt) => {
    if (playing && !dragging) {
      t += dt;
      if (t > DUR) t = 0;
      show(yAt(t)); showT(t); showFrame(t);
    }
    return on;
  });
  playBtn.addEventListener("click", () => {
    preload();
    playing = !playing;
    held = !playing;
    if (playing && t >= DUR - 0.3) t = 0;
    setBtn();
  });
  S.onVisible(fig, () => {
    on = true;
    preload();
    if (!REDUCE && !held) playing = true;
    setBtn();
    loop();
  }, () => { on = false; playing = false; setBtn(); });
  setBtn();
})();

/* ======================================================================
   Fig. 8: one reveal, taken apart
   ====================================================================== */
(function anatomy() {
  const fig = $(".sl-anat");
  if (!fig) return;
  const item = $(".sl-item", fig);
  const img = $(".sl-thing img", item);
  const card = $(".sl-card", item);
  img.classList.add("is-spin");
  let dur = 220;
  let flip = null; // {at, open}
  const openBtn = $(".sl-anat-open", fig);
  const r = makeReveal(item, { onChange: (st) => {
    flip = { at: st.changedAt, open: st.open };
    openBtn.textContent = st.open ? "Close the card" : "Open the card";
  } });
  openBtn.addEventListener("click", () => { r.ptype = "key"; r.set(!r.open); });
  $$("[data-slow]", fig).forEach((b) => b.addEventListener("click", () => {
    dur = 220 * +b.dataset.slow;
    item.style.setProperty("--sl-dur", `${dur}ms`);
    $$("[data-slow]", fig).forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
    $("[data-a=dur]", fig).textContent = `${dur.toLocaleString("en-GB")} ms`;
  }));
  const out = { angle: $("[data-a=angle]", fig), op: $("[data-a=op]", fig), ty: $("[data-a=ty]", fig) };

  /* the spin plot: angle over the last 12 seconds */
  const spinSvg = $(".sl-plot-spin", fig);
  let sp = null;
  const SPAN = 12;
  sized(spinSvg, 150, (W, H) => {
    spinSvg.textContent = "";
    const L = 40, R = 52, T = 26, B = 22, pw = W - L - R, ph = H - T - B;
    svgEl("text", { x: 0, y: 13, class: "ttl" }, spinSvg).textContent = "The spin: rotate 0° → 360°, 8 s, linear";
    [0, 180, 360].forEach((v) => {
      const y = T + ph - (v / 360) * ph;
      svgEl("line", { x1: L, x2: L + pw, y1: y, y2: y, class: "ax" }, spinSvg);
      svgEl("text", { x: L - 6, y: y + 4, class: "tick", "text-anchor": "end" }, spinSvg).textContent = `${v}°`;
    });
    svgEl("text", { x: L, y: H - 4, class: "tick" }, spinSvg).textContent = `−${SPAN} s`;
    svgEl("text", { x: L + pw, y: H - 4, class: "tick", "text-anchor": "end" }, spinSvg).textContent = "now";
    const path = svgEl("path", { class: "live-line", d: "" }, spinSvg);
    const dot = svgEl("circle", { r: 4, class: "dot", cx: L + pw, cy: T + ph }, spinSvg);
    const val = svgEl("text", { x: L + pw + 8, y: T + ph + 4, class: "val" }, spinSvg);
    sp = { L, T, pw, ph, path, dot, val };
  });
  const buf = [];

  /* the card plot: 220 ms on the standard ease, opening solid, closing dashed */
  const cardSvg = $(".sl-plot-card", fig);
  let cp = null;
  sized(cardSvg, 198, (W, H) => {
    cardSvg.textContent = "";
    const L = 40, R = 52, T = 26, B = 44, pw = W - L - R, ph = H - T - B;
    svgEl("text", { x: 0, y: 13, class: "ttl" }, cardSvg).textContent = "The card: opacity and lift share one ease curve";
    svgEl("line", { x1: L, x2: L + pw, y1: T + ph, y2: T + ph, class: "ax" }, cardSvg);
    svgEl("line", { x1: L, x2: L + pw, y1: T, y2: T, class: "ax" }, cardSvg);
    svgEl("text", { x: L - 6, y: T + 4, class: "tick", "text-anchor": "end" }, cardSvg).textContent = "1";
    svgEl("text", { x: L - 6, y: T + ph + 4, class: "tick", "text-anchor": "end" }, cardSvg).textContent = "0";
    svgEl("text", { x: L, y: T + ph + 16, class: "tick" }, cardSvg).textContent = "0 ms";
    const tEnd = svgEl("text", { x: L + pw, y: T + ph + 16, class: "tick", "text-anchor": "end" }, cardSvg);
    const curve = (f) => { let d = ""; for (let i = 0; i <= 60; i++) { const p = i / 60; d += `${i ? "L" : "M"}${(L + p * pw).toFixed(1)} ${(T + ph - f(p) * ph).toFixed(1)}`; } return d; };
    svgEl("path", { d: curve((p) => cssEase(p)), class: "curve" }, cardSvg);           // opacity, opening
    svgEl("path", { d: curve((p) => 1 - cssEase(p)), class: "curve-2" }, cardSvg);     // opacity, closing
    svgEl("text", { x: L + pw + 12, y: T + 4, class: "tick" }, cardSvg).textContent = "open";
    svgEl("text", { x: L + pw + 12, y: T + ph + 4, class: "tick" }, cardSvg).textContent = "closed";
    // label each curve just off it, at 62% of the way through
    const e62 = cssEase(0.62);
    svgEl("text", { x: L + pw * 0.62 + 4, y: T + ph - e62 * ph + 18, class: "ann" }, cardSvg).textContent = "opening";
    svgEl("text", { x: L + pw * 0.62 + 4, y: T + ph - (1 - e62) * ph - 8, class: "ann" }, cardSvg).textContent = "closing";
    // lift as an ink ring, opacity as the pink dot inside it: they share the curve, so they sit together
    const dTy = svgEl("circle", { r: 7.5, class: "ring-ink", cx: L, cy: T + ph }, cardSvg);
    const dOp = svgEl("circle", { r: 4, class: "dot", cx: L, cy: T + ph }, cardSvg);
    const lg = svgEl("g", { transform: `translate(${L + 4} ${H - 6})` }, cardSvg);
    svgEl("circle", { r: 4, cx: 4, cy: 0, class: "dot" }, lg);
    svgEl("text", { x: 13, y: 4, class: "tick" }, lg).textContent = "opacity";
    svgEl("circle", { r: 6, cx: 82, cy: 0, class: "ring-ink" }, lg);
    svgEl("text", { x: 93, y: 4, class: "tick" }, lg).textContent = "lift, 8 → 0 px";
    cp = { L, T, pw, ph, dOp, dTy, tEnd };
  });

  let on = false;
  if (REDUCE) {
    fig.classList.add("is-still");
    const pb = $(".sl-anat-play", fig);
    pb.hidden = false;
    pb.addEventListener("click", () => {
      const st = fig.classList.toggle("is-still");
      pb.textContent = st ? "Play the spin" : "Stop the spin";
    });
  }
  fig.classList.add("is-idle");
  S.onVisible(fig, () => {
    on = true;
    fig.classList.remove("is-idle");
    S.raf(() => {
      const now = performance.now() / 1000;
      const a = angleOf(img);
      buf.push([now, a]);
      while (buf.length && buf[0][0] < now - SPAN) buf.shift();
      out.angle.textContent = `${Math.round(a)}°`;
      if (sp) {
        let d = "", prev = null;
        for (const [t, ang] of buf) {
          const x = sp.L + sp.pw * (1 - (now - t) / SPAN), y = sp.T + sp.ph - (ang / 360) * sp.ph;
          d += `${!prev || ang < prev - 180 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
          prev = ang;
        }
        sp.path.setAttribute("d", d);
        const y = sp.T + sp.ph - (a / 360) * sp.ph;
        sp.dot.setAttribute("cy", y.toFixed(1));
        sp.val.setAttribute("y", (y + 4).toFixed(1));
        sp.val.textContent = `${Math.round(a)}°`;
      }
      // the card's real computed values, as the browser runs the transition
      const cs = getComputedStyle(card);
      const op = parseFloat(cs.opacity);
      const ty = cs.transform && cs.transform !== "none" ? new DOMMatrixReadOnly(cs.transform).m42 : 0;
      out.op.textContent = op.toFixed(2);
      out.ty.textContent = `${ty.toFixed(1)} px`;
      if (cp) {
        cp.tEnd.textContent = `${dur.toLocaleString("en-GB")} ms`;
        const p = flip ? clamp((performance.now() - flip.at) / dur, 0, 1) : 1;
        const x = cp.L + p * cp.pw;
        cp.dOp.setAttribute("cx", x.toFixed(1));
        cp.dOp.setAttribute("cy", (cp.T + cp.ph - op * cp.ph).toFixed(1));
        cp.dTy.setAttribute("cx", x.toFixed(1));
        cp.dTy.setAttribute("cy", (cp.T + cp.ph - (1 - ty / 8) * cp.ph).toFixed(1));
      }
      return on;
    });
  }, () => { on = false; fig.classList.add("is-idle"); });
})();

/* ======================================================================
   Fig. 7: the phone note. Messages, timing and type are the site's.
   ====================================================================== */
(function gate() {
  const fig = $(".sl-gate");
  if (!fig) return;
  // the 3 messages, as on the site
  const LANGS = [
    { code: "EN", flag: "🇬🇧", text: "This little corner of the internet was made for a bigger screen. Please open it on a laptop or desktop for the full experience." },
    { code: "DE", flag: "🇩🇪", text: "Diese kleine Ecke des Internets wurde für einen größeren Bildschirm gemacht. Bitte öffne sie auf einem Laptop oder Desktop, um das volle Erlebnis zu genießen." },
    { code: "NP", flag: "🇳🇵", text: "इन्टरनेटको यो सानो कुनो ठूलो स्क्रिनको लागि बनाइएको हो। पूर्ण अनुभवका लागि कृपया यसलाई ल्यापटप वा डेस्कटपमा खोल्नुहोस्।" },
  ];
  const DUR = 0.7, STAGGER = 0.025, Y0 = 28; // duration .7, stagger .025, yOffset 28, ease power3.out
  const MAXW = Math.max(...LANGS.map((l) => l.text.split(" ").length));
  const wrap = $(".sl-phone-wrap", fig), phone = $(".sl-phone", fig);
  const words = $(".sl-words", fig), btn = $(".sl-lang", fig);
  const svg = $(".sl-plot-gate", fig);
  const out = { code: $("[data-g=code]", fig), n: $("[data-g=n]", fig), total: $("[data-g=total]", fig), t: $("[data-g=t]", fig) };
  let idx = 0, inner = [], tween = null, ts = 1, clock = 0, running = false, gsap = null;

  // scale the 390 x 844 phone to fit
  const fit = () => {
    const canvas = $(".sl-gate-canvas", fig);
    const cw = canvas.getBoundingClientRect().width;
    const oneCol = getComputedStyle(canvas).gridTemplateColumns.split(" ").length < 2;
    const availW = oneCol ? cw : Math.min(420, cw * 0.46);
    const s = Math.min(1, availW / 390, (window.innerHeight * 0.84) / 844, oneCol ? 0.86 : 1);
    phone.style.setProperty("--s", s.toFixed(4));
    wrap.style.width = `${Math.floor(390 * s)}px`;
    wrap.style.height = `${Math.floor(844 * s)}px`;
  };
  new ResizeObserver(fit).observe($(".sl-gate-canvas", fig));
  window.addEventListener("resize", fit);

  // split on spaces; each word in an overflow-hidden span
  const build = () => {
    const L = LANGS[idx];
    words.lang = { EN: "en", DE: "de", NP: "ne" }[L.code];
    words.innerHTML = "";
    inner = L.text.split(" ").filter(Boolean).map((w) => {
      const o = document.createElement("span"), i = document.createElement("span");
      i.textContent = w;
      o.appendChild(i); words.appendChild(o);
      return i;
    });
    $(".sl-flag", btn).textContent = L.flag;
    $(".sl-code", btn).textContent = L.code;
    btn.setAttribute("aria-label", `Language: ${L.code}. Change language`);
    const n = inner.length;
    out.code.textContent = L.code;
    out.n.textContent = String(n);
    out.total.textContent = `${(DUR + STAGGER * (n - 1)).toFixed(3)} s`;
    drawStatic();
  };

  // set every word 28 px down and clear, then bring them up with the stagger
  const animate = () => {
    if (!gsap) return;
    gsap.killTweensOf(inner);
    gsap.set(inner, { y: Y0, opacity: 0 });
    tween = gsap.to(inner, { y: 0, opacity: 1, duration: DUR, stagger: STAGGER, ease: "power3.out", clearProps: "transform,opacity" });
    tween.timeScale(ts);
    clock = 0; running = true;
    S.raf((t, dt) => {
      clock += dt * ts;
      drawLive();
      if (clock > DUR + STAGGER * (inner.length - 1) + 0.05) { running = false; drawLive(); return false; }
      return true;
    });
  };

  // the pill steps to the next language
  btn.addEventListener("click", () => {
    idx = (idx + 1) % LANGS.length;
    build();
    if (!REDUCE) animate(); else { clock = 99; drawLive(); }
  });
  $(".sl-gate-replay", fig).addEventListener("click", () => {
    loadGsap().then((g) => { gsap = g; animate(); }).catch(() => {});
  });
  $$("[data-ts]", fig).forEach((b) => b.addEventListener("click", () => {
    ts = +b.dataset.ts;
    if (tween) tween.timeScale(ts);
    $$("[data-ts]", fig).forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
  }));
  if (REDUCE) { $(".sl-gate-replay", fig).textContent = "Play"; clock = 99; }

  /* the timing diagram */
  let G = null;
  sized(svg, () => 150 + 22 + MAXW * 11 + 30, (W, H) => {
    svg.textContent = "";
    const L = W < 420 ? 78 : 92, R = 12;
    const pw = W - L - R;
    // the curve: one word's offset over its 0.7 s
    const cT = 22, cH = 104;
    svgEl("text", { x: 0, y: 12, class: "ttl" }, svg).textContent = "One word: y 28 → 0 px, power3.out, 0.7 s";
    svgEl("line", { x1: L, x2: L + pw, y1: cT + cH, y2: cT + cH, class: "ax" }, svg);
    svgEl("line", { x1: L, x2: L + pw, y1: cT, y2: cT, class: "ax" }, svg);
    svgEl("text", { x: L - 8, y: cT + cH + 4, class: "tick", "text-anchor": "end" }, svg).textContent = "28 px";
    svgEl("text", { x: L - 8, y: cT + 4, class: "tick", "text-anchor": "end" }, svg).textContent = "0";
    let d = "";
    for (let i = 0; i <= 70; i++) { const p = i / 70; d += `${i ? "L" : "M"}${(L + p * pw).toFixed(1)} ${(cT + cH - power3Out(p) * cH).toFixed(1)}`; }
    svgEl("path", { d, class: "curve" }, svg);
    svgEl("text", { x: L, y: cT + cH + 16, class: "tick" }, svg).textContent = "0 s";
    svgEl("text", { x: L + pw, y: cT + cH + 16, class: "tick", "text-anchor": "end" }, svg).textContent = "0.7 s";
    const dots = svgEl("g", {}, svg);
    // the bars: each word's start and its 0.7 s
    const gT = cT + cH + 46;
    svgEl("text", { x: 0, y: gT - 12, class: "ttl" }, svg).textContent = "Every word: starts 0.025 s after the last";
    const maxT = DUR + STAGGER * (MAXW - 1);
    const X = (t) => L + (t / maxT) * pw;
    const axY = gT + MAXW * 11 + 6;
    [0, 0.25, 0.5, 0.75, 1, 1.25].forEach((v) => {
      if (v > maxT) return;
      svgEl("line", { x1: X(v), x2: X(v), y1: gT - 4, y2: axY, class: "ax" }, svg);
      svgEl("text", { x: X(v), y: axY + 13, class: "tick", "text-anchor": v === 0 ? "start" : "middle" }, svg).textContent = `${v} s`;
    });
    const rows = svgEl("g", {}, svg);
    const head = svgEl("line", { x1: X(0), x2: X(0), y1: gT - 6, y2: axY, class: "live-line" }, svg);
    G = { L, pw, cT, cH, gT, X, rows, dots, head, rowEls: [] };
    drawStatic();
  });

  function drawStatic() {
    if (!G) return;
    G.rows.textContent = "";
    G.dots.textContent = "";
    G.rowEls = inner.map((w, i) => {
      const y = G.gT + i * 11;
      const lab = svgEl("text", { x: G.L - 8, y: y + 8, class: "word", "text-anchor": "end" }, G.rows);
      lab.textContent = w.textContent.length > 12 ? w.textContent.slice(0, 11) + "…" : w.textContent;
      const x0 = G.X(i * STAGGER), x1 = G.X(i * STAGGER + DUR);
      svgEl("rect", { x: x0, y: y + 1, width: x1 - x0, height: 8, class: "bar-bg" }, G.rows);
      const fill = svgEl("rect", { x: x0, y: y + 1, width: 0, height: 8, class: "bar-fill" }, G.rows);
      const dot = svgEl("circle", { r: 3, class: "dot", cx: G.L, cy: G.cT + G.cH, opacity: 0 }, G.dots);
      return { fill, dot, x0, x1 };
    });
    drawLive();
  }
  function drawLive() {
    if (!G) return;
    const n = inner.length;
    const t = running ? clock : (clock === 0 ? 0 : 99);
    out.t.textContent = `${Math.min(t, DUR + STAGGER * (n - 1)).toFixed(3)} s`;
    G.head.setAttribute("x1", G.X(Math.min(t, DUR + STAGGER * (MAXW - 1))));
    G.head.setAttribute("x2", G.X(Math.min(t, DUR + STAGGER * (MAXW - 1))));
    G.rowEls.forEach((r, i) => {
      const p = clamp((t - i * STAGGER) / DUR, 0, 1);
      r.fill.setAttribute("width", ((r.x1 - r.x0) * p).toFixed(1));
      // the word's real offset, read back from GSAP while it runs
      const y = running && gsap ? +gsap.getProperty(inner[i], "y") : (p >= 1 || !running ? 0 : Y0);
      const inFlight = running && p > 0 && p < 1;
      r.dot.setAttribute("opacity", inFlight ? 1 : 0);
      r.dot.setAttribute("cx", (G.L + p * G.pw).toFixed(1));
      r.dot.setAttribute("cy", (G.cT + G.cH - (1 - y / Y0) * G.cH).toFixed(1));
    });
  }

  build();
  fig.classList.add("is-idle");
  if (REDUCE) fig.classList.add("is-still");
  let mounted = false;
  S.onVisible(fig, () => {
    fig.classList.remove("is-idle");
    fit();
    loadGsap().then((g) => {
      gsap = g;
      if (!mounted && !REDUCE) { mounted = true; animate(); } // it plays once on arrival
    }).catch(() => {});
  }, () => { fig.classList.add("is-idle"); });
})();

/* ======================================================================
   Fig. 11: the image effect, ported. The numbers are the page's where it sets
   them (tilt 14, perspective 1200, zoom 1.04, duration 0.55, glare off) and the
   component's own defaults for the modes the page doesn't use.
   ====================================================================== */
(function effect() {
  const fig = $(".sl-fx");
  if (!fig) return;
  const P = {
    perspective: 1200, duration: 0.55, hoverZoom: 1.04, tiltAmount: 14, depthAmount: 80, skewAmount: 10,
    flipDirection: "Y", distortAmount: 45, distortFrequency: 0.03, floatDistance: 18, glareOpacity: 0.4,
    showGlare: false, gooeyStrength: 18, gooeyBlur: 14, gooeyOpacity: 0.7,
  };
  const A = $(".sl-fx-obj", fig), j = $(".sl-fx-img", fig), M = $(".sl-fx-glare", fig);
  const [te, ne, Pb] = $$(".sl-fx-goo i", fig); // the 3 blobs: 42%, 32% and 24% of the box
  const N = $("#sl-fx-distort feTurbulence"), ee = $("#sl-fx-distort feDisplacementMap");
  const readout = $(".sl-fx-read", fig);
  const glareBtn = $(".sl-fx-glare-t", fig), sweepBtn = $(".sl-fx-sweep", fig);
  let effect = "Tilt", gsap = null, inside = false, last = { x: 0.5, y: 0.5 };

  const reset = () => {
    if (!gsap) return;
    const f = P.duration, u = P.perspective;
    gsap.to(j, { rotateX: 0, rotateY: 0, rotateZ: 0, x: 0, y: 0, z: 0, skewX: 0, skewY: 0, scale: 1, duration: f, ease: "power3.out", transformPerspective: u, transformOrigin: "center center" });
    gsap.to(M, { opacity: 0, x: 0, y: 0, duration: f, ease: "power3.out" });
    gsap.to(ee, { attr: { scale: 0 }, duration: f, ease: "power3.out" });
    gsap.to(N, { attr: { baseFrequency: 0.003 }, duration: f, ease: "power3.out" });
    gsap.to([te, ne, Pb], { opacity: 0, scale: 0.6, x: 0, y: 0, duration: f, ease: "power3.out" });
  };
  const move = (n, r) => { // n and r are fractions of the box
    if (!gsap) return;
    last = { x: n, y: r };
    const t = A.getBoundingClientRect();
    const a = (r - 0.5) * -2, o = (n - 0.5) * 2, s = (n - 0.5) * 2, c = (r - 0.5) * 2;
    const i = effect, v = P.tiltAmount, g = P.hoverZoom, u = P.perspective;
    if (P.showGlare && i !== "Distort" && i !== "Gooey") gsap.to(M, { opacity: P.glareOpacity, x: s * 24, y: c * 24, duration: 0.25, ease: "power2.out" });
    if (i === "Tilt") gsap.to(j, { rotateX: a * v, rotateY: o * v, scale: g, duration: 0.25, ease: "power2.out", transformPerspective: u, transformOrigin: "center center" });
    if (i === "Depth") gsap.to(j, { rotateX: a * v * 0.7, rotateY: o * v * 0.7, z: P.depthAmount, scale: g, duration: 0.3, ease: "power2.out", transformPerspective: u, transformOrigin: "center center" });
    if (i === "Skew") gsap.to(j, { rotateY: v * 0.4 * o, skewX: s * P.skewAmount, skewY: P.skewAmount * 0.35 * c, scale: g, duration: 0.25, ease: "power2.out", transformPerspective: u, transformOrigin: "center center" });
    if (i === "Float") gsap.to(j, { x: s * P.floatDistance, y: c * P.floatDistance, rotateX: v * 0.35 * a, rotateY: v * 0.35 * o, scale: g, duration: 0.3, ease: "power2.out", transformPerspective: u, transformOrigin: "center center" });
    if (i === "Gooey") {
      // 3 blobs chase the pointer at 3 speeds; the filter melts them together
      const e = n * t.width, y = r * t.height, k = P.gooeyOpacity;
      gsap.to(te, { x: e - t.width * 0.35, y: y - t.height * 0.35, opacity: k, scale: 1, duration: 0.22, ease: "power2.out" });
      gsap.to(ne, { x: e - t.width * 0.5, y: y - t.height * 0.5, opacity: k * 0.9, scale: 1.1, duration: 0.3, ease: "power2.out" });
      gsap.to(Pb, { x: e - t.width * 0.42, y: y - t.height * 0.42, opacity: k * 0.8, scale: 0.95, duration: 0.4, ease: "power2.out" });
      gsap.to(j, { scale: g, duration: 0.25, ease: "power2.out" });
    }
  };
  const enter = () => {
    if (!gsap) return;
    inside = true;
    const i = effect, g = P.hoverZoom, f = P.duration, u = P.perspective;
    if (i === "Flip") gsap.to(j, { rotateY: P.flipDirection === "Y" ? 180 : 0, rotateX: P.flipDirection === "X" ? 180 : 0, scale: g, duration: f, ease: "power3.out", transformPerspective: u, transformOrigin: "center center" });
    if (i === "Distort") { gsap.to(j, { scale: g, duration: f, ease: "power3.out" }); gsap.to(ee, { attr: { scale: P.distortAmount }, duration: f, ease: "power3.out" }); gsap.to(N, { attr: { baseFrequency: P.distortFrequency }, duration: f, ease: "power3.out" }); }
    if (i === "Gooey") gsap.to([te, ne, Pb], { opacity: P.gooeyOpacity, scale: 1, duration: 0.25, ease: "power2.out" });
    if (P.showGlare && i !== "Distort" && i !== "Gooey") gsap.to(M, { opacity: P.glareOpacity, duration: 0.25, ease: "power2.out" });
  };
  const leave = () => { inside = false; reset(); };

  const frac = (e) => { const t = A.getBoundingClientRect(); return [clamp((e.clientX - t.left) / t.width, 0, 1), clamp((e.clientY - t.top) / t.height, 0, 1)]; };
  let pressed = false;
  A.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { enter(); move(...frac(e)); } });
  A.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" || pressed) move(...frac(e)); });
  A.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") leave(); });
  A.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") { pressed = true; A.setPointerCapture(e.pointerId); enter(); move(...frac(e)); } });
  const up = (e) => { if (e.pointerType !== "mouse" && pressed) { pressed = false; leave(); } };
  A.addEventListener("pointerup", up);
  A.addEventListener("pointercancel", up);
  A.addEventListener("keydown", (e) => {
    const d = { ArrowLeft: [-0.08, 0], ArrowRight: [0.08, 0], ArrowUp: [0, -0.08], ArrowDown: [0, 0.08] }[e.key];
    if (d) { e.preventDefault(); if (!inside) enter(); move(clamp(last.x + d[0], 0, 1), clamp(last.y + d[1], 0, 1)); }
    else if (e.key === "Escape") { last = { x: 0.5, y: 0.5 }; leave(); }
  });
  A.addEventListener("blur", () => { if (inside && !pressed) leave(); });

  // switching modes settles the image before the new one starts
  const setEffect = (fx) => {
    effect = fx;
    fig.dataset.fx = fx;
    $$("[role=tab]", fig).forEach((b) => b.setAttribute("aria-selected", String(b.dataset.fx === fx)));
    glareBtn.hidden = fx === "Distort" || fx === "Gooey";
    reset();
    if (inside) { enter(); move(last.x, last.y); }
  };
  $$("[role=tab]", fig).forEach((b) => b.addEventListener("click", () => setEffect(b.dataset.fx)));
  glareBtn.addEventListener("click", () => {
    P.showGlare = !P.showGlare;
    glareBtn.setAttribute("aria-pressed", String(P.showGlare));
    glareBtn.textContent = P.showGlare ? "Glare: on" : "Glare: off";
    if (!P.showGlare && gsap) gsap.to(M, { opacity: 0, duration: P.duration, ease: "power3.out" });
  });

  // a scripted pass of the pointer: the same handlers, driven by a figure of eight
  sweepBtn.addEventListener("click", () => {
    if (!gsap) return;
    enter();
    const t0 = performance.now();
    S.raf(() => {
      const p = (performance.now() - t0) / 2600;
      if (p >= 1) { leave(); return false; }
      const a = p * Math.PI * 2;
      move(0.5 + 0.42 * Math.sin(a), 0.5 + 0.38 * Math.sin(a * 2));
      return true;
    });
  });


  /* readouts: the live values from GSAP */
  const gp = (el, p) => +gsap.getProperty(el, p);
  const li = (k, v) => `<li>${k} <b>${v}</b></li>`;
  const read = () => {
    if (!gsap) return;
    let h = "";
    const deg = (p) => `${fmt(gp(j, p))}°`;
    if (effect === "Tilt") h = li("rotateX", deg("rotationX")) + li("rotateY", deg("rotationY")) + li("scale", fmt(gp(j, "scale"), 3)) + li("perspective", "1200px");
    if (effect === "Depth") h = li("rotateX", deg("rotationX")) + li("rotateY", deg("rotationY")) + li("z", `${fmt(gp(j, "z"))}px`) + li("scale", fmt(gp(j, "scale"), 3));
    if (effect === "Skew") h = li("rotateY", deg("rotationY")) + li("skewX", deg("skewX")) + li("skewY", deg("skewY")) + li("scale", fmt(gp(j, "scale"), 3));
    if (effect === "Flip") h = li("rotateY", deg("rotationY")) + li("scale", fmt(gp(j, "scale"), 3)) + li("back", "hidden, so the far side is empty");
    if (effect === "Float") h = li("x", `${fmt(gp(j, "x"))}px`) + li("y", `${fmt(gp(j, "y"))}px`) + li("rotateX", deg("rotationX")) + li("rotateY", deg("rotationY"));
    if (effect === "Distort") h = li("displacement", fmt(+ee.getAttribute("scale"))) + li("baseFrequency", (+N.getAttribute("baseFrequency")).toFixed(4)) + li("noise", "fractal, 2 octaves");
    if (effect === "Gooey") h = li("blobs", `${fmt(gp(te, "opacity"), 2)} · ${fmt(gp(ne, "opacity"), 2)} · ${fmt(gp(Pb, "opacity"), 2)}`) + li("blur", "14") + li("alpha", "× 18 − 10");
    if (P.showGlare && effect !== "Distort" && effect !== "Gooey") h += li("glare", fmt(gp(M, "opacity"), 2));
    if (readout.innerHTML !== h) readout.innerHTML = h;
  };

  let on = false;
  S.onVisible(fig, () => {
    on = true;
    loadGsap().then((g) => {
      if (!gsap) { gsap = g; gsap.set(j, { transformPerspective: P.perspective, transformOrigin: "center center" }); gsap.set([te, ne, Pb], { opacity: 0, scale: 0.6, x: 0, y: 0 }); }
      S.raf(() => { read(); return on; });
    }).catch(() => {});
  }, () => { on = false; if (inside) leave(); });
})();

/* ======================================================================
   Springs. A port of the solver the page ships: a duration and a bounce
   become a stiffness and a damping by Newton's method (12 steps, mass 1,
   starting at rest), and the value at time t is the closed form for a
   damped spring.
   ====================================================================== */
const springFromDuration = (duration, bounce) => {
  const Gc = 0.001, Kc = 12;
  const z = clamp(1 - bounce, 0.05, 1);
  const d = clamp(duration, 0.01, 10);
  const wd = (e, t) => e * Math.sqrt(1 - t * t);
  let f, df;
  if (z < 1) {
    f = (w) => { const a = w * z; return Gc - (a / wd(w, z)) * Math.exp(-a * d); };
    df = (w) => { const b = w * z * d, s = z * z * w * w * d, l = wd(w * w, z); return (-f(w) + Gc > 0 ? -1 : 1) * ((0 - s) * Math.exp(-b)) / l; };
  } else {
    f = (w) => -Gc + Math.exp(-w * d) * (w * d + 1);
    df = (w) => Math.exp(-w * d) * (-w * d * d);
  }
  let w = 5 / d;
  for (let i = 1; i < Kc; i++) w -= f(w) / df(w);
  if (isNaN(w)) return { k: 100, c: 10 };
  const k = w * w;
  return { k, c: z * 2 * Math.sqrt(k) };
};
/* progress from 0 to 1 (and past it, if it overshoots) at t seconds */
const springP = (k, c, t) => {
  if (t <= 0) return 0;
  const w0 = Math.sqrt(k), z = c / (2 * w0);
  if (z < 1) { const w = w0 * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w0 * t) * ((z * w0) / w * Math.sin(w * t) + Math.cos(w * t)); }
  if (Math.abs(z - 1) < 1e-9) return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
  const h = w0 * Math.sqrt(z * z - 1), r = Math.min(h * t, 300);
  return 1 - Math.exp(-z * w0 * t) * ((z * w0) * Math.sinh(r) + h * Math.cosh(r)) / h;
};
const ratioOf = (k, c) => c / (2 * Math.sqrt(k));
const overshootOf = (k, c) => { const z = ratioOf(k, c); return z < 1 ? Math.exp((-z * Math.PI) / Math.sqrt(1 - z * z)) : 0; };
/* when a physical spring is called done: slow enough and close enough */
const settleOf = (k, c, dist, restDelta, restSpeed) => {
  const dt = 1 / 240;
  for (let t = dt; t < 10; t += dt) {
    const x = springP(k, c, t) * dist, v = ((springP(k, c, t + 0.0005) - springP(k, c, t - 0.0005)) / 0.001) * dist;
    if (Math.abs(dist - x) <= restDelta && Math.abs(v) <= restSpeed) return t;
  }
  return 10;
};
const fmtN = (v, d = 1) => { let t = fmt(v, d); if (t.includes(".")) t = t.replace(/0+$/, "").replace(/\.$/, ""); return t; };

/* ======================================================================
   Fig. 3: the type scale. Sizes, lines and tracking measured off the live
   page at 1,440; the strip marks where each size sits on its 13,213 pixels.
   ====================================================================== */
(function typeScale() {
  const fig = $(".sl-ts");
  if (!fig) return;
  const PAGE_H = 13213;
  const rows = $$(".sl-ts-row", fig);
  const svg = $(".sl-ts-map", fig);
  const num = (s) => parseFloat(String(s).replace("−", "-"));
  const out = { size: $("[data-t=size]", fig), lh: $("[data-t=lh]", fig), ls: $("[data-t=ls]", fig), meta: $("[data-t=meta]", fig), k: $("[data-t=k]", fig) };
  const blocks = (r) => r.dataset.ys.split(",").map((p) => p.split(":").map(Number));
  rows.forEach((r) => {
    const eg = $(".sl-ts-eg", r);
    eg.style.letterSpacing = `${num(r.dataset.ls) / num(r.dataset.size)}em`;
    if (r.dataset.lh !== "normal") eg.style.lineHeight = String(num(r.dataset.lh) / num(r.dataset.size));
  });
  let sel = rows.find((r) => r.getAttribute("aria-selected") === "true") || rows[0];
  let geo = null;

  // real size where it fits; where it doesn't, every sample shrinks by the same factor
  const fit = () => {
    fig.style.setProperty("--k", "1");
    let k = 1;
    rows.forEach((r) => {
      const eg = $(".sl-ts-eg", r);
      const range = document.createRange();
      range.selectNodeContents(eg);
      const need = range.getBoundingClientRect().width, have = eg.clientWidth;
      if (need > 0 && have > 0) k = Math.min(k, (have - 2) / need);
    });
    k = Math.max(0.3, Math.floor(k * 100) / 100);
    fig.style.setProperty("--k", String(k));
    out.k.textContent = `${Math.round(k * 100)}%`;
  };
  new ResizeObserver(fit).observe($(".sl-ts-rows", fig));
  document.fonts && document.fonts.ready.then(fit);

  sized(svg, 70, (W, H) => {
    svg.textContent = "";
    const L = 0, R = 0, y0 = 22, h = 22;
    const X = (y) => L + (y / PAGE_H) * (W - L - R);
    svgEl("rect", { x: L, y: y0, width: W - L - R, height: h, class: "ts-page" }, svg);
    // every block of text on the page, faint
    rows.forEach((r) => blocks(r).forEach(([y, bh]) => {
      svgEl("rect", { x: X(y), y: y0 + 4, width: Math.max(1.5, (bh / PAGE_H) * W), height: h - 8, class: r.dataset.hidden ? "ts-all-h" : "ts-all" }, svg);
    }));
    const g = svgEl("g", {}, svg);
    svgEl("text", { x: L, y: 12, class: "tick" }, svg).textContent = "top of the page";
    svgEl("text", { x: W - R, y: 12, class: "tick", "text-anchor": "end" }, svg).textContent = "13,213 px";
    const lab = svgEl("text", { x: L, y: y0 + h + 17, class: "tick" }, svg);
    geo = { X, g, y0, h, lab, W };
    show(sel, false);
  });

  const show = (r, focus) => {
    sel = r;
    rows.forEach((o) => { o.setAttribute("aria-selected", String(o === r)); o.tabIndex = o === r ? 0 : -1; });
    if (focus) r.focus();
    out.size.textContent = `${r.dataset.size} px`;
    out.lh.textContent = r.dataset.lh === "normal" ? "normal" : `${r.dataset.lh} px`;
    out.ls.textContent = num(r.dataset.ls) === 0 ? "0" : `${r.dataset.ls} px`;
    out.meta.textContent = r.dataset.meta;
    if (!geo) return;
    geo.g.textContent = "";
    const bs = blocks(r);
    bs.forEach(([y, bh]) => {
      const x = geo.X(y), w = Math.max(4, (bh / PAGE_H) * geo.W);
      svgEl("rect", { x: x - (w === 4 ? 2 : 0), y: geo.y0 - 3, width: w, height: geo.h + 6, class: r.dataset.hidden ? "ts-on-h" : "ts-on" }, geo.g);
    });
    const first = bs[0][0];
    geo.lab.setAttribute("x", clamp(geo.X(first), 0, geo.W - 10));
    geo.lab.setAttribute("text-anchor", geo.X(first) > geo.W * 0.6 ? "end" : "start");
    geo.lab.textContent = `${r.dataset.size} px · ${bs.length === 1 ? "1 place" : `${bs.length} places`}`;
  };
  rows.forEach((r) => {
    r.addEventListener("click", () => show(r, false));
    r.addEventListener("keydown", (e) => {
      const i = rows.indexOf(r);
      const j = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: rows.length - 1 }[e.key];
      if (j == null) return;
      e.preventDefault();
      show(rows[clamp(j, 0, rows.length - 1)], true);
    });
  });
  show(sel, false);
})();

/* ======================================================================
   Fig. 4: the colours. Contrast by the WCAG formula, worked out here.
   ====================================================================== */
(function colours() {
  const fig = $(".sl-col");
  if (!fig) return;
  const lum = (hex) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  $$(".sl-pairs li", fig).forEach((li) => {
    const fg = li.dataset.fg, bg = li.dataset.bg, r = ratio(fg, bg);
    const eg = $(".sl-pair-eg", li);
    eg.style.color = fg; eg.style.background = bg;
    const level = r >= 7 ? "AAA" : r >= 4.5 ? "AA" : r >= 3 ? "AA, large text" : "under 3";
    $("b", li).textContent = `${r.toFixed(r >= 10 ? 1 : 2)} : 1 · ${level}`;
  });
  const tabs = $$(".sl-ink-tabs button", fig), inks = $$(".sl-inks li", fig);
  const out = { ink: $("[data-c=ink]", fig), n: $("[data-c=n]", fig) };
  let cur = null;
  const pick = (ink) => {
    cur = ink;
    tabs.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ink === ink)));
    let n = 0;
    inks.forEach((li) => {
      const has = !ink || li.dataset.inks.split(" ").includes(ink);
      li.classList.toggle("is-dim", !has);
      if (has) n++;
    });
    out.ink.textContent = ink ? `#${ink.toUpperCase()}` : "none";
    out.n.textContent = `${n} of ${inks.length}`;
  };
  tabs.forEach((b) => b.addEventListener("click", () => pick(cur === b.dataset.ink ? null : b.dataset.ink)));
  pick(null);
})();

/* ======================================================================
   Fig. 6: which characters the pixel face draws. Its character map,
   read from the font file, as ranges of code points.
   ====================================================================== */
(function glyphs() {
  const fig = $(".sl-glyph");
  if (!fig) return;
  const CMAP = "20-7e,a0-17f,374-375,37a,37e,384-38a,38c,38e-38f,391-3a1,3a3-3ab,3d8,3de,1e9e,2014,2018-201e,2020-2023,2030,2039-203a,204b,2070,2074-207e,2080-208e,20ac,2103,2109,2116-2117,2120,2122,212e,2152-2158,215f,2190-2199,21c4-21c6,21cb-21cc,2206-2207,221a,221e,2248-2249,2260,2300,23b7,25a0-25a1,25a7-25a9,25ca,2600-2603,2610-2615,2628,2639-263e,2656,2659,265c,265f,2661-2662,2665-2666,2669-266c,2673-267b,2696-2697,26a0,26c5,26c8,2728,30a0-30ff,fffc";
  const ranges = CMAP.split(",").map((r) => r.split("-").map((h) => parseInt(h, 16))).map(([a, b]) => [a, b ?? a]);
  const has = (cp) => ranges.some(([a, b]) => cp >= a && cp <= b);
  const lines = $$(".sl-glyph-l", fig);
  const read = $(".sl-glyph-read", fig);
  let html = "";
  lines.forEach((p) => {
    const chars = [...p.textContent];
    let total = 0, miss = 0, out = "", run = "";
    const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const flush = () => { if (run) { out += `<span class="sl-miss">${esc(run)}</span>`; run = ""; } };
    chars.forEach((ch) => {
      const cp = ch.codePointAt(0);
      if (ch !== " ") total++;
      if (has(cp)) { flush(); out += esc(ch); }
      else { miss++; run += ch; }
    });
    flush();
    p.innerHTML = out;
    html += `<li>${p.dataset.k} <b>${miss} of ${total}</b> from the system</li>`;
  });
  read.innerHTML = html;
  const t = $(".sl-glyph-t", fig);
  t.addEventListener("click", () => {
    const on = !fig.classList.toggle("is-plain");
    t.setAttribute("aria-pressed", String(on));
    t.textContent = on ? "Hide the marks" : "Show the marks";
  });
})();

/* ======================================================================
   The layouts, as a ruler of window widths (decision 06 in Design)
   ====================================================================== */
(function ruler() {
  const svg = $(".sl-bp-svg");
  if (!svg) return;
  // [from, to, name, the record's width there]; the note is the phone page
  const BPS = [[0, 1024, "Phone", null], [1024, 1280, "Laptop small", 392], [1280, 1440, "Laptop", 754], [1440, 1660, "Desktop", 834], [1660, 1710, "Large-Mid", 663], [1710, 1900, "Large", 573]];
  const MAX = 1900;
  sized(svg, BPS.length * 34 + 56, (W) => {
    svg.textContent = "";
    const L = W < 330 ? 84 : 96, R = 40, pw = W - L - R, rh = 34, top = 22;
    svgEl("text", { x: 0, y: 11, class: "tick" }, svg).textContent = "layout";
    svgEl("text", { x: L, y: 11, class: "tick" }, svg).textContent = "window width";
    svgEl("text", { x: L + pw + R, y: 11, class: "tick", "text-anchor": "end" }, svg).textContent = "record, px";
    const X = (v) => L + (v / MAX) * pw;
    BPS.forEach(([a, b, name, rec], i) => {
      const y = top + i * rh;
      svgEl("text", { x: 0, y: y + 15, class: "lane" }, svg).textContent = name;
      svgEl("line", { x1: L, x2: L + pw, y1: y + 11, y2: y + 11, class: "ax" }, svg);
      svgEl("rect", { x: X(a), y: y + 4, width: Math.max(3, X(b) - X(a)), height: 14, class: rec ? "bp-on" : "bp-note" }, svg);
      const v = svgEl("text", { x: L + pw + R, y: y + 15, class: "tick", "text-anchor": "end" }, svg);
      v.textContent = rec ? `${rec}` : "note";
    });
    const axY = top + BPS.length * rh + 4;
    // 1,440 only gets a label when there is room for it between its neighbours
    const ticks = X(1440) - X(1024) > 46 && X(1900) - X(1440) > 70 ? [0, 1024, 1440, 1900] : [0, 1024, 1900];
    ticks.forEach((v) => {
      svgEl("line", { x1: X(v), x2: X(v), y1: axY - 4, y2: axY, class: "ax-ink" }, svg);
      const t = svgEl("text", { x: X(v), y: axY + 13, class: "tick", "text-anchor": v === 0 ? "start" : v === 1900 ? "end" : "middle" }, svg);
      t.textContent = v === 1900 ? "1,900 px" : v.toLocaleString("en-GB");
    });
  });
})();

/* ======================================================================
   The phone note's 3 timings, side by side (decision 07 in Languages)
   ====================================================================== */
(function lens() {
  const svg = $(".sl-lens-svg");
  if (!svg) return;
  const L3 = [["NP", 18], ["EN", 24], ["DE", 25]], DUR = 0.7, ST = 0.025, MAXT = DUR + ST * 24;
  sized(svg, L3.length * 40 + 36, (W) => {
    svg.textContent = "";
    const L = 34, R = 56, pw = W - L - R, top = 6;
    const X = (t) => L + (t / MAXT) * pw;
    L3.forEach(([code, n], i) => {
      const y = top + i * 40;
      const end = DUR + ST * (n - 1);
      svgEl("text", { x: 0, y: y + 17, class: "lane" }, svg).textContent = code;
      // where each word starts, then the last word's 0.7 s
      svgEl("rect", { x: X(0), y: y + 6, width: X(end) - X(0), height: 16, class: "bar-bg" }, svg);
      for (let w = 0; w < n; w++) svgEl("line", { x1: X(w * ST), x2: X(w * ST), y1: y + 6, y2: y + 22, class: "lens-tick" }, svg);
      svgEl("text", { x: X(end) + 6, y: y + 18, class: "val" }, svg).textContent = `${end.toFixed(3).replace(/0+$/, "")} s`;
    });
    const axY = top + L3.length * 40 + 2;
    [0, 0.5, 1].forEach((v) => {
      svgEl("line", { x1: X(v), x2: X(v), y1: axY - 4, y2: axY, class: "ax-ink" }, svg);
      svgEl("text", { x: X(v), y: axY + 13, class: "tick", "text-anchor": v === 0 ? "start" : "middle" }, svg).textContent = `${v} s`;
    });
  });
})();

/* ======================================================================
   The card, measured (decision 05 in Design)
   ====================================================================== */
(function cardRed() {
  const box = $(".sl-card-demo");
  if (!box) return;
  const svg = $(".sl-card-red", box), thing = $(".sl-thing", box), note = $(".sl-note", box), card = $(".sl-card", box);
  const draw = () => {
    const b = box.getBoundingClientRect();
    if (!b.width) return;
    const t = thing.getBoundingClientRect(), n = note.getBoundingClientRect(), c = card.getBoundingClientRect();
    svg.setAttribute("viewBox", `0 0 ${Math.round(b.width)} ${Math.round(b.height)}`);
    svg.textContent = "";
    const x0 = n.left - b.left, x1 = n.right - b.left, yN = n.bottom - b.top + 14;
    svgEl("line", { x1: x0, x2: x1, y1: yN, y2: yN, class: "red" }, svg);
    svgEl("line", { x1: x0, x2: x0, y1: yN - 5, y2: yN + 5, class: "red" }, svg);
    svgEl("line", { x1: x1, x2: x1, y1: yN - 5, y2: yN + 5, class: "red" }, svg);
    svgEl("text", { x: (x0 + x1) / 2, y: yN + 17, class: "red-t", "text-anchor": "middle" }, svg).textContent = `${Math.round(n.width)} px, the narrowest a note gets`;
    // the 8 px the card hangs below its drawing
    const yT = t.bottom - b.top, yC = c.bottom - b.top, xR = Math.max(x1, c.right - b.left) + 6;
    svgEl("line", { x1: xR - 3, x2: xR + 3, y1: yT, y2: yT, class: "red" }, svg);
    svgEl("line", { x1: xR - 3, x2: xR + 3, y1: yC, y2: yC, class: "red" }, svg);
    svgEl("line", { x1: xR, x2: xR, y1: yT, y2: yC, class: "red" }, svg);
    svgEl("text", { x: xR + 5, y: (yT + yC) / 2 + 4, class: "red-t" }, svg).textContent = `${Math.round(yC - yT)} px`;
    // the drawing's own edge, dashed
    svgEl("line", { x1: t.left - b.left, x2: t.right - b.left, y1: yT, y2: yT, class: "red-d" }, svg);
  };
  new ResizeObserver(draw).observe(box);
  document.fonts && document.fonts.ready.then(draw);
})();

/* ======================================================================
   Small plots beside the motion decisions
   ====================================================================== */
(function minis() {
  const B20 = springFromDuration(2, 0.2);
  const plot = (svg, H, fn) => sized(svg, H, (W) => { svg.textContent = ""; fn(W, H); });
  const path = (fx, x0, x1, n = 120) => { let d = ""; for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; const y = fx(x); d += `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`; } return d; };
  $$(".sl-mini").forEach((fig) => {
    const svg = $("svg", fig), kind = fig.dataset.mini;
    if (kind === "card") plot(svg, 190, (W, H) => {
      const L = 8, R = 8, T = 26, B = 30, pw = W - L - R, ph = H - T - B, TMAX = 2.2;
      const X = (t) => L + (t / TMAX) * pw, Y = (v) => T + ph - v * ph;
      svgEl("line", { x1: L, x2: L + pw, y1: Y(0), y2: Y(0), class: "ax" }, svg);
      svgEl("line", { x1: L, x2: L + pw, y1: Y(1), y2: Y(1), class: "ax" }, svg);
      svgEl("path", { d: path((x) => Y(springP(B20.k, B20.c, ((x - L) / pw) * TMAX)), L, L + pw), class: "curve-2" }, svg);
      svgEl("path", { d: path((x) => Y(cssEase(((x - L) / pw) * TMAX / 0.22)), L, X(0.22), 40) + `L${X(TMAX)} ${Y(1)}`, class: "live-line" }, svg);
      svgEl("text", { x: X(0.22) + 6, y: Y(1) - 8, class: "ann" }, svg).textContent = "card, done at 220 ms";
      svgEl("text", { x: X(1.05), y: Y(springP(B20.k, B20.c, 1.05)) + 18, class: "ann" }, svg).textContent = "drawings' spring, 2 s";
      [0, 1, 2].forEach((v) => svgEl("text", { x: X(v), y: H - 8, class: "tick", "text-anchor": v === 0 ? "start" : "middle" }, svg).textContent = `${v} s`);
    });
    if (kind === "wheel") plot(svg, 190, (W, H) => {
      // 5 notches of a wheel, 0.18 s apart, each a jump of 144°; the spring (300, 40) follows
      const L = 8, R = 30, T = 18, B = 30, pw = W - L - R, ph = H - T - B, TMAX = 1.6, STEP = 144, GAP = 0.18, K = 300, C = 40;
      const X = (t) => L + (t / TMAX) * pw, Y = (v) => T + ph - (v / 720) * ph;
      const target = (t) => Math.min(5, Math.floor(t / GAP) + 1) * STEP * (t >= 0 ? 1 : 0);
      // integrate the spring against the moving target
      const pts = []; let x = 0, v = 0;
      for (let t = 0; t <= TMAX; t += 1 / 1000) { const a = -K * (x - target(t)) - C * v; v += a / 1000; x += v / 1000; if (Math.round(t * 1000) % 8 === 0) pts.push([t, x]); }
      [0, 360, 720].forEach((g) => svgEl("line", { x1: L, x2: L + pw, y1: Y(g), y2: Y(g), class: "ax" }, svg));
      let d = "", prev = 0;
      for (let t = 0; t <= TMAX + 1e-9; t += 0.002) { const g = target(t); d += `${t ? "L" : "M"}${X(t).toFixed(1)} ${Y(t ? prev : 0).toFixed(1)}L${X(t).toFixed(1)} ${Y(g).toFixed(1)}`; prev = g; }
      svgEl("path", { d, class: "curve-2" }, svg);
      svgEl("path", { d: pts.map(([t, val], i) => `${i ? "L" : "M"}${X(t).toFixed(1)} ${Y(val).toFixed(1)}`).join(""), class: "live-line" }, svg);
      svgEl("text", { x: X(0.76), y: Y(720) - 8, class: "ann" }, svg).textContent = "the wheel";
      const pv = pts.find(([tt]) => tt >= 0.45) || pts[pts.length - 1];
      svgEl("text", { x: X(0.45) + 10, y: Y(pv[1]) + 16, class: "ann" }, svg).textContent = "the drawing";
      ["0°", "360°", "720°"].forEach((s, i) => svgEl("text", { x: L + pw + 4, y: Y(i * 360) + 4, class: "tick" }, svg).textContent = s);
      [0, 0.5, 1, 1.5].forEach((v) => svgEl("text", { x: X(v), y: H - 8, class: "tick", "text-anchor": v === 0 ? "start" : "middle" }, svg).textContent = `${v} s`);
    });
    if (kind === "drift") plot(svg, 190, (W, H) => {
      // y over the scroll: 13 → −100 while a 568 px photo comes up from the bottom edge
      const L = 54, R = 8, T = 22, B = 30, pw = W - L - R, ph = H - T - B, SMAX = 900, PH = 568;
      // drawn the way it looks: up on the screen is up on the plot
      const X = (s) => L + (s / SMAX) * pw, Yv = (v) => T + ((v + 100) / 113) * ph;
      svgEl("line", { x1: L, x2: L + pw, y1: Yv(0), y2: Yv(0), class: "ax" }, svg);
      svgEl("path", { d: `M${X(0)} ${Yv(13)}L${X(PH)} ${Yv(-100)}L${X(SMAX)} ${Yv(-100)}`, class: "live-line" }, svg);
      svgEl("path", { d: `M${X(0)} ${Yv(0)}L${X(SMAX)} ${Yv(0)}`, class: "curve" }, svg);
      [[13, "13 down"], [0, "0"], [-100, "100 up"]].forEach(([v, t]) => svgEl("text", { x: L - 6, y: Yv(v) + (v === 13 ? 12 : v === 0 ? 0 : 4), class: "tick", "text-anchor": "end" }, svg).textContent = t);
      svgEl("text", { x: X(PH) + 6, y: Yv(-100) - 8, class: "ann" }, svg).textContent = "photo";
      svgEl("text", { x: X(PH) + 6, y: Yv(0) - 8, class: "ann" }, svg).textContent = "text";
      svgEl("text", { x: X(0), y: H - 8, class: "tick" }, svg).textContent = "enters";
      svgEl("text", { x: X(PH), y: H - 8, class: "tick", "text-anchor": "middle" }, svg).textContent = "568 px";
    });
    if (kind === "follow") plot(svg, 190, (W, H) => {
      const L = 8, R = 8, T = 22, B = 30, pw = W - L - R, ph = H - T - B, TMAX = 0.6;
      const X = (t) => L + (t / TMAX) * pw, Y = (v) => T + ph - v * ph;
      const p2 = (p) => 1 - (1 - clamp(p, 0, 1)) ** 3;
      svgEl("line", { x1: L, x2: L + pw, y1: Y(0), y2: Y(0), class: "ax" }, svg);
      svgEl("line", { x1: L, x2: L + pw, y1: Y(1), y2: Y(1), class: "ax" }, svg);
      svgEl("path", { d: path((x) => Y(p2(((x - L) / pw) * TMAX / 0.25)), L, L + pw), class: "live-line" }, svg);
      svgEl("path", { d: path((x) => Y(power3Out(((x - L) / pw) * TMAX / 0.55)), L, L + pw), class: "curve-2" }, svg);
      svgEl("text", { x: X(0.27), y: Y(1) - 7, class: "ann" }, svg).textContent = "follow, 0.25 s";
      svgEl("text", { x: X(0.3), y: Y(power3Out(0.3 / 0.55)) + 18, class: "ann" }, svg).textContent = "let go, 0.55 s";
      [0, 0.25, 0.55].forEach((v) => svgEl("text", { x: X(v), y: H - 8, class: "tick", "text-anchor": v === 0 ? "start" : "middle" }, svg).textContent = `${v} s`);
    });
  });
})();

/* ======================================================================
   Fig. 9: every spring on the page
   ====================================================================== */
(function springs() {
  const fig = $(".sl-spr");
  if (!fig) return;
  const fromD = (d, b) => ({ ...springFromDuration(d, b), dur: d, bounce: b });
  const SC = {
    land: { s: fromD(2, 0.2), T: 2.2, dist: 150, unit: "px", what: "y 150 → 0 px, and from clear to solid", done: "at 2 s" },
    words: { s: fromD(2, 0), T: 2.6, dist: 10, unit: "px", what: "each word y 10 → 0 px, 0.075 s apart", done: "at 2 s" },
    heart: { s: fromD(1, 0.25), T: 1.2, dist: 0.6, unit: "", what: "scale 1 → 0.4, then back", done: "at 1 s" },
    button: { s: fromD(0.4, 0.2), T: 0.6, dist: 1, unit: "", what: "the 2 colours swap", done: "at 0.4 s" },
    car: { s: { k: 300, c: 30 }, T: 1.2, dist: 413, unit: "px", what: "x −413 → 0 px", rest: [0.5, 2] },
    scroll: { s: { k: 300, c: 40 }, T: 3, dist: 720, unit: "°", what: "rotate 0 → 720° over its stretch", rest: [0.001, 2] },
  };
  const scenes = {}; $$(".sl-spr-scene", fig).forEach((el) => { scenes[el.dataset.s] = el; });
  const tabs = $$(".tabs [data-s]", fig), svg = $(".sl-spr-svg", fig), read = $(".sl-spr-read", fig);
  const playBtn = $(".sl-spr-play", fig), scrub = $(".sl-spr-scrub", fig), range = $("input", scrub), outp = $("output", scrub);
  const env = $(".sl-spr-env", fig), daisy = $(".sl-spr-daisy", fig), words = $$(".sl-spr-words > span > span", fig);
  const heart = $(".sl-spr-heart", fig), btn = $(".sl-spr-btn", fig), car = $(".sl-spr-car", fig), sign = $(".sl-spr-sign", fig);
  let cur = "land", t0 = null, G = null, carScale = 1;
  // the scroll scene integrates the spring against a target you move
  const sc = { x: 0, v: 0, target: 0, hist: [], clock: 0, auto: null };

  const mix = (a, b, p) => a + (b - a) * p;
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const PINK = hex("#ff5279");
  const render = (name, t) => {
    const Sp = SC[name].s;
    const p = name === "scroll" ? null : springP(Sp.k, Sp.c, t);
    if (name === "land") {
      const q = t >= 2 ? 1 : p;
      env.style.transform = `translateY(${(150 * (1 - q)).toFixed(2)}px) rotate(${(-10 * q).toFixed(2)}deg)`;
      env.style.opacity = String(clamp(0.001 + 0.999 * q, 0, 1));
      daisy.style.transform = `translateX(${(52 * (1 - q)).toFixed(2)}px) rotate(${(-60 + 50 * q).toFixed(2)}deg)`;
    }
    if (name === "words") words.forEach((w, i) => {
      const tt = t - 0.075 * i, q = tt >= 2 ? 1 : springP(Sp.k, Sp.c, tt);
      w.style.transform = `translateY(${(10 * (1 - q)).toFixed(2)}px)`;
      w.style.opacity = String(clamp(0.001 + 0.999 * q, 0, 1));
    });
    if (name === "heart") {
      // 1 → 0.4 for a second, then 0.4 → 1, each leg the same spring from rest
      const leg = Math.floor(t), f = t - leg, q = f >= 1 ? 1 : springP(Sp.k, Sp.c, f);
      const s = leg % 2 === 0 ? mix(1, 0.4, q) : mix(0.4, 1, q);
      heart.style.transform = `scale(${s.toFixed(4)})`;
    }
    if (name === "button") {
      // pointed at for 0.8 s, then let go
      const on = t < 0.8, tt = on ? t : t - 0.8, q = clamp(tt >= 0.4 ? 1 : springP(Sp.k, Sp.c, tt), 0, 1), h = on ? q : 1 - q;
      btn.style.background = `rgba(${PINK.join(",")}, ${(1 - h).toFixed(3)})`;
      btn.style.color = `rgb(${PINK.map((c) => Math.round(mix(255, c, h))).join(",")})`;
    }
    if (name === "car") car.style.transform = `translateX(${(-413 * carScale * (1 - p)).toFixed(2)}px)`;
    return p;
  };

  /* the curve, with a dot that runs along it while it plays */
  sized(svg, (w) => (w < 360 ? 200 : 230), (W, H) => {
    svg.textContent = "";
    const L = 46, R = 12, T = 30, B = 30, pw = W - L - R, ph = H - T - B;
    const g = svgEl("g", {}, svg);
    const dot = svgEl("circle", { r: 4.5, class: "dot", cx: 0, cy: 0, style: "display: none" }, svg); // the plot lets marks overflow, so hide the dot rather than park it
    G = { L, T, pw, ph, W, H, g, dot };
    drawCurve();
  });
  function drawCurve() {
    if (!G) return;
    const { L, T, pw, ph, W, H, g } = G;
    g.textContent = "";
    const C = SC[cur], Sp = C.s;
    if (cur === "scroll") {
      svgEl("text", { x: 0, y: 13, class: "ttl" }, g).textContent = "The last 3 seconds: where you scrolled, and where the sign is";
      [0, 360, 720].forEach((v) => {
        const y = T + ph - (v / 720) * ph;
        svgEl("line", { x1: L, x2: L + pw, y1: y, y2: y, class: "ax" }, g);
        svgEl("text", { x: L - 6, y: y + 4, class: "tick", "text-anchor": "end" }, g).textContent = `${v}°`;
      });
      svgEl("text", { x: L, y: H - 8, class: "tick" }, g).textContent = "−3 s";
      svgEl("text", { x: L + pw, y: H - 8, class: "tick", "text-anchor": "end" }, g).textContent = "now";
      G.tgt = svgEl("path", { class: "curve-2", d: "" }, g);
      G.val = svgEl("path", { class: "live-line", d: "" }, g);
      return;
    }
    const lo = Math.min(0, ...Array.from({ length: 200 }, (_, i) => springP(Sp.k, Sp.c, (i / 199) * C.T))), hi = Math.max(1, ...Array.from({ length: 200 }, (_, i) => springP(Sp.k, Sp.c, (i / 199) * C.T)));
    const top = Math.max(hi, 1.05), Y = (v) => T + ph - ((v - lo) / (top - lo)) * ph, X = (t) => L + (t / C.T) * pw;
    G.X = X; G.Y = Y;
    const title = Sp.dur ? `Spring: ${Sp.dur} s, bounce ${Sp.bounce}` : `Spring: stiffness ${Sp.k}, damping ${Sp.c}`;
    svgEl("text", { x: 0, y: 13, class: "ttl" }, g).textContent = title;
    svgEl("line", { x1: L, x2: L + pw, y1: Y(0), y2: Y(0), class: "ax" }, g);
    svgEl("line", { x1: L, x2: L + pw, y1: Y(1), y2: Y(1), class: "ax-ink" }, g);
    svgEl("text", { x: L - 6, y: Y(0) + 4, class: "tick", "text-anchor": "end" }, g).textContent = "start";
    svgEl("text", { x: L - 6, y: Y(1) + 4, class: "tick", "text-anchor": "end" }, g).textContent = "target";
    let d = "";
    for (let i = 0; i <= 160; i++) { const t = (i / 160) * C.T; const v = Sp.dur && t >= Sp.dur ? 1 : springP(Sp.k, Sp.c, t); d += `${i ? "L" : "M"}${X(t).toFixed(1)} ${Y(v).toFixed(1)}`; }
    svgEl("path", { d, class: "curve" }, g);
    const os = overshootOf(Sp.k, Sp.c);
    if (os > 0.001) {
      const tp = Math.PI / (Math.sqrt(Sp.k) * Math.sqrt(1 - ratioOf(Sp.k, Sp.c) ** 2));
      svgEl("circle", { cx: X(tp), cy: Y(1 + os), r: 3, class: "dot-ink" }, g);
      const amt = C.unit ? `${fmtN(os * C.dist, 1)} ${C.unit}` : `${fmtN(os * 100, 1)}%`;
      svgEl("text", { x: X(tp) + 7, y: Y(1 + os) - 7, class: "ann" }, g).textContent = `past by ${amt}`;
    }
    if (Sp.dur) {
      svgEl("line", { x1: X(Sp.dur), x2: X(Sp.dur), y1: T - 4, y2: T + ph, class: "ax" }, g);
      svgEl("text", { x: X(Sp.dur), y: T - 8, class: "tick", "text-anchor": "middle" }, g).textContent = "done";
    }
    const ticks = C.T <= 0.6 ? [0, 0.2, 0.4] : C.T <= 1.2 ? [0, 0.5, 1] : [0, 1, 2];
    ticks.forEach((v) => svgEl("text", { x: X(v), y: H - 8, class: "tick", "text-anchor": v === 0 ? "start" : "middle" }, g).textContent = `${v} s`);
  }

  const setRead = () => {
    const C = SC[cur], Sp = C.s, z = ratioOf(Sp.k, Sp.c), os = overshootOf(Sp.k, Sp.c);
    const li = (k, v) => `<li>${k} <b>${v}</b></li>`;
    let h = li(Sp.dur ? "set as" : "set in physics", Sp.dur ? `${Sp.dur} s, bounce ${Sp.bounce}` : `stiffness ${Sp.k}, damping ${Sp.c}`);
    if (Sp.dur) h += li("solved", `stiffness ${fmtN(Sp.k, 1)}, damping ${fmtN(Sp.c, 2)}`);
    h += li("damping ratio", `${fmtN(z, 3)}${z > 1.001 ? ", overdamped" : z > 0.999 ? ", critical" : ""}`);
    h += li("past the target", os > 0.0005 ? (C.unit ? `${fmtN(os * C.dist, 1)} ${C.unit} (${fmtN(os * 100, 2)}%)` : `${fmtN(os * 100, 1)}%`) : "never");
    h += li("done", C.done || `${settleOf(Sp.k, Sp.c, C.dist, C.rest[0], C.rest[1]).toFixed(2)} s`);
    h += li("moves", C.what);
    read.innerHTML = h;
  };

  const set = (name) => {
    cur = name;
    tabs.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.s === name)));
    Object.entries(scenes).forEach(([k, el]) => { el.hidden = k !== name; });
    scrub.hidden = name !== "scroll";
    t0 = null; sc.auto = null;
    render(name, 99);
    if (name === "scroll") { sign.style.transform = `rotate(${sc.x.toFixed(2)}deg)`; }
    drawCurve(); setRead(); setBtn();
    if (G) G.dot.style.display = "none";
  };
  const setBtn = () => { playBtn.textContent = t0 != null || sc.auto ? "Playing" : "Play"; };
  tabs.forEach((b) => b.addEventListener("click", () => { set(b.dataset.s); if (!REDUCE && b.dataset.s !== "scroll") play(); }));
  const play = () => {
    if (cur === "scroll") { sc.auto = { at: 0 }; setBtn(); return; }
    t0 = performance.now(); setBtn();
  };
  playBtn.addEventListener("click", play);
  range.addEventListener("input", () => { sc.auto = null; sc.target = +range.value; outp.textContent = `${range.value}°`; setBtn(); });

  // the car is drawn smaller when the stage is narrow, so the drive stays on screen
  const fitCar = () => {
    const w = $(".sl-spr-obj", fig).getBoundingClientRect().width;
    carScale = w ? clamp((w - 190) / 413, 0.3, 1) : 1;
    if (cur === "car" && t0 == null) render("car", 99);
  };
  new ResizeObserver(fitCar).observe($(".sl-spr-obj", fig));

  let on = false, last = 0;
  const tick = (now) => {
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    // the scroll scene: target steps, spring follows (stiffness 300, damping 40, mass 1)
    if (sc.auto) {
      sc.auto.at += dt;
      const a = sc.auto.at, step = Math.min(5, Math.floor(a / 0.18) + 1);
      sc.target = a < 1.6 ? step * 144 : Math.max(0, 720 - (Math.floor((a - 1.6) / 0.18) + 1) * 144);
      range.value = String(sc.target); outp.textContent = `${sc.target}°`;
      if (a > 3.4) { sc.auto = null; setBtn(); }
    }
    const n = 8;
    for (let i = 0; i < n; i++) { const h = dt / n; const acc = -300 * (sc.x - sc.target) - 40 * sc.v; sc.v += acc * h; sc.x += sc.v * h; }
    sc.clock += dt;
    sc.hist.push([sc.clock, sc.target, sc.x]);
    while (sc.hist.length && sc.hist[0][0] < sc.clock - 3) sc.hist.shift();
    if (cur === "scroll") {
      sign.style.transform = `rotate(${sc.x.toFixed(2)}deg)`;
      if (G && G.tgt) {
        const X = (t) => G.L + G.pw * (1 - (sc.clock - t) / 3), Y = (v) => G.T + G.ph - (v / 720) * G.ph;
        G.tgt.setAttribute("d", sc.hist.map(([t, g], i) => `${i ? "L" : "M"}${X(t).toFixed(1)} ${Y(g).toFixed(1)}`).join(""));
        G.val.setAttribute("d", sc.hist.map(([t, , x], i) => `${i ? "L" : "M"}${X(t).toFixed(1)} ${Y(x).toFixed(1)}`).join(""));
        G.dot.style.display = ""; G.dot.setAttribute("cx", (G.L + G.pw).toFixed(1)); G.dot.setAttribute("cy", Y(sc.x).toFixed(1));
      }
    } else if (t0 != null) {
      const C = SC[cur], t = (now - t0) / 1000;
      const legEnd = cur === "heart" ? 2 : cur === "button" ? 1.2 + 0.2 : cur === "words" ? 2 + 0.075 * 3 : C.T;
      const p = render(cur, t);
      if (G && G.X) {
        const tt = cur === "heart" ? t % 1 : cur === "button" ? (t < 0.8 ? t : t - 0.8) : t;
        const Sp = C.s, v = Sp.dur && tt >= Sp.dur ? 1 : springP(Sp.k, Sp.c, Math.min(tt, C.T));
        G.dot.style.display = ""; G.dot.setAttribute("cx", G.X(Math.min(tt, C.T)).toFixed(1)); G.dot.setAttribute("cy", G.Y(v).toFixed(1));
      }
      void p;
      if (t > legEnd + 0.15) { t0 = null; render(cur, 99); setBtn(); if (G) G.dot.style.display = "none"; }
    }
    return on;
  };
  set("land");
  let first = true;
  S.onVisible(fig, () => {
    on = true; last = 0;
    S.raf(tick);
    if (first && !REDUCE) { first = false; play(); }
  }, () => { on = false; });
})();

/* ======================================================================
   Fig. 10: the loops, on one clock
   ====================================================================== */
(function loops() {
  const fig = $(".sl-loops");
  if (!fig) return;
  const H1 = springFromDuration(1, 0.25);
  const tri = (t, P) => { const u = ((t % (2 * P)) + 2 * P) % (2 * P); return u < P ? u / P : 2 - u / P; };
  const heartAt = (t) => { const leg = Math.floor(t), f = t - leg, q = springP(H1.k, H1.c, f); return ((leg % 2) + 2) % 2 === 0 ? 1 - 0.6 * q : 0.4 + 0.6 * q; };
  const mod = (t, P) => ((t % P) + P) % P;
  const L = {
    phones: { v: (t) => -32 * tri(t, 1), lo: -32, hi: 0, apply: (el, v) => { el.style.transform = `translateY(${v.toFixed(2)}px)`; } },
    float: { v: (t) => -59 * tri(t, 2), lo: -59, hi: 0, apply: (el, v) => { el.style.transform = `translateY(${v.toFixed(2)}px)`; } },
    heart: { v: (t) => heartAt(t), lo: 0.38, hi: 1, apply: (el, v) => { el.style.transform = `scale(${v.toFixed(4)})`; } },
    plane: { v: (t) => mod(t, 10) / 10, lo: 0, hi: 1, apply: (el, v) => { el.style.transform = `translate(${(-165.4 * v).toFixed(2)}px, ${(-80 * v).toFixed(2)}px) rotate(17deg)`; } },
    record: { v: (t) => (mod(t, 8) / 8) * 360, lo: 0, hi: 360, apply: (el, v) => { el.style.transform = `rotate(${v.toFixed(2)}deg)`; } },
  };
  const items = $$(".sl-loop", fig).map((el) => {
    const k = el.dataset.l, imgs = $$(".sl-loop-box img", el), svg = $(".sl-loop-svg", el);
    const it = { k, imgs, svg, g: null };
    sized(svg, 46, (W, H) => {
      svg.textContent = "";
      svgEl("line", { x1: 0, x2: W, y1: H - 6, y2: H - 6, class: "ax" }, svg);
      it.g = { W, H, path: svgEl("path", { class: "live-line", d: "" }, svg), dot: svgEl("circle", { r: 3.5, class: "dot" }, svg) };
      draw(it);
    });
    return it;
  });
  let t = 0, playing = !REDUCE, on = false, last = 0;
  const btn = $(".sl-loops-play", fig), out = $("[data-l=t]", fig);
  const draw = (it) => {
    const D = L[it.k];
    const v = D.v(t);
    it.imgs.forEach((im) => D.apply(im, v));
    if (!it.g) return;
    const { W, H, path, dot } = it.g;
    // the last 10 seconds, newest on the right
    const Y = (x) => 4 + (1 - (x - D.lo) / (D.hi - D.lo)) * (H - 12);
    let d = "", prev = null;
    for (let i = 0; i <= 200; i++) {
      const tt = t - 10 + (i / 200) * 10, x = (i / 200) * W, val = D.v(tt), y = Y(val);
      const jump = prev != null && Math.abs(y - prev) > (H - 12) * 0.5;
      d += `${i && !jump ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
      prev = y;
    }
    path.setAttribute("d", d);
    dot.setAttribute("cx", W.toFixed(1)); dot.setAttribute("cy", Y(v).toFixed(1));
  };
  const all = () => { items.forEach(draw); out.textContent = `${t.toFixed(1)} s`; };
  const setBtn = () => { btn.textContent = playing ? "Pause" : "Play"; };
  btn.addEventListener("click", () => { playing = !playing; setBtn(); });
  setBtn(); all();
  S.onVisible(fig, () => {
    on = true; last = 0;
    S.raf((now) => {
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      if (playing) { t += dt; all(); }
      return on;
    });
  }, () => { on = false; });
})();
