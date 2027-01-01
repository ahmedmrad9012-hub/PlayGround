// Application controller: UI, input, audio hooks, run lifecycle and the frame loop.
import { Game, LANE_X } from './game.js';
import { CLASSES, CLASS_BY_ID, POWER_INFO, POWER_KEYS, voiceFile } from './classes.js';
import { AudioEngine } from './audio.js';
import { Renderer } from './renderer.js';

const $ = (id) => document.getElementById(id);

const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(`railrush.${key}`);
      return raw == null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(`railrush.${key}`, JSON.stringify(value));
    } catch { /* storage unavailable */ }
  },
};

// ---------- Core objects ----------
const canvas = $('stage');
const game = new Game();
const audio = new AudioEngine();
const renderer = new Renderer(canvas);

// ---------- DOM references ----------
const el = {
  app: $('app'),
  menu: $('menu'),
  hud: $('hud'),
  pause: $('pause'),
  gameover: $('gameover'),
  roster: $('roster'),
  selPortrait: $('sel-portrait'),
  selRole: $('sel-role'),
  selName: $('sel-name'),
  selTrait: $('sel-trait'),
  selDesc: $('sel-desc'),
  selStats: $('sel-stats'),
  bestScore: $('best-score'),
  btnSfx: $('btn-sfx'),
  btnMusic: $('btn-music'),
  btnSfx2: $('btn-sfx2'),
  btnMusic2: $('btn-music2'),
  btnPlay: $('btn-play'),
  btnPause: $('btn-pause'),
  btnResume: $('btn-resume'),
  btnRestartPause: $('btn-restart-pause'),
  btnQuit: $('btn-quit'),
  btnAgain: $('btn-again'),
  btnChange: $('btn-change'),
  hudPortrait: $('hud-portrait'),
  hudName: $('hud-name'),
  hudScore: $('hud-score'),
  hudHeat: $('hud-heat'),
  heatMeter: $('heat-meter'),
  heatPips: Array.from(document.querySelectorAll('#heat-pips i')),
  hudScrap: $('hud-scrap'),
  hudDist: $('hud-dist'),
  controls: $('controls'),
  warn: $('warn'),
  warnLane: $('warn-lane'),
  toast: $('toast'),
  toastTitle: $('toast-title'),
  toastSub: $('toast-sub'),
  resScore: $('res-score'),
  resDist: $('res-dist'),
  resScrap: $('res-scrap'),
  resSmash: $('res-smash'),
  resBest: $('res-best'),
  overCause: $('over-cause'),
  overKicker: $('over-kicker'),
  newBest: $('new-best'),
};

const powerChips = {};
const powerBars = {};
for (const chip of document.querySelectorAll('.power-chip')) {
  const key = chip.dataset.power;
  powerChips[key] = chip;
  powerBars[key] = chip.querySelector('.power-bar b');
}

// ---------- Persistent data ----------
let best = store.get('best', { score: 0, dist: 0, cls: '' });
if (!best || typeof best.score !== 'number') best = { score: 0, dist: 0, cls: '' };
let settings = {
  sfx: store.get('sfx', true) !== false,
  music: store.get('music', true) !== false,
};
audio.setEnabled(settings.sfx);
audio.setMusicEnabled(settings.music);

const savedClassId = store.get('class', 'scout');
let selectedId = CLASS_BY_ID[savedClassId] ? savedClassId : 'scout';
let selectedCls = CLASS_BY_ID[selectedId];

// ---------- Runtime state ----------
let app = 'menu'; // 'menu' | 'playing' | 'paused' | 'dying' | 'gameover'
let dyingT = 0;
let lastTs = 0;
let raf = 0;
let scrapPulse = 0;
let scorePulse = 0;
let lastVoiceAt = -1e9;
const initialPowerMap = (v) => Object.fromEntries(POWER_KEYS.map((k) => [k, v]));
let powerMax = initialPowerMap(1);
let runFlags = { flawless: false, lastman: false, smash8: false, smash16: false, smash28: false };
const toastState = { t: 0, dur: 0 };
const hudCache = {
  score: '', scrap: '', dist: '', heat: -1, pipsKey: '', warnOn: false, warnKey: '',
  scrapScale: -1, scoreScale: -1,
  powerOn: initialPowerMap(false),
  powerLow: initialPowerMap(false),
  powerRatio: initialPowerMap(-1),
};
const rosterBtns = new Map();

