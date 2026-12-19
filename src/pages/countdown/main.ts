import '@styles/app.css';
import {
  GrowthCore,
  GrowthThemes,
  escapeHtml,
  isSoundEnabled,
  registerServiceWorker,
  resolveCountdownTarget,
  setSoundEnabled,
  showToast,
  type CountdownItem,
  type CountdownModuleState,
  type LangCode,
  type MainState,
} from '@core/index';

registerServiceWorker();

type RepeatType = NonNullable<CountdownItem['repeat']>;
type LayoutMode = 'stacked' | 'grid';

interface EmojiCategory {
  id: string;
  icon: string;
  label: string;
}

interface EmojiEntry {
  e: string;
  cat: string;
  k: string;
}

interface PresetIdea {
  icon: string;
  zh: string;
  de: string;
  daysAhead: number;
  hour: number;
  repeat: RepeatType;
  doneZh: string;
  doneDe: string;
}

interface CountdownAppState {
  theme: string;
  lang: LangCode;
  layout: LayoutMode;
  items: CountdownItem[];
}

const EMOJI_CATEGORIES: EmojiCategory[] = [
  { id: 'all', icon: '✨', label: '全部' },
  { id: 'sport', icon: '⚽', label: '运动' },
  { id: 'party', icon: '🎉', label: '节日' },
  { id: 'study', icon: '📚', label: '学习' },
  { id: 'travel', icon: '🚀', label: '出行' },
  { id: 'food', icon: '🍔', label: '美食' },
  { id: 'magic', icon: '🦄', label: '奇幻' },
];

const EMOJI_BANK: EmojiEntry[] = [
  { e: '⚽', cat: 'sport', k: '足球 fussball soccer ball sport spiel match' },
  { e: '🏀', cat: 'sport', k: '篮球 basketball sport' },
  { e: '🏈', cat: 'sport', k: '橄榄球 football rugby' },
  { e: '⚾', cat: 'sport', k: '棒球 baseball' },
  { e: '🎾', cat: 'sport', k: '网球 tennis' },
  { e: '🏐', cat: 'sport', k: '排球 volleyball' },
  { e: '🏓', cat: 'sport', k: '乒乓球 tischtennis pingpong' },
  { e: '🏸', cat: 'sport', k: '羽毛球 badminton' },
  { e: '🏊', cat: 'sport', k: '游泳 schwimmen swim' },
  { e: '🚴', cat: 'sport', k: '骑车 fahrrad rad bike' },
  { e: '⛷️', cat: 'sport', k: '滑雪 ski winter' },
  { e: '🏆', cat: 'sport', k: '奖杯冠军 pokal sieger champion trophy' },
  { e: '🥇', cat: 'sport', k: '金牌冠军 gold medaille' },
  { e: '👟', cat: 'sport', k: '球鞋跑步 laufen schuh' },
  { e: '🎉', cat: 'party', k: '庆祝派对 party feiern konfetti' },
  { e: '🎂', cat: 'party', k: '生日蛋糕 geburtstag torte kuchen' },
  { e: '🎄', cat: 'party', k: '圣诞节 weihnachten baum christmas' },
  { e: '🎁', cat: 'party', k: '礼物 geschenk paket' },
  { e: '🎃', cat: 'party', k: '万圣节 halloween kürbis' },
  { e: '🐰', cat: 'party', k: '复活节 ostern hase' },
  { e: '🎆', cat: 'party', k: '烟花新年 silvester feuerwerk neujahr' },
  { e: '🎈', cat: 'party', k: '气球 luftballon' },
  { e: '🎡', cat: 'party', k: '游乐场 freizeitpark riesenrad' },
  { e: '🎪', cat: 'party', k: '马戏团嘉年华 zirkus' },
  { e: '🎮', cat: 'party', k: '游戏机 spielen konsole ps' },
  { e: '🎬', cat: 'party', k: '电影 kino film' },
  { e: '📚', cat: 'study', k: '读书学习 buch lesen schule' },
  { e: '✍️', cat: 'study', k: '听写写作 diktat schreiben' },
  { e: '🏫', cat: 'study', k: '学校开学 schule schulbeginn' },
  { e: '🎒', cat: 'study', k: '书包 schulranzen' },
  { e: '🎹', cat: 'study', k: '钢琴音乐 klavier musik' },
  { e: '🎻', cat: 'study', k: '小提琴 geige musik' },
  { e: '🎨', cat: 'study', k: '画画艺术 malen kunst' },
  { e: '📐', cat: 'study', k: '数学考试 mathe prüfung test' },
  { e: '🌍', cat: 'study', k: '地理世界 erde welt' },
  { e: '🔬', cat: 'study', k: '科学实验 wissenschaft' },
  { e: '💿', cat: 'study', k: '光盘音乐 dvd cd' },
  { e: '🏮', cat: 'study', k: '中文课灯笼 chinesisch huade' },
  { e: '✈️', cat: 'travel', k: '飞机旅行假期 flugzeug urlaub ferien reise' },
  { e: '🚀', cat: 'travel', k: '火箭太空 rakete weltraum apollo' },
  { e: '🚄', cat: 'travel', k: '火车高铁 zug bahn' },
  { e: '🚗', cat: 'travel', k: '汽车自驾 auto fahrt' },
  { e: '🚢', cat: 'travel', k: '轮船游轮 schiff kreuzfahrt' },
  { e: '🏖️', cat: 'travel', k: '海滩暑假 strand sommer meer' },
  { e: '🏕️', cat: 'travel', k: '露营帐篷 campen zelt' },
  { e: '🏔️', cat: 'travel', k: '爬山雪山 berge wandern' },
  { e: '🦁', cat: 'travel', k: '动物园狮子 zoo löwe' },
  { e: '🦕', cat: 'travel', k: '恐龙博物馆 dinosaurier museum' },
  { e: '🍔', cat: 'food', k: '汉堡快餐 burger essen' },
  { e: '🍕', cat: 'food', k: '披萨 pizza' },
  { e: '🍦', cat: 'food', k: '冰淇淋 eis' },
  { e: '🍫', cat: 'food', k: '巧克力 schokolade' },
  { e: '🍓', cat: 'food', k: '草莓水果 erdbeere obst' },
  { e: '🐶', cat: 'food', k: '小狗 hund welpe' },
  { e: '🐱', cat: 'food', k: '小猫 katze' },
  { e: '🐼', cat: 'food', k: '熊猫 panda' },
  { e: '🐉', cat: 'magic', k: '飞龙驯龙 drache dragon' },
  { e: '🦄', cat: 'magic', k: '独角兽 einhorn unicorn' },
  { e: '🪄', cat: 'magic', k: '魔法棒霍格沃茨 zauberstab hogwarts magie' },
  { e: '⚡', cat: 'magic', k: '闪电哈利波特 blitz harry' },
  { e: '👑', cat: 'magic', k: '皇冠公主王子 krone könig prinzessin' },
  { e: '🌈', cat: 'magic', k: '彩虹 regenbogen' },
  { e: '⭐', cat: 'magic', k: '星星 stern' },
  { e: '💎', cat: 'magic', k: '宝石水晶 kristall diamant' },
];

