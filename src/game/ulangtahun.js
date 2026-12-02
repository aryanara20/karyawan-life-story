/**
 * ulangtahun.js — adegan "Ulang tahun anak" (layar penuh).
 *
 * Dulu ulang tahun hanya catatan di jurnal. Sekarang ia aksi sendiri di
 * rumah: satu kue, satu cara merayakan, dan anak yang bertambah umur.
 *
 * Alur:
 *   1. **Kue** — tiga pilihan dari `BIRTHDAY.cakes` (kue warung Rp40.000,
 *      kue buatan sendiri Rp120.000, syukuran tetangga Rp400.000). Yang tidak
 *      terjangkau dompet dinonaktifkan.
 *   2. **Cara merayakan** — `BIRTHDAY.moments` (nyanyi, doa pendek, foto).
 *   3. Kartu penutup: umur anak, efek ke mood/kerukunan/reputasi, dan satu
 *      kalimat anaknya (dipilih menurut tingkat umur).
 *
 * Aturan uang/stat TIDAK di sini: fungsi ini mengembalikan
 * `{ cake, moment, aborted }`, lalu `game.ulangTahun()` yang memanggil
 * `state.celebrateBirthday()`.
 */
import { BIRTHDAY, DATE_LOOKS } from './data.js';
import { openScene, paintBirthdayScene, jam } from './sceneShell.js';

