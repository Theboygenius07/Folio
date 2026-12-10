/* Fig. 13: the same scroll on a laptop and on a phone. Every alive card is
   placed by the shipped update (rig.js shippedCard) and drawn as its bowed
   outline, projected through the shipped camera. The camera's fov is
   vertical, so she frames the same on any screen; the cards do not.
   The phone fit is two lines of the source (cards.js:408, 505):
     radius *= 0.46 + 0.54 * min(1, aspect / 1.6)
     height  = min(height, 0.82 * aspect / (16 / 9))
   "Without the fit" runs the same cards with both lines switched off. */
import { K, sampleCamera, warpScroll, shippedCards, shippedCard, makeView, clamp } from "./rig.js";
import { el, text, fitSvg, bindRange, bindTabs } from "./svgkit.js";

const cards = shippedCards(21);
const SCREENS = {
  laptop: { w: 1440, h: 900, fit: true, label: "1440 × 900" },
  phone: { w: 390, h: 844, fit: true, label: "390 × 844" },
  raw: { w: 390, h: 844, fit: false, label: "390 × 844, no fit" },
};

/* the bowed card's outline in its own space (scene-kit clothGeometry) */
const OUTLINE = (() => {
  const r = K.R_TIGHT * K.BEND_SLACK, w = K.W, h = K.H, N = 10, out = [];
  const z = (x, y) => -(r - Math.sqrt(Math.max(r * r - x * x, 0))) + Math.cos((y / h) * Math.PI) * K.SAG;
  for (let i = 0; i <= N; i++) { const x = -w / 2 + (w * i) / N; out.push([x, h / 2, z(x, h / 2)]); }
  for (let i = N; i >= 0; i--) { const x = -w / 2 + (w * i) / N; out.push([x, -h / 2, z(x, -h / 2)]); }
  return out;
})();

/* three's default Euler order XYZ: v' = Rx(Ry(Rz v)) */
function place(p, st) {
  let [x, y, z] = p;
  x *= st.scale; y *= st.scale; z *= st.scale;
  let c = Math.cos(st.rotZ), s = Math.sin(st.rotZ);
  [x, y] = [x * c - y * s, x * s + y * c];
  c = Math.cos(st.rotY); s = Math.sin(st.rotY);
  [x, z] = [x * c + z * s, -x * s + z * c];
  c = Math.cos(st.rotX); s = Math.sin(st.rotX);
  [y, z] = [y * c - z * s, y * s + z * c];
  return [x + st.x, y + st.y, z + st.z];
}

