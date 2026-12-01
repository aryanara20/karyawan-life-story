/**
 * preview.mjs — renderer CPU sederhana untuk memeriksa scene tanpa GPU.
 *
 * Menjalankan modul dunia/karakter yang sama dengan game, lalu merasterisasi
 * segitiga ke PNG (z-buffer, smooth normal, shadow map directional, fog, ACES).
 * Bukan pengganti renderer Three.js — hanya alat verifikasi komposisi,
 * proporsi, pose, dan pencahayaan.
 *
 * Pemakaian:
 *   node tools/preview.mjs --scene=city --out=/tmp/city.png --w=1100 --h=720
 *   node tools/preview.mjs --scene=char --out=/tmp/char.png --pose=walk
 *   node tools/preview.mjs --scene=game --out=/tmp/game.png --px=17 --pz=6
 */
import * as THREE from '../vendor/three.module.js';
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';

/* Shim canvas supaya tekstur prosedural ikut ter-render di preview.
 * Butuh paket opsional @napi-rs/canvas (npm i -D @napi-rs/canvas). */
if (typeof globalThis.document === 'undefined') {
  const candidates = [
    '@napi-rs/canvas',
    '/tmp/tools/node_modules/@napi-rs/canvas/index.js',
    path.resolve('node_modules/@napi-rs/canvas/index.js'),
  ];
  for (const c of candidates) {
    try {
      const mod = await import(c);
      const createCanvas = mod.createCanvas;
      globalThis.document = {
        createElement(tag) {
          if (tag !== 'canvas') return null;
          return createCanvas(1, 1);
        },
      };
      break;
    } catch (e) { /* coba kandidat berikutnya */ }
  }
  if (typeof globalThis.document === 'undefined') {
    console.warn('[preview] canvas shim tidak tersedia — preview tanpa tekstur');
  }
}

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = a.match(/^--([^=]+)=(.*)$/);
    return m ? [m[1], m[2]] : [a.replace(/^--/, ''), true];
  })
);

const W = +(args.w || 1100);
const H = +(args.h || 720);
const SCENE = args.scene || 'city';
const OUT = args.out || '/tmp/preview.png';

/* ============================== PNG writer ============================== */
function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, 'ascii');
  const body = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function writePNG(file, width, height, rgb) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 3 + 1)] = 0;
    rgb.copy(raw, y * (width * 3 + 1) + 1, y * width * 3, (y + 1) * width * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 6 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, png);
}

/* ============================ raster helpers ============================ */
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

function aces(x) {
  // ACES filmic (Narkowicz) per channel
  const a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp01((x * (a * x + b)) / (x * (c * x + d) + e));
}
const toSRGB = (x) => (x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055);

class CPUPreview {
  constructor(width, height) {
    this.w = width;
    this.h = height;
    this.color = new Float32Array(width * height * 3);
    this.depth = new Float32Array(width * height).fill(Infinity);
    this.dir = new Float32Array(width * height * 3);
  }