const rupiah = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`;

/**
 * @param {import('./game.js').Game} game
 * @param {{index:number, name:string, ageYears:number, tier:string}} due hasil `state.birthdayDue()`
 * @param {object|null} spouseLook `DATE_LOOKS[c.look]` pasangan (untuk pelukis)
 * @returns {Promise<{cake:string, moment:string, aborted:boolean}>}
 */
export function openUlangTahun(game, due, spouseLook = null) {
  const state = game.state;
  const ui = game.ui;
  const look = spouseLook || DATE_LOOKS.ama;
  const candles = Math.max(1, Math.min(8, due.ageYears));
  const lines = BIRTHDAY.lines[due.tier] || BIRTHDAY.lines.anak;

  return new Promise((resolve) => {
    const s = openScene(ui, {
      icon: BIRTHDAY.icon,
      title: `${BIRTHDAY.title} ${due.name}`,
      place: 'Rumah · ruang tamu',
      tone: BIRTHDAY.tone,
      clock: jam(state.hourFloat),
      hint: 'Pilih kuenya, lalu cara merayakannya.',
      feet: `Ulang tahun ke-<b>${due.ageYears}</b> · dompet <b>${rupiah(state.stats.money)}</b>`
        + (due.late > 0 ? ` · terlambat ${due.late} hari` : ''),
    });
    game.sceneScreen = s;
    s.paint(({ ctx, w, h, t }) => paintBirthdayScene(ctx, {
      w, h, t, hour: state.hourFloat, tier: due.tier, candles, look,
    }));
    s.start();

    const body = s.body;
    body.innerHTML = `
      <div class="nikah-card">
        <div class="nikah-head">Ulang tahun <b>${due.name}</b> · ke-${due.ageYears}</div>
        <div class="nikah-step" data-step>${BIRTHDAY.steps.cake}</div>
        <div class="nikah-choices" data-choices></div>
        <div class="nikah-line" data-line>Lilinnya sudah berdiri. Anakmu menghitung dengan jari.</div>
      </div>

      <div class="nikah-side">
        <div class="nikah-side-name">${due.name}</div>
        <div class="nikah-side-role">${due.tier === 'bayi' ? 'Bayi' : due.tier === 'remaja' ? 'Remaja' : 'Anak'} · ${due.ageYears} tahun</div>
        <div class="nikah-stats">
          <div><span>Kerukunan</span><b data-harmony>${Math.round(state.flags.harmony ?? 0)}</b></div>
          <div><span>Mood</span><b>${Math.round(state.stats.mood)}</b></div>
          <div><span>Dompet</span><b data-money>${rupiah(state.stats.money)}</b></div>
        </div>
        <div class="nikah-side-note">
          Ulang tahun jatuh tempo 7 hari. Kalau terlewat, tidak ada hukuman —
          hanya tahun yang lewat tanpa kue.
        </div>
        <button class="btn ghost nikah-quit" data-quit type="button">${BIRTHDAY.quit}</button>
      </div>`;

    const stepEl = body.querySelector('[data-step]');
    const choicesEl = body.querySelector('[data-choices]');
    const lineEl = body.querySelector('[data-line]');
    const quitBtn = body.querySelector('[data-quit]');
    const harmonyEl = body.querySelector('[data-harmony]');
    const moneyEl = body.querySelector('[data-money]');

    let phase = 'cake';       // cake | moment | done
    let cakeId = BIRTHDAY.cakes[0].id;
    let momentId = BIRTHDAY.moments[0].id;

    const chosenCake = () => BIRTHDAY.cakes.find((x) => x.id === cakeId) || BIRTHDAY.cakes[0];

    const renderCake = () => {
      phase = 'cake';
      stepEl.textContent = BIRTHDAY.steps.cake;
      lineEl.className = 'nikah-line';
      lineEl.textContent = 'Lilinnya sudah berdiri. Anakmu menghitung dengan jari.';
      choicesEl.innerHTML = BIRTHDAY.cakes.map((ck) => {
        const poor = state.stats.money < ck.cost;
        return `
        <button class="nikah-choice${ck.id === cakeId ? ' picked' : ''}${poor ? ' poor' : ''}"
                data-cake="${ck.id}" type="button" ${poor ? 'disabled' : ''}>
          <span class="nikah-choice-name">${ck.name}</span>
          <span class="nikah-choice-cost">${rupiah(ck.cost)}</span>
          <span class="nikah-choice-note">${ck.note}</span>
          <span class="nikah-choice-fx">Mood +${ck.mood} · Kerukunan +${ck.harmony}${ck.reputation ? ` · Reputasi +${ck.reputation}` : ''}</span>
        </button>`;
      }).join('');
      choicesEl.querySelectorAll('[data-cake]').forEach((b) => {
        b.onclick = () => pickCake(b.dataset.cake);
      });
    };

    const pickCake = (id) => {
      const ck = BIRTHDAY.cakes.find((x) => x.id === id);
      if (!ck) return null;
      if (state.stats.money < ck.cost) {
        s.toast('Uangmu belum cukup untuk kue sebesar itu.', 'bad');
        return null;
      }
      cakeId = id;
      s.toast(`${ck.name} di meja.`, 'ok');
      renderMoment();
      return null;
    };

    const renderMoment = () => {
      phase = 'moment';
      stepEl.textContent = `Langkah 2 dari 2 · ${BIRTHDAY.steps.moment}`;
      lineEl.className = 'nikah-line';
      lineEl.textContent = 'Semua berkumpul di meja. Pasanganmu menyalakan lilin terakhir.';
      choicesEl.innerHTML = BIRTHDAY.moments.map((m) => `
        <button class="nikah-choice" data-moment="${m.id}" type="button">
          <span class="nikah-choice-name">${m.name}</span>
          <span class="nikah-choice-note">${m.note}</span>
          <span class="nikah-choice-fx">Mood +${m.mood} · Kerukunan +${m.harmony}${m.reputation ? ` · Reputasi +${m.reputation}` : ''}</span>
        </button>`).join('');
      choicesEl.querySelectorAll('[data-moment]').forEach((b) => {
        b.onclick = () => pickMoment(b.dataset.moment);
      });
    };

    const pickMoment = (id) => {
      if (phase !== 'moment') return null;
      const m = BIRTHDAY.moments.find((x) => x.id === id);
      if (!m) return null;
      phase = 'done';
      momentId = id;
      const ck = chosenCake();
      const mood = ck.mood + m.mood;
      const harmony = ck.harmony + m.harmony;
      const rep = ck.reputation + m.reputation;

      choicesEl.querySelectorAll('[data-moment]').forEach((el) => {
        el.disabled = true;
        el.classList.toggle('picked', el.dataset.moment === id);
      });
      lineEl.className = 'nikah-line';
      lineEl.textContent = lines[0];

      const card = document.createElement('div');
      card.className = 'nikah-done ok';
      card.innerHTML = `
        <div class="nikah-done-title">${lines[1]}</div>
        <div class="nikah-done-sub">${BIRTHDAY.done}</div>
        <div class="nikah-done-grid">
          <div><span>Umur</span><b>${due.ageYears} tahun</b></div>
          <div><span>Kue</span><b>${ck.name}</b></div>
          <div><span>Biaya</span><b>${rupiah(ck.cost)}</b></div>
          <div><span>Mood</span><b>+${mood}</b></div>
          <div><span>Kerukunan</span><b>+${harmony}</b></div>
          <div><span>Reputasi</span><b>${rep ? `+${rep}` : '—'}</b></div>
        </div>
        <div class="nikah-done-note">Ulang tahun berikutnya jatuh ${BIRTHDAY.daysPerYear} hari lagi.</div>
        <button class="btn primary" data-done type="button">Lanjut</button>`;
      choicesEl.appendChild(card);
      card.querySelector('[data-done]').onclick = () => finish();
      if (harmonyEl) harmonyEl.textContent = String(Math.round((state.flags.harmony ?? 0) + harmony));
      if (moneyEl) moneyEl.textContent = rupiah(state.stats.money - ck.cost);
      s.setHint('Kue habis. Tekan Lanjut.');
      return null;
    };

    const finish = () => {
      if (s.closed) return;
      game.sceneScreen = null;
      s.close(() => resolve({ cake: cakeId, moment: momentId, aborted: false }));
    };

    const abort = () => {
      if (s.closed) return;
      game.sceneScreen = null;
      s.close(() => resolve({ cake: cakeId, moment: momentId, aborted: true }));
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
      if (phase === 'cake' && n <= BIRTHDAY.cakes.length) {
        e.preventDefault();
        pickCake(BIRTHDAY.cakes[n - 1].id);
      } else if (phase === 'moment' && n <= BIRTHDAY.moments.length) {
        e.preventDefault();
        pickMoment(BIRTHDAY.moments[n - 1].id);
      }
    };
    window.addEventListener('keydown', onKey);
    s.onCleanup(() => window.removeEventListener('keydown', onKey));

    /** Untuk uji jsdom. */
    s.bdayProbe = () => ({ phase, cake: cakeId, moment: momentId, pickCake, pickMoment, finish });

    renderCake();
  });
}
