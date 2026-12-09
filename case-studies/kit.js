/* Case studies, v3: the behaviours behind kit.css.

     .ph[data-shot]          builds a phone round a screenshot (data-dark for the dark one)
     [data-lights]           a Light / Dark switch for every phone inside it
     figure.proto            a phone you tap through, from the JSON inside it
     .cmp                    before / after, with a handle
     figure.anno             numbered notes pinned to a screen, with leader lines on wide screens
     .ph[data-reach]         where a thumb reaches, with a [data-reach-toggle] beside it
     .spec                   a live type specimen
     .sw                     swatches that copy their colour
     .mark-big, .buns        Dumpling's mark folds its notes; its character changes mood

   And one for designers: hold ⌥ (Alt) and point at anything for Figma's redlines.
*/
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const W = 390, H = 844; // the screenshots are a 390 × 844 phone

  /* ---------- a toast ---------- */
  let toastEl, toastT;
  const toast = (msg) => {
    if (window.__isle?.say) { window.__isle.say(`<span>${msg}</span>`, 1800); return; } // the island says it, where there is one
    if (!toastEl) { toastEl = document.createElement("p"); toastEl.className = "kit-toast"; toastEl.setAttribute("role", "status"); document.body.appendChild(toastEl); }
    toastEl.textContent = msg;
    toastEl.classList.add("is-on");
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove("is-on"), 1600);
  };

  /* ---------- phones ---------- */
  const STATUS = `<span>9:41</span><i class="ph-isl"></i><svg viewBox="0 0 68 12" aria-hidden="true"><rect x="0" y="7" width="3" height="4" rx=".8"/><rect x="4.5" y="5" width="3" height="6" rx=".8"/><rect x="9" y="3" width="3" height="8" rx=".8"/><rect x="13.5" y="1" width="3" height="10" rx=".8"/><path d="M28 11.2l-2.1-2.4a3.2 3.2 0 0 1 4.2 0zM23.9 6.6a6.2 6.2 0 0 1 8.2 0l-1.2 1.4a4.4 4.4 0 0 0-5.8 0zM21.8 4.2a9.4 9.4 0 0 1 12.4 0l-1.2 1.4a7.6 7.6 0 0 0-10 0z"/><rect x="41" y="1" width="22" height="10.5" rx="3" fill="none" stroke="currentColor" stroke-opacity=".4"/><rect x="43" y="3" width="16" height="6.5" rx="1.6"/><path d="M64.5 4.5v3.5a1.8 1.8 0 0 0 0-3.5z" opacity=".45"/></svg>`;
  function phone(el) {
    if (el.querySelector(".ph-dev")) return;
    const cap = el.querySelector("figcaption");
    const alt = el.dataset.alt || "";
    el.insertAdjacentHTML("afterbegin", `<div class="ph-dev"><div class="ph-scr"><div class="ph-sb">${STATUS}</div><div class="ph-view">${el.dataset.shot ? `<img src="${el.dataset.shot}" width="${W}" height="${H}" alt="${alt}" loading="lazy" decoding="async">` : ""}</div><div class="ph-home"></div></div></div>`);
    if (cap) el.appendChild(cap);
    if (el.dataset.dark) el.dataset.light = el.dataset.shot;
  }
  $$(".ph").forEach(phone);
  const setTheme = (ph, t) => {
    ph.dataset.theme = t;
    const img = $(".ph-view > img", ph);
    if (img && ph.dataset.dark) img.src = t === "dark" ? ph.dataset.dark : ph.dataset.light;
  };

  /* ---------- Light / Dark ---------- */
  $$("[data-lights]").forEach((box) => {
    const bar = $(".lights", box);
    if (!bar) return;
    bar.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-t]");
      if (!b) return;
      $$("button", bar).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      $$(".ph[data-dark]", box).forEach((ph) => setTheme(ph, b.dataset.t));
    });
  });

  /* ---------- the prototype ---------- */
  const RING = `<svg class="proto-ring" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" vector-effect="non-scaling-stroke" d="M10 36C14 8 88 2 96 38C101 74 40 100 9 76C-3 62 4 30 30 18"/></svg>`;
  $$("figure.proto").forEach((fig) => {
    const cfg = JSON.parse($('script[type="application/json"]', fig).textContent);
    const ph = $(".ph", fig);
    const view = $(".ph-view", ph);
    const stepsEl = $(".proto-steps", fig);
    const whyK = $(".proto-why .k", fig), whyP = $(".proto-why .w", fig), whyDo = $(".proto-why .proto-do", fig);
    let theme = "light", role = Object.keys(cfg.roles)[0], cur = null, busy = false, hintT = 0;
    const src = (id) => `${cfg.base}${theme}-${cfg.screens[id].img}.webp`;
    // One image per screen, stacked; only the current one shows.
    const imgs = {};
    Object.keys(cfg.screens).forEach((id) => {
      const im = document.createElement("img");
      im.className = "ph-s"; im.alt = cfg.screens[id].alt || ""; im.width = W; im.height = H; im.decoding = "async"; im.loading = "lazy";
      im.src = src(id); im.style.visibility = "hidden";
      view.appendChild(im); imgs[id] = im;
    });
    const ring = document.createElement("div");
    ring.innerHTML = RING;
    const ringEl = ring.firstElementChild; view.appendChild(ringEl);
    const hots = document.createElement("div"); view.appendChild(hots);

    const pct = (r) => `left:${(r[0] / W) * 100}%;top:${(r[1] / H) * 100}%;width:${(r[2] / W) * 100}%;height:${(r[3] / H) * 100}%`;
    function steps() {
      stepsEl.innerHTML = cfg.roles[role].steps.map(([id, label]) => `<li><button type="button" data-go="${id}">${label}</button></li>`).join("");
    }
    function mark() {
      const map = cfg.roles[role].steps.map(([id]) => id);
      const on = map.includes(cur) ? cur : cfg.screens[cur].step;
      $$("button", stepsEl).forEach((b) => { if (b.dataset.go === on) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
    }
    function hint(on) {
      clearTimeout(hintT);
      ringEl.classList.remove("is-on");
      if (!on) return;
      const h = cfg.screens[cur].hot?.[0];
      if (!h) return;
      hintT = setTimeout(() => {
        const pad = 9, r = h.r;
        ringEl.setAttribute("style", `left:calc(${(r[0] / W) * 100}% - ${pad}px);top:calc(${(r[1] / H) * 100}% - ${pad}px);width:calc(${(r[2] / W) * 100}% + ${pad * 2}px);height:calc(${(r[3] / H) * 100}% + ${pad * 2}px)`);
        void ringEl.getBoundingClientRect();
        ringEl.classList.add("is-on");
      }, reduce ? 200 : 900);
    }
    function render() {
      const s = cfg.screens[cur];
      hots.innerHTML = (s.hot || []).map((h, i) => `<button type="button" class="proto-hot" style="${pct(h.r)}" data-h="${i}" aria-label="${h.tip || "Next"}"></button>`).join("");
      whyK.textContent = s.title;
      whyP.textContent = s.why;
      whyDo.innerHTML = s.do || "";
      mark();
      hint(true);
    }
    const EASE = "cubic-bezier(.32,.72,0,1)";
    function go(id, as = "fade") {
      if (busy || id === cur) return;
      const from = imgs[cur], to = imgs[id];
      const prev = cur;
      cur = id;
      hint(false);
      to.style.visibility = "visible"; to.style.zIndex = 2; if (from) from.style.zIndex = 1;
      const done = () => { if (from && prev !== cur) from.style.visibility = "hidden"; to.style.zIndex = ""; busy = false; render(); };
      if (!from || reduce) { done(); return; }
      busy = true;
      const T = { duration: 460, easing: EASE };
      let a, b;
      if (as === "push" || as === "back") {
        const d = as === "push" ? 1 : -1;
        a = to.animate([{ transform: `translateX(${100 * d}%)` }, { transform: "none" }], T);
        b = from.animate([{ transform: "none", filter: "brightness(1)" }, { transform: `translateX(${-28 * d}%)`, filter: "brightness(.82)" }], T);
      } else if (as === "up") {
        a = to.animate([{ transform: "translateY(38%)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 520, easing: EASE });
        b = from.animate([{ transform: "none", opacity: 1 }, { transform: "translateY(-38%)", opacity: 0 }], { duration: 520, easing: EASE });
      } else if (as === "sheet") {
        a = to.animate([{ opacity: 0, transform: "translateY(3%)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: EASE });
      } else {
        a = to.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "linear" });
      }
      a.finished.then(done);
      b?.finished.then(() => b.cancel());
    }
    hots.addEventListener("click", (e) => {
      const b = e.target.closest(".proto-hot");
      if (!b) return;
      e.stopPropagation();
      const h = cfg.screens[cur].hot[+b.dataset.h];
      go(h.to, h.as);
    });
    // Tap anywhere that isn't a link: every link flashes, the way Figma's prototypes do.
    view.addEventListener("click", (e) => {
      if (e.target.closest(".proto-hot")) return;
      fig.classList.remove("is-flash"); void fig.offsetWidth; fig.classList.add("is-flash");
      setTimeout(() => fig.classList.remove("is-flash"), 380);
    });
    stepsEl.addEventListener("click", (e) => { const b = e.target.closest("button[data-go]"); if (b) go(b.dataset.go, "fade"); });
    $$("[data-proto-theme] button", fig).forEach((b) => b.addEventListener("click", () => {
      theme = b.dataset.t;
      $$("[data-proto-theme] button", fig).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      ph.dataset.theme = theme;
      Object.keys(imgs).forEach((id) => { imgs[id].src = src(id); });
    }));
    $$("[data-proto-role] button", fig).forEach((b) => b.addEventListener("click", () => {
      if (b.dataset.r === role) return;
      role = b.dataset.r;
      $$("[data-proto-role] button", fig).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      steps();
      go(cfg.roles[role].start, "fade");
    }));
    $("[data-proto-reset]", fig)?.addEventListener("click", () => go(cfg.roles[role].start, "fade"));
    steps();
    cur = cfg.roles[role].start;
    imgs[cur].style.visibility = "visible";
    render();
  });

  /* ---------- before / after ---------- */
  $$(".cmp").forEach((c) => {
    const box = $(".cmp-box", c);
    const r = $(".cmp-r", c);
    const set = (v) => { box.style.setProperty("--at", v + "%"); };
    r.addEventListener("input", () => set(r.value));
    set(r.value);
    // A small nudge the first time it's seen, so the handle reads as a handle.
    if (!reduce && "IntersectionObserver" in window) {
      const io = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        const start = performance.now(), v0 = +r.value;
        const f = (t) => {
          const k = Math.min(1, (t - start) / 1400);
          const v = v0 + Math.sin(k * Math.PI * 2) * 9 * (1 - k);
          set(v.toFixed(2));
          if (k < 1) requestAnimationFrame(f); else set(r.value);
        };
        requestAnimationFrame(f);
      }, { threshold: 0.6 });
      io.observe(c);
    }
  });

  /* ---------- pinned notes ---------- */
  $$("figure.anno").forEach((fig) => {
    const ph = $(".ph", fig), view = $(".ph-view", ph);
    const lis = $$(".anno-side li", fig);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "anno-lines"); svg.setAttribute("aria-hidden", "true");
    fig.prepend(svg);
    const pins = lis.map((li, i) => {
      const [x, y] = li.dataset.pin.split(",").map(Number);
      const n = i + 1;
      const b = $("b", li);
      const tag = `<span class="anno-n" aria-hidden="true">${n}</span>`;
      if (li.closest(".anno-side--l")) b.insertAdjacentHTML("beforeend", tag); else b.insertAdjacentHTML("afterbegin", tag);
      const p = document.createElement("i");
      p.className = "anno-pin"; p.textContent = n; p.setAttribute("aria-hidden", "true");
      p.style.left = (x / W) * 100 + "%"; p.style.top = (y / H) * 100 + "%";
      view.appendChild(p);
      li.addEventListener("pointerenter", () => li.classList.add("is-hot"));
      li.addEventListener("pointerleave", () => li.classList.remove("is-hot"));
      return { li, p, x, y, left: !!li.closest(".anno-side--l") };
    });
    const draw = () => {
      if (getComputedStyle(svg).display === "none" || fig.closest("[hidden]")) return;
      const f = fig.getBoundingClientRect(), v = view.getBoundingClientRect();
      svg.setAttribute("viewBox", `0 0 ${f.width} ${f.height}`);
      svg.innerHTML = pins.map(({ li, x, y, left }) => {
        const n = $(".anno-n", li).getBoundingClientRect();
        const ax = (left ? n.right + 8 : n.left - 8) - f.left, ay = n.top + n.height / 2 - f.top;
        const px = v.left + (x / W) * v.width - f.left, py = v.top + (y / H) * v.height - f.top;
        const ex = px + (left ? -13 : 13);
        const mx = (ax + ex) / 2;
        return `<path d="M${ax.toFixed(1)} ${ay.toFixed(1)}C${mx.toFixed(1)} ${ay.toFixed(1)} ${mx.toFixed(1)} ${py.toFixed(1)} ${ex.toFixed(1)} ${py.toFixed(1)}"/>`;
      }).join("");
    };
    addEventListener("resize", () => requestAnimationFrame(draw));
    document.addEventListener("track:show", () => requestAnimationFrame(draw));
    $$("img", view).forEach((im) => im.addEventListener("load", draw));
    (document.fonts?.ready || Promise.resolve()).then(draw);
  });

  /* ---------- thumb reach ---------- */
  // A rough map of one right thumb on a 6.1-inch phone: easy in the lower middle, a stretch
  // round it, hard at the top. Ellipses, so the edges read as a guide, not a measurement.
  const ell = (cx, cy, rx, ry) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;
  const ZONES = { easy: "#2f8a55", stretch: "#c08400", hard: "#d1384f" };
  $$(".ph[data-reach]").forEach((ph, k) => {
    const view = $(".ph-view", ph);
    const E1 = ell(250, 700, 250, 260), E2 = ell(230, 640, 330, 400);
    const pat = (id, c) => `<pattern id="rz-${id}-${k}" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" fill="${c}" fill-opacity=".09"/><line x1="0" y1="0" x2="0" y2="9" stroke="${c}" stroke-width="2.4" stroke-opacity=".6"/></pattern>`;
    const lab = (x, y, t, c) => `<text x="${x}" y="${y}" fill="${c}" stroke="#fff" stroke-width="7" paint-order="stroke" stroke-linejoin="round">${t}</text>`;
    view.insertAdjacentHTML("beforeend", `<svg class="reach-z" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs>${Object.entries(ZONES).map(([n, c]) => pat(n, c)).join("")}</defs>
      <path fill-rule="evenodd" fill="url(#rz-hard-${k})" d="M0 0H${W}V${H}H0Z${E2}"/>
      <path fill-rule="evenodd" fill="url(#rz-stretch-${k})" d="${E2}${E1}"/>
      <path fill="url(#rz-easy-${k})" d="${E1}"/>
      ${lab(150, 150, "Hard", ZONES.hard)}${lab(22, 360, "Stretch", ZONES.stretch)}${lab(232, 720, "Easy", ZONES.easy)}</svg>`);
  });
  $$("[data-reach-toggle]").forEach((b) => {
    const host = b.closest(".dec, figure, .s");
    b.addEventListener("click", () => {
      const on = !host.classList.contains("is-reach");
      host.classList.toggle("is-reach", on);
      b.textContent = on ? b.dataset.off : b.dataset.on;
      b.setAttribute("aria-pressed", String(on));
    });
  });

  /* ---------- live type ---------- */
  $$(".spec").forEach((spec) => {
    const hero = $(".spec-hero", spec);
    const ins = $$("input[data-axis]", spec);
    const out = (i) => i.closest(".scrub").querySelector("output");
    const apply = () => {
      const v = Object.fromEntries(ins.map((i) => [i.dataset.axis, +i.value]));
      hero.style.fontWeight = v.wght;
      hero.style.fontVariationSettings = `"SOFT" ${v.SOFT}, "WONK" 0, "opsz" 144`;
      ins.forEach((i) => { out(i).textContent = i.value; });
      $$(".spec-marks button", spec).forEach((b) => { const i = ins.find((x) => x.dataset.axis === b.dataset.axis); b.classList.toggle("is-on", +i.value === +b.dataset.v); });
    };
    ins.forEach((i) => i.addEventListener("input", apply));
    $$(".spec-marks button", spec).forEach((b) => {
      const i = ins.find((x) => x.dataset.axis === b.dataset.axis);
      const pos = (+b.dataset.v - +i.min) / (+i.max - +i.min);
      b.style.left = `calc(7px + (100% - 14px) * ${pos})`;
      b.addEventListener("click", () => {
        const from = +i.value, to = +b.dataset.v, t0 = performance.now();
        const f = (t) => { const k = reduce ? 1 : Math.min(1, (t - t0) / 420); const e = 1 - Math.pow(1 - k, 3); i.value = Math.round(from + (to - from) * e); apply(); if (k < 1) requestAnimationFrame(f); };
        requestAnimationFrame(f);
      });
    });
    apply();
  });

  /* ---------- swatches copy their colour ---------- */
  $$(".sw button").forEach((b) => b.addEventListener("click", () => {
    const hex = b.closest(".sw").querySelector("code").textContent.trim();
    (navigator.clipboard?.writeText(hex) || Promise.reject()).then(() => toast(`Copied ${hex}`), () => toast(hex));
  }));

  /* ---------- the mark folds its notes ---------- */
  $$(".mark-big").forEach((m) => {
    const dots = $$(".note-dot", m), pleats = $$(".pleat", m);
    let ends = null;
    const far = [[-6, 2], [3, -4], [26, -3], [36, 6]]; // where the notes start, scattered round the bun
    let running = false;
    const fold = () => {
      if (running || reduce) return;
      ends ??= pleats.map((p) => { const l = p.getTotalLength(); return { p, l, end: p.getPointAtLength(l) }; });
      running = true;
      const t0 = performance.now();
      // Each pleat is drawn behind its note, from the note back out to the pleat's end.
      ends.forEach(({ p, l }) => { p.style.strokeDasharray = `${l} ${l}`; p.style.strokeDashoffset = -l; });
      const f = (t) => {
        const s = (t - t0) / 1000;
        dots.forEach((d, i) => {
          const { p, l, end } = ends[i];
          const a = Math.min(1, Math.max(0, (s - i * 0.08) / 0.55)); // fly in to the pleat's end
          const b = Math.min(1, Math.max(0, (s - 0.6 - i * 0.08) / 0.5)); // run up the pleat to the point
          const ea = 1 - Math.pow(1 - a, 3), eb = b * b * (3 - 2 * b);
          let x, y;
          if (b <= 0) { x = far[i][0] + (end.x - far[i][0]) * ea; y = far[i][1] + (end.y - far[i][1]) * ea; }
          else { const q = p.getPointAtLength(l * (1 - eb)); x = q.x; y = q.y; }
          d.setAttribute("cx", x.toFixed(2)); d.setAttribute("cy", y.toFixed(2));
          d.setAttribute("r", (b >= 1 ? 0 : 1.1).toString());
          p.style.strokeDashoffset = (-l * (1 - eb)).toFixed(3);
        });
        if (s < 1.7) requestAnimationFrame(f); else running = false;
      };
      requestAnimationFrame(f);
    };
    m.addEventListener("click", fold);
    if (matchMedia("(hover: hover)").matches) m.addEventListener("pointerenter", fold);
  });

  /* ---------- the character's moods ---------- */
  // A press wakes the sleeping one and makes the other one smile, for a moment.
  $$(".buns button").forEach((b) => {
    let t = 0;
    b.addEventListener("click", () => {
      b.classList.add("is-alt");
      clearTimeout(t);
      t = setTimeout(() => b.classList.remove("is-alt"), 1500);
      if (!reduce) b.animate([{ transform: "rotate(0)" }, { transform: "rotate(-10deg) scale(1.08)" }, { transform: "rotate(6deg)" }, { transform: "none" }], { duration: 520, easing: "cubic-bezier(.34,1.56,.64,1)" });
    });
  });

  /* ---------- redlines: hold ⌥ ---------- */
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (fine) {
    const rl = document.createElement("div");
    rl.className = "rl"; rl.setAttribute("aria-hidden", "true");
    document.body.appendChild(rl);
    let on = false, x = -1, y = -1, told = false;
    const r1 = (n) => Math.round(n);
    const draw = () => {
      if (!on) return;
      let t = document.elementFromPoint(x, y);
      if (!t || t === document.documentElement || t === document.body || t.closest(".rl")) { rl.innerHTML = ""; return; }
      if (t.closest(".isle")) t = t.closest(".isle-item") || t;
      const a = t.getBoundingClientRect();
      const par = t.parentElement && t.parentElement !== document.body ? t.parentElement.getBoundingClientRect() : null;
      let h = `<i class="rl-box" style="left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px"></i>`;
      h += `<span class="rl-tag" style="left:${a.left + a.width / 2}px;top:${a.bottom + 6}px;transform:translateX(-50%)">${r1(a.width)} × ${r1(a.height)}</span>`;
      if (par) {
        const midX = a.left + a.width / 2, midY = a.top + a.height / 2;
        const gaps = [
          ["v", midX, par.top, a.top - par.top], ["v", midX, a.bottom, par.bottom - a.bottom],
          ["h", par.left, midY, a.left - par.left], ["h", a.right, midY, par.right - a.right],
        ];
        gaps.forEach(([k, gx, gy, len]) => {
          if (len < 1) return;
          h += k === "v"
            ? `<i class="rl-gap v" style="left:${gx}px;top:${gy}px;height:${len}px"></i><span class="rl-tag" style="left:${gx + 5}px;top:${gy + len / 2 - 9}px">${r1(len)}</span>`
            : `<i class="rl-gap h" style="left:${gx}px;top:${gy}px;width:${len}px"></i><span class="rl-tag" style="left:${gx + len / 2}px;top:${gy - 22}px;transform:translateX(-50%)">${r1(len)}</span>`;
        });
      }
      const own = [...t.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (own) {
        const cs = getComputedStyle(t);
        const fam = cs.fontFamily.split(",")[0].replace(/["']/g, "");
        h += `<span class="rl-tag" style="left:${a.left}px;top:${a.top - 22}px">${fam} ${cs.fontWeight} · ${parseFloat(cs.fontSize)}/${cs.lineHeight === "normal" ? "auto" : r1(parseFloat(cs.lineHeight))}</span>`;
      }
      rl.innerHTML = h;
    };
    const set = (v) => {
      if (v === on) return;
      on = v; rl.classList.toggle("is-on", on);
      if (on) {
        draw();
        if (!told) { told = true; const s = document.createElement("span"); s.className = "rl-say"; s.textContent = "Redlines: point at anything for its size and its distance to its parent, like Figma."; rl.appendChild(s); setTimeout(() => s.remove(), 2600); }
      } else rl.innerHTML = "";
    };
    addEventListener("keydown", (e) => { if (e.key === "Alt") { e.preventDefault(); set(true); } });
    addEventListener("keyup", (e) => { if (e.key === "Alt") set(false); });
    addEventListener("blur", () => set(false));
    addEventListener("pointermove", (e) => { x = e.clientX; y = e.clientY; if (on) draw(); else if (e.altKey) set(true); }, { passive: true });
    addEventListener("scroll", () => on && draw(), { passive: true });
  }

  window.Kit = { toast };
})();
