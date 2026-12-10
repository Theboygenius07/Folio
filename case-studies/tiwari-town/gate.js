/* Fig. 19: the door under the tower.

     the gate's interact(), with window.open and with a hidden link
     DESTINATION_URL, destinationConfigured()

   The panel says what each line of interact() does in plain words, not the code itself. */
import { Study, s, txt, fitSvg, tabs } from "./util.js";

/* What the door does, step by step, in plain words. Each line is one statement of the
   source; the number says which tab step lights it. */
const CODE = {
  before: [
    ["When she presses E:", 0],
    ["If she isn't within 9 m of the door, do nothing.", 1],
    ["Ask the browser for a new window, cut off from this one.", 2],
    ["If nothing comes back, call it a blocked popup and send this tab to the present instead.", 3],
    ["Done.", 4],
  ],
  after: [
    ["When she presses E:", 0],
    ["If she isn't within 9 m of the door, do nothing.", 1],
    ["If the door has nowhere to go yet, do nothing.", 2],
    ["Make a hidden link to the present that opens a new tab, cut off from this one.", 3],
    ["Click it.", 4],
    ["Throw the link away. Done.", 5],
  ],
};
/* what each step does to the tabs */
const STEPS = {
  before: [
    { tab2: false, away: false, say: "She's within 9 m of the door and presses E." },
    { tab2: false, away: false, say: "She's within 9 m of the door and presses E." },
    { tab2: true, away: false, say: "The present opens in a new tab. A cut-off tab hands nothing back, on purpose." },
    { tab2: true, away: true, bad: true, say: "Nothing back looks like a blocked popup, so this tab goes to the present too. The world is gone." },
    { tab2: true, away: true, say: "The goodbye plays over a world she has just lost." },
  ],
  after: [
    { tab2: false, away: false, say: "She's within 9 m of the door and presses E." },
    { tab2: false, away: false, say: "She's within 9 m of the door and presses E." },
    { tab2: false, away: false, say: "The door checks it has somewhere to go before anything opens." },
    { tab2: false, away: false, say: "A hidden link, with the same new tab and the same cut-off." },
    { tab2: true, away: false, say: "The present opens in a new tab. Nothing comes back, so there's nothing to misread." },
    { tab2: true, away: false, say: "This tab keeps its address and its world. She can come back to it." },
  ],
};

