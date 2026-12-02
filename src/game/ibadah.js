/**
 * ibadah.js — adegan "Ibadah" di dalam masjid (layar penuh).
 *
 * Alur:
 *   1. Duduk di baris depan masjid. Latar dilukis `paintMosqueScene()`:
 *      mihrab, bedug, rak kitab, lampu kuningan, sajadah — dan langit
 *      di jendela ikut jam game.
 *   2. Tiga tahap diam. Tiap tahap punya satu lingkaran yang **terisi selama
 *      tombol ditahan** (Spasi atau tombol di layar). Kalau dilepas,
 *      lingkarannya menyusut pelan — bukan hukuman, cuma "napasnya lepas".
 *   3. Lingkaran penuh = satu tahap selesai; lampu di ruangan ikut menyala
 *      lebih terang selama kamu menahan. Tiga tahap = ibadah selesai.
 *
 * Tidak ada skor, tidak ada hukuman. Aturan waktu/mood/kesehatan tetap di
 * `game.ibadah()`; fungsi ini hanya mengembalikan `{ calm, seconds, aborted }`.
 */
import { WORSHIP } from './data.js';
import { openScene, paintMosqueScene, jam } from './sceneShell.js';

/**
 * @param {import('./game.js').Game} game
 * @returns {Promise<{calm:number, seconds:number, rounds:number, aborted:boolean}>}
 */
