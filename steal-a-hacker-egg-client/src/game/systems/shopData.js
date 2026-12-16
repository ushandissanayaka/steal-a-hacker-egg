// What the Shop sells, laid out like the reference game's Shop, but paid for with the cash you earn in
// the game instead of real money. Money Packs can't be bought with money, so they cost Strength: you
// trade some of your strength for cash.
//
// Prices are set against what the game pays: Stage 1's pets earn about $10-$50/s each, so the
// cheapest things cost a few minutes of a full Stage 1 frame, and the dearest need the later stages.

// Everything in the Shop is paid for with the dollars you earn in the game (Money packs cost Speed).
//
// Passes: VIP (x2 money, x2 treadmill speed and a VIP title), x2 Unbox Speed (boxes open twice as
// fast) and x2 Money (what your PCs earn).
//   VIP: 1.5x cash, 1.5x egg opening, a VIP crown tag and a [VIP] chat tag, forever.
//   x2 Egg Opening: eggs grow (and hatch) twice as fast.  x2 Money: hackers earn twice as much.
//   Double Carry: carry 2 eggs at once.  Auto Train: Speed comes in by itself, about a step a second.
export const PASSES = [
  { id: 'vip', title: 'VIP MEMBERSHIP', price: 750_000 },
  { id: 'unbox', title: 'x2 Egg Opening', line: ['Eggs open', 'faster!'], price: 400_000, theme: 'rainbow' },
  { id: 'cash', title: 'x2 Money', line: ['2x cash from', 'every hacker!'], price: 1_000_000, theme: 'gold' },
  { id: 'carry', title: 'Double Carry', line: ['Carry 2 eggs', 'at once!'], price: 150_000, theme: 'purple' },
  { id: 'autotrain', title: 'Auto Train', line: ['Speed comes in', 'by itself!'], price: 300_000, theme: 'sky' },
];

// Gear: kept forever. The Mega Treadmill gives 4x the Speed of your best treadmill; the Blocky
// Bat bonks a guardian (it stops for a moment) or a rival (they drop the egg they carry); the Ban
// Hammer smashes a rival so they can't steal for 15s; the Freeze Gun freezes one in ice for 15s.
export const GEAR = [
  { id: 'megatread', title: 'Mega Treadmill', line: ['4x the Speed of', 'your best treadmill'], price: 2_000_000, theme: 'pink', section: 'gear' },
  { id: 'bat', title: 'Blocky Bat', line: ['An unbreakable', 'bat, yours forever'], price: 300_000, theme: 'blue', section: 'gear', tool: true, range: 11, cool: 1.2 },
  { id: 'combo', title: 'Special Combo', line: ['Ban Hammer +', 'Freeze Gun, 2 in 1!'], price: 500_000, theme: 'rainbow', section: 'passes', gives: ['ban', 'freeze'] },
  { id: 'ban', title: 'Ban Hammer', line: ['Smash a thief: they', "can't steal for 15s!"], price: 400_000, theme: 'red', section: 'passes', tool: true, range: 11, cool: 20 },
  { id: 'freeze', title: 'Freeze Gun', line: ['Freeze a rival', 'in ice for 15s!'], price: 200_000, theme: 'ice', section: 'passes', tool: true, range: 45, cool: 20 },
];
export const GEAR_BY_ID = Object.fromEntries(GEAR.map((g) => [g.id, g]));
export const ZAP_SECONDS = 15;

// Boosts that run for a while. Luck: rarer hackers out of every egg you steal or buy (15 minutes).
export const LUCK_BOOST = { price: 50_000, minutes: 15, mult: 2 };
export const MORE_CASH = { potion: 'cash', price: 50_000 };      // x2 cash for 15 minutes (the Cash potion)
export const MORE_SPEED = { potion: 'strength', price: 40_000 }; // x2 treadmill Speed for 15 minutes
// Opening Eggs: a free x2 egg speed for a few minutes, again after a while
export const FREE_EGG_BOOST = { minutes: 5, every: 30 * 60 * 1000 };

