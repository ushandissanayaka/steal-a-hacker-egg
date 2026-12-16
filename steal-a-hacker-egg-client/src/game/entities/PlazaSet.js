// The things either side of where the track leaves the Starting Place:
//  - wooden market stalls (a plank counter, a gabled roof in striped colours, lanterns, a hanging sign
//    and goods on the counter),
//  - a big free gift box on a glowing pad,
//  - a bike turning on a neon hexagon stage, a billboard behind it,
//  - a fuse machine (a chunky pink machine with ? panels, a hopper and blinking lights),
//  - a lucky wheel on a gold stand, ringed with bulbs and little flames.
// Every builder returns a Group built at half size (the Starting Place stands them twice as big), its
// front facing +Z, with update(dt, time) in userData when something moves.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { glowRing } from '../util/geometry.js';
import { makeBillboard, makeTextPlane, canvasTexture, drawOutlinedText, FONT_TITLE, FONT_UI } from '../util/canvasText.js';
import { LUCKY_WHEEL } from '../systems/shopData.js';

const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const WOOD = ['#c98a4b', '#b97a3e', '#d39555', '#a96d36'];
const WOOD_DARK = '#7a4a22';

function finish(group, solid, glow) {
  group.add(solid.mesh({ flat: true }));
  if (glow && glow.positions.length) group.add(glow.mesh({ material: glowMat, castShadow: false, receiveShadow: false }));
  return group;
}

// a floating label over a prop: lines of [text, size, fill, font]
function label(group, lines, height, y) {
  const l = makeBillboard(lines.map(([text, size, fill, font]) => ({
    text, size, fill, font: font || FONT_TITLE, weight: font ? 700 : 400, stroke: '#10131a',
  })), height);
  l.position.y = y;
  group.add(l);
  return l;
}

function pad(group, r, color, opacity = 0.85) {
  const ring = glowRing(r, color, { width: 1.1, opacity });
  ring.position.y = 0.06;
  group.add(ring);
  return ring;
}

const basic = (color, opts = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...opts });
const lambert = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, ...opts });
function mesh(parent, geo, mat, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, shadow = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// a soft round glow, for sparkles and flames
let dotTex = null;
function dot() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.3, 'rgba(255,255,255,0.7)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  dotTex = new THREE.CanvasTexture(c);
  return dotTex;
}
const glowSprite = (color, size) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
  s.scale.setScalar(size);
  return s;
};

// a gift: a box, ribbons round it both ways and a bow of two loops
function present(s, x, y, z, w, h, box, ribbon) {
  s.box(x, y, z, w, h, w, box);
  s.box(x, y, z, w + 0.06, h + 0.04, w * 0.2, ribbon);
  s.box(x, y, z, w * 0.2, h + 0.04, w + 0.06, ribbon);
  for (const k of [-1, 1]) s.box(x + k * w * 0.16, y + h, z, w * 0.3, h * 0.25, w * 0.22, ribbon, { rz: -k * 0.5 });
}

// ---------------------------------------------------------------- market stall

