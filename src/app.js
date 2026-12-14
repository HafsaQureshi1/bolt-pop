import * as THREE from 'three';
import { OrbitControls } from '../vendor/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from '../vendor/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from '../vendor/jsm/environments/RoomEnvironment.js';
import { LEVELS, SCREW_COLORS as COLORS, partsFor } from './models.js';
import { solidGeometry } from './solid.js';
import { Game, BOX, STANDS, TRAY, signature } from './rules.js';

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const R = 0.2;
let levels = [];

// ---------- Saved progress ----------
const KEY = 'bolt-pop-3d';
const save = { unlocked: 1, stars: {}, best: {}, run: null, sound: true };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };
const goodRun = () => {
  const r = save.run;
  if (!r || !levels[r.l - 1] || r.s !== signature(levels[r.l - 1])) return null;
  return Game.replay(levels[r.l - 1], r.o, TRAY + (r.x ? 1 : 0)) ? r : null;
};

// ---------- Sound ----------
// Short clips through one Web Audio context (it may only start after the first touch).
let audio = null;
const clips = {};
async function wakeAudio() {
  if (audio) { if (audio.state === 'suspended') audio.resume().catch(() => {}); return; }
  try {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    await Promise.all(['tap', 'unscrew', 'drop', 'tray', 'close', 'fall', 'invalid', 'win', 'lose', 'slot'].map(async (n) => {
      clips[n] = await audio.decodeAudioData(await (await fetch(`sounds/${n}.wav`)).arrayBuffer());
    }));
  } catch {} // a missing sound never breaks the game
}
addEventListener('pointerdown', wakeAudio);
const play = (n, v = 0.8) => {
  if (!save.sound || !clips[n] || audio.state !== 'running') return;
  const src = audio.createBufferSource(), gain = audio.createGain();
  src.buffer = clips[n];
  gain.gain.value = v;
  src.connect(gain).connect(audio.destination);
  src.start();
};
document.addEventListener('visibilitychange', () => { if (audio) document.hidden ? audio.suspend() : audio.resume(); });
const buzz = (ms) => { if (save.sound && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms); };
const showSound = () => document.body.classList.toggle('quiet', !save.sound);
document.querySelectorAll('.snd').forEach((b) => (b.onclick = () => { save.sound = !save.sound; store(); showSound(); play('tap'); }));
showSound();

// ---------- Scene ----------
/* Phones whose Android System WebView is very old cannot create WebGL2, which the 3D game needs.
   Instead of a blank screen, say so and link to the update. (?nogl2 shows this screen for testing.) */
const HAS_GL2 = !new URLSearchParams(location.search).has('nogl2') && (() => {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
})();
if (!HAS_GL2) {
  const box = document.createElement('div');
  box.setAttribute('role', 'alert');
  box.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:32px;text-align:center;background:#fff;color:#172033;font-family:Plus Jakarta Sans,system-ui,sans-serif';
  box.innerHTML = '<div style="font-size:26px;font-weight:800">Update needed</div>'
    + '<p style="max-width:300px;margin:0;font-size:14px;line-height:1.55;color:#56627a">This game needs a newer <b>Android System WebView</b>. Update it from the Play Store, then open the game again.</p>'
    + '<a href="https://play.google.com/store/apps/details?id=com.google.android.webview" style="margin-top:8px;padding:15px 28px;border-radius:18px;background:#ffd400;color:#172033;font-weight:700;font-size:16px;text-decoration:none;box-shadow:0 4px 0 #e39a00">Open Play Store</a>';
  document.body.appendChild(box);
  throw new Error('WebGL2 not available');
}
const canvas = $('view');
/* Device tiers: the same look everywhere; weaker phones start at a lower resolution (which adapts while
   playing) and a smaller shadow map. ?tier=low|mid|high forces one for testing. */
const TIER = (() => {
  const forced = new URLSearchParams(location.search).get('tier');
  if (['low', 'mid', 'high'].includes(forced)) return forced;
  const mobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent);
  if (!mobile) return 'high';
  let gpu = '';
  try { const gl = document.createElement('canvas').getContext('webgl'), x = gl.getExtension('WEBGL_debug_renderer_info'); gpu = ((x && gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) || '').toLowerCase(); } catch { /* unknown */ }
  const adreno = gpu.match(/adreno[^0-9]*(\d{3})/), mali = gpu.match(/mali-([gt])(\d+)/);
  const weakDevice = (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
  const weakGpu = (adreno && +adreno[1] < 640) || (mali && (mali[1] === 't' || +mali[2] < 77)) || /powervr|sgx|ge8320/.test(gpu);
  const strongGpu = (adreno && +adreno[1] >= 730) || (mali && mali[1] === 'g' && +mali[2] >= 710) || /immortalis|apple/.test(gpu);
  return strongGpu && !weakDevice ? 'high' : weakGpu || weakDevice ? 'low' : 'mid';
})();
const Q = { tier: TIER, ...{ high: { dprMax: 2, shadow: 2048 }, mid: { dprMax: 1.75, shadow: 1536 }, low: { dprMax: 1.5, dprStart: 1.3, shadow: 1024 } }[TIER], dprMin: 1, fps: 0 };
Q.dpr = Math.min(devicePixelRatio || 1, Q.dprStart || Q.dprMax);
let awakeUntil = 0; // see wake() below
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Q.dpr);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NoToneMapping; // tone mapping greys out pure colours
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.32;
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
const controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enablePan: false, enableDamping: true, dampingFactor: 0.09, rotateSpeed: 1.3, minPolarAngle: 0.3, maxPolarAngle: 1.6, autoRotateSpeed: 1.6 });

// The sun turns with the camera, so every side is lit when you look at it.
const sun = new THREE.DirectionalLight('#ffffff', 2.15);
sun.castShadow = true;
sun.shadow.mapSize.set(Q.shadow, Q.shadow);
Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 8, bottom: -6, near: 1, far: 40 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
sun.shadow.radius = 5;
scene.add(sun, sun.target, new THREE.HemisphereLight('#ffffff', '#f3f3f3', 0.75));
const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 48).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.14, color: '#3a4450' }));
floor.receiveShadow = true;
scene.add(floor);

// A little of its own colour as light keeps the shaded sides vivid instead of grey.
const GLOW = 0.16;
/* Glossy toy plastic. On flagship GPUs it is a clearcoat material; on other phones the same colours with
   a plain glossy finish, which looks nearly the same at this size but shades ~30% faster (the parts
   cover most of the screen, so their shading is the biggest cost while turning the model). */
