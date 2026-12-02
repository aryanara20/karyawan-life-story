# Analisis Mendalam — Karyawan Life Story 3D (Diorama Isometrik)

Dokumen ini adalah hasil pembacaan ulang **Full Data Story** (20 halaman) + README v1.2 + dua build web
sebelumnya (`index.html`, `diorama_3d_isometric_*`), lalu diterjemahkan menjadi keputusan seni &
teknis untuk build baru di repo ini.

---

## 1. Analisis referensi visual (gaya "diorama isometrik cartoon-smooth")

Referensi yang dimaksud bergaya **miniatur/diorama**: dunia terasa seperti maket yang diletakkan di atas
meja, bukan dunia besar yang dilihat dari dalam. Yang membuat gaya ini terasa mahal bukan poligonnya,
tapi 6 hal berikut — semuanya saya jadikan target kualitas:

| # | Prinsip | Cara mewujudkannya di build ini |
|---|---------|--------------------------------|
| 1 | **Kamera miring dari atas (3/4)** | Kamera perspektif FOV sempit (28–32°) di elevasi ~38°, yaw 45°. FOV sempit meniru lensa tele & ortografis → garis vertikal tetap tegak, kedalaman tetap terasa (lebih hidup daripada ortografis murni). |
| 2 | **Komposisi berlapis (foreground–mid–background)** | Diorama punya lapisan: panggung tanah + trotoar (depan), blok bangunan (tengah), sawah & gunung + awan (belakang). Fog tipis memisahkan lapisan. |
| 3 | **Bentuk membulat, tanpa sudut tajam** | Semua kotak memakai *rounded box* (bevel 3–4 segmen), atap genteng dibuat per-genteng melengkung, pohon memakai gumpalan sphere yang di-loft, karakter memakai tabung ber-loft. Sudut tajam hanya untuk detail kecil. |
| 4 | **Palet hangat & "cozy"** | Terakota, krem, kayu, hijau zaitun, aksen kuning CTA. Bayangan tidak hitam (diisi cahaya langit biru lembut + bounce hangat). |
| 5 | **Cahaya matahari rendah + bayangan lembut** | Satu directional sun hangat dengan PCFSoft + shadow bias dirawat, hemisphere sky/ground, fill berlawanan arah, dan rim tipis pada karakter agar terpisah dari latar. |
| 6 | **Tilt-shift / miniature effect** | Pass pasca-render: blur radial di luar pita fokus, vignette, saturasi & kontras ringan. Inilah "resep rahasia" yang membuat render 3D terlihat seperti maket. |

**Karakter** pada referensi punya proporsi dewasa (bukan chibi), kepala agak besar (1:6,5–7,5), tangan
menggantung natural dengan siku sedikit tertekuk, dan langkah kaki yang **menapak** (bukan meluncur).
Karena itu target animasi di sini bukan "primitif bergoyang", tapi siklus jalan dengan **IK kaki**.

---

## 2. Analisis data game (apa yang dikunci, apa yang bisa dibangun)

Dari PDF, aturan yang **sudah dikunci** dan harus dihormati:

- MC: nickname pemain (placeholder `{player_name}`), gender 2 pilihan, karyawan baru
  **PT. Maju Mundur Aman Sentosa**, kota fiktif **Saranjana**, uang awal **Rp 500.000**, harus kos.
- Kota: 17 tempat interaktif, Jalan Utama timur–barat, Alun-Alun di tengah, sungai di selatan,
  sawah di utara. Bukan open world — peta kecil, 1 lokasi = 1 set.
- Karier 5 tingkat: Staff Baru Rp 3,5 jt → Staff Senior 4,2 → Supervisor 5,5 → Manajer 7,5 →
  Boss/Pimpinan 10 jt. Lembur +Rp 50.000/jam (maks 2 jam). Gajian mingguan Rp 875.000 di awal.