// A wooden market stall. goods picks what lies on its counter:
//   shop    gift boxes and crates
//   trails  glowing orbs on little stands, each trailing light
//   sell    stacks of cash, a till and a scale
export function buildMarketStall({ title, sub = '', roof = ['#2d8bff', '#ffffff'], accent = '#19e6ff', titleFill = '#ffffff', goods = 'shop' }) {
  const g = new THREE.Group();
  const s = new Voxels(), gl = new Voxels();
  const W = 14, D = 8, POST_H = 8.4, RISE = 3.2, OVER = 1.2;
  const wood = (k) => WOOD[k % WOOD.length];

  // a raised plank floor
  for (let i = 0; i < 7; i++) s.box(0, 0, -D / 2 + 0.6 + i * ((D - 1.2) / 6), W + 0.6, 0.5, (D - 1.2) / 6 + 0.02, wood(i));
  // four posts, the front ones with a lantern
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) s.box(sx * (W / 2 - 0.5), 0.5, sz * (D / 2 - 0.5), 0.8, POST_H - 0.5, 0.8, WOOD_DARK);
  const lanterns = [];
  for (const sx of [-1, 1]) {
    s.box(sx * (W / 2 - 0.5), POST_H - 2.2, D / 2 + 0.1, 0.2, 0.2, 0.8, WOOD_DARK);
    s.box(sx * (W / 2 - 0.5), POST_H - 3.4, D / 2 + 0.5, 0.7, 0.2, 0.7, '#2a2a2a');
    s.box(sx * (W / 2 - 0.5), POST_H - 2.45, D / 2 + 0.5, 0.7, 0.2, 0.7, '#2a2a2a');
    gl.box(sx * (W / 2 - 0.5), POST_H - 3.2, D / 2 + 0.5, 0.5, 0.75, 0.5, '#ffd27a');
    const glow = glowSprite('#ffb84a', 2.6);
    glow.position.set(sx * (W / 2 - 0.5), POST_H - 2.8, D / 2 + 0.5);
    g.add(glow);
    lanterns.push(glow);
  }

  // the counter across the front: planks, a thick top, a coloured strip along it
  for (let i = 0; i < 4; i++) s.box(0, 0.5 + i * 0.75, D / 2 - 1.6, W - 2, 0.76, 1.2, wood(i + 1));
  s.box(0, 3.5, D / 2 - 1.6, W - 1.4, 0.35, 1.8, '#d9a066');
  s.box(0, 2.4, D / 2 - 0.98, W - 1.8, 0.35, 0.06, accent);
  // side walls (half height) and a back wall of planks
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) s.box(sx * (W / 2 - 0.5), 0.5 + i * 0.75, -0.6, 0.3, 0.76, D - 2.6, wood(i));
  for (let i = 0; i < 10; i++) s.box(0, 0.5 + i * 0.78, -D / 2 + 0.5, W - 1.4, 0.79, 0.4, wood(i + 2));
  // shelves on the back wall with jars and boxes
  for (const y of [3.4, 5.6]) {
    s.box(0, y, -D / 2 + 1.0, W - 2.4, 0.2, 0.9, WOOD_DARK);
    for (let k = 0; k < 6; k++) {
      const x = -W / 2 + 2.2 + k * ((W - 4.4) / 5);
      if (goods === 'trails') gl.box(x, y + 0.2, -D / 2 + 1.0, 0.6, 0.9, 0.6, ['#ff5ab8', '#5ab0ff', '#ffd23a', '#7dff3a'][k % 4]);
      else s.box(x, y + 0.2, -D / 2 + 1.0, 0.8, 0.7 + (k % 2) * 0.3, 0.7, k % 2 ? accent : '#e8dcc0');
    }
  }

  // goods on the counter
  const T = 3.85, cz = D / 2 - 1.6;
  const floaters = [];
  if (goods === 'shop') {
    present(s, -4.4, T, cz, 1.2, 1.0, '#e8202e', '#ffe14a');
    present(s, -2.6, T, cz, 0.9, 0.8, '#2d8bff', '#ffffff');
    s.box(2.4, T, cz, 1.6, 1.0, 1.2, '#a96d36'); s.box(2.4, T + 1.0, cz, 1.7, 0.15, 1.3, '#7a4a22');
    present(s, 4.5, T, cz, 1.0, 0.9, '#2fbf2a', '#ffffff');
  } else if (goods === 'trails') {
    [-4.6, -1.6, 1.6, 4.6].forEach((x, k) => {
      s.box(x, T, cz, 0.9, 0.5, 0.9, '#3a2a1a');
      const c = ['#ff5ab8', '#5ab0ff', '#ffd23a', '#7dff3a'][k];
      const orb = mesh(g, new THREE.SphereGeometry(0.55, 16, 12), basic(c), x, T + 1.3, cz, { shadow: false });
      const halo = glowSprite(c, 2.4);
      halo.position.copy(orb.position);
      g.add(halo);
      floaters.push({ orb, halo, k });
    });
  } else if (goods === 'sell') {
    for (const [x, n] of [[-4.8, 4], [-3.6, 3], [4.6, 5]]) for (let i = 0; i < n; i++) {
      s.box(x, T + i * 0.22, cz, 1.0, 0.2, 0.55, i % 2 ? '#5fbf4a' : '#4aa83a');
      s.box(x, T + i * 0.22 + 0.02, cz, 0.25, 0.2, 0.58, '#e8f0d0');
    }
    s.box(1.6, T, cz, 1.8, 1.1, 1.3, '#2a2e36');                       // the till
    s.box(1.6, T + 1.1, cz - 0.3, 1.6, 0.9, 0.2, '#2a2e36', { rx: -0.3 });
    gl.box(1.6, T + 1.25, cz - 0.22, 1.3, 0.55, 0.05, '#7dff3a', { rx: -0.3 });
    s.box(-0.8, T, cz, 1.2, 0.2, 1.0, '#c0c4cc');                      // a scale
    s.box(-0.8, T + 0.2, cz, 0.2, 0.8, 0.2, '#c0c4cc');
    s.box(-0.8, T + 1.0, cz, 1.4, 0.12, 1.2, '#d8dce4');
  }

  // the gabled roof: striped slabs sloping down to the front and the back from a ridge across the top
  const run = D / 2 + OVER, slope = Math.hypot(run, RISE), a = Math.atan2(RISE, run), n = 8, sw = (W + 1.6) / n;
  for (const side of [1, -1]) {
    for (let i = 0; i < n; i++) {
      const x = -(W + 1.6) / 2 + sw * (i + 0.5);
      s.box(x, POST_H + RISE / 2 - 0.25, side * run / 2, sw + 0.01, 0.5, slope, roof[i % 2], { rx: side * a });
    }
  }
  s.box(0, POST_H + RISE - 0.1, 0, W + 2, 0.5, 0.6, WOOD_DARK);           // the ridge beam
  // the gable ends: stepped planks filling the triangle at either side
  for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) {
    const h = RISE * (k / 5), wv = (D + 1) * (1 - k / 5);
    s.box(sx * (W / 2 + 0.3), POST_H + h, 0, 0.3, RISE / 5 + 0.02, wv, wood(k));
  }
  // a scalloped edge hanging off the front of the roof
  for (let i = 0; i < n; i++) s.box(-(W + 1.6) / 2 + sw * (i + 0.5), POST_H - 0.9, run - 0.1, sw - 0.1, 0.9, 0.2, roof[i % 2]);

  // the hanging sign under the roof's edge
  s.box(0, POST_H - 3.1, D / 2 + 0.2, 6.4, 2.0, 0.25, WOOD_DARK);
  for (const sx of [-1, 1]) s.box(sx * 2.4, POST_H - 1.1, D / 2 + 0.2, 0.12, 1.0, 0.12, '#2a2a2a');
  const sign = makeTextPlane([{ text: title, size: 72, fill: titleFill, font: FONT_TITLE, stroke: '#10131a' }], 1.5);
  sign.position.set(0, POST_H - 2.1, D / 2 + 0.34);
  g.add(sign);

  pad(g, 10, accent);
  label(g, [[title, 96, titleFill], ...(sub ? [[sub, 34, '#ffffff', FONT_UI]] : [])], sub ? 4.2 : 3.2, POST_H + RISE + 4);
  finish(g, s, gl);
  g.userData.update = (dt, t) => {
    lanterns.forEach((l, k) => l.scale.setScalar(2.4 + Math.sin(t * 7 + k * 2) * 0.15 + Math.sin(t * 13 + k) * 0.1));
    for (const f of floaters) {
      f.orb.position.y = f.halo.position.y = T + 1.3 + Math.sin(t * 2 + f.k) * 0.25;
      f.halo.material.opacity = 0.7 + Math.sin(t * 3 + f.k) * 0.3;
    }
  };
  return g;
}

