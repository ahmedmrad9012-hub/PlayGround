// Hero sprite animation, particles, floating score text, speed streaks and screen tints.
import { POWER_INFO } from './classes.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, t) => a + (b - a) * t;

function hexA(hex, a) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function rr(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

const INVULN_COLOR = {
  revive: '#8df2b0',
  feign: '#d1a8f2',
  armor: '#ffd27a',
  hover: '#52c7ff',
  invuln: '#fff0d0',
};

function auraFor(hero) {
  const pu = hero.powerups || {};
  if (hero.dead) return null;
  if (pu.uber > 0) return { color: POWER_INFO.uber.color, kind: 'uber' };
  if (hero.invuln > 0) return { color: INVULN_COLOR[hero.invulnKind] || INVULN_COLOR.invuln, kind: hero.invulnKind || 'invuln' };
  if (pu.jetpack > 0) return { color: POWER_INFO.jetpack.color, kind: 'jetpack' };
  if (pu.hoverboard > 0) return { color: POWER_INFO.hoverboard.color, kind: 'hoverboard' };
  if (pu.multiplier > 0) return { color: POWER_INFO.multiplier.color, kind: 'multiplier' };
  if (pu.sneakers > 0) return { color: POWER_INFO.sneakers.color, kind: 'sneakers' };
  if (pu.magnet > 0) return { color: POWER_INFO.magnet.color, kind: 'magnet' };
  if (pu.crit > 0) return { color: POWER_INFO.crit.color, kind: 'crit' };
  if (pu.bonk > 0) return { color: POWER_INFO.bonk.color, kind: 'bonk' };
  return null;
}

function addParticle(r, p) {
  if (r.particles.length > 280) r.particles.shift();
  r.particles.push({
    kind: 'spark', x: 0, y: 0, vx: 0, vy: 0, gravity: 0, drag: 0.6,
    life: 0.5, maxLife: 0.5, size: 3, color: '#ffd45a', alpha: 1, rot: 0, vr: 0, len: 1, ...p,
    maxLife: p.life || 0.5,
  });
}

function addFloat(r, text, x, y, color = '#ffe27a', scale = 1) {
  const base = clamp(r.H * 0.031, 18, 32);
  r.floats.push({ text, x, y, vy: -64, life: 1.05, maxLife: 1.05, color, size: base * scale });
  if (r.floats.length > 16) r.floats.shift();
}

// ---------- Event -> effects ----------
export function emitEffect(r, evt, game) {
  const ctx = r.ctx;
  void ctx;
  const p = game.player;
  const S = (x, y, z) => r.proj(x, y, z);
  switch (evt.type) {
    case 'jump': {
      const f = S(p.x, 0.03, 0.06);
      if (!f.vis) break;
      for (let i = 0; i < 4; i++) addParticle(r, {
        kind: 'dust', x: f.x + rnd(-18, 18), y: f.y - rnd(0, 8), vx: rnd(-70, 70), vy: rnd(-45, 5),
        gravity: -20, life: rnd(0.32, 0.5), size: rnd(3, 5.5) * f.s / 120, color: 'rgba(228,200,164,0.6)',
      });
      break;
    }
    case 'doubleJump': {
      const f = S(p.x, p.y, 0);
      addParticle(r, { kind: 'ring', x: f.x, y: f.y - 0.4 * f.s, size: 0.75 * f.s, life: 0.32, vx: 0, vy: 0, color: '#9fe9ff', alpha: 0.85 });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        addParticle(r, { kind: 'spark', x: f.x + Math.cos(a) * 0.25 * f.s, y: f.y - 0.45 * f.s + Math.sin(a) * 0.2 * f.s, vx: Math.cos(a) * 180, vy: Math.sin(a) * 130 + 60, gravity: 280, life: 0.38, size: 3, color: '#bdf1ff', len: 13 });
      }
      break;
    }
    case 'land': {
      const f = S(p.x, 0.03, 0.04);
      if (!f.vis) break;
      const maxDust = p.cls && p.cls.id === 'heavy' ? 11 : 8;
      const n = Math.min(maxDust, 3 + Math.floor(evt.impact * 0.45) + (p.cls && p.cls.id === 'heavy' ? 2 : 0));
      for (let i = 0; i < n; i++) addParticle(r, {
        kind: 'dust', x: f.x + rnd(-32, 32), y: f.y - rnd(0, 8), vx: rnd(-120, 120), vy: rnd(-65, -8),
        gravity: -18, life: rnd(0.3, 0.55), size: rnd(3.5, 6.5) * f.s / 120, color: 'rgba(230,204,170,0.62)',
      });
      if (p.cls && p.cls.id === 'heavy' && evt.impact > 6.5) r.shake = Math.max(r.shake, 4.5);
      break;
    }
    case 'slide': {
      const f = S(p.x, 0.03, 0.1);
      if (!f.vis) break;
      for (let i = 0; i < 5; i++) addParticle(r, {
        kind: 'dust', x: f.x + rnd(-25, 25), y: f.y - rnd(0, 6), vx: rnd(-150, 150), vy: rnd(-70, -10),
        gravity: -15, life: rnd(0.3, 0.5), size: rnd(3, 6) * f.s / 120, color: 'rgba(228,196,160,0.6)',
      });
      for (let i = 0; i < 5; i++) addParticle(r, {
        kind: 'spark', x: f.x + rnd(-24, 24), y: f.y - rnd(0, 6), vx: rnd(-220, 220), vy: rnd(-180, -50),
        gravity: 700, life: rnd(0.2, 0.36), size: 2.2, color: i % 2 ? '#ffc44d' : '#fff0c0', len: 9,
      });
      break;
    }
    case 'scrap': {
      const q = S(evt.x, evt.y, evt.z);
      if (q.vis) {
        const n = evt.value > 1 ? 8 : 4;
        for (let i = 0; i < n; i++) {
          const a = rnd(0, TAU);
          addParticle(r, {
            kind: 'spark', x: q.x, y: q.y, vx: Math.cos(a) * rnd(50, 190), vy: Math.sin(a) * rnd(50, 170) - 40,
            gravity: 460, drag: 1.4, life: rnd(0.22, 0.42), size: rnd(1.8, 3.4), color: i % 3 === 0 ? '#fff6c8' : '#ffcc45', len: 9,
          });
        }
        if (evt.value > 1) addFloat(r, '+2', q.x, q.y - 14, '#ffe27a', 0.82);
        else if (evt.heat === 5 && evt.streak % 12 === 0) addFloat(r, 'SCRAP!', q.x, q.y - 14, '#ffd257', 0.8);
      }
      break;
    }
    case 'power': {
      const q = S(evt.x, evt.y, evt.z);
      const info = POWER_INFO[evt.power];
      if (q.vis) {
        addParticle(r, { kind: 'ring', x: q.x, y: q.y, size: 1.8 * q.s, life: 0.42, vx: 0, vy: 0, color: info.color, alpha: 0.9 });
        for (let i = 0; i < 22; i++) {
          const a = rnd(0, TAU);
          addParticle(r, {
            kind: 'spark', x: q.x, y: q.y, vx: Math.cos(a) * rnd(80, 380), vy: Math.sin(a) * rnd(80, 330) - 30,
            gravity: 320, drag: 1.2, life: rnd(0.35, 0.7), size: rnd(2, 4.2), color: i % 3 === 0 ? '#fff8e8' : info.color, len: 14,
          });
        }
        addFloat(r, info.label, q.x, q.y - q.s * 0.45, info.color, 1.16);
      }
      r.flash = Math.max(r.flash, 0.12);
      break;
    }
    case 'heatUp': {
      const f = S(p.x, 0.05, 0);
      addParticle(r, { kind: 'ring', x: f.x, y: f.y - 45, size: 130 + evt.heat * 22, life: 0.45, vx: 0, vy: 0, color: '#ffd257', alpha: 0.85 });
      break;
    }
    case 'smash': {
      const q = S(evt.x, evt.otype === 'train' || evt.otype === 'oncoming' ? 1.15 : 0.55, evt.z);
      suchBurst(r, q, evt.big ? 34 : 22, evt.big);
      addFloat(r, `+${evt.points}`, q.x, q.y - r.screenUnit(q) * 0.6, '#ffe27a', evt.big ? 1.25 : 1);
      r.shake = Math.max(r.shake, evt.big ? 12 : 7);
      r.flash = Math.max(r.flash, evt.big ? 0.22 : 0.14);
      break;
    }
    case 'nearMiss': {
      const side = evt.x >= p.x ? 1 : -1;
      const q = S(p.x + side * 0.55, 1.4, 0.25);
      if (q.vis) addFloat(r, `CLOSE CALL +${evt.points}`, q.x, q.y, '#9fe9ff', 0.72);
      break;
    }
    case 'hoverSave': {
      const f = S(p.x, 0.04, 0);
      addParticle(r, { kind: 'ring', x: f.x, y: f.y - 70, size: 190, life: 0.56, vx: 0, vy: 0, color: INVULN_COLOR.hover, alpha: 0.95 });
      addFloat(r, 'HOVERBOARD SAVE!', f.x, f.y - 110, INVULN_COLOR.hover, 0.96);
      for (let i = 0; i < 14; i++) {
        const a = rnd(0, TAU);
        addParticle(r, { kind: 'spark', x: f.x + Math.cos(a) * 30, y: f.y - 70 + Math.sin(a) * 30, vx: Math.cos(a) * rnd(90, 260), vy: Math.sin(a) * rnd(90, 260), gravity: 120, life: rnd(0.35, 0.6), size: 3, color: INVULN_COLOR.hover, len: 12 });
      }
      r.shake = Math.max(r.shake, 6);
      r.flash = Math.max(r.flash, 0.1);
      break;
    }
    case 'armor':
    case 'feign':
    case 'revive': {
      const f = S(p.x, 0.04, 0);
      const color = INVULN_COLOR[evt.type] || '#ffd27a';
      const labels = { armor: 'ARMOR HELD!', feign: 'DEAD RINGER!', revive: 'SECOND WIND!' };
      addParticle(r, { kind: 'ring', x: f.x, y: f.y - 70, size: 175, life: 0.56, vx: 0, vy: 0, color, alpha: 0.95 });
      addFloat(r, labels[evt.type], f.x, f.y - 110, color, 1.02);
      for (let i = 0; i < 14; i++) {
        const a = rnd(0, TAU);
        addParticle(r, { kind: 'spark', x: f.x + Math.cos(a) * 30, y: f.y - 70 + Math.sin(a) * 30, vx: Math.cos(a) * rnd(90, 260), vy: Math.sin(a) * rnd(90, 260), gravity: 120, life: rnd(0.35, 0.6), size: 3, color, len: 12 });
      }
      r.shake = Math.max(r.shake, 6);
      r.flash = Math.max(r.flash, 0.1);
      break;
    }
    case 'crash': {
      const q = S(lerp(p.x, evt.x != null ? evt.x : p.x, 0.35), 0.8, 0.4);
      suchBurst(r, q, 38, true);
      addParticle(r, { kind: 'ring', x: q.x, y: q.y, size: 260, life: 0.55, vx: 0, vy: 0, color: '#ffd9a0', alpha: 0.9 });
      r.shake = 17;
      r.flash = 0.48;
      break;
    }
    default:
      break;
  }
}

