/* The design figures that need a little script: the contrast table, worked out from the
   hex values with the WCAG 2 formula (alpha layers blended first), and the component
   sheet's Copy button and progress bar, with Wire's own timings. */
import { $, $$ } from "./util.js";

const rgb = (hex) => { const h = hex.replace("#", ""); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const over = (c, a, base = [255, 255, 255]) => c.map((v, i) => Math.round(v * a + base[i] * (1 - a))); // colour c at alpha a, on a base, rounded to whole values as the screen paints it
const lum = (c) => {
  const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const [r, g, b] = c.map(f);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const css = (c) => `rgb(${c.map((v) => Math.round(v)).join(",")})`;

export function initContrast(table) {
  $$("tr[data-fg]", table).forEach((tr) => {
    let bg = rgb(tr.dataset.bg);
    if (tr.dataset.a) bg = over(bg, +tr.dataset.a);        // the panel at 60% over white
    let fg = rgb(tr.dataset.fg);
    if (tr.dataset.fa) fg = over(fg, +tr.dataset.fa, bg);  // ink at 70% over its background
    const r = ratio(fg, bg);
    const grade = r >= 7 ? "AAA for body text" : r >= 4.5 ? "AA for body text" : r >= 3 ? "AA for large text only" : "Too low for any text";
    $("td[data-r]", tr).innerHTML = `<b>${r.toFixed(2)}:1</b><span>${grade}</span>`;
    $("th", tr).insertAdjacentHTML("afterbegin", `<i aria-hidden="true" style="background:${css(bg)};color:${css(fg)}">Aa</i>`);
  });
}

export function initComponents(fig) {
  // Copy: says Copied for 1,500ms, then goes back
  const copy = $("[data-fk-copy]", fig);
  let t = 0;
  copy.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText("/checkout/7f3a9c2e"); } catch { /* the label still changes */ }
    copy.textContent = "Copied";
    clearTimeout(t);
    t = setTimeout(() => { copy.textContent = "Copy"; }, 1500);
  });

  // Progress: each press is 8 more sales of a 100 cap, and the bar moves over 500ms
  const fill = $("[data-fk-fill]", fig), sale = $("[data-fk-sale]", fig);
  let sold = 12;
  sale.addEventListener("click", () => {
    sold = sold >= 100 ? 12 : Math.min(100, sold + 8);
    fill.style.width = `${sold}%`;
    sale.textContent = sold >= 100 ? "Start again" : "Sell 8 more";
  });
  sale.textContent = "Sell 8 more";

  // the secondary link is a specimen, so it stays put
  $("[data-fk-link]", fig).addEventListener("click", (e) => e.preventDefault());
}
