/**
 * sceneShell.js — kerangka "layar" penuh untuk adegan pendek:
 * memancing di sungai dan makan di warung.
 *
 * Modelnya sama dengan desktop kantor (`desktop.js`): seluruh layar diambil
 * alih overlay, ada bilah judul di atas (ikon, tempat, jam game, tombol tutup),
 * panggung di tengah, dan bilah kaki berisi petunjuk + notifikasi.
 *
 * Latar panggung dilukis prosedural di <canvas> (langit, air, dinding warung),
 * jadi tidak ada berkas gambar. Kalau Canvas 2D tidak ada (jsdom), latar
 * jatuh ke gradien CSS dan adegan tetap bisa dimainkan.
 */
import { makeRng } from '../core/util.js';

const pad2 = (n) => String(Math.floor(n)).padStart(2, '0');
export const jam = (h) => `${pad2(h)}.${pad2((h % 1) * 60)}`;

export function openScene(ui, opts = {}) {
  const {
    icon = '🎣', title = 'Adegan', place = '', tone = 'sungai',
    hint = '', clock = '', feet = '',
  } = opts;

  const root = ui.overlay(`
    <div class="scene" data-tone="${tone}">
      <canvas class="scene-bg"></canvas>
      <div class="scene-top">
        <div class="scene-name">
          <span class="scene-icon">${icon}</span>
          <span>${title}</span>
          ${place ? `<span class="scene-place">${place}</span>` : ''}
        </div>
        <div class="scene-top-right">
          <span class="scene-clock">${clock}</span>
          <button class="scene-x" data-close title="Tutup (Esc)">✕</button>
        </div>
      </div>
      <div class="scene-body"></div>
      <div class="scene-foot">
        <span class="scene-hint">${hint}</span>
        <span class="scene-feet">${feet}</span>
        <span class="scene-toast"></span>
      </div>
    </div>`);
  if (ui.overlayEl) ui.overlayEl.classList.add('scene-mode');

  const body = root.querySelector('.scene-body');
  const toastEl = root.querySelector('.scene-toast');
  const clockEl = root.querySelector('.scene-clock');
  const hintEl = root.querySelector('.scene-hint');
  const feetEl = root.querySelector('.scene-feet');
  const cv = root.querySelector('.scene-bg');
  const ctx = (cv && cv.getContext) ? cv.getContext('2d') : null;

  let paintFn = null;
  let raf = 0;
  let last = 0;
  let running = false;
  let closed = false;
  let toastTimer = 0;
  const cleanups = [];

  const size = () => (ctx ? Math.min(2, window.devicePixelRatio || 1) : 1);
  const measure = () => ({
    w: root.clientWidth || 960,
    h: root.clientHeight || 620,
  });

  const resizeCanvas = () => {
    if (!ctx) return;
    const dpr = size();
    const { w, h } = measure();
    cv.width = Math.max(1, Math.round(w * dpr));
    cv.height = Math.max(1, Math.round(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const loop = (t) => {
    if (closed) return;
    const { w, h } = measure();
    const dt = last ? Math.min(0.06, (t - last) / 1000) : 0.016;
    last = t;
    if (ctx && paintFn) {
      ctx.clearRect(0, 0, w, h);
      paintFn({ ctx, w, h, t: t / 1000, dt });
    }
    raf = requestAnimationFrame(loop);
  };

  const onResize = () => { resizeCanvas(); };

  const api = {
    root,
    body,
    ctx,
    canvas: cv,
    /** Bahasa lukis: panggil sekali, dipanggil tiap frame. */
    paint(fn) { paintFn = fn; },
    start() {
      if (running) return;
      running = true;
      window.addEventListener('resize', onResize);
      resizeCanvas();
      raf = requestAnimationFrame(loop);
    },
    setClock(text) { if (clockEl && text) clockEl.textContent = text; },
    setHint(text) { if (hintEl) hintEl.textContent = text; },
    setFeet(html) { if (feetEl) feetEl.innerHTML = html; },
    toast(msg, kind = '') {
      if (!toastEl) return;
      toastEl.textContent = msg;
      toastEl.className = 'scene-toast on' + (kind ? ' ' + kind : '');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { toastEl.className = 'scene-toast'; }, 2400);
    },
    /** Tutup layar; `cb` dipanggil setelah overlay dibersihkan. */
    /** Daftarkan pembersihan (listener, interval) yang jalan saat layar ditutup. */
    onCleanup(fn) { cleanups.push(fn); },
    close(cb) {
      if (closed) return;
      closed = true;
      while (cleanups.length) {
        const fn = cleanups.pop();
        try { fn(); } catch (e) { /* abaikan */ }
      }
      running = false;
      if (raf) cancelAnimationFrame(raf);
      clearTimeout(toastTimer);
      window.removeEventListener('resize', onResize);
      if (ui.overlayEl) ui.overlayEl.classList.remove('scene-mode');
      ui.closeOverlay();
      if (cb) cb();
    },
    get closed() { return closed; },
  };

  const closeBtn = root.querySelector('[data-close]');
  if (closeBtn) closeBtn.onclick = () => { if (api.onClose) api.onClose(); };

  api.rng = makeRng(2024);
  return api;
}

/* ------------------------------------------------------------------ */
/*  Latar prosedural: sungai/taman (mancing) dan warung (makan)        */
/*  Semua gambar bentuk murni — tidak ada berkas gambar.               */
/* ------------------------------------------------------------------ */

const lerp = (a, b, t) => a + (b - a) * t;

function skyColors(hourFloat = 10) {
  const h = hourFloat;
  if (h < 5.5 || h > 18.5) return ['#0b1b2e', '#173954', '#3a6076'];
  if (h < 7) return ['#2b3f63', '#a2705f', '#e8bd90'];
  if (h < 16) return ['#4f9fd4', '#8fc6e6', '#dff0f7'];
  return ['#2f5f8e', '#c98a62', '#f4cd9e'];
}

/** Satu pohon siluet: batang + tiga gumpal tajuk. */
function tree(ctx, x, baseY, size, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - size * 0.035, baseY - size * 0.4, size * 0.07, size * 0.42);
  ctx.beginPath();
  ctx.arc(x, baseY - size * 0.66, size * 0.24, 0, Math.PI * 2);
  ctx.arc(x - size * 0.18, baseY - size * 0.5, size * 0.18, 0, Math.PI * 2);
  ctx.arc(x + size * 0.17, baseY - size * 0.53, size * 0.19, 0, Math.PI * 2);
  ctx.fill();
}

/** Pemandangan air: langit, bukit, tepian berpohon, air beriak, dermaga. */
export function paintWaterScene(ctx, { w, h, t = 0, hour = 10 }) {
  const horizon = h * 0.5;
  const [skyA, skyB, skyC] = skyColors(hour);

  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, skyA);
  sky.addColorStop(0.62, skyB);
  sky.addColorStop(1, skyC);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon);

  // matahari / bulan
  const sunX = w * 0.74;
  const sunY = horizon * (hour < 6 || hour > 18 ? 0.35 : hour > 16 ? 0.66 : 0.38);
  const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, horizon * 0.55);
  glow.addColorStop(0, 'rgba(255,240,205,0.95)');
  glow.addColorStop(0.18, 'rgba(255,216,152,0.45)');
  glow.addColorStop(1, 'rgba(255,200,140,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, horizon);
  ctx.beginPath();
  ctx.arc(sunX, sunY, Math.max(11, horizon * 0.052), 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,250,228,0.96)';
  ctx.fill();

  // awan tipis
  ctx.save();
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 0.23 + 0.08) * w + Math.sin(t * 0.05 + i) * 12) % w;
    const cy = horizon * (0.16 + (i % 3) * 0.15);
    const cw = w * (0.09 + (i % 3) * 0.035);
    ctx.globalAlpha = 0.1 + (i % 2) * 0.05;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw, cw * 0.16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + cw * 0.45, cy + 3, cw * 0.62, cw * 0.13, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - cw * 0.5, cy + 4, cw * 0.5, cw * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // bukit jauh (dua lapis)
  const hills = [
    { y: horizon * 0.98, amp: horizon * 0.17, color: 'rgba(74,102,104,0.75)', k: 0.0038, off: 1.2 },
    { y: horizon * 1.02, amp: horizon * 0.11, color: 'rgba(46,76,74,0.92)', k: 0.0061, off: 3.4 },
  ];
  for (const hill of hills) {
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    for (let x = 0; x <= w; x += 6) {
      const y = hill.y - Math.sin(x * hill.k + hill.off) * hill.amp
        - Math.sin(x * hill.k * 2.7 + hill.off) * hill.amp * 0.3;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, horizon);
    ctx.closePath();
    ctx.fillStyle = hill.color;
    ctx.fill();
  }

  // tepian: tanah hijau gelap + pohon
  const bank = ctx.createLinearGradient(0, horizon - 10, 0, horizon + 14);
  bank.addColorStop(0, 'rgba(38,66,50,0.98)');
  bank.addColorStop(1, 'rgba(26,48,38,0.98)');
  ctx.fillStyle = bank;
  ctx.beginPath();
  ctx.moveTo(0, horizon + 6);
  for (let x = 0; x <= w; x += 10) {
    ctx.lineTo(x, horizon - 4 + Math.sin(x * 0.012) * 4 + Math.sin(x * 0.03 + 2) * 2);
  }
  ctx.lineTo(w, horizon + 10);
  ctx.closePath();
  ctx.fill();

  const trees = [
    [0.03, 54], [0.09, 40], [0.16, 62], [0.23, 44], [0.31, 34], [0.38, 50],
    [0.62, 38], [0.69, 52], [0.76, 36], [0.84, 58], [0.9, 42], [0.96, 50],
  ];
  for (const [fx, size] of trees) {
    tree(ctx, w * fx, horizon + 2, size * (h / 620), 'rgba(22,44,34,0.96)');
  }

  // air
  const water = ctx.createLinearGradient(0, horizon, 0, h);
  water.addColorStop(0, '#33768c');
  water.addColorStop(0.4, '#215a6e');
  water.addColorStop(1, '#0f3243');
  ctx.fillStyle = water;
  ctx.fillRect(0, horizon + 6, w, h - horizon);

  // garis pantai tipis
  ctx.fillStyle = 'rgba(180,220,220,0.22)';
  ctx.fillRect(0, horizon + 6, w, 2);

  // pantulan matahari: kolom berkilau yang melebar ke bawah
  ctx.save();
  const steps = 46;
  const stepH = (h - horizon) / steps + 1.2;
  for (let i = 0; i < steps; i++) {
    const p = i / steps;
    const yy = horizon + 8 + p * (h - horizon);
    const alpha = 0.26 * (1 - p * 0.82) * (0.78 + 0.22 * Math.sin(t * 2 + i * 0.6));
    const halfW = (9 + p * w * 0.07) * (0.82 + 0.18 * Math.sin(t * 1.2 + i * 0.35));
    const wob = Math.sin(t * 0.8 + i * 0.5) * (2 + p * 7);
    ctx.fillStyle = `rgba(255,238,198,${Math.max(0, alpha).toFixed(3)})`;
    ctx.fillRect(sunX - halfW + wob, yy, halfW * 2, stepH);
  }
  ctx.restore();

  // riak-riak kecil
  for (let i = 0; i < 34; i++) {
    const p = i / 34;
    const yy = horizon + 14 + p * (h - horizon);
    const phase = t * 0.4 + i * 1.7;
    const x = ((Math.sin(phase) * 0.5 + 0.5) * w * 1.25) - w * 0.12;
    const len = 20 + ((i * 43) % 90) * (0.5 + p);
    ctx.fillStyle = `rgba(198,232,240,${(0.05 + (i % 3) * 0.02).toFixed(3)})`;
    ctx.fillRect(x, yy, len, 1.5 + p);
  }

  // dermaga kayu (kiri bawah) + tiang + tambatan
  ctx.save();
  const deckTop = h * 0.80;
  const deckFar = h * 0.72;
  ctx.fillStyle = '#6d4a2e';
  ctx.beginPath();
  ctx.moveTo(-10, h);
  ctx.lineTo(-10, deckTop + 26);
  ctx.lineTo(w * 0.34, h * 0.705);
  ctx.lineTo(w * 0.37, h * 0.775);
  ctx.lineTo(-10, h * 1.02);
  ctx.closePath();
  ctx.fill();
  // papan
  ctx.strokeStyle = 'rgba(48,30,18,0.5)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 9; i++) {
    const f = i / 9;
    const x1 = lerp(-10, w * 0.34, f);
    const y1 = lerp(deckTop + 26, deckFar, f);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 + 4, y1 + h * 0.1);
    ctx.stroke();
  }
  // bayangan di air
  ctx.fillStyle = 'rgba(10,26,32,0.35)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(w * 0.2, h * 0.93);
  ctx.lineTo(w * 0.21, h * 0.97);
  ctx.lineTo(0, h * 1.04);
  ctx.closePath();
  ctx.fill();
  // tiang & tali
  ctx.fillStyle = '#472e1c';
  ctx.fillRect(w * 0.315, h * 0.655, 9, h * 0.16);
  ctx.fillRect(w * 0.19, h * 0.735, 7, h * 0.13);
  ctx.strokeStyle = 'rgba(214,196,160,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(w * 0.318, h * 0.664);
  ctx.quadraticCurveTo(w * 0.24, h * 0.75, w * 0.193, h * 0.742);
  ctx.stroke();
  ctx.restore();

  // alang-alang kanan bawah
  ctx.save();
  ctx.lineWidth = 3;
  for (let i = 0; i < 26; i++) {
    const bx = w * 0.9 + ((i * 41) % 110) - 20;
    const bh = 46 + ((i * 29) % 78);
    const sway = Math.sin(t * 1.1 + i * 0.7) * 6;
    ctx.strokeStyle = i % 3 ? 'rgba(48,92,58,0.95)' : 'rgba(70,120,70,0.9)';
    ctx.beginPath();
    ctx.moveTo(bx, h);
    ctx.quadraticCurveTo(bx + sway, h - bh * 0.6, bx + sway * 2.2, h - bh);
    ctx.stroke();
  }
  ctx.restore();

  // bunga teratai
  for (let i = 0; i < 6; i++) {
    const lx = w * (0.4 + i * 0.085) + Math.sin(t * 0.3 + i) * 5;
    const ly = horizon + 34 + ((i * 37) % 120);
    ctx.beginPath();
    ctx.ellipse(lx, ly, 15 + (i % 3) * 4, 5.5, 0.1, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(52,110,70,${0.7 + (i % 2) * 0.2})`;
    ctx.fill();
    if (i % 2 === 0) {
      ctx.beginPath();
      ctx.arc(lx + 2, ly - 4, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(244,190,206,0.95)';
      ctx.fill();
    }
  }

  // capung (dua ekor, sayap bergetar)
  for (let i = 0; i < 2; i++) {
    const dx = w * (0.44 + i * 0.16) + Math.sin(t * 0.6 + i * 2) * 40;
    const dy = horizon + 30 + Math.cos(t * 0.9 + i) * 16;
    ctx.strokeStyle = 'rgba(230,246,255,0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(dx, dy, 5, 1.6, Math.sin(t * 8 + i), 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** Latar warung: dinding bambu, lampu gantung, papan nama, rak, meja kayu. */
export function paintWarungScene(ctx, { w, h, t = 0, hour = 12 }) {
  const warm = hour >= 17 || hour < 6;

  // dinding
  const wall = ctx.createLinearGradient(0, 0, 0, h * 0.74);
  wall.addColorStop(0, warm ? '#2b1d14' : '#54392a');
  wall.addColorStop(1, warm ? '#40291b' : '#77503a');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, h);

  // bilah bambu + simpul
  const slat = w / 26;
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,224,175,0.055)' : 'rgba(0,0,0,0.10)';
    ctx.fillRect(i * slat, 0, slat, h * 0.76);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 1;
  for (let y = 24; y < h * 0.72; y += 46) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y + 2);
    ctx.stroke();
  }
  // balok kayu melintang
  ctx.fillStyle = warm ? '#33210f' : '#5b3a22';
  ctx.fillRect(0, h * 0.215, w, 13);
  ctx.fillStyle = 'rgba(255,235,200,0.08)';
  ctx.fillRect(0, h * 0.215, w, 3);

  // papan nama
  const signW = Math.min(w * 0.3, 300);
  const signX = w * 0.5 - signW / 2;
  const signY = h * 0.055;
  ctx.fillStyle = warm ? '#3a2415' : '#6a4325';
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(signX, signY, signW, signW * 0.2, 8) : ctx.rect(signX, signY, signW, signW * 0.2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,226,168,0.95)';
  ctx.font = `bold ${Math.round(signW * 0.105)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WARUNG SELLY', w * 0.5, signY + signW * 0.1);
  ctx.textBaseline = 'alphabetic';

  // rak di kiri + pernik
  const sx = w * 0.05;
  const sw = w * 0.26;
  const sy = h * 0.27;
  const sh = h * 0.23;
  ctx.fillStyle = warm ? 'rgba(30,19,11,0.85)' : 'rgba(60,38,22,0.85)';
  ctx.fillRect(sx, sy, sw, sh);
  ctx.fillStyle = 'rgba(255,230,190,0.09)';
  ctx.fillRect(sx, sy, sw, 4);
  for (let i = 1; i < 3; i++) {
    ctx.fillStyle = 'rgba(255,230,190,0.14)';
    ctx.fillRect(sx + 6, sy + (sh / 3) * i, sw - 12, 4);
  }
  // toples & mangkuk
  const jars = [
    { x: 0.09, y: 0.335, r: 12, c: '#c9d6d9' },
    { x: 0.16, y: 0.335, r: 10, c: '#b7c9cf' },
    { x: 0.24, y: 0.345, r: 13, c: '#d6c49a' },
    { x: 0.11, y: 0.425, r: 11, c: '#9fb7bd' },
    { x: 0.19, y: 0.435, r: 12, c: '#cbb79a' },
  ];
  for (const j of jars) {
    ctx.beginPath();
    ctx.ellipse(w * j.x, h * j.y, j.r, j.r * 0.9, 0, 0, Math.PI * 2);
    ctx.fillStyle = j.c;
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.ellipse(w * j.x - j.r * 0.3, h * j.y - j.r * 0.35, j.r * 0.28, j.r * 0.2, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fill();
  }
  // tumpukan piring
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.ellipse(w * 0.245, h * (0.485 - i * 0.011), 15, 4.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 ? '#e8e2d4' : '#f4efe3';
    ctx.fill();
  }

  // jendela kecil di kanan (cahaya senja)
  const wx = w * 0.72;
  const wy = h * 0.14;
  const ww = w * 0.17;
  const wh = h * 0.23;
  ctx.fillStyle = warm ? '#f0b877' : '#cfd9dc';
  ctx.fillRect(wx, wy, ww, wh);
  const wg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
  wg.addColorStop(0, warm ? 'rgba(255,196,120,0.95)' : 'rgba(226,240,246,0.95)');
  wg.addColorStop(1, warm ? 'rgba(214,138,84,0.9)' : 'rgba(178,206,216,0.9)');
  ctx.fillStyle = wg;
  ctx.fillRect(wx, wy, ww, wh);
  ctx.strokeStyle = warm ? '#3a2415' : '#4a2f1c';
  ctx.lineWidth = 6;
  ctx.strokeRect(wx, wy, ww, wh);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(wx + ww / 2, wy);
  ctx.lineTo(wx + ww / 2, wy + wh);
  ctx.moveTo(wx, wy + wh / 2);
  ctx.lineTo(wx + ww, wy + wh / 2);
  ctx.stroke();

  // lampu gantung + cahaya
  const lx = w * 0.2;
  const ly = h * 0.17;
  ctx.strokeStyle = 'rgba(18,12,8,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(lx, 0);
  ctx.lineTo(lx, ly - 15);
  ctx.stroke();
  const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, h * 0.72);
  glow.addColorStop(0, 'rgba(255,206,132,0.5)');
  glow.addColorStop(0.35, 'rgba(255,186,110,0.14)');
  glow.addColorStop(1, 'rgba(255,170,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.beginPath();
  ctx.moveTo(lx - 22, ly);
  ctx.lineTo(lx + 22, ly);
  ctx.lineTo(lx + 12, ly + 19);
  ctx.lineTo(lx - 12, ly + 19);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,232,178,0.97)';
  ctx.fill();
  ctx.fillStyle = 'rgba(255,246,214,0.9)';
  ctx.beginPath();
  ctx.arc(lx, ly + 21, 4, 0, Math.PI * 2);
  ctx.fill();

  // meja kayu
  const tableY = h * 0.53;
  const table = ctx.createLinearGradient(0, tableY, 0, h);
  table.addColorStop(0, warm ? '#6f4a2b' : '#9a6a42');
  table.addColorStop(1, warm ? '#3f2410' : '#5f3c21');
  ctx.fillStyle = table;
  ctx.fillRect(0, tableY, w, h - tableY);
  ctx.fillStyle = 'rgba(255,235,200,0.10)';
  ctx.fillRect(0, tableY, w, 3);
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 8; i++) {
    const y = tableY + ((i + 1) / 9) * (h - tableY);
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= w; x += 40) ctx.lineTo(x, y + Math.sin(x * 0.01 + i) * 2.4);
    ctx.stroke();
  }

  // gelas es teh (kanan) + sedotan
  const gx = w * 0.82;
  const gy = tableY + (h - tableY) * 0.28;
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(gx - 16, gy);
  ctx.lineTo(gx + 16, gy);
  ctx.lineTo(gx + 12, gy + 46);
  ctx.lineTo(gx - 12, gy + 46);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(196,120,58,0.75)';
  ctx.beginPath();
  ctx.moveTo(gx - 14, gy + 12);
  ctx.lineTo(gx + 14, gy + 12);
  ctx.lineTo(gx + 11, gy + 44);
  ctx.lineTo(gx - 11, gy + 44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(236,236,226,0.9)';
  ctx.fillRect(gx + 3, gy - 16, 3, 30);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(gx - 16, gy);
  ctx.lineTo(gx - 12, gy + 46);
  ctx.stroke();

  // mangkuk sambal (kiri meja)
  const bx = w * 0.16;
  const by = tableY + (h - tableY) * 0.34;
  ctx.beginPath();
  ctx.ellipse(bx, by, 30, 12, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(246,241,230,0.95)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(bx, by - 1, 21, 8, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#b93a24';
  ctx.fill();

  // serbet & sumpit
  ctx.save();
  ctx.translate(w * 0.62, tableY + (h - tableY) * 0.42);
  ctx.rotate(-0.12);
  ctx.fillStyle = 'rgba(248,244,232,0.92)';
  ctx.fillRect(-26, -12, 52, 24);
  ctx.strokeStyle = 'rgba(190,170,140,0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-20, -4);
  ctx.lineTo(20, -4);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#c8a678';
  ctx.lineWidth = 3;
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.moveTo(w * 0.585 + i * 7, tableY + (h - tableY) * 0.3);
    ctx.lineTo(w * 0.66 + i * 7, tableY + (h - tableY) * 0.5);
    ctx.stroke();
  }

  // uap makanan (di atas piring, tengah meja)
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const sx = w * (0.46 + i * 0.045) + Math.sin(t * 0.7 + i * 1.3) * 10;
    const sy = h * 0.5 - ((t * 16 + i * 30) % 70);
    ctx.globalAlpha = 0.085 - i * 0.018;
    ctx.fillStyle = '#fff3dd';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 9 + i * 2, 20 + i * 4, 0.12 + i * 0.05, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // cahaya lampu di meja (di tengah, tempat piring)
  const poolX = w * 0.5;
  const pool = ctx.createRadialGradient(poolX, tableY + 40, 0, poolX, tableY + 40, w * 0.36);
  pool.addColorStop(0, 'rgba(255,214,150,0.22)');
  pool.addColorStop(1, 'rgba(255,200,130,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, tableY, w, h - tableY);
}
