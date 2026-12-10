/* Dumpling's own figures. Every constant below is the product's own: the matching thresholds and
   weights, the bands a read's number is held in, the plain-rules reading a tester gets when there is
   no model, the sign-off rules, and the vine on the landing page. The notes are the demo's. */
(function () {
  "use strict";
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var clamp = function (x, lo, hi) { return Math.max(lo === undefined ? 0 : lo, Math.min(hi === undefined ? 1 : hi, x)); };
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var esc = function (t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
  var press = function (ul, b) { $$("button", ul).forEach(function (o) { o.setAttribute("aria-pressed", String(o === b)); }); };

  // The testers, with the colour the app gives each name.
  var HUES = ["#D9622B", "#D4483A", "#2F9E6A", "#8E6CE0", "#D2558A", "#1E96B0", "#C77A12"];
  var hue = function (name) { var n = 0; for (var i = 0; i < name.length; i++) n += name.charCodeAt(i); return HUES[n % HUES.length]; };
  var TESTERS = { ada: "Ada Okafor", bayo: "Bayo Adeyemi", chen: "Chen Wei", dami: "Dami Bello", esme: "Esme Hart", femi: "Femi Lawal" };
  var initials = function (name) { return name.split(/\s+/).map(function (p) { return p[0]; }).join("").slice(0, 2); };
  // The demo test cycle: every note in the order it arrived. [id, tester, kind, step, case, words, Dumpling's summary]
  var NOTES = [
    ["01", "bayo", "bug", "b3", 0, "Pressed Draw it, the little cursor moved around for ages and nothing ever came up on the board. I waited about 3 minutes then gave up.", "The board never finished drawing after about 3 minutes."],
    ["02", "femi", "bug", "b3", 0, "stuck loading", "The board remained stuck loading instead of finishing the drawing."],
    ["03", "esme", "bug", "b3", 0, "Board never finished. The cursor kept circling and no sections appeared. Console showed “WebSocket closed (1006)” right before it stalled.", "The board stalled before drawing any sections or offering the walkthrough."],
    ["04", "chen", "bug", "b2", 1, "nothing happened when i clicked draw it", "The board did not start placing the first section after the tester clicked Draw it."],
    ["05", "ada", "bug", "b3", 2, "The board took forever, first section showed up after about 40 seconds, but then the rest came and it finished fine.", "The board took about 40 seconds to show its first section before finishing normally."],
    ["07", "ada", "bug", "b6", 3, "The share link asks my friend to sign in instead of showing the board.", "The shared board link required sign-in instead of opening the board for an unauthenticated viewer."],
    ["16", "ada", "idea", "b3", 4, "Would love to export the board as a PDF to hand out.", "The tester would like to export the board as a PDF for handouts."],
    ["09", "chen", "bug", "b4", 5, "If you press play twice the narration starts again on top of itself, two voices at once.", "Pressing play twice starts overlapping narration instead of restarting or preventing a second narration."],
    ["10", "esme", "bug", "b5", 6, "I circled the graph but the answer explained the table next to it instead.", "The answer did not address the graph the tester circled."],
    ["13", "chen", "unclear", "c1", 7, "weird", "The tester marked the course-planning step off and described the result as \"weird.\""],
    ["17", "chen", "idea", "", 4, "Can I print a board for my class? Some of my students don't have laptops.", "The tester would like to print a board for students who do not have laptops."],
    ["08", "dami", "bug", "b6", 3, "Sent the link to my sister, she got a sign-in page. Opened it myself in incognito: same, “Sign in to chalk”.", "The shared board link requires sign-in when opened by an unauthenticated viewer."],
    ["11", "dami", "bug", "c3", 8, "Quiz said 0/5 but I'm sure at least 3 were right, when I opened the answers, my picks were marked green.", "The quiz showed a score of 0/5 even though at least three selected answers appeared correct."],
    ["18", "esme", "idea", "", 9, "Dark mode please, I study at night.", "The tester would like a dark mode because they study at night."],
    ["06", "femi", "bug", "b2", 10, "Tried again on the iPad. Cursor appears, then it just sits there. Same thing happened yesterday.", "The cursor appears after pressing Draw it, but the first section never starts placing."],
    ["19", "dami", "idea", "b4", 11, "Let me pick the narrator's voice, a slower one would help me.", "The tester would like an option to choose the walkthrough narrator's voice and playback speed."],
    ["12", "bayo", "bug", "v3", 12, "The video stops before the end, the last section (about 20 seconds) is missing.", "The exported video left out about the final 20 seconds of the lesson."],
    ["14", "femi", "bug", "v1", 13, "doesn't work", "Replay did not work after the tester opened a finished board and pressed Replay."],
    ["15", "femi", "idea", "v3", 14, "Could the video have captions? I'd like to play it in class with the sound off.", "The tester suggests adding captions to lesson videos so they can play them in class with the sound off."],
    ["20", "dami", "question", "b3", -1, "Is the board saved automatically or do I need to press something?", "The tester wants to know whether the board saves automatically or requires a manual save action."],
    ["21", "bayo", "praise", "b4", -1, "Honestly the walkthrough cursor… it feels like someone is teaching me.", "The tester enjoyed the walkthrough cursor and found it instructional."],
  ];
  var CASES = ["Board stays stuck loading before drawing or walkthrough", "Draw it doesn't place the first section", "Board takes 40 seconds to display first section", "Shared board link requires viewer sign-in", "Export and print boards", "Play button starts overlapping narration", "Answer ignores circled graph", "Course-planning step shows unexpected result", "Quiz score shows 0/5 for correct answers", "Add dark mode", "Draw mode cursor appears but first section won't place", "Choose narrator voice", "Exported video omits final 20 seconds of lesson", "Replay fails to start on a finished board", "Captions on lesson videos"];
  var fam = function (k) { return k === "bug" || k === "unclear" ? "bug" : k === "idea" ? "idea" : null; };

  /* ---------- Fig. 2: 21 notes fold into 17 cases ---------- */
  (function () {
    var fig = document.getElementById("fold");
    if (!fig) return;
    var ui = $("[data-fold-ui]", fig), nEl = $("[data-fold-n]", fig), what = $("[data-fold-what]", fig), sum = $("[data-fold-sum]", fig);
    var slips = {};
    NOTES.forEach(function (n) {
      var name = TESTERS[n[1]];
      var el = document.createElement("div");
      el.className = "fold-slip";
      el.dataset.kind = fam(n[2]) || n[2];
      el.innerHTML = '<i style="background:' + hue(name) + '" title="' + esc(name) + '">' + initials(name) + "</i><span>" + esc(n[5]) + "</span>";
      slips[n[0]] = el;
    });
    // the cases, in the order their first note arrived
    var bands = [
      { k: "bug", label: "Bugs", paint: "blossom", cases: [] },
      { k: "idea", label: "Ideas", paint: "sky", cases: [] },
      { k: "other", label: "Questions & praise", paint: "sun", cases: [] }
    ];
    var byCase = {};
    NOTES.forEach(function (n) {
      var f = fam(n[2]);
      var band = f === "bug" ? bands[0] : f === "idea" ? bands[1] : bands[2];
      var key = n[4] >= 0 ? "c" + n[4] : "n" + n[0];
      if (!byCase[key]) { byCase[key] = { title: n[4] >= 0 ? CASES[n[4]] : (n[2] === "question" ? "A question" : "Praise"), ids: [] }; band.cases.push(byCase[key]); }
      byCase[key].ids.push(n[0]);
    });
    var arrive = document.createElement("div"); arrive.className = "fold-grid";
    var folded = document.createElement("div"); folded.className = "fold-bands";
    bands.forEach(function (b) {
      var notes = b.cases.reduce(function (n, c) { return n + c.ids.length; }, 0);
      var band = document.createElement("div");
      band.className = "fold-band"; band.dataset.paint = b.paint;
      band.innerHTML = '<p class="fold-bk"><span>' + b.label + "</span><b>" + b.cases.length + "</b><em>from " + notes + (notes === 1 ? " note" : " notes") + "</em></p>";
      var grid = document.createElement("div"); grid.className = "fold-cases";
      b.cases.forEach(function (c) {
        var el = document.createElement("div");
        el.className = "fold-case" + (c.ids.length > 1 ? " is-many" : "");
        el.innerHTML = '<p class="fold-ct">' + esc(c.title) + '</p><div class="fold-pile"></div>' + (c.ids.length > 1 ? '<p class="fold-cn">' + c.ids.length + " notes, one case</p>" : "");
        c.el = $(".fold-pile", el);
        grid.appendChild(el);
      });
      band.appendChild(grid);
      folded.appendChild(band);
    });
    var state = "in";
    function place(to, animate) {
      var keys = Object.keys(slips);
      var first = {};
      if (animate) keys.forEach(function (k) { first[k] = slips[k].getBoundingClientRect(); });
      if (to === "in") {
        NOTES.forEach(function (n) { var s = slips[n[0]]; s.style.zIndex = ""; s.removeAttribute("data-depth"); arrive.appendChild(s); });
        ui.replaceChildren(arrive);
        nEl.textContent = "21"; what.textContent = "notes from 6 testers, in the order they arrived";
        sum.textContent = "Nothing sorted yet. Every note is a slip of its own.";
      } else {
        bands.forEach(function (b) { b.cases.forEach(function (c) { c.ids.forEach(function (id, i) { var s = slips[id]; s.dataset.depth = Math.min(i, 2); s.style.zIndex = String(10 - i); c.el.appendChild(s); }); }); });
        ui.replaceChildren(folded);
        nEl.textContent = "17"; what.textContent = "cases to decide, each still waiting for a person";
        sum.textContent = "14 bug reports fold into 11 bugs. 5 ideas gather into 4 themes. 1 question and 1 praise stand alone.";
      }
      ui.dataset.state = to;
      if (!animate) return;
      keys.forEach(function (k) {
        var s = slips[k], a = first[k], b = s.getBoundingClientRect();
        var dx = a.left - b.left, dy = a.top - b.top;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        var i = NOTES.findIndex(function (n) { return n[0] === k; });
        s.animate([{ transform: "translate(" + dx + "px," + dy + "px)" }, { transform: "none" }], { duration: 720, delay: i * 18, easing: "cubic-bezier(.3,.7,.2,1)", fill: "backwards" });
      });
    }
    place("in", false);
    var tabs = $("[data-fold-tabs]", fig);
    tabs.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-v]");
      if (!b || b.dataset.v === state) return;
      press(tabs, b);
      state = b.dataset.v;
      place(state, !reduce);
    });
  })();

  /* ---------- Fig. 3: the landing, section by section ---------- */
  (function () {
    var fig = document.getElementById("landing");
    if (!fig) return;
    var data = JSON.parse($("[data-land-json]", fig).textContent);
    var img = $("[data-land-img]", fig), say = $("[data-land-say]", fig), tabs = $("[data-land-tabs]", fig);
    tabs.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-i]");
      if (!b) return;
      press(tabs, b);
      var d = data[+b.dataset.i];
      img.src = "dumpling/m/" + d.img + ".webp"; img.alt = d.alt; say.textContent = d.say;
    });
  })();

  /* ---------- Fig. 9: before and after, 4 screens ---------- */
  (function () {
    var fig = document.getElementById("before-after");
    if (!fig) return;
    var tabs = $("[data-cmp-tabs]", fig), imgs = $$(".cmp-box img", fig);
    tabs.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-a]");
      if (!b) return;
      press(tabs, b);
      [b.dataset.a, b.dataset.b].forEach(function (src, i) {
        imgs[i].src = "dumpling/m/" + src; imgs[i].width = +b.dataset.w; imgs[i].height = +b.dataset.h;
      });
    });
  })();

  /* ---------- Every Light / Dark switch shows the theme it says, from the first paint ---------- */
  document.querySelectorAll("[data-lights]").forEach(function (box) {
    var bar = box.querySelector(".lights");
    if (!bar) return;
    var apply = function (t) {
      box.querySelectorAll(".ph[data-dark]").forEach(function (ph) {
        ph.dataset.theme = t;
        var img = ph.querySelector(".ph-view > img");
        var src = t === "dark" ? ph.dataset.dark : ph.dataset.light;
        if (img && src && img.getAttribute("src") !== src) img.src = src;
      });
      box.querySelectorAll("img[data-light][data-dark]").forEach(function (img) {
        var src = t === "dark" ? img.dataset.dark : img.dataset.light;
        if (img.getAttribute("src") !== src) img.src = src;
      });
      box.dataset.theme = t;
    };
    var pressed = bar.querySelector('button[aria-pressed="true"]');
    apply(pressed ? pressed.dataset.t : "light");
    bar.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-t]");
      if (b) apply(b.dataset.t);
    });
  });

  /* ---------- Fig. 4: the vine, on a small copy of the landing ----------
     Ported from the landing: a centripetal Catmull-Rom curve through lanes outside the frames,
     drawn to the length whose scroll depth sits 62% down the window (here, the box), in pieces of
     at most 420px. Leaves every 170 + 90 random px (150 on a phone), unfurling over 70px; tendrils
     every 520 + 300 random px, uncoiling over 90px; seed 1208. Flowers open when the tip reaches
     them and fold once it has drawn 60px back past. */
  (function () {
    var fig = document.getElementById("vine");
    if (!fig) return;
    var box = $("[data-vine-box]", fig), root = $("[data-vine-page]", fig), svg = $("[data-vine-svg]", fig);
    root.appendChild(svg);
    var lineLayer = $(".vp-lines", svg), leafLayer = $(".vp-leaves", svg);
    var scrub = $("[data-vine-scrub]", fig), out = $("[data-vine-out]", fig);
    var R = function (k) { return $('[data-vr="' + k + '"]', fig); };
    var SVGNS = "http://www.w3.org/2000/svg";
    var LEAF_COLS = ["#1FA35C", "#127A40", "#7FCB6A", "#0C5B33"];
    var JX = 70 / 240, JY = 90 / 220, PIECE = 420, TEXT = "h3, p";
    function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
    function seg(a, b, c, d) {
      var d1 = Math.sqrt(Math.hypot(b.x - a.x, b.y - a.y)) || 1e-3, d2 = Math.sqrt(Math.hypot(c.x - b.x, c.y - b.y)) || 1e-3, d3 = Math.sqrt(Math.hypot(d.x - c.x, d.y - c.y)) || 1e-3;
      var m1 = 3 * d1 * (d1 + d2), m2 = 3 * d3 * (d3 + d2);
      var p1 = function (u) { return (d1 * d1 * c[u] - d2 * d2 * a[u] + (2 * d1 * d1 + 3 * d1 * d2 + d2 * d2) * b[u]) / m1; };
      var p2 = function (u) { return (d3 * d3 * b[u] - d2 * d2 * d[u] + (2 * d3 * d3 + 3 * d3 * d2 + d2 * d2) * c[u]) / m2; };
      return [b, { x: p1("x"), y: p1("y") }, { x: p2("x"), y: p2("y") }, c];
    }
    function bez(c, t) { var u = 1 - t; return { x: u * u * u * c[0].x + 3 * u * u * t * c[1].x + 3 * u * t * t * c[2].x + t * t * t * c[3].x, y: u * u * u * c[0].y + 3 * u * u * t * c[1].y + 3 * u * t * t * c[2].y + t * t * t * c[3].y }; }
    function curlPath(r0, turns) {
      var reach = r0 * 2.6;
      var d = "M0,0 Q" + (reach * 0.55).toFixed(1) + "," + (r0 * 0.15).toFixed(1) + " " + reach.toFixed(1) + "," + (-r0 * 0.1).toFixed(1);
      var cx = reach, cy = -r0 * 1.1, n = 34;
      for (var j = 1; j <= n; j++) { var t = j / n, th = Math.PI / 2 - t * turns * 2 * Math.PI, r = r0 * (1 - 0.78 * t); d += " L" + (cx + r * Math.cos(th)).toFixed(1) + "," + (cy + r * Math.sin(th)).toFixed(1); }
      return d;
    }
    // the flowers' drawings, fetched once each
    var blooms = {};
    $$(".vp-bloom", root).forEach(function (el) {
      var n = el.dataset.n;
      if (!blooms[n]) blooms[n] = fetch("dumpling/bloom-" + n + ".svg").then(function (r) { return r.ok ? r.text() : ""; }).catch(function () { return ""; });
      blooms[n].then(function (html) { if (html && !el.firstChild) { el.innerHTML = html; } });
    });
    var ys = [], ls = [], ks = [], total = 0, leaves = [], curls = [], flowers = [], pieces = [], raf = 0, lastD = -1, redrawn = 0;
    function layout() {
      var W = root.clientWidth, H = root.scrollHeight, rr = root.getBoundingClientRect();
      svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      svg.style.height = H + "px";
      var phone = W < 600;
      var wrap = $(".vp-frame", root).getBoundingClientRect();
      var laneL = phone ? 7 : Math.max(10, wrap.left - rr.left - 46);
      var laneR = phone ? 7 : Math.min(W - 10, wrap.right - rr.left + 46);
      var ap = phone ? 34 : 80;
      var lane = function (s) { return s === "l" ? laneL : laneR; };
      var words = $$(TEXT, root).map(function (el) { var r = el.getBoundingClientRect(); return { l: r.left - rr.left - 8, r: r.right - rr.left + 8, t: r.top - rr.top - 8, b: r.bottom - rr.top + 8 }; });
      var clear = function () { var ps = arguments; for (var i = 0; i < ps.length; i++) { var p = ps[i]; for (var j = 0; j < words.length; j++) { var w = words[j]; if (p.x > w.l && p.x < w.r && p.y > w.t && p.y < w.b) return false; } } return true; };
      var spots = $$(".vp-bloom", root).map(function (el) {
        var r = el.getBoundingClientRect();
        var side = phone ? "l" : el.dataset.side || "l";
        var x = (side === "l" ? r.left + r.width * JX : r.right - r.width * JX) - rr.left;
        var sec = el.closest("section");
        var st = sec.getBoundingClientRect().top - rr.top;
        var prev = sec.previousElementSibling;
        var gapTop = st - 40;
        if (prev) { var rg = document.createRange(); rg.selectNodeContents(prev); gapTop = Math.max(gapTop, rg.getBoundingClientRect().bottom - rr.top); }
        var firsts = $$(TEXT, sec).map(function (t) { return t.getBoundingClientRect().top - rr.top; });
        var gapBot = Math.max(gapTop + 60, Math.min.apply(null, [st + 184].concat(firsts)));
        return { el: el, side: side, x: x, y: r.top - rr.top + r.height * JY, gapTop: gapTop, gapBot: gapBot };
      });
      if (!spots.length) return;
      var rand = rng(1208), pts = [];
      var add = function (x, y, k) { if (k === undefined) k = y; pts.push({ x: x, y: y, k: Math.max(k, pts.length ? pts[pts.length - 1].k : -Infinity) }); };
      var side = spots[0].side;
      add(spots[0].x, spots[0].y);
      add(lane(side), spots[0].y + ap);
      var flip = 1;
      var sway = function (to) {
        var from = pts[pts.length - 1].y, n = Math.floor((to - from) / 280);
        for (var i = 1; i <= n; i++) { flip = -flip; add(lane(side) + flip * (phone ? 3 : 9 + rand() * 9), from + ((to - from) * i) / (n + 1)); }
      };
      var cross = function (to, gapTop, gapBot) {
        var xa = lane(side), xb = lane(to), dir = Math.sign(xb - xa), span = Math.abs(xb - xa);
        var gap = gapBot - gapTop, amp = Math.min(18, gap * 0.08);
        var y0 = gapTop + gap * 0.3, y1 = gapTop + gap * 0.66, k0 = y0 - 150, k1 = y1 + 150;
        add(xa, y0 - 80, k0 - 60);
        var n = Math.max(2, Math.round(span / 230));
        for (var i = 0; i <= n; i++) {
          var t = i / n, wave = i === 0 || i === n ? 0 : (i % 2 ? -1 : 1) * amp * (0.5 + rand() * 0.5);
          add(xa + dir * (70 + (span - 140) * t), y0 + (y1 - y0) * t + wave, k0 + (k1 - k0) * t);
        }
        add(xb, y1 + 80, k1 + 60);
        side = to;
      };
      spots.slice(1).forEach(function (s) {
        if (s.side !== side) { sway(s.gapTop + (s.gapBot - s.gapTop) * 0.3 - 110); cross(s.side, s.gapTop, s.gapBot); }
        sway(s.y - ap - 30);
        add(lane(side), s.y - ap);
        add(s.x, s.y);
        add(lane(side), s.y + ap);
      });
      var end = pts[pts.length - 1];
      add(end.x + (side === "l" ? 6 : -6), end.y + 150);
      // the line, in short pieces, measured against scroll depth
      ys = [pts[0].y]; ls = [0]; ks = [pts[0].k];
      var xs = [pts[0].x], atWp = [0], len = 0, cuts = [];
      var cur = { d: "M" + pts[0].x.toFixed(1) + "," + pts[0].y.toFixed(1), from: 0, len: 0 };
      for (var i = 0; i < pts.length - 1; i++) {
        var P = pts[i], Q = pts[i + 1];
        var A = pts[i - 1] || { x: 2 * P.x - Q.x, y: 2 * P.y - Q.y }, B = pts[i + 2] || { x: 2 * Q.x - P.x, y: 2 * Q.y - P.y };
        var c = seg(A, P, Q, B), n = Math.max(8, Math.ceil(Math.hypot(Q.x - P.x, Q.y - P.y) / 10)), prev = c[0], segLen = 0;
        for (var j = 1; j <= n; j++) {
          var p = bez(c, j / n), step = Math.hypot(p.x - prev.x, p.y - prev.y);
          len += step; segLen += step;
          ls.push(len); ys.push(p.y); xs.push(p.x); ks.push(P.k + (Q.k - P.k) * (j / n));
          prev = p;
        }
        atWp.push(len);
        cur.d += "C" + c[1].x.toFixed(1) + "," + c[1].y.toFixed(1) + " " + c[2].x.toFixed(1) + "," + c[2].y.toFixed(1) + " " + c[3].x.toFixed(1) + "," + c[3].y.toFixed(1);
        cur.len += segLen;
        if (cur.len >= PIECE || i === pts.length - 2) { cuts.push(cur); cur = { d: "M" + Q.x.toFixed(1) + "," + Q.y.toFixed(1), from: len, len: 0 }; }
      }
      total = len;
      lineLayer.replaceChildren();
      pieces = cuts.map(function (c) {
        var g = document.createElementNS(SVGNS, "g");
        var paths = ["is-stem", "is-shine"].map(function (k) {
          var p = document.createElementNS(SVGNS, "path");
          p.setAttribute("class", "vp-line " + k);
          p.setAttribute("d", c.d);
          p.setAttribute("pathLength", c.len.toFixed(2));
          p.style.strokeDasharray = c.len.toFixed(2) + " " + (c.len + 2).toFixed(2);
          p.style.strokeDashoffset = (c.len + 1).toFixed(2);
          g.appendChild(p);
          return p;
        });
        lineLayer.appendChild(g);
        return { paths: paths, from: c.from, len: c.len, shown: 0 };
      });
      var near = [];
      pts.forEach(function (p, i) { if (spots.some(function (s) { return s.x === p.x && s.y === p.y; })) near.push(atWp[i]); });
      leafLayer.replaceChildren(); leaves = []; curls = [];
      var tangent = function (i) { return (Math.atan2(ys[i] - ys[i - 1], xs[i] - xs[i - 1]) * 180) / Math.PI; };
      var outAt = function (i, a, reach) { return { x: xs[i] + Math.cos((a * Math.PI) / 180) * reach, y: ys[i] + Math.sin((a * Math.PI) / 180) * reach }; };
      var addCurl = function (i, a, r0, mirror, lead) {
        if (!clear(outAt(i, a, r0 * 1.5), outAt(i, a, r0 * 3.2))) return;
        var path = document.createElementNS(SVGNS, "path");
        path.setAttribute("d", curlPath(r0, 1.6));
        path.setAttribute("class", "vp-curl");
        path.setAttribute("pathLength", "1");
        path.setAttribute("transform", "translate(" + xs[i].toFixed(1) + " " + ys[i].toFixed(1) + ") rotate(" + a.toFixed(1) + ")" + (mirror ? " scale(1 -1)" : ""));
        leafLayer.appendChild(path);
        curls.push({ p: path, at: ls[i] - (lead || 0), s: -1 });
      };
      var next = 120, nextCurl = 420;
      flip = 1;
      for (var q = 1; q < ls.length; q++) {
        if (ls[q] >= nextCurl) {
          nextCurl = ls[q] + 520 + rand() * 300;
          if (!near.some(function (n) { return Math.abs(n - ls[q]) < 140; })) addCurl(q, tangent(q) + flip * 52, phone ? 6 : 8 + rand() * 3, flip > 0);
        }
        if (ls[q] < next) continue;
        next = ls[q] + (phone ? 150 : 170) + rand() * 90;
        if (near.some(function (n) { return Math.abs(n - ls[q]) < 110; })) continue;
        var a = tangent(q) + flip * (50 + rand() * 20);
        flip = -flip;
        var sz = (phone ? 0.7 : 1) * (0.8 + rand() * 0.45);
        if (!clear(outAt(q, a, 11 * sz), outAt(q, a, 22 * sz))) continue;
        var g = document.createElementNS(SVGNS, "g");
        var base = "translate(" + xs[q].toFixed(1) + " " + ys[q].toFixed(1) + ") rotate(" + a.toFixed(1) + ")";
        var col = LEAF_COLS[Math.floor(rand() * LEAF_COLS.length)];
        var L = 22 * sz, w = L * 0.36;
        g.innerHTML = '<path d="M0,0 C' + (L * 0.25).toFixed(1) + "," + (-w).toFixed(1) + " " + (L * 0.75).toFixed(1) + "," + (-w * 0.7).toFixed(1) + " " + L.toFixed(1) + ",0 C" + (L * 0.7).toFixed(1) + "," + (w * 0.75).toFixed(1) + " " + (L * 0.25).toFixed(1) + "," + w.toFixed(1) + ' 0,0Z" fill="' + col + '"/><path d="M' + (L * 0.1).toFixed(1) + ",0 L" + (L * 0.85).toFixed(1) + ',0" stroke="#C3DF63" stroke-width="1" stroke-linecap="round" opacity="0.7"/>';
        leafLayer.appendChild(g);
        leaves.push({ g: g, at: ls[q], base: base, s: -1 });
      }
      addCurl(ls.length - 1, tangent(ls.length - 1) - (side === "l" ? 20 : -20), phone ? 7 : 10, side !== "l", 90);
      var was = new Map(flowers.map(function (f) { return [f.el, f.open]; }));
      flowers = spots.map(function (s, i) { return { el: s.el, at: near[i] || 0, open: was.get(s.el) || false }; });
      R("total").textContent = Math.round(total);
      lastD = -1;
      draw();
    }
    function drawnAt() {
      if (reduce) return total;
      var target = box.scrollTop + box.clientHeight * 0.62;
      if (!ks.length || target <= ks[0]) return 0;
      if (target >= ks[ks.length - 1]) return total;
      var lo = 0, hi = ks.length - 1;
      while (hi - lo > 1) { var m = (lo + hi) >> 1; if (ks[m] <= target) lo = m; else hi = m; }
      var t = ks[hi] === ks[lo] ? 0 : (target - ks[lo]) / (ks[hi] - ks[lo]);
      return ls[lo] + (ls[hi] - ls[lo]) * t;
    }
    function draw() {
      raf = 0;
      var D = drawnAt();
      if (Math.abs(D - lastD) < 0.25) return;
      lastD = D;
      redrawn = 0;
      pieces.forEach(function (pc) {
        var shown = Math.max(0, Math.min(pc.len, D - pc.from));
        if (Math.abs(shown - pc.shown) < 0.25 && !(shown === pc.len && pc.shown !== pc.len) && !(shown === 0 && pc.shown !== 0)) return;
        pc.shown = shown; redrawn++;
        var off = (shown <= 0 ? pc.len + 1 : pc.len - shown).toFixed(2);
        pc.paths.forEach(function (p) { p.style.strokeDashoffset = off; });
      });
      var shownLeaves = 0, shownCurls = 0, open = 0;
      leaves.forEach(function (l) {
        var s = Math.max(0, Math.min(1, (D - l.at) / 70));
        if (s > 0) shownLeaves++;
        if (Math.abs(s - l.s) < 0.01 && !(s === 1 && l.s !== 1) && !(s === 0 && l.s !== 0)) return;
        l.s = s;
        l.g.setAttribute("transform", l.base + " rotate(" + ((1 - s) * -60).toFixed(1) + ") scale(" + (0.02 + s * 0.98).toFixed(3) + ")");
      });
      curls.forEach(function (c) {
        var s = Math.max(0, Math.min(1, (D - c.at) / 90));
        if (s > 0) shownCurls++;
        if (Math.abs(s - c.s) < 0.01 && !(s === 1 && c.s !== 1) && !(s === 0 && c.s !== 0)) return;
        c.s = s;
        c.p.style.strokeDashoffset = (1 - s).toFixed(3);
        c.p.style.visibility = s > 0 ? "visible" : "hidden";
      });
      flowers.forEach(function (f) {
        var o = reduce || (f.open ? D > Math.max(0, f.at - 60) : D >= f.at + 1);
        if (o) open++;
        if (o === f.open) return;
        f.open = o;
        f.el.toggleAttribute("data-open", o);
      });
      R("drawn").textContent = Math.round(D);
      R("leaves").textContent = shownLeaves + " of " + leaves.length;
      R("curls").textContent = shownCurls + " of " + curls.length;
      R("open").textContent = open + " of " + flowers.length;
      R("pieces").textContent = redrawn + " of " + pieces.length;
    }
    var ask = function () { if (!raf) raf = requestAnimationFrame(draw); };
    var pending = 0;
    var relayout = function () { cancelAnimationFrame(pending); pending = requestAnimationFrame(layout); };
    var syncing = false;
    box.addEventListener("scroll", function () {
      var max = box.scrollHeight - box.clientHeight;
      if (!syncing) { scrub.value = max > 0 ? Math.round((box.scrollTop / max) * 1000) : 0; }
      out.textContent = Math.round((max > 0 ? box.scrollTop / max : 0) * 100) + "%";
      ask();
    }, { passive: true });
    scrub.addEventListener("input", function () {
      syncing = true;
      box.scrollTop = (scrub.value / 1000) * (box.scrollHeight - box.clientHeight);
      syncing = false;
    });
    if ("ResizeObserver" in window) new ResizeObserver(relayout).observe(root);
    addEventListener("resize", relayout);
    layout();
  })();

  /* ---------- Fig. 14: the read, 850 ms after the tester stops typing ----------
     The plain-rules reading a tester gets when there is no model, and the closest-match search
     the app runs while they type, both ported with their constants. */
  var STOP = {};
  ("a about above after again all also am an and any anything are as at back be been before being both but by can cannot cant could did didnt do does doesnt doing done dont down " +
    "during each even ever every few for from further get gets getting go goes going got had has have having he her here him his how i if im in into is isnt it its itself " +
    "ive just like me more most my no nor not now of off ok okay on once one only or other our out over own please really same seem seems seemed she should so some something " +
    "still such than thank thanks that thats the their them then there these they thing this those through to too tried try trying under until up us very was wasnt way we " +
    "were what when where which while who why will with wont would you your youre hi hello hey work works worked working happen happens happened bit lot also").split(" ").forEach(function (w) { STOP[w] = 1; });
  var IRREGULAR = { spun: "spin", paid: "pay", broke: "break", broken: "break", froze: "freeze", frozen: "freeze", shown: "show", took: "take", taken: "take",
    sent: "send", made: "make", saw: "see", seen: "see", said: "say", stuck: "stick", hung: "hang", ran: "run", lost: "lose", left: "leave",
    kept: "keep", came: "come", gave: "give", given: "give", wrote: "write", written: "write", chose: "choose", chosen: "choose", fell: "fall",
    hid: "hide", hidden: "hide", began: "begin", begun: "begin", bought: "buy", found: "find", knew: "know", known: "know", went: "go", gone: "go",
    shut: "shut", led: "lead", read: "read", typed: "type", logged: "log", signed: "sign", charged: "charge" };
  function stem(word) {
    var w = IRREGULAR[word] || word;
    if (w.length > 7 && /ation$/.test(w)) w = w.slice(0, -5);
    else if (w.length > 6 && /ment$/.test(w)) w = w.slice(0, -4);
    else if (w.length > 5 && /ing$/.test(w)) w = w.slice(0, -3);
    else if (w.length > 4 && /ied$/.test(w)) w = w.slice(0, -3) + "y";
    else if (w.length > 4 && /ies$/.test(w)) w = w.slice(0, -3) + "y";
    else if (w.length > 4 && /ed$/.test(w)) w = w.slice(0, -2);
    else if (w.length > 4 && /(ss|sh|ch|x|z)es$/.test(w)) w = w.slice(0, -2);
    else if (w.length > 5 && /ly$/.test(w)) w = w.slice(0, -2);
    else if (w.length > 3 && /s$/.test(w) && !/ss$/.test(w) && !/us$/.test(w)) w = w.slice(0, -1);
    if (w.length > 3 && /([b-df-hj-np-tv-z])\1$/.test(w) && !/(ll|ss|zz|ff)$/.test(w)) w = w.slice(0, -1);
    if (w.length > 4 && /e$/.test(w)) w = w.slice(0, -1);
    return w;
  }
  function terms(text) {
    var out = new Map();
    (text.toLowerCase().replace(/[’'`]/g, "").match(/[a-z0-9]+/g) || []).forEach(function (raw) {
      if (raw.length < 3 || STOP[raw]) return;
      var st = stem(raw);
      if (!STOP[st] && !out.has(st)) out.set(st, raw);
    });
    return out;
  }
  function overlap(a, b) {
    var A = terms(a), B = terms(b);
    if (!A.size || !B.size) return 0;
    var n = 0;
    A.forEach(function (_, x) { if (B.has(x)) n++; });
    var small = Math.min(A.size, B.size), coef = n / small, dice = (2 * n) / (A.size + B.size);
    var sure = 0.6 + 0.4 * Math.min(1, small / 4);
    return Math.round(((coef + dice) / 2) * sure * 100) / 100;
  }
  function rules(verdict, text) {
    var t = text.toLowerCase(), words = text.trim().split(/\s+/).length;
    var kind = verdict === "idea" || /would love|could you add|please add|can i |let me |it would be nice/.test(t) ? "idea"
      : /\?$/.test(text.trim()) && verdict !== "failed" ? "question"
      : verdict === "worked" ? "praise"
      : words < 5 ? "unclear" : "bug";
    var thin = words < 6, problem = kind === "bug" || kind === "unclear";
    return {
      kind: kind, words: words,
      summary: text.length > 140 ? text.slice(0, 139).trimEnd() + "…" : text,
      evidence: thin ? "thin" : words < 15 ? "some" : "strong",
      question: thin && problem ? "Thanks for flagging this! What did you see on the screen when it went wrong?" : "",
      options: thin && problem ? ["Nothing at all", "A spinner that never stopped", "An error message"] : []
    };
  }
  var EVIDENCE = { strong: "Enough to act on", some: "Useful, one gap", thin: "Needs a little more" };
  var KIND = { bug: "Bug", idea: "Idea", question: "Question", praise: "Praise", unclear: "Unclear" };
  (function () {
    var fig = document.getElementById("read");
    if (!fig) return;
    var note = $("[data-note]", fig), prompt = $("[data-prompt]", fig), timer = $("[data-timer]", fig), wait = $("[data-wait]", fig);
    var heard = $("[data-heard]", fig), askEl = $("[data-ask]", fig), sim = $("[data-sim]", fig);
    var R = function (k) { return $('[data-r="' + k + '"]', fig); };
    var PROMPT = { failed: "What happened instead? Your own words are perfect.", off: "What felt off? Even “it was weird” is a good start.", idea: "What would make this better?" };
    var verdict = "failed", seq = 0, t0 = 0, tmr = 0;
    var STEP = "b3", SCRIPT = /^b/;
    var counts = {};
    NOTES.forEach(function (n) { if (n[4] >= 0) counts[n[4]] = (counts[n[4]] || 0) + 1; });
    function similar(text, kind) {
      var mine = fam(kind) || (verdict === "idea" ? "idea" : "bug");
      var seen = {};
      return NOTES.filter(function (n) { return fam(n[2]) === mine; })
        .map(function (n) {
          var t = overlap(text, n[5]), same = n[3] === STEP;
          return { n: n, t: t, same: same, score: 0.7 * t + (same ? 0.3 : SCRIPT.test(n[3]) ? 0.1 : 0) };
        })
        .filter(function (x) { return x.score >= 0.45; })
        .sort(function (a, b) { return b.score - a.score; })
        .filter(function (x) { var g = x.n[4]; if (g < 0) return true; if (seen[g]) return false; seen[g] = 1; return true; })
        .slice(0, 2);
    }
    function idle() {
      heard.innerHTML = '<p class="dp-muted">As you type, I’ll say back what I understood, check whether someone already reported it, and ask one quick question if anything’s missing.</p>';
      askEl.hidden = true; sim.hidden = true;
      R("kind").textContent = "none"; R("ev").textContent = "none"; R("match").textContent = "none";
    }
    function show(r, list) {
      var sounds = r.kind === "idea" ? "an idea" : r.kind === "unclear" ? "something’s wrong" : "a " + KIND[r.kind].toLowerCase();
      heard.innerHTML = '<div class="dp-bubble"><p class="dp-lab">Here’s what I understood</p><p>' + esc(r.summary) + '</p><p class="dp-muted">Sounds like ' + sounds + " · " + EVIDENCE[r.evidence].toLowerCase() + "</p></div>";
      if (r.question) {
        askEl.hidden = false;
        askEl.innerHTML = '<div class="dp-bubble dp-bubble--ask"><p class="dp-lab">One quick question (optional)</p><p>' + esc(r.question) + '</p><p class="dp-chips">' + r.options.map(function (o) { return '<button type="button" class="dp-chip">' + esc(o) + "</button>"; }).join("") + "</p></div>";
      } else askEl.hidden = true;
      if (list.length) {
        sim.hidden = false;
        sim.innerHTML = '<p class="dp-lab">Others reported something like this</p>' + list.map(function (x) {
          var n = x.n, many = n[4] >= 0 && counts[n[4]] > 1, count = n[4] >= 0 ? counts[n[4]] : 1;
          var tone = x.score >= 0.8 ? "#2f9e6a" : "#df7a24";
          return '<div class="dp-match"><p class="dp-match-t">' + esc(many ? CASES[n[4]] : n[6]) + '</p><p class="dp-match-m"><span>' + count + (count === 1 ? " report" : " reports") + (x.same ? " · same step" : "") + '</span><span class="dp-meter dp-meter--s"><i style="width:' + Math.round(x.score * 100) + "%;background:" + tone + '"></i></span></p><p class="dp-chips"><button type="button" class="dp-chip">Same as mine</button><button type="button" class="dp-chip">Different</button></p></div>';
        }).join("");
      } else sim.hidden = true;
      R("kind").textContent = r.kind;
      R("ev").textContent = r.evidence;
      R("match").textContent = list.length ? list[0].score.toFixed(2) : "under 0.45";
    }
    function tick() {
      var k = Math.min(1, (performance.now() - t0) / 850);
      timer.style.width = (k * 100).toFixed(1) + "%";
      if (k < 1 && tmr) requestAnimationFrame(tick);
    }
    function typed() {
      var text = note.value, words = text.trim().split(/\s+/).filter(Boolean).length;
      R("words").textContent = words;
      clearTimeout(tmr); tmr = 0;
      if (words < 2) { timer.style.width = "0%"; wait.textContent = "Waiting for 2 words"; idle(); return; }
      var mine = ++seq;
      t0 = performance.now();
      wait.textContent = "Reading in 850 ms";
      fig.classList.add("is-thinking");
      tmr = setTimeout(function () {
        tmr = 0;
        if (seq !== mine) return; // a newer read has started: this one is dropped
        var r = rules(verdict, text);
        show(r, similar(text, r.kind));
        timer.style.width = "100%";
        wait.textContent = "Read " + Math.round(performance.now() - t0) + " ms after your last key";
        R("ms").textContent = Math.round(performance.now() - t0);
        fig.classList.remove("is-thinking");
      }, 850);
      if (!reduce) requestAnimationFrame(tick); else timer.style.width = "100%";
    }
    note.addEventListener("input", typed);
    $$("[data-verdict]", fig).forEach(function (b) {
      b.addEventListener("click", function () {
        $$("[data-verdict]", fig).forEach(function (o) { o.setAttribute("aria-checked", String(o === b)); });
        verdict = b.dataset.verdict; prompt.textContent = PROMPT[verdict];
        typed();
      });
    });
    $("[data-try]", fig).addEventListener("click", function (e) {
      var b = e.target.closest("button[data-v]");
      if (!b) return;
      note.value = b.dataset.v;
      typed();
    });
    fig.addEventListener("click", function (e) {
      var c = e.target.closest(".dp-chip");
      if (!c) return;
      var row = c.parentElement;
      $$(".dp-chip", row).forEach(function (o) { o.classList.toggle("is-on", o === c && !c.classList.contains("is-on")); });
    });
    typed();
  })();

  /* ---------- Fig. 16: Dumpling's matching, on its own thresholds ----------
     - alike is the wording score, 0 to 1
     - step: same step 1, next step 0.6, same script 0.3, else 0; a note with no step leans on wording alone to be compared
     - first pass = 0.7 * alike + 0.3 * step; bugs under 0.3 (ideas under 0.15) are never compared
     - the read's number is held in its verdict's band
     - score = 0.4 * first pass + 0.6 * read; a tester's "same" lifts it to 0.9, "different" caps it at 0.4
     - no read, no step and wording under 0.9: capped just under the fold line
     - bugs fold at "same" and 0.68; ideas gather at "same" and 0.45; from 0.45 it waits as "might be the same" */
  var SAME = 0.68, MAYBE = 0.45, LOOSE_SURE = 0.9;
  var BAND = { same: [0.6, 1], related: [0.25, 0.6], unsure: [0.35, 0.65], different: [0, 0.3] };
  var TONE = { good: "#2f9e6a", info: "#dd3312", warn: "#df7a24", ghost: "#5f5e57" };
  // Real pairs from the demo: wording score, step, verdict, and the read that lands on the demo's score.
  var PAIRS = [
    { a: "01", b: "02", alike: 0.86, step: "1", fam: "bug", verdict: "same", score: 0.89 },
    { a: "02", b: "06", alike: 0.5, step: "0.6", fam: "bug", verdict: "same", score: 0.67 },
    { a: "04", b: "06", alike: 0.97, step: "1", fam: "bug", verdict: "related", score: 0.72 },
    { a: "01", b: "05", alike: 0.92, step: "1", fam: "bug", verdict: "related", score: 0.53 },
    { a: "16", b: "17", alike: 0.38, step: "loose", fam: "idea", verdict: "same", score: 0.54 }
  ];
  var WHERE = { b2: "Step 2", b3: "Step 3", b4: "Step 4", b6: "Step 6", "": "No step" };
  var BROWSER = { bayo: "Safari 26", femi: "Safari 26 · iPad", esme: "Firefox 144", chen: "Edge 141", ada: "Chrome 141", dami: "Chrome 141" };
  (function () {
    var fig = document.getElementById("match");
    if (!fig) return;
    var q = function (s) { return fig.querySelector(s); };
    var aIn = q("[data-alike]"), pIn = q("[data-p]");
    var state = { fam: "bug", step: "1", verdict: "same", tester: "" };
    var noteById = {}; NOTES.forEach(function (n) { noteById[n[0]] = n; });
    function setPick(key, v) {
      state[key] = v;
      $$('[data-pick="' + key + '"] button', fig).forEach(function (o) { o.setAttribute("aria-pressed", String(o.dataset.v === v)); });
    }
    $$("[data-pick]", fig).forEach(function (ul) {
      ul.addEventListener("click", function (e) {
        var b = e.target.closest("button[data-v]");
        if (!b) return;
        setPick(ul.dataset.pick, b.dataset.v);
        run();
      });
    });
    function fill(side, id) {
      var n = noteById[id], name = TESTERS[n[1]];
      var av = q("[data-av-" + side + "]"); av.textContent = initials(name); av.style.background = hue(name);
      q("[data-name-" + side + "]").textContent = name;
      q("[data-where-" + side + "]").textContent = BROWSER[n[1]] + " · " + (WHERE[n[3]] || "Step " + n[3].slice(1));
      q("[data-text-" + side + "]").textContent = n[5];
    }
    function loadPair(i) {
      var P = PAIRS[i];
      fill("a", P.a); fill("b", P.b);
      setPick("fam", P.fam); setPick("step", P.step); setPick("verdict", P.verdict); setPick("tester", "");
      var st = P.step === "loose" ? 0 : +P.step;
      var p = (P.score - 0.4 * (0.7 * P.alike + 0.3 * st)) / 0.6;
      aIn.value = Math.round(P.alike * 100);
      pIn.value = Math.round(clamp(p) * 100);
      run();
    }
    var pairs = q("[data-pairs]");
    pairs.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-pair]");
      if (!b) return;
      press(pairs, b);
      loadPair(+b.dataset.pair);
    });
    aIn.addEventListener("input", run);
    pIn.addEventListener("input", run);

    function label(verdict, score, testerSaid) {
      if (testerSaid) return { text: "Tester confirmed it’s the same", tone: "good" };
      if (verdict === "same" && score >= 0.85) return { text: "Very likely the same", tone: "good" };
      if (verdict === "same" && score >= SAME) return { text: "Likely the same", tone: "good" };
      if (verdict === "related") return { text: "Related, probably not the same", tone: "info" };
      if (verdict === "different") return { text: "Probably different", tone: "ghost" };
      return { text: "Not sure, your call", tone: "warn" };
    }
    function run() {
      var t = aIn.value / 100, raw = pIn.value / 100;
      var loose = state.step === "loose", st = loose ? 0 : +state.step, idea = state.fam === "idea";
      var hasRead = state.verdict !== "none";
      var testerSaid = state.tester === "same", testerDiffers = state.tester === "different";
      var pre = loose ? t : 0.7 * t + 0.3 * st;
      var compared = pre >= (idea ? 0.15 : 0.3) || testerSaid;
      var band = hasRead ? BAND[state.verdict] : null, p = hasRead ? clamp(raw, band[0], band[1]) : 0;
      var score = hasRead ? 0.4 * (0.7 * t + 0.3 * st) + 0.6 * p : pre;
      if (!hasRead && loose && t < LOOSE_SURE) score = Math.min(score, SAME - 0.01);
      if (testerSaid) score = Math.max(score, 0.9);
      if (testerDiffers) score = Math.min(score, 0.4);
      var verdict = testerDiffers ? "different" : hasRead ? (testerSaid && state.verdict !== "different" ? "same" : state.verdict) : score >= SAME ? "same" : score >= MAYBE ? "unsure" : "different";
      var dropped = !compared || (verdict === "different" && score < MAYBE && !testerSaid && !testerDiffers);
      var l = dropped ? { text: "No link", tone: "ghost" } : label(verdict, score, testerSaid);
      var folds = !dropped && !testerDiffers && (testerSaid || (verdict === "same" && score >= (idea ? MAYBE : SAME)));

      q("[data-alike-out]").textContent = t.toFixed(2);
      q("[data-p-out]").textContent = hasRead ? Math.round(raw * 100) + "%" : "none";
      pIn.disabled = !hasRead;
      q("[data-label]").textContent = l.text;
      q("[data-label]").style.color = TONE[l.tone];
      var m = q("[data-meter]"); m.style.width = Math.round(score * 100) + "%"; m.style.backgroundColor = TONE[l.tone];
      q("[data-pct]").textContent = Math.round(score * 100) + "%";

      var fate;
      if (!compared) fate = "<b>Never compared.</b> The first pass is under " + (idea ? "0.15" : "0.3") + ", so they’re too far apart to check.";
      else if (testerDiffers) fate = "<b>Kept apart.</b> The tester said theirs is different.";
      else if (folds) fate = idea ? "<b>Gathers into the theme.</b> Ideas join at 0.45. Still a proposal until the manager acts." : "<b>Folds into the bug.</b> Still a proposal until the manager acts.";
      else if (score >= MAYBE && verdict !== "different") fate = "<b>Might be the same problem.</b> It waits beside the case for the manager to decide.";
      else fate = "<b>Kept apart.</b> Too unlike to suggest.";
      if (!hasRead && loose && t < LOOSE_SURE && compared && !testerSaid) fate += " With no step and no read, wording alone can’t fold it.";
      q("[data-fate]").innerHTML = fate;

      q('[data-r="alike"]').textContent = t.toFixed(2);
      q('[data-r="step"]').textContent = loose ? "none" : st.toFixed(1);
      q('[data-r="pre"]').textContent = pre.toFixed(2);
      q('[data-r="p"]').textContent = compared && hasRead ? p.toFixed(2) : "none";
      q('[data-r="band"]').textContent = compared && hasRead ? "held in " + band[0].toFixed(2) + " to " + band[1].toFixed(2) : "";
      q('[data-r="score"]').textContent = score.toFixed(2);
    }
    loadPair(0);
  })();

  /* ---------- Fig. 17: the draft ticket ---------- */
  (function () {
    var tk = document.getElementById("ticket");
    if (!tk) return;
    var sev = $$("[data-sev]", tk), over = $("[data-over]", tk), create = $("[data-create]", tk), foot = $("[data-foot]", tk), say = $("[data-say]", tk);
    var SAY = { blocker: "The board cannot be used because its content never appears.", major: "Breaks part of the step.", minor: "Works, with a problem.", cosmetic: "Looks wrong, works." };
    var reset = function () {
      create.disabled = false; create.textContent = "Create ticket";
      foot.textContent = "3 of 4 are told and credited. The other one came from your app or a connected tool and can’t be contacted here.";
      sev.forEach(function (o) { o.setAttribute("aria-checked", String(o.dataset.sev === "blocker")); });
      say.textContent = SAY.blocker; over.hidden = true;
    };
    sev.forEach(function (b) {
      b.addEventListener("click", function () {
        if (create.disabled) return;
        sev.forEach(function (o) { o.setAttribute("aria-checked", String(o === b)); });
        say.textContent = SAY[b.dataset.sev];
        over.hidden = b.dataset.sev === "blocker";
      });
    });
    create.addEventListener("click", function () {
      if (create.disabled) return;
      create.disabled = true;
      create.textContent = "CH-101 created";
      foot.innerHTML = 'CH-101 created. 3 testers have been told. <button type="button" class="link-btn" data-again>Start again</button>';
      $("[data-again]", foot).addEventListener("click", reset);
    });
  })();

  /* ---------- Fig. 18: the sign-off rules ----------
     Plain rules, no model. Any blocker open means Not ready (weight 90), as does nothing tested (100).
     A major open (70), a blocker fixed but not retested (65), under 80% of steps run (60), or notes still
     in Review (50) mean Ready with risks. Go is only open when the reading is Ready. */
  (function () {
    var fig = document.getElementById("signoff");
    if (!fig) return;
    var S = { run: 9, blk: 3, maj: 1, fix: 0, rev: 14, pb: 1, min: 0 };
    var MAX = { run: 12, blk: 9, maj: 9, fix: 9, rev: 40, pb: 40, min: 9 };
    var STEPS = 12, COVERAGE_MIN = 0.8, IDEAS = 4;
    var GAPS = ["Plan a course not run by anyone on Safari", "Plan a course not run by anyone on Firefox", "Replay a board not run by anyone on Chrome", "2 more script and browser gaps"];
    var WORDS = { ready: "Ready", risks: "Ready with risks", "not-ready": "Not ready" };
    var plural = function (n, one, many) { return n + " " + (n === 1 ? one : many || one + "s"); };
    var callEl = $("[data-call]", fig), reasonsEl = $("[data-reasons]", fig), worthEl = $("[data-worth]", fig), gate = $("[data-gate]", fig), chips = $("[data-chips]", fig);
    var noteEl = $("[data-so-note]", fig), save = $("[data-so-save]", fig), foot = $("[data-so-foot]", fig);
    var decs = $$("[data-dec]", fig), decision = "", call = "not-ready", reasons = [];
    var PLACE = { go: "What this rests on, e.g. “All 3 scripts passed on Chrome and Safari. Client confirmed on Friday’s call.”", "go-with-risks": "Name the risks you’re accepting and why, e.g. “CH-104 only affects Firefox, under 2% of users. Fix ships next week.”", "no-go": "What has to change before you’d say go, e.g. “CH-101 must be fixed and retested on Safari.”" };
    function read() {
      var r = [];
      if (!S.run && !S.blk && !S.maj && !S.fix) r.push({ w: 100, call: "not-ready", text: "Nothing has been tested yet" });
      if (S.blk) r.push({ w: 90, call: "not-ready", text: plural(S.blk, "blocker") + " open" });
      if (S.maj) r.push({ w: 70, call: "risks", text: plural(S.maj, "major problem") + " open" });
      if (S.fix) r.push({ w: 65, call: "risks", text: plural(S.fix, "blocker") + " fixed but not yet retested" });
      var share = S.run / STEPS;
      if (S.run && share < COVERAGE_MIN) r.push({ w: 60, call: "risks", text: S.run + " of " + STEPS + " steps run (" + Math.round(share * 100) + "%), under the " + Math.round(COVERAGE_MIN * 100) + "% bar" });
      if (S.rev) r.push({ w: 50, call: "risks", text: plural(S.rev, "note") + " still waiting in Review" + (S.pb ? ", including " + plural(Math.min(S.pb, S.rev), "possible blocker") : "") });
      r.sort(function (a, b) { return b.w - a.w; });
      return r;
    }
    function render() {
      Object.keys(S).forEach(function (k) { $('[data-v="' + k + '"]', fig).textContent = S[k]; });
      reasons = read();
      call = reasons.some(function (r) { return r.call === "not-ready"; }) ? "not-ready" : reasons.length ? "risks" : "ready";
      callEl.textContent = WORDS[call];
      callEl.dataset.call = call;
      reasonsEl.innerHTML = reasons.length ? reasons.map(function (r) { return '<li data-c="' + r.call + '">' + esc(r.text) + "</li>"; }).join("") : '<li data-c="ready">Nothing in the evidence holds this release</li>';
      var worth = GAPS.slice();
      if (S.min) worth.push(plural(S.min, "minor or cosmetic problem") + " open, " + (S.min === 1 ? "which doesn’t hold a release" : "which don’t hold a release"));
      worth.push(IDEAS + " ideas in the backlog, which don’t hold a release");
      worthEl.innerHTML = "<span>Worth knowing, not part of the call</span>" + worth.map(esc).join(" · ");
      if (decision === "go" && call !== "ready") decision = "";
      paintDecision();
    }
    function paintDecision() {
      decs.forEach(function (b) {
        b.setAttribute("aria-checked", String(b.dataset.dec === decision));
        b.classList.toggle("is-shut", b.dataset.dec === "go" && call !== "ready");
      });
      gate.hidden = true; chips.hidden = true;
      noteEl.placeholder = PLACE[decision || "no-go"];
      if (decision === "go-with-risks" && reasons.length) {
        chips.hidden = false;
        chips.innerHTML = reasons.map(function (r) { return '<button type="button" class="dp-chip" data-accept="' + esc(r.text) + '">' + esc(r.text) + "</button>"; }).join("");
      }
      save.disabled = !decision || noteEl.value.trim().length < 3;
    }
    $$(".dp-stp button", fig).forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.dataset.k;
        S[k] = Math.max(0, Math.min(MAX[k], S[k] + +b.dataset.d));
        foot.textContent = "Saved with your name, the time and the numbers above. A sign-off is never edited; a new one is added on top.";
        render();
      });
    });
    decs.forEach(function (b) {
      b.addEventListener("click", function () {
        if (b.dataset.dec === "go" && call !== "ready") {
          decision = ""; paintDecision();
          gate.hidden = false;
          gate.textContent = "Dumpling’s reading is " + WORDS[call] + ". To release anyway, choose Go with risks and name the risks you accept.";
          return;
        }
        decision = b.dataset.dec;
        paintDecision();
      });
    });
    chips.addEventListener("click", function (e) {
      var c = e.target.closest("[data-accept]");
      if (!c) return;
      var line = "Accepting: " + c.dataset.accept + ".";
      if (noteEl.value.indexOf(line) < 0) noteEl.value = (noteEl.value.trim() ? noteEl.value.trim() + " " : "") + line;
      c.classList.add("is-on");
      paintDecision();
    });
    noteEl.addEventListener("input", paintDecision);
    save.addEventListener("click", function () {
      if (save.disabled) return;
      var words = { go: "Go", "go-with-risks": "Go with risks", "no-go": "No-go" }[decision];
      foot.textContent = words + ", saved with your name, the time and these numbers, beside Dumpling’s reading of " + WORDS[call] + ". To change it, add a new sign-off on top.";
      decision = ""; noteEl.value = ""; paintDecision();
    });
    render();
  })();
})();
