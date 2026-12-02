/**
 * data.js — seluruh data desain game (tanpa logika).
 *
 * Semua nama, tempat, dan tokoh orisinal untuk "Karyawan Life Story".
 * Angka ekonomi mengikuti dokumen desain: gaji awal Rp3,5 juta/bulan,
 * biaya hidup ±Rp1,95 juta/bulan, uang awal Rp500.000.
 */

export const CONFIG = {
  startMoney: 500000,
  livingCostMonthly: 1950000,
  minutesPerRealSecond: 1.5,     // 1 detik nyata = 1,5 menit game (24 jam ≈ 16 menit)
  dayStartHour: 6,
  dayEndHour: 23.5,
  shiftHours: 8,
  overtimeRate: 50000,
  overtimeMaxHours: 2,
  energyPerHourWork: 9,
  maxChildren: 3,
  seasonDays: 30,
  totalYears: 10,
};

/**
 * **Efek cuaca pada pemain** (gelombang "dunia hidup").
 *
 * Cuaca dulu hanya mengubah cahaya. Sekarang `hujan` dan `mendung` menyentuh
 * mekanik: jalan melambat dan — kalau kamu berada di luar ruangan — mood &
 * energi terkikis tiap jam game. Payung di tas menahan sebagian besar efeknya.
 *
 * Angka `mood`/`energy` di sini adalah **per jam game** (60 menit), diterapkan
 * `game.applyWeather()`; `walk` mengalikan kecepatan jalan (2,55 / 4,6 m/s).
 */
export const WEATHER_FX = {
  cerah: { walk: 1, mood: 0, energy: 0, wet: false },
  berawan: { walk: 1, mood: 0, energy: 0, wet: false },
  mendung: { walk: 0.96, mood: -1, energy: 0, wet: false },
  hujan: { walk: 0.84, mood: -3, energy: -2, wet: true },
  // dipakai saat `hujan` + payung ada di tas
  hujanPayung: { walk: 0.96, mood: -1, energy: 0, wet: true },
};

/* ==========================================================================
 * Karier
 * ========================================================================== */
export const CAREER = [
  { level: 0, title: 'Karyawan Harian', salary: 3500000, need: 0, note: 'Kontrak harian di PT. Maju Mundur Aman Sentosa.' },
  { level: 1, title: 'Staf Tetap', salary: 4200000, need: 62, note: 'Kontrak tetap, dapat tunjangan makan.' },
  { level: 2, title: 'Staf Senior', salary: 5500000, need: 74, note: 'Dipercaya memegang laporan bulanan.' },
  { level: 3, title: 'Supervisor', salary: 7500000, need: 84, note: 'Memimpin satu tim kecil.' },
  { level: 4, title: 'Manajer Operasional', salary: 10000000, need: 92, note: 'Kursi dekat jendela, kopi sendiri.' },
];

/* ==========================================================================
 * Ekonomi & barang
 * ========================================================================== */
export const ITEMS = {
  makan: { name: 'Nasi + Lauk Warung', price: 15000, icon: '🍛', energy: 26, mood: 6, health: 3 },
  kopi: { name: 'Kopi Sachet', price: 6000, icon: '☕', energy: 14, mood: 3 },
  rokok: { name: 'Bungkus Rokok', price: 25000, icon: '🚬', energy: 0, mood: 5, health: -8,
    use: 'merokok', useLabel: 'Merokok', useHint: 'Mood naik, kesehatan turun, bisa jadi kebiasaan' },
  obat: { name: 'Obat Warung', price: 18000, icon: '💊', health: 22 },
  bunga: { name: 'Buket Bunga', price: 45000, icon: '💐', gift: 2 },
  cokelat: { name: 'Cokelat Kotak', price: 32000, icon: '🍫', gift: 2 },
  buku: { name: 'Buku Bacaan', price: 55000, icon: '📚', gift: 1, study: 1,
    use: 'baca', useLabel: 'Baca (30 mnt)', useHint: '+1,5 performa, sekali sehari' },
  kain: { name: 'Kain Batik Lipat', price: 70000, icon: '🧣', gift: 3 },
  tanaman: { name: 'Tanaman Kecil', price: 40000, icon: '🪴', gift: 2,
    use: 'tanam', useLabel: 'Taruh di rumah', useHint: '+1 mood tiap hari (maks 3 pot)' },
  payung: { name: 'Payung Lipat', price: 35000, icon: '🌂', gift: 1,
    use: 'payung', passive: true, useLabel: 'Dipakai otomatis', useHint: 'Menahan hujan saat di jalan' },
};

export const HOUSING = [
  { id: 'kos', name: 'Kos Kamar 3×3', cost: 900000, energy: 0, mood: 0, note: 'Kasur lipat, kipas, dengar TV tetangga.' },
  { id: 'kontrakan', name: 'Kontrakan Sederhana', cost: 1500000, energy: 4, mood: 6, note: 'Ada dapur dan kamar mandi dalam.' },
  { id: 'rumah', name: 'Rumah Kecil', cost: 2600000, energy: 8, mood: 12, note: 'Rumah sendiri di Jalan Utama.' },
];

/* ==========================================================================
 * Kandidat romantis (10 orang)
 * ========================================================================== */
export const CANDIDATES = [
  {
    id: 'ama', name: 'Ama', role: 'Perawat Klinik', place: 'klinik', hour: [8, 20],
    look: 'ama', likes: ['tanaman', 'buku'], dislikes: ['rokok'],
    bio: 'Perawat muda di Klinik Saranjana. Sabar, tapi kalau soal kesehatan ia keras kepala.',
    greet: ['Eh, kamu yang kemarin datang check-up ya?', 'Halo. Jangan lupa istirahat, ya.', 'Kamu kelihatan capek. Duduk dulu?'],
    topics: [
      { q: 'Kerja di klinik ramai?', a: 'Lumayan. Musim hujan begini pasti banyak anak demam. Aku suka lihat mereka pulih.' },
      { q: 'Kamu nggak pernah libur?', a: 'Libur, kok. Cuma kalau ada yang sakit, ya... susah menolak.' },
    ],
  },
  {
    id: 'selly', name: 'Selly', role: 'Pemilik Warung', place: 'warung', hour: [6, 21],
    look: 'selly', likes: ['makan', 'bunga'], dislikes: ['cokelat'],
    bio: 'Warungnya selalu ramai. Cerewet, hangat, dan tahu gosip se-Saranjana.',
    greet: ['Eh datang! Mau yang biasa?', 'Kamu telat makan lagi ya?', 'Sini sini, ada gorengan baru.'],
    topics: [
      { q: 'Warungnya laris sekali.', a: 'Alhamdulillah. Tapi kalau kamu nggak datang, rasanya sepi.' },
      { q: 'Nggak capek jualan tiap hari?', a: 'Capek. Tapi kalau tutup, orang-orang pada nanya. Ya sudah.' },
    ],
  },
  {
    id: 'mona', name: 'Mona', role: 'Admin Kantor', place: 'kantor', hour: [8, 17],
    look: 'mona', likes: ['buku', 'kopi'], dislikes: ['rokok'],
    bio: 'Admin di kantor yang sama. Rapi, tenang, dan tahu semua jadwal rapat.',
    greet: ['Eh, kamu belum absen?', 'Ada surat untuk kamu di meja.', 'Hari ini Zukerbek lagi banyak tugas.'],
    topics: [
      { q: 'Kamu nggak bosan kerja administrasi?', a: 'Bosan itu pilihan. Aku suka kalau semuanya rapi.' },
      { q: 'Ada tips biar nggak kena marah bos?', a: 'Lapor lebih awal. Itu saja.' },
    ],
  },
  {
    id: 'ilma', name: 'Ilma', role: 'Supervisor', place: 'kantor', hour: [8, 18],
    look: 'ilma', likes: ['buku', 'kain'], dislikes: ['makan'],
    bio: 'Supervisor ambisius. Tegas, jarang senyum, tapi adil.',
    greet: ['Laporanmu sudah?', 'Jangan pulang sebelum rekap selesai.', 'Kamu punya potensi. Sayang kalau disia-siakan.'],
    topics: [
      { q: 'Susah jadi orang tegas?', a: 'Tidak. Yang susah itu tetap tegas pada diri sendiri.' },
      { q: 'Kamu punya waktu luang?', a: 'Sabtu sore. Kalau kamu berani mengajak, ajak.' },
    ],
  },
  {
    id: 'humaira', name: 'Humaira', role: 'Guru Sekolah', place: 'sekolah', hour: [7, 15],
    look: 'humaira', likes: ['buku', 'tanaman'], dislikes: ['rokok'],
    bio: 'Guru di SD Saranjana. Lembut, rapi, dan sabar menghadapi 32 anak.',
    greet: ['Anak-anak tadi bertanya soal pekerjaanmu.', 'Mau bantu bagi buku?', 'Pulang kerja langsung ke sini?'],
    topics: [
      { q: 'Kenapa jadi guru?', a: 'Karena dulu ada guru yang percaya sama aku. Aku cuma meneruskan.' },
      { q: 'Anak-anak nakal nggak?', a: 'Nakal. Tapi mereka selalu minta aku cerita sebelum pulang.' },
    ],
  },
  {
    id: 'raga', name: 'Raga', role: 'Sopir Angkutan', place: 'alun', hour: [7, 18],
    look: 'raga', likes: ['kopi', 'rokok'], dislikes: ['bunga'],
    bio: 'Sopir angkutan jurusan Saranjana–Plaza. Banyak cerita, banyak rute.',
    greet: ['Naik? Gratis buat kamu.', 'Tadi aku lihat kamu lari-lari di jalan.', 'Saranjana pagi ini dingin, ya.'],
    topics: [
      { q: 'Rute mana yang paling kamu suka?', a: 'Yang lewat sawah. Sebelum matahari tinggi.' },
      { q: 'Nggak mau kerja kantoran?', a: 'Aku nggak betah duduk diam delapan jam.' },
    ],
  },
  {
    id: 'ardi', name: 'Ardi', role: 'Staf Gudang', place: 'gudang', hour: [7, 17],
    look: 'ardi', likes: ['makan', 'kopi'], dislikes: ['payung'],
    bio: 'Rekan kerja yang paling dulu menyapamu. Pekerja keras, rendah hati.',
    greet: ['Kamu sudah makan? Aku bawa bekal lebih.', 'Stok hari ini berat, tapi bisa.', 'Nanti pulang bareng?'],
    topics: [
      { q: 'Kenapa masih di gudang?', a: 'Aku belum siap pindah meja. Di sini aku tahu apa yang aku kerjakan.' },
      { q: 'Kerja paling berat hari ini?', a: 'Angkat kardus yang isinya kopi. Ironis, ya.' },
    ],
  },
  {
    id: 'bara', name: 'Bara', role: 'Montir Bengkel', place: 'pasar', hour: [8, 19],
    look: 'bara', likes: ['rokok', 'kopi'], dislikes: ['buku'],
    bio: 'Montir di bengkel dekat pasar. Tangan berminyak, omongannya blak-blakan.',
    greet: ['Ada yang bunyi di motormu?', 'Jangan takut kotor, sini.', 'Kamu ini kalau jalan, dilihatin terus.'],
    topics: [
      { q: 'Bisa benerin apa saja?', a: 'Yang penting jangan benerin perasaan orang.' },
      { q: 'Bengkel sepi nggak?', a: 'Kalau sepi, aku dengar radio. Lumayan.' },
    ],
  },
  {
    id: 'kanz', name: 'Kanz', role: 'Desainer Lepas', place: 'taman', hour: [10, 20],
    look: 'kanz', likes: ['buku', 'cokelat'], dislikes: ['rokok'],
    bio: 'Kerja dari kafe dan taman kota. Banyak ide, sedikit tidur.',
    greet: ['Aku baru bikin poster, mau lihat?', 'Taman ini kafe gratis, tahu nggak.', 'Kamu punya ide buat nama warung?'],
    topics: [
      { q: 'Freelance itu berat?', a: 'Berat kalau nggak ada klien. Seru kalau ada.' },
      { q: 'Kamu nggak tidur?', a: 'Tidur itu untuk orang yang deadline-nya sudah selesai.' },
    ],
  },
  {
    id: 'pebri', name: 'Pebri', role: 'Koki Warung', place: 'warung', hour: [9, 22],
    look: 'pebri', likes: ['makan', 'kain'], dislikes: ['rokok'],
    bio: 'Koki di warung Selly. Bicara sedikit, memasak banyak.',
    greet: ['Coba dulu, resep baru.', 'Pedasnya cukup?', 'Kamu makan terlalu cepat.'],
    topics: [
      { q: 'Siapa yang ajari masak?', a: 'Ibu. Dengan cara memarahi saya tiap hari.' },
      { q: 'Menu favoritmu?', a: 'Yang dimakan orang sampai diam.' },
    ],
  },
];

