// World rendering: the whole valley is pre-rendered once to an offscreen
// canvas (grass, river, lake, waterfall cliff, village, forest, grandstand,
// asphalt with kerbs, dirt shortcut, bridge), then each frame draws the
// camera crop plus animated bits — balloons, banners, gantry, item boxes,
// boost pads, slicks and projectiles. All shapes are canvas paths.
import { WORLD, TRACK_HALF, mulberry } from './config.js';

const SS = 0.85; // supersample factor for the static layer

function pathFrom(ctx, pts, close = true) {
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  if (close) ctx.closePath();
}
function edgePoints(track, lat) {
  return track.pts.map((p) => ({ x: p.x + p.nx * lat, y: p.y + p.ny * lat }));
}
function strokeLoop(ctx, pts, width, style, dash = null) {
  ctx.save(); ctx.lineWidth = width; ctx.strokeStyle = style;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  pathFrom(ctx, pts); ctx.stroke(); ctx.restore();
}

export function prerenderWorld(track) {
  const def = track.def, pal = def.palette;
  const c = document.createElement('canvas');
  c.width = WORLD.w * SS; c.height = WORLD.h * SS;
  const ctx = c.getContext('2d'); ctx.scale(SS, SS);
  const rnd = mulberry(4242 + def.id.length * 131);

  // Ground: base + mowing stripes + soft patches so no area reads empty.
  ctx.fillStyle = pal.grass; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.fillStyle = pal.grass2;
  for (let x = 0; x < WORLD.w; x += 170) if ((x / 170) % 2 === 0) ctx.fillRect(x, 0, 170, WORLD.h);
  for (let i = 0; i < 130; i++) {
    ctx.globalAlpha = 0.10 + rnd() * 0.10;
    ctx.fillStyle = rnd() < 0.5 ? pal.grass2 : '#ffffff';
    ctx.beginPath();
    ctx.ellipse(rnd() * WORLD.w, rnd() * WORLD.h, 90 + rnd() * 240, 50 + rnd() * 130, rnd() * 3, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Grass tufts + flower drifts.
  ctx.strokeStyle = def.theme === 'snow' ? '#b9d4e2' : 'rgba(30,90,40,0.55)'; ctx.lineWidth = 2;
  for (const t of track.scenery.tufts) {
    ctx.beginPath();
    for (let b = -1; b <= 1; b++) { ctx.moveTo(t.x, t.y); ctx.lineTo(t.x + Math.sin(t.a + b * 0.5) * t.s, t.y - t.s); }
    ctx.stroke();
  }
  for (const f of track.scenery.flowers) {
    ctx.fillStyle = f.c; ctx.beginPath(); ctx.arc(f.x, f.y, f.s, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff7ae'; ctx.beginPath(); ctx.arc(f.x, f.y, f.s * 0.4, 0, 7); ctx.fill();
  }

  // Lake + river with sandy banks and sparkle.
  const [lx, ly, rx, ry] = def.lake;
  ctx.fillStyle = pal.dirt;
  ctx.beginPath(); ctx.ellipse(lx, ly, rx + 26, ry + 24, 0.2, 0, 7); ctx.fill();
  const lakeGrad = ctx.createRadialGradient(lx - 60, ly - 40, 40, lx, ly, rx);
  lakeGrad.addColorStop(0, pal.water); lakeGrad.addColorStop(1, pal.deep);
  ctx.fillStyle = lakeGrad;
  ctx.beginPath(); ctx.ellipse(lx, ly, rx, ry, 0.2, 0, 7); ctx.fill();
  const riverPts = def.river.map(([x, y]) => ({ x, y }));
  strokeLoop(ctx, riverPts, 118, pal.dirt, null);
  // open polyline: redraw without closing
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = pal.dirt; ctx.lineWidth = 118;
  ctx.beginPath(); riverPts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
  ctx.strokeStyle = pal.water; ctx.lineWidth = 92;
  ctx.beginPath(); riverPts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 10; ctx.setLineDash([26, 44]);
  ctx.beginPath(); riverPts.forEach((p, i) => i ? ctx.lineTo(p.x + 14, p.y) : ctx.moveTo(p.x + 14, p.y)); ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    const a = rnd() * 7, rr = Math.sqrt(rnd());
    ctx.beginPath(); ctx.arc(lx + Math.cos(a) * rx * 0.85 * rr, ly + Math.sin(a) * ry * 0.85 * rr, 2.4, 0, 7); ctx.fill();
  }
  // Little sailboats on the lake.
  for (const [bx, by, bc] of [[lx - 120, ly - 30, '#e5484d'], [lx + 90, ly + 46, '#ffb703'], [lx + 10, ly - 78, '#ffffff']]) {
    ctx.fillStyle = '#7a4a21'; ctx.beginPath(); ctx.ellipse(bx, by + 12, 30, 9, 0, 0, 7); ctx.fill();
    ctx.fillStyle = bc; ctx.beginPath(); ctx.moveTo(bx, by - 44); ctx.lineTo(bx, by + 8); ctx.lineTo(bx + 30, by + 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(bx - 3, by - 36); ctx.lineTo(bx - 3, by + 8); ctx.lineTo(bx - 24, by + 8); ctx.closePath(); ctx.fill();
  }

  // Waterfall cliff (animated foam is drawn per-frame over this).
  const [wx, wy] = def.falls;
  ctx.fillStyle = '#8d99ae';
  ctx.beginPath(); ctx.ellipse(wx, wy - 60, 190, 120, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#6c7a89';
  for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.ellipse(wx - 150 + i * 38, wy - 110 + (i % 3) * 34, 44, 30, 0.4, 0, 7); ctx.fill(); }
  const fallGrad = ctx.createLinearGradient(0, wy - 130, 0, wy + 130);
  fallGrad.addColorStop(0, '#dff6ff'); fallGrad.addColorStop(1, pal.water);
  ctx.fillStyle = fallGrad;
  ctx.beginPath();
  ctx.moveTo(wx - 52, wy - 128); ctx.lineTo(wx + 52, wy - 128);
  ctx.lineTo(wx + 74, wy + 128); ctx.lineTo(wx - 74, wy + 128); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(wx, wy + 138, 105, 30, 0, 0, 7); ctx.fill();

  // Asphalt: shoulder, kerbs, surface, centre dashes, edge lines.
  const centre = track.pts;
  strokeLoop(ctx, centre, TRACK_HALF * 2 + 34, pal.dirt);
  strokeLoop(ctx, centre, TRACK_HALF * 2 + 18, pal.kerbB);
  ctx.save(); ctx.setLineDash([34, 34]); ctx.lineDashOffset = 17;
  strokeLoop(ctx, centre, TRACK_HALF * 2 + 18, pal.kerbA);
  ctx.restore();
  strokeLoop(ctx, centre, TRACK_HALF * 2, pal.asphalt);
  // Asphalt speckle + racing-line darkening.
  for (let i = 0; i < 2600; i++) {
    const p = centre[Math.floor(rnd() * centre.length)];
    const lat = (rnd() - 0.5) * TRACK_HALF * 1.8;
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.10)';
    ctx.fillRect(p.x + p.nx * lat, p.y + p.ny * lat, 3.4, 3.4);
  }
  strokeLoop(ctx, centre, 54, 'rgba(0,0,0,0.13)');
  ctx.save(); ctx.setLineDash([30, 42]);
  strokeLoop(ctx, centre, 6, 'rgba(255,255,255,0.75)');
  ctx.restore();
  strokeLoop(ctx, edgePoints(track, TRACK_HALF - 5), 5, 'rgba(255,255,255,0.9)');
  strokeLoop(ctx, edgePoints(track, -TRACK_HALF + 5), 5, 'rgba(255,255,255,0.9)');

  // Dirt shortcut drawn over the asphalt edges so the junction reads
  // clearly, with tyre ruts, a dashed centre line and marker cones.
  const s = track.shortcut;
  ctx.lineCap = 'round';
  ctx.strokeStyle = pal.dirt; ctx.lineWidth = 126;
  ctx.beginPath(); ctx.moveTo(s.ax, s.ay); ctx.lineTo(s.bx, s.by); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,246,220,0.85)'; ctx.lineWidth = 5; ctx.setLineDash([24, 30]);
  ctx.beginPath(); ctx.moveTo(s.ax, s.ay); ctx.lineTo(s.bx, s.by); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(90,60,30,0.40)'; ctx.lineWidth = 9; ctx.setLineDash([30, 26]);
  for (const off of [-28, 28]) {
    const dx = s.bx - s.ax, dy = s.by - s.ay, m = Math.hypot(dx, dy);
    const nx = -dy / m * off, ny = dx / m * off;
    ctx.beginPath(); ctx.moveTo(s.ax + nx, s.ay + ny); ctx.lineTo(s.bx + nx, s.by + ny); ctx.stroke();
  }
  ctx.setLineDash([]);
  for (let i = 0; i <= 6; i++) {
    const t = i / 6, cx = s.ax + (s.bx - s.ax) * t, cy = s.ay + (s.by - s.ay) * t;
    const dx = s.bx - s.ax, dy = s.by - s.ay, m = Math.hypot(dx, dy);
    for (const side of [-58, 58]) {
      const x = cx - dy / m * side, y = cy + dx / m * side;
      ctx.fillStyle = '#f28c28';
      ctx.beginPath(); ctx.moveTo(x, y - 13); ctx.lineTo(x + 10, y + 9); ctx.lineTo(x - 10, y + 9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 6, y - 2, 12, 5);
    }
  }

  // Start/finish checker band.
  const sp = track.at(0, 0);
  ctx.save(); ctx.translate(sp.x, sp.y); ctx.rotate(sp.ang);
  const sq = 15.6;
  for (let r = 0; r < 2; r++) for (let col = 0; col < 10; col++) {
    ctx.fillStyle = (r + col) % 2 ? '#14181f' : '#ffffff';
    ctx.fillRect(-sq + r * sq, -TRACK_HALF + col * sq, sq, sq);
  }
  ctx.restore();
  // Grid slots.
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 3;
  for (let g = 0; g < 10; g++) {
    const row = Math.floor(g / 2), col = g % 2;
    const p = track.at(-(8 + row * 6), col === 0 ? -34 : 34);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
    ctx.strokeRect(-26, -17, 52, 34); ctx.restore();
  }

  // Bridge rails where the circuit crosses the river.
  const bp = track.at(track.idxNear(def.bridge[0], def.bridge[1]), 0);
  ctx.save(); ctx.translate(bp.x, bp.y); ctx.rotate(bp.ang);
  ctx.fillStyle = '#8a5a3b';
  ctx.fillRect(-95, -TRACK_HALF - 16, 190, 13); ctx.fillRect(-95, TRACK_HALF + 3, 190, 13);
  ctx.fillStyle = '#6e4630';
  for (let i = -4; i <= 4; i++) { ctx.fillRect(i * 22 - 4, -TRACK_HALF - 20, 8, 20); ctx.fillRect(i * 22 - 4, TRACK_HALF, 8, 20); }
  ctx.restore();

  // Village houses with gardens and paths.
  for (const h of track.scenery.houses) drawHouse(ctx, h, pal);
  // Market tents near the start.
  for (const t of track.scenery.tents) {
    ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(t.a);
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(6, 10, 44, 30, 0, 0, 7); ctx.fill();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : t.c;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.arc(0, 0, 42, (i / 6) * Math.PI * 2, ((i + 1) / 6) * Math.PI * 2);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, 7); ctx.fill();
    ctx.restore();
  }
  drawGrandstand(ctx, track, pal);
  // Rocks, then trees (canopy shadows first).
  for (const r of track.scenery.rocks) {
    ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.a);
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.beginPath(); ctx.ellipse(5, 7, r.s, r.s * 0.62, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#9aa5b1'; ctx.beginPath(); ctx.ellipse(0, 0, r.s, r.s * 0.7, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#c3ccd6'; ctx.beginPath(); ctx.ellipse(-r.s * 0.25, -r.s * 0.22, r.s * 0.55, r.s * 0.36, 0, 0, 7); ctx.fill();
    ctx.restore();
  }
  for (const t of track.scenery.trees) drawTree(ctx, t, pal, def.theme);
  // Fence posts along a few outside bends.
  ctx.fillStyle = '#8a5a3b';
  for (let i = 0; i < track.N; i += 7) {
    const p = track.pts[i];
    if (Math.abs(p.curv) < 0.0022) continue;
    const side = p.curv > 0 ? -1 : 1;
    const x = p.x + p.nx * side * (TRACK_HALF + 30), y = p.y + p.ny * side * (TRACK_HALF + 30);
    ctx.fillRect(x - 3, y - 3, 6, 6);
  }
  // Shortcut sign board.
  const signP = track.at(s.ia - 4, TRACK_HALF + 34);
  ctx.save(); ctx.translate(signP.x, signP.y); ctx.rotate(signP.ang);
  ctx.fillStyle = '#6e4630'; ctx.fillRect(-4, 0, 8, 34);
  ctx.fillStyle = '#ffb703'; roundRect(ctx, -78, -44, 156, 46, 9); ctx.fill();
  ctx.strokeStyle = '#7a4a08'; ctx.lineWidth = 4; roundRect(ctx, -78, -44, 156, 46, 9); ctx.stroke();
  ctx.fillStyle = '#40260a'; ctx.font = '900 27px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SHORTCUT →', 0, -20);
  ctx.restore();
  return c;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function drawHouse(ctx, h, pal) {
  ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.a);
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(8, 12, h.w * 0.62, h.h * 0.6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = pal.wall; ctx.fillRect(-h.w / 2, -h.h / 2, h.w, h.h);
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(-h.w / 2 - 9, 0); ctx.lineTo(0, -h.h / 2 - 20); ctx.lineTo(h.w / 2 + 9, 0);
  ctx.lineTo(h.w / 2 - 6, 0); ctx.lineTo(0, -h.h / 2 - 6); ctx.lineTo(-h.w / 2 + 6, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a5a3b'; ctx.fillRect(-7, h.h / 2 - 22, 14, 22);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(-h.w / 2 + 9, -6, 13, 13); ctx.fillRect(h.w / 2 - 22, -6, 13, 13);
  ctx.strokeStyle = '#8a5a3b'; ctx.lineWidth = 2;
  ctx.strokeRect(-h.w / 2 + 9, -6, 13, 13); ctx.strokeRect(h.w / 2 - 22, -6, 13, 13);
  ctx.fillStyle = '#9aa5b1'; ctx.fillRect(h.w / 4, -h.h / 2 - 16, 10, 18);
  ctx.restore();
}

function drawTree(ctx, t, pal, theme) {
  ctx.save(); ctx.translate(t.x, t.y); ctx.scale(t.s, t.s);
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  ctx.beginPath(); ctx.ellipse(9, 12, 30, 17, 0, 0, 7); ctx.fill();
  if (theme === 'desert' && t.hue < 0.45) { // cactus
    ctx.fillStyle = '#3e8914';
    roundRect(ctx, -8, -34, 16, 52, 8); ctx.fill();
    roundRect(ctx, -24, -22, 12, 26, 6); ctx.fill();
    roundRect(ctx, 12, -28, 12, 30, 6); ctx.fill();
    ctx.fillStyle = '#ef476f'; ctx.beginPath(); ctx.arc(0, -38, 6, 0, 7); ctx.fill();
  } else if (t.pine) {
    ctx.fillStyle = '#6e4630'; ctx.fillRect(-4, 6, 8, 16);
    const cols = [pal.tree, pal.tree2, pal.tree];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = cols[i];
      const w = 34 - i * 8, y = 12 - i * 20;
      ctx.beginPath(); ctx.moveTo(-w, y); ctx.lineTo(0, y - 34); ctx.lineTo(w, y); ctx.closePath(); ctx.fill();
    }
    if (theme === 'snow') { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-11, -44); ctx.lineTo(0, -62); ctx.lineTo(11, -44); ctx.closePath(); ctx.fill(); }
  } else {
    ctx.fillStyle = '#6e4630'; ctx.fillRect(-5, 4, 10, 20);
    const base = t.hue < 0.5 ? pal.tree : pal.tree2;
    ctx.fillStyle = base;
    for (const [ox, oy, r] of [[0, -16, 30], [-22, -2, 22], [22, -2, 22], [0, 4, 24]]) {
      ctx.beginPath(); ctx.arc(ox, oy, r, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.beginPath(); ctx.arc(-10, -26, 15, 0, 7); ctx.fill();
    if (t.hue > 0.8) { // blossom / fruit dots
      ctx.fillStyle = theme === 'desert' ? '#ffb703' : '#ff8fa3';
      for (const [ox, oy] of [[-16, -20], [12, -30], [20, -6], [-24, 2], [2, -8]]) {
        ctx.beginPath(); ctx.arc(ox, oy, 4.4, 0, 7); ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawGrandstand(ctx, track, pal) {
  const g = track.scenery.grandstand;
  ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.ang);
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(-212, -58, 440, 140);
  // Stepped terraces full of spectators.
  const rnd = mulberry(777);
  const cols = ['#e5484d', '#2e9cca', '#ffb703', '#8ac926', '#9b5de5', '#ffffff', '#f28c28'];
  for (let row = 0; row < 5; row++) {
    ctx.fillStyle = row % 2 ? '#d8dee9' : '#eef2f7';
    ctx.fillRect(-205, -52 + row * 24, 410, 24);
    for (let i = 0; i < 34; i++) {
      const x = -196 + i * 11.8 + rnd() * 5, y = -42 + row * 24 + rnd() * 6;
      ctx.fillStyle = cols[Math.floor(rnd() * cols.length)];
      ctx.beginPath(); ctx.arc(x, y, 5.2, 0, 7); ctx.fill();
      ctx.fillStyle = ['#f2b183', '#8a5a3b', '#ffd9b3', '#c68863'][Math.floor(rnd() * 4)];
      ctx.beginPath(); ctx.arc(x, y - 6.5, 3.6, 0, 7); ctx.fill();
    }
  }
  // Roof + banner.
  ctx.fillStyle = pal.kerbA; ctx.fillRect(-218, -86, 436, 30);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 21px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(track.def.name + '  ★  GP', 0, -70);
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(-214, -86, 10, 150); ctx.fillRect(204, -86, 10, 150);
  ctx.restore();
}

// ---- per-frame dynamic world bits (drawn in world space) ----
export function drawDynamicWorld(ctx, G) {
  const track = G.track, pal = track.def.palette, t = G.t;
  // Waterfall foam shimmer.
  const [wx, wy] = track.def.falls;
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 7; i++) {
    const yy = wy - 110 + ((t * 260 + i * 42) % 235);
    ctx.beginPath(); ctx.ellipse(wx + Math.sin(i * 3 + t * 2) * 26, yy, 34 - i * 2, 7, 0, 0, 7); ctx.fill();
  }
  // Boost pads: glowing chevrons.
  for (const padIdx of track.pads) {
    const p = track.at(padIdx, 0);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
    const pulse = 0.72 + Math.sin(t * 7 + padIdx) * 0.28;
    ctx.fillStyle = `rgba(255,140,66,${0.30 * pulse})`;
    roundRect(ctx, -34, -TRACK_HALF + 14, 68, (TRACK_HALF - 14) * 2, 12); ctx.fill();
    ctx.fillStyle = `rgba(255,183,3,${0.95 * pulse})`;
    for (let i = 0; i < 3; i++) {
      const ox = -22 + i * 22;
      ctx.beginPath();
      ctx.moveTo(ox - 9, -42); ctx.lineTo(ox + 11, 0); ctx.lineTo(ox - 9, 42);
      ctx.lineTo(ox - 20, 42); ctx.lineTo(ox, 0); ctx.lineTo(ox - 20, -42);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // Item boxes: spinning rainbow cubes with a star.
  for (const box of G.boxes) {
    if (box.taken) continue;
    const bob = Math.sin(t * 3.4 + box.ph) * 5;
    ctx.save(); ctx.translate(box.x, box.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(0, 20 - bob, 17, 7, 0, 0, 7); ctx.fill();
    ctx.rotate(Math.sin(t * 2.6 + box.ph) * 0.35);
    const hue = (t * 140 + box.ph * 60) % 360;
    ctx.fillStyle = `hsl(${hue} 92% 60%)`;
    roundRect(ctx, -17, -17, 34, 34, 8); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.4; roundRect(ctx, -17, -17, 34, 34, 8); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = '900 25px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 1);
    ctx.restore();
  }
  // Honey slicks.
  for (const s of G.slicks) {
    ctx.save(); ctx.translate(s.x, s.y);
    ctx.fillStyle = 'rgba(244,162,89,0.88)';
    ctx.beginPath(); ctx.ellipse(0, 0, 27, 19, 0.4, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,209,102,0.9)';
    ctx.beginPath(); ctx.ellipse(-7, -5, 13, 8, 0.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#8a4b08'; ctx.font = '900 15px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('HONEY', 0, 1);
    ctx.restore();
  }
  // Projectiles.
  for (const p of G.projectiles) {
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.vy, p.vx));
    if (p.kind === 'acorn') {
      ctx.fillStyle = '#b5651d'; ctx.beginPath(); ctx.ellipse(0, 0, 15, 10.5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#6e3f10'; ctx.beginPath(); ctx.ellipse(9, 0, 7, 10.5, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#3e8914'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(13, 0); ctx.quadraticCurveTo(20, -8, 25, -7); ctx.stroke();
    } else {
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
      glow.addColorStop(0, 'rgba(190,240,255,0.95)'); glow.addColorStop(1, 'rgba(76,201,240,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 30, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffd166'; roundRect(ctx, -10, -12, 20, 24, 6); ctx.fill();
      ctx.strokeStyle = '#8a4b08'; ctx.lineWidth = 3; roundRect(ctx, -10, -12, 20, 24, 6); ctx.stroke();
      ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
  // Hot-air balloons drifting over the valley.
  for (const b of track.scenery.balloons) {
    const bx = b.x + Math.sin(t * 0.11 + b.ph) * 70, by = b.y + Math.cos(t * 0.09 + b.ph) * 34;
    ctx.save(); ctx.translate(bx, by);
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.beginPath(); ctx.ellipse(46, 190, 40, 15, 0, 0, 7); ctx.fill();
    for (let i = -2; i <= 2; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : b.c;
      ctx.beginPath(); ctx.ellipse(i * 15, 0, 17, 44, 0, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(60,40,20,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-14, 38); ctx.lineTo(-9, 62); ctx.moveTo(14, 38); ctx.lineTo(9, 62); ctx.stroke();
    ctx.fillStyle = '#8a5a3b'; ctx.fillRect(-11, 62, 22, 16);
    ctx.restore();
  }
}

// Overhead pieces drawn after karts: gantry, banner gates, bunting.
export function drawOverhead(ctx, G) {
  const track = G.track;
  // Banner gates with sponsor-style original slogans.
  const slogans = ['TURBO!', 'WILLOWFALL', 'DRIFT ★ BOOST'];
  track.banners.forEach((idx, bi) => {
    const p = track.at(idx, 0);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
    ctx.fillStyle = '#3d405b';
    ctx.fillRect(-7, -TRACK_HALF - 26, 14, 30); ctx.fillRect(-7, TRACK_HALF - 4, 14, 30);
    ctx.fillStyle = ['#2e9cca', '#e5484d', '#3fae5a'][bi % 3];
    roundRect(ctx, -19, -TRACK_HALF - 8, 38, (TRACK_HALF + 8) * 2, 8); ctx.fill();
    ctx.save(); ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 21px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(slogans[bi % slogans.length], 0, 1);
    ctx.restore(); ctx.restore();
  });
  // Start gantry with countdown lights.
  const p = track.at(0, 0);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
  ctx.fillStyle = '#2b2f3a';
  ctx.fillRect(-11, -TRACK_HALF - 34, 22, 40); ctx.fillRect(-11, TRACK_HALF - 6, 22, 40);
  ctx.fillStyle = '#14181f'; roundRect(ctx, -34, -TRACK_HALF - 16, 68, (TRACK_HALF + 16) * 2, 10); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4; roundRect(ctx, -34, -TRACK_HALF - 16, 68, (TRACK_HALF + 16) * 2, 10); ctx.stroke();
  ctx.save(); ctx.translate(-13, 0); ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#ffd166'; ctx.font = '900 24px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★ START · FINISH ★', 0, 1);
  ctx.restore();
  // Lights: red during countdown, green on GO.
  const lit = G.mode === 'count' ? Math.ceil(G.countT) : 0;
  for (let i = 0; i < 3; i++) {
    const ly = -44 + i * 44;
    ctx.fillStyle = G.mode === 'race' && G.raceT < 1.2 ? '#3fae5a' : (lit >= 3 - i && G.mode === 'count' ? '#e5484d' : '#3a3f4a');
    ctx.beginPath(); ctx.arc(17, ly, 11, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6; ctx.stroke();
  }
  ctx.restore();
}