- Ekonomi: makan 900k, transport 200k, listrik/air/HP 250k, kos 600k → hidup minimal ±1,95 jt/bln.
- Rumah: kos kecil 600k → kos baik 900k → kontrakan 1,2 jt → kontrakan besar 1,8 jt → rumah 250/350/500 jt.
- Romansa: 10 kandidat (5 cewek: Ama, Selly, Mona, Ilma, Humaira; 5 cowok: Raga, Ardi, Bara, Kanz, Pebri),
  hati 0–10, monogami keras, date butuh ❤4 + Rp 60.000, lamaran ❤10 + Rp 2.000.000,
  kandidat yang tidak dipilih merantau.
- Keluarga: nikah → anak maks 3, kehamilan 3 musim, check-up klinik, lahiran RS Rp 3 jt.
- Akhir: cutscene MC tua di tahun ke-10. Tidak ada game over mendadak.
- Visual bible: diorama isometrik, 3D kartun low-poly halus, kamera terkunci, palet hangat,
  karakter dewasa proporsi ±1:7,5.
- Larangan: bukan clone Warung Life Simulator, tanpa combat, tanpa konten dewasa, tanpa poligami.

**Implikasi desain:** karena kamera terkunci dan kota kecil, seluruh kota bisa dibangun sebagai
**satu diorama utuh** (bukan 17 scene terpisah yang di-load). Perpindahan antar lokasi = berjalan.
Interior hanya untuk 2 tempat yang paling sering dipakai (Kantor & Kos) memakai trik *cutaway*:
atap + dinding depan memudar saat pemain masuk, kamera zoom ke ruangan. Sisanya fasad/terbuka
(warung, pasar, taman memang terbuka secara alami).

**Prioritas fitur build ini (v2.0 "Diorama"):** loop harian penuh + karier + romansa 10 kandidat +
minigame + ekonomi + simpan/muat (v2.1: meja kerja menjadi desktop kantor dengan 3 tugas harian —
mengetik di Mirosof Wot, perkalian di Mirosof Ecel, susun slide di Mirosof Poin; v2.2:
mancing & makan juga jadi layar adegan penuh dengan mini-gim sendiri). Pernikahan/anak/tahun ke-10 sudah disiapkan di struktur data
(usia, tahun ke-10, slot anak) tetapi belum dibuka — sesuai roadmap PDF (keluarga dibangun setelah
loop inti terasa enak).

---

## 3. Analisis teknis: "harusnya pakai Blender"

Permintaan idealnya: model + rig + animasi dibuat di Blender, diekspor glTF, lalu dimuat ke runtime.
**Lingkungan build ini tidak punya Blender maupun GPU/browser**, jadi saya mengambil jalan yang
menghasilkan kualitas setara tanpa aset eksternal, dan tetap kompatibel dengan pipeline Blender nanti:

1. **Rig tulang sungguhan di dalam engine.** Bukan grup mesh yang diputar-putar seperti build lama,
   melainkan `THREE.Skeleton` + `THREE.Bone` + `SkinnedMesh` dengan **bobot kulit (skin weight)**
   yang dihitung per titik. 17 tulang: hips, spine, chest, neck, head, 2×(shoulder, upperArm,
   lowerArm, hand), 2×(upperLeg, lowerLeg, foot). Geometri tubuh di-loft dari profil lingkaran
   di sepanjang rantai tulang, sehingga **lutut dan siku melengkung mulus** (bukan dua tabung
   yang saling menembus).
2. **Animasi prosedural ber-poser** (idle, walk, run, duduk, mengetik, makan, memancing, melambai,
   mengobrol, tidur) dengan **2-bone IK** di kaki: telapak kaki dipatok ke tanah, lutut ditekuk
   sesuai tinggi panggul → tidak ada kaki melayang/tergelincir, dan tumit menggulir saat lepas tanah.
   Ini setara dengan hasil "rig + baked walk cycle" untuk kebutuhan game ini.
3. **Jalur migrasi Blender disiapkan.** Kalau nanti ada aset `.glb` hasil Blender (rig + animasi),
   loader karakter bisa diganti tanpa menyentuh gameplay: kontraknya sama — `root`, `skeleton`,
   `mixer`, dan nama klip `idle/walk/run/sit`. Dokumentasi ada di `docs/PIPELINE.md`.
4. **Semua aset dibuat prosedural** (geometri + tekstur kanvas), jadi repo tetap ringan, offline,
   dan bebas lisensi pihak ketiga. Hanya Three.js (MIT) yang di-vendor.

