# Panduan Pengembangan — Karyawan Life Story

Dokumen ini untuk **mengembangkan** game ini: peta modul, alur data, API yang
stabil, resep menambah isi, dan jebakan yang sudah pernah ditemui. Semua angka
dan nama fungsi di sini diambil langsung dari kode di `src/`, bukan rencana.

- Status terakhir: `main` → branch `arena/423e4de4-karyawan-life-story`
- 27 modul ES, ±13.000 baris, tanpa dependensi runtime (Three.js di-vendor)
- Satu berkas hasil: `dist/karyawan-life-story.html` (±1,7 MB)

Kalau kamu hanya ingin *bermain*, buka `README.md`. Kalau ingin mengubah kode,
mulai dari §3 dan §6.

---

## 1. Prinsip yang tidak boleh dilanggar

| Prinsip | Konsekuensi praktis |
| --- | --- |
| **Semua aset prosedural** | Tidak ada file gambar/model/audio. Tekstur dibuat `textures.js` di atas `<canvas>`, suara dibuat `audio.js` lewat WebAudio. Jangan menambah `fetch()` ke CDN. |
| **Satu berkas bisa dibawa** | `tools/build-single.mjs` menempel semua modul jadi satu HTML. Konsekuensinya: **tidak boleh ada `await` di top-level**, tidak boleh import dinamis, urutan modul harus topologis. |
| **Renderer boleh mati** | Tanpa WebGL, game masuk `showWebglFallback()` tapi HUD tetap hidup. Jangan menaruh logika gameplay di dalam `stage`. |
| **Kamera diorama terkunci** | FOV 29°, pitch 33°, yaw 26°, jarak 36 m. Ini identitas visual game — jangan diubah tanpa alasan kuat. |
| **Waktu berjalan nyata** | 1 detik nyata = 1,5 menit game (×1/×2/×4). Semua efek visual harus fungsi dari `state.hourFloat`, bukan animasi sekali jalan. |
| **Hemat di CPU** | NPC di-cull 30 m, mini-map 12 fps, HUD sync tiap 6 frame. Tambahan fitur harus ikut aturan ini. |

---

## 2. Arsitektur: dari boot sampai frame

```
index.html
  └─ <script type="module" src="./src/game/game.js">
        Game.boot()                        ← src/game/game.js
          1. GameState.load()              ← src/game/state.js
          2. buildCity()                   ← src/world/layout.js
               ├─ WorldContext()           ← src/world/context.js
               ├─ buildTerrain(w)          ← src/world/terrain.js
               ├─ B.<jenisBangunan>(w,…)   ← src/world/buildings.js   (di dalamnya props.js)
               ├─ w.hotspot(...) / w.label(...)
               └─ mergeStaticWorld(w)      ← src/world/mergeStatic.js
          3. createStage({canvas,…})       ← src/core/stage.js
          4. Weather()                     ← src/world/weather.js
          5. Player(world)                 ← src/game/player.js
          6. buildInteriors(scene)         ← src/world/interiors.js
          7. NPCManager(scene, world)      ← src/game/npcs.js
          8. Traffic(scene)                ← src/game/traffic.js
          9. MiniMap(canvas)               ← src/game/minimap.js
         10. bindInput / bindHud / intro()
        Game.loop()  ── requestAnimationFrame ──▶ Game.update(dt)
```

Saat mulai, `boot()` juga menetapkan `window.__KLS = this` — dipakai untuk
debugging di konsol dan untuk uji jsdom (lihat §8).

### 2.1 Urutan satu frame (`Game.update`, ±60 baris)

1. `this.modalOpen` = ada dialog/panel/overlay/ponsel terbuka?
2. Gerak:
   - kalau `this.closeUp` → hanya `player.anim.update()` (kamera di ruangan)
   - kalau `!modalOpen` → `state.advance()`, `player.update()`, `npcs.update()`, `traffic.update()`
   - kalau modal → animasi pemain melambat saja
3. Kamera: `camRig.dist` didekati ke target (36 kota / `INTERIORS[id].camDist` / `closeUpDist`),
   lalu `stage.follow(dt, pos)`.
4. Lingkungan: `weather.update()` → `stage.setEnvironment(hour, wx)` →
   `updateEnvironment(dt)` → `updateRain(dt)` → `updateNightLights(hour)` →
   `traffic.setNight(stage.night)`.
5. HUD: `ui.sync()` tiap 6 frame, `setHint`/`syncNotes` tiap 12 frame.
6. Penanda klik → label dunia → prompt interaksi → mini-map.
7. Ganti hari → `state.save()` + toast; lewat 23.30 → peringatan tidur.

Semua yang butuh "jalan terus tanpa pemain" (cuaca, jam, lalu-lintas) harus
dipasang di langkah 4, bukan di dalam `if (!modalOpen)`.

---

## 3. Peta modul

### Inti (`src/core`)

| Berkas | Isi | Buka kalau… |
| --- | --- | --- |
| `stage.js` (500) | Renderer, kamera diorama (`camRig`), langit shader, hujan, post-process (ACES + tilt-shift + vignette), `setEnvironment/applyEnvironment/updateEnvironment/setQuality/resize/follow/render`. | mengubah warna cahaya, kabut, post-process, kamera |
| `util.js` (107) | `clamp/lerp/damp/makeRng/makeNoise2D/formatRupiah/clockLabel/angleLerp`. | butuh angka acak ber-seed atau tween |

### Dunia (`src/world`)

| Berkas | Isi | Buka kalau… |
| --- | --- | --- |
| `mapData.js` (82) | `MAP` (jalan, trotoar, sungai, alun-alun, taman, kolam, `footprints`), `PLACES` (16 tempat), `STREET_LAMPS`, `NPC_ROUTES`. **Sumber kebenaran tata kota.** | memindah/menambah bangunan, mengubah nama tempat |
| `context.js` (137) | `WorldContext`: `add()`, `block()`, `blockCircle()`, `hotspot()`, `label()`, `isFree()`; menyimpan `colliders`, `circles`, `hotspots`, `labels`, `nightLights`, `waterMaterials`. | menaruh apa pun ke dunia |
| `terrain.js` (594) | Tanah, jalan aspal, trotoar, zebra, sungai + jembatan, sawah bertingkat, alun-alun, taman, `TERRAIN_Y`. | mengubah bentuk kota |
| `buildings.js` (1609) | `house/office/warehouse/kos/warung/pasar/masjid/sekolah/klinik/minimarket/kontrakan/rumahSakit/pendopo/gazebo` + perabot `officeDesk/officeChair/bed/wardrobe/bookshelf/sofa/rug/wallPoster/filingCabinet/waterDispenser`. Semua **solid** (dinding kotak penuh). | mengubah tampilan luar bangunan |
| `props.js` (958) | Pohon (palem, rindang, beringin, pisang), semak, bunga, pot, pagar, lampu jalan, tiang listrik + kabel, bangku, tong sampah, set meja, motor, mobil, angkot, truk, gerobak, krat, karung, drum, tandon, gas, jemuran, papan nama, bendera, los pasar, kucing, ayam, AC, kanopi, batu, halte, detail atap, trim fasad. | menambah benda kota |
| `materials.js` (260) | `M` — pabrik material memoized (`M.wood()`, `M.plasterWarm()`, … ±70 nama), `characterMaterial`, `blobShadowMaterial`, `setNightFactor/setRim`. | butuh material baru |
| `textures.js` (498) | Semua tekstur kanvas: plester, papan, genteng, paving, aspal, rumput, ilalang, batik, kanopi, papan nama, blob bayangan, awan, air, kain, daun. `HEADLESS` untuk Node. | menggambar tekstur |
| `geometry.js` (494) | `roundedBox`, `signPanelGeometry`, `tubePath`, `blobGeometry`, `roofGable/roofHip/roofShed/gableRidgeCap`, `domeGeometry`, `stairsGeometry`, `awningGeometry`, `ringGeometry`, `mergeGeometries`, `weldGeometry`, `StaticBatcher`. | butuh bentuk geometri baru |
| `palette.js` (146) | `PALETTE` (warna karakter & kota), `MOODS` per jam, `moodAt(hour)`, `isNight(hour)`, `hex()`. | mengubah suasana jam |
| `weather.js` (129) | `WEATHER` (cerah/berawan/mendung/hujan), `class Weather` (`update`, `sample`, `force`, `describe`), `weatherById`. | menambah jenis cuaca |
| `mergeStatic.js` (86) | `mergeStaticWorld(w)` → gabungkan semua mesh statis per material jadi batch; `setPartVisible(w, partGroup, visible)`. | performa / cutaway |
| `interiors.js` (≈760) | `INTERIOR_PLACES` (10 ruangan close-up) + `ENTERABLE` (kos & kantor yang benar-benar bisa dimasuki), `THEMES` (10 tema), `shell()`, `buildInteriors(scene)` → `rooms[id]` (`{group, enterable, bounds, colliders, hotspots, world, spawn, cityDoor, camDist, …}`). Studio z ≈ 220 (close-up) dan z ≈ 324 (ruangan yang bisa dimasuki). | mengubah tampilan dalam bangunan |

### Karakter (`src/characters`)

| Berkas | Isi |
| --- | --- |
| `rig.js` (928) | `CHARACTER_PRESETS` (mc, selly, ama, ilma, zukerbek, petani, warga1-3, bara, kanz, pebri, raga, …), `buildCharacter(preset)` → `{ root, skeleton, bones, … }`. Rangka 19 tulang, mesh di-skin. |
| `animator.js` (388) | `class Animator(rig)` — `setState(name, opts)` (idle/walk/run/sit/wave/…), `lookAt(target, weight)`, `update(dt)`, IK kaki (`_solveLeg`), `NPC_ACTIONS`. |

### Permainan (`src/game`)