export function mountPhone(fig) {
  const svg = fig.querySelector(".ph-svg");
  const read = fig.querySelector(".ph-read");
  let screen = "phone", t = 0.3, box = null, layer = null;

  const scrub = bindRange(fig.querySelector(".ph-scrub"), (v) => { t = v; draw(); }, 2);
  bindTabs(fig, "[data-ph]", (b) => { screen = b.dataset.ph; layoutFrame(); draw(); });

  let W = 0, H = 0;
  fitSvg(svg, (w, h) => { W = w; H = h; layoutFrame(); draw(); });

  function layoutFrame() {
    if (!W) return;
    svg.replaceChildren();
    const sc = SCREENS[screen], ar = sc.w / sc.h;
    const padT = 26, padB = 10, padX = 10;
    let fh = H - padT - padB, fw = fh * ar;
    if (fw > W - 2 * padX) { fw = W - 2 * padX; fh = fw / ar; }
    const x0 = (W - fw) / 2, y0 = padT + (H - padT - padB - fh) / 2;
    box = { x0, y0, fw, fh, ar };
    const clipId = "ph-clip-" + Math.random().toString(36).slice(2, 7);
    const defs = el("defs", {}, svg);
    el("rect", { x: x0, y: y0, width: fw, height: fh }, el("clipPath", { id: clipId }, defs));
    // the overflow stays inside the figure, below the label, clear of the tabs and the slider
    el("rect", { x: 0, y: 22, width: W, height: H - 22 }, el("clipPath", { id: clipId + "o" }, defs));
    text(svg, x0, 16, sc.label, "ann pl-title");
    // the overflow, drawn faint, so cards that leave the screen still show
    layer = { out: el("g", { class: "ph-out", "clip-path": `url(#${clipId}o)` }, svg), inn: el("g", { "clip-path": `url(#${clipId})` }, svg) };
    el("rect", { x: x0, y: y0, width: fw, height: fh, class: "ph-frame" }, svg);
  }

  function draw() {
    if (!box) return;
    const sc = SCREENS[screen];
    const s = sampleCamera(t);
    const cam = { x: s.x, y: s.y, z: s.z, fov: s.fov, aspect: box.ar };
    const rule = sc.fit ? cam : { ...cam, aspect: 1.6 }; // no fit: the laptop's rules on a phone
    const view = makeView(cam, s.tgtY, box.ar);
    const rope = warpScroll(t);
    const X = (nx) => box.x0 + (nx + 1) / 2 * box.fw;
    const Y = (ny) => box.y0 + (1 - ny) / 2 * box.fh;
    layer.out.replaceChildren(); layer.inn.replaceChildren();

    // her: a 0.36 m wide, 2 m tall upright at the origin
    const herD = view(0, 1, 0).w;
    const corners = [[-0.18, 0], [0.18, 0], [0.18, 2], [-0.18, 2]].map(([a, b]) => view(a * Math.cos(Math.atan2(s.x, s.z)), b, -a * Math.sin(Math.atan2(s.x, s.z))));
    const herPts = corners.map((p) => X(p.x).toFixed(1) + "," + Y(p.y).toFixed(1)).join(" ");

    const live = [];
    for (const c of cards) {
      const st = shippedCard(c, rule, rope, s.tgtY);
      if (!st.on) continue;
      const proj = OUTLINE.map((p) => { const q = place(p, st); return view(q[0], q[1], q[2]); });
      const ctr = view(st.x, st.y, st.z);
      live.push({ c, st, proj, ctr });
    }
    live.sort((a, b) => b.ctr.w - a.ctr.w);
    let inFrame = 0, cut = 0, widest = 0, featured = null, bf = 0.05;
    const herAt = live.findIndex((l) => l.ctr.w < herD);
    const drawHer = (g) => el("polygon", { points: herPts, class: "ph-her" }, g);
    live.forEach((l, k) => {
      if (k === herAt) { drawHer(layer.inn); }
      const ptsStr = l.proj.map((p) => X(p.x).toFixed(1) + "," + Y(p.y).toFixed(1)).join(" ");
      const cls = "ph-card" + (l.ctr.w > herD ? " is-behind" : "");
      el("polygon", { points: ptsStr, class: "ph-ghost" }, layer.out);
      const poly = el("polygon", { points: ptsStr, class: cls }, layer.inn);
      l.poly = poly;
      const xs = l.proj.map((p) => p.x), ys = l.proj.map((p) => p.y);
      const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
      if (Math.abs(l.ctr.x) <= 1 && Math.abs(l.ctr.y) <= 1) inFrame++;
      if (minX < -1 || maxX > 1 || minY < -1 || maxY > 1) cut++;
      widest = Math.max(widest, (maxX - minX) / 2);
      if (l.st.focus > bf) { bf = l.st.focus; featured = l; }
    });
    if (herAt === -1) drawHer(layer.inn);
    if (featured) featured.poly.classList.add("is-feat");

    const factor = sc.fit ? K.R_FIT_MIN + (1 - K.R_FIT_MIN) * Math.min(1, box.ar / K.ASPECT_REF) : 1;
    const cap = sc.fit ? Math.min(K.S_MAX, K.CARD_MAX_W * box.ar / (16 / 9)) : K.S_MAX;
    scrub.show(t, t.toFixed(2));
    read.innerHTML =
      `<li>cards alive <b>${live.length}</b></li>` +
      `<li>cut by the edge <b>${cut}</b></li>` +
      `<li>widest card <b>${Math.round(widest * 100)}%</b> of the width</li>` +
      `<li>rope radius <b>×${factor.toFixed(2)}</b></li>` +
      `<li>tallest allowed <b>${Math.round(cap * 100)}%</b> of the height</li>`;
  }

  return { start() {}, stop() {} };
}
