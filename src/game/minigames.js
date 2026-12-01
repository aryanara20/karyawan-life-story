/**
 * minigames.js — tiga mini-gim berbasis DOM (aman untuk layar sentuh).
 *   susunKata  → kerja kantor & susun stok gudang
 *   mancing    → timing bar di sungai / kolam
 *   masak      → urutan bahan warung
 * Setiap fungsi mengembalikan Promise<{ done, score, reward }>.
 */
import { WORD_POOL, FISH_TABLE, COOK_RECIPES } from './data.js';

const rnd = (n) => Math.floor(Math.random() * n);
export const pick = (arr) => arr[rnd(arr.length)];

function shell(ui, title, subtitle, help) {
  const root = ui.overlay(`
    <div class="mg">
      <div class="mg-head">
        <div>
          <div class="mg-title">${title}</div>
          <div class="mg-sub">${subtitle}</div>
        </div>
        <button class="mg-close" title="Keluar">✕</button>
      </div>
      <div class="mg-body"></div>
      <div class="mg-foot">${help || ''}</div>
    </div>
  `);
  return {
    root,
    body: root.querySelector('.mg-body'),
    foot: root.querySelector('.mg-foot'),
    closeBtn: root.querySelector('.mg-close'),
  };
}

/* ==========================================================================
 * 1. SUSUN KATA
 * ========================================================================== */
export function susunKata(ui, { rounds = 3, seconds = 55 } = {}) {
  return new Promise((resolve) => {
    const s = shell(ui, 'Susun Kata', 'Ketik ulang kata yang diacak. Dipakai untuk rekap & stok.', 'Tekan Enter untuk mengirim.');
    const pool = [...WORD_POOL].sort(() => Math.random() - 0.5).slice(0, rounds);
    let idx = 0;
    let correct = 0;
    let left = seconds;
    let timer = null;
    let typed = [];

    const finish = (aborted) => {
      clearInterval(timer);
      document.removeEventListener('keydown', onKey);
      ui.closeOverlay();
      resolve({ done: !aborted, score: correct, reward: 0, aborted });
    };
    s.closeBtn.onclick = () => finish(true);

    const render = () => {
      if (idx >= pool.length) return finish(false);
      const [word, hint] = pool[idx];
      const letters = word.split('').sort(() => Math.random() - 0.5);
      const answer = typed.join('');
      s.body.innerHTML = `
        <div class="mg-progress">Kata ${idx + 1} / ${pool.length} <span class="mg-time">${left}s</span></div>
        <div class="mg-hint">${hint}</div>
        <div class="mg-slots">${word.split('').map((_, i) =>
          `<span class="slot ${answer[i] ? 'filled' : ''}">${answer[i] || ''}</span>`).join('')}</div>
        <div class="mg-letters">
          ${letters.map((ch, i) => `<button class="letter" data-i="${i}" data-ch="${ch}">${ch}</button>`).join('')}
        </div>
        <div class="mg-row">
          <button class="btn ghost" id="mg-del">Hapus</button>
          <button class="btn" id="mg-send">Kirim</button>
        </div>`;
      s.body.querySelectorAll('.letter').forEach((b) => {
        b.onclick = () => {
          typed.push(b.dataset.ch);
          b.classList.add('used');
          render();
        };
      });
      const del = s.body.querySelector('#mg-del');
      const send = s.body.querySelector('#mg-send');
      if (del) del.onclick = () => { typed.pop(); render(); };
      if (send) send.onclick = submit;
    };

    const submit = () => {
      const [word] = pool[idx];
      if (typed.join('') === word) {
        correct += 1;
        ui.toast('Benar!', 'ok');
      } else {
        ui.toast(`Yang benar: ${word}`, 'bad');
      }
      typed = [];
      idx += 1;
      render();
    };

    const onKey = (e) => {
      if (!ui.isOverlayOpen()) return;
      if (e.key === 'Enter') { submit(); return; }
      if (e.key === 'Backspace') { typed.pop(); render(); return; }
      if (/^[a-zA-Z]$/.test(e.key)) { typed.push(e.key.toUpperCase()); render(); }
    };
    document.addEventListener('keydown', onKey);

    timer = setInterval(() => {
      left -= 1;
      const t = s.body.querySelector('.mg-time');
      if (t) t.textContent = `${Math.max(0, left)}s`;
      if (left <= 0) {
        ui.toast('Waktu habis.', 'bad');
        finish(true);
      }
    }, 1000);

    render();
  });
}