/* ==========================================================================
 * Minigame
 * ========================================================================== */
export const WORD_POOL = [
  ['SARANJANA', 'Kota kecil tempat kamu bekerja'],
  ['KARYAWAN', 'Status yang kamu perjuangkan'],
  ['LEMBUR', 'Waktu yang tidak pernah cukup'],
  ['KANTOR', 'Tempat kopi habis paling cepat'],
  ['WARUNG', 'Tempat makan paling jujur'],
  ['GAJI', 'Tanggal yang ditunggu tiap bulan'],
  ['CINTA', 'Hal yang tidak ada di slip gaji'],
  ['SAWAH', 'Hijau di utara kota'],
  ['PASAR', 'Rame sejak subuh'],
  ['JEMBATAN', 'Penghubung dua sisi sungai'],
];

export const FISH_TABLE = [
  { name: 'Ikan Sepat', value: 12000, weight: 40 },
  { name: 'Ikan Nila', value: 22000, weight: 30 },
  { name: 'Ikan Lele', value: 18000, weight: 20 },
  { name: 'Udang Sungai', value: 30000, weight: 8 },
  { name: 'Botol Bekas', value: 500, weight: 12 },
];

export const COOK_RECIPES = [
  { name: 'Nasi Goreng', seq: ['Bawang', 'Nasi', 'Telur', 'Kecap'], pay: 20000 },
  { name: 'Mie Goreng', seq: ['Bawang', 'Mie', 'Telur', 'Sawi'], pay: 18000 },
  { name: 'Soto Ayam', seq: ['Bawang', 'Ayam', 'Kunyit', 'Soun'], pay: 24000 },
  { name: 'Pisang Goreng', seq: ['Tepung', 'Pisang', 'Gula'], pay: 14000 },
];

/* ==========================================================================
 * Jadwal harian (untuk HUD & saran)
 * ========================================================================== */
export const SCHEDULE_HINTS = [
  { from: 5, to: 7.5, text: 'Mandí, sarapan, berangkat.' },
  { from: 7.5, to: 8, text: 'Absen sebelum jam 08.00.' },
  { from: 8, to: 12, text: 'Jam kerja pagi.' },
  { from: 12, to: 13, text: 'Istirahat siang.' },
  { from: 13, to: 17, text: 'Jam kerja sore.' },
  { from: 17, to: 21, text: 'Waktu bebas: makan, kencan, side job.' },
  { from: 21, to: 24, text: 'Pulang, istirahat. Tidur sebelum jam 23.30.' },
];

/* ==========================================================================
 * Pekerjaan kantor: 3 tugas per hari (2 pagi, 1 siang) dengan aplikasi
 * "Mirosof" tiruan (parodi Word/Excel/PowerPoint). Semua datanya di sini
 * supaya mudah ditambah.
 *
 * Alur: pemain duduk di meja kerja → desktop terbuka → papan tugas →
 * setiap tugas membuka satu aplikasi (Word/Excel/PowerPoint) berisi mini-gim.
 * Satu tugas memakan 2 jam game.
 * ========================================================================== */

export const WORK_APPS = {
  word: {
    id: 'word', name: 'Mirosof Wot', short: 'Wot', icon: '📄',
    color: '#2b579a', tint: '#e8eef8', file: 'Laporan.docx',
    hint: 'Ketik dokumen dengan cepat dan teliti.',
  },
  excel: {
    id: 'excel', name: 'Mirosof Ecel', short: 'Ecel', icon: '📊',
    color: '#217346', tint: '#e6f4ec', file: 'Rekap.xlsx',
    hint: 'Hitung cepat di lembar kerja.',
  },
  powerpoint: {
    id: 'powerpoint', name: 'Mirosof Poin', short: 'Poin', icon: '📽️',
    color: '#b7472a', tint: '#f8eae5', file: 'Presentasi.pptx',
    hint: 'Susun slide yang teracak jadi urutan benar.',
  },
};

/** Tiga slot kerja per hari. `start` jam game saat tugas boleh dimulai. */
export const WORK_SLOTS = [
  { i: 0, start: 8, end: 10, label: 'Pagi', time: '08.00–10.00' },
  { i: 1, start: 10, end: 12, label: 'Pagi', time: '10.00–12.00' },
  { i: 2, start: 13, end: 15, label: 'Siang', time: '13.00–15.00' },
];

/** Jam istirahat: tugas ke-3 baru boleh setelah 13.00. */
export const WORK_BREAK = { from: 12, to: 13 };

/** Kumpulan tugas. Tambah baris baru di sini → langsung ikut diacak per hari. */
export const WORK_TASK_POOL = [
  { id: 'laporan_mingguan', app: 'word', slot: 0, title: 'Laporan mingguan cabang', brief: 'Ketik laporan penjualan minggu ini.' },
  { id: 'notulen_rapat', app: 'word', slot: 0, title: 'Notulen rapat koordinasi', brief: 'Salin notulen rapat pagi untuk arsip.' },
  { id: 'surat_klien', app: 'word', slot: 0, title: 'Surat penawaran klien', brief: 'Ketik surat penawaran untuk klien baru.' },
  { id: 'rekap_stok', app: 'excel', slot: 1, title: 'Rekap stok gudang', brief: 'Hitung jumlah kardus dan harga satuan.' },
  { id: 'hitung_lembur', app: 'excel', slot: 1, title: 'Perhitungan lembur', brief: 'Hitung upah lembur karyawan bulan ini.' },
  { id: 'rekap_kas', app: 'excel', slot: 1, title: 'Rekap kas harian', brief: 'Jumlahkan pemasukan dan pengeluaran.' },
  { id: 'slide_rapat', app: 'powerpoint', slot: 2, title: 'Slide rapat senin', brief: 'Susun urutan slide supaya rapi.' },
  { id: 'slide_produk', app: 'powerpoint', slot: 2, title: 'Slide peluncuran produk', brief: 'Rapikan urutan slide presentasi.' },
];

/** Kalimat untuk mini-gim mengetik (Word). */
export const WORK_TEXTS = [
  'Penjualan cabang Saranjana minggu ini naik dua belas persen dibanding minggu lalu.',
  'Stok gudang bagian timur perlu ditambah karena permintaan pasar terus meningkat.',
  'Rapat koordinasi hari Senin membahas anggaran promosi dan jadwal pengiriman barang.',
  'Laporan bulanan harus dikirim ke kantor pusat sebelum tanggal lima setiap bulan.',
  'Karyawan baru mengikuti pelatihan keselamatan kerja selama tiga hari di aula kantor.',
  'Pengiriman ke toko mitra di Kecamatan Klaten ditunda satu hari karena cuaca buruk.',
  'Target penjualan kuartal ini sebesar empat ratus juta rupiah dan sudah tercapai separuh.',
  'Kas kecil bulan ini dipakai untuk membeli alat tulis, air minum, dan biaya perjalanan.',
];

/** Pilih 3 tugas untuk satu hari; sama setiap kali hari itu dimuat ulang. */
export function makeDailyTasks(day, rng = Math.random) {
  const pickFrom = (list) => list[Math.floor(rng() * list.length) % list.length];
  return WORK_SLOTS.map((slot) => {
    const pool = WORK_TASK_POOL.filter((t) => t.slot === slot.i);
    const def = pickFrom(pool.length ? pool : WORK_TASK_POOL);
    return { ...def, slot: slot.i, done: false, quality: 0, paid: 0 };
  });
}

/* ==========================================================================
 * Adegan memancing & makan (sceneShell.js + fishing.js + eating.js)
 * ========================================================================== */

/** Tempat memancing: nama & suasana latar. */
export const FISH_SPOTS = {
  sungai: { id: 'sungai', name: 'Dermaga Sungai', tone: 'sungai', blurb: 'Airnya deras, banyak ikan lele di bawah dermaga.' },
  taman: { id: 'taman', name: 'Kolam Taman', tone: 'taman', blurb: 'Kolam tenang di tengah taman kota.' },
};

/** Satu lemparan kail memakan 20 menit game supaya tidak mancing terus. */
export const FISH_CAST = { minutes: 20, energy: 2, mood: 2 };

/** Jeda sebelum ikan menggigit & jendela waktu untuk mengangkat kail (ms). */
export const FISH_BITE = { waitMin: 1500, waitMax: 4300, window: 1150 };

/** Menu warung untuk adegan makan. `bites` = jumlah suapan di piring. */
export const MEAL_MENU = [
  {
    id: 'nasi_ayam',
    name: 'Nasi Ayam Sambal',
    price: 18000,
    energy: 26,
    mood: 7,
    minutes: 20,
    bites: 8,
    plate: ['🍚', '🍚', '🍗', '🍗', '🥬', '🌶️', '🍢', '🥚'],
    blurb: 'Porsi warung: nasi hangat, ayam goreng, sambal terasi.',
  },
];

/* ==========================================================================
 * Dapur: adegan "Bantu Masak" (masak.js)
 * ========================================================================== */

/**
 * Satu sesi bantu masak: Selly menyebut `seq` bahan selama `flash` ms tiap
 * bahan, pemain mengulanginya. Upah dihitung di `game.sideJob('masak')`:
 * `base + dishes*perDish - misses*missPenalty` (minimum `minPay`).
 */
export const KITCHEN = {
  rounds: 3,
  seq: 4,
  flash: 620,
  gap: 190,
  minutes: 60,
  energy: 14,
  base: 9000,
  perDish: 5500,
  missPenalty: 1200,
  minPay: 3000,
  ingredients: [
    { id: 'bawang', icon: '🧄', name: 'Bawang' },
    { id: 'telur', icon: '🥚', name: 'Telur' },
    { id: 'mie', icon: '🍜', name: 'Mie' },
    { id: 'sayur', icon: '🥬', name: 'Sayur' },
    { id: 'cabai', icon: '🌶️', name: 'Cabai' },
    { id: 'kecap', icon: '🧂', name: 'Kecap' },
  ],
  orders: [
    { name: 'Mie Goreng Spesial', seq: ['bawang', 'telur', 'mie', 'kecap'] },
    { name: 'Nasi Goreng Kampung', seq: ['bawang', 'cabai', 'telur', 'sayur'] },
    { name: 'Tumis Sayur Bawang', seq: ['sayur', 'bawang', 'cabai', 'kecap'] },
  ],
};

/* ==========================================================================
 * Gudang: adegan "Susun Stok" (susun.js)
 * ========================================================================== */

/**
 * Satu sesi susun stok: tiga krat, masing-masing harus dilabeli dengan
 * menekan huruf sesuai kata (label krat). Waktu habis = krat berantakan.
 * Upah dihitung di `game.sideJob('susun')`:
 * `base + crates*perCrate - misses*missPenalty` (minimum `minPay`).
 */
export const STORAGE = {
  rounds: 3,
  seconds: 26,
  wrongPenalty: 1.5,       // dtk yang hilang tiap salah huruf
  minutes: 60,
  energy: 16,
  base: 12000,
  perCrate: 6000,
  missPenalty: 1500,
  minPay: 4000,
  decoys: 3,
  crates: [
    { label: 'Beras 5 kg', word: 'BERAS', icon: '🍚' },
    { label: 'Gula Pasir', word: 'GULA', icon: '🧂' },
    { label: 'Tepung Segitiga', word: 'TEPUNG', icon: '🌾' },
    { label: 'Minyak Goreng', word: 'MINYAK', icon: '🫗' },
    { label: 'Telur Ayam', word: 'TELUR', icon: '🥚' },
    { label: 'Sabun Mandi', word: 'SABUN', icon: '🧼' },
    { label: 'Kopi Bubuk', word: 'KOPI', icon: '☕' },
    { label: 'Mie Kering', word: 'MIE', icon: '🍜' },
  ],
};

