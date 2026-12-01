/**
 * props.js — properti dunia: pohon, tiang listrik, kendaraan, warung tenda,
 * bangku, pot, kucing, bendera, dan lain-lain. Semua dibulatkan & murah.
 */
import * as THREE from '../../vendor/three.module.js';
import { M } from './materials.js';
import {
  roundedBox, roundedBoxUV, mergeGeometries, blobGeometry, tubePath, squashedSphere,
  signPanelGeometry,
} from './geometry.js';
import { signTex } from './textures.js';
import { uvScale } from './context.js';

const TAU = Math.PI * 2;

function grp(...children) {
  const g = new THREE.Group();
  for (const c of children) if (c) g.add(c);
  return g;
}

function mesh(geo, mat, x = 0, y = 0, z = 0, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}

/* ============================================================================
 * Tumbuhan
 * ========================================================================== */
export function palmTree(w, x, z, opts = {}) {
  const rng = w.rng;
  const h = opts.height ?? rng.range(5.6, 7.4);
  const lean = opts.lean ?? rng.range(-0.14, 0.14);
  const leanZ = rng.range(-0.12, 0.12);
  const g = new THREE.Group();
  const seg = 7;
  const pts = [], radii = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    pts.push(new THREE.Vector3(lean * h * t * t, t * h, leanZ * h * t * t));
    radii.push(0.26 * (1 - t * 0.55) + 0.04);
  }
  const trunk = mesh(tubePath(pts, radii, 8), M.trunk());
  g.add(trunk);
  // cincin batang
  const rings = [];
  for (let i = 1; i < seg; i++) {
    const t = i / seg;
    const ring = new THREE.TorusGeometry(0.24 * (1 - t * 0.55) + 0.045, 0.03, 4, 10);
    ring.rotateX(Math.PI / 2);
    ring.translate(lean * h * t * t, t * h, leanZ * h * t * t);
    rings.push(ring);
  }
  g.add(mesh(mergeGeometries(rings), M.trunkDark(), 0, 0, 0, false));
  // daun: pelepah lebar melengkung (bukan tabung tipis)
  const top = new THREE.Vector3(lean * h, h, leanZ * h);
  const leafGeos = [];
  const nLeaf = 10;
  for (let i = 0; i < nLeaf; i++) {
    const a = (i / nLeaf) * TAU + rng.range(-0.14, 0.14);
    const len = rng.range(1.8, 2.6);
    const width = rng.range(0.36, 0.5);
    const droop = rng.range(0.75, 1.25);
    const segs = 7;
    const verts = [];
    const idx = [];
    for (let k = 0; k <= segs; k++) {
      const t = k / segs;
      const cx = top.x + Math.cos(a) * len * t;
      const cz = top.z + Math.sin(a) * len * t;
      const cy = top.y + Math.sin(t * Math.PI * 0.42) * 0.42 - droop * t * t;
      const w = width * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.85) * (1 - t * 0.35);
      const px = -Math.sin(a), pz = Math.cos(a);
      // tulang daun sedikit naik di tengah (V fold)
      verts.push(cx + px * w, cy, cz + pz * w);
      verts.push(cx, cy + 0.045, cz);
      verts.push(cx - px * w, cy, cz - pz * w);
    }
    for (let k = 0; k < segs; k++) {
      const b = k * 3;
      idx.push(b, b + 3, b + 1, b + 1, b + 3, b + 4);
      idx.push(b + 1, b + 4, b + 2, b + 2, b + 4, b + 5);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((verts.length / 3) * 2), 2));
    leafGeos.push(geo);
  }
  const leafMat = M.leafPalm();
  leafMat.side = THREE.DoubleSide;
  const leaves = mesh(mergeGeometries(leafGeos), leafMat);
  g.add(leaves);
  // kelapa
  const nuts = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    const nut = new THREE.SphereGeometry(0.17, 8, 6);
    nut.translate(top.x + Math.cos(a) * 0.24, top.y - 0.18, top.z + Math.sin(a) * 0.24);
    nuts.push(nut);
  }
  g.add(mesh(mergeGeometries(nuts), M.orange(), 0, 0, 0, false));
  g.position.set(x, 0, z);
  w.blockCircle(x, z, 0.55);
  return g;
}

export function broadTree(w, x, z, opts = {}) {
  const rng = w.rng;
  const h = opts.height ?? rng.range(3.0, 4.2);
  const scale = opts.scale ?? 1;
  const g = new THREE.Group();
  const trunkGeo = tubePath(
    [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.08, h * 0.5, 0.02), new THREE.Vector3(-0.05, h, 0)],
    [0.28 * scale, 0.2 * scale, 0.14 * scale],
    8
  );
  g.add(mesh(trunkGeo, M.trunk()));
  // cabang
  const branches = [];
  for (let i = 0; i < 3; i++) {
    const a = rng.range(0, TAU);
    const p0 = new THREE.Vector3(0.02, h * 0.72, 0);
    const p1 = new THREE.Vector3(Math.cos(a) * 0.9 * scale, h * 1.1, Math.sin(a) * 0.9 * scale);
    branches.push(tubePath([p0, p1], [0.11 * scale, 0.06 * scale], 5));
  }
  g.add(mesh(mergeGeometries(branches), M.trunkDark(), 0, 0, 0, false));
  // kanopi: 5 gumpalan
  const canopyMat = opts.mat ?? M.leaf();
  const blobs = [];
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rng.range(-0.3, 0.3);
    const r = i === 0 ? 1.35 * scale : rng.range(0.85, 1.15) * scale;
    const geo = blobGeometry(r, 2, 0.22, i + 4, 0.82);
    const dist = i === 0 ? 0 : rng.range(0.7, 1.15) * scale;
    geo.translate(Math.cos(a) * dist, h + rng.range(0.15, 0.7) * scale, Math.sin(a) * dist);
    blobs.push(geo);
  }
  g.add(mesh(mergeGeometries(blobs), canopyMat));
  g.position.set(x, 0, z);
  g.rotation.y = rng.range(0, TAU);
  w.blockCircle(x, z, 0.6 * scale);
  return g;
}