export function mountGate(fig) {
  const pre = fig.querySelector(".gt-code");
  const svg = fig.querySelector(".gt-tabs");
  const press = fig.querySelector(".gt-press");
  const tintInk = getComputedStyle(document.body).getPropertyValue("--tint-ink").trim() || "#2a6db0";
  const ink = "#1d1b18", ink2 = "#67625a", ink3 = "#9a958b", rule = "#e0dbd0", bad = "#b8432f";
  let ver = "before", step = 0, timer = null;

  function renderCode() {
    let n = 0;
    pre.innerHTML = CODE[ver].map(([t, k]) => (k ? `<span data-k="${k}" data-n="${++n}">${esc(t)}</span>` : `<span data-k="0" class="c">${esc(t)}</span>`)).join("");
  }
  const esc = (t) => t.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
  function paintCode() {
    const st = STEPS[ver][step];
    pre.querySelectorAll("span").forEach((sp) => {
      const k = +sp.dataset.k;
      sp.classList.toggle("is-on", step > 0 && k === step && !(st.bad && k === step));
      sp.classList.toggle("is-bad", step > 0 && k === step && !!st.bad);
    });
  }

  let V = null;
  fitSvg(svg, (w) => (w < 400 ? 340 : 390), (w, h) => {
    svg.textContent = "";
    const winH = (h - 84) / 2;
    const mk = (y, label) => {
      const g = s("g", { transform: `translate(0 ${y})` }, svg);
      s("rect", { x: 0.75, y: 0.75, width: w - 1.5, height: winH, rx: 6, fill: "#fbfaf6", stroke: rule, "stroke-width": 1.5 }, g);
      s("line", { x1: 0, x2: w, y1: 28, y2: 28, stroke: rule }, g);
      const tabLab = txt(g, 12, 18, label, { fill: ink, "font-size": 12, "font-weight": 600, style: "font-family: var(--font)" });
      const url = txt(g, w - 12, 18, "", { "text-anchor": "end", fill: ink2, "font-size": 11.5, style: "font-family: var(--mono)" });
      const body = s("g", {}, g);
      return { g, url, body, tabLab };
    };
    const t1 = mk(0, "Tab 1");
    const t2 = mk(winH + 14, "Tab 2");
    const says = [h - 44, h - 26, h - 8].map((y) => txt(svg, 0, y, "", { fill: ink, "font-size": 13, style: "font-family: var(--font)" }));
    V = { w, h, winH, t1, t2, says };
    paintTabs();
  });

  function world(g, w, hh) {
    // the Tech Tower, as she sees it when she arrives: the live site's own capture
    s("image", { href: "media/tiwari-town/pin-tech.webp", x: 1.5, y: 29, width: w - 3, height: hh - 30, preserveAspectRatio: "xMidYMid slice" }, g);
  }
  function showcase(g, w, hh, note) {
    s("rect", { x: 1.5, y: 29, width: w - 3, height: hh - 30.5, fill: "#3f5140", rx: 0 }, g);
    txt(g, w / 2, 29 + (hh - 30) / 2 + 4, note, { "text-anchor": "middle", fill: "#e8efe6", "font-size": 12.5, style: "font-family: var(--font)" });
  }
  function paintTabs() {
    if (!V) return;
    const st = STEPS[ver][step];
    const { w, winH, t1, t2, says } = V;
    t1.body.textContent = ""; t2.body.textContent = "";
    if (st.away) { t1.url.textContent = "saleena-3dshowcase.vercel.app"; t1.url.setAttribute("fill", bad); showcase(t1.body, w, winH, "the world was here"); }
    else { t1.url.textContent = "tiwari-nine.vercel.app"; t1.url.setAttribute("fill", ink2); world(t1.body, w, winH); }
    t2.g.setAttribute("opacity", st.tab2 ? 1 : 0.28);
    if (st.tab2) { t2.url.textContent = "saleena-3dshowcase.vercel.app"; showcase(t2.body, w, winH, "the next present"); }
    else { t2.url.textContent = ""; txt(t2.body, w / 2, 29 + (winH - 30) / 2 + 4, "no second tab yet", { "text-anchor": "middle", fill: ink3, "font-size": 12, style: "font-family: var(--font)" }); }
    // the line under the windows, wrapped by hand to at most 3 lines
    const words = (step === 0 ? "Press E at the door to run it." : st.say).split(" ");
    const max = Math.floor(w / 6.9), lines = [""];
    for (const wd of words) {
      const cur = lines[lines.length - 1];
      if (!cur || (cur + " " + wd).length <= max || lines.length === 3) lines[lines.length - 1] = (cur + " " + wd).trim();
      else lines.push(wd);
    }
    says.forEach((el, i) => { el.textContent = lines[i] || ""; el.setAttribute("fill", st.bad ? bad : ink); });
  }

  function setStep(i) { step = i; paintCode(); paintTabs(); }
  function run() {
    clearTimeout(timer);
    const n = STEPS[ver].length;
    if (Study.reduce) { setStep(n - 1); return; }
    let i = 1;
    setStep(i);
    const next = () => { i++; if (i < n) { setStep(i); timer = setTimeout(next, 1500); } };
    timer = setTimeout(next, 1100);
  }
  press.addEventListener("click", run);
  fig.addEventListener("keydown", (e) => { if ((e.key === "e" || e.key === "E") && fig.contains(document.activeElement)) { run(); e.preventDefault(); } });
  tabs(fig.querySelector('[aria-label="Which version"]'), "data-ver", (v) => { clearTimeout(timer); ver = v; renderCode(); setStep(0); });

  renderCode(); setStep(0);
  return { start() {}, stop() { clearTimeout(timer); } };
}
