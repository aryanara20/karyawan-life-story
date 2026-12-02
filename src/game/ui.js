/**
 * ui.js — semua HUD & panel DOM. Dibuat dari JS supaya index.html tetap ringkas.
 * Tema: kertas hangat + tinta gelap, seperti buku catatan karyawan.
 */

const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
};

const rupiah = (n) => 'Rp' + Math.round(n).toLocaleString('id-ID');
const pad2 = (n) => String(Math.floor(n)).padStart(2, '0');

export class UI {
  constructor(root) {
    this.root = root || document.body;
    this.build();
    this.toastTimer = null;
    this.dialogResolve = null;
    this.choiceResolve = null;
  }

  build() {
    this.root.insertAdjacentHTML('afterbegin', `
      <div id="hud">
        <div class="hud-top">
          <div class="hud-card clock-card">
            <div class="clock-row"><span id="hud-day">Hari 1</span><span id="hud-week">Minggu 1</span></div>
            <div class="clock-big"><span id="hud-clock">06:00</span><span id="hud-mood-icon">🌤️</span></div>
            <div class="clock-weather" id="hud-weather"><span id="hud-weather-icon">☀️</span><span id="hud-weather-name">Cerah</span></div>
            <div class="clock-hint" id="hud-hint">Mandí, sarapan, berangkat.</div>
            <div class="clock-goals hidden" id="hud-goals"></div>
          </div>
          <div class="hud-card stat-card">
            <div class="money-row"><span class="money-label">Uang</span><span id="hud-money">Rp0</span></div>
            <div class="stats" id="hud-stats"></div>
            <div class="job-row"><span id="hud-job">Karyawan Harian</span><span id="hud-perf">Performa 20</span></div>
          </div>
          <div class="hud-card notes-card">
            <div class="notes-title">Catatan</div>
            <div id="hud-notes"></div>
          </div>
        </div>

        <div id="hud-prompt" class="prompt hidden"></div>
        <div id="hud-toast" class="toast hidden"></div>

        <div class="map-card" id="map-card">
          <canvas id="hud-map"></canvas>
          <div class="map-caption" id="hud-map-caption">Saranjana</div>
        </div>

        <div id="hud-actions">
          <button data-act="phone" title="Ponsel (P)">📱</button>
          <button data-act="map" title="Peta (M)">🗺️</button>
          <button data-act="inventory" title="Tas (I)">🎒</button>
          <button data-act="relations" title="Hubungan (R)">💗</button>
          <button data-act="career" title="Karier (K)">📈</button>
          <button data-act="help" title="Bantuan (H)">❔</button>
          <button data-act="menu" title="Menu (Esc)">☰</button>
        </div>

        <div id="dialog" class="dialog hidden">
          <div class="dialog-head">
            <span class="dialog-icon" id="dlg-icon">💬</span>
            <div>
              <div class="dialog-name" id="dlg-name">Nama</div>
              <div class="dialog-sub" id="dlg-sub"></div>
            </div>
            <button class="dialog-close" id="dlg-close">✕</button>
          </div>
          <div class="dialog-text" id="dlg-text"></div>
          <div class="dialog-choices" id="dlg-choices"></div>
        </div>

        <div id="panel" class="panel hidden">
          <div class="panel-inner">
            <button class="dialog-close panel-close" id="panel-close">✕</button>
            <h2 id="panel-title">Panel</h2>
            <div id="panel-body"></div>
          </div>
        </div>

        <div id="closeup" class="closeup hidden"></div>
        <div id="fade" class="fade"></div>

        <div id="overlay" class="overlay hidden">
          <div class="overlay-inner" id="overlay-inner"></div>
        </div>

        <div id="loading" class="loading">
          <div class="loading-title">Karyawan Life Story</div>
          <div class="loading-sub">Membangun Saranjana…</div>
          <div class="loading-bar"><i id="loading-fill"></i></div>
        </div>
      </div>
    `);
    this.$ = (id) => document.getElementById(id);
    this.promptEl = this.$('hud-prompt');
    // sentuh/klik prompt = aksi yang sama dengan tombol E (penting di ponsel)
    this.promptEl.onclick = () => { if (this.onPromptTap) this.onPromptTap(); };
    this.toastEl = this.$('hud-toast');
    this.dialogEl = this.$('dialog');
    this.panelEl = this.$('panel');
    this.overlayEl = this.$('overlay');
    this.closeUpEl = this.$('closeup');
    this.fadeEl = this.$('fade');

    this.$('dlg-close').onclick = () => this.closeDialog();
    this.$('panel-close').onclick = () => this.closePanel();
    this.mapCanvas = this.$('hud-map');
    this.mapCaption = this.$('hud-map-caption');
    this.statsEl = this.$('hud-stats');
    this.statBars = {};
    for (const [key, label, color] of [
      ['energy', 'Energi', '#e8b04b'],
      ['mood', 'Mood', '#d86f8a'],
      ['health', 'Sehat', '#6fb08a'],
      ['reputation', 'Reputasi', '#6f9ed8'],
    ]) {
      const row = el('div', 'stat');
      row.innerHTML = `<span class="stat-label">${label}</span>
        <span class="stat-track"><i style="background:${color}"></i></span>
        <span class="stat-val">0</span>`;
      this.statsEl.appendChild(row);
      this.statBars[key] = { bar: row.querySelector('i'), val: row.querySelector('.stat-val') };
    }
    this.actions = {};
    this.$('hud-actions').querySelectorAll('button').forEach((b) => {
      this.actions[b.dataset.act] = b;
    });
  }

