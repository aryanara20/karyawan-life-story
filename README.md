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
| Masuk / lihat dalam bangunan | `E` di depan bangunan, lalu pilih **Masuk** |
| Keluar dari tampilan dalam | `Esc` / `E` / ✕ |
| Ponsel (semua fitur) | `P` |
| Peta kota | `M` |
| Tas · Hubungan · Karier · Bantuan | `I` · `R` · `K` · `H` |
| Menu (simpan/muat, kecepatan waktu ×1/×2/×4, kualitas, suara, joystick, **♿ Aksesibilitas**) | `Esc` |
| Putar kamera | seret (geser) layar 3D |
| Sentuh: jalan / lari | tongkat kiri bawah — makin jauh dari tengah makin cepat; pinggir = lari |

HUD juga bisa disentuh (layar sentuh): tombol di kanan bawah. Di ponsel tongkat
kendali muncul sendiri; kalau mau layar lega, matikan dari menu (`Esc`).

---

## Siklus permainan

1. **Pagi (06.00–08.00)** — bangun di kos, sarapan di warung, jalan ke kantor.
2. **Absen sebelum 08.30** di mesin absen. Terlambat = reputasi turun, tidak dibayar.
3. **Kerja (08.00–17.00)** — duduk di **Meja Kerja**: layar berubah jadi desktop
   kantor berisi papan tugas. Tiga tugas sehari (2 pagi, 1 siang setelah
   istirahat), masing-masing 2 jam, isinya mini-gim di Word/Excel/PowerPoint.
4. **Sore & malam** — makan, memancing di sungai, bantu warung, kencan, atau belajar.
5. **Tidur** di kasur kos → hari baru, energi pulih, biaya hidup dipotong tiap 30 hari.

**Statistik:** Uang · Energi · Mood · Kesehatan · Reputasi.
Energi habis membuatmu tidak bisa kerja; mood rendah membuat hati orang susah naik.


### Meja kerja: 3 tugas sehari

Dekati **Meja Kerja MC** di kantor, tekan **E** — seluruh layar berganti jadi
desktop komputer: wallpaper, ikon aplikasi, jendela, dan taskbar dengan jam game.
Yang pertama terbuka adalah **papan tugas**:

| Slot | Jam | Isi |
| --- | --- | --- |
| Tugas 1 | 08.00–10.00 | Laporan / notulen / surat → **Mirosof Wot** |
| Tugas 2 | 10.00–12.00 | Rekap stok / lembur / kas → **Mirosof Ecel** |
| — | 12.00–13.00 | ☕ istirahat siang (energi +9, mood +5) |
| Tugas 3 | 13.00–15.00 | Slide presentasi → **Mirosof Poin** |

Setiap tugas membuka aplikasinya sendiri lengkap dengan mini-gim (nama
aplikasinya parodi: Wot, Ecel, Poin — bukan merek asli):

* **Wot — mengetik cepat.** Kalimat laporan tampil di halaman; huruf benar jadi
  biru, salah jadi merah. Ada akurasi, kata/menit, dan batas 60 detik.
* **Ecel — perkalian di lembar kerja.** Delapan baris `=12*7` harus diisi di
  sel C; jawaban benar hijau, salah merah. Batas 90 detik.
* **Poin — susun slide.** Enam potongan gambar slide teracak; klik dua
  potongan untuk menukar sampai slide utuh. Batas 90 detik.

Mutu tiap tugas (bintang ★) menentukan upah: **gaji harian ÷ 3 × (0,55 + 0,5 ×
mutu)**. Tiga tugas selesai = bonus rekap **25 % gaji harian** dan performa
kantor ikut naik; kalau syaratnya terpenuhi, dialog **naik jabatan** muncul
begitu kamu berdiri dari meja. Satu tugas selalu memakan **2 jam game**, jadi
jam di taskbar benar-benar berjalan.

Keluar di tengah jalan tidak masalah — tugas yang sudah selesai tetap dibayar,
sisanya bisa dilanjutkan selama jam kerja (maksimal 17.30). Daftar tugas diacak
per hari dan tersimpan di save, jadi memuat ulang tidak mengubahnya.

Layar kerjanya punya latar sendiri: **ruang kantor versi kartun** — dinding
panel, tanaman dalam pot, monitor berbingkai tebal dengan lampu hijau menyala,
papan ketik, mug beruap, buku catatan, catatan tempel, dan tumpukan berkas.
Desktop (ikon, jendela, taskbar) dipasang **tepat di dalam kaca monitor**, jadi
kamu benar-benar merasa sedang menatap layar dari kursi kerja.

![Bingkai meja kerja: monitor berbingkai tebal di atas meja kayu dengan papan ketik, mug, dan catatan tempel](docs/layar-kerja.jpg)

*Latar meja kerja — `paintDeskScene()` di `sceneShell.js`. Yang tampak di sini
hanya kanvas: isi layar (ikon, jendela Mirosof Wot/Ecel/Poin, papan tugas,
taskbar, tombol "Keluar meja") adalah **DOM** di atasnya, jadi tidak ikut pada
tangkapan kanvas ini. Posisi `.desk` di CSS dihitung dari `deskFrame()` yang
sama, supaya jendela tidak pernah meleset dari kaca monitor.*


### Memancing & makan: layar adegan

Mancing dan makan sekarang memakai model yang sama dengan meja kerja: seluruh
layar berganti jadi adegan, bukan dialog kecil.

**Memancing** (dermaga sungai atau kolam taman) — latar air dilukis prosedural
dan ikut jam: langitnya biru siang, jingga sore. Di kiri ada **Lembar Kail**
berisi tali, pelampung, umpan, dan bilah ketegangan.

1. **Lempar kail** — tunggu 1,5–4 detik. Pelampung mengapung, tali mengendur.
2. **❗ muncul & pelampung menyelam** — tekan **ANGKAT** (atau Spasi) sebelum
   bilah ketegangan habis (±1,1 detik). Kena → ikan terangkat dan langsung
   terjual; nama, berat, dan harganya masuk catatan.
3. **Telat** → ikan melepas umpan. **Terlalu cepat** → ikan terkejut.
4. Satu lemparan = **20 menit game** + energi −2, jadi tidak bisa mancing
   terus-menerus. Tombol "Mancing lagi" menambah 20 menit lagi.

**Makan** di warung Selly — meja warung dengan lampu gantung, uap makanan, dan
piring berisi 8 suapan di depanmu.

1. **Geser jari/kursor di atas piring** (bisa juga klik atau Spasi) — tiap
   suapan mengecil dan hilang dengan remah yang berhamburan.
2. Piring licin → muncul tombol **Bayar Rp18.000**. Baru setelah itu makanan
   dihitung: energi +26, mood +7, waktu **20 menit**.
3. Uang kurang? Piring tetap boleh dihabiskan, tapi pulangnya harus **mengakui
   ke Selly**: reputasi −2 dan utang tercatat di jurnal.

**Bantu masak** di dapur Warung Selly — sesi 3 pesanan. Selly menyebut bahan
satu per satu (setiap bahan menyala ±0,6 detik), lalu kamu mengulangi urutannya
dengan menekan bahan di dapur (klik atau tombol angka 1–6).

1. **Perhatikan** — bahan menyala bergiliran: bawang → telur → mie → kecap.
2. **Ulangi urutannya** — benar semua = satu pesanan selesai dan wajan
   mengeluarkan cahaya. Salah tekan = tercatat sebagai kesalahan.
3. Upah: **Rp9.000 + Rp5.500 per pesanan − Rp1.200 per salah** (minimum
   Rp3.000). Satu sesi = **60 menit game**, energi −14, reputasi +1.
   Tinggalkan dapur di tengah jalan (Esc) = tidak dibayar, tidak memakan waktu.

![Latar dapur warung: ubin, jendela, rak bumbu, tungku berapi, lemari kayu](docs/layar-dapur.jpg)

*Latar dapur — `paintKitchenScene()`: ubin krem, jendela dengan tirai, rel
menggantung berisi wajan dan centong, rak bumbu berstoples, tungku dengan api
yang menari, serbet, lemari bawah, dan keranjang anyaman. Kartu pesanan, wajan
DOM, dan tombol bahan dipasang di atasnya.*

