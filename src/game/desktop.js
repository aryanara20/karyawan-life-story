/**
 * desktop.js — "layar komputer" di meja kerja.
 *
 * Saat pemain memilih Kerja di meja kantor, seluruh layar berganti jadi desktop
 * tiruan: wallpaper, ikon aplikasi, jendela, dan taskbar dengan jam game.
 *
 * Isinya:
 *   1. Papan Tugas — 3 tugas hari ini (2 pagi, 1 siang setelah istirahat),
 *      masing-masing terhubung ke satu aplikasi.
 *   2. Mirosof Wot  — mini-gim mengetik laporan (kecepatan + ketelitian).
 *   3. Mirosof Ecel — mini-gim perkalian cepat di lembar kerja.
 *   4. Mirosof Poin — mini-gim menyusun 6 potongan slide yang teracak.
 *
 * Nama aplikasinya parodi (Wot/Ecel/Poin), bukan merek asli.
 *
 * Aturan permainan (uang, energi, performa, waktu) TIDAK ada di sini: hasil
 * tiap tugas dikirim ke `game.applyTask()` supaya tetap satu tempat.
 *
 * Grafis dibuat dari CSS/kanvas; satu-satunya raster adalah wallpaper desktop
 * (wallpaper.js, data URI dari gambar acuan pengguna).
 */
import { WORK_APPS, WORK_SLOTS, WORK_TEXTS, WORK_BREAK } from './data.js';
import { paintDeskScene } from './sceneShell.js';
import { DESK_WALLPAPER } from './wallpaper.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const pad2 = (n) => String(n).padStart(2, '0');
const clock = (h) => `${pad2(Math.floor(h))}.${pad2(Math.floor((h % 1) * 60))}`;

/* ------------------------------------------------------------------------- */
/*  Membuat gambar slide untuk puzzle PowerPoint (kanvas prosedural)          */
/* ------------------------------------------------------------------------- */

