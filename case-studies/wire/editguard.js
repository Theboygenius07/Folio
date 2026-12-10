/* The edit rules, live. A line-for-line port of the code that applies an edit to a page:
   the model only turns a sentence into fields, and everything below decides whether the
   change is allowed. The messages are the originals' (a dash in one is set as a spaced en
   dash). Each sentence comes with the fields the model would pass for it. */
import { $, $$, tabs, naira } from "./util.js";

const SLUG = { one: "7f3a9c2e", tiers: "b41d09e7" };
const fresh = () => ({
  one: { kind: "one", slug: SLUG.one, title: "Hackathon tickets", priceNaira: 5000, ticketCap: 100, ticketsSold: 12 },
  tiers: { kind: "tiers", slug: SLUG.tiers, title: "Saturday event", ticketCap: 120, ticketsSold: 44,
    tiers: [{ id: "vip-3f1a", name: "VIP", priceNaira: 10000, cap: 20, sold: 3 }, { id: "regular-c2d8", name: "Regular", priceNaira: 4000, cap: 100, sold: 41 }] },
});

// What a seller might say, and the fields the model reads out of it
const ASKS = {
  one: [
    { say: "change the price to ₦7,000", patch: { priceNaira: 7000 } },
    { say: "bump the cap to 200", patch: { ticketCap: 200 } },
    { say: "drop the cap to 10", patch: { ticketCap: 10 } },
    { say: "make it free", patch: { priceNaira: 0 }, note: "The tool's own schema asks for a positive number as well, so this is the second guard, not the first." },
    { say: "call it Demo Day tickets", patch: { title: "Demo Day tickets" } },
  ],
  tiers: [
    { say: "raise VIP to ₦12,000", patch: { tiers: [{ id: "vip-3f1a", priceNaira: 12000 }] } },
    { say: "add 50 more Regular tickets", patch: { tiers: [{ id: "regular-c2d8", cap: 150 }] } },
    { say: "cap Regular at 30", patch: { tiers: [{ id: "regular-c2d8", cap: 30 }] } },
    { say: "make VIP free", patch: { tiers: [{ id: "vip-3f1a", priceNaira: 0 }] } },
    { say: "change the price to ₦7,000", patch: { priceNaira: 7000 }, note: "On a tiered page there is no one price, so this has to name a tier." },
  ],
};

const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, n);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/* The port. Returns the same result as the original, plus the trail of checks it made. */
function applyFlowEdit(record, patch) {
  const trail = [];
  const check = (label, ok, detail) => { trail.push({ label, ok, detail }); return ok; };
  if (patch.tiers?.length) {
    if (!check("The page has tiers", !!record.tiers?.length)) return { ok: false, error: "This Flow doesn't use ticket tiers.", trail };
    const updated = record.tiers.map((t) => ({ ...t }));
    for (const pt of patch.tiers) {
      const tier = updated.find((t) => t.id === pt.id);
      if (!check("The tier exists", !!tier, tier ? tier.name : pt.id)) return { ok: false, error: `Unknown ticket tier "${pt.id}".`, trail };
      if (pt.priceNaira !== undefined) {
        if (!check("A tier's price is above zero", pt.priceNaira > 0, naira(pt.priceNaira))) return { ok: false, error: "Tier price must be greater than zero.", trail };
        tier.priceNaira = pt.priceNaira;
      }
      if (pt.cap !== undefined) {
        if (!check("A tier's cap is not below its sales", pt.cap >= tier.sold, `${pt.cap} against ${tier.sold} sold`)) return { ok: false, error: `Can't set "${tier.name}"'s cap below tickets already sold (${tier.sold}).`, trail };
        tier.cap = pt.cap;
      }
      if (pt.name !== undefined) tier.name = pt.name;
    }
    const total = updated.reduce((s, t) => s + t.cap, 0);
    return { ok: true, record: { ...record, tiers: updated, ticketCap: total, ...(patch.title !== undefined ? { title: patch.title } : {}) }, trail, total };
  }
  if (!check("A tiered page takes tier edits only", !(record.tiers?.length && (patch.priceNaira !== undefined || patch.ticketCap !== undefined))))
    return { ok: false, error: "This Flow uses ticket tiers – edit a specific tier's price or cap instead.", trail };
  if (patch.ticketCap !== undefined && !check("The cap is not below what's sold", patch.ticketCap >= record.ticketsSold, `${patch.ticketCap} against ${record.ticketsSold} sold`))
    return { ok: false, error: `Can't set the cap below tickets already sold (${record.ticketsSold}).`, trail };
  if (patch.priceNaira !== undefined && !check("The price is above zero", patch.priceNaira > 0, naira(patch.priceNaira)))
    return { ok: false, error: "Price must be greater than zero.", trail };
  if (!check("There's something to change", !(patch.title === undefined && patch.priceNaira === undefined && patch.ticketCap === undefined)))
    return { ok: false, error: "Nothing to change.", trail };
  let newRef = null;
  if (patch.priceNaira !== undefined && patch.priceNaira !== record.priceNaira) newRef = `${record.slug}_${hex(6)}`; // "_" so it can't read as a tier sale
  return { ok: true, record: { ...record, ...patch }, trail, newRef };
}

