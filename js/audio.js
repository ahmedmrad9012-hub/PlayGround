// WebAudio engine: original synthesized music + SFX, plus TF2 voice clips.
import { AUDIO_MANIFEST } from './classes.js';

const STEP_DUR = 60 / 132 / 4; // 132 BPM, sixteenth notes
const MUSIC_VOL = 0.5;
const DUCK_VOL = 0.1;

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

const BASS = [
  40, 40, 0, 40, 43, 0, 45, 0, 40, 40, 0, 40, 38, 0, 35, 0,
  40, 40, 0, 40, 43, 0, 45, 0, 48, 0, 47, 45, 43, 0, 42, 0,
];
const LEAD = [
  64, 0, 0, 67, 69, 0, 71, 0, 69, 0, 67, 0, 64, 0, 62, 0,
  64, 0, 0, 67, 69, 0, 71, 0, 74, 0, 71, 0, 69, 0, 67, 0,
];
const KICK = new Set([0, 4, 8, 10, 12, 16, 20, 22, 24, 28]);
const SNARE = new Set([4, 12, 20, 28]);
const SCRAP_NOTES = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19];

export class AudioEngine {
  constructor() {
    this.enabled = true;
    this.musicEnabled = true;
    this.paused = false;
    this.ctx = null;
    this.raw = new Map();
    this.buffers = new Map();
    this.voiceSeq = 0;
    this.currentVoice = null;
    this._preload = null;
    this._ready = null;
    this._timer = null;
    this._step = 0;
    this._nextTime = 0;
    this._duckUntil = 0;
    this._preload = this.fetchAll();
  }

  fetchAll() {
    return Promise.all(
      AUDIO_MANIFEST.map(async (file) => {
        try {
          const res = await fetch(`assets/audio/${file}`);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          this.raw.set(file, await res.arrayBuffer());
        } catch (err) {
          console.warn('Audio preload failed:', file, err.message);
        }
      }),
    );
  }

