/**
 * buildings.js — arsitektur Saranjana.
 * Semua bangunan punya "kaki" beton, dinding membulat, jendela berbingkai,
 * atap genteng melengkung, dan papan nama. Kantor & Kos punya interior
 * (cutaway: atap + dinding depan disembunyikan saat pemain masuk).
 */
import * as THREE from '../../vendor/three.module.js';
import { M } from './materials.js';
import {
  roundedBox, roundedBoxUV, mergeGeometries, tubePath, roofGable, gableRidgeCap,
  roofHip, roofShed, domeGeometry, stairsGeometry, blobGeometry, squashedSphere,
  signPanelGeometry,
} from './geometry.js';
import { uvScale } from './context.js';
import { signTex } from './textures.js';
import { signboard, powerCable, facadeTrim, roofDetails } from './props.js';

const TAU = Math.PI * 2;

const m = (geo, mat) => {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};

function signMaterial(text, opts = {}) {
  const t = signTex(text, opts);
  const mat = new THREE.MeshStandardMaterial({
    map: t.map, roughness: 0.72, metalness: 0.02, color: 0xffffff,
    emissive: 0x000000,
  });
  mat.name = 'sign:' + text;
  return mat;
}

/* ---------------------------------------------------------------------------
 * Komponen arsitektur
 * ------------------------------------------------------------------------- */
function foundation(w, parent, cw, cd, h = 0.32, mat = M.concrete()) {
  const geo = roundedBoxUV(cw + 0.5, h, cd + 0.5, 0.1, 2, 0.5);
  w.add(geo, mat, { y: h / 2 - 0.02, parent });
}

function wallBlock(w, parent, cw, ch, cd, x, y, z, mat) {
  return w.add(roundedBoxUV(cw, ch, cd, 0.09, 2, 0.45), mat, { x, y, z, parent });
}

function windowUnit(w, parent, opts) {
  const {
    x, y, z, ry = 0, ww = 1.1, wh = 1.15, frame = M.woodDark(),
    glass = M.glassWarm(), shutter = false, sill = true, bars = false,
  } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  // kaca
  const glassMesh = m(roundedBox(ww, wh, 0.06, 0.02, 2), glass);
  glassMesh.castShadow = false;
  g.add(glassMesh);
  // bingkai
  const frames = [
    roundedBox(ww + 0.16, 0.11, 0.16, 0.03, 2),
    (() => { const a = roundedBox(ww + 0.16, 0.11, 0.16, 0.03, 2); a.translate(0, -wh, 0); return a; })(),
    (() => { const a = roundedBox(0.11, wh + 0.11, 0.16, 0.03, 2); a.translate(-ww / 2, -wh / 2, 0); return a; })(),
    (() => { const a = roundedBox(0.11, wh + 0.11, 0.16, 0.03, 2); a.translate(ww / 2, -wh / 2, 0); return a; })(),
  ];
  const frameGroup = new THREE.Group();
  frameGroup.position.y = wh / 2;
  const frameMesh = m(mergeGeometries(frames), frame);
  frameGroup.add(frameMesh);
  g.add(frameGroup);
  // palang tengah
  g.add(m(roundedBox(0.07, wh, 0.09, 0.02, 1), frame));
  if (sill) {
    const s = m(roundedBox(ww + 0.3, 0.1, 0.26, 0.03, 2), M.concrete());
    s.position.y = -wh / 2 - 0.08;
    g.add(s);
  }
  if (bars) {
    const bars2 = [];
    for (let i = -2; i <= 2; i++) {
      const b = roundedBox(0.035, wh, 0.035, 0.01, 1);
      b.translate(i * (ww / 5), 0, 0.09);
      bars2.push(b);
    }
    g.add(m(mergeGeometries(bars2), M.metalDark()));
  }
  if (shutter) {
    for (const s of [-1, 1]) {
      const sh = m(roundedBox(ww * 0.46, wh * 1.02, 0.06, 0.02, 2), M.wood());
      sh.position.set(s * (ww * 0.75), 0, 0.05);
      sh.rotation.y = s * 0.5;
      sh.position.z = 0.14;
      g.add(sh);
    }
  }
  parent.add(g);
  return g;
}

function doorUnit(w, parent, opts) {
  const { x, y, z, ry = 0, dw = 1.05, dh = 2.15, mat = M.wood(), knob = true, glassTop = false } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  const panel = m(roundedBox(dw, dh, 0.1, 0.03, 2), mat);
  panel.position.y = dh / 2;
  g.add(panel);
  if (glassTop) {
    const gl = m(roundedBox(dw * 0.68, dh * 0.32, 0.05, 0.02, 2), M.glassWarm());
    gl.position.set(0, dh * 0.72, 0.07);
    g.add(gl);
  }
  const frames = [];
  for (const s of [-1, 1]) {
    const f = roundedBox(0.1, dh + 0.08, 0.16, 0.03, 2);
    f.translate(s * (dw / 2 + 0.03), dh / 2, 0);
    frames.push(f);
  }
  const top = roundedBox(dw + 0.16, 0.1, 0.16, 0.03, 2);
  top.translate(0, dh + 0.04, 0);
  frames.push(top);
  g.add(m(mergeGeometries(frames), M.woodDark()));
  if (knob) g.add(m(new THREE.SphereGeometry(0.05, 8, 6), M.brass(), dw * 0.34, dh * 0.45, 0.08));
  const step = m(roundedBox(dw + 0.5, 0.14, 0.55, 0.04, 2), M.concrete());
  step.position.set(0, 0.07, 0.32);
  g.add(step);
  parent.add(g);
  return g;
}

/** Atap pelana + lisplang + talang. */
function gableRoof(w, parent, opts) {
  const { cw, cd, rise = 2.2, y = 3.2, mat = M.roof(), overhang = 0.42, curl = 0.22 } = opts;
  const roof = roofGable(cw + 0.6, cd + 0.6, rise, { overhang, curl });
  const mesh = m(roof, mat);
  mesh.position.y = y;
  const cap = m(gableRidgeCap(cw + 0.6, rise, { overhang, radius: 0.13 }), M.roofDark());
  cap.position.y = y;
  const group = new THREE.Group();
  group.add(mesh, cap);
  // papan lisplang di kedua sisi
  const trims = [];
  for (const s of [-1, 1]) {
    const t = roundedBox(cw + 0.8, 0.22, 0.12, 0.04, 2);
    t.translate(0, y + curl * 0.6, s * (cd / 2 + overhang));
    trims.push(t);
  }
  group.add(m(mergeGeometries(trims), M.woodDark()));
  parent.add(group);
  return group;
}

function hipRoof(w, parent, opts) {
  const { cw, cd, rise = 2.2, y = 3.2, mat = M.roof(), overhang = 0.5, curl = 0.4 } = opts;
  const roof = roofHip(cw + 0.6, cd + 0.6, rise, { overhang, curl });
  const mesh = m(roof, mat);
  mesh.position.y = y;
  mesh.material.side = THREE.DoubleSide;
  const group = new THREE.Group();
  group.add(mesh);
  // lisplang tepi atap (bingkai kayu)
  const trims = [];
  const ex = (cw + 0.6) / 2 + overhang;
  const ez = (cd + 0.6) / 2 + overhang;
  for (const s2 of [-1, 1]) {
    const a = roundedBox(ex * 2 + 0.1, 0.18, 0.12, 0.04, 2);
    a.translate(0, y + curl * 0.85, s2 * ez);
    trims.push(a);
    const bb = roundedBox(0.12, 0.18, ez * 2 + 0.1, 0.04, 2);
    bb.translate(s2 * ex, y + curl * 0.85, 0);
    trims.push(bb);
  }
  group.add(m(mergeGeometries(trims), M.woodDark()));
  parent.add(group);
  return group;
}

/** Papan nama besar di atas fasad. */
function facadeSign(w, parent, opts) {
  const { text, sub = '', x = 0, y = 4.2, z = 0, wide = 6, tall = 1.1, ry = 0, bg, fg, accent } = opts;
  const mat = signMaterial(text, { bg, fg, accent, sub });
  const panel = m(signPanelGeometry(wide, tall, 0.16), mat);
  panel.position.set(x, y, z);
  panel.rotation.y = ry;
  panel.castShadow = false;
  parent.add(panel);
  // bingkai emas tipis
  const trim = m(roundedBox(wide + 0.16, tall + 0.16, 0.1, 0.05, 2), M.accentDark());
  trim.position.set(x, y, z);
  trim.rotation.y = ry;
  trim.position.z += -0.06 * Math.cos(ry);
  parent.add(trim);
  return panel;
}

function awningStrip(w, parent, opts) {
  const { x = 0, y = 3.0, z = 0, wide = 5, deep = 1.6, mat = M.awningRed(), ry = 0 } = opts;
  const geo = new THREE.PlaneGeometry(wide, deep, 10, 3);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const pz = pos.getZ(i);
    const t = pz / deep + 0.5;
    pos.setY(i, -Math.pow(t, 1.7) * 0.55);
  }
  geo.computeVertexNormals();
  geo.rotateX(-Math.PI / 2);
  const mesh = m(geo, mat);
  mesh.material.side = THREE.DoubleSide;
  mesh.castShadow = true;
  const g = new THREE.Group();
  g.add(mesh);
  const fr = [];
  const n = Math.round(wide / 0.5);
  for (let i = 0; i < n; i++) {
    const sx = -wide / 2 + (i + 0.5) * (wide / n);
    const sc = new THREE.CylinderGeometry(wide / (2 * n), wide / (2 * n), 0.02, 8, 1, false, 0, Math.PI);
    sc.rotateZ(Math.PI / 2);
    sc.translate(sx, -0.57, deep / 2 - 0.02);
    fr.push(sc);
  }
  g.add(m(mergeGeometries(fr), mat));
  g.position.set(x, y, z);
  g.rotation.y = ry;
  parent.add(g);
  return g;
}

/* ---------------------------------------------------------------------------
 * Furnitur interior
 * ------------------------------------------------------------------------- */
export function officeDesk(w, parent, x, z, ry = 0, variant = 0) {
  const g = new THREE.Group();
  const deskMat = variant % 2 ? M.woodLight() : M.wood();
  const top = m(roundedBoxUV(1.5, 0.08, 0.72, 0.03, 2, 3), deskMat);
  top.position.y = 0.74;
  g.add(top);
  for (const dx of [-0.65, 0.65]) {
    for (const dz of [-0.28, 0.28]) {
      const leg = m(roundedBox(0.07, 0.72, 0.07, 0.02, 1), M.metalDark());
      leg.position.set(dx, 0.36, dz);
      g.add(leg);
    }
  }
  // laci
  const drawer = m(roundedBox(0.44, 0.5, 0.6, 0.02, 2), deskMat);
  drawer.position.set(0.45, 0.44, 0);
  g.add(drawer);
  g.add(m(roundedBox(0.05, 0.03, 0.16, 0.01, 1), M.brass(), 0.45, 0.55, 0.31));
  // monitor
  const monitor = m(roundedBox(0.62, 0.4, 0.05, 0.02, 2), M.metalDark());
  monitor.position.set(-0.1, 1.06, -0.2);
  g.add(monitor);
  const screen = m(roundedBoxUV(0.56, 0.34, 0.02, 0.01, 2, 1), M.glassWarm());
  screen.position.set(-0.1, 1.06, -0.16);
  g.add(screen);
  g.add(m(roundedBox(0.1, 0.22, 0.1, 0.02, 1), M.metalDark(), -0.1, 0.87, -0.2));
  // keyboard & kertas
  g.add(m(roundedBox(0.42, 0.03, 0.14, 0.01, 1), M.white(), -0.1, 0.79, 0.08));
  g.add(m(roundedBox(0.3, 0.01, 0.22, 0.005, 1), M.paper(), 0.34, 0.79, 0.06));
  // mug
  g.add(m(new THREE.CylinderGeometry(0.05, 0.045, 0.1, 8), M.white(), -0.5, 0.83, 0.2));
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  parent.add(g);
  return g;
}

