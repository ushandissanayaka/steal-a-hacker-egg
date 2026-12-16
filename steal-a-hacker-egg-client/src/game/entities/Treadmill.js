// The treadmill in front of every frame: run on it to train your Speed. A rounded deck whose belt
// scrolls glowing chevrons, handrails along both sides, and for a console a monitor on a stand, its
// screen lit with a running man, the treadmill's name and its Speed per step. Every level changes the
// deck's colours and corners (PHONE_LOOK, a name kept from older saves).
//
// It has the basic level and 5 upgrades (TREADMILLS in shopData). Every upgrade makes the treadmill
// itself bigger, puts a bigger and higher holo display over its console (its level and Speed per step),
// adds more rising sparks, and puts magic walls round it in its own colour (magicWalls): a magic
// circle on its floor with a round wall of glowing runes standing on it, and a floating ring of runes
// a little over it. Each level they grow taller and grander: rune crystals on the wall (2+), a beam
// of light (3+), a second floating ring (4+), more runes, star points and shards every level.
//
// Built in world units, standing on the ground at its middle. The runner faces local +Z (towards the
// console); the belt runs along Z. The outer side (away from the frame's gate) is local -X.

import * as THREE from 'three';
import { TREADMILLS } from '../systems/shopData.js';
import { Voxels } from '../util/bake.js';
import { canvasTexture, drawOutlinedText, FONT_TITLE } from '../util/canvasText.js';
import { formatMoney } from '../../shared/gameData.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// each level's phone: deck body, its rim, corner radius, the console screen's colours, and the kind
const PHONE_LOOK = [
  { body: '#1c2233', rim: '#2e3650', r: 1.1, sky: ['#2a7aff', '#7a3aff'], kind: 'slab' },
  { body: '#1a3a8a', rim: '#2a5ad8', r: 1.4, sky: ['#5ad84a', '#1a8a3a'], kind: 'keypad' },
  { body: '#141a2e', rim: '#2a3a6a', r: 1.0, sky: ['#19c8ff', '#1a3ad8'], kind: 'pro' },
  { body: '#5a5448', rim: '#8a8478', r: 0.9, sky: ['#ffb43a', '#e8642a'], kind: 'fold' },
  { body: '#cfe8f8', rim: '#ffffff', r: 0.35, sky: ['#5ae8ff', '#3a7aff'], kind: 'ultra' },
  { body: '#1a0c38', rim: '#3a1a7a', r: 0.8, sky: ['#ff3ad8', '#5a1aff'], kind: 'gaming' },
];

// the console's screen: mail / a running man / a bell, the treadmill's name and its Speed per step,
// and a progress bar
function consoleTexture(level, d, look) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 320;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 512, 320);
  sky.addColorStop(0, look.sky[0]); sky.addColorStop(1, look.sky[1]);
  g.fillStyle = sky; g.fillRect(0, 0, 512, 320);
  g.fillStyle = 'rgba(255,255,255,0.12)';
  g.beginPath(); g.ellipse(120, 40, 260, 120, -0.3, 0, Math.PI * 2); g.fill();
  g.textBaseline = 'middle';
  // mail
  g.lineWidth = 7; g.strokeStyle = '#ffffff'; g.lineJoin = 'round';
  g.strokeRect(40, 86, 86, 62);
  g.beginPath(); g.moveTo(40, 86); g.lineTo(83, 124); g.lineTo(126, 86); g.stroke();
  g.fillStyle = '#ff3a5a'; g.beginPath(); g.arc(126, 86, 11, 0, Math.PI * 2); g.fill();
  // a running man
  g.strokeStyle = '#ffffff'; g.lineWidth = 13; g.lineCap = 'round';
  g.beginPath(); g.arc(262, 70, 15, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill();
  g.beginPath(); g.moveTo(255, 94); g.lineTo(240, 138); g.stroke();                       // body
  g.beginPath(); g.moveTo(240, 138); g.lineTo(268, 160); g.lineTo(262, 190); g.stroke();  // front leg
  g.beginPath(); g.moveTo(240, 138); g.lineTo(220, 162); g.lineTo(196, 158); g.stroke();  // back leg
  g.beginPath(); g.moveTo(252, 104); g.lineTo(286, 116); g.lineTo(300, 98); g.stroke();   // front arm
  g.beginPath(); g.moveTo(252, 104); g.lineTo(222, 112); g.lineTo(210, 132); g.stroke();  // back arm
  // a bell, ringing
  g.fillStyle = '#ffffff';
  g.beginPath(); g.moveTo(400, 82); g.quadraticCurveTo(372, 86, 372, 124); g.lineTo(362, 140); g.lineTo(438, 140); g.lineTo(428, 124); g.quadraticCurveTo(428, 86, 400, 82); g.fill();
  g.beginPath(); g.arc(400, 148, 9, 0, Math.PI * 2); g.fill();
  g.lineWidth = 6;
  for (const s of [-1, 1]) { g.beginPath(); g.arc(400, 112, 48, s > 0 ? -0.6 : Math.PI - 0.35, s > 0 ? 0.35 : Math.PI + 0.6); g.stroke(); }
  // the treadmill's name and Speed per step
  drawOutlinedText(g, d.name, 256, 236, { size: 40, weight: 800, fill: '#ffffff', stroke: 'rgba(0,0,0,0.55)', strokeWidth: 7 });
  drawOutlinedText(g, `Lv ${level + 1} · +${short(d.perRep)} Speed / step`, 256, 278, { size: 28, weight: 800, fill: '#7dff5a', stroke: 'rgba(0,0,0,0.6)', strokeWidth: 6 });
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.roundRect(156, 302, 200, 8, 4); g.fill();
  return canvasTexture(c);
}

