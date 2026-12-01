/**
 * minimap.js — peta kota Saranjana digambar langsung dari data tata letak.
 *
 * Dipakai dua tempat:
 *   1. mini-map kecil di HUD (ikut pemain, utara selalu di atas)
 *   2. panel "Peta" ukuran penuh (seluruh kota + pin tempat + jarak)
 *
 * Hanya butuh Canvas 2D — tetap bisa dipakai walau WebGL tidak tersedia.
 * Skala gambar: 1 meter dunia = `scale` piksel layar. +X = timur (kanan),
 * +Z = selatan (bawah), jadi utara selalu di atas layar.
 */
import { MAP, PLACES } from '../world/mapData.js';

const F = MAP.footprints;

/** Warna tapak bangunan menurut jenis tempatnya. */
const KIND_FILL = {
  home: '#d9b98c', work: '#a9c0d1', food: '#e8b48c', shop: '#ddc072',
  social: '#a6cfa0', nature: '#9ecb96', worship: '#b9c9b2', health: '#b9c2d8',
  school: '#cdb2d2', generic: '#c9bda9',
};
const KIND_EDGE = {
  home: '#a98450', work: '#6b879c', food: '#b9714a', shop: '#a8883a',
  social: '#6d9a63', nature: '#6f9a63', worship: '#7f9480', health: '#7d89a8',
  school: '#96749e', generic: '#8d8271',
};

/** Peta id tapak bangunan → id tempat (untuk warna & label). */
const FOOT_TO_PLACE = {
  kos: 'kos', kontrakan: 'kontrakan', warung: 'warung', minimarket: 'minimarket',
  kantor: 'kantor', gudang: 'gudang', pasar: 'pasar', sekolah: 'sekolah',
  masjid: 'masjid', klinik: 'klinik', rumahwargaA: 'rumahwarga', rumahwargaB: 'rumahwarga',
  rs: 'rs',
};

/** Geseran label supaya tidak menabrak jalan/sungai. */
const LABEL_SHIFT = {
  sungai: { dx: -22 },
  rs: { below: true },
};

const PLACE_BY_ID = Object.fromEntries(PLACES.map((p) => [p.id, p]));

/** Batas gambar peta (meter) — dilebihkan sedikit supaya gedung terluar utuh. */
export const PLOT = { minX: -39, maxX: 39, minZ: -35, maxZ: 41 };

/** Nama pendek supaya label peta tidak bertumpuk. */
const SHORT_NAME = {
  kos: 'Kos', kantor: 'Kantor', gudang: 'Gudang', warung: 'Warung',
  pasar: 'Pasar', alun: 'Alun-alun', taman: 'Taman', masjid: 'Masjid',
  klinik: 'Klinik', sekolah: 'Sekolah', minimarket: 'Minimarket',
  kontrakan: 'Kontrakan', rs: 'RS', sungai: 'Sungai', sawah: 'Sawah',
  rumahwarga: 'Rumah Warga',
};

const rect = (ctx, x0, z0, x1, z1, fill, stroke, lw = 1) => {
  ctx.beginPath();
  ctx.rect(x0, z0, x1 - x0, z1 - z0);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
};

/**
 * Gambar seluruh kota.
 * @param {CanvasRenderingContext2D} ctx konteks 2D
 * @param {object} o { width, height, scale, cx, cz, player, npcs, labels, pins, theme }
 */
