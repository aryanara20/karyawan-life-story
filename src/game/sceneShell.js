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
          <button class="scene-shot" data-shot title="Ambil foto ke album">📷</button>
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
    /**
     * Potret latar yang sedang tampil: lukis ulang pelukisnya ke kanvas kecil,
     * lalu `toDataURL`. `null` kalau Canvas 2D tidak ada (jsdom) atau gagal.
     */
    shot(shotOpts = {}) {
      if (!paintFn) return null;
      if (typeof document === 'undefined' || !document.createElement) return null;
      const W = Math.max(64, Math.round(shotOpts.w || 480));
      const H = Math.max(36, Math.round(shotOpts.h || W * 0.5625));
      let cvs = null;
      let c = null;
      try {
        cvs = document.createElement('canvas');
        cvs.width = W;
        cvs.height = H;
        c = cvs.getContext ? cvs.getContext('2d') : null;
      } catch (e) { return null; }
      if (!c) return null;
      try {
        paintFn({ ctx: c, w: W, h: H, t: 0.9, dt: 0.016 });
        const url = cvs.toDataURL('image/jpeg', 0.62);
        return typeof url === 'string' && url.indexOf('data:image') === 0 ? url : null;
      } catch (e) {
        return null;
      }
    },
    /** Tombol 📷: ambil foto, lalu serahkan ke `ui.onShot` (diisi `game.js`). */
    takeShot() {
      const url = api.shot();
      if (!url) {
        api.toast('Kamera tidak tersedia di peramban ini.', 'bad');
        return null;
      }
      let msg = 'Foto masuk album 📷';
      if (typeof ui.onShot === 'function') {
        try {
          const r = ui.onShot(url, { title: opts.title || 'Adegan', place: opts.place || '' });
          if (r && r.msg) msg = r.msg;
        } catch (e) {
          msg = 'Foto gagal disimpan.';
        }
      }
      api.toast(msg, 'ok');
      return url;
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
  const shotBtn = root.querySelector('[data-shot]');
  if (shotBtn) shotBtn.onclick = () => api.takeShot();

  api.rng = makeRng(2024);
  return api;
}

/* ------------------------------------------------------------------ *//* ==================================================================== */
/*  Latar prosedural bergaya kartun                                      */
/*                                                                       */
/*  Gaya: bidang warna tebal + garis luarnya, bayangan dua nada, bentuk  */
/*  gembul. Bagian diam dilukis sekali ke kanvas cache (per ukuran+jam), */
/*  tiap frame hanya menggambar bagian hidup (riak, kilau, uap, capung)  */
/*  — supaya ringan walau latar selebar layar.                           */
/* ==================================================================== */

const PAINT_V = 2;              // naikkan kalau gambar statis berubah
const layerCache = new Map();

const OUT_WARM = 'rgba(58,36,22,0.92)';
const OUT_COOL = 'rgba(24,54,64,0.85)';

const lerp = (a, b, v) => a + (b - a) * v;

/** Siapkan garis luar: tebal, ujung membulat, tidak menyiku. */
function ink(ctx, lw = 3, color = OUT_WARM) {
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
}

/**
 * Gambar bentuk dengan garis luar rapi: gores dulu dengan kuas tebal,
 * baru isi di atasnya — sisa goresan jadi outline di luar bentuk.
 */
function outlined(ctx, draw, fill, lw = 3.4, color = OUT_WARM) {
  ctx.save();
  if (lw > 0) { ctx.beginPath(); ink(ctx, lw * 2, color); draw(); ctx.stroke(); }
  if (fill) { ctx.beginPath(); ctx.fillStyle = fill; draw(); ctx.fill(); }
  ctx.restore();
}

/** Kotak membulat (path saja). */
function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/** Gumpalan organik: lingkaran-lingkaran yang ditumpuk jadi satu bentuk. */
function blobs(ctx, circles) {
  ctx.beginPath();
  for (const [cx, cy, r] of circles) {
    ctx.moveTo(cx + r, cy);
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  }
}

/** Awan kartun: tiga gumpalan + alas rata. */
function cloud(ctx, x, y, s, fill, outline, shadow) {
  const puffs = [
    [x - s * 1.05, y + s * 0.18, s * 0.52],
    [x - s * 0.42, y - s * 0.22, s * 0.68],
    [x + s * 0.32, y - s * 0.05, s * 0.55],
    [x + s * 0.95, y + s * 0.22, s * 0.4],
    [x - s * 0.05, y + s * 0.3, s * 0.55],
  ];
  outlined(ctx, () => blobs(ctx, puffs), fill, 3, outline);
  if (shadow) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.ellipse(x - s * 0.05, y + s * 0.42, s * 1.15, s * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** Pohon/belukar: tajuk gembul + batang. */
function tree(ctx, x, baseY, s, canopy, dark, outline) {
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(x - s * 0.09, baseY);
    ctx.lineTo(x - s * 0.06, baseY - s * 0.42);
    ctx.lineTo(x + s * 0.06, baseY - s * 0.42);
    ctx.lineTo(x + s * 0.09, baseY);
    ctx.closePath();
  }, dark, 2.6, outline);
  outlined(ctx, () => blobs(ctx, [
    [x - s * 0.16, baseY - s * 0.5, s * 0.3],
    [x + s * 0.16, baseY - s * 0.52, s * 0.28],
    [x, baseY - s * 0.78, s * 0.34],
    [x, baseY - s * 0.5, s * 0.3],
  ]), canopy, 2.8, outline);
}

/** Rumpun alang-alang / ilalang. */
function reeds(ctx, x, baseY, count, height, color, seed = 0) {
  for (let i = 0; i < count; i++) {
    const bx = x + ((i * 17 + seed * 7) % Math.max(1, count * 7)) - count * 3;
    const bh = height * (0.55 + ((i * 37 + seed * 13) % 45) / 100);
    const sway = ((i * 29 + seed) % 20) - 10;
    ink(ctx, 3.2, color);
    ctx.beginPath();
    ctx.moveTo(bx, baseY);
    ctx.quadraticCurveTo(bx + sway * 0.4, baseY - bh * 0.6, bx + sway, baseY - bh);
    ctx.stroke();
    if (i % 3 === 0) {
      ctx.beginPath();
      ctx.ellipse(bx + sway, baseY - bh - 2, 2.6, 6, 0.3, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Pancing: sungai/kolam                                              */
/* ------------------------------------------------------------------ */

function skyPalette(hour) {
  if (hour < 5.5 || hour > 19) return ['#1b2b4a', '#2f4d74', '#4a6f95'];
  if (hour < 7) return ['#5b73a8', '#e79a7a', '#ffd9a8'];
  if (hour < 16) return ['#6fc2ec', '#a9dcf4', '#e4f6ff'];
  return ['#4d7fb8', '#f0a778', '#ffd7a1'];
}

function waterBands(hour) {
  const warm = hour < 6.5 || hour > 16.5;
  return warm
    ? ['#4a8fa8', '#3a7691', '#2a5c77', '#1d4459']
    : ['#57b6cd', '#429fbb', '#2f85a4', '#206a86'];
}

function waterStatic(ctx, { w, h, hour }) {
  const horizon = h * 0.47;
  const [s0, s1, s2] = skyPalette(hour);
  const warm = hour < 6.5 || hour > 16.5;
  const sunX = w * 0.72;
  const sunY = horizon * (warm ? 0.6 : 0.34);

  // langit
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, s0);
  sky.addColorStop(0.55, s1);
  sky.addColorStop(1, s2);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon);

  // matahari + halo
  ctx.save();
  const halo = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, horizon * 0.6);
  halo.addColorStop(0, warm ? 'rgba(255,221,150,0.75)' : 'rgba(255,246,210,0.6)');
  halo.addColorStop(0.4, warm ? 'rgba(255,190,120,0.22)' : 'rgba(255,240,190,0.18)');
  halo.addColorStop(1, 'rgba(255,220,160,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, horizon);
  ctx.restore();
  outlined(ctx, () => ctx.arc(sunX, sunY, Math.max(13, horizon * 0.058), 0, Math.PI * 2),
    warm ? '#ffe6a8' : '#fff8dc', 3, 'rgba(255,204,140,0.75)');

  // awan
  cloud(ctx, w * 0.18, horizon * 0.32, h * 0.046, '#ffffff', 'rgba(120,160,190,0.6)', 'rgba(150,190,215,0.45)');
  cloud(ctx, w * 0.52, horizon * 0.2, h * 0.036, '#fdfdff', 'rgba(120,160,190,0.55)', 'rgba(150,190,215,0.4)');
  cloud(ctx, w * 0.86, horizon * 0.36, h * 0.03, '#fdfdff', 'rgba(120,160,190,0.5)', 'rgba(150,190,215,0.35)');

  // burung
  ink(ctx, 2.6, 'rgba(50,72,92,0.55)');
  for (const [bx, by, bs] of [[0.34, 0.16, 1], [0.4, 0.2, 0.75], [0.46, 0.14, 0.6]]) {
    const x = w * bx;
    const y = horizon * by;
    const s = 9 * bs;
    ctx.beginPath();
    ctx.moveTo(x - s, y);
    ctx.quadraticCurveTo(x - s * 0.45, y - s * 0.6, x, y);
    ctx.quadraticCurveTo(x + s * 0.45, y - s * 0.6, x + s, y);
    ctx.stroke();
  }

  // bukit jauh (dua lapis, tanpa garis luar tebal = kesan jauh)
  const hills = [
    { top: horizon - horizon * 0.2, color: warm ? '#7d8fa8' : '#7fa7b8', k: 0.0042, amp: 0.11 },
    { top: horizon - horizon * 0.12, color: warm ? '#63819a' : '#5f93a4', k: 0.0068, amp: 0.08 },
  ];
  for (const hill of hills) {
    ctx.beginPath();
    ctx.moveTo(-10, horizon + 4);
    for (let x = -10; x <= w + 10; x += 8) {
      ctx.lineTo(x, horizon - Math.abs(Math.sin(x * hill.k + 1.1)) * horizon * hill.amp - horizon * 0.02);
    }
    ctx.lineTo(w + 10, horizon + 4);
    ctx.closePath();
    ctx.fillStyle = hill.color;
    ctx.fill();
  }

  // tepian hijau + pepohonan
  const bankY = horizon + h * 0.012;
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-10, bankY + h * 0.02);
    for (let x = -10; x <= w + 10; x += 10) {
      ctx.lineTo(x, bankY - Math.sin(x * 0.013) * 5 - Math.sin(x * 0.031 + 2) * 2.5);
    }
    ctx.lineTo(w + 10, bankY + h * 0.03);
    ctx.closePath();
  }, warm ? '#3f6b4c' : '#4d8b5c', 3, 'rgba(28,58,40,0.75)');

  const trees = [
    [0.02, 44], [0.07, 34], [0.12, 52], [0.18, 38], [0.24, 46], [0.3, 30],
    [0.36, 40], [0.44, 28], [0.54, 36], [0.62, 44], [0.68, 30], [0.75, 40],
    [0.82, 32], [0.88, 48], [0.94, 34], [0.99, 42],
  ];
  for (const [fx, size] of trees) {
    const s = size * (h / 700) * 1.5;
    tree(ctx, w * fx, bankY - 2, s, warm ? '#4f7f58' : '#5da267', warm ? '#3b5f44' : '#457f52', 'rgba(30,60,42,0.6)');
  }

  // gubuk panggung kecil di tepi (charm)
  const huts = [[0.58, 1], [0.72, 0.8]];
  for (const [fx, k] of huts) {
    const x = w * fx;
    const base = bankY + 4;
    const s = h * 0.05 * k;
    outlined(ctx, () => rr(ctx, x - s * 0.8, base - s * 1.4, s * 1.6, s * 1.3, 3), '#c99a6b', 2.4, 'rgba(60,38,22,0.75)');
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(x - s * 1.1, base - s * 1.35);
      ctx.lineTo(x, base - s * 2.1);
      ctx.lineTo(x + s * 1.1, base - s * 1.35);
      ctx.closePath();
    }, '#b8632f', 2.4, 'rgba(60,38,22,0.75)');
    ctx.fillStyle = 'rgba(70,44,24,0.65)';
    ctx.fillRect(x - s * 0.22, base - s * 0.95, s * 0.44, s * 0.8);
  }

  // air
  const bands = waterBands(hour);
  const water = ctx.createLinearGradient(0, horizon, 0, h);
  water.addColorStop(0, bands[0]);
  water.addColorStop(0.35, bands[1]);
  water.addColorStop(0.7, bands[2]);
  water.addColorStop(1, bands[3]);
  ctx.fillStyle = water;
  ctx.fillRect(0, horizon, w, h - horizon);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(0, horizon, w, 2.5);
  // pita warna bergelombang (kartun)
  for (let i = 0; i < 3; i++) {
    const yy = horizon + (h - horizon) * (0.3 + i * 0.22);
    ctx.beginPath();
    ctx.moveTo(-10, yy);
    for (let x = -10; x <= w + 10; x += 14) ctx.lineTo(x, yy + Math.sin(x * 0.011 + i * 1.7) * 7);
    ctx.lineTo(w + 10, h + 10);
    ctx.lineTo(-10, h + 10);
    ctx.closePath();
    ctx.fillStyle = `rgba(12,64,84,${0.1 + i * 0.03})`;
    ctx.fill();
  }

  // dermaga kayu (kanan bawah), dek trapesium menuju tepi kanvas
  const farL = [w * 0.6, h * 0.655];
  const farR = [w * 0.668, h * 0.66];
  const nearR = [w * 1.06, h * 1.05];
  const nearL = [w * 0.79, h * 1.12];
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(farL[0], farL[1]);
    ctx.lineTo(farR[0], farR[1]);
    ctx.lineTo(nearR[0], nearR[1]);
    ctx.lineTo(nearL[0], nearL[1]);
    ctx.closePath();
  }, '#c78c55', 4, 'rgba(74,44,24,0.92)');
  // papan melintang
  ink(ctx, 1.8, 'rgba(96,58,30,0.45)');
  for (let i = 1; i < 12; i++) {
    const f = i / 12;
    const x1 = lerp(farL[0], nearL[0], f);
    const y1 = lerp(farL[1], nearL[1], f);
    const x2 = lerp(farR[0], nearR[0], f);
    const y2 = lerp(farR[1], nearR[1], f);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  // bayangan dek di air
  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = '#0a303d';
  ctx.beginPath();
  ctx.moveTo(farL[0] - w * 0.02, farL[1] + h * 0.01);
  ctx.lineTo(farR[0] - w * 0.01, farR[1] + h * 0.01);
  ctx.lineTo(nearR[0], nearR[1]);
  ctx.lineTo(nearL[0] + w * 0.02, nearL[1]);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // tiang di ujung dek + tali
  for (const [px, py, ph] of [[farL[0], farL[1], h * 0.1], [farR[0], farR[1], h * 0.085]]) {
    outlined(ctx, () => rr(ctx, px - 5, py - ph, 11, ph + 8, 4), '#a2703f', 3.4, 'rgba(74,44,24,0.92)');
    outlined(ctx, () => rr(ctx, px - 7, py - ph - 4, 15, 6, 3), '#8a5c33', 2.4, 'rgba(74,44,24,0.92)');
  }
  ink(ctx, 2.6, 'rgba(250,240,214,0.8)');
  ctx.beginPath();
  ctx.moveTo(farL[0], farL[1] - h * 0.1);
  ctx.quadraticCurveTo((farL[0] + farR[0]) / 2, farL[1] - h * 0.055, farR[0], farR[1] - h * 0.085);
  ctx.stroke();
  // ember di atas dek
  const bx0 = farL[0] + w * 0.028;
  const by0 = farL[1] + h * 0.028;
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(bx0 - 11, by0);
    ctx.lineTo(bx0 + 11, by0);
    ctx.lineTo(bx0 + 8, by0 + 20);
    ctx.lineTo(bx0 - 8, by0 + 20);
    ctx.closePath();
  }, '#e0654a', 3, 'rgba(74,44,24,0.9)');
  ink(ctx, 2, 'rgba(250,240,214,0.8)');
  ctx.beginPath();
  ctx.arc(bx0, by0, 11, Math.PI, 0);
  ctx.stroke();

  // perahu kecil di dekat tepian
  const bx1 = w * 0.84;
  const by1 = h * 0.585;
  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = '#0a303d';
  ctx.beginPath();
  ctx.ellipse(bx1, by1 + 22, 48, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(bx1 - 50, by1 - 4);
    ctx.quadraticCurveTo(bx1 - 18, by1 + 26, bx1, by1 + 27);
    ctx.quadraticCurveTo(bx1 + 18, by1 + 26, bx1 + 50, by1 - 4);
    ctx.quadraticCurveTo(bx1, by1 + 12, bx1 - 50, by1 - 4);
    ctx.closePath();
  }, '#b76b3e', 3.4, 'rgba(64,38,20,0.92)');
  // bibir perahu
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(bx1 - 50, by1 - 4);
    ctx.quadraticCurveTo(bx1, by1 + 12, bx1 + 50, by1 - 4);
  }, null, 3, 'rgba(64,38,20,0.9)');
  // papan duduk
  outlined(ctx, () => rr(ctx, bx1 - 20, by1 + 4, 40, 6, 3), '#8f5230', 2.2, 'rgba(64,38,20,0.9)');
  // dayung
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(bx1 - 6, by1 + 8);
    ctx.lineTo(bx1 + 52, by1 + 34);
  }, null, 3.2, 'rgba(120,80,44,0.95)');
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(bx1 + 56, by1 + 36, 10, 5, 0.5, 0, Math.PI * 2);
  }, '#d8b483', 2.4, 'rgba(90,60,30,0.8)');

  // teratai
  const pads = [[0.19, 0.63, 1.25], [0.27, 0.71, 1.05], [0.34, 0.6, 1.15], [0.41, 0.75, 0.9], [0.47, 0.65, 0.95],
    [0.235, 0.85, 1.15], [0.315, 0.91, 0.95], [0.14, 0.88, 0.9], [0.42, 0.86, 0.8]];
  for (const [fx, fy, k] of pads) {
    const px = w * fx;
    const py = h * fy;
    const r = h * 0.026 * k;
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(px, py, r, r * 0.42, -0.05, 0.25, Math.PI * 2 - 0.1);
      ctx.closePath();
    }, '#5aa864', 2.4, 'rgba(28,70,40,0.7)');
    if (k > 0.95) {
      // bunga teratai: lima kelopak
      for (let p = 0; p < 5; p++) {
        const ang = -Math.PI / 2 + (p - 2) * 0.5;
        const fx = px + Math.cos(ang) * r * 0.52;
        const fy = py - r * 0.42 + Math.sin(ang) * r * 0.34;
        outlined(ctx, () => {
          ctx.beginPath();
          ctx.ellipse(fx, fy, r * 0.3, r * 0.44, ang + Math.PI / 2, 0, Math.PI * 2);
        }, p % 2 ? '#ff9ec2' : '#ffc0d6', 1.8, 'rgba(150,50,90,0.55)');
      }
      outlined(ctx, () => ctx.arc(px, py - r * 0.42, r * 0.16, 0, Math.PI * 2), '#ffe9a8', 1.6, 'rgba(150,110,40,0.5)');
    }
  }

  // alang-alang kiri bawah + kanan bawah
  reeds(ctx, w * 0.07, h * 1.0, 14, h * 0.2, 'rgba(46,110,58,0.95)', 3);
  reeds(ctx, w * 0.5, h * 1.0, 9, h * 0.12, 'rgba(46,110,58,0.85)', 7);

  // balok kayu mengapung (kiri bawah)
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-10, h * 0.93);
    ctx.lineTo(w * 0.2, h * 0.9);
    ctx.lineTo(w * 0.21, h * 0.945);
    ctx.lineTo(-10, h * 0.985);
    ctx.closePath();
  }, '#a9764a', 3, 'rgba(64,40,22,0.9)');
}

function waterLive(ctx, { w, h, t, hour }) {
  const horizon = h * 0.47;
  const warm = hour < 6.5 || hour > 16.5;
  const sunX = w * 0.72;

  // kilau matahari: pita bergelombang
  ctx.save();
  for (let i = 0; i < 22; i++) {
    const p = i / 22;
    const yy = horizon + 10 + p * (h - horizon);
    const halfW = (10 + p * w * 0.062) * (0.85 + Math.sin(t * 1.6 + i * 0.7) * 0.15);
    const shift = Math.sin(t * 0.9 + i * 0.5) * (3 + p * 8);
    ctx.globalAlpha = 0.16 * (1 - p * 0.75);
    ctx.fillStyle = warm ? '#ffe0a8' : '#eafcff';
    ctx.beginPath();
    ctx.ellipse(sunX + shift, yy, halfW, 3.2 + p * 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // riak: garis gelombang melayang
  ctx.save();
  ctx.strokeStyle = 'rgba(226,255,255,0.4)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const p = (i / 16 + (t * 0.03) % 1) % 1;
    const yy = horizon + 16 + p * (h - horizon - 30);
    const dir = i % 2 ? 1 : -1;
    const span = 60 + (i % 4) * 40;
    const cx = ((i * 137) % w) + Math.sin(t * 0.7 + i) * 26 * dir;
    ctx.globalAlpha = 0.25 + 0.25 * Math.sin(t + i);
    ctx.beginPath();
    ctx.moveTo(cx - span / 2, yy);
    ctx.quadraticCurveTo(cx, yy - 5, cx + span / 2, yy);
    ctx.stroke();
  }
  ctx.restore();

  // kilau kecil (titik, bukan salib)
  ctx.save();
  for (let i = 0; i < 12; i++) {
    const tx = (w * (0.15 + ((i * 0.17) % 0.8))) + Math.sin(t * 0.6 + i * 1.7) * 18;
    const ty = horizon + h * (0.12 + ((i * 0.13) % 0.55));
    ctx.globalAlpha = 0.3 + 0.4 * Math.abs(Math.sin(t * 1.6 + i));
    ctx.fillStyle = '#f4ffff';
    ctx.beginPath();
    ctx.ellipse(tx, ty, 3.2, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

}


/* ------------------------------------------------------------------ */
/*  Warung: ruang makan                                               */
/* ------------------------------------------------------------------ */

function warungStatic(ctx, { w, h, hour }) {
  const warm = hour > 16.5 || hour < 6.5;
  const tableY = h * 0.53;

  // dinding
  const wallA = warm ? '#8a5c3c' : '#b07c52';
  const wallB = warm ? '#7a4f33' : '#9d6c46';
  const wall = ctx.createLinearGradient(0, 0, 0, tableY);
  wall.addColorStop(0, wallB);
  wall.addColorStop(0.55, wallA);
  wall.addColorStop(1, warm ? '#6a432b' : '#8d5f3e');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, tableY + 2);

  // bilah bambu
  const slats = 22;
  for (let i = 0; i < slats; i++) {
    const x = (i / slats) * w;
    ctx.fillStyle = i % 2 ? 'rgba(255,226,180,0.07)' : 'rgba(60,32,16,0.10)';
    ctx.fillRect(x, 0, w / slats, tableY);
    ink(ctx, 1.2, 'rgba(60,34,18,0.22)');
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, tableY);
    ctx.stroke();
  }
  // anyaman
  ink(ctx, 1.1, 'rgba(60,34,18,0.16)');
  for (let y = 26; y < tableY; y += 34) {
    ctx.beginPath();
    for (let x = 0; x <= w; x += 12) {
      const yy = y + Math.sin(x * 0.05 + y * 0.3) * 3;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // balok melintang
  outlined(ctx, () => rr(ctx, -10, h * 0.2, w + 20, 13, 4), warm ? '#5d3a22' : '#7a4d2e', 3, 'rgba(48,26,14,0.9)');

  // jendela kiri: pemandangan senja kartun + gorden ikat
  const wx = w * 0.05;
  const wy = h * 0.135;
  const ww = w * 0.19;
  const wh = h * 0.265;
  ctx.save();
  ctx.beginPath();
  rr(ctx, wx, wy, ww, wh, 8);
  ctx.clip();
  // langit
  const glass = ctx.createLinearGradient(wx, wy, wx, wy + wh);
  glass.addColorStop(0, warm ? '#ffbf7d' : '#bfe6f2');
  glass.addColorStop(0.55, warm ? '#ff9455' : '#8fcbe0');
  glass.addColorStop(1, warm ? '#e2673f' : '#6aa9c4');
  ctx.fillStyle = glass;
  ctx.fillRect(wx, wy, ww, wh);
  // matahari + halo
  const sunX = wx + ww * 0.66;
  const sunY = wy + wh * 0.5;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, wh * 0.46);
  halo.addColorStop(0, warm ? 'rgba(255,246,210,0.85)' : 'rgba(255,255,235,0.7)');
  halo.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(wx, wy, ww, wh);
  outlined(ctx, () => ctx.arc(sunX, sunY, wh * 0.14, 0, Math.PI * 2), '#ffe9a3', 2.4, 'rgba(180,120,50,0.45)');
  // bukit jauh
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(wx, wy + wh * 0.66);
    ctx.quadraticCurveTo(wx + ww * 0.3, wy + wh * 0.5, wx + ww * 0.62, wy + wh * 0.63);
    ctx.quadraticCurveTo(wx + ww * 0.85, wy + wh * 0.72, wx + ww, wy + wh * 0.62);
    ctx.lineTo(wx + ww, wy + wh);
    ctx.lineTo(wx, wy + wh);
    ctx.closePath();
  }, warm ? 'rgba(122,74,66,0.55)' : 'rgba(74,116,96,0.5)', 0);
  // air + pantulan
  ctx.fillStyle = warm ? 'rgba(196,92,58,0.55)' : 'rgba(88,150,168,0.5)';
  ctx.fillRect(wx, wy + wh * 0.7, ww, wh * 0.3);
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = '#ffe9b0';
  for (let i = 0; i < 4; i++) {
    const ry = wy + wh * (0.74 + i * 0.07);
    ctx.fillRect(sunX - wh * (0.16 - i * 0.02), ry, wh * (0.32 - i * 0.05), 3);
  }
  ctx.restore();
  // semak tepi air + tiga burung
  ctx.fillStyle = warm ? 'rgba(58,86,52,0.85)' : 'rgba(52,96,70,0.8)';
  ctx.beginPath();
  ctx.moveTo(wx - 2, wy + wh);
  ctx.quadraticCurveTo(wx + ww * 0.05, wy + wh * 0.8, wx + ww * 0.12, wy + wh * 0.87);
  ctx.quadraticCurveTo(wx + ww * 0.19, wy + wh * 0.76, wx + ww * 0.26, wy + wh * 0.9);
  ctx.lineTo(wx + ww * 0.28, wy + wh);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.strokeStyle = warm ? 'rgba(64,40,30,0.85)' : 'rgba(42,70,58,0.85)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const [bx, by, sc] of [[0.44, 0.2, 1], [0.56, 0.28, 0.8], [0.5, 0.35, 0.66]]) {
    const cx2 = wx + ww * bx;
    const cy2 = wy + wh * by;
    ctx.beginPath();
    ctx.moveTo(cx2 - 8 * sc, cy2);
    ctx.quadraticCurveTo(cx2 - 3.4 * sc, cy2 - 6 * sc, cx2, cy2);
    ctx.quadraticCurveTo(cx2 + 3.4 * sc, cy2 - 6 * sc, cx2 + 8 * sc, cy2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
  // kusen + palang
  outlined(ctx, () => rr(ctx, wx, wy, ww, wh, 8), null, 6, warm ? '#7a4a28' : '#8a5733');
  ink(ctx, 4.5, warm ? '#6d3f22' : '#7d4d2c');
  ctx.beginPath();
  ctx.moveTo(wx + ww / 2, wy + 4); ctx.lineTo(wx + ww / 2, wy + wh - 4);
  ctx.moveTo(wx + 4, wy + wh * 0.42); ctx.lineTo(wx + ww - 4, wy + wh * 0.42);
  ctx.stroke();
  // ambang
  outlined(ctx, () => rr(ctx, wx - 8, wy + wh - 4, ww + 16, 11, 4), warm ? '#8a5730' : '#9c663c', 3, 'rgba(40,22,12,0.9)');
  // gorden ikat (kiri & kanan)
  outlined(ctx, () => rr(ctx, wx - 18, wy - 14, ww + 36, 8, 4), '#6b4426', 2.6, 'rgba(40,22,12,0.85)');
  for (const dir of [-1, 1]) {
    const ox = dir < 0 ? wx : wx + ww;
    const inner = dir < 0 ? ww * 0.3 : -ww * 0.3;
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(ox + inner * 0.06, wy - 12);
      ctx.lineTo(ox - dir * 4, wy - 12);
      ctx.quadraticCurveTo(ox + dir * 12, wy + wh * 0.32, ox + dir * 15, wy + wh * 0.55);
      ctx.quadraticCurveTo(ox + dir * 7, wy + wh * 0.8, ox + dir * 11, wy + wh + 24);
      ctx.lineTo(ox + inner * 0.92, wy + wh + 24);
      ctx.quadraticCurveTo(ox + inner * 0.68, wy + wh * 0.56, ox + inner * 0.54, wy + wh * 0.34);
      ctx.quadraticCurveTo(ox + inner * 0.34, wy + wh * 0.1, ox + inner * 0.06, wy - 12);
      ctx.closePath();
    }, warm ? '#cf6446' : '#c24f3c', 3.2, 'rgba(74,34,20,0.9)');
    // ikat di pinggang gorden (tepat di tengah panel)
    const outerE = ox + dir * 15;
    const innerE = ox + inner * 0.68;
    const tieMid = (outerE + innerE) / 2;
    const tieW = Math.abs(innerE - outerE) + 6;
    outlined(ctx, () => rr(ctx, tieMid - tieW / 2, wy + wh * 0.525, tieW, 12, 6),
      warm ? '#f4c47c' : '#eab97a', 2.2, 'rgba(84,46,24,0.85)');
    // simpul kecil di sisi luar
    outlined(ctx, () => ctx.arc(outerE + dir * 6, wy + wh * 0.585, 5.5, 0, Math.PI * 2),
      warm ? '#f4c47c' : '#eab97a', 2, 'rgba(84,46,24,0.8)');
    // lipatan
    ink(ctx, 1.8, 'rgba(74,34,20,0.32)');
    ctx.beginPath();
    ctx.moveTo(ox + inner * 0.42, wy - 6);
    ctx.quadraticCurveTo(ox + inner * 0.62 + dir * 5, wy + wh * 0.42, ox + inner * 0.5, wy + wh + 14);
    ctx.stroke();
  }

  // papan nama
  const sw = Math.min(w * 0.3, 340);
  const sx = w * 0.5 - sw / 2;
  const sy = h * 0.035;
  const sh = sw * 0.19;
  ink(ctx, 2.6, 'rgba(40,22,12,0.8)');
  ctx.beginPath();
  ctx.moveTo(sx + sw * 0.18, 0); ctx.lineTo(sx + sw * 0.2, sy);
  ctx.moveTo(sx + sw * 0.82, 0); ctx.lineTo(sx + sw * 0.8, sy);
  ctx.stroke();
  outlined(ctx, () => rr(ctx, sx, sy, sw, sh, 12), warm ? '#8a5728' : '#a06838', 4.5, 'rgba(40,22,12,0.92)');
  ctx.save();
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = '#ffe6b8';
  rr(ctx, sx + 9, sy + 7, sw - 18, 4, 2); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let fs = Math.round(sh * 0.62);
  const label = 'WARUNG SELLY';
  ctx.font = `bold ${fs}px Georgia, "Times New Roman", serif`;
  while (fs > 9 && ctx.measureText(label).width > sw * 0.82) {
    fs -= 1;
    ctx.font = `bold ${fs}px Georgia, "Times New Roman", serif`;
  }
  ctx.fillStyle = 'rgba(60,32,12,0.55)';
  ctx.fillText(label, w * 0.5 + 2, sy + sh * 0.54 + 2);
  ctx.fillStyle = '#ffeec6';
  ctx.fillText(label, w * 0.5, sy + sh * 0.52);
  ctx.restore();
  // ring tali di tepi atas papan
  for (const rx2 of [sx + sw * 0.18, sx + sw * 0.82]) {
    outlined(ctx, () => ctx.arc(rx2, sy + 2, 3.4, 0, Math.PI * 2), '#d8c3a0', 1.8, 'rgba(40,22,12,0.85)');
  }

  // lampu gantung
  const lx = w * 0.29;
  const ly = h * 0.17;
  ink(ctx, 2.6, 'rgba(40,22,12,0.85)');
  ctx.beginPath();
  ctx.moveTo(lx, 0);
  ctx.quadraticCurveTo(lx + 5, ly * 0.55, lx, ly - 26);
  ctx.stroke();
  outlined(ctx, () => rr(ctx, lx - 7, ly - 34, 14, 10, 3), '#6c4a2c', 2.2, 'rgba(40,22,12,0.85)');
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(lx - 34, ly + 26);
    ctx.lineTo(lx - 12, ly - 22);
    ctx.quadraticCurveTo(lx, ly - 30, lx + 12, ly - 22);
    ctx.lineTo(lx + 34, ly + 26);
    ctx.closePath();
  }, warm ? '#e79b4e' : '#efa95c', 4, 'rgba(40,22,12,0.92)');
  // sorot kap lampu
  ctx.save();
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = '#fff0c8';
  ctx.beginPath();
  ctx.moveTo(lx - 30, ly + 22);
  ctx.lineTo(lx - 10, ly - 18);
  ctx.lineTo(lx - 2, ly - 18);
  ctx.lineTo(lx - 14, ly + 22);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // bibir kap lampu
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(lx, ly + 26, 34, 8, 0, 0, Math.PI * 2);
  }, warm ? '#9c5f2a' : '#a86a32', 2.6, 'rgba(40,22,12,0.9)');
  // bohlam
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(lx, ly + 29, 9, 8, 0, 0, Math.PI * 2);
  }, '#fffbe0', 2, 'rgba(150,110,50,0.75)');

  // papan menu (kanan atas, kiri dari panel samping)
  const mx = w * 0.64;
  const my = h * 0.17;
  const mw = w * 0.13;
  const mh = h * 0.21;
  outlined(ctx, () => rr(ctx, mx, my, mw, mh, 8), warm ? '#4d3a28' : '#3f4a44', 4, 'rgba(30,18,10,0.92)');
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = '#000';
  rr(ctx, mx + 6, my + 6, mw - 12, mh - 12, 5); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.textBaseline = 'middle';
  const rows = [['NASI AYAM', '18rb'], ['MIE GORENG', '15rb'], ['ES TEH', '4rb'], ['KOPI', '5rb']];
  ctx.fillStyle = 'rgba(255,214,150,0.95)';
  ctx.font = `bold ${Math.round(mw * 0.1)}px "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('MENU', mx + mw * 0.5, my + mh * 0.11);
  ink(ctx, 1.6, 'rgba(255,214,150,0.5)');
  ctx.beginPath();
  ctx.moveTo(mx + mw * 0.16, my + mh * 0.17);
  ctx.lineTo(mx + mw * 0.84, my + mh * 0.17);
  ctx.stroke();
  rows.forEach(([name, price], i) => {
    const yy = my + mh * (0.28 + i * 0.19);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,242,214,0.92)';
    ctx.font = `bold ${Math.round(mw * 0.072)}px "Segoe UI", Arial, sans-serif`;
    ctx.fillText(name, mx + mw * 0.09, yy);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,196,120,0.95)';
    ctx.fillText(price, mx + mw * 0.91, yy);
  });
  ctx.restore();

  // rak kiri-tengah
  const rx = w * 0.3;
  const ry = h * 0.315;
  const rw = w * 0.28;
  const rh = h * 0.185;
  outlined(ctx, () => rr(ctx, rx, ry, rw, rh, 6), warm ? '#7d5330' : '#96663c', 3.6, 'rgba(40,22,12,0.92)');
  ctx.save();
  ctx.globalAlpha = 0.1;
  ctx.fillStyle = '#2a1608';
  ctx.fillRect(rx + 4, ry + 4, rw - 8, rh);
  ctx.restore();
  // papan rak
  for (let i = 1; i <= 2; i++) {
    const yy = ry + (rh / 3) * i;
    outlined(ctx, () => rr(ctx, rx + 4, yy - 3, rw - 8, 6, 3), warm ? '#a9764a' : '#b98553', 2, 'rgba(40,22,12,0.7)');
  }
  // toples
  const jars = [
    [rx + rw * 0.12, ry + rh * 0.2, 15, '#cfe6ea', '#e0523c'],
    [rx + rw * 0.28, ry + rh * 0.2, 12, '#cfe6ea', '#e8b64a'],
    [rx + rw * 0.45, ry + rh * 0.21, 16, '#d9e9ec', '#8a5a2a'],
    [rx + rw * 0.16, ry + rh * 0.53, 13, '#cfe6ea', '#5aa864'],
    [rx + rw * 0.33, ry + rh * 0.54, 14, '#d9e9ec', '#d94f35'],
  ];
  for (const [jx, jy, r, glassC, content] of jars) {
    outlined(ctx, () => rr(ctx, jx - r, jy - r, r * 2, r * 2.05, r * 0.5), glassC, 2.6, 'rgba(50,34,20,0.8)');
    ctx.save();
    ctx.beginPath();
    rr(ctx, jx - r + 2, jy - r * 0.25, r * 2 - 4, r * 1.6, r * 0.4);
    ctx.clip();
    ctx.fillStyle = content;
    ctx.fillRect(jx - r, jy - r, r * 2, r * 2);
    ctx.restore();
    outlined(ctx, () => rr(ctx, jx - r * 0.8, jy - r * 1.28, r * 1.6, r * 0.45, 3), '#8a5a2a', 2.2, 'rgba(50,34,20,0.8)');
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(jx - r * 0.4, jy - r * 0.3, r * 0.2, r * 0.5, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // tumpukan piring
  for (let i = 0; i < 4; i++) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(rx + rw * 0.62, ry + rh * 0.72 - i * h * 0.011, 20, 6, 0, 0, Math.PI * 2);
    }, i % 2 ? '#f4ecd8' : '#fff8e8', 2, 'rgba(60,40,22,0.55)');
  }
  // teko besar
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(rx + rw * 0.8, ry + rh * 0.66, 22, 18, 0, 0, Math.PI * 2);
  }, '#c9703f', 3, 'rgba(60,34,18,0.85)');
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(rx + rw * 0.8 + 18, ry + rh * 0.6);
    ctx.quadraticCurveTo(rx + rw * 0.8 + 34, ry + rh * 0.56, rx + rw * 0.8 + 32, ry + rh * 0.44);
  }, null, 4, 'rgba(60,34,18,0.85)');
  outlined(ctx, () => rr(ctx, rx + rw * 0.8 - 8, ry + rh * 0.48, 16, 5, 2), '#8a4a26', 2, 'rgba(60,34,18,0.85)');

  // meja
  const table = ctx.createLinearGradient(0, tableY, 0, h);
  table.addColorStop(0, warm ? '#b98450' : '#c9955f');
  table.addColorStop(0.25, warm ? '#a0703f' : '#b58450');
  table.addColorStop(1, warm ? '#6e4726' : '#845531');
  ctx.fillStyle = table;
  ctx.fillRect(0, tableY, w, h - tableY);
  // tepi meja
  outlined(ctx, () => rr(ctx, -10, tableY - 6, w + 20, 14, 5), warm ? '#8a5a30' : '#a5713f', 3, 'rgba(52,30,16,0.9)');
  // urat kayu
  ctx.save();
  ctx.strokeStyle = 'rgba(80,48,24,0.22)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 9; i++) {
    const yy = tableY + 12 + ((i + 1) / 10) * (h - tableY);
    ctx.beginPath();
    ctx.moveTo(-10, yy);
    for (let x = 0; x <= w; x += 26) ctx.lineTo(x, yy + Math.sin(x * 0.012 + i * 1.3) * 3);
    ctx.stroke();
  }
  ctx.restore();

  // tikar anyaman tempat piring
  const matR = Math.min(w * 0.14, h * 0.19);
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(w * 0.47, tableY + (h - tableY) * 0.52, matR * 1.25, matR * 0.62, 0, 0, Math.PI * 2);
  }, warm ? '#c9a066' : '#d3ab74', 3, 'rgba(70,44,22,0.7)');
  ctx.save();
  ctx.strokeStyle = 'rgba(120,80,40,0.35)';
  ctx.lineWidth = 1.4;
  for (let i = 1; i < 5; i++) {
    ctx.beginPath();
    ctx.ellipse(w * 0.47, tableY + (h - tableY) * 0.52, matR * 1.25 * (i / 5), matR * 0.62 * (i / 5), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // mangkuk sambal (kiri)
  const bx = w * 0.085;
  const by = tableY + (h - tableY) * 0.42;
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(bx, by, 34, 13, 0, 0, Math.PI * 2);
  }, '#fbf3e2', 3, 'rgba(70,44,22,0.8)');
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(bx, by - 2, 23, 8.5, 0, 0, Math.PI * 2);
  }, '#d94f35', 2, 'rgba(120,40,24,0.7)');
  ctx.save();
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = '#ffb199';
  ctx.beginPath();
  ctx.ellipse(bx - 7, by - 4, 6, 2.4, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // es teh (kanan, di luar panel?)
  const gx = w * 0.72;
  const gy = tableY + (h - tableY) * 0.3;
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(gx - 19, gy);
    ctx.lineTo(gx + 19, gy);
    ctx.lineTo(gx + 14, gy + 52);
    ctx.lineTo(gx - 14, gy + 52);
    ctx.closePath();
  }, 'rgba(236,250,252,0.9)', 3, 'rgba(60,44,30,0.8)');
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(gx - 17, gy + 14);
  ctx.lineTo(gx + 17, gy + 14);
  ctx.lineTo(gx + 13, gy + 50);
  ctx.lineTo(gx - 13, gy + 50);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = '#b96a33';
  ctx.fillRect(gx - 20, gy + 14, 40, 40);
  ctx.restore();
  // es batu
  outlined(ctx, () => rr(ctx, gx - 11, gy + 18, 10, 9, 3), 'rgba(255,255,255,0.75)', 1.6, 'rgba(120,140,150,0.5)');
  outlined(ctx, () => rr(ctx, gx + 1, gy + 24, 9, 8, 3), 'rgba(255,255,255,0.7)', 1.6, 'rgba(120,140,150,0.5)');
  // sedotan
  outlined(ctx, () => rr(ctx, gx + 4, gy - 22, 4, 26, 2), '#e0523c', 1.8, 'rgba(90,30,20,0.7)');

  // serbet lipat + sumpit (kanan tikar)
  ctx.save();
  ctx.translate(w * 0.615, tableY + (h - tableY) * 0.74);
  ctx.rotate(-0.16);
  outlined(ctx, () => rr(ctx, -26, -13, 52, 26, 4), '#fdf6e6', 2.6, 'rgba(90,66,40,0.55)');
  ink(ctx, 1.6, 'rgba(180,150,110,0.8)');
  ctx.beginPath();
  ctx.moveTo(-20, -3);
  ctx.lineTo(20, -3);
  ctx.stroke();
  ctx.restore();
  for (let i = 0; i < 2; i++) {
    ctx.save();
    ctx.translate(w * 0.585 + i * 7, tableY + (h - tableY) * 0.615);
    ctx.rotate(-0.32);
    outlined(ctx, () => rr(ctx, 0, 0, 4.5, h * 0.075, 2.2), i ? '#d8b483' : '#e2c196', 2, 'rgba(90,60,30,0.7)');
    ctx.restore();
  }
  // gelas kosong di kiri tikar
  {
    const vx = w * 0.3;
    const vy = tableY + (h - tableY) * 0.34;
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(vx - 13, vy);
      ctx.lineTo(vx + 13, vy);
      ctx.lineTo(vx + 9, vy + 34);
      ctx.lineTo(vx - 9, vy + 34);
      ctx.closePath();
    }, 'rgba(240,250,252,0.8)', 2.8, 'rgba(60,44,30,0.7)');
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(vx, vy + 2, 13, 4.5, 0, 0, Math.PI * 2);
    }, 'rgba(210,235,240,0.65)', 2, 'rgba(60,44,30,0.55)');
  }
}

function warungLive(ctx, { w, h, t, hour }) {
  const warm = hour > 16.5 || hour < 6.5;
  const tableY = h * 0.53;
  const lx = w * 0.29;
  const ly = h * 0.185;

  // nyala lampu berdenyut
  ctx.save();
  const glow = ctx.createRadialGradient(lx, ly + 20, 0, lx, ly + 20, h * (0.62 + Math.sin(t * 1.7) * 0.02));
  glow.addColorStop(0, warm ? 'rgba(255,214,150,0.42)' : 'rgba(255,226,170,0.3)');
  glow.addColorStop(0.32, warm ? 'rgba(255,190,120,0.14)' : 'rgba(255,210,150,0.1)');
  glow.addColorStop(1, 'rgba(255,180,110,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  // uap makanan (di atas piring di tengah meja)
  ctx.save();
  const baseX = w * 0.47;
  const baseY = tableY + (h - tableY) * 0.3;
  for (let i = 0; i < 3; i++) {
    const phase = (t * 0.35 + i * 0.33) % 1;
    const y = baseY - phase * h * 0.16;
    const x = baseX + Math.sin(t * 1.2 + i * 2) * 12 + (i - 1) * 18;
    ctx.globalAlpha = (1 - phase) * 0.22;
    ctx.strokeStyle = '#fff6e2';
    ctx.lineWidth = 6 - i;
    ctx.beginPath();
    ctx.moveTo(x, y + 14);
    ctx.bezierCurveTo(x - 12, y + 4, x + 12, y - 6, x - 4, y - 18);
    ctx.stroke();
  }
  ctx.restore();

  // debu berkilau di sorot lampu
  ctx.save();
  for (let i = 0; i < 12; i++) {
    const px = lx + Math.sin(t * 0.4 + i * 2.1) * w * 0.12;
    const py = ly + 30 + ((i * 53 + t * 12) % (tableY - ly));
    ctx.globalAlpha = 0.12 + 0.1 * Math.sin(t * 1.4 + i);
    ctx.fillStyle = '#ffe9bd';
    ctx.beginPath();
    ctx.arc(px, py, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/*  Pembungkus: cache lapisan diam + lapisan hidup                     */
/* ------------------------------------------------------------------ */

function makeLayer(key, w, h, draw) {
  if (typeof document === 'undefined' || !document.createElement) return null;
  const k = `${PAINT_V}|${key}|${Math.round(w)}x${Math.round(h)}`;
  const hit = layerCache.get(k);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w));
  cv.height = Math.max(1, Math.round(h));
  const c = cv.getContext('2d');
  if (!c) return null;
  draw(c, { w: cv.width, h: cv.height });
  if (layerCache.size > 6) layerCache.clear();
  layerCache.set(k, cv);
  return cv;
}

function paintWithLayer(ctx, opts, key, staticDraw, liveDraw) {
  const { w, h, hour = 10 } = opts;
  const bucket = Math.round(hour * 2) / 2;      // warna berubah tiap 30 menit game
  const layer = makeLayer(`${key}|${bucket}`, w, h, (c, size) => staticDraw(c, { ...size, hour: bucket }));
  if (layer) ctx.drawImage(layer, 0, 0, w, h);
  else staticDraw(ctx, { w, h, hour });
  liveDraw(ctx, opts);
}

/** Pemandangan air: langit, bukit, tepian berpohon, air, dermaga. */
export function paintWaterScene(ctx, opts = {}) {
  paintWithLayer(ctx, opts, 'water', waterStatic, waterLive);
}

/** Latar warung: dinding bambu, jendela, papan nama, rak, meja. */
export function paintWarungScene(ctx, opts = {}) {
  paintWithLayer(ctx, opts, 'warung', warungStatic, warungLive);
}

/* ------------------------------------------------------------------ */
/*  Meja kerja: ruang kantor + monitor yang sedang kamu tatap          */
/* ------------------------------------------------------------------ */

/**
 * Geometri bingkai layar (dipakai juga oleh CSS `.desk`).
 * Harus sama dengan `--desk-x/y/w/h` di index.html.
 */
export function deskFrame(w) {
  return w < 760
    ? { x: 0.02, y: 0.028, w: 0.96, h: 0.735 }
    : { x: 0.07, y: 0.06, w: 0.86, h: 0.655 };
}

function deskStatic(ctx, { w, h, hour, powered = true }) {
  const warm = hour > 16.5 || hour < 6.5;
  const f = deskFrame(w);
  const sx = f.x * w;
  const sy = f.y * h;
  const sw = f.w * w;
  const sh = f.h * h;
  const bez = Math.max(9, Math.min(18, w * 0.011));
  const chin = bez * 2.2;
  const deskY = sy + sh + chin + Math.max(40, h * 0.085);

  // ---- dinding ----
  const wall = ctx.createLinearGradient(0, 0, 0, deskY);
  wall.addColorStop(0, warm ? '#e7d3ae' : '#e8ddc8');
  wall.addColorStop(0.55, warm ? '#dcc39a' : '#ddd0b7');
  wall.addColorStop(1, warm ? '#c8a97e' : '#cbb99a');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, deskY);
  // garis panel dinding
  ink(ctx, 2, 'rgba(120,88,52,0.18)');
  for (let i = 1; i < 6; i++) {
    const gx = (w / 6) * i;
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, deskY);
    ctx.stroke();
  }
  // cahaya jendela dari kiri
  const glow = ctx.createRadialGradient(w * 0.06, h * 0.22, 10, w * 0.06, h * 0.22, w * 0.42);
  glow.addColorStop(0, warm ? 'rgba(255,214,150,0.55)' : 'rgba(255,246,214,0.5)');
  glow.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, deskY);

  // ---- tanaman di kiri (daun mengintip di atas monitor) ----
  const potX = w * 0.045;
  const potY = deskY - h * 0.015;
  const leafC = warm ? '#3f7a4a' : '#3f8a55';
  const leafC2 = warm ? '#4f8f57' : '#4c9a62';
  const rimY = potY - h * 0.06;
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI * 0.92 + i * 0.36;
    const len = h * (0.085 + (i % 2) * 0.022);
    const lx = potX + Math.cos(a) * len * 0.62;
    const ly = rimY + Math.sin(a) * len * 0.72;
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(lx, ly, len * 0.46, len * 0.24, a + Math.PI / 2, 0, Math.PI * 2);
    }, i % 2 ? leafC : leafC2, 2.8, 'rgba(28,56,34,0.9)');
    ink(ctx, 1.6, 'rgba(24,52,30,0.5)');
    ctx.beginPath();
    ctx.moveTo(potX, rimY);
    ctx.lineTo(potX + Math.cos(a) * len * 0.85, rimY + Math.sin(a) * len * 0.95);
    ctx.stroke();
  }
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(potX - w * 0.03, rimY);
    ctx.lineTo(potX + w * 0.03, rimY);
    ctx.lineTo(potX + w * 0.021, potY + h * 0.02);
    ctx.lineTo(potX - w * 0.021, potY + h * 0.02);
    ctx.closePath();
  }, warm ? '#c96a44' : '#d07a52', 3.2, 'rgba(90,40,24,0.92)');
  outlined(ctx, () => rr(ctx, potX - w * 0.033, rimY - 7, w * 0.066, 10, 4), warm ? '#b35c3a' : '#bb6a46', 2.6, 'rgba(90,40,24,0.85)');

  // ---- monitor: badan + bezel ----
  const mx = sx - bez;
  const my = sy - bez;
  const mw = sw + bez * 2;
  const mh = sh + bez * 2 + chin;
  // bayangan monitor di dinding
  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = '#4a3018';
  rr(ctx, mx + 10, my + 16, mw, mh, 22);
  ctx.fill();
  ctx.restore();
  // kabel
  ink(ctx, 4, 'rgba(58,40,26,0.75)');
  ctx.beginPath();
  ctx.moveTo(mx + mw - 24, my + mh - 6);
  ctx.bezierCurveTo(mx + mw + 30, my + mh + 30, mx + mw + 10, deskY - 6, mx + mw + 44, deskY + 2);
  ctx.stroke();
  // badan monitor
  outlined(ctx, () => rr(ctx, mx, my, mw, mh, 18), '#3b3f46', 4.5, 'rgba(22,24,28,0.95)');
  // kilau plastik
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#ffffff';
  rr(ctx, mx + 6, my + 5, mw - 12, 7, 4);
  ctx.fill();
  ctx.restore();
  // kaca layar (di dalam ini DOM desktop dipasang)
  const glass = ctx.createLinearGradient(sx, sy, sx + sw, sy + sh);
  glass.addColorStop(0, warm ? '#243447' : '#1d2b3a');
  glass.addColorStop(0.55, '#16212c');
  glass.addColorStop(1, '#0e1721');
  ctx.fillStyle = glass;
  rr(ctx, sx, sy, sw, sh, 8);
  ctx.fill();
  // pantulan kaca
  ctx.save();
  rr(ctx, sx, sy, sw, sh, 8);
  ctx.clip();
  if (powered) {
    // cahaya desktop di balik kaca: kaca terlihat menyala, bukan mati
    const onGlow = ctx.createRadialGradient(sx + sw * 0.22, sy + sh * 0.16, 8, sx + sw * 0.22, sy + sh * 0.16, sw * 0.7);
    onGlow.addColorStop(0, 'rgba(96,168,214,0.34)');
    onGlow.addColorStop(0.5, 'rgba(58,104,142,0.16)');
    onGlow.addColorStop(1, 'rgba(20,40,60,0)');
    ctx.fillStyle = onGlow;
    ctx.fillRect(sx, sy, sw, sh);
    const warmGlow = ctx.createRadialGradient(sx + sw * 0.1, sy + sh * 0.95, 8, sx + sw * 0.1, sy + sh * 0.95, sw * 0.5);
    warmGlow.addColorStop(0, 'rgba(214,148,96,0.14)');
    warmGlow.addColorStop(1, 'rgba(214,148,96,0)');
    ctx.fillStyle = warmGlow;
    ctx.fillRect(sx, sy, sw, sh);
  } else {
    // layar mati: kaca lebih gelap, cuma mantul cahaya ruangan
    ctx.fillStyle = 'rgba(8,12,18,0.42)';
    ctx.fillRect(sx, sy, sw, sh);
  }
  ctx.globalAlpha = powered ? 0.1 : 0.05;
  ctx.fillStyle = '#cfe6ff';
  ctx.beginPath();
  ctx.moveTo(sx - sw * 0.1, sy + sh * 0.62);
  ctx.lineTo(sx + sw * 0.5, sy - sh * 0.2);
  ctx.lineTo(sx + sw * 0.78, sy - sh * 0.2);
  ctx.lineTo(sx + sw * 0.12, sy + sh * 1.0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // dagu monitor: merek + LED
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const chinY = sy + sh + chin * 0.52;
  ctx.fillStyle = 'rgba(226,232,238,0.6)';
  ctx.font = `bold ${Math.round(chin * 0.7)}px "Segoe UI", Arial, sans-serif`;
  ctx.fillText('KLS', sx + sw * 0.5, chinY);
  ctx.restore();
  outlined(ctx, () => ctx.arc(sx + sw - 22, chinY, 3.4, 0, Math.PI * 2),
    powered ? '#7ad0a0' : '#4a4f57', 1.6, 'rgba(20,30,40,0.8)');
  // ---- kaki monitor ----
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(w * 0.47, sy + sh + chin);
    ctx.lineTo(w * 0.53, sy + sh + chin);
    ctx.lineTo(w * 0.545, deskY - 8);
    ctx.lineTo(w * 0.455, deskY - 8);
    ctx.closePath();
  }, '#4a4f57', 3.4, 'rgba(22,24,28,0.9)');
  outlined(ctx, () => rr(ctx, w * 0.42, deskY - 12, w * 0.16, 14, 6), '#3f444b', 3.4, 'rgba(22,24,28,0.92)');

  // ---- permukaan meja ----
  const top = ctx.createLinearGradient(0, deskY, 0, h);
  top.addColorStop(0, warm ? '#b07a44' : '#bb874f');
  top.addColorStop(1, warm ? '#8d5c30' : '#9a6a3c');
  ctx.fillStyle = top;
  ctx.fillRect(0, deskY, w, h - deskY);
  // tepi meja tebal
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(0, deskY);
    ctx.lineTo(w, deskY);
  }, null, 3, 'rgba(60,36,18,0.75)');
  // serat kayu
  ink(ctx, 1.8, 'rgba(70,42,22,0.22)');
  for (let i = 0; i < 5; i++) {
    const gy = deskY + ((h - deskY) / 5) * (i + 0.5);
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.bezierCurveTo(w * 0.3, gy + 4, w * 0.7, gy - 4, w, gy + 2);
    ctx.stroke();
  }

  // ---- papan ketik ----
  const kbW = Math.min(w * 0.34, 420);
  const kbH = Math.max(34, h * 0.075);
  const kbX = w * 0.5 - kbW / 2;
  const kbY = deskY + Math.max(10, h * 0.022);
  outlined(ctx, () => rr(ctx, kbX, kbY, kbW, kbH, 10), '#b8ac93', 3.4, 'rgba(50,36,22,0.9)');
  ctx.save();
  const cols = 14;
  const rows = 3;
  const gapX = kbW / cols;
  const gapY = kbH / (rows + 0.35);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const kx = kbX + gapX * (c + 0.12);
      const ky = kbY + gapY * (r + 0.28);
      ctx.fillStyle = r === 0 ? '#fffaf0' : '#f4ecdc';
      rr(ctx, kx, ky, gapX * 0.76, gapY * 0.62, 3);
      ctx.fill();
    }
  }
  // spasi
  ctx.fillStyle = '#fffaf0';
  rr(ctx, kbX + kbW * 0.32, kbY + gapY * 3.3, kbW * 0.36, gapY * 0.5, 3);
  ctx.fill();
  ctx.restore();

  // ---- mouse ----
  const msX = kbX + kbW + w * 0.045;
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(msX, kbY + kbH * 0.45, w * 0.022, kbH * 0.52, 0, 0, Math.PI * 2);
  }, '#efe9dc', 3, 'rgba(60,44,28,0.85)');
  ink(ctx, 1.8, 'rgba(90,70,50,0.55)');
  ctx.beginPath();
  ctx.moveTo(msX, kbY + kbH * 0.1);
  ctx.lineTo(msX, kbY + kbH * 0.34);
  ctx.stroke();

  // ---- mug + uap ----
  const mgX = kbX - w * 0.05;
  const mgY = kbY + kbH * 0.12;
  const mgR = Math.max(16, w * 0.019);
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(mgX + mgR + 6, mgY + mgR * 0.9, mgR * 0.6, mgR * 0.55, 0, -1.2, 1.2);
    ctx.stroke();
  }, null, 5, 'rgba(60,44,28,0.85)');
  outlined(ctx, () => rr(ctx, mgX - mgR, mgY, mgR * 2, mgR * 1.9, 6), warm ? '#e46f52' : '#d9614a', 3.4, 'rgba(70,30,20,0.9)');
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(mgX, mgY, mgR, mgR * 0.34, 0, 0, Math.PI * 2);
  }, '#5a3a24', 2.6, 'rgba(50,28,14,0.9)');

  // ---- catatan tempel di meja ----
  [['#ffd76a', -0.13], ['#ffb3a7', 0.05], ['#a9dcb2', 0.22]].forEach(([c, rot], i) => {
    ctx.save();
    ctx.translate(w * (0.175 + i * 0.014), deskY + (h - deskY) * 0.32 + i * 5);
    ctx.rotate(rot);
    outlined(ctx, () => rr(ctx, -19, -19, 38, 38, 3), c, 2.6, 'rgba(60,40,20,0.65)');
    ink(ctx, 1.6, 'rgba(60,40,20,0.4)');
    ctx.beginPath();
    ctx.moveTo(-12, -6); ctx.lineTo(12, -6);
    ctx.moveTo(-12, 2); ctx.lineTo(6, 2);
    ctx.stroke();
    ctx.restore();
  });

  // ---- buku catatan + pensil (kiri) ----
  const nbX = w * 0.08;
  const nbY = deskY + (h - deskY) * 0.5;
  ctx.save();
  ctx.translate(nbX, nbY);
  ctx.rotate(-0.07);
  outlined(ctx, () => rr(ctx, -60, -22, 120, 46, 5), '#fdf6e6', 3, 'rgba(60,44,28,0.8)');
  ink(ctx, 1.6, 'rgba(150,120,84,0.7)');
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-48, -10 + i * 12);
    ctx.lineTo(40, -10 + i * 12);
    ctx.stroke();
  }
  ctx.save();
  ctx.rotate(0.28);
  outlined(ctx, () => rr(ctx, -34, 16, 92, 8, 4), '#f2b33d', 2.4, 'rgba(90,60,20,0.8)');
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(58, 16);
    ctx.lineTo(70, 20);
    ctx.lineTo(58, 24);
    ctx.closePath();
  }, '#efe0c8', 1.8, 'rgba(90,60,20,0.75)');
  ctx.restore();
  ctx.restore();

  // ---- tumpukan berkas (kanan) ----
  const fX = w * 0.885;
  const fY = deskY + (h - deskY) * 0.42;
  for (let i = 0; i < 3; i++) {
    outlined(ctx, () => rr(ctx, fX - 52 + i * 3, fY + i * 8, 104, 12, 3),
      i === 2 ? '#f6e7c6' : '#fdf6e6', 2.6, 'rgba(60,44,28,0.75)');
  }
  outlined(ctx, () => rr(ctx, fX - 40, fY + 26, 84, 10, 3), '#cfe4f2', 2.4, 'rgba(50,74,90,0.8)');
}

function deskLive(ctx, { w, h, t, powered = true }) {
  // uap mug pelan-pelan naik
  const f = deskFrame(w);
  const sy = f.y * h;
  const sh = f.h * h;
  const bez = Math.max(9, Math.min(18, w * 0.011));
  const chin = bez * 2.2;
  const deskY = sy + sh + chin + Math.max(40, h * 0.085);
  const kbW = Math.min(w * 0.34, 420);
  const kbH = Math.max(34, h * 0.075);
  const kbX = w * 0.5 - kbW / 2;
  const kbY = deskY + Math.max(10, h * 0.022);
  const mgX = kbX - w * 0.05;
  const mgY = kbY + kbH * 0.12;
  const mgR = Math.max(16, w * 0.019);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const ph = (t * 0.3 + i * 0.5) % 1;
    const ox = mgX + (i - 0.5) * mgR * 0.7;
    ctx.globalAlpha = 0.5 * (1 - ph);
    ctx.beginPath();
    ctx.moveTo(ox, mgY - 4);
    ctx.bezierCurveTo(ox - 8, mgY - 16 - ph * 10, ox + 10, mgY - 24 - ph * 16, ox, mgY - 38 - ph * 22);
    ctx.stroke();
  }
  ctx.restore();
  // kedip LED
  if (!powered) return;
  ctx.save();
  ctx.globalAlpha = 0.45 + 0.4 * Math.abs(Math.sin(t * 1.6));
  ctx.fillStyle = '#9df0bd';
  ctx.beginPath();
  ctx.arc(f.x * w + f.w * w - 22, sy + sh + chin * 0.52, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Latar meja kerja: dinding kantor, monitor, papan ketik, mug. */
export function paintDeskScene(ctx, opts = {}) {
  const on = opts.powered !== false;
  paintWithLayer(
    ctx,
    { ...opts, powered: on },
    on ? 'desk' : 'desk-off',
    (c, o) => deskStatic(c, { ...o, powered: on }),
    (c, o) => deskLive(c, { ...o, powered: on }),
  );
}

/* ------------------------------------------------------------------ */
/*  Dapur warung: tempat "Bantu Masak"                                 */
/* ------------------------------------------------------------------ */

function kitchenStatic(ctx, { w, h, hour }) {
  const warm = hour > 16.5 || hour < 6.5;
  const stoveY = h * 0.6;

  // ---- dinding: krem hangat + ubin di belakang kompor ----
  const wall = ctx.createLinearGradient(0, 0, 0, stoveY);
  wall.addColorStop(0, warm ? '#e6cfa4' : '#efe0c4');
  wall.addColorStop(1, warm ? '#cdae80' : '#dfc9a4');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, stoveY);

  // ubin
  const tile = Math.max(46, w * 0.052);
  ctx.save();
  ctx.globalAlpha = 0.5;
  for (let y = stoveY - tile * 3; y < stoveY; y += tile) {
    for (let x = -tile; x < w + tile; x += tile) {
      const off = (Math.round(y / tile) % 2) * tile * 0.5;
      const tx = x + off;
      outlined(ctx, () => rr(ctx, tx + 2, y + 2, tile - 4, tile - 4, 5),
        warm ? 'rgba(226,206,176,0.55)' : 'rgba(246,238,220,0.6)', 1.6, 'rgba(140,108,70,0.35)');
    }
  }
  ctx.restore();

  // ---- jendela dapur (kiri atas) ----
  const wx = w * 0.05;
  const wy = h * 0.09;
  const ww = w * 0.17;
  const wh = h * 0.24;
  ctx.save();
  ctx.beginPath();
  rr(ctx, wx, wy, ww, wh, 6);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
  sky.addColorStop(0, warm ? '#ffc98d' : '#bfe6f4');
  sky.addColorStop(1, warm ? '#f09а5f'.replace('а', 'a') : '#8fc9de');
  ctx.fillStyle = sky;
  ctx.fillRect(wx, wy, ww, wh);
  // dedaunan di luar
  ctx.fillStyle = warm ? 'rgba(74,104,58,0.8)' : 'rgba(66,116,76,0.8)';
  ctx.beginPath();
  ctx.moveTo(wx, wy + wh * 0.72);
  ctx.quadraticCurveTo(wx + ww * 0.3, wy + wh * 0.5, wx + ww * 0.6, wy + wh * 0.74);
  ctx.quadraticCurveTo(wx + ww * 0.8, wy + wh * 0.86, wx + ww, wy + wh * 0.7);
  ctx.lineTo(wx + ww, wy + wh);
  ctx.lineTo(wx, wy + wh);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  outlined(ctx, () => rr(ctx, wx, wy, ww, wh, 6), null, 6, warm ? '#7a4a28' : '#8a5733');
  ink(ctx, 3.6, warm ? '#6d3f22' : '#7d4d2c');
  ctx.beginPath();
  ctx.moveTo(wx + ww / 2, wy + 3); ctx.lineTo(wx + ww / 2, wy + wh - 3);
  ctx.stroke();
  // tirai kecil di atas jendela
  outlined(ctx, () => rr(ctx, wx - 10, wy - 12, ww + 20, 8, 4), '#6b4426', 2.4, 'rgba(40,22,12,0.85)');
  for (const dir of [-1, 1]) {
    const ox = dir < 0 ? wx + 4 : wx + ww - 4;
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(ox, wy - 4);
      ctx.quadraticCurveTo(ox + dir * 16, wy + wh * 0.22, ox + dir * 10, wy + wh * 0.46);
      ctx.lineTo(ox + dir * 2, wy + wh * 0.46);
      ctx.quadraticCurveTo(ox + dir * 6, wy + wh * 0.2, ox, wy - 4);
      ctx.closePath();
    }, warm ? '#d98b52' : '#e0a05e', 2.6, 'rgba(80,44,24,0.85)');
  }

  // ---- rak bumbu (kanan atas) ----
  const sx = w * 0.7;
  const sy = h * 0.13;
  const sw = w * 0.24;
  outlined(ctx, () => rr(ctx, sx, sy, sw, 12, 4), warm ? '#8a5730' : '#96663c', 3, 'rgba(40,22,12,0.9)');
  outlined(ctx, () => rr(ctx, sx + 6, sy + h * 0.14, sw - 12, 12, 4), warm ? '#8a5730' : '#96663c', 3, 'rgba(40,22,12,0.9)');
  const jars = [
    [0.08, '#e0573d', 'cabai'], [0.3, '#e8c95a', 'kunyit'], [0.52, '#b9834d', 'kecap'], [0.74, '#7fb56a', 'daun'],
  ];
  for (const [fx, col] of jars) {
    const jx = sx + sw * fx;
    outlined(ctx, () => rr(ctx, jx, sy - h * 0.075, sw * 0.14, h * 0.075, 5), 'rgba(250,246,238,0.9)', 2.6, 'rgba(60,40,20,0.85)');
    outlined(ctx, () => rr(ctx, jx + 3, sy - h * 0.055, sw * 0.14 - 6, h * 0.05, 3), col, 1.8, 'rgba(80,50,20,0.5)');
    outlined(ctx, () => rr(ctx, jx - 2, sy - h * 0.088, sw * 0.14 + 4, 9, 4), '#6b4426', 2, 'rgba(40,22,12,0.8)');
  }
  // teko di rak bawah
  const tx2 = sx + sw * 0.2;
  const ty2 = sy + h * 0.14;
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(tx2, ty2 - h * 0.03, sw * 0.1, h * 0.035, 0, 0, Math.PI * 2);
  }, '#c96a44', 2.8, 'rgba(70,32,20,0.9)');
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(tx2 - sw * 0.09, ty2 - h * 0.03);
    ctx.quadraticCurveTo(tx2 - sw * 0.16, ty2 - h * 0.05, tx2 - sw * 0.15, ty2 - h * 0.005);
  }, null, 3, 'rgba(70,32,20,0.85)');

  // ---- rel gantung + wajan & sendok (kiri-tengah) ----
  const hx = w * 0.31;
  outlined(ctx, () => rr(ctx, hx - w * 0.13, h * 0.12, w * 0.34, 6, 3), '#6b4426', 2.4, 'rgba(40,22,12,0.85)');
  // wajan menggantung (pegangan ke kanan)
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(hx - w * 0.03, h * 0.27, w * 0.052, h * 0.038, 0.08, 0, Math.PI * 2);
  }, '#4a4f57', 3.2, 'rgba(24,26,30,0.92)');
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(hx - w * 0.03, h * 0.256, w * 0.044, h * 0.024, 0.08, 0, Math.PI * 2);
  }, '#6b727c', 2, 'rgba(24,26,30,0.55)');
  outlined(ctx, () => rr(ctx, hx + w * 0.014, h * 0.262, w * 0.055, 7, 3), '#7a4f2c', 2.2, 'rgba(40,22,12,0.85)');
  ink(ctx, 2, 'rgba(40,22,12,0.7)');
  ctx.beginPath();
  ctx.moveTo(hx - w * 0.03, h * 0.232);
  ctx.lineTo(hx - w * 0.03, h * 0.12);
  ctx.stroke();
  // centong & saringan bergantung di rel
  for (let i = 0; i < 3; i++) {
    const lx2 = hx + w * 0.075 + i * w * 0.032;
    ink(ctx, 1.8, 'rgba(40,22,12,0.6)');
    ctx.beginPath();
    ctx.arc(lx2, h * 0.135, 4, 0, Math.PI * 2);
    ctx.stroke();
    outlined(ctx, () => rr(ctx, lx2 - 2.5, h * 0.14, 5, h * 0.075, 2.5), '#c2c8d0', 2, 'rgba(60,64,70,0.85)');
    if (i === 2) {
      outlined(ctx, () => {
        ctx.beginPath();
        ctx.ellipse(lx2, h * 0.232, w * 0.016, h * 0.016, 0, 0, Math.PI * 2);
      }, '#c2c8d0', 2, 'rgba(60,64,70,0.85)');
    } else {
      outlined(ctx, () => {
        ctx.beginPath();
        ctx.ellipse(lx2, h * 0.228, w * 0.011, h * 0.014, 0, 0, Math.PI * 2);
      }, '#c2c8d0', 2, 'rgba(60,64,70,0.85)');
    }
  }

  // ---- kompor / meja masak ----
  const top = ctx.createLinearGradient(0, stoveY, 0, h);
  top.addColorStop(0, warm ? '#a87244' : '#b8834f');
  top.addColorStop(1, warm ? '#7f5430' : '#8f6137');
  ctx.fillStyle = top;
  ctx.fillRect(0, stoveY, w, h - stoveY);
  ctx.fillStyle = warm ? '#3c4048' : '#444a52';
  ctx.fillRect(0, stoveY, w, Math.max(10, h * 0.018));
  ink(ctx, 3, 'rgba(40,26,14,0.7)');
  ctx.beginPath();
  ctx.moveTo(0, stoveY);
  ctx.lineTo(w, stoveY);
  ctx.stroke();
  // tungku di tengah
  const bx = w * 0.5;
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(bx, stoveY + h * 0.05, w * 0.15, h * 0.03, 0, 0, Math.PI * 2);
  }, '#2f3339', 3.4, 'rgba(18,20,24,0.9)');
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(bx, stoveY + h * 0.045, w * 0.09, h * 0.017, 0, 0, Math.PI * 2);
  }, '#1c1f24', 2.4, 'rgba(18,20,24,0.9)');

  // ---- papan potong + sayur di kanan ----
  const cx = w * 0.8;
  outlined(ctx, () => rr(ctx, cx - w * 0.07, stoveY + h * 0.02, w * 0.15, h * 0.05, 6), '#d8b483', 2.8, 'rgba(70,44,22,0.85)');
  for (let i = 0; i < 3; i++) {
    outlined(ctx, () => ctx.arc(cx - w * 0.03 + i * w * 0.024, stoveY + h * 0.03, w * 0.012, 0, Math.PI * 2), '#6fae5e', 2, 'rgba(30,70,36,0.7)');
  }
  // mangkuk bumbu kiri
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(w * 0.19, stoveY + h * 0.045, w * 0.045, h * 0.018, 0, 0, Math.PI * 2);
  }, '#f2ead8', 2.8, 'rgba(70,50,26,0.8)');

  // ---- lemari bawah + serbet + keranjang ----
  const cabTop = stoveY + h * 0.12;
  outlined(ctx, () => rr(ctx, w * 0.03, cabTop, w * 0.24, h - cabTop - h * 0.02, 8), warm ? '#9a6538' : '#a87345', 3.4, 'rgba(40,22,12,0.9)');
  outlined(ctx, () => rr(ctx, w * 0.73, cabTop, w * 0.24, h - cabTop - h * 0.02, 8), warm ? '#9a6538' : '#a87345', 3.4, 'rgba(40,22,12,0.9)');
  for (const cx2 of [w * 0.15, w * 0.85]) {
    ink(ctx, 2.4, 'rgba(48,28,14,0.55)');
    ctx.beginPath();
    ctx.moveTo(cx2, cabTop + 10);
    ctx.lineTo(cx2, h - h * 0.03);
    ctx.stroke();
    for (const dy of [0.06, 0.16]) {
      outlined(ctx, () => ctx.arc(cx2 + (cx2 < w * 0.5 ? -10 : 10), cabTop + (h - cabTop) * (0.3 + dy), 4, 0, Math.PI * 2), '#e6c58a', 1.8, 'rgba(60,36,16,0.8)');
    }
  }
  // serbet kain di tepi meja
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(w * 0.285, stoveY + 6);
    ctx.lineTo(w * 0.355, stoveY + 6);
    ctx.lineTo(w * 0.35, stoveY + h * 0.1);
    ctx.quadraticCurveTo(w * 0.32, stoveY + h * 0.12, w * 0.29, stoveY + h * 0.1);
    ctx.closePath();
  }, '#e8e2d4', 2.6, 'rgba(70,50,26,0.75)');
  ink(ctx, 1.8, 'rgba(140,120,96,0.6)');
  ctx.beginPath();
  ctx.moveTo(w * 0.295, stoveY + h * 0.028);
  ctx.lineTo(w * 0.345, stoveY + h * 0.028);
  ctx.stroke();
  // keranjang anyaman di kanan
  const byk = h * 0.9;
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(w * 0.58, byk);
    ctx.lineTo(w * 0.7, byk);
    ctx.lineTo(w * 0.685, byk + h * 0.08);
    ctx.lineTo(w * 0.595, byk + h * 0.08);
    ctx.closePath();
  }, warm ? '#c9a06a' : '#d4ac74', 3, 'rgba(70,46,20,0.85)');
  ink(ctx, 1.8, 'rgba(90,60,26,0.45)');
  for (let i = 1; i < 4; i++) {
    const yy = byk + (h * 0.08 / 4) * i;
    ctx.beginPath();
    ctx.moveTo(w * 0.584, yy);
    ctx.lineTo(w * 0.696, yy);
    ctx.stroke();
  }
}

function kitchenLive(ctx, { w, h, t }) {
  const stoveY = h * 0.6;
  const bx = w * 0.5;
  // api tungku
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const ph = Math.sin(t * 6 + i * 1.7) * 0.5 + 0.5;
    const fx = bx + (i - 1) * w * 0.035;
    const fh = h * (0.03 + ph * 0.016);
    const grad = ctx.createLinearGradient(fx, stoveY + h * 0.05, fx, stoveY + h * 0.05 - fh);
    grad.addColorStop(0, 'rgba(255,196,80,0.95)');
    grad.addColorStop(0.6, 'rgba(255,140,60,0.75)');
    grad.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(fx - w * 0.012, stoveY + h * 0.05);
    ctx.quadraticCurveTo(fx - w * 0.004, stoveY + h * 0.05 - fh * 0.7, fx, stoveY + h * 0.05 - fh);
    ctx.quadraticCurveTo(fx + w * 0.004, stoveY + h * 0.05 - fh * 0.7, fx + w * 0.012, stoveY + h * 0.05);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // uap dari wajan
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.28 + i * 0.33) % 1;
    const ox = bx + (i - 1) * w * 0.03;
    ctx.globalAlpha = 0.5 * (1 - ph);
    ctx.beginPath();
    ctx.moveTo(ox, stoveY - h * 0.02);
    ctx.bezierCurveTo(ox - 14, stoveY - h * 0.06 - ph * h * 0.05, ox + 16, stoveY - h * 0.1 - ph * h * 0.08, ox, stoveY - h * 0.14 - ph * h * 0.1);
    ctx.stroke();
  }
  ctx.restore();
  // cahaya api ke dinding
  ctx.save();
  const glow = ctx.createRadialGradient(bx, stoveY + h * 0.03, 6, bx, stoveY + h * 0.03, w * 0.3);
  glow.addColorStop(0, `rgba(255,170,90,${0.16 + Math.sin(t * 5) * 0.04})`);
  glow.addColorStop(1, 'rgba(255,150,70,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, stoveY - h * 0.22, w, h * 0.3);
  ctx.restore();
}

/** Latar dapur warung: ubin, jendela, rak bumbu, tungku berapi. */
export function paintKitchenScene(ctx, opts = {}) {
  paintWithLayer(ctx, opts, 'kitchen', kitchenStatic, kitchenLive);
}

/* ------------------------------------------------------------------ */
/*  Gudang: tempat "Susun Stok"                                        */
/* ------------------------------------------------------------------ */

function storageStatic(ctx, { w, h, hour }) {
  const dark = hour > 18 || hour < 6;
  const floorY = h * 0.66;

  // ---- dinding seng / beton ----
  const wall = ctx.createLinearGradient(0, 0, 0, floorY);
  wall.addColorStop(0, dark ? '#2f3a42' : '#cfd6d8');
  wall.addColorStop(0.6, dark ? '#26303a' : '#bcc4c7');
  wall.addColorStop(1, dark ? '#1d262e' : '#a7b0b3');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, floorY);
  // garis seng vertikal
  ink(ctx, 2, dark ? 'rgba(12,18,24,0.55)' : 'rgba(120,132,138,0.4)');
  for (let x = 0; x < w; x += Math.max(26, w * 0.022)) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, floorY);
    ctx.stroke();
  }
  // balok baja horizontal
  outlined(ctx, () => rr(ctx, 0, h * 0.06, w, h * 0.028, 4), dark ? '#3a464f' : '#8f9aa0', 2.4, 'rgba(40,50,56,0.7)');

  // ---- jendela kecil tinggi (kiri atas) ----
  const wx = w * 0.235;
  const wy = h * 0.1;
  const ww = w * 0.115;
  const wh = h * 0.155;
  const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
  sky.addColorStop(0, dark ? '#26303c' : '#cfe8f3');
  sky.addColorStop(1, dark ? '#1a232c' : '#9dc8dc');
  ctx.fillStyle = sky;
  rr(ctx, wx, wy, ww, wh, 5);
  ctx.fill();
  outlined(ctx, () => rr(ctx, wx, wy, ww, wh, 5), null, 5, 'rgba(40,50,56,0.85)');
  ink(ctx, 3, 'rgba(40,50,56,0.7)');
  ctx.beginPath();
  ctx.moveTo(wx + ww / 2, wy + 3); ctx.lineTo(wx + ww / 2, wy + wh - 3);
  ctx.stroke();
  // berkas cahaya dari jendela
  ctx.save();
  ctx.globalAlpha = dark ? 0.1 : 0.16;
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath();
  ctx.moveTo(wx + ww * 0.2, wy + wh);
  ctx.lineTo(wx + ww * 0.9, wy + wh);
  ctx.lineTo(wx + ww * 2.6, floorY + h * 0.2);
  ctx.lineTo(wx + ww * 0.9, floorY + h * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // ---- stensil nama gudang di dinding ----
  ctx.save();
  ctx.globalAlpha = dark ? 0.16 : 0.13;
  ctx.fillStyle = dark ? '#dfe8ee' : '#3c4a52';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fs2 = Math.round(Math.min(w * 0.075, 96));
  ctx.font = `bold ${fs2}px "Segoe UI", Arial, sans-serif`;
  ctx.translate(w * 0.66, h * 0.2);
  ctx.rotate(-0.02);
  ctx.fillText('GUDANG', 0, 0);
  ctx.restore();

  // ---- rak besi kiri ----
  const rack = (rx, rw, levels) => {
    outlined(ctx, () => rr(ctx, rx, h * 0.12, rw, floorY - h * 0.12, 6), null, 4.5, dark ? 'rgba(30,40,48,0.95)' : 'rgba(58,70,78,0.9)');
    for (let i = 0; i <= levels; i++) {
      const yy = h * 0.12 + ((floorY - h * 0.12) / levels) * i;
      outlined(ctx, () => rr(ctx, rx, yy - 5, rw, 10, 3), dark ? '#46525b' : '#94a0a6', 2.6, 'rgba(38,48,54,0.9)');
    }
    // kotak di tiap level
    for (let i = 0; i < levels; i++) {
      const yy = h * 0.12 + ((floorY - h * 0.12) / levels) * i;
      const bh = (floorY - h * 0.12) / levels - 14;
      let bx = rx + 8;
      const bw = rw * 0.24;
      let n = 0;
      while (bx + bw < rx + rw - 6 && n < 3) {
        const vary = 0.72 + ((i * 7 + n * 3) % 3) * 0.12;
        const hh = bh * vary;
        outlined(ctx, () => rr(ctx, bx, yy - hh, bw, hh, 3), dark ? '#8a6a48' : '#d3a874', 2.6, 'rgba(70,46,22,0.9)');
        // pita perekat
        outlined(ctx, () => rr(ctx, bx + bw * 0.42, yy - hh, bw * 0.16, hh, 1), dark ? '#b79363' : '#c99a5e', 1.4, 'rgba(80,54,26,0.5)');
        ink(ctx, 1.6, dark ? 'rgba(40,26,12,0.6)' : 'rgba(90,60,26,0.55)');
        ctx.beginPath();
        ctx.moveTo(bx + 4, yy - hh * 0.35);
        ctx.lineTo(bx + bw - 4, yy - hh * 0.35);
        ctx.stroke();
        bx += bw + 6;
        n += 1;
      }
    }
  };
  rack(w * 0.02, w * 0.17, 3);
  rack(w * 0.81, w * 0.17, 3);

  // ---- lampu bohlam menggantung ----
  const lx = w * 0.5;
  const ly = h * 0.13;
  ink(ctx, 2.6, 'rgba(40,30,20,0.8)');
  ctx.beginPath();
  ctx.moveTo(lx, 0);
  ctx.lineTo(lx, ly - 18);
  ctx.stroke();
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(lx - 9, ly - 18);
    ctx.quadraticCurveTo(lx, ly - 26, lx + 9, ly - 18);
    ctx.lineTo(lx + 4, ly - 10);
    ctx.lineTo(lx - 4, ly - 10);
    ctx.closePath();
  }, '#4a5560', 2.4, 'rgba(30,36,42,0.9)');
  outlined(ctx, () => ctx.arc(lx, ly - 2, 9, 0, Math.PI * 2), dark ? '#ffe9a8' : '#ffeec0', 2.4, 'rgba(150,120,60,0.8)');

  // ---- lantai beton ----
  const floor = ctx.createLinearGradient(0, floorY, 0, h);
  floor.addColorStop(0, dark ? '#2b333a' : '#a8aeae');
  floor.addColorStop(1, dark ? '#20272d' : '#8e9594');
  ctx.fillStyle = floor;
  ctx.fillRect(0, floorY, w, h - floorY);
  ink(ctx, 3, 'rgba(40,48,52,0.6)');
  ctx.beginPath();
  ctx.moveTo(0, floorY);
  ctx.lineTo(w, floorY);
  ctx.stroke();
  // garis nat lantai
  ctx.save();
  ctx.globalAlpha = 0.5;
  ink(ctx, 2, dark ? 'rgba(12,18,22,0.55)' : 'rgba(120,128,128,0.55)');
  for (let i = -2; i < 8; i++) {
    const x0 = w * 0.5 + i * w * 0.16;
    ctx.beginPath();
    ctx.moveTo(x0, floorY);
    ctx.lineTo(w * 0.5 + (x0 - w * 0.5) * 2.1, h);
    ctx.stroke();
  }
  ctx.restore();

  // ---- garis kuning lantai ----
  outlined(ctx, () => rr(ctx, 0, floorY + h * 0.014, w, Math.max(7, h * 0.013), 3), '#e0b64a', 2.6, 'rgba(110,80,20,0.6)');

  // ---- palet kayu + karung ----
  const py = h * 0.79;
  outlined(ctx, () => rr(ctx, w * 0.04, py, w * 0.17, h * 0.07, 4), dark ? '#7a5a38' : '#c39a68', 3, 'rgba(60,40,18,0.9)');
  for (let i = 0; i < 4; i++) {
    ink(ctx, 1.8, 'rgba(70,46,22,0.45)');
    ctx.beginPath();
    ctx.moveTo(w * 0.055 + i * w * 0.038, py + 4);
    ctx.lineTo(w * 0.055 + i * w * 0.038, py + h * 0.07 - 4);
    ctx.stroke();
  }
  // karung di atas palet
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(w * 0.055, py);
    ctx.quadraticCurveTo(w * 0.05, py - h * 0.09, w * 0.095, py - h * 0.1);
    ctx.quadraticCurveTo(w * 0.14, py - h * 0.09, w * 0.135, py);
    ctx.closePath();
  }, dark ? '#b5a077' : '#e4d6b0', 3, 'rgba(70,52,24,0.9)');
  ink(ctx, 2, 'rgba(90,70,36,0.5)');
  ctx.beginPath();
  ctx.moveTo(w * 0.07, py - h * 0.05);
  ctx.lineTo(w * 0.12, py - h * 0.05);
  ctx.stroke();

  // ---- timbangan gantung ----
  const dx = w * 0.72;
  const dy = h * 0.185;
  ink(ctx, 2.4, 'rgba(40,50,56,0.85)');
  ctx.beginPath();
  ctx.moveTo(dx, h * 0.06);
  ctx.lineTo(dx, dy);
  ctx.stroke();
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(dx - 24, dy + 6);
    ctx.quadraticCurveTo(dx, dy - 10, dx + 24, dy + 6);
    ctx.closePath();
  }, dark ? '#46525b' : '#94a0a6', 2.6, 'rgba(38,48,54,0.9)');
  outlined(ctx, () => ctx.arc(dx, dy + 12, 6, 0, Math.PI * 2), '#c8ccd2', 2, 'rgba(50,56,62,0.8)');
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(dx - 16, dy + 18);
    ctx.lineTo(dx + 16, dy + 18);
  }, null, 3, 'rgba(50,56,62,0.85)');

  // ---- tumpukan krat di lantai (kanan tengah) ----
  const crx = w * 0.6;
  for (let i = 0; i < 3; i++) {
    outlined(ctx, () => rr(ctx, crx + i * 4, floorY + h * 0.03 - i * h * 0.055, w * 0.1, h * 0.055, 4),
      dark ? '#7d5f3e' : '#cba173', 2.8, 'rgba(60,40,18,0.9)');
    ink(ctx, 1.6, 'rgba(80,54,26,0.5)');
    ctx.beginPath();
    ctx.moveTo(crx + i * 4 + 6, floorY + h * 0.03 - i * h * 0.055 + h * 0.028);
    ctx.lineTo(crx + i * 4 + w * 0.1 - 6, floorY + h * 0.03 - i * h * 0.055 + h * 0.028);
    ctx.stroke();
  }

  // ---- troli tangan di kanan ----
  const tx = w * 0.9;
  const ty = floorY + h * 0.06;
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx, ty - h * 0.2);
    ctx.lineTo(tx + w * 0.05, ty - h * 0.185);
  }, null, 6, dark ? 'rgba(40,50,58,0.95)' : 'rgba(62,74,82,0.95)');
  outlined(ctx, () => rr(ctx, tx - w * 0.035, ty - 6, w * 0.075, 8, 3), dark ? '#4a565f' : '#7e8a90', 2.6, 'rgba(38,48,54,0.9)');
  outlined(ctx, () => ctx.arc(tx - w * 0.02, ty + 2, 9, 0, Math.PI * 2), '#2f3339', 2.6, 'rgba(24,28,32,0.9)');
  outlined(ctx, () => ctx.arc(tx + w * 0.03, ty + 2, 9, 0, Math.PI * 2), '#2f3339', 2.6, 'rgba(24,28,32,0.9)');

  // ---- papan klip di dinding ----
  const kx = w * 0.44;
  const ky = h * 0.215;
  ctx.save();
  ctx.translate(kx, ky);
  ctx.rotate(-0.06);
  outlined(ctx, () => rr(ctx, -52, -34, 104, 74, 5), dark ? '#4a3a28' : '#8a6a44', 3, 'rgba(40,28,14,0.9)');
  outlined(ctx, () => rr(ctx, -44, -26, 88, 58, 3), '#fdf6e6', 2.4, 'rgba(80,60,34,0.8)');
  ink(ctx, 1.6, 'rgba(150,120,84,0.7)');
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-36, -14 + i * 13);
    ctx.lineTo(30, -14 + i * 13);
    ctx.stroke();
  }
  outlined(ctx, () => rr(ctx, -12, -40, 24, 12, 3), '#c8ccd2', 2, 'rgba(60,64,70,0.8)');
  ctx.restore();
}

function storageLive(ctx, { w, h, t, hour }) {
  const dark = hour > 18 || hour < 6;
  const lx = w * 0.5;
  const ly = h * 0.13;
  // cahaya bohlam
  const flicker = 0.86 + Math.sin(t * 7.3) * 0.04 + Math.sin(t * 2.1) * 0.03;
  ctx.save();
  const glow = ctx.createRadialGradient(lx, ly, 8, lx, ly, h * 0.72);
  glow.addColorStop(0, `rgba(255,232,170,${(dark ? 0.32 : 0.24) * flicker})`);
  glow.addColorStop(0.42, `rgba(255,226,160,${(dark ? 0.12 : 0.09) * flicker})`);
  glow.addColorStop(1, 'rgba(255,220,150,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
  // debu melayang di berkas cahaya
  ctx.save();
  ctx.fillStyle = 'rgba(255,248,220,0.7)';
  for (let i = 0; i < 14; i++) {
    const px = (w * (0.08 + ((i * 0.13) % 0.34))) + Math.sin(t * 0.5 + i * 2.1) * 12;
    const py = h * (0.24 + ((i * 0.17) % 0.5));
    ctx.globalAlpha = 0.18 + 0.28 * Math.abs(Math.sin(t * 0.9 + i));
    ctx.beginPath();
    ctx.arc(px, py, 1.8 + (i % 3) * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // lampu bergoyang halus
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = '#ffeec0';
  ctx.beginPath();
  ctx.arc(lx + Math.sin(t * 0.8) * 2, ly - 2, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Latar gudang: rak besi, kardus, lampu bohlam, palet, troli. */
export function paintStorageScene(ctx, opts = {}) {
  paintWithLayer(ctx, opts, 'storage', storageStatic, storageLive);
}

/* ------------------------------------------------------------------ */
/*  Sawah: tempat "Berkebun"                                           */
/* ------------------------------------------------------------------ */

function farmStatic(ctx, { w, h, hour }) {
  const warm = hour > 16.5 || hour < 6.5;
  const horizon = h * 0.42;

  // ---- langit ----
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, warm ? '#7fa8d8' : '#79b8e8');
  sky.addColorStop(0.6, warm ? '#f2b183' : '#b8dcf0');
  sky.addColorStop(1, warm ? '#ffd6a0' : '#e6f3f6');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon);

  // matahari + halo
  const sunX = w * 0.78;
  const sunY = horizon * (warm ? 0.52 : 0.3);
  const halo = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, h * 0.3);
  halo.addColorStop(0, warm ? 'rgba(255,238,190,0.9)' : 'rgba(255,255,235,0.85)');
  halo.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, horizon);
  outlined(ctx, () => ctx.arc(sunX, sunY, h * 0.048, 0, Math.PI * 2), '#ffedb0', 3, 'rgba(190,140,60,0.5)');

  // awan
  const cloud = (cx, cy, s, a) => {
    ctx.save();
    ctx.globalAlpha = a;
    outlined(ctx, () => blobs(ctx, [
      [cx - s * 0.5, cy, s * 0.34], [cx, cy - s * 0.16, s * 0.44], [cx + s * 0.5, cy + s * 0.04, s * 0.32],
      [cx + s * 0.16, cy + s * 0.16, s * 0.3], [cx - s * 0.22, cy + s * 0.16, s * 0.28],
    ]), '#ffffff', 3, 'rgba(150,180,200,0.45)');
    ctx.restore();
  };
  cloud(w * 0.16, h * 0.13, h * 0.1, 0.95);
  cloud(w * 0.42, h * 0.08, h * 0.07, 0.8);
  cloud(w * 0.62, h * 0.19, h * 0.055, 0.7);

  // burung
  ink(ctx, 2.4, 'rgba(70,90,110,0.55)');
  for (const [bx, by, sc] of [[0.26, 0.2, 1], [0.31, 0.24, 0.8], [0.36, 0.18, 0.7]]) {
    const cx2 = w * bx;
    const cy2 = h * by;
    ctx.beginPath();
    ctx.moveTo(cx2 - 8 * sc, cy2);
    ctx.quadraticCurveTo(cx2 - 3 * sc, cy2 - 6 * sc, cx2, cy2);
    ctx.quadraticCurveTo(cx2 + 3 * sc, cy2 - 6 * sc, cx2 + 8 * sc, cy2);
    ctx.stroke();
  }

  // ---- gunung & bukit jauh ----
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-w * 0.05, horizon);
    ctx.lineTo(w * 0.2, horizon - h * 0.16);
    ctx.lineTo(w * 0.32, horizon - h * 0.06);
    ctx.lineTo(w * 0.44, horizon - h * 0.13);
    ctx.lineTo(w * 0.6, horizon);
    ctx.closePath();
  }, warm ? '#8ea3b8' : '#9fb6c6', 3, 'rgba(80,100,120,0.55)');
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(w * 0.52, horizon);
    ctx.quadraticCurveTo(w * 0.72, horizon - h * 0.1, w * 1.04, horizon - h * 0.02);
    ctx.lineTo(w * 1.04, horizon);
    ctx.closePath();
  }, warm ? '#7f9a86' : '#8fb08a', 3, 'rgba(64,92,66,0.5)');

  // ---- petak sawah (pita hijau) ----
  const bands = [
    { y: horizon, hh: h * 0.12, c: warm ? '#7ea84e' : '#88b855' },
    { y: horizon + h * 0.11, hh: h * 0.14, c: warm ? '#6f9a44' : '#78a94b' },
    { y: horizon + h * 0.24, hh: h * 0.16, c: warm ? '#5f8a3c' : '#6a9a42' },
    { y: horizon + h * 0.39, hh: h * 0.62, c: warm ? '#4c7333' : '#57893a' },
  ];
  bands.forEach((b, i) => {
    ctx.fillStyle = b.c;
    ctx.fillRect(0, b.y, w, b.hh);
    ink(ctx, 2.6, 'rgba(40,70,34,0.45)');
    ctx.beginPath();
    ctx.moveTo(0, b.y);
    ctx.lineTo(w, b.y);
    ctx.stroke();
    // alur petak
    ctx.save();
    ctx.globalAlpha = 0.35;
    ink(ctx, 2, 'rgba(30,60,30,0.6)');
    for (let k = 1; k < 5; k++) {
      const yy = b.y + (b.hh / 5) * k;
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.lineTo(w, yy);
      ctx.stroke();
    }
    ctx.restore();
    // kilau air
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = warm ? '#ffe6b0' : '#dff2ff';
    for (let k = 0; k < 6; k++) {
      const rx = ((k * 0.19 + i * 0.07) % 1) * w;
      ctx.fillRect(rx, b.y + b.hh * (0.3 + (k % 3) * 0.18), w * 0.09, 3);
    }
    ctx.restore();
  });

  // ---- dangau (gubuk sawah) ----
  const dx = w * 0.15;
  const dy = horizon + h * 0.015;
  const dw = w * 0.14;
  const dh = h * 0.15;
  const floorY2 = dy + dh * 0.62;
  // tiang ke tanah
  for (const t of [0.14, 0.86]) {
    outlined(ctx, () => rr(ctx, dx + dw * t - 5, floorY2, 10, dh * 0.5, 4), '#8a5a30', 2.6, 'rgba(46,28,12,0.92)');
  }
  // lantai + pagar
  outlined(ctx, () => rr(ctx, dx + dw * 0.06, floorY2 - 8, dw * 0.88, 12, 4), '#c99a5e', 3.2, 'rgba(50,30,12,0.92)');
  outlined(ctx, () => rr(ctx, dx + dw * 0.06, floorY2 - dh * 0.24, dw * 0.88, 7, 3), '#b98a52', 2.4, 'rgba(50,30,12,0.9)');
  ink(ctx, 2, 'rgba(60,38,16,0.7)');
  for (let i = 1; i < 6; i++) {
    const px2 = dx + dw * (0.06 + (i / 6) * 0.88);
    ctx.beginPath();
    ctx.moveTo(px2, floorY2 - dh * 0.24);
    ctx.lineTo(px2, floorY2 - 6);
    ctx.stroke();
  }
  // badan gubuk
  outlined(ctx, () => rr(ctx, dx + dw * 0.12, dy + dh * 0.26, dw * 0.76, dh * 0.34, 4), warm ? '#caa268' : '#d8b478', 3, 'rgba(50,30,12,0.9)');
  // atap jerami
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(dx - dw * 0.02, dy + dh * 0.3);
    ctx.lineTo(dx + dw * 0.5, dy - dh * 0.02);
    ctx.lineTo(dx + dw * 1.02, dy + dh * 0.3);
    ctx.closePath();
  }, warm ? '#c8a05a' : '#d8b06a', 3.2, 'rgba(70,46,16,0.92)');
  ink(ctx, 1.8, 'rgba(90,60,24,0.45)');
  for (let i = 1; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(dx + dw * (0.06 + i * 0.15), dy + dh * 0.28);
    ctx.lineTo(dx + dw * 0.5, dy + dh * (0.04 + i * 0.015));
    ctx.stroke();
  }
  // tali jemuran kecil
  ink(ctx, 2, 'rgba(70,50,24,0.55)');
  ctx.beginPath();
  ctx.moveTo(dx + dw * 0.12, dy + dh * 0.62);
  ctx.quadraticCurveTo(dx + dw * 0.5, dy + dh * 0.7, dx + dw * 0.88, dy + dh * 0.62);
  ctx.stroke();
  for (let i = 0; i < 2; i++) {
    outlined(ctx, () => rr(ctx, dx + dw * (0.32 + i * 0.22), dy + dh * 0.63, dw * 0.12, dh * 0.12, 2), '#e8e0cc', 2, 'rgba(80,60,30,0.7)');
  }

  // ---- orang-orangan sawah ----
  const sx = w * 0.7;
  const sy = horizon + h * 0.19;
  outlined(ctx, () => rr(ctx, sx - 4, sy - h * 0.16, 8, h * 0.19, 3), '#8a5a30', 2.4, 'rgba(50,30,12,0.9)');
  outlined(ctx, () => rr(ctx, sx - w * 0.05, sy - h * 0.11, w * 0.1, 7, 3), '#8a5a30', 2.4, 'rgba(50,30,12,0.9)');
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(sx - w * 0.022, sy - h * 0.12);
    ctx.lineTo(sx + w * 0.022, sy - h * 0.12);
    ctx.lineTo(sx + w * 0.016, sy - h * 0.04);
    ctx.lineTo(sx - w * 0.016, sy - h * 0.04);
    ctx.closePath();
  }, '#d9694f', 2.6, 'rgba(80,30,20,0.85)');
  outlined(ctx, () => ctx.arc(sx, sy - h * 0.145, w * 0.017, 0, Math.PI * 2), '#e8d3a8', 2.6, 'rgba(90,66,30,0.85)');
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(sx - w * 0.03, sy - h * 0.165);
    ctx.lineTo(sx, sy - h * 0.185);
    ctx.lineTo(sx + w * 0.03, sy - h * 0.165);
    ctx.closePath();
  }, '#c8a05a', 2.2, 'rgba(80,56,20,0.8)');
  ink(ctx, 2, 'rgba(70,50,20,0.6)');
  ctx.beginPath();
  ctx.moveTo(sx - w * 0.017, sy - h * 0.15); ctx.lineTo(sx - w * 0.006, sy - h * 0.15);
  ctx.moveTo(sx + w * 0.006, sy - h * 0.15); ctx.lineTo(sx + w * 0.017, sy - h * 0.15);
  ctx.stroke();

  // ---- padi di depan (bingkai bawah) ----
  for (let i = 0; i < 34; i++) {
    const x = (i / 33) * w + ((i % 3) - 1) * 10;
    const hh = h * (0.09 + ((i * 7) % 5) * 0.018);
    const baseY = h * 1.02;
    ink(ctx, 3.2, i % 2 ? 'rgba(30,66,26,0.95)' : 'rgba(24,56,22,0.95)');
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + 9, baseY - hh * 0.6, x + 3, baseY - hh);
    ctx.stroke();
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(x + 3, baseY - hh * 0.95, 4.2, 10, -0.22, 0, Math.PI * 2);
    }, '#e0c86e', 1.6, 'rgba(90,80,30,0.6)');
  }
  // rumpun padi di pita belakang
  ctx.save();
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 40; i++) {
    const x = ((i * 0.037) % 1) * w;
    const y = horizon + h * (0.06 + ((i * 0.061) % 0.28));
    ink(ctx, 2, 'rgba(28,60,24,0.8)');
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y - 9);
    ctx.moveTo(x, y);
    ctx.lineTo(x + 3, y - 10);
    ctx.stroke();
  }
  ctx.restore();
}

function farmLive(ctx, { w, h, t, hour }) {
  const warm = hour > 16.5 || hour < 6.5;
  // capung / kupu-kupu kecil
  ctx.save();
  for (let i = 0; i < 2; i++) {
    const cx = w * (0.3 + i * 0.34) + Math.sin(t * 0.7 + i * 2) * 40;
    const cy = h * (0.5 + i * 0.09) + Math.cos(t * 1.1 + i) * 10;
    ctx.translate(0, 0);
    ctx.fillStyle = 'rgba(255,250,225,0.85)';
    ctx.strokeStyle = 'rgba(90,80,50,0.6)';
    ctx.lineWidth = 1.4;
    const flap = Math.sin(t * 12 + i) * 0.5;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + side * 6, cy - 2 + flap * 2, 7, 5, side * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#6b5a2a';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, 2.4, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // kilau air bergerak
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = warm ? '#ffdca0' : '#e8f7ff';
  for (let i = 0; i < 14; i++) {
    const yy = h * (0.47 + ((i * 0.07) % 0.3));
    const xx = ((i * 0.13 + t * 0.02) % 1) * w;
    ctx.fillRect(xx, yy, w * 0.05, 2.4);
  }
  ctx.restore();
  // angin meniup padi
  ctx.save();
  ctx.globalAlpha = 0.12;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const yy = h * (0.62 + i * 0.07);
    const off = Math.sin(t * 0.6 + i) * w * 0.03;
    ctx.beginPath();
    ctx.moveTo(w * 0.1 + off, yy);
    ctx.quadraticCurveTo(w * 0.4, yy - 6, w * 0.7 + off, yy);
    ctx.stroke();
  }
  ctx.restore();
}

/** Latar sawah: langit, gunung, petak hijau, dangau, orang-orangan, padi. */
export function paintFarmScene(ctx, opts = {}) {
  paintWithLayer(ctx, opts, 'farm', farmStatic, farmLive);
}


/* ------------------------------------------------------------------ */
/*  Klinik & RS: ruang periksa untuk "Periksa"                          */
/* ------------------------------------------------------------------ */

function clinicStatic(ctx, { w, h, hour }) {
  const night = hour > 18.5 || hour < 5.5;
  const dusk = !night && hour > 16.2;
  const warm = night || dusk;
  const floorY = h * 0.6;
  const deskY = h * 0.795;

  /* ---------------------------- dinding ---------------------------- */
  const wall = ctx.createLinearGradient(0, 0, 0, floorY);
  wall.addColorStop(0, night ? '#5d7d87' : dusk ? '#ecdcc8' : '#e3f1e9');
  wall.addColorStop(0.6, night ? '#4e6e78' : dusk ? '#dcc9b4' : '#d3e8dd');
  wall.addColorStop(1, night ? '#43606a' : dusk ? '#cdb9a4' : '#c3dccf');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, floorY);
  // sorot lampu dari langit-langit
  const halo = ctx.createRadialGradient(w * 0.52, -h * 0.05, h * 0.02, w * 0.52, h * 0.1, h * 0.62);
  halo.addColorStop(0, night ? 'rgba(255,236,190,0.24)' : 'rgba(255,255,236,0.5)');
  halo.addColorStop(1, 'rgba(255,250,230,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, floorY);

  /* ------------------ dinding bawah: ubin putih ------------------ */
  const tileY = h * 0.44;
  ctx.fillStyle = night ? 'rgba(170,192,196,0.42)' : 'rgba(252,254,251,0.9)';
  ctx.fillRect(0, tileY, w, floorY - tileY + 1);
  ctx.save();
  ink(ctx, 1.5, night ? 'rgba(56,78,86,0.42)' : 'rgba(138,172,160,0.45)');
  for (let x = 0; x <= w + 1; x += w * 0.062) {
    ctx.beginPath();
    ctx.moveTo(x, tileY);
    ctx.lineTo(x, floorY);
    ctx.stroke();
  }
  for (let y = tileY + h * 0.052; y < floorY; y += h * 0.052) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();
  // list penutup ubin
  outlined(
    ctx,
    () => rr(ctx, 0, tileY - h * 0.012, w, h * 0.024, 6),
    night ? '#8ba6ac' : '#fbfdfa', 2.6,
    night ? 'rgba(28,44,50,0.8)' : 'rgba(92,124,116,0.6)',
  );

  /* ----------------------------- jendela ----------------------------- */
  const wx = w * 0.035;
  const wy = h * 0.085;
  const ww = w * 0.18;
  const wh = h * 0.225;
  ctx.save();
  const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
  if (night) {
    sky.addColorStop(0, '#1b2637');
    sky.addColorStop(1, '#2c3d52');
  } else if (dusk) {
    sky.addColorStop(0, '#f2b06a');
    sky.addColorStop(0.6, '#f8d79a');
    sky.addColorStop(1, '#fbe9c4');
  } else {
    sky.addColorStop(0, '#bfe6f6');
    sky.addColorStop(1, '#e6f5fb');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(wx, wy, ww, wh);
  // matahari / bulan
  outlined(ctx, () => ctx.arc(wx + ww * 0.68, wy + wh * 0.3, Math.min(ww, wh) * 0.13, 0, Math.PI * 2),
    night ? '#f6f1d6' : dusk ? '#fff0be' : '#fff3b0', 2, 'rgba(120,96,50,0.55)');
  // atap & pohon di luar
  ctx.fillStyle = night ? '#22303c' : dusk ? '#b98b6c' : '#a9c7a2';
  ctx.beginPath();
  ctx.moveTo(wx, wy + wh);
  ctx.lineTo(wx, wy + wh * 0.74);
  ctx.lineTo(wx + ww * 0.3, wy + wh * 0.62);
  ctx.lineTo(wx + ww * 0.55, wy + wh * 0.8);
  ctx.lineTo(wx + ww * 0.72, wy + wh * 0.66);
  ctx.lineTo(wx + ww, wy + wh * 0.78);
  ctx.lineTo(wx + ww, wy + wh);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // kusen
  outlined(ctx, () => rr(ctx, wx, wy, ww, wh, 4), null, 4.5, 'rgba(244,250,246,0.95)');
  ink(ctx, 3, 'rgba(250,253,250,0.95)');
  ctx.beginPath();
  ctx.moveTo(wx + ww / 2, wy);
  ctx.lineTo(wx + ww / 2, wy + wh);
  ctx.moveTo(wx, wy + wh * 0.42);
  ctx.lineTo(wx + ww, wy + wh * 0.42);
  ctx.stroke();
  outlined(ctx, () => rr(ctx, wx - w * 0.012, wy + wh, ww + w * 0.024, h * 0.016, 4), night ? '#94aeb2' : '#ffffff', 2.4, 'rgba(60,86,80,0.7)');
  // gorden hijau di kiri-kanan
  for (const side of [0, 1]) {
    const cx2 = side ? wx + ww + w * 0.006 : wx - w * 0.03;
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(cx2, wy - h * 0.012);
      ctx.lineTo(cx2 + w * 0.03, wy - h * 0.012);
      ctx.lineTo(cx2 + (side ? w * 0.006 : -w * 0.006) + w * 0.03, wy + wh * 0.94);
      ctx.quadraticCurveTo(cx2 + w * 0.014, wy + wh * 1.04, cx2 - w * 0.006, wy + wh * 0.9);
      ctx.closePath();
    }, night ? '#4d7666' : '#9ccbb4', 2.6, 'rgba(40,72,58,0.8)');
  }
  // pot tanaman di ambang
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(wx + ww * 0.74, wy + wh + h * 0.016);
    ctx.lineTo(wx + ww * 0.92, wy + wh + h * 0.016);
    ctx.lineTo(wx + ww * 0.89, wy + wh + h * 0.05);
    ctx.lineTo(wx + ww * 0.77, wy + wh + h * 0.05);
    ctx.closePath();
  }, warm ? '#c98a5c' : '#d99a68', 2.6, 'rgba(70,44,22,0.85)');
  for (let i = 0; i < 3; i++) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(wx + ww * (0.78 + i * 0.06), wy + wh * 0.98 - i * 2, w * 0.007, h * 0.018, (i - 1) * 0.5, 0, Math.PI * 2);
    }, '#6faf68', 1.8, 'rgba(42,78,40,0.75)');
  }

  /* ------------------------ poster kesehatan ------------------------ */
  const px = w * 0.245;
  const py = h * 0.095;
  const pw = w * 0.09;
  const ph = h * 0.18;
  outlined(ctx, () => rr(ctx, px, py, pw, ph, 4), night ? '#cfd9d6' : '#fffdf6', 3, 'rgba(60,48,34,0.85)');
  outlined(ctx, () => rr(ctx, px + pw * 0.34, py + ph * 0.12, pw * 0.32, ph * 0.1, 2), '#e0503a', 0, null);
  outlined(ctx, () => rr(ctx, px + pw * 0.42, py + ph * 0.06, pw * 0.16, ph * 0.22, 2), '#e0503a', 0, null);
  ctx.save();
  ink(ctx, 2, 'rgba(120,110,98,0.65)');
  for (let i = 0; i < 5; i++) {
    const yy = py + ph * (0.42 + i * 0.1);
    ctx.beginPath();
    ctx.moveTo(px + pw * 0.12, yy);
    ctx.lineTo(px + pw * (i === 4 ? 0.6 : 0.88), yy);
    ctx.stroke();
  }
  // grafik detak kecil di bawah
  ink(ctx, 2, 'rgba(196,64,44,0.8)');
  ctx.beginPath();
  ctx.moveTo(px + pw * 0.14, py + ph * 0.86);
  ctx.lineTo(px + pw * 0.3, py + ph * 0.86);
  ctx.lineTo(px + pw * 0.36, py + ph * 0.78);
  ctx.lineTo(px + pw * 0.42, py + ph * 0.94);
  ctx.lineTo(px + pw * 0.48, py + ph * 0.86);
  ctx.lineTo(px + pw * 0.84, py + ph * 0.86);
  ctx.stroke();
  ctx.restore();

  /* --------------------------- rontgen --------------------------- */
  const xx = w * 0.365;
  const xy = h * 0.075;
  const xw = w * 0.11;
  const xh = h * 0.205;
  outlined(ctx, () => rr(ctx, xx, xy, xw, xh, 5), night ? '#2b3a44' : '#3d4a52', 3.2, 'rgba(20,26,30,0.9)');
  const plate = ctx.createLinearGradient(xx, xy, xx, xy + xh);
  plate.addColorStop(0, night ? '#8fa8bd' : '#cfe3ee');
  plate.addColorStop(1, night ? '#5d7386' : '#a9c6d6');
  ctx.fillStyle = plate;
  rr(ctx, xx + xw * 0.1, xy + xh * 0.08, xw * 0.8, xh * 0.84, 4);
  ctx.fill();
  // tulang rusuk + tulang belakang
  ctx.save();
  ctx.translate(xx + xw * 0.5, xy + xh * 0.5);
  outlined(ctx, () => rr(ctx, -xw * 0.03, -xh * 0.34, xw * 0.06, xh * 0.68, 3), 'rgba(255,255,252,0.75)', 0, null);
  for (let i = 0; i < 5; i++) {
    const yy = -xh * 0.26 + i * xh * 0.12;
    for (const side of [-1, 1]) {
      outlined(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(side * xw * 0.02, yy);
        ctx.quadraticCurveTo(side * xw * 0.2, yy - xh * 0.04, side * xw * 0.28, yy + xh * 0.03);
      }, null, 3.4, 'rgba(255,255,250,0.7)');
    }
  }
  ctx.restore();
  for (const [fx, fy] of [[0.06, 0.06], [0.94, 0.06], [0.06, 0.94], [0.94, 0.94]]) {
    outlined(ctx, () => ctx.arc(xx + xw * fx, xy + xh * fy, 2.4, 0, Math.PI * 2), 'rgba(230,240,245,0.8)', 0, null);
  }

  /* --------------------------- jam dinding --------------------------- */
  const cx = w * 0.565;
  const cy = h * 0.155;
  const cr = Math.min(w * 0.034, h * 0.056);
  outlined(ctx, () => ctx.arc(cx, cy, cr, 0, Math.PI * 2), night ? '#c9d6d8' : '#fffdf7', 3.4, 'rgba(40,44,42,0.85)');
  ctx.save();
  ink(ctx, 2, 'rgba(70,80,76,0.7)');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r0 = cr * (i % 3 === 0 ? 0.66 : 0.76);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * cr * 0.86, cy + Math.sin(a) * cr * 0.86);
    ctx.stroke();
  }
  // jarum jam & menit sesuai waktu game (dibulatkan 30 menit)
  const hh = ((hour % 12) / 12) * Math.PI * 2 - Math.PI / 2;
  const mm = ((hour % 1) / 1) * Math.PI * 2 - Math.PI / 2;
  ink(ctx, 3, 'rgba(44,50,48,0.95)');
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(hh) * cr * 0.46, cy + Math.sin(hh) * cr * 0.46);
  ctx.stroke();
  ink(ctx, 2.2, 'rgba(44,50,48,0.8)');
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(mm) * cr * 0.68, cy + Math.sin(mm) * cr * 0.68);
  ctx.stroke();
  ctx.restore();
  outlined(ctx, () => ctx.arc(cx, cy, 3.2, 0, Math.PI * 2), '#c8483a', 0, null);

  /* ------------------------- papan nama dinding ------------------------- */
  ctx.save();
  ctx.globalAlpha = night ? 0.32 : 0.22;
  ctx.fillStyle = night ? '#eef6f7' : '#2f4a44';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${Math.round(Math.min(w * 0.019, 24))}px "Segoe UI", Arial, sans-serif`;
  ctx.fillText('RUANG PERIKSA', w * 0.545, h * 0.045);
  ctx.restore();

  /* ---------------------------- lemari ---------------------------- */
  const kx = w * 0.7;
  const kw = w * 0.185;
  const ky = h * 0.29;
  outlined(ctx, () => rr(ctx, kx, ky, kw, floorY - ky + h * 0.03, 6), night ? '#b8c6c6' : '#fdfefc', 3.6, 'rgba(48,58,54,0.85)');
  ink(ctx, 2, 'rgba(70,86,80,0.5)');
  ctx.beginPath();
  ctx.moveTo(kx + kw / 2, ky + h * 0.012);
  ctx.lineTo(kx + kw / 2, floorY + h * 0.024);
  ctx.stroke();
  for (let i = 0; i < 2; i++) {
    // kaca pintu
    outlined(ctx, () => rr(ctx, kx + kw * (0.08 + i * 0.46), ky + h * 0.03, kw * 0.38, h * 0.1, 3),
      night ? 'rgba(122,150,156,0.55)' : 'rgba(208,232,230,0.75)', 2, 'rgba(70,90,84,0.7)');
    // gagang
    outlined(ctx, () => rr(ctx, kx + kw * (0.41 + i * 0.08), ky + h * 0.15, 3.5, h * 0.035, 2), '#9aa8a2', 0, null);
  }
  // laci bawah + palang merah
  outlined(ctx, () => rr(ctx, kx + kw * 0.1, floorY - h * 0.045, kw * 0.8, h * 0.054, 3), night ? '#a8b8b8' : '#eef4f0', 2.4, 'rgba(60,78,72,0.75)');
  const crossX = kx + kw * 0.5;
  const crossY = ky + h * 0.215;
  outlined(ctx, () => rr(ctx, crossX - h * 0.009, crossY - h * 0.03, h * 0.018, h * 0.06, 2), '#d8483a', 0, null);
  outlined(ctx, () => rr(ctx, crossX - h * 0.03, crossY - h * 0.009, h * 0.06, h * 0.018, 2), '#d8483a', 0, null);
  // botol obat di atas lemari
  for (let i = 0; i < 4; i++) {
    const bx = kx + kw * (0.14 + i * 0.21);
    const bh = h * (0.045 + (i % 2) * 0.014);
    const cols = ['#e8a84c', '#8fc1a6', '#d97a6a', '#9fb6d6'];
    outlined(ctx, () => rr(ctx, bx, ky - bh, kw * 0.11, bh, 3), night ? '#c6d2ce' : '#f6fbf8', 2.2, 'rgba(60,74,70,0.8)');
    outlined(ctx, () => rr(ctx, bx + kw * 0.012, ky - bh * 0.72, kw * 0.086, bh * 0.42, 2), cols[i], 0, null);
    outlined(ctx, () => rr(ctx, bx + kw * 0.025, ky - bh - h * 0.012, kw * 0.06, h * 0.014, 2), '#7b8b86', 1.6, 'rgba(50,62,58,0.7)');
  }

  /* --------------------- sofa periksa (bawah jendela) --------------------- */
  const bx0 = w * 0.012;
  const bx1 = w * 0.275;
  const bedTop = h * 0.465;
  // sandaran kepala (kiri)
  outlined(ctx, () => rr(ctx, bx0, h * 0.4, w * 0.02, h * 0.115, 5), night ? '#b6c6c4' : '#f4faf6', 3, 'rgba(50,66,60,0.85)');
  // kasur + seprai
  outlined(ctx, () => rr(ctx, bx0, bedTop, bx1 - bx0, h * 0.055, 8), night ? '#cfd8d4' : '#fbfdfa', 3.2, 'rgba(50,66,60,0.85)');
  ctx.save();
  ctx.beginPath();
  rr(ctx, bx0 + 5, bedTop + h * 0.01, bx1 - bx0 - 10, h * 0.035, 5);
  ctx.clip();
  ink(ctx, 1.6, night ? 'rgba(120,150,150,0.28)' : 'rgba(152,188,180,0.34)');
  for (let x = bx0; x < bx1; x += w * 0.026) {
    ctx.beginPath();
    ctx.moveTo(x, bedTop);
    ctx.lineTo(x + w * 0.006, bedTop + h * 0.06);
    ctx.stroke();
  }
  ctx.restore();
  // bantal di ujung kiri
  outlined(ctx, () => rr(ctx, bx0 + w * 0.012, bedTop - h * 0.022, w * 0.055, h * 0.032, 6), night ? '#e4eae6' : '#ffffff', 2.4, 'rgba(60,78,72,0.75)');
  // selimut terlipat di ujung kanan
  outlined(ctx, () => rr(ctx, bx1 - w * 0.062, bedTop - h * 0.008, w * 0.056, h * 0.03, 4), night ? '#7d9ba0' : '#a8d4c4', 2.4, 'rgba(46,84,74,0.75)');
  // rangka + kaki + roda
  outlined(ctx, () => rr(ctx, bx0, bedTop + h * 0.055, bx1 - bx0, h * 0.012, 3), night ? '#8d9c9a' : '#cfdad4', 2.2, 'rgba(50,64,60,0.8)');
  for (const lx2 of [bx0 + w * 0.02, bx1 - w * 0.035]) {
    outlined(ctx, () => rr(ctx, lx2, bedTop + h * 0.062, w * 0.009, h * 0.074, 2), night ? '#93a2a0' : '#d7e1dc', 2, 'rgba(50,64,60,0.7)');
    outlined(ctx, () => ctx.arc(lx2 + w * 0.0045, bedTop + h * 0.14, h * 0.007, 0, Math.PI * 2), '#5c6a66', 1.6, 'rgba(30,40,38,0.8)');
  }
  // bayangan bawah sofa
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#20302c';
  ctx.beginPath();
  ctx.ellipse((bx0 + bx1) / 2, bedTop + h * 0.148, (bx1 - bx0) * 0.52, h * 0.012, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  /* --------------------------- wastafel --------------------------- */
  const skx = w * 0.536;
  const sky0 = h * 0.395;
  const skw = w * 0.072;
  // bak cuci
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(skx, sky0);
    ctx.lineTo(skx + skw, sky0);
    ctx.quadraticCurveTo(skx + skw * 0.94, sky0 + h * 0.05, skx + skw * 0.5, sky0 + h * 0.05);
    ctx.quadraticCurveTo(skx + skw * 0.06, sky0 + h * 0.05, skx, sky0);
    ctx.closePath();
  }, night ? '#d3dcda' : '#fdfefb', 2.8, 'rgba(52,68,62,0.85)');
  outlined(ctx, () => rr(ctx, skx + skw * 0.12, sky0 + h * 0.012, skw * 0.76, h * 0.018, 6), night ? '#8fa4a6' : '#cfe0dc', 1.8, 'rgba(60,80,76,0.6)');
  // kran melengkung
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(skx + skw * 0.42, sky0);
    ctx.lineTo(skx + skw * 0.42, sky0 - h * 0.032);
    ctx.quadraticCurveTo(skx + skw * 0.42, sky0 - h * 0.046, skx + skw * 0.54, sky0 - h * 0.046);
    ctx.lineTo(skx + skw * 0.54, sky0 - h * 0.036);
    ctx.quadraticCurveTo(skx + skw * 0.46, sky0 - h * 0.036, skx + skw * 0.46, sky0 - h * 0.032);
    ctx.lineTo(skx + skw * 0.46, sky0);
    ctx.closePath();
  }, '#adb9b7', 2, 'rgba(50,64,62,0.85)');
  // tetes air
  outlined(ctx, () => ctx.ellipse(skx + skw * 0.5, sky0 + h * 0.012, w * 0.0022, h * 0.004, 0, 0, Math.PI * 2), 'rgba(140,205,225,0.85)', 1, 'rgba(70,120,140,0.6)');
  // sabun cair di sisi bak
  outlined(ctx, () => rr(ctx, skx + skw * 0.03, sky0 + h * 0.055, skw * 0.16, h * 0.026, 3), '#e88f6a', 2, 'rgba(90,44,26,0.8)');
  outlined(ctx, () => rr(ctx, skx + skw * 0.07, sky0 + h * 0.043, skw * 0.08, h * 0.013, 2), '#c9d2ce', 1.6, 'rgba(70,84,80,0.7)');
  // pengering tangan bulat di kanan
  outlined(ctx, () => rr(ctx, skx + skw * 0.86, sky0 - h * 0.012, skw * 0.3, h * 0.06, 4), night ? '#c9d3d1' : '#fbfdfb', 2.2, 'rgba(56,72,68,0.8)');

  /* --------------------- troli alat + tensimeter --------------------- */
  const trx = w * 0.632;
  const trw = w * 0.112;
  const trTop = h * 0.475;
  // tiang & rak
  outlined(ctx, () => rr(ctx, trx, trTop, trw, h * 0.013, 3), night ? '#a9b7b8' : '#e8eff0', 2.4, 'rgba(58,72,72,0.85)');
  outlined(ctx, () => rr(ctx, trx + trw * 0.12, trTop + h * 0.013, trw * 0.76, h * 0.01, 3), night ? '#9aa8a9' : '#dae4e5', 2, 'rgba(58,72,72,0.75)');
  for (const lx2 of [trx + trw * 0.16, trx + trw * 0.76]) {
    outlined(ctx, () => rr(ctx, lx2, trTop + h * 0.013, w * 0.006, h * 0.155, 2), night ? '#8b9a9c' : '#c8d4d6', 2, 'rgba(50,64,64,0.8)');
    outlined(ctx, () => ctx.arc(lx2 + w * 0.003, trTop + h * 0.173, h * 0.008, 0, Math.PI * 2), '#54625f', 1.6, 'rgba(28,38,36,0.8)');
  }
  // dial tensimeter di atas troli
  const gx = trx + trw * 0.5;
  const gy = trTop - h * 0.038;
  outlined(ctx, () => rr(ctx, gx - w * 0.004, gy + h * 0.02, w * 0.008, h * 0.026, 2), '#7f8d8c', 1.8, 'rgba(50,62,60,0.8)');
  outlined(ctx, () => ctx.arc(gx, gy, h * 0.038, 0, Math.PI * 2), night ? '#c6d2d4' : '#fdfefb', 2.8, 'rgba(48,60,58,0.85)');
  ctx.save();
  ink(ctx, 1.6, 'rgba(90,104,100,0.65)');
  for (let i = 0; i < 8; i++) {
    const a = Math.PI * 0.82 + (i / 7) * Math.PI * 1.36;
    ctx.beginPath();
    ctx.moveTo(gx + Math.cos(a) * h * 0.028, gy + Math.sin(a) * h * 0.028);
    ctx.lineTo(gx + Math.cos(a) * h * 0.034, gy + Math.sin(a) * h * 0.034);
    ctx.stroke();
  }
  ink(ctx, 2, 'rgba(196,72,58,0.9)');
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(gx + h * 0.02, gy - h * 0.014);
  ctx.stroke();
  ctx.restore();
  // manset menggantung di sisi troli
  outlined(ctx, () => rr(ctx, trx + trw * 0.02, trTop + h * 0.03, w * 0.026, h * 0.035, 4), night ? '#5c6a6e' : '#3f4a4e', 2.2, 'rgba(26,34,36,0.85)');

  /* ----------------------------- lantai ----------------------------- */
  const floor = ctx.createLinearGradient(0, floorY, 0, h);
  floor.addColorStop(0, night ? '#43585c' : warm ? '#ded8c8' : '#eef4ef');
  floor.addColorStop(1, night ? '#33464a' : warm ? '#c6bda8' : '#cfdcd6');
  ctx.fillStyle = floor;
  ctx.fillRect(0, floorY, w, h - floorY);
  ink(ctx, 3, 'rgba(60,72,66,0.5)');
  ctx.beginPath();
  ctx.moveTo(0, floorY);
  ctx.lineTo(w, floorY);
  ctx.stroke();
  // nat lantai perspektif
  ctx.save();
  ctx.globalAlpha = 0.4;
  ink(ctx, 1.6, night ? 'rgba(20,32,34,0.5)' : 'rgba(150,168,160,0.6)');
  for (let i = -3; i < 9; i++) {
    const x0 = w * 0.5 + i * w * 0.14;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 + (x0 - w * 0.5) * 0.22, floorY);
    ctx.lineTo(x0, h);
    ctx.stroke();
  }
  for (let i = 1; i < 5; i++) {
    const yy = floorY + (h - floorY) * (i * i) * 0.045;
    ctx.beginPath();
    ctx.moveTo(0, yy);
    ctx.lineTo(w, yy);
    ctx.stroke();
  }
  ctx.restore();

  /* ----------------------------- dokter ----------------------------- */
  const hx = w * 0.385;
  const hy = h * 0.35;
  const hr = Math.min(h * 0.052, w * 0.035);
  // badan: jas putih
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(hx - w * 0.085, h * 0.86);
    ctx.quadraticCurveTo(hx - w * 0.072, h * 0.5, hx - w * 0.038, h * 0.425);
    ctx.quadraticCurveTo(hx, h * 0.4, hx + w * 0.036, h * 0.425);
    ctx.quadraticCurveTo(hx + w * 0.07, h * 0.5, hx + w * 0.08, h * 0.86);
    ctx.closePath();
  }, night ? '#d5ddd8' : '#fbfdfa', 3.6, 'rgba(44,58,54,0.9)');
  // kemeja dalam + kerah V
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(hx - w * 0.016, h * 0.418);
    ctx.lineTo(hx, h * 0.5);
    ctx.lineTo(hx + w * 0.016, h * 0.418);
    ctx.closePath();
  }, night ? '#7fa7ad' : '#a8d6d8', 2, 'rgba(44,70,70,0.8)');
  // lipatan jas
  ink(ctx, 1.8, night ? 'rgba(120,140,136,0.5)' : 'rgba(170,190,182,0.7)');
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(hx + side * w * 0.022, h * 0.47);
    ctx.quadraticCurveTo(hx + side * w * 0.04, h * 0.6, hx + side * w * 0.05, h * 0.84);
    ctx.stroke();
  }
  // saku + pulpen + papan nama
  outlined(ctx, () => rr(ctx, hx + w * 0.026, h * 0.56, w * 0.028, h * 0.034, 2), null, 1.8, 'rgba(120,146,138,0.8)');
  outlined(ctx, () => rr(ctx, hx + w * 0.03, h * 0.552, w * 0.005, h * 0.02, 1), '#c8483a', 0, null);
  outlined(ctx, () => rr(ctx, hx - w * 0.052, h * 0.52, w * 0.026, h * 0.017, 2), '#ffffff', 1.6, 'rgba(90,110,104,0.8)');
  // stetoskop: selang hitam melingkar leher
  ink(ctx, 2.6, 'rgba(46,52,56,0.92)');
  ctx.beginPath();
  ctx.moveTo(hx - hr * 0.6, hy + hr * 0.72);
  ctx.quadraticCurveTo(hx - w * 0.03, h * 0.47, hx - w * 0.012, h * 0.52);
  ctx.moveTo(hx + hr * 0.62, hy + hr * 0.72);
  ctx.quadraticCurveTo(hx + w * 0.026, h * 0.46, hx + w * 0.004, h * 0.515);
  ctx.stroke();
  outlined(ctx, () => ctx.arc(hx + w * 0.002, h * 0.53, hr * 0.26, 0, Math.PI * 2), '#c6ced0', 2, 'rgba(40,46,50,0.9)');
  // leher
  outlined(ctx, () => rr(ctx, hx - hr * 0.32, hy + hr * 0.55, hr * 0.64, hr * 0.55, 4), warm ? '#d9ae86' : '#efc7a4', 2.6, 'rgba(70,44,26,0.85)');
  // kepala
  outlined(ctx, () => ctx.ellipse(hx, hy, hr * 0.92, hr, 0, 0, Math.PI * 2), warm ? '#d9ae86' : '#f2cdaa', 3.2, 'rgba(66,42,26,0.9)');
  // rambut + sanggul
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(hx, hy - hr * 0.34, hr * 0.96, hr * 0.72, 0, Math.PI * 0.94, Math.PI * 2.06);
    ctx.closePath();
  }, '#3b2b22', 2.6, 'rgba(40,26,18,0.9)');
  outlined(ctx, () => ctx.arc(hx + hr * 0.86, hy - hr * 0.5, hr * 0.42, 0, Math.PI * 2), '#3b2b22', 2.4, 'rgba(40,26,18,0.9)');
  // mata + senyum
  outlined(ctx, () => ctx.ellipse(hx - hr * 0.3, hy + hr * 0.05, hr * 0.1, hr * 0.14, 0, 0, Math.PI * 2), '#2e2118', 0, null);
  outlined(ctx, () => ctx.ellipse(hx + hr * 0.3, hy + hr * 0.05, hr * 0.1, hr * 0.14, 0, 0, Math.PI * 2), '#2e2118', 0, null);
  ink(ctx, 2.2, 'rgba(90,52,32,0.85)');
  ctx.beginPath();
  ctx.arc(hx, hy + hr * 0.34, hr * 0.24, 0.16 * Math.PI, 0.84 * Math.PI);
  ctx.stroke();

  /* ------------------------------ meja ------------------------------ */
  const desk = ctx.createLinearGradient(0, deskY, 0, h);
  desk.addColorStop(0, night ? '#6e8481' : '#f7fbf7');
  desk.addColorStop(0.18, night ? '#5b716e' : '#e6efe9');
  desk.addColorStop(1, night ? '#48605e' : '#cddcd4');
  ctx.fillStyle = desk;
  ctx.fillRect(0, deskY, w, h - deskY);
  ink(ctx, 3, 'rgba(46,62,58,0.75)');
  ctx.beginPath();
  ctx.moveTo(0, deskY);
  ctx.lineTo(w, deskY);
  ctx.stroke();
  // laci meja
  for (let i = 0; i < 2; i++) {
    const dx = w * (0.14 + i * 0.72);
    outlined(ctx, () => rr(ctx, dx, deskY + h * 0.055, w * 0.2, h * 0.12, 5), null, 2.4, 'rgba(90,116,108,0.55)');
    outlined(ctx, () => rr(ctx, dx + w * 0.075, deskY + h * 0.1, w * 0.05, h * 0.016, 6), '#a8bcb6', 1.6, 'rgba(70,90,84,0.7)');
  }
  // papan klip + kertas
  outlined(ctx, () => rr(ctx, w * 0.045, deskY - h * 0.055, w * 0.13, h * 0.09, 4), '#8b6a44', 3, 'rgba(50,32,18,0.85)');
  outlined(ctx, () => rr(ctx, w * 0.055, deskY - h * 0.045, w * 0.11, h * 0.062, 2), night ? '#cfd6d2' : '#fffdf4', 2, 'rgba(70,60,44,0.7)');
  ctx.save();
  ink(ctx, 1.6, 'rgba(120,116,104,0.7)');
  for (let i = 0; i < 3; i++) {
    const yy = deskY - h * 0.028 + i * h * 0.014;
    ctx.beginPath();
    ctx.moveTo(w * 0.068, yy);
    ctx.lineTo(w * (0.148 - i * 0.012), yy);
    ctx.stroke();
  }
  ctx.restore();
  outlined(ctx, () => rr(ctx, w * 0.105, deskY - h * 0.062, w * 0.012, h * 0.016, 2), '#b9c2bc', 1.6, 'rgba(60,70,66,0.7)');
  // gelas termometer + termometer di dalamnya
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(w * 0.232, deskY - h * 0.055);
    ctx.lineTo(w * 0.272, deskY - h * 0.055);
    ctx.lineTo(w * 0.268, deskY + h * 0.004);
    ctx.lineTo(w * 0.236, deskY + h * 0.004);
    ctx.closePath();
  }, night ? 'rgba(150,180,182,0.5)' : 'rgba(214,238,240,0.8)', 2.4, 'rgba(60,80,80,0.8)');
  outlined(ctx, () => rr(ctx, w * 0.245, deskY - h * 0.085, w * 0.005, h * 0.05, 2), '#eef7f8', 1.4, 'rgba(70,90,90,0.7)');
  outlined(ctx, () => ctx.arc(w * 0.2475, deskY - h * 0.036, h * 0.005, 0, Math.PI * 2), '#d8483a', 0, null);
  // baki ginjal + spuit di kanan
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(w * 0.9, deskY + h * 0.016, w * 0.055, h * 0.022, 0, 0, Math.PI * 2);
  }, night ? '#9fb4b2' : '#dfe9e4', 2.6, 'rgba(70,90,84,0.8)');
  outlined(ctx, () => rr(ctx, w * 0.868, deskY + h * 0.004, w * 0.064, h * 0.008, 3), '#c8d2ce', 1.6, 'rgba(70,90,84,0.6)');
}

function clinicLive(ctx, { w, h, t, hour }) {
  const night = hour > 18.5 || hour < 5.5;
  // jarum detik jam dinding
  const cx = w * 0.565;
  const cy = h * 0.155;
  const cr = Math.min(w * 0.034, h * 0.056);
  const a = (t % 60) / 60 * Math.PI * 2 - Math.PI / 2;
  ctx.save();
  ink(ctx, 1.8, 'rgba(200,72,58,0.95)');
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(a) * cr * 0.14, cy - Math.sin(a) * cr * 0.14);
  ctx.lineTo(cx + Math.cos(a) * cr * 0.76, cy + Math.sin(a) * cr * 0.76);
  ctx.stroke();
  ctx.restore();

  // pendar lampu rontgen yang berdenyut pelan
  const xx = w * 0.365;
  const xy = h * 0.075;
  const xw = w * 0.11;
  const xh = h * 0.205;
  ctx.save();
  const glow = ctx.createRadialGradient(xx + xw * 0.5, xy + xh * 0.5, 4, xx + xw * 0.5, xy + xh * 0.5, xw * 0.9);
  glow.addColorStop(0, `rgba(190,228,246,${0.12 + Math.sin(t * 1.4) * 0.05})`);
  glow.addColorStop(1, 'rgba(150,200,230,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(xx - xw * 0.4, xy - xh * 0.2, xw * 1.8, xh * 1.4);
  ctx.restore();

  // napas dokter: garis bahu ikut naik-turun tipis
  const hx = w * 0.385;
  const breathe = Math.sin(t * 1.15) * h * 0.0035;
  ctx.save();
  ctx.globalAlpha = night ? 0.16 : 0.1;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(hx, h * 0.47 + breathe, w * 0.052, h * 0.02, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // gorden bergoyang: garis kain yang bergerak
  const wx = w * 0.035;
  const wy = h * 0.085;
  const ww = w * 0.18;
  const wh = h * 0.225;
  ctx.save();
  ctx.globalAlpha = 0.08;
  ink(ctx, 5, night ? '#0f1a20' : '#ffffff');
  for (let i = 0; i < 2; i++) {
    const off = Math.sin(t * 0.7 + i * 1.4) * w * 0.006;
    const cx2 = i ? wx + ww + w * 0.012 : wx - w * 0.016;
    ctx.beginPath();
    ctx.moveTo(cx2, wy);
    ctx.quadraticCurveTo(cx2 + off, wy + wh * 0.5, cx2 - off, wy + wh * 0.94);
    ctx.stroke();
  }
  ctx.restore();

  // debu berkilau di sorot lampu
  ctx.save();
  for (let i = 0; i < 12; i++) {
    const px = w * (0.3 + ((i * 0.053) % 0.5)) + Math.sin(t * 0.5 + i * 2) * w * 0.02;
    const py = h * (0.1 + ((i * 0.077 + t * 0.01) % 0.5));
    ctx.globalAlpha = 0.1 + 0.09 * Math.sin(t * 1.3 + i);
    ctx.fillStyle = '#fff8e2';
    ctx.beginPath();
    ctx.arc(px, py, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Latar ruang periksa: ubin, jendela, rontgen, lemari obat, dokter. */
export function paintClinicScene(ctx, opts = {}) {
  paintWithLayer(ctx, opts, 'clinic', clinicStatic, clinicLive);
}

/* ------------------------------------------------------------------ */
/*  Kencan: lesehan di alun-alun / bangku taman                        */
/* ------------------------------------------------------------------ */

/** Wajah pasangan (potret setengah badan) untuk adegan kencan. */
function datePartner(ctx, { w, h, x, y, r, look }) {
  const L = look || {};
  const skin = L.skin || '#efc09a';
  const hair = L.hair || '#2a1e18';
  const shirt = L.shirt || '#8aa2b8';
  const style = L.style || 'short';
  const ink2 = 'rgba(52,34,22,0.92)';

  // badan / baju
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(x - r * 2.35, h * 0.82);
    ctx.quadraticCurveTo(x - r * 2.0, y + r * 1.5, x - r * 1.15, y + r * 1.28);
    ctx.quadraticCurveTo(x, y + r * 1.06, x + r * 1.15, y + r * 1.28);
    ctx.quadraticCurveTo(x + r * 2.0, y + r * 1.5, x + r * 2.35, h * 0.82);
    ctx.closePath();
  }, shirt, 3.4, ink2);
  // kerah
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(x - r * 0.34, y + r * 1.2);
    ctx.lineTo(x, y + r * 1.62);
    ctx.lineTo(x + r * 0.34, y + r * 1.2);
    ctx.closePath();
  }, L.apron ? L.apron : 'rgba(255,255,255,0.6)', 1.6, 'rgba(80,60,44,0.5)');
  // celemek
  if (L.apron) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(x - r * 0.62, y + r * 1.72);
      ctx.lineTo(x + r * 0.62, y + r * 1.72);
      ctx.lineTo(x + r * 0.78, h * 0.83);
      ctx.lineTo(x - r * 0.78, h * 0.83);
      ctx.closePath();
    }, L.apron, 2.4, ink2);
    // tali leher + saku
    ink(ctx, 1.8, 'rgba(60,40,30,0.55)');
    ctx.beginPath();
    ctx.moveTo(x - r * 0.6, y + r * 1.74);
    ctx.lineTo(x - r * 0.22, y + r * 1.28);
    ctx.moveTo(x + r * 0.6, y + r * 1.74);
    ctx.lineTo(x + r * 0.22, y + r * 1.28);
    ctx.stroke();
    outlined(ctx, () => rr(ctx, x - r * 0.34, y + r * 2.5, r * 0.68, r * 0.5, 3), null, 1.8, 'rgba(70,44,32,0.45)');
  }
  if (L.vest) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(x - r * 1.2, y + r * 1.3);
      ctx.lineTo(x - r * 0.5, y + r * 1.22);
      ctx.lineTo(x - r * 0.62, h * 0.84);
      ctx.lineTo(x - r * 1.6, h * 0.84);
      ctx.closePath();
    }, L.vest, 2.2, ink2);
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(x + r * 1.2, y + r * 1.3);
      ctx.lineTo(x + r * 0.5, y + r * 1.22);
      ctx.lineTo(x + r * 0.62, h * 0.84);
      ctx.lineTo(x + r * 1.6, h * 0.84);
      ctx.closePath();
    }, L.vest, 2.2, ink2);
  }
  // lengan di atas meja
  for (const side of [-1, 1]) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(x + side * r * 1.05, y + r * 1.32);
      ctx.quadraticCurveTo(x + side * r * 1.52, y + r * 2.3, x + side * r * 0.95, h * 0.752);
      ctx.lineTo(x + side * r * 0.4, h * 0.752);
      ctx.quadraticCurveTo(x + side * r * 0.72, y + r * 2.3, x + side * r * 0.78, y + r * 1.34);
      ctx.closePath();
    }, shirt, 3, ink2);
    // tangan
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(x + side * r * 0.66, h * 0.747, r * 0.33, r * 0.19, 0, 0, Math.PI * 2);
    }, skin, 2.4, ink2);
  }
  // leher
  outlined(ctx, () => rr(ctx, x - r * 0.3, y + r * 0.75, r * 0.6, r * 0.5, 4), skin, 2.4, ink2);
  // kepala
  outlined(ctx, () => ctx.ellipse(x, y, r * 0.92, r, 0, 0, Math.PI * 2), skin, 3, ink2);

  // rambut / hijab / topi
  if (style === 'hijab') {
    const hb = L.hijab || '#c9b6dd';
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(x, y - r * 0.12, r * 1.18, r * 1.22, 0, Math.PI * 0.86, Math.PI * 2.14);
      ctx.lineTo(x + r * 1.12, y + r * 1.5);
      ctx.quadraticCurveTo(x, y + r * 1.02, x - r * 1.12, y + r * 1.5);
      ctx.closePath();
    }, hb, 3, ink2);
    // bukaan wajah
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.05, r * 0.78, r * 0.92, 0, 0, Math.PI * 2);
    }, skin, 2.2, 'rgba(90,66,52,0.6)');
  } else {
    // belahan & mahkota rambut
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(x, y - r * 0.3, r * 0.98, r * 0.8, 0, Math.PI * 0.92, Math.PI * 2.08);
      ctx.closePath();
    }, hair, 2.6, ink2);
    if (style === 'long') {
      for (const side of [-1, 1]) {
        outlined(ctx, () => {
          ctx.beginPath();
          ctx.moveTo(x + side * r * 0.86, y - r * 0.2);
          ctx.quadraticCurveTo(x + side * r * 1.2, y + r * 0.8, x + side * r * 1.02, y + r * 1.75);
          ctx.quadraticCurveTo(x + side * r * 0.8, y + r * 0.9, x + side * r * 0.66, y + r * 0.2);
          ctx.closePath();
        }, hair, 2.4, ink2);
      }
    } else if (style === 'bun') {
      outlined(ctx, () => ctx.arc(x + r * 0.95, y - r * 0.55, r * 0.42, 0, Math.PI * 2), hair, 2.4, ink2);
    } else if (style === 'quiff') {
      outlined(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(x - r * 0.95, y - r * 0.4);
        ctx.quadraticCurveTo(x - r * 0.3, y - r * 1.5, x + r * 0.9, y - r * 0.75);
        ctx.quadraticCurveTo(x + r * 0.2, y - r * 1.0, x - r * 0.95, y - r * 0.4);
        ctx.closePath();
      }, hair, 2.2, ink2);
    }
  }
  if (L.cap) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.arc(x, y - r * 0.42, r * 1.0, Math.PI * 1.02, Math.PI * 1.98);
      ctx.lineTo(x + r * 1.2, y - r * 0.36);
      ctx.lineTo(x - r * 1.2, y - r * 0.36);
      ctx.closePath();
    }, L.cap, 2.6, ink2);
    outlined(ctx, () => rr(ctx, x - r * 1.3, y - r * 0.44, r * 1.5, r * 0.2, 4), L.cap, 2.2, ink2);
  }
  if (L.bandana) {
    outlined(ctx, () => rr(ctx, x - r * 1.0, y - r * 0.62, r * 2.0, r * 0.34, 4), L.bandana, 2.2, ink2);
  }
  // alis, mata, senyum, pipi
  ink(ctx, 2.4, 'rgba(70,44,28,0.9)');
  ctx.beginPath();
  ctx.moveTo(x - r * 0.52, y - r * 0.18);
  ctx.quadraticCurveTo(x - r * 0.34, y - r * 0.3, x - r * 0.16, y - r * 0.18);
  ctx.moveTo(x + r * 0.16, y - r * 0.18);
  ctx.quadraticCurveTo(x + r * 0.34, y - r * 0.3, x + r * 0.52, y - r * 0.18);
  ctx.stroke();
  outlined(ctx, () => ctx.ellipse(x - r * 0.34, y + r * 0.04, r * 0.11, r * 0.15, 0, 0, Math.PI * 2), '#2e2118', 0, null);
  outlined(ctx, () => ctx.ellipse(x + r * 0.34, y + r * 0.04, r * 0.11, r * 0.15, 0, 0, Math.PI * 2), '#2e2118', 0, null);
  if (L.glasses) {
    ink(ctx, 2, 'rgba(58,50,44,0.85)');
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(x + side * r * 0.34, y + r * 0.04, r * 0.24, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(x - r * 0.1, y + r * 0.04);
    ctx.lineTo(x + r * 0.1, y + r * 0.04);
    ctx.stroke();
  }
  ink(ctx, 2.2, 'rgba(120,60,50,0.85)');
  ctx.beginPath();
  ctx.arc(x, y + r * 0.32, r * 0.26, 0.18 * Math.PI, 0.82 * Math.PI);
  ctx.stroke();
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#e8735e';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + side * r * 0.66, y + r * 0.24, r * 0.18, r * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function dateStatic(ctx, { w, h, hour, place = 'alun', look = null }) {
  const night = hour > 18.6 || hour < 5.4;
  const dusk = !night && hour > 16.4;
  const warm = night || dusk;

  /* ------------------------------- langit ------------------------------- */
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  if (night) {
    sky.addColorStop(0, '#121a2e');
    sky.addColorStop(0.55, '#22304c');
    sky.addColorStop(1, '#3c4a63');
  } else if (dusk) {
    sky.addColorStop(0, '#5d6c9e');
    sky.addColorStop(0.42, '#c98a86');
    sky.addColorStop(0.72, '#f0b276');
    sky.addColorStop(1, '#ffd79a');
  } else {
    sky.addColorStop(0, '#a8d5ec');
    sky.addColorStop(0.6, '#cfe8f2');
    sky.addColorStop(1, '#eef6f2');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h * 0.66);

  // bintang saat malam
  if (night) {
    ctx.save();
    for (let i = 0; i < 26; i++) {
      const sx = ((i * 0.163) % 1) * w;
      const sy = ((i * 0.097) % 1) * h * 0.42;
      ctx.globalAlpha = 0.25 + ((i * 7) % 5) * 0.13;
      ctx.fillStyle = '#fff8e0';
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.restore();
  } else {
    // matahari: tinggi kalau siang, rendah kalau sore
    const sx = w * 0.74;
    const elev = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
    const sy = h * (0.5 - elev * 0.34);
    const sun = ctx.createRadialGradient(sx, sy, 4, sx, sy, h * 0.22);
    sun.addColorStop(0, 'rgba(255,246,206,0.95)');
    sun.addColorStop(0.35, 'rgba(255,214,140,0.55)');
    sun.addColorStop(1, 'rgba(255,190,120,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(sx - h * 0.25, sy - h * 0.25, h * 0.5, h * 0.5);
    outlined(ctx, () => ctx.arc(sx, sy, h * 0.048, 0, Math.PI * 2), '#fff6cd', 2.4, 'rgba(220,170,90,0.7)');
  }
  // awan gembul
  for (let i = 0; i < 3; i++) {
    const cx = w * (0.12 + i * 0.29);
    const cy = h * (0.12 + (i % 2) * 0.07);
    const cw = w * 0.09;
    ctx.save();
    ctx.globalAlpha = night ? 0.22 : 0.7;
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.arc(cx, cy, cw * 0.42, 0, Math.PI * 2);
      ctx.arc(cx + cw * 0.42, cy + cw * 0.06, cw * 0.3, 0, Math.PI * 2);
      ctx.arc(cx - cw * 0.4, cy + cw * 0.08, cw * 0.26, 0, Math.PI * 2);
      ctx.rect(cx - cw * 0.42, cy + cw * 0.04, cw * 0.84, cw * 0.22);
    }, night ? '#4b5a72' : '#fff6ea', 0, null);
    ctx.restore();
  }

  /* --------------------------- siluet kota --------------------------- */
  const gY = h * 0.545;
  ctx.save();
  ctx.fillStyle = night ? '#1b2434' : dusk ? '#6a5570' : '#9fb6a6';
  const roofs = [
    [0.0, 0.1, 0.05], [0.1, 0.09, 0.045], [0.19, 0.12, 0.062], [0.31, 0.08, 0.04],
    [0.39, 0.11, 0.055], [0.5, 0.09, 0.05], [0.59, 0.13, 0.06], [0.72, 0.1, 0.045],
    [0.82, 0.09, 0.055], [0.91, 0.12, 0.05],
  ];
  for (const [fx, fw, fh] of roofs) {
    const bw = w * fw;
    const bh = h * fh;
    ctx.fillRect(w * fx, gY - bh, bw, bh);
    // atap miring
    ctx.beginPath();
    ctx.moveTo(w * fx - w * 0.008, gY - bh);
    ctx.lineTo(w * fx + bw * 0.5, gY - bh - h * 0.032);
    ctx.lineTo(w * fx + bw + w * 0.008, gY - bh);
    ctx.closePath();
    ctx.fill();
  }
  // kubah masjid + menara
  ctx.beginPath();
  ctx.arc(w * 0.455, gY - h * 0.085, w * 0.028, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(w * 0.428, gY - h * 0.085, w * 0.055, h * 0.085);
  ctx.fillRect(w * 0.505, gY - h * 0.17, w * 0.012, h * 0.17);
  ctx.beginPath();
  ctx.moveTo(w * 0.503, gY - h * 0.17);
  ctx.lineTo(w * 0.511, gY - h * 0.185);
  ctx.lineTo(w * 0.519, gY - h * 0.17);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  /* ------------------------- pohon & pendopo ------------------------- */
  // pohon kiri-kanan
  const tree = (tx, scale) => {
    outlined(ctx, () => rr(ctx, tx - w * 0.006 * scale, gY - h * 0.16 * scale, w * 0.012 * scale, h * 0.16 * scale, 3),
      night ? '#2c2620' : '#5a4432', 2.4, 'rgba(40,30,20,0.8)');
    const cols = night ? ['#1d3b33', '#25473c'] : dusk ? ['#3f5a42', '#4e6b4a'] : ['#5f8f5a', '#73a566'];
    for (let i = 0; i < 3; i++) {
      outlined(ctx, () => {
        ctx.beginPath();
        ctx.arc(tx + (i - 1) * w * 0.022 * scale, gY - h * (0.19 + (i % 2) * 0.022) * scale, w * 0.032 * scale, 0, Math.PI * 2);
      }, cols[i % 2], 2.6, 'rgba(30,44,30,0.75)');
    }
  };
  tree(w * 0.075, 1.15);
  tree(w * 0.945, 1.0);

  if (place === 'alun') {
    // pendopo joglo di kiri belakang
    const px = w * 0.17;
    const py = gY - h * 0.2;
    const pw = w * 0.2;
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(px - pw * 0.14, py + h * 0.06);
      ctx.lineTo(px + pw * 0.5, py - h * 0.055);
      ctx.lineTo(px + pw * 1.14, py + h * 0.06);
      ctx.lineTo(px + pw * 0.86, py + h * 0.075);
      ctx.lineTo(px + pw * 0.5, py - h * 0.02);
      ctx.lineTo(px + pw * 0.14, py + h * 0.075);
      ctx.closePath();
    }, night ? '#2b2a36' : '#4a4356', 3, 'rgba(30,26,24,0.9)');
    // tiang
    for (const fx of [0.08, 0.34, 0.66, 0.92]) {
      outlined(ctx, () => rr(ctx, px + pw * fx, py + h * 0.075, w * 0.008, h * 0.09, 3),
        night ? '#3a3026' : '#7a5a3c', 2.4, 'rgba(40,28,18,0.85)');
    }
    // lampu gantung pendopo
    outlined(ctx, () => ctx.arc(px + pw * 0.5, py + h * 0.05, h * 0.016, 0, Math.PI * 2), '#ffe9b0', 2.2, 'rgba(160,120,50,0.8)');
  } else {
    // taman: lampu taman + pagar rendah + kolam
    outlined(ctx, () => rr(ctx, w * 0.16, gY - h * 0.19, w * 0.006, h * 0.19, 2), '#3c4a44', 2, 'rgba(28,36,32,0.85)');
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(w * 0.145, gY - h * 0.19);
      ctx.lineTo(w * 0.181, gY - h * 0.19);
      ctx.lineTo(w * 0.176, gY - h * 0.205);
      ctx.lineTo(w * 0.15, gY - h * 0.205);
      ctx.closePath();
    }, night ? '#ffe6a8' : '#dfe8e2', 2.2, 'rgba(60,70,60,0.8)');
    const pool = ctx.createLinearGradient(0, gY, 0, gY + h * 0.05);
    pool.addColorStop(0, night ? '#1d3348' : dusk ? '#8a7a86' : '#8fc6cf');
    pool.addColorStop(1, night ? '#152534' : '#6fa9b6');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(w * 0.2, gY + h * 0.03, w * 0.11, h * 0.026, 0, 0, Math.PI * 2);
    ctx.fill();
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(w * 0.2, gY + h * 0.03, w * 0.11, h * 0.026, 0, 0, Math.PI * 2);
    }, null, 2.2, 'rgba(40,60,60,0.4)');
  }

  /* ------------------------------ tanah ------------------------------ */
  const ground = ctx.createLinearGradient(0, gY, 0, h);
  ground.addColorStop(0, night ? '#22302c' : dusk ? '#59543a' : '#7f9a6a');
  ground.addColorStop(0.55, night ? '#1b2724' : dusk ? '#4a4632' : '#6b8659');
  ground.addColorStop(1, night ? '#141d1c' : dusk ? '#3a3527' : '#587348');
  ctx.fillStyle = ground;
  ctx.fillRect(0, gY, w, h - gY);

  // gelombang rumput / batu
  ctx.save();
  ctx.globalAlpha = 0.25;
  ink(ctx, 2, night ? '#0e1614' : '#3e4a2c');
  for (let i = 0; i < 30; i++) {
    const gx = ((i * 0.071) % 1) * w;
    const gy2 = gY + ((i * 0.037) % 1) * h * 0.14;
    ctx.beginPath();
    ctx.moveTo(gx, gy2 + 6);
    ctx.lineTo(gx + 3, gy2);
    ctx.moveTo(gx + 7, gy2 + 6);
    ctx.lineTo(gx + 9, gy2 + 1);
    ctx.stroke();
  }
  ctx.restore();

  // jalan setapak
  const path = ctx.createLinearGradient(0, gY, 0, gY + h * 0.06);
  path.addColorStop(0, night ? '#3a4038' : dusk ? '#8a8272' : '#bcb8a4');
  path.addColorStop(1, night ? '#2c322c' : dusk ? '#6f6a5c' : '#a5a08e');
  ctx.fillStyle = path;
  ctx.fillRect(0, gY + h * 0.004, w, h * 0.055);
  ink(ctx, 1.8, night ? 'rgba(16,20,18,0.45)' : 'rgba(96,92,76,0.45)');
  for (let i = 0; i < 18; i++) {
    const sx2 = w * ((i * 0.058) % 1);
    ctx.beginPath();
    ctx.moveTo(sx2, gY + h * 0.006);
    ctx.lineTo(sx2 + w * 0.012, gY + h * 0.058);
    ctx.stroke();
  }
  // semak di sisi jalan
  for (const [bx2, s2] of [[0.03, 1], [0.38, 0.8], [0.62, 0.9], [0.98, 1.1]]) {
    for (let i = 0; i < 3; i++) {
      outlined(ctx, () => {
        ctx.beginPath();
        ctx.arc(w * bx2 + (i - 1) * w * 0.016 * s2, gY + h * 0.062 + (i % 2) * h * 0.006, w * 0.017 * s2, 0, Math.PI * 2);
      }, night ? '#1e3630' : dusk ? '#3c5340' : '#5b8a52', 2, 'rgba(30,52,34,0.6)');
    }
  }

  // lesehan: tikar anyaman + lampu minyak kecil di kiri
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(w * 0.03, gY + h * 0.035);
    ctx.lineTo(w * 0.245, gY + h * 0.028);
    ctx.lineTo(w * 0.265, gY + h * 0.082);
    ctx.lineTo(w * 0.048, gY + h * 0.09);
    ctx.closePath();
  }, night ? '#4a4030' : '#c9ae74', 2.4, 'rgba(60,46,26,0.75)');
  ctx.save();
  ctx.globalAlpha = 0.45;
  ink(ctx, 1.6, night ? '#2c2418' : '#8a6d3c');
  for (let i = 1; i < 6; i++) {
    const fx = 0.03 + i * 0.039;
    ctx.beginPath();
    ctx.moveTo(w * fx, gY + h * 0.032);
    ctx.lineTo(w * (fx + 0.006), gY + h * 0.087);
    ctx.stroke();
  }
  ctx.restore();
  // lampu minyak di tikar
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(w * 0.13, gY + h * 0.02);
    ctx.lineTo(w * 0.155, gY + h * 0.02);
    ctx.lineTo(w * 0.15, gY + h * 0.045);
    ctx.lineTo(w * 0.135, gY + h * 0.045);
    ctx.closePath();
  }, night ? '#6a5a3c' : '#cdae72', 2, 'rgba(60,46,26,0.7)');
  outlined(ctx, () => ctx.arc(w * 0.1425, gY + h * 0.013, h * 0.008, 0, Math.PI * 2), '#ffe0a0', 1.8, 'rgba(180,140,60,0.8)');
  // gerobak jualan berpendar di kanan belakang
  const cartX = w * 0.86;
  const cartY = gY - h * 0.02;
  outlined(ctx, () => rr(ctx, cartX - w * 0.05, cartY - h * 0.07, w * 0.1, h * 0.075, 4),
    night ? '#4a3a2c' : '#b0703f', 2.6, 'rgba(46,30,18,0.9)');
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(cartX - w * 0.06, cartY - h * 0.07);
    ctx.lineTo(cartX, cartY - h * 0.1);
    ctx.lineTo(cartX + w * 0.06, cartY - h * 0.07);
    ctx.closePath();
  }, night ? '#5a4a38' : '#c98a52', 2.6, 'rgba(46,30,18,0.9)');
  outlined(ctx, () => ctx.arc(cartX + w * 0.075, cartY - h * 0.085, h * 0.014, 0, Math.PI * 2),
    '#ffe9a8', 2, 'rgba(170,130,60,0.85)');

  /* --------------------------- meja & pasangan --------------------------- */
  const tableY = h * 0.755;
  const px2 = w * 0.615;
  const py2 = h * 0.43;
  const pr2 = Math.min(h * 0.062, w * 0.042);

  // buku catatan & pulpen di sisi mejamu
  outlined(ctx, () => rr(ctx, w * 0.075, tableY + h * 0.012, w * 0.105, h * 0.062, 4),
    night ? '#d9d2c4' : '#fffdf4', 2.4, 'rgba(60,48,34,0.85)');
  ink(ctx, 1.6, night ? 'rgba(60,60,66,0.5)' : 'rgba(150,140,120,0.7)');
  for (let i = 0; i < 3; i++) {
    const yy = tableY + h * (0.026 + i * 0.014);
    ctx.beginPath();
    ctx.moveTo(w * 0.088, yy);
    ctx.lineTo(w * (0.168 - i * 0.008), yy);
    ctx.stroke();
  }
  outlined(ctx, () => rr(ctx, w * 0.192, tableY + h * 0.03, w * 0.05, h * 0.008, 3), '#3f6f9e', 1.6, 'rgba(30,50,70,0.7)');

  // pasangan
  datePartner(ctx, { w, h, x: px2, y: py2, r: pr2, look });

  // meja kayu
  const table = ctx.createLinearGradient(0, tableY, 0, h);
  table.addColorStop(0, night ? '#6b4a32' : '#b98756');
  table.addColorStop(0.14, night ? '#573a26' : '#a0703f');
  table.addColorStop(1, night ? '#3d2a1c' : '#7a5230');
  ctx.fillStyle = table;
  ctx.fillRect(0, tableY, w, h - tableY);
  ink(ctx, 3, 'rgba(46,28,14,0.8)');
  ctx.beginPath();
  ctx.moveTo(0, tableY);
  ctx.lineTo(w, tableY);
  ctx.stroke();
  // serat kayu
  ctx.save();
  ctx.globalAlpha = 0.28;
  ink(ctx, 2, night ? '#2a1c12' : '#6b4425');
  for (let i = 0; i < 5; i++) {
    const ly = tableY + h * (0.03 + i * 0.045);
    ctx.beginPath();
    ctx.moveTo(0, ly);
    ctx.bezierCurveTo(w * 0.3, ly - 3, w * 0.7, ly + 3, w, ly);
    ctx.stroke();
  }
  ctx.restore();

  // dua gelas es teh + piring gorengan + lilin
  const glass = (gx, gy, gy2, filled = true) => {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(gx - w * 0.014, gy);
      ctx.lineTo(gx + w * 0.014, gy);
      ctx.lineTo(gx + w * 0.011, gy2);
      ctx.lineTo(gx - w * 0.011, gy2);
      ctx.closePath();
    }, night ? 'rgba(150,180,180,0.45)' : 'rgba(214,238,238,0.75)', 2.4, 'rgba(70,90,86,0.85)');
    if (filled) {
      outlined(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(gx - w * 0.0125, gy + h * 0.012);
        ctx.lineTo(gx + w * 0.0125, gy + h * 0.012);
        ctx.lineTo(gx + w * 0.0095, gy2 - h * 0.004);
        ctx.lineTo(gx - w * 0.0095, gy2 - h * 0.004);
        ctx.closePath();
      }, '#c98a3f', 0, null);
    }
    // sedotan
    outlined(ctx, () => rr(ctx, gx + w * 0.002, gy - h * 0.022, w * 0.004, h * 0.026, 2), '#e0654f', 1.4, 'rgba(120,40,30,0.6)');
  };
  glass(w * 0.375, tableY - h * 0.005, tableY + h * 0.075);
  glass(w * 0.617, tableY - h * 0.002, tableY + h * 0.07);
  // piring gorengan
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(w * 0.5, tableY + h * 0.062, w * 0.058, h * 0.026, 0, 0, Math.PI * 2);
  }, night ? '#cfcac0' : '#fdf8ec', 2.6, 'rgba(70,60,46,0.85)');
  for (let i = 0; i < 4; i++) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(w * (0.48 + i * 0.014), tableY + h * (0.054 + (i % 2) * 0.008), w * 0.013, h * 0.011, 0.3, 0, Math.PI * 2);
    }, i % 2 ? '#d9a04e' : '#c9862f', 1.6, 'rgba(110,70,20,0.6)');
  }
  // vas bunga kecil
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(w * 0.205, tableY + h * 0.006);
    ctx.lineTo(w * 0.245, tableY + h * 0.006);
    ctx.lineTo(w * 0.238, tableY + h * 0.05);
    ctx.lineTo(w * 0.212, tableY + h * 0.05);
    ctx.closePath();
  }, night ? '#9fb0ae' : '#dbe8e2', 2.4, 'rgba(60,80,74,0.85)');
  ink(ctx, 2, 'rgba(70,96,60,0.85)');
  ctx.beginPath();
  ctx.moveTo(w * 0.225, tableY + h * 0.008);
  ctx.lineTo(w * 0.225, tableY - h * 0.03);
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(w * (0.225 + (i - 1) * 0.012), tableY - h * 0.032, w * 0.009, h * 0.012, (i - 1) * 0.5, 0, Math.PI * 2);
    }, i === 1 ? '#e8848a' : '#f0b0b6', 1.8, 'rgba(160,80,90,0.7)');
  }
  // botol teh dingin
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(w * 0.664, tableY + h * 0.006);
    ctx.lineTo(w * 0.7, tableY + h * 0.006);
    ctx.lineTo(w * 0.698, tableY + h * 0.034);
    ctx.quadraticCurveTo(w * 0.692, tableY + h * 0.042, w * 0.69, tableY + h * 0.048);
    ctx.lineTo(w * 0.674, tableY + h * 0.048);
    ctx.quadraticCurveTo(w * 0.672, tableY + h * 0.042, w * 0.666, tableY + h * 0.034);
    ctx.closePath();
  }, night ? 'rgba(96,72,40,0.9)' : 'rgba(178,124,50,0.92)', 2.2, 'rgba(80,52,18,0.85)');
  outlined(ctx, () => rr(ctx, w * 0.669, tableY + h * 0.016, w * 0.026, h * 0.016, 2), '#f4e6c8', 1.4, 'rgba(120,88,40,0.55)');
  outlined(ctx, () => rr(ctx, w * 0.674, tableY + h * 0.044, w * 0.016, h * 0.012, 2), '#c8483a', 1.6, 'rgba(120,30,24,0.7)');

  // lilin dalam gelas
  const candleX = w * 0.755;
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(candleX - w * 0.018, tableY + h * 0.005);
    ctx.lineTo(candleX + w * 0.018, tableY + h * 0.005);
    ctx.lineTo(candleX + w * 0.016, tableY + h * 0.05);
    ctx.lineTo(candleX - w * 0.016, tableY + h * 0.05);
    ctx.closePath();
  }, 'rgba(250,240,214,0.45)', 2.2, 'rgba(90,80,50,0.7)');
  outlined(ctx, () => rr(ctx, candleX - w * 0.006, tableY - h * 0.022, w * 0.012, h * 0.03, 3), '#f4e6c4', 1.8, 'rgba(120,100,60,0.7)');
}

function dateLive(ctx, { w, h, t, hour }) {
  const night = hour > 18.6 || hour < 5.4;
  const tableY = h * 0.755;

  // lilin: api menari + halo
  const candleX = w * 0.755;
  const fy = tableY - h * 0.03;
  ctx.save();
  const glow = ctx.createRadialGradient(candleX, fy, 2, candleX, fy, h * 0.16);
  glow.addColorStop(0, `rgba(255,214,130,${0.34 + Math.sin(t * 9) * 0.06})`);
  glow.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(candleX - h * 0.18, fy - h * 0.18, h * 0.36, h * 0.36);
  const fh = h * 0.028 + Math.sin(t * 7.5) * h * 0.006;
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(candleX, fy - fh);
    ctx.quadraticCurveTo(candleX + w * 0.006, fy - fh * 0.35, candleX, fy);
    ctx.quadraticCurveTo(candleX - w * 0.006, fy - fh * 0.35, candleX, fy - fh);
    ctx.closePath();
  }, '#ffd66a', 1.6, 'rgba(220,140,40,0.8)');
  ctx.restore();

  // uap dari gorengan
  ctx.save();
  ctx.strokeStyle = 'rgba(255,246,224,0.32)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const ph = (t * 0.22 + i * 0.5) % 1;
    const ox = w * (0.49 + i * 0.03);
    ctx.globalAlpha = 0.42 * (1 - ph);
    ctx.beginPath();
    ctx.moveTo(ox, tableY + h * 0.04);
    ctx.bezierCurveTo(ox - 10, tableY - h * 0.02 - ph * h * 0.04, ox + 12, tableY - h * 0.05 - ph * h * 0.06, ox, tableY - h * 0.08 - ph * h * 0.07);
    ctx.stroke();
  }
  ctx.restore();

  // lampion / kunang-kunang
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const lx = w * (0.08 + i * 0.12) + Math.sin(t * 0.25 + i) * w * 0.01;
    const ly = h * (0.075 + (i % 3) * 0.022) + Math.cos(t * 0.8 + i * 1.7) * h * 0.006;
    const pulse = 0.5 + Math.sin(t * 1.7 + i) * 0.28;
    ctx.globalAlpha = night ? 0.55 + pulse * 0.3 : 0.16 + pulse * 0.1;
    const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, h * 0.035);
    g.addColorStop(0, 'rgba(255,226,150,0.95)');
    g.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, h * 0.035, 0, Math.PI * 2);
    ctx.fill();
    outlined(ctx, () => ctx.arc(lx, ly, h * 0.007, 0, Math.PI * 2), '#ffd98a', 1.2, 'rgba(190,130,50,0.7)');
  }
  ctx.restore();

  // tali lampion yang melengkung
  ctx.save();
  ctx.globalAlpha = night ? 0.5 : 0.22;
  ink(ctx, 1.6, '#2a2018');
  ctx.beginPath();
  ctx.moveTo(-10, h * 0.05);
  ctx.quadraticCurveTo(w * 0.5, h * 0.14, w + 10, h * 0.045);
  ctx.stroke();
  ctx.restore();

  // kunang-kunang di taman saat malam
  if (night) {
    ctx.save();
    for (let i = 0; i < 8; i++) {
      const fx = w * (0.12 + ((i * 0.11) % 0.8)) + Math.sin(t * 0.6 + i * 1.3) * w * 0.02;
      const fy = h * (0.52 + ((i * 0.043) % 0.22)) + Math.cos(t * 0.9 + i) * h * 0.012;
      ctx.globalAlpha = 0.25 + 0.45 * Math.abs(Math.sin(t * 1.4 + i));
      ctx.fillStyle = '#d8f0a0';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** Latar kencan: lesehan di alun-alun atau bangku taman. */
export function paintDateScene(ctx, opts = {}) {
  const place = opts.place === 'taman' ? 'taman' : 'alun';
  const look = opts.look || null;
  const tag = look ? `${look.style}-${look.shirt}` : 'x';
  paintWithLayer(
    ctx, opts, `date-${place}-${tag}`,
    (c, size) => dateStatic(c, { ...size, hour: size.hour, place, look }),
    dateLive,
  );
}

/* ------------------------------------------------------------------ */
/*  Santai: duduk di bangku taman / pendopo                            */
/* ------------------------------------------------------------------ */

function restStatic(ctx, { w, h, hour, place = 'taman' }) {
  const night = hour > 18.6 || hour < 5.4;
  const dusk = !night && hour > 16.4;
  const warm = night || dusk;
  const gY = h * 0.575;

  /* ------------------------------- langit ------------------------------- */
  const sky = ctx.createLinearGradient(0, 0, 0, gY);
  if (night) {
    sky.addColorStop(0, '#101a2c');
    sky.addColorStop(0.6, '#22314c');
    sky.addColorStop(1, '#3f4d66');
  } else if (dusk) {
    sky.addColorStop(0, '#6f7ba8');
    sky.addColorStop(0.45, '#c9929c');
    sky.addColorStop(0.78, '#f2b98a');
    sky.addColorStop(1, '#ffdda6');
  } else {
    sky.addColorStop(0, '#a9d8ef');
    sky.addColorStop(0.65, '#d6ecf4');
    sky.addColorStop(1, '#f2f7ee');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, gY + 2);

  if (night) {
    ctx.save();
    for (let i = 0; i < 30; i++) {
      const sx = ((i * 0.171) % 1) * w;
      const sy = ((i * 0.089) % 1) * gY * 0.7;
      ctx.globalAlpha = 0.22 + ((i * 5) % 6) * 0.11;
      ctx.fillStyle = '#fff8e0';
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.restore();
  } else {
    const elev = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
    const sx = w * 0.68;
    const sy = h * (0.5 - elev * 0.36);
    const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, h * 0.26);
    halo.addColorStop(0, 'rgba(255,248,214,0.95)');
    halo.addColorStop(0.4, 'rgba(255,222,160,0.5)');
    halo.addColorStop(1, 'rgba(255,198,130,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sx - h * 0.28, sy - h * 0.28, h * 0.56, h * 0.56);
    outlined(ctx, () => ctx.arc(sx, sy, h * 0.05, 0, Math.PI * 2), '#fff8d8', 2.4, 'rgba(226,178,100,0.65)');
  }

  // awan gemuk bergaya kartun
  const cloud = (cx, cy, cw, alpha) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.arc(cx - cw * 0.34, cy + cw * 0.1, cw * 0.28, 0, Math.PI * 2);
      ctx.arc(cx, cy - cw * 0.06, cw * 0.4, 0, Math.PI * 2);
      ctx.arc(cx + cw * 0.38, cy + cw * 0.12, cw * 0.26, 0, Math.PI * 2);
      ctx.rect(cx - cw * 0.6, cy + cw * 0.08, cw * 1.2, cw * 0.26);
    }, night ? '#3c4a63' : dusk ? '#f7dcc0' : '#ffffff', 0, null);
    ctx.restore();
  };
  cloud(w * 0.24, h * 0.14, w * 0.14, night ? 0.5 : 0.85);
  cloud(w * 0.55, h * 0.09, w * 0.1, night ? 0.4 : 0.7);
  cloud(w * 0.82, h * 0.18, w * 0.12, night ? 0.35 : 0.6);

  /* ------------------------------ cakrawala ------------------------------ */
  // bukit dua lapis
  for (const [off, col, hh] of [
    [0.02, night ? '#1e2a3c' : dusk ? '#6d5a72' : '#a9c3b4', 0.1],
    [-0.03, night ? '#26374a' : dusk ? '#85708a' : '#c2d5c4', 0.06],
  ]) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, gY);
    for (let i = 0; i <= 8; i++) {
      const x = (i / 8) * w;
      const y = gY - h * hh * (0.5 + 0.5 * Math.sin(i * 1.3 + off * 10));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, gY);
    ctx.closePath();
    ctx.fill();
  }
  // siluet kota kecil
  ctx.save();
  ctx.fillStyle = night ? '#151d2b' : dusk ? '#5c4a63' : '#94b0a2';
  for (const [fx, fw, fh] of [[0.02, 0.06, 0.04], [0.1, 0.05, 0.055], [0.18, 0.07, 0.035],
    [0.3, 0.05, 0.05], [0.4, 0.06, 0.04], [0.5, 0.05, 0.06], [0.6, 0.07, 0.042], [0.72, 0.05, 0.05], [0.84, 0.06, 0.038]]) {
    ctx.fillRect(w * fx, gY - h * fh, w * fw, h * fh);
    ctx.beginPath();
    ctx.moveTo(w * fx - w * 0.006, gY - h * fh);
    ctx.lineTo(w * fx + w * fw * 0.5, gY - h * fh - h * 0.022);
    ctx.lineTo(w * fx + w * fw + w * 0.006, gY - h * fh);
    ctx.closePath();
    ctx.fill();
  }
  // menara masjid
  ctx.fillRect(w * 0.455, gY - h * 0.115, w * 0.008, h * 0.115);
  ctx.beginPath();
  ctx.moveTo(w * 0.4535, gY - h * 0.115);
  ctx.lineTo(w * 0.459, gY - h * 0.128);
  ctx.lineTo(w * 0.4645, gY - h * 0.115);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  /* --------------------------- taman / pendopo --------------------------- */
  const ground = ctx.createLinearGradient(0, gY, 0, h * 0.86);
  ground.addColorStop(0, night ? '#20302c' : dusk ? '#54573a' : '#7d9c6c');
  ground.addColorStop(1, night ? '#16211f' : dusk ? '#3d4230' : '#5f7c53');
  ctx.fillStyle = ground;
  ctx.fillRect(0, gY, w, h * 0.86 - gY);

  // jalan setapak
  const path = ctx.createLinearGradient(0, gY + h * 0.02, 0, gY + h * 0.08);
  path.addColorStop(0, night ? '#39403a' : dusk ? '#8b8372' : '#c3bda7');
  path.addColorStop(1, night ? '#2a312c' : dusk ? '#6f6a5a' : '#a8a28e');
  ctx.fillStyle = path;
  ctx.beginPath();
  ctx.moveTo(w * 0.12, gY + h * 0.02);
  ctx.lineTo(w * 0.88, gY + h * 0.02);
  ctx.lineTo(w, gY + h * 0.085);
  ctx.lineTo(0, gY + h * 0.085);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.globalAlpha = 0.35;
  ink(ctx, 1.8, night ? '#1a221e' : '#8a8574');
  for (let i = 0; i < 10; i++) {
    const x = w * (0.14 + i * 0.08);
    ctx.beginPath();
    ctx.moveTo(x, gY + h * 0.022);
    ctx.lineTo(x - w * 0.012, gY + h * 0.083);
    ctx.stroke();
  }
  ctx.restore();

  if (place === 'alun') {
    // pendopo di kanan: atap joglo + tiang
    const px = w * 0.63;
    const py = gY - h * 0.16;
    const pw = w * 0.26;
    // bayangan di tanah supaya pendopo tidak mengapung
    ctx.save();
    ctx.globalAlpha = night ? 0.42 : 0.3;
    ctx.fillStyle = '#1b2418';
    ctx.beginPath();
    ctx.ellipse(px + pw * 0.5, py + h * 0.142, pw * 0.46, h * 0.02, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(px - pw * 0.12, py + h * 0.05);
      ctx.lineTo(px + pw * 0.5, py - h * 0.045);
      ctx.lineTo(px + pw * 1.12, py + h * 0.05);
      ctx.lineTo(px + pw * 0.86, py + h * 0.062);
      ctx.lineTo(px + pw * 0.5, py - h * 0.012);
      ctx.lineTo(px + pw * 0.14, py + h * 0.062);
      ctx.closePath();
    }, night ? '#2a2a36' : '#4c4557', 3, 'rgba(30,26,24,0.9)');
    for (const fx of [0.08, 0.34, 0.66, 0.92]) {
      outlined(ctx, () => rr(ctx, px + pw * fx, py + h * 0.062, w * 0.007, h * 0.085, 3),
        night ? '#3a3026' : '#7a5a3c', 2.2, 'rgba(40,28,18,0.85)');
    }
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(px + pw * 0.5, py + h * 0.11, pw * 0.4, h * 0.026, 0, 0, Math.PI * 2);
    }, night ? '#3a3428' : '#c8b78a', 2.2, 'rgba(70,58,36,0.6)');
  } else {
    // taman: kolam + lampu taman + pagar rendah
    const pool = ctx.createLinearGradient(0, gY + h * 0.09, 0, gY + h * 0.16);
    pool.addColorStop(0, night ? '#1c3247' : dusk ? '#8b7d8c' : '#8fc9d4');
    pool.addColorStop(1, night ? '#14232f' : '#6aa6b4');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(w * 0.34, gY + h * 0.125, w * 0.24, h * 0.045, 0, 0, Math.PI * 2);
    ctx.fill();
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(w * 0.34, gY + h * 0.125, w * 0.24, h * 0.045, 0, 0, Math.PI * 2);
    }, null, 2.4, 'rgba(50,70,66,0.45)');
    // lampu taman (kanan)
    outlined(ctx, () => rr(ctx, w * 0.845, gY - h * 0.2, w * 0.007, h * 0.2, 2), '#3c4a44', 2.2, 'rgba(28,36,32,0.85)');
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(w * 0.827, gY - h * 0.2);
      ctx.lineTo(w * 0.87, gY - h * 0.2);
      ctx.lineTo(w * 0.864, gY - h * 0.218);
      ctx.lineTo(w * 0.833, gY - h * 0.218);
      ctx.closePath();
    }, night ? '#ffe6a8' : '#e8efe6', 2.2, 'rgba(60,70,60,0.8)');
    // pagar rendah kiri
    for (let i = 0; i < 5; i++) {
      outlined(ctx, () => rr(ctx, w * (0.02 + i * 0.022), gY + h * 0.03, w * 0.006, h * 0.03, 2),
        night ? '#3a3a32' : '#d8d0bc', 1.8, 'rgba(80,72,58,0.7)');
    }
  }

  // semak & bunga liar
  for (const [fx, s2] of [[0.06, 1], [0.24, 0.8], [0.52, 0.9], [0.92, 1.05]]) {
    for (let i = 0; i < 3; i++) {
      outlined(ctx, () => {
        ctx.beginPath();
        ctx.arc(w * fx + (i - 1) * w * 0.014 * s2, gY + h * (0.095 + (i % 2) * 0.008), w * 0.015 * s2, 0, Math.PI * 2);
      }, night ? '#1d3630' : dusk ? '#3b523f' : '#5b8a52', 1.8, 'rgba(30,52,34,0.55)');
    }
  }
  ctx.save();
  for (let i = 0; i < 14; i++) {
    const fx = w * (0.04 + ((i * 0.071) % 0.9));
    const fy = gY + h * (0.15 + ((i * 0.043) % 0.12));
    outlined(ctx, () => ctx.arc(fx, fy, 2.6, 0, Math.PI * 2), ['#efe08a', '#f0b6c8', '#ffffff'][i % 3], 1.2, 'rgba(90,80,50,0.5)');
  }
  ctx.restore();

  /* --------------------------- pohon peneduh --------------------------- */
  const treeX = w * 0.1;
  outlined(ctx, () => rr(ctx, treeX - w * 0.014, gY - h * 0.06, w * 0.028, h * 0.14, 4),
    night ? '#2b241d' : '#5c4634', 2.6, 'rgba(40,30,20,0.85)');
  const leafCols = night ? ['#1b332d', '#224038'] : dusk ? ['#3c5540', '#4a6549'] : ['#4f8049', '#5f9053'];
  for (let i = 0; i < 5; i++) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.arc(treeX + (i - 2) * w * 0.03, gY - h * (0.11 + (i % 2) * 0.028), w * 0.042, 0, Math.PI * 2);
    }, leafCols[i % 2], 2.4, 'rgba(28,44,30,0.7)');
  }

  /* ------------------------- dahan yang membingkai ------------------------- */
  // cabang masuk dari kiri atas dengan dedaunan menggantung
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-w * 0.02, h * 0.02);
    ctx.quadraticCurveTo(w * 0.12, h * 0.03, w * 0.22, h * 0.12);
    ctx.lineTo(w * 0.19, h * 0.15);
    ctx.quadraticCurveTo(w * 0.1, h * 0.07, -w * 0.02, h * 0.06);
    ctx.closePath();
  }, night ? '#241d17' : '#4a3626', 2.4, 'rgba(30,22,14,0.85)');
  const hang = [
    [0.045, 0.075, 0.05], [0.1, 0.055, 0.062], [0.16, 0.085, 0.048],
    [0.075, 0.13, 0.04], [0.2, 0.12, 0.038], [0.02, 0.11, 0.036],
  ];
  for (let i = 0; i < hang.length; i++) {
    const [fx, fy, fr] = hang[i];
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.arc(w * fx, h * fy, w * fr, 0, Math.PI * 2);
    }, leafCols[i % 2], 2.2, 'rgba(26,42,28,0.7)');
  }

  /* ------------------------------- bangku ------------------------------- */
  const seatY = h * 0.845;
  // sandaran bangku (tepi atas)
  outlined(ctx, () => rr(ctx, -w * 0.01, seatY - h * 0.012, w * 1.02, h * 0.022, 6),
    night ? '#4a3524' : '#8f6339', 2.6, 'rgba(40,26,14,0.9)');
  // permukaan duduk (perspektif)
  const seat = ctx.createLinearGradient(0, seatY, 0, h);
  seat.addColorStop(0, night ? '#6a4a30' : '#c08a55');
  seat.addColorStop(0.35, night ? '#5a3f28' : '#a97644');
  seat.addColorStop(1, night ? '#3d2a1b' : '#7d5330');
  ctx.fillStyle = seat;
  ctx.fillRect(0, seatY, w, h - seatY);
  // papan bangku
  ctx.save();
  ctx.globalAlpha = 0.7;
  ink(ctx, 2.6, night ? '#241809' : '#6b4526');
  for (let i = 1; i < 4; i++) {
    const yy = seatY + (h - seatY) * (i * 0.26);
    ctx.beginPath();
    ctx.moveTo(0, yy);
    ctx.lineTo(w, yy);
    ctx.stroke();
  }
  // paku di tiap papan
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 4; i++) {
    const yy = seatY + (h - seatY) * (i * 0.26 + 0.12);
    for (const fx of [0.08, 0.45, 0.9]) {
      ctx.beginPath();
      ctx.arc(w * fx, yy, 2.2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
  // tepi depan bangku
  outlined(ctx, () => rr(ctx, -w * 0.01, h * 0.972, w * 1.02, h * 0.04, 6),
    night ? '#3a2818' : '#6f4a2b', 2.4, 'rgba(36,24,12,0.9)');
  // lengan bangku kiri & kanan
  for (const side of [0, 1]) {
    const ax = side ? w * 0.985 : -w * 0.02;
    outlined(ctx, () => rr(ctx, ax, seatY - h * 0.075, w * 0.035, h * 0.09, 5),
      night ? '#4a3524' : '#97693c', 2.6, 'rgba(40,26,14,0.9)');
  }

  /* ---------------------------- barang di bangku ---------------------------- */
  // kucing tidur melingkar
  const catX = w * 0.155;
  const catY = seatY + h * 0.062;
  const crx = w * 0.078;
  const cry = h * 0.036;
  const furMain = night ? '#c2925e' : '#dfae6c';
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(catX, catY, crx, cry, -0.04, 0, Math.PI * 2);
  }, furMain, 2.6, 'rgba(44,28,16,0.92)');
  // kepala rebah di depan kanan
  const headX = catX + crx * 0.62;
  const headY = catY + cry * 0.28;
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(headX, headY, crx * 0.44, cry * 0.86, 0, 0, Math.PI * 2);
  }, furMain, 2.4, 'rgba(44,28,16,0.9)');
  // telinga
  for (const s2 of [-1, 1]) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(headX + s2 * crx * 0.28, headY - cry * 0.7);
      ctx.lineTo(headX + s2 * crx * 0.1, headY - cry * 1.35);
      ctx.lineTo(headX + s2 * crx * 0.42, headY - cry * 0.95);
      ctx.closePath();
    }, furMain, 1.8, 'rgba(44,28,16,0.88)');
  }
  // mata tidur + hidung + kumis
  ink(ctx, 2.2, 'rgba(44,28,16,0.85)');
  for (const s2 of [-0.34, 0.06]) {
    ctx.beginPath();
    ctx.arc(headX + s2 * crx, headY - cry * 0.02, crx * 0.16, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();
  }
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(headX + crx * 0.14, headY + cry * 0.26);
    ctx.lineTo(headX + crx * 0.26, headY + cry * 0.26);
    ctx.lineTo(headX + crx * 0.2, headY + cry * 0.42);
    ctx.closePath();
  }, '#e8a8a0', 1.2, 'rgba(120,70,64,0.6)');
  ink(ctx, 1.4, 'rgba(90,70,50,0.6)');
  for (const s2 of [-1, 1]) {
    for (const dy of [-0.1, 0.16]) {
      ctx.beginPath();
      ctx.moveTo(headX + s2 * crx * 0.3, headY + cry * (0.24 + dy * 0.3));
      ctx.lineTo(headX + s2 * crx * 0.78, headY + cry * (0.12 + dy));
      ctx.stroke();
    }
  }
  // ekor melingkar di depan badan (dulu digambar dua kali: garis luar lalu bulu)
  const tailPath = () => {
    ctx.beginPath();
    ctx.moveTo(catX + crx * 0.72, catY + cry * 0.85);
    ctx.quadraticCurveTo(catX + crx * 0.1, catY + cry * 1.75, catX - crx * 0.85, catY + cry * 1.15);
    ctx.quadraticCurveTo(catX - crx * 1.15, catY + cry * 0.8, catX - crx * 0.95, catY + cry * 0.5);
  };
  outlined(ctx, tailPath, null, 4.6, 'rgba(44,28,16,0.9)');
  ctx.save();
  ink(ctx, 5.4, furMain);
  ctx.lineCap = 'round';
  tailPath();
  ctx.stroke();
  ctx.restore();

  // gelas teh hangat
  const cupX = w * 0.755;
  const cupY = seatY + h * 0.045;
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(cupX - w * 0.016, cupY);
    ctx.lineTo(cupX + w * 0.016, cupY);
    ctx.lineTo(cupX + w * 0.012, cupY + h * 0.05);
    ctx.lineTo(cupX - w * 0.012, cupY + h * 0.05);
    ctx.closePath();
  }, night ? 'rgba(170,190,190,0.5)' : 'rgba(224,240,240,0.8)', 2.4, 'rgba(70,90,86,0.85)');
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(cupX - w * 0.014, cupY + h * 0.012);
    ctx.lineTo(cupX + w * 0.014, cupY + h * 0.012);
    ctx.lineTo(cupX + w * 0.011, cupY + h * 0.045);
    ctx.lineTo(cupX - w * 0.011, cupY + h * 0.045);
    ctx.closePath();
  }, '#c58b42', 0, null);
  // tatakan
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(cupX, cupY + h * 0.052, w * 0.024, h * 0.008, 0, 0, Math.PI * 2);
  }, night ? '#6c5a48' : '#e8dcc4', 2, 'rgba(70,56,40,0.8)');

  // kantong camilan kertas
  const bagX = w * 0.33;
  const bagTop = seatY + h * 0.018;
  const bagBot = seatY + h * 0.072;
  const bagL = bagX - w * 0.022;
  const bagR = bagX + w * 0.022;
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(bagL, bagTop + h * 0.008);
    ctx.lineTo(bagR, bagTop + h * 0.008);
    ctx.lineTo(bagR - w * 0.002, bagBot);
    ctx.lineTo(bagL + w * 0.002, bagBot);
    ctx.closePath();
  }, night ? '#b0925f' : '#e6c390', 2.4, 'rgba(80,56,26,0.9)');
  // tepi atas berombak (kertas terlipat)
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(bagL - w * 0.004, bagTop + h * 0.01);
    for (let i = 0; i < 4; i++) {
      const x0 = bagL + (bagR - bagL) * (i / 4);
      const x1 = bagL + (bagR - bagL) * ((i + 1) / 4);
      ctx.lineTo((x0 + x1) / 2, bagTop - h * 0.004);
      ctx.lineTo(x1, bagTop + h * 0.01);
    }
    ctx.lineTo(bagR + w * 0.004, bagTop + h * 0.014);
    ctx.lineTo(bagL - w * 0.004, bagTop + h * 0.014);
    ctx.closePath();
  }, night ? '#c9a976' : '#f4dcb2', 2, 'rgba(80,56,26,0.85)');
  // logo & garis kertas
  outlined(ctx, () => ctx.arc(bagX, bagTop + h * 0.038, w * 0.009, 0, Math.PI * 2), '#c8483a', 1.4, 'rgba(140,40,30,0.6)');
  ink(ctx, 1.4, 'rgba(120,84,36,0.5)');
  ctx.beginPath();
  ctx.moveTo(bagL + w * 0.006, bagTop + h * 0.052);
  ctx.lineTo(bagR - w * 0.006, bagTop + h * 0.052);
  ctx.stroke();
}

function restLive(ctx, { w, h, t, hour }) {
  const night = hour > 18.6 || hour < 5.4;
  const seatY = h * 0.845;

  // uap dari gelas teh
  const cupX = w * 0.755;
  const cupY = seatY + h * 0.045;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,250,236,0.4)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const ph = (t * 0.2 + i * 0.5) % 1;
    const ox = cupX + (i - 0.5) * w * 0.008;
    ctx.globalAlpha = 0.4 * (1 - ph);
    ctx.beginPath();
    ctx.moveTo(ox, cupY);
    ctx.bezierCurveTo(ox - 10, cupY - h * 0.03 - ph * h * 0.03, ox + 12, cupY - h * 0.06 - ph * h * 0.04, ox - 2, cupY - h * 0.1 - ph * h * 0.05);
    ctx.stroke();
  }
  ctx.restore();

  // ekor kucing bergerak pelan
  const catX = w * 0.135;
  const catY = seatY + h * 0.055;
  const wag = Math.sin(t * 1.1) * h * 0.006;
  ctx.save();
  ink(ctx, 5, night ? '#7a5c40' : '#bb8b57');
  ctx.beginPath();
  ctx.moveTo(catX - w * 0.055, catY + h * 0.006);
  ctx.quadraticCurveTo(catX - w * 0.09, catY + h * 0.028 + wag, catX - w * 0.03, catY + h * 0.032 + wag);
  ctx.stroke();
  ctx.restore();

  // daun yang berguguran
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const fall = (t * 0.06 + i * 0.33) % 1;
    const lx = w * (0.1 + i * 0.16) + Math.sin(t * 0.9 + i * 2) * w * 0.03;
    const ly = h * (0.12 + fall * 0.62);
    ctx.globalAlpha = 0.55 * (1 - Math.max(0, fall - 0.85) / 0.15);
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(lx, ly, w * 0.008, h * 0.005, Math.sin(t + i) * 0.8, 0, Math.PI * 2);
    }, night ? '#3e5a44' : '#7fa862', 1.2, 'rgba(50,70,40,0.6)');
  }
  ctx.restore();

  // burung lewat saat siang, kunang-kunang saat malam
  ctx.save();
  if (night) {
    for (let i = 0; i < 7; i++) {
      const fx = w * (0.1 + ((i * 0.13) % 0.8)) + Math.sin(t * 0.7 + i) * w * 0.02;
      const fy = h * (0.5 + ((i * 0.05) % 0.26)) + Math.cos(t * 0.9 + i * 1.4) * h * 0.012;
      ctx.globalAlpha = 0.2 + 0.5 * Math.abs(Math.sin(t * 1.3 + i));
      ctx.fillStyle = '#dcf0a8';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const bx = ((t * 0.03) % 1.2 - 0.1) * w;
    const by = h * 0.2 + Math.sin(t * 0.8) * h * 0.012;
    ctx.globalAlpha = 0.45;
    ink(ctx, 2.2, '#3a3a34');
    for (let i = 0; i < 3; i++) {
      const ox = bx + i * w * 0.035;
      const flap = Math.sin(t * 6 + i) * h * 0.006;
      ctx.beginPath();
      ctx.moveTo(ox - w * 0.011, by + flap);
      ctx.quadraticCurveTo(ox, by - h * 0.008, ox + w * 0.011, by + flap);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Latar santai: bangku taman/pendopo dengan teh hangat dan kucing tidur. */
export function paintRestScene(ctx, opts = {}) {
  const place = opts.place === 'alun' ? 'alun' : 'taman';
  paintWithLayer(
    ctx, opts, `rest-${place}`,
    (c, size) => restStatic(c, { ...size, hour: size.hour, place }),
    restLive,
  );
}

/* ------------------------------------------------------------------ */
/*  Ibadah: dalam masjid — mihrab, lampu kuningan, sajadah            */
/* ------------------------------------------------------------------ */

/** Lampu gantung yang benar-benar menyala di lapisan `mosqueLive`. */
const MOSQUE_LAMPS = [
  [0.268, 0.315],
  [0.5, 0.255],
  [0.732, 0.315],
];

function mosqueStatic(ctx, { w, h, hour }) {
  const night = hour > 18.4 || hour < 5.2;
  const dusk = !night && hour > 16.1;
  const floorY = h * 0.615;

  /* ---------------------------- langit-langit ---------------------------- */
  const ceil = ctx.createLinearGradient(0, 0, 0, h * 0.14);
  ceil.addColorStop(0, night ? '#241d16' : '#5d4028');
  ceil.addColorStop(1, night ? '#2f271d' : '#7a5735');
  ctx.fillStyle = ceil;
  ctx.fillRect(0, 0, w, h * 0.14);
  // balok kayu
  ctx.save();
  ink(ctx, 2.4, night ? 'rgba(14,10,6,0.55)' : 'rgba(48,30,16,0.5)');
  for (let i = 0; i < 7; i++) {
    const bx = w * (0.05 + i * 0.15);
    ctx.beginPath();
    ctx.moveTo(bx, 0);
    ctx.lineTo(bx - w * 0.008, h * 0.135);
    ctx.stroke();
  }
  ctx.restore();
  // list langit-langit
  outlined(ctx, () => rr(ctx, -w * 0.01, h * 0.128, w * 1.02, h * 0.022, 4),
    night ? '#4a3a24' : '#a87c4a', 2.4, 'rgba(46,30,16,0.85)');

  /* ------------------------------- dinding ------------------------------- */
  const wall = ctx.createLinearGradient(0, h * 0.14, 0, floorY);
  wall.addColorStop(0, night ? '#3b4236' : dusk ? '#e5d3b6' : '#e9e2ce');
  wall.addColorStop(0.55, night ? '#333a30' : dusk ? '#d9c5a6' : '#ded5bd');
  wall.addColorStop(1, night ? '#2b322a' : dusk ? '#cbb695' : '#d0c5aa');
  ctx.fillStyle = wall;
  ctx.fillRect(0, h * 0.14, w, floorY - h * 0.14);

  /* --------------------------- mihrab di tengah --------------------------- */
  const mw = w * 0.26;
  const mx = w * 0.5 - mw / 2;
  const my = h * 0.185;
  const mh = floorY - my;
  const pointed = (x, y, aw, ah) => {
    const half = aw / 2;
    const spring = y + ah * 0.6;
    ctx.beginPath();
    ctx.moveTo(x, y + ah);
    ctx.lineTo(x, y + spring);
    ctx.quadraticCurveTo(x + aw * 0.02, y + ah * 0.14, x + half, y);
    ctx.quadraticCurveTo(x + aw * 0.98, y + ah * 0.14, x + aw, y + spring);
    ctx.lineTo(x + aw, y + ah);
    ctx.closePath();
  };
  // bingkai luar
  outlined(ctx, () => pointed(mx - w * 0.028, my - h * 0.03, mw + w * 0.056, mh + h * 0.03),
    night ? '#5b6b52' : '#cbb88c', 2.8, 'rgba(56,42,24,0.85)');
  // ceruk
  const niche = ctx.createLinearGradient(0, my, 0, floorY);
  niche.addColorStop(0, night ? '#1d3a34' : '#2f6257');
  niche.addColorStop(0.6, night ? '#16302c' : '#27544a');
  niche.addColorStop(1, night ? '#11241f' : '#1d433b');
  outlined(ctx, () => pointed(mx, my, mw, mh), niche, 2.6, 'rgba(30,18,10,0.9)');
  // garis emas di tepi ceruk
  ctx.save();
  ctx.globalAlpha = 0.75;
  outlined(ctx, () => pointed(mx + w * 0.012, my + h * 0.016, mw - w * 0.024, mh - h * 0.016),
    null, 2, night ? 'rgba(190,152,74,0.5)' : '#d3ac5c');
  ctx.restore();
  // bingkai lengkung dalam (garis emas kembar)
  ctx.save();
  ctx.globalAlpha = 0.55;
  outlined(ctx, () => pointed(mx + w * 0.03, my + h * 0.035, mw - w * 0.06, mh - h * 0.035),
    null, 1.6, night ? 'rgba(150,116,54,0.6)' : 'rgba(122,90,32,0.5)');
  ctx.restore();

  // plinth bertingkat di dasar ceruk
  for (let i = 0; i < 2; i++) {
    outlined(ctx, () => rr(ctx, mx + mw * (0.18 - i * 0.06), floorY - h * (0.022 + i * 0.016),
      mw * (0.64 + i * 0.12), h * 0.014, 3),
      night ? '#2a4a41' : '#3a6f61', 1.8, 'rgba(16,38,32,0.75)');
  }
  // lampu lilin kecil di dasar ceruk (pelengkap lampu gantung di depannya)
  outlined(ctx, () => rr(ctx, mx + mw * 0.5 - w * 0.004, floorY - h * 0.05, w * 0.008, h * 0.022, 2),
    night ? '#d8cfae' : '#f6f0dc', 1.4, 'rgba(80,72,50,0.7)');
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(mx + mw * 0.5 - w * 0.005, floorY - h * 0.052);
    ctx.quadraticCurveTo(mx + mw * 0.5, floorY - h * 0.072, mx + mw * 0.5 + w * 0.005, floorY - h * 0.052);
    ctx.closePath();
  }, '#ffd27a', 1.2, 'rgba(180,110,30,0.7)');

  /* ------------------------------ jendela kiri ------------------------------ */
  const wx = w * 0.045;
  const wy = h * 0.2;
  const ww = w * 0.155;
  const wh = floorY - wy - h * 0.045;
  const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
  if (night) {
    sky.addColorStop(0, '#131b2c');
    sky.addColorStop(1, '#243349');
  } else if (dusk) {
    sky.addColorStop(0, '#f0a862');
    sky.addColorStop(0.55, '#f6cf94');
    sky.addColorStop(1, '#fbe6bd');
  } else {
    sky.addColorStop(0, '#bfe2f0');
    sky.addColorStop(1, '#eaf6f8');
  }
  outlined(ctx, () => pointed(wx, wy, ww, wh), sky, 3, 'rgba(48,32,16,0.9)');
  // terali kayu
  ctx.save();
  ink(ctx, 2.6, 'rgba(60,40,22,0.7)');
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(wx + (ww * i) / 4, wy + wh * 0.02);
    ctx.lineTo(wx + (ww * i) / 4, wy + wh);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(wx, wy + wh * 0.55);
  ctx.lineTo(wx + ww, wy + wh * 0.55);
  ctx.stroke();
  ctx.restore();
  // cahaya dari jendela ke lantai
  if (!night) {
    const beam = ctx.createLinearGradient(0, wy, 0, floorY + h * 0.12);
    beam.addColorStop(0, dusk ? 'rgba(255,214,150,0.34)' : 'rgba(255,250,224,0.42)');
    beam.addColorStop(1, 'rgba(255,250,224,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx + ww, wy);
    ctx.lineTo(wx + ww * 1.9, floorY + h * 0.14);
    ctx.lineTo(wx - ww * 0.5, floorY + h * 0.14);
    ctx.closePath();
    ctx.fill();
  }

  /* ------------------------------- bedug kanan ------------------------------- */
  const bx = w * 0.795;
  const bw = w * 0.155;
  const byTop = h * 0.315;
  // palang & tiang kayu
  outlined(ctx, () => rr(ctx, bx - w * 0.008, byTop, w * 0.008, floorY - byTop, 3),
    night ? '#4a3520' : '#8a5c34', 2.2, 'rgba(44,28,14,0.9)');
  outlined(ctx, () => rr(ctx, bx + bw + w * 0.002, byTop + h * 0.03, w * 0.008, floorY - byTop - h * 0.03, 3),
    night ? '#4a3520' : '#8a5c34', 2.2, 'rgba(44,28,14,0.9)');
  outlined(ctx, () => rr(ctx, bx - w * 0.012, byTop, bw + w * 0.034, h * 0.016, 4),
    night ? '#4a3520' : '#9a6a3e', 2.4, 'rgba(44,28,14,0.9)');
  // tali penggantung
  ctx.save();
  ink(ctx, 1.8, night ? 'rgba(20,14,8,0.75)' : 'rgba(60,40,20,0.65)');
  for (const fx of [0.28, 0.72]) {
    ctx.beginPath();
    ctx.moveTo(bx + bw * fx, byTop + h * 0.016);
    ctx.lineTo(bx + bw * fx, byTop + h * 0.052);
    ctx.stroke();
  }
  ctx.restore();
  // badan bedug (silinder mendatar)
  const drumY = byTop + h * 0.115;
  const drumH = h * 0.155;
  const drumX = bx + w * 0.004;
  const drumW = bw * 0.95;
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(drumX, drumY);
    ctx.lineTo(drumX + drumW, drumY + h * 0.004);
    ctx.lineTo(drumX + drumW, drumY + drumH);
    ctx.lineTo(drumX, drumY + drumH - h * 0.004);
    ctx.closePath();
  }, night ? '#5a3524' : '#a4613a', 2.4, 'rgba(48,24,12,0.9)');
  // paku anyam
  ctx.save();
  ctx.globalAlpha = 0.7;
  ink(ctx, 1.6, 'rgba(46,24,12,0.7)');
  for (let i = 0; i < 5; i++) {
    const px2 = drumX + drumW * (0.18 + i * 0.16);
    ctx.beginPath();
    ctx.moveTo(px2, drumY + h * 0.008);
    ctx.lineTo(px2, drumY + drumH - h * 0.01);
    ctx.stroke();
  }
  ctx.restore();
  // kulit bedug (muka depan menghadap kiri)
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(drumX, drumY + drumH / 2, w * 0.028, drumH * 0.5, 0, 0, Math.PI * 2);
  }, night ? '#c9b691' : '#f2e2bd', 2.4, 'rgba(60,36,16,0.9)');
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(drumX, drumY + drumH / 2, w * 0.02, drumH * 0.36, 0, 0, Math.PI * 2);
  }, null, 1.6, night ? 'rgba(120,96,60,0.55)' : 'rgba(176,140,86,0.6)');
  // penabuh (pemukul) disenderkan di tiang
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(bx + bw * 0.98, floorY - h * 0.028);
    ctx.lineTo(bx + bw * 0.72, floorY - h * 0.12);
  }, null, Math.max(4, w * 0.006), night ? '#3a2a18' : '#6b4626');

  /* ----------------------------- rak kitab kiri ----------------------------- */
  const sx = w * 0.215;
  const sy = floorY - h * 0.15;
  outlined(ctx, () => rr(ctx, sx, sy, w * 0.115, h * 0.15, 5), night ? '#4a3520' : '#8a5c34', 2.4, 'rgba(44,28,14,0.9)');
  for (let i = 0; i < 2; i++) {
    const ry = sy + h * 0.045 + i * h * 0.055;
    outlined(ctx, () => rr(ctx, sx + w * 0.005, ry, w * 0.105, h * 0.008, 2), night ? '#3a2a16' : '#6b4626', 1.4, 'rgba(40,26,12,0.7)');
    for (let b = 0; b < 5; b++) {
      outlined(ctx, () => rr(ctx, sx + w * 0.01 + b * w * 0.019, ry - h * 0.032, w * 0.014, h * 0.03, 2),
        night ? ['#6a5a34', '#4e5c46', '#6b4634'][b % 3] : ['#c8a24a', '#5f8a68', '#a8543c'][b % 3], 1.4, 'rgba(44,28,14,0.8)');
    }
  }

  /* -------------------------------- jam dinding -------------------------------- */
  const cx = w * 0.622;
  const cy = h * 0.215;
  const cr = Math.min(w, h) * 0.032;
  outlined(ctx, () => ctx.arc(cx, cy, cr, 0, Math.PI * 2), night ? '#cfc3a2' : '#f6efdc', 2.6, 'rgba(60,44,24,0.85)');
  ctx.save();
  ink(ctx, 2, 'rgba(56,40,22,0.85)');
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - cr * 0.58); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + cr * 0.42, cy + cr * 0.2); ctx.stroke();
  ctx.restore();

  /* --------------------------------- lantai --------------------------------- */
  const floor = ctx.createLinearGradient(0, floorY, 0, h);
  floor.addColorStop(0, night ? '#2a3630' : dusk ? '#3c5a4a' : '#3f6b56');
  floor.addColorStop(0.45, night ? '#243029' : dusk ? '#355043' : '#37604d');
  floor.addColorStop(1, night ? '#1b2420' : dusk ? '#2b4137' : '#2f5242');
  ctx.fillStyle = floor;
  ctx.fillRect(0, floorY, w, h - floorY);
  // pita sajadah berulang (perspektif: makin dekat makin lebar, motif makin besar)
  let ry = floorY + h * 0.008;
  let step = h * 0.028;
  for (let row = 0; row < 7 && ry < h * 1.05; row++) {
    const bandH = step;
    // pita warna
    ctx.save();
    ctx.globalAlpha = row % 2 ? 0.18 : 0.08;
    ctx.fillStyle = night ? '#9fbc86' : '#e8d79a';
    ctx.fillRect(0, ry + bandH * 0.52, w, bandH * 0.34);
    ctx.globalAlpha = row % 2 ? 0.5 : 0.34;
    ink(ctx, Math.max(1.3, 1.1 + row * 0.5), night ? 'rgba(158,186,136,0.55)' : 'rgba(232,210,144,0.7)');
    const count = Math.max(5, 15 - row * 2);
    const cw = w / count;
    const top2 = ry + bandH * (0.16 + row * 0.02);
    const bot2 = ry + bandH * 0.94;
    // jahitan antar petak
    ink(ctx, Math.max(1, 0.9 + row * 0.35), night ? 'rgba(150,178,130,0.4)' : 'rgba(226,204,140,0.5)');
    for (let i = 0; i <= count; i++) {
      const ax = w * (i / count);
      ctx.beginPath();
      ctx.moveTo(ax, top2);
      ctx.lineTo(ax, bot2);
      ctx.stroke();
    }
    // lengkung mihrab kecil di tiap petak (terisi, bukan garis)
    ctx.save();
    ctx.globalAlpha = row % 2 ? 0.3 : 0.18;
    ctx.fillStyle = night ? '#b4cc98' : '#f0dfa8';
    for (let i = 0; i < count; i++) {
      const ax = w * ((i + 0.5) / count);
      ctx.beginPath();
      ctx.moveTo(ax - cw * 0.32, bot2);
      ctx.lineTo(ax - cw * 0.32, top2 + bandH * 0.34);
      ctx.quadraticCurveTo(ax, top2 - bandH * 0.05, ax + cw * 0.32, top2 + bandH * 0.34);
      ctx.lineTo(ax + cw * 0.32, bot2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();
    // garis pemisah baris
    ctx.save();
    ctx.globalAlpha = 0.4;
    ink(ctx, 1.4 + row * 0.35, night ? 'rgba(8,16,12,0.55)' : 'rgba(18,42,30,0.5)');
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.lineTo(w, ry);
    ctx.stroke();
    ctx.restore();
    ry += bandH;
    step *= 1.42;
  }
  // bayangan bawah (biar lantai tidak "melayang" di tepi layar)
  const vign = ctx.createLinearGradient(0, h * 0.84, 0, h);
  vign.addColorStop(0, 'rgba(6,16,12,0)');
  vign.addColorStop(1, night ? 'rgba(4,10,8,0.72)' : 'rgba(6,18,12,0.6)');
  ctx.fillStyle = vign;
  ctx.fillRect(0, h * 0.84, w, h * 0.16);

  // sajadah di depan (milik pemain) — krem dengan pinggir hijau, terpotong tepi layar
  const prayX = w * 0.5;
  const matTop = h * 0.895;
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(prayX - w * 0.175, h * 1.02);
    ctx.lineTo(prayX - w * 0.128, matTop + h * 0.022);
    ctx.quadraticCurveTo(prayX, matTop - h * 0.03, prayX + w * 0.128, matTop + h * 0.022);
    ctx.lineTo(prayX + w * 0.175, h * 1.02);
    ctx.closePath();
  }, night ? '#8a8f78' : dusk ? '#dccfae' : '#ece0c2', 2.8, 'rgba(38,40,26,0.85)');
  ctx.save();
  ctx.globalAlpha = 0.9;
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(prayX - w * 0.14, h * 1.02);
    ctx.lineTo(prayX - w * 0.104, matTop + h * 0.034);
    ctx.quadraticCurveTo(prayX, matTop - h * 0.012, prayX + w * 0.104, matTop + h * 0.034);
    ctx.lineTo(prayX + w * 0.14, h * 1.02);
  }, null, 2.4, night ? 'rgba(66,92,66,0.7)' : '#4f7a5e');
  ctx.globalAlpha = 0.5;
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(prayX - w * 0.096, h * 1.02);
    ctx.lineTo(prayX - w * 0.07, matTop + h * 0.05);
    ctx.quadraticCurveTo(prayX, matTop + h * 0.014, prayX + w * 0.07, matTop + h * 0.05);
    ctx.lineTo(prayX + w * 0.096, h * 1.02);
  }, null, 1.8, night ? 'rgba(66,92,66,0.5)' : '#7a9a70');
  ctx.restore();

  /* ------------------------------ jemaah di belakang ------------------------------ */
  const jx = w * 0.315;
  const jy = h * 0.80;
  const js = h * 0.001;
  ctx.save();
  ctx.globalAlpha = 0.85;
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(jx, jy + 6 * js, 34 * js, 8 * js, 0, 0, Math.PI * 2);
  }, 'rgba(12,22,18,0.45)', 0, 'rgba(0,0,0,0)');
  // rehal kecil + kitab terbuka di depannya
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(jx - 22 * js, jy + 4 * js);
    ctx.lineTo(jx - 6 * js, jy - 16 * js);
    ctx.lineTo(jx + 16 * js, jy - 16 * js);
    ctx.lineTo(jx + 32 * js, jy + 4 * js);
    ctx.closePath();
  }, night ? '#6b5232' : '#b98a52', 2, 'rgba(46,30,14,0.85)');
  outlined(ctx, () => rr(ctx, jx - 10 * js, jy - 22 * js, 26 * js, 9 * js, 2), '#f6f1dd', 1.6, 'rgba(70,60,40,0.7)');
  // badan (koko putih, tampak belakang)
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(jx - 30 * js, jy);
    ctx.quadraticCurveTo(jx - 34 * js, jy - 44 * js, jx - 17 * js, jy - 52 * js);
    ctx.lineTo(jx + 17 * js, jy - 52 * js);
    ctx.quadraticCurveTo(jx + 34 * js, jy - 44 * js, jx + 30 * js, jy);
    ctx.closePath();
  }, night ? '#c9c8ba' : '#f4f1e6', 2.2, 'rgba(40,36,28,0.85)');
  // lengan & siku menekuk ke depan
  for (const s3 of [-1, 1]) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(jx + s3 * 28 * js, jy - 26 * js, 8 * js, 15 * js, s3 * 0.18, 0, Math.PI * 2);
    }, night ? '#bdbcb0' : '#eae6d8', 1.8, 'rgba(40,36,28,0.8)');
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(jx + s3 * 19 * js, jy - 8 * js, 7 * js, 6 * js, 0, 0, Math.PI * 2);
    }, night ? '#c0a98a' : '#d8b795', 1.6, 'rgba(40,32,22,0.8)');
  }
  // kepala + peci
  outlined(ctx, () => ctx.arc(jx, jy - 62 * js, 13 * js, 0, Math.PI * 2), night ? '#c0a98a' : '#d8b795', 2, 'rgba(40,32,22,0.85)');
  outlined(ctx, () => rr(ctx, jx - 12 * js, jy - 76 * js, 24 * js, 13 * js, 3), '#2b2b30', 1.8, 'rgba(14,14,18,0.9)');
  ctx.restore();

  /* ------------------------------ lampu kuningan ------------------------------ */
  for (let i = 0; i < MOSQUE_LAMPS.length; i++) {
    const lx = MOSQUE_LAMPS[i][0] * w;
    const ly = MOSQUE_LAMPS[i][1] * h;
    const topY = i === 1 ? h * 0.02 : h * 0.06;
    // tali
    ctx.save();
    ink(ctx, 1.8, night ? 'rgba(20,14,8,0.7)' : 'rgba(52,34,16,0.6)');
    ctx.beginPath();
    ctx.moveTo(lx, topY);
    ctx.lineTo(lx, ly - h * 0.03);
    ctx.stroke();
    ctx.restore();
    // kap lampu
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(lx - w * 0.026, ly - h * 0.018);
      ctx.lineTo(lx + w * 0.026, ly - h * 0.018);
      ctx.lineTo(lx + w * 0.014, ly - h * 0.048);
      ctx.lineTo(lx - w * 0.014, ly - h * 0.048);
      ctx.closePath();
    }, night ? '#8a6a2c' : '#c9a24e', 2.2, 'rgba(60,42,14,0.85)');
    // bola kaca
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(lx, ly + h * 0.004, w * 0.02, h * 0.026, 0, 0, Math.PI * 2);
    }, night ? '#f0c264' : '#ffe7a8', 2, 'rgba(96,64,18,0.8)');
  }

  /* ------------------------------- garis mihrab ------------------------------- */
  // pita keramik di kaki dinding
  outlined(ctx, () => rr(ctx, -w * 0.01, floorY - h * 0.03, w * 1.02, h * 0.032, 3),
    night ? '#3d5148' : '#dfe4d2', 2.2, 'rgba(48,54,42,0.6)');
  ctx.save();
  ctx.globalAlpha = 0.5;
  ink(ctx, 1.4, night ? 'rgba(20,30,24,0.5)' : 'rgba(120,138,112,0.55)');
  for (let x = 0; x < w; x += w * 0.045) {
    ctx.beginPath();
    ctx.moveTo(x, floorY - h * 0.03);
    ctx.lineTo(x, floorY + h * 0.002);
    ctx.stroke();
  }
  ctx.restore();
}

function mosqueLive(ctx, { w, h, t, hour, glow = 0.5 }) {
  const night = hour > 18.4 || hour < 5.2;
  const dusk = !night && hour > 16.1;
  const lit = Math.max(0, Math.min(1, glow));
  const base = night ? 0.55 : dusk ? 0.36 : 0.24;
  const strength = base + lit * (night ? 0.45 : 0.36);

  ctx.save();
  // pendar tiap lampu: makin lama kamu diam, makin terang
  for (let i = 0; i < MOSQUE_LAMPS.length; i++) {
    const lx = MOSQUE_LAMPS[i][0] * w;
    const ly = MOSQUE_LAMPS[i][1] * h + h * 0.01;
    const flick = 1 + Math.sin(t * 2.1 + i * 1.7) * 0.04 + Math.sin(t * 5.3 + i) * 0.02;
    const r = Math.min(w, h) * (0.2 + lit * 0.12) * flick;
    const g = ctx.createRadialGradient(lx, ly, r * 0.05, lx, ly, r);
    g.addColorStop(0, `rgba(255,232,168,${0.34 * strength})`);
    g.addColorStop(0.45, `rgba(255,206,120,${0.14 * strength})`);
    g.addColorStop(1, 'rgba(255,200,110,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // pendar mihrab
  const mg = ctx.createRadialGradient(w * 0.5, h * 0.46, h * 0.02, w * 0.5, h * 0.46, h * 0.28 * (0.8 + lit * 0.5));
  mg.addColorStop(0, `rgba(255,226,158,${0.2 * strength})`);
  mg.addColorStop(1, 'rgba(255,220,150,0)');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.46, h * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // debu halus melayang di cahaya
  ctx.save();
  for (let i = 0; i < 16; i++) {
    const seed = i * 12.9898;
    const px = ((Math.sin(seed) * 0.5 + 0.5) * w + t * (6 + (i % 4) * 3)) % w;
    const py = (h * 0.18 + ((Math.cos(seed) * 0.5 + 0.5) * h * 0.5)) + Math.sin(t * 0.7 + i) * h * 0.012;
    ctx.globalAlpha = 0.16 + 0.22 * lit;
    ctx.fillStyle = '#ffe9b8';
    ctx.beginPath();
    ctx.arc(px, py, 1.5 + (i % 3) * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Latar ibadah: dalam masjid — mihrab, mimbar, lampu kuningan, sajadah. */
export function paintMosqueScene(ctx, opts = {}) {
  paintWithLayer(ctx, opts, 'mosque', (c, size) => mosqueStatic(c, { ...size, hour: size.hour }), mosqueLive);
}

/* ------------------------------------------------------------------ */
/*  Bantu Guru: ruang kelas — papan tulis, meja, anak-anak            */
/* ------------------------------------------------------------------ */

function classroomStatic(ctx, { w, h, hour }) {
  const night = hour > 18.4 || hour < 5.4;
  const dusk = !night && hour > 16.4;
  const floorY = h * 0.64;

  /* ------------------------------- dinding ------------------------------- */
  const wall = ctx.createLinearGradient(0, 0, 0, floorY);
  wall.addColorStop(0, night ? '#4d5b5e' : dusk ? '#efdfc6' : '#eef3f1');
  wall.addColorStop(0.6, night ? '#445256' : dusk ? '#e2cfb3' : '#e2ebe7');
  wall.addColorStop(1, night ? '#3b484c' : dusk ? '#d4bf9f' : '#d2dfd9');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, floorY);

  // pita hijau setinggi papan tulis
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = night ? '#3f5f4c' : '#a9c9b2';
  ctx.fillRect(0, h * 0.06, w, h * 0.5);
  ctx.restore();

  /* ------------------------------ papan tulis ------------------------------ */
  const bx = w * 0.395;
  const by = h * 0.115;
  const bw = w * 0.44;
  const bh = h * 0.36;
  outlined(ctx, () => rr(ctx, bx - w * 0.012, by - h * 0.014, bw + w * 0.024, bh + h * 0.028, 8),
    night ? '#5c442a' : '#a9793f', 3, 'rgba(48,30,14,0.9)');
  const board = ctx.createLinearGradient(0, by, 0, by + bh);
  board.addColorStop(0, night ? '#24382e' : '#2f4f3f');
  board.addColorStop(1, night ? '#1c2c24' : '#264237');
  outlined(ctx, () => rr(ctx, bx, by, bw, bh, 5), board, 2.4, 'rgba(18,32,26,0.9)');
  // tulisan kapur: "7 + 8 = ..." ala anak-anak
  ctx.save();
  ctx.globalAlpha = 0.78;
  ctx.strokeStyle = 'rgba(240,244,232,0.82)';
  ctx.fillStyle = 'rgba(240,244,232,0.82)';
  ctx.lineCap = 'round';
  // angka besar di kiri papan
  ctx.font = `900 ${Math.round(h * 0.095)}px Georgia, serif`;
  ctx.fillText('7 + 8 =', bx + bw * 0.07, by + bh * 0.42);
  ctx.fillText('?', bx + bw * 0.63, by + bh * 0.42);
  // huruf-huruf latihan (kanan atas)
  ctx.font = `700 ${Math.round(h * 0.05)}px Georgia, serif`;
  ['a', 'b', 'c', 'd'].forEach((ch, i) => {
    ctx.fillText(ch, bx + bw * (0.6 + i * 0.055), by + bh * 0.2);
  });
  // garis kapur tipis
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = Math.max(1.5, h * 0.003);
  for (let i = 0; i < 3; i++) {
    const gy = by + bh * (0.56 + i * 0.16);
    ctx.beginPath();
    ctx.moveTo(bx + bw * 0.06, gy);
    ctx.lineTo(bx + bw * (0.9 - i * 0.16), gy);
    ctx.stroke();
  }
  ctx.restore();
  // baki kapur + penghapus
  outlined(ctx, () => rr(ctx, bx + w * 0.005, by + bh + h * 0.012, bw - w * 0.01, h * 0.016, 3),
    night ? '#5c442a' : '#b98a52', 2, 'rgba(48,30,14,0.85)');
  for (let i = 0; i < 3; i++) {
    outlined(ctx, () => rr(ctx, bx + bw * (0.1 + i * 0.11), by + bh + h * 0.002, w * 0.014, h * 0.011, 3),
      '#f4f1e2', 1.4, 'rgba(120,110,90,0.7)');
  }
  outlined(ctx, () => rr(ctx, bx + bw * 0.78, by + bh + h * 0.001, w * 0.038, h * 0.014, 3),
    night ? '#3f3a34' : '#6b6459', 1.6, 'rgba(40,36,30,0.85)');

  /* -------------------------------- jendela kiri -------------------------------- */
  for (let i = 0; i < 2; i++) {
    const wx = w * (0.035 + i * 0.14);
    const wy = h * 0.13;
    const ww = w * 0.115;
    const wh = h * 0.3;
    const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
    if (night) {
      sky.addColorStop(0, '#16202f');
      sky.addColorStop(1, '#26374b');
    } else if (dusk) {
      sky.addColorStop(0, '#f0a763');
      sky.addColorStop(0.6, '#f7d29b');
      sky.addColorStop(1, '#fbe8c6');
    } else {
      sky.addColorStop(0, '#bfe4f2');
      sky.addColorStop(1, '#e9f6f9');
    }
    outlined(ctx, () => rr(ctx, wx, wy, ww, wh, 4), sky, 2.6, 'rgba(62,72,64,0.85)');
    // daun jendela
    ctx.save();
    ink(ctx, 2.2, 'rgba(70,84,74,0.8)');
    ctx.beginPath();
    ctx.moveTo(wx + ww * 0.5, wy);
    ctx.lineTo(wx + ww * 0.5, wy + wh);
    ctx.moveTo(wx, wy + wh * 0.48);
    ctx.lineTo(wx + ww, wy + wh * 0.48);
    ctx.stroke();
    ctx.restore();
    // gorden
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(wx - w * 0.008, wy - h * 0.012);
      ctx.quadraticCurveTo(wx + w * 0.03, wy + wh * 0.3, wx + w * 0.012, wy + wh + h * 0.01);
      ctx.lineTo(wx - w * 0.022, wy + wh + h * 0.01);
      ctx.closePath();
    }, night ? '#4a5a63' : dusk ? '#c98a63' : '#e2c48a', 2, 'rgba(70,56,34,0.75)');
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(wx + ww + w * 0.008, wy - h * 0.012);
      ctx.quadraticCurveTo(wx + ww - w * 0.03, wy + wh * 0.3, wx + ww - w * 0.012, wy + wh + h * 0.01);
      ctx.lineTo(wx + ww + w * 0.022, wy + wh + h * 0.01);
      ctx.closePath();
    }, night ? '#4a5a63' : dusk ? '#c98a63' : '#e2c48a', 2, 'rgba(70,56,34,0.75)');
  }

  /* --------------------------------- jam dinding --------------------------------- */
  const cx = w * 0.885;
  const cy = h * 0.175;
  const cr = Math.min(w, h) * 0.036;
  outlined(ctx, () => ctx.arc(cx, cy, cr, 0, Math.PI * 2), night ? '#cfc3a2' : '#f8f3e2', 2.8, 'rgba(56,44,26,0.85)');
  ctx.save();
  ink(ctx, 2.2, 'rgba(56,40,22,0.85)');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * cr * 0.78, cy + Math.sin(a) * cr * 0.78);
    ctx.lineTo(cx + Math.cos(a) * cr * 0.9, cy + Math.sin(a) * cr * 0.9);
    ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - cr * 0.58); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + cr * 0.4, cy + cr * 0.22); ctx.stroke();
  ctx.restore();

  /* ------------------------------ papan tata tertib ------------------------------ */
  outlined(ctx, () => rr(ctx, w * 0.845, h * 0.31, w * 0.115, h * 0.125, 4),
    night ? '#5c5648' : '#d8cdb2', 2.4, 'rgba(72,58,36,0.8)');
  ctx.save();
  ctx.globalAlpha = 0.55;
  ink(ctx, 1.6, night ? 'rgba(30,26,20,0.6)' : 'rgba(90,74,48,0.6)');
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(w * 0.855, h * (0.335 + i * 0.026));
    ctx.lineTo(w * 0.95 - (i % 2) * w * 0.02, h * (0.335 + i * 0.026));
    ctx.stroke();
  }
  ctx.restore();

  /* ------------------------------- poster & peta ------------------------------- */
  outlined(ctx, () => rr(ctx, w * 0.03, h * 0.47, w * 0.1, h * 0.13, 4),
    night ? '#5b6a5a' : '#dfe9d2', 2.2, 'rgba(60,72,56,0.8)');
  ctx.save();
  ctx.globalAlpha = 0.6;
  ink(ctx, 1.6, night ? 'rgba(180,200,170,0.5)' : 'rgba(90,120,86,0.6)');
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(w * 0.038, h * (0.5 + i * 0.03));
    ctx.lineTo(w * 0.122, h * (0.5 + i * 0.03));
    ctx.stroke();
  }
  ctx.restore();

  /* ---------------------------------- lantai ---------------------------------- */
  const floor = ctx.createLinearGradient(0, floorY, 0, h);
  floor.addColorStop(0, night ? '#6a5236' : dusk ? '#c39a68' : '#cfa672');
  floor.addColorStop(1, night ? '#4b3a26' : dusk ? '#a67c4e' : '#b3854f');
  ctx.fillStyle = floor;
  ctx.fillRect(0, floorY, w, h - floorY);
  // bayangan lembut dari dinding
  const fshade = ctx.createLinearGradient(0, floorY, 0, h * 0.82);
  fshade.addColorStop(0, 'rgba(40,26,12,0.22)');
  fshade.addColorStop(1, 'rgba(40,26,12,0)');
  ctx.fillStyle = fshade;
  ctx.fillRect(0, floorY, w, h * 0.82 - floorY);
  // papan lantai
  ctx.save();
  ctx.globalAlpha = 0.45;
  ink(ctx, 1.8, night ? 'rgba(30,20,10,0.6)' : 'rgba(96,64,32,0.5)');
  for (let i = 1; i < 9; i++) {
    const t2 = i / 9;
    const yy = floorY + (h - floorY) * (t2 * t2 * 1.1);
    ctx.beginPath();
    ctx.moveTo(0, yy);
    ctx.lineTo(w, yy);
    ctx.stroke();
  }
  ctx.restore();

  /* ------------------------------ meja guru ------------------------------ */
  const dx = w * 0.085;
  const dw = w * 0.245;
  const dy = h * 0.545;
  outlined(ctx, () => rr(ctx, dx, dy, dw, h * 0.028, 4), night ? '#6b4a2a' : '#b07f47', 2.6, 'rgba(48,30,14,0.9)');
  outlined(ctx, () => rr(ctx, dx + w * 0.012, dy + h * 0.028, dw - w * 0.024, h * 0.085, 4),
    night ? '#4f3722' : '#8d6236', 2.4, 'rgba(48,30,14,0.9)');
  // buku bertumpuk di meja
  for (let i = 0; i < 3; i++) {
    outlined(ctx, () => rr(ctx, dx + dw * 0.56, dy - h * (0.012 + i * 0.012), w * 0.058, h * 0.013, 2),
      ['#b8563f', '#4f7a8a', '#c9a24e'][i], 1.6, 'rgba(50,32,16,0.8)');
  }
  // globe
  outlined(ctx, () => ctx.arc(dx + dw * 0.28, dy - h * 0.038, h * 0.032, 0, Math.PI * 2),
    night ? '#3f6a7a' : '#6fb0c4', 2.2, 'rgba(36,58,66,0.85)');
  ctx.save();
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = night ? '#7a9a5e' : '#a9cf86';
  ctx.beginPath();
  ctx.ellipse(dx + dw * 0.27, dy - h * 0.042, h * 0.016, h * 0.011, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  outlined(ctx, () => rr(ctx, dx + dw * 0.27 - w * 0.004, dy - h * 0.008, w * 0.008, h * 0.012, 2),
    night ? '#6b4a2a' : '#a9793f', 1.6, 'rgba(48,30,14,0.85)');

  /* --------------------------- anak-anak di barisan --------------------------- */
  const drawKid = (kx, ky, ks, look) => {
    // meja di depan anak
    outlined(ctx, () => rr(ctx, kx - ks * 0.46, ky + ks * 0.12, ks * 0.92, ks * 0.2, 5),
      night ? '#6b4a2a' : '#b8834a', 2.4, 'rgba(44,28,12,0.9)');
    outlined(ctx, () => rr(ctx, kx - ks * 0.46, ky + ks * 0.3, ks * 0.92, ks * 0.1, 4),
      night ? '#4a3320' : '#8d6236', 2, 'rgba(44,28,12,0.85)');
    // buku tulis di meja
    outlined(ctx, () => rr(ctx, kx - ks * 0.14, ky + ks * 0.15, ks * 0.28, ks * 0.07, 2),
      '#f6f1e0', 1.4, 'rgba(110,96,70,0.7)');
    // badan (koko sekolah)
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(kx - ks * 0.3, ky + ks * 0.14);
      ctx.quadraticCurveTo(kx - ks * 0.32, ky - ks * 0.24, kx, ky - ks * 0.3);
      ctx.quadraticCurveTo(kx + ks * 0.32, ky - ks * 0.24, kx + ks * 0.3, ky + ks * 0.14);
      ctx.closePath();
    }, night ? '#8f8a7a' : look.shirt, 2, 'rgba(48,40,28,0.85)');
    // kepala
    outlined(ctx, () => ctx.arc(kx, ky - ks * 0.42, ks * 0.19, 0, Math.PI * 2),
      night ? '#a89076' : look.skin, 2, 'rgba(48,38,26,0.85)');
    // rambut
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.arc(kx, ky - ks * 0.44, ks * 0.196, Math.PI * 1.03, Math.PI * 1.97);
      ctx.closePath();
    }, look.hair, 1.6, 'rgba(20,18,16,0.85)');
  };

  const backRow = [
    { x: 0.125, s: 0.1, skin: '#d8b795', hair: '#2b2b30', shirt: '#e8e2d0' },
    { x: 0.3, s: 0.105, skin: '#c9a173', hair: '#3a2a20', shirt: '#e2d8c4' },
    { x: 0.47, s: 0.1, skin: '#dcbb98', hair: '#2b2b30', shirt: '#dfe4ea' },
    { x: 0.645, s: 0.107, skin: '#cfae86', hair: '#3a2a20', shirt: '#e6dcc6' },
    { x: 0.82, s: 0.102, skin: '#d8b795', hair: '#2b2b30', shirt: '#e0dbcb' },
  ];
  for (const k of backRow) drawKid(w * k.x, h * 0.755, h * k.s, k);

  const frontRow = [
    { x: 0.115, s: 0.19, skin: '#cfae86', hair: '#2b2b30', shirt: '#e8e2d0' },
    { x: 0.885, s: 0.2, skin: '#c9a173', hair: '#3a2a20', shirt: '#e6dcc6' },
  ];
  for (const k of frontRow) drawKid(w * k.x, h * 0.98, h * k.s, k);

  /* ---------------------------- bidikan cahaya jendela ---------------------------- */
  if (!night) {
    ctx.save();
    ctx.globalAlpha = dusk ? 0.3 : 0.36;
    const glow = ctx.createLinearGradient(0, h * 0.2, 0, h * 0.85);
    glow.addColorStop(0, dusk ? 'rgba(255,206,140,0.6)' : 'rgba(240,250,240,0.6)');
    glow.addColorStop(1, 'rgba(250,250,230,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.moveTo(w * 0.03, h * 0.16);
    ctx.lineTo(w * 0.28, h * 0.16);
    ctx.lineTo(w * 0.46, h * 0.88);
    ctx.lineTo(w * 0.03, h * 0.88);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // lampu langit-langit
  for (let i = 0; i < 2; i++) {
    const lx = w * (0.3 + i * 0.42);
    outlined(ctx, () => rr(ctx, lx - w * 0.0015, 0, w * 0.003, h * 0.055, 2),
      'rgba(60,60,60,0.7)', 1, 'rgba(40,40,40,0.6)');
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(lx - w * 0.032, h * 0.055);
      ctx.lineTo(lx + w * 0.032, h * 0.055);
      ctx.lineTo(lx + w * 0.022, h * 0.075);
      ctx.lineTo(lx - w * 0.022, h * 0.075);
      ctx.closePath();
    }, night ? '#f5e6b0' : '#fbf8ea', 2, 'rgba(70,70,60,0.7)');
  }
}

function classroomLive(ctx, { w, h, t, hour }) {
  const night = hour > 18.4 || hour < 5.4;
  const dusk = !night && hour > 16.4;

  ctx.save();
  // debu kapur melayang
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#fbfaf0';
  for (let i = 0; i < 22; i++) {
    const seed = i * 7.13;
    const px = ((Math.sin(seed) * 0.5 + 0.5) * w * 0.9 + t * (5 + (i % 5) * 4)) % (w * 0.95);
    const py = h * 0.12 + ((Math.cos(seed) * 0.5 + 0.5) * h * 0.7) + Math.sin(t * 0.6 + i) * h * 0.01;
    ctx.beginPath();
    ctx.arc(px, py, 1.2 + (i % 3) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // pendar lampu langit-langit
  const warm = night || dusk;
  ctx.save();
  for (let i = 0; i < 2; i++) {
    const lx = w * (0.3 + i * 0.42);
    const ly = h * 0.078;
    const r = Math.min(w, h) * 0.24;
    const g = ctx.createRadialGradient(lx, ly, r * 0.06, lx, ly, r);
    g.addColorStop(0, warm ? 'rgba(255,236,180,0.3)' : 'rgba(255,255,240,0.22)');
    g.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // kapur yang berkedip di baki
  ctx.save();
  ctx.globalAlpha = 0.12 + 0.06 * Math.sin(t * 1.4);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(w * 0.4, h * 0.475, w * 0.44, h * 0.004);
  ctx.restore();
}

/** Latar bantu guru: ruang kelas — papan tulis, meja guru, anak-anak. */
export function paintClassroomScene(ctx, opts = {}) {
  paintWithLayer(ctx, opts, 'classroom', classroomStatic, classroomLive);
}

/* ------------------------------------------------------------------ */
/*  Pernikahan: pendopo didekorasi, tamu, kedua mempelai              */
/* ------------------------------------------------------------------ */

/** Posisi lampu hias yang berkedip di `weddingLive`. */
const WEDDING_BULBS = [[0.1, 0.31], [0.2, 0.305], [0.3, 0.31], [0.4, 0.3], [0.5, 0.295],
  [0.6, 0.3], [0.7, 0.31], [0.8, 0.305], [0.9, 0.31]];

function weddingStatic(ctx, { w, h, hour, look = null, tier = 'sedang' }) {
  const night = hour > 18.2 || hour < 5.2;
  const dusk = !night && hour > 16.2;
  const rows = tier === 'besar' ? 4 : tier === 'sedang' ? 3 : 2;
  const floorY = h * 0.63;

  /* -------------------------------- langit -------------------------------- */
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.5);
  if (night) {
    sky.addColorStop(0, '#141d33');
    sky.addColorStop(1, '#2a3350');
  } else if (dusk) {
    sky.addColorStop(0, '#5b4a7a');
    sky.addColorStop(0.55, '#e08a63');
    sky.addColorStop(1, '#f7c98a');
  } else {
    sky.addColorStop(0, '#7fb6d8');
    sky.addColorStop(1, '#d8ecf4');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h * 0.5);
  if (night) {
    ctx.save();
    ctx.fillStyle = '#fdf6dc';
    for (let i = 0; i < 40; i++) {
      const sx = ((i * 97) % 997) / 997 * w;
      const sy = ((i * 53) % 311) / 311 * h * 0.32;
      ctx.globalAlpha = 0.3 + ((i * 37) % 60) / 100;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.2 + (i % 3) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  // siluet kota + menara masjid
  ctx.save();
  ctx.globalAlpha = night ? 0.8 : 0.5;
  ctx.fillStyle = night ? '#151d2e' : '#7a6480';
  for (let i = 0; i < 9; i++) {
    const bx = w * (i * 0.115 - 0.02);
    const bh = h * (0.05 + ((i * 7) % 5) * 0.014);
    ctx.fillRect(bx, h * 0.42 - bh, w * 0.1, bh);
  }
  ctx.fillRect(w * 0.56, h * 0.30, w * 0.008, h * 0.12);
  ctx.beginPath();
  ctx.arc(w * 0.564, h * 0.295, h * 0.012, Math.PI, 0);
  ctx.fill();
  ctx.restore();

  /* -------------------------------- tanah -------------------------------- */
  const ground = ctx.createLinearGradient(0, h * 0.4, 0, h);
  ground.addColorStop(0, night ? '#1d2a24' : dusk ? '#5c4a52' : '#7f9a6a');
  ground.addColorStop(1, night ? '#141c18' : dusk ? '#3e3242' : '#5a7048');
  ctx.fillStyle = ground;
  ctx.fillRect(0, h * 0.4, w, h * 0.6);

  /* ------------------------------- pendopo ------------------------------- */
  // atap joglo dua tingkat
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(w * 0.06, h * 0.30);
    ctx.lineTo(w * 0.5, h * 0.05);
    ctx.lineTo(w * 0.94, h * 0.30);
    ctx.lineTo(w * 0.5, h * 0.235);
    ctx.closePath();
  }, night ? '#2b2118' : '#5a3f27', 3, 'rgba(30,20,12,0.9)');
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(w * 0.3, h * 0.235);
    ctx.lineTo(w * 0.5, h * 0.13);
    ctx.lineTo(w * 0.7, h * 0.235);
    ctx.closePath();
  }, night ? '#3a2c1e' : '#6d4d2f', 2.6, 'rgba(30,20,12,0.85)');
  // tiang
  for (const fx of [0.115, 0.375, 0.625, 0.885]) {
    outlined(ctx, () => rr(ctx, w * fx - w * 0.011, h * 0.29, w * 0.022, floorY - h * 0.29, 4),
      night ? '#4a3626' : '#8a6238', 2.6, 'rgba(40,26,14,0.9)');
  }
  // kain putih di belakang
  const drape = ctx.createLinearGradient(0, h * 0.29, 0, floorY);
  drape.addColorStop(0, night ? '#c9c4b2' : '#fdf7e6');
  drape.addColorStop(1, night ? '#a9a390' : '#e6dcc2');
  ctx.fillStyle = drape;
  ctx.fillRect(w * 0.13, h * 0.3, w * 0.74, floorY - h * 0.3);
  ctx.save();
  ctx.globalAlpha = 0.35;
  ink(ctx, 2, night ? 'rgba(90,80,64,0.6)' : 'rgba(172,150,110,0.55)');
  for (let i = 0; i < 11; i++) {
    const x = w * (0.145 + i * 0.068);
    ctx.beginPath();
    ctx.moveTo(x, h * 0.3);
    ctx.lineTo(x + w * 0.006, floorY);
    ctx.stroke();
  }
  ctx.restore();
  // untaian bunga melintang di kain
  for (let g = 0; g < 2; g++) {
    const gy2 = h * (0.38 + g * 0.055);
    ctx.save();
    ctx.globalAlpha = 0.85;
    ink(ctx, Math.max(2, h * 0.004), night ? '#6d5f4a' : '#b9a170');
    ctx.beginPath();
    ctx.moveTo(w * 0.14, gy2);
    ctx.quadraticCurveTo(w * 0.5, gy2 + h * 0.035, w * 0.86, gy2);
    ctx.stroke();
    ctx.restore();
    for (let i = 0; i <= 12; i++) {
      const t2 = i / 12;
      const fx = w * (0.14 + t2 * 0.72);
      const fy = gy2 + Math.sin(Math.PI * t2) * h * 0.026;
      outlined(ctx, () => ctx.arc(fx, fy, Math.max(2.6, h * 0.006), 0, Math.PI * 2),
        i % 3 === 0 ? '#f0b7c4' : night ? '#d8cfa8' : '#fbeedd', 1.2, 'rgba(140,110,70,0.6)');
    }
  }
  // rangkaian bunga di kaki kain, kiri & kanan mempelai
  for (const side of [0, 1]) {
    const fx = w * (side ? 0.625 : 0.375);
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(fx, h * 0.605, w * 0.032, h * 0.032, 0, 0, Math.PI * 2);
    }, night ? '#4b5c3c' : '#6f8f52', 2.2, 'rgba(40,50,28,0.8)');
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      outlined(ctx, () => ctx.arc(fx + Math.cos(a) * w * 0.019, h * 0.605 + Math.sin(a) * h * 0.019, w * 0.009, 0, Math.PI * 2),
        i % 2 ? '#f4d6de' : '#e8b95c', 1.2, 'rgba(150,110,60,0.6)');
    }
  }

  // janur (daun kelapa muda) di atas mempelai
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.globalAlpha = 0.95;
    ink(ctx, Math.max(3, w * 0.005), night ? '#4e6b34' : '#7fa348');
    for (let k = 0; k < 5; k++) {
      const t2 = k / 4;
      const px = w * (0.5 + side * (0.11 - t2 * 0.11));
      const py = h * (0.3 - Math.sin(t2 * Math.PI * 0.5) * 0.035 - (t2 > 0.5 ? (t2 - 0.5) * 0.06 : 0));
      outlined(ctx, () => {
        ctx.beginPath();
        ctx.ellipse(px, py, w * 0.011, h * 0.017, side * (0.5 - t2), 0, Math.PI * 2);
      }, night ? '#3f5730' : '#8fb45a', 1.4, 'rgba(40,56,30,0.75)');
    }
    ctx.beginPath();
    ctx.moveTo(w * 0.5 + side * w * 0.11, h * 0.3);
    ctx.quadraticCurveTo(w * 0.5 + side * w * 0.055, h * 0.241, w * 0.5, h * 0.268);
    ctx.stroke();
    ctx.restore();
  }
  /* --------------------------------- lantai --------------------------------- */
  const floor = ctx.createLinearGradient(0, floorY, 0, h);
  floor.addColorStop(0, night ? '#3a2d20' : '#a87f52');
  floor.addColorStop(1, night ? '#241b12' : '#7d5a34');
  ctx.fillStyle = floor;
  ctx.fillRect(0, floorY, w, h - floorY);
  // papan lantai pendopo
  ctx.save();
  ctx.globalAlpha = 0.4;
  ink(ctx, 1.6, 'rgba(40,26,12,0.5)');
  for (let i = 1; i < 7; i++) {
    const yy = floorY + (h - floorY) * Math.pow(i / 7, 1.3);
    ctx.beginPath();
    ctx.moveTo(0, yy);
    ctx.lineTo(w, yy);
    ctx.stroke();
  }
  ctx.restore();

  /* -------------------------------- lorong -------------------------------- */
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(w * 0.435, h * 0.885);
    ctx.lineTo(w * 0.565, h * 0.885);
    ctx.lineTo(w * 0.68, h * 1.03);
    ctx.lineTo(w * 0.32, h * 1.03);
    ctx.closePath();
  }, night ? '#5a2320' : '#a83c36', 2.6, 'rgba(50,18,16,0.85)');
  ctx.save();
  ctx.globalAlpha = 0.35;
  ink(ctx, 1.6, night ? 'rgba(240,220,180,0.4)' : 'rgba(255,238,206,0.6)');
  for (let i = 1; i < 4; i++) {
    const t2 = i / 4;
    const yy = h * (0.885 + t2 * 0.145);
    ctx.beginPath();
    ctx.moveTo(w * (0.435 - t2 * 0.115), yy);
    ctx.lineTo(w * (0.565 + t2 * 0.115), yy);
    ctx.stroke();
  }
  ctx.restore();

  /* ------------------------------- kursi tamu ------------------------------- */
  const drawGuest = (gx, gy, gs, tint) => {
    outlined(ctx, () => rr(ctx, gx - gs * 0.42, gy + gs * 0.2, gs * 0.84, gs * 0.16, 3),
      night ? '#40382c' : '#8a6a48', 1.8, 'rgba(40,28,16,0.85)');
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(gx - gs * 0.26, gy + gs * 0.22);
      ctx.quadraticCurveTo(gx - gs * 0.28, gy - gs * 0.16, gx, gy - gs * 0.22);
      ctx.quadraticCurveTo(gx + gs * 0.28, gy - gs * 0.16, gx + gs * 0.26, gy + gs * 0.22);
      ctx.closePath();
    }, tint, 1.8, 'rgba(38,32,24,0.8)');
    outlined(ctx, () => ctx.arc(gx, gy - gs * 0.34, gs * 0.15, 0, Math.PI * 2),
      night ? '#8a7460' : '#d8b795', 1.6, 'rgba(40,32,22,0.8)');
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.arc(gx, gy - gs * 0.36, gs * 0.155, Math.PI * 1.05, Math.PI * 1.95);
      ctx.closePath();
    }, '#2b2b30', 1.2, 'rgba(20,18,16,0.8)');
    ink(ctx, Math.max(1, gs * 0.012), 'rgba(60,44,30,0.55)');
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(gx + sgn * gs * 0.045, gy - gs * 0.32, gs * 0.012, 0, Math.PI * 2);
      ctx.stroke();
    }
  };
  const shirts = night ? ['#5d5a52', '#6a5c50', '#575349'] : ['#c9d6c2', '#dcc9a8', '#c4cfe0'];
  const rowFeet = [0.705, 0.8, 0.9];
  const rowSize = [0.19, 0.25, 0.31];
  for (let r = 0; r < rows; r++) {
    const gy = h * rowFeet[r];
    const gs = h * rowSize[r];
    for (const side of [0, 1]) {
      for (let c = 0; c < 3; c++) {
        const gx = w * (side ? 0.845 - c * 0.085 : 0.155 + c * 0.085);
        drawGuest(gx, gy, gs, shirts[(r + c) % shirts.length]);
      }
    }
  }

  /* ------------------------------ meja hadiah ------------------------------ */
  const gx0 = w * 0.015;
  const gy0 = h * 0.875;
  outlined(ctx, () => rr(ctx, gx0, gy0, w * 0.17, h * 0.02, 3), night ? '#6b4a2a' : '#b98a52', 2.2, 'rgba(44,28,14,0.85)');
  outlined(ctx, () => rr(ctx, gx0 + w * 0.012, gy0 + h * 0.02, w * 0.146, h * 0.075, 3),
    night ? '#4a3320' : '#8d6236', 2, 'rgba(44,28,14,0.85)');
  for (let i = 0; i < 3; i++) {
    outlined(ctx, () => rr(ctx, gx0 + w * (0.015 + i * 0.05), gy0 - h * (0.022 + (i % 2) * 0.012), w * 0.042, h * 0.026, 2),
      ['#c9a24e', '#b8563f', '#6f9a7a'][i], 1.6, 'rgba(50,32,16,0.8)');
  }

  /* ------------------------------- mempelai ------------------------------- */
  const pair = [
    { x: 0.462, look: null, groom: true },
    { x: 0.538, look, groom: false },
  ];
  for (const p of pair) {
    const px = w * p.x;
    const py = h * 0.83;
    const ps = h * 0.26;
    const skin = p.groom ? '#d8b795' : (p.look && p.look.skin) || '#eec49b';
    // gaun / beskap
    const robe = p.groom ? (night ? '#3d4a55' : '#2f4657') : (night ? '#e8e3d2' : '#fdf8ec');
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(px - ps * 0.2, py);
      ctx.quadraticCurveTo(px - ps * 0.21, py - ps * 0.5, px, py - ps * 0.56);
      ctx.quadraticCurveTo(px + ps * 0.21, py - ps * 0.5, px + ps * 0.2, py);
      ctx.closePath();
    }, robe, 2.6, 'rgba(40,30,20,0.85)');
    // selendang / selempang emas
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(px - ps * 0.13, py - ps * 0.46);
      ctx.lineTo(px + ps * 0.1, py - ps * 0.12);
      ctx.lineTo(px + ps * 0.04, py - ps * 0.08);
      ctx.lineTo(px - ps * 0.19, py - ps * 0.42);
      ctx.closePath();
    }, night ? '#b08a3c' : '#e0bd6e', 1.8, 'rgba(90,66,20,0.8)');
    // lengan & tangan bertaut
    for (const sgn of [-1, 1]) {
      outlined(ctx, () => {
        ctx.beginPath();
        ctx.ellipse(px + sgn * ps * 0.19, py - ps * 0.34, ps * 0.05, ps * 0.12, sgn * 0.2, 0, Math.PI * 2);
      }, robe, 1.8, 'rgba(40,30,20,0.75)');
    }
    outlined(ctx, () => ctx.arc(px + (p.groom ? ps * 0.06 : -ps * 0.06), py - ps * 0.22, ps * 0.045, 0, Math.PI * 2),
      skin, 1.4, 'rgba(60,44,28,0.8)');
    // kepala
    outlined(ctx, () => ctx.arc(px, py - ps * 0.63, ps * 0.105, 0, Math.PI * 2), skin, 2, 'rgba(50,38,26,0.85)');
    if (p.groom) {
      outlined(ctx, () => rr(ctx, px - ps * 0.1, py - ps * 0.72, ps * 0.2, ps * 0.06, 3), '#22242a', 1.6, 'rgba(12,14,18,0.9)');
    } else {
      const style = (p.look && p.look.style) || 'long';
      const hair = (p.look && p.look.hair) || '#3a2419';
      if (style === 'hijab' || (p.look && p.look.hijab)) {
        outlined(ctx, () => {
          ctx.beginPath();
          ctx.moveTo(px - ps * 0.13, py - ps * 0.55);
          ctx.quadraticCurveTo(px - ps * 0.16, py - ps * 0.8, px, py - ps * 0.78);
          ctx.quadraticCurveTo(px + ps * 0.16, py - ps * 0.8, px + ps * 0.13, py - ps * 0.55);
          ctx.closePath();
        }, (p.look && p.look.hijab) || '#e8dcc6', 2, 'rgba(50,42,30,0.8)');
      } else {
        outlined(ctx, () => {
          ctx.beginPath();
          ctx.arc(px, py - ps * 0.65, ps * 0.115, Math.PI * 1.02, Math.PI * 1.98);
          ctx.closePath();
        }, hair, 1.8, 'rgba(20,16,12,0.85)');
        if (style === 'bun' || style === 'long') {
          outlined(ctx, () => ctx.arc(px, py - ps * 0.75, ps * 0.045, 0, Math.PI * 2), hair, 1.4, 'rgba(20,16,12,0.8)');
        }
      }
      // bunga di tangan
      outlined(ctx, () => ctx.arc(px - ps * 0.16, py - ps * 0.3, ps * 0.035, 0, Math.PI * 2), '#f3d6de', 1.4, 'rgba(150,90,110,0.8)');
    }
    // wajah: mata & senyum (dipelai sama, arah sedikit berbeda)
    ink(ctx, Math.max(1.2, ps * 0.016), 'rgba(58,42,26,0.85)');
    const eyeY = py - ps * 0.645;
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      if (p.groom) {
        ctx.moveTo(px + sgn * ps * 0.028, eyeY - ps * 0.012);
        ctx.lineTo(px + sgn * ps * 0.056, eyeY - ps * 0.012);
      } else {
        ctx.arc(px + sgn * ps * 0.042, eyeY, ps * 0.014, 0, Math.PI * 2);
      }
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(px, py - ps * 0.6, ps * 0.026, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();
  }
}

function weddingLive(ctx, { w, h, t, hour }) {
  const night = hour > 18.2 || hour < 5.2;
  const dusk = !night && hour > 16.2;
  ctx.save();
  // lampu hias berkedip
  for (let i = 0; i < WEDDING_BULBS.length; i++) {
    const [bx, by] = WEDDING_BULBS[i];
    const flick = 0.55 + 0.45 * Math.abs(Math.sin(t * 1.6 + i * 0.9));
    const x = w * bx;
    const y = h * by;
    outlined(ctx, () => ctx.arc(x, y, Math.max(2.4, w * 0.0035), 0, Math.PI * 2),
      `rgba(255,226,150,${0.55 + 0.4 * flick})`, 1.2, 'rgba(120,90,40,0.6)');
    if (night || dusk) {
      const g = ctx.createRadialGradient(x, y, 1, x, y, h * 0.05);
      g.addColorStop(0, `rgba(255,220,150,${0.22 * flick})`);
      g.addColorStop(1, 'rgba(255,214,140,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, h * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // kelopak bunga jatuh
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = '#f6dfe4';
  for (let i = 0; i < 14; i++) {
    const seed = i * 5.71;
    const px = w * (0.32 + ((Math.sin(seed) * 0.5 + 0.5) * 0.36)) + Math.sin(t * 0.8 + i) * w * 0.012;
    const py = ((h * 0.22 + t * h * (0.012 + (i % 4) * 0.004) + i * h * 0.05) % (h * 0.66));
    ctx.beginPath();
    ctx.ellipse(px, py, 3.2, 2, Math.sin(t + i) * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Latar pernikahan: pendopo didekorasi, tamu, kedua mempelai. */
export function paintWeddingScene(ctx, opts = {}) {
  const tier = opts.tier || 'sedang';
  const lookId = opts.lookId || 'x';
  paintWithLayer(
    ctx, opts, `wedding-${tier}-${lookId}`,
    (c, size) => weddingStatic(c, { ...size, hour: size.hour, look: opts.look, tier }),
    weddingLive,
  );
}

/* ------------------------------------------------------------------ */
/*  Rumah tangga: ruang tamu (kos/kontrakan/rumah), pasangan, anak    */
/* ------------------------------------------------------------------ */

/** Wajah pasangan (dipakai `homeStatic`). Duduk menghadap kamera. */
function drawPartner(ctx, { x, y, s, look = {}, night, mood = 1 }) {
  const skin = look.skin || '#eec49b';
  const shirt = look.shirt || '#e4b45a';
  const hair = look.hair || '#3a2419';
  const style = look.style || 'long';
  const lean = (1 - mood) * 0.05;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean * 0.4);

  // paha & kaki (duduk di sofa)
  for (const sgn of [-1, 1]) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(sgn * s * 0.1, s * 0.02, s * 0.075, s * 0.05, 0, 0, Math.PI * 2);
    }, night ? '#5a5145' : '#54607a', 2, 'rgba(40,30,20,0.8)');
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(sgn * s * 0.11, s * 0.1, s * 0.045, s * 0.028, 0, 0, Math.PI * 2);
    }, night ? '#3a332a' : '#4a4038', 1.6, 'rgba(30,24,16,0.8)');
  }
  // rambut belakang (di belakang kepala, supaya wajah tidak tertutup)
  if (!look.hijab) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(-s * 0.115, -s * 0.5);
      ctx.quadraticCurveTo(-s * 0.13, -s * 0.7, 0, -s * 0.7);
      ctx.quadraticCurveTo(s * 0.13, -s * 0.7, s * 0.115, -s * 0.5);
      ctx.lineTo(s * 0.09, -s * 0.4);
      ctx.lineTo(-s * 0.09, -s * 0.4);
      ctx.closePath();
    }, hair, 1.8, 'rgba(20,16,12,0.85)');
  }
  // tubuh
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-s * 0.19, s * 0.02);
    ctx.quadraticCurveTo(-s * 0.21, -s * 0.4, 0, -s * 0.47);
    ctx.quadraticCurveTo(s * 0.21, -s * 0.4, s * 0.19, s * 0.02);
    ctx.closePath();
  }, night ? '#8f8a7a' : shirt, 2.4, 'rgba(44,34,22,0.85)');
  // lengan di pangkuan
  for (const sgn of [-1, 1]) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(sgn * s * 0.142, -s * 0.18, s * 0.038, s * 0.115, sgn * 0.1, 0, Math.PI * 2);
    }, night ? '#8f8a7a' : shirt, 1.8, 'rgba(44,34,22,0.8)');
    outlined(ctx, () => ctx.arc(sgn * s * 0.075, -s * 0.015, s * 0.034, 0, Math.PI * 2), skin, 1.4, 'rgba(60,44,28,0.8)');
  }
  // kepala
  outlined(ctx, () => ctx.arc(0, -s * 0.56, s * 0.108, 0, Math.PI * 2), skin, 2, 'rgba(50,38,26,0.85)');
  // penutup kepala
  if (look.hijab) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(-s * 0.135, -s * 0.5);
      ctx.quadraticCurveTo(-s * 0.165, -s * 0.73, 0, -s * 0.71);
      ctx.quadraticCurveTo(s * 0.165, -s * 0.73, s * 0.135, -s * 0.5);
      ctx.closePath();
    }, look.hijab, 2, 'rgba(50,42,30,0.8)');
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.6, s * 0.075, s * 0.09, 0, 0, Math.PI * 2);
    }, skin, 1.6, 'rgba(60,44,28,0.7)');
  } else if (style === 'short' || style === 'quiff') {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.arc(0, -s * 0.575, s * 0.115, Math.PI * 1.0, Math.PI * 2.0);
      ctx.closePath();
    }, hair, 1.8, 'rgba(20,16,12,0.85)');
  } else {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.arc(0, -s * 0.588, s * 0.114, Math.PI * 1.08, Math.PI * 1.92);
      ctx.closePath();
    }, hair, 1.8, 'rgba(20,16,12,0.85)');
    if (style === 'bun') {
      outlined(ctx, () => ctx.arc(0, -s * 0.68, s * 0.042, 0, Math.PI * 2), hair, 1.4, 'rgba(20,16,12,0.8)');
    } else if (style === 'long') {
      for (const sgn of [-1, 1]) {
        outlined(ctx, () => {
          ctx.beginPath();
          ctx.moveTo(sgn * s * 0.104, -s * 0.585);
          ctx.quadraticCurveTo(sgn * s * 0.126, -s * 0.45, sgn * s * 0.098, -s * 0.36);
          ctx.lineTo(sgn * s * 0.068, -s * 0.375);
          ctx.quadraticCurveTo(sgn * s * 0.088, -s * 0.46, sgn * s * 0.078, -s * 0.585);
          ctx.closePath();
        }, hair, 1.4, 'rgba(20,16,12,0.8)');
      }
    }
  }
  // mata & mulut
  ink(ctx, 1.8, 'rgba(60,44,28,0.85)');
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    if (mood > 0.55) ctx.arc(sgn * s * 0.038, -s * 0.57, s * 0.011, 0, Math.PI * 2);
    else {
      ctx.moveTo(sgn * s * 0.02, -s * 0.565);
      ctx.lineTo(sgn * s * 0.056, -s * 0.565);
    }
    ctx.stroke();
  }
  ctx.beginPath();
  if (mood > 0.55) ctx.arc(0, -s * 0.515, s * 0.02, 0.15 * Math.PI, 0.85 * Math.PI);
  else {
    ctx.moveTo(-s * 0.018, -s * 0.505);
    ctx.lineTo(s * 0.018, -s * 0.505);
  }
  ctx.stroke();
  ctx.restore();
}

/** Anak sesuai tingkat umur: bayi (ayunan), anak, remaja. */
function drawChild(ctx, { x, y, s, tier, night, shirt }) {
  if (tier === 'bayi') {
    // ayunan bayi
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(x - s * 0.42, y - s * 0.34);
      ctx.lineTo(x + s * 0.42, y - s * 0.34);
      ctx.quadraticCurveTo(x + s * 0.34, y, x, y);
      ctx.quadraticCurveTo(x - s * 0.34, y, x - s * 0.42, y - s * 0.34);
      ctx.closePath();
    }, night ? '#6b5a44' : '#c9a86e', 2.2, 'rgba(50,36,20,0.85)');
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(x, y - s * 0.16, s * 0.3, s * 0.16, 0, 0, Math.PI * 2);
    }, '#f4efe0', 1.8, 'rgba(120,110,90,0.7)');
    outlined(ctx, () => ctx.arc(x - s * 0.16, y - s * 0.2, s * 0.09, 0, Math.PI * 2), '#e8c3a2', 1.6, 'rgba(90,70,50,0.7)');
    return;
  }
  const scale = tier === 'remaja' ? 1 : 0.72;
  const hh = s * 0.9 * scale;
  const body = night ? '#8f8a7a' : shirt;
  // kaki
  for (const sgn of [-1, 1]) {
    outlined(ctx, () => rr(ctx, x + sgn * hh * 0.1 - hh * 0.045, y - hh * 0.2, hh * 0.09, hh * 0.22, 3),
      night ? '#4a443a' : '#6d6250', 1.6, 'rgba(40,32,22,0.7)');
  }
  // tubuh
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(x - hh * 0.21, y - hh * 0.15);
    ctx.quadraticCurveTo(x - hh * 0.23, y - hh * 0.6, x, y - hh * 0.64);
    ctx.quadraticCurveTo(x + hh * 0.23, y - hh * 0.6, x + hh * 0.21, y - hh * 0.15);
    ctx.closePath();
  }, body, 2, 'rgba(44,34,22,0.8)');
  // lengan kecil
  for (const sgn of [-1, 1]) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(x + sgn * hh * 0.2, y - hh * 0.36, hh * 0.04, hh * 0.12, sgn * 0.15, 0, Math.PI * 2);
    }, body, 1.4, 'rgba(44,34,22,0.7)');
  }
  // kepala
  outlined(ctx, () => ctx.arc(x, y - hh * 0.75, hh * 0.15, 0, Math.PI * 2), night ? '#a89076' : '#dcbb98', 1.8, 'rgba(60,44,28,0.8)');
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.arc(x, y - hh * 0.775, hh * 0.149, Math.PI * 1.16, Math.PI * 1.84);
    ctx.closePath();
  }, '#2b2b30', 1.4, 'rgba(20,18,16,0.8)');
  ink(ctx, 1.6, 'rgba(60,44,28,0.8)');
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x + sgn * hh * 0.048, y - hh * 0.732, hh * 0.016, 0, Math.PI * 2);
    ctx.stroke();
  }
  // mulut kecil
  ctx.beginPath();
  ctx.arc(x, y - hh * 0.705, hh * 0.022, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}

function homeStatic(ctx, { w, h, hour, tier = 'kontrakan', look = null, kids = [], harmony = 80, plants = 0 }) {
  const night = hour > 18.3 || hour < 5.4;
  const dusk = !night && hour > 16.3;
  const floorY = h * 0.6;
  const cozy = tier !== 'kos';

  /* -------------------------------- dinding -------------------------------- */
  const wall = ctx.createLinearGradient(0, 0, 0, floorY);
  wall.addColorStop(0, night ? '#4a4030' : dusk ? '#f0dcc0' : '#f4ead6');
  wall.addColorStop(1, night ? '#3d3527' : dusk ? '#ddc6a6' : '#e3d4b6');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, floorY);
  // pita cat bawah
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = night ? '#33413a' : '#a8bfa6';
  ctx.fillRect(0, floorY - h * 0.11, w, h * 0.11);
  ctx.restore();
  outlined(ctx, () => rr(ctx, 0, floorY - h * 0.115, w, h * 0.014, 3),
    night ? '#4a3a26' : '#c2a479', 2, 'rgba(60,44,24,0.6)');

  /* -------------------------------- lantai -------------------------------- */
  const floor = ctx.createLinearGradient(0, floorY, 0, h);
  floor.addColorStop(0, night ? '#4a382a' : dusk ? '#b58a5c' : '#c79b66');
  floor.addColorStop(1, night ? '#2e2318' : dusk ? '#8f6840' : '#a67c4a');
  ctx.fillStyle = floor;
  ctx.fillRect(0, floorY, w, h - floorY);
  ctx.save();
  ctx.globalAlpha = 0.4;
  ink(ctx, 1.8, night ? 'rgba(20,14,8,0.55)' : 'rgba(96,64,32,0.5)');
  for (let i = 1; i < 6; i++) {
    const yy = floorY + (h - floorY) * Math.pow(i / 6, 1.35);
    ctx.beginPath();
    ctx.moveTo(0, yy);
    ctx.lineTo(w, yy);
    ctx.stroke();
  }
  ctx.restore();
  // permadani
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(w * 0.47, h * 0.85, w * 0.34, h * 0.1, 0, 0, Math.PI * 2);
  }, night ? '#463c4a' : dusk ? '#8a7480' : '#b09a92', 2.4, 'rgba(60,44,46,0.65)');
  ctx.save();
  ctx.globalAlpha = 0.5;
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(w * 0.47, h * 0.85, w * 0.27, h * 0.07, 0, 0, Math.PI * 2);
  }, null, 2, night ? 'rgba(180,160,190,0.4)' : 'rgba(240,220,190,0.6)');
  ctx.restore();

  /* -------------------------------- jendela -------------------------------- */
  const wx = w * 0.06;
  const wy = h * 0.12;
  const ww = w * 0.19;
  const wh = h * 0.3;
  const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
  if (night) {
    sky.addColorStop(0, '#16203a');
    sky.addColorStop(1, '#2b3a55');
  } else if (dusk) {
    sky.addColorStop(0, '#ef9a63');
    sky.addColorStop(0.6, '#f7cd95');
    sky.addColorStop(1, '#fbe6c0');
  } else {
    sky.addColorStop(0, '#bfe2f2');
    sky.addColorStop(1, '#e9f6f9');
  }
  outlined(ctx, () => rr(ctx, wx, wy, ww, wh, 4), sky, 2.8, 'rgba(60,44,26,0.85)');
  ctx.save();
  ink(ctx, 2.2, 'rgba(70,50,30,0.75)');
  ctx.beginPath();
  ctx.moveTo(wx + ww * 0.5, wy);
  ctx.lineTo(wx + ww * 0.5, wy + wh);
  ctx.moveTo(wx, wy + wh * 0.5);
  ctx.lineTo(wx + ww, wy + wh * 0.5);
  ctx.stroke();
  ctx.restore();
  // gorden
  for (const side of [0, 1]) {
    const gx = side ? wx + ww + w * 0.004 : wx - w * 0.004;
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(gx, wy - h * 0.02);
      ctx.quadraticCurveTo(gx + (side ? -1 : 1) * w * 0.03, wy + wh * 0.4, gx + (side ? -1 : 1) * w * 0.012, wy + wh + h * 0.02);
      ctx.lineTo(gx + (side ? -1 : 1) * w * 0.05, wy + wh + h * 0.02);
      ctx.lineTo(gx + (side ? -1 : 1) * w * 0.05, wy - h * 0.02);
      ctx.closePath();
    }, night ? '#5a4a3a' : dusk ? '#c08a63' : '#d9b97e', 2, 'rgba(70,50,30,0.7)');
  }
  // gorden batang
  outlined(ctx, () => rr(ctx, wx - w * 0.05, wy - h * 0.026, ww + w * 0.1, h * 0.012, 4),
    night ? '#4a3a26' : '#8a6238', 2, 'rgba(50,34,18,0.8)');

  /* ------------------------------ foto & hiasan ------------------------------ */
  // foto pernikahan (bingkai besar)
  outlined(ctx, () => rr(ctx, w * 0.32, h * 0.11, w * 0.1, h * 0.15, 4),
    night ? '#6a5638' : '#c49a5c', 2.6, 'rgba(60,40,20,0.85)');
  outlined(ctx, () => rr(ctx, w * 0.33, h * 0.122, w * 0.08, h * 0.125, 3),
    night ? '#7d7566' : '#dfe6e0', 1.6, 'rgba(90,70,50,0.5)');
  // dua sosok kecil di foto
  outlined(ctx, () => ctx.arc(w * 0.352, h * 0.175, w * 0.008, 0, Math.PI * 2), '#d8b795', 1, 'rgba(80,60,40,0.6)');
  outlined(ctx, () => ctx.arc(w * 0.378, h * 0.175, w * 0.008, 0, Math.PI * 2), '#eec49b', 1, 'rgba(80,60,40,0.6)');
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = '#5a5a5a';
  for (const [fx, fw] of [[0.352, 0.009], [0.374, 0.009]]) {
    ctx.beginPath();
    ctx.moveTo(w * (fx - fw), h * 0.243);
    ctx.quadraticCurveTo(w * (fx - fw * 1.2), h * 0.215, w * fx, h * 0.212);
    ctx.quadraticCurveTo(w * (fx + fw * 1.2), h * 0.215, w * (fx + fw), h * 0.243);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w * fx, h * 0.205, w * 0.0065, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // foto kecil & gambar anak
  outlined(ctx, () => rr(ctx, w * 0.45, h * 0.13, w * 0.075, h * 0.1, 3),
    night ? '#6a5638' : '#c49a5c', 2.2, 'rgba(60,40,20,0.8)');
  outlined(ctx, () => rr(ctx, w * 0.455, h * 0.138, w * 0.065, h * 0.083, 2),
    night ? '#8f8a7a' : '#f2efe4', 1.4, 'rgba(90,70,50,0.5)');
  if (kids.length) {
    outlined(ctx, () => rr(ctx, w * 0.55, h * 0.15, w * 0.06, h * 0.075, 3),
      night ? '#6a5638' : '#c49a5c', 2, 'rgba(60,40,20,0.8)');
    ctx.save();
    ctx.globalAlpha = 0.7;
    ink(ctx, Math.max(1.4, w * 0.0022), '#c8583f');
    ctx.beginPath();
    ctx.arc(w * 0.565, h * 0.18, w * 0.006, 0, Math.PI * 2);
    ctx.moveTo(w * 0.565, h * 0.19); ctx.lineTo(w * 0.565, h * 0.21);
    ctx.moveTo(w * 0.565, h * 0.2); ctx.lineTo(w * 0.557, h * 0.205);
    ctx.moveTo(w * 0.565, h * 0.2); ctx.lineTo(w * 0.573, h * 0.205);
    ctx.stroke();
    ctx.restore();
  }
  // jam dinding
  const cx = w * 0.875;
  const cy = h * 0.135;
  const cr = Math.min(w, h) * 0.032;
  outlined(ctx, () => ctx.arc(cx, cy, cr, 0, Math.PI * 2), night ? '#cfc3a2' : '#f8f3e2', 2.6, 'rgba(56,44,26,0.85)');
  ctx.save();
  ink(ctx, 2, 'rgba(56,40,22,0.85)');
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - cr * 0.56); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + cr * 0.42, cy + cr * 0.2); ctx.stroke();
  ctx.restore();
  // lampu dinding + tanaman
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(w * 0.71, h * 0.1); ctx.lineTo(w * 0.75, h * 0.1);
    ctx.lineTo(w * 0.74, h * 0.14); ctx.lineTo(w * 0.72, h * 0.14); ctx.closePath();
  }, night ? '#f6e2ac' : '#fbf7e8', 2, 'rgba(80,66,40,0.7)');
  const plantX = cozy ? 0.82 : 0.92;
  outlined(ctx, () => rr(ctx, w * plantX, floorY - h * 0.16, w * 0.06, h * 0.1, 4),
    night ? '#6a4a34' : '#b8764a', 2.4, 'rgba(60,36,20,0.85)');
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI - Math.PI;
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(w * (plantX + 0.03) + Math.cos(a) * w * 0.028, floorY - h * 0.17 + Math.sin(a) * h * 0.03,
        w * 0.016, h * 0.026, a, 0, Math.PI * 2);
    }, night ? '#2f4a33' : '#5f8a52', 1.8, 'rgba(30,52,34,0.6)');
  }

  /* --------------------------- perabot sesuai tingkat --------------------------- */
  if (!cozy) {
    // kos: ranjang + kepala kasur, bantal, selimut
    outlined(ctx, () => rr(ctx, w * 0.285, h * 0.335, w * 0.036, h * 0.2, 5),
      night ? '#4a3a28' : '#a3743f', 2.6, 'rgba(52,34,16,0.9)');
    outlined(ctx, () => rr(ctx, w * 0.315, h * 0.42, w * 0.4, h * 0.2, 6),
      night ? '#5a4a3a' : '#b98a52', 2.8, 'rgba(56,36,18,0.85)');
    outlined(ctx, () => rr(ctx, w * 0.322, h * 0.432, w * 0.386, h * 0.13, 6),
      night ? '#6a6252' : '#efe8d6', 2.2, 'rgba(90,70,50,0.7)');
    // bantal
    outlined(ctx, () => rr(ctx, w * 0.335, h * 0.44, w * 0.115, h * 0.07, 10),
      night ? '#8a8070' : '#fdfaf2', 1.8, 'rgba(110,96,74,0.6)');
    // selimut terlipat
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(w * 0.46, h * 0.438);
      ctx.lineTo(w * 0.7, h * 0.438);
      ctx.quadraticCurveTo(w * 0.712, h * 0.52, w * 0.69, h * 0.557);
      ctx.lineTo(w * 0.47, h * 0.557);
      ctx.quadraticCurveTo(w * 0.452, h * 0.5, w * 0.46, h * 0.438);
      ctx.closePath();
    }, night ? '#4e5a6a' : '#9db3c2', 2.2, 'rgba(58,74,88,0.7)');
    outlined(ctx, () => rr(ctx, w * 0.46, h * 0.438, w * 0.24, h * 0.02, 2),
      night ? '#5c6a7a' : '#b9cbd6', 1.4, 'rgba(58,74,88,0.6)');
    // meja lipat + dua piring
    for (const lx of [0.735, 0.895]) {
      outlined(ctx, () => rr(ctx, w * lx, h * 0.62, w * 0.012, h * 0.13, 2),
        night ? '#5a4028' : '#8d6236', 1.6, 'rgba(48,30,14,0.8)');
    }
    outlined(ctx, () => rr(ctx, w * 0.72, h * 0.59, w * 0.19, h * 0.03, 4),
      night ? '#6b4a2a' : '#b07f47', 2.4, 'rgba(48,30,14,0.85)');
    for (const px of [0.765, 0.865]) {
      outlined(ctx, () => ctx.ellipse(w * px, h * 0.582, w * 0.026, h * 0.011, 0, 0, Math.PI * 2), '#f6f1e0', 1.5, 'rgba(120,110,90,0.6)');
      outlined(ctx, () => ctx.ellipse(w * px, h * 0.579, w * 0.016, h * 0.007, 0, 0, Math.PI * 2), '#e8c98a', 1.2, 'rgba(150,110,60,0.5)');
    }
  } else {
    // sofa
    outlined(ctx, () => rr(ctx, w * 0.3, h * 0.46, w * 0.36, h * 0.13, 8),
      night ? '#4f4436' : '#8f7a62', 2.8, 'rgba(52,38,22,0.85)');
    outlined(ctx, () => rr(ctx, w * 0.29, h * 0.4, w * 0.38, h * 0.075, 8),
      night ? '#5a4d3d' : '#a08b6e', 2.6, 'rgba(52,38,22,0.85)');
    // bantal
    for (const bx of [0.32, 0.6]) {
      outlined(ctx, () => rr(ctx, w * bx, h * 0.415, w * 0.05, h * 0.05, 6),
        night ? '#7a5a4a' : '#d89486', 2, 'rgba(70,44,34,0.8)');
    }
    // sandaran tangan
    for (const ax of [0.283, 0.655]) {
      outlined(ctx, () => rr(ctx, w * ax, h * 0.43, w * 0.032, h * 0.15, 6),
        night ? '#4f4436' : '#8f7a62', 2.4, 'rgba(52,38,22,0.85)');
    }
    // kaki sofa
    for (const ax of [0.31, 0.63]) {
      outlined(ctx, () => rr(ctx, w * ax, h * 0.585, w * 0.012, h * 0.035, 2),
        night ? '#3a2a1c' : '#6b4a2a', 1.6, 'rgba(46,30,16,0.8)');
    }
    // meja makan di kanan depan: dua kursi, dua piring
    const wood = night ? '#5a4028' : '#97693c';
    const woodD = night ? '#432f1c' : '#7a5330';
    // kursi (punggung terlihat di belakang meja)
    for (const ax of [0.745, 0.875]) {
      outlined(ctx, () => rr(ctx, w * ax, h * 0.655, w * 0.055, h * 0.028, 4), wood, 2, 'rgba(48,30,14,0.85)');
      outlined(ctx, () => rr(ctx, w * ax, h * 0.655, w * 0.008, h * 0.09, 2), woodD, 1.4, 'rgba(48,30,14,0.8)');
      outlined(ctx, () => rr(ctx, w * (ax + 0.047), h * 0.655, w * 0.008, h * 0.09, 2), woodD, 1.4, 'rgba(48,30,14,0.8)');
    }
    // permukaan meja (trapesium, melebar ke depan)
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(w * 0.735, h * 0.735);
      ctx.lineTo(w * 0.965, h * 0.735);
      ctx.lineTo(w * 0.995, h * 0.815);
      ctx.lineTo(w * 0.7, h * 0.815);
      ctx.closePath();
    }, night ? '#6b4a2a' : '#b98a52', 2.6, 'rgba(48,30,14,0.9)');
    // tebal papan + kaki
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(w * 0.7, h * 0.815);
      ctx.lineTo(w * 0.995, h * 0.815);
      ctx.lineTo(w * 0.995, h * 0.838);
      ctx.lineTo(w * 0.7, h * 0.838);
      ctx.closePath();
    }, woodD, 2.2, 'rgba(48,30,14,0.9)');
    for (const lx of [0.725, 0.965]) {
      outlined(ctx, () => rr(ctx, w * lx, h * 0.835, w * 0.014, h * 0.085, 2), woodD, 1.8, 'rgba(48,30,14,0.8)');
    }
    // piring + gelas
    for (const px of [0.775, 0.915]) {
      outlined(ctx, () => ctx.ellipse(w * px, h * 0.775, w * 0.032, h * 0.015, 0, 0, Math.PI * 2), '#fbf6e6', 1.6, 'rgba(120,110,90,0.65)');
      outlined(ctx, () => ctx.ellipse(w * px, h * 0.771, w * 0.019, h * 0.009, 0, 0, Math.PI * 2), '#e8c98a', 1.2, 'rgba(150,110,60,0.55)');
      outlined(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(w * (px + 0.045), h * 0.752);
        ctx.lineTo(w * (px + 0.061), h * 0.752);
        ctx.lineTo(w * (px + 0.058), h * 0.775);
        ctx.lineTo(w * (px + 0.048), h * 0.775);
        ctx.closePath();
      }, night ? '#8fa6b5' : '#cfe3ee', 1.4, 'rgba(90,110,120,0.6)');
    }
  }

  /* ------------------------------- tanaman -------------------------------- */
  // Pot dari barang `tanaman` (gelombang "dunia hidup"): maksimal tiga,
  // ditaruh di sudut kanan ruang tamu, ikut malam/hangat seperti perabot lain.
  const pots = Math.max(0, Math.min(3, plants | 0));
  for (let i = 0; i < pots; i++) {
    const px = w * (0.032 + i * 0.045);
    const py = h * 0.905;
    const ps = h * (0.062 - i * 0.005);
    // pot
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(px - ps * 0.5, py - ps * 0.9);
      ctx.lineTo(px + ps * 0.5, py - ps * 0.9);
      ctx.lineTo(px + ps * 0.36, py);
      ctx.lineTo(px - ps * 0.36, py);
      ctx.closePath();
    }, night ? '#7a4a3c' : '#b8674a', 2, night ? 'rgba(14,10,6,0.8)' : 'rgba(90,48,32,0.75)');
    // bibir pot
    outlined(ctx, () => rr(ctx, px - ps * 0.56, py - ps * 1.02, ps * 1.12, ps * 0.16, ps * 0.05),
      night ? '#8b5646' : '#cf7a57', 1.8, night ? 'rgba(14,10,6,0.8)' : 'rgba(90,48,32,0.7)');
    // daun
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI * (0.2 + k * 0.15);
      const len = ps * (0.55 + (k % 2) * 0.22);
      outlined(ctx, () => {
        ctx.beginPath();
        ctx.ellipse(px + Math.cos(a) * len * 0.55, py - ps * 1.05 + Math.sin(a) * len * 0.6,
          ps * 0.16, ps * 0.28, a + Math.PI / 2, 0, Math.PI * 2);
      }, k % 2 ? (night ? '#2f4a3a' : '#4d8256') : (night ? '#3a5c46' : '#63a06a'),
      1.4, night ? 'rgba(12,22,14,0.75)' : 'rgba(34,64,38,0.7)');
    }
  }

  /* ------------------------------- pasangan ------------------------------- */
  if (look) {
    const px = cozy ? w * 0.47 : w * 0.5;
    const py = cozy ? h * 0.585 : h * 0.5;
    const ps = h * 0.42;
    drawPartner(ctx, { x: px, y: py, s: ps, look, night, mood: harmony / 100 });
  }

  /* ---------------------------------- anak ---------------------------------- */
  const spots = [
    { x: 0.17, y: 0.92, s: 0.34 },
    { x: 0.27, y: 0.885, s: 0.3 },
    { x: 0.36, y: 0.925, s: 0.36 },
  ];
  const kidColors = ['#e2b7a4', '#c6d6b4', '#bcd0dc'];
  kids.slice(0, 3).forEach((k, i) => {
    const sp = spots[i];
    drawChild(ctx, {
      x: w * sp.x, y: h * sp.y, s: h * sp.s, tier: k.id, night,
      shirt: night ? '#8f8a7a' : kidColors[i % kidColors.length],
    });
  });
}

function homeLive(ctx, { w, h, t, hour }) {
  const night = hour > 18.3 || hour < 5.4;
  const dusk = !night && hour > 16.3;
  const warm = night || dusk;
  ctx.save();
  // pendar lampu dinding
  const lx = w * 0.73;
  const ly = h * 0.13;
  const r = Math.min(w, h) * (warm ? 0.34 : 0.22);
  const g = ctx.createRadialGradient(lx, ly, r * 0.05, lx, ly, r);
  g.addColorStop(0, warm ? 'rgba(255,232,170,0.3)' : 'rgba(255,250,230,0.16)');
  g.addColorStop(1, 'rgba(255,236,180,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(lx, ly, r, 0, Math.PI * 2);
  ctx.fill();
  // uap makanan
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#fdfbf2';
  for (let i = 0; i < 2; i++) {
    const px = w * (0.775 + i * 0.14);
    const py = h * 0.765;
    for (let k = 0; k < 3; k++) {
      const yy = py - ((t * 22 + k * 16 + i * 9) % 60);
      ctx.beginPath();
      ctx.arc(px + Math.sin((yy + k) * 0.06) * w * 0.006, yy, 2.4 + k * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  // debu hangat
  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = '#fff3d0';
  for (let i = 0; i < 12; i++) {
    const seed = i * 9.13;
    const px = ((Math.sin(seed) * 0.5 + 0.5) * w + t * 4) % w;
    const py = h * 0.2 + ((Math.cos(seed) * 0.5 + 0.5) * h * 0.5) + Math.sin(t * 0.7 + i) * h * 0.008;
    ctx.beginPath();
    ctx.arc(px, py, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Latar rumah tangga: ruang tamu + pasangan + anak-anak. */
export function paintHomeScene(ctx, opts = {}) {
  const tier = opts.tier || 'kontrakan';
  const kids = opts.kids || [];
  const kidKey = kids.map((k) => k.id).join('') || 'x';
  const lookKey = opts.lookId || 'x';
  const hb = Math.round((opts.harmony ?? 80) / 20);   // postur pasangan ikut kerukunan
  const plants = Math.max(0, Math.min(3, opts.plants | 0));
  paintWithLayer(
    ctx, opts, `home-${tier}-${lookKey}-${kidKey}-${hb}-${plants}`,
    (c, size) => homeStatic(c, {
      ...size, hour: size.hour, tier, look: opts.look, kids, harmony: opts.harmony ?? 80, plants,
    }),
    homeLive,
  );
}

/* ------------------------------------------------------------------ */
/*  Hari pertama: subuh dilihat dari jendela kamar kos                 */
/* ------------------------------------------------------------------ */

function dawnStatic(ctx, { w, h, hour }) {
  const dawn = hour < 7;
  const horizon = h * 0.62;

  /* ------------------------------- langit ------------------------------- */
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  if (dawn) {
    sky.addColorStop(0, '#2b3f66');
    sky.addColorStop(0.42, '#6d6f96');
    sky.addColorStop(0.72, '#e2a3a0');
    sky.addColorStop(1, '#f8d9a8');
  } else {
    sky.addColorStop(0, '#8fbede');
    sky.addColorStop(0.7, '#cfe6f0');
    sky.addColorStop(1, '#f2f6e8');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon + 2);

  /* -------------------------------- matahari -------------------------------- */
  const sunX = w * 0.66;
  const sunY = dawn ? horizon - h * 0.16 : horizon - h * 0.3;
  const halo = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, h * 0.36);
  halo.addColorStop(0, dawn ? 'rgba(255,236,190,0.92)' : 'rgba(255,250,225,0.85)');
  halo.addColorStop(0.35, dawn ? 'rgba(255,206,150,0.42)' : 'rgba(255,244,200,0.3)');
  halo.addColorStop(1, 'rgba(255,220,170,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, h * 0.36, 0, Math.PI * 2);
  ctx.fill();
  outlined(ctx, () => ctx.arc(sunX, sunY, h * 0.055, 0, Math.PI * 2),
    dawn ? '#ffe9b8' : '#fffbe6', 2, 'rgba(240,190,120,0.55)');

  /* ------------------------- awan tipis & burung ------------------------- */
  ctx.save();
  ctx.globalAlpha = dawn ? 0.42 : 0.55;
  ctx.fillStyle = dawn ? '#f6cfc0' : '#fbfdff';
  for (const [cx, cy, cw] of [[0.14, 0.2, 0.24], [0.52, 0.13, 0.3], [0.82, 0.26, 0.2], [0.36, 0.31, 0.18]]) {
    ctx.beginPath();
    ctx.ellipse(w * cx, h * cy, w * cw * 0.5, h * 0.022, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.save();
  ink(ctx, Math.max(1.4, w * 0.0022), dawn ? 'rgba(60,50,70,0.55)' : 'rgba(60,70,80,0.45)');
  for (const [bx, by, bs] of [[0.3, 0.15, 1], [0.345, 0.12, 0.8], [0.62, 0.19, 1.1], [0.75, 0.1, 0.7]]) {
    const x = w * bx;
    const y = h * by;
    const s = w * 0.012 * bs;
    ctx.beginPath();
    ctx.moveTo(x - s, y);
    ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.7, x, y);
    ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.7, x + s, y);
    ctx.stroke();
  }
  ctx.restore();

  /* --------------------- dasar kota: kabut & tanah --------------------- */
  const ground = ctx.createLinearGradient(0, horizon - h * 0.08, 0, h);
  ground.addColorStop(0, dawn ? '#f6d9b8' : '#e8f1e4');
  ground.addColorStop(0.45, dawn ? '#c9a2a4' : '#b9cbc0');
  ground.addColorStop(1, dawn ? '#6d5a6e' : '#8497a0');
  ctx.fillStyle = ground;
  ctx.fillRect(0, horizon - h * 0.08, w, h - horizon + h * 0.08);

  /* ------------------------------ atap kota ------------------------------ */
  // tiga lapis atap: jauh (kabut), tengah, dekat (gelap)
  const roofs = [
    { y: horizon - h * 0.02, tone: dawn ? '#8d8098' : '#a9bcc4', alpha: 0.55, scale: 0.5 },
    { y: horizon + h * 0.06, tone: dawn ? '#6a5f7a' : '#8aa2ab', alpha: 0.8, scale: 0.72 },
    { y: horizon + h * 0.16, tone: dawn ? '#3f3852' : '#5b7180', alpha: 1, scale: 1 },
  ];
  for (let li = 0; li < roofs.length; li++) {
    const layer = roofs[li];
    ctx.save();
    ctx.globalAlpha = layer.alpha;
    for (let i = 0; i < 9; i++) {
      const bw = w * (0.07 + ((i * 13) % 5) * 0.012) * layer.scale;
      const bx = w * (i * 0.118) - bw * 0.3;
      const bh = h * (0.06 + ((i * 7) % 4) * 0.018) * layer.scale;
      const by = layer.y - bh;
      // badan rumah
      ctx.fillStyle = layer.tone;
      ctx.fillRect(bx, by, bw, bh + h * 0.12);
      // atap miring
      ctx.beginPath();
      ctx.moveTo(bx - bw * 0.1, by);
      ctx.lineTo(bx + bw * 0.5, by - bh * 0.42);
      ctx.lineTo(bx + bw * 1.1, by);
      ctx.closePath();
      ctx.fill();
      // jendela menyala
      if (li === 2 && i % 2 === 0) {
        ctx.fillStyle = dawn ? 'rgba(255,214,140,0.75)' : 'rgba(255,246,210,0.6)';
        ctx.fillRect(bx + bw * 0.28, by + bh * 0.35, bw * 0.16, bh * 0.3);
      }
    }
    ctx.restore();
  }
  // menara masjid + kubah
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.rect(w * 0.556, horizon - h * 0.2, w * 0.016, h * 0.24);
  }, dawn ? '#5a4f68' : '#7d93a0', 2, 'rgba(40,34,50,0.5)');
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.arc(w * 0.564, horizon - h * 0.2, w * 0.0125, Math.PI, 0);
    ctx.closePath();
  }, dawn ? '#6a5d7a' : '#8ba3ae', 2, 'rgba(40,34,50,0.55)');
  // pucuk menara (bukan kubah lebar — kalau terlalu lebar terbaca seperti jamur)
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(w * 0.5615, horizon - h * 0.2125);
    ctx.lineTo(w * 0.564, horizon - h * 0.232);
    ctx.lineTo(w * 0.5665, horizon - h * 0.2125);
    ctx.closePath();
  }, dawn ? '#6a5d7a' : '#8ba3ae', 1.6, 'rgba(40,34,50,0.5)');
  // pohon kelapa di kejauhan — batang terisi + daun elips, bukan garis tipis
  // (garis tipis di skala ini terbaca seperti kabel, bukan pohon)
  for (const [tx, ts] of [[0.352, 1], [0.726, 0.86]]) {
    const baseY = horizon + h * 0.05;
    const topY = horizon - h * 0.108 * ts;
    const cx = w * tx;
    const col = dawn ? '#3b3450' : '#4d6470';
    ctx.save();
    ctx.fillStyle = col;
    // batang melengkung, menyempit ke atas
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.0055 * ts, baseY);
    ctx.quadraticCurveTo(cx + w * 0.012 * ts, horizon - h * 0.03, cx + w * 0.002 * ts, topY);
    ctx.lineTo(cx + w * 0.0085 * ts, topY);
    ctx.quadraticCurveTo(cx + w * 0.02 * ts, horizon - h * 0.03, cx + w * 0.006 * ts, baseY);
    ctx.closePath();
    ctx.fill();
    // tajuk: enam daun pipih
    const headX = cx + w * 0.005 * ts;
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI * 0.94 + (k / 5) * Math.PI * 0.88;
      const L = w * 0.052 * ts * (k % 2 ? 0.82 : 1);
      ctx.save();
      ctx.translate(headX, topY);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(L * 0.48, 0, L * 0.5, L * 0.115, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // kelapa kecil
    ctx.beginPath();
    ctx.arc(headX + w * 0.004 * ts, topY + h * 0.008, w * 0.006 * ts, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // kabut pagi di kaki kota
  const mist = ctx.createLinearGradient(0, horizon - h * 0.02, 0, horizon + h * 0.14);
  mist.addColorStop(0, dawn ? 'rgba(248,222,208,0.55)' : 'rgba(240,248,240,0.5)');
  mist.addColorStop(1, 'rgba(248,232,214,0)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, horizon - h * 0.02, w, h * 0.16);

  /* --------------------------- jendela kamar kos --------------------------- */
  // dinding kamar di kiri-kanan & bawah bingkai
  const frameX = w * 0.1;
  const frameY = h * 0.08;
  const frameW = w * 0.8;
  const frameH = h * 0.78;
  ctx.save();
  ctx.globalAlpha = 0.97;
  // dinding (menutupi tepi lukisan) — empat kotak, bukan evenodd, supaya
  // hasilnya sama di semua implementasi canvas
  ctx.fillStyle = dawn ? '#5a4a52' : '#b8a892';
  ctx.fillRect(0, 0, w, frameY);
  ctx.fillRect(0, frameY + frameH, w, h - frameY - frameH);
  ctx.fillRect(0, frameY, frameX, frameH);
  ctx.fillRect(frameX + frameW, frameY, w - frameX - frameW, frameH);
  ctx.restore();
  // bayangan dalam ruangan
  const inner = ctx.createLinearGradient(0, frameY, 0, frameY + frameH);
  inner.addColorStop(0, 'rgba(30,20,26,0.35)');
  inner.addColorStop(0.35, 'rgba(30,20,26,0)');
  ctx.fillStyle = inner;
  ctx.fillRect(frameX, frameY, frameW, frameH * 0.5);
  // kusen kayu
  const wood = dawn ? '#3a2a28' : '#7a5334';
  const woodLight = dawn ? '#54403a' : '#9c7048';
  // kusen = empat batang, bukan satu kotak berongga (biar tidak menutup pemandangan)
  const th = w * 0.016;
  outlined(ctx, () => rr(ctx, frameX - th, frameY - th, frameW + th * 2, th, 3),
    wood, 2.8, 'rgba(24,16,14,0.9)');
  outlined(ctx, () => rr(ctx, frameX - th, frameY + frameH, frameW + th * 2, th, 3),
    wood, 2.8, 'rgba(24,16,14,0.9)');
  outlined(ctx, () => rr(ctx, frameX - th, frameY, th, frameH, 3),
    wood, 2.8, 'rgba(24,16,14,0.9)');
  outlined(ctx, () => rr(ctx, frameX + frameW, frameY, th, frameH, 3),
    wood, 2.8, 'rgba(24,16,14,0.9)');
  // palang tengah
  outlined(ctx, () => rr(ctx, frameX + frameW * 0.485, frameY, frameW * 0.03, frameH, 3),
    woodLight, 2.6, 'rgba(24,16,14,0.85)');
  outlined(ctx, () => rr(ctx, frameX, frameY + frameH * 0.46, frameW, frameH * 0.028, 3),
    woodLight, 2.6, 'rgba(24,16,14,0.85)');
  // gagang jendela
  outlined(ctx, () => rr(ctx, frameX + frameW * 0.52, frameY + frameH * 0.5, w * 0.016, h * 0.02, 3),
    dawn ? '#c9a24e' : '#d8b45e', 2, 'rgba(60,44,18,0.8)');
  // ambang bawah + pot kecil di sudut
  outlined(ctx, () => rr(ctx, frameX - w * 0.02, frameY + frameH, frameW + w * 0.04, h * 0.05, 5),
    wood, 3, 'rgba(24,16,14,0.9)');
  outlined(ctx, () => rr(ctx, w * 0.14, frameY + frameH - h * 0.05, w * 0.07, h * 0.055, 6),
    dawn ? '#6a4a3a' : '#b8764a', 2.4, 'rgba(50,30,20,0.85)');
  for (let i = 0; i < 4; i++) {
    const a = -Math.PI * 0.85 + i * 0.5;
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(w * 0.175 + Math.cos(a) * w * 0.03, frameY + frameH - h * 0.06 + Math.sin(a) * h * 0.035,
        w * 0.017, h * 0.026, a, 0, Math.PI * 2);
    }, dawn ? '#2f4436' : '#5f8a52', 1.8, 'rgba(24,40,28,0.6)');
  }
  // tirai di tepi
  for (const side of [0, 1]) {
    const cx = side ? frameX + frameW + w * 0.006 : frameX - w * 0.006;
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(cx + (side ? -1 : 1) * w * 0.002, frameY - h * 0.01);
      ctx.quadraticCurveTo(cx + (side ? -1 : 1) * w * 0.05, frameY + frameH * 0.4, cx + (side ? -1 : 1) * w * 0.02, frameY + frameH + h * 0.01);
      ctx.lineTo(cx + (side ? -1 : 1) * w * 0.075, frameY + frameH + h * 0.01);
      ctx.lineTo(cx + (side ? -1 : 1) * w * 0.075, frameY - h * 0.01);
      ctx.closePath();
    }, dawn ? '#7a5f5a' : '#d9b97e', 2.2, 'rgba(40,28,24,0.7)');
  }
  // pita cat & garis lantai di bawah jendela
  outlined(ctx, () => rr(ctx, 0, h * 0.91, w, h * 0.014, 2),
    dawn ? '#6a5560' : '#c2a479', 2, 'rgba(40,28,24,0.6)');
}

function dawnLive(ctx, { w, h, t }) {
  // cahaya matahari yang berdenyut pelan + debu di udara
  ctx.save();
  const sunX = w * 0.66;
  const sunY = h * 0.46;
  const pulse = 0.12 + 0.05 * Math.sin(t * 0.7);
  const g = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, h * 0.5);
  g.addColorStop(0, `rgba(255,236,190,${pulse})`);
  g.addColorStop(1, 'rgba(255,226,170,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sunX, sunY, h * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = '#fff6dc';
  for (let i = 0; i < 14; i++) {
    const seed = i * 7.31;
    const px = w * (0.14 + ((Math.sin(seed) * 0.5 + 0.5) * 0.72)) + Math.sin(t * 0.4 + i) * w * 0.008;
    const py = h * (0.14 + ((Math.cos(seed) * 0.5 + 0.5) * 0.6)) + Math.cos(t * 0.35 + i * 1.7) * h * 0.01;
    ctx.beginPath();
    ctx.arc(px, py, 1.3 + (i % 3) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Latar onboarding: subuh di Saranjana dilihat dari jendela kamar kos. */
export function paintOnboardingScene(ctx, opts = {}) {
  paintWithLayer(ctx, opts, 'onboarding', dawnStatic, dawnLive);
}

/* ==================================================================== */
/*  Lamaran: senja di halaman/taman — cincin, lampion, dua orang        */
/* ==================================================================== */

/** Posisi kilau cincin di layar, diisi saat melukis lapisan diam. */
const RING_AT = { x: 0, y: 0 };

/** Kotak pintu rumah terakhir yang dilukis (untuk cahaya & pagar). */
const DOOR_AT = { x: 0, y: 0, w: 0, h: 0 };

/** Bola lampu lampion: posisi di layar, dipakai lapisan hidup. */
const LAMARAN_BULBS = [];
for (let i = 0; i <= 9; i++) {
  const u = i / 9;
  LAMARAN_BULBS.push([u, 0.19 + Math.sin(u * Math.PI) * 0.055]);
}

/** Garis tebal berujung bulat — dipakai untuk tungkai & lengan. */
function limb(ctx, pts, width, fill, stroke, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width + Math.max(2, width * 0.22);
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
  ctx.strokeStyle = fill;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
}

/** Sepatu kecil di ujung kaki. */
function shoe(ctx, x, y, s, dir = 1) {
  // `dir` hanya menggeser ujung sepatu; lebar selalu positif (rr() butuh begitu)
  outlined(ctx, () => rr(ctx, x - s * 0.055 + s * 0.012 * dir, y - s * 0.03, s * 0.11, s * 0.045, s * 0.02),
    '#2c2622', 1.6, 'rgba(24,18,16,0.85)');
}

/**
 * Pacar yang berdiri, menghadap ke kiri (ke arah pelamar), tangan
 * terangkat ke mulut — gestur kaget yang khas.
 */
function lamarStanding(ctx, { x, y, s, look = null, warm = '#ffd9a0', pose = 'kaget' }) {
  look = look || {};
  const skin = look.skin || '#eec49b';
  const shirt = look.shirt || '#e4b45a';
  const hair = look.hair || '#3a2419';
  const pants = look.pants || '#3f4a63';
  const dark = 'rgba(28,20,26,0.85)';
  const hipY = y - s * 0.42;
  const shY = y - s * 0.66;
  const headY = y - s * 0.8;
  // kaki
  limb(ctx, [[x - s * 0.03, hipY], [x - s * 0.055, y - s * 0.2], [x - s * 0.045, y - s * 0.03]], s * 0.115, pants, dark);
  limb(ctx, [[x + s * 0.04, hipY], [x + s * 0.075, y - s * 0.2], [x + s * 0.06, y - s * 0.03]], s * 0.115, pants, dark);
  shoe(ctx, x - s * 0.045, y - s * 0.012, s, 1);
  shoe(ctx, x + s * 0.06, y - s * 0.012, s, 1);
  // tubuh (gaun/kemeja) — trapesium gembul
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(x - s * 0.1, hipY + s * 0.02);
    ctx.quadraticCurveTo(x - s * 0.135, shY + s * 0.02, x - s * 0.085, shY - s * 0.03);
    ctx.quadraticCurveTo(x, shY - s * 0.06, x + s * 0.075, shY - s * 0.02);
    ctx.quadraticCurveTo(x + s * 0.115, shY + s * 0.06, x + s * 0.095, hipY + s * 0.02);
    ctx.closePath();
  }, shirt, 2.6, dark);
  if (pose === 'tepuk') {
    // dua tangan terangkat, seperti ikut menyanyi
    limb(ctx, [[x - s * 0.07, shY + s * 0.01], [x - s * 0.15, shY + s * 0.06], [x - s * 0.18, shY - s * 0.06]], s * 0.075, shirt, dark);
    limb(ctx, [[x + s * 0.06, shY + s * 0.02], [x + s * 0.14, shY + s * 0.06], [x + s * 0.17, shY - s * 0.05]], s * 0.072, shirt, dark);
    outlined(ctx, () => ctx.arc(x - s * 0.185, shY - s * 0.075, s * 0.042, 0, Math.PI * 2), skin, 1.6, dark);
    outlined(ctx, () => ctx.arc(x + s * 0.175, shY - s * 0.065, s * 0.042, 0, Math.PI * 2), skin, 1.6, dark);
  } else {
    // satu tangan ke mulut (kaget), satu tergantung
    limb(ctx, [[x - s * 0.07, shY + s * 0.01], [x - s * 0.12, shY + s * 0.12], [x - s * 0.075, headY + s * 0.06]], s * 0.075, shirt, dark);
    limb(ctx, [[x + s * 0.06, shY + s * 0.02], [x + s * 0.105, shY + s * 0.14], [x + s * 0.09, hipY + s * 0.02]], s * 0.072, shirt, dark);
    outlined(ctx, () => ctx.arc(x - s * 0.07, headY + s * 0.055, s * 0.042, 0, Math.PI * 2), skin, 1.6, dark);
    outlined(ctx, () => ctx.arc(x + s * 0.09, hipY + s * 0.03, s * 0.042, 0, Math.PI * 2), skin, 1.6, dark);
  }
  // leher & kepala
  outlined(ctx, () => rr(ctx, x - s * 0.02, shY - s * 0.06, s * 0.055, s * 0.07, s * 0.02), skin, 1.6, dark);
  // rambut belakang (panjang) — dilukis SEBELUM kepala supaya wajah tidak tertutup
  if (look.style === 'long' && !look.hijab) {
    // ponytail/bob: menyempit ke bawah, bukan papan selebar bahu
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(x - s * 0.108, headY - s * 0.03);
      ctx.quadraticCurveTo(x - s * 0.135, headY + s * 0.1, x - s * 0.075, headY + s * 0.185);
      ctx.quadraticCurveTo(x, headY + s * 0.215, x + s * 0.078, headY + s * 0.18);
      ctx.quadraticCurveTo(x + s * 0.128, headY + s * 0.09, x + s * 0.1, headY - s * 0.03);
      ctx.closePath();
    }, hair, 1.8, dark);
  }
  outlined(ctx, () => ctx.arc(x + s * 0.005, headY, s * 0.105, 0, Math.PI * 2), skin, 2, dark);
  // rambut
  if (look.style === 'hijab') {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(x - s * 0.12, headY + s * 0.09);
      ctx.quadraticCurveTo(x - s * 0.135, headY - s * 0.13, x + s * 0.005, headY - s * 0.135);
      ctx.quadraticCurveTo(x + s * 0.135, headY - s * 0.13, x + s * 0.12, headY + s * 0.09);
      ctx.quadraticCurveTo(x + s * 0.06, headY + s * 0.15, x + s * 0.005, headY + s * 0.15);
      ctx.quadraticCurveTo(x - s * 0.06, headY + s * 0.15, x - s * 0.12, headY + s * 0.09);
      ctx.closePath();
    }, look.hijab || '#c9b6dd', 2, dark);
    outlined(ctx, () => ctx.arc(x + s * 0.005, headY + s * 0.015, s * 0.078, 0, Math.PI * 2), skin, 1.4, 'rgba(120,100,140,0.5)');
  } else {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.arc(x + s * 0.005, headY - s * 0.012, s * 0.112, Math.PI * 1.0, Math.PI * 2.06);
      ctx.lineTo(x + s * 0.095, headY + s * 0.015);
      ctx.quadraticCurveTo(x + s * 0.005, headY - s * 0.045, x - s * 0.085, headY + s * 0.015);
      ctx.closePath();
    }, hair, 2, dark);
    if (look.style === 'long') {
      // dua helai di sisi wajah (bukan pita penuh) supaya mata & mulut tetap terlihat
      for (const sgn of [-1, 1]) {
        outlined(ctx, () => {
          ctx.beginPath();
          ctx.moveTo(x + sgn * s * 0.088, headY - s * 0.06);
          ctx.quadraticCurveTo(x + sgn * s * 0.135, headY + s * 0.1, x + sgn * s * 0.1, headY + s * 0.2);
          ctx.lineTo(x + sgn * s * 0.06, headY + s * 0.19);
          ctx.quadraticCurveTo(x + sgn * s * 0.085, headY + s * 0.08, x + sgn * s * 0.06, headY - s * 0.05);
          ctx.closePath();
        }, hair, 1.6, dark);
      }
    }
    if (look.style === 'bun') {
      outlined(ctx, () => ctx.arc(x - s * 0.09, headY - s * 0.055, s * 0.045, 0, Math.PI * 2), hair, 1.8, dark);
    }
  }
  // mata (menoleh ke bawah, ke arah pelamar) + senyum
  ctx.fillStyle = 'rgba(40,28,22,0.92)';
  for (const ox of [-0.045, 0.012]) {
    ctx.beginPath();
    ctx.arc(x + s * ox, headY + s * 0.012, Math.max(1.2, s * 0.011), 0, Math.PI * 2);
    ctx.fill();
  }
  ink(ctx, Math.max(1.4, s * 0.011), 'rgba(60,36,26,0.8)');
  ctx.beginPath();
  ctx.arc(x - s * 0.005, headY + s * 0.042, s * 0.026, 0.12 * Math.PI, 0.82 * Math.PI);
  ctx.stroke();
  // rim hangat
  ctx.save();
  ctx.strokeStyle = warm;
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = Math.max(1.6, s * 0.016);
  ctx.beginPath();
  ctx.arc(x + s * 0.005, headY, s * 0.108, Math.PI * 1.02, Math.PI * 1.55);
  ctx.stroke();
  ctx.restore();
}

/**
 * Pelamar berlutut, tampak samping menghadap kanan: satu lutut di tanah,
 * satu kaki menapak, tangan mengulur kotak cincin.
 */
function lamarKneel(ctx, { x, y, s, look = null, warm = '#ffd9a0' }) {
  look = look || {};
  const skin = look.skin || '#dca878';
  const shirt = look.shirt || '#e9e2cf';
  const hair = look.hair || '#241a16';
  const pants = '#3f4a63';
  const dark = 'rgba(28,20,26,0.85)';
  const hipY = y - s * 0.22;
  const shY = y - s * 0.42;
  const headY = y - s * 0.54;
  // kaki belakang: lutut menyentuh tanah, betis rata ke belakang
  limb(ctx, [[x - s * 0.03, hipY], [x - s * 0.11, y - s * 0.02], [x - s * 0.24, y - s * 0.02]], s * 0.105, pants, dark);
  shoe(ctx, x - s * 0.26, y - s * 0.012, s, -1);
  // kaki depan: lutut terangkat, telapak menapak di bawah badan
  limb(ctx, [[x + s * 0.02, hipY], [x + s * 0.14, y - s * 0.12], [x + s * 0.13, y - s * 0.02]], s * 0.105, pants, dark);
  shoe(ctx, x + s * 0.13, y - s * 0.012, s, 1);
  // tubuh condong ke depan
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(x - s * 0.085, hipY + s * 0.02);
    ctx.quadraticCurveTo(x - s * 0.075, shY + s * 0.05, x + s * 0.075, shY);
    ctx.quadraticCurveTo(x + s * 0.155, shY - s * 0.01, x + s * 0.115, hipY + s * 0.02);
    ctx.closePath();
  }, shirt, 2.6, dark);
  // lengan mengulur ke depan (ke arah dia)
  limb(ctx, [[x + s * 0.1, shY + s * 0.03], [x + s * 0.25, shY + s * 0.05], [x + s * 0.35, shY + s * 0.03]], s * 0.07, shirt, dark);
  outlined(ctx, () => ctx.arc(x + s * 0.37, shY + s * 0.03, s * 0.038, 0, Math.PI * 2), skin, 1.6, dark);
  // kotak cincin di telapak
  outlined(ctx, () => rr(ctx, x + s * 0.34, shY - s * 0.045, s * 0.08, s * 0.058, s * 0.012), '#4a2c3c', 1.8, dark);
  outlined(ctx, () => rr(ctx, x + s * 0.334, shY - s * 0.066, s * 0.092, s * 0.026, s * 0.012), '#6b3f52', 1.6, dark);
  // cincin emas menyembul dari kotak — titik kecil yang paling dicari mata
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(x + s * 0.378, shY - s * 0.052, s * 0.019, s * 0.023, 0, 0, Math.PI * 2);
  }, '#f6d27a', 1.6, 'rgba(90,62,26,0.8)');
  RING_AT.x = x + s * 0.378;             // dipakai lapisan hidup (kilau cincin)
  RING_AT.y = shY - s * 0.052;
  // leher & kepala menengadah
  outlined(ctx, () => rr(ctx, x + s * 0.045, shY - s * 0.05, s * 0.055, s * 0.07, s * 0.02), skin, 1.6, dark);
  outlined(ctx, () => ctx.arc(x + s * 0.085, headY, s * 0.102, 0, Math.PI * 2), skin, 2, dark);
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.arc(x + s * 0.085, headY - s * 0.012, s * 0.108, Math.PI * 1.02, Math.PI * 2.04);
    ctx.lineTo(x + s * 0.175, headY + s * 0.012);
    ctx.quadraticCurveTo(x + s * 0.08, headY - s * 0.04, x - s * 0.015, headY + s * 0.012);
    ctx.closePath();
  }, hair, 2, dark);
  ctx.fillStyle = 'rgba(40,28,22,0.92)';
  ctx.beginPath();
  ctx.arc(x + s * 0.13, headY + s * 0.006, Math.max(1.2, s * 0.011), 0, Math.PI * 2);
  ctx.fill();
  // rim hangat
  ctx.save();
  ctx.strokeStyle = warm;
  ctx.globalAlpha = 0.42;
  ctx.lineWidth = Math.max(1.5, s * 0.016);
  ctx.beginPath();
  ctx.arc(x + s * 0.085, headY, s * 0.106, Math.PI * 1.0, Math.PI * 1.6);
  ctx.stroke();
  ctx.restore();
}

function lamaranStatic(ctx, { w, h, hour = 18.4, place = 'taman', look = null, family = 0 }) {
  const groundY = h * 0.82;
  const horizon = h * 0.62;
  const night = hour > 19.2;

  /* ------------------------------- langit ------------------------------- */
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, night ? '#1d2440' : '#2b2c52');
  sky.addColorStop(0.42, night ? '#3d3560' : '#5b4771');
  sky.addColorStop(0.72, night ? '#7a5470' : '#b06a78');
  sky.addColorStop(1, night ? '#c9837a' : '#f3b079');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon + 2);
  // bintang
  ctx.fillStyle = 'rgba(255,246,226,0.78)';
  for (let i = 0; i < 70; i++) {
    const rx = ((i * 9301 + 49297) % 233280) / 233280;
    const ry = ((i * 4177 + 12345) % 157310) / 157310;
    const x = rx * w;
    const y = ry * horizon * 0.78;
    const r = i % 9 === 0 ? Math.max(1.3, w * 0.0017) : Math.max(0.7, w * 0.0009);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // sisa cahaya matahari
  const glow = ctx.createRadialGradient(w * 0.28, horizon, 0, w * 0.28, horizon, w * 0.4);
  glow.addColorStop(0, 'rgba(255,196,124,0.55)');
  glow.addColorStop(1, 'rgba(255,196,124,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, horizon - h * 0.3, w, h * 0.34);
  // awan senja
  cloud(ctx, w * 0.16, horizon * 0.42, w * 0.05, night ? '#4a3f5e' : '#8d6a86', 'rgba(40,28,44,0.5)', null);
  cloud(ctx, w * 0.62, horizon * 0.3, w * 0.042, night ? '#463c58' : '#7f6280', 'rgba(40,28,44,0.45)', null);
  cloud(ctx, w * 0.86, horizon * 0.5, w * 0.032, night ? '#4e4262' : '#946f8c', 'rgba(40,28,44,0.4)', null);

  /* ---------------------------- latar tempat ---------------------------- */
  if (place === 'rumah' || place === 'keluarga') {
    // rumah panggung sederhana dengan jendela hangat
    const hx = w * 0.035;
    const hw = w * 0.29;
    const hy = horizon - h * 0.2;
    outlined(ctx, () => rr(ctx, hx, hy, hw, h * 0.3, 4), night ? '#3c3348' : '#6e5468', 3, 'rgba(28,20,28,0.7)');
    // atap
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(hx - w * 0.03, hy + h * 0.01);
      ctx.lineTo(hx + hw * 0.5, hy - h * 0.12);
      ctx.lineTo(hx + hw + w * 0.03, hy + h * 0.01);
      ctx.closePath();
    }, night ? '#2a2336' : '#4d3a4e', 3, 'rgba(24,18,26,0.75)');
    // jendela menyala
    const wx = hx + hw * 0.12;
    const wy = hy + h * 0.09;
    const ww = hw * 0.26;
    const wh = h * 0.12;
    outlined(ctx, () => rr(ctx, wx, wy, ww, wh, 3), '#ffcf87', 2.4, 'rgba(52,32,20,0.7)');
    ink(ctx, 2, 'rgba(72,46,30,0.7)');
    ctx.beginPath();
    ctx.moveTo(wx + ww / 2, wy);
    ctx.lineTo(wx + ww / 2, wy + wh);
    ctx.moveTo(wx, wy + wh / 2);
    ctx.lineTo(wx + ww, wy + wh / 2);
    ctx.stroke();
    // pintu (terbuka kalau keluarga hadir)
    const dx = hx + hw * 0.56;
    const dw = hw * 0.3;
    const dh = h * 0.14;
    DOOR_AT.x = dx; DOOR_AT.y = hy + h * 0.06; DOOR_AT.w = dw; DOOR_AT.h = dh;
    outlined(ctx, () => rr(ctx, dx, hy + h * 0.06, dw, dh, 3), family ? '#ffd79b' : '#2f2636', 2.4, 'rgba(40,26,20,0.7)');
    if (family) {
      // tiga orang berdiri di ambang pintu: badan + kepala, tinggi berbeda
      const baseY = hy + h * 0.06 + dh;
      const people = [[0.2, 0.045], [0.5, 0.05], [0.8, 0.041]];
      for (const [u, fu] of people) {
        const fs = h * fu;
        const fx = dx + dw * u;
        ctx.fillStyle = 'rgba(52,32,28,0.9)';
        ctx.beginPath();
        ctx.moveTo(fx - fs * 0.5, baseY);
        ctx.quadraticCurveTo(fx - fs * 0.62, baseY - fs * 1.4, fx, baseY - fs * 1.55);
        ctx.quadraticCurveTo(fx + fs * 0.62, baseY - fs * 1.4, fx + fs * 0.5, baseY);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.arc(fx, baseY - fs * 1.95, fs * 0.32, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    // taman: pohon, bangku, tiang lampu
    tree(ctx, w * 0.1, horizon + h * 0.03, h * 0.3, night ? '#2f3a3a' : '#4a6350', night ? '#232c30' : '#3a4c40', 'rgba(24,26,28,0.7)');
    tree(ctx, w * 0.9, horizon + h * 0.04, h * 0.26, night ? '#2b3538' : '#44604c', night ? '#20282c' : '#37473c', 'rgba(24,26,28,0.7)');
    // bangku
    const bx = w * 0.7;
    const by = horizon + h * 0.11;
    outlined(ctx, () => rr(ctx, bx, by, w * 0.16, h * 0.022, 3), '#6b4a32', 2.4, 'rgba(30,22,16,0.75)');
    outlined(ctx, () => rr(ctx, bx + w * 0.004, by - h * 0.055, w * 0.152, h * 0.02, 3), '#6b4a32', 2.2, 'rgba(30,22,16,0.75)');
    for (const sgn of [0.02, 0.14]) {
      outlined(ctx, () => rr(ctx, bx + w * sgn, by + h * 0.02, w * 0.016, h * 0.035, 2), '#4a3424', 2, 'rgba(30,22,16,0.75)');
    }
    // tiang lampu taman
    outlined(ctx, () => rr(ctx, w * 0.035, horizon - h * 0.26, w * 0.011, h * 0.36, 3), '#33404a', 2.2, 'rgba(20,24,28,0.7)');
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(w * 0.0405, horizon - h * 0.275, w * 0.019, h * 0.03, 0, 0, Math.PI * 2);
    }, '#ffe0a6', 2.4, 'rgba(60,40,24,0.6)');
  }

  /* ------------------------------ halaman ------------------------------ */
  const grass = ctx.createLinearGradient(0, horizon, 0, h);
  grass.addColorStop(0, night ? '#2f3a34' : '#4b5e42');
  grass.addColorStop(1, night ? '#1b2422' : '#2c3a2c');
  ctx.fillStyle = grass;
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  ctx.quadraticCurveTo(w * 0.5, horizon - h * 0.02, w, horizon + h * 0.005);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  // cahaya dari pintu rumah + pagar rendah (setelah rumput, jadi tidak tertutup)
  if (place === 'rumah' || place === 'keluarga') {
    if (family) {
      const spill = ctx.createRadialGradient(DOOR_AT.x + DOOR_AT.w / 2, horizon + h * 0.01, 0,
        DOOR_AT.x + DOOR_AT.w / 2, horizon + h * 0.01, h * 0.2);
      spill.addColorStop(0, 'rgba(255,206,140,0.34)');
      spill.addColorStop(1, 'rgba(255,206,140,0)');
      ctx.fillStyle = spill;
      ctx.beginPath();
      ctx.ellipse(DOOR_AT.x + DOOR_AT.w / 2, horizon + h * 0.03, h * 0.16, h * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ink(ctx, Math.max(2, w * 0.0034), night ? 'rgba(122,96,82,0.85)' : 'rgba(96,70,52,0.8)');
    const fenceY = horizon + h * 0.085;
    for (let i = 0; i < 16; i++) {
      const px = w * 0.02 + i * (w * 0.022);
      if (px > w * 0.38) break;
      ctx.beginPath();
      ctx.moveTo(px, fenceY);
      ctx.lineTo(px, fenceY + h * 0.042);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(w * 0.015, fenceY + h * 0.014);
    ctx.lineTo(w * 0.385, fenceY + h * 0.014);
    ctx.stroke();
    ctx.restore();
  }
  // rumpun rumput di halaman
  ctx.save();
  ink(ctx, Math.max(1.4, w * 0.0022), night ? 'rgba(120,150,120,0.35)' : 'rgba(150,180,130,0.4)');
  for (let i = 0; i < 30; i++) {
    const gx = ((i * 7919) % 1013) / 1013 * w;
    const gy = horizon + h * 0.015 + (((i * 4211) % 577) / 577) * h * 0.075;
    const gh = h * 0.012 * (1 + (i % 3) * 0.4);
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + (i % 2 ? 2 : -2), gy - gh, gx + (i % 2 ? 4 : -4), gy - gh * 1.6);
    ctx.stroke();
  }
  ctx.restore();
  // jalan setapak
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = night ? '#4a463e' : '#7d7260';
  ctx.beginPath();
  ctx.moveTo(w * 0.36, h);
  ctx.quadraticCurveTo(w * 0.44, groundY, w * 0.5, horizon + h * 0.02);
  ctx.quadraticCurveTo(w * 0.54, groundY, w * 0.62, h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  /* --------------------------- tali lampion --------------------------- */
  ctx.save();
  ink(ctx, Math.max(1.8, w * 0.0022), night ? 'rgba(255,226,180,0.28)' : 'rgba(80,52,44,0.5)');
  ctx.beginPath();
  ctx.moveTo(0, h * 0.19);
  ctx.quadraticCurveTo(w * 0.5, h * 0.245, w, h * 0.19);
  ctx.stroke();
  ctx.restore();
  for (const [u, v] of LAMARAN_BULBS) {
    const bx = u * w;
    const by = v * h;
    ctx.save();
    ink(ctx, Math.max(1, w * 0.0016), 'rgba(70,48,38,0.55)');
    ctx.beginPath();
    ctx.moveTo(bx, by - h * 0.012);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.restore();
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(bx, by + h * 0.012, w * 0.009, h * 0.017, 0, 0, Math.PI * 2);
    }, '#ffdb9e', 2, 'rgba(80,52,34,0.55)');
  }

  /* ------------------------------ dua orang ------------------------------ */
  const personS = h * 0.44;
  ctx.save();
  ctx.fillStyle = 'rgba(16,12,18,0.28)';
  for (const [sx, sw] of [[w * 0.63, 0.13], [w * 0.45, 0.2]]) {
    ctx.beginPath();
    ctx.ellipse(sx, h * 0.905, w * sw * 0.5, h * 0.016, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  lamarStanding(ctx, {
    x: w * 0.63, y: h * 0.9, s: personS, look: look || {}, warm: '#ffd9a0',
  });
  lamarKneel(ctx, { x: w * 0.45, y: h * 0.9, s: personS, look: null, warm: '#ffd9a0' });

  /* --------------------------- bingkai gelap --------------------------- */
  const vig = ctx.createRadialGradient(w * 0.55, h * 0.55, Math.min(w, h) * 0.2, w * 0.55, h * 0.55, Math.max(w, h) * 0.78);
  vig.addColorStop(0, 'rgba(20,14,26,0)');
  vig.addColorStop(1, 'rgba(16,10,22,0.5)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

function lamaranLive(ctx, { w, h, t, hour = 18.4 }) {
  const night = hour > 19.2;
  const k = night ? 1 : 0.55;
  // lampion berdenyut
  for (let i = 0; i < LAMARAN_BULBS.length; i++) {
    const [u, v] = LAMARAN_BULBS[i];
    const bx = u * w;
    const by = v * h + h * 0.012;
    const pulse = 0.6 + 0.4 * Math.sin(t * 1.6 + i * 0.9);
    const r = w * 0.03 * (0.8 + 0.4 * pulse);
    const g = ctx.createRadialGradient(bx, by, 0, bx, by, r);
    g.addColorStop(0, `rgba(255,214,150,${0.34 * k * pulse})`);
    g.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // kunang-kunang
  for (let i = 0; i < 9; i++) {
    const px = (0.12 + ((i * 0.11 + t * 0.012 * (1 + (i % 3) * 0.5)) % 0.8)) * w;
    const py = (0.62 + Math.sin(t * 0.8 + i) * 0.05 + (i % 4) * 0.045) * h;
    const a = 0.35 + 0.35 * Math.sin(t * 2.4 + i * 1.7);
    ctx.fillStyle = `rgba(255,236,168,${a * k})`;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(1.2, w * 0.0018), 0, Math.PI * 2);
    ctx.fill();
  }
  // kilau cincin di kotak (posisi dari lapisan diam)
  const rx = RING_AT.x;
  const ry = RING_AT.y;
  const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.2));
  ctx.save();
  ctx.strokeStyle = `rgba(255,250,220,${0.85 * tw})`;
  ctx.lineWidth = Math.max(1.4, w * 0.0022);
  ctx.beginPath();
  ctx.moveTo(rx - w * 0.014, ry);
  ctx.lineTo(rx + w * 0.014, ry);
  ctx.moveTo(rx, ry - h * 0.02);
  ctx.lineTo(rx, ry + h * 0.02);
  ctx.stroke();
  ctx.restore();
}

/**
 * Latar adegan lamaran: senja di halaman rumah (`rumah`, `keluarga`) atau
 * taman dengan lampion (`taman`). Dua orang di depan: satu berdiri, satu
 * berlutut dengan kotak cincin.
 */
export function paintLamaranScene(ctx, opts = {}) {
  const place = opts.place || 'taman';
  const look = opts.look || null;
  const family = place === 'keluarga' ? 1 : 0;
  paintWithLayer(
    ctx, opts, `lamaran-${place}`,
    (c, size) => lamaranStatic(c, { ...size, hour: size.hour, place, look, family }),
    lamaranLive,
  );
}

/* ==================================================================== */
/*  Ulang tahun anak: ruang tamu hangat, kue, lilin, dan keluarga        */
/* ==================================================================== */

/** Posisi lilin (diisi lapisan diam, dipakai lapisan hidup untuk nyala). */
const BDAY_CANDLES = [];

function birthdayStatic(ctx, { w, h, hour = 19.4, tier = 'anak', candles = 4, look = null, joy = 2 }) {
  const tableY = h * 0.73;
  const warm = '#f6d9a8';

  /* ------------------------------- dinding ------------------------------- */
  const wall = ctx.createLinearGradient(0, 0, 0, tableY);
  wall.addColorStop(0, '#e2c9a2');
  wall.addColorStop(0.55, '#d8bb92');
  wall.addColorStop(1, '#c9a87e');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, tableY + 4);
  // motif titik di dinding (kertas tempel)
  ctx.fillStyle = 'rgba(160,116,74,0.13)';
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 16; c++) {
      const dotX = (c + (r % 2) * 0.5) * (w / 15) + w * 0.02;
      const dotY = h * 0.06 + r * h * 0.085;
      if (dotY > tableY - h * 0.04) continue;
      ctx.beginPath();
      ctx.arc(dotX, dotY, Math.max(1.2, w * 0.0018), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // garis panel bawah dinding
  ctx.fillStyle = 'rgba(150,106,70,0.16)';
  ctx.fillRect(0, tableY - h * 0.12, w, h * 0.012);

  /* ------------------------------- jendela ------------------------------- */
  const wx = w * 0.055;
  const wy = h * 0.16;
  const ww = w * 0.2;
  const wh = h * 0.3;
  outlined(ctx, () => rr(ctx, wx - w * 0.012, wy - h * 0.02, ww + w * 0.024, wh + h * 0.04, 6), '#8e6a4c', 3, 'rgba(60,40,26,0.8)');
  const dusk = ctx.createLinearGradient(0, wy, 0, wy + wh);
  dusk.addColorStop(0, '#3a3660');
  dusk.addColorStop(0.6, '#7a5570');
  dusk.addColorStop(1, '#c8836a');
  ctx.fillStyle = dusk;
  ctx.fillRect(wx, wy, ww, wh);
  ctx.fillStyle = 'rgba(255,246,226,0.8)';
  for (let i = 0; i < 16; i++) {
    const sx = wx + (((i * 7919) % 1013) / 1013) * ww;
    const sy = wy + (((i * 4211) % 577) / 577) * wh * 0.6;
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(0.7, w * 0.001), 0, Math.PI * 2);
    ctx.fill();
  }
  ink(ctx, Math.max(2, w * 0.0032), '#8e6a4c');
  ctx.beginPath();
  ctx.moveTo(wx + ww / 2, wy);
  ctx.lineTo(wx + ww / 2, wy + wh);
  ctx.moveTo(wx, wy + wh * 0.52);
  ctx.lineTo(wx + ww, wy + wh * 0.52);
  ctx.stroke();

  /* --------------------------- bendera & balon --------------------------- */
  const flagCols = ['#e0705a', '#f0c86a', '#7fb08a', '#8fa7d6', '#d78fb0'];
  ctx.save();
  ink(ctx, Math.max(1.6, w * 0.0018), 'rgba(90,62,40,0.5)');
  ctx.beginPath();
  ctx.moveTo(w * 0.22, h * 0.075);
  ctx.quadraticCurveTo(w * 0.55, h * 0.135, w * 0.95, h * 0.06);
  ctx.stroke();
  ctx.restore();
  for (let i = 0; i < 12; i++) {
    const u = i / 11;
    const fx = w * (0.24 + u * 0.68);
    const fy = h * (0.078 + Math.sin(u * Math.PI) * 0.045);
    const fw = w * 0.026;
    const fh = h * 0.05;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(Math.atan2(h * 0.02, w * 0.1) * Math.cos(u * Math.PI) * 0.6);
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(-fw / 2, 0);
      ctx.lineTo(fw / 2, 0);
      ctx.lineTo(0, fh);
      ctx.closePath();
    }, flagCols[i % flagCols.length], 1.6, 'rgba(90,62,40,0.55)');
    ctx.restore();
  }
  // balon
  const balloons = [[0.86, 0.2, 0.038, '#e0705a'], [0.92, 0.29, 0.03, '#f0c86a'], [0.115, 0.6, 0.026, '#8fa7d6']];
  for (const [u, v, rr0, col] of balloons) {
    const bx = w * u;
    const by = h * v;
    const br = w * rr0;
    ctx.save();
    ink(ctx, Math.max(1, w * 0.0016), 'rgba(90,62,40,0.45)');
    ctx.beginPath();
    ctx.moveTo(bx, by + br * 1.1);
    ctx.quadraticCurveTo(bx + br * 0.5, by + br * 2.4, bx, by + br * 3.4);
    ctx.stroke();
    ctx.restore();
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(bx, by, br, br * 1.18, 0, 0, Math.PI * 2);
    }, col, 2.2, 'rgba(90,52,40,0.6)');
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(bx - br * 0.32, by - br * 0.42, br * 0.22, br * 0.3, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  /* ------------------------------- keluarga ------------------------------- */
  // pasangan di kiri kue, anak di kanan — badan bawah tertutup meja
  lamarStanding(ctx, { x: w * 0.265, y: h * 1.02, s: h * 0.56, look: look || {}, warm: '#ffe6bc', pose: 'tepuk' });
  drawChild(ctx, {
    x: w * 0.75, y: h * 0.88, s: h * 0.46, tier,
    night: false, shirt: tier === 'bayi' ? '#f2e2c8' : '#8fb6d8',
  });

  /* -------------------------------- meja -------------------------------- */
  const tx = w * 0.14;
  const tw = w * 0.72;
  // alas penuh selebar layar (biar tidak ada celah gelap di kiri-kanan meja)
  ctx.fillStyle = '#f6ead2';
  ctx.fillRect(0, tableY, w, h * 0.05);
  // taplak
  outlined(ctx, () => rr(ctx, tx, tableY, tw, h * 0.05, 6), '#f6ead2', 2.6, 'rgba(120,88,58,0.55)');
  // taplak yang menjuntai ke bawah (menutup kaki meja — seluruh layar bawah)
  outlined(ctx, () => rr(ctx, -w * 0.02, tableY + h * 0.042, w * 1.04, h * 0.34, 3), '#f2e0c0', 3, 'rgba(120,84,52,0.75)');
  // lipatan kain
  ctx.save();
  ink(ctx, Math.max(1.4, w * 0.0018), 'rgba(178,132,92,0.35)');
  for (let i = 1; i < 9; i++) {
    const fx = (w * 1.04) * (i / 9) - w * 0.02;
    ctx.beginPath();
    ctx.moveTo(fx, tableY + h * 0.06);
    ctx.lineTo(fx - w * 0.012, h);
    ctx.stroke();
  }
  ctx.restore();
  // pita merah di tepi taplak
  ctx.fillStyle = 'rgba(200,110,90,0.5)';
  ctx.fillRect(-w * 0.02, tableY + h * 0.05, w * 1.04, h * 0.012);
  // motif taplak
  ctx.fillStyle = 'rgba(200,120,96,0.3)';
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.arc(tx + tw * (0.06 + i * 0.11), tableY + h * 0.026, Math.max(1.6, w * 0.0026), 0, Math.PI * 2);
    ctx.fill();
  }

  /* -------------------------------- kue -------------------------------- */
  const cx = w * 0.47;
  const cakeW = w * 0.26;
  const cakeBaseY = tableY + h * 0.004;
  // piring
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(cx, cakeBaseY + h * 0.012, cakeW * 0.62, h * 0.022, 0, 0, Math.PI * 2);
  }, '#f2ece0', 2.6, 'rgba(120,96,70,0.5)');
  // tingkat bawah
  outlined(ctx, () => rr(ctx, cx - cakeW / 2, cakeBaseY - h * 0.1, cakeW, h * 0.104, 8), '#f0d0a6', 2.8, 'rgba(120,74,44,0.7)');
  // krim mengalir di tepi atas tingkat bawah
  ctx.fillStyle = '#fdf2e2';
  for (let i = 0; i < 7; i++) {
    const px = cx - cakeW / 2 + (i + 0.5) * (cakeW / 7);
    ctx.beginPath();
    ctx.arc(px, cakeBaseY - h * 0.1, cakeW * 0.062, 0, Math.PI);
    ctx.fill();
  }
  // tingkat atas
  const topW = cakeW * 0.62;
  const topY = cakeBaseY - h * 0.155;
  outlined(ctx, () => rr(ctx, cx - topW / 2, topY, topW, h * 0.062, 7), '#f7d9b0', 2.6, 'rgba(120,74,44,0.7)');
  ctx.fillStyle = '#fdf2e2';
  for (let i = 0; i < 5; i++) {
    const px = cx - topW / 2 + (i + 0.5) * (topW / 5);
    ctx.beginPath();
    ctx.arc(px, topY, topW * 0.085, 0, Math.PI);
    ctx.fill();
  }
  // taburan
  const sprinkle = ['#e0705a', '#7fb08a', '#f0c86a', '#8fa7d6'];
  for (let i = 0; i < 12; i++) {
    const sx = cx - cakeW * 0.42 + (((i * 7919) % 1013) / 1013) * cakeW * 0.84;
    const sy = cakeBaseY - h * 0.085 + (((i * 4211) % 577) / 577) * h * 0.07;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(i * 0.9);
    ctx.fillStyle = sprinkle[i % sprinkle.length];
    ctx.fillRect(-w * 0.003, -w * 0.0012, w * 0.006, w * 0.0024);
    ctx.restore();
  }
  // lilin
  BDAY_CANDLES.length = 0;
  const n = Math.max(1, Math.min(8, candles | 0));
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0.5 : 0.16 + (i / (n - 1)) * 0.68;
    const lx = cx - topW / 2 + topW * u;
    const ly = topY;
    const ch = h * 0.075;
    outlined(ctx, () => rr(ctx, lx - w * 0.006, ly - ch, w * 0.012, ch, 3), i % 2 ? '#f2b6c6' : '#cfe3f2', 1.8, 'rgba(110,70,50,0.6)');
    // sumbu
    ink(ctx, Math.max(1, w * 0.0012), 'rgba(60,40,30,0.8)');
    ctx.beginPath();
    ctx.moveTo(lx, ly - ch);
    ctx.lineTo(lx, ly - ch - h * 0.008);
    ctx.stroke();
    BDAY_CANDLES.push({ x: lx, y: ly - ch - h * 0.008 });
  }

  /* ------------------------------- bayangan ------------------------------- */
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.62, Math.min(w, h) * 0.24, w * 0.5, h * 0.62, Math.max(w, h) * 0.8);
  vig.addColorStop(0, 'rgba(60,32,16,0)');
  vig.addColorStop(1, 'rgba(48,24,12,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

function birthdayLive(ctx, { w, h, t }) {
  // nyala lilin
  for (let i = 0; i < BDAY_CANDLES.length; i++) {
    const { x, y } = BDAY_CANDLES[i];
    const flick = 0.72 + 0.28 * Math.sin(t * 7.5 + i * 1.7) * Math.sin(t * 3.1 + i);
    const fh = h * 0.032 * (0.85 + 0.3 * flick);
    const fw = w * 0.0075 * (0.9 + 0.2 * flick);
    // pendar
    const glow = ctx.createRadialGradient(x, y - fh * 0.4, 0, x, y - fh * 0.4, w * 0.055);
    glow.addColorStop(0, `rgba(255,206,120,${0.32 * flick})`);
    glow.addColorStop(1, 'rgba(255,206,120,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y - fh * 0.4, w * 0.055, 0, Math.PI * 2);
    ctx.fill();
    // api
    ctx.save();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.moveTo(x, y - fh);
    ctx.quadraticCurveTo(x + fw, y - fh * 0.4, x, y + fh * 0.06);
    ctx.quadraticCurveTo(x - fw, y - fh * 0.4, x, y - fh);
    ctx.fill();
    ctx.fillStyle = '#fff6dc';
    ctx.beginPath();
    ctx.ellipse(x, y - fh * 0.36, fw * 0.42, fh * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // debu manis di udara
  for (let i = 0; i < 14; i++) {
    const px = (((i * 7919) % 1013) / 1013) * w;
    const py = ((((i * 4211) % 577) / 577) * 0.6 + 0.18 - t * 0.012 * (1 + (i % 3) * 0.3)) * h;
    const yy = ((py % (h * 0.62)) + h * 0.62) % (h * 0.62) + h * 0.05;
    const a = 0.18 + 0.22 * Math.sin(t * 1.4 + i);
    ctx.fillStyle = `rgba(255,240,206,${a})`;
    ctx.beginPath();
    ctx.arc(px + Math.sin(t * 0.7 + i) * w * 0.012, yy, Math.max(0.8, w * 0.0014), 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Latar ulang tahun anak: ruang tamu hangat, kue dua tingkat dengan lilin
 * sesuai umur, bendera kertas, balon, dan orang tuanya di belakang meja.
 */
export function paintBirthdayScene(ctx, opts = {}) {
  const tier = ['bayi', 'anak', 'remaja'].includes(opts.tier) ? opts.tier : 'anak';
  const candles = Math.max(1, Math.min(8, opts.candles | 0 || 4));
  const look = opts.look || null;
  paintWithLayer(
    ctx, opts, `birthday-${tier}-${candles}`,
    (c, size) => birthdayStatic(c, { ...size, hour: size.hour, tier, candles, look }),
    birthdayLive,
  );
}

/* ------------------------------------------------------------------ */
/*  Buku harian: potret satu hari (gelombang C)                        */
/*                                                                     */
/*  Lukisan kecil untuk halaman "Harian": langit sesuai cuaca hari itu, */
/*  atap kampung, menara masjid, dan jalan yang basah kalau hujan.      */
/*  Sengaja digambar langsung (tanpa cache lapisan) karena ukurannya    */
/*  kecil dan tiap hari berbeda.                                        */
/* ------------------------------------------------------------------ */

const DIARY_SKY = {
  cerah: ['#8ecdec', '#c9e6f3', '#f3f8ee'],
  berawan: ['#93aec4', '#c2d4df', '#e9eff0'],
  mendung: ['#6f7f8d', '#9caab4', '#c6ccd0'],
  hujan: ['#55636f', '#7f8c97', '#aab3b9'],
};

function diaryStatic(ctx, { w, h, weather = 'cerah', hour = 10 }) {
  const night = hour > 18.4 || hour < 5.6;
  const wet = weather === 'hujan';
  const cool = weather === 'mendung' || weather === 'berawan';
  const sky = DIARY_SKY[weather] || DIARY_SKY.cerah;
  const gY = h * 0.72;

  const skyGrad = ctx.createLinearGradient(0, 0, 0, gY);
  if (night) {
    skyGrad.addColorStop(0, '#141f36');
    skyGrad.addColorStop(0.6, '#2c3d5c');
    skyGrad.addColorStop(1, '#4d5a72');
  } else {
    skyGrad.addColorStop(0, sky[0]);
    skyGrad.addColorStop(0.7, sky[1]);
    skyGrad.addColorStop(1, sky[2]);
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // matahari/bulan + awan
  if (!night && !cool && !wet) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.arc(w * 0.79, h * 0.2, Math.max(6, w * 0.045), 0, Math.PI * 2);
    }, '#fff0b8', 2.4, 'rgba(150,110,40,0.55)');
  }
  if (night) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.arc(w * 0.78, h * 0.18, Math.max(5, w * 0.032), 0, Math.PI * 2);
    }, '#e8eefc', 2.2, 'rgba(30,40,70,0.5)');
    const rng = makeRng(11);
    for (let i = 0; i < 18; i++) {
      const sx = rng() * w;
      const sy = rng() * h * 0.42;
      ctx.fillStyle = `rgba(255,255,255,${0.35 + rng() * 0.5})`;
      ctx.fillRect(sx, sy, 1.6, 1.6);
    }
  }
  const cloudFill = wet ? '#93a0a9' : cool ? '#e2e9ed' : '#f4fbff';
  cloud(ctx, w * 0.24, h * 0.17, Math.max(8, w * 0.055), cloudFill,
    night ? 'rgba(20,30,50,0.75)' : 'rgba(60,80,100,0.55)');
  cloud(ctx, w * 0.62, h * 0.1, Math.max(6, w * 0.04), cloudFill,
    night ? 'rgba(20,30,50,0.6)' : 'rgba(60,80,100,0.4)');

  // bukit jauh
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(0, gY);
    ctx.quadraticCurveTo(w * 0.22, gY - h * 0.24, w * 0.5, gY - h * 0.06);
    ctx.quadraticCurveTo(w * 0.78, gY - h * 0.3, w, gY - h * 0.05);
    ctx.lineTo(w, gY);
    ctx.closePath();
  }, night ? '#2b3a52' : cool ? '#8fa8a2' : '#9fc6a4', 2.4,
  night ? 'rgba(14,22,36,0.8)' : 'rgba(60,88,70,0.5)');

  // atap kampung
  const houses = [
    { x: 0.04, wd: 0.16, hh: 0.17, roof: night ? '#3a3348' : '#c96f52' },
    { x: 0.2, wd: 0.14, hh: 0.13, roof: night ? '#333a4c' : '#b98449' },
    { x: 0.35, wd: 0.18, hh: 0.19, roof: night ? '#3d3550' : '#a8604d' },
    { x: 0.56, wd: 0.13, hh: 0.14, roof: night ? '#38304a' : '#c47a52' },
    { x: 0.72, wd: 0.17, hh: 0.16, roof: night ? '#353c4f' : '#b26a4a' },
    { x: 0.9, wd: 0.14, hh: 0.18, roof: night ? '#3b3350' : '#c3724f' },
  ];
  for (const hs of houses) {
    const hx = w * hs.x;
    const hw = w * hs.wd;
    const hh = h * hs.hh;
    const top = gY - hh;
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.rect(hx, top, hw, hh + h * 0.02);
    }, night ? '#5d5a70' : '#efe2cc', 2.2, night ? 'rgba(12,18,30,0.85)' : 'rgba(80,60,45,0.7)');
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(hx - hw * 0.08, top);
      ctx.lineTo(hx + hw * 0.5, top - hh * 0.55);
      ctx.lineTo(hx + hw * 1.08, top);
      ctx.closePath();
    }, hs.roof, 2.2, night ? 'rgba(12,18,30,0.85)' : 'rgba(90,50,40,0.7)');
    // jendela
    const lit = night ? ['#ffd88a', '#ffe4a8'] : ['#9dc7d8', '#b6d8e2'];
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.rect(hx + hw * 0.22, top + hh * 0.3, hw * 0.22, hh * 0.28);
    }, lit[0], 1.6, 'rgba(60,70,90,0.55)');
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.rect(hx + hw * 0.56, top + hh * 0.3, hw * 0.22, hh * 0.28);
    }, lit[1], 1.6, 'rgba(60,70,90,0.55)');
  }

  // menara masjid di kanan
  const mx = w * 0.5;
  const mBase = gY;
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.rect(mx - w * 0.016, mBase - h * 0.3, w * 0.032, h * 0.3);
  }, night ? '#4b4763' : '#f3e7cf', 2.2, night ? 'rgba(12,18,30,0.85)' : 'rgba(90,70,50,0.65)');
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.arc(mx, mBase - h * 0.3, w * 0.034, Math.PI, 0);
    ctx.closePath();
  }, night ? '#6a6180' : '#b0705a', 2.2, night ? 'rgba(12,18,30,0.85)' : 'rgba(90,50,40,0.65)');

  // jalan / tanah
  const ground = ctx.createLinearGradient(0, gY, 0, h);
  ground.addColorStop(0, night ? '#39415a' : wet ? '#8d9aa0' : '#cbb894');
  ground.addColorStop(1, night ? '#222a3c' : wet ? '#6f7c83' : '#a8926f');
  ctx.fillStyle = ground;
  ctx.fillRect(0, gY, w, h - gY);

  // tiang lampu + pohon
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.rect(w * 0.135 - 1.4, gY - h * 0.22, 2.8, h * 0.22);
  }, night ? '#20283a' : '#5b5346', 1.4, 'rgba(40,30,25,0.7)');
  if (night) {
    ctx.save();
    const glow = ctx.createRadialGradient(w * 0.135, gY - h * 0.23, 1, w * 0.135, gY - h * 0.23, w * 0.09);
    glow.addColorStop(0, 'rgba(255,224,150,0.55)');
    glow.addColorStop(1, 'rgba(255,224,150,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.arc(w * 0.135, gY - h * 0.23, Math.max(2.4, w * 0.012), 0, Math.PI * 2);
  }, night ? '#ffdf9c' : '#e8dcc0', 1.4, 'rgba(60,50,40,0.6)');
  tree(ctx, w * 0.86, gY + h * 0.02, Math.max(14, w * 0.09),
    night ? '#2f4a3e' : wet ? '#4f7a55' : '#6aa463',
    night ? '#24352c' : '#7a5a3a', night ? 'rgba(12,20,16,0.8)' : 'rgba(40,60,35,0.6)');

  // hujan
  if (wet) {
    const rng = makeRng(7);
    ink(ctx, 1.3, 'rgba(228,240,248,0.55)');
    for (let i = 0; i < Math.round(w / 4); i++) {
      const rx = rng() * w;
      const ry = rng() * h;
      const len = h * (0.04 + rng() * 0.05);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - len * 0.22, ry + len);
      ctx.stroke();
    }
  }
}

/**
 * Potret satu hari untuk halaman buku harian.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{w:number,h:number,hour?:number,weather?:string}} opts
 */
export function paintDiaryScene(ctx, opts = {}) {
  const { w, h, hour = 10, weather = 'cerah' } = opts;
  diaryStatic(ctx, { w, h, hour, weather });
}

/* ------------------------------------------------------------------ */
/*  Epilog: atap kos lama, sepuluh tahun kemudian                      */
/* ------------------------------------------------------------------ */

function endingStatic(ctx, { w, h, hour = 17.4 }) {
  const horizon = h * 0.62;
  const night = hour > 19 || hour < 5;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#2b2a52');
  sky.addColorStop(0.42, '#7d4e79');
  sky.addColorStop(0.74, '#e08b63');
  sky.addColorStop(1, '#ffd39a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon);

  // matahari rendah
  const sunX = w * 0.63;
  const sunY = horizon - h * 0.05;
  const halo = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, w * 0.28);
  halo.addColorStop(0, 'rgba(255,232,178,0.9)');
  halo.addColorStop(0.45, 'rgba(255,183,120,0.35)');
  halo.addColorStop(1, 'rgba(255,183,120,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, horizon);
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.arc(sunX, sunY, Math.max(9, w * 0.05), 0, Math.PI * 2);
  }, '#ffe9b8', 2.4, 'rgba(180,110,60,0.6)');

  // awan senja bergaris
  cloud(ctx, w * 0.22, h * 0.16, Math.max(8, w * 0.05), '#c98aa0', 'rgba(90,50,80,0.5)');
  cloud(ctx, w * 0.79, h * 0.24, Math.max(6, w * 0.04), '#e2a3a0', 'rgba(110,60,80,0.45)');

  // siluet kota dua lapis
  const rng = makeRng(77);
  const bandA = [];
  let x = -0.04;
  while (x < 1.05) {
    const wd = 0.03 + rng() * 0.06;
    const hh = 0.06 + rng() * 0.17;
    bandA.push({ x, wd, hh });
    x += wd + 0.005 + rng() * 0.016;
  }
  ctx.fillStyle = '#5a4368';
  for (const b of bandA) {
    ctx.fillRect(w * b.x, horizon - h * b.hh, w * b.wd, h * b.hh + h * 0.01);
  }
  const bandB = [];
  x = -0.03;
  while (x < 1.05) {
    const wd = 0.04 + rng() * 0.08;
    const hh = 0.03 + rng() * 0.1;
    bandB.push({ x, wd, hh, seed: rng() });
    x += wd + 0.008 + rng() * 0.02;
  }
  ctx.fillStyle = '#37294a';
  for (const b of bandB) {
    ctx.fillRect(w * b.x, horizon - h * b.hh, w * b.wd, h * b.hh + h * 0.02);
    // jendela menyala
    const cols = Math.max(1, Math.floor(b.wd * 34));
    const rows = Math.max(1, Math.floor(b.hh * 26));
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        if (((i * 7 + j * 13 + Math.floor(b.seed * 100)) % 5) !== 0) continue;
        ctx.fillStyle = 'rgba(255,214,138,0.85)';
        ctx.fillRect(w * (b.x + 0.006 + i * 0.011), horizon - h * (b.hh - 0.008 - j * 0.014), w * 0.005, h * 0.006);
      }
    }
    ctx.fillStyle = '#37294a';
  }

  // menara masjid (penanda Saranjana)
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.rect(w * 0.44, horizon - h * 0.34, w * 0.014, h * 0.34);
  }, '#2c2038', 1.8, 'rgba(20,14,26,0.8)');
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.arc(w * 0.447, horizon - h * 0.34, w * 0.024, Math.PI, 0);
    ctx.closePath();
  }, '#3b2b48', 1.8, 'rgba(20,14,26,0.8)');

  // tanah atap
  ctx.fillStyle = '#251c30';
  ctx.fillRect(0, horizon, w, h - horizon);
  // tegalan atap + pot + dua cangkir
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.rect(0, horizon - h * 0.015, w, h * 0.03);
  }, '#3a2b46', 2.2, 'rgba(16,10,22,0.85)');

  // pot tanaman di kiri + daun
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(w * 0.402, h * 0.9);
    ctx.lineTo(w * 0.444, h * 0.9);
    ctx.lineTo(w * 0.434, h * 0.985);
    ctx.lineTo(w * 0.412, h * 0.985);
    ctx.closePath();
  }, '#5c4257', 2, 'rgba(16,10,22,0.8)');
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI * (0.16 + i * 0.17);
    const len = h * (0.1 + (i % 2) * 0.04);
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(w * (0.423 + Math.cos(a) * 0.03), h * 0.9 + Math.sin(a) * len * 0.6,
        w * 0.016, h * 0.03, a + Math.PI / 2, 0, Math.PI * 2);
    }, i % 2 ? '#3f6b4f' : '#51805a', 1.4, 'rgba(14,26,20,0.75)');
  }

  // dua cangkir kopi + tatakan
  for (const cx of [0.56, 0.665]) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(w * (cx + 0.024), h * 0.962, w * 0.032, h * 0.012, 0, 0, Math.PI * 2);
    }, '#cbb99f', 1.8, 'rgba(24,16,26,0.85)');
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(w * cx, h * 0.9);
      ctx.lineTo(w * (cx + 0.005), h * 0.952);
      ctx.lineTo(w * (cx + 0.043), h * 0.952);
      ctx.lineTo(w * (cx + 0.047), h * 0.9);
      ctx.closePath();
    }, '#efe2cc', 2, 'rgba(24,16,26,0.85)');
    ink(ctx, 2, 'rgba(24,16,26,0.85)');
    ctx.beginPath();
    ctx.arc(w * (cx + 0.052), h * 0.925, w * 0.011, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    // permukaan kopi
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(w * (cx + 0.024), h * 0.9, w * 0.0235, h * 0.0065, 0, 0, Math.PI * 2);
    }, '#5a3a2a', 1.2, 'rgba(24,16,26,0.7)');
  }

  // tali jemuran + tiga potong kain, kiri-belakang
  ink(ctx, 2, 'rgba(20,14,26,0.75)');
  ctx.beginPath();
  ctx.moveTo(w * 0.005, h * 0.78);
  ctx.quadraticCurveTo(w * 0.12, h * 0.83, w * 0.245, h * 0.775);
  ctx.stroke();
  const cloth = [
    { x: 0.045, wd: 0.03, hh: 0.055, c: '#c26b74' },
    { x: 0.105, wd: 0.038, hh: 0.075, c: '#8f92b8' },
    { x: 0.175, wd: 0.028, hh: 0.05, c: '#c9a86a' },
  ];
  for (const cl of cloth) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(w * cl.x, h * 0.8);
      ctx.lineTo(w * (cl.x + cl.wd), h * 0.797);
      ctx.lineTo(w * (cl.x + cl.wd * 0.9), h * (0.8 + cl.hh));
      ctx.quadraticCurveTo(w * (cl.x + cl.wd * 0.45), h * (0.806 + cl.hh * 1.25),
        w * (cl.x + cl.wd * 0.1), h * (0.8 + cl.hh * 0.95));
      ctx.closePath();
    }, cl.c, 1.6, 'rgba(20,14,26,0.85)');
  }

  // tanaman rambat di tegalan
  for (let i = 0; i < 7; i++) {
    const lx = w * (0.76 + (i % 4) * 0.05);
    const ly = horizon - h * 0.012 - (i % 3) * h * 0.01;
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(lx, ly, w * 0.012, h * 0.009, i, 0, Math.PI * 2);
    }, i % 2 ? '#3f6b4f' : '#4f7f5a', 1.4, 'rgba(14,26,20,0.7)');
  }
  if (night) {
    ctx.fillStyle = 'rgba(10,8,20,0.35)';
    ctx.fillRect(0, 0, w, h);
  }
}

function endingLive(ctx, { w, h, t }) {
  // burung pulang ke sarang
  const n = 5;
  for (let i = 0; i < n; i++) {
    const drift = ((t * (0.02 + i * 0.004)) % 1.3) - 0.15;
    const bx = w * drift;
    const by = h * (0.2 + i * 0.035) + Math.sin(t * 1.6 + i) * h * 0.006;
    const s = Math.max(3, w * 0.007);
    ink(ctx, 1.8, 'rgba(40,26,44,0.85)');
    ctx.beginPath();
    ctx.moveTo(bx - s, by);
    ctx.quadraticCurveTo(bx - s * 0.35, by - s * 0.7, bx, by);
    ctx.quadraticCurveTo(bx + s * 0.35, by - s * 0.7, bx + s, by);
    ctx.stroke();
  }
  // kelip lampu kota
  const rng = makeRng(31);
  for (let i = 0; i < 14; i++) {
    const lx = rng() * w;
    const ly = h * 0.62 - rng() * h * 0.09;
    const a = 0.25 + 0.55 * Math.abs(Math.sin(t * 0.8 + i * 1.7));
    ctx.fillStyle = `rgba(255,220,150,${a})`;
    ctx.fillRect(lx, ly, 2, 2);
  }
  // asap cangkir
  for (const cx of [0.56, 0.66]) {
    ink(ctx, 1.6, 'rgba(255,240,220,0.35)');
    ctx.beginPath();
    ctx.moveTo(w * (cx + 0.02), h * 0.88);
    ctx.quadraticCurveTo(w * (cx + 0.028) + Math.sin(t) * 4, h * 0.84,
      w * (cx + 0.018), h * 0.8);
    ctx.stroke();
  }
}

/**
 * Latar epilog: atap kos lama menghadap kota saat senja.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{w:number,h:number,hour?:number,t?:number}} opts
 */
export function paintEndingScene(ctx, opts = {}) {
  paintWithLayer(ctx, opts, 'ending', endingStatic, endingLive);
}

/* ==================================================================== */
/*  Gelombang E: kolektor, PHK, pasar malam, lomba 17-an                */
/*                                                                      */
/*  Semua memakai bahasa gambar yang sama: bidang warna tebal, garis    */
/*  luar hangat, bentuk gembul. `figure()` dipakai berulang supaya      */
/*  orang-orangan di keempat latar ini punya anatomi yang sama: kaki    */
/*  di garis tanah, lengan berumbai, kepala seperdelapan tinggi badan.  */
/* ==================================================================== */

/**
 * Satu orang kartun (berdiri, menghadap depan). `y` = telapak kaki.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} o {x, y, s (tinggi), skin, hair, shirt, pants, glasses, cap, tie, vest, arm}
 */
function figure(ctx, o = {}) {
  const {
    x = 0, y = 0, s = 100, skin = '#e3b083', hair = '#241a16', shirt = '#4a7ba8',
    pants = '#35414f', glasses = false, cap = null, tie = null, vest = null,
    arm = 'down', flip = false,
  } = o;
  const k = flip ? -1 : 1;
  const headR = s * 0.1;
  const hipY = y - s * 0.42;
  const shoulderY = y - s * 0.76;
  const headY = y - s * 0.88;
  const bodyW = s * 0.22;
  const armW = s * 0.058;

  // kaki
  for (const side of [-1, 1]) {
    const lx = x + side * s * 0.055;
    outlined(ctx, () => rr(ctx, lx - s * 0.042, hipY, s * 0.084, s * 0.38, s * 0.03), pants, 2.4);
    outlined(ctx, () => rr(ctx, lx - s * 0.05, y - s * 0.032, s * 0.105, s * 0.04, s * 0.018), '#2a2118', 2);
  }
  // lengan belakang (kiri)
  outlined(ctx, () => rr(ctx, x - bodyW * 0.5 - armW * 0.6, shoulderY + s * 0.02, armW, s * 0.3, armW * 0.5), shirt, 2.4);
  ctx.beginPath();
  ctx.fillStyle = skin;
  ctx.arc(x - bodyW * 0.5 - armW * 0.1, shoulderY + s * 0.34, headR * 0.46, 0, Math.PI * 2);
  ctx.fill();
  // badan
  outlined(ctx, () => rr(ctx, x - bodyW * 0.5, shoulderY, bodyW, s * 0.36, s * 0.05), shirt, 2.8);
  if (vest) {
    outlined(ctx, () => rr(ctx, x - bodyW * 0.5, shoulderY + s * 0.02, bodyW * 0.34, s * 0.32, s * 0.03), vest, 2);
    outlined(ctx, () => rr(ctx, x + bodyW * 0.16, shoulderY + s * 0.02, bodyW * 0.34, s * 0.32, s * 0.03), vest, 2);
  }
  if (tie) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(x, shoulderY + s * 0.015);
      ctx.lineTo(x + s * 0.026, shoulderY + s * 0.06);
      ctx.lineTo(x, shoulderY + s * 0.19);
      ctx.lineTo(x - s * 0.026, shoulderY + s * 0.06);
      ctx.closePath();
    }, tie, 1.6);
  }
  // lengan depan (kanan)
  const rightX = x + bodyW * 0.5 - armW * 0.4;
  if (arm === 'up') {
    outlined(ctx, () => rr(ctx, rightX, shoulderY - s * 0.16, armW, s * 0.26, armW * 0.5), shirt, 2.4);
    ctx.beginPath();
    ctx.fillStyle = skin;
    ctx.arc(rightX + armW * 0.5, shoulderY - s * 0.18, headR * 0.46, 0, Math.PI * 2);
    ctx.fill();
  } else if (arm === 'pocket') {
    outlined(ctx, () => rr(ctx, rightX, shoulderY + s * 0.06, armW, s * 0.2, armW * 0.5), shirt, 2.4);
  } else {
    outlined(ctx, () => rr(ctx, rightX, shoulderY + s * 0.02, armW, s * 0.3, armW * 0.5), shirt, 2.4);
    ctx.beginPath();
    ctx.fillStyle = skin;
    ctx.arc(rightX + armW * 0.5, shoulderY + s * 0.34, headR * 0.46, 0, Math.PI * 2);
    ctx.fill();
  }
  // leher & kepala
  outlined(ctx, () => rr(ctx, x - s * 0.028, shoulderY - s * 0.05, s * 0.056, s * 0.06, s * 0.02), skin, 2);
  outlined(ctx, () => ctx.arc(x, headY, headR, 0, Math.PI * 2), skin, 2.4);
  // rambut: tutup atas kepala saja
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, headY, headR * 1.02, Math.PI * 1.03, Math.PI * 1.97);
  ctx.closePath();
  ctx.fillStyle = hair;
  ctx.fill();
  ctx.restore();
  // mata & mulut
  ctx.fillStyle = 'rgba(38,28,22,0.85)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x + side * headR * 0.34, headY - headR * 0.04, Math.max(1, headR * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }
  if (!glasses) {
    ctx.strokeStyle = 'rgba(40,28,22,0.6)';
    ctx.lineWidth = Math.max(1, s * 0.01);
    ctx.beginPath();
    ctx.arc(x, headY + headR * 0.24, headR * 0.3, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  if (glasses) {
    // kacamata bening berbingkai tipis (bukan kacamata hitam)
    ink(ctx, Math.max(1.1, s * 0.009), 'rgba(40,34,28,0.85)');
    for (const side of [-1, 1]) {
      ctx.beginPath();
      rr(ctx, x + side * headR * 0.36 - headR * 0.34, headY - headR * 0.26, headR * 0.68, headR * 0.44, headR * 0.16);
      ctx.fillStyle = 'rgba(214,232,238,0.32)';
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(x - headR * 0.02, headY - headR * 0.05);
    ctx.lineTo(x + headR * 0.02, headY - headR * 0.05);
    ctx.stroke();
  }
  if (cap) {
    outlined(ctx, () => {
      ctx.beginPath();
      ctx.arc(x, headY - headR * 0.12, headR * 1.02, Math.PI, Math.PI * 2);
      ctx.closePath();
    }, cap, 2);
    outlined(ctx, () => rr(ctx, x + (k > 0 ? headR * 0.1 : -headR * 1.3), headY - headR * 0.24, headR * 1.2, headR * 0.22, headR * 0.1), cap, 1.8);
  }
}

/** Siluet kerumunan (murah, dipakai pasar malam & lomba). */
function crowdSilhouette(ctx, { x, y, s, color = 'rgba(26,22,32,0.72)' }) {
  ctx.save();
  ctx.fillStyle = color;
  // kepala
  ctx.beginPath();
  ctx.arc(x, y - s * 0.76, s * 0.12, 0, Math.PI * 2);
  ctx.fill();
  // badan + lengan
  ctx.beginPath();
  rr(ctx, x - s * 0.13, y - s * 0.64, s * 0.26, s * 0.42, s * 0.08);
  ctx.fill();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    rr(ctx, x + side * s * 0.17 - s * 0.04, y - s * 0.6, s * 0.085, s * 0.3, s * 0.04);
    ctx.fill();
  }
  // kaki
  for (const side of [-1, 1]) {
    ctx.beginPath();
    rr(ctx, x + side * s * 0.065 - s * 0.045, y - s * 0.24, s * 0.09, s * 0.24, s * 0.03);
    ctx.fill();
  }
  ctx.restore();
}

/** Bulan sabit yang benar: cakram terang, lalu cakram warna langit menimpanya. */
function crescent(ctx, x, y, r, skyColor) {
  outlined(ctx, () => ctx.arc(x, y, r, 0, Math.PI * 2), '#f8eecb', 2.2, 'rgba(210,190,140,0.55)');
  ctx.fillStyle = skyColor;
  ctx.beginPath();
  ctx.arc(x + r * 0.42, y - r * 0.3, r * 0.92, 0, Math.PI * 2);
  ctx.fill();
}

/* --------------------------- kolektor pinjaman --------------------------- */

function kolektorStatic(ctx, { w, h }) {
  const gY = h * 0.78;
  // langit malam
  const sky = ctx.createLinearGradient(0, 0, 0, gY);
  sky.addColorStop(0, '#0c1422');
  sky.addColorStop(0.55, '#182440');
  sky.addColorStop(1, '#37405c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, gY + 2);
  ctx.fillStyle = 'rgba(255,246,222,0.7)';
  for (let i = 0; i < 44; i++) {
    const rx = ((i * 7331 + 911) % 9973) / 9973;
    const ry = ((i * 4211 + 173) % 6151) / 6151;
    ctx.beginPath();
    ctx.arc(rx * w, ry * gY * 0.62, i % 7 === 0 ? 1.7 : 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  crescent(ctx, w * 0.8, h * 0.15, h * 0.05, '#13203a');

  // rumah-rumah kos di belakang (siluet)
  ctx.fillStyle = '#1a2534';
  for (const [fx, fw, fh] of [[0.0, 0.16, 0.16], [0.15, 0.13, 0.2], [0.27, 0.1, 0.14]]) {
    ctx.fillRect(w * fx, gY - h * fh, w * fw, h * fh);
  }
  // jendela kos menyala
  for (const [fx, fy] of [[0.045, 0.09], [0.075, 0.18], [0.185, 0.1], [0.29, 0.2]]) {
    outlined(ctx, () => rr(ctx, w * fx, gY - h * (0.2 - fy * 0.3), w * 0.022, h * 0.035, 2), 'rgba(255,214,140,0.85)', 1.6, 'rgba(20,16,12,0.5)');
  }

  // dinding & gerbang kos
  const gateX = w * 0.04;
  const gateW = w * 0.44;
  const wallTop = gY - h * 0.2;
  outlined(ctx, () => rr(ctx, gateX, wallTop, gateW, h * 0.2, 3), '#3c4a52', 3, 'rgba(12,16,20,0.85)');
  outlined(ctx, () => rr(ctx, gateX + gateW * 0.16, wallTop + h * 0.01, gateW * 0.5, h * 0.19, 3), '#26313a', 2.6, 'rgba(10,14,18,0.9)');
  ink(ctx, 2, 'rgba(130,140,146,0.6)');
  for (let i = 1; i < 8; i++) {
    const gx = gateX + gateW * 0.16 + (gateW * 0.5 * i) / 8;
    ctx.beginPath(); ctx.moveTo(gx, wallTop + h * 0.015); ctx.lineTo(gx, gY - h * 0.005); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(150,170,176,0.35)';
  ctx.font = `bold ${Math.max(9, h * 0.016)}px sans-serif`;
  ctx.fillText('KOS — 03', gateX + gateW * 0.03, wallTop - h * 0.012);

  // lampu gerbang + kolam cahaya
  const lx = w * 0.24;
  const ly = wallTop - h * 0.02;
  const light = ctx.createRadialGradient(lx, ly, 2, lx, ly, h * 0.36);
  light.addColorStop(0, 'rgba(255,216,146,0.55)');
  light.addColorStop(0.45, 'rgba(255,198,112,0.16)');
  light.addColorStop(1, 'rgba(255,190,100,0)');
  ctx.fillStyle = light;
  ctx.fillRect(lx - h * 0.38, ly - h * 0.15, h * 0.76, h * 0.66);
  outlined(ctx, () => rr(ctx, lx - w * 0.011, ly, w * 0.022, h * 0.03, 3), '#ffe3a6', 2, 'rgba(90,60,30,0.85)');
  // braket lampu ke dinding
  ctx.strokeStyle = 'rgba(40,34,28,0.8)';
  ctx.lineWidth = Math.max(1.6, h * 0.005);
  ctx.beginPath();
  ctx.moveTo(lx, ly);
  ctx.lineTo(lx, ly - h * 0.035);
  ctx.lineTo(lx + w * 0.03, ly - h * 0.035);
  ctx.stroke();

  // jalan
  ctx.fillStyle = '#2a2e35';
  ctx.fillRect(0, gY, w, h - gY);
  ctx.fillStyle = 'rgba(255,214,150,0.08)';
  ctx.fillRect(0, gY, w, h * 0.015);

  // motor di kanan
  const mx = w * 0.8;
  const my = gY + h * 0.02;
  const ms = h * 0.26;
  for (const wx of [-ms * 0.34, ms * 0.34]) {
    outlined(ctx, () => ctx.arc(mx + wx, my, ms * 0.17, 0, Math.PI * 2), '#171a1e', 2.8, 'rgba(8,10,12,0.9)');
    outlined(ctx, () => ctx.arc(mx + wx, my, ms * 0.07, 0, Math.PI * 2), '#5a6168', 1.4);
  }
  // badan motor (bebek)
  outlined(ctx, () => rr(ctx, mx - ms * 0.34, my - ms * 0.34, ms * 0.68, ms * 0.16, ms * 0.07), '#6d2f34', 2.6);
  outlined(ctx, () => rr(ctx, mx - ms * 0.1, my - ms * 0.46, ms * 0.3, ms * 0.1, ms * 0.05), '#3a2a2a', 2.2);
  // tangki & jok
  outlined(ctx, () => rr(ctx, mx - ms * 0.12, my - ms * 0.44, ms * 0.22, ms * 0.14, ms * 0.06), '#8a3b3f', 2.2);
  outlined(ctx, () => rr(ctx, mx - ms * 0.32, my - ms * 0.5, ms * 0.26, ms * 0.08, ms * 0.03), '#241d1c', 2);
  // garpu depan
  ctx.strokeStyle = 'rgba(180,186,190,0.85)';
  ctx.lineWidth = Math.max(2, ms * 0.03);
  ctx.beginPath();
  ctx.moveTo(mx + ms * 0.34, my);
  ctx.lineTo(mx + ms * 0.22, my - ms * 0.42);
  ctx.stroke();
  // kotak belakang
  outlined(ctx, () => rr(ctx, mx - ms * 0.52, my - ms * 0.42, ms * 0.2, ms * 0.16, ms * 0.03), '#3a2f2c', 2);
  ctx.strokeStyle = 'rgba(190,196,200,0.9)';
  ctx.lineWidth = Math.max(1.6, h * 0.006);
  ctx.beginPath();
  ctx.moveTo(mx + ms * 0.16, my - ms * 0.2);
  ctx.lineTo(mx + ms * 0.22, my - ms * 0.5);
  ctx.lineTo(mx + ms * 0.34, my - ms * 0.52);
  ctx.stroke();
  // knalpot
  outlined(ctx, () => rr(ctx, mx - ms * 0.5, my - ms * 0.18, ms * 0.24, ms * 0.07, ms * 0.03), '#9aa0a4', 1.8);
  // lampu motor menyala
  outlined(ctx, () => ctx.arc(mx + ms * 0.14, my - ms * 0.36, ms * 0.06, 0, Math.PI * 2), '#ffe8b0', 1.8, 'rgba(120,90,40,0.7)');

  // Bang Togar (digeser ke kanan: kartu dialog menutup sisi kiri)
  const px = w * 0.53;
  const feet = gY + h * 0.05;
  const ps = h * 0.56;
  figure(ctx, {
    x: px, y: feet, s: ps,
    skin: '#c08a5c', hair: '#14100e', shirt: '#2a2220', pants: '#39424f',
    glasses: true, arm: 'pocket', vest: '#171310',
  });
  // ikat pinggang
  ink(ctx, 2.4, 'rgba(10,8,6,0.75)');
  ctx.beginPath();
  ctx.moveTo(px - ps * 0.11, feet - ps * 0.42);
  ctx.lineTo(px + ps * 0.11, feet - ps * 0.42);
  ctx.stroke();
  // kerah jaket + resleting
  ink(ctx, 2.2, 'rgba(10,8,6,0.8)');
  const sy = feet - ps * 0.76;
  ctx.beginPath();
  ctx.moveTo(px - ps * 0.09, sy + ps * 0.01);
  ctx.lineTo(px, sy + ps * 0.08);
  ctx.lineTo(px + ps * 0.09, sy + ps * 0.01);
  ctx.stroke();
  // kalung rantai tipis
  ctx.strokeStyle = 'rgba(226,190,110,0.85)';
  ctx.lineWidth = Math.max(1.4, ps * 0.008);
  ctx.beginPath();
  ctx.arc(px, sy + ps * 0.035, ps * 0.045, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}

function kolektorLive(ctx, { w, h, t = 0 }) {
  const gY = h * 0.78;
  const px = w * 0.53;
  const feet = gY + h * 0.05;
  const ps = h * 0.56;
  const mouthY = feet - ps * 0.86;
  // asap rokok
  ctx.save();
  ctx.strokeStyle = 'rgba(230,228,222,0.34)';
  for (let i = 0; i < 2; i++) {
    const ph = t * 0.85 + i * 1.4;
    ctx.lineWidth = Math.max(1.4, ps * 0.013);
    ctx.globalAlpha = 0.5 - i * 0.14;
    ctx.beginPath();
    for (let s = 0; s <= 10; s++) {
      const v = s / 10;
      const sx = px + ps * 0.1 + v * ps * 0.05 + Math.sin(ph + v * 3.2) * ps * 0.035 * (0.2 + v);
      const sy = mouthY + ps * 0.03 - v * ps * 0.2;
      if (s === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  }
  ctx.restore();
  // rokok: batang putih + ujung menyala
  const cigX = px + ps * 0.028;
  const cigY = mouthY + ps * 0.028;
  ctx.save();
  ctx.strokeStyle = '#f2ece0';
  ctx.lineWidth = Math.max(2, ps * 0.014);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cigX, cigY);
  ctx.lineTo(cigX + ps * 0.055, cigY + ps * 0.012);
  ctx.stroke();
  ctx.restore();
  const glow = 0.5 + Math.sin(t * 4.4) * 0.25;
  ctx.fillStyle = `rgba(255,124,64,${Math.max(0, glow)})`;
  ctx.beginPath();
  ctx.arc(cigX + ps * 0.055, cigY + ps * 0.012, Math.max(1.6, ps * 0.012), 0, Math.PI * 2);
  ctx.fill();
  // lampu berkedip
  const lx = w * 0.24;
  const ly = gY - h * 0.22;
  ctx.fillStyle = `rgba(255,226,166,${0.14 + Math.sin(t * 2.4) * 0.05})`;
  ctx.beginPath();
  ctx.arc(lx, ly, h * 0.02, 0, Math.PI * 2);
  ctx.fill();
}

/** Latar kunjungan Bang Togar: gerbang kos malam, motor, asap rokok. */
export function paintKolektorScene(ctx, opts = {}) {
  paintWithLayer(ctx, opts, 'kolektor', kolektorStatic, kolektorLive);
}

/* ---------------------------------- PHK ---------------------------------- */

function phkStatic(ctx, { w, h }) {
  const floorY = h * 0.8;
  // dinding
  const wall = ctx.createLinearGradient(0, 0, 0, floorY);
  wall.addColorStop(0, '#e2e7ea');
  wall.addColorStop(1, '#c6d0d6');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, floorY);
  // lampu neon
  outlined(ctx, () => rr(ctx, w * 0.32, h * 0.04, w * 0.36, h * 0.022, 4), '#f6fbe8', 2, 'rgba(90,100,110,0.5)');
  // pintu di kiri
  outlined(ctx, () => rr(ctx, w * 0.05, h * 0.2, w * 0.11, h * 0.6, 3), '#8d6a4a', 2.6, 'rgba(60,44,30,0.6)');
  outlined(ctx, () => rr(ctx, w * 0.055, h * 0.21, w * 0.1, h * 0.57, 2), '#a8815b', 1.4);
  ctx.fillStyle = 'rgba(220,200,150,0.9)';
  ctx.beginPath(); ctx.arc(w * 0.148, h * 0.52, Math.max(2, h * 0.006), 0, Math.PI * 2); ctx.fill();
  // jendela di kanan
  const wx = w * 0.58;
  const ww = w * 0.34;
  const wy = h * 0.14;
  const wh = h * 0.34;
  outlined(ctx, () => rr(ctx, wx, wy, ww, wh, 4), '#bcd4de', 3.2, 'rgba(40,44,50,0.7)');
  const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
  sky.addColorStop(0, '#c3dce8');
  sky.addColorStop(1, '#efe2c4');
  ctx.fillStyle = sky;
  ctx.fillRect(wx + 4, wy + 4, ww - 8, wh - 8);
  ctx.fillStyle = 'rgba(120,140,150,0.5)';
  for (const [fx, fw, fh] of [[0.02, 0.11, 0.34], [0.15, 0.08, 0.24], [0.26, 0.13, 0.38], [0.42, 0.1, 0.28], [0.55, 0.12, 0.34], [0.7, 0.09, 0.22]]) {
    ctx.fillRect(wx + ww * fx, wy + wh - wh * fh, ww * fw, wh * fh);
  }
  ink(ctx, 2.6, 'rgba(40,44,50,0.55)');
  ctx.beginPath();
  ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh);
  ctx.stroke();
  // tirai
  ctx.fillStyle = 'rgba(96,116,126,0.4)';
  ctx.fillRect(wx - 8, wy - 7, ww + 16, h * 0.024);
  // papan nama
  outlined(ctx, () => rr(ctx, w * 0.2, h * 0.12, w * 0.24, h * 0.11, 3), '#f6f2e6', 2.6, 'rgba(60,50,40,0.7)');
  ctx.fillStyle = 'rgba(60,50,40,0.8)';
  ctx.font = `bold ${Math.max(9, h * 0.019)}px sans-serif`;
  ctx.fillText('PT SARANJANA JAYA', w * 0.225, h * 0.165);
  ctx.font = `${Math.max(8, h * 0.016)}px sans-serif`;
  ctx.fillText('Efisiensi & Sinergi', w * 0.225, h * 0.2);
  // jam dinding (jarum di lapisan hidup)
  outlined(ctx, () => ctx.arc(w * 0.5, h * 0.16, h * 0.045, 0, Math.PI * 2), '#f8f4e8', 2.6, 'rgba(70,60,50,0.7)');
  // lantai
  ctx.fillStyle = '#98a0a6';
  ctx.fillRect(0, floorY, w, h - floorY);
  ctx.fillStyle = 'rgba(120,130,138,0.35)';
  ctx.fillRect(0, floorY + h * 0.1, w, h * 0.006);

  // kursi tamu (kiri meja) — kursi putar
  const chx = w * 0.21;
  outlined(ctx, () => rr(ctx, chx, floorY - h * 0.13, w * 0.075, h * 0.045, 3), '#3f4a56', 2.6);
  outlined(ctx, () => rr(ctx, chx + w * 0.006, floorY - h * 0.3, w * 0.02, h * 0.18, 3), '#3f4a56', 2.6);
  // tabung + kaki bintang
  ctx.strokeStyle = '#5b6874';
  ctx.lineWidth = Math.max(2.4, h * 0.009);
  ctx.beginPath();
  ctx.moveTo(chx + w * 0.035, floorY - h * 0.09);
  ctx.lineTo(chx + w * 0.035, floorY - h * 0.028);
  ctx.stroke();
  for (const a of [0.25, 0.75, 1.25, 1.75]) {
    ctx.beginPath();
    ctx.moveTo(chx + w * 0.035, floorY - h * 0.03);
    ctx.lineTo(chx + w * 0.035 + Math.cos(a * Math.PI) * w * 0.032, floorY - h * 0.006 + Math.sin(a * Math.PI) * h * 0.006);
    ctx.stroke();
  }
  outlined(ctx, () => ctx.arc(chx + w * 0.035, floorY - h * 0.008, Math.max(2, h * 0.008), 0, Math.PI * 2), '#4a5662', 1.8);

  // Pak Zukerbek (di belakang meja: kaki tidak terlihat)
  const bx = w * 0.62;
  const bs = h * 0.46;
  figure(ctx, {
    x: bx, y: floorY, s: bs,
    skin: '#d9a273', hair: '#2a2320', shirt: '#eef1f4', pants: '#4a5666',
    tie: '#8f2f3a', glasses: true, vest: '#39414e',
  });

  // meja direktur (digambar SESUDAH orangnya)
  const dx = w * 0.44;
  const dw = w * 0.44;
  const topY = floorY - h * 0.2;
  outlined(ctx, () => rr(ctx, dx, topY, dw, h * 0.05, 5), '#6b4a34', 3);
  outlined(ctx, () => rr(ctx, dx + dw * 0.04, topY + h * 0.05, dw * 0.92, floorY - topY - h * 0.05, 4), '#5a3d2b', 2.8);
  ink(ctx, 2, 'rgba(40,26,18,0.5)');
  for (let i = 1; i < 4; i++) {
    const gx = dx + dw * (0.04 + (0.92 * i) / 4);
    ctx.beginPath(); ctx.moveTo(gx, topY + h * 0.055); ctx.lineTo(gx, floorY - h * 0.01); ctx.stroke();
  }
  // laptop + lampu meja di sisi kanan meja
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(dx + dw * 0.62, topY - h * 0.002);
    ctx.lineTo(dx + dw * 0.78, topY - h * 0.002);
    ctx.lineTo(dx + dw * 0.76, topY - h * 0.055);
    ctx.lineTo(dx + dw * 0.64, topY - h * 0.055);
    ctx.closePath();
  }, '#4a5560', 2);
  // lampu meja: tiang miring + kap lampu (di sisi kanan meja)
  const lpx = dx + dw * 0.86;
  ctx.strokeStyle = '#3a3f46';
  ctx.lineWidth = Math.max(2, h * 0.005);
  ctx.beginPath();
  ctx.moveTo(lpx, topY);
  ctx.lineTo(lpx, topY - h * 0.055);
  ctx.lineTo(lpx + w * 0.012, topY - h * 0.085);
  ctx.stroke();
  outlined(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(lpx - w * 0.006, topY - h * 0.088);
    ctx.lineTo(lpx + w * 0.034, topY - h * 0.088);
    ctx.lineTo(lpx + w * 0.026, topY - h * 0.06);
    ctx.lineTo(lpx + w * 0.002, topY - h * 0.06);
    ctx.closePath();
  }, '#2f6b62', 1.8);
  // cahaya lampu di meja
  const lampGlow = ctx.createRadialGradient(lpx + w * 0.015, topY - h * 0.06, 2, lpx + w * 0.015, topY - h * 0.06, h * 0.09);
  lampGlow.addColorStop(0, 'rgba(255,238,180,0.35)');
  lampGlow.addColorStop(1, 'rgba(255,238,180,0)');
  ctx.fillStyle = lampGlow;
  ctx.fillRect(lpx - h * 0.1, topY - h * 0.15, h * 0.28, h * 0.2);
  // kardus PHK + tanaman sekarat + gelas
  const tx = dx + dw * 0.08;
  outlined(ctx, () => rr(ctx, tx, topY - h * 0.08, dw * 0.15, h * 0.08, 3), '#c99a61', 2.4);
  ink(ctx, 1.8, 'rgba(90,60,30,0.7)');
  ctx.beginPath(); ctx.moveTo(tx + dw * 0.075, topY - h * 0.08); ctx.lineTo(tx + dw * 0.075, topY); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(tx + dw * 0.02, topY - h * 0.065, dw * 0.04, h * 0.018);
  outlined(ctx, () => rr(ctx, tx + dw * 0.19, topY - h * 0.055, dw * 0.06, h * 0.055, 3), '#a2634a', 2);
  ctx.strokeStyle = '#6b8a4a';
  ctx.lineWidth = Math.max(1.6, h * 0.005);
  ctx.beginPath();
  ctx.moveTo(tx + dw * 0.22, topY - h * 0.055);
  ctx.quadraticCurveTo(tx + dw * 0.2, topY - h * 0.11, tx + dw * 0.25, topY - h * 0.115);
  ctx.stroke();
  outlined(ctx, () => rr(ctx, tx + dw * 0.3, topY - h * 0.05, dw * 0.035, h * 0.05, 2), '#e2e9ec', 1.8);
  // berkas surat
  outlined(ctx, () => rr(ctx, dx + dw * 0.78, topY - h * 0.012, dw * 0.16, h * 0.014, 2), '#f7f4e8', 1.8);
}

function phkLive(ctx, { w, h, t = 0 }) {
  // jam dinding: jarum menit berputar pelan
  const cx = w * 0.5;
  const cy = h * 0.16;
  const r = h * 0.032;
  ctx.strokeStyle = 'rgba(70,60,50,0.8)';
  ctx.lineWidth = Math.max(1.6, h * 0.005);
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.sin(t * 0.4 + 1.2) * r, cy - Math.cos(t * 0.4 + 1.2) * r);
  ctx.stroke();
  ctx.lineWidth = Math.max(2, h * 0.007);
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.sin(t * 0.06) * r * 0.6, cy - Math.cos(t * 0.06) * r * 0.6);
  ctx.stroke();
  // debu melayang
  ctx.save();
  for (let i = 0; i < 20; i++) {
    const ph = t * 0.15 + i * 0.7;
    const px = w * 0.62 + Math.sin(ph) * w * 0.08 + ((i * 0.37) % 1) * w * 0.2;
    const py = h * 0.16 + ((ph * 0.32 + i * 0.13) % 1) * h * 0.55;
    ctx.globalAlpha = 0.1 + ((i * 7) % 5) * 0.04;
    ctx.fillStyle = '#fffdf0';
    ctx.beginPath();
    ctx.arc(px, py, Math.max(1, h * 0.0026), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Latar PHK: kantor, bos di balik meja, kardus dan tanaman sekarat. */
export function paintPhkScene(ctx, opts = {}) {
  paintWithLayer(ctx, opts, 'phk', phkStatic, phkLive);
}

/* ------------------------------ pasar malam ------------------------------ */

function marketStatic(ctx, { w, h }) {
  const gY = h * 0.7;
  const sky = ctx.createLinearGradient(0, 0, 0, gY);
  sky.addColorStop(0, '#101728');
  sky.addColorStop(0.6, '#292344');
  sky.addColorStop(1, '#5c3c46');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, gY + 2);
  ctx.fillStyle = 'rgba(255,244,214,0.55)';
  for (let i = 0; i < 36; i++) {
    const rx = ((i * 6151 + 233) % 7919) / 7919;
    const ry = ((i * 3571 + 89) % 4799) / 4799;
    ctx.beginPath(); ctx.arc(rx * w, ry * gY * 0.55, 1, 0, Math.PI * 2); ctx.fill();
  }
  // cahaya hangat kota
  const glow = ctx.createRadialGradient(w * 0.4, gY * 0.8, 10, w * 0.4, gY * 0.8, w * 0.55);
  glow.addColorStop(0, 'rgba(255,186,96,0.32)');
  glow.addColorStop(1, 'rgba(255,150,70,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, gY);

  // bianglala (kanan, jauh)
  const fx = w * 0.855;
  const fy = gY - h * 0.42;
  const fr = h * 0.2;
  ctx.save();
  ink(ctx, Math.max(1.4, h * 0.005), 'rgba(26,20,30,0.8)');
  ctx.beginPath();
  ctx.moveTo(fx - fr * 0.75, gY);
  ctx.lineTo(fx, fy);
  ctx.lineTo(fx + fr * 0.75, gY);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(fx, fy, fr * 0.66, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + Math.cos(a) * fr, fy + Math.sin(a) * fr);
    ctx.stroke();
    outlined(ctx, () => rr(ctx, fx + Math.cos(a) * fr - fr * 0.085, fy + Math.sin(a) * fr + fr * 0.03, fr * 0.17, fr * 0.12, fr * 0.04), i % 2 ? '#d95b4a' : '#e6b455', 1.4, 'rgba(30,22,20,0.6)');
  }
  ctx.restore();

  // tanah alun-alun
  ctx.fillStyle = '#3a4a36';
  ctx.fillRect(0, gY, w, h - gY);
  ctx.fillStyle = 'rgba(255,196,110,0.1)';
  ctx.fillRect(0, gY, w, h * 0.03);

  // tiga tenda stan
  const tents = [
    { x: w * 0.05, w2: w * 0.19, col: '#c9483c' },
    { x: w * 0.29, w2: w * 0.19, col: '#e0a34b' },
    { x: w * 0.53, w2: w * 0.19, col: '#4a7f8c' },
  ];
  for (const t of tents) {
    const { x, w2, col } = t;
    const apexY = gY - h * 0.37;
    const eaveY = gY - h * 0.27;
    const counterY = gY - h * 0.1;
    // kolam cahaya di tanah
    const poolY = gY + h * 0.06;
    const pool = ctx.createRadialGradient(x + w2 * 0.5, poolY, 4, x + w2 * 0.5, poolY, w2 * 0.95);
    pool.addColorStop(0, 'rgba(255,206,130,0.22)');
    pool.addColorStop(1, 'rgba(255,196,110,0)');
    ctx.fillStyle = pool;
    ctx.fillRect(x - w2 * 0.4, gY - h * 0.02, w2 * 1.8, h * 0.3);
    // tiang
    ctx.fillStyle = '#6b5238';
    ctx.fillRect(x + w2 * 0.06, eaveY, w * 0.007, gY - eaveY);
    ctx.fillRect(x + w2 * 0.9, eaveY, w * 0.007, gY - eaveY);
    // kanopi bergaris
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + w2 * 0.5, apexY);
    ctx.lineTo(x - w2 * 0.04, eaveY);
    ctx.lineTo(x + w2 * 1.04, eaveY);
    ctx.closePath();
    ctx.fillStyle = '#f7f0df';
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = col;
    for (let i = 0; i < 7; i++) {
      const u = (i / 7) * 1;
      ctx.save();
      ctx.translate(x - w2 * 0.04 + (w2 * 1.08) * u, eaveY);
      ctx.rotate(-0.03);
      ctx.fillRect(0, -h * 0.2, (w2 * 1.08) / 14, h * 0.4);
      ctx.restore();
    }
    ctx.restore();
    ink(ctx, 2.4, 'rgba(40,26,20,0.65)');
    ctx.beginPath();
    ctx.moveTo(x + w2 * 0.5, apexY);
    ctx.lineTo(x - w2 * 0.04, eaveY);
    ctx.lineTo(x + w2 * 1.04, eaveY);
    ctx.closePath();
    ctx.stroke();
    // pedagang: digambar DULU, kakinya tertutup meja di bawah
    figure(ctx, {
      x: x + w2 * 0.5, y: counterY + h * 0.055, s: h * 0.21,
      skin: '#d9a273', hair: '#241a16', shirt: col, pants: '#3a3f48', cap: '#2f3c4a',
    });
    // meja stan menutup separuh badan pedagang
    outlined(ctx, () => rr(ctx, x, counterY, w2, h * 0.05, 3), '#7a5636', 2.6);
    outlined(ctx, () => rr(ctx, x + w2 * 0.04, counterY + h * 0.008, w2 * 0.92, h * 0.105, 2), '#5f4128', 2);
    ink(ctx, 1.8, 'rgba(40,26,18,0.45)');
    ctx.beginPath();
    ctx.moveTo(x + w2 * 0.04, counterY + h * 0.085);
    ctx.lineTo(x + w2 * 0.96, counterY + h * 0.085);
    ctx.stroke();
    // dagangan di atas meja
    for (let i = 0; i < 3; i++) {
      const gx = x + w2 * (0.12 + i * 0.25);
      outlined(ctx, () => rr(ctx, gx, counterY - h * 0.026, w2 * 0.1, h * 0.026, 2), ['#d9a13b', '#b4503f', '#6f8f52'][i], 1.5);
    }
    // bangku kayu di samping stan
    outlined(ctx, () => rr(ctx, x + w2 * 1.02, counterY + h * 0.035, w2 * 0.16, h * 0.018, 2), '#8a6a45', 1.8);
    outlined(ctx, () => rr(ctx, x + w2 * 1.04, counterY + h * 0.053, w2 * 0.012, h * 0.03, 1), '#6b4a34', 1.4);
    outlined(ctx, () => rr(ctx, x + w2 * 1.15, counterY + h * 0.053, w2 * 0.012, h * 0.03, 1), '#6b4a34', 1.4);
  }

  // gerobak makanan di kiri depan + uap
  const cx2 = w * 0.05;
  const cy2 = gY + h * 0.17;
  outlined(ctx, () => rr(ctx, cx2, cy2 - h * 0.1, w * 0.14, h * 0.1, 3), '#8a5a34', 2.6);
  outlined(ctx, () => rr(ctx, cx2 - w * 0.008, cy2 - h * 0.13, w * 0.156, h * 0.03, 3), '#c0483c', 2.4);
  outlined(ctx, () => ctx.arc(cx2 + w * 0.03, cy2, h * 0.02, 0, Math.PI * 2), '#2b2a2a', 2.2);
  outlined(ctx, () => ctx.arc(cx2 + w * 0.11, cy2, h * 0.02, 0, Math.PI * 2), '#2b2a2a', 2.2);

  // kerumunan di depan (siluet gelap)
  for (let i = 0; i < 8; i++) {
    const px = w * (0.24 + i * 0.085);
    crowdSilhouette(ctx, { x: px, y: gY + h * (0.2 + (i % 2) * 0.03), s: h * (0.15 + (i % 3) * 0.012) });
  }
}

function marketLive(ctx, { w, h, t = 0 }) {
  const gY = h * 0.7;
  // tali lampu di antara tenda
  ctx.save();
  for (let row = 0; row < 2; row++) {
    const y0 = h * (0.16 + row * 0.07);
    ctx.strokeStyle = 'rgba(26,22,20,0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      const py = y0 + Math.sin(u * Math.PI) * h * 0.045;
      if (i === 0) ctx.moveTo(w * u, py); else ctx.lineTo(w * u, py);
    }
    ctx.stroke();
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      const px = w * u;
      const py = y0 + Math.sin(u * Math.PI) * h * 0.045 + h * 0.012;
      ctx.globalAlpha = Math.max(0.3, 0.72 + Math.sin(t * 3.2 + i * 1.7) * 0.26);
      ctx.fillStyle = i % 3 === 0 ? '#ffe2a0' : '#ffcf80';
      ctx.beginPath();
      ctx.arc(px, py, Math.max(1.6, h * 0.006), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
  // bianglala berputar
  const fx = w * 0.855;
  const fy = gY - h * 0.42;
  const fr = h * 0.2;
  const ang = t * 0.3;
  ctx.fillStyle = 'rgba(255,238,176,0.85)';
  for (let i = 0; i < 12; i++) {
    const a = ang + (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(fx + Math.cos(a) * fr * 0.84, fy + Math.sin(a) * fr * 0.84, Math.max(1.1, h * 0.0042), 0, Math.PI * 2);
    ctx.fill();
  }
  // uap gerobak
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const ph = t * 0.7 + i * 0.8;
    const px = w * 0.12 + Math.sin(ph) * w * 0.01;
    const py = gY + h * 0.02 - ((ph * 0.22) % 1) * h * 0.16;
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = '#fff6e0';
    ctx.beginPath();
    ctx.arc(px, py, h * (0.018 + i * 0.003), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Latar pasar malam: tenda bergaris, bianglala, lampu, kerumunan. */
export function paintMarketScene(ctx, opts = {}) {
  paintWithLayer(ctx, opts, 'market', marketStatic, marketLive);
}

/* ------------------------------- lomba 17-an ------------------------------ */

function lombaStatic(ctx, { w, h }) {
  const gY = h * 0.74;
  const sky = ctx.createLinearGradient(0, 0, 0, gY);
  sky.addColorStop(0, '#8ec7e4');
  sky.addColorStop(0.7, '#cfe6ef');
  sky.addColorStop(1, '#f0f2e2');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, gY + 2);
  // matahari pagi
  const sx = w * 0.13;
  const sy = h * 0.14;
  const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, h * 0.24);
  halo.addColorStop(0, 'rgba(255,248,200,0.9)');
  halo.addColorStop(0.4, 'rgba(255,224,150,0.35)');
  halo.addColorStop(1, 'rgba(255,210,130,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sx - h * 0.26, sy - h * 0.26, h * 0.52, h * 0.52);
  outlined(ctx, () => ctx.arc(sx, sy, h * 0.042, 0, Math.PI * 2), '#fff8d8', 2.2, 'rgba(226,178,100,0.55)');
  // pohon kelapa di tepi
  for (const [bx, sc] of [[0.015, 1], [0.965, 0.85]]) {
    const tx = w * bx;
    const th = h * 0.34 * sc;
    outlined(ctx, () => rr(ctx, tx - w * 0.005, gY - th, w * 0.01, th, 4), '#8a6a45', 2.2, 'rgba(70,50,30,0.55)');
    for (let i = 0; i < 6; i++) {
      const a = Math.PI + (i / 5) * Math.PI;
      ctx.strokeStyle = '#3f6b3d';
      ctx.lineWidth = Math.max(3, h * 0.011);
      ctx.beginPath();
      ctx.moveTo(tx, gY - th);
      ctx.quadraticCurveTo(tx + Math.cos(a) * w * 0.035, gY - th - h * 0.03, tx + Math.cos(a) * w * 0.055, gY - th + h * 0.015);
      ctx.stroke();
    }
  }
  // lapangan
  ctx.fillStyle = '#7c9a56';
  ctx.fillRect(0, gY, w, h - gY);
  ctx.fillStyle = 'rgba(128,158,86,0.55)';
  ctx.fillRect(0, gY, w, h * 0.04);
  ink(ctx, Math.max(2, h * 0.005), 'rgba(255,255,255,0.5)');
  ctx.beginPath();
  ctx.moveTo(0, gY + h * 0.16);
  ctx.lineTo(w, gY + h * 0.16);
  ctx.stroke();

  // gapura: dua tiang bambu + papan
  const gy = h * 0.13;
  const gh = h * 0.055;
  for (const bx of [0.055, 0.937]) {
    outlined(ctx, () => rr(ctx, w * bx, gy + gh - h * 0.01, w * 0.008, gY - gy - gh + h * 0.01, 3), '#a98a5e', 2.2, 'rgba(80,60,36,0.55)');
    // ruas bambu
    ink(ctx, 1.4, 'rgba(120,96,60,0.5)');
    for (let i = 1; i < 7; i++) {
      const ry = gy + gh + ((gY - gy - gh) * i) / 7;
      ctx.beginPath();
      ctx.moveTo(w * bx - w * 0.002, ry);
      ctx.lineTo(w * bx + w * 0.01, ry);
      ctx.stroke();
    }
  }
  outlined(ctx, () => rr(ctx, w * 0.055, gy, w * 0.89, gh, 4), '#c0483c', 2.6, 'rgba(90,40,32,0.6)');
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(w * 0.06, gy + gh * 0.62, w * 0.88, gh * 0.16);
  ctx.fillStyle = '#f8f3e4';
  ctx.font = `bold ${Math.max(9, h * 0.026)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('DIRGAHAYU 17 AGUSTUS', w * 0.5, gy + gh * 0.66);
  ctx.textAlign = 'left';

  // tiang panjat pinang (kanan)
  const px = w * 0.74;
  const ptop = h * 0.3;
  outlined(ctx, () => rr(ctx, px - w * 0.009, ptop, w * 0.018, gY - ptop, 4), '#b0905f', 2.4, 'rgba(80,60,36,0.55)');
  // kilau oli
  ctx.fillStyle = 'rgba(90,66,40,0.28)';
  ctx.fillRect(px - w * 0.009, ptop + h * 0.06, w * 0.018, (gY - ptop) * 0.5);
  // hadiah di puncak
  outlined(ctx, () => rr(ctx, px - w * 0.05, ptop - h * 0.03, w * 0.1, h * 0.032, 4), '#c0483c', 2.2);
  ctx.fillStyle = '#e6b455';
  ctx.beginPath(); ctx.arc(px - w * 0.018, ptop - h * 0.048, h * 0.017, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5f7a45';
  ctx.beginPath(); ctx.ellipse(px + w * 0.025, ptop - h * 0.05, h * 0.026, h * 0.014, -0.5, 0, Math.PI * 2); ctx.fill();
  // bendera kecil di puncak
  ctx.fillStyle = '#c93c34';
  ctx.fillRect(px - w * 0.002, ptop - h * 0.1, w * 0.018, h * 0.02);
  ctx.fillStyle = '#f6f2e6';
  ctx.fillRect(px - w * 0.002, ptop - h * 0.09, w * 0.018, h * 0.01);

  // papan hadiah di puncak tiang (digantung, bukan palang)
  for (let i = 0; i < 3; i++) {
    const hx = px - w * 0.03 + i * w * 0.03;
    ctx.strokeStyle = 'rgba(60,46,30,0.75)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(hx, ptop - h * 0.028);
    ctx.lineTo(hx, ptop - h * 0.01);
    ctx.stroke();
    outlined(ctx, () => rr(ctx, hx - w * 0.011, ptop - h * 0.012, w * 0.022, h * 0.03, 2), ['#d9a13b', '#b4503f', '#6f8f52'][i], 1.6);
  }

  // penonton: kelompok kiri (keluarga) dan beberapa di kanan
  const watchers = [
    [0.07, 0.2, 0], [0.115, 0.19, 1], [0.155, 0.15, 2], [0.2, 0.21, 3],
    [0.245, 0.17, 0], [0.29, 0.2, 1], [0.335, 0.14, 2],
    [0.46, 0.18, 3], [0.5, 0.16, 0],
    [0.62, 0.19, 1], [0.665, 0.15, 2],
  ];
  for (const [fx, fs, pal] of watchers) {
    figure(ctx, {
      x: w * fx, y: gY + h * 0.02, s: h * fs,
      skin: ['#d9a273', '#e3b083', '#c99768'][pal],
      hair: '#2a1e18', shirt: ['#c0483c', '#e6b455', '#4a7f8c', '#f0e6cf'][pal],
      pants: '#3a3f48', cap: pal === 0 ? '#2f3c4a' : null,
    });
  }
  // penonton depan (siluet)
  for (let i = 0; i < 5; i++) {
    crowdSilhouette(ctx, { x: w * (0.56 + i * 0.075), y: gY + h * 0.19, s: h * 0.16, color: 'rgba(32,30,40,0.5)' });
  }
  // tali tarik tambang tergeletak di tanah
  ctx.save();
  ctx.strokeStyle = '#d8c08a';
  ctx.lineWidth = Math.max(2.4, h * 0.007);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(w * 0.36, gY + h * 0.15);
  ctx.quadraticCurveTo(w * 0.46, gY + h * 0.12, w * 0.56, gY + h * 0.155);
  ctx.stroke();
  ctx.fillStyle = '#b4503f';
  ctx.beginPath();
  ctx.arc(w * 0.46, gY + h * 0.135, Math.max(2, h * 0.007), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // karung balap di depan kiri (paling dekat kamera)
  for (const [bx, rot, sc] of [[0.1, -0.09, 1], [0.18, 0.06, 0.92], [0.26, -0.03, 0.86]]) {
    ctx.save();
    ctx.translate(w * bx, gY + h * 0.23);
    ctx.rotate(rot);
    const sw = w * 0.05 * sc;
    const sh = h * 0.16 * sc;
    outlined(ctx, () => rr(ctx, -sw / 2, -sh, sw, sh, h * 0.028), '#d8c08a', 2.4, 'rgba(90,70,40,0.55)');
    ink(ctx, 1.8, 'rgba(120,96,60,0.6)');
    ctx.beginPath();
    ctx.moveTo(-sw / 2, -sh * 0.78);
    ctx.lineTo(sw / 2, -sh * 0.78);
    ctx.stroke();
    // ikatan kain di mulut karung
    ctx.strokeStyle = 'rgba(110,88,54,0.85)';
    ctx.lineWidth = Math.max(1.6, sh * 0.03);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-sw * 0.24 + i * sw * 0.24, -sh);
      ctx.lineTo(-sw * 0.3 + i * sw * 0.28, -sh * 0.88);
      ctx.stroke();
    }
    ctx.restore();
  }
  // lingkaran tengah lapangan
  ink(ctx, Math.max(2, h * 0.004), 'rgba(255,255,255,0.35)');
  ctx.beginPath();
  ctx.ellipse(w * 0.42, gY + h * 0.2, w * 0.16, h * 0.05, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function lombaLive(ctx, { w, h, t = 0 }) {
  // bendera merah putih di tali
  ctx.save();
  for (let row = 0; row < 2; row++) {
    const y0 = h * (0.035 + row * 0.045);
    ctx.strokeStyle = 'rgba(60,50,40,0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      const py = y0 + Math.sin(u * Math.PI) * h * 0.04;
      if (i === 0) ctx.moveTo(w * u, py); else ctx.lineTo(w * u, py);
    }
    ctx.stroke();
    for (let i = 1; i < 13; i++) {
      const u = i / 13;
      const fx = w * u;
      const fy = y0 + Math.sin(u * Math.PI) * h * 0.04;
      const flap = Math.sin(t * 3.2 + i * 0.9 + row) * h * 0.005;
      const fw = w * 0.016;
      const fh = h * 0.024;
      ctx.fillStyle = '#c93c34';
      ctx.beginPath();
      ctx.moveTo(fx, fy); ctx.lineTo(fx + fw, fy + flap);
      ctx.lineTo(fx + fw, fy + fh * 0.5 + flap); ctx.lineTo(fx, fy + fh * 0.5);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f6f2e6';
      ctx.beginPath();
      ctx.moveTo(fx, fy + fh * 0.5); ctx.lineTo(fx + fw, fy + fh * 0.5 + flap);
      ctx.lineTo(fx + fw, fy + fh + flap); ctx.lineTo(fx, fy + fh);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
  // debu di lapangan
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const ph = t * 0.45 + i;
    ctx.globalAlpha = 0.06;
    ctx.fillStyle = '#f6e8c4';
    ctx.beginPath();
    ctx.arc(w * (0.26 + i * 0.06), h * 0.9 - Math.sin(ph) * h * 0.02, h * 0.018, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Latar lomba 17-an: gapura, bendera, tiang panjat pinang, penonton. */
export function paintLombaScene(ctx, opts = {}) {
  paintWithLayer(ctx, opts, 'lomba', lombaStatic, lombaLive);
}
