import '@styles/app.css';
import '@styles/hanzi.css';
import HanziWriter from 'hanzi-writer';
import {
  GrowthCore,
  escapeHtml,
  extractJsonFromAiOutput,
  readClipboardText,
  registerServiceWorker,
} from '@core/index';
import {
  DEFAULT_LESSONS,
  I18N,
  cloneDefaultLessons,
  type CharStrokeData,
  type HanziActiveBatch,
  type HanziCharItem,
  type HanziCloudState,
  type HanziLang,
  type HanziLesson,
  type HanziMasteryEntry,
  type HanziPrintedArchive,
  type HanziReviewCharDetail,
  type HanziReviewLog,
} from './data';
import { buildPrintSheetHtml } from './print';

registerServiceWorker();

type HanziWriterInstance = ReturnType<typeof HanziWriter.create>;

// ==================== 1. 状态管理 ====================
let uiLang: HanziLang = localStorage.getItem('gc_hanzi_lang') === 'de' ? 'de' : 'zh';
let batchSize = parseInt(localStorage.getItem('gc_hanzi_batch_size') || '8', 10) || 8;
let lessons: HanziLesson[] = [];
let selectedLessonId = '';
let hiddenDefaultLessonIds: string[] = [];
let charMasteryMap: Record<string, HanziMasteryEntry> = {};
let printedArchives: HanziPrintedArchive[] = [];
let reviewLogs: HanziReviewLog[] = [];
let bestCompScore = 0;
let leaderboardOptIn = false;
let childName = '小勇士';
let dailySeqMap: Record<string, number> = {};
let activeBatch: HanziActiveBatch = {
  batchCode: '',
  title: '',
  story: '',
  chars: [],
  stampedChars: [],
  batchMistakes: {},
};

let currentIndex = 0;
let blindExamMode = false;
let previewShowOutline = true;
let writerInstance: HanziWriterInstance | null = null;
let currentMistakes = 0;
const strokeDataCache: Record<string, CharStrokeData> = {};
let elapsedSeconds = 0;
let blindExamStartTs = 0;
let toastTimer: number | undefined;

const isDe = (): boolean => uiLang === 'de';
const msg = (zh: string, de: string): string => (isDe() ? de : zh);

function byId<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

function setText(id: string, value: string): void {
  const el = byId(id);
  if (el) el.textContent = value;
}