function suchBurst(r, q, count, big) {
  if (!q.vis) return;
  const palette = ['#ffd257', '#ff9e2c', '#ff6a3d', '#fff1c8', '#b9c1cc'];
  addParticle(r, { kind: 'ring', x: q.x, y: q.y, size: 150, life: 0.36, vx: 0, vy: 0, color: '#ffd27a', alpha: 0.8 });
  for (let i = 0; i < count; i++) {
    const a = rnd(0, TAU);
    addParticle(r, {
      kind: 'spark', x: q.x + rnd(-10, 10), y: q.y + rnd(-10, 10), vx: Math.cos(a) * rnd(80, 430) * (big ? 1.25 : 1), vy: Math.sin(a) * rnd(70, 380) - 70,
      gravity: 720, drag: 0.9, life: rnd(0.32, 0.72), size: rnd(2.2, 4.6), color: palette[i % palette.length], len: 15,
    });
  }
  for (let i = 0; i < (big ? 10 : 5); i++) {
    addParticle(r, {
      kind: 'chunk', x: q.x + rnd(-18, 18), y: q.y + rnd(-18, 10), vx: rnd(-250, 250), vy: rnd(-330, -60),
      gravity: 900, life: rnd(0.45, 0.82), size: rnd(5, 11), color: i % 2 ? '#7a4a2c' : '#b98354', rot: rnd(0, TAU), vr: rnd(-9, 9),
    });
  }
  for (let i = 0; i < (big ? 9 : 5); i++) {
    addParticle(r, {
      kind: 'smoke', x: q.x + rnd(-35, 35), y: q.y + rnd(-25, 25), vx: rnd(-70, 70), vy: rnd(-100, -25),
      gravity: -30, drag: 1.1, life: rnd(0.5, 0.95), size: rnd(16, 34), color: i % 2 ? 'rgba(72,66,72,0.42)' : 'rgba(110,96,92,0.38)',
    });
  }
}

