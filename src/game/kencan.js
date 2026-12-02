/**
 * kencan.js — adegan "Kencan" (layar penuh).
 *
 * Alur:
 *   1. Duduk berdua di lesehan alun-alun / bangku taman. Latar dilukis
 *      `paintDateScene()` (langit ikut jam, lampion, lilin, pasangan di
 *      seberang meja).
 *   2. Tiga giliran percakapan. Tiap giliran ia bicara, lalu pemain memilih
 *      satu dari tiga cara menjawab: **dengarkan**, **bercanda**, atau
 *      **jawab terus terang**.
 *   3. Tiap orang punya nada favorit (`best`) dan nada yang paling salah
 *      (`avoid`). Jawaban yang pas = hati +2 dan mood +4; nada lain = +1/+2;
 *      nada salah = 0. Kencan tidak pernah gagal — hanya naiknya berbeda.
 *
 * Aturan uang/waktu TIDAK ada di sini: fungsi ini mengembalikan
 * `{ hearts, mood, good, aborted }`, lalu `game.runDate()` yang memotong
 * biaya, memajukan waktu, dan memanggil `state.dateWith()`.
 */
import { DATE_TALK, DATE_LOOKS } from './data.js';
import { openScene, paintDateScene, jam } from './sceneShell.js';

const rupiah = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`;

const heartMeter = (n) => '❤'.repeat(Math.max(0, Math.min(10, n))) + '♡'.repeat(Math.max(0, 10 - n));

/**
 * @param {import('./game.js').Game} game
 * @param {object} c kandidat dari `CANDIDATES`
 * @param {'alun'|'taman'} placeId
 * @returns {Promise<{hearts:number, mood:number, good:number, aborted:boolean}>}
 */
export function openKencan(game, c, placeId = 'alun') {
  const state = game.state;
  const ui = game.ui;
  const talk = DATE_TALK.by[c.id] || DATE_TALK.by.ama;
  const tones = DATE_TALK.tones;
  const look = DATE_LOOKS[c.look] || DATE_LOOKS.ama;
  const place = placeId === 'taman' ? 'taman' : 'alun';
  const rel = state.relationships[c.id] || { hearts: 0 };

  return new Promise((resolve) => {
    const s = openScene(ui, {
      icon: '💗',
      title: 'Kencan',
      place: place === 'taman' ? 'Bangku Taman Kota' : 'Lesehan Alun-Alun',
      tone: 'kencan',
      clock: jam(state.hourFloat),
      hint: 'Tiga giliran. Pilih cara menjawab yang paling cocok dengan dia.',
      feet: `Satu kencan: <b>${DATE_TALK.minutes} menit</b> · <b>${rupiah(DATE_TALK.price)}</b>`,
    });
    game.sceneScreen = s;
    s.paint(({ ctx, w, h, t }) => paintDateScene(ctx, {
      w, h, t, hour: state.hourFloat, place, look,
    }));
    s.start();

    const body = s.body;
    body.innerHTML = `
      <div class="date-card">
        <div class="date-head">Kencan dengan <b>${c.name}</b> · <span data-round>1/${DATE_TALK.rounds}</span></div>
        <div class="date-hearts" data-hearts>${heartMeter(rel.hearts + DATE_TALK.baseHeart)}</div>
        <div class="date-say" data-open>“${talk.open}”</div>
        <div class="date-line" data-line>Memulai percakapan…</div>
        <div class="date-choices" data-choices></div>
      </div>

      <div class="date-stage">
        <div class="fish-card hidden" data-card></div>
      </div>

      <div class="date-side">
        <div class="date-side-name">${c.name}</div>
        <div class="date-side-role">${c.role}</div>
        <div class="date-side-blurb">${c.bio}</div>
        <div class="date-stats">
          <div><span>Cocok</span><b data-good>0</b></div>
          <div><span>Giliran</span><b data-turn>0/${DATE_TALK.rounds}</b></div>
          <div><span>Mood</span><b data-mood>${Math.round(state.stats.mood)}</b></div>
          <div><span>Biaya</span><b>${rupiah(DATE_TALK.price)}</b></div>
        </div>
        <div class="date-side-note">Jawaban yang cocok menambah dua hati. Salah nada tidak memutus kencan.</div>
        <button class="btn ghost date-quit" data-quit type="button">Sudahi kencan</button>
      </div>`;

    const roundEl = body.querySelector('[data-round]');
    const heartsEl = body.querySelector('[data-hearts]');
    const openEl = body.querySelector('[data-open]');
    const lineEl = body.querySelector('[data-line]');
    const choicesEl = body.querySelector('[data-choices]');
    const goodEl = body.querySelector('[data-good]');
    const turnEl = body.querySelector('[data-turn]');
    const moodEl = body.querySelector('[data-mood]');
    const card = body.querySelector('[data-card]');

    let idx = 0;                 // giliran ke-berapa
    let mode = 'talk';           // talk | react | done
    let hearts = 0;              // tambahan hati dari sesi ini
    let mood = 0;
    let good = 0;
    let timer = 0;

    const clearTimers = () => {
      if (timer) { clearTimeout(timer); timer = 0; }
    };

    const refreshMeta = () => {
      roundEl.textContent = `${Math.min(idx + 1, DATE_TALK.rounds)}/${DATE_TALK.rounds}`;
      turnEl.textContent = `${idx}/${DATE_TALK.rounds}`;
      goodEl.textContent = String(good);
      moodEl.textContent = String(Math.round(state.stats.mood + mood + DATE_TALK.baseMood));
      heartsEl.textContent = heartMeter(rel.hearts + hearts + DATE_TALK.baseHeart);
    };

    /* ------------------------------- giliran ------------------------------- */

    const renderTurn = () => {
      const turn = talk.turns[idx];
      mode = 'talk';
      lineEl.textContent = `“${turn.her}”`;
      lineEl.className = 'date-line';
      if (idx > 0) openEl.classList.add('hidden');
      choicesEl.innerHTML = tones.map((tn) => `
        <button class="date-choice" data-tone="${tn.id}" type="button">
          <span class="date-choice-tone">${tn.label}</span>
          <span class="date-choice-text">${turn.reply[tn.id]}</span>
        </button>`).join('');
      choicesEl.querySelectorAll('[data-tone]').forEach((b) => {
        b.onclick = () => answer(b.dataset.tone);
      });
      refreshMeta();
    };

    const answer = (tone) => {
      if (mode !== 'talk') return null;
      mode = 'react';
      const turn = talk.turns[idx];
      const quality = tone === talk.best ? 'best' : tone === talk.avoid ? 'flat' : 'ok';
      const gainH = quality === 'best' ? 2 : quality === 'ok' ? 1 : 0;
      const gainM = quality === 'best' ? 4 : quality === 'ok' ? 2 : 0;
      hearts += gainH;
      mood += gainM;
      if (quality === 'best') good += 1;

      const pool = DATE_TALK.react[quality];
      const react = pool[(idx + gainH + (quality === 'flat' ? 1 : 0)) % pool.length];

      choicesEl.querySelectorAll('[data-tone]').forEach((b) => {
        b.disabled = true;
        b.classList.toggle('picked', b.dataset.tone === tone);
        b.classList.toggle('best', b.dataset.tone === tone && quality !== 'flat');
        b.classList.toggle('worst', b.dataset.tone === tone && quality === 'flat');
      });
      lineEl.textContent = `Kamu: “${turn.reply[tone]}”`;
      lineEl.className = 'date-line mine';
      const reactEl = document.createElement('div');
      reactEl.className = 'date-react ' + quality;
      reactEl.textContent = `${react}${gainH ? ` (+${gainH} ❤)` : ''}`;
      choicesEl.appendChild(reactEl);
      heartsEl.textContent = heartMeter(rel.hearts + hearts + DATE_TALK.baseHeart);
      if (quality === 'best') s.toast('Jawaban pas.', 'ok');
      else if (quality === 'flat') s.toast('Nadanya kurang cocok.', 'bad');
      refreshMeta();

      timer = setTimeout(() => {
        idx += 1;
        if (idx >= DATE_TALK.rounds) return finishSession();
        renderTurn();
      }, 1400);
      return null;
    };

    /* ------------------------------- penutup ------------------------------- */

    const finishSession = () => {
      mode = 'done';
      clearTimers();
      const totalHeart = hearts + DATE_TALK.baseHeart;
      const totalMood = mood + DATE_TALK.baseMood;
      const total = rel.hearts + totalHeart;
      const closing = good >= 3
        ? 'Ia bilang, lain kali kamu yang pilih tempatnya.'
        : good === 2
          ? 'Ia tersenyum. Malam ini cukup.'
          : 'Ia pamit lebih dulu. Masih ada waktu lain.';
      card.className = 'fish-card on ' + (good >= 2 ? 'ok' : '');
      card.innerHTML = `
        <div class="fish-card-emoji">${good >= 3 ? '💞' : good === 2 ? '💗' : '💛'}</div>
        <div class="fish-card-title">Kencan selesai</div>
        <div class="fish-card-sub">${closing}</div>
        <div class="fish-card-sub">
          ${good} jawaban pas dari ${DATE_TALK.rounds} · hati <b>+${totalHeart}</b> · ❤ ${Math.min(10, total)}/10
        </div>
        <div class="fish-card-sub">
          Mood +${totalMood} · biaya <b>${rupiah(DATE_TALK.price)}</b> · ${DATE_TALK.minutes} menit
        </div>
        <div class="fish-card-actions">
          <button class="btn primary" data-done type="button">Selesai</button>
        </div>`;
      card.querySelector('[data-done]').onclick = () => finish();
      choicesEl.innerHTML = '';
      lineEl.textContent = `“${closing}”`;
      lineEl.className = 'date-line';
    };

    const finish = () => {
      if (s.closed) return;
      clearTimers();
      game.sceneScreen = null;
      s.close(() => resolve({
        hearts: hearts + DATE_TALK.baseHeart,
        mood: mood + DATE_TALK.baseMood,
        good,
        aborted: false,
      }));
    };

    /** Keluar di tengah jalan: tidak dibayar, tidak memakan waktu. */
    const abort = () => {
      if (s.closed) return;
      clearTimers();
      game.sceneScreen = null;
      s.close(() => resolve({
        hearts: 0, mood: 0, good, aborted: true,
      }));
    };

    s.onClose = abort;
    s.onCleanup(clearTimers);

    const quitBtn = body.querySelector('[data-quit]');
    if (quitBtn) quitBtn.onclick = () => (mode === 'done' ? finish() : abort());

    const onKey = (e) => {
      if (mode === 'done') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
          e.preventDefault();
          finish();
        }
        return;
      }
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= tones.length) {
        e.preventDefault();
        answer(tones[n - 1].id);
      }
    };
    window.addEventListener('keydown', onKey);
    s.onCleanup(() => window.removeEventListener('keydown', onKey));

    /** Untuk uji jsdom: keadaan percakapan saat ini. */
    s.dateProbe = () => ({
      mode,
      turn: idx,
      hearts,
      mood,
      good,
      best: talk.best,
      avoid: talk.avoid,
      answer,
    });

    renderTurn();
  });
}
