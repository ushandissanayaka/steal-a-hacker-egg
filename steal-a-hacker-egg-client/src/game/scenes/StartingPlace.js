// Builds the world: the wide walled Starting Place with the 7 frames (five along the back wall, one by
// each side wall), the stalls either side of the opening in its north wall, the leaderboards, and the
// long track running north through the eleven stages, each with its protector keeping its boxes on
// a raised platform. The track ends in the wall after Stage 11.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { WORLD, PLAZA, ZONES } from '../../shared/gameData.js';
import { buildWalls } from '../entities/Walls.js';
import { buildGround } from '../entities/Zones.js';
import { buildBlockStage, buildLootBox, BOX_H, ForestKeeper, YellowKeeper, RedKeeper, JungleKeeper, SnowKeeper, LavaKeeper, DesertKeeper, OceanKeeper, BlossomKeeper, SwampKeeper, GlitchKeeper } from '../entities/BlockStage.js';
import { Pens } from '../entities/PlayerBase.js';
import { Leaderboard } from '../entities/Leaderboard.js';
import { buildMarketStall, buildBigGift, buildBikeStage, buildFuseBox, buildLuckyWheel } from '../entities/PlazaSet.js';
import { buildRedLine } from '../entities/ZoneGate.js';
import { BoxSpawner } from '../entities/BoxSpawner.js';
import { addBush } from '../entities/Trees.js';
import { rng, glowRing, shineRing, updateShineRings } from '../util/geometry.js';
import { makeTextPlane } from '../util/canvasText.js';

// A digit (0 or 1) drawn white on a soft glow, for the binary rising out of the light columns.
const digitTex = {};
function digitTexture(d) {
  if (digitTex[d]) return digitTex[d];
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  g.font = '900 50px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,0.6)'; g.strokeText(d, 32, 34);
  g.fillStyle = '#ffffff'; g.fillText(d, 32, 34);
  return (digitTex[d] = new THREE.CanvasTexture(c));
}

