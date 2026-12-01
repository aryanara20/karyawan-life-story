/**
 * materials.js — perpustakaan material bersama.
 * Kuncinya: sedikit material, warna dari palet, detail dari tekstur grayscale,
 * plus "rim fill" tipis lewat onBeforeCompile supaya bentuk membulat terbaca.
 */
import * as THREE from '../../vendor/three.module.js';
import { PALETTE as P } from './palette.js';
import {
  grainTex, stuccoTex, plankTex, roofTileTex, pavingTex, asphaltTex,
  grassDetailTex, thatchTex, batikTex, awningTex, fabricTex, leafTex,
  waterNormalTex, shadowBlobTex,
} from './textures.js';

const cache = new Map();

let rimColor = new THREE.Color(0xffe6c2);
let rimStrength = 0.12;
let nightFactor = 0;

/** Patch shader: tambahkan rim light lembut + sedikit wrap. */
function applyRim(material, strength = 0.12, tint = 0xffe6c2) {
  material.userData.rim = strength;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: new THREE.Color(tint) };
    shader.uniforms.uRimStrength = { value: strength };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `uniform vec3 uRimColor;
         uniform float uRimStrength;
         void main() {`
      )
      .replace(
        '#include <tonemapping_fragment>',
        `float rimTerm = pow( 1.0 - clamp( abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) ), 0.0, 1.0 ), 2.6 );
         outgoingLight += uRimColor * rimTerm * uRimStrength;
         #include <tonemapping_fragment>`
      );
  };
  material.customProgramCacheKey = () => `rim-${strength}`;
  return material;
}

function make(key, opts, rim = 0.12) {
  if (cache.has(key)) return cache.get(key);
  const mat = new THREE.MeshStandardMaterial({
    color: opts.color ?? 0xffffff,
    roughness: opts.roughness ?? 0.82,
    metalness: opts.metalness ?? 0.0,
    map: opts.map ?? null,
    normalMap: opts.normalMap ?? null,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
    depthWrite: opts.depthWrite ?? true,
    alphaTest: opts.alphaTest ?? 0,
    envMapIntensity: opts.envMapIntensity ?? 0.55,
    flatShading: !!opts.flat,
  });
  if (opts.normalScale) mat.normalScale.set(opts.normalScale, opts.normalScale);
  if (rim > 0) applyRim(mat, rim, opts.rimTint ?? 0xffe6c2);
  mat.name = key;
  cache.set(key, mat);
  return mat;
}

const grain = () => grainTex().map;
const stucco = () => stuccoTex().map;
const plank = () => plankTex().map;
const roofTex = () => roofTileTex().map;
const paving = () => pavingTex().map;
const asphalt = () => asphaltTex().map;
const grassTex = () => grassDetailTex().map;
const thatch = () => thatchTex().map;
const fabric = () => fabricTex().map;
const leaf = () => leafTex().map;
const waterN = () => waterNormalTex().map;

function repeat(mat, x, y) {
  if (!mat || !mat.map) return mat;
  mat.map.repeat.set(x, y);
  return mat;
}