/* ==========================================================================
 * Sawah: adegan "Berkebun" (kebun.js)
 * ========================================================================== */

/**
 * Satu sesi berkebun: tiga petak, tiap petak butuh `waters` kali siram lalu
 * dipanen. Hama muncul tiap `pestEvery` ms dan hidup `pestLife` ms.
 * Upah di `game.sideJob('kebun')`:
 * `base + harvests*perHarvest - misses*missPenalty` (minimum `minPay`).
 */
export const FARM = {
  plots: 3,
  waters: 3,
  harvests: 3,
  minutes: 50,
  energy: 12,
  base: 8000,
  perHarvest: 4200,
  missPenalty: 800,
  minPay: 3000,
  pestEvery: [1400, 2600],
  pestLife: 2400,
};


/* ==========================================================================
 * Klinik & RS: adegan "Periksa" (periksa.js)
 * ========================================================================== */

/**
 * Satu kunjungan periksa: tiga pengukuran berurutan. Dua tempat berbagi satu
 * adegan, bedanya harga, waktu, dan batas pemulihan.
 *
 * Aturan ekonomi TIDAK di sini: `periksa.js` hanya mengembalikan
 * `{ accuracy, readings, aborted }`, lalu `game.doAction('checkup')` yang
 * memotong uang, memajukan waktu, dan menaikkan kesehatan:
 * `round(minHealth + (health - minHealth) * accuracy)`.
 */
export const CHECKUP = {
  rounds: 3,
  tiers: {
    klinik: {
      id: 'klinik',
      place: 'Klinik Saranjana',
      doctor: 'Dokter Wulan',
      face: '👩‍⚕️',
      price: 35000,
      minutes: 40,
      health: 26,          // pemulihan maksimum (semua pengukuran tepat)
      minHealth: 10,       // pemulihan minimum (semua meleset)
      tone: 'klinik',
      blurb: 'Antrean pendek, alat seadanya. Cukup untuk demam dan pegal.',
    },
    rs: {
      id: 'rs',
      place: 'RS Saranjana',
      doctor: 'Dokter Bagas',
      face: '👨‍⚕️',
      price: 60000,
      minutes: 45,
      health: 40,
      minHealth: 16,
      tone: 'rumahsakit',
      blurb: 'Ruang periksa lengkap dan sepi. Bayar lebih, pulih lebih banyak.',
    },
  },
  /**
   * Pengukuran. Dua pertama memakai dial: jarum menyapu dari kiri ke kanan dan
   * balik lagi tiap `sweep` ms; pemain menekan saat jarum ada di pita
   * `target`. Yang ketiga memakai ritme: tiga detak, tekan berbarengan.
   */
  checks: [
    {
      key: 'suhu', icon: '🌡️', label: 'Suhu tubuh', unit: '°C',
      low: 35, high: 41, target: [36.2, 37.6], sweep: 3400, digits: 1,
      hint: 'Tekan saat jarum masuk pita hijau.',
      line: 'Termometer di ketiak. Tahan sampai jarumnya pas.',
    },
    {
      key: 'tensi', icon: '🩺', label: 'Tekanan darah', unit: 'mmHg',
      low: 90, high: 190, target: [112, 136], sweep: 2900, digits: 0,
      hint: 'Manset mengencang. Tekan di pita hijau.',
      line: 'Manset dipompa. Jangan banyak bicara dulu.',
    },
    {
      key: 'nadi', icon: '❤️', label: 'Detak jantung', unit: 'bpm',
      low: 0, high: 0, target: [0, 0], sweep: 0, digits: 0,
      beats: 3, beatEvery: 780, window: 200, lead: 620,
      hint: 'Tekan tiap kali hati berdenyut — tiga kali.',
      line: 'Stetoskop di dada. Ikuti denyutnya.',
    },
  ],
};

/* ==========================================================================
 * Kencan: adegan "Duduk berdua" (kencan.js)
 * ========================================================================== */

/**
 * Palet 2D untuk melukis wajah pasangan di adegan kencan (tanpa THREE).
 * Diambil dari `CHARACTER_PRESETS` di `src/characters/rig.js`.
 */
export const DATE_LOOKS = {
  ama: { skin: '#f0c39a', hair: '#2b1c14', style: 'bun', shirt: '#dfeef0', apron: '#bfe0e4' },
  selly: { skin: '#eec49b', hair: '#3a2419', style: 'long', shirt: '#e4b45a', apron: '#d0503f' },
  mona: { skin: '#e3b089', hair: '#241a16', style: 'bun', shirt: '#8aa2b8', glasses: true },
  ilma: { skin: '#e8b78e', hair: '#1f1814', style: 'bun', shirt: '#f6f6f2', vest: '#2f3f5c' },
  humaira: { skin: '#efc7a1', hair: '#2b2018', style: 'hijab', hijab: '#c9b6dd', shirt: '#e7d3a6' },
  raga: { skin: '#d79a6c', hair: '#241a16', style: 'short', shirt: '#4a7ba8', cap: '#2f5d8a' },
  ardi: { skin: '#c2875a', hair: '#2b2018', style: 'short', shirt: '#7d8a54' },
  bara: { skin: '#b87a4c', hair: '#1b1512', style: 'short', shirt: '#3b4a5c', bandana: '#c85f4f' },
  kanz: { skin: '#e0b083', hair: '#2b2320', style: 'quiff', shirt: '#6c6f8a', glasses: true },
  pebri: { skin: '#dc9d6e', hair: '#241a16', style: 'short', shirt: '#f2ece0', apron: '#c85f4f' },
};

/**
 * Percakapan kencan: tiga giliran, tiap giliran tiga cara menjawab.
 *
 * Tiap orang punya **satu nada** yang paling ia suka (`best`) dan satu yang
 * paling salah (`avoid`). Jawaban bernada `best` = hati +2, mood +4; nada
 * `avoid` = 0; nada lain = hati +1, mood +2. Jawaban tidak pernah "gagal total",
 * hanya naiknya berbeda — kencan tetap selesai.
 *
 * Aturan uang/waktu TIDAK di sini: `kencan.js` mengembalikan
 * `{ hearts, mood, replies, aborted }`, lalu `game.dateScene()` yang memotong
 * Rp`price`, memajukan `minutes`, dan memanggil `state.dateWith()`.
 */