const glossy = (color) => TIER === 'high'
  ? new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, specularIntensity: 0.5, clearcoat: 1, clearcoatRoughness: 0.1, emissive: color, emissiveIntensity: GLOW })
  : new THREE.MeshStandardMaterial({ color, roughness: 0.32, emissive: color, emissiveIntensity: GLOW });

function visibleGeometry(p) {
  const s = p.size;
  if (p.kind === 'box') return new RoundedBoxGeometry(...s, 4, Math.min(0.12, Math.min(...s) * 0.4));
  if (p.kind === 'cyl') {
    const [r, h, t] = s, b = Math.min(0.1, h * 0.35, Math.min(r, t) * 0.4), pts = [new THREE.Vector2(0, -h / 2)];
    const arc = (x, y, from) => { for (let i = 0; i <= 6; i++) { const a = from + (i / 6) * (Math.PI / 2); pts.push(new THREE.Vector2(x + Math.cos(a) * b, y + Math.sin(a) * b)); } };
    arc(r - b, -h / 2 + b, -Math.PI / 2);
    arc(t - b, h / 2 - b, 0);
    pts.push(new THREE.Vector2(0, h / 2));
    return new THREE.LatheGeometry(pts, 48);
  }
  if (p.kind === 'ball') return new THREE.SphereGeometry(1, 48, 32).scale(...s);
  const [w, h, d] = s, b = Math.min(0.06, d * 0.2), shape = new THREE.Shape();
  shape.moveTo(-w / 2 + b * 2, b);
  shape.lineTo(w / 2 - b * 2, b);
  shape.lineTo(0, h - b * 1.6);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, { depth: d - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 3 }).translate(0, 0, -d / 2 + b);
}

// Small painted details that move with their part.
function decorate(p, mesh) {
  const add = (g, color, x, y, z) => { const m = new THREE.Mesh(g, glossy(color)); m.position.set(x, y, z); m.castShadow = true; m.userData = mesh.userData; mesh.add(m); };
  const [w, h, d] = p.size;
  if (p.look === 'window') for (const [bw, bh, x, y] of [[w, 0.1, 0, h / 2], [w, 0.1, 0, -h / 2], [0.1, h, w / 2, 0], [0.1, h, -w / 2, 0]]) add(new RoundedBoxGeometry(bw + 0.08, bh + 0.04, d + 0.06, 2, 0.04), '#ffffff', x, y, 0);
  if (p.look === 'door') add(new THREE.SphereGeometry(0.08, 20, 16), '#ffe000', -0.38, -0.1, d / 2 + 0.03);
}

// ---------- Screws ----------
const capGeo = new THREE.LatheGeometry([[0, 0], [R, 0], [R, 0.1], [R * 0.96, 0.135], [R * 0.86, 0.158], [R * 0.6, 0.172], [0, 0.178]].map(([x, y]) => new THREE.Vector2(x, y)), 28);
const crossGeo = (() => {
  const a = R * 0.6, b = R * 0.135, s = new THREE.Shape();
  [[-a, -b], [-b, -b], [-b, -a], [b, -a], [b, -b], [a, -b], [a, b], [b, b], [b, a], [-b, a], [-b, b], [-a, b]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, 0.157, 0);
})();
const shankGeo = new THREE.CylinderGeometry(R * 0.38, R * 0.3, 0.5, 16).translate(0, -0.24, 0);
const steel = new THREE.MeshStandardMaterial({ color: '#d4dbe5', metalness: 0.9, roughness: 0.3 });
const capMats = COLORS.map(([col]) => glossy(col));
const slotMats = COLORS.map(([, e]) => new THREE.MeshStandardMaterial({ color: e, roughness: 0.6 }));
const holeGeo = new THREE.CircleGeometry(0.13, 20).rotateX(-Math.PI / 2);
// one material per part colour, reused (a new one per removed screw used to pile up level after level)
const holeMats = new Map();
const holeMat = (c) => { if (!holeMats.has(c)) holeMats.set(c, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(0.28) })); return holeMats.get(c); };

function makeScrew(id, color) {
  const g = new THREE.Group(), cap = new THREE.Mesh(capGeo, capMats[color]), cross = new THREE.Mesh(crossGeo, slotMats[color]);
  cap.castShadow = true;
  cross.rotation.y = id;
  g.add(cap, cross);
  g.traverse((o) => (o.userData.screw = id));
  return g;
}

/* Level screws are drawn as instances: one draw for every cap of a colour and one for every cross,
   instead of two draws per screw (and one more per screw in the shadow pass). A level with 80 screws
   went from ~240 draws per frame to ~30, which is what made big levels stutter on mid-range phones.
   Each screw keeps its own invisible meshes, so moving, picking and animations work as before. */
