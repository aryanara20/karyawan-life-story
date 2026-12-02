/**
 * state.js — satu sumber kebenaran untuk kondisi permainan.
 * Tanpa DOM: semua perubahan lewat method, jadi mudah diuji & disimpan.
 */
import {
  CONFIG, CANDIDATES, CAREER, ITEMS, HOUSING, WORK_SLOTS, makeDailyTasks,
} from './data.js';
import { makeRng } from '../core/util.js';

const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const SAVE_KEY = 'karyawan-life-story.save.v2';

export class GameState {
  constructor(opts = {}) {
    this.time = (opts.startHour ?? CONFIG.dayStartHour) * 60; // menit sejak hari 1 00:00
    this.stats = {
      money: CONFIG.startMoney,
      energy: 82,
      mood: 70,
      health: 88,
      reputation: 42,
    };
    this.career = {
      level: 0,
      performance: 20,
      attendance: 0,
      missed: 0,
      overtimeThisMonth: 0,
      shiftsWorked: 0,
      clockedIn: false,
      promotedAt: 0,
    };
    this.flags = {
      partner: null,
      engaged: false,
      married: false,
      children: 0,
      home: 'kos',
      fired: false,
      tutorialDone: false,
      endingSeen: false,
      story: {},
    };
    this.relationships = {};
    for (const c of CANDIDATES) {
      this.relationships[c.id] = { hearts: 0, dates: 0, lastTalk: 0, met: false, left: false };
    }
    this.inventory = {};
    // tugas kantor harian: 3 tugas (2 pagi, 1 siang), diacak per hari
    this.jobs = { day: 0, tasks: [] };
    this.notes = [];       // jurnal kecil di HUD
    this.listeners = new Set();
    this.lastEndedDay = Math.floor(this.time / 1440);
  }

  get day() { return Math.floor(this.time / 1440) + 1; }
  get hourFloat() { return (this.time % 1440) / 60; }
  get hour() { return Math.floor(this.hourFloat); }
  get minute() { return Math.floor(this.time % 60); }
  get year() { return Math.floor((this.day - 1) / CONFIG.seasonDays / 12) + 1; }
  get week() { return Math.floor((this.day - 1) / 7) + 1; }
  get careerInfo() { return CAREER[this.career.level] || CAREER[CAREER.length - 1]; }
  get homeInfo() { return HOUSING.find((h) => h.id === this.flags.home) || HOUSING[0]; }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(type, payload) { for (const fn of this.listeners) fn(type, payload); }

  /* ------------------------------- waktu ------------------------------- */
  advance(minutes) {
    const before = this.day;
    this.time += minutes;
    // energi & mood terkikis seiring waktu
    this.stats.energy = clamp(this.stats.energy - minutes * 0.012);
    if (this.day !== before) {
      this.onNewDay(before);
    }
    this.emit('time');
  }

  onNewDay(prevDay) {
    const day = this.day;
    // biaya hidup tiap 30 hari
    if ((day - 1) % CONFIG.seasonDays === 0) {
      const cost = this.homeInfo.cost;
      this.stats.money -= cost;
      this.pushNote(`Biaya hidup ${this.homeInfo.name}: Rp${cost.toLocaleString('id-ID')}`);
    }
    // kesehatan & mood regenerasi tidur
    this.stats.health = clamp(this.stats.health + 4);
    // denda tidak masuk kerja
    if (!this.career.clockedIn && this.career.shiftsWorked > 0 && day % 7 !== 0) {
      this.career.missed += 1;
      this.stats.reputation = clamp(this.stats.reputation - 2);
    }
    this.career.clockedIn = false;
    this.career.overtimeThisMonth = 0;
    // kandidat yang tidak pernah didekati bisa pergi setelah satu musim
    for (const c of CANDIDATES) {
      const r = this.relationships[c.id];
      if (!this.flags.partner && r.hearts === 0 && day > 45 && !r.left) {
        r.left = true;
        this.pushNote(`${c.name} pindah dari Saranjana. Kamu tidak sempat mengenalnya.`);
      }
    }
    this.emit('newday', { day });
  }

