/**
 * interiors.js — diorama "tampilan dalam" untuk bangunan yang tidak bisa dimasuki.
 *
 * Kota tetap dibangun penuh (dinding + atap tertutup). Saat pemain memilih
 * "Masuk" di warung/minimarket/pasar/klinik/masjid/sekolah/gudang, kamera
 * dipindah ke ruangan khusus yang dibangun di area studio terpisah (z ≈ 220),
 * jadi tidak perlu memotong-motong geometri kota dan tidak ada atap yang bolong.
 *
 * Kos & kantor tidak memakai modul ini — dua tempat itu benar-benar bisa
 * dimasuki (lihat INTERIORS di game.js).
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

const SIZE = {
  warung: { w: 9, d: 7, h: 3.0 },
  minimarket: { w: 10, d: 8, h: 3.4 },
  pasar: { w: 12, d: 9, h: 3.6 },
  klinik: { w: 9, d: 7.5, h: 3.2 },
  masjid: { w: 10, d: 9, h: 3.8 },
  sekolah: { w: 11, d: 8, h: 3.3 },
  gudang: { w: 11, d: 8.5, h: 4.2 },
  rumah: { w: 9, d: 7, h: 3.0 },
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
  // lampu gantung
  for (const lx of [-w * 0.26, w * 0.26]) {
    cyl(g, 0.02, 0.02, 0.5, 4, M.metalDark(), lx, h - 0.25, 0);
    ball(g, 0.11, M.glassWarm(), lx, h - 0.55, 0);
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
    };
  });
  return rooms;
}
