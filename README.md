# Karyawan Life Story — Saranjana

Simulasi kehidupan bergaya **diorama 3D isometrik** di kota kecil Saranjana.
Kamu anak rantau dengan satu koper dan Rp500.000: masuk kerja jam 8, naik jabatan,
makan di warung, menabung, dan mungkin menemukan seseorang untuk pulang.

![Tampilan permainan: Jalan Utama Saranjana, kantor PT. Maju Mundur Aman Sentosa, dan pemain di trotoar](docs/game-view.jpg)

Seluruh dunia — tanah, jalan, rumah, pohon, mobil, sampai karakter ber-rig —
**dibangkitkan dari kode**. Tidak ada model 3D, tekstur, atau suara pihak ketiga.
Satu-satunya pustaka eksternal adalah Three.js (MIT), di-*vendor* di `vendor/`.

---

## Cara memainkan

**Cepat:** buka `dist/karyawan-life-story.html` (satu berkas, jalan lewat `file://`).

**Dari sumber** (perlu server lokal karena memakai ES module):

```bash
npm run dev        # http://localhost:8080
```

Sebelum memainkan ulang setelah mengubah kode, bangun ulang bundel:

```bash
npm run build      # → dist/karyawan-life-story.html
```

### Kontrol

| Aksi | Tombol |
| --- | --- |
| Jalan | `WASD` / panah, atau klik tanah |
| Lari | `Shift` |
| Interaksi / bicara | `E` |
| Tas · Hubungan · Karier · Bantuan | `I` · `R` · `K` · `H` |
| Menu (simpan/muat) | `Esc` |

HUD juga bisa disentuh (layar sentuh): tombol di kanan bawah.

---

## Siklus permainan

1. **Pagi (06.00–08.00)** — bangun di kos, sarapan di warung, jalan ke kantor.
2. **Absen sebelum 08.30** di mesin absen. Terlambat = reputasi turun, tidak dibayar.
3. **Kerja (08.00–17.00)** — minigim rekap: klik angka berurutan secepat mungkin.
   Hasil rekap menentukan performa dan bonus harian.
4. **Sore & malam** — makan, memancing di sungai, bantu warung, kencan, atau belajar.
5. **Tidur** di kasur kos → hari baru, energi pulih, biaya hidup dipotong tiap 30 hari.

**Statistik:** Uang · Energi · Mood · Kesehatan · Reputasi.
Energi habis membuatmu tidak bisa kerja; mood rendah membuat hati orang susah naik.

### Karier

Lima tingkat, gaji bulanan sesuai dokumen desain:

| Tingkat | Jabatan | Gaji | Syarat performa |
| --- | --- | --- | --- |
| 0 | Karyawan Harian | Rp3.500.000 | — |
| 1 | Staf Tetap | Rp4.200.000 | 62 |
| 2 | Staf Senior | Rp5.500.000 | 74 |
| 3 | Supervisor | Rp7.500.000 | 84 |
| 4 | Manajer Operasional | Rp10.000.000 | 92 |

Gaji dibayar **per shift** (gaji/22) supaya arus kas harian terasa.
Lembur Rp50.000/jam, maksimal 2 jam per hari. Bos **Zukerbek** menawarkan
promosi sendiri kalau performa dan reputasi sudah cukup — atau kamu bisa
menghadapnya di ruangannya.

### Romansa

Sepuluh kandidat dengan jam kerja, selera hadiah, dan kepribadian masing-masing:
Ama (perawat), Selly (warung), Mona (admin), Ilma (supervisor), Humaira (guru),
Raga (sopir), Ardi (gudang), Bara (montir), Kanz (desainer), Pebri (koki).

* Bicara sekali per hari = +1 hati; hadiah yang tepat = +2.
* Hati ≥ 4 membuka kencan (Rp60.000, tiga adegan dengan pilihan).
* Hati 10 + Rp2.000.000 = lamaran; Rp6.000.000 = menikah; maksimal **tiga anak**.
* **Monogami ketat**: setelah berpasangan, kandidat lain mentok di 4 hati.
* Kandidat yang tidak pernah didekati akan pindah dari Saranjana setelah satu musim.

### Side job & mini-gim