const SCREW_CAP = 160;
const screwInst = COLORS.map((_, c) => {
  const cap = new THREE.InstancedMesh(capGeo, capMats[c], SCREW_CAP), cross = new THREE.InstancedMesh(crossGeo, slotMats[c], SCREW_CAP);
  cap.castShadow = true;
  for (const m of [cap, cross]) { m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
  return { cap, cross };
});
const onStage = (o) => { for (; o; o = o.parent) { if (o === scene) return true; if (!o.visible) return false; } return false; };
function syncScrews() {
  for (const s of screwInst) s.cap.count = s.cross.count = 0;
  scene.updateMatrixWorld();
  for (const g of screwMesh) {
    if (!onStage(g)) continue;
    const s = screwInst[g.userData.color];
    if (s.cap.count >= SCREW_CAP) continue;
    s.cap.setMatrixAt(s.cap.count++, g.children[0].matrixWorld);
    s.cross.setMatrixAt(s.cross.count++, g.children[1].matrixWorld);
  }
  for (const s of screwInst) s.cap.instanceMatrix.needsUpdate = s.cross.instanceMatrix.needsUpdate = true;
}

// ---------- Boxes, lids and caps: small pictures rendered once from real 3D ----------
const sprites = { body: [], lid: [], cap: [], locked: '' };
function makeSprites() {
  const sc = new THREE.Scene();
  const key = new THREE.DirectionalLight('#ffffff', 1.9);
  key.position.set(-40, 90, 120);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -70, right: 70, top: 50, bottom: -50, near: 10, far: 320 });
  key.shadow.normalBias = 0.4;
  sc.add(key, new THREE.HemisphereLight('#ffffff', '#ffffff', 1.1));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400);
  cam.position.z = 200;
  const holder = new THREE.Group();
  holder.rotation.x = -0.3; // leans back, so the front wall shows
  sc.add(holder);
  const shoot = (w, h) => {
    Object.assign(cam, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 });
    cam.updateProjectionMatrix();
    renderer.setSize(w * 3, h * 3, false);
    renderer.render(sc, cam);
    return canvas.toDataURL('image/png');
  };
  const mesh = (geo, color) => { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.12 })); m.castShadow = m.receiveShadow = true; return m; };
  const pill = (w, h, r) => {
    const p = new THREE.Shape();
    p.absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0);
    p.absarc(w / 2 - r, h / 2 - r, r, 0.001, Math.PI / 2);
    p.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2 + 0.001, Math.PI);
    p.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI + 0.001, Math.PI * 1.5);
    return p;
  };
  const round = (shape, depth, b) => new THREE.ExtrudeGeometry(shape, { depth, bevelThickness: b, bevelSize: b, bevelSegments: 6, curveSegments: 28 });
  // A coloured block with a white face; three wells in a triangle.
  const wells = [[0, 9.2], [-11, -8.4], [11, -8.4]];
  const face = pill(46.5, 45.5, 12);
  for (const [x, y] of wells) { const hole = new THREE.Path(); hole.absarc(x, y, 7.6, 0, Math.PI * 2, true); face.holes.push(hole); }
  const blockGeo = round(pill(55, 54, 15), 14, 3), faceGeo = round(face, 2, 0.9), lidGeo = round(pill(55, 54, 15), 17, 3);
  // Our own touch: a carrying handle on top and two little feet.
  const handleGeo = new THREE.TorusGeometry(10.5, 2.7, 16, 40, Math.PI), footGeo = new RoundedBoxGeometry(12, 8, 13, 4, 3);
  const extras = (color) => {
    const handle = mesh(handleGeo, color);
    handle.position.set(0, 28.5, 8);
    const feet = [-15, 15].map((x) => { const f = mesh(footGeo, color); f.position.set(x, -29.5, 8); return f; });
    holder.add(handle, ...feet);
  };
  const floorGeo = new THREE.ExtrudeGeometry(pill(45, 44, 11), { depth: 0.6, bevelEnabled: false });
  const st = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 4.6 : 9.6; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  st.closePath();
  const starGeo = round(st, 1.5, 1.2);
  holder.position.y = -6;
  const shutFace = mesh(round(pill(46.5, 45.5, 12), 2, 0.9), '#c9d1da');
  shutFace.position.z = 17.5;
  holder.add(mesh(blockGeo, '#97a3b1'), shutFace);
  extras('#97a3b1');
  sprites.locked = shoot(70, 86);
  COLORS.forEach(([col], i) => {
    holder.clear();
    holder.position.y = -6;
    const front = mesh(faceGeo, '#f8f4ea'), floor = mesh(floorGeo, '#7d8590');
    front.position.z = 17.5;
    floor.position.z = 16.8;
    holder.add(mesh(blockGeo, col), front, floor);
    extras(col);
    sprites.body[i] = shoot(70, 86);
    holder.clear();
    const top = mesh(starGeo, '#ffffff');
    top.position.z = 21;
    holder.add(mesh(lidGeo, col), top);
    extras(col);
    sprites.lid[i] = shoot(70, 86);
    holder.clear();
    holder.position.y = 0;
    const g = makeScrew(0, i);
    g.scale.setScalar(52);
    g.rotation.x = Math.PI / 2;
    g.rotateY(0.75);
    g.children[0].material = new THREE.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: 0.12 });
    g.children[1].material = new THREE.MeshBasicMaterial({ color: COLORS[i][1] });
    holder.add(g);
    g.position.set(0, 0, -5);
    sprites.cap[i] = shoot(26, 26);
  });
}

// ---------- Stage: floating screws, a stand for the menu, and the splash piece ----------
scene.add(camera);
const decor = new THREE.Group();
camera.add(decor);
// Across and up the screen (-1..1), size in pixels, colour, and how it leans.
const floaters = [[-0.84, 0.5, 46, 0, 0.5], [0.86, 0.36, 38, 3, -0.6], [-0.92, 0.02, 34, 2, 0.9], [0.9, -0.12, 50, 4, -0.4], [-0.66, 0.24, 24, 5, -0.8], [0.7, 0.14, 22, 1, 0.7]].map(([x, y, px, col, lean], i) => {
  const g = makeScrew(i, col), holder = new THREE.Group();
  g.add(new THREE.Mesh(shankGeo, steel));
  g.traverse((o) => { o.castShadow = false; o.userData = {}; });
  holder.add(g);
  g.rotation.set(0.95, 0, lean);
  decor.add(holder);
  return { holder, g, x, y, px, i };
});
const stand = new THREE.Group();
const standTop = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.02, 0.3, 64), glossy('#ffffff')), standRim = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.14, 0.22, 64), glossy('#ffd400'));
standTop.position.y = -0.15;
standRim.position.y = -0.4;
stand.add(standTop, standRim);
stand.traverse((o) => { o.castShadow = o.receiveShadow = true; });
scene.add(stand);

// Splash: a toy block; four screws spin in, one after another.
const hero = new THREE.Group();
{
  const block = new THREE.Mesh(new RoundedBoxGeometry(3, 3, 0.95, 6, 0.36), glossy('#ff0a8c')), plate = new THREE.Mesh(new RoundedBoxGeometry(1.5, 1.5, 0.5, 6, 0.24), glossy('#ffd400'));
  plate.position.z = 0.55;
  hero.add(block, plate);
  [[-0.98, 0.98, 1], [0.98, 0.98, 2], [0.98, -0.98, 6], [-0.98, -0.98, 5], [0, 0, 0]].forEach(([x, y, col], i) => {
    const g = makeScrew(i, col);
    g.add(new THREE.Mesh(shankGeo, steel));
    g.scale.setScalar(i === 4 ? 2 : 1.7);
    g.rotation.x = Math.PI / 2;
    g.position.set(x, y, 0);
    g.userData = { rest: i === 4 ? 0.8 : 0.475, i };
    hero.add(g);
  });
  hero.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  scene.add(hero);
}
const heroStart = performance.now();

function dress() {
  const big = screen === 'splash' || screen === 'menu';
  decor.visible = big;
  stand.visible = screen === 'menu';
  hero.visible = screen === 'splash';
  floor.visible = screen !== 'splash';
}