// ---------- Per-frame updates ----------
export function updateEffects(r, dt, frozen) {
  if (frozen) return;
  dt = Math.min(dt, 0.05);
  r.time += dt;
  const ps = r.particles;
  let write = 0;
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i];
    p.life -= dt;
    if (p.life <= 0) continue;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.gravity || 0) * dt;
    if (p.drag) {
      const d = Math.max(0, 1 - p.drag * dt);
      p.vx *= d;
      p.vy *= d * 0.995;
    }
    p.rot += (p.vr || 0) * dt;
    ps[write++] = p;
  }
  ps.length = write;
  const fs = r.floats;
  write = 0;
  for (let i = 0; i < fs.length; i++) {
    const f = fs[i];
    f.life -= dt;
    if (f.life <= 0) continue;
    f.y += f.vy * dt;
    f.vy *= Math.max(0, 1 - 1.6 * dt);
    fs[write++] = f;
  }
  fs.length = write;
  r.shake = Math.max(0, r.shake - dt * (24 + r.shake * 5));
  r.flash = Math.max(0, r.flash - dt * 1.9);
}

export function drawParticles(r) {
  const ctx = r.ctx;
  const ps = r.particles;
  if (!ps.length) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i];
    const a = clamp(p.life / p.maxLife, 0, 1);
    if (p.kind === 'ring') {
      const t = 1 - a;
      ctx.globalAlpha = a * (p.alpha || 0.8);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.5, p.size * 0.07 * a + 1);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size * (0.25 + t * 0.75), p.size * (0.25 + t * 0.75) * 0.72, 0, 0, TAU);
      ctx.stroke();
    } else if (p.kind === 'spark') {
      ctx.globalAlpha = Math.min(1, a * 1.5) * (p.alpha || 1);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1, p.size * (0.45 + a * 0.6));
      const k = 0.03;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * k, p.y - p.vy * k + 1);
      ctx.stroke();
    } else if (p.kind === 'dust') {
      ctx.globalAlpha = a * (p.alpha || 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 + (1 - a) * 1.1), 0, TAU);
      ctx.fill();
    } else if (p.kind === 'smoke') {
      ctx.globalAlpha = a * 0.85;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 + (1 - a) * 0.8), 0, TAU);
      ctx.fill();
    } else if (p.kind === 'chunk') {
      ctx.globalAlpha = Math.min(1, a * 1.8);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * 0.5, -p.size * 0.36, p.size, p.size * 0.72);
      ctx.restore();
    }
  }
  ctx.restore();
}

