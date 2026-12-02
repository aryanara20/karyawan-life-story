/**
 * fishing.js — adegan memancing di "layar" penuh.
 *
 * Alur (sesuai permintaan desain):
 *   1. Layar berganti jadi pemandangan sungai/kolam (dilukis prosedural).
 *   2. Di kiri ada **Lembar Kail**: garis kail, pelampung, umpan, dan bilah
 *      ketegangan tali.
 *   3. Lempar kail → tunggu. Tiba-tiba muncul **tanda seru ❗** dan pelampung
 *      menyelam: tekan **ANGKAT** sebelum jendela waktu habis → dapat ikan.
 *   4. Telat mengangkat → ikan lepas. Angkat terlalu cepat → ikan terkejut.
 *   5. Satu lemparan = 20 menit game (dipotong lewat `game.fishCast()`).
 */
import { FISH_TABLE, FISH_SPOTS, FISH_CAST, FISH_BITE } from './data.js';
import { openScene, paintWaterScene, jam } from './sceneShell.js';

const rupiah = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`;

function weightedFish() {
  const total = FISH_TABLE.reduce((a, f) => a + f.weight, 0);
  let r = Math.random() * total;
  for (const f of FISH_TABLE) {
    r -= f.weight;
    if (r <= 0) return f;
  }
  return FISH_TABLE[0];
}

export function openFishing(game, spotId = 'sungai') {
  const state = game.state;
  const ui = game.ui;
  const spot = FISH_SPOTS[spotId] || FISH_SPOTS.sungai;

  return new Promise((resolve) => {
    const s = openScene(ui, {
      icon: '🎣',
      title: 'Memancing',
      place: spot.name,
      tone: 'sungai',
      clock: jam(state.hourFloat),
      hint: spot.blurb,
      feet: `Tiap lemparan: <b>${FISH_CAST.minutes} menit</b>`,
    });
    game.sceneScreen = s;
    s.paint(({ ctx, w, h, t }) => paintWaterScene(ctx, { w, h, t, hour: state.hourFloat }));
    s.start();

    const body = s.body;
    body.innerHTML = `
      <div class="fish-hud">
        <div class="kail-card">
          <div class="kail-head">Lembar Kail</div>
          <div class="kail-frame" data-frame>
            <div class="kail-water"></div>
            <div class="kail-line"></div>
            <div class="kail-hook"></div>
            <div class="kail-bait"></div>
            <div class="kail-bob"></div>
          </div>
          <div class="kail-status" data-status>Siap dilempar</div>
          <div class="kail-tension"><i data-tension></i></div>
        </div>
        <div class="fish-meta">
          <div class="fish-row"><span>Lemparan</span><b data-casts>0</b></div>
          <div class="fish-row"><span>Tangkapan</span><b data-caught>0</b></div>
          <div class="fish-row"><span>Nilai</span><b data-value>Rp0</b></div>
          <div class="fish-row"><span>Energi</span><b data-energy>${Math.round(state.stats.energy)}</b></div>
        </div>
        <div class="fish-log" data-log></div>
      </div>

      <div class="fish-center" data-center>
        <div class="fish-ring" data-ring></div>
        <div class="fish-float" data-float>❗</div>
        <div class="fish-actions">
          <button class="btn big" data-action>Lempar kail</button>
          <span class="fish-key">Spasi</span>
        </div>
        <div class="fish-card hidden" data-card></div>
      </div>`;

    const frame = body.querySelector('[data-frame]');
    const statusEl = body.querySelector('[data-status]');
    const tensionEl = body.querySelector('[data-tension]');
    const floatEl = body.querySelector('[data-float]');
    const ringEl = body.querySelector('[data-ring]');
    const btn = body.querySelector('[data-action]');
    const card = body.querySelector('[data-card]');
    const logEl = body.querySelector('[data-log]');
    const castsEl = body.querySelector('[data-casts]');
    const caughtEl = body.querySelector('[data-caught]');
    const valueEl = body.querySelector('[data-value]');
    const energyEl = body.querySelector('[data-energy]');
    const centerEl = body.querySelector('[data-center]');

    let phase = 'idle';     // idle | wait | bite | settle
    let casts = 0;
    let caught = [];
    let reward = 0;
    let rafT = 0;
    const timers = [];
    const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
    const clearTimers = () => {
      timers.forEach(clearTimeout);
      timers.length = 0;
      if (rafT) cancelAnimationFrame(rafT);
      rafT = 0;
    };

    const setStatus = (text, cls = '') => {
      statusEl.textContent = text;
      statusEl.className = 'kail-status' + (cls ? ' ' + cls : '');
    };

    const refreshMeta = () => {
      castsEl.textContent = String(casts);
      caughtEl.textContent = String(caught.length);
      valueEl.textContent = rupiah(reward);
      energyEl.textContent = String(Math.max(0, Math.round(state.stats.energy)));
    };

    const addLog = (text, kind = '') => {
      const row = document.createElement('div');
      row.className = 'fish-log-row' + (kind ? ' ' + kind : '');
      row.innerHTML = text;
      logEl.appendChild(row);
      while (logEl.children.length > 6) logEl.removeChild(logEl.firstChild);
    };

    const resetLine = () => {
      frame.className = 'kail-frame';
      floatEl.className = 'fish-float';
      ringEl.className = 'fish-ring';
      btn.className = 'btn big';
      btn.textContent = 'Lempar kail';
      tensionEl.style.width = '0%';
    };

    /* ------------------------------ aksi ------------------------------ */

    const cast = () => {
      if (phase !== 'idle') return;
      phase = 'wait';
      casts += 1;
      if (game.fishCast) game.fishCast();          // 20 menit + energi
      s.setClock(jam(state.hourFloat));
      refreshMeta();
      resetLine();
      frame.className = 'kail-frame wait';
      btn.textContent = 'Angkat';
      setStatus('Kail di air… tunggu tarikan.', 'wait');
      s.setHint('Tunggu sampai tanda ❗ muncul. Jangan angkat terlalu cepat.');
      const wait = FISH_BITE.waitMin + Math.random() * (FISH_BITE.waitMax - FISH_BITE.waitMin);
      later(bite, wait);
    };

    const bite = () => {
      if (phase !== 'wait') return;
      phase = 'bite';
      frame.className = 'kail-frame bite';
      floatEl.className = 'fish-float on';
      ringEl.className = 'fish-ring on';
      btn.className = 'btn big urgent';
      btn.textContent = 'ANGKAT!';
      setStatus('ADA TARIKAN! Angkat sekarang!', 'bite');
      s.setHint('Angkat sebelum ikan melepas umpan!');

      const win = FISH_BITE.window;
      const t0 = performance.now();
      const tick = () => {
        if (phase !== 'bite') return;
        const left = Math.max(0, 1 - (performance.now() - t0) / win);
        tensionEl.style.width = `${left * 100}%`;
        rafT = requestAnimationFrame(tick);
      };
      rafT = requestAnimationFrame(tick);
      later(() => { if (phase === 'bite') escape(); }, win);
    };

    const land = () => {
      const fish = weightedFish();
      const kg = Math.round((0.3 + Math.random() * 1.7) * 100) / 100;
      const value = Math.round(fish.value * (0.6 + kg * 0.7));
      const got = { name: fish.name, kg, value };
      clearTimers();
      phase = 'settle';
      frame.className = 'kail-frame hooked';
      tensionEl.style.width = '100%';
      caught.push(got);
      reward += value;
      if (game.sellFish) game.sellFish(got);
      refreshMeta();
      floatEl.className = 'fish-float got';
      addLog(`<b>${got.name}</b> ${kg.toFixed(2)} kg · ${rupiah(value)}`, 'ok');
      s.toast(`Dapat ${got.name}! ${rupiah(value)}`, 'ok');
      showCard({
        ok: true,
        title: `Dapat ${got.name}`,
        sub: `${kg.toFixed(2)} kg · ${rupiah(value)}`,
        emoji: '🐟',
      });
    };

    const escape = () => {
      clearTimers();
      phase = 'settle';
      frame.className = 'kail-frame';
      floatEl.className = 'fish-float';
      ringEl.className = 'fish-ring';
      tensionEl.style.width = '0%';
      addLog('Ikan melepas umpan — telat mengangkat.', 'bad');
      s.toast('Telat! Ikannya lepas.', 'bad');
      showCard({
        ok: false,
        title: 'Ikannya lepas',
        sub: 'Kamu terlambat mengangkat kail.',
        emoji: '💨',
      });
    };

    const early = () => {
      clearTimers();
      phase = 'settle';
      frame.className = 'kail-frame';
      tensionEl.style.width = '0%';
      addLog('Kail diangkat sebelum ikan menggigit.', 'bad');
      s.toast('Terlalu cepat — ikan terkejut.', 'bad');
      showCard({
        ok: false,
        title: 'Terlalu cepat',
        sub: 'Ikan terkejut dan kabur. Tunggu tanda ❗ dulu.',
        emoji: '😅',
      });
    };

    const pull = () => {
      if (phase === 'bite') return land();
      if (phase === 'wait') return early();
      return null;
    };

    const showCard = ({ ok, title, sub, emoji }) => {
      card.className = 'fish-card on ' + (ok ? 'ok' : 'bad');
      card.innerHTML = `
        <div class="fish-card-emoji">${emoji}</div>
        <div class="fish-card-title">${title}</div>
        <div class="fish-card-sub">${sub}</div>
        <div class="fish-card-actions">
          <button class="btn primary" data-again>Mancing lagi · ${FISH_CAST.minutes} mnt</button>
          <button class="btn ghost" data-done>Selesai</button>
        </div>`;
      card.querySelector('[data-again]').onclick = () => {
        card.className = 'fish-card hidden';
        resetLine();
        setStatus('Siap dilempar');
        phase = 'idle';
        btn.textContent = 'Lempar kail';
        s.setHint(spot.blurb);
      };
      card.querySelector('[data-done]').onclick = () => finish();
      btn.textContent = 'Lempar kail';
      btn.className = 'btn big';
    };

    /* ---------------------------- penutupan ---------------------------- */

    const finish = () => {
      if (s.closed) return;
      clearTimers();
      game.sceneScreen = null;
      s.close(() => resolve({ casts, catches: caught, reward, aborted: false }));
    };

    s.onClose = () => {
      clearTimers();
      game.sceneScreen = null;
      s.close(() => resolve({ casts, catches: caught, reward, aborted: true }));
    };

    /* ----------------------------- kontrol ----------------------------- */

    btn.onclick = () => {
      if (phase === 'idle') return cast();
      return pull();
    };
    if (centerEl) centerEl.onclick = () => { if (phase === 'bite') pull(); };
    if (floatEl) floatEl.onclick = () => pull();

    const onKey = (e) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        if (phase === 'idle') cast();
        else pull();
      }
    };
    window.addEventListener('keydown', onKey);
    s.onCleanup(() => window.removeEventListener('keydown', onKey));

    refreshMeta();
    setStatus('Siap dilempar');
  });
}