function splashView() {
  camera.clearViewOffset();
  const d = Math.max(11, 5.2 / camera.aspect / (2 * Math.tan((camera.fov * Math.PI) / 360)));
  controls.target.set(0, 0, 0);
  camera.position.set(0, 0.4, d);
  camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.13, innerWidth, innerHeight);
  camera.lookAt(0, 0, 0);
}

function driftDecor(t) {
  const z = camera.position.distanceTo(controls.target) * 1.25 + 2, hh = z * Math.tan((camera.fov * Math.PI) / 360), hw = hh * Math.min(camera.aspect, 0.72);
  floaters.forEach((f) => {
    f.holder.position.set(f.x * hw, f.y * hh + Math.sin(t * 0.9 + f.i * 1.7) * hh * 0.018 - hh * 0.06, -z);
    f.holder.scale.setScalar(((f.px / innerHeight) * 2 * hh) / (2 * R));
    f.g.rotation.y = t * 0.5 + f.i;
  });
}

// ---------- The model on show ----------
const up = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3();
let level = null, number = 0, parts = [], game = null, model = null, partMesh = [], screwMesh = [];
let falling = [], leaving = [], shaking = [], swinging = new Map(), run = 0;
let extra = false, ended = false, caps = {}, boxReady = {}, boxEls = {}, landed = {}, swapped = {};
const box3 = new THREE.Box3(), span = { h: 5, r: 3, mid: 2.5 };

function clearModel() {
  run++;
  document.querySelectorAll('body > .cap, .spark').forEach((e) => e.remove());
  leaving.forEach((l) => scene.remove(l.g));
  falling = []; leaving = []; shaking = []; swinging = new Map();
  if (!model) return;
  scene.remove(model);
  model.traverse((o) => { if (o.isMesh && o.userData.own) { o.geometry.dispose(); o.material.dispose(); } });
  model = null;
}

function showModel(n, g) {
  wake();
  clearModel();
  number = n;
  level = levels[n - 1];
  game = g;
  parts = partsFor(n);
  model = new THREE.Group();
  scene.add(model);
  box3.makeEmpty();
  span.r = 0;
  partMesh = parts.map((p, i) => {
    const m = new THREE.Mesh(visibleGeometry(p), glossy(p.color));
    m.position.set(...p.pos);
    m.rotation.set(...p.rot);
    m.castShadow = m.receiveShadow = true;
    m.userData = { part: i, own: true };
    m.updateMatrixWorld(true);
    m.geometry.computeBoundingBox();
    const bb = m.geometry.boundingBox;
    for (let k = 0; k < 8; k++) {
      tmp.set(k & 1 ? bb.max.x : bb.min.x, k & 2 ? bb.max.y : bb.min.y, k & 4 ? bb.max.z : bb.min.z);
      if (p.kind !== 'box') tmp.multiplyScalar(0.8);
      tmp.applyMatrix4(m.matrixWorld);
      span.r = Math.max(span.r, Math.hypot(tmp.x, tmp.z));
    }
    box3.expandByObject(m);
    decorate(p, m);
    model.add(m);
    return m;
  });
  screwMesh = level.screws.map((s, id) => {
    const q = makeScrew(id, level.colors[id]);
    // drawn through the per-colour instanced meshes (syncScrews); these stay for position and tap tests
    q.children.forEach((c) => (c.visible = false));
    q.userData.color = level.colors[id];
    q.position.set(s[0], s[1], s[2]);
    q.quaternion.setFromUnitVectors(up, tmp.set(s[3], s[4], s[5]));
    partMesh[level.part[id]].add(q);
    if (game.out[id]) { hole(id); q.removeFromParent(); }
    return q;
  });
  partMesh.forEach((m, i) => { if (!game.isAlive(i)) model.remove(m); });
  span.h = box3.max.y - box3.min.y;
  span.mid = (box3.max.y + box3.min.y) / 2;
  floor.position.y = box3.min.y - 0.02;
  sun.target.position.set(0, span.mid, 0);
  // The stand is only as wide as what touches it.
  let foot = 0.9;
  parts.forEach((p, i) => {
    const bb = new THREE.Box3().setFromObject(partMesh[i]);
    if (bb.min.y < box3.min.y + 0.12) for (const x of [bb.min.x, bb.max.x]) for (const z of [bb.min.z, bb.max.z]) foot = Math.max(foot, Math.hypot(x, z) * (p.kind === 'box' ? 1 : 0.76));
  });
  stand.scale.set(foot * 1.06, 1, foot * 1.06);
  stand.position.y = box3.min.y;
}

function hole(id) {
  const s = level.screws[id], m = partMesh[level.part[id]];
  const h = new THREE.Mesh(holeGeo, holeMat(parts[level.part[id]].color));
  h.userData = { own: false, part: level.part[id] };
  h.position.set(s[0] + s[3] * 0.022, s[1] + s[4] * 0.022, s[2] + s[5] * 0.022);
  h.quaternion.setFromUnitVectors(up, tmp.set(s[3], s[4], s[5]));
  m.add(h);
}

/** Fits the shape into the free part of the screen. */
function frame(top, bottom, az = 0.6) {
  const freeH = Math.max(140, bottom - top);
  const tall = (span.h * 0.95 + span.r * 0.95) / (freeH / innerHeight), wide = (span.r * 2.06) / Math.min(camera.aspect, (520 / innerHeight) * 1.4);
  const dist = (1.1 * Math.max(tall, wide)) / (2 * Math.tan((camera.fov * Math.PI) / 360));
  controls.target.set(0, span.mid, 0);
  camera.position.copy(controls.target).add(tmp.setFromSphericalCoords(dist, 1.16, az));
  controls.minDistance = dist * 0.4;
  controls.maxDistance = dist * 1.2;
  camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight / 2 - (top + bottom) / 2, innerWidth, innerHeight);
  controls.update();
}

function reframe() {
  dress();
  if (screen === 'splash') return splashView();
  if (!model) return;
  floor.position.y = box3.min.y - (screen === 'menu' ? 0.53 : 0.02);
  if (screen === 'game') frame($('slots').getBoundingClientRect().bottom + 8, $('foot').getBoundingClientRect().top - 12);
  else if (screen === 'menu') frame($('brand').getBoundingClientRect().bottom + 8, $('dock').getBoundingClientRect().top - 24);
}