export function officeChair(w, parent, x, z, ry = 0, color) {
  const g = new THREE.Group();
  const mat = color ?? M.accentBlue();
  g.add(m(roundedBox(0.46, 0.1, 0.46, 0.05, 2), mat).translateY(0.46));
  const back = m(roundedBox(0.44, 0.5, 0.1, 0.05, 2), mat);
  back.position.set(0, 0.72, -0.2);
  g.add(back);
  g.add(m(new THREE.CylinderGeometry(0.05, 0.06, 0.36, 8), M.metalDark(), 0, 0.28, 0));
  const base = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    const arm = roundedBox(0.28, 0.05, 0.07, 0.02, 1);
    arm.translate(Math.cos(a) * 0.16, 0.08, Math.sin(a) * 0.16);
    arm.rotateY(-a);
    base.push(arm);
  }
  g.add(m(mergeGeometries(base), M.metalDark()));
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  parent.add(g);
  return g;
}

export function filingCabinet(w, parent, x, z, ry = 0) {
  const g = new THREE.Group();
  g.add(m(roundedBoxUV(0.9, 1.3, 0.55, 0.04, 2, 2), M.metal()).translateY(0.65));
  for (let i = 0; i < 3; i++) {
    g.add(m(roundedBox(0.72, 0.02, 0.03, 0.01, 1), M.metalDark(), 0, 0.35 + i * 0.34, 0.28));
    g.add(m(roundedBox(0.16, 0.04, 0.05, 0.01, 1), M.metalDark(), 0, 0.6 + i * 0.34, 0.29));
  }
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  parent.add(g);
  return g;
}

export function waterDispenser(w, parent, x, z) {
  const g = new THREE.Group();
  g.add(m(roundedBox(0.38, 1.0, 0.38, 0.05, 2), M.white(), 0, 0.5, 0));
  const galon = m(new THREE.CylinderGeometry(0.19, 0.16, 0.42, 12), M.glass(), 0, 1.22, 0);
  g.add(galon);
  g.add(m(roundedBox(0.1, 0.12, 0.06, 0.02, 1), M.accentBlue(), 0, 0.82, 0.21));
  g.position.set(x, 0, z);
  parent.add(g);
  return g;
}

export function bed(w, parent, x, z, ry = 0, opts = {}) {
  const g = new THREE.Group();
  const frameMat = opts.frame ?? M.wood();
  g.add(m(roundedBoxUV(1.35, 0.24, 2.05, 0.05, 2, 2), frameMat).translateY(0.3));
  g.add(m(roundedBox(1.26, 0.2, 1.95, 0.08, 2), M.white()).translateY(0.5));
  // selimut
  const blanketMat = opts.blanket ?? M.fabricBlue();
  g.add(m(roundedBox(1.3, 0.12, 1.35, 0.07, 2), blanketMat, 0, 0.63, 0.28));
  g.add(m(roundedBox(1.34, 0.06, 0.3, 0.03, 2), M.white(), 0, 0.64, -0.55));
  // bantal
  const pillow = m(roundedBox(0.62, 0.16, 0.4, 0.08, 2), M.white());
  pillow.position.set(0, 0.68, -0.78);
  pillow.rotation.y = 0.04;
  g.add(pillow);
  // kepala tempat tidur
  g.add(m(roundedBoxUV(1.42, 1.0, 0.12, 0.05, 2, 2), frameMat, 0, 0.62, -1.06));
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  parent.add(g);
  return g;
}

export function wardrobe(w, parent, x, z, ry = 0) {
  const g = new THREE.Group();
  g.add(m(roundedBoxUV(1.3, 2.0, 0.6, 0.05, 2, 2), M.woodDark()).translateY(1.0));
  g.add(m(roundedBox(0.02, 2.0, 0.03, 0.005, 1), M.woodLight(), 0, 1.0, 0.31));
  for (const s of [-1, 1]) {
    g.add(m(new THREE.SphereGeometry(0.035, 6, 5), M.brass(), s * 0.08, 1.0, 0.33));
  }
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  parent.add(g);
  return g;
}

export function bookshelf(w, parent, x, z, ry = 0) {
  const g = new THREE.Group();
  g.add(m(roundedBoxUV(1.0, 1.9, 0.42, 0.04, 2, 2), M.wood()).translateY(0.95));
  for (let i = 0; i < 4; i++) {
    const y = 0.25 + i * 0.45;
    g.add(m(roundedBox(0.9, 0.04, 0.4, 0.01, 1), M.woodDark(), 0, y, 0));
    let bx = -0.4;
    while (bx < 0.36) {
      const bw = 0.05 + w.rng() * 0.07;
      const bh = 0.22 + w.rng() * 0.1;
      const cols = [M.accentRed(), M.accentBlue(), M.fabricGreen(), M.accent(), M.fabricCream()];
      g.add(m(roundedBox(bw, bh, 0.26, 0.008, 1), cols[Math.floor(w.rng() * cols.length)], bx + bw / 2, y + bh / 2 + 0.02, 0.02));
      bx += bw + 0.012;
    }
  }
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  parent.add(g);
  return g;
}

export function sofa(w, parent, x, z, ry = 0, mat) {
  const g = new THREE.Group();
  const fabric = mat ?? M.fabricGreen();
  g.add(m(roundedBox(1.9, 0.35, 0.85, 0.1, 2), fabric, 0, 0.35, 0));
  g.add(m(roundedBox(1.9, 0.55, 0.22, 0.1, 2), fabric, 0, 0.66, -0.32));
  for (const s of [-1, 1]) g.add(m(roundedBox(0.2, 0.55, 0.85, 0.1, 2), fabric, s * 0.86, 0.55, 0));
  for (const s of [-1, 1]) g.add(m(roundedBox(0.62, 0.14, 0.62, 0.06, 2), M.fabricCream(), s * 0.45, 0.57, 0.02));
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  parent.add(g);
  return g;
}

export function rug(w, parent, x, z, wide = 2.4, deep = 1.8, mat) {
  const g = new THREE.Group();
  const r = m(roundedBox(wide, 0.03, deep, 0.02, 2), mat ?? M.fabricRed());
  r.castShadow = false;
  g.add(r);
  g.position.set(x, 0.025, z);
  parent.add(g);
  return g;
}

export function wallPoster(w, parent, x, y, z, opts = {}) {
  const texture = signTex(opts.text ?? 'SEMANGAT!', {
    bg: opts.bg ?? '#e8d6a8', fg: opts.fg ?? '#8a3b26', accent: opts.accent ?? '#d0503f',
  });
  const mat = new THREE.MeshStandardMaterial({ map: texture.map, roughness: 0.9 });
  const panel = m(signPanelGeometry(opts.w ?? 0.8, opts.h ?? 1.0, 0.03), mat);
  panel.position.set(x, y, z);
  panel.rotation.y = opts.ry ?? 0;
  panel.castShadow = false;
  parent.add(panel);
  return panel;
}

/* ---------------------------------------------------------------------------
 * Rumah generik
 * ------------------------------------------------------------------------- */
export function house(w, opts) {
  const {
    x, z, ry = 0, cw = 7, cd = 6, wallMat = M.plasterWarm(), roofMat = M.roof(),
    rise = 1.8, porch = true, signText = null, twoFloors = false, fence = false,
  } = opts;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  const wallH = twoFloors ? 5.6 : 3.1;

  foundation(w, g, cw, cd);
  // dinding
  wallBlock(w, g, cw, wallH, cd, 0, wallH / 2, 0, wallMat);
  // bingkai sudut
  const corners = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const c = roundedBox(0.28, wallH, 0.28, 0.06, 2);
      c.translate(sx * (cw / 2 - 0.1), wallH / 2, sz * (cd / 2 - 0.1));
      corners.push(c);
    }
  }
  w.add(mergeGeometries(corners), M.woodDark(), { parent: g });
  // jendela depan & samping
  windowUnit(w, g, { x: -cw * 0.24, y: 1.65, z: cd / 2 + 0.02, ww: 1.15, wh: 1.15 });
  windowUnit(w, g, { x: cw * 0.24, y: 1.65, z: cd / 2 + 0.02, ww: 1.15, wh: 1.15 });
  windowUnit(w, g, { x: cw / 2 + 0.02, y: 1.75, z: 0, ry: Math.PI / 2, ww: 1.0, wh: 1.05 });
  windowUnit(w, g, { x: -cw / 2 - 0.02, y: 1.75, z: 0, ry: -Math.PI / 2, ww: 1.0, wh: 1.05 });
  // pintu
  doorUnit(w, g, { x: 0, y: 0.02, z: cd / 2 + 0.02 });
  // teras
  if (porch) {
    const p = m(roundedBox(cw * 0.7, 0.16, 1.5, 0.06, 2), M.concrete());
    p.position.set(0, 0.08, cd / 2 + 0.85);
    g.add(p);
    for (const sx of [-1, 1]) {
      g.add(m(new THREE.CylinderGeometry(0.07, 0.08, 2.6, 6), M.woodDark(), sx * (cw * 0.3), 1.3, cd / 2 + 1.35));
    }
    const canopy = m(roundedBox(cw * 0.74, 0.14, 1.8, 0.05, 2), roofMat);
    canopy.position.set(0, 2.65, cd / 2 + 0.85);
    canopy.rotation.x = -0.14;
    g.add(canopy);
    // kursi teras
    const bench = m(roundedBox(1.3, 0.1, 0.42, 0.03, 2), M.wood());
    bench.position.set(-cw * 0.28, 0.42, cd / 2 + 0.95);
    g.add(bench);
    for (const s of [-1, 1]) g.add(m(roundedBox(0.09, 0.42, 0.4, 0.02, 1), M.woodDark(), -cw * 0.28 + s * 0.55, 0.21, cd / 2 + 0.95));
  }
  // atap
  if (twoFloors) {
    const roofGrp = hipRoof(w, g, { cw, cd, rise, y: wallH, mat: roofMat, overhang: 0.8, curl: 0.45 });
    // balkon
    const balc = m(roundedBox(cw * 0.6, 0.14, 1.2, 0.05, 2), M.concrete());
    balc.position.set(0, wallH * 0.52, cd / 2 + 0.5);
    g.add(balc);
    const rails = [];
    for (let i = 0; i <= 8; i++) {
      const rx = -cw * 0.3 + (cw * 0.6 * i) / 8;
      const b = roundedBox(0.06, 0.85, 0.06, 0.02, 1);
      b.translate(rx, wallH * 0.52 + 0.45, cd / 2 + 1.05);
      rails.push(b);
    }
    const topRail = roundedBox(cw * 0.6, 0.08, 0.1, 0.03, 1);
    topRail.translate(0, wallH * 0.52 + 0.88, cd / 2 + 1.05);
    rails.push(topRail);
    w.add(mergeGeometries(rails), M.woodDark(), { parent: g });
    windowUnit(w, g, { x: -cw * 0.2, y: wallH * 0.62, z: cd / 2 + 0.02, ww: 1.2, wh: 1.2 });
    windowUnit(w, g, { x: cw * 0.2, y: wallH * 0.62, z: cd / 2 + 0.02, ww: 1.2, wh: 1.2 });
  } else {
    const roofGrp = gableRoof(w, g, { cw, cd, rise, y: wallH, mat: roofMat });
    // cerobong kecil
    const chimney = m(roundedBox(0.5, 1.1, 0.5, 0.05, 2), M.brick());
    chimney.position.set(cw * 0.24, wallH + rise * 0.75, -cd * 0.1);
    g.add(chimney);
  }
  if (fence) {
    const posts = [];
    for (let i = 0; i <= 10; i++) {
      const fx = -cw / 2 - 1 + ((cw + 2) * i) / 10;
      const p = roundedBox(0.1, 0.9, 0.1, 0.03, 1);
      p.translate(fx, 0.45, cd / 2 + 2.4);
      posts.push(p);
    }
    const rail = roundedBox(cw + 2, 0.08, 0.06, 0.02, 1);
    rail.translate(0, 0.78, cd / 2 + 2.4);
    posts.push(rail);
    w.add(mergeGeometries(posts), M.bamboo(), { parent: g });
  }
  if (signText) {
    facadeSign(w, g, { text: signText, y: 2.55, z: cd / 2 + 0.85, wide: 2.2, tall: 0.5 });
  }
  facadeTrim(w, g, { cw, cd, wallH });
  w.group.add(g);
  w.block(x, z, Math.abs(cw * Math.cos(ry)) + Math.abs(cd * Math.sin(ry)), Math.abs(cw * Math.sin(ry)) + Math.abs(cd * Math.cos(ry)));
  return g;
}

