/**
 * pasarmalam.js — pasar malam bulanan di alun-alun (gelombang E).
 *
 * Satu malam tiap 30 hari (hari ke-25, 17.00–23.00). Karcis masuk, tiga stan
 * mini, dan jajanan. Semua hadiah dihitung `state.playMarket()`; layar ini
 * hanya mengumpulkan skor 0..1 dari tiga permainan kecil:
 *
 *   cincin  — penanda bergerak, tekan saat di tengah
 *   tambang — ketuk secepatnya dalam 5 detik
 *   kartu   — ingat posisi hati di antara tiga kartu
 *
 * Skor 0,6 = menang, 0,95 = jackpot (lihat `PASAR.prizes`).
 */
import { PASAR } from './data.js';
import { openScene, paintMarketScene, jam } from './sceneShell.js';

const rp = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`;

/**
 * @param {import('./game.js').Game} game
 * @returns {Promise<{played:string[], aborted:boolean}>}
 */
export function openPasarMalam(game) {
  const state = game.state;
  const ui = game.ui;
  const played = new Set();

  return new Promise((resolve) => {
    const s = openScene(ui, {
      icon: '🎪',
      title: 'Pasar Malam',
      place: 'Alun-Alun Saranjana',
      tone: 'pasar',
      clock: jam(state.hourFloat),
      hint: 'Pilih stan. Tiap stan sekali per malam.',
      feet: `Dompet <b>${rp(state.stats.money)}</b> · mood ${Math.round(state.stats.mood)}`,
    });
    game.sceneScreen = s;
    s.paint(({ ctx, w, h, t }) => paintMarketScene(ctx, { w, h, t, hour: state.hourFloat }));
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

    /* --------------------------- menu utama --------------------------- */
    const renderMenu = () => {
      stopTicker();
      const ticket = state.marketDone() ? 1 : 0;
      card.innerHTML = `
        ${head('🎪', 'Pasar Malam', 'Alun-Alun')}
        <div class="ev-text">Lampu tumblr digantung dari pohon ke pohon, bianglala berputar pelan, dan bau gorengan menutup seluruh alun-alun. Karcis masuk ${rp(PASAR.ticket)}.</div>
        <div class="debt-box">
          <div><span>Karcis</span><b>${state.marketDone() ? 'sudah' : rp(PASAR.ticket)}</b></div>
          <div><span>Stan dimainkan</span><b>${played.size}/${PASAR.stalls.length}</b></div>
          <div><span>Hadiah utama</span><b>${rp(PASAR.prizes.jackpot)}</b></div>
        </div>
        <div class="stall-grid">
          ${PASAR.stalls.map((st) => `
            <div class="stall-card${played.has(st.id) ? ' done' : ''}">
              <span class="stall-icon">${st.icon}</span>
              <div class="stall-body">
                <b>${st.name}</b>
                <span class="dim">${st.note}</span>
                <span class="stall-cost">${rp(st.cost)}</span>
              </div>
              <button class="btn small" data-stall="${st.id}" type="button"
                ${played.has(st.id) ? 'disabled' : ''}>${played.has(st.id) ? 'Selesai' : 'Main'}</button>
            </div>`).join('')}
        </div>
        <div class="ev-choices">
          <button class="btn small" data-food type="button">🍢 Jajan gorengan (${rp(PASAR.food.price)})</button>
          <button class="btn primary" data-leave type="button">Pulang dari pasar</button>
        </div>
        <div class="ev-result" data-result hidden></div>`;
      card.querySelectorAll('[data-stall]').forEach((b) => {
        b.onclick = () => startStall(b.dataset.stall);
      });
      const food = card.querySelector('[data-food]');
      if (food) food.onclick = () => eat();
      const leave = card.querySelector('[data-leave]');
      if (leave) leave.onclick = () => finish();
      s.setHint('Pilih stan. Tiap stan sekali per malam.');
    };

    const eat = () => {
      if (!state.spend(PASAR.food.price)) { s.toast('Uangmu tidak cukup untuk gorengan.', 'bad'); return; }
      state.changeStat('mood', PASAR.food.mood);
      state.changeStat('energy', PASAR.food.energy);
      state.pushNote(`Jajan pasar malam: ${rp(PASAR.food.price)}.`);
      s.toast('Gorengan hangat. Mood naik.', 'ok');
      s.setFeet(`Dompet <b>${rp(state.stats.money)}</b> · mood ${Math.round(state.stats.mood)}`);
    };

    /* ------------------------- permainan mini ------------------------- */
    const startStall = (id) => {
      const stall = PASAR.stalls.find((x) => x.id === id);
      if (!stall || played.has(id)) return;
      if (state.marketDone()) { s.toast('Pasar malam hari ini sudah tutup untukmu.', 'bad'); return; }
      if (!state.buyTicket().ok) { s.toast(`Karcis ${rp(PASAR.ticket)} belum dibayar.`, 'bad'); return; }
      if (!state.spend(stall.cost)) { s.toast(`Stan ini butuh ${rp(stall.cost)}.`, 'bad'); return; }
      s.setFeet(`Dompet <b>${rp(state.stats.money)}</b> · ${stall.name}`);
      if (id === 'cincin') gameCincin(stall);
      else if (id === 'tambang') gameTambang(stall);
      else gameKartu(stall);
    };

    const settle = (stall, score) => {
      stopTicker();
      const r = state.playMarket(stall.id, score);
      played.add(stall.id);
      s.setFeet(`Dompet <b>${rp(state.stats.money)}</b> · mood ${Math.round(state.stats.mood)}`);
      card.innerHTML = `
        ${head(stall.icon, stall.name, 'Alun-Alun')}
        <div class="ev-text">${r.jackpot
          ? 'Penjaga stan berteriak, mengangkat tanganmu. Orang-orang menoleh.'
          : r.win ? 'Kamu menang. Hadiahnya diserahkan sambil tertawa.'
            : 'Belum beruntung. Penjaga stan tersenyum kecil dan merapikan meja.'}</div>
        <div class="debt-box">
          <div><span>Skor</span><b>${Math.round(score * 100)}%</b></div>
          <div><span>Hadiah</span><b>${rp(r.prize)}</b></div>
        </div>
        <div class="ev-choices">
          <button class="btn" data-back type="button">Kembali ke pasar</button>
        </div>`;
      const back = card.querySelector('[data-back]');
      if (back) back.onclick = () => renderMenu();
      s.toast(r.jackpot ? `Jackpot! ${rp(r.prize)}` : r.win ? `Menang ${rp(r.prize)}` : `Hiburan: ${rp(r.prize)}`, r.win ? 'ok' : '');
    };

    /* lempar cincin: penanda bolak-balik */
    const gameCincin = (stall) => {
      let phase = 0;          // 0..1 posisi penanda
      let dir = 1;
      let throws = 0;
      let total = 0;
      const throwsMax = 3;
      card.innerHTML = `
        ${head(stall.icon, stall.name, 'Alun-Alun')}
        <div class="ev-text">Tiga lemparan. Tekan saat penanda di tengah pita.</div>
        <div class="mini-wrap">
          <div class="mini-track"><div class="mini-zone"></div><div class="mini-marker" data-marker></div></div>
          <div class="mini-meta"><span data-throw>Lemparan 1/3</span><span data-last>—</span></div>
          <button class="btn primary" data-hit type="button">Lempar (Spasi)</button>
        </div>`;
      const marker = card.querySelector('[data-marker]');
      const throwEl = card.querySelector('[data-throw]');
      const lastEl = card.querySelector('[data-last]');
      ticker = setInterval(() => {
        phase += dir * 0.045;
        if (phase >= 1) { phase = 1; dir = -1; }
        if (phase <= 0) { phase = 0; dir = 1; }
        if (marker) marker.style.left = `${(phase * 100).toFixed(1)}%`;
      }, 24);

      const hit = () => {
        if (throws >= throwsMax) return null;
        const acc = Math.max(0, 1 - Math.abs(phase - 0.5) * 2);
        total += acc;
        throws += 1;
        if (lastEl) lastEl.textContent = acc >= 0.9 ? 'Tepat!' : acc >= 0.6 ? 'Masuk' : 'Meleset';
        if (throwEl) throwEl.textContent = throws < throwsMax ? `Lemparan ${throws + 1}/${throwsMax}` : 'Selesai';
        s.toast(acc >= 0.6 ? 'Cincin masuk!' : 'Cincin memantul keluar.', acc >= 0.6 ? 'ok' : '');
        if (throws >= throwsMax) {
          stopTicker();
          setTimeout(() => settle(stall, total / throwsMax), 420);
        }
        return acc;
      };
      const btn = card.querySelector('[data-hit]');
      if (btn) btn.onclick = () => hit();
      s.miniProbe = () => ({
        id: 'cincin', hit,
        get phase() { return phase; },
        get throws() { return throws; },
        get score() { return throws ? total / throwsMax : 0; },
      });
    };

    /* tarik tambang: ketuk cepat */
    const gameTambang = (stall) => {
      const need = 16;
      const ms = 5000;
      let taps = 0;
      const end = Date.now() + ms;
      card.innerHTML = `
        ${head(stall.icon, stall.name, 'Alun-Alun')}
        <div class="ev-text">Lawan menarik dari seberang. Ketuk secepatnya — 16 ketukan cukup.</div>
        <div class="mini-wrap">
          <div class="mini-bar"><i data-fill style="width:0%"></i></div>
          <div class="mini-meta"><span data-taps>0 ketukan</span><span data-clock>5,0 dtk</span></div>
          <button class="btn primary" data-tap type="button">Ketuk!</button>
        </div>`;
      const fill = card.querySelector('[data-fill]');
      const tapsEl = card.querySelector('[data-taps]');
      const clockEl = card.querySelector('[data-clock]');
      const tap = () => {
        if (Date.now() > end) return 0;
        taps += 1;
        if (tapsEl) tapsEl.textContent = `${taps} ketukan`;
        if (fill) fill.style.width = `${Math.min(100, (taps / need) * 100)}%`;
        return taps;
      };
      const btn = card.querySelector('[data-tap]');
      if (btn) btn.onclick = () => tap();
      ticker = setInterval(() => {
        const left = Math.max(0, end - Date.now());
        if (clockEl) clockEl.textContent = `${(left / 1000).toFixed(1)} dtk`;
        if (left <= 0) {
          stopTicker();
          settle(stall, Math.min(1, taps / need));
        }
      }, 90);
      s.miniProbe = () => ({
        id: 'tambang', tap,
        get taps() { return taps; },
        get score() { return Math.min(1, taps / need); },
      });
    };

    /* tebak kartu: satu hati dari tiga kartu */
    const gameKartu = (stall) => {
      const heart = Math.floor(Math.random() * 3);
      let picked = -1;
      card.innerHTML = `
        ${head(stall.icon, stall.name, 'Alun-Alun')}
        <div class="ev-text">Tiga kartu diletakkan tertutup. Satu hati. Ingat posisinya.</div>
        <div class="mini-wrap">
          <div class="mini-cards">
            ${[0, 1, 2].map((i) => `<button class="mini-card" data-card="${i}" type="button"><span>?</span></button>`).join('')}
          </div>
          <div class="mini-meta"><span data-info>Kartu diacak…</span></div>
        </div>`;
      const cards = Array.from(card.querySelectorAll('[data-card]'));
      const info = card.querySelector('[data-info]');
      // tampilkan hati sebentar, lalu tutup
      setTimeout(() => {
        cards.forEach((c, i) => {
          c.classList.add('show');
          c.querySelector('span').textContent = i === heart ? '♥' : '♦';
          c.classList.toggle('heart', i === heart);
        });
        if (info) info.textContent = 'Ingat posisinya…';
      }, 120);
      setTimeout(() => {
        cards.forEach((c) => {
          c.classList.remove('show');
          c.classList.remove('heart');
          c.querySelector('span').textContent = '?';
        });
        if (info) info.textContent = 'Pilih satu kartu.';
      }, 1500);
      const pick = (i) => {
        if (picked >= 0) return null;
        picked = i;
        cards.forEach((c, j) => {
          c.disabled = true;
          c.querySelector('span').textContent = j === heart ? '♥' : '♦';
          c.classList.add('show');
          if (j === heart) c.classList.add('heart');
        });
        const win = i === heart;
        s.toast(win ? 'Hati! Kamu menang.' : 'Bukan hati.', win ? 'ok' : 'bad');
        setTimeout(() => settle(stall, win ? 1 : 0.1), 700);
        return win;
      };
      cards.forEach((c) => { c.onclick = () => pick(+c.dataset.card); });
      s.miniProbe = () => ({
        id: 'kartu', heart, pick,
        get picked() { return picked; },
        get score() { return picked < 0 ? 0 : picked === heart ? 1 : 0.1; },
      });
    };

    /* ---------------------------- keluar ---------------------------- */
    const finish = () => {
      if (s.closed) return;
      stopTicker();
      state.leaveMarket();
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
      if (!probe) {
        if (e.code === 'Escape') return;
        return;
      }
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (probe.id === 'cincin') probe.hit();
        else if (probe.id === 'tambang') probe.tap();
      }
    };
    window.addEventListener('keydown', onKey);
    s.onCleanup(() => window.removeEventListener('keydown', onKey));

    /** Untuk uji jsdom: menu, main stan, dan probe mini yang sedang jalan. */
    s.pasarProbe = () => ({
      played: [...played], startStall, settle, finish, abort, renderMenu,
      mini: s.miniProbe ? s.miniProbe() : null,
    });

    renderMenu();
  });
}
