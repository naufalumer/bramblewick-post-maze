import * as THREE from '../vendor/three.module.min.js';
import { buildLevel, LEVELS, makeRng, solve } from './maze.js';
import { GardenAudio } from './audio.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = Number(params.get('seed') || 20261212);
const CELL = 2;

const THEMES = {
  dawn:   { sky: 0x9fd4f2, fog: 0xcfe8f5, ground: 0x7fbf4d, hedge: 0x3f8f3a, hedgeTop: 0x57b34a, path: 0xf2d492, sun: 0xfff2cf, amb: 0.85 },
  spring: { sky: 0x87c5e8, fog: 0xd6eef7, ground: 0x69b84a, hedge: 0x2f7d33, hedgeTop: 0x46a844, path: 0xeed9a3, sun: 0xfff6da, amb: 0.9 },
  autumn: { sky: 0xf2c184, fog: 0xf7ddba, ground: 0xa8a24a, hedge: 0x7a6a2a, hedgeTop: 0xc07a2e, path: 0xf0d9ae, sun: 0xffe3b0, amb: 0.85 },
  dusk:   { sky: 0x7d7fc4, fog: 0xc4b8e0, ground: 0x4e7d46, hedge: 0x2c5c38, hedgeTop: 0x3f7d4a, path: 0xd9c49a, sun: 0xffd9a8, amb: 0.75 },
  frost:  { sky: 0xbfe0f2, fog: 0xe4f2fa, ground: 0xe8f2f2, hedge: 0x4a7d6b, hedgeTop: 0xdff2ee, path: 0xcfe0e8, sun: 0xffffff, amb: 0.95 },
  night:  { sky: 0x1d2a52, fog: 0x2c3a66, ground: 0x2c5238, hedge: 0x1e4630, hedgeTop: 0x2c5c40, path: 0x9a8a6a, sun: 0xbdd2ff, amb: 0.62 },
};

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 300);
const audio = new GardenAudio();

const sun = new THREE.DirectionalLight(0xfff2cf, 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -26;
sun.shadow.camera.right = 26;
sun.shadow.camera.top = 26;
sun.shadow.camera.bottom = -26;
scene.add(sun, sun.target);
const amb = new THREE.AmbientLight(0xffffff, 0.85);
scene.add(amb);
const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x5d8a3a, 0.55);
scene.add(hemi);

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const mat = (color, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02 });
function ball(r, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), mat(color));
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  return m;
}
function box(w, h, d, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function cyl(rt, rb, h, color, x = 0, y = 0, z = 0, seg = 18) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
function cone(r, h, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 20), mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

// ---- Toy assets, each built as its own little model -----------------------

function makeHedgehog() {
  const g = new THREE.Group();
  const body = ball(0.42, 0x8a5a33, 0, 0.42, 0.08, 1, 0.92, 1.12);
  g.add(body);
  // Spines: a cap of rounded cones over the back.
  const spineMat = mat(0x5d3a1e);
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2;
    const ring = 0.18 + (i % 3) * 0.13;
    const spine = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.34, 8), spineMat);
    spine.position.set(Math.cos(a) * ring, 0.62 + Math.sin(i * 2.7) * 0.14, 0.1 + Math.sin(a) * ring * 0.9);
    spine.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7);
    spine.castShadow = true;
    g.add(spine);
  }
  const face = ball(0.3, 0xf2d3a7, 0, 0.42, -0.34, 0.92, 0.88, 0.9);
  const snout = cone(0.13, 0.3, 0xf7e3bc, 0, 0.36, -0.62);
  snout.rotation.x = -Math.PI / 2;
  const nose = ball(0.07, 0x33231a, 0, 0.38, -0.76);
  g.add(face, snout, nose);
  for (const s of [-1, 1]) {
    g.add(ball(0.055, 0x241a12, s * 0.13, 0.52, -0.58));
    g.add(ball(0.02, 0xffffff, s * 0.15, 0.55, -0.62));
    g.add(ball(0.09, 0xe8a0a0, s * 0.24, 0.38, -0.5, 1, 0.7, 0.5));
    const ear = ball(0.1, 0x8a5a33, s * 0.2, 0.72, -0.22, 1, 1, 0.55);
    g.add(ear);
    const foot = ball(0.13, 0x6b4423, s * 0.2, 0.09, -0.18, 1, 0.55, 1.5);
    foot.name = s < 0 ? 'footL' : 'footR';
    g.add(foot);
  }
  // Postman cap and letter satchel.
  const cap = ball(0.3, 0xc93b3b, 0, 0.66, -0.3, 1, 0.55, 1);
  const brim = cyl(0.3, 0.32, 0.05, 0xa82e2e, 0, 0.62, -0.48);
  brim.scale.z = 0.75;
  const badge = ball(0.06, 0xffd94d, 0, 0.72, -0.56, 1, 1, 0.4);
  const satchel = box(0.42, 0.34, 0.16, 0x7a4a21, 0.44, 0.42, 0.12);
  satchel.rotation.z = -0.12;
  const flap = box(0.44, 0.16, 0.18, 0x96602c, 0.44, 0.56, 0.12);
  const letter = box(0.3, 0.2, 0.03, 0xfffaf0, 0.44, 0.68, 0.12);
  letter.rotation.z = 0.18;
  const stamp = box(0.08, 0.08, 0.04, 0xc93b3b, 0.53, 0.73, 0.12);
  g.add(cap, brim, badge, satchel, flap, letter, stamp);
  return g;
}

function makeSnail() {
  const g = new THREE.Group();
  g.add(ball(0.34, 0xf2c184, 0, 0.2, 0.1, 0.8, 0.55, 1.5));
  const shell = ball(0.36, 0xe86a92, 0, 0.48, 0.28, 0.75, 1, 1);
  const spiral = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.07, 10, 24), mat(0xc94f78));
  spiral.position.set(0.26, 0.48, 0.28);
  spiral.rotation.y = Math.PI / 2;
  const head = ball(0.2, 0xf7d3a1, 0, 0.38, -0.42);
  g.add(shell, spiral, head);
  for (const s of [-1, 1]) {
    const stalk = cyl(0.025, 0.025, 0.34, 0xf2c184, s * 0.09, 0.66, -0.46);
    stalk.rotation.x = -0.25;
    g.add(stalk, ball(0.055, 0x33231a, s * 0.09, 0.84, -0.5));
  }
  return g;
}