  clearSky(cam, skyTop, skyBottom, sunDir, sunColor) {
    const inv = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert();
    const v = new THREE.Vector3();
    const { w, h } = this;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const ndcX = (x + 0.5) / w * 2 - 1;
        const ndcY = 1 - (y + 0.5) / h * 2;
        v.set(ndcX, ndcY, 0.5).applyMatrix4(inv);
        const origin = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld);
        v.sub(origin).normalize();
        const t = clamp01(v.y * 2.4 + 0.15);
        const i = (y * w + x) * 3;
        const glow = Math.pow(Math.max(0, v.dot(sunDir)), 24) * 0.7;
        const hz = Math.pow(1.0 - clamp01(v.y + 0.05), 5) * 0.35;
        this.color[i] = skyBottom.r + (skyTop.r - skyBottom.r) * t + sunColor.r * glow + hz * 0.9;
        this.color[i + 1] = skyBottom.g + (skyTop.g - skyBottom.g) * t + sunColor.g * glow + hz * 0.8;
        this.color[i + 2] = skyBottom.b + (skyTop.b - skyBottom.b) * t + sunColor.b * glow + hz * 0.7;
      }
    }
  }

  /** Render depth-only dari arah cahaya. */
  renderShadowDepth(objects, lightDir, radius = 60) {
    const size = 1400;
    const cam = new THREE.OrthographicCamera(-radius, radius, radius, -radius, 0.1, 260);
    const target = new THREE.Vector3(0, 0, 0);
    cam.position.copy(target).addScaledVector(lightDir, 90);
    cam.lookAt(target);
    cam.updateMatrixWorld(true);
    cam.updateProjectionMatrix();
    const viewProj = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const depth = new Float32Array(size * size).fill(Infinity);
    const mvp = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const tri = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (const obj of objects) {
      const geo = obj.geometry;
      const posAttr = geo.attributes.position;
      const index = geo.index;
      const count = index ? index.count : posAttr.count;
      mvp.multiplyMatrices(viewProj, obj.matrixWorld);
      for (let i = 0; i < count; i += 3) {
        let ok = true;
        for (let k = 0; k < 3; k++) {
          const idx = index ? index.getX(i + k) : i + k;
          p.fromBufferAttribute(posAttr, idx).applyMatrix4(mvp);
          if (p.z < -1 || p.z > 1) { ok = false; break; }
          tri[k].copy(p);
        }
        if (!ok) continue;
        const sx = tri.map((v) => (v.x * 0.5 + 0.5) * size);
        const sy = tri.map((v) => (1 - (v.y * 0.5 + 0.5)) * size);
        const area = (sx[1] - sx[0]) * (sy[2] - sy[0]) - (sx[2] - sx[0]) * (sy[1] - sy[0]);
        if (Math.abs(area) < 1e-7) continue;
        const minX = Math.max(0, Math.floor(Math.min(...sx))), maxX = Math.min(size - 1, Math.ceil(Math.max(...sx)));
        const minY = Math.max(0, Math.floor(Math.min(...sy))), maxY = Math.min(size - 1, Math.ceil(Math.max(...sy)));
        for (let y = minY; y <= maxY; y++) {
          for (let x = minX; x <= maxX; x++) {
            const px = x + 0.5, py = y + 0.5;
            const w0 = ((sx[1] - px) * (sy[2] - py) - (sx[2] - px) * (sy[1] - py)) / area;
            const w1 = ((sx[2] - px) * (sy[0] - py) - (sx[0] - px) * (sy[2] - py)) / area;
            const w2 = 1 - w0 - w1;
            if (w0 < 0 || w1 < 0 || w2 < 0) continue;
            const z = tri[0].z * w0 + tri[1].z * w1 + tri[2].z * w2;
            const di = y * size + x;
            if (z < depth[di]) depth[di] = z;
          }
        }
      }
    }
    return { depth, size, viewProj, cam };
  }

  renderScene(scene, camera, opts = {}) {
    const sunDir = (opts.sunDir || new THREE.Vector3(-0.6, 0.9, 0.45)).clone().normalize();
    const sunColor = opts.sunColor || new THREE.Color(2.6, 2.35, 2.0);
    const ambSky = opts.ambSky || new THREE.Color(0.55, 0.68, 0.82);
    const ambGround = opts.ambGround || new THREE.Color(0.36, 0.3, 0.22);
    const fogColor = opts.fogColor || new THREE.Color(0.85, 0.92, 0.94);
    const fogDensity = opts.fogDensity ?? 0.0035;
    const exposure = opts.exposure ?? 1.0;

    camera.updateMatrixWorld(true);
    camera.updateProjectionMatrix();
    scene.updateMatrixWorld(true);

    const skyTop = opts.skyTop || new THREE.Color(0.35, 0.6, 0.85);
    const skyBottom = opts.skyBottom || new THREE.Color(0.8, 0.88, 0.9);
    this.clearSky(camera, skyTop, skyBottom, sunDir, new THREE.Color(0.6, 0.45, 0.28));

    // kumpulkan mesh
    const meshes = [];
    scene.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      if (o.userData.noPreview) return;
      const mat = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!mat) return;
      if (mat.map == null && mat.transparent && mat.opacity < 0.6) return; // awan tanpa tekstur
      if (o.isSkinnedMesh) o.skeleton?.update();
      meshes.push(o);
    });

    // cache pixel tekstur
    const mapCache = new Map();
    const getMap = (map) => {
      if (!map || !map.image) return null;
      if (mapCache.has(map.uuid)) return mapCache.get(map.uuid);
      let entry = null;
      try {
        const img = map.image;
        const ctx2 = img.getContext('2d');
        const data = ctx2.getImageData(0, 0, img.width, img.height).data;
        entry = {
          data, w: img.width, h: img.height,
          rx: map.repeat ? map.repeat.x : 1, ry: map.repeat ? map.repeat.y : 1,
          ox: map.offset ? map.offset.x : 0, oy: map.offset ? map.offset.y : 0,
          clamp: map.wrapS === 1001,
        };
      } catch (e) { entry = null; }
      mapCache.set(map.uuid, entry);
      return entry;
    };
    const srgbToLinear = (c) => (c <= 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4));
    const sampleMap = (entry, u, v) => {
      let uu = u * entry.rx + entry.ox;
      let vv = v * entry.ry + entry.oy;
      if (entry.clamp) { uu = Math.min(1, Math.max(0, uu)); vv = Math.min(1, Math.max(0, vv)); }
      uu = uu - Math.floor(uu);
      vv = vv - Math.floor(vv);
      const x = Math.min(entry.w - 1, Math.floor(uu * entry.w));
      const y = Math.min(entry.h - 1, Math.floor((1 - vv) * entry.h));
      const o = (y * entry.w + x) * 4;
      return [srgbToLinear(entry.data[o] / 255), srgbToLinear(entry.data[o + 1] / 255), srgbToLinear(entry.data[o + 2] / 255), entry.data[o + 3] / 255];
    };

    const shadow = this.renderShadowDepth(meshes, sunDir, opts.shadowRadius || 46);
    const viewProj = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const camPos = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);

    const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
    const n0 = new THREE.Vector3(), n1 = new THREE.Vector3(), n2 = new THREE.Vector3();
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), fn = new THREE.Vector3(), sn = new THREE.Vector3();
    const cPos = new THREE.Vector3();
    const mvp = new THREE.Matrix4();
    const tmp = new THREE.Vector3();
    const skinCache = [];
    const color = new THREE.Color();

    const triCount = { drawn: 0, culled: 0 };

    for (const obj of meshes) {
      const geo = obj.geometry;
      const posAttr = geo.attributes.position;
      const normAttr = geo.attributes.normal;
      const index = geo.index;
      const count = index ? index.count : posAttr.count;
      if (!count) continue;
      mvp.multiplyMatrices(viewProj, obj.matrixWorld);
      const mat = obj.material;
      const isTransparent = !!mat.transparent;
      const baseOpacity = isTransparent ? (mat.opacity ?? 1) : 1;
      const baseColor = mat.color || new THREE.Color(0xcccccc);
      const emissive = mat.emissive || new THREE.Color(0);
      const emissiveI = mat.emissiveIntensity ?? 1;
      const roughness = mat.roughness ?? 0.8;
      const metalness = mat.metalness ?? 0;
      const alphaTest = mat.alphaTest || 0;
      const mapEntry = getMap(mat.map);
      const uvAttr = geo.attributes.uv;
      const useMap = !!(mapEntry && uvAttr);

      // hitung posisi & normal (skin bila perlu)
      const useSkin = obj.isSkinnedMesh && typeof obj.applyBoneTransform === 'function';
      const getV = (idx, out) => {
        out.fromBufferAttribute(posAttr, idx);
        if (useSkin) {
          // applyBoneTransform mengembalikan posisi di ruang lokal mesh;
          // kalikan matriks dunia mesh agar sama dengan perilaku shader GPU
          obj.applyBoneTransform(idx, out);
          out.applyMatrix4(obj.matrixWorld);
        } else out.applyMatrix4(obj.matrixWorld);
        return out;
      };
      const getUV = (idx, out) => {
        out.set(uvAttr ? uvAttr.getX(idx) : 0, uvAttr ? uvAttr.getY(idx) : 0);
        return out;
      };
      const getN = (idx, out) => {
        out.fromBufferAttribute(normAttr, idx);
        if (useSkin) {
          // normal skinned: gunakan face normal saja (cukup untuk preview)
          return out.set(0, 0, 0);
        }
        out.applyMatrix3(new THREE.Matrix3().getNormalMatrix(obj.matrixWorld)).normalize();
        return out;
      };

      for (let i = 0; i < count; i += 3) {
        const ia = index ? index.getX(i) : i;
        const ib = index ? index.getX(i + 1) : i + 1;
        const ic = index ? index.getX(i + 2) : i + 2;
        getV(ia, v0); getV(ib, v1); getV(ic, v2);
        e1.subVectors(v1, v0);
        e2.subVectors(v2, v0);
        fn.crossVectors(e1, e2);
        if (fn.lengthSq() < 1e-12) continue;
        fn.normalize();
        // backface: tetap gambar dua sisi, tapi balik normalnya
        const toCam = tmp.subVectors(camPos, v0).normalize();
        if (fn.dot(toCam) < 0) fn.multiplyScalar(-1);

        const ca = v0.clone().applyMatrix4(viewProj);
        const cb = v1.clone().applyMatrix4(viewProj);
        const cc = v2.clone().applyMatrix4(viewProj);
        if (ca.z < -1 || ca.z > 1 || cb.z < -1 || cb.z > 1 || cc.z < -1 || cc.z > 1) { triCount.culled++; continue; }

        const sx = [ca.x, cb.x, cc.x].map((v) => (v * 0.5 + 0.5) * this.w);
        const sy = [ca.y, cb.y, cc.y].map((v) => (1 - (v * 0.5 + 0.5)) * this.h);
        const area = (sx[1] - sx[0]) * (sy[2] - sy[0]) - (sx[2] - sx[0]) * (sy[1] - sy[0]);
        if (Math.abs(area) < 1e-6) continue;
        const minX = Math.max(0, Math.floor(Math.min(...sx)));
        const maxX = Math.min(this.w - 1, Math.ceil(Math.max(...sx)));
        const minY = Math.max(0, Math.floor(Math.min(...sy)));
        const maxY = Math.min(this.h - 1, Math.ceil(Math.max(...sy)));
        if (minX > maxX || minY > maxY) continue;

        // interpolasi normal vertex
        const hasN = !!normAttr && !useSkin;
        if (hasN) { getN(ia, n0); getN(ib, n1); getN(ic, n2); }
        else { n0.copy(fn); n1.copy(fn); n2.copy(fn); }
        let ua = 0, va = 0, ub = 0, vb = 0, uc = 0, vc = 0;
        if (useMap) {
          ua = uvAttr.getX(ia); va = uvAttr.getY(ia);
          ub = uvAttr.getX(ib); vb = uvAttr.getY(ib);
          uc = uvAttr.getX(ic); vc = uvAttr.getY(ic);
        }

        // material dasar (linear-ish)
        const br = baseColor.r, bg = baseColor.g, bb = baseColor.b;

        for (let y = minY; y <= maxY; y++) {
          for (let x = minX; x <= maxX; x++) {
            const px = x + 0.5, py = y + 0.5;
            const w0 = ((sx[1] - px) * (sy[2] - py) - (sx[2] - px) * (sy[1] - py)) / area;
            const w1 = ((sx[2] - px) * (sy[0] - py) - (sx[0] - px) * (sy[2] - py)) / area;
            const w2 = 1 - w0 - w1;
            if (w0 < 0 || w1 < 0 || w2 < 0) continue;
            const z = ca.z * w0 + cb.z * w1 + cc.z * w2;
            const di = y * this.w + x;
            if (z >= this.depth[di]) continue;
            // normal
            sn.set(n0.x * w0 + n1.x * w1 + n2.x * w2, n0.y * w0 + n1.y * w1 + n2.y * w2, n0.z * w0 + n1.z * w1 + n2.z * w2);
            if (sn.lengthSq() < 1e-9) sn.copy(fn);
            sn.normalize();
            if (sn.dot(fn) < 0) sn.multiplyScalar(-1);

            // posisi dunia untuk shadow
            const wx = v0.x * w0 + v1.x * w1 + v2.x * w2;
            const wy = v0.y * w0 + v1.y * w1 + v2.y * w2;
            const wz = v0.z * w0 + v1.z * w1 + v2.z * w2;

            // shadow lookup
            let shade = 1;
            {
              const sd = new THREE.Vector4(wx, wy, wz, 1).applyMatrix4(shadow.viewProj);
              const u = Math.round((sd.x * 0.5 + 0.5) * shadow.size);
              const vv = Math.round((1 - (sd.y * 0.5 + 0.5)) * shadow.size);
              if (u > 1 && vv > 1 && u < shadow.size - 2 && vv < shadow.size - 2) {
                let lit = 0, samples = 0;
                for (let oy = -1; oy <= 1; oy++) {
                  for (let ox = -1; ox <= 1; ox++) {
                    const d = shadow.depth[(vv + oy) * shadow.size + (u + ox)];
                    samples++;
                    if (sd.z - 0.0015 <= d) lit++;
                  }
                }
                shade = lit / samples;
                shade = 0.35 + 0.65 * shade;
              }
            }

            let albR = br, albG = bg, albB = bb;
            let alpha = baseOpacity;
            if (useMap) {
              const tex = sampleMap(mapEntry, ua * w0 + ub * w1 + uc * w2, va * w0 + vb * w1 + vc * w2);
              albR *= tex[0]; albG *= tex[1]; albB *= tex[2];
              if (isTransparent) alpha *= tex[3];
            }
            if (isTransparent && alpha < 0.02) continue;

            // pencahayaan
            const ndl = Math.max(0, sn.dot(sunDir)) * shade;
            const hemi = clamp01(sn.y * 0.5 + 0.5);
            const ar = ambGround.r + (ambSky.r - ambGround.r) * hemi;
            const ag = ambGround.g + (ambSky.g - ambGround.g) * hemi;
            const ab = ambGround.b + (ambSky.b - ambGround.b) * hemi;

            // specular ringan
            const viewDir = tmp.set(camPos.x - wx, camPos.y - wy, camPos.z - wz).normalize();
            const halfX = sunDir.x + viewDir.x, halfY = sunDir.y + viewDir.y, halfZ = sunDir.z + viewDir.z;
            const hlen = Math.hypot(halfX, halfY, halfZ) || 1;
            const ndh = Math.max(0, (sn.x * halfX + sn.y * halfY + sn.z * halfZ) / hlen);
            const shininess = 6 + (1 - roughness) * 70;
            const spec = Math.pow(ndh, shininess) * (1 - roughness) * (0.6 + metalness) * shade;

            // rim
            const rim = Math.pow(1 - Math.max(0, sn.dot(viewDir)), 3.0) * 0.1;

            let r = albR * (ar + sunColor.r * ndl) + sunColor.r * spec + emissive.r * emissiveI + rim;
            let g2 = albG * (ag + sunColor.g * ndl) + sunColor.g * spec + emissive.g * emissiveI + rim * 0.9;
            let b2 = albB * (ab + sunColor.b * ndl) + sunColor.b * spec + emissive.b * emissiveI + rim * 0.8;

            // fog
            const dist = Math.hypot(camPos.x - wx, camPos.z - wz);
            const f = 1 - Math.exp(-dist * fogDensity);
            r = r + (fogColor.r - r) * f;
            g2 = g2 + (fogColor.g - g2) * f;
            b2 = b2 + (fogColor.b - b2) * f;

            // tonemap + kontras + saturasi (meniru post-pass game)
            r = aces(r * exposure);
            g2 = aces(g2 * exposure);
            b2 = aces(b2 * exposure);
            const lum = r * 0.2126 + g2 * 0.7152 + b2 * 0.0722;
            const sat = 1.18;
            r = lum + (r - lum) * sat;
            g2 = lum + (g2 - lum) * sat;
            b2 = lum + (b2 - lum) * sat;
            const contrast = 1.12;
            r = clamp01((r - 0.5) * contrast + 0.5);
            g2 = clamp01((g2 - 0.5) * contrast + 0.5);
            b2 = clamp01((b2 - 0.5) * contrast + 0.5);
            r = toSRGB(clamp01(r));
            g2 = toSRGB(clamp01(g2));
            b2 = toSRGB(clamp01(b2));

            const ci = di * 3;
            if (isTransparent) {
              this.color[ci] = this.color[ci] * (1 - alpha) + r * alpha;
              this.color[ci + 1] = this.color[ci + 1] * (1 - alpha) + g2 * alpha;
              this.color[ci + 2] = this.color[ci + 2] * (1 - alpha) + b2 * alpha;
            } else {
              this.color[ci] = r;
              this.color[ci + 1] = g2;
              this.color[ci + 2] = b2;
              this.depth[di] = z;
            }
            triCount.drawn++;
          }
        }
      }
    }
    this.triCount = triCount;
  }

  toPNG(file) {
    const rgb = Buffer.alloc(this.w * this.h * 3);
    for (let i = 0; i < this.w * this.h; i++) {
      // vignette halus
      const x = i % this.w, y = Math.floor(i / this.w);
      const nx = (x / this.w - 0.5) * 2, ny = (y / this.h - 0.5) * 2;
      const vig = 1 - Math.min(1, (nx * nx + ny * ny) * 0.16);
      rgb[i * 3] = Math.round(clamp01(this.color[i * 3] * vig) * 255);
      rgb[i * 3 + 1] = Math.round(clamp01(this.color[i * 3 + 1] * vig) * 255);
      rgb[i * 3 + 2] = Math.round(clamp01(this.color[i * 3 + 2] * vig) * 255);
    }
    writePNG(file, this.w, this.h, rgb);
  }
}

