import '@styles/app.css';
import '@styles/math.css';
import {
  GrowthCore,
  extractJsonFromAiOutput,
  readClipboardText,
  registerServiceWorker,
} from '@core/index';
import { DEFAULT_SHEETS, cloneDefaultSheets } from './defaultSheets';
import { I18N, isValidUiLang, type I18nKey } from './i18n';
import { formatMathHtml, formatStepOptionHtml, renderPdfPagesInto } from './print';
import type {
  AdaptiveAnalysis,
  BannerTone,
  EyeMode,
  FlatMathTask,
  MathCloudModuleData,
  MathLeaderboardRow,
  MathLocalStorageData,
  MathSessionLog,
  MathSummary,
  MathTask,
  MathWorksheet,
  ParsedWorksheetInput,
  RankDimension,
  SaveNextAction,
  SessionTaskDetail,
  SoundEffectType,
  StampedEntry,
  StepOption,
  UiLang,
} from './types';

registerServiceWorker();

const LOCAL_STORAGE_KEY = 'accompanying_math_adaptive_v3';
const ROOM_GUARD_KEY = 'accompanying_math_room_guard';
const DEFAULT_DOC_TITLE = '数学探险岛 · 三语专注计时与自适应A4训练单';

let sheetsData: MathWorksheet[] = [];
let hiddenDefaultSheetCodes: string[] = [];
let currentSheetIdx = 0;
let flatTasksList: FlatMathTask[] = [];
let currentTaskIdx = 0;
let stampedMap: Record<string, StampedEntry> = {};
let taskMistakesMap: Record<string, number> = {};
let selectedStepMap: Record<string, number> = {};
let sessionLogs: MathSessionLog[] = [];
let bestCompScore = 0;
let leaderboardOptIn = false;
let rankDimension: RankDimension = 'stars';
let cloudLeaderboard: MathLeaderboardRow[] = [];
let childName = 'Ich / 我';
let eyeMode: EyeMode = 'sepia';
let soundEnabled = true;
let vocabExpanded = false;
let uiLang: UiLang = 'de';

let focusTimerInterval: ReturnType<typeof setInterval> | null = null;
let focusStartTimestamp = 0;
let lockedElapsedSeconds = 0;
let selectedStepIndex = -1;

let audioCtx: AudioContext | null = null;
let currentGermanAudio: HTMLAudioElement | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

function byId<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

function setText(id: string, text: string): void {
  const el = byId(id);
  if (el) el.textContent = text;
}

function t(key: I18nKey): string {
  const dict = I18N[uiLang] || I18N.de;
  return dict[key] || I18N.de[key] || key;
}