/* ==========================================================================
 * 2. MANCING
 * ========================================================================== */
export function mancing(ui, { casts = 3 } = {}) {
  return new Promise((resolve) => {
    const s = shell(ui, 'Memancing', 'Tekan/klik saat penanda berada di zona hijau.', 'Tiga lemparan. Sabar itu bagian dari kerja.');
    let cast = 0;
    let caught = 0;
    let raf = 0;
    let pos = 0;
    let dir = 1;
    let speed = 1.05;
    let zone = [0.42, 0.58];
    let active = true;

    const finish = (aborted) => {
      cancelAnimationFrame(raf);
      active = false;
      ui.closeOverlay();
      // tentukan hasil tangkapan
      const catches = [];
      for (let i = 0; i < caught; i++) catches.push(weightedFish());
      const total = catches.reduce((a, f) => a + f.value, 0);
      resolve({ done: !aborted, score: caught, reward: total, catches, aborted });
    };
    s.closeBtn.onclick = () => finish(true);

    const weightedFish = () => {
      const totalW = FISH_TABLE.reduce((a, f) => a + f.weight, 0);
      let r = Math.random() * totalW;
      for (const f of FISH_TABLE) {
        r -= f.weight;
        if (r <= 0) return f;
      }
      return FISH_TABLE[0];
    };

    s.body.innerHTML = `
      <div class="mg-progress">Lemparan <span id="mg-cast">1</span> / ${casts}</div>
      <div class="fish-scene">
        <div class="fish-water"><div class="zone" id="mg-zone"></div><div class="marker" id="mg-marker"></div></div>
      </div>
      <div class="mg-row"><button class="btn big" id="mg-strike">TARIK!</button></div>
      <div class="mg-log" id="mg-log"></div>`;

    const marker = s.body.querySelector('#mg-marker');
    const zoneEl = s.body.querySelector('#mg-zone');
    const log = s.body.querySelector('#mg-log');

    const setZone = () => {
      const width = 0.34 - cast * 0.06;
      const center = 0.3 + Math.random() * 0.4;
      zone = [center - width / 2, center + width / 2];
      zoneEl.style.left = (zone[0] * 100) + '%';
      zoneEl.style.width = (width * 100) + '%';
    };

    const tick = () => {
      if (!active) return;
      pos += dir * speed * 0.016;
      if (pos > 1) { pos = 1; dir = -1; }
      if (pos < 0) { pos = 0; dir = 1; }
      marker.style.left = (pos * 100) + '%';
      raf = requestAnimationFrame(tick);
    };

    const strike = () => {
      if (!active) return;
      const hit = pos >= zone[0] && pos <= zone[1];
      const f = weightedFish();
      if (hit) {
        caught += 1;
        log.innerHTML = `<div class="ok">Kena! ${f.name} menggigit.</div>` + log.innerHTML;
      } else {
        log.innerHTML = `<div class="bad">Meleset. Umpan hilang.</div>` + log.innerHTML;
      }
      cast += 1;
      if (cast >= casts) {
        finish(false);
        return;
      }
      s.body.querySelector('#mg-cast').textContent = cast + 1;
      speed += 0.12;
      setZone();
    };

    s.body.querySelector('#mg-strike').onclick = strike;
    const onKey = (e) => { if (e.code === 'Space') { e.preventDefault(); strike(); } };
    document.addEventListener('keydown', onKey);
    const origFinish = finish;
    // bungkus supaya listener dilepas
    const cleanup = () => document.removeEventListener('keydown', onKey);
    const wrapped = (aborted) => { cleanup(); origFinish(aborted); };
    s.closeBtn.onclick = () => wrapped(true);

    setZone();
    tick();
    // ganti resolve agar pembersihan jalan
    const _resolve = resolve;
    resolve = (v) => { cleanup(); _resolve(v); };
  });
}

/* ==========================================================================
 * 3. MASAK
 * ========================================================================== */