// The Index: what finding each hacker pays, and what a whole stage's 8 pay
export const dexReward = (p) => ({ cash: Math.round(Math.max(4_000, p.money * 100)), speed: Math.max(500, Math.round(p.money * 2)) });
export const dexZoneReward = (z) => Math.round(50_000 * Math.pow(4, z - 1));

// ---------------------------------------------------------------- the Christmas Event
// Quests pay cookies; the event's shop sells for cookies. Daily quests change every day (or at once,
// for RESTOCK_PRICE), weekly ones every Monday. need(stage, speedPerStep, income) sizes a quest to
// how far along you are.
const fmtN = (n) => (n >= 1e9 ? `${+(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${+(n / 1e3).toFixed(1)}K` : String(n));
export const EVENT = { name: 'Christmas Event', currency: 'Cookies' };
export const RESTOCK_PRICE = 25_000;
export const QUESTS = [
  { id: 'steal', icon: 'egg', text: (n) => `Steal ${n} eggs`, need: () => 5, cookies: 15 },
  { id: 'speed', icon: 'shoe', text: (n) => `Gain ${fmtN(n)} Speed on treadmills`, need: (z, s) => Math.max(4_200, Math.round((s * 400) / 100) * 100), cookies: 15 },
  { id: 'open', icon: 'gift', text: (n) => `Hatch ${n} eggs`, need: () => 4, cookies: 15 },
  { id: 'earn', icon: 'cash', text: (n) => `Earn $${fmtN(n)} from your hackers`, need: (z, s, inc) => Math.max(4_800, Math.round((inc * 600) / 100) * 100), cookies: 15 },
  { id: 'play', icon: 'tree', text: (n) => `Play for ${n} minutes`, need: () => 20, cookies: 10 },
  { id: 'place', icon: 'egg', text: (n) => `Place ${n} eggs in your base`, need: () => 6, cookies: 10 },
  { id: 'spin', icon: 'egg', text: (n) => `Spin the Random Hacker ${n} times`, need: () => 2, cookies: 20 },
  { id: 'buy', icon: 'cash', text: (n) => `Buy ${n} things in the Shop`, need: () => 2, cookies: 15 },
];
export const QUEST_BY_ID = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
export const WEEKLY = [
  { id: 'steal', mult: 12, cookies: 60 }, { id: 'open', mult: 10, cookies: 60 }, { id: 'earn', mult: 15, cookies: 70 },
  { id: 'play', mult: 9, cookies: 50 }, { id: 'speed', mult: 15, cookies: 60 },
];
export const EVENT_SHOP = [
  { id: 'e_ginger', kind: 'phone', cost: 60 },
  { id: 'e_candy', kind: 'phone', cost: 150 },
  { id: 'e_santa', kind: 'phone', cost: 400 },
  { id: 'luck', kind: 'luck', cost: 25, title: 'x2 Luck', sub: '15 minutes' },
  { id: 'cash', kind: 'cash', cost: 30, amount: 100_000, title: '+$100K', sub: 'Cash' },
  { id: 'speed', kind: 'speed', cost: 30, amount: 25_000, title: '+25K Speed', sub: 'Speed' },
];

// The Hacker Crate: a limited-time crate of PCs (it changes every day). chance in %, money in $/s.
export const HACKER_CRATE = {
  title: 'HACKER CRATE',
  pcs: [
    { id: 'frost', name: 'Frost Hacker', chance: 40, money: 150, body: '#e8ecf2', glow: '#d8e4f4', tier: 'Common' },
    { id: 'ice', name: 'Ice Hacker', chance: 25, money: 260, body: '#eef4f8', glow: '#19e6ff', tier: 'Uncommon' },
    { id: 'midas', name: 'Midas Hacker', chance: 11, money: 900, body: '#17171d', glow: '#ffd23a', tier: 'Epic' },
    { id: 'inferno', name: 'Inferno Hacker', chance: 5.5, money: 2_600, body: '#c81e24', glow: '#ff2a3c', tier: 'Legendary' },
    { id: 'hacker', name: 'Neon Hacker', chance: 18, money: 480, body: '#15181c', glow: '#39ff6a', tier: 'Rare' },
    { id: 'divine', name: 'Divine Hacker', chance: 0.5, money: 30_000, body: '#15161c', glow: '#ff2bd6', tier: 'Divine', rgb: true },
  ],
  deals: [
    { n: 50, price: 1_000_000, was: 1_250_000, rainbow: true },
    { n: 10, price: 220_000 },
    { n: 3, price: 70_000 },
    { n: 1, price: 25_000 },
  ],
};
export const CRATE_PC = Object.fromEntries(HACKER_CRATE.pcs.map((p) => [p.id, p]));

