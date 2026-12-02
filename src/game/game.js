/**
 * game.js — perakitan seluruh permainan.
 *
 * Alur: bangun kota → panggung render → pemain + NPC → input → loop.
 * Semua aturan permainan ada di state.js; berkas ini menyambungkan dunia,
 * UI, dan aksi interaksi.
 */
import * as THREE from '../../vendor/three.module.js';
import { createStage } from '../core/stage.js';
import { buildCity } from '../world/layout.js';
import { Player } from './player.js';
import { NPCManager } from './npcs.js';
import { UI } from './ui.js';
import { GameState } from './state.js';
import { Weather } from '../world/weather.js';
import { Traffic } from './traffic.js';
import { MiniMap, drawCityMap, fitScale, bearing, nearestPlace } from './minimap.js';
import { openWorkDesktop } from './desktop.js';
import { openFishing } from './fishing.js';
import { openEating } from './eating.js';
import { openMasak } from './masak.js';
import { openSusun } from './susun.js';
import { openKebun } from './kebun.js';
import { openPeriksa } from './periksa.js';
import { openKencan } from './kencan.js';
import { openSantai } from './santai.js';
import { openIbadah } from './ibadah.js';
import { openSekolah } from './sekolah.js';
import { openPernikahan } from './pernikahan.js';
import { openRumah } from './rumah.js';
import { Audio } from './audio.js';
import { createJoystick, isTouchDevice } from './joystick.js';
import { openOnboarding, createGoalTracker } from './onboarding.js';
import { openJadian } from './jadian.js';
import { openLamaran } from './lamaran.js';
import { openUlangTahun } from './ulangtahun.js';
import { openHarian, diarySummary } from './harian.js';
import { openAlbum, autoMoments, takeMoment, albumSummary } from './album.js';
import { openLencana, lencanaSummary } from './lencana.js';
import { openEpilog } from './epilog.js';
import { openKejadian } from './kejadian.js';
import { openKolektor } from './debt.js';
import { openPhk } from './phk.js';
import { openPasarMalam } from './pasarmalam.js';
import { openLomba17 } from './lomba17.js';
import { applyA11y, openAkses, systemMotionPref, wireAria } from './akses.js';
import {
  CONFIG, CAREER, ITEMS, HOUSING, CANDIDATES, SCHEDULE_HINTS, FISH_TABLE,
  MEAL_MENU, FISH_CAST, KITCHEN, STORAGE, FARM, CHECKUP, DATE_TALK, REST, WORSHIP, SCHOOL,
  WEDDING, HOME, DATE_LOOKS, ONBOARDING, AUTOSAVE,
  JADIAN, LAMARAN, BIRTHDAY, WEATHER_FX, EVENTS,
  BANK, KPR, MOTOR, KOLEKTOR, LAYOFF, PASAR, LOMBA,
} from './data.js';
import { PLACES, MAP } from '../world/mapData.js';
import { buildInteriors } from '../world/interiors.js';

const rupiah = (n) => 'Rp' + Math.round(n).toLocaleString('id-ID');
const pick = (a) => a[Math.floor(Math.random() * a.length)];

/** Aksi hotspot → label tombol. */
const ACTION_LABEL = {
  masuk: 'Masuk', keluar: 'Keluar', tidur: 'Tidur', belajar: 'Belajar', absen: 'Absen',
  kerja: 'Kerja', lembur: 'Lembur', lapor: 'Lapor ke Bos', ngopi: 'Beli Kopi',
  susun_stok: 'Susun Stok', makan: 'Makan', belanja: 'Belanja', santai: 'Santai',
  date: 'Kencan', mancing: 'Memancing', ibadah: 'Ibadah', checkup: 'Periksa',
  bantu_guru: 'Bantu Guru', belanja_hadiah: 'Beli Hadiah', lihat_kontrakan: 'Lihat Kontrakan',
  lihat_lahan: 'Lihat Lahan', berkebun: 'Berkebun', sidejob: 'Bantu Warung',
  ngobrol_warga: 'Ngobrol', ngobrol_selly: 'Ngobrol dengan Selly', ngobrol_pasar: 'Ngobrol dengan Pedagang',
  lihat: 'Lihat', keluar_dalam: 'Keluar', rumah: 'Pulang ke Rumah',
  ulangtahun: 'Rayakan Ulang Tahun', kejadian: 'Tanggapi kabar',
  kolektor: 'Hadapi Bang Togar', pasar_malam: 'Masuk pasar malam',
  lomba17: 'Ikut lomba 17-an', lamar_kerja: 'Lamar kerja lagi',
  bank: 'Bank & cicilan',
};

export class Game {
  constructor() {
    this.canvas = document.getElementById('scene');
    this.ui = new UI(document.getElementById('ui'));
    this.state = new GameState();
    this.paused = false;
    this.input = { up: false, down: false, left: false, right: false, run: false, axis: null, yaw: 0 };
    this.last = performance.now();
    this.frame = 0;
    this.inside = null;
    this.closeUp = null;       // id ruangan yang sedang dilihat dari dalam (close-up)
    this.closeUpFocus = null;  // titik kamera ruangan
    this.rooms = null;         // hasil buildInteriors()
    this.labels = [];
    this.labelEls = [];
    this.timers = [];
    this.modalOpen = false;
    this.desktop = null;      // layar meja kerja (desktop.js)
    this.sceneScreen = null;  // layar adegan: mancing/makan (sceneShell.js)

    // gelombang A
    this.audio = new Audio();          // suara prosedural (tanpa aset)
    this.joystick = null;              // tongkat sentuh, dibuat setelah UI ada
    this.goals = null;                 // pencatat tujuan onboarding
    this.autosaveAt = 0;               // dtk real menuju autosave berikutnya
    this.autosaves = 0;
    this.lastAutosave = 0;             // menit game saat terakhir menyimpan
    this.walked = 0;                   // meter berjalan (tujuan onboarding)
    this.lastPos = null;
  }

  /* ====================================================================== */
  async boot() {
    const ui = this.ui;
    window.__KLS = this;
    // pintu sempit ke modul album: dipakai tombol 📷 & uji jsdom
    this.album = {
      takeMoment: (id) => takeMoment(this, id),
      autoMoments: () => autoMoments(this),
    };
    ui.setLoading(0.08, 'Menyiapkan tanah & jalan…');
    await raf();

    const state = this.state;
    const saved = GameState.hasSave() ? state.load() : false;
    this.resumed = saved;

    ui.setLoading(0.2, 'Membangun Saranjana…');
    await raf();
    const city = buildCity();
    this.city = city;
    this.world = city.world;
    this.buildings = city.buildings;

    ui.setLoading(0.45, 'Menyalakan lampu & matahari…');
    await raf();
    let stage = null;
    try {
      stage = createStage({ canvas: this.canvas, quality: detectQuality(), mobile: isMobile() });
    } catch (err) {
      console.error('[stage] WebGL tidak tersedia:', err);
      this.webglError = err;
    }
    this.stage = stage;
    this.scene = stage ? stage.scene : new THREE.Scene();
    this.scene.add(this.world.group);

    // cuaca: berganti sendiri tiap 2–5 jam game, diblending halus
    this.weather = new Weather();
    this.weather.onChange = (next) => {
      this.ui.toast(`${next.icon} ${next.name} — ${next.hint}`, 'ok');
      this.state.pushNote(`Cuaca berubah: ${next.name.toLowerCase()}.`);
    };
    if (stage) {
      stage.setEnvironment(state.hourFloat, this.weather.sample());
      this.buildLampPools();
    }

    ui.setLoading(0.68, 'Menghidupkan pemain & warga…');
    await raf();
    this.player = new Player(this.world, {});
    this.scene.add(this.player.rig.root);
    // ruangan "tampilan dalam" untuk bangunan non-kos/kantor (studio tersembunyi)
    this.rooms = buildInteriors(this.scene);
    this.ensureRoomLight();
    ui.setLoading(0.76, 'Menata isi ruangan…');
    await raf();
    this.npcs = new NPCManager(this.scene, this.world);
    this.traffic = new Traffic(this.scene);
    this.minimap = new MiniMap(this.ui.mapCanvas, { size: window.innerWidth < 760 ? 96 : 148, span: 52 });
    this.minimapTick = 0;

    // gelombang E: preferensi aksesibilitas (sekali di awal, lalu dari menu)
    if (!this.state.flags.a11y) this.state.setA11y('motion', systemMotionPref());
    applyA11y(this.state);
    wireAria(ui);
    // Bang Togar hanya tampil kalau ada tunggakan (dinyalakan syncKolektorNpc)
    this.npcs.add('togar', 'togar', {
      x: -26.6, z: 19.4, place: 'kos', hour: [25, 25], name: 'Bang Togar', wander: 0.9,
    });
    ui.setLoading(0.85, 'Menyiapkan buku harian…');
    await raf();
    this.buildLabels();
    this.bindInput();
    this.bindHud();
    this.ui.onPromptTap = () => this.interact();
    this.joystick = createJoystick({
      root: document.getElementById('ui'),
      onChange: (v) => { this.input.axis = v; },
    });
    this.goals = createGoalTracker(this);
    this.bindAudio();
    this.bindAutosave();

    this.player.rig.root.position.set(this.player.pos.x, 0, this.player.pos.z);
    if (saved) this.player.pos.set(-30, 0, 21.4);

    ui.setLoading(1, 'Siap.');
    ui.hideLoading();
    this.bindGlobalKeys();

    if (!stage) {
      this.showWebglFallback();
      return;
    }
    this.stage.follow(1, this.player.pos);
    this.loop();

    if (!saved) this.intro();
    else {
      this.ui.toast('Lanjut dari simpanan terakhir.', 'ok');
      this.state.pushNote('Melanjutkan permainan.');
      this.ui.syncNotes(this.state.notes);
    }
  }

  showWebglFallback() {
    const box = document.createElement('div');
    box.className = 'fatal';
    box.innerHTML = `<b>Peramban ini belum bisa menjalankan WebGL.</b><br>
      Game butuh WebGL 2 untuk menggambar kota 3D. Coba peramban terbaru
      (Chrome, Edge, Firefox, Safari) atau aktifkan akselerasi perangkat keras.`;
    document.body.appendChild(box);
    this.ui.sync(this.state);
  }

  /* ====================================================================== */
  buildLabels() {
    this.labelWrap = document.createElement('div');
    this.labelWrap.id = 'labels';
    document.getElementById('ui').appendChild(this.labelWrap);
    for (const l of this.city.labels || []) {
      const d = document.createElement('div');
      d.className = 'world-label ' + (l.class || '');
      d.textContent = l.text;
      this.labelWrap.appendChild(d);
      this.labelEls.push({ el: d, l });
    }
  }

  updateLabels() {
    const cam = this.stage.camera;
    const v = new THREE.Vector3();
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    for (const it of this.labelEls) {
      v.set(it.l.x, it.l.y ?? 3.4, it.l.z);
      const dist = cam.position.distanceTo(v);
      v.project(cam);
      const onScreen = v.z > -1 && v.z < 1 && Math.abs(v.x) < 1.25 && Math.abs(v.y) < 1.25;
      const visible = onScreen && dist < 70;
      it.el.style.display = visible ? 'block' : 'none';
      if (!visible) continue;
      it.el.style.transform = `translate(-50%,-50%) translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px)`;
      it.el.style.opacity = String(Math.max(0.15, Math.min(0.9, 1 - dist / 80)));
    }
  }

  /* ====================================================================== */
  bindInput() {
    const keys = {
      KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
      KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
    };
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      // desktop kantor memegang keyboardnya sendiri (mengetik dokumen, isi sel)
      if (this.desktop) {
        if (e.code === 'Escape') this.desktop.onEscape();
        return;
      }
      // layar adegan (mancing/makan) juga memegang keyboardnya sendiri.
      // NB: `this.sceneScreen`, bukan `this.scene` — yang itu THREE.Scene kota!
      if (this.sceneScreen) {
        if (e.code === 'Escape' && this.sceneScreen.onClose) this.sceneScreen.onClose();
        return;
      }
      // sedang mengetik di input (mis. sel Excel): jangan picu hotkey kota
      const tag = (e.target && e.target.tagName) || '';
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (typing && e.code !== 'Escape') return;
      if (keys[e.code]) {
        this.input[keys[e.code]] = true;
        if (this.inside === null) this.player.stop();
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.input.run = true;
      if (e.code === 'KeyE') this.interact();
      if (e.code === 'Escape') {
        // panel/dialog/HP dulu, baru keluar dari ruangan close-up
        if (this.phoneOpen || this.ui.isPanelOpen() || this.ui.isDialogOpen() || this.ui.isOverlayOpen()) {
          this.toggleMenu();
        } else if (this.closeUp) this.exitCloseUp();
        else if (this.inside) this.exitPlace();
        else this.toggleMenu();
      }
      if (e.code === 'KeyI') this.openInventory();
      if (e.code === 'KeyR') this.openRelations();
      if (e.code === 'KeyK') this.openCareer();
      if (e.code === 'KeyH') this.openHelp();
      if (e.code === 'KeyP') this.togglePhone();
      if (e.code === 'KeyM') this.openMap();
      if (e.code === 'Space' && this.modalOpen) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
      if (keys[e.code]) this.input[keys[e.code]] = false;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.input.run = false;
    });
    window.addEventListener('blur', () => {
      this.input.up = this.input.down = this.input.left = this.input.right = false;
    });

    // klik untuk berjalan
    const ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const ndc = new THREE.Vector2();
    const hit = new THREE.Vector3();
    // Satu penangan untuk tiga hal: ketuk = jalan, seret = putar kamera.
    // Tanpa ambang gerak, setiap klik akan ikut memutar kamera sedikit.
    const DRAG_MIN = 8;
    let dragId = null;
    let dragFrom = { x: 0, y: 0 };
    let dragMoved = 0;
    let dragYaw = 0;
    let dragPitch = 0;

    const rig = () => (this.stage ? this.stage.camRig : null);