export const DATE_TALK = {
  rounds: 3,
  minutes: 90,
  price: 60000,
  baseHeart: 1,     // duduk berdua saja sudah menambah satu hati
  baseMood: 3,
  tones: [
    { id: 'hangat', label: 'Dengarkan & tenangkan' },
    { id: 'ringan', label: 'Bercanda dulu' },
    { id: 'serius', label: 'Jawab terus terang' },
  ],
  react: {
    best: [
      'Ia menoleh, matanya berbinar.',
      'Ia tertawa kecil, lalu diam agak lama.',
      'Ia mengangguk pelan, seperti menyimpan kalimatmu.',
    ],
    ok: [
      'Ia mendengarkan, lalu mengangguk.',
      'Ia tersenyum tipis. Cukup.',
      'Ia menyeruput es tehnya sambil memperhatikanmu.',
    ],
    flat: [
      'Ia mengangguk sopan. Percakapan jadi agak kaku.',
      'Ia menatap gelasnya. Rupanya bukan itu yang ia cari.',
      'Ia tersenyum, tapi matanya melihat ke arah lain.',
    ],
  },
  by: {
    ama: {
      best: 'hangat', avoid: 'ringan',
      open: 'Aku baru lepas jaga. Bajuku masih bau klinik.',
      turns: [
        { her: 'Aku tadi hampir nggak datang. Takut keburu ada pasien.', reply: {
          hangat: 'Syukurlah kamu datang. Aku menunggu sambil lihat lampu alun-alun nyala.',
          ringan: 'Kalau ada pasien, kita periksa bareng saja.',
          serius: 'Kamu nggak perlu menghitung menit untuk hal seperti ini.',
        } },
        { her: 'Tiap hari aku lihat orang sakit. Kadang aku lupa kalau diriku juga bisa capek.', reply: {
          hangat: 'Capek itu bukan tanda lemah. Ceritakan saja, aku dengar.',
          ringan: 'Kalau capek, minum obat. Katanya kamu yang paling tahu.',
          serius: 'Kamu kerja buat orang lain terus. Kapan buat dirimu?',
        } },
        { her: 'Kamu nggak takut sama orang yang tiap hari pegang jarum?', reply: {
          hangat: 'Justru aku tenang kalau di dekat kamu.',
          ringan: 'Takut. Makanya aku duduk jauh-jauh begini.',
          serius: 'Yang bikin takut bukan jarumnya. Tapi kalau kamu pergi.',
        } },
      ],
    },
    selly: {
      best: 'ringan', avoid: 'serius',
      open: 'Tumben kamu ngajak keluar. Aku sampai tutup warung lebih awal.',
      turns: [
        { her: 'Pebri heran kenapa warung tutup jam segini.', reply: {
          hangat: 'Makasih ya, sudah meluangkan waktu.',
          ringan: 'Jangan-jangan warungnya bangkrut gara-gara aku.',
          serius: 'Aku tahu itu bukan hal kecil buat kamu.',
        } },
        { her: 'Orang-orang di warung tanya terus, kamu siapa.', reply: {
          hangat: 'Kamu jawab apa?',
          ringan: 'Bilang saja: pelanggan paling rajin, paling banyak utang.',
          serius: 'Nanti aku jawab sendiri ke mereka.',
        } },
        { her: 'Kalau warungku tutup, kamu masih datang nggak?', reply: {
          hangat: 'Datang. Ke mana pun.',
          ringan: 'Aku bawa kursi sendiri kalau perlu.',
          serius: 'Aku nggak pernah datang karena warungmu.',
        } },
      ],
    },
    mona: {
      best: 'serius', avoid: 'ringan',
      open: 'Aku jarang keluar malam. Besok ada rekap jam tujuh.',
      turns: [
        { her: 'Aku hampir nggak datang. Rekapnya belum selesai.', reply: {
          hangat: 'Kita duduk sebentar saja. Nggak apa-apa.',
          ringan: 'Rekapnya bisa nunggu. Yang nunggu kamu, nggak bisa.',
          serius: 'Kalau kamu perlu pulang cepat, aku antar. Aku senang kamu tetap datang.',
        } },
        { her: 'Semua orang pikir hidupku cuma jadwal dan lemari arsip.', reply: {
          hangat: 'Aku penasaran: di luar itu, kamu suka apa?',
          ringan: 'Di lemari arsip itu ada rahasia nggak?',
          serius: 'Aku suka caramu membuat semuanya rapi. Itu bukan hal kecil.',
        } },
        { her: 'Kamu tipe orang yang datang tepat waktu atau sering telat?', reply: {
          hangat: 'Tergantung siapa yang ditunggu.',
          ringan: 'Telat itu seni. Aku seniman.',
          serius: 'Sering telat. Tapi untuk kamu, aku usahakan tepat.',
        } },
      ],
    },
    ilma: {
      best: 'serius', avoid: 'ringan',
      open: 'Ini pertama kali aku keluar kantor bukan untuk kerja.',
      turns: [
        { her: 'Aku keluar kantor jam enam. Jangan bilang siapa-siapa.', reply: {
          hangat: 'Santai. Ini cuma kita.',
          ringan: 'Wah, supervisor keluar malam. Ini headline.',
          serius: 'Aman. Aku cuma ingin tahu kamu di luar jam kerja.',
        } },
        { her: 'Orang mengira aku dingin. Kamu juga?', reply: {
          hangat: 'Nggak. Kamu cuma nggak suka basa-basi.',
          ringan: 'Dingin? Ini hangat, kok.',
          serius: 'Aku pernah kena tegur kamu. Tapi aku nggak pernah merasa kamu dingin.',
        } },
        { her: 'Aku nggak pandai bicara soal perasaan. Kamu bisa sabar?', reply: {
          hangat: 'Nggak usah buru-buru. Aku di sini.',
          ringan: 'Bisa. Aku sudah terlatih sabar menunggu absenmu.',
          serius: 'Aku lebih suka orang jujur daripada orang yang pandai bicara.',
        } },
      ],
    },
    humaira: {
      best: 'hangat', avoid: 'ringan',
      open: 'Anak-anak nitip salam. Mereka tahu aku keluar.',
      turns: [
        { her: 'Anak-anak tadi bikin gambar. Katanya itu gambar aku dan seseorang.', reply: {
          hangat: 'Seseorang itu siapa? Boleh aku lihat gambarnya?',
          ringan: 'Semoga bukan gambar Pak RT.',
          serius: 'Berarti mereka sudah mulai menebak, ya.',
        } },
        { her: 'Aku kadang pulang sambil menangis. Anak-anak nggak tahu.', reply: {
          hangat: 'Nggak apa-apa. Kamu nggak harus kuat terus.',
          ringan: 'Berarti aku harus sering mampir ke sekolah.',
          serius: 'Kalau ada yang berat, telepon aku.',
        } },
        { her: 'Kamu nggak bosan ya, dengar cerita sekolah terus?', reply: {
          hangat: 'Aku suka caramu bercerita.',
          ringan: 'Bosan. Tapi aku pura-pura suka.',
          serius: 'Cerita itu yang bikin aku tahu kamu.',
        } },
      ],
    },
    raga: {
      best: 'ringan', avoid: 'serius',
      open: 'Naik. Angkutannya kosong, khusus buat kamu.',
      turns: [
        { her: 'Tadi aku bawa angkutan kosong dari Plaza. Sepi banget.', reply: {
          hangat: 'Sepi itu enak, kadang-kadang.',
          ringan: 'Kosong karena kamu nggak jemput aku.',
          serius: 'Pendapatanmu aman?',
        } },
        { her: 'Aku hafal tiap lubang di jalan ini. Lebih hafal dari wajah orang.', reply: {
          hangat: 'Yang mana lubang yang paling kamu benci?',
          ringan: 'Kalau begitu, hafalin wajahku dulu.',
          serius: 'Berarti kamu jarang melihat orang, ya.',
        } },
        { her: 'Kalau aku berhenti nyopir, aku jadi apa?', reply: {
          hangat: 'Apa pun, asal kamu nggak berhenti jemput aku.',
          ringan: 'Jadi tukang cerita di warung Selly.',
          serius: 'Kita pikirkan sama-sama.',
        } },
      ],
    },
    ardi: {
      best: 'serius', avoid: 'ringan',
      open: 'Aku sudah mandi dua kali. Masih bau kardus.',
      turns: [
        { her: 'Aku bawa bekal dua. Kamu mau?', reply: {
          hangat: 'Kamu selalu bawa lebih, ya?',
          ringan: 'Bekal dua? Berarti kamu memang nunggu aku.',
          serius: 'Boleh. Aku jarang makan bareng orang.',
        } },
        { her: 'Aku nggak pintar ngomong. Maaf kalau kaku.', reply: {
          hangat: 'Nggak apa-apa. Aku juga.',
          ringan: 'Kaku itu bikin awet.',
          serius: 'Aku lebih percaya orang yang sedikit bicara.',
        } },
        { her: 'Kamu nggak malu jalan sama orang gudang?', reply: {
          hangat: 'Kenapa harus malu?',
          ringan: 'Malu. Makanya aku pakai topi.',
          serius: 'Aku di kantor, kamu di gudang. Bukan urusan orang lain.',
        } },
      ],
    },
    bara: {
      best: 'ringan', avoid: 'hangat',
      open: 'Bengkel aku tutup lebih awal. Jarang banget.',
      turns: [
        { her: 'Tanganku masih bau oli. Maaf.', reply: {
          hangat: 'Nggak apa-apa, santai saja.',
          ringan: 'Nggak apa-apa. Nanti aku bilang itu parfum baru.',
          serius: 'Aku nggak peduli tanganmu.',
        } },
        { her: 'Aku nggak sekolah tinggi. Cuma bisa benerin mesin.', reply: {
          hangat: 'Nggak semua orang bisa benerin mesin.',
          ringan: 'Mesin rusak kamu benerin. Hatiku rusak, siapa yang benerin?',
          serius: 'Itu bukan yang aku cari dari kamu.',
        } },
        { her: 'Kamu nggak takut sama orang kayak aku?', reply: {
          hangat: 'Nggak.',
          ringan: 'Takut. Makanya aku duduk di sini gemetar.',
          serius: 'Aku lebih takut sama orang yang sok rapi.',
        } },
      ],
    },
    kanz: {
      best: 'ringan', avoid: 'serius',
      open: 'Aku bawa sketsa. Kalau bosan ngobrol, kita gambar.',
      turns: [
        { her: 'Aku bikin poster buat warung Selly. Warna kuningnya salah terus.', reply: {
          hangat: 'Kenapa kuning?',
          ringan: 'Kuning yang mana? Aku bisa jadi asisten warna.',
          serius: 'Kamu terlalu perfeksionis.',
        } },
        { her: 'Aku nggak punya jam kerja. Tiap hari kayak hari Senin.', reply: {
          hangat: 'Kamu tidur jam berapa semalam?',
          ringan: 'Kalau gitu tiap hari juga bisa jadi hari Minggu.',
          serius: 'Itu nggak sehat.',
        } },
        { her: 'Kalau aku pindah ke kota besar, kamu ikut?', reply: {
          hangat: 'Kamu mau pindah?',
          ringan: 'Ikut. Tapi aku bawa angkutan sendiri.',
          serius: 'Aku baru mulai betah di sini.',
        } },
      ],
    },
    pebri: {
      best: 'hangat', avoid: 'ringan',
      open: 'Aku bawa sambal dari warung. Katanya kamu tahan pedas.',
      turns: [
        { her: 'Ini sambal resep ibuku. Aku nggak pernah kasih ke orang lain.', reply: {
          hangat: 'Kamu ingat. Aku coba sampai habis.',
          ringan: 'Kalau pedasnya bikin nangis, itu bukan salahku.',
          serius: 'Kamu sengaja bikin ini buat aku?',
        } },
        { her: 'Aku lebih enak masak daripada ngobrol. Maaf.', reply: {
          hangat: 'Nggak apa-apa. Aku juga lebih enak dengar daripada ngomong.',
          ringan: 'Berarti aku harus banyak pesan.',
          serius: 'Justru aku penasaran isi pikirmu.',
        } },
        { her: 'Kalau aku buka warung sendiri, kamu mau bantu?', reply: {
          hangat: 'Bantu. Bagian apa pun.',
          ringan: 'Bantu makan, maksudnya?',
          serius: 'Coba ceritakan rencanamu.',
        } },
      ],
    },
  },
};

/* ==========================================================================
 * Santai: adegan "Duduk Sebentar" (santai.js)
 * ========================================================================== */

/**
 * Satu sesi santai: tiga tarikan napas. Lingkaran di layar mengembang selama
 * `inhale` ms lalu mengempis (`exhale`); pemain menahan tombol dan melepasnya
 * saat lingkaran paling besar. Skor tiap napas = kedekatan waktu lepas dengan
 * puncak. Mood dihitung di `game.santai()`:
 * `moodMin + round((moodMax-moodMin) * accuracy)`.
 */
export const REST = {
  rounds: 3,
  inhale: 3100,
  exhale: 3600,
  grace: 1500,          // ms penyimpangan yang masih dianggap "pas"
  timeout: 9000,        // napas yang tidak pernah dilepas tetap selesai
  minutes: 45,
  moodMin: 5,
  moodMax: 12,
  energy: 6,
  health: 1,
  places: {
    alun: {
      name: 'Pendopo Alun-Alun',
      tone: 'alun',
      blurb: 'Bangku kayu di bawah pohon. Lampu alun-alun menyala satu per satu.',
      lines: [
        'Angin dari arah sawah. Bau tanah setelah hujan.',
        'Seorang anak mengejar layangan yang putus.',
        'Lampu pendopo menyala. Suaranya kecil: tik, tik.',
      ],
    },
    taman: {
      name: 'Bangku Taman Kota',
      tone: 'taman',
      blurb: 'Menghadap kolam. Angsa sudah pulang, tinggal bunyi air.',
      lines: [
        'Ada kucing tidur di ujung bangku. Kamu tidak tega mengusirnya.',
        'Ikan di kolam muncul sebentar, lalu hilang lagi.',
        'Air mancur berhenti. Suasana jadi lebih hening.',
      ],
    },
    sawah: {
      name: 'Pematang Sawah',
      tone: 'sawah',
      blurb: 'Duduk di pematang. Padi bergerak seperti ada yang menyisirnya.',
      lines: [
        'Katak mulai bersuara. Satu, lalu ramai.',
        'Petani terakhir pulang membawa cangkul.',
        'Padi bergoyang. Kamu ikut bernapas lebih pelan.',
      ],
    },
  },
};

/**
 * Ibadah (#7): adegan tenang di dalam masjid. Tidak ada skor dan tidak ada
 * yang bisa gagal — yang diminta cuma diam: tahan tombol sampai lingkarannya
 * penuh, tiga kali. Kalau dilepas, lingkarannya menyusut perlahan, bukan
 * dianggap salah.
 */
export const WORSHIP = {
  rounds: 3,
  holds: [3600, 5000, 6400],      // ms tahan per tahap
  drain: 0.22,                    // penyusutan per detik saat tombol dilepas
  minutes: 30,
  mood: 7,
  health: 2,
  energy: 0,
  place: 'Masjid Saranjana',
  tone: 'masjid',
  steps: [
    { label: 'Duduk diam', blurb: 'Luruskan punggung, letakkan tangan di atas lutut.' },
    { label: 'Tarik napas', blurb: 'Pelan lewat hidung. Tidak perlu dalam-dalam.' },
    { label: 'Sebut dalam hati', blurb: 'Ulangi pelan-pelan. Biarkan yang lain tenggelam.' },
  ],
  done: 'Kamu duduk lebih lama dari yang kamu rencanakan.',
  quit: 'Bangkit sebelum selesai',
};

/**
 * Bantu Guru (#8): tiga soal di ruang kelas. Soal ejaan dan hitung dipilih
 * supaya anak-anak ikut menjawab — tidak ada hukuman untuk jawaban salah,
 * hanya reputasi yang naik lebih sedikit (2 + jumlah benar).
 */
export const SCHOOL = {
  minutes: 60,
  reputationBase: 2,      // + 1 tiap jawaban benar → 2…5
  reputationMax: 5,
  mood: 4,
  energy: -8,
  place: 'SD Saranjana',
  tone: 'sekolah',
  teacher: 'Bu Ratna',
  intro: 'Bu Ratna menyerahkan kapur. "Bantu saya sebentar, ya?"',
  hint: 'Tiga soal. Salah tidak apa-apa — anak-anak justru belajar dari itu.',
  asks: [
    {
      kind: 'Ejaan',
      kid: 'Dika menulis "sekolah" jadi "sekola".',
      prompt: 'Mana ejaan yang benar?',
      options: ['sekola', 'sekolah', 'skolah'],
      best: 1,
      good: 'Tepat. Dika mengangguk, lalu menulis ulang di bukunya.',
      bad: 'Belum. Bu Ratna menuliskan huruf yang hilang di papan.',
    },
    {
      kind: 'Hitung',
      kid: 'Anak-anak menghitung dengan jari di bawah meja.',
      prompt: '7 + 8 = ?',
      options: ['13', '15', '16'],
      best: 1,
      good: 'Benar. Semua anak ikut menghitung keras-keras.',
      bad: 'Belum pas. Kamu menggambar delapan garis di papan.',
    },
    {
      kind: 'Ejaan',
      kid: 'Rara menulis "praktik" jadi "praktek".',
      prompt: 'Mana tulisan yang benar?',
      options: ['praktek', 'praktik', 'practik'],
      best: 1,
      good: 'Benar. Rara mencatatnya dengan huruf yang rapi.',
      bad: 'Belum. Kamu dan Rara mengeja ulang bersama-sama.',
    },
  ],
  done: 'Bel istirahat belum bunyi, tapi Bu Ratna sudah mengangguk.',
  quit: 'Pamit pulang',
};

