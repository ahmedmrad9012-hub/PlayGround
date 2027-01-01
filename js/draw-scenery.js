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
// Gradients are cached per resize (r._sceneryGrads is cleared in Renderer.resize).
function cgrad(r, key, build) {
  const cache = r._sceneryGrads || (r._sceneryGrads = {});
  let g = cache[key];
  if (!g) {
    g = build(r.ctx, r);
    cache[key] = g;
  }
  return g;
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

  let g = cgrad(r, 'sky', (c) => {
    const lg = c.createLinearGradient(0, -H * 0.08, 0, hz + 4);
    lg.addColorStop(0, '#071321');
    lg.addColorStop(0.3, '#182f4b');
    lg.addColorStop(0.55, '#4b4667');
    lg.addColorStop(0.76, '#b6564c');
    lg.addColorStop(0.92, '#f09252');
    lg.addColorStop(1, '#ffc773');
    return lg;
  });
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
  g = cgrad(r, 'sunDisc', (c) => {
    const lg = c.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    lg.addColorStop(0, '#fff4cf');
    lg.addColorStop(0.55, '#ffc169');
    lg.addColorStop(1, '#ef7c43');
    return lg;
  });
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

  // Slow flock of birds crossing the sunset.
  ctx.save();
  ctx.strokeStyle = 'rgba(24, 25, 38, 0.72)';
  ctx.lineWidth = Math.max(1.2, W * 0.0018);
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const speed = 10 + (i % 3) * 4;
    const bx = ((t * speed + i * 67) % (W + 140)) - 70 - camX * 6;
    const by = hz * (0.2 + (i % 3) * 0.08) + Math.sin(t * 0.6 + i * 1.9) * 9;
    const flap = Math.sin(t * 5.4 + i * 1.3) * (4 + (i % 2) * 1.5);
    const span = 4.5 + (i % 3) * 1.4;
    ctx.beginPath();
    ctx.moveTo(bx - span, by - flap * 0.5);
    ctx.quadraticCurveTo(bx - span * 0.4, by - flap, bx, by);
    ctx.quadraticCurveTo(bx + span * 0.4, by - flap, bx + span, by - flap * 0.5);
    ctx.stroke();
  }
  ctx.restore();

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
// Backdrop ground wash, drawn before trackside buildings so their bases are
// properly occluded by the station wall and ballast drawn afterwards.
export function drawGroundBase(r, game, state) {
  const ctx = r.ctx, W = r.W, H = r.H, hz = r.horizon;
  let g = cgrad(r, 'groundBase', (c) => {
    const lg = c.createLinearGradient(0, hz, 0, H + 30);
    lg.addColorStop(0, '#5d403e');
    lg.addColorStop(0.38, '#40363b');
    lg.addColorStop(1, '#1c1b22');
    return lg;
  });
  ctx.fillStyle = g;
  ctx.fillRect(-40, hz, W + 80, H - hz + 50);

  // Warm horizon glow on the ground.
  g = cgrad(r, 'groundGlow', (c) => {
    const rg = c.createRadialGradient(W / 2, hz, 0, W / 2, hz, Math.max(W, H) * 0.7);
    rg.addColorStop(0, 'rgba(255,163,95,0.32)');
    rg.addColorStop(0.45, 'rgba(255,130,80,0.1)');
    rg.addColorStop(1, 'rgba(255,120,80,0)');
    return rg;
  });
  ctx.fillStyle = g;
  ctx.fillRect(0, hz, W, H - hz);
}