function generateNextDateSheetCode(prefix = 'MA'): string {
  const d = new Date();
  const datePart = `${String(d.getFullYear()).slice(-2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const dayPrefix = `${prefix}-${datePart}-`;
  let maxSeq = 0;

  sheetsData.forEach((s) => {
    if (s && typeof s.sheetCode === 'string' && s.sheetCode.startsWith(dayPrefix)) {
      const seqNum = parseInt(s.sheetCode.slice(dayPrefix.length), 10);
      if (!Number.isNaN(seqNum) && seqNum > maxSeq) maxSeq = seqNum;
    }
  });
  sessionLogs.forEach((lg) => {
    const match = String(lg.title || '').match(new RegExp(`\\[${dayPrefix}(\\d+)\\]`));
    if (match) {
      const seqNum = parseInt(match[1], 10);
      if (!Number.isNaN(seqNum) && seqNum > maxSeq) maxSeq = seqNum;
    }
  });
  const counterKey = `accompanying_seq_${dayPrefix}`;
  const storedMax = parseInt(localStorage.getItem(counterKey) || '0', 10);
  if (!Number.isNaN(storedMax) && storedMax > maxSeq) maxSeq = storedMax;

  const nextSeq = maxSeq + 1;
  localStorage.setItem(counterKey, String(nextSeq));
  return `${dayPrefix}${String(nextSeq).padStart(2, '0')}`;
}

function loadLocalData(): MathLocalStorageData | null {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as MathLocalStorageData) : null;
  } catch {
    return null;
  }
}

function saveLocalData(): void {
  try {
    const payload: MathLocalStorageData = {
      sheetsData,
      customSheets: sheetsData.filter((s) => s.isCustom).slice(0, 40),
      hiddenDefaultSheetCodes: Array.from(new Set(hiddenDefaultSheetCodes)),
      sessionLogs: sessionLogs.slice(0, 60),
      bestCompScore,
      leaderboardOptIn,
      eyeMode,
      soundEnabled,
      uiLang,
      updatedAt: Date.now(),
    };
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

function calcMathSessionScore(
  passedCount: number,
  totalCount: number,
  accuracy: number,
  elapsedSec: number,
  targetMin = 20
): number {
  if (passedCount <= 0) return 0;
  const completionRatio = passedCount / Math.max(1, totalCount);
  const accFactor = Math.max(0.5, accuracy / 100);
  const targetSec = (targetMin || 20) * 60;
  const paceBonus =
    elapsedSec > 30 ? Math.max(0.85, Math.min(1.35, targetSec / elapsedSec)) : 1.0;
  return Math.round(passedCount * 8 * completionRatio * accFactor * paceBonus);
}

async function syncWithGrowthCore(): Promise<void> {
  const creds = GrowthCore.getCredentials();
  const guardRoom = localStorage.getItem(ROOM_GUARD_KEY);
  if (creds.room && guardRoom !== creds.room) {
    localStorage.removeItem(LOCAL_STORAGE_KEY);
    sheetsData = [];
    hiddenDefaultSheetCodes = [];
    sessionLogs = [];
    localStorage.setItem(ROOM_GUARD_KEY, creds.room);
  }

  const saved = loadLocalData();
  if (saved) {
    if (Array.isArray(saved.sheetsData) && saved.sheetsData.length > 0) {
      sheetsData = saved.sheetsData;
    }
    if (Array.isArray(saved.hiddenDefaultSheetCodes)) {
      hiddenDefaultSheetCodes = saved.hiddenDefaultSheetCodes;
    }
    if (Array.isArray(saved.sessionLogs)) {
      sessionLogs = saved.sessionLogs;
    }
    if (Number(saved.bestCompScore) > 0) {
      bestCompScore = Number(saved.bestCompScore);
    }
    if (typeof saved.leaderboardOptIn === 'boolean') {
      leaderboardOptIn = saved.leaderboardOptIn;
    }
    if (saved.eyeMode === 'sepia' || saved.eyeMode === 'dark' || saved.eyeMode === 'light') {
      eyeMode = saved.eyeMode;
    }
    if (typeof saved.soundEnabled === 'boolean') {
      soundEnabled = saved.soundEnabled;
    }
    if (isValidUiLang(saved.uiLang)) {
      uiLang = saved.uiLang;
    }
  }

  const visibleDefaultsInit = cloneDefaultSheets(hiddenDefaultSheetCodes);
  if (sheetsData.length === 0) {
    sheetsData =
      visibleDefaultsInit.length > 0 ? visibleDefaultsInit : cloneDefaultSheets([]);
  }

  const badge = byId('sync-room-badge');
  if (creds.room && badge) {
    badge.textContent = creds.room;
    badge.classList.remove('hidden');
  }

  const mainState = await GrowthCore.pullMainState();
  if (mainState) {
    if (mainState.childName) childName = mainState.childName;
    if (!saved?.uiLang && isValidUiLang(mainState.lang)) {
      uiLang = mainState.lang;
    }
  }

  const cloudMod = await GrowthCore.loadModuleData<MathCloudModuleData | null>('math', null);
  if (cloudMod) {
    if (typeof cloudMod.leaderboardOptIn === 'boolean') {
      leaderboardOptIn = cloudMod.leaderboardOptIn;
    }
    if (Number(cloudMod.bestCompScore) > 0) {
      bestCompScore = Math.max(bestCompScore, Number(cloudMod.bestCompScore));
    }
    if (Array.isArray(cloudMod.hiddenDefaultSheetCodes)) {
      hiddenDefaultSheetCodes = Array.from(
        new Set([...hiddenDefaultSheetCodes, ...cloudMod.hiddenDefaultSheetCodes])
      );
    }
    const visibleDefaults = cloneDefaultSheets(hiddenDefaultSheetCodes);

    if (Array.isArray(cloudMod.customSheets)) {
      const map = new Map<string, MathWorksheet>();
      cloudMod.customSheets.forEach((s) => {
        if (s && s.title) {
          const key = s.sheetCode || s.id || s.title;
          map.set(key, { ...s, isCustom: true });
        }
      });
      sheetsData
        .filter((s) => s.isCustom)
        .forEach((s) => {
          if (s && s.title) {
            const key = s.sheetCode || s.id || s.title;
            if (!map.has(key)) map.set(key, s);
          }
        });
      sheetsData = [...Array.from(map.values()), ...visibleDefaults];
    }

    if (sheetsData.length === 0) {
      hiddenDefaultSheetCodes = [];
      sheetsData = cloneDefaultSheets([]);
    }

    if (Array.isArray(cloudMod.sessionLogs)) {
      const logMap = new Map<string, MathSessionLog>();
      [...cloudMod.sessionLogs, ...sessionLogs].forEach((lg) => {
        if (lg && lg.id) logMap.set(lg.id, lg);
      });
      sessionLogs = Array.from(logMap.values())
        .sort((a, b) => b.ts - a.ts)
        .slice(0, 60);
    }
  }
  saveLocalData();
}

function getMyMathSummary(): MathSummary {
  const totalStars = sessionLogs.reduce(
    (sum, lg) => sum + (Number(lg.parentStars ?? lg.stars) || 0),
    0
  );
  const totalPassedTasks = sessionLogs.reduce(
    (sum, lg) => sum + (Number(lg.passedCount) || 0),
    0
  );
  const timedSecs = sessionLogs
    .filter((lg) => Number(lg.elapsedSec) > 30)
    .map((lg) => Number(lg.elapsedSec));
  const bestTimeSeconds = timedSecs.length > 0 ? Math.min(...timedSecs) : 0;
  const topScore = Math.max(
    bestCompScore,
    ...sessionLogs.map((lg) => Number(lg.compScore) || 0)
  );
  return {
    childName,
    totalStars,
    completedCount: totalPassedTasks,
    bestTimeSeconds,
    bestCompScore: topScore,
  };
}

async function pushToGrowthCore(): Promise<void> {
  saveLocalData();
  const me = getMyMathSummary();
  await GrowthCore.saveModuleData<MathCloudModuleData>('math', {
    customSheets: sheetsData.filter((s) => s.isCustom).slice(0, 40),
    hiddenDefaultSheetCodes: Array.from(new Set(hiddenDefaultSheetCodes)),
    sessionLogs: sessionLogs.slice(0, 60),
    bestCompScore: me.bestCompScore,
    leaderboardOptIn: Boolean(leaderboardOptIn),
  });

  await GrowthCore.syncLeaderboard('math', {
    enabled: Boolean(leaderboardOptIn),
    childName: me.childName,
    totalStars: me.totalStars,
    completedCount: me.completedCount,
    bestTimeSeconds: me.bestTimeSeconds,
    bestCompScore: me.bestCompScore,
  });
}

function formatTimeMMSS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function ensureAudioCtx(): AudioContext | null {
  if (!audioCtx) {
    const win = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const Ctx = win.AudioContext || win.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function toggleSoundEffect(): void {
  soundEnabled = !soundEnabled;
  setText('ui-sound-icon', soundEnabled ? '🔊' : '🔇');
  saveLocalData();
  if (soundEnabled) playGameSound('step_ok');
}

function playGameSound(type: SoundEffectType): void {
  if (!soundEnabled) return;
  try {
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (type === 'step_ok') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.11);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (type === 'err') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(195, now);
      osc.frequency.linearRampToValueAtTime(145, now + 0.22);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (type === 'stamp') {
      [587.33, 880, 1174.66].forEach((freq, idx) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(freq, now + idx * 0.045);
        g.gain.setValueAtTime(0.11, now + idx * 0.045);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.32 + idx * 0.045);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now + idx * 0.045);
        o.stop(now + 0.34 + idx * 0.045);
      });
    } else if (type === 'fanfare') {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(freq, now + i * 0.07);
        g.gain.setValueAtTime(0.14, now + i * 0.07);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.4);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now + i * 0.07);
        o.stop(now + i * 0.07 + 0.42);
      });
    }
  } catch {
    // ignore Web Audio failure
  }
}

function cycleEyeMode(): void {
  const order: EyeMode[] = ['sepia', 'dark', 'light'];
  eyeMode = order[(order.indexOf(eyeMode) + 1) % order.length];
  applyEyeMode();
  saveLocalData();
}

function applyEyeMode(): void {
  document.body.classList.remove('eye-sepia', 'eye-dark');
  let icon = '☀️';
  if (eyeMode === 'sepia') {
    document.body.classList.add('eye-sepia');
    icon = '📜';
  } else if (eyeMode === 'dark') {
    document.body.classList.add('eye-dark');
    icon = '🌙';
  }
  setText('ui-eye-icon', icon);
}

function cycleUiLang(): void {
  const order: UiLang[] = ['de', 'en', 'zh'];
  uiLang = order[(order.indexOf(uiLang) + 1) % order.length];
  saveLocalData();
  applyUiLanguage();
  updateTimingDashboard();
  loadWorksheet(currentSheetIdx);
  if (!byId('view-checking')?.classList.contains('hidden')) {
    loadTaskIntoCheckView(currentTaskIdx);
  }
  if (!byId('library-modal')?.classList.contains('hidden')) {
    renderLibraryList();
  }
  updateDynamicPrompt();
}

function applyUiLanguage(): void {
  setText('ui-lang-badge', uiLang.toUpperCase());
  setText('ui-app-title', t('appTitle'));
  setText('ui-current-sheet-lbl', t('currentSheet'));
  setText('ui-btn-switch-sheet', t('switchBtn'));
  setText('ui-stat-last-lbl', t('statLast'));
  setText('ui-stat-pace-lbl', t('statPace'));
  setText('ui-stat-ai-lbl', t('statAi'));
  setText('ui-flow-title', t('flowTitle'));
  setText('ui-btn-print', t('btnPrint'));
  setText('ui-btn-start-timer', t('btnStartTimer'));
  setText('ui-tasks-preview-title', t('tasksOverview'));
  setText('ui-btn-back-overview', t('backBtn'));
  setText('ui-btn-prev', t('prevBtn'));
  setText('ui-chk-step1-lbl', t('chkStep1'));
  setText('ui-chk-step2-lbl', t('chkStep2'));
  setText('ui-btn-verify', t('verifyBtn'));
  setText('overlay-back-btn-label', t('overlayOverview'));
  setText('overlay-redo-btn-label', t('overlayRedo'));
  setText('focus-sub-hint', t('focusSubHint'));
  setText('ui-focus-done-btn', t('focusDoneBtn'));
  setText('ui-focus-cancel-btn', t('focusCancelBtn'));
  setText('ui-sum-title', t('sumTitle'));
  setText('ui-sum-sub', t('sumSub'));
  setText('ui-sum-time-lbl', t('sumTimeLbl'));
  setText('ui-sum-acc-lbl', t('sumAccLbl'));
  setText('ui-sum-next-lbl', t('sumNextLbl'));
  setText('ui-sum-btn-checkin', t('sumBtnCheckin'));
  setText('ui-sum-btn-ai', t('sumBtnAi'));
  setText('ui-sum-btn-save', t('sumBtnSave'));

  setText('ui-rank-title', t('rankTitle'));
  setText('ui-rank-sub', t('rankSub'));
  setText('ui-rank-stars-lbl', t('rankStarsLbl'));
  setText('ui-rank-eff-lbl', t('rankEffLbl'));
  setText('math-rank-tab-stars', t('rankTabStars'));
  setText('math-rank-tab-score', t('rankTabScore'));
  setText('ui-rank-parent-link', t('rankParentLink'));

  setText('ui-ai-title', t('aiTitle'));
  setText('ui-ai-sub', t('aiSub'));
  setText('ui-ai-grade-lbl', t('aiGradeLbl'));
  setText('ui-ai-mode-lbl', t('aiModeLbl'));
  setText('ui-ai-topic-lbl', t('aiTopicLbl'));
  setText('ui-btn-copy-prompt', t('aiCopyPrompt'));
  setText('ui-ai-paste-lbl', t('aiPasteLbl'));
  setText('ui-ai-import-btn', t('aiImportBtn'));

  setText('ui-lib-title', t('libTitle'));
  setText('ui-lib-sub', t('libSub'));
  setText('ui-lib-restore-btn', t('libRestoreBtn'));
  setText('ui-lib-dedup-btn', t('libDedupBtn'));
  setText('ui-lib-sync-btn', t('libSyncBtn'));
  const libSearch = byId<HTMLInputElement>('library-search-input');
  if (libSearch) libSearch.placeholder = t('libSearchPh');

  setText('ui-pdf-print-btn', t('pdfPrintBtn'));
  setText('ui-pdf-close-btn', t('pdfCloseBtn'));
}

async function manualSyncCloudSheets(): Promise<void> {
  const prevCode = sheetsData[currentSheetIdx]?.sheetCode;
  await syncWithGrowthCore();
  const foundIdx = sheetsData.findIndex((s) => s.sheetCode === prevCode);
  loadWorksheet(foundIdx >= 0 ? foundIdx : 0);
  if (!byId('library-modal')?.classList.contains('hidden')) {
    renderLibraryList();
  }
  showToast(
    uiLang === 'de' ? '☁️ Arbeitsblätter synchronisiert!' : '☁️ 已从云端同步最新训练单！'
  );
}

function updateHeaderStars(): void {
  const me = getMyMathSummary();
  setText('header-stars-count', `${me.totalStars}⭐`);
}

function getAdaptiveAnalysis(): AdaptiveAnalysis {
  if (sessionLogs.length === 0) {
    return {
      hasHistory: false,
      lastTimeStr: '--:--',
      paceStr: '-- s',
      shortAdvice: t('advDefault'),
      promptDirective:
        'Noch keine Verlaufsdaten. Erstelle ein ausgewogenes 20-Minuten-Blatt mit 12 Rechenaufgaben (Teil A) und 3 zweischrittigen Sachaufgaben (Teil B).',
    };
  }
  const latest = sessionLogs[0];
  const sec = Number(latest.elapsedSec) || 1200;
  const count = Number(latest.taskCount) || 15;
  const acc = Number(latest.accuracy) || 100;
  const pace = Math.round(sec / Math.max(1, count));

  if (sec > 30 && sec <= 960 && acc >= 85) {
    return {
      hasHistory: true,
      lastTimeStr: formatTimeMMSS(sec),
      paceStr: `${pace} s`,
      shortAdvice: t('advFast'),
      promptDirective: `Letztes Blatt (${count} Aufgaben) in nur ${formatTimeMMSS(sec)} bei ${acc}% Genauigkeit gelöst! Erhöhe auf 16-18 Aufgaben (z. B. 14 Rechenaufgaben + 4 Sachaufgaben) und steigere den Schwierigkeitsgrad.`,
    };
  } else if (sec >= 1500 || acc < 75) {
    return {
      hasHistory: true,
      lastTimeStr: sec > 0 ? formatTimeMMSS(sec) : '--:--',
      paceStr: sec > 0 ? `${pace} s` : '-- s',
      shortAdvice: t('advSlow'),
      promptDirective: `Letztes Blatt (${count} Aufgaben) dauerte ${sec > 0 ? formatTimeMMSS(sec) : 'ca. 25 Min.'} bei ${acc}% Genauigkeit. Reduziere auf 12 fokussierte Aufgaben (9 Rechenaufgaben + 3 Sachaufgaben) für genau 20 Minuten.`,
    };
  } else {
    return {
      hasHistory: true,
      lastTimeStr: sec > 0 ? formatTimeMMSS(sec) : '--:--',
      paceStr: sec > 0 ? `${pace} s` : '-- s',
      shortAdvice: t('advSteady'),
      promptDirective: `Letztes Blatt (${count} Aufgaben) in idealen ${sec > 0 ? formatTimeMMSS(sec) : '20:00'} bei ${acc}% Genauigkeit gelöst. Behalte 15 Aufgaben (12 Rechenaufgaben + 3 Sachaufgaben) auf diesem Niveau bei.`,
    };
  }
}

function updateTimingDashboard(): void {
  const info = getAdaptiveAnalysis();
  setText('dash-last-duration', info.lastTimeStr);
  setText('dash-pace-per-task', info.paceStr);
  setText('dash-ai-recommendation', info.shortAdvice);
}

function ensureSheetCode(sheet: MathWorksheet): string {
  if (!sheet.sheetCode) {
    sheet.sheetCode = generateNextDateSheetCode('MA');
  }
  return sheet.sheetCode;
}

function getActiveSheet(): MathWorksheet {
  return sheetsData[currentSheetIdx] || sheetsData[0] || DEFAULT_SHEETS[0];
}

function loadWorksheet(idx: number): void {
  currentSheetIdx = idx >= 0 && idx < sheetsData.length ? idx : 0;
  const sheet = getActiveSheet();
  const code = ensureSheetCode(sheet);
  stampedMap = {};
  taskMistakesMap = {};
  selectedStepMap = {};
  lockedElapsedSeconds = 0;

  flatTasksList = [
    ...(sheet.partA || []).map((x): FlatMathTask => ({ ...x, section: 'Teil A' })),
    ...(sheet.partB || []).map((x): FlatMathTask => ({ ...x, section: 'Teil B' })),
  ];

  const targetMin = sheet.targetMinutes || 20;
  setText('current-sheet-code-pill', code);

  const printedTag = byId('current-sheet-printed-tag');
  if (printedTag) {
    printedTag.classList.toggle('hidden', !sheet.printedAt);
    printedTag.textContent =
      uiLang === 'de' ? '🖨️ Gedruckt' : uiLang === 'en' ? '🖨️ Printed' : '🖨️ 已打印归档';
  }

  const arcCountEl = byId('ui-sheets-archive-count');
  if (arcCountEl) {
    arcCountEl.textContent =
      uiLang === 'de'
        ? `Arbeitsblätter & Druck-Archiv (${sheetsData.length}) · Laden`
        : uiLang === 'en'
          ? `Worksheets & Print Archive (${sheetsData.length}) · Load`
          : `练习单书库 / 编号读档回调 (${sheetsData.length})`;
  }

  setText('header-target-subtitle', `${code} · ${t('targetPrefix')} ${targetMin}:00`);
  setText('sheet-target-badge', `${t('targetPrefix')} ~${targetMin} min`);
  setText('current-sheet-title', sheet.title);
  setText(
    'current-sheet-meta',
    `${(sheet.partA || []).length} Rechenaufgaben + ${(sheet.partB || []).length} Sachaufgaben (${flatTasksList.length})`
  );

  renderOverview();
}

function switchNextSheet(): void {
  if (sheetsData.length === 0) return;
  const nextIdx = (currentSheetIdx + 1) % sheetsData.length;
  loadWorksheet(nextIdx);
}

function toggleVocabDrawer(): void {
  vocabExpanded = !vocabExpanded;
  byId('overview-vocab-list')?.classList.toggle('hidden', !vocabExpanded);
  const chevron = byId('vocab-chevron');
  if (chevron) {
    chevron.className = vocabExpanded
      ? 'fa-solid fa-chevron-up text-[10px] text-slate-400'
      : 'fa-solid fa-chevron-down text-[10px] text-slate-400';
  }
}

function renderOverview(): void {
  const sheet = getActiveSheet();
  const vocabBox = byId('overview-vocab-list');
  if (vocabBox) {
    vocabBox.classList.toggle('hidden', !vocabExpanded);
    vocabBox.innerHTML = (sheet.signalWords || [])
      .map(
        (w) => `
      <div class="surface-soft px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2 text-xs">
        <span class="font-extrabold text-sky-800">${formatMathHtml(w.de)}</span>
        <span class="text-slate-500 text-[11px] truncate">${formatMathHtml(w.en)}</span>
      </div>
    `
      )
      .join('');
  }

  const listBox = byId('overview-tasks-list');
  if (!listBox) return;
  listBox.innerHTML = '';
  let doneCount = 0;

  flatTasksList.forEach((task, idx) => {
    const isDone = Boolean(stampedMap[task.id]?.passed);
    if (isDone) doneCount++;

    const row = document.createElement('div');
    row.onclick = () => enterCheckingStage(idx);
    row.className = `surface-card cursor-pointer rounded-xl px-3 py-2 border transition flex items-center justify-between gap-2 ${
      isDone
        ? 'card-passed-surface bg-emerald-50/90 border-emerald-400'
        : 'bg-white border-slate-200 hover:border-sky-300'
    }`;
    row.innerHTML = `
      <div class="flex items-center gap-2 min-w-0">
        <span class="w-5 h-5 rounded-md text-[10px] font-extrabold flex items-center justify-center shrink-0 ${
          task.section === 'Teil A'
            ? 'bg-sky-100 text-sky-800'
            : 'bg-amber-100 text-amber-800'
        }">
          ${idx + 1}
        </span>
        <span class="text-xs font-bold text-slate-800 truncate">${formatMathHtml(task.promptDe)}</span>
      </div>
      <div class="shrink-0">
        ${
          isDone
            ? '<span class="text-[10px] font-black text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">GENEHMIGT</span>'
            : '<span class="text-[11px] text-slate-400 font-bold">➔</span>'
        }
      </div>
    `;
    listBox.appendChild(row);
  });

  setText('overview-stamped-progress', `${doneCount} / ${flatTasksList.length}`);
  setText('ui-btn-check', `${t('btnCheck')} (${doneCount}/${flatTasksList.length})`);
}

function startFocusTimerMode(): void {
  const sheet = getActiveSheet();
  const code = ensureSheetCode(sheet);
  setText('focus-sheet-label', `[${code}] ${sheet.title}`);
  setText('focus-target-label', `${t('targetPrefix')} ${sheet.targetMinutes || 20}:00`);
  setText('focus-elapsed-clock', '00:00');

  const ring = document.querySelector<SVGCircleElement>('#focus-progress-ring');
  if (ring) {
    ring.style.strokeDashoffset = '339.29';
    ring.style.stroke = '#0284c7';
  }

  byId('focus-white-screen')?.classList.remove('hidden');

  focusStartTimestamp = Date.now();
  if (focusTimerInterval !== null) {
    clearInterval(focusTimerInterval);
  }
  focusTimerInterval = setInterval(() => {
    const elapsedSec = Math.floor((Date.now() - focusStartTimestamp) / 1000);
    setText('focus-elapsed-clock', formatTimeMMSS(elapsedSec));

    const targetSec = (sheet.targetMinutes || 20) * 60;
    const ratio = Math.min(1, elapsedSec / targetSec);
    const circumference = 339.29;
    if (ring) {
      ring.style.strokeDashoffset = String(circumference * (1 - ratio));
      if (elapsedSec > targetSec) {
        ring.style.stroke = '#f59e0b';
      }
    }
  }, 500);
}

function cancelFocusTimer(): void {
  if (focusTimerInterval !== null) {
    clearInterval(focusTimerInterval);
    focusTimerInterval = null;
  }
  byId('focus-white-screen')?.classList.add('hidden');
}

function finishFocusTimerAndCheck(): void {
  if (focusTimerInterval !== null) {
    clearInterval(focusTimerInterval);
    focusTimerInterval = null;
  }
  lockedElapsedSeconds = Math.max(1, Math.floor((Date.now() - focusStartTimestamp) / 1000));
  byId('focus-white-screen')?.classList.add('hidden');
  playGameSound('step_ok');
  enterCheckingStage(0);
}

function backToOverview(): void {
  byId('view-checking')?.classList.add('hidden');
  byId('view-overview')?.classList.remove('hidden');
  renderOverview();
}

function enterCheckingStage(idx = 0): void {
  currentTaskIdx = idx;
  byId('view-overview')?.classList.add('hidden');
  byId('view-checking')?.classList.remove('hidden');
  loadTaskIntoCheckView(currentTaskIdx);
}

function isCurrentTaskLocked(): boolean {
  const task = flatTasksList[currentTaskIdx];
  return Boolean(task && stampedMap[task.id]?.passed);
}

function appendMathKey(ch: string): void {
  if (isCurrentTaskLocked()) return;
  const input = byId<HTMLInputElement>('cur-answer-input');
  if (!input) return;
  input.value = (input.value || '') + ch;
  playGameSound('step_ok');
}

function backspaceMathKey(): void {
  if (isCurrentTaskLocked()) return;
  const input = byId<HTMLInputElement>('cur-answer-input');
  if (!input) return;
  input.value = (input.value || '').slice(0, -1);
}

function clearMathKey(): void {
  if (isCurrentTaskLocked()) return;
  const input = byId<HTMLInputElement>('cur-answer-input');
  if (!input) return;
  input.value = '';
}

function setCheckControlsLocked(locked: boolean): void {
  const verifyBtn = byId<HTMLButtonElement>('btn-verify-answer');
  if (verifyBtn) verifyBtn.disabled = locked;
  document.querySelectorAll<HTMLButtonElement>('.numpad-btn').forEach((btn) => {
    btn.disabled = locked;
  });
  document.querySelectorAll<HTMLButtonElement>('[id^="step-opt-btn-"]').forEach((btn) => {
    btn.disabled = locked;
  });
}

function renderCheckingDots(): void {
  const bar = byId('checking-dots-bar');
  if (!bar) return;
  bar.innerHTML = '';
  flatTasksList.forEach((task, idx) => {
    const passed = Boolean(stampedMap[task.id]?.passed);
    const isCur = idx === currentTaskIdx;
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.onclick = () => loadTaskIntoCheckView(idx);
    dot.className = `w-5 h-5 rounded-full text-[10px] font-extrabold transition flex items-center justify-center shrink-0 ${
      isCur
        ? 'bg-sky-600 text-white scale-110 shadow-xs'
        : passed
          ? 'bg-emerald-500 text-white'
          : 'btn-soft-neutral bg-slate-200 text-slate-600'
    }`;
    dot.textContent = String(idx + 1);
    bar.appendChild(dot);
  });
}

function getTaskLocalizedHint(task: MathTask): string {
  if (task.hintObj && typeof task.hintObj === 'object') {
    return task.hintObj[uiLang] || task.hintObj.de || task.hintObj.en || '';
  }
  return task.hintDe || task.hint || '';
}

function loadTaskIntoCheckView(idx: number): void {
  currentTaskIdx = idx;
  selectedStepIndex = -1;
  const task = flatTasksList[idx];
  if (!task) return;

  renderCheckingDots();
  setText('checking-step-counter', `${idx + 1} / ${flatTasksList.length}`);
  setText('cur-task-badge', `${task.section} · ${task.tag}`);
  setText(
    'locked-time-pill',
    lockedElapsedSeconds > 0 ? `⏱️ ${formatTimeMMSS(lockedElapsedSeconds)}` : '⏱️ --:--'
  );

  const probDe = byId('cur-problem-de');
  if (probDe) probDe.innerHTML = formatMathHtml(task.promptDe);
  const probEn = byId('cur-problem-en');
  if (probEn) probEn.innerHTML = formatMathHtml(task.promptEn || '');

  const isPassed = Boolean(stampedMap[task.id]?.passed);
  const ansInput = byId<HTMLInputElement>('cur-answer-input');
  if (ansInput) {
    ansInput.value = isPassed ? stampedMap[task.id]?.userAnswer || task.answer : '';
    ansInput.className = isPassed
      ? 'flex-1 px-3 py-1.5 rounded-xl border-2 border-emerald-500 font-mono font-extrabold text-base text-emerald-900 bg-emerald-50/60 focus:outline-none'
      : 'flex-1 px-3 py-1.5 rounded-xl border-2 border-slate-300 font-mono font-extrabold text-base text-slate-900 bg-white focus:outline-none focus:border-sky-500';
  }

  const baseOptions: StepOption[] = Array.isArray(task.stepOptions) ? [...task.stepOptions] : [];
  const hasAlt = baseOptions.some((o) => o.isAlternative);
  if (!hasAlt) {
    baseOptions.push({ text: t('altMethodText'), correct: true, isAlternative: true });
  }
  task._displayOptions = baseOptions;

  const optsEl = byId('cur-step-options');
  if (optsEl) {
    optsEl.innerHTML = baseOptions
      .map(
        (opt, oIdx) => `
      <button type="button" id="step-opt-btn-${oIdx}" onclick="selectStepOption(${oIdx})" class="surface-soft w-full text-left px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:border-sky-400 text-xs font-semibold text-slate-700 transition flex items-start gap-2">
        <span class="w-4 h-4 mt-0.5 rounded-full border border-slate-400 flex items-center justify-center text-[10px] shrink-0" id="step-opt-radio-${oIdx}"></span>
        <span class="leading-snug break-words">${formatStepOptionHtml(opt.text)}</span>
      </button>
    `
      )
      .join('');
  }

  const savedChoice = selectedStepMap[task.id];
  if (typeof savedChoice === 'number' && savedChoice >= 0 && savedChoice < baseOptions.length) {
    selectStepOption(savedChoice, true, true);
  } else if (isPassed) {
    const okIdx = baseOptions.findIndex((o) => o.correct && !o.isAlternative);
    if (okIdx >= 0) selectStepOption(okIdx, true, true);
  }

  const isLast = idx === flatTasksList.length - 1;
  const prevBtn = byId<HTMLButtonElement>('btn-prev-task');
  if (prevBtn) prevBtn.disabled = idx === 0;
  setText('btn-next-task-label', isLast ? t('summaryBtn') : t('nextBtn'));
  setText('overlay-next-btn-label', isLast ? t('overlaySummary') : t('overlayNext'));

  const mistakes = taskMistakesMap[task.id] || 0;
  if (isPassed) {
    const passMsg = stampedMap[task.id]?.passMsg || t('passZeroErr');
    setText('overlay-pass-tip', passMsg);
    byId('master-stamp-overlay')?.classList.remove('hidden');
    updateCheckBanner(passMsg, 'success', mistakes);
    setCheckControlsLocked(true);
  } else {
    byId('master-stamp-overlay')?.classList.add('hidden');
    updateCheckBanner(t('defaultGuide'), 'normal', mistakes);
    setCheckControlsLocked(false);
  }
}

function selectStepOption(oIdx: number, silent = false, bypassLock = false): void {
  if (!bypassLock && isCurrentTaskLocked()) return;
  selectedStepIndex = oIdx;
  const task = flatTasksList[currentTaskIdx];
  if (task) selectedStepMap[task.id] = oIdx;
  const opts = task?._displayOptions || task?.stepOptions || [];
  opts.forEach((_, i) => {
    const btn = byId(`step-opt-btn-${i}`);
    const radio = byId(`step-opt-radio-${i}`);
    if (!btn || !radio) return;
    if (i === oIdx) {
      btn.className =
        'w-full text-left px-2.5 py-1.5 rounded-xl border-2 border-sky-500 bg-sky-50/90 text-xs font-extrabold text-sky-900 transition flex items-start gap-2';
      radio.innerHTML = '●';
      radio.className =
        'w-4 h-4 mt-0.5 rounded-full border-2 border-sky-600 text-sky-600 flex items-center justify-center text-[9px] shrink-0';
    } else {
      btn.className =
        'surface-soft w-full text-left px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 transition flex items-start gap-2';
      radio.innerHTML = '';
      radio.className =
        'w-4 h-4 mt-0.5 rounded-full border border-slate-400 flex items-center justify-center text-[10px] shrink-0';
    }
  });
  if (!silent) playGameSound('step_ok');
}

function normalizeMathAns(str: unknown): string {
  return String(str || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/uhr$/i, '')
    .replace(/min$/i, '')
    .replace(/,/g, '.');
}

function isAnswerMatch(userRaw: string, task: MathTask): boolean {
  const uNorm = normalizeMathAns(userRaw);
  if (!uNorm) return false;
  const validList = [task.answer, ...(Array.isArray(task.altAnswers) ? task.altAnswers : [])];
  return validList.some((cand) => {
    const cNorm = normalizeMathAns(cand);
    if (!cNorm) return false;
    if (uNorm === cNorm) return true;
    if (/^-?\d+(\.\d+)?$/.test(uNorm) && /^-?\d+(\.\d+)?$/.test(cNorm)) {
      return Math.abs(parseFloat(uNorm) - parseFloat(cNorm)) < 1e-6;
    }
    return false;
  });
}

function verifyCurrentTask(): void {
  const task = flatTasksList[currentTaskIdx];
  if (!task || isCurrentTaskLocked()) return;

  const opts = task._displayOptions || task.stepOptions || [];
  const chosenOpt = selectedStepIndex >= 0 ? opts[selectedStepIndex] : null;
  const ansInput = byId<HTMLInputElement>('cur-answer-input');
  if (!ansInput) return;
  const rawVal = ansInput.value.trim();

  if (!rawVal) {
    playGameSound('err');
    ansInput.className =
      'flex-1 px-3 py-1.5 rounded-xl border-2 border-rose-600 font-mono font-extrabold text-base text-rose-900 bg-rose-50 focus:outline-none';
    updateCheckBanner(t('errEmptyAns'), 'error', taskMistakesMap[task.id] || 0);
    return;
  }

  if (!isAnswerMatch(rawVal, task)) {
    taskMistakesMap[task.id] = (taskMistakesMap[task.id] || 0) + 1;
    playGameSound('err');
    ansInput.className =
      'flex-1 px-3 py-1.5 rounded-xl border-2 border-rose-600 font-mono font-extrabold text-base text-rose-900 bg-rose-50 focus:outline-none';
    const errMsg = chosenOpt && !chosenOpt.correct ? t('errWrongWithStep') : t('errWrongAns');
    updateCheckBanner(errMsg, 'error', taskMistakesMap[task.id]);
    return;
  }

  ansInput.className =
    'flex-1 px-3 py-1.5 rounded-xl border-2 border-emerald-500 font-mono font-extrabold text-base text-emerald-900 bg-emerald-50/60 focus:outline-none';
  const mistakes = taskMistakesMap[task.id] || 0;
  const hintText = getTaskLocalizedHint(task);
  let passMsg = '';
  if (chosenOpt && chosenOpt.isAlternative && hintText) {
    passMsg = `${t('passAltMethod')}${hintText}`;
  } else if (mistakes === 0) {
    passMsg = `${t('passZeroErr')}${hintText ? ' · ' + hintText : ''}`;
  } else {
    passMsg = `${t('passWithRetry')}${hintText ? ' · ' + hintText : ''}`;
  }

  stampedMap[task.id] = { passed: true, mistakes, userAnswer: rawVal, passMsg };
  playGameSound('stamp');

  setCheckControlsLocked(true);
  setText('overlay-pass-tip', passMsg);
  byId('master-stamp-overlay')?.classList.remove('hidden');
  renderCheckingDots();
  updateCheckBanner(passMsg, 'success', mistakes);
}

function redoCurrentTask(): void {
  const task = flatTasksList[currentTaskIdx];
  if (!task) return;
  delete stampedMap[task.id];
  loadTaskIntoCheckView(currentTaskIdx);
}

function updateCheckBanner(text: string, tone: BannerTone, mistakes: number): void {
  const banner = byId('check-status-banner');
  const iconEl = byId('check-status-icon');
  const inst = byId('check-instruction');
  const badge = byId('check-mistake-badge');
  if (!banner || !iconEl || !inst || !badge) return;

  inst.textContent = text;
  badge.textContent = String(mistakes);

  banner.classList.remove('animate-shake', 'alert-wrong-banner');
  if (tone === 'error') {
    void banner.offsetWidth;
    banner.className =
      'alert-wrong-banner animate-shake w-full px-3 py-2 rounded-xl border-2 text-xs font-extrabold flex items-center justify-between gap-2 transition-all';
    iconEl.textContent = '⚠️';
    badge.className =
      'px-2 py-0.5 rounded-md bg-white text-rose-700 font-mono font-black text-[11px] shrink-0';
  } else if (tone === 'success') {
    banner.className =
      'w-full px-3 py-2 rounded-xl bg-emerald-600 border border-emerald-700 text-xs font-bold text-white flex items-center justify-between gap-2 transition-all';
    iconEl.textContent = '✅';
    badge.className =
      'px-2 py-0.5 rounded-md bg-white/95 text-emerald-700 font-mono font-black text-[11px] shrink-0';
  } else {
    banner.className =
      'surface-soft w-full px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900 flex items-center justify-between gap-2 transition-all';
    iconEl.textContent = '💡';
    badge.className =
      'px-2 py-0.5 rounded-md bg-white/95 text-rose-600 font-mono font-black text-[11px] shrink-0';
  }
}

function prevCheckingTask(): void {
  if (currentTaskIdx > 0) loadTaskIntoCheckView(currentTaskIdx - 1);
}

function nextCheckingTask(): void {
  if (currentTaskIdx < flatTasksList.length - 1) {
    loadTaskIntoCheckView(currentTaskIdx + 1);
  } else {
    playGameSound('fanfare');
    openSubmitRecordModal();
  }
}

function calcCurrentAccuracy(): number {
  const total = flatTasksList.length || 1;
  let cleanCount = 0;
  flatTasksList.forEach((task) => {
    if (stampedMap[task.id]?.passed && (taskMistakesMap[task.id] || 0) === 0) {
      cleanCount++;
    }
  });
  return Math.round((cleanCount / total) * 100);
}

function openSubmitRecordModal(): void {
  const acc = calcCurrentAccuracy();
  setText(
    'summary-total-time',
    lockedElapsedSeconds > 0 ? formatTimeMMSS(lockedElapsedSeconds) : '--:--'
  );
  setText('summary-accuracy', `${acc}%`);

  let adviceShort = t('advSteady');
  if (lockedElapsedSeconds > 30 && lockedElapsedSeconds <= 960 && acc >= 85) {
    adviceShort = t('advFast');
  } else if (lockedElapsedSeconds >= 1500 || acc < 75) {
    adviceShort = t('advSlow');
  }
  setText('summary-next-advice', adviceShort);
  setText('summary-advice-box', adviceShort);

  const grid = byId('review-tasks-summary');
  if (grid) {
    grid.innerHTML = flatTasksList
      .map((task, idx) => {
        const passed = Boolean(stampedMap[task.id]?.passed);
        const err = taskMistakesMap[task.id] || 0;
        return `
        <div class="rounded-lg p-1.5 border text-center ${
          passed
            ? 'card-passed-surface bg-emerald-50 border-emerald-300'
            : 'surface-soft bg-slate-50 border-slate-200'
        }">
          <div class="font-extrabold text-[11px] text-slate-800">#${idx + 1}</div>
          <div class="text-[9px] font-bold ${passed ? 'text-emerald-600' : 'text-slate-400'}">
            ${passed ? (err === 0 ? 'OK' : `${err}x`) : '-'}
          </div>
        </div>
      `;
      })
      .join('');
  }

  openModal('submit-record-modal');
}

async function saveSessionRecord(nextAction: SaveNextAction): Promise<void> {
  const sheet = getActiveSheet();
  const code = ensureSheetCode(sheet);
  const passedCount = flatTasksList.filter((task) => stampedMap[task.id]?.passed).length;
  const acc = calcCurrentAccuracy();
  const compScore = calcMathSessionScore(
    passedCount,
    flatTasksList.length,
    acc,
    lockedElapsedSeconds,
    sheet.targetMinutes || 20
  );

  if (compScore > bestCompScore) {
    bestCompScore = compScore;
  }

  const taskDetails: SessionTaskDetail[] = flatTasksList.map((task, idx) => {
    const opts = task._displayOptions || task.stepOptions || [];
    const chosenIdx = selectedStepMap[task.id];
    const chosenText =
      typeof chosenIdx === 'number' && opts[chosenIdx] ? opts[chosenIdx].text : '-';
    return {
      num: idx + 1,
      section: task.section,
      promptDe: task.promptDe,
      answer: task.answer,
      passed: Boolean(stampedMap[task.id]?.passed),
      mistakes: Number(taskMistakesMap[task.id]) || 0,
      chosenStep: chosenText,
    };
  });

  sessionLogs.unshift({
    id: 'math_rec_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    title: `[${code}] ${sheet.title}`,
    taskCount: flatTasksList.length,
    passedCount,
    elapsedSec: lockedElapsedSeconds,
    accuracy: acc,
    compScore,
    parentStars: 0,
    stars: 0,
    status: 'pending_parent_review',
    taskDetails,
    ts: Date.now(),
  });

  await pushToGrowthCore();
  updateHeaderStars();
  updateTimingDashboard();
  closeModal('submit-record-modal');
  backToOverview();

  if (nextAction === 'checkin') {
    showToast(
      uiLang === 'de'
        ? '✅ Gespeichert! Weiter zu Aufgaben...'
        : uiLang === 'en'
          ? '✅ Saved! Going to Daily Check-in...'
          : '✅ 记录已保存，正在前往每日任务打卡...'
    );
    setTimeout(() => {
      window.location.href = '/checkin.html?from=math';
    }, 750);
  } else if (nextAction === 'ai') {
    openImportModal();
  } else {
    showToast(
      uiLang === 'de'
        ? '✅ Protokoll gespeichert!'
        : uiLang === 'en'
          ? '✅ Saved & Synced for Parent Review!'
          : '✅ 自查记录已保存并同步云端！'
    );
  }
}

function toggleHistoryDetail(idx: number): void {
  const el = byId(`hist-detail-${idx}`);
  if (el) el.classList.toggle('hidden');
}

function switchMathRankTab(dim: RankDimension): void {
  rankDimension = dim;
  const tabStars = byId('math-rank-tab-stars');
  const tabScore = byId('math-rank-tab-score');
  if (tabStars) {
    tabStars.className =
      dim === 'stars'
        ? 'py-1.5 rounded-lg text-xs font-extrabold bg-sky-600 text-white shadow-xs transition'
        : 'py-1.5 rounded-lg text-xs font-bold text-slate-500 transition';
  }
  if (tabScore) {
    tabScore.className =
      dim === 'score'
        ? 'py-1.5 rounded-lg text-xs font-extrabold bg-sky-600 text-white shadow-xs transition'
        : 'py-1.5 rounded-lg text-xs font-bold text-slate-500 transition';
  }
  renderMathLeaderboard();
}

async function openRankModal(): Promise<void> {
  const me = getMyMathSummary();
  setText('rank-total-stars', `${me.totalStars} ⭐`);
  setText(
    'rank-total-sheets',
    uiLang === 'zh'
      ? `累计完成 ${sessionLogs.length} 份练习单`
      : `${sessionLogs.length} Blätter abgeschlossen`
  );
  setText('rank-best-score', me.bestCompScore > 0 ? `${me.bestCompScore} Pkt` : '--');
  setText(
    'rank-best-time',
    `Bestzeit: ${me.bestTimeSeconds > 0 ? formatTimeMMSS(me.bestTimeSeconds) : '--:--'}`
  );

  openModal('rank-modal');
  if (leaderboardOptIn) {
    setText(
      'ui-math-rank-privacy',
      uiLang === 'zh'
        ? '🌍 已开启云端排行（仅展示脱敏学科效能分）'
        : '🌍 Cloud-Rangliste aktiv (nur Fachwerte, keine Privatsphäre-Daten)'
    );
    try {
      cloudLeaderboard = await GrowthCore.fetchLeaderboard('math');
    } catch {
      // keep existing
    }
  } else {
    setText(
      'ui-math-rank-privacy',
      uiLang === 'zh'
        ? '🔒 当前为本机私密模式（家长后台可开启云端排行）'
        : '🔒 Lokalmodus (Eltern-Zentrale steuert Cloud-Sync)'
    );
    cloudLeaderboard = [];
  }
  renderMathLeaderboard();
}

function renderMathLeaderboard(): void {
  const listEl = byId('rank-logs-list');
  if (!listEl) return;
  const me = getMyMathSummary();
  const creds = GrowthCore.getCredentials();

  if (!leaderboardOptIn || (rankDimension === 'stars' && cloudLeaderboard.length === 0)) {
    setText(
      'ui-math-rank-list-lbl',
      uiLang === 'zh'
        ? '自查档案（点击展开每题核对明细）'
        : 'Selbstcheck-Protokolle (Tippen für Details)'
    );
    if (sessionLogs.length === 0) {
      listEl.innerHTML = `<div class="text-center text-xs text-slate-400 py-6">${
        uiLang === 'zh' ? '暂无数学自查档案记录。' : 'Noch keine Protokolle vorhanden.'
      }</div>`;
      return;
    }

    const sorted =
      rankDimension === 'score'
        ? [...sessionLogs].sort((a, b) => (Number(b.compScore) || 0) - (Number(a.compScore) || 0))
        : [...sessionLogs].sort((a, b) => b.ts - a.ts);

    listEl.innerHTML = sorted
      .slice(0, 15)
      .map((lg, i) => {
        const stars = Number(lg.parentStars ?? lg.stars) || 0;
        const details = Array.isArray(lg.taskDetails) ? lg.taskDetails : [];
        const detailHtml =
          details.length > 0
            ? `
          <div id="hist-detail-${i}" class="hidden mt-2 pt-2 border-t border-slate-200/70 space-y-1 text-[10px]">
            <div class="font-bold text-slate-500">Self-Check Details (Eltern-Referenz):</div>
            ${details
              .map(
                (d) => `
              <div class="flex items-start justify-between gap-2 py-0.5">
                <div class="min-w-0">
                  <span class="font-bold ${d.passed ? 'text-emerald-700' : 'text-rose-600'}">#${d.num}</span>
                  <span class="text-slate-700">${formatMathHtml(d.promptDe)}</span>
                  <div class="text-[9px] text-slate-400 truncate">Weg: ${formatMathHtml(d.chosenStep)}</div>
                </div>
                <span class="shrink-0 font-mono font-bold ${d.passed ? 'text-emerald-600' : 'text-rose-600'}">
                  ${d.passed ? `OK (${d.mistakes} err)` : 'Offen'}
                </span>
              </div>
            `
              )
              .join('')}
          </div>
        `
            : '';

        return `
        <div onclick="toggleHistoryDetail(${i})" class="surface-soft cursor-pointer p-3 rounded-2xl border border-slate-200/70 hover:border-sky-400 transition">
          <div class="flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="font-kid font-bold text-xs text-slate-800 truncate">${i + 1}. ${formatMathHtml(lg.title)}</div>
              <div class="text-[10px] text-slate-400 mt-0.5">
                ${new Date(lg.ts).toLocaleDateString()} · ${lg.passedCount}/${lg.taskCount} · ⏱️ ${
                  lg.elapsedSec > 0 ? formatTimeMMSS(lg.elapsedSec) : '--:--'
                } (${lg.accuracy}%)
              </div>
            </div>
            <div class="text-right shrink-0">
              <div class="font-kid font-extrabold text-xs text-amber-500">${
                stars > 0 ? '⭐'.repeat(stars) : uiLang === 'zh' ? '⏳ 待评星' : '⏳ Offen'
              }</div>
              <div class="font-mono text-[10px] font-bold text-sky-700">⚡ ${lg.compScore || 0} Pkt</div>
            </div>
          </div>
          ${detailHtml}
        </div>
      `;
      })
      .join('');
    return;
  }

  setText(
    'ui-math-rank-list-lbl',
    rankDimension === 'score'
      ? 'Cloud · Tempo-Effizienz-Rangliste'
      : 'Cloud · Eltern-Sterne Rangliste'
  );

  const map = new Map<string, MathLeaderboardRow>();
  (cloudLeaderboard || []).forEach((item) => {
    if (item && item.room) map.set(item.room, item);
  });
  const myKey = creds.room || 'LOCAL_ME';
  map.set(myKey, {
    room: myKey,
    childName: me.childName,
    totalStars: me.totalStars,
    completedCount: me.completedCount,
    bestTimeSeconds: me.bestTimeSeconds,
    bestCompScore: me.bestCompScore,
    isMe: true,
  });

  let list = Array.from(map.values());
  if (rankDimension === 'score') {
    list = list
      .filter((x) => Number(x.bestCompScore) > 0)
      .sort((a, b) => Number(b.bestCompScore) - Number(a.bestCompScore));
  } else {
    list.sort(
      (a, b) =>
        (Number(b.totalStars) || 0) - (Number(a.totalStars) || 0) ||
        (Number(b.completedCount) || 0) - (Number(a.completedCount) || 0)
    );
  }

  listEl.innerHTML = list
    .map((user, index) => {
      const isMe = Boolean(user.isMe || (creds.room && user.room === creds.room));
      const medal =
        index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`;
      const bestTime = Number(user.bestTimeSeconds) || 0;
      const scoreHtml =
        rankDimension === 'score'
          ? `<div class="font-kid font-extrabold text-xs sm:text-sm text-sky-600">⚡ ${user.bestCompScore || 0} Pkt (${bestTime > 0 ? formatTimeMMSS(bestTime) : '--:--'})</div>`
          : `<div class="font-kid font-extrabold text-xs sm:text-sm text-slate-800">${user.totalStars || 0} ⭐ (${user.completedCount || 0} Aufg.)</div>`;

      return `
      <div class="flex items-center justify-between p-3 rounded-2xl border ${
        isMe
          ? 'lesson-banner-surface bg-sky-50 border-sky-400/60'
          : 'surface-soft bg-slate-50 border-slate-200/60'
      }">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="text-base shrink-0">${medal}</span>
          <span class="font-kid font-bold text-sm truncate ${isMe ? 'text-sky-700' : 'text-slate-700'}">${formatMathHtml(user.childName)}</span>
        </div>
        <div class="shrink-0">${scoreHtml}</div>
      </div>
    `;
    })
    .join('');
}

