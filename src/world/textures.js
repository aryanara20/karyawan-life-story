/**
 * textures.js — tekstur prosedural (canvas 2D). Semua grayscale agar bisa dipakai
 * ulang sebagai detail map oleh banyak material (hemat memori & draw call).
 * Di lingkungan headless (Node) fungsi ini mengembalikan null — material tetap
 * memakai warna solid sehingga tools/preview.mjs bisa merender scene yang sama.
 */
import * as THREE from '../../vendor/three.module.js';
import { makeRng } from '../core/util.js';

const cache = new Map();
export const HEADLESS = typeof document === 'undefined' || typeof document.createElement !== 'function';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finish(cv, { repeat = [1, 1], srgb = true, wrap = THREE.RepeatWrapping } = {}) {
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = wrap;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 4;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Hitung warna rata-rata sebuah canvas (untuk perkiraan warna texture di mode CPU). */
function averageColor(cv) {
  const ctx = cv.getContext('2d');
  const { data } = ctx.getImageData(0, 0, cv.width, cv.height);
  let r = 0, g = 0, b = 0;
  for (let i = 0; i < data.length; i += 4) { r += data[i]; g += data[i + 1]; b += data[i + 2]; }
  const n = data.length / 4;
  return new THREE.Color().setRGB(r / n / 255, g / n / 255, b / n / 255, THREE.SRGBColorSpace);
}

function build(key, size, draw, opts = {}) {
  if (cache.has(key)) return cache.get(key);
  if (HEADLESS) {
    const out = { map: null, avg: new THREE.Color(1, 1, 1) };
    cache.set(key, out);
    return out;
  }
  const cv = canvas(opts.w || size, opts.h || size);
  const ctx = cv.getContext('2d');
  try {
    draw(ctx, size, cv.width, cv.height);
  } catch (err) {
    // lingkungan canvas terbatas: material tetap berfungsi tanpa detail map
    if (typeof console !== 'undefined') console.warn('[textures] gagal menggambar', key, err.message);
    const out = { map: null, avg: new THREE.Color(1, 1, 1) };
    cache.set(key, out);
    return out;
  }
  const out = { map: finish(cv, opts), avg: averageColor(cv) };
  cache.set(key, out);
  return out;
}

/* ----------------------------------------------------------------------------
 * Noise dasar
 * ------------------------------------------------------------------------- */
function speckle(ctx, size, count, alpha, rMax = 1.6, light = false) {
  const rng = makeRng(size + count);
  for (let i = 0; i < count; i++) {
    const x = rng() * size, y = rng() * size, r = 0.4 + rng() * rMax;
    const v = light ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha * (0.35 + rng() * 0.65)})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
}

function softBlotches(ctx, size, count, alpha, radius, color = 0) {
  const rng = makeRng(size * 3 + count);
  for (let i = 0; i < count; i++) {
    const x = rng() * size, y = rng() * size, r = radius * (0.4 + rng());
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${color},${color},${color},${alpha})`);
    g.addColorStop(1, `rgba(${color},${color},${color},0)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
}

function base(ctx, size, value) {
  ctx.fillStyle = value;
  ctx.fillRect(0, 0, size, size);
}

/* ----------------------------------------------------------------------------
 * Tekstur yang dipakai dunia
 * ------------------------------------------------------------------------- */
export function grainTex() {
  return build('grain', 256, (ctx, s) => {
    base(ctx, s, '#e8e8e8');
    speckle(ctx, s, 2600, 0.16, 1.3);
    speckle(ctx, s, 900, 0.12, 1.1, true);
    softBlotches(ctx, s, 14, 0.05, 46, 0);
  }, { repeat: [3, 3] });
}

export function stuccoTex() {
  return build('stucco', 256, (ctx, s) => {
    base(ctx, s, '#f2f2f2');
    speckle(ctx, s, 5200, 0.1, 1.7);
    speckle(ctx, s, 2600, 0.1, 1.4, true);
    softBlotches(ctx, s, 22, 0.05, 60, 120);
    // retak halus
    const rng = makeRng(91);
    ctx.strokeStyle = 'rgba(120,120,120,0.10)';
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      let x = rng() * s, y = rng() * s;
      ctx.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += rng() * 22 - 11; y += rng() * 26; ctx.lineTo(x, y); }
      ctx.lineWidth = 0.6 + rng();
      ctx.stroke();
    }
  }, { repeat: [2, 2] });
}

