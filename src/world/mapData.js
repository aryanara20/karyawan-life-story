/**
 * mapData.js — satu sumber kebenaran untuk tata letak kota Saranjana.
 * Koordinat dalam meter. +X = timur, +Z = selatan (kamera melihat dari tenggara).
 *
 *   z=-33 ┌──────────── SAWAH ────────────┐  (utara)
 *   z=-24 │ rumah warga   masjid   klinik  │
 *   z=-12 │ sekolah  pasar  alun-alun kantor│
 *   z=-1  │        trotoar utara            │
 *   z= 1  ├──────── JALAN UTAMA ───────────┤
 *   z= 9  │        trotoar selatan          │
 *   z= 12 │ kos  kontrakan warung minimarket│ taman
 *   z= 24 ├──────── SUNGAI ────────────────┤
 *   z= 33 └──────── dermaga / RS ───────────┘  (selatan, dekat kamera)
 */

export const MAP = {
  bounds: { minX: -37, maxX: 37, minZ: -33, maxZ: 33 },
  island: { w: 84, d: 78 },
  roadMain: { z: 5, half: 4, x0: -41, x1: 41 },
  sidewalkN: { z: -0.05, half: 1.05 },
  sidewalkS: { z: 10.05, half: 1.05 },
  roadNS: { x: -13, half: 3, z0: -21, z1: 22 },
  river: { z0: 24.6, z1: 29.4, y: -0.4, bank: 1.4 },
  bridge: { x: -13, w: 7.6 },
  plaza: { x: 3, z: -7, w: 22, d: 10 },
  sawah: { z0: -33, z1: -21, x0: -3, x1: 36 },
  park: { x: 24, z: 18, w: 20, d: 13 },
  pond: { x: 27, z: 20.5, r: 3.4 },

  /** Tapak bangunan: {x,z,w,d} — dipakai untuk tabrakan & penempatan prop. */
  footprints: {
    kos: { x: -30, z: 16.5, w: 10, d: 9 },
    kontrakan: { x: -19, z: 15.5, w: 6.4, d: 7 },
    warung: { x: -5, z: 14.6, w: 7.6, d: 5 },
    minimarket: { x: 7, z: 16.4, w: 8.6, d: 8.4 },
    kantor: { x: 20.5, z: -6.8, w: 11, d: 10.4 },
    gudang: { x: 32.5, z: -6.6, w: 9, d: 10 },
    pasar: { x: -29, z: -5.8, w: 13, d: 8.6 },
    sekolah: { x: -32, z: -17.5, w: 11, d: 8.6 },
    masjid: { x: -16.5, z: -19, w: 9.6, d: 9.4 },
    klinik: { x: 11, z: -17, w: 7.4, d: 6.4 },
    rumahwargaA: { x: -33, z: -28, w: 7, d: 6 },
    rumahwargaB: { x: 31, z: -25, w: 7, d: 6 },
    rs: { x: 11, z: 33, w: 11, d: 7 },
  },
};

/** Tempat interaktif (label dunia + pin peta + deteksi lokasi terdekat). */
export const PLACES = [
  { id: 'kos', name: 'Kos MC', x: -30, z: 16.5, kind: 'home', icon: '🛏️', y: 6.2 },
  { id: 'kantor', name: 'PT. Maju Mundur Aman Sentosa', x: 20.5, z: -6.8, kind: 'work', icon: '🏢', y: 6.6 },
  { id: 'gudang', name: 'Gudang', x: 32.5, z: -6.6, kind: 'work', icon: '📦', y: 5.2 },
  { id: 'warung', name: 'Warung Selly', x: -5, z: 14.6, kind: 'food', icon: '🍜', y: 3.4 },
  { id: 'pasar', name: 'Pasar', x: -29, z: -5.8, kind: 'shop', icon: '🧺', y: 4.4 },
  { id: 'alun', name: 'Alun-Alun', x: 3, z: -7, kind: 'social', icon: '🌳', y: 5.6 },
  { id: 'taman', name: 'Taman Kota', x: 24, z: 17, kind: 'nature', icon: '🌸', y: 3.2 },
  { id: 'masjid', name: 'Masjid', x: -16.5, z: -19, kind: 'worship', icon: '🕌', y: 8.4 },
  { id: 'klinik', name: 'Klinik', x: 11, z: -17, kind: 'health', icon: '🩺', y: 4.6 },
  { id: 'sekolah', name: 'Sekolah', x: -32, z: -17.5, kind: 'school', icon: '🏫', y: 5.4 },
  { id: 'minimarket', name: 'Minimarket', x: 7, z: 16.4, kind: 'shop', icon: '🏪', y: 4.6 },
  { id: 'kontrakan', name: 'Kontrakan', x: -19, z: 15.5, kind: 'home', icon: '🏠', y: 4.2 },
  { id: 'rs', name: 'Rumah Sakit', x: 11, z: 33, kind: 'health', icon: '🏥', y: 5.2 },
  { id: 'sungai', name: 'Sungai', x: -13, z: 27, kind: 'nature', icon: '🌊', y: 2.2 },
  { id: 'sawah', name: 'Sawah', x: 22, z: -26, kind: 'nature', icon: '🌾', y: 2.6 },
  { id: 'rumahwarga', name: 'Rumah Warga', x: -33, z: -28, kind: 'social', icon: '🏡', y: 4.2 },
];

/** Lampu jalan (posisi). */
export const STREET_LAMPS = [
  { x: -34, z: 2.1 }, { x: -20, z: 2.1 }, { x: -4, z: 2.1 }, { x: 12, z: 2.1 }, { x: 28, z: 2.1 },
  { x: -26, z: 8.0 }, { x: -2, z: 8.0 }, { x: 17, z: 8.3 }, { x: 34, z: 8.0 },
  { x: -13, z: -6 }, { x: 21, z: 10.9 }, { x: 22, z: 12.8 },
];

/** Rute patroli NPC sederhana (loop). */
export const NPC_ROUTES = {
  plaza: [{ x: -5, z: -3.2 }, { x: 10, z: -3.2 }, { x: 10, z: -9.6 }, { x: -5, z: -9.6 }],
  sidewalk: [{ x: -30, z: 2.6 }, { x: 30, z: 2.6 }],
  park: [{ x: 16, z: 13.2 }, { x: 31, z: 13.2 }, { x: 31, z: 22 }, { x: 16, z: 22 }],
  market: [{ x: -30, z: -1.6 }, { x: -22, z: -1.6 }],
  sawahPath: [{ x: 2, z: -20.4 }, { x: 30, z: -20.4 }],
};
