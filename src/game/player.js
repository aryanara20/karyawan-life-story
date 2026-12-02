/**
 * player.js — karakter yang dikendalikan pemain: gerak, tabrakan, interaksi.
 */
import * as THREE from '../../vendor/three.module.js';
import { buildCharacter, CHARACTER_PRESETS } from '../characters/rig.js';
import { Animator } from '../characters/animator.js';

export const BODY_RADIUS = 0.4;

/** Apakah lingkaran (x,z,r) menabrak sesuatu? */
export function isBlocked(x, z, radius, world) {
  for (const c of world.colliders || []) {
    if (Math.abs(x - c.x) < c.w / 2 + radius && Math.abs(z - c.z) < c.d / 2 + radius) return true;
  }
  for (const c of world.circles || []) {
    const dx = x - c.x;
    const dz = z - c.z;
    if (dx * dx + dz * dz < (c.r + radius) * (c.r + radius)) return true;
  }
  return false;
}

/**
 * Cari titik kosong terdekat yang benar-benar bebas tabrakan.
 * Dipakai saat menempatkan NPC & target jelajahnya.
 */
export function findFreeSpot(x, z, radius, world, maxRadius = 14) {
  if (!isBlocked(x, z, radius, world)) return { x, z };
  for (let r = 0.7; r <= maxRadius; r += 0.7) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const nx = x + Math.cos(a) * r;
      const nz = z + Math.sin(a) * r;
      if (!isBlocked(nx, nz, radius, world)) return { x: nx, z: nz };
    }
  }
  return { x, z };
}

/**
 * Dorong lingkaran (x,z,r) keluar dari semua kotak & lingkaran tabrakan.
 * Dipakai pemain maupun NPC supaya tidak ada yang menembus dinding.
 * @returns {{x:number,z:number,hit:boolean}}
 */
export function resolveCircle(x, z, radius, world) {
  const b = world.bounds || { minX: -37, maxX: 37, minZ: -33, maxZ: 33 };
  x = Math.max(b.minX + 0.6, Math.min(b.maxX - 0.6, x));
  z = Math.max(b.minZ + 0.6, Math.min(b.maxZ - 0.6, z));
  let hit = false;
  const colliders = world.colliders || [];
  const circles = world.circles || [];
  for (let iter = 0; iter < 3; iter++) {
    let moved = false;
    for (const c of colliders) {
      const hw = c.w / 2 + radius;
      const hd = c.d / 2 + radius;
      const dx = x - c.x;
      const dz = z - c.z;
      if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
        const px = hw - Math.abs(dx);
        const pz = hd - Math.abs(dz);
        if (px < pz) x += dx >= 0 ? px : -px;
        else z += dz >= 0 ? pz : -pz;
        moved = true;
        hit = true;
      }
    }
    for (const c of circles) {
      const dx = x - c.x;
      const dz = z - c.z;
      const d = Math.hypot(dx, dz);
      const min = c.r + radius;
      if (d < min && d > 1e-4) {
        x = c.x + (dx / d) * min;
        z = c.z + (dz / d) * min;
        moved = true;
        hit = true;
      }
    }
    if (!moved) break;
  }
  return { x, z, hit };
}

export class Player {
  constructor(world, preset = {}) {
    this.rig = buildCharacter({ ...CHARACTER_PRESETS.mc, ...preset });
    this.anim = new Animator(this.rig);
    this.pos = new THREE.Vector3(-30, 0, 21.4); // depan kos
    this.vel = new THREE.Vector3();
    this.facing = Math.PI;
    this.speed = 0;
    this.speedMul = 1;        // pengali kecepatan (cuaca, nanti kendaraan)
    this.target = null;        // klik-untuk-jalan
    this.state = 'idle';
    this.busy = false;         // sedang duduk/bekerja
    this.room = null;          // kotak ruangan saat berada di dalam bangunan
    this.colliders = world.colliders || [];
    this.circles = world.circles || [];
    this.world = world;
    this.stepTime = 0;
    this.rig.root.position.copy(this.pos);
    this.rig.root.rotation.y = this.facing;
  }

  moveTo(x, z) {
    this.target = { x, z };
  }

  stop() {
    this.target = null;
    this.vel.set(0, 0, 0);
  }

  setState(name, opts) {
    this.state = name;
    this.anim.setState(name, opts);
  }

