/**
 * animator.js — pose prosedural untuk rig berkulit.
 *
 * Bukan animasi glTF: setiap frame kita menyusun pose dari fungsi matematika
 * (silang kaki, ayun lengan, IK dua-tulang untuk kaki), lalu hasilnya
 * dihaluskan (ease) agar transisi antar klip tidak patah. Kalau nanti ada klip
 * Blender/glTF, cukup ganti sumber pose-nya — kontraknya sama:
 *   anim.setState('walk'); anim.update(dt)
 */
import * as THREE from '../../vendor/three.module.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

const STATES = ['idle', 'walk', 'run', 'sit', 'sitType', 'sitEat', 'sitFish', 'talk',
  'wave', 'carry', 'work', 'phone', 'sleep'];

export class Animator {
  constructor(rig, opts = {}) {
    this.rig = rig;
    this.dims = rig.dims;
    this.state = 'idle';
    this.prevState = 'idle';
    this.speed = 0;
    this.time = 0;
    this.phase = 0;          // fase langkah
    this.phaseIdle = Math.random() * 10;
    this.blend = 1;
    this.blendSpeed = opts.blendSpeed || 9;
    this.lookAtVec = null;
    this.lookWeight = 0;
    this.seatHeight = 0.45;
    this.talkTime = 0;
    this.blinkTimer = 1 + Math.random() * 3;
    this.blink = 0;
    this.gesture = 0;
    this.curPose = new Map();   // name -> {x,y,z}
    this.tmpV = new THREE.Vector3();
    this.tmpV2 = new THREE.Vector3();
    this.root = rig.root;
    this.hips = rig.bones.hips;
    this.hipsRest = this.hips.position.clone();
    this.footPlant = { L: new THREE.Vector3(), R: new THREE.Vector3() };
    this.listeners = null;
  }

  setState(name, opts = {}) {
    if (!STATES.includes(name)) return;
    if (this.state === name) {
      if (opts.seatHeight !== undefined) this.seatHeight = opts.seatHeight;
      return;
    }
    this.prevState = this.state;
    this.state = name;
    this.blend = 0;
    if (opts.seatHeight !== undefined) this.seatHeight = opts.seatHeight;
  }

  lookAt(target, weight = 1) {
    this.lookAtVec = target ? target.clone : target;
    if (target && target.isVector3) this.lookAtVec = target.clone();
    this.lookWeight = target ? weight : 0;
  }