// ---------- Screens ----------
let screen = 'splash';
function go(name) {
  if (name === 'game' && screen !== 'game') history.pushState({ s: 1 }, '');
  else if (name === 'levels' && screen === 'menu') history.pushState({ s: 1 }, '');
  screen = name;
  document.body.dataset.screen = name;
  dress();
  controls.autoRotate = name === 'menu';
  controls.enabled = name === 'game' || name === 'menu';
  $('over').classList.remove('on');
  if (name === 'menu') {
    const r = goodRun();
    const n = r ? r.l : save.unlocked;
    showModel(n, new Game(levels[n - 1]));
    $('lv').textContent = n;
    $('done').textContent = `${Object.keys(save.stars).length} / ${LEVELS} levels`;
    $('track').style.width = `${(Object.keys(save.stars).length / LEVELS) * 100}%`;
    $('st').textContent = Object.values(save.stars).reduce((a, b) => a + b, 0);
    $('play').lastElementChild.textContent = r && r.o.length ? 'Continue' : 'Play';
  }
  if (name === 'levels') drawMap();
  reframe();
}
addEventListener('popstate', () => { if ($('help').classList.contains('on')) $('help').classList.remove('on'); else if (screen !== 'splash') go('menu'); });
const click = (id, f) => ($(id).onclick = () => { play('tap', 0.6); f(); });
click('play', () => { const r = goodRun(); start(r ? r.l : save.unlocked); });
click('pill', () => go('levels'));
click('back', () => history.back());
click('mapBack', () => history.back());
click('helpBtn', () => $('help').classList.add('on'));
click('helpOk', () => $('help').classList.remove('on'));

const star = (on) => `<svg class="${on ? 'on' : ''}" viewBox="0 0 24 24"><path d="M12 2.6l2.8 6 6.5.8-4.8 4.5 1.3 6.5L12 17.2l-5.8 3.2 1.3-6.5L2.7 9.4l6.5-.8z"/></svg>`;
function drawMap() {
  $('grid').innerHTML = '';
  for (let n = 1; n <= LEVELS; n++) {
    const b = document.createElement('button'), open = n <= save.unlocked, got = save.stars[n] || 0;
    b.className = `tile${open ? '' : ' shut'}${n === save.unlocked ? ' now' : ''}`;
    b.disabled = !open;
    b.setAttribute('aria-label', open ? `Level ${n}, ${got} stars` : `Level ${n}, locked`);
    b.innerHTML = open ? `<b>${n}</b><span>${star(got > 0)}${star(got > 1)}${star(got > 2)}</span>` : '<svg class="lock" viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>';
    b.onclick = () => { play('tap', 0.6); start(n); };
    $('grid').append(b);
  }
  $('grid').querySelector('.now')?.scrollIntoView({ block: 'center' });
}

// ---------- A level ----------
function start(n, fresh = false) {
  const r = fresh ? null : goodRun();
  extra = false;
  let g = null;
  if (r && r.l === n) { extra = r.x; g = Game.replay(levels[n - 1], r.o, TRAY + (extra ? 1 : 0)); }
  ended = false;
  showModel(n, g || new Game(levels[n - 1]));
  caps = {}; boxReady = {}; boxEls = {}; landed = {}; swapped = {};
  $('title').textContent = `Level ${n}`;
  $('stands').innerHTML = '<div class="stand"></div>'.repeat(STANDS) + LOCKED.repeat(2);
  $('stands').querySelectorAll('.locked').forEach((b) => {
    b.style.backgroundImage = `url(${sprites.locked})`;
    b.onclick = () => {
      play('invalid', 0.6);
      b.animate([{ transform: 'rotate(-5deg)' }, { transform: 'rotate(5deg)' }, { transform: 'none' }], { duration: 110, iterations: 2 });
    };
  });
  for (let b = 0; b < level.boxes.length; b++) {
    let open;
    boxReady[b] = new Promise((res) => (open = res));
    boxReady[b].open = open;
    landed[b] = 0;
  }
  go('game');
  drawSlots();
  game.stands.forEach((st, k) => {
    showBox(k, st.box);
    st.s.forEach((id, slot) => { const el = capEl(id); sit(el, st.box, slot); landed[st.box]++; caps[id] = { el, slot: -1, chain: Promise.resolve() }; });
  });
  game.tray.forEach((id, slot) => {
    if (id < 0) return;
    const el = capEl(id);
    document.body.append(el);
    place(el, centre(slotEls()[slot]));
    caps[id] = { el, slot, chain: Promise.resolve() };
  });
  $('hint').style.opacity = n === 1 && !game.moves.length ? 1 : 0;
  hud();
  reframe();
  if (game.lost) end(false);
}

// Two more places for boxes, locked for now.
const LOCKED = '<button class="stand locked" aria-label="Locked box"><i><svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg></i></button>';
const slotEls = () => $('slots').querySelectorAll('.slot');
function drawSlots() {
  $('slots').innerHTML = `<span class="more" id="more"></span>${'<div class="slot"></div>'.repeat(game.traySize)}`;
  for (const id in caps) if (caps[id].slot >= 0 && caps[id].el) place(caps[id].el, centre(slotEls()[caps[id].slot]));
}

function hud() {
  $('prog').style.width = `${(game.moves.length / game.out.length) * 100}%`;
  const more = level.boxes.length - game.next;
  $('more').innerHTML = more ? `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 4h16a1 1 0 0 1 1 1v4H3V5a1 1 0 0 1 1-1zm0 7h16v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8zm5 2v2h6v-2H9z"/></svg>${more}` : '';
  $('slots').classList.toggle('warn', game.trayCount >= game.traySize - 1);
  $('slot').disabled = extra;
}

const keep = () => { save.run = game.won ? null : { l: number, s: signature(level), o: [...game.moves], x: extra }; store(); };

const sockets = [[50, 41.6], [34.3, 61], [65.7, 61]]; // per cent of the box
function showBox(k, b) {
  if (b < 0) return;
  const el = document.createElement('div');
  el.className = 'box off';
  el.style.cssText = `--body:url(${sprites.body[level.boxes[b]]});--cover:url(${sprites.lid[level.boxes[b]]})`;
  el.innerHTML = '<div class="lid"></div>' + sockets.map(([x, y]) => `<div class="sock" style="left:${x}%;top:${y}%"></div>`).join('');
  $('stands').children[k].append(el);
  boxEls[b] = el;
  el.offsetWidth;
  el.classList.remove('off');
  setTimeout(() => boxReady[b].open(), 380);
}

