// The 7 frames (pens) in the Starting Place, one per player, placed
// (five along the back wall facing the track, one by each side wall facing the middle) and looking
// like the reference video's: a wooden fence with an opening at the front, navy flags at the front
// corners, an "Upgrade Frame" board at the gate, and out in front of every frame a treadmill (run on
// it to train Speed) with its own "Upgrade Treadmill" board. Pets you bring home stand inside the pen.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { PLOTS, PLOT, PLOT_SCALE, WORLD, plotToWorld } from '../../shared/gameData.js';
import { makeFrameBoard, makeTreadBoard, bobArrow } from './Signs.js';
import { makeTextPlane } from '../util/canvasText.js';
import { buildTreadmill } from './Treadmill.js';

// Where the treadmill stands: its front end TREAD_FRONT (plot units) out from the frame, its inner side
// TREAD_INNER (world units) to the side of the gate's middle; it grows out and away from there.
const TREAD_FRONT = 14, TREAD_INNER = 13;

// The glowing ring on the wall behind each frame: its radius, the height of its middle (the whole
// circle shows on the wall, its foot just over the frame's back fence), and how far out from the wall
// face it stands (clear of the rocks jutting out of it).
const RING_R = 30;
const RING_Y = RING_R + 4;
const RING_OUT = 3;

// The point on the wall straight behind a frame (out along its local -x), RING_OUT in front of the
// face, and the way out of the wall there (fx, fz). Plots are turned by quarter turns, so the wall
// behind is the south wall or one of the side walls of the Starting Place.
function wallBehind(W) {
  const o = W(0, 0), b = W(-1, 0);
  const len = Math.hypot(b.x - o.x, b.z - o.z);
  const bx = (b.x - o.x) / len, bz = (b.z - o.z) / len;
  const t = Math.abs(bz) > Math.abs(bx)
    ? ((bz > 0 ? WORLD.southZ : WORLD.lineZ) - o.z) / bz
    : (Math.sign(bx) * WORLD.startHalfX - o.x) / bx;
  return { x: o.x + bx * (t - RING_OUT), z: o.z + bz * (t - RING_OUT), fx: -bx, fz: -bz };
}
import { OwnerPin } from './OwnerPin.js';
import { buildGlowRing } from './GlowRing.js';
import { timeOfDay } from '../systems/DayNight.js';

// The wood fades from dark brown at the foot through orange and yellow to light gold at the top.
const WOOD_FADE = ['#7a4a1e', '#a8601f', '#d9801f', '#f0a426', '#ffc43a', '#ffd95c', '#ffe98a'];
const fadeAt = (fade, t) => fade[Math.min(fade.length - 1, Math.max(0, Math.floor(t * fade.length)))];
const woodAt = (t) => fadeAt(WOOD_FADE, t);

// How each frame level looks: the fence's colours (fading up each post), its caps, flags and glowing
// rail tops, and the power pillars round it. The dark stage the frame stands on (its floor, where the
// pets stand) is the same at every level: an upgrade only colours the frame and adds power.
// Level 1 is the plain wooden frame; the 5 upgrades bring:
//   2 green: four pillars at the corners with glowing caps
//   3 blue: taller pillars, also halfway along the sides and the back, ringed with light
//   4 purple: taller again, a crystal on every top
//   5 fire: an orb floating over every pillar with a ring turning round it
//   6 rainbow: the tallest, the orbs, and beams of light from the corners up into the sky
export const FRAME_LEVELS = [
  null,
  { steps: 2, fade: WOOD_FADE, cap: '#fff2a8', flag: '#22306e', base: ['#19e6ff', '#ff2bd6', '#ffd23a'] },
  { steps: 2, fade: ['#1f6e3a', '#2f8f4a', '#3fb85a', '#5fd86a', '#8af07a', '#b6f89a', '#dcffc0'], cap: '#fff2a8', flag: '#1f8f4a', glow: '#5aff7a', pillar: 9 },
  { steps: 2, fade: ['#1a3a8a', '#2a5ac8', '#3a8af0', '#5ab0ff', '#8ad0ff', '#c0e8ff', '#ffffff'], cap: '#ffffff', flag: '#2a5ac8', glow: '#5ac8ff', pillar: 11 },
  { steps: 2, fade: ['#4a1a7a', '#7a2ab8', '#a84ae8', '#d06af0', '#ff8ad8', '#ffb0e8', '#ffd8f4'], cap: '#ffe14a', flag: '#a84ae8', glow: '#e07aff', pillar: 13 },
  { steps: 2, fade: ['#8a1a1a', '#c8281e', '#f0501a', '#ff8a1a', '#ffc21a', '#ffe14a', '#fff6b0'], cap: '#ffffff', flag: '#c8281e', glow: '#ffa23a', pillar: 15 },
  { steps: 2, fade: ['#ff4a8a', '#ff8a3a', '#ffd23a', '#5ae04a', '#3ac8ff', '#8a6aff', '#e8a8ff'], cap: '#ffffff', flag: '#ffd23a', glow: '#ffffff', pillar: 17, rainbow: ['#ff4a8a', '#ffd23a', '#5ae04a', '#3ac8ff', '#8a6aff'] },
];

