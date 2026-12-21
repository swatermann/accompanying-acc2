import '@styles/app.css';
import {
  ACTIVE_ROOM_GUARD_KEY,
  DEFAULT_THRESHOLDS,
  GrowthCore,
  GrowthThemes,
  MAIN_STATE_KEY,
  escapeHtml,
  getStageInfo,
  isSoundEnabled,
  playSound,
  registerServiceWorker,
  setSoundEnabled,
  showToast,
  t as localize,
  type BilingualText,
  type GrowthTheme,
  type MainState,
  type PenaltyItem,
  type PendingRequest,
  type RewardItem,
  type TaskItem,
  type TaskLogEntry,
} from '@core/index';

registerServiceWorker();

type TabId = 'tasks' | 'rewards' | 'relics' | 'penalties';

interface RelicDef {
  id: string;
  icon: string;
  xpCost: number;
  bonusXp: number;
  unlockStage: number;
  zh: string;
  de: string;
}

interface WheelPrize {
  label: string;
  val: number;
  color: string;
}

interface DateKeys {
  dateKey: string;
  weekKey: string;
  monthKey: string;
  dayOfWeek: number;
  dayOfMonth: number;
}

interface TaskStatus {
  code: 'ready' | 'pending' | 'cooldown' | 'done' | 'offday';
  order: number;
  count: number;
  limit: number;
  remainMs: number;
  pendingReq?: PendingRequest;
}

interface TaskYield {
  basePts: number;
  mult: number;
  finalPts: number;
  bonusPts: number;
  baseXp: number;
  relicBonusXp: number;
  finalXp: number;
}

const DEFAULT_STAGE_THRESHOLDS: number[] = [...DEFAULT_THRESHOLDS];

const DEFAULT_TASKS: TaskItem[] = [
  { id: 't1', icon: '🪥', zh: '晨起/睡前认真刷牙洗脸', de: 'Morgens & abends Zähne putzen', pts: 6, freqType: 'daily', dailyLimit: 2, cooldownHours: 6 },
  { id: 't2', icon: '🛏️', zh: '自己叠被子整理小床铺', de: 'Bett ordentlich machen', pts: 6, freqType: 'daily', dailyLimit: 1, cooldownHours: 0 },
  { id: 't3', icon: '👕', zh: '独立穿衣洗漱不磨蹭', de: 'Selbstständig anziehen & waschen', pts: 6, freqType: 'daily', dailyLimit: 1, cooldownHours: 0 },
  { id: 't4', icon: '🥦', zh: '三餐光盘行动不挑食', de: 'Gesund essen & Teller leer essen', pts: 7, freqType: 'daily', dailyLimit: 1, cooldownHours: 0 },
  { id: 't5', icon: '💧', zh: '主动喝够温水不喝甜饮料', de: 'Genug Wasser trinken', pts: 6, freqType: 'daily', dailyLimit: 1, cooldownHours: 0 },
  { id: 't6', icon: '📚', zh: '专注完成作业 / 阅读 20 分钟', de: '20 Min. Hausaufgaben / Lesen', pts: 10, freqType: 'daily', dailyLimit: 1, cooldownHours: 0 },
  { id: 't7', icon: '🗣️', zh: '中德双语朗读或讲一个小故事', de: 'Auf Deutsch & Chinesisch vorlesen', pts: 8, freqType: 'daily', dailyLimit: 1, cooldownHours: 0 },
  { id: 't8', icon: '🎒', zh: '自己整理书包与文具玩具', de: 'Schulranzen & Spielzeug aufräumen', pts: 7, freqType: 'daily', dailyLimit: 1, cooldownHours: 0 },
  { id: 't9', icon: '🏃', zh: '户外运动跳绳/跑步 30 分钟', de: '30 Min. Sport & Bewegung draußen', pts: 8, freqType: 'daily', dailyLimit: 1, cooldownHours: 0 },
  { id: 't10', icon: '🤝', zh: '主动帮家里做一件小家务', de: 'Im Haushalt fleißig mithelfen', pts: 7, freqType: 'daily', dailyLimit: 1, cooldownHours: 0 },
  { id: 't11', icon: '😊', zh: '遇到困难冷静沟通不发脾气', de: 'Ruhig bleiben & freundlich reden', pts: 8, freqType: 'daily', dailyLimit: 1, cooldownHours: 0 },
  { id: 't12', icon: '📵', zh: '按时结束平板/电视守护视力', de: 'Bildschirmzeit pünktlich beenden', pts: 7, freqType: 'daily', dailyLimit: 1, cooldownHours: 0 },
  { id: 't13', icon: '🌙', zh: '21:00 前准时上床准备入睡', de: 'Vor 21:00 Uhr pünktlich ins Bett', pts: 8, freqType: 'daily', dailyLimit: 1, cooldownHours: 0 },
  { id: 't14', icon: '🎹', zh: '每周钢琴 / 兴趣特长练习课', de: 'Wöchentlicher Klavier-Unterricht', pts: 15, freqType: 'weekly', weeklyDays: [3, 6] },
];

const DEFAULT_REWARDS: RewardItem[] = [
  { id: 'rw1', icon: '🍬', zh: '美味小零食 / 贴纸一枚', de: 'Kleiner Snack oder Sticker', cost: 40 },
  { id: 'rw2', icon: '📺', zh: '自由观看动画片 20 分钟', de: '20 Min. Lieblingsserie schauen', cost: 60 },
  { id: 'rw3', icon: '🍦', zh: '周末甜筒冰淇淋一份', de: 'Eine Kugel Eis am Wochenende', cost: 100 },
  { id: 'rw4', icon: '🎲', zh: '爸爸妈妈陪玩桌游/乐高 40 分钟', de: '40 Min. Brettspiel mit Mama & Papa', cost: 150 },
  { id: 'rw5', icon: '🎡', zh: '周末游乐场 / 动物园大冒险', de: 'Ausflug in den Freizeitpark / Zoo', cost: 350 },
];

const DEFAULT_PENALTIES: PenaltyItem[] = [
  { id: 'p1', icon: '😤', zh: '无理取闹 / 乱发脾气摔东西', de: 'Wutanfall oder unhöflich sein', cost: 10 },
  { id: 'p2', icon: '📱', zh: '超时看电视 / 玩平板不听提醒', de: 'Bildschirmzeit überzogen', cost: 15 },
  { id: 'p3', icon: '⏰', zh: '严重磨蹭拖拉导致晚睡', de: 'Trödeln & zu spät ins Bett', cost: 10 },
];

const THEME_RELICS: Record<string, RelicDef[]> = {
  dragon: [
    { id: 'r1', icon: '📯', xpCost: 10, bonusXp: 3, unlockStage: 1, zh: '烈焰共鸣龙角', de: 'Flammen-Drachenhorn' },
    { id: 'r2', icon: '🪶', xpCost: 20, bonusXp: 7, unlockStage: 3, zh: '疾风顺风羽翼', de: 'Sturmwind-Schwingen' },
    { id: 'r3', icon: '🛡️', xpCost: 35, bonusXp: 14, unlockStage: 5, zh: '金刚守护龙鳞盾', de: 'Drachenschuppen-Schild' },
    { id: 'r4', icon: '👑', xpCost: 50, bonusXp: 24, unlockStage: 7, zh: '星辰超频龙王冠', de: 'Sternen-Drachenkrone' },
  ],
  hogwarts: [
    { id: 'r1', icon: '🪶', xpCost: 10, bonusXp: 3, unlockStage: 1, zh: '凤凰羽毛魔杖', de: 'Phönixfeder-Zauberstab' },
    { id: 'r2', icon: '🗺️', xpCost: 20, bonusXp: 7, unlockStage: 3, zh: '活点秘境地图', de: 'Karte des Rumtreibers' },
    { id: 'r3', icon: '⏳', xpCost: 35, bonusXp: 14, unlockStage: 5, zh: '赫敏时间转换器', de: 'Zeitumkehrer' },
    { id: 'r4', icon: '🪄', xpCost: 50, bonusXp: 24, unlockStage: 7, zh: '接骨木至尊老魔杖', de: 'Elderstab' },
  ],
  space: [
    { id: 'r1', icon: '🛰️', xpCost: 10, bonusXp: 3, unlockStage: 1, zh: '离子推进器', de: 'Ionen-Antrieb' },
    { id: 'r2', icon: '🔭', xpCost: 20, bonusXp: 7, unlockStage: 3, zh: '深空星图仪', de: 'Sternen-Navigator' },
    { id: 'r3', icon: '⚡', xpCost: 35, bonusXp: 14, unlockStage: 5, zh: '反物质能量核心', de: 'Antimaterie-Kern' },
    { id: 'r4', icon: '🌌', xpCost: 50, bonusXp: 24, unlockStage: 7, zh: '曲率跃迁引擎', de: 'Warp-Antrieb' },
  ],
  football: [
    { id: 'r1', icon: '👟', xpCost: 10, bonusXp: 3, unlockStage: 1, zh: '疾风碳纤维战靴', de: 'Carbon-Speed-Schuh' },
    { id: 'r2', icon: '🧤', xpCost: 20, bonusXp: 7, unlockStage: 3, zh: '金手套守护神盾', de: 'Goldener Torwarthandschuh' },
    { id: 'r3', icon: '🎽', xpCost: 35, bonusXp: 14, unlockStage: 5, zh: '传奇 10 号队长袖标', de: 'Kapitänsbinde Nr. 10' },
    { id: 'r4', icon: '🏆', xpCost: 50, bonusXp: 24, unlockStage: 7, zh: 'FIFA 冠军金靴奖杯', de: 'FIFA Goldener Schuh' },
  ],
  unicorn: [
    { id: 'r1', icon: '✨', xpCost: 10, bonusXp: 3, unlockStage: 1, zh: '星愿彩虹仙女棒', de: 'Sternen-Zauberstab' },
    { id: 'r2', icon: '🌈', xpCost: 20, bonusXp: 7, unlockStage: 3, zh: '云端七彩飞翼', de: 'Regenbogen-Flügel' },
    { id: 'r3', icon: '💎', xpCost: 35, bonusXp: 14, unlockStage: 5, zh: '月光水晶独角冠', de: 'Mondstein-Diadem' },
    { id: 'r4', icon: '👑', xpCost: 50, bonusXp: 24, unlockStage: 7, zh: '银河梦幻女王皇冠', de: 'Galaxie-Königinnenkrone' },
  ],
  kungfupanda: [
    { id: 'r1', icon: '🥟', xpCost: 10, bonusXp: 3, unlockStage: 1, zh: '秘制热腾腾包子', de: 'Meister-Baozi' },
    { id: 'r2', icon: '🎋', xpCost: 20, bonusXp: 7, unlockStage: 3, zh: '翡翠竹林练功杖', de: 'Bambus-Trainingsstab' },
    { id: 'r3', icon: '📜', xpCost: 35, bonusXp: 14, unlockStage: 5, zh: '无字神龙秘籍卷轴', de: 'Goldene Drachenrolle' },
    { id: 'r4', icon: '🐉', xpCost: 50, bonusXp: 24, unlockStage: 7, zh: '乌龟大师智慧禅杖', de: 'Oogways Weisheitsstab' },
  ],
  nezha: [
    { id: 'r1', icon: '⭕', xpCost: 10, bonusXp: 3, unlockStage: 1, zh: '纯金乾坤圈', de: 'Goldener Qiankun-Ring' },
    { id: 'r2', icon: '🎀', xpCost: 20, bonusXp: 7, unlockStage: 3, zh: '七尺赤焰混天绫', de: 'Rotes Huntian-Band' },
    { id: 'r3', icon: '🔱', xpCost: 35, bonusXp: 14, unlockStage: 5, zh: '烈火金尖枪', de: 'Flammender Feuerspeer' },
    { id: 'r4', icon: '🔥', xpCost: 50, bonusXp: 24, unlockStage: 7, zh: '御风赤焰风火轮', de: 'Wind-und-Feuer-Räder' },
  ],
};

