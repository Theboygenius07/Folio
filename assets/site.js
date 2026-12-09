/* Seyi Ogundipe's site. Words that open, the page taking on each project's colours, the work playing while
   you look at it, and one small tribute per project, in that project's own language. */
(function () {
  "use strict";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  var root = document.documentElement;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var once = function (el, fn, threshold) {
    if (!el || !("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.disconnect(); fn(); } }); }, { threshold: threshold || 0.5 });
    io.observe(el);
  };
  var rel = function (el, host) { var a = el.getBoundingClientRect(), b = host.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }; };
  var interactive = function (t) { return t.closest && t.closest("a, button, .pill, input, textarea"); };
  var press = fine ? "click" : "tap";
  // phones tap, they don't click
  if (!fine) document.querySelectorAll(".hint").forEach(function (h) { h.innerHTML = h.innerHTML.replace("Click anywhere", "Tap anywhere").replace("click anywhere", "tap anywhere"); });

  /* ---------- punctuation stays with the word before it ----------
     A tag or a pill is its own block on the line, and a browser will happily break between it and the comma or full
     stop after it, leaving ". 1,000 people" to start a line (a word joiner doesn't hold it in Chrome). So each one and
     the punctuation after it go in one span that never breaks; the words a pill opens still wrap as normal. */
  document.querySelectorAll(".pill, .name, .tag").forEach(function (el) {
    var reveal = el.nextSibling && el.nextSibling.nodeType === 1 && el.nextSibling.classList.contains("reveal") ? el.nextSibling : null;
    var n = reveal ? reveal.nextSibling : el.nextSibling;
    var m = n && n.nodeType === 3 && /^[.,;:!?)’]+/.exec(n.data);
    if (!m) return;
    var glue = document.createElement("span");
    glue.className = "glue";
    el.parentNode.insertBefore(glue, el);
    glue.appendChild(el);
    if (reveal) glue.appendChild(reveal);
    n.data = n.data.slice(m[0].length);
    glue.appendChild(document.createTextNode(m[0]));
  });

  /* ---------- words that open ---------- */
  var openers = {};
  document.querySelectorAll(".pill").forEach(function (pill) {
    pill.addEventListener("click", function () {
      var r = document.getElementById(pill.dataset.for);
      if (!r) return;
      var open = r.classList.toggle("is-open");
      pill.setAttribute("aria-expanded", String(open));
      if (openers[pill.dataset.for]) openers[pill.dataset.for](open);
      caption("[ opens a word ]", pill);
    });
  });

  /* ---------- each project brings its own colours ----------
     The colours follow the scroll. As one project hands over to the next, the page blends from one set to the other while
     the next one's top travels from 85% to 25% down the screen, so nothing flips: it moves exactly as fast as you scroll.
     The words cross over in the middle of that, quicker than the background, so they're only briefly low contrast. */
  var sections = Array.prototype.slice.call(document.querySelectorAll(".sec[data-bg]"));
  var meta = document.createElement("meta"); meta.name = "theme-color"; document.head.appendChild(meta);
  var KEYS = ["bg", "fg", "muted", "accent"];
  var rgba = function (v) {
    v = (v || "").trim();
    if (!v) return null;
    if (v[0] === "#") { var h = v.slice(1); if (h.length === 3) h = h.replace(/./g, "$&$&"); var n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255, 1]; }
    var m = v.match(/[\d.]+/g) || [0, 0, 0]; return [+m[0], +m[1], +m[2], m[3] == null ? 1 : +m[3]];
  };
  // with the lights off (the cord in the top corner), a light section swaps its own two colours, the way CompSoc's night
  // does; a dark one, or one marked data-lights="keep", stays as it is
  var lum = function (c) { var g = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * g(c[0]) + 0.7152 * g(c[1]) + 0.0722 * g(c[2]); };
  var contrast = function (a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  var inTheDark = function (sec, p) {
    if (sec.dataset.lights === "keep" || !p.bg || !p.fg || lum(p.bg) < 0.4) return p;
    var bg = [p.fg[0], p.fg[1], p.fg[2], 1], fg = [p.bg[0], p.bg[1], p.bg[2], 1];
    var accent = sec.dataset.darkAccent ? rgba(sec.dataset.darkAccent) : p.accent && contrast(p.accent, bg) >= 3 ? p.accent : fg;
    return { bg: bg, fg: fg, muted: [fg[0], fg[1], fg[2], Math.max(0.58, p.muted ? p.muted[3] : 0)], accent: accent };
  };
  var palette = function (sec) { // parsed once per set of colours (the CompSoc night and the lights change them)
    var d = sec.dataset, dark = root.classList.contains("lights-off"), key = dark + d.bg + d.fg + d.muted + d.accent;
    if (sec._key !== key) { sec._key = key; var p = {}; KEYS.forEach(function (k) { p[k] = rgba(d[k]); }); sec._pal = dark ? inTheDark(sec, p) : p; }
    return sec._pal;
  };
  var mix = function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t]; };
  var css = function (c) { var r = Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]); return c[3] >= 0.999 ? "rgb(" + r + ")" : "rgba(" + r + "," + c[3].toFixed(3) + ")"; };
  var smooth = function (t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  var painted = {};
  function paint() {
    if (!sections.length) return;
    var h = innerHeight, first = palette(sections[0]), c = {};
    KEYS.forEach(function (k) { c[k] = first[k] || [228, 73, 42, 1]; });
    for (var i = 1; i < sections.length; i++) {
      var t = (h * 0.85 - sections[i].getBoundingClientRect().top) / (h * 0.6);
      if (t <= 0) break;
      var n = palette(sections[i]), tb = smooth(t), tw = smooth((t - 0.3) / 0.4);
      c.bg = mix(c.bg, n.bg, tb);
      if (n.accent) c.accent = mix(c.accent, n.accent, tb);
      c.fg = mix(c.fg, n.fg, tw);
      c.muted = mix(c.muted, n.muted, tw);
    }
    KEYS.forEach(function (k) {
      var v = css(c[k]);
      if (painted[k] !== v) { painted[k] = v; root.style.setProperty("--" + k, v); if (k === "bg") meta.content = v; }
    });
  }
  if (sections.length) {
    var painting = false;
    var repaint = function () { if (!painting) { painting = true; requestAnimationFrame(function () { painting = false; paint(); }); } };
    addEventListener("scroll", repaint, { passive: true });
    addEventListener("resize", repaint);
    addEventListener("load", paint);
    paint();
  }

  /* ---------- the lights: a cord hangs in the top corner. Pull it, tap it or press L, and the page goes dark ----------
     Remembered across pages (the head of each page reads it before anything paints, so there's no flash of light). */
  (function () {
    var top = $(".top");
    if (!top) return;
    var KEY = "seyi-lights", cord = document.createElement("button");
    cord.type = "button"; cord.className = "cord"; cord.setAttribute("aria-label", "Lights off");
    cord.innerHTML = '<svg viewBox="0 0 28 62" aria-hidden="true" focusable="false"><path class="cord__line" d="M14 -2C13.1 10 14.9 25 14 40"/>' +
      '<g class="cord__end"><path class="cord__pull" d="M14 38.6C10.5 42.2 9.9 48.4 11.1 52.2Q14 55.8 16.9 52.2C18.1 48.4 17.5 42.2 14 38.6Z"/></g></svg>';
    top.appendChild(cord);
    function set(off, save) {
      root.classList.toggle("lights-off", off);
      cord.setAttribute("aria-pressed", String(off));
      if (save) { try { localStorage.setItem(KEY, off ? "off" : "on"); } catch (e) {} }
      paint();
    }
    var flip = function () { set(!root.classList.contains("lights-off"), true); };
    var stretch = function (px) { cord.style.setProperty("--pull", px.toFixed(1) + "px"); cord.style.setProperty("--stretch", (1 + px / 40).toFixed(3)); };
    // a tap gives it a tug: down quickly, then it springs back up past where it hung
    var tug = function () {
      if (reduce) return;
      cord.classList.add("is-down"); stretch(15);
      setTimeout(function () { cord.classList.remove("is-down"); stretch(0); }, 130);
    };
    // or pull it down yourself: it gives less the further it goes, and lets go past about 12px
    var y0 = null, pulled = 0, skip = false;
    cord.addEventListener("pointerdown", function (e) {
      if (e.button) return;
      y0 = e.clientY; pulled = 0; cord.classList.add("is-pulling");
      try { cord.setPointerCapture(e.pointerId); } catch (x) {}
    });
    cord.addEventListener("pointermove", function (e) {
      if (y0 === null) return;
      pulled = 34 * (1 - Math.exp(-Math.max(0, e.clientY - y0) / 34)); stretch(pulled);
    });
    var letGo = function (e) {
      if (y0 === null) return;
      y0 = null; cord.classList.remove("is-pulling"); stretch(0); cord.blur();
      if (e.type === "pointerup" && pulled > 12) { skip = true; flip(); setTimeout(function () { skip = false; }, 0); }
    };
    cord.addEventListener("pointerup", letGo); cord.addEventListener("pointercancel", letGo);
    cord.addEventListener("click", function (e) { if (e.detail) cord.blur(); if (skip) return; tug(); flip(); });
    addEventListener("keydown", function (e) {
      if ((e.key !== "l" && e.key !== "L") || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      var t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      tug(); flip();
    });
    // another tab flicks the switch: this one follows
    addEventListener("storage", function (e) { if (e.key === KEY) set(e.newValue === "off"); });
    set(root.classList.contains("lights-off"));
  })();

  /* ---------- the work plays while it's on screen ---------- */
  var vids = Array.prototype.slice.call(document.querySelectorAll(".media video[data-src]"));
  if (!reduce && "IntersectionObserver" in window) {
    var vio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) { if (!v.src) v.src = v.dataset.src; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
        else if (!v.paused) v.pause();
      });
    }, { threshold: 0.35 });
    vids.forEach(function (v) { vio.observe(v); });
  }

  /* ---------- the rest: a peek at each cover ---------- */
  var peek = $("#peek");
  // fetch the covers as their names come near, so the first hover shows one at once
  if (peek && fine && "IntersectionObserver" in window) {
    var warm = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { warm.unobserve(e.target); var im = new Image(); im.src = e.target.dataset.img; } });
    }, { rootMargin: "400px 0px" });
    document.querySelectorAll(".tag[data-img]").forEach(function (a) { warm.observe(a); });
  }
  if (peek && fine) {
    document.querySelectorAll(".tag[data-img]").forEach(function (a) {
      a.addEventListener("mouseenter", function () { peek.src = a.dataset.img; peek.classList.add("is-on"); });
      a.addEventListener("mouseleave", function () { peek.classList.remove("is-on"); });
      a.addEventListener("mousemove", function (e) {
        var x = Math.min(e.clientX + 24, innerWidth - 316), y = Math.min(e.clientY + 24, innerHeight - 210);
        peek.style.transform = "translate(" + x + "px," + y + "px) rotate(-2deg)";
      });
    });
  }

  /* ================= tributes ================= */

  /* chalk's crayon hand, ported from chalk's crayon.tsx: flat colour, white streaks inside, grain over the lot */
  function rng(seed) { var s = (seed % 2147483646) + 1; return function () { return (s = (s * 16807) % 2147483647) / 2147483647; }; }
  function f(n) { return n.toFixed(1); }
  function hatch(x0, y0, x1, y1, seed, step) {
    var rnd = rng(seed), d = "", h = y1 - y0, dx = h * Math.tan(-0.55);
    for (var x = x0 - Math.abs(dx); x < x1 + Math.abs(dx); x += step * (0.6 + rnd() * 0.9)) {
      var a = 0.15 + rnd() * 0.25, b = 0.55 + rnd() * 0.4;
      d += "M" + f(x + dx * a) + " " + f(y0 + h * a) + " L" + f(x + dx * b) + " " + f(y0 + h * b) + " ";
    }
    return d;
  }
  var uid = 0;
  function shape(d, fill, box, seed, step) {
    var id = "ck" + (uid++);
    return '<g><clipPath id="' + id + '"><path d="' + d + '"/></clipPath><path d="' + d + '" fill="' + fill + '"/><g clip-path="url(#' + id + ')"><path d="' + hatch(box[0], box[1], box[2], box[3], seed, step) + '" stroke="#fff" stroke-opacity=".4" stroke-width="4" stroke-linecap="round" fill="none"/></g></g>';
  }
  function star(cx, cy, r) { var d = ""; for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; d += (i ? "L" : "M") + f(cx + Math.cos(a) * rr) + " " + f(cy + Math.sin(a) * rr); } return d + "Z"; }
  function circle(cx, cy, r) { return "M" + f(cx - r) + " " + f(cy) + " a" + f(r) + " " + f(r) + " 0 1 0 " + f(r * 2) + " 0 a" + f(r) + " " + f(r) + " 0 1 0 " + f(-r * 2) + " 0 Z"; }
  function flower(cx, cy, r) { var d = ""; for (var i = 0; i < 5; i++) { var a = -Math.PI / 2 + (i * 2 * Math.PI) / 5, x = cx + Math.cos(a) * r * 0.5, y = cy + Math.sin(a) * r * 0.5, p = r * 0.52; d += "M" + f(x - p) + " " + f(y) + " a" + f(p) + " " + f(p) + " 0 1 0 " + f(p * 2) + " 0 a" + f(p) + " " + f(p) + " 0 1 0 " + f(-p * 2) + " 0 Z "; } return d; }
  function heart(cx, cy, s) {
    return "M" + f(cx) + " " + f(cy + s * 0.62) + " C" + f(cx - s * 0.98) + " " + f(cy + s * 0.02) + " " + f(cx - s * 0.8) + " " + f(cy - s * 0.72) + " " + f(cx - s * 0.3) + " " + f(cy - s * 0.62) +
      " C" + f(cx - s * 0.1) + " " + f(cy - s * 0.58) + " " + f(cx - s * 0.02) + " " + f(cy - s * 0.42) + " " + f(cx) + " " + f(cy - s * 0.3) +
      " C" + f(cx + s * 0.02) + " " + f(cy - s * 0.42) + " " + f(cx + s * 0.1) + " " + f(cy - s * 0.58) + " " + f(cx + s * 0.3) + " " + f(cy - s * 0.62) +
      " C" + f(cx + s * 0.8) + " " + f(cy - s * 0.72) + " " + f(cx + s * 0.98) + " " + f(cy + s * 0.02) + " " + f(cx) + " " + f(cy + s * 0.62) + " Z";
  }
  var INKS = ["#E86FA0", "#F5B21E", "#3A7FDB", "#E4492A", "#1F8C6E", "#1F43D9"];

  /* ---------- chalk: its nib walks in, points, circles, then draws wherever you click ---------- */
  (function () {
    var sec = $("#chalk"), ink = $("#chalkInk"), nib = $("#cnib"), note = $("#cnibNote");
    if (!sec || !ink || !nib) return;
    var NS = "http://www.w3.org/2000/svg", pos = { x: -80, y: 160 }, follow = false, target = null, doodles = 0;
    function size() { ink.setAttribute("viewBox", "0 0 " + sec.clientWidth + " " + sec.clientHeight); }
    size();
    function to(x, y, ms) { nib.style.transitionDuration = (reduce ? 0 : ms) + "ms"; nib.style.transform = "translate(" + f(x) + "px," + f(y) + "px)"; pos = { x: x, y: y }; }
    function say(t) { note.textContent = t || ""; note.hidden = !t; }
    function stroke(d, colour, width) {
      var p = document.createElementNS(NS, "path");
      p.setAttribute("d", d); p.setAttribute("pathLength", "1"); p.setAttribute("class", "stroke");
      p.setAttribute("stroke", colour); p.setAttribute("stroke-width", width);
      ink.appendChild(p);
      requestAnimationFrame(function () { requestAnimationFrame(function () { p.classList.add("is-drawn"); }); });
      return p;
    }
    function loop(r) {
      // a pen circling a word: hugs it, starts just past where it ends, a touch of tilt
      var cx = r.x + r.w / 2, cy = r.y + r.h / 2, rx = r.w / 2 + 7, ry = r.h / 2 + 1.5, d = "", n = 44, rnd = rng(7), tilt = -0.012;
      for (var i = 0; i <= n; i++) {
        var t = -2.5 + (i / n) * (Math.PI * 2 + 0.26), w = 1 + (rnd() - 0.5) * 0.016;
        var x = Math.cos(t) * rx * w, y = Math.sin(t) * ry * w;
        d += (i ? "L" : "M") + f(cx + x * Math.cos(tilt) - y * Math.sin(tilt)) + " " + f(cy + x * Math.sin(tilt) + y * Math.cos(tilt));
      }
      return d;
    }
    function doodle(x, y) {
      var kind = doodles % 4, c = INKS[doodles % INKS.length], s = 22 + (doodles % 3) * 6, body;
      if (kind === 0) body = shape(star(x, y, s), c, [x - s, y - s, x + s, y + s], 11 + doodles, s * 0.6);
      else if (kind === 1) body = shape(flower(x, y, s), c, [x - s, y - s, x + s, y + s], 11 + doodles, s * 0.3) + shape(circle(x, y, s * 0.18), "#F5B21E", [x - 6, y - 6, x + 6, y + 6], 3, 5);
      else if (kind === 2) body = shape(heart(x, y, s * 1.2), c, [x - s, y - s, x + s, y + s], 11 + doodles, 8);
      else body = shape(circle(x, y, s * 0.8), c, [x - s, y - s, x + s, y + s], 11 + doodles, 7) + shape(circle(x, y, s * 0.3), "#FFFCF6", [x - 8, y - 8, x + 8, y + 8], 4, 5);
      var g = document.createElementNS(NS, "g");
      g.setAttribute("class", "doodle"); g.innerHTML = body;
      ink.appendChild(g);
      requestAnimationFrame(function () { requestAnimationFrame(function () { g.classList.add("is-in"); }); });
      doodles++;
      var all = ink.querySelectorAll(".doodle"); if (all.length > 28) all[0].remove();
    }
    var touring = false;
    async function tour() {
      touring = true;
      var name = $(".name--chalk", sec), pill = $('[data-for="r-point"]', sec), work = $(".work", sec);
      var a = rel(name, sec);
      to(a.x + a.w + 8, a.y + a.h * 0.6, 1100); await sleep(reduce ? 0 : 1150);
      stroke("M" + f(a.x - 2) + " " + f(a.y + a.h + 8) + " Q" + f(a.x + a.w / 2) + " " + f(a.y + a.h + 15) + " " + f(a.x + a.w + 4) + " " + f(a.y + a.h + 5), "#1F8C6E", 5);
      say("hi, that's me"); await sleep(1500);
      if (!touring) return;
      var b = rel(pill, sec);
      to(b.x + b.w + 6, b.y + b.h * 0.7, 900); say(""); await sleep(reduce ? 0 : 950);
      stroke(loop(b), "#E4492A", 3.5);
      say("tap this one"); await sleep(1700);
      if (!touring) return;
      var c = rel(work, sec);
      to(c.x + c.w * 0.62, c.y + 34, 900); say(""); await sleep(reduce ? 0 : 950);
      say("this is me on a Mac, pointing"); await sleep(2200);
      if (!touring) return;
      say(""); follow = fine; touring = false;
    }
    once(sec, tour, 0.45);
    if (fine && !reduce) {
      sec.addEventListener("pointermove", function (e) { if (!follow) return; var r = sec.getBoundingClientRect(); target = { x: e.clientX - r.left + 18, y: e.clientY - r.top + 14 }; });
      sec.addEventListener("pointerleave", function () { target = null; });
      (function tick() {
        if (follow && target) {
          var x = pos.x + (target.x - pos.x) * 0.12, y = pos.y + (target.y - pos.y) * 0.12;
          nib.style.transitionDuration = "0ms"; nib.style.transform = "translate(" + f(x) + "px," + f(y) + "px)"; pos = { x: x, y: y };
        }
        requestAnimationFrame(tick);
      })();
    }
    sec.addEventListener("click", function (e) {
      if (interactive(e.target)) return;
      var r = sec.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      // a click during the tour ends it: the nib is yours from here
      if (touring) { touring = false; say(""); follow = fine; }
      var was = follow; follow = false;
      to(x + 6, y + 4, 220);
      setTimeout(function () { doodle(x, y); follow = was; }, reduce ? 0 : 200);
    });
    addEventListener("resize", function () { size(); ink.querySelectorAll(".stroke").forEach(function (p) { p.remove(); }); });
  })();

  /* ---------- Redbrick: a wall of empty slots; each click lays the next brick, bottom row first ---------- */
  (function () {
    var sec = $("#redbrick"), wall = $("#wall"), hint = $("#brickHint");
    if (!sec || !wall || !hint) return;
    var REDS = ["#D9734F", "#C9603F", "#E08560", "#BF5636", "#D46A48", "#CC6644"], ROWS = 6, BW = 46, BH = 20, GAP = 4;
    var slots = [], laid = 0;
    function build() {
      wall.innerHTML = ""; slots = []; laid = 0;
      var W = wall.clientWidth;
      for (var r = 0; r < ROWS; r++) {
        for (var x = (r % 2 ? -(BW + GAP) / 2 : 0); x < W; x += BW + GAP) {
          var s = document.createElement("i");
          s.className = "slot"; s.style.left = x + "px"; s.style.bottom = (r * (BH + GAP)) + "px";
          wall.appendChild(s); slots.push(s);
        }
      }
      setHint();
    }
    function setHint() {
      if (laid >= slots.length) {
        hint.innerHTML = 'That&rsquo;s a wall. <a href="https://redbrick.ink" target="_blank" rel="noopener">Walk the real ones ↗</a> · <button type="button" class="hint-btn" data-act="reset">Knock it down</button>';
      } else if (laid === 0) {
        hint.innerHTML = '<button type="button" class="hint-btn" data-act="lay">Lay a brick</button> or ' + press + ' anywhere here';
      } else {
        hint.innerHTML = '<button type="button" class="hint-btn" data-act="lay">Lay another</button> · ' + laid + " of " + slots.length;
      }
    }
    function lay() {
      if (laid >= slots.length) return;
      var s = slots[laid], b = document.createElement("i");
      b.className = "brick is-up"; b.style.left = s.style.left; b.style.bottom = s.style.bottom;
      b.style.setProperty("--c", REDS[(laid * 5 + Math.floor(laid / 7)) % REDS.length]);
      wall.appendChild(b);
      requestAnimationFrame(function () { requestAnimationFrame(function () { b.classList.remove("is-up"); }); });
      laid++; setHint();
    }
    function reset() {
      wall.querySelectorAll(".brick").forEach(function (b, k) { setTimeout(function () { b.classList.add("is-up"); }, reduce ? 0 : k * 4); });
      setTimeout(build, reduce ? 0 : 600);
    }
    hint.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("[data-act]");
      if (!a) return; e.stopPropagation();
      if (a.dataset.act === "lay") lay(); else reset();
    });
    sec.addEventListener("click", function (e) { if (interactive(e.target)) return; lay(); });
    build();
    var w0 = wall.clientWidth;
    addEventListener("resize", function () { if (wall.clientWidth !== w0) { w0 = wall.clientWidth; build(); } });
  })();

  /* ---------- Cohort: it texts you, in one clean thread ---------- */
  (function () {
    var thread = $("#thread");
    if (!thread) return;
    thread.innerHTML = '<div class="thread__head"><img src="assets/img/cohort-icon.png" alt="" /><b>Cohort</b><small>now</small></div><div class="thread__body"></div>';
    var body = $(".thread__body", thread);
    var MSGS = [
      ["them", "hey shay, your CS 204 lecture moved to 3pm in room B12 today. i've already updated your schedule."],
      ["me", "Oh clutch! Thanks!"],
      ["them", "no worries. btw, you haven't submitted your 204 assignment yet. need help with it?"]
    ];
    var playing = false;
    function bubble(who, text) { var b = document.createElement("div"); b.className = "bub bub--" + who; b.textContent = text; body.appendChild(b); return b; }
    async function play() {
      if (playing) return; playing = true; body.innerHTML = "";
      thread.classList.add("is-on");
      for (var i = 0; i < MSGS.length; i++) {
        var m = MSGS[i];
        if (!reduce) {
          if (m[0] === "them") { var t = document.createElement("div"); t.className = "bub bub--them bub--typing"; t.innerHTML = "<i></i><i></i><i></i>"; body.appendChild(t); await sleep(i ? 1100 : 900); t.remove(); }
          else await sleep(900);
        }
        bubble(m[0], m[1]);
        if (!reduce) await sleep(450);
      }
      playing = false;
    }
    once(thread.parentNode, play, 0.55);
    openers["r-msgs"] = function (open) { if (open) play(); };
  })();

  /* ---------- Subtitles: what you're doing, captioned ---------- */
  var cap = $("#caption"), capOn = false, idle, lastY = scrollY, lastCap = 0;
  function caption(text, from) {
    if (!cap || !capOn) return;
    if (from && !from.closest("#subtitles")) return;
    cap.textContent = text; cap.hidden = false; lastCap = Date.now();
    clearTimeout(idle); idle = setTimeout(function () { if (capOn) { cap.textContent = "[ silence ]"; } }, 5200);
  }
  (function () {
    var sec = $("#subtitles");
    if (!sec || !cap || !("IntersectionObserver" in window)) return;
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { capOn = true; caption("[ arrives at Subtitles ]"); }
        else { capOn = false; cap.hidden = true; clearTimeout(idle); }
      });
    }, { rootMargin: "-35% 0px -35% 0px" }).observe(sec);
    addEventListener("scroll", function () {
      if (!capOn) { lastY = scrollY; return; }
      if (Date.now() - lastCap > 1400) caption(scrollY > lastY ? "[ keeps scrolling ]" : "[ scrolls back up ]");
      lastY = scrollY;
    }, { passive: true });
    var media = $("#subMedia"), name = $(".name--subtitles");
    if (media) media.addEventListener("mouseenter", function () { caption("[ watches the video ]", media); });
    if (name) name.addEventListener("mouseenter", function () { caption("[ hovers over the name ]", name); });
    sec.addEventListener("click", function (e) { if (!interactive(e.target)) caption("[ taps the page ]", sec); });
  })();

  /* ---------- Clark: a streak, the way Clark kept one ---------- */
  (function () {
    var el = $("#streakText");
    if (!el) return;
    var n = 1;
    try {
      var today = new Date(), d = function (x) { return x.getFullYear() + "-" + (x.getMonth() + 1) + "-" + x.getDate(); };
      var y = new Date(today); y.setDate(today.getDate() - 1);
      var s = JSON.parse(localStorage.getItem("seyi-streak") || "null");
      if (s && s.last === d(today)) n = s.n;
      else if (s && s.last === d(y)) n = s.n + 1;
      localStorage.setItem("seyi-streak", JSON.stringify({ last: d(today), n: n }));
    } catch (e) { n = 1; }
    el.textContent = n + "-day streak" + (n === 1 ? ". Come back tomorrow." : ". Keep it going.");
  })();

  /* ---------- CompSoc Hack Day: Liverpool inked an hour at a time, 10:00 to 18:00, then the ink flood, the way the site ends ----------
     The waterfront starts as dashed outlines, the way the site shows a building that isn't drawn yet. Every click is an hour:
     the clock turns, the pen inks the next landmark and its callout goes up. At 18:00 ink floods the page with a ragged
     edge and night falls: ink and paper swap, the windows light. Never a fade: every pixel is day or night. */
  (function () {
    var sec = $("#compsoc"), city = $("#city"), hint = $("#hackHint");
    if (!sec || !city || !hint) return;
    var W0 = 1120, H0 = 240, DY = 36; // the drawing's size; everything is drawn on a ground line at 160, then moved down DY for the callouts
    var DAY = { bg: sec.dataset.bg, fg: sec.dataset.fg, muted: sec.dataset.muted, accent: sec.dataset.accent };
    var NIGHT = { bg: "#4E4868", fg: "#FCF5E2", muted: "rgba(252,245,226,.66)", accent: "#8B85A4" };
    // the real day: compsoc-hack.vercel.app's schedule
    var EVENT = { 10: "Check-in", 11: "Build time", 12: "Lunch", 13: "Build time", 14: "Build time", 15: "Build time", 16: "Build time", 17: "Project demos", 18: "Closing ceremony" };

    var seed = 7, rnd = function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    var circ = function (cx, cy, r) { return "M" + (cx - r) + " " + cy + "a" + r + " " + r + " 0 1 0 " + 2 * r + " 0a" + r + " " + r + " 0 1 0 " + -2 * r + " 0"; };
    var step = function (a, n, d) { var o = []; for (var i = 0; i < n; i++) o.push(Math.round((a + i * d) * 10) / 10); return o; };
    var grid = function (xs, ys, w, h) { var o = []; ys.forEach(function (y) { xs.forEach(function (x) { o.push([x, y, w, h]); }); }); return o; };
    var bird = function (x, y) { // a Liver bird, wings up
      return "M" + (x - 4) + " " + y + "Q" + (x - 3) + " " + (y - 6) + " " + x + " " + (y - 7) + "Q" + (x + 3) + " " + (y - 8) + " " + (x + 3) + " " + (y - 5) + "L" + (x + 6) + " " + (y - 6) + "L" + (x + 3) + " " + (y - 3) + "Q" + (x + 3) + " " + y + " " + x + " " + y + "Z" +
        "M" + (x - 1) + " " + (y - 5) + "L" + (x - 6) + " " + (y - 12) + "M" + (x + 1) + " " + (y - 6) + "L" + (x + 4) + " " + (y - 13);
    };
    var dockCols = step(664, 13, 16.8);

    // the waterfront, left to right; o = outline (also the dashed plan), d = details, w = windows, m = lavender masses
    var CITY = [
      { name: "Metropolitan Cathedral", year: 1967, cx: 90, top: 36,
        o: ["M40 160V138H140V160", "M34 138H146L104 104H76Z", "M76 104V64H104V104", "M73 64H107", "M76 64L78 44M83 64L84.5 40M90 64V36M97 64L95.5 40M104 64L102 44"],
        d: ["M52 138L80 104M66 138L85 104M90 138V104M114 138L95 104M128 138L100 104", "M83 100V68M90 100V68M97 100V68", "M52 160V138M66 160V138M114 160V138M128 160V138", "M84 160V150Q90 143 96 150V160"],
        w: grid([43, 57, 71, 103, 118, 132], [146], 5, 7), m: ["M76 104V64H104V104Z"] },
      { name: "Royal Liver Building", year: 1911, cx: 198, top: 17,
        o: ["M170 160V92H300V160", "M182 92V52H214V92", "M256 92V52H288V92", "M186 52V42H210V52", "M185 42Q198 20 211 42", "M260 52V42H284V52", "M259 42Q272 20 285 42"],
        d: [circ(198, 68, 9), "M198 68V61.5M198 68L203 70", circ(272, 68, 9), "M272 68V61.5M272 68L277 70", "M168 98H302", "M192 52V42M198 52V42M204 52V42M266 52V42M272 52V42M278 52V42", "M222 92L235 84L248 92", "M229 160V150H241V160", bird(198, 31), bird(272, 31)],
        w: grid(step(176, 11, 11), [104, 117, 130, 145], 5, 7).filter(function (r) { return !(r[1] === 145 && r[0] > 224 && r[0] < 244); }).concat(grid([189, 197, 205], [81], 4, 6), grid([263, 271, 279], [81], 4, 6)),
        m: ["M185 42Q198 20 211 42Z", "M259 42Q272 20 285 42Z"] },
      { name: "Cunard Building", year: 1917, cx: 377, top: 90,
        o: ["M314 160V100H441V160", "M318 100V90H338V100", "M417 100V90H437V100", "M362 100V94H393V100"],
        d: ["M312 106H443", "M314 148H441", "M370 160V151H385V160"],
        w: grid(step(322, 10, 12), [112, 124, 136], 6, 7).concat(grid([322, 334, 346, 358, 394, 406, 418, 430], [151], 6, 6)),
        m: ["M318 100V90H338V100Z", "M417 100V90H437V100Z"] },
      { name: "Port of Liverpool Building", year: 1907, cx: 520, top: 46,
        o: ["M455 160V104H585V160", "M497 104V84H543V104", "M494 84Q520 40 546 84", "M515 63V54H525V63", "M520 54V46", "M455 104V90H475V104", "M454 90Q465 76 476 90", "M565 104V90H585V104", "M564 90Q575 76 586 90"],
        d: ["M452 110H588", "M504 104V87M512 104V87M520 104V87M528 104V87M536 104V87", "M512 160V149Q520 141 528 149V160"],
        w: grid(step(462, 10, 12), [116, 128, 140], 6, 7).concat(grid([462, 474, 486, 498, 534, 546, 558, 570], [151], 6, 6)),
        m: ["M494 84Q520 40 546 84Z"] },
      { name: "Radio City Tower", year: 1969, cx: 625, top: 24,
        o: ["M598 160V146H652V160", "M620 146V78M630 146V78", "M608 74H642L640 54H610Z", "M603 77Q625 83 647 77", "M612 54H638L634 48H616Z", "M625 48V24"],
        d: ["M615 58V70M620 58V70M625 58V70M630 58V70M635 58V70", "M620 112H630"],
        w: grid(step(603, 4, 12), [150], 6, 5), m: ["M608 74H642L640 54H610Z"] },
      { name: "Albert Dock", year: 1846, cx: 765, top: 116,
        o: ["M660 146V116H870V146Z", "M657 120H873", { d: dockCols.map(function (x) { return "M" + x + " 146V160"; }).join(""), c: "col" }],
        d: [dockCols.slice(0, -1).map(function (x, i) { var x2 = dockCols[i + 1]; return "M" + (x + 2) + " 153Q" + (x + x2) / 2 + " 147 " + (x2 - 2) + " 153"; }).join("")],
        w: grid(step(667, 20, 10.2), [124, 135], 5, 6),
        m: dockCols.map(function (x) { return "M" + (x - 2) + " 168h4v12h-4Z"; }) },
      { name: "Victoria Building", year: 1892, cx: 940, top: 28,
        o: ["M885 160V112H995V160", "M881 112L894 100H986L999 112", "M928 100V70H952V100", "M925 70L940 36L955 70", "M940 36V28"],
        d: [circ(940, 84, 6), "M940 84V80M940 84L943.5 85.5", "M899 100L907 91L915 100", "M965 100L973 91L981 100", "M934 160V148Q940 141 946 148V160", "M885 136H995"],
        w: grid([892, 904, 916, 931, 944, 958, 970, 982], [118], 6, 11).concat(grid([892, 904, 916, 958, 970, 982], [142], 6, 11)),
        m: ["M925 70L940 36L955 70Z"] },
      { name: "Liverpool Cathedral", year: 1978, cx: 1057, top: 28,
        o: ["M1006 160V118H1110V160", "M1006 118L1014 108H1102L1110 118", "M1036 108V44H1078V108", "M1034 44H1080", "M1036 44L1039 28L1042 44M1072 44L1075 28L1078 44M1051 44L1053 34L1055 44M1059 44L1061 34L1063 44"],
        d: ["M1044 98V66Q1049 56 1054 66V98M1060 98V66Q1065 56 1070 66V98", "M1016 160V124L1019 118M1028 160V124L1031 118M1088 160V124L1091 118M1100 160V124L1103 118", "M1050 160V147Q1057 137 1064 147V160"],
        w: grid([1021, 1033, 1042, 1072, 1081, 1093, 1105], [128], 4, 14), m: ["M1070 108V44H1078V108Z"] }
    ];

    var P = function (d, cls) { return '<path d="' + d + '"' + (cls ? ' class="' + cls + '"' : "") + "/>"; };
    var INK = function (d, cls) { return '<path pathLength="1" d="' + d + '"' + (cls ? ' class="' + cls + '"' : "") + "/>"; };
    var rect = function (r) { return "M" + r[0] + " " + r[1] + "h" + r[2] + "v" + r[3] + "h" + -r[2] + "Z"; };

    // the river, the quay, the ferry and the gulls are there from the start: the Mersey was here before the city
    var waves = "";
    [172, 181, 190, 199].forEach(function (y, k) {
      for (var x = (k * 23) % 40; x < W0;) { var l = 16 + rnd() * 26; waves += "M" + Math.round(x) + " " + y + "h" + Math.round(l); x += l + 26 + rnd() * 44; }
    });
    var star = function (x, y) { return "M" + x + " " + (y - 3.5) + "V" + (y + 3.5) + "M" + (x - 3.5) + " " + y + "H" + (x + 3.5); };
    var boil = reduce ? "" : '<animate attributeName="seed" values="3;9;14;21" dur="0.6s" calcMode="discrete" repeatCount="indefinite"/>';
    var svg = '<svg viewBox="0 0 ' + W0 + " " + H0 + '" aria-hidden="true" focusable="false">' +
      '<defs><filter id="hk-wob" x="-2%" y="-10%" width="104%" height="120%"><feTurbulence type="turbulence" baseFrequency="0.022" numOctaves="2" seed="3">' + boil + '</feTurbulence><feDisplacementMap in="SourceGraphic" scale="2.6"/></filter></defs>' +
      '<g transform="translate(0 ' + DY + ')" filter="url(#hk-wob)">' +
      '<g class="base">' + P("M0 160H" + W0) + P(waves, "wave") +
        '<g class="ferry">' + P("M150 186L156 194H224L232 186Z", "hull") + P("M160 186V178H214V186", "hull") + P("M172 178V172H200V178", "hull") + P("M190 172V165H197V172", "hull") + P("M165 182h5M177 182h5M189 182h5M201 182h5M176 172V166L182 168L176 170") + "</g>" +
        '<g class="gull">' + P("M408 44q5-5 10 0q5-5 10 0") + P("M700 64q4-4 8 0q4-4 8 0") + P("M858 78q5-5 10 0q5-5 10 0") + "</g>" +
        '<g class="nite">' + P("M752 22a15 15 0 1 0 10 27a12 12 0 1 1 -10 -27Z", "moon") + P([[150, 50], [330, 56], [420, 40], [488, 40], [690, 40], [850, 46], [1000, 60], [575, 50]].map(function (p) { return star(p[0], p[1]); }).join("")) + "</g>" +
      "</g>" +
      CITY.map(function (L, i) {
        var lit = "", dark = "";
        L.w.forEach(function (r, j) { if ((i * 7 + j * 3) % 5 < 3) lit += rect(r); else dark += rect(r); });
        var o = L.o.map(function (x) { return typeof x === "string" ? x : x.d; });
        return '<g class="lm">' +
          '<g class="plan">' + o.map(function (d) { return P(d); }).join("") + "</g>" +
          '<g class="mass">' + L.m.map(function (d) { return P(d); }).join("") + "</g>" +
          '<g class="ink">' + L.o.map(function (x) { return typeof x === "string" ? INK(x) : INK(x.d, x.c); }).join("") + L.d.map(function (d) { return INK(d); }).join("") +
            (lit ? INK(lit, "w lit") : "") + (dark ? INK(dark, "w") : "") + "</g></g>";
      }).join("") +
      "</g></svg>";
    city.innerHTML = '<div class="city__pan">' + svg + "</div>";
    var pan = $(".city__pan", city), lms = Array.prototype.slice.call(city.querySelectorAll(".lm"));

    // the clock in the line under the work: drawn, and its hands turn an hour a click
    hint.innerHTML = '<svg class="hk-clock" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g filter="url(#hk-wob)"><path d="M12 2.8C17.3 2.5 21.5 6.7 21.3 12.1C21.1 17.4 17.1 21.4 11.8 21.3C6.6 21.2 2.6 17.1 2.8 11.9C3 6.8 6.9 3 12 2.8Z"/><path class="hk-h" d="M12 12V7.6"/><path class="hk-m" d="M12 12V4.8"/></g></svg><span class="hk-text"></span>';
    hint.setAttribute("aria-live", "polite");
    var hHand = $(".hk-h", hint), mHand = $(".hk-m", hint), text = $(".hk-text", hint);

    var hours = 0, night = false, busy = false, s = 1, W = 0, call = null, focusAt = 0;
    var hh = function () { return 10 + hours; };
    function setClock() {
      hHand.style.transform = "rotate(" + (300 + 30 * hours) + "deg)";
      mHand.style.transform = "rotate(" + 360 * hours + "deg)";
    }
    function setHint() {
      var t = "<b>" + hh() + ":00</b> ";
      if (night) t += 'That&rsquo;s the city built. <button type="button" class="hint-btn" data-act="day">Start the day again</button>';
      else if (hours === 0) t += 'Check-in. <button type="button" class="hint-btn" data-act="next">Start the clock</button> or ' + press + " anywhere here";
      else if (hours === 8) t += "Closing ceremony. Night falls.";
      else t += EVENT[hh()] + ". The city&rsquo;s " + Math.round(hours / 8 * 100) + '% drawn. <button type="button" class="hint-btn" data-act="next">Next hour</button>';
      text.innerHTML = t;
    }
    // phones: the drawing stays big enough to read and slides along the river to whatever's being drawn
    function size() {
      W = city.clientWidth;
      s = Math.min(1, W / W0); if (s < 0.58) s = 0.62;
      pan.style.width = W0 * s + "px";
      city.style.setProperty("--k", Math.max(1, 0.9 / s));
      focus(focusAt, true);
      if (call) place(call, CITY[call._i]);
    }
    function panX(i) { return Math.max(0, Math.min(W0 * s - W, CITY[i].cx * s - W / 2)); }
    function focus(i, now) {
      focusAt = i;
      if (now) pan.style.transition = "none";
      pan.style.transform = "translateX(" + -panX(i) + "px)";
      if (now) { void pan.offsetWidth; pan.style.transition = ""; }
    }
    function place(el, L) {
      var x = L.cx * s, y = (L.top + DY) * s, lead = Math.max(8, y - 30);
      el.style.left = x + "px"; el.style.top = y + "px"; el.style.setProperty("--lead", lead + "px");
      var tag = el.firstChild, tw = tag.offsetWidth, lo = panX(el._i) + 4, hi = panX(el._i) + W - 4, shift = 0;
      if (x - tw / 2 < lo) shift = lo - (x - tw / 2); else if (x + tw / 2 > hi) shift = hi - (x + tw / 2);
      tag.style.setProperty("--shift", shift + "px");
    }
    function callout(i) {
      if (call) call.remove();
      call = document.createElement("span"); call.className = "city__call"; call._i = i;
      call.innerHTML = '<span class="city__tag">' + CITY[i].name + ", " + CITY[i].year + "</span>";
      pan.appendChild(call); place(call, CITY[i]);
    }
    function ink(i) {
      var g = lms[i], paths = g.querySelectorAll(".ink path"), n = paths.length;
      // the pen goes round the outline, then the details, then the windows: about a second and a half a building
      paths.forEach(function (p, j) {
        p.style.setProperty("--t", (p.classList.contains("w") ? 0.5 : 0.36) + "s");
        p.style.setProperty("--dl", (j / n) * 1.05 + "s");
      });
      g.classList.add("is-inked");
    }
    function next() {
      if (busy || night || hours >= 8) return;
      hours++;
      setClock(); ink(hours - 1); focus(hours - 1); callout(hours - 1); setHint();
      if (hours === 8) { busy = true; setTimeout(function () { flood(true); }, reduce ? 300 : 1700); }
    }
    // the flood: the next colour rises up the screen with a ragged edge, and when it covers everything the page swaps
    function flood(toNight) {
      var pal = toNight ? NIGHT : DAY;
      function swap() {
        root.classList.add("no-tx");
        sec.dataset.bg = pal.bg; sec.dataset.fg = pal.fg; sec.dataset.muted = pal.muted; sec.dataset.accent = pal.accent;
        sec.classList.toggle("is-night", toNight);
        night = toNight;
        if (!toNight) {
          hours = 0;
          lms.forEach(function (g) { g.classList.remove("is-inked"); });
          if (call) { call.remove(); call = null; }
          setClock(); focus(0, true);
        }
        paint(sec); setHint();
        void root.offsetWidth;
        requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.remove("no-tx"); }); });
        busy = false;
      }
      if (reduce) { swap(); return; }
      // a wet edge at screen size: soft swells with the odd run-ahead, roughened by the same wobble as the drawing
      var vw = innerWidth, pts = [], x = -20;
      while (x < vw + 40) { pts.push([x, 22 + (rnd() - 0.5) * 18 - (rnd() < 0.12 ? 10 : 0)]); x += 14 + rnd() * 30; }
      var edge = "M-20 60V" + pts[0][1].toFixed(1);
      for (var i = 1; i < pts.length; i++) { var a = pts[i - 1], b = pts[i]; edge += "Q" + a[0].toFixed(1) + " " + a[1].toFixed(1) + " " + ((a[0] + b[0]) / 2).toFixed(1) + " " + ((a[1] + b[1]) / 2).toFixed(1); }
      edge += "L" + (vw + 40) + " 60Z";
      var f = document.createElement("div");
      f.className = "flood"; f.style.setProperty("--c", pal.bg);
      f.innerHTML = '<svg viewBox="0 0 ' + vw + ' 48" preserveAspectRatio="none" aria-hidden="true"><path filter="url(#hk-wob)" d="' + edge + '"/></svg>';
      document.body.appendChild(f);
      void f.offsetWidth; f.classList.add("is-up");
      setTimeout(function () { swap(); f.remove(); }, 1050);
    }

    hint.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("[data-act]");
      if (!a) return; e.stopPropagation();
      if (a.dataset.act === "next") next();
      else if (a.dataset.act === "day" && !busy) { busy = true; flood(false); }
    });
    sec.addEventListener("click", function (e) { if (!interactive(e.target)) next(); });
    setClock(); setHint(); size();
    addEventListener("resize", function () { if (city.clientWidth !== W) size(); });
  })();

  /* ---------- Haven: VYBE's clouds drift over the kingdom, and every click says no ----------
     The kingdom, drawn: the palisade, the castle, the houses and VYBE's well. Pink clouds puff out of the well and drift
     to someone's house; if one settles there, the windows go pink and that person is hooked. Every click says no, in the
     game's own words: the cloud nearest a house bursts. A settled cloud can still be cleared, the way the game asks you
     to get everyone off the clouds. Asked for less motion, the clouds hold still over the houses and burst at once. */
  (function () {
    var sec = $("#haven"), keep = $("#keep"), hint = $("#havenHint");
    if (!sec || !keep || !hint) return;
    var H = 176, SAY = ["Not today!", "No thanks, I’m good!"];
    var W = 0, G = H - 10, sky = null, homes = [], spout = null, clouds = [], bubble = null, bubbleT = 0;
    var per = 6, spawned = 0, said = 0, nextAt = 0, clock = 0, last = 0, raf = 0;
    var began = false, ended = false, acted = false, visible = false;
    var seed = 5, rnd = function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    var R = function (x, y, w, h) { return "M" + f(x) + " " + f(y) + "h" + f(w) + "v" + f(h) + "h" + f(-w) + "Z"; };
    var P = function (d, cls) { return '<path d="' + d + '"' + (cls ? ' class="' + cls + '"' : "") + "/>"; };
    var CLOUD = "M-18 9Q-26 9-24 2Q-23-5-15-4Q-13-14-3-12Q3-19 10-11Q19-12 19-3Q26-2 24 5Q23 10 16 9Z";

    // the buildings, each drawn from its left edge on the ground line; a home is somewhere a cloud can settle
    function tower(x) {
      return { w: 34, svg: P(R(x, G - 92, 34, 92), "bk") + P("M" + x + " " + (G - 92) + "v-9h7v5h6v-5h8v5h6v-5h7v9", "bk") +
        P(R(x + 15, G - 74, 4, 12) + "M" + x + " " + (G - 58) + "h34M" + (x + 11) + " " + G + "v-13q6-8 12 0v13") };
    }
    function castle(x, cw) {
      var t = Math.round(cw * 0.2), c = Math.round(cw * 0.27), cx = x + cw / 2, cren = "";
      for (var k = x + t; k < x + cw - t - 6; k += 12) cren += "M" + k + " " + (G - 62) + "v-6h6v6";
      var side = function (sx) {
        return P(R(sx, G - 84, t, 84), "bk") + P("M" + (sx - 4) + " " + (G - 84) + "L" + f(sx + t / 2) + " " + (G - 106) + "L" + (sx + t + 4) + " " + (G - 84) + "Z", "bk") +
          P(R(sx + t / 2 - 2, G - 70, 4, 11), "win");
      };
      return { w: cw, home: { cx: x + t / 2, top: G - 106 },
        svg: P(cren, "bk") + P(R(x + t - 4, G - 62, cw - 2 * t + 8, 62), "bk") +
          P(R(cx - c / 2, G - 112, c, 50), "bk") + P("M" + f(cx - c / 2 - 5) + " " + (G - 112) + "L" + f(cx) + " " + (G - 144) + "L" + f(cx + c / 2 + 5) + " " + (G - 112) + "Z", "bk") +
          P("M" + f(cx) + " " + (G - 144) + "v-12") + P("M" + f(cx) + " " + (G - 156) + "l14 4l-14 4Z", "fl") +
          P(R(cx - 4, G - 102, 8, 12), "win") + P(R(cx - c / 2 - 14, G - 46, 8, 10), "win") + P(R(cx + c / 2 + 6, G - 46, 8, 10), "win") +
          P("M" + f(cx - 9) + " " + G + "v-17q9-12 18 0v17", "bk") + side(x) + side(x + cw - t) };
    }
    function house(x, v) {
      var w = v === 2 ? 58 : 46, m = w / 2;
      return { w: w, home: { cx: x + m, top: G - 58 - (v === 2 ? 3 : 0) },
        svg: (v === 1 ? P(R(x + w - 14, G - 58, 7, 16), "bk") : "") +
          P(R(x, G - 34, w, 34), "bk") + P("M" + (x - 5) + " " + (G - 33) + "L" + (x + m) + " " + (G - 58 - (v === 2 ? 3 : 0)) + "L" + (x + w + 5) + " " + (G - 33) + "Z", "bk") +
          P(R(x + w - 19, G - 26, 11, 10), "win") + (v === 2 ? P(R(x + 8, G - 26, 11, 10), "win") : "") +
          P("M" + (x + w - 13.5) + " " + (G - 26) + "v10M" + (x + w - 19) + " " + (G - 21) + "h11" + (v === 2 ? "M" + (x + 13.5) + " " + (G - 26) + "v10M" + (x + 8) + " " + (G - 21) + "h11" : "") +
            (v === 2 ? R(x + m - 5, G - 19, 10, 19) : R(x + 8, G - 19, 10, 19))) };
    }
    function market(x) {
      var sc = ""; for (var k = 0; k < 6; k++) sc += "q5 6 10 0";
      return { w: 54, svg: P("M" + (x + 3) + " " + G + "V" + (G - 30) + "M" + (x + 51) + " " + G + "V" + (G - 30)) + P(R(x, G - 14, 54, 14), "bk") +
        P("M" + (x - 3) + " " + (G - 30) + "h60l-6-12h-48Z", "bk") + P("M" + (x - 3) + " " + (G - 30) + sc) + P("M" + (x + 12) + " " + (G - 14) + "v-6h9v6M" + (x + 30) + " " + (G - 14) + "v-5h8v5") };
    }
    function vybeWell(x) {
      spout = { x: x + 20, y: G - 76, l: x };
      return { w: 40, svg: P("M" + (x + 4) + " " + (G - 22) + "V" + (G - 48) + "M" + (x + 36) + " " + (G - 22) + "V" + (G - 48) + "M" + (x + 4) + " " + (G - 40) + "h32M" + (x + 20) + " " + (G - 40) + "v10") +
        P(R(x + 16, G - 30, 8, 6), "bk") + P(R(x, G - 20, 40, 20), "bk") + P("M" + x + " " + (G - 20) + "q20-8 40 0q-20 8-40 0Z", "bk") +
        P("M" + x + " " + (G - 10) + "h40M" + (x + 11) + " " + (G - 16) + "v6M" + (x + 28) + " " + (G - 16) + "v6M" + (x + 19) + " " + (G - 10) + "v10M" + (x + 33) + " " + (G - 10) + "v10") +
        P("M" + (x - 6) + " " + (G - 46) + "L" + (x + 20) + " " + (G - 64) + "L" + (x + 46) + " " + (G - 46) + "Z", "pk") };
    }

    function build() {
      W = keep.clientWidth;
      var plan = W >= 760 ? [tower, function (x) { return castle(x, 150); }, house, house, function (x) { return house(x, 2); }, market, house, tower, vybeWell]
        : W >= 560 ? [function (x) { return castle(x, 130); }, house, function (x) { return house(x, 2); }, market, house, vybeWell]
        : [function (x) { return castle(x, 108); }, house, function (x) { return house(x, 2); }, vybeWell];
      var parts = plan.map(function (mk, i) { return mk === house ? house(0, i % 2) : mk(0); }); // measured at 0, drawn in place below
      var used = parts.reduce(function (a, p) { return a + p.w; }, 0), gap = (W - 16 - used) / (parts.length - 1), x = 8, art = "";
      homes = [];
      plan.forEach(function (mk, i) {
        var p = mk === house ? house(Math.round(x), i % 2) : mk(Math.round(x));
        if (p.home) homes.push({ cx: p.home.cx, top: p.home.top, n: 0, b: i });
        art += '<g class="bld">' + p.svg + "</g>";
        x += p.w + gap;
      });
      // the palisade the game rings Haven with, behind everything
      var stakes = "";
      for (var s = 2; s < W - 6; s += 11) if (s < spout.l - 10 || s > spout.l + 44) stakes += "M" + s + " " + G + "V" + (G - 22) + "l3.5-6l3.5 6V" + G + "Z";
      var boilAnim = reduce ? "" : '<animate attributeName="seed" values="2;8;13;19" dur="0.6s" calcMode="discrete" repeatCount="indefinite"/>';
      keep.innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" aria-hidden="true" focusable="false">' +
        '<defs><filter id="hv-wob" x="-4%" y="-10%" width="108%" height="120%"><feTurbulence type="turbulence" baseFrequency="0.024" numOctaves="2" seed="2">' + boilAnim + '</feTurbulence><feDisplacementMap in="SourceGraphic" scale="2.4"/></filter></defs>' +
        '<g filter="url(#hv-wob)">' + P(stakes, "bk") + P("M0 " + (G - 8) + "H" + W + "M0 " + (G - 16) + "H" + W) + art + P("M0 " + G + "H" + W) + "</g>" +
        '<g class="sky"></g></svg>';
      sky = $(".sky", keep);
      var blds = keep.querySelectorAll(".bld");
      homes.forEach(function (h) { h.el = blds[h.b]; });
      per = W >= 560 ? 6 : 4;
      if (reduce) per = Math.min(per, homes.length);
    }

    // a cloud: puffs out of the well, drifts along an arc to its house, bobbing; settles if nobody says no in time
    function spawn() {
      spawned++;
      var free = homes.filter(function (h) { return !h.n && !clouds.some(function (c) { return c.home === h; }); });
      if (!free.length) free = homes.filter(function (h) { return !h.n; });
      if (!free.length) free = homes;
      var h = free[Math.floor(rnd() * free.length)], c = { home: h, p: 0, ph: rnd() * 6, s: 0.92 + rnd() * 0.22, fx: rnd() < 0.5 ? -1 : 1, set: false };
      c.sx = spout.x; c.sy = spout.y; c.tx = h.cx; c.ty = Math.max(18, h.top - 16);
      c.len = Math.abs(c.tx - c.sx) + 40;
      c.el = document.createElementNS("http://www.w3.org/2000/svg", "g");
      c.el.innerHTML = '<g class="' + (reduce ? "" : "hv-in") + '"><g filter="url(#hv-wob)"><path class="cl" filter="url(#cr-fill)" d="' + CLOUD + '"/><path d="' + CLOUD + '"/></g></g>';
      sky.appendChild(c.el);
      if (reduce) { c.p = 1; c.ty -= 6; }
      clouds.push(c); place(c);
    }
    function pos(c) {
      var e = c.p, x = c.sx + (c.tx - c.sx) * e, y = c.sy + (c.ty - c.sy) * e - Math.sin(Math.PI * e) * 22;
      if (!c.set && !reduce) y += Math.sin(c.ph + clock * 3.2) * 2.5;
      return { x: x, y: Math.max(16, y) };
    }
    function place(c) { var q = pos(c); c.el.setAttribute("transform", "translate(" + f(q.x) + " " + f(q.y) + ") scale(" + (c.fx * c.s).toFixed(2) + " " + c.s.toFixed(2) + ")"); }
    function settle(c) {
      c.set = true; c.home.n++;
      if (c.home.n > 1) c.ty -= 12 * (c.home.n - 1);
      c.home.el.classList.add("is-hooked");
      place(c); setHint();
    }

    function frame(t) {
      raf = 0;
      var dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t;
      clock += dt;
      if (spawned < per && clock >= nextAt) { spawn(); nextAt = clock + 2.6; }
      var speed = Math.max(W / 8, 64);
      clouds.forEach(function (c) {
        if (c.set) return;
        c.p = Math.min(1, c.p + speed * dt / c.len);
        if (c.p >= 1) settle(c); else place(c);
      });
      check();
      if (running()) raf = requestAnimationFrame(frame);
    }
    // only while there's a cloud in the air or one still to come, and only while you can see it
    function running() { return !reduce && visible && began && (spawned < per || clouds.some(function (c) { return !c.set; })); }
    function loop() { if (!raf && running()) { last = 0; raf = requestAnimationFrame(frame); } }
    function check() {
      if (!ended && spawned >= per && !clouds.some(function (c) { return !c.set; })) { ended = true; setHint(); }
    }

    function start() {
      if (began) return;
      began = true; ended = false; spawned = 0; said = 0; clock = 0; nextAt = 0.6;
      if (reduce) { while (spawned < per) spawn(); }
      setHint(); loop();
    }
    function say(x, y, words) {
      if (bubble) bubble.remove();
      clearTimeout(bubbleT);
      bubble = document.createElement("span");
      bubble.className = "hv-say"; bubble.textContent = words;
      bubble.style.left = Math.max(70, Math.min(W - 70, x)) + "px"; bubble.style.top = Math.max(30, y - 18) + "px";
      keep.appendChild(bubble);
      var b = bubble; bubbleT = setTimeout(function () { b.remove(); if (bubble === b) bubble = null; }, 1300);
    }
    function burst(q) {
      if (reduce) return;
      var g = document.createElementNS("http://www.w3.org/2000/svg", "g"), h = "";
      for (var k = 0; k < 6; k++) {
        var a = k / 6 * Math.PI * 2 + rnd() * 0.6, d = 16 + rnd() * 12;
        h += '<circle class="cl hv-puff" cx="' + f(q.x + Math.cos(a) * 6) + '" cy="' + f(q.y + Math.sin(a) * 4) + '" r="' + f(5 + rnd() * 3) + '" style="--dx:' + f(Math.cos(a) * d) + "px;--dy:" + f(Math.sin(a) * d * 0.7) + 'px"/>';
      }
      g.innerHTML = h; g.setAttribute("filter", "url(#cr-fill)");
      sky.appendChild(g);
      setTimeout(function () { g.remove(); }, 560);
    }
    // say no: the drifting cloud nearest its house goes first; with none drifting, help someone off theirs
    function no() {
      if (!began) start();
      if (!clouds.length) { if (reduce || ended) return; }
      acted = true;
      var pick = null;
      clouds.forEach(function (c) { if (!c.set && (!pick || c.len * (1 - c.p) < pick.len * (1 - pick.p))) pick = c; });
      if (!pick) pick = clouds.filter(function (c) { return c.set; }).pop();
      if (!pick) { setHint(); return; }
      var q = pos(pick);
      clouds.splice(clouds.indexOf(pick), 1);
      pick.el.remove();
      if (pick.set) { pick.home.n--; if (!pick.home.n) pick.home.el.classList.remove("is-hooked"); }
      said++;
      burst(q);
      say(q.x, q.y - 12 * pick.s, pick.set ? "Off the clouds!" : SAY[said % 2 ? 0 : 1]);
      if (reduce && !clouds.length) ended = true;
      check(); setHint();
    }
    function again() {
      clouds.forEach(function (c) { c.el.remove(); });
      clouds = []; homes.forEach(function (h) { h.n = 0; h.el.classList.remove("is-hooked"); });
      began = false; acted = false; start();
    }

    function setHint() {
      var hooked = clouds.filter(function (c) { return c.set; }).length, btn = function (act, words) { return '<button type="button" class="hint-btn" data-act="' + act + '">' + words + "</button>"; }, t;
      if (!began) t = "Haven is growing.";
      else if (ended && !hooked) t = "Haven&rsquo;s clear. You said no " + said + (said === 1 ? " time. " : " times. ") + btn("again", "Another season");
      else if (ended) t = hooked + (hooked === 1 ? " person" : " people") + " hooked. " + btn("no", "Get them off the clouds");
      else if (!acted) t = "VYBE&rsquo;s clouds are drifting in. " + btn("no", "Say no") + " or " + press + " anywhere here";
      else t = "Said no " + said + (said === 1 ? " time" : " times") + (hooked ? ", " + hooked + " hooked" : "") + ". " + btn("no", "Say no");
      hint.innerHTML = t;
    }

    hint.setAttribute("aria-live", "polite");
    hint.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("[data-act]");
      if (!a) return; e.stopPropagation();
      if (a.dataset.act === "no") no(); else if (a.dataset.act === "again") again();
    });
    sec.addEventListener("click", function (e) { if (!interactive(e.target)) no(); });
    build(); setHint();
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { visible = e.isIntersecting; if (visible) loop(); }); }).observe(keep);
      once(keep, function () { setTimeout(start, 500); }, 0.6);
    }
    addEventListener("resize", function () {
      if (keep.clientWidth === W) return;
      var was = began;
      clouds = []; began = false; ended = false; acted = false; spawned = 0; said = 0;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      build(); setHint(); if (was) start();
    });
  })();

  /* ---------- Dumpling: the painted vine from its home page; each click grows it to the next flowers ----------
     Ported from Dumpling's own vine: one smooth line down the margin (centripetal Catmull-Rom, so it never loops),
     leaves that unfurl and tendrils that uncoil as the line passes them, and its home page's flower clusters, which
     open when the vine reaches them and fold away if it's cut back past them. */
  (function () {
    var sec = $("#dumpling"), hint = $("#dumplingHint"), chip = sec && $(".name--dumpling", sec), work = sec && $(".work", sec), media = work && $(".media", work);
    if (!sec || !hint || !chip || !media) return;
    var NS = "http://www.w3.org/2000/svg", LEAF = ["#1FA35C", "#127A40", "#7FCB6A", "#0C5B33"], JX = 70 / 240, JY = 90 / 220;
    var planter = $(".planter", chip);
    var svg = document.createElementNS(NS, "svg"), lineG = document.createElementNS(NS, "g"), leafG = document.createElementNS(NS, "g");
    svg.setAttribute("class", "dl-vine"); svg.setAttribute("aria-hidden", "true"); svg.setAttribute("focusable", "false");
    svg.appendChild(lineG); svg.appendChild(leafG); sec.insertBefore(svg, sec.firstChild);
    var stem = document.createElementNS(NS, "path"), shine = document.createElementNS(NS, "path");
    stem.setAttribute("class", "dl-line is-stem"); shine.setAttribute("class", "dl-line is-shine");
    lineG.appendChild(stem); lineG.appendChild(shine);
    // the two clusters, at the picture's corners, drawn from the same files as Dumpling's home page
    var blooms = ["a", "b"].map(function (k, i) {
      var d = document.createElement("div");
      d.className = "dl-bloom dl-bloom--" + k; d.setAttribute("aria-hidden", "true");
      work.appendChild(d);
      fetch("assets/img/dumpling/bloom-" + (i ? 1 : 2) + ".svg").then(function (r) { return r.ok ? r.text() : ""; }).then(function (t) { if (t) d.innerHTML = t; }).catch(function () {});
      return d;
    });

    function seg(a, b, c, d) {
      var d1 = Math.sqrt(Math.hypot(b.x - a.x, b.y - a.y)) || 1e-3, d2 = Math.sqrt(Math.hypot(c.x - b.x, c.y - b.y)) || 1e-3, d3 = Math.sqrt(Math.hypot(d.x - c.x, d.y - c.y)) || 1e-3;
      var m1 = 3 * d1 * (d1 + d2), m2 = 3 * d3 * (d3 + d2);
      var p1 = function (u) { return (d1 * d1 * c[u] - d2 * d2 * a[u] + (2 * d1 * d1 + 3 * d1 * d2 + d2 * d2) * b[u]) / m1; };
      var p2 = function (u) { return (d3 * d3 * b[u] - d2 * d2 * d[u] + (2 * d3 * d3 + 3 * d3 * d2 + d2 * d2) * c[u]) / m2; };
      return [b, { x: p1("x"), y: p1("y") }, { x: p2("x"), y: p2("y") }, c];
    }
    function bez(c, t) { var u = 1 - t; return { x: u * u * u * c[0].x + 3 * u * u * t * c[1].x + 3 * u * t * t * c[2].x + t * t * t * c[3].x, y: u * u * u * c[0].y + 3 * u * u * t * c[1].y + 3 * u * t * t * c[2].y + t * t * t * c[3].y }; }
    function curlPath(r0, turns) {
      var reach = r0 * 2.6, d = "M0,0 Q" + f(reach * 0.55) + "," + f(r0 * 0.15) + " " + f(reach) + "," + f(-r0 * 0.1), cx = reach, cy = -r0 * 1.1;
      for (var j = 1; j <= 34; j++) { var t = j / 34, th = Math.PI / 2 - t * turns * 2 * Math.PI, r = r0 * (1 - 0.78 * t); d += " L" + f(cx + r * Math.cos(th)) + "," + f(cy + r * Math.sin(th)); }
      return d;
    }

    var total = 0, stops = [0, 0, 0, 0], leaves = [], curls = [], flowers = [], D = 0, stage = 0, raf = 0, began = false;
    function layout() {
      var W = sec.clientWidth, H = sec.offsetHeight, sr = sec.getBoundingClientRect();
      svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.style.height = H + "px";
      var phone = matchMedia("(max-width: 720px)").matches;
      var R = function (el) { var r = el.getBoundingClientRect(); return { l: r.left - sr.left, t: r.top - sr.top, r: r.right - sr.left, b: r.bottom - sr.top, w: r.width, h: r.height }; };
      var c = R(chip), m = R(media), A = R(blooms[0]), B = R(blooms[1]);
      var lane = phone ? 7 : Math.max(10, m.l - 46), ap = phone ? 34 : 80;
      var words = [".kicker", ".voice", ".more"].map(function (s) { var r = R($(s, sec)); return { l: r.l - 8, r: r.r + 8, t: r.t - 8, b: r.b + 8 }; });
      var clear = function () { for (var i = 0; i < arguments.length; i++) { var p = arguments[i]; if (words.some(function (w) { return p.x > w.l && p.x < w.r && p.y > w.t && p.y < w.b; })) return false; } return true; };
      var a = { x: A.l + A.w * JX, y: A.t + A.h * JY }, b = { x: B.l + B.w * JX, y: B.t + B.h * JY };
      var rand = rng(1208), pts = [], flip = 1, at = {};
      var add = function (x, y, name) { pts.push({ x: x, y: y }); if (name) at[name] = pts.length - 1; };
      var sway = function (to) { var from = pts[pts.length - 1].y, n = Math.floor((to - from) / 280); for (var i = 1; i <= n; i++) { flip = -flip; add(lane + flip * (phone ? 3 : 9 + rand() * 9), from + ((to - from) * i) / (n + 1)); } };
      // out from behind the name, down the margin, into each cluster and back out, then a little further
      add(c.l + 4, c.t + c.h * 0.62);
      add(lane, c.t + c.h * 0.62 + ap * 0.7, "sprout");
      sway(a.y - ap); add(lane, a.y - ap); add(a.x, a.y, "a"); add(lane, a.y + ap);
      sway(b.y - ap); add(lane, b.y - ap); add(b.x, b.y, "b"); add(lane, b.y + ap);
      add(lane + (phone ? 3 : 6), Math.min(H - 12, b.y + ap + 110));

      var xs = [pts[0].x], ys = [pts[0].y], ls = [0], atWp = [0], len = 0, dd = "M" + f(pts[0].x) + "," + f(pts[0].y);
      for (var i = 0; i < pts.length - 1; i++) {
        var P = pts[i], Q = pts[i + 1], A0 = pts[i - 1] || { x: 2 * P.x - Q.x, y: 2 * P.y - Q.y }, B0 = pts[i + 2] || { x: 2 * Q.x - P.x, y: 2 * Q.y - P.y };
        var cc = seg(A0, P, Q, B0), n = Math.max(8, Math.ceil(Math.hypot(Q.x - P.x, Q.y - P.y) / 10)), prev = cc[0];
        for (var j = 1; j <= n; j++) { var p = bez(cc, j / n); len += Math.hypot(p.x - prev.x, p.y - prev.y); xs.push(p.x); ys.push(p.y); ls.push(len); prev = p; }
        atWp.push(len);
        dd += "C" + f(cc[1].x) + "," + f(cc[1].y) + " " + f(cc[2].x) + "," + f(cc[2].y) + " " + f(cc[3].x) + "," + f(cc[3].y);
      }
      total = len;
      [stem, shine].forEach(function (pth) { pth.setAttribute("d", dd); pth.setAttribute("pathLength", total.toFixed(2)); pth.style.strokeDasharray = total.toFixed(2) + " " + (total + 2).toFixed(2); });
      stops = [atWp[at.sprout] + 70, atWp[at.a], atWp[at.b], total];

      // leaves along it, clear of the clusters and the words, alternating sides; now and then a tendril
      leafG.replaceChildren(); leaves = []; curls = [];
      var near = [atWp[at.a], atWp[at.b]];
      var tangent = function (i) { return (Math.atan2(ys[i] - ys[i - 1], xs[i] - xs[i - 1]) * 180) / Math.PI; };
      var out = function (i, ang, reach) { return { x: xs[i] + Math.cos((ang * Math.PI) / 180) * reach, y: ys[i] + Math.sin((ang * Math.PI) / 180) * reach }; };
      var addCurl = function (i, ang, r0, mirror, lead) {
        if (!clear(out(i, ang, r0 * 1.5), out(i, ang, r0 * 3.2))) return;
        var pth = document.createElementNS(NS, "path");
        pth.setAttribute("d", curlPath(r0, 1.6)); pth.setAttribute("class", "dl-curl"); pth.setAttribute("pathLength", "1");
        pth.setAttribute("transform", "translate(" + f(xs[i]) + " " + f(ys[i]) + ") rotate(" + f(ang) + ")" + (mirror ? " scale(1 -1)" : ""));
        leafG.appendChild(pth); curls.push({ p: pth, at: ls[i] - (lead || 0), s: -1 });
      };
      var next = 60, nextCurl = 300;
      flip = 1;
      for (var k = 1; k < ls.length; k++) {
        if (ls[k] >= nextCurl) {
          nextCurl = ls[k] + 520 + rand() * 300;
          if (!near.some(function (q) { return Math.abs(q - ls[k]) < 140; })) addCurl(k, tangent(k) + flip * 52, phone ? 6 : 8 + rand() * 3, flip > 0);
        }
        if (ls[k] < next) continue;
        next = ls[k] + (phone ? 150 : 170) + rand() * 90;
        if (near.some(function (q) { return Math.abs(q - ls[k]) < 110; })) continue;
        var ang = tangent(k) + flip * (50 + rand() * 20);
        flip = -flip;
        var sz = (phone ? 0.7 : 1) * (0.8 + rand() * 0.45);
        if (!clear(out(k, ang, 11 * sz), out(k, ang, 22 * sz))) continue;
        var g = document.createElementNS(NS, "g"), L = 22 * sz, w = L * 0.36, col = LEAF[Math.floor(rand() * LEAF.length)];
        g.innerHTML = '<path d="M0,0 C' + f(L * 0.25) + "," + f(-w) + " " + f(L * 0.75) + "," + f(-w * 0.7) + " " + f(L) + ",0 C" + f(L * 0.7) + "," + f(w * 0.75) + " " + f(L * 0.25) + "," + f(w) + ' 0,0Z" fill="' + col + '"/><path d="M' + f(L * 0.1) + ",0 L" + f(L * 0.85) + ',0" stroke="#C3DF63" stroke-width="1" stroke-linecap="round" opacity="0.7"/>';
        leafG.appendChild(g);
        leaves.push({ g: g, at: ls[k], base: "translate(" + f(xs[k]) + " " + f(ys[k]) + ") rotate(" + f(ang) + ")", s: -1 });
      }
      // the growing tip ends in a curl
      addCurl(ls.length - 1, tangent(ls.length - 1) - 20, phone ? 7 : 10, false, 90);
      flowers = blooms.map(function (el, i) { return { el: el, at: near[i], open: el.hasAttribute("data-open") }; });
      draw(true);
    }

    function draw(force) {
      var off = (D <= 0 ? total + 1 : total - D).toFixed(2);
      stem.style.strokeDashoffset = off; shine.style.strokeDashoffset = off;
      leaves.forEach(function (l) {
        var s = Math.max(0, Math.min(1, (D - l.at) / 70));
        if (!force && Math.abs(s - l.s) < 0.01 && !(s === 1 && l.s !== 1) && !(s === 0 && l.s !== 0)) return;
        l.s = s;
        // a leaf unfurls from its base: it grows and swings out from against the stem
        l.g.setAttribute("transform", l.base + " rotate(" + ((1 - s) * -60).toFixed(1) + ") scale(" + (0.02 + s * 0.98).toFixed(3) + ")");
      });
      curls.forEach(function (c) {
        var s = Math.max(0, Math.min(1, (D - c.at) / 90));
        if (!force && Math.abs(s - c.s) < 0.01 && !(s === 1 && c.s !== 1) && !(s === 0 && c.s !== 0)) return;
        c.s = s; c.p.style.strokeDashoffset = (1 - s).toFixed(3); c.p.style.visibility = s > 0 ? "visible" : "hidden";
      });
      // a cluster grows once the vine reaches it, and folds away if the vine is cut back well past it
      flowers.forEach(function (fl) {
        var open = fl.open ? D > Math.max(0, fl.at - 60) : D >= fl.at - 1;
        if (open === fl.open) return;
        fl.open = open; fl.el.toggleAttribute("data-open", open);
      });
    }

    function growTo(to) {
      cancelAnimationFrame(raf);
      if (reduce) { D = to; draw(); return; }
      var from = D, t0 = performance.now(), ms = Math.max(600, Math.min(1900, Math.abs(to - from) * 1.5));
      (function step(now) {
        var t = Math.min(1, (now - t0) / ms), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        D = from + (to - from) * e; draw();
        if (t < 1) raf = requestAnimationFrame(step);
      })(t0);
    }
    function setHint() {
      if (stage >= 3) hint.innerHTML = 'In full bloom, the way it grows on Dumpling&rsquo;s home page. <button type="button" class="hint-btn" data-act="cut">Cut it back</button>';
      else if (stage === 0) hint.innerHTML = '<button type="button" class="hint-btn" data-act="grow">Grow the vine</button> or ' + press + " anywhere here";
      else hint.innerHTML = '<button type="button" class="hint-btn" data-act="grow">Grow it more</button> · ' + stage + " of 3";
    }
    function grow() { if (stage >= 3) return; began = true; stage++; growTo(stops[stage]); setHint(); }
    function cut() { stage = 0; growTo(stops[0]); setHint(); }
    hint.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("[data-act]");
      if (!b) return; e.stopPropagation();
      if (b.dataset.act === "grow") grow(); else cut();
    });
    sec.addEventListener("click", function (e) { if (interactive(e.target)) return; grow(); });

    layout(); setHint();
    if (reduce) { stage = 3; D = total; if (planter) planter.setAttribute("data-open", ""); draw(true); setHint(); }
    else once(sec, function () {
      if (planter) planter.setAttribute("data-open", "");
      // the first shoot comes out on its own, once the flowers on the name have opened
      setTimeout(function () { if (!began) growTo(stops[0]); }, 900);
    }, 0.35);
    var pending = 0;
    var relayout = function () { cancelAnimationFrame(pending); pending = requestAnimationFrame(function () { cancelAnimationFrame(raf); layout(); D = began || reduce ? stops[stage] : D > 0 ? stops[0] : 0; draw(true); }); };
    // the picture loading, the fonts arriving and the window changing all move the margin: lay it out again
    if ("ResizeObserver" in window) new ResizeObserver(relayout).observe(sec);
    addEventListener("resize", relayout);
  })();

  /* ================= the drawn hand: the name, the nav, the marks and the buttons ================= */
  var SVGNS = "http://www.w3.org/2000/svg", T0 = Date.now();
  // the crayon grains, on pages that don't carry them inline
  // the boil, as chalk draws it: the grain's seeds step through 4 frames every 0.6s, so a drawing redraws its line the
  // way a hand-drawn film does. Drawings only; words stay still. Asked for less motion, the grain holds still.
  var BOIL = reduce ? "" : ['<animate attributeName="seed" values="11;23;37;41" dur="0.6s" calcMode="discrete" repeatCount="indefinite"/>', '<animate attributeName="seed" values="5;9;14;18" dur="0.6s" calcMode="discrete" repeatCount="indefinite"/>'];
  function boil(filter) {
    if (!BOIL || !filter) return;
    var t = filter.querySelectorAll("feTurbulence");
    if (t[0]) t[0].insertAdjacentHTML("beforeend", BOIL[0]);
    if (t[1]) t[1].insertAdjacentHTML("beforeend", BOIL[1]);
  }
  boil(document.getElementById("cr-fill"));
  if (!document.getElementById("cr-mk")) {
    var defs = document.createElementNS(SVGNS, "svg");
    defs.setAttribute("width", "0"); defs.setAttribute("height", "0"); defs.setAttribute("aria-hidden", "true");
    defs.style.position = "absolute";
    defs.innerHTML = '<defs><filter id="cr-mk" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB">' +
      '<feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="11" result="n"/>' +
      '<feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -3.2 0 0 0 2.75" result="m"/>' +
      '<feComposite in="SourceGraphic" in2="m" operator="in" result="t"/>' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="5" result="w"/>' +
      '<feDisplacementMap in="t" in2="w" scale="1.4" xChannelSelector="R" yChannelSelector="G"/></filter></defs>';
    document.body.appendChild(defs);
    boil(document.getElementById("cr-mk"));
  }
  function svgEl(w, h, cls, inner) { return '<svg class="' + cls + '" viewBox="0 0 ' + f(w) + " " + f(h) + '" aria-hidden="true" focusable="false">' + inner + "</svg>"; }
  function streaks(d, box, seed, step, cls, width) {
    var id = "cl" + (uid++);
    return '<clipPath id="' + id + '"><path d="' + d + '"/></clipPath><g clip-path="url(#' + id + ')"><path class="' + cls + '" stroke-width="' + width + '" d="' + hatch(box[0], box[1], box[2], box[3], seed, step) + '"/></g>';
  }
  // a pen's loop round a word: starts past its end, a touch of tilt, overshoots
  function ring(w, h, seed) {
    var cx = w / 2, cy = h / 2, rx = w / 2 - 3, ry = h / 2 - 3, d = "", n = 40, rnd = rng(seed || 7), tilt = -0.03;
    for (var i = 0; i <= n; i++) {
      var t = -2.6 + (i / n) * (Math.PI * 2 + 0.32), k = 1 + (rnd() - 0.5) * 0.03;
      var x = Math.cos(t) * rx * k, y = Math.sin(t) * ry * k;
      d += (i ? "L" : "M") + f(cx + x * Math.cos(tilt) - y * Math.sin(tilt)) + " " + f(cy + x * Math.sin(tilt) + y * Math.cos(tilt));
    }
    return d;
  }
  function wave(w, h) { var y = h / 2, q = (w - 4) / 4; return "M2 " + f(y + 1) + " Q" + f(2 + q / 2) + " " + f(y - 2.4) + " " + f(2 + q) + " " + f(y + .6) + " T" + f(2 + 2 * q) + " " + f(y + .6) + " T" + f(2 + 3 * q) + " " + f(y + .6) + " T" + f(w - 2) + " " + f(y); }
  function marks(el) {
    if (!el) return;
    el.querySelectorAll(".loop, .ul").forEach(function (x) { x.remove(); });
    var w = el.offsetWidth, h = el.offsetHeight;
    if (!w) return;
    el.insertAdjacentHTML("beforeend",
      svgEl(w + 26, h + 17, "loop", '<path class="ink-accent" pathLength="1" d="' + ring(w + 26, h + 17, w) + '"/>') +
      svgEl(w + 4, 8, "ul", '<path class="ink-accent" pathLength="1" d="' + wave(w + 4, 8) + '"/>'));
  }
  // the name: a crayon flower, and a swoosh under it
  var name = null; // the name is drawn by assets/crayon.js
  if (name && !name.querySelector(".spark")) {
    var label = name.textContent.trim();
    name.innerHTML = svgEl(40, 40, "spark", '<g filter="url(#cr-mk)"><path class="fill-accent" d="' + flower(20, 20, 19) + '"/>' + streaks(flower(20, 20, 19), [0, 0, 40, 40], 9, 6.5, "mk__s", 2.6) + "</g>" +
      '<path fill="#FFFCF6" d="' + circle(20, 20, 3.9) + '"/>') + '<span class="top__label">' + label + "</span>";
    name.setAttribute("aria-label", label);
  }
  function swoosh() {
    if (!name) return;
    var old = name.querySelector(".swoosh"); if (old) old.remove();
    var t = name.querySelector(".top__label"), w = t ? t.offsetWidth + 6 : 120;
    name.insertAdjacentHTML("beforeend", svgEl(w, 11, "swoosh", '<path class="ink-accent" pathLength="1" d="M2 7.4 C' + f(w * .28) + " 3.2 " + f(w * .62) + " 9.6 " + f(w - 2) + ' 4.2"/>'));
    // redrawn after it has finished drawing in (fonts arriving late, a resize): it simply stays drawn
    if (Date.now() - T0 > 1300) { var sp = name.querySelector(".swoosh path"); sp.style.animation = "none"; sp.style.strokeDashoffset = "0"; }
  }
  // crayon marks: <span class="mk" data-mk="star" style="--mk:#hex">
  var MARK = {
    star: function () { return { d: star(20, 20, 19) }; },
    flower: function () { return { d: flower(20, 20, 19), c: circle(20, 20, 3.8) }; },
    daisy: function () { var d = ""; for (var i = 0; i < 12; i++) { var a = (i * 2 * Math.PI) / 12, x = 20 + Math.cos(a) * 11.8, y = 20 + Math.sin(a) * 11.8, rx = 8, ry = 3.3, c = Math.cos(a), sn = Math.sin(a), deg = f(a * 180 / Math.PI); d += "M" + f(x - c * rx) + " " + f(y - sn * rx) + " A" + rx + " " + ry + " " + deg + " 1 1 " + f(x + c * rx) + " " + f(y + sn * rx) + " A" + rx + " " + ry + " " + deg + " 1 1 " + f(x - c * rx) + " " + f(y - sn * rx) + " Z "; } return { d: d, c: circle(20, 20, 5.4) }; },
    heart: function () { return { d: heart(20, 21.5, 21) }; },
    blob: function () { return { d: "M11 5 H30 Q36 5 36 11.5 V28 Q36 35 29 35 H10.5 Q4.5 35 4.5 29 V12 Q4.5 5 11 5 Z" }; },
    ring: function () { return { d: circle(20, 20, 17), c: circle(20, 20, 6.5), hole: true }; },
    drop: function () { return { d: "M20 2.5 C24 10 31.5 16 31.5 24.5 A11.5 11.5 0 1 1 8.5 24.5 C8.5 16 16 10 20 2.5 Z" }; },
    cloud: function () { return { d: "M8.6 30 C3.5 30 2.8 21.8 8.4 21 C8.2 15.2 14.8 12.6 18.4 16.2 C20 9.4 30.6 9.2 31.4 17.2 C37.6 16.4 39.4 25 34.2 28.6 C33.4 30 32.6 30 31.6 30 Z" }; }
  };
  document.querySelectorAll(".mk[data-mk]").forEach(function (el, i) {
    var m = (MARK[el.dataset.mk] || MARK.star)(), seed = 30 + i * 7;
    var inner = '<g filter="url(#cr-mk)"><path class="mk__f" d="' + m.d + '"/>' + streaks(m.d, [0, 0, 40, 40], seed, 6.5, "mk__s", 2.6) + "</g>";
    if (m.c) inner += '<path class="' + (m.hole ? "mk__h" : "mk__c") + '" style="' + (m.hole ? "fill:var(--bg)" : (el.dataset.mkc ? "fill:" + el.dataset.mkc : "")) + '" d="' + m.c + '"/>';
    el.innerHTML = svgEl(40, 40, "", inner);
  });
  // buttons: wax streaks across, a drawn arrow
  function wax(b) {
    var old = b.querySelector(".btn__wax"); if (old) old.remove();
    var w = b.offsetWidth, h = b.offsetHeight; if (!w) return;
    b.insertAdjacentHTML("afterbegin", svgEl(w, h, "btn__wax", '<path d="' + hatch(0, 0, w, h, 17, 15) + '"/>'));
  }
  var btns = Array.prototype.slice.call(document.querySelectorAll(".btn"));
  btns.forEach(function (b) {
    var arrow = b.querySelector('[aria-hidden="true"]'); if (arrow) arrow.remove();
    b.innerHTML = '<span class="btn__t">' + b.innerHTML.trim() + "</span>" + svgEl(28, 16, "btn__arrow", '<path d="M2 8.7 C9 7.9 16 8.5 25.2 7.7 M19 2.4 C21.2 4.7 23.2 6.4 25.6 7.7 C23.3 9.1 21.4 11 19.3 13.7"/>');
  });
  var drawnTargets = Array.prototype.slice.call(document.querySelectorAll(".top__nav a, .filters button"));
  function drawAll() { drawnTargets.forEach(marks); swoosh(); btns.forEach(wax); }
  drawAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawAll);
  var rz; addEventListener("resize", function () { clearTimeout(rz); rz = setTimeout(drawAll, 150); });
})();

/* ---------- the photo in the hello: it grows on hover, or on a tap on phones ---------- */
(function () {
  var me = document.querySelector(".me"); if (!me) return;
  var S = 2.8, GAP = 10;
  // grow from a point that keeps the bigger photo on screen, wherever the line put it
  function aim() {
    var box = me.offsetParent; if (!box) return;
    // where the line put it, untouched by its own tilt or growth
    var w = me.offsetWidth, left = box.getBoundingClientRect().left + me.offsetLeft, vw = document.documentElement.clientWidth;
    var lo = (left + w * S - vw + GAP) / (S - 1), hi = (left - GAP) / (S - 1);
    me.style.setProperty("--me-o", Math.round(Math.min(hi, Math.max(lo, w / 2))) + "px");
  }
  me.addEventListener("pointerenter", aim);
  me.addEventListener("pointerdown", aim);
  var touch = matchMedia("(hover: none)");
  me.addEventListener("click", function (e) {
    if (!touch.matches) return;
    e.stopPropagation(); aim(); me.classList.toggle("is-big");
  });
  function shrink() { me.classList.remove("is-big"); }
  document.addEventListener("click", shrink);
  addEventListener("scroll", shrink, { passive: true });
})();