/** A small burst when a box is complete. */
function sparkle([x, y], color) {
  for (let i = 0; i < 14; i++) {
    const el = document.createElement('div'), a = (i / 14) * Math.PI * 2 + Math.random() * 0.3, d = 44 + Math.random() * 36;
    el.className = 'spark';
    el.style.background = i % 3 ? color : '#ffc400';
    document.body.append(el);
    const dx = Math.cos(a) * d * 1.25, dy = Math.sin(a) * d * 0.75;
    el.animate([
      { transform: `translate(${x}px,${y}px) scale(.4)`, opacity: 1 },
      { transform: `translate(${x + dx}px,${y + dy}px) scale(1) rotate(160deg)`, opacity: 1, offset: 0.6 },
      { transform: `translate(${x + dx * 1.1}px,${y + dy + 26}px) scale(0) rotate(260deg)`, opacity: 0 },
    ], { duration: 700, easing: 'cubic-bezier(.15,.7,.4,1)' }).onfinish = () => el.remove();
  }
}

async function closeBox(b) {
  const mine = run, el = boxEls[b], still = () => mine === run;
  await sleep(120);
  if (!still()) return;
  el.classList.add('shut');
  await sleep(230);
  if (!still()) return;
  play('close');
  buzz(22);
  sparkle(centre(el), COLORS[level.boxes[b]][0]);
  await sleep(380);
  if (!still()) return;
  el.classList.add('gone');
  await sleep(380);
  if (!still()) return;
  const k = [...$('stands').children].indexOf(el.parentNode);
  el.remove();
  if (swapped[b] >= 0) showBox(k, swapped[b]);
}

// ---------- Caps flying over the scene (2D) ----------
const centre = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
const place = (el, [x, y]) => (el.style.transform = `translate(${x}px,${y}px)`);
function capEl(id) {
  const el = document.createElement('div');
  el.className = 'cap';
  el.style.cssText = `--cap:url(${sprites.cap[level.colors[id]]})`;
  return el;
}
function sit(el, b, slot) {
  el.style.transform = '';
  el.style.left = `${sockets[slot][0]}%`;
  el.style.top = `${sockets[slot][1]}%`;
  boxEls[b].append(el);
}

function fly(el, from, target) {
  return new Promise((done) => {
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / 460)), e = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
      const to = target(), cx = (from[0] + to[0]) / 2, cy = Math.min(from[1], to[1]) - 24;
      const q = (a, b, c) => (1 - e) * (1 - e) * a + 2 * (1 - e) * e * b + e * e * c;
      el.style.transform = `translate(${q(from[0], cx, to[0])}px,${q(from[1], cy, to[1])}px) rotate(${e * 360}deg)`;
      if (k < 1 && el.isConnected) requestAnimationFrame(step);
      else done();
    };
    requestAnimationFrame(step);
  });
}

async function intoBox(cap, b, slot, mine) {
  await boxReady[b];
  if (mine !== run) return;
  cap.slot = -1;
  const sock = boxEls[b].querySelectorAll('.sock')[slot];
  await fly(cap.el, centre(cap.el), () => centre(sock));
  if (mine !== run) return;
  sit(cap.el, b, slot);
  const el = boxEls[b];
  el.classList.remove('bump');
  el.offsetWidth;
  el.classList.add('bump');
  play('drop');
  if (++landed[b] === BOX) closeBox(b);
}

function screenOf(v) {
  const p = v.clone().project(camera);
  return [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight];
}

// ---------- Playing ----------
function takeOut(id, ev) {
  const mine = run, g = screwMesh[id], cap = (caps[id] = { el: null, slot: -1 });
  hole(id);
  scene.attach(g);
  g.add(new THREE.Mesh(shankGeo, steel));
  const n = up.clone().applyQuaternion(g.quaternion);
  cap.chain = new Promise((done) => leaving.push({ g, n, p0: g.position.clone(), q0: g.quaternion.clone(), t: 0, done })).then(async () => {
    if (mine !== run) return;
    const at = screenOf(g.position);
    scene.remove(g);
    const el = (cap.el = capEl(id));
    document.body.append(el);
    place(el, at);
    if (ev.box >= 0) return intoBox(cap, ev.box, ev.slot, mine);
    await fly(el, at, () => centre(slotEls()[ev.tray]));
    if (mine !== run) return;
    cap.slot = ev.tray;
    place(el, centre(slotEls()[ev.tray]));
    play('tray', 0.7);
  });
}