export function plankTex() {
  return build('plank', 512, (ctx, s) => {
    base(ctx, s, '#e6e6e6');
    const rng = makeRng(42);
    const pw = s / 8;
    for (let i = 0; i < 8; i++) {
      const shade = 190 + rng() * 55;
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(i * pw + 1, 0, pw - 2, s);
      // garis serat kayu
      for (let g = 0; g < 14; g++) {
        const x = i * pw + 3 + rng() * (pw - 6);
        ctx.strokeStyle = `rgba(90,90,90,${0.05 + rng() * 0.12})`;
        ctx.lineWidth = 0.5 + rng();
        ctx.beginPath();
        ctx.moveTo(x, 0);
        let cx = x;
        for (let y = 0; y < s; y += 32) { cx += rng() * 3 - 1.5; ctx.lineTo(cx, y); }
        ctx.stroke();
      }
      // celah antar papan
      ctx.fillStyle = 'rgba(60,60,60,0.5)';
      ctx.fillRect(i * pw, 0, 1.6, s);
    }
    speckle(ctx, s, 1400, 0.06, 1.2);
  }, { repeat: [2, 2] });
}

export function roofTileTex() {
  return build('roof', 512, (ctx, s) => {
    base(ctx, s, '#ededed');
    const rng = makeRng(7);
    const rows = 7, cols = 12;
    const rh = s / rows, cw = s / cols;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw + (r % 2 ? cw * 0.5 : 0);
        const y = r * rh;
        const shade = 200 + rng() * 45;
        const g = ctx.createLinearGradient(x, y, x, y + rh);
        g.addColorStop(0, `rgb(${shade},${shade},${shade})`);
        g.addColorStop(0.55, `rgb(${shade - 34},${shade - 34},${shade - 34})`);
        g.addColorStop(1, `rgb(${Math.max(0, shade - 70)},${Math.max(0, shade - 70)},${Math.max(0, shade - 70)})`);
        ctx.fillStyle = g;
        ctx.beginPath();
        // genteng melengkung
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + cw * 0.5, y + rh * 1.15, x + cw, y);
        ctx.lineTo(x + cw, y + rh * 0.95);
        ctx.quadraticCurveTo(x + cw * 0.5, y + rh * 2.05, x, y + rh * 0.95);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(70,70,70,0.35)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }, { repeat: [1, 1] });
}

export function pavingTex() {
  return build('paving', 512, (ctx, s) => {
    base(ctx, s, '#c9c9c9');
    const rng = makeRng(11);
    const n = 4, t = s / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const shade = 210 + rng() * 40;
        ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
        ctx.fillRect(i * t + 3, j * t + 3, t - 6, t - 6);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(i * t + 3, j * t + 3, t - 6, 2);
      }
    }
    speckle(ctx, s, 2600, 0.09, 1.4);
    softBlotches(ctx, s, 10, 0.05, 40, 90);
  }, { repeat: [1, 1] });
}

export function asphaltTex() {
  return build('asphalt', 512, (ctx, s) => {
    base(ctx, s, '#d0d0d0');
    speckle(ctx, s, 9000, 0.22, 1.1);
    speckle(ctx, s, 4200, 0.16, 1.0, true);
    const rng = makeRng(5);
    ctx.strokeStyle = 'rgba(80,80,80,0.18)';
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      let x = rng() * s, y = rng() * s;
      ctx.moveTo(x, y);
      for (let k = 0; k < 8; k++) { x += rng() * 60 - 30; y += rng() * 60 - 30; ctx.lineTo(x, y); }
      ctx.lineWidth = 0.8 + rng() * 1.4;
      ctx.stroke();
    }
  }, { repeat: [1, 1] });
}

export function grassDetailTex() {
  return build('grass', 256, (ctx, s) => {
    base(ctx, s, '#e4e4e4');
    speckle(ctx, s, 5000, 0.12, 1.5);
    speckle(ctx, s, 2600, 0.12, 1.2, true);
    const rng = makeRng(17);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    for (let i = 0; i < 700; i++) {
      const x = rng() * s, y = rng() * s;
      ctx.lineWidth = 0.7 + rng() * 0.7;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + rng() * 3 - 1.5, y - 2 - rng() * 4); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(90,90,90,0.16)';
    for (let i = 0; i < 500; i++) {
      const x = rng() * s, y = rng() * s;
      ctx.lineWidth = 0.7 + rng() * 0.6;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + rng() * 3 - 1.5, y - 2 - rng() * 3); ctx.stroke();
    }
  }, { repeat: [1, 1] });
}

