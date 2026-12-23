// Willowfall Grand Prix — game state machine and main loop.
// Modes: menu -> countdown -> race -> results, with pause. The camera is a
// tilted top-down view that keeps the pack, the track shape and the scenery
// in frame. ?shot=1..4 poses deterministic screenshot scenes from the game's
// own rendering; window.__wf exposes the state for automated playtests.
import { VIEW, WORLD, RACERS, TRACKS, DIFFICULTIES, LAPS, clamp } from './config.js';
import { buildTrack } from './track.js';
import { prerenderWorld, drawDynamicWorld, drawOverhead } from './render-world.js';
import { drawKart } from './render-karts.js';
import { makeKart, stepKart, collideKarts, rankKarts, forwardSpeed, spinOut } from './karts.js';
import { makeBoxes, updateItems, useItem } from './items.js';
import { aiControl } from './ai.js';
import { drawHUD, drawMenu, drawPause, drawResults } from './hud.js';
import { updateFx, drawFx, drawSpinStars, confettiBurst, floater, smoke, flames } from './effects.js';
import { Input } from './input.js';
import { AudioFX } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const G = {
  mode: 'menu', t: 0, raceT: 0, countT: 0, lastCount: 4,
  trackIndex: 0, diffIndex: 1, diff: DIFFICULTIES[1], timeTrial: false,
  track: null, worldCanvas: null, menuTracks: TRACKS.map((d) => buildTrack(d)),
  karts: [], boxes: [], projectiles: [], slicks: [], fx: [], floaters: [],
  standings: [], ui: [], hover: null, cam: { x: WORLD.w / 2, y: WORLD.h / 2, zoom: 0.62 },
  message: '', messageT: 0, freeze: false, resultsShown: false, confettiT: 0,
};

function loadTrack(index) {
  G.trackIndex = index;
  G.track = G.menuTracks[index];
  G.worldCanvas = prerenderWorld(G.track);
}

function setupRace() {
  G.diff = DIFFICULTIES[G.diffIndex];
  const racers = G.timeTrial ? [RACERS[0]] : RACERS;
  // Player starts at the back of the grid: whole field in view, comeback
  // items in reach, and a clean run wins.
  const order = racers.map((r, i) => i);
  if (!G.timeTrial) { order.splice(0, 1); order.push(0); }
  G.karts = racers.map((r, i) => makeKart(G, r, i, order.indexOf(i)));
  G.projectiles = []; G.slicks = []; G.fx = []; G.floaters = [];
  makeBoxes(G);
  G.raceT = 0; G.message = ''; G.messageT = 0; G.resultsShown = false;
  rankKarts(G);
  const p = G.karts[0];
  G.cam.x = p.x; G.cam.y = p.y; G.cam.zoom = 1.12;
}

function startRace() {
  AudioFX.ensure(); AudioFX.click();
  setupRace();
  G.mode = 'count'; G.countT = 3.6; G.lastCount = 4;
}
function toMenu() { G.mode = 'menu'; setupRace(); G.cam.zoom = 0.62; }

function finishRace() {
  // Fast-forward the remaining AI so the results table shows real times.
  let guard = 0;
  while (G.karts.some((k) => !k.finished) && guard++ < 60 * 45) {
    G.raceT += 1 / 60;
    for (const k of G.karts) {
      if (k.finished) continue;
      stepKart(G, k, k.isPlayer ? aiControl(G, k, 1 / 60) : aiControl(G, k, 1 / 60), 1 / 60);
    }
    collideKarts(G); updateItems(G, 1 / 60);
  }
  rankKarts(G);
  G.mode = 'results'; G.resultsShown = true; G.confettiT = 0;
  AudioFX.fanfare();
  confettiBurst(G, VIEW.w / 2, 300, 190);
}

