/**
 * jadian.js — adegan "Jadian" (layar penuh).
 *
 * Lapis 1 romansa: sebelum lamaran ada satu langkah yang **diucapkan**, bukan
 * dihitung. Muncul sebagai pilihan sendiri saat hati ≥ `JADIAN.needHearts`.
 *
 * Alur:
 *   1. **Cara bilang** — tiga pilihan dari `JADIAN.ways` (terus terang,
 *      bawa bunga Rp45.000, atau bercanda dulu). Yang tidak terjangkau dompet
 *      dinonaktifkan.
 *   2. **Jawaban** — nada bicaramu dibandingkan dengan nada favoritnya
 *      (`DATE_TALK.by[id].best`): pas = hati & mood lebih, nada lain = tetap
 *      diterima dengan senyum kecil. Jadian tidak pernah gagal — yang berbeda
 *      hanya seberapa hangat momennya.
 *
 * Aturan uang/stat TIDAK di sini: fungsi ini mengembalikan
 * `{ way, wordsOk, aborted }`, lalu `game.jadian()` yang memanggil
 * `state.becomeCouple()` dan menyimpan.
 */
import { JADIAN, DATE_TALK, DATE_LOOKS } from './data.js';
import { openScene, paintDateScene, jam } from './sceneShell.js';