function makeMole() {
  const g = new THREE.Group();
  g.add(ball(0.38, 0x5d4a3a, 0, 0.34, 0, 1, 0.9, 1.05));
  g.add(ball(0.24, 0xe8b8c4, 0, 0.36, -0.36, 0.85, 0.75, 0.8));
  g.add(ball(0.08, 0xd97d9a, 0, 0.4, -0.58));
  for (const s of [-1, 1]) {
    g.add(ball(0.05, 0x1d140e, s * 0.12, 0.5, -0.5));
    const paw = ball(0.16, 0xe8b8c4, s * 0.4, 0.16, -0.2, 1.15, 0.5, 1.3);
    g.add(paw);
    const lens = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 8, 20), mat(0x8a5a2b));
    lens.position.set(s * 0.12, 0.5, -0.54);
    g.add(lens);
  }
  const hat = cyl(0.2, 0.24, 0.22, 0x3f7d8a, 0, 0.72, 0);
  const hatBrim = cyl(0.34, 0.36, 0.05, 0x356a75, 0, 0.62, 0);
  g.add(hat, hatBrim);
  return g;
}

function makeOwl() {
  const g = new THREE.Group();
  g.add(ball(0.36, 0x9a6a3d, 0, 0.45, 0, 0.95, 1.15, 0.9));
  g.add(ball(0.26, 0xf2e3c2, 0, 0.38, -0.22, 0.85, 1.05, 0.6));
  for (const s of [-1, 1]) {
    g.add(ball(0.13, 0xffffff, s * 0.14, 0.68, -0.3, 1, 1, 0.45));
    g.add(ball(0.065, 0x241a12, s * 0.14, 0.68, -0.38));
    const tuft = cone(0.09, 0.26, 0x7d552e, s * 0.2, 0.92, 0);
    tuft.rotation.z = -s * 0.35;
    const wing = ball(0.2, 0x7d552e, s * 0.36, 0.45, 0.05, 0.45, 1.15, 0.85);
    g.add(tuft, wing);
    g.add(cyl(0.03, 0.03, 0.16, 0xe8a33d, s * 0.13, 0.02, -0.05));
  }
  const beak = cone(0.08, 0.16, 0xe8a33d, 0, 0.56, -0.4);
  beak.rotation.x = -Math.PI / 2;
  g.add(beak);
  return g;
}

function makeBeetle() {
  const g = new THREE.Group();
  g.add(ball(0.36, 0x4a3a8a, 0, 0.34, 0.05, 1, 0.82, 1.2));
  g.add(ball(0.22, 0x33265e, 0, 0.36, -0.42));
  const stripe = box(0.06, 0.05, 0.72, 0xffd94d, 0, 0.62, 0.05);
  g.add(stripe);
  for (const s of [-1, 1]) {
    g.add(ball(0.07, 0xffffff, s * 0.1, 0.46, -0.58));
    g.add(ball(0.04, 0x1d140e, s * 0.1, 0.46, -0.64));
    const horn = cone(0.06, 0.34, 0x8a6ad9, s * 0.12, 0.62, -0.5);
    horn.rotation.x = -0.8;
    g.add(horn);
    for (let i = 0; i < 3; i++) {
      const leg = cyl(0.035, 0.035, 0.42, 0x33265e, s * 0.42, 0.16, -0.28 + i * 0.3);
      leg.rotation.z = s * 1.05;
      leg.name = `leg${s}${i}`;
      g.add(leg);
    }
  }
  return g;
}

function makeTree(rng, theme) {
  const g = new THREE.Group();
  const trunk = cyl(0.16, 0.26, 1.15, 0x7a4a21, 0, 0.57, 0);
  g.add(trunk);
  const greens = theme === 'autumn' ? [0xd97d2e, 0xc95a2e, 0xe8a33d] : theme === 'frost' ? [0x4a7d6b, 0xdff2ee, 0x5d9480] : [0x3f9a3a, 0x57b34a, 0x2f7d33];
  const n = 3 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) {
    const c = greens[Math.floor(rng() * greens.length)];
    g.add(ball(0.55 + rng() * 0.4, c, (rng() - 0.5) * 0.9, 1.45 + rng() * 0.85, (rng() - 0.5) * 0.9));
  }
  for (let i = 0; i < 5; i++) {
    g.add(ball(0.09, theme === 'autumn' ? 0xffd94d : 0xe84a5a, (rng() - 0.5) * 1.5, 1.3 + rng() * 1.1, (rng() - 0.5) * 1.5));
  }
  return g;
}

function makeMushroom(rng) {
  const g = new THREE.Group();
  const capColor = [0xe84a5a, 0xe8873d, 0x9a5ac9][Math.floor(rng() * 3)];
  g.add(cyl(0.13, 0.19, 0.42, 0xfff3d6, 0, 0.21, 0));
  const cap = ball(0.38, capColor, 0, 0.46, 0, 1, 0.62, 1);
  g.add(cap);
  for (let i = 0; i < 6; i++) {
    const a = rng() * Math.PI * 2;
    g.add(ball(0.055, 0xffffff, Math.cos(a) * 0.22, 0.62 + rng() * 0.08, Math.sin(a) * 0.22, 1, 0.5, 1));
  }
  return g;
}

function makeFlower(rng) {
  const g = new THREE.Group();
  const petal = [0xff8fb3, 0xffd94d, 0xb38ae8, 0xff9a5c, 0xffffff][Math.floor(rng() * 5)];
  g.add(cyl(0.03, 0.04, 0.5, 0x3f8f3a, 0, 0.25, 0));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.add(ball(0.11, petal, Math.cos(a) * 0.15, 0.54, Math.sin(a) * 0.15, 1, 0.45, 1));
  }
  g.add(ball(0.09, 0xffb52e, 0, 0.58, 0));
  const leaf = ball(0.13, 0x57b34a, 0.14, 0.22, 0, 1.4, 0.3, 0.7);
  leaf.rotation.z = -0.5;
  g.add(leaf);
  return g;
}

