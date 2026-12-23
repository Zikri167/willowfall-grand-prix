// Items: glowing pickup boxes in rows across the track, a roulette that
// grants by race position, and the five original tools — turbo tonic,
// acorn cannon, honey slick, seeker lantern and the comet crown comeback.
import { ITEMS, ITEM_TABLE, bandForRank, TRACK_HALF } from './config.js';
import { applyBoost, spinOut } from './karts.js';
import { sparkles, floater } from './effects.js';
import { AudioFX } from './audio.js';

export function makeBoxes(G) {
  G.boxes = [];
  for (const rowIdx of G.track.boxRows)
    for (const lat of [-52, -18, 18, 52]) {
      const p = G.track.at(rowIdx, lat);
      G.boxes.push({ x: p.x, y: p.y, idx: rowIdx, lat, taken: false, respawn: 0, ph: Math.random() * 9 });
    }
}

export function grantItem(G, kart) {
  const band = bandForRank(kart.rank);
  let total = 0; for (const id in ITEM_TABLE) total += ITEM_TABLE[id][band];
  let roll = Math.random() * total;
  for (const id in ITEM_TABLE) { roll -= ITEM_TABLE[id][band]; if (roll <= 0) return id; }
  return 'tonic';
}

export function useItem(G, kart) {
  if (!kart.item || kart.rouletteT > 0 || kart.spinT > 0 || kart.finished) return false;
  const id = kart.item; kart.item = null; kart.itemCooldown = 0.6;
  const fx = Math.cos(kart.ang), fy = Math.sin(kart.ang);
  if (id === 'tonic') {
    applyBoost(G, kart, 1.5, kart.isPlayer ? 'TURBO TONIC!' : null);
    sparkles(G, kart.x, kart.y, '#ffb703', 18);
  } else if (id === 'acorn') {
    G.projectiles.push({ kind: 'acorn', x: kart.x + fx * 34, y: kart.y + fy * 34,
      vx: fx * 760 + kart.vx * 0.4, vy: fy * 760 + kart.vy * 0.4, owner: kart, life: 0, ttl: 1.6 });
    if (kart.isPlayer) AudioFX.shoot();
  } else if (id === 'honey') {
    G.slicks.push({ x: kart.x - fx * 40, y: kart.y - fy * 40, owner: kart, life: 0, ttl: 14 });
    if (kart.isPlayer) { AudioFX.splat(); floater(G, kart.x, kart.y - 52, 'HONEY SLICK!', '#f4a259', 20); }
  } else if (id === 'lantern') {
    // Target: nearest rival ahead in progress.
    let target = null, bestGap = 1e9;
    for (const o of G.karts) {
      if (o === kart || o.finished) continue;
      const gap = o.prog - kart.prog;
      if (gap > 2 && gap < bestGap) { bestGap = gap; target = o; }
    }
    G.projectiles.push({ kind: 'lantern', x: kart.x + fx * 34, y: kart.y + fy * 34,
      vx: fx * 520, vy: fy * 520, owner: kart, target, life: 0, ttl: 4.5 });
    if (kart.isPlayer) { AudioFX.shoot(); floater(G, kart.x, kart.y - 52, 'SEEKER LANTERN!', '#4cc9f0', 20); }
  } else if (id === 'crown') {
    kart.invT = 6.5; applyBoost(G, kart, 6.5, null);
    sparkles(G, kart.x, kart.y - 20, '#f72585', 26);
    if (kart.isPlayer) { AudioFX.crown(); floater(G, kart.x, kart.y - 58, 'COMET CROWN!', '#f72585', 26); }
    else floater(G, kart.x, kart.y - 52, kart.name + ' COMET CROWN!', '#f72585', 18);
  }
  return true;
}

export function updateItems(G, dt) {
  // Pickup boxes + roulette.
  for (const box of G.boxes) {
    if (box.taken) { box.respawn -= dt; if (box.respawn <= 0) box.taken = false; continue; }
    for (const k of G.karts) {
      if (k.item || k.rouletteT > 0 || k.finished || k.boxCooldown > 0) continue;
      if (Math.hypot(k.x - box.x, k.y - box.y) < 34) {
        box.taken = true; box.respawn = 6;
        k.rouletteT = 0.95; k.boxCooldown = 1.2;
        sparkles(G, box.x, box.y, '#ffe66d', 14);
        if (k.isPlayer) AudioFX.pickup();
        break;
      }
    }
  }
  for (const k of G.karts) {
    if (k.rouletteT > 0) {
      k.rouletteT -= dt;
      const ids = Object.keys(ITEMS);
      k.rouletteShow = ids[Math.floor(G.t * 14 + k.id * 2) % ids.length];
      if (k.isPlayer && Math.random() < 0.5) AudioFX.roulette();
      if (k.rouletteT <= 0) {
        k.item = grantItem(G, k); k.rouletteShow = null;
        if (k.isPlayer) { AudioFX.pickup(); floater(G, k.x, k.y - 54, ITEMS[k.item].name + '!', ITEMS[k.item].color, 22); }
      }
    }
  }
  // Boost pads.
  for (const k of G.karts) {
    if (k.padCooldown > 0 || k.finished) continue;
    for (const padIdx of G.track.pads) {
      let d = Math.abs(k.idx - padIdx); d = Math.min(d, G.track.N - d);
      if (d <= 3 && Math.abs(k.lat) < TRACK_HALF - 6) {
        k.padCooldown = 2.2; applyBoost(G, k, 1.05, k.isPlayer ? 'BOOST PAD!' : null);
        sparkles(G, k.x, k.y, '#ff8c42', 12);
        break;
      }
    }
  }
  // Projectiles.
  for (const p of G.projectiles) {
    p.life += dt;
    if (p.kind === 'lantern' && p.target && !p.target.finished) {
      const dx = p.target.x - p.x, dy = p.target.y - p.y, d = Math.hypot(dx, dy) || 1;
      const sp = 640;
      p.vx += (dx / d * sp - p.vx) * Math.min(1, dt * 3.4);
      p.vy += (dy / d * sp - p.vy) * Math.min(1, dt * 3.4);
      if (Math.random() < 0.8) sparkles(G, p.x, p.y, '#4cc9f0', 1);
    }
    p.x += p.vx * dt; p.y += p.vy * dt;
    for (const k of G.karts) {
      if (k === p.owner && p.life < 0.35) continue;
      if (k.finished) continue;
      if (Math.hypot(k.x - p.x, k.y - p.y) < 30) {
        if (spinOut(G, k, true) && p.owner.isPlayer) floater(G, k.x, k.y - 60, 'DIRECT HIT!', '#ffd166', 22);
        p.life = p.ttl + 1;
        break;
      }
    }
  }
  G.projectiles = G.projectiles.filter((p) => p.life < p.ttl);
  // Honey slicks.
  for (const s of G.slicks) {
    s.life += dt;
    for (const k of G.karts) {
      if (k === s.owner && s.life < 1.2) continue;
      if (k.finished || k.spinT > 0) continue;
      if (Math.hypot(k.x - s.x, k.y - s.y) < 30) {
        if (spinOut(G, k, true)) { s.life = s.ttl + 1; AudioFX.splat(); }
        break;
      }
    }
  }
  G.slicks = G.slicks.filter((s) => s.life < s.ttl);
}