Semua latar adegan digambar dengan aturan kartun yang sama — garis tinta tebal,
bentuk gembul, dua nada per bidang — dan UI-nya ikut digayakan jadi kertas
stiker. Resep gambarnya ada di `docs/PENGEMBANGAN.md` §6.6c.

**Susun stok** di gudang — sesi 3 krat. Tiap krat datang dengan nama barang;
labelnya kosong dan harus dilengkapi dengan menekan huruf (klik atau ketik di
keyboard).

1. **Baca nama barang** di kiri (Beras 5 kg, Gula Pasir, Minyak Goreng, …).
2. **Tempel label** — tekan huruf sesuai urutan. Huruf salah → waktu −1,5 detik
   dan tercatat sebagai kesalahan.
3. Tiga krat rapi = **Rp12.000 + Rp6.000/krat − Rp1.500/salah** (minimum
   Rp4.000) dan **+1 performa**. Satu sesi = **60 menit game**, energi −16.
   Waktu krat habis = krat "berantakan"; keluar lewat Esc atau "Tinggalkan
   gudang" = tidak dibayar dan tidak memakan waktu.

![Latar gudang: rak besi berisi kardus, lampu bohlam, palet kayu, troli](docs/layar-gudang.jpg)

*Latar gudang — `paintStorageScene()`: dinding seng bergaris, jendela tinggi
dengan berkas cahaya dan debu melayang, dua rak besi penuh kardus, stensil
"GUDANG" di dinding, lampu bohlam yang berkedip pelan, timbangan gantung,
garis kuning lantai, palet + karung, dan troli tangan. Krat DOM, label, dan
tombol huruf dipasang di atasnya.*

**Berkebun** di sawah — sesi tiga panen. Ada tiga petak di pematang; tiap petak
butuh **tiga kali siram** sebelum padinya menguning.

1. **Siram** — tekan petak (atau tombol 1–3). Titik biru menunjukkan tingkat air.
2. **Hama** (🐛 🐦 🦗) muncul di petak acak; tekan petaknya untuk mengusir.
   Kalau dibiarkan 2,4 detik, hama memakan satu tingkat pertumbuhan.
3. **Panen** — padi menguning → tekan sekali lagi untuk memanen.
4. Upah: **Rp8.000 + Rp4.200/panen − Rp800/hama lolos** (minimum Rp3.000).
   Satu sesi = **50 menit game**, energi −12, **kesehatan +2**, mood +3 kalau
   bersih. Keluar lebih awal = tidak dibayar, tidak memakan waktu.

![Latar sawah: langit biru, gunung, petak hijau, dangau, orang-orangan sawah](docs/layar-sawah.jpg)

*Latar sawah — `paintFarmScene()`: langit bergradasi dengan awan gembul dan
burung, dua lapis gunung, empat pita petak dengan kilau air, dangau beratap
jerami di atas tiang, orang-orangan sawah, serta padi yang membingkai bawah
layar. Petak DOM dan tombol siram dipasang di atasnya.*

**Periksa** di klinik atau rumah sakit — satu kunjungan, tiga pengukuran.
Dua tempat berbagi adegan yang sama; bedanya harga dan batas pemulihan.

1. **Suhu tubuh** — jarum dial menyapu 35–41 °C; tekan saat masuk pita hijau.
2. **Tekanan darah** — dial yang sama, sapuan lebih cepat, pita lebih sempit.
3. **Detak jantung** — ritme: tekan berbarengan dengan tiap denyut (❤️ berdenyut).
4. Semua tepat = **pulih penuh**; semua meleset = pulih sedikit. Jadi biayanya
   tetap, hasilnya ditentukan ketenangan tangan.
   *Klinik* Rp35.000 · 40 menit · pulih **10–26**; *RS* Rp60.000 · 45 menit ·
   pulih **16–40**. Keluar sebelum selesai (Esc atau "Batal periksa") = tidak
   dibayar, tidak memakan waktu.

![Latar ruang periksa: ubin, jendela, rontgen, lemari obat, dokter](docs/layar-klinik.jpg)

*Latar ruang periksa — `paintClinicScene()`: dinding mint dengan ubin sampai
pinggang, jendela berjendela gorden, poster kesehatan, kotak sinar rontgen yang
berpendar, jam dinding berjarum detik, lemari obat berpalu merah, sofa periksa,
wastafel, troli alat, dan dokter berjas putih dengan stetoskop. Dial DOM,
tombol ukur, dan kartu dokter dipasang di atasnya.*

**Kencan** di alun-alun atau taman — tiga giliran percakapan. Bisa dibuka dari
dialog dengan orangnya ("Ajak kencan", hati ≥ 4) atau langsung dari hotspot
alun-alun/taman.

1. **Duduk berdua** — lesehan di alun-alun atau bangku taman; latar ikut jam.
2. **Tiga giliran** — ia bicara, lalu kamu pilih satu dari tiga cara menjawab:
   *dengarkan & tenangkan*, *bercanda dulu*, atau *jawab terus terang*.
3. Tiap orang punya nada favorit dan nada yang paling salah. Jawaban yang pas =
   **+2 ❤ / +4 mood**; nada lain = +1/+1; nada salah = 0. Kencan tidak pernah
   gagal, hanya naiknya berbeda.
4. Satu kencan = **Rp60.000**, **90 menit**, energi −6. Keluar lebih awal
   ("Sudahi kencan" atau Esc) = tanpa biaya dan tanpa waktu.

![Latar kencan: langit senja, pendopo, lampion, meja dengan dua es teh](docs/layar-kencan.jpg)

*Latar kencan — `paintDateScene()`: langit senja (berganti malam dan siang
mengikuti jam), siluet kota dan kubah masjid, pendopo joglo atau lampu taman,
lampion menggantung, tikar lesehan, gerobak jualan, meja kayu dengan dua es teh,
piring gorengan, vas bunga, dan lilin yang menari. Pasangan digambar dari
`DATE_LOOKS` (warna kulit, rambut, hijab/topi sesuai karakter).*

**Santai** di bangku — 45 menit tanpa biaya sepeser pun. Bisa dibuka dari hotspot
alun-alun (pendopo), taman kota (bangku), atau pematang sawah.

1. **Duduk** — latar ikut jam: siang, senja, atau malam. Di ujung bangku ada
   kucing tidur, di sebelahmu segelas teh yang masih beruap dan sebungkus camilan.
2. **Tiga tarikan napas** — lingkaran di layar mengembang 3,1 detik lalu
   mengempis. Tahan tombol (atau Spasi) lalu lepas **tepat saat lingkaran paling
   besar**; tahan sampai lewat 9 detik dan napasnya lepas sendiri.
3. Skor tiap napas = jarak lepasmu dari puncak, dengan toleransi 1,5 detik — jadi
   tidak ada yang harus sempurna. Ketenangan rata-rata (0–100%) menentukan naiknya
   mood: **+5 sampai +12**, ditambah energi +6 dan kesehatan +1.
4. "Bangkit" di tengah jalan (atau Esc) = tanpa waktu dan tanpa mood.

![Latar santai: bangku taman saat senja, kolam, lampu, kucing tidur dan teh hangat](docs/layar-santai.jpg)

*Latar santai — `paintRestScene()`: langit senja yang berganti malam mengikuti jam,
perbukitan tiga lapis, siluet kota dan menara masjid, kolam taman, lampu jalan,
pagar rendah, semak, bunga liar, pohon berbingkai di kiri, bangku papan dengan
paku dan sandaran tangan, kucing tidur, gelas teh beruap, dan bungkus camilan.
Kunjungan ke pendopo alun-alun memakai atap joglo + lantai batu; ke pematang
sawah memakai latar `paintFarmScene()`; kunang-kunang dan bintang hanya muncul
setelah gelap.*

**Ibadah** di masjid — 30 menit tanpa biaya, dibuka dari hotspot masjid.

