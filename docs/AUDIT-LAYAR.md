# Audit: aktivitas mana yang layak jadi layar penuh

Dokumen ini menjawab satu pertanyaan: setelah memancing, makan, meja kerja,
bantu masak, susun stok, berkebun, periksa, kencan, santai, ibadah, bantu guru,
pernikahan, dan rumah tangga dibuat
**selayar penuh
bergaya kartun** (bukan dialog kecil), aktivitas lain mana yang bisa
diperlakukan sama — dan mana yang sebaiknya tetap seperti sekarang.

Sumber kebenaran daftar aksi: `src/world/layout.js` (hotspot kota) dan
`src/world/interiors.js` (hotspot dalam ruangan), perilakunya di `doAction()` pada
`src/game/game.js`.

## 1. Kriteria "layak selayar"

Sebuah aksi pantas mendapat layar penuh kalau memenuhi **minimal tiga** dari lima:

1. **Memakan waktu** — ≥ 30 menit game. Adegan 5 menit cuma bikin klik tambahan.
2. **Ada keputusan atau risiko** — harga, energi, jendela waktu, peluang gagal.
   Tanpa risiko, layar penuh cuma animasi.
3. **Punya tempat yang khas** — kalau latarnya bisa dilukis berbeda dari tempat
   lain (dermaga, dapur, gudang), layar penuh menambah rasa "di sana".
4. **Sekarang terasa seperti menu** — toast/panel yang muncul lalu hilang.
5. **Bisa dipakai berulang** — minimal 2–3 kali per hari game, jadi biaya
   seninya terbayar.

## 2. Yang sudah selayar penuh

| Aksi | Hotspot | Berkas | Latar lukis | Catatan |
| --- | --- | --- | --- | --- |
| `kerja` (Meja Kerja) | `kantor_desk` | `desktop.js` | `paintDeskScene()` — ruang kantor + monitor | Papan tugas + Wot/Ecel/Poin, 1 tugas = 2 jam |
| `mancing` | `sungai_pier`, `taman_pond` | `fishing.js` | `paintWaterScene()` — dermaga & air | 20 menit/lemparan, jendela angkat 1,15 dtk |
| `makan` | `warung_counter` | `eating.js` | `paintWarungScene()` — warung Selly | 8 suapan, 20 menit, bayar di akhir |
| `sidejob` (Bantu Masak) | `warung_counter` | `masak.js` | `paintKitchenScene()` — dapur warung | Ingat 4 bahan, 3 pesanan, 60 menit |
| `susun_stok` | `gudang_dock` | `susun.js` | `paintStorageScene()` — gudang | Tempel label 3 krat, 60 menit |
| `berkebun` | `sawah_main` | `kebun.js` | `paintFarmScene()` — sawah | Siram/panen 3 petak, usir hama, 50 menit |
| `checkup` (Periksa) | `klinik_main`, `rs_main` | `periksa.js` | `paintClinicScene()` — ruang periksa | 3 pengukuran, pulih 10–40, 40/45 menit |
| `date` (Kencan) | `alun_pendopo`, `taman_bench` | `kencan.js` | `paintDateScene()` — lesehan alun-alun / taman | 3 giliran, ❤ +1…+7, Rp60.000, 90 menit |
| `santai` (Santai) | `alun_pendopo`, `taman_bench`, `sawah_main` | `santai.js` | `paintRestScene()` — bangku taman/pendopo (sawah: `paintFarmScene()`) | 3 tarikan napas, mood +5…+12, 45 menit |
| `ibadah` (Ibadah) | `masjid_main` | `ibadah.js` | `paintMosqueScene()` — dalam masjid | 3 tahap diam, mood +7, kesehatan +2, 30 menit |
| `bantu_guru` (Bantu Guru) | `sekolah_main` | `sekolah.js` | `paintClassroomScene()` — ruang kelas | 3 soal, reputasi +2…+5, mood +4, 60 menit |
| `rumah` (Pulang) | `kos_family`, app HP 🏡, panel Tinggal | `rumah.js` | `paintHomeScene()` — ruang tamu + pasangan + anak | Sapaan → cara menyambut → makan malam → main dengan anak; kerukunan ±, mood ±, 15–65 menit |
| pernikahan (dialog pasangan) | — (dialog `Bicarakan pernikahan`) | `pernikahan.js` | `paintWeddingScene()` — pendopo penuh tamu | Dua langkah: besarnya pesta + janji; Rp3–12 jt, 120 menit, reputasi/mood/kerukunan |
| panduan hari pertama | — (otomatis sekali) | `onboarding.js` | `paintOnboardingScene()` — subuh dari jendela kos | 3 halaman: jalan & kamera, absen, pulang & tidur. Sesudahnya 3 chip tujuan di HUD mencentang sendiri |
| lamaran | Lamaran → `lamaran.js` | `lamaran.js` | `paintLamaranScene()` — senja, lampion, cincin | Tempat (3, Rp2–3 jt) → satu kalimat (nada pas = bonus, nada salah = minta waktu 2 hari) |
| ulang tahun anak | hotspot 🎂 di kamar saat jatuh tempo | `ulangtahun.js` | `paintBirthdayScene()` — ruang tamu, kue, lilin | Kue (3) → cara merayakan (3); mood/kerukunan/reputasi, `flags.birthdayDone` |
| epilog 10 tahun | otomatis setelah tidur di hari ke-3.600, atau menu | `epilog.js` | `paintEndingScene()` — atap kos saat senja, siluet kota | Empat bab dibuka satu per satu (kerja, rumah, keluarga, kota) → penutup + 6 angka → *lanjut main* / *mulai cerita baru* |
| kabar harian (12 kejadian) | hotspot 📨 di kamar (saat ada kabar), app HP 📨 Kabar | `kejadian.js` | pelukis yang sudah ada sesuai `EVENTS.painter` (ruang tamu, warung, sungai, taman, masjid, klinik, sawah, dapur) | Kartu `.ev-card`: judul + tempat + teks + 2–3 pilihan (klik / **1–3** / Spasi-Enter) → kartu hasil `Lanjut`; `state.applyEvent()` menulis efek & riwayat |

