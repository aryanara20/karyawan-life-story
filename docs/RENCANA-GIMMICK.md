# Kesiapan main & peta gimmick

Dokumen ini menjawab dua pertanyaan: **apa yang masih kurang supaya game ini
benar-benar siap dimainkan**, dan **unsur apa lagi yang layak masuk** — termasuk
gimmick dan romansa. Isinya hasil membaca kode, bukan daftar harapan: setiap
butir menyebut berkas atau angka yang benar-benar ada (atau belum ada) di repo.

Status sekarang: 57 modul, satu berkas `dist/` ±2,7 MB, seluruh sistem inti
(waktu, ekonomi, karier, NPC, cuaca, peta, ponsel, suara prosedural, 22 adegan
layar penuh, buku harian, album foto, 30 lencana, epilog 10 tahun, utang/KPR +
kolektor, PHK, pasar malam, lomba 17-an, aksesibilitas) jalan dan lolos
`tools/check.mjs`.

---

## 1. Yang belum masuk — penghalang "siap dimainkan"

| # | Kekurangan | Bukti di kode | Dampak |
| --- | --- | --- | --- |
| ~~P0-1~~ | ~~Tidak ada suara sama sekali~~ | **SELESAI** — `src/game/audio.js` (WebAudio, tanpa aset) | SFX untuk uang/tugas/hari baru, 4 bed ambient (`pagi`/`kerja`/`malam`/`hujan`), tema 8 detik per hari. Tombol nyala/mati di menu. |
| ~~P0-2~~ | ~~Tidak ada tujuan/ending~~ | **SELESAI** — `src/game/epilog.js` + `state.epilogue()`/`endingDue()`/`finishStory()` | `CONFIG.totalYears` (10 × 360 hari) dipakai sebagai `state.storyEndDay`; hari ke-3.600 membuka epilog empat bab dari keadaan akhir, plus pilihan **lanjut main** atau **mulai cerita baru**; `flags.endingSeen` sekarang dibaca menu (epilog bisa dibaca ulang) dan lencana *Sepuluh Tahun*. |
| ~~P0-3~~ | ~~Ponsel tidak bisa berjalan~~ | **SELESAI** — `src/game/joystick.js` + seret kamera di `bindInput()` | Tongkat analog (menyentuh pinggir = lari), seret layar memutar kamera, ketuk tetap jalan ke titik. Gerak relatif kamera. |
| ~~P0-4~~ | ~~Onboarding tipis~~ | **SELESAI** — `src/game/onboarding.js` | Adegan 3 halaman (jalan/kamera → absen → pulang & tidur) + 3 chip tujuan yang mencentang sendiri; hilang setelah selesai atau hari ke-3. |
| ~~P0-5~~ | ~~Autosave hanya per aksi~~ | **SELESAI** — `bindAutosave()` + `tickAutosave()` | Tiap 30 detik, saat tab disembunyikan, dan saat halaman ditinggalkan. Menu menyebut jumlah & jam simpanan terakhir. |

## 2. Celah desain (belum penghalang, tapi terasa)

