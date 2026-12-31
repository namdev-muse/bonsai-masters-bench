// The Bonsai Master's Bench v1.0.0 — Three.js bench scene.
// Trim a foliage pad: it thins by one, each joined neighbour
// grows by one. Pure rules live in physics.js; this file owns
// rendering, input, sound and the hanging-scroll UI.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  VERSION, TREES, SEALED_TREES, DENSITY_NAMES, SYSTEMS, SYSTEM_WAKES,
  SEASON_EVERY, ROOT_HEALTH_MAX, REPOT_RESTORE,
  treeById, neighboursOf, createState, legalTrims, applyTrim,
  applyWire, applyRepot, systemsOf, sunniestPads,
} from './physics.js?v=1.0.0';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const UNLOCK = params.get('unlock') === '1';
void UNLOCK; // all twelve trees are open; systems wake VII/VIII/IX

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ---------- settings + best ranks (persisted) ----------
const settings = { shake: true, flash: true, volume: 0.7, muted: false };
try {
  Object.assign(settings, JSON.parse(localStorage.getItem('bonsai-masters-bench-settings') || '{}'));
} catch { /* fresh bench */ }
function saveSettings() {
  try { localStorage.setItem('bonsai-masters-bench-settings', JSON.stringify(settings)); } catch { /* private mode */ }
}
const best = {};
try { Object.assign(best, JSON.parse(localStorage.getItem('bonsai-masters-bench-best') || '{}')); } catch { /* fresh */ }
function saveBest() {
  try { localStorage.setItem('bonsai-masters-bench-best', JSON.stringify(best)); } catch { /* private mode */ }
}

// ---------- WebAudio: snip, rustle, birdsong, seal chime ----------
let audioCtx = null;
function audio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}
function tone(freq, dur = 0.18, type = 'sine', gain = 0.14, when = 0, slideTo = null) {
  if (settings.muted || settings.volume <= 0) return;
  const ctx = audio();
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain * settings.volume, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}
function noiseBurst(dur = 0.16, gain = 0.18, freq = 2400, when = 0, q = 0.8) {
  if (settings.muted || settings.volume <= 0) return;
  const ctx = audio();
  const t = ctx.currentTime + when;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain * settings.volume, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t);
}
const sfx = {
  click: () => tone(660, 0.07, 'triangle', 0.07),
  hover: () => tone(880, 0.04, 'sine', 0.025),
  snip: () => { noiseBurst(0.07, 0.32, 5200, 0, 2.2); noiseBurst(0.22, 0.13, 1500, 0.03, 0.7); tone(1180, 0.06, 'triangle', 0.05, 0); },
  wire: () => { tone(1560, 0.22, 'triangle', 0.1, 0, 2090); noiseBurst(0.12, 0.06, 3400, 0.02, 3); },
  season: () => [659, 784, 988].forEach((f, i) => tone(f, 0.34, 'sine', 0.08, i * 0.09)),
  repot: () => { noiseBurst(0.3, 0.16, 700, 0, 0.7); tone(196, 0.3, 'sine', 0.12, 0.02, 147); },
  denied: () => { tone(150, 0.16, 'sine', 0.14, 0, 105); noiseBurst(0.1, 0.05, 500); },
  win: () => [523, 587, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'triangle', 0.11, i * 0.11)),
  fail: () => [392, 349, 311].forEach((f, i) => tone(f, 0.42, 'sine', 0.1, i * 0.16)),
  bird: () => {
    const base = 2300 + Math.random() * 900;
    tone(base, 0.09, 'sine', 0.028, 0, base * 1.35);
    tone(base * 1.18, 0.11, 'sine', 0.024, 0.14, base * 0.92);
  },
};
let nextBirdAt = 6;

// ---------- renderer / scene / camera ----------
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe6e8d2);
scene.fog = new THREE.Fog(0xe6e8d2, 22, 46);
// image-based morning light so celadon, copper and steel have
// something real to reflect (M5 lighting depth)
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
}
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
const camTarget = new THREE.Vector3(0, 2.25, 0);
let camDist = 12, camShake = 0, treeOffsetX = 1.7, treeOffsetTarget = 1.7;
let camTargetY = 2.25, camTargetYGoal = 2.25, camDistScale = 1, camDistScaleGoal = 1;
let currentSpanX = 5, currentTopY = 5;

const hemi = new THREE.HemisphereLight(0xfff3d8, 0x5d7050, 0.72);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe3b0, 2.9);
sun.position.set(7, 11, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -9; sun.shadow.camera.right = 9;
sun.shadow.camera.top = 10; sun.shadow.camera.bottom = -6;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
sun.shadow.radius = 4;
scene.add(sun);
const rim = new THREE.DirectionalLight(0xbcd4c8, 0.85);
rim.position.set(-8, 5, -6);
scene.add(rim);
const benchGlow = new THREE.PointLight(0xffe8bc, 14, 14, 1.9);
benchGlow.position.set(0, 3.4, 4.5);
scene.add(benchGlow);
// warm lantern practical, right of the bench — a second depth cue
const lanternGlow = new THREE.PointLight(0xffc978, 9, 11, 1.9);
lanternGlow.position.set(6.4, -1.1, -2.7);
scene.add(lanternGlow);
// cool garden fill from the west so shadow sides keep their form
const gardenFill = new THREE.DirectionalLight(0xcfe0d2, 0.5);
gardenFill.position.set(-9, 4, 7);
scene.add(gardenFill);

canvas.addEventListener('webglcontextlost', (ev) => {
  ev.preventDefault();
  readout('The bench light flickers — restoring the scene…', true);
});

// ---------- procedural canvas textures ----------
function canvasTexture(draw, w = 256, h = 256) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
const barkTex = canvasTexture((ctx, w, h) => {
  ctx.fillStyle = '#6b4a33'; ctx.fillRect(0, 0, w, h);
  const rnd = seeded(11);
  for (let i = 0; i < 260; i++) {
    ctx.strokeStyle = rnd() > 0.5 ? 'rgba(46,30,20,.55)' : 'rgba(150,108,74,.5)';
    ctx.lineWidth = 1 + rnd() * 3;
    const x = rnd() * w, y = rnd() * h, len = 18 + rnd() * 46;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (rnd() - 0.5) * 10, y + len / 2, x + (rnd() - 0.5) * 14, y + len);
    ctx.stroke();
  }
});
const cedarTex = canvasTexture((ctx, w, h) => {
  ctx.fillStyle = '#96683f'; ctx.fillRect(0, 0, w, h);
  const rnd = seeded(23);
  for (let plank = 0; plank < 4; plank++) {
    const y0 = plank * h / 4;
    ctx.fillStyle = `rgba(${120 + rnd() * 50},${74 + rnd() * 30},${38 + rnd() * 18},.35)`;
    ctx.fillRect(0, y0, w, h / 4);
    for (let i = 0; i < 46; i++) {
      ctx.strokeStyle = rnd() > 0.5 ? 'rgba(80,48,24,.4)' : 'rgba(196,144,92,.4)';
      ctx.lineWidth = 1;
      const y = y0 + rnd() * h / 4;
      ctx.beginPath(); ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.3, y + (rnd() - 0.5) * 5, w * 0.7, y + (rnd() - 0.5) * 5, w, y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(52,32,16,.8)'; ctx.fillRect(0, y0, w, 2);
  }
});
cedarTex.repeat.set(2, 1);
const celadonTex = canvasTexture((ctx, w, h) => {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#93b3a0'); grad.addColorStop(0.55, '#7fa08e'); grad.addColorStop(1, '#64826f');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  const rnd = seeded(37);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(240,248,238,.16)' : 'rgba(52,84,66,.18)';
    ctx.fillRect(rnd() * w, rnd() * h, 1.6, 1.6);
  }
  ctx.strokeStyle = 'rgba(52,84,66,.35)'; ctx.lineWidth = 2;
  for (const y of [h * 0.24, h * 0.3, h * 0.78]) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
  // crackle glaze: a fine crazed network + vertical drip streaks
  ctx.strokeStyle = 'rgba(240,248,238,.28)'; ctx.lineWidth = 1;
  for (let i = 0; i < 130; i++) {
    const x = rnd() * w, y = rnd() * h;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + (rnd() - 0.5) * 26, y + (rnd() - 0.5) * 18);
    ctx.lineTo(x + (rnd() - 0.5) * 40, y + (rnd() - 0.5) * 30);
    ctx.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const x = rnd() * w;
    const drip = ctx.createLinearGradient(0, 0, 0, h);
    drip.addColorStop(0, 'rgba(52,84,66,.20)');
    drip.addColorStop(1, 'rgba(52,84,66,0)');
    ctx.fillStyle = drip;
    ctx.fillRect(x, 0, 2 + rnd() * 4, h * (0.35 + rnd() * 0.6));
  }
});
// Pine-needle speckle, near-white so density colours tint it:
// pads read as needle clusters, not flat blobs (M5 hero pass).
const needleTex = canvasTexture((ctx, w, h) => {
  ctx.fillStyle = '#e8ece2'; ctx.fillRect(0, 0, w, h);
  const rnd = seeded(101);
  for (let i = 0; i < 5200; i++) {
    const x = rnd() * w, y = rnd() * h, a = rnd() * Math.PI;
    ctx.strokeStyle = rnd() > 0.45 ? 'rgba(70,90,70,.55)' : 'rgba(255,255,250,.6)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7);
    ctx.stroke();
  }
});
needleTex.repeat.set(2, 2);
const mossTex = canvasTexture((ctx, w, h) => {
  ctx.fillStyle = '#5d7d46'; ctx.fillRect(0, 0, w, h);
  const rnd = seeded(41);
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = ['#6f9255', '#4c6b3a', '#87a862', '#3f5c31'][Math.floor(rnd() * 4)];
    ctx.beginPath(); ctx.arc(rnd() * w, rnd() * h, 1 + rnd() * 3.2, 0, 7); ctx.fill();
  }
});
const gravelTex = canvasTexture((ctx, w, h) => {
  ctx.fillStyle = '#cfc7ab'; ctx.fillRect(0, 0, w, h);
  const rnd = seeded(53);
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = ['#ddd5bc', '#bfb493', '#e8e1ca', '#a99e7e'][Math.floor(rnd() * 4)];
    ctx.beginPath(); ctx.arc(rnd() * w, rnd() * h, 0.8 + rnd() * 2.4, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(120,108,80,.35)'; ctx.lineWidth = 3;
  for (let r = 24; r < w; r += 34) {
    ctx.beginPath(); ctx.arc(w / 2, h / 2, r, 0, 7); ctx.stroke();
  }
});
gravelTex.repeat.set(3, 3);
// Shoji garden backdrop: warm paper panels, ink pine silhouettes,
// a low sun disc and a distant crane, painted once.
const shojiTex = canvasTexture((ctx, w, h) => {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#f6ecd2'); grad.addColorStop(0.6, '#e9e4c6'); grad.addColorStop(1, '#d8dcbc');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  // no painted sun: the season's low sun is the only disc (M5)
  const glow = ctx.createRadialGradient(w * 0.8, h * 0.16, 10, w * 0.8, h * 0.16, 190);
  glow.addColorStop(0, 'rgba(246,205,140,.55)');
  glow.addColorStop(1, 'rgba(246,205,140,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(125,155,106,.4)';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.82);
  ctx.quadraticCurveTo(w * 0.25, h * 0.62, w * 0.48, h * 0.8);
  ctx.quadraticCurveTo(w * 0.72, h * 0.64, w, h * 0.84);
  ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
  const rnd = seeded(67);
  for (const [px, ps] of [[0.08, 1.15], [0.9, 0.95], [0.3, 0.55]]) {
    ctx.strokeStyle = 'rgba(46,74,56,.75)'; ctx.lineWidth = 7 * ps; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(w * px, h);
    ctx.quadraticCurveTo(w * px + 14 * ps, h * 0.68, w * px - 8 * ps, h * 0.44); ctx.stroke();
    // needle clusters: many small strokes, never flat discs
    for (let i = 0; i < 9; i++) {
      const cx = w * px + (rnd() - 0.5) * 130 * ps;
      const cy = h * (0.3 + rnd() * 0.24);
      for (let n = 0; n < 190; n++) {
        const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd());
        const x = cx + Math.cos(a) * r * 52 * ps, y = cy + Math.sin(a) * r * 15 * ps;
        ctx.strokeStyle = rnd() > 0.4 ? 'rgba(38,78,54,.92)' : 'rgba(74,112,78,.85)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x, y);
        ctx.lineTo(x + (rnd() - 0.5) * 12 * ps, y + 5 * ps + rnd() * 6 * ps);
        ctx.stroke();
      }
    }
  }
  ctx.strokeStyle = 'rgba(95,60,34,.5)'; ctx.lineWidth = 5;
  for (let x = 0; x <= w; x += w / 8) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  for (let y = 0; y <= h; y += h / 4) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(60,60,50,.65)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(w * 0.58, h * 0.2);
  ctx.quadraticCurveTo(w * 0.615, h * 0.16, w * 0.65, h * 0.2);
  ctx.quadraticCurveTo(w * 0.685, h * 0.16, w * 0.72, h * 0.2); ctx.stroke();
}, 1024, 512);
shojiTex.wrapS = shojiTex.wrapT = THREE.ClampToEdgeWrapping;