function playCloudGermanMp3(text: string, rate = 0.92): void {
  if (currentGermanAudio) {
    currentGermanAudio.pause();
    currentGermanAudio.currentTime = 0;
    currentGermanAudio = null;
  }
  const audio = new Audio(`/api/tts?lang=de&text=${encodeURIComponent(text)}`);
  audio.playbackRate = rate < 0.85 ? 0.88 : 1.0;
  currentGermanAudio = audio;
  audio.onended = () => {
    currentGermanAudio = null;
  };
  audio.onerror = () => {
    currentGermanAudio = null;
  };
  void audio.play().catch(() => {
    // ignore autoplay restriction
  });
}

function speakGermanText(text: string, rate = 0.92): void {
  if (!text) return;
  const cleanText = String(text).replace(/□/g, ' Lücke ').replace(/[_]+/g, ' ');
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const voices = window.speechSynthesis.getVoices() || [];
    const deVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('de'));
    if (deVoice && !/MicroMessenger/i.test(navigator.userAgent)) {
      const utter = new SpeechSynthesisUtterance(cleanText);
      utter.voice = deVoice;
      utter.lang = 'de-DE';
      utter.rate = rate;
      utter.onerror = () => playCloudGermanMp3(cleanText, rate);
      window.speechSynthesis.speak(utter);
      return;
    }
  }
  playCloudGermanMp3(cleanText, rate);
}

