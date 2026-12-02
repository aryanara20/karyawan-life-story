/**
 * akses.js — aksesibilitas (gelombang E).
 *
 * Preferensi disimpan di `state.flags.a11y` dan diterapkan sebagai kelas di
 * `<html>`; CSS yang bekerja, bukan kanvas. Empat sakelar:
 *
 *   text     — 1 / 1,15 / 1,3 (zoom UI, bukan zoom 3D)
 *   contrast — kontras tinggi (garis hitam, latar solid)
 *   motion   — kurangi getar/animasi (`prefers-reduced-motion` ikut dihormati)
 *   bigtouch — target sentuh minimal 44 px
 *
 * Selain panel, modul ini juga menambahkan `aria-live` pada toast supaya
 * pembaca layar membacakan uang/mood yang berubah.
 */
import { A11Y } from './data.js';

/** Terapkan preferensi ke `<html>`; aman dipanggil di Node (tidak ada DOM). */
export function applyA11y(state) {
  if (typeof document === 'undefined' || !document.documentElement) return null;
  const a = state && state.a11y ? state.a11y : A11Y.defaults;
  const html = document.documentElement;
  html.style.setProperty('--ui-scale', String(a.text || 1));
  html.classList.toggle('a11y-contrast', !!a.contrast);
  html.classList.toggle('a11y-nomotion', !!a.motion);
  html.classList.toggle('a11y-bigtouch', !!a.bigtouch);
  return a;
}

/** Preferensi sistem sebagai nilai awal (sekali, saat boot). */
export function systemMotionPref() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) {
    return false;
  }
}

/**
 * Panel aksesibilitas. Semua tombol menulis lewat `state.setA11y()` lalu
 * memanggil ulang panel ini, jadi tidak ada status ganda di DOM.
 * @param {import('./game.js').Game} game
 */
export function openAkses(game) {
  const state = game.state;
  const ui = game.ui;

  const render = () => {
    const a = state.a11y;
    const scaleLabel = (A11Y.scales.find((x) => Math.abs(x.v - a.text) < 0.001) || A11Y.scales[0]).label;
    const body = ui.panel('Aksesibilitas', `
      <div class="menu-list">
        <div class="menu-row">
          <span>Ukuran teks antarmuka</span>
          <span class="speed-btns">
            ${A11Y.scales.map((sc) => `<button class="btn small${Math.abs(sc.v - a.text) < 0.001 ? ' primary' : ''}"
              data-scale="${sc.v}" type="button">${sc.label}</button>`).join('')}
          </span>
        </div>
        <button class="btn" data-toggle="contrast" type="button" aria-pressed="${a.contrast ? 'true' : 'false'}">
          Kontras tinggi: <b>${a.contrast ? 'nyala' : 'mati'}</b></button>
        <button class="btn" data-toggle="motion" type="button" aria-pressed="${a.motion ? 'true' : 'false'}">
          Kurangi gerak: <b>${a.motion ? 'nyala' : 'mati'}</b></button>
        <button class="btn" data-toggle="bigtouch" type="button" aria-pressed="${a.bigtouch ? 'true' : 'false'}">
          Tombol besar (44 px): <b>${a.bigtouch ? 'nyala' : 'mati'}</b></button>
      </div>
      <div class="dim" style="margin-top:12px">
        Teks sekarang: <b>${scaleLabel}</b>. Preferensi disimpan bersama simpanan dan langsung berlaku.
        Pemain dengan “kurangi gerak” di sistemnya otomatis mendapat sakelar ini menyala.
      </div>
      <div class="dim" style="margin-top:8px">
        Semua aksi juga bisa lewat papan tombol: <b>E/Enter</b> interaksi, <b>1–3</b> pilihan,
        <b>Esc</b> menutup, <b>Tab</b> berpindah tombol (fokus diberi garis biru).
      </div>
      <div class="panel-foot"><span class="dim">Kartu & panel memakai satu variabel: <code>--ui-scale</code>.</span></div>`);
    body.querySelectorAll('[data-scale]').forEach((b) => {
      b.onclick = () => {
        state.setA11y('text', Number(b.dataset.scale));
        applyA11y(state);
        ui.toast(`Ukuran teks: ${A11Y.scales.find((x) => Math.abs(x.v - Number(b.dataset.scale)) < 0.001).label}`, 'ok');
        render();
      };
    });
    body.querySelectorAll('[data-toggle]').forEach((b) => {
      b.onclick = () => {
        const key = b.dataset.toggle;
        state.setA11y(key, !state.a11y[key]);
        applyA11y(state);
        render();
      };
    });
    game.pause(true);
    return body;
  };

  return render();
}

/**
 * Toast pembaca layar: `ui.toast` sudah ada, ini hanya menambahkan atribut
 * ARIA yang membuat perubahan uang/mood benar-benar diumumkan.
 * @param {import('./ui.js').UI} ui
 */
export function wireAria(ui) {
  if (typeof document === 'undefined') return;
  const box = document.getElementById('hud-toast') || document.querySelector('.toast');
  if (box && !box.getAttribute('aria-live')) {
    box.setAttribute('role', 'status');
    box.setAttribute('aria-live', 'polite');
    box.setAttribute('aria-atomic', 'true');
  }
  const notes = document.getElementById('hud-notes');
  if (notes && !notes.getAttribute('aria-live')) {
    notes.setAttribute('role', 'log');
    notes.setAttribute('aria-live', 'polite');
  }
  for (const el of [document.getElementById('panel'), document.getElementById('dialog'), document.getElementById('overlay')]) {
    if (el && !el.getAttribute('role')) {
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
    }
  }
}