| # | Celah | Bukti | Kenapa penting |
| --- | --- | --- | --- |
| P1-1 | **Romansa berhenti di kata "menikah"** | `state.marry()` hanya menulis catatan + mood; tidak ada adegan, pasangan tidak pernah muncul, anak hanya angka `flags.children` | Ini justru bagian yang paling ditunggu dari judul "*Life Story*". |
| P1-2 | **Rumah tidak bisa ditinggali** | `HOUSING` punya 3 tingkat, tetapi tidur tetap di hotspot `kos_bed`; `kontrakan` cuma close-up, bukan ruangan yang dimasuki | Beli "Rumah Kecil" Rp2,6 jt/bulan tapi tetap tidur di kos = dunia tidak konsisten. |
| ~~P1-3~~ | ~~**Cuaca tidak menyentuh mekanik**~~ | **SELESAI** — `WEATHER_FX` (`data.js`) + `game.applyWeather()` | Hujan: jalan 0,84× (0,96× dengan payung), mood −3 & energi −2 per jam di luar ruangan. HUD menampilkan 🌂 saat payung bekerja. |
| ~~P1-4~~ | ~~**Dunia tanpa kejadian**~~ | **SELESAI** — `EVENTS` (`data.js`) + `state.rollEvent()` + `kejadian.js` | 12 kabar harian dengan 2–3 pilihan berakibat; muncul ±separuh hari, dicatat di panel 📨 Kabar dan lencana *Warga yang Hadir*. |
| ~~P1-5~~ | ~~**Barang tanpa fungsi**~~ | **SELESAI** — `ITEMS[].use` + `game.useItem()` | Buku bisa dibaca (+1,5 performa/hari), rokok punya kebiasaan, tanaman ditanam (pot muncul di ruangan, +1 mood/hari), payung bekerja otomatis. |
| ~~P1-6~~ | ~~**Ekonomi lurus**~~ | **SELESAI** — `BANK`/`KPR`/`MOTOR` (`data.js`), `state.chargeDebt()`/`settleKolektor()`, `debt.js` | Tiga pinjaman berbunga + denda 3%/hari, KPR 48 jt (DP 20%, 360 hari), kolektor **Bang Togar** yang datang sendiri saat menunggak, dan motor Rp7,5 jt (jalan ×1,55, bensin Rp20 rb/7 hari). |

---

## 3. Gimmick yang layak masuk

Diurutkan dari yang paling murah. "Murah" = bisa dikerjakan dengan pola yang
sudah ada (`openScene()` + pelukis kanvas + data di `data.js`).

### 3.1 Murah (≤ 1 sesi kerja)

1. ~~**Buku harian otomatis**~~ — **SELESAI** (`harian.js`): halaman harian
   dirangkum `state.closeDiaryPage()` saat hari berganti (tidak bergantung pada
   jurnal 40 catatan), ilustrasi `paintDiaryScene()` mengikuti cuaca, satu
   kalimat tangan per hari, 60 halaman terakhir disimpan.
2. ~~**Payung saat hujan**~~ — **SELESAI** — `WEATHER_FX.hujanPayung`
   (jalan 0,96× bukan 0,84×, mood −1 bukan −3), dipakai otomatis selama payung
   ada di tas; tagihan ditagih per jam lewat `wetMinutes`.
3. ~~**Kucing kos**~~ — **SELESAI** (jalur kejadian harian): kabar *Kucing di
   depan pintu* → `flags.cat` + lencana **Penghuni Kedua**. Memberi makan
   harian belum ada — kandidat berikutnya.
4. **Pesan singkat ke pasangan** — aplikasi "Pesan" sudah ada; tambah tombol
   "kirim pesan" ke kandidat (sekali/hari, +1 hati, 5 menit).
5. **Hadiah ulang tahun** — tiap 30 hari ada ulang tahun pemain; kandidat yang
   hatinya ≥ 3 mengirim hadiah (uang/barang), mood +8.

### 3.2 Sedang (2–3 sesi)

6. ~~**Album foto**~~ — **SELESAI** (`album.js`): tombol 📷 di setiap layar
   adegan (`openScene()` → `ui.onShot` → `state.addShot`, 8 jepretan) **dan**
   sembilan momen wajib yang dipotret sendiri game (`takeMoment`/`autoMoments`):
   kencan pertama, jadian, lamaran, nikah, anak pertama, ulang tahun, rumah,
   promosi, epilog.
7. ~~**Pasar malam bulanan**~~ — **SELESAI** (`pasarmalam.js`): hari ke-25
   tiap bulan, 17.00–23.00; karcis Rp15 rb, tiga stan (lempar cincin, tarik
   tambang, tebak kartu), hadiah Rp60 rb, jackpot Rp150 rb.
8. ~~**Lomba 17 Agustus**~~ — **SELESAI** (`lomba17.js`): hari ke-17 pagi di
   lapangan; balap karung, panjat pinang, makan kerupuk; juara 1/2/3 = uang +
   reputasi + mood, plus lencana **Juara 17-an**.