export const TREADMILL = { halfW: 4, halfL: 8.5, top: 0.9 }; // the basic one's belt; players stand on its top
const GROW = [1, 1.12, 1.25, 1.4, 1.55, 1.72];                   // how much bigger each level is
export const TREAD_LEVELS = GROW.length;

// The size of the belt at a level (the top stays under the 1.6 a player can step up).
export function treadmillSize(level = 0) {
  const k = GROW[Math.max(0, Math.min(GROW.length - 1, level))];
  return { halfW: TREADMILL.halfW * k, halfL: TREADMILL.halfL * k, top: TREADMILL.top * k, k };
}

let glowMat = null;
const glowMaterial = () => (glowMat ??= new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
const short = (n) => formatMoney(n).slice(1);

// the belt: dark rubber with lit chevrons pointing to the console
function beltTexture(color) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#121520';
  g.fillRect(0, 0, 64, 128);
  g.fillStyle = '#1b1f2b';
  for (let y = 0; y < 128; y += 16) g.fillRect(0, y, 64, 4);
  g.strokeStyle = color;
  g.lineWidth = 9;
  g.lineCap = 'round';
  for (const y of [14, 78]) {
    g.beginPath(); g.moveTo(10, y); g.lineTo(32, y + 22); g.lineTo(54, y); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// the holo display: the level, the treadmill's name and its Speed per step
function displayTexture(level, d) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 288;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(6,10,24,0.94)';
  g.beginPath(); g.roundRect(6, 6, 500, 276, 26); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.045)';
  for (let y = 16; y < 276; y += 8) g.fillRect(14, y, 484, 3);
  g.lineWidth = 10; g.strokeStyle = d.bar;
  g.beginPath(); g.roundRect(6, 6, 500, 276, 26); g.stroke();
  drawOutlinedText(g, `Treadmill Lv.${level + 1}`, 256, 72, { size: 60, font: FONT_TITLE, weight: 400, fill: '#ffffff', stroke: '#0b1030', strokeWidth: 9 });
  drawOutlinedText(g, d.name.toUpperCase(), 256, 146, { size: 50, weight: 800, fill: d.bar, stroke: '#0b1030', strokeWidth: 8 });
  drawOutlinedText(g, `+${short(d.perRep)} Speed / step`, 256, 220, { size: 48, weight: 800, fill: '#ffe14a', stroke: '#0b1030', strokeWidth: 8 });
  return canvasTexture(c);
}

function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.8)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

// ---------------------------------------------------------------- the magic walls of each upgrade