const WHEEL_PRIZES: WheelPrize[] = [
  { label: '+8', val: 8, color: '#f59e0b' },
  { label: '+12', val: 12, color: '#10b981' },
  { label: '+6', val: 6, color: '#3b82f6' },
  { label: '+20', val: 20, color: '#ec4899' },
  { label: '+10', val: 10, color: '#8b5cf6' },
  { label: '+25', val: 25, color: '#eab308' },
];

let audioCtx: AudioContext | null = null;
let comboCount = 0;
let lastTapTime = 0;
let isWheelSpinning = false;
let currentWheelAngle = 0;

let state: MainState = {
  theme: 'dragon',
  lang: 'zh',
  childName: '小勇士',
  balance: 0,
  xp: 0,
  stageThresholds: [...DEFAULT_STAGE_THRESHOLDS],
  relicMaxUses: 5,
  activeRelic: null,
  relicDailyClaims: {},
  resonanceSubCount: 0,
  resonanceEggs: 0,
  hallOfFame: [],
  tasks: DEFAULT_TASKS.map((item) => ({ ...item })),
  rewards: DEFAULT_REWARDS.map((item) => ({ ...item })),
  penalties: DEFAULT_PENALTIES.map((item) => ({ ...item })),
  taskLogs: {},
  pendingRequests: [],
  updatedAt: Date.now(),
};

function byId<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

function setText(id: string, text: string): void {
  const el = byId(id);
  if (el) el.textContent = text;
}

