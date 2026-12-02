/**
 * album.js — album foto (gelombang C, gimmick 6).
 *
 * Dua sumber foto:
 *   1. **Foto wajib** — diambil sendiri oleh game saat momen besar terjadi
 *      (kencan pertama, jadian, lamaran, pernikahan, anak pertama, ulang
 *      tahun, rumah baru, promosi, epilog). `paintShot()` melukis ulang latar
 *      adegan yang sama ke kanvas 480 px, lalu `toDataURL` menyimpannya
 *      sebagai JPEG kecil di `state.flags.album`.
 *   2. **Foto manual** — tombol 📷 di setiap layar adegan (`sceneShell.js`)
 *      memotret latar yang sedang tampil, masuk `state.flags.shots`.
 *
 * Kanvas bisa tidak ada (jsdom, peramban tanpa Canvas 2D): semua fungsi di
 * sini gagal dengan tenang dan mengembalikan `null`, tidak melempar.
 */
import { ALBUM, CANDIDATES, DATE_LOOKS } from './data.js';
import {
  paintDateScene, paintLamaranScene, paintWeddingScene, paintBirthdayScene,
  paintHomeScene, paintDeskScene, paintEndingScene,
} from './sceneShell.js';

/**
 * Lukis satu adegan ke kanvas kecil lalu jadikan data URL.
 * @param {(ctx:CanvasRenderingContext2D, opts:object)=>void} painter
 * @param {object} opts opsi pelukis (`hour`, `look`, …)
 * @param {number} [w] lebar foto
 * @returns {string|null} `data:image/jpeg;base64,…` atau `null`
 */
export function paintShot(painter, opts = {}, w = ALBUM.shotW) {
  if (typeof painter !== 'function') return null;
  if (typeof document === 'undefined' || !document.createElement) return null;
  let cv = null;
  let ctx = null;
  try {
    cv = document.createElement('canvas');
    if (!cv) return null;
    cv.width = Math.max(1, Math.round(w));
    cv.height = Math.max(1, Math.round(w * 0.5625));
    ctx = cv.getContext ? cv.getContext('2d') : null;
  } catch (e) {
    return null;
  }
  if (!ctx) return null;
  try {
    painter(ctx, { ...opts, w: cv.width, h: cv.height, t: 0.9 });
    const url = cv.toDataURL('image/jpeg', ALBUM.shotQuality);
    return typeof url === 'string' && url.indexOf('data:image') === 0 ? url : null;
  } catch (e) {
    return null;
  }
}

/** Penampilan pasangan/pacar untuk pelukis (atau `null`). */
export function partnerLook(state) {
  const id = state.flags.partner || state.flags.couple;
  const c = CANDIDATES.find((x) => x.id === id);
  return c ? (DATE_LOOKS[c.look] || null) : null;
}

const lookId = (state) => {
  const id = state.flags.partner || state.flags.couple;
  const c = CANDIDATES.find((x) => x.id === id);
  return c ? c.look : 'x';
};

/**
 * Resep tiap foto wajib: pelukis + opsi + keterangan.
 * Kuncinya sama dengan `ALBUM.moments[].id`.
 */
export const MOMENT_RECIPES = {
  kencan: {
    painter: paintDateScene,
    opts: (state) => ({ place: 'alun', hour: 16.9, look: partnerLook(state) }),
    place: 'Alun-alun Saranjana',
  },
  jadian: {
    painter: paintDateScene,
    opts: (state) => ({ place: 'taman', hour: 17.6, look: partnerLook(state) }),
    place: 'Taman kota',
  },
  lamaran: {
    painter: paintLamaranScene,
    opts: (state) => ({ place: state.flags.lamarPlace || 'taman', hour: 17.2, look: partnerLook(state) }),
    place: 'Tempat lamaran',
  },
  nikah: {
    painter: paintWeddingScene,
    opts: (state) => ({ tier: state.flags.weddingTier || 'sedang', look: partnerLook(state), lookId: lookId(state), hour: 9.6 }),
    place: 'Pendopo Saranjana',
  },
  anak: {
    painter: paintHomeScene,
    opts: (state) => ({
      tier: state.flags.home, look: partnerLook(state), lookId: lookId(state), hour: 18.4,
      harmony: state.flags.harmony ?? 80,
      kids: [{ id: 'bayi' }],
    }),
    place: 'Ruang tamu',
  },
  ulangtahun: {
    painter: paintBirthdayScene,
    opts: (state) => ({ tier: 'anak', candles: 4, hour: 19.2, look: partnerLook(state) }),
    place: 'Rumah · meja makan',
  },
  rumah: {
    painter: paintHomeScene,
    opts: (state) => ({
      tier: state.flags.home === 'rumah' ? 'rumah' : state.flags.home,
      look: partnerLook(state), lookId: lookId(state), hour: 19.4,
      harmony: state.flags.harmony ?? 80, kids: state.childAges ? state.childAges() : [],
    }),
    place: 'Rumah baru',
  },
  promosi: {
    painter: paintDeskScene,
    opts: () => ({ hour: 16.6 }),
    place: 'Kantor · meja kerja',
  },
  epilog: {
    painter: paintEndingScene,
    opts: () => ({ hour: 17.4 }),
    place: 'Atap kos lama',
  },
};

/**
 * Ambil satu foto wajib (sekali saja). Tidak melakukan apa pun kalau foto itu
 * sudah ada atau kanvas tidak tersedia.
 * @param {import('./game.js').Game} game
 * @param {keyof typeof MOMENT_RECIPES} id
 * @returns {object|null} entri foto
 */