const rgba = (hex, a) => { const c = new THREE.Color(hex); return `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`; };
const seeded = (seed) => { let s = seed * 9301 + 49297; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

// a rune: a few strokes joining the points of a 3x3 grid, sometimes with a ring or a dot
function drawRune(g, cx, cy, r, rnd) {
  const pt = () => [cx + (Math.floor(rnd() * 3) - 1) * r * 0.8, cy + (Math.floor(rnd() * 3) - 1) * r];
  g.beginPath();
  let [x, y] = pt();
  g.moveTo(x, y);
  for (let i = 0, n = 3 + Math.floor(rnd() * 3); i < n; i++) { [x, y] = pt(); g.lineTo(x, y); }
  g.stroke();
  if (rnd() < 0.35) { g.beginPath(); g.arc(cx, cy, r * 0.42, 0, Math.PI * 2); g.stroke(); }
  if (rnd() < 0.4) { g.beginPath(); g.arc(cx + (rnd() - 0.5) * r, cy - r * 0.7, 3, 0, Math.PI * 2); g.fill(); }
}

// The strip that wraps round a wall (it tiles across): a lattice of diamonds, glowing bands with a row
// of runes between them, little diamonds floating above. band: lit in the middle and fading to both
// edges (the floating ring); otherwise bright at its foot and fading towards its top (the wall).
function runeWallTexture(color, level, seed, band = false) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const g = c.getContext('2d');
  const rnd = seeded(seed);
  const grad = g.createLinearGradient(0, 256, 0, 0);
  if (band) { grad.addColorStop(0, rgba(color, 0)); grad.addColorStop(0.5, rgba(color, 0.55)); grad.addColorStop(1, rgba(color, 0)); }
  else { grad.addColorStop(0, rgba(color, 1)); grad.addColorStop(0.5, rgba(color, 0.45)); grad.addColorStop(1, rgba(color, 0.02)); }
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 256);
  // the lattice
  g.strokeStyle = 'rgba(255,255,255,0.16)';
  g.lineWidth = 2;
  for (let x = -256; x <= 1024 + 256; x += 64) {
    g.beginPath(); g.moveTo(x, 256); g.lineTo(x + 256, 0); g.moveTo(x, 256); g.lineTo(x - 256, 0); g.stroke();
  }
  // the glowing bands, and the runes between them
  const y0 = band ? 92 : 150, y1 = band ? 164 : 214;
  g.shadowColor = color; g.shadowBlur = 16;
  g.strokeStyle = '#ffffff'; g.fillStyle = '#ffffff';
  const line = (y, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); };
  line(y0, 3); line(y1, 3);
  if (!band) line(246, 7);
  else { line(y0 - 14, 1.5); line(y1 + 14, 1.5); }
  g.lineWidth = 3.5; g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 0; i < 16; i++) {
    drawRune(g, i * 64 + 32, (y0 + y1) / 2, 20, rnd);
    // a small diamond between each two runes, on the band
    const dx = i * 64;
    g.beginPath(); g.moveTo(dx, (y0 + y1) / 2 - 7); g.lineTo(dx + 5, (y0 + y1) / 2); g.lineTo(dx, (y0 + y1) / 2 + 7); g.lineTo(dx - 5, (y0 + y1) / 2); g.closePath(); g.fill();
  }
  // diamonds and sparks floating above (more at the higher levels)
  if (!band) for (let i = 0, n = 10 + level * 4; i < n; i++) {
    const x = rnd() * 1024, y = 30 + rnd() * 100, s = 3 + rnd() * 6;
    g.globalAlpha = 0.35 + (y / 130) * 0.6;
    g.beginPath(); g.moveTo(x, y - s * 1.6); g.lineTo(x + s, y); g.lineTo(x, y + s * 1.6); g.lineTo(x - s, y); g.closePath(); g.fill();
  }
  g.globalAlpha = 1;
  const t = canvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

