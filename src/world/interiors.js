/**
 * interiors.js — isi dalam bangunan, dibangun di studio terpisah dari kota.
 *
 * Kota tetap dibangun penuh (dinding + atap tertutup), tidak ada geometri yang
 * dipotong. Saat pemain memilih "Masuk", kamera pindah ke ruangan yang dibangun
 * di area studio (bukan di dalam kota), jadi pandangan tidak tembus pohon/jalan.
 *
 * Dua kelompok:
 *   1. INTERIOR_PLACES (z ≈ 220) — 10 tempat yang hanya dilihat dari dekat:
 *      warung, minimarket, pasar, klinik, masjid, sekolah, gudang, kontrakan,
 *      rumah Pak RT, rumah sakit. Kamera close-up + bilah aksi.
 *   2. ENTERABLE (z ≈ 324) — kamar kos dan kantor: pemain benar-benar masuk,
 *      berjalan di dalamnya, dan hotspot (kasur, meja, mesin absen, …) ada di
 *      dalam ruangan. Tabrakan perabot disediakan per ruangan (`room.world`).
 */
import * as THREE from '../../vendor/three.module.js';
import { M } from './materials.js';
import { roundedBox } from './geometry.js';

/** Bangunan yang punya tampilan dalam. */
export const INTERIOR_PLACES = {
  warung: { name: 'Warung Selly', sub: 'Masakan rumahan · buka 06.00–21.00', icon: '🍜', theme: 'warung', camDist: 15, camPitch: 40 },
  minimarket: { name: 'Minimarket', sub: 'Saranjana Mart · buka 24 jam', icon: '🏪', theme: 'minimarket', camDist: 16, camPitch: 40 },
  pasar: { name: 'Pasar Saranjana', sub: 'Sayur, buah, dan sembako', icon: '🧺', theme: 'pasar', camDist: 18, camPitch: 40 },
  klinik: { name: 'Klinik Sehat', sub: 'Buka 08.00–20.00', icon: '🩺', theme: 'klinik', camDist: 15, camPitch: 40 },
  masjid: { name: 'Masjid Al-Ikhlas', sub: 'Tempat ibadah warga', icon: '🕌', theme: 'masjid', camDist: 16, camPitch: 40 },
  sekolah: { name: 'SD Saranjana', sub: 'Sekolah dasar negeri', icon: '🏫', theme: 'sekolah', camDist: 17, camPitch: 40 },
  gudang: { name: 'Gudang Logistik', sub: 'PT. Maju Mundur Aman Sentosa', icon: '📦', theme: 'gudang', camDist: 17, camPitch: 40 },
  kontrakan: { name: 'Kontrakan', sub: 'Tiga pintu, satu halaman', icon: '🏠', theme: 'rumah', camDist: 15, camPitch: 40 },
  rumahwarga: { name: 'Rumah Pak RT', sub: 'Ruang tamu sederhana', icon: '🏡', theme: 'rumah', camDist: 15, camPitch: 40 },
  rs: { name: 'Rumah Sakit', sub: 'Ruang periksa & rawat inap', icon: '🏥', theme: 'klinik', camDist: 16, camPitch: 40 },
};

/**
 * Dua tempat yang benar-benar bisa dimasuki pemain: kamar kos dan kantor.
 * Berbeda dari INTERIOR_PLACES (yang hanya close-up kamera), ruangan di sini
 * punya lantai+dinding sendiri, pemain berjalan di dalamnya, dan hotspot
 * (kasur, meja, mesin absen, …) berada di dalam ruangan — bukan di kota.
 *
 * `door` = titik kembali di kota saat pemain keluar.
 * `solid` = kotak tabrakan perabot, koordinat lokal ruangan.
 */
const ENTERABLE = {
  kos: {
    name: 'Kamar Kos', sub: 'Kamar 3×4 · kasur, meja, lemari', icon: '🛏️',
    theme: 'kamar', camDist: 10.5, camPitch: 37, camYaw: 0.13,
    spawn: { x: 0.1, z: 1.35 }, door: { x: -30, z: 21.9 },
    solid: [
      { x: -1.6, z: -1.1, w: 1.2, d: 2.1 },
      { x: 1.5, z: -1.55, w: 1.35, d: 0.66 },
      { x: 2.15, z: 0.75, w: 1.05, d: 0.6 },
    ],
    hotspots: [
      { id: 'kos_bed', x: -1.6, z: -0.9, radius: 1.6, label: 'Kasur Kos', icon: '🛏️', actions: ['tidur'] },
      { id: 'kos_study', x: 1.5, z: -1.0, radius: 1.5, label: 'Meja Kos', icon: '📖', actions: ['belajar'] },
      { id: 'kos_out', x: 0.1, z: 2.15, radius: 1.3, label: 'Pintu Kamar', icon: '🚪', actions: ['keluar'] },
      { id: 'kos_family', x: -2.2, z: 1.5, radius: 1.4, label: 'Pulang ke Rumah', icon: '🏡', actions: ['rumah'] },
    ],
  },
  kantor: {
    name: 'Kantor PT. Maju Mundur', sub: 'Ruang kerja · absen, meja, pantry', icon: '🏢',
    theme: 'ruangKantor', camDist: 15.5, camPitch: 38, camYaw: 0.1,
    spawn: { x: -1.4, z: 1.7 }, door: { x: 20.5, z: -0.6 },
    solid: [
      { x: -2.2, z: -1.2, w: 1.75, d: 0.9 },
      { x: 0.4, z: -1.2, w: 1.75, d: 0.9 },
      { x: 2.6, z: -2.1, w: 2.3, d: 1.1 },
      { x: 3.5, z: 1.0, w: 1.5, d: 0.85 },
      { x: -3.6, z: 1.3, w: 0.62, d: 0.5 },
    ],
    hotspots: [
      { id: 'kantor_absen', x: -3.6, z: 1.9, radius: 1.5, label: 'Mesin Absen', icon: '🕒', actions: ['absen'] },
      { id: 'kantor_desk', x: -2.2, z: 0.1, radius: 1.6, label: 'Meja Kerja MC', icon: '💻', actions: ['kerja'] },
      { id: 'kantor_boss', x: 2.6, z: -1.0, radius: 1.7, label: 'Ruang Zukerbek', icon: '👔', actions: ['lapor'] },
      { id: 'kantor_pantry', x: 3.5, z: 1.9, radius: 1.5, label: 'Pantry', icon: '☕', actions: ['ngopi'] },
      { id: 'kantor_out', x: -3.6, z: 2.6, radius: 1.3, label: 'Pintu Kantor', icon: '🚪', actions: ['keluar'] },
    ],
  },
};

