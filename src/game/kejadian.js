/**
 * kejadian.js — layar kejadian harian (gelombang "dunia hidup").
 *
 * Satu kabar kecil per hari (kadang-kadang) yang menuntut tanggapan:
 * tetangga minta tolong, listrik mati, kucing di depan pintu, telepon dari
 * kantor. Datanya di `EVENTS` (`data.js`), efeknya dihitung
 * `state.applyEvent()` — adegan ini hanya mengumpulkan pilihan.
 *
 * Latarnya memakai pelukis yang sudah ada (`home`, `warung`, `water`, `rest`,
 * `mosque`, `clinic`, `farm`, `kitchen`), jadi tidak ada seni baru: yang
 * ditambahkan hanya pot tanaman di ruang tamu (`paintHomeScene({ plants })`).
 */
import { CANDIDATES, DATE_LOOKS, EVENTS } from './data.js';
import {
  openScene, paintHomeScene, paintWarungScene, paintWaterScene, paintRestScene,
  paintMosqueScene, paintClinicScene, paintFarmScene, paintKitchenScene, jam,
} from './sceneShell.js';

/** Penampilan pasangan (kalau ada) untuk pelukis ruang tamu. */
function partnerLook(state) {
  const id = state.flags.partner || state.flags.couple;
  const c = CANDIDATES.find((x) => x.id === id);
  return c ? (DATE_LOOKS[c.look] || null) : null;
}

const PAINTERS = {
  home: {
    fn: paintHomeScene,
    opts: (state) => {
      const look = partnerLook(state);
      const c = CANDIDATES.find((x) => x.id === (state.flags.partner || state.flags.couple));
      return {
        tier: state.flags.home,
        look,
        lookId: c ? c.look : 'x',
        kids: state.childAges ? state.childAges() : [],
        harmony: state.flags.harmony ?? 70,
        plants: state.flags.plants || 0,
      };
    },
  },
  warung: { fn: paintWarungScene, opts: () => ({}) },
  water: { fn: paintWaterScene, opts: () => ({}) },
  rest: { fn: paintRestScene, opts: () => ({ place: 'taman' }) },
  mosque: { fn: paintMosqueScene, opts: () => ({}) },
  clinic: { fn: paintClinicScene, opts: () => ({}) },
  farm: { fn: paintFarmScene, opts: () => ({}) },
  kitchen: { fn: paintKitchenScene, opts: () => ({}) },
};

/**
 * @param {import('./game.js').Game} game
 * @param {object} ev hasil `state.eventToday()` (sudah termasuk `done`)
 * @returns {Promise<{choice:string, aborted:boolean}>}
 */
export function openKejadian(game, ev) {
  const state = game.state;
  const ui = game.ui;
  const look = PAINTERS[ev.painter] || PAINTERS.home;
  const tone = ev.painter === 'home' ? 'rumah' : ev.painter;

  return new Promise((resolve) => {
    const s = openScene(ui, {
      icon: ev.icon || EVENTS.icon,
      title: ev.title,
      place: ev.place || 'Saranjana',
      tone,
      clock: jam(state.hourFloat),
      hint: 'Pilih satu tanggapan. Pilihannya tidak bisa diulang.',
      feet: `Hari ${state.day} · mood ${Math.round(state.stats.mood)} · dompet <b>Rp${Math.round(state.stats.money).toLocaleString('id-ID')}</b>`,
    });
    game.sceneScreen = s;
    const opts = look.opts(state);
    s.paint(({ ctx, w, h, t }) => look.fn(ctx, { ...opts, w, h, t, hour: state.hourFloat }));
    s.start();

    const body = s.body;
    body.innerHTML = `
      <div class="ev-card">
        <div class="ev-head">
          <span class="ev-icon">${ev.icon || '📨'}</span>
          <div>
            <div class="ev-title">${ev.title}</div>
            <div class="ev-place">${ev.place || ''} · ${jam(state.hourFloat)}</div>
          </div>
        </div>
        <div class="ev-text">${ev.text}</div>
        <div class="ev-choices" data-choices></div>
        <div class="ev-result" data-result hidden></div>
      </div>`;

    const choicesEl = body.querySelector('[data-choices]');
    const resultEl = body.querySelector('[data-result]');
    let phase = 'pilih';       // pilih | hasil
    let choiceId = '';

    const renderChoices = () => {
      choicesEl.innerHTML = ev.choices.map((c, i) => `
        <button class="ev-choice" data-choice="${c.id}" type="button">
          <span class="ev-choice-key">${i + 1}</span>
          <span class="ev-choice-body">
            <span class="ev-choice-label">${c.label}</span>
            ${c.note ? `<span class="ev-choice-note">${c.note}</span>` : ''}
          </span>
        </button>`).join('') + (ev.done
        ? '<div class="dim ev-done-note">Kabar ini sudah kamu tangani sebelumnya.</div>' : '');
      if (ev.done) {
        choicesEl.querySelectorAll('[data-choice]').forEach((b) => { b.disabled = true; });
        return;
      }
      choicesEl.querySelectorAll('[data-choice]').forEach((b) => {
        b.onclick = () => pick(b.dataset.choice);
      });
    };

    const pick = (id) => {
      if (phase !== 'pilih' || ev.done) return null;
      const c = ev.choices.find((x) => x.id === id);
      if (!c) return null;
      phase = 'hasil';
      choiceId = id;
      choicesEl.querySelectorAll('[data-choice]').forEach((b) => {
        b.disabled = true;
        b.classList.toggle('picked', b.dataset.choice === id);
      });
      resultEl.hidden = false;
      resultEl.innerHTML = `
        <div class="ev-result-line">${c.line}</div>
        <button class="btn primary" data-finish type="button">Lanjut</button>`;
      const fin = resultEl.querySelector('[data-finish]');
      if (fin) fin.onclick = () => finish();
      s.setHint('Kabar sudah ditanggapi.');
      return null;
    };

    const finish = () => {
      if (s.closed) return;
      if (phase !== 'hasil') return abort();
      game.sceneScreen = null;
      s.close(() => resolve({ choice: choiceId, aborted: false }));
    };

    const abort = () => {
      if (s.closed) return;
      game.sceneScreen = null;
      s.close(() => resolve({ choice: '', aborted: true }));
    };

    s.onClose = abort;

    const onKey = (e) => {
      if (e.code === 'Escape') return;
      if (phase === 'pilih') {
        const n = Number(e.key);
        if (!Number.isInteger(n) || n < 1 || n > ev.choices.length) return;
        e.preventDefault();
        pick(ev.choices[n - 1].id);
        return;
      }
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        finish();
      }
    };
    window.addEventListener('keydown', onKey);
    s.onCleanup(() => window.removeEventListener('keydown', onKey));

    /** Untuk uji jsdom. */
    s.eventProbe = () => ({ phase, choice: choiceId, pick, finish, abort, done: ev.done });

    renderChoices();
  });
}
