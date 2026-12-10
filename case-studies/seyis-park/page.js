/* Seyi's Park, the case study's live figures.

   Every constant below is the park's own: its code (three.js 0.149, GSAP 3.12.5,
   Howler 2.2.4), its stylesheet, its model and its sound files. Figures build only
   when they come near the screen (Study.onVisible) and pause when they leave.

     Fig. 2   #fig-file      the model, every object named, three cameras
     Fig. 3   #fig-bytes     what the file is made of
     Fig. 6   #fig-light     the sun, the shadow map and the tone mapping
     Fig. 7   #fig-daynight  before and after (and every other .cmp)
     Fig. 8   #fig-night     the 1 s theme switch, frame by frame
     Fig. 9   #fig-ui        the HTML layer, rebuilt from its stylesheet
     Fig. 11  #fig-hop       the hop in 2D: per-frame physics and the squash curve
     Fig. 12  #fig-floor     the hidden collider, the capsule, the real movement code
     Fig. 13  #fig-creature  one creature and its timeline
     Fig. 14  #fig-sound     the four sounds and what triggers them
     Fig. 15  #fig-mix       their levels
     .mini                   the small drawings beside the decisions
*/

const S = window.Study;
const DPR = () => Math.min(2, window.devicePixelRatio || 1);
const css = (name) => getComputedStyle(document.body).getPropertyValue(name).trim();
const asset = (f) => new URL(f, import.meta.url).href;
const fmt = (n, d = 2) => (n < 0 ? "−" : "") + Math.abs(n).toFixed(d);

/* ---------- the park's constants ---------- */
const GRAVITY = 30;          // the park's code
const CAPSULE_RADIUS = 0.35; // the park's code
const CAPSULE_HEIGHT = 1;    // the park's code
const JUMP_HEIGHT = 11;      // the park's code
const MOVE_SPEED = 7;        // the park's code
const STEP = 0.035;          // the park's code: a fixed step per frame, not the frame's real length
const CHARACTER_TALL = 7.57; // the Character mesh in the model, 0 to 7.57 units

/* ---------- GSAP, loaded once, only when a figure needs it ---------- */
let gsapP = null;
const loadGsap = () => gsapP || (gsapP = new Promise((res, rej) => {
  if (window.gsap) return res(window.gsap);
  const s = document.createElement("script");
  s.src = "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js";
  s.onload = () => res(window.gsap);
  s.onerror = () => rej(new Error("GSAP did not load"));
  document.head.appendChild(s);
}));

/* handleJumpAnimation, the park's code. The character's squash and stretch on take-off. */
function squashTimeline(gsap, target) {
  const jumpDuration = 0.5;
  const t1 = gsap.timeline();
  t1.to(target, { x: 1.08, y: 0.9, z: 1.08, duration: jumpDuration * 0.2, ease: "power2.out" });
  t1.to(target, { x: 0.92, y: 1.1, z: 0.92, duration: jumpDuration * 0.3, ease: "power2.out" });
  t1.to(target, { x: 1, y: 1, z: 1, duration: jumpDuration * 0.3, ease: "power1.inOut" });
  t1.to(target, { x: 1, y: 1, z: 1, duration: jumpDuration * 0.2 });
  return t1;
}

/* One hop worked out the way updatePlayer does it (the park's code): no gravity on the
   first frame (the character was on the floor), then gravity, then move, until it lands. */
function analyseHop(jump, move, grav) {
  let y = 0, vy = jump, x = 0, onFloor = true, frames = 0, apex = 0, apexX = 0;
  do {
    frames++;
    if (!onFloor) vy -= grav * STEP;
    y += vy * STEP; x += move * STEP;
    onFloor = false;
    if (y > apex) { apex = y; apexX = x; }
  } while (y > 0 && frames < 4000);
  return { apex, frames, len: x, apexX };
}

/* =====================================================================
   The model, shared by Fig. 2 and Fig. 5: one fetch, one parse.
   ===================================================================== */
let parkP = null;
function loadPark() {
  return parkP || (parkP = (async () => {
    const THREE = await import("three");
    // three 0.149 ran with colour management off and linear output. Matching both
    // here makes the park the colour it is on seyi3d-park.vercel.app.
    THREE.ColorManagement.enabled = false;
    const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
    const gltf = await new GLTFLoader().loadAsync(asset("Portfolio-test2.glb"));
    return { THREE, gltf };
  })());
}

function makeRenderer(THREE, host) {
  let r;
  try {
    r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (e) {
    host.classList.add("no-gl");
    const w = host.querySelector(".park-wait");
    if (w) w.textContent = "This figure needs WebGL, which this browser has turned off.";
    return null;
  }
  r.setPixelRatio(DPR());
  r.setClearColor(0x000000, 0);                     // the park floats on the paper
  r.outputColorSpace = THREE.LinearSRGBColorSpace;  // 0.149's default LinearEncoding
  r.shadowMap.type = THREE.PCFSoftShadowMap;        // the park's code
  r.shadowMap.enabled = true;                       // the park's code
  r.toneMapping = THREE.ACESFilmicToneMapping;      // the park's code
  r.toneMappingExposure = 1.7;                      // the park's code
  r.domElement.setAttribute("aria-hidden", "true");
  host.prepend(r.domElement);
  return r;
}

/* The sun and the ambient light, the park's code. three 0.155 dropped "legacy" lighting,
   which multiplied every intensity by pi behind the scenes, so the pi is written out here. */
function addLights(THREE, scene) {
  const sun = new THREE.DirectionalLight(0xffffff, 1 * Math.PI);
  sun.castShadow = true;
  sun.position.set(280, 200, -80);
  sun.target.position.set(100, 0, -10);
  sun.shadow.mapSize.set(2048, 2048); // the park uses 4096; halved because this page draws it twice
  Object.assign(sun.shadow.camera, { left: -150, right: 300, top: 150, bottom: -100 });
  sun.shadow.normalBias = 0.2;
  scene.add(sun.target, sun);
  const amb = new THREE.AmbientLight(0x404040, 2.7 * Math.PI);
  scene.add(amb);
  return { sun, amb };
}

function cloneRoot(gltf) {
  const root = gltf.scene.clone(true);
  const nodes = {};
  root.children.forEach((c) => { nodes[c.name] = c; });
  root.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); // the park's code
  return { root, nodes };
}

/* The page draws the park's camera view as a square of ground cut out round the
   character, so it sits on the paper like a model instead of filling a box.
   R keeps the cut inside the frame: half the view's width, and the view's height
   less the hedges (about 9 units tall) that rise off the back edge. */
function clipRadius(zoom, aspect) {
  return Math.max(4, Math.min(0.3 * aspect * 100 / zoom, (50 / zoom - 8.2) / 0.74));
}
function clipPlanes(THREE) {
  const P = [new THREE.Plane(new THREE.Vector3(1, 0, 0), 0), new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0), new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)];
  P.set = (cx, cz, R) => { P[0].constant = -(cx - R); P[1].constant = cx + R; P[2].constant = -(cz - R); P[3].constant = cz + R; P.c = [cx, cz, R]; };
  P.inside = (p) => !P.c || (Math.abs(p.x - P.c[0]) <= P.c[2] && Math.abs(p.z - P.c[1]) <= P.c[2]);
  return P;
}

/* The model names 5 of its 6 creatures after the game characters they're a fan's nod to. Those node
   names are used here only to find the meshes. Everything the page shows calls a creature by what it
   looks like in the park, and the figures' buttons use the short keys. */
const CREATURE = {
  Bulbasaur: { key: "bluegreen", say: "Blue and green creature" },
  Chicken: { key: "chicken", say: "Chicken" },
  Pikachu: { key: "yellow", say: "Yellow creature" },
  Charmander: { key: "orange", say: "Orange creature" },
  Squirtle: { key: "bluebrown", say: "Blue and brown creature" },
  Snorlax: { key: "big", say: "Big creature" },
};
const CREATURES = Object.keys(CREATURE); // the park's list, in its order
const BIG = CREATURES.find((n) => CREATURE[n].key === "big"); // the one scaled 1.175 in Blender
const nodeFor = (key) => CREATURES.find((n) => CREATURE[n].key === key);
const say = (n) => (CREATURE[n] ? CREATURE[n].say : n);
const CLICKABLE = ["Project_1", "Project_2", "Project_3", "Picnic", ...CREATURES, "Chest"]; // the park's list

/* What the park's code does with each name. */
const WIRE = {
  Character: ["The player. Where it stands in Blender is where you start, and the capsule starts there too.", "read by name"],
  Project_1: ["Opens the Bybull card. View Project goes to bybull.ai.", "the park's code"],
  Project_2: ["Opens the Clark AI card. View Project goes to clarkai-fe.vercel.app.", "the park's code"],
  Project_3: ["Opens the Linnked card. View Project goes to linnked.vercel.app.", "the park's code"],
  Chest: ["Opens About Me. The card has no View Project button.", "the park's code"],
  Picnic: ["Opens My Mind. The card has no View Project button.", "the park's code"],
  Level: ["The hedges, paths, trees, benches and fountain: 63,470 triangles the code only draws.", "drawn, never read"],
  Text: ["The lettering. The code only draws it.", "drawn, never read"],
};
CREATURES.forEach((n) => { WIRE[n] = [n === BIG ? "Hops when clicked, from its own size, and plays the creature sound." : "Hops when clicked, and plays the creature sound.", "the park's code"]; });
const CARDS = {
  Project_1: ["Bybull", "Bybull is a modern platform focused on finance, markets, and intelligent insights."],
  Project_2: ["Clark AI", "Clark is an AI-powered workspace designed to help users think, create, and execute faster."],
  Project_3: ["Linnked", "Linnked is a platform for sending meaningful, beautifully designed messages through a simple link."],
  Chest: ["About Me", "Hey, you found this. I'm Seyi Ogundipe, a Design Engineer, 3D Artist, and Writer."],
  Picnic: ["My Mind", "I like building, thinking, and experimenting."],
};

/* Small pointer helper: a drag turns, a press without movement is a click. */
function dragOrClick(el, { onDrag, onClick, onHover, onLeave }) {
  let down = null, dragging = false;
  el.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    down = { x: e.clientX, y: e.clientY, type: e.pointerType }; dragging = false;
  });
  el.addEventListener("pointermove", (e) => {
    if (down) {
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!dragging && Math.hypot(dx, dy) > 5) { dragging = true; try { el.setPointerCapture(e.pointerId); } catch (_) {} }
      if (dragging) { onDrag && onDrag(e.movementX || 0, e.movementY || 0, down.type); return; }
    }
    if (e.pointerType === "mouse") onHover && onHover(e);
  });
  const end = (e) => {
    if (down && !dragging && e.type === "pointerup") onClick && onClick(e);
    down = null; dragging = false;
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
  el.addEventListener("pointerleave", (e) => { if (!down && e.pointerType === "mouse") onLeave && onLeave(e); });
}

/* =====================================================================
   Fig. 2  Everything is found by name
   ===================================================================== */
