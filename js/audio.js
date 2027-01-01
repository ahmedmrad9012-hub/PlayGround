// WebAudio engine: TF2 soundtrack shuffle, synthesized SFX and TF2 voice clips.
import { AUDIO_MANIFEST, MUSIC_TRACKS } from './classes.js';

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const SCRAP_NOTES = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19];
const MUSIC_VOL = 0.5;
const DUCK_VOL = 0.1;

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
    this.musicActive = false;
    this.musicTrack = null;
    this.musicSource = null;
    this.musicOffset = 0;
    this.musicStartedAt = 0;
    this._musicToken = 0;
    this._decodeSeq = 0;
    this._lastMusic = null;
    this._duckUntil = 0;
    this._duckTimer = null;
    this._preload = this.fetchAll();
  }

  fetchAll() {
    return Promise.all(
      [...AUDIO_MANIFEST, ...MUSIC_TRACKS].map(async (file) => {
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
    let fresh = false;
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
      fresh = true;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    if (!this._ready) {
      this._ready = this._preload.then(() => this.decodeAll()).catch((err) => console.warn('Audio decode failed', err));
    }
    // First user gesture: bring up the shuffled TF2 soundtrack in the menu.
    if (fresh && this.musicEnabled && !this.musicActive) this.startMusic();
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
      // Music is decoded on demand, one track at a time, so long soundtrack
      // clips do not all sit decompressed in memory on phones.
      if (MUSIC_TRACKS.includes(file)) continue;
      if (this.buffers.has(file)) continue;
      jobs.push(
        ctx.decodeAudioData(raw.slice(0))
          .then((buf) => this.buffers.set(file, buf))
          .catch((err) => console.warn('Could not decode', file, err.message)),
      );
    }
    return Promise.all(jobs);
  }

  async _decodeTrack(track) {
    if (!this.ctx || !track) return null;
    if (this.buffers.has(track)) return this.buffers.get(track);
    const raw = this.raw.get(track);
    if (!raw) return null;
    const seq = ++this._decodeSeq;
    try {
      const buf = await this.ctx.decodeAudioData(raw.slice(0));
      if (seq === this._decodeSeq) {
        for (const other of MUSIC_TRACKS) {
          if (other !== track) this.buffers.delete(other);
        }
        this.buffers.set(track, buf);
      }
      return buf;
    } catch (err) {
      console.warn('Could not decode', track, err.message);
      return null;
    }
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
    if (!this.musicEnabled) this._pauseTrack();
    else if (this.musicActive && !this.paused) this._resumeTrack();
    this.applyMusicGain();
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
    if (this.paused) {
      this.stopVoice();
      this._pauseTrack();
    } else if (this.musicActive) {
      this._resumeTrack();
    }
    this.applyMusicGain();
  }

  applyMusicGain() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const target = !this.musicEnabled || this.paused || !this.musicActive
      ? 0
      : t < this._duckUntil ? DUCK_VOL : MUSIC_VOL;
    this.musicBus.gain.setTargetAtTime(target, t, 0.07);
  }

  // ---------- Music: TF2 soundtrack shuffle ----------
  startMusic() {
    if (!this.ctx) return;
    this.musicActive = true;
    this.musicOffset = 0;
    this._stopSource();
    const token = ++this._musicToken;
    const ready = this._ready || this._preload.then(() => this.decodeAll());
    Promise.resolve(ready).then(() => {
      if (token !== this._musicToken || !this.musicActive || !this.ctx) return;
      if (!this.musicEnabled || this.paused) return;
      const track = this._pickTrack();
      if (track) this._launchTrack(track, 0, token);
    });
    this.applyMusicGain();
  }

  stopMusic() {
    this.musicActive = false;
    this._musicToken++;
    this._stopSource();
    this.musicTrack = null;
    this.musicOffset = 0;
    this.applyMusicGain();
  }

  _pickTrack() {
    const avail = MUSIC_TRACKS.filter((f) => this.raw.has(f) || this.buffers.has(f));
    if (!avail.length) return null;
    let pick = avail[Math.floor(Math.random() * avail.length)];
    if (avail.length > 1 && pick === this._lastMusic) {
      const idx = avail.indexOf(pick);
      const others = avail.filter((f) => f !== pick);
      pick = others[Math.floor(Math.random() * others.length)] || avail[(idx + 1) % avail.length];
    }
    this._lastMusic = pick;
    return pick;
  }

  async _launchTrack(track, offset, token) {
    const buf = await this._decodeTrack(track);
    if (!buf || token !== this._musicToken) return;
    if (!this.ctx || !this.musicActive || this.paused || !this.musicEnabled) return;
    if (this.musicSource) return;
    this._startTrack(track, buf, offset);
  }

  _advanceTrack() {
    if (!this.ctx || !this.musicActive || this.paused || !this.musicEnabled) return;
    const token = ++this._musicToken;
    const next = this._pickTrack();
    if (next) this._launchTrack(next, 0, token);
  }

  _startTrack(track, buf, offset = 0) {
    if (!this.ctx || !track || !buf) return;
    this._stopSource();
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.musicBus);
    src.onended = () => {
      if (this.musicSource !== src) return;
      this.musicSource = null;
      this.musicOffset = 0;
      this._advanceTrack();
    };
    const off = Math.max(0, Math.min(offset, Math.max(0, buf.duration - 0.06)));
    src.start(this.ctx.currentTime, off);
    this.musicSource = src;
    this.musicTrack = track;
    this.musicOffset = off;
    this.musicStartedAt = this.ctx.currentTime - off;
  }

  _stopSource() {
    if (!this.musicSource) return;
    const src = this.musicSource;
    this.musicSource = null;
    src.onended = null;
    try { src.stop(); } catch { /* already stopped */ }
  }

  _currentOffset() {
    if (!this.musicSource || !this.ctx) return this.musicOffset;
    const buf = this.musicSource.buffer;
    const dur = buf ? buf.duration : 0;
    const raw = this.ctx.currentTime - this.musicStartedAt;
    return dur > 0 ? raw % dur : Math.max(0, raw);
  }

  _pauseTrack() {
    if (!this.musicSource) return;
    this.musicOffset = this._currentOffset();
    this._stopSource();
  }

  _resumeTrack() {
    if (!this.ctx || !this.musicActive || this.paused || !this.musicEnabled) return;
    if (this.musicSource) return;
    const ready = this._ready || this._preload.then(() => this.decodeAll());
    const token = ++this._musicToken;
    Promise.resolve(ready).then(() => {
      if (token !== this._musicToken || !this.musicActive || this.paused || !this.musicEnabled || !this.ctx) return;
      if (this.musicSource) return;
      const track = this.musicTrack && (this.raw.has(this.musicTrack) || this.buffers.has(this.musicTrack))
        ? this.musicTrack
        : this._pickTrack();
      if (track) this._launchTrack(track, this.musicOffset, token);
    });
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
        this.applyMusicGain();
        if (this._duckTimer) clearTimeout(this._duckTimer);
        this._duckTimer = setTimeout(() => {
          this._duckTimer = null;
          this.applyMusicGain();
        }, hold * 1000 + 90);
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