export function banyanTree(w, x, z) {
  const g = new THREE.Group();
  const scale = 1.35;
  g.add(mesh(tubePath(
    [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.1, 1.6, 0.1), new THREE.Vector3(0.2, 3.0, 0)],
    [0.55, 0.4, 0.26], 10
  ), M.trunk()));
  // akar gantung
  const roots = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + w.rng.range(-0.2, 0.2);
    const r = w.rng.range(1.4, 2.8);
    const h = w.rng.range(1.6, 3.0);
    const root = tubePath([
      new THREE.Vector3(0.2 + Math.cos(a) * r, 3.1, Math.sin(a) * r),
      new THREE.Vector3(0.2 + Math.cos(a) * (r + 0.15), h * 0.5, Math.sin(a) * (r + 0.15)),
      new THREE.Vector3(0.2 + Math.cos(a) * (r + 0.25), 0.05, Math.sin(a) * (r + 0.25)),
    ], [0.07, 0.06, 0.09], 5);
    roots.push(root);
  }
  g.add(mesh(mergeGeometries(roots), M.trunkDark(), 0, 0, 0, false));
  // kanopi lebar
  const blobs = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    const r = i === 0 ? 2.6 : w.rng.range(1.7, 2.3);
    const geo = blobGeometry(r, 2, 0.26, i + 21, 0.7);
    const d = i === 0 ? 0 : w.rng.range(1.4, 2.4);
    geo.translate(Math.cos(a) * d, 4.2 + w.rng.range(-0.1, 0.8), Math.sin(a) * d);
    blobs.push(geo);
  }
  g.add(mesh(mergeGeometries(blobs), M.leafDark()));
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  w.blockCircle(x, z, 1.15 * scale);
  return g;
}

export function bananaPlant(w, x, z, scale = 1) {
  const g = new THREE.Group();
  const h = 1.9 * scale;
  g.add(mesh(tubePath(
    [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.06, h * 0.6, 0), new THREE.Vector3(0.02, h, 0)],
    [0.1 * scale, 0.09 * scale, 0.07 * scale], 6
  ), M.trunkDark()));
  const leaves = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + w.rng.range(-0.2, 0.2);
    const len = w.rng.range(1.0, 1.5) * scale;
    const geo = new THREE.PlaneGeometry(len, 0.42 * scale, 4, 1);
    const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const t = pos.getX(k) / len + 0.5;
      pos.setY(k, pos.getY(k) * (1 - t * 0.55) - Math.pow(t, 2) * 0.35);
      pos.setZ(k, Math.sin(t * Math.PI) * 0.16);
    }
    geo.computeVertexNormals();
    geo.rotateX(-0.35);
    geo.rotateY(a);
    geo.translate(0.02 + Math.cos(a) * len * 0.42, h - 0.06, Math.sin(a) * len * 0.42);
    geo.scale(1, 1, 1);
    leaves.push(geo);
  }
  const leafMesh = mesh(mergeGeometries(leaves), M.leafBanana());
  leafMesh.material.side = THREE.DoubleSide;
  g.add(leafMesh);
  // buah
  const fruit = [];
  for (let i = 0; i < 5; i++) {
    const geo = new THREE.CapsuleGeometry(0.045 * scale, 0.16 * scale, 3, 6);
    geo.rotateZ(0.4 + i * 0.12);
    geo.translate(0.12 + i * 0.05, h - 0.35 - i * 0.03, 0.12);
    fruit.push(geo);
  }
  g.add(mesh(mergeGeometries(fruit), M.yellow(), 0, 0, 0, false));
  g.position.set(x, 0, z);
  w.blockCircle(x, z, 0.4 * scale);
  return g;
}

export function bush(w, x, z, scale = 1, mat) {
  const geo = blobGeometry(0.55 * scale, 1, 0.3, Math.floor(x * 3 + z * 7), 0.8);
  const m = mesh(geo, mat ?? M.leaf(), 0, 0.42 * scale, 0);
  const g = grp(m);
  g.position.set(x, 0, z);
  return g;
}

export function flowerBed(w, x, z, size = 1.6) {
  const g = new THREE.Group();
  const soil = mesh(new THREE.CylinderGeometry(size / 2, size / 2 * 0.92, 0.24, 12), M.soilDark(), 0, 0.1, 0);
  g.add(soil);
  const mats = [M.flowerRed(), M.flowerPink(), M.flowerYellow(), M.flowerWhite(), M.flowerPurple()];
  const flowers = new Map();
  const leafGeos = [];
  for (let i = 0; i < 16; i++) {
    const a = w.rng.range(0, TAU);
    const r = Math.sqrt(w.rng()) * (size / 2 - 0.16);
    const fx = Math.cos(a) * r, fz = Math.sin(a) * r;
    const h = w.rng.range(0.16, 0.34);
    const stem = new THREE.CylinderGeometry(0.014, 0.018, h, 4);
    stem.translate(fx, 0.22 + h / 2, fz);
    leafGeos.push(stem);
    const bloom = new THREE.SphereGeometry(0.07, 6, 4);
    bloom.scale(1, 0.7, 1);
    bloom.translate(fx, 0.22 + h + 0.03, fz);
    const matIdx = i % mats.length;
    if (!flowers.has(matIdx)) flowers.set(matIdx, []);
    flowers.get(matIdx).push(bloom);
  }
  g.add(mesh(mergeGeometries(leafGeos), M.leafDark(), 0, 0, 0, false));
  for (const [idx, blooms] of flowers) g.add(mesh(mergeGeometries(blooms), mats[idx], 0, 0, 0, false));
  g.position.set(x, 0, z);
  return g;
}