let glowMat = null;
const glowMaterial = () => (glowMat ??= new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));

// The power pillars round a frame of this level (see FRAME_LEVELS), standing on its stage at height H.
// Returns the things that move (for update) and the materials made for it.
function powerPillars(level, theme, W, H, group, glow, vox, rec) {
  const anim = [];
  if (level < 2) return anim;
  const { penMinX: x0, penMaxX: x1, penHalfZ: hz } = PLOT;
  const spots = [[x0, -hz], [x0, hz], [x1, -hz], [x1, hz]];
  if (level >= 3) spots.push([x0, 0], [(x0 + x1) / 2, -hz], [(x0 + x1) / 2, hz]);
  const PH = theme.pillar, fade = theme.fade, n = fade.length;
  const colorAt = (k) => (theme.rainbow ? theme.rainbow[k % theme.rainbow.length] : fade[Math.min(n - 1, k)]);
  const orbMat = level >= 5 ? new THREE.MeshBasicMaterial({ color: theme.glow, toneMapped: false }) : null;
  const ringMat = level >= 5 ? new THREE.MeshBasicMaterial({ color: theme.rainbow ? '#ffd23a' : theme.cap, toneMapped: false, side: THREE.DoubleSide }) : null;
  const beamMat = level >= 6 ? new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }) : null;
  for (const [k, [lx, lz]] of spots.entries()) {
    const p = W(lx, lz);
    const corner = k < 4;
    const ph = corner ? PH : PH - 2;
    vox.box(p.x, H, p.z, 3.4, 0.9, 3.4, fade[0]);
    const bands = 6, bh = (ph - 0.9) / bands;
    for (let b = 0; b < bands; b++) vox.box(p.x, H + 0.9 + b * bh, p.z, 2.4, bh + 0.01, 2.4, colorAt(Math.floor((b / bands) * n)));
    if (level >= 3) for (let b = 1; b < bands; b += 2) glow.box(p.x, H + 0.9 + b * bh - 0.15, p.z, 2.75, 0.3, 2.75, theme.rainbow ? colorAt(b) : theme.glow);
    vox.box(p.x, H + ph, p.z, 3.0, 0.7, 3.0, theme.cap);
    if (level === 2 || level === 3) glow.box(p.x, H + ph + 0.7, p.z, 1.5, 1.5, 1.5, theme.glow);
    if (level >= 4) glow.box(p.x, H + ph + 0.9, p.z, 1.6, 2.6, 1.6, theme.glow, { rx: 0.62, ry: 0.78 });
    rec.addBox(p.x - 1.3, p.x + 1.3, p.z - 1.3, p.z + 1.3, H + ph + 1);
    if (orbMat) {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), orbMat);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.14, 6, 24), ringMat);
      const y = H + ph + 5;
      orb.position.set(p.x, y, p.z);
      ring.position.copy(orb.position);
      group.add(orb, ring);
      anim.push((t) => {
        orb.position.y = ring.position.y = y + Math.sin(t * 2 + k) * 0.4;
        ring.rotation.set(t * 1.3 + k, t * 0.9, 0);
      });
    }
    if (beamMat && corner) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.4, 90, 10, 1, true), beamMat);
      beam.position.set(p.x, H + ph + 45, p.z);
      group.add(beam);
    }
  }
  if (beamMat) anim.push((t) => { beamMat.opacity = 0.16 + Math.sin(t * 2.4) * 0.06; });
  group.userData.mats = [orbMat, ringMat, beamMat].filter(Boolean);
  return anim;
}
export const MAX_FRAME_LEVEL = FRAME_LEVELS.length - 1;
export const STEP_H = 0.9;      // one step (a player walks straight up it)
const TREAD = 2.6;              // how deep each stair is, in plot units
const POST_H = 4.2;
const RAILS = [1.3, 2.9];
const POST_GAP = 4;