function figFile(fig) {
  const host = fig.querySelector(".park-canvas");
  const tip = fig.querySelector(".park-tip");
  const pinsEl = fig.querySelector(".park-pins");
  const rCam = fig.querySelector('[data-r="cam"]'), rInfo = fig.querySelector('[data-r="info"]');
  const tabs = [...fig.querySelectorAll("[data-cam]")];
  let built = false, running = false, needs = true, animUntil = 0;
  let THREE, renderer, scene, root, nodes, gsap, raycaster, pointer;
  let mode = "whole", cams = {}, cam, target, base = {}, dAz = 0, dPol = 0;
  let boxes = {}, helpers = {}, hoverHelper, pins = {}, hovered = null, pinned = null, footprints = [], footTop, footTopP, clip;
  let isCharacterReady = true; // the park's code
  let W = 0, H = 0;

  S.onVisible(fig, start, stop);

  async function start() {
    running = true;
    if (!built) { built = true; await build(); }
    if (!renderer || !running) return;
    needs = true;
    S.raf(loop);
  }
  function stop() { running = false; }

  async function build() {
    let park;
    try { park = await loadPark(); } catch (e) { host.querySelector(".park-wait").textContent = "The model didn't load. Open the park instead."; return; }
    THREE = park.THREE;
    renderer = makeRenderer(THREE, host);
    if (!renderer) return;
    loadGsap().then((g) => { gsap = g; }).catch(() => {});
    scene = new THREE.Scene();
    addLights(THREE, scene);
    ({ root, nodes } = cloneRoot(park.gltf));
    nodes.Ground_Collider.visible = false; // the park's code
    scene.add(root);
    raycaster = new THREE.Raycaster();
    pointer = new THREE.Vector2();

    const tint = new THREE.Color(css("--tint") || "#3a8f3a");
    CLICKABLE.forEach((n) => {
      boxes[n] = new THREE.Box3().setFromObject(nodes[n]);
      helpers[n] = new THREE.Box3Helper(boxes[n], tint);
      scene.add(helpers[n]);
      pins[n] = makePin(n, `${say(n)}: ${WIRE[n][0]}`, () => activate(n));
    });
    hoverHelper = new THREE.Box3Helper(new THREE.Box3(), new THREE.Color(css("--ink") || "#1d1b18"));
    hoverHelper.visible = false;
    scene.add(hoverHelper);

    // what the park's camera sees from the start, its frustum met with the ground:
    // once on a 1440 × 900 laptop and once on a 390 × 844 phone
    {
      const ch0 = nodes.Character.position;
      const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -ch0.y), ray = new THREE.Raycaster();
      const inkC = new THREE.Color(css("--ink") || "#1d1b18");
      const foot = (a) => {
        const pc = new THREE.OrthographicCamera(-a * 50, a * 50, 50, -50, 1, 1000);
        pc.position.set(ch0.x - 33, 39, ch0.z - 37); pc.lookAt(ch0.x + 10, 0, ch0.z + 10); pc.zoom = 2.2;
        pc.updateMatrixWorld(); pc.updateProjectionMatrix();
        const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => { ray.setFromCamera(new THREE.Vector2(x, y), pc); return ray.ray.intersectPlane(ground, new THREE.Vector3()); });
        const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts.map((p) => p.clone().setY(p.y + 0.3))), new THREE.LineBasicMaterial({ color: inkC, depthTest: false }));
        line.renderOrder = 4;
        scene.add(line);
        return { line, pts };
      };
      const lap = foot(1440 / 900), ph = foot(390 / 844);
      footprints = [lap.line, ph.line];
      // the far edge is shared; the laptop's name goes on its far left corner, the phone's on its far right
      const fwd = (p) => p.x * 43 + p.z * 47, rgt = (p) => -p.x * 47 + p.z * 43;
      const far = (pts) => pts.slice().sort((a, b) => fwd(b) - fwd(a)).slice(0, 2);
      footTop = far(lap.pts).sort((a, b) => rgt(a) - rgt(b))[0];
      footTopP = far(ph.pts).sort((a, b) => rgt(b) - rgt(a))[0];
      pins.view = makePin("A laptop's view", "Show what the park's camera sees", () => setMode("park"));
      pins.viewp = makePin("A phone's view", "Show what the park's camera sees", () => setMode("park"));
      pins.view.classList.add("pin--view"); pins.viewp.classList.add("pin--view");
    }
    clip = clipPlanes(THREE);

    // cameras: the park's own, the park's code
    const aspect = 16 / 9;
    cams.ortho = new THREE.OrthographicCamera(-aspect * 50, aspect * 50, 50, -50, 1, 2000);
    cams.persp = new THREE.PerspectiveCamera(50, aspect, 1, 3000);
    const levelBox = new THREE.Box3().setFromObject(nodes.Level);
    const ch = nodes.Character.position;
    base.whole = { target: levelBox.getCenter(new THREE.Vector3()), box: levelBox };
    base.park = { target: new THREE.Vector3(ch.x + 10, 0, ch.z + 10), pos: new THREE.Vector3(ch.x - 33, 39, ch.z - 37) };
    base.persp = base.whole;

    host.classList.add("is-ready");
    resize();
    new ResizeObserver(resize).observe(host);
    wire();
    setMode("whole");
  }

  /* each marker is a button too, so a tap or the Tab key can reach the small things */
  const pinXY = {};
  function makePin(label, aria, onPress) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "pin"; b.innerHTML = `<i></i><span>${say(label)}</span>`;
    b.setAttribute("aria-label", aria);
    ["pointerdown", "pointerup", "pointermove"].forEach((ev) => b.addEventListener(ev, (e) => e.stopPropagation()));
    b.addEventListener("click", (e) => { e.stopPropagation(); onPress(); });
    b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse" && !pinned && WIRE[label]) { const at = pinXY[label]; setHover(label); showTip(label, at.x, at.y + 6, false); } });
    pinsEl.appendChild(b);
    return b;
  }
  function activate(n) {
    const at = pinXY[n] || { x: W / 2, y: H / 2 };
    setHover(n);
    if (CREATURES.includes(n)) jumpCharacter(n);
    pinned = n;
    showTip(n, at.x, at.y + 6, !!CARDS[n]);
  }

  /* the direction the park's camera looks from: camera minus look-at point = (-43, 39, -47) */
  const viewDir = () => new THREE.Vector3(-43, 39, -47).normalize();

  function fitOrtho(c, box, dir) {
    const center = box.getCenter(new THREE.Vector3());
    c.position.copy(center).addScaledVector(dir, 600);
    c.lookAt(center); c.updateMatrixWorld();
    const inv = c.matrixWorldInverse, v = new THREE.Vector3();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i++) {
      v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(inv);
      x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
    }
    // centre the box in the frame
    const right = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1);
    const shift = right.multiplyScalar((x0 + x1) / 2).add(up.multiplyScalar((y0 + y1) / 2));
    const t = center.clone().add(shift);
    const aspect = W / H;
    c.zoom = Math.min(100 / ((y1 - y0) * 1.04), (100 * aspect) / ((x1 - x0) * 1.04));
    return t;
  }

  function fitPersp(c, box, dir) {
    const center = box.getCenter(new THREE.Vector3());
    const pts = [];
    for (let i = 0; i < 8; i++) pts.push(new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z));
    const fits = (d) => {
      c.position.copy(center).addScaledVector(dir, d); c.lookAt(center); c.updateMatrixWorld(); c.updateProjectionMatrix();
      return pts.every((p) => { const q = p.clone().project(c); return Math.abs(q.x) < 0.97 && Math.abs(q.y) < 0.93 && q.z < 1; });
    };
    let lo = 50, hi = 3000;
    for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (fits(mid)) hi = mid; else lo = mid; }
    return { target: center, dist: hi };
  }

  function setMode(m) {
    mode = m; dAz = 0; dPol = 0; pinned = null; tip.hidden = true;
    tabs.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.cam === m)));
    footprints.forEach((f) => { f.visible = m !== "park"; });
    placeCamera();
    if (m === "whole") { rCam.innerHTML = "<b>Orthographic camera</b>"; rInfo.textContent = `zoom ${cams.ortho.zoom.toFixed(2)}, fitted to the whole park`; }
    if (m === "park") { rCam.innerHTML = "<b>Orthographic camera</b>"; rInfo.textContent = `zoom 2.2, ${(100 / 2.2).toFixed(1)} units tall, from where the character starts`; }
    if (m === "persp") { rCam.innerHTML = "<b>Perspective camera</b>"; rInfo.textContent = "fov 50°, from the same direction"; }
    needs = true;
  }

  let orbit = { target: null, r: 1, az: 0, pol: 0 };
  function placeCamera() {
    if (!THREE || !W) return;
    const dir = viewDir();
    let t, pos;
    if (mode === "whole") {
      cam = cams.ortho; t = fitOrtho(cam, base.whole.box, dir);
      pos = t.clone().addScaledVector(dir, 600);
    } else if (mode === "park") {
      cam = cams.ortho; cam.zoom = 2.2; // the park's code
      t = base.park.target.clone(); pos = base.park.pos.clone();
      const ch0 = nodes.Character.position;
      clip.set(ch0.x - 0.6, ch0.z - 1.6, clipRadius(2.2, W / H));
    } else {
      cam = cams.persp; const f = fitPersp(cam, base.persp.box, dir);
      t = f.target; pos = f.target.clone().addScaledVector(dir, f.dist);
    }
    renderer.clippingPlanes = mode === "park" ? clip : [];
    const off = pos.clone().sub(t);
    orbit = { target: t, r: off.length(), az: Math.atan2(off.x, off.z), pol: Math.acos(off.y / off.length()) };
    applyOrbit();
  }
  function applyOrbit() {
    const pol = Math.min(Math.PI / 2 - 0.12, Math.max(0.2, orbit.pol + dPol));
    const az = orbit.az + dAz;
    cam.position.set(
      orbit.target.x + orbit.r * Math.sin(pol) * Math.sin(az),
      orbit.target.y + orbit.r * Math.cos(pol),
      orbit.target.z + orbit.r * Math.sin(pol) * Math.cos(az));
    cam.lookAt(orbit.target);
    cam.updateProjectionMatrix();
    needs = true;
  }

  function resize() {
    const r = host.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    renderer.setPixelRatio(DPR());
    renderer.setSize(W, H, false);
    renderer.domElement.style.width = W + "px"; renderer.domElement.style.height = H + "px";
    const aspect = W / H;
    // the park's code: the frustum keeps its height and stretches with the screen
    Object.assign(cams.ortho, { left: -aspect * 50, right: aspect * 50, top: 50, bottom: -50 });
    cams.persp.aspect = aspect;
    cams.ortho.updateProjectionMatrix(); cams.persp.updateProjectionMatrix();
    const keepAz = dAz, keepPol = dPol;
    if (cam) { placeCamera(); dAz = keepAz; dPol = keepPol; applyOrbit(); }
    if (mode === "whole" && rInfo) rInfo.textContent = `zoom ${cams.ortho.zoom.toFixed(2)}, fitted to the whole park`;
    needs = true;
  }

  function nameOf(obj) {
    let o = obj;
    while (o && o.parent && o.parent !== root) o = o.parent;
    return o && o.parent === root ? o.name : null;
  }
  function pick(e) {
    const r = host.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(pointer, cam);
    const list = root.children.filter((c) => c.visible);
    const hit = raycaster.intersectObjects(list, true).find((h) => mode !== "park" || clip.inside(h.point));
    return { name: hit ? nameOf(hit.object) : null, x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function showTip(name, x, y, card) {
    if (!name || !WIRE[name]) { tip.hidden = true; return; }
    const [what, where] = WIRE[name];
    let body = what;
    if (card && CARDS[name]) body = `The ${CARDS[name][0]} card: “${CARDS[name][1]}”`;
    tip.innerHTML = `<b>${say(name)}</b><span>${body}</span><em>${where}</em>`;
    tip.hidden = false;
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let left = Math.min(W - tw - 4, Math.max(4, x + 14));
    let top = y + 18;
    if (top + th > H - 4) top = Math.max(4, y - th - 14);
    tip.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  }

  function setHover(name) {
    if (hovered === name) return;
    hovered = name;
    Object.entries(pins).forEach(([n, p]) => p.classList.toggle("is-on", n === name));
    if (name && name !== "Level" && nodes[name]) {
      hoverHelper.box.setFromObject(nodes[name]);
      hoverHelper.visible = true;
    } else hoverHelper.visible = false;
    needs = true;
  }

  /* jumpCharacter, the park's code, ported line for line. The big creature's branch scales from its own size. */
  function jumpCharacter(meshID) {
    if (!isCharacterReady || !gsap) return;
    const mesh = nodes[meshID];
    const jumpHeight = 2, jumpDuration = 0.5, isBig = meshID === BIG;
    const currentScale = { x: mesh.scale.x, y: mesh.scale.y, z: mesh.scale.z };
    const t1 = gsap.timeline();
    t1.to(mesh.scale, { x: isBig ? currentScale.x * 1.2 : 1.2, y: isBig ? currentScale.y * 0.8 : 0.8, z: isBig ? currentScale.z * 1.2 : 1.2, duration: jumpDuration * 0.2, ease: "power2.out" });
    t1.to(mesh.scale, { x: isBig ? currentScale.x * 0.8 : 0.8, y: isBig ? currentScale.y * 1.3 : 1.3, z: isBig ? currentScale.z * 0.8 : 0.8, duration: jumpDuration * 0.3, ease: "power2.out" });
    t1.to(mesh.position, { y: mesh.position.y + jumpHeight, duration: jumpDuration * 0.5, ease: "power2.out" }, "<");
    t1.to(mesh.scale, { x: isBig ? currentScale.x * 1.2 : 1, y: isBig ? currentScale.y * 1.2 : 1, z: isBig ? currentScale.z * 1.2 : 1, duration: jumpDuration * 0.3, ease: "power1.inOut" });
    t1.to(mesh.position, { y: mesh.position.y, duration: jumpDuration * 0.5, ease: "bounce.out", onComplete: () => { isCharacterReady = true; } }, ">");
    if (!isBig) t1.to(mesh.scale, { x: 1, y: 1, z: 1, duration: jumpDuration * 0.2, ease: "elastic.out(1, 0.3)" });
    isCharacterReady = false; // the park's code
    animUntil = performance.now() + (t1.duration() + 0.1) * 1000;
  }

  function wire() {
    tabs.forEach((b) => b.addEventListener("click", () => setMode(b.dataset.cam)));
    dragOrClick(host, {
      onDrag: (dx, dy, type) => {
        dAz -= dx * 0.006;
        if (type === "mouse") dPol -= dy * 0.004;
        tip.hidden = true; pinned = null; applyOrbit();
      },
      onHover: (e) => {
        if (pinned) return;
        const p = pick(e); setHover(p.name); showTip(p.name, p.x, p.y, false);
        host.style.cursor = p.name && CLICKABLE.includes(p.name) ? "pointer" : "";
      },
      onLeave: () => { pinned = null; setHover(null); tip.hidden = true; host.style.cursor = ""; },
      onClick: (e) => {
        const p = pick(e);
        setHover(p.name);
        if (p.name && CREATURES.includes(p.name)) jumpCharacter(p.name);
        pinned = p.name;
        showTip(p.name, p.x, p.y, !!(p.name && CARDS[p.name]));
        if (e.pointerType === "mouse") setTimeout(() => { if (pinned === p.name) pinned = null; }, 2600);
      },
    });
    host.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault(); dAz += (e.key === "ArrowLeft" ? 1 : -1) * 0.14; applyOrbit();
      }
    });
  }

  const v3 = () => new THREE.Vector3();
  function placePins() {
    const placed = [];
    const items = CLICKABLE.map((n) => {
      const b = boxes[n];
      const w = v3().set((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2);
      const p = w.clone().project(cam);
      return { n, label: say(n), x: (p.x * 0.5 + 0.5) * W, y: (-p.y * 0.5 + 0.5) * H, off: p.z > 1 || Math.abs(p.x) > 1.02 || Math.abs(p.y) > 1.02 || (mode === "park" && !clip.inside(w)) };
    });
    [["view", footTop, "A laptop's view"], ["viewp", footTopP, "A phone's view"]].forEach(([n, at, label]) => {
      const p = at.clone().project(cam);
      items.push({ n, label, x: (p.x * 0.5 + 0.5) * W, y: (-p.y * 0.5 + 0.5) * H, off: mode === "park" || p.z > 1 || Math.abs(p.x) > 1.02 || Math.abs(p.y) > 1.02 });
    });
    items.sort((a, b) => a.y - b.y);
    const narrow = W < 640;
    items.forEach((it) => {
      const el = pins[it.n];
      if (it.off) { el.style.display = "none"; return; }
      el.style.display = "";
      const w = narrow ? 8 : 16 + (it.label || it.n).length * 6.7;
      let y = it.y - 6;
      for (let k = 0; k < 8; k++) {
        const hit = placed.find((q) => it.x - 4 < q.r && it.x + w > q.l && y - 9 < q.b && y + 9 > q.t);
        if (!hit) break;
        y = hit.t - 10;
      }
      placed.push({ l: it.x - 4, r: it.x + w, t: y - 9, b: y + 9 });
      el.style.transform = `translate(${Math.round(it.x - 4)}px, ${Math.round(y)}px) translateY(-50%)`;
      pinXY[it.n] = { x: it.x, y };
    });
  }

  function loop() {
    if (!running) return false;
    const animating = performance.now() < animUntil;
    if (!needs && !animating) return true;
    if (animating) {
      CLICKABLE.forEach((n) => boxes[n].setFromObject(nodes[n]));
      if (hovered && nodes[hovered] && hovered !== "Level") hoverHelper.box.setFromObject(nodes[hovered]);
    }
    needs = false;
    renderer.render(scene, cam);
    placePins();
    return true;
  }
}

/* =====================================================================
   Fig. 4  Every step is a hop (2D)
   ===================================================================== */
