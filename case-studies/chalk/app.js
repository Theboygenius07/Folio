/*
 * chalk, the case study: the App section's live figures. Plain JS, no build step.
 * The tour steps through 12 frames from chalk's how-to films. The block is built from the app's
 * own panel measurements (blocks.css), and the score runs the app's own formula (chrome.tsx).
 */
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const M = "chalk/m/";

  /** A row of radio buttons (the page's u-seg), built from a list: click or arrow keys pick one. */
  function seg(group, labels, start, on) {
    group.innerHTML = labels.map((l, i) =>
      `<button type="button" role="radio" aria-checked="${i === start}" tabindex="${i === start ? 0 : -1}">${l}</button>`).join("");
    const bs = $$("button", group);
    const pick = (i, focus) => {
      bs.forEach((x, j) => { x.setAttribute("aria-checked", String(j === i)); x.tabIndex = j === i ? 0 : -1; });
      if (focus) bs[i].focus();
      on(i);
    };
    bs.forEach((b, i) => {
      b.addEventListener("click", () => pick(i));
      b.addEventListener("keydown", (e) => {
        const n = e.key === "ArrowRight" || e.key === "ArrowDown" ? (i + 1) % bs.length
          : e.key === "ArrowLeft" || e.key === "ArrowUp" ? (i - 1 + bs.length) % bs.length
            : e.key === "Home" ? 0 : e.key === "End" ? bs.length - 1 : -1;
        if (n < 0) return;
        e.preventDefault();
        pick(n, true);
      });
    });
    on(start);
  }

  /* ================================================================ 12 screens */
  (function tour() {
    const fig = $("#fig-tour");
    if (!fig) return;
    const SCREENS = [
      { img: "app-ask", label: "Ask", say: "One box takes any question. Under it, what it can make of it: an answer now, a lesson, a course, flashcards or a quiz.",
        alt: "chalk's Home: What do you want to learn, with Spanish for my trip to Mexico typed in, and the choices under the box" },
      { img: "app-questions", label: "5 taps", say: "Before a course is planned, 5 questions, each answered with a tap.",
        alt: "A course's questions, each answered with a tap, with Plan my course at the foot" },
      { img: "app-plan", label: "The plan", say: "10 classes of about 15 minutes, and a time of day when chalk puts that day’s class on your home page.",
        alt: "Spanish for my trip to Mexico: 10 classes, about 15 minutes each, the plan below, and every day at 07:00 at the right" },
      { img: "app-class", label: "A class", say: "A class you do: fill the gaps, match each meaning to its phrase, then say it out loud before you read the model.",
        alt: "A Spanish class: Speak your way through the airport, with Hola, buenos días to hear and say" },
      { img: "app-cards", label: "Flashcards", say: "20 cards on greetings for travel. Space flips one, and the deck can quiz you.",
        alt: "A flashcard deck, Spanish Greetings for Travel, 20 cards, asking how you say hello in Spanish" },
      { img: "app-quiz", label: "Quiz", say: "12 questions, each answer written with how it sounds beside it.",
        alt: "A quiz question, How do you say Thank you very much, with Muchas gracias picked and its pronunciation beside it" },
      { img: "app-board", label: "A board", say: "Why the sky is blue, drawn as a board. A follow-up keeps building on the same board, or starts a new one.",
        alt: "A board on why the sky is blue, its parts joined by lines, with the Explain anything panel at the right" },
      { img: "app-board-ask", label: "Ask a part", say: "Point at any part and ask. Why not violet, when it’s even shorter? The answer comes with a button to add it to the board.",
        alt: "A question about one part of the board, why not violet, answered beside it with Add it to the board" },
      { img: "app-walk", label: "Walk-through", say: "Press play and chalk walks you through the board, one part at a time, out loud.",
        alt: "A frame from a how-to film: It walks you through, with a board playing one part at a time" },
      { img: "app-pages-fix", label: "Pages", say: "A college essay. Each suggestion opens where the mistake is: taked becomes took.",
        alt: "Pages: a college essay, with a suggestion open under taked, offering took" },
      { img: "app-pages-score", label: "Score", say: "The panel at the right scores the page, 72 here, with every suggestion under it.",
        alt: "Pages: the college essay, with the Writing panel at the right scoring it 72 with 2 suggestions" },
      { img: "app-materials", label: "Materials", say: "Add a course’s slides, notes or past papers, and build a course from them.",
        alt: "Your materials, empty: a teal header with Add files and Build a course from them" },
    ];
    const img = $(".tr-img", fig), say = $(".tr-say", fig);
    let warmed = false;
    const warm = () => { if (warmed) return; warmed = true; SCREENS.forEach((s) => { const i = new Image(); i.src = M + s.img + ".webp"; }); };
    seg($(".tr-pick", fig), SCREENS.map((s) => s.label), 0, (i) => {
      const s = SCREENS[i];
      img.src = M + s.img + ".webp";
      img.alt = s.alt;
      say.innerHTML = `<b>${i + 1} of ${SCREENS.length}.</b> ${s.say}`;
    });
    $(".tr-pick", fig).addEventListener("pointerenter", warm, { once: true });
    $(".tr-pick", fig).addEventListener("focusin", warm, { once: true });
  })();

  /* ================================================================ a block, taken apart */
  (function block() {
    const fig = $("#fig-block");
    if (!fig) return;
    // blocks.css: each family's crayon, and the same hue deepened until it reads as text on white.
    const FAMILIES = [
      { name: "Periwinkle", job: "something to look at", p: "#8A8BCB", pi: "#5355A6",
        tag: "Figure 1", annot: "Drag to try", try: "Try it", title: "Light through the air", body: "Slide from red to blue. The shorter the wave, the more of it the air scatters.", btn: "Play", quiet: "Reset" },
      { name: "Sky", job: "real data", p: "#B6DFE6", pi: "#19717D",
        tag: "Table 1", annot: "5 rows", try: "From your sheet", title: "My budget", body: "Food, travel, fun, books and the gym, the budget against what was spent.", btn: "Make a chart" },
      { name: "Green", job: "something to do", p: "#148F48", pi: "#007839",
        tag: "Exercise", annot: "1 of 3", try: "Your turn", title: "Fill the gap", body: "Binary search halves the ______ you’re still searching.", btn: "Check", quiet: "Hint" },
      { name: "Navy", job: "code to run", p: "#22344E", pi: "#3A62A8",
        tag: "Code", annot: "Java", try: "Run it", title: "Trace the loop", body: "int x = 32; while (x > 1) x = x / 2; Watch x halve until the test comes out false.", btn: "Run" },
      { name: "Marigold", job: "something to watch", p: "#F8A81B", pi: "#8D5C00",
        tag: "Key idea", annot: "", try: "Watch", title: "The test runs first", body: "The test runs before every pass, including the last one, which stops the loop.", btn: "Got it" },
      { name: "Pink", job: "something to remember", p: "#E86FA0", pi: "#AE3B6E",
        tag: "Check yourself", annot: "2 of 4", try: "Remember", title: "Choose the polite reply", body: "Someone holds a door for you in Mexico City. What do you say?", btn: "Check" },
      { name: "Teal", job: "a worked case", p: "#46B4A6", pi: "#00756A",
        tag: "Worked example", annot: "10 steps", try: "Step by step", title: "1,000 names, 10 halvings", body: "1,000, then 500, 250, 125, 63, 32, 16, 8, 4, 2, and 1 is left.", btn: "Next step", quiet: "Show all" },
    ];
    const el = $(".bk-block", fig), room = $(".bk-room", fig), range = $(".bk-w input", fig), px = $(".bk-px", fig), say = $(".bk-say", fig);
    let fam = FAMILIES[2];

    function draw() {
      const f = fam;
      el.style.setProperty("--p", f.p);
      el.style.setProperty("--pi", f.pi);
      el.style.setProperty("--w", `${range.value}px`);
      el.innerHTML =
        `<div class="bk-app"><span class="bk-tile" aria-hidden="true"></span><span class="bk-tag">${f.tag}</span>${f.annot ? `<span class="bk-annot">${f.annot}</span>` : ""}</div>` +
        `<div class="bk-panel"><span class="bk-m bk-m-p"></span><div class="bk-sheet"><span class="bk-m bk-m-s"></span>` +
        `<p class="bk-try">${f.try}</p><p class="bk-title">${f.title}</p><p class="bk-body">${f.body}</p>` +
        `<div class="bk-btns"><span class="bk-btn">${f.btn}</span>${f.quiet ? `<span class="bk-btn is-quiet">${f.quiet}</span>` : ""}</div></div></div>`;
      fit();
    }
    // The app thins the frame by a container query on the block's own width; this does the same.
    function fit() {
      const w = Math.round(el.getBoundingClientRect().width);
      if (!w) return;
      const thin = w <= 440;
      el.classList.toggle("is-thin", thin);
      const [pp, pr, sp, sr] = thin ? [8, 18, 16, 12] : [16, 22, 24, 14];
      $(".bk-m-p", el).textContent = `panel ${pp} · r${pr}`;
      $(".bk-m-s", el).textContent = `sheet ${sp} · r${sr}`;
      const clamped = w < +range.value - 1;
      px.textContent = `${w}px`;
      say.innerHTML = `<b>${fam.name}</b> is ${fam.job}. ` + (thin
        ? `At ${w}px, a phone’s column, the colour stays and the frame thins: ${pp} round a sheet of ${sp}, corners ${pr} and ${sr}.`
        : `At ${w}px the panel is ${pp} round a sheet of ${sp}, corners ${pr} and ${sr}, one radius inside the other.`)
        + (clamped ? " This screen is as wide as the block gets here." : "");
    }
    seg($(".bk-pick", fig), FAMILIES.map((f) => f.name), 2, (i) => { fam = FAMILIES[i]; draw(); });
    range.addEventListener("input", () => { el.style.setProperty("--w", `${range.value}px`); fit(); });
    new ResizeObserver(fit).observe(room);
  })();

  /* ================================================================ a score you can check */
  (function score() {
    const fig = $("#fig-score");
    if (!fig) return;
    // chrome.tsx: errors weigh most, style ideas a little, both per hundred words; none under 30.
    const writingScore = (words, fixes, ideas) => {
      if (words < 30) return null;
      const per = 100 / Math.max(words, 100);
      return Math.max(10, Math.round(100 - 14 * fixes * per - 4 * ideas * per));
    };
    const tone = (n) => (n >= 90 ? "good" : n >= 70 ? "fair" : "low");
    const DOT = { good: "#148F48", fair: "#F8A81B", low: "#E4492A", off: "#A9B0BD" };
    const minutes = (w, perMinute) => { const m = w / perMinute; return m < 1 ? "under a minute" : `${Math.round(m)} min`; };
    const f1 = (n) => (Math.round(n * 10) / 10).toString();

    const inW = $('input[data-ws="words"]', fig), inF = $('input[data-ws="fixes"]', fig), inI = $('input[data-ws="ideas"]', fig);
    const num = $(".ws-num b", fig), out = $(".ws-out", fig), bar = $(".ws-track i", fig), times = $(".ws-times", fig), say = $(".ws-say", fig);
    const accept = $('button[data-ws="accept"]', fig), essay = $('button[data-ws="essay"]', fig);

    function draw() {
      const w = +inW.value, fx = +inF.value, id = +inI.value;
      $(".ws-w", fig).textContent = w;
      $(".ws-f", fig).textContent = fx;
      $(".ws-i", fig).textContent = id;
      const s = writingScore(w, fx, id);
      const t = s === null ? "off" : tone(s);
      out.style.setProperty("--d", DOT[t]);
      num.textContent = s === null ? "\u00a0" : String(s);
      bar.style.width = s === null ? "0" : `${s}%`;
      times.textContent = `Reading time ${minutes(w, 230)} · Speaking time ${minutes(w, 140)}`;
      accept.disabled = fx === 0;
      accept.textContent = w === 45 && fx === 3 && id === 0 ? "Accept “took”" : "Accept a fix";
      if (s === null) {
        say.innerHTML = `Under 30 words there’s no score, just the app’s own line: “Write a little more and chalk scores it.”`;
        return;
      }
      const per = 100 / Math.max(w, 100);
      const each = (k) => f1(k * per);
      const lost = 14 * fx * per + 4 * id * per;
      const sum = fx || id
        ? `${fx ? `${fx} error${fx === 1 ? "" : "s"} at ${each(14)}` : ""}${fx && id ? " and " : ""}${id ? `${id} idea${id === 1 ? "" : "s"} at ${each(4)}` : ""} take ${f1(lost)} off 100`
        : "Nothing to fix. Lovely.";
      const scale = w <= 100
        ? `Up to 100 words, an error costs 14 and an idea 4.`
        : `At ${w} words, an error costs ${each(14)} and an idea ${each(4)}.`;
      say.innerHTML = `${scale} ${fx || id ? `${sum}${s === 10 && 100 - lost < 10 ? ", and the score stops at 10" : ""}.` : sum} <b>${s}, ${t}.</b>`;
    }
    [inW, inF, inI].forEach((i) => i.addEventListener("input", draw));
    essay.addEventListener("click", () => { inW.value = 45; inF.value = 3; inI.value = 0; draw(); });
    accept.addEventListener("click", () => { if (+inF.value > 0) { inF.value = +inF.value - 1; draw(); } });
    draw();
  })();
})();