// ---------------------------------------------------------------- the free gift

// A big present on a glowing pad: a yellow box with red ribbons and a bow, bouncing and turning a
// little, sparkles rising round it.
export function buildBigGift() {
  const g = new THREE.Group();
  // the pad: a low orange disc with a bright rim
  mesh(g, new THREE.CylinderGeometry(4.6, 4.9, 0.5, 40), lambert('#ff9a1a'), 0, 0.25, 0);
  mesh(g, new THREE.TorusGeometry(4.7, 0.18, 8, 48), basic('#ffe14a'), 0, 0.5, 0, { rx: Math.PI / 2, shadow: false });
  const glow = glowSprite('#ffb03a', 14);
  glow.position.y = 1.5;
  g.add(glow);

  const box = new THREE.Group();
  box.position.y = 0.5;
  g.add(box);
  const s = new Voxels();
  const W = 5.6, H = 4.4;
  s.box(0, 0, 0, W, H, W, '#ffd21f');
  s.box(0, H, 0, W + 0.5, 1.0, W + 0.5, '#ffc000');                       // the lid
  for (const [w, d] of [[1.1, W + 0.58], [W + 0.58, 1.1]]) s.box(0, -0.01, 0, w, H + 1.04, d, '#e8202e');
  // the bow: two loops leaning out and a knot
  for (const k of [-1, 1]) {
    s.box(k * 1.0, H + 1.0, 0, 1.9, 1.5, 0.9, '#e8202e', { rz: -k * 0.55 });
    s.box(k * 1.4, H + 1.0, 0.6, 0.6, 1.2, 0.35, '#c8141e', { rz: -k * 0.9, ry: k * 0.3 });
  }
  s.box(0, H + 1.0, 0, 0.9, 0.9, 0.9, '#c8141e');
  box.add(s.mesh({ flat: true }));

  // sparkles rising round it
  const sparks = Array.from({ length: 10 }, (_, k) => {
    const sp = glowSprite(k % 2 ? '#fff6b0' : '#ff9ad8', 0.9);
    g.add(sp);
    return { sp, a: (k / 10) * Math.PI * 2, t: k / 10 };
  });

  label(g, [['FREE GIFT!', 96, '#ffe14a'], ['Claim your reward', 34, '#ffffff', FONT_UI]], 4.2, 13);
  g.userData.update = (dt, t) => {
    box.position.y = 0.5 + Math.abs(Math.sin(t * 2.2)) * 0.5;
    box.rotation.y = Math.sin(t * 0.8) * 0.25;
    glow.material.opacity = 0.6 + Math.sin(t * 3) * 0.25;
    for (const p of sparks) {
      const u = (p.t + t * 0.25) % 1, a = p.a + t * 0.6;
      p.sp.position.set(Math.cos(a) * 4, 0.6 + u * 9, Math.sin(a) * 4);
      p.sp.material.opacity = 1 - u;
    }
  };
  return g;
}