// Limited items: special hackers, only so many of them in stock.
export const LIMITED = [
  { id: 'demon', name: 'Demon Hacker', money: 6_000, price: 2_500_000, stock: 1_229, tag: 'MOST SELLING!', theme: 'demon', tier: 'Mythic' },
  { id: 'angel', name: 'Angel Hacker', money: 60_000, price: 40_000_000, stock: 380, tag: 'BEST VALUE!', theme: 'angel', tier: 'Divine' },
];

// Double Your Speed: each level doubles the Speed you get from the treadmill (x1 > x2 > x4 ...).
export const SPEED_DOUBLE = [100_000, 2_000_000, 40_000_000, 800_000_000, 16e9];

// The treadmill: the basic one and 5 upgrades, each with its own look. Each level adds this much Speed for every step you run
// on it ("perRep"), grows the treadmill bigger and brings its own surroundings (Treadmill.js):
// magic walls of glowing runes in its colour, grander every level.
export const TREADMILLS = [
  { name: 'Basic Treadmill', perRep: 1, price: 0, plates: '#3a3f4c', bar: '#19e6ff' },
  { name: 'Rune Runner', perRep: 10, price: 5_000, plates: '#c8823a', bar: '#7dff5a' },
  { name: 'Arcane Runner', perRep: 100, price: 250_000, plates: '#1a2440', bar: '#19f0ff' },
  { name: 'Mystic Runner', perRep: 1_000, price: 25_000_000, plates: '#8a8478', bar: '#ffb43a' },
  { name: 'Astral Runner', perRep: 10_000, price: 2.5e9, plates: '#cfeeff', bar: '#5ae8ff' },
  { name: 'Celestial Runner', perRep: 100_000, price: 250e9, plates: '#2a1458', bar: '#ffd23a' },
];
// the saves and the server still call the treadmill level "dumbbell"
export const DUMBBELLS = TREADMILLS;

// Speed packs (Speed is the "strength" stat): a shoe, two, a heap, a box, a chest, a magic chest.
export const STRENGTH_PACKS = [
  { id: 's1', amount: 5_200, price: 25_000, art: 'one' },
  { id: 's2', amount: 37_000, price: 150_000, art: 'two', tag: 'MOST POPULAR' },
  { id: 's3', amount: 270_000, price: 900_000, art: 'three' },
  { id: 's4', amount: 1_900_000, price: 6_000_000, art: 'box' },
  { id: 's5', amount: 14_000_000, price: 40_000_000, art: 'chest' },
  { id: 's6', amount: 100_000_000, price: 250_000_000, art: 'magic', tag: 'BEST DEAL' },
];
export const SPEED_PACKS = STRENGTH_PACKS;

// Money packs: paid in Speed (trade some of your Speed for dollars)
export const MONEY_PACKS = [
  { id: 'm1', amount: 210_000, strength: 90_000, art: 'stack' },
  { id: 'm2', amount: 3_100_000, strength: 1_200_000, art: 'stacks', tag: 'MOST POPULAR' },
  { id: 'm3', amount: 46_000_000, strength: 16_000_000, art: 'heap' },
  { id: 'm4', amount: 680_000_000, strength: 210_000_000, art: 'chest', wide: true },
  { id: 'm5', amount: 10e9, strength: 2.8e9, art: 'chest', wide: true, tag: 'BEST DEAL' },
];

export const POTION_MINUTES = 15;
export const POTIONS = [
  { id: 'speed', mult: '1.25', label: 'WalkSpeed', price: 20_000, theme: 'blue' },
  { id: 'cash', mult: '2', label: 'Cash', price: 50_000, theme: 'green' },
  { id: 'strength', mult: '2', label: 'Treadmill Speed', price: 40_000, theme: 'red' },
];