| Berkas | Isi |
| --- | --- |
| `game.js` (1652) | Kelas `Game`: boot, loop, input, prompt, `doAction()`, karier (`work/applyTask/eat/fishing/payMeal/overtime/reportToBoss`), tidur, side job, mancing, panel-panel (tas, relasi, karier, rumah, pesan, dompet, bantuan), ponsel, peta, menu, `enterPlace/exitPlace` (kos & kantor), `enterCloseUp/exitCloseUp` (10 ruangan), lampu malam, label dunia, gelombang D: `applyWeather/kejadian/openKabar/useItem`. |
| `state.js` (993) | `class GameState`: waktu (`time` dalam menit), `stats` (money/energy/mood/health/reputation), `career`, `flags`, `relationships`, `inventory`, `jobs` (tugas kantor harian), `notes`, `counts` (penghitung lencana); `advance/onNewDay/sleep/spend/earn/changeStat/clockIn/workShift/ensureJobs/job/finishJob/promote/talkTo/dateWith/propose/marry/haveChild/buy/consume/serialize/save/load`, gelombang C: `bump/diaryPage/writeDiary/closeDiaryPage/addPhoto/addShot/hasPhoto/lencanaList/checkAchievements/storyEndDay/endingDue/finishStory/epilogue`, gelombang D: `hasUmbrella/readBook/smoke/placePlant/rollEvent/eventToday/applyEvent`. |
| `data.js` (342) | `CONFIG`, `CAREER` (5 tingkat), `ITEMS` (10), `HOUSING` (3), `CANDIDATES` (10), `DATE_TALK`, `DATE_LOOKS`, `REST`, `WORSHIP`, `SCHOOL`, `WORD_POOL`, `FISH_TABLE`, `COOK_RECIPES`, `SCHEDULE_HINTS`, `WORK_APPS`, `WORK_SLOTS`, `WORK_BREAK`, `WORK_TASK_POOL`, `WORK_TEXTS`, `makeDailyTasks`, `FISH_SPOTS`, `FISH_CAST`, `FISH_BITE`, `MEAL_MENU`, `JADIAN`, `LAMARAN`, `BIRTHDAY`, `DIARY`, `ALBUM`, `LENCANA` (30 lencana + `test(st)`), `EPILOG`, `WEATHER_FX` (efek cuaca per jam), `EVENTS` (12 kejadian harian + `chance/gapDays/maxLog`), gelombang E: `BANK` (3 pinjaman + `lateFee/tempoDays`), `KPR`, `MOTOR`, `KOLEKTOR`, `LAYOFF`, `PASAR`, `LOMBA`, `A11Y`. **Semua penyeimbangan angka ada di sini.** |
| `ui.js` (395) | `class UI`: `setLoading/hideLoading`, `sync`, `setHint`, `syncNotes`, `prompt/hidePrompt`, `toast`, `dialog()` (Promise indeks pilihan), `panel`, `closeUp/hideCloseUp`, `fadeThrough`, `overlay/closeOverlay`, `phone()`. |
| `player.js` (228) | `BODY_RADIUS`, `isBlocked`, `findFreeSpot`, `resolveCircle`, `class Player` (`pos`, `update`, `moveTo`, `stop`, `nearestHotspot`, `room`, `ignoreColliders`, `faceTowards`). |
| `npcs.js` (406) | `class NPCManager`: warga menetap (kandidat + tokoh) dan `WALKERS` lalu-lalang; `add`, `addWalker`, `update`, `findNear`, `isOnDuty`, `dispose`. |
| `traffic.js` (116) | `class Traffic`: 6 kendaraan di dua lajur (z 3,6 / 6,3), mengerem bila pemain < 4,5 m, `setNight`. |
| `minimap.js` (395) | `PLOT`, `drawCityMap(ctx, opts)`, `fitScale`, `bearing`, `nearestPlace`, `class MiniMap`. Dipakai HUD **dan** panel peta. |
| `minigames.js` (352) | `susunKata`, `mancing`, `masak`, `workTyping` — semuanya `Promise<{done, score, reward, aborted, …}>`. (`workTyping` tidak lagi dipakai `work()`; `masak` juga tidak lagi dipakai sejak dapur jadi adegan penuh di `masak.js` — keduanya masih tersedia sebagai cadangan.) |
| `sceneShell.js` (7300) | Kerangka layar adegan: `openScene(ui, {icon,title,place,tone,clock,hint,feet})` → `{root, body, paint(), shot(), takeShot(), start(), setClock, toast, onCleanup, close}` — tombol 📷 di kepala layar memotret latar yang sedang tampil. Pelukis latar kartun prosedural: `paintWaterScene`, `paintWarungScene`, `paintDeskScene`, `paintKitchenScene`, `paintStorageScene`, `paintFarmScene`, `paintClinicScene`, `paintDateScene`, `paintRestScene`, `paintMosqueScene`, `paintClassroomScene`, `paintWeddingScene`, `paintHomeScene`, `paintOnboardingScene`, `paintLamaranScene`, `paintBirthdayScene`, `paintDiaryScene`, `paintEndingScene` (lihat §6.6c). |
| `fishing.js` (301) | `openFishing(game, 'sungai'\|'taman')`: adegan memancing — lembar kail, lempar, tanda ❗, jendela angkat 1,15 dtk, ikan lepas/terkejut, 20 menit per lemparan lewat `game.fishCast()`. |
| `kencan.js` (≈250) | `openKencan(game, c, 'alun'\|'taman')`: adegan **Kencan** — tiga giliran, tiap giliran tiga cara menjawab (nada `hangat`/`ringan`/`serius`). Nada `best` kandidat = ❤ +2/mood +4, nada `avoid` = 0. Mengembalikan `{hearts, mood, good, aborted}` (sudah termasuk `baseHeart`/`baseMood`); uang/waktu di `game.runDate()` (`DATE_TALK` di `data.js`). |
| `santai.js` (≈265) | `openSantai(game, 'alun'\|'taman'\|'sawah')`: adegan **Santai** — tiga tarikan napas; lingkaran mengembang `REST.inhale` ms lalu mengempis `REST.exhale` ms, pemain menahan tombol lalu melepas; skor = `1 - |lepas - puncak| / REST.grace` (lepas sendiri setelah `REST.timeout` = 0,1). Mengembalikan `{accuracy, breaths, aborted}`; waktu/mood/energi di `game.santai()` (`REST` di `data.js`). |
| `ibadah.js` (≈275) | `openIbadah(game)`: adegan **Ibadah** di masjid — tiga tahap diam; tahan tombol/Spasi sampai lingkaran terisi (`WORSHIP.holds` ms per tahap), lepas dan lingkarannya menyusut `WORSHIP.drain`/dtk (bukan hukuman). Pendar lampu di kanvas (`paintMosqueScene(..., { glow })`) ikut terisi. Mengembalikan `{calm, seconds, rounds, aborted}`; waktu/mood/kesehatan di `game.ibadah()` (`WORSHIP` di `data.js`). |
| `sekolah.js` (≈250) | `openSekolah(game)`: adegan **Bantu Guru** di kelas — tiga soal pilihan (dua ejaan, satu hitung) dari `SCHOOL.asks`, diklik atau lewat tombol 1/2/3 & A/B/C. Salah tidak menghukum, hanya tidak menambah `correct`. Mengembalikan `{correct, rounds, aborted}`; reputasi `reputationBase + correct` (2…5), waktu & mood di `game.bantuGuru()` (`SCHOOL` di `data.js`). |
| `periksa.js` (≈400) | `openPeriksa(game, 'klinik'\|'rs')`: adegan **Periksa** — tiga pengukuran: dial suhu (jarum menyapu `sweep` ms, tekan di pita `target`), dial tensi (lebih cepat & lebih sempit), lalu ritme tiga denyut jantung (`beatEvery`, jendela `window`, denyut pertama baru datang setelah `lead`). Mengembalikan `{accuracy, gain, readings, aborted}`; uang/waktu/kesehatan di `game.checkup()` (`CHECKUP` di `data.js`). |
| `kebun.js` (≈300) | `openKebun(game)`: adegan **Berkebun** di sawah — tiga petak, 3× siram lalu panen; hama muncul tiap 1,4–2,6 dtk dan hidup 2,4 dtk (kalau lolos: satu tingkat pertumbuhan hilang + satu kesalahan). Mengembalikan `{harvests, misses, aborted}`; upah di `game.sideJob('kebun')` (`FARM` di `data.js`). |
| `susun.js` (≈330) | `openSusun(game)`: adegan **Susun Stok** di gudang — 3 krat, label diisi dengan menekan huruf (klik atau keyboard), salah huruf memotong 1,5 dtk, waktu habis = krat berantakan. Mengembalikan `{crates, misses, aborted}`; upah di `game.sideJob('susun')` (`STORAGE` di `data.js`). |
| `masak.js` (≈300) | `openMasak(game)`: adegan **Bantu Masak** di dapur warung — Selly menyebut 4 bahan (nyala ±0,62 dtk), pemain mengulanginya; 3 pesanan per sesi; mengembalikan `{dishes, misses, aborted}`. Aturan uang/waktu tetap di `game.sideJob('masak')` (`KITCHEN` di `data.js`). |
| `eating.js` (237) | `openEating(game, meal)`: adegan makan — piring 8 suapan, geser untuk menyuap, animasi + remah, tombol Bayar lewat `game.payMeal()`, opsi "akui ke Selly" kalau uang kurang. |
| `harian.js` (149) | `openHarian(game)` + `diarySummary()`: panel **buku harian** — daftar 60 halaman terakhir di kiri, halaman terpilih di kanan dengan ilustrasi `paintDiaryScene()` (cuaca hari itu), baris jurnal, dan satu kalimat tangan (`state.writeDiary`). |
| `album.js` (268) | `paintShot()`, `takeMoment(game, id)`, `autoMoments(game)`, `openAlbum(game)`: **album foto** — sembilan momen wajib dilukis ulang dari pelukis adegan (`MOMENT_RECIPES`), plus 8 jepretan manual dari tombol 📷. Semua jalur gagal lembut tanpa Canvas 2D. |
| `lencana.js` (50) | `openLencana(game)` + `lencanaSummary()`: panel 30 **lencana** (dapat = berwarna, belum = petunjuk abu-abu) dengan bilah progres. |
| `epilog.js` (190) | `openEpilog(game)` → `{choice:'lanjut'|'baru', aborted}`: **ending 10 tahun** — `openScene` bertema senja + `paintEndingScene()`, empat bab dibuka satu per satu, lalu *lanjut main* / *mulai cerita baru* (konfirmasi dua kali). Probe `s.epilogProbe()`. |
| `kejadian.js` (≈300) | `openKejadian(game, ev)` → `{choice, aborted}`: **layar kejadian harian** — `openScene` dengan `painter: ev.painter` (meminjam pelukis yang sudah ada), kartu `.ev-card` berisi judul/tempat/teks dan 2–3 pilihan (klik, tombol **1–3**, Spasi/Enter), lalu kartu hasil `.ev-result` + `[data-finish]`. Probe `s.eventProbe()`. Efek & riwayat tetap di `state.applyEvent()`. |
| `debt.js` (≈300) | `openKolektor(game)` → `{choice, paid, aborted}` + `debtBox(st)` + `openBank(game)`: **layar Bang Togar** (`openScene` + `paintKolektorScene`, kartu `.ev-card` berisi pokok/cicilan/denda dan tiga pilihan bayar/tempo/diam) dan panel **Bank & Cicilan** (tiga pinjaman, KPR, motor, status cicilan). Aturan uang tetap di `state.settleKolektor()`. Probe `s.debtProbe()`. |
| `phk.js` (≈250) | `openPhk(game)` → `{choice, severance, aborted}`: layar **Kontrak Diputus** (`paintPhkScene`) dengan tiga pilihan; efek uang/reputasi di `state.applyLayoff()`. Probe `s.phkProbe()`. |
| `pasarmalam.js` (≈420) | `openPasarMalam(game)` → `{spent, stalls, aborted}`: **pasar malam** bulanan (`paintMarketScene`) — karcis, tiga stan, dan tiga mini-gim (`cincin`, `tambang`, `kartu`). Hadiah dihitung `state.playMarket(id, score)`. Probe `s.pasarProbe()` (+ `startStall`, `finish`). |
| `lomba17.js` (≈430) | `openLomba(game)` → `{games, best, aborted}`: **lomba 17-an** (`paintLombaScene`) — karung, pinang, kerupuk; skor → juara 1/2/3 lewat `state.playLomba(id, score)`. Probe `s.lombaProbe()` (+ `startGame`, `finish`, `miniProbe`). |
| `akses.js` (≈120) | `applyA11y(st)`, `systemMotionPref()`, `openAkses(game)`, `wireAria(ui)`: panel **♿ Aksesibilitas** (kontras, kurangi gerak, tombol besar, skala UI 1,0–1,3) + `role`/`aria-live` pada HUD, panel, dialog, overlay. |
| `desktop.js` (≈830) | `class WorkDesktop` + `openWorkDesktop(game)`: layar komputer di meja kerja — papan tugas (`showBoard`), Wot (`startWord`), Ecel (`startExcel`), Poin (`startPowerpoint`), `finishTask → game.applyTask()`. Juga `slideImage()` untuk gambar slide puzzle, dan `paintRoom()`/`startRoom()` yang melukis latar meja (`paintDeskScene`) di kanvas `.desk-room`. |

### Alat (`tools/`)

| Berkas | Fungsi |
| --- | --- |
| `build-single.mjs` (156) | Bundler mini: tulis ulang `import/export` jadi tabel `__mods`, urut topologis, tempel ke `index.html` → `dist/karyawan-life-story.html`. |
| `check.mjs` (102) | 1) semua import relatif valid, 2) semua modul bisa dimuat di Node, 3) logika `GameState` (absen/kerja/belanja/hadiah/tidur) jalan, 4) bundel valid secara sintaks. |
| `preview.mjs` (738) | Renderer CPU + penulis PNG: `--scene=city\|game\|char\|interior`. Satu-satunya cara memeriksa gambar tanpa GPU. |

---

## 4. Alur data penting

### 4.1 `buildCity()` → dunia

```js
const { world, buildings, hotspots, labels, stats } = buildCity();
```

- `world` (`WorldContext`) = `group` (Three.Group berisi **semua** mesh statis
  sebelum digabung), `colliders[]`, `circles[]`, `hotspots[]`, `labels[]`,
  `nightLights[]`, `waterMaterials[]`, `npcSpots{}`.
- `buildings` = peta `id → { group, parts }`. **`parts` bukan Object3D** —
  jangan pakai `.children.find()`. Untuk menyembunyikan bagian pakai
  `setPartVisible(world, parts.roof, false)`.
- `hotspots` = `{ id, place, x, z, radius, label, icon, actions[], inside? }`.
- Setelah `mergeStaticWorld(w)`, mesh asli **dihapus** dan diganti batch per
  material. Karena itu jangan menyimpan referensi `Mesh` dari tahap build.

### 4.2 Tabrakan

Tiga sumber, semuanya di `WorldContext`:

