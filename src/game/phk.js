/**
 * phk.js — layar PHK (gelombang E).
 *
 * `flags.fired` dulu hanya ditulis dan tidak pernah dibaca. Sekarang absen
 * yang terlalu sering atau performa yang jatuh berujung surat pemutusan:
 * satu layar di ruang HRD, tiga cara keluar, lalu `state.applyLayoff()`
 * menulis pesangon/reputasi dan membuka jalan melamar kerja lagi.
 */
import { LAYOFF } from './data.js';
import { openScene, paintPhkScene, jam } from './sceneShell.js';

const rp = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`;

/**
 * @param {import('./game.js').Game} game
 * @returns {Promise<{choice:string, aborted:boolean}>}
 */
export function openPhk(game) {
  const state = game.state;
  const ui = game.ui;
  const reason = state.flags.firedReason || 'performa';
  const perShift = Math.round((state.flags.firedSalary || 0) / 22);
  const severance = perShift * LAYOFF.severanceShifts;

  const intro = reason === 'absen'
    ? '“Kehadiranmu jadi catatan tersendiri di berkas ini.” Pak Zukerbek tidak mengangkat kepalanya. Tiga lembar surat sudah disiapkan, kardusmu menunggu di meja.'
    : '“Standar kita bukan yang tertinggi, tapi kamu masih di bawahnya.” Kalimat itu keluar datar, seperti membaca jadwal rapat. Di luar jendela, gedung seberang masih sibuk.';

  return new Promise((resolve) => {
    const s = openScene(ui, {
      icon: '📄',
      title: 'Surat Pemutusan Hubungan Kerja',
      place: 'Ruang HRD · PT Saranjana Jaya',
      tone: 'kantor',
      clock: jam(state.hourFloat),
      hint: 'Pilih satu jalan keluar.',
      feet: `Jabatan terakhir <b>${state.flags.firedFrom || 'Karyawan Harian'}</b> · pesangon ${rp(severance)}`,
    });
    game.sceneScreen = s;
    s.paint(({ ctx, w, h, t }) => paintPhkScene(ctx, { w, h, t, hour: state.hourFloat }));
    s.start();

    const body = s.body;
    body.innerHTML = `
      <div class="ev-card">
        <div class="ev-head">
          <span class="ev-icon">📄</span>
          <div>
            <div class="ev-title">Kontrak Diputus</div>
            <div class="ev-place">Ruang HRD · ${jam(state.hourFloat)}</div>
          </div>
        </div>
        <div class="ev-text">${intro}</div>
        <div class="debt-box">
          <div><span>Alasan</span><b>${reason === 'absen' ? 'Kehadiran' : 'Performa'}</b></div>
          <div><span>Pesangon (3 hari upah)</span><b>${rp(severance)}</b></div>
          <div><span>Kerja lagi setelah</span><b>${LAYOFF.rehireDays} hari</b></div>
        </div>
        <div class="ev-choices" data-choices></div>
        <div class="ev-result" data-result hidden></div>
      </div>`;

    const choicesEl = body.querySelector('[data-choices]');
    const resultEl = body.querySelector('[data-result]');
    let phase = 'pilih';
    let choice = '';

    const notes = {
      pesangon: `${rp(severance)} tunai, mood −4`,
      surat: `${rp(perShift)} + reputasi +6`,
      diam: 'Tidak ada uang, mood −8',
    };

    choicesEl.innerHTML = LAYOFF.choices.map((c, i) => `
      <button class="ev-choice" data-choice="${c.id}" type="button">
        <span class="ev-choice-key">${i + 1}</span>
        <span class="ev-choice-body">
          <span class="ev-choice-label">${c.label}</span>
          <span class="ev-choice-note">${notes[c.id] || c.note}</span>
        </span>
      </button>`).join('');

    const pick = (id) => {
      if (phase !== 'pilih') return null;
      const meta = LAYOFF.choices.find((c) => c.id === id);
      if (!meta) return null;
      const r = state.applyLayoff(id);
      if (!r.ok) { s.toast(r.msg, 'bad'); return null; }
      phase = 'hasil';
      choice = id;
      choicesEl.querySelectorAll('[data-choice]').forEach((b) => {
        b.disabled = true;
        b.classList.toggle('picked', b.dataset.choice === id);
      });
      resultEl.hidden = false;
      resultEl.innerHTML = `
        <div class="ev-result-line">${meta.line}</div>
        <div class="ev-done-note">${r.money ? `Pesangon ${rp(r.money)} masuk dompet. ` : ''}Lamaran baru bisa dikirim setelah ${LAYOFF.rehireDays} hari.</div>
        <button class="btn primary" data-finish type="button">Keluar gedung</button>`;
      const fin = resultEl.querySelector('[data-finish]');
      if (fin) fin.onclick = () => finish();
      s.setHint('Kardus di tangan, kota di luar.');
      return null;
    };

    choicesEl.querySelectorAll('[data-choice]').forEach((b) => { b.onclick = () => pick(b.dataset.choice); });

    const finish = () => {
      if (s.closed || phase !== 'hasil') return;
      game.sceneScreen = null;
      s.close(() => resolve({ choice, aborted: false }));
    };
    const abort = () => {
      if (s.closed) return;
      game.sceneScreen = null;
      s.close(() => resolve({ choice: '', aborted: true }));
    };
    s.onClose = abort;

    const onKey = (e) => {
      if (phase === 'pilih') {
        const n = Number(e.key);
        if (!Number.isInteger(n) || n < 1 || n > LAYOFF.choices.length) return;
        e.preventDefault();
        pick(LAYOFF.choices[n - 1].id);
      } else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        finish();
      }
    };
    window.addEventListener('keydown', onKey);
    s.onCleanup(() => window.removeEventListener('keydown', onKey));

    /** Untuk uji jsdom. */
    s.phkProbe = () => ({ phase, choice, pick, finish, abort, severance });
  });
}
