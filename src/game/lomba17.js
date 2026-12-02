/**
 * lomba17.js — lomba 17 Agustus di alun-alun (gelombang E).
 *
 * Satu pagi tiap 30 hari (hari ke-17, 07.00–11.00). Tiga lomba kecil yang
 * berbeda cara mainnya, hadiah & peringkat dihitung `state.playLomba()`:
 *
 *   karung  — ketuk secepatnya selama 5 detik
 *   pinang  — tekan saat penanda di puncak ayunan (4 tarikan)
 *   kerupuk — tahan, lepas tepat di tengah
 *
 * Skor 0,85 = juara 1, 0,62 = juara 2, 0,38 = juara 3.
 */
import { LOMBA } from './data.js';
import { openScene, paintLombaScene, jam } from './sceneShell.js';

const rp = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`;
const RANK_LABEL = ['', 'Juara 1', 'Juara 2', 'Juara 3', 'Belum beruntung'];

/**
 * @param {import('./game.js').Game} game
 * @returns {Promise<{played:string[], aborted:boolean}>}
 */
export function openLomba17(game) {
  const state = game.state;
  const ui = game.ui;
  const played = new Set();

  return new Promise((resolve) => {
    const s = openScene(ui, {
      icon: '🇮🇩',
      title: 'Lomba 17-an',
      place: 'Lapangan Alun-Alun',
      tone: 'lomba',
      clock: jam(state.hourFloat),
      hint: 'Pilih lomba. Tiga-tiganya boleh dicoba.',
      feet: `Dompet <b>${rp(state.stats.money)}</b> · reputasi ${Math.round(state.stats.reputation)}`,
    });
    game.sceneScreen = s;
    s.paint(({ ctx, w, h, t }) => paintLombaScene(ctx, { w, h, t, hour: state.hourFloat }));
    s.start();

    const body = s.body;
    const card = document.createElement('div');
    card.className = 'ev-card';
    body.appendChild(card);

    let ticker = 0;
    const stopTicker = () => { if (ticker) { clearInterval(ticker); ticker = 0; } };
    s.onCleanup(stopTicker);

    const head = (icon, title, place) => `
      <div class="ev-head">
        <span class="ev-icon">${icon}</span>
        <div>
          <div class="ev-title">${title}</div>
          <div class="ev-place">${place} · ${jam(state.hourFloat)}</div>
        </div>
      </div>`;

    const renderMenu = () => {
      stopTicker();
      s.miniProbe = null;
      card.innerHTML = `
        ${head('🇮🇩', 'Lomba 17-an', 'Lapangan Alun-Alun')}
        <div class="ev-text">Bendera merah putih dipasang dari pohon ke pohon. Pak RT sudah memegang pengeras suara, dan anak-anak berebut barisan depan.</div>
        <div class="debt-box">
          <div><span>Lomba diikuti</span><b>${played.size}/${LOMBA.games.length}</b></div>
          <div><span>Hadiah juara 1</span><b>${rp(LOMBA.prizes.first)}</b></div>
          <div><span>Reputasi juara 1</span><b>+${LOMBA.prizes.rep}</b></div>
        </div>
        <div class="stall-grid">
          ${LOMBA.games.map((g) => `
            <div class="stall-card${played.has(g.id) ? ' done' : ''}">
              <span class="stall-icon">${g.icon}</span>
              <div class="stall-body">
                <b>${g.name}</b>
                <span class="dim">${g.note}</span>
              </div>
              <button class="btn small" data-game="${g.id}" type="button"
                ${played.has(g.id) ? 'disabled' : ''}>${played.has(g.id) ? 'Selesai' : 'Ikut'}</button>
            </div>`).join('')}
        </div>
        <div class="ev-choices">
          <button class="btn primary" data-leave type="button">Selesai, pulang</button>
        </div>`;
      card.querySelectorAll('[data-game]').forEach((b) => {
        b.onclick = () => startGame(b.dataset.game);
      });
      const leave = card.querySelector('[data-leave]');
      if (leave) leave.onclick = () => finish();
      s.setHint('Pilih lomba. Tiga-tiganya boleh dicoba.');
    };

    const startGame = (id) => {
      const g = LOMBA.games.find((x) => x.id === id);
      if (!g || played.has(id)) return;
      s.setFeet(`Lomba: ${g.name}`);
      if (id === 'karung') gKarung(g);
      else if (id === 'pinang') gPinang(g);
      else gKerupuk(g);
    };

    const settle = (g, score) => {
      stopTicker();
      s.miniProbe = null;
      const r = state.playLomba(g.id, score);
      played.add(g.id);
      s.setFeet(`Dompet <b>${rp(state.stats.money)}</b> · reputasi ${Math.round(state.stats.reputation)} · mood ${Math.round(state.stats.mood)}`);
      card.innerHTML = `
        ${head(g.icon, g.name, 'Lapangan')}
        <div class="ev-text">${r.rank === 1
          ? 'Garis finis, tepuk tangan, dan namamu disebut lewat pengeras suara.'
          : r.rank === 2 ? 'Kamu nyaris. Juara dua tetap dapat hadiah.'
            : r.rank === 3 ? 'Juara tiga. Cukup untuk membuatmu tersenyum.'
              : 'Kamu jatuh, tertawa, dan tetap ikut sampai selesai.'}</div>
        <div class="debt-box">
          <div><span>Skor</span><b>${Math.round(score * 100)}%</b></div>
          <div><span>Hasil</span><b>${RANK_LABEL[r.rank]}</b></div>
          <div><span>Hadiah</span><b>${r.prize ? rp(r.prize) : '—'}</b></div>
        </div>
        <div class="ev-choices">
          <button class="btn" data-back type="button">Kembali ke lapangan</button>
        </div>`;
      const back = card.querySelector('[data-back]');
      if (back) back.onclick = () => renderMenu();
      s.toast(`${RANK_LABEL[r.rank]}${r.prize ? ` · ${rp(r.prize)}` : ''}`, r.rank <= 3 ? 'ok' : '');
    };

    /* balap karung: ketuk cepat 5 detik */
    const gKarung = (g) => {
      const need = 20;
      const ms = 5000;
      let taps = 0;
      const end = Date.now() + ms;
      card.innerHTML = `
        ${head(g.icon, g.name, 'Lapangan')}
        <div class="ev-text">Karung dipegang sampai pinggang. Ketuk secepatnya — jangan tersandung.</div>
        <div class="mini-wrap">
          <div class="mini-bar"><i data-fill style="width:0%"></i></div>
          <div class="mini-meta"><span data-taps>0 lompatan</span><span data-clock>5,0 dtk</span></div>
          <button class="btn primary" data-tap type="button">Lompat!</button>
        </div>`;
      const fill = card.querySelector('[data-fill]');
      const tapsEl = card.querySelector('[data-taps]');
      const clockEl = card.querySelector('[data-clock]');
      const tap = () => {
        if (Date.now() > end) return 0;
        taps += 1;
        if (tapsEl) tapsEl.textContent = `${taps} lompatan`;
        if (fill) fill.style.width = `${Math.min(100, (taps / need) * 100)}%`;
        return taps;
      };
      const btn = card.querySelector('[data-tap]');
      if (btn) btn.onclick = () => tap();
      ticker = setInterval(() => {
        const left = Math.max(0, end - Date.now());
        if (clockEl) clockEl.textContent = `${(left / 1000).toFixed(1)} dtk`;
        if (left <= 0) settle(g, Math.min(1, taps / need));
      }, 90);
      s.miniProbe = () => ({
        id: 'karung', tap,
        get taps() { return taps; },
        get score() { return Math.min(1, taps / need); },
      });
    };

    /* panjat pinang: empat tarikan berjangka */
    const gPinang = (g) => {
      const rounds = 4;
      let round = 0;
      let hits = 0;
      let phase = 0;
      let dir = 1;
      card.innerHTML = `
        ${head(g.icon, g.name, 'Lapangan')}
        <div class="ev-text">Empat tarikan. Tekan saat penanda di puncak ayunan.</div>
        <div class="mini-wrap">
          <div class="mini-track tall"><div class="mini-zone narrow"></div><div class="mini-marker" data-marker></div></div>
          <div class="mini-meta"><span data-round>Tarikan 1/4</span><span data-last>—</span></div>
          <button class="btn primary" data-hit type="button">Tarik (Spasi)</button>
        </div>`;
      const marker = card.querySelector('[data-marker]');
      const roundEl = card.querySelector('[data-round]');
      const lastEl = card.querySelector('[data-last]');
      ticker = setInterval(() => {
        phase += dir * 0.06;
        if (phase >= 1) { phase = 1; dir = -1; }
        if (phase <= 0) { phase = 0; dir = 1; }
        if (marker) marker.style.top = `${(phase * 100).toFixed(1)}%`;
      }, 22);
      const hit = () => {
        if (round >= rounds) return null;
        const acc = Math.max(0, 1 - Math.abs(phase - 0.5) * 3.2);
        if (acc >= 0.55) hits += 1;
        round += 1;
        if (lastEl) lastEl.textContent = acc >= 0.55 ? 'Pegangan kuat' : 'Tergelincir';
        if (roundEl) roundEl.textContent = round < rounds ? `Tarikan ${round + 1}/${rounds}` : 'Selesai';
        s.toast(acc >= 0.55 ? 'Naik satu tarikan!' : 'Tanganmu meleset.', acc >= 0.55 ? 'ok' : '');
        if (round >= rounds) {
          stopTicker();
          setTimeout(() => settle(g, hits / rounds), 420);
        }
        return acc;
      };
      const btn = card.querySelector('[data-hit]');
      if (btn) btn.onclick = () => hit();
      s.miniProbe = () => ({
        id: 'pinang', hit,
        get phase() { return phase; },
        get round() { return round; },
        get hits() { return hits; },
        get score() { return hits / rounds; },
      });
    };

    /* makan kerupuk: tahan lalu lepas di tengah */
    const gKerupuk = (g) => {
      const target = 1.2;
      let held = 0;
      let started = false;
      let finished = false;
      card.innerHTML = `
        ${head(g.icon, g.name, 'Lapangan')}
        <div class="ev-text">Kerupuk digantung. Tahan tombol, lalu lepas saat penanda di tengah — terlalu cepat sama lucunya dengan terlalu lama.</div>
        <div class="mini-wrap">
          <div class="mini-bar"><i data-fill style="width:0%"></i></div>
          <div class="mini-meta"><span data-held>0,00 dtk</span><span data-info>Tekan & tahan</span></div>
          <button class="btn primary" data-hold type="button">Tahan (Spasi)</button>
        </div>`;
      const fill = card.querySelector('[data-fill]');
      const heldEl = card.querySelector('[data-held]');
      const info = card.querySelector('[data-info]');
      const tick = () => {
        if (!started || finished) return;
        held += 0.05;
        if (heldEl) heldEl.textContent = `${held.toFixed(2)} dtk`;
        if (fill) fill.style.width = `${Math.min(100, (held / (target * 2)) * 100)}%`;
        if (held > target * 2) release();
      };
      ticker = setInterval(tick, 50);
      const start = () => {
        if (finished || started) return;
        started = true;
        if (info) info.textContent = 'Tahan…';
        s.toast('Tahan terus…', '');
      };
      const release = () => {
        if (!started || finished) return null;
        finished = true;
        stopTicker();
        const acc = Math.max(0, 1 - Math.abs(held - target) / target);
        if (info) info.textContent = acc >= 0.7 ? 'Pas!' : 'Kurang tepat';
        setTimeout(() => settle(g, acc), 400);
        return acc;
      };
      const btn = card.querySelector('[data-hold]');
      if (btn) {
        btn.onpointerdown = (e) => { e.preventDefault(); start(); };
        btn.onpointerup = () => release();
        btn.onclick = () => { if (!started) start(); else release(); };
      }
      s.miniProbe = () => ({
        id: 'kerupuk', start, release,
        get held() { return held; },
        get score() { return finished ? Math.max(0, 1 - Math.abs(held - target) / target) : 0; },
      });
    };

    const finish = () => {
      if (s.closed) return;
      stopTicker();
      state.finishLomba();
      game.sceneScreen = null;
      s.close(() => resolve({ played: [...played], aborted: false }));
    };
    const abort = () => {
      if (s.closed) return;
      stopTicker();
      game.sceneScreen = null;
      s.close(() => resolve({ played: [...played], aborted: true }));
    };
    s.onClose = abort;

    const onKey = (e) => {
      const probe = s.miniProbe && s.miniProbe();
      if (!probe) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (probe.id === 'karung') probe.tap();
        else if (probe.id === 'pinang') probe.hit();
        else if (probe.id === 'kerupuk') probe.start();
      }
    };
    window.addEventListener('keydown', onKey);
    s.onCleanup(() => window.removeEventListener('keydown', onKey));

    /** Untuk uji jsdom. */
    s.lombaProbe = () => ({
      played: [...played], startGame, settle, finish, abort, renderMenu,
      mini: s.miniProbe ? s.miniProbe() : null,
    });

    renderMenu();
  });
}