function update(dt) {
  G.t += dt;
  if (G.freeze) { updateFx(G, dt * 0.12); return; }
  G.messageT = Math.max(0, G.messageT - dt);

  if (G.mode === 'menu') {
    // Slow pan over the valley behind the menu.
    G.cam.x = WORLD.w / 2 + Math.sin(G.t * 0.07) * 420;
    G.cam.y = WORLD.h / 2 + Math.cos(G.t * 0.055) * 240;
    G.cam.zoom += (0.62 - G.cam.zoom) * dt;
    updateFx(G, dt);
    return;
  }
  if (G.mode === 'results') {
    G.confettiT += dt;
    if (G.confettiT > 1.4) { G.confettiT = 0; confettiBurst(G, VIEW.w / 2, 260, 90); }
    updateFx(G, dt);
    return;
  }
  if (G.mode === 'pause') return;

  if (G.mode === 'count') {
    G.countT -= dt;
    const n = Math.ceil(G.countT);
    if (n !== G.lastCount && n >= 1 && n <= 3) { G.lastCount = n; AudioFX.beep(false); }
    // Revving smoke on the grid.
    for (const k of G.karts) if (Math.random() < 0.35) smoke(G, k.x - Math.cos(k.ang) * 26, k.y - Math.sin(k.ang) * 26, 1);
    updateFx(G, dt);
    if (G.countT <= 0) {
      G.mode = 'race'; G.raceT = 0; AudioFX.beep(true);
      G.message = 'GO!'; G.messageT = 1.1;
      // A clean launch (holding gas) earns a small boost.
      if (Input.control().gas) G.karts[0].boostT = 0.8;
    }
    updateCamera(dt);
    return;
  }

  // Race.
  G.raceT += dt;
  const player = G.karts[0];
  const pctl = Input.control();
  if (pctl.item && player.item && player.itemCooldown <= 0) useItem(G, player);
  stepKart(G, player, pctl, dt);
  for (const k of G.karts.slice(1)) {
    const ctl = aiControl(G, k, dt);
    if (ctl.item) useItem(G, k);
    stepKart(G, k, ctl, dt);
  }
  collideKarts(G);
  updateItems(G, dt);
  rankKarts(G);
  updateFx(G, dt);
  updateCamera(dt);
  AudioFX.update(dt, clamp(Math.abs(forwardSpeed(player)) / 520, 0, 1), true);
  if (player.finished && !G.resultsShown) finishRace();
}

function updateCamera(dt) {
  const p = G.karts[0];
  const lookX = p.x + p.vx * 0.42, lookY = p.y + p.vy * 0.42;
  const k = Math.min(1, dt * 4.2);
  G.cam.x += (lookX - G.cam.x) * k;
  G.cam.y += (lookY - G.cam.y) * k;
  const targetZoom = G.mode === 'count' ? 0.98 : 1.12 - clamp(Math.abs(forwardSpeed(p)) / 2400, 0, 0.14);
  G.cam.zoom += (targetZoom - G.cam.zoom) * Math.min(1, dt * 2);
  const hw = VIEW.w / 2 / G.cam.zoom, hh = VIEW.h / 2 / G.cam.zoom;
  G.cam.x = clamp(G.cam.x, hw - 60, WORLD.w - hw + 60);
  G.cam.y = clamp(G.cam.y, hh - 60, WORLD.h - hh + 60);
}