/* ============================ scene builders ============================ */
function makeCamera(target, dist, yawDeg, pitchDeg, fov = 30) {
  const cam = new THREE.PerspectiveCamera(fov, W / H, 0.5, 400);
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDeg * Math.PI) / 180;
  const pos = new THREE.Vector3(
    target.x + Math.sin(yaw) * Math.cos(pitch) * dist,
    target.y + Math.sin(pitch) * dist,
    target.z + Math.cos(yaw) * Math.cos(pitch) * dist
  );
  cam.position.copy(pos);
  cam.lookAt(new THREE.Vector3(target.x, target.y, target.z));
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();
  return cam;
}

async function renderCity() {
  const { buildCity } = await import('../src/world/layout.js');
  const t0 = Date.now();
  const city = buildCity();
  const scene = city.world.group;
  const targetY = +(args.ty || 2.2);
  const cam = makeCamera(
    { x: +(args.tx || 0), y: targetY, z: +(args.tz || 6) },
    +(args.dist || 78),
    +(args.yaw || 32),
    +(args.pitch || 34),
    +(args.fov || 30)
  );
  const sunAz = +(args.sunAz || 200) * Math.PI / 180;
  const sunEl = +(args.sunEl || 42) * Math.PI / 180;
  const sunDir = new THREE.Vector3(
    Math.cos(sunEl) * Math.sin(sunAz),
    Math.sin(sunEl),
    Math.cos(sunEl) * Math.cos(sunAz)
  ).normalize();
  const r = new CPUPreview(W, H);
  const t1 = Date.now();
  r.renderScene(scene, cam, {
    sunDir,
    sunColor: new THREE.Color(1.85, 1.68, 1.42),
    ambSky: new THREE.Color(0.34, 0.44, 0.6),
    ambGround: new THREE.Color(0.22, 0.19, 0.15),
    fogColor: new THREE.Color(0.82, 0.9, 0.93),
    fogDensity: 0.0022,
    skyTop: new THREE.Color(0.3, 0.55, 0.82),
    skyBottom: new THREE.Color(0.82, 0.9, 0.92),
    exposure: 0.62,
    shadowRadius: +(args.shadow || 52),
  });
  r.toPNG(OUT);
  console.log(JSON.stringify({
    scene: 'city', buildMs: t1 - t0, renderMs: Date.now() - t1,
    tris: r.triCount, out: OUT,
  }));
}