// Codes: each works once.
export const CODES = {
  SMASH: { cash: 10_000, text: '+$10K!' },
  STEAL: { strength: 500, text: '+500 Strength!' },
  BOXES: { potion: 'strength', minutes: 5, text: 'x2 Treadmill Speed for 5 minutes!' },
};

// Your frame: how many pets it holds at first, and what one more slot costs (each one dearer).
export const START_SLOTS = 5;

// Frame upgrades: the price of going from level n to n+1 (index n). Level 6 is the top.
export const FRAME_PRICES = [0, 2_500, 30_000, 400_000, 8_000_000, 120_000_000];
export const slotPrice = (bought) => Math.round(25_000 * Math.pow(3, bought));

// Playtime Gifts: unlocked by minutes played today (at, in seconds), each worth this much cash.
export const PLAYTIME_GIFTS = [
  [5, 2_800, 'pink'], [10, 4_200, 'pink'], [15, 5_600, 'pink'], [20, 8_400, 'orange'],
  [30, 11_200, 'orange'], [40, 16_900, 'orange'], [50, 22_500, 'orange'], [60, 28_200, 'red'],
  [90, 39_400, 'red'], [120, 56_400, 'red'], [165, 67_600, 'gold'], [210, 84_600, 'gold'],
].map(([min, cash, color]) => ({ at: min * 60, cash, color }));

// ---------------------------------------------------------------- the Hammer Shop (by the Starting Place's left stall)
// (kept for old saves: nothing is hit with a hammer in this game)
// bg: the card's colours; the 3D model is built in entities/Hammer.js.
export const HAMMER_SHOP = [
  { id: 'starter', name: 'Starter Hammer', rarity: 'Common', damage: 5, price: 0, bg: ['#7ad83a', '#2f9a2a'] },
  { id: 'tiki', name: 'Tiki Hammer', rarity: 'Uncommon', damage: 50, price: 2_500, bg: ['#3ad8a0', '#1a7a5a'] },
  { id: 'gorilla', name: 'Gorilla Fist Hammer', rarity: 'Uncommon', damage: 225, price: 155_000, bg: ['#c8a83a', '#3a8a3a'] },
  { id: 'scarab', name: 'Scarab Hammer', rarity: 'Rare', damage: 4_500, price: 7_500_000, bg: ['#3ab8c8', '#e8b83a'] },
  { id: 'frost', name: 'Frost Hammer', rarity: 'Epic', damage: 20_500, price: 36_000_000, bg: ['#8ad0ff', '#2a6ad8'] },
  { id: 'narwhal', name: 'Narwhal Hammer', rarity: 'Epic', damage: 92_300, price: 110_000_000, bg: ['#c8f4ff', '#3ab8d8'] },
  { id: 'coral', name: 'Coral Hammer', rarity: 'Legendary', damage: 415_000, price: 470_000_000, bg: ['#3a8af0', '#1a3aa8'] },
  { id: 'megalodon', name: 'Megalodon Hammer', rarity: 'Legendary', damage: 1_800_000, price: 1_500_000_000, bg: ['#e8f4ff', '#2a5ad8'] },
  { id: 'fossil', name: 'Fossil Hammer', rarity: 'Mythic', damage: 8_400_000, price: 6_300_000_000, bg: ['#ffa83a', '#e83a4a'] },
  { id: 'magma', name: 'Magma Hammer', rarity: 'Cosmic', damage: 38_000_000, price: 27e9, bg: ['#ff6a1a', '#8a1a0a'] },
  { id: 'hellfire', name: 'Hellfire Hammer', rarity: 'Secret', damage: 170_000_000, price: 120e9, bg: ['#8a0a1a', '#1a0a10'] },
  { id: 'blossom', name: 'Blossom Hammer', rarity: 'Eternal', damage: 760_000_000, price: 520e9, bg: ['#ffb0d8', '#e85aa0'] },
  { id: 'halo', name: 'Halo Hammer', rarity: 'Divine', damage: 3.4e9, price: 2.3e12, bg: ['#fff4c0', '#ffc23a'] },
  { id: 'candy', name: 'Candy Hammer', rarity: 'Divine', damage: 15e9, price: 10e12, bg: ['#ff8ad0', '#5ac8ff'] },
  { id: 'galaxy', name: 'Galaxy Hammer', rarity: 'Divine', damage: 68e9, price: 45e12, bg: ['#6a3ad8', '#1a0a4a'] },
  { id: 'crystal', name: 'Crystal Hammer', rarity: 'Divine', damage: 300e9, price: 200e12, bg: ['#c8b8ff', '#5ae8ff'] },
];
export const HAMMER_BY_ID = Object.fromEntries(HAMMER_SHOP.map((h) => [h.id, h]));


