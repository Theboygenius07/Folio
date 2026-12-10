/* Fig. 19: the flat type over the scene, first version against shipped, laid
   out at a real screen size and scaled down to fit. Every value is the
   source's CSS (style.css #wordmark span, header.ui, .scrub, and the 760px
   rules), resolved to pixels for the chosen screen, so the widths in the
   readout are measured from real text, not estimated.
   Fig. 20: the caption. drawCaption (materials.js:349-404) ported to a 2D
   canvas, set on a stand-in card with neutral words, against the first
   version's screen text (13px, 230px wide, right-aligned off the card). */
import { bindTabs, bindRange } from "./svgkit.js";

const SCREENS = { phone: [390, 844], laptop: [1440, 900], wide: [1920, 1080] };
const clampPx = (lo, v, hi) => Math.min(hi, Math.max(lo, v));
function spec(ver, w) {
  const narrow = w <= 760;
  if (ver === "first") return {
    word: { size: clampPx(70, 0.12 * w, 210), weight: 700, track: -0.03, opacity: 0.55, max: null },
    mark: { size: 13, track: 0.04, weight: 600, lh: 1.35, opacity: 0.9, pad: [28, 34] },
    scrub: { size: 10, gap: 14, track: Math.min(0.30 * w, 340), top: 30 },
  };
  return {
    word: narrow ? { size: clampPx(38, 0.13 * w, 92), weight: 600, track: -0.005, opacity: 0.44, max: 0.92 * w }
                 : { size: clampPx(58, 0.105 * w, 176), weight: 600, track: -0.005, opacity: 0.44, max: 0.88 * w },
    mark: narrow ? { size: 11, track: 0.07, weight: 700, lh: 1.28, opacity: 0.92, pad: [18, 20] }
                 : { size: 13, track: 0.09, weight: 700, lh: 1.28, opacity: 0.92, pad: [28, 34] },
    scrub: narrow ? { size: 9, gap: 10, track: Math.min(0.46 * w, 220), top: 20 } : { size: 10, gap: 14, track: Math.min(0.30 * w, 340), top: 30 },
  };
}

export function mountType(fig) {
  const box = fig.querySelector(".ty-box");
  const vp = box.querySelector(".ty-vp");
  const word = vp.querySelector(".ty-word span");
  const mark = vp.querySelector(".ty-mark");
  const scrub = vp.querySelector(".ty-scrub");
  const bar = scrub.querySelector("i");
  const read = fig.querySelector(".ty-read");
  let ver = "ship", scr = "laptop";

  function lay() {
    const [w, h] = SCREENS[scr], s = spec(ver, w);
    vp.style.width = w + "px"; vp.style.height = h + "px";
    const avail = box.clientWidth, maxH = Math.min(460, Math.max(300, window.innerHeight * 0.55));
    const k = Math.min(avail / w, maxH / h);
    vp.style.transform = `scale(${k})`;
    box.style.height = Math.round(h * k) + "px";
    vp.style.left = Math.round((avail - w * k) / 2) + "px";
    Object.assign(word.style, {
      fontSize: s.word.size + "px", fontWeight: s.word.weight, letterSpacing: s.word.track + "em",
      opacity: s.word.opacity, maxWidth: s.word.max ? s.word.max + "px" : "none",
      textWrap: ver === "ship" ? "balance" : "wrap", transform: `translateY(${-0.04 * h}px)`,
    });
    Object.assign(mark.style, {
      fontSize: s.mark.size + "px", letterSpacing: s.mark.track + "em", fontWeight: s.mark.weight,
      lineHeight: s.mark.lh, opacity: s.mark.opacity, padding: `${s.mark.pad[0]}px ${s.mark.pad[1]}px`,
    });
    Object.assign(scrub.style, { fontSize: s.scrub.size + "px", gap: s.scrub.gap + "px", top: s.scrub.top + "px" });
    bar.style.width = s.scrub.track + "px";
    // measure the real text
    const r = word.getBoundingClientRect();
    const lines = Math.round(r.height / k / (s.word.size * 1.15));
    const range = document.createRange(); range.selectNodeContents(word);
    const rects = [...range.getClientRects()];
    const textW = rects.length ? Math.max(...rects.map((q) => q.width)) / k : r.width / k;
    read.innerHTML = `<li>screen <b>${w} × ${h}</b></li><li>name <b>${Math.round(s.word.size)} px</b>, weight ${s.word.weight}</li><li>widest line <b>${Math.round((textW / w) * 100)}%</b> of the width</li><li>lines <b>${Math.max(1, lines)}</b></li><li>corner mark <b>${s.mark.size} px</b>, ${s.mark.track}em</li>`;
  }
  bindTabs(fig, "[data-ty-v]", (b) => { ver = b.dataset.tyV; lay(); });
  bindTabs(fig, "[data-ty-s]", (b) => { scr = b.dataset.tyS; lay(); });
  new ResizeObserver(lay).observe(box);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(lay);
  lay();
  return { start() {}, stop() {} };
}