const PRESET_IDEAS: PresetIdea[] = [
  {
    icon: '🎄',
    zh: '圣诞节拆礼物',
    de: 'Weihnachten',
    daysAhead: 12,
    hour: 18,
    repeat: 'yearly',
    doneZh: 'COMPLETED · 🎄 圣诞快乐！',
    doneDe: 'COMPLETED · 🎄 Frohe Weihnachten!',
  },
  {
    icon: '✈️',
    zh: '快乐假期出发日',
    de: 'Ferienstart',
    daysAhead: 20,
    hour: 9,
    repeat: 'none',
    doneZh: 'COMPLETED · ✈️ 假期正式开始啦！',
    doneDe: 'COMPLETED · ✈️ Endlich Ferien!',
  },
  {
    icon: '⚽',
    zh: '周末足球冠军赛',
    de: 'Fußball-Match',
    daysAhead: 3,
    hour: 10,
    repeat: 'weekly',
    doneZh: 'COMPLETED · ⚽ 比赛哨声吹响！',
    doneDe: 'COMPLETED · ⚽ Anpfiff zum Spiel!',
  },
  {
    icon: '🎂',
    zh: '我的生日派对',
    de: 'Mein Geburtstag',
    daysAhead: 30,
    hour: 15,
    repeat: 'yearly',
    doneZh: 'COMPLETED · 🎂 生日快乐！',
    doneDe: 'COMPLETED · 🎂 Alles Gute!',
  },
];

const appState: CountdownAppState = {
  theme: 'dragon',
  lang: 'zh',
  layout: 'stacked',
  items: [],
};

let editingId: string | null = null;
let selectedEmoji = '🏆';
let activeEmojiCat = 'all';
let audioCtx: AudioContext | null = null;
const celebratedIds = new Set<string>();

function byId<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

function setText(id: string, text: string): void {
  const el = byId(id);
  if (el) el.textContent = text;
}

function buildLocalTimestamp(dateStr: string, timeStr: string): number {
  const [y, m, d] = String(dateStr || '')
    .split('-')
    .map(Number);
  const [hh, mm] = String(timeStr || '00:00')
    .split(':')
    .map(Number);
  if (!y || !m || !d) return NaN;
  return new Date(y, m - 1, d, Number.isNaN(hh) ? 0 : hh, Number.isNaN(mm) ? 0 : mm, 0, 0).getTime();
}

function playCelebrationSound(kind: 'create' | 'complete' = 'create'): void {
  if (!isSoundEnabled()) return;
  try {
    if (!audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    const now = audioCtx.currentTime;
    const notes =
      kind === 'complete' ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [587.33, 739.99, 880.0];

    notes.forEach((freq, i) => {
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.14, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.34);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.35);
    });
  } catch {
    // AudioContext may be blocked before gesture
  }
}