| kolektor (Bang Togar) | hotspot 🕶️ di depan kos saat ada tunggakan | `debt.js` | `paintKolektorScene()` — pagar kos malam, Togar merokok, motor | Tiga pilihan: bayar / tempo 2 hari / diamkan (penyitaan); nominal pokok, cicilan, denda tampil di kartu |
| PHK | otomatis setelah tidur saat `checkLayoff()` kena, atau dari panel Karier | `phk.js` | `paintPhkScene()` — ruang HRD sore, meja, map berkas | Pesangon 3 hari upah / surat referensi (+rep) / diam; sesudahnya `flags.fired`, lamar lagi lewat loket |
| pasar malam | hotspot 🎪 di alun-alun hari ke-25 (17.00–23.00) | `pasarmalam.js` | `paintMarketScene()` — bianglala, tenda lampu, gerobak | Karcis Rp15 rb + tiga stan mini-gim (cincin/tambang/kartu), hadiah Rp60 rb, jackpot Rp150 rb |
| lomba 17-an | hotspot 🇮🇩 di lapangan hari ke-17 (07.00–11.00) | `lomba17.js` | `paintLombaScene()` — gapura, bunting, tiang pinang, karung | Tiga lomba (karung/pinang/kerupuk); juara 1/2/3 dari skor, hadiah uang + reputasi + mood |

Empat panel (bukan layar penuh) melengkapi catatan: **📔 Harian** (`harian.js`,
halaman per hari + ilustrasi `paintDiaryScene()`), **📷 Album** (`album.js`, foto
wajib + jepretan), **🏅 Lencana** (`lencana.js`, 30 pencapaian), dan tombol **📷**
di kepala setiap layar adegan di atas (memotret latar yang sedang tampil).

Kabar harian sengaja **meminjam pelukis ruangan** (`homeStatic`,
`paintWarungScene`, `paintWaterScene`, …) alih-alih punya latar sendiri: kabar
terasa terjadi di tempat yang memang kau kenal, dan tidak ada aset baru yang
harus dijaga. Kartunya lebih ramping daripada adegan mini-gim karena tidak ada
giliran — satu keputusan, satu akibat.

