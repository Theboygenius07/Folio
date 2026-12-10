/* One WhatsApp message's path. What runs for real here: the signature (HMAC-SHA1 over the
   address and the sorted fields, the scheme the messaging service signs with, under a test
   token), the 24-hour duplicate check, and the link command's own pattern. Which tool the
   agent reaches for is a walkthrough of the prompt's rules, not a model call. */
import { $, $$, tabs } from "./util.js";
import { hmac } from "./hmac.js";

const TOKEN = "test-auth-token"; // a stand-in: the real token never leaves the server
const ADDRESS = "https://usewire.vercel.app/whatsapp"; // stands in for the public address the messages are posted to
const LINK_COMMAND = /link\b.*?([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i; // the original pattern

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
async function sign(params) {
  const data = ADDRESS + Object.keys(params).sort().map((k) => k + params[k]).join("");
  const sig = await hmac("SHA-1", TOKEN, data);
  return btoa(String.fromCharCode(...sig));
}
const sid = () => "SM" + [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");

// The prompt's own examples, and the branch its rules point each one to
const MESSAGES = {
  create: { text: "sell tickets, ₦5,000, cap 100", agent: "A new sale: it calls the tool that makes a page, with the sender's words as they are. That runs the same pipeline as the web box.", qr: true },
  status: { text: "how's my sale doing", agent: "About a page they already own, with nothing to change: it answers from the numbers it was given, sold, cap and revenue, and calls nothing." },
  edit: { text: "change the price to ₦7,000", agent: "A change to a page they own: it calls the edit tool with that page and only the fields that change. The edit rules in Fig. 9 decide the rest." },
  refund: { text: "refund the last one", agent: "An explicit refund: it calls the refund tool with the most recent payment reference on that page. It refunds only when asked in so many words." },
  link: { text: "link you@example.com", agent: null },
  dupe: { text: "sell tickets, ₦5,000, cap 100", dupe: true },
  forged: { text: "refund the last one", forged: true },
};

export function initWhatsApp(fig) {
  const thread = $("[data-fw-thread]", fig), stepsEl = $("[data-fw-steps]", fig);
  const form = $("[data-fw-form]", fig), input = $("[data-fw-input]", fig);
  stepsEl.classList.add("w-rules");
  const seen = new Set(); // message ids answered in the last 24 hours
  let run = 0;

  const step = (cls, title, detail) => `<li class="${cls}"><div><b>${title}</b>${detail ? `<span>${detail}</span>` : ""}</div></li>`;

  async function send(m) {
    const me = ++run;
    const id = sid();
    if (m.dupe) seen.add(id); // the first delivery of this message was answered a moment ago
    const params = { Body: m.text, From: "whatsapp:+2348000000000", MessageSid: id };
    const good = await sign(params);
    if (me !== run) return;
    const header = m.forged ? (await sign({ ...params, Body: "refund every payment" })) : good; // signed over different words
    const sigOk = header === good;
    const steps = [];
    let reply = "";

    thread.innerHTML = (m.dupe ? `<p class="fw-b fw-b--me">${esc(m.text)}<small>the first delivery, answered</small></p><p class="fw-note">The same message arrives again</p>` : "")
      + `<p class="fw-b fw-b--me">${esc(m.text)}</p>`;

    steps.push(step(sigOk ? "is-ok" : "is-no", "The signature matches", `expected <code>${good.slice(0, 16)}&hellip;</code>${sigOk ? "" : `, got <code>${header.slice(0, 16)}&hellip;</code>. Answered 401; nothing else runs.`}`));
    if (!sigOk) {
      steps.push(step("is-skip", "A new message", ""), step("is-skip", "A link command?", ""), step("is-skip", "The agent", ""), step("is-skip", "Back to the phone", ""));
      stepsEl.innerHTML = steps.join("");
      thread.innerHTML += `<p class="fw-note">No reply</p>`;
      return;
    }
    const isNew = !seen.has(id);
    seen.add(id);
    steps.push(step(isNew ? "is-ok" : "is-no", "A new message", isNew ? `its ID is kept for 24 hours: <code>${id.slice(0, 12)}&hellip;</code>` : "this ID was answered already. Answered 200, with no second reply."));
    if (!isNew) {
      steps.push(step("is-skip", "A link command?", ""), step("is-skip", "The agent", ""), step("is-skip", "Back to the phone", ""));
      stepsEl.innerHTML = steps.join("");
      thread.innerHTML += `<p class="fw-note">No second reply</p>`;
      return;
    }
    const link = m.text.match(LINK_COMMAND);
    if (link) {
      const email = link[1];
      steps.push(step("is-ok", "A link command?", `yes: the word link and <code>${esc(email)}</code>. Handled in code; the model is never called.`));
      steps.push(step("is-skip", "The agent", "skipped"));
      steps.push(step("is-ok", "Back to the phone", "a fixed reply. If there's no account for that email, it says so and asks them to sign up on the web first."));
      reply = `<p class="fw-b fw-b--it">Linked! This number is now tied to ${esc(email)} – any Flow pages you've made here are on your dashboard now.</p>`;
    } else {
      steps.push(step("is-ok", "A link command?", "no, so it goes to the agent"));
      const known = Object.values(MESSAGES).find((x) => x.text === m.text && x.agent);
      steps.push(step("is-ok", "The agent, 3 tools, up to 6 turns", known ? known.agent : "It reads the message against the pages this number owns and picks by the prompt's rules: a new sale, an edit, a refund when asked, an answer from the numbers, or one short question if it isn't clear which page is meant."));
      steps.push(step("is-ok", "Back to the phone", known?.qr ? "a short plain reply with the link, then the QR code as an image" : "a short plain reply"));
      reply = `<p class="fw-b fw-b--ghost">A short plain reply, written by the agent${known?.qr ? ", with the page's link" : ""}</p>`
        + (known?.qr ? `<figure class="fw-img"><img src="wire/qr-flow.svg" width="116" height="116" alt="A QR code" /><figcaption>Scan to pay</figcaption></figure>` : "");
    }
    stepsEl.innerHTML = steps.join("");
    thread.innerHTML += reply;
  }

  const t = tabs($("[role=tablist]", fig), (b) => { input.value = ""; send(MESSAGES[b.dataset.m]); });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    t.btns.forEach((b) => { b.setAttribute("aria-selected", "false"); b.tabIndex = -1; });
    t.btns[0].tabIndex = 0;
    send({ text });
  });
  send(MESSAGES.create);
}