// ---------------------------------------------------------------- the bike on its stage

// The billboard's picture: the bike's name, what it does and its price, in a neon frame.
function bikeBoardTexture({ name, perk, price, left }) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 640;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, c.height);
  bg.addColorStop(0, '#0c1024'); bg.addColorStop(1, '#1a0c2a');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  // a grid of faint lines, and code rain down the sides
  g.strokeStyle = 'rgba(25,230,255,0.08)'; g.lineWidth = 2;
  for (let x = 0; x < c.width; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, c.height); g.stroke(); }
  for (let y = 0; y < c.height; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(c.width, y); g.stroke(); }
  g.font = '700 22px monospace';
  for (let i = 0; i < 140; i++) {
    g.fillStyle = `rgba(57,255,106,${0.1 + Math.random() * 0.35})`;
    g.fillText(Math.random() < 0.5 ? '0' : '1', Math.random() < 0.5 ? 20 + Math.random() * 120 : c.width - 140 + Math.random() * 120, Math.random() * c.height);
  }
  // the tag, the name and the perk
  g.fillStyle = '#ff2bd6'; g.fillRect(170, 60, 190, 52);
  drawOutlinedText(g, 'LIMITED', 265, 87, { size: 34, font: FONT_UI, weight: 700, fill: '#ffffff', stroke: '#2a0a24', strokeWidth: 4 });
  drawOutlinedText(g, name, 512, 200, { size: 104, font: FONT_TITLE, weight: 400, fill: '#ffffff', stroke: '#19e6ff', strokeWidth: 10 });
  drawOutlinedText(g, perk, 512, 300, { size: 44, font: FONT_UI, weight: 700, fill: '#7dff3a', stroke: '#0a0d24', strokeWidth: 6 });
  // how many are left, as a bar, and the price
  g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(170, 390, 684, 34);
  g.fillStyle = '#ff2bd6'; g.fillRect(170, 390, 684 * left, 34);
  drawOutlinedText(g, `${Math.round(left * 2000).toLocaleString()} / 2,000 LEFT`, 512, 408, { size: 28, font: FONT_UI, weight: 700, fill: '#ffffff', stroke: '#0a0d24', strokeWidth: 4 });
  drawOutlinedText(g, price, 512, 520, { size: 84, font: FONT_TITLE, weight: 400, fill: '#ffe14a', stroke: '#0a0d24', strokeWidth: 8 });
  // the neon frame
  for (const [col, inset, lw] of [['#19e6ff', 14, 10], ['#ff2bd6', 30, 6]]) {
    g.strokeStyle = col; g.lineWidth = lw;
    g.strokeRect(inset, inset, c.width - inset * 2, c.height - inset * 2);
  }
  return canvasTexture(c);
}

