#!/usr/bin/env node
/**
 * check.mjs — pemeriksaan cepat sebelum commit.
 *   1. semua import relatif menunjuk berkas yang ada
 *   2. semua modul bisa dimuat di Node (tanpa DOM)
 *   3. logika inti permainan (state) berjalan
 *   4. bundle satu-berkas bisa dibangun dan sintaksnya valid
 *
 *   node tools/check.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
let failures = 0;
const ok = (msg) => console.log('  ✓ ' + msg);
const bad = (msg) => { failures += 1; console.log('  ✗ ' + msg); };

/* 1. import relatif */
const jsFiles = [];
const walk = (dir) => {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p);
    else if (p.endsWith('.js')) jsFiles.push(p);
  }
};
walk(path.join(ROOT, 'src'));
walk(path.join(ROOT, 'tools'));

let missing = 0;
for (const file of jsFiles) {
  const src = fs.readFileSync(file, 'utf8');
  for (const m of src.matchAll(/(?:import|export)[^'"\n]*from\s*['"]([^'"]+)['"]/g)) {
    const spec = m[1];
    if (!spec.startsWith('.')) continue;
    const target = path.resolve(path.dirname(file), spec);
    if (!fs.existsSync(target)) {
      missing += 1;
      console.log(`    ${path.relative(ROOT, file)} → ${spec}`);
    }
  }
}
missing ? bad(`${missing} import tidak ditemukan`) : ok(`${jsFiles.length} berkas JS, semua import valid`);

/* 2 & 3. muat modul yang aman tanpa DOM + uji logika */
globalThis.window = undefined;
const modulesToLoad = [
  'src/core/util.js', 'src/world/palette.js', 'src/world/mapData.js',
  'src/game/data.js', 'src/game/state.js', 'src/game/minigames.js',
];
try {
  for (const rel of modulesToLoad) await import(pathToFileURL(path.join(ROOT, rel)).href);
  ok('modul inti termuat di Node');
} catch (e) {
  bad('gagal memuat modul: ' + e.message);
}

try {
  const { GameState } = await import(pathToFileURL(path.join(ROOT, 'src/game/state.js')).href);
  const s = new GameState();
  const checks = [
    ['uang awal', s.stats.money === 500000],
    ['hari pertama', s.day === 1],
    ['10 kandidat', Object.keys(s.relationships).length === 10],
    ['absen', s.clockIn().ok],
    ['kerja membayar', s.workShift(true).pay > 150000],
    ['belanja', s.buy('bunga').ok],
    ['memberi hadiah', s.talkTo('selly', 'bunga').hearts >= 2],
    ['tidur pindah hari', (() => { s.sleep(); return s.day === 2; })()],
  ];
  for (const [name, pass] of checks) pass ? ok(name) : bad(name);
} catch (e) {
  bad('uji logika: ' + e.message);
}

/* 4. build satu berkas */
try {
  const out = 'dist/_check.html';
  execFileSync(process.execPath, ['tools/build-single.mjs', `--out=${out}`], { cwd: ROOT, stdio: 'pipe' });
  const html = fs.readFileSync(path.join(ROOT, out), 'utf8');
  const script = html.match(/<script>\n([\s\S]*?)\n<\/script>/);
  if (!script) throw new Error('skrip hasil bundel tidak ditemukan');
  const tmp = path.join(ROOT, 'dist', '_check.js');
  fs.writeFileSync(tmp, script[1]);
  execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' });
  fs.unlinkSync(tmp);
  fs.unlinkSync(path.join(ROOT, out));
  ok(`bundel tunggal valid (${(script[1].length / 1024).toFixed(0)} KB skrip)`);
} catch (e) {
  bad('build gagal: ' + (e.message || e));
}

console.log('');
if (failures) {
  console.log(`${failures} pemeriksaan gagal.`);
  process.exit(1);
}
console.log('Semua pemeriksaan lolos.');
