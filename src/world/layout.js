/**
 * layout.js — merakit kota Saranjana dari terrain + bangunan + properti,
 * lalu mendaftarkan hotspot interaksi, label, dan area interior.
 */
import * as THREE from '../../vendor/three.module.js';
import { WorldContext } from './context.js';
import { buildTerrain } from './terrain.js';
import { M } from './materials.js';
import { MAP, PLACES, STREET_LAMPS } from './mapData.js';
import * as B from './buildings.js';
import * as PR from './props.js';
import { mergeStaticWorld } from './mergeStatic.js';
import { roundedBox, blobGeometry, mergeGeometries, signPanelGeometry } from './geometry.js';
import { signTex } from './textures.js';

/** Papan/rambu custom dengan tekstur teks. */
function textPanel(w, text, opts = {}) {
  const t = signTex(text, { bg: opts.bg ?? '#2f6b4f', fg: opts.fg ?? '#fff6e0', accent: opts.accent ?? '#f2c14e', sub: opts.sub ?? '' });
  const mat = new THREE.MeshStandardMaterial({ map: t.map, roughness: 0.8 });
  const mesh = new THREE.Mesh(signPanelGeometry(opts.w ?? 2.4, opts.h ?? 0.7, 0.08), mat);
  mesh.position.set(opts.x ?? 0, opts.y ?? 2.2, opts.z ?? 0);
  mesh.rotation.y = opts.ry ?? 0;
  mesh.castShadow = false;
  const g = new THREE.Group();
  g.add(mesh);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, opts.y ?? 2.2, 6), M.metalDark());
  post.position.set((opts.x ?? 0) - (opts.w ?? 2.4) * 0.35, (opts.y ?? 2.2) / 2, opts.z ?? 0);
  post.castShadow = true;
  g.add(post);
  g.position.set(opts.gx ?? 0, 0, opts.gz ?? 0);
  w.group.add(g);
  return g;
}

