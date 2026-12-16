// Auto graphics quality: keeps the game smooth on every device and connection.
//
// It watches two things all the time:
//   - performance: the real frame rate (averaged, so one hitch doesn't count)
//   - signal: the browser's connection info (2g/3g, data saver, its round trip) and the measured ping
//     to the game server
// and picks one of four tiers. It starts at Medium (Low on a weak phone or a poor connection), drops a
// tier as soon as the game runs slow or the signal gets bad, and climbs one tier at a time, slowly,
// while everything stays smooth, up to what the signal allows. Low switches the shadows off.
//
// Never blurry: the drawing resolution never goes below the screen's own pixels (pixel ratio 1), so
// the player and everything near them stay sharp at every tier. What the low tiers save on is the
// extra sharpness of high-DPI screens, shadows, how far away things are drawn (a soft fog hides
// the cut-off), and how often far-off scenery animates.

import * as THREE from 'three';

export const TIERS = [
  // Lite: for very weak phones and very poor connections; still never below the screen's own pixels
  // detailK: a thing of radius r stays drawn out to r * detailK (but always to well inside the fog);
  // lodNear: other players closer than this animate every frame and show their name
  { name: 'Lite', dpr: 1, shadows: false, shadowMap: 512, shadowBox: 50, shadowEvery: 4, fogNear: 170, fogFar: 470, far: 560, stageNear: 450, farAnimEvery: 4, detailK: 14, lodNear: 110 },
  { name: 'Low', dpr: 1, shadows: false, shadowMap: 512, shadowBox: 50, shadowEvery: 4, fogNear: 240, fogFar: 640, far: 760, stageNear: 650, farAnimEvery: 3, detailK: 22, lodNear: 150 },
  // Medium: a few shadows, only round the player (a small shadow box, redrawn every other frame)
  { name: 'Medium', dpr: 1.25, shadows: true, shadowMap: 1024, shadowBox: 55, shadowEvery: 2, fogNear: 330, fogFar: 950, far: 1150, stageNear: 900, farAnimEvery: 2, detailK: 36, lodNear: 220 },
  { name: 'High', dpr: 1.5, shadows: true, shadowMap: 2048, shadowBox: 90, shadowEvery: 1, fogNear: 420, fogFar: 1300, far: 2600, stageNear: 1100, farAnimEvery: 1, detailK: 70, lodNear: 320 },
  { name: 'Ultra', dpr: 2, shadows: true, shadowMap: 2048, shadowBox: 110, shadowEvery: 1, fogNear: 520, fogFar: 1600, far: 3000, stageNear: 1300, farAnimEvery: 1, detailK: 120, lodNear: 420 },
];

// Never hidden, on any tier: everything this close to the camera (the player and all round them).
const KEEP_NEAR = 90;
const CULL_EVERY = 0.25;   // seconds between detail checks

const CHECK_EVERY = 1;     // seconds between decisions
const SLOW_FPS = 45;       // below this (on average) it drops a tier
const SMOOTH_FPS = 55;     // above this for UP_AFTER seconds it may climb a tier
const UP_AFTER = 8;

export class QualityManager {
  constructor({ renderer, scene, camera, sun }) {
    Object.assign(this, { renderer, scene, camera, sun });
    this.fps = 60;
    this.ping = 0;          // ms, measured against the server (0 until known)
    this.smoothFor = 0;
    this.checkT = CHECK_EVERY;
    this.listeners = new Set();
    const weak = this.weakDevice();
    this.tier = weak ? 1 : 2; // Low on weak devices, else Medium
    this.apply(true);
  }

  // A phone with little memory or few cores starts at Low.
  weakDevice() {
    const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;
    const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
    return mem <= 3 || cores <= 3 || (mobile && mem <= 4);
  }

  // The signal: 0 = poor, 1 = fair, 2 = good (from the measured ping and the browser's own estimate).
  signal() {
    const c = navigator.connection;
    let s = 2;
    if (c) {
      if (c.saveData || /(^|-)2g$/.test(c.effectiveType || '')) s = 0;
      else if (c.effectiveType === '3g' || (c.rtt && c.rtt > 300) || (c.downlink && c.downlink < 1.5)) s = 1;
    }
    if (this.ping > 450 || (this.jitter || 0) > 150) s = 0;   // slow, or not stable
    else if ((this.jitter || 0) > 70) s = Math.min(s, 1);
    else if (this.ping > 220) s = Math.min(s, 1);
    if (typeof navigator.onLine === 'boolean' && !navigator.onLine) s = 0;
    return s;
  }

  // The best tier the signal allows: poor signal keeps it at Low, fair at Medium.
  cap() { return [1, 2, 4][this.signal()]; }