  // Must be called from a user gesture the first time.
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return Promise.resolve();
      try {
        this.ctx = new AC();
      } catch (err) {
        console.warn('AudioContext unavailable', err);
        return Promise.resolve();
      }
      this.buildGraph();
      if (this.musicEnabled) this.startMusic();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    if (!this._ready) {
      this._ready = this._preload.then(() => this.decodeAll()).catch((err) => console.warn('Audio decode failed', err));
    }
    return this._ready;
  }

  buildGraph() {
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.92;
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -15;
    this.comp.knee.value = 20;
    this.comp.ratio.value = 6;
    this.comp.attack.value = 0.004;
    this.comp.release.value = 0.22;
    this.master.connect(this.comp).connect(ctx.destination);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.95;
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0;
    this.voiceBus = ctx.createGain();
    this.voiceBus.gain.value = 1;
    this.sfxBus.connect(this.master);
    this.musicBus.connect(this.master);
    this.voiceBus.connect(this.master);

    // Surf-style slapback echo for the lead plucks.
    this.delay = ctx.createDelay(0.6);
    this.delay.delayTime.value = STEP_DUR * 3;
    this.delayFb = ctx.createGain();
    this.delayFb.gain.value = 0.26;
    this.delayWet = ctx.createGain();
    this.delayWet.gain.value = 0.42;
    this.delay.connect(this.delayFb).connect(this.delay);
    this.delay.connect(this.delayWet).connect(this.musicBus);

    // White noise buffer for drums / whooshes.
    const len = Math.floor(ctx.sampleRate * 1.5);
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }

  decodeAll() {
    const ctx = this.ctx;
    if (!ctx) return;
    const jobs = [];
    for (const [file, raw] of this.raw) {
      if (this.buffers.has(file)) continue;
      jobs.push(
        ctx.decodeAudioData(raw.slice(0))
          .then((buf) => this.buffers.set(file, buf))
          .catch((err) => console.warn('Could not decode', file, err.message)),
      );
    }
    return Promise.all(jobs);
  }

  setEnabled(on) {
    this.enabled = Boolean(on);
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfxBus.gain.setTargetAtTime(this.enabled ? 0.95 : 0, t, 0.03);
    this.voiceBus.gain.setTargetAtTime(this.enabled ? 1 : 0, t, 0.03);
    if (!this.enabled) this.stopVoice();
  }

  setMusicEnabled(on) {
    this.musicEnabled = Boolean(on);
    if (!this.ctx) return;
    if (this.musicEnabled) this.startMusic();
    this.applyMusicGain();
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
    if (this.paused) this.stopVoice();
    this.applyMusicGain();
  }

  applyMusicGain() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const target = !this.musicEnabled || this.paused ? 0 : t < this._duckUntil ? DUCK_VOL : MUSIC_VOL;
    this.musicBus.gain.setTargetAtTime(target, t, 0.07);
  }

  startMusic() {
    if (!this.ctx || this._timer) return;
    this._step = 0;
    this._nextTime = this.ctx.currentTime + 0.1;
    this._timer = setInterval(() => this.schedule(), 45);
  }

  schedule() {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const ducked = t < this._duckUntil;
    const target = !this.musicEnabled || this.paused ? 0 : ducked ? DUCK_VOL : MUSIC_VOL;
    this.musicBus.gain.setTargetAtTime(target, t, 0.07);
    if (ctx.state !== 'running') return;
    if (this._nextTime < t - 0.08) this._nextTime = t + 0.04;
    while (this._nextTime < t + 0.16) {
      if (!this.paused && this.musicEnabled) this.playStep(this._step, this._nextTime);
      this._nextTime += STEP_DUR;
      this._step = (this._step + 1) % 32;
    }
  }

  playStep(step, t) {
    const s = step % 32;
    if (KICK.has(s)) this.kick(t, s === 4 || s === 12 ? 0.8 : 0.62);
    if (SNARE.has(s)) this.snare(t);
    if (s % 2 === 0) this.hat(t, s % 8 === 2 ? 0.13 : s % 4 === 0 ? 0.075 : 0.055, s % 8 === 2 ? 0.13 : 0.035);
    if (s % 4 === 1) this.shaker(t);
    const bass = BASS[s];
    if (bass) this.bass(t, midi(bass), STEP_DUR * 1.25);
    const lead = LEAD[s];
    if (lead) this.pluck(t, midi(lead), 0.15);
  }

  // ---------- Instruments ----------
  kick(t, vol = 0.6) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(158, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(this.musicBus);
    o.start(t);
    o.stop(t + 0.24);
  }

  snare(t) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1900;
    bp.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.34, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    src.connect(bp).connect(g).connect(this.musicBus);
    src.start(t, Math.random() * 0.9, 0.22);
    const body = ctx.createOscillator();
    const bg = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(195, t);
    body.frequency.exponentialRampToValueAtTime(145, t + 0.08);
    bg.gain.setValueAtTime(0.2, t);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    body.connect(bg).connect(this.musicBus);
    body.start(t);
    body.stop(t + 0.13);
  }

  hat(t, vol = 0.06, dur = 0.035) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7600;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(hp).connect(g).connect(this.musicBus);
    src.start(t, Math.random() * 0.9, dur + 0.02);
  }

  shaker(t) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5600;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.028, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);
    src.connect(hp).connect(g).connect(this.musicBus);
    src.start(t, Math.random() * 0.9, 0.05);
  }

  bass(t, freq, dur) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, t);
    lp.frequency.exponentialRampToValueAtTime(190, t + dur);
    lp.Q.value = 3.5;
    const o1 = ctx.createOscillator();
    o1.type = 'sawtooth';
    o1.frequency.value = freq;
    const o2 = ctx.createOscillator();
    o2.type = 'square';
    o2.frequency.value = freq * 0.5;
    const g2 = ctx.createGain();
    g2.gain.value = 0.28;
    o1.connect(lp);
    o2.connect(g2).connect(lp);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.23, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.07);
    lp.connect(g).connect(this.musicBus);
    o1.start(t);
    o2.start(t);
    o1.stop(t + dur + 0.1);
    o2.stop(t + dur + 0.1);
  }

  pluck(t, freq, vol = 0.14) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 2.2;
    lp.frequency.setValueAtTime(2600, t);
    lp.frequency.exponentialRampToValueAtTime(750, t + 0.28);
    const o1 = ctx.createOscillator();
    o1.type = 'sawtooth';
    o1.frequency.value = freq;
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = freq * 1.004;
    o1.connect(lp);
    o2.connect(lp);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    lp.connect(g);
    g.connect(this.musicBus);
    g.connect(this.delay);
    o1.start(t);
    o2.start(t);
    o1.stop(t + 0.38);
    o2.stop(t + 0.38);
  }

  // ---------- SFX ----------
  tone({ freq, end, type = 'sine', dur = 0.15, vol = 0.12, when = 0, bus = null, attack = 0.005 }) {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (end) o.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus || this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  noiseBurst({ dur = 0.2, vol = 0.12, type = 'bandpass', freq = 1000, end = null, q = 0.9, when = 0, attack = 0.004 }) {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (end) f.frequency.exponentialRampToValueAtTime(Math.max(40, end), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start(t, Math.random() * 0.6, dur + 0.03);
  }

  sfx(name, data = {}) {
    if (!this.ctx || !this.enabled) return;
    switch (name) {
      case 'click':
        this.tone({ freq: 620, end: 820, type: 'triangle', dur: 0.055, vol: 0.06 });
        break;
      case 'select':
        this.tone({ freq: 420, end: 640, type: 'triangle', dur: 0.09, vol: 0.07 });
        this.noiseBurst({ dur: 0.07, vol: 0.03, freq: 1400, end: 2600 });
        break;
      case 'jump':
        this.noiseBurst({ dur: 0.18, vol: 0.1, freq: 360, end: 1500, q: 1.2 });
        this.tone({ freq: 240, end: 560, type: 'sine', dur: 0.16, vol: 0.1 });
        break;
      case 'doubleJump':
        this.tone({ freq: 420, end: 920, type: 'triangle', dur: 0.14, vol: 0.09 });
        this.noiseBurst({ dur: 0.16, vol: 0.09, freq: 900, end: 3000, q: 1.1 });
        this.tone({ freq: 880, end: 1320, type: 'sine', dur: 0.1, vol: 0.05, when: 0.05 });
        break;
      case 'land':
        this.noiseBurst({ dur: 0.09, vol: 0.06, type: 'lowpass', freq: 420, end: 160 });
        break;
      case 'slide':
        this.noiseBurst({ dur: 0.27, vol: 0.11, freq: 1700, end: 260, q: 1.1 });
        this.tone({ freq: 190, end: 95, type: 'sawtooth', dur: 0.2, vol: 0.035 });
        break;
      case 'lane':
        this.noiseBurst({ dur: 0.105, vol: 0.075, freq: 700, end: 1900, q: 1.4 });
        break;
      case 'scrap': {
        const i = Math.min(SCRAP_NOTES.length - 1, data.step || 0);
        const f = 760 * Math.pow(2, SCRAP_NOTES[i] / 12);
        this.tone({ freq: f, type: 'triangle', dur: 0.11, vol: 0.075 });
        this.tone({ freq: f * 1.5, type: 'sine', dur: 0.16, vol: 0.055, when: 0.035 });
        break;
      }
      case 'power':
        [72, 76, 79, 84].forEach((n, i) => {
          this.tone({ freq: midi(n), type: 'triangle', dur: 0.26, vol: 0.1, when: i * 0.06 });
          this.tone({ freq: midi(n + 12), type: 'sine', dur: 0.2, vol: 0.04, when: i * 0.06 });
        });
        this.noiseBurst({ dur: 0.5, vol: 0.05, type: 'highpass', freq: 4200, when: 0.05 });
        break;
      case 'heat':
        [67, 71, 74, 79].forEach((n, i) => this.tone({ freq: midi(n), type: 'square', dur: 0.16, vol: 0.055, when: i * 0.055 }));
        break;
      case 'nearMiss':
        this.noiseBurst({ dur: 0.2, vol: 0.075, freq: 2200, end: 500, q: 1.6 });
        break;
      case 'smash':
        this.noiseBurst({ dur: 0.36, vol: 0.24, type: 'lowpass', freq: 2400, end: 260, q: 0.8 });
        this.tone({ freq: 120, end: 42, type: 'sawtooth', dur: 0.3, vol: 0.16 });
        this.sample('hitsound.wav', { gain: 0.32, bus: this.sfxBus, rate: 1.3 });
        break;
      case 'shield':
        [60, 67, 72, 76].forEach((n, i) => this.tone({ freq: midi(n), type: 'triangle', dur: 0.25, vol: 0.09, when: i * 0.055 }));
        break;
      case 'horn':
        for (const when of [0, 0.72]) {
          for (const [f, v] of [[164, 0.1], [208, 0.085], [329, 0.035]]) {
            this.tone({ freq: f, end: f * 0.99, type: 'sawtooth', dur: 0.52, vol: v, when, attack: 0.04 });
          }
        }
        break;
      case 'crash':
        this.noiseBurst({ dur: 0.72, vol: 0.32, type: 'lowpass', freq: 2600, end: 140, q: 0.7 });
        this.tone({ freq: 150, end: 36, type: 'sawtooth', dur: 0.62, vol: 0.22 });
        this.tone({ freq: 80, end: 30, type: 'square', dur: 0.5, vol: 0.1 });
        this.sample('hitsound.wav', { gain: 0.55, bus: this.sfxBus, rate: 0.85 });
        break;
      default:
        break;
    }
  }

  sample(file, { gain = 0.8, bus = null, rate = 1, when = 0 } = {}) {
    if (!this.ctx || !this.enabled) return;
    const buf = this.buffers.get(file);
    if (!buf) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(bus || this.sfxBus);
    src.start(t);
    return { src, gain: g, dur: buf.duration / rate };
  }

  playVoice(file, { gain = 0.95, duck = true, rate = 1 } = {}) {
    if (!this.ctx || !this.enabled) return;
    const seq = ++this.voiceSeq;
    const ready = this._ready || this.unlock();
    Promise.resolve(ready).then(() => {
      if (seq !== this.voiceSeq || !this.ctx || !this.enabled) return;
      const buf = this.buffers.get(file);
      if (!buf) return;
      this.stopCurrentVoice();
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = rate;
      const g = ctx.createGain();
      g.gain.value = gain;
      src.connect(g).connect(this.voiceBus);
      src.start();
      this.currentVoice = { src, gain: g };
      src.onended = () => {
        if (this.currentVoice && this.currentVoice.src === src) this.currentVoice = null;
      };
      if (duck) {
        const hold = Math.min(2.4, buf.duration / rate + 0.1);
        this._duckUntil = Math.max(this._duckUntil, ctx.currentTime + hold);
      }
    });
  }

  stopCurrentVoice() {
    if (!this.currentVoice || !this.ctx) return;
    const { src, gain } = this.currentVoice;
    this.currentVoice = null;
    try {
      gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.015);
      src.stop(this.ctx.currentTime + 0.06);
    } catch { /* already stopped */ }
  }

  stopVoice() {
    this.voiceSeq++;
    this.stopCurrentVoice();
  }
}
