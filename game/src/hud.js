// Screens and HUD: title menu with track / difficulty / mode choices,
// race HUD (position, lap, standings, minimap, item slot, drift meter,
// speed), countdown, pause, results podium and on-screen touch buttons.
// Clickable regions are registered into G.ui for the pointer handler.
import { VIEW, LAPS, ITEMS, TRACKS, DIFFICULTIES, fmtTime, ordinal, clamp } from './config.js';
import { roundRect } from './render-world.js';
import { drawKart, drawItemIcon } from './render-karts.js';
import { forwardSpeed } from './karts.js';

const FONT = '"Trebuchet MS", Verdana, sans-serif';
function panel(ctx, x, y, w, h, fill = 'rgba(13,20,33,0.78)', stroke = 'rgba(255,255,255,0.22)') {
  ctx.fillStyle = fill; roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 2; roundRect(ctx, x, y, w, h, 14); ctx.stroke();
}
function text(ctx, s, x, y, size, color = '#fff', align = 'left', weight = 900) {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = color;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}
function button(G, ctx, x, y, w, h, label, action, opts = {}) {
  const hot = G.hover && G.hover.x >= x && G.hover.x <= x + w && G.hover.y >= y && G.hover.y <= y + h;
  ctx.fillStyle = opts.fill || (hot ? '#ffb703' : '#e4572e');
  roundRect(ctx, x, y, w, h, 13); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.6; roundRect(ctx, x, y, w, h, 13); ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 23, opts.color || '#ffffff', 'center');
  G.ui.push({ x, y, w, h, action });
}