| Sumber | Dipakai oleh |
| --- | --- |
| `w.block(x, z, w, d)` | dinding, pagar, badan bangunan |
| `w.blockCircle(x, z, r)` | pohon, tiang, tong |
| `player.room` / `ignoreColliders` | saat kamera masuk kos/kantor |

`player.js` memakai AABB longgar + dorong lingkaran (`resolveCircle`), radius
badan 0,4 m. NPC memakai fungsi yang sama (`findFreeSpot`, `isBlocked`) dengan
radius 0,38 m — jadi menambah tabrakan otomatis berlaku untuk pemain **dan**
warga.

### 4.3 Status permainan

`GameState` satu-satunya pemilik kebenaran (uang, energi, jam, relasi).
`ui.sync(state, weather)` hanya membaca. Efek samping (toast, catatan) dibuat di
`game.js`, bukan di `state.js`, kecuali `notes` lewat `pushNote()`.

Simpanan: `localStorage['karyawan-life-story.save.v2']`, `serialize()` menyimpan `time, stats,
career, flags, relationships, inventory, notes`. Menambah field persisten =
tambah di `serialize()` **dan** `load()`, lalu naikkan `v` (sekarang 2).

---

## 5. API ringkas yang paling sering dipakai

```js
// dunia
w.add(geo, mat, { x, y, z, rx, ry, rz, cast, receive, parent, name })
w.block(x, z, w, d)            // tabrakan kotak
w.blockCircle(x, z, r)         // tabrakan lingkaran
w.hotspot({ id, place, x, z, radius, label, icon, actions: ['masuk'], inside })
w.label(text, x, z, y = 3.4, kindClass = '')
w.isFree(x, z, pad = 0.5)      // sebelum menaruh prop

// material & geometri
M.wood() / M.plasterWarm() / M.accent() / …   // memoized, jangan new Material manual
roundedBox(w, h, d, radius = 0.06, seg = 3)
roofGable(w, d, h) · roofHip(w, d, h) · domeGeometry(r, h) · tubePath(points, radii)

// pemain
player.pos.set(x, 0, z) · player.moveTo(x, z) · player.stop()
player.nearestHotspot(world.hotspots, 3.2) → hotspot | null
player.update(dt, { up, down, left, right, run })

// warga
npcs.update(dt, playerPos, hourFloat, paused)
npcs.near  // NPC terdekat atau null
npcs.add(id, presetName, { x, z, place, hour: [dari, sampai], name, wander, candidate })
npcs.addWalker({ id, preset, name, hour, speed, route: [{x,z}, …], from: 0.4, loop: true, back: false })

// UI
await ui.dialog({ name, sub, icon, text, choices: [{ label, primary }] }) → indeks | -1
const body = ui.panel(title, html)     // kembalikan elemen isi untuk onclick
ui.overlay(html) › ui.closeOverlay()   // minigame
ui.closeUp({ icon, name, sub, actions, onAction, onClose })
ui.fadeThrough(() => { /* pindah kamera */ })  // kedip 140 ms

// state
state.advance(menit) · state.spend(n) · state.earn(n, alasan) · state.changeStat('energy', -10)
state.pushNote('…') · state.save() · GameState.hasSave() · GameState.clearSave()

// stage
stage.setEnvironment(hour, weatherSample) · stage.updateEnvironment(dt) · stage.updateRain(dt)
stage.follow(dt, pos) · stage.render(dt) · stage.setQuality('low' | 'high') · stage.resize()
stage.camRig = { yaw, pitch, dist, target, smooth }   // ubah untuk kamera khusus
```

---

## 6. Resep pengembangan

### 6.1 Menambah bangunan + tempat baru

1. **`src/world/mapData.js`** — tambah tapak di `MAP.footprints` dan entri di
   `PLACES` (`id, name, x, z, kind, icon, y` untuk tinggi label).
2. **`src/world/buildings.js`** — tulis `export function lapak(w, opts)`.
   Ikuti pola bangunan lain: hitung `cw/cd`, `w.block(x, z, cw + 0.6, cd + 0.6)`,
   badan dari `roundedBox`, atap dari `roofGable/roofShed`, papan nama dari
   `signboard(w, …)`. Kembalikan `{ group, parts: {}, center }`.
3. **`src/world/layout.js`** — panggil `buildings.lapak = B.lapak(w, { x, z })`
   di dalam `buildCity()`. `w.label()` sudah otomatis dari `PLACES`.
4. **`src/game/minimap.js`** — kalau bentuknya khusus (bukan persegi biasa),
   tambah blok gambar di `drawCityMap()`; kalau persegi, tambahkan ke
   `MAP` dan ia ikut tergambar.
5. **Hotspot** di `layout.js`:
   `H({ id:'lapak_main', place:'lapak', x:…, z:…, radius:2.4, label:'Lapak', icon:'🏪', actions:['masuk','belanja'] })`.
6. **Aksi** (`masuk`, `belanja`, …) tidak perlu ditambah kalau sudah ada di
   `doAction()`; kalau baru, lihat 6.2.
7. `node tools/build-single.mjs && node tools/check.mjs`, lalu cek gambar:
   `node tools/preview.mjs --scene=city --tx=… --tz=… --dist=24`.

> Tabrakan, label dunia, pin peta, dan deteksi "tempat terdekat" semuanya ikut
> otomatis begitu `PLACES` + `footprints` + `w.block()` benar.

### 6.2 Menambah aksi interaksi

```js
// src/game/game.js — di dalam switch (action) pada doAction()
case 'cuci_motor': {
  if (!state.spend(8000)) return ui.toast('Uang tidak cukup.', 'bad');
  state.advance(20);
  state.changeStat('mood', 4);
  return ui.toast('Motor kinclong.', 'ok');
}
```

Lalu tambahkan label tombolnya di `ACTION_LABEL` (file yang sama, bagian atas):

```js
const ACTION_LABEL = { …, cuci_motor: 'Cuci Motor' };
```

Baru pasang di hotspot: `actions: ['cuci_motor']`. Kalau hotspot punya >1 aksi,
`interact()` otomatis menampilkan dialog pilihan; kalau 1 aksi, langsung jalan.
Aksi `masuk`/`keluar` sengaja tidak pernah muncul di bilah ruangan close-up.

### 6.3 Menambah warga

**Warga menetap** (kandidat / tokoh) — `src/game/npcs.js`:

```js
const extra = [
  { id: 'juru', preset: 'warga2', name: 'Pak Juru', place: 'sungai', hour: [6, 18], wander: 2.5 },
];
```

`preset` harus ada di `CHARACTER_PRESETS` (`rig.js`). Untuk kandidat romantis,
tambah objek di `CANDIDATES` (`data.js`) — NPC-nya dibuat otomatis dari daftar
itu, termasuk jam kerja, likes/dislikes, sapaan, dan topik.

**Warga lalu-lalang** — array `WALKERS`:

```js
{ id: 'tono', preset: 'warga1', name: 'Tono', hour: [6, 20], speed: 1.2,
  route: [{ x: -34, z: -0.6 }, { x: 34, z: -0.6 }], from: 0.55 }
```

Aturan rute (sudah diverifikasi bebas halangan):
trotoar utara `z ≈ -0,6 / -0,9`, trotoar selatan `z ≈ 9,6`, depan pasar
`x -34..-24 @ z -0,5`, pematang sawah `x 2..30 @ z -21,5`, taman
`x 16..31 @ z 17,5`, alun-alun `x -6..12, z -2,6..-11,4`.
`loop: true` untuk memutar, tanpa itu bolak-balik. `from` (0..1) mencegah warga
berbaris rapi. Tiap titik tetap digeser `findFreeSpot()` saat dibuat, dan warga
mengelak sendiri kalau tersangkut.

### 6.4a Ruangan yang benar-benar bisa dimasuki (kos & kantor)

Selain close-up, ada dua ruangan yang pemain masuki sungguhan. Semuanya di
`src/world/interiors.js`:

```js
const ENTERABLE = {
  gudang2: {
    name: 'Gudang Belakang', sub: 'Rak dan palet', icon: '📦',
    theme: 'gudang',                 // tema perabot dari THEMES
    camDist: 12, camPitch: 37, camYaw: 0.12,
    spawn: { x: 0, z: 1.6 },         // titik muncul (koordinat lokal ruangan)
    door: { x: 32.5, z: -0.9 },      // titik kembali di kota
    solid: [{ x: 0, z: -1.2, w: 2, d: 0.9 }],   // tabrakan perabot (lokal)
    hotspots: [
      { id: 'g2_susun', x: 0, z: -0.6, radius: 1.6, label: 'Susun Stok', icon: '📦', actions: ['susun_stok'] },
      { id: 'g2_out', x: 0, z: 2.2, radius: 1.3, label: 'Pintu', icon: '🚪', actions: ['keluar'] },
    ],
  },
};
```

`buildInteriors()` otomatis menghasilkan `rooms[id]` dengan `bounds`, `world`
(dunia kecil berisi tabrakan perabot), `hotspots` versi koordinat absolut,
`spawn`, dan `cityDoor`. `game.js` tidak perlu diubah: `enterPlace()` memilih
`enterRoom()` karena `enterable: true`.

Yang harus dijaga:

- `world.bounds` memakai bentuk `{ minX, maxX, minZ, maxZ }` (dipakai
  `resolveCircle`), sedangkan `player.room` memakai `{ x0, x1, z0, z1 }`.
  Keduanya diisi otomatis — jangan diubah manual.
- Pastikan `spawn` tidak berada di dalam kotak `solid` (pemain akan tersangkut).
- Setiap ruangan wajib punya hotspot `actions: ['keluar']`, kalau tidak pemain
  hanya bisa keluar lewat `Esc`.

### 6.4b Menambah ruangan "tampilan dalam"

`src/world/interiors.js`:

1. Tambah entri `INTERIOR_PLACES`:
   ```js
   lapak: { name: 'Lapak Pak Juru', sub: 'Buka 07.00–17.00', icon: '🏪',
            theme: 'warung', camDist: 15, camPitch: 40 },
   ```
   `theme` memilih tema perabot; `SIZE[theme]` menentukan `w × d × h`.
2. Kalau perlu tema baru, tulis fungsi di `THEMES` yang menerima `(g, s)`
   (`g` = `THREE.Group` ruangan, `s` = `{ w, d, h }`). Pakai pembantu `bx/cyl/ball/table/stool/chair/shelfUnit` — semuanya sudah menangani bayangan.
3. Tambah aksi `masuk` di hotspot tempat itu (lihat 6.2/6.1 langkah 5).
4. Tidak perlu mengubah `game.js`: `enterPlace()` otomatis memakai close-up
   untuk tempat yang ada di `rooms`.
5. Verifikasi: `node tools/preview.mjs --scene=interior --room=lapak`.

Ruangan dibangun di studio `z ≈ 220` (3 per baris). Selama tidak dipakai,
grupnya `visible = false` sehingga tidak menambah draw call di kota; satu
ruangan ±73 ribu segitiga. Saat masuk, `setCityVisible(false)` menyembunyikan
kota + warga + kendaraan supaya latar bersih.

### 6.5 Menambah item, karier, rumah, atau kandidat

Semua di `src/game/data.js`, tanpa menyentuh UI:

```js
// ITEMS
es_teh: { name: 'Es Teh Manis', price: 4000, icon: '🧊', energy: 8, mood: 5 },

// CAREER — array berurutan, `need` = performa minimum
{ level: 4, title: 'Kepala Bagian', salary: 8500000, need: 88, note: '…' },

// HOUSING — `cost` = biaya pindah, bukan sewa bulanan
{ id: 'kontrakan2', name: 'Kontrakan Dua Kamar', cost: 1800000, energy: 6, mood: 8, note: '…' },
```

Barang yang punya aksi cukup menambah `use`, dan panel Tas akan merendernya
sendiri (`useLabel` = teks tombol, `useHint` = keterangan kecil di bawah nama):

```js
buku:    { …, use: 'baca',    useLabel: 'Baca (30 mnt)', useHint: '+1,5 performa, sekali sehari' },
payung:  { …, use: 'payung',  useLabel: 'Dipakai otomatis', passive: true },
```

`use` dikenali `game.useItem(id)` — lihat §6.6h.

Panel toko (`openShop`), tas, dan dompet membaca `ITEMS` langsung, jadi item
baru muncul otomatis. Kandidat baru juga otomatis jadi NPC — cukup pastikan
`place` merujuk `PLACES` yang ada dan `look` merujuk preset di `rig.js`.

