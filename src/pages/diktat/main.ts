import '@styles/app.css';
import '@styles/diktat.css';
import {
  GrowthCore,
  escapeHtml,
  extractJsonFromAiOutput,
  readClipboardText,
  registerServiceWorker,
  type LangCode,
} from '@core/index';
import {
  AI_PROMPT_TEXT,
  DEFAULT_VOCAB_LIST,
  analyzePassageMetrics,
  calcCompetitionScore,
  cloneDefaultPassages,
  defaultPassages,
} from './passages';
import {
  DEFAULT_PAGE_TITLE,
  HANDWRITING_FONT_LABELS,
  buildLineaturRowHtml,
  getHandwritingClasses,
  sanitizeFileTitle,
  wrapTextToLines,
} from './print';
import type {
  DiktatLeaderboardRow,
  DiktatModuleStorage,
  DiktatPassage,
  DiktatSessionLog,
  DiktatState,
  DiktatSummary,
  EyeMode,
  HandwritingStyle,
  HighlightRule,
  LineaturMode,
  ParsedPassageInput,
  RankDimension,
  TraceMode,
  VocabItem,
} from './types';

registerServiceWorker();

const LOCAL_DIKTAT_STORAGE_KEY = 'accompanying_diktat_local_v2';
const LEGACY_MOD_STORAGE_KEY = 'accompanying_mod_diktat_v1';
const ROOM_GUARD_KEY = 'accompanying_diktat_room_guard';
const EYE_MODE_KEY = 'accompanying_eye_mode';

let passagesData: DiktatPassage[] = cloneDefaultPassages();

const state: DiktatState = {
  uiLang: 'zh',
  eyeMode: 'sepia',
  currentPassageIdx: 0,
  currentStep: 1,
  currentSentenceIdx: 0,
  checkSentenceIdx: 0,
  handwritingStyle: 'cursiveDE',
  lineaturMode: '3',
  traceMode: 'trace',
  speechRate: 0.9,
  chunkMode: false,
  speakPunctuation: true,
  playStatus: 'idle',
  hiddenDefaultCodes: [],
  readSecondsRemaining: 120,
  readTimerInterval: null,
  dictationTimerActive: false,
  dictationSeconds: 0,
  dictationTimerInterval: null,
  childName: 'Ich / 我',
  bestTimeSeconds: 0,
  bestCompScore: 0,
  leaderboardOptIn: false,
  rankDimension: 'stars',
  cloudLeaderboard: [],
  sessionLogs: [],
  vocabList: DEFAULT_VOCAB_LIST.map((v) => ({ ...v })),
};

let chunkTimer: ReturnType<typeof setTimeout> | null = null;
let currentAudioPlayer: HTMLAudioElement | null = null;
let currentUtterance: SpeechSynthesisUtterance | null = null;
let playbackSessionId = 0;
let activeSpeechQueue: string[] = [];
let activeQueueIndex = 0;
let currentSpokenText = '';
let currentSpokenCharIndex = 0;
let currentSegmentOnFinished: (() => void) | null = null;
let pausedRemainingSpeechText = '';
let speechStartedAt = 0;
const ttsBlobCache = new Map<string, string>();
let toastTimeout: ReturnType<typeof setTimeout> | null = null;

function byId<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

function setText(id: string, text: string): void {
  const el = byId(id);
  if (el) el.textContent = text;
}

function setHtml(id: string, html: string): void {
  const el = byId(id);
  if (el) el.innerHTML = html;
}

function getCurrentPassage(): DiktatPassage {
  return passagesData[state.currentPassageIdx] || passagesData[0];
}

