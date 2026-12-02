# Pipeline: dari kode ke diorama

> Catatan: dokumen ini menjelaskan **cara gambar dibuat**. Untuk peta modul,
> API, dan resep menambah isi game, lihat [`PENGEMBANGAN.md`](PENGEMBANGAN.md).

Semua isi dunia dibangkitkan saat halaman dimuat (±1–2 detik), lalu digabung
menjadi beberapa ratus mesh agar ringan. Tidak ada berkas model, tekstur,
atau audio di repo — hanya kode dan Three.js.

```
palette.js ──▶ textures.js ──▶ materials.js ─┐
                                             ├─▶ buildings.js / props.js / terrain.js
geometry.js (loft, weld, merge) ─────────────┘            │
                                                          ▼
mapData.js (tata letak) ───────────────────────▶ layout.js (buildCity)
                                                          │
                                              mergeStatic.js (batching)
                                                          ▼
                                             stage.js (renderer + kamera + post)
                                                          │
rig.js ──▶ animator.js ──▶ player.js / npcs.js ──▶ game.js (loop + aturan)
```

## 1. Warna & tekstur

`palette.js` menyimpan satu-satunya sumber warna (rumput, genteng, aspal,
kayu, air, dst.) dan `MOODS` untuk cuaca/waktu. `textures.js` menggambar
tekstur dengan canvas 2D: sirap, plester, beton, aspal, paving, keramik,
kain batik, papan nama (`signTex`), dan papan kayu. Di Node, `document.createElement`
diganti shim `@napi-rs/canvas` supaya preview tetap bisa merender.

Tekstur papan nama memakai `measureText` untuk mengecilkan huruf sampai muat —
tanpa itu, teks panjang seperti "PT. MAJU MUNDUR AMAN SENTOSA" terpotong.

## 2. Geometri

`geometry.js` menyediakan:

* `roundedBox` / `blobGeometry` — bentuk membulat untuk prop & karakter,
* `weldGeometry` — normals halus (tanpa itu semuanya terlihat faceted),
* `mergeGeometries` + `StaticBatcher` — penggabungan per material,
* `roofGable` / `roofHip` — atap genteng melengkung dengan lisplang,
* `signPanelGeometry` — panel papan nama dengan UV 0..1 supaya teks tidak melar.

## 3. Bangunan & prop

`buildings.js` membangun rumah, kantor, gudang, kos, warung, minimarket,
pasar, masjid, sekolah, klinik, dan rumah sakit dengan pola yang sama:
pondasi → dinding + kusen → atap → detail fasad (`facadeTrim`) → barang di atap
(`roofDetails`). Kantor dan kos punya grup `roof` / `front` / `interior`
terpisah sehingga bisa dibuka sebagai *cutaway* saat pemain masuk.

`props.js` mengisi jalan: lampu, pohon kelapa (pelepah sebagai pita terlipat),
pohon rindang, motor, mobil pikap, bangku, tong sampah, dan papan nama jalan.

## 4. Penggabungan

`mergeStatic.js` mengelompokkan mesh per (material × bagian bangunan), lalu
menggabungkannya menjadi satu mesh. Hasil akhir: ±180 mesh dari ±1.900 mesh
awal, ±182 ribu segitiga. Bagian bangunan tetap bisa disembunyikan karena
mesh gabungan dicatat per grup bagian (`w.partMeshes`).

## 5. Karakter

`rig.js` membangun 19 tulang:

```
hips → spine → chest → neck → head
chest → shoulder.L/R → upperArm → lowerArm → hand
hips  → upperLeg.L/R → lowerLeg → foot
```

Tubuh dibentuk dengan **loft** dari profil melingkar di sepanjang rantai tulang.
Setiap titik mendapat `skinIndex` + `skinWeight`; bobot di sekitar sendi
diblending (smoothstep) sehingga siku dan lutut melengkung mulus, bukan patah.
Rambut, mata, kacamata, dan aksesori menempel ke tulang kepala/dada.

`animator.js` menyusun pose tiap frame, lalu menyelesaikan **IK dua tulang**
untuk kaki: target pergelangan kaki dihitung dari fase langkah (cos untuk
maju-mundur, kurva angkat untuk ayunan), lalu sudut paha dan lutut dihitung
dengan hukum kosinus. Tumit menapak saat menapak, lutut menekuk saat mengayun,
dan telapak kaki selalu mendatar. Pose dihaluskan antar-klip (`blend`), mata
berkedip, mulut bergerak saat bicara/makan.

Catatan teknis: rig memakai mode bind bawaan (`attached`) agar transformasi
`root` (posisi karakter di dunia) tidak terhitung dua kali. `tools/preview.mjs`
mengikuti aturan yang sama, sehingga preview CPU cocok dengan hasil GPU.