// A fence along a path of world points: posts every POST_GAP along it (and at both ends), two rails
// following each piece of the path at its own angle, and a low wall for every piece.
function fencePath(vox, physics, pts, y0 = 0, theme = FRAME_LEVELS[1], glow = null) {
  const fade = theme.fade;
  const colorAt = (t) => fadeAt(fade, t);
  let carry = 0;
  const post = (p) => {
    // the post in bands, each a shade lighter going up, and a cap
    const n = fade.length, h = POST_H / n;
    for (let k = 0; k < n; k++) vox.box(p.x, y0 + k * h, p.z, 1.4, h + 0.01, 1.4, fade[k]);
    vox.box(p.x, y0 + POST_H, p.z, 1.6, 0.45, 1.6, theme.cap);
  };
  post(pts[0]);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) continue;
    const ry = Math.atan2(-dz, dx);
    // each rail takes the wood colour of its height, a darker underside and a lighter top
    for (const y of RAILS) {
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
      const t = (y + 0.4) / POST_H;
      vox.box(mx, y0 + y, mz, len + 0.35, 0.85, 0.6, colorAt(t), { ry });
      vox.box(mx, y0 + y + 0.65, mz, len + 0.37, 0.22, 0.64, colorAt(t + 0.2), { ry });
      vox.box(mx, y0 + y - 0.02, mz, len + 0.37, 0.2, 0.64, colorAt(t - 0.25), { ry });
      // upgraded frames: a glowing strip along every rail
      if (glow && theme.glow) glow.box(mx, y0 + y + 0.3, mz, len + 0.38, 0.22, 0.68, theme.rainbow ? theme.rainbow[i % theme.rainbow.length] : theme.glow, { ry });
    }
    // posts along it, carrying the spacing on round the corners
    let d = POST_GAP - carry;
    while (d < len - 0.3) { post({ x: a.x + (dx * d) / len, z: a.z + (dz * d) / len }); d += POST_GAP; }
    carry = len - (d - POST_GAP);
    const t = 0.5;
    physics.addBox(Math.min(a.x, b.x) - t, Math.max(a.x, b.x) + t, Math.min(a.z, b.z) - t, Math.max(a.z, b.z) + t, y0 + 3.4);
  }
  post(pts[pts.length - 1]);
}

// The pen's outline in plot units, from one side of the gate round the back to the other, with
// each corner rounded off in a quarter circle of radius r.
function penOutline(x0, x1, hz, g, r) {
  const pts = [{ x: x1, z: -g }];
  const arc = (cx, cz, from, to) => {
    const n = 8;
    for (let i = 0; i <= n; i++) {
      const a = from + ((to - from) * i) / n;
      pts.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r });
    }
  };
  arc(x1 - r, -hz + r, 0, -Math.PI / 2);              // front-left corner
  arc(x0 + r, -hz + r, -Math.PI / 2, -Math.PI);       // back-left
  arc(x0 + r, hz - r, Math.PI, Math.PI / 2);          // back-right
  arc(x1 - r, hz - r, Math.PI / 2, 0);                // front-right
  pts.push({ x: x1, z: g });
  return pts;
}


function flag(vox, p, y0 = 0, color = '#22306e') {
  vox.box(p.x, y0, p.z, 0.35, 6.2, 0.35, '#d7dde3');
  vox.box(p.x, y0 + 4.4, p.z, 2.2, 1.5, 2.2, color);
  vox.box(p.x, y0 + 5.9, p.z, 0.6, 0.6, 0.6, '#ffd21f');
}