// The magic circle on the ground: rings, a band of runes, a star with as many points as the level
// gives, and a glowing heart.
function magicCircleTexture(color, level) {
  const S = 1024, C = S / 2;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const rnd = seeded(level * 31 + 5);
  const glow = g.createRadialGradient(C, C, 0, C, C, C);
  glow.addColorStop(0, rgba(color, 0.35)); glow.addColorStop(0.6, rgba(color, 0.12)); glow.addColorStop(0.97, rgba(color, 0.3)); glow.addColorStop(1, rgba(color, 0));
  g.fillStyle = glow;
  g.fillRect(0, 0, S, S);
  g.shadowColor = color; g.shadowBlur = 18;
  g.strokeStyle = '#ffffff'; g.fillStyle = '#ffffff';
  g.lineCap = 'round'; g.lineJoin = 'round';
  const ring = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(C, C, r, 0, Math.PI * 2); g.stroke(); };
  ring(500, 8); ring(470, 3); ring(388, 3); ring(370, 6);
  // the runes round the band between the outer rings
  g.lineWidth = 4;
  const nR = 24 + level * 4;
  for (let i = 0; i < nR; i++) {
    const a = (i / nR) * Math.PI * 2;
    g.save(); g.translate(C + Math.cos(a) * 429, C + Math.sin(a) * 429); g.rotate(a + Math.PI / 2);
    drawRune(g, 0, 0, 16, rnd);
    g.restore();
  }
  // the star: two overlapping polygons joining every second point
  const n = 4 + level;
  g.lineWidth = 5;
  for (const off of [0, Math.PI / n]) {
    g.beginPath();
    for (let i = 0; i <= n; i++) { const a = off + (i * 2 * Math.PI * 2) / (n * 2) - Math.PI / 2; const f = i ? 'lineTo' : 'moveTo'; g[f](C + Math.cos(a) * 370, C + Math.sin(a) * 370); }
    g.stroke();
  }
  ring(210, 4); ring(190, 2);
  // little circles on the star's points
  for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n - Math.PI / 2; g.lineWidth = 3; g.beginPath(); g.arc(C + Math.cos(a) * 370, C + Math.sin(a) * 370, 18, 0, Math.PI * 2); g.stroke(); }
  // the heart
  const h = g.createRadialGradient(C, C, 0, C, C, 150);
  h.addColorStop(0, 'rgba(255,255,255,0.7)'); h.addColorStop(0.4, rgba(color, 0.4)); h.addColorStop(1, rgba(color, 0));
  g.fillStyle = h; g.beginPath(); g.arc(C, C, 150, 0, Math.PI * 2); g.fill();
  return canvasTexture(c);
}

