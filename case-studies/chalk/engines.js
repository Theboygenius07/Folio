/*
 * chalk case study, Engines: how one question goes through chalk, a board as a log, and one engine ported whole.
 */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const f1 = (n) => (Math.round(n * 10) / 10).toFixed(1);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function rng(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  /* A crayon box: a rounded rectangle whose edge wanders a little, the same every time for the same seed. */
  function crayonBox(w, h, seed, r = 14) {
    const R = rng(seed), j = () => (R() - 0.5) * 2.2;
    const p = [[r, 0], [w - r, 0], [w, r], [w, h - r], [w - r, h], [r, h], [0, h - r], [0, r]].map(([x, y]) => [x + j(), y + j()]);
    return `M${f1(p[0][0])} ${f1(p[0][1])} L${f1(p[1][0])} ${f1(p[1][1])} Q${f1(w + j())} ${f1(j())} ${f1(p[2][0])} ${f1(p[2][1])} L${f1(p[3][0])} ${f1(p[3][1])} Q${f1(w + j())} ${f1(h + j())} ${f1(p[4][0])} ${f1(p[4][1])} L${f1(p[5][0])} ${f1(p[5][1])} Q${f1(j())} ${f1(h + j())} ${f1(p[6][0])} ${f1(p[6][1])} L${f1(p[7][0])} ${f1(p[7][1])} Q${f1(j())} ${f1(j())} ${f1(p[0][0])} ${f1(p[0][1])}`;
  }
  const boxOn = (el, seed) => {
    const svg = el.querySelector(":scope > .cb");
    if (!svg) return;
    const draw = () => {
      const w = el.offsetWidth, h = el.offsetHeight;
      svg.setAttribute("viewBox", `-3 -3 ${w + 6} ${h + 6}`);
      svg.innerHTML = `<path d="${crayonBox(w, h, seed)}"/>`;
    };
    draw();
    new ResizeObserver(draw).observe(el);
  };

  /* ------------------------------------------------------------------ one question, all the way through ------------------------------------------------------------------ */
  (function arch() {
    const fig = document.getElementById("fig-arch");
    if (!fig) return;
    const nodes = [...fig.querySelectorAll(".ar-node")];
    const panel = fig.querySelector("[data-ar-panel]");
    const prev = fig.querySelector("[data-ar-prev]");
    const nextB = fig.querySelector("[data-ar-next]");
    const count = fig.querySelector("[data-ar-n]");
    nodes.forEach((n, i) => boxOn(n, 40 + i * 7));

    /* The worked example: a ladder against a wall. Every number below is computed here, not typed. */
    const L = 5, b = 1.5;
    const hgt = Math.sqrt(L * L - b * b);
    const ang = (Math.acos(b / L) * 180) / Math.PI;
    const r2 = (x) => x.toFixed(2);
    const PANELS = [
      `<p class="ar-say">“A 5 m ladder leans against a wall with its foot 1.5 m from the wall. How high up the wall does it reach, and at what angle to the ground?”</p><p class="ar-small">Said out loud, typed, or asked about something you circled.</p>`,
      `<pre class="u-code">figure  right triangle\nsides   ladder 5 m, foot to wall 1.5 m\nfind    height, angle at the ground\nsteps   find the height, find the angle</pre><p class="ar-small">A figure, its givens and what to find. Nothing here says where anything goes.</p>`,
      `<dl class="ar-got"><div><dt>Height</dt><dd>√(5² − 1.5²) = <b>${r2(hgt)} m</b></dd></div><div><dt>Angle</dt><dd>cos⁻¹(1.5 ÷ 5) = <b>${r2(ang)}°</b></dd></div><div><dt>Placed</dt><dd>3 corners, 3 sides, 4 labels, scaled to fit and kept clear of each other</dd></div></dl>`,
      `<ul class="ar-checks"><li class="is-ok"><b>h² = 5² − 1.5²</b><span>${r2(L * L - b * b)} = ${r2(hgt * hgt)}. Written.</span></li><li class="is-ok"><b>A = cos⁻¹(1.5 ÷ 5)</b><span>${r2(ang)}° = ${r2(ang)}°. Written.</span></li><li class="is-no"><b>h = 5 − 1.5</b><span>${r2(L - b)} against ${r2(hgt)}. Never written.</span></li></ul><p class="ar-small">Then every sentence on the finished board is read the way a subject expert would read it.</p>`,
      `<ol class="ar-steps"><li><b>Find the height.</b> The side, then h = ${r2(hgt)} m, drawn while it says so.</li><li><b>Find the angle.</b> The arc at the ground, then A = ${r2(ang)}°, boxed once the explanation is done.</li></ol><p class="ar-small">Each step waits for its sentence to begin, and for the step before it to finish.</p>`,
      `<p class="ar-log">title · open a section · add a block · narrate · add a block · connect · …</p><p class="ar-small">Every part of the lesson is an event, in order. Replay, the video and “continue where I stopped” all read the same log.</p>`,
    ];
    let at = 0;
    function show(i) {
      at = clamp(i, 0, nodes.length - 1);
      nodes.forEach((n, k) => { n.classList.toggle("is-on", k === at); n.classList.toggle("is-past", k < at); n.setAttribute("aria-pressed", String(k === at)); });
      panel.innerHTML = `<p class="ln-title">${esc(nodes[at].querySelector("h4").textContent)}</p>${PANELS[at]}`;
      count.textContent = `${at + 1} of ${nodes.length}`;
      prev.disabled = at === 0; nextB.disabled = at === nodes.length - 1;
    }
    nodes.forEach((n, i) => n.addEventListener("click", () => show(i)));
    prev.addEventListener("click", () => show(at - 1));
    nextB.addEventListener("click", () => show(at + 1));
    show(0);
  })();

  /* ------------------------------------------------------------------ a board is a log ------------------------------------------------------------------ */
  (function log() {
    const fig = document.getElementById("fig-log");
    if (!fig) return;
    const list = fig.querySelector("[data-lg-list]");
    const board = fig.querySelector("[data-lg-board]");
    const range = fig.querySelector("[data-lg-range]");
    const nOut = fig.querySelector("[data-lg-n]");
    const play = fig.querySelector("[data-lg-play]");
    /* The events, in the order chalk wrote them. Only the last two come from the reader, and only the circle has a position. */
    const EV = [
      { k: "title", what: "Why the sky is blue" },
      { k: "open a section", what: "What happens, as a flow" },
      { k: "add a block", what: "definition: Sunlight is every colour at once", id: "a", role: "definition", text: "Sunlight is every colour at once." },
      { k: "add a block", what: "step: Air scatters red light the most", id: "b", role: "step", text: "Air scatters red light the most." },
      { k: "connect", what: "the definition leads to the step", from: "a", to: "b" },
      { k: "narrate", what: "“Sunlight looks white, but it carries every colour.”", say: "Sunlight looks white, but it carries every colour." },
      { k: "add a block", what: "insight: So blue reaches you from all over the sky", id: "c", role: "insight", text: "So blue reaches you from all over the sky." },
      { k: "connect", what: "the step causes the insight", from: "b", to: "c" },
      { k: "close the section", what: "" },
      { k: "fix", what: "the step: “red” becomes “blue”", fix: "b", from: "red", to: "blue", by: "fact-check" },
      { k: "circle", what: "around the insight, at x 452, y 118", circle: "c", by: "you" },
      { k: "ask", what: "“Why not violet?”", ask: "Why not violet?", by: "you" },
    ];
    list.innerHTML = EV.map((e, i) => `<li><button type="button" data-i="${i + 1}"${e.by ? ` data-by="${e.by}"` : ""}><span class="lg-n">${i + 1}</span><b>${esc(e.k)}</b><span class="lg-what">${esc(e.what)}</span>${e.by ? `<em>${e.by === "you" ? "from you" : "from the fact-check"}</em>` : ""}</button></li>`).join("");
    range.max = String(EV.length);

    /* The board is never stored; it is projected from the first n events, every time. */
    function project(n) {
      const st = { title: "", section: null, closed: false, blocks: [], links: [], say: "", fixed: null, circle: null, ask: "" };
      EV.slice(0, n).forEach((e) => {
        if (e.k === "title") st.title = e.what;
        else if (e.k === "open a section") st.section = "What happens";
        else if (e.k === "add a block") st.blocks.push({ id: e.id, role: e.role, text: e.text });
        else if (e.k === "connect") st.links.push([e.from, e.to]);
        else if (e.k === "narrate") st.say = e.say;
        else if (e.k === "close the section") st.closed = true;
        else if (e.k === "fix") { const b = st.blocks.find((x) => x.id === e.fix); b.text = b.text.replace(e.from, e.to); st.fixed = { id: e.fix, word: e.to }; }
        else if (e.k === "circle") st.circle = e.circle;
        else if (e.k === "ask") st.ask = e.ask;
      });
      return st;
    }
    function render(n) {
      const st = project(n);
      const last = EV[n - 1];
      const blocks = st.blocks.map((b, i) => {
        const linkIn = st.links.some(([, to]) => to === b.id);
        let text = esc(b.text);
        if (st.fixed && st.fixed.id === b.id && last && last.k === "fix") text = text.replace(st.fixed.word, `<mark>${st.fixed.word}</mark>`);
        return `${i ? `<span class="lg-arrow${linkIn ? " is-on" : ""}" aria-hidden="true"><svg viewBox="0 0 40 16"><path d="M2 8 C14 5 24 11 36 8 M29 3 L37 8 L29 13"/></svg></span>` : ""}<div class="lg-block${st.circle === b.id ? " is-circled" : ""}" data-role="${b.role}"><small>${b.role}</small><p>${text}</p>${st.circle === b.id ? '<svg class="lg-ring" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path d="M50 3 C80 2 98 14 97 31 C96 49 74 58 48 57 C20 56 3 46 4 29 C5 13 24 4 56 6" pathLength="1"/></svg>' : ""}</div>`;
      }).join("");
      board.innerHTML = n === 0 ? `<p class="lg-empty">An empty board. Drag, or press Replay.</p>` :
        `<h4 class="lg-title">${esc(st.title)}</h4>` +
        (st.section ? `<div class="lg-sec${st.closed ? " is-closed" : ""}"><p class="lg-sec-h">${esc(st.section)}</p><div class="lg-flow">${blocks}</div></div>` : "") +
        (st.say ? `<p class="lg-say">${esc(st.say)}</p>` : "") +
        (st.ask ? `<p class="lg-ask"><span>You asked</span> ${esc(st.ask)}</p>` : "");
      list.querySelectorAll("button").forEach((b) => { const i = Number(b.dataset.i); b.classList.toggle("is-in", i <= n); b.classList.toggle("is-now", i === n); });
      range.value = String(n);
      nOut.textContent = `${n} of ${EV.length} events`;
    }
    let timer = 0;
    const stop = () => { clearTimeout(timer); play.textContent = "Replay"; };
    range.addEventListener("input", () => { stop(); render(Number(range.value)); });
    list.addEventListener("click", (e) => { const b = e.target.closest("button[data-i]"); if (b) { stop(); render(Number(b.dataset.i)); } });
    play.addEventListener("click", () => {
      if (play.textContent === "Pause") { stop(); return; }
      if (reduce) { render(EV.length); return; }
      let n = Number(range.value) >= EV.length ? 0 : Number(range.value);
      play.textContent = "Pause";
      const step = () => { render(n); if (n < EV.length) { n++; timer = setTimeout(step, 650); } else stop(); };
      step();
    });
    render(EV.length);
  })();

  /* ------------------------------------------------------------------ the critical path engine ------------------------------------------------------------------ */
  (function cpm() {
    const fig = document.getElementById("fig-cpm");
    if (!fig) return;
    const svg = fig.querySelector(".cp-svg");
    const code = fig.querySelector("[data-cp-code]");
    const head = fig.querySelector("[data-cp-head]");
    const sliders = [...fig.querySelectorAll("input[data-cp]")];
    /* What the model gives: activities, how long each takes, and what each waits for. Nothing else. */
    const ACTS = [
      { id: "script", name: "Write the script", duration: 5, after: [] },
      { id: "cast", name: "Cast it", duration: 2, after: ["script"] },
      { id: "set", name: "Build the set", duration: 6, after: ["script"] },
      { id: "rehearse", name: "Rehearse", duration: 8, after: ["cast"] },
      { id: "costumes", name: "Make costumes", duration: 4, after: ["cast"] },
      { id: "dress", name: "Dress rehearsal", duration: 1, after: ["rehearse", "set", "costumes"] },
      { id: "open", name: "Opening night", duration: 1, after: ["dress"] },
    ];

    /* Ported whole from chalk's engine: order, the forward and backward pass, float, and every critical path. */
    function order(acts) {
      const byId = new Map(acts.map((a) => [a.id, a])), out = [], state = new Map();
      const visit = (a) => { const s = state.get(a.id) || 0; if (s === 2) return; state.set(a.id, 1); for (const p of a.after) visit(byId.get(p)); state.set(a.id, 2); out.push(a); };
      acts.forEach((a) => visit(a));
      return out;
    }
    function passes(acts) {
      const seq = order(acts), t = new Map();
      for (const a of seq) {
        const es = a.after.reduce((m, p) => Math.max(m, t.get(p).ef), 0);
        const depth = a.after.reduce((m, p) => Math.max(m, t.get(p).depth + 1), 0);
        t.set(a.id, { ...a, es, ef: es + a.duration, ls: 0, lf: 0, float: 0, critical: false, depth });
      }
      const length = Math.max(0, ...[...t.values()].map((a) => a.ef));
      const next = new Map();
      for (const a of t.values()) for (const p of a.after) next.set(p, [...(next.get(p) || []), a.id]);
      for (const a of [...seq].reverse()) {
        const x = t.get(a.id), succ = next.get(a.id) || [];
        x.lf = succ.length ? Math.min(...succ.map((s) => t.get(s).ls)) : length;
        x.ls = x.lf - x.duration; x.float = x.ls - x.es; x.critical = x.float === 0;
      }
      const crit = [...t.values()].filter((a) => a.critical);
      const starts = crit.filter((a) => a.es === 0 && a.after.every((p) => !t.get(p).critical || t.get(p).ef !== a.es));
      const path = [];
      const walk = (a, trail) => {
        const on = [...trail, a.id];
        const outs = (next.get(a.id) || []).map((id) => t.get(id)).filter((s) => s.critical && s.es === a.ef);
        if (!outs.length) { if (a.ef === length && path.length < 4) path.push(on); return; }
        for (const s of outs) walk(s, on);
      };
      for (const s of starts) walk(s, []);
      return { acts: seq.map((a) => t.get(a.id)), length, path, t };
    }
    function places(s) {
      const rows = new Map();
      return s.acts.map((a) => { const row = rows.get(a.depth) || 0; rows.set(a.depth, row + 1); return { id: a.id, col: a.depth, row }; });
    }

    const days = (n) => `${n} ${n === 1 ? "day" : "days"}`;
    let changed = null;
    function render() {
      const acts = ACTS.map((a) => ({ ...a }));
      sliders.forEach((s) => { acts.find((a) => a.id === s.dataset.cp).duration = Number(s.value); s.closest("label").querySelector("b").textContent = days(Number(s.value)); });
      const s = passes(acts);
      const pos = places(s);
      const narrow = fig.clientWidth < 640;
      const cols = Math.max(...pos.map((p) => p.col)) + 1, rowsN = Math.max(...pos.map((p) => p.row)) + 1;
      const NW = narrow ? 138 : 140, NH = 84;
      const GX = narrow ? 24 : 172 - NW, GY = narrow ? 44 : 26;
      const W = narrow ? NW * rowsN + GX * (rowsN - 1) : NW * cols + GX * (cols - 1);
      const H = narrow ? NH * cols + GY * (cols - 1) : NH * rowsN + GY * (rowsN - 1) + 8;
      const at = new Map(pos.map((p) => {
        const x = narrow ? p.row * (NW + GX) : p.col * (NW + GX);
        const y = narrow ? p.col * (NH + GY) : p.row * (NH + GY) + 4;
        return [p.id, { x, y }];
      }));
      /* In the narrow layout a single node in a row sits centred. */
      if (narrow) {
        for (let c = 0; c < cols; c++) {
          const inCol = pos.filter((p) => p.col === c);
          const span = inCol.length * NW + (inCol.length - 1) * GX;
          inCol.forEach((p) => { at.get(p.id).x += (W - span) / 2; });
        }
      }
      const colOf = new Map(pos.map((q) => [q.id, q.col]));
      const longs = s.acts.some((a) => a.after.some((q) => a.depth - colOf.get(q) > 1));
      const LANE = 26;
      svg.setAttribute("viewBox", `-6 -6 ${W + 12 + (narrow && longs ? LANE : 0)} ${H + 12 + (!narrow && longs ? LANE : 0)}`);
      const onPath = new Set();
      s.path.forEach((p) => p.forEach((id, i) => { if (i) onPath.add(`${p[i - 1]}>${id}`); }));
      let g = "";
      s.acts.forEach((a) => a.after.forEach((p) => {
        const A = at.get(p), B = at.get(a.id), hot = onPath.has(`${p}>${a.id}`);
        /* A link that skips a column goes round the outside, so it never runs behind a job it doesn't touch. */
        const skips = a.depth - colOf.get(p) > 1, r = 10;
        let d;
        if (skips && !narrow) {
          const y = H + LANE - 8, x1 = A.x + NW / 2, x2 = B.x + NW / 2;
          d = `M${f1(x1)} ${f1(A.y + NH)} L${f1(x1)} ${f1(y - r)} Q${f1(x1)} ${f1(y)} ${f1(x1 + r)} ${f1(y)} L${f1(x2 - r)} ${f1(y)} Q${f1(x2)} ${f1(y)} ${f1(x2)} ${f1(y - r)} L${f1(x2)} ${f1(B.y + NH)}`;
        } else if (skips) {
          const x = W + LANE - 8, y1 = A.y + NH / 2, y2 = B.y + NH / 2;
          d = `M${f1(A.x + NW)} ${f1(y1)} L${f1(x - r)} ${f1(y1)} Q${f1(x)} ${f1(y1)} ${f1(x)} ${f1(y1 + r)} L${f1(x)} ${f1(y2 - r)} Q${f1(x)} ${f1(y2)} ${f1(x - r)} ${f1(y2)} L${f1(B.x + NW)} ${f1(y2)}`;
        } else d = narrow
          ? `M${f1(A.x + NW / 2)} ${f1(A.y + NH)} C${f1(A.x + NW / 2)} ${f1(A.y + NH + GY * 0.6)} ${f1(B.x + NW / 2)} ${f1(B.y - GY * 0.6)} ${f1(B.x + NW / 2)} ${f1(B.y)}`
          : `M${f1(A.x + NW)} ${f1(A.y + NH / 2)} C${f1(A.x + NW + GX * 0.6)} ${f1(A.y + NH / 2)} ${f1(B.x - GX * 0.6)} ${f1(B.y + NH / 2)} ${f1(B.x)} ${f1(B.y + NH / 2)}`;
        g += `<path class="cp-edge${hot ? " is-hot" : ""}" d="${d}"/>`;
      }));
      s.acts.forEach((a, i) => {
        const { x, y } = at.get(a.id);
        g += `<g class="cp-node${a.critical ? " is-hot" : ""}${a.id === changed ? " is-changed" : ""}" transform="translate(${f1(x)} ${f1(y)})">` +
          `<path class="cp-box" d="${crayonBox(NW, NH, 70 + i * 5, 12)}"/>` +
          `<text class="cp-name" x="12" y="24">${esc(a.name)}</text>` +
          `<text class="cp-dur" x="12" y="45">${days(a.duration)} · day ${a.es} to ${a.ef}</text>` +
          `<text class="cp-float" x="12" y="68">${a.critical ? "Critical" : `Can slip ${days(a.float)}`}</text></g>`;
      });
      svg.innerHTML = g;
      const names = (p) => p.map((id) => s.t.get(id).name).join(", ");
      const slack = s.acts.filter((a) => !a.critical).map((a) => `${a.name} can slip ${days(a.float)}`);
      head.innerHTML = `The play takes <b>${days(s.length)}</b>. ` +
        (s.path.length > 1 ? `There are <b>${s.path.length} critical paths</b> now: ${s.path.map((p) => names(p)).join("; and ")}.` : `The critical path: <b>${names(s.path[0])}</b>.`) +
        (slack.length ? ` ${slack.join(". ")}.` : "");
      code.innerHTML = acts.map((a) => `<span class="c-line${a.id === changed ? " is-new" : ""}"><span class="c-s">${esc(a.name.padEnd(17))}</span><span class="c-n">${String(a.duration).padStart(2)}</span> <span class="c-k">${a.duration === 1 ? "day " : "days"}</span>${a.after.length ? ` <span class="c-k">after</span> ${esc(a.after.map((p) => ACTS.find((x) => x.id === p).name).join(", "))}` : ""}</span>`).join("");
    }
    sliders.forEach((s) => s.addEventListener("input", () => { changed = s.dataset.cp; render(); }));
    let lastNarrow = null;
    new ResizeObserver(() => { if (!fig.clientWidth) return; const n = fig.clientWidth < 640; if (n !== lastNarrow) { lastNarrow = n; render(); } }).observe(fig);
    render();
  })();
})();