Semuanya **sudah bergaya kartun penuh**: latar dilukis di kanvas, UI-nya kertas
stiker. Selain meja kerja, semuanya memakai `openScene()` dari `sceneShell.js`;
`desktop.js` punya kerangka sendiri (`.overlay.desk-mode`) karena isinya jendela
OS, tapi latarnya dari pelukis yang sama (`paintDeskScene()`), dan posisi
desktop dihitung dari `deskFrame()` supaya pas di kaca monitor.

Resep untuk adegan **baru** tetap yang di §6.6b–6.6c `docs/PENGEMBANGAN.md`
(kanvas latar + `openScene()`), bukan meniru `desktop.js`.

## 3. Catatan tentang Meja Kerja

Meja Kerja sudah selayar penuh sejak awal (papan tugas + Wot/Ecel/Poin), tetapi
sampai pass seni terakhir latarnya masih gradien CSS biasa — satu-satunya adegan
yang tidak punya lukisan. Sekarang `paintDeskScene()` menggambarnya: dinding
panel, tanaman, monitor berbingkai tebal dengan LED menyala, papan ketik, mug
beruap, buku catatan, catatan tempel, dan tumpukan berkas. Desktop DOM tetap
utuh; hanya bingkainya yang berubah jadi "kamu sedang menatap layar".

## 4. Kandidat, diurutkan

Skor: **nilai** (1–5, seberapa besar pengaruhnya ke permainan) × **kemudahan**
(1–5, makin tinggi makin murah karena latar/komponennya bisa dipakai ulang).

