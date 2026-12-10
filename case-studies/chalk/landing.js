/*
 * chalk, the case study: the Landing section's live figures. Plain JS, no build step.
 * The stage runs the hero's own sizing (stage.tsx): a 1200 x 750 picture, shown at the width the
 * page gives it, down to a floor of 56%, where it turns into a window that follows the action.
 * The map walks the landing top to bottom on real frames of each section.
 */
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const M = "chalk/m/";

  /** A row of radio buttons (the page's u-seg): click or arrow keys pick one. */
  function seg(group, attr, on) {
    const bs = $$("button", group);
    const pick = (b, focus) => {
      bs.forEach((x) => { const sel = x === b; x.setAttribute("aria-checked", String(sel)); x.tabIndex = sel ? 0 : -1; });
      if (focus) b.focus();
      on(b.dataset[attr], b);
    };
    bs.forEach((b) => {
      b.tabIndex = b.getAttribute("aria-checked") === "true" ? 0 : -1;
      b.addEventListener("click", () => pick(b));
      b.addEventListener("keydown", (e) => {
        const i = bs.indexOf(b);
        const n = e.key === "ArrowRight" || e.key === "ArrowDown" ? (i + 1) % bs.length
          : e.key === "ArrowLeft" || e.key === "ArrowUp" ? (i - 1 + bs.length) % bs.length
            : e.key === "Home" ? 0 : e.key === "End" ? bs.length - 1 : -1;
        if (n < 0) return;
        e.preventDefault();
        pick(bs[n], true);
      });
    });
  }

  /* ================================================================ one stage, 3 ways in */
  (function stage() {
    const fig = $("#fig-stage");
    if (!fig) return;
    // stage.tsx: the design size, and the floor below which the stage crops instead of shrinking.
    const W = 1200, H = 750, FLOOR = 0.56;
    // The hero's 3 tabs: wallpaper colour, the frame, and where its action was (`focus`, design px)
    // at the moment the frame was taken.
    const TABS = [
      { img: "land-st-quick", bg: "#B6DFE6", fx: 520, what: "the chart menu",
        alt: "The hero's first tab: chalk's notch over a budget spreadsheet, offering to make a column chart",
        hint: "Ask out loud in any app. It points at the real thing, then waits while you do it." },
      { img: "land-st-project", bg: "#F8A81B", fx: 640, what: "the line being typed",
        alt: "The hero's second tab: chalk's notch over a code editor, asking for your name as a heading and a line about you",
        hint: "Say what you want to make. It plans the stages, teaches the first, then lets you take the wheel." },
      { img: "land-st-learn", bg: "#8A8BCB", fx: 735, what: "the step being traced",
        alt: "The hero's third tab: a Java class in chalk, tracing a loop one pass at a time",
        hint: "A class you do, not a page you read: step through it, sort it, then practise for real." },
    ];
    TABS.forEach((t) => { const i = new Image(); i.src = M + t.img + ".webp"; });

    const room = $(".sg-room", fig), screen = $(".sg-screen", fig), box = $(".sg-stage", fig), img = $(".sg-img", fig);
    const range = $(".sg-w input", fig), px = $(".sg-px", fig), read = $(".sg-read", fig), hint = $(".sg-hint", fig);
    let tab = TABS[0];
    let vw = +range.value;

    // The hero's own layout: the page's wrap (home.css), then the stage's scale and pan (stage.tsx).
    function layout(v) {
      const cw = v <= 640 ? v - 32 : Math.min(1200, v - 48);
      const fit = cw / W;
      const s = Math.max(fit, FLOOR);
      const cropped = fit < FLOOR;
      const topPad = cropped ? 64 : 0;
      const viewH = Math.round(H * s) + topPad;
      const panX = cropped ? Math.min(0, Math.max(cw - W * s, cw / 2 - tab.fx * s)) : 0;
      const radius = Math.min(34, Math.max(20, v * 0.026));
      return { cw, fit, s, cropped, topPad, viewH, panX, radius };
    }
    // The figure keeps the whole screen in frame down to 720px, then shows it at its real size, so a
    // phone's stage is drawn here exactly as big as a phone draws it.
    const zoomFor = (v, avail) => Math.min(1, avail / Math.max(v, 720));
    const SCREEN_PAD = 12;

    function draw() {
      const avail = room.clientWidth - 16;
      if (avail <= 0) return;
      const L = layout(vw);
      const k = zoomFor(vw, avail);
      screen.style.width = `${vw * k}px`;
      screen.style.padding = `${SCREEN_PAD * k}px 0`;
      box.style.width = `${L.cw * k}px`;
      box.style.height = `${L.viewH * k}px`;
      box.style.borderRadius = `${L.radius * k}px`;
      box.style.setProperty("--sg-bg", tab.bg);
      img.style.top = "0";
      img.style.transformOrigin = "0 0";
      img.style.width = `${W}px`;
      img.style.height = `${H}px`;
      img.style.transform = `translate(${L.panX * k}px, ${L.topPad * k}px) scale(${L.s * k})`;
      px.textContent = `${vw}px`;
      const pct = (n) => Math.round(n * 100);
      read.innerHTML = L.cropped
        ? `At <b>${vw}px</b> the stage would be ${pct(L.fit)}% of itself, and a 14px label ${(14 * L.fit).toFixed(1)}px. So it holds at <b>56%</b> and becomes a window ${L.cw}px wide, centred on ${tab.what}.`
        : L.fit >= 1
          ? `At <b>${vw}px</b> the stage is <b>1200px</b> wide: the picture exactly as I checked it.`
          : `At <b>${vw}px</b> the stage is <b>${L.cw}px</b> wide, so the whole picture is drawn at <b>${pct(L.s)}%</b>, and a 14px label at ${(14 * L.s).toFixed(1)}px.`;
    }
    // The tallest this figure can get at its current width, so dragging never moves the page.
    function holdHeight() {
      const avail = room.clientWidth - 16;
      if (avail <= 0) return;
      let most = 0;
      for (let v = 360; v <= 1440; v += 10) {
        const L = layout(v);
        most = Math.max(most, (L.viewH + SCREEN_PAD * 2) * zoomFor(v, avail));
      }
      room.style.minHeight = `${Math.ceil(most + 36)}px`;
    }

    seg($(".sg-pick", fig), "sg", (v) => {
      tab = TABS[+v];
      img.src = M + tab.img + ".webp";
      img.alt = tab.alt;
      hint.textContent = tab.hint;
      draw();
    });
    range.addEventListener("input", () => { vw = +range.value; img.style.transition = "none"; draw(); });
    range.addEventListener("change", () => { img.style.transition = ""; });
    new ResizeObserver(() => { holdHeight(); draw(); }).observe(room);
    hint.textContent = tab.hint;
    draw();
  })();

  /* ================================================================ the landing, top to bottom */
  (function map() {
    const fig = $("#fig-map");
    if (!fig) return;
    const STOPS = [
      { id: "hero", label: "The hero", h: "Learn anything, anywhere.",
        say: "The promise, then the proof right under it: the stage, with the real notch at work in 3 tabs.",
        alt: "The landing's hero: Learn anything, anywhere, over the stage" },
      { id: "board", label: "Boards", h: "Ask about anything. chalk draws you a board.",
        say: "It opens on what a thing is, every term defined, then a picture that moves, talked through out loud.",
        alt: "The landing's board section: Ask about anything. chalk draws you a board." },
      { id: "screen", label: "Your screen", h: "Ask about anything on your screen. chalk points at it.",
        say: "Hold ⌘⌥ in any app and ask out loud. chalk marks the real button, cell or line, one step at a time.",
        alt: "The landing's screen section: Ask about anything on your screen. chalk points at it." },
      { id: "learn", label: "Courses", h: "Say what you want to learn. chalk builds the course.",
        say: "8 cards, each in its own crayon: the questions it asks, the classes, things to drag, practice for real, and what each class leaves you.",
        alt: "The landing's course section: Say what you want to learn. chalk builds the course." },
      { id: "together", label: "Together", h: "Your screen knows what you’re learning.",
        say: "Where the 2 halves meet. Stuck on an error in your own editor, hold ⌘⌥ and chalk explains it in the words of today’s class.",
        alt: "The landing's Better together section: a Java error in a code editor, and today's class open beside it" },
      { id: "who", label: "Who it’s for", h: "For anyone learning, at any age.",
        say: "One voice that changes for whoever is there: big and playful for a 5-year-old, exam-sharp at university, rigorous for research.",
        alt: "The landing's audience section: For anyone learning, at any age." },
      { id: "download", label: "The close", h: "Hold ⌘⌥ and ask. Or start a course.",
        say: "The end offers both ways in again: Start free in vermilion, the page’s one loud button, and the Mac download in navy.",
        alt: "The landing's close: Hold ⌘⌥ and ask. Or start a course, over a rainbow, with Start free and Download for Mac" },
    ];
    const list = $(".mp-list", fig), img = $(".mp-img", fig), say = $(".mp-say", fig);
    list.innerHTML = STOPS.map((s, i) =>
      `<li role="none"><button type="button" role="option" id="mp-${s.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}"><i>${i + 1}</i><span>${s.label}</span></button></li>`).join("");
    const bs = $$("button", list);
    let warmed = false;
    const warm = () => { if (warmed) return; warmed = true; STOPS.forEach((s) => { const i = new Image(); i.src = `${M}land-map-${s.id}.webp`; }); };
    function pick(i, focus) {
      const s = STOPS[i];
      bs.forEach((b, j) => { b.setAttribute("aria-selected", String(j === i)); b.tabIndex = j === i ? 0 : -1; });
      if (focus) bs[i].focus();
      img.src = `${M}land-map-${s.id}.webp`;
      img.alt = s.alt;
      say.innerHTML = `<b>${s.h}</b>${s.say}`;
    }
    bs.forEach((b, i) => {
      b.addEventListener("click", () => { warm(); pick(i); });
      b.addEventListener("pointerenter", warm, { once: true });
      b.addEventListener("keydown", (e) => {
        const n = e.key === "ArrowDown" || e.key === "ArrowRight" ? Math.min(bs.length - 1, i + 1)
          : e.key === "ArrowUp" || e.key === "ArrowLeft" ? Math.max(0, i - 1)
            : e.key === "Home" ? 0 : e.key === "End" ? bs.length - 1 : -1;
        if (n < 0) return;
        e.preventDefault();
        warm();
        pick(n, true);
      });
    });
    pick(0);
  })();
})();