  setLoading(pct, text) {
    const f = this.$('loading-fill');
    if (f) f.style.width = Math.round(pct * 100) + '%';
    if (text) {
      const s = document.querySelector('.loading-sub');
      if (s) s.textContent = text;
    }
  }

  hideLoading() {
    const l = this.$('loading');
    if (l) {
      l.classList.add('done');
      setTimeout(() => l.remove(), 700);
    }
  }

  /* ------------------------------- HUD ------------------------------- */
  sync(state, weather = null) {
    this.$('hud-day').textContent = `Hari ${state.day}`;
    this.$('hud-week').textContent = `Minggu ${state.week} · Tahun ${state.year}`;
    this.$('hud-clock').textContent = `${pad2(state.hour)}:${pad2(state.minute)}`;
    this.$('hud-money').textContent = rupiah(state.stats.money);
    this.$('hud-job').textContent = state.careerInfo.title;
    this.$('hud-perf').textContent = `Performa ${Math.round(state.career.performance)}`;
    for (const key of Object.keys(this.statBars)) {
      const v = Math.max(0, Math.min(100, state.stats[key]));
      this.statBars[key].bar.style.width = v + '%';
      this.statBars[key].val.textContent = Math.round(v);
    }
    const h = state.hourFloat;
    this.$('hud-mood-icon').textContent = h < 6 ? '🌙' : h < 9 ? '🌅' : h < 15 ? '☀️' : h < 18.5 ? '🌤️' : h < 21 ? '🌇' : '🌙';
    if (weather) {
      const icon = this.$('hud-weather-icon');
      const name = this.$('hud-weather-name');
      if (icon && icon.textContent !== weather.icon) icon.textContent = weather.icon;
      // hujan + payung di tas: penanda kecil supaya pemain tahu payungnya bekerja
      const wet = weather.id === 'hujan';
      const umbrella = wet && typeof state.hasUmbrella === 'function' && state.hasUmbrella();
      const label = wet ? `${weather.name}${umbrella ? ' 🌂' : ''}` : weather.name;
      if (name && name.textContent !== label) name.textContent = label;
      if (name) name.title = umbrella
        ? 'Payungmu dipakai otomatis: jalan lebih cepat, mood & energi tidak terkikis.'
        : wet ? 'Tanpa payung: jalan melambat, mood & energi terkikis tiap jam di luar.' : '';
    }
  }