export function masak(ui, { rounds = 2 } = {}) {
  return new Promise((resolve) => {
    const s = shell(ui, 'Masak', 'Ingat urutan bahan, lalu susun ulang.', 'Bahan ditampilkan sebentar.');
    let round = 0;
    let score = 0;
    let earned = 0;
    let aborted = false;

    const finish = () => {
      document.removeEventListener('keydown', onKey);
      ui.closeOverlay();
      resolve({ done: !aborted, score, reward: earned, aborted });
    };
    const onKey = (e) => { if (e.key === 'Escape') { aborted = true; finish(); } };
    document.addEventListener('keydown', onKey);
    s.closeBtn.onclick = () => { aborted = true; finish(); };

    const ingredients = ['Bawang', 'Nasi', 'Telur', 'Kecap', 'Mie', 'Sawi', 'Ayam', 'Kunyit', 'Soun', 'Tepung', 'Pisang', 'Gula'];

    const nextRound = () => {
      if (round >= rounds) return finish();
      const recipe = COOK_RECIPES[rnd(COOK_RECIPES.length)];
      const seq = recipe.seq;
      const options = [...new Set([...seq, ...ingredients.sort(() => Math.random() - 0.5).slice(0, 6)])]
        .sort(() => Math.random() - 0.5);
      let step = 0;

      s.body.innerHTML = `
        <div class="mg-progress">Pesanan ${round + 1} / ${rounds} · ${recipe.name}</div>
        <div class="mg-memo" id="mg-memo">${seq.map((x) => `<span>${x}</span>`).join('')}</div>
        <div class="mg-slots" id="mg-slots">${seq.map(() => '<span class="slot">?</span>').join('')}</div>
        <div class="mg-letters" id="mg-options">${options.map((x) => `<button class="letter wide" data-x="${x}">${x}</button>`).join('')}</div>
        <div class="mg-row"><button class="btn ghost" id="mg-reset">Ulangi</button></div>`;

      const memo = s.body.querySelector('#mg-memo');
      const slots = s.body.querySelector('#mg-slots');
      memo.classList.add('show');

      const clearSlots = () => {
        step = 0;
        slots.innerHTML = seq.map(() => '<span class="slot">?</span>').join('');
      };

      setTimeout(() => {
        memo.classList.remove('show');
        memo.innerHTML = '<span class="dim">(urutan disembunyikan)</span>';
      }, 2200);

      s.body.querySelectorAll('#mg-options .letter').forEach((b) => {
        b.onclick = () => {
          if (step >= seq.length) return;
          const want = seq[step];
          const slot = slots.children[step];
          slot.textContent = b.dataset.x;
          if (b.dataset.x === want) {
            slot.classList.add('good');
          } else {
            slot.classList.add('bad');
            ui.toast('Bahan keliru — pesanan hangus.', 'bad');
            round += 1;
            setTimeout(nextRound, 700);
            return;
          }
          step += 1;
          if (step >= seq.length) {
            score += 1;
            earned += recipe.pay;
            ui.toast(`${recipe.name} selesai! +Rp${recipe.pay.toLocaleString('id-ID')}`, 'ok');
            round += 1;
            setTimeout(nextRound, 700);
          }
        };
      });
      const reset = s.body.querySelector('#mg-reset');
      if (reset) reset.onclick = clearSlots;
    };

    nextRound();
  });
}

/** Timer kecil untuk siklus kerja (dipakai game.js). */
export function workTyping(ui, { seconds = 26, target = 12 } = {}) {
  return new Promise((resolve) => {
    const s = shell(ui, 'Kerja', 'Klik angka 1→9 sesuai urutan untuk menyelesaikan rekap.', 'Semakin cepat, semakin tinggi performamu.');
    let hits = 0;
    let next = 1;
    let left = seconds;
    const t0 = performance.now();
    const finish = (aborted) => {
      clearInterval(timer);
      ui.closeOverlay();
      resolve({ done: !aborted, score: hits, fraction: hits / target, aborted });
    };
    s.closeBtn.onclick = () => finish(true);
    const render = () => {
      const cells = [];
      for (let i = 1; i <= target + 4; i++) {
        cells.push(`<button class="num" data-n="${i}" ${i < next ? 'disabled' : ''}>${i}</button>`);
      }
      s.body.innerHTML = `
        <div class="mg-progress">Rekap ${hits} / ${target} <span class="mg-time">${left}s</span></div>
        <div class="mg-grid">${cells.join('')}</div>`;
      s.body.querySelectorAll('.num').forEach((b) => {
        b.onclick = () => {
          if (+b.dataset.n === next) {
            hits += 1;
            next += 1;
            b.classList.add('ok');
            render();
            if (hits >= target) finish(false);
          } else {
            b.classList.add('bad');
          }
        };
      });
    };
    const timer = setInterval(() => {
      left -= 1;
      const t = s.body.querySelector('.mg-time');
      if (t) t.textContent = Math.max(0, left) + 's';
      if (left <= 0) finish(false);
    }, 1000);
    render();
  });
}
