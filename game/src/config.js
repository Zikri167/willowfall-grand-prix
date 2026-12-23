// Willowfall Grand Prix — shared constants: racers, items, tracks, tuning.
// Everything in the game is original: names, art, sounds and track layouts
// were invented for this entry. No external assets are loaded anywhere.

export const WORLD = { w: 2600, h: 1750 };
export const TRACK_HALF = 78;          // half the asphalt width, world units
export const LAPS = 3;
export const VIEW = { w: 1280, h: 720 };

// Ten racers. The player is index 0; the rest are named AI rivals, each with
// a kart colour, helmet colour and a small personality used by the AI driver.
export const RACERS = [
  { name: 'YOU',    kart: '#ffcf3f', trim: '#e4572e', helmet: '#fff3d6', skin: '#f2b183', hair: '#5b3a1e', skill: 1.00, aggro: 0.5 },
  { name: 'BRAMBLE',kart: '#3fae5a', trim: '#14532d', helmet: '#b7f0c2', skin: '#8a5a3b', hair: '#1c1c1c', skill: 0.985, aggro: 0.7 },
  { name: 'JUNIPER',kart: '#2e9cca', trim: '#0b4f6c', helmet: '#d8f4ff', skin: '#ffd9b3', hair: '#7a4a21', skill: 0.978, aggro: 0.4 },
  { name: 'COBALT', kart: '#4a5fd9', trim: '#1e2a78', helmet: '#cdd6ff', skin: '#6e4630', hair: '#101010', skill: 0.972, aggro: 0.8 },
  { name: 'POPPY',  kart: '#e5484d', trim: '#7f1d2d', helmet: '#ffe0e0', skin: '#f7c59f', hair: '#b33a1e', skill: 0.966, aggro: 0.6 },
  { name: 'WILLOW', kart: '#8ac926', trim: '#386641', helmet: '#f4ffd8', skin: '#c68863', hair: '#2e5e3a', skill: 0.960, aggro: 0.3 },
  { name: 'MARLIN', kart: '#00a6a6', trim: '#065a60', helmet: '#d2ffff', skin: '#8a5a3b', hair: '#0d3b4c', skill: 0.954, aggro: 0.65 },
  { name: 'SORREL', kart: '#f28c28', trim: '#8a4b08', helmet: '#fff0d6', skin: '#ffd9b3', hair: '#8a4b08', skill: 0.948, aggro: 0.5 },
  { name: 'VIOLET', kart: '#9b5de5', trim: '#4a1d7a', helmet: '#f0e0ff', skin: '#f2b183', hair: '#3a1d5e', skill: 0.942, aggro: 0.75 },
  { name: 'PEBBLE', kart: '#8d99ae', trim: '#3d405b', helmet: '#ffffff', skin: '#c68863', hair: '#555555', skill: 0.936, aggro: 0.35 },
];

// Five original items. The roulette table is weighted by race position:
// leaders get defensive tools, the back of the field gets the comeback crown.
export const ITEMS = {
  tonic:  { id: 'tonic',  name: 'TURBO TONIC',  color: '#ffb703', blurb: 'Instant boost' },
  acorn:  { id: 'acorn',  name: 'ACORN CANNON', color: '#b5651d', blurb: 'Straight shot ahead' },
  honey:  { id: 'honey',  name: 'HONEY SLICK',  color: '#f4a259', blurb: 'Sticky trap behind' },
  lantern:{ id: 'lantern',name: 'SEEKER LANTERN',color: '#4cc9f0', blurb: 'Homes on the kart ahead' },
  crown:  { id: 'crown',  name: 'COMET CROWN',  color: '#f72585', blurb: 'Untouchable comeback' },
};
// weights per position band: [1st-2nd, 3rd-5th, 6th-8th, 9th-10th]
export const ITEM_TABLE = {
  tonic:   [30, 34, 26, 14],
  acorn:   [30, 26, 16, 6],
  honey:   [34, 22, 12, 4],
  lantern: [6, 18, 28, 26],
  crown:   [0, 0, 18, 50],
};
export function bandForRank(rank) { return rank <= 2 ? 0 : rank <= 5 ? 1 : rank <= 8 ? 2 : 3; }

