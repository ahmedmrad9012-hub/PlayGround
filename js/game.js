// Core endless-runner simulation: input, physics, collisions, pickups and pattern generation.
import {
  CLASS_BY_ID,
  POWER_BASE_DURATION,
  POWER_KEYS,
  CRIT_SCORE_MULT,
  MULTIPLIER,
  JETPACK_HEIGHT,
  SNEAKERS_JUMP_MULT,
} from './classes.js';

export const LANE_X = [-1.55, 0, 1.55];
export const VIEW_AHEAD = 96;

const JUMP_V = 8.2;
const GRAVITY = 23.5;
const SLIDE_TIME = 0.74;
const BASE_SPEED = 10.8;
const SPEED_RAMP = 0.0042;
const SPEED_MAX_ADD = 9.4;
const BONK_BOOST = 1.34;
const makePowers = () => Object.fromEntries(POWER_KEYS.map((k) => [k, 0]));
const SIGNS = ['2FORT ST.', 'UPWARD', 'BADWATER', 'TEUFLAND', 'GRAVEL PIT', 'MANN CO.'];

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class Game {
  constructor() {
    this.state = 'menu';
    this.t = 0;
    this.cls = CLASS_BY_ID.scout;
    this.player = this.makePlayer(this.cls);
    this.obstacles = [];
    this.scraps = [];
    this.powers = [];
    this.events = [];
    this.attract = { items: [], nextZ: 16, scroll: 0, seq: 0, preferLeft: false, powerIdx: 0 };
    this.buildAttract();
  }

  makePlayer(cls) {
    return {
      cls,
      lane: 1,
      x: 0,
      targetX: 0,
      y: 0,
      vy: 0,
      grounded: true,
      sliding: 0,
      slideOnLand: 0,
      jumpBuf: 0,
      airJumps: cls.airJumps,
      lean: 0,
      phase: 0,
      spin: 0,
      invuln: 0,
      invulnKind: null,
      dead: false,
      crashT: 0,
    };
  }

  // ---------- Attract / menu backdrop ----------
  setAttractLayout(preferLeft) {
    if (this.attract.preferLeft === preferLeft) return;
    this.attract.preferLeft = preferLeft;
    this.buildAttract();
  }

  buildAttract() {
    this.attract.items = [];
    this.attract.nextZ = 16;
    this.attract.seq = 0;
    this.attract.powerIdx = 0;
    while (this.attract.nextZ < VIEW_AHEAD + 40) this.addAttractChunk();
  }

  addAttractChunk() {
    const a = this.attract;
    const z = a.nextZ;
    const seq = a.seq;
    const laneA = a.preferLeft ? 0 : seq % 2 === 0 ? 2 : 0;
    const laneB = laneA === 0 ? 2 : 0;
    const team = seq % 2 === 0 ? 'red' : 'blue';
    const items = a.items;

    // Freight train on the side lane.
    const len = seq % 3 === 0 ? 22 : 16;
    items.push({
      kind: 'obstacle', type: 'train', lane: laneA, x: LANE_X[laneA],
      z: z + 14 + len / 2, len, height: 2.55, team, dead: false,
    });

    // A short coin trail and a floating power-up on the other side.
    const pTypes = POWER_KEYS;
    const ptype = pTypes[a.powerIdx++ % pTypes.length];
    const trailLane = a.preferLeft ? laneA : laneB;
    if (a.preferLeft) {
      for (let i = 0; i < 6; i++) this.pushScrap(items, laneB, z + 3 + i * 1.5, rnd(0.75, 0.9));
      this.pushPower(items, laneB, z + 21, ptype);
      for (let i = 0; i < 4; i++) this.pushScrap(items, laneB, z + 24 + i * 1.4, 0.95);
    } else {
      for (let i = 0; i < 7; i++) this.pushScrap(items, trailLane, z + 3 + i * 1.5, rnd(0.75, 0.9));
      this.pushPower(items, trailLane, z + 20, ptype);
    }

    // A jump crate with a coin arc on the side lane.
    const barrierZ = a.preferLeft ? z + 43 : z + 37;
    const barrierLane = a.preferLeft ? laneA : laneB;
    items.push({
      kind: 'obstacle', type: 'low', lane: barrierLane, x: LANE_X[barrierLane],
      z: barrierZ, len: 0.5, height: 0.92, dead: false,
    });
    const arcOffs = [-4.2, -2.8, -1.4, 0, 1.4, 2.8, 4.2];
    const arcYs = [0.82, 1.22, 1.58, 1.72, 1.58, 1.22, 0.82];
    arcOffs.forEach((off, i) => this.pushScrap(items, barrierLane, barrierZ + off, arcYs[i]));
    if (a.preferLeft) {
      // Let the center lane carry a few coins far ahead so the hero appears to chase them.
      for (let i = 0; i < 5; i++) this.pushScrap(items, trailLane, z + 56 + i * 1.5, 0.82);
    }
    a.nextZ = z + 74;
    a.seq++;
  }

  pushScrap(list, lane, z, y = 0.8) {
    list.push({ kind: 'scrap', lane, x: LANE_X[lane], y, z, phase: Math.random() * 6.283, dead: false });
  }

  pushPower(list, lane, z, type) {
    list.push({ kind: 'power', type, lane, x: LANE_X[lane], y: 1.15, z, phase: Math.random() * 6.283, dead: false });
  }

  updateAttract(dt) {
    const a = this.attract;
    const adv = 6.8 * dt;
    a.scroll += adv;
    for (const it of a.items) it.z -= adv;
    if (a.items.length && a.items[0].z < -12) a.items = a.items.filter((it) => it.z > -12);
    a.nextZ -= adv;
    let guard = 0;
    while (a.nextZ < VIEW_AHEAD + 16 && guard++ < 4) this.addAttractChunk();
    this.t += dt;
  }

  // ---------- Run lifecycle ----------
  startRun(cls) {
    this.cls = cls;
    this.state = 'playing';
    this.t = 0;
    this.dist = 0;
    this.speed = BASE_SPEED * cls.speedMult;
    this.score = 0;
    this.scrap = 0;
    this.streak = 0;
    this.heat = 1;
    this.maxHeat = 1;
    this.smashed = 0;
    this.nearMisses = 0;
    this.powerups = makePowers();
    this.player = this.makePlayer(cls);
    this.player.powerups = this.powerups;
    this.armor = cls.armor;
    this.reviveReady = cls.revive;
    this.feignReady = cls.feign;
    this.obstacles = [];
    this.scraps = [];
    this.powers = [];
    this.events = [];
    this.nextZ = 26;
    this.patternIndex = 0;
    this.powerCooldown = 4;
    this.lastPower = null;
    this.lastPattern = null;
    this.diff = 0;
    this.dead = false;
    this.lastCause = '';
    this.usedArmor = false;
    this.usedRevive = false;
    this.usedFeign = false;
    this.powerCount = 0;
    this.scrapMilestone = 0;
    this.speedLines = 0;
    this.generateUntil();
  }

  generateUntil() {
    let guard = 0;
    while (this.nextZ < VIEW_AHEAD && guard++ < 24) this.generatePattern();
  }

  // ---------- Input ----------
  move(dir) {
    const p = this.player;
    if (this.state !== 'playing' || p.dead) return;
    const n = clamp(p.lane + dir, 0, 2);
    if (n === p.lane) return;
    p.lane = n;
    p.targetX = LANE_X[n];
    this.events.push({ type: 'lane', dir });
  }

  jump() {
    const p = this.player;
    const cls = this.cls;
    if (this.state !== 'playing' || p.dead) return;
    if (this.powerups.jetpack > 0) return;
    const jumpBoost = cls.jumpMult * (this.powerups.sneakers > 0 ? SNEAKERS_JUMP_MULT : 1);
    if (p.sliding > 0) p.sliding = 0;
    if (p.grounded) {
      p.grounded = false;
      p.vy = JUMP_V * jumpBoost;
      p.airJumps = cls.airJumps;
      p.slideOnLand = 0;
      p.jumpBuf = 0;
      p.spin = 0;
      this.events.push({ type: 'jump' });
    } else if (p.airJumps > 0) {
      p.airJumps--;
      p.vy = JUMP_V * 0.94 * jumpBoost;
      p.spin = 1;
      p.jumpBuf = 0;
      this.events.push({ type: 'doubleJump' });
    } else {
      p.jumpBuf = 0.15;
    }
  }

  slide() {
    const p = this.player;
    if (this.state !== 'playing' || p.dead || this.powerups.jetpack > 0) return;
    if (!p.grounded) {
      // Fast-fall and roll on touchdown.
      p.vy = Math.min(p.vy, -16.5);
      p.slideOnLand = 0.3;
      p.jumpBuf = 0;
      this.events.push({ type: 'slide' });
      return;
    }
    if (p.sliding > 0) {
      if (p.sliding < 0.24) p.sliding = SLIDE_TIME;
      return;
    }
    p.sliding = SLIDE_TIME;
    p.slideOnLand = 0;
    this.events.push({ type: 'slide' });
  }

  // ---------- Simulation ----------
  update(dt) {
    if (this.state !== 'playing' || this.dead) return;
    dt = Math.min(dt, 0.05);
    this.t += dt;
    const cls = this.cls;
    const p = this.player;
    this.updatePlayer(dt, cls);

    const bonkActive = this.powerups.bonk > 0;
    const base = BASE_SPEED + Math.min(SPEED_MAX_ADD, this.dist * SPEED_RAMP);
    this.baseSpeed = base * cls.speedMult;
    this.speed = this.baseSpeed * (bonkActive ? BONK_BOOST : 1);
    this.diff = clamp(this.dist / 1700, 0, 1);
    const adv = this.speed * dt;
    this.dist += adv;
    this.score += adv * this.scoreFactor();

    // Generate ahead.
    this.nextZ -= adv;
    this.generateUntil();

    // Obstacles & collisions.
    this.updateObstacles(dt, adv);
    if (this.dead) return;

    // Power-ups.
    this.updatePowers(adv);
    if (this.dead) return;

    // Scrap.
    this.updateScraps(adv);
    if (this.dead) return;

    // Timers.
    for (const key of POWER_KEYS) {
      if (this.powerups[key] > 0) {
        this.powerups[key] -= dt;
        if (this.powerups[key] <= 0) {
          this.powerups[key] = 0;
          this.events.push({ type: 'powerExpired', power: key });
        }
      }
    }
    if (p.invuln > 0) {
      p.invuln -= dt;
      if (p.invuln <= 0) {
        p.invuln = 0;
        p.invulnKind = null;
      }
    }
  }

  scoreFactor() {
    const crit = this.powerups.crit > 0 ? CRIT_SCORE_MULT : 1;
    const mult = this.powerups.multiplier > 0 ? MULTIPLIER : 1;
    return this.heat * crit * mult * this.cls.scoreMult;
  }

  updatePlayer(dt, cls) {
    const p = this.player;
    const k = 1 - Math.exp(-dt * 19);
    p.x += (p.targetX - p.x) * k;
    if (Math.abs(p.targetX - p.x) < 0.003) p.x = p.targetX;
    const wantLean = clamp((p.targetX - p.x) * 0.24, -0.25, 0.25);
    p.lean += (wantLean - p.lean) * Math.min(1, dt * 13);

    if (p.jumpBuf > 0) p.jumpBuf = Math.max(0, p.jumpBuf - dt);

    if (this.powerups.jetpack > 0) {
      // Jetpack: lift smoothly above every obstacle and hold altitude.
      p.grounded = false;
      p.sliding = 0;
      p.slideOnLand = 0;
      p.spin = 0;
      p.jumpBuf = 0;
      p.vy = 0;
      p.y += (JETPACK_HEIGHT - p.y) * Math.min(1, dt * 5.2);
      if (p.y > JETPACK_HEIGHT + 0.02) p.y = JETPACK_HEIGHT;
    } else if (!p.grounded) {
      p.vy -= GRAVITY * dt;
      p.y += p.vy * dt;
      if (p.spin > 0) p.spin = Math.max(0, p.spin - dt / 0.44);
      if (p.y <= 0) {
        const impact = -p.vy;
        p.y = 0;
        p.vy = 0;
        p.grounded = true;
        p.airJumps = cls.airJumps;
        p.spin = 0;
        this.events.push({ type: 'land', impact });
        if (p.slideOnLand > 0) {
          p.slideOnLand = 0;
          p.sliding = SLIDE_TIME * 0.92;
          this.events.push({ type: 'slide' });
        }
        if (p.jumpBuf > 0) {
          p.jumpBuf = 0;
          this.jump();
        }
      }
    } else {
      if (p.sliding > 0) {
        p.sliding -= dt;
        if (p.sliding <= 0) {
          p.sliding = 0;
          this.events.push({ type: 'slideEnd' });
        }
      }
      if (p.jumpBuf > 0) {
        p.jumpBuf = 0;
        this.jump();
      }
    }
    p.phase += dt * (6.4 + this.speed * 0.52) * (p.grounded ? 1 : 0.45);
  }

  updateObstacles(dt, adv) {
    const p = this.player;
    let anyDead = false;
    for (const o of this.obstacles) {
      if (o.dead) { anyDead = true; continue; }
      const extra = o.type === 'oncoming' ? o.extraSpeed || 0 : 0;
      const move = adv + extra * dt;
      const zBefore = o.z;
      const zAfter = zBefore - move;
      o.z = zAfter;
      const half = o.len / 2;
      const margin = 0.3;
      const overlaps = zAfter - half - margin <= 0 && zBefore + half + margin >= 0;
      if (overlaps) {
        const laneX = LANE_X[o.lane];
        const dx = Math.abs(p.x - laneX);
        const hitWidth = o.type === 'train' || o.type === 'oncoming' ? 0.86 : 0.77;
        if (dx < hitWidth) {
          let safe = false;
          if (this.powerups.jetpack > 0) safe = true;
          else if (o.type === 'low') safe = p.y > 0.6;
          else if (o.type === 'high') safe = p.sliding > 0 && p.y < 0.26;
          if (!safe && !o.smashedSafe) {
            this.resolveProtection(o);
            if (this.dead) return;
            if (!o.dead) {
              this.crash(o);
              return;
            }
          }
        } else if (!o.passed && dx < 1.95) {
          // A clean pass in an adjacent lane (lanes are 1.55 apart) counts as a near miss.
          o.passed = true;
          const pts = Math.round(25 * this.scoreFactor());
          this.score += pts;
          this.nearMisses++;
          this.events.push({ type: 'nearMiss', otype: o.type, lane: o.lane, x: laneX, z: 0.2, points: pts });
        }
      }
      if (o.dead || zAfter + half < -10) anyDead = true;
    }
    if (anyDead) this.obstacles = this.obstacles.filter((o) => !o.dead && o.z + o.len / 2 >= -10);
  }

  resolveProtection(o) {
    const p = this.player;
    if (this.powerups.uber > 0) {
      this.smash(o, 'uber');
      return;
    }
    if (p.invuln > 0) {
      this.smash(o, p.invulnKind || 'invuln');
      return;
    }
    if (this.powerups.hoverboard > 0) {
      this.powerups.hoverboard = 0;
      this.startInvuln(1.35, 'hover');
      this.smash(o, 'hover');
      this.events.push({ type: 'hoverSave' });
      return;
    }
    if (this.reviveReady) {
      this.reviveReady = false;
      this.usedRevive = true;
      this.startInvuln(3.0, 'revive');
      this.smash(o, 'revive');
      this.events.push({ type: 'revive' });
      return;
    }
    if (this.feignReady) {
      this.feignReady = false;
      this.usedFeign = true;
      this.startInvuln(2.5, 'feign');
      this.smash(o, 'feign');
      this.events.push({ type: 'feign' });
      return;
    }
    if (this.armor > 0) {
      this.armor--;
      this.usedArmor = true;
      this.startInvuln(1.6, 'armor');
      this.smash(o, 'armor');
      this.events.push({ type: 'armor' });
    }
  }

  startInvuln(seconds, kind) {
    const p = this.player;
    p.invuln = seconds;
    p.invulnKind = kind;
    this.streak = 0;
    this.heat = 1;
    this.events.push({ type: 'heatReset' });
  }

  smash(o, source) {
    if (o.dead) return;
    o.dead = true;
    const big = o.type === 'train' || o.type === 'oncoming';
    const pts = Math.round((big ? 100 : 40) * this.scoreFactor());
    this.score += pts;
    this.smashed++;
    this.events.push({
      type: 'smash', otype: o.type, lane: o.lane, x: LANE_X[o.lane],
      z: Math.max(0.2, Math.min(3.2, o.z)), points: pts, source, first: this.smashed === 1, big,
    });
  }

  crash(o) {
    const p = this.player;
    p.dead = true;
    p.crashT = 0;
    p.sliding = 0;
    p.invuln = 0;
    this.dead = true;
    this.state = 'dying';
    this.powerups = makePowers();
    p.powerups = this.powerups;
    const causes = {
      train: 'Clipped by a freight train.',
      oncoming: 'Head-on with the express.',
      low: 'Tripped over a Mann Co. crate.',
      high: 'Forgot to slide under the low beam.',
    };
    this.lastCause = causes[o.type] || 'Took a wrong turn.';
    this.events.push({
      type: 'crash', otype: o.type, lane: o.lane, x: LANE_X[o.lane],
      z: Math.max(0.3, Math.min(2.2, o.z)), xHit: o.x != null ? o.x : LANE_X[o.lane],
    });
  }

  updateDying(dt) {
    if (!this.dead) return;
    dt = Math.min(dt, 0.05);
    const p = this.player;
    p.crashT += dt;
    this.t += dt;
    this.speed = Math.max(0, this.speed - 44 * dt);
    const adv = this.speed * dt;
    this.dist += adv;
    for (const o of this.obstacles) o.z -= adv;
    for (const s of this.scraps) s.z -= adv;
    for (const w of this.powers) w.z -= adv;
    for (const it of this.attract.items) it.z -= adv; // only used on menu; harmless
  }

  updatePowers(adv) {
    const p = this.player;
    const cls = this.cls;
    let anyDead = false;
    for (const w of this.powers) {
      if (w.dead) { anyDead = true; continue; }
      w.z -= adv;
      const dx = Math.abs(w.x - p.x);
      if (Math.abs(w.z) < 0.9 && dx < 0.86) {
        w.dead = true;
        anyDead = true;
        let dur = POWER_BASE_DURATION[w.type] * cls.powerMult;
        if (w.type === 'crit') dur *= cls.critMult;
        this.powerups[w.type] = Math.max(this.powerups[w.type], dur);
        const pts = 50;
        this.score += pts;
        this.powerCount++;
        this.events.push({
          type: 'power', power: w.type, duration: dur, x: w.x, y: w.y,
          z: Math.max(0.2, w.z), points: pts,
        });
      } else if (w.z < -8) {
        anyDead = true;
      }
    }
    if (anyDead) this.powers = this.powers.filter((w) => !w.dead && w.z >= -8);
  }

  updateScraps(adv) {
    const p = this.player;
    const cls = this.cls;
    const sy = p.y + (p.sliding > 0 ? 0.35 : 0.8);
    const bonk = this.powerups.bonk > 0;
    const magnet = this.powerups.magnet > 0;
    const jetpack = this.powerups.jetpack > 0;
    const critActive = this.powerups.crit > 0;
    let anyDead = false;
    for (const s of this.scraps) {
      if (s.dead) { anyDead = true; continue; }
      s.z -= adv;
      if (s.z < -8) { anyDead = true; continue; }
      const dx = Math.abs(s.x - p.x);
      const dz = Math.abs(s.z);
      const dy = Math.abs(s.y - sy);
      let take = false;
      if (magnet && s.z < 10.5 && s.z > -1.7 && dx < 3.35) take = true;
      else if (jetpack && s.z < 2.2 && s.z > -1.4 && dx < 0.78) take = true;
      else if (bonk && s.z < 7.2 && s.z > -1.6) take = true;
      else if (cls.autoPull && s.z > -1.3 && s.z < 2.2 && dx < 1.75 && s.y < 2.5) take = true;
      else if (dx < 0.72 * cls.magnetMult && dz < 0.98 && dy < 1.08) take = true;
      if (!take) continue;

      s.dead = true;
      anyDead = true;
      let value = 1;
      if (cls.doubleChance > 0 && Math.random() < cls.doubleChance) value = 2;
      this.streak++;
      const newHeat = Math.min(5, 1 + Math.floor(this.streak / 12));
      const prevHeat = this.heat;
      if (newHeat > prevHeat) {
        this.heat = newHeat;
        this.maxHeat = Math.max(this.maxHeat, newHeat);
        this.events.push({ type: 'heatUp', heat: newHeat });
      }
      const gain = Math.round(10 * value * this.scoreFactor());
      this.scrap += value;
      this.score += gain;
      this.events.push({
        type: 'scrap', x: s.x, y: s.y, z: Math.max(0.1, s.z), value, gain,
        streak: this.streak, heat: this.heat, crit: critActive, pulled: bonk || magnet || jetpack || cls.autoPull,
      });
    }
    if (anyDead) this.scraps = this.scraps.filter((s) => !s.dead && s.z >= -8);
  }

  // ---------- Pattern generation ----------
  generatePattern() {
    const z = this.nextZ;
    const diff = this.diff;
    const idx = this.patternIndex;
    let type = 'intro';
    if (idx > 0) {
      const weights = [
        ['coins', idx < 3 ? 2.2 : 1.15],
        ['single', this.dist < 70 ? 3.0 : 2.0],
        ['double', this.dist < 55 ? 0 : 1.05 + diff],
        ['slalom', this.dist < 95 ? 0.45 : 1.7],
        ['train', this.dist < 45 ? 1.0 : 2.2],
        ['trainDouble', this.dist < 140 || diff < 0.1 ? 0 : 1.0 + diff],
        ['mixed', diff < 0.28 ? 0 : 0.85 + diff * 0.75],
        ['oncoming', this.dist < 220 || this.diff < 0.12 ? 0 : 0.8 + diff * 0.3],
      ];
      let total = 0;
      for (const w of weights) {
        if (w[0] === this.lastPattern) w[1] *= 0.42;
        if (w[0] === 'trainDouble' && this.lastPattern === 'train') w[1] *= 0.65;
        total += w[1];
      }
      let r = Math.random() * total;
      for (const w of weights) {
        r -= w[1];
        if (r <= 0) { type = w[0]; break; }
      }
    }
    this.lastPattern = type;
    this.patternIndex++;

    switch (type) {
      case 'intro': this.patternIntro(z); break;
      case 'coins': this.patternCoins(z, diff); break;
      case 'single': this.patternSingle(z, diff); break;
      case 'double': this.patternDouble(z, diff); break;
      case 'slalom': this.patternSlalom(z, diff); break;
      case 'train': this.patternTrain(z, diff); break;
      case 'trainDouble': this.patternTrainDouble(z, diff); break;
      case 'mixed': this.patternMixed(z, diff); break;
      case 'oncoming': this.patternOncoming(z, diff); return;
      default: this.patternCoins(z, diff);
    }
    const gap = Math.max(9, 13.5 - diff * 1.5 + Math.random() * 3);
    this.nextZ = this.nextEnd + gap;
  }

  patternIntro(z) {
    // Coin trail, a readable first crate, then an ÜberCharge to smash through.
    this.coinLine(1, z, 9, 1.25, 0.82);
    const bz = z + 16.5;
    this.addObstacle('low', 1, bz);
    this.coinArc(1, bz);
    if (this.addPower(z + 25, 1, 'uber')) this.lastPower = 'uber';
    this.powerCooldown = 4;
    this.lastPower = 'uber';
    this.nextEnd = z + 27;
  }

  patternCoins(z, diff) {
    const lane = Math.floor(Math.random() * 3);
    const count = 12 + Math.floor(Math.random() * 5);
    this.coinLine(lane, z + 1, count, 1.32, 0.82);
    // A second, shorter lane gives the player something to weave for.
    const lane2 = (lane + (Math.random() < 0.5 ? 1 : 2)) % 3;
    if (lane2 !== lane) {
      const n2 = 5 + Math.floor(Math.random() * 3);
      this.coinLine(lane2, z + 10, n2, 1.25, 0.98);
      this.addPower(z + 11, lane2);
    } else {
      this.addPower(z + 9, lane);
    }
    this.nextEnd = z + count * 1.32 + 2;
  }

  patternSingle(z, diff) {
    const lane = Math.floor(Math.random() * 3);
    const kind = Math.random() < 0.56 ? 'low' : 'high';
    const oz = z + 10.5;
    this.addObstacle(kind, lane, oz);
    if (kind === 'low') this.coinArc(lane, oz);
    else this.coinLowLine(lane, oz, 6);
    const frees = [0, 1, 2].filter((l) => l !== lane);
    const free = pick(frees);
    const other = frees.find((l) => l !== free);
    this.coinLine(free, z + 1, 11, 1.35, 0.82);
    if (Math.random() < 0.5) this.coinLine(other, oz + 4, 4, 1.3, 0.82);
    this.addPower(oz + 5, free);
    this.nextEnd = oz + 4.5;
  }

  patternDouble(z, diff) {
    const free = Math.floor(Math.random() * 3);
    const blocked = [0, 1, 2].filter((l) => l !== free);
    const oz = z + 10.5;
    const kinds = blocked.map(() => (Math.random() < 0.52 ? 'low' : 'high'));
    blocked.forEach((lane, i) => {
      this.addObstacle(kinds[i], lane, oz);
      if (kinds[i] === 'low') this.coinArc(lane, oz);
      else this.coinLowLine(lane, oz, 6);
    });
    this.coinLine(free, z + 1, 13, 1.28, 0.82);
    this.addPower(oz + 5, free);
    this.nextEnd = oz + 4.5;
  }

  patternSlalom(z, diff) {
    const seqs = [[0, 1, 2], [2, 1, 0], [0, 2, 1], [2, 0, 1], [1, 0, 2], [1, 2, 0]];
    const seq = pick(seqs);
    const spacing = 8.6 - diff * 1.0;
    for (let i = 0; i < 3; i++) {
      const oz = z + 8 + i * spacing;
      const lane = seq[i];
      const kind = Math.random() < 0.5 ? 'low' : 'high';
      this.addObstacle(kind, lane, oz);
      if (kind === 'low') this.coinArc(lane, oz);
      else this.coinLowLine(lane, oz, 5);
      const guideLane = seq[(i + 2) % 3];
      const start = i === 0 ? z + 1.5 : z + 8 + (i - 1) * spacing + 2.4;
      const count = i === 0 ? 5 : 4;
      const span = (i === 0 ? spacing - 3.2 : spacing - 3.2);
      this.coinLine(guideLane, start, count, span / count, 0.82);
    }
    const lastZ = z + 8 + 2 * spacing;
    const afterLane = seq[(2 + 2) % 3];
    this.coinLine(afterLane, lastZ + 2.6, 3, 1.1, 0.82);
    this.addPower(lastZ + 5.5, seq[1]);
    this.nextEnd = lastZ + 4.2;
  }

  patternTrain(z, diff) {
    const lane = Math.floor(Math.random() * 3);
    const len = 13 + Math.floor(Math.random() * 3) * 4 + (Math.random() < diff * 0.5 ? 4 : 0);
    const team = Math.random() < 0.5 ? 'red' : 'blue';
    this.obstacles.push({
      kind: 'obstacle', type: 'train', lane, x: LANE_X[lane], z: z + len / 2,
      len, height: 2.55, team, dead: false, passed: false, smashedSafe: false,
    });
    const frees = [0, 1, 2].filter((l) => l !== lane);
    const main = pick(frees);
    const count = Math.floor((len - 2) / 1.65);
    this.coinLine(main, z + 1.5, count, 1.65, 0.82);
    const other = frees.find((l) => l !== main);
    this.coinLine(other, z + 2, Math.max(3, Math.floor(count / 2)), 1.8, 0.82);
    if (Math.random() < 0.6) {
      const bz = z + len + 4.6;
      const kind = Math.random() < 0.5 ? 'low' : 'high';
      this.addObstacle(kind, lane, bz);
      if (kind === 'low') this.coinArc(lane, bz);
      this.nextEnd = bz + 1.5;
    } else {
      this.nextEnd = z + len;
    }
    this.addPower(z + len * 0.56, main);
  }

  patternTrainDouble(z, diff) {
    const free = Math.floor(Math.random() * 3);
    const blocked = [0, 1, 2].filter((l) => l !== free);
    const lens = blocked.map(() => 13 + Math.floor(Math.random() * 3) * 4);
    const maxLen = Math.max(...lens);
    blocked.forEach((lane, i) => {
      this.obstacles.push({
        kind: 'obstacle', type: 'train', lane, x: LANE_X[lane], z: z + lens[i] / 2,
        len: lens[i], height: 2.55, team: i === 0 ? 'red' : 'blue', dead: false, passed: false, smashedSafe: false,
      });
    });
    const count = Math.floor((maxLen - 1.5) / 1.6);
    this.coinLine(free, z + 1.5, count, 1.6, 0.82);
    this.addPower(z + maxLen * 0.52, free);
    this.nextEnd = z + maxLen;
  }

  patternMixed(z, diff) {
    const lanes = [0, 1, 2].sort(() => Math.random() - 0.5);
    const trainLane = lanes[0];
    const barrierLane = lanes[1];
    const freeLane = lanes[2];
    const len = 13 + Math.floor(Math.random() * 3) * 4;
    const team = Math.random() < 0.5 ? 'red' : 'blue';
    this.obstacles.push({
      kind: 'obstacle', type: 'train', lane: trainLane, x: LANE_X[trainLane], z: z + len / 2,
      len, height: 2.55, team, dead: false, passed: false, smashedSafe: false,
    });
    const kind = Math.random() < 0.5 ? 'low' : 'high';
    const bz = z + len * 0.55;
    this.addObstacle(kind, barrierLane, bz);
    if (kind === 'low') this.coinArc(barrierLane, bz);
    else this.coinLowLine(barrierLane, bz, 5);
    const count = Math.floor((len - 1) / 1.6);
    this.coinLine(freeLane, z + 1.5, count, 1.6, 0.82);
    this.addPower(z + len * 0.5, freeLane);
    this.nextEnd = z + len;
  }

  patternOncoming(z, diff) {
    const lane = Math.floor(Math.random() * 3);
    const oz = z + 58;
    const extraSpeed = 9 + diff * 4;
    this.obstacles.push({
      kind: 'obstacle', type: 'oncoming', lane, x: LANE_X[lane], z: oz,
      len: 18, height: 2.62, team: 'red', extraSpeed, dead: false, passed: false, smashedSafe: false,
    });
    const frees = [0, 1, 2].filter((l) => l !== lane);
    // Guide the player away from the oncoming lane.
    const a = frees[Math.floor(Math.random() * 2)];
    const b = frees.find((l) => l !== a);
    this.events.push({ type: 'oncoming', lane, z: oz });
    this.coinLine(a, z + 3, 15, 1.55, 0.82);
    for (let i = 0; i < 7; i++) this.pushScrap(this.scraps, a, z + 30 + i * 1.55, 0.82);
    this.addPower(z + 22, a);
    for (let i = 0; i < 16; i++) this.pushScrap(this.scraps, b, z + 44 + i * 1.55, 0.82);
    // Leave the track clear until the express has passed.
    this.nextEnd = z + 108;
    this.nextZ = this.nextEnd + 8;
    this.patternIndex++;
    this.lastPattern = 'oncoming';
  }

  // ---------- Spawn helpers ----------
  addObstacle(type, lane, z) {
    const len = type === 'low' ? 0.5 : 0.46;
    this.obstacles.push({
      kind: 'obstacle', type, lane, x: LANE_X[lane], z, len,
      height: type === 'low' ? 0.92 : 1.7, dead: false, passed: false, smashedSafe: false,
    });
  }

  addPower(z, lane, forceType = null) {
    if (!forceType) {
      if (this.powerCooldown > 0) {
        this.powerCooldown--;
        return false;
      }
    }
    let type = forceType;
    if (!type) {
      const pool = POWER_KEYS.filter((t) => t !== this.lastPower);
      type = pool[Math.floor(Math.random() * pool.length)];
      if (this.powerCount === 0 && !this.lastPower) type = 'bonk';
      // Keep the classic TF2 power-ups slightly more common than the Subway-style extras.
      if (!forceType && Math.random() < 0.28) {
        type = ['uber', 'bonk', 'crit'][Math.floor(Math.random() * 3)];
      }
    }
    this.powers.push({
      kind: 'power', type, lane, x: LANE_X[lane], y: 1.15, z,
      phase: Math.random() * 6.283, dead: false,
    });
    this.lastPower = type;
    if (!forceType) this.powerCooldown = 4 + Math.floor(Math.random() * 3);
    return true;
  }

  coinLine(lane, startZ, count, spacing, y = 0.8) {
    for (let i = 0; i < count; i++) {
      this.pushScrap(this.scraps, lane, startZ + i * spacing, y + Math.sin(i * 0.7) * 0.035);
    }
  }

  coinArc(lane, z) {
    const offs = [-4.2, -2.8, -1.4, 0, 1.4, 2.8, 4.2];
    const ys = [0.82, 1.22, 1.58, 1.72, 1.58, 1.22, 0.82];
    offs.forEach((off, i) => this.pushScrap(this.scraps, lane, z + off, ys[i]));
  }

  coinLowLine(lane, z, count) {
    const start = z - ((count - 1) * 0.95) / 2;
    this.coinLine(lane, start, count, 0.95, 0.42);
  }

  getSignName(worldIndex) {
    return SIGNS[((worldIndex % SIGNS.length) + SIGNS.length) % SIGNS.length];
  }

  drainEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }
}