async function renderChar() {
  const { buildCharacter, CHARACTER_PRESETS } = await import('../src/characters/rig.js');
  const { Animator } = await import('../src/characters/animator.js');
  const presetName = args.preset || 'mc';
  const preset = CHARACTER_PRESETS[presetName] || CHARACTER_PRESETS.mc;
  const scene = new THREE.Scene();
  const char = buildCharacter(preset);
  scene.add(char.root);
  const anim = new Animator(char);
  const pose = args.pose || 'walk';
  const phase = +(args.phase || 0.18);
  if (args.strip) {
    // 4 fase langkah dalam satu gambar
    const phases = String(args.strip).split(',').map(Number);
    const gaps = phases.map((_, i) => (i - (phases.length - 1) / 2) * 1.05);
    phases.forEach((ph, i) => {
      const rig = i === 0 ? char : buildCharacter(preset);
      if (i > 0) scene.add(rig.root);
      rig.root.position.x = gaps[i];
      const a = i === 0 ? anim : new Animator(rig);
      a.speed = pose === 'run' ? 3.4 : 1.35;
      a.setState(pose, { seatHeight: +(args.seat || 0.45) });
      a.blend = 1;
      for (let k = 0; k < 10; k++) a.update(0.016);
      a.phase = ph;
      a.update(0.016);
      rig.root.updateMatrixWorld(true);
      if (rig.skeleton) rig.skeleton.update();
    });
  }
  const speed = pose === 'run' ? 3.4 : pose === 'walk' ? 1.35 : 0;
  anim.speed = speed;
  anim.seatHeight = +(args.seat || 0.45);
  anim.setState(pose, { seatHeight: +(args.seat || 0.45) });
  anim.blend = 1;
  for (let i = 0; i < 24; i++) anim.update(0.016);
  anim.phase = phase;
  anim.update(0.016);
  char.root.updateMatrixWorld(true);
  if (char.skeleton) char.skeleton.update();

  // --hide=nama1,nama2 untuk inspeksi mesh tertentu
  if (args.hide) {
    const hide = String(args.hide).split(',');
    char.root.traverse((o) => { if (o.isMesh && hide.includes(o.name)) o.visible = false; });
  }
  if (args.only) {
    const only = String(args.only).split(',');
    char.root.traverse((o) => { if (o.isMesh && !only.includes(o.name)) o.visible = false; });
  }

  // lantai netral supaya bayangan blob terlihat
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 8),
    new THREE.MeshStandardMaterial({ color: 0xb9ae97, roughness: 0.95 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const cam = makeCamera({ x: 0, y: 0.95, z: 0 }, +(args.dist || 4.6), +(args.yaw || 25), +(args.pitch || 12), 32);
  const sunDir = new THREE.Vector3(-0.5, 0.8, 0.6).normalize();
  const r = new CPUPreview(W, H);
  //背景 gradien lembut
  r.renderScene(scene, cam, {
    sunDir,
    sunColor: new THREE.Color(2.3, 2.1, 1.85),
    ambSky: new THREE.Color(0.55, 0.66, 0.8),
    ambGround: new THREE.Color(0.4, 0.34, 0.27),
    fogColor: new THREE.Color(0.85, 0.9, 0.93),
    fogDensity: 0.0,
    skyTop: new THREE.Color(0.45, 0.62, 0.8),
    skyBottom: new THREE.Color(0.86, 0.9, 0.92),
    exposure: 1.05,
    shadowRadius: 12,
  });
  r.toPNG(OUT);
  console.log(JSON.stringify({ scene: 'char', preset: presetName, pose, out: OUT, tris: r.triCount }));
}

async function renderGame() {
  const { buildCity } = await import('../src/world/layout.js');
  const { Player } = await import('../src/game/player.js');
  const { NPCManager } = await import('../src/game/npcs.js');
  const hour = +(args.hour || 9.5);
  const city = buildCity();
  const scene = new THREE.Scene();
  scene.add(city.world.group);

  const player = new Player(city.world, {});
  player.pos.set(+(args.px || 17.5), 0, +(args.pz || 6.5));
  player.rig.root.position.copy(player.pos);
  player.rig.root.rotation.y = Math.PI;
  scene.add(player.rig.root);

  const npcs = new NPCManager(scene, city.world);
  // pakai jam tertentu supaya NPC muncul
  npcs.update(0.016, player.pos, hour, true);
  // kendaraan lalu-lalang (posisi awal, tanpa animasi)
  const { Traffic } = await import('../src/game/traffic.js');
  const traffic = new Traffic(scene);
  traffic.update(0.016, player.pos);
  // paksa semua terlihat untuk pemeriksaan tata letak
  for (const n of npcs.npcs) {
    n.rig.root.visible = true;
    n.rig.root.updateMatrixWorld(true);
    if (n.rig.skeleton) n.rig.skeleton.update();
  }
  player.rig.root.updateMatrixWorld(true);
  if (player.rig.skeleton) player.rig.skeleton.update();

  const cam = makeCamera(
    { x: player.pos.x, y: 1.4, z: player.pos.z },
    +(args.dist || 46),
    +(args.yaw || 26),
    +(args.pitch || 34),
    +(args.fov || 29)
  );
  // pencahayaan diturunkan dari palet jam + cuaca, sama seperti stage.setEnvironment()
  const { moodAt, isNight } = await import('../src/world/palette.js');
  const { WEATHER } = await import('../src/world/weather.js');
  const wx = WEATHER[args.weather] || WEATHER.cerah;
  const m = moodAt(hour);
  const night = isNight(hour);
  const dayT = Math.max(0, Math.min(1, (hour - 5.5) / 13));
  const ang = Math.PI * (0.08 + 0.84 * dayT);
  const sunDir = new THREE.Vector3(-Math.cos(ang) * 78, Math.max(6, Math.sin(ang) * 64), 22 - Math.sin(ang) * 26).normalize();
  const r = new CPUPreview(W, H);
  r.renderScene(scene, cam, {
    sunDir,
    sunColor: new THREE.Color(m.sun).multiplyScalar(m.sunI * wx.sunMul),
    ambSky: new THREE.Color(m.amb).multiplyScalar(m.ambI * wx.ambMul * 0.95),
    ambGround: new THREE.Color(night ? 0x2a2c3e : 0x8a6f4a).multiplyScalar(m.ambI * wx.ambMul * 0.66),
    fogColor: new THREE.Color(m.fog).lerp(new THREE.Color(wx.tint ?? 0xeef2f4), 0.6 * Math.max(0, 1 - wx.sunMul)),
    fogDensity: m.fogD * wx.fogMul,
    skyTop: new THREE.Color(m.sky).multiplyScalar(night ? 0.95 : 0.88),
    skyBottom: new THREE.Color(m.fog),
    exposure: m.exposure * 1.22 * (wx.expoMul ?? 1),
    shadowRadius: 10,
  });
  r.toPNG(OUT);
  console.log(JSON.stringify({ scene: 'game', out: OUT, tris: r.triCount, npcs: npcs.npcs.length, vehicles: traffic.vehicles.length, hour, weather: wx.id }));
}

async function renderInterior() {
  const { buildInteriors } = await import('../src/world/interiors.js');
  const hour = +(args.hour || 9.5);
  const scene = new THREE.Scene();
  const rooms = buildInteriors(scene);
  const id = rooms[args.room] ? args.room : 'warung';
  // buang ruangan lain dari scene: traverse() preview tidak menghormati visible induk
  for (const k of Object.keys(rooms)) {
    if (k === id) rooms[k].group.visible = true;
    else scene.remove(rooms[k].group);
  }
  const pad = scene.getObjectByName('interior-studio-floor');
  if (pad) pad.visible = true;
  const room = rooms[id];
  scene.updateMatrixWorld(true);

  // opsional: pemain di dalam ruangan (sama seperti saat bermain)
  let px = room.focus.x, pz = room.focus.z;
  if (args.player) {
    const { Player } = await import('../src/game/player.js');
    const p = new Player(room.world || { colliders: [], circles: [] }, {});
    px = room.spawn?.x ?? room.focus.x;
    pz = room.spawn?.z ?? room.focus.z;
    p.pos.set(px, 0, pz);
    p.rig.root.position.copy(p.pos);
    p.rig.root.rotation.y = Math.PI;
    p.rig.root.updateMatrixWorld(true);
    if (p.rig.skeleton) p.rig.skeleton.update();
    scene.add(p.rig.root);
    px = room.focus.x + (px - room.focus.x) * 0.45;
    pz = room.focus.z + (pz - room.focus.z) * 0.45;
  }
  const cam = makeCamera(
    { x: px, y: 1.1, z: pz },
    +(args.dist || room.camDist),
    (room.camYaw * 180) / Math.PI,
    +(args.pitch || (room.camPitch * 180) / Math.PI),
    29
  );
  const { moodAt, isNight } = await import('../src/world/palette.js');
  const m = moodAt(hour);
  const night = isNight(hour);
  const dayT = Math.max(0, Math.min(1, (hour - 5.5) / 13));
  const ang = Math.PI * (0.08 + 0.84 * dayT);
  const sunDir = new THREE.Vector3(-Math.cos(ang) * 78, Math.max(6, Math.sin(ang) * 64), 22 - Math.sin(ang) * 26).normalize();
  const r = new CPUPreview(W, H);
  r.renderScene(scene, cam, {
    sunDir,
    sunColor: new THREE.Color(m.sun).multiplyScalar(m.sunI),
    ambSky: new THREE.Color(m.amb).multiplyScalar(m.ambI * 0.95),
    ambGround: new THREE.Color(night ? 0x2a2c3e : 0x8a6f4a).multiplyScalar(m.ambI * 0.66),
    fogColor: new THREE.Color(m.fog),
    fogDensity: 0.0009,
    skyTop: new THREE.Color(m.sky).multiplyScalar(night ? 0.95 : 0.88),
    skyBottom: new THREE.Color(m.fog),
    exposure: m.exposure * 1.22,
    shadowRadius: 14,
  });
  r.toPNG(OUT);
  console.log(JSON.stringify({ scene: 'interior', room: id, out: OUT, tris: r.triCount, hour }));
}

const scenes = { city: renderCity, char: renderChar, game: renderGame, interior: renderInterior };
const fn = scenes[SCENE] || renderCity;
fn().catch((e) => { console.error(e); process.exit(1); });