export const ENTERABLE_ROOMS = ENTERABLE;

const SIZE = {
  warung: { w: 9, d: 7, h: 3.0 },
  minimarket: { w: 10, d: 8, h: 3.4 },
  pasar: { w: 12, d: 9, h: 3.6 },
  klinik: { w: 9, d: 7.5, h: 3.2 },
  masjid: { w: 10, d: 9, h: 3.8 },
  sekolah: { w: 11, d: 8, h: 3.3 },
  gudang: { w: 11, d: 8.5, h: 4.2 },
  rumah: { w: 9, d: 7, h: 3.0 },
  kamar: { w: 5.2, d: 4.4, h: 3.0 },
  ruangKantor: { w: 8.6, d: 6.4, h: 3.2 },
};

const STUDIO = { z: 220, gapX: 28, gapZ: 26, perRow: 3 };

/* ----------------------------- alat bantu ----------------------------- */

function mk(geo, mat, x, y, z, ry = 0, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}
const bx = (g, w, h, d, mat, x, y, z, ry = 0) => g.add(mk(roundedBox(w, h, d, 0.035, 2), mat, x, y, z, ry));
const cyl = (g, rt, rb, h, seg, mat, x, y, z, ry = 0) => g.add(mk(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, ry));
const ball = (g, r, mat, x, y, z) => g.add(mk(new THREE.SphereGeometry(r, 10, 8), mat, x, y, z));

/** Kerangka ruangan: lantai, tiga dinding, balok depan (sisi +z terbuka). */
function shell(g, s, opts = {}) {
  const { w, d, h } = s;
  const wall = opts.wall || M.plaster();
  const floorMat = opts.floor || M.plaza();
  // lantai + teras kecil di depan
  bx(g, w, 0.22, d, floorMat, 0, -0.11, 0);
  bx(g, w + 1.2, 0.18, 1.8, M.concrete(), 0, -0.13, d / 2 + 0.9);
  // dinding belakang & samping
  bx(g, w, h, 0.22, wall, 0, h / 2, -d / 2 + 0.11);
  bx(g, 0.22, h, d, wall, -w / 2 + 0.11, h / 2, 0);
  bx(g, 0.22, h, d, wall, w / 2 - 0.11, h / 2, 0);
  // tiang & balok depan
  bx(g, 0.32, h, 0.32, wall, -w / 2 + 0.2, h / 2, d / 2 - 0.2);
  bx(g, 0.32, h, 0.32, wall, w / 2 - 0.2, h / 2, d / 2 - 0.2);
  // trim tipis di atas tiang, tidak menutup pandangan kamera close-up
  bx(g, 0.34, 0.14, 0.34, wall, -w / 2 + 0.2, h + 0.05, d / 2 - 0.2);
  bx(g, 0.34, 0.14, 0.34, wall, w / 2 - 0.2, h + 0.05, d / 2 - 0.2);
  // plint
  bx(g, w - 0.3, 0.18, 0.06, M.woodDark(), 0, 0.09, -d / 2 + 0.24);
  // lampu gantung (boleh dimatikan untuk ruangan yang bisa dimasuki)
  if (opts.lamps !== false) {
    for (const lx of [-w * 0.26, w * 0.26]) {
      cyl(g, 0.02, 0.02, 0.5, 4, M.metalDark(), lx, h - 0.25, 0);
      ball(g, 0.11, M.glassWarm(), lx, h - 0.55, 0);
    }
  }
}

const table = (g, x, z, r = 0.46, mat = M.woodLight()) => {
  cyl(g, r, r, 0.07, 14, mat, x, 0.74, z);
  cyl(g, 0.06, 0.08, 0.7, 6, M.metalDark(), x, 0.37, z);
};
const stool = (g, x, z, mat = M.fabricRed()) => {
  cyl(g, 0.17, 0.16, 0.06, 10, mat, x, 0.46, z);
  cyl(g, 0.11, 0.13, 0.44, 8, M.woodDark(), x, 0.23, z);
};
const chair = (g, x, z, ry = 0, mat = M.accentBlue()) => {
  bx(g, 0.48, 0.07, 0.48, mat, x, 0.46, z, ry);
  bx(g, 0.48, 0.5, 0.07, mat, x - Math.sin(ry) * 0.22, 0.72, z - Math.cos(ry) * 0.22, ry);
  for (const [dx, dz] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) {
    bx(g, 0.05, 0.44, 0.05, M.metalDark(), x + dx, 0.22, z + dz, ry);
  }
};
const shelfUnit = (g, x, z, wide, rows, mat = M.metal()) => {
  bx(g, wide, 0.08, 0.42, mat, x, 0.06, z);
  for (let i = 1; i <= rows; i++) bx(g, wide, 0.06, 0.42, mat, x, 0.28 + (i - 1) * 0.42, z);
  for (const sx of [-wide / 2 + 0.03, wide / 2 - 0.03]) bx(g, 0.06, 0.3 + rows * 0.42, 0.42, mat, x + sx, (0.3 + rows * 0.42) / 2, z);
};

/* ------------------------------- tema ------------------------------- */