/* The checks each path can make, in order, so the ones not reached can be shown greyed */
const PATH = {
  tier: ["The page has tiers", "The tier exists", "A tier's price is above zero", "A tier's cap is not below its sales"],
  top: ["A tiered page takes tier edits only", "The cap is not below what's sold", "The price is above zero", "There's something to change"],
};

export function initEditGuard(fig) {
  const recEl = $("[data-fx-rec]", fig), asksEl = $("[data-fx-asks]", fig), ownEl = $("[data-fx-own]", fig);
  const patchEl = $("[data-fx-patch]", fig), rulesEl = $("[data-fx-rules]", fig), outEl = $("[data-fx-out]", fig);
  rulesEl.classList.add("w-rules"); outEl.classList.add("w-out");
  let state = fresh(), kind = "one", changed = new Set();

  const drawRec = () => {
    const r = state[kind];
    const hi = (k) => (changed.has(k) ? " is-new" : "");
    let h = `<p class="t">${esc(r.title)}</p>`;
    if (kind === "one") {
      h += `<div class="row${hi("price")}"><span>Price</span><span>${naira(r.priceNaira)}</span></div>
        <div class="row${hi("cap")}"><span>Sold / cap</span><span>${r.ticketsSold}/${r.ticketCap}</span></div>
        <div class="row${hi("link")}"><span>Payment link</span><span>${esc(r.ref || r.slug)}</span></div>`;
    } else {
      h += `<p class="rows-h">TIERS</p>` + r.tiers.map((t) => `<div class="row${hi(t.id)}"><span>${esc(t.name)}</span><span>${naira(t.priceNaira)} · ${t.sold}/${t.cap}</span></div>`).join("")
        + `<div class="row${hi("cap")}"><span>Total cap</span><span>${r.ticketsSold}/${r.ticketCap}</span></div>`;
    }
    recEl.innerHTML = h;
  };

  const drawOwn = () => {
    const r = state[kind];
    ownEl.innerHTML = kind === "one"
      ? `<label>Price, ₦<input type="number" inputmode="numeric" data-o="price" placeholder="${r.priceNaira}" /></label><label>Cap<input type="number" inputmode="numeric" data-o="cap" placeholder="${r.ticketCap}" /></label><button type="button" data-o="go">Try it</button>`
      : `<label>Tier<select data-o="tier">${r.tiers.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join("")}</select></label><label>Price, ₦<input type="number" inputmode="numeric" data-o="price" /></label><label>Cap<input type="number" inputmode="numeric" data-o="cap" /></label><button type="button" data-o="go">Try it</button>`;
    $("[data-o=go]", ownEl).addEventListener("click", () => {
      const num = (k) => { const v = $(`[data-o=${k}]`, ownEl).value.trim(); return v === "" ? undefined : Number(v); };
      const price = num("price"), cap = num("cap");
      let patch;
      if (kind === "one") patch = { ...(price !== undefined ? { priceNaira: price } : {}), ...(cap !== undefined ? { ticketCap: cap } : {}) };
      else patch = { tiers: [{ id: $("[data-o=tier]", ownEl).value, ...(price !== undefined ? { priceNaira: price } : {}), ...(cap !== undefined ? { cap } : {}) }] };
      $$("button", asksEl).forEach((b) => b.setAttribute("aria-pressed", "false"));
      run({ say: null, patch });
    });
  };

  const drawAsks = () => {
    asksEl.innerHTML = ASKS[kind].map((a, i) => `<button type="button" aria-pressed="false" data-i="${i}">&ldquo;${esc(a.say)}&rdquo;</button>`).join("");
  };
  asksEl.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-i]");
    if (!b) return;
    $$("button", asksEl).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    run(ASKS[kind][+b.dataset.i]);
  });

  const fieldsText = (p) => {
    if (p.tiers) { const t = p.tiers[0]; const name = state[kind].tiers?.find((x) => x.id === t.id)?.name || t.id; return `tier ${esc(name)}${t.priceNaira !== undefined ? `, price ${t.priceNaira}` : ""}${t.cap !== undefined ? `, cap ${t.cap}` : ""}`; }
    const parts = [];
    if (p.title !== undefined) parts.push(`title &ldquo;${esc(p.title)}&rdquo;`);
    if (p.priceNaira !== undefined) parts.push(`price ${p.priceNaira}`);
    if (p.ticketCap !== undefined) parts.push(`cap ${p.ticketCap}`);
    return parts.length ? parts.join(", ") : "no fields at all";
  };

  function run(ask) {
    const r = state[kind];
    const res = applyFlowEdit(r, ask.patch);
    patchEl.innerHTML = `${ask.say ? "The model reads it as" : "You asked for"} <code>${fieldsText(ask.patch)}</code>.${ask.note ? ` ${esc(ask.note)}` : ""}`;
    const path = ask.patch.tiers?.length ? PATH.tier : PATH.top;
    const seen = new Map(res.trail.map((t) => [t.label, t]));
    rulesEl.innerHTML = path.map((label) => {
      const t = seen.get(label);
      if (!t) return `<li class="is-skip"><div><b>${label}</b><span>not reached, or not needed for this edit</span></div></li>`;
      return `<li class="${t.ok ? "is-ok" : "is-no"}"><div><b>${label}</b>${t.detail ? `<span>${esc(t.detail)}</span>` : ""}</div></li>`;
    }).join("");
    changed = new Set();
    if (!res.ok) {
      outEl.innerHTML = `<b>Refused.</b> The reply: <q>${esc(res.error)}</q>`;
      drawRec();
      return;
    }
    const before = r;
    state[kind] = res.record;
    let msg = "<b>Saved.</b> ";
    if (kind === "one") {
      if (ask.patch.ticketCap !== undefined) changed.add("cap");
      if (ask.patch.priceNaira !== undefined) changed.add("price");
      if (res.newRef) { state[kind].ref = res.newRef; changed.add("link"); msg += `The price changed, so a new payment link is made for it, under <code>${res.newRef}</code>. The bank account stays as it was.`; }
      else if (ask.patch.priceNaira !== undefined) msg += "Same price as before, so the payment link stays.";
      else msg += ask.patch.title !== undefined ? "Only the title changed, so the payment link stays." : "The cap changed. The payment link stays: it was never tied to how many can sell.";
    } else {
      const t = ask.patch.tiers[0];
      changed.add(t.id);
      if (res.record.ticketCap !== before.ticketCap) changed.add("cap");
      msg += `Nothing new is made: a tier's payment is made when it's bought, at its price then. The total cap is the tiers' caps added up: ${res.total}.`;
    }
    outEl.innerHTML = msg;
    drawRec();
  }

  const reset = () => {
    state = fresh(); changed = new Set();
    drawRec(); drawAsks(); drawOwn();
    patchEl.innerHTML = "Pick something to say, or type your own numbers.";
    const path = kind === "tiers" ? PATH.tier : PATH.top;
    rulesEl.innerHTML = path.map((label) => `<li class="is-skip"><div><b>${label}</b></div></li>`).join("");
    outEl.innerHTML = "";
  };
  tabs($("[role=tablist]", fig), (b) => { kind = b.dataset.kind; changed = new Set(); drawRec(); drawAsks(); drawOwn(); patchEl.innerHTML = "Pick something to say, or type your own numbers."; rulesEl.innerHTML = (kind === "tiers" ? PATH.tier : PATH.top).map((label) => `<li class="is-skip"><div><b>${label}</b></div></li>`).join(""); outEl.innerHTML = ""; });
  $("[data-fx-reset]", fig).addEventListener("click", reset);
  reset();
}