  /**
   * Daftar tujuan kecil di bawah jam (onboarding).
   * @param {{id:string,label:string,done:boolean}[]} list kosong = sembunyikan
   */
  setGoals(list = []) {
    const box = this.$('hud-goals');
    if (!box) return;
    if (!list.length) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }
    box.classList.remove('hidden');
    box.innerHTML = list.map((g) =>
      `<span class="goal${g.done ? ' done' : ''}">${g.done ? '✓' : '○'} ${g.label}</span>`).join('');
  }

  setHint(text) {
    const n = this.$('hud-hint');
    if (n && n.textContent !== text) n.textContent = text;
  }

  syncNotes(notes) {
    const box = this.$('hud-notes');
    if (!box) return;
    box.innerHTML = notes.slice(0, 3).map((n) =>
      `<div class="note"><span class="note-day">H${n.day}</span> ${n.text}</div>`).join('')
      || '<div class="note dim">Belum ada catatan.</div>';
  }

  prompt(icon, text, key = 'E') {
    if (!text) return this.hidePrompt();
    this.promptEl.innerHTML = `<kbd>${key}</kbd><span class="prompt-icon">${icon}</span><span>${text}</span>`;
    this.promptEl.classList.remove('hidden');
  }

  hidePrompt() {
    this.promptEl.classList.add('hidden');
  }

  toast(text, kind = '') {
    this.toastEl.className = 'toast ' + kind;
    this.toastEl.textContent = text;
    this.toastEl.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastEl.classList.add('hidden'), 2600);
  }

  /* ------------------------------ dialog ------------------------------ */
  dialog({ name, sub = '', icon = '💬', text = '', choices = [], onClose = null }) {
    this.closeDialog();
    this.$('dlg-name').textContent = name;
    this.$('dlg-sub').textContent = sub;
    this.$('dlg-icon').textContent = icon;
    this.$('dlg-text').innerHTML = text;
    const box = this.$('dlg-choices');
    box.innerHTML = '';
    this.dialogEl.classList.remove('hidden');
    this.onDialogClose = onClose;

    return new Promise((resolve) => {
      const finish = (value) => {
        this.dialogEl.classList.add('hidden');
        this.onDialogClose = null;
        resolve(value);
      };
      this.choiceResolve = finish;
      if (!choices.length) {
        const b = el('button', 'choice primary', 'Lanjut');
        b.onclick = () => finish(0);
        box.appendChild(b);
      } else {
        choices.forEach((c, i) => {
          const b = el('button', 'choice' + (c.primary ? ' primary' : ''), c.label);
          if (c.disabled) b.disabled = true;
          if (c.hint) b.title = c.hint;
          b.onclick = () => finish(i);
          box.appendChild(b);
        });
      }
    });
  }

  say(name, text, icon = '💬', sub = '') {
    return this.dialog({ name, text, icon, sub, choices: [] });
  }

  closeDialog() {
    this.dialogEl.classList.add('hidden');
    if (this.choiceResolve) {
      const r = this.choiceResolve;
      this.choiceResolve = null;
      r(-1);
    }
    if (this.onDialogClose) this.onDialogClose();
    this.onDialogClose = null;
  }

  isDialogOpen() {
    return !this.dialogEl.classList.contains('hidden');
  }

  /* ------------------------------- panel ------------------------------- */
  panel(title, html) {
    this.$('panel-title').textContent = title;
    this.$('panel-body').innerHTML = html;
    this.panelEl.classList.remove('hidden');
    return this.$('panel-body');
  }

  closePanel() {
    this.panelEl.classList.add('hidden');
  }

  isPanelOpen() {
    return !this.panelEl.classList.contains('hidden');
  }

  /* ---------------------------- tampilan dalam ---------------------------- */

  /**
   * Bilah "tampilan dalam" bangunan (close-up).
   * @param {object} o { icon, name, sub, actions:[{label, icon, action}], onAction, onClose }
   */
  closeUp(o) {
    const bar = this.closeUpEl;
    const actions = o.actions || [];
    bar.innerHTML = `
      <div class="cu-head">
        <span class="cu-icon">${o.icon || '🏠'}</span>
        <div class="cu-titles">
          <div class="cu-name">${o.name}</div>
          <div class="cu-sub">${o.sub || ''}</div>
        </div>
        <button class="cu-close" id="cu-close" title="Keluar (Esc)">✕</button>
      </div>
      <div class="cu-actions">
        ${actions.map((a, i) => `<button class="choice cu-act" data-i="${i}">${a.icon ? a.icon + ' ' : ''}${a.label}</button>`).join('')}
        ${actions.length ? '' : '<span class="dim cu-empty">Tidak ada yang bisa dilakukan di sini.</span>'}
        <button class="choice cu-exit" data-exit="1">Keluar</button>
      </div>`;
    bar.classList.remove('hidden');
    bar.querySelectorAll('[data-i]').forEach((b) => {
      b.onclick = () => {
        const a = actions[Number(b.dataset.i)];
        if (a && o.onAction) o.onAction(a.action, a);
      };
    });
    const exit = () => { if (o.onClose) o.onClose(); };
    bar.querySelector('[data-exit]').onclick = exit;
    const x = bar.querySelector('#cu-close');
    if (x) x.onclick = exit;
    return bar;
  }

  hideCloseUp() {
    this.closeUpEl.classList.add('hidden');
    this.closeUpEl.innerHTML = '';
  }

  isCloseUpOpen() {
    return !this.closeUpEl.classList.contains('hidden');
  }

  /** Kedip hitam singkat saat kamera berpindah jauh. */
  fadeThrough(fn) {
    const f = this.fadeEl;
    f.classList.add('on');
    setTimeout(() => {
      try { fn(); } finally { f.classList.remove('on'); }
    }, 140);
  }

  /* ------------------------------ overlay ------------------------------ */
  overlay(html) {
    const inner = this.$('overlay-inner');
    inner.innerHTML = html;
    this.overlayEl.classList.remove('hidden');
    return inner;
  }

  closeOverlay() {
    this.overlayEl.classList.add('hidden');
    this.$('overlay-inner').innerHTML = '';
  }

  isOverlayOpen() {
    return !this.overlayEl.classList.contains('hidden');
  }

  /* -------------------------------- ponsel -------------------------------- */

  /**
   * Tampilkan HP sebagai pusat semua fitur.
   * @param {object} o { time, status, greet, apps, onApp, onClose }
   */
  phone(o) {
    const apps = o.apps || [];
    const inner = this.overlay(`
      <div class="phone" role="dialog" aria-label="Ponsel">
        <div class="phone-notch"></div>
        <div class="phone-status">
          <span class="phone-time">${o.time}</span>
          <span class="phone-status-right">${o.status || ''}</span>
        </div>
        <div class="phone-body">
          <div class="phone-hello">${o.greet || 'Halo'}<span class="phone-sub">${o.sub || ''}</span></div>
          <div class="app-grid">
            ${apps.map((a) => `
              <button class="app" data-app="${a.id}" title="${a.hint || a.label}">
                <span class="app-icon">${a.icon}</span>
                <span class="app-name">${a.label}</span>
                ${a.badge ? `<span class="app-badge">${a.badge}</span>` : ''}
              </button>`).join('')}
          </div>
        </div>
        <button class="phone-close" id="phone-close" title="Tutup (Esc)">✕</button>
        <div class="phone-home" id="phone-home" title="Tutup"></div>
      </div>`);

    const close = () => {
      this.closeOverlay();
      if (o.onClose) o.onClose();
    };
    inner.querySelectorAll('[data-app]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.app;
        this.closeOverlay();
        if (o.onApp) o.onApp(id);
      };
    });
    const x = inner.querySelector('#phone-close');
    if (x) x.onclick = close;
    const home = inner.querySelector('#phone-home');
    if (home) home.onclick = close;
    return inner;
  }
}