const MAT = {
  bark: new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.95, envMapIntensity: 0.3 }),
  deadwood: new THREE.MeshStandardMaterial({ color: 0xd8cdb4, roughness: 0.9 }),
  cedar: new THREE.MeshStandardMaterial({ map: cedarTex, roughness: 0.85, envMapIntensity: 0.3 }),
  cedarDark: new THREE.MeshStandardMaterial({ color: 0x6e4626, roughness: 0.9, envMapIntensity: 0.3 }),
  celadon: new THREE.MeshPhysicalMaterial({
    map: celadonTex, roughness: 0.22, metalness: 0.02,
    clearcoat: 0.65, clearcoatRoughness: 0.35, envMapIntensity: 0.85,
  }),
  soil: new THREE.MeshStandardMaterial({ color: 0x3d2f22, roughness: 1 }),
  moss: new THREE.MeshStandardMaterial({ map: mossTex, roughness: 1, envMapIntensity: 0.25 }),
  stone: new THREE.MeshStandardMaterial({ color: 0x8d9186, roughness: 0.95, flatShading: true, envMapIntensity: 0.4 }),
  copper: new THREE.MeshStandardMaterial({ color: 0xb0703c, roughness: 0.34, metalness: 0.85, envMapIntensity: 1.1 }),
  steel: new THREE.MeshStandardMaterial({ color: 0xc9ced2, roughness: 0.24, metalness: 0.9, envMapIntensity: 1.1 }),
  vermilion: new THREE.MeshStandardMaterial({ color: 0xc73e2c, roughness: 0.55 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xc49a3f, roughness: 0.4, metalness: 0.5 }),
  bamboo: new THREE.MeshStandardMaterial({ color: 0xb5a06a, roughness: 0.85 }),
  gravel: new THREE.MeshStandardMaterial({ map: gravelTex, roughness: 1, envMapIntensity: 0.15 }),
  shoji: new THREE.MeshStandardMaterial({ map: shojiTex, roughness: 1, envMapIntensity: 0.08 }),
  pineDark: new THREE.MeshStandardMaterial({ color: 0x2c4f3c, map: needleTex, roughness: 1, flatShading: true, envMapIntensity: 0.3 }),
  pineMid: new THREE.MeshStandardMaterial({ color: 0x3c6b4c, map: needleTex, roughness: 1, flatShading: true, envMapIntensity: 0.3 }),
};
function shadowed(mesh) { mesh.castShadow = true; mesh.receiveShadow = true; return mesh; }
function cylinderBetween(a, b, radius, mat, radial = 7) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.78, radius, len, radial), mat);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return shadowed(mesh);
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- garden room: shoji, gravel, bamboo, lantern ----------
const room = new THREE.Group();
scene.add(room);
{
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(38, 17), MAT.shoji);
  wall.position.set(0, 3.4, -8.5);
  wall.receiveShadow = true;
  room.add(wall);
  for (const x of [-9.5, 9.5]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, 13, 0.42), MAT.cedarDark);
    post.position.set(x, 2.6, -8.2);
    room.add(post);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(20, 0.42, 0.42), MAT.cedarDark);
  beam.position.set(0, 8.6, -8.2);
  room.add(beam);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(19, 40), MAT.gravel);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -3.42;
  ground.receiveShadow = true;
  room.add(ground);
  // bamboo fence behind the bench
  const rnd = seeded(71);
  for (let x = -8.6; x <= 8.6; x += 0.52) {
    const hgt = 2.5 + rnd() * 0.5;
    const slat = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, hgt, 6), MAT.bamboo));
    slat.position.set(x, -3.42 + hgt / 2, -5.6 - Math.abs(x) * 0.05);
    room.add(slat);
  }
  for (const y of [-2.35, -1.45]) {
    const rail = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 17.6, 6), MAT.cedarDark));
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0, y, -5.45);
    room.add(rail);
  }
  // stone lantern, right of the bench
  const lantern = new THREE.Group();
  const lbase = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 0.4, 6), MAT.stone));
  lbase.position.y = 0.2; lantern.add(lbase);
  const lpillar = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 1.5, 6), MAT.stone));
  lpillar.position.y = 1.15; lantern.add(lpillar);
  const lbox = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.8, 0.95), MAT.stone));
  lbox.position.y = 2.3; lantern.add(lbox);
  const lglow = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xffd98f, emissive: 0xffb84d, emissiveIntensity: 1.6 }));
  lglow.position.set(0, 2.3, 0.5); lantern.add(lglow);
  const lroof = shadowed(new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.62, 4), MAT.stone));
  lroof.position.y = 3.0; lroof.rotation.y = Math.PI / 4; lantern.add(lroof);
  const lgem = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), MAT.stone));
  lgem.position.y = 3.48; lantern.add(lgem);
  lantern.position.set(6.4, -3.42, -3.4);
  room.add(lantern);
  // background garden pines flanking the room
  for (const [x, z, s] of [[-7.6, -4.6, 1.15], [8.2, -5.2, 0.9], [-10.5, -6.4, 1.4]]) {
    const pine = new THREE.Group();
    const trunkPts = [V3(0, 0, 0), V3(0.3 * s, 2.2 * s, 0), V3(-0.15 * s, 4.2 * s, 0)];
    for (let i = 0; i < trunkPts.length - 1; i++) {
      pine.add(cylinderBetween(trunkPts[i], trunkPts[i + 1], 0.24 * s, MAT.bark));
    }
    const prnd = seeded(Math.floor(x * 10) + 200);
    // layered needle clusters on branch arms — authored pads at
    // garden scale, not flat discs (M5 world pass)
    for (let tier = 0; tier < 4; tier++) {
      const ty = (3.7 + tier * 0.62) * s;
      const spread = (1.9 - tier * 0.34) * s;
      for (const side of [-1, 1]) {
        const tip = V3(side * spread * (0.55 + prnd() * 0.3), ty, (prnd() - 0.5) * 0.7);
        const arm = cylinderBetween(V3(0, ty - 0.35 * s, 0), tip, 0.07 * s, MAT.bark, 6);
        arm.castShadow = false;
        pine.add(arm);
        for (let i = 0; i < 4; i++) {
          const blob = shadowed(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1),
            (i + tier) % 2 ? MAT.pineDark : MAT.pineMid));
          const r = (0.42 + prnd() * 0.3) * s;
          blob.scale.set(r * 1.5, r * 0.62, r * 1.15);
          blob.position.set(
            tip.x + (prnd() - 0.5) * 0.9 * s,
            ty + (prnd() - 0.5) * 0.3 * s,
            tip.z + (prnd() - 0.5) * 0.6);
          blob.rotation.y = prnd() * Math.PI;
          blob.castShadow = false;
          pine.add(blob);
        }
      }
    }
    pine.position.set(x, -3.42, z);
    room.add(pine);
  }
  // stepping stones in the gravel
  const srnd = seeded(83);
  for (const [x, z] of [[-4.6, 2.6], [-3.1, 3.6], [4.4, 3.1], [5.9, 2.1], [0.6, 4.6]]) {
    const stone = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.75 + srnd() * 0.3, 0.9, 0.22, 7), MAT.stone));
    stone.position.set(x, -3.32, z);
    stone.rotation.y = srnd() * 3;
    room.add(stone);
  }
}