const rupiah = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`;
const heartMeter = (n) => '❤'.repeat(Math.max(0, Math.min(10, n))) + '♡'.repeat(Math.max(0, 10 - n));

/**
 * @param {import('./game.js').Game} game
 * @param {object} c kandidat dari `CANDIDATES`
 * @param {'alun'|'taman'} placeId
 * @returns {Promise<{way:string, wordsOk:boolean, aborted:boolean}>}
 */
export function openJadian(game, c, placeId = 'alun') {
  const state = game.state;
  const ui = game.ui;
  const place = placeId === 'taman' ? 'taman' : 'alun';
  const talk = DATE_TALK.by[c.id] || DATE_TALK.by.ama;
  const look = DATE_LOOKS[c.look] || DATE_LOOKS.ama;
  const rel = state.relationships[c.id] || { hearts: 0 };

  return new Promise((resolve) => {
    const s = openScene(ui, {
      icon: JADIAN.icon,
      title: JADIAN.title,
      place: JADIAN.place[place],
      tone: JADIAN.tone,
      clock: jam(state.hourFloat),
      hint: 'Satu kalimat, satu jawaban. Tidak ada yang benar-benar salah.',
      feet: `Jadian: <b>${JADIAN.minutes} menit</b> · hatinya <b>${rel.hearts}/10</b>`,
    });
    game.sceneScreen = s;
    s.paint(({ ctx, w, h, t }) => paintDateScene(ctx, {
      w, h, t, hour: state.hourFloat, place, look,
    }));
    s.start();

    const body = s.body;
    body.innerHTML = `
      <div class="nikah-card">
        <div class="nikah-head">Jadian dengan <b>${c.name}</b></div>
        <div class="nikah-step" data-step>${JADIAN.steps.pick}</div>
        <div class="nikah-choices" data-choices></div>
        <div class="nikah-line" data-line>Lampu jalan baru menyala. Kalian duduk agak jauh.</div>
      </div>

      <div class="nikah-side">
        <div class="nikah-side-name">${c.name}</div>
        <div class="nikah-side-role">${c.role}</div>
        <div class="nikah-stats">
          <div><span>Hati</span><b data-hearts>${heartMeter(rel.hearts)}</b></div>
          <div><span>Kencan</span><b>${rel.dates || 0}×</b></div>
          <div><span>Dompet</span><b data-money>${rupiah(state.stats.money)}</b></div>
        </div>
        <div class="nikah-side-note">
          Sesudah jadian, ponselmu dapat satu aplikasi baru: <b>Pesan</b> — satu pesan
          sehari menambah hati. Lamaran baru terbuka setelah kalian jadian.
        </div>
        <button class="btn ghost nikah-quit" data-quit type="button">${JADIAN.quit}</button>
      </div>`;

    const stepEl = body.querySelector('[data-step]');
    const choicesEl = body.querySelector('[data-choices]');
    const lineEl = body.querySelector('[data-line]');
    const quitBtn = body.querySelector('[data-quit]');

    let phase = 'pick';       // pick | done
    let wayId = JADIAN.ways[0].id;
    let wordsOk = false;

    const renderPick = () => {
      phase = 'pick';
      stepEl.textContent = JADIAN.steps.pick;
      lineEl.className = 'nikah-line';
      lineEl.textContent = 'Lampu jalan baru menyala. Kalian duduk agak jauh.';
      choicesEl.innerHTML = JADIAN.ways.map((wy) => {
        const poor = wy.cost > state.stats.money;
        return `
        <button class="nikah-choice${poor ? ' poor' : ''}" data-way="${wy.id}" type="button" ${poor ? 'disabled' : ''}>
          <span class="nikah-choice-name">${wy.name}</span>
          ${wy.cost ? `<span class="nikah-choice-cost">${rupiah(wy.cost)}</span>` : ''}
          <span class="nikah-choice-note">${wy.note}</span>
        </button>`;
      }).join('');
      choicesEl.querySelectorAll('[data-way]').forEach((b) => {
        b.onclick = () => pickWay(b.dataset.way);
      });
    };

    const pickWay = (id) => {
      if (phase !== 'pick') return null;
      const wy = JADIAN.ways.find((x) => x.id === id);
      if (!wy) return null;
      if (wy.cost > state.stats.money) {
        s.toast('Uangmu belum cukup untuk itu.', 'bad');
        return null;
      }
      phase = 'done';
      wayId = wy.id;
      wordsOk = wy.tone === talk.best;
      const line = (wordsOk ? JADIAN.accept.best : JADIAN.accept.ok);
      const said = line[stableIndex(c.id + wy.id, line.length)];

      choicesEl.querySelectorAll('[data-way]').forEach((el) => {
        el.disabled = true;
        el.classList.toggle('picked', el.dataset.way === id);
      });
      lineEl.className = 'nikah-line mine';
      lineEl.textContent = `Kamu: ${wy.text}`;

      const mood = JADIAN.base.mood + (wordsOk ? JADIAN.bonus.mood : 0);
      const heartAdd = JADIAN.base.hearts + (wordsOk ? JADIAN.bonus.hearts : 0);
      const card = document.createElement('div');
      card.className = 'nikah-done' + (wordsOk ? ' ok' : '');
      card.innerHTML = `
        <div class="nikah-done-title">${said}</div>
        <div class="nikah-done-sub">${JADIAN.note}</div>
        <div class="nikah-done-grid">
          <div><span>Hati</span><b>+${heartAdd}</b></div>
          <div><span>Mood</span><b>+${mood}</b></div>
          <div><span>Waktu</span><b>${JADIAN.minutes} mnt</b></div>
        </div>
        <div class="nikah-done-note">${wordsOk
    ? 'Caramu pas dengan nada yang ia suka: hati dan mood dapat lebih.'
    : 'Nadanya bukan yang paling ia tunggu — tapi jawabannya tetap iya.'}</div>
        <button class="btn primary" data-done type="button">Lanjut</button>`;
      choicesEl.appendChild(card);
      card.querySelector('[data-done]').onclick = () => finish();
      s.toast(`${c.name} bilang iya.`, 'ok');
      s.setHint('Tekan Lanjut untuk menutup.');
      return null;
    };

    const finish = () => {
      if (s.closed) return;
      game.sceneScreen = null;
      s.close(() => resolve({ way: wayId, wordsOk, aborted: false }));
    };

    const abort = () => {
      if (s.closed) return;
      game.sceneScreen = null;
      s.close(() => resolve({ way: wayId, wordsOk: false, aborted: true }));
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
      if (!Number.isInteger(n) || n < 1 || n > JADIAN.ways.length) return;
      e.preventDefault();
      pickWay(JADIAN.ways[n - 1].id);
    };
    window.addEventListener('keydown', onKey);
    s.onCleanup(() => window.removeEventListener('keydown', onKey));

    /** Untuk uji jsdom. */
    s.jadianProbe = () => ({ phase, way: wayId, wordsOk, bestTone: talk.best, pickWay, finish });

    renderPick();
  });
}

/**
 * Indeks stabil dari string: pilihan kalimat reaksinya sama tiap kali adegan
 * dibuka (tidak melompat-lompat seperti `Math.random`), tapi berbeda per orang.
 */
function stableIndex(seed, mod) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) % 9973;
  return h % Math.max(1, mod);
}
