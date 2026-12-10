/* The first version's hover card beside the one that replaced it. Left: a port of the old
   card's particles (one per 1,100 square pixels, never fewer than 14, radius 1.2 at 0.4
   opacity, up to 0.15px a frame each way, wrapping at the edges, faded in over 300ms),
   over the static grid it sat on. The old card's spotlight glow is left out. Right: the
   repelling grid that replaced it, from dots.js. */
import { S, $, playGate } from "./util.js";
import { repelGrid, track, sizeCanvas } from "./dots.js";

const DENSITY = 1100, RADIUS = 1.2, ALPHA = 0.4, SPEED = 0.3;

function oldCard(card) {
  const canvas = $("canvas", card);
  let ctx, w = 0, h = 0, dots = [], on = false, fade = 0, count = 0;
  const g = {
    get count() { return count; },
    layout() {
      const r = card.getBoundingClientRect(); w = r.width; h = r.height;
      ctx = sizeCanvas(canvas, w, h);
      count = Math.max(14, Math.round((w * h) / DENSITY));
      dots = Array.from({ length: count }, () => ({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * SPEED, vy: (Math.random() - 0.5) * SPEED }));
    },
    set(v) { on = v; },
    draw(dt, moving) {
      if (!ctx) return;
      fade += ((on ? 1 : 0) - fade) * Math.min(1, dt / 0.3 * 2.2); // close to a 300ms fade
      if (Math.abs(fade - (on ? 1 : 0)) < 0.01) fade = on ? 1 : 0;
      ctx.clearRect(0, 0, w, h);
      // the static grid the card sat on: 16px apart, 0.14 opacity
      ctx.fillStyle = "rgba(11, 11, 12, 0.14)";
      ctx.beginPath();
      for (let y = 9; y < h; y += 16) for (let x = 9; x < w; x += 16) { ctx.moveTo(x + 1, y); ctx.arc(x, y, 1, 0, Math.PI * 2); }
      ctx.fill();
      if (fade <= 0) return;
      const k = dt * 60;
      ctx.fillStyle = `rgba(11, 11, 12, ${(ALPHA * fade).toFixed(3)})`;
      ctx.beginPath();
      for (const d of dots) {
        if (moving) {
          d.x += d.vx * k; d.y += d.vy * k;
          if (d.x < 0) d.x += w; else if (d.x > w) d.x -= w;
          if (d.y < 0) d.y += h; else if (d.y > h) d.y -= h;
        }
        ctx.moveTo(d.x + RADIUS, d.y);
        ctx.arc(d.x, d.y, RADIUS, 0, Math.PI * 2);
      }
      ctx.fill();
    },
  };
  return g;
}

export function initHover(fig) {
  const oldEl = $('[data-fh="old"]', fig), newEl = $('[data-fh="new"]', fig);
  const old = oldCard(oldEl);
  const fresh = repelGrid($("canvas", newEl));
  const nOut = $('b[data-fh="n"]', fig), offOut = $('b[data-fh="off"]', fig);
  let enabled = !S().reduce, running = false, built = false;

  const layout = () => {
    old.layout();
    const r = newEl.getBoundingClientRect();
    fresh.layout(r.width, r.height);
    nOut.textContent = old.count;
  };
  const enter = () => old.set(true), leave = () => old.set(false);
  oldEl.addEventListener("pointerenter", enter);
  oldEl.addEventListener("pointerdown", enter);
  oldEl.addEventListener("pointerleave", leave);
  track(newEl, (p) => fresh.setMouse(p), () => fresh.setMouse(null));
  if (!enabled) {
    fresh.setEnabled(false);
    playGate($("[data-fh-play]", fig), () => { enabled = true; fresh.setEnabled(true); });
  }
  let last = "";
  const loop = (t, dt) => {
    if (!running) return false;
    old.draw(dt, enabled);
    fresh.draw(dt);
    const s = fresh.maxOff.toFixed(1) + "px";
    if (s !== last) { offOut.textContent = s; last = s; }
  };
  S().onVisible(fig, () => {
    if (!built) { built = true; layout(); new ResizeObserver(() => layout()).observe(oldEl); }
    running = true; S().raf(loop);
  }, () => { running = false; });
}
