/*
 * chalk case study, Mac: the notch on chalk's own springs and sizes, and the rule that marks less each time.
 */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NIB_D = "M3 2 L3 19 Q3 20.5 4.4 19.6 L8 16.6 L11 23.4 Q11.6 24.8 12.9 24.2 L14.6 23.4 Q15.9 22.8 15.3 21.5 L12.2 15 L16.4 14.6 Q18 14.4 16.9 13.2 L4.9 1.4 Q3 -0.4 3 2 Z";
  const NIB = `<svg viewBox="0 0 22 26" aria-hidden="true"><path d="${NIB_D}" fill="#29A383" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/><circle cx="5.3" cy="7.6" r="1.05" fill="#fff"/><circle cx="8.9" cy="7.6" r="1.05" fill="#fff"/><path d="M5.5 10.9 Q7.1 12.3 8.7 10.9" stroke="#fff" stroke-width="1.1" stroke-linecap="round" fill="none"/></svg>`;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const f1 = (n) => (Math.round(n * 10) / 10).toFixed(1);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const wait = (ms) => new Promise((r) => setTimeout(r, reduce ? 0 : ms));

  /* ------------------------------------------------------------------ the notch ------------------------------------------------------------------ */
  (function notch() {
    const fig = document.getElementById("fig-notch");
    if (!fig) return;
    const stageBox = fig.querySelector(".nt-stage");
    const screen = fig.querySelector(".nt-screen");
    const path = fig.querySelector(".nt-shape path");
    const cut = fig.querySelector(".nt-cut path");
    const content = fig.querySelector(".nt-content");
    const compact = fig.querySelector(".nt-compact");
    const card = fig.querySelector(".nt-card");
    const face = fig.querySelector(".nt-face");
    const words = fig.querySelector(".nt-words");
    const num = fig.querySelector(".nt-num");
    const ring = fig.querySelector(".nt-ring");
    const nib = fig.querySelector(".nt-nib");
    const holdBtn = fig.querySelector("[data-nt-hold]");
    const nextBtn = fig.querySelector("[data-nt-next]");
    const bounceBtn = fig.querySelector("[data-nt-bounce]");
    const sizeOut = fig.querySelector("[data-nt-size]");
    const stateOut = fig.querySelector("[data-nt-state]");
    const notesBtn = fig.querySelector("[data-nt-notes]");
    const notesBox = fig.querySelector("[data-nt-box]");
    nib.innerHTML = NIB;

    /* chalk's notch, from its design file. */
    const SW = 640, CX = SW / 2;
    const REST = { w: 209, h: 37 }, COMPACT = { w: 425, h: 37 }, OPEN = { w: 560, h: 147 };
    const TOP_R = 6, BOTTOM_R = 14, OPEN_TOP_R = 16, OPEN_BOTTOM_R = 40;
    /* Its springs: stiff and a little loose on the way out, critically damped on the way in. */
    const W_K = 330, H_K = 265, OPEN_D = { w: 22, h: 21 }, CLOSE_D = { w: 38, h: 34 };
    const GATE = 0.4, SETTLED_PX = 0.5, SETTLED_V = 1.4, DT_MAX = 0.032;

    let w = REST.w, h = REST.h, vw = 0, vh = 0, goal = { ...REST }, from = { ...REST }, opening = true, bouncy = false;
    let raf = 0, last = 0, phase = "rest", run = 0, minH = REST.h;

    function shapePath(bw, bh) {
      const open = clamp((bh - REST.h) / (OPEN.h - REST.h), 0, 1);
      let t = TOP_R + (OPEN_TOP_R - TOP_R) * open, b = BOTTOM_R + (OPEN_BOTTOM_R - BOTTOM_R) * open;
      t = Math.min(t, bw / 4, bh); b = Math.min(b, bw / 2 - t, bh);
      const dw = bw + 2 * t, x = CX - dw / 2;
      return `M${f1(x)} 0 Q${f1(x + t)} 0 ${f1(x + t)} ${f1(t)} L${f1(x + t)} ${f1(bh - b)} Q${f1(x + t)} ${f1(bh)} ${f1(x + t + b)} ${f1(bh)} L${f1(x + dw - t - b)} ${f1(bh)} Q${f1(x + dw - t)} ${f1(bh)} ${f1(x + dw - t)} ${f1(bh - b)} L${f1(x + dw - t)} ${f1(t)} Q${f1(x + dw - t)} 0 ${f1(x + dw)} 0 Z`;
    }
    /* The camera cutout, drawn 1px inside the resting shape: it only shows if the shape dips inside it. */
    cut.setAttribute("d", shapePath(REST.w - 2, REST.h - 1));

    function paint() {
      path.setAttribute("d", shapePath(w, h));
      const r = clamp((h - REST.h) / (OPEN.h - REST.h), 0, 1);
      /* What is inside grows in with the shape: from 0.94 and 14px up, fading in late on the way out and early on the way in. */
      const op = opening ? clamp((r - 0.35) / 0.45, 0, 1) : clamp((r - 0.5) / 0.35, 0, 1);
      content.style.opacity = String(op);
      content.style.transform = reduce ? "none" : `translateY(${f1(-(1 - r) * 14)}px) scale(${(0.94 + 0.06 * r).toFixed(4)})`;
      const cOn = phase === "hover" ? clamp((w - REST.w) / (COMPACT.w - REST.w), 0, 1) : 0;
      compact.style.opacity = String(h < REST.h + 4 ? cOn : 0);
      sizeOut.textContent = `${Math.round(w)} × ${Math.round(h)}`;
    }

    function setGoal(g) {
      from = { w, h };
      opening = g.h > h + 0.5 || (Math.abs(g.h - h) <= 0.5 && g.w >= w);
      goal = { ...g };
      minH = h;
      cancelAnimationFrame(raf);
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }

    function tick(now) {
      const dt = Math.min(DT_MAX, (now - last) / 1000); last = now;
      const D = opening ? OPEN_D : (bouncy ? OPEN_D : CLOSE_D);
      const wp = Math.abs(goal.w - from.w) < 1 ? 1 : (w - from.w) / (goal.w - from.w);
      const hp = Math.abs(goal.h - from.h) < 1 ? 1 : (h - from.h) / (goal.h - from.h);
      /* Opening, the height waits until the width is 40% of the way; closing, the width waits on the height. */
      const tw = !opening && hp < 1 - GATE ? from.w : goal.w;
      const th = opening && wp < GATE ? from.h : goal.h;
      const aw = W_K * (tw - w) - D.w * vw; vw += aw * dt; w += vw * dt;
      const ah = H_K * (th - h) - D.h * vh; vh += ah * dt; h += vh * dt;
      minH = Math.min(minH, h);
      const done = Math.abs(goal.w - w) < SETTLED_PX && Math.abs(goal.h - h) < SETTLED_PX && Math.abs(vw) < SETTLED_V && Math.abs(vh) < SETTLED_V;
      if (done) { w = goal.w; h = goal.h; vw = vh = 0; }
      paint();
      if (!done) raf = requestAnimationFrame(tick);
      else if (!opening && goal.h === REST.h && phase === "closing") {
        phase = "rest";
        stateOut.textContent = bouncy && minH < REST.h - 0.5
          ? `Back at rest. On the opening’s springs it dipped to ${f1(minH)}px, inside the cutout, before settling.`
          : "Back at rest, the size of the camera cutout. It never dips inside it.";
      }
    }

    /* The face: 56 wide while it talks, 32 once it points, when it steps back onto the nib. */
    const FACES = {
      listen: '<circle cx="14" cy="10" r="4.6"/><circle cx="42" cy="10" r="4.6"/><circle cx="28" cy="20" r="3.6" fill="none" stroke="#fff" stroke-width="2.6"/>',
      think: '<circle cx="14" cy="10" r="4.6"/><circle cx="42" cy="10" r="4.6"/><path d="M22 21 H34" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
      answer: '<circle cx="14" cy="10" r="4.6"/><circle cx="42" cy="10" r="4.6"/><path d="M21 17 Q28 23.5 35 17" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
    };
    const setFace = (k, small) => { face.innerHTML = `<svg viewBox="0 0 56 28" fill="#fff">${FACES[k]}</svg>`; face.classList.toggle("is-small", !!small); };

    function setLine(html, cross) {
      const a = words.querySelector(".nt-a");
      if (!a) return;
      if (cross && !reduce) {
        a.classList.add("is-out");
        setTimeout(() => { a.innerHTML = html; a.classList.remove("is-out"); }, 130);
      } else a.innerHTML = html;
    }

    function setNum(n, of) {
      if (!n) { num.innerHTML = ""; return; }
      num.innerHTML = `<b>${n}</b><small>/${of}</small>`;
      if (!reduce) { num.classList.remove("is-bump"); void num.offsetWidth; num.classList.add("is-bump"); }
    }

    /* The pointer and its ring, on the real bounds of the control in the window below. */
    let at = { x: 0.62, y: 0.78 };
    function flyTo(el) {
      return new Promise((done) => {
        const sr = screen.getBoundingClientRect(), tr = el.getBoundingClientRect();
        const s = sr.width / SW;
        const to = { x: (tr.left + tr.width * 0.55 - sr.left) / sr.width, y: (tr.top + tr.height + 4 - sr.top) / sr.height };
        const a = { ...at }, dx = to.x - a.x, dy = to.y - a.y;
        const lift = Math.min(0.18, Math.hypot(dx, dy * (sr.height / sr.width)) * 0.42);
        const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) + Math.sin(Math.min(1, t) * Math.PI) * 0.03;
        const t0 = performance.now();
        nib.style.opacity = "1";
        const go = (now) => {
          const t = reduce ? 1 : Math.min(1, (now - t0) / 720);
          const x = a.x + dx * ease(t), y = a.y + dy * ease(t) - Math.sin(t * Math.PI) * lift;
          nib.style.transform = `translate(${f1((x * sr.width) / s - 3)}px, ${f1((y * sr.height) / s - 2)}px) scale(${(1 + Math.sin(t * Math.PI) * 0.28).toFixed(3)})`;
          if (t < 1) requestAnimationFrame(go); else { at = to; done(); }
        };
        requestAnimationFrame(go);
      });
    }
    function ringOn(el, tag, box) {
      const sr = screen.getBoundingClientRect(), tr = el.getBoundingClientRect(), s = sr.width / SW, pad = box ? 4 : 6;
      Object.assign(ring.style, { left: `${(tr.left - sr.left) / s - pad}px`, top: `${(tr.top - sr.top) / s - pad}px`, width: `${tr.width / s + pad * 2}px`, height: `${tr.height / s + pad * 2}px` });
      ring.classList.toggle("is-box", !!box);
      ring.querySelector(".nt-tag").textContent = tag;
      ring.classList.remove("is-on"); void ring.offsetWidth; ring.classList.add("is-on");
    }
    const ringOff = () => ring.classList.remove("is-on");

    let holding = false, heard = false;
    async function listen() {
      const my = ++run;
      phase = "listen";
      notesBox.hidden = true; ringOff(); nib.style.opacity = "0"; at = { x: 0.62, y: 0.78 };
      nextBtn.disabled = true; nextBtn.textContent = "Press Notes";
      setFace("listen"); setNum(0); words.innerHTML = '<span class="nt-a is-mute">one moment…</span>';
      setGoal(OPEN);
      stateOut.textContent = "Listening, at 560 × 147. It will not change size again until you are done.";
      await wait(380); if (my !== run) return;
      words.innerHTML = '<span class="nt-a is-mute">listening…</span>';
      await wait(260); if (my !== run) return;
      const q = "How do I add speaker notes?".split(" ");
      words.innerHTML = '<span class="nt-a"></span>';
      const a = words.querySelector(".nt-a");
      for (let i = 0; i < q.length; i++) {
        if (my !== run) return;
        a.insertAdjacentHTML("beforeend", `${i ? " " : ""}<span class="nt-w">${esc(q[i])}</span>`);
        await wait(holding ? 240 : 90);
      }
      heard = true;
      if (!holding) think(my);
    }
    async function think(my) {
      if (my !== run) return;
      phase = "think";
      setFace("think");
      words.innerHTML = `<span class="nt-q">“How do I add speaker notes?”</span><span class="nt-a is-mute">looking…</span>`;
      stateOut.textContent = "Reading the screen. Still 560 × 147: a whole turn passes with no re-spring.";
      await wait(1100); if (my !== run) return;
      phase = "answer";
      setFace("answer", true);
      words.innerHTML = `<span class="nt-q">How do I add speaker notes?</span><span class="nt-a"></span>`;
      setLine("It’s Notes, top right. Press it.");
      setNum(1, 2);
      stateOut.textContent = "Answering. The face shrinks from 56 to 32 and steps back onto the pointer.";
      await flyTo(notesBtn); if (my !== run) return;
      ringOn(notesBtn, "Notes");
      nextBtn.disabled = false;
    }
    async function next() {
      const my = run;
      if (phase === "answer") {
        phase = "answer2";
        notesBox.hidden = false;
        ringOff();
        setLine("Now type what you’ll say, right here.", true);
        setNum(2, 2);
        nextBtn.textContent = "Done";
        stateOut.textContent = "Step 2. The words cross over in 260ms and the numeral bumps; the notch stays put.";
        await flyTo(notesBox); if (my !== run) return;
        ringOn(notesBox, "here", true);
      } else if (phase === "answer2") {
        run++;
        phase = "closing";
        ringOff(); nib.style.opacity = "0";
        nextBtn.disabled = true; nextBtn.textContent = "Press Notes";
        setGoal(REST);
        stateOut.textContent = bouncy ? "Closing on the opening’s springs…" : "Closing, critically damped…";
      }
    }

    const down = (e) => {
      if (e) e.preventDefault();
      if (holding) return;
      holding = true; heard = false;
      holdBtn.setAttribute("aria-pressed", "true");
      listen();
    };
    const up = () => {
      if (!holding) return;
      holding = false;
      holdBtn.setAttribute("aria-pressed", "false");
      if (heard) think(run);
    };
    holdBtn.addEventListener("pointerdown", down);
    holdBtn.addEventListener("pointerup", up);
    holdBtn.addEventListener("pointerleave", up);
    holdBtn.addEventListener("pointercancel", up);
    holdBtn.addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) down(e); });
    holdBtn.addEventListener("keyup", (e) => { if (e.key === " " || e.key === "Enter") up(); });
    holdBtn.addEventListener("contextmenu", (e) => e.preventDefault());
    nextBtn.addEventListener("click", next);
    notesBtn.addEventListener("click", () => { if (phase === "answer") next(); });
    bounceBtn.addEventListener("click", () => { bouncy = !bouncy; bounceBtn.setAttribute("aria-pressed", String(bouncy)); });

    /* Hovering the top of the screen offers the shortcut, at 425 × 37. */
    screen.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse" || phase !== "rest") return;
      phase = "hover"; setGoal(COMPACT); stateOut.textContent = "Hovered: it widens to 425 × 37 and offers the shortcut.";
    });
    screen.addEventListener("pointerleave", (e) => {
      if (phase !== "hover") return;
      phase = "closing"; setGoal(REST);
    });

    /* The stage is drawn at real size and scaled to fit the column. */
    const fit = () => {
      const s = Math.min(1, stageBox.clientWidth / SW);
      screen.style.transform = `scale(${s})`;
      stageBox.style.height = `${Math.round(screen.offsetHeight * s)}px`;
    };
    new ResizeObserver(fit).observe(stageBox);
    setFace("listen");
    paint();
  })();

  /* ------------------------------------------------------------------ teach, then fade ------------------------------------------------------------------ */
  (function fade() {
    const fig = document.getElementById("fig-fade");
    if (!fig) return;
    const steps = [...fig.querySelectorAll(".fd-step")];
    const out = fig.querySelector("[data-fd-out]");
    const rule = fig.querySelector("[data-fd-rule]");
    let times = 0, phrase = 0;
    const PHRASES = ["How do I turn this into a chart?", "Walk me through it step by step."];
    /* chalk's rule, as it is in code: what it marks is decided by how often you have done this task. */
    const helpFor = (n) => (n >= 2 ? "check" : n === 1 ? "goal" : "guide");
    const markedFor = (fade, n) => (fade === "check" ? 0 : fade === "goal" ? Math.min(1, n) : n);
    const asksForAll = (s) => /\b(?:walk me through|step by step|show me (?:again|how|every step)|all the steps|again from the start|remind me how)\b/i.test(s);

    function render() {
      const whole = asksForAll(PHRASES[phrase]);
      const fd = whole ? "guide" : helpFor(times);
      const n = markedFor(fd, steps.length);
      steps.forEach((el, i) => {
        const on = i < n;
        el.classList.toggle("is-marked", on);
        el.querySelector(".fd-what").textContent = on ? "Marked. It waits for you, then checks." : fd === "check" ? "Not marked. It watches." : "Not marked.";
      });
      const said = {
        guide: "It names each step, marks it, waits for you and checks the screen before the next.",
        goal: "It names the goal, marks the first step, and leaves the rest to you.",
        check: "It names the goal and marks nothing. When you’re done, it checks the result.",
      }[fd];
      out.innerHTML = `<b>${n} of ${steps.length} steps marked.</b> ${said}`;
      rule.textContent = whole
        ? "“Walk me through it” always gets the whole route. Fading is a default, never a refusal."
        : times === 0 ? "The first time, every step." : times === 1 ? "The second time, the goal and the first step." : "From the third time, nothing marked.";
    }
    fig.querySelectorAll("[data-fd-times]").forEach((b, i, all) => b.addEventListener("click", () => {
      times = Number(b.dataset.fdTimes); all.forEach((x) => x.setAttribute("aria-checked", String(x === b))); render();
    }));
    fig.querySelectorAll("[data-fd-say]").forEach((b, i, all) => b.addEventListener("click", () => {
      phrase = Number(b.dataset.fdSay); all.forEach((x) => x.setAttribute("aria-checked", String(x === b))); render();
    }));
    render();
  })();
})();