function makeLantern() {
  const g = new THREE.Group();
  g.add(cyl(0.05, 0.07, 1.5, 0x4a3520, 0, 0.75, 0));
  const cage = box(0.34, 0.42, 0.34, 0x6b4423, 0, 1.68, 0);
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xffd98a, emissive: 0xffb52e, emissiveIntensity: 1.6 }),
  );
  glow.position.y = 1.68;
  const roof = cone(0.34, 0.28, 0xc93b3b, 0, 2.02, 0);
  const light = new THREE.PointLight(0xffc46b, 6, 7, 1.8);
  light.position.y = 1.68;
  g.add(cage, glow, roof, light);
  return g;
}

function makePostboxGate() {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    g.add(cyl(0.14, 0.18, 2.3, 0x8a5a2b, s * 0.85, 1.15, 0));
    g.add(ball(0.2, 0xffd94d, s * 0.85, 2.42, 0));
  }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.13, 12, 28, Math.PI), mat(0xc93b3b));
  arch.position.y = 2.3;
  arch.castShadow = true;
  g.add(arch);
  const boxBody = cyl(0.42, 0.42, 1.15, 0xc93b3b, 0, 0.72, 0.25);
  const dome = ball(0.42, 0xa82e2e, 0, 1.3, 0.25, 1, 0.6, 1);
  const slot = box(0.5, 0.09, 0.06, 0x33231a, 0, 1.12, -0.18);
  const plate = box(0.44, 0.3, 0.05, 0xfffaf0, 0, 0.78, -0.18);
  g.add(boxBody, dome, slot, plate);
  const glow = new THREE.PointLight(0xffd98a, 5, 8, 1.8);
  glow.position.set(0, 1.8, -0.6);
  g.add(glow);
  return g;
}

function makeLetter() {
  const g = new THREE.Group();
  const env = box(0.56, 0.4, 0.06, 0xfffaf0, 0, 0, 0);
  const flapL = box(0.4, 0.05, 0.07, 0xe8d9b8, -0.12, 0.1, 0);
  flapL.rotation.z = -0.55;
  const flapR = box(0.4, 0.05, 0.07, 0xe8d9b8, 0.12, 0.1, 0);
  flapR.rotation.z = 0.55;
  const seal = cyl(0.09, 0.09, 0.05, 0xc93b3b, 0, -0.02, -0.05);
  seal.rotation.x = Math.PI / 2;
  const stamp = box(0.13, 0.15, 0.07, 0x57b34a, 0.18, 0.1, 0);
  g.add(env, flapL, flapR, seal, stamp);
  return g;
}

function makeKey() {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc93d, roughness: 0.3, metalness: 0.65 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 10, 24), gold);
  ring.position.x = -0.28;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.62, 12), gold);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.x = 0.12;
  const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.24, 0.09), gold);
  tooth1.position.set(0.32, -0.14, 0);
  const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.17, 0.09), gold);
  tooth2.position.set(0.44, -0.1, 0);
  g.add(ring, shaft, tooth1, tooth2);
  g.traverse((o) => { o.castShadow = true; });
  return g;
}

function makeDoor() {
  const g = new THREE.Group();
  for (const s of [-1, 1]) g.add(cyl(0.13, 0.17, 2.0, 0x6b4423, s * 0.92, 1.0, 0));
  const panel = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    panel.add(box(0.42, 1.72, 0.14, i % 2 ? 0x9a6a35 : 0x8a5a2b, -0.66 + i * 0.44, 0.92, 0));
  }
  panel.add(box(1.8, 0.2, 0.18, 0x6b4423, 0, 1.55, 0));
  panel.add(box(1.8, 0.2, 0.18, 0x6b4423, 0, 0.32, 0));
  const lock = cyl(0.17, 0.17, 0.12, 0xffc93d, 0, 0.95, -0.14);
  lock.rotation.x = Math.PI / 2;
  panel.add(lock, ball(0.06, 0x33231a, 0, 0.98, -0.22));
  panel.name = 'panel';
  g.add(panel);
  return g;
}

function makePuddle() {
  const g = new THREE.Group();
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(0.78, 28),
    new THREE.MeshStandardMaterial({ color: 0x5cb8e8, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.88 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.045;
  water.receiveShadow = true;
  g.add(water);
  for (let i = 0; i < 3; i++) {
    const ripple = new THREE.Mesh(
      new THREE.TorusGeometry(0.24 + i * 0.2, 0.022, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0xd6f2ff, transparent: true, opacity: 0.65 }),
    );
    ripple.rotation.x = Math.PI / 2;
    ripple.position.y = 0.06;
    ripple.name = `ripple${i}`;
    g.add(ripple);
  }
  return g;
}

function makeThorns(rng) {
  const g = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const x = (rng() - 0.5) * 1.3;
    const z = (rng() - 0.5) * 1.3;
    const stem = cyl(0.04, 0.06, 0.62, 0x4a5c2a, x, 0.3, z);
    stem.rotation.set((rng() - 0.5) * 0.7, 0, (rng() - 0.5) * 0.7);
    g.add(stem);
    g.add(cone(0.09, 0.34, 0x8a8f96, x, 0.66, z));
    if (i % 3 === 0) g.add(ball(0.09, 0xc93b6b, x + 0.12, 0.5, z));
  }
  return g;
}

function makeCloud(rng) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.92 });
  const n = 4 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.9 + rng() * 0.9, 18, 14), m);
    b.position.set(i * 1.05 - n * 0.5, (rng() - 0.5) * 0.5, (rng() - 0.5) * 0.8);
    b.scale.y = 0.62;
    g.add(b);
  }
  return g;
}

function makeWindmill() {
  const g = new THREE.Group();
  g.add(cyl(0.9, 1.35, 4.6, 0xf2e3c2, 0, 2.3, 0));
  g.add(cone(1.25, 1.5, 0xc93b3b, 0, 5.3, 0));
  g.add(box(0.7, 1.15, 0.12, 0x7a4a21, 0, 0.6, -1.12));
  g.add(box(0.55, 0.55, 0.1, 0x9fd4f2, 0, 3.2, -1.0));
  const sails = new THREE.Group();
  sails.name = 'sails';
  sails.position.set(0, 4.35, -1.25);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i / 4) * Math.PI * 2;
    arm.add(box(0.14, 2.5, 0.08, 0x8a5a2b, 0, 1.25, 0));
    arm.add(box(0.85, 1.7, 0.05, 0xfffaf0, 0.48, 1.55, 0));
    sails.add(arm);
  }
  sails.add(ball(0.3, 0xffd94d, 0, 0, -0.1));
  g.add(sails);
  return g;
}

