# Audit: aktivitas mana yang layak jadi layar penuh

Dokumen ini menjawab satu pertanyaan: setelah memancing, makan, meja kerja,
bantu masak, dan susun stok dibuat **selayar penuh bergaya kartun** (bukan dialog
kecil), aktivitas lain mana yang bisa diperlakukan sama — dan mana yang
sebaiknya tetap seperti sekarang.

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

Ketiganya **sudah bergaya kartun penuh**: latar dilukis di kanvas, UI-nya kertas
stiker. Dua yang terakhir memakai `openScene()` dari `sceneShell.js`;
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
| 3 | `berkebun` **Berkebun** | `sawah_main` | **tidak ada interaksi** — cuma toast + uang acak | 50 mnt, energi −12, kesehatan +2, upah 12–21 rb | **Ya, berikutnya** | 4 | 4 | Satu-satunya hotspot kota yang sama sekali tanpa mekanik. Latar sawah (petak hijau, scarecrow, dangau) jelas beda dari dermaga. Minigame: tanam → siram → panen dengan ritme. |
| 4 | `checkup` **Periksa** | `klinik_main`, `rs_main` | toast (uang −35 rb, kesehatan +26) | 40 mnt | **Ya** | 3 | 3 | Layar ruang periksa: termometer, tensimeter, dokter. Minigame ritme napas/detak. Menambah dilema uang vs kesehatan. Dua hotspot bisa berbagi satu adegan. |
| 5 | `date` **Kencan** | `alun_pendopo`, `taman_bench` | **belum ada handler** — jatuh ke "Tidak ada yang bisa dilakukan" | — | **Ya, tapi besar** | 5 | 2 | Aksi sudah terdaftar di hotspot tapi belum diimplementasi. Butuh penulisan dialog + sistem pilihan; bisa jadi adegan "meja untuk dua" seperti `eating.js` (pesan minum, pilih topik). Nilai emosional tertinggi di game ini. |
| 6 | `santai` **Santai** | `alun_pendopo`, `taman_bench`, `sawah_main` | toast | 45 mnt, mood +9, energi +6 | Boleh | 3 | 4 | Adegan bangku taman saat senja (langit di `paintWaterScene` bisa dipakai ulang + bangku). Minigame ringan: lempar koin ke kolam / tiup dandelion. Cocok sebagai "jeda" setelah kerja. |
| 7 | `ibadah` **Ibadah** | `masjid_main` | toast | 30 mnt, mood +7, kesehatan +2 | Boleh | 3 | 3 | Interior masjid: karpet, mihrab, lampu; adegan tenang tanpa skor (tekan tahan untuk "diam"). Risiko: terasa kosong kalau tanpa mekanik. |
| 8 | `bantu_guru` **Bantu Guru** | `sekolah_main` | toast | 60 mnt, reputasi +5, mood +4, energi −8 | Boleh | 3 | 3 | Kelas dengan papan tulis; minigame ejaan/berhitung bareng anak (komponen `workTyping` bisa dipinjam). |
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

**#2 Susun Stok juga sudah dikerjakan** (`susun.js`, `paintStorageScene()`):
tiga krat per sesi, label diisi dengan menekan huruf, salah huruf memotong
waktu. Aturan "keluar di tengah jalan = tidak dibayar" dipakai di dua adegan
baru ini (`abort()` → `aborted: true`).

**Berikutnya #3 Berkebun** (`sawah_main`). Alasannya:

- Satu-satunya hotspot kota yang benar-benar **tidak punya mekanik**: sekarang
  hanya toast lalu uang acak 12–21 ribu.
- Latarnya paling berbeda dari yang sudah ada: petak sawah, dangau, scarecrow,
  langit luas — modal visual besar untuk suasana.
- Polanya sudah matang: `openKebun(game)` → `{petak, panen, aborted}` → upah di
  `game.js`, sama seperti dapur dan gudang.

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