/* ---------------------------------------------------------------------------
 * KANTOR — PT. Maju Mundur Aman Sentosa
 * ------------------------------------------------------------------------- */
export function office(w, opts = {}) {
  const { x = 20.5, z = -6.8 } = opts;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const cw = 11, cd = 10.4, wallH = 3.5;
  const roofParts = new THREE.Group();
  const frontParts = new THREE.Group();
  const interior = new THREE.Group();
  roofParts.userData.isPart = true; roofParts.userData.part = 'roof';
  frontParts.userData.isPart = true; frontParts.userData.part = 'front';
  interior.userData.isPart = true; interior.userData.part = 'interior';
  g.add(roofParts, frontParts, interior);

  foundation(w, g, cw, cd, 0.36, M.concrete());
  // lantai interior
  const floor = m(roundedBoxUV(cw - 0.6, 0.08, cd - 0.6, 0.02, 2, 2.4), M.plaza());
  floor.position.y = 0.36;
  floor.receiveShadow = true;
  interior.add(floor);

  // dinding belakang & samping (tetap terlihat)
  wallBlock(w, g, cw, wallH, 0.35, 0, wallH / 2 + 0.3, -cd / 2 + 0.18, M.plaster);
  wallBlock(w, g, 0.35, wallH, cd, -cw / 2 + 0.18, wallH / 2 + 0.3, 0, M.plaster);
  wallBlock(w, g, 0.35, wallH, cd, cw / 2 - 0.18, wallH / 2 + 0.3, 0, M.plaster);

  // dinding depan (fade saat masuk) — dua sisi pintu + kaca besar
  const frontWall = new THREE.Group();
  wallBlock(w, frontWall, cw * 0.34, wallH, 0.32, -cw * 0.33, wallH / 2 + 0.3, cd / 2 - 0.16, M.plaster);
  wallBlock(w, frontWall, cw * 0.34, wallH, 0.32, cw * 0.33, wallH / 2 + 0.3, cd / 2 - 0.16, M.plaster);
  // ambang atas
  wallBlock(w, frontWall, cw, 1.0, 0.34, 0, wallH + 0.3 - 0.5, cd / 2 - 0.16, M.plaster);
  // pintu kaca ganda + jendela
  const doorGlass = m(roundedBox(2.2, 2.3, 0.09, 0.02, 2), M.glass());
  doorGlass.position.set(0, 1.55, cd / 2 - 0.02);
  frontWall.add(doorGlass);
  const doorFrame = m(roundedBox(2.5, 0.14, 0.18, 0.04, 2), M.metalDark());
  doorFrame.position.set(0, 2.75, cd / 2);
  frontWall.add(doorFrame);
  for (const sx of [-1, 1]) {
    const post = m(roundedBox(0.14, 2.7, 0.18, 0.03, 2), M.metalDark());
    post.position.set(sx * 1.2, 1.35, cd / 2);
    frontWall.add(post);
  }
  windowUnit(w, frontWall, { x: -cw * 0.33, y: 1.95, z: cd / 2 + 0.04, ww: 2.0, wh: 1.3 });
  windowUnit(w, frontWall, { x: cw * 0.33, y: 1.95, z: cd / 2 + 0.04, ww: 2.0, wh: 1.3 });
  frontParts.add(frontWall);

  // jendela samping
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      windowUnit(w, g, {
        x: sx * (cw / 2 + 0.01), y: 1.95, z: -cd * 0.3 + i * cd * 0.3,
        ry: sx * Math.PI / 2, ww: 1.1, wh: 1.2,
      });
    }
  }
  // jendela belakang
  for (let i = 0; i < 3; i++) {
    windowUnit(w, g, { x: -cw * 0.3 + i * cw * 0.3, y: 1.95, z: -cd / 2 - 0.02, ry: Math.PI, ww: 1.1, wh: 1.2 });
  }

  // kanopi & tangga masuk
  const canopy = m(roundedBox(cw * 0.5, 0.16, 2.4, 0.06, 2), M.accentBlue());
  canopy.position.set(0, 3.1, cd / 2 + 1.0);
  canopy.rotation.x = -0.06;
  frontParts.add(canopy);
  for (const sx of [-1, 1]) {
    const col = m(new THREE.CylinderGeometry(0.12, 0.14, 3.0, 8), M.concrete());
    col.position.set(sx * cw * 0.22, 1.5, cd / 2 + 2.0);
    frontParts.add(col);
  }
  const steps = m(stairsGeometry(3.0, 0.36, 1.2, 2), M.concrete());
  steps.position.set(0, 0, cd / 2 + 1.5);
  g.add(steps);

  // lantai dua (blok ringan) + atap
  const upper = new THREE.Group();
  wallBlock(w, upper, cw * 0.72, 2.4, cd * 0.62, 0, wallH + 1.5, -cd * 0.12, M.plasterWarm);
  for (let i = 0; i < 3; i++) {
    windowUnit(w, upper, { x: -cw * 0.22 + i * cw * 0.22, y: wallH + 1.6, z: -cd * 0.12 + cd * 0.31 + 0.02, ww: 0.9, wh: 0.9, glass: M.windowLit() });
  }
  const upperRoof = gableRoof(w, upper, { cw: cw * 0.74, cd: cd * 0.64, rise: 1.5, y: wallH + 2.7, mat: M.roof(), overhang: 0.35 });
  roofParts.add(upper);
  // atap utama (datar dengan parapet) untuk sisi kanan-kiri
  const deck = m(roundedBox(cw, 0.24, cd, 0.06, 2), M.concrete());
  deck.position.y = wallH + 0.3;
  roofParts.add(deck);
  const parapets = [];
  for (const s of [-1, 1]) {
    const p1 = roundedBox(cw, 0.7, 0.24, 0.06, 2);
    p1.translate(0, wallH + 0.6, s * (cd / 2 - 0.2));
    parapets.push(p1);
    const p2 = roundedBox(0.24, 0.7, cd, 0.06, 2);
    p2.translate(s * (cw / 2 - 0.2), wallH + 0.6, 0);
    parapets.push(p2);
  }
  roofParts.add(m(mergeGeometries(parapets), M.plasterWarm()));

  // papan nama besar
  facadeSign(w, frontParts, {
    text: 'PT. MAJU MUNDUR', sub: 'AMAN SENTOSA — LOGISTIK', y: 4.55, z: cd / 2 + 0.12,
    wide: 7.4, tall: 1.35, bg: '#26527e', fg: '#fff4dc',
  });
  // tiang bendera kecil di atap
  const flagPole = m(new THREE.CylinderGeometry(0.03, 0.04, 2.4, 6), M.metal());
  flagPole.position.set(-cw * 0.32, wallH + 1.5, -cd * 0.28);
  roofParts.add(flagPole);

  /* ---------------- INTERIOR ---------------- */
  // meja resepsionis
  const counter = new THREE.Group();
  counter.add(m(roundedBoxUV(3.0, 1.05, 0.8, 0.05, 2, 2), M.wood()).translateY(0.52));
  counter.add(m(roundedBoxUV(3.1, 0.1, 0.95, 0.04, 2, 2), M.woodLight()).translateY(1.08));
  counter.position.set(0, 0.4, 3.2);
  interior.add(counter);
  const mon = m(roundedBox(0.5, 0.34, 0.04, 0.01, 2), M.metalDark());
  mon.position.set(-0.7, 1.3, 3.2);
  interior.add(mon);
  interior.add(m(roundedBox(0.46, 0.3, 0.02, 0.01, 2), M.glassWarm(), -0.7, 1.3, 3.25));
  // kursi resepsionis
  officeChair(w, interior, -0.7, 2.4, Math.PI);

  // 4 meja kerja + sekat
  const deskSpots = [
    [-3.0, -0.4, 0, 1], [-0.9, -0.4, 0, 0], [1.2, -0.4, 0, 1], [3.2, -0.4, 0, 0],
    [-3.0, -3.2, Math.PI, 0], [3.2, -3.2, Math.PI, 1],
  ];
  for (const [dx, dz, dry, variant] of deskSpots) {
    officeDesk(w, interior, dx, dz + 0.6, 0, variant);
    officeChair(w, interior, dx, dz + 1.55, Math.PI, variant ? M.accentRed() : M.accentBlue());
    if (variant === 0) {
      const divider = m(roundedBox(1.5, 0.65, 0.06, 0.02, 2), M.fabricCream());
      divider.position.set(dx, 1.15, dz + 0.35);
      interior.add(divider);
    }
  }
  // papan tulis & jam
  const board = m(roundedBoxUV(3.2, 1.5, 0.08, 0.02, 2, 1), M.white());
  board.position.set(-cw / 2 + 0.28, 2.1, -1.0);
  board.rotation.y = Math.PI / 2;
  interior.add(board);
  const clockFace = m(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 16), M.white());
  clockFace.rotation.z = Math.PI / 2;
  clockFace.position.set(cw / 2 - 0.3, 2.7, 1.6);
  interior.add(clockFace);
  // filing cabinet & dispenser
  for (let i = 0; i < 2; i++) filingCabinet(w, interior, -cw / 2 + 1.2 + i * 1.05, -cd / 2 + 1.0, 0);
  waterDispenser(w, interior, cw / 2 - 1.0, -cd / 2 + 1.2);
  // tanaman dalam ruangan
  const plantGeo = blobGeometry(0.35, 1, 0.3, 12, 1.1);
  interior.add(m(plantGeo, M.leafLight(), cw / 2 - 0.9, 1.2, 3.2));

  // ruang bos Zukerbek (sekat kaca + meja besar)
  const bossWall = new THREE.Group();
  const glassWall = m(roundedBox(0.1, 2.4, 4.2, 0.03, 2), M.glass());
  glassWall.position.set(cw / 2 - 4.2, 1.6, -cd / 2 + 2.4);
  bossWall.add(glassWall);
  for (let i = 0; i < 4; i++) {
    const f = m(roundedBox(0.13, 2.5, 0.09, 0.02, 2), M.metalDark());
    f.position.set(cw / 2 - 4.2, 1.65, -cd / 2 + 0.4 + i * 1.35);
    bossWall.add(f);
  }
  interior.add(bossWall);
  officeDesk(w, interior, cw / 2 - 2.4, -cd / 2 + 2.2, -Math.PI / 2, 0);
  officeChair(w, interior, cw / 2 - 1.5, -cd / 2 + 2.2, Math.PI / 2, M.accentRed());
  const bossSofa = sofa(w, interior, cw / 2 - 3.6, -cd / 2 + 4.6, 0);
  // karpet
  rug(w, interior, 0.6, -1.2, 4.2, 2.6, M.fabricRed());

  facadeTrim(w, g, { cw, cd, wallH });
  const roofStuff = roofDetails(w, roofParts, { cw: 4.4, cd: 4.4, y: wallH + 0.42 });
  roofStuff.position.x = -cw * 0.28;
  roofStuff.position.z = -cd * 0.18;

  w.group.add(g);
  w.block(x, z, cw + 0.4, cd + 0.4);
  // tangga & kanopi tidak menabrak
  return {
    group: g,
    parts: { roof: roofParts, front: frontParts, interior },
    center: { x, z },
    focus: { x: 0.5, z: 0.6, radius: 9 },
  };
}

