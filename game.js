// The Kitewright's Roost v0.4.0 — 3D dawn-rooftop kite puzzle.
// Three.js 0.160.0 pinned CDN, no build step. Sim in physics.js.
import * as THREE from 'three';
import { VERSION, LEVELS, W, H, createState, applyAction, scoreFor, rankFor, budgetOf, twineBanked, gustCountdown, ANCHOR_COST, EXTRA_COST } from './physics.js';

const $ = (s) => document.querySelector(s);
const SAVE_KEY = 'kitewrights-roost-save';
let save = { unlocked: 1, best: {}, rank: {}, twine: 0, muted: false, shake: false, flash: false, volume: 80 };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch { /* fresh */ }
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode */ } };

const params = new URLSearchParams(location.search);
if (params.get('unlock') === '1') save.unlocked = LEVELS.length;

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
$('#canvas-wrap').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xf6cf9f, 38, 85);
const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 0.1, 200);
const CAM_HOME = new THREE.Vector3(0, 13.5, 15.5);
const camBase = CAM_HOME.clone();
camera.position.copy(CAM_HOME);
camera.lookAt(0, 1.6, -0.6);

// Dawn sky dome (gradient shader, warm horizon to slate-blue zenith).
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(90, 24, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {},
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP; void main(){
      float t = clamp(normalize(vP).y*1.6+0.25, 0.0, 1.0);
      vec3 horizon = vec3(0.99,0.76,0.52); vec3 mid = vec3(0.96,0.62,0.47);
      vec3 zenith = vec3(0.42,0.55,0.68);
      vec3 c = mix(horizon, mid, smoothstep(0.0,0.45,t));
      c = mix(c, zenith, smoothstep(0.45,1.0,t));
      gl_FragColor = vec4(c,1.0); }`,
  }));
scene.add(sky);

const hemi = new THREE.HemisphereLight(0xffe3c0, 0x8a5a44, 0.95);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd9a3, 2.4);
sun.position.set(-14, 16, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -14; sun.shadow.camera.right = 14;
sun.shadow.camera.top = 14; sun.shadow.camera.bottom = -14;
scene.add(sun);
const fill = new THREE.DirectionalLight(0xbcd2e8, 0.5);
fill.position.set(12, 8, -10);
scene.add(fill);
// Sun disc low in the east.
const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(3.2, 32),
  new THREE.MeshBasicMaterial({ color: 0xffe9b8, fog: false }));
sunDisc.position.set(-38, 9, -52); sunDisc.lookAt(0, 4, 0);
scene.add(sunDisc);

const MAT = {
  cream: new THREE.MeshStandardMaterial({ color: 0xf3e3c2, roughness: 0.9 }),
  plaster2: new THREE.MeshStandardMaterial({ color: 0xe8cf9f, roughness: 0.9 }),
  plaster3: new THREE.MeshStandardMaterial({ color: 0xf7ecd4, roughness: 0.9 }),
  terra: new THREE.MeshStandardMaterial({ color: 0xc05a36, roughness: 0.85, flatShading: true }),
  terra2: new THREE.MeshStandardMaterial({ color: 0xa84a2c, roughness: 0.85, flatShading: true }),
  slate: new THREE.MeshStandardMaterial({ color: 0x4a5a6a, roughness: 0.8, flatShading: true }),
  slate2: new THREE.MeshStandardMaterial({ color: 0x5d7183, roughness: 0.8, flatShading: true }),
  brass: new THREE.MeshStandardMaterial({ color: 0xc9973a, roughness: 0.35, metalness: 0.75 }),
  brick: new THREE.MeshStandardMaterial({ color: 0x9c4a34, roughness: 0.95 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.9 }),
  coral: new THREE.MeshStandardMaterial({ color: 0xe85d4a, roughness: 0.6, side: THREE.DoubleSide }),
  kiteCream: new THREE.MeshStandardMaterial({ color: 0xfdf3d8, roughness: 0.6, side: THREE.DoubleSide }),
  gold: new THREE.MeshStandardMaterial({ color: 0xe9a820, roughness: 0.3, metalness: 0.6, emissive: 0x8a5a00, emissiveIntensity: 0.55 }),
  window: new THREE.MeshStandardMaterial({ color: 0xffca7a, emissive: 0xff9d3c, emissiveIntensity: 0.9 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x6a7d4f, roughness: 1, flatShading: true }),
};
const cellX = (x) => (x - (W - 1) / 2) * 1.62;
const cellZ = (y) => (y - (H - 1) / 2) * 1.62;
const layerY = (l) => 3.05 + l * 1.08;
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}

// ---------- static world: rooftops, backdrop ----------
const world = new THREE.Group(); scene.add(world);
const wallMats = [MAT.cream, MAT.plaster2, MAT.plaster3];
const roofMats = [MAT.terra, MAT.terra2, MAT.slate, MAT.terra, MAT.slate2];
const roofMeshes = []; // {mesh, seed} — re-paletted per district
for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
  const g = new THREE.Group();
  const top = 1.55 + hash(x, y) * 0.35;
  const walls = box(1.5, top + 2.2, 1.5, wallMats[Math.floor(hash(y, x) * 3)], 0, (top - 2.2) / 2, 0);
  g.add(walls);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.18, 0.78, 4), roofMats[Math.floor(hash(x + 9, y) * roofMats.length)]);
  roof.rotation.y = Math.PI / 4; roof.position.y = top + 0.39;
  roof.castShadow = true; roof.receiveShadow = true;
  roofMeshes.push({ mesh: roof, seed: hash(x + 9, y) });
  g.add(roof);
  // Lit dawn windows on the south face.
  for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
    if (hash(x * 3 + i, y * 7 + j) < 0.4) continue;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.3), MAT.window);
    win.position.set(-0.35 + i * 0.7, top - 0.55 - j * 0.72, 0.756);
    g.add(win);
  }
  g.position.set(cellX(x), 0, cellZ(y));
  world.add(g);
}
// Ground far below + distant hills, clock tower, roof ring.
for (let i = 0; i < 46; i++) {
  const a = (i / 46) * Math.PI * 2 + hash(i, 21) * 0.1;
  const r = 15.5 + hash(i, 23) * 9;
  const bx = Math.cos(a) * r, bz = Math.sin(a) * r * 0.82 - 2;
  if (bz > 9 && Math.abs(bx) < 13) continue; // keep the south foreground open
  const bh = 1.6 + hash(i, 29) * 2.6;
  const b = box(2.2 + hash(i, 31) * 1.4, bh + 2.2, 2.2, wallMats[i % 3], bx, (bh - 2.2) / 2, bz);
  b.rotation.y = hash(i, 37) * 0.6;
  world.add(b);
  const rf = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.1, 4), roofMats[i % roofMats.length]);
  rf.rotation.y = Math.PI / 4 + b.rotation.y;
  rf.position.set(bx, bh + 0.55, bz); rf.castShadow = true;
  world.add(rf);
}
const ground = new THREE.Mesh(new THREE.CircleGeometry(70, 40),
  new THREE.MeshStandardMaterial({ color: 0xc79a68, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -2.25; ground.receiveShadow = true;
world.add(ground);
for (let i = 0; i < 7; i++) {
  const hill = new THREE.Mesh(new THREE.ConeGeometry(11 + hash(i, 3) * 8, 6 + hash(i, 5) * 5, 7), MAT.leaf);
  const a = -0.4 - i * 0.34;
  hill.position.set(Math.sin(a) * 64, -0.6, -Math.cos(a) * 64 - 10);
  world.add(hill);
}
{ // clock tower, north-west backdrop
  const t = new THREE.Group();
  t.add(box(2.4, 11, 2.4, MAT.plaster2, 0, 3.2, 0));
  const spire = new THREE.Mesh(new THREE.ConeGeometry(2.1, 3.6, 4), MAT.slate);
  spire.rotation.y = Math.PI / 4; spire.position.y = 10.4; spire.castShadow = true; t.add(spire);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.85, 24), MAT.kiteCream);
  face.position.set(0, 7.6, 1.22); t.add(face);
  const hand = box(0.09, 0.7, 0.04, MAT.wood, 0, 7.85, 1.26); t.add(hand);
  const hand2 = box(0.55, 0.09, 0.04, MAT.wood, 0.2, 7.6, 1.26); t.add(hand2);
  t.position.set(-16.5, 0, -19); world.add(t);
}
{ // water tower east + pigeon coop west (authored props, off-grid)
  const wt = new THREE.Group();
  for (const [lx, lz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]])
    wt.add(box(0.14, 3.4, 0.14, MAT.wood, lx, 0.4, lz));
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 1.7, 12), MAT.terra2);
  tank.position.y = 2.9; tank.castShadow = true; wt.add(tank);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.35, 0.8, 12), MAT.slate);
  cap.position.y = 4.15; cap.castShadow = true; wt.add(cap);
  wt.position.set(10.6, 1.15, -3.4); world.add(wt);
  world.add(box(3.4, 3.4, 3.4, MAT.plaster2, 10.6, -0.55, -3.4));
  const coop = new THREE.Group();
  coop.add(box(1.7, 1.3, 1.1, MAT.wood, 0, 0.65, 0));
  const croof = new THREE.Mesh(new THREE.ConeGeometry(1.35, 0.6, 4), MAT.terra);
  croof.rotation.y = Math.PI / 4; croof.position.y = 1.6; croof.castShadow = true; coop.add(croof);
  for (let i = 0; i < 3; i++) {
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.14, 12),
      new THREE.MeshStandardMaterial({ color: 0x2e2018 }));
    hole.position.set(-0.5 + i * 0.5, 0.8, 0.56); coop.add(hole);
  }
  coop.position.set(-10.4, 1.55, 2.6); world.add(coop);
  world.add(box(3.2, 3.8, 3.2, MAT.plaster2, -10.4, -0.35, 2.6));
}
// Pigeons perched on random roofs.
const pigeons = [];
for (let i = 0; i < 7; i++) {
  const p = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x8d99a6, roughness: 0.9 }));
  body.scale.set(1, 0.9, 1.35); body.castShadow = true; p.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x5d7183, roughness: 0.9 }));
  head.position.set(0, 0.12, 0.14); p.add(head);
  const gx = Math.floor(hash(i, 11) * W), gy = Math.floor(hash(i, 13) * H);
  p.position.set(cellX(gx) + 0.4, 2.32 + hash(gx, gy) * 0.35, cellZ(gy) + 0.3);
  p.rotation.y = hash(i, 17) * Math.PI * 2;
  world.add(p); pigeons.push(p);
}
// Laundry lines + festival pennant strings across the roofs.
const cloths = [];
function stringLine(a, b, items, mats, size) {
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    pts.push(new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -Math.sin(t * Math.PI) * 0.45, 0)));
  }
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color: 0x5a4230 }));
  world.add(line);
  for (let i = 0; i < items; i++) {
    const t = (i + 0.5) / items;
    const pos = new THREE.Vector3().lerpVectors(a, b, t);
    pos.y -= Math.sin(t * Math.PI) * 0.45;
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 1.25), mats[i % mats.length]);
    cloth.position.copy(pos); cloth.position.y -= size * 0.6;
    cloth.castShadow = true;
    world.add(cloth); cloths.push({ mesh: cloth, phase: i * 1.3 + a.x });
  }
}
const laundryMats = [MAT.kiteCream, MAT.coral,
  new THREE.MeshStandardMaterial({ color: 0x7d9bb3, side: THREE.DoubleSide, roughness: 0.9 }),
  new THREE.MeshStandardMaterial({ color: 0xe9c46a, side: THREE.DoubleSide, roughness: 0.9 })];
stringLine(new THREE.Vector3(cellX(0), 3.4, cellZ(0)), new THREE.Vector3(cellX(4), 3.6, cellZ(0)), 6, laundryMats, 0.34);
stringLine(new THREE.Vector3(cellX(5), 3.5, cellZ(6)), new THREE.Vector3(cellX(8), 3.7, cellZ(6)), 5, laundryMats, 0.34);
stringLine(new THREE.Vector3(cellX(0), 4.8, cellZ(0)), new THREE.Vector3(cellX(8), 5.1, cellZ(0)), 11, laundryMats, 0.3);


// ---------- districts: palette + prop shifts (M3) ----------
// Terracotta Row (warm dawn), Slatewater Docks (slate roofs, harbour
// masts + crates, cooler fog), Clocktower Heights (deep slate + spires,
// higher gold light). Same roofs, re-paletted; props toggle per district.
const DISTRICTS = {
  'Terracotta Row': {
    roofs: [MAT.terra, MAT.terra2, MAT.slate, MAT.terra, MAT.slate2],
    fog: 0xf6cf9f, hemiSky: 0xffe3c0, ground: 0xc79a68, sun: 2.4,
  },
  'Slatewater Docks': {
    roofs: [MAT.slate, MAT.slate2, MAT.slate, MAT.terra2, MAT.slate2],
    fog: 0xd9d9c8, hemiSky: 0xdfe8dd, ground: 0x9a8a6a, sun: 2.1,
  },
  'Clocktower Heights': {
    roofs: [MAT.slate, MAT.terra2, MAT.slate2, MAT.slate, MAT.terra],
    fog: 0xf2c491, hemiSky: 0xffd9ae, ground: 0xb98a5e, sun: 2.65,
  },
};
const dockProps = new THREE.Group(); world.add(dockProps);
for (const [mx, mz] of [[-10.2, -5.5], [10.6, -6.5], [-11, 3.5], [11, 2.5]]) {
  const mast = new THREE.Group();
  mast.add(box(0.16, 8.6, 0.16, MAT.wood, 0, 2.7, 0));
  mast.add(box(2.6, 0.12, 0.12, MAT.wood, 0, 4.6, 0));
  const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.6),
    new THREE.MeshStandardMaterial({ color: 0xfdf3d8, side: THREE.DoubleSide, roughness: 0.9 }));
  sail.position.set(0.45, 3.1, 0); sail.rotation.y = 0.5; sail.castShadow = true; mast.add(sail);
  const flag = box(0.7, 0.3, 0.03, MAT.coral, 0.4, 6.9, 0); mast.add(flag);
  mast.position.set(mx, 0.4, mz); dockProps.add(mast);
  dockProps.add(box(3.6, 3.2, 3.6, MAT.plaster3, mx, -1.2, mz));
}
for (let i = 0; i < 8; i++) { // crates + barrels along the dock edge
  const cx = -9 + i * 2.6, cz = 8.6 + (i % 2) * 0.9;
  if (i % 2) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.85, 10), MAT.wood);
    barrel.position.set(cx, -0.4, cz); barrel.castShadow = true; dockProps.add(barrel);
  } else dockProps.add(box(0.95, 0.95, 0.95, MAT.wood, cx, -0.35, cz));
}
const heightProps = new THREE.Group(); world.add(heightProps);
for (const [sx, sz, sh] of [[-13, -13, 9], [9, -15, 11], [15.5, -9, 8], [-8, -16.5, 12]]) {
  const sp = new THREE.Group();
  sp.add(box(2.2, sh, 2.2, MAT.plaster2, 0, sh / 2 - 2.2, 0));
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.9, 3.4, 4), MAT.slate);
  cone.rotation.y = Math.PI / 4; cone.position.y = sh - 0.5; cone.castShadow = true; sp.add(cone);
  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.6, 10), MAT.gold);
  bell.position.set(0, sh - 2.6, 1.15); sp.add(bell);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.62, 20), MAT.kiteCream);
  face.position.set(0, sh - 3.9, 1.12); sp.add(face);
  sp.position.set(sx, 0, sz); heightProps.add(sp);
}
let currentDistrict = '';
function applyDistrict(name) {
  if (name === currentDistrict || !DISTRICTS[name]) return;
  currentDistrict = name;
  const d = DISTRICTS[name];
  for (const r of roofMeshes) r.mesh.material = d.roofs[Math.floor(r.seed * d.roofs.length)];
  scene.fog.color.setHex(d.fog);
  hemi.color.setHex(d.hemiSky);
  ground.material.color.setHex(d.ground);
  sun.intensity = d.sun;
  dockProps.visible = name === 'Slatewater Docks';
  heightProps.visible = name === 'Clocktower Heights';
}

// ---------- kite hero ----------
function buildKite() {
  const g = new THREE.Group();
  const tri = (pts, mat) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.castShadow = true; return m;
  };
  // Diamond: coral top, cream bottom, slate side panels.
  g.add(tri([[0, 0.62, 0], [-0.46, 0.05, 0], [0, 0.05, 0.06]], MAT.coral));
  g.add(tri([[0, 0.62, 0], [0, 0.05, 0.06], [0.46, 0.05, 0]], MAT.coral));
  g.add(tri([[0, -0.72, 0], [0, 0.05, 0.06], [-0.46, 0.05, 0]], MAT.kiteCream));
  g.add(tri([[0, -0.72, 0], [0.46, 0.05, 0], [0, 0.05, 0.06]], MAT.kiteCream));
  const spine = box(0.035, 1.42, 0.035, MAT.wood, 0, -0.05, 0.05); g.add(spine);
  const spar = box(0.98, 0.035, 0.035, MAT.wood, 0, 0.05, 0.05); g.add(spar);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), MAT.brass);
  hub.position.set(0, 0.05, 0.09); g.add(hub);
  // Ribbon tail with bows.
  const tail = new THREE.Group(); g.add(tail);
  const bowMats = [MAT.coral, MAT.gold, MAT.kiteCream];
  for (let i = 0; i < 6; i++) {
    const bow = new THREE.Group();
    const l = box(0.16, 0.07, 0.02, bowMats[i % 3], -0.09, 0, 0); l.rotation.z = 0.5;
    const r = box(0.16, 0.07, 0.02, bowMats[i % 3], 0.09, 0, 0); r.rotation.z = -0.5;
    bow.add(l, r);
    bow.position.set(0, -0.82 - i * 0.21, -0.03 - i * 0.02);
    tail.add(bow);
  }
  g.userData.tail = tail;
  return g;
}
const kite = buildKite(); kite.scale.setScalar(1.32); scene.add(kite);
const blob = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20),
  new THREE.MeshBasicMaterial({ color: 0x4a2410, transparent: true, opacity: 0.32, depthWrite: false }));
blob.rotation.x = -Math.PI / 2; scene.add(blob);

// Particles (ribbon sparkle / win burst).
const particles = [];
const particleGeo = new THREE.SphereGeometry(0.05, 6, 5);
function burst(pos, color, n = 22) {
  if (save.flash) n = Math.min(n, 8);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(particleGeo, new THREE.MeshBasicMaterial({ color, transparent: true }));
    m.position.copy(pos);
    const a = (i / n) * Math.PI * 2, sp = 1.2 + (i % 5) * 0.35;
    particles.push({ m, v: new THREE.Vector3(Math.cos(a) * sp, 1.6 + (i % 3) * 0.5, Math.sin(a) * sp), life: 0.9 });
    scene.add(m);
  }
}

// ---------- per-stage props ----------
let stageGroup = null, ribbonMeshes = [], streamerMeshes = [], smokePuffs = [], thermalMeshes = [];
function buildStage(level) {
  if (stageGroup) { scene.remove(stageGroup); }
  stageGroup = new THREE.Group(); ribbonMeshes = []; streamerMeshes = []; smokePuffs = []; thermalMeshes = [];
  for (const c of level.chimneys) {
    const g = new THREE.Group();
    const hgt = c.tall ? 2.1 : 1.25;
    g.add(box(0.52, hgt, 0.52, MAT.brick, 0, hgt / 2, 0));
    g.add(box(0.66, 0.14, 0.66, MAT.plaster2, 0, hgt + 0.07, 0));
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.42, 10), MAT.terra2);
    pot.position.y = hgt + 0.35; pot.castShadow = true; g.add(pot);
    if (c.tall) { // brass weathervane on tall chimneys
      g.add(box(0.04, 0.55, 0.04, MAT.brass, 0, hgt + 0.8, 0));
      const arrow = box(0.55, 0.05, 0.05, MAT.brass, 0, hgt + 1.05, 0); g.add(arrow);
      const tailFin = box(0.05, 0.24, 0.3, MAT.brass, -0.3, hgt + 1.05, 0); g.add(tailFin);
      streamerMeshes.push({ mesh: arrow, vane: true, phase: c.x });
    }
    g.position.set(cellX(c.x), 1.85, cellZ(c.y));
    stageGroup.add(g);
  }
  for (const s of level.smoke) {
    const g = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.24 + i * 0.05, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xcfd4d8, transparent: true, opacity: 0.55, roughness: 1 }));
      puff.position.y = i * 0.34;
      g.add(puff); smokePuffs.push({ mesh: puff, base: i * 0.34, phase: i * 0.9 + s.x });
    }
    g.position.set(cellX(s.x), layerY(s.layer) - 0.5, cellZ(s.y));
    stageGroup.add(g);
  }
  const dirAngle = { N: Math.PI, E: Math.PI / 2, S: 0, W: -Math.PI / 2 };
  for (const w of level.wind) {
    const g = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 22),
      new THREE.MeshStandardMaterial({ color: 0x5d84a6, roughness: 0.55 }));
    disc.receiveShadow = true; g.add(disc);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 8, 26), MAT.brass);
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.04; g.add(rim);
    const shaft = box(0.24, 0.09, 0.62, MAT.kiteCream, 0, 0.09, 0.02); g.add(shaft);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.55, 4),
      new THREE.MeshStandardMaterial({ color: 0xe85d4a, roughness: 0.55, flatShading: true }));
    head.rotation.x = Math.PI / 2; head.rotation.y = Math.PI / 4;
    head.position.set(0, 0.09, 0.52); head.castShadow = true; g.add(head);
    // Streamer ribbons showing the push direction.
    for (let i = 0; i < 3; i++) {
      const rib = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.8),
        new THREE.MeshStandardMaterial({ color: [0xe85d4a, 0xe9a820, 0xfdf3d8][i], side: THREE.DoubleSide }));
      rib.position.set(-0.24 + i * 0.24, 0.45, 0.35);
      g.add(rib); streamerMeshes.push({ mesh: rib, phase: i * 1.1 + w.x });
    }
    g.rotation.y = dirAngle[w.dir];
    g.position.set(cellX(w.x), 2.52, cellZ(w.y));
    stageGroup.add(g);
  }
  for (const t of level.thermals || []) {
    // Authored thermal: brass-rimmed updraft disc, translucent rising
    // cone, and a helix of coral/gold streamer ribbons spiralling up.
    const g = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.68, 0.09, 22),
      new THREE.MeshStandardMaterial({ color: 0xe07840, roughness: 0.5 }));
    disc.receiveShadow = true; g.add(disc);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 8, 26), MAT.brass);
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.05; g.add(rim);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.58, 2.3, 18, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffd9a3, transparent: true, opacity: 0.22,
        side: THREE.DoubleSide, depthWrite: false }));
    cone.position.y = 1.2; g.add(cone);
    const helix = new THREE.Group();
    for (let i = 0; i < 9; i++) {
      const a = i * 0.85, r = 0.52 - i * 0.02;
      const rib = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.2),
        new THREE.MeshStandardMaterial({ color: [0xe85d4a, 0xe9a820, 0xfdf3d8][i % 3],
          side: THREE.DoubleSide, roughness: 0.7 }));
      rib.position.set(Math.cos(a) * r, 0.3 + i * 0.24, Math.sin(a) * r);
      rib.rotation.y = -a; rib.rotation.z = 0.45;
      helix.add(rib);
    }
    g.add(helix);
    const arrowUp = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.55, 4), MAT.gold);
    arrowUp.rotation.y = Math.PI / 4; arrowUp.position.y = 2.65; arrowUp.castShadow = true;
    g.add(arrowUp);
    g.position.set(cellX(t.x), 2.52, cellZ(t.y));
    stageGroup.add(g); thermalMeshes.push({ helix, arrowUp, phase: t.x * 1.7 + t.y });
  }
  level.ribbons.forEach((r) => {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.07, 10, 24), MAT.gold);
    ring.castShadow = true; g.add(ring);
    const cross = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.055, 10, 24), MAT.gold);
    cross.rotation.y = Math.PI / 2; cross.castShadow = true; g.add(cross);
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), MAT.coral);
    g.add(heart);
    for (let i = 0; i < 2; i++) {
      const tailR = box(0.11, 0.42, 0.02, MAT.gold, -0.12 + i * 0.24, -0.45, 0);
      tailR.rotation.z = (i ? -1 : 1) * 0.35; g.add(tailR);
    }
    // Layer pips under the ribbon so its height reads at a glance.
    for (let i = 0; i <= r.layer; i++) {
      const pip = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), MAT.gold);
      pip.position.set(-0.19 + i * 0.19, -0.85, 0); g.add(pip);
    }
    g.position.set(cellX(r.x), layerY(r.layer), cellZ(r.y));
    stageGroup.add(g); ribbonMeshes.push(g);
  });
  { // brass roost perch
    const g = new THREE.Group();
    g.add(box(0.14, 1.15, 0.14, MAT.wood, 0, -0.55, 0));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.08, 10, 26), MAT.brass);
    ring.rotation.x = Math.PI / 2; ring.castShadow = true; g.add(ring);
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.26, 10), MAT.gold);
    bell.position.y = 0.32; g.add(bell);
    g.position.set(cellX(level.perch.x), layerY(level.perch.layer) - 0.55, cellZ(level.perch.y));
    stageGroup.add(g); stageGroup.userData.perch = g;
  }
  scene.add(stageGroup);
}

// ---------- audio ----------
let audioCtx = null;
function tone(freq, dur = 0.22, type = 'triangle', gain = 0.16) {
  if (save.muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain * (save.volume / 100), audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch { /* no audio */ }
}
const pluck = (step) => tone([392, 440, 494, 587, 659][step % 5], 0.24);
const sfx = {
  step: () => pluck(state ? state.moves : 0),
  ribbon: () => { tone(784, 0.3); setTimeout(() => tone(1047, 0.35), 90); },
  wind: () => tone(330, 0.4, 'sine', 0.12),
  denial: () => tone(196, 0.18, 'square', 0.05),
  win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.4), i * 130)),
  lose: () => [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.35), i * 160)),
  click: () => tone(659, 0.09, 'triangle', 0.07),
};

// ---------- game state / UI ----------
let levelIndex = 0, level = LEVELS[0], state = null;
let screen = 'menu', animating = false, animFrom = null, animTo = null, animT = 0;
let trauma = 0, toastTimer = null;

const DENIAL_TEXT = {
  'roof edge': 'Roof edge — no rooftops that way.',
  'chimney': 'Chimney — the kite cannot pass through brick.',
  'smoke column': 'Smoke column — the kite refuses the soot.',
  'layer ceiling': 'Layer ceiling — no higher than layer 2.',
  'layer floor': 'Layer floor — the roofs are right below.',
  'unknown move': 'Unknown move.',
  'round closed': 'The round is closed — restage to fly again.',
  'twine is sealed': 'Twine is sealed until later roosts.',
  'anchor costs 2 twine': 'Anchoring costs 2 twine.',
  'extra move costs 3 twine': 'An extra move costs 3 twine.',
  'already anchored': 'Already anchored against the next push.',
};
function toast(text, denial = false) {
  const el = $('#toast');
  $('#toast-text').textContent = text;
  el.className = 'toast show' + (denial ? ' toast-denial' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast'; }, 3400);
}

function showScreen(name) {
  screen = name;
  for (const id of ['menu', 'how', 'settings', 'pause', 'complete', 'gameover'])
    $('#screen-' + id).classList.toggle('open', id === name);
  const inGame = ['game', 'pause', 'complete', 'gameover'].includes(name);
  $('#hud').classList.toggle('hidden', !inGame);
  $('#stagecard').classList.toggle('hidden', !(name === 'game' || name === 'pause'));
  $('#pads').classList.toggle('hidden', name !== 'game');
  $('#controls-line').classList.toggle('hidden', name !== 'game');
}

function refreshCards() {
  const wrap = $('#level-cards'); wrap.innerHTML = '';
  let lastDistrict = '';
  LEVELS.forEach((lv, i) => {
    if (lv.district !== lastDistrict) {
      lastDistrict = lv.district;
      const h = document.createElement('p');
      h.className = 'district-label'; h.textContent = lv.district;
      wrap.appendChild(h);
    }
    const b = document.createElement('button');
    b.className = 'level-card'; b.type = 'button';
    b.disabled = i + 1 > save.unlocked;
    b.innerHTML = `<span class="lc-num">${i + 1}</span><span class="lc-name">${lv.name}</span>` +
      `<span class="lc-rank">${save.rank[i] ? 'Rank ' + save.rank[i] : (b.disabled ? '🔒' : 'par ' + lv.par)}</span>`;
    b.addEventListener('click', () => { sfx.click(); startLevel(i); });
    wrap.appendChild(b);
  });
  const done = Object.keys(save.rank).length;
  $('#menu-tally').textContent = done
    ? `${done} of ${LEVELS.length} roosts landed · twine banked: ${save.twine}`
    : 'Twelve roosts over three districts await their kitewright.';
  applyDistrict(LEVELS[Math.min(save.unlocked, LEVELS.length) - 1].district);
}

function refreshHUD() {
  const left = budgetOf(level, state) - state.moves;
  $('#hud-level').textContent = `Roost ${levelIndex + 1} — ${level.name}`;
  $('#hud-left').textContent = left;
  $('#hud-detail').textContent = `Move ${state.moves} / ${budgetOf(level, state)} · par ${level.par}`;
  const got = level.ribbons.filter((_, i) => state.ribbons & (1 << i)).length;
  $('#hud-ribbons').textContent = `Ribbons ${got}/${level.ribbons.length}`;
  $('#hud-layer').textContent = `Layer ${state.layer}`;
  const tw = $('#hud-twine'), gu = $('#hud-gust');
  tw.classList.toggle('hidden', !level.systems.twine);
  if (level.systems.twine)
    tw.textContent = `Twine ${state.twine}${state.anchored ? ' · anchored' : ''}`;
  const cd = gustCountdown(level, state);
  gu.classList.toggle('hidden', cd === null);
  if (cd !== null) {
    const arrow = { N: '↑', E: '→', S: '↓', W: '←' }[level.gust.dir];
    gu.textContent = `Gust ${arrow} in ${cd}`;
    gu.classList.toggle('gust-imminent', cd === 1);
  }
  refreshChips();
  $('#hud-score').textContent = (state.status === 'won' ? '' : '~') + scoreFor(level, state) + ' pts';
  $('#hud-bar').style.width = Math.max(0, (left / budgetOf(level, state)) * 100) + '%';
  $('#hud-par-marker').style.left = ((budgetOf(level, state) - level.par) / budgetOf(level, state) * 100) + '%';
  const rows = level.ribbons.map((r, i) => {
    const done = state.ribbons & (1 << i);
    return `<div class="${done ? 'done' : ''}">${done ? '✓' : '○'} Sun-ribbon · layer ${r.layer}</div>`;
  }).join('') + `<div class="${state.status === 'won' ? 'done' : ''}">${state.status === 'won' ? '✓' : '◎'} Land the brass perch · layer ${level.perch.layer}</div>`;
  $('#card-rows').innerHTML = rows;
  $('#hint').textContent = level.hint;
}

function kiteTarget() {
  return new THREE.Vector3(cellX(state.x), layerY(state.layer), cellZ(state.y));
}

function startLevel(i) {
  levelIndex = i; level = LEVELS[i];
  applyDistrict(level.district);
  state = createState(level, { twine: save.twine });
  buildStage(level);
  kite.position.copy(kiteTarget());
  kite.rotation.set(0, 0, 0);
  animating = false;
  refreshHUD();
  showScreen('game');
}

function act(action) {
  if (screen !== 'game' || !state) return { ok: false, denial: 'round closed' };
  if (animating) return { ok: false, denial: 'unknown move' };
  const before = kite.position.clone();
  const r = applyAction(level, state, action);
  if (!r.ok) {
    toast(DENIAL_TEXT[r.denial] || r.denial, true);
    sfx.denial();
    if (!save.shake) trauma = Math.min(0.35, trauma + 0.18);
    return r;
  }
  animFrom = before; animTo = kiteTarget(); animT = 0; animating = true;
  for (const e of r.events) {
    if (e.type === 'ribbon') {
      sfx.ribbon();
      const rib = level.ribbons[e.index];
      burst(new THREE.Vector3(cellX(rib.x), layerY(rib.layer), cellZ(rib.y)), 0xe9a820);
      if (ribbonMeshes[e.index]) ribbonMeshes[e.index].visible = false;
      toast('Sun-ribbon gathered!');
    }
    if (e.type === 'wind') { sfx.wind(); toast('Wind streamer shoves the kite!'); }
    if (e.type === 'gust') { sfx.wind(); toast('A gust shoves the kite!'); }
    if (e.type === 'thermal') {
      toast('Thermal lifts the kite a layer!');
      burst(kiteTarget(), 0xffd9a3, 14); tone(587, 0.3, 'sine', 0.1);
    }
    if (e.type === 'anchor-set') toast('Anchored — the next push will be refused.');
    if (e.type === 'anchored') toast(`Anchor holds against the ${e.kind}!`);
    if (e.type === 'extra-move') toast('Extra move bought with twine.');
    if (e.type === 'push-blocked') toast(`The ${e.kind} push is blocked by the ${e.reason}.`);
  }
  if (!r.events.some((e) => ['ribbon', 'wind', 'gust'].includes(e.type))) sfx.step();
  refreshHUD();
  if (state.status === 'won') {
    const banked = twineBanked(level, state);
    save.twine = Math.max(0, state.twine - (level.twineGrant || 0)) + banked;
    const rank = rankFor(level, state.moves);
    const score = scoreFor(level, state);
    if (!save.best[levelIndex] || score > save.best[levelIndex]) save.best[levelIndex] = score;
    const order = { S: 3, A: 2, B: 1 };
    if (!save.rank[levelIndex] || order[rank] > order[save.rank[levelIndex]]) save.rank[levelIndex] = rank;
    save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length, levelIndex + 2));
    persist(); sfx.win();
    burst(kiteTarget(), 0xe85d4a, 34);
    setTimeout(() => {
      $('#complete-rank').textContent = rank;
      $('#complete-title').textContent = `Roost ${levelIndex + 1} complete`;
      $('#complete-detail').textContent =
        `${state.moves} moves (par ${level.par}) · ${score} pts · best ${save.best[levelIndex]} · +${banked} twine banked`;
      $('#btn-next').textContent = levelIndex + 1 < LEVELS.length ? 'Next roost' : 'Back to the menu';
      $('#btn-complete-menu').style.display = levelIndex + 1 < LEVELS.length ? '' : 'none';
      showScreen('complete'); refreshCards();
    }, 950);
  } else if (state.status === 'lost') {
    sfx.lose();
    setTimeout(() => {
      $('#gameover-detail').textContent =
        `The kite settles on the tiles after ${state.moves} moves (par ${level.par}). Restage is instant — read the streamers and try a leaner line.`;
      showScreen('gameover');
    }, 950);
  }
  return r;
}

// ---------- input ----------
const KEYMAP = {
  ArrowUp: 'N', KeyW: 'N', ArrowRight: 'E', KeyD: 'E',
  ArrowDown: 'S', KeyS: 'S', ArrowLeft: 'W', KeyA: 'W',
};
addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    if (screen === 'game') act(state && state.layer >= 2 ? 'down' : 'up');
    return;
  }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { if (screen === 'game') act('down'); return; }
  if (KEYMAP[e.code]) { e.preventDefault(); if (screen === 'game') act(KEYMAP[e.code]); return; }
  if (e.code === 'KeyF' && screen === 'game') act('anchor');
  if (e.code === 'KeyB' && screen === 'game') act('extra');
  if (e.code === 'KeyR' && (screen === 'game' || screen === 'pause' || screen === 'gameover')) startLevel(levelIndex);
  if (e.code === 'KeyP') {
    if (screen === 'game') showScreen('pause');
    else if (screen === 'pause') showScreen('game');
  }
  if (e.code === 'KeyM') toggleMute();
});
function toggleMute() {
  save.muted = !save.muted; persist();
  toast(save.muted ? 'Sound off' : 'Sound on');
}
for (const [id, action] of [['#pad-n', 'N'], ['#pad-e', 'E'], ['#pad-s', 'S'], ['#pad-w', 'W'], ['#pad-up', 'up'], ['#pad-down', 'down']])
  $(id).addEventListener('click', () => act(action));
$('#btn-play').addEventListener('click', () => { sfx.click(); startLevel(Math.min(save.unlocked, LEVELS.length) - 1); });
$('#btn-how').addEventListener('click', () => { sfx.click(); showScreen('how'); });
$('#btn-how-back').addEventListener('click', () => showScreen('menu'));
$('#btn-settings').addEventListener('click', () => { sfx.click(); showScreen('settings'); });
$('#btn-settings-back').addEventListener('click', () => showScreen('menu'));
$('#btn-pause').addEventListener('click', () => showScreen('pause'));
$('#btn-resume').addEventListener('click', () => showScreen('game'));
$('#btn-restage').addEventListener('click', () => startLevel(levelIndex));
$('#btn-quit').addEventListener('click', () => { refreshCards(); showScreen('menu'); });
$('#btn-mute-hud').addEventListener('click', toggleMute);
$('#btn-next').addEventListener('click', () => {
  if (levelIndex + 1 < LEVELS.length) startLevel(levelIndex + 1);
  else { refreshCards(); showScreen('menu'); }
});
$('#btn-replay').addEventListener('click', () => startLevel(levelIndex));
$('#btn-complete-menu').addEventListener('click', () => { refreshCards(); showScreen('menu'); });
$('#btn-retry').addEventListener('click', () => startLevel(levelIndex));
$('#btn-gameover-menu').addEventListener('click', () => { refreshCards(); showScreen('menu'); });
const CHIP_INFO = [
  ['#chip-thermal', 'thermal', '↑ Thermals', '? Thermals',
    (lv) => `Thermals live: ${lv.thermals.length} spiral updrafts lift the kite a layer for free.`,
    'Thermals — sealed until roost 7. Spiral updrafts will lift the kite a layer for free.'],
  ['#chip-twine', 'twine', '✂ Twine', '? Twine',
    (lv, st) => `Twine live: ${st.twine} in hand. Anchor (F) costs ${ANCHOR_COST} and refuses the next push; an extra move (B) costs ${EXTRA_COST}.`,
    'Twine — sealed until roost 8. Spare moves bank as twine to anchor against wind or buy a move.'],
  ['#chip-gust', 'gust', '≋ Gusts', '? Gusts',
    (lv, st) => `Gusts live: a ${{ N: 'north', E: 'east', S: 'south', W: 'west' }[lv.gust.dir]} gust shoves the kite every ${lv.gust.every} moves — next in ${gustCountdown(lv, st)}.`,
    'Gusts — sealed until roost 9. Telegraphed gusts will shove the kite on a schedule.'],
];
function refreshChips() {
  for (const [id, sys, liveLabel, sealedLabel] of CHIP_INFO) {
    const el = $(id), live = level.systems[sys];
    el.textContent = live ? liveLabel : sealedLabel;
    el.classList.toggle('chip-live', live);
  }
  const anchorBtn = $('#btn-anchor'), extraBtn = $('#btn-extra');
  const twineLive = level.systems.twine;
  anchorBtn.classList.toggle('hidden', !twineLive);
  extraBtn.classList.toggle('hidden', !twineLive);
  if (twineLive && state) {
    anchorBtn.disabled = state.twine < ANCHOR_COST || state.anchored;
    anchorBtn.textContent = state.anchored ? 'Anchored ✓' : `⚓ Anchor · ${ANCHOR_COST} twine (F)`;
    extraBtn.disabled = state.twine < EXTRA_COST;
    extraBtn.textContent = `＋ Extra move · ${EXTRA_COST} twine (B)`;
  }
}
for (const [id, sys, , , liveText, sealedText] of CHIP_INFO)
  $(id).addEventListener('click', () => {
    toast(level.systems[sys] ? liveText(level, state) : sealedText); sfx.click();
  });
$('#btn-anchor').addEventListener('click', () => act('anchor'));
$('#btn-extra').addEventListener('click', () => act('extra'));
$('#set-shake').checked = save.shake;
$('#set-flash').checked = save.flash;
$('#set-volume').value = save.volume;
$('#set-shake').addEventListener('change', (e) => { save.shake = e.target.checked; persist(); });
$('#set-flash').addEventListener('change', (e) => { save.flash = e.target.checked; persist(); });
$('#set-volume').addEventListener('input', (e) => { save.volume = +e.target.value; persist(); });

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  // Portrait: pull back so the whole roof grid stays in frame.
  const a = innerWidth / innerHeight;
  camera.fov = a < 0.6 ? 78 : a < 1 ? 64 : 46;
  camera.updateProjectionMatrix();
  camBase.copy(CAM_HOME).multiplyScalar(a < 0.6 ? 1.82 : a < 1 ? 1.6 : a < 1.5 ? 1.18 : 1);
  camera.position.copy(camBase);
});
dispatchEvent(new Event('resize'));

// ---------- loop ----------
const clock = new THREE.Clock();
let elapsed = 0;
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  if (animating && animFrom && animTo) {
    animT += dt / 0.3;
    const t = Math.min(1, animT);
    const e = 1 - Math.pow(1 - t, 3);
    kite.position.lerpVectors(animFrom, animTo, e);
    kite.position.y += Math.sin(t * Math.PI) * 0.22;
    kite.rotation.z = Math.sin(t * Math.PI) * (animTo.x - animFrom.x) * -0.22;
    kite.rotation.x = Math.sin(t * Math.PI) * (animTo.z - animFrom.z) * 0.22;
    if (t >= 1) { animating = false; kite.position.copy(animTo); kite.rotation.set(0, 0, 0); }
  } else if (screen === 'menu' || screen === 'how' || screen === 'settings') {
    // Menu showpiece: the kite drifts a slow circuit over the roofs.
    const a = elapsed * 0.16;
    kite.position.set(3.1 + Math.cos(a) * 3.4, 4.9 + Math.sin(elapsed * 0.9) * 0.35, Math.sin(a) * 2.8);
    kite.rotation.z = Math.sin(elapsed * 1.3) * 0.24;
    kite.rotation.y = -a + Math.PI / 2;
  } else if (state) {
    kite.position.y = layerY(state.layer) + Math.sin(elapsed * 2.1) * 0.05;
    kite.rotation.z = Math.sin(elapsed * 1.7) * 0.07;
    kite.rotation.y *= 0.9;
  }
  kite.userData.tail.rotation.x = Math.sin(elapsed * 2.6) * 0.16;
  kite.userData.tail.rotation.z = Math.cos(elapsed * 2.2) * 0.13;
  blob.position.set(kite.position.x, 2.56, kite.position.z);
  const blobScale = Math.max(0.45, 1.25 - (kite.position.y - 3) * 0.22);
  blob.scale.setScalar(blobScale);
  ribbonMeshes.forEach((r, i) => {
    if (!r.visible) return;
    r.rotation.y = Math.sin(elapsed * 1.6 + i * 1.7) * 0.65;
    r.position.y = layerY(level.ribbons[i].layer) + Math.sin(elapsed * 2 + i * 2) * 0.09;
  });
  for (const s of streamerMeshes) {
    if (s.vane) s.mesh.rotation.y = Math.sin(elapsed * 0.7 + s.phase) * 0.6;
    else { s.mesh.rotation.x = Math.sin(elapsed * 6 + s.phase) * 0.55; s.mesh.rotation.z = Math.cos(elapsed * 5 + s.phase) * 0.3; }
  }
  for (const t of thermalMeshes) {
    t.helix.rotation.y = elapsed * 2.4 + t.phase;
    t.arrowUp.position.y = 2.65 + Math.sin(elapsed * 2.6 + t.phase) * 0.12;
  }
  for (const p of smokePuffs) {
    p.mesh.position.y = p.base + Math.sin(elapsed * 1.4 + p.phase) * 0.08;
    p.mesh.position.x = Math.sin(elapsed * 0.9 + p.phase) * 0.09;
  }
  for (const c of cloths) c.mesh.rotation.y = Math.sin(elapsed * 1.8 + c.phase) * 0.4;
  pigeons.forEach((p, i) => { p.rotation.y += Math.sin(elapsed * 0.8 + i * 2.4) * 0.0016; });
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.v.y -= 3.2 * dt;
    p.m.position.addScaledVector(p.v, dt);
    p.m.material.opacity = Math.max(0, p.life / 0.9);
    if (p.life <= 0) { scene.remove(p.m); particles.splice(i, 1); }
  }
  trauma = Math.max(0, trauma - dt * 1.6);
  const shake = save.shake ? 0 : trauma * trauma * 0.35;
  camera.position.copy(camBase);
  if (shake > 0.001) {
    camera.position.x += Math.sin(elapsed * 47) * shake;
    camera.position.y += Math.cos(elapsed * 53) * shake;
  }
  camera.lookAt(0, 1.6, -0.6);
  renderer.render(scene, camera);
}

// ---------- boot ----------
buildStage(LEVELS[0]);
state = createState(LEVELS[0], { twine: save.twine });
refreshCards(); refreshHUD();
const startParam = parseInt(params.get('level') || '', 10);
if (startParam >= 1 && startParam <= LEVELS.length) startLevel(startParam - 1);
else showScreen('menu');
animate();

window.__kitewright = {
  version: VERSION,
  state: () => state && ({ ...state, lastEvents: undefined }),
  level: () => levelIndex + 1,
  act, startLevel,
  animating: () => animating,
  screen: () => screen,
};
