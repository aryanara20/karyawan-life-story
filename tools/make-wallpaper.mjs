#!/usr/bin/env node
/**
 * make-wallpaper.mjs — ubah gambar acuan jadi modul data URI.
 *
 *   node tools/make-wallpaper.mjs [--in=assets/bliss-desk.jpg]
 *
 * Membaca JPEG wallpaper (sudah di-crop 16:9 oleh pengolah gambar mana pun),
 * lalu menulis `src/game/wallpaper.js` berisi `DESK_WALLPAPER` sebagai data
 * URI. Dengan begitu game tetap satu berkas HTML tanpa aset luar, dan gambar
 * aslinya tidak perlu ikut dijalankan saat build.
 *
 * Ini satu-satunya raster di proyek; semua grafis lain dilukis prosedural di
 * `src/game/sceneShell.js`.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = a.match(/^--([^=]+)=(.*)$/);
    return m ? [m[1], m[2]] : [a.replace(/^--/, ''), true];
  })
);
const IN = path.resolve(ROOT, args.in || 'assets/bliss-desk.jpg');
const OUT = path.resolve(ROOT, args.out || 'src/game/wallpaper.js');

if (!fs.existsSync(IN)) {
  console.error(`Gambar tidak ditemukan: ${IN}`);
  process.exit(1);
}
const buf = fs.readFileSync(IN);
const kb = (buf.length / 1024).toFixed(1);
const mime = /\.png$/i.test(IN) ? 'image/png' : 'image/jpeg';
const mod = `/**
 * wallpaper.js — GENERATED oleh tools/make-wallpaper.mjs, jangan diedit tangan.
 *
 * Wallpaper desktop meja kerja (${path.relative(ROOT, IN)}, ${kb} KB):
 * bukit hijau + langit biru, suasana "Bliss". Ditaman sebagai data URI supaya
 * game tetap satu berkas HTML tanpa aset luar.
 */
export const DESK_WALLPAPER = 'data:${mime};base64,${buf.toString('base64')}';
export const DESK_WALLPAPER_MIME = '${mime}';
export const DESK_WALLPAPER_SOURCE = '${path.relative(ROOT, IN).split(path.sep).join('/')}';
`;
fs.writeFileSync(OUT, mod);
console.log(`wallpaper: ${path.relative(ROOT, IN)} (${kb} KB) → ${path.relative(ROOT, OUT)} (${(mod.length / 1024).toFixed(1)} KB)`);