export function drawFloats(r) {
  const ctx = r.ctx;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (const f of r.floats) {
    const age = f.maxLife - f.life;
    const a = clamp(f.life / 0.34, 0, 1);
    const pop = age < 0.14 ? 1 + (1 - age / 0.14) * 0.32 : 1;
    ctx.globalAlpha = a;
    ctx.font = `400 ${f.size * pop}px Anton, Impact, sans-serif`;
    ctx.lineWidth = Math.max(3, f.size * 0.18);
    ctx.strokeStyle = 'rgba(12,10,15,0.88)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.restore();
}

const SPEED_LINES = Array.from({ length: 26 }, (_, i) => {
  const sd = Math.abs((Math.sin(i * 91.7) * 43758.5) % 1);
  const ang = (i / 26) * TAU + (sd - 0.5) * 0.25;
  return { sd, cos: Math.cos(ang), sin: Math.sin(ang) * 0.74, phOff: sd * 7, speed: 1.7 + sd };
});

export function drawSpeedLines(r, intensity) {
  if (intensity <= 0.02) return;
  const ctx = r.ctx, W = r.W, H = r.H;
  const cx = W / 2, cy = r.horizon + (r.groundY - r.horizon) * 0.46;
  const diag = Math.hypot(W, H);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#fff4dc';
  ctx.lineWidth = Math.max(1, H * 0.0026);
  for (let i = 0; i < SPEED_LINES.length; i++) {
    const ln = SPEED_LINES[i];
    const ph = (r.time * ln.speed + ln.phOff) % 1;
    const r0 = diag * (0.34 + ph * 0.46);
    const len = diag * (0.045 + ln.sd * 0.05) * intensity;
    ctx.globalAlpha = (0.16 + ln.sd * 0.3) * intensity * (0.35 + ph * 0.65);
    ctx.beginPath();
    ctx.moveTo(cx + ln.cos * r0, cy + ln.sin * r0);
    ctx.lineTo(cx + ln.cos * (r0 + len), cy + ln.sin * (r0 + len));
    ctx.stroke();
  }
  ctx.restore();
}

function screenGrads(r) {
  const key = `${r.W}x${r.H}`;
  if (r._screenGrads && r._screenGrads.key === key) return r._screenGrads;
  const ctx = r.ctx, W = r.W, H = r.H;
  let top = ctx.createLinearGradient(0, 0, 0, H * 0.19);
  top.addColorStop(0, 'rgba(5,9,15,0.62)');
  top.addColorStop(1, 'rgba(5,9,15,0)');
  let bottom = ctx.createLinearGradient(0, H * 0.78, 0, H);
  bottom.addColorStop(0, 'rgba(5,8,13,0)');
  bottom.addColorStop(1, 'rgba(5,8,13,0.5)');
  const cache = { key, top, bottom, tints: new Map() };
  r._screenGrads = cache;
  return cache;
}

function tintGrad(r, color) {
  const cache = screenGrads(r);
  let g = cache.tints.get(color);
  if (g) return g;
  const ctx = r.ctx, W = r.W, H = r.H;
  g = ctx.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.32, W / 2, H * 0.55, Math.max(W, H) * 0.74);
  g.addColorStop(0, hexA(color, 0));
  g.addColorStop(0.72, hexA(color, 0.05));
  g.addColorStop(1, hexA(color, 0.26));
  cache.tints.set(color, g);
  return g;
}

