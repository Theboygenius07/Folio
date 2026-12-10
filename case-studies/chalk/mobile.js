/*
 * chalk case study, Mobile: the landing demo at a phone's width, zooming to what chalk marks the way the real one does.
 */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fig = document.getElementById("fig-zoom");
  if (!fig) return;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const wrap = fig.querySelector(".zm-wrap");
  const view = fig.querySelector("[data-zm-view]");
  const scene = fig.querySelector("[data-zm-scene]");
  const notch = fig.querySelector(".zm-notch");
  const ring = fig.querySelector(".zm-ring");
  const tag = fig.querySelector(".zm-tag");
  const width = fig.querySelector("[data-zm-width]");
  const wOut = fig.querySelector("[data-zm-w]");
  const read = fig.querySelector("[data-zm-read]");
  const modes = [...fig.querySelectorAll("[data-zm-mode]")];
  const nextBtn = fig.querySelector("[data-zm-next]");
  const marks = [...scene.querySelectorAll("[data-zm-mark]")];

  /* The landing's constants: a 760px design; below 0.62 of it, zoom so the mark is drawn at 0.8 of its real size,
     never past 1.8x, with 44px of room around it, in 700ms; the notch keeps its place and size. */
  const DW = 760, DH = 500, NOTCH_H = 37;
  const ZOOM_BELOW = 0.62, ZOOM_TO = 0.8, ZOOM_MAX = 1.8, ZOOM_PAD = 44, ZOOM_MS = 700;
  scene.style.setProperty("--zm-ms", `${reduce ? 0 : ZOOM_MS}ms`);

  let mode = "zoom", at = 0, timer = 0, seen = false, shown = -1;

  /* Where a mark is, in the scene's own 760px units. */
  const box = (el) => {
    let x = 0, y = 0, n = el;
    while (n && n !== scene) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { l: x, t: y, r: x + el.offsetWidth, b: y + el.offsetHeight, w: el.offsetWidth, h: el.offsetHeight };
  };

  function render() {
    const avail = wrap.clientWidth;
    if (!avail) return;
    width.max = String(Math.min(DW, Math.floor(avail)));
    const vw = Math.min(Number(width.value), avail);
    wOut.textContent = `${Math.round(vw)}px`;
    const s = vw / DW;
    view.style.width = `${vw}px`;
    view.style.height = `${Math.round(DH * s)}px`;
    notch.style.width = `${Math.round(209 * s)}px`;
    notch.style.height = `${Math.round(NOTCH_H * s)}px`;

    const m = marks[at];
    const f = box(m);
    const pad = 6;
    Object.assign(ring.style, { left: `${f.l - pad}px`, top: `${f.t - pad}px`, width: `${f.w + pad * 2}px`, height: `${f.h + pad * 2}px` });
    tag.textContent = m.dataset.zmMark;
    tag.style.left = `${f.l}px`; tag.style.top = `${f.b + 10}px`;
    if (shown !== at) { shown = at; ring.classList.remove("is-on"); void ring.offsetWidth; ring.classList.add("is-on"); }

    let z = 1, tx = 0, ty = 0;
    if (mode === "zoom" && s < ZOOM_BELOW) {
      z = Math.min(ZOOM_MAX, ZOOM_TO / s, DW / (f.w + ZOOM_PAD * 2), (DH - NOTCH_H) / (f.h + ZOOM_PAD * 2));
      if (z < 1.08) z = 1;
    }
    if (z > 1) {
      /* Centre the mark in the room below the notch, then keep the view inside the demo. */
      const cx = (f.l + f.r) / 2, cy = (f.t + f.b) / 2;
      tx = clamp(DW / 2 - cx * z, DW - DW * z, 0);
      ty = clamp(NOTCH_H + (DH - NOTCH_H) / 2 - cy * z, DH - DH * z, 0);
    }
    scene.style.transform = `scale(${s}) translate(${tx}px, ${ty}px) scale(${z})`;
    const drawn = f.w * s * z, plain = f.w * s;
    read.innerHTML = s >= ZOOM_BELOW
      ? `At <b>${Math.round(vw)}px</b> the demo is drawn at <b>${s.toFixed(2)}</b> of its size, above 0.62, so it stays whole. The ringed control is <b>${Math.round(plain)}px</b> wide.`
      : mode === "zoom"
        ? `At <b>${Math.round(vw)}px</b> the demo is drawn at <b>${s.toFixed(2)}</b> of its size. Zoomed <b>${z.toFixed(2)}x</b>, the ringed control is <b>${Math.round(drawn)}px</b> wide, not ${Math.round(plain)}px, and the notch hasn’t moved.`
        : `At <b>${Math.round(vw)}px</b> the demo is drawn at <b>${s.toFixed(2)}</b> of its size, and the ringed control is <b>${Math.round(plain)}px</b> wide.`;
  }

  const go = (i) => { at = (i + marks.length) % marks.length; render(); };
  const loop = () => { clearTimeout(timer); if (reduce || !seen) return; timer = setTimeout(() => { go(at + 1); loop(); }, 2600); };
  width.addEventListener("input", render);
  nextBtn.addEventListener("click", () => { go(at + 1); loop(); });
  modes.forEach((b) => b.addEventListener("click", () => { mode = b.dataset.zmMode; modes.forEach((x) => x.setAttribute("aria-checked", String(x === b))); render(); }));
  new IntersectionObserver((es) => { seen = es.some((e) => e.isIntersecting); loop(); }, { threshold: 0.3 }).observe(fig);
  /* The section may be hidden at load, so the starting width is set the first time it has a size. */
  let lastW = 0, inited = false;
  new ResizeObserver(() => {
    const w = wrap.clientWidth;
    if (!w) return;
    if (!inited) { inited = true; width.max = String(Math.min(DW, Math.floor(w))); width.value = String(Math.min(390, Math.floor(w))); }
    if (Math.abs(w - lastW) > 1) { lastW = w; if (Number(width.value) > w) width.value = String(Math.floor(w)); render(); }
  }).observe(wrap);
  render();
})();