**Kenapa bukan single-file HTML seperti v1.2?** File 0,8 MB dengan 5.400 baris sulit dirawat dan
sulit diuji. Build ini memakai ES module per-domain + Three.js lokal (tanpa CDN, tanpa bundler
wajib), dan menyediakan `npm run build` untuk menggabungkan semuanya menjadi satu HTML portabel.

---

## 4. Arsitektur & pembagian tanggung jawab

```
index.html                → shell UI (HUD, panel, dialog, loader)
src/core/                 → util, stage (renderer/kamera/cahaya/post), input, audio
src/world/                → palet, geometri, tekstur, terrain, bangunan, properti, layout kota, nav
src/characters/           → rig (skeleton+skinned mesh), animator (IK & pose), library (roster)
src/game/                 → state, ekonomi/karier, romansa, minigame, interaksi, NPC, UI, simpan
tools/preview.mjs         → renderer CPU untuk verifikasi visual tanpa GPU (dipakai saat membangun)
tools/build-single.mjs    → bundel ke dist/karyawan-life-story.html
```

Aturan penting: **modul dunia & karakter tidak menyentuh DOM**. Itulah yang memungkinkan
`tools/preview.mjs` merender scene yang sama persis di Node untuk pemeriksaan visual.

---

## 5. Rencana visual rinci

**Palet (dari visual bible, disampling ulang):** terakota `#c96f4a`, genteng gelap `#9b4a35`,
krem dinding `#f3e2c7`, kayu `#8a5a3b`, hijau daun `#6f9f52`, sawah `#a8c46a`, air `#4f9aa8`,
aksen kuning `#f2c14e`, langit pagi `#ffd9a8` → siang `#bfe3ff` → senja `#ff9e6e` → malam `#26355c`.

**Pencahayaan:** sun mengikuti jam (elevasi & warna berubah: pagi 22°, siang 62°, senja 14°, malam
dibuang dan diganti lampu jalan + lampu jendela). Ambient hemisphere ikut waktu. Emisi jendela
menyala malam. Bayangan: 1 shadow map 2048 (desktop) / 1024 (mobile) yang di-track ke area pandang.

**Pasca-render (satu pass):** ACES filmic + sRGB dikerjakan manual di shader, lalu blur tilt-shift
(9 tap, kekuatan berdasarkan jarak vertikal dari pita fokus), vignette, sedikit saturasi. Bisa
dimatikan lewat menu kualitas (Rendah = tanpa pass, langsung ke kanvas).

**Karakter:** kulit hangat, rambut 3 varian + hijab, kemeja batik MC, lanyard & tas, seragam
kantor, celemek warung, peci untuk warga laki-laki, sepatu + sol krem. Wajah: mata almond dengan
highlight, alis, hidung, mulut, blush tipis. Kedipan & pandangan mata prosedural.

---

## 6. Anggaran performa

| Item | Target |
|---|---|
| Draw call | < 220 setelah penggabungan statis per-material |
| Triangle | < 350k di layar |
| Tekstur | 8–12 tekstur kanvas 256–512 px, repeat |
| Shadow | 1 directional, 2048 desktop / 1024 mobile, `shadow.autoUpdate=false` saat statis |
| Animasi | 1 rig × 17 tulang × ±20 NPC; update pose di-throttle untuk NPC jauh |
| Mobile | pixelRatio ≤ 1,5, post-pass dimatikan, bayangan dipertahankan 1024 |

---

## 7. Batasan yang saya nyatakan terbuka

1. Tidak ada Blender di lingkungan ini → rig dibuat setara di engine (lihat §3), bukan `.blend`.
2. Tidak ada GPU/browser di lingkungan ini → verifikasi visual dilakukan dengan renderer CPU
   (`tools/preview.mjs`) pada scene yang sama; hasil akhir tetap perlu dilihat di browser pengguna.
3. Animasi wajah (mimik) masih prosedural sederhana, belum blendshape.
4. Musik latar belum ada; hanya efek suara sintetis WebAudio.
5. Pernikahan–anak–cutscene tahun ke-10 belum dibuka (struktur data & aturan sudah disiapkan).