  // the ping, and how much it jumps about (jitter): an unstable signal counts as a poor one
  setPing(ms) {
    if (this.ping) this.jitter = (this.jitter || 0) * 0.7 + Math.abs(ms - this.ping) * 0.3;
    this.ping = this.ping ? this.ping * 0.7 + ms * 0.3 : ms;
  }

  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }

  get settings() { return TIERS[this.tier]; }

  // Calm: the scenery keeps still (the grass on the walls stops swaying)
  // whenever the game is on Lite or Low, the signal is poor, or the frame rate dips, so the game
  // itself never lags. It moves again once things are smooth.
  calm() {
    const want = this.tier <= 1 || this.signal() === 0 || this.fps < 40;
    if (want) this.calmFor = 3;                      // stay still a few seconds after it last dipped
    else this.calmFor = Math.max(0, (this.calmFor || 0) - (this.lastDt || 0));
    return this.calmFor > 0;
  }

  // ---------------------------------------------------------------- detail culling
  // Far away, small things are not drawn: they vanish only deep inside the fog (where they are
  // already almost gone), so nothing pops in front of you, and big landmarks stay to the horizon.
  // Nothing within KEEP_NEAR of the camera is ever hidden, so the player and everything near them
  // always look whole. Hidden things are taken off the camera's layer (their own `visible` stays
  // the game's to set), and come back the moment you get close.
  track(root, maxRadius = 45) {
    this.details = this.details || [];
    const box = new THREE.Box3(), sphere = new THREE.Sphere();
    const visit = (node) => {
      if (node.userData.noCull || node.isLight || node.isCamera) return;
      box.setFromObject(node);
      if (box.isEmpty()) return;
      box.getBoundingSphere(sphere);
      if (sphere.radius <= maxRadius && node !== root) {
        this.details.push({ node, center: sphere.center.clone(), radius: Math.max(0.5, sphere.radius), hidden: false });
        return;
      }
      for (const c of node.children) visit(c);
    };
    visit(root);
    this.cullT = 0;
    return this.details.length;
  }

  cullDetails(rawDt) {
    if (!this.details?.length) return;
    this.cullT -= rawDt;
    if (this.cullT > 0) return;
    this.cullT = CULL_EVERY;
    const t = this.settings, cam = this.camera.position;
    const deep = t.fogNear + (t.fogFar - t.fogNear) * 0.6;   // 60% into the fog
    let hidden = 0;
    for (const d of this.details) {
      const reach = Math.min(t.far, Math.max(KEEP_NEAR, deep, d.radius * t.detailK)) + d.radius;
      const hide = cam.distanceTo(d.center) > reach;
      if (hide !== d.hidden) {
        d.hidden = hide;
        d.node.traverse((n) => { if (hide) n.layers.disable(0); else n.layers.enable(0); });
      }
      if (hide) hidden++;
    }
    this.hiddenDetails = hidden;
  }

  // Call every frame with the real (unclamped) frame time.
  update(rawDt) {
    this.lastDt = Math.min(rawDt, 1);
    this.cullDetails(rawDt);
    this.isCalm = this.calm();
    if (rawDt > 0 && rawDt < 1) this.fps += (1 / rawDt - this.fps) * Math.min(1, rawDt * 2); // ~0.5 s average
    // Medium redraws the sun's shadows every other frame; High and Ultra every frame
    this.frameNo = (this.frameNo || 0) + 1;
    const sm = this.renderer.shadowMap;
    if (this.settings.shadows) { sm.autoUpdate = false; if (this.frameNo % this.settings.shadowEvery === 0) sm.needsUpdate = true; }
    if (document.hidden) return;
    this.checkT -= rawDt;
    if (this.checkT > 0) return;
    this.checkT = CHECK_EVERY;
    const cap = this.cap();
    let next = this.tier;
    if (this.tier > cap) next = cap;                                   // the signal got worse
    else if (this.fps < SLOW_FPS && this.tier > 0) { next = this.tier - (this.fps < 25 && this.tier > 1 ? 2 : 1); this.smoothFor = -6; } // very slow: two steps at once // running slow: drop now, and wait before trying higher again
    else if (this.fps > SMOOTH_FPS) {
      this.smoothFor += CHECK_EVERY;
      if (this.smoothFor >= UP_AFTER && this.tier < cap) { next = this.tier + 1; this.smoothFor = 0; } // smooth for a while: one step up
    } else this.smoothFor = Math.max(0, this.smoothFor);
    if (next !== this.tier) { this.tier = next; this.apply(); }
  }

  apply(first = false) {
    const t = this.settings;
    const { renderer, scene, camera, sun } = this;
    renderer.setPixelRatio(Math.max(1, Math.min(window.devicePixelRatio || 1, t.dpr))); // never under the screen's own pixels
    if (sun) {
      if (sun.castShadow !== t.shadows) sun.castShadow = t.shadows;
      // the shadows cover only so far round the player (smaller on Medium)
      const b = sun.shadow.camera;
      if (b.right !== t.shadowBox) { Object.assign(b, { left: -t.shadowBox, right: t.shadowBox, top: t.shadowBox, bottom: -t.shadowBox }); b.updateProjectionMatrix(); }
      if (sun.shadow.mapSize.x !== t.shadowMap) {
        sun.shadow.mapSize.set(t.shadowMap, t.shadowMap);
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
      }
    }
    renderer.shadowMap.type = this.tier >= 3 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    renderer.shadowMap.needsUpdate = true;
    if (scene.fog) { scene.fog.near = t.fogNear; scene.fog.far = t.fogFar; }
    camera.far = t.far;
    camera.updateProjectionMatrix();
    if (!first) for (const fn of this.listeners) fn(this);
  }

  // For the HUD: signal bars (1-4), ping, fps and the tier's name.
  status() {
    const s = this.signal();
    const bars = !this.ping ? [1, 3, 4][s] : this.ping < 90 ? 4 : this.ping < 180 ? 3 : this.ping < 350 ? 2 : 1;
    return { bars: Math.min(bars, [1, 3, 4][s]), ping: Math.round(this.ping), fps: Math.round(this.fps), tier: this.settings.name };
  }

  // How far away another player still animates every frame and shows their name.
  lodNear() { return this.settings.lodNear;
  }
}
