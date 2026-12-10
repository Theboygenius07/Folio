/* Measured numbers, drawn: Fig. 7 (frame cost), Fig. 10 (the engine's levels and test
   series) and Fig. 18 (the phone profile). Every number is the game's own, from its
   performance notes, its engine's level table and its test results. Nothing is computed
   here except the pixel counts, which are width × height × ratio². */
import { s, txt, fitSvg, tabs, comma } from "./util.js";

const ink = "#1d1b18", ink2 = "#67625a", ink3 = "#9a958b", rule = "#e0dbd0", bad = "#b8432f";
const tint = () => getComputedStyle(document.body).getPropertyValue("--tint-ink").trim() || "#2a6db0";

/* ---------- Fig. 7 ---------- */
const COST = {
  lamps: {
    say: "The lamps were about 98% of the frame. Turning shadows off saved nothing; lighting only the nearest few saved almost all of it.",
    rows: [
      { label: "As it was: 45 lamps, all lit", ms: 764.8 },
      { label: "Shadow map off", ms: 832.1 },
      { label: "Only the nearest 6 point lights", ms: 21.2 },
      { label: "No point lights at all", ms: 16.7 },
      { label: "Shipped: nearest 8, re-picked 4× a second", ms: 48.3, ship: true, gap: true },
    ],
    max: 840,
  },
  bloom: {
    say: "None of it was the blur. Resolving a multisampled buffer at 2560 × 1440 every frame was the cost, so the sample count is the whole dial.",
    rows: [
      { label: "4 samples", ms: 20, about: true, note: "36 to 42% slower" },
      { label: "2 samples, shipped on laptops", ms: 4, about: true, note: "6%", ship: true },
      { label: "0 samples, shipped on phones", ms: 0, about: true, note: "but no antialiasing at night", ship: true },
    ],
    max: 22,
  },
};

export function mountCost(fig) {
  const svg = fig.querySelector(".pf-bars");
  const say = fig.querySelector(".pf-say");
  let set = "lamps";
  const view = fitSvg(svg, (w) => (w < 560 ? 54 : 38) * COST[set].rows.length + 30, (w, h) => {
    svg.textContent = "";
    const d = COST[set], narrow = w < 560, T = tint();
    // room after the longest bar for its value, and its note where there is one
    const lw = narrow ? 0 : Math.min(300, w * 0.36), vw = narrow ? 78 : d.rows.some((r) => r.note) ? 236 : 84;
    const x0 = lw + (narrow ? 0 : 14), x1 = w - vw;
    const rowH = narrow ? 54 : 38;
    let y = 6;
    d.rows.forEach((r) => {
      if (r.gap) {
        s("line", { x1: 0, x2: w, y1: y + 4, y2: y + 4, stroke: rule, "stroke-dasharray": "3 3" }, svg);
        y += 12;
      }
      const by = narrow ? y + 22 : y + 8;
      txt(svg, narrow ? 0 : lw, narrow ? y + 14 : by + 13, r.label, { "text-anchor": narrow ? "start" : "end", fill: r.ship ? T : ink, "font-size": 13, "font-weight": r.ship ? 600 : 500, style: "font-family: var(--font)" });
      const bw = Math.max(r.ms > 0 ? 2 : 0, ((x1 - x0) * r.ms) / d.max);
      s("rect", { x: x0, y: by, width: bw, height: 18, fill: r.ship ? T : ink3 }, svg);
      if (r.ms === 0) s("line", { x1: x0, x2: x0, y1: by, y2: by + 18, stroke: T, "stroke-width": 2 }, svg);
      const val = r.about && r.ms === 0 ? "close to 0 ms" : (r.about ? "about " : "") + (r.ms % 1 ? r.ms.toFixed(1) : r.ms) + " ms";
      txt(svg, x0 + bw + 8, by + 13, val + (r.note && !narrow ? `, ${r.note}` : ""), { fill: ink, "font-size": 12.5, "font-weight": 600, style: "font-family: var(--mono)" });
      y += rowH;
    });
  });
  const show = (v) => { set = v; say.textContent = COST[v].say; view.redraw(); };
  tabs(fig.querySelector('[aria-label="Which measurement"]'), "data-set", show);
  show("lamps");
  return { start() {}, stop() {} };
}