// ---------- cedar bench + tools ----------
const bench = new THREE.Group();
scene.add(bench);
{
  const top = shadowed(new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.34, 3.6), MAT.cedar));
  top.position.y = -1.72;
  bench.add(top);
  const apron = shadowed(new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.5, 3.0), MAT.cedarDark));
  apron.position.y = -2.12;
  bench.add(apron);
  for (const [x, z] of [[-5.2, 1.35], [5.2, 1.35], [-5.2, -1.35], [5.2, -1.35]]) {
    const leg = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.6, 0.5), MAT.cedarDark));
    leg.position.set(x, -2.68, z);
    bench.add(leg);
  }
  const shelf = shadowed(new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.18, 2.7), MAT.cedar));
  shelf.position.y = -3.05;
  bench.add(shelf);
  // resting shears on the bench, right of the pot
  const shears = new THREE.Group();
  for (const s of [-1, 1]) {
    const handle = shadowed(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.055, 8, 20), MAT.vermilion));
    handle.position.set(-0.55, 0, 0.3 * s);
    handle.rotation.x = Math.PI / 2;
    shears.add(handle);
    const blade = shadowed(new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.25, 4), MAT.steel));
    blade.scale.z = 0.32;
    blade.position.set(0.45, 0.02, 0.13 * s);
    blade.rotation.z = -Math.PI / 2;
    blade.rotation.y = 0.16 * s;
    shears.add(blade);
  }
  const pivot = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 10), MAT.gold));
  pivot.position.set(-0.05, 0.03, 0);
  shears.add(pivot);
  shears.position.set(3.9, -1.5, 1.05);
  shears.rotation.y = -0.5;
  bench.add(shears);
  // coiled copper wire (the sealed system, waiting)
  for (let i = 0; i < 3; i++) {
    const coil = shadowed(new THREE.Mesh(new THREE.TorusGeometry(0.42 - i * 0.05, 0.045, 8, 28), MAT.copper));
    coil.rotation.x = Math.PI / 2;
    coil.position.set(-4.15, -1.5 + i * 0.09, 0.95);
    bench.add(coil);
  }
  // water bowl + brush
  const bowlPts = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    bowlPts.push(new THREE.Vector2(0.18 + Math.sin(t * 1.9) * 0.5, t * 0.42));
  }
  const bowl = shadowed(new THREE.Mesh(new THREE.LatheGeometry(bowlPts, 24), MAT.celadon));
  bowl.position.set(-3.6, -1.55, -0.75);
  bench.add(bowl);
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.56, 24),
    new THREE.MeshStandardMaterial({ color: 0x9fc4bd, roughness: 0.12, metalness: 0.1 }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(-3.6, -1.2, -0.75);
  bench.add(water);
  const brushHandle = cylinderBetween(V3(4.35, -1.48, -0.85), V3(5.25, -1.48, -0.45), 0.05, MAT.bamboo);
  bench.add(brushHandle);
  const brushTip = shadowed(new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.34, 8),
    new THREE.MeshStandardMaterial({ color: 0x3a3a34, roughness: 1 })));
  brushTip.position.set(4.28, -1.48, -0.88);
  brushTip.rotation.z = 1.2;
  bench.add(brushTip);
  // spare small pots on the lower shelf
  for (const [x, s] of [[-3.4, 0.62], [3.7, 0.8], [4.7, 0.55]]) {
    const pts = [new THREE.Vector2(0.3 * s, 0), new THREE.Vector2(0.62 * s, 0.12 * s),
      new THREE.Vector2(0.72 * s, 0.55 * s), new THREE.Vector2(0.78 * s, 0.68 * s)];
    const pot = shadowed(new THREE.Mesh(new THREE.LatheGeometry(pts, 20), MAT.celadon));
    pot.position.set(x, -2.96, 0.35);
    bench.add(pot);
  }
}

// ---------- the bonsai: pot, trunk, branch arms, pads ----------
const treeGroup = new THREE.Group();
scene.add(treeGroup);
let padMeshes = [];   // { group, blobs, matA, matB, hit, pips, targetScale, pulse }
let edgeMeshes = [];  // { a, b, mat }
let edgeGroup = null; // branch joins + copper rings, rebuilt on a bend
let focusRing = null;
let hoverRing = null;
const DENSITY_SCALE = [0.58, 0.97, 1.22]; // M5: pads stay separate
const DENSITY_COLORS = [
  [0x9db877, 0xb3c48a, 0xc4d29a], // sparse: pale new growth
  [0x2e5d43, 0x3c7350, 0x4a8560], // ideal: ink-pine
  [0x17382a, 0x1f4a36, 0x7d7434], // overgrown: deep shade, olive-gold tips
];

function buildPotAndTrunk(tree) {
  const g = new THREE.Group();
  // celadon pot with rim and feet
  const pts = [
    new THREE.Vector2(1.55, 0), new THREE.Vector2(2.05, 0.1),
    new THREE.Vector2(2.3, 0.55), new THREE.Vector2(2.42, 0.95),
    new THREE.Vector2(2.55, 1.05), new THREE.Vector2(2.55, 1.22),
    new THREE.Vector2(2.34, 1.22),
  ];
  const pot = shadowed(new THREE.Mesh(new THREE.LatheGeometry(pts, 36), MAT.celadon));
  pot.position.y = -1.55;
  pot.scale.z = 0.78;
  g.add(pot);
  for (const [x, z] of [[-1.6, 0.95], [1.6, 0.95], [-1.6, -0.95], [1.6, -0.95]]) {
    const foot = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.4), MAT.celadon));
    foot.position.set(x, -1.62, z);
    g.add(foot);
  }
  // incised band + vermilion maker's seal on the pot front
  const band = shadowed(new THREE.Mesh(new THREE.TorusGeometry(2.47, 0.035, 8, 48), MAT.celadon));
  band.rotation.x = Math.PI / 2;
  band.position.y = -0.62;
  band.scale.set(1, 0.78, 1);
  g.add(band);
  const seal = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.04), MAT.vermilion);
  seal.position.set(-1.72, -1.02, 1.45);
  seal.rotation.y = -0.85;
  g.add(seal);
  // soft contact shadow so the pot sits on the cedar, not over it
  const contact = new THREE.Mesh(new THREE.CircleGeometry(2.75, 36),
    new THREE.MeshBasicMaterial({ color: 0x2c2114, transparent: true, opacity: 0.28, depthWrite: false }));
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = -1.53;
  contact.scale.set(1, 0.78, 1);
  g.add(contact);
  const soil = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(2.32, 2.32, 0.16, 36), MAT.soil));
  soil.position.y = -0.42;
  soil.scale.z = 0.78;
  g.add(soil);
  // moss mounds, accent stones, tiny fern in the pot
  const rnd = seeded(97 + tree.id * 13);
  for (let i = 0; i < 9; i++) {
    const mound = shadowed(new THREE.Mesh(new THREE.IcosahedronGeometry(0.34 + rnd() * 0.3, 1), MAT.moss));
    const ang = rnd() * Math.PI * 2, rad = 0.7 + rnd() * 1.35;
    mound.scale.y = 0.42;
    mound.position.set(Math.cos(ang) * rad, -0.34, Math.sin(ang) * rad * 0.72);
    g.add(mound);
  }
  for (const [x, z, s] of [[-1.55, 0.55, 0.5], [1.7, -0.4, 0.38], [0.9, 0.85, 0.3]]) {
    const rock = shadowed(new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), MAT.stone));
    rock.scale.y = 0.72;
    rock.position.set(x, -0.3, z);
    rock.rotation.set(rnd(), rnd() * 3, rnd());
    g.add(rock);
  }
  for (let i = 0; i < 7; i++) {
    const frond = shadowed(new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.62, 5), MAT.pineMid));
    const ang = (i / 7) * Math.PI * 2;
    frond.position.set(-1.85 + Math.cos(ang) * 0.16, -0.08, -0.55 + Math.sin(ang) * 0.12);
    frond.rotation.set(Math.sin(ang) * 0.55, 0, Math.cos(ang) * 0.55);
    g.add(frond);
  }
  // curved tapering trunk, leaning with the canopy
  const topY = Math.max(...tree.pads.map((p) => p.y));
  const trunkPts = [
    V3(-0.25, -0.42, 0), V3(0.28, 0.55, 0.05), V3(-0.3, 1.55, -0.05),
    V3(0.22, 2.5, 0), V3(-0.08, Math.min(topY - 0.7, 4.4), -0.1),
  ];
  const radii = [0.52, 0.42, 0.32, 0.23, 0.15];
  for (let i = 0; i < trunkPts.length - 1; i++) {
    g.add(cylinderBetween(trunkPts[i], trunkPts[i + 1], radii[i], MAT.bark, 9));
    const joint = shadowed(new THREE.Mesh(new THREE.SphereGeometry(radii[i] * 0.92, 10, 8), MAT.bark));
    joint.position.copy(trunkPts[i]);
    joint.scale.y = 0.8;
    g.add(joint);
  }
  // root flare over the soil
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2 + 0.4;
    g.add(cylinderBetween(
      V3(-0.25, -0.18, 0),
      V3(-0.25 + Math.cos(ang) * 0.95, -0.42, Math.sin(ang) * 0.7),
      0.15, MAT.bark, 7));
  }
  // pale deadwood jin snag
  const jin = shadowed(new THREE.Mesh(new THREE.ConeGeometry(0.1, 1.05, 6), MAT.deadwood));
  jin.position.set(-0.68, 2.05, 0.25);
  jin.rotation.z = 1.05;
  g.add(jin);
  return { group: g, trunkPts };
}

