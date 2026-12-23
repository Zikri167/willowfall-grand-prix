// Track geometry: a closed Catmull-Rom centreline sampled into evenly spaced
// points with tangents, normals and curvature, plus the dirt shortcut, item
// box rows, boost pads and seeded scenery placement (kept off the asphalt).
import { WORLD, TRACK_HALF, mulberry, clamp } from './config.js';

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack(def) {
  // Dense spline, then resample to ~11-unit spacing.
  const dense = [];
  const cp = def.points, n = cp.length;
  for (let i = 0; i < n; i++) {
    const p0 = cp[(i - 1 + n) % n], p1 = cp[i], p2 = cp[(i + 1) % n], p3 = cp[(i + 2) % n];
    for (let s = 0; s < 40; s++) dense.push(catmull(p0, p1, p2, p3, s / 40));
  }
  const pts = [];
  let acc = 0, prev = dense[dense.length - 1];
  for (const p of dense) {
    acc += Math.hypot(p[0] - prev[0], p[1] - prev[1]); prev = p;
    if (acc >= 11) { pts.push({ x: p[0], y: p[1] }); acc = 0; }
  }
  // Rotate so index 0 is the start/finish line.
  let startIdx = 0, best = 1e18;
  pts.forEach((p, i) => { const d = (p.x - def.start[0]) ** 2 + (p.y - def.start[1]) ** 2; if (d < best) { best = d; startIdx = i; } });
  const rot = pts.slice(startIdx).concat(pts.slice(0, startIdx));
  const N = rot.length;
  let length = 0;
  for (let i = 0; i < N; i++) {
    const a = rot[(i - 1 + N) % N], b = rot[i], c = rot[(i + 1) % N];
    const tx = c.x - a.x, ty = c.y - a.y, m = Math.hypot(tx, ty) || 1;
    b.tx = tx / m; b.ty = ty / m; b.nx = -b.ty; b.ny = b.tx;
    b.ang = Math.atan2(b.ty, b.tx);
    length += Math.hypot(c.x - b.x, c.y - b.y);
  }
  for (let i = 0; i < N; i++) {
    const a = rot[(i - 3 + N) % N], b = rot[(i + 3) % N];
    let d = b.ang - a.ang; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    rot[i].curv = d / 66; // rad per world unit, signed
  }

  const track = { def, pts: rot, N, length, spacing: length / N };
  track.at = (idxFloat, lat = 0) => {
    const i = ((Math.floor(idxFloat) % N) + N) % N, f = idxFloat - Math.floor(idxFloat);
    const a = rot[i], b = rot[(i + 1) % N];
    const x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f;
    const nx = a.nx + (b.nx - a.nx) * f, ny = a.ny + (b.ny - a.ny) * f;
    return { x: x + nx * lat, y: y + ny * lat, ang: a.ang, nx, ny, tx: a.tx, ty: a.ty, curv: a.curv };
  };
  // Nearest centreline sample near a hint index (window keeps shortcuts and
  // infield cuts from teleporting progress across the circuit).
  track.nearest = (x, y, hint = -1) => {
    let bi = 0, bd = 1e18;
    if (hint >= 0) {
      for (let o = -46; o <= 46; o++) {
        const i = (((hint + o) % N) + N) % N, p = rot[i];
        const d = (p.x - x) ** 2 + (p.y - y) ** 2;
        if (d < bd) { bd = d; bi = i; }
      }
    } else {
      for (let i = 0; i < N; i++) { const p = rot[i]; const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; bi = i; } }
    }
    const p = rot[bi];
    const lat = (x - p.x) * p.nx + (y - p.y) * p.ny;
    return { idx: bi, dist: Math.sqrt(bd), lat };
  };
  track.idxNear = (x, y) => track.nearest(x, y).idx;

  // Dirt shortcut: a straight cut between two centreline points. Its length
  // is genuinely shorter than the hairpin arc it replaces.
  const [sa, sb] = def.shortcut;
  const ia = track.idxNear(sa[0], sa[1]), ib = track.idxNear(sb[0], sb[1]);
  const pa = rot[ia], pb = rot[ib];
  track.shortcut = {
    ia, ib, ax: pa.x, ay: pa.y, bx: pb.x, by: pb.y,
    len: Math.hypot(pb.x - pa.x, pb.y - pa.y),
    arc: (((ib - ia) % N) + N) % N * track.spacing,
  };
  track.onShortcut = (x, y) => {
    const s = track.shortcut, dx = s.bx - s.ax, dy = s.by - s.ay;
    const t = clamp(((x - s.ax) * dx + (y - s.ay) * dy) / (dx * dx + dy * dy), 0, 1);
    const px = s.ax + dx * t, py = s.ay + dy * t;
    return Math.hypot(x - px, y - py) < 62;
  };
  // River distance for the slow-water rule (bridge/asphalt overrides it).
  track.riverDist = (x, y) => {
    let bd = 1e18; const r = def.river;
    for (let i = 0; i < r.length - 1; i++) {
      const [ax, ay] = r[i], [bx, by] = r[i + 1];
      const dx = bx - ax, dy = by - ay;
      const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      bd = Math.min(bd, Math.hypot(x - (ax + dx * t), y - (ay + dy * t)));
    }
    const [lx, ly, rx, ry] = def.lake;
    const e = ((x - lx) / rx) ** 2 + ((y - ly) / ry) ** 2;
    if (e < 1) bd = 0;
    return bd;
  };

  // Item box rows and boost pads at fixed lap fractions.
  track.boxRows = [0.10, 0.30, 0.50, 0.68, 0.86].map((f) => Math.floor(f * N));
  track.pads = [0.20, 0.44, 0.60, 0.93].map((f) => Math.floor(f * N));
  track.banners = [0.25, 0.55, 0.80].map((f) => Math.floor(f * N));

  track.scenery = placeScenery(track, def);
  return track;
}