* **Susun kata** — rekap gudang (upah per kata benar).
* **Memancing** — timing bar di sungai/dermaga; hasilnya dijual.
* **Masak** — ingat urutan bahan untuk warung Selly.
* **Berkebun** di sawah, bantu sekolah untuk reputasi, periksa klinik untuk kesehatan.

---

## Dunia

Diorama satu kesatuan ±84×78 m: Jalan Utama, alun-alun berpendopo, kantor,
gudang, pasar, sekolah, masjid, klinik, minimarket, warung, kos, kontrakan,
sawah di utara, sungai + dermaga di selatan, taman kota. 24 titik interaksi,
16 label tempat, 16 warga yang hidup sesuai jam.

**Kamera** perspektif FOV 29° (efek tele/ngecilkan distorsi), pitch 33°, yaw 26°,
terkunci mengikuti pemain. Saat masuk kos/kantor, atap & dinding depan
disembunyikan (cutaway) dan kamera mendekat.

**Karakter** memakai rangka tulang sungguhan: 19 `Bone` + `SkinnedMesh`,
bobot kulit diblending di sekitar sendi, dan animasi prosedural dengan
**IK dua-tulang** untuk kaki — jadi tumit menapak, lutut menekuk, dan lengan
mengayun berlawanan dengan langkah. Klip: idle, walk, run, sit, mengetik,
makan, memancing, bicara, melambai, mengangkat barang, kerja, menelepon.

---

## Struktur proyek

```
index.html               kerangka + seluruh CSS
src/core/util.js         matematika, RNG, format
src/core/stage.js        renderer, kamera diorama, cahaya, post-process
src/world/               palet, tekstur kanvas, material, geometri, terrain,
                         props, bangunan, penggabungan statis, tata letak kota
src/characters/rig.js    rig 19 tulang + pembentukan tubuh (loft + skin weight)
src/characters/animator.js  pose prosedural + IK kaki + kedip mata
src/game/data.js         seluruh data desain (karier, kandidat, item, resep)
src/game/state.js        aturan permainan, waktu, ekonomi, simpan/muat
src/game/player.js       gerak, tabrakan, interaksi
src/game/npcs.js         warga: jadwal, mengembara, menoleh ke pemain
src/game/ui.js           HUD, dialog, panel
src/game/minigames.js    susun kata, memancing, masak, rekap kerja
src/game/game.js         perakitan & loop utama
tools/preview.mjs        render CPU (tanpa GPU) untuk memeriksa kota/karakter
tools/build-single.mjs   bundler mini → satu berkas HTML
tools/check.mjs          pemeriksaan import, logika, dan bundel
```

### Alat pengembangan

```bash
node tools/preview.mjs --scene=game  --out=/tmp/game.png      # tampilan kamera game
node tools/preview.mjs --scene=city  --out=/tmp/city.png      # seluruh kota
node tools/preview.mjs --scene=char --preset=selly --pose=walk --out=/tmp/c.png
node tools/preview.mjs --scene=char --strip=0,0.25,0.5,0.75   # siklus langkah
node tools/check.mjs                                          # uji cepat
```

`preview.mjs` merender dengan rasterizer JS sendiri, jadi bisa dipakai di mesin
tanpa GPU. Detail arsitektur ada di [`docs/PIPELINE.md`](docs/PIPELINE.md);
analisis awal & batasan lingkup ada di [`ANALYSIS.md`](ANALYSIS.md).

---

## Batasan yang diketahui

* **Belum ada suara** — butuh berkas audio; sengaja tidak dibuat agar repo bebas aset.
* **Pernikahan/anak/ending tahun ke-10** sudah ada mekaniknya, tetapi perayaannya
  masih berupa teks, bukan adegan khusus.
* Interaksi memakai menu + jarak, belum ada objek yang bisa diangkat/dipindah.
* Belum ada cuaca hujan (hanya siklus siang–malam).
* Perangkat sangat lama tanpa WebGL2 akan melihat pesan fallback.

## Lisensi & orisinalitas

MIT untuk kode. Three.js © three.js authors (MIT, lihat `vendor/THREE-LICENSE.txt`).
Semua nama, tokoh, dan tempat orisinal untuk proyek ini: tidak ada aset, nama,
atau mekanik yang diambil dari *Warung Life Simulator* atau karya lain.
Tidak ada pertarungan, dunia terbuka, atau konten dewasa.
