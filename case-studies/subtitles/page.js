/* Subtitles case study. Each figure is built the first time it comes near the screen;
   three.js and MediaPipe load only for the figures that need them. */
import { WEEKS } from "./data.js";
import { cloudinaryUrl, fmt, tween, DPR_SITE_MAX, unDash } from "./util.js?v=2";
import { R, COUNT, fib } from "./fib.js";

const $ = (s, el = document) => el.querySelector(s);
const lazy = (sel, load, margin = "400px 0px") => {
  const el = $(sel);
  if (!el) return;
  let done = false;
  const off = Study.onVisible(el, () => {
    if (done) return;
    done = true;
    off && off();
    load(el);
  }, null, margin);
};
const fail = (el, err) => {
  console.warn(err);
  el.classList.add("is-failed");
};

/* A link to a section inside a part (/subtitles#hands): the island opens that part and
   scrolls to it, but the figures above it are still settling their heights while it
   does. Once they have, if the reader hasn't moved, put the section at the top. */
{
  const id = decodeURIComponent(location.hash.slice(1));
  const target = id && document.getElementById(id);
  if (target && !target.matches("[data-track]") && target.closest("[data-track]")) {
    let moved = false;
    const stop = () => { moved = true; };
    ["wheel", "touchstart", "keydown", "pointerdown"].forEach((t) => addEventListener(t, stop, { once: true, passive: true }));
    const land = () => {
      if (moved || target.closest("[hidden]")) return;
      if (Math.abs(target.getBoundingClientRect().top) > 24) target.scrollIntoView({ behavior: "instant", block: "start" });
    };
    const later = () => { setTimeout(land, 700); setTimeout(land, 1600); };
    if (document.readyState === "complete") later(); else addEventListener("load", later, { once: true });
  }
}

/* ---------- Fig. 1, the globe (hero) ----------
   three.js is fetched once the page is idle, so the globe is ready before you reach it.
   It's built a screen early, and its fly-in waits until it's actually in view. */
const globeMod = () => import("./globe.js?v=4");
(window.requestIdleCallback || ((f) => setTimeout(f, 1200)))(() => { globeMod().catch(() => {}); });
lazy("#globe-fig", (el) => globeMod().then((m) => m.initGlobe(el)).catch((e) => fail(el, e)), "900px 0px");

/* ---------- hand control: MediaPipe loads on the first press ---------- */
document.querySelectorAll("[data-hand-toggle]").forEach((b) => {
  b.addEventListener("click", async () => {
    try {
      const m = await import("./hands.js?v=2");
      m.toggle(b.getAttribute("aria-pressed") !== "true");
    } catch (e) {
      console.warn(e);
      document.querySelectorAll("[data-hand-msg]").forEach((m) => { m.textContent = "Hand control couldn't load here. The rest of the page works without it."; m.hidden = false; });
    }
  });
});

/* ---------- Fig. 3, one line in 2 forms ----------
   Measured from the original PNGs: the yellow (#ffff00) pixels' extent, as a share of the frame. */