function figHop(fig) {
  const host = fig.querySelector(".hop-canvas");
  const cv = host.querySelector("canvas"), g = cv.getContext("2d");
  const svg = fig.querySelector(".hop-curve");
  const inputs = [...fig.querySelectorAll("input[data-k]")];
  const out = (k) => fig.querySelector(`[data-o="${k}"]`);
  const hzTabs = [...fig.querySelectorAll("[data-hz]")];
  const playBtn = fig.querySelector("[data-play]");
  const P = { jump: JUMP_HEIGHT, move: MOVE_SPEED, grav: GRAVITY, hz: 60 };
  const st = { x: 0, y: 0, vx: 0, vy: 0, onFloor: true, isMoving: false, face: 1 };
  const scale = { x: 1, y: 1, z: 1 }; // stands in for character.instance.scale
  let gsap = null, curve = null, tlStart = -1;
  let dir = 0, trail = [], hopId = 0, cur = null, last = null;
  let running = false, inited = false, acc = 0, demo = !S.reduce, demoRest = 0, demoHops = 0, played = false;
  let W = 0, H = 0, unit = 20, groundY = 0;
  const C = {};

  const readColours = () => Object.assign(C, { ink: css("--ink"), ink2: css("--ink-2"), ink3: css("--ink-3"), rule: css("--rule"), tint: css("--tint-ink"), paper: css("--paper") });

  if (S.reduce) playBtn.hidden = false;
  S.onVisible(fig, start, stop);
  wireControls();

  async function start() {
    readColours();
    if (!inited) {
      inited = true;
      try { gsap = await loadGsap(); curve = makeCurve(gsap); } catch (e) { gsap = null; }
      resize();
      new ResizeObserver(resize).observe(host);
      new ResizeObserver(drawChart).observe(svg);
      if (S.reduce) staticHop();
    }
    running = true; acc = 0;
    if (S.reduce && !demo && !played) { draw(); return; }
    S.raf(loop);
  }
  function stop() { running = false; dir = demo ? 0 : dir; }

  /* the ideal curve of the timeline above, for the chart: same segments, same eases */
  function makeCurve(gs) {
    const e2 = gs.parseEase("power2.out"), e1 = gs.parseEase("power1.inOut"), e0 = gs.parseEase("power1.out");
    const segs = [[0, 0.1, [1, 1], [1.08, 0.9], e2], [0.1, 0.25, [1.08, 0.9], [0.92, 1.1], e2], [0.25, 0.4, [0.92, 1.1], [1, 1], e1], [0.4, 0.5, [1, 1], [1, 1], e0]];
    return (t) => {
      for (const [a, b, f, to, e] of segs) if (t <= b) { const k = e(Math.max(0, (t - a) / (b - a))); return [f[0] + (to[0] - f[0]) * k, f[1] + (to[1] - f[1]) * k]; }
      return [1, 1];
    };
  }

  function takeOff() {
    hopId++;
    cur = { x0: st.x, apex: 0, apexX: st.x };
    trail.push({ x: st.x, y: 0, h: hopId });
    trail = trail.filter((p) => p.h > hopId - 4);
    if (gsap) { squashTimeline(gsap, scale); tlStart = performance.now(); }
    if (demo && ++demoHops >= 4) demoRest = 1.5;
  }
  function land() { if (cur) { cur.x1 = st.x; last = cur; cur = null; } }

  /* One park frame. */
  function step() {
    // updatePlayer, the park's code
    if (!st.onFloor) st.vy -= P.grav * STEP;
    st.x += st.vx * STEP; st.y += st.vy * STEP;
    // playerCollisions, the park's code, against a flat floor at y = 0
    st.onFloor = false;
    if (st.y < 0 || (st.y === 0 && st.vy <= 0)) {
      st.y = 0; st.onFloor = true;
      if (st.isMoving) { trail.push({ x: st.x, y: 0, h: hopId }); land(); }
      st.isMoving = false; st.vx = 0;
    } else if (st.isMoving) {
      trail.push({ x: st.x, y: st.y, h: hopId });
      if (cur && st.y > cur.apex) { cur.apex = st.y; cur.apexX = st.x; }
    }
    // handleContinuousMovement, the park's code
    if (dir && !st.isMoving) {
      st.vx += dir * P.move; st.face = dir;
      st.vy = P.jump; st.isMoving = true;
      takeOff();
    }
  }

  function staticHop() {
    // reduced motion: one hop, already drawn
    dir = 1; let n = 0; step(); dir = 0;
    while (st.isMoving && n++ < 4000) step();
  }

  function loop(t, dt) {
    if (!running) return false;
    if (demo) {
      if (demoRest > 0) { dir = 0; demoRest -= dt; if (demoRest <= 0) demoHops = 0; }
      else dir = 1;
    }
    acc += dt;
    const h = 1 / P.hz;
    let n = 0;
    while (acc >= h && n < 12) { step(); acc -= h; n++; }
    draw();
    drawPlayhead();
    return true;
  }

  function resize() {
    const r = host.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    const d = DPR();
    cv.width = Math.round(W * d); cv.height = Math.round(H * d);
    cv.style.width = W + "px"; cv.style.height = H + "px";
    g.setTransform(d, 0, 0, d, 0, 0);
    groundY = H - 40;
    fitUnit();
    draw();
  }

  /* the world is about 26 units wide (22 on a phone, 44 at most), and always tall
     enough for the character plus the highest hop the sliders allow right now */
  function fitUnit() {
    const across = Math.max(22, Math.min(44, W / 26));
    const tall = CHARACTER_TALL + analyseHop(P.jump, P.move, P.grav).apex + 1.4;
    unit = Math.min(W / across, (groundY - 8) / tall);
  }

  /* the character, flat, in its GLB colours, feet at (0, 0), 7.57 units tall */
  const BODY = [
    ["#f2eef0", -0.55, 0, 0.55, 0.7],    // boots
    ["#efa47f", -0.42, 0.7, 0.42, 2.35], // legs
    ["#df3a83", -1.05, 2.35, 1.0, 4.9],  // dress
    ["#f6f2f5", -1.05, 2.35, 1.0, 2.7],  // hem
    ["#efa47f", 0.2, 3.0, 0.62, 4.6],    // arm
    ["#efa47f", -0.85, 4.9, 0.9, 6.75],  // head
    ["#3b2518", -0.98, 6.3, 0.98, 7.57], // hair, top
    ["#3b2518", -0.98, 3.7, -0.3, 7.57], // hair, back
    ["#1d1b18", 0.5, 5.7, 0.72, 5.98],   // eye
  ];
  function drawCharacter(sx, sy) {
    g.save();
    g.translate(sx, sy);
    g.scale(scale.x * st.face * unit, -scale.y * unit);
    BODY.forEach(([c, x0, y0, x1, y1]) => { g.fillStyle = c; g.fillRect(x0, y0, x1 - x0, y1 - y0); });
    g.restore();
  }

  function draw() {
    if (!W) return;
    g.clearRect(0, 0, W, H);
    const camX = st.x - (W * 0.36) / unit;
    const X = (x) => (x - camX) * unit, Y = (y) => groundY - y * unit;
    // ground and a tick every unit
    g.strokeStyle = C.ink; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, groundY + 0.5); g.lineTo(W, groundY + 0.5); g.stroke();
    g.strokeStyle = C.ink3; g.beginPath();
    for (let u = Math.floor(camX); u < camX + W / unit + 1; u++) { const x = Math.round(X(u)) + 0.5; g.moveTo(x, groundY); g.lineTo(x, groundY + (u % 5 === 0 ? 7 : 4)); }
    g.stroke();
    // the last hop: apex and length
    if (last) {
      g.setLineDash([3, 3]); g.strokeStyle = C.ink3;
      g.beginPath(); g.moveTo(X(last.apexX - 1.6), Y(last.apex) + 0.5); g.lineTo(X(last.apexX + 1.6), Y(last.apex) + 0.5); g.stroke();
      g.setLineDash([]);
      g.font = "500 11px " + css("--mono"); g.fillStyle = C.ink2; g.textAlign = "right";
      g.fillText(`apex ${last.apex.toFixed(2)}`, Math.max(64, X(last.apexX)), Y(last.apex) - 8);
      g.textAlign = "center";
      const a = X(last.x0), b = X(last.x1), yb = groundY + 15;
      g.strokeStyle = C.ink2; g.beginPath();
      g.moveTo(a, yb - 3); g.lineTo(a, yb); g.lineTo(b, yb); g.lineTo(b, yb - 3); g.stroke();
      g.fillText(`${Math.abs(last.x1 - last.x0).toFixed(2)}`, (a + b) / 2, yb + 15);
    }
    // a dot for every frame
    trail.forEach((p) => {
      const age = hopId - p.h;
      g.fillStyle = age === 0 ? C.ink : age === 1 ? C.ink2 : C.ink3;
      g.globalAlpha = age >= 3 ? 0.5 : 1;
      g.beginPath(); g.arc(X(p.x), Y(p.y), age === 0 ? 2.4 : 2, 0, Math.PI * 2); g.fill();
    });
    g.globalAlpha = 1;
    drawCharacter(X(st.x), Y(st.y));
  }

  /* ---- the squash chart ---- */
  let ch = null;
  function drawChart() {
    if (!curve) return;
    const w = Math.max(240, Math.round(svg.getBoundingClientRect().width)), h = Math.round(svg.getBoundingClientRect().height) || 200;
    const l = 40, r = 14, t = 34, b = 46, T = 0.6;
    const x = (s) => l + (s / T) * (w - l - r);
    const y = (v) => t + ((1.14 - v) / 0.28) * (h - t - b);
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    const N = 120; let py = "", px = "";
    for (let i = 0; i <= N; i++) { const s = (i / N) * 0.5, [sx, sy] = curve(s); py += `${i ? "L" : "M"}${x(s).toFixed(1)},${y(sy).toFixed(1)}`; px += `${i ? "L" : "M"}${x(s).toFixed(1)},${y(sx).toFixed(1)}`; }
    py += `L${x(T)},${y(1)}`; px += `L${x(T)},${y(1)}`;
    const grid = [0.9, 1.0, 1.1].map((v) => `<line class="c-grid" x1="${l}" x2="${w - r}" y1="${y(v)}" y2="${y(v)}"/><text x="${l - 8}" y="${y(v) + 4}" text-anchor="end">${v.toFixed(1)}</text>`).join("");
    const segs = [[0, "power2 out", 0], [0.1, "power2 out", 1], [0.25, "power1 in-out", 0], [0.4, "hold", 1]];
    const segEls = segs.map(([s, n, row]) => `<line class="c-seg" x1="${x(s)}" x2="${x(s)}" y1="${t - (row ? 2 : 16)}" y2="${h - b}"/><text x="${x(s) + 4}" y="${t - (row ? 4 : 18)}">${n}</text>`).join("") + `<line class="c-seg" x1="${x(0.5)}" x2="${x(0.5)}" y1="${t - 2}" y2="${h - b}"/>`;
    const xt = [0, 0.1, 0.25, 0.4, 0.5].map((s) => `<text x="${x(s)}" y="${h - b + 17}" text-anchor="middle">${s}</text>`).join("") + `<text x="${w - r}" y="${h - b + 17}" text-anchor="end">s</text>`;
    const marks = `<text x="${x(0.1)}" y="${y(1.08) - 7}" text-anchor="middle">width 1.08</text><text class="c-strong" x="${x(0.25) + 6}" y="${y(1.1) - 7}">height 1.1</text><text x="${x(0.25)}" y="${y(0.92) + 16}" text-anchor="middle">0.92</text>`;
    svg.innerHTML = `${grid}<line class="c-axis" x1="${l}" x2="${w - r}" y1="${h - b}" y2="${h - b}"/>${segEls}${xt}<path class="c-x" d="${px}"/><path class="c-y" d="${py}"/>${marks}<line class="c-land" data-land y1="${t - 2}" y2="${h - b + 22}"/><text class="c-tint" data-landt y="${h - b + 36}"></text><circle class="c-dotx" data-dx r="3.5" visibility="hidden"/><circle class="c-dot" data-dy r="4" visibility="hidden"/>`;
    ch = { x, y, T, w, r, land: svg.querySelector("[data-land]"), landT: svg.querySelector("[data-landt]"), dx: svg.querySelector("[data-dx]"), dy: svg.querySelector("[data-dy]") };
    updateLanding();
  }
  function updateLanding() {
    const a = analyseHop(P.jump, P.move, P.grav);
    out("apex").textContent = a.apex.toFixed(2);
    out("frames").textContent = a.frames;
    out("secs").textContent = (a.frames / P.hz).toFixed(2);
    out("len").textContent = a.len.toFixed(2);
    if (!ch) return;
    const tl = a.frames / P.hz;
    const xx = ch.x(Math.min(tl, ch.T));
    ch.land.setAttribute("x1", xx); ch.land.setAttribute("x2", xx);
    const label = tl > ch.T ? `lands at ${tl.toFixed(2)} s →` : `lands, next hop at ${tl.toFixed(2)} s`;
    ch.landT.textContent = label;
    const half = (label.length * 6.7) / 2;
    ch.landT.setAttribute("x", Math.max(half, Math.min(ch.w - half, xx)));
    ch.landT.setAttribute("text-anchor", "middle");
  }
  function drawPlayhead() {
    if (!ch) return;
    const s = tlStart < 0 ? -1 : (performance.now() - tlStart) / 1000;
    const show = !(s < 0 || s > ch.T);
    ch.dy.setAttribute("visibility", show ? "visible" : "hidden"); ch.dx.setAttribute("visibility", show ? "visible" : "hidden");
    if (!show) return;
    ch.dy.setAttribute("cx", ch.x(s)); ch.dy.setAttribute("cy", ch.y(scale.y));
    ch.dx.setAttribute("cx", ch.x(s)); ch.dx.setAttribute("cy", ch.y(scale.x));
  }

  function interact() {
    if (demo) { demo = false; dir = 0; }
    if (!played) { played = true; host.classList.add("is-played"); }
    if (!running) { running = true; S.raf(loop); }
  }

  function wireControls() {
    const keyDir = (e) => (e.code === "ArrowRight" || e.code === "KeyD" || e.code === "Space") ? 1 : (e.code === "ArrowLeft" || e.code === "KeyA") ? -1 : 0;
    host.addEventListener("keydown", (e) => { const d = keyDir(e); if (!d) return; e.preventDefault(); interact(); dir = d; });
    host.addEventListener("keyup", (e) => { const d = keyDir(e); if (d && d === dir) dir = 0; });
    host.addEventListener("blur", () => { if (!demo) dir = 0; });
    host.addEventListener("pointerdown", (e) => {
      interact();
      const r = host.getBoundingClientRect();
      dir = e.clientX - r.left > W * 0.36 ? 1 : -1;
    });
    const release = () => { if (!demo) dir = 0; };
    host.addEventListener("pointerup", release);
    host.addEventListener("pointercancel", release);
    host.addEventListener("pointerleave", release);
    inputs.forEach((inp) => inp.addEventListener("input", () => {
      P[inp.dataset.k] = +inp.value;
      inp.parentElement.querySelector("output").textContent = inp.value;
      updateLanding(); fitUnit(); draw();
    }));
    fig.querySelector("[data-reset]").addEventListener("click", () => {
      const def = { jump: JUMP_HEIGHT, move: MOVE_SPEED, grav: GRAVITY };
      inputs.forEach((inp) => { inp.value = def[inp.dataset.k]; P[inp.dataset.k] = def[inp.dataset.k]; inp.parentElement.querySelector("output").textContent = inp.value; });
      updateLanding(); fitUnit(); draw();
    });
    hzTabs.forEach((b) => b.addEventListener("click", () => {
      P.hz = +b.dataset.hz;
      hzTabs.forEach((o) => o.setAttribute("aria-selected", String(o === b)));
      updateLanding();
    }));
    playBtn.addEventListener("click", () => {
      demo = true; played = true; playBtn.hidden = true;
      if (!running) { running = true; S.raf(loop); }
      else S.raf(loop);
    });
  }
}

/* =====================================================================
   Fig. 5  The floor you never see
   ===================================================================== */