// ---- Game state ------------------------------------------------------------

const $ = (id) => document.getElementById(id);
const state = {
  level: Math.min(LEVELS.length - 1, Math.max(0, Number(params.get('level') || 1) - 1)),
  playing: false,
  finished: false,
  cell: null,
  pos: new THREE.Vector3(),
  from: new THREE.Vector3(),
  to: new THREE.Vector3(),
  moveT: 1,
  moveDur: 0.24,
  facing: 0,
  steps: 0,
  seconds: 0,
  score: 0,
  lettersGot: 0,
  keysHeld: 0,
  explored: new Set(),
  yaw: Math.PI * 0.78,
  pitch: 0.92,
  dist: 17,
  focusOverride: null,
  keysDown: new Set(),
  lastDir: null,
  beetleCooldown: 0,
  slowUntil: 0,
};

let world = null; // current level data + meshes
let player = makeHedgehog();
scene.add(player);
let npcs = [];
let clouds = [];
let windmill = null;
let particles = [];

const cellKey = (c) => `${c.x},${c.y}`;
const worldPos = (c) => new THREE.Vector3((c.x - (world.data.maze.cols - 1) / 2) * CELL, 0, (c.y - (world.data.maze.rows - 1) / 2) * CELL);

function toast(text) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 2400);
  $('status').textContent = text;
}

function burst(pos, color, n = 22) {
  for (let i = 0; i < n; i++) {
    const m = ball(0.07, color, pos.x, pos.y + 0.8, pos.z);
    m.castShadow = false;
    scene.add(m);
    particles.push({
      mesh: m,
      vel: new THREE.Vector3((Math.random() - 0.5) * 3.4, 2.4 + Math.random() * 2.4, (Math.random() - 0.5) * 3.4),
      life: 0.85,
    });
  }
}