/**
 * Pernikahan (#B/1): pesta di pendopo + tiga cara mengucap janji.
 * Biaya & hadiah ada di sini; `state.marry()` yang memotong uang.
 * Nada janji terbaik mengikuti `DATE_TALK.by[id].best` tiap kandidat.
 */
export const WEDDING = {
  icon: '💐',
  place: 'Pendopo Alun-Alun',
  tone: 'nikah',
  minutes: 120,
  steps: { pick: 'Pilih besarnya pesta', vow: 'Ucapkan janji' },
  tiers: [
    { id: 'kecil', name: 'Akad sederhana', cost: 3000000, guests: 8, reputation: 2, mood: 18, harmony: 12,
      note: 'Keluarga saja, sesudah salat asar.' },
    { id: 'sedang', name: 'Resepsi warga', cost: 6000000, guests: 24, reputation: 5, mood: 26, harmony: 18,
      note: 'Warga Saranjana diundang semua.' },
    { id: 'besar', name: 'Pesta di pendopo', cost: 12000000, guests: 60, reputation: 9, mood: 34, harmony: 24,
      note: 'Sepuh kampung ikut menikahkan.' },
  ],
  vows: [
    { tone: 'hangat', text: '“Terima kasih sudah mau berjalan pelan-pelan denganku.”' },
    { tone: 'ringan', text: '“Siap-siap ya, sarapanmu akan selalu agak gosong.”' },
    { tone: 'serius', text: '“Aku tidak menjanjikan banyak, tapi aku akan pulang tiap hari.”' },
  ],
  vowBonus: { mood: 6, harmony: 6, reputation: 1 },
  done: 'Warga pulang membawa nasi kotak. Kalian duduk di pendopo sampai lampunya dipadamkan.',
  quit: 'Batalkan pernikahan',
};

/**
 * Rumah tangga (#B/2): pulang ke rumah, sambutan pasangan, makan malam.
 * `harmony` (0–100) naik kalau kamu mendengarkan, turun kalau kamu diam saja.
 */
export const HOME = {
  icon: '🏠',
  tone: 'rumah',
  replyMinutes: 15,
  eatMinutes: 30,
  tiers: {
    kos: { name: 'Kamar Kos', title: 'Satu kasur, satu meja lipat.', eat: 15000 },
    kontrakan: { name: 'Kontrakan', title: 'Ruang tamu kecil dengan sofa bekas.', eat: 20000 },
    rumah: { name: 'Rumah Kecil', title: 'Rumah sendiri di Jalan Utama.', eat: 25000 },
  },
  replies: [
    { id: 'dengar', tone: 'hangat', label: 'Dengarkan dulu, jangan buru-buru makan',
      harmony: 12, mood: 5, text: 'Kamu duduk dan membiarkannya bercerita sampai selesai.' },
    { id: 'cerita', tone: 'ringan', label: 'Ceritakan hari kerjamu',
      harmony: 8, mood: 6, text: 'Kamu menirukan suara bos, dan ia tertawa sampai batuk.' },
    { id: 'lelah', tone: 'serius', label: '“Aku capek, nanti saja, ya.”',
      harmony: -6, mood: -2, text: 'Ia mengangguk kecil, lalu berbalik ke dapur.' },
  ],
  eat: { harmony: 8, mood: 7 },
  play: { harmony: 6, mood: 8, minutes: 20 },
  greet: {
    low: 'Ia duduk di ujung ruangan, ponselnya menyala tapi tidak dilihat.',
    mid: 'Ia mengangkat kepala dari meja makan. “Sudah pulang?”',
    high: 'Ia sudah menyiapkan dua piring sebelum kamu membuka pintu.',
  },
  lowLine: '“Kita belum sempat bicara tiga hari ini.”',
  eatLine: 'Kalian makan tanpa banyak bicara, tapi piringnya habis.',
  sleepBonus: 4,
  drift: -6,
  warm: 2,
  anniversary: { days: 30, mood: 10, harmony: 8, note: 'Ulang tahun pernikahan' },
  childCost: 200000,
  childTiers: [
    { max: 11, id: 'bayi', label: 'Bayi' },
    { max: 23, id: 'anak', label: 'Anak' },
    { max: 999, id: 'remaja', label: 'Remaja' },
  ],
  kids: {
    bayi: ['Yang kecil tidur di ayunan, tangannya menggenggam kain.',
      'Bayi itu terbangun, lalu diam lagi karena suaramu.'],
    anak: ['Si kecil menyeret kursi untuk ikut makan.',
      'Ada gambar krayon di dinding: tiga orang dan satu kucing.'],
    remaja: ['Yang besar sudah bisa menyiapkan air minum sendiri.',
      'Ia bertanya kapan kamu libur.'],
  },
  done: 'Lampu kamar dipadamkan satu per satu.',
  quit: 'Pergi lagi',
};

/* ==========================================================================
 * Onboarding (#A/3) & autosave (#A/4)
 * ========================================================================== */

/**
 * Tiga langkah pertama. Ditampilkan sekali (sampai `flags.tutorialDone`),
 * sesudah dua dialog pembuka. Tiap langkah punya tujuan yang bisa dicentang
 * di HUD (`goals`), supaya pemain baru tahu apa yang harus dicoba.
 */
export const ONBOARDING = {
  icon: '🌅',
  title: 'Hari Pertama',
  place: 'Kamar Kos, Saranjana',
  tone: 'pagi',
  steps: [
    {
      id: 'jalan',
      icon: '🚶',
      title: 'Jalan & lihat sekitar',
      lead: 'Kosmu di pojok barat kota. Kantor ada di Jalan Utama — lihat peta kalau bingung.',
      body: 'Jalan dengan <b>W A S D</b> atau tombol panah, atau <b>ketuk tanah</b> untuk berjalan ke sana. '
        + 'Seret layar untuk memutar kamera, <b>Shift</b> untuk berlari. Di ponsel ada tongkat di kiri bawah.',
      keys: [['W A S D', 'jalan'], ['Shift', 'lari'], ['Seret', 'putar kamera']],
      goal: 'Berjalan 25 meter dari kos',
    },
    {
      id: 'absen',
      icon: '🕒',
      title: 'Absen sebelum 08.00',
      lead: 'PT. Maju Mundur Aman Sentosa membayar harian. Kalau tidak absen, tidak ada upah.',
      body: 'Masuk ke kantor (gedung beratap biru di Jalan Utama), dekati <b>mesin absen</b> di dekat pintu, '
        + 'lalu tekan <b>E</b>. Sesudah absen, duduk di <b>meja kerja</b> untuk mengerjakan tiga tugas hari itu.',
      keys: [['E', 'interaksi'], ['P', 'ponsel'], ['M', 'peta']],
      goal: 'Absen sekali di kantor',
    },
    {
      id: 'tidur',
      icon: '🛏️',
      title: 'Pulang, makan, lalu tidur',
      lead: 'Energi turun tiap jam. Warung Selly buka sampai malam; kasur kosmu memulai hari baru.',
      body: 'Beli makan di warung (atau masak sendiri di dapur warung), lalu kembali ke kos dan '
        + 'tidur di <b>kasur</b>. Tidur memindahkan hari: biaya hidup, gaji, dan cuaca ikut berganti.',
      keys: [['E', 'duduk / makan'], ['Esc', 'menu']],
      goal: 'Tidur satu malam di kasur',
    },
  ],
  start: 'Mulai hari',
  next: 'Lanjut',
  skip: 'Lewati panduan',
  doneNote: 'Panduan selesai. Daftar tujuan kecil di bawah jam akan mencentang sendiri saat kamu melakukannya.',
};

/**
 * Autosave (#A/4): tiap `everyDetik` detik, plus saat tab disembunyikan
 * atau ditutup. Tidak menampilkan toast supaya tidak mengganggu.
 */
export const AUTOSAVE = {
  everyDetik: 30,
  key: 'karyawan-life-story.save.v2',
};

/* ==========================================================================
 * Romansa lapis 1–2 (#B/1) & ulang tahun anak (#B/5 → aksi sendiri)
 * ========================================================================== */

/**
 * **Jadian** — status pacaran sebelum lamaran.
 *
 * Sebelumnya `hearts` naik, lalu lamaran bisa langsung dilakukan: pasangan
 * hanya "angka yang menunggu". Adegan pendek ini membuat ada satu langkah
 * yang diucapkan, bukan dihitung — dan setelah jadian, `kirim pesan` jadi
 * kebiasaan harian.
 */
export const JADIAN = {
  icon: '💗',
  title: 'Jadian',
  tone: 'santai',
  needHearts: 6,
  minutes: 45,
  place: { alun: 'Lesehan Alun-Alun, senja', taman: 'Bangku Taman Kota, senja' },
  steps: { pick: 'Pilih caramu bilang', answer: 'Ia menjawab' },
  ways: [
    { id: 'terus', tone: 'serius', name: 'Bilang terus terang', cost: 0,
      note: 'Tanpa bunga, tanpa rencana. Duduk, tarik napas, lalu bilang.',
      text: '“Aku nggak mau cuma jadi teman ngobrol. Kamu mau jalan sama aku?”' },
    { id: 'bunga', tone: 'hangat', name: 'Bawa bunga dari pasar', cost: 45000,
      note: 'Satu ikat mawar kertas, dipegang agak gugup.',
      text: '“Aku beli ini di pasar pagi tadi. Bukan buat hiasan kamar.”' },
    { id: 'bercanda', tone: 'ringan', name: 'Bercanda dulu, baru serius', cost: 0,
      note: 'Bikin dia tertawa, baru turunkan nada bicara.',
      text: '“Kalau aku nanya hal serius, kamu masih mau ketawa?”' },
  ],
  accept: {
    best: [
      'Ia menutup mulut dengan tangan, lalu mengangguk cepat tiga kali.',
      'Ia memukul lenganmu pelan. “Dasar. Iya, iya.”',
      'Ia diam, lalu tersenyum begitu lebar sampai matanya hilang.',
    ],
    ok: [
      'Ia mengangguk, agak malu.',
      'Ia menatapmu lama, lalu bilang “iya” pelan sekali.',
      'Ia mengalihkan pandangan, tapi tangannya tetap di atas meja.',
    ],
  },
  base: { hearts: 1, mood: 12 },
  bonus: { hearts: 1, mood: 5 },
  note: 'Sekarang ada orang yang namanya kamu tulis duluan di ponsel.',
  chat: {
    price: 0,
    minutes: 5,
    hearts: 1,
    mood: 3,
    maxHearts: 10,
    lines: [
      '“Udah makan?” — itu pesan pertama yang ia kirim hari ini.',
      'Ia kirim suara hujan lewat jendela. Tidak ada teks. Kamu mengerti.',
      '“Pulang nanti mampir, ya.” Tiga kata, dibaca lima kali.',
      'Ia bilang kangen, menghapusnya, lalu mengirim ulang.',
      '“Besok jangan lupa absen.” Sebuah kalimat sayang, dengan caranya.',
      'Ia kirim foto langit sore dari tempat kerjanya. Tidak ada caption.',
    ],
  },
  quit: 'Nanti saja',
};

/**
 * **Lamaran** — lapis 2. Tempat + satu kalimat.
 *
 * `DATE_TALK.by[id].best` menentukan nada yang paling ia tunggu: nada yang
 * pas = diterima + bonus, nada netral = diterima, nada yang paling ia
 * hindari = ia minta waktu (boleh coba lagi beberapa hari kemudian, cincin
 * masih di kantong).
 */
