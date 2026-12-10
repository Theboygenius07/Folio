/* ============================================================
   THE ISLAND. One floating nav for the whole site, shaped like a phone's.

   Open, it's one black island, like the Dynamic Island: every place you can go sits inside
   the same shape. Scroll down and it folds into the home bar, the 134 × 5 line at the bottom
   of an iPhone, 8 points up from the edge. Scroll up, stop, hover, focus or tap the line, and
   it grows back out.

   On a case study with sections (<section data-track="design" data-name="Design">) it carries
   those sections, with the flower in front to step out to the rest of the site and back.

   How it moves:
   - The island is one shape on springs (centre, width, height). Opening, its height leads;
     folding, its width does, so it gathers into a small capsule before it flattens into the line.
   - The words are clipped by the island's own outline, so they're uncovered as it grows and
     covered as it shrinks, the way an island's content is.
   - A lighter capsule sits under the place you are, slides to whatever you point at, and back,
     on its own spring.

   Keys: 1-9 open a section, [ and ] step through them, ` shows the springs (x-ray), and holding ⌥ shows
   redlines on anything you point at.
   ============================================================ */
(() => {
  if (window.__isle) return;
  const doc = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;

  const SITE = [
    { id: "work", label: "Work", href: "/work" },
    { id: "skills", label: "Skills", href: "/skills" },
    { id: "cool", label: "/cool", href: "/cool" },
    { id: "experience", label: "Experience", href: "/#worked" },
    { id: "contact", label: "Contact", href: "/#hello-again" },
  ];
  const path = location.pathname.replace(/\.html$/, "").replace(/\/index$/, "/") || "/";
  const onHome = path === "/";
  const tracks = [...document.querySelectorAll("[data-track]")];
  const hasTracks = tracks.length > 1;

  /* ---------- DOM ---------- */
  const root = document.createElement("nav");
  root.className = "isle";
  root.setAttribute("aria-label", hasTracks ? "Sections of this case study" : "Site");
  root.innerHTML = `
    <i class="isle-body" aria-hidden="true"><i class="isle-prog"><b></b></i></i>
    <div class="isle-ui"><i class="isle-puck" aria-hidden="true"></i><div class="isle-items"></div></div>
    <button class="isle-hit" type="button" aria-label="Show the menu" tabindex="-1"></button>
    <div class="isle-xray" aria-hidden="true"></div>`;
  document.body.appendChild(root);
  document.body.classList.add("has-isle");
  if (hasTracks) document.body.classList.add("has-tracks");
  const body = root.querySelector(".isle-body");
  const ui = root.querySelector(".isle-ui");
  const list = root.querySelector(".isle-items");
  const puckEl = root.querySelector(".isle-puck");
  const hit = root.querySelector(".isle-hit");
  const progFill = root.querySelector(".isle-prog b");
  const xray = root.querySelector(".isle-xray");

  const FLOWER = `<svg class="isle-flower" viewBox="0 0 40 40" aria-hidden="true"><g>${[0, 1, 2, 3, 4].map((i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    return `<circle cx="${(20 + Math.cos(a) * 7.6).toFixed(2)}" cy="${(20 + Math.sin(a) * 7.6).toFixed(2)}" r="7.4"/>`;
  }).join("")}</g><circle class="isle-flower-heart" cx="20" cy="20" r="4.2"/></svg>`;

  /* ---------- items, by level ---------- */
  const titleOf = (t) => t.dataset.name || t.id;
  const sectionItems = () => [
    { kind: "mark", label: "Seyi, and the rest of the site" },
    ...tracks.map((t, i) => ({ kind: "track", i, label: titleOf(t), id: t.dataset.track })),
  ];
  const siteItems = () => [
    { kind: "mark", label: hasTracks ? "Back to this case study" : onHome ? "Back to the top" : "Home", href: hasTracks ? null : "/" },
    ...SITE.map((s) => ({ kind: "site", label: s.label, href: s.href, id: s.id })),
  ];
  let level = hasTracks ? "sections" : "site";
  let items = level === "sections" ? sectionItems() : siteItems();
  let current = 0;
  const here = (it) => {
    if (it.kind === "track") return it.i === current;
    if (it.kind === "site") return !it.href.startsWith("/#") && (path === it.href || path.startsWith(it.href + "/"));
    return false;
  };

  /* ---------- springs ---------- */
  const spring = (v, k = 430, z = 0.7) => ({ v, t: v, vel: 0, k, z });
  const S = { x: spring(0), y: spring(0), w: spring(0), h: spring(0) }; // the island
  const P = { x: spring(0, 620, 0.78), y: spring(0, 620, 0.78), w: spring(0, 620, 0.78), h: spring(0, 620, 0.78) }; // the hover capsule
  let puckOn = 0, puckWant = 0;

  /* ---------- sizes ---------- */
  const BAR = { w: 134, h: 5 }; // the iPhone home indicator, in points
  const H_ROOT = 240;
  const small = () => vw() < 600;
  const H_ITEM = () => (small() ? 34 : 32);
  const PAD = 4, GAP = 2, ROW_GAP = 2;
  const PAD_X = () => (small() ? 11 : 14);
  let safe = 0;
  const probe = document.createElement("i");
  probe.style.cssText = "position:fixed;bottom:0;height:0;padding-bottom:env(safe-area-inset-bottom);visibility:hidden;pointer-events:none";
  document.body.appendChild(probe);
  const vw = () => root.clientWidth || doc.clientWidth;

  let rects = [];            // each item, open
  let isle = { x: 0, y: 0, w: 0, h: 0, r: 0 }; // the island, open
  let bar = { x: 0, y: 0, w: BAR.w, h: BAR.h, r: BAR.h / 2 };
  function measure() {
    safe = probe.offsetHeight || 0;
    const h = H_ITEM() + (level === "say" ? 8 : 0), W = vw();
    const maxRow = Math.min(W - 16, 1100) - PAD * 2;
    // offsetWidth, not the box on screen: the words are scaled down while they're covered.
    const textW = [...list.children].map((b, i) => (items[i].kind === "mark" ? 0 : b.querySelector(".isle-t").offsetWidth + 1));
    const widthsAt = (pad) => textW.map((tw, i) => (items[i].kind === "mark" ? h : items[i].kind === "say" ? tw + 40 : tw + pad * 2));
    const total = (ws) => ws.reduce((s, w) => s + w, 0) + GAP * (ws.length - 1);
    // The padding gives way before a row breaks, so a short set of places stays on one line on a phone.
    let pad = PAD_X(), widths = widthsAt(pad);
    while (total(widths) > maxRow && pad > 7) widths = widthsAt(--pad);
    if (total(widths) > maxRow) widths = widthsAt(PAD_X()); // too many for one line anyway: wrap, at full size
    const rows = [[]];
    let rw = 0;
    widths.forEach((iw, i) => {
      const add = (rows.at(-1).length ? GAP : 0) + iw;
      if (rows.at(-1).length && rw + add > maxRow) { rows.push([]); rw = 0; }
      rw += (rows.at(-1).length ? GAP : 0) + iw;
      rows.at(-1).push(i);
    });
    const rowW = rows.map((row) => row.reduce((s, i, k) => s + widths[i] + (k ? GAP : 0), 0));
    const innerW = Math.max(...rowW);
    const iw = innerW + PAD * 2;
    const ih = rows.length * h + (rows.length - 1) * ROW_GAP + PAD * 2;
    const bottom = H_ROOT - (safe + 14);
    isle = { x: W / 2, y: bottom - ih / 2, w: iw, h: ih, r: rows.length > 1 ? 16 : 14 }; // squarer than a capsule; the folded bar stays round
    rects = [];
    rows.forEach((row, r) => {
      let x = W / 2 - rowW[r] / 2;
      const y = bottom - PAD - h / 2 - (rows.length - 1 - r) * (h + ROW_GAP);
      row.forEach((i) => { rects[i] = { x: x + widths[i] / 2, y, w: widths[i], h }; x += widths[i] + GAP; });
    });
    rects.forEach((r, i) => {
      const L = list.children[i];
      L.style.cssText = `width:${r.w}px;height:${r.h}px;transform:translate(${r.x - r.w / 2}px,${r.y - r.h / 2}px)`;
    });
    bar = { x: W / 2, y: H_ROOT - (safe + 8) - BAR.h / 2, w: BAR.w, h: BAR.h, r: BAR.h / 2 };
    hit.style.cssText = `left:${bar.x - 110}px;top:${bar.y - 26}px;width:220px;height:52px`;
  }

  /* ---------- building a level ---------- */
  let born = 0;
  function buildUI() {
    list.innerHTML = "";
    items.forEach((it, i) => {
      const tag = it.href ? "a" : it.kind === "say" ? "div" : "button";
      const b = document.createElement(tag);
      b.className = `isle-item isle-${it.kind}`;
      if (tag === "a") b.href = it.href; else if (tag === "button") b.type = "button";
      b.dataset.i = i;
      if (it.kind === "mark") { b.innerHTML = FLOWER + `<span class="isle-t isle-sr">${it.label}</span>`; b.setAttribute("aria-label", it.label); }
      else if (it.kind === "say") b.innerHTML = `<span class="isle-t">${it.html}</span>`;
      else b.innerHTML = `<span class="isle-t">${it.label}</span>`;
      if (here(it)) b.setAttribute("aria-current", it.kind === "track" ? "true" : "page");
      if (it.kind === "mark" && hasTracks) b.setAttribute("aria-expanded", String(level === "site"));
      list.appendChild(b);
    });
    born = performance.now();
  }

  /* ---------- targets ---------- */
  let shape = "open"; // "open" | "bar"
  let hover = -1, press = -1;
  function aim() {
    const g = shape === "bar" ? bar : isle;
    S.x.t = g.x; S.y.t = g.y; S.w.t = g.w; S.h.t = g.h;
    // Opening, the height leads; folding, the width does.
    const opening = shape === "open";
    S.h.k = opening ? 560 : 300; S.w.k = opening ? 400 : 520;
    S.h.z = opening ? 0.62 : 0.8; S.w.z = 0.7;
    aimPuck();
    kick();
  }
  // The capsule sits under the place you are, and follows whatever you point at.
  function aimPuck() {
    const cur = items.findIndex((it) => here(it));
    const i = press >= 0 ? press : hover >= 0 ? hover : cur;
    const r = rects[i];
    puckWant = shape === "open" && r ? 1 : 0;
    if (!r) return;
    const squeeze = i === press ? 4 : 0;
    const first = puckOn < 0.05;
    P.x.t = r.x; P.y.t = r.y; P.w.t = r.w - squeeze; P.h.t = r.h - squeeze;
    if (first) for (const k of ["x", "y", "w", "h"]) { P[k].v = P[k].t; P[k].vel = 0; }
  }

  /* ---------- the loop ---------- */
  let raf = 0, last = 0, xrayOn = false;
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const step = (s, dt) => { const a = -s.k * (s.v - s.t) - 2 * Math.sqrt(s.k) * s.z * s.vel; s.vel += a * dt; s.v += s.vel * dt; };
  const busy = (s) => Math.abs(s.v - s.t) > 0.1 || Math.abs(s.vel) > 0.5;
  function tick(now) {
    const dt = Math.min(0.034, (now - last) / 1000);
    last = now;
    let left = dt;
    while (left > 0) {
      const h = Math.min(left, 1 / 240); // small fixed steps keep the springs steady at any frame rate
      for (const s of [S.x, S.y, S.w, S.h, P.x, P.y, P.w, P.h]) step(s, h);
      left -= h;
    }
    if (reduce) for (const s of [S.x, S.y, S.w, S.h, P.x, P.y, P.w, P.h]) { s.v = s.t; s.vel = 0; }
    puckOn += (puckWant - puckOn) * (reduce ? 1 : 0.22);
    if (Math.abs(puckWant - puckOn) < 0.01) puckOn = puckWant;
    const intro = (now - born) < 600;
    paint(now);
    if (xrayOn) drawXray();
    const moving = [S.x, S.y, S.w, S.h, P.x, P.y, P.w, P.h].some(busy) || puckOn !== puckWant || intro;
    raf = moving ? requestAnimationFrame(tick) : 0;
    if (!moving) root.dataset.shape = shape;
  }

  /* colour: the island is always black, like the real one; the home bar is black on a light page and paper on a dark one */
  const INK = [10, 10, 9], PAPER = [246, 242, 233];
  let tone = "dark"; // the bar's colour: "dark" ink, or "light" paper
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  function paint(now) {
    const w = Math.max(0, S.w.v), h = Math.max(0, S.h.v), x = S.x.v, y = S.y.v;
    const r = Math.min(isle.r, h / 2);
    const o = Math.min(1, Math.max(0, (h - BAR.h) / Math.max(1, isle.h - BAR.h))); // 0 at the bar, 1 open
    const c = tone === "light" ? mix(PAPER, INK, Math.min(1, o * 2.2)) : INK;
    body.style.cssText = `width:${w}px;height:${h}px;border-radius:${r}px;transform:translate(${x - w / 2}px,${y - h / 2}px);background:rgb(${c})`;
    root.style.setProperty("--isle-ring", tone === "light" ? (o * 0.16).toFixed(3) : "0");
    // The words live inside the island's outline.
    const W = vw();
    const t = y - h / 2, l = x - w / 2;
    ui.style.clipPath = `inset(${t.toFixed(1)}px ${(W - l - w).toFixed(1)}px ${(H_ROOT - t - h).toFixed(1)}px ${l.toFixed(1)}px round ${r.toFixed(1)}px)`;
    const kids = list.children, n = kids.length, mid = (n - 1) / 2;
    for (let i = 0; i < n; i++) {
      const R = rects[i];
      if (!R) continue;
      // How far inside the island this word is, from 0 (outside) to 1 (well in).
      const inX = Math.min(R.x - R.w / 2 - l, l + w - (R.x + R.w / 2));
      const inY = Math.min(R.y - R.h / 2 - t, t + h - (R.y + R.h / 2));
      const cover = Math.min(1, Math.max(0, (Math.min(inX, inY) + 3) / 8));
      // A new set of words arrives from the middle out.
      const a = reduce ? 1 : Math.min(1, Math.max(0, (now - born - Math.abs(i - mid) * 28) / 200));
      const v = cover * a;
      const L = kids[i];
      L.style.opacity = v.toFixed(3);
      L.style.setProperty("--in", (1 - v).toFixed(3));
      L.style.pointerEvents = shape === "open" && v > 0.6 ? "auto" : "none";
    }
    const pw = Math.max(0, P.w.v), ph = Math.max(0, P.h.v);
    puckEl.style.cssText = `width:${pw}px;height:${ph}px;transform:translate(${P.x.v - pw / 2}px,${P.y.v - ph / 2}px);opacity:${(puckOn * o).toFixed(3)}`;
    const barish = shape === "bar" ? 1 - o : 0;
    progFill.parentElement.style.opacity = barish.toFixed(3);
  }

  /* ---------- x-ray, for the curious ---------- */
  function drawXray() {
    const g = shape === "bar" ? bar : isle;
    const box = (x, y, w, h, cls) => `<i class="${cls}" style="left:${x - w / 2}px;top:${y - h / 2}px;width:${Math.max(0, w)}px;height:${Math.max(0, h)}px"></i>`;
    xray.innerHTML = box(g.x, g.y, g.w, g.h, "x-goal") + box(S.x.v, S.y.v, S.w.v, S.h.v, "x-now") +
      rects.map((r) => box(r.x, r.y, r.w, r.h, "x-item")).join("") +
      `<span class="x-read">width k ${S.w.k} · height k ${S.h.k} · ζ ${S.h.z} · ${Math.round(S.w.v)} × ${Math.round(S.h.v)} · ${shape === "bar" ? "home bar" : "island"}</span>`;
  }
  function toggleXray() {
    xrayOn = !xrayOn;
    root.classList.toggle("is-xray", xrayOn);
    if (xrayOn) { drawXray(); console.log("%cisland x-ray", "font:600 12px ui-monospace", "dashed: where the island is headed; solid: where it is; thin: each place inside it. Scroll to fold and open it."); }
    else xray.innerHTML = "";
    say(xrayOn ? "<span>X-ray on. Scroll and watch the springs</span>" : "<span>X-ray off</span>", xrayOn ? 2800 : 1400);
  }

  /* ---------- shape changes ---------- */
  const setShape = (s) => {
    if (s === shape) return;
    shape = s;
    root.dataset.shape = s === "bar" ? "folding" : "opening";
    hit.tabIndex = s === "bar" ? 0 : -1;
    if (s === "bar") { hover = -1; press = -1; }
    aim();
  };
  const open = () => setShape("open");
  const fold = () => { if (!pinned() && level !== "say") setShape("bar"); }; // a message stays out until it's said
  const pinned = () => (root.matches(":hover") && fine) || (root.contains(document.activeElement) && document.activeElement !== hit);

  /* ---------- switching level (sections <-> site, and a message for a moment) ---------- */
  let said = "";
  const itemsFor = (l) => (l === "sections" ? sectionItems() : l === "say" ? [{ kind: "say", html: said }] : siteItems());
  function switchLevel(to, force) {
    if (to === level && !force) return;
    level = to;
    items = itemsFor(to);
    hover = -1; press = -1;
    // Folded, it changes what it holds quietly, and stays folded.
    if (shape === "bar" && to !== "say") { buildUI(); measure(); aim(); return; }
    // The old words leave quickly; the island springs to its new size; the new words arrive from the middle.
    const ghost = list.cloneNode(true);
    ghost.className = "isle-items isle-ghost";
    ui.appendChild(ghost);
    ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: reduce ? 0 : 140, fill: "forwards" }).finished.then(() => ghost.remove());
    buildUI();
    measure();
    shape = "open";
    root.dataset.shape = "opening";
    hit.tabIndex = -1;
    // A small squeeze first, the way an island changes what it's showing.
    if (!reduce) { S.h.vel -= 260; S.w.vel -= 200; }
    aim();
    const mark = list.querySelector(".isle-mark");
    if (mark) { mark.classList.toggle("is-turned", to !== "sections" && hasTracks); }
    if (document.activeElement === document.body || !root.contains(document.activeElement)) return;
    list.querySelector(".isle-mark")?.focus({ preventScroll: true });
  }

  /* ---------- a message for a moment ----------
     The way the iPhone's island grows to show a timer or a call: it says one short thing, then turns back into the
     menu. Copying an email, the x-ray, a swatch: anything that would have been a toast is said here instead. */
  let back = level, sayT = 0, started = false, queued = null;
  const live = document.createElement("span");
  live.className = "isle-sr";
  live.setAttribute("aria-live", "polite");
  root.appendChild(live);
  function say(html, ms = 2400) {
    if (!started) { queued = [html, ms]; return; }
    clearTimeout(sayT);
    if (level !== "say") back = level;
    said = html;
    switchLevel("say", true);
    const t = document.createElement("i");
    t.innerHTML = html;
    live.textContent = t.textContent;
    sayT = setTimeout(unsay, ms);
  }
  function unsay() { clearTimeout(sayT); if (level === "say") switchLevel(back); }
  const TICK = `<svg class="isle-tick" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 8.6 6.4 11.6 12.8 4.6"/></svg>`;
  // Anything with data-copy copies its text (or the value it names) and the island says so.
  document.addEventListener("click", (e) => {
    const c = e.target.closest("[data-copy]");
    if (!c) return;
    const text = c.dataset.copy || c.textContent.trim();
    (navigator.clipboard?.writeText(text) || Promise.reject()).then(() => say(`${TICK}<span>${c.dataset.copied || "Copied"}</span>`), () => say(`<span>${text}</span>`, 3200));
  });

  /* ---------- sections (case studies) ---------- */
  let host = null;
  if (hasTracks) {
    host = tracks[0].parentElement;
    host.classList.add("tracks");
    tracks.forEach((t) => {
      t.classList.add("track");
      t.setAttribute("role", "tabpanel");
      t.setAttribute("aria-label", titleOf(t));
      const i = tracks.indexOf(t);
      if (!t.querySelector(":scope > .track-next")) {
        const nx = tracks[(i + 1) % tracks.length];
        const a = document.createElement("button");
        a.type = "button";
        a.className = "track-next";
        a.innerHTML = `<span class="track-next-k">${i === tracks.length - 1 ? "Back to the start" : "Next"}</span><span class="track-next-t">${titleOf(nx)}</span><svg class="track-next-a" viewBox="0 0 34 18" aria-hidden="true"><path d="M2 9.5 C 11 8.4, 21 9.8, 31 9 M24 2.6 C 26.6 5.2, 29 7.4, 31.4 9 C 28.8 10.8, 26.4 13, 24.2 15.6"/></svg>`;
        a.addEventListener("click", () => show((i + 1) % tracks.length, true));
        t.appendChild(a);
      }
    });
  }
  const trackFromHash = () => {
    const h = decodeURIComponent(location.hash.slice(1));
    if (!h) return { i: 0, el: null };
    const byName = tracks.findIndex((t) => t.dataset.track === h);
    if (byName >= 0) return { i: byName, el: null };
    const el = document.getElementById(h);
    const owner = el ? tracks.findIndex((t) => t.contains(el)) : -1;
    return { i: owner >= 0 ? owner : 0, el: owner >= 0 ? el : null };
  };
  function reveal(i) {
    tracks.forEach((t, j) => { t.hidden = j !== i; });
    current = i;
    [...list.children].forEach((b, k) => {
      const it = items[k];
      if (it && it.kind === "track") { if (it.i === i) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); }
    });
    aimPuck(); kick();
    dispatchEvent(new Event("resize"));
    document.dispatchEvent(new CustomEvent("track:show", { detail: { name: tracks[i].dataset.track, el: tracks[i] } }));
  }
  let switching = false;
  function show(i, user) {
    if (!hasTracks) return;
    if (level !== "sections") switchLevel("sections");
    if (i === current || switching) return;
    const from = tracks[current], to = tracks[i];
    const dir = i > current ? 1 : -1;
    history.replaceState(null, "", "#" + to.dataset.track);
    const top = host.getBoundingClientRect().top + scrollY - 28;
    const swap = () => { reveal(i); if (scrollY > top) scrollTo({ top, behavior: "instant" }); };
    if (reduce || !user) { swap(); return; }
    switching = true;
    // sideways only where there's room: on a phone a section sliding past the edge makes the browser zoom the whole page out
    const sx = innerWidth < 760 ? 0 : 1;
    from.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateX(${-24 * dir * sx}px)` }], { duration: 200, easing: "cubic-bezier(.4,0,1,1)", fill: "forwards" })
      .finished.then(() => {
        from.getAnimations().forEach((a) => a.cancel());
        swap();
        // The new section arrives in a short cascade: its first few blocks, one after another.
        const kids = [...to.children].filter((k) => !k.classList.contains("track-next")).slice(0, 5);
        kids.forEach((k, n) => k.animate([{ opacity: 0, transform: `translate(${28 * dir * sx}px, 10px)` }, { opacity: 1, transform: "none" }], { duration: 620, delay: n * 55, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" }));
        switching = false;
      });
    open();
  }

  /* ---------- events ---------- */
  list.addEventListener("click", (e) => {
    const b = e.target.closest(".isle-item");
    if (!b) return;
    const it = items[+b.dataset.i];
    if (shape === "bar") { e.preventDefault(); open(); return; }
    if (it.kind === "say") { unsay(); return; }
    if (it.kind === "mark" && hasTracks) { e.preventDefault(); switchLevel(level === "sections" ? "site" : "sections"); return; }
    if (it.kind === "mark" && onHome) { e.preventDefault(); scrollTo({ top: 0, behavior: reduce ? "instant" : "smooth" }); return; }
    if (it.kind === "track") { show(it.i, true); return; }
    if (it.kind === "site" && onHome && it.href.startsWith("/#")) {
      const el = document.querySelector(it.href.slice(1));
      if (el) { e.preventDefault(); el.scrollIntoView({ behavior: reduce ? "instant" : "smooth" }); history.replaceState(null, "", it.href.slice(1)); }
    }
  });
  list.addEventListener("pointerover", (e) => { const b = e.target.closest(".isle-item"); const i = b ? +b.dataset.i : -1; if (i !== hover && e.pointerType === "mouse") { hover = i; aimPuck(); kick(); } });
  ui.addEventListener("pointerleave", () => { hover = -1; press = -1; aimPuck(); kick(); });
  list.addEventListener("pointerdown", (e) => { const b = e.target.closest(".isle-item"); if (b) { press = +b.dataset.i; aimPuck(); kick(); } });
  addEventListener("pointerup", () => { if (press >= 0) { press = -1; aimPuck(); kick(); } });
  addEventListener("pointercancel", () => { if (press >= 0) { press = -1; aimPuck(); kick(); } });
  root.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") open(); });
  hit.addEventListener("click", () => open());
  root.addEventListener("focusin", (e) => { if (e.target !== hit) open(); });

  // A long press on the folded line shows the springs, for phones.
  let lp = 0;
  hit.addEventListener("pointerdown", () => { lp = setTimeout(toggleXray, 650); });
  hit.addEventListener("pointerup", () => clearTimeout(lp));
  hit.addEventListener("pointerleave", () => clearTimeout(lp));

  let lastY = scrollY, idle = 0;
  function progress() {
    let p;
    if (hasTracks) {
      const r = tracks[current].getBoundingClientRect();
      p = (innerHeight * 0.5 - r.top) / Math.max(1, r.height - innerHeight * 0.5);
    } else p = scrollY / Math.max(1, doc.scrollHeight - innerHeight);
    progFill.style.transform = `scaleX(${Math.min(1, Math.max(0, p)).toFixed(4)})`;
  }
  addEventListener("scroll", () => {
    const y = scrollY, dy = y - lastY;
    lastY = y;
    const end = y + innerHeight >= doc.scrollHeight - 40;
    if (y < 90 || end) open();
    else if (dy > 5) fold();
    else if (dy < -5) open();
    clearTimeout(idle);
    idle = setTimeout(open, 1100);
    progress();
  }, { passive: true });

  addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
    if (e.key === "`") { toggleXray(); return; }
    if (!hasTracks) return;
    if (/^[1-9]$/.test(e.key) && +e.key <= tracks.length) show(+e.key - 1, true);
    else if (e.key === "]") show(Math.min(tracks.length - 1, current + 1), true);
    else if (e.key === "[") show(Math.max(0, current - 1), true);
  });

  let rz = 0;
  addEventListener("resize", () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { measure(); aim(); }); });
  addEventListener("hashchange", () => { if (!hasTracks) return; const { i, el } = trackFromHash(); if (i !== current) show(i, true); if (el) setTimeout(() => el.scrollIntoView(), 260); });

  /* ---------- tone: what's behind the island ---------- */
  const lum = (c) => { const m = c.match(/[\d.]+/g); if (!m) return 1; const [r, g, b] = m.map(Number); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
  function retone() {
    const bg = getComputedStyle(document.body).backgroundColor;
    const t = lum(bg) < 0.42 ? "light" : "dark";
    if (t !== tone) { tone = t; root.dataset.tone = t; kick(); paint(performance.now()); }
  }
  addEventListener("scroll", () => { clearTimeout(retone.t); retone.t = setTimeout(retone, 120); }, { passive: true });

  /* ---------- the flower's colour: on the home page it takes each project's colour as you scroll ----------
     The home page paints --accent and --bg on <html> as it scrolls. A colour too dark to see on the black island
     (Wire's ink) gives way to that project's background (Wire's lime). */
  let tintKey = "";
  function tint() {
    const a = doc.style.getPropertyValue("--accent").trim();
    if (!a.startsWith("rgb") || a === tintKey) return;
    tintKey = a;
    let c = a;
    if (lum(a) < 0.2) { const b = doc.style.getPropertyValue("--bg").trim(); c = b.startsWith("rgb") && lum(b) > 0.3 ? b : "rgb(246,242,233)"; }
    root.style.setProperty("--isle-accent", c);
  }
  new MutationObserver(tint).observe(doc, { attributes: true, attributeFilter: ["style"] });
  tint();

  /* ---------- redlines, for designers: hold ⌥ (Alt) and point at anything ----------
     Like Figma: its size, its distance to the edges of its parent, and its type if it holds words. */
  if (fine) {
    const rl = document.createElement("div");
    rl.className = "rl";
    rl.setAttribute("aria-hidden", "true");
    document.body.appendChild(rl);
    let on = false, x = -1, y = -1, told = false;
    const r1 = (n) => Math.round(n);
    const tag = (l, t, txt, mid) => `<span class="rl-tag" style="left:${l}px;top:${t}px${mid ? ";transform:translateX(-50%)" : ""}">${txt}</span>`;
    const draw = () => {
      if (!on) return;
      let t = document.elementFromPoint(x, y);
      if (!t || t === doc || t === document.body || t.closest(".rl")) { rl.innerHTML = ""; return; }
      if (t.closest(".isle")) t = t.closest(".isle-item") || root.querySelector(".isle-body");
      const a = t.getBoundingClientRect();
      const pe = t.closest(".isle") ? root.querySelector(".isle-body") : t.parentElement;
      const par = pe && pe !== t && pe !== document.body ? pe.getBoundingClientRect() : null;
      let h = `<i class="rl-box" style="left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px"></i>` + tag(a.left + a.width / 2, a.bottom + 6, `${r1(a.width)} × ${r1(a.height)}`, true);
      if (par) {
        const mx = a.left + a.width / 2, my = a.top + a.height / 2;
        [["v", mx, par.top, a.top - par.top], ["v", mx, a.bottom, par.bottom - a.bottom], ["h", par.left, my, a.left - par.left], ["h", a.right, my, par.right - a.right]].forEach(([k, gx, gy, len]) => {
          if (len < 1) return;
          h += k === "v"
            ? `<i class="rl-gap v" style="left:${gx}px;top:${gy}px;height:${len}px"></i>` + tag(gx + 5, gy + len / 2 - 9, r1(len))
            : `<i class="rl-gap h" style="left:${gx}px;top:${gy}px;width:${len}px"></i>` + tag(gx + len / 2, gy - 22, r1(len), true);
        });
      }
      const words = t.querySelector?.(".isle-t") || t;
      if ([...words.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) {
        const cs = getComputedStyle(words);
        h += tag(a.left, a.top - 22, `${cs.fontFamily.split(",")[0].replace(/["']/g, "")} ${cs.fontWeight} · ${parseFloat(cs.fontSize)}/${cs.lineHeight === "normal" ? "auto" : r1(parseFloat(cs.lineHeight))}`);
      }
      rl.innerHTML = h;
    };
    const set = (v) => {
      if (v === on) return;
      on = v;
      rl.classList.toggle("is-on", on);
      if (!on) { rl.innerHTML = ""; return; }
      draw();
      if (!told) { told = true; say("<span>Redlines. Point at anything, like in Figma</span>", 2600); }
    };
    addEventListener("keydown", (e) => { if (e.key === "Alt") { e.preventDefault(); set(true); } });
    addEventListener("keyup", (e) => { if (e.key === "Alt") set(false); });
    addEventListener("blur", () => set(false));
    addEventListener("pointermove", (e) => { x = e.clientX; y = e.clientY; if (on) draw(); else if (e.altKey) set(true); }, { passive: true });
    addEventListener("scroll", () => on && draw(), { passive: true });
  }

  /* ---------- start ---------- */
  function start() {
    buildUI();
    if (hasTracks) {
      const { i, el } = trackFromHash();
      reveal(i);
      if (el) requestAnimationFrame(() => el.scrollIntoView());
    }
    measure();
    // The first time, the island grows out of the home bar.
    S.x.v = bar.x; S.y.v = bar.y; S.w.v = bar.w; S.h.v = bar.h;
    shape = "bar";
    aim();
    retone();
    progress();
    // A page can say hello with it, once a visit: <template class="isle-hello" data-ms="3400">...</template>
    const hello = document.querySelector("template.isle-hello");
    const key = "isle-hello:" + path;
    let seen = true;
    try { seen = sessionStorage.getItem(key) === "1"; sessionStorage.setItem(key, "1"); } catch {}
    if (hello && !seen && !queued) queued = [hello.innerHTML.trim(), +hello.dataset.ms || 3200];
    setTimeout(() => {
      started = true;
      if (queued) { const [h, ms] = queued; queued = null; say(h, ms); return; }
      shape = "open"; root.dataset.shape = "opening"; born = performance.now() + 60; aim();
    }, reduce ? 0 : 320);
  }
  (document.fonts?.ready || Promise.resolve()).then(start);
  document.fonts?.addEventListener?.("loadingdone", () => { measure(); aim(); });

  window.__isle = { open, fold, say, unsay, show: (i) => show(i, true), xray: toggleXray, level: (l) => switchLevel(l), get state() { return { level, shape, current, w: S.w.v, h: S.h.v }; } };
  console.log(`%c✿ Seyi Ogundipe%c  You opened the console, so you build things too. Press \` for the island's x-ray${hasTracks ? `, 1-${Math.min(9, tracks.length)} to jump between sections` : ""}, and hold ⌥ for redlines. The island is /assets/island.js: springs, no library.`, "font:700 13px ui-rounded,system-ui;color:#E4492A", "font:12px ui-monospace,monospace;color:inherit");
})();