function draw() {
  G.ui = [];
  const zoom = G.cam.zoom;
  ctx.fillStyle = G.track.def.palette.grass2;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.save();
  ctx.translate(VIEW.w / 2, VIEW.h / 2);
  ctx.scale(zoom, zoom * 0.94); // slight tilt: squash the world a touch
  ctx.translate(-G.cam.x, -G.cam.y);
  ctx.drawImage(G.worldCanvas, 0, 0, WORLD.w, WORLD.h);
  drawDynamicWorld(ctx, G);
  const sorted = G.mode === 'results' ? [] : [...G.karts].sort((a, b) => a.y - b.y);
  for (const k of sorted) {
    drawKart(ctx, G, k);
    if (k.spinT > 0) drawSpinStars(ctx, k, G.t);
    // Drift charge arc over the player.
    if (k.isPlayer && k.drift.on) {
      ctx.strokeStyle = k.drift.charge > 0.85 ? '#ffb703' : k.drift.charge > 0.5 ? '#4cc9f0' : '#ffffff';
      ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(k.x, k.y - 4, 44, -Math.PI / 2, -Math.PI / 2 + clamp(k.drift.charge / 1.05, 0, 1) * Math.PI * 2);
      ctx.stroke();
    }
  }
  drawOverhead(ctx, G);
  drawFx(ctx, G);
  ctx.restore();

  if (G.mode === 'menu') drawMenu(ctx, G);
  else if (G.mode === 'results') { drawResults(ctx, G); drawFxScreen(); }
  else { drawHUD(ctx, G); if (G.mode === 'pause') drawPause(ctx, G); }
}
function drawFxScreen() {
  // Confetti lives in screen space on the results screen.
  ctx.save();
  for (const p of G.fx) {
    if (p.kind !== 'confetti') continue;
    ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.fillStyle = p.tint; ctx.globalAlpha = 0.95;
    ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  ctx.restore(); ctx.globalAlpha = 1;
}

// ---- pointer / UI actions ----
const holdPointers = new Map();
function handleAction(action) {
  AudioFX.ensure();
  if (action.startsWith('track')) { const i = +action.slice(5); if (i !== G.trackIndex) { loadTrack(i); setupRace(); } AudioFX.click(); }
  else if (action.startsWith('diff')) { G.diffIndex = +action.slice(4); AudioFX.click(); }
  else if (action === 'modeGP') { G.timeTrial = false; setupRace(); AudioFX.click(); }
  else if (action === 'modeTT') { G.timeTrial = true; setupRace(); AudioFX.click(); }
  else if (action === 'start' || action === 'again' || action === 'restart') startRace();
  else if (action === 'resume') { G.mode = 'race'; AudioFX.click(); }
  else if (action === 'menu') { toMenu(); AudioFX.click(); }
}
Input.attach(canvas, (kind, pos, pointerId) => {
  G.hover = pos;
  if (kind === 'down') {
    AudioFX.ensure();
    for (let i = G.ui.length - 1; i >= 0; i--) {
      const r = G.ui[i];
      if (pos.x >= r.x && pos.x <= r.x + r.w && pos.y >= r.y && pos.y <= r.y + r.h) {
        if (r.hold) { Input.touch[r.action] = true; holdPointers.set(pointerId, r.action); }
        else handleAction(r.action);
        return;
      }
    }
  } else {
    const held = holdPointers.get(pointerId);
    if (held) { Input.touch[held] = false; holdPointers.delete(pointerId); }
  }
});
canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  G.hover = { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
});