## 6. Kamera & post-process

Kamera perspektif FOV 29°, pitch 33°, yaw 26°, jarak 36 m, mengikuti pemain
dengan pelunakan. Saat di dalam ruangan jaraknya mengecil (17–20 m) sementara
atap & dinding depan disembunyikan.

`stage.js` merender ke render target HDR, lalu satu quad shader mengerjakan:
penguatan eksposur → ACES tone mapping → saturasi → kontras → **tilt-shift**
vertikal (12 tap, membuat kota terlihat miniatur) → vignette → sRGB.
Pada kualitas rendah / perangkat mobile, post-process dimatikan dan tone mapping
memakai jalur bawaan renderer (`ACESFilmicToneMapping` + `SRGBColorSpace`,
eksposur 1,12). Kedua jalur tidak boleh dicampur: memakai ACES dua kali atau
keluaran linear adalah penyebab layar gelap. Ada jaring pengaman: bila hasil
frame ke-6 hitam total (shader gagal di GPU tertentu), post-process otomatis
dimatikan dan jalur langsung dipasang.

### 6b. Cuaca & waktu

`palette.js` menyimpan 10 baris `MOODS` (jam 0, 5, 6.5, 9, 12, 15, 17.5, 19,
21, 24) berisi warna matahari, hemisfer, langit, kabut, kerapatan kabut, dan
eksposur. `moodAt(hour)` menginterpolasi **per kanal** (mencampur nilai hex
bulat membuat kanal biru "pinjam" dari kanal hijau sehingga warna jadi aneh).

`weather.js` memilih keadaan berikutnya secara acak terbobot, menyimpan sisa
durasi 2–5 jam game, dan memblending `sunMul/ambMul/fogMul/rain/cloud/tint/
expoMul` selama ±0,55 jam game. `stage.setEnvironment(hour, weather)` menggabung
keduanya menjadi nilai target; `updateEnvironment(dt)` menghaluskan nilai itu
agar perubahan cahaya terasa mengalir, bukan melompat. Lampu jalan mengikuti
`isNight()` lewat `Game.updateNightLights()`.

Alat bantu: `node tools/preview.mjs --scene=game --hour=21 --weather=hujan`
memakai palet yang sama sehingga bisa dipakai memeriksa malam & hujan tanpa GPU.

## 6c. Peta, ponsel, dan lalu-lintas

**Peta** (`src/game/minimap.js`) tidak memakai Three.js sama sekali: gambar 2D
dihasilkan dari data yang sama dengan dunia (`MAP`, `PLACES` di `mapData.js`),
jadi tidak mungkin melenceng dari tata letak. Satu fungsi `drawCityMap()` dipakai
dua kali — mini-map HUD (fokus 52 m, 12 fps) dan panel peta penuh (seluruh kota,
label, skala, jarak & arah). Kalau Canvas 2D mati, panel menampilkan pesan dan
game tetap jalan.

**Ponsel** (`UI.phone()` + `Game.openPhone()`) adalah overlay berisi grid
aplikasi; setiap aplikasi memanggil panel yang sudah ada, sehingga fitur lama
tidak diduplikasi. Status bar memakai jam, cuaca, dan energi sebagai baterai.

**Lalu-lintas** (`src/game/traffic.js`) membangun kendaraan dengan builder
`props.js` memakai konteks dunia palsu (`block()` kosong) supaya tidak menambah
tabrakan diam. Lajur: timur di z = 3,6 dan barat di z = 6,3 (kiri sesuai aturan
Indonesia, dan bebas tiang lampu di z = 2,1 / 8,0). Kendaraan mengerem bila
pemain berada < 4,5 m di depannya, lalu berbalik di tepi peta.

**Warga berute** ada di `npcs.js` (`WALKERS`). Setiap titik rute digeser dengan
`findFreeSpot()` saat dibuat, dan saat berjalan warga mencoba posisi lurus lalu
beberapa geseran tegak lurus (0,55–1,7 m) sebelum melewati titik rute — jadi
mereka mengelak pohon, tiang, pemain, dan warga lain tanpa pathfinding mahal.

## 6d. Bangunan "penuh" + tampilan dalam (close-up)

Dulu kos dan kantor dipotong atapnya supaya kamera bisa melihat ke dalam.
Sekarang arahnya dibalik: **semua bangunan tetap berdiri utuh** (dinding, atap,
pintu, dan jendela tidak pernah dihilangkan), dan yang berpindah adalah kamera.

