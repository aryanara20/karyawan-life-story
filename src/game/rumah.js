/**
 * rumah.js — adegan "Rumah Tangga" (layar penuh).
 *
 * Alur:
 *   1. Kamu pulang. Sapaan pasangan bergantung pada **kerukunan** (rendah /
 *      sedang / tinggi) — kalau sudah lama tidak pulang, ia bicara lebih dulu.
 *   2. Pilih cara menyambut: dengarkan, ceritakan harimu, atau minta waktu
 *      sendiri. Tiap pilihan punya efek kerukunan/mood sendiri
 *      (`HOME.replies`).
 *   3. Makan malam bersama? (biaya sesuai tempat tinggal, `HOME.tiers.*.eat`).
 *   4. Kalau sudah punya anak: main sebentar dengan mereka.
 *   5. Kartu penutup: kerukunan, mood, waktu, biaya + satu kalimat anak.
 *
 * Aturan uang/waktu TIDAK di sini: fungsi ini mengembalikan
 * `{ tone, eat, play, sleep, aborted }`, lalu `game.pulang()` yang memanggil
 * `state.visitHome()` — atau `state.sleep()` kalau kamu memilih tidur.
 */
import { HOME } from './data.js';
import { openScene, paintHomeScene, jam } from './sceneShell.js';

