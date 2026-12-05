/* /about: the clay figure on a WebGL stage.
   One full frame of Seyi covered in stickers, plus one overlay that holds only what changes when he blinks
   (about/img/manifest.json). One face only: every pixel of skin, nose and lips is the same in every shot. The page
   scrolls through beats; the camera flies to each beat's sticker group and the card for the beat pops in. Depth of field keeps the group sharp; canvas weave, grain and faint scan lines sit on top.
   Everything is drawn in one full-screen shader pass. */
(() => {
  "use strict";
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const stage = document.querySelector(".stage");
  const canvas = document.querySelector(".stage__gl");
  const tip = document.querySelector(".stage__tip");
  const beats = Array.prototype.slice.call(document.querySelectorAll(".beat"));
  const cards = beats.map((b) => b.querySelector(".card"));
  const FIG = 1536;                                   // the figure's own pixel space (the manifest scales to it)
  const BEAT = beats.map((b) => {
    const c = b.dataset.cam.split(/\s+/).map(Number);
    const h = b.querySelector("h2, h1");
    return { x: c[0], y: c[1], k: c[2], side: b.dataset.side, id: b.id, name: h ? h.textContent.trim() : "" };
  });

  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: "high-performance" });
  if (!gl) { root.classList.add("no-stage"); return; }
  root.classList.add("has-stage");

  /* ---------- shaders ---------- */
  const VS = `#version 300 es
  in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
  const FS = `#version 300 es
  precision highp float;
  uniform sampler2D uBase, uBlink;
  uniform vec4 uBlinkRect;
  uniform float uBlinkOn;
  uniform vec2 uRes;        // canvas px
  uniform vec2 uCam;        // figure px at the canvas centre
  uniform float uZoom;      // canvas px per figure px
  uniform vec2 uFocus;      // figure px
  uniform float uFocusR;    // figure px kept sharp round the focus
  uniform float uBlur;      // most blur, canvas px
  uniform float uTexScale;  // texture px per figure px
  uniform float uTime, uDpr, uGrain;
  uniform vec2 uJitter;
  uniform vec3 uBg;
  out vec4 o;

  vec4 over(sampler2D t, vec4 r, vec2 uv, float lod) {
    vec2 q = (uv - r.xy) / (r.zw - r.xy);
    if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return vec4(0.);
    return textureLod(t, q, lod);
  }
  vec4 scene(vec2 uv, float lod) {
    bool inside = uv.x >= 0. && uv.y >= 0. && uv.x <= 1. && uv.y <= 1.;
    vec3 c = inside ? textureLod(uBase, uv, lod).rgb : uBg;
    float figure = smoothstep(.035, .1, length(c - uBg));
    if (uBlinkOn > .5) { vec4 f = over(uBlink, uBlinkRect, uv, lod); c = c * (1. - f.a) + f.rgb; }
    return vec4(c, figure);
  }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    vec2 fc = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
    vec2 ip = uCam + (fc - uRes * .5) / uZoom + uJitter;
    vec2 uv = ip / ${FIG}.;
    float lod0 = log2(max(uTexScale / uZoom, 1.));
    float d = length(ip - uFocus);
    float bpx = uBlur * smoothstep(uFocusR, uFocusR * 2.6, d);
    vec4 s;
    if (bpx < .7) {
      s = scene(uv, lod0);
    } else {
      float r = bpx / uZoom;                                  // blur radius, figure px
      float lod = max(lod0, log2(max(r * uTexScale * .55, 1.)));
      float a0 = hash(fc) * 6.2832;
      s = scene(uv, lod) * .25; float w = .25;
      for (int i = 0; i < 8; i++) {
        float fi = float(i);
        float a = a0 + fi * 2.39996, rr = sqrt((fi + .5) / 8.) * r;
        s += scene(uv + vec2(cos(a), sin(a)) * rr / ${FIG}., lod); w += 1.;
      }
      s /= w;
    }
    vec3 c = s.rgb; float fig = clamp(s.a, 0., 1.);
    // the canvas the figure stands on: a fine weave and a few soft blotches, only behind him
    float amp = .022 * smoothstep(2.5, 6., 4.2 * uZoom);
    float weave = sin(ip.x * 1.5) * .5 + sin(ip.y * 1.5) * .5 + (vnoise(ip * .7) - .5) * .8;
    float blot = vnoise(ip / 90.) - .5;
    c *= 1. + (weave * amp + blot * .03) * (1. - fig);
    // film: grain that changes 24 times a second, and faint scan lines every 3 screen px
    float g = hash(fc + floor(uTime * 24.) * vec2(17.13, 31.71)) - .5;
    c += g * uGrain;
    c *= 1. - .03 * step(mod(fc.y / uDpr, 3.), 1.);
    c = c * .975 + .012;
    o = vec4(c, 1.);
  }`;
  function sh(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { console.warn(e); root.classList.remove("has-stage"); root.classList.add("no-stage"); return; }
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  ["uBase", "uBlink", "uBlinkRect", "uBlinkOn", "uRes", "uCam", "uZoom", "uFocus", "uFocusR", "uBlur", "uTexScale", "uTime", "uDpr", "uGrain", "uJitter", "uBg"]
    .forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
  gl.uniform1i(U.uBase, 0); gl.uniform1i(U.uBlink, 1);

  /* ---------- textures ---------- */
  function texture(img, premultiply) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function load(src) {
    return new Promise((res, rej) => { const i = new Image(); i.decoding = "async"; i.onload = () => res(i); i.onerror = rej; i.src = src; });
  }
  const DIR = "about/img/";
  const big = Math.max(innerWidth, innerHeight) * Math.min(devicePixelRatio || 1, 2) > 1700;
  const SET = big ? "d" : "m";
  let man = null, base = null, texScale = 1;
  let blink = null;

  /* ---------- layout: where each beat puts its stickers on screen ---------- */
  let W = 0, H = 0, dpr = 1, tops = [], narrow = false;
  function measure() {
    dpr = Math.min(devicePixelRatio || 1, 1.6);   // the blur and grain hide the difference, and laptops stay smooth
    W = innerWidth; H = innerHeight;
    narrow = W <= 900 || W / H < 0.8;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    tops = beats.map((b) => b.offsetTop);
  }
  // the figure's whole bust is about 1100 x 1380 figure px (top of the hair ~70, the cut at the bottom ~1432);
  // the bar at the top takes TOP px, and on a phone the card takes the bottom half
  const TOP = 66;
  function fit() {
    return narrow ? Math.min(W * 0.96 / 1100, (H * 0.55 - TOP) * 0.96 / 1380) : Math.min((H - TOP) * 0.92 / 1380, W * 0.9 / 1100);
  }
  function framing(b) {
    const z = fit() * b.k;
    let sx = 0.5 * W, sy;
    if (narrow) {
      sy = b.k > 1.05 ? (TOP + H * 0.5) / 2 : (TOP + H * 0.55) / 2 + (b.y - 750) * z;
    } else {
      if (b.side === "right") sx = 0.37 * W;
      else if (b.side === "left") sx = 0.63 * W;
      else if (b.side === "intro") sx = 0.62 * W;
      const mid = TOP + (H - TOP) / 2;
      sy = b.k > 1.05 ? Math.min(Math.max(mid, H * 0.92 - (1432 - b.y) * z), TOP + (H - TOP) * 0.7) : mid + (b.y - 750) * z;
    }
    return { fx: b.x, fy: b.y, sx: sx, sy: sy, z: z, k: b.k };
  }
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  /* ---------- the scroll decides where the camera wants to be, which card ---------- */
  let want = null, cam = null, active = -1, settled = true;
  function target() {
    const y = scrollY;
    let i = 0;
    while (i < tops.length - 1 && y >= tops[i + 1]) i++;
    const span = i < tops.length - 1 ? tops[i + 1] - tops[i] : 1;
    const t = i < tops.length - 1 ? Math.min(1, Math.max(0, (y - tops[i]) / span)) : 0;
    const A = framing(BEAT[i]), B = framing(BEAT[Math.min(i + 1, BEAT.length - 1)]);
    let u = Math.min(1, Math.max(0, (t - 0.36) / 0.6));
    u = reduce ? (u > 0.5 ? 1 : 0) : ease(u);
    const lerp = (a, b) => a + (b - a) * u;
    // far apart: pull back a little on the way, like a camera moving between two close-ups
    const dist = Math.hypot(A.fx - B.fx, A.fy - B.fy);
    const dip = reduce ? 0 : Math.min(0.55, dist / 900) * Math.sin(Math.PI * u);
    const z = Math.exp(lerp(Math.log(A.z), Math.log(B.z)) - dip);
    const k = z / fit();
    const card = t < 0.5 ? i : t > 0.92 && i < BEAT.length - 1 ? i + 1 : -1;
    return { fx: lerp(A.fx, B.fx), fy: lerp(A.fy, B.fy), sx: lerp(A.sx, B.sx), sy: lerp(A.sy, B.sy), z, k, card, hold: card >= 0 ? card : -1 };
  }
  function setCard(n) {
    if (n === active) return;
    if (active >= 0 && cards[active]) cards[active].classList.remove("is-on");
    active = n;
    if (n >= 0 && cards[n]) { void cards[n].offsetWidth; cards[n].classList.add("is-on"); }
  }

  /* ---------- blinks: every few seconds, sometimes twice ---------- */
  let blinkOn = false, nextBlink = performance.now() + 1800;
  function blinkTick(now) {
    if (reduce) { blinkOn = false; return; }
    if (now >= nextBlink) {
      const twice = Math.random() < 0.22;
      blinkOn = true;
      setTimeout(() => { blinkOn = false; }, 120);
      if (twice) { setTimeout(() => { blinkOn = true; }, 260); setTimeout(() => { blinkOn = false; }, 380); }
      nextBlink = now + 2600 + Math.random() * 3400;
    }
  }

  /* ---------- the pointer: a little drift, and on the full view, the sticker groups are links ---------- */
  let mx = 0.5, my = 0.5, pmx = 0.5, pmy = 0.5, hot = -1;
  function figAt(cx, cy) { return { x: cam.cx + (cx - W / 2) / cam.z, y: cam.cy + (cy - H / 2) / cam.z }; }
  stage.addEventListener("pointermove", (e) => {
    mx = e.clientX / W; my = e.clientY / H;
    hot = -1;
    if (cam && want && BEAT[Math.max(0, want.hold)] && BEAT[Math.max(0, want.hold)].k <= 1.05 && want.hold >= 0) {
      const p = figAt(e.clientX, e.clientY);
      let best = -1, bd = 1e9;
      BEAT.forEach((b, j) => { if (b.k > 1.05) { const d = Math.hypot(p.x - b.x, p.y - b.y); if (d < 120 && d < bd) { bd = d; best = j; } } });
      hot = best;
    }
    if (hot >= 0) {
      tip.textContent = BEAT[hot].name;
      tip.style.transform = "translate(" + Math.round(e.clientX + 16) + "px," + Math.round(e.clientY + 18) + "px)";
      tip.classList.add("is-on"); stage.classList.add("is-pointing");
    } else { tip.classList.remove("is-on"); stage.classList.remove("is-pointing"); }
  });
  stage.addEventListener("pointerleave", () => { hot = -1; tip.classList.remove("is-on"); stage.classList.remove("is-pointing"); });
  stage.addEventListener("click", () => {
    if (hot < 0) return;
    const j = hot; hot = -1; tip.classList.remove("is-on"); stage.classList.remove("is-pointing");
    scrollTo({ top: tops[j], behavior: reduce ? "auto" : "smooth" });
  });

  /* ---------- draw ---------- */
  let last = performance.now(), lastDraw = 0, jit = [0, 0], jitAt = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!base) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    want = target();
    if (!cam) cam = { fx: want.fx, fy: want.fy, sx: want.sx, sy: want.sy, lz: Math.log(want.z) };
    const a = reduce ? 1 : 1 - Math.exp(-dt * 6.5);
    pmx += (mx - pmx) * (reduce ? 1 : 1 - Math.exp(-dt * 3)); pmy += (my - pmy) * (reduce ? 1 : 1 - Math.exp(-dt * 3));
    const before = cam.fx + cam.fy + cam.lz;
    cam.fx += (want.fx - cam.fx) * a; cam.fy += (want.fy - cam.fy) * a;
    cam.sx += (want.sx - cam.sx) * a; cam.sy += (want.sy - cam.sy) * a;
    cam.lz += (Math.log(want.z) - cam.lz) * a;
    const moving = Math.abs(cam.fx + cam.fy + cam.lz - before) > 0.002;
    // breathing and the pointer's drift, so the still figure never sits dead
    const breathe = reduce ? 1 : 1 + 0.004 * Math.sin(now / 1000 * 0.9);
    const z = Math.exp(cam.lz) * breathe;
    const driftX = reduce ? 0 : (pmx - 0.5) * 14, driftY = reduce ? 0 : (pmy - 0.5) * 9;
    cam.z = z;
    cam.cx = cam.fx - (cam.sx - W / 2 + driftX) / z;
    cam.cy = cam.fy - (cam.sy - H / 2 + driftY) / z;
    setCard(want.card);
    // on a wide screen, the card of a close-up sits level with its stickers
    if (active >= 0 && !narrow) {
      const c = cards[active], hgt = c.offsetHeight;
      const y = BEAT[active].k > 1.05 ? Math.min(Math.max(cam.sy + driftY * 0, TOP + hgt / 2 + 18), H - hgt / 2 - 22) : null;
      const v = y === null ? "" : Math.round(y) + "px";
      if (c.style.top !== v) c.style.top = v;
    }
    blinkTick(now);
    // stop-motion jitter: a new nudge 8 times a second, smaller than a pixel of the figure
    if (!reduce && now - jitAt > 125) { jitAt = now; jit = [(Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5]; }
    // between moves, 30 frames a second is plenty for the grain
    if (!moving && now - lastDraw < 33) return;
    lastDraw = now;
    draw(now);
    if (!shown) { shown = true; root.classList.add("gl-ready"); }
  }
  let shown = false;
  function draw(now) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    const k = cam.z / fit();
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform2f(U.uCam, cam.cx, cam.cy);
    gl.uniform1f(U.uZoom, cam.z * dpr);
    gl.uniform2f(U.uFocus, cam.fx, cam.fy);
    gl.uniform1f(U.uFocusR, narrow ? 120 : 150);
    gl.uniform1f(U.uBlur, (narrow ? 9 : 13) * dpr * Math.min(1, Math.max(0, (k - 1.15) / 1.1)));
    gl.uniform1f(U.uTexScale, texScale);
    gl.uniform1f(U.uTime, now / 1000);
    gl.uniform1f(U.uDpr, dpr);
    gl.uniform1f(U.uGrain, reduce ? 0.02 : 0.045);
    gl.uniform2f(U.uJitter, jit[0], jit[1]);
    gl.uniform3f(U.uBg, man.bg[0] / 255, man.bg[1] / 255, man.bg[2] / 255);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, base);
    const b = blinkOn ? blink : null;
    gl.uniform1f(U.uBlinkOn, b ? 1 : 0);
    if (b) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b.tex); gl.uniform4fv(U.uBlinkRect, b.rect); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // the cards that aren't on screen stay readable to screen readers; tabbing into one brings its beat on screen
  document.querySelector(".story").addEventListener("focusin", (e) => {
    const beat = e.target.closest(".beat"); if (!beat) return;
    const j = beats.indexOf(beat);
    if (j >= 0 && j !== active) scrollTo({ top: tops[j], behavior: "auto" });
  });

  window.__about = () => ({ cam, want, tops, W, H, fit: fit() });

  /* ---------- start ---------- */
  measure();
  let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(measure, 120); });
  addEventListener("load", measure);
  (async () => {
    try {
      man = await (await fetch(DIR + "manifest.json")).json();
      const img = await load(DIR + "base-" + SET + ".webp");
      texScale = img.naturalWidth / FIG;
      base = texture(img, false);
      requestAnimationFrame(frame);
      // then the blink
      const o = man.blink, im = await load(DIR + o.file + "-" + SET + ".webp");
      blink = { tex: texture(im, true), rect: new Float32Array(o.rect) };
    } catch (e) {
      console.warn("about stage:", e);
      root.classList.remove("has-stage"); root.classList.add("no-stage");
    }
  })();
})();