export const LAMARAN = {
  icon: '💍',
  title: 'Lamaran',
  tone: 'kencan',
  needHearts: 10,
  minutes: 60,
  retryDays: 2,
  steps: { pick: 'Pilih tempat & caranya', words: 'Ucapkan satu kalimat' },
  places: [
    { id: 'rumah', name: 'Di depan rumahnya', cost: 2000000,
      note: 'Dua gelas teh, ibu yang mengintip dari balik jendela.',
      mood: 18, reputation: 2, harmony: 6, lanterns: 0, family: 0 },
    { id: 'taman', name: 'Bangku taman, lampion', cost: 2400000,
      note: 'Lampu taman menyala satu per satu, kotak cincin di saku.',
      mood: 24, reputation: 4, harmony: 8, lanterns: 1, family: 0 },
    { id: 'keluarga', name: 'Di hadapan keluarganya', cost: 3000000,
      note: 'Semua mata di ruang tamu menatapmu, termasuk neneknya.',
      mood: 20, reputation: 8, harmony: 10, lanterns: 1, family: 1 },
  ],
  words: [
    { id: 'jujur', tone: 'serius', label: 'Jujur apa adanya',
      text: '“Aku nggak bisa janji banyak. Tapi tiap malam aku mau pulang ke kamu.”' },
    { id: 'puitis', tone: 'hangat', label: 'Bilang dengan puitis',
      text: '“Kalau Saranjana punya satu lampu paling terang, itu matamu waktu lihat aku.”' },
    { id: 'polos', tone: 'ringan', label: 'Bilang polos saja',
      text: '“Aku bingung mau ngomong apa. Jadi: kamu mau nikah sama aku, nggak?”' },
  ],
  bonus: { mood: 8, harmony: 6, reputation: 2 },
  accepted: [
    'Ia menutup mulut dengan kedua tangan. Kepalanya mengangguk, kecil, lalu kuat.',
    'Ia menatap cincin itu lama sekali, seperti menghitung sesuatu, lalu mengulurkan tangan.',
    '“Ya.” Satu kata, pelan, tapi jelas.',
  ],
  soften: [
    'Ia tersenyum, menyentuh lenganmu, lalu bilang: “Nanti dulu, ya. Aku nggak mau buru-buru.”',
    'Ia menunduk, memutar gelasnya. “Aku butuh waktu. Bukan berarti tidak.”',
  ],
  reset: 'Ia minta waktu. Cincin masih di kantongmu — dan hatinya tidak pergi.',
  note: 'Kamu melamar di Saranjana. Ia bilang ya.',
  quit: 'Belum sekarang',
};

/**
 * **Ulang tahun anak** — aksi sendiri di rumah (bukan lagi cuma catatan).
 *
 * Jatuh tempo tiap 360 hari sejak lahir, dengan jendela 7 hari supaya pemain
 * yang sedang sibuk tidak kehilangan pestanya. Tiga kue × tiga cara
 * merayakan; dampaknya ke mood, kerukunan, reputasi, dan ingatan anaknya.
 */
export const BIRTHDAY = {
  icon: '🎂',
  title: 'Ulang tahun',
  tone: 'rumah',
  minutes: 75,
  windowDays: 7,
  daysPerYear: 360,
  names: ['Ayu', 'Bima', 'Citra'],
  steps: { cake: 'Pilih kuenya', moment: 'Cara merayakannya' },
  cakes: [
    { id: 'kecil', name: 'Kue kecil dari warung', cost: 40000, candles: 1,
      note: 'Satu lilin, satu potong, dibagi bertiga.',
      mood: 8, harmony: 6, reputation: 0, joy: 1 },
    { id: 'sendiri', name: 'Kue buatan sendiri', cost: 120000, candles: 4,
      note: 'Dua lapis, sedikit miring. Lilinnya sesuai umur.',
      mood: 13, harmony: 10, reputation: 0, joy: 2 },
    { id: 'syukuran', name: 'Syukuran tetangga', cost: 400000, candles: 6,
      note: 'Tenda kecil di halaman, anak-anak tetangga ikut.',
      mood: 17, harmony: 14, reputation: 6, joy: 3 },
  ],
  moments: [
    { id: 'nyanyi', name: 'Nyanyi bersama', note: 'Suaranya fals, tapi paling keras.',
      mood: 5, harmony: 4, reputation: 0 },
    { id: 'doa', name: 'Doa pendek sebelum potong kue', note: 'Anak itu menutup mata, agak kebesaran.',
      mood: 4, harmony: 8, reputation: 0 },
    { id: 'foto', name: 'Foto di depan pintu', note: 'Hasilnya buram. Tetap disimpan.',
      mood: 7, harmony: 3, reputation: 2 },
  ],
  lines: {
    bayi: ['Ia belum mengerti apa-apa, tapi tertawa paling keras.', 'Lilinnya ditiup ayahnya sendiri.'],
    anak: ['Ia menghitung umurnya dengan jari, lalu salah.', 'Ia minta potongan paling pinggir dengan bunga gula.'],
    remaja: ['Ia pura-pura malu, tapi ikut menyiapkan piring.', 'Ia menyimpan potongan terakhir untuk kamu.'],
  },
  done: 'Kue habis, lilin dipadamkan, dan rumah terasa lebih hangat dari tadi.',
  quit: 'Nanti saja',
};

/* ==========================================================================
 * Gelombang C — buku harian, album foto, lencana, epilog
 * ========================================================================== */

/**
 * **Buku harian** — satu halaman per hari game, dirangkum dari `state.notes`.
 *
 * Jurnal HUD cuma menyimpan 40 catatan terakhir, jadi halaman harian disusun
 * *saat hari berganti* (`onNewDay`), bukan dibaca ulang dari jurnal di akhir.
 * Setiap halaman menyimpan cuaca, uang, mood, dan reputasi hari itu supaya
 * ilustrasinya bisa digambar ulang kapan saja.
 */
export const DIARY = {
  icon: '📔',
  title: 'Harian',
  tone: 'kertas',
  maxDays: 60,       // halaman tersimpan; yang paling lama dibuang
  maxLines: 6,       // catatan jurnal yang dirangkum per hari
  maxWrite: 160,     // panjang catatan tangan pemain
  placeholders: [
    'Hari ini…',
    'Yang paling kuingat hari ini…',
    'Kalau boleh mengulang, aku akan…',
  ],
  empty: 'Belum ada halaman. Tidur sekali, dan buku ini menulis dirinya sendiri.',
  hint: 'Halaman ditulis otomatis tiap pergantian hari. Kamu tinggal menambahkan satu kalimat.',
};

/**
 * **Album foto** — gambar diambil dari pelukis latar yang sama dengan adegannya
 * (`sceneShell.js`), lalu disimpan sebagai JPEG kecil di `state.flags.album`.
 *
 * `id` yang tetap = foto wajib (sekali seumur cerita). Foto manual dari tombol
 * 📷 di tiap adegan masuk `state.flags.shots` dengan batas sendiri.
 */
export const ALBUM = {
  icon: '📷',
  title: 'Album',
  maxShots: 8,        // foto manual yang disimpan
  shotW: 480,         // lebar foto (px) — cukup tajam di ponsel
  shotQuality: 0.62,  // JPEG, supaya simpanan tidak bengkak
  empty: 'Album masih kosong. Tekan 📷 di adegan mana pun untuk memotret.',
  moments: [
    { id: 'kencan', name: 'Kencan pertama', icon: '💞' },
    { id: 'jadian', name: 'Jadian', icon: '❤️' },
    { id: 'lamaran', name: 'Lamaran', icon: '💍' },
    { id: 'nikah', name: 'Pernikahan', icon: '💒' },
    { id: 'anak', name: 'Anak pertama', icon: '🍼' },
    { id: 'ulangtahun', name: 'Ulang tahun anak', icon: '🎂' },
    { id: 'rumah', name: 'Rumah baru', icon: '🏡' },
    { id: 'promosi', name: 'Naik jabatan', icon: '📈' },
    { id: 'epilog', name: 'Sepuluh tahun', icon: '🌅' },
  ],
};

/**
 * **Lencana** — 30 target pendek yang menandai kemajuan.
 *
 * `test(st)` menerima `GameState`; lencana yang lolos disimpan di
 * `state.flags.lencana` dan tidak pernah hilang lagi walau kondisi mundur.
 */
export const LENCANA = {
  icon: '🏅',
  title: 'Lencana',
  tone: 'lencana',
  items: [
    { id: 'gaji', icon: '💼', name: 'Gaji Pertama', desc: 'Selesaikan satu shift kerja.',
      hint: 'Absen, lalu kerja di meja kantor.', test: (st) => st.career.shiftsWorked >= 1 },
    { id: 'rajin', icon: '🗓️', name: 'Rajin Masuk', desc: '20 shift kerja tanpa berhenti.',
      hint: 'Kerja 20 kali.', test: (st) => st.career.shiftsWorked >= 20 },
    { id: 'staf', icon: '📄', name: 'Staf Tetap', desc: 'Naik dari karyawan harian.',
      hint: 'Kejar performa 62.', test: (st) => st.career.level >= 1 },
    { id: 'supervisor', icon: '🧑‍💼', name: 'Supervisor', desc: 'Memimpin satu tim kecil.',
      hint: 'Performa 84.', test: (st) => st.career.level >= 3 },
    { id: 'manajer', icon: '🏢', name: 'Manajer Operasional', desc: 'Kursi dekat jendela.',
      hint: 'Performa 92.', test: (st) => st.career.level >= 4 },
    { id: 'kolektor', icon: '🐟', name: 'Kolektor Ikan', desc: 'Tangkap 15 ikan.',
      hint: 'Mancing di sungai atau taman.', test: (st) => st.counts.fish >= 15 },
    { id: 'pemancing', icon: '🎣', name: 'Sabar Seperti Pancing', desc: 'Tangkap 40 ikan.',
      hint: 'Sungai tidak pernah buru-buru.', test: (st) => st.counts.fish >= 40 },
    { id: 'ibadah', icon: '🕌', name: 'Rajin Ibadah', desc: 'Ibadah 10 kali.',
      hint: 'Mampir ke masjid saat sempat.', test: (st) => st.counts.worship >= 10 },
    { id: 'masak', icon: '🍳', name: 'Tangan Dapur', desc: 'Bantu masak 10 kali.',
      hint: 'Kerja sampingan di dapur warung.', test: (st) => st.counts.cook >= 10 },
    { id: 'kencan', icon: '💞', name: 'Kencan Perdana', desc: 'Kencan pertama dengan seseorang.',
      hint: 'Ajak warga jalan saat hati cukup.', test: (st) => Object.values(st.relationships).some((r) => r.dates > 0) },
    { id: 'jadian', icon: '❤️', name: 'Resmi Jadian', desc: 'Punya pacar di Saranjana.',
      hint: 'Hati 6, lalu tanya dengan tenang.', test: (st) => !!st.flags.couple },
    { id: 'lamar', icon: '💍', name: 'Lamaran Diterima', desc: 'Ia bilang ya.',
      hint: 'Jadian dulu, kumpulkan hati 10.', test: (st) => !!st.flags.engaged },
    { id: 'nikah', icon: '💒', name: 'Menikah', desc: 'Akad dan resepsi di Saranjana.',
      hint: 'Lamaran diterima, uang cukup.', test: (st) => !!st.flags.married },
    { id: 'anak', icon: '🍼', name: 'Jadi Orang Tua', desc: 'Anak pertama lahir.',
      hint: 'Menikah, lalu tunggu kabarnya.', test: (st) => (st.flags.childBorn || []).length >= 1 },
    { id: 'tiga', icon: '👨‍👩‍👧‍👦', name: 'Tiga Anak', desc: 'Rumah penuh suara.',
      hint: 'Rawat kerukunan, tambah anak sampai tiga.', test: (st) => (st.flags.childBorn || []).length >= 3 },
    { id: 'hangat', icon: '🔥', name: 'Rumah Hangat', desc: 'Kerukunan 85 ke atas.',
      hint: 'Pulang, ulang tahun, dan perhatian kecil.', test: (st) => (st.flags.harmony ?? 0) >= 85 },
    { id: 'kontrakan', icon: '🏘️', name: 'Naik Kelas', desc: 'Keluar dari kos sempit.',
      hint: 'Pindah ke kontrakan.', test: (st) => st.flags.home === 'kontrakan' || st.flags.home === 'rumah' },
    { id: 'rumah', icon: '🏡', name: 'Rumah Sendiri', desc: 'Punya rumah, bukan menyewa.',
      hint: 'Kumpulkan uang, pindah ke rumah.', test: (st) => st.flags.home === 'rumah' },
    { id: 'hemat', icon: '💰', name: 'Uang Sepuluh Juta', desc: 'Saldo Rp10.000.000.',
      hint: 'Jual ikan, kerja, jangan lupa makan.', test: (st) => st.stats.money >= 10e6 },
    { id: 'mapan', icon: '🏦', name: 'Setengah Ratus Juta', desc: 'Saldo Rp50.000.000.',
      hint: 'Butuh tahun, bukan hari.', test: (st) => st.stats.money >= 50e6 },
    { id: 'dikenal', icon: '⭐', name: 'Dikenal Kota', desc: 'Reputasi 80 ke atas.',
      hint: 'Ibadah, kerja rapi, hadiah kecil.', test: (st) => st.stats.reputation >= 80 },
    { id: 'sepuluh', icon: '🌅', name: 'Sepuluh Tahun', desc: 'Sampai ke akhir cerita.',
      hint: 'Hari ke-3600.', test: (st) => !!st.flags.endingSeen },
    { id: 'kucing', icon: '🐈', name: 'Penghuni Kedua', desc: 'Kucing kos tinggal bersamamu.',
      hint: 'Suatu hari ada kucing di depan pintu.', test: (st) => !!st.flags.cat },
    { id: 'kabar', icon: '📨', name: 'Warga yang Hadir', desc: 'Tangani 10 kabar harian.',
      hint: 'Buka 📨 Kabar tiap hari, jangan diabaikan.',
      test: (st) => ((st.counts && st.counts.event) || 0) >= 10 },
    { id: 'lunas', icon: '🧾', name: 'Bebas Togar', desc: 'Lunasi pinjaman bank sampai habis.',
      hint: 'Pinjam di 🏦 Bank, lalu cicil sampai lunas.',
      test: (st) => !!(st.flags.loan && st.flags.loan.paid >= st.flags.loan.total) },
    { id: 'kprLunas', icon: '🏡', name: 'Rumah Benar-Benar Milikku', desc: 'KPR lunas.',
      hint: 'Ajukan KPR di Bank, cicil 360 hari.',
      test: (st) => !!st.flags.houseOwned },
    { id: 'motor', icon: '🛵', name: 'Kendaraan Pertama', desc: 'Punya motor sendiri.',
      hint: 'Beli motor Rp7,5 juta di Bank.',
      test: (st) => !!st.flags.motor },
    { id: 'pasar', icon: '🎪', name: 'Anak Pasar Malam', desc: 'Main di 3 stan pasar malam.',
      hint: 'Pasar malam tiap tanggal 25, mulai 17.00.',
      test: (st) => ((st.counts && st.counts.market) || 0) >= 3 },
    { id: 'juara', icon: '🥇', name: 'Juara Kampung', desc: 'Peringkat 1 di satu lomba 17-an.',
      hint: 'Lomba 17-an tiap tanggal 17, pagi.',
      test: (st) => (st.flags.lombaLog || []).some((l) => l.rank === 1) },
    { id: 'bangkit', icon: '🧃', name: 'Bangkit Lagi', desc: 'Kena PHK, lalu diterima kerja lagi.',
      hint: 'Kalau di-PHK, lamar lagi dari panel Karier.',
      test: (st) => ((st.counts && st.counts.layoff) || 0) >= 1 && !st.flags.fired },
  ],
};

