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
  rokok: { name: 'Bungkus Rokok', price: 25000, icon: '🚬', energy: 0, mood: 5, health: -8 },
  obat: { name: 'Obat Warung', price: 18000, icon: '💊', health: 22 },
  bunga: { name: 'Buket Bunga', price: 45000, icon: '💐', gift: 2 },
  cokelat: { name: 'Cokelat Kotak', price: 32000, icon: '🍫', gift: 2 },
  buku: { name: 'Buku Bacaan', price: 55000, icon: '📚', gift: 1, study: 1 },
  kain: { name: 'Kain Batik Lipat', price: 70000, icon: '🧣', gift: 3 },
  tanaman: { name: 'Tanaman Kecil', price: 40000, icon: '🪴', gift: 2 },
  payung: { name: 'Payung Lipat', price: 35000, icon: '🌂', gift: 1 },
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

/** Dialog kencan: pilihan dengan efek. */
export const DATE_SCENES = [
  {
    place: 'pendopo',
    title: 'Sore di Pendopo',
    text: 'Matahari mulai turun. Kamu duduk di bangku kayu pendopo alun-alun.',
    choices: [
      { t: 'Bicarakan mimpi kalian', mood: 6, heart: 1, reply: 'Kamu bercerita soal rencana lima tahun ke depan. Ia mendengarkan sampai lampu alun-alun menyala.' },
      { t: 'Diam saja menikmati senja', mood: 3, heart: 1, reply: 'Kalian diam. Tapi diam yang tidak canggung.' },
      { t: 'Bercanda soal atasanmu', mood: 4, heart: 0, reply: 'Ia tertawa. Kamu merasa hari ini lebih ringan dari kemarin.' },
    ],
  },
  {
    place: 'taman',
    title: 'Bangku Taman Kota',
    text: 'Angsa di kolam berebut roti. Kamu dan dia duduk agak berjauhan, lalu makin dekat.',
    choices: [
      { t: 'Beli es keliling untuk berdua', money: -15000, heart: 1, mood: 5, reply: 'Es mencair lebih cepat dari percakapan kalian.' },
      { t: 'Bicara soal masa depan', heart: 1, mood: 4, reply: 'Ia bilang ingin tinggal di Saranjana. Kamu belum yakin, tapi tidak keberatan.' },
      { t: 'Pura-pura tidak memperhatikan', heart: 0, mood: 1, reply: 'Ia menyadari. Ia tersenyum kecil.' },
    ],
  },
  {
    place: 'river',
    title: 'Tepi Sungai Saranjana',
    text: 'Airnya coklat, tapi suaranya menenangkan. Perahu kecil lewat sekali.',
    choices: [
      { t: 'Lempar batu tiga kali', heart: 1, mood: 4, reply: 'Batu pertama tenggelam. Yang ketiga memantul. Ia bertepuk tangan.' },
      { t: 'Bicara soal keluarga', heart: 2, mood: 3, reply: 'Ia bercerita soal ibunya. Kamu tidak menyela.' },
      { t: 'Tanya apa ia bahagia', heart: 1, mood: 2, reply: 'Ia berpikir lama. "Sekarang, iya."' },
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