9. ~~**Utang & KPR**~~ — **SELESAI** (`debt.js` + `BANK`/`KPR`): tiga pinjaman
   (2/5/10 jt, bunga 12–18%), denda 3%/hari, tempo 2 hari, penyitaan barang
   kalau didiamkan; KPR Rp48 jt (DP 20%, 360 hari) langsung memberi rumah.
   Kolektor **Bang Togar** berdiri di depan kos selama ada tunggakan.
10. ~~**Transport**~~ — **SELESAI** (`MOTOR` + `game.motorFactor()`): motor
    Rp7,5 jt di aplikasi Bank, jalan kota ×1,55, bensin Rp20 rb tiap 7 hari;
    tanpa bensin ×0,82.

### 3.3 Besar (satu gelombang penuh)

11. ~~**Ending 10 tahun**~~ — **SELESAI** (`epilog.js`): hari ke-3.600
    (`state.storyEndDay`) membuka adegan senja di atap kos lama; epilog disusun
    dari karier, rumah, keluarga, dan kota dalam empat bab, lalu "lanjut main"
    (tahun ke-11) atau "mulai cerita baru" (simpanan dihapus).
12. ~~**Pencapaian**~~ — **SELESAI** (`lencana.js`): 30 lencana (Gaji Pertama,
    Manajer Operasional, Tiga Anak, Kolektor Ikan, Rajin Ibadah, Sepuluh Tahun,
    …) sebagai aplikasi ponsel, diperiksa tiap pergantian hari.
13. ~~**Suara prosedural**~~ — **sudah ada** (`audio.js`): satu pad ambient per
    (pagi/kerja/malam/hujan), klik & koin untuk UI, dan tema 8 detik yang
    berganti tiap pergantian hari.

---

## 4. Romansa: dari "angka" jadi cerita

Sebelum gelombang B: bicara (+1 hati/hari) → hadiah (+2) → kencan (adegan,
❤ +1…+7) → lamaran (Rp2 jt) → nikah (Rp6 jt) → anak (Rp3 jt, maks 3). Semua
langkah setelah kencan hanya angka. Rencana lima lapis:

| Lapis | Isi | Mekanik |
| --- | --- | --- |
| **1. Pacaran** | Di hati ≥ 6, muncul pilihan "Jadian" → adegan pendek (`paintRestScene` senja) | Status `partner` sebelum lamaran; membuka "kirim pesan" harian |
| **2. Lamaran** | Adegan cincin di tempat favorit kandidat (`DATE_LOOKS` + `DATE_TALK.by[id].open`) | Rp2 jt, hati 10, satu pilihan kata yang menentukan reaksi |
| **3. Nikah** | **Adegan penuh baru** `paintWeddingScene()`: pendopo, kursi warga, kedua mempelai, pilihan besar-kecil pesta | Rp3 jt / Rp6 jt / Rp12 jt → reputasi + mood + jumlah tamu |
| **4. Rumah tangga** | Pasangan **muncul di rumah** (interior rumah/kontrakan yang bisa dimasuki); "makan malam bersama" tiap hari (+mood, +kerukunan); "kencan di rumah" varian adegan kencan | Stat baru `kerukunan` 0–100; turun kalau jarang pulang, naik kalau makan malam |
| **5. Anak & ulang tahun** | Anak tampil di rumah dengan 3 tingkat umur (bayi/anak/remaja per 12 bulan); biaya sekolah; ulang tahun pernikahan tiap 30 hari | `flags.children` + `flags.childAges[]`; hadiah ulang tahun → mood + kerukunan |