### 6.6 Menambah minigame

```js
// src/game/minigames.js
export function cuciPiring(ui, { rounds = 3 } = {}) {
  return new Promise((resolve) => {
    const s = shell(ui, 'Cuci Piring', 'Klik piring kotor.', '…');  // overlay siap pakai
    // … bangun UI di s.body, pasang onclick …
    const finish = (aborted) => { ui.closeOverlay(); resolve({ done: !aborted, score, reward, aborted }); };
    s.closeBtn.onclick = () => finish(true);
  });
}
```

Kontraknya harus sama dengan yang lain: **Promise** `{ done, score, reward, aborted }`.
Pemanggil di `game.js` (`sideJob()`, `fishing()`, `masak()`) yang mengurus
`state.earn()`/`changeStat()`. Khusus tugas kantor, mini-gimnya tinggal di
`desktop.js` dan hasilnya diserahkan ke `game.applyTask()` — lihat §6.6a. `ui.overlay()` otomatis memblokir input kota
karena `isOverlayOpen()` masuk `modalOpen`.

### 6.6a Meja kerja: papan tugas & desktop kantor

Sejak tugas harian masuk, **Kerja** di meja kantor tidak lagi memanggil satu
mini-gim. `Game.work()` memeriksa absen/jam/energi, lalu `await
openWorkDesktop(this)`; seluruh layar berganti jadi desktop dan pemain
menyelesaikan tugas satu per satu.

```
Game.work()                       desktop.js                    game.js
  cek clockedIn / 08–17.30 / energi ─▶ WorkDesktop.open()
    papan tugas (3 kartu) ──────────▶ startTask(i)
      jam belum masuk?  ──▶ kartu terkunci ("Menunggu 13.00")
      Wot    ─▶ startWord()      (60 dtk, akurasi + karakter benar)
      Ecel   ─▶ startExcel()     (8 baris perkalian, 90 dtk)
      Poin   ─▶ startPowerpoint()(6 potongan slide, 90 dtk)
        ─▶ finishTask(quality) ─────────────────────────────▶ applyTask(task, i, q)
                                                                 upah, energi, performa,
                                                                 reputasi, finishJob(),
                                                                 advance(120 menit)
```

**Aturan yang dipegang:**

| Hal | Di mana | Nilai |
| --- | --- | --- |
| Slot & jam tugas | `data.js` `WORK_SLOTS`, `WORK_BREAK` | 08–10, 10–12, istirahat 12–13, 13–15 |
| Daftar tugas yang mungkin | `data.js` `WORK_TASK_POOL` | tiap baris `{ id, app, slot, title, brief }` |
| Aplikasi & warna ikon | `data.js` `WORK_APPS` | `word` (Wot), `excel` (Ecel), `powerpoint` (Poin) — nama parodi |
| Upah per tugas | `game.js` `applyTask()` | `gaji/22/3 × (0,55 + 0,5 × mutu)` |
| Bonus harian | `game.js` `applyTask()` | 25 % gaji harian, hanya saat ketiga tugas selesai |
| Waktu per tugas | `game.js` `applyTask()` | `state.advance(120)` = 2 jam |
| Penyimpanan | `state.js` `jobs = { day, tasks }` | diacak `makeDailyTasks(day, makeRng(...))` |

**Menambah jenis tugas** — cukup satu baris di `WORK_TASK_POOL`, aplikasinya
sudah ada:

```js
{ id: 'rekap_absensi', app: 'excel', slot: 1, title: 'Rekap absensi', brief: 'Hitung kehadiran.' },
```

**Menambah aplikasi baru** (mis. Notepad untuk ringkas berita):

1. `data.js` → `WORK_APPS.notepad = { id, name, short, icon, color, tint, file, hint }`.
2. `desktop.js` → cabang di `startTask()`: `if (task.app === 'notepad') return this.startNotepad(task);`
   lalu tulis `startNotepad()` mengikuti pola `startExcel()`: bangun HTML lewat
   `this.setWindow(...)`, pasang handler, dan **selalu** akhiri dengan
   `this.finishTask(quality, { lines: [...] })` — jangan menyentuh `state`
   langsung.
3. Tambahkan kelas CSS-nya di `index.html` bagian *Desktop kantor*.
4. `WORK_TASK_POOL` → tambahkan tugas dengan `app: 'notepad'`.

**Jangan** memanggil `state.earn()`/`changeStat()` dari `desktop.js`; semua
ekonomi lewat `applyTask()` supaya angka tetap satu tempat.

**Mengetik di ponsel:** kotak `input.type-catch` (transparan, menutupi halaman
dokumen) dipakai supaya papan tombol muncul saat halaman disentuh. Huruf
ditangkap lewat `keydown`, event `input`, **dan** jaring pengaman `keydown` di
`window` (kalau fokus lepas dari kolom) — sebagian papan tombol ponsel hanya
mengirim `input`, jadi jangan menghapus salah satunya. Kolomnya selalu
dikosongkan lagi setelah dibaca, dan handler `window` mengabaikan input lain
(mis. kolom jawaban Excel).

**Uji tanpa GPU** (jsdom, lihat §8): `game.desktop` menunjuk instance aktif,
jadi skrip uji bisa membaca `desktop.typeTarget`, `desktop.excelQs`,
`desktop.ppOrder`, lalu mengirim event `keydown`/`click` seperti pemain.

### 6.6b Layar adegan: memancing & makan

Dua aksi yang dulu berupa dialog kecil sekarang memakai **layar penuh** dengan
kerangka yang sama (`sceneShell.js`): bilah judul (ikon, tempat, jam game, ✕),
panggung berisi latar `<canvas>` prosedural, dan bilah kaki (petunjuk +
notifikasi). Modelnya sama dengan desktop kantor, hanya isinya yang beda.

```
Game.fishing()  ──▶ openFishing(game, 'sungai' | 'taman')
   cast  ──▶ game.fishCast()   (advance 20 menit, energi −2, mood +2)
   bite  ──▶ ❗ + jendela FISH_BITE.window (1,15 dtk)
   angkat ─▶ game.sellFish(fish)  → uang masuk, catatan di panel kiri
   telat / terlalu cepat → kartu "lepas" / "terkejut"

Game.eat()      ──▶ openEating(game, MEAL_MENU[0])
   geser di piring ──▶ 8 suapan hilang (animasi + remah)
   Bayar  ──▶ game.payMeal(meal)  → uang −harga
   uang kurang ──▶ "akui ke Selly" (reputasi −2, dicatat di jurnal)
```

| Hal | Di mana | Catatan |
| --- | --- | --- |
| Durasi & biaya mancing | `data.js` `FISH_CAST` | `{minutes:20, energy:2, mood:2}` |
| Jeda gigit & jendela angkat | `data.js` `FISH_BITE` | `waitMin/waitMax` ms, `window` ms |
| Daftar ikan & harga | `data.js` `FISH_TABLE` | berat & harga diacak di `fishing.js` |
| Menu & harga makan | `data.js` `MEAL_MENU` | `price`, `energy`, `mood`, `minutes`, `bites`, `plate` |
| Latar | `sceneShell.js` | `paintWaterScene()`, `paintWarungScene()`, `paintKitchenScene()` — ikut `state.hourFloat` |
| Sawah (petak & hama) | `data.js` `FARM` | `plots`, `waters`, `harvests`, `minutes`, `energy`, `base`, `perHarvest`, `missPenalty`, `minPay`, `pestEvery`, `pestLife` |
| Gudang (krat & waktu) | `data.js` `STORAGE` | `rounds`, `seconds`, `wrongPenalty`, `minutes`, `energy`, `base`, `perCrate`, `missPenalty`, `minPay`, `decoys`, `crates` |
| Kencan (giliran & nada) | `data.js` `DATE_TALK` | `rounds`, `minutes`, `price`, `baseHeart`, `baseMood`, `tones[]`, `react.{best,ok,flat}`, `by.<id>.{best,avoid,open,turns[].{her,reply.{hangat,ringan,serius}}}` |
| Santai (napas) | `data.js` `REST` | `rounds`, `inhale`, `exhale`, `grace`, `timeout` (ms), `minutes`, `moodMin`, `moodMax`, `energy`, `health`, `places.{alun,taman,sawah}.{name,tone,blurb,lines[3]}` |
| Ibadah (diam) | `data.js` `WORSHIP` | `rounds`, `holds[]` (ms per tahap), `drain` (per dtk saat dilepas), `minutes`, `mood`, `health`, `energy`, `place`, `tone`, `steps[].{label,blurb}`, `done`, `quit` |
| Bantu guru (soal) | `data.js` `SCHOOL` | `minutes`, `reputationBase`, `reputationMax`, `mood`, `energy`, `place`, `tone`, `teacher`, `intro`, `hint`, `asks[].{kind,kid,prompt,options[],best,good,bad}`, `done`, `quit` |
| Wajah pasangan 2D | `data.js` `DATE_LOOKS` | `skin`, `hair`, `style` (`bun`/`long`/`short`/`quiff`/`hijab`), `shirt`, `apron`, `vest`, `hijab`, `cap`, `bandana`, `glasses` |
| Klinik/RS (dial & detak) | `data.js` `CHECKUP` | `rounds`, `tiers.{klinik,rs}` (`price`, `minutes`, `health`, `minHealth`, `place`, `doctor`), `checks[]` (`key`, `low`, `high`, `target`, `sweep`, `digits`, `beats`, `beatEvery`, `window`, `lead`) |
| Dapur (bahan & urutan) | `data.js` `KITCHEN` | `rounds`, `seq`, `flash`, `gap`, `minutes`, `energy`, `base`, `perDish`, `missPenalty`, `minPay`, `ingredients`, `orders` |

**Aturan yang dipegang:**

- Aturan ekonomi **tetap di `game.js`**: adegan hanya memanggil `fishCast()`,
  `sellFish()`, `payMeal()`. Jangan kurangi uang/energi langsung dari scene.
- Scene wajib mengisi **`game.sceneScreen`** (dan mengosongkannya saat ditutup).
  Selama `game.sceneScreen` ada, hotkey kota (`E`, `M`, `I`, …) diblokir dan
  `Esc` menutup layar lewat `scene.onClose`.
  ⚠️ **Jangan pakai `game.scene`** — itu `THREE.Scene` kota. Nama itu sudah
  pernah dipakai untuk layar adegan dan membuat seluruh hotkey mati.
- Listener & timer **wajib** didaftarkan lewat `s.onCleanup()` atau dibersihkan
  di `onClose`, kalau tidak keyboard tetap "nyangkut" setelah layar ditutup.
- Latar `<canvas>` boleh gagal (jsdom tanpa Canvas 2D): adegan tetap jalan
  dengan latar polos, jadi jangan menaruh logika permainan di dalam pelukis.

Contoh paling baru: **Bantu Masak** (`masak.js`). Alurnya `openScene()` →
`paintKitchenScene()` → kartu pesanan + wajan + 6 tombol bahan → hasil
`{dishes, misses, aborted}` → `game.sideJob('masak')` menghitung upah
`base + dishes*perDish - misses*missPenalty` (minimum `minPay`) dan memajukan
**60 menit**. Dewan bahan menyala bergiliran (`KITCHEN.flash` + `gap`); selama
fase tayang, klik diabaikan supaya pemain tidak bisa menebak sambil menonton.

Pola yang sama dipakai **Susun Stok** (`susun.js`): krat DOM berisi label,
tombol huruf dari `STORAGE.crates[].word` + `decoys`, pengatur waktu 0,1 detik
per tik, lalu `{crates, misses, aborted}`. Perhatikan `const session =
pickCrates()` **di luar** `startCrate()` — kalau diambil per krat, krat yang sama
bisa muncul dua kali (pernah kejadian di uji jsdom).

**Berkebun** (`kebun.js`) menambah satu pola lagi: papan petak DOM + penjadwal
hama (`schedulePest()` berantai lewat `setTimeout`) dan timer per hama. Hati-hati:
semua timer hama harus dibersihkan di `clearTimers()`, kalau tidak hama dari sesi
lama bisa "mengganggu" setelah layar ditutup.