const formatScore = (n) => Math.floor(Number(n) || 0).toLocaleString('en-US');
const show = (node) => node.classList.remove('is-hidden');
const hide = (node) => node.classList.add('is-hidden');

// ---------- Voices ----------
function classVoice(kind, { minGap = 1.6, ignoreGate = false } = {}) {
  if (!audio.enabled) return;
  const now = performance.now();
  if (!ignoreGate && now - lastVoiceAt < minGap * 1000) return;
  lastVoiceAt = now;
  audio.playVoice(voiceFile(selectedCls.id, kind), { gain: 0.9, duck: true });
}

function announcer(file, { minGap = 1.8 } = {}) {
  if (!audio.enabled) return;
  const now = performance.now();
  if (now - lastVoiceAt < minGap * 1000) return;
  lastVoiceAt = now;
  audio.playVoice(file, { gain: 0.95, duck: true });
}

function announcerOnce(file, flag, minGap = 0.2) {
  if (runFlags[flag]) return;
  runFlags[flag] = true;
  if (!audio.enabled) return;
  lastVoiceAt = performance.now();
  audio.playVoice(file, { gain: 0.95, duck: true });
  void minGap;
}

// ---------- Menu / class selection ----------
function buildRoster() {
  el.roster.innerHTML = '';
  rosterBtns.clear();
  for (const cls of CLASSES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'roster-btn';
    btn.dataset.cls = cls.id;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-label', `Select ${cls.name}`);
    btn.style.setProperty('--accent', cls.accent);
    const img = document.createElement('img');
    img.src = `assets/portraits/cut/${cls.id}.png`;
    img.alt = '';
    img.draggable = false;
    const label = document.createElement('span');
    label.textContent = cls.short;
    btn.append(img, label);
    btn.addEventListener('click', () => selectClass(cls.id, true));
    el.roster.appendChild(btn);
    rosterBtns.set(cls.id, btn);
  }
  syncRoster();
}