// A sleek bike: two wheels with glowing rims, a low dark body with neon strips, a seat, bars and a
// headlight. Built along +x (front at +x), wheels on the ground.
function bike() {
  const b = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: '#121521', roughness: 0.35, metalness: 0.6 });
  const dark2 = new THREE.MeshStandardMaterial({ color: '#1e2336', roughness: 0.45, metalness: 0.4 });
  const cyan = basic('#19e6ff'), pink = basic('#ff2bd6');
  const R = 1.35;
  const wheels = [];
  for (const x of [-2.4, 2.4]) {
    const w = new THREE.Group();
    w.position.set(x, R, 0);
    mesh(w, new THREE.TorusGeometry(R - 0.25, 0.32, 12, 32), dark);
    mesh(w, new THREE.TorusGeometry(R - 0.55, 0.08, 8, 32), cyan, 0, 0, 0.18, { shadow: false });
    mesh(w, new THREE.TorusGeometry(R - 0.55, 0.08, 8, 32), cyan, 0, 0, -0.18, { shadow: false });
    mesh(w, new THREE.CylinderGeometry(0.35, 0.35, 0.7, 16), dark2, 0, 0, 0, { rx: Math.PI / 2 });
    for (let k = 0; k < 3; k++) mesh(w, new THREE.BoxGeometry(0.1, (R - 0.6) * 2, 0.12), dark2, 0, 0, 0, { rz: (k / 3) * Math.PI });
    b.add(w);
    wheels.push(w);
  }
  // the body: a long tank sloping up to the front, the seat behind, the engine under
  mesh(b, new THREE.BoxGeometry(3.4, 0.9, 1.0), dark, 0.2, R + 0.75, 0, { rz: -0.12 });
  mesh(b, new THREE.BoxGeometry(1.8, 1.1, 0.9), dark2, -0.1, R + 0.05, 0);
  mesh(b, new THREE.BoxGeometry(1.8, 0.35, 0.8), dark2, -1.3, R + 0.95, 0);
  mesh(b, new THREE.BoxGeometry(1.2, 0.6, 0.7), dark, -2.4, R + 0.55, 0, { rz: 0.3 });        // the tail
  mesh(b, new THREE.BoxGeometry(0.25, 2.0, 0.25), dark2, 2.0, R + 0.6, 0, { rz: -0.45 });     // the fork
  mesh(b, new THREE.BoxGeometry(0.2, 0.2, 2.0), dark2, 1.7, R + 1.75, 0);                    // the bars
  mesh(b, new THREE.BoxGeometry(0.6, 0.6, 0.8), dark, 2.3, R + 1.2, 0);                      // the headlight's housing
  mesh(b, new THREE.BoxGeometry(0.08, 0.35, 0.6), basic('#ffffff'), 2.62, R + 1.2, 0, { shadow: false });
  mesh(b, new THREE.BoxGeometry(0.08, 0.25, 0.5), basic('#ff2a3c'), -2.95, R + 0.7, 0, { shadow: false });
  // neon strips down both flanks
  for (const z of [-0.51, 0.51]) {
    mesh(b, new THREE.BoxGeometry(3.3, 0.1, 0.04), cyan, 0.2, R + 0.9, z, { rz: -0.12, shadow: false });
    mesh(b, new THREE.BoxGeometry(1.6, 0.08, 0.04), pink, -0.1, R + 0.25, z * 0.95, { shadow: false });
  }
  b.userData.wheels = wheels;
  return b;
}