function buildWorld(levelIndex) {
  if (world) scene.remove(world.group);
  npcs = [];
  clouds = [];
  particles.forEach((p) => scene.remove(p.mesh));
  particles = [];
  const data = buildLevel(levelIndex, SEED);
  const theme = THEMES[data.spec.theme];
  const rng = makeRng(SEED + levelIndex * 3313);
  const group = new THREE.Group();
  scene.background = new THREE.Color(theme.sky);
  scene.fog = new THREE.Fog(theme.fog, 42, 130);
  sun.color.set(theme.sun);
  amb.intensity = theme.amb;
  const W = data.maze.cols * CELL;
  const H = data.maze.rows * CELL;

  // Ground: big soft lawn, sandy path tiles on every maze cell.
  const lawn = new THREE.Mesh(new THREE.CircleGeometry(Math.max(W, H) * 1.45, 48), mat(theme.ground, 1));
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.y = -0.06;
  lawn.receiveShadow = true;
  group.add(lawn);
  const dummy = new THREE.Object3D();
  const pathTiles = new THREE.InstancedMesh(
    new THREE.BoxGeometry(CELL * 0.94, 0.09, CELL * 0.94),
    mat(theme.path, 1),
    data.maze.cells.length,
  );
  data.maze.cells.forEach((cell, i) => {
    dummy.position.set((cell.x - (data.maze.cols - 1) / 2) * CELL, 0, (cell.y - (data.maze.rows - 1) / 2) * CELL);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pathTiles.setMatrixAt(i, dummy.matrix);
  });
  pathTiles.receiveShadow = true;
  group.add(pathTiles);

  // Hedge walls: rounded toy hedges with leafy bobbles on top, instanced
  // so even the biggest garden stays at a handful of draw calls.
  const wallSpots = [];
  for (const cell of data.maze.cells) {
    const cx = (cell.x - (data.maze.cols - 1) / 2) * CELL;
    const cz = (cell.y - (data.maze.rows - 1) / 2) * CELL;
    if (cell.walls.n) wallSpots.push([cx, cz - CELL / 2, true]);
    if (cell.walls.w) wallSpots.push([cx - CELL / 2, cz, false]);
    if (cell.y === data.maze.rows - 1 && cell.walls.s) wallSpots.push([cx, cz + CELL / 2, true]);
    if (cell.x === data.maze.cols - 1 && cell.walls.e) wallSpots.push([cx + CELL / 2, cz, false]);
  }
  const hedges = new THREE.InstancedMesh(
    new THREE.BoxGeometry(CELL + 0.34, 1.25, 0.42),
    mat(theme.hedge, 0.95),
    wallSpots.length,
  );
  const bobbles = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.3, 14, 10),
    mat(theme.hedgeTop, 0.95),
    wallSpots.length * 3,
  );
  wallSpots.forEach(([x, z, horizontal], i) => {
    dummy.position.set(x, 0.66, z);
    dummy.rotation.set(0, horizontal ? 0 : Math.PI / 2, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    hedges.setMatrixAt(i, dummy.matrix);
    for (let j = -1; j <= 1; j++) {
      dummy.position.set(x + (horizontal ? j * 0.68 : 0), 1.38, z + (horizontal ? 0 : j * 0.68));
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 0.75, 1);
      dummy.updateMatrix();
      bobbles.setMatrixAt(i * 3 + j + 1, dummy.matrix);
    }
  });
  hedges.castShadow = true;
  hedges.receiveShadow = true;
  bobbles.castShadow = true;
  group.add(hedges, bobbles);

  const place = (obj, cell, y = 0) => {
    const p = new THREE.Vector3((cell.x - (data.maze.cols - 1) / 2) * CELL, y, (cell.y - (data.maze.rows - 1) / 2) * CELL);
    obj.position.copy(p);
    group.add(obj);
    return obj;
  };

  // Start burrow and exit postbox gate.
  const burrow = new THREE.Group();
  burrow.add(ball(0.85, 0x8a6a42, 0, 0.28, 0.55, 1.25, 0.62, 1));
  burrow.add(ball(0.42, 0x33231a, 0, 0.34, -0.12, 1, 0.85, 0.5));
  burrow.add(box(0.9, 0.34, 0.08, 0xfffaf0, 0, 1.02, 0.32));
  place(burrow, data.start);
  const gate = makePostboxGate();
  place(gate, data.exit);

  const letterMeshes = data.letters.map((cell) => {
    const m = makeLetter();
    place(m, cell, 0.95);
    return { cell, mesh: m, got: false };
  });
  const keyMeshes = data.keys.map((cell) => {
    const m = makeKey();
    place(m, cell, 0.85);
    return { cell, mesh: m, got: false };
  });
  const doorMeshes = data.doors.map((door) => {
    const m = makeDoor();
    const pa = new THREE.Vector3((door.a.x - (data.maze.cols - 1) / 2) * CELL, 0, (door.a.y - (data.maze.rows - 1) / 2) * CELL);
    const pb = new THREE.Vector3((door.b.x - (data.maze.cols - 1) / 2) * CELL, 0, (door.b.y - (data.maze.rows - 1) / 2) * CELL);
    m.position.copy(pa).add(pb).multiplyScalar(0.5);
    if (door.a.x !== door.b.x) m.rotation.y = Math.PI / 2;
    group.add(m);
    return { door, mesh: m, panel: m.getObjectByName('panel') };
  });
  const puddleMeshes = data.puddles.map((cell) => {
    const m = makePuddle();
    place(m, cell);
    return { cell, mesh: m };
  });
  data.thorns.forEach((cell) => place(makeThorns(rng), cell));

  // Beetles patrol a short lane around their home cell.
  const beetles = data.beetleHomes.map((home) => {
    const mesh = makeBeetle();
    place(mesh, home);
    return { home, cell: home, mesh, target: null, t: rng(), wait: rng() * 1.5, from: null, to: null };
  });

  // Friendly NPCs wait at scenic corners with a bobbing idle.
  const npcMakers = [makeSnail, makeMole, makeOwl];
  const npcCells = [data.maze.at(0, 0), data.maze.at(data.maze.cols - 1, data.maze.rows - 1), data.maze.at(Math.floor(data.maze.cols / 2), 0)];
  npcCells.forEach((cell, i) => {
    if (!cell || cell === data.exit || cell === data.start) return;
    const mesh = npcMakers[i % npcMakers.length]();
    mesh.position.set(
      (cell.x - (data.maze.cols - 1) / 2) * CELL + 0.55,
      i === 2 ? 1.55 : 0,
      (cell.y - (data.maze.rows - 1) / 2) * CELL + 0.55,
    );
    mesh.rotation.y = rng() * Math.PI * 2;
    if (i === 2) {
      const perch = cyl(0.09, 0.13, 1.55, 0x7a4a21, mesh.position.x, 0.77, mesh.position.z);
      group.add(perch);
    }
    group.add(mesh);
    npcs.push({ mesh, baseY: mesh.position.y, phase: rng() * 6 });
  });

  // Garden dressing inside and around the maze.
  for (const cell of data.maze.cells) {
    const cx = (cell.x - (data.maze.cols - 1) / 2) * CELL;
    const cz = (cell.y - (data.maze.rows - 1) / 2) * CELL;
    if (rng() < 0.34) {
      const f = makeFlower(rng);
      f.position.set(cx + (rng() < 0.5 ? -0.78 : 0.78), 0, cz + (rng() < 0.5 ? -0.78 : 0.78));
      group.add(f);
    }
    if (rng() < 0.07) {
      const m = makeMushroom(rng);
      m.position.set(cx - 0.72, 0, cz + 0.72);
      group.add(m);
    }
  }
  const ringR = Math.max(W, H) * 0.72;
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rng() * 0.18;
    const tree = makeTree(rng, data.spec.theme);
    const r = ringR + rng() * 9;
    tree.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    const s = 1.15 + rng() * 1.15;
    tree.scale.setScalar(s);
    group.add(tree);
  }
  for (let i = 0; i < 7; i++) {
    const a = rng() * Math.PI * 2;
    const hill = ball(9 + rng() * 8, theme.ground, Math.cos(a) * (ringR + 26), -4.5, Math.sin(a) * (ringR + 26), 1.5, 0.55, 1);
    hill.castShadow = false;
    group.add(hill);
  }
  windmill = makeWindmill();
  windmill.position.set(-ringR - 7, 0, -ringR * 0.55);
  windmill.rotation.y = 0.7;
  windmill.scale.setScalar(1.5);
  group.add(windmill);
  for (let i = 0; i < 9; i++) {
    const cloud = makeCloud(rng);
    cloud.position.set((rng() - 0.5) * (W + 60), 17 + rng() * 8, (rng() - 0.5) * (H + 60));
    group.add(cloud);
    clouds.push({ mesh: cloud, speed: 0.25 + rng() * 0.4 });
  }
  // Lanterns along the solution path so the way glows a little.
  if (data.solution) {
    data.solution.forEach((cell, i) => {
      if (i % 7 === 3) {
        const lantern = makeLantern();
        lantern.position.set(
          (cell.x - (data.maze.cols - 1) / 2) * CELL - 0.78,
          0,
          (cell.y - (data.maze.rows - 1) / 2) * CELL - 0.78,
        );
        group.add(lantern);
      }
    });
  }
  // Fireflies at night and dusk.
  const fireflies = [];
  if (theme === THEMES.night || theme === THEMES.dusk) {
    for (let i = 0; i < 42; i++) {
      const f = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffe98a }),
      );
      f.position.set((rng() - 0.5) * W, 0.7 + rng() * 1.8, (rng() - 0.5) * H);
      group.add(f);
      fireflies.push({ mesh: f, phase: rng() * 6.28, base: f.position.clone() });
    }
  }

  scene.add(group);
  world = { data, theme, group, letterMeshes, keyMeshes, doorMeshes, puddleMeshes, beetles, fireflies, gate };
  return world;
}

function resetLevel(levelIndex, keepScore = false) {
  state.focusOverride = null;
  buildWorld(levelIndex);
  state.level = levelIndex;
  state.cell = world.data.start;
  state.pos.copy(worldPos(state.cell));
  state.from.copy(state.pos);
  state.to.copy(state.pos);
  state.moveT = 1;
  state.steps = 0;
  state.seconds = 0;
  state.lettersGot = 0;
  state.keysHeld = 0;
  state.finished = false;
  state.explored = new Set([cellKey(state.cell)]);
  exploreAround(state.cell);
  if (!keepScore) state.score = 0;
  player.position.copy(state.pos);
  updateHud();
  drawMinimap();
}

function exploreAround(cell) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const c = world.data.maze.at(cell.x + dx, cell.y + dy);
      if (c) state.explored.add(cellKey(c));
    }
  }
}