/* ---------------------------------------------------------------------------
 * GUDANG
 * ------------------------------------------------------------------------- */
export function warehouse(w, opts = {}) {
  const { x = 32.5, z = -6.6 } = opts;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const cw = 9, cd = 10, wallH = 4.6;

  foundation(w, g, cw, cd, 0.3);
  // dinding belakang & samping
  wallBlock(w, g, cw, wallH, 0.4, 0, wallH / 2 + 0.3, -cd / 2 + 0.2, M.plasterMint());
  wallBlock(w, g, 0.4, wallH, cd, cw / 2 - 0.2, wallH / 2 + 0.3, 0, M.plasterMint());
  wallBlock(w, g, 0.4, wallH, cd, -cw / 2 + 0.2, wallH / 2 + 0.3, 0, M.plasterMint());
  // pintu geser besar (setengah terbuka)
  const shutter = m(roundedBox(cw * 0.55, 3.4, 0.14, 0.04, 2), M.metal());
  shutter.position.set(-cw * 0.2, 2.0, cd / 2 - 0.2);
  g.add(shutter);
  for (let i = 0; i < 10; i++) {
    const rib = m(roundedBox(cw * 0.55, 0.07, 0.18, 0.02, 1), M.metalDark());
    rib.position.set(-cw * 0.2, 0.5 + i * 0.36, cd / 2 - 0.12);
    g.add(rib);
  }
  // atap zinc bergelombang
  const roofGroup = new THREE.Group();
  const roof = roofGable(cw + 0.5, cd + 0.5, 2.0, { overhang: 0.5, curl: 0.12 });
  const roofMesh = m(roof, M.roofZinc());
  roofMesh.position.y = wallH;
  roofGroup.add(roofMesh);
  for (let i = 0; i < 8; i++) {
    const rib = m(roundedBox((cw + 0.5) * 0.98, 0.06, 0.12, 0.02, 1), M.metal());
    rib.position.set(0, wallH + 1.0 + Math.sin(i) * 0.02, -cd / 2 + 0.6 + i * (cd / 8));
    roofGroup.add(rib);
  }
  g.add(roofGroup);

  facadeSign(w, g, {
    text: 'GUDANG', sub: 'SARANJAN LOGISTIK', y: wallH + 0.7, z: cd / 2 + 0.16,
    wide: 4.2, tall: 0.9, bg: '#8a3b26', fg: '#ffe9c4',
  });
  // rak & palet
  const shelves = [];
  for (const sz of [-2.6, 0.4]) {
    for (const sx of [-cw * 0.3, 0, cw * 0.3]) {
      const rack = roundedBox(0.12, 3.0, 1.4, 0.03, 2);
      rack.translate(sx, 1.8, sz);
      shelves.push(rack);
      for (let lvl = 0; lvl < 3; lvl++) {
        const plank = roundedBox(0.9, 0.08, 1.6, 0.02, 1);
        plank.translate(sx, 0.7 + lvl * 0.9, sz);
        shelves.push(plank);
      }
    }
  }
  w.add(mergeGeometries(shelves), M.metal(), { parent: g });
  // kardus
  const rng = w.rng;
  for (let i = 0; i < 12; i++) {
    const cx = rng.range(-cw * 0.4, cw * 0.4);
    const cz = rng.range(-cd * 0.4, cd * 0.1);
    const cw2 = rng.range(0.4, 0.7), ch2 = rng.range(0.3, 0.5), cd2 = rng.range(0.4, 0.7);
    const box = m(roundedBox(cw2, ch2, cd2, 0.03, 2), rng() < 0.5 ? M.cardboard() : M.woodLight());
    box.position.set(cx, 0.55 + ch2 / 2, cz);
    box.rotation.y = rng.range(-0.4, 0.4);
    g.add(box);
  }
  // palet forklift
  const pallets = [];
  for (let i = 0; i < 4; i++) {
    const p = roundedBox(1.3, 0.14, 1.1, 0.03, 1);
    p.translate(-cw * 0.1, 0.36 + i * 0.16, cd * 0.22);
    pallets.push(p);
  }
  w.add(mergeGeometries(pallets), M.wood(), { parent: g });

  facadeTrim(w, g, { cw, cd, wallH });
  w.group.add(g);
  w.block(x, z, cw + 0.3, cd + 0.3);
  return { group: g, parts: { roof: roofGroup }, center: { x, z } };
}

/* ---------------------------------------------------------------------------
 * KOS MC — dua lantai + kamar MC (cutaway)
 * ------------------------------------------------------------------------- */