function slideImage(w = 480, h = 270, variant = 0) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext && cv.getContext('2d');
  // tanpa kanvas 2D (mis. jsdom): kembalikan tanda supaya puzzle pakai angka
  if (!ctx) return null;

  const themes = [
    ['#173a63', '#2f6fb0', '#f2c14e'],
    ['#2c3e50', '#16a085', '#f7dc6f'],
    ['#4a235a', '#8e44ad', '#f5b041'],
  ];
  const [bg1, bg2, accent] = themes[variant % themes.length];
  const grd = ctx.createLinearGradient(0, 0, w, h);
  grd.addColorStop(0, bg1);
  grd.addColorStop(1, bg2);
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, w, h);

  // judul + garis aksen
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(36, 42, 220, 12);
  ctx.fillRect(36, 64, 150, 8);
  ctx.fillStyle = accent;
  ctx.fillRect(36, 92, 60, 6);

  // grafik batang
  const bars = [0.42, 0.66, 0.5, 0.82, 0.61, 0.9];
  bars.forEach((v, i) => {
    const bh = 120 * v;
    ctx.fillStyle = i % 2 ? accent : 'rgba(255,255,255,0.82)';
    ctx.fillRect(300 + i * 22, 210 - bh, 14, bh);
  });
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(290, 210, 160, 3);

  // lingkaran aksen + garis bawah
  ctx.beginPath();
  ctx.arc(90, 175, 30, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(90, 175, 44, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(36, h - 40, 120, 6);
  ctx.fillRect(w - 96, 30, 60, 6);
  return cv.toDataURL('image/png');
}

/* ------------------------------------------------------------------------- */

export class WorkDesktop {
  constructor(game) {
    this.game = game;
    this.ui = game.ui;
    this.state = game.state;
    this.root = null;
    this.win = null;        // .win aktif
    this.view = 'board';    // board | word | excel | powerpoint | done
    this.timer = 0;
    this.raf = 0;
    this.stopFns = [];
    this.session = { tasks: 0, quality: 0, pay: 0 };
    this.closed = false;
    this.roomLoop = 0;
    this.roomT = 0;
    this.powered = false;     // menyala setelah layar boot selesai
    this.booted = false;
    this.bootTimer = 0;
    this.state.ensureJobs();
    game.desktop = this;      // untuk debugging & uji jsdom
  }

  /* ------------------------------- pembuka ------------------------------- */

  open() {
    return new Promise((resolve) => {
      this.resolve = resolve;
      this.root = this.ui.overlay(this.shellHTML());
      this.ui.overlayEl.classList.add('desk-mode');
      this.desk = this.root.querySelector('.desk');
      this.room = this.root.querySelector('.desk-room');
      this.roomT = 0;
      this.powered = false;
      this.booted = false;
      this.applyWallpaper();
      this.paintRoom();
      this.roomLoop = 0;
      this.body = this.root.querySelector('.desk-windows');
      this.barClock = this.root.querySelector('.desk-clock');
      this.barTasks = this.root.querySelector('.desk-bar-task');
      this.bindShell();
      this.startRoom();
      this.runBoot();
      this.tick();
      this.showBoard();
    });
  }

  close(reason = 'closed') {
    this.closed = true;
    this.cleanup();
    this.game.desktop = null;
    if (this.ui.overlayEl) this.ui.overlayEl.classList.remove('desk-mode');
    this.ui.closeOverlay();
    const { tasks, quality, pay } = this.session;
    this.resolve({ closed: reason, tasks, quality: tasks ? quality / tasks : 0, pay });
  }

  /** Wallpaper desktop: bukit hijau + langit biru (data URI dari wallpaper.js). */
  applyWallpaper() {
    if (!this.desk || !DESK_WALLPAPER) return;
    this.desk.style.backgroundImage = `url("${DESK_WALLPAPER}")`;
    this.desk.style.backgroundSize = 'cover';
    this.desk.style.backgroundPosition = 'center 58%';
    this.desk.style.backgroundRepeat = 'no-repeat';
  }

  /**
   * "Menghidupkan komputer": layar boot singkat di dalam monitor, lalu desktop
   * menyala (LED monitor hijau, wallpaper muncul). Bisa dilewati dengan klik
   * atau tombol apa pun — tidak ada yang dipaksa menunggu.
   */
  runBoot() {
    const el = this.desk && this.desk.querySelector('.desk-boot');
    if (!el) return;
    const finish = () => {
      if (this.booted) return;
      this.booted = true;
      this.powered = true;
      this.paintRoom(this.roomT / 1000);
      el.classList.add('off');
      setTimeout(() => { if (el.parentNode) el.remove(); }, 440);
    };
    const skip = () => finish();
    // jangan taruh di stopFns: setWindow() memanggil cleanup() dan akan
    // mematikan timer ini sebelum layar boot sempat selesai.
    this.bootTimer = setTimeout(finish, 1150);
    el.addEventListener('click', skip);
    if (this.root) this.root.addEventListener('keydown', skip);
  }

  /** Ukuran kanvas latar mengikuti ukuran panggung. */
  sizeRoom() {
    const cv = this.room;
    if (!cv) return null;
    const host = this.root || cv.parentElement;
    const w = Math.round((host && host.clientWidth) || 0);
    const h = Math.round((host && host.clientHeight) || 0);
    if (!w || !h) return null;
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    return { w, h };
  }

  /** Lukis latar meja kerja (dinding, monitor, papan ketik, mug). */
  paintRoom(t = 0) {
    const size = this.sizeRoom();
    if (!size) return;
    const ctx = this.room.getContext && this.room.getContext('2d');
    if (!ctx) return;
    paintDeskScene(ctx, { w: size.w, h: size.h, t, hour: this.state.hourFloat, powered: this.powered !== false });
  }

  /** Uap mug & kedip LED: 20 bingkai/detik, lapisan statis sudah di-cache. */
  startRoom() {
    if (this.closed || !this.room) return;
    const step = (ts) => {
      this.roomLoop = requestAnimationFrame(step);
      if (ts - this.roomT < 50) return;
      this.roomT = ts;
      this.paintRoom(ts / 1000);
    };
    if (this.room && typeof requestAnimationFrame === 'function') {
      this.roomLoop = requestAnimationFrame(step);
    }
    this.stopFns.push(() => {
      if (this.roomLoop) cancelAnimationFrame(this.roomLoop);
      this.roomLoop = 0;
    });
    if (typeof window !== 'undefined' && window.addEventListener) {
      const onResize = () => this.paintRoom(this.roomT / 1000);
      window.addEventListener('resize', onResize);
      this.stopFns.push(() => window.removeEventListener('resize', onResize));
    }
  }

  cleanup() {
    if (this.timer) clearInterval(this.timer);
    if (this.raf) cancelAnimationFrame(this.raf);
    this.timer = 0;
    this.raf = 0;
    for (const fn of this.stopFns) {
      try { fn(); } catch (e) { /* abaikan */ }
    }
    this.stopFns = [];
    if (this.closed && this.bootTimer) {
      clearTimeout(this.bootTimer);
      this.bootTimer = 0;
    }
    // setWindow() memanggil cleanup() untuk menghentikan timer mini-gim; latar
    // meja bukan mini-gim, jadi hidupkan lagi selama desktop masih terbuka.
    if (!this.closed) this.startRoom();
  }

  /* ------------------------------- kerangka ------------------------------- */

  shellHTML() {
    const day = this.state.day;
    const tasks = this.state.ensureJobs();
    const icons = Object.values(WORK_APPS).map((a) => `
      <button class="desk-icon" data-open="${a.id}" title="${a.name}">
        <span class="desk-icon-glyph" style="background:${a.color}">${a.icon}</span>
        <span class="desk-icon-name">${a.short}</span>
      </button>`).join('');

    return `
      <canvas class="desk-room" aria-hidden="true"></canvas>
      <div class="desk">
        <div class="desk-wall"></div>
        <div class="desk-top">
          <div class="desk-brand">
            <span class="desk-brand-dot"></span> KLS Workstation
            <span class="desk-brand-sub">Hari ${day} · ${tasks.length} tugas</span>
          </div>
          <button class="desk-quit" data-quit="1" title="Berdiri dari meja (Esc)">Keluar meja ✕</button>
        </div>
        <div class="desk-icons">
          <button class="desk-icon" data-open="board" title="Papan tugas hari ini">
            <span class="desk-icon-glyph" style="background:#8a6a2f">🗂️</span>
            <span class="desk-icon-name">Tugas</span>
          </button>
          ${icons}
        </div>
        <div class="desk-windows"><div class="desk-hint">Membuka papan tugas…</div></div>
        <div class="desk-boot" role="status" aria-live="polite">
          <div class="boot-mark"><span class="boot-k">KLS</span><span class="boot-w">Workstation</span></div>
          <div class="boot-bar"><i></i></div>
          <div class="boot-note">Menyalakan komputer… · klik untuk lewati</div>
        </div>
        <div class="desk-bar">
          <span class="desk-start">⊞</span>
          <span class="desk-bar-task">Papan Tugas</span>
          <span class="desk-bar-spacer"></span>
          <span class="desk-bar-info">${this.game.clockText ? this.game.clockText() : ''}</span>
          <span class="desk-clock">${clock(this.state.hourFloat)}</span>
        </div>
      </div>`;
  }

  bindShell() {
    this.desk.querySelectorAll('[data-open]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.open;
        if (id === 'board') return this.showBoard();
        const task = this.currentTask();
        if (!task || task.app !== id) {
          this.flash(`Tugas hari ini untuk ${WORK_APPS[id].short} belum dibuka. Lihat papan tugas.`);
          return this.showBoard();
        }
        if (task.done) return this.showBoard();
        if (!this.slotOpen(task.slot)) {
          this.flash(`Tugas ${task.slot + 1} baru bisa dikerjakan pukul ${WORK_SLOTS[task.slot].time.split('–')[0]}.`);
          return this.showBoard();
        }
        this.startTask(task.slot);
      };
    });
    const quit = this.desk.querySelector('[data-quit]');
    if (quit) quit.onclick = () => this.confirmQuit();
  }

  flush(t) {
    if (this.barClock) this.barClock.textContent = clock(this.state.hourFloat);
    if (this.barTasks) this.barTasks.textContent = t || 'Papan Tugas';
  }

  flash(msg) {
    const el = this.desk.querySelector('.desk-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('on');
    setTimeout(() => el.classList.remove('on'), 2200);
  }

  setWindow(html, title, icon, opts = {}) {
    this.cleanup();
    this.win = document.createElement('div');
    this.win.className = 'win' + (opts.wide ? ' wide' : '');
    this.win.innerHTML = `
      <div class="win-bar" style="background:${opts.color || '#33475b'}">
        <span class="win-icon">${icon || '🗂️'}</span>
        <span class="win-title">${title}</span>
        <span class="win-btns">
          <button class="win-btn" data-close="1" title="Tutup">✕</button>
        </span>
      </div>
      <div class="win-body">${html}</div>`;
    this.body.innerHTML = '';
    this.body.appendChild(this.win);
    if (!this.desk.querySelector('.desk-toast')) {
      const toast = document.createElement('div');
      toast.className = 'desk-toast';
      this.desk.appendChild(toast);
    }
    const closeBtn = this.win.querySelector('[data-close]');
    if (closeBtn) closeBtn.onclick = () => this.showBoard();
    this.flush(title);
    return this.win.querySelector('.win-body');
  }

  /* ------------------------------ papan tugas ------------------------------ */

  showBoard() {
    this.view = 'board';
    const tasks = this.state.ensureJobs();
    const hour = this.state.hourFloat;
    const rows = tasks.map((t, i) => {
      const slot = WORK_SLOTS[i];
      const app = WORK_APPS[t.app];
      const open = this.slotOpen(i);
      const status = t.done ? 'selesai' : open ? 'siap' : 'kunci';
      const statusText = t.done
        ? `Selesai · mutu ${Math.round(t.quality * 100)}%`
        : open ? 'Siap dikerjakan' : `Menunggu ${slot.time.split('–')[0]}`;
      return `
        <div class="task-row ${status}">
          <div class="task-no">${i + 1}</div>
          <div class="task-main">
            <div class="task-title">${t.title}</div>
            <div class="task-meta">
              <span class="task-chip" style="--c:${app.color}">${app.icon} ${app.short}</span>
              <span>${slot.label} · ${slot.time}</span>
              <span class="task-status">${statusText}</span>
            </div>
            <div class="task-brief">${t.brief}</div>
          </div>
          <button class="btn small task-go" data-task="${i}" ${t.done || !open ? 'disabled' : ''}>
            ${t.done ? '✓ Beres' : open ? 'Kerjakan' : 'Terkunci'}
          </button>
        </div>`;
    }).join('');

    const breakOpen = hour >= WORK_BREAK.from && hour < WORK_BREAK.to && !this.breakTaken;
    const doneCount = this.state.jobsDone;
    const body = this.setWindow(`
      <div class="board-head">
        <div>
          <div class="board-title">Papan Tugas · Hari ${this.state.day}</div>
          <div class="board-sub">2 tugas pagi, 1 tugas siang. Tiap tugas memakan 2 jam kerja.</div>
        </div>
        <div class="board-progress">
          <span class="board-count">${doneCount}/3</span>
          <span class="board-count-label">selesai</span>
        </div>
      </div>
      <div class="task-list">${rows}</div>
      <div class="board-foot">
        ${breakOpen
    ? `<button class="btn primary" data-break="1">☕ Istirahat siang (12.00–13.00)</button>`
    : `<span class="dim">Jam kerja: 08.00–12.00, istirahat, lalu 13.00–15.00.</span>`}
        ${doneCount >= 3 ? '<span class="board-done">Semua tugas selesai. Lapor ke Zukerbek untuk penilaian.</span>' : ''}
      </div>`, 'Papan Tugas', '🗂️', { color: '#5b4632', wide: true });

    body.querySelectorAll('[data-task]').forEach((b) => {
      b.onclick = () => this.startTask(Number(b.dataset.task));
    });
    const br = body.querySelector('[data-break]');
    if (br) br.onclick = () => this.takeBreak();
  }

  slotOpen(i) {
    const slot = WORK_SLOTS[i];
    const hour = this.state.hourFloat;
    const task = this.state.job(i);
    if (!task || task.done) return false;
    if (hour < slot.start || hour >= 17.5) return false;
    if (i === 2 && hour < WORK_BREAK.to) return false;
    return true;
  }

  takeBreak() {
    const state = this.state;
    const to = WORK_BREAK.to;
    const mins = Math.max(15, (to - state.hourFloat) * 60);
    state.advance(mins);
    state.changeStat('energy', 9);
    state.changeStat('mood', 5);
    this.breakTaken = true;
    this.game.ui.toast('Istirahat siang. Kopi dan gorengan.', 'ok');
    this.showBoard();
  }

  currentTask() {
    for (let i = 0; i < WORK_SLOTS.length; i++) {
      const t = this.state.job(i);
      if (t && !t.done) return t;
    }
    return null;
  }

  /* -------------------------------- tugas -------------------------------- */

  startTask(i) {
    const task = this.state.job(i);
    if (!task || task.done || !this.slotOpen(i)) return this.showBoard();
    if (this.state.stats.energy < 8) {
      this.flash('Energi terlalu rendah. Istirahat atau makan dulu.');
      return this.showBoard();
    }
    this.taskIndex = i;
    if (task.app === 'word') return this.startWord(task);
    if (task.app === 'excel') return this.startExcel(task);
    return this.startPowerpoint(task);
  }

  /** Susun hasil satu tugas, kirim ke game, lalu tampilkan ringkasannya. */
  finishTask(quality, detail, extra = {}) {
    const task = this.state.job(this.taskIndex);
    if (!task || task.done) return this.showBoard();
    const res = this.game.applyTask(task, this.taskIndex, quality, { ...detail, ...extra });
    this.session.tasks += 1;
    this.session.quality += quality;
    this.session.pay += res.pay;
    this.showResult(task, quality, res, detail);
  }

  showResult(task, quality, res, detail) {
    const app = WORK_APPS[task.app];
    const pct = Math.round(quality * 100);
    const stars = quality > 0.85 ? '★★★' : quality > 0.6 ? '★★☆' : '★☆☆';
    const now = clock(this.state.hourFloat);
    const body = this.setWindow(`
      <div class="result">
        <div class="result-badge" style="--c:${app.color}">${app.icon}</div>
        <div class="result-title">${task.title}</div>
        <div class="result-stars">${stars} <span class="dim">mutu ${pct}%</span></div>
        <ul class="result-list">
          ${(detail?.lines || []).map((l) => `<li>${l}</li>`).join('')}
          <li>Upah tugas <b>Rp${res.pay.toLocaleString('id-ID')}</b></li>
          <li>Waktu terpakai <b>2 jam</b> → sekarang <b>${now}</b></li>
          <li>Performa kantor sekarang <b>${Math.round(this.state.career.performance)}</b></li>
        </ul>
        ${res.promoted ? `<div class="result-promo">Naik jabatan: <b>${res.promoted.title}</b></div>` : ''}
        ${res.allDone ? `<div class="result-promo">Semua tugas hari ini selesai. Bonus rekap harian masuk.</div>` : ''}
        <div class="result-actions">
          <button class="btn primary" data-again="1">Kembali ke papan tugas</button>
          <button class="btn ghost" data-quit="2">Berdiri dari meja</button>
        </div>
      </div>`, `${task.title} — selesai`, app.icon, { color: app.color });
    body.querySelector('[data-again]').onclick = () => this.showBoard();
    body.querySelector('[data-quit]').onclick = () => this.confirmQuit();
  }

  /** Esc: kembali ke papan tugas, atau tawarkan berdiri dari meja. */
  onEscape() {
    if (this.view !== 'board') return this.showBoard();
    return this.confirmQuit();
  }

  confirmQuit() {
    const left = WORK_SLOTS.length - this.state.jobsDone;
    if (left <= 0) return this.close('done');
    if (!this.askQuit) {
      this.askQuit = true;
      this.flash(`Masih ada ${left} tugas. Tekan "Keluar meja" sekali lagi kalau mau berhenti.`);
      setTimeout(() => { this.askQuit = false; }, 2600);
      return;
    }
    this.close('left');
  }

  /* ============================ 1. WORD: KETIK ============================ */

  startWord(task) {
    this.view = 'word';
    const text = WORK_TEXTS[(this.state.day + this.taskIndex * 3) % WORK_TEXTS.length];
    this.typeTarget = text;
    this.typed = '';
    const words = text.split(/\s+/).length;

    const body = this.setWindow(`
      <div class="app word">
        <div class="ribbon" style="--c:#2b579a">
          <span class="ribbon-tab on">Beranda</span><span class="ribbon-tab">Sisipkan</span>
          <span class="ribbon-tab">Tata Letak</span><span class="ribbon-tab">Tinjauan</span>
        </div>
        <div class="word-wrap">
          <div class="doc-page">
            <div class="doc-head">
              <div class="doc-brand">PT. MAJU MUNDUR AMAN SENTOSA</div>
              <div class="doc-title">${task.title}</div>
              <div class="doc-rule"></div>
            </div>
            <div class="doc-text" id="dw-text"></div>
            <input class="type-catch" id="dw-catch" autocomplete="off" spellcheck="false"
                   autocapitalize="off" autocorrect="off" inputmode="text"
                   aria-label="Ketik di sini" />
          </div>
          <div class="word-side">
            <div class="stat-box"><span class="stat-num" id="dw-acc">100</span><span class="stat-lab">akurasi %</span></div>
            <div class="stat-box"><span class="stat-num" id="dw-wpm">0</span><span class="stat-lab">kata/menit</span></div>
            <div class="stat-box"><span class="stat-num" id="dw-time">60</span><span class="stat-lab">detik lagi</span></div>
            <div class="word-tip">Ketik kalimat di halaman. Salah ketik boleh dihapus dengan Backspace.</div>
            <button class="btn small ghost" data-stop="1">Berhenti</button>
          </div>
        </div>
      </div>`, `${WORK_APPS.word.name} — ${task.title}`, '📄', { color: '#2b579a', wide: true });

    const catchEl = body.querySelector('#dw-catch');
    const textEl = body.querySelector('#dw-text');
    const accEl = body.querySelector('#dw-acc');
    const wpmEl = body.querySelector('#dw-wpm');
    const timeEl = body.querySelector('#dw-time');

    const paint = () => {
      const t = this.typed;
      let html = '';
      for (let i = 0; i < this.typeTarget.length; i++) {
        const want = this.typeTarget[i];
        const got = t[i];
        if (got === undefined) {
          if (i === t.length) html += `<span class="ch caret">${want === ' ' ? '&nbsp;' : want}</span>`;
          else html += `<span class="ch">${want === ' ' ? '&nbsp;' : want}</span>`;
        } else if (got === want) {
          html += `<span class="ch ok">${want === ' ' ? '&nbsp;' : want}</span>`;
        } else {
          html += `<span class="ch bad">${want === ' ' ? '&nbsp;' : want}</span>`;
        }
      }
      textEl.innerHTML = html;
      const correct = [...t].filter((c, i) => c === this.typeTarget[i]).length;
      const acc = t.length ? Math.round((correct / t.length) * 100) : 100;
      accEl.textContent = String(acc);
      accEl.className = 'stat-num ' + (acc > 92 ? 'good' : acc > 75 ? 'warn' : 'bad');
      const mins = Math.max(0.05, (60 - left) / 60);
      const doneWords = t.slice(0, correct).trim().split(/\s+/).filter(Boolean).length;
      wpmEl.textContent = String(Math.round(doneWords / mins));
    };

    let left = 60;
    const finish = (aborted, complete = false) => {
      this.cleanup();
      const correct = [...this.typed].filter((c, i) => c === this.typeTarget[i]).length;
      const target = this.typeTarget.length;
      const completion = correct / target;
      const accuracy = this.typed.length ? correct / this.typed.length : 0;
      const quality = clamp(completion * 0.65 + accuracy * 0.35);
      const secs = 60 - left;
      this.finishTask(quality, {
        lines: [
          `Karakter benar <b>${correct}</b> dari ${target}`,
          `Akurasi <b>${Math.round(accuracy * 100)}%</b> · <b>${secs}</b> detik`,
          complete ? 'Dokumen selesai dan sudah dikirim ke Zukerbek.'
            : aborted ? 'Dokumen disimpan sebelum waktunya.' : 'Waktu mengetik habis.',
        ],
      });
    };

    const applyKey = (e) => {
      if (e.key === 'Backspace') {
        e.preventDefault();
        this.typed = this.typed.slice(0, -1);
        paint();
        return;
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (this.typed.length < this.typeTarget.length) {
          this.typed += e.key;
          paint();
          if (this.typed.length >= this.typeTarget.length) finish(false, true);
        }
      }
    };
    const onKey = (e) => applyKey(e);
    // jaring pengaman: kalau fokus lepas dari kolom, ketikan tetap masuk
    const onWinKey = (e) => {
      if (this.view !== 'word' || e.target === catchEl) return;
      const t = (e.target && e.target.tagName) || '';
      if (t === 'INPUT' || t === 'TEXTAREA') return;
      const isChar = e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;
      if (e.key === 'Backspace' || isChar) applyKey(e);
    };
    // papan tombol ponsel / tempel teks tidak selalu mengirim keydown:
    // ambil juga lewat event input, lalu kosongkan lagi kolomnya.
    const onInput = () => {
      const v = catchEl.value || '';
      if (!v) return;
      for (const ch of v.replace(/[\r\n]/g, '')) {
        if (this.typed.length < this.typeTarget.length) this.typed += ch;
      }
      catchEl.value = '';
      paint();
      if (this.typed.length >= this.typeTarget.length) finish(false, true);
    };
    catchEl.addEventListener('keydown', onKey);
    catchEl.addEventListener('input', onInput);
    window.addEventListener('keydown', onWinKey);
    this.stopFns.push(() => {
      catchEl.removeEventListener('keydown', onKey);
      catchEl.removeEventListener('input', onInput);
      window.removeEventListener('keydown', onWinKey);
    });
    // sentuh halaman dokumen → fokus ke kolom (papan tombol ponsel muncul)
    const page = this.win.querySelector('.doc-page');
    if (page) page.addEventListener('pointerdown', () => catchEl.focus());
    setTimeout(() => { if (catchEl.isConnected) catchEl.focus(); }, 60);

    this.timer = setInterval(() => {
      left -= 1;
      timeEl.textContent = String(Math.max(0, left));
      paint();
      if (left <= 0) { clearInterval(this.timer); this.timer = 0; finish(false); }
    }, 1000);
    timeEl.textContent = '60';
    paint();

    const stop = body.querySelector('[data-stop]');
    if (stop) stop.onclick = () => { if (this.timer) clearInterval(this.timer); this.timer = 0; finish(true); };
  }

  /* =========================== 2. EXCEL: HITUNG =========================== */

  startExcel(task) {
    this.view = 'excel';
    const total = 8;
    const qs = [];
    const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
    for (let i = 0; i < total; i++) {
      const hard = i >= 4;
      const a = rnd(hard ? 12 : 3, hard ? 39 : 9);
      const b = rnd(hard ? 6 : 2, hard ? 19 : 9);
      qs.push({ a, b, ans: a * b });
    }
    this.excelQs = qs;
    this.excelI = 0;
    this.excelRight = 0;
    this.excelLeft = 90;

    const rows = qs.map((qTo, i) => `
      <tr data-row="${i}">
        <td class="cell head">${i + 2}</td>
        <td class="cell">${qTo.a} × ${qTo.b}</td>
        <td class="cell ans" data-ans="${i}">=</td>
        <td class="cell note" data-note="${i}"></td>
      </tr>`).join('');

    const body = this.setWindow(`
      <div class="app excel">
        <div class="ribbon" style="--c:#217346">
          <span class="ribbon-tab on">Beranda</span><span class="ribbon-tab">Sisipkan</span>
          <span class="ribbon-tab">Rumus</span><span class="ribbon-tab">Data</span>
        </div>
        <div class="fx-bar"><span class="fx">fx</span>
          <span class="fx-cell" id="xl-ref">B2</span>
          <span class="fx-input" id="xl-q">—</span>
        </div>
        <div class="sheet">
          <table class="sheet-table">
            <tr class="col-head">
              <th class="cell head corner"></th><th class="cell head">A</th><th class="cell head">B</th>
              <th class="cell head">C</th><th class="cell head">D</th>
            </tr>
            <tr><td class="cell head">1</td><td class="cell">Omzet Saranjana</td><td class="cell">Qty</td><td class="cell">Nilai</td><td class="cell">Catatan</td></tr>
            ${rows}
          </table>
        </div>
        <div class="xl-foot">
          <input class="xl-input" id="xl-in" inputmode="numeric" autocomplete="off" placeholder="hasil…" />
          <button class="btn primary" id="xl-go">Isi sel ⏎</button>
          <span class="xl-progress"><span id="xl-done">0</span>/${total} benar · <span id="xl-time">90</span> dtk</span>
        </div>
      </div>`, `${WORK_APPS.excel.name} — ${task.title}`, '📊', { color: '#217346', wide: true });

    const input = body.querySelector('#xl-in');
    const qEl = body.querySelector('#xl-q');
    const refEl = body.querySelector('#xl-ref');
    const doneEl = body.querySelector('#xl-done');
    const timeEl = body.querySelector('#xl-time');

    const showQ = () => {
      const q = qs[this.excelI];
      if (!q) return;
      qEl.textContent = `=${q.a}*${q.b}`;
      refEl.textContent = `C${this.excelI + 2}`;
      body.querySelectorAll('[data-row]').forEach((tr) => tr.classList.remove('active'));
      const tr = body.querySelector(`[data-row="${this.excelI}"]`);
      if (tr) tr.classList.add('active');
      input.value = '';
    };

    const finish = (aborted) => {
      this.cleanup();
      const quality = clamp(this.excelRight / total);
      this.finishTask(quality, {
        lines: [
          `Jawaban benar <b>${this.excelRight}</b> dari ${total} baris`,
          `Waktu tersisa <b>${Math.max(0, this.excelLeft)}</b> detik`,
          aborted ? 'Lembar disimpan lebih awal.' : 'Waktu mengerjakan habis.',
        ],
      });
    };

    const submit = () => {
      const q = qs[this.excelI];
      if (!q) return;
      const val = parseInt(input.value.trim(), 10);
      const cell = body.querySelector(`[data-ans="${this.excelI}"]`);
      const note = body.querySelector(`[data-note="${this.excelI}"]`);
      const ok = Number.isFinite(val) && val === q.ans;
      if (cell) { cell.textContent = String(Number.isFinite(val) ? val : '—'); cell.classList.add(ok ? 'right' : 'wrong'); }
      if (note) note.textContent = ok ? '✓' : `✗ ${q.ans}`;
      if (ok) this.excelRight += 1;
      doneEl.textContent = String(this.excelRight);
      this.excelI += 1;
      if (this.excelI >= total) return finish(false);
      showQ();
      input.focus();
    };

    body.querySelector('#xl-go').onclick = submit;
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); submit(); }
    });
    setTimeout(() => { if (input.isConnected) input.focus(); }, 60);
    showQ();

    this.timer = setInterval(() => {
      this.excelLeft -= 1;
      timeEl.textContent = String(Math.max(0, this.excelLeft));
      if (this.excelLeft <= 0) { clearInterval(this.timer); this.timer = 0; finish(false); }
    }, 1000);
  }

  /* ======================== 3. POWERPOINT: PUZZLE ======================== */

  startPowerpoint(task) {
    this.view = 'powerpoint';
    const cols = 3;
    const rows = 2;
    const n = cols * rows;
    const img = slideImage(480, 270, this.state.day % 3);
    // urutan benar: 0..n-1
    const order = [...Array(n).keys()];
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    if (order.every((v, i) => v === i)) [order[0], order[1]] = [order[1], order[0]];
    this.ppOrder = order;
    this.ppSel = -1;
    this.ppMoves = 0;
    this.ppLeft = 90;

    const tiles = order.map((piece, i) => {
      const style = img
        ? `background-image:url(${img});background-size:${cols * 100}% ${rows * 100}%;` +
          `background-position:${(piece % cols) * (100 / (cols - 1))}% ${Math.floor(piece / cols) * 100}%;`
        : `background:${['#173a63', '#2f6fb0', '#f2c14e', '#4a235a', '#8e44ad', '#16a085'][piece]};`;
      const label = img ? '' : `<span class="pp-num">${piece + 1}</span>`;
      return `<button class="pp-tile" data-slot="${i}" style="${style}">${label}</button>`;
    }).join('');

    const body = this.setWindow(`
      <div class="app ppt">
        <div class="ribbon" style="--c:#b7472a">
          <span class="ribbon-tab on">Beranda</span><span class="ribbon-tab">Sisipkan</span>
          <span class="ribbon-tab">Desain</span><span class="ribbon-tab">Transisi</span>
        </div>
        <div class="pp-wrap">
          <div class="pp-main">
            <div class="pp-stage" id="pp-stage" style="--cols:${cols};--rows:${rows}">${tiles}</div>
            <div class="pp-foot">
              <span class="pp-info">Klik dua potongan untuk menukar. Susun sampai gambarnya utuh.</span>
              <span class="pp-stat">Langkah <b id="pp-moves">0</b> · <b id="pp-time">90</b> dtk</span>
            </div>
          </div>
          <div class="pp-side">
            <div class="pp-side-title">Slide 1</div>
            <div class="pp-thumb" id="pp-thumb"></div>
            <div class="pp-hintline">Target: slide utuh seperti di kiri bawah.</div>
            <button class="btn small ghost" data-stop="1">Serahkan apa adanya</button>
          </div>
        </div>
      </div>`, `${WORK_APPS.powerpoint.name} — ${task.title}`, '📽️', { color: '#b7472a', wide: true });

    const stage = body.querySelector('#pp-stage');
    const movesEl = body.querySelector('#pp-moves');
    const timeEl = body.querySelector('#pp-time');
    const thumb = body.querySelector('#pp-thumb');
    if (img) thumb.style.backgroundImage = `url(${img})`;
    else thumb.textContent = '1 2 3 / 4 5 6';
    thumb.style.backgroundSize = 'cover';

    const solved = () => this.ppOrder.every((v, i) => v === i);
    const repaint = () => {
      stage.querySelectorAll('[data-slot]').forEach((b, i) => {
        const piece = this.ppOrder[i];
        if (img) {
          b.style.backgroundPosition =
            `${(piece % cols) * (100 / (cols - 1))}% ${Math.floor(piece / cols) * 100}%`;
        } else {
          b.textContent = String(piece + 1);
        }
        b.classList.toggle('sel', this.ppSel === i);
      });
      movesEl.textContent = String(this.ppMoves);
    };

    const finish = (aborted) => {
      const wrong = this.ppOrder.filter((v, i) => v !== i).length;
      const quality = clamp((1 - wrong / n) * (aborted ? 0.6 : 1) * (0.6 + 0.4 * clamp(1 - (this.ppMoves - 3) / 24)));
      this.finishTask(quality, {
        lines: [
          wrong === 0 ? 'Slide tersusun sempurna.' : `<b>${n - wrong}</b> dari ${n} potongan sudah benar`,
          `Langkah menukar <b>${this.ppMoves}</b>`,
          aborted ? 'Slide diserahkan lebih awal.' : 'Waktu menyusun habis.',
        ],
      });
    };

    stage.querySelectorAll('[data-slot]').forEach((b) => {
      b.onclick = () => {
        const i = Number(b.dataset.slot);
        if (this.ppSel < 0) {
          this.ppSel = i;
          return repaint();
        }
        if (this.ppSel === i) {
          this.ppSel = -1;
          return repaint();
        }
        const a = this.ppSel;
        [this.ppOrder[a], this.ppOrder[i]] = [this.ppOrder[i], this.ppOrder[a]];
        this.ppSel = -1;
        this.ppMoves += 1;
        repaint();
        if (solved()) {
          if (this.timer) clearInterval(this.timer);
          this.timer = 0;
          setTimeout(() => { if (this.view === 'powerpoint') finish(false); }, 420);
        }
      };
    });

    const stop = body.querySelector('[data-stop]');
    if (stop) stop.onclick = () => { if (this.timer) clearInterval(this.timer); this.timer = 0; finish(true); };

    this.timer = setInterval(() => {
      this.ppLeft -= 1;
      timeEl.textContent = String(Math.max(0, this.ppLeft));
      if (this.ppLeft <= 0) { clearInterval(this.timer); this.timer = 0; finish(false); }
    }, 1000);
    repaint();
  }

  /* -------------------------------- jam -------------------------------- */

  tick() {
    this.raf = requestAnimationFrame(() => this.tick());
    if (this.barClock) this.barClock.textContent = clock(this.state.hourFloat);
  }
}

/** Pintasan: buka desktop kerja untuk sebuah Game. */
export function openWorkDesktop(game) {
  return new WorkDesktop(game).open();
}
