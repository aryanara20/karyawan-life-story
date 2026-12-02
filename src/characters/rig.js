/**
 * rig.js — karakter berkulit (skinned) dengan rangka tulang sungguhan.
 *
 * Bukan tumpukan primitif yang diputar: tubuh di-loft dari profil melingkar di
 * sepanjang rantai tulang, lalu tiap titik diberi bobot kulit (skin weight) yang
 * diblending halus di sekitar sendi — jadi lutut & siku melengkung mulus,
 * persis cara rig Blender bekerja, tapi dibangkitkan dari kode.
 *
 * Rantai tulang (19 buah):
 *   hips → spine → chest → neck → head
 *   chest → shoulder.L/R → upperArm → lowerArm → hand
 *   hips  → upperLeg.L/R → lowerLeg → foot
 *
 * Semua ukuran bersatuan meter, mengacu tinggi 1,72 m (rasio kepala ±1:6,6).
 */
import * as THREE from '../../vendor/three.module.js';
import { characterMaterial, blobShadowMaterial } from '../world/materials.js';
import { roundedBox } from '../world/geometry.js';
import { batikTex } from '../world/textures.js';

const TAU = Math.PI * 2;

/* ==========================================================================
 * Kerangka ukuran (meter, pada tinggi 1,72)
 * ========================================================================== */
const M = {
  ankle: 0.09,
  knee: 0.47,
  hip: 0.90,       // sendi pinggul
  crotch: 0.79,
  waist: 1.06,
  chest: 1.24,
  shoulder: 1.38,
  neck: 1.44,
  headBase: 1.50,  // pangkal tulang kepala
  chin: 1.47,
  headTop: 1.735,
  footLen: 0.25,
  hipX: 0.082,
  shoulderX: 0.175,
  upperArmLen: 0.28,
  lowerArmLen: 0.245,
};

/* ==========================================================================
 * Loft melingkar. Ring = { y, cx, cz, rx, rz, weights }
 * ========================================================================== */
function loftRings(rings, radial, { capTop = true, capBottom = true } = {}) {
  const positions = [];
  const uvs = [];
  const skinIndex = [];
  const skinWeight = [];
  const indices = [];
  const push = (x, y, z, u, v, w) => {
    positions.push(x, y, z);
    uvs.push(u, v);
    const idx = [0, 0, 0, 0];
    const wt = [0, 0, 0, 0];
    for (let i = 0; i < Math.min(4, w.length); i++) {
      idx[i] = w[i][0];
      wt[i] = w[i][1];
    }
    const sum = wt[0] + wt[1] + wt[2] + wt[3] || 1;
    skinIndex.push(...idx);
    skinWeight.push(wt[0] / sum, wt[1] / sum, wt[2] / sum, wt[3] / sum);
  };
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * TAU;
      push(ring.cx + Math.cos(a) * ring.rx, ring.y, ring.cz + Math.sin(a) * ring.rz,
        j / radial, r / Math.max(1, rings.length - 1), ring.weights);
    }
  }
  for (let r = 0; r < rings.length - 1; r++) {
    for (let j = 0; j < radial; j++) {
      const a = r * radial + j;
      const b = r * radial + ((j + 1) % radial);
      const c = (r + 1) * radial + j;
      const d = (r + 1) * radial + ((j + 1) % radial);
      indices.push(a, c, b, b, c, d);
    }
  }
  const capRing = (ring, top) => {
    const ci = positions.length / 3;
    push(ring.cx, ring.y, ring.cz, 0.5, top ? 1 : 0, ring.weights);
    const base = top ? (rings.length - 1) * radial : 0;
    for (let j = 0; j < radial; j++) {
      const a = base + j;
      const b = base + ((j + 1) % radial);
      if (top) indices.push(ci, a, b);
      else indices.push(ci, b, a);
    }
  };
  if (capTop) capRing(rings[rings.length - 1], true);
  if (capBottom) capRing(rings[0], false);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Ring untuk anggota badan: blend bobot di sekitar sendi (t = jointT). */
function limbRings(points, radii, boneA, boneB, jointT = 0.5, blendZone = 0.16) {
  const rings = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p = points[i];
    const t = n === 1 ? 0 : i / (n - 1);
    const d = (t - jointT) / blendZone;
    let wB = d <= -1 ? 0 : d >= 1 ? 1 : (d + 1) * 0.5;
    wB = wB * wB * (3 - 2 * wB);
    const weights = [];
    if (1 - wB > 0.001) weights.push([boneA, 1 - wB]);
    if (wB > 0.001) weights.push([boneB, wB]);
    rings.push({ y: p.y, cx: p.x, cz: p.z, rx: radii[i].rx, rz: radii[i].rz, weights });
  }
  return rings;
}

function v3(x, y, z) { return new THREE.Vector3(x, y, z); }
function lerpV(a, b, t) { return new THREE.Vector3().lerpVectors(a, b, t); }

/* ==========================================================================
 * Preset penampilan
 * ========================================================================== */
const BASE_PRESET = {
  height: 1.72,
  build: 1.0,
  skin: 0xe8b487,
  hair: 0x241a16,
  hairStyle: 'short',   // short | quiff | bun | long | hijab | cap | peci | toque | bald
  shirt: 0x3f6f9e,
  pants: 0x35414f,
  shoe: 0x2f2318,
  sleeve: 'short',      // short | long | rolled
  skirt: false,
  apron: null,
  hijab: null,
  vest: null,
  scarf: null,
  glasses: false,
  cap: null,
  lanyard: false,
  backpack: false,
  watch: false,
  headphones: false,
  gloves: false,
  bandana: null,
  beard: false,
  moustache: false,
  blush: true,
  eyeColor: 0x3a2216,
  name: 'Warga',
  female: false,
};