function updateHud() {
  $('levelname').textContent = `Level ${state.level + 1} of ${LEVELS.length} · ${world.data.spec.name}`;
  const mins = Math.floor(state.seconds / 60);
  const secs = Math.floor(state.seconds % 60);
  $('time').textContent = `${mins}:${String(secs).padStart(2, '0')}`;
  $('steps').textContent = state.steps;
  $('letters').textContent = `${state.lettersGot}/${world.data.letters.length}`;
  $('keys').textContent = state.keysHeld;
  $('score').textContent = state.score;
  $('objective').textContent = state.lettersGot >= world.data.letters.length
    ? 'All letters gathered. Reach the red postbox gate.'
    : `Collect every letter (${world.data.letters.length - state.lettersGot} to go), then reach the red postbox gate.`;
}

function drawMinimap() {
  const cv = $('minimap');
  const ctx = cv.getContext('2d');
  const { cols, rows } = world.data.maze;
  const s = Math.min(cv.width / cols, cv.height / rows);
  const ox = (cv.width - cols * s) / 2;
  const oy = (cv.height - rows * s) / 2;
  ctx.fillStyle = '#2e4a22';
  ctx.fillRect(0, 0, cv.width, cv.height);
  for (const cell of world.data.maze.cells) {
    if (!state.explored.has(cellKey(cell))) continue;
    const x = ox + cell.x * s;
    const y = oy + cell.y * s;
    ctx.fillStyle = '#f2d492';
    ctx.fillRect(x + 0.5, y + 0.5, s - 1, s - 1);
    ctx.fillStyle = '#2f7d33';
    const t = Math.max(2, s * 0.22);
    if (cell.walls.n) ctx.fillRect(x, y, s, t);
    if (cell.walls.s) ctx.fillRect(x, y + s - t, s, t);
    if (cell.walls.w) ctx.fillRect(x, y, t, s);
    if (cell.walls.e) ctx.fillRect(x + s - t, y, t, s);
  }
  const dot = (cell, color, r = 0.3) => {
    if (!state.explored.has(cellKey(cell))) return;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (cell.x + 0.5) * s, oy + (cell.y + 0.5) * s, s * r, 0, Math.PI * 2);
    ctx.fill();
  };
  world.letterMeshes.forEach((l) => { if (!l.got) dot(l.cell, '#ffffff', 0.34); });
  world.keyMeshes.forEach((k) => { if (!k.got) dot(k.cell, '#ffc93d', 0.32); });
  world.doorMeshes.forEach((d) => { if (!d.door.open) dot(d.door.b, '#8a5a2b', 0.3); });
  dot(world.data.exit, '#c93b3b', 0.42);
  // Player arrow.
  const px = ox + (state.cell.x + 0.5) * s;
  const py = oy + (state.cell.y + 0.5) * s;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(state.facing);
  ctx.fillStyle = '#b3541e';
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.42);
  ctx.lineTo(s * 0.3, s * 0.3);
  ctx.lineTo(-s * 0.3, s * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function doorBetween(a, b) {
  return world.doorMeshes.find((d) =>
    (d.door.a === a && d.door.b === b) || (d.door.a === b && d.door.b === a));
}

function tryMove(dx, dy) {
  if (!state.playing || state.finished || state.moveT < 1) return;
  const cell = state.cell;
  const wall = dy === -1 ? 'n' : dy === 1 ? 's' : dx === 1 ? 'e' : 'w';
  const next = world.data.maze.at(cell.x + dx, cell.y + dy);
  state.facing = Math.atan2(dx, -dy) + Math.PI;
  if (!next || cell.walls[wall]) {
    audio.bump();
    toast('A hedge blocks the way.');
    drawMinimap();
    return;
  }
  const doorEntry = doorBetween(cell, next);
  if (doorEntry && !doorEntry.door.open) {
    if (state.keysHeld > 0) {
      state.keysHeld--;
      doorEntry.door.open = true;
      audio.door();
      toast('The brass key turns. Gate open.');
      burst(doorEntry.mesh.position, 0xffd94d, 16);
      updateHud();
    } else {
      audio.bump();
      toast('Locked garden gate. Find a brass key first.');
      return;
    }
  }
  state.from.copy(state.pos);
  state.cell = next;
  state.to.copy(worldPos(next));
  state.moveT = 0;
  const slowed = world.data.puddles.includes(next) || performance.now() < state.slowUntil;
  state.moveDur = slowed ? 0.46 : 0.24;
  state.steps++;
  audio.stepSound();
  exploreAround(next);
  updateHud();
  drawMinimap();
}

function onArrive() {
  const cell = state.cell;
  for (const l of world.letterMeshes) {
    if (!l.got && l.cell === cell) {
      l.got = true;
      l.mesh.visible = false;
      state.lettersGot++;
      state.score += 150;
      audio.letter();
      burst(state.pos, 0xffffff, 20);
      toast(state.lettersGot >= world.data.letters.length
        ? 'Every letter gathered. To the postbox gate.'
        : `Letter collected. ${world.data.letters.length - state.lettersGot} to go.`);
    }
  }
  for (const k of world.keyMeshes) {
    if (!k.got && k.cell === cell) {
      k.got = true;
      k.mesh.visible = false;
      state.keysHeld++;
      state.score += 100;
      audio.key();
      burst(state.pos, 0xffc93d, 18);
      toast('Brass key picked up.');
    }
  }
  if (world.data.puddles.includes(cell)) {
    audio.splash();
    state.slowUntil = performance.now() + 1400;
    toast('Splash. Puddles slow your paws.');
  }
  if (world.data.thorns.includes(cell)) {
    audio.thorn();
    state.score = Math.max(0, state.score - 40);
    state.seconds += 5;
    toast('Ouch, thorns. Five seconds lost.');
  }
  if (cell === world.data.exit) {
    if (state.lettersGot >= world.data.letters.length) {
      finishLevel();
    } else {
      toast(`The postbox waits for ${world.data.letters.length - state.lettersGot} more letter(s).`);
    }
  }
  updateHud();
  drawMinimap();
}

function finishLevel() {
  state.finished = true;
  const par = (world.data.solution ? world.data.solution.length : 40) * 2.2;
  const timeBonus = Math.max(0, Math.round((par - state.seconds) * 4));
  const stepBonus = Math.max(0, 300 - state.steps * 2);
  state.score += 500 + timeBonus + stepBonus;
  audio.win();
  burst(state.pos, 0xff8fb3, 34);
  burst(state.pos, 0xffd94d, 34);
  updateHud();
  const last = state.level >= LEVELS.length - 1;
  $('cardtitle').textContent = last ? 'Round complete' : 'Delivered';
  $('cardtag').textContent = `${world.data.spec.name} finished`;
  $('cardbody').textContent = last
    ? `Every letter in Bramblewick is delivered. Final score ${state.score}, in ${state.steps} steps on the last lane. Pip hangs up his cap, until tomorrow's round.`
    : `Time ${$('time').textContent}, ${state.steps} steps, score ${state.score} (time bonus ${timeBonus}, step bonus ${stepBonus}). The next garden is ${LEVELS[state.level + 1].name}.`;
  $('play').textContent = last ? 'Play the round again' : 'Next garden';
  setTimeout(() => $('overlay').classList.remove('hidden'), 650);
  state.playing = false;
}

// Input: keyboard walking relative to the camera, drag to orbit.
const DIR_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};
addEventListener('keydown', (e) => {
  if (DIR_KEYS[e.code]) {
    e.preventDefault();
    state.keysDown.add(e.code);
    state.lastDir = e.code;
    if (state.playing && state.moveT >= 1) {
      const [dx, dy] = DIR_KEYS[e.code];
      const [mx, my] = cameraRelative(dx, dy);
      tryMove(mx, my);
    }
  }
  if (e.code === 'KeyM') toast(audio.toggleMute() ? 'Music off.' : 'Music on.');
  if (e.code === 'KeyR' && state.playing) {
    resetLevel(state.level, true);
    toast('Back to the burrow. Level restarted.');
  }
});
addEventListener('keyup', (e) => state.keysDown.delete(e.code));

