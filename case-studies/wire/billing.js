/* One subscriber's billing, simulated with Wire's rules: the next charge one cycle on (a
   day, 7 days, or a calendar month), a run every day at 06:00 UTC that charges whatever is
   due, a retry 24 hours after a decline, and a stop after 3 declines in a row. The run is
   drawn at 06:00 exactly. */
import { $, svgEl, tabs, naira } from "./util.js";

const PRICE = 3000, MAX_FAILED_ATTEMPTS = 3, DAY = 864e5;
const START = Date.UTC(2026, 11, 9, 14, 0); // the first payment: 9 Dec 2026, 14:00 UTC, by hand
const SPAN = { daily: 14, weekly: 63, monthly: 182 }; // how many days to draw

function addCycle(date, frequency) { // as written: days for daily and weekly, the calendar for monthly
  const next = new Date(date);
  if (frequency === "daily") next.setUTCDate(next.getUTCDate() + 1);
  else if (frequency === "weekly") next.setUTCDate(next.getUTCDate() + 7);
  else next.setUTCMonth(next.getUTCMonth() + 1);
  return next;
}

function simulate(freq, declines, reusable) {
  const ev = [{ t: START, kind: "first", text: `paid ${naira(PRICE)} by card, by hand` }];
  if (!reusable) {
    ev.push({ t: START + 60e3, kind: "flag", text: "card can't be charged again: no subscription is saved, and the dashboard says so" });
    return { ev, status: "never billed", charged: 0, fails: 0, sum: PRICE };
  }
  let next = addCycle(new Date(START), freq).getTime(), status = "active", failed = 0, attempt = 0, charged = 0, sum = PRICE;
  ev.push({ t: START + 60e3, kind: "save", text: `saved; next charge due ${fmt(next)}` });
  const end = START + SPAN[freq] * DAY;
  for (let run = Date.UTC(2026, 11, 10, 6, 0); run <= end; run += DAY) {
    if (status !== "active" || next > run) continue;
    attempt++;
    const declined = declines > 0 && attempt >= 2 && attempt < 2 + declines; // declines start at the second renewal
    if (declined) {
      failed++;
      if (failed >= MAX_FAILED_ATTEMPTS) { status = "past due"; ev.push({ t: run, kind: "stop", text: `declined, ${failed} in a row: marked past due and taken out of the due set` }); }
      else { next = run + DAY; ev.push({ t: run, kind: "no", text: `declined (${failed} in a row); tried again 24 hours later` }); }
    } else {
      failed = 0; charged++; sum += PRICE;
      next = addCycle(new Date(run), freq).getTime();
      ev.push({ t: run, kind: "ok", text: `charged ${naira(PRICE)}; next due ${fmt(next)}` });
    }
  }
  return { ev, status, charged, fails: failed, sum };
}
function fmt(t) { const d = new Date(t); return `${d.getUTCDate()} ${d.toLocaleString("en-GB", { month: "short", timeZone: "UTC" })}, ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`; }

export function initBilling(fig) {
  const svg = $("[data-fb-svg]", fig), log = $("[data-fb-log]", fig);
  const R = (k) => $(`[data-fb="${k}"]`, fig);
  let freq = "monthly", declines = 0, reusable = true;

  const draw = () => {
    const res = simulate(freq, declines, reusable);
    const W = Math.max(320, svg.getBoundingClientRect().width || 960), H = 170, L = 8, RT = W - 8, Y = 92;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = "";
    const days = SPAN[freq], x = (t) => L + ((t - START) / (days * DAY)) * (RT - L);
    svgEl("line", { class: "ax", x1: L, y1: Y, x2: RT, y2: Y }, svg);
    // every daily run is a tick; label the start of each month, or each week for the short spans
    for (let d = 1; d <= days; d++) {
      const t = Date.UTC(2026, 11, 9 + d, 6, 0), xx = x(t);
      svgEl("line", { class: "tick", x1: xx, y1: Y - 3, x2: xx, y2: Y + 3 }, svg);
      const dt = new Date(t);
      const label = freq === "monthly" ? dt.getUTCDate() === 1 : freq === "weekly" ? (d % 7 === 1) : true;
      if (label && (freq !== "daily" || d % 2 === 1)) svgEl("text", { class: "num", x: xx, y: Y + 22, "text-anchor": "middle" }, svg).textContent = freq === "monthly" ? dt.toLocaleString("en-GB", { month: "short", timeZone: "UTC" }) : `${dt.getUTCDate()} ${dt.toLocaleString("en-GB", { month: "short", timeZone: "UTC" })}`;
    }
    svgEl("text", { class: "lab", x: L, y: Y + 44 }, svg).textContent = "each tick is the 06:00 run";
    let prevNo = null;
    res.ev.forEach((e) => {
      const xx = x(e.t);
      if (e.kind === "first") svgEl("circle", { class: "first", cx: xx, cy: Y, r: 6 }, svg);
      else if (e.kind === "ok") svgEl("circle", { class: "ok", cx: xx, cy: Y, r: 6 }, svg);
      else if (e.kind === "no") { svgEl("circle", { class: "no", cx: xx, cy: Y, r: 6 }, svg); svgEl("path", { class: "no-x", d: `M${xx - 3},${Y - 3} L${xx + 3},${Y + 3} M${xx + 3},${Y - 3} L${xx - 3},${Y + 3}` }, svg); }
      else if (e.kind === "stop") svgEl("rect", { class: "stop", x: xx - 6, y: Y - 6, width: 12, height: 12 }, svg);
      // a dotted arc for every retry: from each decline to the run 24 hours later, whatever it brought
      const charge = e.kind === "no" || e.kind === "ok" || e.kind === "stop";
      if (prevNo !== null && charge) svgEl("path", { class: "wait", d: `M${prevNo},${Y - 12} Q${(prevNo + xx) / 2},${Y - 34} ${xx},${Y - 12}` }, svg);
      if (charge) prevNo = e.kind === "no" ? xx : null;
    });
    const flag = res.ev.find((e) => e.kind === "flag" || e.kind === "stop");
    const flagText = flag && (flag.kind === "stop" ? "past due" : "flagged on the dashboard");
    // a flag at the first payment shares its line, after the label, instead of printing over it
    const atStart = flag && x(flag.t) - x(START) < 120;
    if (flag && !atStart) svgEl("text", { class: "flag", x: Math.min(x(flag.t) + 12, RT - 150), y: Y - 22 }, svg).textContent = flagText;
    const first = svgEl("text", { x: x(START), y: Y - 22 }, svg);
    svgEl("tspan", { class: "lab" }, first).textContent = "first payment";
    if (atStart) svgEl("tspan", { class: "flag", dx: 10 }, first).textContent = flagText;
    log.innerHTML = res.ev.map((e) => `<li><span>${fmt(e.t)}</span><span>${e.text}</span></li>`).join("");
    R("status").textContent = res.status; R("n").textContent = res.charged; R("fails").textContent = res.fails; R("sum").textContent = naira(res.sum);
  };

  const [fTabs, dTabs] = fig.querySelectorAll("[role=tablist]");
  tabs(fTabs, (b) => { freq = b.dataset.f; draw(); });
  tabs(dTabs, (b) => { declines = +b.dataset.d; draw(); });
  tabs($("[data-reuse]", fig).parentElement, (b) => { reusable = b.dataset.reuse === "1"; draw(); }, "aria-pressed");
  new ResizeObserver(() => draw()).observe(svg);
  draw();
}