export function takeMoment(game, id) {
  const state = game.state;
  const recipe = MOMENT_RECIPES[id];
  const meta = ALBUM.moments.find((m) => m.id === id);
  if (!recipe || !meta) return null;
  if (state.hasPhoto(id)) return null;
  const data = paintShot(recipe.painter, recipe.opts(state));
  if (!data) return null;
  return state.addPhoto({
    id, name: meta.name, icon: meta.icon, day: state.day,
    place: recipe.place, data,
  });
}

/**
 * Periksa semua momen dan potret yang sudah layak.
 * Dipanggil tiap pergantian hari dan setelah adegan besar.
 * @returns {object[]} foto yang baru diambil
 */
export function autoMoments(game) {
  const st = game.state;
  const out = [];
  const take = (id) => {
    const p = takeMoment(game, id);
    if (p) out.push(p);
  };
  const dates = Object.values(st.relationships || {}).reduce((n, r) => n + (r.dates || 0), 0);
  if (dates > 0) take('kencan');
  if (st.flags.couple) take('jadian');
  if (st.flags.engaged) take('lamaran');
  if (st.flags.married) take('nikah');
  if ((st.flags.childBorn || []).length >= 1) take('anak');
  if ((st.counts && st.counts.cheer >= 1)) take('ulangtahun');
  if (st.flags.home === 'rumah') take('rumah');
  if (st.career.level >= 1) take('promosi');
  if (st.flags.endingSeen) take('epilog');
  if (out.length) game.ui.toast(`${out.length} foto baru di album 📷`, 'ok');
  return out;
}

/* ------------------------------------------------------------------ */
/*  Panel album                                                        */
/* ------------------------------------------------------------------ */

const dayText = (d) => `Hari ${d}`;

/**
 * Buka panel album: deretan foto wajib (yang belum ada ditandai kunci) lalu
 * foto manual dari tombol 📷.
 * @param {import('./game.js').Game} game
 */
export function openAlbum(game) {
  const state = game.state;
  const ui = game.ui;
  const album = state.flags.album || [];
  const shots = state.flags.shots || [];
  const got = ALBUM.moments.filter((m) => album.some((p) => p.id === m.id));
  const find = (id) => album.find((p) => p.id === id) || null;

  const slotHtml = ALBUM.moments.map((m) => {
    const p = find(m.id);
    if (p) {
      return `
        <button class="album-slot" data-photo="${p.id}" type="button">
          <img src="${p.data}" alt="${p.name}" loading="lazy">
          <span class="album-cap">${m.icon} ${m.name}</span>
          <span class="album-sub">${dayText(p.day)} · ${p.place}</span>
        </button>`;
    }
    return `
      <div class="album-slot locked">
        <span class="album-lock">🔒</span>
        <span class="album-cap">${m.icon} ${m.name}</span>
        <span class="album-sub">belum terjadi</span>
      </div>`;
  }).join('');

  const shotHtml = shots.length
    ? shots.map((p, i) => `
      <button class="album-slot shot" data-shot="${i}" type="button">
        <img src="${p.data}" alt="${p.title}" loading="lazy">
        <span class="album-cap">📷 ${p.title}</span>
        <span class="album-sub">${dayText(p.day)}${p.place ? ` · ${p.place}` : ''}</span>
      </button>`).join('')
    : '<div class="album-empty">Belum ada jepretan manual. Tekan tombol 📷 di pojok kanan atas adegan mana pun.</div>';

  const body = ui.panel('Album Foto', `
    <div class="panel-money">${got.length}/${ALBUM.moments.length} momen terpotret
      · ${shots.length}/${ALBUM.maxShots} jepretan manual</div>
    <div class="album-head">Momen wajib</div>
    <div class="album-grid">${slotHtml}</div>
    <div class="album-head">Jepretan sendiri</div>
    <div class="album-grid">${shotHtml}</div>
    <div class="panel-foot">
      <span class="dim">Foto disimpan sebagai JPEG 480 px di simpanan permainan
        (${state.flags.album && state.flags.album.length ? 'ukuran kecil, aman' : 'belum ada isi'}).
        Tekan 📷 di layar adegan untuk memotret latar yang sedang tampil.</span>
    </div>`);

  const openBig = (photo) => {
    if (!photo) return;
    body.innerHTML = `
      <button class="btn small" id="album-back" type="button">← Kembali ke album</button>
      <div class="album-big">
        <img src="${photo.data}" alt="${photo.name || photo.title}">
        <div class="album-big-title">${photo.icon || '📷'} ${photo.name || photo.title}</div>
        <div class="dim">${dayText(photo.day)}${photo.place ? ` · ${photo.place}` : ''}</div>
      </div>`;
    const back = body.querySelector('#album-back');
    if (back) back.onclick = () => openAlbum(game);
  };

  body.querySelectorAll('[data-photo]').forEach((b) => {
    b.onclick = () => openBig(album.find((p) => p.id === b.dataset.photo));
  });
  body.querySelectorAll('[data-shot]').forEach((b) => {
    b.onclick = () => openBig(shots[Number(b.dataset.shot)]);
  });

  game.pause(true);
  return body;
}

/** Ringkasan kecil untuk menu/telepon: berapa foto & berapa momen. */
export function albumSummary(state) {
  const album = state.flags.album || [];
  const shots = state.flags.shots || [];
  return {
    moments: album.length,
    total: ALBUM.moments.length,
    shots: shots.length,
    hint: album.length
      ? `${album.length} momen · ${shots.length} jepretan`
      : 'Belum ada foto',
  };
}
