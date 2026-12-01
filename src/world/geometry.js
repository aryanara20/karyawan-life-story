/**
 * geometry.js — pustaka bentuk "cartoon-smooth".
 * Semua bentuk dasar dibulatkan: kotak ber-bevel, tabung ber-loft, atap melengkung.
 * Tidak ada dependency DOM.
 */
import * as THREE from '../../vendor/three.module.js';
import { makeNoise2D, makeRng } from '../core/util.js';

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();

/* ----------------------------------------------------------------------------
 * Merge geometri (pengganti BufferGeometryUtils, tanpa impor examples/)
 * ------------------------------------------------------------------------- */
function toNonIndexed(geo) {
  return geo.index ? geo.toNonIndexed() : geo;
}

/**
 * Gabungkan banyak geometri (atribut position/normal/uv) menjadi satu.
 * Semua geometri harus sudah punya normal & uv.
 */
export function mergeGeometries(geos) {
  const list = geos.filter(Boolean).map(toNonIndexed);
  if (!list.length) return null;
  let total = 0;
  for (const g of list) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  let offset = 0;
  for (const g of list) {
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const t = g.attributes.uv;
    pos.set(p.array, offset * 3);
    if (n) nor.set(n.array, offset * 3);
    if (t) uv.set(t.array, offset * 2);
    offset += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  for (const g of list) if (g !== geos.find((x) => x === g)) g.dispose?.();
  return out;
}


/**
 * Weld vertex duplikat (berdasarkan posisi) lalu hitung normal halus.
 * Penting: BoxGeometry & IcosahedronGeometry menduplikasi vertex per-face,
 * sehingga tanpa weld semua bentuk membulat tampak berfaset.
 */
export function weldGeometry(geo, tol = 1e-4) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const map = new Map();
  const newPos = [];
  const newUV = [];
  const remap = new Uint32Array(pos.count);
  const inv = 1 / tol;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const key = `${Math.round(x * inv)},${Math.round(y * inv)},${Math.round(z * inv)}`;
    let idx = map.get(key);
    if (idx === undefined) {
      idx = newPos.length / 3;
      map.set(key, idx);
      newPos.push(x, y, z);
      newUV.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    }
    remap[i] = idx;
  }
  const index = geo.index ? geo.index.array : null;
  const outIndex = [];
  if (index) {
    for (let i = 0; i < index.length; i++) outIndex.push(remap[index[i]]);
  } else {
    for (let i = 0; i < pos.count; i++) outIndex.push(remap[i]);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(newPos, 3));
  if (uv) out.setAttribute('uv', new THREE.Float32BufferAttribute(newUV, 2));
  out.setIndex(outIndex);
  out.computeVertexNormals();
  return out;
}

/** Pastikan normal rata-rata menghadap ke atas (winding benar). */
export function ensureUpward(geo) {
  const n = geo.attributes.normal;
  let sum = 0;
  for (let i = 0; i < n.count; i++) sum += n.getY(i);
  if (sum < 0) {
    const idx = geo.index;
    if (idx) {
      const arr = idx.array;
      for (let i = 0; i < arr.length; i += 3) {
        const t = arr[i];
        arr[i] = arr[i + 2];
        arr[i + 2] = t;
      }
      idx.needsUpdate = true;
    }
    geo.computeVertexNormals();
  }
  return geo;
}

/* ----------------------------------------------------------------------------
 * Kotak membulat (rounded box) — tulang punggung seluruh arsitektur
 * ------------------------------------------------------------------------- */
export function roundedBox(w, h, d, radius = 0.06, seg = 3) {
  const r = Math.min(radius, Math.min(w, h, d) / 2 - 1e-4);
  const geo = new THREE.BoxGeometry(w, h, d, seg, seg, seg);
  const pos = geo.attributes.position;
  const halfW = w / 2 - r, halfH = h / 2 - r, halfD = d / 2 - r;
  for (let i = 0; i < pos.count; i++) {
    _v.fromBufferAttribute(pos, i);
    const cx = THREE.MathUtils.clamp(_v.x, -halfW, halfW);
    const cy = THREE.MathUtils.clamp(_v.y, -halfH, halfH);
    const cz = THREE.MathUtils.clamp(_v.z, -halfD, halfD);
    _v2.set(_v.x - cx, _v.y - cy, _v.z - cz);
    if (_v2.lengthSq() > 0) _v2.normalize().multiplyScalar(r);
    pos.setXYZ(i, cx + _v2.x, cy + _v2.y, cz + _v2.z);
  }
  const welded = weldGeometry(geo);
  return welded;
}