1. **Duduk** — latar dalam masjid: mihrab beratap lengkung, bedug dalam rangka
   kayu, rak kitab, lampu kuningan yang menyala, dan barisan sajadah. Seorang
   jemaah sudah lebih dulu duduk membaca di baris depan; jendela ikut jam game.
2. **Tiga tahap diam** — tahan tombol (atau Spasi) sampai lingkaran terisi
   penuh. Kalau dilepas, lingkarannya menyusut pelan dan kamu tinggal menahan
   lagi — tidak ada yang dianggap salah.
3. Selama menahan, lampu di ruangan ikut menyala lebih terang. Tiga tahap
   selesai = mood **+7** dan kesehatan **+2**; tidak ada skor, jadi tidak ada
   yang bisa gagal.
4. "Bangkit sebelum selesai" (atau Esc) = tanpa waktu dan tanpa efek.

![Latar ibadah: dalam masjid dengan mihrab, bedug, lampu kuningan, sajadah](docs/layar-ibadah.jpg)

*Latar ibadah — `paintMosqueScene()`: langit-langit balok kayu, dinding krem yang
memucat saat malam, mihrab beratap lengkung dengan bingkai emas dan lilin di
dasarnya, bedug besar dalam rangka kayu, rak kitab, jam dinding, jendela lengkung
yang membawa cahaya senja ke lantai, tiga lampu kuningan, dan karpet bergaris
sajadah yang melebar ke arah pemain. Kunang-kunang debu, pendar lampu, dan
terang ruangan mengikuti seberapa lama kamu menahan.*

**Bantu guru** di SD Saranjana — 60 menit, tanpa upah. Dibuka dari hotspot
sekolah.

1. **Masuk kelas** — papan tulis dengan coretan kapur (`7 + 8 = ?` dan huruf
   latihan), meja guru dengan globe dan tumpukan buku, jendela bergorden,
   jam dinding, papan tata tertib, dan barisan anak yang duduk menghadap papan.
2. **Tiga soal** dari Bu Ratna — dua ejaan dan satu hitung, tiap soal tiga
   pilihan (klik, atau tombol 1/2/3 di keyboard):
   * *ejaan* — Dika menulis "sekolah" jadi "sekola"; mana yang benar?
   * *hitung* — 7 + 8, dihitung dengan jari di bawah meja.
   * *ejaan* — Rara menulis "praktik" jadi "praktek".
3. Salah **tidak dihukum**: Bu Ratna membetulkan di papan dan kelas tetap
   jalan. Reputasi naik **+2…+5** (`2 + jumlah benar`), mood +4, energi −8.
4. "Pamit pulang" (atau Esc) = tanpa waktu dan tanpa efek.

![Latar bantu guru: ruang kelas dengan papan tulis, meja guru, dan barisan anak](docs/layar-sekolah.jpg)

*Latar bantu guru — `paintClassroomScene()`: dinding hijau muda dengan pita
warna, papan tulis berbingkai kayu dengan tulisan kapur dan baki kapur, meja
guru berisi globe dan buku bertumpuk, dua jendela bergorden yang membawa cahaya
ke lantai, jam dinding, papan tata tertib, lampu langit-langit, dan anak-anak
yang duduk di bangku dengan buku tulis di meja. Debu kapur melayang mengikuti
jam game.*

![Latar adegan memancing gaya kartun: langit senja, dermaga kayu, perahu, teratai](docs/layar-mancing.jpg)

*Latar adegan memancing — gaya **kartun bergaris tebal**: langit bergradasi,
matahari berhalo, awan gembul, tiga lapis perbukitan, dermaga papan dengan tiang
dan tali, perahu dayung, teratai, dan capung. Dilukis prosedural oleh
`paintWaterScene()` dan ikut jam game. Lapisan UI (lembar kail, tombol ANGKAT,
kartu hasil) adalah DOM di atas kanvas ini — sekarang bergaya kertas stiker
(krem, garis tinta, bayangan keras) supaya satu keluarga dengan lukisannya.*

![Latar adegan makan gaya kartun: warung Selly, jendela senja, rak, meja kayu](docs/layar-makan.jpg)

*Latar adegan makan — `paintWarungScene()`: dinding bambu bergaris tinta, lampu
gantung dengan bohlam menyala, papan nama **WARUNG SELLY** bertali, papan menu
bertuliskan harga, rak berisi stoples dan teko, jendela senja dengan gorden
ikat, dan meja kayu dengan tikar, sambal, es teh, serta uap yang mengepul.
Piring beserta suapannya adalah DOM di atasnya.*

### Suara, sentuh, dan hari pertama

Empat hal yang membuat game bisa dibuka orang lain tanpa dijelaskan dulu:

**1. Suara prosedural (`src/game/audio.js`)** — tidak ada satu pun berkas audio di
repo. Semuanya dibangun dari `AudioContext`:

| Lapis | Isi |
| --- | --- |
| SFX | `click`, `ok`, `bad`, `coin`, `door`, `chime`, `catch` — osilator pendek + derau; dipanggil dari `game.js` saat uang bertambah, tugas selesai, hari berganti, dsb. |
| Bed ambient | `pagi`, `kerja`, `malam`, `hujan` — tiga osilator detune + filter rendah yang diayun LFO, ditambah derau untuk hujan. Crossfade 1,2 detik saat keadaan berubah. |
| Tema harian | Pola 8 nada pentatonik, 8 detik, ditentukan **nomor hari** (`themeForDay`) — jadi tiap hari terdengar sedikit berbeda tanpa menyimpan berkas musik. |

Bed dipilih dari jam + cuaca + posisi: hujan selalu menang, malam mulai 19.30,
di dalam gedung memakai pad `kerja`. Volume diturunkan (ducking) saat ada
dialog supaya tidak menutupi bacaan. Audio baru menyala setelah gestur pertama
(aturan peramban), dan ada tombol **Suara: nyala/mati** di menu — pilihannya
disimpan di `localStorage`.

**2. Joystick & kamera sentuh (`src/game/joystick.js`)** — satu lingkaran di kiri
bawah, muncul otomatis di perangkat berlayar sentuh (bisa dinyalakan/dimatikan
dari menu). Tongkatnya analog: menjauh dari tengah = lebih cepat, menyentuh
pinggir = lari. Menyeret layar 3D memutar kamera; **ketuk tanpa geser** tetap
berjalan ke titik yang disentuh (ambang 8 px memisahkan keduanya). Arah gerak
kini relatif kamera: `W` atau tongkat ke atas selalu "menjauh dari kamera",
berapa pun kamera diputar.

![Latar panduan hari pertama: subuh di Saranjana dilihat dari jendela kamar kos](docs/layar-onboarding.jpg)

*Latar panduan hari pertama — `paintOnboardingScene()`: langit subuh bergradasi
dengan matahari berhalo di atas atap kota, burung, kabut pagi, tiga lapis atap
rumah dengan beberapa jendela menyala, menara masjid, pohon kelapa, dan kusen
jendela kamar kos di depan dengan pot kecil di sudutnya. Debu pagi bergerak di
lapisan `*Live`.*

**3. Panduan hari pertama (`src/game/onboarding.js`)** — sekali seumur simpanan,
sesudah dua dialog pembuka, muncul adegan tiga halaman: jalan & kamera, absen
sebelum 08.00, lalu pulang–makan–tidur. Tiap halaman menyebut tombol yang
benar (`kbd`), satu tujuan nyata, dan daftar langkah di sisi kanan. Bisa
dilewati.

Sesudah itu, tiga **chip tujuan** di bawah jam mencentang sendiri saat pemain
benar-benar melakukannya — berjalan 25 m, absen sekali, tidur semalam. Chip
hilang sendiri setelah semuanya selesai atau setelah hari ke-3; panduan yang
mengejar terus bukan panduan lagi.

**4. Autosave (`AUTOSAVE` di `data.js`)** — permainan disimpan tiap **30 detik**,
saat tab disembunyikan (`visibilitychange`), dan saat halaman ditinggalkan
(`pagehide`/`beforeunload`). Menu menampilkan berapa kali tersimpan dan jam
terakhirnya. Tidak ada toast: ini jaring pengaman, bukan pengumuman.