function generateNextDateDocCode(prefix = 'DE'): string {
  const d = new Date();
  const datePart = `${String(d.getFullYear()).slice(-2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const dayPrefix = `${prefix}-${datePart}-`;
  let maxSeq = 0;

  passagesData.forEach((p) => {
    if (p && typeof p.docCode === 'string' && p.docCode.startsWith(dayPrefix)) {
      const seqNum = parseInt(p.docCode.slice(dayPrefix.length), 10);
      if (!Number.isNaN(seqNum) && seqNum > maxSeq) maxSeq = seqNum;
    }
  });
  (state.sessionLogs || []).forEach((lg) => {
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

interface LocalBackupResult {
  vocabList: VocabItem[];
  customPassages: DiktatPassage[];
  hiddenDefaultCodes: string[];
  sessionLogs: DiktatSessionLog[];
  bestTimeSeconds: number;
  bestCompScore: number;
  leaderboardOptIn: boolean;
}

function loadLocalDiktatBackup(): LocalBackupResult {
  const merged: LocalBackupResult = {
    vocabList: [],
    customPassages: [],
    hiddenDefaultCodes: [],
    sessionLogs: [],
    bestTimeSeconds: 0,
    bestCompScore: 0,
    leaderboardOptIn: false,
  };
  [LOCAL_DIKTAT_STORAGE_KEY, LEGACY_MOD_STORAGE_KEY].forEach((k) => {
    try {
      const raw = localStorage.getItem(k);
      if (!raw) return;
      const obj = JSON.parse(raw) as DiktatModuleStorage;
      if (Array.isArray(obj.vocabList)) merged.vocabList.push(...obj.vocabList);
      if (Array.isArray(obj.customPassages)) merged.customPassages.push(...obj.customPassages);
      if (Array.isArray(obj.hiddenDefaultCodes)) merged.hiddenDefaultCodes.push(...obj.hiddenDefaultCodes);
      if (Array.isArray(obj.sessionLogs)) merged.sessionLogs.push(...obj.sessionLogs);
      if (typeof obj.leaderboardOptIn === 'boolean') merged.leaderboardOptIn = obj.leaderboardOptIn;
      if (Number(obj.bestCompScore) > 0) {
        merged.bestCompScore = Math.max(merged.bestCompScore, Number(obj.bestCompScore));
      }
      if (Number(obj.bestTimeSeconds) > 0) {
        merged.bestTimeSeconds =
          merged.bestTimeSeconds > 0
            ? Math.min(merged.bestTimeSeconds, Number(obj.bestTimeSeconds))
            : Number(obj.bestTimeSeconds);
      }
    } catch {
      // ignore malformed cache
    }
  });
  return merged;
}

function saveLocalDiktatBackup(): void {
  try {
    const customPassages = passagesData.filter((p) => p.isCustom);
    const me = getMyDiktatSummary();
    const payload: DiktatModuleStorage = {
      vocabList: state.vocabList,
      bestTimeSeconds: me.bestTimeSeconds,
      bestCompScore: me.bestCompScore,
      leaderboardOptIn: Boolean(state.leaderboardOptIn),
      customPassages: customPassages.slice(0, 80),
      hiddenDefaultCodes: Array.from(new Set(state.hiddenDefaultCodes || [])),
      sessionLogs: (state.sessionLogs || []).slice(0, 60),
      updatedAt: Date.now(),
    };
    localStorage.setItem(LOCAL_DIKTAT_STORAGE_KEY, JSON.stringify(payload));
    localStorage.setItem(LEGACY_MOD_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore quota errors
  }
}

async function forceManualCloudSync(): Promise<void> {
  await syncWithGrowthCore(true);
  loadPassage(state.currentPassageIdx);
  setText('vocab-count-badge', String(state.vocabList.length));
  renderVocabList();
  renderLibraryList();
  showToast(
    state.uiLang === 'de'
      ? '☁️ Alle Texte & Wörter synchronisiert!'
      : '☁️ 所有本地短文与生词已成功同步至云端 KV！'
  );
}

function toggleUiLanguage(): void {
  state.uiLang = state.uiLang === 'zh' ? 'de' : 'zh';
  applyUiLanguage();
  loadPassage(state.currentPassageIdx);
  renderVocabList();
  renderLeaderboard();
  renderLibraryList();
  if (state.currentStep === 4) renderCheckSentence();
}

function applyUiLanguage(): void {
  const de = state.uiLang === 'de';
  setText('ui-lang-switch', de ? '中文' : 'DE');
  setText('ui-app-subtitle', de ? 'Rechtschreibung & Diktat' : '德语自助听写助手');
  setText('ui-btn-import', de ? 'Import' : '导入');

  setText('ui-step-1', de ? 'Lesen' : '阅读');
  setText('ui-step-2', de ? 'Schreiben' : '抄写');
  setText('ui-step-3', de ? 'Diktat' : '听写');
  setText('ui-step-4', de ? 'Prüfen' : '自查');
  setText('ui-step-5', de ? 'Fertig' : '确认');

  setText('ui-today-label', de ? 'Aktueller Text' : '当前练习短文');
  setText('ui-import-pill', de ? '+ Neuer Text' : '+ 导入新短文');
  setText('ui-timer-label', de ? 'Lesezeit' : '通读建议');
  setText('ui-library-btn', de ? `Texte (${passagesData.length})` : `书库 (${passagesData.length})`);
  setHtml(
    'ui-read-heading',
    de
      ? '<i class="fa-solid fa-glasses text-brand-500"></i> Lies den Text genau und achte auf Farben'
      : '<i class="fa-solid fa-glasses text-brand-500"></i> 先通读全文，留意彩色标记'
  );
  setText('ui-legend-btn', de ? 'Farben?' : '标记说明?');
  setHtml(
    'ui-legend-nomen',
    de
      ? '<span class="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-bold">Blau</span> Nomen schreibt man groß'
      : '<span class="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-bold">蓝色</span> 名词首字母必须大写 (Nomen groß)'
  );
  setHtml(
    'ui-legend-rule',
    de
      ? '<span class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-bold">Rot</span> Doppel-Konsonanten / tz / ck'
      : '<span class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-bold">红色</span> 双写辅音 / 特殊拼写 (Doppel-Konsonanten / tz / ck)'
  );
  setText('ui-tts-hint', de ? 'Deutsche Aussprache anhören' : '听一听标准德语发音');
  setText('ui-read-aloud', de ? 'Vorlesen' : '朗读试听');
  setText('ui-focus-heading', de ? 'Lernwörter · Silben & Strategien' : '重点易错词 · 音节与拼写策略');
  setHtml(
    'ui-quiz-heading',
    de
      ? '<i class="fa-solid fa-lightbulb text-amber-500"></i> Alles verstanden? Quiz-Frage:'
      : '<i class="fa-solid fa-lightbulb text-amber-500"></i> 读懂了吗？答对这题继续'
  );
  setText('ui-next-step2', de ? 'Weiter zum Abschreiben' : '读懂了，进入手写体抄写');

  setHtml(
    'ui-copy-heading',
    de
      ? '<i class="fa-solid fa-pen-nib text-sky-600"></i> Schönschrift & Abschreiben'
      : '<i class="fa-solid fa-pen-nib text-sky-600"></i> 德国小学手写体抄写'
  );
  setText('opt-trace-gray', de ? 'Nachspur-Schrift (Grau)' : '浅灰描红体');
  setText('opt-trace-solid', de ? 'Vorlage (Dunkel)' : '实色对照体');
  setHtml(
    'ui-copy-desc',
    de
      ? 'Jede Zeile hat direkt darunter eine freie Schreibzeile. Klicke unten für das <strong>A4 PDF-Arbeitsblatt</strong>.'
      : '每行范字紧跟一行空白格，长文完整不截断！点击下方可导出<strong>完整抄写 + 独立听写 A4 练习纸 PDF</strong>。'
  );
  setText('ui-pdf-btn', de ? 'A4 PDF-Arbeitsblatt öffnen & drucken' : '预览并导出配套 PDF 练习纸（含四线格）');
  setText('ui-preview-title', de ? 'Zeilen-Vorschau' : '按宽度自动折行预览');
  setText('ui-preview-sub', de ? 'Vorlage + freie Zeile' : '一行范字 · 紧跟一行空行');
  setText('ui-back-1', de ? 'Zurück' : '返回阅读');
  setText('ui-next-step3', de ? 'Weiter zum Diktat' : '抄写完成，开始白屏听写');

  setText('ui-back-2', de ? 'Zurück' : '返回抄写');
  setText('ui-dictation-hint', de ? 'Schreibe auf Seite 2 (Teil 2: Diktat)' : '请在 A4 练习单第 2 部分“听写区”工整书写');
  setText('ui-replay-label', de ? 'Satz neu starten' : '从头重听本句');
  setText('speed-normal', de ? 'Normal' : '正常语速');
  setText('speed-slow', de ? 'Langsam' : '慢速清晰');
  setText(
    'ui-chunk-label',
    de
      ? `Sinnabschnitte: ${state.chunkMode ? 'AN' : 'AUS'}`
      : `长句意群断句：${state.chunkMode ? '开' : '关'}`
  );
  setText(
    'ui-punct-label',
    de
      ? `Satzzeichen: ${state.speakPunctuation ? 'AN' : 'AUS'}`
      : `读出标点：${state.speakPunctuation ? '开' : '关'}`
  );
  setText('ui-prev-sent', de ? 'Zurück' : '上一句');
  setText('ui-next-sent', de ? 'Nächster' : '下一句');
  setText('ui-finish-dict', de ? 'Fertig! Jetzt selbst prüfen' : '全部写完了，进入自查');
  if (!state.dictationTimerActive) {
    setText('dictation-timer-text', de ? 'Stoppuhr starten' : '开启计时挑战');
  }
  updatePlayButtonVisual();

  setHtml(
    'ui-check-heading',
    de
      ? '<i class="fa-solid fa-magnifying-glass text-indigo-600"></i> Detektiv-Check · Satz für Satz'
      : '<i class="fa-solid fa-magnifying-glass text-indigo-600"></i> 拼写小侦探 · 分句自查'
  );
  setText(
    'ui-check-desc',
    de
      ? 'Vergleiche genau und verbessere Fehler mit einem Farbstift.'
      : '不要只扫一眼！请逐句对照屏幕和练习纸，用彩笔订正发现的错误。'
  );
  setText('ui-check-listen', de ? 'Anhören' : '听本句');
  setText('ui-check-prev-lbl', de ? 'Vorheriger Satz' : '上一句');
  setText('ui-check-next-lbl', de ? 'Nächster Satz' : '下一句');
  setText(
    'ui-add-vocab-hint',
    de ? 'Fehlerwort antippen zum Speichern:' : '哪几个词写错了？点击收录进生词本（自动永久保存）：'
  );
  setText('ui-checklist-title', de ? '3 Schritte Detektiv-Check' : '自查三步任务（完成请打勾）');
  setHtml(
    'ui-chk-1',
    de
      ? '1. Alle <strong>Nomen</strong> großgeschrieben?'
      : '1. 检查所有<strong>名词 (Nomen)</strong> 首字母都大写了吗？'
  );
  setHtml(
    'ui-chk-2',
    de
      ? '2. <strong>Doppel-Konsonanten</strong> (<code class="text-rose-600 font-bold">tt, ll, mm</code>) geprüft?'
      : '2. 检查<strong>双写辅音</strong> (如 <code class="text-rose-600 font-bold">tt, ll, mm</code>) 没漏写吧？'
  );
  setHtml(
    'ui-chk-3',
    de
      ? '3. Satzanfänge & <strong>Satzzeichen</strong> (. ! ?) da?'
      : '3. 句首大写和句末<strong>标点符号</strong> (. ! ?) 齐全吗？'
  );
  setText('ui-back-3', de ? 'Zurück' : '返回听写');
  setText('ui-next-step5', de ? 'Prüfung fertig · Protokoll speichern' : '自查完成，保存学习记录');

  setText('ui-done-heading', de ? 'Super gemacht! Diktat abgeschlossen!' : '太棒了！完成了五步听写练习');
  setText(
    'ui-done-desc',
    de
      ? 'Mach jetzt den Check-in bei deinen Aufgaben und zeige das Blatt deinen Eltern!'
      : '请记得去「每日冒险任务」打卡，并喊爸爸妈妈批改练习纸哦！'
  );
  setHtml(
    'ui-parent-check-title',
    de
      ? '<i class="fa-solid fa-clipboard-check text-brand-600"></i> Lernprotokoll'
      : '<i class="fa-solid fa-clipboard-check text-brand-600"></i> 本次听写学习小结'
  );
  setText('ui-orig-ref-label', de ? 'Originaltext:' : '标准原文参考：');
  setText('ui-parent-add-label', de ? 'Fehlerwort zur Wortliste hinzufügen:' : '补充漏掉的错词（自动存入生词本）：');
  const missedWordInput = byId<HTMLInputElement>('parent-missed-word');
  if (missedWordInput) {
    missedWordInput.placeholder = de ? 'Deutsches Wort eingeben...' : '输入写错的德语单词...';
  }
  setText('ui-btn-add-word', de ? '+ Merken' : '+ 加入');
  setHtml(
    'ui-remind-title',
    de
      ? '<i class="fa-solid fa-bell text-amber-600"></i> Nächste Schritte:'
      : '<i class="fa-solid fa-bell text-amber-600"></i> 下一步行动提醒：'
  );
  setHtml(
    'ui-remind-body',
    de
      ? '1. Speichere zuerst dein Lernprotokoll (Eltern bewerten später in der Eltern-Zentrale);<br>2. Gehe zu <strong>Aufgaben</strong> für deinen Check-in und zeige das Blatt Mama oder Papa!'
      : '1. 点击下方保存本次听写记录（家长稍后可在「家长管理台」查看完成度并补打星级评分）；<br>2. 前往<strong>「每日冒险任务」</strong>提交听写打卡，并请爸爸妈妈核对纸质练习单！'
  );
  setText('ui-save-and-checkin', de ? 'Speichern & zu den Aufgaben gehen' : '保存记录并前往任务列表打卡');
  setText('ui-back-4', de ? 'Zurück' : '返回自查');
  setText('ui-confirm-reward', de ? 'Nur Protokoll speichern' : '仅保存学习记录并返回');

  setText('ui-lib-modal-title', de ? '📚 Text-Bibliothek & Druck-Archiv' : '📚 练习短文书库与编号读档');
  setText(
    'ui-lib-modal-sub',
    de ? 'Nach Datum-Nummer laden, wiederholen & löschen' : '日期+编号防重 · 支持读档、回调及删除任意篇目'
  );
  setText('ui-restore-btn-txt', de ? 'Standard' : '恢复内置');
  setText('ui-force-sync-btn', de ? 'Sync' : '同步云端');
  const libSearch = byId<HTMLInputElement>('library-search-input');
  if (libSearch) {
    libSearch.placeholder = de
      ? 'Nummer (z. B. DE-261216-01) oder Titel...'
      : '搜索日期编号 (如 DE-261216-01) 或篇目标题...';
  }

  setText('ui-vocab-title', de ? 'Mein Lernwörterbuch' : '我的易错生词本');
  setText('ui-vocab-sub', de ? 'Schwierige Wörter üben & merken (Gespeichert)' : '按音节记忆，攻克拼写难点（永久同步）');

  setText('ui-rank-title', de ? 'Deutsch Diktat · Ehrenliste' : '德语听写专项荣誉榜');
  setText('ui-rank-sub', de ? 'Gewichtet nach Länge & Schwierigkeit' : '篇幅与难度科学加权 · 与日常金币完全分离');
  setText('ui-rank-pts-lbl', de ? 'Eltern-Sterne Gesamt' : '家长评星总计');
  setText('ui-rank-time-lbl', de ? 'Best-Leistungswert' : '最佳竞赛效能分');
  setHtml(
    'ui-formula-note',
    de
      ? '📐 <strong>Formel:</strong> Leistungswert = Wörter/Min × Schwierigkeit (1,0–1,5x) × Textlänge. Längere Texte bringen mehr Punkte!'
      : '📐 <strong>科学加权公式：</strong>竞赛效能分 = 有效词速(词/分) × 文章难度系数(1.0~1.5x) × 篇幅耐力系数，挑战长难文更有优势！'
  );
  setText('rank-tab-stars', de ? '⭐ Eltern-Sterne' : '⭐ 家长评星累计榜');
  setText('rank-tab-speed', de ? '⚡ Leistungs-Ranking' : '⚡ 竞赛效能加权榜');
  setText('ui-rank-parent-link', de ? 'Einstellungen ➔' : '设置 ➔');

  setText('ui-imp-title', de ? 'Lesetext importieren' : '导入德语阅读材料');
  setText(
    'ui-imp-sub',
    de ? 'KI-Prompt kopieren & JSON einfügen (0 API-Kosten)' : '复制 AI 提示词生成 JSON 导入（零 API 消耗）'
  );
  setText(
    'ui-json-tip-title',
    de ? '💡 KI-Prompt → JSON (mit jeder kostenlosen KI-App)' : '💡 AI 提示词转 JSON（支持任意免费 AI 工具）'
  );
  setText('ui-btn-copy-prompt', de ? '📋 Prompt kopieren' : '📋 复制提示词');
  setHtml(
    'ui-json-tip-steps',
    de
      ? '1. Klicke rechts auf „Prompt kopieren“;<br>2. Sende Foto oder Text + Prompt an eine kostenlose KI-App (ChatGPT / Gemini / Doubao);<br>3. Kopiere das JSON-Ergebnis hier hinein (automatische Cloud-Synchronisation):'
      : '1. 点击右上角「复制提示词」；<br>2. 打开任意免费 AI（ChatGPT / Gemini / 豆包 / Kimi 等），上传练习册照片或粘贴课文并发送提示词；<br>3. 将 AI 生成的 JSON 代码粘贴到下方导入即可（自动同步云端 KV）：'
  );
  const jsonInput = byId<HTMLTextAreaElement>('json-paste-input');
  if (jsonInput) {
    jsonInput.placeholder = de
      ? 'KI-JSON hier einfügen, z.B.: {"title":"...","sentences":[...]}'
      : '请粘贴 AI 生成的 JSON 内容，例如：{"title":"...","sentences":[...]}';
  }
  setHtml(
    'ui-btn-parse-json',
    de
      ? '<i class="fa-solid fa-file-code"></i> JSON speichern & synchronisieren'
      : '<i class="fa-solid fa-file-code"></i> 解析 JSON 并云端同步'
  );
}

async function syncWithGrowthCore(forcePush = false): Promise<void> {
  const creds = GrowthCore.getCredentials();
  const guardRoom = localStorage.getItem(ROOM_GUARD_KEY);
  if (creds.room && guardRoom !== creds.room) {
    localStorage.removeItem(LOCAL_DIKTAT_STORAGE_KEY);
    localStorage.removeItem(LEGACY_MOD_STORAGE_KEY);
    state.sessionLogs = [];
    state.hiddenDefaultCodes = [];
    localStorage.setItem(ROOM_GUARD_KEY, creds.room);
  }

  const localBackup = loadLocalDiktatBackup();
  if (localBackup.vocabList.length > 0) {
    const vMap = new Map<string, VocabItem>();
    [...localBackup.vocabList, ...state.vocabList].forEach((v) => {
      if (v && v.word) vMap.set(v.word.toLowerCase(), v);
    });
    state.vocabList = Array.from(vMap.values());
  }
  if (localBackup.bestTimeSeconds > 0) {
    state.bestTimeSeconds =
      state.bestTimeSeconds > 0
        ? Math.min(state.bestTimeSeconds, localBackup.bestTimeSeconds)
        : localBackup.bestTimeSeconds;
  }
  if (localBackup.bestCompScore > 0) {
    state.bestCompScore = Math.max(state.bestCompScore, localBackup.bestCompScore);
  }
  state.leaderboardOptIn = localBackup.leaderboardOptIn;

  if (localBackup.hiddenDefaultCodes.length > 0) {
    state.hiddenDefaultCodes = Array.from(
      new Set([...(state.hiddenDefaultCodes || []), ...localBackup.hiddenDefaultCodes])
    );
  }
  const hiddenSetInitial = new Set(state.hiddenDefaultCodes || []);
  const visibleDefaultsInitial = cloneDefaultPassages().filter(
    (p) => !p.docCode || !hiddenSetInitial.has(p.docCode)
  );
  if (localBackup.customPassages.length > 0) {
    const pMap = new Map<string, DiktatPassage>();
    localBackup.customPassages.forEach((p) => {
      if (p && p.title) pMap.set(p.docCode || p.title, { ...p, isCustom: true });
    });
    passagesData = [...Array.from(pMap.values()), ...visibleDefaultsInitial];
  } else {
    passagesData = [...visibleDefaultsInitial];
  }

  const badge = byId('sync-room-badge');
  if (badge && creds.room) {
    badge.textContent = creds.room;
    badge.classList.remove('hidden');
  }

  const mainState = await GrowthCore.pullMainState();
  if (mainState) {
    if (mainState.lang === 'de' || mainState.lang === 'zh') {
      state.uiLang = mainState.lang as LangCode;
    }
    state.childName = mainState.childName || 'Ich / 我';
  }

  const diktatMod = await GrowthCore.loadModuleData<DiktatModuleStorage | null>('diktat', null);
  const cloudVocab = diktatMod && Array.isArray(diktatMod.vocabList) ? diktatMod.vocabList : [];
  const cloudPassages = diktatMod && Array.isArray(diktatMod.customPassages) ? diktatMod.customPassages : [];
  const cloudHidden = diktatMod && Array.isArray(diktatMod.hiddenDefaultCodes) ? diktatMod.hiddenDefaultCodes : [];
  const cloudLogs = diktatMod && Array.isArray(diktatMod.sessionLogs) ? diktatMod.sessionLogs : [];

  if (diktatMod && typeof diktatMod.leaderboardOptIn === 'boolean') {
    state.leaderboardOptIn = diktatMod.leaderboardOptIn;
  }
  state.hiddenDefaultCodes = Array.from(new Set([...(state.hiddenDefaultCodes || []), ...cloudHidden]));
  const hiddenSet = new Set(state.hiddenDefaultCodes);
  const visibleDefaults = cloneDefaultPassages().filter(
    (p) => !p.docCode || !hiddenSet.has(p.docCode)
  );

  const mergedLogsMap = new Map<string, DiktatSessionLog>();
  [...cloudLogs, ...(localBackup.sessionLogs || []), ...(state.sessionLogs || [])].forEach((lg) => {
    if (lg && lg.id) mergedLogsMap.set(lg.id, lg);
  });
  state.sessionLogs = Array.from(mergedLogsMap.values())
    .sort((a, b) => (b.ts || 0) - (a.ts || 0))
    .slice(0, 60);

  const mergedVocabMap = new Map<string, VocabItem>();
  [...cloudVocab, ...state.vocabList].forEach((v) => {
    if (v && v.word) mergedVocabMap.set(v.word.toLowerCase(), v);
  });
  state.vocabList = Array.from(mergedVocabMap.values());

  if (diktatMod && Number(diktatMod.bestTimeSeconds) > 0) {
    state.bestTimeSeconds =
      state.bestTimeSeconds > 0
        ? Math.min(state.bestTimeSeconds, Number(diktatMod.bestTimeSeconds))
        : Number(diktatMod.bestTimeSeconds);
  }
  if (diktatMod && Number(diktatMod.bestCompScore) > 0) {
    state.bestCompScore = Math.max(state.bestCompScore, Number(diktatMod.bestCompScore));
  }

  const localCustom = passagesData.filter((p) => p.isCustom);
  const mergedPassageMap = new Map<string, DiktatPassage>();
  [...cloudPassages, ...localCustom].forEach((p) => {
    if (p && p.title) mergedPassageMap.set(p.docCode || p.title, { ...p, isCustom: true });
  });
  const allCustom = Array.from(mergedPassageMap.values());
  passagesData = [...allCustom, ...visibleDefaults];
  if (passagesData.length === 0) {
    state.hiddenDefaultCodes = [];
    passagesData = cloneDefaultPassages();
  }

  if (
    forcePush ||
    allCustom.length !== cloudPassages.length ||
    state.vocabList.length !== cloudVocab.length ||
    state.sessionLogs.length !== cloudLogs.length
  ) {
    await saveDiktatStateToCloud();
  }
  saveLocalDiktatBackup();
  updateDiktatStatsUi();
}

function getMyDiktatSummary(): DiktatSummary {
  const logs = Array.isArray(state.sessionLogs) ? state.sessionLogs : [];
  const totalStars = logs.reduce((sum, lg) => sum + (Number(lg.parentStars) || 0), 0);

  let bestScore = Number(state.bestCompScore) || 0;
  let bestWpm = 0;
  let bestDiffMult = 1;
  let bestTime = Number(state.bestTimeSeconds) || 0;

  logs.forEach((lg) => {
    const dur = Number(lg.durationSec) || 0;
    if (dur > 5) {
      if (!bestTime || dur < bestTime) bestTime = dur;
      const metrics = lg.metrics || {
        wordCount: (lg.sentenceCount || 5) * 10,
        difficultyMultiplier: 1.1,
        staminaMultiplier: 1.0,
      };
      const comp = lg.compScore
        ? { score: Number(lg.compScore), wpm: Number(lg.wpm) || 0 }
        : calcCompetitionScore(dur, metrics);
      if (comp.score >= bestScore) {
        bestScore = comp.score;
        bestWpm = comp.wpm;
        bestDiffMult = metrics.difficultyMultiplier || 1.0;
      }
    }
  });

  return {
    childName: state.childName || 'Ich / 我',
    totalStars,
    completedCount: logs.length,
    bestTimeSeconds: bestTime,
    bestCompScore: bestScore,
    bestWpm,
    bestDiffMult,
  };
}

function updateDiktatStatsUi(): void {
  const me = getMyDiktatSummary();
  const de = state.uiLang === 'de';
  setText('header-stars-count', `${me.totalStars}⭐`);
  setText('modal-total-stars', `${me.totalStars} ⭐`);
  setText('modal-completed-count', de ? `${me.completedCount} Diktate absolviert` : `累计完成 ${me.completedCount} 篇听写`);
  setText('modal-best-score', me.bestCompScore > 0 ? `${me.bestCompScore} Pkt` : '--');
  setText(
    'modal-best-speed-detail',
    me.bestCompScore > 0
      ? `${me.bestWpm} WPM · ×${me.bestDiffMult} ${de ? 'Schwierigkeit' : '难度系数'}`
      : de
        ? 'Stoppuhr beim Diktat aktivieren'
        : '开启听写计时挑战自动计算'
  );
}

async function saveDiktatStateToCloud(): Promise<void> {
  saveLocalDiktatBackup();
  updateDiktatStatsUi();
  const customPassages = passagesData.filter((p) => p.isCustom);
  const me = getMyDiktatSummary();
  await GrowthCore.saveModuleData<DiktatModuleStorage>('diktat', {
    vocabList: state.vocabList,
    bestTimeSeconds: me.bestTimeSeconds,
    bestCompScore: me.bestCompScore,
    leaderboardOptIn: Boolean(state.leaderboardOptIn),
    customPassages: customPassages.slice(0, 80),
    hiddenDefaultCodes: Array.from(new Set(state.hiddenDefaultCodes || [])),
    sessionLogs: (state.sessionLogs || []).slice(0, 60),
  });

  await GrowthCore.syncLeaderboard('diktat', {
    enabled: Boolean(state.leaderboardOptIn),
    childName: me.childName,
    totalStars: me.totalStars,
    completedCount: me.completedCount,
    bestTimeSeconds: me.bestTimeSeconds,
    bestCompScore: me.bestCompScore,
    bestWpm: me.bestWpm,
    bestDiffMult: me.bestDiffMult,
  });
}

function cycleEyeMode(): void {
  const order: EyeMode[] = ['sepia', 'dark', 'light'];
  const next = order[(order.indexOf(state.eyeMode) + 1) % order.length];
  state.eyeMode = next;
  localStorage.setItem(EYE_MODE_KEY, next);
  applyEyeMode();
  const de = state.uiLang === 'de';
  const names: Record<EyeMode, string> = {
    sepia: de ? '📜 Papier-Schutzmodus (Warm)' : '📜 暖纸低蓝光护眼模式已开启',
    dark: de ? '🌙 Dunkelmodus (Augenschutz)' : '🌙 深色暗夜护眼模式已开启',
    light: de ? '☀️ Tageslicht-Modus' : '☀️ 明亮日间模式已开启',
  };
  showToast(names[next]);
}

function applyEyeMode(): void {
  document.body.classList.remove('eye-sepia', 'eye-dark');
  let icon = '☀️';
  if (state.eyeMode === 'sepia') {
    document.body.classList.add('eye-sepia');
    icon = '📜';
  } else if (state.eyeMode === 'dark') {
    document.body.classList.add('eye-dark');
    icon = '🌙';
  }
  setText('ui-eye-icon', icon);
  setText('ui-eye-icon-step3', icon);
}

function openLibraryModal(): void {
  const searchInput = byId<HTMLInputElement>('library-search-input');
  if (searchInput) searchInput.value = '';
  renderLibraryList();
  openModal('library-modal');
}

function ensurePassageCode(p: DiktatPassage): string {
  if (!p.docCode) {
    p.docCode = generateNextDateDocCode('DE');
  }
  return p.docCode;
}

function renderLibraryList(): void {
  const searchInput = byId<HTMLInputElement>('library-search-input');
  const kw = (searchInput?.value || '').trim().toLowerCase();
  const container = byId('library-list-container');
  if (!container) return;
  container.innerHTML = '';
  const de = state.uiLang === 'de';

  passagesData.forEach((item, idx) => {
    const code = ensurePassageCode(item);
    if (
      kw &&
      !code.toLowerCase().includes(kw) &&
      !item.title.toLowerCase().includes(kw) &&
      !item.sentences.join(' ').toLowerCase().includes(kw)
    ) {
      return;
    }
    const m = analyzePassageMetrics(item);
    const active = idx === state.currentPassageIdx;
    const printedBadge = item.printedAt
      ? `<span class="text-[9px] bg-sky-500/15 text-sky-700 font-bold px-1.5 py-0.5 rounded shrink-0">🖨️ ${escapeHtml(new Date(item.printedAt).toLocaleDateString())}</span>`
      : '';
    const card = document.createElement('div');
    card.className = `p-3 rounded-2xl border flex items-center justify-between gap-2 transition ${active ? 'bg-brand-50 border-brand-500' : 'surface-card bg-white border-slate-200'}`;
    card.innerHTML = `
      <div onclick="selectPassageFromLibrary(${idx})" class="min-w-0 flex-1 cursor-pointer">
        <div class="flex items-center gap-1.5 flex-wrap">
          <span class="px-1.5 py-0.5 rounded bg-slate-900 text-white font-mono text-[10px] font-black shrink-0">${escapeHtml(code)}</span>
          <span class="font-kid font-extrabold text-sm text-slate-800 truncate">${escapeHtml(item.title)}</span>
          ${printedBadge}
        </div>
        <div class="text-[11px] text-slate-400 truncate mt-0.5">
          ${item.sentences.length}${de ? ' Sätze' : '句'} · ${m.wordCount}${de ? ' Wörter' : '词'} · ${'🔥'.repeat(m.difficultyStars)} (×${m.difficultyMultiplier})
        </div>
      </div>
      <div class="flex items-center gap-1.5 shrink-0">
        <button type="button" onclick="selectPassageFromLibrary(${idx})" class="px-2.5 py-1.5 rounded-lg ${active ? 'btn-primary-soft bg-brand-600 text-white' : 'btn-secondary bg-slate-100 text-slate-700'} text-xs font-bold">
          ${active ? '✓' : de ? 'Laden' : '读档'}
        </button>
        <button type="button" onclick="deletePassageFromLibrary(${idx})" class="btn-accent-rose px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-600 text-xs font-bold" title="${de ? 'Löschen' : '删除此篇'}">
          <i class="fa-solid fa-trash"></i>
        </button>
      </div>
    `;
    container.appendChild(card);
  });
}

function selectPassageFromLibrary(idx: number): void {
  state.currentPassageIdx = idx;
  loadPassage(idx);
  closeModal('library-modal');
}

async function deletePassageFromLibrary(idx: number): Promise<void> {
  const de = state.uiLang === 'de';
  const target = passagesData[idx];
  if (!target) return;
  if (passagesData.length <= 1) {
    showToast(de ? '⚠️ Mindestens 1 Text muss bleiben!' : '⚠️ 书库至少需保留 1 篇短文！');
    return;
  }
  if (!target.isCustom && target.docCode) {
    if (!Array.isArray(state.hiddenDefaultCodes)) state.hiddenDefaultCodes = [];
    if (!state.hiddenDefaultCodes.includes(target.docCode)) {
      state.hiddenDefaultCodes.push(target.docCode);
    }
  }
  passagesData.splice(idx, 1);
  if (state.currentPassageIdx >= passagesData.length) state.currentPassageIdx = 0;
  loadPassage(state.currentPassageIdx);
  renderLibraryList();
  await saveDiktatStateToCloud();
  showToast(de ? '🗑️ Gelöscht & synchronisiert' : '🗑️ 已删除该篇短文并同步云端');
}

async function restoreDefaultPassages(): Promise<void> {
  const de = state.uiLang === 'de';
  state.hiddenDefaultCodes = [];
  const customOnly = passagesData.filter((p) => p.isCustom);
  passagesData = [...customOnly, ...cloneDefaultPassages()];
  loadPassage(state.currentPassageIdx);
  renderLibraryList();
  await saveDiktatStateToCloud();
  showToast(de ? '✅ Standard-Texte wiederhergestellt' : '✅ 已恢复全部内置短文');
}

function loadPassage(idx: number): void {
  const p = passagesData[idx] || passagesData[0];
  if (!p) return;
  const code = ensurePassageCode(p);
  const de = state.uiLang === 'de';
  const m = analyzePassageMetrics(p);

  setText('current-passage-code-pill', code);
  const printedTag = byId('current-passage-printed-tag');
  if (printedTag) printedTag.classList.toggle('hidden', !p.printedAt);
  setText(
    'ui-diktat-archive-hint',
    de
      ? `Text-Archiv (${passagesData.length}) · Mit Nummer laden / löschen`
      : `练习册存档 (${passagesData.length}) · 按编号读档/回调/删除`
  );
  setText('current-passage-title-display', p.title);
  setText(
    'current-passage-meta',
    de
      ? `${p.sentences.length} Sätze · ${m.wordCount} Wörter · Schwierigkeit ×${m.difficultyMultiplier}`
      : `共 ${p.sentences.length} 句 · ${m.wordCount} 词 · 难度系数 ×${m.difficultyMultiplier}`
  );
  setText('ui-library-btn', de ? `Texte (${passagesData.length})` : `书库 (${passagesData.length})`);

  const displayEl = byId('passage-text-display');
  if (displayEl) {
    displayEl.innerHTML = '';
    p.sentences.forEach((sentence, sIdx) => {
      const words = sentence.split(' ');
      words.forEach((rawWord, wIdx) => {
        const cleanWord = rawWord.replace(/[.,!?„“":;]/g, '');
        const punct = rawWord.slice(cleanWord.length);
        const ruleType = (p.highlights || {})[cleanWord];

        const span = document.createElement('span');
        span.textContent = cleanWord;
        if (ruleType === 'nomen') {
          span.className = 'px-1 rounded bg-blue-50 text-blue-800 font-bold border-b-2 border-blue-200';
        } else if (ruleType === 'rule') {
          span.className = 'px-1 rounded bg-rose-50 text-rose-700 font-bold border-b-2 border-rose-200';
        }
        displayEl.appendChild(span);

        if (punct) displayEl.appendChild(document.createTextNode(punct));
        if (wIdx < words.length - 1 || sIdx < p.sentences.length - 1) {
          displayEl.appendChild(document.createTextNode(' '));
        }
      });
    });
  }

  const focusContainer = byId('focus-words-container');
  if (focusContainer) {
    focusContainer.innerHTML = '';
    (p.focusWords || []).forEach((item) => {
      const card = document.createElement('div');
      card.className = 'surface-card bg-white border border-slate-200 rounded-xl p-2.5 shadow-2xs flex flex-col justify-between';

      const topRow = document.createElement('div');
      topRow.className = 'flex items-center justify-between gap-1';

      const syl = document.createElement('span');
      syl.className = 'font-kid font-extrabold text-sm text-slate-800 truncate';
      syl.textContent = item.syllables;

      const speakBtn = document.createElement('button');
      speakBtn.type = 'button';
      speakBtn.className = 'btn-secondary w-6 h-6 rounded-full bg-brand-50 text-brand-600 flex items-center justify-center shrink-0';
      speakBtn.innerHTML = '<i class="fa-solid fa-volume-low text-[11px]"></i>';
      speakBtn.addEventListener('click', () => speakText(item.word, 0.8));

      topRow.appendChild(syl);
      topRow.appendChild(speakBtn);

      const tipEl = document.createElement('p');
      tipEl.className = 'text-[11px] text-slate-500 mt-1 leading-snug';
      tipEl.textContent = item.tip;

      card.appendChild(topRow);
      card.appendChild(tipEl);
      focusContainer.appendChild(card);
    });
  }

  setText('quiz-question', p.quiz?.question || '');
  const optionsContainer = byId('quiz-options');
  const feedback = byId('quiz-feedback');
  if (feedback) feedback.classList.add('hidden');
  if (optionsContainer) {
    optionsContainer.innerHTML = '';
    (p.quiz?.options || []).forEach((opt, oIdx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'surface-card w-full text-left px-3.5 py-2.5 rounded-xl bg-white border border-amber-200/80 text-xs font-semibold text-slate-700 transition';
      btn.textContent = opt;
      btn.onclick = () => {
        if (!feedback) return;
        feedback.classList.remove('hidden');
        if (oIdx === p.quiz.correctIdx) {
          btn.className = 'w-full text-left px-3.5 py-2.5 rounded-xl bg-emerald-500/20 border-2 border-emerald-500 text-xs font-bold text-emerald-700 dark:text-emerald-300';
          feedback.textContent = de ? '✅ Richtig! Super gelesen!' : '✅ 太棒了！你完全读懂了短文的意思！';
          feedback.className = 'text-xs font-bold text-emerald-600 dark:text-emerald-400';
        } else {
          btn.className = 'w-full text-left px-3.5 py-2.5 rounded-xl bg-rose-500/20 border border-rose-400 text-xs font-semibold text-rose-700 dark:text-rose-300';
          feedback.textContent = de ? '💡 Lies den Text noch einmal genau.' : '💡 再回看一遍短文哦~';
          feedback.className = 'text-xs font-semibold text-rose-600 dark:text-rose-400';
        }
      };
      optionsContainer.appendChild(btn);
    });
  }

  startReadTimer();
  renderHandwritingPreview();
}

function toggleHighlightHelp(): void {
  byId('highlight-legend')?.classList.toggle('hidden');
}

function startReadTimer(): void {
  if (state.readTimerInterval) clearInterval(state.readTimerInterval);
  state.readSecondsRemaining = 120;
  updateReadTimerUI();
  state.readTimerInterval = setInterval(() => {
    if (state.readSecondsRemaining > 0) {
      state.readSecondsRemaining--;
      updateReadTimerUI();
    } else if (state.readTimerInterval) {
      clearInterval(state.readTimerInterval);
      state.readTimerInterval = null;
    }
  }, 1000);
}

function updateReadTimerUI(): void {
  const mins = String(Math.floor(state.readSecondsRemaining / 60)).padStart(2, '0');
  const secs = String(state.readSecondsRemaining % 60).padStart(2, '0');
  setText('read-timer', `${mins}:${secs}`);
}

function changeHandwritingStyle(style: string): void {
  const validStyle: HandwritingStyle =
    style === 'grund' || style === 'druck' ? style : 'cursiveDE';
  state.handwritingStyle = validStyle;
  const sel1 = byId<HTMLSelectElement>('handwriting-style-select');
  if (sel1) sel1.value = validStyle;
  renderHandwritingPreview();
  const printEl = byId('print-sheet-container');
  if (printEl && !printEl.classList.contains('hidden')) {
    renderPdfPages();
  }
}

function setPdfFont(style: HandwritingStyle): void {
  changeHandwritingStyle(style);
  (['cursiveDE', 'grund', 'druck'] as HandwritingStyle[]).forEach((k) => {
    const btn = byId(`pdf-font-btn-${k}`);
    if (!btn) return;
    btn.className =
      k === style
        ? 'px-2.5 py-1.5 rounded-xl text-xs font-bold bg-brand-600 text-white transition'
        : 'px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition';
  });
}

function changeLineaturMode(mode: string): void {
  const validMode: LineaturMode = mode === '4' ? '4' : '3';
  state.lineaturMode = validMode;
  const selMain = byId<HTMLSelectElement>('lineatur-mode-select');
  const selPdf = byId<HTMLSelectElement>('pdf-lineatur-select');
  if (selMain) selMain.value = validMode;
  if (selPdf) selPdf.value = validMode;
  renderHandwritingPreview();
  const printEl = byId('print-sheet-container');
  if (printEl && !printEl.classList.contains('hidden')) {
    renderPdfPages();
  }
}

function changeTraceMode(mode: string): void {
  state.traceMode = mode === 'solid' ? 'solid' : 'trace';
  renderHandwritingPreview();
  const printEl = byId('print-sheet-container');
  if (printEl && !printEl.classList.contains('hidden')) {
    renderPdfPages();
  }
}

function renderHandwritingPreview(): void {
  const p = getCurrentPassage();
  const container = byId('handwriting-preview-list');
  if (!container || !p) return;
  container.innerHTML = '';
  const { fontClass, colorClass } = getHandwritingClasses(state.handwritingStyle, state.traceMode, false);

  const wrappedLines = wrapTextToLines(p.sentences, 34);
  wrappedLines.forEach((lineText) => {
    const block = document.createElement('div');
    block.className = 'space-y-1';
    block.innerHTML =
      buildLineaturRowHtml(state.lineaturMode, lineText, fontClass, colorClass) +
      buildLineaturRowHtml(state.lineaturMode);
    container.appendChild(block);
  });
}

function openPdfPreview(): void {
  const p = getCurrentPassage();
  if (!p) return;
  const code = ensurePassageCode(p);
  document.title = `${code} - ${sanitizeFileTitle(p.title)}`;
  setPdfFont(state.handwritingStyle);
  const selPdf = byId<HTMLSelectElement>('pdf-lineatur-select');
  if (selPdf) selPdf.value = state.lineaturMode;
  renderPdfPages();
  byId('print-sheet-container')?.classList.remove('hidden');
}

async function triggerPdfPrint(): Promise<void> {
  const p = getCurrentPassage();
  if (!p) return;
  const code = ensurePassageCode(p);
  p.printedAt = Date.now();
  await saveDiktatStateToCloud();
  loadPassage(state.currentPassageIdx);
  document.title = `${code} - ${sanitizeFileTitle(p.title)}`;
  window.print();
}

function renderPdfPages(): void {
  const p = getCurrentPassage();
  if (!p) return;
  const code = ensurePassageCode(p);
  setText('pdf-code-badge-p1', `NO. ${code}`);
  setText('pdf-code-badge-p2', `NO. ${code}`);
  setText('pdf-title-p1', p.title);
  setText('pdf-title-p2', p.title);

  const linName = state.lineaturMode === '4' ? 'Lineatur 4' : 'Lineatur 3';
  setText('pdf-font-label', `${HANDWRITING_FONT_LABELS[state.handwritingStyle] || ''} · ${linName}`);
  setText('pdf-dict-lineatur-label', linName);

  const { fontClass, colorClass } = getHandwritingClasses(state.handwritingStyle, state.traceMode, true);
  const copyContainer = byId('pdf-copy-lines');
  const pdfWrappedLines = wrapTextToLines(p.sentences, 48);

  if (copyContainer) {
    copyContainer.innerHTML = '';
    pdfWrappedLines.forEach((lineText) => {
      const pair = document.createElement('div');
      pair.className = 'pdf-row-pair space-y-1';
      pair.innerHTML =
        buildLineaturRowHtml(state.lineaturMode, lineText, fontClass, colorClass) +
        buildLineaturRowHtml(state.lineaturMode);
      copyContainer.appendChild(pair);
    });
  }

  setText('pdf-p1-count-label', `Teil 1 · ${pdfWrappedLines.length} Zeilen`);

  const dictContainer = byId('pdf-dictation-lines');
  if (dictContainer) {
    dictContainer.innerHTML = '';
    const dictLineCount = Math.max(8, pdfWrappedLines.length + 2);
    for (let i = 0; i < dictLineCount; i++) {
      const wrapper = document.createElement('div');
      wrapper.className = 'pdf-dict-row';
      wrapper.innerHTML = buildLineaturRowHtml(state.lineaturMode);
      dictContainer.appendChild(wrapper);
    }
  }
}

function closePdfPreview(): void {
  document.title = DEFAULT_PAGE_TITLE;
  byId('print-sheet-container')?.classList.add('hidden');
}

function goToStep(stepNum: number): void {
  state.currentStep = stepNum;
  stopAllAudioPlayback();

  [1, 2, 3, 4, 5].forEach((n) => {
    byId(`view-step-${n}`)?.classList.add('hidden');
  });
  byId(`view-step-${stepNum}`)?.classList.remove('hidden');

  const header = byId('app-header');
  const indicator = byId('step-indicator');

  if (stepNum === 3) {
    header?.classList.add('hidden');
    indicator?.classList.add('hidden');
    state.currentSentenceIdx = 0;
    updateDictationUI();
  } else {
    header?.classList.remove('hidden');
    indicator?.classList.remove('hidden');
    updateStepBadges(stepNum);
  }

  if (stepNum === 4) {
    stopDictationTimer();
    state.checkSentenceIdx = 0;
    renderCheckSentence();
  }

  if (stepNum === 5) {
    const p = getCurrentPassage();
    if (!p) return;
    const metrics = analyzePassageMetrics(p);
    const de = state.uiLang === 'de';
    setText('parent-full-text', p.sentences.join(' '));

    const timeBadge = byId('final-time-badge');
    const dur = state.dictationTimerActive ? state.dictationSeconds : 0;
    const comp = calcCompetitionScore(dur, metrics);

    if (timeBadge) {
      if (dur > 5) {
        timeBadge.textContent = de
          ? `${formatSeconds(dur)} · ${comp.score} Pkt`
          : `计时 ${formatSeconds(dur)} · 效能分 ${comp.score}`;
        timeBadge.className = 'text-xs font-bold text-indigo-600 dark:text-indigo-300 bg-indigo-500/15 px-2.5 py-1 rounded-full';
      } else {
        timeBadge.textContent = de ? 'Eigenes Tempo' : '自主节奏练习';
        timeBadge.className = 'surface-soft text-xs font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full';
      }
    }

    const summaryBox = byId('final-metrics-summary');
    if (summaryBox) {
      summaryBox.innerHTML = `
        <div class="surface-soft rounded-xl p-2 border border-slate-200/60">
          <div class="text-[10px] text-slate-400">${de ? 'Textlänge' : '文章词数'}</div>
          <div class="font-kid font-extrabold text-sm text-slate-800 mt-0.5">${metrics.wordCount} ${de ? 'Wörter' : '词'}</div>
        </div>
        <div class="surface-soft rounded-xl p-2 border border-slate-200/60">
          <div class="text-[10px] text-slate-400">${de ? 'Schwierigkeit' : '难度系数'}</div>
          <div class="font-kid font-extrabold text-sm text-amber-600 dark:text-amber-300 mt-0.5">×${metrics.difficultyMultiplier}</div>
        </div>
        <div class="surface-soft rounded-xl p-2 border border-slate-200/60">
          <div class="text-[10px] text-slate-400">${de ? 'Leistung' : '竞赛效能'}</div>
          <div class="font-kid font-extrabold text-sm text-indigo-600 dark:text-indigo-300 mt-0.5">${dur > 5 ? `${comp.score} (${comp.wpm} WPM)` : '--'}</div>
        </div>
      `;
    }
  }
}

function updateStepBadges(activeStep: number): void {
  [1, 2, 3, 4, 5].forEach((n) => {
    const badge = byId(`step-badge-${n}`);
    if (!badge) return;
    const circle = badge.querySelector('span');
    if (!circle) return;
    if (n === activeStep) {
      badge.className = 'cursor-pointer flex flex-col items-center gap-0.5 text-brand-500 font-bold';
      circle.className = 'w-5 h-5 rounded-full bg-brand-600 text-white flex items-center justify-center text-[10px]';
    } else if (n < activeStep) {
      badge.className = 'cursor-pointer flex flex-col items-center gap-0.5 text-emerald-500 font-semibold';
      circle.className = 'w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px]';
    } else {
      badge.className = 'cursor-pointer flex flex-col items-center gap-0.5 text-slate-400 font-medium';
      circle.className = 'surface-soft w-5 h-5 rounded-full bg-slate-200 text-slate-500 flex items-center justify-center text-[10px]';
    }
  });
}

function splitSentenceIntoChunks(sentence: string): string[] {
  const parts = sentence
    .replace(/,\s+/g, ',|')
    .replace(/\s+(denn|sodass|woraufhin|aber|weil|dass|und|oder)\s+/gi, '|$1 ')
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 1 ? parts : [sentence];
}

function formatTextForDictation(rawText: string): string {
  if (!state.speakPunctuation) return rawText;
  return rawText
    .replace(/„/g, ' Anführungszeichen unten ')
    .replace(/“|"/g, ' Anführungszeichen oben ')
    .replace(/:/g, ' ... Doppelpunkt ')
    .replace(/;/g, ' ... Semikolon ')
    .replace(/\?/g, ' ... Fragezeichen')
    .replace(/!/g, ' ... Ausrufezeichen')
    .replace(/,/g, ' ... Komma, ')
    .replace(/\.$/g, ' ... Punkt.')
    .replace(/\s+/g, ' ')
    .trim();
}

function updatePlayButtonVisual(): void {
  const btn = byId('btn-main-play');
  const icon = byId('main-play-icon');
  const label = byId('ui-play-btn-label');
  const ripple = byId('audio-ripple');
  const de = state.uiLang === 'de';

  const fullBtnLabel = byId('ui-read-aloud');
  const fullBtnIcon = byId('icon-read-full');
  if (fullBtnLabel && fullBtnIcon) {
    if (state.playStatus === 'playing' && state.currentStep === 1) {
      fullBtnLabel.textContent = de ? 'Stopp' : '停止朗读';
      fullBtnIcon.className = 'fa-solid fa-stop text-rose-600';
    } else {
      fullBtnLabel.textContent = de ? 'Vorlesen' : '朗读试听';
      fullBtnIcon.className = 'fa-solid fa-volume-high text-brand-600';
    }
  }

  if (!btn || !icon || !label) return;
  if (state.playStatus === 'playing') {
    btn.className = 'relative w-28 h-28 rounded-full bg-amber-600 hover:bg-amber-700 active:scale-95 text-white shadow-xl flex flex-col items-center justify-center transition';
    icon.className = 'fa-solid fa-pause text-3xl mb-1';
    label.textContent = de ? 'Pause' : '点击暂停';
    ripple?.classList.remove('hidden');
  } else if (state.playStatus === 'paused') {
    btn.className = 'relative w-28 h-28 rounded-full bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white shadow-xl flex flex-col items-center justify-center transition';
    icon.className = 'fa-solid fa-play text-3xl mb-1';
    label.textContent = de ? 'Weiter' : '继续朗读';
    ripple?.classList.add('hidden');
  } else {
    btn.className = 'relative w-28 h-28 rounded-full bg-brand-600 hover:bg-brand-700 active:scale-95 text-white shadow-xl flex flex-col items-center justify-center transition';
    icon.className = 'fa-solid fa-volume-high text-3xl mb-1';
    label.textContent = de ? 'Anhören' : '点击朗读';
    ripple?.classList.add('hidden');
  }
}

function clearActiveAudioElement(): void {
  if (!currentAudioPlayer) return;
  const audio = currentAudioPlayer;
  currentAudioPlayer = null;
  audio.onended = null;
  audio.onerror = null;
  audio.pause();
  try {
    audio.currentTime = 0;
    audio.removeAttribute('src');
    audio.load();
  } catch {
    // ignore media reset errors
  }
}

function clearActiveSpeechSynthesis(): void {
  if (currentUtterance) {
    currentUtterance.onend = null;
    currentUtterance.onerror = null;
    currentUtterance = null;
  }
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function stopAllAudioPlayback(): void {
  playbackSessionId += 1;
  if (chunkTimer) {
    clearTimeout(chunkTimer);
    chunkTimer = null;
  }
  clearActiveSpeechSynthesis();
  clearActiveAudioElement();
  currentSpokenText = '';
  currentSpokenCharIndex = 0;
  currentSegmentOnFinished = null;
  pausedRemainingSpeechText = '';
  state.playStatus = 'idle';
  byId('chunk-status-pill')?.classList.add('hidden');
  updatePlayButtonVisual();
}

function togglePlayPauseSentence(): void {
  if (state.playStatus === 'playing') {
    if (chunkTimer) {
      clearTimeout(chunkTimer);
      chunkTimer = null;
    }
    if (currentAudioPlayer) {
      currentAudioPlayer.pause();
    } else if ('speechSynthesis' in window && (window.speechSynthesis.speaking || currentUtterance)) {
      pausedRemainingSpeechText = estimateRemainingSpeechText();
      clearActiveSpeechSynthesis();
    }
    state.playStatus = 'paused';
    updatePlayButtonVisual();
    return;
  }

  if (state.playStatus === 'paused') {
    if (currentAudioPlayer && currentAudioPlayer.src) {
      const sessionId = playbackSessionId;
      const audio = currentAudioPlayer;
      state.playStatus = 'playing';
      updatePlayButtonVisual();
      audio.play().catch(() => {
        if (sessionId !== playbackSessionId) return;
        stopAllAudioPlayback();
        playQueueFrom(activeQueueIndex, playbackSessionId);
      });
      return;
    }
    if (pausedRemainingSpeechText) {
      const remaining = pausedRemainingSpeechText;
      const onDone = currentSegmentOnFinished;
      pausedRemainingSpeechText = '';
      state.playStatus = 'playing';
      updatePlayButtonVisual();
      speakGermanSegment(remaining, state.speechRate, onDone, playbackSessionId);
      return;
    }
    if (
      'speechSynthesis' in window &&
      currentUtterance &&
      (window.speechSynthesis.paused || window.speechSynthesis.speaking)
    ) {
      state.playStatus = 'playing';
      updatePlayButtonVisual();
      window.speechSynthesis.resume();
      return;
    }
    // Paused during inter-chunk gap or utterance was dropped by browser: restart cleanly from current chunk
    const resumeIdx = activeQueueIndex;
    stopAllAudioPlayback();
    if (activeSpeechQueue.length > 0 && resumeIdx < activeSpeechQueue.length) {
      playQueueFrom(resumeIdx, playbackSessionId);
    } else {
      playCurrentSentence();
    }
    return;
  }

  playCurrentSentence();
}

function restartCurrentSentence(): void {
  stopAllAudioPlayback();
  playCurrentSentence();
}

function togglePunctMode(): void {
  state.speakPunctuation = !state.speakPunctuation;
  const btn = byId('btn-punct-toggle');
  const de = state.uiLang === 'de';
  setText(
    'ui-punct-label',
    de
      ? `Satzzeichen: ${state.speakPunctuation ? 'AN' : 'AUS'}`
      : `读出标点：${state.speakPunctuation ? '开' : '关'}`
  );
  if (btn) {
    btn.className = state.speakPunctuation
      ? 'px-3 py-1.5 rounded-xl border border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold flex items-center gap-1.5 transition'
      : 'btn-secondary px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-500 text-xs font-bold flex items-center gap-1.5 transition';
  }
  if (state.playStatus === 'playing') {
    restartCurrentSentence();
  } else {
    stopAllAudioPlayback();
  }
}

function toggleChunkMode(): void {
  state.chunkMode = !state.chunkMode;
  const btn = byId('btn-chunk-toggle');
  const de = state.uiLang === 'de';
  setText(
    'ui-chunk-label',
    de
      ? `Sinnabschnitte: ${state.chunkMode ? 'AN' : 'AUS'}`
      : `长句意群断句：${state.chunkMode ? '开' : '关'}`
  );
  if (btn) {
    btn.className = state.chunkMode
      ? 'px-3 py-1.5 rounded-xl border border-brand-500/60 bg-brand-500/15 text-brand-600 dark:text-blue-300 text-xs font-extrabold flex items-center gap-1.5 transition'
      : 'btn-secondary px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-bold flex items-center gap-1.5 transition';
  }
  if (state.playStatus === 'playing') {
    restartCurrentSentence();
  } else {
    stopAllAudioPlayback();
  }
}

function getNativeGermanVoice(): SpeechSynthesisVoice | null {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  return (
    voices.find((v) => v.lang && v.lang.toLowerCase() === 'de-de') ||
    voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('de')) ||
    null
  );
}

function estimateRemainingSpeechText(): string {
  if (!currentSpokenText) return '';
  let idx = currentSpokenCharIndex;
  if (idx <= 0 && speechStartedAt > 0) {
    const elapsedSec = Math.max(0, (Date.now() - speechStartedAt) / 1000);
    const charsPerSec = state.speechRate < 0.8 ? 9 : 14;
    const approx = Math.min(currentSpokenText.length - 1, Math.floor(elapsedSec * charsPerSec));
    if (approx > 0) {
      const nextSpace = currentSpokenText.indexOf(' ', approx);
      idx = nextSpace > 0 ? nextSpace + 1 : approx;
    }
  }
  return currentSpokenText.slice(idx).trim() || currentSpokenText;
}

function speakWithNativeSpeech(
  spokenText: string,
  rate = 0.9,
  onFinished: (() => void) | null = null,
  sessionId = playbackSessionId
): void {
  if (sessionId !== playbackSessionId) return;
  const deVoice = getNativeGermanVoice();
  if (!deVoice || !('speechSynthesis' in window)) {
    showToast(state.uiLang === 'de' ? 'Audio-Fehler' : '音频播放受阻，请点击重试');
    state.playStatus = 'idle';
    updatePlayButtonVisual();
    return;
  }
  const utterance = new SpeechSynthesisUtterance(spokenText);
  utterance.voice = deVoice;
  utterance.lang = 'de-DE';
  utterance.rate = rate;
  currentUtterance = utterance;
  speechStartedAt = Date.now();
  utterance.onboundary = (ev) => {
    if (sessionId !== playbackSessionId || currentUtterance !== utterance) return;
    if (typeof ev.charIndex === 'number' && ev.charIndex >= 0) {
      currentSpokenCharIndex = ev.charIndex;
    }
  };
  utterance.onend = () => {
    if (sessionId !== playbackSessionId || currentUtterance !== utterance) return;
    currentUtterance = null;
    if (typeof onFinished === 'function') onFinished();
  };
  utterance.onerror = (ev) => {
    if (sessionId !== playbackSessionId || currentUtterance !== utterance) return;
    currentUtterance = null;
    if (ev.error === 'canceled' || ev.error === 'interrupted') return;
    state.playStatus = 'idle';
    updatePlayButtonVisual();
  };
  window.speechSynthesis.speak(utterance);
}

function speakGermanSegment(
  spokenText: string,
  rate = 0.9,
  onFinished: (() => void) | null = null,
  sessionId = playbackSessionId
): void {
  if (sessionId !== playbackSessionId) return;
  clearActiveSpeechSynthesis();
  clearActiveAudioElement();

  currentSpokenText = spokenText;
  currentSpokenCharIndex = 0;
  currentSegmentOnFinished = onFinished;
  pausedRemainingSpeechText = '';
  speechStartedAt = 0;

  // Prefer Blob-cached HTMLAudioElement (/api/tts) for exact pause/resume & speed switching across all browsers
  if (spokenText.length <= 200) {
    void playCloudGermanAudio(spokenText, rate, onFinished, sessionId);
  } else {
    speakWithNativeSpeech(spokenText, rate, onFinished, sessionId);
  }
}

async function playCloudGermanAudio(
  spokenText: string,
  rate = 0.9,
  onFinished: (() => void) | null = null,
  sessionId = playbackSessionId
): Promise<void> {
  if (sessionId !== playbackSessionId) return;
  clearActiveAudioElement();
  const targetRate = rate < 0.8 ? 0.72 : 1.0;

  try {
    let blobUrl = ttsBlobCache.get(spokenText);
    if (!blobUrl) {
      const res = await fetch(`/api/tts?text=${encodeURIComponent(spokenText)}`);
      if (!res.ok) throw new Error('TTS HTTP error');
      const blob = await res.blob();
      if (blob.size < 100) throw new Error('TTS empty blob');
      blobUrl = URL.createObjectURL(blob);
      ttsBlobCache.set(spokenText, blobUrl);
    }
    if (sessionId !== playbackSessionId) return;

    const audio = new Audio(blobUrl);
    audio.playbackRate = targetRate;
    currentAudioPlayer = audio;
    audio.onended = () => {
      if (sessionId !== playbackSessionId || currentAudioPlayer !== audio) return;
      currentAudioPlayer = null;
      if (typeof onFinished === 'function') onFinished();
    };
    audio.onerror = () => {
      if (sessionId !== playbackSessionId || currentAudioPlayer !== audio) return;
      currentAudioPlayer = null;
      speakWithNativeSpeech(spokenText, rate, onFinished, sessionId);
    };
    if (state.playStatus === 'paused') {
      // User paused or switched speed while audio was fetching: keep ready at t=0 in paused state
      return;
    }
    await audio.play();
  } catch {
    if (sessionId !== playbackSessionId) return;
    currentAudioPlayer = null;
    if (state.playStatus === 'playing') {
      speakWithNativeSpeech(spokenText, rate, onFinished, sessionId);
    }
  }
}

function speakText(text: string, rate = 0.9): void {
  stopAllAudioPlayback();
  const sessionId = playbackSessionId;
  state.playStatus = 'playing';
  updatePlayButtonVisual();
  speakGermanSegment(
    text,
    rate,
    () => {
      if (sessionId !== playbackSessionId) return;
      state.playStatus = 'idle';
      updatePlayButtonVisual();
    },
    sessionId
  );
}

function speakFullPassage(): void {
  if (state.playStatus === 'playing') {
    stopAllAudioPlayback();
    return;
  }
  stopAllAudioPlayback();
  const sessionId = playbackSessionId;
  const p = getCurrentPassage();
  if (!p || !Array.isArray(p.sentences) || p.sentences.length === 0) return;

  activeSpeechQueue = p.sentences.map((s) => String(s || '').trim()).filter(Boolean);
  activeQueueIndex = 0;

  const playNextFullSentence = (idx: number): void => {
    if (sessionId !== playbackSessionId || idx >= activeSpeechQueue.length || state.playStatus !== 'playing') {
      if (sessionId === playbackSessionId) {
        state.playStatus = 'idle';
        updatePlayButtonVisual();
      }
      return;
    }
    activeQueueIndex = idx;
    speakGermanSegment(
      activeSpeechQueue[idx],
      0.92,
      () => {
        if (sessionId !== playbackSessionId || state.playStatus !== 'playing') return;
        chunkTimer = setTimeout(() => {
          if (sessionId !== playbackSessionId || state.playStatus !== 'playing') return;
          playNextFullSentence(idx + 1);
        }, 350);
      },
      sessionId
    );
  };

  state.playStatus = 'playing';
  updatePlayButtonVisual();
  playNextFullSentence(0);
}

function speakCheckSentence(): void {
  const p = getCurrentPassage();
  if (!p) return;
  const sentence = p.sentences[state.checkSentenceIdx];
  if (!sentence) return;
  speakText(formatTextForDictation(sentence), state.speechRate);
}

function playQueueFrom(startIdx: number, sessionId = playbackSessionId): void {
  if (sessionId !== playbackSessionId) return;
  const pill = byId('chunk-status-pill');
  if (startIdx >= activeSpeechQueue.length) {
    state.playStatus = 'idle';
    updatePlayButtonVisual();
    pill?.classList.add('hidden');
    return;
  }
  activeQueueIndex = startIdx;
  state.playStatus = 'playing';
  updatePlayButtonVisual();

  if (activeSpeechQueue.length > 1 && pill) {
    pill.classList.remove('hidden');
    pill.textContent =
      state.uiLang === 'de'
        ? `✂️ Abschnitt ${startIdx + 1} / ${activeSpeechQueue.length} (1,6s Pause)`
        : `✂️ 意群片段 ${startIdx + 1} / ${activeSpeechQueue.length} · 停顿 1.6 秒`;
  } else if (pill) {
    pill.classList.add('hidden');
  }

  const spokenSegment = formatTextForDictation(activeSpeechQueue[startIdx]);
  speakGermanSegment(
    spokenSegment,
    state.speechRate,
    () => {
      if (sessionId !== playbackSessionId || state.playStatus !== 'playing') return;
      activeQueueIndex++;
      if (activeQueueIndex < activeSpeechQueue.length) {
        chunkTimer = setTimeout(() => {
          if (sessionId !== playbackSessionId || state.playStatus !== 'playing') return;
          playQueueFrom(activeQueueIndex, sessionId);
        }, 1600);
      } else {
        state.playStatus = 'idle';
        updatePlayButtonVisual();
        pill?.classList.add('hidden');
      }
    },
    sessionId
  );
}

function playCurrentSentence(): void {
  stopAllAudioPlayback();
  const sessionId = playbackSessionId;
  const p = getCurrentPassage();
  if (!p) return;
  const sentence = p.sentences[state.currentSentenceIdx];
  if (!sentence) return;
  activeSpeechQueue = state.chunkMode ? splitSentenceIntoChunks(sentence) : [sentence];
  activeQueueIndex = 0;
  playQueueFrom(0, sessionId);
}

function setSpeechRate(rate: number): void {
  state.speechRate = rate;
  const btnNormal = byId('speed-normal');
  const btnSlow = byId('speed-slow');
  if (btnNormal && btnSlow) {
    if (rate === 0.9) {
      btnNormal.className = 'px-4 py-2 rounded-lg text-xs font-bold bg-brand-600 text-white shadow-xs transition';
      btnSlow.className = 'px-4 py-2 rounded-lg text-xs font-semibold text-slate-500 transition';
    } else {
      btnSlow.className = 'px-4 py-2 rounded-lg text-xs font-bold bg-brand-600 text-white shadow-xs transition';
      btnNormal.className = 'px-4 py-2 rounded-lg text-xs font-semibold text-slate-500 transition';
    }
  }
  const targetAudioRate = rate < 0.8 ? 0.72 : 1.0;

  if (state.playStatus === 'playing') {
    if (chunkTimer) {
      clearTimeout(chunkTimer);
      chunkTimer = null;
    }
    if (currentAudioPlayer && currentAudioPlayer.src) {
      currentAudioPlayer.pause();
      currentAudioPlayer.playbackRate = targetAudioRate;
    } else if (currentUtterance && currentSpokenText) {
      pausedRemainingSpeechText = estimateRemainingSpeechText();
      clearActiveSpeechSynthesis();
    }
    state.playStatus = 'paused';
    updatePlayButtonVisual();
    return;
  }

  if (state.playStatus === 'paused') {
    if (currentAudioPlayer && currentAudioPlayer.src) {
      currentAudioPlayer.playbackRate = targetAudioRate;
      return;
    }
    if (currentUtterance && currentSpokenText) {
      pausedRemainingSpeechText = estimateRemainingSpeechText();
      clearActiveSpeechSynthesis();
    }
  }
}

function prevSentence(): void {
  if (state.currentSentenceIdx > 0) {
    stopAllAudioPlayback();
    state.currentSentenceIdx--;
    updateDictationUI();
  }
}

function nextSentence(): void {
  const total = getCurrentPassage().sentences.length;
  if (state.currentSentenceIdx < total - 1) {
    stopAllAudioPlayback();
    state.currentSentenceIdx++;
    updateDictationUI();
  }
}

function updateDictationUI(): void {
  const total = getCurrentPassage().sentences.length;
  const idx = state.currentSentenceIdx;
  setText(
    'sentence-counter',
    state.uiLang === 'de' ? `Satz ${idx + 1} / ${total}` : `第 ${idx + 1} 句 / 共 ${total} 句`
  );

  const prevBtn = byId<HTMLButtonElement>('btn-prev-sentence');
  const nextBtn = byId<HTMLButtonElement>('btn-next-sentence');
  const finishBtn = byId('btn-finish-dictation');

  if (prevBtn) prevBtn.disabled = idx === 0;
  if (nextBtn && finishBtn) {
    if (idx === total - 1) {
      nextBtn.disabled = true;
      nextBtn.classList.add('opacity-35');
      finishBtn.classList.remove('hidden');
    } else {
      nextBtn.disabled = false;
      nextBtn.classList.remove('opacity-35');
      finishBtn.classList.add('hidden');
    }
  }
}

function toggleDictationTimer(): void {
  const btn = byId('challenge-timer-toggle');
  const text = byId('dictation-timer-text');
  const de = state.uiLang === 'de';
  if (!state.dictationTimerActive) {
    state.dictationTimerActive = true;
    state.dictationSeconds = 0;
    if (btn) {
      btn.className =
        'text-xs px-2.5 py-1.5 rounded-full bg-indigo-500/20 border border-indigo-400/50 text-indigo-600 dark:text-indigo-300 font-bold flex items-center gap-1.5 transition';
    }
    if (text) text.textContent = '00:00';
    state.dictationTimerInterval = setInterval(() => {
      state.dictationSeconds++;
      if (text) text.textContent = formatSeconds(state.dictationSeconds);
    }, 1000);
  } else {
    stopDictationTimer();
    state.dictationTimerActive = false;
    if (btn) {
      btn.className =
        'btn-secondary text-xs px-2.5 py-1.5 rounded-full border border-slate-200 text-slate-600 flex items-center gap-1.5 transition';
    }
    if (text) text.textContent = de ? 'Stoppuhr starten' : '开启计时挑战';
  }
}

function stopDictationTimer(): void {
  if (state.dictationTimerInterval) {
    clearInterval(state.dictationTimerInterval);
    state.dictationTimerInterval = null;
  }
}

function formatSeconds(totalSecs: number): string {
  const m = String(Math.floor(totalSecs / 60)).padStart(2, '0');
  const s = String(totalSecs % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function renderCheckSentence(): void {
  const p = getCurrentPassage();
  if (!p) return;
  const total = p.sentences.length;
  const idx = state.checkSentenceIdx;
  const sentence = p.sentences[idx] || '';

  setText(
    'check-sentence-label',
    state.uiLang === 'de' ? `Prüfe Satz ${idx + 1} / ${total}` : `核对第 ${idx + 1} 句 / 共 ${total} 句`
  );
  const prevBtn = byId<HTMLButtonElement>('btn-check-prev');
  const nextBtn = byId<HTMLButtonElement>('btn-check-next');
  if (prevBtn) prevBtn.disabled = idx === 0;
  if (nextBtn) nextBtn.disabled = idx === total - 1;

  const textBox = byId('check-sentence-text');
  const wordsContainer = byId('check-sentence-words');
  if (!textBox || !wordsContainer) return;
  textBox.innerHTML = '';
  wordsContainer.innerHTML = '';

  const words = sentence.split(' ');
  words.forEach((rawWord, wIdx) => {
    const cleanWord = rawWord.replace(/[.,!?„“":;]/g, '');
    const ruleType = (p.highlights || {})[cleanWord];
    const span = document.createElement('span');
    span.textContent = rawWord + (wIdx < words.length - 1 ? ' ' : '');

    if (ruleType === 'nomen') {
      span.className = 'text-blue-700 underline decoration-blue-300 decoration-2';
    } else if (ruleType === 'rule') {
      span.className = 'text-rose-600 bg-rose-50 px-1 rounded';
    }
    textBox.appendChild(span);

    if (cleanWord.length > 2) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className =
        'btn-secondary px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700 flex items-center gap-1 transition';
      chip.innerHTML = `<span>${escapeHtml(cleanWord)}</span> <i class="fa-solid fa-plus text-amber-500 text-[10px]"></i>`;
      chip.onclick = () =>
        void addWordToVocab(
          cleanWord,
          ruleType === 'nomen' ? '🔠 Nomen groß / 名词首字母大写' : '⚡ Rechtschreibung / 重点拼写词'
        );
      wordsContainer.appendChild(chip);
    }
  });
}

function prevCheckSentence(): void {
  if (state.checkSentenceIdx > 0) {
    stopAllAudioPlayback();
    state.checkSentenceIdx--;
    renderCheckSentence();
  }
}

function nextCheckSentence(): void {
  const total = getCurrentPassage().sentences.length;
  if (state.checkSentenceIdx < total - 1) {
    stopAllAudioPlayback();
    state.checkSentenceIdx++;
    renderCheckSentence();
  }
}

function updateSelfCheckProgress(): void {
  const checkedCount = document.querySelectorAll('.self-check-box:checked').length;
  if (checkedCount === 3) {
    showToast(
      state.uiLang === 'de' ? 'Super! Alle 3 Prüfschritte erledigt!' : '太仔细了！三项自查任务全部完成！'
    );
  }
}

async function addWordToVocab(word: string, tip: string): Promise<void> {
  const exists = state.vocabList.some((v) => v.word.toLowerCase() === word.toLowerCase());
  if (exists) {
    showToast(
      state.uiLang === 'de' ? `"${word}" ist schon im Wörterbuch` : `"${word}" 已经在生词本里啦`
    );
    return;
  }
  state.vocabList.unshift({ word, syllables: word, tip });
  setText('vocab-count-badge', String(state.vocabList.length));
  renderVocabList();
  await saveDiktatStateToCloud();
  showToast(
    state.uiLang === 'de' ? `"${word}" dauerhaft gespeichert!` : `已将 "${word}" 永久收录进生词本`
  );
}

async function addCustomVocab(): Promise<void> {
  const input = byId<HTMLInputElement>('parent-missed-word');
  if (!input) return;
  const val = input.value.trim();
  if (!val) return;
  await addWordToVocab(val, 'Eltern-Hinweis / 家长补充易错词');
  input.value = '';
}

async function completeSession(redirectToCheckin = false): Promise<void> {
  const p = getCurrentPassage();
  if (!p) return;
  const code = ensurePassageCode(p);
  const metrics = analyzePassageMetrics(p);
  const checkedCount = document.querySelectorAll('.self-check-box:checked').length;
  const durationSec = state.dictationTimerActive ? state.dictationSeconds : 0;
  const comp = calcCompetitionScore(durationSec, metrics);

  if (!Array.isArray(state.sessionLogs)) state.sessionLogs = [];
  state.sessionLogs.unshift({
    id: `dk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: `[${code}] ${p.title}`,
    sentenceCount: p.sentences.length,
    metrics,
    durationSec,
    compScore: comp.score,
    wpm: comp.wpm,
    secPerWord: comp.secPerWord,
    selfCheckCount: checkedCount,
    parentStars: 0,
    status: 'pending_review',
    ts: Date.now(),
  });
  state.sessionLogs = state.sessionLogs.slice(0, 60);

  if (durationSec > 5) {
    if (!state.bestTimeSeconds || durationSec < state.bestTimeSeconds) {
      state.bestTimeSeconds = durationSec;
    }
    if (comp.score > (state.bestCompScore || 0)) {
      state.bestCompScore = comp.score;
    }
  }

  await saveDiktatStateToCloud();

  if (redirectToCheckin) {
    showToast(
      state.uiLang === 'de'
        ? '✅ Gespeichert! Weiter zur Aufgabenliste...'
        : '✅ 学习记录已保存，正在前往每日任务列表打卡...'
    );
    setTimeout(() => {
      window.location.href = '/checkin.html?from=diktat';
    }, 750);
    return;
  }

  showToast(
    state.uiLang === 'de'
      ? '✅ Lernprotokoll gespeichert! Sag deinen Eltern Bescheid & mach den Check-in!'
      : '✅ 学习记录已归档！快喊爸爸妈妈批改，并去任务列表打卡吧！'
  );
  goToStep(1);
}

