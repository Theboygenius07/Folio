/* Case studies, v2: the behaviours every page shares, and a small API for
   the live figures each page builds on top.

     Study.reduce                      true when the reader asked for less motion
     Study.hover                       true on a device with a real pointer
     Study.onVisible(el, start, stop)  start() the first time and every time el comes
                                       near the screen, stop() when it leaves. Use it to
                                       build heavy figures late and pause them off screen.
     Study.raf(fn)                     one shared animation loop; fn(t, dt) runs each
                                       frame until it returns false. dt is in seconds.

   Declarative pieces, wired automatically:
     video[data-src]                   loads near the screen, plays only while on it
     .live[data-src]                   a poster until asked, then the real site in place
     .scrolly                          marks the step in view with .is-on, sets
                                       data-step on the .scrolly, fires "step" (detail.index)
     .reel[data-chapters]              chapter bars under a full-bleed video
     .toc                              shows mid-article, marks the section you're in
*/
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hover = matchMedia("(hover: hover)").matches;

  const onVisible = (el, start, stop, margin = "200px 0px") => {
    let on = false;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !on) { on = true; start && start(); }
      else if (!e.isIntersecting && on) { on = false; stop && stop(); }
    }, { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  };

  const loops = new Set();
  let last = 0, running = false;
  const tick = (t) => {
    const dt = Math.min(0.05, (t - (last || t)) / 1000);
    last = t;
    loops.forEach((fn) => { if (fn(t, dt) === false) loops.delete(fn); });
    if (loops.size) requestAnimationFrame(tick); else { running = false; last = 0; }
  };
  const raf = (fn) => { loops.add(fn); if (!running) { running = true; requestAnimationFrame(tick); } return () => loops.delete(fn); };

  window.Study = { reduce, hover, onVisible, raf };

  /* Videos load when they come near the screen and play only while they are on it.
     With reduced motion they wait for a press of play instead. */
  document.querySelectorAll("video[data-src]").forEach((v) => {
    onVisible(v, () => {
      if (!v.src) {
        v.src = v.dataset.src;
        // the browser's own controls sit along the video's bottom edge, so a reel's caption moves up out of their way
        if (reduce) { v.controls = true; const r = v.closest(".reel"); if (r) r.classList.add("has-controls"); }
      }
      if (!reduce) v.play().catch(() => {});
    }, () => v.pause(), "0px");
  });

  /* Live windows show a poster until asked, then load the real site in place. */
  document.querySelectorAll(".live").forEach((live) => {
    const go = live.querySelector(".live-go");
    const frame = live.querySelector(".live-frame");
    if (!go || !frame) return;
    go.addEventListener("click", () => {
      const f = document.createElement("iframe");
      f.src = live.dataset.src;
      f.title = live.dataset.title || "Live site";
      f.allow = "fullscreen; autoplay; xr-spatial-tracking";
      frame.appendChild(f);
      live.classList.add("is-on");
      f.focus();
    });
  });

  /* Scrollytelling: the step crossing the middle of the screen is the current one. */
  document.querySelectorAll(".scrolly").forEach((s) => {
    const steps = [...s.querySelectorAll(".step")];
    const set = (i) => {
      if (s.dataset.step === String(i)) return;
      s.dataset.step = String(i);
      steps.forEach((st, j) => st.classList.toggle("is-on", j === i));
      s.dispatchEvent(new CustomEvent("step", { detail: { index: i, step: steps[i] } }));
    };
    // read from where the steps sit rather than which one crossed last, so a fast scroll back up,
    // or a jump away and back, still lands on the right step (above the steps: the first one)
    let near = false, queued = false;
    const pick = () => {
      queued = false;
      if (!s.getClientRects().length) return;   // its section is hidden
      const mid = innerHeight * 0.5;
      let i = 0;
      steps.forEach((st, j) => { if (st.getBoundingClientRect().top < mid) i = j; });
      set(i);
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(pick); } };
    new IntersectionObserver(([e]) => { near = e.isIntersecting; queue(); }, { rootMargin: "50% 0px" }).observe(s);
    addEventListener("scroll", () => { if (near) queue(); }, { passive: true });
    addEventListener("resize", queue);
    set(0);
  });

  /* Reel chapters: data-chapters='[{"title":"…","at":0}, …]' on the .reel */
  document.querySelectorAll(".reel[data-chapters]").forEach((reel) => {
    const v = reel.querySelector("video");
    const list = reel.querySelector(".reel-chapters");
    let ch = [];
    try { ch = JSON.parse(reel.dataset.chapters); } catch (e) { return; }
    if (!v || !list || !ch.length) return;
    list.innerHTML = ch.map((c, i) => `<li><button type="button" data-i="${i}"><i><s></s></i><span>${c.title}</span></button></li>`).join("");
    const btns = [...list.querySelectorAll("button")];
    btns.forEach((b) => b.addEventListener("click", () => { v.currentTime = ch[+b.dataset.i].at + 0.01; v.play().catch(() => {}); }));
    v.addEventListener("timeupdate", () => {
      const t = v.currentTime, d = v.duration || 1;
      btns.forEach((b, i) => {
        const a = ch[i].at, z = i + 1 < ch.length ? ch[i + 1].at : d;
        const f = Math.max(0, Math.min(1, (t - a) / (z - a)));
        b.querySelector("s").style.setProperty("--f", f.toFixed(3));
        b.setAttribute("aria-current", String(t >= a && t < z));
      });
    });
  });

  /* Contents: appears once the article starts, and marks the section you are in. */
  const toc = document.querySelector(".toc");
  if (toc) {
    const links = [...toc.querySelectorAll("a[href^='#']")];
    const sections = links.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);
    const head = document.querySelector(".a-head");
    const tail = document.querySelector(".next") || document.querySelector("footer");
    let pastHead = false, atTail = false, blocked = false;
    const show = () => toc.classList.toggle("is-on", pastHead && !atTail && !blocked);

    /* The contents sit in the left margin, and wide figures reach into it. When one
       would pass under the list, the list steps aside until it has gone by. */
    const WIDE = ".stage, .fig, .pair, .trio, .live, .scrolly-fig, .reel, .wide, .ba, .process, .quote, .brief, [data-wide]";
    let queued = false;
    const check = () => {
      queued = false;
      if (getComputedStyle(toc).display === "none") return;
      const t = toc.getBoundingClientRect();
      const pad = 24;
      // queried each time: pages build some of their figures after this script runs
      const hit = [...document.querySelectorAll(WIDE)].some((el) => {
        const r = el.getBoundingClientRect();
        return r.left < t.right + pad && r.right > t.left - pad && r.top < t.bottom + pad && r.bottom > t.top - pad;
      });
      if (hit !== blocked) { blocked = hit; show(); }
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(check); } };
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue);
    setInterval(queue, 500); // catches jumps that fire no scroll, and figures that grow in place
    queue();
    if (head) new IntersectionObserver(([e]) => { pastHead = !e.isIntersecting && e.boundingClientRect.top < 0; show(); }).observe(head);
    if (tail) new IntersectionObserver(([e]) => { atTail = e.isIntersecting; show(); }).observe(tail);
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        links.forEach((a) => a.setAttribute("aria-current", String(a.getAttribute("href") === "#" + e.target.id)));
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    sections.forEach((s) => spy.observe(s));
  }
})();

