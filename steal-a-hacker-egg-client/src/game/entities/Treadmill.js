// The treadmill in front of every frame: run on it to train your Speed. A rounded deck whose belt
// scrolls glowing chevrons, handrails along both sides, and for a console a monitor on a stand, its
// screen lit with a running man, the treadmill's name and its Speed per step. Every level changes the
// deck's colours and corners (PHONE_LOOK, a name kept from older saves).
//
// It has the basic level and 5 upgrades (TREADMILLS in shopData). Every upgrade makes the treadmill
// itself bigger, puts a bigger and higher holo display over its console (its level and Speed per step),
// adds more rising sparks, and brings its own surroundings:
//   1 Coconut  three coconut trees round it on a patch of sand
//   2 Abyss    octopus tentacles curling up round it, jellyfish floating on both sides
//   3 Temple   four stone pillars with beams, lanterns hanging along both sides
//   4 Diamond  a car covered in diamonds parked at its side, big diamonds floating round it
//   5 Thunder  four tesla pylons with lightning between them, giant fans on both sides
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

// ---------------------------------------------------------------- the surroundings of each upgrade

// a coconut palm leaning out along dir (an angle in x-z), its crown of drooping leaves and coconuts
function palm(v, x, z, h, lean, dir) {
  const seg = 1.4, n = Math.round(h / seg);
  let px = x, pz = z;
  for (let i = 0; i < n; i++) {
    const t = i / n, off = lean * t * t;
    px = x + Math.cos(dir) * off; pz = z + Math.sin(dir) * off;
    v.box(px, i * seg, pz, 1.6 - t * 0.4, seg + 0.05, 1.6 - t * 0.4, i % 2 ? '#8a5a2a' : '#a87038');
  }
  const top = n * seg;
  v.box(px, top - 0.5, pz, 2.2, 1.1, 2.2, '#3fb83a');
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.2;
    v.box(px + Math.cos(a) * 2.6, top - 0.2, pz + Math.sin(a) * 2.6, 5.6, 0.35, 1.8, k % 2 ? '#3fb83a' : '#2f9a2a', { ry: -a, rz: -0.38 });
    v.box(px + Math.cos(a) * 5.6, top - 1.5, pz + Math.sin(a) * 5.6, 2.8, 0.3, 1.3, '#2a8a26', { ry: -a, rz: -0.95 });
  }
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.6;
    v.box(px + Math.cos(a) * 0.95, top - 1.5, pz + Math.sin(a) * 0.95, 0.95, 0.95, 0.95, '#6a4220');
  }
}

function coconut(ctx) {
  const { v, gl, W, L, solids } = ctx;
  // a patch of sand with a lighter rim, shells and starfish
  v.box(0, 0, 0, W * 2 + 14, 0.1, L * 2 + 14, '#f2d98a');
  v.box(0, 0, 0, W * 2 + 16, 0.06, L * 2 + 16, '#ffe9a8');
  for (const [x, z, c] of [[-W - 5, -2, '#ff8a5a'], [W + 5.5, 3, '#ff6a8a'], [-W - 3, L + 4, '#ffb05a'], [W + 3, -L - 4, '#ff8a5a']]) {
    v.box(x, 0.1, z, 1.6, 0.18, 0.45, c, { ry: 0.3 });
    v.box(x, 0.1, z, 0.45, 0.18, 1.6, c, { ry: 0.3 });
  }
  for (const [x, z] of [[-W - 6, L - 2], [W + 6, -L + 6], [-W - 2.5, -L - 5]]) v.box(x, 0.1, z, 1.8, 1.0, 1.4, '#9a958a', { ry: x });
  // the three coconut trees
  for (const [x, z, h, dir] of [[-W - 4.5, -L + 2, 17, Math.PI * 1.1], [W + 4.5, -L + 3, 14.5, -0.1], [-W - 4, L - 1, 13, Math.PI * 0.85]]) {
    palm(v, x, z, h, 2.6, dir);
    solids.push({ x, z, r: 1.1 });
  }
  // little glowing tiki torches at the back corners
  for (const s of [-1, 1]) {
    v.box(s * (W + 2), 0, -L - 2, 0.5, 3.4, 0.5, '#6a4220');
    v.box(s * (W + 2), 3.4, -L - 2, 0.9, 0.5, 0.9, '#3a2410');
    gl.box(s * (W + 2), 3.9, -L - 2, 0.6, 0.9, 0.6, '#ffb43a');
  }
}