### Pacaran & lamaran

Dulu hati 10 langsung berarti "Lamar dia" dalam satu kotak dialog, dan angka
itu melompat ke pernikahan. Sekarang ada dua adegan di antaranya — masing-masing
aksi sendiri, bukan baris teks.

**1. Jadian (`jadian.js`)** — muncul sebagai pilihan **"Jadian dengannya"** di
dialog saat hatinya ≥ 6 dan kamu belum punya siapa-siapa. Adegan pendek di
lesehan/taman dengan latar `paintDateScene()`: pilih caramu bilang
(terus terang, bawa bunga Rp45.000, atau bercanda dulu), lalu ia menjawab.
Nada yang pas dengan caranya bicara (`DATE_TALK.by[id].best`) memberi hati &
mood lebih — tapi **jadian tidak pernah gagal**; yang berbeda hanya seberapa
hangat momennya.

Sesudah jadian, ponselmu dapat satu aplikasi baru: **💌 Pacar**. Satu pesan
sehari (+1 hati, +3 mood, 5 menit), dan panel **Hubungan** menandai siapa yang
sedang menjadi pacarmu, sudah berapa hari.

**2. Lamaran (`lamaran.js`)** — baru terbuka setelah kalian jadian dan hatinya
penuh (10/10). Dua langkah:

1. **Tempat** — di depan rumahnya (Rp2.000.000), bangku taman dengan lampion
   (Rp2.400.000), atau di hadapan keluarganya (Rp3.000.000). Latar berganti
   mengikuti pilihan: rumah dengan jendela hangat dan pagar, taman berlampu,
   atau beranda dengan **tiga siluet keluarga di ambang pintu** dan cahaya
   yang tumpah ke halaman.
2. **Satu kalimat** — tiga nada. Nada favoritnya = diterima + **bonus mood,
   reputasi, kerukunan**; nada netral = diterima; nada yang paling ia hindari =
   ia **minta waktu** — cincin tidak hangus, uang tidak terpakai, hanya ada jeda
   dua hari (dan hatinya turun satu).

![Latar lamaran: senja di taman, untaian lampion, pemuda berlutut dengan kotak cincin, kekasihnya berdiri menutup mulut](docs/layar-lamaran.jpg)

*Latar lamaran — `paintLamaranScene()`: langit senja bergradasi dengan sisa
cahaya matahari di balik pepohonan, bintang, awan ungu, dan untaian lampion
yang berdenyut di lapisan hidup. Varian `rumah`/`keluarga` menggantinya dengan
rumah panggung — jendela menyala, pintu terbuka, siluet keluarga, pagar rendah
di halaman. Dua tokohnya digambar dari garis tebal berujung bulat: yang berdiri
menutup mulut, yang berlutut mengulur kotak cincin dengan cincin emas kecil
yang berkilau tiap beberapa detik.*

### Pernikahan

Setelah lamaran diterima, pilihan **"Bicarakan pernikahan"** membuka adegan penuh
di pendopo — bukan lagi satu baris dialog:

1. **Besarnya pesta** — akad sederhana (Rp3.000.000, 8 tamu), resepsi warga
   (Rp6.000.000, 24 tamu), atau pesta di pendopo (Rp12.000.000, 60 tamu). Yang
   tidak terjangkau dompet dinonaktifkan. Barisan kursi tamu di latar ikut
   bertambah (dua, tiga, atau empat baris) begitu kamu memilih.
2. **Janji** — tiga kalimat. Satu di antaranya paling cocok dengan cara
   pasanganmu berbicara (nada `best` di `DATE_TALK`): janji yang pas memberi
   bonus **+6 mood, +6 kerukunan, +1 reputasi**. Nada lain tetap sah — hanya
   tanpa bonus.
3. Kartu penutup menghitung biaya, tamu, mood, reputasi, dan kerukunan, lalu
   `state.marry({ tier, vowOk })` mencatat hari pernikahan, tingkat pesta, dan
   kerukunan awal.

Membatalkan acara di tengah jalan = **tanpa biaya dan tanpa waktu**, sama
seperti adegan lain.

![Latar pernikahan: pendopo beratap limasan, kain putih bergaris lampu, dua baris kursi tamu, kedua mempelai di depan altar](docs/layar-nikah.jpg)

*Latar pernikahan — `paintWeddingScene()`: pendopo beratap limasan dengan tiang
kayu, kain putih sebagai latar akad yang dipasangi untaian lampu hias dan
garland bunga, janur di atas pintu, barisan kursi tamu di dua sisi lorong, karpet
merah menuju pelaminan, meja hadiah di kiri bawah, serta kedua mempelai —
beskap dan peci untuk pengantin lelaki, gaun putih, selendang emas, dan bunga di
tangan untuk pengantin perempuan. Kelopak bunga jatuh dan lampu berkedip
mengikuti detak game.*

### Rumah tangga, anak, dan ulang tahun

Rumah bisa didatangi dari tiga tempat: aplikasi **🏡 Keluarga** di ponsel
(muncul setelah menikah), hotspot **"Pulang ke Rumah"** di kamar kos, atau
tombol di panel *Tempat Tinggal*. Adegannya (`rumah.js`):

1. **Sapaan pasangan** bergantung pada kerukunan — di bawah 35 ia duduk di ujung
   ruangan dan bicara lebih dulu, 35–69 ia mengangkat kepala, di atas 70 dua
   piring sudah disiapkan.
2. **Cara menyambut** — dengarkan (+12 kerukunan), ceritakan harimu (+8), atau
   minta waktu sendiri (−6). Pilihan terakhir tetap boleh; hanya dingin.
3. **Makan malam bersama** — Rp15.000 (kos), Rp20.000 (kontrakan), atau
   Rp25.000 (rumah) untuk +8 kerukunan, +7 mood, 30 menit.
4. **Main dengan anak** (kalau sudah punya) — +6 kerukunan, +8 mood, 20 menit.
5. Kartu penutup menampilkan kerukunan, mood, waktu, dan biaya; tombol **"Tidur
   di sini"** muncul setelah pukul 17.00 — tidur dengan kerukunan ≥ 55 menambah
   +4 mood.

Kerukunan (0–100) hidup di antara kunjungan: turun **−6/hari** kalau kamu tidak
pulang lebih dari sehari, menambah **+2 mood** tiap hari baru selama ≥ 70, dan
**ulang tahun pernikahan** tiap 30 hari memberi +8 kerukunan, +10 mood. Anak
tumbuh sendiri: **bayi** (≤ 11 bulan), **anak** (≤ 23 bulan), **remaja** — dan
tampil di ruang tamu sebagai ayunan bayi, anak yang menyeret kursi, atau remaja
yang sudah menyiapkan minum. Biaya sekolah Rp200.000 per anak usia sekolah per
musim.

**Ulang tahun anak** juga aksi sendiri, bukan catatan jurnal. Tiap 360 hari
sejak lahir, sebuah hotspot **🎂 Ulang tahun {nama}** muncul di kamar (jendela
7 hari — kalau terlewat, tidak ada hukuman, hanya satu tahun tanpa kue).
Adegannya (`ulangtahun.js`) dua langkah: pilih kue (warung Rp40.000, buatan
sendiri Rp120.000, syukuran tetangga Rp400.000) lalu cara merayakannya (nyanyi,
doa pendek, foto) — efeknya ke mood, kerukunan, dan reputasi. Hotspot itu
hilang sendiri sesudah dirayakan, dan ulang tahun berikutnya jatuh setahun
kemudian.

![Latar ulang tahun: ruang tamu hangat dengan bendera kertas, balon, kue dua tingkat berlilin, pasangan di kiri dan anak di kanan meja](docs/layar-ulangtahun.jpg)

*Latar ulang tahun anak — `paintBirthdayScene()`: dinding kertas tempel dengan
motif titik, jendela yang menampakkan senja, bendera kertas dan balon, meja
panjang bertaplak dengan kue dua tingkat — krim yang menetes, taburan warna,
dan lilin sesuai umur. Api lilin berkedip di lapisan hidup; pasangan mengangkat
tangan (pose `tepuk`) dan anaknya mengintip dari balik kue.*