export function drawHUD(ctx, G) {
  const player = G.karts[0];
  // Standings (left).
  const rows = G.timeTrial ? [player] : G.standings;
  panel(ctx, 16, 16, 218, 34 + rows.length * 27);
  text(ctx, G.timeTrial ? 'TIME TRIAL' : 'STANDINGS', 30, 36, 16, '#ffd166');
  rows.forEach((k, i) => {
    const y = 66 + i * 27;
    if (k.isPlayer) { ctx.fillStyle = 'rgba(255,183,3,0.30)'; roundRect(ctx, 22, y - 12, 206, 24, 7); ctx.fill(); }
    text(ctx, String(i + 1), 34, y, 17, '#fff', 'center');
    ctx.fillStyle = k.racer.kart; ctx.beginPath(); ctx.arc(56, y, 7, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, k.name, 70, y, 16.5, k.isPlayer ? '#ffd166' : '#ffffff');
    const gap = k.finished ? fmtTime(k.finishTime)
      : i === 0 ? 'LEADER' : '+' + (((rows[0].prog - k.prog) * G.track.spacing) / 400).toFixed(1) + 's';
    text(ctx, gap, 222, y, 13.5, 'rgba(255,255,255,0.75)', 'right', 700);
  });
  // Position + lap (top centre).
  panel(ctx, VIEW.w / 2 - 168, 14, 336, 76);
  text(ctx, G.timeTrial ? 'TIME TRIAL' : ordinal(player.rank) + ' / ' + G.karts.length,
    VIEW.w / 2 - 84, 44, 40, '#ffd166', 'center');
  text(ctx, `LAP ${Math.min(player.lap, LAPS)}/${LAPS}`, VIEW.w / 2 + 92, 36, 25, '#ffffff', 'center');
  text(ctx, fmtTime(G.raceT), VIEW.w / 2 + 92, 66, 19, 'rgba(255,255,255,0.85)', 'center', 700);
  if (player.bestLap) text(ctx, 'BEST ' + fmtTime(player.bestLap), VIEW.w / 2 - 84, 74, 15, '#8ac926', 'center', 700);
  // Minimap (top right).
  drawMinimap(ctx, G, VIEW.w - 252, 16, 236, 158);
  // Item slot (bottom left).
  panel(ctx, 16, VIEW.h - 132, 218, 116);
  text(ctx, 'ITEM  [SPACE]', 30, VIEW.h - 112, 15, '#ffd166');
  const showId = player.rouletteT > 0 ? player.rouletteShow : player.item;
  if (showId) {
    ctx.fillStyle = ITEMS[showId].color; roundRect(ctx, 28, VIEW.h - 98, 76, 76, 13); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; roundRect(ctx, 28, VIEW.h - 98, 76, 76, 13); ctx.stroke();
    drawItemIcon(ctx, showId, 66, VIEW.h - 60, 62);
    const words = ITEMS[showId].name.split(' ');
    words.forEach((w, i) => text(ctx, w, 116, VIEW.h - 84 + i * 27, 21, '#ffffff'));
    if (player.rouletteT > 0) text(ctx, 'ROLLING…', 116, VIEW.h - 30, 14, '#ffd166', 'left', 700);
  } else {
    drawItemIcon(ctx, null, 66, VIEW.h - 60, 62);
    text(ctx, 'GRAB A', 116, VIEW.h - 76, 19, 'rgba(255,255,255,0.8)');
    text(ctx, '? BOX!', 116, VIEW.h - 50, 19, 'rgba(255,255,255,0.8)');
  }
  if (player.invT > 0) text(ctx, '★ UNTOUCHABLE ' + player.invT.toFixed(0) + 's', 30, VIEW.h - 146, 17, '#f72585');
  // Speed + drift meter (bottom right).
  panel(ctx, VIEW.w - 252, VIEW.h - 132, 236, 116);
  const kmh = Math.round(Math.abs(forwardSpeed(player)) * 0.36);
  text(ctx, String(kmh), VIEW.w - 150, VIEW.h - 88, 46, '#ffffff', 'right');
  text(ctx, 'km/h', VIEW.w - 138, VIEW.h - 78, 17, 'rgba(255,255,255,0.8)');
  text(ctx, player.boostT > 0 ? 'BOOST!' : player.drift.on ? 'DRIFTING…' : 'DRIFT METER', VIEW.w - 236, VIEW.h - 52, 15,
    player.boostT > 0 ? '#ffb703' : '#ffd166');
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; roundRect(ctx, VIEW.w - 236, VIEW.h - 40, 204, 17, 8.5); ctx.fill();
  const charge = clamp(player.drift.charge / 1.05, 0, 1);
  if (charge > 0 || player.boostT > 0) {
    ctx.fillStyle = player.boostT > 0 ? '#ff8c42' : charge > 0.82 ? '#ffb703' : charge > 0.5 ? '#4cc9f0' : '#dfe7ef';
    roundRect(ctx, VIEW.w - 236, VIEW.h - 40, 204 * (player.boostT > 0 ? 1 : charge), 17, 8.5); ctx.fill();
  }
  // Centre message + countdown.
  if (G.messageT > 0 && G.mode === 'race') {
    ctx.save(); ctx.globalAlpha = Math.min(1, G.messageT);
    ctx.font = `900 58px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 11; ctx.strokeStyle = 'rgba(16,22,34,0.88)';
    ctx.strokeText(G.message, VIEW.w / 2, 168);
    ctx.fillStyle = '#ffd166'; ctx.fillText(G.message, VIEW.w / 2, 168);
    ctx.restore();
  }
  if (G.mode === 'count') {
    const n = Math.ceil(G.countT);
    const label = G.countT > 0.15 ? String(Math.max(1, n)) : 'GO!';
    ctx.save();
    const scale = 1 + (G.countT % 1) * 0.35;
    ctx.translate(VIEW.w / 2, 222); ctx.scale(scale, scale);
    ctx.font = `900 118px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 18; ctx.strokeStyle = 'rgba(16,22,34,0.9)';
    ctx.strokeText(label, 0, 0);
    ctx.fillStyle = label === 'GO!' ? '#3fae5a' : '#ffd166';
    ctx.fillText(label, 0, 0);
    ctx.restore();
    panel(ctx, VIEW.w / 2 - 320, 622, 640, 46);
    text(ctx, 'Hold W to launch — Shift + steer to drift!', VIEW.w / 2, 646, 22, '#ffffff', 'center');
  }
  drawTouchButtons(ctx, G);
}