export function pottedPlant(w, x, z, scale = 1) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.19 * scale, 0.14 * scale, 0.28 * scale, 10), M.terracotta(), 0, 0.14 * scale, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.16 * scale, 0.16 * scale, 0.04 * scale, 10), M.soilDark(), 0, 0.28 * scale, 0));
  const leafMat = w.rng() < 0.5 ? M.leaf() : M.leafLight();
  for (let i = 0; i < 3; i++) {
    const geo = blobGeometry(0.16 * scale, 1, 0.25, i + 2, 0.9);
    geo.translate(w.rng.range(-0.07, 0.07) * scale, 0.36 * scale + i * 0.08 * scale, w.rng.range(-0.07, 0.07) * scale);
    g.add(mesh(geo, leafMat, 0, 0, 0, false));
  }
  g.position.set(x, 0, z);
  return g;
}

export function hedge(w, x, z, len, rot = 0, height = 0.85) {
  const g = new THREE.Group();
  const geos = [];
  const n = Math.max(2, Math.round(len / 0.55));
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1) - 0.5) * len;
    const geo = blobGeometry(0.42, 1, 0.24, i + 7, 0.9);
    geo.scale(1.1, height / 0.84, 1.1);
    geo.translate(t, height / 2, 0);
    geos.push(geo);
  }
  g.add(mesh(mergeGeometries(geos), M.leafDark()));
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  return g;
}

/* ============================================================================
 * Lampu, tiang listrik, kabel
 * ========================================================================== */
export function lampPost(w, x, z, opts = {}) {
  const g = new THREE.Group();
  const h = opts.height ?? 3.5;
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.09, h, 8), M.metalDark(), 0, h / 2, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.16, 10), M.metalDark(), 0, 0.08, 0));
  const arm = mesh(roundedBox(0.5, 0.08, 0.08, 0.03, 2), M.metalDark(), 0.22, h - 0.05, 0);
  g.add(arm);
  const head = mesh(squashedSphere(0.2, 1.4, 0.55, 1.4, 12), M.metalDark(), 0.44, h - 0.14, 0);
  g.add(head);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d0, emissive: 0xffc978, emissiveIntensity: 0, roughness: 0.4,
  });
  const bulb = mesh(new THREE.SphereGeometry(0.14, 10, 8), bulbMat, 0.44, h - 0.24, 0, false);
  g.add(bulb);
  w.nightLights.push({ type: 'bulb', material: bulbMat, x, z });
  g.position.set(x, 0, z);
  w.blockCircle(x, z, 0.28);
  return g;
}

export function powerPole(w, x, z) {
  const g = new THREE.Group();
  const h = 6.4;
  g.add(mesh(new THREE.CylinderGeometry(0.11, 0.15, h, 8), M.concrete(), 0, h / 2, 0));
  const arm1 = mesh(roundedBox(2.1, 0.1, 0.1, 0.03, 2), M.woodDark(), 0, h - 0.45, 0);
  const arm2 = mesh(roundedBox(1.5, 0.09, 0.09, 0.03, 2), M.woodDark(), 0, h - 1.05, 0);
  g.add(arm1, arm2);
  for (const dx of [-0.95, 0, 0.95]) {
    g.add(mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.12, 6), M.chrome(), dx, h - 0.36, 0, false));
  }
  for (const dx of [-0.65, 0.65]) {
    g.add(mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.1, 6), M.chrome(), dx, h - 0.96, 0, false));
  }
  // trafo
  g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 10), M.metalDark(), 0.28, h - 1.7, 0));
  g.position.set(x, 0, z);
  w.blockCircle(x, z, 0.3);
  return g;
}

/** Kabel melengkung antar tiang (catenary). */
export function powerCable(w, a, b, height, sag = 0.75) {
  const pts = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = a.x + (b.x - a.x) * t;
    const z = a.z + (b.z - a.z) * t;
    const y = height - Math.sin(t * Math.PI) * sag;
    pts.push(new THREE.Vector3(x, y, z));
  }
  const geo = tubePath(pts, pts.map(() => 0.022), 4, false);
  const m = mesh(geo, M.black(), 0, 0, 0, false);
  m.receiveShadow = false;
  return m;
}

/* ============================================================================
 * Furnitur kota
 * ========================================================================== */
export function bench(w, x, z, rot = 0) {
  const g = new THREE.Group();
  const geos = [];
  const seat = roundedBox(1.8, 0.1, 0.52, 0.04, 2); seat.translate(0, 0.45, 0); geos.push(seat);
  const back = roundedBox(1.8, 0.42, 0.09, 0.04, 2); back.translate(0, 0.72, -0.22); geos.push(back);
  for (const dx of [-0.75, 0.75]) {
    const leg = roundedBox(0.1, 0.45, 0.46, 0.03, 2); leg.translate(dx, 0.22, 0); geos.push(leg);
  }
  g.add(mesh(mergeGeometries(geos), M.wood()));
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  w.blockCircle(x, z, 0.7);
  return g;
}