// The stage a frame stands on: a solid raised floor the pets stand on,
// and a flight of stairs down from the gate, one stair per step.
function frameBase(vox, phys, W, theme, group, seed = 1) {
  const H = theme.steps * STEP_H;
  if (!H) return 0;
  const { penMinX: x0, penMaxX: x1, penHalfZ: hz, gateHalf: g } = PLOT;
  const S = PLOT_SCALE, cols = theme.base, pick = (k) => cols[((k % cols.length) + cols.length) % cols.length];
  const ax0 = x0 - 3, ax1 = x1 + 1.5, az = hz + 3;
  // plots are turned by multiples of 90 degrees: on a turned one, local x runs along world z
  const o = W(0, 0), ex = W(1, 0);
  const swap = Math.abs(ex.z - o.z) > Math.abs(ex.x - o.x);
  const box = (lx, lz, y, w, h, d, c) => {
    const p = W(lx, lz);
    if (swap) vox.box(p.x, y, p.z, d * S, h, w * S, c);
    else vox.box(p.x, y, p.z, w * S, h, d * S, c);
  };
  const rect = (lx0, lx1, lz0, lz1, h) => {
    const a = W(lx0, lz0), b = W(lx1, lz1);
    phys.push(['surface', a.x, b.x, a.z, b.z, h]);
  };
  // the body: a dark stage, with a band in the level's colour round its sides and a dark floor on top
  const sw = ax1 - ax0, sd = az * 2, sc = (ax0 + ax1) / 2;
  box(sc, 0, 0, sw, H - 0.3, sd, '#1b1e24');
  box(sc, 0, Math.max(0, H - 1.1), sw + 0.4, Math.min(0.55, H - 0.3), sd + 0.4, pick(0));
  box(sc, 0, H - 0.3, sw - 0.3, 0.3, sd - 0.3, '#2a2e36');
  rect(ax0, ax1, -az, az, H);
  // the stairs out of the gate: the top stair is one step below the stage, each one further out lower
  const half = g + 2;
  for (let j = theme.steps - 1, n = 0; j >= 1; j--, n++) {
    const sx0 = ax1 + n * TREAD, sx1 = sx0 + TREAD;
    box((sx0 + sx1) / 2, 0, 0, TREAD, j * STEP_H, half * 2, pick(j));
    box((sx0 + sx1) / 2, 0, j * STEP_H - 0.02, TREAD - 0.2, 0.12, half * 2 - 0.4, j % 2 ? '#ffffff' : pick(j + 2)); // a pale tread
    // gold rails up either side
    for (const sd of [-1, 1]) box((sx0 + sx1) / 2, sd * (half + 0.6), j * STEP_H, TREAD, 0.5, 1.2, '#ffd23a');
    rect(sx0, sx1, -half - 1.2, half + 1.2, j * STEP_H);
  }
  return H;
}

