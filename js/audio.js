// Sound, synthesised with the Web Audio API so the project needs no audio files.
// Nothing is created and nothing plays until the visitor turns sound on.
// If Web Audio is missing or fails, every call here quietly does nothing.
import { CONFIG } from './config.js';
import { rand } from './util.js';

const AC = window.AudioContext || window.webkitAudioContext;

export const audio = {
  supported: !!AC,
  enabled: false,
  hushed: false,
  ctx: null,
  buffers: {},

  async enable() {
    if (!this.supported) return false;
    try {
      if (!this.ctx) this._build();
      await this.ctx.resume();
      this.enabled = true;
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.setTargetAtTime(this.hushed ? 0 : CONFIG.audio.volume, this.ctx.currentTime, 0.6);
      this._startAmbience();
      this._loadFiles();
      return true;
    } catch (e) {
      console.warn('Audio unavailable, staying silent.', e);
      this.supported = false; this.enabled = false;
      return false;
    }
  },

  disable() {
    this.enabled = false;
    if (this.ctx) this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
  },

  /* Step back while a video plays, and return afterwards if sound is still on. */
  hush(on) {
    if (this.hushed === on) return;
    this.hushed = on;
    if (this.enabled && this.ctx) { this.master.gain.cancelScheduledValues(this.ctx.currentTime); this.master.gain.setTargetAtTime(on ? 0 : CONFIG.audio.volume, this.ctx.currentTime, on ? 0.2 : 0.6); }
  },

  _build() {
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain(); this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 3;
    this.master.connect(comp); comp.connect(ctx.destination);
    // one shared noise buffer
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    // a small feedback delay gives the bells some air
    this.echo = ctx.createDelay(1.5); this.echo.delayTime.value = 0.42;
    const fb = ctx.createGain(); fb.gain.value = 0.38;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
    this.echo.connect(lp); lp.connect(fb); fb.connect(this.echo);
    const wet = ctx.createGain(); wet.gain.value = 0.5;
    this.echo.connect(wet); wet.connect(this.master);
  },

  _noise(loop = false) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf; s.loop = loop;
    return s;
  },

  _startAmbience() {
    if (this.ambience) return;
    const ctx = this.ctx, t = ctx.currentTime;
    this.ambience = true;

    // wind: looping noise through a slowly wandering low-pass
    const wind = this._noise(true);
    const wf = ctx.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 380; wf.Q.value = 0.6;
    const wg = ctx.createGain(); wg.gain.value = 0.085;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lg = ctx.createGain(); lg.gain.value = 170;
    lfo.connect(lg); lg.connect(wf.frequency);
    const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.11;
    const lg2 = ctx.createGain(); lg2.gain.value = 0.035;
    lfo2.connect(lg2); lg2.connect(wg.gain);
    wind.connect(wf); wf.connect(wg); wg.connect(this.master);
    wind.start(t); lfo.start(t); lfo2.start(t);

    // pad: a soft open chord, each voice breathing at its own pace
    const pad = ctx.createGain(); pad.gain.value = 0.05;
    const pf = ctx.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = 900;
    pad.connect(pf); pf.connect(this.master);
    [146.83, 220.0, 277.18, 329.63, 440.0].forEach((f, i) => {
      for (const det of [-4, 4]) {
        const o = ctx.createOscillator(); o.type = i < 2 ? 'triangle' : 'sine'; o.frequency.value = f; o.detune.value = det;
        const g = ctx.createGain(); g.gain.value = 0.25;
        const l = ctx.createOscillator(); l.frequency.value = 0.05 + i * 0.017;
        const d = ctx.createGain(); d.gain.value = 0.2;
        l.connect(d); d.connect(g.gain);
        o.connect(g); g.connect(pad); o.start(t); l.start(t);
      }
    });

    // crickets and music-box notes, scheduled a little at a time
    const scale = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66, 1318.5];
    const tick = () => {
      if (!this.ctx) return;
      if (this.enabled) {
        if (Math.random() < 0.6) this._cricket();
        if (Math.random() < 0.32) this._bell(scale[Math.floor(Math.random() * scale.length)], 0.05);
      }
      this._timer = setTimeout(tick, 900 + Math.random() * 1500);
    };
    tick();
  },

  _cricket() {
    const ctx = this.ctx, t0 = ctx.currentTime + 0.05;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const out = ctx.createGain(); out.gain.value = 0.016 + Math.random() * 0.012;
    if (pan) { pan.pan.value = rand(-0.8, 0.8); out.connect(pan); pan.connect(this.master); } else out.connect(this.master);
    const f = 3900 + Math.random() * 900;
    const chirps = 2 + Math.floor(Math.random() * 3);
    for (let c = 0; c < chirps; c++) {
      for (let p = 0; p < 3; p++) {
        const t = t0 + c * 0.19 + p * 0.028;
        const o = ctx.createOscillator(); o.frequency.value = f;
        const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.006); g.gain.exponentialRampToValueAtTime(0.001, t + 0.024);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.03);
      }
    }
  },

  _bell(freq, vol = 0.08, when = 0) {
    const ctx = this.ctx, t = ctx.currentTime + when;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq * 2.76;
    const g2 = ctx.createGain(); g2.gain.value = 0.18;
    o.connect(g); o2.connect(g2); g2.connect(g);
    g.connect(this.master); g.connect(this.echo);
    o.start(t); o2.start(t); o.stop(t + 2.3); o2.stop(t + 2.3);
  },

  /* Shaped burst of filtered noise: the building block for most effects. */
  _burst({ when = 0, dur = 0.2, type = 'bandpass', f0 = 1000, f1 = null, q = 1, vol = 0.3, attack = 0.005, pan = 0 }) {
    const ctx = this.ctx, t = ctx.currentTime + when;
    const s = this._noise(); s.playbackRate.value = rand(0.8, 1.2);
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g);
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.master); } else g.connect(this.master);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  },

  _tone({ when = 0, dur = 0.3, f0 = 440, f1 = null, type = 'sine', vol = 0.2 }) {
    const ctx = this.ctx, t = ctx.currentTime + when;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  },

  /* Optional recorded files from config; fall back to synthesis if absent. */
  async _loadFiles() {
    if (this._filesTried) return;
    this._filesTried = true;
    for (const [name, url] of Object.entries(CONFIG.audio.files || {})) {
      if (!url) continue;
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(res.status);
        this.buffers[name] = await this.ctx.decodeAudioData(await res.arrayBuffer());
      } catch (e) { console.warn(`Sound "${name}" not found at ${url}; using the built-in sound.`); }
    }
  },

  play(name, opts = {}) {
    if (!this.enabled || !this.ctx) return;
    try {
      if (this.buffers[name]) {
        const s = this.ctx.createBufferSource(); s.buffer = this.buffers[name];
        const g = this.ctx.createGain(); g.gain.value = opts.vol ?? 0.8;
        s.connect(g); g.connect(this.master); s.start();
        return;
      }
      const fn = this.sfx[name];
      if (fn) fn.call(this, opts);
    } catch (e) { /* stay silent */ }
  },

  sfx: {
    page() {
      this._burst({ dur: 0.42, type: 'bandpass', f0: 900, f1: 3800, q: 0.8, vol: 0.18, attack: 0.12 });
      this._burst({ when: 0.3, dur: 0.12, type: 'highpass', f0: 3000, vol: 0.08 });
    },
    door() {                                                  // a latch, then the soft weight of the door
      this._tone({ dur: 0.06, f0: 420, f1: 210, vol: 0.09 }); this._burst({ dur: 0.05, type: 'bandpass', f0: 1500, q: 2, vol: 0.14 });
      this._burst({ when: 0.12, dur: 0.55, type: 'lowpass', f0: 380, f1: 180, vol: 0.12, attack: 0.18 });
    },
    stairs() {
      for (let i = 0; i < 5; i++) { this._burst({ when: 0.12 + i * 0.23, dur: 0.07, type: 'lowpass', f0: 300 + (i % 2) * 70, vol: 0.26 }); this._tone({ when: 0.12 + i * 0.23, dur: 0.08, f0: 130 + i * 7, f1: 80, vol: 0.09 }); }
    },
    envelope() {
      for (let i = 0; i < 7; i++) this._burst({ when: i * 0.07 + Math.random() * 0.03, dur: 0.07, type: 'highpass', f0: 1800 + Math.random() * 2500, vol: 0.12 + Math.random() * 0.1 });
      this._burst({ when: 0.55, dur: 0.5, type: 'bandpass', f0: 1200, f1: 2800, q: 0.7, vol: 0.12, attack: 0.15 });
    },
    seal() {
      this._burst({ dur: 0.06, type: 'bandpass', f0: 900, q: 2, vol: 0.4 });
      this._tone({ dur: 0.08, f0: 260, f1: 110, vol: 0.2 });
    },
    whoosh({ pan = 0 } = {}) {
      this._burst({ dur: 0.95, type: 'bandpass', f0: 500, f1: 2600, q: 2.2, vol: 0.1, attack: 0.25, pan });
      this._tone({ dur: 0.9, f0: 700, f1: 1700, vol: 0.012 });
    },
    firework({ pan = 0, style = '' } = {}) {
      this._tone({ dur: 0.9, f0: 92, f1: 34, vol: 0.5 });
      this._burst({ dur: 0.5, type: 'lowpass', f0: 1100, f1: 110, vol: 0.55, attack: 0.004, pan });
      this._burst({ when: 0.05, dur: 1.5, type: 'lowpass', f0: 3200, f1: 260, vol: 0.14, attack: 0.02, pan });
      if (style === 'glitter' || style === 'chrysanthemum') {
        for (let i = 0; i < 26; i++) this._burst({ when: 0.4 + Math.random() * 1.5, dur: 0.035, type: 'highpass', f0: 4200 + Math.random() * 3000, vol: 0.03 + Math.random() * 0.05, pan: pan + rand(-0.3, 0.3) });
      }
      if (style === 'heart') [880, 1108.7, 1318.5].forEach((f, i) => this._bell(f, 0.05, 0.12 + i * 0.1));
    },
    chime() { [987.77, 1318.5, 1760].forEach((f, i) => this._bell(f, 0.07, i * 0.09)); },
    hop() { this._tone({ dur: 0.16, f0: 330, f1: 620, vol: 0.07 }); },
    boing() { this._tone({ dur: 0.34, f0: 240, f1: 760, vol: 0.10 }); this._tone({ when: 0.05, dur: 0.30, f0: 360, f1: 1100, vol: 0.05 }); },
    bonk() { this._tone({ dur: 0.18, f0: 300, f1: 120, vol: 0.14 }); this._burst({ dur: 0.07, type: 'bandpass', f0: 700, q: 2, vol: 0.10 }); },
    star({ n = 0 } = {}) { const f = 659.25 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26][n % 12] / 12); this._bell(f, 0.08); this._bell(f * 1.5, 0.04, 0.07); },
    fanfare() { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this._bell(f, 0.08, i * 0.12)); [1046.5, 1318.5, 1568].forEach((f) => this._bell(f, 0.06, 0.72)); },
    discover() { [739.99, 987.77].forEach((f, i) => this._bell(f, 0.06, i * 0.12)); },
    clink() {
      [2093, 2637, 3520].forEach((f, i) => this._tone({ dur: 0.7 - i * 0.12, f0: f * (1 + i * 0.003), vol: 0.09 - i * 0.02 }));
      this._burst({ dur: 0.02, type: 'highpass', f0: 5000, vol: 0.15 });
    },
  },
};