const THEMES = {
  /* Warung makan: konter kaca, rak piring, kompor, meja kayu. */
  warung(g, s) {
    const { w, d } = s;
    // konter + etalase
    bx(g, w * 0.5, 1.0, 0.8, M.wood(), -w * 0.18, 0.5, -1.5);
    bx(g, w * 0.52, 0.08, 0.94, M.woodLight(), -w * 0.18, 1.04, -1.5);
    bx(g, 1.5, 0.45, 0.5, M.glassWarm(), -w * 0.26, 1.3, -1.6);
    for (let i = 0; i < 4; i++) ball(g, 0.1, [M.orange(), M.produce(), M.red(), M.accent()][i], -w * 0.26 - 0.45 + i * 0.3, 1.16, -1.6);
    // rak piring di dinding belakang
    shelfUnit(g, w * 0.26, -d / 2 + 0.42, 2.0, 2, M.woodLight());
    for (let i = 0; i < 5; i++) {
      cyl(g, 0.1, 0.09, 0.03, 8, M.white(), w * 0.26 - 0.7 + i * 0.34, 0.32, -d / 2 + 0.42);
      cyl(g, 0.09, 0.08, 0.03, 8, M.white(), w * 0.26 - 0.7 + i * 0.34, 0.74, -d / 2 + 0.42);
    }
    // kompor + tabung gas
    bx(g, 0.8, 0.7, 0.7, M.metalDark(), w * 0.3, 0.35, -0.9);
    cyl(g, 0.24, 0.2, 0.14, 12, M.black(), w * 0.3, 0.77, -0.9);
    cyl(g, 0.17, 0.17, 0.5, 12, M.accentRed(), w * 0.4, 0.25, -1.6);
    // menu board
    bx(g, 1.16, 0.86, 0.05, M.woodDark(), -w * 0.05, 2.2, -d / 2 + 0.24);
    bx(g, 1.06, 0.76, 0.05, M.black(), -w * 0.05, 2.2, -d / 2 + 0.27);
    for (let i = 0; i < 4; i++) {
      bx(g, 0.62 - i * 0.06, 0.035, 0.02, M.white(), -w * 0.05 - 0.1, 2.47 - i * 0.16, -d / 2 + 0.3);
    }
    // meja & kursi
    for (const [tx, tz] of [[-w * 0.26, 1.1], [w * 0.06, 1.3], [w * 0.3, 0.9]]) {
      table(g, tx, tz);
      stool(g, tx, tz + 0.78);
      stool(g, tx, tz - 0.78);
    }
    // kulkas minuman
    bx(g, 0.9, 1.7, 0.7, M.white(), w * 0.38, 0.85, 1.9);
    bx(g, 0.8, 1.0, 0.06, M.glass(), w * 0.38, 1.1, 2.26);
    // tikar & pot
    bx(g, 2.0, 0.02, 1.4, M.fabricGreen(), -w * 0.3, 0.03, 2.0);
    cyl(g, 0.2, 0.16, 0.3, 10, M.terracotta(), w * 0.42, 0.15, -d / 2 + 0.5);
  },

  /* Minimarket: deretan rak gondola + kasir. */
  minimarket(g, s) {
    const { w, d } = s;
    const cols = [M.accentRed(), M.accent(), M.produce(), M.accentBlue(), M.orange()];
    // dua gondola: papan rak di 0,28 / 0,70 / 1,12 — barang duduk tepat di atas papan
    const rowsY = [0.28, 0.70, 1.12];
    for (let r = 0; r < 2; r++) {
      const rz = -1.5 + r * 2.4;
      shelfUnit(g, -w * 0.12, rz, 4.0, 3);
      rowsY.forEach((sy, li) => {
        for (let i = 0; i < 5; i++) {
          const x = -w * 0.12 - 1.5 + i * 0.75;
          const h = 0.22 + ((i + li + r) % 3) * 0.05;
          bx(g, 0.26, h, 0.3, cols[(i + li + r) % cols.length], x, sy + 0.03 + h / 2, rz);
        }
      });
      // label harga di papan depan
      bx(g, 3.6, 0.14, 0.02, M.white(), -w * 0.12, 0.95, rz + 0.22);
    }
    // kasir: konter kayu + mesin kasir + kursi
    bx(g, 2.6, 1.0, 0.8, M.woodLight(), w * 0.2, 0.5, 1.7);
    bx(g, 2.7, 0.1, 0.92, M.wood(), w * 0.2, 1.04, 1.7);
    bx(g, 0.46, 0.26, 0.34, M.metalDark(), w * 0.2 + 0.8, 1.2, 1.7);
    bx(g, 0.04, 0.04, 0.3, M.white(), w * 0.2 + 0.62, 1.26, 1.7);
    chair(g, w * 0.2, 2.35, Math.PI, M.accentBlue());
    // kulkas minuman di dinding belakang
    bx(g, 2.4, 2.0, 0.72, M.white(), -w * 0.3, 1.0, -d / 2 + 0.58);
    for (let i = 0; i < 4; i++) {
      bx(g, 0.44, 0.62, 0.04, M.glassWarm(), -w * 0.3 - 0.84 + i * 0.56, 1.42, -d / 2 + 0.95);
      for (let j = 0; j < 2; j++) bx(g, 0.12, 0.2, 0.1, cols[(i + j) % cols.length], -w * 0.3 - 0.84 + i * 0.56, 1.28 + j * 0.34, -d / 2 + 1.0);
    }
    // tumpukan keranjang belanja di samping pintu
    for (let i = 0; i < 3; i++) bx(g, 0.46, 0.26, 0.34, M.accentBlue(), w * 0.34, 0.15 + i * 0.28, 2.6);
    // spanduk promo
    bx(g, 2.6, 0.62, 0.05, M.accentRed(), 0, 2.55, -d / 2 + 0.15);
    bx(g, 2.3, 0.05, 0.02, M.white(), 0, 2.55, -d / 2 + 0.19);
  },

  /* Pasar: tiga los dengan hasil bumi. */
  pasar(g, s) {
    const { w, d } = s;
    const canopy = [M.tarpaulin(), M.awningBlue(), M.awningGreen()];
    for (let i = 0; i < 3; i++) {
      const sx = -w * 0.28 + i * (w * 0.28);
      // meja los
      bx(g, 2.6, 0.06, 1.2, M.woodLight(), sx, 0.9, -0.4);
      for (const [dx, dz] of [[-1.15, -0.45], [1.15, -0.45], [-1.15, 0.45], [1.15, 0.45]]) {
        bx(g, 0.08, 0.9, 0.08, M.woodDark(), sx + dx, 0.45, -0.4 + dz);
      }
      // kanopi miring
      const cn = mk(roundedBox(3.0, 0.06, 1.8, 0.03, 2), canopy[i], sx, 1.9, -0.4, 0);
      cn.rotation.z = 0.06;
      g.add(cn);
      for (const dx of [-1.3, 1.3]) bx(g, 0.07, 1.0, 0.07, M.woodDark(), sx + dx, 1.4, -0.4);
      // hasil bumi
      for (let k = 0; k < 5; k++) {
        ball(g, 0.14, [M.orange(), M.produce(), M.red(), M.accent(), M.produce()][k], sx - 0.9 + k * 0.45, 1.0, -0.55);
      }
      // keranjang
      cyl(g, 0.32, 0.26, 0.34, 10, M.bamboo(), sx + 0.9, 0.17, 0.85);
    }
    // karung sembako
    for (let i = 0; i < 3; i++) {
      const bx0 = -w * 0.34 + i * 0.9;
      const sack = mk(roundedBox(0.7, 0.9, 0.6, 0.12, 2), M.cardboard(), bx0, 0.45, -d / 2 + 0.6);
      sack.rotation.z = 0.04 * i;
      g.add(sack);
    }
    // timbangan
    cyl(g, 0.16, 0.18, 0.08, 10, M.metal(), w * 0.34, 1.0, 0.6);
    bx(g, 0.06, 0.3, 0.06, M.metalDark(), w * 0.34, 0.85, 0.6);
  },

  /* Klinik / RS: ranjang periksa, meja dokter, lemari obat. */
  klinik(g, s) {
    const { w, d } = s;
    // ranjang periksa
    bx(g, 1.0, 0.18, 2.0, M.white(), -w * 0.28, 0.62, 0.4);
    bx(g, 0.9, 0.16, 1.9, M.plasterBlue(), -w * 0.28, 0.73, 0.4);
    bx(g, 0.7, 0.14, 0.42, M.white(), -w * 0.28, 0.86, -0.5);
    for (const [dx, dz] of [[-0.4, -0.85], [0.4, -0.85], [-0.4, 0.85], [0.4, 0.85]]) {
      bx(g, 0.06, 0.55, 0.06, M.metal(), -w * 0.28 + dx, 0.28, 0.4 + dz);
    }
    // meja dokter + kursi
    bx(g, 1.8, 0.08, 0.9, M.woodLight(), w * 0.16, 0.76, -1.1);
    for (const [dx, dz] of [[-0.8, -0.35], [0.8, -0.35], [-0.8, 0.35], [0.8, 0.35]]) {
      bx(g, 0.07, 0.72, 0.07, M.metalDark(), w * 0.16 + dx, 0.38, -1.1 + dz);
    }
    bx(g, 0.34, 0.08, 0.26, M.white(), w * 0.16, 0.84, -1.25);
    chair(g, w * 0.16 + 0.1, -0.4, Math.PI, M.accentBlue());
    // lemari obat + palang merah
    bx(g, 1.4, 2.0, 0.5, M.white(), -w * 0.2, 1.0, -d / 2 + 0.4);
    bx(g, 0.5, 0.16, 0.06, M.accentRed(), -w * 0.2, 1.5, -d / 2 + 0.66);
    bx(g, 0.16, 0.5, 0.06, M.accentRed(), -w * 0.2, 1.5, -d / 2 + 0.66);
    // kursi tunggu
    for (let i = 0; i < 3; i++) chair(g, w * 0.3, 0.6 + i * 0.62, -Math.PI / 2, M.accentBlue());
    // poster & dispenser
    bx(g, 0.7, 0.95, 0.05, M.white(), w * 0.36, 2.2, -d / 2 + 0.2);
    bx(g, 0.34, 0.9, 0.34, M.white(), w * 0.42, 0.45, 1.9);
  },

  /* Masjid: sajadah, mihrab, mimbar, rak Al-Qur'an. */
  masjid(g, s) {
    const { w, d } = s;
    // sajadah besar (garis-garis)
    const rugMat = M.fabricGreen();
    bx(g, w * 0.82, 0.03, d * 0.74, rugMat, 0, 0.02, 0.2);
    for (let i = 0; i < 5; i++) bx(g, w * 0.78, 0.02, 0.06, M.fabricCream(), 0, 0.05, -d * 0.3 + i * (d * 0.16));
    // mihrab (relung)
    bx(g, 2.2, 0.3, 0.5, M.plasterMint(), 0, 0.15, -d / 2 + 0.35);
    bx(g, 2.4, 2.4, 0.35, M.plasterMint(), 0, 1.4, -d / 2 + 0.3);
    bx(g, 1.6, 2.0, 0.2, M.plasterBlue(), 0, 1.3, -d / 2 + 0.5);
    // mimbar bertingkat
    for (let i = 0; i < 3; i++) bx(g, 1.0, 0.35, 0.8, M.wood(), w * 0.32, 0.18 + i * 0.35, -1.6 + i * 0.9);
    // rak Al-Qur'an
    shelfUnit(g, -w * 0.32, -d / 2 + 0.45, 1.6, 2, M.woodLight());
    for (let i = 0; i < 4; i++) bx(g, 0.26, 0.1, 0.34, M.fabricGreen(), -w * 0.32 - 0.55 + i * 0.36, 0.36, -d / 2 + 0.45);
    // tiang & lampu
    for (const px of [-w * 0.28, w * 0.28]) {
      cyl(g, 0.16, 0.18, s.h, 10, M.plaster(), px, s.h / 2, -d * 0.1);
      cyl(g, 0.34, 0.34, 0.12, 12, M.accent(), px, s.h - 0.5, -d * 0.1);
    }
    // sandal di depan
    for (let i = 0; i < 5; i++) bx(g, 0.24, 0.05, 0.12, M.woodDark(), -1.2 + i * 0.55, 0.03, d / 2 - 0.6);
  },

  /* Sekolah: papan tulis, meja guru, bangku murid. */
  sekolah(g, s) {
    const { w, d } = s;
    bx(g, w * 0.62, 1.5, 0.1, M.black(), 0, 1.9, -d / 2 + 0.24);
    for (let i = 0; i < 4; i++) bx(g, w * 0.5, 0.04, 0.02, M.white(), 0, 1.4 + i * 0.28, -d / 2 + 0.31);
    // meja guru
    bx(g, 1.9, 0.09, 0.9, M.woodLight(), -w * 0.28, 0.78, -1.4);
    bx(g, 0.9, 0.7, 0.08, M.wood(), -w * 0.28, 0.4, -1.4);
    chair(g, -w * 0.28, -0.6, Math.PI, M.wood());
    // bangku murid 2 kolom × 3 baris
    for (let r = 0; r < 3; r++) {
      for (const sx of [-w * 0.18, w * 0.22]) {
        const z = -0.2 + r * 1.5;
        bx(g, 1.5, 0.08, 0.6, M.woodLight(), sx, 0.72, z);
        for (const [dx, dz] of [[-0.65, -0.24], [0.65, -0.24], [-0.65, 0.24], [0.65, 0.24]]) {
          bx(g, 0.06, 0.7, 0.06, M.metalDark(), sx + dx, 0.36, z + dz);
        }
        bx(g, 1.5, 0.34, 0.06, M.woodLight(), sx, 0.9, z + 0.62);
        stool(g, sx - 0.5, z + 0.85, M.accent());
        stool(g, sx + 0.5, z + 0.85, M.accent());
      }
    }
    // rak buku + globe
    shelfUnit(g, w * 0.34, -d / 2 + 0.45, 1.5, 2, M.woodLight());
    ball(g, 0.24, M.accentBlue(), w * 0.34, 1.05, -d / 2 + 0.45);
    cyl(g, 0.03, 0.03, 0.2, 6, M.metalDark(), w * 0.34, 0.9, -d / 2 + 0.45);
  },

  /* Gudang: rak palet, kardus, palet kayu. */
  gudang(g, s) {
    const { w, d } = s;
    const boards = [0.28, 0.70, 1.12];
    for (const rz of [-2.2, 0.2]) {
      shelfUnit(g, 0, rz, w * 0.8, 3, M.metal());
      boards.forEach((by, row) => {
        for (let i = 0; i < 3; i++) {
          const x = -w * 0.3 + i * (w * 0.3);
          const bh = 0.34 + ((i + row) % 2) * 0.14;
          bx(g, 0.6, bh, 0.4, (i + row) % 2 ? M.cardboard() : M.woodLight(), x, by + 0.03 + bh / 2, rz);
        }
      });
    }
    // tumpukan kardus
    for (let i = 0; i < 5; i++) {
      const cx = w * 0.24 + (i % 2) * 0.7;
      const cz = 1.8 + Math.floor(i / 2) * 0.62;
      const cb = mk(roundedBox(0.62, 0.5, 0.55, 0.03, 2), M.cardboard(), cx, 0.25 + (i % 2) * 0.5, cz, 0.2);
      g.add(cb);
    }
    // palet
    for (let i = 0; i < 2; i++) {
      const px = -w * 0.3, pz = 1.9 + i * 0.05, py = 0.11 + i * 0.002;
      bx(g, 1.3, 0.05, 1.1, M.woodLight(), px, py + 0.1, pz);
      for (const dx of [-0.5, 0, 0.5]) bx(g, 0.16, 0.1, 1.05, M.woodDark(), px + dx, py + 0.02, pz);
      bx(g, 0.9, 0.42, 0.8, M.cardboard(), px, py + 0.36, pz, 0.12);
    }
    // karung di sudut
    for (let i = 0; i < 3; i++) ball(g, 0.3, M.fabricCream(), w * 0.34, 0.3 + i * 0.02, -1.4 + i * 0.66);
    // troli lipat (hand truck): alas + rangka tegak + pegangan
    const tx = w * 0.1, tz = 2.15;
    bx(g, 0.86, 0.06, 0.62, M.metalDark(), tx, 0.2, tz);
    for (const dx of [-0.34, 0.34]) {
      bx(g, 0.06, 1.03, 0.06, M.metal(), tx + dx, 0.7, tz - 0.24);
      cyl(g, 0.09, 0.09, 0.07, 8, M.tire(), tx + dx, 0.16, tz + 0.16);
    }
    bx(g, 0.78, 0.05, 0.06, M.metal(), tx, 1.22, tz - 0.24);
    bx(g, 0.7, 0.04, 0.5, M.woodLight(), tx, 0.28, tz);
    // lampu gudang
    cyl(g, 0.14, 0.14, 0.1, 10, M.glassWarm(), 0, s.h - 0.3, 0);
  },

  /* Rumah / kontrakan: sofa, meja, TV, dapur kecil. */
  rumah(g, s) {
    const { w, d } = s;
    // karpet + sofa menghadap TV
    bx(g, 3.0, 0.03, 2.2, M.fabricCream(), -w * 0.1, 0.03, 0.6);
    bx(g, 1.9, 0.42, 0.8, M.fabricBlue(), -w * 0.12, 0.26, 1.5);
    bx(g, 1.9, 0.55, 0.18, M.fabricBlue(), -w * 0.12, 0.62, 1.85);
    bx(g, 1.3, 0.28, 0.7, M.woodLight(), -w * 0.12, 0.2, 0.5);
    // TV + meja TV
    bx(g, 1.8, 0.45, 0.5, M.wood(), -w * 0.12, 0.22, -1.5);
    bx(g, 1.2, 0.7, 0.08, M.black(), -w * 0.12, 0.9, -1.55);
    // dapur kecil di kanan
    bx(g, 2.2, 0.06, 0.65, M.concrete(), w * 0.3, 0.9, -1.2);
    bx(g, 2.2, 0.85, 0.6, M.woodLight(), w * 0.3, 0.45, -1.2);
    bx(g, 0.5, 0.12, 0.42, M.metalDark(), w * 0.3, 0.98, -1.2);
    cyl(g, 0.16, 0.16, 0.3, 10, M.metal(), w * 0.3 + 0.7, 1.05, -1.2);
    // meja makan + kursi
    table(g, w * 0.28, 1.1, 0.6, M.wood());
    chair(g, w * 0.28, 1.85, Math.PI, M.woodLight());
    chair(g, w * 0.28, 0.35, 0, M.woodLight());
    // pot & poster
    cyl(g, 0.2, 0.16, 0.32, 10, M.orange(), -w * 0.4, 0.16, -d / 2 + 0.5);
    bx(g, 0.6, 0.8, 0.04, M.white(), w * 0.02, 2.1, -d / 2 + 0.16);
  },

  /* ---------------------- kamar kos (bisa dimasuki) ---------------------- */
  kamar(g, s) {
    const { w, d } = s;
    const wallX = (x, y, z, ww, hh, dd, mat, ry = 0) => bx(g, ww, hh, dd, mat, x, y, z, ry);

    // --- kasur di kiri belakang ---
    bx(g, 1.2, 0.22, 2.1, M.woodDark(), -1.6, 0.14, -1.1);          // kolong
    bx(g, 1.18, 0.16, 2.06, M.wood(), -1.6, 0.32, -1.1);             // rangka
    bx(g, 1.06, 0.24, 1.94, M.white(), -1.6, 0.5, -1.08);            // kasur busa
    bx(g, 1.04, 0.05, 1.2, M.fabricBlue(), -1.6, 0.64, -0.62);       // selimut
    bx(g, 0.66, 0.16, 0.4, M.white(), -1.72, 0.68, -1.82);           // bantal
    bx(g, 1.2, 0.62, 0.09, M.woodDark(), -1.6, 0.63, -2.13);         // kepala kasur

    // meja samping kasur + koper di bawahnya
    bx(g, 0.42, 0.44, 0.42, M.woodLight(), -0.72, 0.22, -1.62);
    cyl(g, 0.06, 0.06, 0.12, 8, M.white(), -0.72, 0.5, -1.62);
    bx(g, 0.66, 0.22, 0.32, M.accentBlue(), -0.72, 0.11, -1.62);

    // --- meja belajar + kursi + lampu ---
    bx(g, 1.35, 0.07, 0.66, M.woodLight(), 1.5, 0.74, -1.55);
    for (const [dx, dz] of [[-0.6, -0.26], [0.6, -0.26], [-0.6, 0.26], [0.6, 0.26]]) {
      bx(g, 0.06, 0.72, 0.06, M.metalDark(), 1.5 + dx, 0.36, -1.55 + dz);
    }
    bx(g, 0.34, 0.03, 0.24, M.black(), 1.2, 0.79, -1.6);             // buku tulis
    bx(g, 0.3, 0.22, 0.02, M.white(), 1.85, 0.86, -1.72, 0.16);      // kertas di dudukan
    cyl(g, 0.07, 0.09, 0.05, 8, M.metalDark(), 2.0, 0.8, -1.7);      // dudukan lampu
    cyl(g, 0.02, 0.02, 0.34, 5, M.metalDark(), 2.0, 0.98, -1.7);
    ball(g, 0.09, M.glassWarm(), 2.0, 1.16, -1.7);
    chair(g, 1.5, -0.95, Math.PI, M.accentBlue());

    // --- lemari pakaian (dinding kanan) ---
    bx(g, 0.9, 1.85, 0.52, M.wood(), 2.2, 0.93, 0.35);
    bx(g, 0.03, 1.68, 0.46, M.woodDark(), 2.2, 0.95, 0.35);
    bx(g, 0.05, 0.46, 0.03, M.metal(), 2.1, 1.06, 0.6);
    bx(g, 0.05, 0.46, 0.03, M.metal(), 2.3, 1.06, 0.6);

    // --- jendela + gorden (dinding kiri) ---
    const wx = -w / 2 + 0.18;
    wallX(wx, 1.62, -0.45, 0.04, 1.05, 1.45, M.plasterBlue());       // langit di luar
    wallX(wx - 0.03, 1.62, -0.45, 0.03, 1.0, 1.4, M.white());        // kaca terang
    wallX(wx + 0.04, 2.19, -0.45, 0.13, 0.1, 1.62, M.white());       // kusen atas
    wallX(wx + 0.04, 1.05, -0.45, 0.13, 0.1, 1.62, M.white());       // kusen bawah
    wallX(wx + 0.04, 1.62, -1.24, 0.13, 1.24, 0.1, M.white());       // kusen kiri
    wallX(wx + 0.04, 1.62, 0.34, 0.13, 1.24, 0.1, M.white());        // kusen kanan
    wallX(wx + 0.05, 1.62, -0.45, 0.1, 1.04, 0.05, M.white());       // palang tengah
    wallX(wx + 0.14, 2.32, -0.45, 0.05, 0.05, 1.86, M.metalDark());  // batang gorden
    wallX(wx + 0.16, 1.74, -1.12, 0.12, 1.2, 0.46, M.fabricCream()); // gorden kiri
    wallX(wx + 0.16, 1.74, 0.22, 0.12, 1.2, 0.46, M.fabricCream());  // gorden kanan
    bx(g, 0.3, 0.08, 1.5, M.woodLight(), -2.3, 1.0, -0.45);          // ambang jendela
    cyl(g, 0.09, 0.07, 0.16, 8, M.terracotta(), -2.3, 1.1, 0.2);     // pot kecil di ambang
    ball(g, 0.13, M.leaf(), -2.3, 1.24, 0.2);

    // --- hiasan dinding ---
    bx(g, 0.62, 0.82, 0.04, M.batik(), -0.2, 2.02, -d / 2 + 0.16);   // poster batik
    bx(g, 0.34, 0.44, 0.03, M.white(), 0.62, 2.05, -d / 2 + 0.15);   // kalender
    bx(g, 0.28, 0.05, 0.02, M.accentRed(), 0.62, 2.2, -d / 2 + 0.17);
    // rak dinding di atas meja
    bx(g, 1.2, 0.05, 0.28, M.woodLight(), 1.5, 1.62, -d / 2 + 0.34);
    for (let i = 0; i < 4; i++) {
      bx(g, 0.06, 0.26, 0.2, [M.accentRed(), M.accentBlue(), M.produce(), M.accent()][i], 1.12 + i * 0.22, 1.78, -d / 2 + 0.34);
    }
    // lampu dinding di atas kasur
    bx(g, 0.12, 0.16, 0.3, M.metalDark(), -1.6, 2.12, -d / 2 + 0.2);
    cyl(g, 0.19, 0.12, 0.2, 12, M.glassWarm(), -1.6, 1.96, -d / 2 + 0.36);
    cyl(g, 0.2, 0.2, 0.02, 12, M.brass(), -1.6, 2.06, -d / 2 + 0.36);

    // --- karpet, kipas, kardus ---
    bx(g, 1.35, 0.02, 1.0, M.fabricGreen(), -0.3, 0.02, 0.95);
    bx(g, 1.05, 0.02, 0.7, M.fabricCream(), -0.3, 0.03, 0.95);
    cyl(g, 0.16, 0.14, 0.06, 12, M.metalDark(), 1.95, 0.03, 1.95);   // alas kipas
    cyl(g, 0.025, 0.025, 0.72, 6, M.metal(), 1.95, 0.42, 1.95);      // tiang
    cyl(g, 0.24, 0.24, 0.03, 14, M.metal(), 1.95, 0.82, 1.95);       // kandang baling
    cyl(g, 0.06, 0.06, 0.06, 8, M.metalDark(), 1.95, 0.82, 1.98);
    bx(g, 0.42, 0.3, 0.36, M.cardboard(), 1.1, 0.16, 1.75, 0.2);     // kardus
    // sandal di depan pintu
    bx(g, 0.12, 0.04, 0.26, M.accentBlue(), 1.75, 0.03, 1.42, 0.3);
    bx(g, 0.12, 0.04, 0.26, M.accentBlue(), 1.95, 0.03, 1.5, 0.18);

    // --- pintu kamar (dinding kanan depan) ---
    bx(g, 0.1, 2.1, 0.95, M.woodDark(), w / 2 - 0.28, 1.05, 1.5);
    bx(g, 0.06, 1.9, 0.8, M.woodLight(), w / 2 - 0.32, 0.98, 1.5);
    cyl(g, 0.04, 0.04, 0.06, 8, M.brass(), w / 2 - 0.37, 1.0, 1.14);
  },

  /* --------------------- kantor (bisa dimasuki) --------------------- */
  ruangKantor(g, s) {
    const { w, d } = s;
    const desk = (x, z) => {
      bx(g, 1.75, 0.07, 0.9, M.woodLight(), x, 0.74, z);
      for (const [dx, dz] of [[-0.78, -0.36], [0.78, -0.36], [-0.78, 0.36], [0.78, 0.36]]) {
        bx(g, 0.06, 0.72, 0.06, M.metalDark(), x + dx, 0.36, z + dz);
      }
      // monitor
      bx(g, 0.62, 0.38, 0.05, M.black(), x - 0.28, 0.98, z - 0.16);
      bx(g, 0.1, 0.16, 0.1, M.metalDark(), x - 0.28, 0.82, z - 0.14);
      bx(g, 0.44, 0.04, 0.16, M.metalDark(), x - 0.28, 0.79, z + 0.12);   // keyboard
      bx(g, 0.12, 0.16, 0.1, M.white(), x + 0.5, 0.85, z - 0.1);          // mug
      bx(g, 0.36, 0.05, 0.28, M.white(), x + 0.35, 0.8, z + 0.12, 0.2);   // berkas
      chair(g, x - 0.28, z + 0.92, 0, M.accentBlue());
    };
    desk(-2.2, -1.2);
    desk(0.4, -1.2);

    // meja bos + kursi besar
    bx(g, 2.3, 0.08, 1.05, M.wood(), 2.6, 0.76, -2.1);
    for (const [dx, dz] of [[-1.0, -0.42], [1.0, -0.42], [-1.0, 0.42], [1.0, 0.42]]) {
      bx(g, 0.08, 0.74, 0.08, M.woodDark(), 2.6 + dx, 0.37, -2.1 + dz);
    }
    bx(g, 0.5, 0.34, 0.36, M.black(), 2.6, 0.98, -2.24);                // laptop
    bx(g, 0.62, 0.12, 0.16, M.brass(), 2.6, 0.86, -1.78);               // papan nama
    bx(g, 0.66, 0.12, 0.62, M.fabricBlue(), 2.6, 0.5, -1.15);           // kursi bos
    bx(g, 0.66, 0.62, 0.12, M.fabricBlue(), 2.6, 0.82, -1.46);
    for (const [dx, dz] of [[-0.26, -0.24], [0.26, -0.24], [-0.26, 0.24], [0.26, 0.24]]) {
      bx(g, 0.06, 0.44, 0.06, M.metalDark(), 2.6 + dx, 0.22, -1.15 + dz);
    }
    // partisi kaca rendah
    bx(g, 1.5, 0.9, 0.06, M.glass(), 1.5, 0.85, -1.2);

    // mesin absen (dekat pintu)
    bx(g, 0.6, 1.35, 0.46, M.metalDark(), -3.6, 0.68, 1.3);
    bx(g, 0.42, 0.3, 0.03, M.black(), -3.6, 1.02, 1.53);
    bx(g, 0.12, 0.06, 0.03, M.accent(), -3.6, 1.02, 1.55);
    cyl(g, 0.02, 0.02, 0.3, 5, M.metal(), -3.6, 1.45, 1.3);

    // pantry
    bx(g, 1.5, 0.9, 0.8, M.woodLight(), 3.5, 0.45, 1.0);
    bx(g, 1.56, 0.07, 0.86, M.concrete(), 3.5, 0.93, 1.0);
    bx(g, 0.34, 0.55, 0.34, M.white(), 3.9, 1.25, 1.0);                 // dispenser
    cyl(g, 0.14, 0.14, 0.3, 10, M.accentBlue(), 3.9, 1.68, 1.0);
    for (let i = 0; i < 3; i++) cyl(g, 0.05, 0.04, 0.1, 8, M.white(), 3.2 + i * 0.12, 1.02, 0.78);
    bx(g, 0.18, 0.22, 0.18, M.brass(), 3.15, 1.08, 1.16);               // toples kopi

    // papan pengumuman + jam dinding
    bx(g, 1.9, 1.0, 0.05, M.woodDark(), 0.4, 1.95, -d / 2 + 0.22);
    bx(g, 1.74, 0.84, 0.04, M.paper(), 0.4, 1.95, -d / 2 + 0.25);
    for (let i = 0; i < 3; i++) bx(g, 0.36, 0.26, 0.02, M.accentRed(), 0.05 + i * 0.4, 2.05 - (i % 2) * 0.16, -d / 2 + 0.28);
    cyl(g, 0.27, 0.27, 0.05, 16, M.black(), -2.9, 2.25, -d / 2 + 0.18);
    cyl(g, 0.23, 0.23, 0.04, 16, M.white(), -2.9, 2.25, -d / 2 + 0.22);
    bx(g, 0.04, 0.13, 0.02, M.black(), -2.9, 2.28, -d / 2 + 0.25);
    bx(g, 0.11, 0.035, 0.02, M.black(), -2.85, 2.25, -d / 2 + 0.25);
    // tanaman + tong sampah
    cyl(g, 0.22, 0.18, 0.34, 10, M.terracotta(), -3.7, 0.17, -2.2);
    ball(g, 0.34, M.leaf(), -3.7, 0.66, -2.2);
    cyl(g, 0.2, 0.18, 0.5, 10, M.metalDark(), 3.95, 0.25, -1.9);

    // tanda pintu masuk (di dinding samping, bukan melayang)
    bx(g, 0.06, 0.2, 0.9, M.accentBlue(), -w / 2 + 0.24, 2.3, 1.9);
    bx(g, 0.02, 0.07, 0.7, M.white(), -w / 2 + 0.29, 2.3, 1.9);
  },
};