// Round every object in the Starting Place: a glowing ring on the ground in its colours, a column of
// aurora light rising from it (with sparkles), and binary digits floating up through the light.
// Returns its update (the digits rise; they keep still in calm mode, the light is cheap).
function auraSpot(scene, x, z, radius, outer, inner, height = 42) {
  const ring = glowRing(radius + 0.6, outer, { width: 1.1, opacity: 0.9 });
  ring.position.set(x, 0.05, z);
  scene.add(ring);
  const shine = shineRing(radius, outer, inner, { beamHeight: height, beamOpacity: 0.95 });
  shine.position.set(x, 0.04, z);
  scene.add(shine);
  const N = Math.round(10 + radius * 1.2);
  const seeds = [];
  const sets = ['0', '1'].map((d) => {
    const n = Math.ceil(N / 2), pos = new Float32Array(n * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: digitTexture(d), color: outer, size: 3.4, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    pts.frustumCulled = false;
    pts.renderOrder = 5;
    scene.add(pts);
    for (let i = 0; i < n; i++) seeds.push({ pos, i, a: Math.random() * Math.PI * 2, r: Math.sqrt(Math.random()) * radius * 0.85, t: Math.random(), v: 0.08 + Math.random() * 0.1 });
    return geo;
  });
  const place = () => {
    for (const s of seeds) s.pos.set([x + Math.cos(s.a) * s.r, 0.5 + s.t * height, z + Math.sin(s.a) * s.r], s.i * 3);
    for (const g of sets) g.attributes.position.needsUpdate = true;
  };
  place();
  return (dt, calm) => {
    if (calm) return;
    for (const s of seeds) s.t = (s.t + dt * s.v) % 1;
    place();
  };
}

// The golden ring in the middle of the plaza where everyone appears.
function spawnCircle(scene, { x, z }, y = 0) {
  const ring = glowRing(y ? 8.5 : 10, '#ffe14a', { width: 1.2, opacity: 0.9 });
  ring.position.set(x, y, z);
  scene.add(ring);
  // the spawn ring shines: an aurora light column rises from it with magic dust spiralling up
  const shine = shineRing(8.2, '#ffc21a', '#fff6b0', { beamHeight: 34, beamOpacity: 0.85 });
  shine.position.set(x, y + 0.02, z);
  scene.add(shine);
  return (dt, time) => { ring.children[1].material.opacity = 0.12 + Math.sin(time * 2.4) * 0.06; };
}

export class StartingPlace {
  constructor(scene, physics) {
    this.scene = scene;
    this.updaters = [];
    const add = (fn) => this.updaters.push(fn);

    buildGround(scene);
    const walls = buildWalls(scene, physics); // the stone walls round the world, grass and flowers on top
    add((dt) => { if (!this.quality?.isCalm) walls.update(dt); }); // the grass keeps still while the game must stay light
    this.pens = new Pens(scene, physics);
    add((dt, t, player) => this.pens.update(dt, t, player, !!this.quality?.isCalm));
    // the golden spawn ring on the ground
    add(spawnCircle(scene, PLAZA.spawn));

    // ---- under the archway: the red line across the opening, and "Safe Zone" painted behind it
    buildRedLine(scene);

    // ---- the props either side of the opening, each turned to face the spawn
    const S = 2; // the props stand twice their built size, to suit the wide Starting Place
    const prop = (object, at, { box = null, faceSpawn = true } = {}) => {
      object.position.set(at.x, 0, at.z);
      object.scale.setScalar(S);
      // turned towards the spawn, but only a little, so the row still faces the plaza
      if (faceSpawn) object.rotation.y = Math.max(-0.45, Math.min(0.45, Math.atan2(PLAZA.spawn.x - at.x, PLAZA.spawn.z - at.z)));
      scene.add(object);
      // each prop keeps its own clock (its swaps and bobbing run on it)
      // (it keeps still while the player is far up the track and cannot see it, saving the work)
      if (object.userData.update) { let clock = 0; add((dt, t, player) => { clock += dt; if (player && player.z < WORLD.lineZ - 400) return; object.userData.update(dt, clock); }); }
      if (box) physics.addBox(at.x - box[0] * S, at.x + box[0] * S, at.z - box[1] * S, at.z + box[1] * S, box[2] && box[2] * S);
      return object;
    };
    // right of the opening: the Shop stall, the free gift and the Trails stall
    prop(buildMarketStall({ title: 'SHOP', sub: 'Hackers, eggs and boosts', roof: ['#2d8bff', '#ffffff'], accent: '#19e6ff', titleFill: '#5fd0ff', goods: 'shop' }), PLAZA.hammerShop, { box: [7.6, 4.2] });
    prop(buildBigGift(), PLAZA.freeGift, { box: [3.2, 3.2, 6], faceSpawn: false });
    prop(buildMarketStall({ title: 'TRAILS', sub: 'Increase your multiplier', roof: ['#ff9a1a', '#ffffff'], accent: '#ffb03a', titleFill: '#ffd23a', goods: 'trails' }), PLAZA.auraShop, { box: [7.6, 4.2] });
    // left of the opening: the Sell stall, the bike on its stage, the fuse machine and the lucky wheel
    prop(buildMarketStall({ title: 'SELL', sub: 'Sell your hackers for cash', roof: ['#3ac85a', '#ffffff'], accent: '#39ff6a', titleFill: '#7dff3a', goods: 'sell' }), PLAZA.sellStall, { box: [7.6, 4.2] });
    prop(buildBikeStage(), PLAZA.bike, { box: [6.6, 6.6, 1.5], faceSpawn: false });
    physics.addBox(PLAZA.bike.x - 14, PLAZA.bike.x + 14, PLAZA.bike.z - 14, PLAZA.bike.z - 12); // the billboard
    prop(buildFuseBox(), PLAZA.fuse, { box: [5, 4] });
    prop(buildLuckyWheel(), PLAZA.wheel, { box: [4.2, 4.2] });

    // ---- round every object: a glowing ring, a column of aurora light and binary rising from it
    const lb = (i) => ({ x: PLAZA.leaderboards[i].x, z: WORLD.lineZ + 12 });
    for (const [at, r, outer, inner] of [
      [PLAZA.hammerShop, 15, '#19e6ff', '#c8f8ff'],
      [PLAZA.freeGift, 10, '#ff9a1a', '#fff0b0'],
      [PLAZA.auraShop, 15, '#ffb03a', '#fff0b0'],
      [PLAZA.sellStall, 15, '#39ff6a', '#e0ffd0'],
      [PLAZA.bike, 14, '#19e6ff', '#ffd0f4'],
      [PLAZA.fuse, 12, '#c04bff', '#f0d8ff'],
      [PLAZA.wheel, 11, '#ff8a1a', '#fff0b0'],
      ...PLAZA.leaderboards.map((b, i) => [lb(i), 18, b.color, '#ffffff']),
    ]) {
      const tick = auraSpot(scene, at.x, at.z, r, outer, inner);
      add((dt, t, player) => tick(dt, !!this.quality?.isCalm || (player && player.z < WORLD.lineZ - 400))); // still while you are far up the track
    }

    // ---- the leaderboards against the north wall: boards of planks on posts
    this.leaderboards = PLAZA.leaderboards.map((lb) => {
      const board = new Leaderboard(scene, {
        x: lb.x, z: WORLD.lineZ + 5, title: lb.title, color: lb.color,
        unit: lb.id === 'most_money' ? '/s' : lb.id === 'most_playtime' ? 'm' : '', facing: 0, style: 'wood',
      });
      const LB_SCALE = 2.2; // big: they tower over the plaza and read from far away
      board.root.scale.setScalar(LB_SCALE);
      const f = board.footprint();
      const grow = (a, b) => [(a + b) / 2 - ((b - a) / 2) * LB_SCALE, (a + b) / 2 + ((b - a) / 2) * LB_SCALE];
      const [minX, maxX] = grow(f.minX, f.maxX);
      const [minZ, maxZ] = grow(f.minZ, f.maxZ);
      physics.addBox(minX, maxX, minZ, maxZ);
      return board;
    });
    add((dt) => this.leaderboards.forEach((b) => b.update(dt)));

    // ---- bushes along the plaza's side walls (no trees in the Starting Place)
    const decor = new Voxels();
    const rand = rng(3);
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1;
      addBush(decor, side * (WORLD.startHalfX - 8 - rand() * 10), 40 + rand() * (WORLD.southZ - 80), 1 + rand() * 0.6, rand);
    }
    scene.add(decor.mesh({ flat: true }));

    // ---- the opening onto the track: no archway over it (the day/night wall comes down here)
    // "SAFE ZONE" painted big on the ground just inside the opening: white slanted letters with a thick
    // black outline, read standing in the Starting Place looking out to the track
    {
      const cv = document.createElement('canvas');
      cv.width = 2048; cv.height = 360;
      const g = cv.getContext('2d');
      g.font = 'italic 900 270px Fredoka, "Arial Black", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = 46; g.strokeStyle = '#0d0d12';
      g.strokeText('SAFE ZONE', 1024, 190);
      g.fillStyle = '#f2f2f2';
      g.fillText('SAFE ZONE', 1024, 190);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      const W = 120, H = W * cv.height / cv.width;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(0, 0.12, WORLD.lineZ + 22);
      m.renderOrder = 1;
      m.receiveShadow = true;
      scene.add(m);
    }
    // Stages 1 and 2, as in the reference video: open green ground with a few trees, stumps and rocks,
    // and a platform of soil blocks where the protector keeps its boxes (the chicken with its strapped
    // cases, then the touch phone with its switch boxes). Players lift the boxes (see BoxHunt).
    this.blockStages = [
      [ZONES[0], ForestKeeper, 'leaf', 1, 'forest'], [ZONES[1], YellowKeeper, 'stone', -1, 'rocky'],
      [ZONES[2], RedKeeper, 'melon', 1, 'sandy'], [ZONES[3], JungleKeeper, 'lagoon', -1, 'lagoon'], [ZONES[4], SnowKeeper, 'gem', 1, 'snowfield'],
      [ZONES[5], LavaKeeper, 'magma', -1, 'lavaflow'], [ZONES[6], DesertKeeper, 'aqua', 1, 'dunes'], [ZONES[7], OceanKeeper, 'planet', -1, 'seabed'],
      [ZONES[8], BlossomKeeper, 'rainbow', 1, 'blossom'], [ZONES[9], SwampKeeper, 'flame', -1, 'swampland'], [ZONES[10], GlitchKeeper, 'glitch', 1, 'glitch'],
    ].map(([zone, Keeper, style, side, theme]) => {
      const group = new THREE.Group();
      group.userData.noCull = true; // it has its own distance check (below), and its protector moves about
      scene.add(group);
      const stage = buildBlockStage(group, physics, zone, { side, seed: zone.id * 17 + 3, theme });
      const spawner = new BoxSpawner(group, zone, { spots: stage.spots, y: stage.y, height: BOX_H, style, mesh: (kind) => buildLootBox(style, kind) });
      const keeper = new Keeper(group, zone, stage);
      let saved = 0, tick = zone.id;
      add((dt, t, player) => {
        // drawn only while the player is near (or its protector is out chasing)
        const pz = player ? player.z : 0, q = this.quality?.settings, NEAR = q?.stageNear ?? 1100;
        group.visible = (pz < zone.maxZ + NEAR && pz > zone.minZ - NEAR) || !!keeper.hunted;
        if (!group.visible) return;
        // a stage the player is not on animates less often on the lower tiers (its time is saved up,
        // so it never runs slow); the one they are on, or one whose protector is chasing, every frame
        const inside = pz < zone.maxZ + 150 && pz > zone.minZ - 150;
        saved += dt;
        if (!inside && !keeper.hunted && ++tick % (q?.farAnimEvery || 1)) return;
        dt = saved; saved = 0;
        stage.update(dt, t); spawner.update(dt, t); if (!keeper.hunted) keeper.update(dt, t, null);
      });
      return { stage, spawner, keeper, group, style };
    });
  }

  // Every stage's boxes and protector, by zone id.
  spawners() { return this.blockStages.map((s) => s.spawner); }
  guardianFor(zoneId) { return this.blockStages.find((s) => s.spawner.zone?.id === zoneId)?.keeper || null; }

  inWater(x, z) {
    return this.blockStages.some((s) => s.stage.inWater(x, z));
  }

  update(dt, time, player = null) {
    updateShineRings(time, dt);
    for (const fn of this.updaters) fn(dt, time, player);
  }
}