function drawMinimap(ctx, G, x, y, w, h) {
  panel(ctx, x, y, w, h);
  text(ctx, G.track.def.name, x + w / 2, y + 17, 14.5, '#ffd166', 'center');
  const pts = G.track.pts;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of pts) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
  const sc = Math.min((w - 26) / (maxX - minX), (h - 48) / (maxY - minY));
  const ox = x + w / 2 - (minX + maxX) / 2 * sc, oy = y + 30 + (h - 44) / 2 - (minY + maxY) / 2 * sc;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => i % 3 === 0 && (i === 0 ? ctx.moveTo(p.x * sc + ox, p.y * sc + oy) : ctx.lineTo(p.x * sc + ox, p.y * sc + oy)));
  ctx.closePath(); ctx.stroke();
  const s = G.track.shortcut;
  ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 3; ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(s.ax * sc + ox, s.ay * sc + oy); ctx.lineTo(s.bx * sc + ox, s.by * sc + oy); ctx.stroke();
  ctx.setLineDash([]);
  for (const k of G.karts) {
    ctx.fillStyle = k.racer.kart;
    ctx.beginPath(); ctx.arc(k.x * sc + ox, k.y * sc + oy, k.isPlayer ? 6 : 4.4, 0, 7); ctx.fill();
    ctx.strokeStyle = k.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.5)'; ctx.lineWidth = k.isPlayer ? 2.6 : 1.4; ctx.stroke();
  }
}

function drawTouchButtons(ctx, G) {
  // Always visible, translucent: mouse and touch players can hold them.
  const btn = (x, y, r, label, action) => {
    ctx.fillStyle = 'rgba(13,20,33,0.34)';
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2.4; ctx.stroke();
    text(ctx, label, x, y + 1, label.length > 2 ? 16 : 26, '#ffffff', 'center');
    G.ui.push({ x: x - r, y: y - r, w: r * 2, h: r * 2, action, hold: true });
  };
  btn(62, VIEW.h - 196, 34, '◀', 'left');
  btn(146, VIEW.h - 196, 34, '▶', 'right');
  btn(VIEW.w - 62, VIEW.h - 196, 34, '▲', 'gas');
  btn(VIEW.w - 146, VIEW.h - 196, 34, '▼', 'brake');
  btn(VIEW.w - 62, VIEW.h - 282, 31, 'ITEM', 'item');
  btn(VIEW.w - 140, VIEW.h - 282, 31, 'DRIFT', 'drift');
}

