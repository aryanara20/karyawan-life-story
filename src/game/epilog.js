/**
 * epilog.js — ending "Sepuluh tahun kemudian" (gelombang C, gimmick 11).
 *
 * Dipicu `state.endingDue()`: hari ke-`CONFIG.totalYears × 360` (3.600) dan
 * `flags.endingSeen` masih `false`. Isi naskahnya disusun `state.epilogue()`
 * dari keadaan akhir pemain — pekerjaan, rumah, keluarga, kota — jadi dua
 * pemain bisa dapat epilog yang berbeda tanpa satu baris dialog tetap.
 *
 * Adegannya punya satu aksi sendiri (bukan catatan jurnal): layar penuh di
 * atap kos lama saat senja, bab demi bab dibuka dengan tombol, lalu dua
 * pilihan: lanjut main atau mulai cerita baru (hapus simpanan).
 */
import { EPILOG } from './data.js';
import { openScene, paintEndingScene, jam } from './sceneShell.js';

const rupiah = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`;

/**
 * @param {import('./game.js').Game} game
 * @returns {Promise<{choice:'lanjut'|'baru', aborted:boolean}>}
 */
export function openEpilog(game) {
  const state = game.state;
  const ui = game.ui;
  const epi = state.epilogue();

  return new Promise((resolve) => {
    const s = openScene(ui, {
      icon: EPILOG.icon,
      title: EPILOG.title,
      place: EPILOG.place,
      tone: EPILOG.tone,
      clock: jam(state.hourFloat),
      hint: 'Baca pelan-pelan. Tidak ada yang mengejar.',
      feet: `${epi.sub} · tabungan <b>${rupiah(state.stats.money)}</b>`,
    });
    game.sceneScreen = s;
    s.paint(({ ctx, w, h, t }) => paintEndingScene(ctx, { w, h, t, hour: 17.4 }));
    s.start();

    const body = s.body;
    body.innerHTML = `
      <div class="epilog-card">
        <div class="epilog-head">
          <div class="epilog-title">${EPILOG.icon} ${epi.title}</div>
          <div class="epilog-sub">${epi.sub}</div>
        </div>
        <div class="epilog-chapters" data-chapters></div>
        <div class="epilog-closing" data-closing hidden></div>
        <div class="epilog-stats" data-stats hidden></div>
        <div class="epilog-actions" data-actions>
          <button class="btn primary" data-next type="button">${EPILOG.next}</button>
          <button class="btn ghost" data-quit type="button">${EPILOG.quit}</button>
        </div>
        <div class="epilog-end" data-end hidden>
          <div class="epilog-end-note">Cerita ini selesai. Kamu boleh tinggal lebih lama.</div>
          <div class="epilog-actions">
            <button class="btn primary" data-keep type="button">${EPILOG.keep}</button>
            <button class="btn ghost" data-restart type="button">${EPILOG.restart}</button>
          </div>
          <div class="dim epilog-restart-note" data-restart-note hidden>${EPILOG.restartNote}</div>
        </div>
      </div>`;

    const chaptersEl = body.querySelector('[data-chapters]');
    const closingEl = body.querySelector('[data-closing]');
    const statsEl = body.querySelector('[data-stats]');
    const actionsEl = body.querySelector('[data-actions]');
    const endEl = body.querySelector('[data-end]');
    const nextBtn = body.querySelector('[data-next]');
    const quitBtn = body.querySelector('[data-quit]');
    const keepBtn = body.querySelector('[data-keep]');
    const restartBtn = body.querySelector('[data-restart]');
    const restartNote = body.querySelector('[data-restart-note]');

    const total = epi.chapters.length;
    let step = 0;
    let phase = 'baca';          // baca | akhir
    let confirmRestart = false;

    const reveal = (i) => {
      const ch = epi.chapters[i];
      const el = document.createElement('div');
      el.className = 'epilog-chapter';
      el.dataset.i = String(i);
      el.innerHTML = `
        <span class="epilog-icon">${ch.icon}</span>
        <div class="epilog-body">
          <div class="epilog-label">${ch.label}</div>
          <div class="epilog-text">${ch.text}</div>
        </div>`;
      chaptersEl.appendChild(el);
      requestAnimationFrameSafe(() => el.classList.add('on'));
    };

    const showEnd = () => {
      phase = 'akhir';
      if (closingEl) {
        closingEl.hidden = false;
        closingEl.textContent = epi.closing;
        closingEl.classList.add('on');
      }
      if (statsEl) {
        statsEl.hidden = false;
        statsEl.innerHTML = epi.stats
          .map((x) => `<div><span>${x.label}</span><b>${x.value}</b></div>`).join('');
      }
      if (actionsEl) actionsEl.hidden = true;
      if (endEl) endEl.hidden = false;
      s.setHint('Cerita sepuluh tahun ini selesai.');
    };

    const next = () => {
      if (phase !== 'baca') return null;
      if (step < total) {
        reveal(step);
        step += 1;
        s.setHint(step < total ? `Bab ${step}/${total} · tekan untuk lanjut` : 'Satu bab lagi: penutup.');
        if (step === total && nextBtn) nextBtn.textContent = 'Penutup';
        return null;
      }
      showEnd();
      return null;
    };

    const finish = (choice) => {
      if (s.closed) return;
      game.sceneScreen = null;
      s.close(() => resolve({ choice, aborted: false }));
    };

    const abort = () => {
      if (s.closed) return;
      game.sceneScreen = null;
      s.close(() => resolve({ choice: 'lanjut', aborted: true }));
    };

    if (nextBtn) nextBtn.onclick = () => next();
    if (quitBtn) quitBtn.onclick = () => abort();
    if (keepBtn) {
      keepBtn.onclick = () => {
        keepBtn.textContent = 'Terus begini';
        keepBtn.classList.add('picked');
        finish('lanjut');
      };
    }
    if (restartBtn) {
      restartBtn.onclick = () => {
        if (!confirmRestart) {
          confirmRestart = true;
          restartBtn.textContent = 'Yakin? Simpanan hilang';
          restartBtn.classList.add('danger');
          if (restartNote) restartNote.hidden = false;
          return;
        }
        finish('baru');
      };
    }

    s.onClose = () => abort();

    const onKey = (e) => {
      if (e.code === 'Escape') return;
      if (phase === 'baca' && (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter')) {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', onKey);
    s.onCleanup(() => window.removeEventListener('keydown', onKey));

    /** Untuk uji jsdom. */
    s.epilogProbe = () => ({
      step, total, phase,
      get choice() { return null; },
      next, finish, abort,
      chapters: () => chaptersEl.children.length,
      endShown: () => !endEl.hidden,
    });

    // bab pertama langsung tampil supaya layar tidak kosong
    next();
  });
}

/** `requestAnimationFrame` boleh tidak ada (jsdom) — pakai setTimeout. */
function requestAnimationFrameSafe(fn) {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(fn);
  else setTimeout(fn, 0);
}