export function trashBin(w, x, z) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.72, 12), M.fabricGreen(), 0, 0.36, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.07, 12), M.metalDark(), 0, 0.75, 0));
  g.position.set(x, 0, z);
  w.blockCircle(x, z, 0.3);
  return g;
}

export function tableSet(w, x, z, rot = 0) {
  const g = new THREE.Group();
  const top = mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.07, 16), M.woodLight(), 0, 0.72, 0);
  g.add(top);
  g.add(mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.72, 8), M.metalDark(), 0, 0.36, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.05, 12), M.metalDark(), 0, 0.03, 0));
  // mangkuk & gelas
  const bowl = mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.08, 12), M.white(), 0.16, 0.79, 0.1, false);
  const glass = mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.15, 8), M.glass(), -0.18, 0.82, -0.08, false);
  g.add(bowl, glass);
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  // 3 bangku
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.4;
    const st = mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.42, 10), i === 0 ? M.metalDark() : M.woodDark(),
      Math.cos(a) * 0.95, 0.21, Math.sin(a) * 0.95);
    st.castShadow = true;
    g.add(st);
  }
  w.blockCircle(x, z, 0.75);
  return g;
}

export function stool(w, x, z, color) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.17, 0.16, 0.06, 12), color ?? M.fabricRed(), 0, 0.4, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.4, 10), M.woodDark(), 0, 0.2, 0));
  g.position.set(x, 0, z);
  return g;
}

/* ============================================================================
 * Kendaraan
 * ========================================================================== */
export function motorbike(w, x, z, rot = 0, color) {
  const g = new THREE.Group();
  const bodyMat = color ?? M.accentRed();
  const wheels = [];
  for (const dz of [-0.62, 0.62]) {
    const tire = new THREE.TorusGeometry(0.3, 0.09, 6, 14);
    tire.rotateY(Math.PI / 2);
    tire.translate(0, 0.33, dz);
    wheels.push(tire);
    const rim = new THREE.CylinderGeometry(0.18, 0.18, 0.08, 10);
    rim.rotateZ(Math.PI / 2);
    rim.translate(0, 0.33, dz);
    wheels.push(rim);
  }
  g.add(mesh(mergeGeometries(wheels), M.tire()));
  // bodi
  g.add(mesh(roundedBox(0.34, 0.34, 1.05, 0.14, 3), bodyMat, 0, 0.6, 0));
  g.add(mesh(roundedBox(0.3, 0.16, 0.55, 0.07, 2), M.black(), 0, 0.79, -0.1));
  // tangki & setang
  g.add(mesh(squashedSphere(0.22, 1.1, 0.8, 1.5, 10), bodyMat, 0, 0.76, 0.28));
  const bar = mesh(roundedBox(0.62, 0.06, 0.06, 0.03, 2), M.chrome(), 0, 0.98, 0.5);
  g.add(bar);
  g.add(mesh(roundedBox(0.16, 0.14, 0.3, 0.06, 2), M.metalDark(), 0, 0.86, 0.56));
  // lampu
  g.add(mesh(new THREE.SphereGeometry(0.11, 10, 8), M.glassWarm(), 0, 0.95, 0.62, false));
  // knalpot
  const exh = mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.6, 8), M.chrome(), 0.18, 0.4, -0.35);
  exh.rotation.x = 0.15;
  g.add(exh);
  // standar
  g.add(mesh(roundedBox(0.05, 0.36, 0.05, 0.02, 1), M.metalDark(), -0.16, 0.18, -0.2));
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  w.blockCircle(x, z, 0.9);
  return g;
}

export function car(w, x, z, rot = 0, color) {
  const g = new THREE.Group();
  const bodyMat = color ?? M.accentBlue();
  const wheels = [];
  for (const dx of [-0.85, 0.85]) {
    for (const dz of [-1.35, 1.35]) {
      const tire = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 12);
      tire.rotateZ(Math.PI / 2);
      tire.translate(dx, 0.36, dz);
      wheels.push(tire);
    }
  }
  g.add(mesh(mergeGeometries(wheels), M.tire()));
  g.add(mesh(roundedBox(1.9, 0.62, 4.1, 0.22, 3), bodyMat, 0, 0.76, 0));
  g.add(mesh(roundedBox(1.72, 0.62, 2.2, 0.26, 3), bodyMat, 0, 1.28, -0.18));
  // kaca
  g.add(mesh(roundedBox(1.76, 0.42, 2.05, 0.18, 2), M.glass(), 0, 1.32, -0.18, false));
  g.add(mesh(roundedBox(1.6, 0.2, 0.1, 0.06, 2), M.glassWarm(), 0, 1.0, 2.02, false));
  // lampu
  for (const dx of [-0.65, 0.65]) {
    g.add(mesh(squashedSphere(0.16, 1.2, 0.8, 0.5, 8), M.white(), dx, 0.86, 2.06, false));
    g.add(mesh(squashedSphere(0.13, 1.2, 0.8, 0.5, 8), M.accentRed(), dx, 0.86, -2.06, false));
  }
  g.add(mesh(roundedBox(1.94, 0.12, 0.28, 0.05, 2), M.chrome(), 0, 0.6, 2.02));
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  w.block(x, z, 2.4, 4.6);
  return g;
}

