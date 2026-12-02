/**
 * audio.js — suara prosedural, tanpa satu pun berkas audio.
 *
 * Semua bunyi dibuat dari `AudioContext`: osilator sederhana untuk SFX, tiga
 * osilator detune + filter rendah untuk pad ambient, dan derau putih untuk
 * hujan. Tidak ada sampel, tidak ada MP3 — sejalan dengan aturan repo "tanpa
 * aset pihak ketiga".
 *
 * Tiga lapis:
 *   1. **SFX** — `click`, `ok`, `bad`, `coin`, `door`, `chime`, `catch`.
 *      Dipicu dari `game.js` (bukan dari modul adegan) supaya aturannya tetap
 *      satu tempat.
 *   2. **Bed ambient** — `pagi`, `kerja`, `malam`, `hujan`. Dipilih dari jam
 *      game + cuaca + pemain sedang di dalam ruangan, lalu di-crossfade 1,2 dtk.
 *   3. **Tema 8 detik** — pola nada pentatonik yang ditentukan nomor hari
 *      (`themeForDay`), dipetik pelan di atas bed. Berganti tiap hari baru.
 *
 * Peramban baru mengizinkan audio setelah ada gestur pengguna; `unlock()`
 * dipanggil dari `pointerdown`/`keydown` pertama. Kalau `AudioContext` tidak
 * ada (mis. uji jsdom/Node), seluruh kelas ini jadi no-op — `supported` false —
 * sehingga tidak ada satu pun pemanggil yang perlu menjaga dirinya sendiri.
 */

const PREF_KEY = 'karyawan-life-story.audio.v1';

function readPref() {
  try {
    const v = localStorage.getItem(PREF_KEY);
    if (v === '0') return false;
    if (v === '1') return true;
  } catch (e) { /* localStorage bisa dimatikan */ }
  return true;                     // default: bunyi menyala
}

function writePref(on) {
  try { localStorage.setItem(PREF_KEY, on ? '1' : '0'); } catch (e) { /* abaikan */ }
}

/** Tangga nada pentatonik (A minor pentatonic) untuk tema harian. */
const SCALE = [220.0, 261.63, 293.66, 349.23, 392.0, 440.0, 523.25];

const BEDS = {
  pagi: { root: 196.0, chord: [196.0, 246.94, 293.66], cutoff: 980, lfo: 0.06, gain: 0.5, noise: 0.02 },
  kerja: { root: 174.61, chord: [174.61, 220.0, 261.63], cutoff: 760, lfo: 0.045, gain: 0.42, noise: 0.035 },
  malam: { root: 146.83, chord: [146.83, 174.61, 220.0], cutoff: 520, lfo: 0.03, gain: 0.52, noise: 0.014 },
  hujan: { root: 164.81, chord: [164.81, 196.0, 246.94], cutoff: 660, lfo: 0.05, gain: 0.34, noise: 0.16 },
};

/** Pola 8 detik per hari: 8 ketukan, tiap hari digeser & dibalik. */
export function themeForDay(day) {
  const d = Math.max(1, Math.floor(day));
  const step = [0, 2, 4, 3, 2, 4, 5, 3];
  const pattern = step.map((s, i) => (d % 2 ? s : step[(i + (d % 8)) % step.length]));
  const octave = d % 3 === 0 ? 2 : 1;
  return {
    day: d,
    bpm: 66 + (d % 4) * 4,
    notes: pattern.map((i) => SCALE[i] * octave),
  };
}

export class Audio {
  constructor() {
    const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
    this.supported = !!AC;
    this.AC = AC;
    this.enabled = readPref();
    this.ctx = null;
    this.master = null;
    this.bedNode = null;          // { id, gain, stop() }
    this.bedId = null;
    this.ducked = false;
    this.theme = themeForDay(1);
    this.themeAt = 0;             // sisa waktu ke nada berikutnya
    this.themeStep = 0;
    this.day = 1;
    this.failed = false;
  }

  /* ------------------------------ siklus hidup ------------------------------ */