* `src/world/buildings.js` tidak lagi dipakai untuk cutaway. `mergeStaticWorld()`
  tetap menggabungkan setiap mesh statis menjadi batch per-material, jadi tidak
  ada geometri yang "dipotong" dari kota.
* `src/world/interiors.js` membangun **ruangan diorama** untuk sepuluh tempat
  yang tidak bisa dimasuki (warung, minimarket, pasar, klinik, masjid, sekolah,
  gudang, kontrakan, rumah Pak RT, rumah sakit) di sebuah *studio* tersembunyi
  pada z ≈ 220 — 3 ruangan per baris, jarak 28 m. Semua grup `visible = false`
  sampai dipakai, jadi tidak ada biaya render saat bermain di kota.
* Satu tema per jenis ruang (`THEMES`): konter + rak piring + kompor + meja
  (warung), gondola + kasir + kulkas minuman (minimarket), tiga los beratap
  terpal (pasar), ranjang periksa + lemari obat (klinik), mimbar + mihrab +
  sajadah bergaris (masjid), papan tulis + bangku (sekolah), rak palet + troli
  (gudang), sofa + TV + dapur (rumah). Dinding, lantai, dan plafon-lampu dibuat
  oleh `shell()`; sisi depan sengaja terbuka agar kamera close-up bisa masuk.
* **Kamar kos & kantor** dibangun terpisah di studio yang sama (`ENTERABLE`):
  ruangan 5,2×4,4 m dan 8,6×6,4 m dengan perabot penuh, plus daftar tabrakan
  perabot dan hotspot di dalam ruangan (kasur, meja, mesin absen, meja bos,
  pantry, pintu). Saat masuk, pemain dipindah ke `room.spawn`, `player.world`
  ditukar ke dunia kecil ruangan itu (`room.world`), dan `player.room` dibatasi
  pada kotak ruangan — jadi pemain berjalan di dalam kamar, tidak bisa menembus
  dinding, dan kota tetap tersembunyi.
* Alur di `game.js`: `enterPlace(id)` → `rooms[id].enterable` ?
  `enterRoom(id)` : `enterCloseUp(id)`. Close-up memindahkan `camRig` ke tengah
  ruangan (jarak 15–18 m, pitch 40°) dan menampilkan bilah aksi
  (`UI.closeUp()`). Keduanya membungkus perpindahan dengan `UI.fadeThrough()`
  supaya tidak terasa melompat 300+ m, dan menyembunyikan kota lewat
  `setCityVisible(false)`.
* Saat berada di dalam ruangan, kamera tidak menempel ke pemain: `cameraFocus()`
  memakai campuran 55 % titik tengah ruangan + 45 % pemain, supaya ruangan tetap
  terbingkai. Mini-map dan panel peta memakai `mapPos()` (posisi pintu di kota),
  bukan koordinat studio.
* Aksi di dalam ruangan diambil dari hotspot tempat itu (`placeActions()`),
  jadi tombol "belanja", "makan", "ibadah", dan seterusnya tetap memakai
  `doAction()` yang sama — tidak ada logika game yang diduplikasi.
* Verifikasi tanpa GPU: `node tools/preview.mjs --scene=interior --room=warung`
  merender satu ruangan dengan kamera close-up yang sama seperti di game
  (lihat `docs/tampilan-dalam.jpg`).

## 6e. Meja kerja: papan tugas harian

Dulu tombol **Kerja** langsung menjalankan satu mini-gim rekap angka. Sekarang
meja kerja membuka **layar komputer**: desktop penuh berisi taskbar, ikon
aplikasi, dan jendela — lalu di dalamnya ada papan tugas harian.

* Tiga tugas per hari: dua di sesi pagi (08.00–10.00 dan 10.00–12.00) dan satu
  di sesi siang (13.00–15.00) setelah istirahat 12.00–13.00. Datanya
  `WORK_SLOTS` + `WORK_BREAK` di `data.js`.
* Setiap tugas terikat satu aplikasi dan satu mini-gim
  (`WORK_APPS`, `WORK_TASK_POOL`):
  * **Mirosof Wot** (parodi Word) — mengetik cepat. Halaman dokumen menyorot huruf benar
    (biru) dan salah (merah), ada akurasi, kata/menit, dan batas 60 detik.
  * **Mirosof Ecel** (parodi Excel) — 8 baris lembar kerja berisi perkalian; jawaban diisi
    di sel C, benar/salah diwarnai, batas 90 detik.
  * **Mirosof Poin** (parodi PowerPoint) — enam potongan slide hasil render kanvas
    (`slideImage()`) diacak, ditukar dengan klik dua kali, batas 90 detik.
* Satu tugas memakan **2 jam game** (`state.advance(120)`), dipotong setelah
  tugas dinyatakan selesai supaya jam di taskbar ikut bergerak.