  sleep() {
    const hour = this.hourFloat;
    const toNextMorning = (CONFIG.dayStartHour + 24 - hour) % 24 || 24;
    this.advance(toNextMorning * 60);
    this.stats.energy = clamp(76 + this.homeInfo.energy + Math.random() * 14);
    this.stats.mood = clamp(this.stats.mood + 6 + this.homeInfo.mood * 0.5);
    this.stats.health = clamp(this.stats.health + 5);
    this.emit('sleep');
  }

  /* ------------------------------- uang ------------------------------- */
  spend(amount) {
    if (this.stats.money < amount) return false;
    this.stats.money -= amount;
    this.emit('money', -amount);
    return true;
  }

  earn(amount, reason = '') {
    this.stats.money += amount;
    if (reason) this.pushNote(`${reason}: +Rp${Math.round(amount).toLocaleString('id-ID')}`);
    this.emit('money', amount);
    return amount;
  }

  changeStat(key, delta, reason = '') {
    const limits = { money: [-Infinity, Infinity], energy: [0, 100], mood: [0, 100], health: [0, 100], reputation: [0, 100] };
    const [lo, hi] = limits[key] || [0, 100];
    const before = this.stats[key];
    this.stats[key] = Math.max(lo, Math.min(hi, before + delta));
    if (reason && Math.abs(delta) >= 1) {
      const sign = delta > 0 ? '+' : '';
      this.pushNote(`${reason} ${sign}${Math.round(delta)}`);
    }
    this.emit('stat', { key, delta, value: this.stats[key] });
    return this.stats[key];
  }

  pushNote(text) {
    this.notes.unshift({ text, day: this.day, hour: this.hour });
    if (this.notes.length > 40) this.notes.pop();
    this.emit('note', text);
  }

  /* ------------------------------ karier ------------------------------ */
  clockIn() {
    if (this.hourFloat > 8.5) return { ok: false, msg: 'Kamu terlambat. Absen ditutup jam 08.30.' };
    this.career.clockedIn = true;
    this.career.attendance += 1;
    this.stats.reputation = clamp(this.stats.reputation + 1);
    return { ok: true, msg: 'Absen tercatat. Selamat bekerja.' };
  }

  workShift(hardWork = true) {
    this.career.shiftsWorked += 1;
    const perShift = this.careerInfo.salary / 22;
    const bonus = hardWork ? perShift * 0.12 : perShift * 0.04;
    this.earn(perShift + bonus, 'Gaji harian');
    this.stats.energy = clamp(this.stats.energy - 22);
    this.stats.mood = clamp(this.stats.mood - (hardWork ? 6 : 1));
    this.career.performance = clamp(this.career.performance + (hardWork ? 4.5 : 1.5));
    this.stats.reputation = clamp(this.stats.reputation + (hardWork ? 1.6 : 0.5));
    this.emit('work');
    return { pay: perShift + bonus, performance: this.career.performance };
  }

  overtime(hours = 1) {
    if (this.career.overtimeThisMonth >= CONFIG.overtimeMaxHours) {
      return { ok: false, msg: 'Lembur maksimal 2 jam per hari.' };
    }
    const pay = CONFIG.overtimeRate * hours;
    this.career.overtimeThisMonth += hours;
    this.earn(pay, 'Lembur');
    this.stats.energy = clamp(this.stats.energy - 12 * hours);
    this.career.performance = clamp(this.career.performance + 2 * hours);
    return { ok: true, pay, msg: `Lembur ${hours} jam. +Rp${pay.toLocaleString('id-ID')}` };
  }

  canPromote() {
    const next = CAREER[this.career.level + 1];
    if (!next) return null;
    if (this.career.performance >= next.need && this.stats.reputation >= next.need * 0.7) return next;
    return null;
  }