// ---- screenshot poses (real renders of this game's own scenes) ----
function poseKart(k, idxFloat, lat, prog, opts = {}) {
  const p = G.track.at(idxFloat, lat);
  k.x = p.x; k.y = p.y; k.ang = opts.ang != null ? opts.ang : p.ang;
  k.idx = ((Math.round(idxFloat) % G.track.N) + G.track.N) % G.track.N;
  k.prog = prog; k.lat = lat;
  k.lap = clamp(Math.floor(prog / G.track.N) + 1, 1, LAPS);
  const sp = opts.speed || 400;
  k.vx = Math.cos(k.ang) * sp; k.vy = Math.sin(k.ang) * sp;
  k.steerVis = opts.steer || 0;
  if (opts.item) k.item = opts.item;
  if (opts.boost) k.boostT = 2;
  if (opts.inv) k.invT = 5;
  if (opts.spin) k.spinT = 1;
  if (opts.driftCharge) { k.drift.on = true; k.drift.charge = opts.driftCharge; }
}
function shotPose(n) {
  loadTrack(0); G.timeTrial = false; G.diffIndex = 1; setupRace();
  G.freeze = true;
  const N = G.track.N, player = G.karts[0];
  if (n === 1) {
    // Cover: lap 2, pack battle on the village straight, player drifting
    // with boost flames, item boxes ahead, seeker lantern in the slot.
    G.mode = 'race'; G.raceT = 38.4;
    const base = 14;
    const progBase = N + base;
    const layout = [ // [kartId, idxOff, lat, progOff]
      [1, 20, -30, 24], [2, 14, 38, 17], [0, 2, -8, 5], [3, 8, -52, 10],
      [4, -4, 44, -4], [5, -10, -42, -11], [6, -16, 20, -17], [7, -22, -18, -24],
      [8, -28, 48, -30], [9, -34, -48, -37],
    ];
    for (const [id, off, lat, po] of layout) {
      poseKart(G.karts[id], base + off, lat, progBase + po,
        id === 0 ? { item: 'lantern', boost: true, driftCharge: 0.95, steer: -0.4, speed: 520 } : { speed: 410 });
    }
    player.ang -= 0.34; // mid-drift slide angle
    rankKarts(G);
    G.cam.x = player.x + 60; G.cam.y = player.y - 24; G.cam.zoom = 0.93;
    G.floaters.push({ x: player.x, y: player.y - 138, text: 'DRIFT BOOST!', color: '#ffd166', size: 27, life: 0, ttl: 999 });
  } else if (n === 2) {
    // Grid countdown: all ten karts, gantry, grandstand, lights.
    G.mode = 'count'; G.countT = 1.45; G.raceT = 0;
    rankKarts(G);
    const mid = G.track.at(-17, 0);
    G.cam.x = mid.x + 185; G.cam.y = mid.y - 12; G.cam.zoom = 0.88;
  } else if (n === 3) {
    // Final lap shortcut chaos: dirt cut, homing lantern in flight, honey
    // slick down, a rival spinning with stars, crown in the slot.
    G.mode = 'race'; G.raceT = 71.2;
    const s = G.track.shortcut;
    const progBase = 2 * N + s.ia;
    const cutPoint = (t, latOff) => {
      const x = s.ax + (s.bx - s.ax) * t, y = s.ay + (s.by - s.ay) * t;
      const dx = s.bx - s.ax, dy = s.by - s.ay, m = Math.hypot(dx, dy);
      return { x: x - dy / m * latOff, y: y + dx / m * latOff, ang: Math.atan2(dy, dx) };
    };
    const place = (id, t, latOff, po, opts = {}) => {
      const p = cutPoint(t, latOff), k = G.karts[id];
      k.x = p.x; k.y = p.y; k.ang = opts.ang != null ? opts.ang : p.ang;
      k.idx = Math.round(s.ia + t * (((s.ib - s.ia) % N + N) % N)) % N;
      k.prog = progBase + po; k.lap = 3; k.lat = latOff;
      k.vx = Math.cos(k.ang) * 430; k.vy = Math.sin(k.ang) * 430;
      if (opts.item) k.item = opts.item;
      if (opts.spin) k.spinT = 1;
      if (opts.boost) k.boostT = 2;
      if (opts.driftCharge) { k.drift.on = true; k.drift.charge = opts.driftCharge; }
      k.steerVis = opts.steer || 0;
    };
    place(1, 0.93, -16, 60, {});
    place(0, 0.47, 18, 44, { item: 'crown', boost: true, driftCharge: 0.8, steer: 0.35 });
    place(2, 0.70, -38, 38, { spin: true, ang: cutPoint(0.70, 0).ang + 2.4 });
    place(3, 0.26, -30, 24, {});
    place(4, 0.08, 34, 12, {});
    place(5, -0.10, -14, 0, {});
    // Rest of the field on the hairpin asphalt.
    poseKart(G.karts[6], s.ia + 34, 22, progBase + 18, {});
    poseKart(G.karts[7], s.ia + 58, -26, progBase + 30, {});
    poseKart(G.karts[8], s.ia - 16, 38, progBase - 14, {});
    poseKart(G.karts[9], s.ia - 30, -32, progBase - 26, {});
    G.karts[6].lap = 3; G.karts[7].lap = 3; G.karts[8].lap = 3; G.karts[9].lap = 3;
    // Lantern in flight toward the leader + honey slick behind the player.
    const lp = cutPoint(0.82, -4);
    G.projectiles.push({ kind: 'lantern', x: lp.x, y: lp.y, vx: 300, vy: -420, owner: player, target: G.karts[1], life: 0, ttl: 4 });
    const hp = cutPoint(0.34, 36);
    G.slicks.push({ x: hp.x, y: hp.y, owner: player, life: 0, ttl: 14 });
    rankKarts(G);
    G.message = 'FINAL LAP!'; G.messageT = 999;
    const mid = cutPoint(0.46, 0);
    G.cam.x = mid.x + 36; G.cam.y = mid.y - 6; G.cam.zoom = 0.94;
  } else if (n === 4) {
    // Finish: player wins, podium + full table + confetti.
    G.mode = 'results'; G.raceT = 88.6;
    const times = [86.2, 87.5, 88.1, 89.4, 90.2, 91.0, 92.3, 93.1, 94.6, 96.0];
    const order = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    order.forEach((id, i) => {
      const k = G.karts[id];
      k.finished = true; k.finishTime = times[i]; k.prog = LAPS * N + (10 - i);
      k.bestLap = 27.4 + i * 0.7;
    });
    rankKarts(G);
    const mid = G.track.at(10, 0);
    G.cam.x = mid.x; G.cam.y = mid.y - 60; G.cam.zoom = 0.9;
    confettiBurst(G, VIEW.w / 2, 320, 220);
    for (let i = 0; i < 26; i++) updateFx(G, 1 / 30);
  }
  // A few frames of particles so flames/smoke read in the still.
  for (let i = 0; i < 5; i++) {
    for (const k of G.karts) {
      if (k.boostT > 0) flames(G, k);
      if (k.drift && k.drift.on) smoke(G, k.x - Math.cos(k.ang) * 20, k.y - Math.sin(k.ang) * 20, 2, 'rgba(255,183,3,');
    }
    updateFx(G, 1 / 60);
  }
}

