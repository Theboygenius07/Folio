/*
 * chalk case study, Motion: two live figures built on chalk's own timing.
 * The schedule figure runs the drawn board's pacing rules; the flight figure runs the pointer's flight.
 */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NIB_D = "M3 2 L3 19 Q3 20.5 4.4 19.6 L8 16.6 L11 23.4 Q11.6 24.8 12.9 24.2 L14.6 23.4 Q15.9 22.8 15.3 21.5 L12.2 15 L16.4 14.6 Q18 14.4 16.9 13.2 L4.9 1.4 Q3 -0.4 3 2 Z";
  const NIB = `<path d="${NIB_D}" fill="#29A383" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/><circle cx="5.3" cy="7.6" r="1.05" fill="#fff"/><circle cx="8.9" cy="7.6" r="1.05" fill="#fff"/><path d="M5.5 10.9 Q7.1 12.3 8.7 10.9" stroke="#fff" stroke-width="1.1" stroke-linecap="round" fill="none"/>`;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const f1 = (n) => (Math.round(n * 10) / 10).toFixed(1);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  /* chalk's board colours on a light page. */
  const BOARD = { ink: "#29A383", label: "#1B6E58", write: "#3A62A8", accent: "#C98200", soft: "#8A8BCB" };

  /* ------------------------------------------------------------------ the schedule ------------------------------------------------------------------ */
  (function schedule() {
    const fig = document.getElementById("fig-sched");
    if (!fig) return;
    const svg = fig.querySelector(".sc-svg");
    const sayEl = fig.querySelector(".sc-say");
    const tl = fig.querySelector(".sc-tl");
    const scrub = fig.querySelector("[data-sc-scrub]");
    const tOut = fig.querySelector("[data-sc-t]");
    const pace = fig.querySelector("[data-sc-pace]");
    const paceOut = fig.querySelector("[data-sc-wpm]");
    const playBtn = fig.querySelector("[data-sc-play]");
    const facts = fig.querySelector("[data-sc-facts]");

    /* The lesson: 5 steps, each a sentence and what is drawn while it is said. */
    const STEPS = [
      { say: "Start with side AB. It’s 5 long.", marks: [["stroke", "AB"], ["label", "lAB"]] },
      { say: "At B, turn 60 degrees and draw BC, 7 long.", marks: [["stroke", "arcB"], ["stroke", "BC"], ["label", "lB"], ["label", "lBC"]] },
      { say: "Join A to C. That’s the side we want.", marks: [["stroke", "AC"], ["label", "lAC"]] },
      { say: "Cosine rule.", marks: [["write", 0]] },
      { say: "So AC is about 6.24.", marks: [["write", 1]] },
    ];
    const WORK = ["AC² = 25 + 49 − 70·cos 60°", "AC = √39 ≈ 6.24"];

    /* chalk's constants, from the drawn board. */
    const SPEED = 0.7, STROKE_MIN = 160, STROKE_MAX = 900, STROKE_GAP = 40;
    const LABEL_MS = 280, LABEL_GAP = 110;
    const CHAR_MS = 32, WRITE_MIN = 560, WRITE_MAX = 1800;
    const BOX_AFTER = 250, BOX_MS = 750;

    let narrow = false, W = 0, H = 0, geo = null, plan = null, t = 0, raf = 0, playing = false;

    /* The hand: a wobble that is nothing at the ends and at most 1.4px, as chalk draws it. */
    function wobbly(pts, seed) {
      const segs = [];
      let total = 0;
      for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(l); total += l; }
      const amp = Math.min(1.4, total / 70);
      const out = [];
      let s = 0;
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], l = segs[i - 1];
        const nx = -(y1 - y0) / (l || 1), ny = (x1 - x0) / (l || 1);
        const n = Math.max(1, Math.ceil(l / 6));
        for (let j = i === 1 ? 0 : 1; j <= n; j++) {
          const k = j / n, ss = s + l * k;
          const w = amp * Math.sin(Math.PI * ss / total) * (0.65 * Math.sin(ss / 34 + seed * 2.3) + 0.35 * Math.sin(ss / 13 + seed * 5.1));
          out.push([x0 + (x1 - x0) * k + nx * w, y0 + (y1 - y0) * k + ny * w]);
        }
        s += l;
      }
      return "M" + out.map((p) => `${f1(p[0])} ${f1(p[1])}`).join(" L");
    }

    function layout() {
      narrow = fig.clientWidth < 620;
      W = narrow ? 340 : 680; H = narrow ? 400 : 260;
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      const k = narrow ? 38 : 40;
      const B = narrow ? [36, 196] : [30, 214];
      const P = (x, y) => [B[0] + x * k, B[1] - y * k];
      const A = P(2.5, 5 * Math.sin(Math.PI / 3)), C = P(7, 0);
      const arc = [];
      for (let i = 0; i <= 12; i++) { const a = (Math.PI / 3) * (i / 12); arc.push([B[0] + 30 * Math.cos(a), B[1] - 30 * Math.sin(a)]); }
      const lines = { AB: [B, A], BC: [B, C], AC: [A, C], arcB: arc };
      const strokes = {};
      Object.entries(lines).forEach(([id, pts], i) => {
        const d = id === "arcB" ? "M" + pts.map((p) => `${f1(p[0])} ${f1(p[1])}`).join(" L") : wobbly(pts, i + 1);
        strokes[id] = { d };
      });
      const labels = {
        lAB: { x: (B[0] + A[0]) / 2 - 16, y: (B[1] + A[1]) / 2 + 2, text: "5", color: BOARD.label },
        lBC: { x: (B[0] + C[0]) / 2, y: B[1] + 26, text: "7", color: BOARD.label },
        lB: { x: B[0] + 44, y: B[1] - 12, text: "60°", color: BOARD.accent },
        lAC: { x: (A[0] + C[0]) / 2 + 14, y: (A[1] + C[1]) / 2 - 8, text: "AC", color: BOARD.label },
      };
      const pts = { A: [A[0] - 4, A[1] - 10], B: [B[0] - 18, B[1] + 6], C: [C[0] + 8, C[1] + 6] };
      const work = narrow
        ? [{ x: 20, y: 268 }, { x: 20, y: 318 }]
        : [{ x: 360, y: 92 }, { x: 360, y: 146 }];
      geo = { strokes, labels, pts, work };
      draw();
    }

    function draw() {
      const g = geo;
      let s = "";
      s += Object.entries(g.pts).map(([n, p]) => `<text class="sc-pt" x="${f1(p[0])}" y="${f1(p[1])}">${n}</text>`).join("");
      s += Object.entries(g.strokes).map(([id, st]) => `<path class="sc-st" data-id="${id}" d="${st.d}" stroke="${id === "arcB" ? BOARD.accent : BOARD.ink}" pathLength="1"/>`).join("");
      s += Object.entries(g.labels).map(([id, l]) => `<text class="sc-lb" data-id="${id}" x="${f1(l.x)}" y="${f1(l.y)}" fill="${l.color}">${esc(l.text)}</text>`).join("");
      s += WORK.map((w, i) => `<clipPath id="sc-w${i}"><rect x="${g.work[i].x - 4}" y="${g.work[i].y - 34}" width="0" height="48"/></clipPath><text class="sc-wr" data-i="${i}" clip-path="url(#sc-w${i})" x="${g.work[i].x}" y="${g.work[i].y}" fill="${BOARD.write}">${esc(w)}</text>`).join("");
      s += `<rect class="sc-box" pathLength="1" rx="10" stroke="${BOARD.accent}"/>`;
      s += `<g class="sc-nib"><g transform="translate(-3 -2)">${NIB}</g></g>`;
      svg.innerHTML = s;
      /* Measure the working lines once they exist, so the clip uncovers exactly the written width. */
      svg.querySelectorAll(".sc-wr").forEach((el) => { el.dataset.w = el.getComputedTextLength(); });
      const last = svg.querySelector('.sc-wr[data-i="1"]');
      const box = svg.querySelector(".sc-box");
      if (last) {
        const bb = last.getBBox();
        const answer = "6.24";
        const full = Number(last.dataset.w), tail = full * (answer.length / WORK[1].length) * 1.15;
        box.setAttribute("x", f1(bb.x + full - tail - 8)); box.setAttribute("y", f1(bb.y - 4));
        box.setAttribute("width", f1(tail + 16)); box.setAttribute("height", f1(bb.height + 8));
      }
      /* Stroke lengths, in real pixels at this size, set each stroke's time. */
      Object.keys(geo.strokes).forEach((id) => { geo.strokes[id].len = svg.querySelector(`.sc-st[data-id="${id}"]`).getTotalLength(); });
      makePlan();
    }

    /* The plan is a pure function of the steps and when each sentence begins: re-run it and nothing drawn restarts. */
    function makePlan() {
      const wpm = Number(pace.value);
      paceOut.textContent = `${wpm} words a minute`;
      const items = [], sentences = [], steps = [];
      let at = 0, prevEnd = 0, waits = [];
      STEPS.forEach((st, i) => {
        const words = st.say.split(/\s+/).length;
        const dur = (words / wpm) * 60000;
        sentences.push({ i, start: at, end: at + dur, words: st.say.split(/\s+/) });
        const start = Math.max(at, prevEnd);
        waits.push(start - at);
        let c = start, labelAt = null, labels = 0;
        st.marks.forEach(([kind, id]) => {
          if (kind === "stroke") {
            const d = clamp(geo.strokes[id].len / SPEED, STROKE_MIN, STROKE_MAX);
            items.push({ kind, id, step: i, start: c, end: c + d }); c += d + STROKE_GAP;
          } else if (kind === "label") {
            if (labelAt === null) labelAt = c;
            const s0 = labelAt + labels * LABEL_GAP;
            items.push({ kind, id, step: i, start: s0, end: s0 + LABEL_MS }); labels++;
          } else {
            const d = clamp(WORK[id].length * CHAR_MS, WRITE_MIN, WRITE_MAX);
            items.push({ kind, id, step: i, start: c, end: c + d }); c += d;
          }
        });
        const end = Math.max(c, ...items.filter((x) => x.step === i).map((x) => x.end));
        steps.push({ i, start, end });
        prevEnd = end;
        at += dur;
      });
      const explained = Math.max(at, prevEnd);
      items.push({ kind: "box", step: STEPS.length - 1, start: explained + BOX_AFTER, end: explained + BOX_AFTER + BOX_MS });
      const total = explained + BOX_AFTER + BOX_MS + 300;
      plan = { items, sentences, steps, total, waits, explained };
      scrub.max = String(Math.round(total));
      t = Math.min(t, total);
      timeline();
      render();
      const late = waits.map((w, i) => ({ w, i })).filter((x) => x.i > 0 && x.w > 1);
      facts.innerHTML = `The explanation is done at <b>${f1(explained / 1000)} s</b>, and the answer is boxed 250ms later. ` + (late.length
        ? late.map((x) => `Step ${x.i + 1} waited <b>${Math.round(x.w)} ms</b> for step ${x.i} to finish.`).join(" ")
        : "Every step waited for its own sentence; no drawing ran past the voice.");
    }

    function timeline() {
      const p = plan;
      const pct = (v) => `${(v / p.total) * 100}%`;
      const bar = (it, cls) => `<i class="sc-bar ${cls}" style="left:${pct(it.start)};width:${pct(Math.max(30, it.end - it.start))}"></i>`;
      const rows = [
        ["Voice", p.sentences.map((s) => `<i class="sc-bar is-say" style="left:${pct(s.start)};width:${pct(s.end - s.start)}"><span>${s.i + 1}</span></i>`).join("")],
        ["Strokes", p.items.filter((x) => x.kind === "stroke").map((x) => bar(x, "is-stroke")).join("")],
        ["Labels", p.items.filter((x) => x.kind === "label").map((x) => bar(x, "is-label")).join("")],
        ["Working", p.items.filter((x) => x.kind === "write" || x.kind === "box").map((x) => bar(x, x.kind === "box" ? "is-box" : "is-write")).join("")],
      ];
      tl.innerHTML = rows.map(([name, bars]) => `<div class="sc-row"><span class="sc-name">${name}</span><div class="sc-lane">${bars}</div></div>`).join("") +
        `<div class="sc-row sc-axis"><span class="sc-name"></span><div class="sc-lane">${Array.from({ length: Math.floor(p.total / 1000) + 1 }, (_, s) => `<b style="left:${pct(s * 1000)}">${s}s</b>`).join("")}<i class="sc-head"></i></div></div>`;
    }

    function render() {
      const p = plan;
      const prog = (it) => clamp((t - it.start) / (it.end - it.start), 0, 1);
      let tip = null;
      p.items.forEach((it) => {
        const k = prog(it);
        if (it.kind === "stroke") {
          const el = svg.querySelector(`.sc-st[data-id="${it.id}"]`);
          el.style.strokeDashoffset = String(1 - k);
          if (k > 0 && k < 1) { const pt = el.getPointAtLength(el.getTotalLength() * k); tip = [pt.x, pt.y]; }
        } else if (it.kind === "label") {
          svg.querySelector(`.sc-lb[data-id="${it.id}"]`).style.opacity = String(k);
        } else if (it.kind === "write") {
          const tx = svg.querySelector(`.sc-wr[data-i="${it.id}"]`);
          const w = Number(tx.dataset.w) * k;
          svg.querySelector(`#sc-w${it.id} rect`).setAttribute("width", f1(w + (k > 0 ? 6 : 0)));
          if (k > 0 && k < 1) tip = [Number(tx.getAttribute("x")) + w, Number(tx.getAttribute("y")) - 6];
        } else if (it.kind === "box") {
          svg.querySelector(".sc-box").style.strokeDashoffset = String(1 - k);
        }
      });
      const nib = svg.querySelector(".sc-nib");
      if (tip) { nib.setAttribute("transform", `translate(${f1(tip[0])} ${f1(tip[1])})`); nib.style.opacity = "1"; }
      else nib.style.opacity = t > 0 && t < p.explained ? "1" : "0";
      /* The sentence being said, word by word. */
      const s = p.sentences.find((x) => t >= x.start && t < x.end) || (t >= p.sentences.at(-1).end ? p.sentences.at(-1) : null);
      if (s) {
        const lit = t >= s.end ? s.words.length : Math.ceil(((t - s.start) / (s.end - s.start)) * s.words.length);
        sayEl.innerHTML = s.words.map((w, i) => `<span${i < lit ? ' class="is-lit"' : ""}>${esc(w)}</span>`).join(" ");
      } else sayEl.innerHTML = "<span>Press Play.</span>";
      tl.querySelector(".sc-head").style.left = `${(t / p.total) * 100}%`;
      scrub.value = String(Math.round(t));
      tOut.textContent = `${f1(t / 1000)} s`;
    }

    function play() {
      if (reduce) { t = plan.total; render(); return; }
      cancelAnimationFrame(raf);
      if (t >= plan.total - 1) t = 0;
      playing = true; playBtn.textContent = "Pause";
      let last = performance.now();
      const step = (now) => {
        t = Math.min(plan.total, t + (now - last)); last = now;
        render();
        if (t < plan.total && playing) raf = requestAnimationFrame(step);
        else { playing = false; playBtn.textContent = "Play again"; }
      };
      raf = requestAnimationFrame(step);
    }
    playBtn.addEventListener("click", () => {
      if (playing) { playing = false; cancelAnimationFrame(raf); playBtn.textContent = "Play"; return; }
      play();
    });
    scrub.addEventListener("input", () => { playing = false; cancelAnimationFrame(raf); playBtn.textContent = "Play"; t = Number(scrub.value); render(); });
    pace.addEventListener("input", () => { makePlan(); });

    let lastNarrow = null;
    const ro = new ResizeObserver(() => { if (!fig.clientWidth) return; const n = fig.clientWidth < 620; if (n !== lastNarrow) { lastNarrow = n; layout(); } });
    ro.observe(fig);
    if (document.fonts) document.fonts.ready.then(() => { if (geo && fig.clientWidth) draw(); });
    if (reduce) { requestAnimationFrame(() => { if (plan) { t = plan.total; render(); } }); }
  })();

  /* ------------------------------------------------------------------ the pointer's flight ------------------------------------------------------------------ */
  (function flight() {
    const fig = document.getElementById("fig-flight");
    if (!fig) return;
    const screen = fig.querySelector(".fl-screen");
    const trail = fig.querySelector(".fl-trail");
    const nib = fig.querySelector(".fl-nib");
    const ring = fig.querySelector(".fl-ring");
    const facts = fig.querySelector("[data-fl-facts]");
    const modeBtns = [...fig.querySelectorAll("[data-fl-mode]")];
    let mode = "chalk";
    nib.innerHTML = `<svg viewBox="0 0 22 26" aria-hidden="true">${NIB}</svg>`;

    /* chalk's flight: 720ms, an ease with a 3% lead, an arc that rises up to 0.18 of the screen,
       a lean along the path that levels out over the last quarter, and a 1.28 swell at the middle. */
    const DURATION = 720;
    const flightEase = (t) => { const c = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; return c + Math.sin(Math.min(1, t) * Math.PI) * 0.03; };
    const easeStraight = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
    /* The ring is drawn at the hand's pace: 2.4ms a pixel, between 200 and 620ms, slowing as it closes. */
    const ringMs = (len) => Math.max(200, Math.min(620, len * 2.4));
    const closing = (k) => 1 - Math.pow(1 - k, 2.1);

    let at = { x: 0.5, y: 0.62 }, raf = 0;
    const place = (x, y, ang, sc) => {
      const r = screen.getBoundingClientRect();
      nib.style.transform = `translate(${f1(x * r.width - 3)}px, ${f1(y * r.height - 2)}px) rotate(${f1(ang)}deg) scale(${sc.toFixed(3)})`;
    };
    place(at.x, at.y, 0, 1);

    function fly(target) {
      const r = screen.getBoundingClientRect();
      const tr = target.getBoundingClientRect();
      const to = { x: (tr.left + tr.width * 0.62 - r.left) / r.width, y: (tr.top + tr.height * 0.7 - r.top) / r.height };
      const from = { ...at };
      const straight = mode === "straight";
      const aspect = r.height / r.width;
      const dx = to.x - from.x, dy = to.y - from.y;
      const lift = straight ? 0 : Math.min(0.18, Math.hypot(dx, dy * aspect) * 0.42);
      ring.style.opacity = "0";
      ring.querySelector("rect").style.strokeDashoffset = "1";
      trail.innerHTML = "";
      cancelAnimationFrame(raf);
      const dots = [];
      let maxAng = 0, maxBow = 0, prev = null, lastDot = -1, heading = 0;
      const pos = (t) => {
        const e = straight ? easeStraight(t) : flightEase(t);
        const bow = Math.sin(t * Math.PI) * lift;
        return { x: from.x + dx * e, y: from.y + dy * e - bow, bow };
      };
      const t0 = performance.now();
      const frame = (now) => {
        const t = reduce ? 1 : Math.min(1, (now - t0) / DURATION);
        const p = pos(t);
        /* Face the way it is going, from the tangent (this frame against the last), then level out over the last quarter. */
        const last = prev || from;
        const moving = t < 0.98 && Math.hypot(p.x - last.x, p.y - last.y) > 0.0004;
        if (moving) heading = Math.atan2(p.y - last.y, p.x - last.x);
        const level = t > 0.75 ? (t - 0.75) / 0.25 : 0;
        const ang = straight ? 0 : ((heading * 180) / Math.PI) * (1 - level);
        if (!straight) { maxAng = Math.max(maxAng, Math.abs(ang)); maxBow = Math.max(maxBow, p.bow * r.height); }
        prev = { x: p.x, y: p.y };
        const sc = straight ? 1 : 1 + Math.sin(t * Math.PI) * 0.28;
        place(p.x, p.y, ang, sc);
        const ms = t * DURATION;
        if (!reduce && ms - lastDot >= 40) { lastDot = ms; dots.push([p.x * r.width, p.y * r.height]); trail.innerHTML = dots.map((d) => `<circle cx="${f1(d[0])}" cy="${f1(d[1])}" r="2.6"/>`).join(""); }
        if (t < 1) { raf = requestAnimationFrame(frame); return; }
        at = to;
        mark(target, r);
        const dist = Math.hypot(dx * r.width, dy * r.height);
        facts.innerHTML = straight
          ? `A straight line: <b>${Math.round(dist)} px</b> in <b>${DURATION} ms</b>, the same size the whole way, pointing nowhere in particular.`
          : `<b>${Math.round(dist)} px</b> in <b>${DURATION} ms</b>. It rose <b>${Math.round(maxBow)} px</b> above the straight line, turned to face the way it was going, levelled out over the last quarter, and grew to <b>1.28x</b> at the middle.`;
      };
      raf = requestAnimationFrame(frame);
    }

    function mark(target, r) {
      const tr = target.getBoundingClientRect();
      const pad = 6;
      ring.style.left = `${tr.left - r.left - pad}px`; ring.style.top = `${tr.top - r.top - pad}px`;
      ring.style.width = `${tr.width + pad * 2}px`; ring.style.height = `${tr.height + pad * 2}px`;
      ring.style.opacity = "1";
      const rect = ring.querySelector("rect");
      const len = 2 * (tr.width + tr.height + pad * 4);
      const dur = ringMs(len);
      if (reduce) { rect.style.strokeDashoffset = "0"; return; }
      const t0 = performance.now();
      const go = (now) => {
        const k = Math.min(1, (now - t0) / dur);
        rect.style.strokeDashoffset = String(1 - closing(k));
        if (k < 1) raf = requestAnimationFrame(go);
      };
      raf = requestAnimationFrame(go);
    }

    fig.querySelectorAll("[data-fl-go]").forEach((b) => b.addEventListener("click", () => fly(b)));
    modeBtns.forEach((b) => b.addEventListener("click", () => {
      mode = b.dataset.flMode;
      modeBtns.forEach((x) => x.setAttribute("aria-checked", String(x === b)));
    }));
    addEventListener("resize", () => place(at.x, at.y, 0, 1));
  })();
})();
