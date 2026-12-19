import type { BilingualText, CountdownItem, GrowthTheme, LangCode, ThemeStage } from './types';

export const DEFAULT_THRESHOLDS = [0, 25, 60, 110, 175, 255, 350, 460, 600];

export function t(obj: BilingualText | string | undefined, lang: LangCode): string {
  if (!obj) return '';
  if (typeof obj === 'string') return obj;
  return lang === 'de' ? obj.de || obj.zh : obj.zh || obj.de;
}

export function escapeHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getLocalDateStr(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function getWeekKey(date = new Date()): string {
  const tmp = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = tmp.getDay() || 7;
  tmp.setDate(tmp.getDate() + 4 - day);
  const yearStart = new Date(tmp.getFullYear(), 0, 1);
  const weekNo = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${tmp.getFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getMonthKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function getStageInfo(
  xp: number,
  theme: GrowthTheme,
  stageThresholds?: number[]
): { idx: number; stageNum: number; stageData: ThemeStage; curMin: number; nextMin: number | null } {
  const th = Array.isArray(stageThresholds) && stageThresholds.length >= 9 ? stageThresholds : DEFAULT_THRESHOLDS;
  let idx = 0;
  for (let i = 0; i < th.length; i++) {
    if (xp >= th[i]) idx = i;
  }
  const stageData = theme.stages[idx] || theme.stages[0];
  return {
    idx,
    stageNum: idx + 1,
    stageData,
    curMin: th[idx] || 0,
    nextMin: idx < th.length - 1 ? th[idx + 1] : null,
  };
}

export function resolveCountdownTarget(item: CountdownItem, nowTs = Date.now()): number {
  const target = Number(item.targetTs) || nowTs;
  const repeat = item.repeat || 'none';
  if (repeat === 'none' || target > nowTs) return target;
  const d = new Date(target);
  let guard = 0;
  while (d.getTime() <= nowTs && guard < 500) {
    guard++;
    if (repeat === 'daily') d.setDate(d.getDate() + 1);
    else if (repeat === 'weekly') d.setDate(d.getDate() + 7);
    else if (repeat === 'monthly') d.setMonth(d.getMonth() + 1);
    else if (repeat === 'yearly') d.setFullYear(d.getFullYear() + 1);
  }
  return d.getTime();
}

export function formatCountdownDiff(diffMs: number, lang: LangCode, doneMsg?: string): string {
  if (diffMs <= 0) {
    return doneMsg || (lang === 'de' ? '🎉 Heute!' : '🎉 就是今天！');
  }
  const totalSec = Math.floor(diffMs / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = String(Math.floor((totalSec % 86400) / 3600)).padStart(2, '0');
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const s = String(totalSec % 60).padStart(2, '0');
  return d > 0 ? `${d}${lang === 'de' ? 'T' : '天'} ${h}:${m}:${s}` : `${h}:${m}:${s}`;
}

export function encodeSaveCode(obj: unknown): string {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin);
}

export function decodeSaveCode<T = Record<string, unknown>>(code: string): T {
  const clean = code.trim();
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  const json = new TextDecoder().decode(bytes);
  return JSON.parse(json) as T;
}

export function toggleFullscreen(onFallback?: () => void): void {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {
      onFallback?.();
    });
  } else {
    void document.exitFullscreen?.();
  }
}

export function spawnStageParticles(
  wrapperEl: HTMLElement | null,
  emojis: string[],
  count = 8,
  ringColor = 'rgba(251,191,36,0.6)'
): void {
  if (!wrapperEl) return;
  wrapperEl.classList.remove('stage-tap-wobble');
  void wrapperEl.offsetWidth;
  wrapperEl.classList.add('stage-tap-wobble');

  const ring = document.createElement('div');
  ring.className = 'tap-shockwave';
  ring.style.border = `3px solid ${ringColor}`;
  wrapperEl.appendChild(ring);
  setTimeout(() => ring.remove(), 720);

  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    p.className = 'tap-particle text-lg sm:text-xl';
    p.textContent = emojis[i % emojis.length];
    const angle = (Math.PI * 2 * i) / count + (Math.random() * 0.4 - 0.2);
    const dist = 65 + Math.random() * 55;
    p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    p.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
    wrapperEl.appendChild(p);
    setTimeout(() => p.remove(), 820);
  }
}

export function registerServiceWorker(): void {
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && window.location.protocol === 'https:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // non-fatal
      });
    });
  }
}
