/* Fig. 11: is the pointer on her? Two answers, timed in this browser.
   The column stands in for her and is built to her triangle count. The grid
   bake and the ray march are main.js:182, 212-264, ported line for line:
   a 4 cm occupancy grid from her vertices, marched at half a cell. The other
   answer is three.js's own Mesh.raycast, which walks every triangle.
   Hover eases the rim 1.00 -> 1.26 at 3 per second (main.js:161, 862-866). */
import * as THREE from "three";
import { sampleCamera } from "./rig.js";
import { makeRenderer, addLights, greenEnvironment, marbleMaterial, graniteMaterial, rockGeometry } from "./scene-kit.js";

const PICK_CELL = 0.04;   // main.js:182
const HOVER_RIM = 0.26;   // main.js:161
const T = 0.5;            // where on the scroll the camera sits

/* the stand-in, at 90,000 triangles: (301 - 1) rings x 150 segments x 2 */
function denseColumn() {
  const prof = [
    [0.00, 0.00], [0.15, 0.00], [0.16, 0.06], [0.14, 0.30], [0.15, 0.70], [0.175, 0.95],
    [0.15, 1.18], [0.18, 1.44], [0.16, 1.56], [0.07, 1.64], [0.065, 1.70], [0.105, 1.78],
    [0.11, 1.87], [0.085, 1.96], [0.03, 2.00], [0.00, 2.00],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const pts = new THREE.SplineCurve(prof).getPoints(300);
  pts[0].set(0, 0); pts[pts.length - 1].set(0, 2.0);
  return new THREE.LatheGeometry(pts, 150);
}

/* main.js:212-236 */
function bakePickGrid(mesh) {
  const t0 = performance.now();
  const p = mesh.geometry.attributes.position;
  const v = new THREE.Vector3();
  const box = new THREE.Box3();
  for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld));
  box.expandByScalar(PICK_CELL);
  const size = box.getSize(new THREE.Vector3());
  const nx = Math.max(1, Math.ceil(size.x / PICK_CELL));
  const ny = Math.max(1, Math.ceil(size.y / PICK_CELL));
  const nz = Math.max(1, Math.ceil(size.z / PICK_CELL));
  const occ = new Uint8Array(nx * ny * nz);
  let filled = 0;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
    const ix = Math.min(nx - 1, Math.max(0, ((v.x - box.min.x) / PICK_CELL) | 0));
    const iy = Math.min(ny - 1, Math.max(0, ((v.y - box.min.y) / PICK_CELL) | 0));
    const iz = Math.min(nz - 1, Math.max(0, ((v.z - box.min.z) / PICK_CELL) | 0));
    const k = (iz * ny + iy) * nx + ix;
    if (!occ[k]) { occ[k] = 1; filled++; }
  }
  return { box, nx, ny, nz, occ, filled, verts: p.count, ms: performance.now() - t0 };
}

/* main.js:245-264 */
const _step = new THREE.Vector3();
function pickHits(pick, ray) {
  if (!ray.intersectBox(pick.box, _step)) return false;
  const { box, nx, ny, nz, occ } = pick;
  const h = PICK_CELL * 0.5;
  const span = box.min.distanceTo(box.max);
  const steps = Math.ceil(span / h);
  for (let s = 0; s <= steps; s++) {
    const ix = ((_step.x - box.min.x) / PICK_CELL) | 0;
    const iy = ((_step.y - box.min.y) / PICK_CELL) | 0;
    const iz = ((_step.z - box.min.z) / PICK_CELL) | 0;
    if (ix < 0 || iy < 0 || iz < 0 || ix >= nx || iy >= ny || iz >= nz) {
      if (s) return false;
    } else if (occ[(iz * ny + iy) * nx + ix]) {
      return true;
    }
    _step.addScaledVector(ray.direction, h);
  }
  return false;
}