function tap(id) {
  wake();
  if (ended || screen !== 'game') return;
  const ev = game.tap(id);
  if (!ev) {
    play('invalid');
    buzz(30);
    if (game.covered(id)) partMesh.forEach((m, i) => { if (level.cover[id] & game.alive & (1 << i)) flash(m); });
    else $('slots').animate([{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 90, iterations: 3 });
    if (!shaking.some((s) => s.g === screwMesh[id])) shaking.push({ g: screwMesh[id], q: screwMesh[id].quaternion.clone(), t: 0 });
    return;
  }
  $('hint').style.opacity = 0;
  play('unscrew');
  buzz(12);
  const mine = run;
  takeOut(id, ev);
  for (const s of ev.swaps) swapped[s.old] = s.box;
  for (const m of ev.fromTray) { const cap = caps[m.screw]; cap.chain = cap.chain.then(() => (mine === run ? intoBox(cap, m.box, m.slot, mine) : null)); }
  if (ev.loose >= 0) loosen(ev.loose);
  ev.fell.forEach((p, i) => setTimeout(() => mine === run && drop(p), 320 + i * 130));
  hud();
  keep();
  if (game.won) end(true);
  else if (game.lost) end(false);
}

function flash(m) {
  wake();
  const mine = run, t0 = performance.now();
  m.material.emissive.set('#ffffff');
  const fade = (t) => {
    if (mine !== run) return;
    const k = Math.min(1, Math.max(0, (t - t0) / 420));
    if (k < 1) { m.material.emissiveIntensity = 0.5 * (1 - k); requestAnimationFrame(fade); return; }
    m.material.emissive.copy(m.material.color);
    m.material.emissiveIntensity = GLOW;
  };
  requestAnimationFrame(fade);
}

/** One screw left: the part swings on it and sags a little. */
function loosen(p) {
  wake();
  if (level.held[p] & game.alive) return;
  const id = level.part.findIndex((q, s) => q === p && !game.out[s]), m = partMesh[p], s = level.screws[id];
  m.updateMatrixWorld(true);
  const pivot = new THREE.Vector3(s[0], s[1], s[2]).applyMatrix4(m.matrixWorld), n = new THREE.Vector3(s[3], s[4], s[5]).transformDirection(m.matrixWorld);
  if (Math.abs(n.y) > 0.75) return;
  const arm = m.position.clone().sub(pivot);
  if (arm.length() < 0.12) return;
  // Turn the way that lets its middle drop.
  const side = tmp.crossVectors(n, arm).y > 0 ? -1 : 1;
  swinging.set(p, { m, pivot, n, arm, q0: m.quaternion.clone(), side, t: 0 });
}

function drop(p) {
  wake();
  const m = partMesh[p], out = new THREE.Vector3();
  swinging.delete(p);
  level.screws.forEach((s, id) => { if (level.part[id] === p) out.add(tmp.set(s[3], s[4], s[5]).transformDirection(m.matrixWorld)); });
  out.y = 0;
  if (out.length() < 0.2) out.set(m.position.x, 0, m.position.z);
  if (out.length() < 0.2) out.set(Math.random() - 0.5, 0, Math.random() - 0.5);
  falling.push({ m, v: out.normalize().multiplyScalar(2.4).setY(1.8), w: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(4), t: 0 });
  play('fall', 0.7);
}

async function end(won) {
  ended = true;
  const mine = run;
  let html;
  if (won) {
    const stars = game.stars(extra), score = game.score + 100 * stars;
    save.stars[number] = Math.max(save.stars[number] || 0, stars);
    save.best[number] = Math.max(save.best[number] || 0, score);
    save.unlocked = Math.max(save.unlocked, Math.min(LEVELS, number + 1));
    save.run = null;
    store();
    html = `<div class="stars">${[0, 1, 2].map((i) => star(i < stars)).join('')}</div><h2>Level ${number} Complete</h2><p>Score ${score}<br>Best ${save.best[number]}</p><button class="go" id="next">${number < LEVELS ? 'Next level' : 'Menu'}</button><button class="go alt" id="again">Play again</button>`;
  } else {
    html = `<h2>Tray Full</h2><p>${extra ? 'No room for another screw.' : 'Add one more slot to keep going. It costs a star.'}</p>${extra ? '' : '<button class="go" id="more1">Add a slot</button>'}<button class="go${extra ? '' : ' alt'}" id="again">Restart</button>`;
  }
  await sleep(won ? 2000 : 1100);
  if (mine !== run || screen !== 'game') return;
  play(won ? 'win' : 'lose');
  buzz(won ? 60 : 40);
  $('panel').innerHTML = html;
  $('over').classList.add('on');
  click('again', () => restart());
  if ($('next')) click('next', () => (number < LEVELS ? start(number + 1, true) : history.back()));
  if ($('more1')) $('more1').onclick = addSlot;
}

function restart() {
  save.run = null;
  store();
  start(number, true);
}

function addSlot() {
  if (extra || game.won) return;
  extra = true;
  game.traySize = TRAY + 1;
  ended = false;
  $('over').classList.remove('on');
  play('slot');
  drawSlots();
  hud();
  keep();
}
$('slot').onclick = addSlot;
click('restart', restart);

// ---------- Touch: drag turns the shape, a short tap picks a screw ----------
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), fingers = new Set();
let down = null;
canvas.addEventListener('pointerdown', (e) => { fingers.add(e.pointerId); down = fingers.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; });
addEventListener('pointercancel', (e) => { fingers.delete(e.pointerId); down = null; });
addEventListener('pointerup', (e) => {
  fingers.delete(e.pointerId);
  const d = down;
  down = null;
  if (screen !== 'game' || !d || e.target !== canvas || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || performance.now() - d.t > 500) return;
  const id = pick(e.clientX, e.clientY);
  if (id >= 0) tap(id);
  else {
    // Tapped a part, not a screw: let the player see what is hidden behind it.
    const p = partAt(e.clientX, e.clientY);
    if (p >= 0) peek(p);
  }
});

/** The live part under the finger, or -1. */
function partAt(x, y) {
  ptr.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2);
  ray.setFromCamera(ptr, camera);
  const solids = partMesh.filter((m, i) => game.isAlive(i));
  const hit = ray.intersectObjects(solids, true)[0];
  if (!hit || hit.object.userData.screw !== undefined) return -1;
  for (let o = hit.object; o; o = o.parent) if (o.userData.own) return o.userData.part;
  return -1;
}

/**
 * Peek through a part: it turns see-through for a moment so the screws
 * behind it show, then fades back. Its own screws stay solid.
 */
const peeking = new Map(); // part -> { until }
function peek(p) {
  const m = partMesh[p], mine = run;
  const was = peeking.get(p);
  if (was) { was.until = performance.now() + 1400; return; }
  play('tap', 0.5);
  buzz(8);
  // Its own copies of the materials, so other parts of the same colour stay solid.
  const looks = [];
  m.traverse((o) => {
    if (!o.isMesh || o.userData.screw !== undefined) return;
    const orig = o.material;
    o.material = orig.clone();
    o.material.transparent = true;
    o.material.depthWrite = false;
    looks.push({ o, orig });
  });
  const state = { until: performance.now() + 1400 };
  peeking.set(p, state);
  const t0 = performance.now();
  const step = (t) => {
    const done = mine !== run || !m.parent;
    const fadeIn = Math.min(1, (t - t0) / 160), fadeOut = Math.min(1, Math.max(0, (t - state.until) / 260));
    const k = done ? 1 : fadeOut;
    for (const { o } of looks) o.material.opacity = 1 - 0.78 * fadeIn * (1 - k);
    if (k < 1) { requestAnimationFrame(step); return; }
    for (const { o, orig } of looks) { o.material.dispose(); o.material = orig; }
    peeking.delete(p);
  };
  requestAnimationFrame(step);
}

/** The visible screw nearest the finger. */
function pick(x, y) {
  // Falling parts never block a tap, nor does a part you are peeking through.
  const solids = partMesh.filter((m, i) => game.isAlive(i) && !peeking.has(i));
  const near = [];
  screwMesh.forEach((g, id) => {
    if (game.out[id]) return;
    g.updateWorldMatrix(true, false);
    const v = new THREE.Vector3(0, 0.18, 0).applyMatrix4(g.matrixWorld), [sx, sy] = screenOf(v), d = Math.hypot(sx - x, sy - y);
    if (d < 24) near.push({ id, d, v, sx, sy });
  });
  near.sort((a, b) => a.d - b.d);
  for (const c of near) {
    ptr.set((c.sx / innerWidth) * 2 - 1, 1 - (c.sy / innerHeight) * 2);
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(solids, true)[0];
    if (!hit || hit.object.userData.screw === c.id || hit.distance > camera.position.distanceTo(c.v) - 0.06) return c.id;
  }
  return -1;
}

