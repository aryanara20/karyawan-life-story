#!/usr/bin/env node
/**
 * build-single.mjs — bungkus seluruh game menjadi satu berkas HTML portabel.
 *
 * Tidak memakai bundler pihak ketiga: setiap modul ES dibungkus IIFE dengan
 * tabel `__mods` (pola mirip CommonJS), import/export ditulis ulang, lalu
 * disisipkan ke dalam index.html. Hasilnya bisa dibuka langsung lewat
 * double-click (file://) tanpa server.
 *
 *   node tools/build-single.mjs [--out=dist/karyawan-life-story.html]
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ENTRY = 'src/game/game.js';
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = a.match(/^--([^=]+)=(.*)$/);
    return m ? [m[1], m[2]] : [a.replace(/^--/, ''), true];
  })
);
const OUT = args.out || 'dist/karyawan-life-story.html';

const mods = new Map(); // id → { file, id, code, named, deps }

const idFor = (file) => './' + path.relative(ROOT, file).split(path.sep).join('/');

function resolveSpec(fromFile, spec) {
  const base = path.resolve(path.dirname(fromFile), spec);
  if (fs.existsSync(base) && fs.statSync(base).isFile()) return base;
  if (fs.existsSync(base + '.js')) return base + '.js';
  if (fs.existsSync(path.join(base, 'index.js'))) return path.join(base, 'index.js');
  throw new Error(`Tidak menemukan modul ${spec} dari ${fromFile}`);
}

function stripModule(src, file, collected) {
  let code = src;

  // ---- import ----
  code = code.replace(/import\s+([\s\S]*?)\s+from\s+['"]([^'"]+)['"]\s*;?/g, (m, clause, spec) => {
    const target = resolveSpec(file, spec);
    collected.deps.add(target);
    const id = JSON.stringify(idFor(target));
    clause = clause.trim();
    if (clause.startsWith('*')) {
      const name = clause.replace(/^\*\s*as\s*/, '').trim();
      return `const ${name} = __mods[${id}];`;
    }
    const brace = clause.match(/\{([\s\S]*)\}/);
    if (brace) {
      const parts = brace[1].split(',').map((x) => x.trim()).filter(Boolean).map((x) => {
        const [a, b] = x.split(/\s+as\s+/);
        return b ? `${a.trim()}: ${b.trim()}` : a.trim();
      });
      const def = clause.replace(/\{[\s\S]*\}/, '').replace(/,\s*$/, '').trim();
      const head = def ? `const ${def} = __mods[${id}]; ` : '';
      return `${head}const { ${parts.join(', ')} } = __mods[${id}];`;
    }
    return `const ${clause} = __mods[${id}];`;
  });

  // import tanpa from (mis. import './x.js')
  code = code.replace(/^\s*import\s+['"]([^'"]+)['"]\s*;?/gm, (m, spec) => {
    collected.deps.add(resolveSpec(file, spec));
    return '';
  });

  // ---- export ----
  code = code.replace(/export\s+async\s+function\s+([A-Za-z0-9_$]+)/g, (m, name) => {
    collected.named.push(name); return `async function ${name}`;
  });
  code = code.replace(/export\s+function\s+([A-Za-z0-9_$]+)/g, (m, name) => {
    collected.named.push(name); return `function ${name}`;
  });
  code = code.replace(/export\s+class\s+([A-Za-z0-9_$]+)/g, (m, name) => {
    collected.named.push(name); return `class ${name}`;
  });
  code = code.replace(/export\s+(const|let|var)\s+([A-Za-z0-9_$]+)/g, (m, kw, name) => {
    collected.named.push(name); return `${kw} ${name}`;
  });
  code = code.replace(/export\s*\{([^}]*)\}\s*;?/g, (m, list) => {
    for (const part of list.split(',')) {
      const t = part.trim();
      if (!t) continue;
      // export { lokal as publik } → objek return memakai kunci publik
      const [a, b] = t.split(/\s+as\s+/);
      collected.named.push(b ? `${b.trim()}: ${a.trim()}` : a.trim());
    }
    return '';
  });
  code = code.replace(/export\s+default\s+/g, 'const __default = ');
  return code;
}

function load(file) {
  const id = idFor(file);
  if (mods.has(id)) return id;
  const src = fs.readFileSync(file, 'utf8');
  const collected = { deps: new Set(), named: [] };
  const entry = { file, id, code: '', named: [], deps: [] };
  mods.set(id, entry); // daftar dulu untuk memutus siklus
  entry.code = stripModule(src, file, collected);
  entry.named = collected.named;
  entry.deps = [...collected.deps];
  for (const dep of collected.deps) load(dep);
  return id;
}

/* ------------------------------- jalankan ------------------------------- */
const entryId = load(path.resolve(ROOT, ENTRY));

// urutkan: dependensi lebih dulu (modul sudah dimuat rekursif; urutan Map aman
// karena __mods diisi saat evaluasi, dan semua referensi terjadi di dalam fungsi)
// urutan topologis: dependensi harus dievaluasi sebelum modul yang memakainya
const order = [];
const seen = new Set();
const visit = (id) => {
  if (seen.has(id)) return;
  seen.add(id);
  const m = mods.get(id);
  if (!m) return;
  for (const d of m.deps) visit(idFor(d));
  order.push(m);
};
visit(entryId);
// modul lain yang mungkin belum terunjuk (jaga-jaga)
for (const id of mods.keys()) visit(id);

const chunks = [];
for (const m of order) {
  const exportList = m.named.join(', ');
  chunks.push(`/* ==== ${m.id} ==== */
__mods[${JSON.stringify(m.id)}] = (function () {
"use strict";
${m.code}
return { ${exportList} };
})();`);
}

const bundle = `(function () {
"use strict";
var __defProp = Object.prototype.hasOwnProperty;
var __mods = Object.create(null);
${chunks.join('\n\n')}
})();`;

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const tagRe = /<script\s+type="module"\s+src="[^"]*game\.js"\s*><\/script>/;
if (!tagRe.test(html)) throw new Error('Tag <script type="module" src="...game.js"> tidak ditemukan di index.html');
const outHtml = html.replace(tagRe, () => `<script>\n${bundle}\n</script>`);

fs.mkdirSync(path.dirname(path.join(ROOT, OUT)), { recursive: true });
fs.writeFileSync(path.join(ROOT, OUT), outHtml);
const kb = (Buffer.byteLength(outHtml) / 1024).toFixed(0);
console.log(`bundled ${mods.size} modul → ${OUT} (${kb} KB)`);
