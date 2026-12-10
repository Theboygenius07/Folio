/* Small SVG helpers shared by the newer figures (the older ones keep their own
   copies in plots.js). Every SVG is laid out in real pixels, viewBox = its
   client size, so labels stay 12px on any screen. */
export const NS = "http://www.w3.org/2000/svg";
export const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
};
export const text = (parent, x, y, s, cls = "ann", anchor = "start") => {
  const t = el("text", { x, y, class: cls, "text-anchor": anchor }, parent);
  t.textContent = s;
  return t;
};
/* a key, one row per series: a short sample of the line (or a dot), then its label */
export function legend(parent, x, y, rows, gap = 17) {
  rows.forEach((r, i) => {
    const yy = y + i * gap;
    if (r.dot) el("circle", { cx: x + 10, cy: yy - 4, r: 3.2, class: r.dot }, parent);
    else el("line", { x1: x, x2: x + 20, y1: yy - 4, y2: yy - 4, class: r.cls }, parent);
    text(parent, x + 28, yy, r.label, "ann");
  });
}
export const pts = (arr) => arr.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");

/* build(W, H) redraws the static layer whenever the SVG changes size */
export function fitSvg(svg, build) {
  let W = 0, H = 0;
  const go = () => {
    const w = Math.round(svg.clientWidth), h = Math.round(svg.clientHeight);
    if (!w || !h || (w === W && h === H)) return;
    W = w; H = h;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.replaceChildren();
    build(W, H);
  };
  new ResizeObserver(go).observe(svg);
  go();
  return go;
}

/* a range input bound to a 0..1 value */
export function bindRange(label, onInput, digits = 3) {
  const input = label.querySelector("input"), out = label.querySelector("output");
  const max = +input.max, min = +input.min || 0;
  const show = (v, txt) => { input.value = String(Math.round(min + v * (max - min))); if (out) out.textContent = txt ?? v.toFixed(digits); };
  input.addEventListener("input", () => onInput((+input.value - min) / (max - min)));
  return { input, show };
}

/* tabs: buttons with data-k, one selected (role=tab) or pressed */
export function bindTabs(root, sel, onPick) {
  const bs = [...root.querySelectorAll(sel)];
  const attr = bs[0] && bs[0].getAttribute("role") === "tab" ? "aria-selected" : "aria-pressed";
  const pick = (b) => { bs.forEach((x) => x.setAttribute(attr, String(x === b))); onPick(b); };
  bs.forEach((b) => b.addEventListener("click", () => pick(b)));
  return { pick: (k) => { const b = bs.find((x) => Object.values(x.dataset).includes(k)); if (b) pick(b); } };
}

export const smoothstep = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