// Round the upgraded treadmill: a magic circle on its floor and a round wall of glowing runes standing
// on it, and a little above the treadmill a floating ring of runes (two from the 4th upgrade on)
// turning the other way, with shards of crystal circling round. All in the treadmill's own colour,
// and grander every level. The walls are light: you walk through them. ctx.intro() makes them rise
// out of the ground (when the treadmill has just been upgraded).
function magicWalls(ctx, level) {
  const { g, W, L, T, anim, mats, d } = ctx;
  const col = d.bar;
  const add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false };
  const mat = (extra) => { const m = new THREE.MeshBasicMaterial({ ...add, ...extra }); mats.push(m); return m; };
  // A true circle round the treadmill's middle, just big enough to take in the whole deck and the holo
  // display's posts (the display's size and place as buildTreadmill makes it), so nothing pokes
  // through it. It stays clear of the frame: the treadmill starts TREAD_FRONT out from it, so the
  // circle's near edge is still about 5 units in front of the frame's stage and stairs at every level.
  const Dw = 6.5 + level * 2.6, Dz = L + 1.4, Dy = T + 6 + level * 1.7;
  const R = Math.max(Math.hypot(W, L), Math.hypot(Dw / 2, Dz + 0.8)) + 1.2;
  const RX = R, RZ = R;
  const fx = new THREE.Group();
  g.add(fx);
  // a thin glowing line round an oval (rx by rz) at height y
  const oval = (parent, rx, rz, y, th, m) => {
    const pts = [];
    for (let i = 0; i < 96; i++) { const a = (i / 96) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * rx, y, Math.sin(a) * rz)); }
    const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 192, th, 5, true), m);
    parent.add(o);
    return o;
  };

  // the magic circle on the floor
  const circleM = mat({ map: magicCircleTexture(col, level), opacity: 0.95 });
  circleM.map.center.set(0.5, 0.5);
  const circle = new THREE.Mesh(new THREE.CircleGeometry(1, 72), circleM);
  circle.rotation.x = -Math.PI / 2;
  circle.scale.set(RX + 1.2, RZ + 1.2, 1);
  circle.position.y = 0.14;
  circle.renderOrder = 1;
  fx.add(circle);

  // the round wall on it (all the way round)
  const wallH = 3.6 + level * 0.8;
  const wallTex = runeWallTexture(col, level, 11 + level);
  const around = Math.PI * (RX + RZ);
  wallTex.repeat.x = Math.max(3, Math.round(around / (wallH * 4)));
  const wallM = mat({ map: wallTex });
  const wall = new THREE.Group();
  const wallMesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, wallH, 96, 1, true), wallM);
  wallMesh.position.y = wallH / 2;
  wallMesh.renderOrder = 2;
  wall.add(wallMesh);
  wallMesh.scale.set(RX, 1, RZ);
  fx.add(wall);
  // a ring of light at its foot, and one along its top
  const edgeM = mat({ color: col });
  oval(wall, RX, RZ, 0.15, 0.12, edgeM);
  oval(wall, RX, RZ, wallH, 0.07, edgeM);
  oval(wall, RX, RZ, wallH * 0.62, 0.04, edgeM);
  // glowing rune posts round the wall (from the 2nd upgrade on), more every level
  const posts = [];
  if (level >= 2) {
    const n = 2 + level * 2, postM = mat({ color: col, opacity: 0.9 });
    const geo = new THREE.OctahedronGeometry(0.55, 0);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const p = new THREE.Mesh(geo, postM);
      p.scale.set(1, 2.2, 1);
      p.position.set(Math.cos(a) * RX, wallH + 1.2, Math.sin(a) * RZ);
      fx.add(p);
      posts.push({ p, ph: i * 1.3 });
    }
  }

  // the floating ring(s) a little over the treadmill, turning the other way
  const rings = [];
  for (let k = 0, n = level >= 4 ? 2 : 1; k < n; k++) {
    const rx = Math.hypot(W, L) + 0.8 + k * 1.4, rz = rx, h = 1.3 + level * 0.22; // round, just round the deck
    const tex = runeWallTexture(col, level, 101 + level * 7 + k, true);
    tex.repeat.x = Math.max(3, Math.round((Math.PI * (rx + rz)) / (h * 4)));
    const ring = new THREE.Group();
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, h, 96, 1, true), mat({ map: tex }));
    band.renderOrder = 2;
    ring.add(band);
    band.scale.set(rx, 1, rz);
    for (const y of [-h / 2, h / 2]) oval(ring, rx, rz, y, 0.06, edgeM);
    const y = Math.min(T + 7 + level * 0.35 + k * 2.4, Dy - h / 2 - 0.5); // (always under the holo display)
    ring.position.y = y;
    fx.add(ring);
    rings.push({ ring, tex, y, dir: k % 2 ? 1 : -1, ph: k * 2 });
  }

  // crystal shards circling between the wall and the ring
  const shards = [], shardM = mat({ color: '#ffffff', opacity: 0.95 });
  const sGeo = new THREE.OctahedronGeometry(0.32, 0);
  for (let i = 0, n = 6 + level * 3; i < n; i++) {
    const m = new THREE.Mesh(sGeo, i % 3 ? edgeM : shardM);
    m.scale.y = 1.8;
    fx.add(m);
    shards.push({ m, a: (i / n) * Math.PI * 2, y: wallH + 0.5 + (i % 4) * ((T + 6 - wallH) / 4), sp: 0.25 + (i % 3) * 0.12 });
  }

  // a beam of light rising out of the circle's heart (from the 3rd upgrade on)
  if (level >= 3) {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 2.4, 18 + level * 3, 24, 1, true), mat({ color: col, opacity: 0.16 }));
    beam.position.set(0, (18 + level * 3) / 2, 0);
    fx.add(beam);
  }

  // rising out of the ground when just upgraded
  let rise = 1;
  ctx.intro = () => { rise = 0; };
  const speed = 1 + level * 0.25;
  anim.push((dt, t) => {
    if (rise < 1) {
      rise = Math.min(1, rise + dt / 1.6);
      const e = 1 - Math.pow(1 - rise, 3);
      wall.scale.y = Math.max(0.01, e);
      circle.scale.set((RX + 1.2) * (0.3 + 0.7 * e), (RZ + 1.2) * (0.3 + 0.7 * e), 1);
      circleM.opacity = 0.95 + (1 - e) * 2;
    }
    const e = 1 - Math.pow(1 - rise, 3);
    circleM.map.rotation += dt * 0.12 * speed;
    wallTex.offset.x += dt * 0.025 * speed;
    wallM.opacity = 0.8 + Math.sin(t * 2.2) * 0.2;
    for (const r of rings) {
      r.tex.offset.x -= dt * 0.06 * speed * r.dir;
      r.ring.position.y = r.y * e + Math.sin(t * 1.4 + r.ph) * 0.35;
      r.ring.visible = e > 0.05;
    }
    for (const s of shards) {
      s.a += dt * s.sp * speed;
      s.m.position.set(Math.cos(s.a) * (RX - 0.6), s.y * e + Math.sin(t * 2 + s.a * 3) * 0.4, Math.sin(s.a) * (RZ - 0.6));
      s.m.rotation.y += dt * 3;
    }
    for (const p of posts) { p.p.position.y = (wallH + 1.2) * e + Math.sin(t * 1.8 + p.ph) * 0.3; p.p.rotation.y += dt * 1.5; }
  });
}


