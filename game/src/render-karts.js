// Kart rendering, top-down with a slight tilt: shadow, four wheels (front
// pair steers), tapered body with nose and side pods, rear spoiler, twin
// exhausts, a driver with helmet, visor, arms and steering wheel, a number
// roundel, plus a readable name tag and player marker above every kart.
import { roundRect } from './render-world.js';

export function drawKart(ctx, G, k, opts = {}) {
  const r = k.racer, t = G.t;
  ctx.save();
  ctx.translate(k.x, k.y);
  // Shadow (offset down-right, soft).
  ctx.fillStyle = 'rgba(10,20,16,0.30)';
  ctx.beginPath(); ctx.ellipse(7, 13, 30, 20, 0, 0, 7); ctx.fill();
  if (k.invT > 0) { // comet crown aura
    const pulse = 1 + Math.sin(t * 10) * 0.08;
    ctx.strokeStyle = 'rgba(247,37,133,0.85)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, 40 * pulse, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,209,102,0.8)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 47 * pulse, t * 3, t * 3 + 4.2); ctx.stroke();
  }
  if (k.isPlayer && !opts.noMarker) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3.4;
    ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 30;
    ctx.beginPath(); ctx.arc(0, 0, 37, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.rotate(k.ang);
  const squash = 1 + Math.sin(t * 22 + k.id) * 0.012 * Math.min(1, Math.hypot(k.vx, k.vy) / 300);
  ctx.scale(squash, 2 - squash > 1.02 ? 1 : 1 / squash);

  // Wheels.
  const wheel = (x, y, steer) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(steer);
    ctx.fillStyle = '#191d24'; roundRect(ctx, -10, -6.5, 20, 13, 5); ctx.fill();
    ctx.fillStyle = '#39404d'; roundRect(ctx, -10, -6.5, 20, 4.5, 3); ctx.fill();
    ctx.fillStyle = '#cfd8e3'; ctx.beginPath(); ctx.arc(0, 0, 4.2, 0, 7); ctx.fill();
    ctx.fillStyle = r.trim; ctx.beginPath(); ctx.arc(0, 0, 2.1, 0, 7); ctx.fill();
    ctx.restore();
  };
  wheel(21, -19, k.steerVis); wheel(21, 19, k.steerVis);
  wheel(-20, -20, 0); wheel(-20, 20, 0);

  // Body: nose cone, side pods, main shell.
  ctx.fillStyle = r.trim;
  ctx.beginPath(); // nose
  ctx.moveTo(43, 0); ctx.quadraticCurveTo(33, -12, 12, -13); ctx.lineTo(12, 13);
  ctx.quadraticCurveTo(33, 12, 43, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(31, 0, 9, 4.6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = r.kart;
  roundRect(ctx, -27, -17, 46, 34, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 2.4; roundRect(ctx, -27, -17, 46, 34, 10); ctx.stroke();
  // Side pods + stripes.
  ctx.fillStyle = r.trim;
  roundRect(ctx, -16, -22, 32, 8.5, 4.2); ctx.fill();
  roundRect(ctx, -16, 13.5, 32, 8.5, 4.2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(10, -17, 6, 34);
  // Seat + headrest.
  ctx.fillStyle = '#23272f'; roundRect(ctx, -25, -12, 20, 24, 7); ctx.fill();
  ctx.fillStyle = r.trim; roundRect(ctx, -27, -8.5, 7, 17, 3.5); ctx.fill();
  // Exhausts.
  ctx.fillStyle = '#9aa5b1';
  roundRect(ctx, -35, -12.5, 10, 6, 3); ctx.fill();
  roundRect(ctx, -35, 6.5, 10, 6, 3); ctx.fill();
  ctx.fillStyle = '#3a3f4a';
  ctx.beginPath(); ctx.arc(-34, -9.5, 2.6, 0, 7); ctx.arc(-34, 9.5, 2.6, 0, 7); ctx.fill();
  // Rear spoiler on struts.
  ctx.fillStyle = '#23272f'; ctx.fillRect(-33, -14, 5, 6); ctx.fillRect(-33, 8, 5, 6);
  ctx.fillStyle = r.trim; roundRect(ctx, -39, -24, 11, 48, 5); ctx.fill();
  if (!opts.noSpoilerText) {
    ctx.fillStyle = '#ffffff'; ctx.font = '900 13px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.save(); ctx.translate(-33.5, 0); ctx.rotate(Math.PI / 2);
    ctx.fillText(k.name.slice(0, 7), 0, 0.5); ctx.restore();
  }

  // Driver: torso, arms to the wheel, helmet with stripe and visor.
  ctx.fillStyle = r.trim; // racing suit shoulders
  ctx.beginPath(); ctx.ellipse(-7, 0, 13, 15, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-13, -3.4, 13, 6.8);
  ctx.strokeStyle = r.skin; ctx.lineWidth = 6.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, -12); ctx.quadraticCurveTo(6, -14, 11, -8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-4, 12); ctx.quadraticCurveTo(6, 14, 11, 8); ctx.stroke();
  // Steering wheel.
  ctx.save(); ctx.translate(12, 0); ctx.rotate(k.steerVis * 1.6);
  ctx.strokeStyle = '#191d24'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(0, 0, 5.5, 10.5, 0, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, 10); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = r.skin;
  ctx.beginPath(); ctx.arc(11, -8.5, 4.4, 0, 7); ctx.arc(11, 8.5, 4.4, 0, 7); ctx.fill();
  // Helmet.
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  ctx.beginPath(); ctx.arc(-5, 3, 13.5, 0, 7); ctx.fill();
  ctx.fillStyle = r.helmet;
  ctx.beginPath(); ctx.arc(-7, 0, 13.5, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = r.kart; // centre stripe
  ctx.beginPath(); ctx.ellipse(-7, 0, 13.5, 4.6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#1b2a3a'; // visor
  ctx.beginPath(); ctx.ellipse(2.5, 0, 5.4, 9.6, 0, -1.25, 1.25); ctx.lineTo(2.5, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(4.4, -4.6, 2.1, 3.4, 0.4, 0, 7); ctx.fill();
  if (k.invT > 0) { // comet crown on the helmet
    ctx.fillStyle = '#ffd166'; ctx.strokeStyle = '#b97d10'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-16, -9); ctx.lineTo(-13, -19); ctx.lineTo(-8, -11); ctx.lineTo(-4, -20);
    ctx.lineTo(0, -11); ctx.lineTo(3, -18); ctx.lineTo(4, -8); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
  // Number roundel on the nose side.
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(19, 0, 7.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#14181f'; ctx.font = '900 11px "Trebuchet MS", sans-serif';
  ctx.fillText(String(k.id + 1), 19, 0.5);
  ctx.restore();

  if (!opts.noTag) drawNameTag(ctx, G, k);
}

export function drawNameTag(ctx, G, k) {
  const label = k.isPlayer ? '▼ YOU' : k.name;
  ctx.save();
  ctx.font = '900 14.5px "Trebuchet MS", Verdana, sans-serif';
  const w = ctx.measureText(label).width + 18;
  const x = k.x - w / 2, y = k.y - 54 - (k.id % 2) * 23;
  ctx.fillStyle = k.isPlayer ? 'rgba(255,183,3,0.95)' : 'rgba(16,22,34,0.78)';
  roundRect(ctx, x, y, w, 21, 10.5); ctx.fill();
  ctx.fillStyle = k.racer.kart;
  ctx.beginPath(); ctx.arc(x + 11, y + 10.5, 5, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = k.isPlayer ? '#40260a' : '#ffffff';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 20, y + 11);
  ctx.restore();
}

// Item icons, shared by the HUD slot, menu legend and results.
export function drawItemIcon(ctx, id, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 44, s / 44);
  if (id === 'tonic') {
    ctx.fillStyle = '#ffb703'; roundRect(ctx, -11, -18, 22, 36, 7); ctx.fill();
    ctx.fillStyle = '#e4572e'; ctx.fillRect(-6, -25, 12, 8);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(3, -13); ctx.lineTo(-7, 3); ctx.lineTo(0, 3); ctx.lineTo(-3, 14); ctx.lineTo(8, -3); ctx.lineTo(1, -3); ctx.closePath(); ctx.fill();
  } else if (id === 'acorn') {
    ctx.fillStyle = '#b5651d'; ctx.beginPath(); ctx.ellipse(0, 4, 14, 17, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#6e3f10'; ctx.beginPath(); ctx.ellipse(0, -9, 15, 9, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#3e8914'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, -16); ctx.quadraticCurveTo(6, -24, 13, -22); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(-5, 2, 4, 8, 0.3, 0, 7); ctx.fill();
  } else if (id === 'honey') {
    ctx.fillStyle = '#f4a259'; ctx.beginPath(); ctx.ellipse(0, 6, 19, 13, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.ellipse(-5, 1, 10, 7, -0.3, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8a4b08'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(8, -18); ctx.lineTo(2, -2); ctx.stroke();
    ctx.fillStyle = '#ffb703'; ctx.beginPath(); ctx.arc(9, -19, 7, 0, 7); ctx.fill();
  } else if (id === 'lantern') {
    const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, 26);
    glow.addColorStop(0, 'rgba(190,240,255,0.9)'); glow.addColorStop(1, 'rgba(76,201,240,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 26, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd166'; roundRect(ctx, -12, -15, 24, 30, 7); ctx.fill();
    ctx.strokeStyle = '#8a4b08'; ctx.lineWidth = 3.4; roundRect(ctx, -12, -15, 24, 30, 7); ctx.stroke();
    ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8a4b08'; ctx.beginPath(); ctx.arc(0, -19, 6, Math.PI, 0); ctx.stroke();
  } else if (id === 'crown') {
    ctx.fillStyle = '#ffd166'; ctx.strokeStyle = '#b97d10'; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-19, 13); ctx.lineTo(-15, -13); ctx.lineTo(-6, 0); ctx.lineTo(0, -18);
    ctx.lineTo(7, 0); ctx.lineTo(15, -13); ctx.lineTo(19, 13); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f72585';
    for (const [gx, gy] of [[-11, 6], [0, 3], [11, 6]]) { ctx.beginPath(); ctx.arc(gx, gy, 4, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#4cc9f0'; ctx.beginPath(); ctx.arc(0, -18, 4.4, 0, 7); ctx.fill();
  } else { // empty slot ghost
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3; ctx.setLineDash([6, 6]);
    roundRect(ctx, -16, -16, 32, 32, 9); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.font = '900 24px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, 1);
  }
  ctx.restore();
}