function placeScenery(track, def) {
  const rnd = mulberry(def.id.length * 7919 + 12345);
  const clearOf = (x, y, m) => track.nearest(x, y).dist > TRACK_HALF + m && !track.onShortcut(x, y);
  const trees = [], rocks = [], flowers = [], tufts = [];
  let guard = 0;
  while (trees.length < 300 && guard++ < 6000) {
    const x = 60 + rnd() * (WORLD.w - 120), y = 60 + rnd() * (WORLD.h - 120);
    if (!clearOf(x, y, 26) || track.riverDist(x, y) < 70) continue;
    if (Math.hypot(x - def.village[0], y - def.village[1]) < 230) continue;
    trees.push({ x, y, s: 0.75 + rnd() * 0.85, hue: rnd(), pine: def.theme === 'snow' || rnd() < 0.35 });
  }
  guard = 0;
  while (rocks.length < 70 && guard++ < 2000) {
    const x = 50 + rnd() * (WORLD.w - 100), y = 50 + rnd() * (WORLD.h - 100);
    if (!clearOf(x, y, 14)) continue;
    rocks.push({ x, y, s: 8 + rnd() * 22, a: rnd() * Math.PI });
  }
  for (let i = 0; i < 900; i++) {
    const x = 40 + rnd() * (WORLD.w - 80), y = 40 + rnd() * (WORLD.h - 80);
    if (track.nearest(x, y).dist < TRACK_HALF + 8) continue;
    flowers.push({ x, y, c: ['#ffd166', '#ef476f', '#ffffff', '#c77dff', '#ff8fa3'][Math.floor(rnd() * 5)], s: 2.4 + rnd() * 2.6 });
  }
  for (let i = 0; i < 700; i++) {
    const x = 30 + rnd() * (WORLD.w - 60), y = 30 + rnd() * (WORLD.h - 60);
    if (track.nearest(x, y).dist < TRACK_HALF + 4) continue;
    tufts.push({ x, y, a: rnd() * Math.PI, s: 6 + rnd() * 9 });
  }
  // Village houses in a loose ring, grandstand + tents by the start straight.
  const houses = [];
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * Math.PI * 2 + rnd() * 0.3, r = 90 + rnd() * 150;
    const x = def.village[0] + Math.cos(a) * r, y = def.village[1] + Math.sin(a) * r * 0.72;
    if (track.nearest(x, y).dist < TRACK_HALF + 55) continue;
    houses.push({ x, y, w: 54 + rnd() * 34, h: 42 + rnd() * 24, roof: ['#c1553b', '#a85732', '#7a4a5e', '#386641'][i % 4], a: (rnd() - 0.5) * 0.5 });
  }
  const startPt = track.at(6, -(TRACK_HALF + 95));
  const tents = [];
  for (let i = 0; i < 7; i++) {
    const p = track.at(-30 + i * 16, TRACK_HALF + 80 + (i % 2) * 46);
    tents.push({ x: p.x, y: p.y, c: ['#e5484d', '#2e9cca', '#ffb703', '#8ac926', '#9b5de5'][i % 5], a: p.ang });
  }
  const balloons = [];
  for (let i = 0; i < 5; i++) balloons.push({ x: 350 + rnd() * 1900, y: 200 + rnd() * 500, c: ['#e5484d', '#ffb703', '#2e9cca', '#9b5de5', '#3fae5a'][i], ph: rnd() * 9 });
  return { trees, rocks, flowers, tufts, houses, tents, balloons, grandstand: { x: startPt.x, y: startPt.y, ang: startPt.ang } };
}
