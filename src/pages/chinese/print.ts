import { escapeHtml } from '@core/index';
import type { CharStrokeData, HanziActiveBatch } from './data';

const COLS_PER_ROW = 11;
const CELL_SIZE_PX = 58;

export function buildPrintSheetHtml(
  activeBatch: HanziActiveBatch,
  todayIso: string,
  strokeMap: Record<string, CharStrokeData | null>
): string {
  const blocksHtml = activeBatch.chars
    .map((item, idx) => {
      const strokes = strokeMap[item.char]?.strokes || [];

      const stepStripHtml =
        strokes.length > 0
          ? `<div class="mizige-strip">${strokes
              .map((_, sIdx) => {
                const paths = strokes
                  .slice(0, sIdx + 1)
                  .map(
                    (d, pIdx) =>
                      `<path d="${d}" fill="${pIdx === sIdx ? '#E11D48' : '#1C1917'}"></path>`
                  )
                  .join('');
                return `<div class="mizige-strip-cell mizige-bg" style="width:24px;height:24px;"><svg width="20" height="20" viewBox="0 0 1024 1024"><g transform="scale(1,-1) translate(0,-900)">${paths}</g></svg></div>`;
              })
              .join('')}</div>`
          : '';

      const ghostSvg =
        strokes.length > 0
          ? `<svg width="48" height="48" viewBox="0 0 1024 1024"><g transform="scale(1,-1) translate(0,-900)">${strokes
              .map((d) => `<path d="${d}" fill="#CBD5E1"></path>`)
              .join('')}</g></svg>`
          : `<span style="font-size:36px;color:#CBD5E1;font-weight:700;">${escapeHtml(item.char)}</span>`;

      let stripCells = '';
      for (let col = 0; col < COLS_PER_ROW; col++) {
        stripCells += `<div class="mizige-strip-cell mizige-bg" style="width:${CELL_SIZE_PX}px;height:${CELL_SIZE_PX}px;">${col < 2 ? ghostSvg : ''}</div>`;
      }

      return `
        <div class="print-char-block border border-stone-300 rounded-lg px-2.5 py-1.5 mb-1.5 bg-white">
          <div class="flex items-center justify-between gap-2 mb-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-xs font-black text-rose-600">${escapeHtml(item.pinyin)}</span>
              <span class="text-xs font-extrabold text-stone-800">${escapeHtml(item.words || '')}</span>
              <span class="text-[10px] text-stone-500">(${escapeHtml(item.radical || '独体')} · ${strokes.length || '?'}画)</span>
            </div>
            <div class="flex items-center gap-1.5">
              ${stepStripHtml}
              <span class="text-[10px] font-bold text-stone-400">#${idx + 1}</span>
            </div>
          </div>
          <div class="mizige-strip">${stripCells}</div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="w-full text-stone-900">
      <div class="flex items-center justify-between border-b-2 border-stone-800 pb-1.5 mb-2">
        <div>
          <div class="flex items-center gap-2">
            <span class="px-2 py-0.5 rounded bg-stone-900 text-white text-[11px] font-black">NO. ${escapeHtml(activeBatch.batchCode)}</span>
            <span class="text-[10px] font-extrabold text-rose-600 uppercase">CHINESISCH-INSEL · MI-ZI-GE</span>
          </div>
          <h1 class="text-sm font-black text-stone-900 mt-0.5">${escapeHtml(activeBatch.title)} · [${escapeHtml(todayIso)}]</h1>
        </div>
        <div class="text-right text-[11px] font-bold text-stone-600">
          <div>Name / 姓名: ______________</div>
          <div>Datum / 日期: ______________</div>
        </div>
      </div>

      <div class="bg-stone-50 border border-stone-300 rounded-md px-2.5 py-1 mb-2 text-[11px] leading-snug">
        <span class="font-black text-teal-800">📖 Lesetext：</span>${escapeHtml(activeBatch.story)}
      </div>

      ${blocksHtml}

      <div class="flex items-center justify-between text-[10px] text-stone-500 pt-1">
        <span>Rot = neuer Strich / 红色为新增笔画 · 编号 ${escapeHtml(activeBatch.batchCode)}</span>
        <span>Unterschrift / 签字: ______________</span>
      </div>
    </div>
  `;
}
