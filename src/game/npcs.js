/**
 * npcs.js — warga Saranjana: muncul sesuai jam, mengembara dekat tempatnya.
 *
 * Dua jenis warga:
 *   1. "menetap"  — berkeliling pendek di sekitar tempatnya (kandidat & tokoh)
 *   2. "lalu-lalang" — menyusuri trotoar/alun-alun/sawah mengikuti rute,
 *      jadi kota terasa hidup walau pemain hanya berdiri diam.
 *
 * Optimasi: hanya NPC yang dekat pemain yang di-update & ditampilkan.
 * Satu NPC = 1 rig (13 skinned mesh), jadi 12 NPC sekaligus terlalu berat.
 */
import * as THREE from '../../vendor/three.module.js';
import { buildCharacter, CHARACTER_PRESETS } from '../characters/rig.js';
import { Animator } from '../characters/animator.js';
import { CANDIDATES } from './data.js';
import { PLACES } from '../world/mapData.js';
import { PALETTE } from '../world/palette.js';
import { resolveCircle, isBlocked, findFreeSpot } from './player.js';

const CULL_DIST = 30;
const NPC_RADIUS = 0.38;
const WALK_SPEED = 1.25;

const WALKERS = [
  // trotoar utara (z ≈ -0,6) — paling ramai pagi & sore
  { id: 'tini', preset: 'warga1', name: 'Bu Tini', hour: [5.5, 21], speed: 1.15,
    route: [{ x: -34, z: -0.6 }, { x: 34, z: -0.6 }], from: 0.1 },
  { id: 'bowo', preset: 'warga2', name: 'Mas Bowo', hour: [6, 20], speed: 1.32,
    route: [{ x: 34, z: -0.9 }, { x: -34, z: -0.9 }], from: 0 },
  // trotoar selatan (z ≈ 9,6) — paling lega
  { id: 'nia', preset: 'warga3', name: 'Dik Nia', hour: [7, 19], speed: 1.2,
    route: [{ x: 34, z: 9.6 }, { x: -32, z: 9.6 }], from: 0.3 },
  // menyeberang lewat dua zebra (x = -6 dan 12,5)
  { id: 'bram', preset: 'raga', name: 'Bram', hour: [6.5, 21], speed: 1.18, loop: true,
    route: [{ x: -6, z: -0.6 }, { x: 12.5, z: -0.6 }, { x: 12.5, z: 9.6 }, { x: -6, z: 9.6 }], from: 0.42 },
  // alun-alun mengelilingi pendopo
  { id: 'har', preset: 'pebri', name: 'Pak Har', hour: [6, 22], speed: 1.05, loop: true,
    route: [{ x: -6, z: -2.6 }, { x: 12, z: -2.6 }, { x: 12, z: -11.4 }, { x: -6, z: -11.4 }], from: 0 },
  // taman kota
  { id: 'sari', preset: 'ilma', name: 'Sari', hour: [6, 20], speed: 1.1,
    route: [{ x: 16, z: 17.5 }, { x: 31, z: 17.5 }], from: 0.45 },
  // depan pasar
  { id: 'joko', preset: 'bara', name: 'Joko', hour: [5.5, 18], speed: 1.0,
    route: [{ x: -34, z: -0.5 }, { x: -24, z: -0.5 }], from: 0.2 },
  // pematang sawah
  { id: 'wati', preset: 'kanz', name: 'Wati', hour: [6, 17], speed: 1.18,
    route: [{ x: 2, z: -21.5 }, { x: 30, z: -21.5 }], from: 0.75 },
];

/**
 * Rute lalu-lalang. `loop` = memutar; selain itu bolak-balik (ping-pong).
 * `from` = posisi awal (0..1) supaya warga tidak berbaris rapi.
 * Garis rute dipilih setelah memindai tabrakan (tumbuhan/tiang) di kota, dan
 * warga mengelak sendiri kalau ada halangan mendadak.
 */