// ---------------------------------------------------------------- the Aura Shop (by the right stall)
// mult: every bit of Strength you gain (lifting and hitting) is multiplied by it. colors: its flames.
export const AURA_SHOP = [
  { id: 'meadow', name: 'Meadow Aura', rarity: 'Common', mult: 1.5, price: 5_000, bg: ['#7ad83a', '#2f9a2a'], colors: ['#8aff5a', '#d8ff9a', '#3fd83a'] },
  { id: 'jungle', name: 'Jungle Aura', rarity: 'Uncommon', mult: 2, price: 300_000, bg: ['#3ad8a0', '#1a7a5a'], colors: ['#3ae8a8', '#a8ffe0', '#1fb878'] },
  { id: 'pharaoh', name: 'Pharaoh Aura', rarity: 'Rare', mult: 2.5, price: 4_400_000, bg: ['#ffd23a', '#e89a1a'], colors: ['#ffd23a', '#fff2a8', '#ffae1a'] },
  { id: 'frost', name: 'Frost Aura', rarity: 'Epic', mult: 3, price: 57_000_000, bg: ['#a8dcff', '#3a8ae8'], colors: ['#ffffff', '#bfe8ff', '#7ad0ff'] },
  { id: 'tidal', name: 'Tidal Aura', rarity: 'Legendary', mult: 3.5, price: 830_000_000, bg: ['#3ab0ff', '#1a4ab8'], colors: ['#5ae0ff', '#2a9aff', '#d8f8ff'] },
  { id: 'primal', name: 'Primal Aura', rarity: 'Mythic', mult: 4, price: 11e9, bg: ['#ff9a2a', '#d8641a'], colors: ['#ff9a2a', '#ffd23a', '#ff5a1a'] },
  { id: 'magma', name: 'Magma Aura', rarity: 'Cosmic', mult: 5, price: 170e9, bg: ['#ff3a2a', '#8a0a0a'], colors: ['#ff3a1a', '#ff8a1a', '#ffd23a'] },
  { id: 'hellfire', name: 'Hellfire Aura', rarity: 'Secret', mult: 7, price: 2.2e12, bg: ['#6a0a14', '#1a0408'], colors: ['#ff1a3a', '#ff5a6a', '#8a0a1a'] },
  { id: 'sakura', name: 'Sakura Aura', rarity: 'Eternal', mult: 10, price: 28e12, bg: ['#ff8ac8', '#e84a98'], colors: ['#ffffff', '#ffc0e0', '#ff7ab8'] },
  { id: 'heaven', name: 'Heaven Aura', rarity: 'Divine', mult: 14, price: 360e12, bg: ['#fff8d8', '#ffc83a'], colors: ['#fff4c0', '#ffffff', '#ffd23a'] },
  { id: 'candy', name: 'Candy Aura', rarity: 'Divine', mult: 20, price: 4.6e15, bg: ['#ff8ad0', '#5ac8ff'], colors: ['#ff5aa8', '#5ac8ff', '#ffd23a'] },
  { id: 'galaxy', name: 'Galaxy Aura', rarity: 'Divine', mult: 28, price: 60e15, bg: ['#5a2ab8', '#120830'], colors: ['#8a5aff', '#5ae0ff', '#ff5ad8'] },
  { id: 'crystal', name: 'Crystal Aura', rarity: 'Divine', mult: 40, price: 800e15, bg: ['#d8c8ff', '#5ae8ff'], colors: ['#c8b8ff', '#5ae8ff', '#ffffff'] },
];
export const AURA_BY_ID = Object.fromEntries(AURA_SHOP.map((a) => [a.id, a]));