**Status 2026-12-02: kelima lapis sudah dikerjakan.**
Lapis **3** jadi `pernikahan.js` + `paintWeddingScene()` (pilih besarnya pesta →
ucapkan janji → `state.marry({ tier, vowOk })`). Lapis **4** dan **5** jadi
`rumah.js` + `paintHomeScene()` dengan stat baru `flags.harmony` (0–100):
`sapaan → cara menyambut → makan malam → main dengan anak`, plus
`state.childAges()` yang membuat anak tumbuh sendiri dan biaya sekolah tiap
musim. Lapis **1 (jadian)** jadi `jadian.js` + `state.becomeCouple()`: hati ≥ 6 membuka
adegan pendek (cara bilang → jawaban; nada yang pas = hati/mood lebih), status
`flags.couple` + aplikasi **💌 Pacar** dengan satu pesan harian. Lapis **2
(lamaran)** jadi `lamaran.js` + `paintLamaranScene()`: pilih tempat (Rp2–3 jt,
latar ikut berganti sampai siluet keluarga di beranda) → satu kalimat yang
menentukan reaksi (`best` = bonus, `avoid` = minta waktu dua hari), lalu
`state.propose({ place, wordsOk })`. **Ulang tahun anak** juga naik jadi aksi
sendiri (`ulangtahun.js` + `paintBirthdayScene()`): hotspot 🎂 muncul di kamar
saat jatuh tempo, kue × cara merayakan, dan `state.celebrateBirthday()`.

Efek samping yang bagus: `kerukunan` rendah membuka adegan "bicara dari hati"
(tenang, tanpa skor — pola `ibadah.js`), dan anak remaja bisa ikut kerja bakti
(reputasi kecil). Jadi romansa tidak berhenti jadi lencana.

---

## 5. Urutan yang saya sarankan

1. ~~**Gelombang A — "layak dibuka orang lain"**: suara prosedural (P0-1) +
   joystick sentuh (P0-3) + onboarding 3 langkah (P0-4) + autosave saat tab
   ditutup (P0-5).~~ **Selesai 2026-12-02** — keempatnya masuk sekaligus; lihat
   README "Suara, sentuh, dan hari pertama" dan `docs/PENGEMBANGAN.md` §6.6e.
2. ~~**Gelombang B — "romansa jadi cerita"**: nikah (adegan) → rumah tangga →
   anak, sekaligus membereskan P1-1 dan P1-2.~~ **Selesai** — ditutup dengan
   jadian + adegan lamaran (lapis 1–2) dan ulang tahun anak sebagai aksi
   sendiri, jadi kelima lapis benar-benar jadi adegan.
3. ~~**Gelombang C — "alasan kembali"**: buku harian + album foto + ending
   10 tahun + pencapaian (P0-2, gimmick 1, 6, 11, 12).~~ **Selesai** — empat
   aplikasi ponsel (`harian.js`, `album.js`, `lencana.js`) + `epilog.js`;
   lihat README "Buku harian, album, dan lencana" dan `docs/PENGEMBANGAN.md`
   §6.6g.
4. ~~**Gelombang D — "dunia hidup"**: payung hujan (P1-3) + barang berfungsi
   (P1-5) + kejadian harian & kucing kos (P1-4, gimmick 2–3).~~ **Selesai** —
   `WEATHER_FX`, `ITEMS[].use`, `EVENTS` + `kejadian.js`, pot tanaman di
   ruangan; lihat README "Cuaca yang menusuk, barang yang hidup, kabar dari
   tetangga" dan `docs/PENGEMBANGAN.md` §6.6h.

5. ~~**Gelombang E — "kota yang menagih"**: utang & KPR + kolektor (P1-6,
   gimmick 9), transport (gimmick 10), pasar malam (gimmick 7), lomba 17-an
   (gimmick 8), plus panel aksesibilitas.~~ **Selesai** — `debt.js`, `phk.js`
   (PHK benar-benar memutus gaji, `flags.fired` sekarang hidup), `pasarmalam.js`,
   `lomba17.js`, `akses.js` + empat pelukis baru di `sceneShell.js`; lihat
   README "Utang, kolektor, dan PHK" / "Pasar malam & 17-an" / "Aksesibilitas"
   dan `docs/PENGEMBANGAN.md` §6.6i.

Gelombang B dan C saling menguatkan: adegan nikah & anak jadi halaman buku
harian dan foto album, dan semuanya bermuara di epilog 10 tahun. Gelombang D
membuat dunia bergerak sendiri; gelombang E membuatnya **menagih** — cicilan
jatuh tempo, kontrak bisa diputus, dan kota punya dua malam yang ditunggu.