const MEASURED = {
  5: { x: [0.300, 0.700], y: [0.877, 0.917], lines: 1 },
  16: { x: [0.234, 0.769], y: [0.822, 0.917], lines: 2 },
  1: { x: [0.329, 0.667], y: [0.821, 0.917], lines: 2 },
  8: { x: [0.219, 0.792], y: [0.767, 0.917], lines: 3 },
};
(() => {
  const fig = $("#type-fig");
  if (!fig) return;
  const raw = $("[data-type-raw]", fig), rule = $("[data-type-rule]", fig), img = $("[data-type-img]", fig);
  const guides = $("[data-type-guides]", fig), read = $("[data-type-readout]", fig);
  const weekTabs = [...fig.querySelectorAll("[data-week]")];
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const NS = "http://www.w3.org/2000/svg";
  function show(week) {
    const p = WEEKS.find((w) => w.week === week), m = MEASURED[week];
    weekTabs.forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.week === week)));
    img.src = cloudinaryUrl(p.url, 720);
    img.alt = `Week ${week}, with its line burned in near the bottom of the frame`;
    // the string as the data file stores it; the speaker dash shown as its escape
    const json = JSON.stringify(p.subtitle).replace(/\u2014/g, "\\u2014");
    const marked = esc(json).replace(/\\n/g, "<mark>\\n</mark>").replace(/\\u2014/g, "<mark>\\u2014</mark>");
    raw.innerHTML = `<span class="k">"subtitle": </span>${marked}`;
    const rows = p.subtitle.split(/\n/).filter(Boolean).length;
    const talk = p.subtitle.trim().startsWith("\u2014");
    rule.innerHTML = talk
      ? `a conversation: <b>${rows} rows</b> in the data, 1 per speaker<br>on the picture: <b>${m.lines} ${m.lines === 1 ? "line" : "lines"}</b>, a hyphen per speaker`
      : `1 voice: <b>1 row</b> in the data<br>on the picture: <b>${m.lines} ${m.lines === 1 ? "line" : "lines"}</b>`;
    guides.innerHTML = "";
    const W = 1600, H = 900;
    const add = (tag, a) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); guides.appendChild(e); };
    add("line", { class: "tg-axis", x1: W / 2, x2: W / 2, y1: H * 0.62, y2: H });
    add("rect", { class: "tg-band", x: m.x[0] * W - 10, y: m.y[0] * H - 8, width: (m.x[1] - m.x[0]) * W + 20, height: (m.y[1] - m.y[0]) * H + 16 });
    add("line", { class: "tg-line", x1: 0, x2: W, y1: m.y[1] * H, y2: m.y[1] * H });
    read.innerHTML = `<li>${m.lines} ${m.lines === 1 ? "line" : "lines"} on the picture</li><li>ends <b>${(m.y[1] * 100).toFixed(1)}%</b> down</li><li>starts <b>${(m.y[0] * 100).toFixed(1)}%</b> down</li><li>centre <b>${(((m.x[0] + m.x[1]) / 2) * 100).toFixed(1)}%</b> across</li>`;
  }
  weekTabs.forEach((b) => b.addEventListener("click", () => show(+b.dataset.week)));
  show(5);
})();

/* ---------- Fig. 2, 4, 14, 16 and 18: the figures in deep.js ---------- */
const deep = () => import("./deep.js?v=2");
lazy("#ticks-fig", (el) => deep().then((m) => m.initTicks(el)).catch((e) => fail(el, e)));
lazy("#about-fig", (el) => deep().then((m) => m.initAbout(el)).catch((e) => fail(el, e)));
lazy("#walls-fig", (el) => deep().then((m) => m.initWalls(el)).catch((e) => fail(el, e)));
lazy("#arch-fig", (el) => deep().then((m) => m.initArch(el)).catch((e) => fail(el, e)));
lazy("#joy-fig", (el) => deep().then((m) => m.initJoy(el)).catch((e) => fail(el, e)));

/* ---------- Fig. 7, the five views (scrollytelling) ---------- */
lazy("#views-fig", (el) => import("./views.js?v=4").then((m) => m.initViews(el)).catch((e) => fail(el, e)), "600px 0px");

/* ---------- Fig. 17, the hand ---------- */
lazy("#hand-fig", (el) => import("./handfig.js?v=2").then((m) => m.initHandFig(el)).catch((e) => fail(el, e)));

/* ---------- Fig. 9, the strip ---------- */
lazy("#strip-fig", (el) => import("./strip.js?v=3").then((m) => m.initStrip(el)).catch((e) => fail(el, e)));

/* ---------- Fig. 10, the canvas ---------- */
lazy("#canvas-fig", (el) => import("./canvas.js?v=2").then((m) => m.initCanvas(el)).catch((e) => fail(el, e)));

/* ---------- Fig. 11, the card ---------- */
lazy("#card-fig", (el) => import("./cardfig.js?v=2").then((m) => m.initCardFig(el)).catch((e) => fail(el, e)));