/**
 * **Epilog sepuluh tahun** — kerangka teks yang diisi dari keadaan akhir.
 * Tidak ada gambar atau suara berkas: semuanya kalimat + satu lukisan kanvas.
 */
export const EPILOG = {
  icon: '🌅',
  title: 'Sepuluh tahun kemudian',
  tone: 'senja',
  place: 'Atap kos lama · Saranjana',
  minutes: 30,
  quit: 'Lihat nanti',
  next: 'Lanjut',
  keep: 'Lanjut main',
  restart: 'Mulai cerita baru',
  restartNote: 'Simpanan dihapus, cerita dimulai dari hari pertama.',
  chapters: {
    kerja: 'Pekerjaan',
    rumah: 'Tempat tinggal',
    keluarga: 'Keluarga',
    kota: 'Saranjana',
  },
};

/* ==========================================================================
 * Kejadian harian (gelombang "dunia hidup")
 * ========================================================================== */

/**
 * **Kejadian kecil harian** — P1-4 di RENCANA-GIMMICK: dunia yang sama tiap hari.
 *
 * `state.rollEvent()` memilih satu kejadian saat hari berganti (peluang
 * `chance`, jeda minimal `gapDays`), dengan bobot ke kejadian yang belum pernah
 * dialami. Pemain menemukannya di aplikasi **📨 Kabar** atau hotspot di kamar,
 * lalu membuka layar `kejadian.js` dan memilih satu dari 2–3 tanggapan.
 *
 * Bentuk satu kejadian:
 *   { id, icon, title, text, painter, place, when?, choices: [
 *       { id, label, note, line, fx: { money, mood, energy, health,
 *         reputation, harmony, minutes, cat, item, plants } } ] }
 *
 * `painter` memilih latar dari pelukis yang sudah ada (`home`, `warung`,
 * `water`, `rest`, `mosque`, `clinic`, `farm`, `kitchen`) — tidak ada seni baru
 * selain pot tanaman di ruang tamu.
 */
export const EVENTS = {
  icon: '📨',
  title: 'Kabar hari ini',
  chance: 0.55,        // peluang kejadian per hari
  gapDays: 1,          // minimal satu hari tanpa kejadian di antaranya
  maxLog: 12,          // riwayat di aplikasi Kabar
  tone: 'kabar',
  items: [
    {
      id: 'jemuran', icon: '🧺', title: 'Tetangga minta tolong',
      painter: 'home', place: 'Gang depan kos',
      text: 'Bu Ratna mengetuk pintu. “Le, jemuranku masih di luar, hujan mau turun. Bisa bantu angkat?”',
      when: (st) => st.day > 2,
      choices: [
        { id: 'bantu', label: 'Bantu angkat jemuran', note: '40 menit, basah sedikit',
          line: 'Kalian berdua berlari di gang. Bu Ratna menyebut namamu ke semua orang di pos ronda.',
          fx: { minutes: 40, mood: 4, reputation: 4, energy: -4 } },
        { id: 'tolak', label: '“Maaf, saya sedang buru-buru.”', note: 'Tidak ada biaya',
          line: 'Ia mengangguk dan pergi sendiri. Hujan turun lima menit kemudian.',
          fx: { mood: -2, reputation: -1 } },
      ],
    },
    {
      id: 'kembalian', icon: '🧾', title: 'Kembalian lebih',
      painter: 'warung', place: 'Warung Selly',
      text: 'Selly menyerahkan kembalian, lalu buru-buru melayani pembeli lain. Kamu menghitung: lebih sepuluh ribu.',
      when: (st) => st.day > 1,
      choices: [
        { id: 'balikin', label: 'Kembalikan uangnya', note: 'Reputasi naik',
          line: '“Lho, kamu jujur ya.” Ia menambahkan sebungkus kopi ke kantongmu.',
          fx: { reputation: 3, mood: 5, item: 'kopi' } },
        { id: 'simpan', label: 'Diamkan saja', note: '+Rp10.000, mood turun',
          line: 'Uangnya masuk kantong. Sepanjang jalan pulang kamu menghitung ulang, dan tetap merasa kurang.',
          fx: { money: 10000, mood: -4 } },
      ],
    },
    {
      id: 'kucing', icon: '🐈', title: 'Kucing di depan pintu',
      painter: 'home', place: 'Teras kos',
      text: 'Seekor kucing kampung duduk di depan pintu, basah, dan menatapmu seperti sudah kenal lama.',
      when: (st) => !st.flags.cat,
      choices: [
        { id: 'adopsi', label: 'Beri makan, biarkan tinggal', note: '+1 mood tiap hari',
          line: 'Ia masuk, memutar tiga kali di lantai, lalu tidur. Rumah ini sekarang punya penghuni kedua.',
          fx: { mood: 8, item: 'makan', cat: true, minutes: 15 } },
        { id: 'usir', label: 'Tutup pintu pelan-pelan', note: 'Mood turun',
          line: 'Ia tidak pergi. Ia cuma duduk lebih jauh, di bawah pohon.',
          fx: { mood: -3 } },
      ],
    },
    {
      id: 'listrik', icon: '🔌', title: 'Listrik mati',
      painter: 'home', place: 'Kamar',
      text: 'Lampu berkedip dua kali, lalu gelap. Dari rumah sebelah terdengar suara genset dan tawa anak-anak.',
      when: (st) => st.day > 2,
      choices: [
        { id: 'lilin', label: 'Nyalakan lilin, tidur lebih awal', note: 'Energi pulih',
          line: 'Kamu tidur dengan lilin di meja. Matanya kecil, tapi cukup untuk membaca dua halaman.',
          fx: { mood: 2, energy: +6, minutes: 20 } },
        { id: 'nongkrong', label: 'Ikut duduk di depan rumah tetangga', note: 'Reputasi & mood',
          line: 'Kamu duduk di tikar, mendengar cerita lama Pak RT sampai listrik menyala lagi.',
          fx: { minutes: 45, mood: 6, reputation: 2 } },
        { id: 'betulkan', label: 'Coba betulkan sekring sendiri', note: 'Risiko',
          line: 'Sekringnya memang putus. Kamu menggantinya dengan tangan gemetar — dan lampu menyala.',
          fx: { minutes: 30, mood: 3, energy: -8, reputation: 3, health: -3 } },
      ],
    },
    {
      id: 'air', icon: '🚰', title: 'Air tidak mengalir',
      painter: 'home', place: 'Kamar mandi',
      text: 'Keran berbunyi kosong. Di luar, tukang air sedang mengisi jeriken dengan harga dua kali lipat.',
      when: (st) => st.day > 4,
      choices: [
        { id: 'beli', label: 'Beli dua jeriken', note: 'Rp12.000',
          line: 'Kamu mandi cepat dan menghemat sisanya untuk malam.',
          fx: { money: -12000, mood: 1, minutes: 20 } },
        { id: 'tampung', label: 'Tampung air hujan', note: 'Gratis, kurang nyaman',
          line: 'Airnya dingin dan berbau atap. Kamu mandi sambil mengumpat pelan.',
          fx: { mood: -3, health: -2, minutes: 25 } },
      ],
    },
    {
      id: 'hajatan', icon: '💌', title: 'Undangan hajatan',
      painter: 'home', place: 'Pintu kamar',
      text: 'Anak Pak RT menyerahkan undangan pernikahan tetangga. Ada amplop yang harus diisi.',
      when: (st) => st.day > 6,
      choices: [
        { id: 'isi', label: 'Isi Rp50.000', note: 'Reputasi naik',
          line: 'Kamu datang sebentar, makan satu piring, dan pulang. Namamu tercatat di buku tamu.',
          fx: { money: -50000, reputation: 4, mood: 4, minutes: 60 } },
        { id: 'kecil', label: 'Isi Rp10.000, datang sebentar', note: 'Netral',
          line: 'Amplopnya tipis, tapi kamu datang. Itu tetap dihitung.',
          fx: { money: -10000, reputation: 1, mood: 2, minutes: 30 } },
        { id: 'lewat', label: 'Bilang tidak bisa datang', note: 'Reputasi turun',
          line: 'Kamu mengembalikan undangannya. Ia tersenyum, tapi tidak seperti biasanya.',
          fx: { reputation: -3, mood: -1 } },
      ],
    },
    {
      id: 'lembur', icon: '📞', title: 'Telepon dari kantor',
      painter: 'home', place: 'Kamar',
      text: 'Bos Zukerbek menelepon: ada laporan yang harus masuk malam ini. “Satu jam saja,” katanya.',
      when: (st) => st.career.shiftsWorked >= 2,
      choices: [
        { id: 'kerjakan', label: 'Kerjakan sekarang', note: 'Upah + performa',
          line: 'Kamu mengerjakannya di meja lipat, dengan kipas dan kopi sachet terakhir.',
          fx: { minutes: 90, money: 120000, energy: -14, reputation: 3 } },
        { id: 'tolak', label: '“Besok pagi saja, Pak.”', note: 'Performa turun',
          line: 'Ada jeda panjang sebelum ia menjawab “ya”. Kamu tidur, tapi tidak nyenyak.',
          fx: { mood: -2, reputation: -2 } },
      ],
    },
    {
      id: 'ikan', icon: '🐟', title: 'Kabar dari sungai',
      painter: 'water', place: 'Pinggir sungai',
      text: 'Seorang pemancing bilang ikannya sedang naik ke hilir hari ini. “Sore ini paling ramai.”',
      when: (st) => st.day > 3,
      choices: [
        { id: 'percaya', label: 'Percaya dan siapkan pancing', note: 'Mood & energi',
          line: 'Kamu memeriksa senar dan kail sampai matahari turun. Besok kamu akan datang lebih pagi.',
          fx: { mood: 5, energy: -3, minutes: 25 } },
        { id: 'abaikan', label: '“Ah, mitos.”', note: '—',
          line: 'Sore itu kamu lewat jembatan dan melihat empat orang mengangkat ikan besar.',
          fx: { mood: -1 } },
      ],
    },
    {
      id: 'anak_demam', icon: '🌡️', title: 'Anak demam',
      painter: 'home', place: 'Kamar',
      text: 'Tengah malam, anakmu terbangun dan menangis. Kepalanya hangat, kamar terasa lebih dingin dari biasanya.',
      when: (st) => (st.flags.childBorn || []).length > 0,
      choices: [
        { id: 'klinik', label: 'Bawa ke klinik sekarang', note: 'Rp40.000',
          line: 'Perawat jaga memberinya obat dan satu sendok sirup. Demamnya turun sebelum subuh.',
          fx: { money: -40000, health: 0, mood: 3, harmony: 6, minutes: 60 } },
        { id: 'kompres', label: 'Kompres sendiri sampai pagi', note: 'Tidak tidur',
          line: 'Kamu bergantian dengan pasanganmu sampai matahari terbit. Demamnya turun pelan-pelan.',
          fx: { energy: -18, mood: 1, harmony: 4, minutes: 120 } },
        { id: 'biarkan', label: 'Peluk saja, tunggu pagi', note: 'Kerukunan turun',
          line: 'Ia menangis lebih lama. Paginya pasanganmu tidak bicara banyak.',
          fx: { mood: -4, harmony: -8 } },
      ],
    },
    {
      id: 'kerukunan', icon: '🍽️', title: 'Pasanganmu diam saja',
      painter: 'home', place: 'Meja makan',
      text: 'Ia duduk di ujung meja, piringnya penuh, tapi tidak disentuh. Sudah tiga hari kamu pulang lewat tengah malam.',
      when: (st) => st.flags.married && (st.flags.harmony ?? 100) < 70,
      choices: [
        { id: 'dengar', label: 'Letakkan ponsel, dengarkan', note: 'Kerukunan naik',
          line: 'Ia bercerita satu jam. Tidak semuanya tentangmu, tapi cukup.',
          fx: { minutes: 60, harmony: 12, mood: 4 } },
        { id: 'beli', label: 'Beli makanan kesukaannya', note: 'Rp35.000',
          line: 'Kalian makan tanpa banyak kata, tapi piringnya habis. Malam itu lebih hangat.',
          fx: { money: -35000, harmony: 7, mood: 3, minutes: 40 } },
        { id: 'tidur', label: '“Aku capek. Besok, ya.”', note: 'Kerukunan turun',
          line: 'Ia menutup pintu lebih pelan dari biasanya — dan itu justru terdengar.',
          fx: { harmony: -6, mood: -3 } },
      ],
    },
    {
      id: 'wasiat_buku', icon: '📚', title: 'Buku di bangku taman',
      painter: 'rest', place: 'Taman kota',
      text: 'Ada buku tertinggal di bangku, halaman terakhirnya ditandai. Tidak ada nama di dalamnya.',
      when: (st) => st.day > 5,
      choices: [
        { id: 'baca', label: 'Duduk dan baca sampai bab itu', note: 'Mood & performa',
          line: 'Kamu membaca tiga puluh halaman, lalu menaruhnya kembali di tempat yang sama.',
          fx: { minutes: 45, mood: 4, } },
        { id: 'simpan', label: 'Simpan, siapa tahu ada yang mencari', note: 'Reputasi',
          line: 'Dua hari kemudian seseorang menyebutnya di warung. Kamu mengembalikannya.',
          fx: { reputation: 2, mood: 2 } },
      ],
    },
    {
      id: 'sumbangan', icon: '🛠️', title: 'Kerja bakti mendadak',
      painter: 'home', place: 'Jalan depan',
      text: 'Pak RT memegang pengeras suara: “Semua warga, saluran air tersumbat!” Tiga orang sudah membawa cangkul.',
      when: (st) => st.day > 3,
      choices: [
        { id: 'ikut', label: 'Ikut turun ke saluran', note: 'Reputasi naik, badan pegal',
          line: 'Dua jam berlumpur. Warga menyebut namamu saat makan bersama di pinggir jalan.',
          fx: { minutes: 120, energy: -20, health: -3, reputation: 6, mood: 3 } },
        { id: 'uang', label: 'Titip Rp20.000 untuk konsumsi', note: 'Reputasi kecil',
          line: 'Pak RT mencatat namamu. Kamu pulang lebih cepat dari yang lain.',
          fx: { money: -20000, reputation: 2, mood: 1 } },
        { id: 'lewat', label: 'Pura-pura tidak dengar', note: 'Reputasi turun',
          line: 'Kamu masuk dan menutup pintu. Suara cangkul terdengar sampai malam.',
          fx: { reputation: -3, mood: -2 } },
      ],
    },
  ],
};