function syncRoster() {
  for (const [id, btn] of rosterBtns) {
    const on = id === selectedId;
    btn.classList.toggle('sel', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
    btn.tabIndex = on ? 0 : -1;
  }
}

function renderClassInfo() {
  const cls = selectedCls;
  el.menu.style.setProperty('--accent', cls.accent);
  el.selPortrait.src = `assets/portraits/cut/${cls.id}.png`;
  el.selPortrait.alt = `${cls.name} portrait`;
  el.selRole.textContent = cls.role;
  el.selName.textContent = cls.name;
  el.selTrait.textContent = cls.traitShort;
  el.selDesc.textContent = cls.desc;
  const defs = [['SPD', cls.stats.speed], ['JMP', cls.stats.jump], ['SCR', cls.stats.scrap]];
  let html = '';
  for (const [label, value] of defs) {
    html += `<span class="stat"><em>${label}</em>`;
    for (let i = 1; i <= 5; i++) html += `<i class="${i <= value ? 'on' : ''}"></i>`;
    html += '</span>';
  }
  el.selStats.innerHTML = html;
}

function centerSelectedRoster(smooth) {
  const btn = rosterBtns.get(selectedId);
  if (!btn) return;
  const left = btn.offsetLeft;
  const right = left + btn.offsetWidth;
  const viewL = el.roster.scrollLeft;
  const viewR = viewL + el.roster.clientWidth;
  const pad = 10;
  if (left < viewL + pad || right > viewR - pad) {
    const target = Math.max(0, left - (el.roster.clientWidth - btn.offsetWidth) / 2);
    if (smooth && el.roster.scrollTo) el.roster.scrollTo({ left: target, behavior: 'smooth' });
    else el.roster.scrollLeft = target;
  }
}

function selectClass(id, user = true) {
  const cls = CLASS_BY_ID[id];
  if (!cls) return;
  selectedId = id;
  selectedCls = cls;
  game.cls = cls;
  store.set('class', id);
  renderer.warmUberTint(id);
  renderClassInfo();
  syncRoster();
  if (user) {
    audio.unlock();
    audio.sfx('click');
    classVoice('laugh', { minGap: 0.15, ignoreGate: true });
    centerSelectedRoster(true);
  }
}

function cycleClass(dir) {
  const idx = CLASSES.findIndex((c) => c.id === selectedId);
  const next = CLASSES[(idx + dir + CLASSES.length) % CLASSES.length];
  selectClass(next.id, true);
}

function updateBestUi() {
  el.bestScore.textContent = formatScore(best.score || 0);
}

// ---------- Sound toggles ----------
function syncSoundUi() {
  for (const [sfxBtn, musicBtn] of [[el.btnSfx, el.btnMusic], [el.btnSfx2, el.btnMusic2]]) {
    if (sfxBtn) {
      sfxBtn.textContent = settings.sfx ? 'SFX ON' : 'SFX OFF';
      sfxBtn.setAttribute('aria-pressed', String(settings.sfx));
    }
    if (musicBtn) {
      musicBtn.textContent = settings.music ? 'MUSIC ON' : 'MUSIC OFF';
      musicBtn.setAttribute('aria-pressed', String(settings.music));
    }
  }
}

function toggleSfx() {
  settings.sfx = !settings.sfx;
  store.set('sfx', settings.sfx);
  audio.unlock();
  audio.setEnabled(settings.sfx);
  syncSoundUi();
  if (settings.sfx) audio.sfx('click');
}

function toggleMusic() {
  settings.music = !settings.music;
  store.set('music', settings.music);
  audio.unlock();
  audio.setMusicEnabled(settings.music);
  syncSoundUi();
  audio.sfx('click');
}

// ---------- Toasts & HUD ----------
function showToast(title, sub, color) {
  el.toastTitle.textContent = title;
  el.toastSub.textContent = sub || '';
  el.toastTitle.style.color = color || '#ffe8b0';
  el.toast.classList.add('on');
  toastState.t = 0;
  toastState.dur = 1.55;
}

function updateToast(dt) {
  if (toastState.dur <= 0) return;
  toastState.t += dt;
  if (toastState.t >= toastState.dur) {
    toastState.dur = 0;
    el.toast.classList.remove('on');
  }
}

function hideWarn() {
  el.warn.classList.remove('on');
  hudCache.warnOn = false;
  hudCache.warnKey = '';
}

function resetRunState() {
  powerMax = initialPowerMap(1);
  runFlags = { flawless: false, lastman: false, smash8: false, smash16: false, smash28: false };
  scrapPulse = 0;
  scorePulse = 0;
  toastState.t = 0;
  toastState.dur = 0;
  el.toast.classList.remove('on');
  el.controls.classList.remove('disabled');
  hideWarn();

  hudCache.score = '';
  hudCache.scrap = '';
  hudCache.dist = '';
  hudCache.heat = -1;
  hudCache.pipsKey = '';
  hudCache.scrapScale = -1;
  hudCache.scoreScale = -1;
  for (const key of POWER_KEYS) {
    hudCache.powerOn[key] = false;
    hudCache.powerLow[key] = false;
    hudCache.powerRatio[key] = -1;
    powerChips[key].classList.add('is-hidden');
    powerChips[key].classList.remove('low');
    powerBars[key].style.transform = 'scaleX(1)';
  }
  el.hudScore.style.transform = '';
  el.hudScrap.style.transform = '';
  el.hud.style.setProperty('--accent', selectedCls.accent);
  el.hudPortrait.src = `assets/portraits/cut/${selectedCls.id}.png`;
  el.hudName.textContent = selectedCls.short.toUpperCase();
}

function updateHud(dt, force = false) {
  const score = Math.floor(game.score);
  const scoreStr = formatScore(score);
  if (force || scoreStr !== hudCache.score) {
    hudCache.score = scoreStr;
    el.hudScore.textContent = scoreStr;
  }

  const scrapStr = formatScore(game.scrap);
  if (force || scrapStr !== hudCache.scrap) {
    hudCache.scrap = scrapStr;
    el.hudScrap.textContent = scrapStr;
  }

  const distStr = `${Math.floor(game.dist)}m`;
  if (force || distStr !== hudCache.dist) {
    hudCache.dist = distStr;
    el.hudDist.textContent = distStr;
  }

  const heat = game.heat;
  if (force || heat !== hudCache.heat) {
    hudCache.heat = heat;
    el.hudHeat.textContent = `×${heat}`;
    el.heatMeter.classList.toggle('hot', heat >= 3);
  }
  const prog = heat >= 5 ? 1 : (game.streak % 12) / 12;
  const pipKey = `${heat}:${Math.round(prog * 40)}`;
  if (force || pipKey !== hudCache.pipsKey) {
    hudCache.pipsKey = pipKey;
    for (let i = 0; i < el.heatPips.length; i++) {
      let f = 0;
      if (i < heat) f = 1;
      else if (i === heat) f = prog;
      el.heatPips[i].style.setProperty('--f', f.toFixed(2));
    }
  }

  // Pulse scales decay smoothly after pickups / smashes.
  scrapPulse = Math.max(0, scrapPulse - dt * 4.2);
  scorePulse = Math.max(0, scorePulse - dt * 3.4);
  const scrapScale = 1 + scrapPulse * 0.24;
  if (Math.abs(scrapScale - hudCache.scrapScale) > 0.002) {
    hudCache.scrapScale = scrapScale;
    el.hudScrap.style.transform = scrapScale > 1.001 ? `scale(${scrapScale.toFixed(3)})` : '';
  }
  const scoreScale = 1 + scorePulse * 0.13;
  if (Math.abs(scoreScale - hudCache.scoreScale) > 0.002) {
    hudCache.scoreScale = scoreScale;
    el.hudScore.style.transform = scoreScale > 1.001 ? `scale(${scoreScale.toFixed(3)})` : '';
  }

  // Active power-up chips.
  for (const key of POWER_KEYS) {
    const rem = game.powerups[key] || 0;
    const active = rem > 0;
    if (active !== hudCache.powerOn[key]) {
      hudCache.powerOn[key] = active;
      powerChips[key].classList.toggle('is-hidden', !active);
      if (!active) {
        powerChips[key].classList.remove('low');
        hudCache.powerLow[key] = false;
      }
    }
    if (active) {
      const max = powerMax[key] || 1;
      const ratio = Math.max(0, Math.min(1, rem / max));
      if (Math.abs(ratio - hudCache.powerRatio[key]) > 0.008) {
        hudCache.powerRatio[key] = ratio;
        powerBars[key].style.transform = `scaleX(${ratio.toFixed(3)})`;
      }
      const low = rem < 1.4;
      if (low !== hudCache.powerLow[key]) {
        hudCache.powerLow[key] = low;
        powerChips[key].classList.toggle('low', low);
      }
    }
  }

  // Incoming express warning.
  let near = null;
  if (app === 'playing') {
    for (const o of game.obstacles) {
      if (!o.dead && o.type === 'oncoming') {
        const zn = o.z - o.len / 2;
        if (zn > -3 && zn < 50) { near = o; break; }
      }
    }
  }
  const warnOn = !!near;
  if (warnOn) {
    const laneName = ['LEFT LANE', 'CENTER LANE', 'RIGHT LANE'][near.lane];
    const key = `${near.lane}:${laneName}`;
    if (key !== hudCache.warnKey) {
      hudCache.warnKey = key;
      el.warnLane.textContent = laneName;
    }
  }
  if (warnOn !== hudCache.warnOn) {
    hudCache.warnOn = warnOn;
    el.warn.classList.toggle('on', warnOn);
  }
}

// ---------- Run lifecycle ----------
function startRun() {
  hide(el.pause);
  hide(el.gameover);
  hide(el.menu);
  show(el.hud);
  el.hud.setAttribute('aria-hidden', 'false');
  el.pause.setAttribute('aria-hidden', 'true');
  el.gameover.setAttribute('aria-hidden', 'true');

  app = 'playing';
  dyingT = 0;
  audio.unlock();
  audio.setPaused(false);
  audio.stopMusic();
  audio.startMusic();
  game.startRun(selectedCls);
  resetRunState();
  renderer.resetFx();
  updateHud(0, true);
  lastTs = performance.now();

  audio.sfx('select');
  classVoice('cheer', { minGap: 0, ignoreGate: true });
}

function finishRun() {
  app = 'gameover';
  audio.stopMusic();
  el.controls.classList.add('disabled');
  hideWarn();

  const finalScore = Math.floor(game.score);
  const prevBest = best.score || 0;
  const isBest = finalScore > prevBest;
  if (isBest) {
    best = { score: finalScore, dist: Math.floor(game.dist), cls: selectedId };
    store.set('best', best);
  }

  el.resScore.textContent = formatScore(finalScore);
  el.resDist.textContent = `${Math.floor(game.dist)}m`;
  el.resScrap.textContent = formatScore(game.scrap);
  el.resSmash.textContent = formatScore(game.smashed);
  el.resBest.textContent = formatScore(Math.max(prevBest, finalScore));
  el.newBest.classList.toggle('is-hidden', !isBest);
  el.overCause.textContent = game.lastCause || 'Took a wrong turn.';
  el.overKicker.textContent = `Run over · ${selectedCls.short} · Heat ×${game.maxHeat || 1}`;

  show(el.gameover);
  el.gameover.setAttribute('aria-hidden', 'false');
  updateBestUi();
}

function toMenu() {
  app = 'menu';
  hide(el.pause);
  hide(el.gameover);
  hide(el.hud);
  show(el.menu);
  el.hud.setAttribute('aria-hidden', 'true');
  el.pause.setAttribute('aria-hidden', 'true');
  el.gameover.setAttribute('aria-hidden', 'true');

  audio.setPaused(false);
  audio.stopVoice();
  audio.stopMusic();
  audio.startMusic();
  game.state = 'menu';
  game.dead = false;
  game.cls = selectedCls;
  game.attract.preferLeft = false;
  game.setAttractLayout(true);
  renderer.resetFx();
  hideWarn();
  updateBestUi();
  centerSelectedRoster(false);
  lastTs = performance.now();
}

function togglePause(force) {
  if (app === 'playing') {
    if (force === false) return;
    app = 'paused';
    audio.setPaused(true);
    show(el.pause);
    el.pause.setAttribute('aria-hidden', 'false');
    audio.sfx('click');
  } else if (app === 'paused') {
    if (force === true) return;
    app = 'playing';
    audio.setPaused(false);
    hide(el.pause);
    el.pause.setAttribute('aria-hidden', 'true');
    lastTs = performance.now();
    audio.sfx('click');
  }
}

// ---------- Game events -> audio, HUD, visuals ----------
function handleEvent(evt) {
  switch (evt.type) {
    case 'jump':
      audio.sfx('jump');
      break;
    case 'doubleJump':
      audio.sfx('doubleJump');
      break;
    case 'land':
      if (evt.impact > 5) audio.sfx('land');
      break;
    case 'slide':
      audio.sfx('slide');
      break;
    case 'lane':
      audio.sfx('lane');
      break;
    case 'scrap':
      audio.sfx('scrap', { step: Math.max(0, (evt.streak - 1) % 12) });
      scrapPulse = 1;
      break;
    case 'power': {
      const info = POWER_INFO[evt.power];
      audio.sfx('power');
      powerMax[evt.power] = evt.duration || 1;
      scorePulse = 1;
      showToast(`${info.name.toUpperCase()}!`, info.desc, info.color);
      classVoice('cheer', { minGap: 1.4 });
      break;
    }
    case 'heatUp':
      audio.sfx('heat');
      showToast(`HEAT ×${evt.heat}`, 'Score multiplier up', '#ffcf5a');
      classVoice('laugh', { minGap: 1.8 });
      if (evt.heat >= 5) announcerOnce('announcer_am_flawlessvictory01.wav', 'flawless');
      break;
    case 'smash': {
      audio.sfx('smash');
      scorePulse = 1;
      if (evt.first) {
        announcer('announcer_am_firstblood01.wav', { minGap: 0 });
      } else if (game.smashed >= 28 && !runFlags.smash28) {
        runFlags.smash28 = true;
        announcer('announcer_am_killstreak07.wav', { minGap: 0.6 });
      } else if (game.smashed >= 16 && !runFlags.smash16) {
        runFlags.smash16 = true;
        announcer('announcer_am_killstreak04.wav', { minGap: 0.6 });
      } else if (game.smashed >= 8 && !runFlags.smash8) {
        runFlags.smash8 = true;
        announcer('announcer_am_killstreak01.wav', { minGap: 0.6 });
      }
      break;
    }
    case 'nearMiss':
      audio.sfx('nearMiss');
      break;
    case 'armor':
      audio.sfx('shield');
      classVoice('laugh', { minGap: 0.2, ignoreGate: true });
      announcerOnce('announcer_am_lastmanalive01.wav', 'lastman');
      break;
    case 'feign':
      audio.sfx('shield');
      classVoice('laugh', { minGap: 0.2, ignoreGate: true });
      announcerOnce('announcer_am_lastmanalive01.wav', 'lastman');
      break;
    case 'revive':
    case 'hoverSave':
      audio.sfx('shield');
      classVoice('cheer', { minGap: 0.2, ignoreGate: true });
      announcerOnce('announcer_am_lastmanalive01.wav', 'lastman');
      break;
    case 'crash':
      audio.sfx('crash');
      classVoice('pain', { ignoreGate: true });
      break;
    case 'oncoming':
      audio.sfx('horn');
      break;
    default:
      break;
  }
  renderer.emitEffect(evt, game);
}

// ---------- Input actions ----------
function doAction(act) {
  if (app !== 'playing') return;
  if (act === 'left') game.move(-1);
  else if (act === 'right') game.move(1);
  else if (act === 'jump') game.jump();
  else if (act === 'slide') game.slide();
}

let activePointer = null;

function bindEvents() {
  // Primary buttons.
  el.btnPlay.addEventListener('click', startRun);
  el.btnAgain.addEventListener('click', startRun);
  el.btnResume.addEventListener('click', () => togglePause(false));
  el.btnRestartPause.addEventListener('click', startRun);
  el.btnQuit.addEventListener('click', toMenu);
  el.btnChange.addEventListener('click', toMenu);
  el.btnPause.addEventListener('click', () => togglePause(true));
  el.btnSfx.addEventListener('click', toggleSfx);
  el.btnMusic.addEventListener('click', toggleMusic);
  el.btnSfx2.addEventListener('click', toggleSfx);
  el.btnMusic2.addEventListener('click', toggleMusic);

  // Bottom control dock (pointerdown for low latency on touch).
  el.controls.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    if (app !== 'playing') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    audio.unlock();
    btn.classList.add('down');
    doAction(btn.dataset.act);
  });
  const clearDown = () => {
    for (const b of el.controls.querySelectorAll('.ctrl.down')) b.classList.remove('down');
  };
  window.addEventListener('pointerup', clearDown);
  window.addEventListener('pointercancel', clearDown);
  window.addEventListener('blur', clearDown);

  // Swipe / tap gestures on the play field.
  window.addEventListener('pointerdown', (e) => {
    if (app !== 'playing') return;
    if (e.target && e.target.closest && e.target.closest('button')) return;
    if (activePointer) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    activePointer = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      sx: e.clientX,
      sy: e.clientY,
      t: performance.now(),
      used: false,
      axis: null,
    };
    audio.unlock();
  }, { passive: true });

  window.addEventListener('pointermove', (e) => {
    const p = activePointer;
    if (!p || e.pointerId !== p.id || app !== 'playing') return;
    const TH = 24;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (!p.used) {
      const adx = Math.abs(dx), ady = Math.abs(dy);
      if (adx < TH && ady < TH) return;
      p.used = true;
      if (adx >= ady) {
        p.axis = 'x';
        doAction(dx > 0 ? 'right' : 'left');
      } else {
        p.axis = 'y';
        doAction(dy < 0 ? 'jump' : 'slide');
      }
      p.x = e.clientX;
      p.y = e.clientY;
      return;
    }
    // A single long horizontal drag can cross more than one lane.
    if (p.axis === 'x' && Math.abs(dx) >= TH) {
      doAction(dx > 0 ? 'right' : 'left');
      p.x = e.clientX;
      p.y = e.clientY;
    }
  }, { passive: true });

  window.addEventListener('pointerup', (e) => {
    const p = activePointer;
    if (!p || e.pointerId !== p.id) return;
    activePointer = null;
    if (app !== 'playing') return;
    const moved = Math.hypot(e.clientX - p.sx, e.clientY - p.sy);
    const elapsed = performance.now() - p.t;
    if (!p.used && moved < 24 && elapsed < 500) doAction('jump');
  });

  window.addEventListener('pointercancel', () => { activePointer = null; });

  // Keyboard controls.
  window.addEventListener('keydown', (e) => {
    const k = e.key;
    const onButton = e.target && e.target.closest && e.target.closest('button');

    if (app === 'menu') {
      if (k === 'ArrowLeft') { e.preventDefault(); cycleClass(-1); }
      else if (k === 'ArrowRight') { e.preventDefault(); cycleClass(1); }
      else if ((k === 'Enter' || k === ' ') && !onButton) { e.preventDefault(); audio.unlock(); startRun(); }
      return;
    }
    if (app === 'gameover') {
      if (k === 'Enter' && !onButton) { e.preventDefault(); startRun(); }
      else if (k === 'Escape') { e.preventDefault(); toMenu(); }
      return;
    }
    if (app === 'paused') {
      if (k === 'Escape' || k === 'p' || k === 'P' || k === 'Enter') {
        if (k === 'Enter' && onButton) return;
        e.preventDefault();
        togglePause(false);
      }
      return;
    }
    if (app !== 'playing') return;

    switch (k) {
      case 'ArrowLeft': case 'a': case 'A':
        doAction('left'); e.preventDefault(); break;
      case 'ArrowRight': case 'd': case 'D':
        doAction('right'); e.preventDefault(); break;
      case 'ArrowUp': case 'w': case 'W': case ' ':
        if (!e.repeat) doAction('jump');
        e.preventDefault(); break;
      case 'ArrowDown': case 's': case 'S':
        if (!e.repeat) doAction('slide');
        e.preventDefault(); break;
      case 'Escape': case 'p': case 'P':
        togglePause(true); e.preventDefault(); break;
      case 'm': case 'M':
        toggleMusic(); break;
      default: break;
    }
  });

  // Auto-pause when the page is hidden.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && app === 'playing') togglePause(true);
  });

  // Unlock audio on the first interaction anywhere.
  window.addEventListener('pointerdown', () => { audio.unlock(); }, { passive: true });

  // Avoid long-press menus and image dragging.
  el.app.addEventListener('contextmenu', (e) => e.preventDefault());
  el.app.addEventListener('dragstart', (e) => e.preventDefault());
}