  /** Buat/segarkan AudioContext. Aman dipanggil berkali-kali. */
  unlock() {
    if (!this.supported || !this.enabled || this.failed) return false;
    try {
      if (!this.ctx) {
        this.ctx = new this.AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.0;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      // naikkan pelan-pelan supaya tidak "pop"
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.linearRampToValueAtTime(0.85, t + 0.8);
      return true;
    } catch (err) {
      this.failed = true;
      console.warn('[audio] tidak bisa membuat AudioContext:', err);
      return false;
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    writePref(this.enabled);
    if (!this.enabled) this.silence();
    else this.unlock();
    return this.enabled;
  }

  setEnabled(on) {
    this.enabled = !!on;
    writePref(this.enabled);
    if (!this.enabled) this.silence();
    else this.unlock();
    return this.enabled;
  }

  /** Matikan semua bunyi tanpa membongkar context (bisa dinyalakan lagi). */
  silence() {
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.linearRampToValueAtTime(0, t + 0.2);
      this.stopBed();
    } catch (e) { /* abaikan */ }
  }

  /* --------------------------------- SFX --------------------------------- */

  /** @param {'click'|'ok'|'bad'|'coin'|'door'|'chime'|'catch'|'step'} name */
  sfx(name) {
    if (!this.enabled || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    switch (name) {
      case 'click':
        this.tone({ at: now, freq: 760, to: 620, dur: 0.055, type: 'square', gain: 0.05 });
        break;
      case 'ok':
        this.tone({ at: now, freq: 659.25, dur: 0.09, type: 'triangle', gain: 0.075 });
        this.tone({ at: now + 0.075, freq: 987.77, dur: 0.11, type: 'triangle', gain: 0.065 });
        break;
      case 'bad':
        this.tone({ at: now, freq: 233.08, to: 155.56, dur: 0.22, type: 'sawtooth', gain: 0.055 });
        break;
      case 'coin':
        this.tone({ at: now, freq: 1046.5, dur: 0.07, type: 'sine', gain: 0.08 });
        this.tone({ at: now + 0.06, freq: 1568.0, dur: 0.13, type: 'sine', gain: 0.06 });
        break;
      case 'door':
        this.noiseBurst({ at: now, dur: 0.22, type: 'lowpass', freq: 620, gain: 0.1 });
        break;
      case 'chime':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this.tone({ at: now + i * 0.11, freq: f, dur: 0.55, type: 'sine', gain: 0.05 });
        });
        break;
      case 'catch':
        this.tone({ at: now, freq: 392.0, to: 784.0, dur: 0.18, type: 'triangle', gain: 0.07 });
        this.noiseBurst({ at: now + 0.02, dur: 0.18, type: 'bandpass', freq: 1400, gain: 0.05 });
        break;
      case 'step':
        this.noiseBurst({ at: now, dur: 0.05, type: 'lowpass', freq: 420, gain: 0.02 });
        break;
      default:
        break;
    }
  }

  /** Satu nada dengan amplop sederhana. */
  tone({ at, freq, to = null, dur = 0.12, type = 'sine', gain = 0.06 }) {
    if (!this.ctx || !this.master) return;
    try {
      const t0 = Math.max(at, this.ctx.currentTime);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + Math.min(0.03, dur * 0.3));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch (e) { /* abaikan */ }
  }

  /** Derau pendek: pintu, angin, tetes. */
  noiseBurst({ at, dur = 0.2, type = 'lowpass', freq = 800, gain = 0.06 }) {
    if (!this.ctx || !this.master) return;
    try {
      const t0 = Math.max(at, this.ctx.currentTime);
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.value = gain;
      src.connect(f);
      f.connect(g);
      g.connect(this.master);
      src.start(t0);
    } catch (e) { /* abaikan */ }
  }

  /* -------------------------------- ambient -------------------------------- */