function launchConfettiBurst(
  originX = window.innerWidth / 2,
  originY = window.innerHeight * 0.42,
  count = 34
): void {
  const shapes = ['🎉', '✨', '🎊', '⭐', '🌟', '💫', '🎈'];
  const colors = ['#fbbf24', '#34d399', '#38bdf8', '#f472b6', '#a78bfa', '#fb7185'];
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'confetti-piece';
    if (i % 3 === 0) {
      el.textContent = shapes[i % shapes.length];
      el.style.fontSize = `${14 + Math.random() * 10}px`;
    } else {
      el.style.width = `${7 + Math.random() * 6}px`;
      el.style.height = `${10 + Math.random() * 7}px`;
      el.style.borderRadius = '2px';
      el.style.backgroundColor = colors[i % colors.length];
    }
    el.style.left = `${originX}px`;
    el.style.top = `${originY}px`;
    const angle = (Math.PI * 2 * i) / count + (Math.random() * 0.5 - 0.25);
    const velocity = 90 + Math.random() * 180;
    el.style.setProperty('--tx', `${Math.cos(angle) * velocity}px`);
    el.style.setProperty('--ty', `${Math.sin(angle) * velocity + 80}px`);
    el.style.setProperty('--rot', `${Math.round(Math.random() * 720 - 360)}deg`);
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1400);
  }
}

function handleToggleSound(): void {
  const next = !isSoundEnabled();
  setSoundEnabled(next);
  setText('sound-icon', next ? '🔊' : '🔇');
  if (next) playCelebrationSound('create');
}

function getDefaultItems(): CountdownItem[] {
  const now = Date.now();
  const christmas = new Date(new Date().getFullYear(), 11, 24, 18, 0, 0, 0);
  if (christmas.getTime() < now) christmas.setFullYear(christmas.getFullYear() + 1);

  const weekend = new Date(now + 2 * 86400000);
  weekend.setHours(10, 0, 0, 0);

  return [
    {
      id: 'cd_default_1',
      icon: '🏮',
      title: 'Huade Chinesische Unterrichten / 华德中文课',
      targetTs: weekend.getTime(),
      createdAt: now - 2 * 86400000,
      repeat: 'weekly',
      allDay: false,
      doneMsg: 'COMPLETED · 🏮 上课时间到啦！',
    },
    {
      id: 'cd_default_2',
      icon: '🎄',
      title: 'Weihnachten / 圣诞节平安夜',
      targetTs: christmas.getTime(),
      createdAt: now - 5 * 86400000,
      repeat: 'yearly',
      allDay: false,
      doneMsg: 'COMPLETED · 🎄 Frohe Weihnachten!',
    },
  ];
}

async function persistCountdowns(): Promise<void> {
  const payload: CountdownModuleState & Record<string, unknown> = {
    layout: appState.layout,
    items: appState.items,
    updatedAt: Date.now(),
  };
  await GrowthCore.saveModuleData('countdown', payload);
}

function getSortedScheduleItems(nowTs = Date.now()): CountdownItem[] {
  return [...(appState.items || [])].sort((a, b) => {
    const ta = resolveCountdownTarget(a, nowTs);
    const tb = resolveCountdownTarget(b, nowTs);
    const doneA = ta <= nowTs;
    const doneB = tb <= nowTs;
    if (doneA !== doneB) return doneA ? 1 : -1;
    if (!doneA && !doneB) return ta - tb;
    return tb - ta;
  });
}

function formatCountdownParts(diffMs: number): {
  done: boolean;
  days: number;
  hours: number;
  mins: number;
  secs: number;
} {
  if (diffMs <= 0) return { done: true, days: 0, hours: 0, mins: 0, secs: 0 };
  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return { done: false, days, hours, mins, secs };
}

