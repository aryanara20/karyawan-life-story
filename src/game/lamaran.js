/**
 * lamaran.js — adegan "Lamaran" (layar penuh).
 *
 * Lapis 2 romansa. Lamaran bukan lagi dialog dua baris: ada tempat yang
 * dipilih, ongkosnya, dan satu kalimat yang menentukan reaksi.
 *
 * Alur:
 *   1. **Tempat** — tiga pilihan dari `LAMARAN.places` (di depan rumahnya,
 *      bangku taman dengan lampion, atau di hadapan keluarganya). Latar ikut
 *      berganti: rumah + pagar, taman, atau beranda dengan siluet keluarga.
 *   2. **Kalimat** — tiga nada dari `LAMARAN.words`. Nada favoritnya
 *      (`DATE_TALK.by[id].best`) = diterima + bonus; nada lain = diterima;
 *      nada yang paling ia hindari (`avoid`) = ia minta waktu. Cincin tidak
 *      hangus dan hatinya tidak pergi — hanya ada jeda `LAMARAN.retryDays`.
 *
 * Aturan uang/stat TIDAK di sini: fungsi ini mengembalikan
 * `{ place, words, wordsOk, accepted, aborted }`, lalu `game.lamar()` yang
 * memanggil `state.propose()` (yang juga menangani penolakan halus).
 */
import { LAMARAN, DATE_TALK, DATE_LOOKS } from './data.js';
import { openScene, paintLamaranScene, jam } from './sceneShell.js';

