/**
 * palette.js — palet hangat "diorama Saranjana".
 * Semua warna diambil dari visual bible (terakota / krem / kayu / hijau / CTA kuning),
 * lalu dinaikkan sedikit saturasinya agar terbaca di bawah tone mapping ACES.
 */

export const PALETTE = {
  // tanah & jalan
  soil: 0x7a4b32,
  soilDark: 0x5e3724,
  soilLight: 0x8f5a3c,
  rock: 0x8b8378,
  grass: 0x6f9a43,
  grassDark: 0x577d36,
  grassLight: 0x8db551,
  rice: 0x9fbc55,
  ricePaddy: 0x88a94a,
  dirtPath: 0xc4a06e,
  asphalt: 0x4b4b4f,
  asphaltLight: 0x6d6d72,
  sidewalk: 0xc4b295,
  plaza: 0xcfb995,
  plazaAccent: 0xb08a63,

  // bangunan
  plaster: 0xe8d2ae,
  plasterWarm: 0xe6c69a,
  plasterMint: 0xc4dbbc,
  plasterBlue: 0xb8d2d8,
  plasterPink: 0xe6bfae,
  wood: 0x8a5636,
  woodDark: 0x6d4029,
  woodLight: 0xad7746,
  bamboo: 0xc7a266,
  roof: 0xa8452c,
  roofDark: 0x82341f,
  roofLight: 0xbe5c3a,
  roofTeal: 0x3f6b66,
  roofBlue: 0x4a6380,
  thatch: 0xbfa06a,
  concrete: 0xcfc6b6,
  concreteDark: 0xa79c8b,
  metal: 0x9aa3a7,
  metalDark: 0x5d6668,
  glass: 0x9fd3d8,
  glassWarm: 0xffd9a0,
  fabricRed: 0xd0503f,
  fabricGreen: 0x5c9b6a,
  fabricBlue: 0x4a7ba8,
  fabricCream: 0xf4e6c9,
  fabricYellow: 0xefc05a,

  // alam
  leaf: 0x5f9a4e,
  leafDark: 0x437a3c,
  leafLight: 0x86bb62,
  leafPalm: 0x6aa350,
  leafBanana: 0x7cb155,
  trunk: 0x7b5a3e,
  trunkDark: 0x5b4029,
  water: 0x3c8fa3,
  waterDeep: 0x2f7186,
  flowerRed: 0xe0574f,
  flowerPink: 0xef8fa0,
  flowerYellow: 0xf3c85c,
  flowerWhite: 0xfbf5e6,
  flowerPurple: 0xa98ac9,
  cloud: 0xfff7ea,
  mountain: 0x7f9a86,
  mountainFar: 0x9db4ae,

  // karakter
  skin: [0xf0c39a, 0xe6b184, 0xd79a6c, 0xc2875a, 0xa96f45],
  hair: [0x241a16, 0x3a2419, 0x2b2320, 0x513020, 0x1b1512],
  hijab: [0xe8a0b4, 0x7fb6c9, 0xe7d3a6, 0xb08fc9, 0xf2f0e6, 0x8fb89a],
  shirt: [0x3f6f9e, 0xc85f4f, 0x6f9c63, 0xe4b45a, 0x8a73b0, 0xdfe5e8, 0x5c8f8a],
  pants: [0x35414f, 0x2f3a45, 0x4a4038, 0x54544e, 0x2b3440],
  shoe: 0x342619,
  sole: 0xf0e6d2,
  batik: 0x7a4526,

  // aksen
  accent: 0xf2c14e,
  accentDark: 0xd9a32e,
  accentRed: 0xd94f38,
  accentBlue: 0x3f7cae,
  uiWarm: 0xffe7c2,
  dark: 0x2a1e18,

  // langit & suasana
  skyMorning: 0xffd9a8,
  skyDay: 0xbfe3ff,
  skyDusk: 0xff9e6e,
  skyNight: 0x26355c,
  fogDay: 0xd9e7ea,
  fogNight: 0x1d2740,
};

export const hex = (c) => (typeof c === 'number' ? `#${c.toString(16).padStart(6, '0')}` : c);