// ---------------------------------------------------------------- the treadmill

export function buildTreadmill(level = 0) {
  level = Math.max(0, Math.min(TREADMILLS.length - 1, level));
  const d = TREADMILLS[level];
  const size = treadmillSize(level);
  const { halfW: W0, halfL: L0, top: T0 } = TREADMILL;
  const g = new THREE.Group();
  const body = new THREE.Group();     // the treadmill itself, built at the basic size and grown
  body.scale.setScalar(size.k);
  g.add(body);
  const mats = [];
  const lambert = (c, extra = {}) => { const m = new THREE.MeshLambertMaterial({ color: c, ...extra }); mats.push(m); return m; };
  const basic = (c, extra = {}) => { const m = new THREE.MeshBasicMaterial({ color: c, toneMapped: false, ...extra }); mats.push(m); return m; };
  const box = (x, y, z, w, h, dd, mat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), mat);
    m.position.set(x, y + h / 2, z);
    m.castShadow = true;
    m.receiveShadow = true;
    body.add(m);
    return m;
  };

  const look = PHONE_LOOK[level] || PHONE_LOOK[0];
  const accent = basic(d.bar);
  const shell = new THREE.MeshStandardMaterial({ color: look.body, roughness: 0.32, metalness: 0.35 });
  const rim = new THREE.MeshStandardMaterial({ color: look.rim, roughness: 0.25, metalness: 0.6 });
  mats.push(shell, rim);
  const piece = (geo, m, x, y, z) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = true; o.receiveShadow = true;
    body.add(o);
    return o;
  };
  const rbox = (w, h, dd, r) => new RoundedBoxGeometry(w, h, dd, 4, Math.max(0.01, Math.min(r, w / 2, h / 2, dd / 2) - 0.005));

  // the deck: a rounded platform. Its metal rim, then the body, then the dark top the belt runs on.
  const DW = W0 * 2 + 1.6, DL = L0 * 2 + 1.6;
  piece(rbox(DW + 0.24, T0 - 0.12, DL + 0.24, look.r + 0.12), rim, 0, (T0 - 0.12) / 2, 0);
  piece(rbox(DW, T0 - 0.04, DL, look.r), shell, 0, (T0 - 0.04) / 2 + 0.02, 0);
  // a glowing line round its foot, like light spilling from under it
  box(0, 0, 0, DW + 0.5, 0.08, DL + 0.5, accent);
  // the dark top with a thin edge round it (the belt sits on it)
  piece(rbox(DW - 0.7, 0.06, DL - 0.7, Math.max(0.2, look.r - 0.35)), lambert('#05070c'), 0, T0 - 0.08, 0);
  // lit strips along both sides of the belt, and round wheels at the back corners
  for (const s of [-1, 1]) {
    box(s * (W0 - 0.1), T0 - 0.06, 0, 0.22, 0.06, L0 * 2 - 0.4, accent);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.3, 20), lambert('#9aa2b4'));
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(s * (DW / 2 + 0.2), 0.62, -DL / 2 + 1.6);
    body.add(wheel);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.34, 14), lambert('#3a3e4a'));
    hub.rotation.z = Math.PI / 2; hub.position.copy(wheel.position); body.add(hub);
  }

  // the top levels' extras: neon stripes and side bumpers on the deck
  if (look.kind === 'gaming') {
    for (const s of [-1, 1]) {
      piece(rbox(0.5, 0.5, 2.2, 0.2), accent, s * (DW / 2 + 0.1), T0 * 0.6, -DL / 2 + 2.2);
      box(s * (DW / 2 - 0.5), T0 - 0.06, 0, 0.12, 0.08, DL - 2.4, basic(s > 0 ? '#3affd8' : '#ff3ad8'));
    }
  }

  // the belt with its lit chevrons, scrolling while someone runs
  const beltMap = beltTexture(d.bar);
  beltMap.repeat.set(1, 4);
  const belt = new THREE.Mesh(new THREE.PlaneGeometry(W0 * 2 - 1.4, L0 * 2 - 0.6), new THREE.MeshBasicMaterial({ map: beltMap, toneMapped: false }));
  mats.push(belt.material);
  belt.rotation.x = -Math.PI / 2;
  belt.position.y = T0 - 0.03;
  body.add(belt);

  // handrails: an upright at each front corner, a rail back along each side, a post at its end
  const postMat = new THREE.MeshStandardMaterial({ color: look.rim, roughness: 0.3, metalness: 0.6 });
  mats.push(postMat);
  const CZ = L0 - 0.6, CH = 5.6;
  for (const s of [-1, 1]) {
    piece(rbox(0.45, CH - T0, 0.45, 0.2), postMat, s * (W0 - 0.1), T0 + (CH - T0) / 2, CZ);
    piece(rbox(0.38, 0.38, 8, 0.18), postMat, s * (W0 - 0.1), CH - 1.6, CZ - 4);
    box(s * (W0 - 0.1), CH - 1.42, CZ - 4, 0.4, 0.06, 7.6, accent);
    piece(rbox(0.32, CH - 1.8 - T0, 0.32, 0.14), postMat, s * (W0 - 0.1), T0 + (CH - 1.8 - T0) / 2, CZ - 7.9);
  }

  // the console: a monitor on a stand, tilted back towards the runner, its screen lit
  const PW = W0 * 1.55, PH = PW * 0.66;
  const cons = new THREE.Group();
  cons.position.set(0, CH + 0.7, CZ + 0.6);
  cons.rotation.x = 0.32;                       // leaning back, its screen facing the runner (-z)
  body.add(cons);
  piece(rbox(1.0, CH - T0 + 0.2, 0.6, 0.25), postMat, 0, T0 + (CH - T0) / 2, CZ + 0.8); // its stand
  const screenTex = consoleTexture(level, d, look);
  const scrMat = new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false });
  mats.push(scrMat);
  const panels = [0];
  for (const s of panels) {
    const p = new THREE.Group();
    p.position.x = s * PW * 0.5;
    if (s) p.rotation.y = -s * 0.32;            // a foldable stands half open, like a book
    cons.add(p);
    const ph = new THREE.Mesh(rbox(PW + 0.3, PH + 0.3, 0.32, look.kind === 'ultra' ? 0.1 : 0.32), shell);
    ph.castShadow = true;
    p.add(ph);
    const ring = new THREE.Mesh(rbox(PW + 0.42, PH + 0.42, 0.2, look.kind === 'ultra' ? 0.12 : 0.36), rim);
    ring.position.z = 0.04;
    p.add(ring);
    const glassM = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), scrMat);
    glassM.position.z = -0.17;
    glassM.rotation.y = Math.PI;
    if (s) { // each half shows its half of the screen
      const geo = glassM.geometry;
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, (s < 0 ? 0.5 : 0) + uv.getX(i) * 0.5);
      uv.needsUpdate = true;
    }
    p.add(glassM);
  }
  // its glow: a lit edge round the monitor
  const edge = new THREE.Mesh(new THREE.PlaneGeometry(PW * panels.length + 0.9, PH + 0.9), basic(d.bar, { transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  edge.position.z = 0.2;
  edge.rotation.y = Math.PI;
  cons.add(edge);

  // ---- what each upgrade brings, in world units round the grown treadmill
  const { halfW: W, halfL: L, top: T } = size;
  const v = new Voxels(), gl = new Voxels();
  const anim = [], solids = [];
  const ctx = { v, gl, g, W, L, T, anim, mats, solids, d };
  let display = null;
  if (level >= 1) {
    magicWalls(ctx, level);
    // neon light spilling out under it
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(W * 2 + 4, L * 2 + 4), basic(d.bar, { transparent: true, opacity: 0.3 + level * 0.05, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.2;
    g.add(glow);
    // the holo display over the console, bigger and higher every level
    const Dw = 6.5 + level * 2.6, Dh = Dw * (288 / 512), Dy = T + 6 + level * 1.7, Dz = L + 1.4;
    const dmat = new THREE.MeshBasicMaterial({ map: displayTexture(level, d), transparent: true, toneMapped: false });
    mats.push(dmat);
    display = new THREE.Mesh(new THREE.PlaneGeometry(Dw, Dh), dmat);
    display.position.set(0, Dy + Dh / 2, Dz);
    display.rotation.y = Math.PI;
    g.add(display);
    v.box(0, Dy - 0.3, Dz + 0.4, Dw + 0.4, Dh + 0.6, 0.5, '#0c1020');                // its back
    for (const s of [-1, 1]) {
      v.box(s * (Dw / 2 - 0.8), 0, Dz + 0.4, 0.8, Dy, 0.8, '#262a36');                // posts
      gl.box(s * (Dw / 2 - 0.8), 0.6, Dz - 0.02, 0.2, Dy - 1, 0.1, d.bar);
      gl.box(s * (Dw / 2 + 0.25), Dy - 0.3, Dz + 0.2, 0.3, Dh + 0.6, 0.3, d.bar);    // the lit frame
      solids.push({ x: s * (Dw / 2 - 0.8), z: Dz + 0.4, r: 0.6 });
    }
    gl.box(0, Dy + Dh + 0.1, Dz + 0.2, Dw + 0.8, 0.3, 0.3, d.bar);
    gl.box(0, Dy - 0.6, Dz + 0.2, Dw + 0.8, 0.3, 0.3, d.bar);
  }
  if (v.positions.length) g.add(v.mesh({ flat: true }));
  if (gl.positions.length) g.add(gl.mesh({ material: glowMaterial(), castShadow: false, receiveShadow: false }));

  // sparks rising round it, more of them every level
  let sparks = null;
  if (level >= 1) {
    const n = 10 + level * 9, sp = new Float32Array(n * 3), speed = [];
    const H = 8 + level * 3;
    for (let i = 0; i < n; i++) {
      sp[i * 3] = (Math.random() - 0.5) * (W * 2 + 6);
      sp[i * 3 + 1] = Math.random() * H;
      sp[i * 3 + 2] = (Math.random() - 0.5) * (L * 2 + 6);
      speed.push(2 + Math.random() * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const pm = new THREE.PointsMaterial({ color: d.bar, size: 0.7 + level * 0.12, map: dotTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    mats.push(pm);
    sparks = new THREE.Points(geo, pm);
    sparks.frustumCulled = false;
    g.add(sparks);
    anim.push((dt) => {
      for (let i = 0; i < n; i++) {
        sp[i * 3 + 1] += dt * speed[i];
        if (sp[i * 3 + 1] > H) sp[i * 3 + 1] = 0;
      }
      geo.attributes.position.needsUpdate = true;
    });
  }

  let beltSpeed = 0, clock = 0;
  g.userData.size = size;
  g.userData.screen = screenTex;
  g.userData.solids = solids;
  g.userData.intro = () => ctx.intro?.(); // (just upgraded: the magic walls rise out of the ground)
  g.userData.update = (dt, running, calm = false) => {
    clock += dt;
    beltSpeed += ((running ? 3.2 : 0.4) - beltSpeed) * Math.min(1, dt * 3);
    beltMap.offset.y -= dt * beltSpeed;
    if (calm) return; // when the game runs slowly, the surroundings stand still
    for (const f of anim) f(dt, clock);
  };
  g.userData.dispose = () => {
    g.traverse((o) => o.geometry?.dispose());
    for (const m of mats) { m.map?.dispose(); m.dispose(); }
  };
  return g;
}