export function drawGround(r, game, state) {
  const ctx = r.ctx, W = r.W, H = r.H, hz = r.horizon, scroll = state === 'menu' ? game.attract.scroll : game.dist;
  const zN = -4.8, zF = 165;

  const P = (x, y, z) => r.proj(x, y, z);
  const ballastGrad = cgrad(r, 'ballast', (c) => {
    const lg = c.createLinearGradient(0, hz, 0, H);
    lg.addColorStop(0, '#6f5750');
    lg.addColorStop(0.18, '#4d474d');
    lg.addColorStop(0.6, '#393840');
    lg.addColorStop(1, '#25242c');
    return lg;
  });
  let g = ballastGrad;

  // Ballast corridor.
  r.quad(P(-3.28, 0, zN), P(3.28, 0, zN), P(3.28, 0, zF), P(-3.28, 0, zF), ballastGrad);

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
    g = cgrad(r, 'wall', (c) => {
      const lg = c.createLinearGradient(0, hz, 0, H);
      lg.addColorStop(0, '#5d4a4a');
      lg.addColorStop(0.35, '#3e3c47');
      lg.addColorStop(1, '#252630');
      return lg;
    });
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
  g = cgrad(r, 'rail', (c) => {
    const lg = c.createLinearGradient(0, hz, 0, H);
    lg.addColorStop(0, '#ffe2ac');
    lg.addColorStop(0.3, '#c3c4c9');
    lg.addColorStop(0.62, '#8c929d');
    lg.addColorStop(1, '#646b78');
    return lg;
  });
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


// ---------------------------------------------------------------------------
// Trackside architecture: layered station warehouses, brick blocks, rooftop
// water tanks, animated vents/steam and animated platform travelers. Drawn
// before drawGround so the station wall naturally hides the building bases.
// ---------------------------------------------------------------------------
const BUILDING_PALETTES = [
  { wall0: '#8a533f', wall1: '#4a2f2d', trim: '#c98a5a', roof: '#2c2a34', window: '#ffd27a', dark: '#241c24' },
  { wall0: '#566273', wall1: '#2d3646', trim: '#9fb0c2', roof: '#1d2430', window: '#ffd58a', dark: '#161c26' },
  { wall0: '#947459', wall1: '#4e3f35', trim: '#d7b184', roof: '#302b32', window: '#ffe1a0', dark: '#2a2326' },
  { wall0: '#446f6d', wall1: '#263f46', trim: '#9cc7bd', roof: '#1f2c35', window: '#ffd88e', dark: '#152229' },
];

const SIGN_TEXTS = ['MANN CO.', 'RED FREIGHT', 'BLU LINE', 'GRAVEL PIT', '2FORT DEPOT', 'UPWARD'];

const TRAVELER_COLORS = ['#c25743', '#3f73a6', '#c99d47', '#5e8f68', '#916ba8', '#d9c6a4', '#b34f76', '#4e9a9a'];

function screenCircle(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.5, r), 0, TAU);
  ctx.fill();
}

