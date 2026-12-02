/**
 * state.js — satu sumber kebenaran untuk kondisi permainan.
 * Tanpa DOM: semua perubahan lewat method, jadi mudah diuji & disimpan.
 */
import {
  CONFIG, CANDIDATES, CAREER, ITEMS, HOUSING, WORK_SLOTS, makeDailyTasks, WEDDING, HOME,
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
      childBorn: [],          // hari lahir tiap anak (untuk tingkat umur)
      home: 'kos',
      harmony: 0,             // kerukunan rumah tangga 0–100 (diisi saat menikah)
      weddingDay: 0,
      weddingTier: '',
      lastHomeDay: 0,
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
    // rumah tangga: jarang pulang membuat kerukunan menurun, rumah hangat menaikkan mood
    if (this.flags.married) {
      const last = this.flags.lastHomeDay || day;
      if (day - last > 1) this.flags.harmony = clamp((this.flags.harmony ?? 70) + HOME.drift);
      if ((this.flags.harmony ?? 70) >= 70) this.stats.mood = clamp(this.stats.mood + HOME.warm);
      const ann = HOME.anniversary;
      if (this.flags.weddingDay && (day - this.flags.weddingDay) % ann.days === 0) {
        this.flags.harmony = clamp((this.flags.harmony ?? 70) + ann.harmony);
        this.stats.mood = clamp(this.stats.mood + ann.mood);
        this.pushNote(`${ann.note}: hari ke-${day - this.flags.weddingDay}.`);
      }
      const kids = this.childAges().filter((k) => k.id !== 'bayi').length;
      if (kids > 0 && (day - 1) % CONFIG.seasonDays === 0) {
        const cost = kids * HOME.childCost;
        this.stats.money -= cost;
        this.pushNote(`Biaya sekolah ${kids} anak: Rp${cost.toLocaleString('id-ID')}`);
      }
    }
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
    // tidur di rumah sendiri lebih hangat: kerukunan ≥ 55 menambah mood
    const warm = this.flags.married && (this.flags.harmony ?? 0) >= 55 ? HOME.sleepBonus : 0;
    this.stats.energy = clamp(76 + this.homeInfo.energy + Math.random() * 14);
    this.stats.mood = clamp(this.stats.mood + 6 + this.homeInfo.mood * 0.5 + warm);
    this.stats.health = clamp(this.stats.health + 5);
    if (this.flags.married) this.flags.lastHomeDay = this.day;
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

  /**
   * Menikah: biaya & hadiah ditentukan pilihan pesta (`WEDDING.tiers`) dan
   * apakah janji yang diucapkan cocok dengan nada favorit pasangannya.
   */
  marry(opts = {}) {
    if (!this.flags.engaged) return { ok: false, msg: 'Kamu belum bertunangan.' };
    const tier = WEDDING.tiers.find((t) => t.id === opts.tier) || WEDDING.tiers[1];
    if (this.stats.money < tier.cost) {
      return { ok: false, msg: `Butuh Rp${tier.cost.toLocaleString('id-ID')} untuk pesta itu.` };
    }
    this.spend(tier.cost);
    const b = opts.vowOk ? WEDDING.vowBonus : { mood: 0, harmony: 0, reputation: 0 };
    this.flags.married = true;
    this.flags.engaged = false;
    this.flags.weddingDay = this.day;
    this.flags.weddingTier = tier.id;
    this.flags.harmony = clamp((this.flags.harmony || 0) + tier.harmony + b.harmony);
    this.flags.lastHomeDay = this.day;
    this.stats.mood = clamp(this.stats.mood + tier.mood + b.mood);
    this.stats.reputation = clamp(this.stats.reputation + tier.reputation + b.reputation);
    this.pushNote(`Menikah di pendopo (${tier.name}, ${tier.guests} tamu).`);
    this.emit('married', tier);
    return { ok: true, tier: tier.id, cost: tier.cost, harmony: this.flags.harmony };
  }

  /** Tingkat umur tiap anak, dari `flags.childBorn` (1 bulan = 30 hari). */
  childAges() {
    const born = this.flags.childBorn || [];
    const tiers = HOME.childTiers;
    return born.map((d) => {
      const months = Math.max(0, Math.floor((this.day - d) / 30));
      const tier = tiers.find((t) => months <= t.max) || tiers[tiers.length - 1];
      return { months, id: tier.id, label: tier.label };
    });
  }

  /**
   * Pulang ke rumah: satu sikap (dengar / cerita / lelah) lalu opsional makan
   * malam. Kerukunan naik-turun di sini; waktu & uang ikut dipotong.
   */
  visitHome(opts = {}) {
    if (!this.flags.married) return { ok: false, msg: 'Belum ada yang menunggu di rumah.' };
    const reply = HOME.replies.find((r) => r.id === opts.tone) || HOME.replies[0];
    const tier = HOME.tiers[this.flags.home] || HOME.tiers.kos;
    const eatOn = !!opts.eat;
    if (eatOn && this.stats.money < tier.eat) {
      return { ok: false, msg: 'Uang tidak cukup untuk makan malam.' };
    }
    if (eatOn) this.spend(tier.eat);
    const playOn = !!opts.play && this.flags.children > 0;
    let harmony = reply.harmony;
    let mood = reply.mood;
    let minutes = HOME.replyMinutes;
    if (eatOn) {
      harmony += HOME.eat.harmony;
      mood += HOME.eat.mood;
      minutes += HOME.eatMinutes;
    }
    if (playOn) {
      harmony += HOME.play.harmony;
      mood += HOME.play.mood;
      minutes += HOME.play.minutes;
    }
    this.flags.harmony = clamp((this.flags.harmony ?? 70) + harmony);
    this.flags.lastHomeDay = this.day;
    this.stats.mood = clamp(this.stats.mood + mood);
    this.advance(minutes);
    this.pushNote(`Pulang ke rumah: ${reply.id}${eatOn ? ', makan malam' : ''}${playOn ? ', main dengan anak' : ''} (kerukunan ${Math.round(this.flags.harmony)}).`);
    return {
      ok: true, harmony: this.flags.harmony, mood, minutes,
      cost: eatOn ? tier.eat : 0, tone: reply.id, play: playOn,
    };
  }

  haveChild() {
    if (!this.flags.married) return { ok: false, msg: 'Belum menikah.' };
    if (this.flags.children >= CONFIG.maxChildren) return { ok: false, msg: 'Cukup tiga anak, kata dokternya.' };
    if (!this.spend(3000000)) return { ok: false, msg: 'Biaya persalinan Rp3.000.000.' };
    this.flags.children += 1;
    if (!Array.isArray(this.flags.childBorn)) this.flags.childBorn = [];
    this.flags.childBorn.push(this.day);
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