  /**
   * Pilih bed dari keadaan permainan. Dipanggil tiap frame — perubahan baru
   * terjadi kalau id-nya berbeda.
   * @param {{hour:number, weather:string, indoor:boolean, busy:boolean}} info
   */
  update(dt, info = {}) {
    if (!this.enabled || !this.ctx || !this.master) return;
    const hour = info.hour ?? 8;
    const weather = info.weather || 'cerah';
    let want = 'pagi';
    if (weather === 'hujan') want = 'hujan';
    else if (hour < 5.5 || hour >= 19.5) want = 'malam';
    else if (info.indoor) want = 'kerja';
    this.setBed(want);

    // ducking saat ada dialog/panel supaya suara tidak menutupi bacaan
    const duck = info.busy ? 0.32 : 1;
    if (this.ducked !== info.busy) {
      this.ducked = !!info.busy;
      try {
        const t = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(t);
        this.master.gain.linearRampToValueAtTime(0.85 * duck, t + 0.35);
      } catch (e) { /* abaikan */ }
    }

    // tema harian: satu nada tiap ~0,75 dtk selama 8 detik, lalu jeda
    if (info.day && info.day !== this.day) {
      this.day = info.day;
      this.theme = themeForDay(info.day);
      this.themeStep = 0;
      this.themeAt = 1.5;
    }
    this.themeAt -= dt;
    if (this.themeAt <= 0) {
      const n = this.theme.notes[this.themeStep % this.theme.notes.length];
      const pluck = 0.028 + (this.themeStep % 4 === 0 ? 0.012 : 0);
      this.tone({ at: this.ctx.currentTime, freq: n, dur: 0.9, type: 'triangle', gain: pluck });
      this.tone({ at: this.ctx.currentTime, freq: n * 2, dur: 0.45, type: 'sine', gain: pluck * 0.4 });
      this.themeStep += 1;
      const beat = 60 / this.theme.bpm;
      this.themeAt = this.themeStep >= 8 ? 8 * beat : beat;
      if (this.themeStep >= 8) this.themeStep = 0;
    }
  }

  /** Ganti bed dengan crossfade 1,2 detik. */
  setBed(id) {
    if (!this.ctx || !this.master || this.bedId === id) return;
    const spec = BEDS[id];
    if (!spec) return;
    this.bedId = id;
    const t = this.ctx.currentTime;
    const next = this.buildBed(spec);
    try {
      next.gain.gain.setValueAtTime(0.0001, t);
      next.gain.gain.linearRampToValueAtTime(1, t + 1.2);
    } catch (e) { /* abaikan */ }
    const old = this.bedNode;
    if (old) {
      try {
        old.gain.gain.cancelScheduledValues(t);
        old.gain.gain.setValueAtTime(old.gain.gain.value || 1, t);
        old.gain.gain.linearRampToValueAtTime(0.0001, t + 1.2);
        setTimeout(() => { try { old.stop(); } catch (e) { /* abaikan */ } }, 1500);
      } catch (e) { /* abaikan */ }
    }
    this.bedNode = next;
  }

  buildBed(spec) {
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    gain.connect(this.master);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = spec.cutoff;
    filter.Q.value = 0.6;
    filter.connect(gain);

    const oscs = [];
    for (let i = 0; i < spec.chord.length; i++) {
      const o = ctx.createOscillator();
      o.type = i === 0 ? 'sine' : 'triangle';
      o.frequency.value = spec.chord[i];
      o.detune.value = (i - 1) * 6;
      const g = ctx.createGain();
      g.gain.value = (spec.gain * (i === 0 ? 0.06 : 0.035));
      o.connect(g);
      g.connect(filter);
      o.start();
      oscs.push(o);
    }

    // LFO pelan pada filter: pad terasa "bernafas"
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = spec.lfo;
    lfoGain.gain.value = spec.cutoff * 0.28;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    // lapisan derau: hujan / angin kota
    let noise = null;
    if (spec.noise > 0.005) {
      const len = Math.floor(ctx.sampleRate * 2);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      noise = ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const nf = ctx.createBiquadFilter();
      nf.type = spec.noise > 0.1 ? 'bandpass' : 'highpass';
      nf.frequency.value = spec.noise > 0.1 ? 2400 : 3200;
      nf.Q.value = 0.4;
      const ng = ctx.createGain();
      ng.gain.value = spec.noise;
      noise.connect(nf);
      nf.connect(ng);
      ng.connect(gain);
      noise.start();
    }

    return {
      gain,
      stop() {
        try { oscs.forEach((o) => o.stop()); } catch (e) { /* abaikan */ }
        try { lfo.stop(); } catch (e) { /* abaikan */ }
        try { if (noise) noise.stop(); } catch (e) { /* abaikan */ }
        try { gain.disconnect(); } catch (e) { /* abaikan */ }
      },
    };
  }

  stopBed() {
    const old = this.bedNode;
    this.bedNode = null;
    this.bedId = null;
    if (!old) return;
    try { old.stop(); } catch (e) { /* abaikan */ }
  }

  /** Ringkasan untuk HUD/pengujian. */
  probe() {
    return {
      supported: this.supported,
      enabled: this.enabled,
      running: !!this.ctx && this.ctx.state === 'running',
      bed: this.bedId,
      themeDay: this.theme.day,
      notes: this.theme.notes.slice(0, 4),
    };
  }
}