export function buildCity() {
  const w = new WorldContext(424242);
  buildTerrain(w);

  /* ---------------- Bangunan ---------------- */
  const buildings = {};
  buildings.office = B.office(w, { x: MAP.footprints.kantor.x, z: MAP.footprints.kantor.z });
  buildings.warehouse = B.warehouse(w, { x: MAP.footprints.gudang.x, z: MAP.footprints.gudang.z });
  buildings.kos = B.kos(w, { x: MAP.footprints.kos.x, z: MAP.footprints.kos.z });
  buildings.warung = B.warung(w, { x: MAP.footprints.warung.x, z: MAP.footprints.warung.z });
  buildings.pasar = B.pasar(w, { x: MAP.footprints.pasar.x, z: MAP.footprints.pasar.z });
  buildings.masjid = B.masjid(w, { x: MAP.footprints.masjid.x, z: MAP.footprints.masjid.z });
  buildings.sekolah = B.sekolah(w, { x: MAP.footprints.sekolah.x, z: MAP.footprints.sekolah.z });
  buildings.klinik = B.klinik(w, { x: MAP.footprints.klinik.x, z: MAP.footprints.klinik.z });
  buildings.minimarket = B.minimarket(w, { x: MAP.footprints.minimarket.x, z: MAP.footprints.minimarket.z });
  buildings.kontrakan = B.kontrakan(w, { x: MAP.footprints.kontrakan.x, z: MAP.footprints.kontrakan.z });
  buildings.rs = B.rumahSakit(w, { x: MAP.footprints.rs.x, z: MAP.footprints.rs.z });
  buildings.pendopo = B.pendopo(w, { x: 3, z: -7 });
  buildings.gazebo = B.gazebo(w, { x: 18.5, z: 21.5 });
  buildings.rumahwargaA = B.house(w, {
    x: MAP.footprints.rumahwargaA.x, z: MAP.footprints.rumahwargaA.z,
    cw: 7, cd: 6, wallMat: M.plasterPink(), roofMat: M.roofDark(), signText: 'RUMAH PAK RT',
  });
  buildings.rumahwargaB = B.house(w, {
    x: MAP.footprints.rumahwargaB.x, z: MAP.footprints.rumahwargaB.z,
    cw: 7, cd: 6, wallMat: M.plasterBlue(), roofMat: M.roofLight(), fence: true, signText: 'RUMAH BARA',
  });

  /* ---------------- Jalan & pepohonan ---------------- */
  // pohon palem di tepi sungai
  const palms = [
    [-33, 22.2, 6.4], [-21.5, 22.0, 7.0], [2, 22.3, 6.2], [15.5, 22.1, 7.2],
    [33, 22.4, 6.8], [36.5, 20.0, 6.0], [-37.5, 12.5, 6.6],
  ];
  for (const [x, z, h] of palms) w.group.add(PR.palmTree(w, x, z, { height: h }));

  // beringin besar di alun-alun
  w.group.add(PR.banyanTree(w, 10.8, -9.6));
  // pohon rindang
  const trees = [
    [-35.5, -12.5, 3.6], [-24.5, -11.4, 3.2], [-8.5, -13.5, 3.4],
    [13.5, -12.6, 3.2], [27.5, -13.8, 3.6], [30.5, -19.5, 3.0],
    [-22, -24.5, 3.4], [17, 13.2, 3.4], [31, 15.0, 3.8], [21.5, 24.5, 3.2],
    [34.5, 24.0, 3.4], [-34.5, 12.5, 3.0], [13.5, 24.5, 3.2], [6.5, 22.5, 3.0],
  ];
  for (const [x, z, h] of trees) w.group.add(PR.broadTree(w, x, z, { height: h }));
  // pohon pisang
  for (const [x, z, s] of [[-35, 19.5, 1.1], [-34.2, 13.6, 0.95], [-0.2, 19.6, 1.0], [36.2, -14.2, 1.05], [-11.5, -18.4, 1.0]]) {
    w.group.add(PR.bananaPlant(w, x, z, s));
  }
  // semak & bunga
  for (const [x, z, s] of [
    [-14, 1.6, 0.9], [24, 1.6, 1.0], [-31, 1.9, 0.8], [8.5, 1.8, 0.85],
    [15.5, 10.6, 0.9], [-3, 10.7, 0.8], [19, -2.2, 0.8], [-24, -2.4, 0.9],
    [26, 10.4, 0.9], [-35, 10.6, 0.85], [4, 20.0, 0.8],
  ]) {
    w.group.add(PR.bush(w, x, z, s));
  }
  for (const [x, z, s] of [
    [-9.5, -2.4, 1.5], [8.5, -2.6, 1.4], [-0.5, -11.4, 1.5], [17, 10.6, 1.4],
    [30.5, 12.4, 1.5], [14.5, 21.5, 1.4], [-22, 10.8, 1.4], [-33.5, 10.8, 1.3],
  ]) {
    w.group.add(PR.flowerBed(w, x, z, s));
  }
  // pot di depan kantor & warung
  for (const [x, z] of [[15.2, -1.0], [25.6, -1.0], [-8.6, 12.2], [-1.4, 12.2], [3.2, 12.2], [10.4, 12.2]]) {
    w.group.add(PR.pottedPlant(w, x, z, 1.05));
  }

  /* ---------------- Lampu jalan & tiang listrik ---------------- */
  for (const l of STREET_LAMPS) w.group.add(PR.lampPost(w, l.x, l.z));
  const poleX = [-36, -26, -16, -6, 4, 14, 24, 34];
  const poleTop = 6.0;
  for (const x of poleX) w.group.add(PR.powerPole(w, x, 0.45));
  for (let i = 0; i < poleX.length - 1; i++) {
    for (const dy of [0, 0.55, -0.2]) {
      w.group.add(PR.powerCable(w, { x: poleX[i], z: 0.45 }, { x: poleX[i + 1], z: 0.45 }, poleTop - 0.4 + dy, 0.55));
    }
  }

  /* ---------------- Furnitur kota ---------------- */
  const benches = [
    [-3.5, -10.2, 0], [8, -10.2, 0], [13.2, -6.4, -Math.PI / 2], [13.2, -3.2, -Math.PI / 2],
    [16.8, 14.0, Math.PI / 2], [30.4, 16.4, -Math.PI / 2], [23.5, 21.6, Math.PI],
    [-30, 13.4, Math.PI], [-27.5, -1.6, 0],
  ];
  for (const [x, z, r] of benches) w.group.add(PR.bench(w, x, z, r));
  for (const [x, z] of [[-6.5, -9.9], [11.5, -9.9], [17.5, 12.6], [-1.6, 10.7], [-27, 0.2]]) {
    w.group.add(PR.trashBin(w, x, z));
  }
  // meja warung di luar
  w.group.add(PR.tableSet(w, 0.6, 12.6, 0.4));
  w.group.add(PR.tableSet(w, -11.4, 13.4, 0.2));

  /* ---------------- Kendaraan ---------------- */
  w.group.add(PR.motorbike(w, 16.2, 0.4, Math.PI * 0.5, M.accentRed()));
  w.group.add(PR.motorbike(w, -1.2, 18.6, 0.2, M.accentBlue()));
  w.group.add(PR.motorbike(w, -24.6, 21.6, Math.PI * 0.9, M.black()));
  w.group.add(PR.motorbike(w, 11.2, 12.2, 1.4, M.fabricGreen()));
  w.group.add(PR.motorbike(w, -35.4, -20.5, 0.8, M.accentBlue()));
  // kendaraan terparkir — diletakkan di luar lajur lalu-lintas (traffic.js)
  w.group.add(PR.angkot(w, 26.5, 13.6, Math.PI));
  w.group.add(PR.car(w, 14.5, 12.4, Math.PI / 2, M.accentRed()));
  w.group.add(PR.truck(w, 33.5, -13.6, Math.PI / 2));
  w.group.add(PR.gerobak(w, -10.6, 11.6, 0.3));

  /* ---------------- Detail kecil ---------------- */
  w.group.add(PR.crateStack(w, 27.2, -0.6, { n: 3 }));
  w.group.add(PR.crateStack(w, 34.8, -11.4, { n: 4 }));
  w.group.add(PR.sackPile(w, 26.2, -1.6));
  w.group.add(PR.barrel(w, 35.2, -0.8));
  w.group.add(PR.waterTank(w, -24.8, 24.6));
  w.group.add(PR.clothesline(w, -35.2, 22.4, 3.0, 0.2));
  w.group.add(PR.clothesline(w, -23.4, 23.6, 2.6, 0.1));
  w.group.add(PR.cat(w, -8.4, 17.4, 0.8));
  w.group.add(PR.chicken(w, -33.2, 23.2, 0.3));
  w.group.add(PR.chicken(w, -31.6, 23.9, 2.1));
  w.group.add(PR.stool(w, -6.4, 18.2, M.fabricRed()));
  w.group.add(PR.stool(w, -3.6, 18.2, M.fabricGreen()));
  w.group.add(PR.flagpole(w, 3, -3.0));
  w.group.add(PR.festivalFlags(w, { x: -7, z: -2.6 }, { x: 13, z: -2.6 }, 3.4));
  w.group.add(PR.festivalFlags(w, { x: -7, z: -11.2 }, { x: 13, z: -11.2 }, 3.2));
  w.group.add(PR.busStop(w, 31.5, 0.2, Math.PI));
  w.group.add(PR.streetNameSign(w, -9.6, 1.6, 'JL. UTAMA', 0.2));
  w.group.add(PR.streetNameSign(w, 18.6, 10.8, 'JL. MELATI', -0.4));
  w.group.add(PR.rocks(w, -20.5, 22.3, 3, 1.1));
  w.group.add(PR.rocks(w, 12.6, 22.6, 2, 1.0));

  // papan penunjuk arah di alun-alun
  textPanel(w, 'ALUN-ALUN', { gx: -8.6, gz: -1.9, ry: 0.2, w: 2.6, h: 0.62, y: 2.1, bg: '#8a3b26' });
  textPanel(w, 'PASAR →', { gx: -32.5, gz: -1.2, ry: -0.3, w: 2.2, h: 0.55, y: 1.9, bg: '#2f6b4f' });
  textPanel(w, 'LAHAN DISEWA', { gx: -11.5, gz: 21.4, ry: 0.1, w: 2.6, h: 0.7, y: 2.0, bg: '#6d4a33' });
  textPanel(w, 'TAMAN KOTA', { gx: 14.6, gz: 11.4, ry: -0.6, w: 2.8, h: 0.65, y: 2.1, bg: '#2f6b4f' });
  textPanel(w, 'SUNGAI SARANJANA', { gx: -6.5, gz: 23.6, ry: 0.3, w: 3.2, h: 0.6, y: 1.9, bg: '#2f5d8a' });

  /* ---------------- Kebun kecil & detail tanah ---------------- */
  const garden = new THREE.Group();
  for (let r = 0; r < 3; r++) {
    const row = new THREE.Mesh(roundedBox(5.4, 0.14, 0.7, 0.05, 2), M.soilDark());
    row.position.set(-34.6, 0.07, 25.6 + r * 1.0);
    row.receiveShadow = true;
    garden.add(row);
    for (let i = 0; i < 7; i++) {
      const leaf = new THREE.Mesh(blobGeometry(0.16, 1, 0.3, i + r * 7, 0.9), M.leafLight());
      leaf.position.set(-36.4 + i * 0.62, 0.24, 25.6 + r * 1.0);
      leaf.castShadow = true;
      garden.add(leaf);
    }
  }
  w.group.add(garden);
  w.block(-34.6, 26.6, 5.8, 3.4);

  /* ---------------- Pagar & batas dunia ---------------- */
  // pagar utara (depan sawah) dengan dua gerbang
  for (const [x0, x1] of [[-36, -0.7], [4.7, 29.3], [33.7, 36]]) {
    const len = x1 - x0;
    if (len <= 0) continue;
    w.group.add(PR.hedge(w, (x0 + x1) / 2, -20.4, len, 0, 0.75));
    w.block((x0 + x1) / 2, -20.4, len, 0.8);
  }
  // pagar barat & timur
  for (const [x, z, len, rot] of [[-37.4, -6, 26, Math.PI / 2], [37.4, -6, 26, Math.PI / 2], [-37.4, 20, 8, Math.PI / 2], [37.4, 21, 10, Math.PI / 2]]) {
    w.group.add(PR.hedge(w, x, z, len, rot, 0.8));
    w.block(x, z, 0.9, len);
  }
  // pembatas sungai (kecuali jembatan)
  for (const [x0, x1] of [[-40, -17.2], [-8.8, 40]]) {
    w.block((x0 + x1) / 2, 24.4, x1 - x0, 0.8);
    w.block((x0 + x1) / 2, 29.6, x1 - x0, 0.8);
  }
  // pagar selatan
  w.block(0, 35.4, 74, 0.9);
  w.block(-37.6, 0, 0.9, 70);
  w.block(37.6, 0, 0.9, 70);

  /* ---------------- Hotspot interaksi ---------------- */
  const H = (def) => w.hotspot(def);
  // Kos
  H({ id: 'kos_door', place: 'kos', x: -30, z: 21.6, radius: 2.2, label: 'Pintu Kos', icon: '🚪', actions: ['masuk'] });
  H({ id: 'kos_bed', place: 'kos', x: -32.3, z: 18.5, radius: 1.9, label: 'Kasur', icon: '🛏️', actions: ['tidur'], inside: 'kos' });
  H({ id: 'kos_study', place: 'kos', x: -31.4, z: 19.9, radius: 1.7, label: 'Meja Kos', icon: '📖', actions: ['belajar'], inside: 'kos' });
  // Kantor
  H({ id: 'kantor_door', place: 'kantor', x: 20.5, z: -0.9, radius: 2.3, label: 'Pintu Kantor', icon: '🚪', actions: ['masuk'] });
  H({ id: 'kantor_absen', place: 'kantor', x: 20.5, z: -3.3, radius: 2.0, label: 'Mesin Absen', icon: '🕒', actions: ['absen'], inside: 'kantor' });
  H({ id: 'kantor_desk', place: 'kantor', x: 19.6, z: -5.9, radius: 2.0, label: 'Meja Kerja MC', icon: '💻', actions: ['kerja'], inside: 'kantor' });
  H({ id: 'kantor_boss', place: 'kantor', x: 24.3, z: -9.6, radius: 2.0, label: 'Ruang Zukerbek', icon: '👔', actions: ['lapor'], inside: 'kantor' });
  H({ id: 'kantor_pantry', place: 'kantor', x: 24.6, z: -3.2, radius: 1.8, label: 'Pantry', icon: '☕', actions: ['ngopi'], inside: 'kantor' });
  // Gudang
  H({ id: 'gudang_dock', place: 'gudang', x: 32.5, z: -0.9, radius: 2.4, label: 'Gudang', icon: '📦', actions: ['masuk', 'susun_stok'] });
  // Warung
  H({ id: 'warung_counter', place: 'warung', x: -6.4, z: 13.2, radius: 2.1, label: 'Warung Selly', icon: '🍜', actions: ['masuk', 'makan', 'ngobrol_selly', 'sidejob'] });
  // Pasar
  H({ id: 'pasar_main', place: 'pasar', x: -29, z: -1.1, radius: 2.6, label: 'Pasar', icon: '🧺', actions: ['masuk', 'belanja', 'ngobrol_pasar'] });
  // Alun-alun
  H({ id: 'alun_pendopo', place: 'alun', x: 3, z: -3.0, radius: 2.6, label: 'Pendopo Alun-Alun', icon: '🌳', actions: ['santai', 'date'] });
  // Taman
  H({ id: 'taman_bench', place: 'taman', x: 17.2, z: 12.8, radius: 2.3, label: 'Bangku Taman', icon: '🌷', actions: ['santai', 'date'] });
  H({ id: 'taman_pond', place: 'taman', x: 27, z: 16.9, radius: 2.2, label: 'Kolam Taman', icon: '🎣', actions: ['mancing'] });
  // Masjid
  H({ id: 'masjid_main', place: 'masjid', x: -16.5, z: -12.0, radius: 2.5, label: 'Masjid', icon: '🕌', actions: ['masuk', 'ibadah'] });
  // Klinik
  H({ id: 'klinik_main', place: 'klinik', x: 11, z: -13.0, radius: 2.3, label: 'Klinik', icon: '🩺', actions: ['masuk', 'checkup'] });
  // Sekolah
  H({ id: 'sekolah_main', place: 'sekolah', x: -32, z: -12.3, radius: 2.5, label: 'Sekolah', icon: '🏫', actions: ['masuk', 'bantu_guru'] });
  // Minimarket
  H({ id: 'minimarket_main', place: 'minimarket', x: 7, z: 11.3, radius: 2.4, label: 'Minimarket', icon: '🏪', actions: ['masuk', 'belanja_hadiah'] });
  // Kontrakan
  H({ id: 'kontrakan_main', place: 'kontrakan', x: -19, z: 19.6, radius: 2.3, label: 'Kontrakan', icon: '🏠', actions: ['masuk', 'lihat_kontrakan'] });
  // RS
  H({ id: 'rs_main', place: 'rs', x: 11, z: 28.8, radius: 2.5, label: 'Rumah Sakit', icon: '🏥', actions: ['masuk', 'checkup'] });
  // Sungai
  H({ id: 'sungai_pier', place: 'sungai', x: 3, z: 23.4, radius: 2.2, label: 'Dermaga Sungai', icon: '🎣', actions: ['mancing'] });
  // Sawah
  H({ id: 'sawah_main', place: 'sawah', x: 22, z: -20.1, radius: 2.6, label: 'Sawah', icon: '🌾', actions: ['berkebun', 'santai'] });
  // Rumah warga
  H({ id: 'rumahwarga_main', place: 'rumahwarga', x: -33, z: -24.2, radius: 2.3, label: 'Rumah Pak RT', icon: '🏡', actions: ['masuk', 'ngobrol_warga'] });
  // Lahan kosong (side hustle nanti)
  H({ id: 'lahan', x: -11.5, z: 20.4, radius: 2.4, label: 'Lahan Kosong', icon: '🪧', actions: ['lihat_lahan'] });

  /* ---------------- Label tempat ---------------- */
  for (const p of PLACES) {
    w.label(p.name, p.x, p.z, p.y ?? 4, p.kind);
  }

  /* ---------------- NPC: titik kerja ---------------- */
  w.npcSpots = {
    ardi: { x: 31.0, z: -2.6, rot: Math.PI * 0.85, place: 'gudang', route: 'sidewalk' },
    ilma: { x: 23.3, z: -7.6, rot: Math.PI, place: 'kantor' },
    raga: { x: 15.0, z: 0.2, rot: Math.PI, place: 'jalan', route: 'sidewalk' },
    ame: { x: 11, z: -12.4, rot: Math.PI, place: 'klinik' },
    selly: { x: -6.6, z: 13.6, rot: 0.2, place: 'warung' },
    mona: { x: 20.2, z: -4.2, rot: Math.PI * 1.1, place: 'kantor' },
    humaira: { x: -30.4, z: -12.6, rot: Math.PI, place: 'sekolah' },
    bara: { x: 30.6, z: -19.6, rot: Math.PI * 0.6, place: 'rumahwargaB' },
    kanz: { x: 8.4, z: 12.2, rot: -0.4, place: 'minimarket' },
    pebri: { x: -3.4, z: 16.2, rot: 2.6, place: 'warung' },
    zukerbek: { x: 24.3, z: -9.4, rot: Math.PI * 1.2, place: 'kantor' },
    warga1: { x: 4.2, z: -6.2, rot: 0.4, place: 'alun' },
    warga2: { x: -28.2, z: -2.2, rot: 1.2, place: 'pasar' },
    warga3: { x: 21.5, z: 19.4, rot: 3.0, place: 'taman' },
    petani: { x: 30.2, z: -20.2, rot: 2.2, place: 'sawah' },
  };

  /* ---------------- Gabungkan geometri statis ---------------- */
  const stats = mergeStaticWorld(w);

  return {
    world: w,
    buildings,
    hotspots: w.hotspots,
    labels: w.labels,
    stats,
  };
}
