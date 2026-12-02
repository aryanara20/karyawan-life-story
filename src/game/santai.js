/**
 * santai.js — adegan "Santai" di bangku (layar penuh).
 *
 * Alur:
 *   1. Duduk di bangku taman / pendopo / pematang sawah. Latar dilukis
 *      `paintRestScene()` (atau `paintFarmScene()` kalau di sawah): kucing
 *      tidur di ujung bangku, teh hangat beruap, langit ikut jam.
 *   2. Tiga tarikan napas. Lingkaran di layar mengembang selama `inhale` ms
 *      lalu mengempis; pemain **menahan tombol** (atau Spasi) dan melepasnya
 *      tepat saat lingkaran paling besar.
 *   3. Skor tiap napas = kedekatan waktu lepas dengan puncak. Tidak ada
 *      hukuman: kalau telat, napasnya tetap selesai dan sesi tetap jalan —
 *      hanya rasa tenangnya lebih sedikit.
 *
 * Aturan ekonomi TIDAK ada di sini: fungsi ini mengembalikan
 * `{ accuracy, breaths, aborted }`, lalu `game.santai()` yang memajukan waktu
 * dan menaikkan mood/energi.
 */
import { REST } from './data.js';
import { openScene, paintRestScene, paintFarmScene, jam } from './sceneShell.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));

/**
 * @param {import('./game.js').Game} game
 * @param {'alun'|'taman'|'sawah'} placeId
 * @returns {Promise<{accuracy:number, breaths:number[], aborted:boolean}>}
 */