// an octopus tentacle growing out of the ground and curling over towards dir, dark with glowing suckers
function tentacle(v, gl, x, z, h, dir, curl = 4) {
  const n = 16, seg = h / n;
  let s = 0, y = 0, a = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n, th = 1.9 * (1 - t) + 0.4;
    const cs = s + Math.sin(a) * seg / 2, cy = y + Math.cos(a) * seg / 2;
    const px = x + Math.cos(dir) * cs, pz = z + Math.sin(dir) * cs;
    v.box(px, cy - seg * 0.6, pz, th, seg * 1.25, th, i % 2 ? '#1c2a4a' : '#24345a', { ry: -dir, rz: -a });
    if (i % 2 === 0 && i < n - 2) {
      // a sucker on the inside of the curl
      const nx = Math.cos(a), ny = -Math.sin(a);
      gl.box(px + Math.cos(dir) * nx * th * 0.55, cy + ny * th * 0.55 - 0.2, pz + Math.sin(dir) * nx * th * 0.55, th * 0.45, 0.4, th * 0.45, '#5af0ff', { ry: -dir, rz: -a });
    }
    s += Math.sin(a) * seg; y += Math.cos(a) * seg;
    a += (curl / n) * (0.06 + t * t * t * 3.6); // nearly straight up, curling hard at the tip
  }
}

function jellyfish(ctx, x, y, z, r, color, ph) {
  const { g, anim, mats } = ctx;
  const j = new THREE.Group();
  const bell = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const core = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  mats.push(bell, core);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), bell);
  const inner = new THREE.Mesh(new THREE.SphereGeometry(r * 0.45, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), core);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.95, r * 0.08, 6, 20), bell);
  rim.rotation.x = Math.PI / 2;
  j.add(dome, inner, rim);
  const legs = [];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, r * 2.4, 0.16), bell);
    leg.position.set(Math.cos(a) * r * 0.6, -r * 1.2, Math.sin(a) * r * 0.6);
    j.add(leg);
    legs.push(leg);
  }
  j.position.set(x, y, z);
  g.add(j);
  anim.push((dt, t) => {
    j.position.y = y + Math.sin(t * 1.3 + ph) * 0.9;
    const p = 1 + Math.sin(t * 2.6 + ph) * 0.08;
    j.scale.set(p, 2 - p, p);
    for (const [k, l] of legs.entries()) l.rotation.z = Math.sin(t * 2 + ph + k) * 0.18;
  });
}

function abyss(ctx) {
  const { v, gl, W, L, T } = ctx;
  // a dark sea-floor patch with glowing pebbles
  v.box(0, 0, 0, W * 2 + 12, 0.1, L * 2 + 12, '#14203a');
  for (let k = 0; k < 14; k++) {
    const a = k * 2.4, rr = 0.5 + (k % 3) * 0.3;
    gl.box(Math.cos(a) * (W + 4 + (k % 3)), 0.1, Math.sin(a) * (L + 3) * 0.9, rr, 0.25, rr, k % 2 ? '#5af0ff' : '#c87aff');
  }
  // eight tentacles rising round it, their tips curling in over it or out away from it
  for (const s of [-1, 1]) {
    for (const [k, z] of [-L + 1, -L / 3, L / 3, L - 1.5].entries()) {
      const inward = (k + (s > 0 ? 1 : 0)) % 2 === 0;
      const h = (inward ? 10 : 12) + ((k * 7 + (s > 0 ? 3 : 0)) % 5) * 0.9;
      const toBelt = s > 0 ? Math.PI : 0;
      tentacle(v, gl, s * (W + 2.6), z, h, inward ? toBelt : toBelt + Math.PI, 3.8 + (k % 2) * 0.8);
    }
  }
  // jellyfish floating on both sides
  for (const s of [-1, 1]) {
    jellyfish(ctx, s * (W + 6.5), T + 8.5, -L * 0.45, 2.0, s > 0 ? '#5af0ff' : '#c87aff', s);
    jellyfish(ctx, s * (W + 6), T + 11.5, L * 0.4, 1.6, s > 0 ? '#c87aff' : '#5af0ff', s + 2);
  }
}

