// SHARED with the server (steal-a-hacker-egg-server/src/shared/gameData.js): keep both copies the same.
//
// The map: north is -Z. The Starting Place is a wide walled
// square south of lineZ, with an opening in the middle of its north wall that leads onto the track.
// The track is narrower (halfX) and runs north through the zones, one after another, each longer
// than the one before. The look (dirt walls with hanging grass, fenced pens, the timer archway, the
// garden with its canal and arched bridge) follows the reference video.

export const GAME_NAME = 'Steal a Hacker Egg';
// The game's id on Bloxity (its hosting app, its slug and its leaderboards all use it).
export const GAME_ID = 'steal-a-hacker-egg';
export const ROOM_NAME = 'starting_place';

// 12 zones from Grass to Crystal, each longer than the last (world units along the track).
export const ZONE_DEPTHS = [300, 360, 420, 500, 580, 680, 800, 860, 920, 1000, 1080]; // 11 stages, then the wall that closes the track
const LINE_Z = -20;

export const WORLD = {
  avatarScale: 0.78,
  halfX: 150,         // half width of the track
  startHalfX: 450,    // half width of the Starting Place (wider than the track)
  southZ: 290,        // the Starting Place's south wall
  lineZ: LINE_Z,      // its north wall, the red line and the archway over the opening
  northZ: LINE_Z - ZONE_DEPTHS.reduce((a, b) => a + b, 0), // the far end of the last zone
  openingHalf: 150,   // half width of the opening in the north wall (= halfX)
  wallHeight: 72,     // the Starting Place walls
  trackWallHeight: 72,
  wallThickness: 40,  // walls are thick: their grassy tops read as high ground behind them
};

// Half the width you can walk in at a point along the map.
export const halfWidthAt = (z) => (z > WORLD.lineZ ? WORLD.startHalfX : WORLD.halfX);

// Seven frames (pens): five in a row along the back (south) wall
// facing the track, and one by each side wall facing the middle. Each plot has its own local frame:
// +x points out of the entrance, the pen is at -x, everything is drawn PLOT_SCALE times its local
// size, and rot turns the local frame about the vertical axis (0 = entrance faces east, PI = west,
// PI / 2 = north, towards the track).
export const PLOT_SCALE = 0.7;
// the frames are big, with a clear gap of about 30 between neighbours and 25 between a frame and the
// wall behind it
const BACK_ROW_Z = 195;
const BACK_ROW_STEP = 138;
const SIDE_Z = 100;
const SIDE_X = 356;
const FACE_TRACK = Math.PI / 2;
export const PLOTS = [
  { x: -SIDE_X, z: SIDE_Z, rot: 0 },                      // left, entrance facing the middle (east)
  ...[-2, -1, 0, 1, 2].map((i) => ({ x: i * BACK_ROW_STEP, z: BACK_ROW_Z, rot: FACE_TRACK })),
  { x: SIDE_X, z: SIDE_Z, rot: Math.PI },                 // right, entrance facing the middle (west)
];
export const MAX_CLIENTS = PLOTS.length;

// In plot units: the fenced pen, its gate, the two upgrade boards and the treadmill in front.
export const PLOT = {
  penMinX: -98,
  penMaxX: -2,
  penHalfZ: 48,     // a square frame: as wide as it is deep
  cornerRadius: 0,                // square corners, no curves
  gateHalf: 8,                    // the opening in the pen's front fence
  penSign: { x: 10, z: 22 },      // "Upgrade Frame" board, beside the gate
  treadmill: { x: 24, z: -24 },   // the treadmill, out in front of the frame beside its stairs
  treadSign: { x: 24, z: -66 },   // "Upgrade Treadmill" board, beside the treadmill (clear of it at its biggest)
  spawn: { x: 38, z: 0 },
};

const turn = (rot) => ({ c: Math.round(Math.cos(rot) * 1e9) / 1e9, s: Math.round(Math.sin(rot) * 1e9) / 1e9 });

export function plotToWorld(plot, lx, lz) {
  const { c, s } = turn(plot.rot);
  const X = lx * PLOT_SCALE, Z = lz * PLOT_SCALE;
  return { x: plot.x + X * c + Z * s, z: plot.z - X * s + Z * c };
}