/* ---------- Fig. 10 ---------- */
const LEVELS = [
  { name: "Easy", depth: 2, ms: 12, slip: 0.35 },
  { name: "Medium", depth: 6, ms: 45, slip: 0.12 },
  { name: "Hard", depth: 11, ms: 150, slip: 0.02, def: true },
  { name: "Ruthless", depth: 20, ms: 420, slip: 0 },
];
const DUELS = [
  { a: "Hard", b: "the old 3 rule opponent", w: 6, d: 4, l: 0 },
  { a: "Ruthless", b: "Medium", w: 10, d: 0, l: 0 },
  { a: "Medium", b: "the old 3 rule opponent", w: 8, d: 0, l: 2 },
];

export function mountLevels(fig) {
  const table = fig.querySelector(".lv-table");
  const duels = fig.querySelector(".lv-duels");
  fitSvg(table, (w) => (w < 520 ? 4 * 68 + 30 : 4 * 40 + 34), (w) => {
    table.textContent = "";
    const T = tint(), narrow = w < 520;
    const c1 = 0, c2 = narrow ? 0 : 118, cw = narrow ? (w - 2 - 28) / 3 : (w - 118 - 32) / 3, gap = narrow ? 14 : 16;
    // depth and time against the deepest level; slips against every move, so 35% fills a third
    const cols = [["searches up to", 20, (l) => `${l.depth} moves`], ["thinks for", 420, (l) => `${l.ms} ms`], ["slips", 1, (l) => `${Math.round(l.slip * 100)}% of moves`]];
    cols.forEach(([h], k) => txt(table, c2 + k * (cw + gap), 14, h, { class: "ann", "font-size": 11.5 }));
    const key = ["depth", "ms", "slip"];
    LEVELS.forEach((l, i) => {
      const y = (narrow ? 38 : 34) + i * (narrow ? 68 : 40);
      txt(table, c1, narrow ? y + 4 : y + 14, l.name + (l.def && narrow ? ", the default" : ""), { fill: l.def ? T : ink, "font-size": 13.5, "font-weight": 600, style: "font-family: var(--font)" });
      if (l.def && !narrow) txt(table, c1, y + 30, "the default", { fill: T, "font-size": 12, style: "font-family: var(--font)" });
      cols.forEach(([, max, fmt], k) => {
        const x = c2 + k * (cw + gap), by = narrow ? y + 12 : y + 4;
        s("rect", { x, y: by, width: cw, height: 14, fill: "none", stroke: rule }, table);
        s("rect", { x, y: by, width: Math.max(l[key[k]] ? 2 : 0, (cw * l[key[k]]) / max), height: 14, fill: l.def ? T : ink3 }, table);
        txt(table, x, by + 28, fmt(l), { fill: ink, "font-size": 12, "font-weight": 600, style: "font-family: var(--mono)" });
      });
    });
  });
  // on a phone the score goes under the games instead of after them
  const rowH = (w) => (w < 520 ? 72 : 54);
  fitSvg(duels, (w) => 3 * rowH(w) + 30, (w) => {
    duels.textContent = "";
    const narrow = w < 520, RH = rowH(w);
    const T = tint(), cell = Math.min(30, (narrow ? w + 3 : w - 190) / 10);
    DUELS.forEach((d, i) => {
      const y = 6 + i * RH;
      txt(duels, 0, y + 12, `${d.a} against ${d.b}`, { fill: ink, "font-size": 13, "font-weight": 600, style: "font-family: var(--font)" });
      const games = [...Array(d.w).fill("w"), ...Array(d.d).fill("d"), ...Array(d.l).fill("l")];
      games.forEach((g, k) => s("rect", { x: k * cell, y: y + 20, width: cell - 3, height: 16, fill: g === "w" ? T : g === "d" ? "#cfc9bd" : bad }, duels));
      txt(duels, narrow ? 0 : 10 * cell + 6, narrow ? y + 54 : y + 33, `${d.w} won, ${d.d} drawn, ${d.l} lost`, { fill: ink2, "font-size": 12, style: "font-family: var(--mono)" });
    });
    const ky = 3 * RH + 22;
    [[T, "won"], ["#cfc9bd", "drawn"], [bad, "lost"]].forEach(([c, l], k) => {
      s("rect", { x: k * 78, y: ky - 10, width: 12, height: 12, fill: c }, duels);
      txt(duels, k * 78 + 18, ky, l, { class: "ann", "font-size": 11.5 });
    });
  });
  return { start() {}, stop() {} };
}

