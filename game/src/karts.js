// Kart physics: arcade grip model with drift charge -> release boost,
// off-road / water slowdown, kart-kart soft collisions, spin-outs and
// lap progress measured along the centreline.
import { TUNING, TRACK_HALF, LAPS, clamp, angWrap } from './config.js';
import { smoke, flames, splash, floater, sparkles } from './effects.js';
import { AudioFX } from './audio.js';

export function makeKart(G, racer, i, gridIdx) {
  const row = Math.floor(gridIdx / 2), col = gridIdx % 2;
  const back = 8 + row * 6;                        // samples behind the line
  const lat = col === 0 ? -34 : 34;
  const p = G.track.at(-back, lat);
  return {
    id: i, racer, name: racer.name, isPlayer: i === 0,
    x: p.x, y: p.y, ang: p.ang, vx: 0, vy: 0, steerVis: 0,
    idx: G.track.nearest(p.x, p.y).idx, prog: -back, lat,
    lap: 1, lapStart: 0, lapTimes: [], bestLap: null,
    finished: false, finishTime: null, rank: gridIdx + 1,
    item: null, rouletteT: 0, rouletteShow: null, itemCooldown: 0,
    boostT: 0, spinT: 0, invT: 0, padCooldown: 0, boxCooldown: 0,
    drift: { on: false, dir: 0, charge: 0 }, offroad: false, inWater: false,
    ai: { latSeed: Math.random() * 9, itemTimer: 2 + Math.random() * 4, shortcut: Math.random() < 0.55 },
    wheelSpin: 0,
  };
}

export function speedOf(k) { return Math.hypot(k.vx, k.vy); }
export function forwardSpeed(k) { return k.vx * Math.cos(k.ang) + k.vy * Math.sin(k.ang); }

export function applyBoost(G, k, seconds, label) {
  k.boostT = Math.max(k.boostT, seconds);
  if (k.isPlayer) { AudioFX.boost(); if (label) floater(G, k.x, k.y - 52, label, '#ffd166', 24); }
}

export function spinOut(G, k, byItem) {
  if (k.invT > 0 || k.spinT > 0 || k.finished) return false;
  k.spinT = 1.15; k.drift.on = false; k.drift.charge = 0;
  sparkles(G, k.x, k.y - 16, '#ffd166', 16);
  if (k.isPlayer) { AudioFX.spin(); floater(G, k.x, k.y - 56, 'SPUN OUT!', '#ef476f', 26); }
  else if (byItem) floater(G, k.x, k.y - 52, k.name + ' SPINS!', '#ffffff', 19);
  return true;
}