export function worldToPlot(plot, x, z) {
  const { c, s } = turn(plot.rot);
  const dx = x - plot.x, dz = z - plot.z;
  return { x: (dx * c - dz * s) / PLOT_SCALE, z: (dx * s + dz * c) / PLOT_SCALE };
}

export function inPen(plot, x, z, margin = 0) {
  const l = worldToPlot(plot, x, z);
  const m = margin / PLOT_SCALE;
  return l.x >= PLOT.penMinX - m && l.x <= PLOT.penMaxX + m && Math.abs(l.z) <= PLOT.penHalfZ + m;
}

// The Starting Place is Grow's layout drawn shallower and wider: the frames sit closer to the track (the track keeps its size).
// The things in the Starting Place, either side of the track opening (like Grow's shops), leaving
// the centre lane open from the spawn to the track, and a wide walkway (about 20) between them and the wall.
export const PLAZA = {
  spawn: { x: 0, z: 60 },
  // right of the opening (+x), going out from it: the Shop stall, the free gift, the Top Cash board
  // against the wall, the Trails stall and the Top Playtime board
  hammerShop: { x: 190, z: 26 },   // the Shop stall (walk up to it: the phone shop opens)
  freeGift: { x: 240, z: 10 },     // (walk up to it: the free chest opens)
  auraShop: { x: 345, z: 26 },     // the Trails stall (walk up to it: the trails shop opens)
  // the boards stand against the north wall; their order is Money, Speed, Playtime (see Game.js)
  leaderboards: [
    { id: 'most_money', title: 'TOP CASH', x: 292, color: '#7dff3a' },
    { id: 'most_strength', title: 'TOP SPEED', x: -300, color: '#5fd0ff' },
    { id: 'most_playtime', title: 'TOP PLAYTIME', x: 405, color: '#ffb03a' },
  ],
  // left of the opening (-x), going out from it: the Sell stall, the bike on its stage, the Top Speed
  // board against the wall, the fuse machine and the lucky wheel
  sellStall: { x: -190, z: 26 },   // (walk up to it: selling opens)
  bike: { x: -245, z: 16 },
  fuse: { x: -352, z: 20 },        // (walk up to it: the shop opens at its featured deals)
  wheel: { x: -408, z: 12 },
};

const zoneStart = (i) => WORLD.lineZ - ZONE_DEPTHS.slice(0, i).reduce((a, b) => a + b, 0);
const span = (i) => ({ maxZ: zoneStart(i), minZ: zoneStart(i + 1), depth: ZONE_DEPTHS[i] });