// Boot.
loadTrack(0);
setupRace();
const shot = new URLSearchParams(location.search).get('shot');
if (shot) shotPose(parseInt(shot, 10));
else toMenu();

let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (Input.takePressed('p') || Input.takePressed('escape')) {
    if (G.mode === 'race' || G.mode === 'count') G.mode = 'pause';
    else if (G.mode === 'pause') G.mode = 'race';
  }
  if (Input.takePressed('r') && (G.mode === 'race' || G.mode === 'pause' || G.mode === 'results')) startRace();
  if (Input.takePressed('m')) { AudioFX.muted = !AudioFX.muted; }
  if (Input.takePressed('enter') && G.mode === 'menu') startRace();
  acc += dt;
  const step = 1 / 120;
  let n = 0;
  while (acc >= step && n++ < 8) { update(step); acc -= step; }
  draw();
  Input.endFrame();
}
requestAnimationFrame(frame);

// Playtest / simulation hooks (used by automated checks, harmless in play).
window.__wf = {
  G, startRace, toMenu, shotPose,
  state: () => ({
    mode: G.mode, raceT: G.raceT, playerRank: G.karts[0].rank,
    playerLap: G.karts[0].lap, playerItem: G.karts[0].item,
    playerProg: G.karts[0].prog, finished: G.karts.map((k) => k.finished),
    finishTimes: G.karts.map((k) => k.finishTime),
    standings: G.standings.map((k) => k.name),
  }),
  // Headless full-race simulation: player driven by the AI brain.
  simulate(maxSeconds = 240) {
    G.freeze = false; startRace(); G.mode = 'race'; G.raceT = 0;
    const dt = 1 / 60;
    let saw = { item: false, drift: false, boost: false, shortcut: false, spin: false };
    for (let t = 0; t < maxSeconds && !G.karts.every((k) => k.finished); t += dt) {
      G.raceT += dt; G.t += dt;
      for (const k of G.karts) {
        const ctl = aiControl(G, k, dt);
        if (ctl.item) useItem(G, k);
        stepKart(G, k, ctl, dt);
        if (k.isPlayer) {
          if (k.item) saw.item = true;
          if (k.drift.on) saw.drift = true;
          if (k.boostT > 0) saw.boost = true;
          if (G.track.onShortcut(k.x, k.y)) saw.shortcut = true;
          if (k.spinT > 0) saw.spin = true;
        }
      }
      collideKarts(G); updateItems(G, dt); rankKarts(G); updateFx(G, dt);
    }
    rankKarts(G);
    return { ...this.state(), saw, trackLength: Math.round(G.track.length),
      shortcutLen: Math.round(G.track.shortcut.len), shortcutArc: Math.round(G.track.shortcut.arc) };
  },
};
