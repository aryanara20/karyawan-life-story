/**
 * kebun.js — adegan "Berkebun" di sawah (layar penuh).
 *
 * Alur:
 *   1. Berdiri di pematang: latar sawah (dilukis `paintFarmScene`).
 *   2. Ada tiga petak. Tiap petak butuh **tiga kali siram** sebelum padinya
 *      menguning dan bisa dipanen.
 *   3. Sambil menunggu, **hama** (🐛 / 🐦) muncul di petak acak. Kalau tidak
 *      diusir sebelum waktunya habis, hama memakan satu tingkat pertumbuhan
 *      dan tercatat sebagai kesalahan.
 *   4. Sesi selesai setelah **tiga kali panen**; waktu juga dibatasi supaya
 *      tidak bisa duduk di sawah selamanya.
 *
 * Aturan ekonomi TIDAK ada di sini: fungsi ini mengembalikan
 * `{ harvests, misses, aborted }`, lalu `game.sideJob('kebun')` yang mengurus
 * uang, waktu, dan statistik.
 */
import { FARM } from './data.js';
import { openScene, paintFarmScene, jam } from './sceneShell.js';

const rupiah = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`;
const PESTS = ['🐛', '🐦', '🦗'];

export function openKebun(game) {
  const state = game.state;
  const ui = game.ui;

  return new Promise((resolve) => {
    const s = openScene(ui, {
      icon: '🌾',
      title: 'Berkebun',
      place: 'Sawah Saranjana',
      tone: 'sawah',
      clock: jam(state.hourFloat),
      hint: 'Siram tiga kali, lalu panen. Usir hama sebelum padi dimakan.',
      feet: `Satu sesi: <b>${FARM.harvests} panen</b> · <b>${FARM.minutes} menit</b>`,
    });
    game.sceneScreen = s;
    s.paint(({ ctx, w, h, t }) => paintFarmScene(ctx, { w, h, t, hour: state.hourFloat }));
    s.start();

    const body = s.body;
    body.innerHTML = `
      <div class="kebun-card">
        <div class="kebun-head">Panen <b data-harvest>0/${FARM.harvests}</b></div>
        <div class="kebun-brief">Siram 3× per petak, lalu panen. Hama datang sendiri — usir!</div>
        <div class="kebun-status" data-status>Padi menunggu air…</div>
      </div>

      <div class="kebun-stage">
        <div class="kebun-plots" data-plots></div>
        <div class="fish-card hidden" data-card></div>
      </div>

      <div class="kebun-side">
        <div class="kebun-side-name">Pematang Timur</div>
        <div class="kebun-side-blurb">Tanahnya gembur, airnya cukup. Hama selalu datang kalau sore.</div>
        <div class="kebun-stats">
          <div><span>Panen</span><b data-harvest2>0</b></div>
          <div><span>Hama</span><b data-misses>0</b></div>
          <div><span>Energi</span><b data-energy>${Math.round(state.stats.energy)}</b></div>
          <div><span>Upah</span><b data-pay>Rp0</b></div>
        </div>
        <button class="btn ghost kebun-quit" data-quit>Tinggalkan sawah</button>
      </div>`;

    const harvestEl = body.querySelector('[data-harvest]');
    const harvest2El = body.querySelector('[data-harvest2]');
    const missesEl = body.querySelector('[data-misses]');
    const energyEl = body.querySelector('[data-energy]');
    const payEl = body.querySelector('[data-pay]');
    const statusEl = body.querySelector('[data-status]');
    const plotsEl = body.querySelector('[data-plots]');
    const card = body.querySelector('[data-card]');

    let plots = [];          // { growth, pest, pestTimer }
    let harvests = 0;
    let misses = 0;
    let phase = 'play';      // play | done
    let spawnTimer = 0;

    const timers = [];
    const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
    const clearTimers = () => {
      timers.forEach(clearTimeout);
      timers.length = 0;
      if (spawnTimer) clearTimeout(spawnTimer);
      spawnTimer = 0;
      plots.forEach((p) => { if (p.pestTimer) clearTimeout(p.pestTimer); });
    };

    const estimate = () => Math.max(
      FARM.minPay,
      FARM.base + harvests * FARM.perHarvest - misses * FARM.missPenalty,
    );

    const setStatus = (text, cls = '') => {
      statusEl.textContent = text;
      statusEl.className = 'kebun-status' + (cls ? ' ' + cls : '');
    };

    const refreshMeta = () => {
      harvestEl.textContent = `${Math.min(harvests, FARM.harvests)}/${FARM.harvests}`;
      harvest2El.textContent = String(harvests);
      missesEl.textContent = String(misses);
      energyEl.textContent = String(Math.max(0, Math.round(state.stats.energy)));
      payEl.textContent = rupiah(estimate());
    };

    /* ------------------------------- petak ------------------------------- */

    const paintPlots = () => {
      plotsEl.innerHTML = plots.map((p, i) => {
        const ready = p.growth >= FARM.waters;
        const plant = ready ? '🌾' : p.growth === 0 ? '🌱' : p.growth === 1 ? '🌿' : '🌿';
        const drops = Array.from({ length: FARM.waters }, (_, k) => `<i class="${k < p.growth ? 'on' : ''}"></i>`).join('');
        return `
          <button class="kebun-plot${ready ? ' ready' : ''}" data-plot="${i}" type="button">
            <span class="kebun-plot-plant">${plant}</span>
            <span class="kebun-plot-name">Petak ${i + 1}</span>
            <span class="kebun-plot-drops">${drops}</span>
            <span class="kebun-plot-tag">${ready ? 'PANEN' : p.growth === 0 ? 'KERING' : 'TUMBUH'}</span>
            ${p.pest ? `<span class="kebun-pest" data-pest="${i}">${p.pest}</span>` : ''}
          </button>`;
      }).join('');
      plotsEl.querySelectorAll('[data-plot]').forEach((b) => {
        b.onclick = () => press(Number(b.dataset.plot), b);
      });
    };

    /* -------------------------------- hama -------------------------------- */

    const schedulePest = () => {
      if (phase !== 'play' || s.closed) return;
      const [min, max] = FARM.pestEvery;
      const delay = min + Math.random() * (max - min);
      spawnTimer = setTimeout(() => {
        if (phase !== 'play' || s.closed) return;
        const free = plots.map((p, i) => (p.pest ? -1 : i)).filter((i) => i >= 0);
        if (free.length) {
          const i = free[Math.floor(Math.random() * free.length)];
          plots[i].pest = PESTS[Math.floor(Math.random() * PESTS.length)];
          plots[i].pestTimer = setTimeout(() => {
            if (phase !== 'play' || s.closed) return;
            plots[i].pest = null;
            plots[i].growth = Math.max(0, plots[i].growth - 1);
            misses += 1;
            paintPlots();
            refreshMeta();
            setStatus('Hama makan padi! Petak itu mundur satu tingkat.', 'bad');
            s.toast('Hama lolos — padi berkurang.', 'bad');
          }, FARM.pestLife);
          paintPlots();
          setStatus('Ada hama! Tekan petaknya untuk mengusir.', 'warn');
        }
        schedulePest();
      }, delay);
    };

    /* -------------------------------- aksi -------------------------------- */

    const press = (i, btn) => {
      if (phase !== 'play') return;
      const p = plots[i];
      if (!p) return;

      // 1. hama lebih dulu
      if (p.pest) {
        if (p.pestTimer) clearTimeout(p.pestTimer);
        p.pest = null;
        p.pestTimer = 0;
        if (btn) btn.classList.add('scare');
        setStatus('Hama diusir. Padi aman.', 'go');
        paintPlots();
        return;
      }

      // 2. siram
      if (p.growth < FARM.waters) {
        p.growth += 1;
        if (btn) btn.classList.add('wet');
        if (p.growth >= FARM.waters) setStatus(`Petak ${i + 1} menguning. Tekan lagi untuk panen!`, 'go');
        else setStatus(`Petak ${i + 1} disiram (${p.growth}/${FARM.waters}).`, 'go');
        paintPlots();
        refreshMeta();
        return;
      }

      // 3. panen
      harvests += 1;
      p.growth = 0;
      if (btn) btn.classList.add('harvest');
      setStatus(`Panen! ${harvests}/${FARM.harvests} karung padi.`, 'done');
      paintPlots();
      refreshMeta();
      if (harvests >= FARM.harvests) finishSession();
    };

    /* ------------------------------- penutup ------------------------------- */

    const finishSession = () => {
      phase = 'done';
      const pay = estimate();
      card.className = 'fish-card on ' + (misses === 0 ? 'ok' : '');
      card.innerHTML = `
        <div class="fish-card-emoji">${misses === 0 ? '🌾' : '🐛'}</div>
        <div class="fish-card-title">Sawah selesai</div>
        <div class="fish-card-sub">
          ${harvests} panen${misses ? ` · ${misses} hama lolos` : ' · tanpa hama lolos'} ·
          upah <b>${rupiah(pay)}</b>
        </div>
        <div class="fish-card-actions">
          <button class="btn primary" data-done>Selesai</button>
        </div>`;
      card.querySelector('[data-done]').onclick = () => finish();
      if (spawnTimer) clearTimeout(spawnTimer);
      spawnTimer = 0;
    };

    const finish = () => {
      if (s.closed) return;
      clearTimers();
      game.sceneScreen = null;
      s.close(() => resolve({ harvests, misses, aborted: false }));
    };

    /** Keluar di tengah jalan: tidak dibayar, tidak memakan waktu. */
    const abort = () => {
      if (s.closed) return;
      clearTimers();
      game.sceneScreen = null;
      s.close(() => resolve({ harvests, misses, aborted: true }));
    };

    s.onClose = abort;

    const quitBtn = body.querySelector('[data-quit]');
    if (quitBtn) quitBtn.onclick = () => (card.classList.contains('on') ? finish() : abort());

    const onKey = (e) => {
      if (phase !== 'play') {
        if ((e.code === 'Space' || e.code === 'Enter') && card.classList.contains('on')) {
          e.preventDefault();
          finish();
        }
        return;
      }
      // 1/2/3 memilih petak
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= plots.length) {
        e.preventDefault();
        press(n - 1, plotsEl.querySelector(`[data-plot="${n - 1}"]`));
      }
    };
    window.addEventListener('keydown', onKey);
    s.onCleanup(() => window.removeEventListener('keydown', onKey));

    plots = Array.from({ length: FARM.plots }, () => ({ growth: 0, pest: null, pestTimer: 0 }));
    paintPlots();
    refreshMeta();
    later(() => {
      setStatus('Siram petak mana saja dulu — padi butuh air.');
      schedulePest();
    }, 600);
  });
}