export function buildBikeStage({ name = 'NEON BIKE', perk = '+50% SPEED WHILE RIDING', price = '499 GEMS', left = 0.97 } = {}) {
  const g = new THREE.Group();
  const dark = lambert('#14171d'), dark2 = lambert('#0c0f14');
  // the hexagon stage, two tiers, each edged in neon
  mesh(g, new THREE.CylinderGeometry(6.4, 6.8, 0.9, 6), dark, 0, 0.45, 0, { ry: Math.PI / 6 });
  mesh(g, new THREE.CylinderGeometry(5.4, 5.6, 0.6, 6), dark2, 0, 1.2, 0, { ry: Math.PI / 6 });
  const rimC = mesh(g, new THREE.TorusGeometry(6.55, 0.14, 6, 6), basic('#19e6ff'), 0, 0.9, 0, { rx: Math.PI / 2, rz: Math.PI / 6, shadow: false });
  const rimP = mesh(g, new THREE.TorusGeometry(5.5, 0.12, 6, 6), basic('#ff2bd6'), 0, 1.5, 0, { rx: Math.PI / 2, rz: Math.PI / 6, shadow: false });
  // the turntable, its rings, and the bike on it
  const turn = new THREE.Group();
  turn.position.y = 1.5;
  g.add(turn);
  mesh(turn, new THREE.CylinderGeometry(4.2, 4.2, 0.2, 48), lambert('#1e2336'), 0, 0.1, 0);
  for (const [r, c] of [[4.0, '#19e6ff'], [2.8, '#ff2bd6']]) mesh(turn, new THREE.TorusGeometry(r, 0.08, 6, 48), basic(c), 0, 0.22, 0, { rx: Math.PI / 2, shadow: false });
  const bk = bike();
  bk.position.y = 0.2;
  turn.add(bk);
  const under = glowSprite('#19e6ff', 9);
  under.position.y = 1.8;
  g.add(under);

  // the billboard behind, on two posts
  const board = new THREE.Group();
  board.position.set(0, 0, -6.5);
  g.add(board);
  for (const sx of [-1, 1]) mesh(board, new THREE.BoxGeometry(0.6, 15, 0.6), dark, sx * 6.6, 7.5, -0.2);
  mesh(board, new THREE.BoxGeometry(13.8, 8.6, 0.5), dark2, 0, 10.8, -0.3);
  const screen = mesh(board, new THREE.PlaneGeometry(13.2, 8.25), new THREE.MeshBasicMaterial({ map: bikeBoardTexture({ name, perk, price, left }), toneMapped: false }), 0, 10.8, 0, { shadow: false });
  for (const [y, c] of [[15.2, '#19e6ff'], [6.4, '#ff2bd6']]) mesh(board, new THREE.BoxGeometry(14, 0.2, 0.2), basic(c), 0, y, 0, { shadow: false });

  pad(g, 8.5, '#19e6ff');
  g.userData.update = (dt, t) => {
    turn.rotation.y = t * 0.5;
    for (const w of bk.userData.wheels) w.rotation.z = -t * 3;
    rimC.material.color.set('#19e6ff').multiplyScalar(0.8 + Math.sin(t * 3) * 0.2);
    rimP.material.color.set('#ff2bd6').multiplyScalar(0.8 + Math.sin(t * 3 + 1.5) * 0.2);
    under.material.opacity = 0.55 + Math.sin(t * 2) * 0.2;
    screen.material.color.setScalar(0.9 + Math.sin(t * 5) * 0.04);
  };
  return g;
}

// ---------------------------------------------------------------- the fuse machine

let qTex = null;
function questionTexture() {
  if (qTex) return qTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const bg = g.createRadialGradient(128, 128, 10, 128, 128, 150);
  bg.addColorStop(0, '#ffb8f4'); bg.addColorStop(1, '#ff3ad0');
  g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#ffffff'; g.lineWidth = 12; g.strokeRect(14, 14, 228, 228);
  drawOutlinedText(g, '?', 128, 136, { size: 200, font: FONT_TITLE, weight: 400, fill: '#ffffff', stroke: '#b0108a', strokeWidth: 14 });
  qTex = canvasTexture(c);
  return qTex;
}

