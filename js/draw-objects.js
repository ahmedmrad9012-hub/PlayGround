// Track objects: scrap gears, power-ups, jump crates, slide beams and subway trains.
import { POWER_INFO } from './classes.js';
import { LANE_X } from './game.js';

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);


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
  } else if (type === 'jetpack') {
    // Twin-thruster jetpack silhouette.
    ctx.fillStyle = '#fff7e2';
    for (const sx of [-1, 1]) {
      rr(ctx, sx * rad * 0.2 - rad * 0.18, -rad * 0.58, rad * 0.36, rad * 0.92, rad * 0.16);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(sx * rad * 0.2 - rad * 0.13, rad * 0.36);
      ctx.lineTo(sx * rad * 0.2, rad * 0.72);
      ctx.lineTo(sx * rad * 0.2 + rad * 0.13, rad * 0.36);
      ctx.closePath();
      ctx.fillStyle = '#ffe27a';
      ctx.fill();
      ctx.fillStyle = '#fff7e2';
    }
  } else if (type === 'magnet') {
    // Horseshoe magnet.
    ctx.lineWidth = Math.max(1.4, rad * 0.28);
    ctx.strokeStyle = '#fff7e2';
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.arc(0, -rad * 0.02, rad * 0.42, Math.PI, 0);
    ctx.moveTo(-rad * 0.42, -rad * 0.02);
    ctx.lineTo(-rad * 0.42, rad * 0.48);
    ctx.moveTo(rad * 0.42, -rad * 0.02);
    ctx.lineTo(rad * 0.42, rad * 0.48);
    ctx.stroke();
    ctx.strokeStyle = '#ff6a4a';
    ctx.beginPath();
    ctx.moveTo(-rad * 0.42, rad * 0.3);
    ctx.lineTo(-rad * 0.42, rad * 0.52);
    ctx.moveTo(rad * 0.42, rad * 0.3);
    ctx.lineTo(rad * 0.42, rad * 0.52);
    ctx.stroke();
  } else if (type === 'sneakers') {
    // Winged running shoe.
    ctx.fillStyle = '#fff7e2';
    ctx.beginPath();
    ctx.moveTo(-rad * 0.62, rad * 0.34);
    ctx.lineTo(-rad * 0.48, -rad * 0.12);
    ctx.quadraticCurveTo(-rad * 0.25, -rad * 0.52, -rad * 0.08, -rad * 0.16);
    ctx.lineTo(rad * 0.34, rad * 0.06);
    ctx.quadraticCurveTo(rad * 0.64, rad * 0.14, rad * 0.64, rad * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(26,74,34,0.8)';
    ctx.lineWidth = Math.max(1, rad * 0.08);
    ctx.beginPath();
    ctx.moveTo(-rad * 0.42, rad * 0.28);
    ctx.lineTo(rad * 0.48, rad * 0.3);
    ctx.stroke();
  } else if (type === 'multiplier') {
    ctx.font = `400 ${rad * 0.94}px Anton, Impact, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff7e2';
    ctx.strokeText('2×', 0, rad * 0.05);
    ctx.fillText('2×', 0, rad * 0.05);
  } else if (type === 'hoverboard') {
    // Hoverboard deck with thrust stripes.
    ctx.save();
    ctx.rotate(-0.28);
    ctx.fillStyle = '#fff7e2';
    rr(ctx, -rad * 0.66, -rad * 0.24, rad * 1.32, rad * 0.48, rad * 0.24);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffb34a';
    rr(ctx, -rad * 0.36, -rad * 0.07, rad * 0.72, rad * 0.14, rad * 0.07);
    ctx.fill();
    ctx.restore();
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

// TF2's "Northern Express" diesel locomotive: charcoal Southern Pacific-style
// "bloody nose" livery, orange hood and stripe, road number 7331.
const NX = {
  body: '#3d424a',
  bodyLight: '#5b626d',
  bodyMid: '#474d56',
  bodyDark: '#25292f',
  roof: '#292d33',
  roofLight: '#414750',
  orange: '#d95a20',
  orangeLight: '#f07a35',
  orangeDark: '#8e3410',
  steel: '#7d8692',
  silver: '#c2c8d1',
  glass: '#0d1722',
  trim: '#171b20',
};

function drawTrainSideText(r, sideX, text, y, zStart, zEnd, worldHeight, color) {
  const ctx = r.ctx;
  const chars = [...text];
  if (!chars.length) return;
  const dir = sideX > 0 ? -1 : 1;
  const zc = (zStart + zEnd) / 2;
  const step = Math.abs(zEnd - zStart) / chars.length;
  for (let i = 0; i < chars.length; i++) {
    const z = zc + dir * (i - (chars.length - 1) / 2) * step;
    if (z < -6.05) continue;
    const pt = r.proj(sideX, y, z);
    if (!pt.vis) continue;
    const fs = worldHeight * pt.s;
    if (fs < 3.5) continue;
    ctx.font = `700 ${fs}px "Barlow Condensed", Impact, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(chars[i], pt.x, pt.y);
  }
}

