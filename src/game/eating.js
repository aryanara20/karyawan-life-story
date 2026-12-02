/**
 * eating.js — adegan makan di warung, "layar" penuh seperti desktop kantor.
 *
 * Alur (sesuai permintaan desain):
 *   1. Layar berganti jadi meja warung; piring berisi makanan ada di depan kita.
 *   2. Mini-gim: **geser jari/kursor di atas piring** — tiap suapan yang
 *      tersapu hilang dengan animasi (mengecil + remah berhamburan).
 *   3. Kalau piring sudah licin, baru muncul tombol **Bayar**.
 *   4. Satu kali makan = 20 menit game, dipotong saat membayar.
 *
 * Kalau uang tidak cukup, pemain boleh "akui ke Selly": makanan tetap masuk
 * perut tapi reputasi turun dan pemilik warung mencatatnya.
 */
import { MEAL_MENU } from './data.js';
import { openScene, paintWarungScene, jam } from './sceneShell.js';

const rupiah = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`;

/** Posisi 8 suapan di atas piring (persen dari kotak piring). */
const PLACES = [
  [36, 34], [56, 30], [68, 46], [44, 50],
  [30, 60], [56, 62], [70, 68], [46, 74],
];

export function openEating(game, mealIn = MEAL_MENU[0]) {
  const state = game.state;
  const ui = game.ui;
  const meal = mealIn || MEAL_MENU[0];
  const plate = (meal.plate || ['🍚', '🍚', '🍗', '🥬', '🌶️', '🍢', '🥚', '🥒']).slice(0, meal.bites || 8);

  return new Promise((resolve) => {
    const s = openScene(ui, {
      icon: '🍜',
      title: 'Makan',
      place: 'Warung Selly',
      tone: 'warung',
      clock: jam(state.hourFloat),
      hint: 'Geser jari atau kursor di atas piring untuk menyuap.',
      feet: `Sekali makan: <b>${meal.minutes} menit</b>`,
    });
    game.sceneScreen = s;
    s.paint(({ ctx, w, h, t }) => paintWarungScene(ctx, { w, h, t, hour: state.hourFloat }));
    s.start();

    s.body.innerHTML = `
      <div class="meal-scene">
        <div class="meal-tableline"></div>
        <div class="meal-plate" data-plate>
          <div class="meal-rim"></div>
          ${plate.map((em, i) => {
    const [x, y] = PLACES[i % PLACES.length];
    const rot = ((i * 47) % 40) - 20;
    return `<span class="meal-bite" data-bite="${i}" style="--x:${x}%;--y:${y}%;--r:${rot}deg">${em}</span>`;
  }).join('')}
          <div class="meal-clean" data-clean>Piring licin ✨</div>
        </div>
        <div class="meal-spoon" data-spoon>🥄</div>
        <div class="meal-tip" data-tip>Geser di atas piring — 8 suapan.</div>
      </div>

      <div class="meal-side">
        <div class="meal-name">${meal.name}</div>
        <div class="meal-blurb">${meal.blurb}</div>
        <div class="meal-progress">
          <span class="meal-count" data-count>0</span><span class="meal-count-of">/${plate.length} suapan</span>
        </div>
        <div class="meal-bar"><i data-bar></i></div>
        <div class="meal-stats">
          <div><span>Energi</span><b>+${meal.energy}</b></div>
          <div><span>Mood</span><b>+${meal.mood}</b></div>
          <div><span>Harga</span><b>${rupiah(meal.price)}</b></div>
          <div><span>Waktu</span><b>${meal.minutes} mnt</b></div>
        </div>
        <div class="meal-note" data-note>Makan dulu, bayar belakangan.</div>
        <button class="btn primary meal-pay" data-pay disabled>Bayar ${rupiah(meal.price)}</button>
        <button class="btn ghost meal-owe" data-owe hidden>Uang kurang — akui ke Selly</button>
      </div>`;

    const plateEl = s.body.querySelector('[data-plate]');
    const bites = [...s.body.querySelectorAll('[data-bite]')];
    const countEl = s.body.querySelector('[data-count]');
    const barEl = s.body.querySelector('[data-bar]');
    const noteEl = s.body.querySelector('[data-note]');
    const payBtn = s.body.querySelector('[data-pay]');
    const oweBtn = s.body.querySelector('[data-owe]');
    const cleanEl = s.body.querySelector('[data-clean]');
    const spoonEl = s.body.querySelector('[data-spoon]');
    const tipEl = s.body.querySelector('[data-tip]');

    let eaten = 0;
    let dragging = false;
    let done = false;

    const refresh = () => {
      countEl.textContent = String(eaten);
      barEl.style.width = `${(eaten / bites.length) * 100}%`;
      const full = eaten >= bites.length;
      if (full) {
        plateEl.classList.add('clean');
        cleanEl.classList.add('on');
        tipEl.textContent = 'Piring licin. Sekarang bayar ke Selly.';
        const enough = state.stats.money >= meal.price;
        payBtn.disabled = !enough;
        if (enough) {
          noteEl.textContent = 'Sudah kenyang. Bayar dulu sebelum pergi.';
          oweBtn.hidden = true;
        } else {
          noteEl.textContent = `Uangmu ${rupiah(state.stats.money)} — belum cukup.`;
          oweBtn.hidden = false;
        }
      }
    };

    const crumb = (el) => {
      const box = plateEl.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2 - box.left;
      const cy = r.top + r.height / 2 - box.top;
      for (let i = 0; i < 4; i++) {
        const c = document.createElement('span');
        c.className = 'meal-crumb';
        const ang = Math.random() * Math.PI * 2;
        const dist = 14 + Math.random() * 26;
        c.style.left = `${cx}px`;
        c.style.top = `${cy}px`;
        c.style.setProperty('--dx', `${Math.cos(ang) * dist}px`);
        c.style.setProperty('--dy', `${Math.sin(ang) * dist - 8}px`);
        plateEl.appendChild(c);
        setTimeout(() => c.remove(), 620);
      }
    };

    const eat = (el) => {
      if (!el || el.classList.contains('gone') || done) return;
      el.classList.add('gone');
      eaten += 1;
      crumb(el);
      refresh();
      if (eaten >= bites.length) {
        s.toast('Piring bersih!', 'ok');
        s.setHint('Sekarang bayar ke Selly.');
      }
    };

    const eatAt = (clientX, clientY) => {
      let hit = null;
      for (const el of bites) {
        if (el.classList.contains('gone')) continue;
        const r = el.getBoundingClientRect();
        if (clientX >= r.left - 6 && clientX <= r.right + 6 &&
            clientY >= r.top - 6 && clientY <= r.bottom + 6) { hit = el; break; }
      }
      if (hit) eat(hit);
    };

    /* ---------------------------- interaksi ---------------------------- */

    const moveSpoon = (e) => {
      const box = plateEl.getBoundingClientRect();
      const x = e.clientX - box.left;
      const y = e.clientY - box.top;
      spoonEl.style.transform = `translate(${x}px, ${y}px) rotate(-18deg)`;
      spoonEl.classList.add('on');
    };

    plateEl.addEventListener('pointerdown', (e) => {
      dragging = true;
      if (plateEl.setPointerCapture && e.pointerId !== undefined) {
        try { plateEl.setPointerCapture(e.pointerId); } catch (err) { /* abaikan */ }
      }
      moveSpoon(e);
      eatAt(e.clientX, e.clientY);
    });
    plateEl.addEventListener('pointermove', (e) => {
      moveSpoon(e);
      if (dragging) eatAt(e.clientX, e.clientY);
    });
    const stopDrag = () => { dragging = false; };
    plateEl.addEventListener('pointerup', stopDrag);
    plateEl.addEventListener('pointercancel', stopDrag);
    plateEl.addEventListener('pointerleave', () => {
      stopDrag();
      spoonEl.classList.remove('on');
    });

    // layar sentuh: pointerenter pada suapan juga mengambilnya
    bites.forEach((el) => {
      el.addEventListener('pointerenter', () => { if (dragging) eat(el); });
      el.addEventListener('pointerdown', () => eat(el));
    });

    // papan tombol: spasi/enter menyuap satu per satu (aksesibilitas)
    const onKey = (e) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        const next = bites.find((b) => !b.classList.contains('gone'));
        if (next) eat(next);
      }
    };
    window.addEventListener('keydown', onKey);
    s.onCleanup(() => window.removeEventListener('keydown', onKey));

    /* ------------------------------ bayar ------------------------------ */

    const finish = ({ paid }) => {
      if (done) return;
      done = true;
      game.sceneScreen = null;
      s.close(() => resolve({ paid, eaten, price: meal.price, meal }));
    };

    payBtn.onclick = () => {
      if (done) return;
      if (eaten < bites.length) {
        noteEl.textContent = 'Habiskan dulu makanannya.';
        return;
      }
      const ok = game.payMeal ? game.payMeal(meal) : false;
      if (!ok) {
        noteEl.textContent = `Uangmu ${rupiah(state.stats.money)} — belum cukup.`;
        oweBtn.hidden = false;
        return;
      }
      finish({ paid: true });
    };

    oweBtn.onclick = () => finish({ paid: false });

    s.onClose = () => {
      if (done) return;
      // ditutup paksa: kalau piring sudah habis, dihitung makan tak dibayar
      finish({ paid: false });
    };

    refresh();
  });
}