function trunkAnchor(trunkPts, padY) {
  // nearest point on the trunk polyline to the pad's height
  let bestPt = trunkPts[0], bestD = Infinity;
  for (let i = 0; i < trunkPts.length - 1; i++) {
    const a = trunkPts[i], b = trunkPts[i + 1];
    const t = THREE.MathUtils.clamp((padY - a.y) / Math.max(0.001, b.y - a.y), 0, 1);
    const p = a.clone().lerp(b, t);
    const d = Math.abs(p.y - padY);
    if (d < bestD) { bestD = d; bestPt = p; }
  }
  return bestPt;
}

function makePad(tree, pad, index) {
  const group = new THREE.Group();
  group.position.set(pad.x, pad.y, pad.z);
  const matA = new THREE.MeshStandardMaterial({ map: needleTex, roughness: 0.95, flatShading: true, envMapIntensity: 0.35 });
  const matB = new THREE.MeshStandardMaterial({ map: needleTex, roughness: 0.95, flatShading: true, envMapIntensity: 0.35 });
  // outer-ring tips: gold-olive when overgrown, so overgrown reads
  // at a glance against ideal ink-pine (M1 playtest caveat)
  const matTip = new THREE.MeshStandardMaterial({ map: needleTex, roughness: 0.9, flatShading: true, envMapIntensity: 0.35 });
  const rnd = seeded(1000 + tree.id * 101 + index * 17);
  const blobs = [];
  const layout = [
    [0, 0, 0, 0.78], [-0.55, -0.06, 0.12, 0.55], [0.55, -0.04, -0.1, 0.58],
    [-0.3, 0.14, -0.28, 0.48], [0.32, 0.16, 0.26, 0.5], [0, -0.16, 0.34, 0.46],
    [-0.72, 0.1, -0.22, 0.4], [0.74, 0.12, 0.2, 0.42], [0.05, 0.3, -0.05, 0.52],
  ];
  layout.forEach(([x, y, z, r], i) => {
    const blob = shadowed(new THREE.Mesh(
      new THREE.IcosahedronGeometry(r, 1), i >= 6 ? matTip : (i % 2 ? matB : matA)));
    blob.position.set(x + (rnd() - 0.5) * 0.08, y, z + (rnd() - 0.5) * 0.08);
    blob.scale.y = 0.52;
    blob.rotation.y = rnd() * Math.PI;
    blob.userData.baseScale = blob.scale.clone();
    blob.userData.outer = i >= 6; // outer ring blooms when overgrown
    group.add(blob);
    blobs.push(blob);
  });
  // density pips floating under the pad: filled = density steps
  const pips = [];
  for (let i = 0; i < 2; i++) {
    const pip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.5 }));
    pip.position.set(pad.x + (i - 0.5) * 0.22, pad.y - 0.47, pad.z + 0.72);
    pips.push(pip);
  }
  // generous invisible hit sphere for discrete taps
  const hit = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
  hit.position.copy(group.position);
  hit.userData.padIndex = index;
  return { group, blobs, matA, matB, matTip, hit, pips, targetScale: 1, pulse: 0, flashT: 0, swayPhase: rnd() * 6.28 };
}

function disposeGroup(grp) {
  grp.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material && obj.material.dispose && !Object.values(MAT).includes(obj.material)) {
      obj.material.dispose();
    }
  });
  grp.clear();
}

function buildTree(tree, state = null) {
  disposeGroup(treeGroup);
  // frame tall trees whole: lift the look target and ease back
  // as the apex rises past the M2 canopy line (apex-clip nit)
  currentTopY = Math.max(...tree.pads.map((pad) => pad.y));
  currentSpanX = Math.max(...tree.pads.map((pad) => pad.x)) -
    Math.min(...tree.pads.map((pad) => pad.x));
  updateFraming();
  padMeshes = [];
  edgeMeshes = [];
  const { group: base, trunkPts } = buildPotAndTrunk(tree);
  treeGroup.add(base);
  // branch arms from trunk to each pad
  tree.pads.forEach((pad) => {
    const anchor = trunkAnchor(trunkPts, pad.y - 0.55);
    const target = V3(pad.x, pad.y - 0.18, pad.z);
    const mid = anchor.clone().lerp(target, 0.55);
    mid.y -= 0.22;
    treeGroup.add(cylinderBetween(anchor, mid, 0.13, MAT.bark, 7));
    treeGroup.add(cylinderBetween(mid, target, 0.085, MAT.bark, 7));
  });
  // branch joins (the vigor graph) live in their own group so a
  // wire bend can redraw the join without rebuilding the tree
  edgeGroup = new THREE.Group();
  treeGroup.add(edgeGroup);
  buildEdges(tree, state || createState(tree));
  tree.pads.forEach((pad, i) => {
    const pm = makePad(tree, pad, i);
    treeGroup.add(pm.group);
    treeGroup.add(pm.hit);
    pm.pips.forEach((pip) => treeGroup.add(pip));
    padMeshes.push(pm);
  });
  buildSystemSigns(tree);
  // focus + hover rings (billboarded each frame)
  focusRing = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.035, 8, 40), MAT.vermilion);
  hoverRing = new THREE.Mesh(new THREE.TorusGeometry(1.14, 0.028, 8, 40), MAT.gold);
  treeGroup.add(focusRing, hoverRing);
}

// Branch joins as slender twigs between pads, with copper rings
// wound round the wired join — the live join from VII on, an
// inert sign on V. Rebuilt whenever a bend moves the join.
function buildEdges(tree, state) {
  if (!edgeGroup) return;
  disposeGroup(edgeGroup);
  edgeMeshes = [];
  const sys = systemsOf(tree);
  const wireJoin = sys.wire
    ? [sys.wire.join[0], state.wirePartner]
    : ((tree.seed || []).find((s) => s.system === 'wire') || {}).join;
  for (const [a, b] of state.edges) {
    const pa = tree.pads[a], pb = tree.pads[b];
    const va = V3(pa.x, pa.y - 0.1, pa.z), vb = V3(pb.x, pb.y - 0.1, pb.z);
    const mid = va.clone().lerp(vb, 0.5); mid.y -= 0.16; mid.z += 0.18;
    const isWire = wireJoin &&
      ((a === wireJoin[0] && b === wireJoin[1]) ||
       (a === wireJoin[1] && b === wireJoin[0]));
    const mat = new THREE.MeshStandardMaterial({
      color: isWire ? 0x9a6238 : 0x7a5636, roughness: 0.8,
    });
    edgeGroup.add(cylinderBetween(va, mid, isWire ? 0.055 : 0.045, mat, 6));
    edgeGroup.add(cylinderBetween(mid, vb, isWire ? 0.055 : 0.045, mat, 6));
    edgeMeshes.push({ a, b, mat, wire: !!isWire });
    if (isWire) {
      for (let i = 0; i < 4; i++) {
        const ring = shadowed(new THREE.Mesh(
          new THREE.TorusGeometry(0.17, 0.035, 8, 20), MAT.copper));
        ring.position.copy(va.clone().lerp(vb, 0.32 + i * 0.12));
        ring.position.y -= 0.1;
        ring.lookAt(ring.position.clone().add(vb.clone().sub(va)));
        edgeGroup.add(ring);
      }
      const tail = shadowed(new THREE.Mesh(
        new THREE.TorusGeometry(0.3, 0.03, 8, 24, Math.PI * 1.4), MAT.copper));
      tail.position.copy(va.clone().lerp(vb, 0.55));
      tail.position.y -= 0.42;
      edgeGroup.add(tail);
    }
  }
}

// Depth-system signs in the world, each owned by its system and
// named in the HUD chip: the low sun (season) and roots over the
// rim — live rules from VIII/IX, inert signs before that.
function buildSystemSigns(tree) {
  const sys = systemsOf(tree);
  const signed = new Set((tree.seed || []).map((s) => s.system));
  if (sys.seasons || signed.has('seasons')) {
    // low sun disc behind the crown: the turning season
    const top = tree.pads.reduce((a, b) => (b.y > a.y ? b : a));
    const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(0.6, 32),
      new THREE.MeshStandardMaterial({
        color: 0xeaa94e, emissive: 0xc97a1e, emissiveIntensity: 1.25, envMapIntensity: 0.2,
        transparent: true, opacity: 0.92,
      }));
    // sun sits opposite the apex so it never swallows a pad
    sunDisc.position.set(top.x > 0.5 ? top.x - 5.6 : top.x + 3.0,
      top.y + 0.05, -2.6);
    treeGroup.add(sunDisc);
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.82, 32),
      new THREE.MeshStandardMaterial({
        color: 0xe8b45a, emissive: 0xc47f24, emissiveIntensity: 0.5,
        transparent: true, opacity: 0.55, side: THREE.DoubleSide,
      }));
    halo.position.copy(sunDisc.position);
    treeGroup.add(halo);
  }
  if (sys.roots || signed.has('roots')) {
    // thick roots gripping over the pot rim: shallow clay
    for (let i = 0; i < 4; i++) {
      const ang = 0.5 + i * 1.45;
      const inner = V3(-0.25 + Math.cos(ang) * 0.8, -0.3, Math.sin(ang) * 0.6);
      const rim = V3(Math.cos(ang) * 2.45, -0.42, Math.sin(ang) * 1.85);
      const down = V3(Math.cos(ang) * 2.62, -1.25, Math.sin(ang) * 1.98);
      treeGroup.add(cylinderBetween(inner, rim, 0.17, MAT.bark, 7));
      treeGroup.add(cylinderBetween(rim, down, 0.12, MAT.bark, 7));
    }
  }
}

