/**
 * pernikahan.js — adegan "Pernikahan" (layar penuh).
 *
 * Alur:
 *   1. **Besarnya pesta** — tiga pilihan dari `WEDDING.tiers` (akad sederhana,
 *      resepsi warga, pesta di pendopo). Mahal = tamu lebih banyak, reputasi
 *      dan mood lebih tinggi. Yang tidak terjangkau dompet dinonaktifkan.
 *   2. **Janji** — tiga kalimat dari `WEDDING.vows`. Satu di antaranya paling
 *      cocok dengan nada pasanganmu (`DATE_TALK.by[id].best`): janji yang pas
 *      memberi `WEDDING.vowBonus`. Salah nada tetap boleh, hanya tanpa bonus.
 *   3. Kartu penutup menampilkan biaya, tamu, dan efeknya.
 *
 * Aturan uang/stat TIDAK di sini: fungsi ini mengembalikan
 * `{ tier, vowOk, aborted }`, lalu `game.menikah()` yang memanggil
 * `state.marry({ tier, vowOk })`, memajukan waktu, dan menyimpan.
 */
import { WEDDING, DATE_TALK, DATE_LOOKS } from './data.js';
import { openScene, paintWeddingScene, jam } from './sceneShell.js';

const rupiah = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`;

/**
 * @param {import('./game.js').Game} game
 * @param {object} c kandidat pasangan dari `CANDIDATES`
 * @returns {Promise<{tier:string, vowOk:boolean, aborted:boolean}>}
 */
export function openPernikahan(game, c) {
  const state = game.state;
  const ui = game.ui;
  const look = DATE_LOOKS[c.look] || DATE_LOOKS.ama;
  const bestTone = (DATE_TALK.by[c.id] || {}).best || 'hangat';

  return new Promise((resolve) => {
    const s = openScene(ui, {
      icon: WEDDING.icon,
      title: 'Pernikahan',
      place: WEDDING.place,
      tone: WEDDING.tone,
      clock: jam(state.hourFloat),
      hint: 'Dua langkah: pilih besarnya pesta, lalu ucapkan janji.',
      feet: `Menikah: <b>${WEDDING.minutes} menit</b> · dompet <b>${rupiah(state.stats.money)}</b>`,
    });
    game.sceneScreen = s;

    let tierId = WEDDING.tiers[1].id;
    const paint = () => {
      s.paint(({ ctx, w, h, t }) => paintWeddingScene(ctx, {
        w, h, t, hour: state.hourFloat, tier: tierId, look, lookId: c.look,
      }));
    };
    paint();
    s.start();

    const body = s.body;
    body.innerHTML = `
      <div class="nikah-card">
        <div class="nikah-head">Menikah dengan <b>${c.name}</b></div>
        <div class="nikah-step" data-step>Langkah 1 dari 2 · ${WEDDING.steps.pick}</div>
        <div class="nikah-choices" data-choices></div>
        <div class="nikah-line" data-line>Penghulu menunggu di pendopo.</div>
      </div>

      <div class="nikah-side">
        <div class="nikah-side-name">${c.name}</div>
        <div class="nikah-side-role">${c.role}</div>
        <div class="nikah-stats">
          <div><span>Dompet</span><b data-money>${rupiah(state.stats.money)}</b></div>
          <div><span>Pesta</span><b data-sum-tier>—</b></div>
          <div><span>Tamu</span><b data-sum-guests>—</b></div>
          <div><span>Kerukunan</span><b data-sum-harmony>${Math.round(state.flags.harmony ?? 0)}</b></div>
        </div>
        <div class="nikah-side-note">
          Reputasi naik dari jumlah tamu. Janji yang pas dengan caranya berbicara menambah
          mood dan kerukunan.
        </div>
        <button class="btn ghost nikah-quit" data-quit type="button">${WEDDING.quit}</button>
      </div>`;

    const stepEl = body.querySelector('[data-step]');
    const choicesEl = body.querySelector('[data-choices]');
    const lineEl = body.querySelector('[data-line]');
    const moneyEl = body.querySelector('[data-money]');
    const tierEl = body.querySelector('[data-sum-tier]');
    const guestsEl = body.querySelector('[data-sum-guests]');
    const harmonyEl = body.querySelector('[data-sum-harmony]');

    let phase = 'pick';       // pick | vow | done
    let vowOk = false;
    let vowText = '';

    const chosenTier = () => WEDDING.tiers.find((x) => x.id === tierId) || WEDDING.tiers[1];

    const renderPick = () => {
      phase = 'pick';
      stepEl.textContent = `Langkah 1 dari 2 · ${WEDDING.steps.pick}`;
      lineEl.className = 'nikah-line';
      lineEl.textContent = 'Kursi sudah ditata. Tinggal kamu memilih seberapa ramai ini.';
      choicesEl.innerHTML = WEDDING.tiers.map((t) => {
        const poor = state.stats.money < t.cost;
        return `
        <button class="nikah-choice${t.id === tierId ? ' picked' : ''}${poor ? ' poor' : ''}"
                data-tier="${t.id}" type="button" ${poor ? 'disabled' : ''}>
          <span class="nikah-choice-name">${t.name}</span>
          <span class="nikah-choice-cost">${rupiah(t.cost)} · ${t.guests} tamu</span>
          <span class="nikah-choice-note">${t.note}</span>
          <span class="nikah-choice-fx">Mood +${t.mood} · Reputasi +${t.reputation} · Kerukunan +${t.harmony}</span>
        </button>`;
      }).join('');
      choicesEl.querySelectorAll('[data-tier]').forEach((b) => {
        b.onclick = () => pickTier(b.dataset.tier);
      });
    };

    const pickTier = (id) => {
      const t = WEDDING.tiers.find((x) => x.id === id);
      if (!t) return null;
      if (state.stats.money < t.cost) {
        s.toast('Uangmu belum cukup untuk pesta sebesar itu.', 'bad');
        return null;
      }
      tierId = id;
      paint();                       // tamu di latar ikut bertambah
      tierEl.textContent = t.name;
      guestsEl.textContent = `${t.guests} orang`;
      choicesEl.querySelectorAll('[data-tier]').forEach((b) => {
        b.classList.toggle('picked', b.dataset.tier === id);
      });
      s.toast(`${t.name}: ${t.guests} tamu diundang.`, 'ok');
      renderVow();
      return null;
    };

    const renderVow = () => {
      phase = 'vow';
      stepEl.textContent = `Langkah 2 dari 2 · ${WEDDING.steps.vow}`;
      lineEl.className = 'nikah-line';
      lineEl.textContent = 'Penghulu membuka buku. Warga diam menunggu kalimatmu.';
      choicesEl.innerHTML = WEDDING.vows.map((v) => `
        <button class="nikah-choice vow" data-vow="${v.tone}" type="button">
          <span class="nikah-choice-name">Ucapkan janji</span>
          <span class="nikah-choice-text">${v.text}</span>
        </button>`).join('');
      choicesEl.querySelectorAll('[data-vow]').forEach((b) => {
        b.onclick = () => sayVow(b.dataset.vow);
      });
    };

    const sayVow = (tone) => {
      if (phase !== 'vow') return null;
      phase = 'done';
      const v = WEDDING.vows.find((x) => x.id === tone) || WEDDING.vows.find((x) => x.tone === tone);
      vowOk = v ? v.tone === bestTone : false;
      vowText = v ? v.text : '';
      const t = chosenTier();
      const b = vowOk ? WEDDING.vowBonus : { mood: 0, harmony: 0, reputation: 0 };
      const mood = t.mood + b.mood;
      const rep = t.reputation + b.reputation;
      const harmony = t.harmony + b.harmony;

      choicesEl.querySelectorAll('[data-vow]').forEach((el) => {
        el.disabled = true;
        el.classList.toggle('picked', el.dataset.vow === tone);
      });
      lineEl.textContent = vowText;
      lineEl.className = 'nikah-line mine';

      const card = document.createElement('div');
      card.className = 'nikah-done' + (vowOk ? ' ok' : '');
      card.innerHTML = `
        <div class="nikah-done-title">${vowOk ? 'Ia mengangguk sebelum kamu selesai bicara.' : 'Ia tersenyum, sedikit salah paham.'}</div>
        <div class="nikah-done-sub">${WEDDING.done}</div>
        <div class="nikah-done-grid">
          <div><span>Pesta</span><b>${t.name}</b></div>
          <div><span>Biaya</span><b>${rupiah(t.cost)}</b></div>
          <div><span>Tamu</span><b>${t.guests}</b></div>
          <div><span>Mood</span><b>+${mood}</b></div>
          <div><span>Reputasi</span><b>+${rep}</b></div>
          <div><span>Kerukunan</span><b>+${harmony}</b></div>
        </div>
        <div class="nikah-done-note">${vowOk
  ? `Nada janjimu pas dengannya: +${WEDDING.vowBonus.mood} mood, +${WEDDING.vowBonus.harmony} kerukunan, +${WEDDING.vowBonus.reputation} reputasi.`
  : 'Nadanya bukan yang paling ia tunggu. Tetap sah — hanya tanpa bonus janji.'}</div>
        <button class="btn primary" data-done type="button">Lanjut</button>`;
      choicesEl.appendChild(card);
      card.querySelector('[data-done]').onclick = () => finish();
      harmonyEl.textContent = String(Math.round((state.flags.harmony ?? 0) + harmony));
      if (vowOk) s.toast('Janji yang pas. Warga bertepuk tangan.', 'ok');
      s.setHint('Akad selesai. Tekan Lanjut.');
    };

    const finish = () => {
      if (s.closed) return;
      game.sceneScreen = null;
      s.close(() => resolve({ tier: tierId, vowOk, aborted: false }));
    };

    const abort = () => {
      if (s.closed) return;
      game.sceneScreen = null;
      s.close(() => resolve({ tier: tierId, vowOk: false, aborted: true }));
    };

    s.onClose = abort;
    const quitBtn = body.querySelector('[data-quit]');
    if (quitBtn) quitBtn.onclick = () => (phase === 'done' ? finish() : abort());

    const onKey = (e) => {
      if (e.code === 'Escape') return;              // ditangani sceneShell
      const n = Number(e.key);
      if (phase === 'done') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
          e.preventDefault();
          finish();
        }
        return;
      }
      if (!Number.isInteger(n) || n < 1) return;
      if (phase === 'pick' && n <= WEDDING.tiers.length) {
        e.preventDefault();
        pickTier(WEDDING.tiers[n - 1].id);
      } else if (phase === 'vow' && n <= WEDDING.vows.length) {
        e.preventDefault();
        sayVow(WEDDING.vows[n - 1].tone);
      }
    };
    window.addEventListener('keydown', onKey);
    s.onCleanup(() => window.removeEventListener('keydown', onKey));

    /** Untuk uji jsdom: keadaan adegan saat ini. */
    s.nikahProbe = () => ({ phase, tier: tierId, vowOk, bestTone, pickTier, sayVow, finish });

    renderPick();
  });
}
