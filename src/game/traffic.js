/**
 * traffic.js — kendaraan yang lalu-lalang di Jalan Utama.
 *
 * Kendaraan dibuat dari builder yang sudah ada di props.js, tetapi dengan
 * konteks dunia "palsu" supaya tidak menambah tabrakan statis (kendaraan ini
 * bergerak, jadi tabrakan diam akan salah). Kendaraan berjalan di lajur kiri
 * (aturan Indonesia): lajur timur di sisi utara jalan, lajur barat di selatan.
 *
 * Kendaraan juga mengerem kalau pemain berdiri di depannya, dan lampunya
 * menyala saat malam.
 */
import * as THREE from '../../vendor/three.module.js';
import * as PR from '../world/props.js';
import { M } from '../world/materials.js';
import { MAP } from '../world/mapData.js';

const EDGE = 45;          // kendaraan diputar ulang di luar tepi peta
const LANE_E = MAP.roadMain.z - 1.4;   // lajur ke timur (utara), bebas tiang lampu
const LANE_W = MAP.roadMain.z + 1.3;   // lajur ke barat (selatan)

/** Konteks dunia palsu: builder props memanggil block()/blockCircle(). */
const NO_BLOCK = { block() {}, blockCircle() {} };

const DEFS = [
  { kind: 'car', color: 'accentRed', dir: 1, speed: 6.0, x: -28 },
  { kind: 'car', color: 'fabricBlue', dir: -1, speed: 5.4, x: 14 },
  { kind: 'angkot', color: null, dir: -1, speed: 4.4, x: -6 },
  { kind: 'motorbike', color: 'accentBlue', dir: 1, speed: 7.2, x: -12 },
  { kind: 'motorbike', color: 'fabricGreen', dir: 1, speed: 6.4, x: 22 },
  { kind: 'motorbike', color: 'accentRed', dir: -1, speed: 6.8, x: 38 },
];

export class Traffic {
  constructor(scene) {
    this.scene = scene;
    this.vehicles = [];
    for (const def of DEFS) {
      const z = def.dir > 0 ? LANE_E : LANE_W;
      const rot = def.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      let group;
      if (def.kind === 'car') group = PR.car(NO_BLOCK, 0, 0, 0, def.color ? M[def.color]() : undefined);
      else if (def.kind === 'angkot') group = PR.angkot(NO_BLOCK, 0, 0, 0);
      else group = PR.motorbike(NO_BLOCK, 0, 0, 0, def.color ? M[def.color]() : undefined);
      group.rotation.y = rot;
      group.position.set(def.x, 0, z);
      group.name = 'traffic:' + def.kind;
      scene.add(group);
      this.vehicles.push({
        group,
        kind: def.kind,
        dir: def.dir,
        z,
        x: def.x,
        speed: def.speed,
        cruise: def.speed,
        braking: false,
      });
    }
    // sorot lampu di aspal (aditif & murah) — dinyalakan saat malam
    const coneGeo = new THREE.CircleGeometry(1, 14);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xffdca8, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    for (const v of this.vehicles) {
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.rotation.x = -Math.PI / 2;
      cone.scale.set(1.5, 3.4, 1);
      cone.position.set(0, 0.05, 3.6);
      cone.renderOrder = 2;
      v.group.add(cone);
    }
    this.coneMat = coneMat;
    this.night = false;
  }

  /** Nyalakan lampu kendaraan saat malam/mendung. */
  setNight(night) {
    if (night === this.night) return;
    this.night = night;
    this.coneMat.opacity = night ? 0.3 : 0;
  }

  update(dt, playerPos) {
    for (const v of this.vehicles) {
      // rem kalau pemain berdiri tepat di depan kendaraan
      let brake = false;
      if (playerPos && Math.abs(playerPos.z - v.z) < 2.6) {
        const ahead = (playerPos.x - v.x) * v.dir;
        if (ahead > 0 && ahead < 4.5) brake = true;
      }
      const want = brake ? 0 : v.cruise;
      v.braking = brake;
      v.speed += (want - v.speed) * Math.min(1, (brake ? 6 : 2.2) * dt);
      v.x += v.dir * v.speed * dt;
      if (v.dir > 0 && v.x > EDGE) v.x = -EDGE;
      if (v.dir < 0 && v.x < -EDGE) v.x = EDGE;
      v.group.position.x = v.x;
      // sedikit goyang supaya tidak terasa kaku
      v.group.rotation.z = Math.sin(v.x * 0.7) * 0.006 * (v.speed / Math.max(0.1, v.cruise));
    }
  }

  /** Titik untuk mini-map. */
  points() {
    return this.vehicles.map((v) => ({ x: v.x, z: v.z }));
  }

  dispose() {
    for (const v of this.vehicles) {
      this.scene.remove(v.group);
      v.group.traverse((o) => { if (o.isMesh) o.geometry?.dispose?.(); });
    }
    this.vehicles.length = 0;
  }
}