/** Palet suasana per jam (0..24) untuk langit, kabut, dan matahari. */
export const MOODS = [
  { h: 0,  sun: 0x9fb6e8, sunI: 0.42, amb: 0x9aa2bd, ambI: 0.56, sky: 0x1e2c52, fog: 0x27324f, fogD: 0.010, exposure: 1.06 },
  { h: 5,  sun: 0xa8bde8, sunI: 0.50, amb: 0x93a3cc, ambI: 0.60, sky: 0x3a4a78, fog: 0x455379, fogD: 0.009, exposure: 1.05 },
  { h: 6.5,sun: 0xffc38a, sunI: 1.00, amb: 0x8a7c8f, ambI: 0.72, sky: 0xffd6ad, fog: 0xf4d8bd, fogD: 0.008, exposure: 1.04 },
  { h: 9,  sun: 0xffe3b6, sunI: 2.00, amb: 0x9fc0d8, ambI: 0.88, sky: 0xcfe7f7, fog: 0xdfeef4, fogD: 0.005, exposure: 1.02 },
  { h: 12, sun: 0xfff2d8, sunI: 2.50, amb: 0xb3d4ea, ambI: 0.95, sky: 0xbfe3ff, fog: 0xdcecf2, fogD: 0.004, exposure: 1.02 },
  { h: 15, sun: 0xffe0b0, sunI: 2.20, amb: 0xa9c8dd, ambI: 0.90, sky: 0xc7e2f2, fog: 0xe2ecf0, fogD: 0.005, exposure: 1.02 },
  { h: 17.5,sun: 0xffd9b4, sunI: 1.45, amb: 0xaeb0bd, ambI: 0.80, sky: 0xffd7b8, fog: 0xf7e2cd, fogD: 0.0065, exposure: 1.00 },
  { h: 19, sun: 0xffc9a8, sunI: 0.80, amb: 0x9fa3b8, ambI: 0.72, sky: 0xbda3b4, fog: 0xc7aeb8, fogD: 0.008, exposure: 1.02 },
  { h: 21, sun: 0x9fb6e8, sunI: 0.45, amb: 0x9aa2bd, ambI: 0.52, sky: 0x27324f, fog: 0x2c3a5e, fogD: 0.010, exposure: 1.06 },
  { h: 24, sun: 0x9fb6e8, sunI: 0.42, amb: 0x9aa2bd, ambI: 0.56, sky: 0x1e2c52, fog: 0x27324f, fogD: 0.010, exposure: 1.06 },
];

/** Interpolasi palet suasana untuk jam tertentu (0..24). */
export function moodAt(hour) {
  const h = ((hour % 24) + 24) % 24;
  let a = MOODS[0], b = MOODS[MOODS.length - 1];
  for (let i = 0; i < MOODS.length - 1; i++) {
    if (h >= MOODS[i].h && h <= MOODS[i + 1].h) { a = MOODS[i]; b = MOODS[i + 1]; break; }
  }
  const t = b.h === a.h ? 0 : (h - a.h) / (b.h - a.h);
  // interpolasi per kanal — mencampur nilai hex bulat membuat kanal biru "pinjam"
  // dari kanal hijau (mis. 0xffd9b4 → 0xffcf01) dan warna jadi aneh/gelap.
  const mix = (x, y) => {
    const xr = (x >> 16) & 255, xg = (x >> 8) & 255, xb = x & 255;
    const yr = (y >> 16) & 255, yg = (y >> 8) & 255, yb = y & 255;
    const r = Math.round(xr + (yr - xr) * t);
    const g = Math.round(xg + (yg - xg) * t);
    const bl = Math.round(xb + (yb - xb) * t);
    return (r << 16) | (g << 8) | bl;
  };
  return {
    sun: mix(a.sun, b.sun),
    sunI: a.sunI + (b.sunI - a.sunI) * t,
    amb: mix(a.amb, b.amb),
    ambI: a.ambI + (b.ambI - a.ambI) * t,
    sky: mix(a.sky, b.sky),
    fog: mix(a.fog, b.fog),
    fogD: a.fogD + (b.fogD - a.fogD) * t,
    exposure: a.exposure + (b.exposure - a.exposure) * t,
  };
}

/** Apakah jam termasuk malam (untuk lampu jendela menyala). */
export const isNight = (hour) => hour < 6 || hour >= 18.5;
