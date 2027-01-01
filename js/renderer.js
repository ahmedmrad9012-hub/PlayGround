// Canvas renderer: perspective projection, entity sorting, camera and frame orchestration.
import { CLASSES } from './classes.js';
import {
  drawSky, drawGroundBase, drawBuildings, drawGround, drawPlatformLife, drawHaze, drawLamp, drawGantry,
} from './draw-scenery.js';
import {
  drawScrap, drawPower, drawLow, drawHigh, drawTrain,
} from './draw-objects.js';
import {
  emitEffect, updateEffects, drawParticles, drawFloats, drawSpeedLines,
  drawScreenFx, spawnRunDust, drawHero, getUberTint,
} from './draw-effects.js';

export const CAM_DIST = 6.5;
const CAM_Y = 2.35;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const SIGN_NAMES = ['2FORT ST.', 'UPWARD', 'BADWATER', 'TEUFLAND', 'GRAVEL PIT', 'MANN CO.'];

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
    this.W = 390;
    this.H = 844;
    this.dpr = 1;
    this.portrait = true;
    this.f = 500;
    this.horizon = 250;
    this.groundY = 430;
    this.camX = 0;
    this.camY = CAM_Y;
    this.time = 0;
    this.particles = [];
    this.floats = [];
    this.shake = 0;
    this.flash = 0;
    this.dustTimer = 0;
    this.portraits = new Map();
    this._ents = [];
    this._lastSpeedState = -1;

    // Deterministic-ish star field and clouds for the twilight sky.
    this.stars = [];
    for (let i = 0; i < 54; i++) {
      this.stars.push({
        x: Math.random(),
        y: Math.random(),
        a: 0.35 + Math.random() * 0.55,
        r: Math.random(),
        p: Math.random() * TAU,
      });
    }
    this.clouds = [];
    for (let i = 0; i < 8; i++) {
      this.clouds.push({
        x: Math.random(),
        y: 0.16 + Math.random() * 0.52,
        w: 0.16 + Math.random() * 0.22,
        h: 0.028 + Math.random() * 0.042,
        a: 0.42 + Math.random() * 0.34,
        sp: 3.5 + Math.random() * 8,
      });
    }

    for (const cls of CLASSES) {
      const img = new Image();
      img.decoding = 'async';
      img.src = `assets/portraits/cut/${cls.id}.png`;
      img.onload = () => { img._ready = true; };
      this.portraits.set(cls.id, img);
    }

    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 120));
  }

  getPortrait(id) {
    return this.portraits.get(id) || null;
  }

  // Build the red ÜberCharge sprite overlay while still on the menu so the
  // first pickup during a run never pays a canvas-allocation hitch.
  warmUberTint(id) {
    const img = this.getPortrait(id);
    if (!img) return;
    if (img.complete && img.naturalWidth) {
      getUberTint(this, id, img);
    } else if (!img._uberWarm) {
      img._uberWarm = true;
      img.addEventListener('load', () => {
        img._uberWarm = false;
        if (img.naturalWidth) getUberTint(this, id, img);
      }, { once: true });
    }
  }

  resize() {
    const W = Math.max(240, this.canvas.clientWidth || window.innerWidth || 360);
    const H = Math.max(320, this.canvas.clientHeight || window.innerHeight || 640);
    // Cap the backing-store budget so high-DPR phones don't rasterize a huge canvas.
    let baseDpr = Math.min(window.devicePixelRatio || 1, 2);
    baseDpr = Math.min(baseDpr, Math.max(0.6, Math.sqrt(1_150_000 / (W * H))));
    this.W = W;
    this.H = H;
    this.baseDpr = baseDpr;
    // Under sustained stress allow a modest dip below 1x CSS px on
    // high-density displays; low-density displays can shrink further.
    this.minDpr = baseDpr > 1.05 ? 0.85 : Math.max(0.55, baseDpr * 0.78);
    this.quality = 1;
    this._emaDt = 0;
    this._slowAccum = 0;
    this._playElapsed = 0;
    this._applyDpr();
    this.portrait = H >= W * 1.05;
    this.f = this.portrait
      ? Math.min(W * 1.32, H * 0.62)
      : Math.min(W * 0.48, H * 1.05);
    this.horizon = Math.round(H * (this.portrait ? 0.30 : 0.31));
    this.groundY = this.horizon + CAM_Y * (this.f / CAM_DIST);
    // Gradients are tied to viewport size / projection scale.
    this._vignette = null;
    this._screenGrads = null;
    this._sceneryGrads = null;
    this._shadowGrads = null;
    this._auraGrads = null;
    this._boardGrads = null;
  }

  _applyDpr() {
    const floorQ = this.minDpr / this.baseDpr;
    this.quality = Math.max(floorQ, Math.min(1, this.quality));
    this.dpr = Math.max(this.minDpr, Math.min(this.baseDpr, this.baseDpr * this.quality));
    this.canvas.width = Math.max(1, Math.round(this.W * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.H * this.dpr));
  }

  setQuality(q) {
    this.quality = Math.max(0, Math.min(1, q));
    this._applyDpr();
  }

  // Dynamic resolution: step the backing store down when sustained gameplay
  // frames miss the 60fps budget, without touching menu crispness.
  noteFrame(dt, active) {
    if (!active || !(dt > 0)) {
      this._emaDt = 0;
      this._slowAccum = 0;
      this._playElapsed = 0;
      return;
    }
    const d = Math.min(dt, 0.06);
    this._playElapsed += d;
    this._emaDt = this._emaDt ? this._emaDt + (d - this._emaDt) * 0.08 : d;
    // Ignore startup warm-up frames, then only step down after a sustained
    // spell of sub-38fps frames (with fast frames actively paying the debt off).
    if (this._playElapsed > 0.8) {
      this._slowAccum = Math.max(0, this._slowAccum + d - 0.0175);
    }
    if (this._slowAccum > 0.12) {
      const floorQ = this.minDpr / this.baseDpr;
      if (this.quality > floorQ + 0.005) {
        // Scale toward the 54fps budget, but ignore borderline dips and only
        // take a step sized to the measured average instead of always forcing
        // the maximum cut.
        const desired = Math.sqrt((1 / 54) / this._emaDt);
        if (desired < 0.97) {
          const factor = clamp(desired, 0.68, 0.97);
          this.quality = Math.max(floorQ, this.quality * factor);
          const before = this.dpr;
          this._applyDpr();
          this._slowAccum = 0;
          if (this.dpr < before - 0.005) this._emaDt = 0;
        } else {
          this._slowAccum = 0.12;
        }
      } else {
        this._slowAccum = 0;
      }
    }
  }

  // ---------- Shared projection helpers ----------
  proj(x, y, z) {
    const d = z + CAM_DIST;
    if (d <= 0.72) return { x: 0, y: 0, s: 0, vis: false };
    const s = this.f / d;
    return {
      x: this.W * 0.5 + (x - this.camX) * s,
      y: this.horizon - (y - this.camY) * s,
      s,
      vis: true,
    };
  }

  fog(z) {
    const t = clamp(z / 96, 0, 1);
    return 1 - 0.56 * Math.pow(t, 1.18);
  }

  quad(a, b, c, d, fill, stroke, lw) {
    if (!a.vis || !b.vis || !c.vis || !d.vis) return;
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw || 1;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }

  screenUnit(p) {
    return p.s || 0;
  }

  // ---------- Effects bridge ----------
  resetFx() {
    this.particles.length = 0;
    this.floats.length = 0;
    this.shake = 0;
    this.flash = 0;
    this.dustTimer = 0;
  }

  update(dt, frozen = false) {
    updateEffects(this, dt, frozen);
  }

  emitEffect(evt, game) {
    emitEffect(this, evt, game);
  }

  spawnDust(hero, dt, state) {
    spawnRunDust(this, hero, dt, state);
  }

  // ---------- Frame ----------
  render(game, state, menuHero = null) {
    const ctx = this.ctx;
    const W = this.W, H = this.H;
    const hero = state === 'menu' ? menuHero : game.player;

    this.camX = (hero ? hero.x : 0) * (this.portrait ? 0.14 : 0.2);
    this.camY = CAM_Y + Math.min(2.2, Math.max(0, hero ? hero.y : 0)) * 0.14;
    this.groundY = this.horizon + this.camY * (this.f / CAM_DIST);

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';

    const sh = this.shake;
    const shX = sh > 0.05 ? Math.sin(this.time * 97.3) * sh : 0;
    const shY = sh > 0.05 ? Math.cos(this.time * 83.1) * sh * 0.8 : 0;

    ctx.save();
    ctx.translate(shX, shY);

    drawSky(this, game, state);
    drawGroundBase(this, game, state);
    drawBuildings(this, game, state);
    drawGround(this, game, state);
    drawPlatformLife(this, game, state);
    drawHaze(this);

    const scroll = state === 'menu' ? game.attract.scroll : game.dist;
    const ents = this._ents;
    ents.length = 0;

    // Trackside lamps.
    const lampSp = 12;
    const lampK0 = Math.floor((scroll - 6) / lampSp);
    for (let k = lampK0; k < lampK0 + 10; k++) {
      const z = k * lampSp + 4 - scroll;
      if (z > -4.6 && z < 96) ents.push({ z, kind: 'lamp', side: k % 2 === 0 ? -1 : 1 });
    }

    // Overhead station gantries.
    const ganSp = 36;
    const ganK0 = Math.floor((scroll - 18) / ganSp) - 1;
    for (let k = ganK0; k < ganK0 + 5; k++) {
      const z = k * ganSp + 18 - scroll;
      if (z > -5.4 && z < 100) {
        ents.push({
          z, kind: 'gantry', idx: k,
          name: SIGN_NAMES[((k % SIGN_NAMES.length) + SIGN_NAMES.length) % SIGN_NAMES.length],
        });
      }
    }

    // Obstacles, scrap and power-ups (attract items while on the menu).
    const lists = state === 'menu'
      ? [game.attract.items]
      : [game.obstacles, game.scraps, game.powers];
    for (const list of lists) {
      for (const it of list) {
        if (it.dead) continue;
        if (it.kind === 'obstacle') {
          if (it.type === 'low' || it.type === 'high') {
            if (it.z > -6.1 && it.z < 100) ents.push({ z: it.z, kind: it.type, o: it });
          } else if (it.z + it.len / 2 > -6.4 && it.z - it.len / 2 < 100) {
            ents.push({ z: it.z - it.len / 2, kind: 'train', o: it });
          }
        } else if (it.kind === 'scrap') {
          if (it.z > -7.4 && it.z < 99) ents.push({ z: it.z, kind: 'scrap', o: it });
        } else if (it.kind === 'power') {
          if (it.z > -7.4 && it.z < 99) ents.push({ z: it.z, kind: 'power', o: it });
        }
      }
    }

    if (hero) ents.push({ z: -0.02, kind: 'hero', hero });
    ents.sort((a, b) => b.z - a.z);

    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      switch (e.kind) {
        case 'lamp': drawLamp(this, e); break;
        case 'gantry': drawGantry(this, e); break;
        case 'low': drawLow(this, e.o); break;
        case 'high': drawHigh(this, e.o); break;
        case 'train': drawTrain(this, e.o); break;
        case 'scrap': drawScrap(this, e.o); break;
        case 'power': drawPower(this, e.o); break;
        case 'hero': drawHero(this, state, e.hero); break;
        default: break;
      }
    }

    // Speed streaks.
    if (state !== 'menu') {
      let intensity = clamp((game.speed - 12.2) / 9, 0, 0.6);
      if (game.powerups && game.powerups.bonk > 0) intensity = Math.max(intensity, 0.78);
      if (state === 'paused') intensity *= 0.5;
      drawSpeedLines(this, intensity);
    }

    drawParticles(this);
    drawFloats(this);
    ctx.restore();

    // Full-screen tints, flash, and vignette.
    drawScreenFx(this, game, state);
    if (!this._vignette) {
      const vg = ctx.createRadialGradient(
        W * 0.5, H * 0.5, Math.min(W, H) * 0.36,
        W * 0.5, H * 0.5, Math.max(W, H) * 0.8,
      );
      vg.addColorStop(0, 'rgba(4,7,12,0)');
      vg.addColorStop(1, 'rgba(4,7,12,0.42)');
      this._vignette = vg;
    }
    ctx.fillStyle = this._vignette;
    ctx.fillRect(0, 0, W, H);
  }
}

export { SIGN_NAMES };