export const CHARACTER_PRESETS = {
  mc: {
    name: 'Kamu', height: 1.73, skin: 0xe9b184, hair: 0x241a16, hairStyle: 'quiff',
    shirt: 0x7a4526, shirtTexture: 'batik', pants: 0x3b4a63, lanyard: true,
    backpack: true, watch: true, sleeve: 'short',
  },
  ama: {
    name: 'Ama', female: true, height: 1.61, skin: 0xf0c39a, hair: 0x2b1c14, hairStyle: 'bun',
    shirt: 0xdfeef0, pants: 0x9fc4cb, sleeve: 'short', apron: 0xbfe0e4,
  },
  selly: {
    name: 'Selly', female: true, height: 1.58, skin: 0xeec49b, hair: 0x3a2419, hairStyle: 'long',
    shirt: 0xe4b45a, pants: 0x8a5a3b, sleeve: 'short', apron: 0xd0503f,
  },
  mona: {
    name: 'Mona', female: true, height: 1.63, skin: 0xe3b089, hair: 0x241a16, hairStyle: 'bun',
    shirt: 0x8aa2b8, pants: 0x3f4754, sleeve: 'long', skirt: true, glasses: true,
  },
  ilma: {
    name: 'Ilma', female: true, height: 1.68, skin: 0xe8b78e, hair: 0x1f1814, hairStyle: 'bun',
    shirt: 0xffffff, vest: 0x2f3f5c, pants: 0x2b3340, sleeve: 'long', skirt: true,
  },
  humaira: {
    name: 'Humaira', female: true, height: 1.60, skin: 0xefc7a1, hair: 0x2b2018, hairStyle: 'hijab',
    hijab: 0xc9b6dd, shirt: 0xe7d3a6, pants: 0x6d7f8f, sleeve: 'long', skirt: true,
  },
  raga: {
    name: 'Raga', height: 1.77, skin: 0xd79a6c, hair: 0x241a16, hairStyle: 'short',
    shirt: 0x4a7ba8, pants: 0x35414f, sleeve: 'short', cap: 0x2f5d8a, build: 1.06,
  },
  ardi: {
    name: 'Ardi', height: 1.70, skin: 0xc2875a, hair: 0x2b2018, hairStyle: 'short',
    shirt: 0x7d8a54, pants: 0x4a4038, sleeve: 'rolled', build: 1.05, gloves: true,
  },
  bara: {
    name: 'Bara', height: 1.74, skin: 0xb87a4c, hair: 0x1b1512, hairStyle: 'short',
    shirt: 0x3b4a5c, pants: 0x3b4a5c, sleeve: 'long', build: 1.09, bandana: 0xc85f4f, moustache: true,
  },
  kanz: {
    name: 'Kanz', height: 1.69, skin: 0xe0b083, hair: 0x2b2320, hairStyle: 'quiff',
    shirt: 0x6c6f8a, pants: 0x2f3542, sleeve: 'long', glasses: true, headphones: true, backpack: true,
  },
  pebri: {
    name: 'Pebri', height: 1.72, skin: 0xdc9d6e, hair: 0x241a16, hairStyle: 'short',
    shirt: 0xf2ece0, pants: 0x35414f, sleeve: 'long', apron: 0xc85f4f, build: 1.02,
  },
  zukerbek: {
    name: 'Zukerbek', height: 1.70, skin: 0xd9a172, hair: 0x2b2320, hairStyle: 'short',
    shirt: 0x5c8f8a, shirtTexture: 'batik', vest: 0x3f4a54, pants: 0x2b3340, sleeve: 'long',
    glasses: true, moustache: true, watch: true, build: 1.04,
  },
  warga1: { name: 'Warga', female: true, height: 1.57, skin: 0xe6b184, hair: 0x3a2419, hairStyle: 'long', shirt: 0xc85f4f, pants: 0x6d7f8f, sleeve: 'short', skirt: true },
  warga2: { name: 'Warga', height: 1.71, skin: 0xcf9a6b, hair: 0x241a16, hairStyle: 'peci', shirt: 0x6f9c63, pants: 0x3f4754, sleeve: 'long' },
  warga3: { name: 'Warga', female: true, height: 1.62, skin: 0xefc7a1, hair: 0x2b2018, hairStyle: 'hijab', hijab: 0x8fb89a, shirt: 0xe4b45a, pants: 0x6d7f8f, sleeve: 'long', skirt: true },
  // gelombang E: kolektor pinjaman. Jaket kulit, kacamata, badan lebar.
  togar: {
    name: 'Bang Togar', height: 1.79, skin: 0xc08a5c, hair: 0x14100e, hairStyle: 'short',
    shirt: 0x2a2220, vest: 0x171310, pants: 0x39424f, sleeve: 'long',
    glasses: true, watch: true, build: 1.16, belt: true,
  },
  petani: { name: 'Pak Tani', height: 1.66, skin: 0xb87a4c, hair: 0x2b2320, hairStyle: 'cap', cap: 0xd8c08a, shirt: 0x8a8a5a, pants: 0x4a4038, sleeve: 'rolled', build: 1.02, moustache: true, beard: true },
};

/* ==========================================================================
 * Builder utama
 * ========================================================================== */
