/**
 * joystick.js — tongkat kendali sentuh (tanpa pustaka).
 *
 * Satu lingkaran di kiri bawah. Menyeret dari lingkaran itu mengisi
 * `game.input.axis` (x = kanan, z = bawah, panjang 0…1); menarik sampai
 * pinggir = lari. Semua angka masuk ke `input` yang sudah dipakai `player.js`,
 * jadi tidak ada jalur gerak kedua yang harus dijaga terpisah.
 *
 * Kenapa bukan `keydown` sintetis: `keydown` tidak bisa memberi arah analog,
 * dan tombol arah membuat gerakan terasa "patah-patah" di layar sentuh.
 *
 * Preferensi (nyala/mati) disimpan di localStorage; bawaannya menyala di
 * perangkat berlayar sentuh (`pointer: coarse`) dan mati di desktop.
 */

const PREF_KEY = 'karyawan-life-story.joystick.v1';

function readPref(fallback) {
  try {
    const v = localStorage.getItem(PREF_KEY);
    if (v === '1') return true;
    if (v === '0') return false;
  } catch (e) { /* abaikan */ }
  return fallback;
}

function writePref(on) {
  try { localStorage.setItem(PREF_KEY, on ? '1' : '0'); } catch (e) { /* abaikan */ }
}

/** Perangkat ini punya layar sentuh? */
export function isTouchDevice() {
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return true;
  } catch (e) { /* abaikan */ }
  return (navigator.maxTouchPoints || 0) > 0 || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

/**
 * @param {{root:HTMLElement, onChange?:(v:{x:number,z:number,run:boolean})=>void, forceTouch?:boolean}} opts
 */
export function createJoystick({ root, onChange = null, forceTouch = false }) {
  const auto = forceTouch || isTouchDevice();
  const wrap = document.createElement('div');
  wrap.id = 'joystick';
  wrap.className = 'stick-wrap hidden';
  wrap.innerHTML = `
    <div class="stick-base">
      <div class="stick-ring"></div>
      <div class="stick-knob"></div>
    </div>
    <div class="stick-label">geser untuk jalan</div>`;
  root.appendChild(wrap);

  const base = wrap.querySelector('.stick-base');
  const knob = wrap.querySelector('.stick-knob');

  let visible = readPref(auto);
  wrap.classList.toggle('hidden', !visible);
  // `body.stick-on` menggeser peta mini; dipasang sejak awal supaya tata
  // letak tidak "melompat" saat halaman baru dimuat di ponsel.
  if (visible && document.body) document.body.classList.add('stick-on');
  let active = false;
  let pointerId = null;
  const vec = { x: 0, z: 0, run: false };
  let radius = 46;

  const apply = () => {
    knob.style.transform = `translate(${vec.x * radius}px, ${vec.z * radius}px)`;
    wrap.classList.toggle('on', active);
    if (onChange) onChange({ x: vec.x, z: vec.z, run: vec.run });
  };

  const measure = () => {
    const r = base.getBoundingClientRect ? base.getBoundingClientRect() : null;
    if (r && r.width) radius = Math.max(28, Math.min(64, r.width * 0.34));
  };

  /**
   * Isi vektor dari posisi layar. Dipakai penangan pointer — dan oleh uji
   * jsdom (yang tidak mengirim PointerEvent sungguhan).
   */
  const setFrom = (clientX, clientY) => {
    const r = base.getBoundingClientRect ? base.getBoundingClientRect() : null;
    if (!r || !r.width) return { x: 0, z: 0, run: false };
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const max = r.width * 0.42;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const d = Math.hypot(dx, dy);
    const dead = r.width * 0.1;
    if (d < dead) {
      vec.x = 0; vec.z = 0; vec.run = false;
    } else {
      const k = Math.min(1, d / max) / d;
      dx *= k; dy *= k;
      vec.x = dx;
      vec.z = dy;
      vec.run = Math.min(1, d / max) > 0.86;
    }
    apply();
    return { x: vec.x, z: vec.z, run: vec.run };
  };

  const release = () => {
    active = false;
    pointerId = null;
    vec.x = 0; vec.z = 0; vec.run = false;
    apply();
  };

  base.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    active = true;
    pointerId = e.pointerId;
    measure();
    try { base.setPointerCapture(e.pointerId); } catch (err) { /* abaikan */ }
    setFrom(e.clientX, e.clientY);
  });
  base.addEventListener('pointermove', (e) => {
    if (!active || (pointerId != null && e.pointerId !== pointerId)) return;
    e.preventDefault();
    setFrom(e.clientX, e.clientY);
  });
  const end = (e) => {
    if (!active) return;
    if (pointerId != null && e.pointerId != null && e.pointerId !== pointerId) return;
    e.preventDefault();
    release();
  };
  base.addEventListener('pointerup', end);
  base.addEventListener('pointercancel', end);
  base.addEventListener('lostpointercapture', end);

  const api = {
    el: wrap,
    get visible() { return visible; },
    get vector() { return { x: vec.x, z: vec.z, run: vec.run }; },
    /** Tampilkan/sembunyikan sekaligus simpan preferensinya. */
    setVisible(on, persist = true) {
      visible = !!on;
      wrap.classList.toggle('hidden', !visible);
      // peta mini bergeser naik saat tongkat tampil (lihat CSS `body.stick-on`)
      const body = wrap.ownerDocument && wrap.ownerDocument.body;
      if (body) body.classList.toggle('stick-on', visible);
      if (!visible) release();
      if (persist) writePref(visible);
      return visible;
    },
    toggle() { return api.setVisible(!visible); },
    /** Dipakai uji & tombol HUD: isi vektor langsung. */
    stick(x, z) {
      active = Math.abs(x) > 0.001 || Math.abs(z) > 0.001;
      vec.x = Math.max(-1, Math.min(1, x));
      vec.z = Math.max(-1, Math.min(1, z));
      vec.run = Math.hypot(vec.x, vec.z) > 0.86;
      apply();
      return api.vector;
    },
    release,
    measure,
    destroy() {
      release();
      wrap.remove();
    },
    probe() {
      return { visible, active, x: vec.x, z: vec.z, run: vec.run, radius, auto };
    },
  };

  wrap.classList.toggle('hidden', !visible);
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('resize', measure);
  }
  // ukur setelah DOM sempat menghitung layout
  setTimeout(measure, 0);
  return api;
}