| # | Aksi | Hotspot | Sekarang | Waktu & efek | Layak? | Nilai | Mudah | Catatan |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ~~1~~ | `sidejob` **Bantu Warung** | `warung_counter` | **SELESAI** — adegan `masak.js` + `paintKitchenScene()` | 60 mnt, energi −14, reputasi +1, upah `9000 + 5500×pesanan − 1200×salah` | ✅ dikerjakan | 5 | 5 | Selly menyebut 4 bahan, pemain mengulanginya; 3 pesanan per sesi. Latar dapur baru: ubin, rak bumbu, tungku berapi. |
| ~~2~~ | `susun_stok` **Susun Stok** | `gudang_dock` | **SELESAI** — adegan `susun.js` + `paintStorageScene()` | 60 mnt, energi −16, performa +1, upah `12000 + 6000×krat − 1500×salah` | ✅ dikerjakan | 4 | 5 | Tiga krat, tiap krat harus dilabeli dengan menekan huruf; salah huruf memotong waktu. Latar gudang: rak besi, kardus, lampu bohlam, troli. |
| ~~3~~ | `berkebun` **Berkebun** | `sawah_main` | **SELESAI** — adegan `kebun.js` + `paintFarmScene()` | 50 mnt, energi −12, kesehatan +2, upah `8000 + 4200×panen − 800×hama` | ✅ dikerjakan | 4 | 4 | Tiga petak; 3× siram lalu panen; hama muncul dan harus diusir. Latar sawah: petak, dangau, orang-orangan, padi. |
| ~~4~~ | `checkup` **Periksa** | `klinik_main`, `rs_main` | **SELESAI** — adegan `periksa.js` + `paintClinicScene()` | 40/45 mnt, pulih 10–26 (klinik) atau 16–40 (RS) | ✅ dikerjakan | 3 | 3 | Tiga pengukuran: dial suhu, dial tensi (lebih cepat & sempit), ritme tiga detak. Dua hotspot berbagi satu adegan; bedanya harga Rp35 rb vs Rp60 rb. Keluar lebih awal = tidak dibayar. |
| ~~5~~ | `date` **Kencan** | `alun_pendopo`, `taman_bench` | **SELESAI** — adegan `kencan.js` + `paintDateScene()` | 90 mnt, Rp60.000, ❤ +1…+7, mood +3…+15 | ✅ dikerjakan | 5 | 2 | Tiga giliran, tiga cara menjawab per giliran (dengarkan / bercanda / terus terang); tiap orang punya nada favorit dan nada yang paling salah. Latar lesehan alun-alun atau bangku taman, langit ikut jam. |
| ~~6~~ | `santai` **Santai** | `alun_pendopo`, `taman_bench`, `sawah_main` | **SELESAI** — adegan `santai.js` + `paintRestScene()` | 45 mnt, mood +5…+12, energi +6, kesehatan +1 | ✅ dikerjakan | 3 | 4 | Tiga tarikan napas: tahan tombol, lepas saat lingkaran paling besar. Latar bangku taman/pendopo dengan kucing tidur, teh beruap, dan langit yang ikut jam. Keluar lebih awal = tanpa waktu dan tanpa mood. |
| ~~7~~ | `ibadah` **Ibadah** | `masjid_main` | **SELESAI** — adegan `ibadah.js` + `paintMosqueScene()` | 30 mnt, mood +7, kesehatan +2 | ✅ dikerjakan | 3 | 3 | Tiga tahap diam: tahan tombol sampai lingkaran penuh; kalau dilepas lingkarannya menyusut, bukan gagal. Latar dalam masjid (mihrab, bedug, rak kitab, lampu kuningan, sajadah) dengan lampu yang makin terang selama menahan. Keluar lebih awal = tanpa waktu dan tanpa efek. |
| ~~8~~ | `bantu_guru` **Bantu Guru** | `sekolah_main` | **SELESAI** — adegan `sekolah.js` + `paintClassroomScene()` | 60 mnt, reputasi +2…+5, mood +4, energi −8 | ✅ dikerjakan | 3 | 3 | Tiga soal pilihan (dua ejaan, satu hitung) di ruang kelas. Salah tidak dihukum — Bu Ratna membetulkan di papan dan reputasi naik lebih sedikit. Pamit di tengah kelas = tanpa waktu dan tanpa reputasi. |
| 9 | `belanja` / `belanja_hadiah` | `pasar_main`, `minimarket_main` | panel toko | — | **Belum** | 3 | 2 | Panel toko sudah rapi dan informatif. Layar penuh (pasar dengan lapak, atau rak minimarket) bagus untuk suasana, tapi menulis ulang seluruh alur belanja dan inventaris — mahal, manfaat mekanis kecil. |
| 10 | `ngobrol_*`, `ngobrol_warga` | banyak | dialog `ui.say()` | 15 mnt | **Tidak** | 2 | 3 | Dialog berkarakter sudah jadi bahasa utama game; membuatnya layar penuh justru memperlambat. Cukup tambah potret/pose. |
| 11 | `ngopi` | `kantor_pantry` | langsung (uang −6 rb, energi +12, 10 mnt) | 10 mnt | Tidak | 2 | 4 | Terlalu singkat; cukup animasi cangkir di layar kantor. |
| 12 | `tidur` | `kos_bed` | panel tidur (pindah hari) | — | Boleh, dekoratif | 2 | 4 | Cutscene malam: langit berbintang, jam tidur, mimpi singkat. Murah (latar malam sudah ada), tapi tidak menambah mekanik. |
| 13 | `belajar` | `kos_study` | langsung (90 mnt, reputasi +2, performa +1,5) | 90 mnt | Boleh | 3 | 3 | Meja kos + buku; minigame baca cepat. Bagus untuk progres karier, tapi 90 menit game sudah cukup sebagai "biaya". |
| 14 | `lihat_lahan`, `lihat_kontrakan` | `lahan`, `kontrakan_main` | dialog / panel | — | Tidak | 1 | 2 | Sekali lihat; bukan kegiatan. |

## 5. Rekomendasi

**#1 Bantu Warung sudah dikerjakan** (adegan `masak.js`, latar
`paintKitchenScene()`): popup abu-abu berganti dapur kartun penuh, dengan
mini-gim ingat-urutan-bahan. Struktur yang dipakai bisa disalin untuk kandidat
berikutnya.

**#2 Susun Stok, #3 Berkebun, dan #4 Periksa sudah dikerjakan**
(`susun.js` + `paintStorageScene()`, `kebun.js` + `paintFarmScene()`,
`periksa.js` + `paintClinicScene()`). Pola "adegan + abort" sekarang dipakai di
dua belas tempat: memancing, makan, bantu masak, susun stok, berkebun, periksa,
kencan, santai, ibadah, bantu guru, pernikahan, rumah tangga —
semuanya `aborted: true` kalau pemain keluar lebih awal, sehingga tidak ada upah
(yang di periksa: biaya) yang dibayar untuk sesi yang tidak diselesaikan.

