/**
 * susun.js — adegan "Susun Stok" di gudang (layar penuh).
 *
 * Alur:
 *   1. Duduk di gudang: latar rak besi + kardus (dilukis `paintStorageScene`).
 *   2. Tiga krat datang berurutan. Tiap krat punya nama barang; label krat
 *      kosong dan harus diisi dengan menekan huruf (klik atau ketik).
 *   3. Salah huruf = buang waktu 1,5 detik + tercatat sebagai kesalahan.
 *      Waktu habis = krat "berantakan" dan tidak dibayar.
 *   4. Krat selesai = dicap RAPI, lanjut krat berikutnya.
 *
 * Aturan ekonomi TIDAK ada di sini: fungsi ini mengembalikan
 * `{ crates, misses, aborted }`, lalu `game.sideJob('susun')` yang mengurus
 * uang, waktu, dan performa.
 */
import { STORAGE } from './data.js';
import { openScene, paintStorageScene, jam } from './sceneShell.js';

const rupiah = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Pilih krat sesi ini: acak tapi tidak dobel. */
function pickCrates() {
  return shuffle(STORAGE.crates).slice(0, STORAGE.rounds);
}

export function openSusun(game) {
  const state = game.state;
  const ui = game.ui;

  return new Promise((resolve) => {
    const s = openScene(ui, {
      icon: '📦',
      title: 'Susun Stok',
      place: 'Gudang Saranjana',
      tone: 'gudang',
      clock: jam(state.hourFloat),
      hint: 'Tempel label krat: ketik atau klik huruf sesuai nama barang.',
      feet: `Satu sesi: <b>${STORAGE.rounds} krat</b> · <b>${STORAGE.minutes} menit</b>`,
    });
    game.sceneScreen = s;
    s.paint(({ ctx, w, h, t }) => paintStorageScene(ctx, { w, h, t, hour: state.hourFloat }));
    s.start();

    const body = s.body;
    body.innerHTML = `
      <div class="susun-card">
        <div class="susun-head">Krat <b data-round>1/${STORAGE.rounds}</b></div>
        <div class="susun-label"><span data-icon>📦</span> <b data-label>—</b></div>
        <div class="susun-time"><i data-time></i></div>
        <div class="susun-status" data-status>Menunggu krat pertama…</div>
      </div>

      <div class="susun-stage">
        <div class="susun-crate" data-crate>
          <div class="susun-crate-tape"></div>
          <div class="susun-crate-slot" data-crate-slot>
            <span class="susun-crate-placeholder" data-placeholder>label</span>
          </div>
          <div class="susun-crate-stamp" data-stamp>RAPI</div>
        </div>
        <div class="susun-keys" data-keys></div>
        <div class="fish-card hidden" data-card></div>
      </div>

      <div class="susun-side">
        <div class="susun-side-name">Rak B-3</div>
        <div class="susun-side-blurb">Krat datang dari bagian pengiriman. Tempel label yang benar sebelum waktu habis.</div>
        <div class="susun-stats">
          <div><span>Krat</span><b data-crates>0</b></div>
          <div><span>Salah</span><b data-misses>0</b></div>
          <div><span>Energi</span><b data-energy>${Math.round(state.stats.energy)}</b></div>
          <div><span>Upah</span><b data-pay>Rp0</b></div>
        </div>
        <button class="btn ghost susun-quit" data-quit>Tinggalkan gudang</button>
      </div>`;

    const roundEl = body.querySelector('[data-round]');
    const iconEl = body.querySelector('[data-icon]');
    const labelEl = body.querySelector('[data-label]');
    const timeEl = body.querySelector('[data-time]');
    const statusEl = body.querySelector('[data-status]');
    const crateEl = body.querySelector('[data-crate]');
    const slotEl = body.querySelector('[data-crate-slot]');
    const stampEl = body.querySelector('[data-stamp]');
    const keysEl = body.querySelector('[data-keys]');
    const card = body.querySelector('[data-card]');
    const cratesEl = body.querySelector('[data-crates]');
    const missesEl = body.querySelector('[data-misses]');
    const energyEl = body.querySelector('[data-energy]');
    const payEl = body.querySelector('[data-pay]');

    let phase = 'idle';      // idle | play | wait | done
    let round = 0;
    let typed = 0;
    let crates = 0;
    let misses = 0;
    let crate = null;
    const session = pickCrates();   // dipilih sekali supaya tidak ada krat dobel
    let tiles = [];
    let left = 0;            // detik sisa krat ini
    let tick = 0;

    const timers = [];
    const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
    const clearTimers = () => {
      timers.forEach(clearTimeout);
      timers.length = 0;
      if (tick) clearInterval(tick);
      tick = 0;
    };

    const estimate = () => Math.max(
      STORAGE.minPay,
      STORAGE.base + crates * STORAGE.perCrate - misses * STORAGE.missPenalty,
    );

    const refreshMeta = () => {
      cratesEl.textContent = String(crates);
      missesEl.textContent = String(misses);
      energyEl.textContent = String(Math.max(0, Math.round(state.stats.energy)));
      payEl.textContent = rupiah(estimate());
      roundEl.textContent = `${Math.min(round + 1, STORAGE.rounds)}/${STORAGE.rounds}`;
    };

    const setStatus = (text, cls = '') => {
      statusEl.textContent = text;
      statusEl.className = 'susun-status' + (cls ? ' ' + cls : '');
    };

    /* ------------------------------ papan huruf ------------------------------ */

    const paintSlot = () => {
      const word = crate ? crate.word : '';
      slotEl.innerHTML = word.split('').map((ch, i) => {
        if (i < typed) return `<span class="susun-letter done">${ch}</span>`;
        if (i === typed) return '<span class="susun-letter now">_</span>';
        return '<span class="susun-letter">_</span>';
      }).join('');
    };

    const paintKeys = () => {
      keysEl.innerHTML = tiles.map((t, i) => `
        <button class="susun-key" data-key="${t.id}" data-i="${i}" type="button">${t.ch}</button>`).join('');
      keysEl.querySelectorAll('[data-key]').forEach((b) => {
        b.onclick = () => press(b.dataset.key, b);
      });
    };

    const removeTile = (id) => {
      tiles = tiles.filter((t) => t.id !== id);
      paintKeys();
    };

    /* --------------------------------- alur --------------------------------- */

    const startCrate = () => {
      if (round >= STORAGE.rounds) return finishSession();
      crate = session[round];
      typed = 0;
      phase = 'play';
      left = STORAGE.seconds;
      stampEl.classList.remove('on');
      crateEl.classList.remove('ok', 'bad');

      iconEl.textContent = crate.icon;
      labelEl.textContent = crate.label;
      paintSlot();

      const word = crate.word.split('');
      const used = new Set(word);
      const decoyPool = ALPHABET.split('').filter((c) => !used.has(c));
      const decoys = shuffle(decoyPool).slice(0, STORAGE.decoys);
      tiles = shuffle([...word, ...decoys].map((ch, i) => ({ ch, id: `t${i}` })));
      paintKeys();

      setStatus('Tempel label krat ini.', 'go');
      timeEl.style.width = '100%';
      refreshMeta();

      if (tick) clearInterval(tick);
      tick = setInterval(() => {
        if (phase !== 'play' || s.closed) return;
        left -= 0.1;
        timeEl.style.width = `${Math.max(0, (left / STORAGE.seconds) * 100).toFixed(1)}%`;
        if (left <= 0) timeUp();
      }, 100);
    };

    const press = (id, btn) => {
      if (phase !== 'play' || !crate) return;
      const tile = tiles.find((t) => t.id === id);
      if (!tile) return;
      const need = crate.word[typed];
      if (tile.ch === need) {
        typed += 1;
        paintSlot();
        if (btn) btn.classList.add('ok');
        removeTile(id);
        if (typed >= crate.word.length) return crateDone();
        setStatus(`Benar! Huruf ${typed + 1} dari ${crate.word.length}.`, 'go');
        return null;
      }
      misses += 1;
      left = Math.max(0.2, left - STORAGE.wrongPenalty);
      if (btn) {
        btn.classList.add('bad');
        later(() => btn.classList.remove('bad'), 420);
      }
      crateEl.classList.add('bad');
      later(() => crateEl.classList.remove('bad'), 320);
      setStatus(`Bukan "${tile.ch}" — labelnya "${crate.word[0]}${'.'.repeat(typed)}"…`, 'bad');
      refreshMeta();
      return null;
    };

    const crateDone = () => {
      phase = 'wait';
      crates += 1;
      stampEl.classList.add('on');
      crateEl.classList.add('ok');
      setStatus('Krat rapi di rak B-3.', 'done');
      refreshMeta();
      later(() => {
        round += 1;
        startCrate();
      }, 780);
    };

    const timeUp = () => {
      if (phase !== 'play') return;
      phase = 'wait';
      misses += 1;
      crateEl.classList.add('bad');
      setStatus('Waktu habis — krat ini berantakan.', 'bad');
      refreshMeta();
      later(() => {
        round += 1;
        startCrate();
      }, 820);
    };

    /* ------------------------------- penutup ------------------------------- */

    const finishSession = () => {
      phase = 'done';
      crate = null;
      const pay = estimate();
      card.className = 'fish-card on ' + (misses === 0 ? 'ok' : '');
      card.innerHTML = `
        <div class="fish-card-emoji">${misses === 0 ? '📦' : '🧹'}</div>
        <div class="fish-card-title">Gudang beres</div>
        <div class="fish-card-sub">
          ${crates} krat rapi${misses ? ` · ${misses} kesalahan` : ' · tanpa kesalahan'} ·
          upah <b>${rupiah(pay)}</b>
        </div>
        <div class="fish-card-actions">
          <button class="btn primary" data-done>Selesai</button>
        </div>`;
      card.querySelector('[data-done]').onclick = () => finish();
      setStatus('Semua krat masuk rak.', 'done');
      timeEl.style.width = '0%';
    };

    const finish = () => {
      if (s.closed) return;
      clearTimers();
      game.sceneScreen = null;
      s.close(() => resolve({ crates, misses, aborted: false }));
    };

    /** Keluar di tengah jalan: tidak dibayar, tidak memakan waktu. */
    const abort = () => {
      if (s.closed) return;
      clearTimers();
      game.sceneScreen = null;
      s.close(() => resolve({ crates, misses, aborted: true }));
    };

    s.onClose = abort;

    const quitBtn = body.querySelector('[data-quit]');
    if (quitBtn) {
      quitBtn.onclick = () => (card.classList.contains('on') ? finish() : abort());
    }

    const onKey = (e) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        if (card && card.classList.contains('on') && !card.classList.contains('hidden')) {
          e.preventDefault();
          finish();
        }
        return;
      }
      if (e.key && e.key.length === 1 && /[a-zA-Z]/.test(e.key) && phase === 'play') {
        const ch = e.key.toUpperCase();
        const tile = tiles.find((t) => t.ch === ch);
        if (tile) press(tile.id, keysEl.querySelector(`[data-key="${tile.id}"]`));
        else if (crate && ch !== crate.word[typed]) {
          misses += 1;
          left = Math.max(0.2, left - STORAGE.wrongPenalty);
          setStatus(`Huruf "${ch}" tidak ada di krat ini.`, 'bad');
          refreshMeta();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    s.onCleanup(() => window.removeEventListener('keydown', onKey));

    refreshMeta();
    paintSlot();
    later(() => startCrate(), 420);
  });
}
