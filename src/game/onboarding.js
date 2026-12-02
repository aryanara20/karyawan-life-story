/**
 * onboarding.js — tiga langkah pertama + daftar tujuan kecil di HUD.
 *
 * Dua bagian:
 *
 * 1. **Adegan `Hari Pertama`** (layar penuh, sekali seumur simpanan). Tiga
 *    halaman berisi kontrol dan tiga hal pertama yang harus dicoba. Latarnya
 *    `paintOnboardingScene()`: subuh di Saranjana dilihat dari jendela kamar
 *    kos. Bisa dilewati kapan saja.
 *
 * 2. **Pencatat tujuan** (`createGoalTracker`). Chip kecil di bawah jam
 *    mencentang sendiri saat pemain benar-benar melakukannya — berjalan 25 m,
 *    absen di kantor, tidur semalam. Tidak memblokir apa pun: kalau pemain
 *    memilih mengabaikannya, chip hilang setelah semuanya selesai atau setelah
 *    hari ke-3.
 *
 * Aturan waktu/uang tidak ada di sini — modul ini hanya membaca keadaan.
 */
import { ONBOARDING } from './data.js';
import { openScene, paintOnboardingScene, jam } from './sceneShell.js';

/**
 * @param {import('./game.js').Game} game
 * @returns {Promise<{skipped:boolean, page:number, aborted:boolean}>}
 */
export function openOnboarding(game) {
  const state = game.state;
  const ui = game.ui;
  const steps = ONBOARDING.steps;

  return new Promise((resolve) => {
    const s = openScene(ui, {
      icon: ONBOARDING.icon,
      title: ONBOARDING.title,
      place: ONBOARDING.place,
      tone: ONBOARDING.tone,
      clock: jam(5.67),
      hint: 'Tiga langkah singkat — bisa dilewati kalau sudah paham.',
      feet: 'Panduan ini hanya muncul sekali.',
    });
    game.sceneScreen = s;
    s.paint(({ ctx, w, h, t }) => paintOnboardingScene(ctx, { w, h, t, hour: 5.7 }));
    s.start();

    const body = s.body;
    body.innerHTML = `
      <div class="onb-card">
        <div class="onb-head">Hari pertama di Saranjana</div>
        <div class="onb-dots" data-dots></div>
        <div class="onb-icon" data-icon>🚶</div>
        <div class="onb-title" data-title>Jalan &amp; lihat sekitar</div>
        <div class="onb-lead" data-lead></div>
        <div class="onb-body" data-body></div>
        <div class="onb-keys" data-keys></div>
        <div class="onb-goal"><span>Tujuan</span><b data-goal></b></div>
        <div class="onb-actions">
          <button class="btn primary" data-next type="button">${ONBOARDING.next}</button>
          <button class="btn ghost" data-skip type="button">${ONBOARDING.skip}</button>
        </div>
      </div>

      <div class="onb-side">
        <div class="onb-side-title">Yang akan kamu pelajari</div>
        <ol class="onb-list" data-list></ol>
        <div class="onb-side-note">
          Semua tombol juga ada di ponsel (P) dan di tombol besar kanan bawah.
          Kalau bingung, tekan <b>H</b> untuk bantuan.
        </div>
      </div>`;

    const dotsEl = body.querySelector('[data-dots]');
    const iconEl = body.querySelector('[data-icon]');
    const titleEl = body.querySelector('[data-title]');
    const leadEl = body.querySelector('[data-lead]');
    const bodyEl = body.querySelector('[data-body]');
    const keysEl = body.querySelector('[data-keys]');
    const goalEl = body.querySelector('[data-goal]');
    const nextBtn = body.querySelector('[data-next]');
    const skipBtn = body.querySelector('[data-skip]');
    const listEl = body.querySelector('[data-list]');

    let page = 0;

    const renderList = () => {
      listEl.innerHTML = steps.map((st, i) => `
        <li class="${i < page ? 'done' : i === page ? 'on' : ''}">
          <span class="onb-list-icon">${i < page ? '✓' : st.icon}</span>
          <span>${st.title}</span>
        </li>`).join('');
    };

    const render = () => {
      const st = steps[page];
      iconEl.textContent = st.icon;
      titleEl.innerHTML = st.title;
      leadEl.textContent = st.lead;
      bodyEl.innerHTML = st.body;
      keysEl.innerHTML = st.keys.map(([k, label]) =>
        `<span class="onb-key"><kbd>${k}</kbd>${label}</span>`).join('');
      goalEl.textContent = st.goal;
      dotsEl.innerHTML = steps.map((_, i) => `<i class="${i === page ? 'on' : i < page ? 'done' : ''}"></i>`).join('');
      nextBtn.textContent = page >= steps.length - 1 ? ONBOARDING.start : ONBOARDING.next;
      renderList();
      s.setFeet(`Langkah <b>${page + 1}/${steps.length}</b> · panduan ini hanya muncul sekali`);
      s.toast(st.goal, '');
    };

    const finishScene = (skipped) => {
      if (s.closed) return;
      game.sceneScreen = null;
      s.close(() => resolve({ skipped, page, aborted: false }));
    };

    const abort = () => {
      if (s.closed) return;
      game.sceneScreen = null;
      s.close(() => resolve({ skipped: true, page, aborted: true }));
    };

    nextBtn.onclick = () => {
      if (page >= steps.length - 1) return finishScene(false);
      page += 1;
      render();
      return null;
    };
    skipBtn.onclick = () => finishScene(true);
    s.onClose = abort;

    const onKey = (e) => {
      if (e.code === 'Escape') return;             // ditangani sceneShell
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter') {
        e.preventDefault();
        nextBtn.click();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        nextBtn.click();
      } else if (e.code === 'ArrowLeft' && page > 0) {
        e.preventDefault();
        page -= 1;
        render();
      }
    };
    window.addEventListener('keydown', onKey);
    s.onCleanup(() => window.removeEventListener('keydown', onKey));

    /** Untuk uji jsdom. */
    s.onboardProbe = () => ({ page, steps: steps.length, next: () => nextBtn.click(), skip: () => skipBtn.click() });

    render();
  });
}

