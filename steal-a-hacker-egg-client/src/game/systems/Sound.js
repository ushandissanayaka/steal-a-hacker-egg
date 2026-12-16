// All the game's sound, made in the browser with the Web Audio API (no sound files to download, so
// it starts instantly on any connection):
//   music   Christmas music: Jingle Bells and Deck the Halls (public-domain carols) with sleigh bells,
//           a glockenspiel melody, a bouncy bass, piano stabs, a warm pad and soft drums
//   hit     a heavy thump (a box starting to open)
//   click   every UI button: a water-drop "bloop"
//   coins   upgrades: a shower of coins being collected
//   roar    the protector's roar when you steal one of its boxes, and its growl the whole time it
//           chases you (louder the closer it gets), until the chase ends
// It follows Bloxity's master volume (the speaker button on the profile card) and music volume.
// Browsers only allow sound after the player touches the page, so it starts on the first tap / key.

import { bloxity } from '../../bloxity/bloxity.js';

const BPM = 132;
const STEP = 60 / BPM / 4;        // one 16th note
const BAR = STEP * 16;

// note number -> frequency (69 = A4)
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);

// "Snowy Heist": the game's Christmas music, arranged from three carols that are free for anyone to
// use (all centuries old, in the public domain): Jingle Bells (its verse and chorus) and Deck the
// Halls, in C major at a jolly 132 BPM, with sleigh bells, a glockenspiel melody, a bouncy bass, piano
// stabs on the off-beats, a warm pad and soft drums. A round: verse, chorus, Deck the Halls, chorus.
// Each bar of a melody is a list of [note, length in 16ths]; null = a rest.
const CHORDS = {
  C: { n: [60, 64, 67], b: 36 }, F: { n: [57, 60, 65], b: 41 }, G: { n: [55, 59, 62], b: 43 }, G7: { n: [55, 59, 65], b: 43 },
  D7: { n: [54, 60, 62], b: 38 }, Dm: { n: [57, 62, 65], b: 38 },
};
const r4 = (a, b, c, d) => [[a, 4], [b, 4], [c, 4], [d, 4]];
const JB_VERSE = {
  name: 'verse',
  chords: ['C', 'C', 'C', 'F', 'Dm', 'G', 'G7', 'C', 'C', 'C', 'C', 'F', 'Dm', 'G', 'G7', 'C'],
  mel: [
    r4(67, 76, 74, 72), [[67, 12], [67, 2], [67, 2]], r4(67, 76, 74, 72), [[69, 16]],
    r4(69, 77, 76, 74), [[71, 16]], r4(79, 79, 77, 74), [[76, 16]],
    r4(67, 76, 74, 72), [[67, 12], [67, 4]], r4(67, 76, 74, 72), [[69, 12], [69, 4]],
    r4(69, 77, 76, 74), r4(79, 79, 79, 79), r4(81, 79, 77, 74), [[72, 8], [79, 8]],
  ],
};
const JB_A = [[[76, 4], [76, 4], [76, 8]], [[76, 4], [76, 4], [76, 8]], [[76, 4], [79, 4], [72, 6], [74, 2]], [[76, 16]]];
const JB_CHORUS = {
  name: 'chorus',
  chords: ['C', 'C', 'C', 'C', 'F', 'C', 'D7', 'G7', 'C', 'C', 'C', 'C', 'F', 'C', 'G7', 'C'],
  mel: [
    ...JB_A,
    [[77, 4], [77, 4], [77, 6], [77, 2]], [[77, 4], [76, 4], [76, 4], [76, 2], [76, 2]], r4(76, 74, 74, 76), [[74, 8], [79, 8]],
    ...JB_A,
    [[77, 4], [77, 4], [77, 6], [77, 2]], [[77, 4], [76, 4], [76, 4], [76, 2], [76, 2]], r4(79, 79, 77, 74), [[72, 16]],
  ],
};
const DK_A = [
  [[79, 6], [77, 2], [76, 4], [74, 4]], r4(72, 74, 76, 72), [[74, 2], [76, 2], [77, 2], [74, 2], [76, 6], [74, 2]], [[72, 4], [71, 4], [72, 8]],
];
const DECK = {
  name: 'deck',
  chords: ['C', 'C', 'G7', 'C', 'C', 'C', 'G7', 'C', 'G7', 'C', 'D7', 'G', 'C', 'C', 'G7', 'C'],
  mel: [
    ...DK_A, ...DK_A,
    [[74, 6], [76, 2], [77, 4], [74, 4]], [[76, 6], [77, 2], [79, 4], [74, 4]], [[76, 2], [78, 2], [79, 4], [81, 2], [83, 2], [84, 4]], [[83, 4], [81, 4], [79, 8]],
    ...DK_A,
  ],
};
const SONG = [JB_VERSE, JB_CHORUS, DECK, JB_CHORUS];
const INTRO = 2; // bars of sleigh bells and chords before the first verse