**#4 Periksa yang baru selesai** menyelesaikan satu masalah lama: dulu toast
hanya memotong Rp35.000 lalu menaikkan kesehatan +26 tanpa apa pun terjadi di
layar. Sekarang hasilnya bergantung pada pemain (`accuracy` 0–1 →
`round(minHealth + (health-minHealth)*accuracy)`), dan klinik vs RS jadi pilihan
uang-vs-pemulihan yang nyata (Rp35 rb/+10–26 vs Rp60 rb/+16–40).

**#5 Kencan sudah dikerjakan** (`kencan.js` + `paintDateScene()`) dan celah
lama itu tertutup: aksi `date` sekarang punya handler `game.dateAt()`, jadi
memilih "Kencan" di alun-alun atau taman tidak lagi jatuh ke "Tidak ada yang
bisa dilakukan". Kencan yang dulu hanya dialog tiga pilihan (`DATE_SCENES`, sekarang dihapus) kini adegan penuh
dengan tiga giliran percakapan; jalur "Ajak kencan" dari dialog dengan orangnya
memakai adegan yang sama (`game.runDate()`).

**#6 Santai sudah dikerjakan** (`santai.js` + `paintRestScene()`): toast 45 menit
yang cuma menulis "mood +9" sekarang jadi adegan bangku dengan tiga tarikan
napas. Angkanya jadi bergerak — mood **+5…+12** sesuai ketenangan rata-rata, lalu
tetap +6 energi dan +1 kesehatan. Keluar lebih awal tidak memakan waktu dan tidak
menaikkan mood, sama seperti adegan lain. Ketiga hotspot (`alun_pendopo`,
`taman_bench`, `sawah_main`) memakai adegan yang sama dengan latar berbeda:
pendopo joglo, taman kota, atau pematang sawah.

