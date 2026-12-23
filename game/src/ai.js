// AI rivals: steer to a lookahead point on the centreline with a personal
// lateral line, brake for curvature, drift through fast bends, take the
// dirt shortcut (some of them), dodge honey slicks, fire items, and rubber-
// band gently so the pack stays a race instead of a procession.
import { clamp, angWrap } from './config.js';
import { forwardSpeed } from './karts.js';

export function aiControl(G, k, dt) {
  const ctl = { steer: 0, gas: true, brake: false, drift: false, item: false };
  if (k.finished) { ctl.gas = false; ctl.brake = forwardSpeed(k) > 40; return ctl; }
  const track = G.track, N = track.N;
  const speed = Math.abs(forwardSpeed(k));
  const look = 9 + speed * 0.045;                       // samples ahead
  // Personal racing line that wanders slowly; apex-seeking via curvature.
  let lat = Math.sin(G.t * 0.22 + k.ai.latSeed) * 30;
  const ahead = track.at(k.idx + look, 0);
  lat += clamp(-ahead.curv * 2600, -34, 34);

  // Shortcut: committed drivers aim down the dirt cut when it approaches.
  const s = track.shortcut;
  const distToCut = ((s.ia - k.idx) % N + N) % N;
  const inCutZone = distToCut < 26 || (k.idx > s.ia && ((k.idx - s.ia) % N + N) % N < ((s.ib - s.ia) % N + N) % N);
  let tx, ty;
  if (k.ai.shortcut && inCutZone && !G.timeTrial) {
    // Aim at a point 38% down the cut, then at its exit.
    const onCut = track.onShortcut(k.x, k.y);
    const t = onCut ? 0.92 : 0.34;
    tx = s.ax + (s.bx - s.ax) * t; ty = s.ay + (s.by - s.ay) * t;
  } else {
    const p = track.at(k.idx + look, lat); tx = p.x; ty = p.y;
  }
  // Dodge honey just ahead.
  for (const slick of G.slicks) {
    const dx = slick.x - k.x, dy = slick.y - k.y;
    if (dx * dx + dy * dy < 130 * 130) {
      const side = Math.sign((tx - k.x) * dy - (ty - k.y) * dx) || 1;
      tx += -dy * 0.55 * side; ty += dx * 0.55 * side;
    }
  }
  const want = Math.atan2(ty - k.y, tx - k.x);
  const diff = angWrap(want - k.ang);
  ctl.steer = clamp(diff * 2.4, -1, 1);

  // Corner speed from curvature ahead; brake or lift when too hot.
  const curv = Math.abs(ahead.curv);
  let targetSpeed = curv > 0.0016 ? clamp(1.65 / Math.sqrt(curv) * 9.2, 215, 460) : 470;
  // Rubber band: trailing AI finds a little pace, leaders ease a touch.
  const player = G.karts[0];
  if (!k.isPlayer && !G.timeTrial) {
    const gapSamples = player.prog - k.prog;            // >0 means AI behind
    targetSpeed *= 1 + clamp(gapSamples / 320, -1, 1) * G.diff.rubber;
  }
  if (speed > targetSpeed + 46 && Math.abs(diff) > 0.32) { ctl.gas = false; ctl.brake = true; }
  else if (speed > targetSpeed + 90) ctl.gas = false;
  // Drift fast bends for the boost, like a player would.
  ctl.drift = curv > 0.0026 && speed > 300 && Math.abs(diff) > 0.24;
  if (k.drift.on && k.drift.charge > 0.95) ctl.drift = false; // release for boost

  // Item use: hold briefly, fire when it makes sense.
  if (k.item && k.rouletteT <= 0) {
    k.ai.itemTimer -= dt;
    const aheadGap = Math.min(...G.karts.filter((o) => o !== k).map((o) => o.prog - k.prog).filter((g) => g > 0).concat([999]));
    const behindGap = Math.min(...G.karts.filter((o) => o !== k).map((o) => k.prog - o.prog).filter((g) => g > 0).concat([999]));
    const wantUse =
      k.item === 'tonic' ? curv < 0.0018 :
      k.item === 'acorn' ? aheadGap < 26 :
      k.item === 'honey' ? behindGap < 30 :
      k.item === 'lantern' ? aheadGap < 90 :
      k.item === 'crown' ? true : false;
    if (k.ai.itemTimer <= 0 && (wantUse || k.ai.itemTimer < -6)) {
      ctl.item = true;
      k.ai.itemTimer = 2.5 + Math.random() * 4.5 / Math.max(0.3, k.racer.aggro);
    }
  }
  return ctl;
}