function openModal(id: string): void {
  byId(id)?.classList.remove('hidden');
}

function closeModal(id: string): void {
  byId(id)?.classList.add('hidden');
}

async function openRankModal(): Promise<void> {
  updateDiktatStatsUi();
  openModal('rank-modal');
  const de = state.uiLang === 'de';
  if (state.leaderboardOptIn) {
    setText(
      'ui-rank-privacy-text',
      de ? '🌍 Cloud-Rangliste aktiv (nur Fachwerte)' : '🌍 已开启学科云端排行（仅展示科学学科成绩）'
    );
    try {
      state.cloudLeaderboard = await GrowthCore.fetchLeaderboard('diktat');
    } catch {
      // keep existing leaderboard
    }
  } else {
    setText(
      'ui-rank-privacy-text',
      de ? '🔒 Lokalmodus aktiv (Eltern können Cloud aktivieren)' : '🔒 当前为本机私密模式（家长后台可开启云端排行）'
    );
    state.cloudLeaderboard = [];
  }
  renderLeaderboard();
}

function switchRankDimension(dim: RankDimension): void {
  state.rankDimension = dim;
  const tabStars = byId('rank-tab-stars');
  const tabSpeed = byId('rank-tab-speed');
  if (tabStars) {
    tabStars.className =
      dim === 'stars'
        ? 'py-1.5 rounded-lg text-xs font-extrabold bg-brand-600 text-white shadow-xs transition'
        : 'py-1.5 rounded-lg text-xs font-bold text-slate-500 transition';
  }
  if (tabSpeed) {
    tabSpeed.className =
      dim === 'speed'
        ? 'py-1.5 rounded-lg text-xs font-extrabold bg-brand-600 text-white shadow-xs transition'
        : 'py-1.5 rounded-lg text-xs font-bold text-slate-500 transition';
  }
  renderLeaderboard();
}