export function kos(w, opts = {}) {
  const { x = -30, z = 16.5 } = opts;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const cw = 10, cd = 9, floorH = 3.0;

  foundation(w, g, cw, cd, 0.34);
  // badan dua lantai
  const roofParts = new THREE.Group();
  const frontParts = new THREE.Group();
  const interior = new THREE.Group();
  const upperParts = new THREE.Group();
  roofParts.userData.isPart = true; roofParts.userData.part = 'roof';
  frontParts.userData.isPart = true; frontParts.userData.part = 'front';
  interior.userData.isPart = true; interior.userData.part = 'interior';
  upperParts.userData.isPart = true; upperParts.userData.part = 'upper';
  g.add(roofParts, frontParts, interior, upperParts);

  // lantai dasar (kamar MC di sisi barat)
  const floor = m(roundedBoxUV(cw - 0.5, 0.08, cd - 0.5, 0.02, 2, 2.2), M.plaza());
  floor.position.y = 0.36;
  interior.add(floor);

  // dinding luar
  wallBlock(w, g, cw, floorH + 0.2, 0.35, 0, (floorH + 0.2) / 2 + 0.3, -cd / 2 + 0.18, M.plasterMint);
  wallBlock(w, g, 0.35, floorH + 0.2, cd, -cw / 2 + 0.18, (floorH + 0.2) / 2 + 0.3, 0, M.plasterMint);
  wallBlock(w, g, 0.35, floorH + 0.2, cd, cw / 2 - 0.18, (floorH + 0.2) / 2 + 0.3, 0, M.plasterMint);

  // sekat kamar: dinding interior membagi 2 kamar
  wallBlock(w, interior, 0.22, floorH, cd - 0.4, 0, floorH / 2 + 0.36, 0, M.plaster);

  // dinding depan: pintu kamar MC (kiri) + kamar tetangga (kanan, tertutup)
  const fw = new THREE.Group();
  // panel atas
  const lintel = m(roundedBox(cw, 1.0, 0.3, 0.03, 2), M.plasterMint());
  lintel.position.set(0, floorH + 0.3 - 0.4, cd / 2 - 0.16);
  fw.add(lintel);
  // kamar tetangga: dinding penuh dengan pintu tertutup
  const otherWall = m(roundedBox(cw * 0.46, floorH - 0.4, 0.3, 0.03, 2), M.plasterMint());
  otherWall.position.set(cw * 0.26, floorH / 2 + 0.16, cd / 2 - 0.16);
  fw.add(otherWall);
  doorUnit(w, fw, { x: cw * 0.26, y: 0.4, z: cd / 2 - 0.02, dw: 0.95, dh: 2.05, mat: M.woodDark() });
  // kamar MC: dinding depan yang bisa disembunyikan
  const mcFront = new THREE.Group();
  const mcSideL = m(roundedBox(cw * 0.08, floorH - 0.4, 0.3, 0.03, 2), M.plasterMint());
  mcSideL.position.set(-cw * 0.46, floorH / 2 + 0.16, cd / 2 - 0.16);
  mcFront.add(mcSideL);
  const mcTop = m(roundedBox(cw * 0.42, 0.7, 0.3, 0.03, 2), M.plasterMint());
  mcTop.position.set(-cw * 0.24, floorH - 0.2, cd / 2 - 0.16);
  mcFront.add(mcTop);
  // pintu kamar MC dalam keadaan terbuka
  const mcDoor = m(roundedBox(0.95, 2.0, 0.08, 0.03, 2), M.wood());
  mcDoor.position.set(-cw * 0.08, 1.36, cd / 2 + 0.42);
  mcDoor.rotation.y = -1.25;
  mcFront.add(mcDoor);
  fw.add(mcFront);
  frontParts.add(fw);

  // jendela lantai dasar
  windowUnit(w, g, { x: cw * 0.26, y: 1.7, z: cd / 2 + 0.02, ww: 1.2, wh: 1.1 });
  windowUnit(w, g, { x: -cw / 2 - 0.02, y: 1.8, z: 0, ry: -Math.PI / 2, ww: 1.0, wh: 1.0 });

  // interior kamar MC (dekat dinding depan kiri): 4.4 x 3.6
  const roomCX = -cw * 0.23;
  bed(w, interior, roomCX - 0.9, 1.2, Math.PI / 2, { blanket: M.fabricBlue() });
  officeDesk(w, interior, roomCX + 0.8, 1.4, Math.PI / 2, 1);
  officeChair(w, interior, roomCX + 0.3, 1.4, -Math.PI / 2, M.fabricGreen());
  wardrobe(w, interior, roomCX - 1.5, -1.4, 0);
  bookshelf(w, interior, roomCX + 1.2, -1.4, 0);
  rug(w, interior, roomCX - 0.1, 0.9, 2.2, 1.5, M.fabricCream());
  wallPoster(w, interior, roomCX - 0.9, 2.1, -cd / 2 + 0.42, { text: 'SEMANGAT KERJA', bg: '#e8d6a8', fg: '#8a3b26' });
  wallPoster(w, interior, roomCX + 0.7, 2.0, -cd / 2 + 0.42, { text: 'KELUARGA', bg: '#cfe0e4', fg: '#26527e' });
  // kipas angin
  const fan = new THREE.Group();
  fan.add(m(new THREE.CylinderGeometry(0.05, 0.06, 0.4, 8), M.metalDark(), 0, 0.2, 0));
  const head = m(new THREE.SphereGeometry(0.02, 6, 5), M.metalDark(), 0, 0.42, 0);
  fan.add(head);
  for (let i = 0; i < 3; i++) {
    const blade = m(roundedBox(0.34, 0.02, 0.1, 0.01, 1), M.white(), 0, 0.42, 0);
    blade.rotation.y = (i / 3) * TAU;
    blade.position.x = Math.cos((i / 3) * TAU) * 0.16;
    blade.position.z = Math.sin((i / 3) * TAU) * 0.16;
    fan.add(blade);
  }
  fan.position.set(roomCX, 0.36, -1.9);
  interior.add(fan);
  // kasur tambahan (kamar tetangga)
  bed(w, interior, cw * 0.26, 1.4, Math.PI / 2, { blanket: M.fabricRed() });
  wardrobe(w, interior, cw * 0.26 + 1.1, -1.6, Math.PI);
  // saklar & colokan
  interior.add(m(roundedBox(0.16, 0.22, 0.03, 0.01, 1), M.white(), roomCX + 1.6, 1.3, cd / 2 - 0.34));

  // lantai dua
  const slab = m(roundedBoxUV(cw, 0.24, cd, 0.05, 2, 2), M.concrete());
  slab.position.y = floorH + 0.4;
  upperParts.add(slab);
  // dinding lantai dua
  wallBlock(w, upperParts, cw, floorH, 0.32, 0, floorH + 0.4 + floorH / 2, -cd / 2 + 0.16, M.plasterWarm);
  wallBlock(w, upperParts, 0.32, floorH, cd, -cw / 2 + 0.16, floorH + 0.4 + floorH / 2, 0, M.plasterWarm);
  wallBlock(w, upperParts, 0.32, floorH, cd, cw / 2 - 0.16, floorH + 0.4 + floorH / 2, 0, M.plasterWarm);
  wallBlock(w, upperParts, cw, floorH, 0.3, 0, floorH + 0.4 + floorH / 2, cd / 2 - 0.15, M.plasterWarm);
  // jendela & pintu lantai dua
  for (let i = 0; i < 3; i++) {
    windowUnit(w, upperParts, { x: -cw * 0.3 + i * cw * 0.3, y: floorH + 2.0, z: cd / 2 + 0.02, ww: 1.0, wh: 1.1 });
  }
  for (let i = 0; i < 2; i++) {
    doorUnit(w, upperParts, { x: -cw * 0.22 + i * cw * 0.44, y: floorH + 0.5, z: cd / 2 + 0.02, dw: 0.85, dh: 1.95 });
  }
  // balkon
  const balcony = m(roundedBox(cw * 0.9, 0.14, 1.1, 0.04, 2), M.concrete());
  balcony.position.set(0, floorH + 0.38, cd / 2 + 0.55);
  upperParts.add(balcony);
  const railGeos = [];
  for (let i = 0; i <= 12; i++) {
    const bx = -cw * 0.45 + (cw * 0.9 * i) / 12;
    const bar = roundedBox(0.05, 0.8, 0.05, 0.015, 1);
    bar.translate(bx, floorH + 0.8, cd / 2 + 1.05);
    railGeos.push(bar);
  }
  const railTop = roundedBox(cw * 0.9, 0.07, 0.1, 0.02, 1);
  railTop.translate(0, floorH + 1.2, cd / 2 + 1.05);
  railGeos.push(railTop);
  upperParts.add(m(mergeGeometries(railGeos), M.metalDark()));
  // jemuran di balkon
  upperParts.add(m(new THREE.CylinderGeometry(0.02, 0.02, 2.6, 4), M.black(), -1.4, floorH + 1.35, cd / 2 + 0.9).rotateZ(Math.PI / 2));
  const clothMats = [M.fabricCream(), M.fabricBlue(), M.fabricYellow()];
  for (let i = 0; i < 3; i++) {
    const cloth = m(new THREE.PlaneGeometry(0.42, 0.58, 4, 4), clothMats[i]);
    cloth.position.set(-2.4 + i * 0.9, floorH + 1.05, cd / 2 + 0.92);
    cloth.material.side = THREE.DoubleSide;
    upperParts.add(cloth);
  }
  // atap
  const roof = hipRoof(w, roofParts, { cw, cd, rise: 1.7, y: floorH * 2 + 0.4, mat: M.roofTeal(), overhang: 0.75, curl: 0.5 });
  // tangga luar
  const stair = new THREE.Group();
  const stairSteps = m(stairsGeometry(1.3, 2.2, 2.2, 7), M.concrete());
  stairSteps.rotation.y = Math.PI / 2;
  stair.add(stairSteps);
  stair.position.set(cw / 2 + 1.1, 0.05, 1.2);
  g.add(stair);
  const stairRail = [];
  for (let i = 0; i < 7; i++) {
    const post = roundedBox(0.06, 0.9, 0.06, 0.02, 1);
    post.translate(cw / 2 + 1.1, 0.35 + i * 0.3, 1.2 + 1.9 - i * 0.31);
    stairRail.push(post);
  }
  w.add(mergeGeometries(stairRail), M.metalDark(), { parent: g });
  // papan nama kos
  facadeSign(w, g, {
    text: 'KOS SALAM', sub: 'KAMAR 03 — ANDA DI SINI', y: floorH + 2.9, z: cd / 2 + 0.3,
    wide: 3.4, tall: 0.75, bg: '#3f6f9e', fg: '#fff6e0',
  });
  // AC & meteran
  for (const ax of [-2.2, 2.4]) {
    const ac = m(roundedBox(0.78, 0.48, 0.34, 0.05, 2), M.white());
    ac.position.set(ax, floorH - 0.4, cd / 2 + 0.18);
    g.add(ac);
  }

  facadeTrim(w, g, { cw, cd, wallH: floorH });
  w.group.add(g);
  w.block(x, z, cw + 0.3, cd + 0.3);
  return {
    group: g,
    parts: { roof: roofParts, front: frontParts, interior, upper: upperParts },
    center: { x, z },
    focus: { x: -cw * 0.23, z: 0.6, radius: 6.4 },
  };
}

/* ---------------------------------------------------------------------------
 * WARUNG MAKAN
 * ------------------------------------------------------------------------- */
export function warung(w, opts = {}) {
  const { x = -5, z = 14.6 } = opts;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const cw = 7.6, cd = 5;

  foundation(w, g, cw, cd, 0.26);
  const floor = m(roundedBoxUV(cw - 0.3, 0.1, cd - 0.3, 0.02, 2, 2), M.plaza());
  floor.position.y = 0.3;
  g.add(floor);
  // dinding belakang + samping
  wallBlock(w, g, cw, 3.0, 0.28, 0, 1.8, -cd / 2 + 0.14, M.plasterWarm);
  wallBlock(w, g, 0.28, 3.0, cd, -cw / 2 + 0.14, 1.8, 0, M.plasterWarm);
  wallBlock(w, g, 0.28, 3.0, cd * 0.5, cw / 2 - 0.14, 1.8, -cd * 0.25, M.plasterWarm);
  // pintu belakang
  doorUnit(w, g, { x: 1.6, y: 0.3, z: -cd / 2 + 0.02, dw: 0.9, dh: 2.0 });

  // konter + etalase kaca
  const counter = new THREE.Group();
  counter.add(m(roundedBoxUV(cw * 0.52, 1.0, 0.85, 0.05, 2, 2), M.wood()).translateY(0.5));
  counter.add(m(roundedBoxUV(cw * 0.53, 0.1, 1.0, 0.04, 2, 2), M.woodLight()).translateY(1.05));
  counter.position.set(-cw * 0.2, 0.3, -cd * 0.18);
  g.add(counter);
  // etalase
  const display = new THREE.Group();
  display.add(m(roundedBox(1.5, 0.5, 0.6, 0.04, 2), M.glassWarm()).translateY(1.3));
  display.add(m(roundedBox(1.4, 0.05, 0.5, 0.02, 1), M.metal(), 0, 1.06, 0));
  for (let i = 0; i < 4; i++) {
    display.add(m(new THREE.CylinderGeometry(0.12, 0.1, 0.1, 8), M.orange(), -0.45 + i * 0.3, 1.12, 0));
  }
  display.position.set(-cw * 0.28, 0.3, -cd * 0.2);
  g.add(display);
  // rak piring & gelas
  const shelf = new THREE.Group();
  for (let i = 0; i < 2; i++) {
    shelf.add(m(roundedBox(1.4, 0.06, 0.34, 0.02, 1), M.woodLight(), 0, 1.6 + i * 0.42, 0));
    for (let k = 0; k < 5; k++) {
      shelf.add(m(new THREE.CylinderGeometry(0.1, 0.09, 0.03, 8), M.white(), -0.5 + k * 0.25, 1.64 + i * 0.42, 0));
    }
  }
  shelf.position.set(cw * 0.22, 0.3, -cd / 2 + 0.3);
  g.add(shelf);

  // kompor & wajan
  const stove = new THREE.Group();
  stove.add(m(roundedBox(0.8, 0.72, 0.7, 0.04, 2), M.metalDark()).translateY(0.36));
  stove.add(m(new THREE.CylinderGeometry(0.26, 0.2, 0.16, 12), M.black(), 0, 0.8, 0));
  stove.add(m(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 10), M.accentRed(), 0, 0.9, 0.22));
  stove.position.set(cw * 0.14, 0.3, -cd * 0.16);
  g.add(stove);
  // tabung gas
  g.add(m(new THREE.CylinderGeometry(0.17, 0.17, 0.52, 12), M.accentRed(), cw * 0.32, 0.56, -cd * 0.2));

  // tenda terpal di depan
  awningStrip(w, g, { y: 2.95, z: cd / 2 + 0.5, wide: cw + 0.6, deep: 1.8, mat: M.awningRed() });
  // meja & kursi
  const tables = [[-2.2, 1.0], [0.4, 1.2], [2.5, 0.9]];
  for (const [tx, tz] of tables) {
    const t = new THREE.Group();
    t.add(m(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 14), M.woodLight(), 0, 0.72, 0));
    t.add(m(new THREE.CylinderGeometry(0.06, 0.07, 0.7, 6), M.metalDark(), 0, 0.36, 0));
    t.position.set(tx, 0.3, tz);
    g.add(t);
    for (const s of [-1, 1]) {
      g.add(m(new THREE.CylinderGeometry(0.16, 0.15, 0.05, 10), M.fabricRed(), tx, 0.72, tz + s * 0.85));
      g.add(m(new THREE.CylinderGeometry(0.12, 0.14, 0.4, 8), M.woodDark(), tx, 0.5, tz + s * 0.85));
    }
  }
  // menu board
  const menu = signMaterial('MENU', { bg: '#3d2b20', fg: '#ffe6b0', accent: '#f2c14e' });
  const menuPanel = m(signPanelGeometry(1.3, 0.9, 0.06), menu);
  menuPanel.position.set(-cw * 0.42, 2.4, -cd / 2 + 0.32);
  g.add(menuPanel);
  // papan nama
  facadeSign(w, g, {
    text: 'WARUNG MAKAN', sub: 'Bu Selly — Masakan Rumahan', y: 3.35, z: cd / 2 + 0.2,
    wide: 5.0, tall: 0.95, bg: '#b5462f', fg: '#fff2d6',
  });
  // lampu gantung
  for (let i = 0; i < 2; i++) {
    const bulb = m(new THREE.SphereGeometry(0.09, 8, 6), M.glassWarm(), -1.5 + i * 2.6, 2.4, 0.6, false);
    g.add(bulb);
  }

  facadeTrim(w, g, { cw, cd, wallH: 3 });
  w.group.add(g);
  w.block(x, z, cw + 0.2, cd + 0.2);
  return { group: g, parts: {}, center: { x, z } };
}

