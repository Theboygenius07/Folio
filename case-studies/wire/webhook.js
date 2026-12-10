/* A payment notification's path, live. Ported: the signature check (HMAC-SHA512 of the raw
   body, hex, compared in constant time), the order of the checks and what each answers,
   kobo to naira, the reference decoder, and counting each reference once. The key is the
   one the tests use. The 11 tests are the originals, run here in the browser. */
import { S, $, $$, tabs, naira } from "./util.js";
import { hmac } from "./hmac.js";

const KEY = "test-secret-key", WRONG = "wrong-secret"; // both straight from the tests
const hexOf = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const hmac512 = async (secret, body) => hexOf(await hmac("SHA-512", secret, body));
/* the check itself: no header or no secret is a no; different lengths are a no without comparing; else every byte is compared */
async function verifySignature(raw, signature, secret) {
  if (!signature || !secret) return false;
  const expected = await hmac512(secret, raw);
  if (expected.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  return diff === 0;
}
/* the reference decoder, line for line: the tier delimiter first, then the underscore, then a bare slug */
function parseSaleReference(reference) {
  if (reference.includes("--")) { const [flowSlug, tierId] = reference.split("--"); return { flowSlug, tierId }; }
  if (reference.includes("_")) return { flowSlug: reference.split("_")[0] };
  return { flowSlug: reference };
}

const uuid = () => { // v4, built from getRandomValues so it also works off a secure origin
  const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
const rnd = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, n);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fresh = () => ({
  "7f3a9c2e": { title: "Hackathon tickets", cap: 100, sold: 12, revenue: 60000, refs: [] },
  "b41d09e7": { title: "Saturday event", cap: 120, sold: 44, revenue: 194000, refs: [], tiers: { "vip-3f1a": { name: "VIP", sold: 3, cap: 20 }, "regular-c2d8": { name: "Regular", sold: 41, cap: 100 } } },
});
const KINDS = {
  bare: { ref: () => "7f3a9c2e", kobo: 500000, note: "A page's own payment link carries the bare slug." },
  buyer: { ref: () => `7f3a9c2e_${rnd(6)}`, kobo: 500000, note: "One buyer's payment: slug, underscore, 6 random characters." },
  tier: { ref: () => `b41d09e7--vip-3f1a--${rnd(6)}`, kobo: 1000000, note: "A tier purchase: slug, tier and suffix, split by 2 hyphens." },
  renewal: { ref: () => `charge-${uuid()}-${Date.now()}`, kobo: 300000, note: "A renewal, already counted when it was charged." },
};

export function initWebhook(fig) {
  const bodyEl = $("[data-fm-body]", fig), sigEl = $("[data-fm-sig]", fig), stepsEl = $("[data-fm-steps]", fig);
  const recEl = $("[data-fm-rec]", fig), codeEl = $("[data-fm-code]", fig), outEl = $("[data-fm-out]", fig);
  stepsEl.classList.add("w-rules");
  let pages = fresh(), kind = "bare", ref = KINDS.bare.ref(), bad = new Set(), busy = false, shownSlug = "7f3a9c2e";

  const payload = () => ({ event: bad.has("event") ? "charge.failed" : "charge.success", data: { reference: ref, amount: KINDS[kind].kobo, status: "success" } });
  const raw = (p) => JSON.stringify(p);
  /* what goes over the wire: the body, and the header Paystack would sign it with */
  async function wire() {
    const p = payload();
    const signedBody = raw(p);
    const sent = bad.has("tamper") ? raw({ ...p, data: { ...p.data, amount: p.data.amount * 10 } }) : signedBody;
    const header = bad.has("nosig") ? null : await hmac512(bad.has("key") ? WRONG : KEY, signedBody);
    return { sent, header, p: JSON.parse(sent) };
  }

  async function drawBody() {
    const { sent, header, p } = await wire();
    const d = p.data;
    bodyEl.innerHTML = `{
  <i>"event"</i>: ${bad.has("event") ? `<mark>"${p.event}"</mark>` : `"${p.event}"`},
  <i>"data"</i>: {
    <i>"reference"</i>: "${esc(d.reference)}",
    <i>"amount"</i>: ${bad.has("tamper") ? `<mark>${d.amount}</mark>` : d.amount},
    <i>"status"</i>: "${d.status}"
  }
}`;
    sigEl.textContent = header ? `${header.slice(0, 40)}… (${header.length} hex characters)` : "missing";
    return { sent, header, p };
  }

  function drawRec(slug, bumped) {
    const pg = pages[slug];
    if (!pg) {
      recEl.innerHTML = `<p class="none">No page has the slug <code>${esc(slug.slice(0, 18))}&hellip;</code>, so nothing is counted here. On purpose: the run that charged this renewal counted it already.</p>`;
      return;
    }
    const tiers = pg.tiers ? Object.values(pg.tiers).map((t) => `<p class="sm">${t.name}: ${t.sold}/${t.cap}</p>`).join("") : "";
    recEl.innerHTML = `<p class="t">${pg.title}</p><p class="big${bumped ? " bump" : ""}">${pg.sold}/${pg.cap}</p><p class="sm">sold · ${naira(pg.revenue)}</p>${tiers}
      <p class="refs">References counted: ${pg.refs.length}${pg.refs.slice(-3).map((r) => `<code>${esc(r)}</code>`).join("")}</p>`;
  }

  const li = (cls, title, detail) => `<li class="${cls}"><div><b>${title}</b>${detail ? `<span>${detail}</span>` : ""}</div></li>`;
  const ALL = ["The signature matches", "The body is JSON", "A successful charge", "Paid, with a reference and an amount", "Kobo to naira", "The reference decodes", "Not counted before", "Counted", "The seller's own system"];
  const idle = () => { stepsEl.innerHTML = ALL.map((t) => li("is-skip", t, "")).join(""); };

  async function send() {
    if (busy) return;
    busy = true;
    const { sent, header } = await drawBody();
    const out = [];
    let code = 200, bumped = false;
    const done = () => {
      while (out.length < ALL.length) out.push(li("is-skip", ALL[out.length], ""));
      codeEl.textContent = String(code);
      paint(out, () => { drawRec(shownSlug, bumped); busy = false; });
    };
    const ok = await verifySignature(sent, header, KEY);
    out.push(li(ok ? "is-ok" : "is-no", "The signature matches", ok ? "HMAC-SHA512 of the raw body, compared in constant time" : (!header ? "no signature header. Answered 401." : "it was made over other bytes, or with another key. Answered 401.")));
    if (!ok) { code = 401; return done(); }
    let p;
    try { p = JSON.parse(sent); } catch { out.push(li("is-no", "The body is JSON", "Answered 400.")); code = 400; return done(); }
    out.push(li("is-ok", "The body is JSON", ""));
    if (p.event !== "charge.success") { out.push(li("is-no", "A successful charge", `this is <code>${esc(p.event)}</code>. Answered 200 anyway, so Paystack doesn't retry it; nothing else happens.`)); return done(); }
    out.push(li("is-ok", "A successful charge", ""));
    const { reference, amount, status } = p.data;
    if (status !== "success" || !reference || typeof amount !== "number") { out.push(li("is-no", "Paid, with a reference and an amount", "Answered 200; nothing else happens.")); return done(); }
    out.push(li("is-ok", "Paid, with a reference and an amount", ""));
    const paid = amount / 100;
    out.push(li("is-ok", "Kobo to naira", `${amount.toLocaleString("en-NG")} kobo is ${naira(paid)}`));
    const { flowSlug, tierId } = parseSaleReference(reference);
    shownSlug = flowSlug;
    out.push(li("is-ok", "The reference decodes", `page <code>${esc(flowSlug.length > 18 ? flowSlug.slice(0, 18) + "…" : flowSlug)}</code>${tierId ? `, tier <code>${esc(tierId)}</code>` : ""}. ${KINDS[kind].note}`));
    const pg = pages[flowSlug];
    if (!pg || (tierId && !pg.tiers?.[tierId])) { out.push(li("is-skip", "Not counted before", "no such page")); out.push(li("is-skip", "Counted", "nothing to count")); out.push(li("is-skip", "The seller's own system", "")); return done(); }
    if (pg.refs.includes(reference)) { out.push(li("is-no", "Not counted before", "this reference was counted already. The record comes back unchanged, and the answer is still 200.")); out.push(li("is-skip", "Counted", "")); out.push(li("is-skip", "The seller's own system", "")); return done(); }
    out.push(li("is-ok", "Not counted before", ""));
    pg.refs.push(reference); pg.sold += 1; pg.revenue += paid;
    if (tierId) pg.tiers[tierId].sold += 1;
    bumped = true;
    out.push(li("is-ok", "Counted", `sold +1, revenue +${naira(paid)}${tierId ? `, ${pg.tiers[tierId].name} +1` : ""}`));
    out.push(li("is-ok", "The seller's own system", "if one is connected, an agent updates it now. If that fails, the answer is still 200."));
    return done();
  }

  // the checks light one after another, unless motion is reduced
  function paint(items, end) {
    if (S().reduce) { stepsEl.innerHTML = items.join(""); end(); return; }
    let i = 0;
    stepsEl.innerHTML = ALL.map((t) => li("is-skip", t, "")).join("");
    const tick = () => {
      const n = stepsEl.children[i];
      if (n) n.outerHTML = items[i];
      i++;
      if (i < items.length) setTimeout(tick, 140); else end();
    };
    tick();
  }

  tabs($("[role=tablist]", fig), (b) => {
    kind = b.dataset.ref; ref = KINDS[kind].ref();
    shownSlug = parseSaleReference(ref).flowSlug;
    codeEl.textContent = "none yet"; idle(); drawBody(); drawRec(shownSlug);
  });
  $$("[data-bad]", fig).forEach((b) => b.addEventListener("click", () => {
    const k = b.dataset.bad, on = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", String(on));
    if (on) bad.add(k); else bad.delete(k);
    codeEl.textContent = "none yet"; idle(); drawBody();
  }));
  $("[data-fm-send]", fig).addEventListener("click", send);
  $("[data-fm-new]", fig).addEventListener("click", () => { ref = KINDS[kind].ref(); shownSlug = parseSaleReference(ref).flowSlug; codeEl.textContent = "none yet"; idle(); drawBody(); drawRec(shownSlug); });

  /* ---------- the 11 tests, as written ---------- */
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const TESTS = [
    ["Reading a reference", "treats a bare slug as a single-price or recurring page's reference", async () => eq(parseSaleReference("a1b2c3d4"), { flowSlug: "a1b2c3d4" })],
    ["Reading a reference", "splits a tier-purchase reference into the page's slug and the tier", async () => eq(parseSaleReference("a1b2c3d4--vip-9f3a--1a2b3c"), { flowSlug: "a1b2c3d4", tierId: "vip-9f3a" })],
    ["Reading a reference", "strips the random suffix from a reference made after a price edit", async () => eq(parseSaleReference("a1b2c3d4_9f3a1a2b"), { flowSlug: "a1b2c3d4" })],
    ["Reading a reference", "checks the tier delimiter first, so a '_' anywhere in a tier reference can't hijack the split", async () => eq(parseSaleReference("slug--tier_x--suffix"), { flowSlug: "slug", tierId: "tier_x" })],
    ["Reading a reference", "only makes references Paystack accepts (letters, numbers and -.=_)", async () => ["a1b2c3d4", "a1b2c3d4--vip-9f3a--1a2b3c", "a1b2c3d4_9f3a1a2b"].every((r) => /^[a-zA-Z0-9\-.=_]+$/.test(r))],
    ["Checking a signature", "accepts a correctly signed body", async () => { const b = JSON.stringify({ event: "charge.success" }); return (await verifySignature(b, await hmac512(KEY, b), KEY)) === true; }],
    ["Checking a signature", "rejects a signature made with the wrong secret", async () => { const b = JSON.stringify({ event: "charge.success" }); return (await verifySignature(b, await hmac512(WRONG, b), KEY)) === false; }],
    ["Checking a signature", "rejects a signature for a tampered body", async () => { const b = JSON.stringify({ event: "charge.success" }), t = JSON.stringify({ event: "charge.failed" }); return (await verifySignature(b, await hmac512(KEY, t), KEY)) === false; }],
    ["Checking a signature", "rejects when the signature header is missing", async () => (await verifySignature(JSON.stringify({ event: "charge.success" }), null, KEY)) === false],
    ["Checking a signature", "rejects when no secret is configured", async () => { const b = JSON.stringify({ event: "charge.success" }); return (await verifySignature(b, await hmac512(KEY, b), undefined)) === false; }],
    ["Checking a signature", "rejects a signature of a different length without throwing", async () => { try { return (await verifySignature(JSON.stringify({ event: "charge.success" }), "short", KEY)) === false; } catch { return false; } }],
  ];
  $("[data-fm-tests]", fig).addEventListener("click", async () => {
    outEl.hidden = false;
    outEl.innerHTML = "";
    let pass = 0;
    const t0 = performance.now();
    for (const [group, name, fn] of TESTS) {
      let ok = false;
      try { ok = await fn(); } catch { ok = false; }
      if (ok) pass++;
      outEl.insertAdjacentHTML("beforeend", `<li class="${ok ? "is-ok" : "is-no"}"><i class="w-mark" aria-hidden="true"></i><div>${name}<small>${group} · ${ok ? "passed" : "failed"}</small></div></li>`);
    }
    outEl.insertAdjacentHTML("afterbegin", `<li class="sum">${pass} of ${TESTS.length} passed, in ${Math.max(1, Math.round(performance.now() - t0))}ms</li>`);
  });

  idle(); drawBody(); drawRec(shownSlug);
}