export function angkot(w, x, z, rot = 0) {
  // kirim posisi asli ke car(): dulu memakai (0,0) sehingga angkot membuat
  // kotak tabrakan tak terlihat di tengah kota (0,0).
  const g = car(w, x, z, rot, M.accentBlue());
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  // atap & tulisan
  const top = mesh(roundedBox(1.7, 0.1, 3.6, 0.05, 2), M.white(), 0, 1.68, -0.1);
  g.add(top);
  const board = mesh(roundedBox(1.2, 0.28, 0.08, 0.04, 2), M.accent(), 0, 1.86, 0.6);
  g.add(board);
  return g;
}

export function truck(w, x, z, rot = 0) {
  const g = new THREE.Group();
  const wheels = [];
  for (const dx of [-0.9, 0.9]) {
    for (const dz of [-1.7, 1.6]) {
      const tire = new THREE.CylinderGeometry(0.44, 0.44, 0.3, 12);
      tire.rotateZ(Math.PI / 2);
      tire.translate(dx, 0.44, dz);
      wheels.push(tire);
    }
  }
  g.add(mesh(mergeGeometries(wheels), M.tire()));
  // bak
  g.add(mesh(roundedBox(2.3, 1.5, 3.4, 0.1, 2), M.woodLight(), 0, 1.3, -1.2));
  g.add(mesh(roundedBox(2.1, 0.5, 3.2, 0.08, 2), M.wood(), 0, 2.05, -1.2));
  // kabin
  g.add(mesh(roundedBox(2.1, 1.35, 1.7, 0.18, 3), M.accent(), 0, 1.12, 1.5));
  g.add(mesh(roundedBox(1.9, 0.55, 1.5, 0.12, 2), M.glass(), 0, 1.5, 1.55, false));
  g.add(mesh(roundedBox(2.0, 0.16, 0.16, 0.06, 2), M.chrome(), 0, 0.62, 2.36));
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  w.block(x, z, 2.8, 5.6);
  return g;
}

export function gerobak(w, x, z, rot = 0) {
  const g = new THREE.Group();
  const wheelGeos = [];
  for (const dx of [-0.42, 0.42]) {
    const tire = new THREE.TorusGeometry(0.33, 0.06, 5, 12);
    tire.translate(dx, 0.36, 0.3);
    wheelGeos.push(tire);
  }
  g.add(mesh(mergeGeometries(wheelGeos), M.tire()));
  g.add(mesh(roundedBox(1.0, 0.4, 1.5, 0.06, 2), M.woodLight(), 0, 0.66, 0));
  g.add(mesh(roundedBox(1.0, 0.3, 1.5, 0.05, 2), M.fabricRed(), 0, 0.94, 0));
  // tiang payung
  g.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.9, 6), M.metal(), 0, 1.5, -0.5));
  const umb = new THREE.ConeGeometry(1.25, 0.45, 10, 1);
  const umbMesh = mesh(umb, M.fabricRed(), 0, 2.4, -0.5);
  g.add(umbMesh);
  // gelas & botol
  for (let i = 0; i < 4; i++) {
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 6), M.glass(), -0.3 + i * 0.2, 1.1, 0.4 - (i % 2) * 0.3, false));
  }
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  w.blockCircle(x, z, 0.9);
  return g;
}

/* ============================================================================
 * Barang dagangan / gudang
 * ========================================================================== */
export function crateStack(w, x, z, opts = {}) {
  const rng = w.rng;
  const g = new THREE.Group();
  const n = opts.n ?? rng.int(2, 5);
  for (let i = 0; i < n; i++) {
    const cw = rng.range(0.5, 0.8), ch = rng.range(0.35, 0.55), cd = rng.range(0.5, 0.75);
    const crate = mesh(roundedBox(cw, ch, cd, 0.04, 2), i % 3 === 0 ? M.cardboard() : M.woodLight(),
      rng.range(-0.2, 0.2), 0.2 + i * 0.5, rng.range(-0.2, 0.2));
    crate.rotation.y = rng.range(-0.3, 0.3);
    g.add(crate);
    // pita perekat
    const tape = mesh(roundedBox(cw * 0.16, ch + 0.01, cd + 0.01, 0.01, 1), M.paper(), crate.position.x, crate.position.y, crate.position.z, false);
    g.add(tape);
  }
  g.position.set(x, 0, z);
  g.rotation.y = opts.rot ?? 0;
  w.blockCircle(x, z, 0.75);
  return g;
}

export function sackPile(w, x, z) {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const geo = squashedSphere(0.34, 1.15, 0.75, 0.85, 10);
    geo.translate((i % 2) * 0.42 - 0.21, 0.26 + Math.floor(i / 2) * 0.42, (i % 3) * 0.12);
    g.add(mesh(geo, M.fabricCream()));
  }
  g.position.set(x, 0, z);
  w.blockCircle(x, z, 0.6);
  return g;
}

export function barrel(w, x, z) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.32, 0.3, 0.86, 12), M.metalDark(), 0, 0.43, 0));
  g.add(mesh(new THREE.TorusGeometry(0.32, 0.03, 4, 12), M.metal(), 0, 0.28, 0));
  g.rotation.x = Math.PI / 2;
  g.children[1].rotation.x = 0;
  g.children[1].position.y = 0.62;
  g.position.set(x, 0, z);
  w.blockCircle(x, z, 0.4);
  return g;
}

export function waterTank(w, x, z) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.1, 14), M.accentBlue(), 0, 1.6, 0));
  g.add(mesh(new THREE.SphereGeometry(0.55, 14, 8, 0, TAU, 0, Math.PI / 2), M.accentBlue(), 0, 2.15, 0, false));
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 6), M.metalDark(), 0.3, 0.55, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 6), M.metalDark(), -0.3, 0.55, 0));
  g.position.set(x, 0, z);
  w.blockCircle(x, z, 0.7);
  return g;
}