/* ==========================================================================
 * Gelombang E — "kota yang menagih": pinjaman, KPR, motor, kolektor, PHK,
 * pasar malam, lomba 17-an, dan aksesibilitas.
 *
 * Semua angka penyeimbangan ada di sini; `state.js` hanya menjalankan.
 * ========================================================================== */

/**
 * Pinjaman bank. `amount` diterima tunai, `total` harus dibayar
 * `amount * (1 + rate)` dalam `days` cicilan harian (auto-debit di onNewDay).
 * Telat sehari → Bang Togar datang.
 */
export const BANK = {
  loans: [
    {
      id: 'kecil', name: 'Pinjaman Kecil', amount: 2000000, rate: 0.12, days: 20,
      note: 'Cair hari ini, lunas 20 hari. Bunga paling ringan, nominal paling kecil.',
    },
    {
      id: 'sedang', name: 'Pinjaman Sedang', amount: 5000000, rate: 0.15, days: 45,
      note: 'Untuk motor atau biaya darurat. Butuh slip gaji satu bulan.',
    },
    {
      id: 'besar', name: 'Pinjaman Besar', amount: 10000000, rate: 0.18, days: 90,
      note: 'Jaminan: slip gaji tiga bulan. Cicilan harian paling berat.',
    },
  ],
  lateFee: 0.03,       // denda per hari telat (dari cicilan harian)
  tempoDays: 2,        // "minta tempo" menunda 2 hari
  tempoRep: -3,
};

/** KPR: rumah kecil dibeli dengan DP 20%, sisa dicicil 360 hari. */
export const KPR = {
  price: 48000000,
  dpPct: 0.2,
  rate: 0.08,
  days: 360,
  note: 'Rumah Kecil di Jalan Utama. DP 20% (Rp{DP}), sisa dicicil 360 hari.',
};

/** Motor: percepat perjalanan, tapi bensin & servis tetap biaya. */
export const MOTOR = {
  id: 'motor', name: 'Motor Bebek Bekas', icon: '🛵', price: 7500000,
  speed: 1.55,            // pengali kecepatan jalan di kota
  fuelPerWeek: 20000,
  fuelDays: 7,            // satu tangki cukup 7 hari
  stallPenalty: 0.82,     // tanpa bensin: jalan lebih lambat dari jalan kaki? (0,82 = tertatih)
};

/**
 * Bang Togar — kolektor pinjaman. Satu dialog, tiga jalan keluar.
 * `timing` = jam dia biasanya menelepon (untuk catatan jurnal).
 */
export const KOLEKTOR = {
  name: 'Bang Togar',
  icon: '🕶️',
  role: 'Kolektor pinjaman',
  callsAt: [7.2, 12.4, 19.6],
  greeting: 'Eh, adik yang pinjam itu. Bunga jalan terus, lho.',
  choices: [
    {
      id: 'bayar', label: 'Bayar sekarang', note: 'Cicilan hari ini + denda',
      line: 'Uangnya dihitung dua kali di depan mukamu, lalu masuk kantong jaketnya.',
    },
    {
      id: 'tempo', label: 'Minta tempo dua hari', note: 'Reputasi turun, tegangan naik',
      line: '“Dua hari. Habis itu saya bawa teman.” Ia menepuk bahumu, keras.',
    },
    {
      id: 'diam', label: 'Diamkan saja', note: 'Dia mengambil barang dari kos',
      line: 'Ia mengangkat TV kosong itu, lalu tersenyum. “Anggap cicilan.”',
    },
  ],
};

/** PHK: dipanggil kalau terlalu sering tidak masuk atau performa jatuh. */
export const LAYOFF = {
  missLimit: 4,          // absen kumulatif → surat pemutusan
  perfFloor: 12,         // performa di bawah ini saat gajian → PHK
  severanceShifts: 3,    // pesangon = 3 hari upah
  choices: [
    {
      id: 'pesangon', label: 'Terima pesangon, keluar dengan tenang',
      note: 'Uang 3 hari upah, mood turun',
      line: 'Kamu menandatangani tiga lembar. Kardusmu kecil, isinya lebih kecil lagi.',
    },
    {
      id: 'surat', label: 'Minta surat referensi', note: 'Reputasi naik, uang lebih sedikit',
      line: 'Pak Zukerbek menandatangani surat itu tanpa melihatmu. “Kerja bagus,” katanya datar.',
    },
    {
      id: 'diam', label: 'Diam saja sampai selesai', note: 'Hanya waktu yang hilang',
      line: 'Kamu mendengar istilah “efisiensi” empat kali. Di luar, hujan baru mulai.',
    },
  ],
  rehireDays: 3,         // harus menunggu 3 hari sebelum melamar lagi
  rehireRep: 30,         // syarat reputasi untuk diterima kembali
  rehireSalaryPct: 0.9,  // gaji awal setelah masuk lagi (90% dari normal)
};

/** Pasar malam: satu malam tiap 30 hari di alun-alun. */
export const PASAR = {
  dayOfMonth: 25,        // hari ke-25 tiap bulan (1..30)
  hourStart: 17,
  hourEnd: 23,
  ticket: 15000,
  stalls: [
    { id: 'cincin', name: 'Lempar Cincin', icon: '⭕', cost: 8000, note: 'Tiga lemparan. Tekan saat penanda di tengah.' },
    { id: 'tambang', name: 'Tarik Tambang', icon: '🪢', cost: 8000, note: 'Ketuk cepat sebelum lawan menarik.' },
    { id: 'kartu', name: 'Tebak Kartu', icon: '🃏', cost: 6000, note: 'Tiga kartu, satu hati. Ingat posisinya.' },
  ],
  prizes: { win: 60000, mood: 7, rep: 2, jackpot: 150000 },
  food: { name: 'Jajanan Pasar', price: 12000, mood: 6, energy: 8 },
};

/** Lomba 17-an: pagi hari ke-17 tiap bulan. */
export const LOMBA = {
  dayOfMonth: 17,
  hourStart: 7,
  hourEnd: 11,
  fee: 0,
  games: [
    { id: 'karung', name: 'Balap Karung', icon: '🥔', note: 'Ketuk secepatnya, jangan tersandung.' },
    { id: 'pinang', name: 'Panjat Pinang', icon: '🍌', note: 'Empat tarikan, tekan di puncak ayunan.' },
    { id: 'kerupuk', name: 'Makan Kerupuk', icon: '🍘', note: 'Tahan tombol, lepas saat pas.' },
  ],
  prizes: { first: 120000, second: 60000, third: 25000, rep: 6, mood: 9 },
};

/**
 * Aksesibilitas. Disimpan di `flags.a11y` dan diterapkan sebagai kelas di
 * `<html>` (lihat `akses.js`), jadi CSS yang menentukan, bukan kanvas.
 */
export const A11Y = {
  defaults: { text: 1, contrast: false, motion: false, bigtouch: false },
  scales: [
    { v: 1, label: 'Normal' },
    { v: 1.15, label: 'Besar' },
    { v: 1.3, label: 'Sangat besar' },
  ],
};
