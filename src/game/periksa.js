/**
 * periksa.js — adegan "Periksa" di Klinik / RS (layar penuh).
 *
 * Alur:
 *   1. Latar ruang periksa (dilukis `paintClinicScene`), dokter berdiri di
 *      belakang meja, alat ukur di tengah layar.
 *   2. Tiga pengukuran berurutan, makin sulit:
 *        · **Suhu** — jarum dial menyapu; tekan saat masuk pita hijau.
 *        · **Tekanan darah** — dial yang sama, sapuan lebih cepat.
 *        · **Detak jantung** — ritme: tekan berbarengan dengan tiap denyut.
 *   3. Semua tepat → pemulihan penuh (`tier.health`). Semua meleset → hanya
 *      `tier.minHealth`. Jadi biaya tetap, hasilnya ditentukan ketenangan
 *      tangan pemain.
 *
 * Aturan ekonomi TIDAK ada di sini: fungsi ini mengembalikan
 * `{ accuracy, gain, readings, aborted }`, lalu `game.doAction('checkup')`
 * yang memotong uang, memajukan waktu, dan menaikkan kesehatan.
 */
import { CHECKUP } from './data.js';
import { openScene, paintClinicScene, jam } from './sceneShell.js';

const rupiah = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`;
const num = (v, digits = 0) => (digits ? v.toFixed(digits).replace('.', ',') : String(Math.round(v)));

// jarum dial: 0 = menunjuk atas, rentang -125° … +125°
const ANG_MIN = -125;
const ANG_SPAN = 250;
const angleOf = (u) => ANG_MIN + Math.max(0, Math.min(1, u)) * ANG_SPAN;

/** Skor satu pengukuran dial: 1 di tengah pita, 0,72 di tepinya. */
function scoreGauge(val, cfg) {
  const [lo, hi] = cfg.target;
  const mid = (lo + hi) / 2;
  const half = (hi - lo) / 2;
  const d = Math.abs(val - mid) / half;
  if (d <= 1) return 1 - 0.28 * d * d;
  return Math.max(0, 0.68 - (d - 1) * 0.75);
}

const judge = (score) => (score >= 0.95 ? 'tepat' : score >= 0.72 ? 'pas' : score >= 0.35 ? 'meleset' : 'jauh');

/**
 * @param {import('./game.js').Game} game
 * @param {'klinik'|'rs'} tierId
 * @returns {Promise<{accuracy:number, gain:number, readings:object, aborted:boolean}>}
 */
export function openPeriksa(game, tierId = 'klinik') {
  const state = game.state;
  const ui = game.ui;
  const tier = CHECKUP.tiers[tierId] || CHECKUP.tiers.klinik;
  const checks = CHECKUP.checks;

  return new Promise((resolve) => {
    const s = openScene(ui, {
      icon: tier.id === 'rs' ? '🏥' : '🩺',
      title: 'Periksa',
      place: tier.place,
      tone: tier.tone,
      clock: jam(state.hourFloat),
      hint: 'Tiga pengukuran. Tekan saat jarum di pita hijau, lalu ikuti denyut.',
      feet: `Satu kunjungan: <b>${tier.minutes} menit</b> · biaya <b>${rupiah(tier.price)}</b>`,
    });
    game.sceneScreen = s;
    s.paint(({ ctx, w, h, t }) => paintClinicScene(ctx, { w, h, t, hour: state.hourFloat }));
    s.start();

    const body = s.body;
    body.innerHTML = `
      <div class="clinic-card">
        <div class="clinic-head">Pengukuran <b data-step>1/${checks.length}</b></div>
        <div class="clinic-doc">
          <span class="clinic-doc-face">${tier.face}</span>
          <div class="clinic-doc-text">
            <div class="clinic-doc-name">${tier.doctor}</div>
            <div class="clinic-doc-line" data-line>Duduk dulu, ya. Kita periksa bertahap.</div>
          </div>
        </div>
        <div class="clinic-status" data-status>Tarikan napas panjang. Tenang.</div>
      </div>

      <div class="clinic-stage">
        <div class="clinic-instrument" data-instrument>
          <div class="clinic-dial" data-dial>
            <div class="clinic-dial-ticks"></div>
            <div class="clinic-dial-band" data-band></div>
            <div class="clinic-dial-needle" data-needle></div>
            <div class="clinic-dial-hub"></div>
            <div class="clinic-dial-read" data-read>—</div>
            <div class="clinic-dial-unit" data-unit>°C</div>
            <div class="clinic-dial-label" data-label>Suhu tubuh</div>
          </div>
          <div class="clinic-heart hidden" data-heart>
            <div class="clinic-heart-ring"><span>❤️</span></div>
            <div class="clinic-beats" data-beats><i></i><i></i><i></i></div>
            <div class="clinic-heart-count"><b data-hits>0</b>/${checks[2].beats} denyut</div>
          </div>
        </div>
        <button class="btn primary clinic-press" data-press type="button">Ukur</button>
        <div class="fish-card hidden" data-card></div>
      </div>

      <div class="clinic-side">
        <div class="clinic-side-name">${tier.place}</div>
        <div class="clinic-side-blurb">${tier.blurb}</div>
        <div class="clinic-vitals">
          <div><span>Suhu</span><b data-v-suhu>—</b></div>
          <div><span>Tensi</span><b data-v-tensi>—</b></div>
          <div><span>Nadi</span><b data-v-nadi>—</b></div>
          <div><span>Biaya</span><b>${rupiah(tier.price)}</b></div>
        </div>
        <div class="clinic-note">Pulih <b>${tier.minHealth}–${tier.health}</b> kesehatan, tergantung hasil pengukuran.</div>
        <button class="btn ghost clinic-quit" data-quit type="button">Batal periksa</button>
      </div>`;

    const stepEl = body.querySelector('[data-step]');
    const lineEl = body.querySelector('[data-line]');
    const statusEl = body.querySelector('[data-status]');
    const dialEl = body.querySelector('[data-dial]');
    const bandEl = body.querySelector('[data-band]');
    const needleEl = body.querySelector('[data-needle]');
    const readEl = body.querySelector('[data-read]');
    const unitEl = body.querySelector('[data-unit]');
    const labelEl = body.querySelector('[data-label]');
    const heartEl = body.querySelector('[data-heart]');
    const beatsEl = body.querySelector('[data-beats]');
    const hitsEl = body.querySelector('[data-hits]');
    const pressBtn = body.querySelector('[data-press]');
    const card = body.querySelector('[data-card]');

    let idx = 0;                         // pengukuran ke-berapa
    let mode = 'idle';                   // idle | sweep | beat | settle | done
    let cfg = checks[0];
    let u = 0;                           // posisi jarum 0..1
    let loop = 0;
    let settleTimer = 0;
    let startedAt = 0;
    let hits = 0;
    let beatIdxSeen = -1;
    let beatUsed = new Set();
    const scores = [];
    const readings = { suhu: null, tensi: null, nadi: null };

    const clearTimers = () => {
      if (loop) { clearInterval(loop); loop = 0; }
      if (settleTimer) { clearTimeout(settleTimer); settleTimer = 0; }
    };

    const setStatus = (text, cls = '') => {
      statusEl.textContent = text;
      statusEl.className = 'clinic-status' + (cls ? ' ' + cls : '');
    };

    const setVital = (key, text) => {
      const el = body.querySelector(`[data-v-${key}]`);
      if (el) el.textContent = text;
    };

    const paintBand = () => {
      const [lo, hi] = cfg.target;
      const u0 = (lo - cfg.low) / (cfg.high - cfg.low);
      const u1 = (hi - cfg.low) / (cfg.high - cfg.low);
      const a0 = (angleOf(u0) + 360) % 360;
      const a1 = (angleOf(u1) + 360) % 360;
      bandEl.style.background = `conic-gradient(from 0deg, ` +
        `transparent 0deg ${Math.min(a0, a1)}deg, ` +
        `rgba(96, 190, 120, 0.62) ${Math.min(a0, a1)}deg ${Math.max(a0, a1)}deg, ` +
        `transparent ${Math.max(a0, a1)}deg 360deg)`;
    };

    /* ----------------------------- pengukuran dial ----------------------------- */

    const valueNow = () => cfg.low + u * (cfg.high - cfg.low);
    const inBand = () => {
      const v = valueNow();
      return v >= cfg.target[0] && v <= cfg.target[1];
    };
    const showValue = (v) => {
      readEl.textContent = num(v, cfg.digits);
    };

    const sweepTick = () => {
      const el = performance.now() - startedAt;
      u = 0.5 - 0.5 * Math.cos((el / cfg.sweep) * Math.PI * 2);
      needleEl.style.transform = `rotate(${angleOf(u).toFixed(2)}deg)`;
      showValue(valueNow());
      dialEl.classList.toggle('hot', inBand());
    };

    const startCheck = () => {
      cfg = checks[idx];
      stepEl.textContent = `${idx + 1}/${checks.length}`;
      lineEl.textContent = cfg.line;
      labelEl.textContent = cfg.label;
      unitEl.textContent = cfg.unit;
      setStatus(cfg.hint);
      startedAt = performance.now();
      hits = 0;
      beatIdxSeen = -1;
      beatUsed = new Set();

      const isBeat = cfg.key === 'nadi';
      dialEl.classList.toggle('hidden', isBeat);
      heartEl.classList.toggle('hidden', !isBeat);

      if (isBeat) {
        mode = 'beat';
        hitsEl.textContent = '0';
        beatsEl.querySelectorAll('i').forEach((d) => d.classList.remove('on'));
        pressBtn.textContent = 'Tekan saat berdenyut';
        loop = setInterval(beatTick, 16);
      } else {
        mode = 'sweep';
        paintBand();
        pressBtn.textContent = cfg.key === 'tensi' ? 'Ukur tekanan' : 'Ukur suhu';
        loop = setInterval(sweepTick, 16);
      }
    };

    /* ------------------------------- ritme nadi ------------------------------- */

    // denyut pertama baru datang `lead` ms setelah pengukuran dimulai, jadi
    // menekan di detik pertama tidak otomatis dianggap tepat.
    const beatRel = () => performance.now() - startedAt - cfg.lead;
    const beatPhaseNow = () => {
      const rel = beatRel();
      return rel < 0 ? -1 : rel % cfg.beatEvery;
    };

    const beatTick = () => {
      const rel = beatRel();
      let pulse = 0;
      if (rel >= 0) {
        const q = (rel % cfg.beatEvery) / cfg.beatEvery;    // 0 = tepat di denyut
        pulse = q < 0.22 ? 1 - q / 0.22 : 0;
        const k = Math.floor(rel / cfg.beatEvery);
        if (k > beatIdxSeen) {
          beatIdxSeen = k;
          // denyut yang sudah lewat tanpa ditekan dianggap terlewat
          if (k > 0 && !beatUsed.has(k - 1)) {
            setStatus('Satu denyut terlewat. Ikuti yang berikutnya.', 'warn');
          }
          if (k >= cfg.beats + 2) finishCheck();             // jatah habis
        }
      }
      heartEl.style.setProperty('--pulse', pulse.toFixed(3));
    };

    const pressBeat = () => {
      const rel = beatRel();
      const k = Math.round(rel / cfg.beatEvery);
      const dist = Math.abs(rel - k * cfg.beatEvery);
      if (rel < 0 || k < 0 || dist > cfg.window) {
        heartEl.classList.add('miss');
        setTimeout(() => heartEl.classList.remove('miss'), 260);
        setStatus('Bukan waktunya — tunggu denyut berikutnya.', 'warn');
        return;
      }
      if (beatUsed.has(k)) {
        setStatus('Denyut ini sudah tercatat. Tunggu yang berikutnya.', 'warn');
        return;
      }
      beatUsed.add(k);
      hits = Math.min(cfg.beats, hits + 1);
      hitsEl.textContent = String(hits);
      const dots = beatsEl.querySelectorAll('i');
      if (dots[hits - 1]) dots[hits - 1].classList.add('on');
      setStatus(`Denyut ${hits}/${cfg.beats} tercatat.`, 'go');
      if (hits >= cfg.beats) finishCheck();
    };

    /* -------------------------------- penilaian -------------------------------- */

    const finishCheck = () => {
      clearTimers();
      mode = 'settle';
      let score = 0;
      if (cfg.key === 'nadi') {
        score = Math.max(0, Math.min(1, hits / cfg.beats));
        const bpm = Math.round(72 + (1 - score) * 34);
        readings.nadi = bpm;
        setVital('nadi', `${bpm}`);
        setStatus(
          score >= 1 ? `Detak ${bpm} bpm. Teratur.` : `Detak ${bpm} bpm, agak berantakan.`,
          score >= 1 ? 'go' : 'warn',
        );
      } else {
        const v = valueNow();
        score = scoreGauge(v, cfg);
        readings[cfg.key] = v;
        setVital(cfg.key, `${num(v, cfg.digits)} ${cfg.unit}`);
        showValue(v);
        dialEl.classList.remove('hot');
        setStatus(`${cfg.label} ${num(v, cfg.digits)} ${cfg.unit} — ${judge(score)}.`, score >= 0.72 ? 'go' : 'bad');
      }
      scores.push(score);
      pressBtn.disabled = true;
      dialEl.classList.remove('hot');
      settleTimer = setTimeout(() => {
        idx += 1;
        if (idx >= checks.length) return finishSession();
        pressBtn.disabled = false;
        startCheck();
      }, 900);
    };

    /* --------------------------------- aksi --------------------------------- */

    const press = () => {
      if (mode === 'sweep') return finishCheck();
      if (mode === 'beat') return pressBeat();
      return null;
    };

    const accuracy = () => (scores.length ? scores.reduce((a, b) => a + b, 0) / checks.length : 0);
    const gainNow = () => Math.round(tier.minHealth + (tier.health - tier.minHealth) * accuracy());

    const finishSession = () => {
      mode = 'done';
      clearTimers();
      const acc = accuracy();
      const gain = gainNow();
      const good = acc >= 0.8;
      card.className = 'fish-card on ' + (good ? 'ok' : '');
      card.innerHTML = `
        <div class="fish-card-emoji">${tier.face}</div>
        <div class="fish-card-title">Pemeriksaan selesai</div>
        <div class="fish-card-sub">
          Suhu ${num(readings.suhu, 1)} °C · Tensi ${num(readings.tensi, 0)} mmHg · Nadi ${readings.nadi} bpm
        </div>
        <div class="fish-card-sub">
          Pulih <b>+${gain}</b> kesehatan · biaya <b>${rupiah(tier.price)}</b> · ${tier.minutes} menit
        </div>
        <div class="fish-card-actions">
          <button class="btn primary" data-done type="button">Selesai</button>
        </div>`;
      card.querySelector('[data-done]').onclick = () => finish();
      setStatus(
        good
          ? `${tier.doctor}: tekanan darahmu bagus. Kurangi gorengan, tambah sayur.`
          : `${tier.doctor}: kurang tidur dan kurang sayur. Minum obatnya teratur.`,
        good ? 'go' : 'warn',
      );
      pressBtn.classList.add('hidden');
    };

    const finish = () => {
      if (s.closed) return;
      clearTimers();
      game.sceneScreen = null;
      s.close(() => resolve({
        accuracy: accuracy(), gain: gainNow(), readings: { ...readings }, aborted: false,
      }));
    };

    /** Keluar di tengah jalan: tidak dibayar, tidak memakan waktu. */
    const abort = () => {
      if (s.closed) return;
      clearTimers();
      game.sceneScreen = null;
      s.close(() => resolve({
        accuracy: accuracy(), gain: 0, readings: { ...readings }, aborted: true,
      }));
    };

    s.onClose = abort;
    s.onCleanup(clearTimers);

    pressBtn.onclick = press;
    const quitBtn = body.querySelector('[data-quit]');
    if (quitBtn) quitBtn.onclick = () => (mode === 'done' ? finish() : abort());

    const onKey = (e) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        if (mode === 'done') return finish();
        return press();
      }
      return null;
    };
    window.addEventListener('keydown', onKey);
    s.onCleanup(() => window.removeEventListener('keydown', onKey));

    /** Untuk uji jsdom: keadaan jarum & denyut saat ini. */
    s.clinicProbe = () => ({
      mode,
      step: idx,
      check: cfg && cfg.key,
      value: cfg && cfg.key === 'nadi' ? 0 : valueNow(),
      target: cfg ? cfg.target.slice() : [0, 0],
      low: cfg ? cfg.low : 0,
      high: cfg ? cfg.high : 0,
      inBand: mode === 'sweep' ? inBand() : false,
      beatPhase: cfg && cfg.key === 'nadi' ? beatPhaseNow() : -1,
      beatEvery: cfg ? cfg.beatEvery : 0,
      hits,
      scores: scores.slice(),
      press,
    });

    startCheck();
  });
}