/* ------------------------------ perakitan ------------------------------ */

/**
 * Bangun semua ruangan di area studio dan kembalikan peta id → data ruangan.
 * Semua grup disembunyikan dulu; hanya satu yang tampil saat close-up.
 */
export function buildInteriors(scene) {
  const rooms = {};
  // alas studio netral: ruangan tidak mengambang di langit saat close-up
  if (!scene.getObjectByName('interior-studio-floor')) {
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160),
      new THREE.MeshStandardMaterial({ color: 0x7f8a7c, roughness: 1, metalness: 0 }),
    );
    pad.name = 'interior-studio-floor';
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(0, -0.26, STUDIO.z + STUDIO.gapZ);
    pad.receiveShadow = true;
    pad.visible = false;
    scene.add(pad);
  }
  const keys = Object.keys(INTERIOR_PLACES);
  keys.forEach((id, i) => {
    const def = INTERIOR_PLACES[id];
    const s = SIZE[def.theme] || { w: 9, d: 7, h: 3.1 };
    const g = new THREE.Group();
    g.name = 'interior:' + id;
    const col = i % STUDIO.perRow;
    const row = Math.floor(i / STUDIO.perRow);
    g.position.set((col - 1) * STUDIO.gapX, 0, STUDIO.z + row * STUDIO.gapZ);
    // dinding mengikuti tema
    const wallMat = {
      warung: M.plasterWarm(), minimarket: M.plaster(), pasar: M.plasterWarm(),
      klinik: M.plasterBlue(), masjid: M.plasterMint(), sekolah: M.plasterPink(),
      gudang: M.plasterMint(), rumah: M.plasterWarm(),
    }[def.theme] || M.plaster();
    const floorMat = {
      warung: M.terracotta(), minimarket: M.plaza(), pasar: M.concrete(),
      klinik: M.plaza(), masjid: M.plaza(), sekolah: M.woodLight(),
      gudang: M.concrete(), rumah: M.woodLight(),
    }[def.theme] || M.plaza();
    shell(g, s, { wall: wallMat, floor: floorMat });
    (THEMES[def.theme] || THEMES.rumah)(g, s);
    g.visible = false;
    scene.add(g);
    rooms[id] = {
      ...def,
      id,
      group: g,
      size: s,
      focus: { x: g.position.x, z: g.position.z + 1.0 },
      camYaw: 0.16,
      camPitch: (def.camPitch || 34) * Math.PI / 180,
      camDist: def.camDist || 13,
      enterable: false,
    };
  });

  /* ------- dua ruangan yang benar-benar bisa dimasuki pemain ------- */
  const ids = Object.keys(ENTERABLE);
  ids.forEach((id, i) => {
    const def = ENTERABLE[id];
    const s = SIZE[def.theme] || { w: 6, d: 5, h: 3 };
    const g = new THREE.Group();
    g.name = 'room:' + id;
    g.position.set((i - (ids.length - 1) / 2) * 26, 0, STUDIO.z + 4 * STUDIO.gapZ);
    const wallMat = id === 'kantor' ? M.plaster() : M.plasterWarm();
    const floorMat = id === 'kantor' ? M.plaza() : M.woodLight();
    shell(g, s, { wall: wallMat, floor: floorMat, lamps: false });
    (THEMES[def.theme] || THEMES.rumah)(g, s);
    g.visible = false;
    scene.add(g);

    const gx = g.position.x;
    const gz = g.position.z;
    const half = { x: s.w / 2 - 0.34, z: s.d / 2 - 0.34 };
    const bounds = { x0: gx - half.x, x1: gx + half.x, z0: gz - half.z, z1: gz + half.z };
    const colliders = (def.solid || []).map((b) => ({
      x: gx + b.x, z: gz + b.z, w: b.w, d: b.d,
    }));
    const hotspots = (def.hotspots || []).map((h) => ({
      ...h, place: id, x: gx + h.x, z: gz + h.z, inside: id,
    }));

    rooms[id] = {
      ...def,
      id,
      group: g,
      size: s,
      enterable: true,
      focus: { x: gx, z: gz },
      camYaw: def.camYaw ?? 0.13,
      camPitch: (def.camPitch || 37) * Math.PI / 180,
      camDist: def.camDist || 11,
      bounds,
      colliders,
      hotspots,
      spawn: { x: gx + (def.spawn?.x || 0), z: gz + (def.spawn?.z || 0) },
      cityDoor: { x: def.door.x, z: def.door.z },
      // dunia kecil untuk pemain selama di dalam ruangan (tabrakan perabot).
      // resolveCircle() memakai bounds bentuk {minX,maxX,minZ,maxZ}.
      world: {
        colliders,
        circles: [],
        // resolveCircle() menyisakan 0,6 m dari tepi; jadi beri kotak ruangan apa adanya
        bounds: { minX: bounds.x0, maxX: bounds.x1, minZ: bounds.z0, maxZ: bounds.z1 },
        hotspots,
      },
    };
  });
  return rooms;
}