// a stone pillar: base, shaft of rough blocks with moss, capital
function stonePillar(v, x, z, H) {
  const ST = ['#9a958a', '#8a8578', '#a8a294', '#7e796e'];
  v.box(x, 0, z, 3.4, 1.2, 3.4, '#7e796e');
  v.box(x, 1.2, z, 3.0, 0.5, 3.0, '#a8a294');
  let y = 1.7, k = 0;
  while (y < H - 1.4) {
    const h = Math.min(2, H - 1.4 - y);
    v.box(x, y, z, 2.4 + (k % 2) * 0.15, h, 2.4 + (k % 2) * 0.15, ST[k % ST.length]);
    if (k % 3 === 1) v.box(x + 1.15, y + 0.2, z, 0.3, 0.9, 1.4, '#4a8a3a');
    y += h; k++;
  }
  v.box(x, H - 1.4, z, 3.0, 0.5, 3.0, '#a8a294');
  v.box(x, H - 0.9, z, 3.4, 0.9, 3.4, '#8a8578');
}

function temple(ctx) {
  const { v, gl, g, W, L, anim, solids } = ctx;
  // old stone tiles round it
  v.box(0, 0, 0, W * 2 + 10, 0.1, L * 2 + 10, '#7a756a');
  for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) v.box(s * (W + 3.6), 0.1, i * (L / 3.2), 2.4, 0.06, 2.4, i % 2 ? '#8a8578' : '#6e695e');
  const H = 17, PX = W + 2.4, PZ = L - 1.2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    stonePillar(v, sx * PX, sz * PZ, H);
    solids.push({ x: sx * PX, z: sz * PZ, r: 1.8 });
    // a brazier on top of each
    v.box(sx * PX, H, sz * PZ, 2.2, 0.8, 2.2, '#4a3a2a');
    gl.box(sx * PX, H + 0.8, sz * PZ, 1.4, 1.2, 1.4, '#ff9a2a');
    gl.box(sx * PX, H + 2.0, sz * PZ, 0.7, 0.9, 0.7, '#ffe14a');
  }
  // the beams along both sides and across the back, a lintel with a glowing rune over the front
  for (const sx of [-1, 1]) v.box(sx * PX, H - 0.2, 0, 2.0, 1.6, PZ * 2 + 2.6, '#8a8578');
  v.box(0, H - 0.2, -PZ, PX * 2 + 2.6, 1.6, 2.0, '#8a8578');
  v.box(0, H - 0.2, PZ, PX * 2 + 2.6, 1.6, 2.0, '#8a8578');
  gl.box(0, H + 0.1, PZ + 1.02, 3.2, 1.0, 0.06, '#ffb43a');
  // lanterns hanging from the side beams, swinging a little
  for (const sx of [-1, 1]) {
    const lv = new Voxels(), lg = new Voxels();
    for (const z of [-PZ * 0.62, 0, PZ * 0.62]) {
      lv.box(0, -3.4, z, 0.15, 3.4, 0.15, '#2a2420');           // chain
      lv.box(0, -3.9, z, 1.5, 0.5, 1.5, '#3a2a1a');             // lid
      lv.box(0, -5.9, z, 1.3, 0.35, 1.3, '#3a2a1a');            // bottom
      for (const [dx, dz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) lv.box(dx, -5.6, z + dz, 0.18, 1.75, 0.18, '#3a2a1a');
      lg.box(0, -5.55, z, 1.0, 1.6, 1.0, '#ffb43a');            // the light
      lg.box(0, -5.0, z, 0.5, 0.6, 0.5, '#fff2a8');
      lv.box(0, -4.25, z, 1.7, 0.35, 1.7, '#5a3a1a');           // a red tassel ring
      lv.box(0, -6.6, z, 0.3, 0.7, 0.3, '#c8281e');
    }
    const pivot = new THREE.Group();
    pivot.position.set(sx * (PX - 1.6), H - 0.2, 0);
    pivot.add(lv.mesh({ flat: true }));
    pivot.add(lg.mesh({ material: glowMaterial(), castShadow: false, receiveShadow: false }));
    g.add(pivot);
    anim.push((dt, t) => { pivot.rotation.z = Math.sin(t * 1.4 + sx) * 0.06; pivot.rotation.x = Math.sin(t * 1.1 + sx * 2) * 0.03; });
  }
}

