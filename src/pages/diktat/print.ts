import { escapeHtml } from '@core/index';
import type { HandwritingStyle, LineaturMode, TraceMode } from './types';

export const DEFAULT_PAGE_TITLE = 'WortMeister · Deutsch Rechtschreibung & Diktat';

export const HANDWRITING_FONT_LABELS: Record<HandwritingStyle, string> = {
  cursiveDE: '1. Schreibschrift (SAS/VA)',
  grund: '2. Grundschrift',
  druck: '3. Druckschrift',
};

export function wrapTextToLines(sentences: string[], maxCharsPerLine = 48): string[] {
  const fullText = sentences.join(' ').replace(/\s+/g, ' ').trim();
  if (!fullText) return [];
  const words = fullText.split(' ');
  const lines: string[] = [];
  let currentLine = '';

  words.forEach((w) => {
    if (!currentLine) {
      currentLine = w;
    } else if (currentLine.length + 1 + w.length <= maxCharsPerLine) {
      currentLine += ' ' + w;
    } else {
      lines.push(currentLine);
      currentLine = w;
    }
  });
  if (currentLine) lines.push(currentLine);
  return lines;
}

export function buildLineaturRowHtml(
  lineaturMode: LineaturMode,
  textContent = '',
  fontClass = '',
  colorClass = ''
): string {
  const linClass = lineaturMode === '4' ? 'de-lineatur-box lineatur-4' : 'de-lineatur-box';
  const innerText = textContent
    ? `<div class="de-lineatur-text ${fontClass} ${colorClass} select-none">${escapeHtml(textContent)}</div>`
    : '';
  return `
    <div class="${linClass}">
      <div class="l-mid-band"></div>
      ${innerText}
    </div>
  `;
}

export function getHandwritingClasses(
  handwritingStyle: HandwritingStyle,
  traceMode: TraceMode,
  isPdf = false
): { fontClass: string; colorClass: string } {
  let fontClass = 'font-sas-va';
  let sizeClass = isPdf ? 'text-[26px]' : 'text-[21px]';
  if (handwritingStyle === 'grund') {
    fontClass = 'font-grund-de';
    sizeClass = isPdf ? 'text-[25px]' : 'text-[20px]';
  } else if (handwritingStyle === 'druck') {
    fontClass = 'font-druck-de';
    sizeClass = isPdf ? 'text-[22px]' : 'text-[18px]';
  }
  const colorClass = traceMode === 'trace' ? 'text-slate-400' : 'text-slate-800';
  return { fontClass: `${fontClass} ${sizeClass}`, colorClass };
}

export function sanitizeFileTitle(rawTitle: string): string {
  return String(rawTitle || 'Diktat')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}