export const M = {
  // ---- tanah & jalan
  grass: () => make('grass', { color: P.grass, map: grassTex(), roughness: 0.95 }, 0.06),
  grassDark: () => make('grassDark', { color: P.grassDark, map: grassTex(), roughness: 0.95 }, 0.06),
  grassLight: () => make('grassLight', { color: P.grassLight, map: grassTex(), roughness: 0.95 }, 0.06),
  rice: () => make('rice', { color: P.rice, map: grassTex(), roughness: 0.9 }, 0.07),
  dirt: () => make('dirt', { color: P.dirtPath, map: grain(), roughness: 0.98 }, 0.05),
  soil: () => make('soil', { color: P.soil, map: grain(), roughness: 0.96 }, 0.05),
  soilLight: () => make('soilLight', { color: P.soilLight, map: grain(), roughness: 0.96 }, 0.05),
  soilDark: () => make('soilDark', { color: P.soilDark, map: grain(), roughness: 0.96 }, 0.05),
  rock: () => make('rock', { color: P.rock, map: grain(), roughness: 0.9 }, 0.08),
  asphalt: () => make('asphalt', { color: P.asphalt, map: asphalt(), roughness: 0.94 }, 0.04),
  asphaltLine: () => make('asphaltLine', { color: 0xf1e6c8, roughness: 0.8 }, 0.05),
  sidewalk: () => make('sidewalk', { color: P.sidewalk, map: paving(), roughness: 0.9 }, 0.06),
  plaza: () => make('plaza', { color: P.plaza, map: paving(), roughness: 0.88 }, 0.06),
  plazaAccent: () => make('plazaAccent', { color: P.plazaAccent, map: paving(), roughness: 0.88 }, 0.06),

  // ---- dinding
  plaster: () => make('plaster', { color: P.plaster, map: stucco(), roughness: 0.92 }, 0.1),
  plasterWarm: () => make('plasterWarm', { color: P.plasterWarm, map: stucco(), roughness: 0.92 }, 0.1),
  plasterMint: () => make('plasterMint', { color: P.plasterMint, map: stucco(), roughness: 0.92 }, 0.1),
  plasterBlue: () => make('plasterBlue', { color: P.plasterBlue, map: stucco(), roughness: 0.92 }, 0.1),
  plasterPink: () => make('plasterPink', { color: P.plasterPink, map: stucco(), roughness: 0.92 }, 0.1),
  concrete: () => make('concrete', { color: P.concrete, map: stucco(), roughness: 0.93 }, 0.07),
  brick: () => make('brick', { color: 0xb9705a, map: stucco(), roughness: 0.9 }, 0.08),

  // ---- kayu & bambu
  wood: () => make('wood', { color: P.wood, map: plank(), roughness: 0.8 }, 0.11),
  woodDark: () => make('woodDark', { color: P.woodDark, map: plank(), roughness: 0.8 }, 0.11),
  woodLight: () => make('woodLight', { color: P.woodLight, map: plank(), roughness: 0.78 }, 0.11),
  bamboo: () => make('bamboo', { color: P.bamboo, map: grain(), roughness: 0.72 }, 0.1),
  thatch: () => make('thatch', { color: P.thatch, map: thatch(), roughness: 0.95 }, 0.06),

  // ---- atap
  roof: () => make('roof', { color: P.roof, map: roofTex(), roughness: 0.88 }, 0.1),
  roofDark: () => make('roofDark', { color: P.roofDark, map: roofTex(), roughness: 0.88 }, 0.1),
  roofLight: () => make('roofLight', { color: P.roofLight, map: roofTex(), roughness: 0.88 }, 0.1),
  roofTeal: () => make('roofTeal', { color: P.roofTeal, map: roofTex(), roughness: 0.82, metalness: 0.03 }, 0.1),
  roofBlue: () => make('roofBlue', { color: P.roofBlue, map: roofTex(), roughness: 0.84, metalness: 0.03 }, 0.1),
  roofZinc: () => make('roofZinc', { color: 0x8b979a, map: grain(), roughness: 0.62, metalness: 0.3 }, 0.14),

  // ---- logam & kaca
  metal: () => make('metal', { color: P.metal, roughness: 0.42, metalness: 0.65 }, 0.2),
  metalDark: () => make('metalDark', { color: P.metalDark, roughness: 0.5, metalness: 0.55 }, 0.16),
  brass: () => make('brass', { color: 0xc9a44a, roughness: 0.34, metalness: 0.8 }, 0.22),
  chrome: () => make('chrome', { color: 0xdfe6e8, roughness: 0.18, metalness: 0.9 }, 0.28),
  tire: () => make('tire', { color: 0x27282c, roughness: 0.92 }, 0.05),
  black: () => make('black', { color: 0x1d1b1a, roughness: 0.8 }, 0.06),
  white: () => make('white', { color: 0xf7f2e6, roughness: 0.8 }, 0.08),

  glass: () => make('glass', {
    color: P.glass, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.42,
    emissive: 0xffd9a0, emissiveIntensity: 0, depthWrite: false, envMapIntensity: 1.2,
  }, 0.3),
  glassWarm: () => make('glassWarm', {
    color: P.glassWarm, roughness: 0.2, transparent: true, opacity: 0.55,
    emissive: 0xffc46a, emissiveIntensity: 0.25, depthWrite: false,
  }, 0.2),
  windowLit: () => make('windowLit', {
    color: 0xffdca6, roughness: 0.5, emissive: 0xffb75e, emissiveIntensity: 0,
  }, 0.1),

  // ---- tekstil
  fabricRed: () => make('fabricRed', { color: P.fabricRed, map: fabric(), roughness: 0.9 }, 0.08),
  fabricGreen: () => make('fabricGreen', { color: P.fabricGreen, map: fabric(), roughness: 0.9 }, 0.08),
  fabricBlue: () => make('fabricBlue', { color: P.fabricBlue, map: fabric(), roughness: 0.9 }, 0.08),
  fabricCream: () => make('fabricCream', { color: P.fabricCream, map: fabric(), roughness: 0.9 }, 0.08),
  fabricYellow: () => make('fabricYellow', { color: P.fabricYellow, map: fabric(), roughness: 0.9 }, 0.08),
  awningRed: () => make('awningRed', { color: 0xffffff, map: awningTex('#d8503f', '#f4e6c9').map, roughness: 0.86, side: THREE.DoubleSide }, 0.1),
  awningGreen: () => make('awningGreen', { color: 0xffffff, map: awningTex('#4f8d61', '#f4e6c9').map, roughness: 0.86, side: THREE.DoubleSide }, 0.1),
  awningBlue: () => make('awningBlue', { color: 0xffffff, map: awningTex('#3f6f9e', '#f4e6c9').map, roughness: 0.86, side: THREE.DoubleSide }, 0.1),
  tarpaulin: () => make('tarpaulin', { color: 0xe8a03c, map: fabric(), roughness: 0.85, side: THREE.DoubleSide }, 0.09),
  batik: () => make('batik', { color: 0xffffff, map: batikTex('#7a4526', '#ecd9ac').map, roughness: 0.78 }, 0.14),

  // ---- alam
  leaf: () => make('leaf', { color: P.leaf, map: leaf(), roughness: 0.72 }, 0.16, 0xfff0c8),
  leafDark: () => make('leafDark', { color: P.leafDark, map: leaf(), roughness: 0.72 }, 0.14),
  leafLight: () => make('leafLight', { color: P.leafLight, map: leaf(), roughness: 0.7 }, 0.16),
  leafPalm: () => make('leafPalm', { color: P.leafPalm, map: leaf(), roughness: 0.7 }, 0.16),
  leafBanana: () => make('leafBanana', { color: P.leafBanana, map: leaf(), roughness: 0.68 }, 0.16),
  trunk: () => make('trunk', { color: P.trunk, map: plank(), roughness: 0.9 }, 0.08),
  trunkDark: () => make('trunkDark', { color: P.trunkDark, map: plank(), roughness: 0.9 }, 0.08),
  flowerRed: () => make('flowerRed', { color: P.flowerRed, roughness: 0.75 }, 0.18),
  flowerPink: () => make('flowerPink', { color: P.flowerPink, roughness: 0.75 }, 0.18),
  flowerYellow: () => make('flowerYellow', { color: P.flowerYellow, roughness: 0.75 }, 0.18),
  flowerWhite: () => make('flowerWhite', { color: P.flowerWhite, roughness: 0.75 }, 0.18),
  flowerPurple: () => make('flowerPurple', { color: P.flowerPurple, roughness: 0.75 }, 0.18),
  terracotta: () => make('terracotta', { color: 0xc06a48, roughness: 0.85 }, 0.1),
  water: () => make('water', {
    color: P.water, roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.88,
    normalMap: waterN(), normalScale: 0.45, envMapIntensity: 1.5,
  }, 0.35),
  waterDeep: () => make('waterDeep', {
    color: P.waterDeep, roughness: 0.06, metalness: 0.2, transparent: true, opacity: 0.94,
    normalMap: waterN(), normalScale: 0.35, envMapIntensity: 1.6,
  }, 0.3),

  // ---- aksen UI/world
  accent: () => make('accent', { color: P.accent, roughness: 0.62 }, 0.14),
  accentDark: () => make('accentDark', { color: P.accentDark, roughness: 0.62 }, 0.14),
  accentRed: () => make('accentRed', { color: P.accentRed, roughness: 0.7 }, 0.14),
  accentBlue: () => make('accentBlue', { color: P.accentBlue, roughness: 0.7 }, 0.14),
  paper: () => make('paper', { color: 0xf6efdc, roughness: 0.95 }, 0.05),
  cardboard: () => make('cardboard', { color: 0xc79a63, map: grain(), roughness: 0.95 }, 0.06),
  produce: () => make('produce', { color: 0x7fae52, roughness: 0.8 }, 0.12),
  orange: () => make('orange', { color: 0xdf8a3a, roughness: 0.8 }, 0.12),
  red: () => make('red', { color: 0xc94b3c, roughness: 0.8 }, 0.12),
  yellow: () => make('yellow', { color: 0xe9bf49, roughness: 0.8 }, 0.12),
  purple: () => make('purple', { color: 0x8d6bab, roughness: 0.8 }, 0.12),
  mountain: () => make('mountain', { color: P.mountain, roughness: 1 }, 0),
  farMountain: () => make('farMountain', { color: P.mountainFar, roughness: 1 }, 0),
  fish: () => make('fish', { color: 0x7f9aa8, roughness: 0.45, metalness: 0.25 }, 0.2),
  skinDefault: () => make('skinDefault', { color: P.skin[1], roughness: 0.62 }, 0.16),
};

