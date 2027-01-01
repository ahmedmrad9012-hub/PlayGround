// Scenery: sunset sky, wasteland skyline, rail corridor, trackside lamps and station gantries.
const TAU = Math.PI * 2;
const CD = 6.5; // camera distance used by the shared perspective projection
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const hexA = (hex, a) => {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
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

function cloud(ctx, x, y, w, h, alpha, lit = true) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#2a3049';
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.5, h * 0.6, 0, 0, TAU);
  ctx.ellipse(x - w * 0.22, y + h * 0.25, w * 0.32, h * 0.55, 0, 0, TAU);
  ctx.ellipse(x + w * 0.25, y + h * 0.15, w * 0.36, h * 0.75, 0, 0, TAU);
  ctx.ellipse(x - w * 0.42, y + h * 0.4, w * 0.22, h * 0.35, 0, 0, TAU);
  ctx.ellipse(x + w * 0.4, y + h * 0.42, w * 0.24, h * 0.35, 0, 0, TAU);
  ctx.fill();
  if (lit) {
    ctx.fillStyle = 'rgba(255,164,104,0.32)';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.04, y + h * 0.58, w * 0.4, h * 0.2, 0, 0, TAU);
    ctx.ellipse(x - w * 0.3, y + h * 0.55, w * 0.18, h * 0.12, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function ridge(ctx, W, baseY, shift, amp, freq, phase, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-80, baseY + 6);
  const step = Math.max(18, W / 34);
  for (let x = -80; x <= W + 80; x += step) {
    const u = ((x + shift) / W) * freq;
    const h = amp * (0.46 + 0.3 * Math.sin(u + phase) + 0.18 * Math.sin(u * 2.3 + phase * 1.7) + 0.08 * Math.sin(u * 4.1));
    ctx.lineTo(x, baseY - Math.max(1, h));
  }
  ctx.lineTo(W + 80, baseY + 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function mesa(ctx, cx, baseY, w, h, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.62, baseY + 4);
  ctx.lineTo(cx - w * 0.42, baseY - h * 0.72);
  ctx.lineTo(cx - w * 0.34, baseY - h);
  ctx.lineTo(cx + w * 0.3, baseY - h * 0.97);
  ctx.lineTo(cx + w * 0.4, baseY - h * 0.62);
  ctx.lineTo(cx + w * 0.6, baseY + 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawSky(r, game, state) {
  const ctx = r.ctx, W = r.W, H = r.H, hz = r.horizon, t = r.time, camX = r.camX;

  let g = ctx.createLinearGradient(0, -H * 0.08, 0, hz + 4);
  g.addColorStop(0, '#071321');
  g.addColorStop(0.3, '#182f4b');
  g.addColorStop(0.55, '#4b4667');
  g.addColorStop(0.76, '#b6564c');
  g.addColorStop(0.92, '#f09252');
  g.addColorStop(1, '#ffc773');
  ctx.fillStyle = g;
  ctx.fillRect(-40, -40, W + 80, hz + 44);

  // Stars in the twilight cap.
  ctx.fillStyle = '#fff1d6';
  for (const s of r.stars) {
    const y = s.y * hz * 0.62;
    if (y > hz * 0.5) continue;
    ctx.globalAlpha = s.a * (0.55 + 0.45 * Math.sin(t * (0.7 + s.r) + s.p));
    ctx.fillRect(((s.x * W - camX * 4) % W + W) % W, y, s.r > 0.7 ? 2 : 1.3, s.r > 0.7 ? 2 : 1.3);
  }
  ctx.globalAlpha = 1;

  // Low sun.
  const sunX = W * (r.portrait ? 0.72 : 0.7) - camX * 14;
  const sunY = hz - H * 0.012;
  const sunR = Math.min(W, H) * (r.portrait ? 0.105 : 0.115);
  g = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 4.4);
  g.addColorStop(0, 'rgba(255,214,142,0.58)');
  g.addColorStop(0.35, 'rgba(255,148,82,0.26)');
  g.addColorStop(1, 'rgba(255,120,70,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 4.4, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.rect(-40, -40, W + 80, hz + 2);
  ctx.clip();
  g = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
  g.addColorStop(0, '#fff4cf');
  g.addColorStop(0.55, '#ffc169');
  g.addColorStop(1, '#ef7c43');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, TAU);
  ctx.fill();
  // Retro haze bands across the lower sun.
  ctx.fillStyle = 'rgba(255,150,95,0.22)';
  ctx.fillRect(sunX - sunR, sunY + sunR * 0.18, sunR * 2, sunR * 0.08);
  ctx.fillRect(sunX - sunR, sunY + sunR * 0.42, sunR * 2, sunR * 0.13);
  ctx.restore();

  // Clouds.
  for (const c of r.clouds) {
    const span = W + 340;
    let x = (c.x * span + t * c.sp - camX * 10) % span;
    if (x < 0) x += span;
    x -= 170;
    const y = c.y * hz;
    const cw = c.w * W * (r.portrait ? 1.35 : 1);
    const ch = c.h * H;
    cloud(ctx, x, y, cw, ch, c.a, true);
  }

  // Desert ridges and mesas.
  ridge(ctx, W, hz + 2, camX * 18, H * (r.portrait ? 0.07 : 0.085), 5.2, 0.8, '#72475e', 0.62);
  ridge(ctx, W, hz + 3, camX * 30, H * (r.portrait ? 0.052 : 0.064), 3.4, 2.1, '#4a354d', 0.86);
  const mshift = -camX * 34;
  mesa(ctx, W * 0.16 + mshift, hz + 2, W * 0.19, H * 0.05, '#352f45', 0.96);
  mesa(ctx, W * 0.46 + mshift, hz + 2, W * 0.2, H * 0.068, '#392f44', 0.94);
  mesa(ctx, W * 0.9 + mshift, hz + 2, W * 0.22, H * 0.046, '#352f45', 0.96);

  // Distant industrial skyline.
  const sx = -camX * 40;
  ctx.save();
  ctx.translate(sx, 0);
  const base = hz + 3;
  ctx.fillStyle = '#1b2636';
  ctx.strokeStyle = '#1b2636';

  const blocks = [
    [0.015, 0.085, 0.036, 0], [0.095, 0.12, 0.042, 1], [0.245, 0.072, 0.05, 0],
    [0.465, 0.095, 0.036, 0], [0.56, 0.11, 0.044, 1], [0.7, 0.085, 0.045, 0],
    [0.795, 0.075, 0.032, 0],
  ];
  for (const [fx, fw, fh, kind] of blocks) {
    const x = fx * W, w = fw * W, h = fh * H;
    ctx.fillRect(x, base - h, w, h + 2);
    if (kind === 1) {
      // Sawtooth factory roof.
      const teeth = 4, tw = w / teeth;
      for (let i = 0; i < teeth; i++) {
        ctx.beginPath();
        ctx.moveTo(x + i * tw, base - h);
        ctx.lineTo(x + i * tw, base - h - tw * 0.55);
        ctx.lineTo(x + (i + 1) * tw, base - h);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ctx.fillRect(x + w * 0.1, base - h - Math.max(4, h * 0.1), w * 0.25, Math.max(4, h * 0.1));
    }
    // Lit windows.
    const cols = Math.max(2, Math.round(w / 16));
    const rows = Math.max(1, Math.round(h / 11));
    for (let c = 0; c < cols; c++) {
      for (let row = 0; row < rows; row++) {
        if (hash(fx * 100 + c * 7 + row * 13) > 0.72) {
          ctx.fillStyle = hash(c * 5 + row + fx * 90) > 0.5 ? 'rgba(255,208,126,0.72)' : 'rgba(255,164,96,0.55)';
          ctx.fillRect(x + (c + 0.3) * (w / cols), base - h + (row + 0.35) * (h / rows), Math.max(1.4, w / cols * 0.34), Math.max(1.4, h / rows * 0.3));
        }
      }
    }
    ctx.fillStyle = '#1b2636';
  }

  // Smokestacks.
  const stacks = [[0.205, 0.018, 0.1], [0.23, 0.015, 0.084], [0.652, 0.017, 0.095], [0.678, 0.014, 0.082]];
  for (const [fx, fw, fh] of stacks) {
    const x = fx * W, w = fw * W, h = fh * H;
    ctx.beginPath();
    ctx.moveTo(x, base + 2);
    ctx.lineTo(x + w * 0.16, base - h);
    ctx.lineTo(x + w * 0.84, base - h);
    ctx.lineTo(x + w, base + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,156,96,0.35)';
    ctx.fillRect(x + w * 0.08, base - h * 0.78, w * 0.84, 2);
    ctx.fillStyle = '#1b2636';
  }

  // Cooling tower.
  {
    const x = 0.9 * W, w = 0.08 * W, h = 0.076 * H;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.6, base + 2);
    ctx.quadraticCurveTo(x - w * 0.4, base - h * 0.45, x - w * 0.32, base - h);
    ctx.lineTo(x + w * 0.32, base - h);
    ctx.quadraticCurveTo(x + w * 0.4, base - h * 0.45, x + w * 0.6, base + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,160,100,0.22)';
    ctx.beginPath();
    ctx.ellipse(x, base - h, w * 0.32, Math.max(1, h * 0.055), 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1b2636';
  }

  // Water tower.
  {
    const x = 0.385 * W, w = 0.056 * W, top = base - H * 0.078;
    ctx.lineWidth = Math.max(1.5, W * 0.0022);
    ctx.strokeStyle = '#1b2636';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.28, base); ctx.lineTo(x - w * 0.18, top + H * 0.024);
    ctx.moveTo(x + w * 0.28, base); ctx.lineTo(x + w * 0.18, top + H * 0.024);
    ctx.moveTo(x - w * 0.24, base - H * 0.016); ctx.lineTo(x + w * 0.2, top + H * 0.03);
    ctx.moveTo(x + w * 0.24, base - H * 0.016); ctx.lineTo(x - w * 0.2, top + H * 0.03);
    ctx.stroke();
    ctx.fillStyle = '#1b2636';
    ctx.beginPath();
    ctx.ellipse(x, top + H * 0.016, w * 0.34, H * 0.02, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - w * 0.36, top + H * 0.018);
    ctx.lineTo(x, top - H * 0.008);
    ctx.lineTo(x + w * 0.36, top + H * 0.018);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,172,104,0.22)';
    ctx.fillRect(x - w * 0.3, top + H * 0.013, w * 0.6, 1.5);
  }

  // Mann Co. rooftop billboard (kept out of the title screen so it never fights the logo/tagline).
  if (state !== 'menu') {
    const bw = Math.min(W * 0.17, H * 0.25);
    const bh = Math.max(18, H * 0.043);
    const bx = W * 0.712, by = base - H * 0.142;
    ctx.strokeStyle = '#131c2a';
    ctx.lineWidth = Math.max(2, W * 0.004);
    ctx.beginPath();
    ctx.moveTo(bx + bw * 0.2, by + bh); ctx.lineTo(bx + bw * 0.2, base - H * 0.03);
    ctx.moveTo(bx + bw * 0.8, by + bh); ctx.lineTo(bx + bw * 0.8, base - H * 0.03);
    ctx.stroke();
    ctx.fillStyle = '#111a27';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = 'rgba(255,211,150,0.55)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
    ctx.fillStyle = '#ffd18c';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = bw < 118 ? 'MANN CO.' : 'MANN CO. FREIGHT';
    let fs = bh * 0.66;
    ctx.font = `400 ${fs}px Anton, Impact, sans-serif`;
    const tw = ctx.measureText(label).width;
    if (tw > bw * 0.84) {
      fs *= (bw * 0.84) / tw;
      ctx.font = `400 ${fs}px Anton, Impact, sans-serif`;
    }
    ctx.fillText(label, bx + bw / 2, by + bh * 0.54);
  }
  ctx.restore();

  // Drifting smoke plumes.
  const plumes = [[0.212, 0.1], [0.238, 0.084], [0.66, 0.095], [0.685, 0.082]];
  for (let s = 0; s < plumes.length; s++) {
    const [fx, fh] = plumes[s];
    const px = fx * W + sx, py = base - fh * H;
    for (let i = 0; i < 5; i++) {
      const ph = (t * 0.075 + i / 5 + s * 0.19) % 1;
      const puffR = (0.012 + ph * 0.038) * Math.min(W, H) * 0.52;
      ctx.globalAlpha = (1 - ph) * 0.2;
      ctx.fillStyle = '#d8b8a6';
      ctx.beginPath();
      ctx.arc(px + ph * W * 0.045 + Math.sin(ph * 5 + i) * 5, py - ph * H * 0.085, puffR, 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Blinking aviation beacons.
  for (let s = 0; s < stacks.length; s++) {
    const [fx, , fh] = stacks[s];
    const bx = fx * W + sx + 0.008 * W, by = base - fh * H - 3;
    const a = 0.45 + 0.55 * Math.abs(Math.sin(t * 2.4 + s * 1.3));
    ctx.fillStyle = `rgba(255,86,62,${a})`;
    ctx.beginPath();
    ctx.arc(bx, by, Math.max(1.5, W * 0.0022), 0, TAU);
    ctx.fill();
    ctx.fillStyle = `rgba(255,86,62,${a * 0.18})`;
    ctx.beginPath();
    ctx.arc(bx, by, Math.max(5, W * 0.011), 0, TAU);
    ctx.fill();
  }
}

function wallPoster(r, side, z, styleIdx, scroll) {
  const ctx = r.ctx;
  const x = side * 4.93;
  const y0 = 0.52, y1 = 1.32, len = 1.9;
  const P = (zz, yy) => r.proj(x, yy, zz);
  const a = P(z, y0), b = P(z + len, y0), c = P(z + len, y1), d = P(z, y1);
  if (!a.vis || !b.vis) return;
  const styles = [
    ['#a9382a', '#f2ddb6', '#2a1a16'],
    ['#1f587b', '#f2ddb6', '#142a3c'],
    ['#d9aa38', '#20242d', '#3a2a12'],
    ['#277f79', '#f2ddb6', '#163b3b'],
    ['#65398a', '#f2ddb6', '#2c1a3b'],
  ];
  const st = styles[styleIdx % styles.length];
  r.quad(a, b, c, d, st[0], st[2], Math.max(1, r.f * 0.012 / (z + CD)));
  const B = (u, v) => {
    const l = P(z + u * len, y0);
    const rt = P(z + u * len, y1);
    const far = P(z + len, y0);
    const ux = 1 - v;
    // Not a true bilinear map, but close enough at these distances: interpolate between near and far edges.
    const nearP = { x: lerp(a.x, d.x, v), y: lerp(a.y, d.y, v) };
    const farP = { x: lerp(b.x, c.x, v), y: lerp(b.y, c.y, v) };
    return { x: lerp(nearP.x, farP.x, u), y: lerp(nearP.y, farP.y, u) };
  };
  // Inner emblem block + bars, mapped onto the wall plane.
  const q = (u0, v0, u1, v1, color) => r.quad(B(u0, v0), B(u1, v0), B(u1, v1), B(u0, v1), color);
  q(0.12, 0.56, 0.88, 0.66, st[1]);
  q(0.12, 0.24, 0.88, 0.34, st[1]);
  if (styleIdx % 3 === 0) {
    q(0.3, 0.38, 0.7, 0.52, st[1]);
    q(0.4, 0.4, 0.6, 0.5, st[0]);
  } else if (styleIdx % 3 === 1) {
    q(0.24, 0.4, 0.36, 0.73, st[1]);
    q(0.42, 0.4, 0.54, 0.73, st[1]);
    q(0.6, 0.4, 0.72, 0.73, st[1]);
  } else {
    q(0.28, 0.4, 0.72, 0.66, st[1]);
    q(0.38, 0.44, 0.62, 0.62, st[0]);
  }
}
export function drawGround(r, game, state) {
  const ctx = r.ctx, W = r.W, H = r.H, hz = r.horizon, scroll = state === 'menu' ? game.attract.scroll : game.dist;
  const zN = -4.8, zF = 165;

  // Terrain/ground wash.
  let g = ctx.createLinearGradient(0, hz, 0, H + 30);
  g.addColorStop(0, '#5d403e');
  g.addColorStop(0.38, '#40363b');
  g.addColorStop(1, '#1c1b22');
  ctx.fillStyle = g;
  ctx.fillRect(-40, hz, W + 80, H - hz + 50);

  // Warm horizon glow on the ground.
  g = ctx.createRadialGradient(W / 2, hz, 0, W / 2, hz, Math.max(W, H) * 0.7);
  g.addColorStop(0, 'rgba(255,163,95,0.32)');
  g.addColorStop(0.45, 'rgba(255,130,80,0.1)');
  g.addColorStop(1, 'rgba(255,120,80,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, hz, W, H - hz);

  const P = (x, y, z) => r.proj(x, y, z);

  // Ballast corridor.
  g = ctx.createLinearGradient(0, hz, 0, H);
  g.addColorStop(0, '#6f5750');
  g.addColorStop(0.18, '#4d474d');
  g.addColorStop(0.6, '#393840');
  g.addColorStop(1, '#25242c');
  r.quad(P(-3.28, 0, zN), P(3.28, 0, zN), P(3.28, 0, zF), P(-3.28, 0, zF), g);

  // Per-lane dirt strips.
  for (let i = 0; i < 3; i++) {
    const cx = LANE[i];
    r.quad(P(cx - 0.78, 0.004, zN), P(cx + 0.78, 0.004, zN), P(cx + 0.78, 0.004, zF), P(cx - 0.78, 0.004, zF), i % 2 === 0 ? 'rgba(0,0,0,0.12)' : 'rgba(255,215,170,0.03)');
  }

  // Platforms and walls.
  for (const side of [-1, 1]) {
    const px0 = side * 3.24, px1 = side * 5.02;
    // Platform top.
    r.quad(P(px0, 0.18, zN), P(px1, 0.18, zN), P(px1, 0.18, zF), P(px0, 0.18, zF), '#4b4449');
    // Curb face.
    r.quad(P(px0, 0, zN), P(px0, 0.18, zN), P(px0, 0.18, zF), P(px0, 0, zF), '#29272d');
    // Safety line.
    r.quad(P(side * 3.26, 0.184, zN), P(side * 3.37, 0.184, zN), P(side * 3.37, 0.184, zF), P(side * 3.26, 0.184, zF), 'rgba(226,172,62,0.9)');
    // Wall face.
    g = ctx.createLinearGradient(0, hz, 0, H);
    g.addColorStop(0, '#5d4a4a');
    g.addColorStop(0.35, '#3e3c47');
    g.addColorStop(1, '#252630');
    r.quad(P(px1, 0.18, zN), P(px1, 1.62, zN), P(px1, 1.62, zF), P(px1, 0.18, zF), g);
    // Wall cap.
    r.quad(P(px1, 1.62, zN), P(px1 + side * 0.22, 1.62, zN), P(px1 + side * 0.22, 1.62, zF), P(px1, 1.62, zF), '#55515c');
    r.quad(P(px1 + side * 0.22, 1.62, zN), P(px1 + side * 0.22, 1.74, zN), P(px1 + side * 0.22, 1.74, zF), P(px1, 1.74, zF), '#3c3a45');
  }

  // Wall seams (stable in world space).
  const seamSp = 6.4;
  for (const side of [-1, 1]) {
    const mStart = Math.ceil((scroll + zN) / seamSp);
    for (let m = mStart; m < mStart + 28; m++) {
      const z = m * seamSp - scroll;
      if (z < zN || z > zF) continue;
      r.quad(P(side * 5.02, 0.18, z), P(side * 5.02, 1.62, z), P(side * 5.02, 1.62, z + 0.1), P(side * 5.02, 0.18, z + 0.1), 'rgba(9,11,18,0.3)');
    }
  }

  // Posters on the wall.
  // Positions scroll toward the camera with the world; index picks the artwork.
  for (const side of [-1, 1]) {
    const base = side < 0 ? 3 : 11;
    const startK = Math.floor((scroll - base - 90) / 24) - 1;
    for (let k = startK; k < startK + 8; k++) {
      const z = base + k * 24 - scroll;
      if (z < -4.6 || z > 92) continue;
      wallPoster(r, side, z, Math.abs(k * 2 + (side > 0 ? 1 : 0)), scroll);
    }
  }

  // Track sleepers.
  const sleSp = 2.35;
  const phase = ((scroll % sleSp) + sleSp) % sleSp;
  const nStart = Math.floor((-4.8 + phase) / sleSp);
  for (let n = 0; n < 42; n++) {
    const z = nStart * sleSp + n * sleSp - phase;
    if (z < -4.76) continue;
    if (z > 86) break;
    const z2 = z + 0.34;
    const shade = n % 2 === 0 ? '#4b3d38' : '#443733';
    for (let l = 0; l < 3; l++) {
      const cx = LANE[l];
      r.quad(P(cx - 0.66, 0.015, z), P(cx + 0.66, 0.015, z), P(cx + 0.66, 0.015, z2), P(cx - 0.66, 0.015, z2), shade);
      r.quad(P(cx - 0.66, 0.016, z2 - 0.05), P(cx + 0.66, 0.016, z2 - 0.05), P(cx + 0.66, 0.016, z2), P(cx - 0.66, 0.016, z2), 'rgba(255,206,156,0.14)');
    }
  }

  // Rails.
  g = ctx.createLinearGradient(0, hz, 0, H);
  g.addColorStop(0, '#ffe2ac');
  g.addColorStop(0.3, '#c3c4c9');
  g.addColorStop(0.62, '#8c929d');
  g.addColorStop(1, '#646b78');
  for (let l = 0; l < 3; l++) {
    const cx = LANE[l];
    for (const off of [-0.5, 0.5]) {
      const rx = cx + off;
      // Base plate.
      r.quad(P(rx - 0.1, 0.012, zN), P(rx + 0.1, 0.012, zN), P(rx + 0.1, 0.012, zF), P(rx - 0.1, 0.012, zF), '#1b1c24');
      // Rail head (two segments to keep perspective gradient smooth).
      r.quad(P(rx - 0.05, 0.07, zN), P(rx + 0.05, 0.07, zN), P(rx + 0.05, 0.07, zF), P(rx - 0.05, 0.07, zF), g);
      r.quad(P(rx - 0.05, 0.07, 30), P(rx + 0.05, 0.07, 30), P(rx + 0.05, 0.07, zF), P(rx - 0.05, 0.07, zF), 'rgba(255,225,180,0.34)');
      // Dark foot shadow next to each rail.
      r.quad(P(rx + 0.055, 0.02, zN), P(rx + 0.12, 0.02, zN), P(rx + 0.12, 0.02, zF), P(rx + 0.055, 0.02, zF), 'rgba(0,0,0,0.22)');
    }
  }
}

const LANE = [-1.55, 0, 1.55];

export function drawHaze(r) {
  const ctx = r.ctx, hz = r.horizon, H = r.H;
  const g = ctx.createLinearGradient(0, hz - 10, 0, hz + Math.min(H * 0.26, 220));
  g.addColorStop(0, 'rgba(255,176,106,0.5)');
  g.addColorStop(0.3, 'rgba(255,148,94,0.2)');
  g.addColorStop(1, 'rgba(255,140,90,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-20, hz - 10, r.W + 40, Math.min(H * 0.28, 240));
  const gg = ctx.createLinearGradient(0, 0, r.W, 0);
  gg.addColorStop(0, 'rgba(255,204,136,0)');
  gg.addColorStop(0.5, 'rgba(255,226,170,0.55)');
  gg.addColorStop(1, 'rgba(255,204,136,0)');
  ctx.fillStyle = gg;
  ctx.fillRect(0, hz - 1.5, r.W, 3);
}

export function drawLamp(r, item) {
  const ctx = r.ctx, z = item.z;
  if (z < -4.7 || z > 96) return;
  const x = item.side * 3.95;
  const s = r.f / (z + CD);
  const top = r.proj(x, 4.55, z);
  const bot = r.proj(x, 0.18, z);
  if (!top.vis || !bot.vis) return;
  ctx.save();
  ctx.globalAlpha *= r.fog(z);
  const lw = Math.max(1, 0.1 * s);
  ctx.strokeStyle = '#1b2431';
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bot.x, bot.y);
  ctx.lineTo(top.x, top.y);
  const armEnd = r.proj(x - item.side * 0.62, 4.66, z);
  ctx.quadraticCurveTo(top.x, top.y - 0.25 * s, armEnd.x, armEnd.y);
  ctx.stroke();
  // Pole highlight.
  ctx.strokeStyle = 'rgba(255,190,130,0.16)';
  ctx.lineWidth = Math.max(0.7, lw * 0.3);
  ctx.beginPath();
  ctx.moveTo(bot.x + lw * 0.25, bot.y);
  ctx.lineTo(top.x + lw * 0.25, top.y);
  ctx.stroke();
  // Lamp housing.
  const head = r.proj(x - item.side * 0.68, 4.56, z);
  const hw = Math.max(2.2, 0.2 * s), hh = Math.max(1.8, 0.11 * s);
  ctx.fillStyle = '#202938';
  rr(ctx, head.x - hw * 0.62, head.y - hh * 0.35, hw * 1.25, hh, hh * 0.45);
  ctx.fill();
  // Warm glow.
  ctx.globalCompositeOperation = 'lighter';
  const gr = ctx.createRadialGradient(head.x, head.y + hh * 0.4, 0, head.x, head.y + hh * 0.4, Math.max(12, 0.95 * s));
  gr.addColorStop(0, 'rgba(255,213,138,0.6)');
  gr.addColorStop(0.35, 'rgba(255,172,92,0.22)');
  gr.addColorStop(1, 'rgba(255,150,70,0)');
  ctx.fillStyle = gr;
  ctx.beginPath();
  ctx.arc(head.x, head.y + hh * 0.4, Math.max(12, 0.95 * s), 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,236,190,0.95)';
  ctx.beginPath();
  ctx.ellipse(head.x, head.y + hh * 0.32, hw * 0.42, hh * 0.3, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function drawGantry(r, item) {
  const ctx = r.ctx, z = item.z;
  if (z < -5.6 || z > 100) return;
  const s = r.f / (z + CD);
  ctx.save();
  ctx.globalAlpha *= r.fog(z);
  const P = (x, y) => r.proj(x, y, z);
  const line = (a, b, color, width) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, width * s);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };
  // Posts.
  for (const side of [-1, 1]) {
    const x = side * 3.98;
    r.quad(P(x - 0.1, 0, 0), P(x + 0.1, 0, 0), P(x + 0.08, 5.05, 0), P(x - 0.08, 5.05, 0), '#1d2632');
    r.quad(P(x - 0.035, 0.18, 0), P(x + 0.02, 0.18, 0), P(x + 0.02, 5.0, 0), P(x - 0.035, 5.0, 0), 'rgba(255,188,128,0.14)');
    // Foot.
    r.quad(P(x - 0.17, 0.18, 0), P(x + 0.17, 0.18, 0), P(x + 0.17, 0.32, 0), P(x - 0.17, 0.32, 0), '#151c27');
  }
  // Truss chords.
  r.quad(P(-4.1, 4.66, 0), P(4.1, 4.66, 0), P(4.1, 4.8, 0), P(-4.1, 4.8, 0), '#1e2834');
  r.quad(P(-4.1, 5.12, 0), P(4.1, 5.12, 0), P(4.1, 5.26, 0), P(-4.1, 5.26, 0), '#1e2834');
  // Diagonal webbing.
  const segs = 10;
  ctx.strokeStyle = '#273241';
  ctx.lineWidth = Math.max(1, 0.055 * s);
  ctx.beginPath();
  for (let i = 0; i < segs; i++) {
    const x0 = -4.0 + (8.0 * i) / segs;
    const x1 = -4.0 + (8.0 * (i + 1)) / segs;
    if (i % 2 === 0) {
      const a = P(x0, 4.8), b = P(x1, 5.12);
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    } else {
      const a = P(x0, 5.12), b = P(x1, 4.8);
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    }
  }
  ctx.stroke();

  // Signal lights.
  const lampCol = item.idx % 2 === 0 ? '255,196,78' : '92,228,142';
  for (const x of [-3.42, 3.42]) {
    const p = P(x, 4.94);
    if (s > 8) {
      ctx.fillStyle = '#0e141d';
      rr(ctx, p.x - Math.max(2, 0.11 * s), p.y - Math.max(3, 0.17 * s), Math.max(4, 0.22 * s), Math.max(6, 0.34 * s), Math.max(1, 0.05 * s));
      ctx.fill();
      ctx.fillStyle = `rgba(${lampCol},0.95)`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.3, 0.07 * s), 0, TAU);
      ctx.fill();
    }
  }

  // Hanging station sign.
  const name = item.name || '2FORT ST.';
  const center = P(0, 4.02);
  const sw = 3.25 * s, sh = 0.64 * s;
  if (center.vis && sw > 20) {
    // Hangers.
    const hl = P(-1.15, 4.78), hr = P(1.15, 4.78);
    const sTopL = { x: center.x - sw / 2 + sw * 0.12, y: center.y - sh / 2 };
    const sTopR = { x: center.x + sw / 2 - sw * 0.12, y: center.y - sh / 2 };
    line(hl, sTopL, '#151d29', 0.055);
    line(hr, sTopR, '#151d29', 0.055);
    // Two small downlights under the truss.
    for (const lx of [-2.2, 2.2]) {
      const lp = P(lx, 4.64);
      ctx.fillStyle = '#131a24';
      ctx.beginPath();
      ctx.ellipse(lp.x, lp.y, Math.max(2, 0.12 * s), Math.max(1.5, 0.06 * s), 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,220,150,0.85)';
      ctx.beginPath();
      ctx.ellipse(lp.x, lp.y + Math.max(1, 0.05 * s), Math.max(1.5, 0.07 * s), Math.max(0.8, 0.03 * s), 0, 0, TAU);
      ctx.fill();
    }
    const palette = [
      ['#a93326', '#f6e3bf', '#3a130c'],
      ['#16465f', '#f6e3bf', '#0b2434'],
      ['#e3cba2', '#2a211c', '#5a4630'],
    ];
    const pal = palette[((item.idx % 3) + 3) % 3];
    // Sign board with a clipped top-left corner for a transit-tile feel.
    const x0 = center.x - sw / 2, y0 = center.y - sh / 2, cut = Math.min(sw, sh) * 0.16;
    ctx.beginPath();
    ctx.moveTo(x0 + cut, y0);
    ctx.lineTo(x0 + sw, y0);
    ctx.lineTo(x0 + sw, y0 + sh);
    ctx.lineTo(x0, y0 + sh);
    ctx.lineTo(x0, y0 + cut);
    ctx.closePath();
    ctx.fillStyle = pal[0];
    ctx.fill();
    ctx.strokeStyle = pal[2];
    ctx.lineWidth = Math.max(1.5, sh * 0.06);
    ctx.lineJoin = 'round';
    ctx.stroke();
    // Inner border.
    ctx.strokeStyle = hexA(pal[1], 0.32);
    ctx.lineWidth = Math.max(1, sh * 0.028);
    ctx.strokeRect(x0 + sw * 0.035, y0 + sh * 0.1, sw * 0.93, sh * 0.8);
    // Bulbs at either end.
    ctx.fillStyle = pal[1];
    for (const bxp of [x0 + sw * 0.065, x0 + sw * 0.935]) {
      ctx.beginPath();
      ctx.arc(bxp, center.y, Math.max(1.2, sh * 0.035), 0, TAU);
      ctx.fill();
    }
    // Station name.
    ctx.fillStyle = pal[1];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let fs = sh * 0.56;
    ctx.font = `400 ${fs}px Anton, Impact, sans-serif`;
    const maxW = sw * 0.78;
    const tw = ctx.measureText(name).width;
    if (tw > maxW) {
      fs *= maxW / tw;
      ctx.font = `400 ${fs}px Anton, Impact, sans-serif`;
    }
    ctx.fillText(name, center.x, center.y + sh * 0.04);
  }
  ctx.restore();
}