class SoundSystem {
  constructor() {
    this.ctx = null;
    this.started = false;
    this.nextBar = 0;
    this.barNo = 0;
    this.lastRoar = 0;
  }

  // Create the audio graph on the first touch / click / key (browsers block sound before that).
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();               // keeps loud moments from clipping
    comp.threshold.value = -12; comp.ratio.value = 4;
    this.master.connect(comp).connect(ctx.destination);
    this.musicBus = ctx.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus = ctx.createGain();
    this.sfxBus.connect(this.master);
    // a short noise buffer for drums, cracks and splashes
    const len = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    bloxity.onSettings?.(() => this.applyVolume());
    this.applyVolume();
    this.startMusic();
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend(); else this.ctx.resume();
    });
  }

  applyVolume() {
    if (!this.ctx) return;
    const s = bloxity.settings || {};
    const master = Math.max(0, Math.min(1, Number(s.master_volume ?? 80) / 100));
    const music = Math.max(0, Math.min(1, Number(s.music_volume ?? 80) / 100));
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(master, t, 0.05);
    this.musicBus.gain.setTargetAtTime(music * 0.42, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(0.9, t, 0.05);
  }

  // ---------------------------------------------------------------- music

  startMusic() {
    if (this.started) return;
    this.started = true;
    this.nextBar = this.ctx.currentTime + 0.15;
    // schedule a little ahead, a bar at a time
    const tick = () => {
      if (!this.ctx) return;
      while (this.nextBar < this.ctx.currentTime + 0.6) {
        this.scheduleBar(this.nextBar, this.barNo);
        this.nextBar += BAR;
        this.barNo++;
      }
    };
    tick();
    this.timer = setInterval(tick, 120);
  }

  scheduleBar(t0, n) {
    const M = this.musicBus;
    // the intro: sleigh bells shaking over C and G7, then the song round and round
    const intro = n < INTRO;
    const k = n - INTRO;
    const sec = intro ? null : SONG[Math.floor(k / 16) % SONG.length];
    const i = intro ? 0 : k % 16;
    const ch = CHORDS[intro ? (n === 0 ? 'C' : 'G7') : sec.chords[i]];
    const chorus = sec?.name === 'chorus', deck = sec?.name === 'deck', verse = sec?.name === 'verse';

    for (let s = 0; s < 16; s++) {
      const t = t0 + s * STEP;
      // sleigh bells: on every 8th, every 16th in the chorus, a bigger shake on the beat
      if (s % 2 === 0 || chorus) this.sleigh(t, s % 4 === 0 ? 1 : 0.55);
      if (intro) continue;
      // soft drums: a round kick on 1 and 3, a brushed snare on 2 and 4 (from the second verse line)
      if (s === 0 || s === 8) this.kick(t, 0.45);
      if ((s === 4 || s === 12) && !(verse && i < 4)) this.brush(t);
      // the bass: root and fifth, bouncing ("oom-pah"), with a walk up at the end of the bar
      const walk = { 0: 0, 6: 7, 8: 7, 12: 12, 14: 7 };
      if (walk[s] !== undefined && (s % 4 === 0 || deck || chorus)) {
        this.tone(M, 'triangle', hz(ch.b + walk[s]), t, STEP * 2.6, 0.2);
        this.tone(M, 'sine', hz(ch.b + walk[s] - 12), t, STEP * 2.2, 0.16);
      }
      // piano stabs on the off-beats (the jolly "chk" between the bass notes)
      if (s === 4 || s === 12) for (const c of ch.n) this.tone(M, 'triangle', hz(c + 12), t, STEP * 1.4, 0.04, { cutoff: 3000 });
    }
    // a warm pad holding the chord
    for (const c of ch.n) this.tone(M, 'sine', hz(c), t0, BAR * 0.98, 0.028);
    // a chime at the start of each part
    if (!intro && i === 0) this.bell(hz(84), t0, 2.2, 0.07);
    if (intro) return;

    // the melody: a glockenspiel, with a soft flute under it; the chorus doubles it an octave up
    let at = 0;
    for (const [note, len] of sec.mel[i]) {
      if (note !== null) {
        const t = t0 + at * STEP, dur = STEP * len;
        this.tone(M, 'triangle', hz(note), t, Math.max(dur * 0.95, 0.12), verse ? 0.075 : 0.06, { cutoff: 2600, vibrato: len >= 8 });
        this.bell(hz(note + 12), t, Math.min(1.2, dur + 0.4), chorus ? 0.07 : 0.05);
        if (chorus || deck) this.tone(M, 'sine', hz(note + 24), t, Math.min(0.5, dur), 0.018);
      }
      at += len;
    }
  }

  // a glockenspiel / church-bell strike: a pure tone with its bright, slightly out-of-tune overtones
  bell(f, t, dur, vol) {
    const ctx = this.ctx, g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(this.musicBus);
    for (const [m, v] of [[1, 1], [2.76, 0.32], [5.4, 0.12]]) {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f * m; og.gain.value = v;
      o.connect(og).connect(g);
      o.start(t); o.stop(t + (m > 1 ? dur * 0.5 : dur) + 0.02);
    }
  }

  // sleigh bells: a bright jingly shake (filtered noise with a little metallic ring)
  sleigh(t, v = 1) {
    this.noiseHit(this.musicBus, t, 0.08 + v * 0.05, 0.05 * v, { type: 'highpass', freq: 7200 });
    this.noiseHit(this.musicBus, t + 0.018, 0.06, 0.03 * v, { type: 'bandpass', freq: 9800, q: 3 });
    const f = 5600 + Math.random() * 1600;
    this.tone(this.musicBus, 'sine', f, t + 0.01, 0.07, 0.008 * v);
  }

  brush(t) { this.noiseHit(this.musicBus, t, 0.14, 0.12, { type: 'bandpass', freq: 3000, q: 0.5 }); }

  tone(bus, type, freq, t, dur, vol, { cutoff = 0, vibrato = false } = {}) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    let node = o;
    if (vibrato) {
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 6; lg.gain.value = freq * 0.012;
      lfo.connect(lg).connect(o.frequency);
      lfo.start(t + 0.08); lfo.stop(t + dur + 0.05);
    }
    if (cutoff) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; node.connect(f); node = f; }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(vol * 0.6, t + dur * 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    node.connect(g).connect(bus);
    o.start(t); o.stop(t + dur + 0.02);
  }

  noiseHit(bus, t, dur, vol, { type = 'highpass', freq = 7000, q = 0.7 } = {}) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(bus);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  }

  kick(t, v = 0.7) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(this.musicBus);
    o.start(t); o.stop(t + 0.24);
  }
  snare(t) {
    this.noiseHit(this.musicBus, t, 0.16, 0.32, { type: 'bandpass', freq: 2200, q: 0.6 });
    this.tone(this.musicBus, 'triangle', 190, t, 0.1, 0.2);
  }
  hat(t, dur, vol) { this.noiseHit(this.musicBus, t, dur, vol, { type: 'highpass', freq: 8000 }); }
  crash(t) { this.noiseHit(this.musicBus, t, 1.2, 0.12, { type: 'highpass', freq: 5000 }); }

  // ---------------------------------------------------------------- sound effects

  now() { return this.ctx ? this.ctx.currentTime : 0; }

  // a deep thud, a woody knock and a sharp crack
  hit(strength = 1) {
    if (!this.ctx) return;
    const t = this.now(), ctx = this.ctx, bus = this.sfxBus;
    const pitch = 0.9 + Math.random() * 0.2;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(180 * pitch, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.18);
    g.gain.setValueAtTime(0.9 * strength, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g).connect(bus);
    o.start(t); o.stop(t + 0.32);
    this.tone(bus, 'square', 320 * pitch, t, 0.07, 0.22, { cutoff: 1400 });          // the knock
    this.noiseHit(bus, t, 0.09, 0.55 * strength, { type: 'bandpass', freq: 3200, q: 1.2 }); // the crack
    this.noiseHit(bus, t + 0.02, 0.05, 0.3, { type: 'highpass', freq: 6000 });
  }

  // a box bursting open: a bigger crack and a sparkle
  smash() {
    if (!this.ctx) return;
    const t = this.now();
    this.hit(1.3);
    this.noiseHit(this.sfxBus, t + 0.03, 0.4, 0.5, { type: 'bandpass', freq: 1800, q: 0.5 });
    [84, 88, 91, 96].forEach((n, i) => this.tone(this.sfxBus, 'triangle', hz(n), t + 0.08 + i * 0.05, 0.25, 0.12));
  }

  // a button: a water drop falling into water ("bloop"), a little different every time
  click() {
    if (!this.ctx) return;
    const t = this.now(), ctx = this.ctx;
    const base = 520 + Math.random() * 140;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(base, t);
    o.frequency.exponentialRampToValueAtTime(base * 2.6, t + 0.07);   // the rising "bloop" of a drop
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    o.connect(g).connect(this.sfxBus);
    o.start(t); o.stop(t + 0.15);
    this.noiseHit(this.sfxBus, t, 0.03, 0.08, { type: 'bandpass', freq: 2400, q: 2 }); // the "plip" as it hits the water
    // a tiny splash ring after it
    const o2 = ctx.createOscillator(), g2 = ctx.createGain();
    o2.type = 'sine';
    o2.frequency.setValueAtTime(base * 1.9, t + 0.05);
    o2.frequency.exponentialRampToValueAtTime(base * 3.2, t + 0.11);
    g2.gain.setValueAtTime(0.0001, t + 0.05);
    g2.gain.exponentialRampToValueAtTime(0.14, t + 0.06);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o2.connect(g2).connect(this.sfxBus);
    o2.start(t + 0.05); o2.stop(t + 0.18);
  }

  // an upgrade: a cascade of coins being collected: each one a metal "clink" (a coin's bright,
  // out-of-tune ring) and a two-note "ka-ching" rising, then a sparkle as they land in your pocket
  coins(count = 7) {
    if (!this.ctx) return;
    const t = this.now();
    for (let i = 0; i < count; i++) {
      const at = t + i * 0.065 + Math.random() * 0.02;
      const n = 83 + (i % 4) * 2 + Math.floor(i / 4) * 5;
      this.clink(at, 3800 + Math.random() * 900, 0.16);
      this.tone(this.sfxBus, 'square', hz(n), at, 0.06, 0.07, { cutoff: 5000 });
      this.tone(this.sfxBus, 'square', hz(n + 5), at + 0.05, 0.22, 0.07, { cutoff: 5000 });
      this.tone(this.sfxBus, 'sine', hz(n + 17), at + 0.05, 0.3, 0.05);
    }
    const end = t + count * 0.065 + 0.05;
    this.tone(this.sfxBus, 'triangle', hz(96), end, 0.5, 0.12);   // the final shine
    [100, 103, 108].forEach((m, i) => this.tone(this.sfxBus, 'sine', hz(m), end + 0.04 + i * 0.05, 0.35, 0.04));
  }

  // one coin hitting the others: a short metallic ring (partials that are not in tune with each other)
  clink(t, f, vol) {
    const ctx = this.ctx, g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    g.connect(this.sfxBus);
    for (const [m, v] of [[1, 0.5], [1.48, 0.35], [2.31, 0.25], [3.17, 0.15]]) {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f * m; og.gain.value = v;
      o.connect(og).connect(g);
      o.start(t); o.stop(t + 0.3);
    }
    this.noiseHit(this.sfxBus, t, 0.025, vol * 0.8, { type: 'highpass', freq: 9000 });
  }

  // the guardian's roar: a deep, rough, wobbling growl that swells and dies away (behind you)
  roar(big = 1) {
    if (!this.ctx) return;
    const t = this.now(), ctx = this.ctx;
    if (t - this.lastRoar < 2.5) return;
    this.lastRoar = t;
    const dur = 1.6 + big * 0.4;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(1.0, t + 0.18);
    out.gain.setValueAtTime(1.0, t + dur * 0.55);
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    // it sounds from behind: a little panned and muffled
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(700, t); lp.frequency.linearRampToValueAtTime(1300, t + 0.25); lp.frequency.linearRampToValueAtTime(500, t + dur);
    if (pan) { pan.pan.value = (Math.random() < 0.5 ? -1 : 1) * 0.25; out.connect(lp).connect(pan).connect(this.sfxBus); } else out.connect(lp).connect(this.sfxBus);
    // the voice: detuned saws gliding down, with a fast rough wobble
    const wob = ctx.createOscillator(), wg = ctx.createGain();
    wob.frequency.value = 26; wg.gain.value = 18;
    wob.connect(wg);
    for (const [f, v] of [[92, 0.3], [95, 0.25], [61, 0.3], [138, 0.12]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 1.25, t);
      o.frequency.linearRampToValueAtTime(f, t + 0.3);
      o.frequency.linearRampToValueAtTime(f * 0.72, t + dur);
      wg.connect(o.frequency);
      g.gain.value = v;
      o.connect(g).connect(out);
      o.start(t); o.stop(t + dur + 0.05);
    }
    wob.start(t); wob.stop(t + dur + 0.05);
    // breath and rasp
    const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.8;
    const ng = ctx.createGain(); ng.gain.value = 0.7;
    src.connect(bp).connect(ng).connect(out);
    src.start(t); src.stop(t + dur + 0.05);
    // a ground-shaking rumble under it
    const sub = ctx.createOscillator(), sg = ctx.createGain();
    sub.type = 'sine'; sub.frequency.setValueAtTime(48, t); sub.frequency.linearRampToValueAtTime(34, t + dur);
    sg.gain.value = 0.5;
    sub.connect(sg).connect(out);
    sub.start(t); sub.stop(t + dur + 0.05);
  }
}