![Latar rumah tangga: ruang tamu dengan sofa, foto pernikahan di dinding, pasangan duduk, bayi di ayunan, meja makan dua piring](docs/layar-rumah.jpg)

*Latar rumah tangga — `paintHomeScene()`: ruang tamu dengan pita cat hijau,
jendela bergorden yang cahayanya ikut jam, foto pernikahan dan gambar anak di
dinding, jam dinding, sofa dengan bantal, permadani, tanaman, dan meja makan
dengan dua piring serta gelas. Pasangan duduk menghadap kamera — posturnya
mengikuti kerukunan — dan anak-anaknya tampil sesuai umur. Untuk kamar kos,
perabotnya berganti jadi ranjang dengan kepala kasur, bantal, selimut, dan meja
lipat kecil; uap makanan serta debu hangat bergerak di lapisan `*Live`.*

### Buku harian, album, dan lencana

Tiga aplikasi ponsel baru yang mencatat perjalananmu — semuanya dibuka dari
tombol **⚙️ Menu** juga.

**📔 Harian (`harian.js`)** — buku harian yang menulis dirinya sendiri. Setiap
kali hari berganti, `state.closeDiaryPage()` merangkum catatan jurnal hari itu
(gaji, biaya hidup, kencan, lamaran, anak lahir, …) jadi satu halaman: cuaca,
jabatan, uang, mood, reputasi, kerukunan, dan jumlah anak ikut tersimpan.
Halaman terbaru ada di kiri, halaman terpilih di kanan dengan **ilustrasi
kanvas** (`paintDiaryScene()`) yang langitnya mengikuti cuaca hari itu —
cerah, berawan, mendung, hujan, atau malam berbintang. Kamu boleh menambah
**satu kalimat tangan** per hari; 60 halaman terakhir disimpan, jadi buku ini
tidak bergantung pada jurnal HUD yang hanya menampung 40 catatan.

**📷 Album (`album.js`)** — setiap layar adegan sekarang punya tombol **📷** di
kepala layar. Menekannya melukis ulang latar yang sedang tampil ke kanvas
480 px, menyimpannya sebagai JPEG kecil, lalu menaruhnya di album (8 jepretan
terakhir). Selain itu sembilan **momen wajib** dipotret sendiri oleh game saat
kejadiannya: kencan pertama, jadian, lamaran, pernikahan, anak pertama, ulang
tahun anak, rumah baru, promosi, dan epilog. Kalau Canvas 2D tidak ada
(jsdom, peramban kuno), semua jalur foto gagal dengan tenang — tidak ada
tombol yang melempar galat.

**🏅 Lencana (`lencana.js`)** — 30 target pendek: gaji pertama, rajin masuk,
staf tetap, supervisor, manajer operasional, kolektor ikan (15 & 40 ekor),
rajin ibadah, tangan dapur, kencan perdana, resmi jadian, lamaran diterima,
menikah, jadi orang tua, tiga anak, rumah hangat, naik kelas, rumah sendiri,
uang sepuluh juta, setengah ratus juta, dikenal kota, sepuluh tahun, kucing
kos, sepuluh kabar yang kau tangani, **bebas utang**, **KPR lunas**, **motor
sendiri**, **pasar malam pertama**, **juara 17-an**, dan **bangkit dari PHK**. Lencana
diperiksa tiap pergantian hari dan setiap kali sesuatu penting terjadi, lalu
diumumkan lewat toast + catatan jurnal. Sekali didapat, tidak pernah dicabut.

### Cuaca yang menusuk, barang yang hidup, kabar dari tetangga

Tiga lapis kecil yang membuat dunia terasa berjalan walau kau diam.

**Hujan sekarang ada harganya.** `WEATHER_FX` (di `data.js`) memberi tiap cuaca
efek mekanik: jalan jadi lebih lambat, mood dan energi terkikis **per jam**
selama kau di luar. Kalau tasmu berisi **Payung Lipat** (Rp 45.000 di toko),
hujan hanya membuatmu berjalan 0,96× — bukan 0,84× — dan tagihan moodnya
turun dari −3 ke −1. Ikon cuaca di taskbar menampilkan 🌂 saat payung bekerja,
dan buku harian mencatat "Kamu kehujanan di jalan" sekali setiap cuaca
berubah. Di dalam ruangan tidak ada tagihan apa pun.

**Barang mati jadi hidup.** Panel Tas sekarang punya tombol per barang:

| Barang | Tombol | Efek |
| --- | --- | --- |
| 📖 Buku Bacaan | **Baca (30 mnt)** | performa +1,5, mood +2, sekali sehari |
| 🚬 Bungkus Rokok | **Merokok** | mood +5, kesehatan −8; tiga hari berturut lalu −2 kesehatan tiap hari |
| 🪴 Tanaman Kecil | **Taruh di rumah** | pot di ruangan +1 mood tiap hari (maks 3, tidak muat di kos) |
| ☂️ Payung Lipat | *Dipakai otomatis* | menahan hujan di jalan |

**📨 Kabar harian.** Sekitar separuh hari ada satu kejadian kecil yang menunggu:
kembalian lebih di warung, kucing di depan pintu kos, listrik mati, air PAM
mati, hajatan tetangga, tawaran lembur, ikan besar di sungai, anak demam,
kerja bakti kerukunan, wasiat buku, sumbangan, atau jemuran yang ditinggal
hujan. Masing-masing punya 2–3 pilihan dengan konsekuensi berbeda (uang, mood,
energi, kesehatan, reputasi, kerukunan, waktu) dan sebagian mengubah keadaan:
mengadopsi kucing menambah `flags.cat` dan lencana "Penghuni Kedua".

Pintu masuknya dua: aplikasi **📨 Kabar** di ponsel (ringkasan hari ini +
riwayat 12 kabar terakhir) dan hotspot **📨 Kabar dari tetangga** di kamar kos.
Layarnya adegan penuh dengan kartu kertas; pilih dengan klik, angka **1–3**,
atau Spasi/Enter. Hari yang sama selalu memberi kejadian yang sama (bibit
`makeRng(day * 7919 + shift + 13)`), dan game mengusahakan kabar yang belum
pernah kau lihat.

![Layar kejadian: kartu kertas "Listrik mati" di atas ruangan malam dengan pot tanaman](docs/layar-kejadian.jpg)

*Layar kejadian — `kejadian.js` meminjam pelukis ruangan dari `sceneShell.js`,
jadi kabar terasa terjadi di rumahmu sendiri; kartu `.ev-card` berisi judul,
tempat, tiga pilihan, lalu kartu hasil dengan satu tombol `Lanjut`.*

### Utang, kolektor, dan PHK

Ekonomi sekarang punya gigi. Semua pinjaman dicatat `state` dalam satu daftar
`loan`/`kpr`, dan tiap pergantian hari `state.chargeDebt()` memotong cicilan
otomatis dari gajimu saat tidur:

| Sumber | Pokok | Bunga | Cicilan | Catatan |
| --- | --- | --- | --- | --- |
| Pinjaman Kecil | Rp 2.000.000 | 12% | 20 hari | cair hari itu, tanpa syarat |
| Pinjaman Sedang | Rp 5.000.000 | 15% | 45 hari | butuh slip gaji satu bulan |
| Pinjaman Besar | Rp 10.000.000 | 18% | 90 hari | jaminan tiga slip gaji |
| KPR Rumah Kecil | Rp 48.000.000 | 8% | DP 20% + 360 hari | rumah langsung jadi milikmu, biaya hidup ikut naik |

Cicilan harian = `ceil(pokok × (1 + bunga) / hari)` — Pinjaman Kecil berarti
Rp 112.000 tiap hari selama 20 hari. **Motor Bebek Bekas** (Rp 7.500.000 di
aplikasi Bank) mengubah mobilitas: jalan di kota jadi **1,55×** lebih cepat,
bensin Rp 20.000 tiap 7 hari; kalau bensin habis, kamu tertatih 0,82×.