export function stepKart(G, k, ctl, dt) {
  const T = TUNING;
  k.itemCooldown = Math.max(0, k.itemCooldown - dt);
  k.padCooldown = Math.max(0, k.padCooldown - dt);
  k.boxCooldown = Math.max(0, k.boxCooldown - dt);
  k.boostT = Math.max(0, k.boostT - dt);
  k.invT = Math.max(0, k.invT - dt);

  const near = G.track.nearest(k.x, k.y, k.idx);
  const onCut = G.track.onShortcut(k.x, k.y);
  k.offroad = near.dist > TRACK_HALF && !onCut;
  k.inWater = k.offroad && G.track.riverDist(k.x, k.y) < 58;

  let fwd = forwardSpeed(k);
  const fx = Math.cos(k.ang), fy = Math.sin(k.ang);
  let latV = -k.vx * fy + k.vy * fx; // lateral velocity component

  if (k.spinT > 0) {
    k.spinT -= dt;
    k.ang += 11 * dt * Math.min(1, k.spinT * 2);
    k.vx *= Math.pow(0.12, dt); k.vy *= Math.pow(0.12, dt);
    if (k.spinT <= 0) { // point back along the track
      const p = G.track.pts[k.idx]; k.ang = p.ang;
    }
  } else {
    // Steering: sharper while drifting, scaled so parking-speed turns work.
    const speedRatio = clamp(Math.abs(fwd) / T.topSpeed, 0, 1.25);
    const wantDrift = ctl.drift && ctl.steer !== 0 && fwd > 215 && !k.offroad;
    if (wantDrift && !k.drift.on) { k.drift.on = true; k.drift.dir = ctl.steer; k.drift.charge = 0; }
    if (k.drift.on) {
      if (!ctl.drift || fwd < 150) {
        // Release: charged drift pays out as a flaming boost.
        if (k.drift.charge > 0.55) applyBoost(G, k, 0.55 + k.drift.charge * 0.55, k.isPlayer ? 'DRIFT BOOST!' : null);
        else if (k.drift.charge > 0.28) applyBoost(G, k, 0.4, null);
        k.drift.on = false; k.drift.charge = 0;
      } else {
        k.drift.charge = Math.min(1.25, k.drift.charge + dt * (0.62 + Math.abs(ctl.steer) * 0.3));
        const rearX = k.x - fx * 20, rearY = k.y - fy * 20;
        smoke(G, rearX, rearY, 2, k.drift.charge > 0.85 ? 'rgba(255,183,3,' : k.drift.charge > 0.5 ? 'rgba(76,201,240,' : 'rgba(235,235,235,');
      }
    }
    const steerAuthority = (0.35 + speedRatio) * (k.drift.on ? 1.5 : 1);
    const dirSign = fwd < -4 ? -1 : 1;
    k.ang += ctl.steer * T.steerRate * steerAuthority * dirSign * dt * (k.drift.on ? 0.92 : 1);
    k.steerVis += ((ctl.steer * 0.5) - k.steerVis) * Math.min(1, dt * 10);

    // Engine / brake / caps.
    let cap = T.topSpeed * (k.isPlayer ? 1 : k.racer.skill * G.diff.ai);
    if (k.boostT > 0 || k.invT > 0) cap = Math.max(cap, T.boostSpeed);
    if (k.offroad) cap = Math.min(cap, k.inWater ? T.waterCap : T.offroadCap);
    if (ctl.gas) fwd += T.accel * (k.boostT > 0 ? 1.7 : 1) * dt;
    if (ctl.brake) fwd -= (fwd > 12 ? T.brake : T.accel * 0.55) * dt;
    if (!ctl.gas && !ctl.brake) fwd -= fwd * 0.55 * dt;
    fwd -= fwd * Math.abs(fwd) * 0.00042 * dt;              // aero drag
    if (k.drift.on) fwd -= fwd * 0.16 * dt;
    if (fwd > cap) fwd = Math.max(cap, fwd - 620 * dt);
    fwd = clamp(fwd, -T.reverse, T.boostSpeed + 60);

    // Grip: kill lateral velocity (much less while drifting -> slide).
    const grip = k.drift.on ? T.driftGrip : T.grip;
    latV *= Math.exp(-grip * dt);
    const nfx = Math.cos(k.ang), nfy = Math.sin(k.ang);
    k.vx = nfx * fwd - nfy * latV;
    k.vy = nfy * fwd + nfx * latV;
  }

  k.x += k.vx * dt; k.y += k.vy * dt;
  k.wheelSpin += fwd * dt * 0.09;
  if (k.boostT > 0 || k.invT > 0) flames(G, k);
  if (k.inWater && Math.abs(fwd) > 60) splash(G, k.x, k.y);
  else if (k.offroad && Math.abs(fwd) > 120) smoke(G, k.x, k.y, 1, 'rgba(196,164,110,');

  // Progress along centreline (wrapped delta, clamped against teleports).
  const after = G.track.nearest(k.x, k.y, k.idx);
  let delta = after.idx - k.idx;
  const N = G.track.N;
  if (delta > N / 2) delta -= N; else if (delta < -N / 2) delta += N;
  delta = clamp(delta, -4, 4);
  const prevLap = Math.floor(k.prog / N);
  k.prog += delta; k.idx = after.idx; k.lat = after.lat;
  const nowLap = Math.floor(k.prog / N);
  if (nowLap > prevLap && k.prog > 0 && !k.finished) {
    const lapTime = G.raceT - k.lapStart;
    if (k.lapStart > 0 || prevLap >= 0) { k.lapTimes.push(lapTime); if (!k.bestLap || lapTime < k.bestLap) k.bestLap = lapTime; }
    k.lapStart = G.raceT;
    k.lap = nowLap + 1;
    if (k.prog >= LAPS * N) {
      k.finished = true; k.finishTime = G.raceT;
    } else if (k.isPlayer && G.mode === 'race') {
      AudioFX.lap();
      G.message = k.lap >= LAPS ? 'FINAL LAP!' : `LAP ${k.lap} / ${LAPS}`;
      G.messageT = 1.8;
    }
  }
  if (k.prog >= LAPS * N && !k.finished) { k.finished = true; k.finishTime = G.raceT; }
}

// Soft kart-kart collisions + comet-crown contact spins.
export function collideKarts(G) {
  const ks = G.karts;
  for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
    const a = ks[i], b = ks[j];
    const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
    const min = TUNING.kartRadius * 2 - 4;
    if (d2 > min * min || d2 === 0) continue;
    const d = Math.sqrt(d2), push = (min - d) / 2, ux = dx / d, uy = dy / d;
    a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
    const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
    if (rel < 0) {
      a.vx += ux * rel * 0.55; a.vy += uy * rel * 0.55;
      b.vx -= ux * rel * 0.55; b.vy -= uy * rel * 0.55;
    }
    if (a.invT > 0 && b.invT <= 0) spinOut(G, b, true);
    if (b.invT > 0 && a.invT <= 0) spinOut(G, a, true);
  }
}

export function rankKarts(G) {
  const sorted = [...G.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1; if (b.finished) return 1;
    return b.prog - a.prog;
  });
  sorted.forEach((k, i) => { k.rank = i + 1; });
  G.standings = sorted;
  return sorted;
}
export { angWrap };