export function buildCharacter(presetInput = {}) {
  const cfg = { ...BASE_PRESET, ...presetInput };
  const s = (cfg.height || 1.72) / 1.72;
  const build = cfg.build || 1.0;
  const female = !!cfg.female;
  const femW = female ? 0.94 : 1;   // pinggul/bahu

  const root = new THREE.Group();
  root.name = 'char:' + (cfg.name || 'npc');
  const body = new THREE.Group();
  root.add(body);

  // Semua ukuran diskalakan
  const K = {};
  for (const key of Object.keys(M)) K[key] = M[key] * s;
  const hipX = K.hipX * (female ? 0.95 : 1) * Math.min(build, 1.08);
  const shoulderX = K.shoulderX * (female ? 0.95 : 1) * build;

  /* ------------------------------ tulang ------------------------------ */
  const B = {};
  const boneList = [];
  const mkBone = (name, parent, x, y, z) => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    if (parent) parent.add(b);
    B[name] = b;
    boneList.push(b);
    return b;
  };
  mkBone('hips', null, 0, K.hip, 0);
  mkBone('spine', B.hips, 0, K.waist - K.hip, 0);
  mkBone('chest', B.spine, 0, K.chest - K.waist, 0);
  mkBone('neck', B.chest, 0, K.neck - K.chest, 0);
  mkBone('head', B.neck, 0, K.headBase - K.neck, 0);
  for (const side of ['L', 'R']) {
    const sx = side === 'L' ? 1 : -1;
    mkBone(`shoulder.${side}`, B.chest, sx * 0.03 * s, K.shoulder - K.chest, 0);
    mkBone(`upperArm.${side}`, B[`shoulder.${side}`], sx * (shoulderX - 0.03 * s), 0, 0);
    mkBone(`lowerArm.${side}`, B[`upperArm.${side}`], 0, -K.upperArmLen, 0);
    mkBone(`hand.${side}`, B[`lowerArm.${side}`], 0, -K.lowerArmLen, 0);
    mkBone(`upperLeg.${side}`, B.hips, sx * hipX, 0, 0);
    mkBone(`lowerLeg.${side}`, B[`upperLeg.${side}`], 0, -(K.hip - K.knee), 0);
    mkBone(`foot.${side}`, B[`lowerLeg.${side}`], 0, -(K.knee - K.ankle), 0);
  }
  body.add(B.hips);

  const bi = (n) => boneList.indexOf(B[n]);
  const hipsI = bi('hips'), spineI = bi('spine'), chestI = bi('chest'), neckI = bi('neck'), headI = bi('head');
  const uArmI = { L: bi('upperArm.L'), R: bi('upperArm.R') };
  const lArmI = { L: bi('lowerArm.L'), R: bi('lowerArm.R') };
  const uLegI = { L: bi('upperLeg.L'), R: bi('upperLeg.R') };
  const lLegI = { L: bi('lowerLeg.L'), R: bi('lowerLeg.R') };
  const footI = { L: bi('foot.L'), R: bi('foot.R') };

  /* --------------------- ruang koordinat aksesori --------------------- */
  // Aksesori diberi koordinat "dunia karakter" (y dari lantai), jadi kita geser
  // grup pembungkusnya ke pangkal tulang masing-masing.
  const headSpace = new THREE.Group();
  headSpace.position.y = -K.headBase;
  B.head.add(headSpace);
  const chestSpace = new THREE.Group();
  chestSpace.position.y = -K.chest;
  B.chest.add(chestSpace);

  /* ------------------------------ material ------------------------------ */
  const skinMat = characterMaterial(cfg.skin, 'skin');
  const hairMat = characterMaterial(cfg.hair, 'hair');
  const shirtMat = characterMaterial(cfg.shirt, 'cloth', cfg.shirtTexture === 'batik'
    ? { map: batikMap(), mapKey: 'batik' } : {});
  const pantsMat = characterMaterial(cfg.pants, 'cloth');
  const shoeMat = characterMaterial(cfg.shoe, 'cloth');
  const longSleeve = cfg.sleeve === 'long';
  const rolledSleeve = cfg.sleeve === 'rolled';

  const meshes = [];
  const addSkinned = (geo, mat, name) => {
    const mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.name = name || 'part';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    body.add(mesh);
    meshes.push(mesh);
    return mesh;
  };

  /* -------------------------------- badan -------------------------------- */
  // Pelvis (celana)
  const pelvisRings = [
    { y: K.crotch - 0.03, rx: 0.125, rz: 0.098 },
    { y: K.crotch + 0.04, rx: 0.145, rz: 0.104 },
    { y: K.hip - 0.02, rx: 0.152, rz: 0.108 },
    { y: K.waist - 0.02, rx: 0.146, rz: 0.102 },
  ].map((r) => ({
    y: r.y * 1, cx: 0, cz: 0,
    rx: r.rx * femW * build * s * (female ? 1.02 : 1),
    rz: r.rz * build * s,
    weights: [[hipsI, 1]],
  }));
  addSkinned(loftRings(pelvisRings, 18), cfg.skirt ? skinMat : pantsMat, 'pelvis');

  // Torso (kemeja)
  const torsoProfile = [
    [-0.085, 0.158, 0.112],
    [-0.03, 0.152, 0.107],
    [0.06, 0.150, 0.106],
    [0.15, 0.147, 0.103],   // pinggang
    [0.23, 0.153, 0.107],
    [0.31, 0.161, 0.113],   // dada
    [0.39, 0.165, 0.115],
    [0.45, 0.163, 0.111],   // garis bahu (1,35)
    [0.49, 0.152, 0.104],   // trapezius
    [0.515, 0.116, 0.090],
    [0.53, 0.078, 0.068],   // lubang leher
  ]; // [dy dari pinggul, rx, rz]
  const torsoRings = torsoProfile.map(([dy, rx, rz]) => {
    const y = K.hip + dy * s;
    const w = [];
    if (y < K.waist - 0.05 * s) w.push([hipsI, 1]);
    else if (y < K.waist + 0.06 * s) {
      const t = (y - (K.waist - 0.05 * s)) / (0.11 * s);
      w.push([hipsI, 1 - t], [spineI, t]);
    } else if (y < K.chest - 0.03 * s) w.push([spineI, 1]);
    else if (y < K.chest + 0.08 * s) {
      const t = (y - (K.chest - 0.03 * s)) / (0.11 * s);
      w.push([spineI, 1 - t], [chestI, t]);
    } else w.push([chestI, 1]);
    return {
      y, cx: 0, cz: dy > 0.24 ? -0.004 * s : 0,
      rx: rx * femW * build * s * (female ? 0.98 : 1),
      rz: rz * build * s,
      weights: w,
    };
  });
  addSkinned(loftRings(torsoRings, 18), shirtMat, 'torso');

  // Leher
  const neckRings = [];
  for (let i = 0; i <= 2; i++) {
    const t = i / 2;
    neckRings.push({
      y: K.chest + 0.15 * s + t * 0.09 * s,
      cx: 0, cz: 0,
      rx: (0.052 - t * 0.004) * build * s,
      rz: (0.048 - t * 0.003) * build * s,
      weights: [[chestI, 1 - t], [neckI, t * 0.7], [headI, t * 0.3]],
    });
  }
  addSkinned(loftRings(neckRings, 12), skinMat, 'neck');

  /* -------------------------------- kepala -------------------------------- */
  const headC = K.chin + 0.13 * s; // pusat tengkorak ±1,60
  const headProfile = [
    [-0.135, 0.050, 0.062],  // dagu
    [-0.110, 0.080, 0.090],  // rahang
    [-0.075, 0.095, 0.102],  // mulut
    [-0.030, 0.104, 0.108],  // pipi / mata
    [0.015, 0.108, 0.110],   // pelipis
    [0.060, 0.104, 0.106],   // ubun-ubun
    [0.100, 0.084, 0.088],
    [0.125, 0.042, 0.050],
  ];
  const headRings = headProfile.map(([dy, rx, rz]) => ({
    y: headC + dy * s,
    cx: 0,
    cz: dy < 0 ? 0.006 * s : 0,
    rx: rx * s * (female ? 0.98 : 1),
    rz: rz * s,
    weights: [[headI, 1]],
  }));
  addSkinned(loftRings(headRings, 18), skinMat, 'head');

  // telinga
  for (const sx of [1, -1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.026 * s, 8, 6), skinMat);
    ear.scale.set(0.55, 1.15, 0.8);
    ear.position.set(sx * 0.106 * s, headC - 0.008 * s, 0.004 * s);
    ear.castShadow = true;
    headSpace.add(ear);
  }

  /* -------------------------------- lengan -------------------------------- */
  const sleeveSkin = longSleeve || rolledSleeve; // sampai mana kain menutup
  for (const side of ['L', 'R']) {
    const sx = side === 'L' ? 1 : -1;
    const S = v3(sx * shoulderX, K.shoulder, 0);
    const E = v3(sx * shoulderX, K.shoulder - K.upperArmLen, 0);
    const W = v3(sx * shoulderX, K.shoulder - K.upperArmLen - K.lowerArmLen, 0);

    const pts = [S];
    for (let i = 1; i <= 4; i++) pts.push(lerpV(S, E, i / 4));
    for (let i = 1; i <= 5; i++) pts.push(lerpV(E, W, i / 5));

    const radii = pts.map((p, i) => {
      const t = i / (pts.length - 1);
      let r;
      if (t < 0.45) r = 0.058 - t * 0.035;                        // lengan atas
      else r = 0.041 + Math.sin((t - 0.45) * Math.PI * 0.9) * 0.012 - (t - 0.45) * 0.012;
      r *= build * s * (female ? 0.88 : 1);
      return { rx: r, rz: r * 0.96 };
    });

    const ringsArms = limbRings(pts, radii, uArmI[side], lArmI[side], 0.47, 0.17);
    ringsArms[0].weights = [[chestI, 0.45], [uArmI[side], 0.55]];

    if (sleeveSkin) {
      addSkinned(loftRings(ringsArms, 12, { capTop: true, capBottom: false }), shirtMat, `arm.${side}`);
    } else {
      // lengan baju pendek: lengan atas berkain, lengan bawah berkulit
      const cut = Math.floor(pts.length * 0.42);
      addSkinned(loftRings(ringsArms.slice(0, cut + 1), 12, { capTop: true, capBottom: false }), shirtMat, `sleeve.${side}`);
      addSkinned(loftRings(ringsArms.slice(cut), 12, { capTop: false, capBottom: false }), skinMat, `arm.${side}`);
    }

    // deltoid (bahu membulat)
    const deltoidGeo = new THREE.SphereGeometry(0.064 * s * build * (female ? 0.92 : 1), 14, 12);
    deltoidGeo.scale(1.0, 1.18, 1.05);
    deltoidGeo.translate(0, 0, 0);
    const deltoid = new THREE.SkinnedMesh(deltoidGeo, shirtMat);
    deltoid.name = `deltoid.${side}`;
    deltoid.castShadow = true;
    deltoid.receiveShadow = true;
    deltoid.frustumCulled = false;
    // bobot: 65% lengan atas, 35% dada supaya bahu ikut bergerak halus
    {
      const g = deltoid.geometry;
      const n = g.attributes.position.count;
      const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        si[i * 4] = uArmI[side]; sw[i * 4] = 0.7;
        si[i * 4 + 1] = chestI; sw[i * 4 + 1] = 0.3;
      }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    }
    // posisi: sendi bahu, dibakar ke geometri
    deltoid.geometry.translate(sx * shoulderX, K.shoulder - 0.012 * s, 0);
    body.add(deltoid);
    meshes.push(deltoid);

    // tangan
    const handRings = [];
    for (let i = 0; i <= 3; i++) {
      const t = i / 3;
      handRings.push({
        y: W.y - t * 0.105 * s,
        cx: sx * shoulderX + sx * 0.004 * s,
        cz: 0.004 * s,
        rx: (0.036 - t * 0.004) * s * build,
        rz: (0.026 - t * 0.004) * s * build,
        weights: [[bi(`hand.${side}`), 1]],
      });
    }
    addSkinned(loftRings(handRings, 10), skinMat, `hand.${side}`);
    // ibu jari
    const thumbGeo = new THREE.CapsuleGeometry(0.014 * s, 0.03 * s, 3, 8);
    thumbGeo.rotateZ(sx * 0.9);
    thumbGeo.translate(sx * (shoulderX - 0.028 * s), W.y - 0.03 * s, 0.012 * s);
    const thumb = attachSkinnedToBone(thumbGeo, body, bi(`hand.${side}`), skinMat);
    thumb.name = `thumb.${side}`;
    meshes.push(thumb);

    // jam tangan
    if (cfg.watch && side === 'L') {
      const g = new THREE.CylinderGeometry(0.038 * s, 0.038 * s, 0.018 * s, 12);
      g.translate(sx * shoulderX, W.y + 0.05 * s, 0);
      const m = attachSkinnedToBone(g, body, lArmI[side], characterMaterial(0x2a2a30, 'metal'));
      m.name = 'watch';
      meshes.push(m);
    }
    if (cfg.gloves) {
      const g = roundedBox(0.072 * s, 0.085 * s, 0.055 * s, 0.02 * s, 2);
      g.translate(sx * shoulderX, W.y - 0.05 * s, 0.004 * s);
      const m = attachSkinnedToBone(g, body, bi(`hand.${side}`), characterMaterial(0x8a6b3a, 'cloth'));
      m.name = `glove.${side}`;
      meshes.push(m);
    }
  }

  /* -------------------------------- kaki -------------------------------- */
  for (const side of ['L', 'R']) {
    const sx = side === 'L' ? 1 : -1;
    const Hj = v3(sx * hipX, K.hip, 0);
    const Kn = v3(sx * hipX * 0.96, K.knee, 0.006 * s);
    const Ak = v3(sx * hipX * 0.92, K.ankle, 0);
    const pts = [Hj];
    for (let i = 1; i <= 4; i++) pts.push(lerpV(Hj, Kn, i / 4));
    for (let i = 1; i <= 4; i++) pts.push(lerpV(Kn, Ak, i / 4));
    const radii = pts.map((p, i) => {
      const t = i / (pts.length - 1);
      let r;
      if (t < 0.5) r = 0.086 - t * 0.056;                          // paha → lutut
      else {
        const c = (t - 0.5) / 0.5;
        r = 0.048 + Math.sin(c * Math.PI * 0.85) * 0.014 - c * 0.014; // betis → pergelangan
      }
      return { rx: r * build * s * (female ? 0.96 : 1), rz: r * 0.95 * build * s };
    });
    const legRings = limbRings(pts, radii, uLegI[side], lLegI[side], 0.5, 0.16);
    legRings[0].weights = [[hipsI, 0.5], [uLegI[side], 0.5]];
    addSkinned(loftRings(legRings, 14, { capTop: true, capBottom: false }),
      cfg.skirt ? skinMat : pantsMat, `leg.${side}`);

    // sepatu + sol
    const shoeGeo = roundedBox(0.094 * s, 0.085 * s, K.footLen, 0.034 * s, 2);
    shoeGeo.translate(sx * hipX * 0.92, K.ankle - 0.022 * s, 0.062 * s);
    const shoeMesh = attachSkinnedToBone(shoeGeo, body, footI[side], shoeMat);
    shoeMesh.name = `shoe.${side}`;
    meshes.push(shoeMesh);

    const soleGeo = roundedBox(0.098 * s, 0.026 * s, K.footLen * 1.03, 0.012 * s, 2);
    soleGeo.translate(sx * hipX * 0.92, K.ankle - 0.058 * s, 0.062 * s);
    const soleMesh = attachSkinnedToBone(soleGeo, body, footI[side], characterMaterial(0xefe6d2, 'cloth'));
    soleMesh.name = `sole.${side}`;
    meshes.push(soleMesh);
  }

  /* ------------------------------- pakaian ------------------------------- */
  if (cfg.skirt) {
    // rok: melebar dari pinggul, ujungnya ikut tulang paha
    const skirtRings = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      const y = K.hip + 0.02 * s - t * (K.hip - K.knee * 0.72);
      const w = t < 0.3
        ? [[hipsI, 1]]
        : [[hipsI, 1 - (t - 0.3) * 0.6], [uLegI.L, Math.min(0.4, (t - 0.3) * 0.67)], [uLegI.R, Math.min(0.4, (t - 0.3) * 0.67)]];
      skirtRings.push({
        y, cx: 0, cz: 0,
        rx: (0.155 + t * 0.085) * build * s * femW,
        rz: (0.112 + t * 0.07) * build * s,
        weights: w,
      });
    }
    addSkinned(loftRings(skirtRings, 20, { capTop: false, capBottom: false }), pantsMat, 'skirt');
  }

  if (cfg.vest) {
    const vestMat = characterMaterial(cfg.vest, 'cloth');
    const vestRings = torsoRings.slice(2, 7).map((r) => ({
      ...r,
      rx: r.rx + 0.012 * s,
      rz: r.rz + 0.012 * s,
    }));
    addSkinned(loftRings(vestRings, 18, { capTop: false, capBottom: false }), vestMat, 'vest');
  }

  if (cfg.apron) {
    const apronMat = characterMaterial(cfg.apron, 'cloth');
    const apron = new THREE.Mesh(roundedBox(0.29 * s, 0.5 * s, 0.016 * s, 0.02 * s, 2), apronMat);
    apron.position.set(0, K.hip + 0.11 * s, 0.112 * s);
    chestSpace.add(apron);
    apron.castShadow = true;
    const bib = new THREE.Mesh(roundedBox(0.2 * s, 0.16 * s, 0.014 * s, 0.012 * s, 2), apronMat);
    bib.position.set(0, K.chest - 0.03 * s, 0.116 * s);
    chestSpace.add(bib);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.055 * s, 0.007 * s, 4, 12, Math.PI), apronMat);
    strap.position.set(0, K.neck - 0.01 * s, 0.09 * s);
    strap.rotation.z = Math.PI;
    chestSpace.add(strap);
  }

  /* -------------------------------- rambut -------------------------------- */
  const hairGroup = new THREE.Group();
  hairGroup.position.y = -K.headBase;
  B.head.add(hairGroup);
  const hx = 0.107 * s, hy = 0.118 * s, hz = 0.108 * s;
  const style = cfg.hairStyle;
  const addHair = (geo, mat = hairMat, group = hairGroup) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  const hasHair = style !== 'hijab' && !cfg.hijab;

  if (hasHair && style !== 'bald') {
    // "helm" rambut: menutup atas, samping, dan belakang; terbuka di wajah
    const helmet = new THREE.SphereGeometry(1, 26, 18, Math.PI * 0.63, Math.PI * 1.74, 0, Math.PI * 0.66);
    helmet.scale(hx * 1.085, hy * 1.075, hz * 1.09);
    helmet.translate(0, headC + 0.004 * s, -0.006 * s);
    addHair(helmet);
    // tutup atas + garis rambut di dahi
    const crown = new THREE.SphereGeometry(1, 22, 12, 0, TAU, 0, Math.PI * 0.34);
    crown.scale(hx * 1.09, hy * 1.08, hz * 1.095);
    crown.translate(0, headC + 0.004 * s, -0.004 * s);
    addHair(crown);
    // tengkuk
    const nape = new THREE.SphereGeometry(1, 14, 10, 0, TAU, Math.PI * 0.42, Math.PI * 0.4);
    nape.scale(hx * 0.9, hy * 0.62, hz * 0.72);
    nape.translate(0, headC - 0.04 * s, -0.05 * s);
    addHair(nape);
  }

  if (style === 'short' || style === 'quiff' || style === 'cap' || style === 'peci' || style === 'toque') {
    // poni di atas alis
    const bang = new THREE.SphereGeometry(1, 14, 8, 0, TAU, 0, Math.PI * 0.42);
    bang.scale(hx * 0.98, 0.032 * s + hy * 0.16, hz * 0.52);
    bang.translate(0, headC + 0.075 * s, 0.062 * s);
    addHair(bang);
    if (style === 'quiff') {
      const q = new THREE.SphereGeometry(1, 14, 10);
      q.scale(hx * 0.6, hy * 0.36, hz * 0.5);
      q.rotateZ(-0.22);
      q.translate(0.014 * s, headC + 0.115 * s, 0.038 * s);
      addHair(q);
    }
  }
  if (style === 'bun') {
    const bun = new THREE.SphereGeometry(1, 14, 12);
    bun.scale(0.055 * s, 0.052 * s, 0.05 * s);
    bun.translate(0, headC + 0.055 * s, -0.115 * s);
    addHair(bun);
    const bang = new THREE.SphereGeometry(1, 14, 8, 0, TAU, 0, Math.PI * 0.4);
    bang.scale(hx * 0.96, hy * 0.3, hz * 0.5);
    bang.translate(0, headC + 0.072 * s, 0.06 * s);
    addHair(bang);
  }
  if (style === 'long') {
    const fall = new THREE.CapsuleGeometry(0.075 * s, 0.2 * s, 4, 12);
    fall.scale(1.15, 1, 0.75);
    fall.translate(0, headC - 0.09 * s, -0.045 * s);
    addHair(fall);
    const sideL = new THREE.CapsuleGeometry(0.03 * s, 0.11 * s, 3, 8);
    sideL.translate(0.088 * s, headC - 0.06 * s, 0.015 * s);
    addHair(sideL);
    const sideR = sideL.clone();
    sideR.translate(-0.176 * s, 0, 0);
    addHair(sideR);
    const bang = new THREE.SphereGeometry(1, 14, 8, 0, TAU, 0, Math.PI * 0.4);
    bang.scale(hx * 0.98, hy * 0.34, hz * 0.55);
    bang.translate(0, headC + 0.07 * s, 0.058 * s);
    addHair(bang);
  }

  /* hijab */
  if (style === 'hijab' || cfg.hijab) {
    const hijabMat = characterMaterial(cfg.hijab || 0xd7c3b6, 'cloth');
    const hood = new THREE.SphereGeometry(1, 22, 16);
    hood.scale(hx * 1.08, hy * 1.14, hz * 1.1);
    hood.translate(0, headC - 0.002 * s, -0.008 * s);
    addHair(hood, hijabMat);
    // buka area wajah: lempeng kain di dahi & bawah dagu
    const brow = new THREE.SphereGeometry(1, 16, 8, 0, TAU, 0, Math.PI * 0.34);
    brow.scale(hx * 1.06, hy * 1.0, hz * 1.06);
    brow.translate(0, headC + 0.03 * s, 0.004 * s);
    addHair(brow, hijabMat);
    const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.115 * s, 0.185 * s, 0.34 * s, 20, 1, true), hijabMat);
    drape.material.side = THREE.DoubleSide;
    drape.position.set(0, K.neck - 0.13 * s, -0.012 * s);
    chestSpace.add(drape);
    drape.castShadow = true;
  }

  if (style === 'cap' || cfg.cap) {
    const capMat = characterMaterial(cfg.cap || 0x2f5d8a, 'cloth');
    const dome = new THREE.SphereGeometry(1, 18, 12, 0, TAU, 0, Math.PI * 0.5);
    dome.scale(hx * 1.06, hy * 0.78, hz * 1.05);
    dome.translate(0, headC + 0.045 * s, 0);
    addHair(dome, capMat);
    const brim = new THREE.CylinderGeometry(0.092 * s, 0.092 * s, 0.012 * s, 16, 1, false, -Math.PI / 2, Math.PI);
    brim.scale(1.08, 1, 1.3);
    brim.translate(0, headC + 0.05 * s, 0.07 * s);
    addHair(brim, capMat);
  }
  if (style === 'peci') {
    const peci = new THREE.CylinderGeometry(0.086 * s, 0.094 * s, 0.07 * s, 18);
    peci.translate(0, headC + 0.1 * s, 0);
    addHair(peci, characterMaterial(0x1d1a1a, 'cloth'));
  }
  if (style === 'toque') {
    const tq = new THREE.CylinderGeometry(0.094 * s, 0.088 * s, 0.12 * s, 16);
    tq.translate(0, headC + 0.11 * s, 0);
    addHair(tq, characterMaterial(0xf7f2e6, 'cloth'));
    const band = new THREE.CylinderGeometry(0.092 * s, 0.092 * s, 0.028 * s, 16);
    band.translate(0, headC + 0.055 * s, 0);
    addHair(band, characterMaterial(0xf7f2e6, 'cloth'));
  }
  if (cfg.bandana) {
    const b = new THREE.CylinderGeometry(0.1 * s, 0.1 * s, 0.04 * s, 16);
    b.translate(0, headC + 0.062 * s, 0);
    addHair(b, characterMaterial(cfg.bandana, 'cloth'));
  }

  /* --------------------------------- wajah --------------------------------- */
  const faceGroup = new THREE.Group();
  faceGroup.position.y = -K.headBase;
  B.head.add(faceGroup);

  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xfaf6ef });
  const irisMat = new THREE.MeshBasicMaterial({ color: cfg.eyeColor || 0x3a2216 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x120b07 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const browMat = characterMaterial(cfg.hair, 'hair');
  const lipMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(cfg.skin).lerp(new THREE.Color(0xa8453f), 0.55).getHex(),
  });

  const eyeY = headC + 0.012 * s;
  const eyeZ = 0.0975 * s;
  const eyeMeshes = [];
  for (const sx of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(sx * 0.043 * s, eyeY, eyeZ);
    g.rotation.y = sx * 0.3;
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.021 * s, 10, 8), eyeWhiteMat);
    white.scale.set(1.15, 0.85, 0.45);
    g.add(white);
    eyeMeshes.push({ group: g, white, baseScale: white.scale.clone() });
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0128 * s, 10, 8), irisMat);
    iris.scale.set(1, 1, 0.35);
    iris.position.z = 0.0055 * s;
    g.add(iris);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0068 * s, 8, 6), pupilMat);
    pupil.scale.set(1, 1, 0.35);
    pupil.position.z = 0.0078 * s;
    g.add(pupil);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0026 * s, 6, 4), glintMat);
    glint.position.set(sx * -0.0035 * s, 0.0042 * s, 0.0094 * s);
    g.add(glint);
    faceGroup.add(g);

    // alis
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.034 * s, 0.0065 * s, 0.007 * s), browMat);
    brow.position.set(sx * 0.041 * s, eyeY + 0.027 * s, eyeZ * 0.95);
    brow.rotation.z = sx * 0.14;
    faceGroup.add(brow);
  }

  // hidung
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.013 * s, 8, 6), skinMat);
  nose.scale.set(0.8, 1.0, 1.0);
  nose.position.set(0, headC - 0.038 * s, 0.101 * s);
  faceGroup.add(nose);

  // mulut
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.019 * s, 0.0042 * s, 4, 12, Math.PI), lipMat);
  mouth.rotation.z = Math.PI;
  mouth.position.set(0, headC - 0.075 * s, 0.0935 * s);
  faceGroup.add(mouth);

  // pipi merona
  if (cfg.blush) {
    const blushMat = new THREE.MeshBasicMaterial({ color: 0xff8d7d, transparent: true, opacity: 0.18, depthWrite: false });
    for (const sx of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.021 * s, 8, 6), blushMat);
      b.scale.set(1.1, 0.75, 0.3);
      b.position.set(sx * 0.064 * s, headC - 0.05 * s, 0.088 * s);
      faceGroup.add(b);
    }
  }
  if (cfg.moustache) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.045 * s, 0.01 * s, 0.012 * s), browMat);
    m.position.set(0, headC - 0.058 * s, 0.0975 * s);
    faceGroup.add(m);
  }
  if (cfg.beard) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.046 * s, 10, 8), browMat);
    b.scale.set(0.98, 0.62, 0.62);
    b.position.set(0, headC - 0.1 * s, 0.052 * s);
    faceGroup.add(b);
  }
  if (cfg.glasses) {
    const gm = characterMaterial(0x24242a, 'metal');
    for (const sx of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0175 * s, 0.003 * s, 4, 14), gm);
      ring.position.set(sx * 0.04 * s, eyeY, eyeZ + 0.006 * s);
      ring.rotation.y = sx * 0.3;
      faceGroup.add(ring);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.026 * s, 0.004 * s, 0.004 * s), gm);
    bridge.position.set(0, eyeY + 0.003 * s, eyeZ + 0.011 * s);
    faceGroup.add(bridge);
  }

  /* ------------------------------- aksesori ------------------------------- */
  if (cfg.headphones) {
    const hm = characterMaterial(0x24242a, 'metal');
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.104 * s, 0.011 * s, 5, 18, Math.PI), hm);
    band.position.set(0, K.neck - 0.01 * s, -0.012 * s);
    chestSpace.add(band);
    for (const sx of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.036 * s, 0.03 * s, 0.028 * s, 12), hm);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(sx * 0.104 * s, K.neck - 0.018 * s, -0.012 * s);
      chestSpace.add(cup);
    }
  }
  if (cfg.lanyard) {
    const red = characterMaterial(0xd9402f, 'cloth');
    for (const sx of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.013 * s, 0.3 * s, 0.006 * s), red);
      strap.position.set(sx * 0.036 * s, K.chest + 0.025 * s, 0.108 * s);
      strap.rotation.z = sx * 0.1;
      chestSpace.add(strap);
    }
    const card = new THREE.Mesh(roundedBox(0.07 * s, 0.095 * s, 0.01 * s, 0.004 * s, 1),
      characterMaterial(0xf7f2e6, 'cloth'));
    card.position.set(0, K.chest - 0.13 * s, 0.112 * s);
    chestSpace.add(card);
    card.castShadow = true;
  }
  if (cfg.backpack) {
    const bagMat = characterMaterial(0x2f6f66, 'cloth');
    const bag = new THREE.Mesh(roundedBox(0.26 * s, 0.34 * s, 0.14 * s, 0.05 * s, 2), bagMat);
    bag.position.set(0, K.chest - 0.02 * s, -0.19 * s);
    chestSpace.add(bag);
    bag.castShadow = true;
    for (const sx of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.032 * s, 0.36 * s, 0.012 * s), bagMat);
      strap.position.set(sx * 0.08 * s, K.chest + 0.06 * s, 0.104 * s);
      strap.rotation.x = -0.04;
      chestSpace.add(strap);
    }
  }

  /* ------------------------- bayangan blob di kaki ------------------------- */
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(0.8 * s, 0.8 * s), blobShadowMaterial(0.3));
  blob.name = 'blobShadow';
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.014;
  blob.renderOrder = 2;
  root.add(blob);

  /* --------------------------- skeleton & bind --------------------------- */
  body.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(boneList);
  const bindMatrix = new THREE.Matrix4();
  for (const m of meshes) {
    if (!m.isSkinnedMesh) continue;
    // Mode "attached" (bawaan three): bindMatrixInverse ikut matriks dunia mesh,
    // jadi transformasi root tidak terhitung dua kali saat rig dipindah.
    m.bind(skeleton, bindMatrix);
  }
  root.updateMatrixWorld(true);

  return {
    root,
    body,
    skeleton,
    bones: B,
    boneList,
    meshes,
    dims: {
      hip: K.hip,
      knee: K.knee,
      ankle: K.ankle,
      hipX,
      shoulderX,
      shoulder: K.shoulder,
      chest: K.chest,
      neck: K.neck,
      headBase: K.headBase,
      upperArm: K.upperArmLen,
      lowerArm: K.lowerArmLen,
      thigh: K.hip - K.knee,
      shin: K.knee - K.ankle,
      headCenter: headC,
      scale: s,
      build,
    },
    head: B.head,
    headGroup: faceGroup,
    hairGroup,
    eyes: eyeMeshes,
    mouth,
    preset: cfg,
    name: cfg.name,
    isFemale: female,
    height: cfg.height,
  };
}

/* ==========================================================================
 * Utilitas
 * ========================================================================== */
function attachSkinnedToBone(geometry, parentGroup, boneIndex, material) {
  const geo = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  const count = geo.attributes.position.count;
  const si = new Uint16Array(count * 4);
  const sw = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    si[i * 4] = boneIndex;
    sw[i * 4] = 1;
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const skinned = new THREE.SkinnedMesh(geo, material);
  skinned.castShadow = true;
  skinned.receiveShadow = true;
  skinned.frustumCulled = false;
  parentGroup.add(skinned);
  return skinned;
}

function batikMap() {
  try {
    return batikTex('#7a4526', '#ecd9ac').map;
  } catch (e) {
    return null;
  }
}