  /** Posisi target kaki (di ruang karakter) untuk state tertentu. */
  _footTargets() {
    const d = this.dims;
    const ankleY = d.ankle;
    const hipX = d.hipX;
    const A = 0.13 + 0.16 * clamp(this.speed / 1.6, 0, 1);
    const lift = 0.055 + 0.075 * clamp(this.speed / 1.6, 0, 1);
    const out = { L: { y: ankleY, z: 0, x: hipX }, R: { y: ankleY, z: 0, x: -hipX }, roll: { L: 0, R: 0 } };
    const st = this.state;
    if (st === 'walk' || st === 'run') {
      const scale = st === 'run' ? 1.35 : 1;
      for (const side of ['L', 'R']) {
        const off = side === 'L' ? 0 : 0.5;
        const p = (this.phase + off) % 1;
        const s2 = Math.sin(Math.PI * 2 * p);
        const c2 = Math.cos(Math.PI * 2 * p);
        out[side].z = A * scale * c2;
        out[side].y = ankleY + lift * scale * Math.pow(Math.max(0, -s2), 1.3);
        out[side].roll = (st === 'run' ? 0.24 : 0.16) * -c2;
      }
    } else if (st === 'sit' || st === 'sitType' || st === 'sitEat' || st === 'sitFish') {
      const z = 0.34;
      out.L.z = z + 0.03; out.R.z = z - 0.05;
      out.L.x = hipX * 0.9; out.R.x = -hipX * 0.9;
    } else if (st === 'sleep') {
      out.L.z = 0.1; out.R.z = 0.1;
    } else if (st === 'carry' || st === 'work') {
      out.L.z = 0.02; out.R.z = 0.02;
    }
    return out;
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    this.time += dt;
    const d = this.dims;
    const st = this.state;

    // fase langkah
    if (st === 'walk' || st === 'run') {
      const cycleLen = st === 'run' ? 1.9 : 1.35;
      this.phase = (this.phase + (this.speed / cycleLen) * dt) % 1;
    } else if (st !== 'sitType') {
      this.phase = this.phase; // diam
    }

    this.blend = Math.min(1, this.blend + dt * this.blendSpeed);
    const w = smooth(this.blend);

    const pose = new Map();
    const set = (name, x, y, z) => {
      pose.set(name, { x, y, z });
    };

    const speedFactor = clamp(this.speed / 1.5, 0, 1.3);
    const t = this.time;
    const breathe = Math.sin(t * 1.9) * 0.5 + 0.5;

    /* ------------------------- dasar (semua state) ------------------------- */
    // pinggul
    let hipsY = this.hipsRest.y;
    let hipsZ = 0;
    let hipsTilt = 0, hipsRoll = 0, hipsYaw = 0;
    // tulang belakang
    let spineX = -0.01, spineY = 0, spineZ = 0;
    let chestX = -0.02 - breathe * 0.012, chestY = 0, chestZ = 0;
    let neckX = 0.01, neckY = 0, headX = 0, headY = 0;

    // lengan (default menggantung)
    const arm = {
      upperX: { L: 0.02, R: 0.02 },
      upperY: { L: 0, R: 0 },
      upperZ: { L: 0.09, R: -0.09 },
      lowerX: { L: -0.16, R: -0.16 },
      lowerY: { L: 0, R: 0 },
      handX: { L: 0, R: 0 },
      handZ: { L: 0, R: 0 },
      shoulderZ: { L: 0, R: 0 },
    };

    if (st === 'idle' || st === 'talk' || st === 'wave' || st === 'phone') {
      const sway = Math.sin(t * 0.8 + this.phaseIdle) * 0.5 + 0.5;
      hipsY += Math.sin(t * 1.9) * 0.006;
      hipsRoll = Math.sin(t * 0.55 + this.phaseIdle) * 0.022;
      chestZ = Math.sin(t * 0.75 + this.phaseIdle) * 0.014;
      chestX = -0.02 - breathe * 0.02;
      arm.upperZ.L = 0.085 + sway * 0.012;
      arm.upperZ.R = -0.085 - sway * 0.012;
      arm.upperX.L = 0.02 + Math.sin(t * 0.9 + 1) * 0.03;
      arm.upperX.R = 0.02 + Math.sin(t * 0.9) * 0.03;
      arm.lowerX.L = -0.2 + Math.sin(t * 1.1) * 0.05;
      arm.lowerX.R = -0.2 + Math.sin(t * 1.1 + 1.6) * 0.05;
      headY = Math.sin(t * 0.33 + this.phaseIdle) * 0.16;
      headX = Math.sin(t * 0.41) * 0.04;
      if (st === 'talk') {
        this.talkTime += dt;
        const g = Math.sin(this.talkTime * 3.1) * Math.pow(Math.max(0, Math.sin(this.talkTime * 0.7)), 2);
        neckY = g * 0.08;
        headY += g * 0.12;
        arm.upperX.R = -0.45 - g * 0.35;
        arm.upperZ.R = -0.28;
        arm.lowerX.R = -1.0 - g * 0.35;
        arm.handZ.R = g * 0.4;
        arm.upperX.L = -0.15 - g * 0.1;
        arm.lowerX.L = -0.55;
      }
      if (st === 'wave') {
        arm.upperZ.R = -2.35;
        arm.upperX.R = -0.25;
        arm.lowerX.R = -0.25 + Math.sin(t * 9) * 0.32;
        arm.handZ.R = Math.sin(t * 9) * 0.4;
        arm.upperX.L = 0.02;
        headX = -0.04;
      }
      if (st === 'phone') {
        arm.upperZ.R = -0.55;
        arm.upperX.R = -0.85;
        arm.lowerX.R = -1.75;
        arm.handZ.R = -0.3;
        headX = 0.12;
      }
    } else if (st === 'walk' || st === 'run') {
      const p = this.phase;
      const sf = speedFactor;
      const swing = Math.sin(Math.PI * 2 * p);
      const swing2 = Math.cos(Math.PI * 2 * p);
      hipsY += Math.abs(Math.sin(Math.PI * 2 * p)) * 0.022 * sf - 0.012 * sf;
      hipsRoll = swing * 0.045 * sf;
      hipsYaw = -swing * 0.09 * sf;
      spineY = swing * 0.06 * sf;
      chestY = swing * 0.07 * sf;
      chestX = -0.045 - 0.055 * sf;
      headY = -swing * 0.03 * sf;
      headX = 0.02;
      const amt = 0.52 * sf + 0.15;
      arm.upperX.L = -swing * amt;
      arm.upperX.R = swing * amt;
      arm.upperZ.L = 0.1 + 0.03 * sf;
      arm.upperZ.R = -0.1 - 0.03 * sf;
      const bend = st === 'run' ? 1.25 : 0.35 + 0.5 * sf;
      arm.lowerX.L = -bend - Math.max(0, -swing) * 0.35 * sf;
      arm.lowerX.R = -bend - Math.max(0, swing) * 0.35 * sf;
      arm.handX.L = -0.1; arm.handX.R = -0.1;
    } else if (st === 'sit' || st === 'sitType' || st === 'sitEat' || st === 'sitFish') {
      hipsY = this.seatHeight + 0.045;
      hipsZ = -0.12;
      hipsTilt = 0.12;
      spineX = 0.02;
      chestX = -0.04;
      arm.upperZ.L = 0.14;
      arm.upperZ.R = -0.14;
      if (st === 'sitType') {
        const tapL = Math.sin(t * 12) * 0.06;
        const tapR = Math.sin(t * 12 + 1.7) * 0.06;
        arm.upperX.L = -0.72; arm.upperX.R = -0.72;
        arm.lowerX.L = -0.95 + tapL; arm.lowerX.R = -0.95 + tapR;
        arm.handX.L = -0.25; arm.handX.R = -0.25;
        headX = 0.06 + Math.sin(t * 0.7) * 0.03;
        headY = Math.sin(t * 0.4) * 0.08;
      } else if (st === 'sitEat') {
        const bite = (Math.sin(t * 1.5) + 1) * 0.5;
        arm.upperX.R = -0.55 - bite * 0.5;
        arm.lowerX.R = -1.35 - bite * 0.55;
        arm.upperX.L = -0.4;
        arm.lowerX.L = -0.7;
        headX = 0.06 - bite * 0.05;
        this.jaw = bite;
      } else if (st === 'sitFish') {
        arm.upperX.L = -0.95; arm.upperX.R = -0.95;
        arm.upperZ.L = 0.35; arm.upperZ.R = -0.35;
        arm.lowerX.L = -0.55 + Math.sin(t * 1.3) * 0.06;
        arm.lowerX.R = -0.55 + Math.sin(t * 1.3) * 0.06;
        chestX = -0.1;
      } else {
        arm.upperX.L = -0.35; arm.upperX.R = -0.35;
        arm.lowerX.L = -0.55; arm.lowerX.R = -0.55;
      }
    } else if (st === 'carry' || st === 'work') {
      arm.upperX.L = -1.05; arm.upperX.R = -1.05;
      arm.upperZ.L = 0.3; arm.upperZ.R = -0.3;
      arm.lowerX.L = -1.25; arm.lowerX.R = -1.25;
      chestX = -0.12;
      hipsY += Math.sin(t * 1.4) * 0.008;
      headX = 0.15;
      if (st === 'work') {
        const w2 = Math.sin(t * 5.5) * 0.5 + 0.5;
        arm.upperX.R = -0.9 - w2 * 0.25;
        arm.lowerX.R = -1.1 - w2 * 0.35;
        chestY = Math.sin(t * 2.7) * 0.05;
      }
    } else if (st === 'sleep') {
      hipsTilt = 0.9;
      chestX = -0.05;
      arm.upperX.L = 0.2; arm.upperX.R = 0.2;
      arm.upperZ.L = 0.35; arm.upperZ.R = -0.35;
      arm.lowerX.L = -0.3; arm.lowerX.R = -0.3;
      headX = 0.1;
    }

    /* ----------------------------- look-at ----------------------------- */
    if (this.lookAtVec && this.lookWeight > 0) {
      // arahkan kepala (kira-kira) ke target
      const headWorld = new THREE.Vector3();
      this.rig.head.getWorldPosition(headWorld);
      this.root.worldToLocal(headWorld);
      const targetLocal = this.root.worldToLocal(this.lookAtVec.clone());
      const dx = targetLocal.x - 0;
      const dz = targetLocal.z - 0;
      const yaw = clamp(Math.atan2(dx, dz), -1.1, 1.1);
      const dy = targetLocal.y - headWorld.y;
      const dist = Math.hypot(dx, dz) || 1;
      const pitch = clamp(-Math.atan2(dy, dist), -0.5, 0.5);
      headY = lerp(headY, yaw, this.lookWeight * 0.85);
      headX = lerp(headX, pitch, this.lookWeight * 0.6);
      neckY = lerp(neckY, yaw * 0.35, this.lookWeight * 0.7);
      chestY += yaw * 0.12 * this.lookWeight;
    }

    /* ------------------------- tulis pose dasar ------------------------- */
    set('hips', 0, hipsYaw, hipsRoll);
    set('spine', spineX, spineY, spineZ);
    set('chest', chestX, chestY, chestZ);
    set('neck', neckX, neckY, 0);
    set('head', headX, headY, 0);
    for (const side of ['L', 'R']) {
      set(`upperArm.${side}`, arm.upperX[side], arm.upperY[side], arm.upperZ[side]);
      set(`lowerArm.${side}`, arm.lowerX[side], arm.lowerY[side], 0);
      set(`hand.${side}`, arm.handX[side], 0, arm.handZ[side]);
      set(`shoulder.${side}`, 0, 0, arm.shoulderZ[side]);
    }

    // apply pose dasar ke tulang (kecuali kaki: diurus IK)
    const applyPose = (name) => {
      const b = this.rig.bones[name];
      const p = pose.get(name);
      if (!b || !p) return;
      const prev = this.curPose.get(name) || { x: p.x, y: p.y, z: p.z };
      const nx = lerp(prev.x, p.x, w);
      const ny = lerp(prev.y, p.y, w);
      const nz = lerp(prev.z, p.z, w);
      b.rotation.set(nx, ny, nz);
      this.curPose.set(name, { x: nx, y: ny, z: nz });
    };
    for (const name of pose.keys()) applyPose(name);

    // posisi pinggul (bukan rotasi)
    this.hips.position.set(this.hipsRest.x, hipsRestY(this, hipsY, hipsTilt), hipsZ);
    this.hips.rotation.x = hipsTilt * 0.35;

    /* ------------------------- IK kaki ------------------------- */
    this.root.updateMatrixWorld(true);
    const targets = this._footTargets();
    for (const side of ['L', 'R']) {
      const hipBone = this.rig.bones[`upperLeg.${side}`];
      const hipPos = hipBone.getWorldPosition(this.tmpV);
      this.root.worldToLocal(hipPos);
      const tgt = this.tmpV2.set(targets[side].x, targets[side].y, targets[side].z);
      this._solveLeg(side, hipPos, tgt, targets[side].roll);
    }

    /* ---------------------------- kedip mata ---------------------------- */
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blink = 1;
      this.blinkTimer = 2.2 + Math.random() * 3.5;
    }
    if (this.blink > 0) this.blink = Math.max(0, this.blink - dt * 7);
    const bs = 1 - Math.sin(this.blink * Math.PI) * 0.88;
    for (const e of this.rig.eyes || []) {
      e.white.scale.y = e.baseScale.y * bs;
    }
    // mulut: buka-tutup saat bicara / makan
    if (this.rig.mouth) {
      let open = 1;
      if (this.state === 'talk') open = 1 + 0.35 * Math.abs(Math.sin(t * 8.5));
      else if (this.state === 'sitEat') open = 1 + 0.3 * (this.jaw || 0);
      this.rig.mouth.scale.y = open;
    }
  }

  _solveLeg(side, hipPos, target, roll = 0) {
    const d = this.dims;
    const L1 = d.thigh;
    const L2 = d.shin;
    const dy = target.y - hipPos.y;
    const dz = target.z - hipPos.z;
    let dist = Math.hypot(dy, dz);
    dist = clamp(dist, Math.abs(L1 - L2) + 0.02, L1 + L2 - 0.008);
    const theta = Math.atan2(dz, -dy);
    const a = Math.acos(clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1));
    const k = Math.acos(clamp((L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2), -1, 1));
    const bend = Math.PI - k;
    const thighRot = -(theta + a);
    const upper = this.rig.bones[`upperLeg.${side}`];
    const lower = this.rig.bones[`lowerLeg.${side}`];
    const foot = this.rig.bones[`foot.${side}`];
    const w = smooth(this.blend);
    const prevU = this.curPose.get(`upperLeg.${side}`) || { x: thighRot };
    const prevL = this.curPose.get(`lowerLeg.${side}`) || { x: bend };
    const prevF = this.curPose.get(`foot.${side}`) || { x: 0 };
    const ux = lerp(prevU.x, thighRot, w);
    const lx = lerp(prevL.x, bend, w);
    const fx = lerp(prevF.x, -(thighRot + bend) + roll, w);
    upper.rotation.set(ux, 0, 0);
    lower.rotation.set(lx, 0, 0);
    foot.rotation.set(fx, 0, 0);
    this.curPose.set(`upperLeg.${side}`, { x: ux });
    this.curPose.set(`lowerLeg.${side}`, { x: lx });
    this.curPose.set(`foot.${side}`, { x: fx });
  }
}

function hipsRestY(anim, y, tilt) {
  // saat duduk, pinggul turun & sedikit mundur mengikuti lengkung kursi
  return y;
}

/** Kumpulan pose tambahan untuk NPC (tidak wajib). */
export const NPC_ACTIONS = {
  sweep: 'work',
  shop: 'talk',
  jog: 'run',
};