* Aturan ekonomi tetap di `game.js`, bukan di UI: `applyTask(task, i, quality)`
  membayar `gaji/22/3 × (0,55 + 0,5 × mutu)`, energi −7, performa +0,8…+4,
  reputasi +0,3…+1,2. Kalau ketiga tugas selesai, `shiftsWorked` bertambah,
  bonus rekap 25 % gaji harian masuk, dan `canPromote()` diperiksa —
  dialog naik jabatan muncul setelah pemain berdiri dari meja.
* `GameState` menyimpan `jobs = { day, tasks }` dan mengacaknya per hari lewat
  `makeDailyTasks(day, makeRng(...))`, jadi memuat ulang save tidak mengubah
  daftar tugas hari itu. Hobi lain (`workShift()`) tetap ada untuk kode lama,
  tetapi `work()` tidak lagi memakainya.
* Desktop dibuat murni dari DOM + CSS (`src/game/desktop.js`), tanpa aset luar,
  dan memakai `ui.overlay()` sehingga input kota otomatis terkunci
  (`isOverlayOpen()` → `modalOpen`). Saat desktop terbuka, `Game.desktop`
  diisi, dan semua panel/HP/peta menolak dibuka; `Esc` menutup jendela
  aplikasi dulu, baru menawarkan berdiri dari meja.
* Tanpa GPU tetap bisa diuji: `dist/` dijalankan di jsdom, klik papan tugas,
  ketik teks target lewat event `keydown`, isi sel Excel, tukar potongan
  PowerPoint — semua hasilnya diperiksa langsung dari `state`.

## 6f. Adegan layar: memancing & makan

Dua aksi ini memakai kerangka layar penuh yang sama dengan desktop kantor
(`sceneShell.js`): bilah judul, panggung, bilah kaki, dan latar `<canvas>`
yang dilukis prosedural — tidak ada berkas gambar.

* **Latar** dibuat fungsi murni bergaya kartun: `paintWaterScene()` (langit +
  bukit + air beriak + dermaga + perahu + teratai), `paintWarungScene()` (dinding
  bambu, lampu gantung, papan menu, rak, meja kayu, uap makanan), dan
  `paintDeskScene()` (ruang kantor + monitor + papan ketik untuk meja kerja).
  Semuanya menerima `hour` dari `state.hourFloat`, jadi senja berwarna jingga
  dan malam lebih gelap; lapisan statis di-cache `makeLayer()` sehingga hanya
  bagian hidup (kilau, uap, riak) yang dilukis ulang.
* **Memancing** (`fishing.js`): lempar → tunggu (`FISH_BITE.waitMin…waitMax`)
  → tanda ❗ + pelampung menyelam → jendela 1,15 detik untuk menekan ANGKAT
  (tombol, Spasi, atau klik air). Kena = ikan diangkat, berat & harga diacak
  dari `FISH_TABLE`, langsung dijual lewat `game.sellFish()`. Telat = lepas,
  terlalu cepat = terkejut. Tiap lemparan memanggil `game.fishCast()`
  (20 menit game, energi −2).
* **Makan** (`eating.js`): piring DOM berisi 8 suapan; `pointerdown/pointermove`
  di piring menyapu suapan terdekat (radius ±6 px), animasi mengecil + 4 remah
  CSS. Setelah licin, tombol **Bayar** aktif → `game.payMeal(meal)`. Uang
  kurang → tombol "akui ke Selly" (reputasi −2).
* Semua aturan ekonomi tetap di `game.js`; scene hanya memanggil
  `fishCast()`, `sellFish()`, `payMeal()` dan mengembalikan hasil lewat
  `resolve()`.

## 7. Bundling

`tools/build-single.mjs` adalah bundler mini tanpa dependensi:

1. Telusuri `import` dari `src/game/game.js` secara rekursif.
2. Setiap modul dibungkus IIFE yang mengembalikan objek ekspornya
   (`__mods["path"] = (function(){ … return {…} })()`).
3. `import`/`export` ditulis ulang sesuai tabel `__mods`; modul dievaluasi
   dalam urutan topologis (dependensi dulu).
4. Skrip hasil disisipkan ke `index.html` menggantikan tag `<script type="module">`.

Hasilnya satu berkas ±1,6 MB (mayoritas Three.js) yang bisa dibuka langsung
tanpa server.

## 8. Pemeriksaan

`tools/check.mjs` memverifikasi: semua `import` relatif valid, modul inti
dapat dimuat di Node, logika `GameState` berjalan (uang awal, absen, gaji,
belanja, hadiah, tidur), dan bundel dapat dibangun + lolos `node --check`.