/** Material karakter (di-cache per warna) — dipakai MC & NPC. */
const charCache = new Map();
export function characterMaterial(color, kind = 'cloth', extra = {}) {
  const mapKey = extra.mapKey || (extra.map ? 'map' : '');
  const key = `${kind}:${color}:${extra.emissive || 0}:${extra.opacity || 1}:${mapKey}`;
  if (charCache.has(key)) return charCache.get(key);
  const opts = { ...extra };
  delete opts.mapKey;
  let mat;
  if (kind === 'skin') {
    mat = make(`skin-${color}`, { color, roughness: 0.58, ...opts }, 0.24);
  } else if (kind === 'hair') {
    mat = make(`hair-${color}`, { color, roughness: 0.62, ...opts }, 0.2);
  } else if (kind === 'eye') {
    mat = new THREE.MeshBasicMaterial({ color, ...opts });
    mat.name = `eye-${color}`;
  } else if (kind === 'metal') {
    mat = make(`cmetal-${color}`, { color, roughness: 0.35, metalness: 0.6, ...opts }, 0.25);
  } else {
    mat = make(`cloth-${color}-${mapKey}`, { color, roughness: 0.8, ...opts }, 0.14);
  }
  charCache.set(key, mat);
  return mat;
}

/** Blob shadow untuk karakter & prop kecil (murah, lembut). */
let blobMat = null;
export function blobShadowMaterial(opacity = 0.34) {
  if (blobMat) return blobMat;
  const map = shadowBlobTex().map;
  blobMat = new THREE.MeshBasicMaterial({
    map, transparent: true, opacity, depthWrite: false, color: 0x1a1208,
    blending: THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -2,
  });
  blobMat.name = 'blobShadow';
  return blobMat;
}

export const Materials = M;

/** Emisi jendela mengikuti waktu (0 = siang, 1 = malam). */
export function setNightFactor(f) {
  nightFactor = f;
  const lit = M.windowLit();
  lit.emissiveIntensity = f * 1.5;
  const gw = M.glassWarm();
  gw.emissiveIntensity = 0.1 + f * 1.1;
  const g = M.glass();
  g.emissiveIntensity = f * 0.35;
}

export function getNightFactor() { return nightFactor; }

/** Atur ulang kekuatan rim semua material (untuk mood malam). */
export function setRim(s) {
  rimStrength = s;
}

export { applyRim, P as PALETTE };