const rupiah = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`;

/**
 * @param {import('./game.js').Game} game
 * @param {{ name:string, look:string, lookId:string }} spouse
 * @returns {Promise<{tone:string, eat:boolean, play:boolean, sleep:boolean, aborted:boolean}>}
 */
export function openRumah(game, spouse) {
  const state = game.state;
  const ui = game.ui;
  const tierId = HOME.tiers[state.flags.home] ? state.flags.home : 'kos';
  const tier = HOME.tiers[tierId];
  const harmony = Math.round(state.flags.harmony ?? 70);
  const kids = state.childAges();
  const greet = harmony < 35 ? HOME.greet.low : harmony < 70 ? HOME.greet.mid : HOME.greet.high;
  const kidLine = kids.length
    ? (HOME.kids[kids[0].id] || [])[(state.day + kids.length) % (HOME.kids[kids[0].id] || ['']).length]
    : '';
  const hour = state.hourFloat;
  const canSleep = hour >= 17 || hour < 4;

  return new Promise((resolve) => {
    const s = openScene(ui, {
      icon: HOME.icon,
      title: 'Rumah',
      place: tier.name,
      tone: HOME.tone,
      clock: jam(hour),
      hint: 'Kerukunan naik kalau kamu mendengarkan, turun kalau kamu diam saja.',
      feet: `Makan malam <b>${rupiah(tier.eat)}</b> · anak <b>${kids.length}</b> · pipa air tidak pernah dibayar`,
    });
    game.sceneScreen = s;

    s.paint(({ ctx, w, h, t }) => paintHomeScene(ctx, {
      w, h, t, hour: state.hourFloat, tier: tierId,
      look: spouse.look, lookId: spouse.lookId, kids, harmony,
      plants: state.flags.plants || 0,
    }));
    s.start();

    const body = s.body;
    body.innerHTML = `
      <div class="rumah-card">
        <div class="rumah-head">Pulang ke <b>${tier.name}</b></div>
        <div class="rumah-greet" data-greet>${greet}</div>
        <div class="rumah-step" data-step>Bagaimana kamu menyambutnya?</div>
        <div class="rumah-choices" data-choices></div>
        <div class="rumah-line" data-line>${tier.title}</div>
      </div>

      <div class="rumah-side">
        <div class="rumah-side-name">${spouse.name}</div>
        <div class="rumah-side-role">Pasangan · ${tier.name}</div>
        <div class="rumah-harmony">
          <div class="rumah-harmony-top"><span>Kerukunan</span><b data-sum-harmony>${harmony}</b></div>
          <div class="rumah-bar"><i data-bar style="width:${Math.max(2, harmony)}%"></i></div>
        </div>
        ${kids.length ? `<div class="rumah-kids">${kids.map((k) => `<div class="rumah-kid"><span>${k.label}</span><b>${k.months} bln</b></div>`).join('')}</div>` : '<div class="rumah-kids dim">Belum ada anak.</div>'}
        <div class="rumah-stats">
          <div><span>Mood</span><b data-sum-mood>${Math.round(state.stats.mood)}</b></div>
          <div><span>Dompet</span><b>${rupiah(state.stats.money)}</b></div>
        </div>
        ${canSleep ? '<button class="btn ghost rumah-sleep hidden" data-sleep type="button">Tidur di sini</button>' : ''}
        <button class="btn ghost rumah-quit" data-quit type="button">${HOME.quit}</button>
      </div>`;

    const stepEl = body.querySelector('[data-step]');
    const choicesEl = body.querySelector('[data-choices]');
    const lineEl = body.querySelector('[data-line]');
    const harmonyEl = body.querySelector('[data-sum-harmony]');
    const barEl = body.querySelector('[data-bar]');
    const moodEl = body.querySelector('[data-sum-mood]');

    let phase = 'greet';       // greet | eat | kids | done
    let timer = 0;
    const later = (fn) => { clearTimeout(timer); timer = setTimeout(fn, 420); };
    let tone = 'dengar';
    let eatOn = false;
    let playOn = false;
    let sleepOn = false;

    const reply = () => HOME.replies.find((r) => r.id === tone) || HOME.replies[0];

    const fx = () => {
      const r = reply();
      let h = r.harmony;
      let m = r.mood;
      let min = HOME.replyMinutes;
      let cost = 0;
      if (eatOn) { h += HOME.eat.harmony; m += HOME.eat.mood; min += HOME.eatMinutes; cost += tier.eat; }
      if (playOn) { h += HOME.play.harmony; m += HOME.play.mood; min += HOME.play.minutes; }
      return { harmony: h, mood: m, minutes: min, cost };
    };

    const renderGreet = () => {
      phase = 'greet';
      stepEl.textContent = 'Bagaimana kamu menyambutnya?';
      lineEl.className = 'rumah-line';
      lineEl.textContent = harmony < 35 ? HOME.lowLine : tier.title;
      choicesEl.innerHTML = HOME.replies.map((r) => `
        <button class="rumah-choice" data-reply="${r.id}" type="button">
          <span class="rumah-choice-label">${r.label}</span>
          <span class="rumah-choice-fx">${r.harmony >= 0 ? '+' : ''}${r.harmony} kerukunan · ${r.mood >= 0 ? '+' : ''}${r.mood} mood</span>
        </button>`).join('');
      choicesEl.querySelectorAll('[data-reply]').forEach((b) => {
        b.onclick = () => pickTone(b.dataset.reply);
      });
    };

    const pickTone = (id) => {
      if (phase !== 'greet') return null;
      const r = HOME.replies.find((x) => x.id === id);
      if (!r) return null;
      tone = id;
      lineEl.textContent = r.text;
      lineEl.className = 'rumah-line mine';
      choicesEl.querySelectorAll('[data-reply]').forEach((b) => {
        b.classList.toggle('picked', b.dataset.reply === id);
      });
      if (r.harmony < 0) s.toast('Ia berbalik ke dapur.', 'bad');
      else s.toast('Ia mengangguk.', 'ok');
      later(renderEat);
      return null;
    };

    const renderEat = () => {
      phase = 'eat';
      stepEl.textContent = 'Makan malam bersama?';
      lineEl.className = 'rumah-line';
      lineEl.textContent = `Ada dua piring di meja. Satu porsi ${rupiah(tier.eat)}.`;
      choicesEl.innerHTML = `
        <button class="rumah-choice" data-eat="1" type="button">
          <span class="rumah-choice-label">Ya, makan berdua</span>
          <span class="rumah-choice-fx">+${HOME.eat.harmony} kerukunan · +${HOME.eat.mood} mood · ${rupiah(tier.eat)} · ${HOME.eatMinutes} menit</span>
        </button>
        <button class="rumah-choice" data-eat="0" type="button">
          <span class="rumah-choice-label">Tidak, aku sudah kenyang</span>
          <span class="rumah-choice-fx">tanpa biaya</span>
        </button>`;
      choicesEl.querySelectorAll('[data-eat]').forEach((b) => {
        b.onclick = () => pickEat(b.dataset.eat === '1');
      });
    };

    const pickEat = (on) => {
      if (phase !== 'eat') return null;
      if (on && state.stats.money < tier.eat) {
        s.toast('Uangmu belum cukup untuk makan malam ini.', 'bad');
        return null;
      }
      eatOn = on;
      choicesEl.querySelectorAll('[data-eat]').forEach((b) => {
        b.classList.toggle('picked', (b.dataset.eat === '1') === on);
      });
      if (on) s.toast(`Makan malam ${rupiah(tier.eat)}.`, 'ok');
      later(() => (kids.length ? renderKids() : finish()));
      return null;
    };

    const renderKids = () => {
      phase = 'kids';
      stepEl.textContent = 'Sebelum tidur, main dulu dengan anak?';
      lineEl.className = 'rumah-line';
      lineEl.textContent = kidLine;
      choicesEl.innerHTML = `
        <button class="rumah-choice" data-play="1" type="button">
          <span class="rumah-choice-label">Ya, main sebentar</span>
          <span class="rumah-choice-fx">+${HOME.play.harmony} kerukunan · +${HOME.play.mood} mood · ${HOME.play.minutes} menit</span>
        </button>
        <button class="rumah-choice" data-play="0" type="button">
          <span class="rumah-choice-label">Tidak, biar mereka tidur</span>
          <span class="rumah-choice-fx">tanpa tambahan</span>
        </button>`;
      choicesEl.querySelectorAll('[data-play]').forEach((b) => {
        b.onclick = () => pickPlay(b.dataset.play === '1');
      });
    };

    const pickPlay = (on) => {
      if (phase !== 'kids') return null;
      playOn = on;
      choicesEl.querySelectorAll('[data-play]').forEach((b) => {
        b.classList.toggle('picked', (b.dataset.play === '1') === on);
      });
      if (on) s.toast('Anak-anak tidak mau tidur sesudahnya.', 'ok');
      later(finish);
      return null;
    };

    const finish = () => {
      if (phase === 'done' || s.closed) return;
      phase = 'done';
      const f = fx();
      const nextHarmony = Math.max(0, Math.min(100, harmony + f.harmony));
      harmonyEl.textContent = String(Math.round(nextHarmony));
      if (barEl) barEl.style.width = `${Math.max(2, nextHarmony)}%`;
      if (moodEl) moodEl.textContent = String(Math.round(state.stats.mood + f.mood));

      const card = document.createElement('div');
      card.className = 'rumah-done' + (f.harmony >= 0 ? ' ok' : '');
      card.innerHTML = `
        <div class="fish-card-emoji">${f.harmony >= 8 ? '🏡' : f.harmony >= 0 ? '🍚' : '🥲'}</div>
        <div class="fish-card-title">Malam di ${tier.name}</div>
        <div class="fish-card-sub">${eatOn ? HOME.eatLine : 'Kamu tidak makan malam bersama malam ini.'}</div>
        ${kidLine ? `<div class="fish-card-sub">${kidLine}</div>` : ''}
        <div class="fish-card-sub">
          Kerukunan <b>${f.harmony >= 0 ? '+' : ''}${f.harmony}</b>${f.harmony >= 0 ? ` → ${Math.round(nextHarmony)}` : ''}
          · mood <b>${f.mood >= 0 ? '+' : ''}${f.mood}</b>
          · ${f.minutes} menit${f.cost ? ` · ${rupiah(f.cost)}` : ''}
        </div>
        <div class="fish-card-actions">
          <button class="btn primary" data-done type="button">${sleepOn ? 'Tidur' : 'Selesai'}</button>
        </div>`;
      choicesEl.innerHTML = '';
      choicesEl.appendChild(card);
      card.querySelector('[data-done]').onclick = () => done();
      stepEl.textContent = 'Malam selesai.';
      const sleepBtn = body.querySelector('[data-sleep]');
      if (sleepBtn) sleepBtn.classList.remove('hidden');
      s.setHint('Tekan Selesai untuk keluar.');
    };

    const done = () => {
      if (s.closed) return;
      game.sceneScreen = null;
      s.close(() => resolve({ tone, eat: eatOn, play: playOn, sleep: sleepOn, aborted: false }));
    };

    const abort = () => {
      if (s.closed) return;
      game.sceneScreen = null;
      s.close(() => resolve({ tone: 'lelah', eat: false, play: false, sleep: false, aborted: true }));
    };

    s.onClose = abort;
    s.onCleanup(() => clearTimeout(timer));
    const quitBtn = body.querySelector('[data-quit]');
    if (quitBtn) quitBtn.onclick = () => (phase === 'done' ? done() : abort());
    const sleepBtn = body.querySelector('[data-sleep]');
    if (sleepBtn) {
      sleepBtn.onclick = () => {
        if (phase !== 'done') return s.toast('Selesaikan dulu malam ini.', 'bad');
        sleepOn = true;
        return done();
      };
    }

    const onKey = (e) => {
      if (e.code === 'Escape') return;
      if (phase === 'done') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
          e.preventDefault();
          done();
        }
        return;
      }
      const n = Number(e.key);
      if (!Number.isInteger(n) || n < 1) return;
      if (phase === 'greet' && n <= HOME.replies.length) {
        e.preventDefault();
        pickTone(HOME.replies[n - 1].id);
      } else if (phase === 'eat') {
        e.preventDefault();
        pickEat(n === 1);
      } else if (phase === 'kids') {
        e.preventDefault();
        pickPlay(n === 1);
      }
    };
    window.addEventListener('keydown', onKey);
    s.onCleanup(() => window.removeEventListener('keydown', onKey));

    /** Untuk uji jsdom: keadaan adegan saat ini. */
    s.rumahProbe = () => ({ phase, tone, eat: eatOn, play: playOn, sleep: sleepOn, fy: fx, pickTone, pickEat, pickPlay, finish });

    renderGreet();
  });
}
