// Particles and floating labels: drift smoke, boost flames, spin stars,
// splash, confetti and pickup sparkles. All canvas shapes, no images.
export function spawnFx(G, p) { if (G.fx.length < 900) G.fx.push(p); }

export function smoke(G, x, y, n = 2, tint = 'rgba(235,235,235,') {
  for (let i = 0; i < n; i++) spawnFx(G, {
    kind: 'puff', x: x + (Math.random() - 0.5) * 14, y: y + (Math.random() - 0.5) * 14,
    vx: (Math.random() - 0.5) * 40, vy: -18 - Math.random() * 30,
    r: 6 + Math.random() * 7, life: 0, ttl: 0.55 + Math.random() * 0.4, tint,
  });
}
export function flames(G, kart) {
  const bx = kart.x - Math.cos(kart.ang) * 24, by = kart.y - Math.sin(kart.ang) * 24;
  for (const side of [-9, 9]) {
    const px = bx + Math.cos(kart.ang + Math.PI / 2) * side, py = by + Math.sin(kart.ang + Math.PI / 2) * side;
    spawnFx(G, {
      kind: 'flame', x: px, y: py,
      vx: -Math.cos(kart.ang) * (150 + Math.random() * 120) + (Math.random() - 0.5) * 40,
      vy: -Math.sin(kart.ang) * (150 + Math.random() * 120) + (Math.random() - 0.5) * 40,
      r: 5 + Math.random() * 6, life: 0, ttl: 0.22 + Math.random() * 0.16,
      tint: Math.random() < 0.4 ? '#ffd166' : Math.random() < 0.5 ? '#ff8c42' : '#4cc9f0',
    });
  }
}
export function sparkles(G, x, y, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 130;
    spawnFx(G, { kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
      r: 2.5 + Math.random() * 3, life: 0, ttl: 0.45 + Math.random() * 0.35, tint: color });
  }
}
export function splash(G, x, y) {
  for (let i = 0; i < 3; i++) spawnFx(G, {
    kind: 'drop', x: x + (Math.random() - 0.5) * 22, y: y + (Math.random() - 0.5) * 22,
    vx: (Math.random() - 0.5) * 90, vy: -70 - Math.random() * 80,
    r: 2.5 + Math.random() * 3, life: 0, ttl: 0.4, tint: '#bfe9ff',
  });
}
export function confettiBurst(G, cx, cy, n = 160) {
  const cols = ['#ffd166', '#ef476f', '#06d6a0', '#4cc9f0', '#c77dff', '#ff8fa3'];
  for (let i = 0; i < n; i++) spawnFx(G, {
    kind: 'confetti', x: cx + (Math.random() - 0.5) * 900, y: cy - 320 - Math.random() * 160,
    vx: (Math.random() - 0.5) * 60, vy: 60 + Math.random() * 120,
    r: 4 + Math.random() * 5, life: 0, ttl: 2.6 + Math.random() * 1.6,
    tint: cols[i % cols.length], rot: Math.random() * 9, vr: (Math.random() - 0.5) * 12,
  });
}
export function floater(G, x, y, text, color = '#ffffff', size = 21) {
  G.floaters.push({ x, y, text, color, size, life: 0, ttl: 1.25 });
  if (G.floaters.length > 14) G.floaters.shift();
}

export function updateFx(G, dt) {
  for (const p of G.fx) {
    p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'puff') { p.r += 26 * dt; p.vx *= 0.94; p.vy *= 0.94; }
    if (p.kind === 'drop') p.vy += 520 * dt;
    if (p.kind === 'confetti') { p.rot += p.vr * dt; p.x += Math.sin((p.life + p.rot) * 5) * 34 * dt; }
    if (p.kind === 'spark') { p.vy += 160 * dt; }
  }
  G.fx = G.fx.filter((p) => p.life < p.ttl);
  for (const f of G.floaters) { f.life += dt; f.y -= 44 * dt; }
  G.floaters = G.floaters.filter((f) => f.life < f.ttl);
}

export function drawFx(ctx, G) {
  for (const p of G.fx) {
    const t = 1 - p.life / p.ttl;
    if (p.kind === 'puff') {
      ctx.fillStyle = p.tint + (0.42 * t).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
    } else if (p.kind === 'flame') {
      ctx.globalAlpha = 0.85 * t; ctx.fillStyle = p.tint;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.5 + t * 0.7), 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    } else if (p.kind === 'confetti') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, t * 2); ctx.fillStyle = p.tint;
      ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore(); ctx.globalAlpha = 1;
    } else {
      ctx.globalAlpha = t; ctx.fillStyle = p.tint;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    }
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of G.floaters) {
    const t = 1 - f.life / f.ttl;
    ctx.globalAlpha = Math.min(1, t * 2.4);
    ctx.font = `900 ${f.size}px "Trebuchet MS", Verdana, sans-serif`;
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(20,26,38,0.85)';
    ctx.strokeText(f.text, f.x, f.y); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
    ctx.globalAlpha = 1;
  }
}

// Orbiting stars over a spun kart.
export function drawSpinStars(ctx, kart, t) {
  for (let i = 0; i < 5; i++) {
    const a = t * 6 + (i / 5) * Math.PI * 2;
    const x = kart.x + Math.cos(a) * 26, y = kart.y - 30 + Math.sin(a) * 8;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = '#ffd166'; ctx.strokeStyle = '#b97d10'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let s = 0; s < 10; s++) {
      const r = s % 2 ? 4 : 9, aa = (s / 10) * Math.PI * 2;
      s ? ctx.lineTo(Math.cos(aa) * r, Math.sin(aa) * r) : ctx.moveTo(Math.cos(aa) * r, Math.sin(aa) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
}