// a car covered in diamonds, along Z with its middle at (x, z)
function diamondCar(v, gl, x, z) {
  const B = '#bfe8ff', B2 = '#9ad6f4', DK = '#1a2c48';
  v.box(x, 0.8, z, 5.6, 1.2, 12.4, B2);                  // the floor pan
  v.box(x, 1.6, z, 5.8, 1.6, 12, B);                     // the body
  v.box(x, 3.2, z - 0.6, 5.0, 0.4, 7.2, B);              // the waist
  v.box(x, 3.6, z - 0.9, 4.6, 1.8, 5.4, '#d8f4ff');      // the cabin
  v.box(x, 5.4, z - 0.9, 4.2, 0.4, 4.8, B);              // the roof
  for (const s of [-1, 1]) v.box(x + s * 2.32, 3.75, z - 0.9, 0.06, 1.4, 4.8, DK); // side windows
  v.box(x, 3.75, z + 1.82, 4.0, 1.4, 0.06, DK);           // windscreen
  v.box(x, 3.75, z - 3.62, 4.0, 1.4, 0.06, DK);
  v.box(x, 1.4, z + 6.05, 5.2, 0.8, 0.3, '#e8f8ff');     // bumpers
  v.box(x, 1.4, z - 6.05, 5.2, 0.8, 0.3, '#e8f8ff');
  for (const s of [-1, 1]) {
    gl.box(x + s * 1.9, 2.0, z + 6.02, 1.1, 0.6, 0.12, '#ffffff'); // headlights
    gl.box(x + s * 1.9, 2.0, z - 6.02, 1.1, 0.6, 0.12, '#ff3a6a'); // tail lights
    for (const wz of [-4, 4]) {
      v.box(x + s * 2.75, 0, z + wz, 1.2, 2.6, 2.6, '#16181e');   // wheels
      gl.box(x + s * 3.36, 0.8, z + wz, 0.08, 1.0, 1.0, '#5ae8ff'); // diamond rims
    }
  }
  // diamonds set all over it
  const DC = ['#ffffff', '#bff8ff', '#5ae8ff', '#ffb8f0'];
  let k = 0;
  // on the bonnet and the boot
  for (const z0 of [z + 2.4, z - 5.6]) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    gl.box(x - 2.2 + (j * 4.4) / 3, 3.2, z0 + i * 0.8, 0.4, 0.4, 0.4, DC[k++ % DC.length], { rx: 0.78, ry: 0.78 });
  }
  for (let i = 0; i < 12; i++) for (const s of [-1, 1]) {
    gl.box(x + s * 2.95, 1.9 + (i % 2) * 0.7, z - 5.4 + i * 0.98, 0.4, 0.4, 0.4, DC[(i + (s > 0 ? 1 : 0)) % DC.length], { rx: 0.78, ry: 0.78 });
  }
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) gl.box(x - 1.4 + j * 1.4, 5.8, z - 2.9 + i * 0.8, 0.4, 0.4, 0.4, DC[(i + j) % DC.length], { rx: 0.78, ry: 0.78 });
  // a big diamond on the bonnet
  gl.box(x, 3.3, z + 4, 1.3, 1.3, 1.3, '#5ae8ff', { rx: 0.78, ry: 0.78 });
}