**Periksa** (`periksa.js`) menambah pola **alat ukur**: satu `setInterval(16)`
menggerakkan jarum (`u = 0.5 - 0.5*cos(2π·t/sweep)`), satu tombol/Spasi untuk
menekan, lalu skor dihitung dari jarak ke tengah pita (`scoreGauge`). Fase ketiga
adalah **ritme**: denyut pertama baru datang setelah `CHECKUP.checks[2].lead`
(620 ms) — tanpa itu, menekan di detik pertama otomatis dianggap tepat. Jaga
`clearTimers()` dipanggil di `finishCheck()`, `finish()`, `abort()`, dan lewat
`s.onCleanup()`.

**Kencan** (`kencan.js`) menambah pola **percakapan bernada**: data cerita ada di
`DATE_TALK.by[c.id]` (tiga giliran × tiga jawaban), sedangkan mekaniknya cuma
membandingkan nada jawaban dengan `best`/`avoid` tiap orang. Supaya angka di kartu
hasil sama dengan yang diterima `state.dateWith()`, tambahkan `baseHeart`/`baseMood`
ke hasil sebelum dikembalikan — jangan biarkan `dateWith` menambal sendiri lewat
`sceneResult.heart || 1`, itu pernah bikin kartu menulis "+0" padahal hati naik 1.

**Santai** (`santai.js`) menambah pola **napas berirama**: tidak ada tombol yang harus
ditekan pada saat acak — pemain memegang tombol dan melepasnya. Jam napasnya dihitung dari
`performance.now() - startedAt`, bukan dari saat tombol ditekan, jadi menahan lebih awal tidak
membantu. Toleransi `REST.grace` (1,5 dtk) sengaja lebar: skornya dipakai untuk menggeser mood
5…12, bukan untuk menentukan menang/kalah. Kalau pemain tidak pernah melepas, `tick` memanggil
`releaseBreath(true)` di `REST.timeout` supaya sesi tidak macet — ini satu-satunya tempat yang
boleh "melepas sendiri".

**Ibadah** (`ibadah.js`) menambah pola **isi selama ditahan**: beda dengan Santai yang mengukur
*kapan* tombol dilepas, di sini yang diukur *berapa lama* ditahan. Isi `fill` naik
`dt*1000/holds[round]` selama ditahan dan menyusut `drain` per detik saat dilepas — jadi salah
lepas cuma memperlambat, tidak pernah menggagalkan. Karena tidak ada skor, imbalannya tetap
(`mood +7`, `health +2`) dan satu-satunya yang bisa hilang adalah sesi yang ditinggalkan
(`aborted: true`). Nilai `glow` yang dipakai lapisan live pelukis juga dari `fill`, supaya
ruangan benar-benar terasa lebih terang saat pemain bertahan lebih lama.

**Bantu Guru** (`sekolah.js`) menambah pola **soal pilihan**: semua isi soal ada di `SCHOOL.asks`
(pertanyaan, tiga pilihan, `best`, dan dua kalimat reaksi), jadi menambah soal cukup menambah satu
objek — tidak ada kode baru di scene. Jawaban salah tetap dihitung sebagai "sudah menjawab"
(`answered`) supaya tombolnya tidak bisa ditekan dua kali, tetapi `correct` tidak bertambah;
imbalannya `reputationBase + correct`, jadi rentangnya 2…5 dan tetap terasa adil di kedua ujung.

**Menambah adegan baru** (mis. "mandi di sungai"): buat `src/game/mandi.js`
dengan pola `openMandi(game)` → `openScene(...)` → isi `s.body` → `s.onCleanup`
→ `s.close(cb)` + `resolve(...)`, lalu panggil dari `doAction()` di `game.js`.
Jangan lupa `game.sceneScreen = s` dan `= null` saat selesai.

### 6.6c Gaya kartun layar adegan (pass seni)

Latar memancing dan warung tidak lagi "cat air tipis", tapi **kartun bergaris
tebal**: bentuk gemuk, garis tinta gelap, dua nada per bidang, dan detail kecil
yang bikin betah. Cara menggambarnya konsisten, jadi adegan baru tinggal ikut.

**Aturan gambar**

| Aturan | Kenapa |
| --- | --- |
| Semua bidang digambar lewat `outlined(ctx, path, fill, lw, ink)` | Satu tempat untuk garis luar: `lw*2` digosok dulu (stroke), baru diisi. Hasilnya garis rapi tanpa celah di sudut. |
| Warna tinta hangat `rgba(64,38,20,.9)` untuk kayu/tanah, `rgba(24,50,58,.8)` untuk air | Garis hitam pekat terlihat murah; tinta sewarna bayangan terlihat menyatu. |
| Tiap bentuk punya **nada kedua** (sorot di atas, bayangan di bawah) | Ini yang membedakan "kartun niat" dari "kotak warna". |
| Sudut selalu membulat (`rr()` untuk kotak, lengkung ganda untuk daun/awan) | Bahasa bentuk kartun. |
| Tidak ada tekstur foto/noise | Semua bidang rata + garis; tekstur hanya dari lapisan warna. |
| Palet ikut jam (`skyPalette(hour)`, `waterBands(hour)`) | Adegan pagi/siang/sore tetap satu keluarga warna. |

**Trik teknis**

- Pelukis yang ada: `paintWaterScene()` (dermaga), `paintWarungScene()` (warung
  Selly), `paintKitchenScene()` (dapur bantu masak), `paintStorageScene()`
  (gudang susun stok), `paintFarmScene()` (sawah berkebun), `paintClinicScene()`
  (ruang periksa klinik/RS), `paintDateScene()` (lesehan alun-alun / taman),
  `paintRestScene()` (bangku taman/pendopo saat santai),
  `paintMosqueScene()` (dalam masjid saat ibadah), `paintClassroomScene()` (ruang kelas saat
  bantu guru), `paintDeskScene()` (meja kerja + monitor).
- `paintWaterScene(ctx, {w,h,t,hour})` dan `paintWarungScene(...)` dipecah jadi
  `*Static` (dilukis sekali) + `*Live` (tiap bingkai: kilau, riak, uap, cahaya
  lampu). Yang statis disimpan di `layerCache` lewat `makeLayer(key, w, h, hour)`
  — kunci `PAINT_V|key|WxH|jam-dibulatkan-0.5`, jadi ganti jam otomatis
  melukis ulang.
- ⚠️ **`outlined()` wajib `beginPath()`** sebelum memanggil `draw()`. Tanpa itu,
  `draw()` yang tidak membuka path sendiri (mis. `ctx.arc(...)`) menumpuk path
  lama dan `fill()` ikut mengisi bentuk sebelumnya — pernah bikin papan nama
  tertutup bidang krem raksasa.
- Teks di dalam gambar (papan nama, menu) diukur dulu:
  `while (fs > 9 && ctx.measureText(label).width > lebar * 0.82) fs--;`
  supaya tidak meluber di resolusi kecil.
- Jangan menaruh detail penting di `x = 0.3w…0.55w` setinggi tengah: di sana
  ada kartu DOM (`.kail-card`, `.meal-side`).

**Meja kerja juga punya latar.** `paintDeskScene()` menggambar ruang kantor
kartun: dinding panel, tanaman, monitor berbingkai tebal, papan ketik, mug
beruap, buku catatan, dan tumpukan berkas. Desktop DOM (`.desk`) dipasang
**tepat di dalam kaca monitor** — jadi satu geometri dipakai dua sisi:

```js
// sceneShell.js
export function deskFrame(w) {
  return w < 760
    ? { x: 0.02, y: 0.028, w: 0.96, h: 0.735 }   // layar sempit
    : { x: 0.07, y: 0.06, w: 0.86, h: 0.655 };   // layar lebar
}
```

```css
/* index.html — angka yang sama, kalau tidak jendela akan meleset dari kaca */
.desk { --desk-x: 7%; --desk-y: 6%; --desk-w: 86%; --desk-h: 65.5%; }
@media (max-width: 760px) { .desk { --desk-x: 2%; --desk-y: 2.8%; --desk-w: 96%; --desk-h: 73.5%; } }
```

Desktop memanggil `paintRoom()` sekali saat dibuka, mengulanginya tiap ±50 ms
untuk uap mug dan kedip LED (lapisan statis sudah di-cache `makeLayer`, jadi
harganya cuma satu `drawImage`), dan melukis ulang saat jendela di-resize.
Kalau `getContext('2d')` mengembalikan `null` (jsdom), semuanya dilewati dan
desktop tetap berfungsi.

**UI-nya ikut digayakan.** Di `index.html` ada blok "Pass kartun: UI layar
adegan" yang menimpa `.scene-top`, `.scene-foot`, `.kail-card`, `.fish-card`,
`.meal-plate`, `.meal-side`, dan `.scene .btn`: kertas krem `#fdf4e0`, garis
tinta `2,5px`, bayangan keras `4px 5px 0`, dan rotasi kecil (`-0,5deg`) supaya
terasa seperti stiker tempel di atas lukisan. Kalau mengganti warna latar,
cek kontras teks kartu — teks kartu sekarang **gelap** (bukan putih).

**Satu-satunya raster di proyek ini** adalah wallpaper desktop meja kerja:
`src/game/wallpaper.js` (data URI JPEG 1280×720, ±80 KB) dibuat oleh
`tools/make-wallpaper.mjs` dari gambar acuan pengguna `assets/bliss-desk.jpg`.
Sisanya tetap prosedural. Kalau ingin wallpaper lain: ganti gambar acuan, jalankan
`node tools/make-wallpaper.mjs`, lalu `node tools/build-single.mjs`.

Lihat `docs/AUDIT-LAYAR.md` untuk daftar aktivitas lain yang bisa dibuat
selayar penuh dengan resep yang sama.

### 6.6d Adegan pernikahan & rumah tangga (romansa, gelombang B)

Dua adegan ini bukan "satu aksi satu tombol": keduanya berjalan sebagai
**urutan langkah** dengan satu kartu penutup, dan aturan ekonominya tetap di
`state.js` (dipanggil `game.js`), bukan di modul adegan.

```
pernikahan.js   openPernikahan(game, candidate)
                → langkah 1: pilih tier pesta (WEDDING.tiers)
                → langkah 2: ucapkan janji (WEDDING.vows)
                → kartu penutup: biaya, tamu, mood, reputasi, kerukunan
                → resolve({ tier, vowOk, aborted })

rumah.js        openRumah(game, spouse)
                → sapaan dari HOME.greet (kerukunan <35 / 35–69 / ≥70)
                → pilih cara menyambut (HOME.replies)
                → makan malam? (HOME.tiers[home].eat)
                → main dengan anak? (kalau childAges().length > 0)
                → kartu penutup + tombol "Tidur di sini"
                → resolve({ tone, eat, play, sleep, aborted })
```

Pemanggilnya di `game.js`:

```js
async menikah(c) {                 // dipanggil dari dialog "Bicarakan pernikahan"
  const res = await openPernikahan(this, c);
  if (res.aborted) return this.ui.toast('Acara dibatalkan…', 'bad');
  const r = this.state.marry({ tier: res.tier, vowOk: res.vowOk });
  if (!r.ok) return this.ui.toast(r.msg, 'bad');
  this.state.advance(WEDDING.minutes);
  ...
}

async pulang() {                   // hotspot `kos_family`, app HP 🏡, panel Tinggal
  const res = await openRumah(this, this.spouseInfo());
  if (res.aborted) return ...;
  this.state.visitHome({ tone: res.tone, eat: res.eat, play: res.play });
  if (res.sleep) this.state.sleep();
}
```

**Aturan yang tinggal di `state.js`:**

| Metode | Isi |
| --- | --- |
| `marry({ tier, vowOk })` | biaya tier, `+mood/rep/harmony`, bonus janji (`WEDDING.vowBonus`), mencatat `weddingDay`/`weddingTier`, `lastHomeDay` |
| `visitHome({ tone, eat, play })` | efek balasan + makan + main, `advance(minutes)`, `lastHomeDay` |
| `childAges()` | `(day − childBorn[i]) / 30` → `{ months, id: bayi\|anak\|remaja }` |
| `sleep()` | +`HOME.sleepBonus` mood kalau `harmony ≥ 55`; memperbarui `lastHomeDay` |
| `onNewDay()` | kerukunan turun `HOME.drift` kalau tidak pulang > 1 hari; `+HOME.warm` mood/hari saat `harmony ≥ 70`; ulang tahun tiap `HOME.anniversary.days`; biaya sekolah `kids × HOME.childCost` per musim |