function speakVocabList(): void {
  const sheet = getActiveSheet();
  const text = (sheet.signalWords || []).map((w) => w.de).join('。 ');
  speakGermanText(text, 0.88);
}

function speakCurrentProblemDe(): void {
  const task = flatTasksList[currentTaskIdx];
  if (!task) return;
  speakGermanText(task.promptDe, 0.9);
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices();
  };
}

function openPdfPreview(): void {
  const sheet = getActiveSheet();
  const code = ensureSheetCode(sheet);
  document.title = `${code} - ${sheet.title}`;
  renderPdfPages();
  byId('print-sheet-container')?.classList.remove('hidden');
}

async function confirmMathPdfPrint(): Promise<void> {
  const sheet = getActiveSheet();
  ensureSheetCode(sheet);
  sheet.printedAt = Date.now();
  await pushToGrowthCore();
  loadWorksheet(currentSheetIdx);
  window.print();
}

function closePdfPreview(): void {
  document.title = DEFAULT_DOC_TITLE;
  byId('print-sheet-container')?.classList.add('hidden');
}

function renderPdfPages(): void {
  const wrapper = byId('print-pages-wrapper');
  if (!wrapper) return;
  const sheet = getActiveSheet();
  const code = ensureSheetCode(sheet);
  renderPdfPagesInto(wrapper, byId('pdf-page-count-badge'), sheet, code);
}