export function mountPick(fig) {
  const Study = window.Study;
  const wrap = fig.querySelector(".pk-canvas");
  const canvas = wrap.querySelector("canvas.pk-gl");
  const over = wrap.querySelector("canvas.pk-over");
  const read = fig.querySelector(".pk-read");
  const auditOut = fig.querySelector(".pk-audit");
  const showBtn = fig.querySelector("[data-pk-show]");
  const auditBtn = fig.querySelector("[data-pk-audit]");

  let renderer;
  try { renderer = makeRenderer(canvas, { alpha: false }); } catch (e) { return { start() {}, stop() {} }; }
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x3f5140, 0.012);
  addLights(scene);
  greenEnvironment(renderer, scene);
  const rim = { value: 1 };
  const column = new THREE.Mesh(denseColumn(), marbleMaterial(rim));
  const rock = new THREE.Mesh(rockGeometry(), graniteMaterial());
  scene.add(column, rock);
  renderer.setClearColor(0x3f5140, 1);
  column.updateMatrixWorld(true);
  const tris = column.geometry.index ? column.geometry.index.count / 3 : column.geometry.attributes.position.count / 3;
  const pick = bakePickGrid(column);

  const s = sampleCamera(T);
  const cam = new THREE.PerspectiveCamera(s.fov, 16 / 9, 0.1, 200);
  cam.position.set(s.x, s.y, s.z); cam.lookAt(0, s.tgtY, 0); cam.updateMatrixWorld();
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  let W = 0, H = 0, dirty = true, showGrid = false;
  const layout = () => {
    const r = wrap.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    renderer.setSize(W, H, false);
    cam.aspect = W / H; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    over.width = Math.round(W * dpr); over.height = Math.round(H * dpr);
    dirty = true; paintGrid();
  };
  new ResizeObserver(layout).observe(wrap);

  /* the grid's hit shape: one query every few pixels, painted over the render */
  function paintGrid() {
    const ctx = over.getContext("2d");
    ctx.clearRect(0, 0, over.width, over.height);
    if (!showGrid || !W) return;
    const step = 4, sx = over.width / W;
    ctx.fillStyle = "rgba(214, 226, 122, 0.55)";
    for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) {
      ndc.set((x / W) * 2 - 1, -(y / H) * 2 + 1);
      ray.setFromCamera(ndc, cam);
      if (pickHits(pick, ray.ray)) ctx.fillRect(x * sx, y * sx, step * sx, step * sx);
    }
  }

  // ---- the pointer ----
  let want = 0, hover = 0, last = null;
  function test(clientX, clientY) {
    const r = wrap.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    let t0 = performance.now();
    const rc = ray.intersectObject(column, false).length > 0;
    const msRay = performance.now() - t0;
    const N = 400; let g = false;
    t0 = performance.now();
    for (let i = 0; i < N; i++) g = pickHits(pick, ray.ray);
    const msGrid = (performance.now() - t0) / N;
    last = { rc, g, msRay, msGrid };
    want = g ? 1 : 0;
    write();
  }
  const fmtMs = (v) => (v < 0.01 ? v.toFixed(4) : v < 1 ? v.toFixed(3) : v.toFixed(2)) + " ms";
  function write() {
    const L = last;
    read.innerHTML =
      `<li>triangles <b>${tris.toLocaleString("en-GB")}</b></li>` +
      `<li>grid <b>${pick.nx}×${pick.ny}×${pick.nz}</b>, ${pick.filled.toLocaleString("en-GB")} filled, baked in <b>${pick.ms.toFixed(1)} ms</b></li>` +
      (L ? `<li>ray test <b>${fmtMs(L.msRay)}</b> ${L.rc ? "on her" : "off her"}</li><li>grid <b>${fmtMs(L.msGrid)}</b> ${L.g ? "on her" : "off her"}</li>` : `<li>${Study.hover ? "point at the column" : "tap the column"}</li>`);
  }
  wrap.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") test(e.clientX, e.clientY); });
  wrap.addEventListener("pointerdown", (e) => test(e.clientX, e.clientY));
  wrap.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { want = 0; } });

  showBtn.addEventListener("click", () => {
    showGrid = !showGrid;
    showBtn.setAttribute("aria-pressed", String(showGrid));
    paintGrid();
  });

  // ---- the audit: random pointer positions over the frame, both answers compared ----
  let audit = null;
  function startAudit() {
    // pointer positions anywhere in the frame, the way a pointer actually moves
    let seed = 7;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    audit = { n: 0, N: 700, agree: 0, miss: 0, extra: 0, msRay: 0, msGrid: 0, hits: 0,
      next: () => [rnd() * 2 - 1, rnd() * 2 - 1] };
    auditBtn.disabled = true;
  }
  function auditStep() {
    if (!audit || audit.n >= audit.N) return;
    const t1 = performance.now();
    while (audit.n < audit.N && performance.now() - t1 < 10) {
      const [x, y] = audit.next();
      ndc.set(x, y); ray.setFromCamera(ndc, cam);
      let t0 = performance.now();
      const rc = ray.intersectObject(column, false).length > 0;
      audit.msRay += performance.now() - t0;
      t0 = performance.now();
      let g = false; for (let i = 0; i < 50; i++) g = pickHits(pick, ray.ray);
      audit.msGrid += (performance.now() - t0) / 50;
      audit.n++;
      if (rc) audit.hits++;
      if (rc === g) audit.agree++; else if (rc) audit.miss++; else audit.extra++;
    }
    const a = audit;
    auditOut.innerHTML = `<li>pointer positions <b>${a.n} / ${a.N}</b></li><li>agree <b>${((a.agree / a.n) * 100).toFixed(1)}%</b></li><li>missed her <b>${a.miss}</b></li><li>extra, at her edge <b>${a.extra}</b></li><li>ray test, mean <b>${fmtMs(a.msRay / a.n)}</b></li><li>grid, mean <b>${fmtMs(a.msGrid / a.n)}</b></li>`;
    if (a.n >= a.N) { auditBtn.disabled = false; auditBtn.textContent = "Run it again"; }
  }
  auditBtn.addEventListener("click", startAudit);

  let on = false, stopper = null, drawn = -1;
  function loop(t, dt) {
    if (!on) return false;
    hover += (want - hover) * Math.min(1, dt * 3);
    if (Math.abs(want - hover) < 0.002) hover = want;
    // a new frame only when the rim has visibly moved: 90,000 triangles of
    // physical material is the heaviest thing on this page
    if (Math.abs(hover - drawn) >= 0.02 || (hover === want && hover !== drawn)) dirty = true;
    if (dirty) { rim.value = 1 + HOVER_RIM * hover; renderer.render(scene, cam); drawn = hover; dirty = false; }
    auditStep();
    return true;
  }
  write();
  return {
    start() { if (on) return; on = true; if (!W) layout(); dirty = true; stopper = Study.raf(loop); },
    stop() { on = false; stopper && stopper(); },
  };
}