function syncPadVisuals(state, snap = false) {
  state.densities.forEach((d, i) => {
    const pm = padMeshes[i];
    if (!pm) return;
    pm.targetScale = DENSITY_SCALE[d];
    if (snap) pm.group.scale.setScalar(pm.targetScale);
    pm.matA.color.setHex(DENSITY_COLORS[d][0]);
    pm.matB.color.setHex(DENSITY_COLORS[d][1]);
    pm.matTip.color.setHex(DENSITY_COLORS[d][2]);
    pm.blobs.forEach((blob) => {
      const outer = blob.userData.outer;
      const s = outer ? [0.2, 0.55, 0.8][d] : 1; // tips, not a cap (M5)
      blob.userData.densityScale = s;
    });
    pm.pips.forEach((pip, k) => {
      const filled = k < d;
      pip.material.color.setHex(filled ? (d === 2 ? 0xc49a3f : 0xc73e2c) : 0xe8dfc8);
      pip.scale.setScalar(filled ? 1.25 : 0.8);
    });
  });
}

// ---------- drifting pollen + falling petals ----------
const POLLEN = 130;
const pollenPos = new Float32Array(POLLEN * 3);
const pollenSeed = [];
{
  const rnd = seeded(313);
  for (let i = 0; i < POLLEN; i++) {
    pollenPos[i * 3] = (rnd() - 0.5) * 17;
    pollenPos[i * 3 + 1] = -2 + rnd() * 9;
    pollenPos[i * 3 + 2] = -3 + rnd() * 6;
    pollenSeed.push(rnd() * 6.28);
  }
}
const pollenGeo = new THREE.BufferGeometry();
pollenGeo.setAttribute('position', new THREE.BufferAttribute(pollenPos, 3));
const pollen = new THREE.Points(pollenGeo, new THREE.PointsMaterial({
  color: 0xffe9b8, size: 0.055, transparent: true, opacity: 0.75, depthWrite: false,
}));
scene.add(pollen);
const petals = [];
{
  const petalMat = new THREE.MeshStandardMaterial({
    color: 0xf3d9d2, roughness: 0.9, side: THREE.DoubleSide,
  });
  const rnd = seeded(419);
  for (let i = 0; i < 16; i++) {
    const petal = new THREE.Mesh(new THREE.CircleGeometry(0.09, 6), petalMat);
    petal.scale.y = 0.6;
    petal.userData = { phase: rnd() * 6.28, speed: 0.25 + rnd() * 0.3, x: (rnd() - 0.5) * 15 };
    petal.position.set(petal.userData.x, rnd() * 8, -1 + rnd() * 3.5);
    scene.add(petal);
    petals.push(petal);
  }
}
// leaf clippings pool (trim VFX)
const clippings = [];
{
  const clipMats = [0x2e5d43, 0x3c7350, 0x7d9b6a].map((c) =>
    new THREE.MeshStandardMaterial({ color: c, roughness: 1, side: THREE.DoubleSide }));
  for (let i = 0; i < 90; i++) {
    const clip = new THREE.Mesh(new THREE.CircleGeometry(0.075, 5), clipMats[i % 3]);
    clip.visible = false;
    clip.userData = { vel: new THREE.Vector3(), rot: new THREE.Vector3(), life: 0 };
    scene.add(clip);
    clippings.push(clip);
  }
}
function spawnClippings(worldPos, count = 22) {
  if (!settings.flash) count = Math.min(count, 6);
  let spawned = 0;
  for (const clip of clippings) {
    if (spawned >= count) break;
    if (clip.visible) continue;
    clip.visible = true;
    clip.position.copy(worldPos).add(V3((Math.random() - 0.5) * 0.9, Math.random() * 0.4, 0.4));
    clip.userData.vel.set((Math.random() - 0.5) * 1.7, 0.6 + Math.random() * 1.1, 0.5 + Math.random() * 0.8);
    clip.userData.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    clip.userData.life = 1.5 + Math.random() * 0.7;
    spawned++;
  }
}
function floater(worldPos, text, cls = '') {
  const el = document.createElement('div');
  el.className = 'floater ' + cls;
  el.textContent = text;
  const v = worldPos.clone().project(camera);
  el.style.left = ((v.x * 0.5 + 0.5) * window.innerWidth) + 'px';
  el.style.top = ((-v.y * 0.5 + 0.5) * window.innerHeight) + 'px';
  $('floaters').appendChild(el);
  setTimeout(() => el.remove(), 1700);
}

// ---------- game flow ----------
let mode = 'menu'; // menu | playing | paused | ended
let current = null; // { tree, state }
let focusPad = 0;
let hoverPad = -1;
let wireMode = false; // choosing a pad to bend the copper join to
let anewArmed = false; // Shift+R confirm; any play disarms (M5)
let endTimer = null;

