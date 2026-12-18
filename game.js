// The Kitewright's Roost v1.0.0 — 3D dawn-rooftop kite puzzle.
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
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
$('#canvas-wrap').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xf2c491, 46, 115);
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
      vec3 d = normalize(vP);
      float t = clamp(d.y*1.7+0.22, 0.0, 1.0);
      vec3 horizon = vec3(1.0,0.72,0.45); vec3 mid = vec3(0.95,0.55,0.42);
      vec3 zenith = vec3(0.30,0.45,0.62);
      vec3 c = mix(horizon, mid, smoothstep(0.0,0.42,t));
      c = mix(c, zenith, smoothstep(0.42,1.0,t));
      float sunAmt = pow(max(dot(d, normalize(vec3(-0.42,0.16,-1.0))), 0.0), 18.0);
      c += vec3(1.0,0.62,0.30) * sunAmt * 0.55;
      float band = smoothstep(0.02,0.10,d.y) * smoothstep(0.30,0.12,d.y);
      c += vec3(0.10,0.03,0.0) * band;
      gl_FragColor = vec4(c,1.0); }`,
  }));
scene.add(sky);

const hemi = new THREE.HemisphereLight(0xffe3c0, 0x7a4a38, 0.82);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd9a3, 2.75);
sun.position.set(-14, 16, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -14; sun.shadow.camera.right = 14;
sun.shadow.camera.top = 14; sun.shadow.camera.bottom = -14;
scene.add(sun);
const fill = new THREE.DirectionalLight(0xbcd2e8, 0.55);
fill.position.set(12, 8, -10);
scene.add(fill);
// Coral dawn rim from behind the clock tower — silhouettes pop.
const rim = new THREE.DirectionalLight(0xff9a66, 1.05);
rim.position.set(-18, 7, -16);
scene.add(rim);
// Sun disc low in the east.
const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(3.2, 32),
  new THREE.MeshBasicMaterial({ color: 0xffe9b8, fog: false }));
sunDisc.position.set(-23, 10.5, -56); sunDisc.lookAt(0, 4, 0);
scene.add(sunDisc);
for (const [rIn, rOut, op] of [[3.4, 4.6, 0.30], [4.8, 6.8, 0.16], [7.2, 10.5, 0.08]]) {
  const halo = new THREE.Mesh(new THREE.RingGeometry(rIn, rOut, 40),
    new THREE.MeshBasicMaterial({ color: 0xffcf8f, transparent: true, opacity: op, fog: false, side: THREE.DoubleSide, depthWrite: false }));
  halo.position.copy(sunDisc.position); halo.lookAt(0, 4, 0); scene.add(halo);
}
// Dawn clouds: authored flat-bottomed puff clusters drifting east.
const clouds = [];
const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffe8d2, roughness: 1, flatShading: true, emissive: 0xcc7a4a, emissiveIntensity: 0.18 });
const cloudMat2 = new THREE.MeshStandardMaterial({ color: 0xf7c9a8, roughness: 1, flatShading: true, emissive: 0xb45a3a, emissiveIntensity: 0.15 });
for (let i = 0; i < 9; i++) {
  const cl = new THREE.Group();
  const n = 3 + Math.floor(hash(i, 41) * 3);
  for (let j = 0; j < n; j++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(1.1 + hash(i * 7, j) * 1.3, 8, 6), j % 2 ? cloudMat2 : cloudMat);
    puff.scale.y = 0.42;
    puff.position.set(j * 1.55 - n * 0.75, hash(j, i) * 0.35, hash(i, j + 3) * 0.8);
    cl.add(puff);
  }
  cl.position.set(-42 + hash(i, 43) * 84, 13 + hash(i, 47) * 9, -44 - hash(i, 53) * 18);
  scene.add(cl); clouds.push({ g: cl, speed: 0.14 + hash(i, 59) * 0.2 });
}
// Dawn birds: little slate chevrons flapping across the sky.
const birds = [];
const birdMat = new THREE.MeshBasicMaterial({ color: 0x3d4a5a, side: THREE.DoubleSide });
for (let i = 0; i < 7; i++) {
  const b = new THREE.Group();
  const wingGeo = new THREE.PlaneGeometry(0.62, 0.16);
  const wl = new THREE.Mesh(wingGeo, birdMat); wl.position.x = -0.3;
  const wr = new THREE.Mesh(wingGeo, birdMat); wr.position.x = 0.3;
  const pl = new THREE.Group(); pl.add(wl); const pr = new THREE.Group(); pr.add(wr);
  b.add(pl, pr);
  b.position.set(-30 + i * 4.5, 12.5 + hash(i, 61) * 3.5, -34 - hash(i, 67) * 8);
  scene.add(b); birds.push({ g: b, pl, pr, phase: i * 1.35 });
}

// Procedural canvas textures (M5): roof tiles, plaster, brick, wood,
// cobbled streets — near-white bases tinted by material colour.
function makeTex(size, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const speckle = (g, s, n, cols, aMax = 0.16) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[i % cols.length];
    g.globalAlpha = 0.05 + hash(i, s) * aMax;
    g.fillRect(hash(i, 3) * s, hash(5, i) * s, 2 + hash(i, 7) * 7, 2 + hash(i, 11) * 5);
  }
  g.globalAlpha = 1;
};
const plasterTex = makeTex(256, (g, s) => {
  g.fillStyle = '#fbf4e2'; g.fillRect(0, 0, s, s);
  speckle(g, s, 900, ['#d8bd8e', '#fffaf0', '#c8a878']);
  g.strokeStyle = 'rgba(150,110,70,0.20)'; g.lineWidth = 1.4;
  for (let i = 0; i < 7; i++) { // hairline cracks
    g.beginPath(); let x = hash(i, 13) * s, y = hash(i, 17) * s; g.moveTo(x, y);
    for (let j = 0; j < 5; j++) { x += (hash(i, j) - 0.5) * 34; y += 14 + hash(j, i) * 18; g.lineTo(x, y); }
    g.stroke();
  }
  g.fillStyle = 'rgba(120,80,45,0.13)'; g.fillRect(0, s - 26, s, 26); // grime at the foot
}, 1, 2);
const tileTex = (base, dark, lite) => makeTex(256, (g, s) => {
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  const rowH = 32, colW = 32;
  for (let r = 0; r < s / rowH; r++) for (let cix = -1; cix < s / colW + 1; cix++) {
    const x = cix * colW + (r % 2 ? colW / 2 : 0), y = r * rowH;
    const v = hash(r * 9, cix * 5);
    g.fillStyle = v < 0.33 ? dark : v < 0.72 ? base : lite;
    g.beginPath(); g.arc(x + colW / 2, y + rowH, colW / 2, Math.PI, 0); g.fill();
    g.strokeStyle = 'rgba(40,18,8,0.35)'; g.lineWidth = 2;
    g.beginPath(); g.arc(x + colW / 2, y + rowH, colW / 2 - 1, Math.PI, 0); g.stroke();
    g.fillStyle = 'rgba(255,235,200,0.20)';
    g.fillRect(x + colW / 2 - 3, y + 5, 5, rowH - 9);
  }
  speckle(g, s, 260, ['#5a2c14', '#ffe0b8'], 0.10);
}, 3, 2);
const terraTex = tileTex('#b85c3a', '#93452a', '#c97e56');
const slateTex = tileTex('#4a5a6a', '#39485a', '#5f7488');
const brickTex = makeTex(256, (g, s) => {
  g.fillStyle = '#e6d3b8'; g.fillRect(0, 0, s, s);
  const bh = 26, bw = 62;
  for (let r = 0; r < s / bh; r++) for (let cix = -1; cix < s / bw + 1; cix++) {
    const x = cix * bw + (r % 2 ? bw / 2 : 0), y = r * bh, v = hash(r, cix * 3);
    g.fillStyle = ['#9c4a34', '#a85538', '#8f4230', '#b06040'][Math.floor(v * 4)];
    g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
    g.fillStyle = 'rgba(255,220,180,0.16)'; g.fillRect(x + 2, y + 2, bw - 4, 4);
  }
  speckle(g, s, 300, ['#5a2c1c', '#ffd9b0'], 0.12);
}, 1.4, 2.2);
const woodTex = makeTex(256, (g, s) => {
  g.fillStyle = '#8a6038'; g.fillRect(0, 0, s, s);
  for (let p = 0; p < 4; p++) {
    g.fillStyle = ['#7a5230', '#96683e', '#845a34', '#7f5836'][p];
    g.fillRect(0, p * 64, s, 62);
    g.strokeStyle = 'rgba(50,30,12,0.5)'; g.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      g.beginPath(); const y = p * 64 + 8 + i * 10;
      g.moveTo(0, y); g.bezierCurveTo(s * 0.3, y + 3, s * 0.7, y - 3, s, y + 1); g.stroke();
    }
  }
}, 1, 1);
const streetTex = makeTex(512, (g, s) => {
  g.fillStyle = '#c8a878'; g.fillRect(0, 0, s, s);
  speckle(g, s, 1600, ['#a8825a', '#e0c090', '#96754e'], 0.14);
  g.strokeStyle = 'rgba(110,78,46,0.30)'; g.lineWidth = 17; // dawn streets
  for (const p of [0.22, 0.55, 0.84]) {
    g.beginPath(); g.moveTo(0, s * p); g.lineTo(s, s * p + 30); g.stroke();
    g.beginPath(); g.moveTo(s * p, 0); g.lineTo(s * p - 24, s); g.stroke();
  }
  g.strokeStyle = 'rgba(255,240,210,0.35)'; g.lineWidth = 2; g.setLineDash([16, 14]);
  for (const p of [0.22, 0.55, 0.84]) {
    g.beginPath(); g.moveTo(0, s * p); g.lineTo(s, s * p + 30); g.stroke();
  }
  g.setLineDash([]);
}, 9, 9);
const MAT = {
  cream: new THREE.MeshStandardMaterial({ color: 0xf3e3c2, map: plasterTex, roughness: 0.92 }),
  plaster2: new THREE.MeshStandardMaterial({ color: 0xe8cf9f, map: plasterTex, roughness: 0.92 }),
  plaster3: new THREE.MeshStandardMaterial({ color: 0xf7ecd4, map: plasterTex, roughness: 0.92 }),
  terra: new THREE.MeshStandardMaterial({ color: 0xf0d4bc, map: terraTex, roughness: 0.85, flatShading: true }),
  terra2: new THREE.MeshStandardMaterial({ color: 0xd8ac8c, map: terraTex, roughness: 0.85, flatShading: true }),
  slate: new THREE.MeshStandardMaterial({ color: 0xaec2d4, map: slateTex, roughness: 0.8, flatShading: true }),
  slate2: new THREE.MeshStandardMaterial({ color: 0xc2d2e0, map: slateTex, roughness: 0.8, flatShading: true }),
  brass: new THREE.MeshStandardMaterial({ color: 0xc9973a, roughness: 0.32, metalness: 0.78 }),
  brick: new THREE.MeshStandardMaterial({ color: 0xf0d8c8, map: brickTex, roughness: 0.95 }),
  wood: new THREE.MeshStandardMaterial({ color: 0xd8b898, map: woodTex, roughness: 0.9 }),
  coral: new THREE.MeshStandardMaterial({ color: 0xe85d4a, roughness: 0.6, side: THREE.DoubleSide }),
  kiteCream: new THREE.MeshStandardMaterial({ color: 0xfdf3d8, roughness: 0.6, side: THREE.DoubleSide }),
  gold: new THREE.MeshStandardMaterial({ color: 0xe9a820, roughness: 0.3, metalness: 0.6, emissive: 0x8a5a00, emissiveIntensity: 0.55 }),
  window: new THREE.MeshStandardMaterial({ color: 0xffca7a, emissive: 0xff9d3c, emissiveIntensity: 0.9 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x5f7350, roughness: 1, flatShading: true }),
  leafFar: new THREE.MeshStandardMaterial({ color: 0x7d8f74, roughness: 1, flatShading: true }),
  stone: new THREE.MeshStandardMaterial({ color: 0xd8c8a8, map: plasterTex, roughness: 0.95 }),
};
const cellX = (x) => (x - (W - 1) / 2) * 1.62;
const cellZ = (y) => (y - (H - 1) / 2) * 1.62;
const layerY = (l) => 3.05 + l * 1.08;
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
  // Eave trim + brass finial: authored silhouette, not a bare cone.
  g.add(box(1.66, 0.11, 1.66, MAT.wood, 0, top + 0.02, 0));
  if (hash(x + 31, y) < 0.55) {
    const fin = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), MAT.brass);
    fin.position.y = top + 0.83; g.add(fin);
  }
  if (hash(x + 41, y + 3) < 0.34) { // dormer with its own cap + lit window
    const dm = new THREE.Group();
    dm.add(box(0.42, 0.44, 0.34, wallMats[Math.floor(hash(y + 8, x) * 3)], 0, 0, 0));
    const dcap = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.3, 4), MAT.terra2);
    dcap.rotation.y = Math.PI / 4; dcap.position.y = 0.36; dcap.castShadow = true; dm.add(dcap);
    const dwin = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.26), MAT.window);
    dwin.position.set(0, 0.02, 0.18); dm.add(dwin);
    dm.position.set(hash(x, y + 19) < 0.5 ? -0.34 : 0.34, top + 0.34, 0.52);
    g.add(dm);
  }
  // Lit dawn windows on the south face.
  for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
    if (hash(x * 3 + i, y * 7 + j) < 0.4) continue;
    const frame = box(0.3, 0.38, 0.04, MAT.wood, -0.35 + i * 0.7, top - 0.55 - j * 0.72, 0.75);
    g.add(frame);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.3), MAT.window);
    win.position.set(-0.35 + i * 0.7, top - 0.55 - j * 0.72, 0.776);
    g.add(win);
    const mull = box(0.03, 0.3, 0.02, MAT.wood, -0.35 + i * 0.7, top - 0.55 - j * 0.72, 0.782);
    g.add(mull);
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
  for (let wi = 0; wi < 3; wi++) {
    if (hash(i * 3, wi + 71) < 0.35) continue;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.4), MAT.window);
    const off = -0.6 + wi * 0.6;
    win.position.set(bx + Math.cos(b.rotation.y) * off + Math.sin(b.rotation.y) * 1.12,
      bh - 0.7 - (wi % 2) * 0.8,
      bz - Math.sin(b.rotation.y) * off + Math.cos(b.rotation.y) * 1.12);
    win.rotation.y = b.rotation.y;
    world.add(win);
  }
}
const ground = new THREE.Mesh(new THREE.CircleGeometry(78, 44),
  new THREE.MeshStandardMaterial({ color: 0xe8c898, map: streetTex, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -2.25; ground.receiveShadow = true;
world.add(ground);
for (let i = 0; i < 9; i++) {
  const far = i % 2 === 0;
  const hill = new THREE.Mesh(new THREE.ConeGeometry(12 + hash(i, 3) * 9, 7 + hash(i, 5) * 6, 7),
    far ? MAT.leafFar : MAT.leaf);
  const a = -0.15 - i * 0.27;
  const rr = far ? 72 : 58;
  hill.position.set(Math.sin(a) * rr, -1.2, -Math.cos(a) * rr - 8);
  hill.rotation.y = hash(i, 9) * 1.2;
  world.add(hill);
  // Dawn-lit tree speckle on the near hills.
  if (!far) for (let tj = 0; tj < 6; tj++) {
    const tree = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.8, 6), MAT.leaf);
    tree.position.set(hill.position.x + (hash(i, tj + 80) - 0.5) * 9,
      1.2 + hash(tj, i + 84) * 2.6, hill.position.z + 4 + hash(i + 88, tj) * 3);
    world.add(tree);
  }
}
{ // clock tower, north-west backdrop
  const t = new THREE.Group();
  t.add(box(2.4, 11, 2.4, MAT.plaster2, 0, 3.2, 0));
  const spire = new THREE.Mesh(new THREE.ConeGeometry(2.1, 3.6, 4), MAT.slate);
  spire.rotation.y = Math.PI / 4; spire.position.y = 10.4; spire.castShadow = true; t.add(spire);
  t.add(box(2.8, 0.35, 2.8, MAT.stone, 0, 8.55, 0));
  t.add(box(2.8, 0.3, 2.8, MAT.stone, 0, 5.4, 0));
  const faceRim = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.09, 8, 28), MAT.brass);
  faceRim.position.set(0, 7.6, 1.22); t.add(faceRim);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.85, 24), MAT.kiteCream);
  face.position.set(0, 7.6, 1.22); t.add(face);
  for (let ti = 0; ti < 4; ti++) {
    const tick = box(0.08, 0.2, 0.03, MAT.wood,
      Math.sin(ti * Math.PI / 2) * 0.68, 7.6 + Math.cos(ti * Math.PI / 2) * 0.68, 1.25);
    tick.rotation.z = -ti * Math.PI / 2; t.add(tick);
  }
  const bellWin = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.1), MAT.window);
  bellWin.position.set(0, 3.4, 1.22); t.add(bellWin);
  const hand = box(0.09, 0.7, 0.04, MAT.wood, 0, 7.85, 1.26); t.add(hand);
  const hand2 = box(0.55, 0.09, 0.04, MAT.wood, 0.2, 7.6, 1.26); t.add(hand2);
  t.position.set(-16.5, 0, -19); world.add(t);
}
{ // water tower east + pigeon coop west (authored props, off-grid)
  const wt = new THREE.Group();
  for (const [lx, lz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]])
    wt.add(box(0.14, 3.4, 0.14, MAT.wood, lx, 0.4, lz));
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 1.7, 14), MAT.terra2);
  tank.position.y = 2.9; tank.castShadow = true; wt.add(tank);
  for (const by of [2.25, 2.9, 3.55]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.045, 6, 24), MAT.brass);
    band.rotation.x = Math.PI / 2; band.position.y = by; wt.add(band);
  }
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
  coop.add(box(1.9, 0.07, 0.07, MAT.wood, 0, 0.35, 0.72)); // perch bar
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
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.11, 6),
    new THREE.MeshStandardMaterial({ color: 0xe9a820 }));
  beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.11, 0.26); p.add(beak);
  const tailF = box(0.16, 0.03, 0.24,
    new THREE.MeshStandardMaterial({ color: 0x5d7183, roughness: 0.9 }), 0, 0.05, -0.24);
  tailF.rotation.x = -0.35; p.add(tailF);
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
    fog: 0xf2c491, hemiSky: 0xffe3c0, ground: 0xdec39c, sun: 2.75, sunCol: 0xffd9a3,
  },
  'Slatewater Docks': {
    roofs: [MAT.slate, MAT.slate2, MAT.slate, MAT.terra2, MAT.slate2],
    fog: 0xcfd8cc, hemiSky: 0xdfe8dd, ground: 0xc4b490, sun: 2.35, sunCol: 0xffe8c8,
  },
  'Clocktower Heights': {
    roofs: [MAT.slate, MAT.terra2, MAT.slate2, MAT.slate, MAT.terra],
    fog: 0xeebd8d, hemiSky: 0xffd9ae, ground: 0xdbb184, sun: 2.95, sunCol: 0xffcf92,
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
  sun.color.setHex(d.sunCol);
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
  // Stitched border diamond behind the sail — silhouette reads at range.
  const borderMat = new THREE.MeshStandardMaterial({ color: 0x93401f, roughness: 0.7, side: THREE.DoubleSide });
  g.add(tri([[0, 0.70, -0.025], [-0.53, 0.05, -0.025], [0.53, 0.05, -0.025]], borderMat));
  g.add(tri([[0, -0.80, -0.025], [0.53, 0.05, -0.025], [-0.53, 0.05, -0.025]], borderMat));
  // Diamond: coral top, cream bottom, slate side panels.
  g.add(tri([[0, 0.62, 0], [-0.46, 0.05, 0], [0, 0.05, 0.06]], MAT.coral));
  g.add(tri([[0, 0.62, 0], [0, 0.05, 0.06], [0.46, 0.05, 0]], MAT.coral));
  g.add(tri([[0, -0.72, 0], [0, 0.05, 0.06], [-0.46, 0.05, 0]], MAT.kiteCream));
  g.add(tri([[0, -0.72, 0], [0.46, 0.05, 0], [0, 0.05, 0.06]], MAT.kiteCream));
  const spine = box(0.035, 1.42, 0.035, MAT.wood, 0, -0.05, 0.05); g.add(spine);
  const spar = box(0.98, 0.035, 0.035, MAT.wood, 0, 0.05, 0.05); g.add(spar);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), MAT.brass);
  hub.position.set(0, 0.05, 0.09); g.add(hub);
  // Painted sun emblem at the crossing — the kitewright's mark.
  const emblem = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20),
    new THREE.MeshStandardMaterial({ color: 0x3d5a74, roughness: 0.55 }));
  emblem.position.set(0, 0.05, 0.075); g.add(emblem);
  for (let ri = 0; ri < 8; ri++) {
    const ray = box(0.035, 0.13, 0.015, MAT.kiteCream,
      Math.sin(ri * Math.PI / 4) * 0.225, 0.05 + Math.cos(ri * Math.PI / 4) * 0.225, 0.07);
    ray.rotation.z = -ri * Math.PI / 4; g.add(ray);
  }
  const eyeL = new THREE.Mesh(new THREE.CircleGeometry(0.028, 8),
    new THREE.MeshBasicMaterial({ color: 0x3a2a22 }));
  eyeL.position.set(-0.055, 0.09, 0.085); g.add(eyeL);
  const eyeR = eyeL.clone(); eyeR.position.x = 0.055; g.add(eyeR);
  // Ribbon tail with bows.
  const tail = new THREE.Group(); g.add(tail);
  const bowMats = [MAT.coral, MAT.gold, MAT.kiteCream];
  for (let i = 0; i < 6; i++) {
    const bow = new THREE.Group();
    const l = box(0.21, 0.09, 0.02, bowMats[i % 3], -0.11, 0, 0); l.rotation.z = 0.5;
    const r = box(0.21, 0.09, 0.02, bowMats[i % 3], 0.11, 0, 0); r.rotation.z = -0.5;
    bow.add(l, r);
    bow.position.set(0, -0.82 - i * 0.21, -0.03 - i * 0.02);
    tail.add(bow);
  }
  g.userData.tail = tail;
  return g;
}
const kite = buildKite(); kite.scale.setScalar(1.52); scene.add(kite);
// Warm halo sprite so the hero pops against slate roofs.
const haloTex = makeTex(128, (g, s) => {
  const grad = g.createRadialGradient(s/2, s/2, 4, s/2, s/2, s/2);
  grad.addColorStop(0, 'rgba(255,205,130,0.85)');
  grad.addColorStop(0.45, 'rgba(255,170,100,0.32)');
  grad.addColorStop(1, 'rgba(255,150,90,0)');
  g.fillStyle = grad; g.fillRect(0, 0, s, s);
});
const kiteHalo = new THREE.Sprite(new THREE.SpriteMaterial({
  map: haloTex, transparent: true, opacity: 0.55, depthWrite: false }));
kiteHalo.scale.setScalar(3.1); scene.add(kiteHalo);
// Twine string from kite down to its roof anchor, with a gentle sag.
const stringGeo = new THREE.BufferGeometry();
stringGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
const kiteString = new THREE.Line(stringGeo,
  new THREE.LineBasicMaterial({ color: 0x6a4a2c, transparent: true, opacity: 0.75 }));
scene.add(kiteString);
const blob = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20),
  new THREE.MeshBasicMaterial({ color: 0x4a2410, transparent: true, opacity: 0.32, depthWrite: false }));
blob.rotation.x = -Math.PI / 2; scene.add(blob);

// Particles (ribbon sparkle / win burst).
const particles = [];
const particleGeo = new THREE.PlaneGeometry(0.17, 0.11);
const PENNANT_COLS = [0xe85d4a, 0xe9a820, 0xfdf3d8, 0x5d84a6];
function burst(pos, color, n = 22) {
  if (save.flash) n = Math.min(n, 8);
  for (let i = 0; i < n; i++) {
    const col = i % 3 === 0 ? color : PENNANT_COLS[i % PENNANT_COLS.length];
    const m = new THREE.Mesh(particleGeo,
      new THREE.MeshBasicMaterial({ color: col, transparent: true, side: THREE.DoubleSide }));
    m.position.copy(pos);
    m.rotation.set(hash(i, 3) * 3, hash(i, 5) * 3, hash(i, 7) * 3);
    const a = (i / n) * Math.PI * 2, sp = 1.3 + (i % 5) * 0.4;
    particles.push({ m, v: new THREE.Vector3(Math.cos(a) * sp, 1.9 + (i % 3) * 0.55, Math.sin(a) * sp),
      life: 1.05, spin: 4 + (i % 4) * 2.2 });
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
    g.add(box(0.68, 0.15, 0.68, MAT.stone, 0, hgt + 0.07, 0));
    g.add(box(0.6, 0.1, 0.6, MAT.brick, 0, 0.16, 0)); // plinth
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.42, 12), MAT.terra2);
    pot.position.y = hgt + 0.35; pot.castShadow = true; g.add(pot);
    const potRim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 6, 14), MAT.stone);
    potRim.rotation.x = Math.PI / 2; potRim.position.y = hgt + 0.56; g.add(potRim);
    const contact = new THREE.Mesh(new THREE.CircleGeometry(0.55, 18),
      new THREE.MeshBasicMaterial({ color: 0x4a2410, transparent: true, opacity: 0.22, depthWrite: false }));
    contact.rotation.x = -Math.PI / 2; contact.position.y = 0.03; g.add(contact);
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
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.26 + i * 0.055, 10, 8),
        new THREE.MeshStandardMaterial({ color: i < 2 ? 0x9aa2a8 : 0xd8dde0, transparent: true,
          opacity: 0.62 - i * 0.045, roughness: 1, emissive: 0x8a5a3a, emissiveIntensity: 0.12 }));
      puff.position.y = i * 0.34;
      g.add(puff); smokePuffs.push({ mesh: puff, base: i * 0.34, phase: i * 0.9 + s.x });
    }
    g.position.set(cellX(s.x), layerY(s.layer) - 0.5, cellZ(s.y));
    stageGroup.add(g);
  }
  const dirAngle = { N: Math.PI, E: Math.PI / 2, S: 0, W: -Math.PI / 2 };
  for (const w of level.wind) {
    const g = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.1, 24),
      new THREE.MeshStandardMaterial({ color: 0x4f7ba3, roughness: 0.45, emissive: 0x1c3a55, emissiveIntensity: 0.35 }));
    disc.receiveShadow = true; g.add(disc);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.055, 8, 28), MAT.brass);
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.05; g.add(rim);
    streamerMeshes.push({ mesh: rim, pulse: true, phase: w.x * 1.3 + w.y });
    const shaft = box(0.3, 0.13, 0.68, MAT.kiteCream, 0, 0.13, 0.0); g.add(shaft);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.62, 4),
      new THREE.MeshStandardMaterial({ color: 0xe85d4a, roughness: 0.5, flatShading: true, emissive: 0x7a2415, emissiveIntensity: 0.4 }));
    head.rotation.x = Math.PI / 2; head.rotation.y = Math.PI / 4;
    head.position.set(0, 0.13, 0.55); head.castShadow = true; g.add(head);
    // Streamer ribbons showing the push direction.
    for (let i = 0; i < 3; i++) {
      const rib = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.95),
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
    const arrowUp = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.78, 4), MAT.gold);
    arrowUp.rotation.y = Math.PI / 4; arrowUp.position.y = 3.05; arrowUp.castShadow = true;
    g.add(arrowUp);
    const shaftUp = box(0.2, 0.5, 0.2, MAT.gold, 0, 2.55, 0); g.add(shaftUp);
    const tHalo = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.04, 8, 26),
      new THREE.MeshBasicMaterial({ color: 0xffd9a3, transparent: true, opacity: 0.8 }));
    tHalo.rotation.x = Math.PI / 2; tHalo.position.y = 2.2; g.add(tHalo);
    g.position.set(cellX(t.x), 2.52, cellZ(t.y));
    stageGroup.add(g); thermalMeshes.push({ helix, arrowUp, shaftUp, tHalo, phase: t.x * 1.7 + t.y });
  }
  level.ribbons.forEach((r) => {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.07, 10, 24), MAT.gold);
    ring.castShadow = true; g.add(ring);
    const cross = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.055, 10, 24), MAT.gold);
    cross.rotation.y = Math.PI / 2; cross.castShadow = true; g.add(cross);
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), MAT.coral);
    g.add(heart);
    for (let ri = 0; ri < 8; ri++) { // sun rays around the ring
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24, 5), MAT.gold);
      const ra = ri * Math.PI / 4;
      ray.position.set(Math.cos(ra) * 0.46, Math.sin(ra) * 0.46, 0);
      ray.rotation.z = ra - Math.PI / 2; g.add(ray);
    }
    const rHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: haloTex, transparent: true, opacity: 0.5, depthWrite: false }));
    rHalo.scale.setScalar(1.7); g.add(rHalo);
    for (let i = 0; i < 2; i++) {
      const tailR = box(0.11, 0.42, 0.02, MAT.gold, -0.12 + i * 0.24, -0.45, 0);
      tailR.rotation.z = (i ? -1 : 1) * 0.35; g.add(tailR);
    }
    // Layer pips on a brass stem under the ribbon: height reads at a glance.
    const stem = box(0.045, 0.55, 0.045, MAT.brass, 0, -0.72, 0); g.add(stem);
    for (let i = 0; i <= r.layer; i++) {
      const pip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), MAT.gold);
      pip.position.set(-0.24 + i * 0.24, -1.05, 0); g.add(pip);
      const pipRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 14), MAT.brass);
      pipRing.position.copy(pip.position); g.add(pipRing);
    }
    g.scale.setScalar(1.22);
    g.position.set(cellX(r.x), layerY(r.layer), cellZ(r.y));
    stageGroup.add(g); ribbonMeshes.push(g);
  });
  { // brass roost perch
    const g = new THREE.Group();
    g.add(box(0.14, 1.15, 0.14, MAT.wood, 0, -0.55, 0));
    g.add(box(0.7, 0.09, 0.09, MAT.wood, 0, -0.95, 0)); // cross brace
    const nest = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.13, 8, 20), MAT.wood);
    nest.rotation.x = Math.PI / 2; nest.position.y = -0.1; nest.castShadow = true; g.add(nest);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.085, 10, 28), MAT.brass);
    ring.rotation.x = Math.PI / 2; ring.castShadow = true; g.add(ring);
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.3, 10), MAT.gold);
    bell.position.y = 0.36; g.add(bell);
    const flagPole = box(0.04, 1.0, 0.04, MAT.brass, 0.48, 0.45, 0); g.add(flagPole);
    const flagGeo = new THREE.BufferGeometry();
    flagGeo.setAttribute('position', new THREE.Float32BufferAttribute(
      [0, 0.22, 0, 0, -0.22, 0, 0.62, 0, 0], 3));
    flagGeo.computeVertexNormals();
    const flag = new THREE.Mesh(flagGeo, MAT.coral);
    flag.position.set(0.5, 0.78, 0); flag.castShadow = true; g.add(flag);
    streamerMeshes.push({ mesh: flag, flag: true, phase: level.perch.x });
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
  toastTimer = setTimeout(() => { el.className = 'toast'; }, 4400);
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
const camLook = new THREE.Vector3(-2.5, 2.3, -0.6);
const _lookMenu = new THREE.Vector3(-2.5, 2.3, -0.6);
const camPos = new THREE.Vector3(0, 10.4, 18.1);
const _camDesired = new THREE.Vector3();
const _lookGame = new THREE.Vector3(0, 1.6, -0.6);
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
    const a = elapsed * 0.16 + 2.2;
    kite.position.set(3.7 + Math.cos(a) * 2.2, 5.6 + Math.sin(elapsed * 0.9) * 0.35, Math.sin(a) * 2.3);
    kite.rotation.z = Math.sin(elapsed * 1.3) * 0.24;
    kite.rotation.y = -a + Math.PI / 2;
  } else if (state) {
    kite.position.y = layerY(state.layer) + Math.sin(elapsed * 2.1) * 0.05;
    kite.rotation.z = Math.sin(elapsed * 1.7) * 0.07;
    kite.rotation.y *= 0.9;
  }
  kite.userData.tail.rotation.x = Math.sin(elapsed * 2.6) * 0.16;
  kite.userData.tail.rotation.z = Math.cos(elapsed * 2.2) * 0.13;
  kiteHalo.position.copy(kite.position);
  kiteHalo.material.opacity = 0.42 + Math.sin(elapsed * 2.3) * 0.1;
  { // twine string with sag to the roof anchor under the kite
    const pos = stringGeo.attributes.position.array;
    const ax = kite.position.x, az = kite.position.z;
    pos[0] = ax; pos[1] = kite.position.y - 0.9; pos[2] = az;
    pos[3] = ax + Math.sin(elapsed * 1.8) * 0.22;
    pos[4] = (kite.position.y + 2.56) / 2; pos[5] = az + 0.18;
    pos[6] = ax; pos[7] = 2.56; pos[8] = az;
    stringGeo.attributes.position.needsUpdate = true;
  }
  for (const c of clouds) {
    c.g.position.x += c.speed * dt;
    if (c.g.position.x > 52) c.g.position.x = -52;
  }
  for (const b of birds) {
    b.g.position.x += dt * 1.15;
    b.g.position.y += Math.sin(elapsed * 2 + b.phase) * dt * 0.35;
    if (b.g.position.x > 38) b.g.position.x = -38;
    const flap = Math.sin(elapsed * 7 + b.phase) * 0.55;
    b.pl.rotation.z = flap; b.pr.rotation.z = -flap;
  }
  if (animating && !save.flash && Math.random() < 0.75) {
    // Pennant trail behind the moving kite (visual only).
    const m = new THREE.Mesh(particleGeo, new THREE.MeshBasicMaterial({
      color: PENNANT_COLS[Math.floor(Math.random() * 4)], transparent: true, side: THREE.DoubleSide }));
    m.position.copy(kite.position); m.position.y -= 0.7;
    particles.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 0.5, -0.25, (Math.random() - 0.5) * 0.5),
      life: 0.55, spin: 6 });
    scene.add(m);
  }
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
    else if (s.pulse) s.mesh.scale.setScalar(1 + Math.sin(elapsed * 3.2 + s.phase) * 0.05);
    else if (s.flag) { s.mesh.rotation.y = Math.sin(elapsed * 3.4 + s.phase) * 0.45; s.mesh.rotation.z = Math.sin(elapsed * 5 + s.phase) * 0.12; }
    else { s.mesh.rotation.x = Math.sin(elapsed * 6 + s.phase) * 0.55; s.mesh.rotation.z = Math.cos(elapsed * 5 + s.phase) * 0.3; }
  }
  for (const t of thermalMeshes) {
    t.helix.rotation.y = elapsed * 2.4 + t.phase;
    const bob = Math.sin(elapsed * 2.6 + t.phase) * 0.14;
    t.arrowUp.position.y = 3.05 + bob;
    t.shaftUp.position.y = 2.55 + bob;
    t.tHalo.position.y = 2.2 + Math.sin(elapsed * 2.6 + t.phase + 1.2) * 0.3;
    t.tHalo.scale.setScalar(1 + Math.sin(elapsed * 2.6 + t.phase) * 0.16);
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
    p.v.y -= 2.6 * dt;
    p.v.multiplyScalar(1 - dt * 0.9);
    p.m.position.addScaledVector(p.v, dt);
    p.m.rotation.x += dt * p.spin; p.m.rotation.z += dt * p.spin * 0.7;
    p.m.material.opacity = Math.max(0, Math.min(1, p.life / 0.55));
    if (p.life <= 0) { scene.remove(p.m); particles.splice(i, 1); }
  }
  trauma = Math.max(0, trauma - dt * 1.6);
  const shake = save.shake ? 0 : trauma * trauma * 0.35;
  const inMenu = screen === 'menu' || screen === 'how' || screen === 'settings';
  _camDesired.copy(camBase);
  if (inMenu) { _camDesired.y -= 3.1; _camDesired.z += 2.6; }
  camPos.lerp(_camDesired, 1 - Math.pow(0.0018, dt));
  camera.position.copy(camPos);
  if (shake > 0.001) {
    camera.position.x += Math.sin(elapsed * 47) * shake;
    camera.position.y += Math.cos(elapsed * 53) * shake;
  }
  const lookTarget = (screen === 'menu' || screen === 'how' || screen === 'settings')
    ? _lookMenu : _lookGame;
  camLook.lerp(lookTarget, 1 - Math.pow(0.0018, dt));
  camera.lookAt(camLook);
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