  promote() {
    const next = this.canPromote();
    if (!next) return null;
    this.career.level += 1;
    this.career.performance = Math.max(0, this.career.performance - 22);
    this.career.promotedAt = this.day;
    this.stats.mood = clamp(this.stats.mood + 16);
    this.pushNote(`Naik jabatan: ${next.title}!`);
    this.emit('promote', next);
    return next;
  }

  /* ----------------------------- hubungan ----------------------------- */
  talkTo(id, giftId = null) {
    const c = CANDIDATES.find((x) => x.id === id);
    const rel = this.relationships[id];
    if (!c || !rel) return { ok: false, msg: 'Tidak ada yang bisa diajak bicara.' };
    rel.met = true;
    let heart = 0;
    if (rel.lastTalk !== this.day) {
      rel.lastTalk = this.day;
      heart = 1;
    }
    let bonusHeart = 0;
    let giftText = '';
    if (giftId) {
      const item = ITEMS[giftId];
      if (this.inventory[giftId] > 0) {
        this.inventory[giftId] -= 1;
        const liked = c.likes.includes(giftId);
        const disliked = c.dislikes.includes(giftId);
        bonusHeart = liked ? 2 : disliked ? 0 : 1;
        if (disliked) bonusHeart = 0;
        giftText = liked ? `${c.name} menyukainya!` : disliked ? `${c.name} menerima, agak canggung.` : `${c.name} menerimanya dengan senang.`;
      }
    }
    const maxHearts = this.flags.partner && this.flags.partner !== id ? 4 : 10;
    rel.hearts = Math.min(maxHearts, rel.hearts + heart + bonusHeart);
    this.stats.mood = clamp(this.stats.mood + 2 + bonusHeart);
    this.emit('relationship', { id, hearts: rel.hearts });
    return { ok: true, hearts: rel.hearts, giftText, gained: heart + bonusHeart };
  }

  dateWith(id, sceneResult) {
    const rel = this.relationships[id];
    if (!rel) return { ok: false, msg: 'Tidak ada yang bisa dikencani.' };
    if (sceneResult.money && !this.spend(sceneResult.money)) {
      return { ok: false, msg: 'Uangmu tidak cukup untuk ini.' };
    }
    rel.dates += 1;
    rel.hearts = Math.min(10, rel.hearts + (sceneResult.heart || 1));
    this.stats.mood = clamp(this.stats.mood + (sceneResult.mood || 3));
    this.stats.energy = clamp(this.stats.energy - 6);
    this.emit('relationship', { id, hearts: rel.hearts });
    return { ok: true, hearts: rel.hearts };
  }

  canPropose(id) {
    const rel = this.relationships[id];
    return rel && rel.hearts >= 10 && !this.flags.partner && !this.flags.married;
  }

  propose(id) {
    if (!this.canPropose(id)) return { ok: false, msg: 'Belum saatnya.' };
    if (!this.spend(2000000)) return { ok: false, msg: 'Butuh Rp2.000.000 untuk melamar.' };
    const c = CANDIDATES.find((x) => x.id === id);
    this.flags.partner = id;
    this.flags.engaged = true;
    this.stats.mood = clamp(this.stats.mood + 25);
    this.pushNote(`Kamu melamar ${c.name}. Ia bilang ya.`);
    this.emit('partner', id);
    return { ok: true, name: c.name };
  }

  marry() {
    if (!this.flags.engaged) return { ok: false, msg: 'Kamu belum bertunangan.' };
    if (!this.spend(6000000)) return { ok: false, msg: 'Butuh Rp6.000.000 untuk pesta kecil.' };
    this.flags.married = true;
    this.flags.engaged = false;
    this.stats.mood = clamp(this.stats.mood + 30);
    this.pushNote('Kamu menikah di pendopo alun-alun. Warga Saranjana datang semua.');
    this.emit('married');
    return { ok: true };
  }

