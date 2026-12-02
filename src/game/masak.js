/**
 * masak.js — adegan "Bantu Masak" di dapur Warung Selly (layar penuh).
 *
 * Alur:
 *   1. Duduk di dapur: latar dapur warung (dilukis `paintKitchenScene`).
 *   2. Selly menyebut bahan satu per satu — tiap bahan menyala ±0,6 detik.
 *   3. Setelah selesai, ulangi urutannya dengan menekan bahan di dapur
 *      (klik, atau tombol angka 1–6).
 *   4. Benar semua → satu pesanan selesai, lanjut pesanan berikutnya.
 *   5. Salah tekan → pesanan tetap bisa diselesaikan, tapi tercatat sebagai
 *      kesalahan dan mengurangi upah (dihitung di `game.js`).
 *
 * Aturan ekonomi TIDAK ada di sini: fungsi ini hanya mengembalikan
 * `{ dishes, misses, aborted }`, lalu `game.sideJob('masak')` yang mengurus
 * uang, waktu, dan statistik.
 */
import { KITCHEN } from './data.js';
import { openScene, paintKitchenScene, jam } from './sceneShell.js';

const rupiah = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`;

export function openMasak(game) {
  const state = game.state;
  const ui = game.ui;

  return new Promise((resolve) => {
    const s = openScene(ui, {
      icon: '🍳',
      title: 'Bantu Masak',
      place: 'Dapur Warung Selly',
      tone: 'warung',
      clock: jam(state.hourFloat),
      hint: 'Ingat bahan yang disebut Selly, lalu tekan ulang urutannya.',
      feet: `Satu sesi: <b>${KITCHEN.rounds} pesanan</b> · <b>${KITCHEN.minutes} menit</b>`,
    });
    game.sceneScreen = s;
    s.paint(({ ctx, w, h, t }) => paintKitchenScene(ctx, { w, h, t, hour: state.hourFloat }));
    s.start();

    const body = s.body;
    body.innerHTML = `
      <div class="masak-card">
        <div class="masak-head">Pesanan <b data-round>1/${KITCHEN.rounds}</b></div>
        <div class="masak-order" data-order>—</div>
        <ol class="masak-steps" data-steps></ol>
        <div class="masak-status" data-status>Perhatikan bahan yang disebut Selly…</div>
      </div>

      <div class="masak-stage">
        <div class="masak-wok" data-wok>
          <span class="masak-wok-icon" data-wok-icon>🍳</span>
          <span class="masak-wok-count" data-wok-count>0/${KITCHEN.seq}</span>
        </div>
        <div class="masak-grid" data-grid></div>
        <div class="fish-card hidden" data-card></div>
      </div>

      <div class="masak-side">
        <div class="masak-side-name">Dapur Selly</div>
        <div class="masak-side-blurb">Selly menyebut bahan sambil mengaduk wajan. Kamu mengulanginya.</div>
        <div class="masak-stats">
          <div><span>Pesanan</span><b data-dishes>0</b></div>
          <div><span>Salah</span><b data-misses>0</b></div>
          <div><span>Energi</span><b data-energy>${Math.round(state.stats.energy)}</b></div>
          <div><span>Upah</span><b data-pay>Rp0</b></div>
        </div>
        <button class="btn ghost masak-quit" data-quit>Tinggalkan dapur</button>
      </div>`;

    const roundEl = body.querySelector('[data-round]');
    const orderEl = body.querySelector('[data-order]');
    const stepsEl = body.querySelector('[data-steps]');
    const statusEl = body.querySelector('[data-status]');
    const wokEl = body.querySelector('[data-wok]');
    const wokIconEl = body.querySelector('[data-wok-icon]');
    const wokCountEl = body.querySelector('[data-wok-count]');
    const gridEl = body.querySelector('[data-grid]');
    const card = body.querySelector('[data-card]');
    const dishesEl = body.querySelector('[data-dishes]');
    const missesEl = body.querySelector('[data-misses]');
    const energyEl = body.querySelector('[data-energy]');
    const payEl = body.querySelector('[data-pay]');

    let phase = 'idle';        // idle | show | input | done
    let round = 0;
    let step = 0;
    let dishes = 0;
    let misses = 0;
    let seq = [];

    const timers = [];
    const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
    const clearTimers = () => { timers.forEach(clearTimeout); timers.length = 0; };

    const estimate = () => Math.max(
      3000,
      KITCHEN.base + dishes * KITCHEN.perDish - misses * KITCHEN.missPenalty,
    );

    const refreshMeta = () => {
      dishesEl.textContent = String(dishes);
      missesEl.textContent = String(misses);
      energyEl.textContent = String(Math.max(0, Math.round(state.stats.energy)));
      payEl.textContent = rupiah(estimate());
      roundEl.textContent = `${Math.min(round + 1, KITCHEN.rounds)}/${KITCHEN.rounds}`;
      wokCountEl.textContent = `${step}/${seq.length || KITCHEN.seq}`;
    };

    const setStatus = (text, cls = '') => {
      statusEl.textContent = text;
      statusEl.className = 'masak-status' + (cls ? ' ' + cls : '');
    };

    /* ----------------------------- papan bahan ----------------------------- */

    const chipOf = (id) => gridEl.querySelector(`[data-bahan="${id}"]`);

    const paintGrid = () => {
      gridEl.innerHTML = KITCHEN.ingredients.map((ing, i) => `
        <button class="masak-chip" data-bahan="${ing.id}" type="button">
          <span class="masak-chip-icon">${ing.icon}</span>
          <span class="masak-chip-name">${ing.name}</span>
          <span class="masak-chip-key">${i + 1}</span>
        </button>`).join('');
      gridEl.querySelectorAll('[data-bahan]').forEach((b) => {
        b.onclick = () => press(b.dataset.bahan);
      });
    };

    const paintSteps = () => {
      stepsEl.innerHTML = seq.map((_, i) => {
        const cls = i < step ? 'done' : (i === step && phase === 'input' ? 'now' : '');
        return `<li class="masak-step ${cls}">${i < step ? '✓' : i + 1}</li>`;
      }).join('');
    };

    /* -------------------------------- alur -------------------------------- */

    const clearLit = () => {
      gridEl.querySelectorAll('.lit, .ok, .bad').forEach((b) => b.classList.remove('lit', 'ok', 'bad'));
    };

    const startRound = () => {
      if (round >= KITCHEN.rounds) return finishSession();
      const order = KITCHEN.orders[round % KITCHEN.orders.length];
      seq = order.seq.slice(0, KITCHEN.seq);
      step = 0;
      phase = 'show';
      orderEl.textContent = order.name;
      wokEl.classList.remove('cook');
      wokIconEl.textContent = '🍳';
      refreshMeta();
      paintSteps();
      clearLit();
      setStatus('Perhatikan bahan yang disebut Selly…', 'show');

      seq.forEach((id, i) => {
        later(() => {
          if (s.closed) return;
          clearLit();
          const chip = chipOf(id);
          if (chip) chip.classList.add('lit');
          const ing = KITCHEN.ingredients.find((x) => x.id === id);
          wokIconEl.textContent = ing ? ing.icon : '🍳';
          wokCountEl.textContent = `${i + 1}/${seq.length}`;
        }, i * (KITCHEN.flash + KITCHEN.gap));
      });

      later(() => {
        if (s.closed) return;
        clearLit();
        phase = 'input';
        wokIconEl.textContent = '🍳';
        setStatus('Sekarang ulangi urutannya!', 'go');
        paintSteps();
        refreshMeta();
      }, seq.length * (KITCHEN.flash + KITCHEN.gap) + 120);
    };

    const press = (id) => {
      if (phase !== 'input') {
        if (phase === 'show') s.toast('Tunggu Selly selesai menyebut.', 'bad');
        return;
      }
      const chip = chipOf(id);
      if (id === seq[step]) {
        step += 1;
        if (chip) {
          chip.classList.add('ok');
          later(() => chip.classList.remove('ok'), 320);
        }
        const ing = KITCHEN.ingredients.find((x) => x.id === id);
        wokIconEl.textContent = ing ? ing.icon : '🍳';
        wokEl.classList.add('cook');
        later(() => wokEl.classList.remove('cook'), 260);
        paintSteps();
        refreshMeta();
        if (step >= seq.length) return completeDish();
        setStatus(`Benar! Lanjut bahan ke-${step + 1}.`, 'go');
      } else {
        misses += 1;
        if (chip) {
          chip.classList.add('bad');
          later(() => chip.classList.remove('bad'), 420);
        }
        setStatus('Bukan itu… ingat lagi urutannya.', 'bad');
        refreshMeta();
      }
    };

    const completeDish = () => {
      phase = 'done';
      dishes += 1;
      refreshMeta();
      paintSteps();
      setStatus('Pesanan siap! Selly mengangkat piring.', 'done');
      wokIconEl.textContent = '🍲';
      wokEl.classList.add('done');
      later(() => {
        wokEl.classList.remove('done');
        round += 1;
        startRound();
      }, 950);
    };

    /* ------------------------------ penutup ------------------------------ */

    const finishSession = () => {
      phase = 'done';
      const pay = estimate();
      card.className = 'fish-card on ' + (misses === 0 ? 'ok' : '');
      card.innerHTML = `
        <div class="fish-card-emoji">${misses === 0 ? '🍳' : '🍲'}</div>
        <div class="fish-card-title">Dapur ditutup</div>
        <div class="fish-card-sub">
          ${dishes} pesanan selesai${misses ? ` · ${misses} salah bahan` : ' · tanpa salah bahan'} ·
          upah <b>${rupiah(pay)}</b>
        </div>
        <div class="fish-card-actions">
          <button class="btn primary" data-done>Selesai</button>
        </div>`;
      card.querySelector('[data-done]').onclick = () => finish();
      setStatus('Semua pesanan selesai.', 'done');
    };

    const finish = () => {
      if (s.closed) return;
      clearTimers();
      game.sceneScreen = null;
      s.close(() => resolve({ dishes, misses, aborted: false }));
    };

    /** Keluar di tengah jalan: tidak dibayar, tidak memakan waktu. */
    const abort = () => {
      if (s.closed) return;
      clearTimers();
      game.sceneScreen = null;
      s.close(() => resolve({ dishes, misses, aborted: true }));
    };

    s.onClose = abort;

    const quitBtn = body.querySelector('[data-quit]');
    if (quitBtn) {
      quitBtn.onclick = () => (card.classList.contains('on') ? finish() : abort());
    }

    const onKey = (e) => {
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= KITCHEN.ingredients.length) {
        e.preventDefault();
        press(KITCHEN.ingredients[n - 1].id);
        return;
      }
      if (e.code === 'Space' || e.code === 'Enter') {
        if (card && card.classList.contains('on') && !card.classList.contains('hidden')) {
          e.preventDefault();
          finish();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    s.onCleanup(() => window.removeEventListener('keydown', onKey));

    paintGrid();
    refreshMeta();
    later(() => startRound(), 420);
  });
}