function crystalCluster(gl, v, x, z, s = 1) {
  v.box(x, 0, z, 2.4 * s, 0.4, 2.4 * s, '#5a6a80');
  gl.box(x, 0.3, z, 0.9 * s, 3.6 * s, 0.9 * s, '#8af4ff', { rz: 0.12 });
  gl.box(x + 0.7 * s, 0.3, z + 0.3 * s, 0.6 * s, 2.4 * s, 0.6 * s, '#c8f8ff', { rz: -0.4 });
  gl.box(x - 0.6 * s, 0.3, z - 0.2 * s, 0.6 * s, 2.0 * s, 0.6 * s, '#ffb8f0', { rx: 0.4 });
}

function diamond(ctx) {
  const { v, gl, g, W, L, T, anim, mats, solids } = ctx;
  v.box(0, 0, 0, W * 2 + 10, 0.1, L * 2 + 10, '#2a3a56');
  v.box(0, 0, 0, W * 2 + 11, 0.06, L * 2 + 11, '#5ae8ff');
  const cx = -(W + 6.8);
  diamondCar(v, gl, cx, 0);
  solids.push({ x0: cx - 3.4, x1: cx + 3.4, z0: -6.3, z1: 6.3 });
  for (const [x, z, s] of [[W + 4, -L - 2, 1.2], [W + 4.5, L - 1, 1], [-W - 3, -L - 3.5, 1], [W + 5, 0, 0.8]]) crystalCluster(gl, v, x, z, s);
  // big diamonds floating round it, turning
  const mat = new THREE.MeshLambertMaterial({ color: '#bff8ff', emissive: '#3ac8ff', emissiveIntensity: 0.55, flatShading: true });
  mats.push(mat);
  const gems = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.4;
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(1.4 + (k % 2) * 0.5, 0), mat);
    m.scale.y = 1.5;
    const x = Math.cos(a) * (W + 3.2), z = Math.sin(a) * (L + 2.5);
    m.position.set(x, T + 9 + (k % 3), z);
    g.add(m);
    gems.push({ m, y: m.position.y, ph: k });
  }
  anim.push((dt, t) => { for (const gm of gems) { gm.m.rotation.y = t * 1.2 + gm.ph; gm.m.position.y = gm.y + Math.sin(t * 1.6 + gm.ph) * 0.7; } });
}

// a tesla pylon: a dark tapering tower ringed with gold, a glowing orb on top. Returns the orb's height.
function pylon(v, gl, x, z, H) {
  v.box(x, 0, z, 3.6, 1.0, 3.6, '#1a0e30');
  let y = 1, w = 2.8, k = 0;
  while (y < H) {
    v.box(x, y, z, w, 2.4, w, k % 2 ? '#2a1458' : '#341a6a');
    gl.box(x, y + 2.2, z, w + 0.35, 0.3, w + 0.35, '#ffd23a');
    y += 2.4; w = Math.max(1.0, w - 0.25); k++;
  }
  gl.box(x, y, z, 0.5, 1.4, 0.5, '#ffd23a');
  return y + 2.4;
}