Kalau uangmu tidak cukup, cicilan **tidak** hilang — ia jadi tunggakan yang
berbunga **3% per hari** (`debtLate()`), dan `state.kolektorToday()` menyala.
**Bang Togar**, kolektor bertato leher dan berkacamata hitam, lalu berdiri di
depan kos sejak pagi sampai malam (06.30–21.00) — hotspot **🕶️ Bang Togar**
muncul di daftar tempat & mini-map sampai tunggakanmu lunas, jadi dia
sesekali muncul di jalan yang sama denganmu. Panggil dia (`E`), dan kartu
kertasnya menawarkan tiga jalan:

1. **Bayar sekarang** — semua tunggakan + cicilan hari ini, sekali klik.
2. **Minta tempo dua hari** — tenggat mundur, tapi reputasi −3 dan mood −4.
3. **Diamkan saja** — dia menyita satu barang dari tasmu (yang paling mahal),
   dan kalau tasmu kosong, uangmu disisakan Rp 50.000. Reputasi −6, mood −6,
   kesehatan −4.

Utang juga menagih lewat suasana: selama `worstDebt()` ada, Dompet menampilkan
kotak merah berisi sisa pokok, cicilan, dan hari terlambat; kabar PHK dan
kolektor masuk ke jurnal; dan lencana **Bebas Utang** baru terbuka saat semua
pinjaman (termasuk KPR) lunas.

![Layar kolektor: Bang Togar merokok di depan pagar kos malam hari, kartu kertas berisi jumlah tunggakan dan tiga pilihan](docs/layar-kolektor.jpg)

**PHK benar-benar bisa terjadi.** `state.checkLayoff()` dipanggil tiap hari:
empat kali mangkir, atau enam shift dengan performa ≤ 12, dan kontrakmu
diputus. Esok paginya, saat kamu bangun, layar **Kontrak Diputus** terbuka
sendiri (`paintPhkScene()` — ruang HRD sore, meja, map berkas, Pak Zukerbek):
terima pesangon tiga hari upah, minta surat referensi (uang lebih kecil tapi
reputasi +6), atau diam saja. Sesudahnya `flags.fired` bukan lagi bendera mati:
gaji berhenti, jabatan turun ke level 0, dan lowongan kantor hanya bisa
dilamar lewat hotspot **📋 Loket Lamaran** di kantor setelah **3 hari**
menganggur dengan reputasi ≥ 30. Kalau syaratnya terpenuhi, kamu diterima kembali dengan
**gaji masa percobaan 90%** sampai naik level lagi (`rehirePct`).

![Layar PHK: ruang HRD dengan meja, map, dan Pak Zukerbek di baliknya; kartu "Kontrak Diputus" dengan tiga pilihan](docs/layar-phk.jpg)

### Pasar malam & lomba 17-an

Dua acara kota yang datang sendiri, bukan menu yang selalu terbuka.

**🎪 Pasar Malam** ada di alun-alun setiap **hari ke-25** (dan tiap 30 hari
sesudahnya), pukul **17.00–23.00**. Karcis masuk Rp 15.000. Di dalamnya tiga
stan mini-gim — **Lempar Cincin** (tekan saat penanda di tengah), **Tarik
Tambang** (16 ketukan dalam 5 detik), dan **Tebak Kartu** (satu hati dari tiga
kartu) — masing-masing Rp 6.000–8.000, dengan hadiah Rp 60.000 untuk skor ≥ 0,6 dan
jackpot Rp 150.000 untuk skor ≥ 0,95. Lampu tumblr, bianglala yang
berputar, dan gerobak gorengan dilukis `paintMarketScene()`; tiap stan yang
sudah dimainkan ditandai di kartu, dan `counts.market` menyimpan berapa kali
kamu datang.

![Layar pasar malam: bianglala, tenda biru-putih berlampu, dan kartu tiga stan](docs/layar-pasar.jpg)

**🇮🇩 Lomba 17-an** datang setiap **hari ke-17** pagi (07.00–11.00) di
lapangan. Tiga lomba: **Balap Karung** (ketuk secepatnya), **Panjat Pinang**
(empat tarikan, tekan di puncak), dan **Makan Kerupuk** (tahan lalu lepas tepat
di tengah). Ambang juara 1/2/3 = 0,85 / 0,62 / 0,38 skor; hadiahnya uang,
reputasi, dan mood — juara 1 membuka lencana **Juara 17-an**. Panggung, gapura
merah putih, bunting, dan karung berjajar dilukis `paintLombaScene()`.

![Layar lomba 17-an: gapura merah putih, bunting, tiang pinang, dan kartu tiga lomba dengan hasil juara](docs/layar-lomba.jpg)

Keduanya muncul sebagai hotspot di alun-alun **hanya** saat hari-H, dan
aplikasi ponsel **🎪 Acara** menunjukkan hitungan hari menuju acara berikutnya.

### Aksesibilitas

Menu `Esc` sekarang punya panel **♿ Aksesibilitas** (`akses.js`) dengan tiga
sakelar yang benar-benar mengubah permainan, bukan sekadar kosmetik:

| Setelan | Kelas di `<html>` | Efek |
| --- | --- | --- |
| Kontras tinggi | `a11y-contrast` | garis tepi & teks HUD jadi hitam-putih pekat, kartu dialog dapat bingkai 3 px |
| Kurangi gerak | `a11y-nomotion` | transisi & animasi CSS dimatikan; `systemMotionPref()` menghormati `prefers-reduced-motion` |
| Tombol besar | `a11y-bigtouch` | target sentuh HUD/ponsel membesar (44 px), joystick dinaikkan |
| Skala UI | `--ui-scale` (1,0–1,3) | HUD, panel, dan ponsel ikut membesar lewat variabel CSS |

Setelan disimpan di `state.a11y` (ikut `serialize()`), dan `wireAria()`
memasang `role`/`aria-live` pada `#hud-toast`, `#hud-notes`, `#panel`,
`#dialog`, dan `#overlay` supaya pembaca layar mengumumkan perubahan.

### Ending: sepuluh tahun kemudian

`CONFIG.totalYears` (10 tahun × 360 hari) dan `flags.endingSeen` dulu hanya
angka yang tidak pernah dibaca. Sekarang hari ke-3.600 menutup cerita: setelah
kamu tidur, `game.epilog()` membuka adegan penuh di **atap kos lama saat
senja** (`paintEndingScene()` — gradasi ungu-jingga, matahari rendah, siluet
kota berjendela menyala, tali jemuran, dua cangkir kopi). Naskahnya disusun
dari keadaan akhirmu (`state.epilogue()`) dalam empat bab:

1. **Pekerjaan** — beda kalimat untuk karyawan harian, staf, supervisor, atau
   manajer operasional.
2. **Tempat tinggal** — kos, kontrakan, atau rumah sendiri.
3. **Keluarga** — nama pasangan, lama menikah, anak-anak, dan suhu rumah.
4. **Saranjana** — reputasi, kebiasaan memancing/ibadah, tabungan.

Babnya dibuka satu per satu (`Lanjut`, atau Spasi/Enter), ditutup kalimat
penutup dan enam angka ringkasan. Lalu dua pilihan: **Lanjut main** (cerita
berlanjut ke tahun ke-11, epilog bisa dibaca lagi dari menu) atau **Mulai
cerita baru** (konfirmasi dua kali, lalu simpanan dihapus dan halaman dimuat
ulang). Momen ini otomatis difoto untuk album.

![Buku harian: kartu halaman dengan potret hujan, catatan tangan, dan empat baris jurnal](docs/layar-harian.jpg)

*Halaman buku harian — `paintDiaryScene()` menggambar langit sesuai cuaca,
atap kampung, menara masjid, dan jalan basah; kartu halamannya memuat tanggal,
cuaca, jabatan, chip uang/mood/reputasi, serta catatan tangan pemain.*

![Latar epilog: atap kos saat senja, siluet kota dengan jendela menyala, tali jemuran, dua cangkir kopi, dan menara masjid](docs/layar-epilog.jpg)