function escapeSingleQuotedJs(val: string): string {
  return escapeHtml(val.replace(/\\/g, '\\\\').replace(/'/g, "\\'"));
}

async function initPage(): Promise<void> {
  const creds = GrowthCore.getCredentials();
  const room = creds.room || localStorage.getItem('accompanying_room_code') || 'LOCAL';
  setText('room-pill', room);

  window.setInterval(() => {
    elapsedSeconds++;
    const m = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
    const s = String(elapsedSeconds % 60).padStart(2, '0');
    setText('timer-display', `${m}:${s}`);
  }, 1000);

  await loadStateFromStorageAndCloud();
  updateLangUI();
  updateBatchSizeButtons();
  if (!activeBatch.chars?.length) rollNextDailyBatch(false);
  else renderOverview();
}

function getTodayYYMMDD(): string {
  const d = new Date();
  return `${String(d.getFullYear()).slice(-2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
}

function allocateNextBatchCode(): string {
  const today = getTodayYYMMDD();
  let maxSeq = dailySeqMap[today] || 0;
  const re = new RegExp(`^CN-${today}-(\\d+)$`);
  [...printedArchives, activeBatch].forEach((a) => {
    const m = String(a?.batchCode || '').match(re);
    if (m) maxSeq = Math.max(maxSeq, parseInt(m[1], 10));
  });
  dailySeqMap[today] = maxSeq + 1;
  return `CN-${today}-${String(dailySeqMap[today]).padStart(2, '0')}`;
}

// ==================== 2. 无损合并旧生词本 & 云端同步 ====================
async function loadStateFromStorageAndCloud(): Promise<void> {
  const creds = GrowthCore.getCredentials();
  const guardRoom = localStorage.getItem('accompanying_hanzi_room_guard');
  if (creds.room && guardRoom !== creds.room) {
    localStorage.removeItem('gc_hanzi_state_v3');
    localStorage.setItem('accompanying_hanzi_room_guard', creds.room);
  }

  const mergeChar = (ch: string | undefined, info: Partial<HanziMasteryEntry> = {}): void => {
    if (!ch || !/[\u4e00-\u9fa5]/.test(String(ch))) return;
    const c = String(ch).trim().slice(0, 1);
    const old: HanziMasteryEntry = charMasteryMap[c] || {
      char: c,
      pinyin: '',
      radical: '',
      words: '',
      level: 0,
      mistakes: 0,
      lastReviewed: 0,
    };
    const mergedWords = [
      ...new Set(
        [old.words, info.words]
          .filter(Boolean)
          .join('、')
          .split(/[、，,;/\s]+/)
          .map((w) => w.trim())
          .filter(Boolean)
      ),
    ]
      .slice(0, 4)
      .join('、');
    charMasteryMap[c] = {
      ...old,
      ...info,
      char: c,
      pinyin: info.pinyin || old.pinyin,
      radical: info.radical || old.radical,
      words: mergedWords || old.words || c,
      level: Math.max(old.level || 0, info.level || 0),
      mistakes: info.mistakes ?? old.mistakes ?? 0,
      lastReviewed: Math.max(old.lastReviewed || 0, info.lastReviewed || 0),
    };
  };

  const mergeLessons = (list: HanziLesson[] = []): void => {
    const map = new Map<string, HanziLesson>(
      lessons
        .filter((l) => Boolean(l?.id) && !hiddenDefaultLessonIds.includes(l.id))
        .map((l) => [l.id, l])
    );
    list.forEach((l) => {
      if (!l?.chars?.length) return;
      const lid = l.id || 'lesson-' + encodeURIComponent(l.title || 'bank');
      if (hiddenDefaultLessonIds.includes(lid)) return;
      const prev = map.get(lid);
      if (prev) {
        const cMap = new Map<string, HanziCharItem>(
          [...(prev.chars || []), ...(l.chars || [])]
            .filter((x) => Boolean(x?.char))
            .map((x) => [x.char, x])
        );
        map.set(lid, { ...prev, ...l, id: lid, chars: Array.from(cMap.values()) });
      } else {
        map.set(lid, { ...l, id: lid });
      }
    });
    lessons = Array.from(map.values());
  };

  lessons = cloneDefaultLessons();
  const recovered: Array<Partial<HanziMasteryEntry> & { char: string }> = [];

  ['accompanying_hanzi_master_v2', 'gc_hanzi_state_v2', 'gc_hanzi_state_v1'].forEach((k) => {
    try {
      const leg = JSON.parse(localStorage.getItem(k) || 'null') as HanziCloudState | null;
      if (!leg) return;
      if (Array.isArray(leg.hiddenDefaultLessonIds)) {
        hiddenDefaultLessonIds.push(...leg.hiddenDefaultLessonIds);
      }
      if (Array.isArray(leg.customLessons)) mergeLessons(leg.customLessons);
      if (Array.isArray(leg.lessons)) mergeLessons(leg.lessons);
      if (Array.isArray(leg.reviewLogs)) {
        const rMap = new Map<string, HanziReviewLog>(
          [...reviewLogs, ...leg.reviewLogs]
            .filter((x) => Boolean(x?.id))
            .map((x) => [x.id, x])
        );
        reviewLogs = Array.from(rMap.values());
      }
      (leg.vocabList || []).forEach((v) => {
        if (v?.char) {
          recovered.push({
            char: v.char,
            pinyin: v.pinyin,
            radical: v.radical,
            words: v.words || v.word,
            level: v.mastered ? 3 : v.level || 1,
            mistakes: v.mistakes,
            lastReviewed: v.lastReviewed,
          });
        }
      });
      Object.values(leg.charMasteryMap || {}).forEach((m) => {
        if (m?.char) {
          recovered.push({ ...m, char: m.char });
        }
      });
    } catch {
      // ignore malformed legacy state
    }
  });

  try {
    const parsed = JSON.parse(localStorage.getItem('gc_hanzi_state_v3') || 'null') as HanziCloudState | null;
    if (parsed) {
      hiddenDefaultLessonIds = [
        ...new Set([...hiddenDefaultLessonIds, ...(parsed.hiddenDefaultLessonIds || [])]),
      ];
      selectedLessonId = parsed.selectedLessonId || '';
      lessons = lessons.filter((d) => !hiddenDefaultLessonIds.includes(d.id));
      if (parsed.lessons?.length) mergeLessons(parsed.lessons);
      charMasteryMap = (parsed.charMasteryMap as Record<string, HanziMasteryEntry>) || {};
      printedArchives = parsed.printedArchives || [];
      if (Array.isArray(parsed.reviewLogs)) {
        const rMap = new Map<string, HanziReviewLog>(
          [...reviewLogs, ...parsed.reviewLogs]
            .filter((x) => Boolean(x?.id))
            .map((x) => [x.id, x])
        );
        reviewLogs = Array.from(rMap.values());
      }
      bestCompScore = Math.max(bestCompScore, Number(parsed.bestCompScore) || 0);
      leaderboardOptIn = Boolean(parsed.leaderboardOptIn);
      dailySeqMap = parsed.dailySeqMap || {};
      if (parsed.activeBatch?.chars) {
        activeBatch = {
          batchCode: parsed.activeBatch.batchCode || '',
          title: parsed.activeBatch.title || '',
          story: parsed.activeBatch.story || '',
          chars: parsed.activeBatch.chars,
          stampedChars: parsed.activeBatch.stampedChars || [],
          batchMistakes: parsed.activeBatch.batchMistakes || {},
        };
      }
    }
  } catch {
    // ignore malformed v3 state
  }

  recovered.forEach((rc) => mergeChar(rc.char, rc));
  if (recovered.length > 0) {
    const legId = 'lesson-recovered-legacy';
    const exist = lessons.find((l) => l.id === legId);
    const extra = recovered.filter((rc) => !exist?.chars?.some((c) => c.char === rc.char));
    if (extra.length) {
      const extraChars: HanziCharItem[] = extra.map((rc) => ({
        char: rc.char,
        pinyin: rc.pinyin || charMasteryMap[rc.char]?.pinyin || '',
        radical: rc.radical || charMasteryMap[rc.char]?.radical || '',
        words: rc.words || charMasteryMap[rc.char]?.words || rc.char,
      }));
      if (exist) {
        exist.chars.push(...extraChars);
      } else {
        lessons.unshift({
          id: legId,
          title: '原有生词本（已合并）',
          story: `复习生字：${extraChars.map((x) => x.char).join('、')}。`,
          chars: extraChars,
        });
      }
    }
  }

  ensureAllCharsInMastery();

  try {
    const mainSt = await GrowthCore.pullMainState();
    if (mainSt?.childName) childName = mainSt.childName;
    const cloud = await GrowthCore.loadModuleData<HanziCloudState | null>('hanzi', null);
    if (cloud && typeof cloud === 'object') {
      if (typeof cloud.leaderboardOptIn === 'boolean') leaderboardOptIn = cloud.leaderboardOptIn;
      if (Number(cloud.bestCompScore) > 0) {
        bestCompScore = Math.max(bestCompScore, Number(cloud.bestCompScore));
      }
      if (Array.isArray(cloud.reviewLogs)) {
        const rMap = new Map<string, HanziReviewLog>(
          [...reviewLogs, ...cloud.reviewLogs]
            .filter((x) => Boolean(x?.id))
            .map((x) => [x.id, x])
        );
        reviewLogs = Array.from(rMap.values())
          .sort((a, b) => (b.ts || 0) - (a.ts || 0))
          .slice(0, 60);
      }
      if (Array.isArray(cloud.hiddenDefaultLessonIds)) {
        hiddenDefaultLessonIds = [
          ...new Set([...hiddenDefaultLessonIds, ...cloud.hiddenDefaultLessonIds]),
        ];
      }
      lessons = lessons.filter((l) => !hiddenDefaultLessonIds.includes(l.id));
      mergeLessons(cloud.lessons || cloud.customLessons || []);
      (cloud.vocabList || []).forEach((v) => {
        if (v?.char) {
          mergeChar(v.char, {
            char: v.char,
            pinyin: v.pinyin,
            radical: v.radical,
            words: v.words || v.word,
            level: v.mastered ? 3 : v.level || 1,
            mistakes: v.mistakes,
            lastReviewed: v.lastReviewed,
          });
        }
      });
      Object.entries(cloud.charMasteryMap || {}).forEach(([ch, val]) => mergeChar(ch, val));
      if (Array.isArray(cloud.printedArchives)) {
        const aMap = new Map<string, HanziPrintedArchive>(
          [...printedArchives, ...cloud.printedArchives].map((a) => [a.batchCode, a])
        );
        printedArchives = Array.from(aMap.values()).sort(
          (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
        );
      }
      Object.entries(cloud.dailySeqMap || {}).forEach(([k, v]) => {
        dailySeqMap[k] = Math.max(dailySeqMap[k] || 0, v || 0);
      });
    }
  } catch {
    // fallback to local state
  }

  if (!lessons.length) {
    hiddenDefaultLessonIds = [];
    lessons = cloneDefaultLessons();
  }
  ensureAllCharsInMastery();
  updateStarBadge();
}

function ensureAllCharsInMastery(): void {
  lessons.forEach((les) =>
    (les.chars || []).forEach((c) => {
      const old = charMasteryMap[c.char];
      charMasteryMap[c.char] = {
        char: c.char,
        pinyin: c.pinyin || old?.pinyin || '',
        radical: c.radical || old?.radical || '',
        words: c.words || old?.words || '',
        level: old?.level || 0,
        mistakes: old?.mistakes || 0,
        lastReviewed: old?.lastReviewed || 0,
        lessonId: les.id,
      };
    })
  );
}

async function persistState(): Promise<void> {
  const parentStarsTotal = reviewLogs.reduce(
    (s, lg) => s + (Number(lg.stars ?? lg.parentStars) || 0),
    0
  );
  const totalPassedChars = reviewLogs.reduce((s, lg) => s + (Number(lg.passedCount) || 0), 0);
  const payload = {
    lessons,
    customLessons: lessons,
    selectedLessonId,
    hiddenDefaultLessonIds,
    charMasteryMap,
    printedArchives,
    reviewLogs,
    bestCompScore,
    leaderboardOptIn,
    dailySeqMap,
    activeBatch,
    updatedAt: Date.now(),
  };

  try {
    localStorage.setItem('gc_hanzi_state_v3', JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }

  try {
    localStorage.setItem(
      'accompanying_hanzi_master_v2',
      JSON.stringify({
        customLessons: lessons,
        reviewLogs,
        bestCompScore,
        leaderboardOptIn,
      })
    );
  } catch {
    // ignore storage quota errors
  }

  updateStarBadge();
  try {
    await GrowthCore.saveModuleData('hanzi', payload);
  } catch {
    // ignore network failure
  }

  try {
    await GrowthCore.syncLeaderboard('hanzi', {
      enabled: Boolean(leaderboardOptIn),
      childName,
      totalStars: parentStarsTotal,
      completedCount: totalPassedChars,
      bestCompScore,
    });
  } catch {
    // ignore leaderboard failure
  }
}

async function manualForceSyncHanzi(): Promise<void> {
  await loadStateFromStorageAndCloud();
  await persistState();
  renderOverview();
  const libModal = byId('modal-library');
  if (libModal && !libModal.classList.contains('hidden')) {
    renderLessonsList();
    renderArchivesList();
  }
  showToast(msg('☁️ 云端同步完成', '☁️ Cloud synchronisiert'));
}

function updateStarBadge(): void {
  const parentStars = reviewLogs.reduce(
    (s, lg) => s + (Number(lg.stars ?? lg.parentStars) || 0),
    0
  );
  const mastered = Object.values(charMasteryMap).filter((x) => (x.level || 0) >= 3).length;
  setText('star-count', String(parentStars > 0 ? parentStars : mastered));
}

// ==================== 3. 每日滚动抽题 ====================
function setBatchSize(sz: number): void {
  batchSize = sz;
  localStorage.setItem('gc_hanzi_batch_size', String(sz));
  updateBatchSizeButtons();
  rollNextDailyBatch(true);
}

function updateBatchSizeButtons(): void {
  const unit = isDe() ? ' Z.' : '字';
  [6, 8, 10].forEach((sz) => {
    const btn = byId(`size-btn-${sz}`);
    if (!btn) return;
    btn.textContent = `${sz}${unit}`;
    btn.className =
      sz === batchSize
        ? 'px-2 py-1 rounded-lg text-[11px] font-black bg-teal-700 text-white shadow-xs'
        : 'px-2 py-1 rounded-lg text-[11px] font-black text-stone-600 hover:bg-stone-200';
  });
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function rollNextDailyBatch(notify = false): void {
  ensureAllCharsInMastery();
  const all = Object.values(charMasteryMap);
  if (!all.length) return;

  const focus =
    (selectedLessonId && lessons.find((l) => l.id === selectedLessonId)) ||
    lessons[lessons.length - 1] ||
    DEFAULT_LESSONS[0];
  const focusSet = new Set((focus.chars || []).map((c) => c.char));
  const prevSet = new Set((activeBatch.chars || []).map((c) => c.char));

  const sortDue = (a: HanziMasteryEntry, b: HanziMasteryEntry): number =>
    (a.level || 0) - (b.level || 0) || (a.lastReviewed || 0) - (b.lastReviewed || 0);

  const pools: HanziMasteryEntry[][] = [
    ...(selectedLessonId
      ? [
          shuffle(all.filter((x) => focusSet.has(x.char) && (x.level || 0) < 3)).sort(sortDue),
          shuffle(all.filter((x) => focusSet.has(x.char))).sort(sortDue),
        ]
      : []),
    shuffle(all.filter((x) => (x.level || 0) < 3 && !prevSet.has(x.char))).sort(sortDue),
    shuffle(all.filter((x) => (x.level || 0) < 3 && prevSet.has(x.char))).sort(sortDue),
    shuffle(all.filter((x) => (x.level || 0) >= 3)).sort(
      (a, b) => (a.lastReviewed || 0) - (b.lastReviewed || 0)
    ),
  ];

  const target = Math.min(batchSize, Math.max(all.length, batchSize));
  const picked: HanziCharItem[] = [];
  const seen = new Set<string>();
  pools.forEach((pool) =>
    pool.forEach((it) => {
      if (picked.length < target && !seen.has(it.char)) {
        seen.add(it.char);
        picked.push({
          char: it.char,
          pinyin: it.pinyin,
          radical: it.radical,
          words: it.words,
        });
      }
    })
  );

  const finalChars = shuffle(picked);
  const code = allocateNextBatchCode();
  const hasFocus = finalChars.some((c) => focusSet.has(c.char));
  const sample = finalChars
    .slice(0, 4)
    .map((c) => (c.words || c.char).split(/[、，,\s]/)[0])
    .join('、');

  activeBatch = {
    batchCode: code,
    title: selectedLessonId ? focus.title : `${msg('全库滚动', 'Gesamt-Mix')} · ${focus.title}`,
    story:
      hasFocus && focus.story
        ? focus.story
        : `今日练习生字：${finalChars.map((c) => c.char).join('、')}。试着用“${sample}”造个句子吧！`,
    chars: finalChars,
    stampedChars: [],
    batchMistakes: {},
  };

  void persistState();
  renderOverview();
  if (notify) {
    showToast(
      msg(
        `🎲 已生成 ${code} (${finalChars.length}字)`,
        `🎲 Blatt ${code} bereit (${finalChars.length} Z.)`
      )
    );
  }
}

// ==================== 4. 总览与笔画 SVG 渲染 ====================
function renderOverview(): void {
  const all = Object.values(charMasteryMap);
  const mastered = all.filter((x) => (x.level || 0) >= 3).length;
  const due = all.filter((x) => (x.level || 0) < 3).length;

  setText('stat-mastered', String(mastered));
  setText('stat-total', String(all.length));
  setText('memory-due-pill', msg(`待巩固 ${due}`, `Offen: ${due}`));
  setText('current-batch-badge', `NO. ${activeBatch.batchCode}`);
  setText('lesson-subtitle', activeBatch.title);
  setText('story-text', activeBatch.story);

  const total = activeBatch.chars.length;
  const stamped = activeBatch.stampedChars.length;
  setText('batch-count-label', msg(`本份练习 (${total} 字)`, `Aktuelles Blatt (${total} Z.)`));
  setText('stamped-progress-label', msg(`已盖章 ${stamped} / ${total}`, `Stempel ${stamped} / ${total}`));

  const grid = byId('overview-grid');
  if (!grid) return;
  grid.innerHTML = '';

  activeBatch.chars.forEach((item, idx) => {
    const lv = charMasteryMap[item.char]?.level || 0;
    const ok = activeBatch.stampedChars.includes(item.char);
    const card = document.createElement('div');
    card.className = `rounded-2xl p-2 border transition cursor-pointer flex flex-col items-center gap-1 select-none active:scale-95 ${
      ok ? 'bg-emerald-50/80 border-emerald-400' : 'bg-[#FFFDF9] border-stone-200 hover:border-teal-400'
    }`;
    card.onclick = (e: MouseEvent) => {
      const targetEl = e.target instanceof Element ? e.target : null;
      if (!targetEl?.closest('.card-audio-btn')) enterPreviewTracingMode(idx);
    };
    card.innerHTML = `
      <div class="w-full flex items-center justify-between text-[10px] font-black">
        <span class="px-1.5 py-0.5 rounded ${lv >= 3 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">Lv.${lv}</span>
        <span>${ok ? '✅' : '○'}</span>
        <button type="button" onclick="speakCharItem('${escapeSingleQuotedJs(item.char)}')" class="card-audio-btn w-6 h-6 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center text-xs">🔊</button>
      </div>
      <div class="text-xs font-black text-rose-600 leading-none">${escapeHtml(item.pinyin)}</div>
      <div id="mini-svg-slot-${idx}" class="mizige-bg mizige-mini w-15 h-15 rounded-xl flex items-center justify-center overflow-hidden p-1"></div>
      <div class="text-[11px] font-bold text-stone-600 truncate w-full text-center">${escapeHtml(item.words)}</div>
    `;
    grid.appendChild(card);
    void renderStrokesIntoSlot(`mini-svg-slot-${idx}`, item.char, 52, '#78716C');
  });
}

async function loadCharStrokeData(char: string): Promise<CharStrokeData | null> {
  if (strokeDataCache[char]) return strokeDataCache[char];
  try {
    const raw = (await HanziWriter.loadCharacterData(char)) as CharStrokeData | null | undefined;
    if (raw && Array.isArray(raw.strokes)) {
      strokeDataCache[char] = raw;
      return raw;
    }
    return null;
  } catch {
    return null;
  }
}

async function renderStrokesIntoSlot(
  slotId: string,
  char: string,
  sizePx = 52,
  fill = '#78716C'
): Promise<void> {
  const slot = byId(slotId);
  if (!slot) return;
  const data = await loadCharStrokeData(char);
  if (!data?.strokes) {
    slot.innerHTML = `<span class="font-chinese text-3xl font-bold text-stone-500">${escapeHtml(char)}</span>`;
    return;
  }
  slot.innerHTML = `<svg width="${sizePx}" height="${sizePx}" viewBox="0 0 1024 1024"><g transform="scale(1,-1) translate(0,-900)">${data.strokes
    .map((d) => `<path d="${d}" fill="${fill}"></path>`)
    .join('')}</g></svg>`;
}

// ==================== 5. 书写与听写验收 ====================
function enterPreviewTracingMode(idx: number): void {
  blindExamMode = false;
  previewShowOutline = true;
  currentIndex = idx;
  openWritingScreen();
}

function enterBlindExamMode(idx = 0): void {
  blindExamMode = true;
  previewShowOutline = false;
  blindExamStartTs = Date.now();
  if (!activeBatch.batchMistakes) activeBatch.batchMistakes = {};
  currentIndex = idx;
  openWritingScreen();
}

function openWritingScreen(): void {
  byId('view-overview')?.classList.add('hidden');
  const ws = byId('view-writing');
  if (ws) {
    ws.classList.remove('hidden');
    ws.classList.add('flex');
  }
  loadCurrentWritingChar();
}

function backToOverview(): void {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  const ws = byId('view-writing');
  if (ws) {
    ws.classList.add('hidden');
    ws.classList.remove('flex');
  }
  byId('view-overview')?.classList.remove('hidden');
  renderOverview();
}

function selectWritingIndex(idx: number): void {
  currentIndex = idx;
  loadCurrentWritingChar();
}

function loadCurrentWritingChar(): void {
  const item = activeBatch.chars[currentIndex];
  if (!item) return;

  const dots = byId('writing-dots');
  if (dots) {
    dots.innerHTML = activeBatch.chars
      .map((c, idx) => {
        const cur = idx === currentIndex;
        const ok = activeBatch.stampedChars.includes(c.char);
        const cls = cur
          ? 'bg-teal-700 text-white scale-110'
          : ok
            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
            : 'bg-stone-200 text-stone-600';
        return `<button type="button" onclick="selectWritingIndex(${idx})" class="w-7 h-7 rounded-full text-xs font-black shrink-0 ${cls}">${blindExamMode ? (ok ? '✓' : idx + 1) : escapeHtml(c.char)}</button>`;
      })
      .join('');
  }

  setText('writing-index-badge', `${currentIndex + 1} / ${activeBatch.chars.length}`);
  currentMistakes = 0;
  setText('mistake-count', '0');
  byId('stamp-overlay')?.classList.toggle('hidden', !activeBatch.stampedChars.includes(item.char));

  byId('preview-meta-bar')?.classList.toggle('hidden', blindExamMode);
  byId('blind-audio-bar')?.classList.toggle('hidden', !blindExamMode);
  byId('preview-controls-row')?.classList.toggle('hidden', blindExamMode);
  byId('blind-controls-row')?.classList.toggle('hidden', !blindExamMode);

  if (blindExamMode) {
    setText('writing-hint-text', msg('🎧 听音默写通关', '🎧 Hören & aus dem Kopf schreiben'));
  } else {
    setText('writing-pinyin', item.pinyin);
    setText('writing-radical', `${msg('部首', 'Radikal')}: ${item.radical || '独体'}`);
    setText('writing-words', item.words || '');
    setText(
      'writing-hint-text',
      previewShowOutline
        ? msg('🖌 沿灰色底字描红', '🖌 Graue Vorlage nachspuren')
        : msg('👁 已隐藏底字，独立书写', '👁 Ohne Vorlage schreiben')
    );
    setText(
      'outline-btn-text',
      previewShowOutline ? msg('隐藏底字', 'Vorlage aus') : msg('显示底字', 'Vorlage an')
    );
  }

  const target = byId('writer-target');
  if (!target) return;
  target.innerHTML = '';
  const size = target.clientWidth || 256;

  writerInstance = HanziWriter.create('writer-target', item.char, {
    width: size,
    height: size,
    padding: 14,
    showOutline: blindExamMode ? false : previewShowOutline,
    showCharacter: false,
    outlineColor: '#CBD5E1',
    strokeColor: '#1C1917',
    radicalColor: '#E11D48',
    highlightColor: '#0D9488',
    drawingWidth: 22,
    showHintAfterMisses: 2,
    highlightOnComplete: true,
  });

  void writerInstance.quiz({
    onMistake: () => {
      currentMistakes++;
      setText('mistake-count', String(currentMistakes));
    },
    onComplete: (sum) => {
      void handleCharQuizComplete(item, sum.totalMistakes || currentMistakes);
    },
  });

  window.setTimeout(speakCurrentCharContext, 200);
}

function togglePreviewOutline(): void {
  if (blindExamMode || !writerInstance) return;
  previewShowOutline = !previewShowOutline;
  if (previewShowOutline) {
    void writerInstance.showOutline();
  } else {
    void writerInstance.hideOutline();
  }
  setText(
    'outline-btn-text',
    previewShowOutline ? msg('隐藏底字', 'Vorlage aus') : msg('显示底字', 'Vorlage an')
  );
  setText(
    'writing-hint-text',
    previewShowOutline
      ? msg('🖌 沿灰色底字描红', '🖌 Graue Vorlage nachspuren')
      : msg('👁 已隐藏底字，独立书写', '👁 Ohne Vorlage schreiben')
  );
}

function animateCurrentChar(): void {
  if (!blindExamMode && writerInstance) {
    void writerInstance.animateCharacter({ onComplete: resetCurrentQuiz });
  }
}

function resetCurrentQuiz(): void {
  byId('stamp-overlay')?.classList.add('hidden');
  loadCurrentWritingChar();
}

function navigateWriting(delta: number): void {
  const next = currentIndex + delta;
  if (next < 0) {
    showToast(msg('已是第一字', 'Erstes Zeichen'));
    return;
  }
  if (next >= activeBatch.chars.length) {
    if (blindExamMode) {
      openExamSummaryModal();
    } else {
      showToast(msg('🎉 预习完成！点击第2步听写验收', '🎉 Vorschau fertig! Weiter zu Schritt 2'));
      backToOverview();
    }
    return;
  }
  currentIndex = next;
  loadCurrentWritingChar();
}

async function handleCharQuizComplete(item: HanziCharItem, mistakes: number): Promise<void> {
  const m: HanziMasteryEntry = charMasteryMap[item.char] || {
    char: item.char,
    pinyin: item.pinyin,
    radical: item.radical,
    words: item.words,
    level: 0,
    mistakes: 0,
    lastReviewed: 0,
  };
  m.lastReviewed = Date.now();
  m.mistakes = (m.mistakes || 0) + mistakes;

  if (blindExamMode) {
    if (!activeBatch.batchMistakes) activeBatch.batchMistakes = {};
    activeBatch.batchMistakes[item.char] = mistakes;

    if (!activeBatch.stampedChars.includes(item.char)) activeBatch.stampedChars.push(item.char);
    const arch = printedArchives.find((a) => a.batchCode === activeBatch.batchCode);
    if (arch) arch.stampedChars = [...activeBatch.stampedChars];
    if (mistakes <= 1) m.level = Math.min(3, (m.level || 0) + 1);

    byId('stamp-overlay')?.classList.remove('hidden');

    // 同步生成并更新战报到 reviewLogs，供家长管理台评星与查看明细
    const logId = `hz_${activeBatch.batchCode}`;
    const totalInBatch = activeBatch.chars.length;
    const passedInBatch = activeBatch.stampedChars.length;
    let zeroErrCount = 0;
    const charDetails: HanziReviewCharDetail[] = activeBatch.chars.map((c) => {
      const ok = activeBatch.stampedChars.includes(c.char);
      const err = Number((activeBatch.batchMistakes || {})[c.char]) || 0;
      if (ok && err === 0) zeroErrCount++;
      return { char: c.char, pinyin: c.pinyin, passed: ok, mistakes: err };
    });
    const acc = Math.round((zeroErrCount / Math.max(1, totalInBatch)) * 100);
    const compScore = Math.round(passedInBatch * 12 * Math.max(0.5, acc / 100));
    if (compScore > bestCompScore) bestCompScore = compScore;

    const existingIdx = reviewLogs.findIndex((x) => x.id === logId);
    const existingLog = existingIdx >= 0 ? reviewLogs[existingIdx] : undefined;
    const prevStars = existingLog ? existingLog.stars || 0 : 0;
    const prevParentStars = existingLog ? existingLog.parentStars || 0 : 0;
    const logEntry: HanziReviewLog = {
      id: logId,
      title: `[${activeBatch.batchCode}] ${activeBatch.title} (${activeBatch.chars.map((c) => c.char).join('')})`,
      charCount: totalInBatch,
      passedCount: passedInBatch,
      accuracy: acc,
      compScore,
      charDetails,
      stars: prevStars,
      parentStars: prevParentStars,
      status: prevStars > 0 ? 'rated' : 'pending_review',
      ts: Date.now(),
    };
    if (existingIdx >= 0) reviewLogs[existingIdx] = logEntry;
    else reviewLogs.unshift(logEntry);

    charMasteryMap[item.char] = m;
    await persistState();

    const allStamped = activeBatch.chars.every((c) => activeBatch.stampedChars.includes(c.char));
    if (allStamped) {
      showToast(msg('🎉 全部通关！正在生成战报...', '🎉 Alle Zeichen geschafft!'));
      window.setTimeout(() => {
        openExamSummaryModal();
      }, 550);
    } else {
      showToast(
        msg(`✅ 「${item.char}」过关 (Lv.${m.level})`, `✅ „${item.char}“ geschafft (Lv.${m.level})`)
      );
      const nextUnstamped = activeBatch.chars.findIndex(
        (c) => !activeBatch.stampedChars.includes(c.char)
      );
      if (nextUnstamped >= 0) {
        window.setTimeout(() => {
          currentIndex = nextUnstamped;
          loadCurrentWritingChar();
        }, 650);
      }
    }
  } else {
    if ((m.level || 0) === 0) m.level = 1;
    charMasteryMap[item.char] = m;
    await persistState();
    showToast(msg(`👍 「${item.char}」描红完成`, `👍 „${item.char}“ geübt`));
  }
}

function openExamSummaryModal(): void {
  const total = activeBatch.chars.length;
  const passed = activeBatch.stampedChars.length;
  let zeroErr = 0;
  activeBatch.chars.forEach((c) => {
    if (
      activeBatch.stampedChars.includes(c.char) &&
      (Number((activeBatch.batchMistakes || {})[c.char]) || 0) === 0
    ) {
      zeroErr++;
    }
  });
  const acc = Math.round((zeroErr / Math.max(1, total)) * 100);
  const durSec =
    blindExamStartTs > 0
      ? Math.max(1, Math.round((Date.now() - blindExamStartTs) / 1000))
      : elapsedSeconds;
  const mm = String(Math.floor(durSec / 60)).padStart(2, '0');
  const ss = String(durSec % 60).padStart(2, '0');

  setText(
    'sum-modal-title',
    msg('🎉 听写验收完成！战报已同步家长台', '🎉 Diktat geschafft! Protokoll gesendet')
  );
  setText(
    'sum-modal-sub',
    msg(
      '家长稍后可在后台查看本次书写明细并评 1~5 星',
      'Eltern können dein Ergebnis in der Eltern-Zentrale bewerten'
    )
  );
  setText('sum-lbl-passed', msg('盖章通关', 'Gestempelt'));
  setText('sum-lbl-acc', msg('一次准确率', 'Genauigkeit'));
  setText('sum-lbl-time', msg('本次用时', 'Dauer'));
  setText(
    'sum-btn-checkin',
    msg('前往「每日冒险任务」领取积分打卡', 'Zu den Aufgaben & Check-in holen')
  );
  setText('sum-btn-stay', msg('返回总览（可继续滚动下一份）', 'Zurück zur Übersicht'));

  setText('sum-val-passed', `${passed} / ${total}`);
  setText('sum-val-acc', `${acc}%`);
  setText('sum-val-time', `${mm}:${ss}`);

  const grid = byId('sum-chars-grid');
  if (grid) {
    grid.innerHTML = activeBatch.chars
      .map((c) => {
        const ok = activeBatch.stampedChars.includes(c.char);
        const err = Number((activeBatch.batchMistakes || {})[c.char]) || 0;
        return `
          <div class="p-2 rounded-xl border text-center ${ok ? 'bg-emerald-50 border-emerald-300' : 'bg-stone-50 border-stone-200'}">
            <div class="font-chinese text-lg font-black text-stone-800">${escapeHtml(c.char)}</div>
            <div class="text-[10px] font-extrabold ${ok ? (err === 0 ? 'text-emerald-600' : 'text-amber-600') : 'text-stone-400'}">
              ${ok ? (err === 0 ? '✓ 0错' : `✓ ${err}错`) : '未完成'}
            </div>
          </div>
        `;
      })
      .join('');
  }

  byId('modal-exam-summary')?.classList.remove('hidden');
}

function closeExamSummaryModal(): void {
  byId('modal-exam-summary')?.classList.add('hidden');
  backToOverview();
}

async function goToDailyCheckinAfterExam(): Promise<void> {
  await persistState();
  showToast(msg('⚔️ 正在前往每日冒险任务列表...', '⚔️ Weiter zu den Aufgaben...'));
  window.setTimeout(() => {
    window.location.href = '/checkin.html?from=chinese';
  }, 450);
}

// ==================== 6. 双组词语音播报 ====================
function buildCharSpokenPhrase(item: Pick<HanziCharItem, 'char' | 'words'>): string {
  const uniq = [
    ...new Set(
      String(item.words || '')
        .split(/[、，,;/\s]+/)
        .map((w) => w.trim())
        .filter(Boolean)
    ),
  ];
  if (uniq.length >= 2) return `${uniq[0]}，${uniq[1]}的，${item.char}`;
  if (uniq.length === 1) return `${uniq[0]}的，${item.char}`;
  return item.char;
}

function speakCharItem(ch: string): void {
  const item =
    activeBatch.chars.find((c) => c.char === ch) ||
    charMasteryMap[ch] || { char: ch, words: '' };
  speakChineseSlow(buildCharSpokenPhrase(item), 0.72);
}

function speakCurrentCharContext(): void {
  const cur = activeBatch.chars[currentIndex];
  if (cur) speakChineseSlow(buildCharSpokenPhrase(cur), 0.68);
}

function speakCurrentWordsOnly(): void {
  const cur = activeBatch.chars[currentIndex];
  if (cur) speakChineseSlow(cur.words || cur.char, 0.78);
}

function speakStory(): void {
  speakChineseSlow(activeBatch.story || '', 0.85);
}

let cachedMandarinVoice: SpeechSynthesisVoice | null = null;

function isCantoneseVoice(v: SpeechSynthesisVoice): boolean {
  const lang = (v.lang || '').toLowerCase().replace('_', '-');
  const name = (v.name || '').toLowerCase();
  return (
    lang.includes('zh-hk') ||
    lang.includes('yue') ||
    name.includes('cantonese') ||
    name.includes('hong kong') ||
    name.includes('sinji') ||
    name.includes('sin-ji') ||
    name.includes('粤')
  );
}

function pickMandarinVoice(): SpeechSynthesisVoice | null {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return cachedMandarinVoice;

  const nonCantonese = voices.filter((v) => !isCantoneseVoice(v));
  const normLang = (v: SpeechSynthesisVoice) => (v.lang || '').toLowerCase().replace('_', '-');

  // 1. Prefer zh-CN / zh-Hans Mainland Mandarin voices (especially iOS Tingting / Ting-Ting)
  const cnVoices = nonCantonese.filter((v) => {
    const l = normLang(v);
    return l === 'zh-cn' || l.startsWith('zh-cn-') || l.startsWith('zh-hans');
  });
  if (cnVoices.length) {
    const preferred = cnVoices.find((v) => /ting.?ting|yu.?shu|li.?mu|xiaoxiao|yunxi|putonghua|mandarin/i.test(v.name || ''));
    cachedMandarinVoice = preferred || cnVoices.find((v) => v.localService) || cnVoices[0];
    return cachedMandarinVoice;
  }

  // 2. Fallback to zh-TW / zh-Hant Mandarin (still never Cantonese)
  const twVoices = nonCantonese.filter((v) => {
    const l = normLang(v);
    return l === 'zh-tw' || l.startsWith('zh-tw-') || l.startsWith('zh-hant');
  });
  if (twVoices.length) {
    cachedMandarinVoice = twVoices.find((v) => v.localService) || twVoices[0];
    return cachedMandarinVoice;
  }

  // 3. Any other non-Cantonese zh voice
  const anyZh = nonCantonese.find((v) => normLang(v).startsWith('zh'));
  if (anyZh) {
    cachedMandarinVoice = anyZh;
    return cachedMandarinVoice;
  }
  return null;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    cachedMandarinVoice = null;
    pickMandarinVoice();
  });
  pickMandarinVoice();
}

function speakChineseSlow(text: string, rate = 0.72): void {
  if (!text || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const voice = pickMandarinVoice();
  if (voice) {
    u.voice = voice;
    u.lang = voice.lang || 'zh-CN';
  } else {
    u.lang = 'zh-CN';
  }
  u.rate = rate;
  window.speechSynthesis.speak(u);
}

// ==================== 7. 无缝连排紧凑米字格 A4 打印 ====================
async function printCurrentSheet(): Promise<void> {
  showToast(msg('🖨️ 生成连排米字格 PDF...', '🖨️ Druckansicht wird vorbereitet...'));

  const todayIso = new Date().toISOString().slice(0, 10);
  const existingIdx = printedArchives.findIndex((a) => a.batchCode === activeBatch.batchCode);
  const record: HanziPrintedArchive = {
    batchCode: activeBatch.batchCode,
    title: activeBatch.title,
    dateStr: todayIso,
    story: activeBatch.story,
    chars: JSON.parse(JSON.stringify(activeBatch.chars)) as HanziCharItem[],
    stampedChars: [...activeBatch.stampedChars],
    createdAt: Date.now(),
  };
  if (existingIdx >= 0) printedArchives[existingIdx] = record;
  else printedArchives.unshift(record);
  await persistState();

  const strokeMap: Record<string, CharStrokeData | null> = {};
  for (const item of activeBatch.chars) {
    strokeMap[item.char] = await loadCharStrokeData(item.char);
  }

  const container = byId('print-sheet-container');
  if (container) {
    container.innerHTML = buildPrintSheetHtml(activeBatch, todayIso, strokeMap);
  }

  const prevTitle = document.title;
  document.title = `${activeBatch.batchCode}_MiZiGe`;
  window.setTimeout(() => {
    window.print();
    document.title = prevTitle;
  }, 150);
}

// ==================== 8. 题库管理 & 打印存档 ====================
function openLibraryModal(): void {
  byId('modal-library')?.classList.remove('hidden');
  switchLibTab('lessons');
}

function closeLibraryModal(): void {
  byId('modal-library')?.classList.add('hidden');
}

function switchLibTab(tab: 'lessons' | 'archives'): void {
  const isArch = tab === 'archives';
  byId('lib-tab-archives')?.classList.toggle('hidden', !isArch);
  byId('lib-tab-lessons')?.classList.toggle('hidden', isArch);
  const tabArch = byId('tab-archives');
  const tabLes = byId('tab-lessons');
  if (tabArch) {
    tabArch.className = `flex-1 py-2 rounded-xl text-xs font-black ${isArch ? 'bg-teal-700 text-white' : 'bg-stone-100 text-stone-600'}`;
  }
  if (tabLes) {
    tabLes.className = `flex-1 py-2 rounded-xl text-xs font-black ${!isArch ? 'bg-teal-700 text-white' : 'bg-stone-100 text-stone-600'}`;
  }
  if (isArch) renderArchivesList();
  else renderLessonsList();
}

function renderArchivesList(): void {
  const box = byId('lib-tab-archives');
  if (!box) return;
  if (!printedArchives.length) {
    box.innerHTML = `<div class="text-center text-xs font-bold text-stone-400 py-8">${msg('暂无打印存档', 'Noch keine Drucke')}</div>`;
    return;
  }
  box.innerHTML = printedArchives
    .map(
      (arch, idx) => `
      <div class="p-3 rounded-2xl border ${arch.batchCode === activeBatch.batchCode ? 'border-teal-500 bg-teal-50/40' : 'border-stone-200 bg-white'} flex items-center justify-between gap-2">
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="px-2 py-0.5 rounded bg-stone-900 text-white text-[11px] font-black">NO. ${escapeHtml(arch.batchCode)}</span>
            <span class="text-[11px] font-bold text-stone-500">${escapeHtml(arch.dateStr || '')}</span>
            <span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-black">${(arch.stampedChars || []).length}/${(arch.chars || []).length}</span>
          </div>
          <div class="text-xs font-black text-stone-800 mt-1 truncate">${escapeHtml(arch.chars.map((c) => c.char).join(' '))}</div>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" onclick="recallPrintedArchive(${idx}, false)" class="px-2.5 py-1.5 rounded-xl bg-amber-100 text-amber-900 text-xs font-black">${msg('读档', 'Laden')}</button>
          <button type="button" onclick="recallPrintedArchive(${idx}, true)" class="px-2.5 py-1.5 rounded-xl bg-teal-700 text-white text-xs font-black">${msg('验收', 'Diktat')}</button>
          <button type="button" onclick="deletePrintedArchive(${idx})" class="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 text-xs font-black">🗑️</button>
        </div>
      </div>
    `
    )
    .join('');
}

function recallPrintedArchive(idx: number, toExam: boolean): void {
  const arch = printedArchives[idx];
  if (!arch) return;
  activeBatch = {
    batchCode: arch.batchCode,
    title: arch.title,
    story: arch.story,
    chars: JSON.parse(JSON.stringify(arch.chars)) as HanziCharItem[],
    stampedChars: [...(arch.stampedChars || [])],
    batchMistakes: {},
  };
  void persistState();
  closeLibraryModal();
  renderOverview();
  showToast(`📂 NO. ${arch.batchCode}`);
  if (toExam) enterBlindExamMode(0);
}

function deletePrintedArchive(idx: number): void {
  const arch = printedArchives.splice(idx, 1)[0];
  void persistState();
  renderArchivesList();
  if (arch) showToast(`🗑️ NO. ${arch.batchCode}`);
}

function renderLessonsList(): void {
  const box = byId('lib-tab-lessons');
  if (!box) return;
  const allActive = !selectedLessonId;
  let html = `
    <div class="p-3 rounded-2xl border ${allActive ? 'border-teal-600 bg-teal-50/60' : 'border-stone-200 bg-white'} flex items-center justify-between gap-2">
      <div class="min-w-0 flex-1">
        <div class="text-xs font-black text-teal-900">🌐 ${msg(`全部题库联合滚动 (${lessons.length}套 · ${Object.keys(charMasteryMap).length}字)`, `Alle Hefte gemischt (${lessons.length} · ${Object.keys(charMasteryMap).length} Z.)`)}</div>
      </div>
      <button type="button" onclick="selectFocusLesson('')" class="px-3 py-1.5 rounded-xl ${allActive ? 'bg-teal-700 text-white' : 'bg-stone-100 text-stone-700'} text-xs font-black shrink-0">
        ${allActive ? msg('生效中', 'Aktiv') : msg('选全库', 'Alle')}
      </button>
    </div>
  `;

  html += lessons
    .map((les, idx) => {
      const isFocus = selectedLessonId === les.id;
      return `
        <div class="p-3 rounded-2xl border ${isFocus ? 'border-amber-500 bg-amber-50/50' : 'border-stone-200 bg-white'} flex items-center justify-between gap-2">
          <div class="min-w-0 flex-1">
            <div class="text-xs font-black text-stone-800 truncate">${escapeHtml(les.title)}</div>
            <div class="text-xs font-chinese text-stone-600 mt-0.5 truncate">${escapeHtml((les.chars || []).map((c) => c.char).join(' '))} (${(les.chars || []).length})</div>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <button type="button" onclick="selectFocusLesson('${escapeSingleQuotedJs(les.id)}')" class="px-2.5 py-1.5 rounded-xl ${isFocus ? 'bg-amber-500 text-white' : 'bg-teal-50 text-teal-800'} text-xs font-black">
              ${isFocus ? '✓' : msg('专注', 'Fokus')}
            </button>
            <button type="button" onclick="deleteLesson(${idx})" class="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 text-xs font-black">🗑️</button>
          </div>
        </div>
      `;
    })
    .join('');

  html += `<div class="pt-1 text-right"><button type="button" onclick="restoreDefaultHanziLesson()" class="text-[11px] font-extrabold text-stone-500 hover:text-teal-700 underline">↺ ${msg('恢复示例题库', 'Beispiel-Heft wiederherstellen')}</button></div>`;
  box.innerHTML = html;
}

function selectFocusLesson(id: string): void {
  selectedLessonId = id;
  rollNextDailyBatch(false);
  void persistState();
  renderLessonsList();
  closeLibraryModal();
  showToast(id ? msg('📚 已切换题库', '📚 Heft ausgewählt') : msg('🌐 已切换全库', '🌐 Alle Hefte aktiv'));
}

function deleteLesson(idx: number): void {
  if (lessons.length <= 1) {
    showToast(msg('至少保留 1 套题库', 'Mind. 1 Heft nötig'));
    return;
  }
  const removed = lessons.splice(idx, 1)[0];
  if (removed?.id) {
    if (!hiddenDefaultLessonIds.includes(removed.id)) hiddenDefaultLessonIds.push(removed.id);
    if (selectedLessonId === removed.id) selectedLessonId = '';
    const keep = new Set(lessons.flatMap((l) => (l.chars || []).map((c) => c.char)));
    (removed.chars || []).forEach((c) => {
      if (!keep.has(c.char)) delete charMasteryMap[c.char];
    });
  }
  rollNextDailyBatch(false);
  void persistState();
  renderLessonsList();
  if (removed) showToast(`🗑️ ${removed.title}`);
}

function restoreDefaultHanziLesson(): void {
  hiddenDefaultLessonIds = [];
  cloneDefaultLessons().forEach((def) => {
    if (!lessons.some((l) => l.id === def.id)) lessons.push(def);
  });
  ensureAllCharsInMastery();
  void persistState();
  renderLessonsList();
  showToast(msg('✅ 已恢复示例题库', '✅ Wiederhergestellt'));
}

// ==================== 9. 导入与双语切换 ====================
function openImportModal(): void {
  byId('modal-import')?.classList.remove('hidden');
  const ta = byId<HTMLTextAreaElement>('import-json-input');
  if (ta) ta.value = '';
}

function closeImportModal(): void {
  byId('modal-import')?.classList.add('hidden');
}

function copyHanziPrompt(): void {
  const nameInput = byId<HTMLInputElement>('import-lesson-name');
  const title = nameInput?.value.trim() || msg('自定义生字题库', 'Mein Lernheft');
  const prompt = `请识别图片或文字中的所有核心生字（不限字数），标注带声调拼音、部首与结构（如"木 · 左右"）、以及2个常用双字词（顿号分隔），并根据这批生字自然编写一段60~100字中文短文。严格返回纯JSON（无Markdown标记）：
{"title":"${title}","story":"中文短文","chars":[{"char":"森","pinyin":"sēn","radical":"木 · 品字","words":"森林、森严"}]}`;

  const fallbackCopy = (): void => {
    const ta = byId<HTMLTextAreaElement>('import-json-input');
    if (ta) {
      ta.value = prompt;
      ta.select();
      document.execCommand('copy');
    }
    showToast(msg('📋 提示词已复制', '📋 Prompt kopiert'));
  };

  if (navigator.clipboard?.writeText) {
    navigator.clipboard
      .writeText(prompt)
      .then(() => showToast(msg('📋 提示词已复制', '📋 Prompt kopiert')))
      .catch(fallbackCopy);
  } else {
    fallbackCopy();
  }
}

async function pasteFromClipboardToJson(): Promise<void> {
  const text = await readClipboardText();
  const ta = byId<HTMLTextAreaElement>('import-json-input');
  if (text && ta) {
    ta.value = text;
    previewHanziJsonInput();
    showToast(msg('📥 已从剪贴板粘贴', '📥 Aus Zwischenablage eingefügt'));
  } else {
    showToast(msg('请手动长按粘贴', 'Bitte manuell einfügen'));
  }
}

function previewHanziJsonInput(): void {
  const box = byId('hanzi-json-preview');
  if (!box) return;
  const raw = byId<HTMLTextAreaElement>('import-json-input')?.value.trim() || '';
  if (!raw) {
    box.classList.add('hidden');
    return;
  }
  const res = extractJsonFromAiOutput<{
    title?: string;
    chars?: Array<{ char?: string }>;
  }>(raw);
  box.classList.remove('hidden');
  const count = Array.isArray(res.data?.chars)
    ? res.data.chars.filter((c) => Boolean(c?.char) && /[\u4e00-\u9fa5]/.test(String(c.char))).length
    : 0;
  if (!res.ok || count === 0) {
    box.className = 'mt-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-rose-50 border border-rose-200 text-rose-700';
    box.textContent = msg('⚠️ JSON 格式尚未完整或未识别到汉字', '⚠️ JSON unvollständig oder keine Hanzi erkannt');
    return;
  }
  const title = res.data?.title || msg('新课生字', 'Neue Lektion');
  box.className = 'mt-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-50 border border-emerald-200 text-emerald-800';
  box.textContent = msg(`✅ 校验通过：「${title}」· 共 ${count} 个生字`, `✅ Bereit: „${title}“ · ${count} Zeichen`);
}

async function importLessonFromJson(): Promise<void> {
  const ta = byId<HTMLTextAreaElement>('import-json-input');
  const nameInput = byId<HTMLInputElement>('import-lesson-name');
  const raw = ta?.value.trim() || '';
  const overrideTitle = nameInput?.value.trim() || '';
  if (!raw) {
    showToast(msg('⚠️ 请先粘贴 JSON', '⚠️ Bitte JSON einfügen'));
    return;
  }

  try {
    const extracted = extractJsonFromAiOutput<{
      title?: string;
      story?: string;
      chars?: Array<{ char?: string; pinyin?: string; radical?: string; words?: string }>;
    }>(raw);
    if (!extracted.ok || !extracted.data) throw new Error('Invalid JSON');
    const parsed = extracted.data;
    const validChars: HanziCharItem[] = (parsed?.chars || [])
      .filter((c) => Boolean(c?.char) && /[\u4e00-\u9fa5]/.test(String(c.char)))
      .map((c) => ({
        char: String(c.char).trim().slice(0, 1),
        pinyin: String(c.pinyin || '').trim(),
        radical: String(c.radical || '汉字').trim(),
        words: String(c.words || c.char).trim(),
      }));
    if (!validChars.length) throw new Error('Empty');

    const finalTitle = overrideTitle || String(parsed.title || `题库 · ${getTodayYYMMDD()}`).trim();
    const finalStory =
      String(parsed.story || '').trim() || `新课生字：${validChars.map((c) => c.char).join('、')}。`;
    const newLesson: HanziLesson = {
      id: 'lesson-' + Date.now(),
      title: finalTitle,
      story: finalStory,
      chars: validChars,
    };

    lessons.push(newLesson);
    selectedLessonId = newLesson.id;
    ensureAllCharsInMastery();
    rollNextDailyBatch(false);
    await persistState();

    if (ta) ta.value = '';
    if (nameInput) nameInput.value = '';
    byId('hanzi-json-preview')?.classList.add('hidden');
    closeImportModal();
    showToast(
      msg(
        `✅ 已导入「${finalTitle}」(${validChars.length}字)`,
        `✅ „${finalTitle}“ (${validChars.length} Z.) gespeichert`
      )
    );
  } catch {
    showToast(msg('❌ JSON 格式错误', '❌ Ungültiges JSON'));
  }
}

function toggleUILang(): void {
  uiLang = uiLang === 'zh' ? 'de' : 'zh';
  localStorage.setItem('gc_hanzi_lang', uiLang);
  updateLangUI();
  updateBatchSizeButtons();
  renderOverview();
  const writingView = byId('view-writing');
  if (writingView && !writingView.classList.contains('hidden')) loadCurrentWritingChar();
}

function updateLangUI(): void {
  setText('btn-lang', uiLang === 'zh' ? 'DE' : '中文');
  const dict = I18N[uiLang] || I18N.zh;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const k = el.getAttribute('data-i18n');
    if (k && dict[k]) el.textContent = dict[k];
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const k = el.getAttribute('data-i18n-placeholder');
    if (k && dict[k]) el.setAttribute('placeholder', dict[k]);
  });
}

function showToast(text: string): void {
  const box = byId('toast-box');
  if (!box) return;
  box.textContent = text;
  box.classList.remove('hidden');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => box.classList.add('hidden'), 2400);
}

// ==================== 10. 奖杯荣誉榜与家长评星记录弹窗 ====================
async function openTrophyModal(): Promise<void> {
  const modal = byId('modal-trophy');
  const body = byId('trophy-modal-body');
  if (!modal || !body) return;
  modal.classList.remove('hidden');

  const parentStars = reviewLogs.reduce(
    (s, lg) => s + (Number(lg.stars ?? lg.parentStars) || 0),
    0
  );
  const mastered = Object.values(charMasteryMap).filter((x) => (x.level || 0) >= 3).length;

  let cloudHtml = '';
  if (leaderboardOptIn) {
    try {
      const entries = (await GrowthCore.fetchLeaderboard('hanzi')).sort(
        (a, b) => (b.totalStars || 0) - (a.totalStars || 0)
      );
      if (entries.length) {
        cloudHtml = `
          <div class="space-y-1.5">
            <div class="text-xs font-black text-indigo-800">🌍 云端评星荣誉榜</div>
            ${entries
              .map(
                (u, i) => `
              <div class="px-3 py-2 rounded-xl bg-indigo-50/70 border border-indigo-100 flex items-center justify-between text-xs">
                <span class="font-black text-stone-800">${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`} ${escapeHtml(u.childName)}</span>
                <span class="font-black text-amber-600">${u.totalStars || 0} ⭐ (${u.completedCount || 0}字)</span>
              </div>
            `
              )
              .join('')}
          </div>
        `;
      }
    } catch {
      // ignore leaderboard fetch failure
    }
  }

  const logsHtml =
    reviewLogs.length === 0
      ? `<div class="text-center text-xs font-bold text-stone-400 py-6">暂无听写战报，完成第 2 步「空白格听写验收」后会自动同步到家长管理后台供评星。</div>`
      : reviewLogs
          .slice(0, 15)
          .map((lg) => {
            const st = Number(lg.stars ?? lg.parentStars) || 0;
            const detailLine =
              Array.isArray(lg.charDetails) && lg.charDetails.length
                ? `<div class="text-[10px] text-stone-600 mt-1 font-chinese">${lg.charDetails.map((d) => `${escapeHtml(d.char)}(${d.mistakes}错)`).join(' ')}</div>`
                : '';
            return `
              <div class="p-2.5 rounded-xl bg-white border border-stone-200 flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="text-xs font-black text-stone-800 truncate">${escapeHtml(lg.title)}</div>
                  <div class="text-[10px] text-stone-500">${new Date(lg.ts).toLocaleDateString()} · 过关 ${lg.passedCount}/${lg.charCount} 字 · 准确率 ${lg.accuracy || 100}%</div>
                  ${detailLine}
                </div>
                <span class="px-2 py-0.5 rounded-lg text-[11px] font-black shrink-0 ${st > 0 ? 'bg-amber-100 text-amber-800' : 'bg-stone-100 text-stone-500'}">
                  ${st > 0 ? '⭐'.repeat(st) : '⏳ 待家长评星'}
                </span>
              </div>
            `;
          })
          .join('');

  body.innerHTML = `
    <div class="grid grid-cols-2 gap-2.5">
      <div class="p-3 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white">
        <div class="text-[11px] opacity-90 font-bold">家长评星累计</div>
        <div class="text-2xl font-black mt-0.5">${parentStars} ⭐</div>
      </div>
      <div class="p-3 rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white">
        <div class="text-[11px] opacity-90 font-bold">已掌握生字 (Lv.3)</div>
        <div class="text-2xl font-black mt-0.5">${mastered} 字</div>
      </div>
    </div>
    ${cloudHtml}
    <div class="space-y-1.5">
      <div class="flex items-center justify-between">
        <span class="text-xs font-black text-stone-700">📋 练习战报记录</span>
        <a href="/parent.html" class="text-[11px] font-extrabold text-teal-700 hover:underline">去家长后台评星 ➔</a>
      </div>
      ${logsHtml}
    </div>
  `;
}

function closeTrophyModal(): void {
  byId('modal-trophy')?.classList.add('hidden');
}

// ==================== 11. 暴露给内联事件处理器的全局方法 ====================
Object.assign(window, {
  toggleUILang,
  openLibraryModal,
  closeLibraryModal,
  openImportModal,
  closeImportModal,
  openTrophyModal,
  closeTrophyModal,
  setBatchSize,
  rollNextDailyBatch,
  speakStory,
  printCurrentSheet,
  enterBlindExamMode,
  backToOverview,
  speakCurrentCharContext,
  speakCurrentWordsOnly,
  speakCharItem,
  animateCurrentChar,
  togglePreviewOutline,
  resetCurrentQuiz,
  navigateWriting,
  selectWritingIndex,
  loadCurrentWritingChar,
  closeExamSummaryModal,
  goToDailyCheckinAfterExam,
  manualForceSyncHanzi,
  switchLibTab,
  recallPrintedArchive,
  deletePrintedArchive,
  selectFocusLesson,
  deleteLesson,
  restoreDefaultHanziLesson,
  copyHanziPrompt,
  pasteFromClipboardToJson,
  previewHanziJsonInput,
  importLessonFromJson,
});

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    void initPage();
  });
} else {
  void initPage();
}