const SYSTEM_LABEL = { wire: 'Copper wire', seasons: 'Turning season', roots: 'Shallow roots' };
// Chips are owned by their system: live systems show their state
// (bends left, cuts to the turning, root health) and the wire /
// roots chips are buttons; sleeping systems say when they wake.
function renderChips(el, tree = null, state = null) {
  el.innerHTML = '';
  const sys = tree ? systemsOf(tree) : {};
  const signed = new Set();
  if (tree && tree.seed) {
    for (const seed of tree.seed) {
      signed.add(seed.system);
      const chip = document.createElement('span');
      chip.className = 'seed-chip sign';
      chip.innerHTML = '<span class="q">◇</span>' + seed.sign;
      el.appendChild(chip);
    }
  }
  for (const name of Object.keys(SYSTEMS)) {
    if (signed.has(name)) continue;
    if (tree && sys[name] && state) {
      const chip = document.createElement(
        name === 'seasons' ? 'span' : 'button');
      chip.className = 'seed-chip live' + (name === 'wire' && wireMode ? ' armed' : '');
      if (name === 'wire') {
        const anchor = tree.pads[sys.wire.join[0]].name;
        chip.innerHTML = '<span class="q">◎</span>Copper wire — bend the ' +
          anchor + ' join (B) · bends left ' + state.bendsLeft;
        chip.title = 'Bend the copper join to another pad — not a cut';
        chip.addEventListener('click', () => toggleWireMode());
      } else if (name === 'seasons') {
        const inCuts = SEASON_EVERY - (state.cuts % SEASON_EVERY);
        const sunNames = sunniestPads(tree).map((i) => tree.pads[i].name).join(' and ');
        chip.innerHTML = '<span class="q">☀</span>Turning season — ' + sunNames +
          ' grows in ' + inCuts + (inCuts === 1 ? ' cut' : ' cuts');
      } else if (name === 'roots') {
        const pips = '●'.repeat(state.rootHealth) +
          '○'.repeat(Math.max(0, ROOT_HEALTH_MAX - state.rootHealth));
        chip.innerHTML = '<span class="q">♧</span>Shallow roots — health ' +
          state.rootHealth + ' of ' + ROOT_HEALTH_MAX + ' ' + pips +
          ' · repot (R) +' + REPOT_RESTORE + ', costs a cut';
        chip.title = 'Repot: restore root health, costs one cut';
        chip.addEventListener('click', () => tryRepot());
      }
      el.appendChild(chip);
      continue;
    }
    const chip = document.createElement('span');
    chip.className = 'seed-chip';
    chip.innerHTML = '<span class="q">?</span>' +
      SYSTEM_LABEL[name] + (tree
        ? ' — sealed until tree ' + SYSTEM_WAKES[name]
        : ' — wakes in tree ' + SYSTEM_WAKES[name]);
    el.appendChild(chip);
  }
}
function readout(text, denied = false) {
  const el = $('readout');
  el.textContent = text;
  el.classList.toggle('denied', denied);
}
let bannerTimer = null;
function banner(text, ms = 1700) {
  const el = $('banner');
  el.textContent = text;
  el.classList.remove('hidden');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.classList.add('hidden'), ms);
}
function padWorld(i) {
  const pad = current.tree.pads[i];
  return V3(pad.x + treeOffsetX, pad.y, pad.z);
}
function refreshHud() {
  if (!current) return;
  const { tree, state } = current;
  $('tree-name').textContent = tree.name;
  $('tree-sub').textContent = tree.sub + ' · Tree ' + tree.roman;
  const left = tree.budget - state.cuts;
  const count = $('cut-count');
  count.textContent = left;
  count.classList.toggle('low', left <= 2 && state.status === 'shaping');
  $('cut-sub').textContent = 'cuts left · par ' + tree.par;
  $('cut-fill').style.width = Math.max(0, (left / tree.budget) * 100) + '%';
  const ideal = state.densities.filter((d) => d === 1).length;
  $('pad-note').textContent = 'pads ideal ' + ideal + ' / ' + tree.pads.length;
  $('cut-note').textContent = 'cuts ' + state.cuts;
  $('hint').textContent = tree.hint;
  const pips = $('pad-pips');
  pips.innerHTML = '';
  state.densities.forEach((d) => {
    const pip = document.createElement('span');
    pip.className = 'pad-pip' + (d === 1 ? ' ideal' : d === 2 ? ' over' : '');
    pips.appendChild(pip);
  });
  renderChips($('rule-chips'), tree, state);
  $('bend-btn').classList.toggle('hidden', !systemsOf(tree).wire);
  $('repot-btn').classList.toggle('hidden', !systemsOf(tree).roots);
  updateHoverNote();
}
function updateHoverNote() {
  const note = $('hover-note');
  if (!current || mode !== 'playing') { note.innerHTML = '&nbsp;'; return; }
  const i = hoverPad >= 0 ? hoverPad : focusPad;
  const { tree, state } = current;
  const sys = systemsOf(tree);
  if (wireMode && sys.wire) {
    const anchor = sys.wire.join[0];
    const joined = neighboursOf(tree, anchor, state.edges).includes(i);
    note.textContent = i === anchor
      ? 'The ' + tree.pads[anchor].name + ' anchors the copper join — choose another pad'
      : joined
        ? tree.pads[i].name + ' is already joined to ' + tree.pads[anchor].name
        : 'Bend the copper join: ' + tree.pads[anchor].name + ' will join ' +
          tree.pads[i].name + ' · key ' + (i + 1) + ' · bends left ' + state.bendsLeft;
    return;
  }
  const fed = neighboursOf(tree, i, state.edges).map((n) => tree.pads[n].name).join(', ');
  note.textContent = 'Pad ' + (i + 1) + ' · ' + tree.pads[i].name + ' — ' +
    DENSITY_NAMES[state.densities[i]] +
    (state.densities[i] === 0
      ? ' · nothing to take'
      : sys.roots && state.densities[i] === 1 && state.rootHealth <= 0
        ? ' · roots spent — repot (R) before trimming ideal pads'
        : ' · a cut feeds ' + fed + ' · key ' + (i + 1));
}
function highlightPreview() {
  padMeshes.forEach((pm) => {
    if (pm.flashT > 0) return; // absorb flash owns the emissive
    pm.matA.emissive.setHex(0x000000);
    pm.matB.emissive.setHex(0x000000);
    pm.matTip.emissive.setHex(0x000000);
  });
  edgeMeshes.forEach((e) => e.mat.color.setHex(e.wire ? 0x9a6238 : 0x7a5636));
  if (!current || mode !== 'playing') return;
  if (wireMode && systemsOf(current.tree).wire) {
    edgeMeshes.forEach((e) => { if (e.wire) e.mat.color.setHex(0xc73e2c); });
  }
  const i = hoverPad >= 0 ? hoverPad : focusPad;
  const pm = padMeshes[i];
  if (pm && pm.flashT <= 0) { pm.matA.emissive.setHex(0x2a1e08); pm.matB.emissive.setHex(0x2a1e08); pm.matTip.emissive.setHex(0x2a1e08); }
  for (const n of neighboursOf(current.tree, i, current.state.edges)) {
    const npm = padMeshes[n];
    if (npm && npm.flashT <= 0) { npm.matA.emissive.setHex(0x14301e); npm.matB.emissive.setHex(0x14301e); npm.matTip.emissive.setHex(0x14301e); }
  }
  edgeMeshes.forEach((e) => {
    if (e.a === i || e.b === i) e.mat.color.setHex(0xc73e2c);
  });
}
// frame the whole tree at any aspect: lift for tall apexes,
// ease back for wide canopies, further still in portrait
function updateFraming() {
  camTargetYGoal = 2.25 + Math.max(0, currentTopY - 6.0) * 0.6;
  camDistScaleGoal = 1 + Math.max(0, currentTopY - 6.0) * 0.07 +
    Math.max(0, currentSpanX - 6.8) * 0.09;
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  if (aspect < 1.15) {
    camDistScaleGoal *= Math.max(1, currentSpanX / 5.4);
  }
}
// wide trees slide right so the west pads clear the scroll
function playOffset() {
  return (window.innerWidth > 900 ? 1.45 : 0) +
    Math.max(0, currentSpanX - 6.2) * 0.65;
}
function startTree(id) {
  anewArmed = false;
  const tree = treeById(id);
  if (!tree) return false;
  clearTimeout(endTimer);
  current = { tree, state: createState(tree) };
  focusPad = 0;
  hoverPad = -1;
  wireMode = false;
  buildTree(tree, current.state);
  syncPadVisuals(current.state, true);
  mode = 'playing';
  treeOffsetTarget = playOffset();
  $('menu').classList.add('hidden');
  $('endcard').classList.add('hidden');
  $('pause-card').classList.add('hidden');
  $('hud').classList.remove('hidden');
  refreshHud();
  highlightPreview();
  readout('The shears rest open over ' + tree.name + '. Choose a pad, master.');
  banner('Tree ' + tree.roman + ' — ' + tree.name, 1500);
  return true;
}
function toMenu() {
  clearTimeout(endTimer);
  mode = 'menu';
  hoverPad = -1;
  wireMode = false;
  treeOffsetTarget = window.innerWidth > 900 ? 1.75 : 0;
  if (!current) {
    const tree = TREES[0];
    current = { tree, state: createState(tree) };
    buildTree(tree, current.state);
    syncPadVisuals(current.state, true);
  }
  $('hud').classList.add('hidden');
  $('endcard').classList.add('hidden');
  $('pause-card').classList.add('hidden');
  $('menu').classList.remove('hidden');
  renderMenu();
  highlightPreview();
}
function endTree() {
  const { tree, state } = current;
  mode = 'ended';
  const won = state.status === 'won';
  if (won) {
    sfx.win();
    banner('The silhouette holds');
    const order = { S: 3, A: 2, B: 1 };
    if (!best[tree.id] || order[state.rank] > order[best[tree.id]]) {
      best[tree.id] = state.rank;
      saveBest();
    }
  } else {
    sfx.fail();
    banner('The cuts are spent');
  }
  $('end-kicker').textContent = 'Tree ' + tree.roman + ' · ' +
    (won ? 'pressed into the scroll' : 'left for another morning');
  $('end-title').textContent = won ? 'The silhouette holds' : 'The silhouette slips away';
  $('rank-letter').textContent = won ? state.rank : '—';
  const ideal = state.densities.filter((d) => d === 1).length;
  const craft = [
    state.bendsUsed ? state.bendsUsed + ' wire bend' + (state.bendsUsed > 1 ? 's' : '') : '',
    state.repots ? state.repots + ' repot' + (state.repots > 1 ? 's' : '') : '',
  ].filter(Boolean).join(' and ');
  $('end-body').textContent = won
    ? tree.name + ' stands balanced in ' + state.cuts + ' cuts (par ' + tree.par +
      ', budget ' + tree.budget + ')' + (craft ? ', with ' + craft : '') +
      '. Every pad is ideal; the vermilion seal is earned.'
    : 'The budget of ' + tree.budget + ' cuts is spent with ' + ideal + ' of ' +
      tree.pads.length + ' pads ideal. The tree keeps its shape for another morning — ' +
      'shape it again, and mind what each cut feeds.';
  $('end-next').style.display = won && treeById(tree.id + 1) ? '' : 'none';
  endTimer = setTimeout(() => $('endcard').classList.remove('hidden'), 950);
}
function tryTrim(i) {
  anewArmed = false;
  if (!current || mode !== 'playing') return { ok: false, reason: 'not-playing' };
  const { tree, state } = current;
  const result = applyTrim(tree, state, i);
  if (!result.ok) {
    if (result.reason === 'sparse') {
      sfx.denied();
      if (padMeshes[i]) padMeshes[i].pulse = -0.5;
      readout('The ' + tree.pads[i].name.toLowerCase() +
        ' is sparse — there is nothing to take. The cut is not spent.', true);
      floater(padWorld(i), 'sparse', 'absorb');
    } else if (result.reason === 'roots') {
      sfx.denied();
      if (padMeshes[i]) padMeshes[i].pulse = -0.5;
      readout('The roots are spent — trimming the ideal ' +
        tree.pads[i].name.toLowerCase() + ' would tear them. ' +
        'Repot (R, costs a cut) or trim an overgrown pad. The cut is not spent.', true);
      floater(padWorld(i), 'roots spent', 'absorb');
    }
    return { ok: false, reason: result.reason };
  }
  current.state = result.state;
  focusPad = i;
  sfx.snip();
  if (settings.shake) camShake = Math.min(0.35, camShake + 0.16);
  spawnClippings(padWorld(i), 24);
  if (padMeshes[i]) padMeshes[i].pulse = 1;
  floater(padWorld(i), '−1');
  for (const n of result.fed) {
    if (padMeshes[n]) padMeshes[n].pulse = Math.max(padMeshes[n].pulse, 0.7);
    floater(padWorld(n), '+1', 'feed');
  }
  for (const n of result.absorbed) {
    if (padMeshes[n]) { padMeshes[n].flashT = 0.85; padMeshes[n].pulse = 0.9; }
    floater(padWorld(n), 'absorbs', 'absorb');
  }
  syncPadVisuals(current.state);
  refreshHud();
  highlightPreview();
  const names = (list) => list.map((n) => tree.pads[n].name).join(' and ');
  let msg = 'Snip — ' + tree.pads[i].name + ' thins to ' +
    DENSITY_NAMES[current.state.densities[i]] + '.';
  if (result.fed.length) msg += ' ' + names(result.fed) + ' drink' +
    (result.fed.length > 1 ? '' : 's') + ' the vigor and grow' +
    (result.fed.length > 1 ? '' : 's') + '.';
  if (result.absorbed.length) msg += ' ' + names(result.absorbed) +
    ' absorb' + (result.absorbed.length > 1 ? '' : 's') + ' the rest, already overgrown.';
  if (result.season) {
    sfx.season();
    banner('The season turns', 1300);
    for (const n of result.season.fed) {
      if (padMeshes[n]) padMeshes[n].pulse = 1;
      floater(padWorld(n), 'sun +1', 'feed');
    }
    for (const n of result.season.absorbed) floater(padWorld(n), 'sun absorbs', 'absorb');
    msg += ' The season turns — ' +
      (result.season.fed.length
        ? names(result.season.fed) + ' drink' +
          (result.season.fed.length > 1 ? '' : 's') + ' the sun and grow' +
          (result.season.fed.length > 1 ? '' : 's') + '.'
        : names(result.season.absorbed) + ' already overgrown, absorb' +
          (result.season.absorbed.length > 1 ? '' : 's') + ' the sun.');
  }
  if (result.rootStress) {
    msg += ' The roots strain (health ' + current.state.rootHealth + ').';
  }
  readout(msg);
  if (current.state.status !== 'shaping') endTree();
  return {
    ok: true, trimmed: i, fed: result.fed, absorbed: result.absorbed,
    season: result.season, rootStress: result.rootStress,
    rootHealth: current.state.rootHealth,
    status: current.state.status, cuts: current.state.cuts,
    rank: current.state.rank, densities: current.state.densities.slice(),
  };
}
function toggleWireMode(force = null) {
  if (!current || mode !== 'playing' || !systemsOf(current.tree).wire) return false;
  wireMode = force !== null ? force : !wireMode;
  sfx.click();
  const { tree, state } = current;
  if (wireMode) {
    const anchor = tree.pads[systemsOf(tree).wire.join[0]].name;
    readout(state.bendsLeft > 0
      ? 'Bend the copper join: click a pad and the ' + anchor +
        ' will join it instead of ' + tree.pads[state.wirePartner].name +
        '. A bend is not a cut; ' + state.bendsLeft + ' left. B or Esc cancels.'
      : 'No bends left — the copper wire holds its shape.', state.bendsLeft <= 0);
    if (state.bendsLeft <= 0) wireMode = false;
  }
  refreshHud();
  updateHoverNote();
  highlightPreview();
  return wireMode;
}
function tryWire(i) {
  anewArmed = false;
  if (!current || mode !== 'playing') return { ok: false, reason: 'not-playing' };
  const { tree, state } = current;
  const result = applyWire(tree, state, i);
  if (!result.ok) {
    sfx.denied();
    const anchor = systemsOf(tree).wire ? tree.pads[systemsOf(tree).wire.join[0]].name : '';
    const why = {
      'anchor': 'The ' + anchor + ' anchors the copper join — bend it to another pad.',
      'already-joined': tree.pads[i].name + ' is already joined to the ' + anchor + '.',
      'no-bends': 'No bends left — the copper wire holds its shape.',
      'no-wire': 'The copper wire sleeps on this tree.',
    }[result.reason] || 'The wire will not bend that way.';
    readout(why + ' Nothing is spent.', true);
    return { ok: false, reason: result.reason };
  }
  current.state = result.state;
  wireMode = false;
  focusPad = i;
  sfx.wire();
  buildEdges(tree, current.state);
  if (padMeshes[result.anchor]) padMeshes[result.anchor].pulse = 0.9;
  if (padMeshes[i]) padMeshes[i].pulse = 0.9;
  floater(padWorld(i), 'wired', 'feed');
  refreshHud();
  highlightPreview();
  readout('The copper wire bends — ' + tree.pads[result.anchor].name +
    ' now joins ' + tree.pads[i].name + ' instead of ' +
    tree.pads[result.from].name + '. Vigor will flow the new way. Bends left ' +
    current.state.bendsLeft + '.');
  return {
    ok: true, anchor: result.anchor, from: result.from, target: i,
    bendsLeft: current.state.bendsLeft, cuts: current.state.cuts,
    edges: current.state.edges.map(([a, b]) => [a, b]),
  };
}
function tryRepot() {
  anewArmed = false;
  if (!current || mode !== 'playing') return { ok: false, reason: 'not-playing' };
  const { tree, state } = current;
  const result = applyRepot(tree, state);
  if (!result.ok) {
    sfx.denied();
    readout(result.reason === 'sound'
      ? 'The roots are already sound — no repot needed. Nothing is spent.'
      : 'The roots sleep on this tree.', true);
    return { ok: false, reason: result.reason };
  }
  current.state = result.state;
  wireMode = false;
  sfx.repot();
  syncPadVisuals(current.state);
  refreshHud();
  highlightPreview();
  let msg = 'Fresh clay, settled roots — root health ' +
    current.state.rootHealth + '. The repot costs a cut (' +
    (tree.budget - current.state.cuts) + ' left).';
  if (result.season) {
    sfx.season();
    banner('The season turns', 1300);
    const names = (list) => list.map((n) => tree.pads[n].name).join(' and ');
    for (const n of result.season.fed) floater(padWorld(n), 'sun +1', 'feed');
    msg += ' The season turns as you work — ' +
      (result.season.fed.length
        ? names(result.season.fed) + ' grow' +
          (result.season.fed.length > 1 ? '' : 's') + ' in the sun.'
        : 'the crown absorbs the sun.');
  }
  readout(msg);
  if (current.state.status !== 'shaping') endTree();
  return {
    ok: true, health: current.state.rootHealth, cuts: current.state.cuts,
    season: result.season, status: current.state.status,
    densities: current.state.densities.slice(),
  };
}
function renderMenu() {
  const list = $('tree-list');
  list.innerHTML = '';
  for (const tree of TREES) {
    const btn = document.createElement('button');
    btn.className = 'tree-entry';
    btn.innerHTML = '<span class="roman">' + tree.roman + '</span>' +
      '<span class="tname">' + tree.name + '</span>' +
      (best[tree.id] ? '<span class="best">' + best[tree.id] + '</span>' : '');
    btn.addEventListener('click', () => { sfx.click(); startTree(tree.id); });
    list.appendChild(btn);
  }
  for (const sealed of SEALED_TREES) {
    const btn = document.createElement('button');
    btn.className = 'tree-entry sealed';
    btn.disabled = true;
    btn.innerHTML = '<span class="roman">' + sealed.roman + '</span>' +
      '<span class="tname">' + sealed.name + '</span>';
    list.appendChild(btn);
  }
  renderChips($('menu-chips'));
}