**Latar:** `paintWeddingScene()` dan `paintHomeScene()` sama seperti adegan lain
— `*Static` (cache per kunci, mis. `home-kontrakan-selly-bayianak-4`) + `*Live`.
Untuk rumah, kunci cache-nya sengaja memuat **tingkat perabot, rupa pasangan,
daftar anak, dan kerukunan yang dibulatkan per 20** supaya postur pasangan ikut
berubah tanpa melukis ulang tiap frame.

**Menambah langkah baru** (mis. "baca doa"): tambahkan fase di modul (`phase =
'doa'`), satu blok HTML pilihan, dan sertakan nilainya di objek hasil; angka
efeknya taruh di objek data (`WEDDING`/`HOME`) lalu terapkan di `state.js` —
jangan menulis `+12 mood` langsung di modul adegan.

### 6.6e Suara, sentuh, panduan & autosave (gelombang A)

Empat modul kecil yang saling lepas — semuanya bisa dilepas tanpa merusak yang lain.

```
audio.js       new Audio()            SFX + 4 bed ambient + tema harian
joystick.js    createJoystick({root}) tongkat sentuh → game.input.axis
onboarding.js  openOnboarding(game)   adegan 3 halaman (sekali saja)
               createGoalTracker(game) chip tujuan di bawah jam
game.js        bindAudio() / bindAutosave() / tickAutosave(dt) / runOnboarding()
```

**Aturan suara.** Modul adegan tidak pernah menyentuh audio. Semua bunyi dipilih
di `game.js`:

```js
this.state.on((type, payload) => {
  if (type === 'money') this.audio.sfx(payload > 0 ? 'coin' : 'click');
  else if (type === 'sleep') this.audio.sfx('chime');
  ...
});
```

`audio.update(dt, {hour, weather, day, indoor, busy})` dipanggil sekali per frame
dari `update()`; di dalamnya bed dipilih (`hujan` > `malam` > `kerja` > `pagi`)
dan tema harian dipetik. `AudioContext` dibuat **hanya** setelah gestur pertama
(`bindAudio()` memasang `pointerdown`/`keydown`), karena peramban memblokir
audio sebelum itu. Kalau `AudioContext` tidak ada (uji jsdom/Node), seluruh
kelas jadi no-op dan `probe().supported === false`.

**Aturan gerak.** Tongkat menulis `input.axis = {x, z, run}`; `player.js` memakai
jalur yang sama dengan tombol, jadi tidak ada dua sistem gerak. Arah diputar
`input.yaw` (dari `camRig.yaw`) supaya gerak selalu relatif kamera:

```js
mx' =  mx*cos(yaw) + mz*sin(yaw);
mz' = -mx*sin(yaw) + mz*cos(yaw);
```

Seret kamera ada di `bindInput()`: `pointerdown` mencatat titik, `pointermove`
memutar `camRig.yaw/pitch` setelah geseran > 8 px, `pointerup` yang **tidak**
melewati ambang dianggap ketuk → `player.moveTo()` seperti dulu. `pointerId`
dinormalkan (`?? 0`) supaya `MouseEvent` sintetis di uji jsdom juga bekerja.

**Aturan panduan.** `flags.tutorialDone` mencegah adegan muncul dua kali;
`flags.onboard = {jalan, absen, tidur}` dicatat `createGoalTracker` dan
disimpan bersama simpanan. Pencatatnya hanya membaca keadaan — penandanya
dipasang di `game.js` (`trackWalk()`, `case 'absen'`, `sleep()`).

**Aturan autosave.** `tickAutosave(dt)` memakai **detik nyata**, bukan menit game,
supaya tab yang dibiarkan terbuka tetap tersimpan. Tiga pemicu lain:
`visibilitychange`, `pagehide`, `beforeunload`. Tidak ada toast.

**Cara menguji tanpa GPU** (jsdom): `dist/` dimuat, `win.__KLS` = `Game`. Karena
tidak ada WebGL, `boot()` berhenti di fallback sehingga `intro()`/`update()`
tidak jalan — panggil langsung `g.intro()`, `g.tickAutosave(31)`, `g.goals.mark()`,
atau `g.joystick.stick(0.6, -0.8)`. Untuk audio, suntikkan `AudioContext` tiruan
lewat `beforeParse` dan periksa `g.audio.probe().bed`.

### 6.6f Romansa berlapis & ulang tahun anak

Empat modul, satu pola: **adegan mengembalikan pilihan, `state` yang menghitung.**
Modul adegan tidak pernah menyentuh uang, waktu, atau stat.

```
jadian.js      openJadian(game, c, placeId)   → { way, wordsOk, aborted }
lamaran.js     openLamaran(game, c)           → { place, words, wordsOk, accepted, aborted }
ulangtahun.js  openUlangTahun(game, due, look) → { cake, moment, aborted }
```

Pemanggilnya di `game.js`: `jadian()`, `lamar()`, `ulangTahun()` — masing-masing
memanggil `state.becomeCouple()`, `state.propose()`, `state.celebrateBirthday()`,
lalu menyimpan. Pola ini sama dengan `pernikahan.js` → `state.marry()`.

**Lapis 1–2 di `state.js`.**

| Method | Syarat | Efek |
| --- | --- | --- |
| `canCouple(id)` / `becomeCouple(id, {way, wordsOk})` | ❤ ≥ 6, belum punya pasangan | `flags.couple`, `coupleDay`; hati +1..+2, mood +12..+17, 45 menit |
| `canChat()` / `sendChat()` | sudah jadian, sekali per hari | hati +1, mood +3, 5 menit |
| `canPropose(id)` → `{ok, msg}` | **sudah jadian** + ❤ 10 + jeda `retryDays` | — |
| `propose(id, {place, wordsOk})` | lihat di atas | Rp2–3 jt, mood/reputasi/kerukunan; `wordsOk === false` = minta waktu (tanpa biaya, −1 hati, jeda 2 hari) |

`canPropose()` sekarang mengembalikan **objek** (`{ok, msg}`), bukan boolean —
pemanggil lama sudah disesuaikan; kalau menambah syarat baru, taruh pesan
alasannya di `msg` supaya dialog "Belum saatnya" menjelaskan diri.

**Ulang tahun anak.** `state.birthdayDue()` menyaring anak yang
`floor((day - born) / 360)` belum dirayakan dan `day` masih di dalam jendela
7 hari; hasilnya dipakai dua tempat: hotspot dinamis di `hotspotList()` (hanya
di kamar `kos`, di-cache per hari + `flags.birthdayDone`) dan `game.ulangTahun()`.
`state.celebrateBirthday(index, {cake, moment})` mencatat `flags.birthdayDone[i]`
= siklus yang sudah dirayakan, jadi pestanya tidak bisa diulang di tahun yang sama.

**Pelukis.** `paintLamaranScene()` memakai `paintWithLayer` dengan kunci
`lamaran-<place>` — varian `rumah`, `keluarga`, `taman`, karena siluet keluarga
dan pagar hanya ada di dua yang pertama. `paintBirthdayScene()` memakai kunci
`birthday-<tier>-<candles>` sehingga kue dengan jumlah lilin berbeda punya
lapisan cache sendiri. Tokoh digambar dengan `limb()` (garis tebal berujung
bulat + garis luar lebih tebal di bawahnya) — jauh lebih terbaca daripada
tumpukan kotak, dan posisi cincin/lilin disimpan di variabel modul
(`RING_AT`, `BDAY_CANDLES`) supaya lapisan hidup tahu di mana harus berkilau.

### 6.6g Buku harian, album, lencana, & epilog (gelombang C)

Empat modul yang semuanya membaca `GameState` dan tidak menyimpan aturan sendiri.

```
harian.js   openHarian(game)  → body panel   (halaman hari + ilustrasi)
album.js    takeMoment/autoMoments/openAlbum/paintShot
lencana.js  openLencana(game) → body panel
epilog.js   openEpilog(game)  → { choice: 'lanjut'|'baru', aborted }
```

**Penghitung kecil.** `state.counts = { fish, worship, cook, study, gift, date,
cheer, shot }` — bukan stat, jadi tidak ikut naik-turun. Diisi lewat
`state.bump(key, n)` dari aksi yang sudah ada (`sellFish`, `ibadah`,
`sideJob('masak')`, `bantuGuru`, hadiah, `runDate`, `celebrateBirthday`).
`bump()` langsung memanggil `checkAchievements()`; jangan menambah logika lencana
di `game.js`.

**Buku harian.** Kunci desainnya: `state.notes` hanya menyimpan 40 catatan
terakhir, jadi halaman **dirangkum saat hari berganti**, bukan dibaca ulang.
`onNewDay()` → `closeDiaryPage(prevDay)`:

* ambil `notes` dengan `day === prevDay` → `page.lines` (maks 6),
* simpan potret keadaan (`weather`, `money`, `mood`, `reputation`, `level`,
  `harmony`, `kids`),
* `unshift` ke `flags.diary`, urutkan menurun, potong ke `DIARY.maxDays` (60).

`writeDiary(text)` boleh dipanggil kapan saja: kalau halaman hari ini belum ada,
ia dibuat lebih dulu dengan `open: true` (bab yang masih bisa ditulisi) dan
`closeDiaryPage()` akan mengisinya nanti. Ilustrasinya `paintDiaryScene()` —
sengaja **tanpa `paintWithLayer`** karena digambar kecil dan tiap hari berbeda;
memakai cache lapisan malah menghabiskan slot cache ukuran lain.

**Album foto.** Dua jalur:

| Jalur | Isi | Batas |
| --- | --- | --- |
| wajib (`flags.album`) | `takeMoment(game, id)` dari `MOMENT_RECIPES` (id tetap) | 12, id unik (diambil sekali) |
| manual (`flags.shots`) | tombol 📷 di `openScene()` → `ui.onShot` → `state.addShot()` | 8 terbaru |

`album.js` menyimpan resep tiap momen sebagai `{painter, opts(state), place}`,
jadi menambah momen = menambah satu entri di `ALBUM.moments` *dan* satu resep.
`autoMoments(game)` memeriksa syarat semua momen (kencan, jadian, lamaran,
nikah, anak, ulang tahun, rumah, promosi, epilog) dan dipanggil di tiga tempat:
`bindHud()` saat `newday`, setelah `sleep()`, dan setelah epilog.

`paintShot()` gagal dengan tenang (`null`) kalau `document.createElement` tidak
ada, `getContext('2d')` mengembalikan `null`, atau `toDataURL` melempar — itulah
sebabnya semua pemanggilnya harus siap `null` (jsdom, peramban tanpa kanvas).

**Epilog.** `state.storyEndDay` = `CONFIG.totalYears × CONFIG.seasonDays × 12`
= 3.600; `state.endingDue()` = `day >= storyEndDay && !flags.endingSeen`.
`openEpilog()` membuka `openScene` bertema senja dengan pelukis
`paintEndingScene()`, membuka bab satu per satu, lalu mengembalikan pilihan.
`game.epilog(force)` yang mencatat `state.finishStory(choice)`; `choice === 'baru'`
= `GameState.clearSave()` + `location.reload()`. Jangan mengulang epilog dengan
`force` dari `sleep()` — pakai `state.endingDue()` supaya tidak muncul dua kali.

**Lencana.** `LENCANA.items` berisi `{id, icon, name, desc, hint, test(st)}`.
`test()` boleh membaca apa saja dari state, tapi **jangan** menyimpan efek di
dalamnya — `checkAchievements()` hanya menambah `flags.lencana` dan memanggil
`pushNote`/`emit('lencana', …)`. Lencana tidak pernah dicabut, walaupun `test()`
kemudian bernilai `false` (mis. tabungan habis lagi).

### 6.6h Dunia hidup: cuaca berefek, barang berfungsi, kabar harian

Tiga lapis yang semuanya dideklarasikan di `data.js`, jadi menambah isi tidak
menyentuh UI:

```
WEATHER_FX    efek cuaca per jam: { walk, mood, energy, wet }
ITEMS[].use   barang mati jadi tombol: baca / merokok / tanam / payung
EVENTS        12 kejadian harian: { id, icon, title, painter, place, text, when, choices }
kejadian.js   openKejadian(game, ev) → Promise<{ choice, aborted }>
```

**Cuaca menyentuh mekanik.** `game.applyWeather(wx, minutes)` dipanggil tiap
frame dari `update()`. Aturannya:

- efek hanya berlaku saat pemain **di luar**
  (`!this.inside && !this.closeUp && !this.sceneScreen`) — di dalam ruangan
  `player.speedMul = 1` dan tidak ada tagihan apa pun;