export function gasCylinder(w, x, z) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 12), M.accentRed(), 0, 0.25, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 12), M.metalDark(), 0, 0.52, 0));
  g.position.set(x, 0, z);
  return g;
}

export function clothesline(w, x, z, len = 3.2, rot = 0) {
  const g = new THREE.Group();
  for (const dx of [-len / 2, len / 2]) {
    g.add(mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.9, 6), M.bamboo(), dx, 0.95, 0));
  }
  const line = mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 4), M.black(), 0, 1.85, 0, false);
  line.rotation.z = Math.PI / 2;
  g.add(line);
  const clothMats = [M.fabricBlue(), M.fabricCream(), M.fabricYellow(), M.fabricGreen()];
  for (let i = 0; i < 4; i++) {
    const cw = w.rng.range(0.32, 0.5), ch = w.rng.range(0.45, 0.7);
    const cloth = mesh(new THREE.PlaneGeometry(cw, ch, 3, 3), clothMats[i % clothMats.length],
      -len / 2 + 0.4 + i * (len - 0.8) / 3, 1.85 - ch / 2, 0.01, false);
    const pos = cloth.geometry.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const px = pos.getX(k);
      pos.setZ(k, Math.sin((px / cw) * Math.PI) * 0.06);
    }
    cloth.geometry.computeVertexNormals();
    g.add(cloth);
  }
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  return g;
}

export function signboard(w, x, z, text, opts = {}) {
  const g = new THREE.Group();
  const h = opts.height ?? 2.2;
  const wide = opts.width ?? 2.4;
  const tall = opts.tall ?? 0.8;
  const texture = signTex(text, {
    bg: opts.bg ?? '#2f5d8a', fg: opts.fg ?? '#fff6e0', accent: opts.accent ?? '#f2c14e', sub: opts.sub ?? '',
  });
  const mat = new THREE.MeshStandardMaterial({ map: texture.map, roughness: 0.75, color: 0xffffff });
  mat.name = 'sign-' + text;
  const panel = mesh(signPanelGeometry(wide, tall, 0.12), mat, 0, h, 0);
  g.add(panel);
  for (const dx of [-wide / 2 + 0.2, wide / 2 - 0.2]) {
    g.add(mesh(new THREE.CylinderGeometry(0.055, 0.06, h, 6), M.metalDark(), dx, h / 2, 0));
  }
  g.position.set(x, 0, z);
  g.rotation.y = opts.rot ?? 0;
  w.blockCircle(x, z, 0.4);
  return g;
}

export function flagpole(w, x, z) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.08, 7, 8), M.white(), 0, 3.5, 0));
  const flag = mesh(new THREE.PlaneGeometry(1.5, 0.95, 6, 3), M.accentRed(), 0.78, 6.1, 0, false);
  const pos = flag.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    pos.setZ(i, Math.sin((px + 0.75) * 2.2) * 0.1);
  }
  flag.geometry.computeVertexNormals();
  flag.material.side = THREE.DoubleSide;
  g.add(flag);
  g.position.set(x, 0, z);
  w.blockCircle(x, z, 0.3);
  return g;
}

export function festivalFlags(w, a, b, height = 3.2) {
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    pts.push(new THREE.Vector3(
      a.x + (b.x - a.x) * t,
      height - Math.sin(t * Math.PI) * 0.5,
      a.z + (b.z - a.z) * t
    ));
  }
  const line = mesh(tubePath(pts, pts.map(() => 0.012), 3, false), M.black(), 0, 0, 0, false);
  const g = new THREE.Group();
  g.add(line);
  const colors = [M.accentRed(), M.accent(), M.accentBlue(), M.flowerPink()];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    const flag = mesh(new THREE.PlaneGeometry(0.24, 0.3, 2, 1), colors[i % colors.length], p.x, p.y - 0.16, p.z, false);
    flag.material.side = THREE.DoubleSide;
    g.add(flag);
  }
  return g;
}

export function marketStall(w, x, z, rot = 0, opts = {}) {
  const g = new THREE.Group();
  const wide = opts.w ?? 2.6;
  const deep = opts.d ?? 1.8;
  // meja
  g.add(mesh(roundedBox(wide, 0.1, deep * 0.7, 0.04, 2), M.woodLight(), 0, 0.78, 0));
  for (const dx of [-wide / 2 + 0.12, wide / 2 - 0.12]) {
    for (const dz of [-deep * 0.3, deep * 0.3]) {
      g.add(mesh(roundedBox(0.08, 0.78, 0.08, 0.02, 1), M.woodDark(), dx, 0.39, dz));
    }
  }
  // tenda
  const canopy = new THREE.PlaneGeometry(wide + 0.7, deep + 0.9, 6, 4);
  const pos = canopy.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), pz = pos.getZ(i);
    pos.setY(i, -Math.abs(px) * 0.12 - Math.abs(pz) * 0.05);
  }
  canopy.computeVertexNormals();
  canopy.rotateX(-Math.PI / 2);
  const canopyMesh = mesh(canopy, opts.canopy ?? M.tarpaulin(), 0, 2.35, 0, false);
  canopyMesh.material.side = THREE.DoubleSide;
  g.add(canopyMesh);
  for (const dx of [-wide / 2 - 0.25, wide / 2 + 0.25]) {
    for (const dz of [-deep / 2 - 0.3, deep / 2 + 0.3]) {
      g.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), M.bamboo(), dx, 1.2, dz));
    }
  }
  // barang dagangan: keranjang buah/sayur
  const goodMats = [M.produce(), M.orange(), M.red(), M.yellow(), M.purple()];
  for (let i = 0; i < 4; i++) {
    const bx = -wide / 2 + 0.45 + i * (wide - 0.9) / 3;
    g.add(mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.16, 10), M.bamboo(), bx, 0.9, 0));
    const mat = goodMats[(i + (opts.variant ?? 0)) % goodMats.length];
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU;
      g.add(mesh(new THREE.SphereGeometry(0.085, 8, 6), mat, bx + Math.cos(a) * 0.13, 1.02, Math.sin(a) * 0.13, false));
    }
  }
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  w.blockCircle(x, z, Math.max(wide, deep) * 0.55);
  return g;
}

