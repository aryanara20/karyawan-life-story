/**
 * mergeStatic.js — gabungkan mesh statis per (material, bagian bangunan).
 * Bagian bangunan (roof/front/interior/upper) tetap bisa disembunyikan
 * karena mesh hasil gabungan dicatat per grup bagian.
 */
import * as THREE from '../../vendor/three.module.js';
import { mergeGeometries } from './geometry.js';

export function mergeStaticWorld(w) {
  const root = w.group;
  root.updateMatrixWorld(true);

  const partOf = (obj) => {
    let o = obj;
    while (o && o !== root) {
      if (o.userData.isPart) return o;
      o = o.parent;
    }
    return null;
  };

  const buckets = new Map(); // key -> { material, geos, cast, receive, part }
  const toRemove = [];

  root.traverse((o) => {
    if (!o.isMesh) return;
    if (o.isSkinnedMesh) return;
    if (o.userData.noMerge) return;
    const mat = o.material;
    if (!mat || Array.isArray(mat)) return;
    if (mat.transparent && mat.opacity < 0.4) return; // kaca tipis tetap terpisah
    const part = partOf(o);
    const key = mat.uuid + '|' + (part ? part.uuid : 'root');
    let b = buckets.get(key);
    if (!b) {
      b = { material: mat, geos: [], cast: false, receive: false, part };
      buckets.set(key, b);
    }
    const geo = o.geometry.clone();
    geo.applyMatrix4(o.matrixWorld);
    if (!geo.attributes.uv) {
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    }
    if (!geo.attributes.normal) geo.computeVertexNormals();
    b.geos.push(geo);
    b.cast = b.cast || o.castShadow;
    b.receive = b.receive || o.receiveShadow;
    toRemove.push(o);
  });

  const partMeshes = new Map();
  let created = 0;
  for (const b of buckets.values()) {
    if (!b.geos.length) continue;
    const merged = mergeGeometries(b.geos);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, b.material);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = b.receive;
    mesh.name = 'batch:' + (b.material.name || 'mat');
    mesh.matrixAutoUpdate = false;
    root.add(mesh);
    created++;
    if (b.part) {
      if (!partMeshes.has(b.part)) partMeshes.set(b.part, []);
      partMeshes.get(b.part).push(mesh);
    }
    for (const g of b.geos) g.dispose?.();
    b.geos.length = 0;
  }

  for (const o of toRemove) {
    o.parent?.remove(o);
    o.geometry?.dispose?.();
  }

  w.partMeshes = partMeshes;
  return { created, removed: toRemove.length };
}

/** Sembunyikan/tampilkan bagian bangunan (dipakai cutaway interior). */
export function setPartVisible(w, partGroup, visible) {
  partGroup.visible = visible;
  const meshes = w.partMeshes?.get(partGroup);
  if (meshes) for (const m of meshes) m.visible = visible;
}
