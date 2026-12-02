/**
 * harian.js — buku harian (gelombang C, gimmick 1).
 *
 * Buku ini menulis dirinya sendiri: setiap kali hari berganti,
 * `state.closeDiaryPage()` merangkum catatan jurnal hari itu (biaya hidup,
 * gaji, kencan, lamaran, anak lahir, …) jadi satu halaman. Pemain tidak wajib
 * mengisi apa pun — tapi bisa menambah satu kalimat tangan per hari.
 *
 * Halaman disimpan di `state.flags.diary` (maks `DIARY.maxDays`), bukan
 * dibaca ulang dari `state.notes` yang cuma menyimpan 40 catatan terakhir.
 *
 * Panelnya dua kolom: daftar halaman di kiri, halaman terpilih di kanan
 * dengan ilustrasi kanvas (`paintDiaryScene`) yang langitnya mengikuti cuaca
 * hari itu.
 */
import { DIARY, CAREER } from './data.js';
import { paintDiaryScene } from './sceneShell.js';

const dayText = (d) => `Hari ${d}`;
const rupiah = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`;

/** Ringkasan satu baris untuk daftar halaman. */
function summaryLine(page) {
  if (page.note) return page.note;
  if (page.lines && page.lines.length) return page.lines[0];
  return 'Hari biasa: kerja, makan, tidur.';
}

/**
 * Buka panel "Harian".
 * @param {import('./game.js').Game} game
 */
export function openHarian(game) {
  const state = game.state;
  const ui = game.ui;
  const pages = (state.flags.diary || []).slice().sort((a, b) => b.day - a.day);
  const today = state.diaryPage(state.day);
  const first = pages[0] || today || null;

  const listHtml = pages.length
    ? pages.map((p) => `
        <button class="diary-row${first && p.day === first.day ? ' on' : ''}" data-day="${p.day}" type="button">
          <span class="diary-row-top"><b>${dayText(p.day)}</b>
            <span class="diary-wx" title="${p.weatherName || ''}">${p.weatherIcon || '☀️'}</span></span>
          <span class="diary-row-line">${summaryLine(p)}</span>
        </button>`).join('')
    : `<div class="diary-empty">${DIARY.empty}</div>`;

  const body = ui.panel('Buku Harian', `
    <div class="panel-money">${pages.length} halaman tertulis
      · maks ${DIARY.maxDays} · ${today ? 'hari ini sudah dibuka' : 'hari ini belum ditutup'}</div>
    <div class="diary-wrap">
      <div class="diary-list">${listHtml}</div>
      <div class="diary-page" data-page></div>
    </div>
    <div class="panel-foot"><span class="dim">${DIARY.hint}</span></div>`);

  const pageEl = body.querySelector('[data-page]');

  const render = (page) => {
    if (!pageEl) return;
    if (!page) {
      pageEl.innerHTML = `<div class="diary-empty">${DIARY.empty}</div>`;
      return;
    }
    const career = CAREER[page.level] || CAREER[0];
    const lines = (page.lines || []).map((t) => `<li>${t}</li>`).join('');
    const kids = page.kids ? ` · ${page.kids} anak` : '';
    pageEl.innerHTML = `
      <div class="diary-head">
        <div>
          <div class="diary-title">${dayText(page.day)}${page.open ? ' · hari ini' : ''}</div>
          <div class="diary-meta">${page.weatherIcon || '☀️'} ${page.weatherName || 'Cerah'}
            · ${career.title}${page.harmony ? ` · kerukunan ${page.harmony}` : ''}${kids}</div>
        </div>
        <div class="diary-chips">
          <span class="diary-chip">${rupiah(page.money)}</span>
          <span class="diary-chip">mood ${page.mood}</span>
          <span class="diary-chip">reputasi ${page.reputation}</span>
        </div>
      </div>
      <div class="diary-canvas-wrap"><canvas class="diary-canvas" data-canvas></canvas></div>
      ${page.note ? `<div class="diary-note">“${page.note}”<span class="dim"> — tulisan tanganmu</span></div>` : ''}
      <ul class="diary-lines">${lines || '<li class="dim">Tidak ada yang tercatat. Kadang hari memang begitu.</li>'}</ul>
      ${page.open ? `
        <div class="diary-write">
          <input class="diary-input" data-input maxlength="${DIARY.maxWrite}"
                 placeholder="${DIARY.placeholders[page.day % DIARY.placeholders.length]}">
          <button class="btn primary" data-save type="button">Simpan kalimat</button>
        </div>` : `<div class="dim diary-closed">Halaman ini sudah ditutup. Yang lewat tidak bisa ditambah.</div>`}`;

    // ilustrasi: langit mengikuti cuaca hari itu
    const cv = pageEl.querySelector('[data-canvas]');
    const ctx = cv && cv.getContext ? cv.getContext('2d') : null;
    if (!ctx) {
      const wrap = pageEl.querySelector('.diary-canvas-wrap');
      if (wrap) wrap.classList.add('no-canvas');
      return;
    }
    const w = Math.max(260, Math.min(520, cv.parentElement ? cv.parentElement.clientWidth || 380 : 380));
    const h = Math.round(w * 0.56);
    const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    cv.style.width = `${w}px`;
    cv.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    try {
      paintDiaryScene(ctx, { w, h, weather: page.weather || 'cerah', hour: page.hour ?? 10 });
    } catch (e) { /* gambar gagal, halaman tetap terbaca */ }

    const input = pageEl.querySelector('[data-input]');
    const save = pageEl.querySelector('[data-save]');
    if (save) {
      const commit = () => {
        const r = state.writeDiary(input ? input.value : '');
        ui.toast(r.ok ? 'Kalimat tersimpan di halaman hari ini.' : r.msg, r.ok ? 'ok' : 'bad');
        if (r.ok) openHarian(game);
      };
      save.onclick = commit;
      if (input) input.onkeydown = (e) => { if (e.key === 'Enter') commit(); };
    }
  };

  body.querySelectorAll('[data-day]').forEach((b) => {
    b.onclick = () => {
      body.querySelectorAll('[data-day]').forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
      render(pages.find((p) => p.day === Number(b.dataset.day)));
    };
  });

  render(first);
  game.pause(true);
  return body;
}

/** Ringkasan untuk menu/telepon. */
export function diarySummary(state) {
  const pages = state.flags.diary || [];
  const today = state.diaryPage(state.day);
  return {
    pages: pages.length,
    today,
    hint: today ? `Hari ${state.day} · halaman dibuka` : `${pages.length} halaman`,
  };
}

export { dayText };
