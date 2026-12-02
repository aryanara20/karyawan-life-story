/**
 * state.js — satu sumber kebenaran untuk kondisi permainan.
 * Tanpa DOM: semua perubahan lewat method, jadi mudah diuji & disimpan.
 */
import {
  CONFIG, CANDIDATES, CAREER, ITEMS, HOUSING, WORK_SLOTS, makeDailyTasks, WEDDING, HOME,
  JADIAN, LAMARAN, BIRTHDAY, DIARY, LENCANA, EPILOG, EVENTS,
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
      couple: null,           // pacaran (lapis 1): id kandidat yang kamu temani
      coupleDay: 0,
      coupleWay: '',
      chatDay: 0,             // hari terakhir kirim pesan
      lamarTryDay: -99,       // hari terakhir melamar (untuk jeda "minta waktu")
      lamarPlace: '',
      partner: null,
      engaged: false,
      married: false,
      children: 0,
      childBorn: [],          // hari lahir tiap anak (untuk tingkat umur)
      birthdayDone: [],       // ulang tahun ke-berapa per anak yang sudah dirayakan
      home: 'kos',
      harmony: 0,             // kerukunan rumah tangga 0–100 (diisi saat menikah)
      weddingDay: 0,
      weddingTier: '',
      lastHomeDay: 0,
      fired: false,
      tutorialDone: false,
      endingSeen: false,
      endingDay: 0,
      story: {},
      diary: [],              // halaman buku harian, terbaru dulu
      album: [],              // foto wajib (sekali seumur cerita)
      shots: [],              // foto manual dari tombol 📷
      lencana: [],            // id lencana yang sudah didapat
      readDay: 0,             // hari terakhir membaca buku
      smokeDay: 0,            // hari terakhir merokok
      smokeStreak: 0,         // berapa hari berturut merokok
      plants: 0,              // pot tanaman di rumah (maks 3)
      cat: false,             // kucing kos sudah diadopsi
      event: null,            // kejadian hari ini { id, day, done, choice }
      eventDay: 0,            // hari kejadian terakhir (untuk jeda)
      eventLog: [],           // riwayat kejadian terbaru
    };
    this.relationships = {};
    for (const c of CANDIDATES) {
      this.relationships[c.id] = { hearts: 0, dates: 0, lastTalk: 0, met: false, left: false };
    }
    this.inventory = {};
    // penghitung kecil untuk lencana & epilog (gelombang C).
    // Disimpan terpisah dari `stats` supaya tidak ikut naik-turun.
    this.counts = {
      fish: 0,        // ikan yang berhasil dijual
      worship: 0,     // ibadah selesai
      cook: 0,        // bantu masak di dapur warung
      study: 0,       // belajar di sekolah
      gift: 0,        // hadiah yang diberikan ke warga
      date: 0,        // kencan yang dijalani sampai selesai
      cheer: 0,       // ulang tahun anak yang dirayakan
      shot: 0,        // foto manual (hanya dipakai untuk id unik)
      event: 0,       // kejadian harian yang sudah ditangani
    };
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
    // "dunia hidup": tanaman menyejukkan kamar, rokok menagih badannya
    if (this.flags.plants > 0) {
      this.stats.mood = clamp(this.stats.mood + Math.min(3, this.flags.plants));
    }
    if (this.flags.smokeStreak > 0 && this.day - (this.flags.smokeDay || 0) > 1) {
      this.flags.smokeStreak = 0;          // sehari tanpa rokok memutus rantai
    }
    if (this.flags.smokeStreak >= 3) {
      this.changeStat('health', -2);
      if (this.flags.smokeStreak === 5) {
        this.pushNote('Batukmu tidak berhenti semalaman. Mungkin sudah waktunya berhenti merokok.');
      }
    }
    // satu kabar per hari (maks), dengan jeda minimal satu hari
    this.rollEvent();
    // gelombang C: tutup halaman harian hari yang baru lewat, lalu cek lencana
    this.closeDiaryPage(prevDay);
    this.checkAchievements();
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

  /* ==================================================================== */
  /*  Gelombang C: penghitung, buku harian, album, lencana, epilog        */
  /* ==================================================================== */

  /**
   * Tambah penghitung kecil untuk lencana (`counts.fish`, `counts.worship`, …).
   * Dipanggil dari aksi yang memang sudah ada, jadi tidak ada logika ganda.
   * @param {keyof GameState['counts']} key
   * @param {number} n
   */
  bump(key, n = 1) {
    if (!this.counts) this.counts = {};
    this.counts[key] = Math.max(0, (this.counts[key] || 0) + n);
    this.checkAchievements();
    return this.counts[key];
  }

  /** Halaman buku harian untuk satu hari (atau `null`). */
  diaryPage(day = this.day) {
    const list = Array.isArray(this.flags.diary) ? this.flags.diary : [];
    return list.find((p) => p.day === day) || null;
  }

  /** Halaman kosong dengan potret keadaan sekarang. */
  makeDiaryPage(day) {
    const wx = this.weather || {};
    return {
      day,
      weather: wx.id || 'cerah',
      weatherName: wx.name || 'Cerah',
      weatherIcon: wx.icon || '☀️',
      hour: Math.round(this.hourFloat * 10) / 10,
      lines: [],
      note: '',
      money: Math.round(this.stats.money),
      mood: Math.round(this.stats.mood),
      reputation: Math.round(this.stats.reputation),
      level: this.career.level,
      harmony: Math.round(this.flags.harmony || 0),
      kids: (this.flags.childBorn || []).length,
    };
  }

  /**
   * Tulis satu kalimat tangan di halaman hari ini.
   * Halaman hari ini boleh dibuat lebih awal (sebelum tidur).
   */
  writeDiary(text) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim().slice(0, DIARY.maxWrite);
    if (!clean) return { ok: false, msg: 'Tulis dulu satu kalimat.' };
    const list = Array.isArray(this.flags.diary) ? this.flags.diary : (this.flags.diary = []);
    let page = list.find((p) => p.day === this.day);
    if (!page) {
      page = this.makeDiaryPage(this.day);
      page.open = true;
      list.unshift(page);
    }
    page.note = clean;
    if (list.length > DIARY.maxDays) list.length = DIARY.maxDays;
    this.emit('diary', page);
    this.save();
    return { ok: true, page };
  }

  /**
   * Tutup halaman satu hari: rangkum jurnal HUD hari itu.
   * Dipanggil dari `onNewDay` — jadi halaman tetap ada walau `notes` (40
   * catatan terakhir) sudah terpotong.
   */
  closeDiaryPage(day) {
    const list = Array.isArray(this.flags.diary) ? this.flags.diary : (this.flags.diary = []);
    let page = list.find((p) => p.day === day);
    const fresh = !page;
    if (!page) page = this.makeDiaryPage(day);
    const lines = this.notes
      .filter((n) => n.day === day)
      .slice(0, DIARY.maxLines)
      .map((n) => String(n.text));
    page.lines = lines;
    page.money = Math.round(this.stats.money);
    page.mood = Math.round(this.stats.mood);
    page.reputation = Math.round(this.stats.reputation);
    page.level = this.career.level;
    page.harmony = Math.round(this.flags.harmony || 0);
    page.kids = (this.flags.childBorn || []).length;
    page.open = false;
    if (fresh) list.unshift(page);
    list.sort((a, b) => b.day - a.day);
    if (list.length > DIARY.maxDays) list.length = DIARY.maxDays;
    return page;
  }

  /**
   * Simpan foto wajib (id tetap, sekali seumur cerita).
   * `data` harus data URL JPEG dari kanvas; kalau bukan, ditolak (jsdom).
   */
  addPhoto({ id = '', name = '', icon = '', day = this.day, place = '', data = '' } = {}) {
    if (typeof data !== 'string' || data.indexOf('data:image') !== 0) return null;
    const list = Array.isArray(this.flags.album) ? this.flags.album : (this.flags.album = []);
    const photo = { id, name, icon, day, place, data };
    const at = id ? list.findIndex((p) => p.id === id) : -1;
    if (at >= 0) list[at] = photo;
    else list.unshift(photo);
    if (list.length > 12) list.length = 12;
    this.emit('photo', photo);
    this.save();
    return photo;
  }

  /** Foto manual dari tombol 📷 — cincin pendek, yang lama dibuang. */
  addShot({ title = 'Adegan', place = '', day = this.day, data = '' } = {}) {
    if (typeof data !== 'string' || data.indexOf('data:image') !== 0) return null;
    const list = Array.isArray(this.flags.shots) ? this.flags.shots : (this.flags.shots = []);
    if (!this.counts) this.counts = {};
    this.counts.shot = (this.counts.shot || 0) + 1;
    const shot = { id: `shot-${day}-${this.counts.shot}`,
      title, place, day, data };
    list.unshift(shot);
    if (list.length > 8) list.length = 8;
    this.emit('photo', shot);
    return shot;
  }

  hasPhoto(id) {
    return (this.flags.album || []).some((p) => p.id === id);
  }

  /* ==================================================================== */
  /*  "Dunia hidup": barang yang punya fungsi, cuaca, kejadian harian      */
  /* ==================================================================== */

  /** Ada payung di tas? Dipakai `game.applyWeather()` tiap frame. */
  hasUmbrella() {
    return (this.inventory.payung || 0) > 0;
  }

  /** Baca buku: sekali sehari, +1,5 performa, 30 menit. Buku tidak habis. */
  readBook() {
    if (!this.inventory.buku) return { ok: false, msg: 'Tidak ada buku di tasmu.' };
    if (this.flags.readDay === this.day) return { ok: false, msg: 'Sudah membaca hari ini. Cukup untuk hari ini.' };
    this.flags.readDay = this.day;
    this.advance(30);
    this.changeStat('energy', -4);
    this.changeStat('mood', 2, 'Baca buku');
    this.career.performance = Math.min(100, this.career.performance + 1.5);
    this.bump('study');
    this.pushNote('Baca buku 30 menit: performa +1,5.');
    return { ok: true, perf: 1.5, day: this.day, msg: 'Baca buku 30 menit: performa +1,5, mood +2.' };
  }

  /**
   * Merokok: mood naik, kesehatan turun, dan kalau tiga hari berturut-turut
   * jadi kebiasaan — `onNewDay()` mulai menagih dengan −2 kesehatan/hari.
   */
  smoke() {
    if (!this.inventory.rokok) return { ok: false, msg: 'Tidak ada rokok di tasmu.' };
    const item = ITEMS.rokok;
    this.inventory.rokok -= 1;
    const streak = this.flags.smokeDay === this.day - 1 ? (this.flags.smokeStreak || 0) + 1 : 1;
    this.flags.smokeDay = this.day;
    this.flags.smokeStreak = streak;
    this.stats.mood = clamp(this.stats.mood + (item.mood || 5));
    this.stats.energy = clamp(this.stats.energy + 3);
    this.changeStat('health', item.health || -8, streak >= 3 ? 'Merokok (kebiasaan)' : 'Merokok');
    this.advance(10);
    if (streak >= 3) {
      this.pushNote(`Rokok ke-${streak} hari berturut. Batukmu makin sering.`);
    }
    return {
      ok: true, streak, health: item.health || -8,
      msg: streak >= 3
        ? `${streak} hari berturut merokok. Kesehatan −8, batukmu makin sering.`
        : 'Merokok sebatang. Mood +5, kesehatan −8.',
    };
  }

  /** Taruh tanaman di rumah: butuh kontrakan/rumah, maks 3 pot, +1 mood/hari. */
  placePlant() {
    if (!this.inventory.tanaman) return { ok: false, msg: 'Tidak ada tanaman di tasmu.' };
    if (this.flags.home === 'kos') {
      return { ok: false, msg: 'Kos ini terlalu sempit untuk pot. Pindah ke kontrakan atau rumah dulu.' };
    }
    if ((this.flags.plants || 0) >= 3) return { ok: false, msg: 'Sudah tiga pot. Cukup rimbun.' };
    this.inventory.tanaman -= 1;
    this.flags.plants = (this.flags.plants || 0) + 1;
    this.advance(15);
    this.changeStat('mood', 3, 'Menata tanaman');
    this.pushNote(`Tanaman ditaruh di ${this.homeInfo.name} (${this.flags.plants}/3 pot).`);
    this.checkAchievements();
    return {
      ok: true, plants: this.flags.plants,
      msg: `Tanaman ditaruh (${this.flags.plants}/3). Mood +1 tiap hari.`,
    };
  }

  /* -------------------------- kejadian harian -------------------------- */

  /**
   * Pilih satu kejadian untuk hari ini. Deterministik untuk (hari, shift),
   * jadi bisa diuji; bobot mengutamakan kejadian yang belum pernah dialami.
   * @param {boolean} force abaikan peluang & jeda (dipakai uji)
   * @returns {object|null} kejadian terpilih
   */
  rollEvent(force = false) {
    const pool = EVENTS.items.filter((e) => (typeof e.when === 'function' ? e.when(this) : true));
    if (!pool.length) {
      this.flags.event = null;
      return null;
    }
    const rng = makeRng(this.day * 7919 + (this.career.shiftsWorked || 0) + 13);
    const gapOk = this.day - (this.flags.eventDay || 0) > EVENTS.gapDays;
    const hit = force || (gapOk && rng() < EVENTS.chance);
    if (!hit) {
      this.flags.event = null;
      return null;
    }
    const seen = new Set((this.flags.eventLog || []).map((x) => x.id));
    const fresh = pool.filter((e) => !seen.has(e.id));
    const list = fresh.length ? fresh : pool;
    const pick = list[Math.floor(rng() * list.length) % list.length];
    this.flags.eventDay = this.day;
    this.flags.event = { id: pick.id, day: this.day, done: false, choice: '' };
    this.pushNote(`${EVENTS.icon} ${pick.title}`);
    this.emit('event', pick);
    return pick;
  }

  /** Kejadian hari ini (beserta status selesai), atau `null`. */
  eventToday() {
    const e = this.flags.event;
    if (!e || e.day !== this.day) return null;
    const meta = EVENTS.items.find((x) => x.id === e.id);
    return meta ? { ...meta, done: !!e.done, choice: e.choice || '' } : null;
  }

  /**
   * Terapkan tanggapan pemain atas kejadian hari ini.
   * @param {string} choiceId
   * @returns {{ok:boolean, msg?:string, choice?:object, fx?:object}}
   */
  applyEvent(choiceId) {
    const meta = this.eventToday();
    if (!meta) return { ok: false, msg: 'Tidak ada kabar hari ini.' };
    if (meta.done) return { ok: false, msg: 'Kabar ini sudah kamu tangani.' };
    const c = meta.choices.find((x) => x.id === choiceId) || meta.choices[0];
    const fx = c.fx || {};
    if (fx.minutes) this.advance(fx.minutes);
    if (fx.money) {
      this.stats.money = Math.max(0, this.stats.money + fx.money);
      this.emit('money', fx.money);
    }
    if (fx.mood) this.changeStat('mood', fx.mood);
    if (fx.energy) this.changeStat('energy', fx.energy);
    if (fx.health) this.changeStat('health', fx.health);
    if (fx.reputation) this.changeStat('reputation', fx.reputation);
    if (fx.harmony) this.flags.harmony = clamp((this.flags.harmony || 0) + fx.harmony);
    if (fx.cat) this.flags.cat = true;
    if (fx.item) this.inventory[fx.item] = (this.inventory[fx.item] || 0) + 1;
    this.flags.event.done = true;
    this.flags.event.choice = c.id;
    if (!Array.isArray(this.flags.eventLog)) this.flags.eventLog = [];
    this.flags.eventLog.unshift({ id: meta.id, day: this.day, choice: c.id, title: meta.title, icon: meta.icon });
    if (this.flags.eventLog.length > EVENTS.maxLog) this.flags.eventLog.length = EVENTS.maxLog;
    this.counts.event = (this.counts.event || 0) + 1;
    this.pushNote(`${meta.icon} ${c.line}`);
    this.checkAchievements();
    this.save();
    return { ok: true, choice: c, fx, event: meta };
  }

  /* ------------------------------- lencana ------------------------------- */

  /** Semua lencana + status didapat + progres mentah untuk panel. */
  lencanaList() {
    const got = new Set(this.flags.lencana || []);
    return LENCANA.items.map((it) => ({ ...it, got: got.has(it.id) }));
  }

  /**
   * Periksa semua lencana; yang baru lolos dicatat & diumumkan sekali.
   * @returns {object[]} lencana baru
   */
  checkAchievements() {
    if (!Array.isArray(this.flags.lencana)) this.flags.lencana = [];
    const have = new Set(this.flags.lencana);
    const fresh = [];
    for (const it of LENCANA.items) {
      if (have.has(it.id)) continue;
      let ok = false;
      try { ok = !!it.test(this); } catch (e) { ok = false; }
      if (!ok) continue;
      have.add(it.id);
      this.flags.lencana.push(it.id);
      fresh.push(it);
    }
    if (fresh.length) {
      this.pushNote(`Lencana baru: ${fresh.map((f) => f.name).join(', ')}.`);
      this.emit('lencana', fresh);
    }
    return fresh;
  }

  /* -------------------------------- epilog ------------------------------- */

  /** Hari terakhir cerita: `CONFIG.totalYears` × 360 hari. */
  get storyEndDay() { return CONFIG.totalYears * CONFIG.seasonDays * 12; }

  /** Sudah waktunya epilog, dan belum pernah dilihat? */
  endingDue() {
    return !this.flags.endingSeen && this.day >= this.storyEndDay;
  }

  /** Catat bahwa epilog sudah ditonton (dipanggil `game.epilog()`). */
  finishStory(choice = 'lanjut') {
    this.flags.endingSeen = true;
    if (!this.flags.endingDay) this.flags.endingDay = this.day;
    this.flags.endingChoice = choice;
    this.pushNote(`Sepuluh tahun di Saranjana — epilog hari ke-${this.day}.`);
    this.checkAchievements();
    this.save();
    return { ok: true, day: this.day, choice };
  }

  /**
   * Susun naskah epilog dari keadaan akhir.
   * Semua kalimat diturunkan dari data (tidak ada gambar/berkas suara).
   */
  epilogue() {
    const st = this.stats;
    const ci = this.careerInfo;
    const home = this.homeInfo;
    const spouse = this.flags.partner
      ? (CANDIDATES.find((c) => c.id === this.flags.partner) || null)
      : null;
    const kids = (this.flags.childBorn || []).length;
    const names = BIRTHDAY.names.slice(0, Math.max(0, kids));
    const harmony = Math.round(this.flags.harmony || 0);
    const rep = Math.round(st.reputation);
    const money = Math.round(st.money);
    const jobs = this.career.shiftsWorked;
    const fish = this.counts ? (this.counts.fish || 0) : 0;
    const worship = this.counts ? (this.counts.worship || 0) : 0;
    const chapters = [];

    // 1. pekerjaan
    let kerja;
    if (this.career.level >= 4) {
      kerja = `Kursi dekat jendela itu akhirnya benar-benar milikmu: ${ci.title}. `
        + (jobs >= 200
          ? `Setelah ${jobs} shift, absen pagi bukan lagi beban — cuma kebiasaan.`
          : 'Orang-orang memanggil namamu sebelum memanggil ruangan.');
    } else if (this.career.level >= 2) {
      kerja = `Kamu masih di PT. Maju Mundur Aman Sentosa, sekarang sebagai ${ci.title}. `
        + 'Bukan jabatan yang membuatmu bangga, tapi kamu tahu setiap sudut ruangannya.';
    } else if (this.career.level >= 1) {
      kerja = `Kamu jadi ${ci.title} dan berhenti menghitung hari sampai gajian. `
        + 'Meja itu masih sama, hanya fotonya yang bertambah.';
    } else {
      kerja = 'Sepuluh tahun, dan namamu masih tercatat sebagai karyawan harian. '
        + 'Kamu hafal jam berapa kopi di pantry paling enak — itu pun semacam keahlian.';
    }
    chapters.push({ id: 'kerja', icon: '💼', label: EPILOG.chapters.kerja, text: kerja });

    // 2. tempat tinggal
    let rumah;
    if (home.id === 'rumah') {
      rumah = 'Rumah itu sekarang punya cat di pintu, jemuran di belakang, dan suara siapa pun '
        + 'yang pulang paling akhir. Kamu tidak lagi menyebutnya "kontrakan sementara".';
    } else if (home.id === 'kontrakan') {
      rumah = `Kamu masih di ${home.name}. Dindingnya tipis, tapi cukup untuk menahan hujan `
        + 'dan menyimpan nama-nama yang kamu sayang.';
    } else {
      rumah = `Kamu masih di ${home.name} yang sempit itu. Pemiliknya sudah tiga kali menaikkan `
        + 'sewa, dan tiga kali pula kamu memilih tinggal.';
    }
    chapters.push({ id: 'rumah', icon: home.icon || '🏠', label: EPILOG.chapters.rumah, text: rumah });

    // 3. keluarga
    let keluarga;
    if (this.flags.married && spouse) {
      const menikahSejak = this.flags.weddingDay ? this.day - this.flags.weddingDay : 0;
      const tahun = Math.max(1, Math.round(menikahSejak / CONFIG.seasonDays / 12));
      const anak = kids === 0
        ? 'Kalian memutuskan berdua saja — dan itu juga keputusan yang penuh.'
        : kids === 1
          ? `${names[0]} sudah sekolah, dan bertanya hal-hal yang tidak kamu tahu jawabannya.`
          : `${names.slice(0, -1).join(', ')}, dan ${names[names.length - 1]} tumbuh seperti rumput `
            + 'di musim hujan: cepat, berisik, dan tidak bisa dihentikan.';
      keluarga = `${spouse.name} masih di sana, ${tahun} tahun setelah akad. ${anak} `
        + (harmony >= 70
          ? 'Rumah kalian termasuk rumah yang paling sering dinyalakan lampunya di gang itu.'
          : 'Ada hari-hari yang lebih dingin dari yang kalian bayangkan, tapi kalian masih satu meja.');
    } else if (this.flags.couple) {
      const c = CANDIDATES.find((x) => x.id === this.flags.couple);
      keluarga = `Kamu dan ${c ? c.name : 'seseorang'} bertahan lama tanpa pernah mengucapkan janji `
        + 'di depan penghulu. Warga sudah berhenti bertanya kapan.';
    } else {
      keluarga = 'Kamu tidak menikah. Ada beberapa nama yang sempat kamu pikirkan, tapi '
        + 'pekerjaan, uang, dan waktu selalu menang. Rumahmu tetap punya kursi untuk tamu.';
    }
    chapters.push({ id: 'keluarga', icon: '🏡', label: EPILOG.chapters.keluarga, text: keluarga });

    // 4. kota
    const kota = (rep >= 75
      ? 'Di Saranjana namamu disebut dengan nada hormat — '
      : rep >= 50
        ? 'Orang di Saranjana mengenalmu sebagai tetangga yang bisa diandalkan — '
        : 'Namamu tidak terkenal, dan itu tidak mengganggu tidurmu — ')
      + (fish >= 25
        ? `penjual ikan di pasar masih ingat tangkapan terbaikmu. `
        : worship >= 12
          ? 'penjaga masjid masih menyapamu lebih dulu. '
          : 'tapi jalan menuju kantor dan warung tetap kamu hafal di luar kepala. ')
      + `Reputasi ${rep}, mood ${Math.round(st.mood)}, tabungan Rp${money.toLocaleString('id-ID')}.`;
    chapters.push({ id: 'kota', icon: '🌇', label: EPILOG.chapters.kota, text: kota });

    // penutup mengikuti keadaan
    const closing = this.flags.married && home.id === 'rumah' && this.career.level >= 3
      ? 'Kalau hari pertama itu diulang, kamu mungkin akan tetap memilih kota kecil ini.'
      : money >= 20e6
        ? 'Uangnya tidak pernah sebanyak yang kamu kira, tapi selalu cukup untuk pulang.'
        : 'Tidak semua yang kamu rencanakan terjadi. Yang tidak terjadi pun ikut membentukmu.';

    const got = (this.flags.lencana || []).length;
    return {
      day: this.day,
      years: CONFIG.totalYears,
      title: EPILOG.title,
      sub: `Hari ke-${this.day} · tahun ke-${this.year} di Saranjana`,
      chapters,
      closing,
      stats: [
        { label: 'Jabatan', value: ci.title },
        { label: 'Tabungan', value: `Rp${money.toLocaleString('id-ID')}` },
        { label: 'Keluarga', value: this.flags.married ? `${spouse ? spouse.name : 'Pasangan'} · ${kids} anak` : this.flags.couple ? 'Pacar' : 'Sendiri' },
        { label: 'Rumah', value: home.name },
        { label: 'Reputasi', value: String(rep) },
        { label: 'Lencana', value: `${got}/${LENCANA.items.length}` },
      ],
    };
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
    this.checkAchievements();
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

  /* ------------------- lapis 1: pacaran (jadian) ------------------- */

  /** Cukup dekat untuk jadian? Butuh ❤ 6 dan belum punya siapa-siapa. */
  canCouple(id) {
    const rel = this.relationships[id];
    if (!rel || rel.left) return false;
    if (this.flags.couple || this.flags.partner || this.flags.married) return false;
    return rel.hearts >= JADIAN.needHearts;
  }

  /**
   * Jadian: satu cara mengucapkan (dari `JADIAN.ways`) dan satu jawaban.
   * `wordsOk` = caramu pas dengan nada yang ia suka → hati & mood lebih.
   */
  becomeCouple(id, opts = {}) {
    if (!this.canCouple(id)) return { ok: false, msg: 'Belum cukup dekat untuk itu.' };
    const c = CANDIDATES.find((x) => x.id === id);
    const way = JADIAN.ways.find((x) => x.id === opts.way) || JADIAN.ways[0];
    if (way.cost && !this.spend(way.cost)) {
      return { ok: false, msg: `Butuh Rp${way.cost.toLocaleString('id-ID')} untuk itu.` };
    }
    const rel = this.relationships[id];
    const bonus = opts.wordsOk ? JADIAN.bonus : { hearts: 0, mood: 0 };
    rel.hearts = Math.min(10, rel.hearts + JADIAN.base.hearts + bonus.hearts);
    this.flags.couple = id;
    this.flags.coupleDay = this.day;
    this.flags.coupleWay = way.id;
    this.stats.mood = clamp(this.stats.mood + JADIAN.base.mood + bonus.mood);
    this.advance(JADIAN.minutes);
    this.pushNote(`${c ? c.name : 'Ia'} bilang iya. Kalian jadian (cara: ${way.name.toLowerCase()}).`);
    this.checkAchievements();
    this.emit('couple', { id, hearts: rel.hearts });
    return {
      ok: true, id, name: c ? c.name : '', hearts: rel.hearts,
      mood: JADIAN.base.mood + bonus.mood, way: way.id, wordsOk: !!opts.wordsOk,
    };
  }

  /** Kirim pesan ke pacar: sekali per hari, hati & mood kecil. */
  canChat() {
    return !!(this.flags.couple && !this.flags.married && this.flags.chatDay !== this.day);
  }

  sendChat() {
    if (!this.flags.couple) return { ok: false, msg: 'Belum ada yang bisa dikirimi pesan.' };
    if (this.flags.married) return { ok: false, msg: 'Sekarang kalian tinggal di rumah yang sama.' };
    if (this.flags.chatDay === this.day) return { ok: false, msg: 'Sudah kirim pesan hari ini.' };
    const rel = this.relationships[this.flags.couple];
    if (!rel) return { ok: false, msg: 'Nomornya tidak aktif.' };
    this.flags.chatDay = this.day;
    rel.hearts = Math.min(10, rel.hearts + JADIAN.chat.hearts);
    this.stats.mood = clamp(this.stats.mood + JADIAN.chat.mood);
    this.advance(JADIAN.chat.minutes);
    return { ok: true, hearts: rel.hearts, mood: JADIAN.chat.mood };
  }

  /** Berapa hari sudah jadian (0 kalau belum). */
  get coupleDays() {
    return this.flags.couple ? Math.max(0, this.day - (this.flags.coupleDay || this.day)) : 0;
  }

  /* -------------------- lapis 2: lamaran (cincin) -------------------- */

  /**
   * Syarat melamar: **sudah jadian** dengan orang itu, hati penuh, dan tidak
   * sedang dalam masa "minta waktu" (`LAMARAN.retryDays`).
   */
  canPropose(id) {
    const rel = this.relationships[id];
    if (!rel || rel.left) return { ok: false, msg: 'Tidak ada yang bisa dilamar.' };
    if (this.flags.partner || this.flags.married) return { ok: false, msg: 'Kamu sudah punya pasangan.' };
    if (this.flags.couple !== id) {
      return { ok: false, msg: 'Jadian dulu — lamaran bukan langkah pertama.' };
    }
    if (rel.hearts < LAMARAN.needHearts) {
      return { ok: false, msg: `Hatinya baru ${rel.hearts}/10. Belum saatnya.` };
    }
    const wait = this.flags.lamarTryDay;
    if (wait >= 0 && this.day - wait < LAMARAN.retryDays) {
      return { ok: false, msg: 'Ia masih minta waktu. Coba lagi nanti.' };
    }
    return { ok: true, msg: '' };
  }

  /**
   * Lamaran. `opts.place` memilih tempat (biaya & efek), `opts.words` memilih
   * nada kalimat. Nada yang paling ia hindari = ia minta waktu: tidak ada
   * biaya yang hangus, hanya dua hari jeda.
   */
  propose(id, opts = {}) {
    const can = this.canPropose(id);
    if (!can.ok) return { ok: false, msg: can.msg };
    const c = CANDIDATES.find((x) => x.id === id);
    const place = LAMARAN.places.find((p) => p.id === opts.place) || LAMARAN.places[0];
    if (this.stats.money < place.cost) {
      return { ok: false, msg: `Butuh Rp${place.cost.toLocaleString('id-ID')} untuk melamar di sana.` };
    }
    if (opts.wordsOk === false) {
      this.flags.lamarTryDay = this.day;
      this.flags.lamarPlace = place.id;
      this.relationships[id].hearts = Math.max(1, this.relationships[id].hearts - 1);
      this.stats.mood = clamp(this.stats.mood - 4);
      this.advance(30);
      this.pushNote(`Lamaran ditunda: ${c ? c.name : 'ia'} minta waktu.`);
      return { ok: false, refused: true, msg: LAMARAN.reset };
    }
    this.spend(place.cost);
    const b = opts.wordsOk ? LAMARAN.bonus : { mood: 0, harmony: 0, reputation: 0 };
    const rel = this.relationships[id];
    rel.hearts = 10;
    this.flags.partner = id;
    this.flags.engaged = true;
    this.flags.lamarTryDay = this.day;
    this.flags.lamarPlace = place.id;
    this.flags.harmony = clamp((this.flags.harmony ?? 0) + place.harmony + b.harmony);
    this.stats.mood = clamp(this.stats.mood + place.mood + b.mood);
    this.stats.reputation = clamp(this.stats.reputation + place.reputation + b.reputation);
    this.advance(LAMARAN.minutes);
    this.pushNote(`${c ? c.name : 'Ia'} menerima lamaranmu — ${place.name.toLowerCase()}.`);
    this.checkAchievements();
    this.emit('partner', id);
    return {
      ok: true, id, name: c ? c.name : '', place: place.id, cost: place.cost,
      mood: place.mood + b.mood, harmony: this.flags.harmony, wordsOk: !!opts.wordsOk,
    };
  }

  /* ------------------ ulang tahun anak (aksi sendiri) ------------------ */

  /** Anak yang ulang tahunnya sedang jatuh tempo (jendela `windowDays`). */
  birthdayDue() {
    if (!this.flags.married) return [];
    const born = Array.isArray(this.flags.childBorn) ? this.flags.childBorn : [];
    const done = Array.isArray(this.flags.birthdayDone) ? this.flags.birthdayDone : [];
    const ages = this.childAges();
    const out = [];
    for (let i = 0; i < born.length; i++) {
      const cycle = Math.floor((this.day - born[i]) / BIRTHDAY.daysPerYear);
      if (cycle < 1) continue;
      const mark = born[i] + cycle * BIRTHDAY.daysPerYear;
      if (this.day < mark || this.day > mark + BIRTHDAY.windowDays) continue;
      if ((done[i] || 0) >= cycle) continue;
      out.push({
        index: i,
        cycle,
        ageYears: cycle,
        name: BIRTHDAY.names[i % BIRTHDAY.names.length],
        tier: ages[i] ? ages[i].id : 'anak',
        day: mark,
        late: this.day - mark,
      });
    }
    return out;
  }

  /**
   * Rayakan ulang tahun anak: satu kue + satu cara merayakan.
   * Efeknya ke mood, kerukunan, reputasi, dan `flags.childJoy` anak itu.
   */
  celebrateBirthday(index, opts = {}) {
    const due = this.birthdayDue().find((d) => d.index === index) || this.birthdayDue()[0];
    if (!due) return { ok: false, msg: 'Belum ada yang berulang tahun.' };
    const cake = BIRTHDAY.cakes.find((c) => c.id === opts.cake) || BIRTHDAY.cakes[0];
    const moment = BIRTHDAY.moments.find((m) => m.id === opts.moment) || BIRTHDAY.moments[0];
    if (this.stats.money < cake.cost) {
      return { ok: false, msg: `Uangmu belum cukup untuk ${cake.name.toLowerCase()}.` };
    }
    this.spend(cake.cost);
    const mood = cake.mood + moment.mood;
    const harmony = cake.harmony + moment.harmony;
    const reputation = cake.reputation + moment.reputation;
    this.flags.harmony = clamp((this.flags.harmony ?? 60) + harmony);
    this.stats.mood = clamp(this.stats.mood + mood);
    this.stats.reputation = clamp(this.stats.reputation + reputation);
    if (!Array.isArray(this.flags.birthdayDone)) this.flags.birthdayDone = [];
    while (this.flags.birthdayDone.length <= due.index) this.flags.birthdayDone.push(0);
    this.flags.birthdayDone[due.index] = due.cycle;
    this.flags.lastBirthdayDay = this.day;
    this.advance(BIRTHDAY.minutes);
    this.pushNote(`Ulang tahun ${due.name} yang ke-${due.ageYears}: ${cake.name.toLowerCase()}, ${moment.name.toLowerCase()}.`);
    this.bump('cheer');
    return {
      ok: true, name: due.name, ageYears: due.ageYears, cake: cake.id, moment: moment.id,
      cost: cake.cost, mood, harmony, reputation, joy: cake.joy,
    };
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
    this.checkAchievements();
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
    this.checkAchievements();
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
      counts: this.counts,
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
      if (d.counts) Object.assign(this.counts, d.counts);
      this.checkAchievements();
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