/* ---------- Fig. 12, the globe from the side ---------- */
lazy("#side-fig", (fig) => {
  const svg = $("svg", fig), scrub = $("input", fig), outV = $("output", fig), read = $("[data-side-readout]", fig);
  const NS = "http://www.w3.org/2000/svg";
  // the hero's resting distance, worked out the way globe.js does it here
  const heroRest = () => {
    const c = $("#globe-fig .stage-canvas");
    let a = 1.6;
    if (c && c.clientHeight) a = c.clientWidth / c.clientHeight;
    else if (c) {
      // Fig. 1 is in another section of the page, hidden, so it has no box to measure.
      // It's as wide as this figure, and the stylesheet still gives its height.
      const ch = parseFloat(getComputedStyle(c).height), cw = fig.getBoundingClientRect().width;
      if (ch && cw) a = cw / ch;
    }
    const v = 35 * Math.PI / 180, h = Math.atan(Math.tan(v) * a);
    return (R + 0.9) / Math.sin(Math.min(v, h) * 0.97);
  };
  const st = { z: 9, scale: 1, frame: 125 };
  let geo = null;
  function build() {
    const w = svg.getBoundingClientRect().width || 900;
    const narrow = w < 640;
    const zMin = -7.5, zMax = narrow ? 32 : 57;
    const VW = 1000, k = VW / (zMax - zMin);
    const px = VW / w;                       // user units per screen pixel
    const fs = 12 * px;
    const top = 7.2 * k, Y0 = top;           // the axis runs through the sphere's centre
    const rulerY = Y0 + 6.9 * k + 18 * px;
    const VH = rulerY + (narrow ? 94 : 58) * px;
    svg.setAttribute("viewBox", `0 0 ${VW} ${VH}`);
    svg.innerHTML = "";
    const X = (z) => (z - zMin) * k;
    const mk = (tag, a, parent = svg) => { const e = document.createElementNS(NS, tag); for (const n in a) e.setAttribute(n, a[n]); parent.appendChild(e); return e; };
    const clipId = "sd-clip";
    const defs = mk("defs", {});
    const cp = mk("clipPath", { id: clipId }, defs);
    mk("rect", { x: 0, y: Y0 - 7 * k, width: VW, height: 14 * k }, cp);
    const fov = mk("path", { class: "sd-fov", "clip-path": `url(#${clipId})` });
    const g = mk("g", {});
    mk("circle", { class: "sd-sphere", cx: 0, cy: 0, r: R * k }, g);
    // the 80 planes seen from the side: their heights along the axis step evenly
    for (let i = 0; i < COUNT; i++) {
      const p = fib(i);
      const near = (p.x / R + 1) / 2;   // how far round toward the viewer
      mk("circle", { cx: p.z * k, cy: -p.y * k, r: (1.6 + 1.6 * near) * px, class: "sd-dot", opacity: (0.25 + 0.75 * near).toFixed(2) }, g);
    }
    mk("line", { class: "sd-axis", x1: 0, x2: VW, y1: Y0, y2: Y0 });
    // the ruler under it
    mk("line", { class: "sd-axis", x1: X(zMin + 0.3), x2: VW, y1: rulerY, y2: rulerY });
    const rest = heroRest();
    const marks = [[0.5, "0.5 zoom in limit"], [R, "6 surface"], [9, "9 site rests"], [+rest.toFixed(1), `${rest.toFixed(1)} Fig. 1 rests`], [30, "30 zoom out limit"]];
    if (!narrow) marks.push([55, "55 fly-in starts"]);
    else marks[0][1] = "0.5 zoom in";
    marks.forEach(([z, t], j) => {
      mk("line", { class: "sd-mark", x1: X(z), x2: X(z), y1: rulerY - 5 * px, y2: rulerY + 5 * px });
      mk("line", { class: "sd-guide", x1: X(z), x2: X(z), y1: Y0, y2: rulerY - 5 * px });
      const row = narrow ? j : j % 3;
      const anchor = z < 3 ? "start" : X(z) > VW * 0.7 ? "end" : narrow ? "start" : "middle";
      const tx = mk("text", { class: "sd-t sd-t--m", x: X(z) + (anchor === "start" && z >= 3 ? -3 * px : 0), y: rulerY + (19 + row * 15) * px, "text-anchor": anchor, "font-size": fs * 0.95 });
      tx.textContent = t;
    });
    const cam = mk("circle", { class: "sd-cam", r: 6 * px, cy: Y0 });
    const camT = mk("text", { class: "sd-t sd-t--cam", y: Y0 - 14 * px, "text-anchor": "middle", "font-size": fs });
    camT.textContent = "camera";
    geo = { X, Y0, k, g, fov, cam, camT, VH, VW, w };
    paint();
  }
  function paint() {
    if (!geo) return;
    const { X, Y0, k, g, fov, cam, camT, VH } = geo;
    g.setAttribute("transform", `translate(${X(0)} ${Y0}) scale(${st.scale})`);
    const cx = X(st.z);
    cam.setAttribute("cx", cx); camT.setAttribute("x", cx);
    const half = 35 * Math.PI / 180, L = (st.z + 8) * k;
    fov.setAttribute("d", `M${cx - L} ${Y0 - Math.tan(half) * L}L${cx} ${Y0}L${cx - L} ${Y0 + Math.tan(half) * L}`);
    const inside = st.z < R * st.scale;
    read.innerHTML = `<li>camera z <b>${fmt(st.z, 1)}</b></li><li>${inside ? "inside the sphere" : `<b>${fmt(st.z - R * st.scale, 1)}</b> outside the surface`}</li><li>globe scale <b>${fmt(st.scale, 2)}</b></li><li>fly-in frame <b>${Math.round(st.frame)}</b> of 125</li>`;
    scrub.value = st.z; outV.textContent = fmt(st.z, 1);
  }
  let stop = () => {};
  scrub.addEventListener("input", () => { stop(); st.z = +scrub.value; st.scale = 1; st.frame = 125; paint(); });
  $("[data-side-fly]", fig).addEventListener("click", () => {
    // globe.js:437-442: 0.008 a frame, so 125 frames, a straight line from 55 to rest
    stop();
    const p = { t: 0 };
    stop = tween(p, { t: 1 }, {
      duration: 125 / 60, ease: "linear", instant: false,
      onUpdate: () => { st.z = 55 + (9 - 55) * p.t; st.scale = 0.3 + 0.7 * p.t; st.frame = p.t * 125; paint(); },
    });
  });
  new ResizeObserver(build).observe(svg);
  build();
});

