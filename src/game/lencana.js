/**
 * lencana.js — panel pencapaian (gelombang C, gimmick 12).
 *
 * Daftar lencananya ada di `data.js` (`LENCANA.items`), pemeriksaannya di
 * `state.checkAchievements()`. Panel ini hanya menampilkan: yang sudah didapat
 * berwarna, yang belum abu-abu beserta petunjuk singkat cara meraihnya.
 *
 * Lencana tidak pernah dicabut — sekali masuk `flags.lencana`, ia tinggal di
 * sana walau kondisi pemain kemudian mundur (mis. tabungan habis lagi).
 */
import { LENCANA } from './data.js';
import { CAREER } from './data.js';

/**
 * @param {import('./game.js').Game} game
 */
export function openLencana(game) {
  const state = game.state;
  const ui = game.ui;
  const list = state.lencanaList();
  const got = list.filter((x) => x.got).length;
  const pct = Math.round((got / Math.max(1, list.length)) * 100);

  const card = (it) => `
    <div class="lencana-card${it.got ? ' got' : ''}">
      <span class="lencana-icon">${it.got ? it.icon : '🔒'}</span>
      <span class="lencana-name">${it.name}</span>
      <span class="lencana-desc">${it.got ? it.desc : it.hint}</span>
    </div>`;

  const body = ui.panel(`Lencana · ${got}/${list.length}`, `
    <div class="panel-money">${got} dari ${list.length} lencana · ${pct}%</div>
    <div class="lencana-bar"><span style="width:${pct}%"></span></div>
    <div class="lencana-grid">${list.map(card).join('')}</div>
    <div class="panel-foot">
      <span class="dim">Lencana diperiksa tiap pergantian hari dan setiap kali sesuatu
        penting terjadi. Jabatan sekarang: <b>${CAREER[state.career.level].title}</b>
        · ${state.career.shiftsWorked} shift · ${state.counts ? state.counts.fish : 0} ikan
        · ${state.counts ? state.counts.worship : 0} ibadah.</span>
    </div>`);

  game.pause(true);
  return body;
}

/** Jumlah lencana untuk menu. */
export function lencanaSummary(state) {
  const got = (state.flags.lencana || []).length;
  return { got, total: LENCANA.items.length };
}