export function drawMenu(ctx, G) {
  // Dim the valley overview behind the menu.
  ctx.fillStyle = 'rgba(10,18,30,0.34)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 44, 36, 700, 648, 'rgba(13,20,33,0.86)');
  text(ctx, 'WILLOWFALL', 76, 96, 64, '#ffd166');
  text(ctx, 'GRAND PRIX', 76, 152, 64, '#ffffff');
  text(ctx, '10 karts · 3 laps · drift boosts · item chaos · one sneaky shortcut', 78, 196, 18.5, '#bfe9ff', 'left', 700);
  text(ctx, 'CHOOSE YOUR CIRCUIT', 78, 238, 17, '#ffd166');
  TRACKS.forEach((tr, i) => {
    const x = 76 + i * 222, y = 258, w = 206, h = 118;
    const sel = G.trackIndex === i;
    ctx.fillStyle = sel ? 'rgba(255,183,3,0.92)' : 'rgba(255,255,255,0.10)';
    roundRect(ctx, x, y, w, h, 13); ctx.fill();
    ctx.strokeStyle = sel ? '#ffffff' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = sel ? 3.4 : 2;
    roundRect(ctx, x, y, w, h, 13); ctx.stroke();
    // Mini circuit outline.
    const pts = G.menuTracks[i].pts;
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (const p of pts) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
    const sc = Math.min(150 / (maxX - minX), 52 / (maxY - minY));
    const ox = x + w / 2 - (minX + maxX) / 2 * sc, oy = y + 40 - (minY + maxY) / 2 * sc;
    ctx.strokeStyle = sel ? '#40260a' : '#ffffff'; ctx.lineWidth = 3.4; ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((p, j) => j % 4 === 0 && (j === 0 ? ctx.moveTo(p.x * sc + ox, p.y * sc + oy) : ctx.lineTo(p.x * sc + ox, p.y * sc + oy)));
    ctx.closePath(); ctx.stroke();
    text(ctx, tr.name, x + w / 2, y + 82, 16.5, sel ? '#40260a' : '#ffffff', 'center');
    text(ctx, tr.tag, x + w / 2, y + 102, 10.5, sel ? '#6b4a12' : 'rgba(255,255,255,0.75)', 'center', 700);
    G.ui.push({ x, y, w, h, action: 'track' + i });
  });
  text(ctx, 'DIFFICULTY', 78, 412, 17, '#ffd166');
  DIFFICULTIES.forEach((d, i) => {
    const x = 76 + i * 128, y = 430, w = 118, h = 46;
    const sel = G.diffIndex === i;
    ctx.fillStyle = sel ? '#2e9cca' : 'rgba(255,255,255,0.10)';
    roundRect(ctx, x, y, w, h, 11); ctx.fill();
    ctx.strokeStyle = sel ? '#fff' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2.4; roundRect(ctx, x, y, w, h, 11); ctx.stroke();
    text(ctx, d.name, x + w / 2, y + h / 2 + 1, 19, '#ffffff', 'center');
    G.ui.push({ x, y, w, h, action: 'diff' + i });
  });
  text(ctx, 'MODE', 476, 412, 17, '#ffd166');
  [['GRAND PRIX', false], ['TIME TRIAL', true]].forEach(([label, tt], i) => {
    const y = 430, w = 124, h = 46;
    const xx = i ? 608 : 476;
    const sel = G.timeTrial === tt;
    ctx.fillStyle = sel ? '#3fae5a' : 'rgba(255,255,255,0.10)';
    roundRect(ctx, xx, y, w, h, 11); ctx.fill();
    ctx.strokeStyle = sel ? '#fff' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2.4; roundRect(ctx, xx, y, w, h, 11); ctx.stroke();
    text(ctx, label, xx + w / 2, y + h / 2 + 1, 15, '#ffffff', 'center');
    G.ui.push({ x: xx, y, w, h, action: tt ? 'modeTT' : 'modeGP' });
  });
  button(G, ctx, 76, 502, 330, 72, '🏁  START RACE', 'start', { size: 30 });
  text(ctx, 'WASD drive · SHIFT drift, release = boost', 428, 524, 16.5, '#ffffff', 'left', 700);
  text(ctx, 'SPACE item · P pause · R restart · M mute', 428, 552, 16.5, '#ffffff', 'left', 700);
  text(ctx, 'Mouse / touch: hold the on-screen buttons.', 78, 612, 16, 'rgba(255,255,255,0.8)', 'left', 700);
  text(ctx, 'Last place? The COMET CROWN is coming. First place? Watch your mirrors.', 78, 640, 16, '#ffd166', 'left', 700);
  // Item legend (right).
  panel(ctx, 772, 36, 464, 648, 'rgba(13,20,33,0.86)');
  text(ctx, 'ITEM BOX ROULETTE', 1004, 78, 24, '#ffd166', 'center');
  text(ctx, 'Better items the further back you are!', 1004, 108, 16.5, '#bfe9ff', 'center', 700);
  Object.values(ITEMS).forEach((it, i) => {
    const y = 150 + i * 82;
    ctx.fillStyle = it.color; roundRect(ctx, 800, y - 32, 64, 64, 12); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.6; roundRect(ctx, 800, y - 32, 64, 64, 12); ctx.stroke();
    drawItemIcon(ctx, it.id, 832, y, 52);
    text(ctx, it.name, 882, y - 13, 21, '#ffffff');
    text(ctx, it.blurb, 882, y + 15, 16, 'rgba(255,255,255,0.8)', 'left', 700);
  });
  text(ctx, 'RIVALS: BRAMBLE · JUNIPER · COBALT · POPPY', 1004, 584, 15.5, '#ffffff', 'center', 700);
  text(ctx, 'WILLOW · MARLIN · SORREL · VIOLET · PEBBLE', 1004, 610, 15.5, '#ffffff', 'center', 700);
  text(ctx, 'Find the dirt SHORTCUT — it really is shorter.', 1004, 646, 16, '#ffd166', 'center', 700);
}

