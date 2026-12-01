/**
 * context.js — konteks pembangunan dunia.
 * Menyimpan grup Three.js, daftar tabrakan, hotspot interaksi, dan label.
 * Builder (terrain/props/buildings) hanya bicara lewat objek ini.
 */
import * as THREE from '../../vendor/three.module.js';
import { makeRng } from '../core/util.js';

export class WorldContext {
  constructor(seed = 2026) {
    this.group = new THREE.Group();
    this.group.name = 'world';
    this.rng = makeRng(seed);
    this.colliders = [];      // { x, z, w, d } kotak (bisa diputar -> jadi AABB longgar)
    this.circles = [];        // { x, z, r }
    this.hotspots = [];       // titik interaksi gameplay
    this.labels = [];         // label 3D (HTML overlay) & minimap marker
    this.waterMaterials = [];
    this.nightLights = [];    // lampu yang menyala malam
    this.bounds = { minX: -37, maxX: 37, minZ: -33, maxZ: 33 };
  }

  /** Tambah mesh cepat. */
  add(geo, mat, opts = {}) {
    const mesh = new THREE.Mesh(geo, mat);
    const {
      x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0,
      cast = true, receive = true, parent = this.group, name,
    } = opts;
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    if (name) mesh.name = name;
    parent.add(mesh);
    return mesh;
  }

  /** Kotak tabrakan berpusat di (x,z) dengan ukuran w×d. */
  block(x, z, w, d) {
    this.colliders.push({ x, z, w, d });
  }

  /** Tabrakan lingkaran (pohon, tiang, tong). */
  blockCircle(x, z, r) {
    this.circles.push({ x, z, r });
  }

  /** Titik interaksi: { id, label, x, z, radius, icon, action, kind } */
  hotspot(def) {
    const hs = {
      radius: 2.4,
      icon: '✦',
      kind: 'generic',
      ...def,
    };
    this.hotspots.push(hs);
    return hs;
  }

  /** Label nama tempat (dirender sebagai overlay HTML di dunia 3D + pin peta). */
  label(text, x, z, y = 3.4, kindClass = '') {
    const l = { text, x, z, y, class: kindClass };
    this.labels.push(l);
    return l;
  }

  /** Cek apakah posisi bertabrakan dengan sesuatu (dipakai juga saat menaruh prop). */
  isFree(x, z, pad = 0.5) {
    for (const c of this.colliders) {
      if (Math.abs(x - c.x) < c.w / 2 + pad && Math.abs(z - c.z) < c.d / 2 + pad) return false;
    }
    for (const c of this.circles) {
      const dx = x - c.x, dz = z - c.z;
      if (dx * dx + dz * dz < (c.r + pad) * (c.r + pad)) return false;
    }
    return true;
  }
}

/** Skala UV pada geometri supaya tekstur detail tidak melar. */
export function uvScale(geo, sx, sy = sx) {
  const uv = geo.attributes.uv;
  if (!uv) return geo;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy);
  }
  uv.needsUpdate = true;
  return geo;
}

/** Bentuk persegi membulat (untuk patch tanah, jalur, kolam). */
export function roundedRectShape(w, d, r = 1) {
  const s = new THREE.Shape();
  const hw = w / 2, hd = d / 2;
  const rr = Math.min(r, Math.min(hw, hd));
  s.moveTo(-hw + rr, -hd);
  s.lineTo(hw - rr, -hd);
  s.quadraticCurveTo(hw, -hd, hw, -hd + rr);
  s.lineTo(hw, hd - rr);
  s.quadraticCurveTo(hw, hd, hw - rr, hd);
  s.lineTo(-hw + rr, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - rr);
  s.lineTo(-hw, -hd + rr);
  s.quadraticCurveTo(-hw, -hd, -hw + rr, -hd);
  return s;
}

/** Patch tanah datar dari shape (dengan UV planar). */
export function flatShapeMesh(shape, segs = 12) {
  const geo = new THREE.ShapeGeometry(shape, segs);
  geo.rotateX(-Math.PI / 2);
  // UV planar dalam satuan meter
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 2, pos.getZ(i) / 2);
  uv.needsUpdate = true;
  return geo;
}

/** Strip tanah miring (untuk tebing sungai & tanggul sawah). */
export function rampStrip(x0, x1, zInner, zOuter, yInner, yOuter) {
  const geo = new THREE.PlaneGeometry(Math.abs(x1 - x0), 1, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getZ(i) + 0.5; // 0..1
    const z = zInner + (zOuter - zInner) * t;
    const y = yInner + (yOuter - yInner) * t;
    pos.setXYZ(i, pos.getX(i) + (x0 + x1) / 2, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.abs(x1 - x0) * 0.4, uv.getY(i) * 2);
  return geo;
}