function applyThemeAndI18n(): void {
  const theme = GrowthThemes.get(appState.theme);
  const de = appState.lang === 'de';
  document.body.className = `${theme.bodyClass || ''} accompanying-shell pb-16 overflow-x-hidden`;

  setText('ui-back-home', de ? 'Start' : '看板');
  setText('header-emblem', theme.emblem || '⏳');
  setText('ui-page-title', de ? 'Countdown!' : '愿望与重要日倒计时');
  setText(
    'ui-page-sub',
    de
      ? 'Automatisch nach Priorität sortiert · Top 5 auf Startseite'
      : '按到期优先级自动排序 · 主页自动显示最近 Top 5'
  );
  setText('ui-add-btn', de ? 'New Countdown' : '新建倒计时');
  setText('ui-layout-stacked', de ? 'Liste' : '堆叠视图');
  setText('ui-layout-grid', de ? 'Raster' : '网格视图');
  setText('ui-lang-btn', de ? '中文' : 'DE');
  setText('sound-icon', isSoundEnabled() ? '🔊' : '🔇');
  setText('ui-presets-title', de ? '✨ Schnell-Vorlagen' : '✨ 一键快速创建常见期待日');

  const tzName = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local';
  setText('ui-sync-hint', de ? `● Zeitzone: ${tzName}` : `● 本地时区 (${tzName})`);

  const nextTheme = GrowthThemes.getNextTheme(appState.theme);
  setText('theme-switch-icon', nextTheme.emblem);
  setText('theme-switch-label', de ? nextTheme.appTitle.de : nextTheme.appTitle.zh);

  const btnStacked = byId('btn-layout-stacked');
  if (btnStacked) {
    btnStacked.className =
      appState.layout === 'stacked'
        ? 'px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-amber-500 text-slate-950 transition'
        : 'px-2.5 py-1 rounded-lg text-[11px] font-bold text-slate-300 hover:text-white transition';
  }
  const btnGrid = byId('btn-layout-grid');
  if (btnGrid) {
    btnGrid.className =
      appState.layout === 'grid'
        ? 'px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-amber-500 text-slate-950 transition'
        : 'px-2.5 py-1 rounded-lg text-[11px] font-bold text-slate-300 hover:text-white transition';
  }

  const presetsBox = byId('preset-chips');
  if (presetsBox) {
    presetsBox.innerHTML = PRESET_IDEAS.map(
      (p, idx) => `
        <button type="button" data-preset-idx="${idx}" class="pill-surface hover:border-amber-400/60 active:scale-95 transition px-3 py-1.5 rounded-xl text-xs font-bold text-slate-200 flex items-center gap-1.5">
          <span>${p.icon}</span>
          <span>${escapeHtml(de ? p.de : p.zh)}</span>
        </button>
      `
    ).join('');
  }

  setText('ui-lbl-name', de ? 'Event Name & Symbol' : '事件图标与名称');
  const titleInput = byId<HTMLInputElement>('inp-title');
  if (titleInput) titleInput.placeholder = de ? 'Event Name...' : '例如：Huade 中文课 / 暑假大旅行';
  setText('ui-lbl-date', de ? 'Datum & Uhrzeit (Lokal)' : '目标日期与时间（本地时区）');
  setText('ui-lbl-allday', de ? 'Ganztägig (00:00)' : 'All-day / 全天 (00:00)');
  setText('ui-lbl-repeat', de ? 'Wiederholung' : '循环周期');
  setText('opt-rep-none', de ? 'Einmalig' : '不循环（单次事件）');
  setText('opt-rep-daily', de ? 'Täglich' : '每天循环 (Täglich)');
  setText('opt-rep-weekly', de ? 'Wöchentlich' : '每周循环 (Wöchentlich)');
  setText('opt-rep-monthly', de ? 'Monatlich' : '每月循环 (Monatlich)');
  setText('opt-rep-yearly', de ? 'Jährlich' : '每年循环 (Jährlich)');
  setText('ui-auto-top5-hint', de ? 'Auto-Top-5 auf Startseite' : '临近自动上榜 Top 5');
  setText('ui-lbl-done-msg', de ? 'Completion Text (optional)' : '到期庆祝提示语（可选）');
  setText('ui-btn-cancel', de ? 'Abbrechen' : '取消');
  setText('ui-btn-save', de ? 'Speichern' : '保存倒计时');
}