export function drawCityMap(ctx, o) {
  const { width, height, scale } = o;
  const cx = o.cx ?? 0;
  const cz = o.cz ?? 0;
  const night = o.theme === 'night';
  const X = (x) => (x - cx) * scale + width / 2;
  const Z = (z) => (z - cz) * scale + height / 2;
  const S = (m) => m * scale;

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // latar (tanah)
  ctx.fillStyle = night ? '#2c3446' : '#cfe0b8';
  ctx.fillRect(0, 0, width, height);

  const b = PLOT;
  // pulau
  rect(ctx, X(b.minX), Z(b.minZ), X(b.maxX), Z(b.maxZ),
    night ? '#3b4a3f' : '#b9d49b', night ? '#26303a' : '#93b27b', Math.max(1, S(0.35)));

  // sawah (utara) dengan baris padi
  rect(ctx, X(MAP.sawah.x0), Z(MAP.sawah.z0), X(MAP.sawah.x1), Z(MAP.sawah.z1),
    night ? '#4a5340' : '#d3e19c');
  ctx.strokeStyle = night ? 'rgba(0,0,0,.18)' : 'rgba(120,150,70,.28)';
  ctx.lineWidth = 0.6;
  for (let z = MAP.sawah.z0 + 1.5; z < MAP.sawah.z1; z += 2.6) {
    ctx.beginPath();
    ctx.moveTo(X(MAP.sawah.x0 + 1), Z(z));
    ctx.lineTo(X(MAP.sawah.x1 - 1), Z(z));
    ctx.stroke();
  }

  // taman & kolam
  rect(ctx, X(MAP.park.x - MAP.park.w / 2), Z(MAP.park.z - MAP.park.d / 2),
    X(MAP.park.x + MAP.park.w / 2), Z(MAP.park.z + MAP.park.d / 2),
    night ? '#41533c' : '#a9d18a', night ? '#34432f' : '#8cb876', Math.max(1, S(0.2)));
  ctx.beginPath();
  ctx.arc(X(MAP.pond.x), Z(MAP.pond.z), S(MAP.pond.r), 0, Math.PI * 2);
  ctx.fillStyle = night ? '#2d4a5c' : '#8ec8db';
  ctx.fill();

  // alun-alun
  rect(ctx, X(MAP.plaza.x - MAP.plaza.w / 2), Z(MAP.plaza.z - MAP.plaza.d / 2),
    X(MAP.plaza.x + MAP.plaza.w / 2), Z(MAP.plaza.z + MAP.plaza.d / 2),
    night ? '#5b5544' : '#e3d3ab', night ? '#3d382d' : '#c3ad80', 1);

  // sungai + jembatan
  rect(ctx, X(b.minX), Z(MAP.river.z0), X(b.maxX), Z(MAP.river.z1),
    night ? '#2b4459' : '#8fc9dd');
  ctx.strokeStyle = night ? '#223a4c' : '#6fabc0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(X(b.minX), Z((MAP.river.z0 + MAP.river.z1) / 2));
  ctx.lineTo(X(b.maxX), Z((MAP.river.z0 + MAP.river.z1) / 2));
  ctx.stroke();
  rect(ctx, X(MAP.bridge.x - MAP.bridge.w / 2), Z(MAP.river.z0),
    X(MAP.bridge.x + MAP.bridge.w / 2), Z(MAP.river.z1),
    night ? '#5a4a38' : '#c8a877', night ? '#3d3226' : '#9a7b52', 1);

  // trotoar
  rect(ctx, X(MAP.roadMain.x0), Z(MAP.sidewalkN.z - MAP.sidewalkN.half),
    X(MAP.roadMain.x1), Z(MAP.sidewalkN.z + MAP.sidewalkN.half),
    night ? '#4a4f57' : '#e6dcc6');
  rect(ctx, X(MAP.roadMain.x0), Z(MAP.sidewalkS.z - MAP.sidewalkS.half),
    X(MAP.roadMain.x1), Z(MAP.sidewalkS.z + MAP.sidewalkS.half),
    night ? '#4a4f57' : '#e6dcc6');

  // jalan utama (barat–timur) + jalan utara–selatan
  const roadFill = night ? '#3a4048' : '#a9a6a0';
  rect(ctx, X(MAP.roadMain.x0), Z(MAP.roadMain.z - MAP.roadMain.half),
    X(MAP.roadMain.x1), Z(MAP.roadMain.z + MAP.roadMain.half), roadFill);
  rect(ctx, X(MAP.roadNS.x - MAP.roadNS.half), Z(MAP.roadNS.z0),
    X(MAP.roadNS.x + MAP.roadNS.half), Z(MAP.roadNS.z1), roadFill);

  // marka tengah
  ctx.strokeStyle = night ? 'rgba(240,236,220,.5)' : 'rgba(255,252,240,.85)';
  ctx.lineWidth = Math.max(1, S(0.22));
  ctx.setLineDash([S(1.8), S(1.6)]);
  ctx.beginPath();
  ctx.moveTo(X(MAP.roadMain.x0), Z(MAP.roadMain.z));
  ctx.lineTo(X(MAP.roadMain.x1), Z(MAP.roadMain.z));
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(X(MAP.roadNS.x), Z(MAP.roadNS.z0));
  ctx.lineTo(X(MAP.roadNS.x), Z(MAP.roadNS.z1));
  ctx.stroke();
  ctx.setLineDash([]);

  // zebra cross (posisi sama dengan terrain.js: x = -6 dan 12,5)
  ctx.fillStyle = night ? 'rgba(240,236,220,.42)' : 'rgba(255,252,240,.8)';
  for (const cx0 of [-6, 12.5]) {
    for (let i = 0; i < 7; i++) {
      const z0 = MAP.roadMain.z - MAP.roadMain.half + 0.65 + i * 1.05;
      ctx.fillRect(X(cx0 - 1.3), Z(z0), S(2.6), S(0.5));
    }
  }

  // tapak bangunan
  for (const [key, fp] of Object.entries(F)) {
    const pid = FOOT_TO_PLACE[key];
    const kind = PLACE_BY_ID[pid]?.kind || 'generic';
    const x0 = X(fp.x - fp.w / 2), x1 = X(fp.x + fp.w / 2);
    const z0 = Z(fp.z - fp.d / 2), z1 = Z(fp.z + fp.d / 2);
    rect(ctx, x0, z0, x1, z1, night ? shade(KIND_FILL[kind], 0.42) : KIND_FILL[kind],
      night ? shade(KIND_EDGE[kind], 0.5) : KIND_EDGE[kind], Math.max(1, S(0.12)));
    // garis atap sederhana supaya terbaca sebagai bangunan
    ctx.beginPath();
    ctx.moveTo(x0, (z0 + z1) / 2);
    ctx.lineTo((x0 + x1) / 2, z0 + (z1 - z0) * 0.22);
    ctx.lineTo(x1, (z0 + z1) / 2);
    ctx.strokeStyle = night ? 'rgba(0,0,0,.25)' : 'rgba(90,70,45,.28)';
    ctx.lineWidth = Math.max(0.8, S(0.08));
    ctx.stroke();
  }

  // pin tempat + label
  if (o.labels) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of PLACES) {
      const sh = LABEL_SHIFT[p.id] || {};
      const px = X(p.x + (sh.dx || 0));
      const fp2 = F[p.id];
      const pz = fp2 ? (sh.below ? Z(p.z + fp2.d / 2) + 9 : Z(p.z - fp2.d / 2) - 9) : Z(p.z);
      const text = SHORT_NAME[p.id] || p.name;
      ctx.font = `600 ${Math.max(9, Math.min(12, scale * 3.1))}px system-ui, sans-serif`;
      const tw = ctx.measureText(text).width;
      ctx.fillStyle = night ? 'rgba(20,26,36,.78)' : 'rgba(250,244,232,.9)';
      roundRect(ctx, px - tw / 2 - 4, pz - 7, tw + 8, 14, 4);
      ctx.fill();
      ctx.fillStyle = night ? '#e8eef6' : '#3b2f24';
      ctx.fillText(text, px, pz + 0.5);
    }
  }

  // titik NPC (hanya yang aktif)
  if (o.npcs && o.npcs.length) {
    for (const n of o.npcs) {
      ctx.beginPath();
      ctx.arc(X(n.x), Z(n.z), Math.max(1.6, S(0.5)), 0, Math.PI * 2);
      ctx.fillStyle = n.candidate ? '#d86f8a' : '#b4552f';
      ctx.fill();
      ctx.lineWidth = Math.max(0.8, S(0.14));
      ctx.strokeStyle = night ? 'rgba(15,20,28,.8)' : 'rgba(255,252,244,.9)';
      ctx.stroke();
    }
  }

  // kendaraan (opsional, titik kecil)
  if (o.vehicles && o.vehicles.length) {
    ctx.fillStyle = night ? '#dfe6ee' : '#4a4f57';
    for (const v of o.vehicles) {
      ctx.fillRect(X(v.x) - S(0.5), Z(v.z) - S(0.9), S(1), S(1.8));
    }
  }

  // skala & kompas (hanya di peta besar)
  if (o.labels) {
    const bx = 16;
    const by = height - 16;
    const barLen = S(10);
    ctx.strokeStyle = night ? 'rgba(232,238,246,.85)' : 'rgba(59,47,36,.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + barLen, by);
    ctx.moveTo(bx, by - 4);
    ctx.lineTo(bx, by + 4);
    ctx.moveTo(bx + barLen, by - 4);
    ctx.lineTo(bx + barLen, by + 4);
    ctx.stroke();
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = night ? '#e8eef6' : '#3b2f24';
    ctx.fillText('10 m', bx + barLen / 2, by - 8);
  }

  // pemain: segitiga menghadap arah jalan
  if (o.player) {
    const px = X(o.player.x);
    const pz = Z(o.player.z);
    const f = o.player.facing ?? 0;
    const dx = Math.sin(f);
    const dz = Math.cos(f);
    const r = Math.max(5, S(1.5));
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(Math.atan2(dx, -dz));
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.72, r * 0.78);
    ctx.lineTo(0, r * 0.42);
    ctx.lineTo(-r * 0.72, r * 0.78);
    ctx.closePath();
    ctx.fillStyle = '#2f6f66';
    ctx.fill();
    ctx.lineWidth = Math.max(1, S(0.16));
    ctx.strokeStyle = '#fff7e6';
    ctx.stroke();
    ctx.restore();
    // lingkaran pandang
    ctx.beginPath();
    ctx.arc(px, pz, Math.max(9, S(3.2)), 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(47,111,102,.42)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

/** Hitung skala agar seluruh kota masuk ke kotak w×h. */
export function fitScale(width, height) {
  const b = PLOT;
  return Math.min(width / (b.maxX - b.minX + 4), height / (b.maxZ - b.minZ + 4));
}

/** Jarak & arah (mata angin bahasa Indonesia) dari pemain ke sebuah tempat. */
export function bearing(player, place) {
  const dx = place.x - player.x;
  const dz = place.z - player.z;
  const dist = Math.hypot(dx, dz);
  // utara = -Z, timur = +X
  const deg = (Math.atan2(dx, -dz) * 180) / Math.PI;
  const dirs = ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'];
  const idx = Math.round(((deg + 360) % 360) / 45) % 8;
  return { dist, dir: dirs[idx] };
}

/** Tempat terdekat dari posisi pemain. */
export function nearestPlace(player) {
  let best = null;
  let bestD = Infinity;
  for (const p of PLACES) {
    const d = Math.hypot(p.x - player.x, p.z - player.z);
    if (d < bestD) { bestD = d; best = p; }
  }
  return { place: best, dist: bestD };
}

/* ------------------------------- utilitas ------------------------------- */

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * k);
  const g = Math.round(((n >> 8) & 255) * k);
  const b = Math.round((n & 255) * k);
  return `rgb(${r},${g},${b})`;
}