- `player.speedMul` (0,84 hujan; 0,96 gerimis/berawan) mengalikan kecepatan di
  `wantSpeed()`. Jangan mengubah `speed` mentah — nilai itu juga dipakai animasi;
- mood/energi ditagih **per jam** lewat akumulator `wetMinutes`, bukan per
  frame; 60 detik hujan tidak boleh menguras 3.600 kali;
- `state.hasUmbrella()` memilih `WEATHER_FX.hujanPayung`; payung tidak
  dikonsumsi, cukup ada di `state.inventory`;
- `pushNote` hanya sekali per perubahan cuaca. `wetSig` (`'hujan|true'`) membuang
  penanda itu saat payung dibeli, jadi catatannya ikut berubah.

**Barang yang bisa dipakai.** `game.useItem(id)` satu-satunya router:
`baca → state.readBook()`, `merokok → state.smoke()`, `tanam →
state.placePlant()`, sisanya `state.consume(id)`. Panel Tas merender tombol dari
data (`passive: true` tampil mati dengan label "Dipakai otomatis"), dan semua
metode state mengembalikan `{ ok, msg }` supaya `useItem` bisa langsung
`ui.toast` tanpa menerjemahkan hasil.

Batas yang disengaja (semua di `state.js`, jangan diduplikasi di UI):

| Aksi | Batas | Efek |
| --- | --- | --- |
| baca buku | sekali per hari (`flags.readDay`) | performa +1,5, mood +2, 30 menit |
| merokok | satu batang per hari; `smokeStreak` | mood +5, kesehatan −8; streak ≥ 3 hari menagih −2 kesehatan tiap hari baru |
| tanam | maks 3 pot, **ditolak di kos** | +1 mood tiap hari baru |
| payung | pasif | hujan jadi `hujanPayung` |

**Kabar harian.** `state.rollEvent(force)` dipanggil `onNewDay()`:

- peluang `EVENTS.chance` (0,55) dan jeda `EVENTS.gapDays` (1 hari);
- bibit rng `makeRng(day * 7919 + career.shiftsWorked + 13)` → hari yang sama
  selalu memberi kejadian yang sama (murah diuji, tidak "acak karena frame");
- sebisa mungkin memilih `id` yang belum pernah muncul (`flags.eventLog`);
- syarat per kejadian ada di `when(st)`. **Hati-hati:** `when: () => true` membuat
  kejadian itu selalu terpilih — beri syarat hari minimal (`st.day > 2`) atau
  status (`flags.married`, `flags.childBorn`);
- `state.event = { id, day, done, choice }`; `applyEvent(choiceId)` menjalankan
  `fx` (`money, mood, energy, health, reputation, harmony, minutes, item, cat`),
  mencatat ke `flags.eventLog` (maks `EVENTS.maxLog`) dan menaikkan
  `counts.event` — dipakai lencana "Warga yang Hadir".

Layarnya `kejadian.js`: `openScene` dengan `painter: ev.painter` (semua pelukis
sudah ada di `sceneShell.js`), kartu `.ev-card`, tombol angka 1–3 + Space/Enter,
lalu `.ev-result` dengan `[data-finish]`. `s.eventProbe()` untuk uji.
Pintu masuknya dua: aplikasi 📨 Kabar (`game.openKabar()`, panel ringkasan hari
ini + riwayat) dan hotspot `kos_kabar` di kamar — muncul hanya kalau ada kabar
dan tidak ada ulang tahun yang jatuh tempo (`hotspotList()` memakai satu kunci
cache `day|birthdayDone|event`).

**Pot di rumah.** `homeStatic`/`paintHomeScene` menerima `plants` (0–3) dan
menggambar pot di kiri ruangan. Nilai itu **wajib** ikut kunci cache lapisan
(`home-${tier}-${lookKey}-${kidKey}-${hb}-${plants}`); kalau lupa, pot baru tidak
muncul sampai cache dibuang.

### 6.6i Utang, PHK, acara kota, & aksesibilitas (gelombang E)

Empat modul layar baru memakai kerangka yang sama seperti `kejadian.js`:
`openScene()` + satu pelukis di `sceneShell.js` + kartu `.ev-card`, dan
`miniProbe` supaya bisa diuji tanpa menunggu animasi.

**Utang (`debt.js`).** Dua sumber kebenaran: `state.loan` / `state.kpr`
(`{pokok, total, perDay, days, paid, late, dueDay}`) dan `state.chargeDebt()`
yang dipanggil `onNewDay()`. Yang perlu diingat:

- cicilan yang tidak terbayar **tidak** dihapus; ia menambah `late` dan
  `debtLate()` mengembalikan hari terlambat (dipakai denda 3%/hari dan
  `kolektorToday()`);
- `settleKolektor(id)` menerima `bayar`/`tempo`/`diam`. `diam` menyita satu
  barang (yang termahal) lalu menyisakan uang ≤ Rp 50.000;
- `worstDebt()` dipakai Dompet, `debtBox()` hanya menggambar, dan
  `debtDue(kind)` untuk pertanyaan "masih ada tagihan hari ini?";
- Bang Togar adalah NPC biasa (`npcs.add('togar', …)`) yang jamnya diganti
  `game.syncKolektorNpc()` tiap 30 frame: `[6.5, 21]` saat ada tunggakan,
  `[25, 25]` (jam mustahil) saat lunas. **Jangan** menyembunyikan rig langsung
  — `NPCManager.update()` menghitung ulang `visible` dari jam.

**PHK (`phk.js`).** `state.checkLayoff()` mengembalikan id alasan atau `null`;
`applyLayoff()` menulis `flags.fired`, memotong gaji, menurunkan level, dan
memberi pesangon sesuai pilihan. Syarat kembali: `canRehire()` (3 hari + rep
≥ 30) lalu `rehire()` → `flags.rehirePct = 0.9`. `applyTask()` **wajib**
mengalikan upah dengan `flags.rehirePct` supaya masa percobaan terasa.

**Acara kota (`pasarmalam.js`, `lomba17.js`).** Keduanya membaca hari & jam
dari `PASAR`/`LOMBA` (`marketOpen()`, `lombaOpen()`), dan hotspot-nya disisipkan
`cityHotspots()` hanya saat `…Open() && !…Done()`. Skor mini-gim selalu
diteruskan ke `state.playMarket(id, s)` / `state.playLomba(id, s)` — modul
layar tidak boleh menyentuh `stats` sendiri. `counts.market`/`counts.lomba`
menyimpan berapa kali acara diikuti (lencana).

**Aksesibilitas (`akses.js`).** Setelan disimpan di `state.a11y`
(`text`, `contrast`, `motion`, `bigtouch`), lalu `applyA11y()` memasang kelas
di `<html>` dan `--ui-scale` untuk `zoom`. CSS-nya ada di `index.html`
(blok "aksesibilitas"); `wireAria(ui)` dipanggil sekali saat boot. Uji tanpa
peramban cukup dengan `game.state.setA11y('contrast', true)` lalu periksa
`document.documentElement.className`.

### 6.7 Menambah aplikasi ponsel

Aplikasi ponsel hanya pintu masuk ke panel yang sudah ada — jangan menduplikasi
fitur. Di `game.js`:

```js
// 1) daftar ikon di openPhone()
{ id: 'kabar', icon: '📰', label: 'Kabar', hint: 'Berita kota hari ini' }

// 2) router di phoneApp(id)
case 'kabar': return this.openKabar();
```

Aturan lama tetap: **semua fitur harus bisa dicapai dari HP**.

### 6.8 Menambah prop / material / tekstur

- Prop: fungsi `export function x(w, …)` di `props.js`, tambahkan
  `w.blockCircle(x, z, r)` untuk benda padat, kembalikan mesh.
- Material: tambah entri di objek `M` (`materials.js`) — otomatis memoized dan
  ikut aturan warna post-process. Jangan membuat `MeshStandardMaterial` di
  tempat lain supaya tekstur dan skala UV konsisten.
- Tekstur: fungsi di `textures.js` yang menggambar ke `<canvas>` 2D dan
  mengembalikan `THREE.CanvasTexture`. Wajib aman di `HEADLESS` (Node) —
  `preview.mjs` dan `check.mjs` memuat modul ini tanpa DOM.

### 6.9 Menambah cuaca atau mengubah suasana jam

Efek mekaniknya terpisah di `WEATHER_FX` (`data.js`) — `weather.js` hanya
mengurus visual, `WEATHER_FX` mengurus `walk/mood/energy/wet` per jam. Kalau
menambah jenis cuaca baru, isi **keduanya**; kalau tidak, `applyWeather()` akan
jatuh ke nilai default `cerah` (pemain tidak merasa apa-apa).

`weather.js`: tambah kunci di `WEATHER` dengan bentuk yang sama
(`{ id, name, icon, hint, sunMul, ambMul, fogMul, rain, cloud, tint, expoMul }`),
lalu masukkan ke `ORDER`. `palette.js`: ubah `MOODS` (satu baris per jam) —
`sun`, `sunI`, `amb`, `ambI`, `fog`, `fogD`, `sky`, `exposure`, `cloud`.
`stage.setEnvironment()` yang menyalakan hasilnya; jangan menaruh angka warna
langsung di `stage.js`.

---

## 7. Jebakan yang sudah pernah memakan waktu

