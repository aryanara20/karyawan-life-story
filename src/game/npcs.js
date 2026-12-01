/**
 * npcs.js — warga Saranjana: muncul sesuai jam, mengembara dekat tempatnya.
 *
 * Optimasi: hanya NPC yang dekat pemain yang di-update & ditampilkan.
 * Satu NPC = 1 rig (13 skinned mesh), jadi 12 NPC sekaligus terlalu berat.
 */
import * as THREE from '../../vendor/three.module.js';
import { buildCharacter, CHARACTER_PRESETS } from '../characters/rig.js';
import { Animator } from '../characters/animator.js';
import { CANDIDATES } from './data.js';
import { PLACES } from '../world/mapData.js';
import { resolveCircle, isBlocked, findFreeSpot } from './player.js';

const CULL_DIST = 30;
const NPC_RADIUS = 0.38;

export class NPCManager {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.npcs = [];
    this.near = null;
    this.placeById = Object.fromEntries(PLACES.map((p) => [p.id, p]));

    const spots = world.npcSpots || {};

    // kandidat romantis
    CANDIDATES.forEach((c, i) => {
      const place = this.placeById[c.place];
      if (!place) return;
      const angle = (i * 2.399) % (Math.PI * 2);
      const r = 2.6 + (i % 3) * 1.1;
      this.add(c.id, c.look || c.id, {
        x: place.x + Math.cos(angle) * r,
        z: place.z + Math.sin(angle) * r + 3.4,
        place: c.place,
        hour: c.hour,
        name: c.name,
        candidate: c,
        wander: 2.2,
      });
    });