// ground: the checker's two colours; wall / grass: the walls' dirt and the grass on top
export const ZONES = [
  {
    // the forest: bright green studded ground, blocky trees, piles of grey stud blocks, bushes
    id: 1, name: 'Forest', strength: 0, ...span(0), ground: ['#52d63a', '#4ccd35'], wall: '#c8714d', grass: '#4fd23a', stone: '#c9d8e4',
    studs: true,
  },
  {
    // the rocky ground: grey studded stone, stepped ledges and outcrops of rock, a few dry bushes
    id: 2, name: 'Rocky', strength: 900, ...span(1), ground: ['#9da1a8', '#959aa1'], wall: '#e8843a', grass: '#4fd23a', stone: '#c9d8e4',
    studs: true,
  },
  {
    // the sand: yellow studded sand, palm trees, dunes and sandstone blocks
    id: 3, name: 'Sandy', strength: 5_000, ...span(2), ground: ['#f2cd68', '#ecc560'], wall: '#5fb4ee', grass: '#4fd23a', stone: '#c9d8e4',
    studs: true,
  },
  {
    // the jungle: bright green studded ground, blue pools rimmed with grey stud blocks, flat-topped trees
    id: 4, name: 'Jungle', strength: 25_000, ...span(3), ground: ['#4fd63a', '#49cd35'], wall: '#2f86e0', grass: '#e8d6a0', stone: '#f3e2c0',
    studs: true,
  },
  {
    // the snow: white studded snow, snowy bushes, snow-topped trees, tall spires of ice
    id: 5, name: 'Snow', strength: 120_000, ...span(4), ground: ['#f2f5f9', '#e9eef4'], wall: '#ec8a34', grass: '#2f6a2c', stone: '#a8b4a0',
    studs: true,
  },
  {
    // the lava: dark red-brown studded rock, rivers of glowing lava, lava pouring down the walls
    id: 6, name: 'Lava', strength: 600_000, ...span(5), ground: ['#7c5348', '#744b40'], wall: '#5a4ae0', grass: '#ffffff', stone: '#d8f0ff',
    studs: true,
  },
  {
    // the desert: deep yellow studded sand, flat-topped trees, patches of grass, bleached bones
    id: 7, name: 'Desert', strength: 3e6, ...span(6), ground: ['#f2c63a', '#eabd32'], wall: '#d8283a', grass: '#2a2628', stone: '#5a5558',
    studs: true,
  },
  {
    // the ocean floor: deep blue studded seabed, waterfalls down the walls, fallen marble columns, weed and coral
    id: 8, name: 'Ocean', strength: 1.5e7, ...span(7), ground: ['#2c3cc0', '#2735ae'], wall: '#efe9f4', grass: '#2fae2a', stone: '#ffffff',
    studs: true,
  },
  {
    // the blossom: lime green studded grass, cherry trees, drifts of pink petals, little flowers
    id: 9, name: 'Blossom', strength: 8e7, ...span(8), ground: ['#90e83c', '#86dd36'], wall: '#f2f4fc', grass: '#e8dcb8', stone: '#ffffff',
    studs: true,
  },
  {
    // the swamp: olive green studded grass, patches of red mud, big blocky trees, pools with lily pads and a jetty
    id: 10, name: 'Swamp', strength: 4e8, ...span(9), ground: ['#8cc43a', '#84ba34'], wall: '#8a4a26', grass: '#3a2c70', stone: '#ffffff',
    studs: true,
  },
  {
    // the glitched dimension: dark purple studded floor, streaks of neon, glowing spikes, glitching screens;
    // the wall at its far end closes the track
    id: 11, name: 'Glitched Dimension', strength: 2e9, ...span(10), ground: ['#3a2470', '#342066'], wall: '#3a2ab0', grass: '#d89a2a', stone: '#ffffff',
    studs: true,
  },
];

export const zoneAt = (z) => (z > WORLD.lineZ ? null : ZONES.find((zone) => z > zone.minZ) || ZONES[ZONES.length - 1]);

// The canal winds across the garden in a blocky zigzag, like the video's: straight runs of water
// along x, each a few steps north or south of the one before, joined by short north-south pieces.
// runs: [{ x0, x1, z }] from wall to wall; the run under the bridge is kept long and straight.
const canalCache = new Map();
export function canalRuns(zone) {
  if (canalCache.has(zone.id)) return canalCache.get(zone.id);
  const c = zone.canal;
  let seed = zone.id * 7919 + 13;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const H = WORLD.halfX;
  const runs = [];
  let x = -H - 4, z = c.z;
  while (x < H + 4) {
    let len = 18 + rand() * 26;
    let x1 = x + len;
    // no step near the bridge: the run that reaches it carries on past it
    const keep = (zone.bridge?.width || 0) / 2 + c.width + 4;
    if (zone.bridge && x1 > zone.bridge.x - keep && x < zone.bridge.x + keep) x1 = Math.max(x1, zone.bridge.x + keep);
    if (x1 > H - 12) x1 = H + 4;
    runs.push({ x0: x, x1, z });
    x = x1;
    const dz = (5 + rand() * 7) * (rand() < 0.5 ? -1 : 1);
    z = Math.max(c.z - c.wave, Math.min(c.z + c.wave, z + dz));
    if (Math.abs(z - runs[runs.length - 1].z) < 4) z = runs[runs.length - 1].z + (z > c.z ? -6 : 6);
  }
  canalCache.set(zone.id, runs);
  return runs;
}

// The canal's centre line (z) at a given x.
export function canalZ(zone, x) {
  const runs = canalRuns(zone);
  return (runs.find((r) => x < r.x1) || runs[runs.length - 1]).z;
}