/* ---------------------------------------------------------------------------
 * PASAR
 * ------------------------------------------------------------------------- */
export function pasar(w, opts = {}) {
  const { x = -29, z = -5.8 } = opts;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const cw = 13, cd = 8.6, postH = 3.4;

  foundation(w, g, cw, cd, 0.3, M.concrete());
  const floor = m(roundedBoxUV(cw, 0.12, cd, 0.02, 2, 2.2), M.plazaAccent());
  floor.position.y = 0.32;
  g.add(floor);
  // atap besar (joglo) + tiang
  const roof = roofHip(cw + 2.2, cd + 2.2, 2.2, { overhang: 0.9, curl: 0.55 });
  const roofMesh = m(roof, M.roof());
  roofMesh.position.y = postH;
  roofMesh.material.side = THREE.DoubleSide;
  g.add(roofMesh);
  // tiang
  for (let i = 0; i < 4; i++) {
    const px = -cw / 2 + 0.9 + (i % 2) * (cw - 1.8);
    const pz = -cd / 2 + 0.9 + Math.floor(i / 2) * (cd - 1.8);
    g.add(m(new THREE.CylinderGeometry(0.16, 0.18, postH, 8), M.woodDark(), px, postH / 2 + 0.3, pz));
  }
  for (let i = 0; i < 3; i++) {
    const px = -cw / 4 + (i * cw) / 4;
    for (const pz of [-cd / 2 + 0.9, cd / 2 - 0.9]) {
      g.add(m(new THREE.CylinderGeometry(0.12, 0.14, postH, 8), M.woodDark(), px, postH / 2 + 0.3, pz));
    }
  }
  // balok
  g.add(m(roundedBox(cw, 0.2, 0.2, 0.04, 2), M.woodDark(), 0, postH + 0.2, -cd / 2 + 0.9));
  g.add(m(roundedBox(cw, 0.2, 0.2, 0.04, 2), M.woodDark(), 0, postH + 0.2, cd / 2 - 0.9));

  // los-los pedagang
  const stallMat = [M.tarpaulin(), M.awningBlue(), M.awningGreen(), M.fabricRed()];
  for (let i = 0; i < 4; i++) {
    const sx = -cw / 2 + 1.9 + i * 3.0;
    const stall = marketStallInline(w, sx, 0.4, stallMat[i % stallMat.length], i);
    stall.position.y = 0.34;
    g.add(stall);
    // meja belakang
    g.add(m(roundedBox(2.4, 0.9, 0.7, 0.03, 2), M.woodLight(), sx, 0.79, -2.4));
    for (let k = 0; k < 3; k++) {
      g.add(m(new THREE.SphereGeometry(0.13, 8, 6), [M.orange(), M.produce(), M.red()][k], sx - 0.7 + k * 0.7, 1.32, -2.4, false));
    }
  }
  // karung & keranjang
  for (let i = 0; i < 5; i++) {
    const bx = -cw / 2 + 1.2 + i * 2.5;
    g.add(m(new THREE.CylinderGeometry(0.34, 0.28, 0.4, 10), M.bamboo(), bx, 0.52, 1.9));
    g.add(m(new THREE.CylinderGeometry(0.3, 0.26, 0.12, 10), M.produce(), bx, 0.75, 1.9, false));
  }
  // papan nama
  facadeSign(w, g, {
    text: 'PASAR SARANJANA', sub: 'Sayur • Buah • Sembako', y: postH + 1.5, z: cd / 2 + 1.0,
    wide: 6.2, tall: 1.0, bg: '#2f6b4f', fg: '#fff6e0',
  });
  // lampu-lampu gantung
  for (let i = 0; i < 4; i++) {
    g.add(m(new THREE.SphereGeometry(0.08, 8, 6), M.glassWarm(), -cw / 2 + 1.9 + i * 3.0, postH - 0.4, 0.2, false));
  }

  w.group.add(g);
  w.block(x, z, cw + 0.4, cd + 0.4);
  return { group: g, parts: {}, center: { x, z } };
}

/** Stall yang sudah diposisikan lokal (dipakai pasar). */
function marketStallInline(w, sx, sz, canopyMat, variant) {
  const g = new THREE.Group();
  g.add(m(roundedBox(2.6, 0.1, 1.3, 0.03, 2), M.woodLight(), 0, 0.78, 0));
  for (const dx of [-1.2, 1.2]) {
    for (const dz of [-0.55, 0.55]) {
      g.add(m(roundedBox(0.07, 0.78, 0.07, 0.02, 1), M.woodDark(), dx, 0.39, dz));
    }
  }
  const canopy = new THREE.PlaneGeometry(3.0, 2.2, 6, 3);
  const pos = canopy.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    pos.setY(i, -Math.abs(px) * 0.16);
  }
  canopy.computeVertexNormals();
  canopy.rotateX(-Math.PI / 2);
  const cm = m(canopy, canopyMat, 0, 2.35, 0);
  cm.material.side = THREE.DoubleSide;
  g.add(cm);
  for (const dx of [-1.35, 1.35]) {
    for (const dz of [-0.9, 0.9]) {
      g.add(m(new THREE.CylinderGeometry(0.035, 0.035, 2.4, 6), M.bamboo(), dx, 1.2, dz));
    }
  }
  // dagangan
  const mats = [M.produce(), M.orange(), M.red(), M.yellow(), M.purple()];
  for (let i = 0; i < 3; i++) {
    const bx = -0.8 + i * 0.8;
    g.add(m(new THREE.CylinderGeometry(0.24, 0.19, 0.14, 10), M.bamboo(), bx, 0.9, 0));
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU;
      g.add(m(new THREE.SphereGeometry(0.075, 8, 6), mats[(i + variant) % mats.length], bx + Math.cos(a) * 0.12, 1.0, Math.sin(a) * 0.12, false));
    }
  }
  g.position.set(sx, 0, sz);
  return g;
}

/* ---------------------------------------------------------------------------
 * MASJID
 * ------------------------------------------------------------------------- */
export function masjid(w, opts = {}) {
  const { x = -16.5, z = -19 } = opts;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const cw = 9.6, cd = 9.4, wallH = 4.2;

  foundation(w, g, cw, cd, 0.4, M.concrete());
  const floor = m(roundedBoxUV(cw - 0.4, 0.1, cd - 0.4, 0.02, 2, 2), M.plaza());
  floor.position.y = 0.44;
  g.add(floor);
  wallBlock(w, g, cw, wallH, cd, 0, wallH / 2 + 0.4, 0, M.plaster);
  // pilar sudut
  const corners = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const c = roundedBox(0.5, wallH, 0.5, 0.08, 2);
    c.translate(sx * (cw / 2 - 0.2), wallH / 2 + 0.4, sz * (cd / 2 - 0.2));
    corners.push(c);
  }
  w.add(mergeGeometries(corners), M.plasterWarm(), { parent: g });
  // pintu lengkung utama (3)
  for (let i = -1; i <= 1; i++) {
    const arch = new THREE.Group();
    const frame = m(roundedBox(1.5, 2.6, 0.2, 0.06, 2), M.accentBlue());
    frame.position.set(i * 2.6, 1.7, cd / 2 + 0.02);
    arch.add(frame);
    const door = m(roundedBox(1.15, 2.2, 0.12, 0.04, 2), M.woodDark());
    door.position.set(i * 2.6, 1.5, cd / 2 + 0.1);
    arch.add(door);
    const top = m(new THREE.TorusGeometry(0.58, 0.1, 6, 14, Math.PI), M.accentBlue());
    top.position.set(i * 2.6, 3.0, cd / 2 + 0.02);
    arch.add(top);
    g.add(arch);
  }
  // jendela lengkung
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const jz = -1.8 + i * 3.6;
      windowUnit(w, g, { x: sx * (cw / 2 + 0.01), y: 2.4, z: jz, ry: sx * Math.PI / 2, ww: 1.1, wh: 1.7 });
    }
  }
  // atap bertingkat (joglo) + kubah
  const roof1 = roofHip(cw + 2.0, cd + 2.0, 1.6, { overhang: 0.8, curl: 0.5 });
  const r1 = m(roof1, M.roofTeal());
  r1.position.y = wallH + 0.4;
  r1.material.side = THREE.DoubleSide;
  g.add(r1);
  const roof2 = roofHip(cw + 0.2, cd + 0.2, 1.4, { overhang: 0.4, curl: 0.4 });
  const r2 = m(roof2, M.roofTeal());
  r2.position.y = wallH + 1.9;
  r2.material.side = THREE.DoubleSide;
  g.add(r2);
  const dome = m(domeGeometry(2.1, 1.9, 20), M.roofTeal());
  dome.position.y = wallH + 3.1;
  g.add(dome);
  // bulan sabit
  const crescent = m(new THREE.TorusGeometry(0.34, 0.09, 6, 16, Math.PI * 1.4), M.brass());
  crescent.position.set(0, wallH + 5.2, 0);
  crescent.rotation.z = -0.4;
  g.add(crescent);
  g.add(m(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), M.brass(), 0, wallH + 4.75, 0));

  // menara
  const tower = new THREE.Group();
  const towerBody = m(roundedBox(2.0, 9.0, 2.0, 0.1, 3), M.plasterWarm());
  towerBody.position.y = 4.5;
  tower.add(towerBody);
  for (let i = 0; i < 3; i++) {
    const band = m(roundedBox(2.2, 0.2, 2.2, 0.05, 2), M.accentBlue());
    band.position.y = 2.6 + i * 2.4;
    tower.add(band);
  }
  const towerTop = m(roofHip(2.4, 2.4, 1.6, { overhang: 0.55, curl: 0.4 }), M.roofTeal());
  towerTop.position.y = 9.1;
  towerTop.material.side = THREE.DoubleSide;
  tower.add(towerTop);
  const spire = m(new THREE.ConeGeometry(0.5, 1.6, 8), M.brass());
  spire.position.y = 10.6;
  tower.add(spire);
  tower.position.set(cw / 2 + 1.5, 0.4, -cd / 2 + 0.4);
  g.add(tower);
  // jendela menara
  for (let i = 0; i < 2; i++) {
    const win = m(roundedBox(0.09, 0.9, 0.7, 0.03, 2), M.glassWarm());
    win.position.set(cw / 2 + 1.5, 6.4 + i * 1.6, -cd / 2 + 0.4 + 0.0);
    win.rotation.y = Math.PI / 2;
    g.add(win);
  }
  // tempat wudhu & kolam kecil di halaman depan
  const court = m(roundedBoxUV(11, 0.12, 6, 0.04, 2, 2), M.plaza());
  court.position.set(0, 0.3, cd / 2 + 3.2);
  g.add(court);
  const wudu = new THREE.Group();
  wudu.add(m(roundedBox(2.6, 0.7, 1.2, 0.06, 2), M.plazaAccent()).translateY(0.35));
  wudu.add(m(roundedBox(2.4, 0.08, 1.0, 0.03, 2), M.water(), 0, 0.72, 0));
  for (let i = 0; i < 4; i++) {
    wudu.add(m(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 6), M.chrome(), -0.9 + i * 0.6, 0.9, -0.4));
  }
  wudu.position.set(0, 0.3, cd / 2 + 4.6);
  g.add(wudu);
  // rak sandal
  const rack = m(roundedBox(2.2, 0.5, 0.4, 0.03, 2), M.wood());
  rack.position.set(-3.4, 0.62, cd / 2 + 1.2);
  g.add(rack);

  w.group.add(g);
  w.block(x, z, cw + 0.4, cd + 0.4);
  w.block(x, z + cd / 2 + 4.6, 2.8, 1.4);
  return { group: g, parts: {}, center: { x, z } };
}