// The protector's growl while it chases you: a low, rough, wobbling voice that keeps going until the
// chase ends. near: 0..1, how close it is (louder, higher and rougher up close).
SoundSystem.prototype.growl = function (on, near = 0) {
  if (!this.ctx) return;
  const ctx = this.ctx, t = ctx.currentTime;
  if (on && !this.growlNodes) {
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600;
    out.connect(lp).connect(this.sfxBus);
    const wob = ctx.createOscillator(), wg = ctx.createGain();
    wob.frequency.value = 22; wg.gain.value = 14;
    wob.connect(wg);
    const voices = [[70, 0.3], [73, 0.24], [47, 0.3], [105, 0.1]].map(([f, v]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = f; g.gain.value = v;
      wg.connect(o.frequency);
      o.connect(g).connect(out);
      o.start(t);
      return { o, f };
    });
    const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 380; bp.Q.value = 0.9;
    const ng = ctx.createGain(); ng.gain.value = 0.55;
    src.connect(bp).connect(ng).connect(out);
    src.start(t);
    // a slow swell and fade, so it breathes in and out instead of droning
    const breath = ctx.createOscillator(), bg = ctx.createGain();
    breath.frequency.value = 0.55; bg.gain.value = 0.25;
    breath.connect(bg).connect(out.gain);
    breath.start(t);
    wob.start(t);
    this.growlNodes = { out, lp, voices, stop: [wob, src, breath, ...voices.map((v) => v.o)] };
  }
  const gn = this.growlNodes;
  if (!gn) return;
  if (on) {
    const k = Math.max(0, Math.min(1, near));
    // your heart pounding under the growl, faster the closer it gets ("lub-dub")
    if (!this.beatAt || this.beatAt < t) this.beatAt = t + 0.05;
    if (this.beatAt < t + 0.2) {
      const bt = this.beatAt;
      for (const [dt, v] of [[0, 0.55], [0.16, 0.4]]) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.setValueAtTime(70, bt + dt); o.frequency.exponentialRampToValueAtTime(38, bt + dt + 0.14);
        g.gain.setValueAtTime(0.0001, bt + dt); g.gain.exponentialRampToValueAtTime(v * (0.5 + k * 0.5), bt + dt + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, bt + dt + 0.2);
        o.connect(g).connect(this.sfxBus); o.start(bt + dt); o.stop(bt + dt + 0.22);
      }
      this.beatAt = bt + (0.85 - k * 0.42);
    }
    gn.out.gain.setTargetAtTime(0.35 + k * 0.55, t, 0.15);
    gn.lp.frequency.setTargetAtTime(450 + k * 900, t, 0.2);
    for (const v of gn.voices) v.o.frequency.setTargetAtTime(v.f * (0.9 + k * 0.25), t, 0.3);
  } else {
    gn.out.gain.cancelScheduledValues(t);
    gn.out.gain.setTargetAtTime(0.0001, t, 0.25);
    for (const n of gn.stop) { try { n.stop(t + 1.2); } catch {} }
    this.growlNodes = null;
    this.beatAt = 0;
  }
};

export const sound = new SoundSystem();

// Start on the first touch / click / key, and give every button its water-drop click.
export function startSound() {
  const unlock = () => sound.unlock();
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, unlock, { capture: true, passive: true });
  window.addEventListener('click', (e) => {
    const b = e.target.closest?.('button');
    if (b && !b.disabled) sound.click();
  }, { capture: true });
}
