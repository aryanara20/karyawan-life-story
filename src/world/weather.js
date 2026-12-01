/**
 * weather.js — cuaca Saranjana yang berganti sendiri seiring waktu.
 *
 * Empat keadaan: cerah, berawan, mendung, hujan. Setiap keadaan punya durasi
 * 2–5 jam game, dan perpindahannya dihaluskan (bukan lompatan) supaya langit
 * dan cahaya terasa mengalir. Modul ini bebas DOM: hanya angka.
 */

export const WEATHER = {
  cerah: {
    id: 'cerah', name: 'Cerah', icon: '☀️',
    sunMul: 1.0, ambMul: 1.0, fogMul: 0.85, rain: 0, cloud: 0.15, wind: 0.3, tint: 0xeef2f4, expoMul: 1.0,
    hint: 'Langit bersih. Jemuran warga penuh.',
  },
  berawan: {
    id: 'berawan', name: 'Berawan', icon: '⛅',
    sunMul: 0.78, ambMul: 1.06, fogMul: 1.2, rain: 0, cloud: 0.5, wind: 0.6, tint: 0xd6dde3, expoMul: 0.97,
    hint: 'Awan tebal, matahari kadang menyembul.',
  },
  mendung: {
    id: 'mendung', name: 'Mendung', icon: '☁️',
    sunMul: 0.5, ambMul: 1.14, fogMul: 1.7, rain: 0, cloud: 0.85, wind: 0.9, tint: 0xa9b3bb, expoMul: 0.93,
    hint: 'Awan gelap menggantung di atas sawah.',
  },
  hujan: {
    id: 'hujan', name: 'Hujan', icon: '🌧️',
    sunMul: 0.33, ambMul: 1.1, fogMul: 2.1, rain: 1, cloud: 1, wind: 1.2, tint: 0x8d98a3, expoMul: 0.9,
    hint: 'Hujan deras. Jalan jadi licin dan lengang.',
  },
};

const ORDER = ['cerah', 'berawan', 'mendung', 'hujan', 'mendung', 'berawan'];
const rnd = (a) => a[Math.floor(Math.random() * a.length)];

/** Campur dua warna hex per kanal. */
function mixHex(x, y, t) {
  const xr = (x >> 16) & 255, xg = (x >> 8) & 255, xb = x & 255;
  const yr = (y >> 16) & 255, yg = (y >> 8) & 255, yb = y & 255;
  return ((Math.round(xr + (yr - xr) * t) << 16) | (Math.round(xg + (yg - xg) * t) << 8) | Math.round(xb + (yb - xb) * t));
}

/** Bobot transisi antar keadaan: 0 = sama sekali belum, 1 = selesai. */
function mixState(a, b, t) {
  const out = { rain: a.rain + (b.rain - a.rain) * t, wind: a.wind + (b.wind - a.wind) * t,
    cloud: a.cloud + (b.cloud - a.cloud) * t };
  out.sunMul = a.sunMul + (b.sunMul - a.sunMul) * t;
  out.ambMul = a.ambMul + (b.ambMul - a.ambMul) * t;
  out.fogMul = a.fogMul + (b.fogMul - a.fogMul) * t;
  out.expoMul = a.expoMul + (b.expoMul - a.expoMul) * t;
  out.tint = mixHex(a.tint, b.tint, t);
  return out;
}

export class Weather {
  constructor(seed = Math.random() * 1000) {
    this.current = WEATHER.cerah;
    this.previous = WEATHER.cerah;
    this.t = 1;              // progres transisi
    this.transitionRate = 1 / 0.55;  // transisi ±0,55 jam game
    this.left = 2.5;         // sisa durasi (jam game)
    this.rng = () => Math.random();
    this.onChange = null;
    this.totalChanges = 0;
    // mulai pagi biasanya cerah, sesekali berawan
    this.current = Math.random() < 0.7 ? WEATHER.cerah : WEATHER.berawan;
    this.previous = this.current;
  }

  /** @param {number} dt detik nyata @param {number} gameHours jam game yang lewat */
  update(dt, gameHours) {
    this.t = Math.min(1, this.t + gameHours * this.transitionRate);
    this.left -= gameHours;
    if (this.left <= 0 && this.t >= 1) {
      const next = this.pickNext();
      this.previous = this.current;
      this.current = next;
      this.t = 0;
      this.left = 2 + Math.random() * 3;
      this.totalChanges += 1;
      if (this.onChange) this.onChange(next, this.previous);
    }
    return this.sample();
  }

  pickNext() {
    // cenderung lanjut ke tetangga di daftar; hujan lebih jarang
    const idx = ORDER.indexOf(this.current.id);
    let nextId;
    if (this.current.id === 'hujan') nextId = 'mendung';
    else if (this.current.id === 'mendung') nextId = Math.random() < 0.55 ? 'hujan' : 'berawan';
    else nextId = ORDER[(Math.max(0, idx) + 1) % ORDER.length];
    if (nextId === 'hujan' && Math.random() < 0.35) nextId = 'berawan';
    return WEATHER[nextId] || WEATHER.cerah;
  }

  /** Nilai yang sudah diblending, siap dipakai renderer. */
  sample() {
    const a = this.previous;
    const b = this.current;
    const t = this.t;
    const smooth = t * t * (3 - 2 * t);
    const m = mixState(a, b, smooth);
    return {
      ...m,
      id: b.id,
      name: b.name,
      icon: b.icon,
      hint: b.hint,
      settled: t >= 1,
    };
  }

  /** Ringkas untuk disimpan / ditampilkan. */
  describe() {
    const s = this.sample();
    return { id: s.id, name: s.name, icon: s.icon };
  }

  force(id, instant = false) {
    const next = WEATHER[id];
    if (!next) return;
    this.previous = instant ? next : this.current;
    this.current = next;
    this.t = instant ? 1 : 0;
    this.left = 2 + Math.random() * 3;
  }
}

export const weatherById = (id) => WEATHER[id] || WEATHER.cerah;
