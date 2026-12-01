/**
 * player.js — karakter yang dikendalikan pemain: gerak, tabrakan, interaksi.
 */
import * as THREE from '../../vendor/three.module.js';
import { buildCharacter, CHARACTER_PRESETS } from '../characters/rig.js';
import { Animator } from '../characters/animator.js';

const RADIUS = 0.34;

export class Player {
  constructor(world, preset = {}) {
    this.rig = buildCharacter({ ...CHARACTER_PRESETS.mc, ...preset });
    this.anim = new Animator(this.rig);
    this.pos = new THREE.Vector3(-30, 0, 21.4); // depan kos
    this.vel = new THREE.Vector3();
    this.facing = Math.PI;
    this.speed = 0;
    this.target = null;        // klik-untuk-jalan
    this.state = 'idle';
    this.busy = false;         // sedang duduk/bekerja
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
    let mx = 0, mz = 0;
    if (input) {
      mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      mz = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    }
    const manual = mx !== 0 || mz !== 0;
    if (manual) {
      this.target = null;
      const len = Math.hypot(mx, mz) || 1;
      mx /= len; mz /= len;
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

    const run = input && input.run && (manual || this.target);
    const wantSpeed = (mx || mz) ? (run ? 4.6 : 2.55) : 0;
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
      const bb = this.world.bounds || { minX: -37, maxX: 37, minZ: -33, maxZ: 33 };
      return {
        x: Math.max(bb.minX + 0.6, Math.min(bb.maxX - 0.6, x)),
        z: Math.max(bb.minZ + 0.6, Math.min(bb.maxZ - 0.6, z)),
      };
    }
    const b = this.world.bounds || { minX: -37, maxX: 37, minZ: -33, maxZ: 33 };
    x = Math.max(b.minX + 0.6, Math.min(b.maxX - 0.6, x));
    z = Math.max(b.minZ + 0.6, Math.min(b.maxZ - 0.6, z));
    for (let iter = 0; iter < 2; iter++) {
      for (const c of this.colliders) {
        const hw = c.w / 2 + RADIUS;
        const hd = c.d / 2 + RADIUS;
        const dx = x - c.x;
        const dz = z - c.z;
        if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
          // dorong ke sisi dengan penetrasi terkecil
          const px = hw - Math.abs(dx);
          const pz = hd - Math.abs(dz);
          if (px < pz) x += dx >= 0 ? px : -px;
          else z += dz >= 0 ? pz : -pz;
        }
      }
      for (const c of this.circles) {
        const dx = x - c.x;
        const dz = z - c.z;
        const d = Math.hypot(dx, dz);
        const min = c.r + RADIUS;
        if (d < min && d > 0.0001) {
          x = c.x + (dx / d) * min;
          z = c.z + (dz / d) * min;
        }
      }
    }
    return { x, z };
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