function copyAiPrompt(): void {
  const fallbackCopy = (): void => {
    const ta = byId<HTMLTextAreaElement>('json-paste-input');
    if (ta) {
      ta.value = AI_PROMPT_TEXT;
      ta.select();
      document.execCommand('copy');
    }
    showToast(state.uiLang === 'de' ? '📋 Prompt kopiert!' : '📋 提示词已复制！');
  };

  if (navigator.clipboard?.writeText) {
    navigator.clipboard
      .writeText(AI_PROMPT_TEXT)
      .then(() => {
        showToast(
          state.uiLang === 'de'
            ? '📋 Prompt kopiert! In deiner KI-App einfügen'
            : '📋 提示词已复制！粘贴到任意 AI 工具即可生成 JSON'
        );
      })
      .catch(fallbackCopy);
  } else {
    fallbackCopy();
  }
}

async function applyParsedPassage(parsed: ParsedPassageInput, maxSentences = 99): Promise<void> {
  const highlightsMap: Record<string, HighlightRule> = {};
  (parsed.nomenWords || []).forEach((w) => {
    highlightsMap[w.replace(/[.,!?„“":;]/g, '')] = 'nomen';
  });
  (parsed.ruleWords || []).forEach((w) => {
    highlightsMap[w.replace(/[.,!?„“":;]/g, '')] = 'rule';
  });

  const genCode = generateNextDateDocCode('DE');

  const newPassage: DiktatPassage = {
    docCode: genCode,
    title: parsed.title || (state.uiLang === 'de' ? 'Importierter Lesetext' : '导入的阅读短文'),
    isCustom: true,
    sentences: (parsed.sentences || []).slice(0, maxSentences),
    highlights: highlightsMap,
    focusWords: (parsed.focusWords || []).slice(0, 4),
    quiz: parsed.quiz || {
      question: 'Hast du den Text gut gelesen?',
      options: ['A) Ja, alles klar!'],
      correctIdx: 0,
    },
  };

  passagesData.unshift(newPassage);
  state.currentPassageIdx = 0;
  loadPassage(0);
  await saveDiktatStateToCloud();
  closeModal('import-modal');
  goToStep(1);
  showToast(
    state.uiLang === 'de'
      ? `✨ Text [${genCode}] importiert!`
      : `✨ 导入成功！编号 [${genCode}] 已同步至云端`
  );
}

async function pasteDiktatJsonFromClipboard(): Promise<void> {
  const text = await readClipboardText();
  const input = byId<HTMLTextAreaElement>('json-paste-input');
  if (text && input) {
    input.value = text;
    previewDiktatJsonInput();
    showToast(state.uiLang === 'de' ? '📥 Aus Zwischenablage eingefügt' : '📥 已从剪贴板粘贴');
  } else {
    showToast(state.uiLang === 'de' ? 'Bitte manuell einfügen' : '请手动粘贴 JSON 内容');
  }
}

function previewDiktatJsonInput(): void {
  const box = byId('diktat-json-preview');
  if (!box) return;
  const raw = byId<HTMLTextAreaElement>('json-paste-input')?.value.trim() || '';
  if (!raw) {
    box.classList.add('hidden');
    return;
  }
  const de = state.uiLang === 'de';
  const res = extractJsonFromAiOutput<ParsedPassageInput>(raw);
  box.classList.remove('hidden');
  if (!res.ok || !res.data || !Array.isArray(res.data.sentences) || res.data.sentences.length === 0) {
    box.className = 'px-3 py-2 rounded-xl text-xs font-bold bg-rose-50 border border-rose-200 text-rose-700';
    box.textContent = de
      ? '⚠️ JSON noch unvollständig oder fehlende „sentences“'
      : '⚠️ JSON 尚未完整或缺少 sentences 字段，请确认复制完整';
    return;
  }
  const d = res.data;
  const sentenceCount = d.sentences?.length ?? 0;
  const title = d.title || (de ? 'Lesetext' : '未命名短文');
  const focusCount = Array.isArray(d.focusWords) ? d.focusWords.length : 0;
  box.className = 'px-3 py-2 rounded-xl text-xs font-bold bg-emerald-50 border border-emerald-200 text-emerald-800';
  box.textContent = de
    ? `✅ Bereit: „${title}“ · ${sentenceCount} Sätze · ${focusCount} Lernwörter`
    : `✅ 校验通过：「${title}」· ${sentenceCount} 句 · ${focusCount} 个重点词`;
}

async function importFromJsonText(): Promise<void> {
  const input = byId<HTMLTextAreaElement>('json-paste-input');
  const raw = input?.value.trim() || '';
  if (!raw) {
    showToast(state.uiLang === 'de' ? 'Bitte JSON-Code einfügen!' : '请先粘贴 JSON 内容！');
    return;
  }
  try {
    const extracted = extractJsonFromAiOutput<ParsedPassageInput>(raw);
    if (!extracted.ok || !extracted.data) throw new Error('Invalid JSON');
    const parsed = extracted.data;
    if (!Array.isArray(parsed.sentences) || parsed.sentences.length === 0) {
      throw new Error('Missing sentences');
    }
    await applyParsedPassage(parsed, 99);
    if (input) input.value = '';
    byId('diktat-json-preview')?.classList.add('hidden');
  } catch {
    showToast(
      state.uiLang === 'de' ? '❌ Ungültiges JSON-Format' : '❌ JSON 格式解析失败，请确认粘贴完整'
    );
  }
}

function renderVocabList(): void {
  const container = byId('vocab-list-container');
  if (!container) return;
  container.innerHTML = '';
  const de = state.uiLang === 'de';
  if (state.vocabList.length === 0) {
    container.innerHTML = `<div class="text-center text-xs text-slate-400 py-8">${de ? 'Noch keine Lernwörter gespeichert. Super!' : '生词本已全部清空，真棒！'}</div>`;
    return;
  }
  state.vocabList.forEach((item, idx) => {
    const card = document.createElement('div');
    card.className = 'flex items-center justify-between p-3 rounded-2xl bg-amber-50/60 border border-amber-200/60';

    const left = document.createElement('div');
    const wordEl = document.createElement('div');
    wordEl.className = 'font-kid font-extrabold text-base text-slate-800';
    wordEl.textContent = item.word;
    const tipEl = document.createElement('div');
    tipEl.className = 'text-xs text-slate-500';
    tipEl.textContent = item.tip;
    left.appendChild(wordEl);
    left.appendChild(tipEl);

    const actions = document.createElement('div');
    actions.className = 'flex items-center gap-2';

    const speakBtn = document.createElement('button');
    speakBtn.type = 'button';
    speakBtn.className = 'btn-secondary w-8 h-8 rounded-xl bg-white text-brand-600 shadow-2xs flex items-center justify-center';
    speakBtn.title = de ? 'Anhören' : '朗读发音';
    speakBtn.innerHTML = '<i class="fa-solid fa-volume-high text-xs"></i>';
    speakBtn.addEventListener('click', () => speakText(item.word, 0.8));

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn-secondary w-8 h-8 rounded-xl bg-white text-emerald-600 shadow-2xs flex items-center justify-center';
    removeBtn.title = de ? 'Gelernt! Entfernen' : '已掌握，移出生词本';
    removeBtn.innerHTML = '<i class="fa-solid fa-check text-xs"></i>';
    removeBtn.addEventListener('click', () => void removeVocab(idx));

    actions.appendChild(speakBtn);
    actions.appendChild(removeBtn);

    card.appendChild(left);
    card.appendChild(actions);
    container.appendChild(card);
  });
}

async function removeVocab(idx: number): Promise<void> {
  state.vocabList.splice(idx, 1);
  setText('vocab-count-badge', String(state.vocabList.length));
  renderVocabList();
  await saveDiktatStateToCloud();
  showToast(state.uiLang === 'de' ? 'Super, Wort gemeistert!' : '太棒了，又攻克了一个生词！');
}

function renderLeaderboard(): void {
  const container = byId('leaderboard-list');
  if (!container) return;
  container.innerHTML = '';
  const de = state.uiLang === 'de';
  const me = getMyDiktatSummary();
  const creds = GrowthCore.getCredentials();

  if (!state.leaderboardOptIn) {
    setText('ui-rank-list-lbl', de ? 'Meine persönlichen Bestleistungen' : '我的本机历史最佳纪录');
    const logs = [...(state.sessionLogs || [])].map((lg) => {
      const m = lg.metrics || {
        wordCount: (lg.sentenceCount || 5) * 10,
        difficultyMultiplier: 1.1,
        staminaMultiplier: 1.0,
      };
      const comp = lg.compScore
        ? { score: Number(lg.compScore), wpm: Number(lg.wpm) || 0 }
        : calcCompetitionScore(lg.durationSec, m);
      return { ...lg, _metrics: m, _comp: comp };
    });

    if (logs.length === 0) {
      container.innerHTML = `<div class="text-center text-xs text-slate-400 py-6">${de ? 'Noch keine abgeschlossenen Diktate.' : '完成听写并由家长评星后，这里会记录你的每一次进步！'}</div>`;
      return;
    }

    const sortedLogs =
      state.rankDimension === 'speed'
        ? logs.filter((x) => Number(x.durationSec) > 5).sort((a, b) => b._comp.score - a._comp.score)
        : logs.sort(
            (a, b) => (Number(b.parentStars) || 0) - (Number(a.parentStars) || 0) || b.ts - a.ts
          );

    if (sortedLogs.length === 0) {
      container.innerHTML = `<div class="text-center text-xs text-slate-400 py-6">${de ? 'Aktiviere die Stoppuhr beim Diktat für die Leistungs-Liste!' : '听写时开启顶部「计时挑战」即可计算科学竞赛效能分！'}</div>`;
      return;
    }

    sortedLogs.slice(0, 10).forEach((lg, idx) => {
      const row = document.createElement('div');
      row.className = 'surface-soft flex items-center justify-between p-3 rounded-2xl border border-slate-200/60 gap-2';
      const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
      const subMeta = `${lg._metrics.wordCount}${de ? 'W' : '词'} · ×${lg._metrics.difficultyMultiplier}`;
      const rightVal =
        state.rankDimension === 'speed'
          ? `<div class="text-right"><div class="font-kid font-extrabold text-xs text-indigo-600 dark:text-indigo-300">⚡ ${lg._comp.score} ${de ? 'Pkt' : '分'}</div><div class="text-[10px] text-slate-400">${lg._comp.wpm} WPM · ${formatSeconds(Number(lg.durationSec))}</div></div>`
          : `<div class="text-right"><div class="font-kid font-extrabold text-xs text-amber-600 dark:text-amber-300">${Number(lg.parentStars) > 0 ? '⭐'.repeat(Number(lg.parentStars)) : de ? '⏳ Offen' : '⏳ 待评星'}</div><div class="text-[10px] text-slate-400">${subMeta}</div></div>`;
      row.innerHTML = `
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="text-sm font-black shrink-0">${medal}</span>
          <div class="min-w-0">
            <div class="font-kid font-bold text-xs text-slate-800 truncate">${escapeHtml(lg.title)}</div>
            <div class="text-[10px] text-slate-400">${escapeHtml(new Date(lg.ts).toLocaleDateString())} · ${subMeta}</div>
          </div>
        </div>
        <div class="shrink-0">${rightVal}</div>
      `;
      container.appendChild(row);
    });
    return;
  }

  setText(
    'ui-rank-list-lbl',
    state.rankDimension === 'speed'
      ? de
        ? 'Cloud-Leistungs-Rangliste (Gewichtet)'
        : '云端竞赛效能加权榜（词速×难度）'
      : de
        ? 'Cloud-Sterne-Rangliste'
        : '云端家长评星总榜'
  );

  const map = new Map<string, DiktatLeaderboardRow>();
  (state.cloudLeaderboard || []).forEach((item) => {
    if (item && item.room) map.set(item.room, { ...item });
  });
  const myKey = creds.room || 'LOCAL_ME';
  map.set(myKey, {
    room: myKey,
    childName: me.childName,
    totalStars: me.totalStars,
    completedCount: me.completedCount,
    bestTimeSeconds: me.bestTimeSeconds,
    bestCompScore: me.bestCompScore,
    bestWpm: me.bestWpm,
    bestDiffMult: me.bestDiffMult,
    isMe: true,
  });

  let list: DiktatLeaderboardRow[] = Array.from(map.values());
  if (state.rankDimension === 'speed') {
    list = list
      .filter((x) => Number(x.bestCompScore) > 0 || Number(x.bestTimeSeconds) > 5)
      .map((x) => {
        const fallbackScore =
          Number(x.bestCompScore) > 0
            ? Number(x.bestCompScore)
            : Math.round((50 / (Number(x.bestTimeSeconds) / 60)) * 10);
        return { ...x, _rankScore: fallbackScore };
      })
      .sort((a, b) => (b._rankScore || 0) - (a._rankScore || 0));
  } else {
    list.sort(
      (a, b) =>
        (Number(b.totalStars) || 0) - (Number(a.totalStars) || 0) ||
        (Number(b.completedCount) || 0) - (Number(a.completedCount) || 0)
    );
  }

  if (list.length === 0) {
    container.innerHTML = `<div class="text-center text-xs text-slate-400 py-6">${de ? 'Noch keine Einträge in dieser Kategorie.' : '该维度暂无有效上榜纪录，快去开启计时挑战吧！'}</div>`;
    return;
  }

  list.forEach((user, index) => {
    const isMe = Boolean(user.isMe || (creds.room && user.room === creds.room));
    const row = document.createElement('div');
    row.className = `flex items-center justify-between p-3 rounded-2xl border ${isMe ? 'bg-brand-50 border-brand-400/60' : 'surface-soft bg-slate-50 border-slate-200/60'}`;
    const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`;
    const scoreHtml =
      state.rankDimension === 'speed'
        ? `<div class="text-right"><div class="font-kid font-extrabold text-xs sm:text-sm text-indigo-600 dark:text-indigo-300">⚡ ${user._rankScore || 0} ${de ? 'Pkt' : '分'}</div><div class="text-[10px] text-slate-400">${user.bestWpm ? `${user.bestWpm} WPM · ×${user.bestDiffMult || 1}` : formatSeconds(Number(user.bestTimeSeconds) || 0)}</div></div>`
        : `<div class="font-kid font-extrabold text-xs sm:text-sm text-slate-800">${user.totalStars || 0} ⭐ (${user.completedCount || 0}${de ? 'x' : '篇'})</div>`;
    row.innerHTML = `
      <div class="flex items-center gap-2.5 min-w-0">
        <span class="text-base shrink-0">${medal}</span>
        <span class="font-kid font-bold text-sm truncate ${isMe ? 'text-brand-600 dark:text-blue-300' : 'text-slate-700'}">${escapeHtml(user.childName)}</span>
      </div>
      <div class="shrink-0">${scoreHtml}</div>
    `;
    container.appendChild(row);
  });
}

function showToast(msg: string): void {
  const toast = byId('toast-message');
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.remove('hidden');
  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.add('hidden');
  }, 2600);
}

// Expose all inline HTML event handlers onto window for Vite ES module scope
Object.assign(window, {
  cycleEyeMode,
  toggleUiLanguage,
  openModal,
  closeModal,
  openPdfPreview,
  closePdfPreview,
  triggerPdfPrint,
  setPdfFont,
  openRankModal,
  switchRankDimension,
  openLibraryModal,
  renderLibraryList,
  selectPassageFromLibrary,
  deletePassageFromLibrary,
  restoreDefaultPassages,
  forceManualCloudSync,
  goToStep,
  toggleHighlightHelp,
  speakFullPassage,
  speakText,
  speakCheckSentence,
  changeHandwritingStyle,
  changeLineaturMode,
  changeTraceMode,
  toggleDictationTimer,
  togglePlayPauseSentence,
  restartCurrentSentence,
  setSpeechRate,
  togglePunctMode,
  toggleChunkMode,
  prevSentence,
  nextSentence,
  prevCheckSentence,
  nextCheckSentence,
  updateSelfCheckProgress,
  addCustomVocab,
  removeVocab,
  completeSession,
  copyAiPrompt,
  pasteDiktatJsonFromClipboard,
  previewDiktatJsonInput,
  importFromJsonText,
  // Preserve defaultPassages reference for debugging compatibility if needed
  defaultPassages,
});

if ('speechSynthesis' in window) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices();
  };
}

async function init(): Promise<void> {
  const savedEye = localStorage.getItem(EYE_MODE_KEY);
  if (savedEye === 'sepia' || savedEye === 'dark' || savedEye === 'light') {
    state.eyeMode = savedEye;
  }
  applyEyeMode();
  await syncWithGrowthCore();
  applyUiLanguage();
  loadPassage(0);
  setText('vocab-count-badge', String(state.vocabList.length));
  renderVocabList();
  renderLeaderboard();
  goToStep(1);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    void init();
  });
} else {
  void init();
}