export function drawScreenFx(r, game, state) {
  const ctx = r.ctx, W = r.W, H = r.H;
  const sg = screenGrads(r);
  if (state !== 'menu') {
    // Darken the very top and bottom for HUD and control legibility.
    ctx.fillStyle = sg.top;
    ctx.fillRect(0, 0, W, H * 0.19);
    ctx.fillStyle = sg.bottom;
    ctx.fillRect(0, H * 0.78, W, H * 0.22);
  }
  if (state === 'playing' || state === 'paused') {
    const pu = game.powerups;
    let color = null, pulse = 0.8 + 0.2 * Math.sin(r.time * 7);
    if (pu.uber > 0) {
      color = POWER_INFO.uber.color;
      pulse = 0.72 + 0.3 * Math.abs(Math.sin(r.time * 8.5));
    } else if (pu.jetpack > 0) color = POWER_INFO.jetpack.color;
    else if (pu.crit > 0) color = POWER_INFO.crit.color;
    else if (pu.bonk > 0) color = POWER_INFO.bonk.color;
    else if (pu.multiplier > 0) color = POWER_INFO.multiplier.color;
    else if (pu.magnet > 0) color = POWER_INFO.magnet.color;
    else if (game.player.invuln > 0) color = INVULN_COLOR[game.player.invulnKind] || '#fff0d0';
    if (color) {
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = tintGrad(r, color);
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }
  if (r.flash > 0.01) {
    ctx.fillStyle = `rgba(255,236,208,${Math.min(0.6, r.flash).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }
}

// ---------- Running dust & power-up trails ----------
export function spawnRunDust(r, hero, dt, state) {
  if (hero.dead) return;
  r.dustTimer -= dt;
  if (r.dustTimer > 0) return;
  const pu = hero.powerups || {};
  const S = (x, y, z) => r.proj(x, y, z);
  if (hero.sliding > 0) {
    r.dustTimer = 0.026;
    const f = S(hero.x, 0.04, 0.1);
    if (f.vis) {
      addParticle(r, { kind: 'dust', x: f.x + rnd(-26, 26), y: f.y - rnd(0, 8), vx: rnd(-160, 160), vy: rnd(-75, -8), gravity: -16, life: rnd(0.3, 0.55), size: rnd(3.5, 6.5) * f.s / 120, color: 'rgba(228,198,162,0.58)' });
      if (Math.random() < 0.8) addParticle(r, { kind: 'spark', x: f.x + rnd(-24, 24), y: f.y - rnd(0, 5), vx: rnd(-260, 260), vy: rnd(-190, -40), gravity: 760, life: rnd(0.18, 0.34), size: 2.2, color: Math.random() < 0.5 ? '#ffc44d' : '#ffe6a8', len: 10 });
    }
    return;
  }
  if (pu.jetpack > 0) {
    r.dustTimer = 0.02;
    const b = S(hero.x + rnd(-0.22, 0.22), hero.y - 0.08, -0.12);
    if (b.vis) {
      addParticle(r, { kind: 'spark', x: b.x, y: b.y, vx: rnd(-45, 45), vy: rnd(180, 320), gravity: 80, drag: 0.9, life: rnd(0.16, 0.3), size: rnd(2.6, 4.4), color: Math.random() < 0.45 ? '#fff0b0' : POWER_INFO.jetpack.color, len: 16 });
      if (Math.random() < 0.3) addParticle(r, { kind: 'smoke', x: b.x, y: b.y, vx: rnd(-20, 20), vy: rnd(60, 130), gravity: -20, drag: 1.2, life: rnd(0.3, 0.5), size: rnd(7, 13), color: 'rgba(120,104,96,0.22)' });
    }
    return;
  }
  if (pu.hoverboard > 0) {
    r.dustTimer = 0.03;
    const b = S(hero.x + rnd(-0.32, 0.32), 0.08, -0.12);
    if (b.vis) addParticle(r, { kind: 'spark', x: b.x, y: b.y, vx: rnd(-60, 60), vy: rnd(30, 130), gravity: 40, drag: 0.8, life: rnd(0.24, 0.42), size: rnd(2.2, 4), color: Math.random() < 0.5 ? POWER_INFO.hoverboard.color : '#d9f4ff', len: 13 });
  }
  if (pu.magnet > 0 && Math.random() < 0.4) {
    const a = rnd(0, TAU);
    const b = S(hero.x + Math.cos(a) * rnd(0.4, 1.1), hero.y + 0.55 + Math.sin(a) * 0.45, -0.05);
    if (b.vis) addParticle(r, { kind: 'spark', x: b.x, y: b.y, vx: -Math.cos(a) * 130, vy: -Math.sin(a) * 80, gravity: 0, drag: 1.5, life: 0.24, size: 2.4, color: POWER_INFO.magnet.color, len: 11 });
  }
  if (pu.uber > 0) {
    r.dustTimer = 0.034;
    const b = S(hero.x + rnd(-0.3, 0.3), hero.y + rnd(0.3, 1.2), -0.12);
    if (b.vis) addParticle(r, { kind: 'spark', x: b.x, y: b.y, vx: rnd(-90, 90), vy: rnd(40, 120), gravity: 260, drag: 0.8, life: rnd(0.28, 0.5), size: rnd(2.4, 4.4), color: Math.random() < 0.5 ? POWER_INFO.uber.color : '#fff0d8', len: 14 });
  } else if (pu.bonk > 0) {
    r.dustTimer = 0.026;
    const b = S(hero.x - hero.lean * 0.3, hero.y + rnd(0.25, 1.1), -0.14);
    if (b.vis) addParticle(r, { kind: 'spark', x: b.x + rnd(-22, 22), y: b.y, vx: rnd(-70, 70), vy: rnd(80, 180), gravity: 80, drag: 0.5, life: rnd(0.22, 0.4), size: rnd(2.2, 4), color: Math.random() < 0.55 ? POWER_INFO.bonk.color : '#e9fbff', len: 16 });
  } else if (pu.crit > 0) {
    r.dustTimer = 0.042;
    const b = S(hero.x + rnd(-0.28, 0.28), hero.y + rnd(0.3, 1.25), -0.12);
    if (b.vis) addParticle(r, { kind: 'spark', x: b.x, y: b.y, vx: rnd(-55, 55), vy: rnd(50, 130), gravity: -40, drag: 0.8, life: rnd(0.3, 0.5), size: rnd(2.2, 4), color: Math.random() < 0.6 ? POWER_INFO.crit.color : '#ffe9b0', len: 12 });
  }
  const clsId = hero.cls && hero.cls.id;
  if (hero.grounded) {
    r.dustTimer = state === 'menu' ? 0.09 : (clsId === 'heavy' ? 0.09 : 0.07);
    const f = S(hero.x + rnd(-0.16, 0.16), 0.03, -0.12);
    if (f.vis) {
      addParticle(r, {
        kind: 'dust', x: f.x + rnd(-8, 8), y: f.y - rnd(0, 5), vx: rnd(-45, 45) - hero.lean * 140, vy: rnd(-42, -8),
        gravity: -16, drag: 0.8, life: rnd(0.34, 0.6),
        size: rnd(2.6, 5) * (clsId === 'heavy' ? 1.25 : 1) * f.s / 120, color: 'rgba(228,198,162,0.48)',
      });
      if (state !== 'menu' && clsId === 'pyro' && Math.random() < 0.42) {
        addParticle(r, { kind: 'spark', x: f.x + rnd(-14, 14), y: f.y - rnd(10, 34), vx: rnd(-35, 35), vy: rnd(-90, -30), gravity: -35, drag: 0.7, life: rnd(0.25, 0.5), size: rnd(2, 3.4), color: Math.random() < 0.5 ? '#ff9a3c' : '#ffd257', len: 8 });
      } else if (state !== 'menu' && clsId === 'engineer' && Math.random() < 0.22) {
        addParticle(r, { kind: 'spark', x: f.x + rnd(-18, 18), y: f.y - rnd(4, 16), vx: rnd(-70, 70), vy: rnd(-90, -30), gravity: 260, drag: 0.5, life: rnd(0.18, 0.32), size: 2.2, color: '#7cff6b', len: 9 });
      } else if (state !== 'menu' && clsId === 'medic' && Math.random() < 0.22) {
        addParticle(r, { kind: 'dust', x: f.x + rnd(-16, 16), y: f.y - rnd(6, 22), vx: rnd(-18, 18), vy: rnd(-40, -15), gravity: -10, drag: 0.6, life: rnd(0.3, 0.5), size: rnd(2, 3.4), color: 'rgba(240,231,213,0.45)' });
      }
    }
  } else {
    r.dustTimer = 0.06;
  }
}

// ---------- Hero sprite ----------
const CLASS_ANIM = {
  scout:    { bob: 0.055, rock: 0.060, squash: 0.030, stretch: 1.05, tread: 0.06, idle: 'bounce', idleAmp: 0.032, scale: 0.985 },
  soldier:  { bob: 0.043, rock: 0.036, squash: 0.016, stretch: 1.12, tread: 0.07, idle: 'sway',   idleAmp: 0.026, scale: 1.030 },
  pyro:     { bob: 0.047, rock: 0.052, squash: 0.022, stretch: 1.00, tread: 0.05, idle: 'twitch', idleAmp: 0.028, scale: 1.000 },
  demoman:  { bob: 0.048, rock: 0.070, squash: 0.022, stretch: 1.02, tread: 0.08, idle: 'sway',   idleAmp: 0.040, scale: 1.020 },
  heavy:    { bob: 0.050, rock: 0.030, squash: 0.032, stretch: 0.92, tread: 0.10, idle: 'stomp',  idleAmp: 0.020, scale: 1.045 },
  engineer: { bob: 0.038, rock: 0.034, squash: 0.020, stretch: 0.98, tread: 0.04, idle: 'bob',    idleAmp: 0.018, scale: 1.000 },
  medic:    { bob: 0.034, rock: 0.030, squash: 0.014, stretch: 1.07, tread: 0.04, idle: 'float',  idleAmp: 0.022, scale: 1.020 },
  sniper:   { bob: 0.028, rock: 0.026, squash: 0.010, stretch: 1.04, tread: 0.03, idle: 'sway',   idleAmp: 0.018, scale: 1.030 },
  spy:      { bob: 0.027, rock: 0.034, squash: 0.010, stretch: 1.02, tread: 0.03, idle: 'cloak',  idleAmp: 0.024, scale: 1.015 },
};
const DEFAULT_ANIM = CLASS_ANIM.scout;
const UBER_RED = '#ff2c1c';

export function getUberTint(r, id, img) {
  const cache = r._uberTints || (r._uberTints = new Map());
  const key = `${id}:${img.naturalWidth}x${img.naturalHeight}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  // Lay a dense red wash over the cutout while keeping some of the original shading.
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(255,40,24,0.74)';
  g.fillRect(0, 0, c.width, c.height);
  if (cache.size > 3) cache.clear();
  cache.set(key, c);
  return c;
}

export function drawHero(r, state, hero) {
  const ctx = r.ctx, t = r.time;
  const img = r.getPortrait(hero.cls.id);
  if (!img || !img.complete || !img.naturalWidth) return;
  const ground = r.proj(hero.x, 0.02, 0);
  if (!ground.vis) return;

  const clsId = hero.cls.id;
  const anim = CLASS_ANIM[clsId] || DEFAULT_ANIM;
  const pu = hero.powerups || {};
  const dead = !!hero.dead;
  const sliding = hero.sliding > 0 && !dead;
  const grounded = hero.grounded && !dead;
  const air = !hero.grounded && !dead;
  const jet = pu.jetpack > 0 && !dead;
  const hover = pu.hoverboard > 0 && !dead;
  const bonk = pu.bonk > 0 && !dead;
  const idle = state === 'menu';
  const aura = auraFor(hero);
  const isFeign = hero.invuln > 0 && hero.invulnKind === 'feign';

  // Crash tumble.
  let yWorld = hero.y, dxWorld = 0, rotCrash = 0, alpha = 1, pivotCenter = false;
  if (dead) {
    const ct = hero.crashT;
    yWorld = Math.max(0, 2.55 * ct - 3.2 * ct * ct) + hero.y * (1 - Math.min(1, ct * 2));
    rotCrash = -ct * 6.6;
    alpha = clamp(1.12 - ct * 0.8, 0.2, 1);
    dxWorld = -1 * ct * 0.55;
    pivotCenter = true;
  }
  const p = r.proj(hero.x + dxWorld, yWorld, 0);
  if (!p.vis) return;
  const s = p.s;
  const hpx = 1.58 * s;
  const wpx = hpx * (img.naturalWidth / img.naturalHeight);
  if (isFeign) alpha = Math.min(alpha, 0.6 + 0.1 * Math.sin(t * 11));
  else if (hero.invuln > 0 && !dead) alpha = 0.82 + 0.18 * Math.sin(t * 24);
  else if (idle && clsId === 'spy') alpha *= 0.84 + 0.1 * Math.sin(t * 2.6);

  // Ground shadow (gradient cached per size; alpha modulates height/opacity).
  const heightFactor = clamp(1 - yWorld * 0.22, 0.48, 1);
  const shR = wpx * (sliding ? 1.25 : 1.0) * 0.74 * heightFactor;
  ctx.save();
  ctx.translate(ground.x, ground.y);
  ctx.scale(1, 0.32);
  ctx.globalAlpha = heightFactor * alpha;
  ctx.fillStyle = shadowGrad(r, Math.round(shR * 2) / 2);
  ctx.beginPath();
  ctx.arc(0, 0, shR, 0, TAU);
  ctx.fill();
  ctx.restore();

  if (aura) {
    const pulse = 0.78 + 0.22 * Math.sin(t * (aura.kind === 'uber' ? 10 : 7.5));
    // Ground ring.
    ctx.save();
    ctx.translate(ground.x, ground.y);
    ctx.scale(1, 0.34);
    ctx.strokeStyle = hexA(aura.color, 0.65 * pulse);
    ctx.lineWidth = Math.max(2.5, hpx * 0.045);
    ctx.setLineDash([hpx * 0.3, hpx * 0.18]);
    ctx.lineDashOffset = -t * 110;
    ctx.beginPath();
    ctx.arc(0, 0, wpx * 0.95 + hpx * 0.08, 0, TAU);
    ctx.stroke();
    ctx.restore();
    // Body glow (cached gradient painted through a translate/scale so no
    // radial-gradient object is allocated every frame).
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cy = p.y - hpx * (sliding ? 0.28 : 0.5);
    ctx.translate(p.x, cy);
    ctx.scale(hpx * 0.86, hpx * 0.86);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = auraGrad(r, aura.color);
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.84, 1, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // Jetpack exhaust flames under the boots; Soldier gets a matching rocket-boot plume while ascending.
  const rocketBoots = clsId === 'soldier' && air && (hero.vy || 0) > 1.1;
  if ((jet || rocketBoots) && !sliding) {
    const scale = jet ? 1 : 0.55;
    const col = jet ? POWER_INFO.jetpack.color : '#ffb02e';
    const flick = 0.78 + 0.22 * Math.sin(t * (jet ? 43 : 36));
    const lift = 0.72 + clamp(hero.vy / 14, -0.18, 0.35);
    const baseY = p.y - hpx * 0.02;
    const len = hpx * 0.27 * scale * flick * lift;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const side of [-1, 1]) {
      const fx = p.x + side * wpx * 0.23;
      ctx.fillStyle = hexA(col, 0.86);
      ctx.beginPath();
      ctx.moveTo(fx - wpx * 0.095 * scale, baseY);
      ctx.lineTo(fx + wpx * 0.095 * scale, baseY);
      ctx.lineTo(fx + Math.sin(t * 31 + side) * wpx * 0.035, baseY + len);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,246,196,0.96)';
      ctx.beginPath();
      ctx.moveTo(fx - wpx * 0.042 * scale, baseY);
      ctx.lineTo(fx + wpx * 0.042 * scale, baseY);
      ctx.lineTo(fx, baseY + len * 0.62);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Hoverboard deck under the hero's feet.
  if (hover) {
    const wob = Math.sin(t * 8.5) * 0.045;
    ctx.save();
    ctx.translate(p.x, p.y + hpx * 0.025 + Math.sin(t * 9.5) * hpx * 0.006);
    ctx.rotate(wob);
    const bw = Math.max(wpx * 1.36, hpx * 0.78), bh = Math.max(4, hpx * 0.11);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = boardGlowGrad(r, POWER_INFO.hoverboard.color, bw);
    ctx.beginPath();
    ctx.ellipse(0, bh * 0.5, bw * 0.8, bh * 2.2, 0, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#1c4c72';
    rr(ctx, -bw / 2, -bh * 0.5, bw, bh, bh * 0.5);
    ctx.fill();
    ctx.fillStyle = POWER_INFO.hoverboard.color;
    rr(ctx, -bw * 0.36, -bh * 0.16, bw * 0.72, bh * 0.32, bh * 0.16);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(-bw * 0.42, -bh * 0.42, bw * 0.84, Math.max(1, bh * 0.14));
    ctx.restore();
  }

  // Pose offsets: distinct idle, run, air, slide, jetpack, hoverboard and bonk motion.
  let bob = 0, squash = 1, rock = 0, extraScaleX = 1, extraScaleY = 1;
  if (idle) {
    const amp = anim.idleAmp;
    if (anim.idle === 'bounce') {
      bob = -Math.abs(Math.sin(t * 5.2)) * hpx * amp;
      rock = Math.sin(t * 5.2) * 0.045;
      squash = 1 + Math.sin(t * 10.4) * 0.022;
    } else if (anim.idle === 'twitch') {
      bob = Math.sin(t * 4.1) * hpx * amp * 0.45;
      rock = Math.sin(t * 4.4) * 0.03 + Math.sin(t * 19.2) * 0.012;
      squash = 1 + Math.sin(t * 8.8) * 0.014;
    } else if (anim.idle === 'stomp') {
      bob = Math.sin(t * 2.7) * hpx * amp * 0.55;
      rock = Math.sin(t * 2.7) * 0.022;
      squash = 1 + Math.sin(t * 5.4) * 0.022;
    } else if (anim.idle === 'float') {
      bob = Math.sin(t * 2.35) * hpx * amp * 1.25;
      rock = Math.sin(t * 1.8) * 0.028;
      squash = 1 + Math.sin(t * 2.35 + 0.8) * 0.016;
    } else if (anim.idle === 'cloak') {
      bob = Math.sin(t * 1.7) * hpx * amp * 0.65;
      rock = Math.sin(t * 1.45) * 0.034;
      squash = 1 + Math.sin(t * 1.7) * 0.012;
    } else if (anim.idle === 'bob') {
      bob = -Math.abs(Math.sin(t * 4.4)) * hpx * amp * 0.85;
      rock = Math.sin(t * 2.8) * 0.026;
      squash = 1 + Math.sin(t * 8.8) * 0.014;
    } else {
      bob = Math.sin(t * 3.1) * hpx * amp * 0.45;
      rock = Math.sin(t * 2.15) * amp * 2.2;
      squash = 1 + Math.sin(t * 3.1 + 1) * 0.014;
    }
  } else if (grounded && !sliding) {
    const ph = hero.phase;
    bob = -Math.abs(Math.sin(ph)) * hpx * anim.bob;
    rock = Math.sin(ph) * anim.rock;
    squash = 1 + Math.sin(ph * 2) * anim.squash;
    // Heavy characters plant on the beat; lighter classes skim.
    if (clsId === 'heavy') bob += Math.max(0, Math.sin(ph * 2)) * hpx * 0.012;
  } else if (air && !sliding) {
    const vy = hero.vy || 0;
    bob = 0;
    squash = 1 + clamp(vy * 0.0038, -0.045, 0.07) * anim.stretch;
    rock = clamp(vy * 0.007, -0.09, 0.09) + hero.lean * 0.35;
  }

  if (jet && !sliding) {
    bob -= Math.abs(Math.sin(t * 18)) * hpx * 0.013;
    rock += Math.sin(t * 13) * 0.016;
  }
  if (hover && !sliding) {
    bob += Math.sin(t * 9) * hpx * 0.016;
    rock += Math.sin(t * 7.5) * 0.038;
  }
  if (bonk && !sliding) {
    rock += 0.06;
    squash *= 1.02;
  }

  // Sprite transforms.
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(p.x + (bonk ? Math.sin(t * 56) * hpx * 0.007 : 0), p.y + bob);
  if (dead) {
    if (pivotCenter) ctx.translate(0, -hpx * 0.5);
    ctx.rotate(rotCrash);
    if (pivotCenter) ctx.translate(0, hpx * 0.5);
    ctx.scale(1.02 * anim.scale, 1.02 * anim.scale);
  } else if (sliding) {
    ctx.translate(hpx * 0.02, 0);
    ctx.rotate(0.26 + hero.lean * 0.52);
    ctx.scale(1.16 * anim.scale, 0.57 * anim.scale);
  } else {
    ctx.rotate(hero.lean * 0.48 + rock);
    if (hero.spin > 0) {
      ctx.translate(0, -hpx * 0.5);
      ctx.rotate((1 - hero.spin) * TAU);
      ctx.translate(0, hpx * 0.5);
    }
    const sy = squash * (grounded ? 1 : 1.02);
    const sx = 1 / Math.sqrt(Math.max(0.72, sy));
    ctx.scale(sx * anim.scale * extraScaleX, sy * anim.scale * extraScaleY);
  }
  // Faint class-colored running speed streaks behind spin/air heroes.
  if ((hero.spin > 0 || jet || bonk) && !dead) {
    ctx.save();
    ctx.strokeStyle = hexA(hero.cls.accent, jet ? 0.42 : 0.28);
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.5, hpx * 0.016);
    for (let i = 0; i < 2; i++) {
      const yy = -hpx * (0.28 + i * 0.2);
      const len = hpx * (0.22 + 0.08 * Math.sin(t * 23 + i));
      ctx.beginPath();
      ctx.moveTo(wpx * 0.3, yy);
      ctx.lineTo(wpx * 0.3 + len, yy + hpx * 0.025);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.drawImage(img, -wpx / 2, -hpx - hpx * 0.012, wpx, hpx * 1.024);

  // ÜberCharge: unmistakable TF2-style red-hot character tint and rapid pulse.
  if (pu.uber > 0 && !dead) {
    const tint = getUberTint(r, clsId, img);
    if (tint) {
      const pulse = 0.72 + 0.24 * Math.sin(t * 16.5);
      ctx.globalAlpha = alpha * pulse;
      ctx.drawImage(tint, -wpx / 2, -hpx - hpx * 0.012, wpx, hpx * 1.024);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha * (0.12 + 0.1 * Math.sin(t * 23));
      ctx.drawImage(tint, -wpx / 2, -hpx - hpx * 0.012, wpx, hpx * 1.024);
    }
  }
  ctx.restore();

  // Red pulse ring around an ÜberCharged runner.
  if (pu.uber > 0 && !dead) {
    const pr = hpx * (0.66 + 0.07 * Math.sin(t * 11));
    ctx.save();
    ctx.globalAlpha = 0.42 + 0.22 * Math.sin(t * 11);
    ctx.strokeStyle = UBER_RED;
    ctx.lineWidth = Math.max(1.5, hpx * 0.022);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - hpx * 0.5, wpx * 0.72, pr, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  // Little class-colored scarf/trail accent behind the runner.
  if (!dead && (bonk || idle)) {
    ctx.save();
    const col = idle ? hexA(hero.cls.accent, 0.45) : hexA(POWER_INFO.bonk.color, 0.55);
    ctx.strokeStyle = col;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const yy = p.y + bob - hpx * (0.35 + i * 0.14);
      const wob = Math.sin(t * 12 + i * 1.7) * hpx * 0.035;
      ctx.lineWidth = Math.max(1.5, hpx * 0.022);
      ctx.beginPath();
      ctx.moveTo(p.x - wpx * 0.36, yy + wob);
      ctx.lineTo(p.x - wpx * 0.36 - hpx * (0.16 + i * 0.04), yy - hpx * 0.015 + wob);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function shadowGrad(r, radius) {
  const key = radius.toFixed(1);
  const cache = r._shadowGrads || (r._shadowGrads = new Map());
  let g = cache.get(key);
  if (!g) {
    g = r.ctx.createRadialGradient(0, 0, radius * 0.15, 0, 0, radius);
    g.addColorStop(0, 'rgba(4,6,10,0.5)');
    g.addColorStop(1, 'rgba(4,6,10,0)');
    if (cache.size > 24) cache.clear();
    cache.set(key, g);
  }
  return g;
}

function auraGrad(r, color) {
  const cache = r._auraGrads || (r._auraGrads = {});
  if (!cache[color]) {
    const g = r.ctx.createRadialGradient(0, 0, 0.1, 0, 0, 1);
    g.addColorStop(0, hexA(color, 0.44));
    g.addColorStop(0.55, hexA(color, 0.17));
    g.addColorStop(1, hexA(color, 0));
    cache[color] = g;
  }
  return cache[color];
}

function boardGlowGrad(r, color, bw) {
  const cache = r._boardGrads || (r._boardGrads = new Map());
  const radius = bw * 0.8;
  const key = `${color}:${radius.toFixed(1)}`;
  let g = cache.get(key);
  if (!g) {
    g = r.ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    g.addColorStop(0, hexA(color, 0.42));
    g.addColorStop(1, hexA(color, 0));
    if (cache.size > 16) cache.clear();
    cache.set(key, g);
  }
  return g;
}