export function thatchTex() {
  return build('thatch', 256, (ctx, s) => {
    base(ctx, s, '#dedede');
    const rng = makeRng(23);
    for (let row = 0; row < 16; row++) {
      const y = (row / 16) * s;
      for (let i = 0; i < 40; i++) {
        const x = rng() * s;
        const shade = 170 + rng() * 80;
        ctx.strokeStyle = `rgb(${shade},${shade},${shade})`;
        ctx.lineWidth = 1 + rng() * 1.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + rng() * 4 - 2, y + s / 16 + 2);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(70,70,70,0.22)';
      ctx.fillRect(0, y + s / 16 - 1.5, s, 1.6);
    }
  }, { repeat: [1, 1] });
}

function hexA(hex, a) {
  let h = String(hex).replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export function batikTex(color = '#8a5a34', light = '#e8d3a8') {
  return makeTex('batik', 256, (ctx, S) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, S, S);
    // garis miring halus
    ctx.strokeStyle = hexA(light, 0.05);
    ctx.lineWidth = 1;
    for (let i = -S; i < S * 2; i += 7) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + S, S);
      ctx.stroke();
    }
    // motif ceplok: rosette 4 kelopak dalam belah ketupat
    const cell = S / 4;
    const drawMotif = (cx, cy, t) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t);
      ctx.strokeStyle = hexA(light, 0.55);
      ctx.fillStyle = hexA(light, 0.12);
      ctx.lineWidth = S * 0.012;
      // belah ketupat
      ctx.beginPath();
      ctx.moveTo(0, -cell * 0.46);
      ctx.lineTo(cell * 0.46, 0);
      ctx.lineTo(0, cell * 0.46);
      ctx.lineTo(-cell * 0.46, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 4 kelopak
      for (let k = 0; k < 4; k++) {
        ctx.save();
        ctx.rotate((k / 4) * Math.PI * 2);
        ctx.beginPath();
        ctx.ellipse(0, -cell * 0.17, cell * 0.1, cell * 0.17, 0, 0, Math.PI * 2);
        ctx.fillStyle = hexA(light, 0.32);
        ctx.fill();
        ctx.strokeStyle = hexA(light, 0.7);
        ctx.stroke();
        ctx.restore();
      }
      // titik tengah
      ctx.beginPath();
      ctx.arc(0, 0, cell * 0.055, 0, Math.PI * 2);
      ctx.fillStyle = hexA(light, 0.75);
      ctx.fill();
      ctx.restore();
    };
    for (let gy = 0; gy < 4; gy++) {
      for (let gx = 0; gx < 4; gx++) {
        const ox = (gy % 2) * cell * 0.5;
        drawMotif(gx * cell + ox + cell * 0.25, gy * cell + cell * 0.25, (gx + gy) % 2 ? Math.PI / 4 : 0);
      }
    }
    // titik-titik pengisi
    ctx.fillStyle = hexA(light, 0.3);
    for (let gy = 0; gy < 16; gy++) {
      for (let gx = 0; gx < 16; gx++) {
        ctx.beginPath();
        ctx.arc((gx + 0.5) * (S / 16), (gy + 0.5) * (S / 16), S * 0.004, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, { repeat: [3, 3] });
}

export function awningTex(colorA = '#d8503f', colorB = '#f4e6c9') {
  return build(`awning-${colorA}-${colorB}`, 128, (ctx, s) => {
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? colorB : colorA;
      ctx.fillRect((i / 8) * s, 0, s / 8, s);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(0, 0, s, s * 0.18);
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    ctx.fillRect(0, s * 0.82, s, s * 0.18);
  }, { repeat: [1, 1] });
}

/** Papan nama / spanduk dengan teks (kanvas 4:1, teks diukur otomatis). */
export function signTex(text, opts = {}) {
  const {
    bg = '#2f5d8a', fg = '#fff6e0', accent = '#f2c14e', sub = '',
    font = 'bold', w = 1024, h = 280,
  } = opts;
  const key = `sign|${text}|${bg}|${fg}|${sub}|${w}x${h}`;
  return build(key, Math.max(w, h), (ctx, _s, W, H) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // bingkai aksen
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, W, H * 0.055);
    ctx.fillRect(0, H * 0.945, W, H * 0.055);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = String(text).split('\n');
    const availW = W * 0.9;
    const availH = sub ? H * 0.6 : H * 0.72;
    let size = availH / lines.length;
    ctx.font = `${font} ${size}px "Trebuchet MS", Verdana, sans-serif`;
    // perkecil sampai benar-benar muat (metrik font berbeda tiap platform)
    let widest = 0;
    for (const line of lines) widest = Math.max(widest, ctx.measureText(line).width);
    if (widest > availW) {
      size = size * (availW / widest);
      ctx.font = `${font} ${size}px "Trebuchet MS", Verdana, sans-serif`;
    }
    ctx.fillStyle = fg;
    const totalH = lines.length * size * 1.08;
    const centerY = H / 2 - (sub ? H * 0.05 : 0);
    lines.forEach((line, i) => {
      ctx.fillText(line, W / 2, centerY - totalH / 2 + size * 0.54 + i * size * 1.08);
    });
    if (sub) {
      let ssize = size * 0.34;
      ctx.font = `600 ${ssize}px "Trebuchet MS", Verdana, sans-serif`;
      const m = ctx.measureText(sub);
      if (m.width > availW) {
        ssize *= availW / m.width;
        ctx.font = `600 ${ssize}px "Trebuchet MS", Verdana, sans-serif`;
      }
      ctx.globalAlpha = 0.92;
      ctx.fillText(sub, W / 2, centerY + totalH / 2 + ssize * 0.9);
      ctx.globalAlpha = 1;
    }
  }, { w, h, repeat: [1, 1], wrap: THREE.ClampToEdgeWrapping });
}