*Latar epilog — `paintEndingScene()`: langit senja bergradasi dengan matahari
rendah dan halo, dua lapis siluet kota berjendela kuning, menara masjid
Saranjana, tegalan atap dengan pot tanaman, tali jemuran, dan dua cangkir kopi
yang uapnya bergerak di lapisan hidup.*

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
* Hati ≥ 4 membuka kencan (Rp60.000): adegan tiga giliran percakapan dengan tiga cara menjawab — yang cocok memberi +2 hati.
* Hati ≥ 6 membuka **jadian** (adegan sendiri) — sesudahnya ada pesan harian di ponsel.
* Hati 10 → **lamaran** (adegan sendiri, Rp2–3 jt tergantung tempat); lalu pernikahan (Rp3–12 jt); maksimal **tiga anak**.
* **Monogami ketat**: setelah berpasangan, kandidat lain mentok di 4 hati.
* Kandidat yang tidak pernah didekati akan pindah dari Saranjana setelah satu musim.

### Side job & mini-gim

* **Susun kata** — rekap gudang (upah per kata benar).
* **Memancing** — adegan sungai penuh dengan lembar kail: tunggu tanda ❗ lalu angkat
  sebelum ikan lepas; tiap lemparan 20 menit game. Ikan langsung terjual.
* **Makan** — adegan meja warung: geser di atas piring sampai habis, baru bayar;
  satu kali makan 20 menit game.
* **Masak** — ingat urutan bahan untuk warung Selly.
* **Berkebun** di sawah, bantu sekolah untuk reputasi, periksa klinik untuk kesehatan.
* **Santai** — adegan bangku: tiga tarikan napas berirama; mood naik sebesar ketenanganmu
  (tidak butuh uang, cuma 45 menit).
* **Ibadah** di masjid — tiga tahap diam; mood +7, kesehatan +2 tanpa biaya.
* **Bantu guru** di sekolah — tiga soal ejaan & hitung; reputasi +2…+5 tanpa upah.

---

## Peta & ponsel

![Peta Saranjana: jalan utama, sungai, dan pin semua tempat](docs/peta-saranjana.jpg)

**Mini-map** di kiri bawah selalu mengikuti langkahmu (utara di atas): jalan,
sungai, bangunan, titik warga, kendaraan, dan tempat terdekat. Tekan `M` atau
ikon 🗺️ untuk peta besar — seluruh kota, pin nama tempat, jarak + arah mata
angin tiap tempat (U/TL/T/TG/S/BD/B/BL), skala 10 m, dan penanda "kamu di sini".

**Ponsel** (`P` atau 📱) adalah pusat semua fitur, jadi tidak perlu menghafal
tombol:

| Aplikasi | Isi |
| --- | --- |
| 🗺️ Peta | peta besar + daftar 16 tempat terurut jarak |
| 💬 Pesan | jurnal harian, kabar cuaca, catatan gaji — seperti chat |
| 🎒 Tas · 💗 Hubungan · 📈 Karier | sama dengan panel `I`/`R`/`K` |
| 💳 Dompet | uang tunai, gaji, biaya hidup, jumlah shift, performa, kotak utang + tombol **Bank** |
| 🏦 Bank | pinjaman, KPR, beli motor, status cicilan |
| 🎪 Acara | pasar malam & lomba 17-an: hari-H atau hitungan hari |
| 🏠 Tinggal | pindah kos / kontrakan / rumah |
| ❔ Bantuan · ⚙️ Menu | cara bermain, simpan, kecepatan waktu, kualitas |

Jam dan cuaca di HP ikut berjalan, dan ikon 🔋 memakai energimu.

## Warga yang lalu-lalang

![Angkot, motor, dan warga di Jalan Utama](docs/kota-hidup.jpg)

Selain 15 warga yang berjaga di tempatnya, ada **8 warga berute** yang menyusuri
trotoar utara/selatan, mengelilingi pendopo alun-alun, menyisir taman, depan
pasar, pematang sawah, dan **menyeberang lewat zebra** — bolak-balik sepanjang
hari sesuai jadwal mereka. Mereka mengelak pohon/tiang, minggir kalau kamu
menghalangi, dan berhenti sejenak di ujung rute.

**6 kendaraan** (2 mobil, angkot, 3 motor) berjalan di lajur kirinya masing-masing
di Jalan Utama, mengerem kalau kamu berdiri di depannya, dan menyalakan sorot
lampu di aspal saat malam. Kendaraan terparkir (angkot, mobil, truk) diletakkan
di luar lajur supaya tidak bertabrakan.

## Bangunan penuh & tampilan dalam

Semua bangunan berdiri utuh dari luar — tidak ada atap atau dinding yang
dipotong. Saat kamu menekan **Masuk** di depan sebuah bangunan, ada dua
perlakuan:

**1. Kamar kos & kantor — benar-benar dimasuki.** Kamera dan pemain pindah ke
ruangan milik tempat itu (kamar kos dengan kasur, meja, lemari, jendela; kantor
dengan dua meja kerja, meja bos, mesin absen, dan pantry). Kamu berjalan di
dalamnya dengan WASD/tap, perabot punya tabrakan, dan titik interaksinya ada di
dalam ruangan: **Kasur** (tidur), **Meja Kos** (belajar), **Mesin Absen**,
**Meja Kerja MC**, **Ruang Zukerbek**, **Pantry**. Dekati **Pintu** untuk keluar
kembali ke kota.

**2. Tempat lain — tampilan dalam (close-up).** Warung, minimarket, pasar,
klinik, masjid, sekolah, gudang, kontrakan, rumah Pak RT, dan rumah sakit
menampilkan ruangan diorama yang lengkap dengan perabotnya dari dekat (jarak
±15 m, sudut 40°) plus bilah aksi untuk tempat itu. Kota di sekelilingnya
disembunyikan supaya pandangan bersih.

![Kamar kos & kantor](docs/kamar-kantor.jpg)

![Tampilan dalam](docs/tampilan-dalam.jpg)

## Dunia

Diorama satu kesatuan ±84×78 m: Jalan Utama, alun-alun berpendopo, kantor,
gudang, pasar, sekolah, masjid, klinik, minimarket, warung, kos, kontrakan,
sawah di utara, sungai + dermaga di selatan, taman kota. 24 titik interaksi,
16 label tempat, 23 warga yang hidup sesuai jam (15 menetap + 8 lalu-lalang),
dan 6 kendaraan yang lewat.

**Kamera** perspektif FOV 29° (efek tele/ngecilkan distorsi), pitch 33°, yaw 26°,
terkunci mengikuti pemain. Saat masuk kos/kantor, atap & dinding depan
disembunyikan (cutaway) dan kamera mendekat.

### Cuaca & siklus waktu

Waktu berjalan sendiri: **1 detik nyata = 1,5 menit game** (24 jam game ≈ 16 menit).
Kecepatan bisa diganti ×1/×2/×4 dari menu (`Esc`).

Langit, kabut, warna matahari, dan eksposur diambil dari palet 10 titik jam
(`src/world/palette.js`) lalu dihaluskan tiap frame — jadi fajar, siang, senja,
dan malam benar-benar berbeda, bukan sekadar angka. Malam tetap terbaca:
hemisfer cahaya bulan tidak pernah turun di bawah 0,62 dan lampu jalan menyala
(plus lingkaran cahaya hangat di trotoar).

![Malam di Jalan Utama: lampu jalan menyala, langit biru tua](docs/game-night.jpg)

Cuaca berganti sendiri tiap **2–5 jam game** di antara empat keadaan:

| Cuaca | Matahari | Kabut | Hujan | Efek bermain |
| --- | --- | --- | --- | --- |
| ☀️ Cerah | 100% | tipis | — | cuaca terbaik untuk memancing; jalan 1,0× |
| ⛅ Berawan | 78% | sedang | — | netral; jalan 0,98× |
| ☁️ Mendung | 50% | tebal | — | suasana murung, mood −1/jam; jalan 0,96× |
| 🌧️ Hujan | 33% | tebal + kelabu | deras | mood −3 & energi −2 per jam di luar; jalan 0,84× (0,96× dengan payung) |

