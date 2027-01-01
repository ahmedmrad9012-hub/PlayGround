// Track objects: scrap gears, power-ups, jump crates, slide beams and subway trains.
import { POWER_INFO } from './classes.js';
import { LANE_X } from './game.js';

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);

const TEAMS = {
  red: { body: '#a92f25', dark: '#6d1c19', light: '#d24b35', stripe: '#f3d59a', roof: '#727884', outline: '#35110e', glow: '255,196,110' },
  blue: { body: '#29558b', dark: '#17385d', light: '#3f75b3', stripe: '#f3d59a', roof: '#6e7784', outline: '#0b1d32', glow: '255,206,128' },
};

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

export function drawScrap(r, s) {
  const ctx = r.ctx, t = r.time;
  const bob = Math.sin(t * 3.1 + s.phase) * 0.055;
  const p = r.proj(s.x, s.y + bob, s.z);
  if (!p.vis) return;
  const rad = 0.255 * p.s;
  if (rad < 0.7 || p.x < -40 || p.x > r.W + 40) return;
  ctx.save();
  ctx.globalAlpha *= r.fog(s.z);
  if (rad > 3.5) {
    const gg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad * 2.45);
    gg.addColorStop(0, 'rgba(255,200,84,0.36)');
    gg.addColorStop(0.5, 'rgba(255,165,36,0.12)');
    gg.addColorStop(1, 'rgba(255,150,30,0)');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.arc(p.x, p.y, rad * 2.45, 0, TAU);
    ctx.fill();
  }
  ctx.translate(p.x, p.y);
  const sx = Math.max(0.2, Math.abs(Math.cos(t * 4.6 + s.phase)));
  ctx.scale(sx, 1);
  // Cog silhouette (8 chunky teeth).
  ctx.beginPath();
  const teeth = 8;
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i * Math.PI) / teeth + 0.2;
    const rr2 = i % 2 === 0 ? rad : rad * 0.75;
    const px = Math.cos(a) * rr2, py = Math.sin(a) * rr2;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const g = ctx.createLinearGradient(-rad, -rad, rad, rad);
  g.addColorStop(0, '#fff5ae');
  g.addColorStop(0.32, '#ffd03d');
  g.addColorStop(0.72, '#e89615');
  g.addColorStop(1, '#a35c08');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1, rad * 0.13);
  ctx.strokeStyle = '#6a3b07';
  ctx.stroke();
  // Middle plate and hole.
  ctx.beginPath();
  ctx.arc(0, 0, rad * 0.58, 0, TAU);
  ctx.fillStyle = '#f3b322';
  ctx.fill();
  ctx.lineWidth = Math.max(0.8, rad * 0.09);
  ctx.strokeStyle = 'rgba(105,58,8,0.8)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, rad * 0.3, 0, TAU);
  ctx.fillStyle = '#6e3e09';
  ctx.fill();
  if (rad > 5) {
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.64, Math.PI * 1.05, Math.PI * 1.62);
    ctx.strokeStyle = 'rgba(255,250,220,0.68)';
    ctx.lineWidth = Math.max(1, rad * 0.11);
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.restore();
}