export function openIbadah(game) {
  const state = game.state;
  const ui = game.ui;

  return new Promise((resolve) => {
    const s = openScene(ui, {
      icon: '🕌',
      title: 'Ibadah',
      place: WORSHIP.place,
      tone: WORSHIP.tone,
      clock: jam(state.hourFloat),
      hint: 'Tahan tombol sampai lingkaran penuh. Tidak ada yang bisa gagal di sini.',
      feet: `<b>${WORSHIP.rounds} tahap diam</b> · <b>${WORSHIP.minutes} menit</b>`,
    });
    game.sceneScreen = s;

    // pendar lampu di kanvas ikut terisi (0 = redup, 1 = terang)
    let glow = 0.3;
    s.paint(({ ctx, w, h, t }) => {
      paintMosqueScene(ctx, { w, h, t, hour: state.hourFloat, glow });
    });
    s.start();

    const body = s.body;
    body.innerHTML = `
      <div class="ibadah-card">
        <div class="ibadah-head">Tahap <b data-round>1/${WORSHIP.rounds}</b></div>
        <div class="ibadah-step" data-step>${WORSHIP.steps[0].label}</div>
        <div class="ibadah-blurb" data-blurb>${WORSHIP.steps[0].blurb}</div>
        <div class="ibadah-status" data-status>Tekan dan tahan untuk mulai.</div>
      </div>

      <div class="ibadah-stage">
        <div class="ibadah-ring" data-ring>
          <div class="ibadah-fill" data-fill></div>
          <div class="ibadah-core">
            <span data-count>0%</span>
          </div>
        </div>
        <button class="btn primary ibadah-hold" data-hold type="button">Tahan</button>
        <div class="fish-card hidden" data-card></div>
      </div>

      <div class="ibadah-side">
        <div class="ibadah-side-name">Kekhusyukan</div>
        <div class="ibadah-meter"><i data-meter></i></div>
        <div class="ibadah-steps" data-steps>
          ${WORSHIP.steps.map((st, i) => `
            <div class="ibadah-steprow" data-row="${i}">
              <span class="ibadah-dot"></span>
              <span>${st.label}</span>
            </div>`).join('')}
        </div>
        <div class="ibadah-stats">
          <div><span>Diam</span><b data-secs>0 dtk</b></div>
          <div><span>Mood</span><b data-mood>${Math.round(state.stats.mood)}</b></div>
          <div><span>Kesehatan</span><b data-hp>${Math.round(state.stats.health)}</b></div>
          <div><span>Waktu</span><b>${WORSHIP.minutes} mnt</b></div>
        </div>
        <div class="ibadah-note">Kalau lingkarannya menyusut, tahan lagi. Tidak ada yang mengejar.</div>
        <button class="btn ghost ibadah-quit" data-quit type="button">${WORSHIP.quit}</button>
      </div>`;

    const roundEl = body.querySelector('[data-round]');
    const stepEl = body.querySelector('[data-step]');
    const blurbEl = body.querySelector('[data-blurb]');
    const statusEl = body.querySelector('[data-status]');
    const ringEl = body.querySelector('[data-ring]');
    const fillEl = body.querySelector('[data-fill]');
    const countEl = body.querySelector('[data-count]');
    const holdBtn = body.querySelector('[data-hold]');
    const meterEl = body.querySelector('[data-meter]');
    const secsEl = body.querySelector('[data-secs]');
    const card = body.querySelector('[data-card]');
    const rows = Array.from(body.querySelectorAll('[data-row]'));

    let round = 0;
    let fill = 0;               // 0..1 untuk tahap berjalan
    let holding = false;
    let done = false;
    let loop = 0;
    let last = 0;
    let heldMs = 0;
    let graceMs = 0;

    const clearTimers = () => {
      if (loop) { clearInterval(loop); loop = 0; }
    };

    const setStatus = (text, cls = '') => {
      statusEl.textContent = text;
      statusEl.className = 'ibadah-status' + (cls ? ' ' + cls : '');
    };

    const paintMeter = () => {
      const totalFill = (Math.min(round, WORSHIP.rounds) + fill) / WORSHIP.rounds;
      meterEl.style.width = `${Math.round(totalFill * 100)}%`;
      countEl.textContent = `${Math.round(fill * 100)}%`;
      fillEl.style.transform = `scale(${(0.12 + 0.88 * fill).toFixed(3)})`;
      ringEl.classList.toggle('full', fill > 0.985);
      ringEl.classList.toggle('holding', holding);
      glow = 0.3 + 0.7 * Math.min(1, (round + fill) / WORSHIP.rounds);
      secsEl.textContent = `${Math.round(heldMs / 1000)} dtk`;
    };

    const markRows = () => {
      rows.forEach((r, i) => {
        r.classList.toggle('done', i < round);
        r.classList.toggle('now', i === round && !done);
      });
    };

    const tick = () => {
      const now = performance.now();
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.02;
      last = now;
      if (holding) {
        heldMs += dt * 1000;
        fill = Math.min(1, fill + dt * 1000 / WORSHIP.holds[round]);
        if (fill >= 1) finishRound();
      } else if (fill > 0) {
        graceMs += dt * 1000;
        fill = Math.max(0, fill - dt * WORSHIP.drain);
        if (fill === 0 && graceMs > 900) setStatus('Lingkarannya habis. Tahan lagi saat siap.', 'soft');
      }
      paintMeter();
    };

    const hold = () => {
      if (done || holding) return;
      holding = true;
      graceMs = 0;
      holdBtn.classList.add('on');
      setStatus('Tahan. Diam saja.', 'on');
    };

    const release = () => {
      if (!holding) return;
      holding = false;
      holdBtn.classList.remove('on');
      if (!done) setStatus('Dilepas. Lingkarannya menyusut — tahan lagi kapan pun.', 'soft');
    };

    const finishRound = () => {
      holding = false;
      holdBtn.classList.remove('on');
      fill = 0;
      round += 1;
      paintMeter();
      markRows();
      if (round >= WORSHIP.rounds) return finishSession();
      roundEl.textContent = `${round + 1}/${WORSHIP.rounds}`;
      stepEl.textContent = WORSHIP.steps[round].label;
      blurbEl.textContent = WORSHIP.steps[round].blurb;
      setStatus(round === 1 ? 'Satu lagi. Pelan-pelan saja.' : 'Terakhir. Tidak perlu buru-buru.', 'go');
      s.toast(`${WORSHIP.steps[round - 1].label} — selesai.`, 'ok');
    };

    const finishSession = () => {
      done = true;
      clearTimers();
      holdBtn.classList.add('hidden');
      body.querySelector('.ibadah-quit').classList.add('hidden');
      roundEl.textContent = `${WORSHIP.rounds}/${WORSHIP.rounds}`;
      stepEl.textContent = WORSHIP.done;
      blurbEl.textContent = 'Tiga tahap. Tidak ada yang dihitung, tidak ada yang kurang.';
      setStatus('Ibadah selesai.', 'go');
      ringEl.classList.add('calm');
      card.className = 'fish-card on ok';
      card.innerHTML = `
        <div class="fish-card-emoji">🕌</div>
        <div class="fish-card-title">Ibadah selesai</div>
        <div class="fish-card-sub">
          Diam <b>${Math.round(heldMs / 1000)} detik</b> · mood <b>+${WORSHIP.mood}</b> · kesehatan <b>+${WORSHIP.health}</b>
        </div>
        <div class="fish-card-sub">${WORSHIP.minutes} menit · tidak ada biaya</div>
        <div class="fish-card-actions">
          <button class="btn primary" data-done type="button">Selesai</button>
        </div>`;
      card.querySelector('[data-done]').onclick = () => finish();
    };

    const finish = () => {
      if (s.closed) return;
      clearTimers();
      game.sceneScreen = null;
      s.close(() => resolve({
        calm: Math.min(1, (heldMs / 1000) / ((WORSHIP.holds.reduce((a, b) => a + b, 0)) / 1000)),
        seconds: Math.round(heldMs / 1000),
        rounds: round,
        aborted: false,
      }));
    };

    /** Bangkit di tengah jalan: tanpa waktu, tanpa mood, tanpa kesehatan. */
    const abort = () => {
      if (s.closed) return;
      clearTimers();
      game.sceneScreen = null;
      s.close(() => resolve({
        calm: 0, seconds: Math.round(heldMs / 1000), rounds: round, aborted: true,
      }));
    };

    s.onClose = abort;
    s.onCleanup(clearTimers);

    /* --------------------------------- input --------------------------------- */

    holdBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); hold(); });
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);

    const onKeyDown = (e) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        if (e.repeat) return;
        if (done) return finish();
        return hold();
      }
      return null;
    };
    const onKeyUp = (e) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') release();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    s.onCleanup(() => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    });

    const quitBtn = body.querySelector('[data-quit]');
    if (quitBtn) quitBtn.onclick = () => (done ? finish() : abort());

    /** Untuk uji jsdom: keadaan tahap saat ini. */
    s.ibadahProbe = () => ({
      round, fill, holding, done,
      heldMs,
      hold, release,
      holdFor: (ms) => new Promise((res) => { hold(); setTimeout(() => { release(); res(fill); }, ms); }),
    });

    markRows();
    paintMeter();
    last = performance.now();
    loop = setInterval(tick, 50);
  });
}
