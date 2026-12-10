/* Wire case study: wires up the live figures. Each one builds the first time it comes
   near the screen and pauses when it leaves (Study.onVisible), and each one is a port of
   Wire's own logic, with the original constants. */
import { initHero } from "./hero.js";
import { initEngine } from "./engine.js";
import { initTypewriter } from "./typewriter.js";
import { initShapes } from "./shapes.js";
import { initDashboard } from "./dashboard.js";
import { initCompiler } from "./compiler.js";
import { initDots } from "./dotsfig.js";
import { initEditGuard } from "./editguard.js";
import { initWhatsApp } from "./whatsapp.js";
import { initWebhook } from "./webhook.js";
import { initBilling } from "./billing.js";
import { initHover } from "./hover.js";
import { initContrast, initComponents } from "./design.js";

const ready = () => new Promise((res) => {
  if (window.Study) return res();
  document.addEventListener("DOMContentLoaded", () => res(), { once: true });
});

await ready();

const run = (name, fn, ...args) => {
  if (!args[0]) return;
  try { fn(...args); } catch (e) { console.error(`wire: ${name} failed`, e); }
};
const q = (s) => document.querySelector(s);
run("hero", initHero, q("#hero"));
run("typewriter", initTypewriter, q("#ft"));
run("shapes", initShapes, q("#fs"));
run("dashboard", initDashboard, q("#fd"));
run("edits", initEditGuard, q("#fx"));
run("whatsapp", initWhatsApp, q("#fw"));
run("engine", initEngine, q("#fe"));
run("compiler", initCompiler, q("#fc"));
run("webhook", initWebhook, q("#fm"));
run("billing", initBilling, q("#fb"));
run("contrast", initContrast, q("[data-contrast]"));
run("dots", initDots, q("#fg"));
run("hover", initHover, q("#fh"));
run("components", initComponents, q("#fk"));