/**
 * Pencatat tiga tujuan onboarding di HUD.
 *
 * `mark(id)` idempoten: mencentang sekali, menyimpan, lalu menutup chip setelah
 * semuanya selesai. Chip juga menutup sendiri kalau hari sudah lewat 3 —
 * panduan yang mengejar pemain selamanya bukan panduan lagi.
 */
export function createGoalTracker(game) {
  const state = game.state;
  const ui = game.ui;
  const steps = ONBOARDING.steps;
  const flags = state.flags;
  if (!flags.onboard || typeof flags.onboard !== 'object') {
    flags.onboard = {};
  }
  for (const st of steps) if (flags.onboard[st.id] === undefined) flags.onboard[st.id] = false;

  let hidden = false;
  let finishTimer = 0;

  const allDone = () => steps.every((st) => flags.onboard[st.id]);

  const render = () => {
    if (hidden || !ui.setGoals) return;
    const list = steps.map((st) => ({ id: st.id, label: st.goal, done: !!flags.onboard[st.id] }));
    ui.setGoals(allDone() || flags.onboardHidden ? [] : list);
  };

  const close = (delay = 0) => {
    clearTimeout(finishTimer);
    const hide = () => {
      hidden = true;
      flags.onboardHidden = true;
      if (ui.setGoals) ui.setGoals([]);
      state.save();
    };
    if (delay > 0) finishTimer = setTimeout(hide, delay);
    else hide();
  };

  const api = {
    /** @param {'jalan'|'absen'|'tidur'} id */
    mark(id) {
      if (!steps.some((st) => st.id === id)) return false;
      if (flags.onboard[id]) return false;
      flags.onboard[id] = true;
      render();
      if (allDone()) {
        ui.toast('Panduan selesai. Selamat bekerja!', 'ok');
        state.pushNote('Panduan hari pertama selesai.');
        close(6000);
      } else {
        ui.toast('Tujuan tercapai.', 'ok');
      }
      state.save();
      return true;
    },
    render,
    /** Dipanggil tiap frame: sembunyikan chip setelah hari ke-3. */
    tick() {
      if (hidden) return;
      if (state.day > 3 && !allDone()) close();
      if (flags.onboardHidden && !hidden) close();
    },
    /** Dipakai uji & menu: tampilkan lagi daftar tujuan. */
    show() {
      hidden = false;
      flags.onboardHidden = false;
      render();
    },
    probe() {
      return {
        goals: steps.map((st) => ({ id: st.id, done: !!flags.onboard[st.id] })),
        hidden,
        allDone: allDone(),
      };
    },
    destroy() {
      clearTimeout(finishTimer);
      if (ui.setGoals) ui.setGoals([]);
    },
  };

  api.tick();
  render();
  return api;
}