const rupiah = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`;

/**
 * @param {import('./game.js').Game} game
 * @param {object} c kandidat dari `CANDIDATES`
 * @returns {Promise<{place:string, words:string, wordsOk:boolean, accepted:boolean, aborted:boolean}>}
 */
export function openLamaran(game, c) {
  const state = game.state;
  const ui = game.ui;
  const talk = DATE_TALK.by[c.id] || DATE_TALK.by.ama;
  const look = DATE_LOOKS[c.look] || DATE_LOOKS.ama;
  const rel = state.relationships[c.id] || { hearts: 0 };

  return new Promise((resolve) => {
    const s = openScene(ui, {
      icon: LAMARAN.icon,
      title: LAMARAN.title,
      place: 'Senja di Saranjana',
      tone: LAMARAN.tone,
      clock: jam(state.hourFloat),
      hint: 'Pilih tempatnya, lalu satu kalimat. Kalimatnya yang ia ingat.',
      feet: `Lamaran: <b>${LAMARAN.minutes} menit</b> · dompet <b>${rupiah(state.stats.money)}</b>`,
    });
    game.sceneScreen = s;

    let placeId = LAMARAN.places[0].id;
    const placeEl = () => LAMARAN.places.find((p) => p.id === placeId) || LAMARAN.places[0];
    const paint = () => {
      s.paint(({ ctx, w, h, t }) => paintLamaranScene(ctx, {
        w, h, t, hour: state.hourFloat, place: placeId, look,
      }));
    };
    paint();
    s.start();

    const body = s.body;
    body.innerHTML = `
      <div class="nikah-card">
        <div class="nikah-head">Melamar <b>${c.name}</b></div>
        <div class="nikah-step" data-step>${LAMARAN.steps.pick}</div>
        <div class="nikah-choices" data-choices></div>
        <div class="nikah-line" data-line>Kotak cincin di saku. Jantungmu terlalu keras.</div>
      </div>

      <div class="nikah-side">
        <div class="nikah-side-name">${c.name}</div>
        <div class="nikah-side-role">${c.role}</div>
        <div class="nikah-stats">
          <div><span>Hati</span><b>${rel.hearts}/10</b></div>
          <div><span>Jadian</span><b>${state.coupleDays} hari</b></div>
          <div><span>Dompet</span><b data-money>${rupiah(state.stats.money)}</b></div>
        </div>
        <div class="nikah-side-note">
          Kalimat yang pas dengannya menambah mood, reputasi, dan kerukunan.
          Kalimat yang salah nada tidak membuatnya pergi — ia hanya minta waktu
          dua hari.
        </div>
        <button class="btn ghost nikah-quit" data-quit type="button">${LAMARAN.quit}</button>
      </div>`;

    const stepEl = body.querySelector('[data-step]');
    const choicesEl = body.querySelector('[data-choices]');
    const lineEl = body.querySelector('[data-line]');
    const moneyEl = body.querySelector('[data-money]');
    const quitBtn = body.querySelector('[data-quit]');

    let phase = 'place';      // place | words | done
    let wordsId = LAMARAN.words[0].id;
    let wordsOk = false;
    let accepted = false;

    const renderPlace = () => {
      phase = 'place';
      stepEl.textContent = LAMARAN.steps.pick;
      lineEl.className = 'nikah-line';
      lineEl.textContent = 'Kotak cincin di saku. Jantungmu terlalu keras.';
      choicesEl.innerHTML = LAMARAN.places.map((p) => {
        const poor = state.stats.money < p.cost;
        return `
        <button class="nikah-choice${p.id === placeId ? ' picked' : ''}${poor ? ' poor' : ''}"
                data-place="${p.id}" type="button" ${poor ? 'disabled' : ''}>
          <span class="nikah-choice-name">${p.name}</span>
          <span class="nikah-choice-cost">${rupiah(p.cost)}</span>
          <span class="nikah-choice-note">${p.note}</span>
          <span class="nikah-choice-fx">Mood +${p.mood} · Reputasi +${p.reputation} · Kerukunan +${p.harmony}</span>
        </button>`;
      }).join('');
      choicesEl.querySelectorAll('[data-place]').forEach((b) => {
        b.onclick = () => pickPlace(b.dataset.place);
      });
    };

    const pickPlace = (id) => {
      const p = LAMARAN.places.find((x) => x.id === id);
      if (!p) return null;
      if (state.stats.money < p.cost) {
        s.toast('Uangmu belum cukup untuk itu.', 'bad');
        return null;
      }
      placeId = id;
      paint();                       // siluet keluarga muncul di beranda
      s.toast(`Kamu memilih: ${p.name.toLowerCase()}.`, 'ok');
      renderWords();
      return null;
    };

    const renderWords = () => {
      phase = 'words';
      stepEl.textContent = `Langkah 2 dari 2 · ${LAMARAN.steps.words}`;
      lineEl.className = 'nikah-line';
      lineEl.textContent = 'Ia menatapmu, menunggu. Angin malam berhenti sebentar.';
      choicesEl.innerHTML = LAMARAN.words.map((wd) => `
        <button class="nikah-choice vow" data-words="${wd.id}" type="button">
          <span class="nikah-choice-name">${wd.label}</span>
          <span class="nikah-choice-text">${wd.text}</span>
        </button>`).join('');
      choicesEl.querySelectorAll('[data-words]').forEach((b) => {
        b.onclick = () => sayWords(b.dataset.words);
      });
    };

    const sayWords = (id) => {
      if (phase !== 'words') return null;
      // menerima id kalimat ("polos") maupun nadanya ("ringan") — enak untuk uji
      const wd = LAMARAN.words.find((x) => x.id === id) || LAMARAN.words.find((x) => x.tone === id);
      if (!wd) return null;
      phase = 'done';
      wordsId = wd.id;
      const wrong = wd.tone === talk.avoid;
      wordsOk = wd.tone === talk.best;
      accepted = !wrong;
      const p = placeEl();
      const b = wordsOk ? LAMARAN.bonus : { mood: 0, harmony: 0, reputation: 0 };

      choicesEl.querySelectorAll('[data-words]').forEach((el) => {
        el.disabled = true;
        el.classList.toggle('picked', el.dataset.words === wd.id);
        el.classList.toggle('best', el.dataset.words === wd.id && !wrong);
      });
      lineEl.className = 'nikah-line mine';
      lineEl.textContent = wd.text;

      const line = wrong ? LAMARAN.soften : LAMARAN.accepted;
      const said = line[stableIndex(c.id + wd.id, line.length)];
      const card = document.createElement('div');
      card.className = 'nikah-done' + (wrong ? ' warn' : (wordsOk ? ' ok' : ''));
      card.innerHTML = `
        <div class="nikah-done-title">${said}</div>
        <div class="nikah-done-sub">${wrong ? LAMARAN.reset : LAMARAN.note}</div>
        <div class="nikah-done-grid">
          <div><span>Tempat</span><b>${p.name}</b></div>
          <div><span>Biaya</span><b>${wrong ? '—' : rupiah(p.cost)}</b></div>
          <div><span>Mood</span><b>${wrong ? '−4' : `+${p.mood + b.mood}`}</b></div>
          <div><span>Reputasi</span><b>${wrong ? '0' : `+${p.reputation + b.reputation}`}</b></div>
          <div><span>Kerukunan</span><b>${wrong ? '0' : `+${p.harmony + b.harmony}`}</b></div>
          <div><span>Hati</span><b>${wrong ? '−1' : '10/10'}</b></div>
        </div>
        <div class="nikah-done-note">${wrong
    ? `Coba lagi ${LAMARAN.retryDays} hari lagi — cincinnya masih di saku.`
    : (wordsOk ? 'Nada kalimatmu pas dengannya: bonus mood, reputasi, dan kerukunan.' : 'Kalimatnya tidak sempurna, tapi jawabannya iya.')}</div>
        <button class="btn primary" data-done type="button">${wrong ? 'Pulang dengan cincin' : 'Peluk dia'}</button>`;
      choicesEl.appendChild(card);
      card.querySelector('[data-done]').onclick = () => finish();
      if (moneyEl) moneyEl.textContent = rupiah(state.stats.money);
      s.toast(wrong ? 'Ia minta waktu.' : 'Ia mengangguk.', wrong ? 'bad' : 'ok');
      s.setHint(wrong ? 'Tekan tombol untuk menutup.' : 'Lamaran diterima. Tekan tombol.');
      return null;
    };

    const finish = () => {
      if (s.closed) return;
      game.sceneScreen = null;
      s.close(() => resolve({ place: placeId, words: wordsId, wordsOk, accepted, aborted: false }));
    };

    const abort = () => {
      if (s.closed) return;
      game.sceneScreen = null;
      s.close(() => resolve({ place: placeId, words: wordsId, wordsOk: false, accepted: false, aborted: true }));
    };

    s.onClose = abort;
    if (quitBtn) quitBtn.onclick = () => (phase === 'done' ? finish() : abort());

    const onKey = (e) => {
      if (e.code === 'Escape') return;
      if (phase === 'done') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
          e.preventDefault();
          finish();
        }
        return;
      }
      const n = Number(e.key);
      if (!Number.isInteger(n) || n < 1) return;
      if (phase === 'place' && n <= LAMARAN.places.length) {
        e.preventDefault();
        pickPlace(LAMARAN.places[n - 1].id);
      } else if (phase === 'words' && n <= LAMARAN.words.length) {
        e.preventDefault();
        sayWords(LAMARAN.words[n - 1].id);
      }
    };
    window.addEventListener('keydown', onKey);
    s.onCleanup(() => window.removeEventListener('keydown', onKey));

    /** Untuk uji jsdom. */
    s.lamarProbe = () => ({
      phase, place: placeId, words: wordsId, wordsOk, accepted,
      bestTone: talk.best, avoidTone: talk.avoid,
      pickPlace, sayWords, finish,
    });

    renderPlace();
  });
}

/** Indeks stabil dari string (kalimat reaksi tidak melompat tiap dibuka). */
function stableIndex(seed, mod) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) % 9973;
  return h % Math.max(1, mod);
}