/** Variasi penampilan supaya dua warga tidak identik. */
function randomLook(preset) {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  return {
    ...preset,
    skin: pick(PALETTE.skin),
    hair: pick(PALETTE.hair),
    shirt: pick(PALETTE.shirt),
    pants: pick(PALETTE.pants),
  };
}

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

    // warga yang lalu-lalang mengikuti rute
    for (const wd of WALKERS) this.addWalker(wd);
  }

  /** Tambah warga berute (trotoar, alun-alun, taman, pematang sawah). */
  addWalker(def) {
    // geser titik rute yang kebetulan kena pohon/tiang supaya tidak tersangkut
    const route = def.route.map((p) => findFreeSpot(p.x, p.z, NPC_RADIUS, this.world));
    if (def.back) route.reverse();
    const start = Math.max(0, Math.min(route.length - 1, Math.floor(route.length * (def.from ?? 0))));
    const p0 = route[start];
    const rig = buildCharacter(randomLook(CHARACTER_PRESETS[def.preset] || CHARACTER_PRESETS.warga1));
    const anim = new Animator(rig);
    rig.root.position.set(p0.x, 0, p0.z);
    rig.root.rotation.y = 0;
    rig.root.visible = false;
    this.scene.add(rig.root);
    this.npcs.push({
      id: def.id,
      rig,
      anim,
      name: def.name,
      candidate: null,
      place: null,
      hour: def.hour || [5, 22],
      anchor: { x: p0.x, z: p0.z },
      pos: new THREE.Vector3(p0.x, 0, p0.z),
      target: null,
      wait: 0,
      wander: 0,
      facing: 0,
      visible: false,
      speed: 0,
      // khusus warga lalu-lalang
      route,
      rtIndex: (start + 1) % route.length,
      loop: !!def.loop,
      rtDir: 1,
      speedBase: def.speed ?? WALK_SPEED,
      pause: Math.random() * 1.5,
      walker: true,
    });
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
    if (n.walker) return this.updateWalker(n, dt, playerPos);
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

  /**
   * Warga lalu-lalang: menyusuri rute, berhenti sebentar di ujung rute,
   * dan minggir kalau pemain berdiri tepat di jalurnya.
   */
  updateWalker(n, dt, playerPos) {
    const route = n.route;
    let t = route[n.rtIndex];
    let dx = t.x - n.pos.x;
    let dz = t.z - n.pos.z;
    let d = Math.hypot(dx, dz);

    // sudah sampai: lanjut ke titik berikutnya (memutar atau berbalik)
    if (d < 0.7) {
      if (n.loop) {
        n.rtIndex = (n.rtIndex + 1) % route.length;
        n.pause = Math.random() < 0.35 ? 0.6 + Math.random() * 1.6 : 0;
      } else {
        if (n.rtIndex + n.rtDir >= route.length || n.rtIndex + n.rtDir < 0) {
          n.rtDir *= -1;
          n.pause = 1.2 + Math.random() * 2.4;   // berhenti, lihat sekeliling
        }
        n.rtIndex += n.rtDir;
      }
      t = route[Math.max(0, Math.min(route.length - 1, n.rtIndex))];
      dx = t.x - n.pos.x;
      dz = t.z - n.pos.z;
      d = Math.hypot(dx, dz) || 1;
    }

    const want = Math.atan2(dx, dz);
    n.facing += this.angleLerp(n.facing, want) * Math.min(1, 5 * dt);

    n.pause = Math.max(0, n.pause - dt);
    const distToPlayer = Math.hypot(n.pos.x - playerPos.x, n.pos.z - playerPos.z);
    // pelankan langkah kalau pemain menghalangi, lalu jalan lagi
    const blockedByPlayer = distToPlayer < 0.7;
    const wantSpeed = n.pause > 0 || blockedByPlayer ? 0 : n.speedBase;
    n.speed += (wantSpeed - n.speed) * Math.min(1, 4 * dt);

    if (n.speed > 0.02) {
      const step = n.speed * dt;
      const nx = n.pos.x + (dx / d) * step;
      const nz = n.pos.z + (dz / d) * step;
      // boleh lewat kalau tidak menabrak tembok/pohon DAN tidak menabrak pemain
      const free = (x, z) => {
        if (Math.hypot(x - playerPos.x, z - playerPos.z) < 0.82) return null;
        const r = resolveCircle(x, z, NPC_RADIUS, this.world);
        if (isBlocked(r.x, r.z, NPC_RADIUS * 0.9, this.world)) return null;
        if (Math.hypot(r.x - playerPos.x, r.z - playerPos.z) < 0.78) return null;
        return r;
      };
      // tegak lurus arah jalan, untuk mengelak pohon/tiang/pemain
      const px = -(dz / d);
      const pz = dx / d;
      let res = free(nx, nz);
      for (const off of [0.55, -0.55, 1.1, -1.1, 1.7, -1.7]) {
        if (res) break;
        res = free(nx + px * off, nz + pz * off);
      }
      if (res) {
        n.pos.x = res.x;
        n.pos.z = res.z;
      } else {
        // benar-benar buntu: lewati titik rute ini
        n.rtIndex = (n.rtIndex + (n.loop ? 1 : n.rtDir) + route.length) % route.length;
        n.speed *= 0.4;
      }
    }

    // jangan bertumpuk dengan warga lain yang juga berjalan
    for (const o of this.npcs) {
      if (o === n || !o.walker || !o.visible) continue;
      const sx = n.pos.x - o.pos.x;
      const sz = n.pos.z - o.pos.z;
      const sd = Math.hypot(sx, sz);
      if (sd > 0.0001 && sd < 0.78) {
        const push = (0.78 - sd) * 0.5;
        n.pos.x += (sx / sd) * push;
        n.pos.z += (sz / sd) * push;
      }
    }

    if (distToPlayer < 3.2) n.anim.lookAt(new THREE.Vector3(playerPos.x, 1.55, playerPos.z), 0.7);
    else n.anim.lookAt(null, 0);

    n.rig.root.position.set(n.pos.x, 0, n.pos.z);
    n.rig.root.rotation.y = n.facing;
    n.anim.speed = n.speed;
    n.anim.setState(n.speed > 0.2 ? 'walk' : 'idle');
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