Transisi antar cuaca memakan ±0,55 jam game, jadi langit menggelap dan hujan
turun perlahan (bukan lompatan). Setiap perubahan memunculkan notifikasi dan
tercatat di jurnal; HUD menampilkan ikon cuaca di samping jam. Efek mekaniknya
berasal dari `WEATHER_FX` dan hanya berlaku di luar ruangan — di dalam kos,
kantor, atau layar adegan, cuaca cuma pemandangan (lihat bagian *Cuaca yang
menusuk, barang yang hidup, kabar dari tetangga*).

![Hujan di Jalan Utama: cahaya redup, kabut kelabu](docs/game-rain.jpg)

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
src/world/palette.js     palet warna + 10 "mood" per jam (langit, kabut, matahari)
src/world/weather.js     empat keadaan cuaca + transisi halus antar keadaan
src/world/               tekstur kanvas, material, geometri, terrain,
                         props, bangunan, penggabungan statis, tata letak kota
src/world/interiors.js   ruangan dalam: 10 close-up + kamar kos & kantor (dimasuki)
src/characters/rig.js    rig 19 tulang + pembentukan tubuh (loft + skin weight)
src/characters/animator.js  pose prosedural + IK kaki + kedip mata
src/game/data.js         seluruh data desain (karier, kandidat, item, resep, tugas kantor)
src/game/state.js        aturan permainan, waktu, ekonomi, simpan/muat
src/game/player.js       gerak, tabrakan, interaksi
src/game/npcs.js         warga: jadwal, mengembara, menoleh ke pemain
src/game/minimap.js      peta kota (canvas): mini-map HUD & panel peta besar
src/game/traffic.js      kendaraan yang lewat di Jalan Utama
src/game/ui.js           HUD, dialog, panel, ponsel
src/game/minigames.js    susun kata, memancing (lama), masak (lama)
src/game/desktop.js      layar komputer meja kerja: boot, wallpaper, Wot/Ecel/Poin
src/game/wallpaper.js    wallpaper desktop (data URI) — hasil tools/make-wallpaper.mjs
src/game/sceneShell.js   kerangka layar adegan + pelukis latar kartun
src/game/fishing.js      adegan memancing: lembar kail, tanda seru, 20 menit
src/game/eating.js       adegan makan: piring, geser untuk menyuap, bayar
src/game/masak.js        adegan bantu masak: urutan bahan, 3 pesanan, 60 menit
src/game/susun.js        adegan susun stok: tempel label krat, 3 krat, 60 menit
src/game/kebun.js        adegan berkebun: siram & panen 3 petak, usir hama
src/game/periksa.js      adegan periksa: dial suhu & tensi, ritme detak, klinik/RS
src/game/kencan.js       adegan kencan: tiga giliran percakapan, nada jawaban pas
src/game/santai.js       adegan santai: tiga tarikan napas, ketenangan → mood
src/game/ibadah.js       adegan ibadah: tiga tahap diam, lampu ikut terang
src/game/sekolah.js      adegan bantu guru: tiga soal di kelas, reputasi
src/game/audio.js        suara prosedural: SFX, 4 bed ambient, tema harian
src/game/joystick.js     tongkat kendali sentuh (analog) untuk ponsel/tablet
src/game/onboarding.js   panduan tiga halaman + chip tujuan di HUD
src/game/jadian.js       adegan jadian (lapis 1 romansa)
src/game/lamaran.js      adegan lamaran: tempat + satu kalimat (lapis 2)
src/game/pernikahan.js   adegan pernikahan: pesta + janji
src/game/rumah.js        adegan rumah tangga: sambutan, makan malam, anak
src/game/ulangtahun.js   adegan ulang tahun anak: kue + cara merayakan
src/game/harian.js       buku harian otomatis: halaman per hari + ilustrasi
src/game/album.js        album foto: potret momen & tombol kamera di adegan
src/game/lencana.js      panel 30 lencana pencapaian
src/game/debt.js         layar kolektor + kotak utang (Bang Togar)
src/game/phk.js          layar PHK: pesangon, referensi, diam
src/game/pasarmalam.js   pasar malam bulanan: karcis + 3 stan mini-gim
src/game/lomba17.js      lomba 17-an: karung, pinang, kerupuk
src/game/akses.js        panel aksesibilitas, skala UI, ARIA
src/game/epilog.js       ending sepuluh tahun: empat bab + dua pilihan akhir
src/game/kejadian.js     layar kejadian harian (kabar dari tetangga)
src/game/game.js         perakitan & loop utama
tools/preview.mjs        render CPU (tanpa GPU) untuk memeriksa kota/karakter
tools/build-single.mjs   bundler mini → satu berkas HTML
tools/check.mjs          pemeriksaan import, logika, dan bundel
```

### Alat pengembangan

```bash
node tools/preview.mjs --scene=game  --out=/tmp/game.png      # tampilan kamera game
node tools/preview.mjs --scene=game --hour=21 --weather=hujan  # uji malam & hujan
node tools/preview.mjs --scene=city  --out=/tmp/city.png      # seluruh kota
node tools/preview.mjs --scene=char --preset=selly --pose=walk --out=/tmp/c.png
node tools/preview.mjs --scene=char --strip=0,0.25,0.5,0.75   # siklus langkah
node tools/preview.mjs --scene=interior --room=warung          # ruangan close-up
node tools/check.mjs                                          # uji cepat
```

`preview.mjs` merender dengan rasterizer JS sendiri, jadi bisa dipakai di mesin
tanpa GPU. Panduan mengembangkan kode — peta modul, API, resep menambah tempat/NPC/
minigame, dan daftar jebakan — ada di
[`docs/PENGEMBANGAN.md`](docs/PENGEMBANGAN.md); detail pipeline render ada di
[`docs/PIPELINE.md`](docs/PIPELINE.md);
analisis awal & batasan lingkup ada di [`ANALYSIS.md`](ANALYSIS.md);
audit aktivitas mana yang layak jadi layar penuh ada di
[`docs/AUDIT-LAYAR.md`](docs/AUDIT-LAYAR.md).

---

## Peta pengembangan berikutnya

`docs/RENCANA-GIMMICK.md` memuat audit kesiapan main dan daftar gimmick yang
layak masuk: apa saja yang belum ada (suara, tujuan/ending, kontrol sentuh,
autosave), celah desain (romansa berhenti di "menikah", rumah belum bisa
ditinggali, cuaca tanpa efek mekanis), dan rencana romansa lima lapis
(pacaran → lamaran → nikah → rumah tangga → anak & ulang tahun).

## Batasan yang diketahui

* **Suara prosedural saja** — tidak ada musik rekaman; kalau ingin lagu sungguhan, itu
  berarti menambah berkas audio dan mengubah aturan "tanpa aset".
* **Ending tahun ke-10** masih berupa teks; pernikahan dan rumah tangga sudah
  punya adegan sendiri, tetapi belum ada adegan untuk ulang tahun anak atau
  perayaan tahun baru.
* Interaksi memakai menu + jarak, belum ada objek yang bisa diangkat/dipindah.
* Hujan berupa garis jatuh + kabut; belum ada genangan, cipratan, atau petir.
* Kendaraan hanya lewat — belum bisa ditumpangi, dan belum ada lampu lalu lintas.
* Peta bersifat skematik (bukan citra satelit) dan tidak bisa dipakai untuk
  menandai sendiri lokasi tujuan.
* Perangkat sangat lama tanpa WebGL2 akan melihat pesan fallback; kalau
  post-process gagal (layar hitam), game otomatis beralih ke render langsung.

## Lisensi & orisinalitas

MIT untuk kode. Three.js © three.js authors (MIT, lihat `vendor/THREE-LICENSE.txt`).
Semua nama, tokoh, dan tempat orisinal untuk proyek ini: tidak ada aset, nama,
atau mekanik yang diambil dari *Warung Life Simulator* atau karya lain.
Tidak ada pertarungan, dunia terbuka, atau konten dewasa.