  /** Vektor gerak dari tombol (x kanan, z bawah di layar). */
  update(dt, input) {
    if (this.busy) {
      this.anim.update(dt);
      return;
    }
    let mx = 0, mz = 0, mag = 0;
    if (input) {
      const ax = input.axis;
      if (ax && (Math.abs(ax.x) > 0.02 || Math.abs(ax.z) > 0.02)) {
        // tongkat sentuh: arah analog, panjangnya menentukan kecepatan
        mx = ax.x;
        mz = ax.z;
      } else {
        mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        mz = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      }
    }
    const manual = Math.abs(mx) > 0.001 || Math.abs(mz) > 0.001;
    if (manual) {
      this.target = null;
      mag = Math.hypot(mx, mz) || 1;
      mx /= mag; mz /= mag;
      if (mag > 1) mag = 1;
      // Gerak relatif kamera: W / tongkat ke atas selalu "menjauh dari kamera",
      // berapa pun kamera diputar. Tanpa ini, memutar kamera membuat tombol
      // arah terasa terbalik.
      const yaw = input.yaw || 0;
      if (yaw) {
        const c = Math.cos(yaw);
        const s = Math.sin(yaw);
        const rx = mx * c + mz * s;
        const rz = -mx * s + mz * c;
        mx = rx; mz = rz;
      }
    } else if (this.target) {
      const dx = this.target.x - this.pos.x;
      const dz = this.target.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.22) {
        this.target = null;
      } else {
        mx = dx / d; mz = dz / d;
      }
    }

    const run = (input && input.run) || (input && input.axis && input.axis.run);
    const speedScale = manual ? mag : 1;
    // speedMul dipakai cuaca (hujan membuat jalan lambat) — diisi game.js
    const wantSpeed = (mx || mz) ? (run ? 4.6 : 2.55) * speedScale * (this.speedMul || 1) : 0;
    const accel = wantSpeed > 0 ? 12 : 16;
    this.speed += (wantSpeed - this.speed) * Math.min(1, accel * dt);
    if (this.speed < 0.02) this.speed = 0;

    if (this.speed > 0.05) {
      const nx = this.pos.x + mx * this.speed * dt;
      const nz = this.pos.z + mz * this.speed * dt;
      const resolved = this.resolve(nx, nz);
      this.pos.x = resolved.x;
      this.pos.z = resolved.z;
      if (mx || mz) {
        const want = Math.atan2(mx, mz);
        let diff = want - this.facing;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.facing += diff * Math.min(1, 12 * dt);
      }
      // langkah kaki
      this.stepEvent = (this.stepEvent || 0) + this.speed * dt;
    }

    // animasi
    const moving = this.speed > 0.25;
    const want = moving ? (run ? 'run' : 'walk') : 'idle';
    if (want !== this.state && !this.busy) this.setState(want);
    this.anim.speed = this.speed;
    this.anim.update(dt);

    this.rig.root.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.rig.root.rotation.y = this.facing;
    this.rig.root.updateMatrixWorld(true);
  }

  /** Tabrakan sederhana: dorong keluar dari kotak & lingkaran. */
  resolve(x, z) {
    if (this.ignoreColliders) {
      // di dalam ruangan: tabrakan dinding dimatikan, tetapi pemain dibatasi
      // pada kotak ruangan supaya tidak menembus keluar lewat dinding.
      const room = this.room;
      if (room) {
        return {
          x: Math.max(room.x0, Math.min(room.x1, x)),
          z: Math.max(room.z0, Math.min(room.z1, z)),
        };
      }
      const bb = this.world.bounds || { minX: -37, maxX: 37, minZ: -33, maxZ: 33 };
      return {
        x: Math.max(bb.minX + 0.6, Math.min(bb.maxX - 0.6, x)),
        z: Math.max(bb.minZ + 0.6, Math.min(bb.maxZ - 0.6, z)),
      };
    }
    const r = resolveCircle(x, z, BODY_RADIUS, this.world);
    // kalau setelah didorong masih tertanam (sudut sempit), jangan bergerak
    if (isBlocked(r.x, r.z, BODY_RADIUS * 0.92, this.world)) return { x, z };
    // di dalam ruangan: jangan pernah lewat dinding
    if (this.room) {
      return {
        x: Math.max(this.room.x0, Math.min(this.room.x1, r.x)),
        z: Math.max(this.room.z0, Math.min(this.room.z1, r.z)),
      };
    }
    return { x: r.x, z: r.z };
  }

  /** Apakah sebuah titik bebas untuk badan selebar radius? */
  isFree(x, z, radius = BODY_RADIUS) {
    const test = resolveCircle(x, z, radius, this.world);
    return Math.hypot(test.x - x, test.z - z) < 0.02;
  }

  /** Hotspot terdekat yang bisa dipakai. */
  nearestHotspot(hotspots, maxDist = 3.2) {
    let best = null;
    let bestD = maxDist;
    for (const h of hotspots) {
      const d = Math.hypot(h.x - this.pos.x, h.z - this.pos.z);
      if (d < Math.max(bestD, h.radius || 2.4) && d < (h.radius || 2.4) + 0.6) {
        if (d < bestD) { bestD = d; best = h; }
      }
    }
    return best;
  }

  faceTowards(x, z) {
    this.facing = Math.atan2(x - this.pos.x, z - this.pos.z);
    this.rig.root.rotation.y = this.facing;
  }
}