// A chunky pink machine: a big body with a lit ? panel on its front and sides, a hopper on top fed by
// a chute, pipes and gauges down one side, an antenna with a blinking light, and three slots across the
// front that light up (0/3 filled).
export function buildFuseBox() {
  const g = new THREE.Group();
  const s = new Voxels(), gl = new Voxels();
  const W = 8, H = 7, D = 6;
  const PINK = '#e02bc0', PINK2 = '#b81c9c', DARK = '#2a1430';
  s.box(0, 0, 0, W + 1, 0.8, D + 1, DARK);                                 // the plinth
  s.box(0, 0.8, 0, W, H, D, PINK);
  s.box(0, 0.8, 0, W + 0.2, 0.5, D + 0.2, PINK2);
  s.box(0, 0.8 + H - 0.5, 0, W + 0.2, 0.5, D + 0.2, PINK2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) s.box(sx * (W / 2), 0.8, sz * (D / 2), 0.5, H, 0.5, PINK2);
  // the hopper on top
  s.box(0, 0.8 + H, -0.5, 3.6, 0.8, 3.6, DARK);
  s.box(0, 1.6 + H, -0.5, 4.4, 1.6, 4.4, PINK2, { rx: 0 });
  gl.box(0, 3.15 + H, -0.5, 3.6, 0.08, 3.6, '#19e6ff');
  // pipes and gauges down the left side
  for (const [y, h] of [[1.5, 5.2], [2.2, 4.0]]) s.box(-W / 2 - 0.6, y, 1.2 - h / 5, 0.6, h, 0.6, '#8890a0');
  s.box(-W / 2 - 0.9, 5.5, -1.2, 0.5, 1.4, 1.4, '#3a404c');
  gl.box(-W / 2 - 1.16, 5.75, -1.2, 0.04, 0.9, 0.9, '#7dff3a');
  // the antenna
  s.box(W / 2 - 1, 0.8 + H, 1.6, 0.25, 4, 0.25, '#3a404c');
  const blink = mesh(g, new THREE.SphereGeometry(0.4, 12, 10), basic('#ff3a3a'), W / 2 - 1, 5.2 + H, 1.6, { shadow: false });
  // the three slots across the front, under the ? panel
  const slots = [];
  for (let k = 0; k < 3; k++) {
    s.box(-2.4 + k * 2.4, 1.7, D / 2, 1.8, 1.4, 0.3, DARK);
    slots.push(mesh(g, new THREE.PlaneGeometry(1.4, 1.0), basic('#4a2a5a'), -2.4 + k * 2.4, 2.4, D / 2 + 0.17, { shadow: false }));
  }
  finish(g, s, gl);
  // the ? panels: front and both sides
  const qMat = new THREE.MeshBasicMaterial({ map: questionTexture(), toneMapped: false });
  const panels = [
    mesh(g, new THREE.PlaneGeometry(4.6, 3.8), qMat, 0, 5.3, D / 2 + 0.02, { shadow: false }),
    mesh(g, new THREE.PlaneGeometry(3.6, 3.6), qMat, W / 2 + 0.02, 4.6, 0, { ry: Math.PI / 2, shadow: false }),
  ];
  const halo = glowSprite('#ff5ae0', 16);
  halo.position.set(0, 5, 1);
  g.add(halo);
  // little cubes floating up out of the hopper
  const cubes = Array.from({ length: 4 }, (_, k) => ({ m: mesh(g, new THREE.BoxGeometry(0.7, 0.7, 0.7), basic(['#19e6ff', '#7dff3a', '#ffd23a', '#ff8ad8'][k]), 0, 0, -0.5, { shadow: false }), t: k / 4 }));

  pad(g, 9, '#c04bff');
  label(g, [['FUSE MACHINE', 84, '#ff7ae8'], ['0/3', 40, '#ffffff', FONT_UI]], 4.2, 0.8 + H + 8);
  g.userData.update = (dt, t) => {
    const k = 0.85 + Math.sin(t * 3) * 0.15;
    qMat.color.setScalar(k);
    halo.material.opacity = 0.35 + Math.sin(t * 3) * 0.15;
    blink.material.color.set(Math.sin(t * 6) > 0 ? '#ff3a3a' : '#5a1010');
    slots.forEach((m, i) => m.material.color.set((Math.floor(t * 2) % 3) === i ? '#9a5ad8' : '#4a2a5a'));
    for (const c of cubes) {
      const u = (c.t + t * 0.3) % 1;
      c.m.position.set(Math.sin(t + c.t * 6) * 0.8, 0.8 + H + 2 + u * 4, -0.5 + Math.cos(t + c.t * 6) * 0.8);
      c.m.rotation.set(t * 2 + c.t, t * 1.5, 0);
      c.m.scale.setScalar(1 - u * 0.8);
    }
  };
  return g;
}

// ---------------------------------------------------------------- the lucky wheel