function drawGlyph(r, type, rad) {
  const ctx = r.ctx;
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1, rad * 0.11);
  ctx.strokeStyle = 'rgba(18,14,22,0.75)';
  if (type === 'uber') {
    ctx.font = `400 ${rad * 1.12}px Anton, Impact, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff7ea';
    ctx.strokeText('Ü', 0, rad * 0.04);
    ctx.fillText('Ü', 0, rad * 0.04);
  } else if (type === 'bonk') {
    ctx.beginPath();
    ctx.moveTo(rad * 0.14, -rad * 0.66);
    ctx.lineTo(-rad * 0.4, rad * 0.08);
    ctx.lineTo(-rad * 0.05, rad * 0.08);
    ctx.lineTo(-rad * 0.22, rad * 0.66);
    ctx.lineTo(rad * 0.42, -rad * 0.12);
    ctx.lineTo(rad * 0.07, -rad * 0.12);
    ctx.closePath();
    ctx.fillStyle = '#fff9e6';
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr2 = i % 2 === 0 ? rad * 0.64 : rad * 0.28;
      const x = Math.cos(a) * rr2, y = Math.sin(a) * rr2;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = '#fff7e2';
    ctx.fill();
    ctx.stroke();
  }
}

export function drawPower(r, w) {
  const ctx = r.ctx, t = r.time;
  const bob = Math.sin(t * 2.8 + w.phase) * 0.13;
  const p = r.proj(w.x, w.y + bob, w.z);
  if (!p.vis) return;
  const rad = 0.43 * p.s;
  if (rad < 1 || p.x < -90 || p.x > r.W + 90) return;
  const info = POWER_INFO[w.type];
  ctx.save();
  ctx.globalAlpha *= r.fog(w.z);
  ctx.translate(p.x, p.y);
  const pulse = 0.86 + 0.14 * Math.sin(t * 5 + w.phase);
  // Colored halo.
  let g = ctx.createRadialGradient(0, 0, rad * 0.25, 0, 0, rad * 3.1 * pulse);
  g.addColorStop(0, hexA(info.color, 0.55));
  g.addColorStop(0.45, hexA(info.color, 0.2));
  g.addColorStop(1, hexA(info.color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rad * 3.1, 0, TAU);
  ctx.fill();
  // Dashed orbit ring.
  if (rad > 5) {
    ctx.save();
    ctx.rotate(t * 0.9 + w.phase);
    ctx.strokeStyle = hexA(info.color, 0.85);
    ctx.lineWidth = Math.max(1, rad * 0.075);
    ctx.setLineDash([rad * 0.34, rad * 0.3]);
    ctx.beginPath();
    ctx.arc(0, 0, rad * 1.34, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  // Hexagon badge.
  ctx.save();
  ctx.rotate(Math.sin(t * 1.3 + w.phase) * 0.12);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 3;
    const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  g = ctx.createLinearGradient(-rad, -rad, rad, rad);
  g.addColorStop(0, hexA(info.color, 1));
  g.addColorStop(0.55, info.dark);
  g.addColorStop(1, '#140e1d');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, rad * 0.1);
  ctx.strokeStyle = '#fff1d6';
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 3;
    const x = Math.cos(a) * rad * 0.86, y = Math.sin(a) * rad * 0.86;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.lineWidth = Math.max(1, rad * 0.035);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.stroke();
  drawGlyph(r, w.type, rad);
  ctx.restore();
  // Label plate.
  if (rad > 9) {
    const lw = rad * 2.9, lh = rad * 0.62;
    ctx.fillStyle = 'rgba(9,13,20,0.84)';
    rr(ctx, -lw / 2, rad * 1.3, lw, lh, lh * 0.3);
    ctx.fill();
    ctx.strokeStyle = hexA(info.color, 0.65);
    ctx.lineWidth = Math.max(1, rad * 0.045);
    ctx.stroke();
    ctx.fillStyle = info.color;
    ctx.font = `400 ${lh * 0.68}px Anton, Impact, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(info.label, 0, rad * 1.3 + lh * 0.56);
  }
  ctx.restore();
}