export class Pens {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.signs = [];
    this.pens = [];
    const { penMinX: x0, penMaxX: x1 } = PLOT;
    for (const [i, plot] of PLOTS.entries()) {
      const W = (lx, lz) => plotToWorld(plot, lx, lz);
      // the board faces out of the entrance (the plot's local +x)
      const c = Math.round(Math.cos(plot.rot)), s = Math.round(Math.sin(plot.rot));
      const facing = Math.atan2(c, -s);

      const penSign = makeFrameBoard();
      const ps = W(PLOT.penSign.x, PLOT.penSign.z);
      penSign.position.set(ps.x, 0, ps.z);
      penSign.rotation.y = facing;
      scene.add(penSign);
      penSign.userData.upgrade = { kind: 'pen', pen: i };
      this.signs.push(penSign);

      // the treadmill in front of the frame, the runner facing the frame (placed by setTreadmill, as it
      // grows with its level), and its board beside it
      const p0 = W(0, 0), p1 = W(-1, 0);
      const yaw = Math.atan2(p1.x - p0.x, p1.z - p0.z);
      const bellSign = makeTreadBoard();
      const bs = W(PLOT.treadSign.x, PLOT.treadSign.z);
      bellSign.position.set(bs.x, 0, bs.z);
      bellSign.rotation.y = facing;
      scene.add(bellSign);
      bellSign.userData.upgrade = { kind: 'dumbbell', pen: i };
      this.signs.push(bellSign);

      // the owner's name, painted on the floor in the middle of the pen (empty until claimed)
      const mid = W((x0 + x1) / 2, 0);
      const label = makeTextPlane([{ text: 'Empty Pen', size: 64, fill: '#ffffff', stroke: 'rgba(0,0,0,0.35)' }], 5);
      label.rotation.order = 'YXZ';
      label.rotation.set(-Math.PI / 2, facing + Math.PI, 0); // lying flat, read from the gate
      label.position.set(mid.x, 0.08, mid.z);
      scene.add(label);

      const pen = { id: i, plot, spot: { x: p0.x, z: p0.z }, yaw, facing, treadPhys: [], treadmill: null, running: false, label, penSign, bellSign, spawn: W(PLOT.spawn.x, PLOT.spawn.z), level: 0, height: 0, frame: null, phys: [] };
      // the big glowing ring on the wall behind the frame, facing out over it
      const ring = buildGlowRing(RING_R);
      const wp = wallBehind(W);
      ring.position.set(wp.x, RING_Y, wp.z);
      ring.rotation.y = Math.atan2(wp.fx, wp.fz);
      scene.add(ring);
      pen.ring = ring;
      this.pens.push(pen);
      this.setLevel(i, 1);
      this.setTreadmill(i, 0);
    }
  }

  // How high the pen's floor is (its pets stand there).
  heightOf(i) { return this.pens[i]?.height || 0; }

  // Rebuild a pen's frame for a level (1..MAX_FRAME_LEVEL): its stage, stairs, fence and flags
  // take that level's mixed colours, and the frame stands 2 steps higher for every level.
  setLevel(i, level) {
    const pen = this.pens[i];
    level = Math.max(1, Math.min(MAX_FRAME_LEVEL, Math.floor(level) || 1));
    if (!pen || pen.level === level) return;
    pen.level = level;
    const theme = FRAME_LEVELS[level];
    const { plot } = pen;
    const W = (lx, lz) => plotToWorld(plot, lx, lz);
    const { penMinX: x0, penMaxX: x1, penHalfZ: hz, gateHalf: g } = PLOT;
    // take the old frame away
    if (pen.frame) {
      this.scene.remove(pen.frame);
      for (const m of pen.frame.userData.mats || []) m.dispose();
      pen.frame.traverse((o) => {
        // meshes flagged as sharing their geometry or materials keep them
        if (o.userData.sharedGeo !== undefined) { if (!o.userData.sharedGeo) o.geometry?.dispose(); o.dispose?.(); return; }
        o.geometry?.dispose(); if (o.material && !Array.isArray(o.material) && !o.userData.sharedMat) o.material.dispose?.();
      });
    }
    this.physics.remove(pen.phys);
    pen.phys = [];
    const rec = {
      addBox: (...a) => { const b = this.physics.addBox(...a); pen.phys.push(b); return b; },
    };
    const group = new THREE.Group();
    const vox = new Voxels(), glow = new Voxels();
    const surfaces = [];
    // the stage and its floor stay as they are at level 1
    const H = frameBase(vox, surfaces, W, FRAME_LEVELS[1], group, i + 1);
    for (const [, ax, bx, az, bz, h] of surfaces) pen.phys.push(this.physics.addSurface(ax, bx, az, bz, h));
    // the fence with rounded corners, open at the gate in the middle of the front
    fencePath(vox, rec, penOutline(x0, x1, hz, g, PLOT.cornerRadius).map((p) => W(p.x, p.z)), H, theme, glow);
    // the plain frame has flags at its front corners; upgraded ones have power pillars there
    if (level < 2) {
      flag(vox, W(x1, -hz + PLOT.cornerRadius), H, theme.flag);
      flag(vox, W(x1, hz - PLOT.cornerRadius), H, theme.flag);
    }
    pen.frameAnim = powerPillars(level, theme, W, H, group, glow, vox, rec);
    const body = vox.mesh({ flat: true });
    body.userData.sharedMat = true;
    group.add(body);
    if (glow.positions.length) {
      const lit = glow.mesh({ material: glowMaterial(), castShadow: false, receiveShadow: false });
      lit.userData.sharedMat = true;
      group.add(lit);
    }

    this.scene.add(group);
    pen.frame = group;
    pen.height = H;
    pen.label.position.y = H + 0.08;
    pen.ring?.userData.setColor(theme.rainbow ? '#ff9af0' : theme.glow || '#9ad8ff');
    this.placePin(pen);
  }

  // The owner's location pin over the front of the frame (their picture and name), or none.
  setOwner(i, owner) {
    const pen = this.pens[i];
    if (!pen) return;
    if (!pen.pin && owner) { pen.pin = new OwnerPin(this.scene); this.placePin(pen); }
    pen.pin?.set(owner);
  }

  placePin(pen) {
    if (!pen.pin) return;
    const p = plotToWorld(pen.plot, PLOT.penMaxX + 4, 0); // just out in front of the gate
    pen.pin.place(p.x, pen.height + 8, p.z);
  }

  // The treadmill in front of the pen, by its level (TREADMILLS in shopData). It grows with every level:
  // its front end stays near the frame and it reaches further out, its inner side keeps clear of the
  // gate's stairs, and its belt, the things round it and its board's walls are put in the world again.
  setTreadmill(i, level) {
    const pen = this.pens[i];
    if (!pen || pen.treadLevel === level) return;
    const upgraded = pen.treadLevel != null && level > pen.treadLevel;
    pen.treadLevel = level;
    if (pen.treadmill) { this.scene.remove(pen.treadmill); pen.treadmill.userData.dispose(); }
    this.physics.remove(pen.treadPhys);
    pen.treadPhys = [];
    const t = buildTreadmill(level);
    const size = t.userData.size;
    const spot = plotToWorld(pen.plot, TREAD_FRONT + size.halfL / PLOT_SCALE, -(TREAD_INNER + size.halfW) / PLOT_SCALE);
    pen.spot = spot;
    pen.treadSize = size;
    t.position.set(spot.x, 0, spot.z);
    t.rotation.y = pen.yaw;
    this.scene.add(t);
    pen.treadmill = t;
    if (upgraded) t.userData.intro?.();
    // the belt to stand on (plots turn by quarter turns, so it is a box along x or z)
    const along = Math.abs(Math.sin(pen.yaw)) > 0.5;
    const hx = along ? size.halfL : size.halfW, hz = along ? size.halfW : size.halfL;
    pen.treadPhys.push(this.physics.addSurface(spot.x - hx, spot.x + hx, spot.z - hz, spot.z + hz, size.top));
    // the trees, pillars, posts and the car round it
    const c = Math.cos(pen.yaw), s = Math.sin(pen.yaw);
    const toWorld = (x, z) => ({ x: spot.x + x * c + z * s, z: spot.z - x * s + z * c });
    for (const o of t.userData.solids) {
      if (o.r) { const w = toWorld(o.x, o.z); pen.treadPhys.push(this.physics.addCircle(w.x, w.z, o.r)); continue; }
      const a = toWorld(o.x0, o.z0), b = toWorld(o.x1, o.z1);
      pen.treadPhys.push(this.physics.addBox(Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.z, b.z), Math.max(a.z, b.z)));
    }
  }

  // calm: the game must stay light, so the treadmills' surroundings and the frames' pillars keep still.
  update(dt, time, near, calm = false) {
    const night = timeOfDay().night;
    for (const pen of this.pens) {
      pen.ring?.userData.update(time + pen.id * 0.7, night);
      pen.pin?.update(time + pen.id);
      pen.treadmill?.userData.update(dt, pen.running, calm);
      if (!calm) for (const f of pen.frameAnim || []) f(time);
    }
    for (const s of this.signs) {
      if (s.userData.arrow) bobArrow(s.userData.arrow, time);
      const b = s.userData.button;
      if (b) b.scale.setScalar(1 + Math.sin(time * 5) * 0.05);
    }
  }
}
