# Pipeline: dari kode ke diorama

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