// Is (x, z) in the canal's water (a run or one of the pieces joining two runs)?
export function inCanal(zone, x, z, pad = 0) {
  const h = zone.canal.width / 2 + pad;
  const runs = canalRuns(zone);
  for (let i = 0; i < runs.length; i++) {
    const r = runs[i];
    if (x >= r.x0 - pad && x <= r.x1 + pad && Math.abs(z - r.z) <= h) return true;
    const n = runs[i + 1];
    if (n && Math.abs(x - r.x1) <= h && z >= Math.min(r.z, n.z) - h && z <= Math.max(r.z, n.z) + h) return true;
  }
  return false;
}

// The boxes each stage's protector keeps (five kinds a stage, one of each on its platform).
// money: what is inside earns, in $ a second (each box a little more or less, with its weight);
// weight: the range a box of the kind weighs, in kg.
export const ZONE_BOXES = {
  1: [
    // the forest's eggs: green, marbled like leaves (the ids stay as they were: players' saves keep them)
    { id: 'meadow', name: 'Leaf Egg', rarity: 'Common', color: '#5cbf45', spots: '#2f7a2a', money: 12, weight: [1.2, 3.8] },
    { id: 'mushroom', name: 'Moss Egg', rarity: 'Common', color: '#4aa83a', spots: '#9ae07a', money: 18, weight: [1.5, 4.5] },
    { id: 'queenbee', name: 'Fern Egg', rarity: 'Common', color: '#7ccf52', spots: '#2f6a2a', money: 25, weight: [2, 5.5] },
    { id: 'trunk', name: 'Vine Egg', rarity: 'Common', color: '#3f9a52', spots: '#b8f08a', money: 32, weight: [2.4, 6] },
    { id: 'beltbag', name: 'Canopy Egg', rarity: 'Uncommon', color: '#8ac83a', spots: '#3a6a1a', money: 40, weight: [3, 7] },
  ],
  2: [
    // the rocky ground's eggs: cream with brown speckles, or carved grey-brown stone
    { id: 'sand', name: 'Pebble Egg', rarity: 'Uncommon', color: '#ece0bc', spots: '#8a7a42', money: 60, weight: [3, 7] },
    { id: 'prickly', name: 'Boulder Egg', rarity: 'Rare', color: '#9a8a76', spots: '#5e5244', money: 120, weight: [4, 9.5] },
    { id: 'scorpion', name: 'Flint Egg', rarity: 'Rare', color: '#e4d6b2', spots: '#6e6a3a', money: 180, weight: [6, 12] },
    { id: 'lever', name: 'Granite Egg', rarity: 'Rare', color: '#a8a2a0', spots: '#5a5458', money: 220, weight: [7, 13] },
    { id: 'dial', name: 'Fossil Egg', rarity: 'Rare', color: '#d8c49a', spots: '#7a5a32', money: 260, weight: [8, 14] },
  ],
  3: [
    // the sand's eggs: green and banded like melons, with leaves
    { id: 'fan', name: 'Melon Egg', rarity: 'Epic', color: '#5aa83a', spots: '#8a5a2a', money: 420, weight: [8, 14] },
    { id: 'ram', name: 'Cactus Egg', rarity: 'Epic', color: '#4a9a4a', spots: '#c8a050', money: 520, weight: [8, 16] },
    { id: 'hdd', name: 'Dune Egg', rarity: 'Epic', color: '#7ab84a', spots: '#9a6a32', money: 640, weight: [10, 18] },
    { id: 'mouse', name: 'Oasis Egg', rarity: 'Epic', color: '#3a8a52', spots: '#b8844a', money: 760, weight: [10, 20] },
    { id: 'phone', name: 'Mirage Egg', rarity: 'Epic', color: '#6ab83a', spots: '#7a4a22', money: 900, weight: [12, 24] },
  ],
  4: [
    // the jungle's eggs: sky-blue with a white cap, or dark red cut like a gem
    { id: 'board', name: 'Lagoon Egg', rarity: 'Legendary', color: '#5ab8f0', spots: '#ffffff', money: 2_100, weight: [15, 28] },
    { id: 'stick', name: 'Garnet Egg', rarity: 'Legendary', color: '#8a1e2a', spots: '#3a0a12', gem: true, money: 2_600, weight: [16, 30] },
    { id: 'monitor', name: 'Splash Egg', rarity: 'Legendary', color: '#3aa0e8', spots: '#ffffff', money: 3_200, weight: [18, 34] },
    { id: 'keyboard', name: 'Ruby Egg', rarity: 'Legendary', color: '#a8202e', spots: '#4a0a14', gem: true, money: 3_900, weight: [20, 36] },
    { id: 'headset', name: 'Tide Egg', rarity: 'Legendary', color: '#7ad0f8', spots: '#ffffff', money: 5_000, weight: [22, 40] },
  ],
  5: [
    // the snow's eggs: cut like gems, in deep reds
    { id: 'gpu', name: 'Frostbite Egg', rarity: 'Mythic', color: '#9a1a28', spots: '#3a0610', money: 11_000, weight: [30, 55] },
    { id: 'pad', name: 'Crimson Egg', rarity: 'Mythic', color: '#c0283a', spots: '#4a0a14', money: 14_000, weight: [32, 60] },
    { id: 'curved', name: 'Cherry Ice Egg', rarity: 'Mythic', color: '#d84a5a', spots: '#5a1420', money: 18_000, weight: [35, 65] },
    { id: 'gphone', name: 'Wine Egg', rarity: 'Mythic', color: '#6a1222', spots: '#2a040c', money: 22_000, weight: [38, 72] },
    { id: 'cpu', name: 'Heart Gem Egg', rarity: 'Mythic', color: '#e0203a', spots: '#5a0814', money: 28_000, weight: [40, 80] },
  ],
  6: [
    // the lava's eggs: dark rock with glowing veins of lava
    { id: 'frost1', name: 'Ember Egg', rarity: 'Cosmic', color: '#ff7a1a', spots: '#3a2420', money: 55_000, weight: [50, 90] },
    { id: 'frost2', name: 'Magma Egg', rarity: 'Cosmic', color: '#ff4a1a', spots: '#2e1e1a', money: 65_000, weight: [52, 92] },
    { id: 'frost3', name: 'Cinder Egg', rarity: 'Cosmic', color: '#ffb21a', spots: '#4a3a34', money: 75_000, weight: [55, 95] },
    { id: 'frost4', name: 'Obsidian Egg', rarity: 'Cosmic', color: '#ff5a2a', spots: '#1a1418', money: 85_000, weight: [58, 98] },
    { id: 'frost5', name: 'Volcano Egg', rarity: 'Cosmic', color: '#ffd23a', spots: '#3a2018', money: 95_000, weight: [60, 100] },
  ],
  7: [
    // the desert's eggs: blue, swirled like water
    { id: 'lava1', name: 'Mirage Pool Egg', rarity: 'Secret', color: '#4ab8f8', spots: '#d8f4ff', money: 300_000, weight: [70, 130] },
    { id: 'lava2', name: 'Oasis Egg', rarity: 'Secret', color: '#2f9ae8', spots: '#c8ecff', money: 350_000, weight: [72, 135] },
    { id: 'lava3', name: 'Spring Egg', rarity: 'Secret', color: '#6acff8', spots: '#ffffff', money: 400_000, weight: [75, 140] },
    { id: 'lava4', name: 'Well Egg', rarity: 'Secret', color: '#3a86e0', spots: '#bfe4ff', money: 450_000, weight: [78, 145] },
    { id: 'lava5', name: 'Sky Drop Egg', rarity: 'Secret', color: '#8adcff', spots: '#ffffff', money: 500_000, weight: [80, 150] },
  ],
  8: [
    // the ocean's eggs: deep purple like the night sky, a glowing ring round them and sparkles
    { id: 'vault1', name: 'Abyss Egg', rarity: 'Eternal', color: '#3a1a6a', spots: '#ff5ad8', money: 1_500_000, weight: [100, 180] },
    { id: 'vault2', name: 'Pearl Moon Egg', rarity: 'Eternal', color: '#2a1a5a', spots: '#c8a8ff', money: 1_800_000, weight: [105, 185] },
    { id: 'vault3', name: 'Deep Star Egg', rarity: 'Eternal', color: '#1e1a4a', spots: '#5ae8ff', money: 2_100_000, weight: [110, 190] },
    { id: 'vault4', name: 'Nebula Egg', rarity: 'Eternal', color: '#4a1a6a', spots: '#ffb0f0', money: 2_500_000, weight: [115, 200] },
    { id: 'vault5', name: 'Trench Egg', rarity: 'Eternal', color: '#241448', spots: '#ff7aa8', money: 2_800_000, weight: [120, 210] },
  ],
  9: [
    // the blossom's eggs: rainbow stripes
    { id: 'cage1', name: 'Petal Egg', rarity: 'Eternal', color: '#ff7ac8', spots: '#ffffff', money: 6_000_000, weight: [130, 230] },
    { id: 'cage2', name: 'Spring Rainbow Egg', rarity: 'Eternal', color: '#ffd23a', spots: '#ffffff', money: 7_000_000, weight: [135, 235] },
    { id: 'cage3', name: 'Bloom Egg', rarity: 'Eternal', color: '#5ad8ff', spots: '#ffffff', money: 8_000_000, weight: [140, 240] },
    { id: 'cage4', name: 'Sakura Egg', rarity: 'Eternal', color: '#ff5aa8', spots: '#ffffff', money: 9_000_000, weight: [145, 245] },
    { id: 'cage5', name: 'Prism Egg', rarity: 'Eternal', color: '#b07aff', spots: '#ffffff', money: 10_000_000, weight: [150, 250] },
  ],
  11: [
    // the glitched dimension's eggs: glowing pink, breaking up into glitches
    { id: 'hay1', name: 'Glitch Egg', rarity: 'Divine', color: '#ff4ad8', spots: '#3ae8ff', money: 150_000_000, weight: [190, 300] },
    { id: 'hay2', name: 'Error Egg', rarity: 'Divine', color: '#ff6ae0', spots: '#ffffff', money: 175_000_000, weight: [195, 305] },
    { id: 'hay3', name: 'Corrupt Egg', rarity: 'Divine', color: '#d83ad8', spots: '#3ae8ff', money: 200_000_000, weight: [200, 310] },
    { id: 'hay4', name: 'Pixel Egg', rarity: 'Divine', color: '#ff3ab0', spots: '#b07aff', money: 225_000_000, weight: [205, 315] },
    { id: 'hay5', name: 'H4CK3R Egg', rarity: 'Divine', color: '#ff7af0', spots: '#3aff8a', money: 250_000_000, weight: [210, 320] },
  ],
  10: [
    // the swamp's eggs: gold, wrapped in flames
    { id: 'cart1', name: 'Bog Flame Egg', rarity: 'Divine', color: '#ffc21a', spots: '#ff7a1a', money: 30_000_000, weight: [160, 260] },
    { id: 'cart2', name: 'Will-o-Wisp Egg', rarity: 'Divine', color: '#ffd84a', spots: '#ffb21a', money: 35_000_000, weight: [165, 265] },
    { id: 'cart3', name: 'Firefly Egg', rarity: 'Divine', color: '#f2e23a', spots: '#ff9a1a', money: 40_000_000, weight: [170, 270] },
    { id: 'cart4', name: 'Marsh Gold Egg', rarity: 'Divine', color: '#ffb81a', spots: '#ff5a1a', money: 45_000_000, weight: [175, 275] },
    { id: 'cart5', name: 'Swamp Sun Egg', rarity: 'Divine', color: '#ffe86a', spots: '#ff8a2a', money: 50_000_000, weight: [180, 280] },
  ],
};

// $ a second, written short: 950 -> $950/s, 2300 -> $2.3K/s.
export function formatMoney(n) {
  const units = [[1e18, 'Qi'], [1e15, 'Qa'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
  for (const [v, u] of units) if (n >= v) return `$${(n / v).toFixed(n / v < 10 ? 1 : 0).replace(/\.0$/, '')}${u}`;
  return `$${Math.round(n)}`;
}

export const RARITY_COLOR = {
  Common: '#d7dde3', Uncommon: '#5ff04a', Rare: '#3fb6ff', Epic: '#c45cff', Legendary: '#ffb21f', Mythic: '#ff3f6c',
  Cosmic: '#a77bff', Secret: '#ffffff', Eternal: '#3fe6ea', Divine: '#ffe14a',
};