export function streetFoodCart(w, x, z, rot = 0) { return gerobak(w, x, z, rot); }

export function cat(w, x, z, rot = 0) {
  const g = new THREE.Group();
  const mat = M.orange();
  const body = squashedSphere(0.16, 1.5, 0.85, 0.9, 10);
  body.translate(0, 0.16, 0);
  g.add(mesh(body, mat));
  const head = squashedSphere(0.1, 1.1, 1, 1, 10);
  head.translate(0.2, 0.24, 0);
  g.add(mesh(head, mat));
  for (const s of [-1, 1]) {
    const ear = new THREE.ConeGeometry(0.04, 0.08, 4);
    ear.translate(0.22, 0.33, s * 0.05);
    g.add(mesh(ear, mat, 0, 0, 0, false));
  }
  const tail = new THREE.TorusGeometry(0.12, 0.025, 4, 10, Math.PI);
  tail.rotateX(Math.PI / 2);
  tail.translate(-0.2, 0.12, 0);
  g.add(mesh(tail, mat, 0, 0, 0, false));
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  return g;
}

export function chicken(w, x, z, rot = 0) {
  const g = new THREE.Group();
  const mat = M.white();
  g.add(mesh(squashedSphere(0.14, 1.1, 0.9, 1.2, 8), mat, 0, 0.18, 0));
  g.add(mesh(squashedSphere(0.07, 1, 1.1, 1, 8), mat, 0.13, 0.32, 0));
  g.add(mesh(new THREE.ConeGeometry(0.025, 0.06, 4), M.orange(), 0.22, 0.33, 0));
  g.add(mesh(new THREE.ConeGeometry(0.035, 0.06, 4), M.accentRed(), 0.12, 0.4, 0));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 4), M.orange(), 0, 0.06, s * 0.05, false));
  }
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  return g;
}

export function acUnit(w, x, y, z, rot = 0) {
  const g = new THREE.Group();
  g.add(mesh(roundedBox(0.8, 0.5, 0.32, 0.05, 2), M.white(), 0, 0, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 12), M.metalDark(), 0.16, 0, 0.17, false).rotateX(Math.PI / 2));
  g.position.set(x, y, z);
  g.rotation.y = rot;
  return g;
}

export function awning(w, x, y, z, wide, deep, rot = 0, mat) {
  const geo = new THREE.PlaneGeometry(wide, deep, 8, 3);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const pz = pos.getZ(i);
    const t = pz / deep + 0.5;
    pos.setY(i, -Math.pow(t, 1.6) * 0.5);
  }
  geo.computeVertexNormals();
  geo.rotateX(-Math.PI / 2);
  const m = mesh(geo, mat ?? M.awningRed(), 0, 0, 0, true);
  m.material.side = THREE.DoubleSide;
  const g = new THREE.Group();
  g.add(m);
  // rumbai
  const fringe = [];
  for (let i = 0; i < 10; i++) {
    const x2 = -wide / 2 + (i + 0.5) * (wide / 10);
    const scallop = new THREE.CylinderGeometry(wide / 20, wide / 20, 0.02, 8, 1, false, 0, Math.PI);
    scallop.rotateZ(Math.PI / 2);
    scallop.translate(x2, -0.52, deep / 2);
    fringe.push(scallop);
  }
  g.add(mesh(mergeGeometries(fringe), mat ?? M.awningRed(), 0, 0, 0, false));
  // tiang
  for (const dx of [-wide / 2 + 0.1, wide / 2 - 0.1]) {
    g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.0, 6), M.metal(), dx, -0.5, deep / 2 - 0.1));
  }
  g.position.set(x, y, z);
  g.rotation.y = rot;
  return g;
}

export function rocks(w, x, z, n = 3, scale = 1) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const geo = blobGeometry(w.rng.range(0.2, 0.5) * scale, 1, 0.3, i + 30, 0.8);
    geo.translate(w.rng.range(-0.5, 0.5), 0.14 * scale, w.rng.range(-0.5, 0.5));
    g.add(mesh(geo, M.rock()));
  }
  g.position.set(x, 0, z);
  return g;
}

export function streetNameSign(w, x, z, text, rot = 0) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.045, 0.05, 2.4, 6), M.metalDark(), 0, 1.2, 0));
  const texture = signTex(text, { bg: '#2f6b4f', fg: '#fff6e0', accent: '#f2c14e' });
  const mat = new THREE.MeshStandardMaterial({ map: texture.map, roughness: 0.8 });
  g.add(mesh(signPanelGeometry(1.7, 0.42, 0.08), mat, 0, 2.35, 0));
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  return g;
}