/** Bayangan kontak radial (blob) untuk mendaratkan objek. */
export function shadowBlobTex() {
  return build('blob', 128, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.82)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.42)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }, { repeat: [1, 1], wrap: THREE.ClampToEdgeWrapping, srgb: true });
}

export function cloudTex() {
  return build('cloud', 256, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const rng = makeRng(77);
    for (let i = 0; i < 16; i++) {
      const x = s * (0.24 + rng() * 0.52);
      const y = s * (0.42 + rng() * 0.24);
      const r = s * (0.10 + rng() * 0.16);
      const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.7, 'rgba(255,255,255,0.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  }, { repeat: [1, 1], wrap: THREE.ClampToEdgeWrapping });
}

/** Normal map air dari heightmap ripple. */
export function waterNormalTex() {
  return build('waterNormal', 256, (ctx, s) => {
    const rng = makeRng(53);
    const heights = new Float32Array(s * s);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const a = Math.sin((x / s) * Math.PI * 6 + Math.sin((y / s) * Math.PI * 4) * 1.4);
        const b = Math.sin((y / s) * Math.PI * 9 + Math.cos((x / s) * Math.PI * 3) * 1.1);
        heights[y * s + x] = a * 0.5 + b * 0.5 + (rng() - 0.5) * 0.25;
      }
    }
    const img = ctx.createImageData(s, s);
    const strength = 2.2;
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const hL = heights[y * s + ((x - 1 + s) % s)];
        const hR = heights[y * s + ((x + 1) % s)];
        const hD = heights[((y - 1 + s) % s) * s + x];
        const hU = heights[((y + 1) % s) * s + x];
        const nx = (hL - hR) * strength;
        const ny = (hD - hU) * strength;
        const nz = 1;
        const len = Math.hypot(nx, ny, nz);
        const o = (y * s + x) * 4;
        img.data[o] = ((nx / len) * 0.5 + 0.5) * 255;
        img.data[o + 1] = ((ny / len) * 0.5 + 0.5) * 255;
        img.data[o + 2] = ((nz / len) * 0.5 + 0.5) * 255;
        img.data[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, { repeat: [1, 1], srgb: false });
}

export function woodSignTex() { return plankTex(); }

/** Kain/tekstil halus (untuk kasur, karpet, terpal). */
export function fabricTex() {
  return build('fabric', 128, (ctx, s) => {
    base(ctx, s, '#ededed');
    for (let i = 0; i < s; i += 3) {
      ctx.fillStyle = 'rgba(255,255,255,0.20)';
      ctx.fillRect(i, 0, 1, s);
      ctx.fillStyle = 'rgba(90,90,90,0.12)';
      ctx.fillRect(0, i, s, 1);
    }
    speckle(ctx, s, 900, 0.08, 1);
  }, { repeat: [3, 3] });
}

export function leafTex() {
  return build('leaf', 128, (ctx, s) => {
    base(ctx, s, '#e9e9e9');
    const rng = makeRng(29);
    for (let i = 0; i < 26; i++) {
      const x = rng() * s, y = rng() * s;
      ctx.strokeStyle = `rgba(90,90,90,${0.1 + rng() * 0.18})`;
      ctx.lineWidth = 1 + rng();
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + rng() * 20 - 10, y + rng() * 20 - 10, x + rng() * 30 - 15, y + rng() * 30 - 15);
      ctx.stroke();
    }
  }, { repeat: [2, 2] });
}