    // tokoh pendukung
    const extra = [
      { id: 'zukerbek', preset: 'zukerbek', name: 'Zukerbek', place: 'kantor', hour: [8, 17], wander: 1.6, dx: 3.4, dz: -2.6 },
      { id: 'petani', preset: 'petani', name: 'Pak Tani', place: 'sawah', hour: [6, 16], wander: 3.2 },
      { id: 'warga1', preset: 'warga1', name: 'Bu RT', place: 'rumahwarga', hour: [7, 19], wander: 2.4 },
      { id: 'warga2', preset: 'warga2', name: 'Pak RT', place: 'masjid', hour: [5, 20], wander: 2.2 },
      { id: 'warga3', preset: 'warga3', name: 'Warga', place: 'pasar', hour: [6, 17], wander: 3.0 },
    ];
    for (const e of extra) {
      const spot = spots[e.id];
      const place = this.placeById[e.place];
      this.add(e.id, e.preset, {
        x: spot ? spot.x : (place ? place.x + (e.dx || 2.5) : 0),
        z: spot ? spot.z : (place ? place.z + 4 + (e.dz || 0) : 0),
        place: e.place,
        hour: e.hour,
        name: e.name,
        wander: e.wander || 2,
      });
    }
  }

  add(id, presetName, opts) {
    // geser keluar dari tapak bangunan supaya tidak berdiri di dalam tembok
    const free = findFreeSpot(opts.x, opts.z, NPC_RADIUS, this.world);
    opts = { ...opts, x: free.x, z: free.z };
    const preset = CHARACTER_PRESETS[presetName] || CHARACTER_PRESETS.warga1;
    const rig = buildCharacter({ ...preset, name: opts.name });
    const anim = new Animator(rig);
    rig.root.position.set(opts.x, 0, opts.z);
    rig.root.rotation.y = Math.random() * Math.PI * 2;
    rig.root.visible = false;
    this.scene.add(rig.root);
    this.npcs.push({
      id,
      rig,
      anim,
      name: opts.name,
      candidate: opts.candidate || null,
      place: opts.place,
      hour: opts.hour || [0, 24],
      anchor: { x: opts.x, z: opts.z },
      pos: new THREE.Vector3(opts.x, 0, opts.z),
      target: null,
      wait: Math.random() * 4,
      wander: opts.wander ?? 2,
      facing: rig.root.rotation.y,
      visible: false,
      speed: 0,
    });
  }

  isOnDuty(npc, hourFloat) {
    const [a, b] = npc.hour;
    if (a <= b) return hourFloat >= a && hourFloat <= b;
    return hourFloat >= a || hourFloat <= b;
  }

  /** NPC terdekat yang bisa diajak bicara. */
  findNear(pos, radius = 2.6, hourFloat = 12) {
    let best = null;
    let bestD = radius;
    for (const n of this.npcs) {
      if (!this.isOnDuty(n, hourFloat)) continue;
      const d = Math.hypot(n.pos.x - pos.x, n.pos.z - pos.z);
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  }

  update(dt, playerPos, hourFloat, paused = false) {
    this.near = null;
    let nearestD = 3.0;
    for (const n of this.npcs) {
      const d = Math.hypot(n.pos.x - playerPos.x, n.pos.z - playerPos.z);
      const onDuty = this.isOnDuty(n, hourFloat);
      const visible = onDuty && d < CULL_DIST;
      if (visible !== n.visible) {
        n.visible = visible;
        n.rig.root.visible = visible;
      }
      if (!visible) continue;
      if (!paused) this.updateOne(n, dt, playerPos);
      if (d < nearestD) { nearestD = d; this.near = n; }
    }
  }

  updateOne(n, dt, playerPos) {
    const distToPlayer = Math.hypot(n.pos.x - playerPos.x, n.pos.z - playerPos.z);
    // berhenti & menoleh kalau pemain dekat
    if (distToPlayer < 2.4) {
      n.target = null;
      n.speed *= Math.max(0, 1 - 8 * dt);
      if (n.speed < 0.2) {
        const want = Math.atan2(playerPos.x - n.pos.x, playerPos.z - n.pos.z);
        n.facing += (this.angleLerp(n.facing, want)) * Math.min(1, 6 * dt);
        n.anim.lookAt(new THREE.Vector3(playerPos.x, 1.55, playerPos.z), 0.85);
      }
    } else {
      n.anim.lookAt(null, 0);
      n.wait -= dt;
      if (!n.target && n.wait <= 0) {
        // pilih titik jelajah yang benar-benar bebas (tidak di dalam bangunan)
        let found = null;
        for (let tries = 0; tries < 12 && !found; tries++) {
          const a = Math.random() * Math.PI * 2;
          const r = 0.3 + Math.random() * n.wander;
          const cx = n.anchor.x + Math.cos(a) * r;
          const cz = n.anchor.z + Math.sin(a) * r;
          if (!isBlocked(cx, cz, NPC_RADIUS, this.world)) found = { x: cx, z: cz };
        }
        n.target = found;
        n.wait = found ? 3 + Math.random() * 5 : 1.2;
      }
      if (n.target) {
        const dx = n.target.x - n.pos.x;
        const dz = n.target.z - n.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.25) {
          n.target = null;
          n.speed *= 0.5;
        } else {
          const wantSpeed = 1.15;
          n.speed += (wantSpeed - n.speed) * Math.min(1, 5 * dt);
          const nx = n.pos.x + (dx / d) * n.speed * dt;
          const nz = n.pos.z + (dz / d) * n.speed * dt;
          const res = resolveCircle(nx, nz, NPC_RADIUS, this.world);
          if (isBlocked(res.x, res.z, NPC_RADIUS * 0.92, this.world)) {
            // tidak ada jalan: batal, pilih tujuan lain
            n.target = null;
            n.wait = 1.2 + Math.random() * 2;
            n.speed *= 0.3;
          } else {
            n.pos.x = res.x;
            n.pos.z = res.z;
          }
          const want = Math.atan2(dx, dz);
          n.facing += this.angleLerp(n.facing, want) * Math.min(1, 7 * dt);
        }
      } else {
        n.speed *= Math.max(0, 1 - 6 * dt);
      }
    }
    n.rig.root.position.set(n.pos.x, 0, n.pos.z);
    n.rig.root.rotation.y = n.facing;
    n.anim.speed = n.speed;
    const wantState = n.speed > 0.25 ? 'walk' : 'idle';
    n.anim.setState(wantState);
    n.anim.update(dt);
  }

  angleLerp(from, to) {
    let diff = to - from;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  /** Lepas semua rig dari scene (dipakai saat scene dibangun ulang). */
  dispose() {
    for (const n of this.npcs) {
      n.rig.root.parent?.remove(n.rig.root);
      n.rig.root.traverse((o) => {
        if (o.isMesh) {
          o.geometry?.dispose?.();
        }
      });
    }
    this.npcs.length = 0;
  }

  setPausedAll(paused) {
    for (const n of this.npcs) if (n.visible) n.rig.root.visible = !paused ? true : true;
  }
}