function renderCountdownCards(): void {
  const container = byId('countdown-list');
  if (!container) return;

  const de = appState.lang === 'de';
  const now = Date.now();
  const sortedItems = getSortedScheduleItems(now);

  container.className =
    appState.layout === 'grid' ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'grid grid-cols-1 gap-3';

  if (sortedItems.length === 0) {
    container.innerHTML = `
      <div class="glass-card rounded-3xl p-8 text-center space-y-2 col-span-full">
        <div class="text-4xl">⏳</div>
        <div class="font-bold text-sm text-white">${de ? 'Noch keine Countdowns vorhanden' : '还没有添加倒计时哦'}</div>
        <div class="text-xs text-slate-400">${de ? 'Tippe oben auf „+ New Countdown“!' : '点击右上角「＋ 新建倒计时」添加你最期待的日子吧！'}</div>
      </div>
    `;
    return;
  }

  const repeatLabels: Record<RepeatType, string> = {
    none: de ? 'Einmalig' : '单次',
    daily: de ? 'Täglich' : '每天',
    weekly: de ? 'Wöchentlich' : '每周',
    monthly: de ? 'Monatlich' : '每月',
    yearly: de ? 'Jährlich' : '每年',
  };

  container.innerHTML = sortedItems
    .map((item, idx) => {
      const effTarget = resolveCountdownTarget(item, now);
      const diff = effTarget - now;
      const parts = formatCountdownParts(diff);
      const isUrgent = !parts.done && diff <= 24 * 3600 * 1000;
      const inTop5 = idx < 5;

      if (parts.done && !celebratedIds.has(item.id)) {
        celebratedIds.add(item.id);
        setTimeout(() => {
          launchConfettiBurst(window.innerWidth / 2, window.innerHeight * 0.35, 36);
          playCelebrationSound('complete');
        }, 150);
      }

      const startTs = Number(item.createdAt) || effTarget - 7 * 86400000;
      const totalSpan = Math.max(60000, effTarget - startTs);
      const elapsed = Math.max(0, Math.min(totalSpan, now - startTs));
      const pct = parts.done ? 100 : Math.min(99, Math.max(4, Math.round((elapsed / totalSpan) * 100)));

      const dtObj = new Date(effTarget);
      const datePart = dtObj.toLocaleDateString(de ? 'de-DE' : 'zh-CN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
      const timePart = `${String(dtObj.getHours()).padStart(2, '0')}:${String(dtObj.getMinutes()).padStart(2, '0')}`;
      const dateStr = item.allDay ? `${datePart} (00:00)` : `${datePart} ${timePart}`;

      const safeId = escapeHtml(item.id);
      const repKey: RepeatType = item.repeat || 'none';

      const timerBody = parts.done
        ? `<div data-action="celebrate" class="completed-banner bg-gradient-to-br from-emerald-900/85 to-emerald-700/65 border-2 border-emerald-500 cursor-pointer rounded-2xl py-3.5 px-4 text-center transition active:scale-95">
            <div class="font-black text-base sm:text-lg tracking-wider text-emerald-300 uppercase">
              ${escapeHtml(item.doneMsg || 'COMPLETED')}
            </div>
            <div class="text-[11px] text-emerald-100/80 mt-0.5">${de ? 'Tippen für Konfetti 🎉' : '点击再放一次庆祝礼花 🎉'}</div>
          </div>`
        : `<div class="grid grid-cols-4 gap-1.5 text-center" data-cd-id="${safeId}" data-target="${effTarget}">
            <div class="digit-tile rounded-xl py-2.5 px-1">
              <div class="cd-days text-xl sm:text-2xl font-black text-sky-400 font-mono leading-none">${parts.days}</div>
              <div class="text-[10px] font-bold text-slate-400 mt-1 uppercase">${de ? 'DAYS' : '天'}</div>
            </div>
            <div class="digit-tile rounded-xl py-2.5 px-1">
              <div class="cd-hours text-xl sm:text-2xl font-black text-sky-400 font-mono leading-none">${String(parts.hours).padStart(2, '0')}</div>
              <div class="text-[10px] font-bold text-slate-400 mt-1 uppercase">${de ? 'HOURS' : '时'}</div>
            </div>
            <div class="digit-tile rounded-xl py-2.5 px-1">
              <div class="cd-mins text-xl sm:text-2xl font-black text-sky-400 font-mono leading-none">${String(parts.mins).padStart(2, '0')}</div>
              <div class="text-[10px] font-bold text-slate-400 mt-1 uppercase">${de ? 'MIN' : '分'}</div>
            </div>
            <div class="digit-tile rounded-xl py-2.5 px-1">
              <div class="cd-secs text-xl sm:text-2xl font-black text-amber-300 font-mono leading-none">${String(parts.secs).padStart(2, '0')}</div>
              <div class="text-[10px] font-bold text-slate-400 mt-1 uppercase">${de ? 'SEC' : '秒'}</div>
            </div>
          </div>`;

      return `
        <div class="glass-card rounded-3xl p-4 flex flex-col justify-between gap-3 border-l-4 ${parts.done ? 'border-l-emerald-400' : isUrgent ? 'border-l-amber-400' : 'border-l-sky-400'}">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="text-2xl shrink-0">${escapeHtml(item.icon || '⏳')}</span>
              <div class="min-w-0">
                <h3 class="font-extrabold text-sm sm:text-base text-white truncate">${escapeHtml(item.title)}</h3>
                <div class="flex items-center gap-1.5 flex-wrap text-[11px] text-slate-300 mt-0.5">
                  <span>📅 ${escapeHtml(dateStr)}</span>
                  <span class="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-bold">${repeatLabels[repKey]}</span>
                  ${inTop5 ? `<span class="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[10px] font-bold">Top ${idx + 1}</span>` : ''}
                  ${isUrgent ? `<span class="px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-300 text-[10px] font-extrabold animate-pulse">🔥 ${de ? '<24 Std' : '即将到来'}</span>` : ''}
                </div>
              </div>
            </div>

            <div class="flex items-center gap-1 shrink-0">
              <button type="button" data-action="edit" data-id="${safeId}" class="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/15 text-sky-300 text-xs flex items-center justify-center">✏️</button>
              <button type="button" data-action="delete" data-id="${safeId}" class="w-7 h-7 rounded-lg bg-white/5 hover:bg-rose-500/25 text-rose-300 text-xs flex items-center justify-center">🗑️</button>
            </div>
          </div>

          ${timerBody}

          <div class="w-full h-1.5 rounded-full bg-slate-950/90 overflow-hidden">
            <div class="h-full rounded-full ${parts.done ? 'bg-emerald-400' : 'bg-gradient-to-r from-sky-400 via-amber-400 to-rose-500'} transition-all duration-500" style="width: ${pct}%"></div>
          </div>
        </div>
      `;
    })
    .join('');
}

function tickLiveTimers(): void {
  const now = Date.now();
  let needFullRender = false;

  document.querySelectorAll<HTMLElement>('[data-cd-id]').forEach((el) => {
    const target = Number(el.getAttribute('data-target'));
    const diff = target - now;
    if (diff <= 0) {
      needFullRender = true;
      return;
    }
    const parts = formatCountdownParts(diff);
    const dEl = el.querySelector<HTMLElement>('.cd-days');
    const hEl = el.querySelector<HTMLElement>('.cd-hours');
    const mEl = el.querySelector<HTMLElement>('.cd-mins');
    const sEl = el.querySelector<HTMLElement>('.cd-secs');
    if (dEl) dEl.textContent = String(parts.days);
    if (hEl) hEl.textContent = String(parts.hours).padStart(2, '0');
    if (mEl) mEl.textContent = String(parts.mins).padStart(2, '0');
    if (sEl) sEl.textContent = String(parts.secs).padStart(2, '0');
  });

  if (needFullRender) renderCountdownCards();
}

function renderEmojiCategoryTabs(): void {
  const box = byId('emoji-category-tabs');
  if (!box) return;
  box.innerHTML = EMOJI_CATEGORIES.map(
    (c) => `
      <button type="button" data-emoji-cat="${c.id}" class="py-1.5 rounded-xl text-sm flex items-center justify-center transition ${activeEmojiCat === c.id ? 'bg-sky-500/30 border border-sky-400 text-white' : 'bg-slate-900 hover:bg-slate-800 text-slate-400'}" title="${c.label}">
        ${c.icon}
      </button>
    `
  ).join('');
}

function renderEmojiGrid(): void {
  const searchEl = byId<HTMLInputElement>('emoji-search-input');
  const kw = (searchEl?.value || '').trim().toLowerCase();
  const grid = byId('emoji-grid-box');
  if (!grid) return;

  const filtered = EMOJI_BANK.filter((item) => {
    const matchCat = activeEmojiCat === 'all' || item.cat === activeEmojiCat;
    const matchKw = !kw || item.k.includes(kw) || item.e === kw;
    return matchCat && matchKw;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="col-span-6 text-center text-xs text-slate-400 py-4">未找到匹配图标，可换个关键词试试</div>`;
    return;
  }

  grid.innerHTML = filtered
    .map(
      (item) => `
      <button type="button" data-emoji-pick="${item.e}" class="aspect-square rounded-xl ${selectedEmoji === item.e ? 'bg-amber-500/30 border border-amber-400' : 'bg-slate-900/90 hover:bg-slate-800'} text-xl flex items-center justify-center transition active:scale-90">
        ${item.e}
      </button>
    `
    )
    .join('');
}

function toggleEmojiPicker(forceState: boolean | null = null): void {
  const pop = byId('emoji-picker-popover');
  if (!pop) return;
  const show = forceState !== null ? forceState : pop.classList.contains('hidden');
  pop.classList.toggle('hidden', !show);
  if (show) {
    renderEmojiCategoryTabs();
    renderEmojiGrid();
    byId<HTMLInputElement>('emoji-search-input')?.focus();
  }
}

function selectEmojiCategory(catId: string): void {
  activeEmojiCat = catId;
  renderEmojiCategoryTabs();
  renderEmojiGrid();
}

function pickEmoji(emoji: string): void {
  selectedEmoji = emoji;
  setText('selected-emoji-display', emoji);
  toggleEmojiPicker(false);
}

function onAllDayToggle(): void {
  const allDayEl = byId<HTMLInputElement>('inp-allday');
  const timeInput = byId<HTMLInputElement>('inp-time');
  if (!allDayEl || !timeInput) return;
  const isAllDay = allDayEl.checked;
  if (isAllDay) timeInput.value = '00:00';
  timeInput.disabled = isAllDay;
  timeInput.classList.toggle('opacity-40', isAllDay);
}

function openEditorModal(id: string | null = null): void {
  editingId = id;
  const de = appState.lang === 'de';
  toggleEmojiPicker(false);

  const searchInput = byId<HTMLInputElement>('emoji-search-input');
  if (searchInput) searchInput.value = '';
  activeEmojiCat = 'all';

  const inpTitle = byId<HTMLInputElement>('inp-title');
  const inpDate = byId<HTMLInputElement>('inp-date');
  const inpTime = byId<HTMLInputElement>('inp-time');
  const inpAllDay = byId<HTMLInputElement>('inp-allday');
  const inpRepeat = byId<HTMLSelectElement>('inp-repeat');
  const inpDoneMsg = byId<HTMLInputElement>('inp-done-msg');

  if (id) {
    const item = appState.items.find((x) => x.id === id);
    if (!item) return;
    setText('ui-modal-title', de ? 'Edit Countdown' : '✏️ 编辑倒计时');
    selectedEmoji = item.icon || '⏳';
    setText('selected-emoji-display', selectedEmoji);
    if (inpTitle) inpTitle.value = item.title || '';
    const dt = new Date(resolveCountdownTarget(item));
    if (inpDate) {
      inpDate.value = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    }
    if (inpTime) {
      inpTime.value = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
    }
    if (inpAllDay) inpAllDay.checked = Boolean(item.allDay);
    if (inpRepeat) inpRepeat.value = item.repeat || 'none';
    if (inpDoneMsg) inpDoneMsg.value = item.doneMsg || '';
  } else {
    setText('ui-modal-title', de ? 'New Countdown' : '⏳ 新建倒计时');
    selectedEmoji = '🎉';
    setText('selected-emoji-display', selectedEmoji);
    if (inpTitle) inpTitle.value = '';
    const tomorrow = new Date(Date.now() + 86400000);
    if (inpDate) {
      inpDate.value = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
    }
    if (inpTime) inpTime.value = '09:00';
    if (inpAllDay) inpAllDay.checked = false;
    if (inpRepeat) inpRepeat.value = 'none';
    if (inpDoneMsg) inpDoneMsg.value = '';
  }

  onAllDayToggle();
  byId('editor-modal')?.classList.remove('hidden');
}

function closeEditorModal(): void {
  byId('editor-modal')?.classList.add('hidden');
}

async function saveCountdownItem(): Promise<void> {
  const icon = selectedEmoji || '⏳';
  const title = (byId<HTMLInputElement>('inp-title')?.value || '').trim();
  const dateStr = byId<HTMLInputElement>('inp-date')?.value || '';
  const allDay = Boolean(byId<HTMLInputElement>('inp-allday')?.checked);
  const timeStr = allDay ? '00:00' : byId<HTMLInputElement>('inp-time')?.value || '09:00';
  const repeat = (byId<HTMLSelectElement>('inp-repeat')?.value || 'none') as RepeatType;
  const doneMsg = (byId<HTMLInputElement>('inp-done-msg')?.value || '').trim();
  const de = appState.lang === 'de';

  if (!title || !dateStr) {
    showToast(de ? 'Bitte Titel und Datum eingeben!' : '请填写事件名称和目标日期！', 'warn');
    return;
  }

  const targetTs = buildLocalTimestamp(dateStr, timeStr);
  if (Number.isNaN(targetTs)) {
    showToast(de ? 'Ungültiges Datum!' : '日期格式无效！', 'warn');
    return;
  }

  if (editingId) {
    const idx = appState.items.findIndex((x) => x.id === editingId);
    if (idx !== -1) {
      appState.items[idx] = {
        ...appState.items[idx],
        icon,
        title,
        targetTs,
        allDay,
        repeat,
        doneMsg,
      };
    }
  } else {
    appState.items.unshift({
      id: `cd_${Date.now()}`,
      icon,
      title,
      targetTs,
      createdAt: Date.now(),
      allDay,
      repeat,
      doneMsg,
    });
  }

  await persistCountdowns();
  closeEditorModal();
  renderCountdownCards();

  launchConfettiBurst(window.innerWidth / 2, window.innerHeight * 0.45, 36);
  playCelebrationSound('create');
  showToast(
    de ? '🎉 Countdown erstellt!' : '🎉 倒计时已按本地时区创建并自动排序！',
    'success'
  );
}

async function quickCreatePreset(idx: number): Promise<void> {
  const p = PRESET_IDEAS[idx];
  if (!p) return;
  const de = appState.lang === 'de';
  const target = new Date(Date.now() + p.daysAhead * 86400000);
  target.setHours(p.hour ?? 9, 0, 0, 0);

  appState.items.unshift({
    id: `cd_${Date.now()}`,
    icon: p.icon,
    title: de ? p.de : p.zh,
    targetTs: target.getTime(),
    createdAt: Date.now(),
    allDay: false,
    repeat: p.repeat,
    doneMsg: de ? p.doneDe : p.doneZh,
  });

  await persistCountdowns();
  renderCountdownCards();
  launchConfettiBurst(window.innerWidth / 2, window.innerHeight * 0.5, 30);
  playCelebrationSound('create');
  showToast(de ? `✨ „${p.de}“ erstellt!` : `✨ 已创建「${p.zh}」倒计时！`, 'success');
}

async function deleteItem(id: string): Promise<void> {
  appState.items = appState.items.filter((x) => x.id !== id);
  await persistCountdowns();
  renderCountdownCards();
  showToast(appState.lang === 'de' ? 'Gelöscht' : '已删除该倒计时', 'success');
}

async function setLayout(mode: LayoutMode): Promise<void> {
  appState.layout = mode;
  applyThemeAndI18n();
  renderCountdownCards();
  await persistCountdowns();
}

async function cycleTheme(): Promise<void> {
  const next = GrowthThemes.getNextTheme(appState.theme);
  appState.theme = next.id;
  applyThemeAndI18n();
  const mainSt: MainState = (await GrowthCore.pullMainState()) || {
    theme: next.id,
    lang: appState.lang,
    childName: '小勇士',
    balance: 0,
    xp: 0,
  };
  mainSt.theme = next.id;
  await GrowthCore.pushMainState(mainSt);
}

async function toggleLanguage(): Promise<void> {
  appState.lang = appState.lang === 'zh' ? 'de' : 'zh';
  applyThemeAndI18n();
  renderCountdownCards();
  const mainSt: MainState = (await GrowthCore.pullMainState()) || {
    theme: appState.theme,
    lang: appState.lang,
    childName: '小勇士',
    balance: 0,
    xp: 0,
  };
  mainSt.lang = appState.lang;
  await GrowthCore.pushMainState(mainSt);
}

function wireEvents(): void {
  byId('btn-open-add')?.addEventListener('click', () => openEditorModal(null));
  byId('btn-layout-stacked')?.addEventListener('click', () => {
    void setLayout('stacked');
  });
  byId('btn-layout-grid')?.addEventListener('click', () => {
    void setLayout('grid');
  });
  byId('btn-toggle-sound')?.addEventListener('click', handleToggleSound);
  byId('btn-cycle-theme')?.addEventListener('click', () => {
    void cycleTheme();
  });
  byId('btn-toggle-lang')?.addEventListener('click', () => {
    void toggleLanguage();
  });

  const editorModal = byId('editor-modal');
  editorModal?.addEventListener('click', (e) => {
    if (e.target === editorModal) closeEditorModal();
  });
  byId('btn-close-modal')?.addEventListener('click', closeEditorModal);
  byId('ui-btn-cancel')?.addEventListener('click', closeEditorModal);
  byId('ui-btn-save')?.addEventListener('click', () => {
    void saveCountdownItem();
  });

  byId('btn-open-emoji-picker')?.addEventListener('click', () => toggleEmojiPicker());
  byId('btn-close-emoji-picker')?.addEventListener('click', () => toggleEmojiPicker(false));
  byId('emoji-search-input')?.addEventListener('input', renderEmojiGrid);
  byId('inp-allday')?.addEventListener('change', onAllDayToggle);

  byId('emoji-category-tabs')?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-emoji-cat]');
    if (btn?.dataset.emojiCat) selectEmojiCategory(btn.dataset.emojiCat);
  });

  byId('emoji-grid-box')?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-emoji-pick]');
    if (btn?.dataset.emojiPick) pickEmoji(btn.dataset.emojiPick);
  });

  byId('preset-chips')?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-preset-idx]');
    if (btn?.dataset.presetIdx !== undefined) {
      void quickCreatePreset(Number(btn.dataset.presetIdx));
    }
  });

  byId('countdown-list')?.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    if (action === 'edit' && target.dataset.id) {
      openEditorModal(target.dataset.id);
    } else if (action === 'delete' && target.dataset.id) {
      void deleteItem(target.dataset.id);
    } else if (action === 'celebrate') {
      const me = e as MouseEvent;
      launchConfettiBurst(me.clientX || window.innerWidth / 2, me.clientY || window.innerHeight * 0.4, 30);
      playCelebrationSound('complete');
    }
  });
}

window.addEventListener('DOMContentLoaded', () => {
  wireEvents();

  void (async () => {
    const creds = GrowthCore.getCredentials();
    const guardRoom = localStorage.getItem('accompanying_cd_room_guard');
    if (creds.room && creds.token && guardRoom !== creds.room) {
      localStorage.removeItem('accompanying_mod_countdown_v1');
      localStorage.setItem('accompanying_cd_room_guard', creds.room);
    }

    const mainSt = await GrowthCore.pullMainState();
    if (mainSt) {
      if (mainSt.theme) appState.theme = mainSt.theme;
      if (mainSt.lang === 'zh' || mainSt.lang === 'de') appState.lang = mainSt.lang;
    }

    const modData = await GrowthCore.loadModuleData<CountdownModuleState | null>('countdown', null);
    if (modData && Array.isArray(modData.items)) {
      appState.items = modData.items;
      if (modData.layout === 'stacked' || modData.layout === 'grid') {
        appState.layout = modData.layout;
      }
    } else {
      appState.items = getDefaultItems();
      await persistCountdowns();
    }

    applyThemeAndI18n();
    renderCountdownCards();
    setInterval(tickLiveTimers, 1000);
  })();
});