/* ---------- Fig. 18 ---------- */
const SCREEN = { w: 844, h: 390 };
const RUNS = [
  { mood: "Night", high: [13.5, 25.3], low: [5.4, 10.6] },
  { mood: "Day", high: [12.3, 23.5], low: [5.0, 10.0] },
];

export function mountProfile(fig) {
  const px = fig.querySelector(".ph-px");
  const ms = fig.querySelector(".ph-ms");
  fitSvg(px, (w) => Math.round((w * SCREEN.h) / SCREEN.w) + 46, (w, h) => {
    px.textContent = "";
    const T = tint(), W = w - 2, sc = W / (SCREEN.w * 3), H = SCREEN.h * 3 * sc;
    s("rect", { x: 1, y: 1, width: W, height: H, fill: "none", stroke: ink3, "stroke-width": 1.2 }, px);
    s("rect", { x: 1, y: 1, width: SCREEN.w * 1.5 * sc, height: SCREEN.h * 1.5 * sc, fill: T, "fill-opacity": 0.16, stroke: T, "stroke-width": 1.5 }, px);
    txt(px, 10, 20, `at 1.5: ${comma(SCREEN.w * 1.5)} × ${comma(SCREEN.h * 1.5)}`, { fill: T, "font-size": 12.5, "font-weight": 600, style: "font-family: var(--font)" });
    txt(px, 10, 36, `${comma(SCREEN.w * 1.5 * SCREEN.h * 1.5)} px`, { fill: T, "font-size": 12, style: "font-family: var(--mono)" });
    txt(px, W - 8, H - 26, `at 3: ${comma(SCREEN.w * 3)} × ${comma(SCREEN.h * 3)}`, { "text-anchor": "end", fill: ink, "font-size": 12.5, "font-weight": 600, style: "font-family: var(--font)" });
    txt(px, W - 8, H - 10, `${comma(SCREEN.w * 3 * SCREEN.h * 3)} px`, { "text-anchor": "end", fill: ink2, "font-size": 12, style: "font-family: var(--mono)" });
    txt(px, 0, H + 26, "The phone profile draws a quarter of the pixels.", { class: "ann", "font-size": 12 });
  });
  fitSvg(ms, () => 2 * 96 + 34, (w) => {
    ms.textContent = "";
    // the profile names sit in their own column, so a short bar never has to hold one
    const T = tint(), L = 66, R = 122, max = 26, X = (v) => L + ((w - L - R) * v) / max;
    const font = "font-family: var(--font)", mono = "font-family: var(--mono)";
    RUNS.forEach((r, i) => {
      const y = 4 + i * 96;
      txt(ms, 0, y + 12, r.mood, { fill: ink, "font-size": 13.5, "font-weight": 600, style: font });
      [["Laptop", r.high, ink3], ["Phone", r.low, T]].forEach(([lab, [med, p95], c], k) => {
        const by = y + 22 + k * 32;
        txt(ms, 0, by + 14, lab, { fill: ink2, "font-size": 12.5, style: font });
        s("rect", { x: L, y: by, width: X(p95) - L, height: 20, fill: c, "fill-opacity": 0.28 }, ms);
        s("rect", { x: L, y: by, width: X(med) - L, height: 20, fill: c }, ms);
        txt(ms, X(p95) + 6, by + 14, `${med.toFixed(1)} and ${p95.toFixed(1)} ms`, { fill: ink, "font-size": 12, "font-weight": 600, style: mono });
      });
    });
    const ky = 2 * 96 + 22;
    s("rect", { x: L, y: ky - 10, width: 12, height: 12, fill: ink3 }, ms);
    txt(ms, L + 18, ky, "median", { class: "ann", "font-size": 11.5 });
    s("rect", { x: L + 80, y: ky - 10, width: 12, height: 12, fill: ink3, "fill-opacity": 0.28 }, ms);
    txt(ms, L + 98, ky, "slowest 5%", { class: "ann", "font-size": 11.5 });
  });
  return { start() {}, stop() {} };
}