/* ---------------------------------------------------------------------------
 * SEKOLAH
 * ------------------------------------------------------------------------- */
export function sekolah(w, opts = {}) {
  const { x = -32, z = -17.5 } = opts;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const cw = 11, cd = 8.6, wallH = 4.0;

  foundation(w, g, cw, cd, 0.32);
  wallBlock(w, g, cw, wallH, cd, 0, wallH / 2 + 0.32, 0, M.plasterPink());
  // deretan jendela
  for (let i = 0; i < 5; i++) {
    windowUnit(w, g, { x: -cw * 0.36 + i * cw * 0.18, y: 2.3, z: cd / 2 + 0.02, ww: 1.0, wh: 1.5, glass: M.windowLit() });
  }
  // pintu ganda
  doorUnit(w, g, { x: -cw * 0.3, y: 0.04, z: cd / 2 + 0.02, dw: 1.2, dh: 2.2 });
  doorUnit(w, g, { x: cw * 0.05, y: 0.04, z: cd / 2 + 0.02, dw: 1.2, dh: 2.2 });
  // kanopi teras
  const canopy = m(roundedBox(cw * 0.8, 0.18, 2.4, 0.05, 2), M.concrete());
  canopy.position.set(0, 3.0, cd / 2 + 1.0);
  g.add(canopy);
  for (let i = 0; i < 4; i++) {
    g.add(m(new THREE.CylinderGeometry(0.1, 0.12, 3.0, 8), M.concrete(), -cw * 0.3 + i * cw * 0.2, 1.5, cd / 2 + 1.9));
  }
  // atap
  const roof = gableRoof(w, g, { cw, cd, rise: 1.7, y: wallH + 0.32, mat: M.roof(), overhang: 0.7 });
  // papan nama
  facadeSign(w, g, {
    text: 'SD NEGERI 2', sub: 'SARANJANA', y: wallH + 0.9, z: cd / 2 + 0.25,
    wide: 4.4, tall: 0.85, bg: '#26527e', fg: '#fff6e0',
  });
  // tiang bendera di halaman
  const pole = m(new THREE.CylinderGeometry(0.05, 0.07, 6.5, 8), M.white());
  pole.position.set(cw * 0.34, 3.25, cd / 2 + 3.6);
  g.add(pole);
  const flag = m(new THREE.PlaneGeometry(1.4, 0.9, 5, 3), M.accentRed());
  flag.position.set(cw * 0.34 + 0.72, 5.9, cd / 2 + 3.6);
  flag.material.side = THREE.DoubleSide;
  g.add(flag);
  // bangku & tempat sampah
  for (let i = 0; i < 2; i++) {
    const b = m(roundedBox(1.6, 0.1, 0.4, 0.03, 2), M.wood(), -cw * 0.2 + i * 3.2, 0.5, cd / 2 + 3.0);
    g.add(b);
    for (const s of [-1, 1]) g.add(m(roundedBox(0.08, 0.5, 0.36, 0.02, 1), M.metalDark(), -cw * 0.2 + i * 3.2 + s * 0.65, 0.25, cd / 2 + 3.0));
  }
  w.group.add(g);
  w.block(x, z, cw + 0.3, cd + 0.3);
  return { group: g, parts: {}, center: { x, z } };
}

/* ---------------------------------------------------------------------------
 * KLINIK
 * ------------------------------------------------------------------------- */
export function klinik(w, opts = {}) {
  const { x = 11, z = -17 } = opts;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const cw = 7.4, cd = 6.4, wallH = 3.4;

  foundation(w, g, cw, cd, 0.3);
  wallBlock(w, g, cw, wallH, cd, 0, wallH / 2 + 0.3, 0, M.plasterBlue());
  // jendela + pintu kaca
  windowUnit(w, g, { x: -cw * 0.28, y: 1.9, z: cd / 2 + 0.02, ww: 1.5, wh: 1.3 });
  windowUnit(w, g, { x: cw * 0.28, y: 1.9, z: cd / 2 + 0.02, ww: 1.5, wh: 1.3 });
  doorUnit(w, g, { x: 0, y: 0.04, z: cd / 2 + 0.02, dw: 1.1, dh: 2.2, mat: M.white(), glassTop: true });
  // atap datar + parapet
  const deck = m(roundedBox(cw + 0.4, 0.26, cd + 0.4, 0.05, 2), M.concrete());
  deck.position.y = wallH + 0.3;
  g.add(deck);
  const par = [];
  for (const s of [-1, 1]) {
    const p1 = roundedBox(cw + 0.4, 0.6, 0.22, 0.05, 2); p1.translate(0, wallH + 0.7, s * (cd / 2 + 0.1)); par.push(p1);
  }
  w.add(mergeGeometries(par), M.plasterBlue(), { parent: g });
  // tanda palang merah
  const crossMat = M.accentRed();
  const c1 = m(roundedBox(0.9, 0.28, 0.08, 0.04, 2), crossMat);
  c1.position.set(-cw * 0.36, wallH + 1.2, cd / 2 + 0.1);
  const c2 = m(roundedBox(0.28, 0.9, 0.08, 0.04, 2), crossMat);
  c2.position.set(-cw * 0.36, wallH + 1.2, cd / 2 + 0.1);
  g.add(c1, c2);
  // kursi tunggu
  for (let i = 0; i < 3; i++) {
    g.add(m(roundedBox(0.5, 0.09, 0.5, 0.03, 2), M.accentBlue(), -cw * 0.28 + i * 0.7, 0.48, cd / 2 + 0.9));
    g.add(m(roundedBox(0.5, 0.4, 0.08, 0.03, 2), M.accentBlue(), -cw * 0.28 + i * 0.7, 0.7, cd / 2 + 0.68));
  }
  facadeSign(w, g, {
    text: 'KLINIK SEHAT', sub: 'Buka 08.00 – 20.00', y: wallH + 1.9, z: cd / 2 + 0.12,
    wide: 3.6, tall: 0.7, bg: '#2f7f8d', fg: '#fff6e0',
  });
  facadeTrim(w, g, { cw, cd, wallH });
  roofDetails(w, g, { cw: cw - 2.4, cd: cd - 2.4, y: wallH + 0.46 });
  w.group.add(g);
  w.block(x, z, cw + 0.3, cd + 0.3);
  return { group: g, parts: {}, center: { x, z } };
}

/* ---------------------------------------------------------------------------
 * MINIMARKET
 * ------------------------------------------------------------------------- */
export function minimarket(w, opts = {}) {
  const { x = 7, z = 16.4 } = opts;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const cw = 8.6, cd = 8.4, wallH = 3.6;

  foundation(w, g, cw, cd, 0.28);
  wallBlock(w, g, cw, wallH, cd, 0, wallH / 2 + 0.28, 0, M.plaster);
  // fasad kaca besar
  const glassW = cw * 0.78;
  const glass = m(roundedBox(glassW, 2.4, 0.1, 0.03, 2), M.glass());
  glass.position.set(-cw * 0.06, 1.6, cd / 2 + 0.02);
  g.add(glass);
  for (let i = 0; i < 5; i++) {
    g.add(m(roundedBox(0.1, 2.5, 0.14, 0.02, 2), M.metalDark(), -cw * 0.06 - glassW / 2 + (i * glassW) / 4, 1.6, cd / 2 + 0.04));
  }
  // pintu geser
  const door = m(roundedBox(1.5, 2.3, 0.08, 0.02, 2), M.glassWarm());
  door.position.set(cw * 0.3, 1.45, cd / 2 + 0.06);
  g.add(door);
  // atap datar + parapet, papan nama di atas fasad (terbaca dari kamera atas)
  const deck = m(roundedBox(cw + 0.3, 0.3, cd + 0.3, 0.05, 2), M.concrete());
  deck.position.y = wallH + 0.28;
  g.add(deck);
  const parapets = [];
  for (const s3 of [-1, 1]) {
    const p1 = roundedBox(cw + 0.4, 0.75, 0.26, 0.05, 2);
    p1.translate(0, wallH + 0.78, s3 * (cd / 2));
    parapets.push(p1);
    const p2 = roundedBox(0.26, 0.75, cd + 0.4, 0.05, 2);
    p2.translate(s3 * (cw / 2), wallH + 0.78, 0);
    parapets.push(p2);
  }
  w.add(mergeGeometries(parapets), M.plaster(), { parent: g });
  facadeSign(w, g, {
    text: 'MINIMARKET', sub: 'SARANJANA MART', y: wallH + 1.45, z: cd / 2 + 0.1,
    wide: 6.6, tall: 1.05, bg: '#c8452f', fg: '#fff4dc',
  });
  // garis merah khas minimarket
  const stripe = m(roundedBox(cw, 0.28, 0.1, 0.03, 2), M.accentRed());
  stripe.position.set(0, wallH - 0.15, cd / 2 + 0.08);
  g.add(stripe);
  // rak di dalam (terlihat dari jalan)
  for (let i = 0; i < 3; i++) {
    g.add(m(roundedBox(2.2, 1.5, 0.5, 0.03, 2), M.metal(), -cw * 0.25 + i * 2.1, 1.05, -0.6));
    for (let k = 0; k < 4; k++) {
      const cols = [M.accentRed(), M.accent, M.produce(), M.accentBlue()];
      g.add(m(roundedBox(1.8, 0.18, 0.36, 0.03, 1), cols[(i + k) % cols.length], -cw * 0.25 + i * 2.1, 0.6 + k * 0.34, -0.6, false));
    }
  }
  // AC + spanduk
  const ac = m(roundedBox(0.9, 0.55, 0.4, 0.04, 2), M.white());
  ac.position.set(-cw * 0.32, wallH - 0.15, cd / 2 + 0.25);
  g.add(ac);
  // gerobak es / kotak promo di depan
  g.add(m(roundedBox(1.1, 0.7, 0.9, 0.05, 2), M.accentBlue(), cw * 0.42, 0.63, cd / 2 + 1.0));
  g.add(m(roundedBox(1.0, 0.1, 0.8, 0.03, 2), M.white(), cw * 0.42, 1.03, cd / 2 + 1.0));

  facadeTrim(w, g, { cw, cd, wallH });
  roofDetails(w, g, { cw: cw - 2, cd: cd - 2, y: wallH + 0.45 });
  w.group.add(g);
  w.block(x, z, cw + 0.3, cd + 0.3);
  return { group: g, parts: {}, center: { x, z } };
}