export function drawLow(r, o) {
  const ctx = r.ctx;
  const x = LANE_X[o.lane], z = o.z, halfW = 0.64, depth = 0.46, halfD = depth / 2, h = 0.92;
  const zf = z - halfD, zb = z + halfD;
  if (zf < -6.1 || zf > 100) return;
  const s = r.f / (zf + 6.5);
  ctx.save();
  ctx.globalAlpha *= r.fog(z);
  const P = (px, py, pz) => r.proj(px, py, pz);

  // Soft ground shadow.
  r.quad(P(x - halfW - 0.13, 0.012, zf - 0.05), P(x + halfW + 0.13, 0.012, zf - 0.05), P(x + halfW + 0.13, 0.012, zb + 0.2), P(x - halfW - 0.13, 0.012, zb + 0.2), 'rgba(0,0,0,0.32)');

  // Inner side face.
  const sideX = x > 0.05 ? x - halfW : x + halfW;
  if (Math.abs(x) > 0.05) {
    r.quad(P(sideX, 0, zf), P(sideX, h, zf), P(sideX, h, zb), P(sideX, 0, zb), '#7e4c2a', '#4a2a15', Math.max(1, s * 0.012));
  }
  // Top face.
  const topL = P(x - halfW, h, zf), topR = P(x + halfW, h, zf), topRB = P(x + halfW, h, zb), topLB = P(x - halfW, h, zb);
  r.quad(topL, topR, topRB, topLB, '#d7975e', '#4a2a15', Math.max(1, s * 0.014));
  // Top planks.
  ctx.strokeStyle = 'rgba(84,45,20,0.38)';
  ctx.lineWidth = Math.max(1, s * 0.012);
  for (const u of [-0.34, 0.02, 0.36]) {
    const a = P(x + u, h, zf), b = P(x + u, h, zb);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }

  // Front face.
  const a = P(x - halfW, 0, zf), b = P(x + halfW, 0, zf), c = P(x + halfW, h, zf), d = P(x - halfW, h, zf);
  if (!a.vis) { ctx.restore(); return; }
  const left = d.x, right = c.x, top = c.y, bottom = a.y, w = right - left, hh = bottom - top;
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, '#c98652');
  g.addColorStop(0.55, '#ad6b3b');
  g.addColorStop(1, '#8c512b');
  r.quad(d, c, b, a, g, '#3e2210', Math.max(1.2, w * 0.022));

  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, w, hh);
  ctx.clip();
  // Plank seams.
  ctx.strokeStyle = 'rgba(70,36,15,0.45)';
  ctx.lineWidth = Math.max(1, w * 0.015);
  for (const v of [0.34, 0.68]) {
    ctx.beginPath(); ctx.moveTo(left, top + hh * v); ctx.lineTo(right, top + hh * v); ctx.stroke();
  }
  // Diagonal hazard band near the top.
  const bandY = top + hh * 0.08, bandH = hh * 0.22;
  ctx.fillStyle = '#f4b62d';
  ctx.fillRect(left, bandY, w, bandH);
  ctx.fillStyle = '#1a1c22';
  for (let i = -2; i < 9; i++) {
    const sx = left + i * w * 0.2;
    ctx.beginPath();
    ctx.moveTo(sx, bandY + bandH);
    ctx.lineTo(sx + w * 0.09, bandY + bandH);
    ctx.lineTo(sx + w * 0.09 + bandH * 0.9, bandY);
    ctx.lineTo(sx + bandH * 0.9, bandY);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(20,18,16,0.7)';
  ctx.lineWidth = Math.max(1, w * 0.014);
  ctx.beginPath();
  ctx.moveTo(left, bandY); ctx.lineTo(right, bandY);
  ctx.moveTo(left, bandY + bandH); ctx.lineTo(right, bandY + bandH);
  ctx.stroke();

  // Two bold upward chevrons: "jump me".
  const cx = left + w * 0.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let k = 0; k < 2; k++) {
    const cy = top + hh * (0.58 + k * 0.24);
    ctx.strokeStyle = 'rgba(40,22,10,0.55)';
    ctx.lineWidth = Math.max(2, w * 0.1);
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.28, cy + hh * 0.1);
    ctx.lineTo(cx, cy - hh * 0.1);
    ctx.lineTo(cx + w * 0.28, cy + hh * 0.1);
    ctx.stroke();
    ctx.strokeStyle = '#fff0cf';
    ctx.lineWidth = Math.max(1.5, w * 0.065);
    ctx.stroke();
  }
  // Steel corner brackets.
  ctx.fillStyle = '#5a606b';
  for (const [ux, uy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const bx = left + ux * w, by = top + uy * hh;
    const sw = w * 0.08, sh = hh * 0.08;
    ctx.fillRect(ux === 0 ? bx : bx - sw, uy === 0 ? by : by - sh, sw, sh);
  }
  ctx.restore();

  // Beacon on top.
  const bc = r.proj(x, h + 0.035, z);
  const blink = 0.55 + 0.45 * Math.sin(r.time * 6 + o.z);
  ctx.fillStyle = '#3a2414';
  rr(ctx, bc.x - Math.max(2, s * 0.12), bc.y - Math.max(2, s * 0.07), Math.max(4, s * 0.24), Math.max(3, s * 0.11), 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255,150,44,${0.65 + blink * 0.35})`;
  ctx.beginPath();
  ctx.arc(bc.x, bc.y - Math.max(1, s * 0.04), Math.max(1.6, s * 0.065), 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function drawHigh(r, o) {
  const ctx = r.ctx;
  const x = LANE_X[o.lane], z = o.z;
  if (z < -6.0 || z > 100) return;
  const halfW = 0.72, postW = 0.1, y0 = 1.08, y1 = 1.64, topY = 1.78;
  const zf = z - 0.16, zb = z + 0.18;
  const s = r.f / (zf + 6.5);
  ctx.save();
  ctx.globalAlpha *= r.fog(z);
  const P = (px, py, pz) => r.proj(px, py, pz);

  // Rear posts and crossbar (darker, behind).
  for (const side of [-1, 1]) {
    const px = x + side * halfW;
    r.quad(P(px - postW / 2, 0, zb), P(px + postW / 2, 0, zb), P(px + postW / 2, topY, zb), P(px - postW / 2, topY, zb), '#29303b');
  }
  r.quad(P(x - halfW - 0.06, y0 + 0.08, zb), P(x + halfW + 0.06, y0 + 0.08, zb), P(x + halfW + 0.06, y1 - 0.08, zb), P(x - halfW - 0.06, y1 - 0.08, zb), '#2c333e');
  // Connecting top rails.
  for (const side of [-1, 1]) {
    const px = x + side * (halfW - 0.02);
    r.quad(P(px - 0.05, topY - 0.02, zf), P(px + 0.05, topY - 0.02, zf), P(px + 0.05, topY - 0.02, zb), P(px - 0.05, topY - 0.02, zb), '#3a4250');
  }

  // Front posts.
  for (const side of [-1, 1]) {
    const px = x + side * halfW;
    const a = P(px - postW / 2, 0, zf), b = P(px + postW / 2, 0, zf), c = P(px + postW / 2, topY, zf), d = P(px - postW / 2, topY, zf);
    r.quad(a, b, c, d, '#4a5362', '#1b2029', Math.max(1, s * 0.014));
    // Hazard wrap at the base.
    const l = Math.min(a.x, b.x), w = Math.abs(b.x - a.x);
    if (w > 2) {
      ctx.save();
      ctx.beginPath(); ctx.rect(l, d.y, w, a.y - d.y); ctx.clip();
      const bandH = Math.min((a.y - d.y) * 0.34, s * 0.6);
      ctx.fillStyle = '#f2b632';
      ctx.fillRect(l, a.y - bandH, w, bandH);
      ctx.fillStyle = '#1b1e25';
      for (let i = -2; i < 5; i++) {
        const sx = l + i * w * 0.9;
        ctx.beginPath();
        ctx.moveTo(sx, a.y); ctx.lineTo(sx + w * 0.42, a.y);
        ctx.lineTo(sx + w * 0.42 + bandH, a.y - bandH); ctx.lineTo(sx + bandH, a.y - bandH);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
  }

  // Front beam.
  const left = P(x - halfW - 0.06, y1, zf).x, right = P(x + halfW + 0.06, y1, zf).x;
  const top = P(x, y1, zf).y, bottom = P(x, y0, zf).y;
  const w = right - left, h = bottom - top;
  ctx.save();
  ctx.beginPath();
  rr(ctx, left, top, w, h, Math.min(w, h) * 0.1);
  ctx.clip();
  ctx.fillStyle = '#f2b632';
  ctx.fillRect(left, top, w, h);
  // Hazard bands top & bottom.
  const band = h * 0.27;
  ctx.fillStyle = '#1b1d24';
  for (const by of [top, bottom - band]) {
    for (let i = -2; i < 12; i++) {
      const sx = left + i * w * 0.19;
      ctx.beginPath();
      ctx.moveTo(sx, by + band); ctx.lineTo(sx + w * 0.085, by + band);
      ctx.lineTo(sx + w * 0.085 + band, by); ctx.lineTo(sx + band, by);
      ctx.closePath(); ctx.fill();
    }
  }
  // Dark center sign strip.
  ctx.fillStyle = '#171b23';
  ctx.fillRect(left, top + band, w, h - band * 2);
  const midY = top + h * 0.5;
  ctx.fillStyle = '#ffd257';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (w > 74) {
    let fs = (h - band * 2) * 0.74;
    ctx.font = `400 ${fs}px Anton, Impact, sans-serif`;
    const label = 'SLIDE';
    const tw = ctx.measureText(label).width;
    if (tw > w * 0.6) { fs *= (w * 0.6) / tw; ctx.font = `400 ${fs}px Anton, Impact, sans-serif`; }
    ctx.fillText(label, left + w * 0.5, midY + fs * 0.03);
  }
  // Down arrows either side.
  const arrow = (ax, dir) => {
    const ay = midY, ar = Math.min(h * 0.16, w * 0.055);
    ctx.strokeStyle = '#ffd257';
    ctx.lineWidth = Math.max(1.4, ar * 0.55);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(ax - ar * dir, ay - ar); ctx.lineTo(ax, ay + ar * 0.25); ctx.lineTo(ax + ar * dir, ay - ar);
    ctx.stroke();
  };
  if (w > 34) { arrow(left + w * 0.12, 1); arrow(right - w * 0.12, -1); }
  ctx.restore();
  // Beam outline.
  ctx.strokeStyle = '#241a0c';
  ctx.lineWidth = Math.max(1.2, w * 0.02);
  rr(ctx, left, top, w, h, Math.min(w, h) * 0.1);
  ctx.stroke();
  // Top highlight.
  ctx.fillStyle = 'rgba(255,240,190,0.28)';
  ctx.fillRect(left + w * 0.08, top + h * 0.04, w * 0.84, Math.max(1, h * 0.05));

  // Warning lamps on the beam.
  const blink = 0.5 + 0.5 * Math.sin(r.time * 7 + z * 0.8);
  for (const side of [-1, 1]) {
    const lp = P(x + side * (halfW - 0.13), y1 + 0.03, zf);
    const rad = Math.max(1.5, s * 0.07);
    ctx.fillStyle = '#1b2029';
    ctx.beginPath(); ctx.arc(lp.x, lp.y, rad * 1.45, 0, TAU); ctx.fill();
    ctx.fillStyle = `rgba(255,${70 + blink * 60},45,${0.55 + blink * 0.45})`;
    ctx.beginPath(); ctx.arc(lp.x, lp.y, rad, 0, TAU); ctx.fill();
    if (s > 30) {
      ctx.fillStyle = `rgba(255,82,48,${0.14 + blink * 0.12})`;
      ctx.beginPath(); ctx.arc(lp.x, lp.y, rad * 4, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

export function drawTrain(r, o) {
  const ctx = r.ctx;
  const x = LANE_X[o.lane], halfW = 0.7, Ht = o.height || 2.55;
  const halfL = o.len / 2, zc = o.z, zn = zc - halfL, zf = zc + halfL;
  if (zf < -6.1 || zn > 100) return;
  const team = TEAMS[o.team] || TEAMS.red;
  const oncoming = o.type === 'oncoming';
  ctx.save();
  ctx.globalAlpha *= r.fog(Math.max(0, zc));
  const P = (px, py, pz) => r.proj(px, py, pz);
  const znB = Math.max(zn, -6.12);

  // Ground shadow.
  if (zn > -6.2) {
    r.quad(P(x - halfW - 0.14, 0.011, Math.max(zn, -6.1)), P(x + halfW + 0.14, 0.011, Math.max(zn, -6.1)), P(x + halfW + 0.14, 0.011, zf), P(x - halfW - 0.14, 0.011, zf), 'rgba(0,0,0,0.36)');
  }

  // Side face.
  if (Math.abs(x) > 0.08 && zf > znB + 0.05) {
    const sideX = x > 0 ? x - halfW : x + halfW;
    const sb = P(sideX, 0.06, znB), st = P(sideX, Ht, znB), ft = P(sideX, Ht, zf), fb = P(sideX, 0.06, zf);
    if (sb.vis && ft.vis) {
      const g = ctx.createLinearGradient(0, st.y, 0, sb.y);
      g.addColorStop(0, team.light);
      g.addColorStop(0.28, team.body);
      g.addColorStop(1, team.dark);
      r.quad(sb, st, ft, fb, g, team.outline, Math.min(3, Math.max(1, sb.s * 0.018)));
      // Windows, doors and stripe.
      const usable = zf - zn;
      const count = Math.max(3, Math.round(usable / 2.55));
      const step = (usable - 0.7) / count;
      for (let i = 0; i < count; i++) {
        const za = zn + 0.42 + i * step + step * 0.14;
        const zb2 = za + step * 0.64;
        const a2 = Math.max(za, znB + 0.08);
        const b2 = zb2;
        if (b2 < znB + 0.12) continue;
        // Door columns at the ends of every second bay.
        if (i % 3 === 2 && step > 1.2) {
          r.quad(P(sideX, 0.25, a2), P(sideX, 2.18, a2), P(sideX, 2.18, b2), P(sideX, 0.25, b2), team.light, team.outline, 1);
          const wm = (a2 + b2) / 2;
          r.quad(P(sideX, 1.32, lerp(a2, b2, 0.16)), P(sideX, 2.02, lerp(a2, b2, 0.16)), P(sideX, 2.02, lerp(a2, b2, 0.84)), P(sideX, 1.32, lerp(a2, b2, 0.84)), '#14273a', 'rgba(255,228,178,0.35)', 1);
          const la = P(sideX, 0.3, wm), lb = P(sideX, 2.15, wm);
          ctx.strokeStyle = 'rgba(20,16,16,0.55)';
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(la.x, la.y); ctx.lineTo(lb.x, lb.y); ctx.stroke();
        } else {
          r.quad(P(sideX, 1.36, a2), P(sideX, 2.1, a2), P(sideX, 2.1, b2), P(sideX, 1.36, b2), '#14273a', 'rgba(255,228,178,0.34)', 1);
          // Glass glare.
          const mid = (a2 + b2) / 2, q = (b2 - a2) * 0.2;
          r.quad(P(sideX, 1.86, mid - q), P(sideX, 2.04, mid - q), P(sideX, 2.04, mid + q * 0.25), P(sideX, 1.86, mid + q * 0.25), 'rgba(255,224,170,0.13)');
        }
      }
      // Cream speed stripe.
      r.quad(P(sideX, 0.9, znB), P(sideX, 1.08, znB), P(sideX, 1.08, zf), P(sideX, 0.9, zf), team.stripe);
      r.quad(P(sideX, 0.84, znB), P(sideX, 0.89, znB), P(sideX, 0.89, zf), P(sideX, 0.84, zf), 'rgba(20,14,14,0.55)');
      // Roof highlight edge.
      ctx.strokeStyle = 'rgba(255,226,180,0.3)';
      ctx.lineWidth = Math.max(1, sb.s * 0.02);
      ctx.beginPath(); ctx.moveTo(st.x, st.y); ctx.lineTo(ft.x, ft.y); ctx.stroke();
      // Skirt.
      r.quad(P(sideX, 0.06, znB), P(sideX, 0.27, znB), P(sideX, 0.27, zf), P(sideX, 0.06, zf), 'rgba(8,10,14,0.72)');
    }
  }

  // Roof.
  if (zf > Math.max(zn, -5.9)) {
    const zr = Math.max(zn, -5.9);
    const A = P(x - halfW + 0.04, Ht, zr), B = P(x + halfW - 0.04, Ht, zr), C = P(x + halfW - 0.04, Ht, zf), D = P(x - halfW + 0.04, Ht, zf);
    if (A.vis && C.vis) {
      r.quad(A, B, C, D, team.roof, '#2c313a', 1);
      // Roof ridge lines.
      ctx.strokeStyle = 'rgba(20,24,30,0.35)';
      ctx.lineWidth = 1.2;
      for (const u of [-0.26, 0.26]) {
        const a = P(x + u, Ht, zr), b = P(x + u, Ht, zf);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      // AC units.
      const acStart = Math.max(zn, -4.6) + 2.0;
      for (let i = 0; i < 4; i++) {
        const z0 = acStart + i * 6.4;
        if (z0 + 1.6 > zf) break;
        const y = Ht + 0.07;
        r.quad(P(x - 0.33, y, z0), P(x + 0.33, y, z0), P(x + 0.33, y, z0 + 1.45), P(x - 0.33, y, z0 + 1.45), '#4f5865', '#242a33', 1);
        r.quad(P(x - 0.33, y, z0), P(x - 0.33, y, z0 + 1.45), P(x - 0.33, y + 0.09, z0 + 1.45), P(x - 0.33, y + 0.09, z0), '#343c48');
      }
    }
  }

  // Front face (near end of the train).
  if (zn > -5.98) {
    const pf = P(x, 0, zn);
    if (pf.vis) drawTrainFront(r, o, team, oncoming, pf.s, x, zn);
  }
  ctx.restore();
}

const lerp = (a, b, t) => a + (b - a) * t;

function drawTrainFront(r, o, team, oncoming, s, x, zn) {
  const ctx = r.ctx;
  const halfW = 0.7, Ht = o.height || 2.55;
  const left = r.proj(x - halfW, 0, zn).x, right = r.proj(x + halfW, 0, zn).x;
  const top = r.proj(x, Ht, zn).y, bottom = r.proj(x, 0.14, zn).y;
  const w = right - left, h = bottom - top;
  if (w < 2.5 || h < 2.5) return;
  const rTop = Math.min(w * 0.16, h * 0.14);
  const body = () => { rr(ctx, left, top, w, h, rTop); };

  // Body.
  const g = ctx.createLinearGradient(0, top, 0, top + h);
  g.addColorStop(0, team.light);
  g.addColorStop(0.35, team.body);
  g.addColorStop(1, team.dark);
  body();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  body();
  ctx.clip();

  // Shading strips.
  ctx.fillStyle = 'rgba(255,236,200,0.16)';
  ctx.fillRect(left, top, w, h * 0.055);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(left, top + h * 0.9, w, h * 0.1);

  // Destination board.
  const dbW = w * 0.5, dbH = Math.max(4, h * 0.095), dbX = left + (w - dbW) / 2, dbY = top + h * 0.055;
  ctx.fillStyle = '#0e151e';
  rr(ctx, dbX, dbY, dbW, dbH, dbH * 0.22);
  ctx.fill();
  if (w > 54) {
    ctx.fillStyle = '#ffd27a';
    ctx.font = `400 ${Math.max(6, dbH * 0.78)}px Anton, Impact, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = oncoming ? 'EXPRESS' : o.team === 'blue' ? 'B-LINE' : 'R-LINE';
    ctx.fillText(label, left + w / 2, dbY + dbH * 0.54);
  }

  // Windshield.
  const wsX = left + w * 0.085, wsY = top + h * 0.185, wsW = w * 0.83, wsH = h * 0.3;
  ctx.fillStyle = '#102235';
  rr(ctx, wsX, wsY, wsW, wsH, Math.min(w * 0.07, h * 0.05));
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,238,206,0.4)';
  ctx.lineWidth = Math.max(1, w * 0.012);
  ctx.stroke();
  // Center divider.
  ctx.beginPath(); ctx.moveTo(left + w * 0.5, wsY + 1); ctx.lineTo(left + w * 0.5, wsY + wsH - 1); ctx.stroke();
  // Glass glare.
  ctx.save();
  ctx.beginPath(); ctx.rect(wsX, wsY, wsW, wsH); ctx.clip();
  ctx.fillStyle = 'rgba(255,214,158,0.13)';
  for (const [u0, u1] of [[0.1, 0.22], [0.58, 0.63]]) {
    ctx.beginPath();
    ctx.moveTo(left + w * u0, wsY); ctx.lineTo(left + w * u1, wsY);
    ctx.lineTo(left + w * (u1 - 0.12), wsY + wsH); ctx.lineTo(left + w * (u0 - 0.12), wsY + wsH);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // Cream waist stripe.
  const bandY = top + h * 0.565, bandH = h * 0.08;
  ctx.fillStyle = team.stripe;
  ctx.fillRect(left, bandY, w, bandH);
  ctx.fillStyle = 'rgba(20,14,14,0.32)';
  ctx.fillRect(left, bandY + bandH, w, Math.max(1, h * 0.015));

  // Branding.
  if (w > 90) {
    ctx.fillStyle = 'rgba(55,28,16,0.62)';
    ctx.font = `700 ${Math.max(6, h * 0.045)}px "Barlow Condensed", Impact, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MANN CO. RAIL', left + w * 0.5, bandY + bandH * 0.52);
  }

  // Bottom bumper: hazard stripes.
  const bumpY = top + h * 0.88, bumpH = h * 0.12;
  ctx.fillStyle = '#f0b22c';
  ctx.fillRect(left, bumpY, w, bumpH);
  ctx.fillStyle = '#1a1c22';
  for (let i = -2; i < 12; i++) {
    const sx = left + i * w * 0.18;
    ctx.beginPath();
    ctx.moveTo(sx, bumpY + bumpH); ctx.lineTo(sx + w * 0.075, bumpY + bumpH);
    ctx.lineTo(sx + w * 0.075 + bumpH, bumpY); ctx.lineTo(sx + bumpH, bumpY);
    ctx.closePath(); ctx.fill();
  }
  // Coupler plate.
  const cpW = w * 0.26, cpH = h * 0.05;
  ctx.fillStyle = '#252b34';
  rr(ctx, left + (w - cpW) / 2, top + h * 0.815, cpW, cpH, cpH * 0.3);
  ctx.fill();

  // Headlights + halo.
  const ly = top + h * 0.735, lr = Math.max(1.7, w * 0.062), lx1 = left + w * 0.17, lx2 = left + w * 0.83;
  for (const lx of [lx1, lx2]) {
    ctx.fillStyle = '#2a1e15';
    ctx.beginPath(); ctx.arc(lx, ly, lr * 1.35, 0, TAU); ctx.fill();
    const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr * 1.1);
    lg.addColorStop(0, '#fffbe8');
    lg.addColorStop(0.55, '#ffe08a');
    lg.addColorStop(1, '#ffb23f');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(lx, ly, lr, 0, TAU); ctx.fill();
  }
  ctx.restore(); // end clip

  // Outline.
  body();
  ctx.strokeStyle = team.outline;
  ctx.lineWidth = Math.min(5, Math.max(1.2, w * 0.018));
  ctx.stroke();

  // Headlight bloom, painted outside the body clip.
  const ly2 = top + h * 0.735, lr2 = Math.max(1.7, w * 0.062);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const lx of [left + w * 0.17, left + w * 0.83]) {
    const gr = ctx.createRadialGradient(lx, ly2, lr2 * 0.4, lx, ly2, lr2 * (oncoming ? 11 : 5.5));
    gr.addColorStop(0, `rgba(255,232,170,${oncoming ? 0.85 : 0.42})`);
    gr.addColorStop(0.4, `rgba(255,190,100,${oncoming ? 0.28 : 0.12})`);
    gr.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(lx, ly2, lr2 * (oncoming ? 11 : 5.5), 0, TAU); ctx.fill();
  }
  if (oncoming) {
    // Twin beams sweeping toward the camera.
    for (const lx of [left + w * 0.17, left + w * 0.83]) {
      const beam = ctx.createLinearGradient(0, ly2, 0, ly2 + h * 1.25);
      beam.addColorStop(0, 'rgba(255,236,176,0.34)');
      beam.addColorStop(1, 'rgba(255,200,110,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(lx - lr2 * 0.8, ly2);
      ctx.lineTo(lx + lr2 * 0.8, ly2);
      ctx.lineTo(lx + w * 0.36, ly2 + h * 1.25);
      ctx.lineTo(lx - w * 0.36, ly2 + h * 1.25);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
  void s;
}