export function drawBuildings(r, game, state) {
  const ctx = r.ctx, t = r.time;
  ctx.save();
  const scroll = state === 'menu' ? game.attract.scroll : game.dist;
  const P = (x, y, z) => r.proj(x, y, z);
  const sp = 17.5;

  // Draw far-to-near so closer facades overlap the blocks behind them.
  const blocks = [];
  for (const side of [-1, 1]) {
    const off = side < 0 ? 2.5 : 10.5;
    const k0 = Math.floor((scroll - 6 - off) / sp);
    for (let k = k0; k < k0 + 8; k++) {
      const zNear = k * sp + off - scroll;
      const zFar = zNear + sp - 2.6;
      if (zFar < -4 || zNear > 120) continue;
      blocks.push({ side, k, zNear, zFar });
    }
  }
  blocks.sort((a, b) => b.zNear - a.zNear);

  for (const b of blocks) {
    const { side, k, zNear, zFar } = b;
    const seed = k * 2 + (side > 0 ? 1 : 0);
    const hv = (n) => hash(seed * 17.31 + n * 5.77);
    const variant = Math.abs(seed) % BUILDING_PALETTES.length;
    const pal = BUILDING_PALETTES[variant];
    const innerX = side * (6.35 + hv(1) * 1.35);
    const depth = 4.2 + hv(2) * 3.2;
    const outerX = innerX + side * depth;
    const H = 4.2 + hv(3) * 4.4 + (variant === 1 ? 1.6 : 0) + (variant === 2 ? 0.8 : 0);
    const zN = Math.max(zNear, -4.7);
    if (zFar <= zN + 0.25) continue;
    const fog = r.fog(Math.max(0, (zN + zFar) * 0.5));

    // Inner wall facing the tracks.
    const baseA = P(innerX, 0, zN), baseB = P(innerX, 0, zFar);
    const topA = P(innerX, H, zN), topB = P(innerX, H, zFar);
    let g = ctx.createLinearGradient(0, topA.y, 0, baseA.y);
    g.addColorStop(0, hexA(pal.wall0, 0.96 * fog + 0.04));
    g.addColorStop(0.45, hexA(pal.wall1, fog));
    g.addColorStop(1, 'rgba(16,14,20,0.92)');
    r.quad(baseA, baseB, topB, topA, g);

    // Roof plane receding away from the tracks.
    const roofA = P(outerX, H, zN), roofB = P(outerX, H, zFar);
    r.quad(topA, topB, roofB, roofA, hexA(pal.roof, fog), 'rgba(12,14,20,0.45)', 1);
    // Warm sunset rim on the inner parapet.
    r.quad(P(innerX, H, zN), P(innerX, H, zFar), P(innerX, H + 0.22, zFar), P(innerX, H + 0.22, zN), hexA(pal.trim, 0.72 * fog));
    // Parapet edge cap.
    r.quad(P(innerX, H + 0.22, zN), P(outerX, H + 0.22, zN), P(outerX, H + 0.22, zFar), P(innerX, H + 0.22, zFar), 'rgba(20,18,26,0.32)');
    // Horizontal floor / cornice lines.
    for (const y of [H * 0.58, H * 0.84]) {
      r.quad(P(innerX, y, zN), P(innerX, y, zFar), P(innerX, y + 0.09, zFar), P(innerX, y + 0.09, zN), hexA(pal.dark, 0.36 * fog));
    }

    // Window grid with warm lit panes and occasional TV flicker.
    const span = zFar - zN;
    const cols = Math.max(2, Math.floor(span / 1.85));
    const rows = Math.max(1, Math.floor((H - 2.1) / 1.38));
    const colStep = span / cols;
    for (let c = 0; c < cols; c++) {
      const z0 = zN + 0.55 + c * colStep;
      const z1 = z0 + Math.min(0.82, colStep * 0.52);
      if (z1 > zFar - 0.2 || z1 < -3.5) continue;
      for (let row = 0; row < rows; row++) {
        const wy0 = 1.95 + row * 1.36;
        const wy1 = wy0 + 0.78;
        if (wy1 > H - 0.45) continue;
        const winHash = hash(seed * 9.1 + c * 3.3 + row * 7.9);
        const lit = winHash > 0.44;
        const flick = lit && winHash > 0.86 ? 0.72 + 0.28 * Math.sin(t * 7 + c * 2.1 + row) : 1;
        const fill = lit
          ? hexA(winHash > 0.66 ? pal.window : '#ffb060', (0.62 + hv(c + row * 3) * 0.32) * flick * fog)
          : `rgba(9,12,20,${0.62 * fog})`;
        r.quad(P(innerX, wy0, z0), P(innerX, wy0, z1), P(innerX, wy1, z1), P(innerX, wy1, z0), fill, hexA(pal.dark, 0.55 * fog), 1);
        // Window sill highlight.
        r.quad(P(innerX, wy0 - 0.07, z0 - 0.02), P(innerX, wy0 - 0.07, z1 + 0.02), P(innerX, wy0, z1 + 0.02), P(innerX, wy0, z0 - 0.02), hexA(pal.trim, 0.2 * fog));
      }
    }

    // Painted depot sign on some facades.
    if (variant === 1 || variant === 3) {
      const sN = zN + 1.1, sF = Math.min(zFar - 0.5, sN + span * 0.62);
      const sy0 = H - 1.12, sy1 = H - 0.48;
      if (sF > sN + 0.8 && sN > -2.5) {
        r.quad(P(innerX - side * 0.03, sy0, sN), P(innerX - side * 0.03, sy0, sF), P(innerX - side * 0.03, sy1, sF), P(innerX - side * 0.03, sy1, sN), 'rgba(13,18,27,0.9)', 'rgba(255,210,145,0.5)', 1);
        const mid = P(innerX - side * 0.04, (sy0 + sy1) / 2, (sN + sF) / 2);
        const label = SIGN_TEXTS[Math.abs(seed + variant) % SIGN_TEXTS.length];
        const fs = Math.min(34, (sy1 - sy0) * 0.6 * mid.s);
        if (mid.vis && fs > 4.5) {
          ctx.save();
          ctx.globalAlpha = 0.85 * fog;
          ctx.fillStyle = variant === 1 ? '#ffd48a' : '#bfe6dd';
          ctx.font = `400 ${fs}px Anton, Impact, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const tw = ctx.measureText(label).width;
          const maxW = Math.abs(P(innerX, 0, sF).x - P(innerX, 0, sN).x) * 0.8;
          if (tw > maxW && maxW > 1) {
            ctx.font = `400 ${fs * (maxW / tw)}px Anton, Impact, sans-serif`;
          }
          ctx.fillText(label, mid.x, mid.y);
          ctx.restore();
        }
      }
    }

    // Rooftop water tank (industrial / depot variants).
    if (variant !== 2 && H > 4.6) {
      const wtZ = zNear + 2.7 + hv(4) * 2.2;
      if (wtZ > -3.8 && wtZ < zFar - 1) {
        const wtX = outerX - side * (1.7 + hv(5) * 0.9);
        const wp = P(wtX, H, wtZ);
        if (wp.vis && wp.s > 2.2) {
          const s = wp.s;
          const tw = 1.75 * s, th = 1.5 * s, legH = 0.72 * s;
          // Support legs.
          ctx.strokeStyle = hexA(pal.dark, 0.9 * fog);
          ctx.lineWidth = Math.max(1, 0.11 * s);
          ctx.lineCap = 'round';
          for (const u of [-0.42, -0.14, 0.14, 0.42]) {
            ctx.beginPath();
            ctx.moveTo(wp.x + u * tw, wp.y);
            ctx.lineTo(wp.x + u * tw * 0.8, wp.y - legH);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.moveTo(wp.x - tw * 0.42, wp.y - legH * 0.25);
          ctx.lineTo(wp.x + tw * 0.4, wp.y - legH * 0.72);
          ctx.moveTo(wp.x + tw * 0.42, wp.y - legH * 0.25);
          ctx.lineTo(wp.x - tw * 0.4, wp.y - legH * 0.72);
          ctx.stroke();
          // Tank cylinder.
          const ty = wp.y - legH - th;
          const tg = ctx.createLinearGradient(wp.x - tw / 2, 0, wp.x + tw / 2, 0);
          tg.addColorStop(0, `rgba(32,30,40,${0.94 * fog})`);
          tg.addColorStop(0.42, hexA('#8b6b52', fog));
          tg.addColorStop(0.72, hexA('#5b463c', fog));
          tg.addColorStop(1, `rgba(24,22,30,${0.94 * fog})`);
          ctx.fillStyle = tg;
          rr(ctx, wp.x - tw / 2, ty, tw, th, tw * 0.1);
          ctx.fill();
          // Hoops.
          ctx.strokeStyle = `rgba(22,20,28,${0.45 * fog})`;
          ctx.lineWidth = Math.max(1, s * 0.045);
          for (const v of [0.22, 0.5, 0.78]) {
            ctx.beginPath();
            ctx.moveTo(wp.x - tw / 2, ty + th * v);
            ctx.lineTo(wp.x + tw / 2, ty + th * v);
            ctx.stroke();
          }
          // Conical cap.
          ctx.fillStyle = hexA(pal.roof, fog);
          ctx.beginPath();
          ctx.moveTo(wp.x - tw * 0.56, ty + 2);
          ctx.lineTo(wp.x, ty - th * 0.42);
          ctx.lineTo(wp.x + tw * 0.56, ty + 2);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = hexA(pal.trim, 0.35 * fog);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(wp.x - tw * 0.5, ty + 1);
          ctx.lineTo(wp.x, ty - th * 0.4);
          ctx.stroke();
        }
      }
    }

    // Rooftop vents and animated steam.
    const ventCount = variant === 0 || variant === 1 ? 2 : 1;
    for (let vi = 0; vi < ventCount; vi++) {
      const vz = zNear + 3.8 + vi * 4.1 + hv(6 + vi) * 1.6;
      if (vz < -3 || vz > zFar - 0.6) continue;
      const vx = outerX - side * (0.8 + hv(8 + vi) * 1.4);
      const vp = P(vx, H + 0.32, vz);
      if (!vp.vis || vp.s < 1.5) continue;
      const vw = Math.max(2, 0.34 * vp.s), vh = Math.max(2, 0.38 * vp.s);
      ctx.fillStyle = hexA('#3a3b46', 0.92 * fog);
      rr(ctx, vp.x - vw / 2, vp.y - vh, vw, vh, vw * 0.26);
      ctx.fill();
      ctx.fillStyle = hexA(pal.trim, 0.4 * fog);
      ctx.fillRect(vp.x - vw * 0.56, vp.y - vh - 1, vw * 1.12, Math.max(1, vh * 0.2));
      // Steam puffs drifting upward.
      if (vp.s > 4) {
        for (let i = 0; i < 4; i++) {
          const ph = (t * 0.16 + i / 4 + hv(10 + vi) + seed * 0.07) % 1;
          const pr = (0.1 + ph * 0.42) * vp.s;
          const px = vp.x + ph * vp.s * 0.55 + Math.sin(ph * 6 + vi * 2) * vp.s * 0.08;
          const py = vp.y - vh - ph * vp.s * 1.9;
          ctx.globalAlpha = (1 - ph) * 0.2 * fog;
          ctx.fillStyle = '#e6c7b2';
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }

    // Rooftop antenna / aerial array on a couple of blocks.
    if (variant === 1 && zNear > 4) {
      const ap = P(outerX - side * 2.4, H + 1.35, zNear + 6.2);
      if (ap.vis && ap.s > 2) {
        ctx.strokeStyle = hexA('#1a1d27', 0.85 * fog);
        ctx.lineWidth = Math.max(1, ap.s * 0.045);
        ctx.beginPath();
        ctx.moveTo(ap.x, ap.y);
        ctx.lineTo(ap.x, ap.y + ap.s * 1.35);
        ctx.moveTo(ap.x - ap.s * 0.32, ap.y + ap.s * 0.32);
        ctx.lineTo(ap.x + ap.s * 0.32, ap.y + ap.s * 0.32);
        ctx.moveTo(ap.x - ap.s * 0.2, ap.y + ap.s * 0.52);
        ctx.lineTo(ap.x + ap.s * 0.2, ap.y + ap.s * 0.52);
        ctx.stroke();
        const blink = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.7 + seed));
        screenCircle(ctx, ap.x, ap.y, Math.max(1.2, ap.s * 0.07), `rgba(255,92,64,${0.25 + blink * 0.75})`);
        ctx.fillStyle = `rgba(255,90,60,${0.12 * blink})`;
        ctx.beginPath();
        ctx.arc(ap.x, ap.y, Math.max(4, ap.s * 0.28), 0, TAU);
        ctx.fill();
      }
    }

    // Telegraph poles between buildings and the station wall.
    for (const pz of [zNear + 1.2, zNear + 10.4]) {
      if (pz < -4.2 || pz > 84) continue;
      const pxw = side * 5.86;
      const poleTop = r.proj(pxw, 5.15, pz);
      const poleBase = r.proj(pxw, 0.18, pz);
      if (!poleTop.vis || !poleBase.vis || poleTop.s < 2) continue;
      const s = poleTop.s;
      ctx.strokeStyle = `rgba(24,26,36,${0.85 * fog})`;
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1.2, s * 0.07);
      ctx.beginPath();
      ctx.moveTo(poleBase.x, poleBase.y);
      ctx.lineTo(poleTop.x, poleTop.y);
      ctx.moveTo(poleTop.x - s * 0.38, poleTop.y + s * 0.15);
      ctx.lineTo(poleTop.x + s * 0.38, poleTop.y + s * 0.15);
      ctx.stroke();
      // Ceramic insulators.
      ctx.fillStyle = `rgba(210,205,196,${0.55 * fog})`;
      for (const u of [-0.34, 0.34]) {
        ctx.beginPath();
        ctx.ellipse(poleTop.x + u * s, poleTop.y + s * 0.1, Math.max(1, s * 0.045), Math.max(1.5, s * 0.075), 0, 0, TAU);
        ctx.fill();
      }
      // Sagging wires to the next pole down the line.
      const next = r.proj(pxw, 5.05, pz + 9.2);
      if (next.vis) {
        ctx.strokeStyle = `rgba(22,24,34,${0.34 * fog})`;
        ctx.lineWidth = Math.max(0.8, s * 0.022);
        for (const u of [-0.34, 0.34]) {
          ctx.beginPath();
          ctx.moveTo(poleTop.x + u * s, poleTop.y + s * 0.1);
          ctx.quadraticCurveTo(
            (poleTop.x + next.x) / 2 + u * s * 0.7,
            (poleTop.y + next.y) / 2 + s * 0.55 + Math.sin(t * 1.8 + pz) * s * 0.04,
            next.x + u * next.s, next.y + next.s * 0.1,
          );
          ctx.stroke();
        }
      }
    }
  }
  ctx.restore();
}

export function drawPlatformLife(r, game, state) {
  const ctx = r.ctx, t = r.time;
  const scroll = state === 'menu' ? game.attract.scroll : game.dist;
  const P = (x, y, z) => r.proj(x, y, z);
  const sp = 12.5;

  // Collect passengers and platform props, then draw near-to-far per side.
  const people = [];
  for (const side of [-1, 1]) {
    const off = side < 0 ? 1.5 : 6.5;
    const k0 = Math.floor((scroll - 6 - off) / sp);
    for (let k = k0; k < k0 + 8; k++) {
      const z = k * sp + off - scroll;
      if (z < -4.2 || z > 78) continue;
      const seed = k * 2 + (side > 0 ? 1 : 0);
      const hv = (n) => hash(seed * 13.7 + n * 4.3);
      people.push({
        z, side, seed,
        x: side * (3.62 + hv(1) * 0.92),
        color: TRAVELER_COLORS[Math.abs(seed) % TRAVELER_COLORS.length],
        hat: hv(2) > 0.58,
        coat: hv(3) > 0.5,
        luggage: hv(4) > 0.62,
        tall: 0.92 + hv(5) * 0.17,
        phase: hv(6) * TAU,
        walk: hv(7) > 0.45,
      });
    }
  }
  // Platform crates / benches between passengers.
  const props = [];
  for (const side of [-1, 1]) {
    const off = side < 0 ? 5.5 : 10.5;
    const pk0 = Math.floor((scroll - 6 - off) / sp);
    for (let k = pk0; k < pk0 + 8; k++) {
      const z = k * sp + off - scroll;
      if (z < -4 || z > 70) continue;
      const seed = k * 3 + (side > 0 ? 2 : 0);
      props.push({
        z, side, seed,
        x: side * (4.35 + hash(seed * 5.1) * 0.42),
        bench: Math.abs(seed) % 3 === 0,
      });
    }
  }
  const all = people.map((p) => ({ ...p, kind: 'person' })).concat(props.map((p) => ({ ...p, kind: 'prop' })));
  all.sort((a, b) => b.z - a.z);

  for (const item of all) {
    const fog = r.fog(item.z);
    if (item.kind === 'prop') {
      const base = P(item.x, 0.18, item.z);
      if (!base.vis || base.s < 2) continue;
      const s = base.s;
      if (item.bench) {
        const bw = Math.max(5, 1.35 * s), bh = Math.max(3, 0.42 * s);
        ctx.save();
        ctx.globalAlpha = 0.9 * fog;
        // Bench back and seat.
        ctx.fillStyle = '#2c2a34';
        rr(ctx, base.x - bw / 2, base.y - bh * 1.9, bw, bh * 1.05, bh * 0.2);
        ctx.fill();
        ctx.fillStyle = '#6b4a35';
        rr(ctx, base.x - bw / 2, base.y - bh * 0.95, bw, bh * 0.5, bh * 0.14);
        ctx.fill();
        ctx.fillStyle = '#1c1b23';
        ctx.fillRect(base.x - bw * 0.42, base.y - bh * 0.46, Math.max(1, bw * 0.08), bh * 0.46);
        ctx.fillRect(base.x + bw * 0.34, base.y - bh * 0.46, Math.max(1, bw * 0.08), bh * 0.46);
        ctx.restore();
      } else {
        const cw = Math.max(4, 0.72 * s), ch = Math.max(4, 0.66 * s);
        ctx.save();
        ctx.globalAlpha = 0.92 * fog;
        ctx.fillStyle = '#6e4b2d';
        ctx.fillRect(base.x - cw / 2, base.y - ch, cw, ch);
        ctx.strokeStyle = '#3d2917';
        ctx.lineWidth = Math.max(1, s * 0.035);
        ctx.strokeRect(base.x - cw / 2, base.y - ch, cw, ch);
        ctx.beginPath();
        ctx.moveTo(base.x - cw / 2, base.y - ch * 0.5);
        ctx.lineTo(base.x + cw / 2, base.y - ch * 0.5);
        ctx.moveTo(base.x, base.y - ch);
        ctx.lineTo(base.x, base.y);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,206,150,0.22)';
        ctx.fillRect(base.x - cw / 2, base.y - ch, cw, Math.max(1, ch * 0.12));
        ctx.restore();
      }
      continue;
    }

    const p = item;
    const base = P(p.x, 0.18, p.z);
    if (!base.vis || base.s < 2.2) continue;
    const s = base.s;
    const h = 1.52 * p.tall * s;
    if (base.x < -80 || base.x > r.W + 80) continue;
    const stride = p.walk ? Math.sin(t * 6.2 + p.phase) : 0;
    const bob = p.walk ? Math.abs(Math.sin(t * 6.2 + p.phase)) * h * 0.025 : Math.sin(t * 1.3 + p.phase) * h * 0.012;
    const y = base.y - bob;

    ctx.save();
    ctx.globalAlpha *= 0.94 * fog;
    // Contact shadow.
    ctx.fillStyle = 'rgba(4,6,10,0.34)';
    ctx.beginPath();
    ctx.ellipse(base.x, base.y + 1, h * 0.24, h * 0.07, 0, 0, TAU);
    ctx.fill();
    // Legs.
    ctx.strokeStyle = '#1e202b';
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.4, h * 0.075);
    for (const dir of [-1, 1]) {
      const swing = stride * dir * h * 0.12;
      ctx.beginPath();
      ctx.moveTo(base.x + dir * h * 0.055, y - h * 0.36);
      ctx.lineTo(base.x + dir * h * 0.07 + swing, base.y - 1);
      ctx.stroke();
    }
    // Coat / torso.
    const torsoW = h * (p.coat ? 0.34 : 0.27);
    const torsoH = h * 0.42;
    ctx.fillStyle = p.color;
    rr(ctx, base.x - torsoW / 2, y - h * 0.78, torsoW, torsoH, torsoW * 0.32);
    ctx.fill();
    // Coat split highlight.
    ctx.fillStyle = 'rgba(255,236,205,0.14)';
    rr(ctx, base.x - torsoW * 0.32, y - h * 0.74, torsoW * 0.24, torsoH * 0.82, torsoW * 0.12);
    ctx.fill();
    // Arms.
    ctx.strokeStyle = p.color;
    ctx.lineWidth = Math.max(1.2, h * 0.065);
    const armSwing = stride * h * 0.08;
    ctx.beginPath();
    ctx.moveTo(base.x - torsoW * 0.42, y - h * 0.68);
    ctx.lineTo(base.x - torsoW * 0.52 - armSwing, y - h * 0.4);
    ctx.moveTo(base.x + torsoW * 0.42, y - h * 0.68);
    ctx.lineTo(base.x + torsoW * 0.52 + armSwing, y - h * 0.4);
    ctx.stroke();
    // Head.
    const headR = h * 0.105;
    const headY = y - h * 0.88;
    screenCircle(ctx, base.x, headY, headR, '#d6a278');
    // Hair / hat.
    if (p.hat) {
      ctx.fillStyle = '#232733';
      ctx.beginPath();
      ctx.ellipse(base.x, headY - headR * 0.62, headR * 1.35, headR * 0.42, 0, 0, TAU);
      ctx.fill();
      rr(ctx, base.x - headR * 0.72, headY - headR * 1.45, headR * 1.44, headR * 0.95, headR * 0.24);
      ctx.fill();
    } else {
      ctx.fillStyle = Math.abs(p.seed) % 3 === 0 ? '#3c2c25' : '#262a35';
      ctx.beginPath();
      ctx.arc(base.x, headY - headR * 0.18, headR * 0.94, Math.PI * 1.04, Math.PI * 1.96);
      ctx.fill();
    }
    // Suitcase.
    if (p.luggage) {
      const lx = base.x + torsoW * 0.85;
      const lw = h * 0.17, lh = h * 0.24;
      ctx.fillStyle = '#3b2b22';
      rr(ctx, lx - lw / 2, base.y - lh * 1.25, lw, lh, lw * 0.2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(226,186,130,0.45)';
      ctx.lineWidth = Math.max(1, h * 0.018);
      ctx.beginPath();
      ctx.arc(lx, base.y - lh * 1.25, lw * 0.34, Math.PI, 0);
      ctx.stroke();
    }
    ctx.restore();
  }
}

const LANE = [-1.55, 0, 1.55];

export function drawHaze(r) {
  const ctx = r.ctx, hz = r.horizon, H = r.H;
  const g = cgrad(r, 'haze', (c) => {
    const lg = c.createLinearGradient(0, hz - 10, 0, hz + Math.min(H * 0.26, 220));
    lg.addColorStop(0, 'rgba(255,176,106,0.5)');
    lg.addColorStop(0.3, 'rgba(255,148,94,0.2)');
    lg.addColorStop(1, 'rgba(255,140,90,0)');
    return lg;
  });
  ctx.fillStyle = g;
  ctx.fillRect(-20, hz - 10, r.W + 40, Math.min(H * 0.28, 240));
  const gg = cgrad(r, 'horizonLine', (c) => {
    const lg = c.createLinearGradient(0, 0, r.W, 0);
    lg.addColorStop(0, 'rgba(255,204,136,0)');
    lg.addColorStop(0.5, 'rgba(255,226,170,0.55)');
    lg.addColorStop(1, 'rgba(255,204,136,0)');
    return lg;
  });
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