// ---------- Menu attract hero ----------
function getMenuHero() {
  return {
    cls: selectedCls,
    x: LANE_X[2],
    y: 0,
    grounded: true,
    sliding: 0,
    lean: 0,
    phase: renderer.time * 11.5,
    spin: 0,
    invuln: 0,
    invulnKind: null,
    dead: false,
    powerups: {},
  };
}

// ---------- Simulation step ----------
function update(dt) {
  if (app === 'menu') {
    game.updateAttract(dt);
    renderer.update(dt, false);
    renderer.spawnDust(getMenuHero(), dt, 'menu');
    return;
  }

  if (app === 'playing') {
    game.update(dt);
    const events = game.drainEvents();
    for (let i = 0; i < events.length; i++) handleEvent(events[i]);

    if (game.dead || game.state === 'dying') {
      app = 'dying';
      dyingT = 0;
      activePointer = null;
      el.controls.classList.add('disabled');
      hideWarn();
    }
    renderer.update(dt, false);
    renderer.spawnDust(game.player, dt, 'playing');
    updateHud(dt);
    updateToast(dt);
    return;
  }

  if (app === 'dying') {
    dyingT += dt;
    game.updateDying(dt);
    renderer.update(dt, false);
    updateHud(dt);
    updateToast(dt);
    if (dyingT >= 1.05) finishRun();
    return;
  }

  if (app === 'paused') {
    renderer.update(0, true);
    return;
  }

  if (app === 'gameover') {
    game.updateDying(dt);
    renderer.update(dt, false);
    updateToast(dt);
  }
}