export function drawPause(ctx, G) {
  ctx.fillStyle = 'rgba(10,18,30,0.55)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, VIEW.w / 2 - 230, 190, 460, 330);
  text(ctx, 'PAUSED', VIEW.w / 2, 252, 52, '#ffd166', 'center');
  button(G, ctx, VIEW.w / 2 - 160, 300, 320, 58, '▶  RESUME', 'resume', { size: 24 });
  button(G, ctx, VIEW.w / 2 - 160, 372, 320, 58, '↻  RESTART RACE', 'restart', { size: 24, fill: '#2e9cca' });
  button(G, ctx, VIEW.w / 2 - 160, 444, 320, 58, '☰  MAIN MENU', 'menu', { size: 24, fill: '#3d405b' });
}

export function drawResults(ctx, G) {
  ctx.fillStyle = 'rgba(10,18,30,0.48)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const player = G.karts[0];
  const title = G.timeTrial ? 'TIME TRIAL DONE!' : player.rank === 1 ? '🏆 YOU WIN!' : ordinal(player.rank) + ' PLACE';
  ctx.font = `900 62px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 13; ctx.strokeStyle = 'rgba(16,22,34,0.9)';
  ctx.strokeText(title, VIEW.w / 2, 74);
  ctx.fillStyle = '#ffd166'; ctx.fillText(title, VIEW.w / 2, 74);
  // Podium with the top three karts.
  const podium = [G.standings[1], G.standings[0], G.standings[2]].filter(Boolean);
  const heights = [86, 128, 62], xs = [300, 470, 640];
  podium.forEach((k, i) => {
    const baseY = 520, h = heights[i], x = xs[i];
    ctx.fillStyle = ['#c0c8d4', '#ffb703', '#d08a4e'][i];
    roundRect(ctx, x - 78, baseY - h, 156, h, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 2.4; roundRect(ctx, x - 78, baseY - h, 156, h, 9); ctx.stroke();
    text(ctx, String([2, 1, 3][i]), x, baseY - h / 2, 44, 'rgba(40,30,10,0.75)', 'center');
    const saved = { x: k.x, y: k.y, ang: k.ang };
    k.x = x; k.y = baseY - h - 56; k.ang = -Math.PI / 2 + Math.sin(G.t * 2 + i) * 0.14;
    ctx.save(); ctx.translate(x, baseY - h - 56); ctx.scale(1.55, 1.55); ctx.translate(-x, -(baseY - h - 56));
    drawKart(ctx, G, k, { noTag: true, noMarker: true, noSpoilerText: true });
    ctx.restore();
    k.x = saved.x; k.y = saved.y; k.ang = saved.ang;
    text(ctx, k.name, x, baseY + 30, 23, k.isPlayer ? '#ffd166' : '#ffffff', 'center');
    text(ctx, fmtTime(k.finishTime), x, baseY + 58, 18, 'rgba(255,255,255,0.85)', 'center', 700);
  });
  // Full results table.
  panel(ctx, 790, 130, 430, 420);
  text(ctx, 'RACE RESULTS — ' + G.track.def.name, 1005, 162, 18, '#ffd166', 'center');
  G.standings.forEach((k, i) => {
    const y = 200 + i * 34;
    if (k.isPlayer) { ctx.fillStyle = 'rgba(255,183,3,0.30)'; roundRect(ctx, 806, y - 15, 398, 30, 8); ctx.fill(); }
    text(ctx, ordinal(i + 1), 848, y, 19, '#ffffff', 'center');
    ctx.fillStyle = k.racer.kart; ctx.beginPath(); ctx.arc(888, y, 8, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8; ctx.stroke();
    text(ctx, k.name, 906, y, 19, k.isPlayer ? '#ffd166' : '#ffffff');
    text(ctx, fmtTime(k.finishTime), 1188, y, 18, '#ffffff', 'right', 700);
    if (k.bestLap) text(ctx, 'best ' + fmtTime(k.bestLap), 1188, y + 0, 0, 'transparent', 'right');
  });
  if (player.bestLap) text(ctx, 'Your best lap: ' + fmtTime(player.bestLap), 1005, 524, 17, '#8ac926', 'center', 700);
  button(G, ctx, 250, 606, 300, 66, '🏁  RACE AGAIN', 'again', { size: 27 });
  button(G, ctx, 580, 606, 220, 66, '☰  MENU', 'menu', { size: 25, fill: '#3d405b' });
  button(G, ctx, 830, 606, 300, 66, '↻  SAME TRACK', 'again', { size: 25, fill: '#2e9cca' });
}