/* ---------- Fig. 13, the corridor ---------- */
lazy("#museum-fig", (el) => import("./museum.js?v=2").then((m) => m.initMuseum(el)).catch((e) => fail(el, e)), "300px 0px");

/* ---------- Fig. 19, the address the page asks for ---------- */
lazy("#pipe-fig", (fig) => {
  const photo = WEEKS.find((p) => p.week === 16);   // a 1280 px original
  const img = $("img", fig), scrub = $("input", fig), outW = $("output", fig);
  const url = $("[data-pipe-url]", fig), read = $("[data-pipe-readout]", fig);
  const dprTabs = [...fig.querySelectorAll("[data-dpr]")];
  let dpr = Math.min(3, Math.max(1, Math.round(window.devicePixelRatio || 1)));
  let timer = null, want = "";
  function paint() {
    const w = +scrub.value;
    const used = Math.min(dpr, DPR_SITE_MAX);   // utils.js:1
    const asked = Math.round(w * used);
    outW.textContent = w + " px";
    img.style.width = `min(100%, ${w}px)`;
    dprTabs.forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.dpr === dpr)));
    const u = cloudinaryUrl(photo.url, w, "auto:best", used);
    url.innerHTML = u.replace(/(w_\d+,q_auto:best,f_auto,c_limit)/, "<mark>$1</mark>");
    read.innerHTML = `<li>${w} × ${used}${dpr > DPR_SITE_MAX ? ` (screen is ${dpr}, capped at 3)` : ""} = <b>${asked} px</b> asked for</li><li data-got>…</li>`;
    clearTimeout(timer);
    want = u;
    timer = setTimeout(() => { img.src = u; }, 350);
  }
  img.addEventListener("load", () => {
    if (img.src !== want) return;
    const got = img.naturalWidth;
    const asked = Math.round(+scrub.value * Math.min(dpr, DPR_SITE_MAX));
    const li = $("[data-got]", fig);
    if (li) li.innerHTML = `Cloudinary sent <b>${got} × ${img.naturalHeight}</b>${got < asked ? ", the original's full width (c_limit never enlarges)" : ""}`;
  });
  img.alt = `Week 16, with its subtitle burned in: ${unDash(photo.subtitle).replace(/\n/g, " ")}`;
  scrub.addEventListener("input", paint);
  dprTabs.forEach((b) => b.addEventListener("click", () => { dpr = +b.dataset.dpr; paint(); }));
  paint();
});