function figFloor(fig) {
  const host = fig.querySelector(".floor-canvas");
  const capLabel = fig.querySelector(".cap-label");
  const viewTabs = [...fig.querySelectorAll("[data-view]")], zoomTabs = [...fig.querySelectorAll("[data-zoom]")];
  const out = (k) => fig.querySelector(`[data-o="${k}"]`);
  let built = false, running = false, acc = 0, frame = 0;
  let THREE, renderer, scene, root, nodes, cam, gsap, octree, playerCollider, character;
  let colFill, colWire, colVol, colEdges, capsule, view = "both", clip, needs = true, lastKey = "";
  let W = 0, H = 0;
  const pressed = { up: false, left: false, right: false, down: false }; // the park's code
  let playerVelocity, playerOnFloor = false, targetRotation = Math.PI / 2, spawn, isMoving = false; // the park's code
  let origMaterials = new Map();

  S.onVisible(fig, start, stop);

  async function start() {
    running = true; needs = true;
    if (!built) { built = true; await build(); }
    if (!renderer || !running) return;
    S.raf(loop);
  }
  function stop() { running = false; Object.keys(pressed).forEach((k) => { pressed[k] = false; }); }

  async function build() {
    let park;
    try { park = await loadPark(); } catch (e) { host.querySelector(".park-wait").textContent = "The model didn't load. Open the park instead."; return; }
    THREE = park.THREE;
    const [{ Octree }, { Capsule }] = await Promise.all([import("three/addons/math/Octree.js"), import("three/addons/math/Capsule.js")]);
    renderer = makeRenderer(THREE, host);
    if (!renderer) return;
    try { gsap = await loadGsap(); } catch (e) { gsap = null; }
    scene = new THREE.Scene();
    addLights(THREE, scene);
    ({ root, nodes } = cloneRoot(park.gltf));
    scene.add(root);
    character = nodes.Character;

    // the park's code: the collider becomes an octree, then hides
    const collider = nodes.Ground_Collider;
    octree = new Octree();
    octree.fromGraphNode(collider);
    collider.visible = false;

    // what this figure adds: the collider drawn, as a white model and as its triangles
    colFill = new THREE.Mesh(collider.geometry, new THREE.MeshLambertMaterial({ color: 0xe9e5da, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
    colFill.castShadow = true; colFill.receiveShadow = true;
    colWire = new THREE.LineSegments(new THREE.WireframeGeometry(collider.geometry), new THREE.LineBasicMaterial({ color: new THREE.Color(css("--ink") || "#1d1b18"), transparent: true, opacity: 0.3 }));
    colWire.renderOrder = 5;
    // over the drawn park: the collider as see-through green volumes with their hard edges
    colVol = new THREE.Mesh(collider.geometry, new THREE.MeshBasicMaterial({ color: new THREE.Color(css("--tint") || "#3a8f3a"), transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
    colVol.renderOrder = 3;
    colEdges = new THREE.LineSegments(new THREE.EdgesGeometry(collider.geometry, 20), new THREE.LineBasicMaterial({ color: new THREE.Color(css("--tint-ink") || "#2b6b2b"), transparent: true, opacity: 0.85, depthTest: false }));
    colEdges.renderOrder = 5;
    [colFill, colWire, colVol, colEdges].forEach((o) => { o.position.copy(collider.position); o.quaternion.copy(collider.quaternion); o.scale.copy(collider.scale); root.add(o); });

    // the capsule, the park's code, drawn over everything
    capsule = new THREE.Mesh(new THREE.CapsuleGeometry(CAPSULE_RADIUS, CAPSULE_HEIGHT - CAPSULE_RADIUS, 6, 18), new THREE.MeshBasicMaterial({ color: new THREE.Color(css("--tint") || "#3a8f3a"), depthTest: false, transparent: true, opacity: 0.92 }));
    capsule.renderOrder = 6;
    scene.add(capsule);

    playerVelocity = new THREE.Vector3();
    playerCollider = new Capsule(new THREE.Vector3(0, CAPSULE_RADIUS, 0), new THREE.Vector3(0, CAPSULE_HEIGHT, 0), CAPSULE_RADIUS);
    spawn = character.position.clone(); // the park's code
    respawn();

    const aspect = 16 / 9;
    cam = new THREE.OrthographicCamera(-aspect * 50, aspect * 50, 50, -50, 1, 1000); // the park's code
    cam.zoom = 2.2; // the park's code
    clip = clipPlanes(THREE);
    renderer.clippingPlanes = clip;

    host.classList.add("is-ready");
    resize();
    new ResizeObserver(resize).observe(host);
    setView("both");
    wire();
  }

  function setView(v) {
    view = v; needs = true;
    viewTabs.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.view === v)));
    const onlyCollider = v === "collider";
    root.children.forEach((c) => {
      if (c === colFill || c === colWire || c === colVol || c === colEdges || c.name === "Ground_Collider") return;
      c.visible = c.name === "Character" ? true : !onlyCollider;
    });
    colFill.visible = onlyCollider;
    colWire.visible = onlyCollider;
    colVol.visible = v === "both";
    colEdges.visible = v === "both";
    capsule.visible = v !== "drawn";
    capLabel.hidden = v === "drawn";
  }

  function resize() {
    const r = host.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    renderer.setPixelRatio(DPR());
    renderer.setSize(W, H, false);
    renderer.domElement.style.width = W + "px"; renderer.domElement.style.height = H + "px";
    const aspect = W / H; // the park's code
    Object.assign(cam, { left: -aspect * 50, right: aspect * 50, top: 50, bottom: -50 });
    cam.updateProjectionMatrix();
    needs = true;
  }

  /* the park's code */
  function respawn() {
    character.position.copy(spawn);
    playerCollider.start.copy(spawn).add(new THREE.Vector3(0, CAPSULE_RADIUS, 0));
    playerCollider.end.copy(spawn).add(new THREE.Vector3(0, CAPSULE_HEIGHT, 0));
    playerVelocity.set(0, 0, 0);
    isMoving = false;
  }

  /* the park's code */
  function playerCollisions() {
    const result = octree.capsuleIntersect(playerCollider);
    playerOnFloor = false;
    if (result) {
      playerOnFloor = result.normal.y > 0;
      playerCollider.translate(result.normal.multiplyScalar(result.depth));
      if (playerOnFloor) { isMoving = false; playerVelocity.x = 0; playerVelocity.z = 0; }
    }
  }

  /* the park's code */
  function updatePlayer() {
    if (character.position.y < -20) { respawn(); return; }
    if (!playerOnFloor) playerVelocity.y -= GRAVITY * STEP;
    playerCollider.translate(playerVelocity.clone().multiplyScalar(STEP));
    playerCollisions();
    character.position.copy(playerCollider.start);
    character.position.y -= CAPSULE_RADIUS;
    const rotationDiff = ((((targetRotation - character.rotation.y) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
    const finalRotation = character.rotation.y + rotationDiff;
    character.rotation.y = THREE.MathUtils.lerp(character.rotation.y, finalRotation, 0.4);
  }

  /* the park's code */
  function handleContinuousMovement() {
    if (Object.values(pressed).some((p) => p) && !isMoving) {
      if (pressed.up) { playerVelocity.z += MOVE_SPEED; targetRotation = 0; }
      if (pressed.down) { playerVelocity.z -= MOVE_SPEED; targetRotation = Math.PI; }
      if (pressed.left) { playerVelocity.x += MOVE_SPEED; targetRotation = Math.PI / 2; }
      if (pressed.right) { playerVelocity.x -= MOVE_SPEED; targetRotation = -Math.PI / 2; }
      playerVelocity.y = JUMP_HEIGHT;
      isMoving = true;
      if (gsap) squashTimeline(gsap, character.scale);
      host.classList.add("is-played");
    }
  }

  function loop(t, dt) {
    if (!running) return false;
    // one park frame per 1/60 s, so the hop matches a 60 Hz screen everywhere
    acc += dt; let n = 0;
    while (acc >= 1 / 60 && n < 6) { updatePlayer(); handleContinuousMovement(); acc -= 1 / 60; n++; }
    // the camera, the park's code
    const p = character.position;
    cam.position.set(p.x - 33, 39, p.z - 37);
    cam.lookAt(p.x + 10, cam.position.y - 39, p.z + 10);
    clip.set(p.x - 0.6, p.z - 1.6, clipRadius(cam.zoom, W / H));
    capsule.position.copy(playerCollider.start).add(playerCollider.end).multiplyScalar(0.5);
    // draw only when something moved: standing still costs nothing
    const key = [p.x, p.y, p.z, character.rotation.y, character.scale.x, character.scale.y, cam.zoom, W, H].map((v) => v.toFixed(4)).join();
    if (key === lastKey && !needs) return true;
    lastKey = key; needs = false;
    renderer.render(scene, cam);
    if (!capLabel.hidden) {
      const q = capsule.position.clone(); q.x -= 0.5; q.y += 0.2;
      const s = q.project(cam);
      capLabel.style.transform = `translate(${Math.round((s.x * 0.5 + 0.5) * W + 6)}px, ${Math.round((-s.y * 0.5 + 0.5) * H)}px) translateY(-50%)`;
    }
    if (++frame % 3 === 0) {
      out("x").textContent = fmt(p.x); out("y").textContent = fmt(p.y); out("z").textContent = fmt(p.z);
      out("vy").textContent = fmt(playerOnFloor ? 0 : playerVelocity.y);
      out("floor").textContent = playerOnFloor ? "yes" : "no";
    }
    return true;
  }

  function wire() {
    viewTabs.forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));
    zoomTabs.forEach((b) => b.addEventListener("click", () => {
      cam.zoom = +b.dataset.zoom; cam.updateProjectionMatrix();
      zoomTabs.forEach((o) => o.setAttribute("aria-selected", String(o === b)));
    }));
    const map = { KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right" }; // the park's code
    host.addEventListener("keydown", (e) => {
      if (e.code === "KeyR") { e.preventDefault(); respawn(); return; } // the park's code
      const d = map[e.code]; if (!d) return;
      e.preventDefault(); pressed[d] = true;
    });
    host.addEventListener("keyup", (e) => { const d = map[e.code]; if (d) pressed[d] = false; });
    host.addEventListener("blur", () => Object.keys(pressed).forEach((k) => { pressed[k] = false; })); // the park's code
    fig.querySelectorAll("[data-dir]").forEach((b) => {
      const d = b.dataset.dir;
      const on = (e) => { e.preventDefault(); pressed[d] = true; b.setAttribute("aria-pressed", "true"); try { b.setPointerCapture(e.pointerId); } catch (_) {} };
      const off = () => { pressed[d] = false; b.setAttribute("aria-pressed", "false"); };
      b.addEventListener("pointerdown", on);
      ["pointerup", "pointercancel", "lostpointercapture"].forEach((ev) => b.addEventListener(ev, off));
      b.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pressed[d] = true; } });
      b.addEventListener("keyup", (e) => { if (e.key === "Enter" || e.key === " ") off(); });
      b.addEventListener("contextmenu", (e) => e.preventDefault());
    });
    fig.querySelector("[data-respawn]").addEventListener("click", respawn);
  }
}

/* =====================================================================
   Fig. 6  Four sounds
   ===================================================================== */
const PEAKS = {
  hop: [0, 0.08, 0.06, 0.11, 0.17, 0.2, 0.17, 0.51, 0.91, 0.76, 0.75, 0.67, 0.95, 0.82, 0.92, 0.85, 0.9, 0.96, 1, 0.76, 0.8, 0.83, 0.73, 0.81, 0.51, 0.57, 0.42, 0.57, 0.41, 0.29, 0.47, 0.31, 0.22, 0.18, 0.12, 0.19, 0.14, 0.1, 0.11, 0.06],
  card: [0, 0, 0, 0, 0, 0, 0, 0, 0.03, 0.19, 1, 0.42, 0.27, 0.1, 0.04, 0.02, 0.02, 0.01, 0.01, 0, 0, 0, 0, 0.03, 0.94, 0.56, 0.1, 0.02, 0.01, 0.01, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  creature: [0, 0, 0, 0, 0.99, 1, 1, 1, 0.96, 0.94, 0.9, 0.86, 0.83, 0.8, 0.76, 0.73, 0.69, 0.66, 0.62, 0.59, 0.56, 0.53, 0.49, 0.46, 0.42, 0.39, 0.36, 0.33, 0.29, 0.26, 0.23, 0.19, 0.16, 0.13, 0.09, 0.06, 0.02, 0, 0, 0],
  music: null, // filled from MUSIC_PEAKS below
};
const MUSIC_PEAKS = [0.18,0.52,0.89,0.89,0.89,0.92,0.9,0.9,0.9,0.86,0.86,0.88,0.88,0.83,0.89,0.88,0.79,0.91,0.9,0.94,0.89,0.89,0.87,0.88,0.91,0.93,0.88,0.93,0.88,0.85,0.93,0.9,0.86,0.88,0.88,0.86,0.83,0.87,0.89,0.86,0.87,0.87,0.87,0.86,0.89,0.88,0.88,0.89,0.88,0.88,0.85,0.83,0.89,0.87,0.86,0.89,0.89,0.88,0.85,0.85,0.89,0.86,0.91,0.87,0.89,0.9,0.9,0.85,1.0,0.89,0.93,0.89,0.89,0.91,0.87,0.88,0.91,0.91,0.92,0.88,0.87,0.88,0.94,0.87,0.88,0.87,0.9,0.92,0.87,0.9,0.89,0.92,0.89,0.91,0.9,0.91,0.9,0.86,0.9,0.91,0.88,0.89,0.86,0.85,0.9,0.88,0.81,0.9,0.92,0.88,0.87,0.88,0.88,0.88,0.89,0.9,0.86,0.87,0.9,0.87,0.87,0.91,0.9,0.85,0.88,0.88,0.88,0.88,0.85,0.87,0.87,0.89,0.94,0.89,0.85,0.89,0.85,0.91,0.87,0.96,0.91,0.86,0.91,0.92,0.87,0.91,0.9,0.82,0.79,0.72,0.63,0.6,0.55,0.43,0.4,0.31,0.25,0.19,0.12,0.05]; // 160 peaks of music.mp3, measured with ffmpeg

function figSound(fig) {
  PEAKS.music = MUSIC_PEAKS;
  const VOL = { music: 0.3, card: 0.5, creature: 0.5, hop: 1.0 }; // the park's code
  const FILE = { music: "music.mp3", card: "card.mp3", creature: "creature.mp3", hop: "hop.mp3" };
  const DUR = { music: 123.56, card: 0.141, creature: 0.189, hop: 0.156 };
  const TRIG = { // what the park plays, and when
    enter: ["card", "music"],  // the park's code
    soundon: ["music"],        // the park's code, toggleAudio while muted
    hop: ["hop"],              // the park's code
    open: ["card"],            // the park's code
    close: ["card"],           // the park's code
    theme: ["card"],           // the park's code
    sound: ["card"],           // the park's code, toggleAudio while not muted
    poke: ["creature"],        // the park's code
  };
  const rows = Object.fromEntries([...fig.querySelectorAll(".sb-row")].map((r) => [r.dataset.row, r]));
  const waves = Object.fromEntries([...fig.querySelectorAll("[data-wave]")].map((c) => [c.dataset.wave, c]));
  const gate = fig.querySelector("[data-mute]");
  const musicBtn = fig.querySelector('[data-play="music"]');
  const musicTime = fig.querySelector('[data-time="music"]');
  let ctx = null, music = null, isMuted = false, onScreen = false;
  const buffers = {}, playing = {};
  const C = {};

  const ensure = () => {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  };
  const getBuffer = (name) => buffers[name] || (buffers[name] = fetch(asset(FILE[name]))
    .then((r) => r.arrayBuffer())
    .then((a) => new Promise((res, rej) => ensure().decodeAudioData(a, res, rej))));

  async function playSfx(name) {
    if (isMuted) return; // the park's code
    ensure();
    const buf = await getBuffer(name);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const gain = ctx.createGain(); gain.gain.value = VOL[name];
    src.connect(gain).connect(ctx.destination);
    src.start();
    playing[name] = { t0: performance.now(), dur: Math.max(buf.duration, 0.35) * 1000, real: buf.duration * 1000 };
    tick();
  }
  function musicOn() {
    ensure();
    if (!music) {
      music = new Audio(asset(FILE.music)); music.loop = true; music.preload = "auto";
      const node = ctx.createMediaElementSource(music), gain = ctx.createGain();
      gain.gain.value = VOL.music; // the park's code
      node.connect(gain).connect(ctx.destination);
    }
    music.play().catch(() => {});
    musicBtn.setAttribute("aria-pressed", "true"); musicBtn.textContent = "Stop music";
    tick();
  }
  function musicOff() {
    if (music) music.pause();
    musicBtn.setAttribute("aria-pressed", "false"); musicBtn.textContent = "Music";
  }
  function setMuted(m) {
    isMuted = m;
    gate.textContent = m ? "Sound is off. Turn it on" : "Sound is on. Turn it off"; gate.setAttribute("aria-pressed", String(m));
    fig.classList.toggle("is-muted", m);
  }
  /* toggleAudio, the park's code */
  function toggleAudio() {
    if (!isMuted) { playSfx("card"); setMuted(true); musicOff(); }
    else { setMuted(false); musicOn(); }
  }

  function run(names) { names.forEach((n) => (n === "music" ? (isMuted ? null : musicOn()) : playSfx(n))); }

  fig.querySelectorAll("[data-play]").forEach((b) => b.addEventListener("click", () => {
    const n = b.dataset.play;
    if (n === "music") { if (music && !music.paused) musicOff(); else if (!isMuted) musicOn(); }
    else playSfx(n);
  }));
  fig.querySelectorAll("[data-trig]").forEach((b) => b.addEventListener("click", () => {
    const k = b.dataset.trig;
    if (k === "sound") { if (!isMuted) toggleAudio(); return; }
    if (k === "soundon") { if (isMuted) toggleAudio(); else musicOn(); return; }
    run(TRIG[k]);
  }));
  gate.addEventListener("click", toggleAudio);

  /* waveforms and wires */
  function drawWave(name, f) {
    const c = waves[name]; const r = c.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height)), d = DPR();
    if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
    const g = c.getContext("2d"); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
    const pk = PEAKS[name]; if (!pk) return;
    const bw = w / pk.length;
    pk.forEach((v, i) => {
      const bh = Math.max(1, v * (h - 2));
      g.fillStyle = f >= 0 && i / pk.length <= f ? C.tint : C.ink3;
      g.fillRect(i * bw + 0.5, (h - bh) / 2, Math.max(1, bw - 1.5), bh);
    });
    if (f >= 0) { g.fillStyle = C.ink; g.fillRect(Math.min(w - 1.5, f * w), 0, 1.5, h); }
  }
  function drawWires() {
    Object.values(rows).forEach((row) => {
      const svg = row.querySelector(".sb-wire");
      if (getComputedStyle(svg).display === "none") return;
      const rr = svg.getBoundingClientRect();
      const play = row.querySelector(".sb-play").getBoundingClientRect();
      const y2 = play.top + play.height / 2 - rr.top, w = rr.width;
      const paths = [...row.querySelectorAll(".sb-trig button")].map((b) => {
        const br = b.getBoundingClientRect(); const y1 = br.top + br.height / 2 - rr.top;
        return `<path d="M0,${y1.toFixed(1)} C${(w * 0.55).toFixed(1)},${y1.toFixed(1)} ${(w * 0.45).toFixed(1)},${y2.toFixed(1)} ${(w - 6).toFixed(1)},${y2.toFixed(1)}"/>`;
      }).join("");
      svg.setAttribute("viewBox", `0 0 ${w} ${rr.height}`);
      svg.innerHTML = paths;
    });
  }
  const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  let ticking = false;
  function tick() {
    if (ticking || !onScreen) return;
    ticking = true;
    S.raf(() => {
      const now = performance.now(); let any = false;
      ["hop", "card", "creature"].forEach((n) => {
        const p = playing[n];
        if (p && now - p.t0 < p.dur) { any = true; rows[n].classList.add("is-on"); drawWave(n, Math.min(1, (now - p.t0) / p.real)); }
        else if (p) { delete playing[n]; rows[n].classList.remove("is-on"); drawWave(n, -1); }
      });
      const m = music && !music.paused;
      rows.music.classList.toggle("is-on", !!m);
      if (m) { any = true; drawWave("music", music.currentTime / (music.duration || DUR.music)); musicTime.textContent = `${fmtTime(music.currentTime)} of 2:04`; }
      if (!any || !onScreen) { ticking = false; if (!m) { drawWave("music", -1); musicTime.textContent = "2:04"; } return false; }
      return true;
    });
  }
  function layout() {
    Object.assign(C, { ink: css("--ink"), ink3: css("--ink-3"), tint: css("--tint-ink") });
    Object.keys(waves).forEach((n) => drawWave(n, -1));
    drawWires();
  }
  S.onVisible(fig, () => { onScreen = true; layout(); tick(); }, () => { onScreen = false; musicOff(); });
  new ResizeObserver(() => { if (onScreen) layout(); }).observe(fig);
}

/* =====================================================================
   Fig. 3  Night takes a second
   ===================================================================== */
function figNight(fig) {
  const svg = fig.querySelector(".night-svg");
  const tabs = [...fig.querySelectorAll("[data-theme]")];
  const replay = fig.querySelector("[data-replay]");
  const out = (k) => fig.querySelector(`[data-o="${k}"]`);
  // GSAP's power2.inOut (a cubic) and CSS ease-in, written out so the figure needs no library
  const power2InOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const cubic = (x1, y1, x2, y2) => (x) => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    let lo = 0, hi = 1, s = x;
    for (let i = 0; i < 30; i++) { s = (lo + hi) / 2; const bx = 3 * (1 - s) * (1 - s) * s * x1 + 3 * (1 - s) * s * s * x2 + s * s * s; if (bx < x) lo = s; else hi = s; }
    return 3 * (1 - s) * (1 - s) * s * y1 + 3 * (1 - s) * s * s * y2 + s * s * s;
  };
  const easeIn = cubic(0.42, 0, 1, 1);

  const LOADED = { amb: [0x40 / 255, 0x40 / 255, 0x40 / 255, 2.7], sun: [1, 1, 1, 1], card: "#1E9A64" }; // the park's code, 307; the park's stylesheet
  const NIGHT = { amb: [0.25, 0.31, 0.78, 0.9], sun: [0.25, 0.41, 0.88, 0.8], card: "#755DCB" };        // the park's code; the park's stylesheet
  const DAY = { amb: [1, 1, 1, 0.8], sun: [1, 1, 1, 1], card: "#1E9A64" };                              // the park's code
  let state = "day", from = LOADED, to = NIGHT, label = "As loaded, to night";
  let t = 0, playing = false, onScreen = false, built = false, L = null;

  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const rgb = (c) => `rgb(${c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255)).join(",")})`;
  const lit = (c) => [c[0] * c[3], c[1] * c[3], c[2] * c[3]];
  const cardAt = (s) => { const k = easeIn(Math.min(1, Math.max(0, (s - 0.1) / 0.4))); const a = hex(from.card), b = hex(to.card); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(",")})`; }; // the park's stylesheet
  const at = (s) => { const e = power2InOut(Math.min(1, Math.max(0, s))); return { e, amb: mix(from.amb, to.amb, e), sun: mix(from.sun, to.sun, e) }; };

  function build() {
    const w = Math.max(300, Math.round(svg.getBoundingClientRect().width));
    const narrow = w < 560;
    const rowH = narrow ? 24 : 30, lab = 18, gap = narrow ? 14 : 18;
    const y0 = 22;
    const rowsY = [0, 1, 2].map((i) => y0 + lab + i * (lab + rowH + gap));
    const cy0 = rowsY[2] + rowH + 34, ch = narrow ? 92 : 120;
    const axisY = cy0 + ch;
    const h = axisY + 26;
    const x = (s) => 1 + s * (w - 2);
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    svg.style.height = h + "px";
    const names = [["Ambient light", "colour × intensity"], ["The sun", "colour × intensity"], ["Cards and buttons", "CSS, 0.4 s ease-in after 0.1 s"]];
    let s = `<text class="n-strong" data-title x="0" y="12">${label}</text>`;
    names.forEach(([a, b], i) => {
      s += `<text class="n-strong" x="0" y="${rowsY[i] - 7}">${a}</text><text x="${w}" y="${rowsY[i] - 7}" text-anchor="end">${narrow && i === 2 ? "CSS" : b}</text>`;
      s += `<g data-strip="${i}">`;
      for (let f = 0; f < 60; f++) s += `<rect class="n-cell" x="${x(f / 60).toFixed(2)}" y="${rowsY[i]}" width="${Math.max(1, (w - 2) / 60 - (w < 560 ? 1 : 2)).toFixed(2)}" height="${rowH}"/>`;
      s += `</g>`;
    });
    // curves
    let pg = "", pc = "";
    for (let i = 0; i <= 120; i++) { const p = i / 120; pg += `${i ? "L" : "M"}${x(p).toFixed(1)},${(axisY - power2InOut(p) * ch).toFixed(1)}`; pc += `${i ? "L" : "M"}${x(p).toFixed(1)},${(axisY - easeIn(Math.min(1, Math.max(0, (p - 0.1) / 0.4))) * ch).toFixed(1)}`; }
    s += `<line class="n-grid" x1="0" x2="${w}" y1="${axisY - ch}" y2="${axisY - ch}"/><line class="n-axis" x1="0" x2="${w}" y1="${axisY}" y2="${axisY}"/>`;
    s += `<path class="n-css" d="${pc}"/><path class="n-gsap" d="${pg}"/>`;
    s += `<text x="${x(0.5) + 8}" y="${axisY - ch * 0.5 + 16}">power2 in-out, 1 s</text><text x="${x(0.5) + 8}" y="${axisY - ch + 14}">ease-in</text>`;
    for (let k = 0; k <= 10; k++) { if (narrow && k % 2) continue; s += `<line class="n-axis" x1="${x(k / 10)}" x2="${x(k / 10)}" y1="${axisY}" y2="${axisY + 5}"/><text x="${x(k / 10)}" y="${axisY + 19}" text-anchor="${k === 0 ? "start" : k === 10 ? "end" : "middle"}">${k === 10 ? "1 s" : (k / 10).toFixed(1).replace(/^0/, k ? "0" : "0")}</text>`; }
    s += `<line class="n-head" data-head y1="${rowsY[0] - 2}" y2="${axisY}"/><circle class="n-dot" data-dg r="4"/><circle class="n-dot" data-dc r="3.5"/>`;
    svg.innerHTML = s;
    L = { x, axisY, ch, head: svg.querySelector("[data-head]"), dg: svg.querySelector("[data-dg]"), dc: svg.querySelector("[data-dc]"), strips: [0, 1, 2].map((i) => [...svg.querySelectorAll(`[data-strip="${i}"] rect`)]), title: svg.querySelector("[data-title]") };
    paintStrips();
    paintHead();
  }
  function paintStrips() {
    if (!L) return;
    L.title.textContent = label;
    for (let f = 0; f < 60; f++) {
      const s = (f + 1) / 60, v = at(s);
      L.strips[0][f].setAttribute("fill", rgb(lit(v.amb)));
      L.strips[1][f].setAttribute("fill", rgb(lit(v.sun)));
      L.strips[2][f].setAttribute("fill", cardAt(s));
    }
  }
  function paintHead() {
    if (!L) return;
    const v = at(t), xx = L.x(t);
    L.head.setAttribute("x1", xx); L.head.setAttribute("x2", xx);
    L.dg.setAttribute("cx", xx); L.dg.setAttribute("cy", L.axisY - v.e * L.ch);
    L.dc.setAttribute("cx", xx); L.dc.setAttribute("cy", L.axisY - easeIn(Math.min(1, Math.max(0, (t - 0.1) / 0.4))) * L.ch);
    out("t").textContent = t.toFixed(2);
    out("e").textContent = v.e.toFixed(2);
    out("amb").textContent = `${v.amb.slice(0, 3).map((n) => n.toFixed(2)).join(" ")} × ${v.amb[3].toFixed(2)}`;
    out("sun").textContent = `${v.sun.slice(0, 3).map((n) => n.toFixed(2)).join(" ")} × ${v.sun[3].toFixed(2)}`;
  }
  function run() {
    t = 0; paintStrips();
    if (S.reduce || !onScreen) { t = 1; paintHead(); return; }
    let t0 = -1;
    if (playing) return;
    playing = true;
    S.raf((now) => {
      if (t0 < 0) t0 = now;
      t = Math.min(1, (now - t0) / 1000); // the tween's duration, the park's code
      paintHead();
      if (t >= 1 || !onScreen) { playing = false; t = 1; paintHead(); return false; }
      return true;
    });
  }
  let firstNight = true;
  tabs.forEach((b) => b.addEventListener("click", () => {
    const n = b.dataset.theme;
    if (n === "night" && state !== "night") { from = firstNight ? LOADED : DAY; to = NIGHT; label = firstNight ? "As loaded, to night" : "Day to night"; firstNight = false; state = "night"; }
    else if (n === "day" && state !== "day") { from = NIGHT; to = DAY; label = "Night back to day"; state = "day"; }
    tabs.forEach((o) => o.setAttribute("aria-selected", String(o.dataset.theme === state)));
    run();
  }));
  replay.addEventListener("click", () => run());
  S.onVisible(fig, () => { onScreen = true; if (!built) { built = true; build(); new ResizeObserver(() => build()).observe(svg); } }, () => { onScreen = false; });
}

/* =====================================================================
   Fig. 3  What the file is made of
   ===================================================================== */
const FILE_BYTES = 4244772;
const MEASURES = {
  bytes: {
    total: FILE_BYTES,
    rows: [
      ["Level, the scenery", 3290420],
      ["Ground_Collider, the floor", 297616],
      ["The 3 billboard pictures", 146464, 1],
      ["The 6 creatures", 126012, 1],
      ["Picnic", 112292, 1],
      ["Character", 101930],
      ["Names, materials and layout", 87976],
      ["Text, the lettering", 58848],
      ["Chest", 16028, 1],
      ["The 3 billboards", 7152, 1],
    ],
    foot: "4,244,772 bytes in the file. Green is what you can click.",
  },
  tris: {
    total: 79599,
    rows: [
      ["Level, the scenery", 63470],
      ["Ground_Collider, the floor", 8196],
      ["Picnic", 2122, 1],
      ["The 6 creatures", 2058, 1],
      ["Character", 1895],
      ["Text, the lettering", 1488],
      ["Chest", 250, 1],
      ["The 3 billboards", 120, 1],
    ],
    foot: "79,599 triangles in the file. Green is what you can click.",
  },
  wire: {
    total: 2686930,
    rows: [
      ["The model, compressed", 1198730],
      ["The music", 1192797],
      ["three.js", 187055],
      ["three.js add-ons", 31742],
      ["GSAP", 25515],
      ["The park's own script", 21339],
      ["The 3 sound effects", 19865],
      ["Howler", 8628],
      ["The stylesheet", 1259],
    ],
    foot: "2,686,930 bytes over the wire, not counting the page itself, its typeface and a small loader script.",
  },
};
const num = (n) => n.toLocaleString("en-GB");
const pct = (n, t) => { const p = (n / t) * 100; return (p < 1 ? p.toFixed(2) : p.toFixed(1)) + "%"; };

function figBytes(fig) {
  const body = fig.querySelector(".bytes-body");
  const tabs = [...fig.querySelectorAll("[data-m]")];
  function show(m) {
    const M = MEASURES[m];
    tabs.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.m === m)));
    body.innerHTML = `<ul class="bl">${M.rows.map(([name, n, click]) => `<li${click ? ' class="is-click"' : ""}><span class="bl-name">${name}</span><span class="bl-bar"><i style="width:${Math.max(0.15, (n / M.total) * 100).toFixed(2)}%"></i></span><span class="bl-n">${num(n)}</span><span class="bl-p">${pct(n, M.total)}</span></li>`).join("")}</ul><p class="bl-foot">${M.foot}</p>`;
  }
  tabs.forEach((b) => b.addEventListener("click", () => show(b.dataset.m)));
  show("bytes");
}

/* =====================================================================
   Fig. 6  One sun: the real shadow map and tone mapping, switchable
   ===================================================================== */
function figLight(fig) {
  const host = fig.querySelector(".light-canvas");
  const sTabs = [...fig.querySelectorAll("[data-shadow]")], tTabs = [...fig.querySelectorAll("[data-tone]")];
  const out = (k) => fig.querySelector(`[data-o="${k}"]`);
  let built = false, running = false, needs = true;
  let THREE, renderer, scene, root, cam, sun, clip, centre, W = 0, H = 0;

  S.onVisible(fig, start, stop);
  async function start() {
    running = true;
    if (!built) { built = true; await build(); }
    if (!renderer || !running) return;
    needs = true;
    S.raf(loop);
  }
  function stop() { running = false; }

  async function build() {
    let park;
    try { park = await loadPark(); } catch (e) { host.querySelector(".park-wait").textContent = "The model didn't load. Open the park instead."; return; }
    THREE = park.THREE;
    renderer = makeRenderer(THREE, host);
    if (!renderer) return;
    scene = new THREE.Scene();
    ({ sun } = addLights(THREE, scene));
    let nodes;
    ({ root, nodes } = cloneRoot(park.gltf));
    nodes.Ground_Collider.visible = false;
    scene.add(root);
    const p = nodes.Character.position;
    cam = new THREE.OrthographicCamera(-50, 50, 50, -50, 1, 1000);
    cam.zoom = 2.2;
    cam.position.set(p.x - 33, 39, p.z - 37);
    cam.lookAt(p.x + 10, 0, p.z + 10);
    centre = [p.x - 0.6, p.z - 1.6];
    clip = clipPlanes(THREE);
    renderer.clippingPlanes = clip;
    host.classList.add("is-ready");
    resize();
    new ResizeObserver(resize).observe(host);
    setShadow(4096);
    setTone("aces");
    sTabs.forEach((b) => b.addEventListener("click", () => setShadow(+b.dataset.shadow)));
    tTabs.forEach((b) => b.addEventListener("click", () => setTone(b.dataset.tone)));
  }

  const recompile = () => root.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { m.needsUpdate = true; }); });

  function setShadow(n) {
    sTabs.forEach((b) => b.setAttribute("aria-selected", String(+b.dataset.shadow === n)));
    renderer.shadowMap.enabled = n > 0;
    if (n > 0) {
      sun.shadow.mapSize.set(n, n);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    recompile();
    // the shadow camera's box is 450 × 250 units; a texel is that box over the map's size
    out("texel").textContent = n ? `${(450 / n).toFixed(2)} × ${(250 / n).toFixed(2)}` : "no shadows";
    needs = true;
  }
  function setTone(t) {
    tTabs.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tone === t)));
    renderer.toneMapping = t === "aces" ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    recompile();
    needs = true;
  }

  function resize() {
    const r = host.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    renderer.setPixelRatio(DPR());
    renderer.setSize(W, H, false);
    renderer.domElement.style.width = W + "px"; renderer.domElement.style.height = H + "px";
    const aspect = W / H;
    Object.assign(cam, { left: -aspect * 50, right: aspect * 50, top: 50, bottom: -50 });
    cam.updateProjectionMatrix();
    clip.set(centre[0], centre[1], clipRadius(cam.zoom, aspect));
    needs = true;
  }

  function loop() {
    if (!running) return false;
    if (!needs) return true;
    needs = false;
    renderer.render(scene, cam);
    out("calls").textContent = num(renderer.info.render.calls);
    out("tris").textContent = num(renderer.info.render.triangles);
    return true;
  }
}

/* =====================================================================
   Every .cmp on the page: drag to compare
   ===================================================================== */
function cmp(c) {
  const box = c.querySelector(".cmp-box"), r = c.querySelector(".cmp-r");
  if (!box || !r) return;
  const set = () => box.style.setProperty("--at", r.value + "%");
  r.addEventListener("input", set);
  set();
}

/* =====================================================================
   Fig. 9  The layer on top, rebuilt from the park's stylesheet
   ===================================================================== */
const ARROW_SVG = '<svg viewBox="0 0 45 34" width="45" height="34" aria-hidden="true"><rect x="11.7988" y="17.072" width="5.64259" height="20.7622" transform="rotate(-90 11.7988 17.072)" fill="#FEFEFE"/><rect x="7.68359" y="22.7148" width="5.64259" height="28.811" transform="rotate(-90 7.68359 22.7148)" fill="#FEFEFE"/><rect x="3.93311" y="28.3574" width="5.64259" height="37.0427" transform="rotate(-90 3.93311 28.3574)" fill="#FEFEFE"/><rect y="34" width="5.64259" height="45" transform="rotate(-90 0 34)" fill="#FEFEFE"/><rect x="15.5488" y="11.4297" width="5.64259" height="13.3537" transform="rotate(-90 15.5488 11.4297)" fill="#FEFEFE"/><rect x="19.0244" y="5.78711" width="5.64259" height="6.31098" transform="rotate(-90 19.0244 5.78711)" fill="#FEFEFE"/></svg>';
const PAL = { now: { day: "#1E9A64", night: "#755DCB" }, first: { day: "#AD8671", night: "#717DAD" } };
/* white text on a colour: the contrast ratio, from relative luminance */
function contrastWhite(hex) {
  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16)));
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (L + 0.05);
}

function figUI(fig) {
  const screen = fig.querySelector(".ui-screen");
  const ui = fig.querySelector(".pk-ui");
  const bgD = fig.querySelector(".ui-bg--day"), bgN = fig.querySelector(".ui-bg--night");
  const palTabs = [...fig.querySelectorAll("[data-pal]")], thTabs = [...fig.querySelectorAll("[data-th]")];
  const out = (k) => fig.querySelector(`[data-o="${k}"]`);
  const SRC = {
    desk: ["media/park/ui-day.webp", "media/park/ui-night.webp", 1600, 1000, 1440, 900],
    phone: ["media/park/ui-phone-day.webp", "media/park/ui-phone-night.webp", 600, 1299, 390, 844],
  };
  let pal = "now", th = "day", layout = "";
  ui.querySelectorAll(".pk-arrow").forEach((a) => { a.innerHTML = ARROW_SVG; });

  function paint() {
    const hex = PAL[pal][th];
    ui.style.setProperty("--pk-bg", hex);
    screen.dataset.th = th;
    out("hex").textContent = hex;
    out("cr").textContent = contrastWhite(hex).toFixed(2);
  }
  function fit() {
    const w = fig.getBoundingClientRect().width;
    const L = w < 620 ? "phone" : "desk";
    if (L !== layout) {
      layout = L;
      screen.dataset.layout = L;
      const [d, n, iw, ih] = SRC[L];
      bgD.src = d; bgN.src = n;
      [bgD, bgN].forEach((im) => { im.width = iw; im.height = ih; });
      ui.style.width = SRC[L][4] + "px"; ui.style.height = SRC[L][5] + "px";
    }
    const sw = screen.getBoundingClientRect().width;
    ui.style.transform = `scale(${(sw / SRC[L][4]).toFixed(4)})`;
  }
  palTabs.forEach((b) => b.addEventListener("click", () => {
    pal = b.dataset.pal;
    palTabs.forEach((o) => o.setAttribute("aria-selected", String(o === b)));
    // swapping the pair isn't something the park does, so it happens at once
    ui.classList.add("is-instant");
    paint();
    requestAnimationFrame(() => requestAnimationFrame(() => ui.classList.remove("is-instant")));
  }));
  thTabs.forEach((b) => b.addEventListener("click", () => {
    th = b.dataset.th;
    thTabs.forEach((o) => o.setAttribute("aria-selected", String(o === b)));
    paint();
  }));
  ui.classList.add("is-instant");
  paint();
  fit();
  requestAnimationFrame(() => ui.classList.remove("is-instant"));
  new ResizeObserver(fit).observe(fig);
}

/* =====================================================================
   Fig. 13  One creature, one hop at a time
   ===================================================================== */
const bounceOut = (p) => {
  const n1 = 7.5625, d1 = 2.75;
  if (p < 1 / d1) return n1 * p * p;
  if (p < 2 / d1) return n1 * (p -= 1.5 / d1) * p + 0.75;
  if (p < 2.5 / d1) return n1 * (p -= 2.25 / d1) * p + 0.9375;
  return n1 * (p -= 2.625 / d1) * p + 0.984375;
};
const cubicOut = (p) => 1 - Math.pow(1 - p, 3);                                       // GSAP power2.out
const quadInOut = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);      // GSAP power1.inOut

/* The park's jumpCharacter for a creature at scale 1. The same tweens build the live hop
   and, paused, the curves the chart draws. */
function creatureTimeline(gsap, scale, pos, opts = {}) {
  const jumpHeight = 2, jumpDuration = 0.5;
  const t1 = gsap.timeline(opts.paused ? { paused: true } : {});
  t1.to(scale, { x: 1.2, y: 0.8, z: 1.2, duration: jumpDuration * 0.2, ease: "power2.out" });
  t1.to(scale, { x: 0.8, y: 1.3, z: 0.8, duration: jumpDuration * 0.3, ease: "power2.out" });
  t1.to(pos, { y: pos.y + jumpHeight, duration: jumpDuration * 0.5, ease: "power2.out" }, "<");
  t1.to(scale, { x: 1, y: 1, z: 1, duration: jumpDuration * 0.3, ease: "power1.inOut" });
  t1.to(pos, { y: pos.y, duration: jumpDuration * 0.5, ease: "bounce.out", onComplete: opts.onReady }, ">");
  t1.to(scale, { x: 1, y: 1, z: 1, duration: jumpDuration * 0.2, ease: "elastic.out(1, 0.3)" });
  return t1;
}

function figCreature(fig) {
  const host = fig.querySelector(".cr-canvas");
  const flag = fig.querySelector(".cr-flag");
  const tabs = [...fig.querySelectorAll("[data-cr]")];
  const pokeBtn = fig.querySelector("[data-poke]");
  const svg = fig.querySelector(".cr-curve");
  const out = (k) => fig.querySelector(`[data-o="${k}"]`);
  let built = false, running = false, needs = true;
  let THREE, renderer, scene, cam, nodes, clip, gsap, W = 0, H = 0;
  let who = "Chicken", isCharacterReady = true, ignored = 0, hop = null, flagT = 0, ch = null, samples = null;
  const base = {}, frame = {};

  S.onVisible(fig, start, stop);
  async function start() {
    running = true;
    if (!built) { built = true; await build(); }
    if (!renderer || !running) return;
    needs = true;
    S.raf(loop);
  }
  function stop() { running = false; }

  async function build() {
    let park;
    try { [park, gsap] = await Promise.all([loadPark(), loadGsap()]); } catch (e) { host.querySelector(".park-wait").textContent = "The model didn't load. Open the park instead."; return; }
    THREE = park.THREE;
    renderer = makeRenderer(THREE, host);
    if (!renderer) return;
    scene = new THREE.Scene();
    addLights(THREE, scene);
    let root;
    ({ root, nodes } = cloneRoot(park.gltf));
    nodes.Ground_Collider.visible = false;
    scene.add(root);
    tabs.forEach((b) => {
      const n = nodeFor(b.dataset.cr), m = nodes[n];
      base[n] = m.position.y;
      const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
      frame[n] = { c, size, ground: box.min.y };
    });
    cam = new THREE.OrthographicCamera(-50, 50, 50, -50, 1, 2000);
    clip = clipPlanes(THREE);
    renderer.clippingPlanes = clip;
    sampleCurves();
    host.classList.add("is-ready");
    resize();
    new ResizeObserver(resize).observe(host);
    new ResizeObserver(drawChart).observe(svg);
    tabs.forEach((b) => b.addEventListener("click", () => select(nodeFor(b.dataset.cr))));
    pokeBtn.addEventListener("click", () => poke());
    host.addEventListener("click", () => poke());
    host.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); poke(); } });
    select("Chicken");
  }

  /* the curves: the same timeline, paused on stand-ins and read at 200 points */
  function sampleCurves() {
    const sc = { x: 1, y: 1, z: 1 }, po = { y: 0 };
    const tl = creatureTimeline(gsap, sc, po, { paused: true });
    const T = tl.duration(), N = 200;
    samples = { T, pts: [] };
    for (let i = 0; i <= N; i++) { const t = (i / N) * T; tl.seek(t, false); samples.pts.push([t, po.y, sc.y, sc.x]); }
    tl.kill();
  }

  function select(n) {
    who = n;
    tabs.forEach((b) => b.setAttribute("aria-selected", String(nodeFor(b.dataset.cr) === n)));
    place();
  }

  /* the park's own view direction, framed on one creature, cut to a square of ground round it */
  function place() {
    if (!cam || !W) return;
    const f = frame[who];
    const reach = Math.max(f.size.x, f.size.z);
    const R = Math.max(2.6, reach * 0.95 + 0.8);
    const tall = f.size.y * 1.3 + 2;
    const aspect = W / H;
    const across = (2 * Math.SQRT2 * R) / 0.86, high = (1.5 * R + tall * 0.86) * 1.22;
    const viewH = Math.max(across / aspect, high);
    cam.zoom = 100 / viewH;
    const t = new THREE.Vector3(f.c.x, f.ground + tall * 0.32, f.c.z);
    cam.position.copy(t).add(new THREE.Vector3(-43, 39, -47));
    cam.lookAt(t);
    Object.assign(cam, { left: -aspect * 50, right: aspect * 50, top: 50, bottom: -50 });
    cam.updateProjectionMatrix();
    clip.set(f.c.x, f.c.z, R);
    needs = true;
  }

  function resize() {
    const r = host.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    renderer.setPixelRatio(DPR());
    renderer.setSize(W, H, false);
    renderer.domElement.style.width = W + "px"; renderer.domElement.style.height = H + "px";
    place();
  }

  function poke() {
    if (!gsap || !nodes) return;
    if (!isCharacterReady) {
      ignored++;
      out("ign").textContent = ignored;
      flag.textContent = "Ignored: a creature is still in the air";
      flag.hidden = false;
      flagT = performance.now() + 1100;
      return;
    }
    const mesh = nodes[who];
    const tl = creatureTimeline(gsap, mesh.scale, mesh.position, { onReady: () => { isCharacterReady = true; } });
    isCharacterReady = false;
    hop = { n: who, tl, y0: base[who] };
    host.classList.add("is-played");
  }

  function loop() {
    if (!running) return false;
    const now = performance.now();
    if (flag && !flag.hidden && now > flagT) flag.hidden = true;
    if (hop) {
      // the readout follows the timeline's own clock, so time, rise and scale always agree
      const m = nodes[hop.n], t = Math.min(samples.T, hop.tl.time()), done = hop.tl.progress() >= 1;
      const f2 = (v) => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2); // no "-0.00" after the bounce
      out("t").textContent = f2(t);
      out("y").textContent = f2(m.position.y - hop.y0);
      out("sy").textContent = f2(m.scale.y);
      out("sx").textContent = f2(m.scale.x);
      if (done) { playhead(-1); hop = null; } else playhead(t, m.position.y - hop.y0, m.scale.y, m.scale.x);
      needs = true;
    }
    if (needs) { needs = false; renderer.render(scene, cam); }
    return true;
  }

  /* ---- the chart: rise on top, height and width below, ready at 0.75 s ---- */
  function drawChart() {
    if (!samples) return;
    const w = Math.max(280, Math.round(svg.getBoundingClientRect().width));
    const narrow = w < 560;
    const l = narrow ? 38 : 46, r = 12, top = 26, h1 = narrow ? 70 : 84, gap = 34, h2 = narrow ? 80 : 96;
    const y1 = (v) => top + h1 - (v / 2.2) * h1;                       // rise, 0 to 2.2 units
    const y2 = (v) => top + h1 + gap + h2 - ((v - 0.7) / 0.7) * h2;    // scale, 0.7 to 1.4
    const T = samples.T, x = (t) => l + (t / T) * (w - l - r);
    const axis = top + h1 + gap + h2, hgt = axis + 44;
    svg.setAttribute("viewBox", `0 0 ${w} ${hgt}`);
    svg.style.height = hgt + "px";
    const path = (k, y) => samples.pts.map((p, i) => `${i ? "L" : "M"}${x(p[0]).toFixed(1)},${y(p[k]).toFixed(1)}`).join("");
    let s = "";
    s += `<text class="cc-strong" x="0" y="${top - 12}">Rise</text><text x="${w - r}" y="${top - 12}" text-anchor="end">units</text>`;
    [0, 1, 2].forEach((v) => { s += `<line class="cc-grid" x1="${l}" x2="${w - r}" y1="${y1(v)}" y2="${y1(v)}"/><text x="${l - 8}" y="${y1(v) + 4}" text-anchor="end">${v}</text>`; });
    s += `<text class="cc-strong" x="0" y="${top + h1 + gap - 12}">Height and width</text><text x="${w - r}" y="${top + h1 + gap - 12}" text-anchor="end">scale</text>`;
    [0.8, 1.0, 1.2].forEach((v) => { s += `<line class="cc-grid" x1="${l}" x2="${w - r}" y1="${y2(v)}" y2="${y2(v)}"/><text x="${l - 8}" y="${y2(v) + 4}" text-anchor="end">${v.toFixed(1)}</text>`; });
    // the stretch where a poke does nothing
    s += `<rect class="cc-wait" x="${x(0)}" y="${axis + 26}" width="${x(0.75) - x(0)}" height="6"/><text x="${x(0)}" y="${axis + 44}">pokes ignored</text>`;
    s += `<line class="cc-ready" x1="${x(0.75)}" x2="${x(0.75)}" y1="${top - 4}" y2="${axis + 32}"/><text class="cc-tint" x="${x(0.75) - 6}" y="${axis + 44}" text-anchor="end">ready, 0.75 s</text>`;
    const ticks = narrow ? [0, 0.35, 0.75] : [0, 0.1, 0.25, 0.35, 0.5, 0.75];
    // 0.75 keeps its tick but not its number: the ready line runs through there, and "ready, 0.75 s" names it
    ticks.forEach((t) => { s += `<line class="cc-axis" x1="${x(t)}" x2="${x(t)}" y1="${axis}" y2="${axis + 5}"/>` + (t === 0.75 ? "" : `<text x="${x(t)}" y="${axis + 18}" text-anchor="middle">${t}</text>`); });
    s += `<text x="${w - r}" y="${axis + 18}" text-anchor="end">s</text>`;
    s += `<line class="cc-axis" x1="${l}" x2="${w - r}" y1="${axis}" y2="${axis}"/>`;
    s += `<path class="cc-y" d="${path(1, y1)}"/><path class="cc-x" d="${path(3, y2)}"/><path class="cc-y" d="${path(2, y2)}"/>`;
    if (!narrow) s += `<text class="cc-strong" x="${x(0.25)}" y="${y2(1.3) - 8}" text-anchor="middle">height 1.3</text><text x="${x(0.1)}" y="${y2(1.2) - 8}" text-anchor="middle">width 1.2</text>`;
    s += `<line class="cc-head" data-h y1="${top - 4}" y2="${axis}" visibility="hidden"/><circle class="cc-dot" data-a r="4" visibility="hidden"/><circle class="cc-dot" data-b r="4" visibility="hidden"/><circle class="cc-dotx" data-c r="3.5" visibility="hidden"/>`;
    svg.innerHTML = s;
    ch = { x, y1, y2, h: svg.querySelector("[data-h]"), a: svg.querySelector("[data-a]"), b: svg.querySelector("[data-b]"), c: svg.querySelector("[data-c]") };
  }
  function playhead(t, rise, sy, sx) {
    if (!ch) return;
    const vis = t >= 0 ? "visible" : "hidden";
    [ch.h, ch.a, ch.b, ch.c].forEach((e) => e.setAttribute("visibility", vis));
    if (t < 0) return;
    const xx = ch.x(t);
    ch.h.setAttribute("x1", xx); ch.h.setAttribute("x2", xx);
    ch.a.setAttribute("cx", xx); ch.a.setAttribute("cy", ch.y1(rise));
    ch.b.setAttribute("cx", xx); ch.b.setAttribute("cy", ch.y2(sy));
    ch.c.setAttribute("cx", xx); ch.c.setAttribute("cy", ch.y2(sx));
  }
}

/* =====================================================================
   Fig. 15  The mix: each sound's average and peak, in the file and as played
   ===================================================================== */
const LEVELS = { // dBFS, measured from the park's own sound files
  file: { music: [-13.8, -3.4], hop: [-34.1, -23.0], card: [-25.2, -4.1], creature: [-15.8, -7.6] },
  played: { music: [-24.3, -13.9], hop: [-34.1, -23.0], card: [-31.2, -10.1], creature: [-21.8, -13.6] },
};
function figMix(fig) {
  const svg = fig.querySelector(".mix-svg");
  const tabs = [...fig.querySelectorAll("[data-lv]")];
  const ROWS = [["music", "Music", "volume 0.3"], ["hop", "Hop", "volume 1.0"], ["card", "Card", "volume 0.5"], ["creature", "Creature", "volume 0.5"]];
  let mode = "played", cur = JSON.parse(JSON.stringify(LEVELS.played)), L = null;
  const dbs = (v) => (v < 0 ? "−" : "") + Math.abs(v).toFixed(1);

  function build() {
    const w = Math.max(280, Math.round(svg.getBoundingClientRect().width));
    const narrow = w < 600;
    const lab = narrow ? 0 : 176, valW = narrow ? 0 : 210, x0 = lab, x1 = w - valW - (narrow ? 4 : 24);
    const rowH = narrow ? 64 : 52, top = 8, barH = 12;
    const X = (db) => x0 + ((db + 40) / 40) * (x1 - x0);
    const axis = top + ROWS.length * rowH + 6, h = axis + 30;
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    svg.style.height = h + "px";
    let s = "";
    [-40, -30, -20, -10, 0].forEach((d) => { s += `<line class="mx-grid" x1="${X(d)}" x2="${X(d)}" y1="${top}" y2="${axis}"/><text x="${X(d)}" y="${axis + 18}" text-anchor="${d === -40 ? "start" : d === 0 ? "end" : "middle"}">${d === 0 ? "0 dB" : dbs(d)}</text>`; });
    ROWS.forEach(([k, name, vol], i) => {
      const yb = top + i * rowH + (narrow ? 30 : 20);
      const ty = narrow ? yb - 10 : yb + barH - 1;
      s += `<text class="mx-name" x="${narrow ? 0 : 0}" y="${ty}">${name}<tspan class="mx-vol" dx="10">${vol}</tspan></text>`;
      s += `<rect class="mx-bar${k === "hop" ? " is-hop" : ""}" data-bar="${k}" x="${X(-40)}" y="${yb}" height="${barH}" width="0"/>`;
      s += `<line class="mx-peak" data-peak="${k}" y1="${yb - 6}" y2="${yb + barH + 6}"/>`;
      s += `<text class="mx-val" data-val="${k}" x="${narrow ? w : w}" y="${ty}" text-anchor="end"></text>`;
    });
    svg.innerHTML = s;
    L = { X, bars: {}, peaks: {}, vals: {} };
    ROWS.forEach(([k]) => { L.bars[k] = svg.querySelector(`[data-bar="${k}"]`); L.peaks[k] = svg.querySelector(`[data-peak="${k}"]`); L.vals[k] = svg.querySelector(`[data-val="${k}"]`); });
    paint();
  }
  function paint() {
    if (!L) return;
    ROWS.forEach(([k]) => {
      const [avg, peak] = cur[k];
      L.bars[k].setAttribute("width", Math.max(0, L.X(avg) - L.X(-40)).toFixed(1));
      L.peaks[k].setAttribute("x1", L.X(peak).toFixed(1)); L.peaks[k].setAttribute("x2", L.X(peak).toFixed(1));
      L.vals[k].textContent = `average ${dbs(avg)} · peak ${dbs(peak)}`;
    });
  }
  function go(m) {
    mode = m;
    tabs.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.lv === m)));
    const from = JSON.parse(JSON.stringify(cur)), to = LEVELS[m];
    if (S.reduce) { cur = JSON.parse(JSON.stringify(to)); paint(); return; }
    let t0 = -1;
    S.raf((now) => {
      if (t0 < 0) t0 = now;
      const k = Math.min(1, (now - t0) / 350), e = 1 - Math.pow(1 - k, 3);
      Object.keys(to).forEach((n) => { cur[n] = [0, 1].map((i) => from[n][i] + (to[n][i] - from[n][i]) * e); });
      paint();
      return k < 1;
    });
  }
  tabs.forEach((b) => b.addEventListener("click", () => go(b.dataset.lv)));
  build();
  new ResizeObserver(build).observe(svg);
}

/* =====================================================================
   The small drawings beside the decisions, each worked out from the park's numbers
   ===================================================================== */
const MW = 440, MH = 275;
const tx = (x, y, s, cls = "", anchor = "start") => `<text${cls ? ` class="${cls}"` : ""} x="${(+x).toFixed(1)}" y="${(+y).toFixed(1)}" text-anchor="${anchor}">${s}</text>`;
const ln = (x1, y1, x2, y2, cls = "m-ink") => `<line class="${cls}" x1="${(+x1).toFixed(1)}" y1="${(+y1).toFixed(1)}" x2="${(+x2).toFixed(1)}" y2="${(+y2).toFixed(1)}"/>`;
const rc = (x, y, w, h, cls = "f-ink", extra = "") => `<rect class="${cls}" x="${(+x).toFixed(1)}" y="${(+y).toFixed(1)}" width="${Math.max(0, w).toFixed(1)}" height="${Math.max(0, h).toFixed(1)}"${extra}/>`;
const dim = (x1, y1, x2, y2) => ln(x1, y1, x2, y2, "m-dim") + (x1 === x2 ? ln(x1 - 4, y1, x1 + 4, y1, "m-dim") + ln(x2 - 4, y2, x2 + 4, y2, "m-dim") : ln(x1, y1 - 4, x1, y1 + 4, "m-dim") + ln(x2, y2 - 4, x2, y2 + 4, "m-dim"));

/* one hop, frame by frame, as the park steps it */
function hopFrames(jump = JUMP_HEIGHT, move = MOVE_SPEED, grav = GRAVITY) {
  const pts = [[0, 0]];
  let y = 0, vy = jump, x = 0, onFloor = true, n = 0;
  do { n++; if (!onFloor) vy -= grav * STEP; y += vy * STEP; x += move * STEP; onFloor = false; pts.push([x, Math.max(0, y)]); } while (y > 0 && n < 4000);
  return pts;
}

const MINIS = {
  camera() {
    // plan view, seen from above: x to the right, z up the page, 4.2 px a unit
    const k = 4.2, ox = 270, oy = 95, P = (X, Z) => [ox + X * k, oy - Z * k];
    const [cx, cy] = P(-33, -37), [lx, ly] = P(10, 10);
    let s = tx(0, 16, "Seen from above", "t-strong");
    s += ln(cx, cy, lx, ly, "m-sight");
    s += ln(40, oy, ox, oy, "m-ext") + ln(ox, oy, ox, 268, "m-ext");
    s += dim(40, oy, 40, cy) + tx(48, (oy + cy) / 2 + 4, "37");
    s += dim(cx, 268, ox, 268) + tx((cx + ox) / 2, 262, "33", "", "middle");
    s += ln(cx, cy, 40, cy, "m-ext") + ln(cx, cy, cx, 268, "m-ext");
    s += dim(ox, 36, lx, 36) + tx((ox + lx) / 2, 30, "10", "", "middle");
    s += dim(332, oy, 332, ly) + tx(338, (oy + ly) / 2 + 4, "10");
    s += ln(ox, oy, ox, 36, "m-ext") + ln(lx, ly, lx, 36, "m-ext") + ln(lx, ly, 332, ly, "m-ext") + ln(ox, oy, 332, oy, "m-ext");
    s += `<g transform="translate(${cx} ${cy}) rotate(${((Math.atan2(ly - cy, lx - cx) * 180) / Math.PI).toFixed(1)})">${rc(-9, -6, 18, 12, "f-ink")}${`<path class="f-ink" d="M9 -4 L16 -8 L16 8 L9 4 Z"/>`}</g>`;
    s += tx(cx - 16, cy - 16, "camera,", "t-strong", "end") + tx(cx - 16, cy - 2, "39 up", "", "end");
    s += rc(ox - 5, oy - 5, 10, 10, "f-tint") + tx(ox + 12, oy + 18, "character", "t-strong");
    s += ln(lx - 6, ly, lx + 6, ly, "m-ink") + ln(lx, ly - 6, lx, ly + 6, "m-ink") + tx(lx + 12, ly - 10, "looks here");
    return s;
  },
  contrast() {
    const sw = (x, y, hex, label) => {
      const cr = contrastWhite(hex).toFixed(2);
      return rc(x, y, 180, 78, "", ` fill="${hex}"`) + `<text class="t-pixel" x="${x + 14}" y="${y + 50}">Aa</text>` + `<text class="t-white" x="${x + 166}" y="${y + 47}" text-anchor="end">${cr} : 1</text>` + tx(x, y + 96, `${hex}, ${label}`);
    };
    let s = tx(40, 18, "The first pair", "t-strong") + sw(40, 28, PAL.first.day, "day") + sw(230, 28, PAL.first.night, "night");
    s += tx(40, 156, "Now", "t-strong") + sw(40, 166, PAL.now.day, "day") + sw(230, 166, PAL.now.night, "night");
    return s;
  },
  arc() {
    const pts = hopFrames(), k = 64, ox = 46, oy = 214, last = pts[pts.length - 1];
    const apex = Math.max(...pts.map((p) => p[1]));
    let s = tx(0, 16, "One hop, a dot per frame", "t-strong");
    s += ln(20, oy, 420, oy, "m-ink");
    s += ln(ox + 1.2 * k, oy - apex * k, ox + 4.2 * k, oy - apex * k, "m-dash") + tx(ox + 4.3 * k, oy - apex * k + 4, apex.toFixed(2));
    pts.forEach(([x, y], i) => { s += `<circle class="${i ? "f-ink" : "f-tint"}" cx="${(ox + x * k).toFixed(1)}" cy="${(oy - y * k).toFixed(1)}" r="3"/>`; });
    s += dim(ox, oy + 22, ox + last[0] * k, oy + 22) + tx(ox + (last[0] * k) / 2, oy + 42, `${last[0].toFixed(2)} along, in ${pts.length - 1} frames`, "", "middle");
    return s;
  },
  frames() {
    const pts = hopFrames(), n = pts.length - 1, x0 = 40, cw = 360 / n, base = 200, k = 56;
    let s = tx(0, 16, "The same 22 frames, every hop", "t-strong");
    pts.slice(1).forEach(([, y], i) => { s += rc(x0 + i * cw + 1, base - y * k, cw - 3, y * k, i === n - 1 ? "f-tint" : "f-soft"); });
    s += ln(x0, base, x0 + 360, base, "m-ink");
    for (let i = 0; i <= n; i++) s += ln(x0 + i * cw, base, x0 + i * cw, base + (i % 11 === 0 ? 8 : 4), "m-ink");
    s += tx(x0, base + 24, "0") + tx(x0 + 360, base + 24, `${n} frames`, "", "end");
    s += tx(x0, base + 46, `a step of ${STEP} a frame`) + tx(x0 + 360, base + 46, `${(n / 60).toFixed(2)} s at 60 Hz`, "", "end");
    s += tx(MW, base - 4, "lands", "t-tint", "end");
    return s;
  },
  run() {
    const pts = hopFrames(), n = pts.length - 1, x0 = 30, span = 380, per = span / 3, k = 46, base = 190;
    let s = tx(0, 16, "Hold an arrow: 3 hops, back to back", "t-strong");
    s += ln(x0, base, x0 + span, base, "m-ink");
    for (let h = 0; h < 3; h++) {
      s += `<path class="m-ink" d="${pts.map(([, y], i) => `${i ? "L" : "M"}${(x0 + h * per + (i / n) * per).toFixed(1)},${(base - y * k).toFixed(1)}`).join("")}"/>`;
      s += `<circle class="f-tint" cx="${(x0 + h * per).toFixed(1)}" cy="${base}" r="3.5"/>`;
      s += ln(x0 + (h + 1) * per, base, x0 + (h + 1) * per, base + 6, "m-ink") + tx(x0 + (h + 1) * per, base + 22, `${(((h + 1) * n) / 60).toFixed(2)} s`, "", "middle");
    }
    s += tx(x0, base + 22, "0", "", "middle");
    s += tx(x0 + span / 2, base + 52, `${(60 / n).toFixed(1)} hops a second`, "t-strong", "middle");
    return s;
  },
  squash() {
    const x0 = 46, x1 = 420, top = 40, bot = 220, T = 0.5;
    const X = (s) => x0 + (s / T) * (x1 - x0), Y = (v) => top + ((1.14 - v) / 0.28) * (bot - top);
    const seg = [[0, 0.1, [1, 1], [1.08, 0.9], cubicOut], [0.1, 0.25, [1.08, 0.9], [0.92, 1.1], cubicOut], [0.25, 0.4, [0.92, 1.1], [1, 1], quadInOut], [0.4, 0.5, [1, 1], [1, 1], (p) => p]];
    const at = (s) => { for (const [a, b, f, to, e] of seg) if (s <= b) { const q = e(Math.max(0, (s - a) / (b - a))); return [f[0] + (to[0] - f[0]) * q, f[1] + (to[1] - f[1]) * q]; } return [1, 1]; };
    let py = "", px = "";
    for (let i = 0; i <= 100; i++) { const s = (i / 100) * T, [sx, sy] = at(s); py += `${i ? "L" : "M"}${X(s).toFixed(1)},${Y(sy).toFixed(1)}`; px += `${i ? "L" : "M"}${X(s).toFixed(1)},${Y(sx).toFixed(1)}`; }
    let s = tx(0, 16, "Take-off, 0.5 s", "t-strong");
    [0.9, 1, 1.1].forEach((v) => { s += ln(x0, Y(v), x1, Y(v), "m-grid") + tx(x0 - 8, Y(v) + 4, v.toFixed(1), "", "end"); });
    s += `<path class="m-dash" d="${px}"/><path class="m-thick" d="${py}"/>`;
    s += tx(X(0.1), Y(0.9) + 20, "height 0.9", "t-strong", "middle") + tx(X(0.25), Y(1.1) - 10, "1.1", "t-strong", "middle");
    s += tx(X(0.1), Y(1.08) - 10, "width 1.08", "", "middle") + tx(X(0.25), Y(0.92) + 20, "0.92", "", "middle");
    s += ln(x0, bot + 14, x1, bot + 14, "m-ink");
    [0, 0.1, 0.25, 0.4, 0.5].forEach((v) => { s += ln(X(v), bot + 14, X(v), bot + 19, "m-ink") + tx(X(v), bot + 34, String(v), "", "middle"); });
    return s;
  },
  turn() {
    const cx = 40, cy = 250, R = 200, rows = [];
    let s = tx(0, 16, "A quarter turn", "t-strong");
    s += `<path class="m-grid" d="M${cx + R},${cy} A${R},${R} 0 0 0 ${cx},${cy - R}"/>`;
    s += ln(cx, cy, cx, cy - R - 6, "m-target");
    for (let n = 0; n <= 9; n++) {
      const left = 90 * Math.pow(0.6, n), a = ((90 - left) * Math.PI) / 180;
      s += ln(cx, cy, cx + Math.cos(a) * R, cy - Math.sin(a) * R, n === 9 ? "m-tint" : n === 0 ? "m-ink" : "m-soft");
      rows.push([n, left]);
    }
    s += `<circle class="f-ink" cx="${cx}" cy="${cy}" r="4"/>`;
    s += tx(300, 42, "frame", "t-strong") + tx(420, 42, "to go", "t-strong", "end");
    rows.forEach(([n, left], i) => { s += tx(300, 64 + i * 20, String(n), n === 9 ? "t-tint" : "") + tx(420, 64 + i * 20, `${left < 10 ? left.toFixed(1) : Math.round(left)}°`, n === 9 ? "t-tint" : "", "end"); });
    return s;
  },
  tris() {
    const big = 63470, small = 8196, s1 = 196, s2 = s1 * Math.sqrt(small / big), y = 250;
    let s = tx(0, 16, "Triangles, as areas", "t-strong");
    s += rc(30, y - s1, s1, s1, "f-rule m-ink-s") + tx(44, y - s1 + 26, "63,470", "t-strong") + tx(44, y - s1 + 44, "the park you see");
    s += rc(250, y - s2, s2, s2, "f-tint") + tx(250, y - s2 - 50, "8,196", "t-strong") + tx(250, y - s2 - 32, "the floor you") + tx(250, y - s2 - 14, `stand on, ${Math.round((small / big) * 100)}%`);
    return s;
  },
  capsule() {
    const k = 30, cx = 150, base = 258, BODY = [
      ["#f2eef0", -0.55, 0, 0.55, 0.7], ["#efa47f", -0.42, 0.7, 0.42, 2.35], ["#df3a83", -1.05, 2.35, 1.0, 4.9], ["#f6f2f5", -1.05, 2.35, 1.0, 2.7],
      ["#efa47f", 0.2, 3.0, 0.62, 4.6], ["#efa47f", -0.85, 4.9, 0.9, 6.75], ["#3b2518", -0.98, 6.3, 0.98, 7.57], ["#3b2518", -0.98, 3.7, -0.3, 7.57], ["#1d1b18", 0.5, 5.7, 0.72, 5.98],
    ];
    let s = `<g opacity="0.45">${BODY.map(([c, x0, y0, x1, y1]) => rc(cx + x0 * k, base - y1 * k, (x1 - x0) * k, (y1 - y0) * k, "", ` fill="${c}"`)).join("")}</g>`;
    const r = CAPSULE_RADIUS * k, top = base - (CAPSULE_HEIGHT + CAPSULE_RADIUS) * k;
    s += `<rect class="m-cap" x="${cx - r}" y="${top}" width="${2 * r}" height="${base - top}" rx="${r}"/>`;
    s += dim(84, base, 84, base - CHARACTER_TALL * k) + tx(76, base - (CHARACTER_TALL * k) / 2 + 4, "7.57", "", "end");
    s += dim(196, base, 196, top) + tx(206, top + 8, `${(CAPSULE_HEIGHT + CAPSULE_RADIUS).toFixed(2)} tall,`, "t-tint") + tx(206, top + 26, `r ${CAPSULE_RADIUS}`, "t-tint");
    s += ln(40, base, 420, base, "m-ink");
    s += tx(206, 60, "Only the capsule", "t-strong") + tx(206, 78, "touches anything.") + tx(206, 104, "The rest is drawn.");
    return s;
  },
  ready() {
    const x0 = 40, x1 = 420, T = 0.85, X = (s) => x0 + (s / T) * (x1 - x0), base = 160, k = 46;
    const rise = (s) => s < 0.1 ? 0 : s < 0.35 ? 2 * cubicOut((s - 0.1) / 0.25) : s < 0.5 ? 2 : s < 0.75 ? 2 - 2 * bounceOut((s - 0.5) / 0.25) : 0;
    let p = "";
    for (let i = 0; i <= 170; i++) { const s = (i / 170) * T; p += `${i ? "L" : "M"}${X(s).toFixed(1)},${(base - rise(s) * k).toFixed(1)}`; }
    let s = tx(0, 16, "One creature's hop", "t-strong");
    s += ln(x0, base, x1, base, "m-ink") + `<path class="m-thick" d="${p}"/>`;
    s += rc(X(0), 196, X(0.75) - X(0), 8, "f-rule") + tx(X(0), 226, "pokes ignored");
    [0.2, 0.42, 0.63].forEach((v) => { s += ln(X(v) - 5, 195, X(v) + 5, 205, "m-ink") + ln(X(v) + 5, 195, X(v) - 5, 205, "m-ink"); });
    s += ln(X(0.75), 40, X(0.75), 208, "m-tint") + tx(X(0.75) - 6, 52, "ready", "t-tint", "end");
    s += `<circle class="f-tint" cx="${X(0.8).toFixed(1)}" cy="200" r="5"/>` + tx(X(0.85), 226, "this one hops", "t-tint", "end");
    [0, 0.35].forEach((v) => { s += tx(X(v), base + 18, `${v} s`, "t-small", "middle"); });
    s += tx(X(0.75) - 6, base + 18, "0.75 s", "t-small", "end");
    return s;
  },
  icons() {
    const btn = (x, icon, vbw, vbh, label, sub) => {
      const S3 = 3, size = 48 * S3, inner = size - 2 * 3 * S3 - 2 * 8 * S3, w = inner, h = (inner * vbh) / vbw;
      return rc(x, 40, size, size, "", ` fill="${PAL.now.day}" stroke="#fff" stroke-width="${3 * S3}"`) + rc(x - 1, 39, size + 2, size + 2, "m-ink-s", ' fill="none"') +
        `<svg x="${x + (size - w) / 2}" y="${40 + (size - h) / 2}" width="${w}" height="${h}" viewBox="0 0 ${vbw} ${vbh}">${icon}</svg>` +
        tx(x + size / 2, 214, label, "t-strong", "middle") + tx(x + size / 2, 234, sub, "", "middle");
    };
    return btn(50, '<rect y="17" width="24" height="37" fill="white"/><rect x="39" width="24" height="69" fill="white"/><rect x="78" y="12" width="24" height="42" fill="white"/>', 102, 69, "Sound on", "3 bars, 3 heights") +
      btn(246, '<rect width="24" height="24" fill="white"/><rect x="39" width="24" height="24" fill="white"/><rect x="78" width="24" height="24" fill="white"/>', 102, 24, "Sound off", "3 squares");
  },
  pause() {
    const x0 = 30, x1 = 410, mid = 140, hh = 46, at = 0.38, pk = MUSIC_PEAKS, bw = (x1 - x0) / pk.length;
    let s = tx(0, 16, "The 2:04 loop", "t-strong");
    pk.forEach((v, i) => { const h = Math.max(1, v * hh); s += rc(x0 + i * bw, mid - h, Math.max(1, bw - 0.8), 2 * h, i / pk.length < at ? "f-ink" : "f-soft"); });
    const xp = x0 + at * (x1 - x0);
    s += ln(xp, 62, xp, 214, "m-tint");
    s += tx(xp + 8, 72, "sound off: paused here", "t-tint") + tx(xp + 8, 210, "sound on: plays on from here", "t-tint");
    s += tx(x0, 236, "0:00") + tx(x1, 236, "2:04", "", "end");
    return s;
  },
  levels() {
    const rows = [["Card", -10.1], ["Creature", -13.6], ["Music", -13.9], ["Hop", -23.0]];
    const x0 = 110, x1 = 420, X = (d) => x0 + ((d + 40) / 40) * (x1 - x0);
    let s = tx(0, 16, "Peaks as you hear them", "t-strong");
    [-40, -20, 0].forEach((d) => { s += ln(X(d), 34, X(d), 232, "m-grid") + tx(X(d), 252, d === 0 ? "0 dB" : `−${-d}`, "", d === -40 ? "start" : d === 0 ? "end" : "middle"); });
    rows.forEach(([n, d], i) => {
      const y = 46 + i * 48;
      s += tx(0, y + 14, n, n === "Hop" ? "t-tint" : "t-strong") + rc(x0, y, X(d) - x0, 20, n === "Hop" ? "f-tint" : "f-ink") + tx(X(d) + 8, y + 15, `−${(-d).toFixed(1)}`);
    });
    return s;
  },
  onecard() {
    const L = ["Opening a card", "Closing a card", "Enter Park!", "Day or night", "Sound off"], bx = 290, by = 112, bw = 130, bh = 52;
    let s = "";
    L.forEach((n, i) => {
      const y = 46 + i * 46;
      s += tx(0, y + 5, n);
      s += `<path class="m-soft" d="M150,${y} C220,${y} 220,${by + bh / 2} ${bx - 6},${by + bh / 2}"/>`;
    });
    const pk = PEAKS.card, w = bw / pk.length;
    s += rc(bx, by, bw, bh, "f-none m-ink-s");
    pk.forEach((v, i) => { const h = Math.max(1, v * (bh / 2 - 6)); s += rc(bx + i * w + 0.5, by + bh / 2 - h, Math.max(1, w - 1), 2 * h, "f-tint"); });
    s += tx(bx, by + bh + 22, "The card sound", "t-strong") + tx(bx, by + bh + 40, "0.14 s, 2 clicks");
    return s;
  },
  short() {
    const pts = hopFrames(), n = pts.length - 1, T = n / 60, x0 = 30, x1 = 410, X = (s) => x0 + (s / T) * (x1 - x0), base = 130, k = 34;
    let s = tx(0, 16, "One hop and its sound", "t-strong");
    s += `<path class="m-thick" d="${pts.map(([, y], i) => `${i ? "L" : "M"}${X(i / 60).toFixed(1)},${(base - y * k).toFixed(1)}`).join("")}"/>` + ln(x0, base, x1, base, "m-ink");
    const pk = PEAKS.hop, end = X(0.156), w = (end - x0) / pk.length;
    pk.forEach((v, i) => { const h = Math.max(1, v * 22); s += rc(x0 + i * w, 180 - h, Math.max(1, w - 1), 2 * h, "f-tint"); });
    s += ln(end, 150, end, 214, "m-tint") + tx(end + 6, 226, "sound ends, 0.16 s", "t-tint");
    s += ln(x1, base - 6, x1, 214, "m-ink") + tx(x1, 246, `lands, ${T.toFixed(2)} s`, "", "end");
    return s;
  },
  mono() {
    const rows = [["The music: mono, 96 kbps", 1192797, "f-ink", "1.19 MB"], ["The same at 160 kbps", 1192797 * 160 / 96, "f-none m-dash-r", "about 2 MB"], ["The model over the wire", 1198730, "f-soft", "1.20 MB"]];
    const x0 = 0, X = (b) => x0 + (b / 2100000) * 330;
    let s = "";
    rows.forEach(([n, b, cls, lab], i) => {
      const y = 30 + i * 78;
      s += tx(0, y, n, i === 0 ? "t-strong" : "") + rc(x0, y + 12, X(b) - x0, 26, cls) + tx(X(b) + 10, y + 31, lab);
    });
    return s;
  },
};

function mini(el) {
  const fn = MINIS[el.dataset.mini];
  if (!fn) return;
  el.innerHTML = `<svg viewBox="0 0 ${MW} ${MH}" aria-hidden="true" focusable="false">${fn()}</svg>`;
}

/* ---------- wire up ---------- */
const by = (id) => document.getElementById(id);
if (S) {
  if (by("fig-file")) figFile(by("fig-file"));
  if (by("fig-hop")) figHop(by("fig-hop"));
  if (by("fig-floor")) figFloor(by("fig-floor"));
  if (by("fig-sound")) figSound(by("fig-sound"));
  if (by("fig-night")) figNight(by("fig-night"));
  if (by("fig-bytes")) figBytes(by("fig-bytes"));
  if (by("fig-light")) figLight(by("fig-light"));
  if (by("fig-ui")) figUI(by("fig-ui"));
  if (by("fig-creature")) figCreature(by("fig-creature"));
  if (by("fig-mix")) figMix(by("fig-mix"));
}
document.querySelectorAll(".cmp").forEach(cmp);
document.querySelectorAll("[data-mini]").forEach(mini);
