/**
 * sekolah.js — adegan "Bantu Guru" di ruang kelas (layar penuh).
 *
 * Alur:
 *   1. Masuk kelas. Latar dilukis `paintClassroomScene()`: papan tulis dengan
 *      coretan kapur, meja guru dengan globe dan buku, dua baris anak yang
 *      duduk menghadap papan, jendela dengan gorden, jam dinding.
 *   2. Bu Ratna memberi tiga soal: dua ejaan dan satu hitung. Anak-anak ikut
 *      menjawab dari bangku; pemain memilih satu dari tiga pilihan.
 *   3. Tidak ada hukuman — jawaban salah cuma membuat reputasi naik lebih
 *      sedikit (`reputationBase + jumlah benar`). Sesudah tiga soal, kelas
 *      ditutup dan hasilnya diserahkan ke `game.bantuGuru()`.
 *
 * Aturan waktu/reputasi/mood tetap di `game.js`; fungsi ini hanya
 * mengembalikan `{ correct, aborted }`.
 */
import { SCHOOL } from './data.js';
import { openScene, paintClassroomScene, jam } from './sceneShell.js';

/**
 * @param {import('./game.js').Game} game
 * @returns {Promise<{correct:number, rounds:number, aborted:boolean}>}
 */
export function openSekolah(game) {
  const state = game.state;
  const ui = game.ui;

  return new Promise((resolve) => {
    const s = openScene(ui, {
      icon: '👩‍🏫',
      title: 'Bantu Guru',
      place: SCHOOL.place,
      tone: SCHOOL.tone,
      clock: jam(state.hourFloat),
      hint: SCHOOL.hint,
      feet: `<b>${SCHOOL.asks.length} soal</b> · <b>${SCHOOL.minutes} menit</b> · tanpa upah`,
    });
    game.sceneScreen = s;
    s.paint(({ ctx, w, h, t }) => {
      paintClassroomScene(ctx, { w, h, t, hour: state.hourFloat });
    });
    s.start();

    const body = s.body;
    body.innerHTML = `
      <div class="guru-card">
        <div class="guru-head">
          <span class="guru-avatar">👩‍🏫</span>
          <span class="guru-name">${SCHOOL.teacher}</span>
          <span class="guru-round">Soal <b data-round>1/${SCHOOL.asks.length}</b></span>
        </div>
        <div class="guru-line" data-line>${SCHOOL.intro}</div>
        <div class="guru-kind" data-kind>${SCHOOL.asks[0].kind}</div>
        <div class="guru-dots" data-dots>
          ${SCHOOL.asks.map(() => '<i></i>').join('')}
        </div>
        <div class="guru-status" data-status>Pilih satu jawaban di papan.</div>
      </div>

      <div class="guru-stage">
        <div class="guru-board">
          <div class="guru-kid" data-kid>${SCHOOL.asks[0].kid}</div>
          <div class="guru-q" data-q>${SCHOOL.asks[0].prompt}</div>
          <div class="guru-options" data-options></div>
          <div class="guru-feedback hidden" data-feedback></div>
        </div>
        <div class="fish-card hidden" data-card></div>
      </div>`;

    const roundEl = body.querySelector('[data-round]');
    const lineEl = body.querySelector('[data-line]');
    const kindEl = body.querySelector('[data-kind]');
    const dotsEl = body.querySelector('[data-dots]');
    const statusEl = body.querySelector('[data-status]');
    const kidEl = body.querySelector('[data-kid]');
    const qEl = body.querySelector('[data-q]');
    const optsEl = body.querySelector('[data-options]');
    const feedbackEl = body.querySelector('[data-feedback]');
    const card = body.querySelector('[data-card]');

    let round = 0;
    let correct = 0;
    let answered = false;
    let done = false;
    let timer = 0;

    const clearTimers = () => {
      if (timer) { clearTimeout(timer); timer = 0; }
    };

    const setStatus = (text, cls = '') => {
      statusEl.textContent = text;
      statusEl.className = 'guru-status' + (cls ? ' ' + cls : '');
    };

    const paintDots = () => {
      dotsEl.querySelectorAll('i').forEach((d, i) => {
        d.className = i < round ? 'done' : i === round ? 'now' : '';
      });
    };

    const renderRound = () => {
      const ask = SCHOOL.asks[round];
      answered = false;
      roundEl.textContent = `${round + 1}/${SCHOOL.asks.length}`;
      kindEl.textContent = ask.kind;
      kidEl.textContent = ask.kid;
      qEl.textContent = ask.prompt;
      feedbackEl.className = 'guru-feedback hidden';
      feedbackEl.textContent = '';
      optsEl.innerHTML = ask.options.map((opt, i) => `
        <button class="guru-opt" data-pick="${i}" type="button">
          <span class="guru-opt-key">${'ABC'[i]}</span>
          <span class="guru-opt-text">${opt}</span>
        </button>`).join('');
      optsEl.querySelectorAll('[data-pick]').forEach((b) => {
        b.onclick = () => pick(Number(b.dataset.pick));
      });
      setStatus('Pilih satu jawaban di papan.');
      paintDots();
    };

    const pick = (idx) => {
      if (answered || done) return null;
      const ask = SCHOOL.asks[round];
      answered = true;
      const ok = idx === ask.best;
      if (ok) correct += 1;

      optsEl.querySelectorAll('[data-pick]').forEach((b) => {
        const i = Number(b.dataset.pick);
        b.disabled = true;
        if (i === ask.best) b.classList.add('right');
        else if (i === idx) b.classList.add('wrong');
      });

      feedbackEl.className = 'guru-feedback ' + (ok ? 'right' : 'wrong');
      feedbackEl.textContent = ok ? ask.good : ask.bad;
      lineEl.textContent = ok ? 'Bu Ratna tersenyum. "Nah, begitu."' : 'Bu Ratna tidak marah. "Kita coba pelan-pelan."';
      setStatus(ok ? `Benar · ${correct} dari ${round + 1}` : 'Belum tepat — tapi kelas tetap jalan.', ok ? 'go' : 'warn');
      if (ok) s.toast('Anak-anak bersorak.', 'ok');

      paintDots();
      timer = setTimeout(() => {
        round += 1;
        if (round >= SCHOOL.asks.length) return finishSession();
        renderRound();
      }, ok ? 1050 : 1450);
      return ok;
    };

    const finishSession = () => {
      done = true;
      clearTimers();
      body.querySelector('.guru-dots').querySelectorAll('i').forEach((d) => { d.className = 'done'; });
      lineEl.textContent = SCHOOL.done;
      setStatus('Kelas selesai.', 'go');
      optsEl.innerHTML = '';
      feedbackEl.className = 'guru-feedback hidden';
      kidEl.textContent = `${correct} dari ${SCHOOL.asks.length} soal dijawab benar.`;
      qEl.textContent = 'Terima kasih sudah mampir, Pak.';
      const rep = SCHOOL.reputationBase + correct;
      card.className = 'fish-card on ' + (correct >= 2 ? 'ok' : '');
      card.innerHTML = `
        <div class="fish-card-emoji">${correct >= 3 ? '🌟' : correct >= 2 ? '📚' : '🧑‍🏫'}</div>
        <div class="fish-card-title">Bantu guru selesai</div>
        <div class="fish-card-sub">
          <b>${correct}/${SCHOOL.asks.length}</b> benar · reputasi <b>+${rep}</b> · mood +${SCHOOL.mood}
        </div>
        <div class="fish-card-sub">Energi ${SCHOOL.energy} · ${SCHOOL.minutes} menit · tanpa upah</div>
        <div class="fish-card-actions">
          <button class="btn primary" data-done type="button">Selesai</button>
        </div>`;
      card.querySelector('[data-done]').onclick = () => finish();
    };

    const finish = () => {
      if (s.closed) return;
      clearTimers();
      game.sceneScreen = null;
      s.close(() => resolve({ correct, rounds: round, aborted: false }));
    };

    /** Pamit di tengah kelas: tanpa waktu, tanpa reputasi. */
    const abort = () => {
      if (s.closed) return;
      clearTimers();
      game.sceneScreen = null;
      s.close(() => resolve({ correct, rounds: round, aborted: true }));
    };

    s.onClose = abort;
    s.onCleanup(clearTimers);

    const onKeyDown = (e) => {
      if (done) {
        if (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter') {
          e.preventDefault();
          finish();
        }
        return;
      }
      const map = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 };
      if (e.code in map) {
        e.preventDefault();
        pick(map[e.code]);
        return;
      }
      const idx = 'abc'.indexOf(e.key.toLowerCase());
      if (idx >= 0 && idx < SCHOOL.asks[round].options.length) {
        e.preventDefault();
        pick(idx);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    s.onCleanup(() => window.removeEventListener('keydown', onKeyDown));

    /** Untuk uji jsdom. */
    s.guruProbe = () => ({
      round, correct, answered, done, pick,
      best: SCHOOL.asks[round]?.best,
      options: SCHOOL.asks[round]?.options.length ?? 0,
    });

    renderRound();
  });
}