// the same slices as the Lucky Wheel's window (LUCKY_WHEEL in shopData)
const WHEEL_SEGS = LUCKY_WHEEL.slices.map((s) => [s.color, s.label]);
let wheelTex = null;
function wheelTexture() {
  if (wheelTex) return wheelTex;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  const R = 250, n = WHEEL_SEGS.length;
  g.translate(256, 256);
  WHEEL_SEGS.forEach(([col, txt], i) => {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    g.fillStyle = col;
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, a0, a1); g.closePath(); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.stroke();
    g.save();
    g.rotate((a0 + a1) / 2);
    drawOutlinedText(g, txt, R * 0.66, 0, { size: 58, font: FONT_TITLE, weight: 400, fill: '#ffffff', stroke: '#10131a', strokeWidth: 8 });
    g.restore();
  });
  g.fillStyle = '#ffe14a'; g.beginPath(); g.arc(0, 0, 46, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#b8860b'; g.lineWidth = 8; g.stroke();
  wheelTex = canvasTexture(c);
  return wheelTex;
}

// A big wheel of eight coloured prizes in a gold rim with bulbs round it and little flames licking
// round its edge, on a gold A-frame stand, a pointer at the top.
export function buildLuckyWheel() {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: '#ffc928', roughness: 0.35, metalness: 0.6 });
  const goldDark = new THREE.MeshStandardMaterial({ color: '#d89a10', roughness: 0.45, metalness: 0.5 });
  const R = 5.2, CY = 7.2;
  // the stand: a base and two legs leaning in to the hub
  mesh(g, new THREE.CylinderGeometry(3.8, 4.2, 0.8, 32), goldDark, 0, 0.4, 0);
  for (const sx of [-1, 1]) mesh(g, new THREE.BoxGeometry(0.8, CY + 0.6, 0.8), gold, sx * 1.8, CY / 2 + 0.3, -0.8, { rz: sx * 0.25 });
  mesh(g, new THREE.CylinderGeometry(0.5, 0.5, 1.6, 16), goldDark, 0, CY, -0.4, { rx: Math.PI / 2 });

  const wheel = new THREE.Group();
  wheel.position.set(0, CY, 0.4);
  g.add(wheel);
  mesh(wheel, new THREE.CircleGeometry(R, 64), new THREE.MeshBasicMaterial({ map: wheelTexture(), toneMapped: false }), 0, 0, 0.02, { shadow: false });
  mesh(wheel, new THREE.CylinderGeometry(R, R, 0.4, 64), goldDark, 0, 0, -0.2, { rx: Math.PI / 2 });
  mesh(wheel, new THREE.TorusGeometry(R + 0.2, 0.35, 10, 64), gold);
  const bulbs = [];
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    bulbs.push(mesh(wheel, new THREE.SphereGeometry(0.28, 10, 8), basic('#fff6b0'), Math.cos(a) * (R + 0.2), Math.sin(a) * (R + 0.2), 0.35, { shadow: false }));
  }
  // the pointer at the top
  const ptr = new THREE.Shape();
  ptr.moveTo(-0.7, 0.8); ptr.lineTo(0.7, 0.8); ptr.lineTo(0, -0.9); ptr.closePath();
  mesh(g, new THREE.ExtrudeGeometry(ptr, { depth: 0.4, bevelEnabled: false }), lambert('#e8202e'), 0, CY + R + 0.7, 0.5);

  // little flames licking round the rim
  const flames = Array.from({ length: 12 }, (_, k) => {
    const f = glowSprite(k % 3 ? '#ff7a1a' : '#ffd23a', 1.6);
    g.add(f);
    return { f, a: (k / 12) * Math.PI * 2 };
  });

  pad(g, 7.5, '#ff8a1a');
  label(g, [['LUCKY WHEEL', 84, '#ffb03a'], ['FREE SPIN READY!', 36, '#ffffff', FONT_UI]], 4.2, CY + R + 6);
  g.userData.update = (dt, t) => {
    wheel.rotation.z = -t * 0.6;
    bulbs.forEach((b, k) => b.material.color.set((k + Math.floor(t * 6)) % 2 ? '#fff6b0' : '#ffb03a'));
    for (const fl of flames) {
      const a = fl.a + t * 0.6, flick = Math.sin(t * 9 + fl.a * 5);
      fl.f.position.set(Math.cos(a) * (R + 0.9), CY + Math.sin(a) * (R + 0.9), 0.6);
      fl.f.scale.setScalar(1.4 + flick * 0.4);
      fl.f.material.opacity = 0.65 + flick * 0.3;
    }
  };
  return g;
}