function thunder(ctx) {
  const { v, gl, g, W, L, T, anim, mats, solids } = ctx;
  v.box(0, 0, 0, W * 2 + 12, 0.1, L * 2 + 12, '#1a0e30');
  v.box(0, 0, 0, W * 2 + 13, 0.06, L * 2 + 13, '#ffd23a');
  for (let k = 0; k < 10; k++) gl.box(((k % 5) - 2) * (W * 0.9), 0.1, (k < 5 ? -1 : 1) * (L + 4.5), 1.2, 0.08, 1.2, k % 2 ? '#c87aff' : '#ffd23a');
  const PX = W + 3, PZ = L - 0.8, H = 17;
  const orbs = [];
  const orbMat = new THREE.MeshBasicMaterial({ color: '#e8c8ff', toneMapped: false });
  const haloMat = new THREE.MeshBasicMaterial({ color: '#a86aff', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  mats.push(orbMat, haloMat);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const oy = pylon(v, gl, sx * PX, sz * PZ, H);
    solids.push({ x: sx * PX, z: sz * PZ, r: 1.9 });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(1.2, 14, 10), orbMat);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(2.2, 14, 10), haloMat);
    orb.position.set(sx * PX, oy, sz * PZ);
    halo.position.copy(orb.position);
    g.add(orb, halo);
    orbs.push({ p: orb.position.clone(), halo });
  }
  // lightning: crossed ribbons along jagged paths between the orbs, redrawn many times a second
  const ARCS = [[0, 1], [2, 3], [0, 2], [1, 3]], N = 10;
  const pos = new Float32Array(ARCS.length * N * 2 * 4 * 3);
  const idx = [];
  for (let q = 0; q < ARCS.length * N * 2; q++) idx.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4 + 2, q * 4 + 1, q * 4 + 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const boltMat = new THREE.MeshBasicMaterial({ color: '#e8d8ff', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  mats.push(boltMat);
  const bolts = new THREE.Mesh(geo, boltMat);
  bolts.frustumCulled = false;
  g.add(bolts);
  const pts = Array.from({ length: N + 1 }, () => new THREE.Vector3());
  const zap = () => {
    let o = 0;
    for (const [a, b] of ARCS) {
      const A = orbs[a].p, Bp = orbs[b].p;
      for (let i = 0; i <= N; i++) {
        const t = i / N, j = i === 0 || i === N ? 0 : 1.3;
        pts[i].lerpVectors(A, Bp, t);
        pts[i].x += (Math.random() - 0.5) * j; pts[i].y += (Math.random() - 0.5) * j * 1.4 - Math.sin(t * Math.PI) * 1.5; pts[i].z += (Math.random() - 0.5) * j;
      }
      for (let i = 0; i < N; i++) {
        const p = pts[i], q = pts[i + 1], w = 0.22;
        // one ribbon upright, one lying flat
        for (const [dx, dy, dz] of [[0, w, 0], [w, 0, w]]) {
          pos.set([p.x - dx, p.y - dy, p.z - dz, p.x + dx, p.y + dy, p.z + dz, q.x - dx, q.y - dy, q.z - dz, q.x + dx, q.y + dy, q.z + dz], o);
          o += 12;
        }
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeBoundingSphere();
  };
  zap();
  let next = 0;
  anim.push((dt, t) => {
    next -= dt;
    if (next <= 0) { zap(); next = 0.06 + Math.random() * 0.06; }
    boltMat.opacity = 0.55 + Math.random() * 0.45;
    for (const [k, o] of orbs.entries()) o.halo.scale.setScalar(1 + Math.sin(t * 6 + k) * 0.15);
  });
  // giant fans on both sides, spinning
  const bladeMat = new THREE.MeshLambertMaterial({ color: '#2a1458' });
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ffd23a', toneMapped: false });
  mats.push(bladeMat, ringMat);
  const fans = [];
  for (const s of [-1, 1]) {
    const fan = new THREE.Group();
    fan.position.set(s * (W + 1.6), T + 4.2, 0);
    fan.rotation.y = Math.PI / 2;
    fan.add(new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.35, 8, 28), ringMat));
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.6, 12), bladeMat);
    hub.rotation.x = Math.PI / 2;
    fan.add(hub);
    const blades = new THREE.Group();
    for (let k = 0; k < 7; k++) {
      const arm = new THREE.Group();
      arm.rotation.z = (k / 7) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.3, 0.12), bladeMat);
      b.position.y = 1.7; b.rotation.y = 0.5;
      arm.add(b);
      blades.add(arm);
    }
    fan.add(blades);
    g.add(fan);
    fans.push(blades);
    v.box(s * (W + 1.6), 0, 0, 1.2, T + 1.2, 1.2, '#2a1458'); // its stand
  }
  anim.push((dt) => { for (const f of fans) f.rotation.z -= dt * 9; });
}

const DECOR = [null, coconut, abyss, temple, diamond, thunder];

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
    DECOR[level](ctx);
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
