/**
 * debt.js — layar kunjungan Bang Togar (gelombang E).
 *
 * Kolektor pinjaman yang menyebalkan: dia datang pagi-pagi kalau cicilan
 * lewat, menagih dengan tiga pilihan (bayar / minta tempo / diamkan), dan
 * bisa menyita barang dari tas. Semua angkanya dihitung `state.js`
 * (`settleKolektor`), layar ini hanya menampilkan dan mengumpulkan pilihan.
 */
import { KOLEKTOR } from './data.js';
import { openScene, paintKolektorScene, jam } from './sceneShell.js';

const rp = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`;

/**
 * @param {import('./game.js').Game} game
 * @param {{auto?:boolean}} [opts] `auto` = dipanggil sendiri saat hari baru
 * @returns {Promise<{action:string, paid?:number, taken?:object, aborted:boolean}>}
 */
export function openKolektor(game, opts = {}) {
  const state = game.state;
  const ui = game.ui;
  const target = state.worstDebt();
  const kind = target ? target.kind : 'loan';
  const due = target ? state.debtDue(kind) : 0;
  const late = target ? (target.d.late || 0) : 0;

  return new Promise((resolve) => {
    const s = openScene(ui, {
      icon: KOLEKTOR.icon,
      title: `${KOLEKTOR.name} menagih`,
      place: KOLEKTOR.role,
      tone: 'malam',
      clock: jam(state.hourFloat),
      hint: 'Pilih satu. Dia tidak suka menunggu.',
      feet: `Tunggakan <b>${late} hari</b> · cicilan ${rp(due)} · dompet <b>${rp(state.stats.money)}</b>`,
    });
    game.sceneScreen = s;
    s.paint(({ ctx, w, h, t }) => paintKolektorScene(ctx, { w, h, t, hour: state.hourFloat }));
    s.start();

    const body = s.body;
    const rowName = target ? (kind === 'kpr' ? 'Cicilan KPR rumah' : `Pinjaman ${target.d.name}`) : 'Pinjaman';
    const remaining = target ? Math.max(0, target.d.total - target.d.paid) : 0;

    body.innerHTML = `
      <div class="ev-card">
        <div class="ev-head">
          <span class="ev-icon">${KOLEKTOR.icon}</span>
          <div>
            <div class="ev-title">${KOLEKTOR.name}</div>
            <div class="ev-place">${KOLEKTOR.role} · ${jam(state.hourFloat)}</div>
          </div>
        </div>
        <div class="ev-text">“${KOLEKTOR.greeting}”</div>
        <div class="debt-box">
          <div><span>${rowName}</span><b>${rp(remaining)}</b></div>
          <div><span>Cicilan + denda hari ini</span><b>${rp(due)}</b></div>
          <div><span>Terlambat</span><b>${late} hari</b></div>
        </div>
        <div class="ev-choices" data-choices></div>
        <div class="ev-result" data-result hidden></div>
      </div>`;

    const choicesEl = body.querySelector('[data-choices]');
    const resultEl = body.querySelector('[data-result]');
    let phase = 'pilih';
    let action = '';

    const render = () => {
      choicesEl.innerHTML = KOLEKTOR.choices.map((c, i) => {
        let note = c.note;
        if (c.id === 'bayar') note = `${rp(due)} dari dompetmu`;
        if (c.id === 'tempo') note = 'Reputasi −3, mood −4, dua hari tenang';
        if (c.id === 'diam') note = 'Dia menyita barang dari tas, reputasi −6';
        const disabled = c.id === 'bayar' && state.stats.money < due;
        return `<button class="ev-choice" data-choice="${c.id}" type="button" ${disabled ? 'disabled' : ''}>
          <span class="ev-choice-key">${i + 1}</span>
          <span class="ev-choice-body">
            <span class="ev-choice-label">${c.label}</span>
            <span class="ev-choice-note">${note}</span>
          </span>
        </button>`;
      }).join('');
      choicesEl.querySelectorAll('[data-choice]').forEach((b) => {
        b.onclick = () => pick(b.dataset.choice);
      });
    };

    const pick = (id) => {
      if (phase !== 'pilih') return null;
      const meta = KOLEKTOR.choices.find((c) => c.id === id);
      if (!meta) return null;
      const r = state.settleKolektor(id);
      if (!r.ok) {
        s.toast(r.msg, 'bad');
        return null;
      }
      phase = 'hasil';
      action = id;
      choicesEl.querySelectorAll('[data-choice]').forEach((b) => {
        b.disabled = true;
        b.classList.toggle('picked', b.dataset.choice === id);
      });
      resultEl.hidden = false;
      const extra = id === 'bayar' ? `<div class="ev-done-note">Dibayar ${rp(r.paid)}. Sisa tunggakan lunas untuk hari ini.</div>`
        : id === 'diam' ? `<div class="ev-done-note">${r.msg}</div>`
          : '<div class="ev-done-note">Dua hari tanpa dia di depan pintu.</div>';
      resultEl.innerHTML = `
        <div class="ev-result-line">${meta.line}</div>
        ${extra}
        <button class="btn primary" data-finish type="button">Tutup pintu</button>`;
      const fin = resultEl.querySelector('[data-finish]');
      if (fin) fin.onclick = () => finish();
      s.setHint('Dia pergi — untuk sekarang.');
      return null;
    };

    const finish = () => {
      if (s.closed || phase !== 'hasil') return;
      game.sceneScreen = null;
      s.close(() => resolve({ action, paid: 0, aborted: false }));
    };
    const abort = () => {
      if (s.closed) return;
      game.sceneScreen = null;
      s.close(() => resolve({ action: '', aborted: true }));
    };
    s.onClose = abort;

    const onKey = (e) => {
      if (phase === 'pilih') {
        const n = Number(e.key);
        if (!Number.isInteger(n) || n < 1 || n > KOLEKTOR.choices.length) return;
        e.preventDefault();
        pick(KOLEKTOR.choices[n - 1].id);
      } else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        finish();
      }
    };
    window.addEventListener('keydown', onKey);
    s.onCleanup(() => window.removeEventListener('keydown', onKey));

    /** Untuk uji jsdom. */
    s.debtProbe = () => ({ phase, action, due, late, pick, finish, abort, auto: !!opts.auto });

    render();
  });
}