/** Panel papan nama: kotak tipis dengan UV 0..1 di muka depan. */
export function signPanelGeometry(w, h, d = 0.12) {
  const geo = roundedBox(w, h, d, Math.min(0.04, h * 0.1, w * 0.04), 2);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
  }
  uv.needsUpdate = true;
  return geo;
}

/** Kotak membulat dengan UV yang di-scale agar tekstur tidak melar. */
export function roundedBoxUV(w, h, d, radius = 0.06, seg = 3, uvScale = 1) {
  const geo = roundedBox(w, h, d, radius, seg);
  const uv = geo.attributes.uv;
  const pos = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    // proyeksi planar sederhana: pakai dua sumbu terbesar
    const ax = Math.abs(x) / (w / 2), ay = Math.abs(y) / (h / 2), az = Math.abs(z) / (d / 2);
    let u, v;
    if (ax >= ay && ax >= az) { u = z * uvScale; v = y * uvScale; }
    else if (ay >= az) { u = x * uvScale; v = z * uvScale; }
    else { u = x * uvScale; v = y * uvScale; }
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return geo;
}

/** Tabung yang di-loft sepanjang titik-titik (untuk batang, tiang, pipa). */
export function tubePath(points, radii, radial = 10, capped = true) {
  const n = points.length;
  const verts = [];
  const uvs = [];
  const indices = [];
  const frames = [];
  for (let i = 0; i < n; i++) {
    const p = points[i];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];
    const tangent = new THREE.Vector3().subVectors(next, prev).normalize();
    const up = Math.abs(tangent.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const side = new THREE.Vector3().crossVectors(tangent, up).normalize();
    const up2 = new THREE.Vector3().crossVectors(side, tangent).normalize();
    frames.push({ p, side, up2 });
  }
  for (let i = 0; i < n; i++) {
    const { p, side, up2 } = frames[i];
    const r = radii[i];
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const sx = Math.cos(a), sy = Math.sin(a);
      verts.push(
        p.x + side.x * sx * r + up2.x * sy * r,
        p.y + side.y * sx * r + up2.y * sy * r,
        p.z + side.z * sx * r + up2.z * sy * r
      );
      uvs.push(j / radial, i / (n - 1));
    }
  }
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j;
      const b = i * radial + ((j + 1) % radial);
      const c = (i + 1) * radial + j;
      const d = (i + 1) * radial + ((j + 1) % radial);
      indices.push(a, c, b, b, c, d);
    }
  }
  // tutup ujung
  if (capped) {
    const first = frames[0], last = frames[n - 1];
    const capCenterIdx = [];
    verts.push(first.p.x, first.p.y, first.p.z); uvs.push(0.5, 0.5);
    capCenterIdx.push(verts.length / 3 - 1);
    for (let j = 0; j < radial; j++) {
      const a = j;
      const b = (j + 1) % radial;
      indices.push(capCenterIdx[0], b, a);
    }
    verts.push(last.p.x, last.p.y, last.p.z); uvs.push(0.5, 0.5);
    const cIdx = verts.length / 3 - 1;
    const base = (n - 1) * radial;
    for (let j = 0; j < radial; j++) {
      const a = base + j;
      const b = base + ((j + 1) % radial);
      indices.push(cIdx, a, b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Gumpalan organik (kanopi pohon, semak, awan) dari sphere yang didisplace. */
export function blobGeometry(radius = 1, detail = 2, amount = 0.16, seed = 3, squashY = 1) {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const noise = makeNoise2D(seed);
  const pos = geo.attributes.position;
  const rng = makeRng(seed + 9);
  for (let i = 0; i < pos.count; i++) {
    _v.fromBufferAttribute(pos, i);
    const n = noise(_v.x * 1.7 + 10, _v.z * 1.7 + _v.y * 1.1 + 3);
    const s = 1 + n * amount + (rng() - 0.5) * amount * 0.4;
    _v.multiplyScalar(s);
    _v.y *= squashY;
    pos.setXYZ(i, _v.x, _v.y, _v.z);
  }
  return weldGeometry(geo);
}

/* ----------------------------------------------------------------------------
 * Atap
 * ------------------------------------------------------------------------- */

/**
 * Atap pelana (gable): bubungan sejajar sumbu X, kemiringan ke ±Z.
 * Dibuat dari grid eksplisit agar bisa melengkung lembut seperti genteng tanah liat.
 */
export function roofGable(w, d, h, opts = {}) {
  const { overhang = 0.4, curl = 0.18, segX = 10, segT = 5 } = opts;
  const W = w + overhang * 2;
  const D = d + overhang * 2;
  const halfD = D / 2;
  const positions = [], uvs = [], indices = [];
  let vi = 0;
  const sides = [1, -1];
  for (const side of sides) {
    const base = vi;
    for (let ix = 0; ix <= segX; ix++) {
      const x = -W / 2 + (W * ix) / segX;
      for (let it = 0; it <= segT; it++) {
        const t = it / segT; // 0 = bubungan, 1 = tepi
        const z = side * t * halfD;
        // lengkung: turun sedikit di tengah, ujung tepi menjungkit
        const y = h * (1 - Math.pow(t, 1.06)) + Math.pow(t, 3) * curl;
        positions.push(x, y, z);
        uvs.push((x / 2.6), t * (D / 2.6));
        vi++;
      }
    }
    for (let ix = 0; ix < segX; ix++) {
      for (let it = 0; it < segT; it++) {
        const a = base + ix * (segT + 1) + it;
        const b = a + 1;
        const c = a + (segT + 1);
        const dIdx = c + 1;
        if (side > 0) indices.push(a, b, c, b, dIdx, c);
        else indices.push(a, c, b, b, c, dIdx);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return ensureUpward(geo);
}

/** Lisplang/bubungan atap pelana. */
export function gableRidgeCap(w, h, opts = {}) {
  const { overhang = 0.4, radius = 0.1 } = opts;
  const W = w + overhang * 2;
  const g = new THREE.CylinderGeometry(radius, radius, W, 8, 1, false, 0, Math.PI);
  g.rotateZ(Math.PI / 2);
  g.translate(0, h, 0);
  return g.toNonIndexed();
}

/**
 * Atap limas melengkung (joglo/pendopo) — khas Indonesia.
 * Puncak di tengah, keempat sisi melandai dengan ujung menjungkit.
 */
export function roofHip(w, d, h, opts = {}) {
  const { overhang = 0.5, curl = 0.55, segU = 14, segV = 6 } = opts;
  const W = (w / 2 + overhang);
  const D = (d / 2 + overhang);
  const positions = [];
  const uvs = [];
  const indices = [];

  const gridPoint = (u, v) => {
    // u: 0..1 keliling (0..4 sisi), v: 0 puncak .. 1 tepi
    const side = Math.floor(u * 4) % 4;
    const t = (u * 4) % 1;
    const hx = W, hz = D;
    // tepi luar persegi panjang
    let ex, ez;
    if (side === 0) { ex = -hx + 2 * hx * t; ez = hz; }
    else if (side === 1) { ex = hx; ez = hz - 2 * hz * t; }
    else if (side === 2) { ex = hx - 2 * hx * t; ez = -hz; }
    else { ex = -hx; ez = -hz + 2 * hz * t; }
    const vv = Math.pow(v, 1.35);
    const x = ex * vv;
    const z = ez * vv;
    // lengkung: tepi naik sedikit (joglo)
    const lift = Math.pow(v, 3.2) * curl;
    const y = h * (1 - Math.pow(v, 1.18)) + lift;
    return { x, y, z };
  };

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const p = gridPoint(u, v);
      positions.push(p.x, p.y, p.z);
      uvs.push(u * 8, v * 4);
    }
  }
  const stride = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d2 = c + 1;
      indices.push(a, c, b, b, c, d2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return ensureUpward(geo);
}

/** Atap kanopi miring sederhana (warung, teras). */
export function roofShed(w, d, h, opts = {}) {
  const { segX = 6, segZ = 5, sag = 0.12 } = opts;
  const g = new THREE.PlaneGeometry(w, d, segX, segZ);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const t = y / d + 0.5;
    pos.setXYZ(i, x, y - Math.sin(t * Math.PI) * sag, pos.getZ(i));
  }
  g.computeVertexNormals();
  g.rotateX(-Math.PI / 2);
  // miringkan: tinggi h dari belakang ke depan
  g.rotateX(Math.atan2(h, d));
  g.translate(0, h / 2 + 0.02, 0);
  return g;
}

/** Kubah masjid (setengah bola + bulan sabit kecil). */
export function domeGeometry(radius = 1.6, height = 1.5, segments = 20) {
  const g = new THREE.SphereGeometry(radius, segments, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  g.scale(1, height / radius, 1);
  g.computeVertexNormals();
  return g;
}

/** Tangga dengan tepi membulat. */
export function stairsGeometry(w, totalH, totalD, steps = 4) {
  const geos = [];
  const stepH = totalH / steps;
  const stepD = totalD / steps;
  for (let i = 0; i < steps; i++) {
    const g = roundedBox(w, stepH + 0.02, stepD, 0.025, 2);
    g.translate(0, stepH * (i + 0.5), -stepD * i - stepD / 2);
    geos.push(g);
  }
  return mergeGeometries(geos);
}

/** Kanopi/awning yang menjuntai ke depan (warung & toko). */
export function awningGeometry(w, d, drop = 0.45) {
  const g = new THREE.PlaneGeometry(w, d, 8, 4);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const t = z / d + 0.5; // 0 belakang, 1 depan
    pos.setXYZ(i, pos.getX(i), -Math.pow(t, 1.7) * drop, z);
  }
  g.computeVertexNormals();
  g.rotateX(-Math.PI / 2);
  return g;
}

/** Lingkaran/arc kecil untuk ornamen (roda, setir, tatakan). */
export function ringGeometry(radius, tube, arc = Math.PI * 2) {
  return new THREE.TorusGeometry(radius, tube, 6, 24, arc);
}

/** Bola gepeng praktis untuk banyak proporsi karakter. */
export function squashedSphere(r, sx, sy, sz, seg = 14) {
  const g = new THREE.SphereGeometry(r, seg, Math.max(8, seg - 4));
  g.scale(sx, sy, sz);
  return g;
}

/* ----------------------------------------------------------------------------
 * StaticBatcher — gabungkan semua mesh statis per material → draw call kecil.
 * ------------------------------------------------------------------------- */
export class StaticBatcher {
  constructor() {
    this.buckets = new Map();
    this.skipped = 0;
  }

  addMesh(mesh) {
    const mat = mesh.material;
    if (!mat || Array.isArray(mat) || mesh.userData.noMerge) { this.skipped++; return; }
    const key = mat.uuid;
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { material: mat, geos: [], cast: false, receive: false };
      this.buckets.set(key, bucket);
    }
    mesh.updateWorldMatrix(true, false);
    let geo = mesh.geometry.clone();
    geo.applyMatrix4(mesh.matrixWorld);
    if (!geo.attributes.uv) {
      const count = geo.attributes.position.count;
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    if (!geo.attributes.normal) geo.computeVertexNormals();
    bucket.geos.push(geo);
    bucket.cast = bucket.cast || mesh.castShadow;
    bucket.receive = bucket.receive || mesh.receiveShadow;
  }

  /** Kumpulkan seluruh mesh di dalam root (kecuali yang ditandai noMerge / skinned). */
  collect(root, { skipSkinned = true } = {}) {
    root.traverse((o) => {
      if (!o.isMesh) return;
      if (skipSkinned && o.isSkinnedMesh) return;
      if (o.userData.noMerge) return;
      this.addMesh(o);
    });
  }

  /** Bangun mesh gabungan, kembalikan array mesh baru. */
  build() {
    const meshes = [];
    for (const bucket of this.buckets.values()) {
      if (!bucket.geos.length) continue;
      const merged = mergeGeometries(bucket.geos);
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, bucket.material);
      mesh.castShadow = bucket.cast;
      mesh.receiveShadow = bucket.receive;
      mesh.matrixAutoUpdate = false;
      mesh.name = 'static-merged';
      meshes.push(mesh);
      for (const g of bucket.geos) g.dispose?.();
      bucket.geos.length = 0;
    }
    this.buckets.clear();
    return meshes;
  }
}