/* ---------------------------------------------------------
   Clean addresses: in-page links scroll to their section
   without writing a #hash into the address bar. An address
   that arrives with one (an old link) is honoured, then
   cleaned. The "back" link tells the homepage to open on the work grid.
--------------------------------------------------------- */
(() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const go = (id, smooth) => {
    if (id === "top") { window.scrollTo({ top: 0, behavior: smooth && !calm ? "smooth" : "auto" }); return true; }
    const t = document.getElementById(id);
    // On a page with sections the island owns the address: a link into a hidden section is its job.
    if (!t || t.closest("[hidden]")) return false;
    t.scrollIntoView({ behavior: smooth && !calm ? "smooth" : "auto", block: "start" });
    return true;
  };
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    const id = decodeURIComponent(a.getAttribute("href").slice(1));
    if (id && go(id, true)) e.preventDefault();
  });
  let back = null;
  try { back = sessionStorage.getItem("return-to"); sessionStorage.removeItem("return-to"); } catch (err) {}
  const arrived = location.hash ? decodeURIComponent(location.hash.slice(1)) : back;
  const sectioned = !!document.querySelector("[data-track]");
  if (location.hash && !sectioned) history.replaceState(null, "", location.pathname + location.search);
  if (arrived && !sectioned) {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    addEventListener("load", () => requestAnimationFrame(() => go(arrived, false)), { once: true });
  }
})();

/* the "back to work" link: the homepage reads this and opens on the grid */
document.addEventListener("click", (e) => {
  const a = e.target.closest && e.target.closest("a[data-back]");
  if (a) try { sessionStorage.setItem("return-to", a.dataset.back); } catch (err) {}
});

/* ---------- the site's drawn hand: the name's crayon flower and swoosh, the nav's wavy underline, crayon buttons ----------
   The same drawing as the home page (assets/site.js): a seeded crayon fill with white streaks and a grain that boils at
   4 frames every 0.6s. Words never move; a reader who asks for less motion gets the grain held still. */
(() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, T0 = Date.now();
  const f = (n) => n.toFixed(1);
  const rng = (seed) => { let s = (seed % 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  const hatch = (x0, y0, x1, y1, seed, step) => {
    const rnd = rng(seed), h = y1 - y0, dx = h * Math.tan(-0.55); let d = "";
    for (let x = x0 - Math.abs(dx); x < x1 + Math.abs(dx); x += step * (0.6 + rnd() * 0.9)) {
      const a = 0.15 + rnd() * 0.25, b = 0.55 + rnd() * 0.4;
      d += `M${f(x + dx * a)} ${f(y0 + h * a)} L${f(x + dx * b)} ${f(y0 + h * b)} `;
    }
    return d;
  };
  const flower = (cx, cy, r) => { let d = ""; for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5, x = cx + Math.cos(a) * r * 0.5, y = cy + Math.sin(a) * r * 0.5, p = r * 0.52; d += `M${f(x - p)} ${f(y)} a${f(p)} ${f(p)} 0 1 0 ${f(p * 2)} 0 a${f(p)} ${f(p)} 0 1 0 ${f(-p * 2)} 0 Z `; } return d; };
  const circle = (cx, cy, r) => `M${f(cx - r)} ${f(cy)} a${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0 a${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0 Z`;
  const svg = (w, h, cls, inner) => `<svg class="${cls}" viewBox="0 0 ${f(w)} ${f(h)}" aria-hidden="true" focusable="false">${inner}</svg>`;

  // the grain, with the boil unless less motion is asked for
  if (!document.getElementById("st-mk")) {
    const boil = calm ? ["", ""] : ['<animate attributeName="seed" values="11;23;37;41" dur="0.6s" calcMode="discrete" repeatCount="indefinite"/>', '<animate attributeName="seed" values="5;9;14;18" dur="0.6s" calcMode="discrete" repeatCount="indefinite"/>'];
    document.body.insertAdjacentHTML("beforeend", `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><filter id="st-mk" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="11" result="n">${boil[0]}</feTurbulence><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -3.2 0 0 0 2.75" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in" result="t"/><feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="5" result="w">${boil[1]}</feTurbulence><feDisplacementMap in="t" in2="w" scale="1.4" xChannelSelector="R" yChannelSelector="G"/></filter></defs></svg>`);
  }

  // the name
  const home = null; // the name is drawn by /assets/crayon.js
  if (home && !home.querySelector(".bar-spark")) {
    const label = home.textContent.replace(/^\s*←\s*/, "").trim();
    const fl = flower(20, 20, 19);
    home.setAttribute("aria-label", label);
    home.innerHTML = svg(40, 40, "bar-spark", `<clipPath id="st-fl"><path d="${fl}"/></clipPath><g filter="url(#st-mk)"><path class="f" d="${fl}"/><g clip-path="url(#st-fl)"><path class="s" stroke-width="2.6" d="${hatch(0, 0, 40, 40, 9, 6.5)}"/></g></g><path fill="#FFFCF6" d="${circle(20, 20, 3.9)}"/>`) + `<span class="bar-label">${label}</span>`;
  }
  const swoosh = () => {
    if (!home) return;
    const t = home.querySelector(".bar-label"); if (!t) return;
    const old = home.querySelector(".bar-swoosh"), w = t.offsetWidth + 6;
    if (old) old.remove();
    home.insertAdjacentHTML("beforeend", svg(w, 11, "bar-swoosh", `<path pathLength="1" d="M2 7.4 C${f(w * 0.28)} 3.2 ${f(w * 0.62)} 9.6 ${f(w - 2)} 4.2"/>`));
    // redrawn after it has drawn itself in (late fonts, a resize): it simply stays drawn
    if (old && Date.now() - T0 > 1300) { const p = home.querySelector(".bar-swoosh path"); p.style.animation = "none"; p.style.strokeDashoffset = "0"; }
  };
  // the nav's wavy underline, drawn on hover
  const waves = () => document.querySelectorAll(".bar-nav a").forEach((a) => {
    a.querySelectorAll(".bar-ul").forEach((x) => x.remove());
    const w = a.offsetWidth + 4; if (w < 8) return;
    const q = (w - 4) / 4, y = 4;
    a.insertAdjacentHTML("beforeend", svg(w, 8, "bar-ul", `<path pathLength="1" d="M2 ${f(y + 1)} Q${f(2 + q / 2)} ${f(y - 2.4)} ${f(2 + q)} ${f(y + 0.6)} T${f(2 + 2 * q)} ${f(y + 0.6)} T${f(2 + 3 * q)} ${f(y + 0.6)} T${f(w - 2)} ${f(y)}"/>`));
  });
  // buttons: wax streaks across, and a drawn arrow in place of a typed one
  const btns = [...document.querySelectorAll("a.button, button.button")];
  btns.forEach((b) => {
    if (b.querySelector(".btn-t")) return;
    const typed = /\s*[↗→]\s*$/.test(b.textContent);
    b.innerHTML = `<span class="btn-t">${b.innerHTML.replace(/\s*[↗→]\s*$/, "").trim()}</span>` + (b.tagName === "A" || typed ? svg(28, 16, "btn-arrow", '<path d="M2 8.7 C9 7.9 16 8.5 25.2 7.7 M19 2.4 C21.2 4.7 23.2 6.4 25.6 7.7 C23.3 9.1 21.4 11 19.3 13.7"/>') : "");
  });
  const wax = () => btns.forEach((b) => {
    b.querySelectorAll(".btn-wax").forEach((x) => x.remove());
    const w = b.offsetWidth, h = b.offsetHeight; if (!w) return;
    b.insertAdjacentHTML("afterbegin", svg(w, h, "btn-wax", `<path d="${hatch(0, 0, w, h, 17, 15)}"/>`));
  });
  const draw = () => { swoosh(); waves(); wax(); };
  draw();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  let t; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(draw, 150); });
})();