let dragging = null;
canvas.addEventListener('pointerdown', (e) => { dragging = { x: e.clientX, y: e.clientY }; });
addEventListener('pointerup', () => { dragging = null; });
addEventListener('pointermove', (e) => {
  if (!dragging) return;
  state.yaw -= (e.clientX - dragging.x) * 0.006;
  state.pitch = Math.min(1.35, Math.max(0.32, state.pitch + (e.clientY - dragging.y) * 0.005));
  dragging = { x: e.clientX, y: e.clientY };
});
addEventListener('wheel', (e) => {
  state.dist = Math.min(30, Math.max(7, state.dist + Math.sign(e.deltaY) * 1.6));
}, { passive: true });

function cameraRelative(dx, dy) {
  // Snap the camera yaw to the nearest quarter turn so WASD always walks
  // along the maze lanes, whichever way the camera is orbiting.
  const quarter = Math.round(state.yaw / (Math.PI / 2));
  let x = dx;
  let y = dy;
  for (let i = 0; i < ((quarter % 4) + 4) % 4; i++) {
    [x, y] = [-y, x];
  }
  return [x, y];
}

$('play').addEventListener('click', () => {
  audio.start();
  audio.click();
  $('overlay').classList.add('hidden');
  if (state.finished) {
    const next = state.level >= LEVELS.length - 1 ? 0 : state.level + 1;
    resetLevel(next, next !== 0);
  }
  state.playing = true;
  toast(`Level ${state.level + 1}: ${world.data.spec.name}. Collect every letter.`);
});

// Beetles wander near home; touching one sends Pip back to the burrow.
function updateBeetles(dt, t) {
  for (const b of world.beetles) {
    b.mesh.children.forEach((c) => {
      if (c.name.startsWith('leg')) c.rotation.x = Math.sin(t * 14 + b.home.x) * 0.35;
    });
    if (b.wait > 0) {
      b.wait -= dt;
      continue;
    }
    if (!b.target) {
      const options = [];
      for (const [dx, dy, wall] of [[0, -1, 'n'], [1, 0, 'e'], [0, 1, 's'], [-1, 0, 'w']]) {
        if (b.cell.walls[wall]) continue;
        const n = world.data.maze.at(b.cell.x + dx, b.cell.y + dy);
        if (n && Math.abs(n.x - b.home.x) + Math.abs(n.y - b.home.y) <= 3 && !doorBetween(b.cell, n)) {
          options.push(n);
        }
      }
      if (!options.length) { b.wait = 1; continue; }
      b.target = options[Math.floor(Math.random() * options.length)];
      b.from = b.mesh.position.clone();
      b.to = worldPos(b.target);
      b.t = 0;
    }
    b.t += dt / 0.85;
    if (b.t >= 1) {
      b.cell = b.target;
      b.target = null;
      b.wait = 0.35 + Math.random() * 0.9;
      b.mesh.position.copy(b.to);
    } else {
      b.mesh.position.lerpVectors(b.from, b.to, b.t);
      b.mesh.position.y = Math.abs(Math.sin(b.t * Math.PI * 4)) * 0.05;
      const dir = b.to.clone().sub(b.from);
      b.mesh.rotation.y = Math.atan2(-dir.x, -dir.z);
    }
    if (state.playing && !state.finished && performance.now() > state.beetleCooldown
      && b.mesh.position.distanceTo(state.pos) < 0.85) {
      state.beetleCooldown = performance.now() + 2500;
      audio.beetleBump();
      state.score = Math.max(0, state.score - 75);
      state.cell = world.data.start;
      state.pos.copy(worldPos(state.cell));
      state.from.copy(state.pos);
      state.to.copy(state.pos);
      state.moveT = 1;
      exploreAround(state.cell);
      toast('A beetle bumped you back to the burrow.');
      updateHud();
      drawMinimap();
    }
  }
}