function openImportModal(): void {
  updateDynamicPrompt();
  openModal('import-modal');
}

function updateDynamicPrompt(): void {
  const grade = byId<HTMLSelectElement>('prompt-cfg-grade')?.value || 'Klasse 4 (Zahlenraum bis 1 000 000)';
  const tempo = byId<HTMLSelectElement>('prompt-cfg-tempo')?.value || 'auto';
  const topic =
    byId<HTMLInputElement>('prompt-cfg-topic')?.value.trim() ||
    'Halbschriftlich Rechnen & Sachaufgaben';
  const adaptive = getAdaptiveAnalysis();

  let tempoInstruction = adaptive.promptDirective;
  if (tempo === 'harder') {
    tempoInstruction =
      'Erhöhe die Aufgabenanzahl auf 16-18 Aufgaben (z. B. 14 Rechenaufgaben + 4 Sachaufgaben) und steigere den Anspruch für ~20 Minuten Arbeitszeit.';
  } else if (tempo === 'steady') {
    tempoInstruction =
      'Erstelle genau 15 Aufgaben (12 Rechenaufgaben + 3 Sachaufgaben) für eine Zielzeit von ca. 20 Minuten.';
  } else if (tempo === 'lighter') {
    tempoInstruction =
      'Erstelle 12 fokussierte Aufgaben (9 Rechenaufgaben + 3 Sachaufgaben) zur Festigung der Grundlagen in 20 Minuten.';
  }

  const out = byId<HTMLTextAreaElement>('dynamic-prompt-output');
  if (!out) return;
  out.value = `Du bist ein erfahrener Grundschul-Mathematiklehrer in Deutschland (${grade}).
Schwerpunkt: ${topic}.
Zeit-Steuerung (Ziel ~20 Minuten): ${tempoInstruction}

Wichtige Regeln:
1. Aufgabenblätter (title, signalWords, promptDe, promptEn) sollen rein auf Deutsch + Englisch (DE + EN) formuliert sein (ohne chinesische Zeichen im Aufgabentext).
2. Für Klecksaufgaben verwende das Zeichen □ (z. B. 14□ · 4 = 588).
3. Gib für jede Aufgabe ein dreisprachiges Erklärungsfeld "hintObj" ("de", "en", "zh") sowie 2-3 "stepOptions" und optionale gleichwertige Antworten "altAnswers" zurück.
4. Antworte ausschließlich mit reinem JSON (ohne Markdown-Codeblock):
{
  "title": "${grade} · ${topic}",
  "grade": "${grade}",
  "targetMinutes": 20,
  "signalWords": [
    { "de": "Deutsches Signalwort", "en": "English meaning & strategy" }
  ],
  "partA": [
    {
      "id": "a1",
      "tag": "Rechenvorteil",
      "promptDe": "a) 18 · 1020 = _____",
      "promptEn": "Split 1020 into 1000 + 20.",
      "hintObj": { "de": "18 · 1000 + 18 · 20", "en": "18 · 1000 + 18 · 20", "zh": "拆成 1000 + 20 分别相乘" },
      "stepOptions": [
        { "text": "18 · 1000 = 18 000 & 18 · 20 = 360", "correct": true },
        { "text": "18 · 100 = 1800", "correct": false }
      ],
      "answer": "18360",
      "altAnswers": ["18 360"]
    }
  ],
  "partB": [
    {
      "id": "b1",
      "tag": "Zwei Schritte",
      "promptDe": "1) Deutsche Sachaufgabe...",
      "promptEn": "1) English translation...",
      "hintObj": { "de": "Erklärung auf Deutsch", "en": "Explanation in English", "zh": "中文解题提示" },
      "stepOptions": [
        { "text": "1) Schritt 1  2) Schritt 2", "correct": true },
        { "text": "Falscher Ansatz", "correct": false }
      ],
      "answer": "100",
      "altAnswers": []
    }
  ]
}`;
}