  haveChild() {
    if (!this.flags.married) return { ok: false, msg: 'Belum menikah.' };
    if (this.flags.children >= CONFIG.maxChildren) return { ok: false, msg: 'Cukup tiga anak, kata dokternya.' };
    if (!this.spend(3000000)) return { ok: false, msg: 'Biaya persalinan Rp3.000.000.' };
    this.flags.children += 1;
    this.stats.mood = clamp(this.stats.mood + 22);
    this.stats.energy = clamp(this.stats.energy - 18);
    this.pushNote(`Anak ke-${this.flags.children} lahir. Saranjana makin ramai.`);
    return { ok: true, children: this.flags.children };
  }

  /* ----------------------------- inventori ----------------------------- */
  buy(itemId, qty = 1) {
    const item = ITEMS[itemId];
    if (!item) return { ok: false, msg: 'Barang tidak dikenal.' };
    const total = item.price * qty;
    if (!this.spend(total)) return { ok: false, msg: 'Uangmu tidak cukup.' };
    this.inventory[itemId] = (this.inventory[itemId] || 0) + qty;
    return { ok: true, item, total };
  }

  consume(itemId) {
    if (!this.inventory[itemId]) return { ok: false, msg: 'Tidak ada di tasmu.' };
    const item = ITEMS[itemId];
    this.inventory[itemId] -= 1;
    if (item.energy) this.changeStat('energy', item.energy);
    if (item.mood) this.changeStat('mood', item.mood);
    if (item.health) this.changeStat('health', item.health);
    return { ok: true, item };
  }

  /* ------------------------------- simpan ------------------------------- */
  /* ------------------------------ tugas kantor ------------------------------ */

  /** Pastikan daftar tugas untuk hari ini sudah ada (deterministik per hari). */
  ensureJobs(day = this.day) {
    if (!this.jobs || this.jobs.day !== day || !this.jobs.tasks.length) {
      this.jobs = { day, tasks: makeDailyTasks(day, makeRng(9001 + day * 37)) };
    }
    return this.jobs.tasks;
  }

  /** Tugas ke-i (0..2), sudah dipastikan ada. */
  job(i) {
    return this.ensureJobs()[i] || null;
  }

  get jobsDone() {
    return this.ensureJobs().filter((t) => t.done).length;
  }

  get jobsAllDone() {
    return this.jobsDone >= WORK_SLOTS.length;
  }

  /** Tandai tugas selesai dan catat kualitasnya (0..1). */
  finishJob(i, quality = 0.6, pay = 0) {
    const tasks = this.ensureJobs();
    const t = tasks[i];
    if (!t || t.done) return null;
    t.done = true;
    t.quality = Math.max(0, Math.min(1, quality));
    t.paid = pay;
    this.emit('job', { task: t, index: i });
    return t;
  }

  serialize() {
    return JSON.stringify({
      v: 2,
      time: this.time,
      stats: this.stats,
      career: this.career,
      flags: this.flags,
      relationships: this.relationships,
      inventory: this.inventory,
      jobs: this.jobs,
      notes: this.notes.slice(0, 20),
    });
  }

  save() {
    try {
      localStorage.setItem(SAVE_KEY, this.serialize());
      return true;
    } catch (e) {
      return false;
    }
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (!d || d.v !== 2) return false;
      this.time = d.time;
      Object.assign(this.stats, d.stats);
      Object.assign(this.career, d.career);
      Object.assign(this.flags, d.flags);
      for (const k of Object.keys(this.relationships)) {
        if (d.relationships[k]) Object.assign(this.relationships[k], d.relationships[k]);
      }
      this.inventory = d.inventory || {};
      if (d.jobs && d.jobs.day === Math.floor(this.time / 1440) + 1) this.jobs = d.jobs;
      else this.jobs = { day: 0, tasks: [] };
      this.notes = d.notes || [];
      this.emit('load');
      return true;
    } catch (e) {
      return false;
    }
  }

  static hasSave() {
    try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
  }

  static clearSave() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* abaikan */ }
  }
}