function frame(now) {
  raf = requestAnimationFrame(frame);
  if (!lastTs) lastTs = now;
  const rawDt = (now - lastTs) / 1000;
  let dt = rawDt;
  lastTs = now;
  if (!(dt > 0)) dt = 0;
  else if (dt > 0.05) dt = 0.05;

  renderer.noteFrame(rawDt, app === 'playing');
  update(dt);
  renderer.render(game, app, app === 'menu' ? getMenuHero() : null);
}

// ---------- Boot ----------
function init() {
  game.cls = selectedCls;
  game.attract.preferLeft = false;
  game.setAttractLayout(true);
  buildRoster();
  renderer.warmUberTint(selectedId);
  renderClassInfo();
  syncRoster();
  syncSoundUi();
  updateBestUi();
  bindEvents();

  hide(el.hud);
  hide(el.pause);
  hide(el.gameover);
  el.hud.setAttribute('aria-hidden', 'true');
  el.pause.setAttribute('aria-hidden', 'true');
  el.gameover.setAttribute('aria-hidden', 'true');
  show(el.menu);

  app = 'menu';
  lastTs = performance.now();
  centerSelectedRoster(false);
  raf = requestAnimationFrame(frame);

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => centerSelectedRoster(false)).catch(() => {});
  }
  window.addEventListener('beforeunload', () => { if (raf) cancelAnimationFrame(raf); });
}

// Small read-only debug handle used by automated smoke tests and QA tooling.
window.__railRush = {
  game, audio, renderer,
  get app() { return app; },
  get selectedClass() { return selectedCls; },
  get selectedClassId() { return selectedId; },
};

init();