// ---------- input: discrete taps only ----------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
function pickPad(ev) {
  pointer.x = (ev.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(ev.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(padMeshes.map((pm) => pm.hit));
  return hits.length ? hits[0].object.userData.padIndex : -1;
}
canvas.addEventListener('pointermove', (ev) => {
  if (mode !== 'playing') return;
  const i = pickPad(ev);
  if (i !== hoverPad) {
    hoverPad = i;
    if (i >= 0) { focusPad = i; sfx.hover(); }
    canvas.style.cursor = i >= 0 ? 'pointer' : 'default';
    updateHoverNote();
    highlightPreview();
  }
});
canvas.addEventListener('pointerdown', (ev) => {
  if (mode !== 'playing') return;
  const i = pickPad(ev);
  if (i >= 0) { if (wireMode) tryWire(i); else tryTrim(i); }
});
function moveFocus(dx, dy) {
  if (!current) return;
  const pads = current.tree.pads;
  const from = pads[focusPad];
  let bestIdx = -1, bestScore = Infinity;
  pads.forEach((pad, i) => {
    if (i === focusPad) return;
    const vx = pad.x - from.x, vy = pad.y - from.y;
    const along = vx * dx + vy * dy;
    if (along <= 0.15) return;
    const score = Math.hypot(vx, vy) + Math.abs(vx * dy - vy * dx) * 1.6 - along * 0.4;
    if (score < bestScore) { bestScore = score; bestIdx = i; }
  });
  if (bestIdx >= 0) {
    focusPad = bestIdx;
    hoverPad = -1;
    sfx.hover();
    updateHoverNote();
    highlightPreview();
  }
}
function togglePause() {
  if (mode === 'playing') {
    mode = 'paused';
    $('pause-card').classList.remove('hidden');
    sfx.click();
  } else if (mode === 'paused') {
    mode = 'playing';
    $('pause-card').classList.add('hidden');
    sfx.click();
  }
}
function toggleMute() {
  settings.muted = !settings.muted;
  saveSettings();
  $('mute-btn').querySelector('span').textContent = settings.muted ? 'Silent' : 'Sound';
  if (!settings.muted) sfx.click();
}
document.addEventListener('keydown', (ev) => {
  const key = ev.key;
  if (key === 'Shift' || key === 'Control' || key === 'Alt' || key === 'Meta') return;
  if (mode === 'menu') {
    if (key === 'Enter' || key === ' ') { ev.preventDefault(); sfx.click(); startTree(firstOpenTree()); }
    return;
  }
  if (key === 'Escape') {
    if (wireMode) { toggleWireMode(false); readout('The wire rests.'); return; }
    sfx.click(); toMenu(); return;
  }
  if (key === 'm' || key === 'M') { toggleMute(); return; }
  if (key === 'p' || key === 'P') { togglePause(); return; }
  if (ev.shiftKey && (key === 'R' || key === 'r')) {
    // double-press guard: a shifted repot must never reset a run;
    // any trim / bend / repot disarms, so only a deliberate pair fires
    if (current && mode === 'playing' && !anewArmed) {
      anewArmed = true;
      readout('Begin ' + current.tree.name + ' anew? Press Shift+R again to confirm — plain R repots.');
      return;
    }
    anewArmed = false;
    if (current) { sfx.click(); startTree(current.tree.id); }
    return;
  }
  if (mode === 'ended') {
    if (key === 'Enter' && current.state.status === 'won' && treeById(current.tree.id + 1)) {
      sfx.click(); startTree(current.tree.id + 1);
    }
    return;
  }
  if (mode !== 'playing') return;
  if (key === 'b' || key === 'B') { ev.preventDefault(); toggleWireMode(); }
  else if ((key === 'r' || key === 'R') && !ev.shiftKey) { ev.preventDefault(); tryRepot(); }
  else if (key === 'ArrowLeft' || key === 'a' || key === 'A') { ev.preventDefault(); moveFocus(-1, 0); }
  else if (key === 'ArrowRight' || key === 'd' || key === 'D') { ev.preventDefault(); moveFocus(1, 0); }
  else if (key === 'ArrowUp' || key === 'w' || key === 'W') { ev.preventDefault(); moveFocus(0, 1); }
  else if (key === 'ArrowDown' || key === 's' || key === 'S') { ev.preventDefault(); moveFocus(0, -1); }
  else if (key === 'Tab') {
    ev.preventDefault();
    focusPad = (focusPad + (ev.shiftKey ? -1 : 1) + current.tree.pads.length) % current.tree.pads.length;
    hoverPad = -1;
    updateHoverNote(); highlightPreview();
  } else if (key === 'Enter' || key === ' ') {
    ev.preventDefault(); if (wireMode) tryWire(focusPad); else tryTrim(focusPad);
  } else if (/^[1-9]$/.test(key)) {
    const i = Number(key) - 1;
    if (i < current.tree.pads.length) { if (wireMode) tryWire(i); else tryTrim(i); }
  }
});
function firstOpenTree() {
  const unshaped = TREES.find((t) => !best[t.id]);
  return unshaped ? unshaped.id : 1;
}
$('bend-btn').addEventListener('click', () => toggleWireMode());
$('repot-btn').addEventListener('click', () => tryRepot());
$('restart-btn').addEventListener('click', () => { if (current) { sfx.click(); startTree(current.tree.id); } });
$('pause-btn').addEventListener('click', togglePause);
$('mute-btn').addEventListener('click', toggleMute);
$('menu-btn').addEventListener('click', () => { sfx.click(); toMenu(); });
$('begin-btn').addEventListener('click', () => { sfx.click(); startTree(firstOpenTree()); });
$('resume-btn').addEventListener('click', togglePause);
$('pause-menu-btn').addEventListener('click', () => { sfx.click(); toMenu(); });
$('end-next').addEventListener('click', () => {
  if (current && treeById(current.tree.id + 1)) { sfx.click(); startTree(current.tree.id + 1); }
});
$('end-replay').addEventListener('click', () => { if (current) { sfx.click(); startTree(current.tree.id); } });
$('end-menu').addEventListener('click', () => { sfx.click(); toMenu(); });

// settings controls
function syncSettingsUi() {
  $('set-shake').checked = settings.shake;
  $('set-flash').checked = settings.flash;
  $('set-volume').value = Math.round(settings.volume * 100);
  $('mute-btn').querySelector('span').textContent = settings.muted ? 'Silent' : 'Sound';
}
$('set-shake').addEventListener('change', (ev) => { settings.shake = ev.target.checked; saveSettings(); });
$('set-flash').addEventListener('change', (ev) => { settings.flash = ev.target.checked; saveSettings(); });
$('set-volume').addEventListener('input', (ev) => {
  settings.volume = Number(ev.target.value) / 100;
  saveSettings();
});

// ---------- resize + main loop ----------
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  camDist = camera.aspect >= 1.55 ? 11.6 : camera.aspect >= 1.15 ? 13.4 : 23;
  updateFraming();
  if (mode === 'menu') treeOffsetTarget = w > 900 ? 1.75 : 0;
  else if (mode === 'playing' || mode === 'paused' || mode === 'ended') {
    treeOffsetTarget = playOffset();
  }
}
window.addEventListener('resize', resize);
resize();

let lastTime = performance.now();
let elapsed = 0;
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (mode !== 'paused') elapsed += dt;
  const t = elapsed;
  // tree slides right of the scroll; gentle breathing sway
  treeOffsetX += (treeOffsetTarget - treeOffsetX) * Math.min(1, dt * 3.2);
  treeGroup.position.x = treeOffsetX;
  treeGroup.rotation.y = Math.sin(t * 0.16) * 0.035;
  padMeshes.forEach((pm, i) => {
    if (pm.flashT > 0) {
      pm.flashT -= dt;
      const k = Math.max(0, pm.flashT / 0.85);
      const glow = Math.floor(0x8a * k) << 16 | Math.floor(0x5f * k) << 8;
      pm.matA.emissive.setHex(glow);
      pm.matB.emissive.setHex(glow);
      pm.matTip.emissive.setHex(glow);
      if (pm.flashT <= 0) highlightPreview();
    }
    pm.pulse = Math.max(0, pm.pulse - dt * 2.4);
    const target = pm.targetScale * (1 + pm.pulse * 0.13);
    const cur = pm.group.scale.x;
    pm.group.scale.setScalar(cur + (target - cur) * Math.min(1, dt * 9));
    pm.group.rotation.z = Math.sin(t * 0.9 + pm.swayPhase) * 0.02;
    pm.group.position.y = current.tree.pads[i].y + Math.sin(t * 0.8 + pm.swayPhase) * 0.025;
    pm.blobs.forEach((blob) => {
      const ds = blob.userData.densityScale ?? 1;
      const bs = blob.userData.baseScale;
      const k = blob.scale.x / Math.max(0.001, bs.x);
      const nk = k + (ds - k) * Math.min(1, dt * 7);
      blob.scale.set(bs.x * nk, bs.y * nk, bs.z * nk);
    });
  });
  // rings billboard around focused / hovered pads
  const placeRing = (ring, i, visible) => {
    if (!ring) return;
    ring.visible = visible && !!current;
    if (!ring.visible) return;
    const pad = current.tree.pads[i];
    ring.position.set(pad.x, pad.y, pad.z + 0.55);
    ring.quaternion.copy(camera.quaternion);
    const s = (padMeshes[i] ? padMeshes[i].targetScale : 1) *
      (1 + Math.sin(t * 3.2) * 0.03);
    ring.scale.set(s, s * 0.72, s);
  };
  placeRing(focusRing, focusPad, mode === 'playing');
  placeRing(hoverRing, hoverPad, mode === 'playing' && hoverPad >= 0 && hoverPad !== focusPad);
  // pollen drift
  const pos = pollenGeo.attributes.position.array;
  for (let i = 0; i < POLLEN; i++) {
    pos[i * 3] += Math.sin(t * 0.5 + pollenSeed[i]) * dt * 0.14;
    pos[i * 3 + 1] += Math.cos(t * 0.34 + pollenSeed[i] * 1.7) * dt * 0.1;
  }
  pollenGeo.attributes.position.needsUpdate = true;
  // petals fall and reset
  for (const petal of petals) {
    if (mode === 'paused') break;
    petal.position.y -= petal.userData.speed * dt;
    petal.position.x += Math.sin(t * 1.4 + petal.userData.phase) * dt * 0.55;
    petal.rotation.x += dt * 1.6;
    petal.rotation.z += dt * 0.9;
    if (petal.position.y < -3.2) {
      petal.position.y = 7.5;
      petal.position.x = petal.userData.x;
    }
  }
  // clippings fall to the bench
  for (const clip of clippings) {
    if (!clip.visible || mode === 'paused') continue;
    clip.userData.life -= dt;
    clip.userData.vel.y -= 3.4 * dt;
    clip.userData.vel.multiplyScalar(1 - dt * 0.7);
    clip.position.addScaledVector(clip.userData.vel, dt);
    clip.rotation.x += clip.userData.rot.x * dt;
    clip.rotation.y += clip.userData.rot.y * dt;
    if (clip.position.y < -1.45) {
      clip.position.y = -1.45;
      clip.userData.vel.set(0, 0, 0);
      clip.rotation.x = -Math.PI / 2;
    }
    if (clip.userData.life <= 0) clip.visible = false;
  }
  // occasional birdsong once audio is unlocked
  if (audioCtx && t > nextBirdAt) {
    nextBirdAt = t + 6 + Math.random() * 7;
    sfx.bird();
  }
  // camera: slow drift + trauma shake
  camShake = Math.max(0, camShake - dt * 1.6);
  const shakeAmp = settings.shake ? camShake * camShake * 0.5 : 0;
  camTargetY += (camTargetYGoal - camTargetY) * Math.min(1, dt * 2.6);
  camDistScale += (camDistScaleGoal - camDistScale) * Math.min(1, dt * 2.6);
  camera.position.set(
    Math.sin(t * 0.11) * 0.55 + (Math.random() - 0.5) * shakeAmp,
    camTargetY + 1.15 + Math.sin(t * 0.09) * 0.18 + (Math.random() - 0.5) * shakeAmp,
    camDist * camDistScale);
  camera.lookAt(camTarget.x + treeOffsetX * 0.38, camTargetY, 0);
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);

