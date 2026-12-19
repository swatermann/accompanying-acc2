import type { MathTask, MathWorksheet } from './types';

export function formatMathHtml(raw: unknown): string {
  if (!raw) return '';
  const escaped = String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return escaped.replace(/□/g, '<span class="klecks-box" aria-label="Lücke"></span>');
}

export function formatStepOptionHtml(rawText: string): string {
  let html = formatMathHtml(rawText);
  html = html.replace(/\s+(2\)|3\)|4\))/g, '<br><span class="inline-block mt-0.5">$1</span>');
  html = html.replace(/\s+&amp;\s+/g, '<br><span class="inline-block mt-0.5">');
  if (html.includes('<span class="inline-block mt-0.5">') && !html.endsWith('</span>')) {
    html += '</span>';
  }
  return html;
}

interface PdfPageSlice {
  pageNum: number;
  tasksA: MathTask[];
  tasksB: MathTask[];
  isFirst: boolean;
}

export function renderPdfPagesInto(
  wrapper: HTMLElement,
  badgeEl: HTMLElement | null,
  sheet: MathWorksheet,
  code: string
): void {
  const partA = sheet.partA || [];
  const partB = sheet.partB || [];
  wrapper.innerHTML = '';

  const firstPageA = partA.slice(0, 12);
  const extraA = partA.slice(12);
  const firstPageB = extraA.length === 0 ? partB.slice(0, 3) : [];
  const extraB = extraA.length === 0 ? partB.slice(3) : partB;

  const pages: PdfPageSlice[] = [
    { pageNum: 1, tasksA: firstPageA, tasksB: firstPageB, isFirst: true },
  ];

  if (extraA.length > 0 || extraB.length > 0) {
    pages.push({ pageNum: 2, tasksA: extraA, tasksB: extraB, isFirst: false });
  }

  const totalPages = pages.length;
  if (badgeEl) {
    badgeEl.textContent = `📄 [${code}] A4 Worksheet (${totalPages} ${totalPages > 1 ? 'Pages' : 'Page'})`;
  }

  pages.forEach((pg) => {
    const pageDiv = document.createElement('div');
    pageDiv.className =
      'a4-page bg-white rounded-2xl sm:rounded-none shadow-2xl p-4 sm:p-7 text-slate-900 flex flex-col justify-between space-y-2.5';

    const headerHtml = `
      <div class="flex flex-wrap items-end justify-between gap-2 border-b-2 border-slate-800 pb-1.5">
        <div class="min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="px-2 py-0.5 rounded bg-slate-900 text-white font-mono text-[10px] font-black tracking-wider">NO. ${code}</span>
            <span class="text-[10px] font-bold uppercase tracking-widest text-sky-700">
              Math Worksheet (DE + EN) · Target ${sheet.targetMinutes || 20} min · Page ${pg.pageNum}/${totalPages}
            </span>
          </div>
          <h1 class="font-kid font-extrabold text-sm sm:text-base text-slate-900 mt-0.5">${formatMathHtml(sheet.title)}</h1>
        </div>
        <div class="text-[11px] space-y-0.5 text-right font-semibold text-slate-700 shrink-0">
          <div>Name: ___________________</div>
          <div>Date: _________ Time: _____ min</div>
        </div>
      </div>
    `;

    const vocabHtml = pg.isFirst
      ? `
      <div class="bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5">
        <div class="text-[10px] font-extrabold text-slate-700 mb-0.5">🔑 Signalwörter (DE / EN):</div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5 text-[10px]">
          ${(sheet.signalWords || [])
            .map(
              (w) => `
            <div><strong class="text-slate-900">${formatMathHtml(w.de)}</strong> <span class="text-slate-600">(${formatMathHtml(w.en)})</span></div>
          `
            )
            .join('')}
        </div>
      </div>
    `
      : '';

    const gridHeightClass = pg.tasksB.length === 0 ? 'h-[125mm]' : 'h-[62mm]';
    const partAHtml =
      pg.tasksA.length > 0
        ? `
      <div class="pdf-block-avoid border border-slate-300 rounded-xl p-2.5 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-1 border-b border-slate-200 pb-1">
          <span class="text-xs font-extrabold text-slate-900">Teil A · Schriftlich &amp; Halbschriftlich (${pg.tasksA.length} Aufgaben)</span>
          <span class="text-[10px] text-slate-600">Write every intermediate step in the grid below!</span>
        </div>
        <div class="pdf-parta-grid text-[11px] font-mono font-bold text-slate-900">
          ${pg.tasksA
            .map((t) => {
              const rawLen = String(t.promptDe || '').length;
              const spanCls = rawLen > 42 ? 'span-full' : rawLen > 26 ? 'span-2' : '';
              return `<div class="pdf-parta-item ${spanCls}">${formatMathHtml(t.promptDe)}</div>`;
            })
            .join('')}
        </div>
        <div class="de-math-grid w-full ${gridHeightClass} rounded-lg p-1.5">
          <span class="text-[9px] text-slate-400 bg-white/85 px-1 rounded">Rechenkästchen (5 mm):</span>
        </div>
      </div>
    `
        : '';

    const partBHtml =
      pg.tasksB.length > 0
        ? `
      <div class="pdf-block-avoid border border-slate-300 rounded-xl p-2.5 space-y-2 flex-1 flex flex-col justify-between">
        <div class="flex flex-wrap items-center justify-between gap-1 border-b border-slate-200 pb-1">
          <span class="text-xs font-extrabold text-slate-900">Teil B · Word Problems / Sachaufgaben (${pg.tasksB.length})</span>
          <span class="text-[10px] text-slate-600">Circle numbers &amp; signal words! Write R (Rechnung) &amp; A (Antwort).</span>
        </div>
        <div class="space-y-2 flex-1 flex flex-col justify-around">
          ${pg.tasksB
            .map(
              (t) => `
            <div class="space-y-1">
              <div class="text-[11px] font-bold text-slate-900 leading-snug">${formatMathHtml(t.promptDe)}</div>
              <div class="text-[10px] text-slate-600 italic leading-snug">${formatMathHtml(t.promptEn || '')}</div>
              <div class="de-math-grid w-full h-[22mm] rounded-lg px-2 py-1 flex flex-col justify-between text-[9.5px] font-bold text-slate-600">
                <div>R (Calculation / Rechnung):</div>
                <div class="border-t border-dashed border-slate-400 pt-0.5">A (Answer / Antwort): ________________________________________________</div>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    `
        : '';

    const footerHtml = `
      <div class="pt-1 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500">
        <span>✓ Step-by-step work required before checking in App</span>
        <span>Parent Signature: ______________</span>
      </div>
    `;

    pageDiv.innerHTML = `
      <div class="space-y-2.5 flex-1 flex flex-col">
        ${headerHtml}
        ${vocabHtml}
        ${partAHtml}
        ${partBHtml}
      </div>
      ${footerHtml}
    `;
    wrapper.appendChild(pageDiv);
  });
}