/* ---------------------------------------------------------------------------
 * KONTRAKAN (3 pintu)
 * ------------------------------------------------------------------------- */
export function kontrakan(w, opts = {}) {
  const { x = -19, z = 15.5 } = opts;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const cw = 6.4, cd = 7, wallH = 3.2;

  foundation(w, g, cw, cd, 0.26);
  wallBlock(w, g, cw, wallH, cd, 0, wallH / 2 + 0.26, 0, M.plasterMint());
  // 3 pintu
  for (let i = 0; i < 3; i++) {
    doorUnit(w, g, { x: -cw * 0.3 + i * cw * 0.3, y: 0.04, z: cd / 2 + 0.02, dw: 0.85, dh: 2.05, mat: M.woodDark() });
    windowUnit(w, g, { x: -cw * 0.3 + i * cw * 0.3, y: 2.3, z: cd / 2 + 0.02, ww: 0.7, wh: 0.7 });
  }
  const roof = gableRoof(w, g, { cw, cd, rise: 1.3, y: wallH + 0.26, mat: M.roofZinc(), overhang: 0.45 });
  // teras
  const porch = m(roundedBox(cw + 0.4, 0.14, 1.4, 0.04, 2), M.concrete());
  porch.position.set(0, 0.34, cd / 2 + 0.65);
  g.add(porch);
  facadeSign(w, g, {
    text: 'KONTRAKAN', sub: '2 kamar • halaman', y: wallH + 0.75, z: cd / 2 + 0.2,
    wide: 2.6, tall: 0.55, bg: '#6d4a33', fg: '#ffe9c4',
  });
  // jemuran & pot
  const line = m(new THREE.CylinderGeometry(0.015, 0.015, 3.4, 4), M.black());
  line.rotation.z = Math.PI / 2;
  line.position.set(0, 2.1, cd / 2 + 1.8);
  g.add(line);
  const cloth = m(new THREE.PlaneGeometry(0.5, 0.7, 3, 3), M.fabricBlue());
  cloth.position.set(-0.6, 1.7, cd / 2 + 1.8);
  cloth.material.side = THREE.DoubleSide;
  g.add(cloth);

  w.group.add(g);
  w.block(x, z, cw + 0.3, cd + 0.3);
  return { group: g, parts: {}, center: { x, z } };
}

/* ---------------------------------------------------------------------------
 * RUMAH SAKIT (seberang sungai)
 * ------------------------------------------------------------------------- */
export function rumahSakit(w, opts = {}) {
  const { x = 11, z = 33 } = opts;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const cw = 11, cd = 7, wallH = 5.4;

  foundation(w, g, cw, cd, 0.34);
  wallBlock(w, g, cw, wallH, cd, 0, wallH / 2 + 0.34, 0, M.white());
  // jendela 2 lantai
  for (let f = 0; f < 2; f++) {
    for (let i = 0; i < 4; i++) {
      windowUnit(w, g, {
        x: -cw * 0.36 + i * cw * 0.24, y: 1.4 + f * 2.4, z: cd / 2 + 0.02,
        ww: 1.0, wh: 1.0, glass: f === 0 ? M.windowLit() : M.glassWarm(),
      });
    }
  }
  // pintu utama + kanopi
  doorUnit(w, g, { x: 0, y: 0.04, z: cd / 2 + 0.02, dw: 1.6, dh: 2.4, mat: M.white(), glassTop: true });
  const canopy = m(roundedBox(4.4, 0.16, 2.0, 0.05, 2), M.accentRed());
  canopy.position.set(0, 3.2, cd / 2 + 0.9);
  g.add(canopy);
  // atap datar
  const deck = m(roundedBox(cw + 0.4, 0.24, cd + 0.4, 0.05, 2), M.concrete());
  deck.position.y = wallH + 0.34;
  g.add(deck);
  // palang merah besar
  const c1 = m(roundedBox(1.6, 0.5, 0.12, 0.06, 2), M.accentRed());
  c1.position.set(0, wallH + 1.1, cd / 2 + 0.15);
  const c2 = m(roundedBox(0.5, 1.6, 0.12, 0.06, 2), M.accentRed());
  c2.position.set(0, wallH + 1.1, cd / 2 + 0.15);
  g.add(c1, c2);
  facadeSign(w, g, {
    text: 'RUMAH SAKIT', sub: 'SARANJANA', y: wallH + 2.4, z: cd / 2 + 0.1,
    wide: 4.6, tall: 0.85, bg: '#2f5d8a', fg: '#fff6e0',
  });
  // ambulans sederhana
  const amb = new THREE.Group();
  amb.add(m(roundedBox(1.9, 1.5, 3.6, 0.18, 3), M.white(), 0, 0.95, 0));
  amb.add(m(roundedBox(1.7, 0.6, 1.1, 0.12, 2), M.glass(), 0, 1.45, 0.9, false));
  const tires = [];
  for (const dx of [-0.85, 0.85]) for (const dz of [-1.1, 1.1]) {
    const t = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10);
    t.rotateZ(Math.PI / 2); t.translate(dx, 0.32, dz); tires.push(t);
  }
  amb.add(m(mergeGeometries(tires), M.tire()));
  const stripe = m(roundedBox(1.94, 0.18, 3.3, 0.06, 2), M.accentRed(), 0, 0.9, 0, false);
  amb.add(stripe);
  amb.position.set(cw * 0.62, 0, cd / 2 + 1.6);
  amb.rotation.y = 0.5;
  g.add(amb);

  facadeTrim(w, g, { cw, cd, wallH });
  roofDetails(w, g, { cw: cw - 3, cd: cd - 2, y: wallH + 0.46 });
  w.group.add(g);
  w.block(x, z, cw + 0.3, cd + 0.3);
  return { group: g, parts: {}, center: { x, z } };
}

/* ---------------------------------------------------------------------------
 * PENDOPO (alun-alun) & GAZEBO (taman)
 * ------------------------------------------------------------------------- */
export function pendopo(w, opts = {}) {
  const { x = 3, z = -7 } = opts;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const cw = 8, cd = 6, postH = 3.4;

  // lantai
  w.add(roundedBoxUV(cw + 0.6, 0.36, cd + 0.6, 0.06, 2, 1.8), M.plazaAccent(), { y: 0.18, parent: g });
  // tiang
  const posts = [];
  for (let i = 0; i < 4; i++) {
    const px = (i % 2 ? 1 : -1) * (cw / 2 - 0.7);
    const pz = (i < 2 ? -1 : 1) * (cd / 2 - 0.7);
    const post = roundedBox(0.28, postH, 0.28, 0.06, 2);
    post.translate(px, postH / 2 + 0.36, pz);
    posts.push(post);
    const base = roundedBox(0.42, 0.2, 0.42, 0.05, 2);
    base.translate(px, 0.46, pz);
    posts.push(base);
  }
  w.add(mergeGeometries(posts), M.woodDark(), { parent: g });
  // atap joglo dua tingkat
  const roof1 = m(roofHip(cw + 1.2, cd + 1.2, 2.0, { overhang: 0.5, curl: 0.55 }), M.roof());
  roof1.position.y = postH + 0.36;
  roof1.material.side = THREE.DoubleSide;
  g.add(roof1);
  const roof2 = m(roofHip(cw - 0.6, cd - 0.6, 1.5, { overhang: 0.3, curl: 0.3 }), M.roofDark());
  roof2.position.y = postH + 1.95;
  roof2.material.side = THREE.DoubleSide;
  g.add(roof2);
  // ornamen puncak
  g.add(m(new THREE.ConeGeometry(0.28, 1.0, 8), M.brass(), 0, postH + 2.9, 0));
  // lampu gantung tengah
  g.add(m(new THREE.SphereGeometry(0.22, 12, 10), M.glassWarm(), 0, postH + 0.1, 0, false));
  // bangku keliling
  for (const s of [-1, 1]) {
    const b = m(roundedBox(cw - 1.4, 0.12, 0.5, 0.03, 2), M.wood(), 0, 0.8, s * (cd / 2 - 1.3));
    g.add(b);
    for (const dx of [-cw * 0.3, cw * 0.3]) {
      g.add(m(roundedBox(0.1, 0.44, 0.42, 0.02, 1), M.woodDark(), dx, 0.58, s * (cd / 2 - 1.3)));
    }
  }
  w.group.add(g);
  w.block(x, z, cw, cd);
  return { group: g, parts: {}, center: { x, z } };
}

export function gazebo(w, opts = {}) {
  const { x = 20, z = 22 } = opts;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const r = 1.85;
  // lantai segi enam
  const floor = m(new THREE.CylinderGeometry(r, r + 0.15, 0.3, 6), M.wood());
  floor.position.y = 0.15;
  g.add(floor);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const post = m(roundedBox(0.12, 2.4, 0.12, 0.03, 2), M.woodDark(), Math.cos(a) * (r - 0.2), 1.5, Math.sin(a) * (r - 0.2));
    g.add(post);
  }
  const roof = m(roofHip(r * 2.4, r * 2.4, 1.4, { overhang: 0.4, curl: 0.5 }), M.thatch());
  roof.position.y = 2.7;
  roof.material.side = THREE.DoubleSide;
  g.add(roof);
  // bangku dalam
  g.add(m(new THREE.CylinderGeometry(r - 0.55, r - 0.55, 0.1, 6), M.woodLight(), 0, 0.55, 0));
  w.group.add(g);
  w.blockCircle(x, z, r + 0.2);
  return { group: g, parts: {}, center: { x, z } };
}

export { signMaterial, facadeSign, windowUnit, doorUnit, gableRoof, hipRoof, m as bmesh };