function drawTrainWheels(r, sideX, zList, y = 0.29) {
  const ctx = r.ctx;
  for (const z of zList) {
    if (z < -6.0) continue;
    const p = r.proj(sideX, y, z);
    if (!p.vis) continue;
    const rad = 0.235 * p.s;
    if (rad < 1.2) continue;
    // Tire and rim.
    ctx.fillStyle = '#15181d';
    ctx.beginPath();
    ctx.arc(p.x, p.y, rad, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#3d434c';
    ctx.lineWidth = Math.max(1, rad * 0.14);
    ctx.beginPath();
    ctx.arc(p.x, p.y, rad * 0.68, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#525a66';
    ctx.beginPath();
    ctx.arc(p.x, p.y, rad * 0.3, 0, TAU);
    ctx.fill();
    // Highlight spoke.
    ctx.strokeStyle = 'rgba(210,218,228,0.35)';
    ctx.lineWidth = Math.max(0.8, rad * 0.08);
    ctx.beginPath();
    ctx.arc(p.x, p.y, rad * 0.74, Math.PI * 1.08, Math.PI * 1.55);
    ctx.stroke();
  }
}

export function drawTrain(r, o) {
  const ctx = r.ctx;
  const x = LANE_X[o.lane], halfW = 0.7, Ht = o.height || 2.55;
  const halfL = o.len / 2, zc = o.z, zn = zc - halfL, zf = zc + halfL;
  if (zf < -6.1 || zn > 100) return;
  const oncoming = o.type === 'oncoming';
  ctx.save();
  ctx.globalAlpha *= r.fog(Math.max(0, zc));
  const P = (px, py, pz) => r.proj(px, py, pz);
  const znB = Math.max(zn, -6.12);
  const len = Math.max(0.5, zf - zn);

  // Locomotive proportions. Front nose, then cab, then long engine hood.
  const noseEnd = zn + Math.min(2.1, len * 0.2);
  const cabEnd = zn + Math.min(4.25, len * 0.36);
  const cabStart = noseEnd - 0.28;
  const noseTop = Math.min(1.92, Ht * 0.76);
  const hoodTop = Ht - 0.08;
  const cabTop = Ht;

  // Ground shadow.
  if (zn > -6.2) {
    r.quad(P(x - halfW - 0.16, 0.011, Math.max(zn, -6.1)), P(x + halfW + 0.16, 0.011, Math.max(zn, -6.1)), P(x + halfW + 0.16, 0.011, zf), P(x - halfW - 0.16, 0.011, zf), 'rgba(0,0,0,0.4)');
  }

  // Side face is only visible on side-lane trains.
  if (Math.abs(x) > 0.08 && zf > znB + 0.05) {
    const sideX = x > 0 ? x - halfW : x + halfW;
    const fogA = r.fog(Math.max(0, zc));
    const sideQ = (y0, y1, za, zb, fill, stroke, lw) => {
      const a = Math.max(za, znB), b = Math.max(zb, znB);
      if (b - a < 0.02) return;
      r.quad(P(sideX, y0, a), P(sideX, y1, a), P(sideX, y1, b), P(sideX, y0, b), fill, stroke, lw);
    };

    // Bogies and wheels (drawn before the frame skirt so they peek out below).
    const truckA = zn + Math.min(2.55, len * 0.2);
    const truckB = zf - Math.min(2.65, len * 0.2);
    const wheelZs = [];
    for (const tz of [truckA, truckB]) {
      for (const off of [-0.62, 0, 0.62]) wheelZs.push(tz + off);
    }
    drawTrainWheels(r, sideX, wheelZs);
    // Dark truck frames.
    for (const tz of [truckA, truckB]) {
      sideQ(0.13, 0.48, tz - 0.95, tz + 0.95, '#20242a', '#101317', 1);
      sideQ(0.36, 0.46, tz - 1.05, tz + 1.05, 'rgba(120,130,142,0.35)');
    }

    // Underframe / walkway shadow.
    sideQ(0.06, 0.46, znB, zf, '#1b1f24', '#0c0f12', 1);
    // Fuel tank slung between the trucks.
    if (truckB - truckA > 3.5) {
      const ft0 = truckA + 1.1, ft1 = truckB - 1.1;
      sideQ(0.16, 0.78, ft0, ft1, '#2d3239', '#101317', 1);
      sideQ(0.7, 0.78, ft0 + 0.1, ft1 - 0.1, 'rgba(170,180,192,0.24)');
      sideQ(0.23, 0.3, ft0 + 0.2, ft1 - 0.2, 'rgba(0,0,0,0.35)');
    }
    // Side walkway step stripe.
    sideQ(0.46, 0.54, znB, zf, '#6b737f', '#14171b', 1);
    sideQ(0.5, 0.54, znB, zf, 'rgba(235,238,242,0.22)');

    // Long engine hood.
    const hoodA = Math.max(cabEnd - 0.15, znB);
    if (zf > hoodA + 0.05) {
      const hg = ctx.createLinearGradient(0, P(sideX, hoodTop, zc).y, 0, P(sideX, 0.45, zc).y);
      hg.addColorStop(0, '#59606b');
      hg.addColorStop(0.3, NX.bodyMid);
      hg.addColorStop(0.72, NX.body);
      hg.addColorStop(1, '#272b31');
      sideQ(0.45, hoodTop, hoodA, zf, hg, NX.trim, Math.min(2.6, Math.max(1, P(sideX, 1, znB).s * 0.016)));

      // Body panel seams and dark radiator grilles.
      for (let z = hoodA + 2.4; z < zf - 0.8; z += 2.55) {
        sideQ(0.56, hoodTop - 0.06, z, z + 0.045, 'rgba(10,13,17,0.48)');
      }
      sideQ(1.08, hoodTop - 0.22, Math.max(hoodA + 0.6, zf - 3.9), zf - 0.55, 'rgba(15,18,22,0.66)', 'rgba(130,140,152,0.25)', 1);
      // Vent louvers near the rear.
      const lvA = Math.max(hoodA + 0.8, zf - 3.7), lvB = zf - 0.75;
      for (let y = 1.2; y < hoodTop - 0.28; y += 0.17) {
        sideQ(y, y + 0.04, lvA, lvB, 'rgba(140,150,163,0.22)');
        sideQ(y + 0.055, y + 0.085, lvA, lvB, 'rgba(0,0,0,0.32)');
      }
      // Signature orange "bloody nose" stripe.
      sideQ(1.34, 1.54, hoodA, zf, NX.orange, NX.orangeDark, 1);
      sideQ(1.49, 1.53, hoodA, zf, 'rgba(255,176,112,0.35)');
      // Northern Express lettering on the long hood.
      const textA = hoodA + 0.7, textB = Math.min(zf - 0.7, hoodA + 6.3);
      if (textB - textA > 3.2) {
        drawTrainSideText(r, sideX, 'NORTHERN', 2.07, textA, textA + (textB - textA) * 0.82, 0.27, `rgba(214,220,228,${0.9 * fogA})`);
        drawTrainSideText(r, sideX, 'EXPRESS', 1.78, textA + 0.25, textA + (textB - textA) * 0.66, 0.22, `rgba(203,210,219,${0.82 * fogA})`);
      }
      // Roof edge highlight.
      sideQ(hoodTop - 0.045, hoodTop, hoodA, zf, 'rgba(255,222,186,0.2)');
    }

    // Cab.
    const cabA = Math.max(cabStart, znB);
    if (cabEnd > cabA + 0.02) {
      const cg = ctx.createLinearGradient(0, P(sideX, cabTop, zc).y, 0, P(sideX, 0.45, zc).y);
      cg.addColorStop(0, '#626a76');
      cg.addColorStop(0.28, NX.bodyMid);
      cg.addColorStop(0.75, NX.body);
      cg.addColorStop(1, '#272b31');
      sideQ(0.45, cabTop, cabA, cabEnd, cg, NX.trim, Math.min(2.8, Math.max(1, P(sideX, 1, znB).s * 0.018)));
      // Cab side window.
      sideQ(1.62, 2.25, cabA + 0.62, Math.min(cabEnd - 0.38, cabA + 1.72), NX.glass, 'rgba(190,198,210,0.45)', 1);
      // Window glass glint.
      sideQ(2.13, 2.2, cabA + 0.7, Math.min(cabEnd - 0.5, cabA + 1.5), 'rgba(255,214,160,0.2)');
      // Cab door outline and handle.
      sideQ(0.62, 2.31, cabEnd - 0.95, cabEnd - 0.18, 'rgba(32,36,42,0.55)', 'rgba(12,15,18,0.75)', 1);
      sideQ(1.06, 1.13, cabEnd - 0.64, cabEnd - 0.48, 'rgba(190,198,210,0.55)');
      // Orange stripe continues across the cab.
      sideQ(1.34, 1.54, cabA, cabEnd, NX.orange, NX.orangeDark, 1);
      sideQ(1.49, 1.53, cabA, cabEnd, 'rgba(255,176,112,0.35)');
      // Small road number beside the cab window.
      if (cabEnd - cabA > 1.4) drawTrainSideText(r, sideX, '7331', 1.23, cabA + 0.4, cabA + 1.35, 0.16, `rgba(235,238,242,${0.78 * fogA})`);
      // Cab roof highlight.
      sideQ(cabTop - 0.05, cabTop, cabA, cabEnd, 'rgba(255,225,190,0.24)');
    }

    // Orange nose hood.
    const nA = Math.max(zn + 0.05, znB);
    if (noseEnd > nA + 0.02) {
      const ng = ctx.createLinearGradient(0, P(sideX, noseTop, zc).y, 0, P(sideX, 0.48, zc).y);
      ng.addColorStop(0, NX.orangeLight);
      ng.addColorStop(0.4, NX.orange);
      ng.addColorStop(1, NX.orangeDark);
      sideQ(0.5, noseTop, nA, noseEnd, ng, '#5f220a', Math.min(2.5, Math.max(1, P(sideX, 1, znB).s * 0.016)));
      // Nose top highlight and seam.
      sideQ(noseTop - 0.05, noseTop, nA, noseEnd, 'rgba(255,178,110,0.42)');
      sideQ(0.58, 0.66, nA, noseEnd, 'rgba(70,24,8,0.45)');
      sideQ(1.28, 1.34, nA + 0.3, noseEnd - 0.25, 'rgba(70,24,8,0.38)');
    }

    // Handrails along the walkway.
    ctx.save();
    const railY = 1.62;
    ctx.strokeStyle = `rgba(170,179,192,${0.66 * fogA})`;
    ctx.lineWidth = Math.max(1, P(sideX, 1, znB).s * 0.022);
    const railZ0 = Math.max(zn + 0.3, -5.9), railZ1 = zf;
    if (railZ1 > railZ0 + 0.1) {
      const a = P(sideX, railY, railZ0), b = P(sideX, railY, railZ1);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      // Vertical stanchions.
      const sCount = Math.max(2, Math.min(9, Math.round((railZ1 - railZ0) / 2.4)));
      for (let i = 0; i <= sCount; i++) {
        const z = railZ0 + ((railZ1 - railZ0) * i) / sCount;
        const p0 = P(sideX, 0.6, z), p1 = P(sideX, railY, z);
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Roof and rooftop machinery.
  if (zf > Math.max(zn, -5.9)) {
    const zr = Math.max(zn, -5.9);
    const A = P(x - halfW + 0.05, Ht, zr), B = P(x + halfW - 0.05, Ht, zr), C = P(x + halfW - 0.05, Ht, zf), D = P(x - halfW + 0.05, Ht, zf);
    if (A.vis && C.vis) {
      r.quad(A, B, C, D, NX.roof, '#15181c', 1);
      // Roof ridge / outer edge highlights.
      ctx.strokeStyle = 'rgba(255,220,186,0.18)';
      ctx.lineWidth = 1;
      for (const u of [-0.52, 0.52]) {
        const a = P(x + u, Ht, zr), b = P(x + u, Ht, Math.min(zf, 100));
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      // Raised dynamic-brake blister behind the cab.
      const blA = Math.min(zf - 0.6, zn + Math.max(4.2, len * 0.35)), blB = Math.min(zf - 0.2, blA + 1.75);
      if (blB > blA + 0.4) {
        const by = Ht + 0.06;
        const p0 = P(x - 0.35, by, blA), p1 = P(x + 0.35, by, blA), p2 = P(x + 0.35, by, blB), p3 = P(x - 0.35, by, blB);
        r.quad(p0, p1, p2, p3, '#454c56', '#1b1f25', 1);
        // Louver slats.
        for (let i = 0; i < 4; i++) {
          const za = blA + 0.25 + i * 0.34, zb = Math.min(blB - 0.15, za + 0.16);
          const a0 = P(x - 0.29, by + 0.015, za), a1 = P(x + 0.29, by + 0.015, za), a2 = P(x + 0.29, by + 0.015, zb), a3 = P(x - 0.29, by + 0.015, zb);
          r.quad(a0, a1, a2, a3, 'rgba(16,19,23,0.7)');
        }
      }
      // Three round radiator fans along the long hood.
      const fanStart = Math.min(zf - 1.2, zn + Math.max(6.5, len * 0.5));
      for (let i = 0; i < 3; i++) {
        const fz = fanStart + i * Math.min(2.8, Math.max(1.7, (zf - fanStart - 0.7) / 3));
        if (fz > zf - 0.5) break;
        const fp = P(x, Ht + 0.03, fz);
        if (!fp.vis) continue;
        const fr = 0.34 * fp.s;
        if (fr < 1) continue;
        ctx.fillStyle = '#1b1e23';
        ctx.beginPath();
        ctx.ellipse(fp.x, fp.y, fr, fr * 0.34, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#3c424b';
        ctx.beginPath();
        ctx.ellipse(fp.x, fp.y - fr * 0.06, fr * 0.8, fr * 0.26, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(170,180,194,0.28)';
        ctx.lineWidth = Math.max(1, fr * 0.08);
        ctx.stroke();
      }
      // Exhaust stack and roof beacon near the cab.
      const stZ = Math.min(zf - 0.6, zn + Math.max(5.2, len * 0.42));
      if (stZ > -5.5 && stZ < zf - 0.2) {
        const sp = P(x, Ht + 0.03, stZ);
        const sw = Math.max(2, 0.18 * sp.s), sh = Math.max(2, 0.12 * sp.s);
        ctx.fillStyle = '#1d2025';
        rr(ctx, sp.x - sw, sp.y - sh * 1.7, sw * 2, sh * 2.1, sh * 0.5);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,160,90,0.25)';
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y - sh * 1.55, sw * 0.8, sh * 0.45, 0, 0, TAU);
        ctx.fill();
      }
    }
  }

  // Drifting diesel exhaust trailing behind the stack.
  {
    const stackZ = Math.min(zf - 0.6, zn + Math.max(5.2, len * 0.42));
    if (stackZ > -5.2 && zf > stackZ) {
      const t = r.time;
      for (let i = 0; i < 5; i++) {
        const ph = (t * 0.42 + i / 5) % 1;
        const pz = stackZ + 0.5 + ph * 3.6;
        if (pz > 92) continue;
        const p = P(x + Math.sin(ph * 5 + i * 1.7) * 0.28, Ht + 0.32 + ph * 1.65, pz);
        if (!p.vis || p.s < 2) continue;
        const pr = (0.24 + ph * 0.58) * p.s;
        ctx.save();
        ctx.globalAlpha = (1 - ph) * 0.3 * r.fog(Math.max(0, pz));
        ctx.fillStyle = i % 2 ? '#b9a9a2' : '#7a7479';
        ctx.beginPath();
        ctx.arc(p.x, p.y, pr, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // Front face (near end of the train).
  if (zn > -5.98) {
    const pf = P(x, 0, zn);
    if (pf.vis) drawTrainFront(r, o, oncoming, pf.s, x, zn);
  }
  ctx.restore();
}

const lerp = (a, b, t) => a + (b - a) * t;

function drawTrainFront(r, o, oncoming, s, x, zn) {
  const ctx = r.ctx;
  const halfW = 0.7, Ht = o.height || 2.55;
  const left = r.proj(x - halfW, 0, zn).x, right = r.proj(x + halfW, 0, zn).x;
  const top = r.proj(x, Ht, zn).y, bottom = r.proj(x, 0.12, zn).y;
  const w = right - left, h = bottom - top;
  if (w < 2.5 || h < 2.5) return;
  void s;
  const rTop = Math.min(w * 0.12, h * 0.11);
  const body = () => { rr(ctx, left, top, w, h, rTop); };

  // Main body: charcoal cab with rounded shoulders.
  const g = ctx.createLinearGradient(0, top, 0, top + h);
  g.addColorStop(0, NX.bodyLight);
  g.addColorStop(0.28, NX.bodyMid);
  g.addColorStop(0.72, NX.body);
  g.addColorStop(1, NX.bodyDark);
  body();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  body();
  ctx.clip();

  // Top edge highlight and lower shadow.
  ctx.fillStyle = 'rgba(255,232,204,0.16)';
  ctx.fillRect(left, top, w, h * 0.045);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(left, top + h * 0.88, w, h * 0.12);

  // Roof/cab band.
  ctx.fillStyle = 'rgba(20,23,28,0.46)';
  ctx.fillRect(left, top, w, h * 0.09);

  // Number boards "7331" flanking the top headlight.
  const nbW = w * 0.2, nbH = Math.max(5, h * 0.095);
  for (const nx of [left + w * 0.2, left + w * 0.8]) {
    ctx.fillStyle = '#13161a';
    rr(ctx, nx - nbW / 2, top + h * 0.03, nbW, nbH, nbH * 0.18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(170,178,190,0.35)';
    ctx.lineWidth = Math.max(0.8, w * 0.007);
    ctx.stroke();
    if (w > 54) {
      ctx.fillStyle = '#e8e2d2';
      ctx.font = `700 ${Math.max(5, nbH * 0.72)}px "Barlow Condensed", Impact, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('7331', nx, top + h * 0.03 + nbH * 0.55);
    }
  }
  // Upper center headlight above the windshields.
  const topLampY = top + h * 0.085;
  ctx.fillStyle = '#1c1f24';
  ctx.beginPath(); ctx.arc(left + w * 0.5, topLampY, Math.max(2, w * 0.045), 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff0c8';
  ctx.beginPath(); ctx.arc(left + w * 0.5, topLampY, Math.max(1.3, w * 0.028), 0, TAU); ctx.fill();

  // Twin cab windshields.
  const wsY = top + h * 0.15, wsH = h * 0.215, wsW = w * 0.315, gap = w * 0.055;
  const wsX1 = left + w * 0.5 - gap / 2 - wsW;
  const wsX2 = left + w * 0.5 + gap / 2;
  for (const wx of [wsX1, wsX2]) {
    ctx.fillStyle = NX.glass;
    rr(ctx, wx, wsY, wsW, wsH, Math.min(w * 0.035, h * 0.03));
    ctx.fill();
    ctx.strokeStyle = 'rgba(198,206,218,0.42)';
    ctx.lineWidth = Math.max(1, w * 0.008);
    ctx.stroke();
    // Glass glare.
    ctx.save();
    ctx.beginPath(); rr(ctx, wx, wsY, wsW, wsH, Math.min(w * 0.035, h * 0.03)); ctx.clip();
    ctx.fillStyle = 'rgba(140,188,226,0.14)';
    ctx.beginPath();
    ctx.moveTo(wx + wsW * 0.15, wsY); ctx.lineTo(wx + wsW * 0.43, wsY);
    ctx.lineTo(wx + wsW * 0.23, wsY + wsH); ctx.lineTo(wx - wsW * 0.05, wsY + wsH);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // Orange waist stripe continuing around the cab.
  const bandY = top + h * 0.475, bandH = Math.max(3, h * 0.065);
  ctx.fillStyle = NX.orange;
  ctx.fillRect(left, bandY, w, bandH);
  ctx.fillStyle = 'rgba(255,176,112,0.32)';
  ctx.fillRect(left, bandY, w, Math.max(1, bandH * 0.28));
  ctx.fillStyle = 'rgba(50,16,6,0.42)';
  ctx.fillRect(left, bandY + bandH, w, Math.max(1, h * 0.012));

  // Orange "bloody nose" short hood.
  const hoodW = w * 0.58, hoodL = left + (w - hoodW) / 2, hoodR = hoodL + hoodW;
  const hoodT = top + h * 0.46, hoodB = top + h * 0.865;
  const hoodRr = Math.min(w * 0.1, h * 0.08);
  const hoodGrad = ctx.createLinearGradient(0, hoodT, 0, hoodB);
  hoodGrad.addColorStop(0, NX.orangeLight);
  hoodGrad.addColorStop(0.45, NX.orange);
  hoodGrad.addColorStop(1, NX.orangeDark);
  ctx.fillStyle = hoodGrad;
  rr(ctx, hoodL, hoodT, hoodW, hoodB - hoodT, hoodRr);
  ctx.fill();
  ctx.strokeStyle = '#58200a';
  ctx.lineWidth = Math.max(1, w * 0.014);
  ctx.stroke();
  // Hood top highlight.
  ctx.fillStyle = 'rgba(255,184,120,0.36)';
  rr(ctx, hoodL + hoodW * 0.06, hoodT + h * 0.012, hoodW * 0.88, Math.max(1.5, h * 0.025), hoodRr * 0.5);
  ctx.fill();
  // Hood panel seams and vents.
  ctx.fillStyle = 'rgba(84,28,8,0.4)';
  ctx.fillRect(hoodL + hoodW * 0.05, hoodT + h * 0.08, hoodW * 0.9, Math.max(1, h * 0.009));
  for (const vx of [hoodL + hoodW * 0.16, hoodR - hoodW * 0.16]) {
    ctx.fillStyle = 'rgba(70,24,8,0.35)';
    for (let k = 0; k < 3; k++) {
      ctx.fillRect(vx - w * 0.035, top + h * (0.58 + k * 0.035), w * 0.07, Math.max(1, h * 0.012));
    }
  }
  // Center nose headlight.
  const noseLightY = top + h * 0.60;
  const nlr = Math.max(1.8, w * 0.052);
  ctx.fillStyle = '#2a1d13';
  ctx.beginPath(); ctx.arc(left + w * 0.5, noseLightY, nlr * 1.45, 0, TAU); ctx.fill();
  const nlg = ctx.createRadialGradient(left + w * 0.5, noseLightY, 0, left + w * 0.5, noseLightY, nlr);
  nlg.addColorStop(0, '#fffbe8');
  nlg.addColorStop(0.6, '#ffe08a');
  nlg.addColorStop(1, '#ffb23f');
  ctx.fillStyle = nlg;
  ctx.beginPath(); ctx.arc(left + w * 0.5, noseLightY, nlr, 0, TAU); ctx.fill();
  // Marker lights on the hood shoulders.
  for (const mx of [hoodL + hoodW * 0.1, hoodR - hoodW * 0.1]) {
    ctx.fillStyle = '#3a2214';
    ctx.beginPath(); ctx.arc(mx, top + h * 0.55, Math.max(1.2, w * 0.018), 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffcf7a';
    ctx.beginPath(); ctx.arc(mx, top + h * 0.55, Math.max(0.8, w * 0.011), 0, TAU); ctx.fill();
  }

  // Steel pilot / snowplow at the bottom.
  const plowY = top + h * 0.845;
  ctx.fillStyle = '#343941';
  ctx.beginPath();
  ctx.moveTo(left + w * 0.04, plowY);
  ctx.lineTo(right - w * 0.04, plowY);
  ctx.lineTo(right - w * 0.11, top + h);
  ctx.lineTo(left + w * 0.11, top + h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#15181d';
  ctx.lineWidth = Math.max(1, w * 0.012);
  ctx.stroke();
  // Plow face highlights / ribs.
  ctx.strokeStyle = 'rgba(180,190,204,0.28)';
  ctx.lineWidth = Math.max(1, w * 0.01);
  for (const u of [0.26, 0.5, 0.74]) {
    ctx.beginPath();
    ctx.moveTo(left + w * u, plowY + h * 0.012);
    ctx.lineTo(left + w * (u - 0.04), top + h - h * 0.012);
    ctx.stroke();
  }
  // Coupler knuckle.
  ctx.fillStyle = '#1d2127';
  rr(ctx, left + w * 0.4, plowY - h * 0.02, w * 0.2, h * 0.085, Math.max(1.5, w * 0.025));
  ctx.fill();
  ctx.strokeStyle = '#6c7480';
  ctx.lineWidth = Math.max(1, w * 0.01);
  ctx.stroke();
  ctx.fillStyle = 'rgba(198,206,218,0.35)';
  ctx.fillRect(left + w * 0.43, plowY - h * 0.01, w * 0.14, Math.max(1, h * 0.012));

  // Handrails down both sides of the nose/cab.
  ctx.strokeStyle = 'rgba(186,195,208,0.72)';
  ctx.lineWidth = Math.max(1, w * 0.011);
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const rx = left + w * (side < 0 ? 0.065 : 0.935);
    const rx2 = left + w * (side < 0 ? 0.16 : 0.84);
    ctx.beginPath();
    ctx.moveTo(rx, top + h * 0.24);
    ctx.lineTo(rx, plowY + h * 0.02);
    ctx.lineTo(rx2, plowY + h * 0.02);
    ctx.stroke();
    // Small step under the cab.
    ctx.beginPath();
    ctx.moveTo(rx - side * w * 0.025, top + h * 0.74);
    ctx.lineTo(rx + side * w * 0.04, top + h * 0.74);
    ctx.stroke();
  }

  ctx.restore(); // end body clip

  // Body outline.
  body();
  ctx.strokeStyle = '#15181c';
  ctx.lineWidth = Math.min(5, Math.max(1.2, w * 0.018));
  ctx.stroke();

  // Headlight bloom, painted outside the body clip.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const bloomY = top + h * 0.60;
  const br = Math.max(1.8, w * 0.052);
  for (const [lx, ly, rr2] of [
    [left + w * 0.5, bloomY, br * (oncoming ? 11 : 5.5)],
    [left + w * 0.5, top + h * 0.085, Math.max(2, w * 0.035) * (oncoming ? 6 : 3.5)],
  ]) {
    const gr = ctx.createRadialGradient(lx, ly, rr2 * 0.08, lx, ly, rr2);
    gr.addColorStop(0, `rgba(255,232,170,${oncoming ? 0.85 : 0.42})`);
    gr.addColorStop(0.4, `rgba(255,190,100,${oncoming ? 0.28 : 0.12})`);
    gr.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(lx, ly, rr2, 0, TAU); ctx.fill();
  }
  if (oncoming) {
    // Twin beams sweeping toward the camera.
    for (const lx of [left + w * 0.34, left + w * 0.66]) {
      const beam = ctx.createLinearGradient(0, bloomY, 0, bloomY + h * 1.25);
      beam.addColorStop(0, 'rgba(255,236,176,0.34)');
      beam.addColorStop(1, 'rgba(255,200,110,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(lx - br * 0.8, bloomY);
      ctx.lineTo(lx + br * 0.8, bloomY);
      ctx.lineTo(lx + w * 0.36, bloomY + h * 1.25);
      ctx.lineTo(lx - w * 0.36, bloomY + h * 1.25);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}