    // `pointerId` bisa tidak ada (MouseEvent sintetis / peramban lama)
    const pid = (e) => (e.pointerId == null ? 0 : e.pointerId);

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.modalOpen || this.closeUp || !this.stage) return;
      dragId = pid(e);
      dragMoved = 0;
      dragFrom = { x: e.clientX, y: e.clientY };
      const rg = rig();
      dragYaw = rg ? rg.yaw : 0;
      dragPitch = rg ? rg.pitch : 0;
      try { this.canvas.setPointerCapture(pid(e)); } catch (err) { /* abaikan */ }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (dragId == null || pid(e) !== dragId) return;
      const dx = e.clientX - dragFrom.x;
      const dy = e.clientY - dragFrom.y;
      dragMoved = Math.max(dragMoved, Math.hypot(dx, dy));
      if (dragMoved < DRAG_MIN) return;
      const rg = rig();
      if (!rg) return;
      rg.yaw = dragYaw - dx * 0.006;
      rg.pitch = Math.max(0.16, Math.min(1.15, dragPitch + dy * 0.0045));
      this.canvas.classList.add('dragging');
      e.preventDefault();
    });

    const endDrag = (e) => {
      if (dragId == null) return;
      if (pid(e) !== dragId) return;
      const wasDrag = dragMoved >= DRAG_MIN;
      dragId = null;
      this.canvas.classList.remove('dragging');
      if (wasDrag || this.modalOpen || this.closeUp || !this.stage || !this.stage.camera) return;
      // ketuk (tanpa geser) = jalan ke titik yang disentuh
      const r = this.canvas.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, this.stage.camera);
      if (ray.ray.intersectPlane(plane, hit)) {
        this.player.moveTo(hit.x, hit.z);
        this.clickMark(hit.x, hit.z);
      }
    };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', () => {
      dragId = null;
      this.canvas.classList.remove('dragging');
    });
    window.addEventListener('resize', () => this.stage.resize());
  }

  clickMark(x, z) {
    if (!this.mark) {
      const g = new THREE.RingGeometry(0.28, 0.42, 20);
      const m = new THREE.MeshBasicMaterial({ color: 0xffe6a8, transparent: true, opacity: 0.85, depthWrite: false });
      this.mark = new THREE.Mesh(g, m);
      this.mark.rotation.x = -Math.PI / 2;
      this.mark.renderOrder = 3;
      this.scene.add(this.mark);
      this.markT = 0;
    }
    this.mark.position.set(x, 0.03, z);
    this.mark.visible = true;
    this.markT = 0.55;
  }

  /* ------------------------------ gelombang A ------------------------------ */

  /**
   * Suara: buka AudioContext pada gestur pertama (aturan peramban), lalu
   * sambungkan SFX ke kejadian yang sudah ada. Semua bunyi dipilih di sini
   * supaya modul adegan tidak perlu tahu soal audio.
   */
  bindAudio() {
    const unlock = () => this.audio.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    window.addEventListener('touchstart', unlock, { passive: true });

    // klik tombol UI = bunyi klik (kecuali saat suara dimatikan)
    document.addEventListener('click', (e) => {
      const btn = e.target && e.target.closest ? e.target.closest('button, .choice, .app') : null;
      if (btn) this.audio.sfx('click');
    }, true);

    this.state.on((type, payload) => {
      if (type === 'money') this.audio.sfx(payload > 0 ? 'coin' : 'click');
      else if (type === 'note') {
        const t = String(payload || '').toLowerCase();
        if (t.includes('menikah') || t.includes('lahir')) this.audio.sfx('chime');
      } else if (type === 'sleep') this.audio.sfx('chime');
      else if (type === 'couple' || type === 'partner') this.audio.sfx('chime');
      else if (type === 'stat' && payload.key === 'health' && payload.delta <= -8) this.audio.sfx('bad');
      else if (type === 'job') this.audio.sfx('ok');
    });
  }

  /**
   * Autosave: tiap `AUTOSAVE.everyDetik` detik, saat tab disembunyikan, dan
   * saat halaman ditinggalkan. Tidak ada toast — ini jaring pengaman, bukan
   * fitur yang perlu diumumkan tiap 30 detik.
   */
  bindAutosave() {
    const flush = () => {
      if (!this.state) return false;
      const ok = this.state.save();
      if (ok) {
        this.autosaves += 1;
        this.lastAutosave = this.state.time;
      }
      this.audio.sfx('door');
      return ok;
    };
    this.flushSave = flush;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) flush();
    });
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
  }

  /** Simpan berkala (dipanggil dari `update()` dengan dt real). */
  tickAutosave(dt) {
    this.autosaveAt += dt;
    if (this.autosaveAt < AUTOSAVE.everyDetik) return;
    this.autosaveAt = 0;
    if (!this.state) return;
    this.state.save();
    this.autosaves += 1;
    this.lastAutosave = this.state.time;
  }

  bindGlobalKeys() {
    // tombol HUD
    this.ui.actions.phone.onclick = () => this.togglePhone();
    this.ui.actions.map.onclick = () => this.openMap();
    this.ui.actions.inventory.onclick = () => this.openInventory();
    this.ui.actions.relations.onclick = () => this.openRelations();
    this.ui.actions.career.onclick = () => this.openCareer();
    this.ui.actions.help.onclick = () => this.openHelp();
    this.ui.actions.menu.onclick = () => this.toggleMenu();
  }

  bindHud() {
    // tombol 📷 di setiap layar adegan menyerahkan fotonya ke sini
    this.ui.onShot = (url, info = {}) => {
      const shot = this.state.addShot({
        title: info.title || 'Adegan',
        place: info.place || '',
        day: this.state.day,
        data: url,
      });
      return { msg: shot ? 'Foto masuk album 📷' : 'Album penuh. Hapus dulu yang lama.' };
    };
    this.state.on((type, payload) => {
      if (type === 'note') this.ui.syncNotes(this.state.notes);
      if (type === 'lencana' && payload && payload.length) {
        this.ui.toast(`🏅 Lencana: ${payload.map((l) => l.name).join(', ')}`, 'ok');
      }
      if (type === 'newday') {
        // momen yang layak dipotret + lencana yang baru lolos (jangan saat layar adegan)
        if (!this.sceneScreen) autoMoments(this);
        this.state.checkAchievements();
        if (this.state.endingDue() && !this.sceneScreen) {
          this.ui.toast('Sepuluh tahun sudah lewat. Tidur untuk menutup cerita.', 'ok');
        }
        // PHK pagi ini, atau Bang Togar mengetuk pintu
        setTimeout(() => {
          if (this.sceneScreen || this.modalOpen) return;
          if (this.state.flags.severancePending) this.phkScene();
          else if (this.state.kolektorToday()) this.kolektorScene();
        }, 1400);
      }
      if (type === 'stat' && payload.key === 'health' && payload.value < 25) {
        this.ui.toast('Kesehatanmu rendah. Cari klinik atau istirahat.', 'bad');
      }
    });
    this.ui.sync(this.state);
    this.ui.setHint(SCHEDULE_HINTS[0].text);
  }

  /* ====================================================================== */
  loop() {
    const tick = (now) => {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.update(dt);
      this.stage.render(dt);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  update(dt) {
    const state = this.state;
    this.frame += 1;
    this.modalOpen = this.ui.isDialogOpen() || this.ui.isPanelOpen() || this.ui.isOverlayOpen();

    if (this.closeUp) {
      // di dalam ruangan close-up: waktu tetap jalan, pemain diam
      if (!this.modalOpen) state.advance(dt * CONFIG.minutesPerRealSecond * (this.timeScale || 1));
      this.player.anim.update(dt * 0.4);
    } else if (!this.modalOpen) {
      state.advance(dt * CONFIG.minutesPerRealSecond * (this.timeScale || 1));
      // gerak mengikuti kamera: W / tongkat ke atas selalu "menjauh dari kamera"
      if (this.stage) this.input.yaw = this.stage.camRig.yaw;
      this.player.update(dt, this.input);
      this.trackWalk(dt);
      this.npcs.update(dt, this.player.pos, state.hourFloat, false);
      if (this.traffic) this.traffic.update(dt, this.player.pos);
    } else {
      this.player.anim.update(dt * 0.4);
    }

    // kamera
    const wantDist = this.closeUp
      ? this.closeUpDist
      : this.inside && this.rooms && this.rooms[this.inside] ? this.rooms[this.inside].camDist : 36;
    this.stage.camRig.dist += (wantDist - this.stage.camRig.dist) * Math.min(1, dt * 3);
    this.stage.follow(dt, this.cameraFocus());

    // siang–malam & cuaca: dihitung tiap frame supaya benar-benar berganti
    const minutes = this.modalOpen ? 0 : dt * CONFIG.minutesPerRealSecond * (this.timeScale || 1);
    const hoursDelta = minutes / 60;
    this.weather.update(dt, hoursDelta);
    const wx = this.weather.sample();
    this.stage.setEnvironment(state.hourFloat, wx);
    this.stage.updateEnvironment(dt);
    this.stage.updateRain(dt);
    this.updateNightLights(state.hourFloat);
    if (this.traffic) this.traffic.setNight(this.stage.night);

    // suara + autosave + tujuan onboarding
    this.tickAutosave(dt);
    this.audio.update(dt, {
      hour: state.hourFloat,
      weather: wx.id,
      day: state.day,
      indoor: !!this.desktop || !!this.inside,
      busy: this.modalOpen,
    });
    if (this.goals) this.goals.tick();
    if (this.joystick) this.joystick.el.classList.toggle('blocked', this.modalOpen);

    // efek cuaca pada pemain (gelombang "dunia hidup")
    this.applyWeather(wx, minutes);

    // HUD
    this.state.weather = { id: wx.id, name: wx.name, icon: wx.icon };
    if (this.frame % 6 === 0) this.ui.sync(state, wx);
    if (this.frame % 30 === 0) this.syncKolektorNpc();
    if (this.frame % 12 === 0) {
      this.ui.setHint(this.currentHint());
      this.ui.syncNotes(state.notes);
    }

    // penanda klik
    if (this.markT > 0) {
      this.markT -= dt;
      this.mark.scale.setScalar(1 + (0.55 - this.markT) * 1.2);
      this.mark.material.opacity = Math.max(0, this.markT);
      if (this.markT <= 0) this.mark.visible = false;
    }

    this.updateLabels();
    this.updatePrompt();
    this.updateMiniMap(dt);

    // otomatis simpan saat ganti hari
    const day = state.day;
    if (this.lastDay !== day) {
      this.lastDay = day;
      state.save();
      this.ui.toast(`Hari ${day} dimulai.`, 'ok');
    }
    // pengingat malam
    if (state.hourFloat > 23.4 && !this.nightWarned) {
      this.nightWarned = true;
      this.ui.toast('Sudah lewat tengah malam. Pulang dan tidur.', 'bad');
    }
    if (state.hourFloat < 4) this.nightWarned = false;
  }

  /** Tujuan onboarding "berjalan 25 meter": akumulasi jarak nyata pemain. */
  trackWalk() {
    if (!this.goals || !this.player) return;
    const p = this.player.pos;
    if (!this.lastPos) { this.lastPos = { x: p.x, z: p.z }; return; }
    const d = Math.hypot(p.x - this.lastPos.x, p.z - this.lastPos.z);
    this.lastPos.x = p.x;
    this.lastPos.z = p.z;
    if (d > 2) return;                       // lompatan (pindah ruangan), bukan jalan
    this.walked += d;
    if (this.walked >= 25) this.goals.mark('jalan');
  }

  /**
   * Cuaca menyentuh mekanik: kecepatan jalan, mood, dan energi.
   *
   * Hanya berlaku di luar ruangan (`!inside && !closeUp && !desktop &&
   * !sceneScreen`). Efek mood/energi diterapkan **per jam game** (60 menit
   * paparan), bukan per frame; payung menahan sebagian besar efeknya.
   * Angkanya di `WEATHER_FX` (`data.js`).
   */
  applyWeather(wx, minutes) {
    const state = this.state;
    const fx = WEATHER_FX[wx.id] || WEATHER_FX.cerah;
    const outdoor = !this.inside && !this.closeUp && !this.desktop && !this.sceneScreen;
    const umbrella = state.hasUmbrella();
    const eff = wx.id === 'hujan' && umbrella ? WEATHER_FX.hujanPayung : fx;
    this.player.speedMul = (outdoor ? eff.walk : 1) * (outdoor ? state.motorFactor() : 1);
    // kalau payung baru dibeli (atau cuaca berganti), catatan boleh muncul lagi
    const sig = `${wx.id}|${umbrella}`;
    if (this.wetSig !== sig) {
      this.wetSig = sig;
      this.wetNoted = false;
    }
    if (!outdoor || (eff.mood >= 0 && eff.energy >= 0)) {
      this.wetMinutes = 0;
      this.wetNoted = false;
      return;
    }
    this.wetMinutes = (this.wetMinutes || 0) + minutes;
    if (this.wetMinutes < 60) return;
    this.wetMinutes -= 60;
    if (eff.mood) state.changeStat('mood', eff.mood);
    if (eff.energy) state.changeStat('energy', eff.energy);
    if (!this.wetNoted) {
      this.wetNoted = true;
      if (wx.id === 'hujan') {
        state.pushNote(umbrella
          ? 'Payungmu menahan sebagian hujan, tapi kakimu tetap basah.'
          : 'Kamu kehujanan di jalan. Tidak ada payung di tas.');
      }
    }
  }

  /* --------------------------- kejadian harian --------------------------- */

  /**
   * Layar **kejadian** (`kejadian.js`) untuk kabar hari ini.
   * Efeknya baru dihitung setelah adegan ditutup (`state.applyEvent`).
   */
  async kejadian() {
    const state = this.state;
    const ev = state.eventToday();
    if (!ev) {
      return this.ui.say('Kabar', 'Hari ini tidak ada kabar dari tetangga. Kadang begitu — dan itu bagus.', '📨');
    }
    if (ev.done) {
      return this.ui.say('Kabar', `Kabar “${ev.title}” sudah kamu tangani hari ini. Besok mungkin ada lagi.`, ev.icon || '📨');
    }
    this.player.stop();
    const res = await openKejadian(this, ev);
    this.lastScene = res;                    // untuk debugging & uji jsdom
    if (res.aborted) return this.ui.toast('Kabar itu kamu biarkan. Tidak apa-apa — mungkin besok.', 'bad');
    const r = state.applyEvent(res.choice);
    if (!r.ok) return this.ui.toast(r.msg, 'bad');
    this.ui.toast(r.choice.line.slice(0, 90), 'ok');
    state.checkAchievements();
    this.openKabar();
    return r;
  }

  /** Panel 📨 Kabar: kabar hari ini + riwayat singkat. */
  openKabar() {
    if (this.desktop || this.sceneScreen) return undefined;
    const state = this.state;
    const ev = state.eventToday();
    const log = (state.flags.eventLog || []).slice(0, EVENTS.maxLog);
    const today = ev
      ? `<div class="kabar-today${ev.done ? ' done' : ''}">
           <div class="kabar-head"><span class="kabar-icon">${ev.icon}</span>
             <span class="kabar-title">${ev.title}</span>
             <span class="kabar-badge">${ev.done ? 'selesai' : 'baru'}</span></div>
           <div class="kabar-text">${ev.text}</div>
           ${ev.done
    ? '<div class="dim">Sudah ditangani hari ini.</div>'
    : '<button class="btn primary" id="kabar-go" type="button">Hadapi kabar ini</button>'}
         </div>`
      : '<div class="kabar-today empty">Tidak ada kabar hari ini. Jalanan tenang, warung buka seperti biasa.</div>';
    const rows = log.length
      ? log.map((x) => `
          <div class="kabar-row">
            <span class="kabar-icon">${x.icon || '📨'}</span>
            <span class="kabar-row-title">${x.title}</span>
            <span class="kabar-row-day">Hari ${x.day}</span>
          </div>`).join('')
      : '<div class="dim">Belum ada riwayat.</div>';

    const body = this.ui.panel('Kabar', `
      <div class="panel-money">📨 Kabar warga · peluang muncul ${Math.round(EVENTS.chance * 100)}% per hari
        · ${log.length} tercatat</div>
      ${today}
      <div class="album-head">Riwayat</div>
      <div class="kabar-log">${rows}</div>
      <div class="panel-foot"><span class="dim">Kabar datang saat hari berganti. Bisa juga
        ditemui sebagai hotspot <b>📨 Kabar</b> di kamar, atau dari aplikasi ini di mana pun.</span></div>`);
    const go = body.querySelector('#kabar-go');
    if (go) go.onclick = () => this.kejadian();
    this.pause(true);
    return body;
  }

  currentHint() {
    if (this.closeUp && this.rooms && this.rooms[this.closeUp]) {
      return `Di dalam ${this.rooms[this.closeUp].name} — pilih tindakan, atau Esc/E untuk keluar.`;
    }
    if (this.inside && this.rooms && this.rooms[this.inside]) {
      return `Di dalam ${this.rooms[this.inside].name} — jalan ke kasur/meja, atau ke pintu untuk keluar.`;
    }
    const h = this.state.hourFloat;
    const hint = SCHEDULE_HINTS.find((s) => h >= s.from && h < s.to);
    return hint ? hint.text : 'Waktu bebas.';
  }

  /* --------------------------- prompt interaksi --------------------------- */
  updatePrompt() {
    if (this.modalOpen) { this.ui.hidePrompt(); return; }
    if (this.closeUp) { this.activeHotspot = null; this.activeNpc = null; this.ui.hidePrompt(); return; }
    const npc = this.npcs.near;
    const hs = this.player.nearestHotspot(this.hotspotList());
    this.activeHotspot = hs;
    this.activeNpc = npc;
    if (npc) {
      const hearts = this.state.relationships[npc.id]?.hearts;
      this.ui.prompt('💬', `Bicara dengan ${npc.name}`, 'E');
      return;
    }
    if (hs) {
      const action = (hs.actions && hs.actions[0]) || 'lihat';
      let label = ACTION_LABEL[action] || action.toUpperCase();
      // di meja kerja, tunjukkan sisa tugas hari ini
      if (action === 'kerja') {
        const left = 3 - this.state.jobsDone;
        label = left > 0 ? `Kerja · ${left} tugas sisa` : 'Kerja · tugas beres';
      }
      this.ui.prompt(hs.icon || '✦', `${label} — ${hs.label}`, 'E');
      return;
    }
    if (this.player.target) return this.ui.hidePrompt();
    this.ui.hidePrompt();
  }

  async interact() {
    if (this.closeUp && !this.modalOpen) return this.exitCloseUp();
    if (this.modalOpen) return;
    if (this.ui.isDialogOpen()) { this.ui.closeDialog(); return; }
    if (this.npcs.near) return this.talkToNpc(this.npcs.near);
    const hs = this.activeHotspot || this.player.nearestHotspot(this.hotspotList());
    if (!hs) return;
    const actions = hs.actions && hs.actions.length ? hs.actions : ['lihat'];
    if (actions.length === 1) return this.doAction(hs, actions[0]);
    // pilih aksi
    const idx = await this.ui.dialog({
      name: hs.label,
      sub: 'Pilih tindakan',
      icon: hs.icon || '✦',
      text: `Di sini kamu bisa melakukan beberapa hal.`,
      choices: actions.map((a) => ({ label: ACTION_LABEL[a] || a })).concat([{ label: 'Batal' }]),
    });
    if (idx < 0 || idx >= actions.length) return;
    this.doAction(hs, actions[idx]);
  }

  /* ====================================================================== */
  async talkToNpc(npc) {
    if (npc.id === 'togar') return this.kolektorScene();
    this.player.faceTowards(npc.pos.x, npc.pos.z);
    npc.anim.lookAt(new THREE.Vector3(this.player.pos.x, 1.55, this.player.pos.z), 1);
    if (npc.candidate) return this.talkToCandidate(npc.candidate, npc);
    // warga biasa
    const lines = [
      'Saranjana sekarang makin ramai, ya.',
      'Kerja di kantor itu berat? Katanya lembur terus.',
      'Kalau malam minggu, alun-alun penuh orang.',
      'Harga cabai naik lagi. Semua pada mengeluh.',
      'Kamu masih muda. Jangan lupa menabung.',
    ];
    await this.ui.say(npc.name, pick(lines), '💬', 'Warga Saranjana');
    this.state.changeStat('mood', 1);
  }

  async talkToCandidate(c, npc) {
    const rel = this.state.relationships[c.id];
    rel.met = true;
    const hearts = rel.hearts;
    const heartStr = '❤'.repeat(Math.min(10, hearts)) + '♡'.repeat(Math.max(0, 10 - hearts));
    const greet = pick(c.greet);
    const choices = [{ label: 'Tanya sesuatu', primary: true }];
    if (rel.lastTalk !== this.state.day) choices.push({ label: 'Mengobrol santai (+1 ❤)' });
    const giftables = Object.keys(this.state.inventory).filter((k) => this.state.inventory[k] > 0 && ITEMS[k]?.gift);
    if (giftables.length) choices.push({ label: 'Beri hadiah' });
    if (hearts >= 4 && !this.state.flags.married) choices.push({ label: 'Ajak kencan (Rp60.000)' });
    // lapis 1: jadian dulu
    if (this.state.canCouple(c.id)) {
      choices.push({ label: `Jadian dengannya (❤ ${hearts}/10)` });
    }
    // lapis 2: lamaran — hanya setelah jadian
    const lamarOk = this.state.canPropose(c.id);
    if (lamarOk.ok) choices.push({ label: `Lamar dia (${rupiah(LAMARAN.places[0].cost)})`, primary: true });
    else if (this.state.flags.couple === c.id && hearts >= LAMARAN.needHearts) {
      choices.push({ label: 'Lamar dia (tunggu waktu)' });
    }
    if (this.state.flags.partner === c.id && this.state.flags.engaged) choices.push({ label: 'Bicarakan pernikahan' });
    if (this.state.flags.married && this.state.flags.partner === c.id) choices.push({ label: 'Bicara soal keluarga' });
    choices.push({ label: 'Pamit' });

    const res = await this.ui.dialog({
      name: c.name,
      sub: `${c.role} · ${heartStr}`,
      icon: '💬',
      text: greet,
      choices,
    });
    const labels = choices.map((x) => x.label);
    const chosen = labels[res];
    if (!chosen || chosen === 'Pamit' || res < 0) return;

    if (chosen.startsWith('Tanya')) {
      const topics = c.topics;
      const ti = await this.ui.dialog({
        name: c.name,
        sub: c.role,
        icon: '🗨️',
        text: 'Ia menunggu pertanyaanmu.',
        choices: topics.map((t) => ({ label: t.q })).concat([{ label: 'Sudah, cukup.' }]),
      });
      if (ti >= 0 && ti < topics.length) {
        const r = this.state.talkTo(c.id);
        await this.ui.dialog({
          name: c.name,
          sub: `❤ ${Math.min(10, r.hearts)}/10`,
          icon: '💬',
          text: topics[ti].a,
          choices: [{ label: 'Lanjut' }],
        });
      }
    } else if (chosen.startsWith('Mengobrol')) {
      const r = this.state.talkTo(c.id);
      await this.ui.dialog({
        name: c.name,
        sub: `❤ ${Math.min(10, r.hearts)}/10`,
        icon: '💬',
        text: pick(c.greet),
        choices: [{ label: 'Lanjut' }],
      });
    } else if (chosen === 'Beri hadiah') {
      const gi = await this.ui.dialog({
        name: 'Beri Hadiah',
        sub: 'Pilih dari tasmu',
        icon: '🎁',
        text: 'Apa yang mau kamu berikan?',
        choices: giftables.map((k) => ({ label: `${ITEMS[k].icon} ${ITEMS[k].name} ×${this.state.inventory[k]}` }))
          .concat([{ label: 'Batal' }]),
      });
      const key = giftables[gi];
      if (key) {
        const r = this.state.talkTo(c.id, key);
        if (r && r.ok !== false) this.state.bump('gift');
        await this.ui.dialog({
          name: c.name,
          sub: `❤ ${Math.min(10, r.hearts)}/10`,
          icon: ITEMS[key].icon,
          text: r.giftText || 'Ia menerimanya.',
          choices: [{ label: 'Lanjut' }],
        });
      }
    } else if (chosen.startsWith('Ajak kencan')) {
      await this.doDate(c);
    } else if (chosen.startsWith('Jadian')) {
      await this.jadian(c);
    } else if (chosen.startsWith('Lamar')) {
      await this.lamar(c);
    } else if (chosen.startsWith('Bicarakan pernikahan')) {
      await this.menikah(c);
    } else if (chosen.startsWith('Bicara soal keluarga')) {
      const ci = await this.ui.dialog({
        name: c.name,
        sub: 'Keluarga',
        icon: '👶',
        text: `Kalian sudah punya ${this.state.flags.children} anak. Mau menambah lagi?`,
        choices: [{ label: 'Ya, kalau rezekinya ada (Rp3.000.000)' }, { label: 'Nanti dulu' }],
      });
      if (ci === 0) {
        const r = this.state.haveChild();
        this.ui.toast(r.ok ? `Anak ke-${r.children} lahir.` : r.msg, r.ok ? 'ok' : 'bad');
      }
    }
    this.state.save();
  }

  /**
   * Tempat kencan yang sedang kamu datangi: bangku taman kalau kamu ada di
   * taman, kalau tidak lesehan alun-alun.
   */
  datePlace() {
    const hs = this.activeHotspot || this.player.nearestHotspot(this.hotspotList());
    return hs && hs.place === 'taman' ? 'taman' : 'alun';
  }

  /**
   * Aksi `date` di alun-alun / taman: cari siapa yang kamu kenal dan sedang
   * tidak sibuk, lalu ajak. Butuh ❤ ≥ 4 (atau sudah jadi pasangan) supaya
   * kencan tetap jadi kelanjutan dari mengobrol, bukan jalan pintas.
   */
  async dateAt(hs) {
    const state = this.state;
    const ui = this.ui;
    const place = hs && hs.place === 'taman' ? 'taman' : 'alun';
    const hour = state.hourFloat;
    const known = CANDIDATES.filter((c) => {
      const rel = state.relationships[c.id];
      if (!rel || rel.left) return false;
      if (state.flags.partner === c.id) return true;
      const [a, b] = c.hour;
      const awake = a <= b ? hour >= a && hour <= b : hour >= a || hour <= b;
      return awake && rel.met;
    }).sort((a, b) => state.relationships[b.id].hearts - state.relationships[a.id].hearts);

    if (!known.length) {
      return ui.say(
        place === 'taman' ? 'Taman Kota' : 'Alun-alun',
        'Belum ada yang kamu kenal cukup dekat untuk diajak duduk berdua. Ngobrol dulu dengan warga.',
        '🌙',
      );
    }

    let c = known[0];
    if (known.length > 1) {
      const list = known.slice(0, 4);
      const idx = await ui.dialog({
        name: 'Ajak Kencan',
        sub: place === 'taman' ? 'Bangku Taman Kota' : 'Lesehan Alun-Alun',
        icon: '💗',
        text: 'Siapa yang mau kamu temani malam ini?',
        choices: list
          .map((p) => ({ label: `${p.name} — ${p.role} (❤ ${state.relationships[p.id].hearts})` }))
          .concat([{ label: 'Batal' }]),
      });
      if (idx < 0 || idx >= list.length) return null;
      c = list[idx];
    }

    const rel = state.relationships[c.id];
    if (state.flags.partner !== c.id && rel.hearts < 4) {
      return ui.say(
        c.name,
        'Aku baru kenal kamu. Ngobrol dulu beberapa kali, ya — aku belum nyaman keluar malam begini.',
        '🙂',
      );
    }
    if (state.stats.money < DATE_TALK.price) {
      return ui.toast(`Butuh ${rupiah(DATE_TALK.price)} untuk mengajak kencan.`, 'bad');
    }
    return this.runDate(c, place);
  }

  /**
   * Jalankan adegan kencan (`kencan.js`): bayar di akhir, majukan waktu,
   * lalu serahkan hati & mood ke `state.dateWith()`. Batal = tanpa biaya.
   */
  async runDate(c, place = 'alun') {
    const state = this.state;
    const ui = this.ui;
    this.player.stop();
    const res = await openKencan(this, c, place);
    this.lastScene = res;                    // untuk debugging & uji jsdom
    if (res.aborted) return ui.toast('Kamu pamit lebih dulu. Tidak ada biaya.', 'bad');
    if (!state.spend(DATE_TALK.price)) return ui.toast('Uangmu tidak cukup untuk membayar.', 'bad');
    state.advance(DATE_TALK.minutes);
    const r = state.dateWith(c.id, { heart: res.hearts, mood: res.mood });
    if (!r.ok) return ui.toast(r.msg, 'bad');
    state.bump('date');
    state.pushNote(
      `Kencan dengan ${c.name} di ${place === 'taman' ? 'taman kota' : 'alun-alun'} (${rupiah(DATE_TALK.price)}).`,
    );
    ui.toast(`Kencan dengan ${c.name}: ❤ ${Math.min(10, r.hearts)}/10`, 'ok');
    state.save();
    return null;
  }

  /**
   * Adegan bantu guru (`sekolah.js`): tiga soal di kelas. Reputasi naik
   * `reputationBase + jumlah benar` (2…5); salah tidak menghukum, cuma
   * mengurangi. Pamit di tengah kelas = tanpa waktu dan tanpa efek.
   */
  async bantuGuru(hs = {}) {
    const state = this.state;
    const ui = this.ui;
    this.player.stop();
    const res = await openSekolah(this);
    this.lastScene = res;                    // untuk debugging & uji jsdom
    if (res.aborted) return ui.toast('Kamu pamit lebih dulu. Tidak ada yang berubah.', 'bad');
    const rep = Math.min(SCHOOL.reputationMax, SCHOOL.reputationBase + res.correct);
    state.advance(SCHOOL.minutes);
    state.changeStat('reputation', rep, 'Bantu sekolah');
    state.changeStat('mood', SCHOOL.mood);
    state.changeStat('energy', SCHOOL.energy);
    state.bump('study');
    state.pushNote(`Bantu guru di ${SCHOOL.place} (${res.correct}/${SCHOOL.asks.length} soal, reputasi +${rep}).`);
    ui.toast(`Anak-anak berebut bercerita. Reputasi +${rep}.`, 'ok');
    state.save();
    return null;
  }

  /**
   * Adegan ibadah (`ibadah.js`): tiga tahap diam di dalam masjid. Tidak ada
   * skor — yang dihitung cuma waktu, dan hanya kalau sesinya diselesaikan.
   * Bangkit di tengah jalan = tanpa waktu dan tanpa mood (pola yang sama
   * dengan adegan lain).
   */
  async ibadah(hs = {}) {
    const state = this.state;
    const ui = this.ui;
    this.player.stop();
    const res = await openIbadah(this);
    this.lastScene = res;                    // untuk debugging & uji jsdom
    if (res.aborted) return ui.toast('Kamu bangkit sebelum selesai. Tidak ada yang hilang.', 'bad');
    state.advance(WORSHIP.minutes);
    state.changeStat('mood', WORSHIP.mood, 'Ibadah');
    state.changeStat('health', WORSHIP.health);
    state.bump('worship');
    state.pushNote(`Ibadah di ${WORSHIP.place} (${WORSHIP.minutes} menit).`);
    ui.toast(`Ibadah ${WORSHIP.minutes} menit. Hati terasa lebih lapang.`, 'ok');
    state.save();
    return null;
  }

  /**
   * Adegan santai (`santai.js`): tiga tarikan napas di bangku. Lumayan
   * menaikkan mood walau tanpa uang. Bangkit di tengah jalan = tanpa biaya
   * waktu dan tanpa mood; yang dihitung hanya napas yang sempat selesai.
   */
  async santai(hs = {}) {
    const state = this.state;
    const ui = this.ui;
    const place = REST.places[hs.place] ? hs.place : 'taman';
    this.player.stop();
    const res = await openSantai(this, place);
    this.lastScene = res;                    // untuk debugging & uji jsdom
    if (res.aborted) return ui.toast('Kamu bangkit lebih dulu. Tidak ada yang hilang.', 'bad');
    const mood = REST.moodMin + Math.round((REST.moodMax - REST.moodMin) * Math.max(0, Math.min(1, res.accuracy)));
    state.advance(REST.minutes);
    state.changeStat('mood', mood, 'Santai');
    state.changeStat('energy', REST.energy);
    state.changeStat('health', REST.health);
    state.pushNote(`Santai di ${REST.places[place].name} (${REST.minutes} menit, mood +${mood}).`);
    ui.toast(`Duduk ${REST.minutes} menit di ${REST.places[place].name}. Mood +${mood}.`, 'ok');
    state.save();
    return null;
  }

  /** Data pasangan (nama + rupa) untuk adegan rumah tangga. */
  spouseInfo() {
    const c = CANDIDATES.find((x) => x.id === this.state.flags.partner) || CANDIDATES[0];
    return { name: c.name, lookId: c.look, look: DATE_LOOKS[c.look] || DATE_LOOKS.ama };
  }

  /**
   * Adegan pernikahan (`pernikahan.js`): pilih besarnya pesta + ucapkan janji,
   * lalu `state.marry()` yang menghitung biaya, mood, reputasi, dan kerukunan.
   * Batal di tengah jalan = tanpa biaya dan tanpa waktu (pola adegan lain).
   */
  async menikah(c) {
    const state = this.state;
    const ui = this.ui;
    if (!state.flags.engaged) return ui.say('Pernikahan', 'Kamu belum melamar siapa-siapa.', '💍');
    if (state.flags.married) return ui.say('Pernikahan', 'Kamu sudah menikah. Rumah menunggu.', '🏡');
    this.player.stop();
    const res = await openPernikahan(this, c);
    this.lastScene = res;                    // untuk debugging & uji jsdom
    if (res.aborted) return ui.toast('Acara dibatalkan. Penghulu pulang duluan.', 'bad');
    const r = state.marry({ tier: res.tier, vowOk: res.vowOk });
    if (!r.ok) return ui.toast(r.msg, 'bad');
    state.advance(WEDDING.minutes);
    state.save();
    ui.toast(`${c.name} kini menunggu di rumah. Kerukunan ${Math.round(r.harmony)}.`, 'ok');
    return ui.say('Pernikahan', WEDDING.done, '💐');
  }

  /**
   * Adegan rumah tangga (`rumah.js`): pulang, sambutan pasangan, makan malam,
   * main dengan anak. Efeknya dihitung `state.visitHome()`; tidur di rumah
   * memberi bonus mood kalau kerukunan cukup hangat.
   */
  async pulang() {
    const state = this.state;
    const ui = this.ui;
    if (!state.flags.married) {
      return ui.say('Rumah', 'Belum ada yang menunggu di rumah. Kamar kos masih kosong.', '🏚️');
    }
    this.player.stop();
    const res = await openRumah(this, this.spouseInfo());
    this.lastScene = res;                    // untuk debugging & uji jsdom
    if (res.aborted) return ui.toast('Kamu keluar lagi. Tidak ada yang berubah.', 'bad');
    const r = state.visitHome({ tone: res.tone, eat: res.eat, play: res.play });
    if (!r.ok) return ui.toast(r.msg, 'bad');
    if (res.sleep) {
      state.sleep();
      ui.toast(`Tidur di rumah. Hari ${state.day}, kerukunan ${Math.round(state.flags.harmony)}.`, 'ok');
    } else {
      ui.toast(`Kerukunan ${Math.round(r.harmony)} · mood ${r.mood >= 0 ? '+' : ''}${r.mood}`, 'ok');
    }
    state.save();
    return null;
  }

  /** Kencan dari dialog dengan orangnya (jalur lama, sekarang memakai adegan). */
  async doDate(c) {
    if (this.state.stats.money < DATE_TALK.price) {
      return this.ui.say('Dompet', 'Uangmu tidak cukup untuk kencan.', '👛');
    }
    return this.runDate(c, this.datePlace());
  }

  /* ---------------------- romansa: jadian & lamaran ---------------------- */

  /**
   * Lapis 1: **jadian** (`jadian.js`). Jawaban selalu iya — yang berbeda
   * hanya seberapa hangat kalimatnya dan berapa hati yang tersisa.
   */
  async jadian(c) {
    const state = this.state;
    const ui = this.ui;
    if (!state.canCouple(c.id)) {
      return ui.say('Jadian', 'Belum cukup dekat. Ajak bicara, beri hadiah, atau kencan dulu.', '💗');
    }
    this.player.stop();
    const res = await openJadian(this, c, this.datePlace());
    this.lastScene = res;
    if (res.aborted) return ui.toast('Kamu menunda. Kata-katanya masih di kepala.', 'bad');
    const r = state.becomeCouple(c.id, { way: res.way, wordsOk: res.wordsOk });
    if (!r.ok) return ui.toast(r.msg, 'bad');
    ui.toast(`${c.name} sekarang pacarmu · hati ${r.hearts}/10.`, 'ok');
    state.save();
    return null;
  }

  /**
   * Lapis 2: **lamaran** (`lamaran.js`). Uang, waktu, dan stat dihitung
   * `state.propose()`; penolakan halus (ia minta waktu) bukan kegagalan.
   */
  async lamar(c) {
    const state = this.state;
    const ui = this.ui;
    const can = state.canPropose(c.id);
    if (!can.ok) {
      return ui.dialog({
        name: 'Lamaran', sub: 'Belum saatnya', icon: '💍',
        text: can.msg, choices: [{ label: 'Baiklah' }],
      });
    }
    this.player.stop();
    const res = await openLamaran(this, c);
    this.lastScene = res;
    if (res.aborted) return ui.toast('Cincin kembali ke saku. Tidak ada yang berubah.', 'bad');
    const r = state.propose(c.id, { place: res.place, wordsOk: res.wordsOk });
    if (r.refused) {
      ui.toast(r.msg, 'bad');
      state.save();
      return null;
    }
    if (!r.ok) return ui.toast(r.msg, 'bad');
    ui.toast(`${c.name} menerimamu. Sekarang tinggal pernikahan.`, 'ok');
    state.save();
    return null;
  }

  /** Kirim pesan harian ke pacar (dibuka dari aplikasi Pesan di ponsel). */
  openChat() {
    if (this.desktop || this.sceneScreen) return undefined;
    const state = this.state;
    const id = state.flags.couple;
    const c = CANDIDATES.find((x) => x.id === id);
    if (!c) return this.openPhone();
    const rel = state.relationships[id];
    const can = state.canChat();
    const line = JADIAN.chat.lines[state.day % JADIAN.chat.lines.length];
    const body = this.ui.panel(`Pesan · ${c.name}`, `
      <div class="panel-money">Pacar · <b>${c.name}</b> · ${state.coupleDays} hari bersama</div>
      <div class="chat-heart">${'❤'.repeat(Math.min(10, rel.hearts))}${'♡'.repeat(Math.max(0, 10 - rel.hearts))}</div>
      <div class="chat-line">${line}</div>
      <div class="panel-foot">
        <button class="btn primary" id="btn-chat" ${can ? '' : 'disabled'}>
          ${can ? `Kirim pesan (${JADIAN.chat.minutes} menit, ❤ +${JADIAN.chat.hearts})` : 'Sudah kirim pesan hari ini'}
        </button>
        <span class="dim">Jadian membuka pesan harian. Setelah menikah, kalian tinggal serumah.</span>
      </div>`);
    const btn = body.querySelector('#btn-chat');
    if (btn) {
      btn.onclick = () => {
        const r = state.sendChat();
        this.ui.toast(r.ok ? `Pesan terkirim · hati ${r.hearts}/10` : r.msg, r.ok ? 'ok' : 'bad');
        state.save();
        this.openChat();
      };
    }
    this.pause(true);
    return body;
  }

  /* ------------------------- ulang tahun anak ------------------------- */

  /**
   * Ulang tahun anak: aksi sendiri (bukan catatan jurnal). Hotspot-nya hanya
   * muncul di kamar kos saat ada anak yang jatuh tempo — lihat `hotspotList()`.
   */
  async ulangTahun() {
    const state = this.state;
    const ui = this.ui;
    const due = state.birthdayDue();
    if (!due.length) {
      return ui.say('Ulang tahun', 'Belum ada yang berulang tahun. Anak-anak masih kecil — atau pestanya sudah lewat tahun ini.', '🎂');
    }
    this.player.stop();
    const spouse = this.spouseInfo();
    const res = await openUlangTahun(this, due[0], spouse ? spouse.look : null);
    this.lastScene = res;
    if (res.aborted) return ui.toast('Kue disimpan dulu. Tahun ini masih panjang.', 'bad');
    const r = state.celebrateBirthday(due[0].index, { cake: res.cake, moment: res.moment });
    if (!r.ok) return ui.toast(r.msg, 'bad');
    ui.toast(`${r.name} ulang tahun ke-${r.ageYears} · kerukunan ${Math.round(r.harmony)}`, 'ok');
    state.save();
    return null;
  }

  /* ====================================================================== */
  async doAction(hs, action) {
    const state = this.state;
    const ui = this.ui;
    switch (action) {
      case 'masuk': return this.enterPlace(hs.place);
      case 'keluar': return this.closeUp ? this.exitCloseUp() : this.exitPlace();
      case 'tidur': return this.sleep();
      case 'absen': {
        const r = state.clockIn();
        ui.toast(r.msg, r.ok ? 'ok' : 'bad');
        if (r.ok) {
          state.advance(5);
          if (this.goals) this.goals.mark('absen');
        }
        return;
      }
      case 'kerja': return this.work();
      case 'lembur': return this.overtime();
      case 'lapor': return this.reportToBoss();
      case 'ngopi': {
        if (!state.spend(6000)) return ui.toast('Uang tidak cukup.', 'bad');
        state.changeStat('energy', 12, 'Kopi');
        state.changeStat('mood', 3);
        state.advance(10);
        return;
      }
      case 'makan': return this.eat();
      case 'belanja': return this.openShop();
      case 'belanja_hadiah': return this.openShop(true);
      case 'santai': return this.santai(hs);
      case 'ibadah': return this.ibadah(hs);
      case 'checkup': return this.checkup(hs);
      case 'date': return this.dateAt(hs);
      case 'rumah': return this.pulang();
      case 'ulangtahun': return this.ulangTahun();
      case 'kejadian': return this.kejadian();
      case 'kolektor': return this.kolektorScene();
      case 'pasar_malam': return this.pasarMalam();
      case 'lomba17': return this.lomba17();
      case 'lamar_kerja': return this.lamarKerja();
      case 'bank': return this.openBank();
      case 'bantu_guru': return this.bantuGuru(hs);
      case 'belajar': {
        state.bump('study');
        state.advance(90);
        state.changeStat('energy', -10);
        state.changeStat('reputation', 2, 'Belajar');
        state.career.performance = Math.min(100, state.career.performance + 1.5);
        return ui.toast('Kamu membaca sampai mata perih.', 'ok');
      }
      case 'susun_stok': return this.sideJob('susun');
      case 'sidejob': return this.sideJob('masak');
      case 'mancing': return this.fishing();
      case 'berkebun': return this.sideJob('kebun');
      case 'lihat_kontrakan': return this.openHousing();
      case 'lihat_lahan': {
        return ui.dialog({
          name: 'Lahan Kosong',
          sub: 'Samping warung',
          icon: '🪧',
          text: 'Lahan ini dijual Rp45.000.000. Terlalu jauh dari tabunganmu sekarang, tapi suatu hari…',
          choices: [{ label: 'Catat di buku' }],
        });
      }
      case 'ngobrol_warga': {
        state.advance(15);
        state.changeStat('mood', 3);
        return ui.say('Pak RT', 'Kalau kamu betah di Saranjana, jangan lupa ikut kerja bakti hari Minggu.', '🏡');
      }
      default:
        return ui.say(hs.label, 'Tidak ada yang bisa dilakukan di sini sekarang.', hs.icon || '✦');
    }
  }

  /**
   * Periksa di klinik (murah) atau RS (mahal, pulih lebih banyak).
   * Adegannya di `periksa.js`: tiga pengukuran — suhu, tensi, detak —
   * hasilnya menentukan berapa kesehatan yang pulih.
   */
  async checkup(hs) {
    const state = this.state;
    const ui = this.ui;
    const tierId = hs && hs.place === 'rs' ? 'rs' : 'klinik';
    const tier = CHECKUP.tiers[tierId];
    if (state.stats.money < tier.price) {
      return ui.toast(`Biaya periksa ${rupiah(tier.price)}. Uangmu belum cukup.`, 'bad');
    }
    this.player.stop();
    const res = await openPeriksa(this, tierId);
    this.lastScene = res;                    // untuk debugging & uji jsdom
    if (res.aborted) return ui.toast('Kamu keluar sebelum diperiksa. Tidak ada biaya.', 'bad');
    if (!state.spend(tier.price)) return ui.toast('Uangmu tidak cukup untuk membayar.', 'bad');
    state.changeStat('health', res.gain, 'Periksa');
    state.advance(tier.minutes);
    state.pushNote(`Periksa di ${tier.place}: +${res.gain} sehat (${rupiah(tier.price)}).`);
    ui.toast(`Sehat +${res.gain}. ${rupiah(tier.price)} sudah dibayar.`, 'ok');
    state.save();
  }

  /* ------------------------------ kerja ------------------------------ */

  /**
   * Duduk di meja kerja → layar berganti jadi desktop kantor (desktop.js).
   * Di sana ada papan tugas: 3 tugas/hari (2 pagi, 1 siang) yang masing-masing
   * membuka mini-gim di Word/Excel/PowerPoint. Satu tugas = 2 jam game.
   */
  async work() {
    const state = this.state;
    if (!state.career.clockedIn) {
      return this.ui.say('Meja Kerja', 'Kamu belum absen. Absen dulu di mesin dekat pintu.', '💻');
    }
    if (state.hourFloat < 8 || state.hourFloat > 17.5) {
      return this.ui.say('Meja Kerja', 'Jam kerja 08.00–17.00. Sekarang bukan waktunya.', '🕒');
    }
    if (state.stats.energy < 12) {
      return this.ui.say('Meja Kerja', 'Energimu terlalu rendah. Makan atau istirahat dulu.', '😵');
    }
    state.ensureJobs();
    this.player.stop();
    const res = await openWorkDesktop(this);
    if (!res || !res.tasks) {
      this.ui.toast('Kamu berdiri dari meja tanpa menyelesaikan tugas.', 'bad');
      return;
    }
    this.ui.toast(`Kerja selesai: ${res.tasks} tugas · Rp${Math.round(res.pay).toLocaleString('id-ID')}`, 'ok');
    state.save();
    if (this.pendingPromotion) {
      const next = this.pendingPromotion;
      this.pendingPromotion = null;
      await this.offerPromotion(next);
    }
  }

  /* ==================================================================== */
  /*  Gelombang E: kolektor, PHK, bank, pasar malam, lomba, aksesibilitas  */
  /* ==================================================================== */

  /**
   * Bang Togar menagih. Dipanggil dari hotspot, dari NPC-nya, dan otomatis
   * pagi hari kalau cicilan lewat (`state.kolektorToday()`).
   */
  async kolektorScene() {
    if (this.sceneScreen || this.desktop) return null;
    const state = this.state;
    if (!state.worstDebt()) {
      return this.ui.say(KOLEKTOR.name, 'Dia tidak menemukan namamu di buku catatannya. “Salah orang, Bang.”', KOLEKTOR.icon);
    }
    this.pause(true);
    const r = await openKolektor(this);
    this.pause(false);
    if (r && !r.aborted) {
      this.ui.sync(state);
      if (r.action === 'tempo') this.ui.toast('Dua hari tanpa Bang Togar. Manfaatkan.', '');
    }
    return r;
  }

  /** Surat PHK: dibuka otomatis pagi hari (`severancePending`), atau dari menu karier. */
  async phkScene() {
    if (this.sceneScreen || this.desktop) return null;
    const state = this.state;
    if (!state.flags.severancePending) {
      if (state.flags.fired) {
        return this.ui.say('Pak Zukerbek', 'Kamu sudah tidak bekerja di sini. Lamar lagi lewat kantor kalau mau.', '👔');
      }
      return null;
    }
    this.pause(true);
    const r = await openPhk(this);
    this.pause(false);
    this.ui.sync(state);
    if (r && !r.aborted) this.ui.toast('Kamu sekarang menganggur. Karier bisa dilamar ulang dari ponsel.', 'bad');
    return r;
  }

  /** Pasar malam bulanan (hari ke-25, 17.00–23.00). */
  async pasarMalam() {
    if (this.sceneScreen || this.desktop) return null;
    const state = this.state;
    if (!state.marketOpen()) {
      if (state.marketDay()) return this.ui.say('Penjaga Pasar', 'Pasar malam buka nanti malam, setelah magrib.', '🎪');
      return this.ui.say('Alun-Alun', 'Pasar malam hanya ada satu malam tiap bulan — tanggal 25.', '🎪');
    }
    if (state.marketDone()) return this.ui.say('Penjaga Pasar', 'Kamu sudah keliling tadi. Besok alun-alun kembali sepi.', '🎪');
    this.pause(true);
    const r = await openPasarMalam(this);
    this.pause(false);
    this.ui.sync(state);
    return r;
  }

  /** Lomba 17-an (hari ke-17, 07.00–11.00). */
  async lomba17() {
    if (this.sceneScreen || this.desktop) return null;
    const state = this.state;
    if (!state.lombaOpen()) {
      if (state.lombaDay()) return this.ui.say('Pak RT', 'Lomba mulai jam tujuh pagi. Datang lebih awal, biar dapat barisan depan.', '🇮🇩');
      return this.ui.say('Pak RT', 'Lomba 17-an cuma tanggal 17 tiap bulan. Catat di kalender.', '🇮🇩');
    }
    if (state.lombaDone()) return this.ui.say('Pak RT', 'Lomba hari ini sudah selesai. Terima kasih sudah ikut meramaikan.', '🇮🇩');
    this.pause(true);
    const r = await openLomba17(this);
    this.pause(false);
    this.ui.sync(state);
    return r;
  }

  /** Melamar kerja lagi setelah PHK (butuh jeda + reputasi). */
  async lamarKerja() {
    const state = this.state;
    if (!state.flags.fired) {
      return this.ui.say('HRD', 'Kamu masih tercatat sebagai karyawan di sini.', '👔');
    }
    const c = state.canRehire();
    if (!c.ok) return this.ui.say('HRD', c.msg, '👔');
    const idx = await this.ui.dialog({
      name: 'HRD · PT Saranjana Jaya',
      sub: 'Lamaran kerja',
      icon: '👔',
      text: `“Kami lihat namamu pernah di sini.” Gaji awal masa percobaan 90%, performa direset ke 32. Reputasimu sekarang ${Math.round(state.stats.reputation)}.`,
      choices: [{ label: 'Kirim lamaran', primary: true }, { label: 'Nanti dulu' }],
    });
    if (idx !== 0) return null;
    const r = state.rehire();
    this.ui.toast(r.ok ? r.msg : r.msg, r.ok ? 'ok' : 'bad');
    this.ui.sync(state);
    return r;
  }

  /** Panel acara kota: pasar malam & lomba 17-an + jadwal bulan ini. */
  openAcara() {
    if (this.desktop || this.sceneScreen) return;
    const state = this.state;
    const market = PASAR;
    const lomba = LOMBA;
    const body = this.ui.panel('Acara Kota', `
      <div class="money-grid">
        <div class="money-box"><span>Hari ini</span><b>Hari ${state.day}</b><span>tanggal ${((state.day - 1) % 30) + 1}</span></div>
        <div class="money-box"><span>Pasar malam</span><b>tgl ${market.dayOfMonth}</b><span>${market.hourStart}.00–${market.hourEnd}.00 · karcis ${rupiah(market.ticket)}</span></div>
        <div class="money-box"><span>Lomba 17-an</span><b>tgl ${lomba.dayOfMonth}</b><span>${lomba.hourStart}.00–${lomba.hourEnd}.00 · gratis</span></div>
        <div class="money-box"><span>Stan malam ini</span><b>${market.stalls.length}</b><span>cincin, tambang, kartu</span></div>
      </div>
      <div class="stall-grid" style="margin-top:10px">
        <div class="stall-card">
          <span class="stall-icon">🎪</span>
          <div class="stall-body"><b>Pasar Malam</b>
            <span class="dim">${state.marketOpen() && !state.marketDone() ? 'Buka sekarang — bianglala sudah berputar.' : state.marketDay() ? 'Nanti malam, setelah magrib.' : 'Satu malam tiap bulan di alun-alun.'}</span></div>
          <button class="btn small" data-go="pasar" type="button" ${state.marketOpen() && !state.marketDone() ? '' : 'disabled'}>Datang</button>
        </div>
        <div class="stall-card">
          <span class="stall-icon">🇮🇩</span>
          <div class="stall-body"><b>Lomba 17-an</b>
            <span class="dim">${state.lombaOpen() && !state.lombaDone() ? 'Lapangan sudah ramai — Pak RT pegang pengeras suara.' : state.lombaDay() ? 'Pagi ini, jam 7 sampai 11.' : 'Tanggal 17 tiap bulan di lapangan alun-alun.'}</span></div>
          <button class="btn small" data-go="lomba" type="button" ${state.lombaOpen() && !state.lombaDone() ? '' : 'disabled'}>Ikut</button>
        </div>
        ${state.debtLate() ? `<div class="stall-card">
          <span class="stall-icon">${KOLEKTOR.icon}</span>
          <div class="stall-body"><b>Bang Togar menunggumu</b>
            <span class="dim">Tunggakan ${state.debtLate()} hari. Dia ada di depan kos.</span></div>
          <button class="btn small" data-go="kolektor" type="button">Hadapi</button>
        </div>` : ''}
      </div>
      <div class="panel-foot"><span class="dim">Kabar pasar malam & lomba juga muncul di jurnal pagi, dan hotspot-nya menyala di alun-alun.</span></div>`);
    body.querySelectorAll('[data-go]').forEach((b) => {
      b.onclick = () => {
        this.ui.closePanel();
        this.pause(false);
        if (b.dataset.go === 'pasar') this.pasarMalam();
        else if (b.dataset.go === 'lomba') this.lomba17();
        else this.kolektorScene();
      };
    });
    this.pause(true);
  }

  /** Panel bank: pinjaman, KPR, motor, dan cicilan yang sedang berjalan. */
  openBank() {
    if (this.desktop || this.sceneScreen) return;
    const state = this.state;
    const loan = state.flags.loan;
    const kpr = state.flags.kpr;
    const off = state.kprOffer();
    const body = this.ui.panel('Bank & Cicilan', `
      <div class="money-grid">
        <div class="money-box"><span>Dompet</span><b>${rupiah(state.stats.money)}</b></div>
        <div class="money-box"><span>Pinjaman berjalan</span><b>${loan && loan.paid < loan.total ? rupiah(loan.total - loan.paid) : '—'}</b><span>${loan && loan.paid < loan.total ? `${loan.days} hari, ${rupiah(loan.perDay)}/hari` : 'tidak ada'}</span></div>
        <div class="money-box"><span>KPR</span><b>${kpr && kpr.paid < kpr.total ? rupiah(kpr.total - kpr.paid) : state.flags.houseOwned ? 'lunas' : '—'}</b><span>${kpr && kpr.paid < kpr.total ? `${rupiah(kpr.perDay)}/hari` : `${rupiah(off.dp)} DP`}</span></div>
        <div class="money-box"><span>Motor</span><b>${state.flags.motor ? 'punya' : 'belum'}</b><span>${state.flags.motor ? `bensin ${state.flags.fuelDays} hari` : rupiah(MOTOR.price)}</span></div>
      </div>
      <div class="debt-box" style="margin-top:10px">
        <div><span>Tunggakan</span><b>${state.debtLate() ? `${state.debtLate()} hari` : 'aman'}</b></div>
        <div><span>Dibayar ke Bang Togar</span><b>${rupiah(state.flags.kolektorPaid)}</b></div>
      </div>
      <h3 style="margin:14px 0 6px;font-size:13px">Pinjam uang</h3>
      <div class="stall-grid">
        ${BANK.loans.map((l) => {
          const c = state.canBorrow(l.id);
          const total = Math.round(l.amount * (1 + l.rate));
          return `<div class="stall-card">
            <span class="stall-icon">🏦</span>
            <div class="stall-body"><b>${l.name} · ${rupiah(l.amount)}</b>
              <span class="dim">${l.note}</span>
              <span class="stall-cost">kembali ${rupiah(total)} · ${Math.ceil(total / l.days)}/hari · ${l.days} hari</span></div>
            <button class="btn small" data-loan="${l.id}" type="button" ${c.ok ? '' : 'disabled'}>Pinjam</button>
          </div>`;
        }).join('')}
      </div>
      <h3 style="margin:14px 0 6px;font-size:13px">Rumah & jalan</h3>
      <div class="stall-grid">
        <div class="stall-card">
          <span class="stall-icon">🏡</span>
          <div class="stall-body"><b>KPR Rumah Kecil · ${rupiah(off.price)}</b>
            <span class="dim">DP ${rupiah(off.dp)} (${Math.round(KPR.dpPct * 100)}%), sisa ${rupiah(off.total)} dalam ${off.days} hari.</span>
            <span class="stall-cost">${rupiah(off.perDay)}/hari</span></div>
          <button class="btn small" data-kpr type="button">Ajukan</button>
        </div>
        <div class="stall-card">
          <span class="stall-icon">🛵</span>
          <div class="stall-body"><b>${MOTOR.name} · ${rupiah(MOTOR.price)}</b>
            <span class="dim">Kecepatan ×${MOTOR.speed.toFixed(2)} di kota. Bensin ${rupiah(MOTOR.fuelPerWeek)} tiap ${MOTOR.fuelDays} hari.</span>
            <span class="stall-cost">${state.flags.motor ? `bensin ${state.flags.fuelDays} hari` : 'beli sekali'}</span></div>
          <button class="btn small" data-motor type="button">${state.flags.motor ? 'Isi bensin' : 'Beli'}</button>
        </div>
      </div>
      <div class="panel-foot"><span class="dim">Cicilan dipotong otomatis tiap hari baru. Kalau dompet tidak cukup, Bang Togar datang.</span></div>`);

    body.querySelectorAll('[data-loan]').forEach((b) => {
      b.onclick = () => {
        const r = state.takeLoan(b.dataset.loan);
        this.ui.toast(r.ok ? r.msg : r.msg, r.ok ? 'ok' : 'bad');
        if (r.ok) { this.ui.sync(state); this.openBank(); }
      };
    });
    const kprBtn = body.querySelector('[data-kpr]');
    if (kprBtn) kprBtn.onclick = () => {
      const c = state.canTakeKpr();
      if (!c.ok) return this.ui.toast(c.msg, 'bad');
      const r = state.takeKpr();
      this.ui.toast(r.msg, r.ok ? 'ok' : 'bad');
      this.ui.sync(state);
      this.openBank();
    };
    const motorBtn = body.querySelector('[data-motor]');
    if (motorBtn) motorBtn.onclick = () => {
      const r = state.flags.motor ? state.refuel() : state.buyMotor();
      this.ui.toast(r.msg, r.ok ? 'ok' : 'bad');
      this.ui.sync(state);
      this.openBank();
    };
    this.pause(true);
  }

  /** Panel aksesibilitas (menu & tombol HUD panjang). */
  openA11y() { return openAkses(this); }

  /**
   * Tampilkan/sembunyikan Bang Togar di depan kos.
   * `NPCManager.update()` menghitung sendiri siapa yang bertugas dari `hour`,
   * jadi satu-satunya cara menyembunyikannya adalah jam yang mustahil.
   */
  syncKolektorNpc() {
    if (!this.npcs) return null;
    const npc = this.npcs.npcs.find((n) => n.id === 'togar');
    if (!npc) return null;
    const on = this.state.debtLate() > 0;
    const want = on ? [6.5, 21] : [25, 25];
    const changed = npc.hour[0] !== want[0] || npc.hour[1] !== want[1];
    if (changed) {
      npc.hour = want;
      if (!on) { npc.rig.root.visible = false; npc.visible = false; }
    }
    return npc;
  }

  /**
   * Terapkan hasil satu tugas kantor: upah, energi, performa, lalu majukan
   * waktu 2 jam. Dipanggil dari desktop.js supaya aturan ekonomi tetap di sini.
   */
  applyTask(task, index, quality = 0.6, detail = {}) {
    const state = this.state;
    const q = Math.max(0, Math.min(1, quality));
    const perShift = (state.careerInfo.salary * (state.flags.rehirePct || 1)) / 22;
    const pay = Math.round((perShift / 3) * (0.55 + 0.5 * q));

    state.earn(pay, `Tugas: ${task.title}`);
    state.changeStat('energy', -7);
    state.changeStat('mood', q > 0.7 ? -1 : -2);
    state.career.performance = Math.min(100, state.career.performance + 0.8 + 3.2 * q);
    state.stats.reputation = Math.min(100, state.stats.reputation + 0.3 + 0.9 * q);
    state.finishJob(index, q, pay);

    const allDone = state.jobsAllDone;
    let bonus = 0;
    let promotion = null;
    if (allDone) {
      state.career.shiftsWorked += 1;
      bonus = Math.round(perShift * 0.25);
      state.earn(bonus, 'Rekap harian');
      state.pushNote(`Semua tugas kantor hari ${state.day} selesai.`);
      promotion = state.canPromote();
      if (promotion) this.pendingPromotion = promotion;
    }

    // satu tugas = 2 jam kerja (permintaan desain)
    state.advance(2 * 60);
    state.save();

    return {
      pay: pay + bonus,
      bonus,
      allDone,
      promotion,
      detail,
      note: allDone
        ? (promotion ? 'Zukerbek siap menilai kerjamu.' : 'Bonus rekap harian masuk.')
        : '',
    };
  }

  async offerPromotion(next) {
    const idx = await this.ui.dialog({
      name: 'Zukerbek',
      sub: 'Ruang Manajer',
      icon: '👔',
      text: `"Laporanmu bagus. Mulai bulan depan kamu ${next.title}, gaji ${rupiah(next.salary)}. Jangan mengecewakan saya."`,
      choices: [{ label: 'Terima jabatan', primary: true }, { label: 'Minta waktu' }],
    });
    if (idx === 0) {
      const p = this.state.promote();
      if (p) this.ui.toast(`Naik jabatan: ${p.title}`, 'ok');
    }
  }

  async overtime() {
    const r = this.state.overtime(1);
    this.ui.toast(r.msg, r.ok ? 'ok' : 'bad');
    if (r.ok) this.state.advance(60);
  }

  async reportToBoss() {
    const state = this.state;
    const c = state.canPromote();
    if (c) return this.offerPromotion(c);
    const perf = Math.round(state.career.performance);
    await this.ui.say('Zukerbek',
      `"Performa kamu ${perf}. Untuk naik ke ${CAREER[Math.min(CAREER.length - 1, state.career.level + 1)].title}, saya perlu lihat lebih dari ini."`,
      '👔', 'Ruang Manajer');
  }

  sleep() {
    const state = this.state;
    if (state.hourFloat < 17 && state.hourFloat > 4) {
      this.ui.toast('Belum waktunya tidur. Masih ada hari.', 'bad');
      return;
    }
    state.sleep();
    this.state.save();
    if (this.goals) this.goals.mark('tidur');
    this.ui.toast(`Hari ${state.day}. Bangun dengan energi ${Math.round(state.stats.energy)}.`, 'ok');
    autoMoments(this);
    // ending: hari ke-3600 (CONFIG.totalYears × 360) menutup cerita sekali saja
    if (state.endingDue()) return this.epilog(true);
    return null;
  }

  /* --------------------- buku harian, album, lencana -------------------- */

  /** Panel buku harian (gelombang C). */
  openDiary() { return openHarian(this); }

  /** Panel album foto. */
  openGallery() { return openAlbum(this); }

  /** Panel lencana/pencapaian. */
  openBadges() { return openLencana(this); }

  /* ------------------------------ epilog ------------------------------ */

  /**
   * Adegan **epilog** (gelombang C): dipanggil otomatis setelah tidur saat
   * `state.endingDue()`, atau dari menu kalau ingin membacanya lagi.
   * Pilihan akhir: `lanjut` (tetap main) atau `baru` (hapus simpanan).
   * @param {boolean} force lanjutkan walau belum jatuh tempo (dipakai menu)
   */
  async epilog(force = false) {
    const state = this.state;
    if (this.sceneScreen || this.desktop) return null;
    if (!force && !state.flags.endingSeen) {
      return this.ui.say('Epilog', `Cerita ini belum selesai. Epilog jatuh pada hari ke-${state.storyEndDay}.`, '🌅');
    }
    this.player.stop();
    state.checkAchievements();     // angka lencana di naskah harus yang terbaru
    const res = await openEpilog(this);
    this.lastScene = res;                    // untuk debugging & uji jsdom
    if (res.aborted) return res;
    state.finishStory(res.choice);
    takeMoment(this, 'epilog');
    autoMoments(this);
    state.save();
    if (res.choice === 'baru') {
      GameState.clearSave();
      try {
        if (typeof location !== 'undefined' && location.reload) location.reload();
      } catch (e) { /* jsdom: navigasi tidak diimplementasikan */ }
    } else {
      this.ui.toast('Kamu memilih tinggal. Saranjana masih di sini.', 'ok');
    }
    return res;
  }

  /* ------------------------------ side job ------------------------------ */
  async sideJob(kind) {
    const state = this.state;
    if (state.stats.energy < 15) return this.ui.toast('Energi tidak cukup.', 'bad');
    if (kind === 'masak') {
      this.player.stop();
      const res = await openMasak(this);
      this.lastScene = res;                    // untuk debugging & uji jsdom
      if (res.aborted) return;
      const pay = Math.max(
        KITCHEN.minPay,
        KITCHEN.base + res.dishes * KITCHEN.perDish - res.misses * KITCHEN.missPenalty,
      );
      state.bump('cook');
      state.earn(pay, 'Bantu masak');
      state.advance(KITCHEN.minutes);
      state.changeStat('energy', -KITCHEN.energy);
      state.changeStat('reputation', 1);
      state.changeStat('mood', res.misses === 0 ? 3 : 1);
      this.ui.toast(
        res.misses === 0
          ? `Dapur beres tanpa salah. ${rupiah(pay)}`
          : `Dapur beres. ${rupiah(pay)}`,
        'ok',
      );
      return;
    }
    if (kind === 'susun') {
      this.player.stop();
      const res = await openSusun(this);
      this.lastScene = res;                    // untuk debugging & uji jsdom
      if (res.aborted) return;
      const pay = Math.max(
        STORAGE.minPay,
        STORAGE.base + res.crates * STORAGE.perCrate - res.misses * STORAGE.missPenalty,
      );
      state.earn(pay, 'Susun stok');
      state.advance(STORAGE.minutes);
      state.changeStat('energy', -STORAGE.energy);
      state.career.performance = Math.min(100, state.career.performance + 1);
      state.changeStat('mood', res.misses === 0 ? 2 : 1);
      this.ui.toast(`Stok rapi. ${rupiah(pay)}`, 'ok');
      return;
    }
    // kebun
    this.player.stop();
    const res = await openKebun(this);
    this.lastScene = res;                    // untuk debugging & uji jsdom
    if (res.aborted) return;
    const pay = Math.max(
      FARM.minPay,
      FARM.base + res.harvests * FARM.perHarvest - res.misses * FARM.missPenalty,
    );
    state.earn(pay, 'Berkebun');
    state.advance(FARM.minutes);
    state.changeStat('energy', -FARM.energy);
    state.changeStat('health', 2);
    state.changeStat('mood', res.misses === 0 ? 3 : 1);
    this.ui.toast(`Padi masuk karung. ${rupiah(pay)}`, 'ok');
  }

  /** Adegan memancing: layar sungai/kolam penuh + lembar kail. */
  async fishing() {
    const state = this.state;
    const hs = this.activeHotspot;
    if (state.stats.energy < 8) {
      return this.ui.say('Memancing', 'Tanganmu lemas. Makan atau tidur dulu sebelum mancing.', '🎣');
    }
    const spotId = hs && hs.id === 'taman_pond' ? 'taman' : 'sungai';
    this.player.stop();
    const res = await openFishing(this, spotId);
    this.lastScene = res;                      // untuk debugging & uji jsdom
    if (!res.casts) return;
    if (res.catches.length) {
      state.bump('fish', res.catches.length);
      state.changeStat('mood', 3);
      this.ui.toast(`${res.catches.length} ikan, terjual ${rupiah(res.reward)}.`, 'ok');
    } else {
      this.ui.toast('Belum dapat ikan. Coba lagi nanti.', 'bad');
    }
    state.save();
  }

  /** Dipanggil fishing.js tiap lemparan: 20 menit game + tenaga. */
  fishCast() {
    const state = this.state;
    state.advance(FISH_CAST.minutes);
    state.changeStat('energy', -FISH_CAST.energy);
    state.changeStat('mood', FISH_CAST.mood);
    return state.hourFloat;
  }

  /** Ikan langsung dijual saat terangkat (dipanggil fishing.js). */
  sellFish(fish) {
    this.state.earn(fish.value, `Jual ${fish.name}`);
  }

  /** Adegan makan: piring di depan, geser untuk menyuap, bayar di akhir. */
  async eat() {
    const state = this.state;
    const meal = MEAL_MENU[0];
    this.player.stop();
    const res = await openEating(this, meal);
    this.lastScene = res;
    if (!res.eaten) return;                    // batal sebelum makan
    state.advance(meal.minutes);
    if (res.paid) {
      state.changeStat('energy', meal.energy, meal.name);
      state.changeStat('mood', meal.mood);
      this.ui.toast(`Kenyang. ${rupiah(meal.price)} sudah dibayar.`, 'ok');
    } else {
      state.changeStat('energy', meal.energy);
      state.changeStat('mood', -3);
      state.changeStat('reputation', -2);
      state.pushNote(`${meal.name} di Warung Selly belum dibayar.`);
      this.ui.toast('Makan dulu, bayar belakangan. Selly mencatatmu.', 'bad');
    }
    state.save();
  }

  /** Dipanggil eating.js saat tombol Bayar ditekan. */
  payMeal(meal) {
    if (!this.state.spend(meal.price)) return false;
    this.state.pushNote(`Bayar ${meal.name} ${rupiah(meal.price)} di Warung Selly.`);
    return true;
  }

  /* ------------------------------ toko ------------------------------ */
  async openShop(giftOnly = false) {
    const state = this.state;
    const keys = Object.keys(ITEMS).filter((k) => (giftOnly ? ITEMS[k].gift : true));
    const body = this.ui.panel(giftOnly ? 'Toko Hadiah' : 'Belanja',
      `<div class="panel-money">Uang: <b>${rupiah(state.stats.money)}</b></div>
       <div class="shop-grid"></div>`);
    const grid = body.querySelector('.shop-grid');
    for (const k of keys) {
      const it = ITEMS[k];
      const card = document.createElement('button');
      card.className = 'shop-card';
      card.innerHTML = `<span class="si">${it.icon}</span><span class="sn">${it.name}</span>
        <span class="sp">${rupiah(it.price)}</span><span class="sx">×${state.inventory[k] || 0}</span>`;
      card.onclick = () => {
        const r = state.buy(k, 1);
        if (!r.ok) return this.ui.toast(r.msg, 'bad');
        this.ui.toast(`${it.name} dibeli.`, 'ok');
        this.openShop(giftOnly);
      };
      grid.appendChild(card);
    }
    this.pause(true);
  }

  openInventory() {
    if (this.desktop || this.sceneScreen) return;
    const state = this.state;
    const items = Object.entries(state.inventory).filter(([, q]) => q > 0);
    const body = this.ui.panel('Tas & Barang',
      `<div class="panel-money">Uang: <b>${rupiah(state.stats.money)}</b></div>
       <div class="inv-list">${items.length ? '' : '<div class="dim">Tasmu kosong.</div>'}</div>`);
    const list = body.querySelector('.inv-list');
    for (const [k, q] of items) {
      const it = ITEMS[k];
      if (!it) continue;
      const row = document.createElement('div');
      row.className = 'inv-row' + (it.passive ? ' passive' : '');
      row.innerHTML = `<span class="si">${it.icon}</span><span class="sn">${it.name}`
        + `${it.useHint ? `<span class="inv-hint">${it.useHint}</span>` : ''}</span>`
        + `<span class="sx">×${q}</span>`;
      const canUse = !!it.use || !!(it.energy || it.mood || it.health);
      if (canUse) {
        const b = document.createElement('button');
        b.className = 'btn small';
        b.textContent = it.use ? (it.useLabel || 'Pakai') : 'Pakai';
        if (it.passive) {
          b.disabled = true;               // payung: otomatis, tidak perlu diklik
          b.title = it.useHint || '';
        }
        b.onclick = () => this.useItem(k);
        row.appendChild(b);
      }
      list.appendChild(row);
    }
    this.pause(true);
  }

  /**
   * Pakai satu barang dari tas: buku dibaca, rokok disulut, tanaman ditata,
   * payung cuma keterangan (dipakai otomatis), sisanya `state.consume()`.
   */
  useItem(id) {
    const state = this.state;
    const it = ITEMS[id];
    if (!it) return null;
    let r = null;
    if (it.use === 'baca') r = state.readBook();
    else if (it.use === 'merokok') r = state.smoke();
    else if (it.use === 'tanam') r = state.placePlant();
    else if (it.use === 'payung') {
      this.ui.toast('Payung dipakai otomatis saat kamu di luar dan hujan turun.', 'ok');
      return null;
    } else r = state.consume(id);
    if (!r) return null;
    this.ui.toast(r.ok ? (r.msg || `${it.name}: beres.`) : r.msg, r.ok ? 'ok' : 'bad');
    if (r.ok) {
      state.save();
      this.openInventory();
    }
    return r;
  }

  openRelations() {
    if (this.desktop || this.sceneScreen) return;
    const state = this.state;
    const body = this.ui.panel('Hubungan', '<div class="rel-grid"></div>');
    const grid = body.querySelector('.rel-grid');
    for (const c of CANDIDATES) {
      const r = state.relationships[c.id];
      const isCouple = state.flags.couple === c.id && !state.flags.married;
      const card = document.createElement('div');
      card.className = 'rel-card' + (state.flags.partner === c.id ? ' partner' : '')
        + (isCouple ? ' couple' : '') + (r.left ? ' gone' : '');
      const hearts = Math.min(10, r.hearts);
      card.innerHTML = `
        <div class="rel-name">${c.name}${state.flags.partner === c.id ? ' 💍' : ''}</div>
        <div class="rel-role">${c.role}</div>
        <div class="rel-hearts">${'❤'.repeat(hearts)}${'♡'.repeat(10 - hearts)}</div>
        <div class="rel-note">${r.left ? 'Sudah pindah dari Saranjana.'
    : state.flags.partner === c.id && state.flags.married ? `Suami/istri · menikah hari ke-${state.flags.weddingDay}`
      : state.flags.partner === c.id ? 'Tunangan'
        : isCouple ? `Pacar · ${state.coupleDays} hari`
          : r.met ? `Kencan: ${r.dates}×` : 'Belum kenal.'}</div>`;
      grid.appendChild(card);
    }
    const foot = document.createElement('div');
    foot.className = 'panel-foot';
    foot.innerHTML = `<div class="dim">Temui mereka di tempat kerjanya pada jam kerja. Hadiah yang tepat menambah hati lebih banyak.</div>`;
    body.appendChild(foot);
    this.pause(true);
  }

  openCareer() {
    if (this.desktop || this.sceneScreen) return;
    const state = this.state;
    const info = state.careerInfo;
    const next = CAREER[state.career.level + 1];
    const rows = CAREER.map((c) => `
      <div class="career-row ${c.level === state.career.level ? 'current' : ''}">
        <span class="cl">${c.level}</span>
        <span class="ct">${c.title}</span>
        <span class="cs">${rupiah(c.salary)}</span>
      </div>`).join('');
    const fired = state.flags.fired;
    const body = this.ui.panel('Karier', `
      <div class="panel-money">Jabatan: <b>${fired ? 'Menganggur' : info.title}</b> · ${fired ? 'tidak ada gaji' : rupiah(info.salary * (state.flags.rehirePct || 1)) + '/bulan'}</div>
      ${fired ? `<div class="debt-box">
        <div><span>PHK</span><b>hari ke-${state.flags.firedDay || '—'}</b></div>
        <div><span>Alasan</span><b>${state.flags.firedReason === 'absen' ? 'kehadiran' : 'performa'}</b></div>
        <div><span>Bisa melamar</span><b>${state.canRehire().ok ? 'sekarang' : (state.canRehire().msg || '—')}</b></div>
      </div>` : ''}
      <div class="perf"><div class="perf-label">Performa ${Math.round(state.career.performance)}${next ? ` / ${next.need} untuk naik` : ''}</div>
        <div class="perf-track"><i style="width:${Math.min(100, state.career.performance)}%"></i></div></div>
      <div class="career-list">${rows}</div>
      <div class="dim">Hadir: ${state.career.attendance} hari · Tidak masuk: ${state.career.missed} · Shift: ${state.career.shiftsWorked}</div>
      <div class="panel-foot">
        ${fired ? '<button class="btn primary" id="btn-lamar">Lamar kerja lagi</button>'
          : '<button class="btn" id="btn-ot">Lembur 1 jam (+Rp50.000)</button>'}
      </div>`);
    const ot = body.querySelector('#btn-ot');
    if (ot) ot.onclick = () => { this.overtime(); this.openCareer(); };
    const lamar = body.querySelector('#btn-lamar');
    if (lamar) lamar.onclick = async () => {
      this.ui.closePanel();
      await this.lamarKerja();
      this.openCareer();
    };
    this.pause(true);
  }

  openHousing() {
    if (this.desktop || this.sceneScreen) return;
    const state = this.state;
    const body = this.ui.panel('Tempat Tinggal', `<div class="house-home" hidden></div><div class="house-grid"></div>`);
    const grid = body.querySelector('.house-grid');

    // status rumah tangga (kalau sudah menikah)
    if (state.flags.married) {
      const sp = this.spouseInfo();
      const kids = state.childAges();
      const harmony = Math.round(state.flags.harmony ?? 0);
      const box = body.querySelector('.house-home');
      box.hidden = false;
      box.innerHTML = `
        <div class="house-home-top">
          <div><div class="rel-name">${sp.name}</div>
            <div class="dim">Menikah hari ke-${state.day - (state.flags.weddingDay || state.day)}
              · ${(WEDDING.tiers.find((t) => t.id === state.flags.weddingTier) || WEDDING.tiers[0]).name}</div></div>
          <div class="house-harmony"><span>Kerukunan</span>
            <b>${harmony}</b>
            <div class="house-bar"><i style="width:${Math.max(2, harmony)}%"></i></div></div>
        </div>
        <div class="dim">${kids.length
          ? `Anak: ${kids.map((k) => `${k.label.toLowerCase()} (${k.months} bln)`).join(', ')}`
          : 'Belum ada anak. Bicara soal keluarga dengan pasanganmu.'}</div>
        <button class="btn small" data-home-go type="button">Pulang & makan malam</button>`;
      const go = box.querySelector('[data-home-go]');
      if (go) go.onclick = () => { this.ui.closeOverlay(); this.pulang(); };
    }
    for (const h of HOUSING) {
      const card = document.createElement('div');
      card.className = 'house-card' + (state.flags.home === h.id ? ' current' : '');
      card.innerHTML = `<div class="rel-name">${h.name}</div>
        <div class="rel-role">${rupiah(h.cost)}/bulan</div>
        <div class="dim">${h.note}</div>`;
      if (state.flags.home !== h.id) {
        const b = document.createElement('button');
        b.className = 'btn small';
        b.textContent = 'Pindah (biaya 1 bulan di muka)';
        b.onclick = () => {
          if (!state.spend(h.cost)) return this.ui.toast('Uangmu tidak cukup.', 'bad');
          state.flags.home = h.id;
          state.pushNote(`Pindah ke ${h.name}.`);
          this.ui.toast(`Sekarang tinggal di ${h.name}.`, 'ok');
          this.openHousing();
        };
        card.appendChild(b);
      }
      grid.appendChild(card);
    }
    this.pause(true);
  }


  /* ================================ mini-map ================================ */
  updateMiniMap(dt) {
    if (!this.minimap || !this.minimap.ready) return;
    const list = [];
    if (this.npcs) {
      for (const n of this.npcs.npcs) {
        if (!n.visible) continue;
        list.push({ x: n.pos.x, z: n.pos.z, candidate: !!n.candidate });
      }
    }
    const mapPos = this.mapPos();
    this.minimap.draw(dt, {
      player: { x: mapPos.x, z: mapPos.z, facing: this.player.facing },
      npcs: list,
      vehicles: this.traffic ? this.traffic.points() : [],
      night: !!(this.stage && this.stage.night),
    });
    if (this.frame % 30 === 0 && this.ui.mapCaption) {
      const near = nearestPlace(mapPos);
      this.ui.mapCaption.textContent = `${near.place.icon} ${near.place.name} · ${Math.round(near.dist)} m`;
    }
  }

  /**
   * Jam dinding dalam format HH:MM. Tanpa argumen: jam sekarang; dengan
   * argumen (menit sejak hari pertama): jam pada saat itu — dipakai menu
   * untuk menuliskan kapan autosave terakhir terjadi.
   */
  clockText(minuteOfDay = null) {
    if (minuteOfDay == null) {
      const h = this.state.hour;
      const m = this.state.minute;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
    const t = ((Math.round(minuteOfDay) % 1440) + 1440) % 1440;
    return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  }

  /* ================================== HP ================================== */
  togglePhone() {
    if (this.desktop || this.sceneScreen) return;
    if (this.phoneOpen) {
      this.phoneOpen = false;
      this.ui.closeOverlay();
      return;
    }
    if (this.ui.isOverlayOpen()) return;   // overlay lain (minigame) sedang jalan
    this.openPhone();
  }

  openPhone() {
    const state = this.state;
    const wx = state.weather || { icon: '☀️', name: 'Cerah' };
    const mapAt = this.mapPos();
    const near = nearestPlace(mapAt);
    const battery = Math.max(3, Math.round(state.stats.energy));
    const apps = [
      { id: 'map', icon: '🗺️', label: 'Peta', hint: 'Peta kota & daftar tempat' },
      { id: 'messages', icon: '💬', label: 'Pesan', hint: 'Jurnal harian & kabar warga',
        badge: state.notes.length ? Math.min(9, state.notes.length) : 0 },
      { id: 'inventory', icon: '🎒', label: 'Tas', hint: 'Barang bawaan (I)' },
      { id: 'relations', icon: '💗', label: 'Hubungan', hint: 'Hati warga Saranjana (R)' },
      { id: 'career', icon: '📈', label: 'Karier', hint: 'Jabatan & performa (K)' },
      { id: 'wallet', icon: '💳', label: 'Dompet', hint: 'Uang, gaji, biaya hidup' },
      { id: 'housing', icon: '🏠', label: 'Tinggal', hint: 'Pindah kos/kontrakan/rumah' },
      ...(state.flags.couple && !state.flags.married ? [{
        id: 'chat', icon: '💌', label: 'Pacar',
        hint: state.canChat() ? 'Kirim pesan hari ini' : 'Pesan hari ini terkirim',
        badge: state.canChat() ? 1 : 0,
      }] : []),
      ...(state.flags.married ? [{
        id: 'family', icon: '🏡', label: 'Keluarga',
        hint: `Kerukunan ${Math.round(state.flags.harmony ?? 0)} · pulang ke rumah`,
      }] : []),
      { id: 'diary', icon: '📔', label: 'Harian', hint: diarySummary(state).hint },
      { id: 'album', icon: '📷', label: 'Album', hint: albumSummary(state).hint },
      { id: 'lencana', icon: '🏅', label: 'Lencana',
        hint: `${lencanaSummary(state).got}/${lencanaSummary(state).total} terkumpul` },
      { id: 'acara', icon: '🎪', label: 'Acara',
        hint: (() => {
          const now = state.marketOpen() && !state.marketDone() ? 'Pasar malam buka'
            : state.lombaOpen() && !state.lombaDone() ? 'Lomba 17-an buka'
              : state.marketDay() ? 'Pasar malam nanti malam'
                : state.lombaDay() ? 'Lomba 17-an pagi ini' : 'Tanggal 17 & 25';
          return now;
        })(),
        badge: state.marketOpen() && !state.marketDone() || state.lombaOpen() && !state.lombaDone() ? 1 : 0 },
      { id: 'bank', icon: '🏦', label: 'Bank',
        hint: (() => {
          const late = state.debtLate();
          if (late) return `Tunggakan ${late} hari!`;
          const loan = state.flags.loan;
          return loan && loan.paid < loan.total ? `Sisa ${rupiah(loan.total - loan.paid)}` : 'Pinjam, KPR, motor';
        })(),
        badge: state.debtLate() > 0 ? 1 : 0 },
      { id: 'kabar', icon: '📨', label: 'Kabar',
        hint: (() => { const e = state.eventToday(); return e ? (e.done ? 'Kabar hari ini selesai' : e.title) : 'Belum ada kabar'; })(),
        badge: (() => { const e = state.eventToday(); return e && !e.done ? 1 : 0; })() },
      { id: 'help', icon: '❔', label: 'Bantuan', hint: 'Cara bermain (H)' },
      { id: 'menu', icon: '⚙️', label: 'Menu', hint: 'Simpan, kecepatan waktu, kualitas' },
    ];
    this.phoneOpen = true;
    this.ui.phone({
      time: this.clockText(),
      status: `${wx.icon} ${wx.name} · 🔋${battery}%`,
      greet: `Halo, ${state.careerInfo.title}`,
      sub: `Hari ${state.day} · dekat ${near.place.name} (${Math.round(near.dist)} m)`,
      apps,
      onApp: (id) => {
        this.phoneOpen = false;
        this.phoneApp(id);
      },
      onClose: () => { this.phoneOpen = false; },
    });
  }

  phoneApp(id) {
    switch (id) {
      case 'map': return this.openMap();
      case 'messages': return this.openMessages();
      case 'inventory': return this.openInventory();
      case 'relations': return this.openRelations();
      case 'career': return this.openCareer();
      case 'wallet': return this.openWallet();
      case 'housing': return this.openHousing();
      case 'chat': return this.openChat();
      case 'family': return this.pulang();
      case 'diary': return this.openDiary();
      case 'album': return this.openGallery();
      case 'lencana': return this.openBadges();
      case 'kabar': return this.openKabar();
      case 'acara': return this.openAcara();
      case 'bank': return this.openBank();
      case 'help': return this.openHelp();
      case 'menu': return this.toggleMenu();
      default: return undefined;
    }
  }

  /* ================================= peta ================================= */
  openMap() {
    if (this.desktop || this.sceneScreen) return;
    this.phoneOpen = false;
    const state = this.state;
    const mapAt = this.mapPos();
    const near = nearestPlace(mapAt);
    const body = this.ui.panel('Peta Saranjana', `
      <div class="panel-money">Kamu di dekat <b>${near.place.icon} ${near.place.name}</b> · ${Math.round(near.dist)} m
        · utara selalu di atas</div>
      <div class="map-wrap"><canvas id="map-canvas"></canvas></div>
      <div class="map-side" id="map-side"></div>
      <div class="panel-foot"><span class="dim">Segitiga hijau = kamu. Titik merah = warga,
        titik jingga = kandidat. Kotak gelap = kendaraan di Jalan Utama.</span></div>`);

    const wrap = body.querySelector('.map-wrap');
    const cv = body.querySelector('#map-canvas');
    const W = Math.max(300, Math.min(680, (window.innerWidth || 900) - 120));
    const H = Math.round(W * 0.74);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let ctx = null;
    try { ctx = cv.getContext('2d'); } catch (e) { ctx = null; }
    if (!ctx) {
      if (wrap) wrap.innerHTML = '<div class="dim">Peramban ini tidak bisa menggambar peta (Canvas 2D mati).</div>';
    } else {
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      cv.style.width = W + 'px';
      cv.style.height = H + 'px';
      ctx.scale(dpr, dpr);
      const npcs = this.npcs ? this.npcs.npcs.filter((n) => n.visible)
        .map((n) => ({ x: n.pos.x, z: n.pos.z, candidate: !!n.candidate })) : [];
      drawCityMap(ctx, {
        width: W, height: H,
        scale: fitScale(W, H),
        cx: 0, cz: 0,
        player: { x: mapAt.x, z: mapAt.z, facing: this.player.facing },
        npcs,
        vehicles: this.traffic ? this.traffic.points() : [],
        labels: true,
        theme: this.stage && this.stage.night ? 'night' : 'day',
      });
    }

    // daftar tempat: terdekat lebih dulu
    const side = body.querySelector('#map-side');
    if (side) {
      const rows = PLACES
        .map((p) => ({ p, ...bearing(mapAt, p) }))
        .sort((a, b2) => a.dist - b2.dist)
        .map(({ p, dist, dir }) => `
          <div class="map-row ${p.id === near.place.id ? 'near' : ''}">
            <span class="m-icon">${p.icon}</span>
            <span>${p.name}</span>
            <span class="map-dist">${Math.round(dist)} m</span>
            <span class="map-dir" title="arah mata angin">${dir}</span>
          </div>`).join('');
      side.innerHTML = rows;
    }
    return body;
  }

  /* ================================ pesan ================================ */
  openMessages() {
    if (this.desktop || this.sceneScreen) return;
    this.phoneOpen = false;
    const state = this.state;
    const rows = state.notes.slice(0, 16).map((n) => `
      <div class="chat-row">
        <span class="chat-ava">${n.text.includes('Cuaca') ? '🌤️' : n.text.includes('Gaji') || n.text.includes('gaji') ? '💵' : '📝'}</span>
        <div>
          <div class="chat-bubble">${n.text}</div>
          <div class="chat-meta">Hari ${n.day} · ${String(n.hour ?? 0).padStart(2, '0')}:00</div>
        </div>
      </div>`).join('');
    const wx = state.weather || { icon: '☀️', name: 'Cerah' };
    const mapAt = this.mapPos();
    const near = nearestPlace(mapAt);
    this.ui.panel('Pesan & Jurnal', `
      <div class="panel-money">Cuaca: <b>${wx.icon} ${wx.name}</b> · Sekarang di dekat ${near.place.name}</div>
      <div class="chat">${rows || '<div class="dim">Belum ada pesan. Jalan-jalan dulu, nanti ada kabar.</div>'}</div>
      <div class="panel-foot"><span class="dim">Catatan baru muncul saat kamu kerja, absen, makan, atau cuaca berubah.</span></div>`);
  }

  /* ================================ dompet ================================ */
  openWallet() {
    if (this.desktop || this.sceneScreen) return;
    this.phoneOpen = false;
    const s = this.state;
    const info = s.careerInfo;
    const home = s.homeInfo;
    const body = this.ui.panel('Dompet & Keuangan', `
      <div class="money-grid">
        <div class="money-box"><span>Uang tunai</span><b>${rupiah(s.stats.money)}</b></div>
        <div class="money-box"><span>Gaji</span><b>${rupiah(info.salary)}</b><span>/bulan</span></div>
        <div class="money-box"><span>Biaya hidup</span><b>${rupiah(home.cost)}</b><span>/bulan · ${home.name}</span></div>
        <div class="money-box"><span>Shift selesai</span><b>${s.career.shiftsWorked}</b><span>±Rp${Math.round(info.salary / 22).toLocaleString('id-ID')}/shift</span></div>
        <div class="money-box"><span>Hadir / tidak masuk</span><b>${s.career.attendance} / ${s.career.missed}</b><span>hari</span></div>
        <div class="money-box"><span>Performa</span><b>${Math.round(s.career.performance)}</b><span>untuk naik jabatan</span></div>
      </div>
      ${s.flags.loan && s.flags.loan.paid < s.flags.loan.total ? `<div class="debt-box">
        <div><span>Pinjaman ${s.flags.loan.name}</span><b>${rupiah(s.flags.loan.total - s.flags.loan.paid)}</b></div>
        <div><span>Cicilan</span><b>${rupiah(s.flags.loan.perDay)}/hari${s.flags.loan.late ? ` · telat ${s.flags.loan.late} hari` : ''}</b></div>
      </div>` : ''}
      ${s.flags.kpr && s.flags.kpr.paid < s.flags.kpr.total ? `<div class="debt-box">
        <div><span>KPR rumah</span><b>${rupiah(s.flags.kpr.total - s.flags.kpr.paid)}</b></div>
        <div><span>Cicilan</span><b>${rupiah(s.flags.kpr.perDay)}/hari${s.flags.kpr.late ? ` · telat ${s.flags.kpr.late} hari` : ''}</b></div>
      </div>` : ''}
      <div class="panel-foot">
        <button class="btn" id="btn-bank">🏦 Bank, cicilan & motor</button>
        <span class="dim">Gaji dihitung per shift (1/22 gaji bulanan). Biaya hidup dipotong tiap 30 hari.</span>
      </div>`);
    const bankBtn = body.querySelector('#btn-bank');
    if (bankBtn) bankBtn.onclick = () => this.openBank();
  }

  openHelp() {
    if (this.desktop || this.sceneScreen) return;
    this.ui.panel('Cara Bermain', `
      <div class="help">
        <p><b>Tujuan:</b> bertahan hidup, naik jabatan, dan menemukan seseorang untuk pulang.</p>
        <p><b>Gerak:</b> WASD / panah, atau klik tanah. <b>Shift</b> untuk berlari.</p>
        <p><b>E</b> berinteraksi · <b>P</b> ponsel · <b>M</b> peta · <b>I</b> tas ·
          <b>R</b> hubungan · <b>K</b> karier · <b>H</b> bantuan · <b>Esc</b> menu.</p>
        <p><b>Ponsel</b> (📱) adalah pusat semua fitur: peta, pesan/jurnal, tas,
          hubungan, karier, dompet, tempat tinggal, bantuan, dan menu. Di kiri bawah
          ada mini-map yang mengikuti langkahmu, juga bisa diperbesar lewat <b>M</b>.</p>
        <p>Warga Saranjana lalu-lalang di trotoar, menyeberang di zebra, dan
          kendaraan lewat di Jalan Utama — mereka berhenti kalau kamu menghalangi.</p>
        <p><b>Masuk ke bangunan:</b> berdiri di depan warung, minimarket, pasar,
          klinik, masjid, sekolah, gudang, kontrakan, rumah Pak RT, atau rumah sakit,
          tekan <b>E</b> lalu pilih <b>Masuk</b> — kamera pindah ke tampilan dalam
          ruangan itu (tutup dengan <b>Esc</b>, <b>E</b>, atau ✕). <b>Kos</b> dan
          <b>kantor</b> lebih dari itu: kamu benar-benar masuk — kamar kos punya
          kasur, meja, dan lemari; kantor punya mesin absen, meja kerja, ruang bos,
          dan pantry. Jalan di dalamnya dengan WASD, dekati perabotnya, dan kembali
          lewat pintu.</p>
        <p><b>Rutinitas:</b> absen sebelum 08.00, kerja sampai 17.00, lalu bebas. Tidur di kos untuk memulai hari baru.</p>
        <p><b>Energi habis</b> membuatmu tidak bisa kerja. Mood rendah membuat hati susah naik.</p>
        <p><b>📔 Harian</b> menulis sendiri satu halaman tiap pergantian hari (dari
          jurnalmu, plus ilustrasi cuaca hari itu); kamu boleh menambah satu kalimat.
          <b>📷 Album</b> menerima foto dari tombol 📷 di setiap layar adegan, plus momen
          besar yang dipotret game. <b>🏅 Lencana</b> menyimpan 22 target pendek.</p>
        <p><b>Ending:</b> hari ke-3.600 (sepuluh tahun × 360 hari) menutup cerita dengan
          epilog yang disusun dari pekerjaan, rumah, keluarga, dan kotamu — lalu kamu
          boleh lanjut main atau mulai cerita baru.</p>
        <p>Pasangan hanya satu (monogami). Maksimal tiga anak. Tidak ada pertarungan, tidak ada konten dewasa.</p>
      </div>`);
    this.pause(true);
  }

  toggleMenu() {
    if (this.phoneOpen) {
      this.phoneOpen = false;
      this.ui.closeOverlay();
      return;
    }
    if (this.ui.isPanelOpen()) { this.ui.closePanel(); this.pause(false); return; }
    if (this.ui.isDialogOpen()) { this.ui.closeDialog(); return; }
    const body = this.ui.panel('Menu', `
      <div class="menu-list">
        <div class="menu-row"><span>Kecepatan waktu</span>
          <span class="speed-btns">
            <button class="btn small" data-speed="1">×1</button>
            <button class="btn small" data-speed="2">×2</button>
            <button class="btn small" data-speed="4">×4</button>
          </span>
        </div>
        <button class="btn" id="m-diary">📔 Buku harian · ${diarySummary(this.state).pages} halaman</button>
        <button class="btn" id="m-album">📷 Album · ${albumSummary(this.state).moments}/${albumSummary(this.state).total} momen</button>
        <button class="btn" id="m-lencana">🏅 Lencana · ${lencanaSummary(this.state).got}/${lencanaSummary(this.state).total}</button>
        ${this.state.flags.endingSeen ? '<button class="btn" id="m-epilog">🌅 Baca epilog lagi</button>' : ''}
        <button class="btn" id="m-save">Simpan permainan</button>
        <button class="btn" id="m-load">Muat simpanan</button>
        <button class="btn" id="m-audio">Suara: <span id="m-a">${this.audio.enabled ? 'nyala' : 'mati'}</span></button>
        <button class="btn" id="m-stick">Joystick: <span id="m-j">${this.joystick && this.joystick.visible ? 'nyala' : 'mati'}</span></button>
        <button class="btn" id="m-quality">Kualitas: <span id="m-q">${this.quality || 'tinggi'}</span></button>
        <button class="btn" id="m-a11y">♿ Aksesibilitas · teks ${Math.round((this.state.a11y.text || 1) * 100)}%</button>
        <button class="btn ghost" id="m-reset">Mulai ulang</button>
      </div>
      <div class="dim" style="margin-top:14px">Autosave tiap ${AUTOSAVE.everyDetik} detik dan saat tab ditutup
        · tersimpan ${this.autosaves}× · terakhir ${this.lastAutosave ? this.clockText(this.lastAutosave) : '—'}</div>
      <div class="dim" style="margin-top:8px">Karyawan Life Story · dibuat sepenuhnya dari kode, tanpa aset pihak ketiga.</div>`);
    body.querySelectorAll('[data-speed]').forEach((b) => {
      b.onclick = () => {
        this.timeScale = +b.dataset.speed;
        this.ui.toast(`Kecepatan waktu ×${this.timeScale}`, 'ok');
        body.querySelectorAll('[data-speed]').forEach((x) => x.classList.remove('primary'));
        b.classList.add('primary');
      };
    });
    body.querySelector('#m-diary').onclick = () => this.openDiary();
    body.querySelector('#m-album').onclick = () => this.openGallery();
    body.querySelector('#m-lencana').onclick = () => this.openBadges();
    const epilogBtn = body.querySelector('#m-epilog');
    if (epilogBtn) epilogBtn.onclick = () => this.epilog();
    body.querySelector('#m-save').onclick = () => {
      this.state.save();
      this.ui.toast('Permainan disimpan.', 'ok');
    };
    body.querySelector('#m-load').onclick = () => {
      if (this.state.load()) {
        this.ui.toast('Simpanan dimuat.', 'ok');
        if (this.closeUp) this.exitCloseUp();
        this.player.pos.set(-30, 0, 21.4);
        this.ui.sync(this.state);
      } else this.ui.toast('Tidak ada simpanan.', 'bad');
    };
    body.querySelector('#m-audio').onclick = () => {
      const on = this.audio.toggle();
      body.querySelector('#m-a').textContent = on ? 'nyala' : 'mati';
      this.ui.toast(on ? 'Suara dinyalakan.' : 'Suara dimatikan.', 'ok');
    };
    body.querySelector('#m-stick').onclick = () => {
      if (!this.joystick) return;
      const on = this.joystick.toggle();
      body.querySelector('#m-j').textContent = on ? 'nyala' : 'mati';
      this.ui.toast(on ? 'Joystick sentuh dinyalakan.' : 'Joystick disembunyikan.', 'ok');
    };
    body.querySelector('#m-quality').onclick = () => {
      this.quality = (this.quality || 'tinggi') === 'tinggi' ? 'rendah' : 'tinggi';
      this.stage.setQuality(this.quality === 'tinggi' ? 'high' : 'low');
      body.querySelector('#m-q').textContent = this.quality;
    };
    body.querySelector('#m-a11y').onclick = () => this.openA11y();
    body.querySelector('#m-reset').onclick = () => {
      GameState.clearSave();
      location.reload();
    };
    this.pause(true);
  }

  pause(v) {
    this.paused = v;
    if (!v) this.last = performance.now();
  }

  /**
   * Lingkaran cahaya di tanah bawah lampu jalan (aditif, murah) supaya malam
   * terasa "hidup" — tanpa perlu banyak PointLight.
   */
  buildLampPools() {
    const lights = this.world.nightLights || [];
    if (!lights.length || !this.stage) return;
    const geo = new THREE.CircleGeometry(2.2, 18);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffc98a, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: true,
    });
    const pool = new THREE.Mesh(geo, mat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.03;
    pool.renderOrder = 2;
    for (const l of lights) {
      if (l.x == null) continue;
      const m = pool.clone();
      m.position.set(l.x + 0.44, 0.03, l.z);
      this.world.group.add(m);
      l.pool = m;
    }
    this.lampPoolMat = mat;
  }

  /** Lampu jalan & jendela menyala saat malam / mendung. */
  updateNightLights(hour) {
    const lights = this.world.nightLights || [];
    if (!lights.length) return;
    const night = hour < 6.2 || hour > 18.2;
    const overcast = this.weather && this.weather.sample().sunMul < 0.6;
    const want = night ? 2.6 : overcast ? 0.9 : 0;
    this._lampLevel = this._lampLevel ?? 0;
    this._lampLevel += (want - this._lampLevel) * 0.08;
    if (Math.abs(this._lampLevel - (this._lampApplied || -1)) < 0.02) return;
    this._lampApplied = this._lampLevel;
    for (const l of lights) {
      if (l.material) l.material.emissiveIntensity = this._lampLevel;
      if (l.pool) l.pool.material.opacity = Math.min(0.5, this._lampLevel * 0.17);
    }
  }

  /* ------------------------------ interior ------------------------------ */
  /**
   * Masuk ke sebuah tempat.
   * - kos & kantor punya ruangan sendiri di studio → pemain benar-benar
   *   berjalan di dalamnya (hotspot kasur, meja, mesin absen, … ada di sana).
   * - tempat lain hanya menampilkan ruangan close-up (kota tetap utuh).
   */
  enterPlace(placeId) {
    const room = this.rooms && this.rooms[placeId];
    if (!room) return this.ui.toast('Pintunya terkunci.', 'bad');
    if (room.enterable) return this.enterRoom(placeId);
    return this.enterCloseUp(placeId);
  }

  /* ------------------- ruangan yang bisa dimasuki pemain ------------------- */

  enterRoom(placeId) {
    const room = this.rooms[placeId];
    if (!room || !room.enterable) return this.enterCloseUp(placeId);
    const go = () => {
      this.inside = placeId;
      room.group.visible = true;
      this.setCityVisible(false);
      this.player.rig.root.visible = true;   // pemain ikut masuk ke ruangan
      // pindahkan pemain ke dalam ruangan, dengan tabrakan perabot ruangan itu
      this.player.world = room.world;
      this.player.colliders = room.world.colliders;
      this.player.circles = room.world.circles;
      this.player.ignoreColliders = false;
      this.player.room = room.bounds;
      this.player.pos.set(room.spawn.x, 0, room.spawn.z);
      this.player.stop();
      this.player.facing = Math.PI;
      this.player.rig.root.position.set(room.spawn.x, 0, room.spawn.z);
      this.player.rig.root.rotation.y = Math.PI;
      // kamera masuk ke ruangan
      if (this.stage) {
        const rig = this.stage.camRig;
        rig.yaw = room.camYaw;
        rig.pitch = room.camPitch;
        rig.dist = room.camDist;
        rig.smooth.set(room.spawn.x, 1.1, room.spawn.z);
        rig.target.copy(rig.smooth);
      }
      this.ensureRoomLight();
      if (this.roomLight) {
        this.roomLight.position.set(room.focus.x, 2.55, room.focus.z + 0.6);
        this.roomLight.intensity = 26;
      }
      this.ui.toast(`${room.icon} ${room.name} — kamu masuk.`, 'ok');
      this.ui.setHint(`Di dalam ${room.name} — E untuk berinteraksi, atau pilih Pintu untuk keluar.`);
    };
    if (this.stage) this.ui.fadeThrough(go);
    else go();
  }

  exitPlace() {
    if (!this.inside) return;
    const room = this.rooms[this.inside];
    const back = () => {
      if (room) room.group.visible = false;
      this.setCityVisible(true);
      if (this.roomLight) this.roomLight.intensity = 0;
      this.inside = null;
      // kembalikan tabrakan & posisi pemain ke kota
      this.player.world = this.world;
      this.player.colliders = this.world.colliders;
      this.player.circles = this.world.circles;
      this.player.ignoreColliders = false;
      this.player.room = null;
      const door = room && room.cityDoor ? room.cityDoor : { x: -30, z: 21.9 };
      this.player.pos.set(door.x, 0, door.z);
      this.player.stop();
      this.player.facing = Math.PI;
      this.player.rig.root.position.set(door.x, 0, door.z);
      this.player.rig.root.rotation.y = Math.PI;
      if (this.stage) {
        const rig = this.stage.camRig;
        rig.yaw = (26 * Math.PI) / 180;
        rig.pitch = (33 * Math.PI) / 180;
        rig.dist = 36;
        rig.smooth.set(door.x, 1.1, door.z);
        rig.target.copy(rig.smooth);
      }
    };
    if (this.stage) this.ui.fadeThrough(back);
    else back();
  }

  /** Posisi pemain di peta kota (saat di dalam ruangan: pakai pintunya). */
  mapPos() {
    const room = this.inside && this.rooms && this.rooms[this.inside];
    if (room && room.cityDoor) return room.cityDoor;
    return this.player.pos;
  }

  /** Titik yang diikuti kamera: pemain di kota, ruangan saat di dalam. */
  cameraFocus() {
    if (this.closeUp) return this.closeUpFocus;
    const room = this.inside && this.rooms && this.rooms[this.inside];
    if (room && room.enterable) {
      const f = room.focus;
      const p = this.player.pos;
      // 55% ruangan, 45% pemain → ruangan tetap terbingkai, pemain terlihat
      return { x: f.x + (p.x - f.x) * 0.45, y: 0, z: f.z + (p.z - f.z) * 0.45 };
    }
    return this.player.pos;
  }

  /** Hotspot yang relevan: isi ruangan kalau sedang di dalam, kota kalau di luar. */
  /**
   * Hotspot kota + tambahan musiman: Bang Togar di depan kos, pasar malam &
   * lomba 17-an di alun-alun, loket lamaran di depan kantor. Semuanya
   * dihitung ulang hanya saat kunci berubah (hari + jam + status penting).
   */
  cityHotspots() {
    const st = this.state;
    const key = [
      st.day, Math.floor(st.hourFloat * 2),
      st.debtLate() > 0 ? 1 : 0,
      st.marketOpen() && !st.marketDone() ? 1 : 0,
      st.lombaOpen() && !st.lombaDone() ? 1 : 0,
      st.flags.fired ? 1 : 0,
    ].join('|');
    if (this._cityKey === key) return this._cityList || this.city.hotspots;
    this._cityKey = key;
    const extra = [];
    if (st.debtLate() > 0) {
      extra.push({
        id: 'kos_kolektor', x: -26.8, z: 19.6, radius: 2.2,
        label: 'Bang Togar', icon: KOLEKTOR.icon, actions: ['kolektor'],
      });
    }
    if (st.marketOpen() && !st.marketDone()) {
      extra.push({
        id: 'alun_pasar', place: 'alun', x: 1.4, z: -8.4, radius: 2.6,
        label: 'Pasar Malam', icon: '🎪', actions: ['pasar_malam'],
      });
    }
    if (st.lombaOpen() && !st.lombaDone()) {
      extra.push({
        id: 'alun_lomba', place: 'alun', x: 5.0, z: -8.6, radius: 2.6,
        label: 'Lomba 17-an', icon: '🇮🇩', actions: ['lomba17'],
      });
    }
    if (st.flags.fired) {
      extra.push({
        id: 'kantor_lowongan', place: 'kantor', x: 22.8, z: 0.6, radius: 2.0,
        label: 'Loket Lamaran', icon: '📋', actions: ['lamar_kerja'],
      });
    }
    this._cityList = extra.length ? this.city.hotspots.concat(extra) : this.city.hotspots;
    return this._cityList;
  }

  hotspotList() {
    const room = this.inside && this.rooms && this.rooms[this.inside];
    if (!(room && room.enterable)) return this.cityHotspots();
    // Hotspot dinamis di kamar: ulang tahun anak dan kabar harian. Keduanya
    // hanya muncul saat jatuh tempo, lalu hilang sesudah ditangani.
    const list = room.hotspots;
    if (this.inside !== 'kos') return list;
    const st = this.state;
    const ev = st.eventToday();
    const evKey = ev && !ev.done ? ev.id : '';
    const key = `${st.day}|${st.flags.birthdayDone ? st.flags.birthdayDone.join(',') : ''}|${evKey}`;
    if (this._bdKey === key) return this._bdList || list;
    this._bdKey = key;
    const due = st.birthdayDue();
    let extra = null;
    if (due.length) {
      extra = {
        id: 'kos_ulangtahun', x: 2.15, z: 1.85, radius: 1.35,
        label: `Ulang tahun ${due[0].name}`, icon: '🎂', actions: ['ulangtahun'],
      };
    } else if (ev && !ev.done) {
      extra = {
        id: 'kos_kabar', x: 2.15, z: 1.85, radius: 1.35,
        label: ev.title, icon: '📨', actions: ['kejadian'],
      };
    }
    this._bdList = extra ? list.concat([extra]) : list;
    return this._bdList;
  }

  /* --------------------- tampilan dalam (close-up) --------------------- */

  /** Daftar aksi yang tersedia di sebuah tempat (dari hotspot-nya). */
  placeActions(placeId) {
    const seen = new Set();
    const out = [];
    for (const hs of this.city.hotspots || []) {
      if (hs.place !== placeId) continue;
      for (const a of hs.actions || []) {
        if (a === 'masuk' || a === 'keluar' || seen.has(a)) continue;
        seen.add(a);
        out.push({ action: a, label: ACTION_LABEL[a] || a, icon: hs.icon || '' });
      }
    }
    return out;
  }

  /** Sembunyikan kota (dan penghuninya) saat kamera ada di ruangan studio. */
  setCityVisible(v) {
    if (this.world) this.world.group.visible = v;
    if (this.player) this.player.rig.root.visible = v;
    if (this.npcs && this.npcs.npcs) {
      for (const n of this.npcs.npcs) n.rig.root.visible = v && !!n.visible;
    }
    if (this.traffic && this.traffic.vehicles) {
      for (const t of this.traffic.vehicles) t.group.visible = v;
    }
    const pad = this.scene && this.scene.getObjectByName('interior-studio-floor');
    if (pad) pad.visible = !v;
  }

  /** Masuk ke ruangan "tampilan dalam": kamera pindah ke diorama ruangan. */
  enterCloseUp(placeId) {
    const room = this.rooms && this.rooms[placeId];
    if (!room) return this.ui.toast('Pintunya terkunci.', 'bad');
    if (this.closeUp) this.leaveRoomScene();
    this.player.stop();
    const go = () => {
      this.closeUp = placeId;
      this.closeUpFocus = { x: room.focus.x, y: 0, z: room.focus.z };
      this.closeUpDist = room.camDist;
      room.group.visible = true;
      this.setCityVisible(false);
      if (this.roomLight) {
        this.roomLight.position.set(room.focus.x, 2.5, room.focus.z + 0.8);
        this.roomLight.intensity = 22;
      }
      if (this.stage) {
        const rig = this.stage.camRig;
        rig.smooth.set(room.focus.x, 1.1, room.focus.z);
        rig.target.copy(rig.smooth);
        rig.yaw = room.camYaw;
        rig.pitch = room.camPitch;
        rig.dist = room.camDist;
      }
      this.ui.closeUp({
        icon: room.icon,
        name: room.name,
        sub: room.sub,
        actions: this.placeActions(placeId),
        onAction: (action) => this.doAction({ label: room.name, icon: room.icon, place: placeId }, action),
        onClose: () => this.exitCloseUp(),
      });
      this.ui.toast(`${room.icon} ${room.name} — lihat dari dekat.`, 'ok');
    };
    if (this.stage) {
      this.ui.fadeThrough(go);
    } else {
      go();
    }
  }

  /** Sembunyikan ruangan + matikan lampu ruangan (tanpa memindah kamera). */
  leaveRoomScene() {
    const room = this.rooms && this.closeUp && this.rooms[this.closeUp];
    if (room) room.group.visible = false;
    this.setCityVisible(true);
    if (this.roomLight) this.roomLight.intensity = 0;
    this.closeUp = null;
    this.closeUpFocus = null;
    this.ui.hideCloseUp();
  }

  /** Keluar dari tampilan dalam, kamera kembali ke pemain di kota. */
  exitCloseUp() {
    if (!this.closeUp) return;
    const p = this.player.pos;
    const yaw = (26 * Math.PI) / 180;
    const pitch = (33 * Math.PI) / 180;
    const back = () => {
      this.leaveRoomScene();
      if (!this.stage) return;
      const rig = this.stage.camRig;
      rig.yaw = yaw;
      rig.pitch = pitch;
      rig.dist = 36;
      rig.smooth.set(p.x, 1.1, p.z);
      rig.target.copy(rig.smooth);
    };
    if (this.stage) this.ui.fadeThrough(back);
    else back();
  }

  /** Lampu hangat di dalam ruangan close-up (dibuat sekali). */
  ensureRoomLight() {
    if (this.roomLight || !this.scene) return;
    this.roomLight = new THREE.PointLight(0xffe2b4, 0, 17, 2);
    this.roomLight.position.set(0, 2.5, 0);
    this.scene.add(this.roomLight);
  }

  /* ------------------------------ pembuka ------------------------------ */
  async intro() {
    this.pause(true);
    await this.ui.dialog({
      name: 'Saranjana, 05.40',
      sub: 'Hari pertama kerja',
      icon: '🌅',
      text: `Kamu baru pindah ke Saranjana dengan satu koper dan Rp${CONFIG.startMoney.toLocaleString('id-ID')}.
        Hari ini hari pertama kamu bekerja di <b>PT. Maju Mundur Aman Sentosa</b>.
        Kosmu sempit, tapi atapnya tidak bocor.`,
      choices: [{ label: 'Lihat sekitar', primary: true }],
    });
    await this.ui.dialog({
      name: 'Catatan Kecil',
      sub: 'Yang harus kamu ingat',
      icon: '📓',
      text: `• Absen sebelum <b>08.00</b> di kantor.<br>
        • Gaji pertama dibayar harian: Rp${Math.round(3500000 / 22).toLocaleString('id-ID')} per shift.<br>
        • Temui warga di tempatnya bekerja, ajak bicara, dan jangan lupa makan.<br>
        • Kalau lelah, tidur di kasur kos untuk memulai hari baru.`,
      choices: [{ label: 'Mulai hari', primary: true }],
    });
    await this.runOnboarding();
    this.state.pushNote('Hari pertama kerja di PT. Maju Mundur Aman Sentosa.');
    this.pause(false);
    this.state.save();
  }

  /**
   * Adegan "Hari Pertama" (`onboarding.js`): tiga halaman berisi kontrol dan
   * tiga hal pertama yang harus dicoba. Hanya muncul sekali; melewatinya
   * langsung menandai panduan selesai.
   */
  async runOnboarding() {
    const state = this.state;
    if (state.flags.tutorialDone) return null;
    this.player.stop();
    const res = await openOnboarding(this);
    this.lastScene = res;                    // untuk debugging & uji jsdom
    state.flags.tutorialDone = true;
    if (res.skipped) {
      state.flags.onboard = { jalan: true, absen: true, tidur: true };
      state.flags.onboardHidden = true;
      this.ui.toast('Panduan dilewati. Tekan H kalau butuh bantuan.', 'ok');
    } else {
      this.ui.toast('Selamat datang. Semoga betah di Saranjana.', 'ok');
    }
    if (this.goals) this.goals.render();
    state.save();
    return res;
  }
}

/* ---------------------------------------------------------------------- */
function raf() {
  return new Promise((r) => requestAnimationFrame(() => r()));
}
function isMobile() {
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}
function detectQuality() {
  if (isMobile()) return 'low';
  const mem = navigator.deviceMemory || 8;
  const cores = navigator.hardwareConcurrency || 8;
  // hanya perangkat benar-benar lemah yang memakai jalur tanpa post-process
  return mem <= 2 || cores <= 2 ? 'low' : 'high';
}

/* bootstrap */
if (typeof window !== 'undefined' && !window.__KLS_BOOTED) {
  window.__KLS_BOOTED = true;
  const start = () => {
    const g = new Game();
    g.quality = 'tinggi';
    g.boot().catch((err) => {
      console.error(err);
      const box = document.createElement('div');
      box.className = 'fatal';
      box.innerHTML = `<b>Gagal memuat game.</b><br><code>${String(err && err.message || err)}</code>
        <br><br>Coba muat ulang halaman. Kalau tetap gagal, periksa konsol peramban.`;
      document.body.appendChild(box);
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
}