function copyDynamicPrompt(): void {
  const ta = byId<HTMLTextAreaElement>('dynamic-prompt-output');
  if (!ta) return;
  ta.select();
  if (navigator.clipboard?.writeText) {
    void navigator.clipboard.writeText(ta.value).catch(() => {
      document.execCommand('copy');
    });
  } else {
    document.execCommand('copy');
  }
  showToast(uiLang === 'zh' ? '📋 提示词已复制！' : '📋 Prompt copied!');
}

async function applyParsedWorksheet(parsed: ParsedWorksheetInput): Promise<void> {
  const partA = Array.isArray(parsed.partA) ? parsed.partA : [];
  const partB = Array.isArray(parsed.partB) ? parsed.partB : [];
  if (partA.length === 0 && partB.length === 0) {
    throw new Error('Missing partA / partB');
  }

  await syncWithGrowthCore();

  const cleanTitle = (parsed.title || 'AI Custom Worksheet').trim();
  const taskSig = [...partA.map((x) => x.promptDe), ...partB.map((x) => x.promptDe)].join('|');
  const existingIdx = sheetsData.findIndex((s) => {
    if (!s.isCustom) return false;
    const sSig = [
      ...(s.partA || []).map((x) => x.promptDe),
      ...(s.partB || []).map((x) => x.promptDe),
    ].join('|');
    return sSig === taskSig;
  });

  const genCode =
    existingIdx >= 0
      ? sheetsData[existingIdx].sheetCode || generateNextDateSheetCode('MA')
      : generateNextDateSheetCode('MA');

  const newSheet: MathWorksheet = {
    id: existingIdx >= 0 ? sheetsData[existingIdx].id : 'math_custom_' + Date.now(),
    sheetCode: genCode,
    title: cleanTitle,
    grade: parsed.grade || 'Klasse 4',
    targetMinutes: Number(parsed.targetMinutes) || 20,
    isCustom: true,
    signalWords: Array.isArray(parsed.signalWords) ? parsed.signalWords : [],
    partA: partA.map(
      (x, i): MathTask => ({
        id: x.id || `ca_${i + 1}`,
        tag: x.tag || 'Rechnen',
        promptDe: x.promptDe || '',
        promptEn: x.promptEn || '',
        hintObj: x.hintObj || { de: x.hintDe || '', en: x.hintEn || '', zh: '' },
        stepOptions:
          Array.isArray(x.stepOptions) && x.stepOptions.length > 0
            ? x.stepOptions
            : [{ text: 'Rechenweg auf Blatt notiert', correct: true }],
        answer: String(x.answer ?? ''),
        altAnswers: Array.isArray(x.altAnswers) ? x.altAnswers : [],
      })
    ),
    partB: partB.map(
      (x, i): MathTask => ({
        id: x.id || `cb_${i + 1}`,
        tag: x.tag || 'Sachaufgabe',
        promptDe: x.promptDe || '',
        promptEn: x.promptEn || '',
        hintObj: x.hintObj || { de: x.hintDe || '', en: x.hintEn || '', zh: '' },
        stepOptions:
          Array.isArray(x.stepOptions) && x.stepOptions.length > 0
            ? x.stepOptions
            : [{ text: 'Frage - Rechnung - Antwort', correct: true }],
        answer: String(x.answer ?? ''),
        altAnswers: Array.isArray(x.altAnswers) ? x.altAnswers : [],
      })
    ),
  };

  if (existingIdx >= 0) {
    sheetsData.splice(existingIdx, 1);
  }
  sheetsData.unshift(newSheet);

  await pushToGrowthCore();
  loadWorksheet(0);
  closeModal('import-modal');
  showToast(
    uiLang === 'zh'
      ? `✨ 已保存训练单 [${newSheet.sheetCode}] 并同步云端！`
      : `✨ [${newSheet.sheetCode}] gespeichert!`
  );
  openPdfPreview();
}