// ---------------------------------------------------------------- the Trails stall
// A trail streams behind you as you run, and multiplies the Speed you gain on treadmills.
export const TRAILS = [
  { id: 'cloud', name: 'Bluetooth Puff', rarity: 'Common', mult: 1.2, price: 500, color: '#e8f0ff', bg: '#eef2f8' },
  { id: 'lime', name: 'WiFi Streak', rarity: 'Common', mult: 1.5, price: 25_000, color: '#5aff3a', bg: '#c8f05a' },
  { id: 'ocean', name: 'Signal Wave', rarity: 'Uncommon', mult: 2, price: 1e6, color: '#2a8aff', bg: '#4a7ae8' },
  { id: 'blaze', name: '5G Blaze', rarity: 'Uncommon', mult: 2.5, price: 50e6, color: '#ff8a1a', bg: '#f0904a' },
  { id: 'galaxy', name: 'Satellite', rarity: 'Rare', mult: 3, price: 2.5e9, color: '#a83aff', bg: '#b070e8' },
  { id: 'sunbeam', name: 'Fast Charge', rarity: 'Epic', mult: 5, price: 100e9, color: '#ffd21a', bg: '#f8d84a' },
  { id: 'frostbite', name: 'Cooling Fan', rarity: 'Epic', mult: 6.5, price: 1e12, color: '#3ac8ff', bg: '#a8e4f4' },
  { id: 'inferno', name: 'Overclock', rarity: 'Legendary', mult: 8, price: 10e12, color: '#ff2a2a', bg: '#f06a6a' },
  { id: 'plasma', name: 'Quantum Chip', rarity: 'Mythic', mult: 13.5, price: 75e12, color: '#ff3ab8', bg: '#f080c8' },
];
export const TRAIL_BY_ID = Object.fromEntries(TRAILS.map((t) => [t.id, t]));

// The Free Chest: once a day, cash and x2 money and x2 speed for a while.
export const FREE_CHEST = { cash: 1_000, minutes: 10, every: 24 * 3600 * 1000 };

// The Lucky Wheel in the plaza (walk up to it: its window opens). A free spin every 15 minutes, or
// pay to spin again sooner (the price grows with what you earn). Its 8 slices, in the order they go
// round the wheel (clockwise from the top, the same as on the wheel in the plaza); the amounts grow
// with your income and Speed so a prize is always worth having. weight: how often it comes up.
export const LUCKY_WHEEL = {
  every: 15 * 60 * 1000,
  spinMs: 4600,                                                  // how long the wheel turns
  price: (income) => Math.max(5_000, Math.round((income * 90) / 1000) * 1000),
  slices: [
    { id: 'cash', label: '$', name: 'Cash', color: '#ff3a3a', weight: 22, cash: (inc) => Math.max(1_000, Math.round(inc * 60)) },
    { id: 'money2', label: 'x2', name: 'x2 Money · 10 min', color: '#ffd23a', weight: 14, potion: 'cash', minutes: 10 },
    { id: 'speed', label: '♦', name: 'Speed', color: '#3ac85a', weight: 18, speed: (str) => Math.max(200, Math.round(str * 0.08)) },
    { id: 'cash2', label: '$$', name: 'Big Cash', color: '#2d8bff', weight: 10, cash: (inc) => Math.max(5_000, Math.round(inc * 300)) },
    { id: 'egg', label: 'EGG', name: 'Free Glitch Egg', color: '#ff8a1a', weight: 6, egg: true },
    { id: 'luck', label: 'LUCK', name: 'x2 Luck · 15 min', color: '#c04bff', weight: 9, potion: 'luck', minutes: 15 },
    { id: 'speed2', label: '♦♦', name: 'Big Speed', color: '#19d3ff', weight: 8, speed: (str) => Math.max(1_000, Math.round(str * 0.25)) },
    { id: 'jackpot', label: '$$$', name: 'JACKPOT', color: '#ff5ab8', weight: 3, cash: (inc) => Math.max(25_000, Math.round(inc * 1200)) },
  ],
};

// The Sell stall pays this many seconds of what a thing earns.
export const SELL_SECONDS = { pc: 60, box: 40 };