/**
 * Mini-map HUD: kanvas kecil yang mengikuti pemain.
 * Ukuran CSS tetap; resolusi mengikuti devicePixelRatio.
 */
export class MiniMap {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.size = opts.size ?? 148;
    this.span = opts.span ?? 46;      // lebar pandang dalam meter
    this.ctx = null;
    this.t = 0;
    this.last = { x: NaN, z: NaN };
    this.ready = false;
    if (!canvas || !canvas.getContext) return;
    try { this.ctx = canvas.getContext('2d'); } catch (e) { this.ctx = null; }
    if (this.ctx) {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(this.size * dpr);
      canvas.height = Math.round(this.size * dpr);
      canvas.style.width = this.size + 'px';
      canvas.style.height = this.size + 'px';
      this.dpr = dpr;
      this.ctx.scale(dpr, dpr);
      this.ready = true;
    }
  }

  /** Gambar ulang (maksimal ±12 fps, atau saat pemain berpindah cukup jauh). */
  draw(dt, data) {
    if (!this.ready) return;
    this.t += dt;
    const p = data.player;
    const moved = Math.hypot(p.x - this.last.x, p.z - this.last.z);
    if (this.t < 0.08 && moved < 0.6) return;
    this.t = 0;
    this.last = { x: p.x, z: p.z };
    const scale = this.size / this.span;
    drawCityMap(this.ctx, {
      width: this.size,
      height: this.size,
      scale,
      cx: p.x,
      cz: p.z,
      player: p,
      npcs: data.npcs,
      vehicles: data.vehicles,
      theme: data.night ? 'night' : 'day',
      labels: false,
    });
    this.drawCompass();
  }

  drawCompass() {
    const ctx = this.ctx;
    const s = this.size;
    ctx.save();
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(250,244,232,.85)';
    ctx.beginPath();
    ctx.arc(s - 14, 14, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b2118';
    ctx.fillText('U', s - 14, 14.5);
    ctx.restore();
  }
}