async function pasteMathJsonFromClipboard(): Promise<void> {
  const text = await readClipboardText();
  const ta = byId<HTMLTextAreaElement>('json-paste-input');
  if (text && ta) {
    ta.value = text;
    previewMathJsonInput();
    showToast(uiLang === 'zh' ? '📥 已从剪贴板粘贴' : '📥 Pasted from clipboard');
  } else {
    showToast(uiLang === 'zh' ? '请手动粘贴 JSON 内容' : 'Please paste manually');
  }
}

function previewMathJsonInput(): void {
  const box = byId('math-json-preview');
  if (!box) return;
  const raw = byId<HTMLTextAreaElement>('json-paste-input')?.value.trim() || '';
  if (!raw) {
    box.classList.add('hidden');
    return;
  }
  const res = extractJsonFromAiOutput<ParsedWorksheetInput>(raw);
  box.classList.remove('hidden');
  const aLen = Array.isArray(res.data?.partA) ? res.data.partA.length : 0;
  const bLen = Array.isArray(res.data?.partB) ? res.data.partB.length : 0;
  if (!res.ok || aLen + bLen === 0) {
    box.className = 'px-3 py-2 rounded-xl text-xs font-bold bg-rose-50 border border-rose-200 text-rose-700';
    box.textContent =
      uiLang === 'zh'
        ? '⚠️ JSON 尚未完整或缺少 partA / partB 题目'
        : '⚠️ JSON incomplete or missing partA / partB';
    return;
  }
  const title = res.data?.title || 'Arbeitsblatt';
  box.className = 'px-3 py-2 rounded-xl text-xs font-bold bg-emerald-50 border border-emerald-200 text-emerald-800';
  box.textContent =
    uiLang === 'zh'
      ? `✅ 校验通过：「${title}」· A卷 ${aLen} 题 · B卷 ${bLen} 题`
      : `✅ Ready: "${title}" · Part A ${aLen} · Part B ${bLen}`;
}