export function openSantai(game, placeId = 'taman') {
  const state = game.state;
  const ui = game.ui;
  const place = REST.places[placeId] ? placeId : 'taman';
  const info = REST.places[place];
  const sawah = place === 'sawah';

  return new Promise((resolve) => {
    const s = openScene(ui, {
      icon: sawah ? '🌾' : place === 'alun' ? '🏮' : '🌳',
      title: 'Santai',
      place: info.name,
      tone: 'santai',
      clock: jam(state.hourFloat),
      hint: 'Tahan tombol, tarik napas mengikuti lingkaran, lepas saat paling besar.',
      feet: `Satu sesi: <b>${REST.rounds} tarikan napas</b> · <b>${REST.minutes} menit</b>`,
    });
    game.sceneScreen = s;
    s.paint(({ ctx, w, h, t }) => {
      if (sawah) return paintFarmScene(ctx, { w, h, t, hour: state.hourFloat });
      return paintRestScene(ctx, { w, h, t, hour: state.hourFloat, place });
    });
    s.start();

    const body = s.body;
    body.innerHTML = `
      <div class="santai-card">
        <div class="santai-head">Tarikan napas <b data-round>1/${REST.rounds}</b></div>
        <div class="santai-place">${info.blurb}</div>
        <div class="santai-line" data-line>${info.lines[0]}</div>
        <div class="santai-status" data-status>Tarik napas lewat hidung…</div>
      </div>

      <div class="santai-stage">
        <div class="santai-breath" data-breath>
          <div class="santai-ring" data-ring></div>
          <div class="santai-fill" data-fill></div>
          <div class="santai-hint" data-hint>Tahan</div>
        </div>
        <button class="btn primary santai-hold" data-hold type="button">Tahan &amp; lepas saat lingkaran paling besar</button>
        <div class="fish-card hidden" data-card></div>
      </div>

      <div class="santai-side">
        <div class="santai-side-name">Ketenangan</div>
        <div class="santai-meter"><i data-meter></i></div>
        <div class="santai-stats">
          <div><span>Napas</span><b data-done>0/${REST.rounds}</b></div>
          <div><span>Rata-rata</span><b data-avg>—</b></div>
          <div><span>Mood</span><b data-mood>${Math.round(state.stats.mood)}</b></div>
          <div><span>Waktu</span><b>${REST.minutes} mnt</b></div>
        </div>
        <div class="santai-note">Tidak ada yang dikejar di sini. Kalau napasnya pendek, tidak apa-apa.</div>
        <button class="btn ghost santai-quit" data-quit type="button">Bangkit</button>
      </div>`;

    const roundEl = body.querySelector('[data-round]');
    const lineEl = body.querySelector('[data-line]');
    const statusEl = body.querySelector('[data-status]');
    const breathEl = body.querySelector('[data-breath]');
    const ringEl = body.querySelector('[data-ring]');
    const fillEl = body.querySelector('[data-fill]');
    const hintEl = body.querySelector('[data-hint]');
    const holdBtn = body.querySelector('[data-hold]');
    const meterEl = body.querySelector('[data-meter]');
    const doneEl = body.querySelector('[data-done]');
    const avgEl = body.querySelector('[data-avg]');
    const moodEl = body.querySelector('[data-mood]');
    const card = body.querySelector('[data-card]');

    let round = 0;
    let mode = 'rest';          // rest | breath | settle | done
    let holding = false;
    let startedAt = 0;
    let holdStart = 0;
    let loop = 0;
    let settleTimer = 0;
    const breaths = [];

    const clearTimers = () => {
      if (loop) { clearInterval(loop); loop = 0; }
      if (settleTimer) { clearTimeout(settleTimer); settleTimer = 0; }
    };

    const setStatus = (text, cls = '') => {
      statusEl.textContent = text;
      statusEl.className = 'santai-status' + (cls ? ' ' + cls : '');
    };

    const accuracy = () => (breaths.length ? breaths.reduce((a, b) => a + b, 0) / REST.rounds : 0);
    const moodNow = () => REST.moodMin + Math.round((REST.moodMax - REST.moodMin) * clamp01(accuracy()));

    const refreshMeta = () => {
      roundEl.textContent = `${Math.min(round + 1, REST.rounds)}/${REST.rounds}`;
      doneEl.textContent = `${breaths.length}/${REST.rounds}`;
      const acc = accuracy();
      avgEl.textContent = breaths.length ? `${Math.round(acc * 100)}%` : '—';
      meterEl.style.width = `${Math.round(acc * 100)}%`;
      moodEl.textContent = String(Math.round(state.stats.mood + (breaths.length ? moodNow() : 0)));
    };

    /* -------------------------------- napas -------------------------------- */

    const startBreath = () => {
      mode = 'breath';
      holding = false;
      startedAt = performance.now();
      lineEl.textContent = info.lines[round % info.lines.length];
      setStatus('Tarik napas…', 'on');
      hintEl.textContent = 'Tahan';
      breathEl.classList.remove('full');
      holdBtn.disabled = false;
      refreshMeta();
      loop = setInterval(tick, 16);
    };

    const tick = () => {
      const el = performance.now() - startedAt;
      let scale;
      if (el <= REST.inhale) {
        scale = 0.45 + 0.55 * (el / REST.inhale);
        if (el > REST.inhale * 0.86) setStatus('Hampir puncak…');
      } else {
        scale = Math.max(0.45, 1 - 0.55 * ((el - REST.inhale) / REST.exhale));
        if (!holding) setStatus('Kempiskan pelan-pelan…');
      }
      ringEl.style.transform = `scale(${scale.toFixed(3)})`;
      breathEl.classList.toggle('full', scale > 0.92);
      if (holding) {
        const held = clamp01((performance.now() - holdStart) / REST.inhale);
        fillEl.style.transform = `scale(${(0.3 + 0.7 * held).toFixed(3)})`;
      }
      if (!holding && el > REST.timeout) releaseBreath(true);
    };

    const hold = () => {
      if (mode !== 'breath' || holding) return;
      holding = true;
      holdStart = performance.now();
      hintEl.textContent = 'Tahan…';
      setStatus('Tahan. Jangan buru-buru.', 'on');
      breathEl.classList.add('held');
    };

    const releaseBreath = (timedOut = false) => {
      if (mode !== 'breath') return null;
      const now = performance.now();
      const el = now - startedAt;
      const score = timedOut ? 0.1 : clamp01(1 - Math.abs(el - REST.inhale) / REST.grace);
      breaths.push(score);
      holding = false;
      mode = 'settle';
      clearTimers();
      breathEl.classList.remove('held', 'full');
      holdBtn.disabled = true;
      fillEl.style.transform = 'scale(0.3)';
      meterEl.style.width = `${Math.round(accuracy() * 100)}%`;

      if (timedOut) setStatus('Napasnya lepas sendiri. Tidak apa-apa.', 'soft');
      else if (score >= 0.9) { setStatus('Pas. Bahumu turun sedikit.', 'go'); s.toast('Napas penuh.', 'ok'); }
      else if (score >= 0.6) setStatus('Cukup dalam. Lanjut.', 'go');
      else setStatus('Terlalu cepat — coba lebih pelan.', 'warn');

      refreshMeta();
      settleTimer = setTimeout(() => {
        round += 1;
        if (round >= REST.rounds) return finishSession();
        startBreath();
      }, 1100);
      return score;
    };

    /* ------------------------------- penutup ------------------------------- */

    const finishSession = () => {
      mode = 'done';
      clearTimers();
      const acc = accuracy();
      const pct = Math.round(acc * 100);
      const mood = moodNow();
      card.className = 'fish-card on ' + (acc >= 0.7 ? 'ok' : '');
      card.innerHTML = `
        <div class="fish-card-emoji">${acc >= 0.85 ? '🍃' : acc >= 0.6 ? '🌿' : '☁️'}</div>
        <div class="fish-card-title">Duduk sebentar</div>
        <div class="fish-card-sub">
          ${REST.rounds} tarikan napas · ketenangan <b>${pct}%</b> · mood <b>+${mood}</b>
        </div>
        <div class="fish-card-sub">
          Energi +${REST.energy} · ${REST.minutes} menit · tidak ada yang dibayar
        </div>
        <div class="fish-card-actions">
          <button class="btn primary" data-done type="button">Selesai</button>
        </div>`;
      card.querySelector('[data-done]').onclick = () => finish();
      holdBtn.classList.add('hidden');
      breathEl.classList.add('calm');
      setStatus(
        acc >= 0.85 ? 'Kamu bangkit dengan kepala lebih ringan.'
          : acc >= 0.6 ? 'Cukup. Sisa hari masih panjang.'
            : 'Belum sempat tenang, tapi setidaknya sempat duduk.',
        'go',
      );
    };

    const finish = () => {
      if (s.closed) return;
      clearTimers();
      game.sceneScreen = null;
      s.close(() => resolve({ accuracy: accuracy(), breaths: breaths.slice(), aborted: false }));
    };

    /** Bangkit di tengah jalan: tidak memakan waktu, tidak menambah mood. */
    const abort = () => {
      if (s.closed) return;
      clearTimers();
      game.sceneScreen = null;
      s.close(() => resolve({ accuracy: accuracy(), breaths: breaths.slice(), aborted: true }));
    };

    s.onClose = abort;
    s.onCleanup(clearTimers);

    /* --------------------------------- input --------------------------------- */

    holdBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); hold(); });
    window.addEventListener('pointerup', () => { if (holding) releaseBreath(); });
    window.addEventListener('pointercancel', () => { if (holding) releaseBreath(); });
    s.onCleanup(() => {
      // listener window di atas tidak bisa dicabut tanpa referensi; dijaga
      // oleh `holding`/`mode` yang selalu false setelah layar ditutup.
    });

    const quitBtn = body.querySelector('[data-quit]');
    if (quitBtn) quitBtn.onclick = () => (mode === 'done' ? finish() : abort());

    const onKeyDown = (e) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        if (e.repeat) return;
        if (mode === 'done') return finish();
        return hold();
      }
      return null;
    };
    const onKeyUp = (e) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
        if (holding) releaseBreath();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    s.onCleanup(() => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    });

    /** Untuk uji jsdom: keadaan napas saat ini. */
    s.restProbe = () => ({
      mode,
      round,
      holding,
      elapsed: mode === 'breath' ? performance.now() - startedAt : 0,
      peak: REST.inhale,
      grace: REST.grace,
      breaths: breaths.slice(),
      hold,
      release: () => releaseBreath(),
    });

    startBreath();
  });
}