// ---------- boot + test hook ----------
syncSettingsUi();
const levelParam = Number(params.get('level'));
if (levelParam >= 1 && levelParam <= TREES.length) {
  startTree(levelParam);
} else {
  current = { tree: TREES[0], state: createState(TREES[0]) };
  buildTree(TREES[0], current.state);
  syncPadVisuals(current.state, true);
  toMenu();
}
window.__bonsai = {
  version: VERSION,
  mode: () => mode,
  state: () => current ? {
    tree: current.tree.id,
    roman: current.tree.roman,
    densities: current.state.densities.slice(),
    cuts: current.state.cuts,
    cutsLeft: current.tree.budget - current.state.cuts,
    par: current.tree.par,
    budget: current.tree.budget,
    status: current.state.status,
    rank: current.state.rank,
    ideal: current.state.densities.filter((d) => d === 1).length,
    focus: focusPad,
    edges: current.state.edges.map(([a, b]) => [a, b]),
    bendsLeft: current.state.bendsLeft,
    bendsUsed: current.state.bendsUsed,
    wirePartner: current.state.wirePartner,
    wireMode,
    rootHealth: current.state.rootHealth,
    repots: current.state.repots,
    seasonIn: systemsOf(current.tree).seasons
      ? SEASON_EVERY - (current.state.cuts % SEASON_EVERY) : null,
  } : null,
  startLevel: (n) => startTree(n),
  trimPad: (i) => tryTrim(i),
  wirePad: (i) => tryWire(i),
  toggleWire: () => toggleWireMode(),
  repot: () => tryRepot(),
  focusPad: (i) => { focusPad = i; hoverPad = -1; updateHoverNote(); highlightPreview(); return focusPad; },
  legal: () => (current ? legalTrims(current.tree, current.state) : []),
  settings: () => ({ ...settings }),
  menu: () => toMenu(),
};