// Three hand-drawn circuits. `points` is the closed centreline control loop,
// `shortcut` names two world points the dirt cut joins (it really is shorter
// than the hairpin it skips), `river` is a decorative water polyline.
export const TRACKS = [
  {
    id: 'willowfall', name: 'WILLOWFALL VALLEY', tag: 'River · waterfall · village',
    theme: 'valley',
    points: [[430,1290],[900,1345],[1400,1295],[1850,1345],[2190,1160],[2285,860],[2055,625],[2160,385],[1860,245],[1400,305],[1050,205],[700,305],[475,525],[625,765],[435,990]],
    start: [700,1320], shortcut: [[2075,600],[1935,270]], bridge: [1400,1295],
    river: [[150,240],[420,430],[700,520],[980,700],[1150,980],[1330,1180],[1400,1400],[1460,1620]],
    lake: [1180,880,300,190], village: [560,1080], falls: [330,330],
    palette: { grass:'#5da653', grass2:'#4c9443', dirt:'#b08954', water:'#2e9cca', deep:'#1776a6',
      asphalt:'#4a4e57', kerbA:'#e5484d', kerbB:'#f7f7f2', tree:'#2e7d46', tree2:'#57a773', roof:'#c1553b', wall:'#f6ead2' },
  },
  {
    id: 'emberdunes', name: 'EMBER DUNES', tag: 'Oasis · cactus slaloms',
    theme: 'desert',
    points: [[500,1200],[950,1080],[1250,1280],[1700,1180],[2150,1250],[2300,900],[2000,700],[2250,420],[1850,260],[1350,420],[950,250],[600,380],[420,700],[700,900]],
    start: [650,1150], shortcut: [[2025,675],[1900,300]], bridge: [1250,1280],
    river: [[200,1500],[600,1420],[1000,1500],[1400,1420],[1800,1500],[2200,1440]],
    lake: [1300,820,280,170], village: [2050,1050], falls: [240,300],
    palette: { grass:'#e0b56a', grass2:'#d3a24f', dirt:'#c98d4b', water:'#35b6c9', deep:'#1a7f96',
      asphalt:'#5a5148', kerbA:'#f28c28', kerbB:'#fff6e5', tree:'#4e9b47', tree2:'#7fb069', roof:'#a85732', wall:'#f9e8c9' },
  },
  {
    id: 'frostpine', name: 'FROSTPINE RIDGE', tag: 'Snow pines · ice lake',
    theme: 'snow',
    points: [[450,1250],[880,1360],[1350,1220],[1800,1360],[2200,1120],[2120,760],[2300,470],[1900,250],[1450,380],[1080,220],[680,340],[430,600],[640,830],[420,1020]],
    start: [680,1300], shortcut: [[2140,720],[1980,300]], bridge: [1350,1220],
    river: [[180,300],[480,520],[760,640],[1020,860],[1200,1120],[1330,1330],[1380,1580]],
    lake: [1220,850,310,200], village: [540,1060], falls: [300,340],
    palette: { grass:'#eef4f8', grass2:'#dcebf2', dirt:'#b8c9d4', water:'#7fd1e8', deep:'#3d8fb5',
      asphalt:'#3f4652', kerbA:'#2e9cca', kerbB:'#ffffff', tree:'#1f5c46', tree2:'#2e7d62', roof:'#7a4a5e', wall:'#fdf6ec' },
  },
];

export const DIFFICULTIES = [
  { id: 'rookie', name: 'ROOKIE', ai: 0.965, rubber: 0.06 },
  { id: 'pro',    name: 'PRO',    ai: 1.025, rubber: 0.11 },
  { id: 'legend', name: 'LEGEND', ai: 1.075, rubber: 0.15 },
];

export const TUNING = {
  topSpeed: 438,        // world units per second on asphalt
  accel: 330,
  brake: 560,
  reverse: 130,
  steerRate: 2.55,      // rad/s at full lock, scaled by speed
  grip: 9.5,            // lateral velocity kill rate (1/s)
  driftGrip: 2.1,
  offroadCap: 205,
  waterCap: 125,
  boostSpeed: 585,
  kartRadius: 21,
};

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export function angWrap(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
export function fmtTime(sec) {
  if (!isFinite(sec) || sec == null) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}
export function ordinal(n) { return n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'); }