/* ---------- the caption ---------- */
const CAPTION_FONT = 0.111, CAPTION_LEAD = 1.16, CAPTION_MEASURE = 7.0, CAPTION_OVERHANG = 0.20, CAPTION_MARGIN = 0.7;
const WORDS = {
  short: "Words go here",
  mid: "A caption of a few words, wrapped",
  long: "A longer caption that has to wrap onto a few more lines than most",
};

function drawStandIn(ctx, x, y, w, h) {
  // a stand-in photo: dark on the left, a lit wall on the right, like the
  // card the halo was tuned on. Flat fills, no image.
  const r = h * 0.045;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.clip();
  ctx.fillStyle = "#2a3229"; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "#c9d2c4"; ctx.fillRect(x + w * 0.42, y, w * 0.58, h);
  ctx.fillStyle = "#e3e8df"; ctx.fillRect(x + w * 0.42, y + h * 0.3, w * 0.24, h * 0.7);
  ctx.restore();
}

export function mountCaption(fig) {
  const cv = fig.querySelector(".cp-cv");
  const read = fig.querySelector(".cp-read");
  let ver = "ship", which = "mid", cardH = 0.34; // fraction of a 900px screen
  const scrub = bindRange(fig.querySelector(".cp-scrub"), (v) => { cardH = 0.15 + v * (0.40 - 0.15); draw(); }, 2);

  function draw() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = cv.clientWidth, H = cv.clientHeight;
    if (!W || !H) return;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#475c49"; ctx.fillRect(0, 0, W, H);
    // the screen is 900px tall; this canvas shows it at H / 900
    const k = H / 900;
    const ch = cardH * 900 * k, cw = ch * 16 / 9;
    const cx = W * 0.56 - cw / 2, cy = (H - ch) / 2;
    drawStandIn(ctx, cx, cy, cw, ch);
    const text = WORDS[which];
    let lines = 0, fontPx;
    if (ver === "ship") {
      const font = CAPTION_FONT * ch, lead = CAPTION_LEAD * font, measure = CAPTION_MEASURE * font;
      const x = cx - CAPTION_OVERHANG * measure;
      ctx.font = `700 ${font}px Didot, "Bodoni 72", Georgia, "Times New Roman", Times, serif`;
      ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
      const out = []; let line = "";
      for (const w of text.split(/\s+/)) { const n = line ? line + " " + w : w; if (line && ctx.measureText(n).width > measure) { out.push(line); line = w; } else line = n; }
      if (line) out.push(line);
      const top = cy + ch / 2 - (out.length * lead) / 2;
      ctx.shadowColor = "rgba(6, 16, 9, 0.62)"; ctx.shadowBlur = font * 0.7 * dpr; ctx.shadowOffsetY = font * 0.05 * dpr;
      ctx.fillStyle = "#fff";
      for (let p = 0; p < 3; p++) {
        if (p === 2) { ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; }
        out.forEach((s, i) => ctx.fillText(s, x, top + i * lead + font * 0.8));
      }
      lines = out.length; fontPx = font / k;
    } else {
      // first version: screen text to the left of the card, right-aligned, 13px whatever the card
      const fpx = 13 * k; // 13 css px on a 900px screen, drawn at this scale
      ctx.font = `400 ${fpx}px ui-sans-serif, -apple-system, "Helvetica Neue", sans-serif`;
      ctx.textAlign = "right"; ctx.textBaseline = "alphabetic";
      const maxW = 230 * k, lead = 1.45 * fpx;
      const out = []; let line = "";
      for (const w of text.split(/\s+/)) { const n = line ? line + " " + w : w; if (line && ctx.measureText(n).width > maxW) { out.push(line); line = w; } else line = n; }
      if (line) out.push(line);
      const top = cy + ch / 2 - (out.length * lead) / 2;
      ctx.shadowColor = "rgba(6, 16, 9, 0.6)"; ctx.shadowBlur = 14 * k * dpr; ctx.shadowOffsetY = 1 * k * dpr;
      ctx.fillStyle = "rgba(233, 240, 231, 0.9)";
      out.forEach((s, i) => ctx.fillText(s, cx - 6 * k, top + i * lead + fpx));
      lines = out.length; fontPx = 13;
    }
    ctx.shadowColor = "transparent";
    scrub.show((cardH - 0.15) / 0.25, Math.round(cardH * 100) + "%");
    read.innerHTML = `<li>card <b>${Math.round(cardH * 900)} px</b> tall on a 900 px screen</li><li>type <b>${fontPx.toFixed(1)} px</b></li><li>lines <b>${lines}</b></li>` +
      (ver === "ship" ? `<li>hangs <b>${Math.round(CAPTION_OVERHANG * CAPTION_MEASURE * CAPTION_FONT * cardH * 900)} px</b> off the card</li>` : `<li>size <b>fixed</b></li>`);
  }
  bindTabs(fig, "[data-cp-v]", (b) => { ver = b.dataset.cpV; draw(); });
  bindTabs(fig, "[data-cp-w]", (b) => { which = b.dataset.cpW; draw(); });
  new ResizeObserver(draw).observe(cv);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  draw();
  return { start() {}, stop() {} };
}