const clock = new THREE.Clock();
let hudTimer = 0;
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.08);
  const t = clock.elapsedTime;
  if (state.keysDown.has('KeyQ')) state.yaw += dt * 1.7;
  if (state.keysDown.has('KeyE')) state.yaw -= dt * 1.7;

  if (state.playing && !state.finished) {
    state.seconds += dt;
    hudTimer += dt;
    if (hudTimer > 0.25) { hudTimer = 0; updateHud(); }
    if (state.moveT >= 1 && state.lastDir && state.keysDown.has(state.lastDir)) {
      const [dx, dy] = DIR_KEYS[state.lastDir];
      const [mx, my] = cameraRelative(dx, dy);
      tryMove(mx, my);
    }
  }
  if (state.moveT < 1) {
    state.moveT = Math.min(1, state.moveT + dt / state.moveDur);
    const e = state.moveT;
    state.pos.lerpVectors(state.from, state.to, e);
    state.pos.y = Math.abs(Math.sin(e * Math.PI * 2)) * 0.09;
    if (state.moveT >= 1) {
      state.pos.y = 0;
      onArrive();
    }
  }
  player.position.copy(state.pos);
  player.position.y += Math.sin(t * 2.2) * 0.02;
  const targetRot = state.facing + Math.PI;
  let diff = targetRot - player.rotation.y;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  player.rotation.y += diff * Math.min(1, dt * 14);
  const walking = state.moveT < 1;
  player.children.forEach((c) => {
    if (c.name === 'footL') c.position.z = -0.18 + (walking ? Math.sin(t * 16) * 0.14 : 0);
    if (c.name === 'footR') c.position.z = -0.18 + (walking ? -Math.sin(t * 16) * 0.14 : 0);
  });

  // Idle life: letters bob and spin, keys glint, doors swing open.
  world.letterMeshes.forEach((l, i) => {
    if (!l.got) {
      l.mesh.position.y = 0.95 + Math.sin(t * 2.4 + i * 1.7) * 0.14;
      l.mesh.rotation.y = t * 1.4 + i;
    }
  });
  world.keyMeshes.forEach((k, i) => {
    if (!k.got) {
      k.mesh.position.y = 0.85 + Math.sin(t * 2.8 + i * 2.1) * 0.12;
      k.mesh.rotation.y = t * 2 + i;
    }
  });
  world.doorMeshes.forEach((d) => {
    const target = d.door.open ? -1.85 : 0;
    d.panel.rotation.y += (target - d.panel.rotation.y) * Math.min(1, dt * 5);
    d.panel.position.x = d.door.open ? -0.92 : 0;
  });
  world.puddleMeshes.forEach((p) => {
    p.mesh.children.forEach((c, i) => {
      if (c.name.startsWith('ripple')) {
        const s = 1 + Math.sin(t * 2.2 + i * 1.3) * 0.16;
        c.scale.set(s, s, 1);
      }
    });
  });
  npcs.forEach((n) => {
    n.mesh.position.y = n.baseY + Math.abs(Math.sin(t * 2 + n.phase)) * 0.08;
    n.mesh.rotation.y += Math.sin(t * 0.7 + n.phase) * dt * 0.35;
  });
  clouds.forEach((c) => {
    c.mesh.position.x += c.speed * dt;
    if (c.mesh.position.x > 70) c.mesh.position.x = -70;
  });
  if (windmill) {
    const sails = windmill.getObjectByName('sails');
    if (sails) sails.rotation.z += dt * 0.45;
  }
  world.fireflies.forEach((f) => {
    f.mesh.position.set(
      f.base.x + Math.sin(t * 0.9 + f.phase) * 0.7,
      f.base.y + Math.sin(t * 1.7 + f.phase * 2) * 0.35,
      f.base.z + Math.cos(t * 0.8 + f.phase) * 0.7,
    );
    f.mesh.material.color.setScalar(0).offsetHSL(0.13, 0.9, 0.45 + Math.sin(t * 3 + f.phase) * 0.25);
  });
  updateBeetles(dt, t);
  particles = particles.filter((p) => {
    p.life -= dt;
    p.vel.y -= 6.5 * dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    p.mesh.scale.setScalar(Math.max(0.01, p.life));
    if (p.life <= 0) scene.remove(p.mesh);
    return p.life > 0;
  });

  // Orbit camera that follows Pip and can look from every side.
  const focus = state.focusOverride ? state.focusOverride.clone() : state.pos.clone().add(new THREE.Vector3(0, 0.7, 0));
  const camPos = new THREE.Vector3(
    focus.x + Math.sin(state.yaw) * Math.cos(state.pitch) * state.dist,
    focus.y + Math.sin(state.pitch) * state.dist,
    focus.z + Math.cos(state.yaw) * Math.cos(state.pitch) * state.dist,
  );
  camera.position.lerp(camPos, Math.min(1, dt * 6));
  camera.lookAt(focus);
  sun.position.copy(focus).add(new THREE.Vector3(16, 24, 9));
  sun.target.position.copy(focus);
  renderer.render(scene, camera);
}

// Screenshot staging: ?shot=start|play|end puts the game in a real state
// (mid-maze with explored map, or at the postbox with letters gathered).
function stageShot() {
  if (!SHOT) return;
  const data = world.data;
  if (SHOT === 'start') {
    state.focusOverride = new THREE.Vector3(0, 0.5, 0);
    state.yaw = Math.PI * 0.8;
    state.pitch = 1.0;
    state.dist = 27;
    camera.position.set(13, 22, 15);
  }
  if (SHOT === 'play' || SHOT === 'end') {
    $('overlay').classList.add('hidden');
    state.playing = true;
    const path = solve(data.maze, data.start, data.exit) || [data.start];
    const upto = SHOT === 'end' ? Math.max(0, path.length - 2) : Math.floor(path.length * 0.45);
    for (let i = 0; i <= upto; i++) {
      state.explored.add(cellKey(path[i]));
      exploreAround(path[i]);
    }
    state.cell = path[upto];
    state.pos.copy(worldPos(state.cell));
    state.from.copy(state.pos);
    state.to.copy(state.pos);
    state.steps = upto;
    state.seconds = upto * 1.35;
    state.facing = Math.PI;
    if (SHOT === 'end') {
      world.letterMeshes.forEach((l) => { l.got = true; l.mesh.visible = false; });
      state.lettersGot = data.letters.length;
      state.score = 1450;
      world.doorMeshes.forEach((d) => { d.door.open = true; });
      toast('Every letter gathered. To the postbox gate.');
    } else {
      const first = world.letterMeshes[0];
      if (first) { first.got = true; first.mesh.visible = false; state.lettersGot = 1; }
      state.score = 320;
      toast('Letter collected. Keep going.');
    }
    state.yaw = Math.PI * 0.82;
    state.pitch = 0.88;
    state.dist = 15.5;
    camera.position.copy(state.pos).add(new THREE.Vector3(6, 11, 9));
    updateHud();
    drawMinimap();
  }
}

resetLevel(state.level);
stageShot();
animate();
window.__bramblewick = { state, get world() { return world; }, tryMove, resetLevel };