| Gejala | Sebab & solusi |
| --- | --- |
| Layar hitam total | Mencampur jalur warna: post-process pakai `NoToneMapping` + `LinearSRGBColorSpace`; tanpa post pakai `ACESFilmic` + `SRGBColorSpace` + exposure 1,12. Pilih satu, jangan campur. |
| Warna aneh / pudar | Jangan interpolasi warna sebagai bilangan bulat hex. Pakai `THREE.Color` per kanal (`mixHex` di `weather.js`, `moodAt` di `palette.js`). |
| `node --check` gagal "duplicate declaration" | `game.js` sudah mengimpor `{ PLACES, MAP }` dari `mapData.js` di baris atas. Cek impor sebelum menambah. |
| `buildings.kos.children` tidak ada | `buildings[id]` = `{ group, parts }`, bukan `Object3D`. `parts` juga bukan grup mesh — pakai `setPartVisible()`. |
| Prop yang ikut bergerak malah menambah tabrakan | Builder `props.js` memanggil `w.block()` / `w.blockCircle()`; untuk kendaraan bergerak dan ruangan close-up berikan konteks kosong `NO_BLOCK` (`{ block(){}, blockCircle(){} }`, lihat `traffic.js`). |
| Lampu kendaraan tidak bisa dimatikan sendiri | Semua bagian mobil berbagi material; pakai kerucut cahaya aditif di tanah untuk efek lampu. |
| Objek yang seharusnya tak tampak tetap ter-render di `preview.mjs` | `traverse()` di preview tidak menghormati `visible` induk. `scene.remove()` grup yang tidak dipakai (lihat `renderInterior`). |
| Ruangan di dalam bangunan kota hilang setelah build | `mergeStaticWorld()` menggabungkan **dan menghapus** mesh asli. Ruangan close-up karena itu dibangun di scene terpisah (studio z ≈ 220), bukan di dalam bangunan. |
| Bundler gagal "top-level await" | `build-single.mjs` membungkus modul dalam fungsi; jangan pakai `await` di tingkat modul. |
| Bundler salah urut | Tambahkan modul ke graf lewat `import` biasa; bundler mengurutkan topologis sendiri. Import melingkar didaftarkan dulu sebelum isi modul. |
| Teks di papan nama buram | `signPanelGeometry()`/`roundedBox()` tidak punya `.parameters`; jangan andalkan itu untuk UV. Pakai `roundedBoxUV()` bila tekstur perlu skala. |
| Frame drop setelah menambah warga | Satu warga = 1 rig 13 skinned mesh. Batas aman ±25 rig di scene, dan hanya yang < 30 m di-update (`CULL_DIST`). |
| Uji `localStorage` selalu gagal | `GameState.save()` mengembalikan `false` tanpa `localStorage` (jsdom Node). Uji dengan `url: 'http://localhost/'`. |
| Kamera "melompat" 200 m saat masuk ruangan | Pindah kamera wajib lewat `ui.fadeThrough()`; kalau tidak, `camRig.smooth` terlihat meluncur dari kota ke studio. |
| Pemain tidak bisa bergerak / posisi jadi `NaN` di dalam ruangan | `room.world.bounds` harus `{minX,maxX,minZ,maxZ}`; bentuk `{x0,x1,z0,z1}` membuat `resolveCircle()` menghasilkan `NaN`. |
| Pemain tersangkut di titik muncul ruangan | `spawn` berada di dalam salah satu kotak `solid` (mis. mesin absen). Geser spawn atau perkecil kotaknya. |
| Kartu tugas tidak bisa diklik | `slotOpen()` butuh `hourFloat` di dalam slot; tugas ke-3 juga menunggu 13.00. Majukan jam (`state.time`) dulu saat menguji. |
| Jam di taskbar tidak bergerak setelah tugas | `applyTask()` memajukan waktu; kalau `finishTask()` tidak dipanggil (mis. `resolve` ganda), `advance()` tidak jalan. Satu tugas = satu `finishTask()`. |
| Puzzle PowerPoint tampil kotak angka, bukan gambar | `slideImage()` butuh Canvas 2D. Di jsdom `getContext()` = `null` → jatuh ke mode angka (normal untuk uji, bukan bug). |
| Uang bertambah dua kali | `applyTask()` membayar **dan** `state.earn()` di tempat lain. Semua upah tugas hanya lewat `applyTask()`. |
| Seluruh hotkey kota mati setelah menambah layar baru | Guard keyboard memakai `this.sceneScreen`. Kalau tertulis `this.scene`, yang diperiksa adalah `THREE.Scene` kota yang **selalu** truthy — input langsung mati. |
| Adegan mancing/makan tidak bisa ditutup / keyboard nyangkut | Listener `keydown` di `fishing.js`/`eating.js` harus dicabut lewat `s.onCleanup()`. Kalau `game.sceneScreen` tidak dikosongkan, hotkey kota juga tetap mati. |
| `getBoundingClientRect()` selalu 0 di jsdom, dan loop 3D tidak jalan | jsdom tanpa WebGL: `Game.update()` tidak pernah dijalankan, jadi jangan menguji perpindahan pemain. Uji plumbing input lewat `game.input.down` dan uji DOM lewat elemen. |
| Latar adegan hitam di jsdom | `HTMLCanvasElement.getContext` = `null` di jsdom → `openScene` melewati pelukis dan hanya memakai latar CSS. Bukan bug; uji logika lewat DOM. |
| Klik/geser piring tidak memakan apa pun | Hit test memakai `getBoundingClientRect()`, yang selalu 0 di jsdom. Uji dengan mengirim `pointerdown` langsung ke elemen `.meal-bite`. |
| Warga/objek kota masih terlihat di latar ruangan | `enterCloseUp()` memanggil `setCityVisible(false)`; kalau menambah kelompok objek baru ke scene, tambahkan juga di situ. |
| Tombol 📷 tidak menyimpan apa pun / album tetap kosong | `paintShot()` dan `api.shot()` sengaja mengembalikan `null` kalau `getContext('2d')` mati (jsdom) atau `toDataURL` melempar. Di Node tidak ada `document`, jadi album hanya bisa diuji di dalam jsdom dengan kanvas tiruan — jangan menambahkan `throw`. |
| Foto membuat adegan lain jadi buram | `makeLayer()` menyimpan cache per ukuran **dan** jam, tetapi isinya maksimal 6 lapisan; memotret banyak ukuran berbeda bisa mengusir lapisan adegan yang sedang tampil. Potret selalu 480×270 dan jangan memotret tiap frame. |
| Buku harian kehilangan halaman lama | `state.notes` hanya 40 catatan terakhir. Halaman **wajib** dirangkum di `onNewDay()` → `closeDiaryPage(prevDay)`; jangan menyusun riwayat dengan membaca `notes` setelahnya. |
| Epilog muncul dua kali / berulang tiap bangun | `state.endingDue()` = `day >= storyEndDay && !flags.endingSeen`. `sleep()` hanya memanggil `epilog()` saat `endingDue()`; `finishStory()` menulis `endingSeen`. Menu memakai `epilog()` tanpa `force` untuk membaca ulang. |
| Lencana muncul berulang-ulang | `checkAchievements()` hanya menambah id yang belum ada di `flags.lencana`; `test()` jangan memanggil `checkAchievements()` lagi (rekursi lewat `bump()`). |
| Hujan tidak terasa / mood terkuras terlalu cepat | Efek cuaca hanya untuk pemain di luar dan ditagih per **jam** lewat `wetMinutes`. Jangan memanggil `state.addStat` tiap frame — 60 detik hujan = 1 jam permainan, bukan 3.600. |
| Kejadian yang sama muncul tiap hari | `when: () => true` membuat kejadian itu selalu memenuhi syarat. Beri syarat minimal (`st.day > 2`) dan biarkan `rollEvent()` memilih yang belum pernah muncul. |
| Pot tanaman tidak muncul di ruangan | `plants` harus ikut kunci cache lapisan `home-…-${plants}`; tanpa itu `paintWithLayer()` mengembalikan lapisan lama. |
| Tombol barang di Tas tidak melakukan apa-apa | Panel memakai `game.useItem(id)`; kalau hanya `state.consume(id)` yang dipanggil, barang ber-`use` (buku/rokok/tanaman) tidak punya efek. |
| Layar adegan E tidak pernah selesai / harness menggantung | `openKolektor()`, `openPhk()`, `pasarMalam()`, `lomba17()` mengembalikan Promise yang baru selesai setelah pemain memilih. Di harness **jangan** `await game.phkScene()`; simpan promise-nya, klik pilihan, baru `await`. |
| Probe mini-gim selalu 0 | `miniProbe()` mengembalikan objek snapshot. Pakai getter (`get taps() { return taps; }`) atau panggil ulang `miniProbe()` setelah mengetuk. |
| Bang Togar tetap hilang walau ada tunggakan | Jam NPC diatur `syncKolektorNpc()` (tiap 30 frame). Di uji, panggil `game.syncKolektorNpc()` langsung; jangan set `npc.visible` manual. |
| Denda utang terasa tidak masuk akal | `debtLate()` menghitung **hari** telat, bukan menit; denda = `round(perDay * BANK.lateFee)` per hari telat, ditagih sekali saat `chargeDebt()`. |
| Kartu dialog menutupi wajah tokoh di pelukis E | Kartu `.ev-card` menempati ±40% kiri layar. Tokoh utama digambar di `w * 0.53` (Togar) dan objek penting dijauhkan dari 0–0,45 `w`. |
| `zoom` CSS membuat HUD melebar keluar layar | `--ui-scale` hanya dipakai `#hud`, `#panel`, `#dialog`, `.overlay-inner`, `.phone`; jangan di `body` (kanvas 3D ikut mengecil dan hit-test meleset). |
| `state.counts` hilang setelah memuat simpanan lama | `counts` disimpan terpisah dari `stats` dan di-`Object.assign` saat `load()`; pembacanya wajib memakai `st.counts?.fish ?? 0`, bukan `st.counts.fish`. |

---

## 8. Alat & verifikasi

Tidak ada GPU di lingkungan pengembangan ini, jadi bukti visual memakai
renderer CPU. **Selalu nyatakan ini apa adanya** saat melaporkan hasil.

```bash
npm run dev              # server statis di :8080 (buka index.html)
npm run build            # dist/karyawan-life-story.html
npm run check            # import + modul + logika state + bundel
npm run preview          # PNG scene game (butuh @napi-rs/canvas)
```

`tools/preview.mjs` — semua opsi:

| Opsi | Arti |
| --- | --- |
| `--scene=city\|game\|char\|interior` | apa yang dirender |
| `--out=/tmp/x.png --w=1100 --h=720` | berkas & ukuran |
| `--tx, --tz, --ty --dist --yaw --pitch --fov` | kamera bebas (city) |
| `--px, --pz --hour --weather` | posisi pemain, jam, cuaca (game) |
| `--room=warung` · `--room=kos` | ruangan close-up / kamar yang bisa dimasuki |
| `--player=1` | tambahkan pemain ke dalam ruangan (uji bingkai kamera) |
| `--preset=mc --pose=walk --phase=0.18 --strip=0,.25,.5,.75` | karakter, pose, fase, strip langkah |
| `--seat --hide=a,b --only=a,b` | duduk di kursi, sembunyikan/tampilkan bagian karakter (uji rig) |
| `--sunAz --sunEl --shadow` | arah matahari & radius bayangan |

Layar adegan (`fishing.js`, `eating.js`) tidak bisa dirender `preview.mjs`
karena seluruhnya DOM. Yang bisa diperiksa tanpa browser adalah **latar**-nya:
`paintWaterScene()` dan `paintWarungScene()` adalah fungsi murni, jadi bisa
dipanggil dengan canvas apa pun (dipakai untuk `docs/layar-*.jpg`):

```js
import { createCanvas } from '@napi-rs/canvas';
import { paintWarungScene } from './src/game/sceneShell.js';
const cv = createCanvas(1200, 700);
paintWarungScene(cv.getContext('2d'), { w: 1200, h: 700, t: 3.2, hour: 19 });
```

Harness jsdom (tanpa GPU, memuat bundel jadi):

```js
import { JSDOM } from '/tmp/tools/node_modules/jsdom/lib/api.js';
const dom = new JSDOM(html, {
  runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/',
  beforeParse(win) { win.HTMLCanvasElement.prototype.getContext = () => null; },
});
await new Promise((r) => setTimeout(r, 6000));
const g = dom.window.__KLS;   // Game
```

Yang bisa diuji lewat jsdom: boot tanpa error, `enterPlace`/`exitCloseUp`,
dialog & panel, `doAction` (uang/energi berubah), pergerakan warga
(`npcs.updateWalker`), simpan/muat. Yang **tidak** bisa: WebGL, gambar akhir,
kinerja nyata.

Angka acuan (diukur di mesin pengembangan):

| Ukuran | Nilai |
| --- | --- |
| `buildCity()` | ±1,5 detik |
| Segitiga statis kota | ±508 ribu |
| Scene game @ 09.30 dengan 23 warga + 6 kendaraan | ±360 ribu |
| Satu ruangan close-up | ±73 ribu |
| Bundel tunggal | ±2,53 MB (skrip ±2,45 MB) |

---

## 9. Konvensi kode

- ES module, `import` relatif dengan ekstensi `.js`; `import * as THREE from '../../vendor/three.module.js'`.
- Komentar & nama fungsi berbahasa Indonesia, istilah teknis tetap Inggris.
- Fungsi builder selalu menerima `w` (`WorldContext`) sebagai argumen pertama.
- Semua material lewat `M`, semua acak lewat `w.rng` atau `makeRng(seed)` agar
  kota deterministik (seed `424242` di `buildCity`).
- Jangan menambah file biner. Gambar dokumentasi (`docs/*.jpg`) dibuat lewat
  `tools/preview.mjs` + `@napi-rs/canvas`.
- Gaya UI: panel/dialog/overlay hanya lewat `UI`; jangan menyentuh DOM langsung
  dari `game.js` kecuali label dunia dan penanda klik.
- Angka penyeimbangan (harga, gaji, jam, kebutuhan promosi) **hanya** di
  `data.js` — jangan disebar ke `game.js`.

---

## 10. Checklist sebelum commit

1. `node tools/check.mjs` → "Semua pemeriksaan lolos."
2. `node tools/build-single.mjs` → `dist/` diperbarui (tidak masuk git).
3. Perubahan visual → render `preview.mjs` minimal satu sudut yang relevan.
4. Perubahan gameplay → jalankan harness jsdom, pastikan tanpa `jsdomError`.
5. Tambah fitur baru? Perbarui: `README.md` (pemain) dan
   `docs/PIPELINE.md` (teknis), lalu tabel di dokumen ini kalau modulnya baru.
6. Commit dengan pesan Indonesia yang menyebut modul yang disentuh.

---

## 11. Kalau ingin melanjutkan yang belum selesai

Bukan janji, hanya keadaan kode saat ini:

- `minigames.js` — `mancing()` masih menyisakan tumpukan cleanup rAF saat
  overlay ditutup dua kali; aman dimainkan, tapi perlu dirapikan.
- Pekerjaan sampingan (`sideJob`) baru tiga jenis (susun stok, masak, kebun);
  jalur "lahan kosong" (`lihat_lahan`) masih berupa pesan.
- Anak & keluarga: `haveChild()` dan `flags.children` sudah ada, belum ada
  adegan/hari besar yang memakainya.
- Tema close-up baru delapan (`warung, minimarket, pasar, klinik, masjid,
  sekolah, gudang, rumah`); `rs` memakai tema klinik.