function playTone(
  freq = 520,
  duration = 0.14,
  type: OscillatorType = 'sine',
  vol = 0.12
): void {
  if (!isSoundEnabled()) return;
  try {
    if (!audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch {
    // ignore WebAudio restrictions
  }
}

function playCelebrateSound(): void {
  if (state.theme === 'kungfupanda' || state.theme === 'nezha') {
    playSound('ultimate', 12, state.theme);
    return;
  }
  playTone(523.25, 0.12, 'triangle', 0.14);
  setTimeout(() => playTone(659.25, 0.12, 'triangle', 0.14), 90);
  setTimeout(() => playTone(783.99, 0.2, 'triangle', 0.15), 180);
  setTimeout(() => playTone(1046.5, 0.28, 'triangle', 0.16), 270);
}

function toggleSound(): void {
  const next = !isSoundEnabled();
  setSoundEnabled(next);
  setText('sound-toggle-icon', next ? '🔊' : '🔇');
  if (next) playCelebrateSound();
}

function getThemeObj(): GrowthTheme {
  return GrowthThemes.get(state.theme);
}

function getThemeRelics(): RelicDef[] {
  return THEME_RELICS[state.theme] || THEME_RELICS.dragon;
}

function t(obj: BilingualText | string | undefined): string {
  return localize(obj, state.lang);
}

function getDateKeys(now = new Date()): DateKeys {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const dateKey = `${y}-${m}-${d}`;
  const monthKey = `${y}-${m}`;
  const tmp = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  const weekKey = `${tmp.getUTCFullYear()}-W${weekNo}`;
  return { dateKey, weekKey, monthKey, dayOfWeek: dayNum, dayOfMonth: now.getDate() };
}

function getTaskStatus(task: TaskItem): TaskStatus {
  const now = Date.now();
  const keys = getDateKeys(new Date(now));
  const pendingReq = (state.pendingRequests || []).find(
    (r) => r.type === 'task' && r.itemId === task.id
  );
  if (pendingReq) {
    return { code: 'pending', order: 2, count: 0, limit: 1, remainMs: 0, pendingReq };
  }

  const log: Partial<TaskLogEntry> = (state.taskLogs || {})[task.id] || {};
  if (task.freqType === 'weekly') {
    const days = Array.isArray(task.weeklyDays) && task.weeklyDays.length ? task.weeklyDays : [1];
    if (!days.includes(keys.dayOfWeek)) {
      return { code: 'offday', order: 5, count: 0, limit: 1, remainMs: 0 };
    }
    const doneToday = log.dateKey === keys.dateKey && (log.count || 0) >= 1;
    return doneToday
      ? { code: 'done', order: 4, count: 1, limit: 1, remainMs: 0 }
      : { code: 'ready', order: 1, count: 0, limit: 1, remainMs: 0 };
  }

  if (task.freqType === 'monthly') {
    const dates =
      Array.isArray(task.monthlyDates) && task.monthlyDates.length ? task.monthlyDates : [1];
    if (!dates.includes(keys.dayOfMonth)) {
      return { code: 'offday', order: 5, count: 0, limit: 1, remainMs: 0 };
    }
    const doneToday = log.dateKey === keys.dateKey && (log.count || 0) >= 1;
    return doneToday
      ? { code: 'done', order: 4, count: 1, limit: 1, remainMs: 0 }
      : { code: 'ready', order: 1, count: 0, limit: 1, remainMs: 0 };
  }

  const limit = Math.max(1, Number(task.dailyLimit) || 1);
  const count = log.dateKey === keys.dateKey ? log.count || 0 : 0;
  if (count >= limit) {
    return { code: 'done', order: 4, count, limit, remainMs: 0 };
  }

  const cooldownMs = (Number(task.cooldownHours) || 0) * 3600 * 1000;
  if (cooldownMs > 0 && count > 0 && log.lastApprovedTs) {
    const elapsed = now - log.lastApprovedTs;
    if (elapsed < cooldownMs) {
      return { code: 'cooldown', order: 3, count, limit, remainMs: cooldownMs - elapsed };
    }
  }
  return { code: 'ready', order: 1, count, limit, remainMs: 0 };
}

function getStageInfoByXp(xp: number) {
  return getStageInfo(xp, getThemeObj(), state.stageThresholds || DEFAULT_STAGE_THRESHOLDS);
}

function calcTaskActualYield(task: TaskItem): TaskYield {
  const info = getStageInfoByXp(state.xp);
  const basePts = Number(task.pts) || 5;
  const mult = info.stageData.mult || 1.0;
  const finalPts = Math.round(basePts * mult);
  const bonusPts = finalPts - basePts;
  const baseXp = basePts;
  const relicBonusXp =
    state.activeRelic && state.activeRelic.usesLeft > 0 ? state.activeRelic.bonusXp || 0 : 0;
  const finalXp = baseXp + relicBonusXp;
  return { basePts, mult, finalPts, bonusPts, baseXp, relicBonusXp, finalXp };
}

async function saveState(): Promise<void> {
  await GrowthCore.pushMainState(state);
}

function renderAll(): void {
  const theme = getThemeObj();
  const isDe = state.lang === 'de';
  document.body.className = `accompanying-shell ${theme.bodyClass || ''} pb-16 overflow-x-hidden`;
  document.title = isDe
    ? 'Accompanying · Tägliche Abenteuer & Wünsche'
    : 'Accompanying · 每日冒险打卡与宝库';

  setText('ui-back-home', isDe ? 'Start' : '看板');
  setText('header-emblem', theme.emblem);
  setText('app-main-title', t(theme.appTitle));
  setText('app-sub-greeting', `${state.childName} · ${t(theme.greeting)}`);
  setText('currency-icon', theme.currencyIcon);
  setText('currency-name-label', t(theme.currencyBalanceLabel));
  setText('currency-balance', String(state.balance));
  setText('sound-toggle-icon', isSoundEnabled() ? '🔊' : '🔇');
  setText('lang-label', isDe ? 'DE / 中文' : '中文 / DE');
  setText('btn-parent-text', isDe ? 'Eltern' : '家长后台');

  const nextTheme = GrowthThemes.getNextTheme(state.theme);
  setText('theme-switch-icon', nextTheme.emblem);
  setText('theme-switch-label', t(nextTheme.appTitle));

  const dot = byId('pending-badge-dot');
  const pCount = (state.pendingRequests || []).length;
  if (dot) {
    if (pCount > 0) {
      dot.classList.remove('hidden');
      dot.textContent = String(pCount);
    } else {
      dot.classList.add('hidden');
    }
  }

  const info = getStageInfoByXp(state.xp);
  setText('stage-badge', isDe ? `Stufe ${info.stageNum} / 9` : `阶段 ${info.stageNum} / 9`);
  setText('btn-gallery-text', isDe ? 'Lexikon' : '成长图鉴');

  const multPill = byId('stage-multiplier-pill');
  if (multPill) {
    if (info.stageData.mult > 1) {
      multPill.classList.remove('hidden');
      multPill.textContent = `✨ ${info.stageData.mult}x ${t(theme.currencyUnit)}`;
    } else {
      multPill.classList.add('hidden');
    }
  }

  const relics = getThemeRelics();
  const buffOverlay = byId('stage-buff-overlay');
  if (buffOverlay) {
    if (state.activeRelic && state.activeRelic.usesLeft > 0) {
      const relicMeta = relics.find((r) => r.id === state.activeRelic?.id) || relics[0];
      buffOverlay.classList.remove('hidden');
      setText('stage-buff-icon', relicMeta.icon);
      setText('stage-buff-xp', `+${state.activeRelic.bonusXp} XP`);
      setText(
        'stage-buff-uses',
        isDe ? `${state.activeRelic.usesLeft}x übrig` : `剩 ${state.activeRelic.usesLeft} 次`
      );
    } else {
      buffOverlay.classList.add('hidden');
    }
  }

  const stageEl = byId('partner-svg-stage');
  if (stageEl) {
    stageEl.innerHTML =
      typeof theme.renderStageSvg === 'function'
        ? theme.renderStageSvg(info.stageNum, 'checkin')
        : `<div class="text-6xl">${escapeHtml(theme.emblem)}</div>`;
  }
  setText('partner-name', isDe ? info.stageData.de : info.stageData.zh);
  setText('partner-desc', isDe ? info.stageData.descDe : info.stageData.descZh);

  const dotsContainer = byId('stage-xp-dots');
  const progressFill = byId('progress-bar-fill');
  const boxBtn = byId('btn-legendary-box');
  if (info.nextMin !== null) {
    const stageNeed = Math.max(1, info.nextMin - info.curMin);
    const stageHave = Math.max(0, Math.min(stageNeed, state.xp - info.curMin));
    const pct = Math.min(100, Math.round((stageHave / stageNeed) * 100));

    setText(
      'progress-stage-label',
      isDe
        ? `Stufe ${info.stageNum} ➔ ${info.stageNum + 1}`
        : `阶段 ${info.stageNum} ➔ ${info.stageNum + 1}`
    );
    setText('progress-xp-label', `${stageHave} / ${stageNeed} XP`);
    if (progressFill) progressFill.style.width = `${pct}%`;
    setText(
      'next-chest-hint',
      isDe
        ? `🎁 Truhe +${info.stageData.chest} ${t(theme.currencyUnit)}`
        : `🎁 晋级宝箱 +${info.stageData.chest} ${t(theme.currencyUnit)}`
    );
    setText('total-xp-label', isDe ? `Gesamt ${state.xp} XP` : `累计 ${state.xp} XP`);
    boxBtn?.classList.add('hidden');

    if (dotsContainer) {
      const dotTotal = Math.min(60, stageNeed);
      const dotLit = Math.round((stageHave / stageNeed) * dotTotal);
      let dotsHtml = '';
      for (let i = 0; i < dotTotal; i++) {
        dotsHtml += `<span class="w-1.5 h-1.5 rounded-full transition-all ${
          i < dotLit ? 'bg-amber-400 shadow-[0_0_6px_#fbbf24] scale-110' : 'bg-white/15'
        }"></span>`;
      }
      dotsContainer.innerHTML = dotsHtml;
    }
  } else {
    setText('progress-stage-label', isDe ? 'Stufe 9 · MAX' : '阶段 9 · 满级完全体');
    setText('progress-xp-label', `${state.xp} XP`);
    if (progressFill) progressFill.style.width = '100%';
    setText('next-chest-hint', isDe ? '🎁 Legendäre Truhe bereit!' : '🎁 传奇宝盒已就绪！');
    setText('total-xp-label', isDe ? `Gesamt ${state.xp} XP` : `累计 ${state.xp} XP`);
    if (boxBtn) {
      boxBtn.classList.remove('hidden');
      boxBtn.textContent = isDe
        ? '🎁 Legendäre Glückstruhe öffnen!'
        : '🎁 开启第 9 阶传奇幸运宝盒！';
    }
    if (dotsContainer) dotsContainer.innerHTML = '';
  }

  const resIconMap: Record<string, string> = {
    hogwarts: '🪄',
    space: '🛸',
    football: '⚽',
    unicorn: '🌈',
    kungfupanda: '🥟',
    nezha: '🪷',
    dragon: '🥚',
  };
  const rIcon = resIconMap[state.theme] || '🥚';
  setText('resonance-icon', rIcon);
  setText('resonance-title', isDe ? '7-Sterne-Resonanzkreis' : '七星能量共鸣阵');
  setText(
    'resonance-sub-progress',
    isDe ? `Fortschritt ${state.resonanceSubCount || 0}/3` : `进度 ${state.resonanceSubCount || 0}/3`
  );
  setText('resonance-count-badge', `${state.resonanceEggs || 0} / 7 ${rIcon}`);

  const slotsEl = byId('resonance-slots');
  if (slotsEl) {
    let slotsHtml = '';
    for (let i = 1; i <= 7; i++) {
      const active = i <= (state.resonanceEggs || 0);
      slotsHtml += `
        <div class="aspect-square rounded-xl flex items-center justify-center text-sm font-black border transition-all ${
          active
            ? 'bg-gradient-to-br from-amber-400 to-orange-500 border-amber-200 text-slate-950 shadow-md scale-105'
            : 'bg-slate-950/60 border-white/10 text-slate-500'
        }">${active ? rIcon : i}</div>
      `;
    }
    slotsEl.innerHTML = slotsHtml;
  }

  const wheelBtn = byId('btn-open-wheel');
  if (wheelBtn) {
    if ((state.resonanceEggs || 0) >= 7) {
      wheelBtn.classList.remove('hidden');
      wheelBtn.textContent = isDe ? '🎡 Glücksrad jetzt drehen!' : '🎡 启动幸运抽奖大转盘！';
    } else {
      wheelBtn.classList.add('hidden');
    }
  }

  setText('hall-title', isDe ? 'Ruhmeshalle' : '成长荣誉殿堂');
  const hallList = state.hallOfFame || [];
  setText('hall-count', String(hallList.length));
  const hallGrid = byId('hall-grid');
  if (hallGrid) {
    if (hallList.length === 0) {
      hallGrid.innerHTML = `<div class="col-span-3 py-2 text-slate-400">${
        isDe ? 'Noch keine Einträge' : '达成第 9 阶后载入传奇伙伴'
      }</div>`;
    } else {
      hallGrid.innerHTML = hallList
        .map(
          (h) => `
          <div class="pill-surface rounded-xl p-2">
            <div class="text-lg">👑</div>
            <div class="font-bold text-amber-300 truncate">${escapeHtml(isDe ? h.de : h.zh)}</div>
            <div class="text-[10px] text-slate-400">${escapeHtml(h.date)}</div>
          </div>
        `
        )
        .join('');
    }
  }

  setText('tab-label-tasks', isDe ? 'Aufgaben' : '每日冒险任务');
  setText('tab-label-rewards', isDe ? 'Wünsche' : '许愿兑换宝库');
  setText('tab-label-relics', isDe ? 'XP-Relikte' : 'XP 加速圣物');
  setText('tab-label-penalties', isDe ? 'Regeln' : '自律警钟');

  renderTasksList();
  renderRewardsList();
  renderRelicsList();
  renderPenaltiesList();
}

function renderTasksList(): void {
  const container = byId('tasks-list');
  if (!container) return;
  const theme = getThemeObj();
  const isDe = state.lang === 'de';
  const unit = escapeHtml(t(theme.currencyUnit));

  let doneCount = 0;
  let totalActive = 0;

  const enriched = (state.tasks || [])
    .map((task) => {
      const st = getTaskStatus(task);
      if (st.code !== 'offday') totalActive++;
      if (st.code === 'done') doneCount++;
      return { task, st };
    })
    .sort((a, b) => a.st.order - b.st.order);

  setText('tasks-section-heading', isDe ? 'Heutige Aufgaben' : '今日挑战任务');
  setText('tasks-done-summary', `${doneCount} / ${totalActive}`);

  const pendingTaskCount = (state.pendingRequests || []).filter((r) => r.type === 'task').length;
  setText(
    'quick-checkin-status',
    isDe
      ? `Heute: ${doneCount} / ${totalActive} erledigt`
      : `今日进度：${doneCount} / ${totalActive} 已完成`
  );
  setText(
    'quick-checkin-sub',
    pendingTaskCount > 0
      ? isDe
        ? `${pendingTaskCount} warten auf Eltern-Freigabe`
        : `${pendingTaskCount} 项等待家长审核`
      : isDe
        ? 'Tippe rechts zum schnellen Check-in'
        : '点右侧按钮直达今日任务打卡'
  );
  setText('btn-jump-tasks', isDe ? '⚔️ Aufgaben ↓' : '⚔️ 去打卡 ↓');

  container.innerHTML = enriched
    .map(({ task, st }) => {
      const title = escapeHtml(isDe ? task.de || task.zh : task.zh);
      let dispPts: number;
      let mult: number;
      let bonusPts: number;
      let dispXp: number;
      let relicBonus: number;

      if (st.code === 'pending' && st.pendingReq) {
        dispPts = st.pendingReq.pts;
        mult = 1.0;
        bonusPts = 0;
        dispXp = st.pendingReq.bonusXp ?? st.pendingReq.xp ?? task.pts;
        relicBonus = st.pendingReq.relicBonus || 0;
      } else {
        const y = calcTaskActualYield(task);
        dispPts = y.finalPts;
        mult = y.mult;
        bonusPts = y.bonusPts;
        dispXp = y.finalXp;
        relicBonus = y.relicBonusXp;
      }

      let freqTag = '';
      if (task.freqType === 'weekly') freqTag = isDe ? 'Wöchentlich' : '每周计划';
      else if (task.freqType === 'monthly') freqTag = isDe ? 'Monatlich' : '每月计划';
      else if (st.limit > 1)
        freqTag = isDe ? `Täglich ${st.count}/${st.limit}` : `每日 ${st.count}/${st.limit}次`;
      else freqTag = isDe ? 'Täglich' : '每日任务';

      const dbBadge =
        bonusPts > 0
          ? `<span class="text-amber-300 font-extrabold">+${dispPts} ${unit}</span> <span class="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">✨×${mult}</span>`
          : `<span class="text-amber-300 font-extrabold">+${dispPts} ${unit}</span>`;

      const xpBadge =
        relicBonus > 0
          ? `<span class="text-sky-300 font-extrabold">+${dispXp} XP</span> <span class="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-200 text-[10px] font-bold">🛡️+${relicBonus}</span>`
          : `<span class="text-sky-300 font-bold">+${dispXp} XP</span>`;

      const safeId = escapeHtml(task.id);
      let actionHtml = '';
      if (st.code === 'pending' && st.pendingReq) {
        const reqId = escapeHtml(st.pendingReq.id);
        actionHtml = `<div class="flex items-center gap-1.5">
          <span class="px-2.5 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-bold whitespace-nowrap">⏳ ${
            isDe ? 'Prüfung' : '审核中'
          }</span>
          <button type="button" data-action="withdraw-task" data-req-id="${reqId}" class="px-2 py-1.5 rounded-xl bg-white/10 hover:bg-rose-500/25 text-slate-300 hover:text-rose-200 text-xs font-bold transition-colors whitespace-nowrap" title="${
            isDe ? 'Zurückziehen' : '撤回申请'
          }">${isDe ? '✕' : '撤回'}</button>
        </div>`;
      } else if (st.code === 'done') {
        actionHtml = `<span class="px-3 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold whitespace-nowrap">✅ ${
          isDe ? 'Erledigt' : '已完成'
        }</span>`;
      } else if (st.code === 'cooldown') {
        const hrs = Math.ceil(st.remainMs / 3600000);
        actionHtml = `<span class="px-3 py-2 rounded-xl bg-slate-800 border border-white/10 text-slate-300 text-xs font-bold whitespace-nowrap">⏳ ${hrs}h</span>`;
      } else if (st.code === 'offday') {
        actionHtml = `<span class="px-3 py-2 rounded-xl bg-white/5 text-slate-400 text-xs font-bold whitespace-nowrap">${
          isDe ? 'Pause' : '非今日'
        }</span>`;
      } else {
        actionHtml = `<button type="button" data-action="submit-task" data-id="${safeId}" class="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 active:scale-95 transition text-slate-950 font-black text-xs shadow whitespace-nowrap">${
          isDe ? 'Einreichen' : '打卡申请'
        }</button>`;
      }

      return `
        <div data-detail-kind="task" data-id="${safeId}" class="glass-card rounded-2xl p-3 flex items-center justify-between gap-2.5 cursor-pointer hover:border-amber-400/40 transition ${
          st.code === 'done' || st.code === 'offday' ? 'opacity-65' : ''
        }">
          <div class="flex items-center gap-2.5 min-w-0 flex-1">
            <div class="w-11 h-11 rounded-2xl bg-white/10 flex items-center justify-center text-2xl shrink-0">${escapeHtml(
              task.icon
            )}</div>
            <div class="min-w-0 flex-1">
              <div class="font-bold text-sm text-white truncate">${title}</div>
              <div class="flex items-center gap-1.5 flex-wrap mt-1 text-xs">
                ${dbBadge}
                <span class="text-slate-500">·</span>
                ${xpBadge}
                <span class="px-2 py-0.5 rounded-full bg-white/10 text-slate-300 text-[10px] font-semibold">${freqTag}</span>
              </div>
            </div>
          </div>
          <div data-stop-detail="1" class="shrink-0">${actionHtml}</div>
        </div>
      `;
    })
    .join('');
}

function renderRewardsList(): void {
  const container = byId('rewards-list');
  if (!container) return;
  const theme = getThemeObj();
  const isDe = state.lang === 'de';
  const unit = t(theme.currencyUnit);
  const safeUnit = escapeHtml(unit);

  setText('rewards-section-heading', isDe ? 'Wunsch-Belohnungen' : '心愿兑换商店');
  setText('rewards-balance-hint', `${theme.currencyIcon} ${state.balance} ${unit}`);

  container.innerHTML = (state.rewards || [])
    .map((rw) => {
      const title = escapeHtml(isDe ? rw.de || rw.zh : rw.zh);
      const safeId = escapeHtml(rw.id);
      const isPending = (state.pendingRequests || []).some(
        (r) => r.type === 'reward' && r.itemId === rw.id
      );
      const canAfford = state.balance >= rw.cost;
      const btnHtml = isPending
        ? `<span class="px-3 py-2 rounded-xl bg-amber-500/20 text-amber-200 text-xs font-bold whitespace-nowrap">⏳ ${
            isDe ? 'Prüfung' : '审核中'
          }</span>`
        : `<button type="button" data-action="submit-reward" data-id="${safeId}" class="px-3.5 py-2 rounded-xl ${
            canAfford
              ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow'
              : 'bg-white/10 text-slate-400'
          } active:scale-95 transition font-black text-xs whitespace-nowrap">${
            isDe ? 'Einlösen' : '申请兑换'
          }</button>`;

      return `
        <div data-detail-kind="reward" data-id="${safeId}" class="glass-card rounded-2xl p-3 flex items-center justify-between gap-2.5 cursor-pointer hover:border-pink-400/40 transition">
          <div class="flex items-center gap-2.5 min-w-0 flex-1">
            <div class="w-11 h-11 rounded-2xl bg-pink-500/15 border border-pink-400/25 flex items-center justify-center text-2xl shrink-0">${escapeHtml(
              rw.icon
            )}</div>
            <div class="min-w-0 flex-1">
              <div class="font-bold text-sm text-white truncate">${title}</div>
              <div class="text-xs font-extrabold text-pink-300 mt-0.5">${escapeHtml(
                theme.currencyIcon
              )} ${rw.cost} ${safeUnit}</div>
            </div>
          </div>
          <div data-stop-detail="1" class="shrink-0">${btnHtml}</div>
        </div>
      `;
    })
    .join('');
}

function renderRelicsList(): void {
  const container = byId('relics-list');
  if (!container) return;
  const relics = getThemeRelics();
  const isDe = state.lang === 'de';
  const info = getStageInfoByXp(state.xp);
  const todayKey = getDateKeys().dateKey;
  const maxUses = Number(state.relicMaxUses) || 5;

  setText('relics-workshop-title', isDe ? 'XP-Relikt-Altar' : 'XP 能量圣物祭坛');
  setText(
    'relics-workshop-sub',
    isDe
      ? '1x täglich aktivierbar · 150%–240% XP-Rendite!'
      : '每件每日限激活 1 次 · 150%~240% 经验正回报'
  );

  const badge = byId('active-relic-badge');
  if (badge) {
    if (state.activeRelic && state.activeRelic.usesLeft > 0) {
      const meta = relics.find((r) => r.id === state.activeRelic?.id) || relics[0];
      badge.textContent = `${meta.icon} +${state.activeRelic.bonusXp} XP (${state.activeRelic.usesLeft}x)`;
    } else {
      badge.textContent = isDe ? 'Inaktiv' : '未佩戴';
    }
  }

  container.innerHTML = relics
    .map((rel) => {
      const title = escapeHtml(isDe ? rel.de : rel.zh);
      const safeId = escapeHtml(rel.id);
      const unlocked = info.stageNum >= rel.unlockStage;
      const isCurrent = Boolean(
        state.activeRelic && state.activeRelic.id === rel.id && state.activeRelic.usesLeft > 0
      );
      const claimedToday = Boolean(
        state.relicDailyClaims && state.relicDailyClaims[rel.id] === todayKey
      );
      const hasOtherActive = Boolean(
        state.activeRelic && state.activeRelic.usesLeft > 0 && state.activeRelic.id !== rel.id
      );
      const canAffordXp = state.xp >= rel.xpCost;
      const totalReturn = rel.bonusXp * maxUses;
      const roiPct = Math.round((totalReturn / rel.xpCost) * 100);

      let actionHtml = '';
      if (!unlocked) {
        actionHtml = `<span class="px-3 py-2 rounded-xl bg-white/5 text-slate-400 text-xs font-bold whitespace-nowrap">🔒 ${
          isDe ? `Stufe ${rel.unlockStage}` : `阶段 ${rel.unlockStage} 解锁`
        }</span>`;
      } else if (isCurrent && state.activeRelic) {
        actionHtml = `<span class="px-3 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-extrabold whitespace-nowrap">✅ ${
          isDe ? `Aktiv (${state.activeRelic.usesLeft}x)` : `生效中 (${state.activeRelic.usesLeft}次)`
        }</span>`;
      } else if (claimedToday) {
        actionHtml = `<span class="px-3 py-2 rounded-xl bg-white/5 text-slate-400 text-xs font-bold whitespace-nowrap">${
          isDe ? 'Morgen wieder' : '今日已用完'
        }</span>`;
      } else if (hasOtherActive) {
        actionHtml = `<span class="px-3 py-2 rounded-xl bg-white/5 text-slate-400 text-xs font-bold whitespace-nowrap">${
          isDe ? 'Belegt' : '已有生效法物'
        }</span>`;
      } else {
        actionHtml = `<button type="button" data-action="activate-relic" data-id="${safeId}" class="px-3.5 py-2 rounded-xl ${
          canAffordXp
            ? 'bg-gradient-to-r from-sky-400 to-indigo-500 text-slate-950 shadow'
            : 'bg-white/10 text-slate-400'
        } active:scale-95 transition font-black text-xs whitespace-nowrap">${
          isDe ? `${rel.xpCost} XP aktivieren` : `${rel.xpCost} XP 激活`
        }</button>`;
      }

      return `
        <div class="glass-card rounded-2xl p-3 flex items-center justify-between gap-2.5 ${
          isCurrent ? 'border-sky-400/60 bg-sky-950/30' : ''
        }">
          <div class="flex items-center gap-2.5 min-w-0 flex-1">
            <div class="w-11 h-11 rounded-2xl bg-sky-500/15 border border-sky-400/25 flex items-center justify-center text-2xl shrink-0">${escapeHtml(
              rel.icon
            )}</div>
            <div class="min-w-0">
              <div class="font-bold text-sm text-white truncate">${title}</div>
              <div class="flex items-center gap-1.5 flex-wrap mt-0.5 text-xs">
                <span class="text-sky-300 font-bold">+${rel.bonusXp} XP × ${maxUses}</span>
                <span class="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold">${
                  isDe
                    ? `Gesamt ${totalReturn} XP (${roiPct}%)`
                    : `共返 ${totalReturn} XP (${roiPct}%)`
                }</span>
              </div>
            </div>
          </div>
          <div class="shrink-0">${actionHtml}</div>
        </div>
      `;
    })
    .join('');
}

function renderPenaltiesList(): void {
  const container = byId('penalties-list');
  if (!container) return;
  const theme = getThemeObj();
  const isDe = state.lang === 'de';
  const unit = escapeHtml(t(theme.currencyUnit));

  setText('penalties-section-heading', isDe ? 'Disziplin & Regeln' : '自律守护规则');
  container.innerHTML = (state.penalties || [])
    .map((p) => {
      const title = escapeHtml(isDe ? p.de || p.zh : p.zh);
      const safeId = escapeHtml(p.id);
      return `
        <div data-detail-kind="penalty" data-id="${safeId}" class="glass-card rounded-2xl p-3 flex items-center justify-between gap-2.5 border-rose-500/20 cursor-pointer hover:border-rose-400/40 transition">
          <div class="flex items-center gap-2.5 min-w-0 flex-1">
            <div class="w-11 h-11 rounded-2xl bg-rose-500/15 flex items-center justify-center text-2xl shrink-0">${escapeHtml(
              p.icon
            )}</div>
            <div class="min-w-0">
              <div class="font-bold text-sm text-white truncate">${title}</div>
              <div class="text-xs font-extrabold text-rose-300 mt-0.5">-${p.cost} ${unit}</div>
            </div>
          </div>
          <div data-stop-detail="1" class="shrink-0">
            <button type="button" data-action="apply-penalty" data-id="${safeId}" class="px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-200 text-xs font-bold">${
              isDe ? 'Melden' : '触发警钟'
            }</button>
          </div>
        </div>
      `;
    })
    .join('');
}

function switchTab(tab: TabId): void {
  (['tasks', 'rewards', 'relics', 'penalties'] as TabId[]).forEach((k) => {
    const btn = byId(`tab-btn-${k}`);
    const panel = byId(`panel-${k}`);
    if (!btn || !panel) return;
    if (k === tab) {
      btn.className =
        'py-2.5 px-3 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow';
      panel.classList.remove('hidden');
    } else {
      btn.className =
        'py-2.5 px-3 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition text-slate-200 hover:bg-white/5';
      panel.classList.add('hidden');
    }
  });
}

async function submitTaskRequest(taskId: string): Promise<void> {
  const task = (state.tasks || []).find((item) => item.id === taskId);
  if (!task) return;
  const st = getTaskStatus(task);
  if (st.code !== 'ready') return;

  const y = calcTaskActualYield(task);
  const usedRelic = y.relicBonusXp > 0;
  const isDe = state.lang === 'de';

  if (usedRelic && state.activeRelic) {
    state.activeRelic.usesLeft = Math.max(0, (state.activeRelic.usesLeft || 0) - 1);
    if (state.activeRelic.usesLeft <= 0) state.activeRelic = null;
  }

  if (!Array.isArray(state.pendingRequests)) state.pendingRequests = [];
  state.pendingRequests.push({
    id: `req_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    type: 'task',
    itemId: task.id,
    titleZh: task.zh,
    titleDe: task.de || task.zh,
    icon: task.icon,
    pts: y.finalPts,
    bonusXp: y.finalXp,
    relicBonus: y.relicBonusXp,
    createdAt: Date.now(),
  });

  await saveState();
  playTone(620, 0.14, 'sine', 0.12);
  showToast(
    usedRelic
      ? isDe
        ? `📨 Eingereicht! 🛡️ +${y.relicBonusXp} XP Turbo!`
        : `📨 打卡已提交！已应用 🛡️+${y.relicBonusXp} XP 圣物加速！`
      : isDe
        ? '📨 Anfrage an Eltern gesendet!'
        : '📨 打卡申请已提交至家长管理台！',
    'info'
  );
  renderAll();
}

async function withdrawPendingTask(reqId: string): Promise<void> {
  if (!Array.isArray(state.pendingRequests)) return;
  const idx = state.pendingRequests.findIndex((r) => r.id === reqId);
  if (idx === -1) return;
  state.pendingRequests.splice(idx, 1);
  await saveState();
  showToast(state.lang === 'de' ? '↩️ Anfrage zurückgezogen' : '↩️ 已撤回该打卡申请', 'info');
  renderAll();
}

function scrollToTasksPanel(): void {
  switchTab('tasks');
  byId('panel-tasks')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function applySubjectHandoffBanner(): void {
  const from = new URLSearchParams(window.location.search).get('from');
  if (!from) return;
  const banner = byId('subject-handoff-banner');
  const txt = byId('subject-handoff-text');
  if (!banner || !txt) return;
  const isDe = state.lang === 'de';
  const labels: Record<string, { zh: string; de: string }> = {
    diktat: { zh: '德语听写', de: 'Deutsch-Diktat' },
    chinese: { zh: '中文笔顺', de: 'Chinesisch-Hanzi' },
    math: { zh: '数学探险', de: 'Mathe-Abenteuer' },
  };
  const label = labels[from];
  if (!label) return;
  txt.textContent = isDe
    ? `🎉 ${label.de} abgeschlossen! Tippe unten auf die passende Aufgabe zum Einreichen.`
    : `🎉 刚完成「${label.zh}」并已归档！快在下方点击对应任务提交打卡领奖吧！`;
  banner.classList.remove('hidden');
  setTimeout(() => scrollToTasksPanel(), 220);
}

async function submitRewardRequest(rewardId: string): Promise<void> {
  const rw = (state.rewards || []).find((r) => r.id === rewardId);
  if (!rw) return;
  const unit = t(getThemeObj().currencyUnit);
  if (state.balance < rw.cost) {
    showToast(
      state.lang === 'de'
        ? `Nicht genug ${unit}!`
        : `${unit}余额还差一点哦，继续加油打卡！`,
      'warn'
    );
    return;
  }
  if (!Array.isArray(state.pendingRequests)) state.pendingRequests = [];
  state.pendingRequests.push({
    id: `req_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    type: 'reward',
    itemId: rw.id,
    titleZh: rw.zh,
    titleDe: rw.de || rw.zh,
    icon: rw.icon,
    pts: rw.cost,
    bonusXp: 0,
    createdAt: Date.now(),
  });
  await saveState();
  playTone(580, 0.14, 'triangle', 0.12);
  showToast(
    state.lang === 'de'
      ? '🎁 Wunschanfrage gesendet!'
      : '🎁 许愿兑换申请已发送，等待家长确认！',
    'info'
  );
  renderAll();
}

async function activateRelicWithXp(relicId: string): Promise<void> {
  const relics = getThemeRelics();
  const rel = relics.find((r) => r.id === relicId);
  if (!rel) return;
  const todayKey = getDateKeys().dateKey;
  if (!state.relicDailyClaims) state.relicDailyClaims = {};

  if (state.relicDailyClaims[rel.id] === todayKey) {
    showToast(
      state.lang === 'de'
        ? 'Heute bereits aktiviert! Morgen wieder.'
        : '该圣物今日已激活过啦，明天再来吧！',
      'warn'
    );
    return;
  }
  if (state.activeRelic && state.activeRelic.usesLeft > 0) {
    showToast(
      state.lang === 'de'
        ? 'Es ist bereits ein Relikt aktiv!'
        : '当前已有生效中的圣物，用完后再激活哦！',
      'warn'
    );
    return;
  }
  if (state.xp < rel.xpCost) {
    showToast(
      state.lang === 'de'
        ? `Du brauchst ${rel.xpCost} XP!`
        : `累计 XP 需达到 ${rel.xpCost} XP 才能激活！`,
      'warn'
    );
    return;
  }
  state.xp = Math.max(0, state.xp - rel.xpCost);
  state.relicDailyClaims[rel.id] = todayKey;
  state.activeRelic = {
    id: rel.id,
    bonusXp: rel.bonusXp,
    usesLeft: Number(state.relicMaxUses) || 5,
  };
  await saveState();
  playCelebrateSound();
  showToast(
    state.lang === 'de'
      ? `🛡️ ${rel.de} aktiviert (+${rel.bonusXp} XP)!`
      : `🛡️ 已消耗 ${rel.xpCost} XP 激活【${rel.zh}】！`,
    'success'
  );
  renderAll();
}

async function applyPenalty(penaltyId: string): Promise<void> {
  const p = (state.penalties || []).find((x) => x.id === penaltyId);
  if (!p) return;
  const unit = t(getThemeObj().currencyUnit);
  state.balance = Math.max(0, state.balance - p.cost);
  await saveState();
  playTone(220, 0.25, 'sawtooth', 0.12);
  showToast(
    state.lang === 'de'
      ? `⚡ -${p.cost} ${unit}: ${p.de}`
      : `⚡ 已记录【${p.zh}】，扣除 ${p.cost} ${unit}`,
    'warn'
  );
  renderAll();
}

function openItemDetailModal(kind: 'task' | 'reward' | 'penalty', id: string): void {
  const theme = getThemeObj();
  const isDe = state.lang === 'de';
  const unit = t(theme.currencyUnit);
  const safeUnit = escapeHtml(unit);
  const modal = byId('detail-card-modal');
  const iconEl = byId('detail-icon');
  const badgeGroup = byId('detail-badge-group');
  const mainTitle = byId('detail-title-main');
  const subTitle = byId('detail-title-sub');
  const metaBox = byId('detail-meta-box');
  const actionBtn = byId<HTMLButtonElement>('detail-action-btn');
  if (!modal || !iconEl || !badgeGroup || !mainTitle || !subTitle || !metaBox || !actionBtn) return;

  setText('detail-close-btn', isDe ? 'Schließen' : '关闭');

  if (kind === 'task') {
    const task = (state.tasks || []).find((x) => x.id === id);
    if (!task) return;
    const st = getTaskStatus(task);
    const y = calcTaskActualYield(task);
    iconEl.textContent = task.icon;
    mainTitle.textContent = isDe ? task.de || task.zh : task.zh;
    subTitle.textContent = isDe ? task.zh : task.de || '';

    const weekLabelsDe = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
    const weekLabelsZh = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    let scheduleDesc = '';
    if (task.freqType === 'weekly') {
      const days = (task.weeklyDays || [1])
        .map((d) => (isDe ? weekLabelsDe[d - 1] : weekLabelsZh[d - 1]))
        .join('、');
      scheduleDesc = isDe ? `Wöchentlich (${days})` : `每周重复（${days}）`;
    } else if (task.freqType === 'monthly') {
      const dates = (task.monthlyDates || [1]).join('、');
      scheduleDesc = isDe ? `Monatlich (Tag ${dates})` : `每月重复（${dates} 日）`;
    } else {
      const limit = task.dailyLimit || 1;
      const cd = task.cooldownHours || 0;
      scheduleDesc = isDe
        ? `Täglich ${st.count}/${limit}x` + (cd > 0 ? ` · Pause ${cd}h` : '')
        : `每日进度 ${st.count}/${limit} 次` + (cd > 0 ? ` · 间隔冷却 ${cd} 小时` : '');
    }

    badgeGroup.innerHTML = `
      <span class="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-extrabold">+${y.finalPts} ${safeUnit}</span>
      <span class="px-2.5 py-1 rounded-full bg-sky-500/20 text-sky-300 text-xs font-extrabold">+${y.finalXp} XP</span>
    `;
    metaBox.innerHTML = `
      <div class="flex justify-between py-1 border-b border-white/10">
        <span class="text-slate-400">${isDe ? 'Zeitplan' : '执行周期'}</span>
        <span class="font-bold text-white">${escapeHtml(scheduleDesc)}</span>
      </div>
      <div class="flex justify-between py-1">
        <span class="text-slate-400">${isDe ? 'Bonus-Details' : '当前加成明细'}</span>
        <span class="font-bold text-emerald-300">${safeUnit} ×${y.mult}${
          y.relicBonusXp > 0
            ? isDe
              ? ` · Relikt +${y.relicBonusXp} XP`
              : ` · 圣物 +${y.relicBonusXp} XP`
            : ''
        }</span>
      </div>
    `;

    if (st.code === 'ready') {
      actionBtn.classList.remove('hidden');
      actionBtn.className =
        'flex-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-xs sm:text-sm shadow-lg';
      actionBtn.textContent = isDe ? 'Jetzt einreichen' : '立即提交打卡';
      actionBtn.onclick = () => {
        closeDetailModal();
        void submitTaskRequest(task.id);
      };
    } else {
      actionBtn.classList.add('hidden');
    }
  } else if (kind === 'reward') {
    const rw = (state.rewards || []).find((x) => x.id === id);
    if (!rw) return;
    const isPending = (state.pendingRequests || []).some(
      (r) => r.type === 'reward' && r.itemId === rw.id
    );
    iconEl.textContent = rw.icon;
    mainTitle.textContent = isDe ? rw.de || rw.zh : rw.zh;
    subTitle.textContent = isDe ? rw.zh : rw.de || '';
    badgeGroup.innerHTML = `<span class="px-2.5 py-1 rounded-full bg-pink-500/20 text-pink-300 text-xs font-extrabold">${escapeHtml(
      theme.currencyIcon
    )} ${rw.cost} ${safeUnit}</span>`;
    metaBox.innerHTML = `
      <div class="flex justify-between py-1">
        <span class="text-slate-400">${isDe ? 'Dein Guthaben' : '当前拥有余额'}</span>
        <span class="font-bold ${
          state.balance >= rw.cost ? 'text-emerald-300' : 'text-rose-300'
        }">${state.balance} ${safeUnit}</span>
      </div>
    `;
    if (!isPending) {
      actionBtn.classList.remove('hidden');
      actionBtn.className =
        'flex-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 text-white font-black text-xs sm:text-sm shadow-lg';
      actionBtn.textContent = isDe ? 'Belohnung einlösen' : '申请兑换心愿';
      actionBtn.onclick = () => {
        closeDetailModal();
        void submitRewardRequest(rw.id);
      };
    } else {
      actionBtn.classList.add('hidden');
    }
  } else if (kind === 'penalty') {
    const p = (state.penalties || []).find((x) => x.id === id);
    if (!p) return;
    iconEl.textContent = p.icon;
    mainTitle.textContent = isDe ? p.de || p.zh : p.zh;
    subTitle.textContent = isDe ? p.zh : p.de || '';
    badgeGroup.innerHTML = `<span class="px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-300 text-xs font-extrabold">-${p.cost} ${safeUnit}</span>`;
    metaBox.innerHTML = `<div class="text-slate-400">${
      isDe ? 'Regelverstoß zieht direkt Punkte ab.' : '触发自律警钟将直接扣除对应余额。'
    }</div>`;
    actionBtn.classList.remove('hidden');
    actionBtn.className =
      'flex-2 px-5 py-2.5 rounded-xl bg-rose-600 text-white font-black text-xs sm:text-sm shadow-lg';
    actionBtn.textContent = isDe ? 'Abzug ausführen' : '触发警钟扣分';
    actionBtn.onclick = () => {
      closeDetailModal();
      void applyPenalty(p.id);
    };
  }
  modal.classList.remove('hidden');
}

function closeDetailModal(): void {
  byId('detail-card-modal')?.classList.add('hidden');
}

function spawnCheckinStageParticles(
  emojis: string[],
  count = 8,
  ringColor = 'rgba(251,191,36,0.55)'
): void {
  const wrap = byId('stage-canvas-wrapper');
  if (!wrap) return;
  wrap.classList.remove('stage-tap-wobble');
  void wrap.offsetWidth;
  wrap.classList.add('stage-tap-wobble');

  const ring = document.createElement('div');
  ring.className = 'tap-shockwave';
  ring.style.border = `3px solid ${ringColor}`;
  ring.style.boxShadow = `0 0 24px ${ringColor}`;
  wrap.appendChild(ring);
  setTimeout(() => ring.remove(), 720);

  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    p.className = 'tap-particle text-lg sm:text-xl';
    p.textContent = emojis[i % emojis.length];
    const angle = (Math.PI * 2 * i) / count + (Math.random() * 0.4 - 0.2);
    const dist = 65 + Math.random() * 55;
    p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    p.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
    wrap.appendChild(p);
    setTimeout(() => p.remove(), 820);
  }
}

function triggerUltimateStageSkill(): void {
  const isDe = state.lang === 'de';
  const skillMap: Record<
    string,
    { zh: string; de: string; emojis: string[]; color: string }
  > = {
    hogwarts: {
      zh: '⚡ 呼神护卫 · 银鹿奔腾！',
      de: '⚡ Expecto Patronum!',
      emojis: ['🦌', '✨', '💫', '🔮'],
      color: 'rgba(125,211,252,0.85)',
    },
    space: {
      zh: '🌌 超光速跃迁 · 星河共鸣！',
      de: '🌌 Hyperraum-Sprung!',
      emojis: ['🚀', '💎', '✨', '🌟'],
      color: 'rgba(56,189,248,0.85)',
    },
    football: {
      zh: '⚽ 倒挂金钩 · 世界波破门！',
      de: '⚽ Traumtor im Finale!',
      emojis: ['⚽', '🏆', '🔥', '👟'],
      color: 'rgba(52,211,153,0.85)',
    },
    unicorn: {
      zh: '🦄 彩虹星愿 · 梦幻极光雨！',
      de: '🦄 Regenbogen-Sternenregen!',
      emojis: ['🦄', '🌈', '🍬', '💖'],
      color: 'rgba(244,114,182,0.85)',
    },
    kungfupanda: {
      zh: '🐼 无极拈花指 · 咚！神龙气功破！',
      de: '🐼 Skadoosh! Goldene Drachen-Chi-Welle!',
      emojis: ['🐼', '🥟', '🎋', '💥'],
      color: 'rgba(74,222,128,0.88)',
    },
    nezha: {
      zh: '🔥 三头六臂 · 风火乾坤破！',
      de: '🔥 Wind-und-Feuer-Lotus-Inferno!',
      emojis: ['🔥', '🪷', '⚡', '💫'],
      color: 'rgba(239,68,68,0.9)',
    },
    dragon: {
      zh: '🔥 烈焰龙息 · 焚天冲击！',
      de: '🔥 Drachen-Feueratem!',
      emojis: ['🔥', '💥', '✨', '🐉'],
      color: 'rgba(249,115,22,0.85)',
    },
  };
  const pick = skillMap[state.theme] || skillMap.dragon;
  spawnCheckinStageParticles(pick.emojis, 16, pick.color);
  playCelebrateSound();
  showToast(isDe ? pick.de : pick.zh, 'success');
}

function handleStageTap(): void {
  const now = Date.now();
  comboCount = now - lastTapTime < 1300 ? comboCount + 1 : 1;
  lastTapTime = now;

  const pill = byId('combo-level-pill');
  const isDe = state.lang === 'de';
  const baseMap: Record<string, string[]> = {
    hogwarts: ['⚡', '✨', '🪙', '🪄'],
    space: ['🚀', '💎', '✨', '🌟'],
    football: ['⚽', '🏆', '🔥', '👟'],
    unicorn: ['🦄', '🌈', '🍬', '💖'],
    kungfupanda: ['🐼', '🥟', '🎋', '👊'],
    nezha: ['🔥', '🪷', '⚡', '✨'],
    dragon: ['🔥', '✨', '🔮', '⭐'],
  };
  const baseEmojis = baseMap[state.theme] || baseMap.dragon;

  if (comboCount >= 12) {
    comboCount = 0;
    if (pill) {
      pill.classList.remove('hidden');
      pill.textContent = isDe ? '👑 Lv.4 ULTIMATIV!' : '👑 4级终极奥义！';
    }
    triggerUltimateStageSkill();
  } else if (comboCount >= 9) {
    if (pill) {
      pill.classList.remove('hidden');
      pill.textContent = isDe ? '💥 Lv.3 Explosion' : '💥 3级烈焰爆燃';
    }
    spawnCheckinStageParticles(
      baseEmojis,
      12,
      state.theme === 'kungfupanda' ? 'rgba(250,204,21,0.82)' : 'rgba(244,63,94,0.75)'
    );
    if (state.theme === 'kungfupanda' || state.theme === 'nezha') {
      playSound('tap', comboCount, state.theme);
    } else {
      playTone(740, 0.15, 'triangle', 0.13);
    }
  } else if (comboCount >= 6) {
    if (pill) {
      pill.classList.remove('hidden');
      pill.textContent = isDe ? '🔥 Lv.2 Resonanz' : '🔥 2级蓄力共鸣';
    }
    spawnCheckinStageParticles(
      baseEmojis,
      9,
      state.theme === 'kungfupanda' ? 'rgba(74,222,128,0.75)' : 'rgba(249,115,22,0.7)'
    );
    if (state.theme === 'kungfupanda' || state.theme === 'nezha') {
      playSound('tap', comboCount, state.theme);
    } else {
      playTone(620, 0.12, 'sine', 0.12);
    }
  } else if (comboCount >= 3) {
    if (pill) {
      pill.classList.remove('hidden');
      pill.textContent = isDe ? '⚡ Lv.1 Erwachen' : '⚡ 1级微光觉醒';
    }
    spawnCheckinStageParticles(
      baseEmojis,
      7,
      state.theme === 'nezha' ? 'rgba(251,146,60,0.75)' : 'rgba(250,204,21,0.65)'
    );
    if (state.theme === 'kungfupanda' || state.theme === 'nezha') {
      playSound('tap', comboCount, state.theme);
    } else {
      playTone(520, 0.1, 'sine', 0.1);
    }
  } else {
    spawnCheckinStageParticles(
      baseEmojis,
      5,
      state.theme === 'kungfupanda'
        ? 'rgba(74,222,128,0.55)'
        : state.theme === 'nezha'
          ? 'rgba(249,115,22,0.6)'
          : 'rgba(148,163,184,0.45)'
    );
    if (state.theme === 'kungfupanda' || state.theme === 'nezha') {
      playSound('tap', comboCount, state.theme);
    } else {
      playTone(440 + comboCount * 22, 0.08, 'sine', 0.08);
    }
  }
  setTimeout(() => {
    if (Date.now() - lastTapTime >= 1500 && pill) pill.classList.add('hidden');
  }, 1600);
}

async function cycleTheme(): Promise<void> {
  const next = GrowthThemes.getNextTheme(state.theme);
  state.theme = next.id;
  await saveState();
  if (state.theme === 'kungfupanda' || state.theme === 'nezha') {
    playSound('coin', 1, state.theme);
  } else {
    playTone(660, 0.14, 'triangle', 0.12);
  }
  renderAll();
}

async function toggleLanguage(): Promise<void> {
  state.lang = state.lang === 'zh' ? 'de' : 'zh';
  await saveState();
  renderAll();
}

function toggleHallOfFame(): void {
  const content = byId('hall-content');
  const chev = byId('hall-chevron');
  if (!content || !chev) return;
  content.classList.toggle('hidden');
  chev.style.transform = content.classList.contains('hidden') ? 'rotate(0deg)' : 'rotate(180deg)';
}

function openGalleryModal(): void {
  const theme = getThemeObj();
  const isDe = state.lang === 'de';
  const unit = escapeHtml(t(theme.currencyUnit));
  setText('gallery-modal-title', `📖 ${t(theme.appTitle)}`);
  setText('gallery-modal-sub', isDe ? '9 Stufen · HD-Vektorgrafiken' : '9 个成长阶段高清矢量形态');
  const listEl = byId('gallery-list');
  if (listEl) {
    listEl.innerHTML = theme.stages
      .map((st, idx) => {
        const reqXp =
          (state.stageThresholds || DEFAULT_STAGE_THRESHOLDS)[idx] ?? DEFAULT_STAGE_THRESHOLDS[idx];
        const unlocked = state.xp >= reqXp;
        const svgHtml =
          typeof theme.renderStageSvg === 'function'
            ? theme.renderStageSvg(st.stage, `gal_${st.stage}`)
            : `<span class="text-3xl">${escapeHtml(theme.emblem)}</span>`;
        return `
          <div class="rounded-2xl p-3 border ${
            unlocked
              ? 'bg-amber-500/10 border-amber-400/40'
              : 'bg-slate-950/60 border-white/10 opacity-75'
          } flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0 flex-1">
              <div class="w-16 h-16 rounded-2xl bg-slate-950/70 border border-white/10 p-1 shrink-0 flex items-center justify-center">${svgHtml}</div>
              <div class="min-w-0">
                <div class="text-xs font-extrabold text-amber-300">${
                  isDe ? `Stufe ${st.stage}` : `阶段 ${st.stage}`
                } · ${escapeHtml(isDe ? st.de : st.zh)}</div>
                <div class="text-[11px] text-slate-300 mt-0.5">${escapeHtml(
                  isDe ? st.descDe : st.descZh
                )}</div>
                <div class="text-[10px] text-emerald-300 mt-1">${unit} ×${st.mult} · 🎁 +${st.chest}</div>
              </div>
            </div>
            <span class="px-2.5 py-1 rounded-full text-xs font-black shrink-0 ${
              unlocked ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-slate-400'
            }">${unlocked ? '✅' : '🔒'} ${reqXp} XP</span>
          </div>
        `;
      })
      .join('');
  }
  byId('gallery-modal')?.classList.remove('hidden');
}

function closeGalleryModal(): void {
  byId('gallery-modal')?.classList.add('hidden');
}

function openWheelModal(): void {
  if ((state.resonanceEggs || 0) < 7) return;
  const isDe = state.lang === 'de';
  setText('wheel-modal-title', isDe ? '🎡 7-Sterne Glücksrad' : '🎡 七星幸运大转盘');
  setText(
    'wheel-modal-sub',
    isDe ? 'Drehe das Rad für Bonus-Belohnungen!' : '集齐 7 颗共鸣星徽，抽取额外奖励！'
  );
  setText('btn-spin-wheel', isDe ? '🎯 Jetzt drehen' : '🎯 立即转动大转盘');
  byId('wheel-modal')?.classList.remove('hidden');
  drawWheelCanvas(currentWheelAngle);
}

function closeWheelModal(): void {
  if (isWheelSpinning) return;
  byId('wheel-modal')?.classList.add('hidden');
}

function drawWheelCanvas(angleRad: number): void {
  const canvas = byId<HTMLCanvasElement>('wheel-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const cx = 120;
  const cy = 120;
  const r = 114;
  const slice = (Math.PI * 2) / WHEEL_PRIZES.length;
  const unit = t(getThemeObj().currencyUnit);

  ctx.clearRect(0, 0, 240, 240);
  WHEEL_PRIZES.forEach((p, i) => {
    const start = angleRad + i * slice - Math.PI / 2;
    const end = start + slice;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, start, end);
    ctx.closePath();
    ctx.fillStyle = p.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(start + slice / 2);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${p.label} ${unit}`, r - 14, 5);
    ctx.restore();
  });
}

function spinLuckyWheel(): void {
  if (isWheelSpinning || (state.resonanceEggs || 0) < 7) return;
  isWheelSpinning = true;
  const winIdx = Math.floor(Math.random() * WHEEL_PRIZES.length);
  const slice = (Math.PI * 2) / WHEEL_PRIZES.length;
  const targetAngle = Math.PI * 2 * 5 - (winIdx * slice + slice / 2);
  const startAngle = currentWheelAngle % (Math.PI * 2);
  const startTime = performance.now();
  const duration = 2800;

  function animateSpin(now: number): void {
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / duration);
    const ease = 1 - Math.pow(1 - progress, 3);
    currentWheelAngle = startAngle + (targetAngle - startAngle) * ease;
    drawWheelCanvas(currentWheelAngle);
    if (progress < 1) {
      requestAnimationFrame(animateSpin);
    } else {
      isWheelSpinning = false;
      const prize = WHEEL_PRIZES[winIdx];
      const unit = t(getThemeObj().currencyUnit);
      state.balance += prize.val;
      state.resonanceEggs = 0;
      void saveState();
      playCelebrateSound();
      showToast(
        state.lang === 'de'
          ? `🎉 Gewonnen: +${prize.val} ${unit}!`
          : `🎉 幸运大奖：获得 +${prize.val} ${unit}！`,
        'success'
      );
      setTimeout(() => {
        closeWheelModal();
        renderAll();
      }, 900);
    }
  }
  requestAnimationFrame(animateSpin);
}

function openLegendaryBoxModal(): void {
  const isDe = state.lang === 'de';
  setText('box-modal-title', isDe ? 'Stufe 9 · Legendäre Truhe' : '第 9 阶传奇幸运宝盒');
  setText(
    'box-modal-desc',
    isDe
      ? 'Du hast die höchste Stufe erreicht! Öffne die Truhe für eine große Belohnung und verewige deinen Gefährten.'
      : '恭喜达成终极完全体！开启宝盒赢取大额奖励，并将当前伙伴载入荣誉殿堂！'
  );
  setText('box-close-btn', isDe ? 'Schließen' : '稍后');
  setText('btn-claim-legendary', isDe ? '✨ Truhe öffnen' : '✨ 立即开启宝盒');
  byId('box-reward-result')?.classList.add('hidden');
  byId('btn-claim-legendary')?.classList.remove('hidden');
  byId('legendary-box-modal')?.classList.remove('hidden');
}

function closeLegendaryBoxModal(): void {
  byId('legendary-box-modal')?.classList.add('hidden');
}

async function claimLegendaryBox(): Promise<void> {
  const theme = getThemeObj();
  const unit = t(theme.currencyUnit);
  const rewardAmt = 80 + Math.floor(Math.random() * 71);
  const info = getStageInfoByXp(state.xp);

  state.balance += rewardAmt;
  if (!Array.isArray(state.hallOfFame)) state.hallOfFame = [];
  state.hallOfFame.unshift({
    zh: info.stageData.zh,
    de: info.stageData.de,
    date: new Date().toLocaleDateString(),
  });
  state.xp = 0;
  await saveState();
  playCelebrateSound();

  const resEl = byId('box-reward-result');
  if (resEl) {
    resEl.textContent = `🎉 +${rewardAmt} ${unit}！`;
    resEl.classList.remove('hidden');
  }
  byId('btn-claim-legendary')?.classList.add('hidden');
  renderAll();
}

function bindEvents(): void {
  byId('btn-cycle-theme')?.addEventListener('click', () => void cycleTheme());
  byId('btn-toggle-lang')?.addEventListener('click', () => void toggleLanguage());
  byId('btn-toggle-sound')?.addEventListener('click', toggleSound);
  byId('btn-open-gallery')?.addEventListener('click', openGalleryModal);
  byId('stage-canvas-wrapper')?.addEventListener('click', handleStageTap);
  byId('btn-legendary-box')?.addEventListener('click', openLegendaryBoxModal);
  byId('btn-open-wheel')?.addEventListener('click', openWheelModal);
  byId('btn-toggle-hall')?.addEventListener('click', toggleHallOfFame);

  byId('tab-btn-tasks')?.addEventListener('click', () => switchTab('tasks'));
  byId('tab-btn-rewards')?.addEventListener('click', () => switchTab('rewards'));
  byId('tab-btn-relics')?.addEventListener('click', () => switchTab('relics'));
  byId('tab-btn-penalties')?.addEventListener('click', () => switchTab('penalties'));

  byId('btn-close-gallery')?.addEventListener('click', closeGalleryModal);
  byId('gallery-modal')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeGalleryModal();
  });

  byId('btn-close-detail-top')?.addEventListener('click', closeDetailModal);
  byId('detail-close-btn')?.addEventListener('click', closeDetailModal);
  byId('detail-card-modal')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeDetailModal();
  });

  byId('btn-close-wheel')?.addEventListener('click', closeWheelModal);
  byId('btn-spin-wheel')?.addEventListener('click', spinLuckyWheel);

  byId('box-close-btn')?.addEventListener('click', closeLegendaryBoxModal);
  byId('btn-claim-legendary')?.addEventListener('click', () => void claimLegendaryBox());

  byId('btn-jump-tasks')?.addEventListener('click', scrollToTasksPanel);
  byId('btn-dismiss-handoff')?.addEventListener('click', () => {
    byId('subject-handoff-banner')?.classList.add('hidden');
  });

  // Event delegation for dynamically rendered lists
  byId('tasks-list')?.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const withdrawBtn = target.closest<HTMLElement>('[data-action="withdraw-task"]');
    if (withdrawBtn?.dataset.reqId) {
      e.stopPropagation();
      void withdrawPendingTask(withdrawBtn.dataset.reqId);
      return;
    }
    const actionBtn = target.closest<HTMLElement>('[data-action="submit-task"]');
    if (actionBtn?.dataset.id) {
      e.stopPropagation();
      void submitTaskRequest(actionBtn.dataset.id);
      return;
    }
    if (target.closest('[data-stop-detail]')) return;
    const card = target.closest<HTMLElement>('[data-detail-kind="task"]');
    if (card?.dataset.id) {
      openItemDetailModal('task', card.dataset.id);
    }
  });

  byId('rewards-list')?.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const actionBtn = target.closest<HTMLElement>('[data-action="submit-reward"]');
    if (actionBtn?.dataset.id) {
      e.stopPropagation();
      void submitRewardRequest(actionBtn.dataset.id);
      return;
    }
    if (target.closest('[data-stop-detail]')) return;
    const card = target.closest<HTMLElement>('[data-detail-kind="reward"]');
    if (card?.dataset.id) {
      openItemDetailModal('reward', card.dataset.id);
    }
  });

  byId('relics-list')?.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const actionBtn = target.closest<HTMLElement>('[data-action="activate-relic"]');
    if (actionBtn?.dataset.id) {
      void activateRelicWithXp(actionBtn.dataset.id);
    }
  });

  byId('penalties-list')?.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const actionBtn = target.closest<HTMLElement>('[data-action="apply-penalty"]');
    if (actionBtn?.dataset.id) {
      e.stopPropagation();
      void applyPenalty(actionBtn.dataset.id);
      return;
    }
    if (target.closest('[data-stop-detail]')) return;
    const card = target.closest<HTMLElement>('[data-detail-kind="penalty"]');
    if (card?.dataset.id) {
      openItemDetailModal('penalty', card.dataset.id);
    }
  });
}

// Expose actions on window for compatibility
Object.assign(window, {
  cycleTheme,
  toggleLanguage,
  toggleSound,
  openGalleryModal,
  closeGalleryModal,
  handleStageTap,
  openLegendaryBoxModal,
  closeLegendaryBoxModal,
  claimLegendaryBox,
  openWheelModal,
  closeWheelModal,
  spinLuckyWheel,
  toggleHallOfFame,
  switchTab,
  submitTaskRequest,
  submitRewardRequest,
  activateRelicWithXp,
  applyPenalty,
  openItemDetailModal,
  closeDetailModal,
});

async function init(): Promise<void> {
  GrowthCore.captureUrlCredentials();
  bindEvents();

  const creds = GrowthCore.getCredentials();
  const guardRoom = localStorage.getItem(ACTIVE_ROOM_GUARD_KEY);
  if (creds && creds.room && creds.token && guardRoom !== creds.room) {
    localStorage.removeItem(MAIN_STATE_KEY);
    localStorage.setItem(ACTIVE_ROOM_GUARD_KEY, creds.room);
    try {
      const res = await fetch(
        `/api/sync?room=${encodeURIComponent(creds.room)}&t=${Date.now()}`,
        {
          headers: { Authorization: `Bearer ${creds.token}` },
        }
      );
      if (res.ok) {
        const directRemote = (await res.json()) as MainState | null;
        if (directRemote && typeof directRemote === 'object') {
          state = { ...state, ...directRemote };
          localStorage.setItem(MAIN_STATE_KEY, JSON.stringify(state));
          renderAll();
          applySubjectHandoffBanner();
          return;
        }
      }
    } catch {
      // fall through to pullMainState
    }
  }

  const remote = await GrowthCore.pullMainState();
  if (remote) state = { ...state, ...remote };
  renderAll();
  applySubjectHandoffBanner();
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', () => void init());
} else {
  void init();
}