async function importFromJsonText(): Promise<void> {
  const ta = byId<HTMLTextAreaElement>('json-paste-input');
  const raw = ta?.value.trim() || '';
  if (!raw) {
    showToast(uiLang === 'zh' ? '⚠️ 请先粘贴 JSON 数据！' : '⚠️ Please paste JSON first!');
    return;
  }
  try {
    const extracted = extractJsonFromAiOutput<ParsedWorksheetInput>(raw);
    if (!extracted.ok || !extracted.data) throw new Error('Invalid JSON');
    await applyParsedWorksheet(extracted.data);
    if (ta) ta.value = '';
    byId('math-json-preview')?.classList.add('hidden');
  } catch {
    showToast(uiLang === 'zh' ? '❌ JSON 格式无效，请重新复制' : '❌ Invalid JSON format');
  }
}

function openLibraryModal(): void {
  const searchInp = byId<HTMLInputElement>('library-search-input');
  if (searchInp) searchInp.value = '';
  renderLibraryList();
  openModal('library-modal');
}

function renderLibraryList(): void {
  const kw = (byId<HTMLInputElement>('library-search-input')?.value || '').trim().toLowerCase();
  const container = byId('library-list-container');
  if (!container) return;
  container.innerHTML = '';

  sheetsData.forEach((s, idx) => {
    const code = ensureSheetCode(s);
    if (kw && !code.toLowerCase().includes(kw) && !String(s.title || '').toLowerCase().includes(kw)) {
      return;
    }
    const count = (s.partA?.length || 0) + (s.partB?.length || 0);
    const printedBadge = s.printedAt
      ? `<span class="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 font-bold shrink-0">🖨️ ${new Date(s.printedAt).toLocaleDateString()}</span>`
      : '';
    const row = document.createElement('div');
    row.className = `p-3 rounded-2xl border flex items-center justify-between gap-2 ${
      idx === currentSheetIdx
        ? 'lesson-banner-surface bg-sky-50 border-sky-500'
        : 'surface-card bg-white border-slate-200'
    }`;
    row.innerHTML = `
      <div onclick="loadWorksheet(${idx}); closeModal('library-modal');" class="min-w-0 flex-1 cursor-pointer">
        <div class="flex items-center gap-1.5 flex-wrap">
          <span class="px-1.5 py-0.5 rounded bg-slate-900 text-white font-mono text-[10px] font-black shrink-0">${code}</span>
          <span class="font-kid font-extrabold text-sm text-slate-800 truncate">${formatMathHtml(s.title)}</span>
          ${printedBadge}
        </div>
        <div class="text-[11px] text-slate-400 mt-0.5">${formatMathHtml(s.grade || 'Klasse 4')} · ${count} Aufgaben · Ziel ${s.targetMinutes || 20} min</div>
      </div>
      <div class="flex items-center gap-1.5 shrink-0">
        <button type="button" onclick="loadWorksheet(${idx}); closeModal('library-modal');" class="px-3 py-1.5 rounded-xl bg-sky-600 text-white text-xs font-bold">
          ${uiLang === 'zh' ? '读档' : uiLang === 'en' ? 'Load' : 'Laden'}
        </button>
        <button type="button" onclick="deleteWorksheetFromLibrary(${idx})" class="px-2.5 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-bold hover:bg-rose-100" title="${uiLang === 'zh' ? '删除此试卷' : 'Löschen'}">🗑️</button>
      </div>
    `;
    container.appendChild(row);
  });
}

async function deleteWorksheetFromLibrary(idx: number): Promise<void> {
  const target = sheetsData[idx];
  if (!target) return;
  if (sheetsData.length <= 1) {
    showToast(
      uiLang === 'zh' ? '⚠️ 书库至少需保留 1 份训练单！' : '⚠️ Mindestens 1 Blatt muss bleiben!'
    );
    return;
  }
  if (!target.isCustom && target.sheetCode) {
    if (!hiddenDefaultSheetCodes.includes(target.sheetCode)) {
      hiddenDefaultSheetCodes.push(target.sheetCode);
    }
  }
  sheetsData.splice(idx, 1);
  if (currentSheetIdx >= sheetsData.length) currentSheetIdx = 0;
  await pushToGrowthCore();
  loadWorksheet(currentSheetIdx);
  renderLibraryList();
  showToast(
    uiLang === 'zh' ? '🗑️ 已删除该训练单并同步云端' : '🗑️ Gelöscht & Cloud synchronisiert'
  );
}

async function restoreDefaultSheets(): Promise<void> {
  hiddenDefaultSheetCodes = [];
  const customOnly = sheetsData.filter((s) => s.isCustom);
  sheetsData = [...customOnly, ...cloneDefaultSheets([])];
  await pushToGrowthCore();
  loadWorksheet(currentSheetIdx);
  renderLibraryList();
  showToast(
    uiLang === 'zh' ? '✅ 已恢复全部内置训练单' : '✅ Standard-Blätter wiederhergestellt'
  );
}

async function deduplicateWorksheets(): Promise<void> {
  const seen = new Set<string>();
  const before = sheetsData.length;
  sheetsData = sheetsData.filter((s) => {
    if (!s.isCustom) return true;
    const sig = [
      ...(s.partA || []).map((x) => x.promptDe),
      ...(s.partB || []).map((x) => x.promptDe),
    ].join('|');
    const key = sig || s.title;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const removed = before - sheetsData.length;
  currentSheetIdx = 0;
  await pushToGrowthCore();
  loadWorksheet(0);
  renderLibraryList();
  showToast(
    uiLang === 'zh'
      ? `🧹 已清理合并 ${removed} 份重复训练单，云空间已释放！`
      : `🧹 ${removed} doppelte Blätter entfernt!`
  );
}

function openModal(id: string): void {
  byId(id)?.classList.remove('hidden');
}

function closeModal(id: string): void {
  byId(id)?.classList.add('hidden');
}

function showToast(msg: string): void {
  const el = byId('toast-message');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  if (toastTimer !== null) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
}

async function initApp(): Promise<void> {
  await syncWithGrowthCore();
  applyUiLanguage();
  applyEyeMode();
  setText('ui-sound-icon', soundEnabled ? '🔊' : '🔇');
  updateHeaderStars();
  loadWorksheet(0);
  updateTimingDashboard();
  updateDynamicPrompt();

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      void (async () => {
        const prevCount = sheetsData.length;
        await syncWithGrowthCore();
        if (sheetsData.length !== prevCount) {
          loadWorksheet(0);
        }
      })();
    }
  });
}

// Expose all inline HTML event handlers onto window (required for Vite ES modules)
Object.assign(window, {
  cycleUiLang,
  toggleSoundEffect,
  cycleEyeMode,
  openImportModal,
  openRankModal,
  openLibraryModal,
  switchNextSheet,
  openPdfPreview,
  startFocusTimerMode,
  enterCheckingStage,
  toggleVocabDrawer,
  speakVocabList,
  backToOverview,
  speakCurrentProblemDe,
  verifyCurrentTask,
  appendMathKey,
  backspaceMathKey,
  clearMathKey,
  nextCheckingTask,
  redoCurrentTask,
  prevCheckingTask,
  finishFocusTimerAndCheck,
  cancelFocusTimer,
  openModal,
  closeModal,
  saveSessionRecord,
  switchMathRankTab,
  updateDynamicPrompt,
  copyDynamicPrompt,
  pasteMathJsonFromClipboard,
  previewMathJsonInput,
  importFromJsonText,
  restoreDefaultSheets,
  deduplicateWorksheets,
  manualSyncCloudSheets,
  renderLibraryList,
  confirmMathPdfPrint,
  closePdfPreview,
  selectStepOption,
  toggleHistoryDetail,
  loadWorksheet,
  deleteWorksheetFromLibrary,
});

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', () => {
    void initApp();
  });
} else {
  void initApp();
}