export function busStop(w, x, z, rot = 0) {
  const g = new THREE.Group();
  const posts = [];
  for (const dx of [-1.4, 1.4]) {
    for (const dz of [-0.7, 0.7]) {
      const p = roundedBox(0.1, 2.5, 0.1, 0.03, 2);
      p.translate(dx, 1.25, dz);
      posts.push(p);
    }
  }
  g.add(mesh(mergeGeometries(posts), M.metalDark()));
  const roof = mesh(roundedBox(3.3, 0.14, 1.9, 0.06, 2), M.accentBlue(), 0, 2.55, 0);
  g.add(roof);
  g.add(mesh(roundedBox(2.6, 0.1, 0.4, 0.04, 2), M.woodLight(), 0, 0.5, 0.45));
  g.add(mesh(roundedBox(2.6, 0.5, 0.1, 0.04, 2), M.fabricBlue(), 0, 1.3, -0.72, false));
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  w.blockCircle(x, z, 1.4);
  return g;
}

export { grp, mesh };


/* ============================================================================
 * Detail atap & fasad (menambah "kehidupan" pada siluet)
 * ========================================================================== */
export function roofDetails(w, parent, opts = {}) {
  const { cw = 8, cd = 8, y = 4, rng = w.rng } = opts;
  const g = new THREE.Group();
  // tangki air
  if (rng() < 0.75) {
    const tx = rng.range(-cw * 0.32, cw * 0.32);
    const tz = rng.range(-cd * 0.32, cd * 0.32);
    const tank = new THREE.Group();
    tank.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.85, 14), M.accentBlue(), 0, 1.35, 0));
    tank.add(mesh(new THREE.SphereGeometry(0.42, 14, 7, 0, TAU, 0, Math.PI / 2), M.accentBlue(), 0, 1.77, 0, false));
    for (const [dx, dz] of [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]]) {
      tank.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.95, 5), M.metalDark(), dx, 0.47, dz));
    }
    tank.position.set(tx, y, tz);
    g.add(tank);
  }
  // unit AC
  const acCount = rng.int(1, 3);
  for (let i = 0; i < acCount; i++) {
    const ac = new THREE.Group();
    ac.add(mesh(roundedBox(0.8, 0.5, 0.34, 0.05, 2), M.white(), 0, 0.25, 0));
    const fan = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 12), M.metalDark(), 0.16, 0.25, 0.18, false);
    fan.rotation.x = Math.PI / 2;
    ac.add(fan);
    ac.position.set(rng.range(-cw * 0.35, cw * 0.35), y, rng.range(-cd * 0.35, cd * 0.35));
    ac.rotation.y = rng.range(0, TAU);
    g.add(ac);
  }
  // antena TV
  if (rng() < 0.6) {
    const ax = rng.range(-cw * 0.3, cw * 0.3);
    const az = rng.range(-cd * 0.3, cd * 0.3);
    g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 5), M.metalDark(), ax, y + 1.2, az));
    const bars = [];
    for (let i = 0; i < 5; i++) {
      const bar = roundedBox(1.0 - i * 0.12, 0.03, 0.03, 0.01, 1);
      bar.translate(ax, y + 1.5 + i * 0.16, az);
      bars.push(bar);
    }
    g.add(mesh(mergeGeometries(bars), M.metal(), 0, 0, 0, false));
  }
  // pot & tanaman di tepi atap
  for (let i = 0; i < 3; i++) {
    const px = rng.range(-cw * 0.42, cw * 0.42);
    const pz = (rng() < 0.5 ? -1 : 1) * (cd * 0.42);
    g.add(mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.24, 8), M.terracotta(), px, y + 0.12, pz));
    g.add(mesh(blobGeometry(0.2, 1, 0.3, i + 40, 0.9), M.leafLight(), px, y + 0.34, pz, false));
  }
  parent.add(g);
  return g;
}

export function facadeTrim(w, parent, opts = {}) {
  const { cw = 8, cd = 8, wallH = 3, rng = w.rng } = opts;
  const g = new THREE.Group();
  // alas dinding (skirting)
  const base = roundedBox(cw + 0.12, 0.4, cd + 0.12, 0.05, 2);
  base.translate(0, 0.28, 0);
  g.add(mesh(base, M.concrete()));
  // pipa turun hujan di sudut
  for (const sx of [-1, 1]) {
    const pipe = mesh(new THREE.CylinderGeometry(0.05, 0.05, wallH + 0.1, 6), M.white(), sx * (cw / 2 + 0.06), wallH / 2 + 0.3, cd / 2 - 0.3);
    g.add(pipe);
    g.add(mesh(roundedBox(0.12, 0.12, 0.12, 0.03, 1), M.metalDark(), sx * (cw / 2 + 0.06), 0.34, cd / 2 - 0.3, false));
  }
  // lampu dinding
  for (const sx of [-1, 1]) {
    const arm = mesh(roundedBox(0.1, 0.1, 0.3, 0.02, 1), M.metalDark(), sx * (cw * 0.3), 2.7, cd / 2 + 0.06);
    g.add(arm);
    const bulb = mesh(new THREE.SphereGeometry(0.09, 8, 6), M.glassWarm(), sx * (cw * 0.3), 2.62, cd / 2 + 0.2, false);
    g.add(bulb);
  }
  // kotak meteran listrik
  const meter = mesh(roundedBox(0.4, 0.5, 0.16, 0.03, 2), M.metal(), cw * 0.4, 1.7, cd / 2 + 0.1);
  g.add(meter);
  parent.add(g);
  return g;
}