**#7 Ibadah sudah dikerjakan** (`ibadah.js` + `paintMosqueScene()`): toast
30 menit yang cuma menulis "mood +7, kesehatan +2" sekarang punya ruangan —
mihrab, bedug, rak kitab, lampu kuningan, dan baris sajadah — dengan tiga tahap
diam yang mengisi lingkaran selama tombol ditahan. Tidak ada skor: yang bisa
hilang hanya sesi yang ditinggalkan. Kekhawatiran lama ("terasa kosong kalau
tanpa mekanik") tertutup karena ruangan ikut menyala selama pemain bertahan,
dan jemaah di baris depan memberi skala.

**#8 Bantu Guru sudah dikerjakan** (`sekolah.js` + `paintClassroomScene()`):
toast 60 menit yang cuma menulis "reputasi +5" sekarang jadi ruang kelas dengan
tiga soal pilihan — dua ejaan dan satu hitung — yang dikerjakan bersama anak-anak.
Reputasi bergerak **+2…+5** sesuai jumlah jawaban benar, jadi kegiatan ini terasa
seperti mengajar, bukan tombol gratis; salah tidak menghukum, hanya hasilnya
lebih kecil.

**Gelombang romansa sudah dikerjakan** (`pernikahan.js` + `paintWeddingScene()`,
`rumah.js` + `paintHomeScene()`). Dua celah lama tertutup: pernikahan yang dulu
hanya satu dialog statis sekarang punya urutan keputusan (besarnya pesta →
kalimat janji) dengan latar pendopo yang barisan tamunya bertambah sesuai
pilihan; dan `marry()` yang dulu tidak memakai parameter sekarang menerima
`{ tier, vowOk }` sehingga biaya, mood, reputasi, dan **kerukunan** dihitung dari
data, bukan dari angka yang ditulis di dua tempat.

Rumah tangga masuk lewat tiga pintu (aplikasi 🏡 Keluarga yang muncul setelah
menikah, hotspot `kos_family` di kamar, dan tombol di panel *Tempat Tinggal*),
lalu berjalan sebagai urutan pendek: sapaan pasangan (bergantung kerukunan) →
cara menyambut → makan malam → main dengan anak. Stat baru `harmony` (0–100)
mengalir di antara kunjungan (`state.onNewDay()`: −6/hari kalau lama tidak
pulang, +2 mood tiap hari selama ≥ 70, ulang tahun tiap 30 hari +8/+10), dan
`state.childAges()` membuat anak tumbuh sendiri (bayi → anak → remaja) sehingga
ruang tamu berubah tanpa perlu adegan baru. Tidur di rumah dengan kerukunan
hangat menambah +4 mood.

**Gelombang C ("alasan kembali") juga sudah dikerjakan.** Epilog 10 tahun jadi
adegan ke-18, dan setiap adegan di tabel atas sekarang punya tombol kamera:
latar yang sedang tampil dilukis ulang ke kanvas 480 px lalu disimpan sebagai
JPEG di album (maks 8 jepretan; sembilan momen besar dipotret game sendiri).
Buku harian menutup celah "tidak ada yang diceritakan besok": halaman harian
dirangkum dari jurnal saat hari berganti, lengkap dengan cuaca, uang, dan mood
hari itu. Lencana memberi target pendek di antara dua momen besar.

Dengan ini seluruh kandidat **"Boleh"** (no. 1–8) sudah jadi layar penuh
bergaya kartun: memancing, makan, meja kerja, bantu masak, susun stok, berkebun,
periksa, kencan, santai, ibadah, dan bantu guru. Yang tersisa di §4 (no. 9–14:
belanja, ngobrol, ngopi, tidur, belajar, lihat lahan) tetap diputuskan **tidak**
perlu layar penuh — panel dan dialog yang ada sudah pas untuk pekerjaan itu.

**Gelombang E ("kota yang menagih") menambah empat layar tanpa menyentuh
kandidat no. 9–14.** Yang dijual bukan kegiatan baru, melainkan **tekanan**:
pinjaman bank dengan bunga & denda (kolektor yang datang sendiri), PHK yang
benar-benar memutus gaji, dan dua acara kota berkala yang hanya bisa dimainkan
pada hari-H. Keempatnya memakai `openScene()` + pelukis baru, jadi tombol 📷 dan
pola `aborted` tetap berlaku. Panel aksesibilitas (`akses.js`) bukan layar
adegan — ia panel menu — tapi ia mengubah HUD/ponsel lewat kelas di `<html>`,
sehingga uji tampilan perlu memeriksa `documentElement.className`, bukan kanvas.

**Yang sebaiknya jangan disentuh:** `belanja`, `ngobrol_*`, `lihat_*`, `ngopi`.
Mereka sudah bekerja baik sebagai panel/dialog; mengubahnya jadi layar penuh
akan memperlambat permainan tanpa menambah keputusan.

**Celah yang perlu ditutup lebih dulu dari semuanya:** aksi `date` sudah
terdaftar di `alun_pendopo` dan `taman_bench` tetapi belum punya handler di
`doAction()`, jadi pemain melihat "Tidak ada yang bisa dilakukan di sini
sekarang." Minimal: sambungkan ke dialog kandidat yang sudah ada
(`talkToCandidate`), baru naikkan ke adegan penuh.

## 6. Resep adegan baru (ringkas)

1. `src/game/<nama>.js` → `open<Nama>(game, opts)` yang memanggil
   `openScene(ui, {icon, title, place, tone, clock, hint, feet})`.
2. Latar: tambah `paint<Nama>Scene(ctx, {w,h,t,hour})` di `sceneShell.js` dengan
   pola `*Static` + `*Live` dan `makeLayer()`; ikuti aturan gambar §6.6c
   (outline lewat `outlined()`, dua nada, palet ikut jam).
3. Isi `s.body`, pasang listener lewat `s.onCleanup()`, tutup dengan `s.close()`.
4. Set `game.sceneScreen = s` (bukan `game.scene` — itu `THREE.Scene` kota) dan
   kosongkan saat selesai.
5. Aturan ekonomi (uang, waktu, energi) tetap di `game.js`.
6. Uji: `node tools/check.mjs`, lalu harness jsdom
   (lihat `docs/PIPELINE.md` §6f) untuk memastikan `game.sceneScreen` terisi dan
   bersih lagi setelah `Esc`.