// ---------- Frame ----------
function resize() {
  wake();
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  if (screen === 'game' && game) { drawSlots(); hud(); }
  reframe();
}
addEventListener('resize', resize);

/* Render on demand. A puzzle board is still most of the time, but it used to be drawn 60 times a second
   anyway, which keeps a phone's GPU at full load, heats it up and makes it throttle (the lag felt on
   mid-range phones). Now the game screen is drawn only while something moves: a turn of the model,
   a screw coming out, parts falling, a peek, or for a moment after any touch. */
function wake(sec = 2.5) { awakeUntil = Math.max(awakeUntil, performance.now() + sec * 1000); }
addEventListener('pointerdown', () => wake(), { passive: true });
addEventListener('pointerup', () => wake(), { passive: true });
document.addEventListener('visibilitychange', () => wake());

/* Dynamic resolution: if drawing frames back to back takes longer than the 60 fps budget, step the
   resolution down a little; ease it back up after a long smooth stretch, never above where it slipped. */
const perf = { ema: 16.7, slow: 0, calm: 0, ceil: Q.dprMax, n: 0, t: 0, last: 0 };
function setDpr(v) {
  v = Math.round(Math.min(Math.max(v, Q.dprMin), perf.ceil, devicePixelRatio || 1) * 20) / 20;
  if (Math.abs(v - Q.dpr) < 0.01) return;
  Q.dpr = v; renderer.setPixelRatio(v); resize();
}
function watchPerf(now) {
  const ms = now - perf.last; perf.last = now;
  if (ms > 40 * 3) return; // first frame after an idle stretch: not a measurement
  perf.n++; perf.t += ms;
  if (perf.t > 1000) { Q.fps = Math.round(perf.n * 1000 / perf.t); perf.n = perf.t = 0; }
  perf.ema += (ms - perf.ema) * 0.1;
  if (perf.ema > 18.2) { perf.calm = 0; if (++perf.slow > 30) { perf.slow = 0; perf.ceil = Math.min(perf.ceil, Q.dpr); setDpr(Q.dpr - 0.1); } }
  else if (perf.ema < 16.2) { perf.slow = 0; if (++perf.calm > 600) { perf.calm = 0; if (Q.dpr + 0.05 < perf.ceil) setDpr(Q.dpr + 0.05); } }
}

const clock = new THREE.Clock(), turn = new THREE.Quaternion();
function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 1 / 30);
  if (screen === 'levels') return;
  const now = performance.now() / 1000;
  if (screen === 'splash') {
    const t = now - heroStart / 1000;
    hero.rotation.set(-0.16 + Math.sin(t * 1.3) * 0.05, -0.5 + Math.min(1, t / 1.6) * 0.24 + Math.sin(t) * 0.05, 0.14);
    hero.scale.setScalar(Math.min(1, 0.6 + t * 1.1));
    hero.children.forEach((g) => {
      if (g.userData.rest === undefined) return;
      const k = Math.min(1, Math.max(0, (t - 0.25 - g.userData.i * 0.22) / 0.6)), e = 1 - (1 - k) ** 3;
      g.visible = k > 0;
      g.position.z = g.userData.rest + (1 - e) * 2.4;
      g.rotation.set(Math.PI / 2, 0, 0);
      g.rotateY(-(1 - e) * 14 + 0.6);
    });
    sun.position.set(-5, 9, 10);
    sun.target.position.set(0, 0, 0);
    driftDecor(now);
    renderer.render(scene, camera);
    return;
  }
  if (controls.update()) wake(0.4);
  if (screen === 'menu') driftDecor(now);
  const az = controls.getAzimuthalAngle() - 0.55;
  sun.position.set(Math.sin(az) * 9, span.mid + 15, Math.cos(az) * 9);
  leaving = leaving.filter((l) => {
    l.t += dt / 0.36;
    const k = Math.min(1, l.t), e = 1 - (1 - k) ** 2;
    l.g.position.copy(l.p0).addScaledVector(l.n, e * 0.75);
    l.g.quaternion.copy(l.q0).multiply(turn.setFromAxisAngle(up, e * 11));
    if (k >= 1) l.done();
    return k < 1;
  });
  shaking = shaking.filter((s) => {
    s.t += dt / 0.3;
    s.g.quaternion.copy(s.q).multiply(turn.setFromAxisAngle(tmp.set(1, 0, 0), s.t < 1 ? Math.sin(s.t * 30) * 0.3 * (1 - s.t) : 0));
    return s.t < 1;
  });
  swinging.forEach((s, p) => {
    s.t += dt;
    const a = s.side * (0.1 * (1 - Math.exp(-3 * s.t)) + 0.16 * Math.exp(-1.7 * s.t) * Math.sin(8 * s.t));
    turn.setFromAxisAngle(s.n, a);
    s.m.quaternion.copy(turn).multiply(s.q0);
    s.m.position.copy(s.arm).applyQuaternion(turn).add(s.pivot);
    if (s.t > 4) swinging.delete(p);
  });
  falling = falling.filter((f) => {
    f.t += dt;
    f.v.y -= 16 * dt;
    f.m.position.addScaledVector(f.v, dt);
    f.m.rotation.x += f.w.x * dt; f.m.rotation.y += f.w.y * dt; f.m.rotation.z += f.w.z * dt;
    if (f.t > 1.9) model?.remove(f.m);
    return f.t <= 1.9;
  });
  const busy = leaving.length || shaking.length || swinging.size || falling.length || peeking.size;
  if (screen === 'game' && !busy && performance.now() > awakeUntil) { perf.last = 0; return; }
  watchPerf(performance.now());
  syncScrews();
  renderer.render(scene, camera);
}

// ---------- Start ----------
for (const s of screwInst) scene.add(s.cap, s.cross);
makeSprites();
resize();
tick();
const [data] = await Promise.all([fetch('src/levels.json').then((r) => r.json()), sleep(2500)]);
levels = data;
save.unlocked = Math.min(LEVELS, Math.max(1, save.unlocked | 0));
go('menu');
setTimeout(reframe, 60);
// For testing only.
window.__bp = { get game() { return game; }, get level() { return level; }, get levels() { return levels; }, get screen() { return screen; }, save, start, go, tap, pick, controls, camera, screenOf, renderer, scene, frame, Q, syncScrews, get awake() { return performance.now() < awakeUntil; }, screwMesh: () => screwMesh };
