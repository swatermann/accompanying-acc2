import '@styles/app.css';
import {
  GrowthCore,
  GrowthThemes,
  isSoundEnabled,
  registerServiceWorker,
  setSoundEnabled,
  showToast,
  type LangCode,
  type MainState,
  type PomodoroFailLog,
  type PomodoroRewardPlan,
} from '@core/index';

registerServiceWorker();

type PomoMode = 'focus' | 'break';

interface PomodoroRecord {
  date: string;
  completedCount: number;
  totalMinutes: number;
}

interface PomodoroModuleState {
  today?: PomodoroRecord;
  failedLogs?: PomodoroFailLog[];
  pendingFailModal?: boolean;
  rewardPlan?: PomodoroRewardPlan;
  updatedAt?: number;
}

interface BilingualTag {
  id: string;
  zh: string;
  de: string;
  icon: string;
}

const RING_CIRCUMFERENCE = 2 * Math.PI * 96;
const FOCUS_PRESETS = [15, 20, 25, 30, 45];
const BREAK_PRESETS = [5, 10, 15];

const QUICK_TAGS: BilingualTag[] = [
  { id: 'math', zh: '数学作业', de: 'Mathe', icon: '🧮' },
  { id: 'german', zh: '德语阅读', de: 'Deutsch Lesen', icon: '🇩🇪' },
  { id: 'hanzi', zh: '汉字练字', de: 'Hanzi', icon: '🀄' },
  { id: 'piano', zh: '钢琴练习', de: 'Klavier', icon: '🎹' },
  { id: 'pack', zh: '整理书包', de: 'Ranzen packen', icon: '🎒' },
];

const DEFAULT_REWARD_PLAN: PomodoroRewardPlan = {
  enabled: true,
  rewardCoins: 10,
  rewardXp: 15,
  penaltyCoins: 10,
  labelZh: '番茄专注奖励计划',
  labelDe: 'Pomodoro Belohnungsplan',
};

let lang: LangCode = 'zh';
let themeId = 'dragon';
let mode: PomoMode = 'focus';
let selectedMinutes = 25;
let totalSeconds = 25 * 60;
let remainingSeconds = 25 * 60;
let running = false;
let endTimestamp = 0;
let tickTimer: ReturnType<typeof setInterval> | null = null;
let audioCtx: AudioContext | null = null;
let activeTagId = 'math';
let failPenaltyTriggered = false;
let rewardPlan: PomodoroRewardPlan = { ...DEFAULT_REWARD_PLAN };
let failedLogs: PomodoroFailLog[] = [];
let pendingFailModal = false;
let currentBalance = 0;

function todayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

let todayStats: PomodoroRecord = {
  date: todayKey(),
  completedCount: 0,
  totalMinutes: 0,
};

function byId<T extends Element = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

function setText(id: string, text: string): void {
  const el = byId(id);
  if (el) el.textContent = text;
}

function playChime(): void {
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
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      gain.gain.setValueAtTime(0.16, now + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.45);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.46);
    });
  } catch {
    // ignore audio block
  }
}

function formatMMSS(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function renderStats(): void {
  const today = todayKey();
  if (todayStats.date !== today) {
    todayStats = { date: today, completedCount: 0, totalMinutes: 0 };
  }
  setText('stat-today-count', String(todayStats.completedCount));
  setText('stat-today-mins', String(todayStats.totalMinutes));
  setText('pomo-balance-pill', `${Math.max(0, Math.round(currentBalance))} 💰`);
}

async function persistStats(): Promise<void> {
  const payload: PomodoroModuleState & Record<string, unknown> = {
    today: todayStats,
    failedLogs: failedLogs.slice(0, 50),
    pendingFailModal,
    rewardPlan,
    updatedAt: Date.now(),
  };
  await GrowthCore.saveModuleData('pomodoro', payload);
}

function renderQuickTags(): void {
  const box = byId('pomo-quick-tags');
  if (!box) return;
  const de = lang === 'de';
  box.innerHTML = QUICK_TAGS.map((tag) => {
    const active = tag.id === activeTagId;
    const cls = active
      ? 'px-3 py-1.5 rounded-xl text-xs font-black bg-sky-400 text-slate-950 shadow transition'
      : 'pill-surface px-3 py-1.5 rounded-xl text-xs font-bold text-slate-200 hover:border-sky-400/60 transition';
    const label = de ? `${tag.de} · ${tag.zh}` : `${tag.zh} · ${tag.de}`;
    return `<button type="button" data-tag-id="${tag.id}" class="${cls}">${tag.icon} ${label}</button>`;
  }).join('');
}

function renderRewardPlanBanner(): void {
  const de = lang === 'de';
  if (!rewardPlan.enabled) {
    setText(
      'ui-reward-plan-text',
      de ? '🎁 Belohnungsplan deaktiviert' : '🎁 奖励计划已暂停（仅记录专注时长）'
    );
    return;
  }
  setText(
    'ui-reward-plan-text',
    de
      ? `🎁 +${rewardPlan.rewardCoins} Münzen / +${rewardPlan.rewardXp} XP · Verlassen -${rewardPlan.penaltyCoins}`
      : `🎁 奖励计划：完成 +${rewardPlan.rewardCoins} 金币 / +${rewardPlan.rewardXp} XP · 切出扣 ${rewardPlan.penaltyCoins} 金币`
  );
}

function renderFailLogsModal(): void {
  const modal = byId('pomo-fail-modal');
  const listEl = byId('pomo-fail-logs');
  if (!modal || !listEl) return;
  const de = lang === 'de';
  setText('ui-fail-modal-title', de ? 'Pomodoro fehlgeschlagen – weiter so!' : '上次番茄钟失败了，再接再厉！');
  setText(
    'ui-fail-modal-desc',
    de
      ? 'Beim Wechseln oder Verlassen der Seite wurde die Anti-Exit-Strafe ausgelöst.'
      : '专注期间切出或退出页面已触发防退出提醒并扣除金币。'
  );
  setText('ui-fail-modal-btn', de ? 'Verstanden, weiter geht’s' : '知道了，再接再厉');

  if (failedLogs.length === 0) {
    listEl.innerHTML = `<div class="text-slate-400">${de ? 'Keine Fehlversuche' : '暂无失败记录'}</div>`;
  } else {
    listEl.innerHTML = failedLogs
      .slice(0, 8)
      .map((item) => {
        const dt = new Date(item.ts || Date.now()).toLocaleString(de ? 'de-DE' : 'zh-CN', {
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        });
        return `<div class="flex items-center justify-between gap-2 py-1 border-b border-white/5 last:border-none">
          <span class="truncate">${dt} · ${item.taskLabel || '专注'} (${item.reason})</span>
          <span class="text-rose-300 font-mono shrink-0">-${item.penaltyCoins}</span>
        </div>`;
      })
      .join('');
  }
  modal.classList.toggle('hidden', !pendingFailModal);
}

function renderTimerVisual(): void {
  const de = lang === 'de';
  setText('pomo-time-display', formatMMSS(remainingSeconds));
  const ring = byId<SVGCircleElement>('pomo-ring');
  if (ring) {
    const ratio = totalSeconds > 0 ? Math.max(0, Math.min(1, remainingSeconds / totalSeconds)) : 0;
    ring.style.strokeDasharray = String(RING_CIRCUMFERENCE);
    ring.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - ratio));
    ring.style.stroke = mode === 'focus' ? '#fb7185' : '#34d399';
  }

  const badge = byId('pomo-phase-badge');
  if (badge) {
    badge.textContent = mode === 'focus' ? (de ? 'FOKUS' : '专注中') : de ? 'PAUSE' : '休息中';
    badge.className =
      mode === 'focus'
        ? 'text-[11px] font-extrabold uppercase tracking-wider text-rose-300 mb-0.5'
        : 'text-[11px] font-extrabold uppercase tracking-wider text-emerald-300 mb-0.5';
  }

  const startBtn = byId('btn-pomo-start');
  if (running) {
    setText('pomo-status-text', mode === 'focus' ? (de ? 'Bleib konzentriert...' : '正在专注计时...') : de ? 'Kurz entspannen...' : '放松休息中...');
    if (startBtn) startBtn.innerHTML = `⏸ <span id="ui-btn-start">${de ? 'Pause' : '暂停'}</span>`;
  } else if (remainingSeconds < totalSeconds && remainingSeconds > 0) {
    setText('pomo-status-text', de ? 'Pausiert' : '已暂停');
    if (startBtn) startBtn.innerHTML = `▶ <span id="ui-btn-start">${de ? 'Weiter' : '继续'}</span>`;
  } else {
    setText('pomo-status-text', de ? 'Bereit zum Start' : '准备开始');
    if (startBtn) {
      startBtn.innerHTML = `▶ <span id="ui-btn-start">${de ? 'Start' : '开始'}</span>`;
    }
  }
}

function renderPresets(): void {
  const box = byId('preset-minutes');
  if (!box) return;
  const presets = mode === 'focus' ? FOCUS_PRESETS : BREAK_PRESETS;
  const de = lang === 'de';
  box.innerHTML = presets
    .map((m) => {
      const active = m === selectedMinutes;
      const cls = active
        ? 'px-3.5 py-1.5 rounded-xl text-xs font-black bg-amber-400 text-slate-950 shadow transition'
        : 'pill-surface px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-200 hover:border-amber-400/60 transition';
      return `<button type="button" data-mins="${m}" class="${cls}">${m} ${de ? 'Min' : '分钟'}</button>`;
    })
    .join('');
}

function applyThemeAndI18n(): void {
  const theme = GrowthThemes.get(themeId);
  const de = lang === 'de';
  document.body.className = `${theme.bodyClass || ''} accompanying-shell pb-16 overflow-x-hidden`;

  setText('ui-back-home', de ? 'Start' : '看板');
  setText('ui-page-title', de ? 'Pomodoro Fokus-Timer' : '番茄专注时钟');
  setText('ui-page-sub', de ? 'Konzentriert lernen · Pausen einhalten' : '专注学习 · 劳逸结合 · 护眼倒计时');
  setText('ui-lang-btn', de ? '中文' : 'DE');
  setText('sound-icon', isSoundEnabled() ? '🔊' : '🔇');
  setText('ui-mode-focus', de ? 'Fokus' : '专注模式');
  setText('ui-mode-break', de ? 'Pause' : '休息一下');
  setText('ui-btn-reset', de ? 'Reset' : '重置');
  setText('ui-tags-label', de ? 'Schnell-Tags (ZH / DE)' : '快捷标签（中德双语）');
  setText('ui-today-title', de ? '🍅 Heutige Fokus-Bilanz' : '🍅 今日番茄收获');
  setText('ui-today-sub', de ? 'Jede abgeschlossene Fokus-Einheit zählt' : '每完成一个专注周期自动累计');
  setText('ui-stat-count-lbl', de ? 'Pomodoros' : '个番茄');
  setText('ui-stat-mins-lbl', de ? 'Minuten' : '分钟');

  const taskInput = byId<HTMLInputElement>('inp-task-label');
  if (taskInput) {
    taskInput.placeholder = de
      ? 'Woran arbeitest du? (z. B. Mathe / Lesen)'
      : '正在专注什么？（如：数学作业 / 德语阅读）';
  }

  const btnFocus = byId('btn-mode-focus');
  const btnBreak = byId('btn-mode-break');
  if (btnFocus && btnBreak) {
    if (mode === 'focus') {
      btnFocus.className = 'flex-1 py-2.5 rounded-xl text-xs sm:text-sm font-black bg-gradient-to-r from-rose-500 to-amber-500 text-white shadow transition';
      btnBreak.className = 'flex-1 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-slate-300 hover:text-white transition';
    } else {
      btnBreak.className = 'flex-1 py-2.5 rounded-xl text-xs sm:text-sm font-black bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow transition';
      btnFocus.className = 'flex-1 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-slate-300 hover:text-white transition';
    }
  }

  renderQuickTags();
  renderRewardPlanBanner();
  renderPresets();
  renderTimerVisual();
  renderStats();
  renderFailLogsModal();
}

function stopTick(): void {
  if (tickTimer) {
    clearInterval(tickTimer);
    tickTimer = null;
  }
  running = false;
}

async function syncFailureToMainState(entry: PomodoroFailLog): Promise<void> {
  const current = (await GrowthCore.pullMainState()) || GrowthCore.getMainState();
  if (!current) return;
  const penalty = Math.max(0, Number(entry.penaltyCoins) || 0);
  const nextBalance = Math.max(0, (Number(current.balance) || 0) - penalty);
  const nextLogs = Array.isArray(current.pomodoroFailLogs) ? current.pomodoroFailLogs : [];
  nextLogs.unshift(entry);
  const updated: MainState = {
    ...current,
    balance: nextBalance,
    pomodoroFailLogs: nextLogs.slice(0, 50),
    pomodoroRewardPlan: rewardPlan,
  };
  currentBalance = nextBalance;
  await GrowthCore.pushMainState(updated);
}

function triggerFocusFailure(reason: string): void {
  if (mode !== 'focus' || !running || failPenaltyTriggered) return;
  failPenaltyTriggered = true;
  const left = Math.max(0, Math.ceil((endTimestamp - Date.now()) / 1000));
  remainingSeconds = left;
  stopTick();

  const penalty = rewardPlan.enabled ? Math.max(0, Number(rewardPlan.penaltyCoins) || 0) : 0;
  const taskLabel = (byId<HTMLInputElement>('inp-task-label')?.value || '').trim();
  const entry: PomodoroFailLog = {
    id: `pomo_fail_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    ts: Date.now(),
    reason,
    taskLabel,
    remainingSeconds: left,
    penaltyCoins: penalty,
  };

  failedLogs.unshift(entry);
  failedLogs = failedLogs.slice(0, 50);
  pendingFailModal = true;
  currentBalance = Math.max(0, currentBalance - penalty);

  renderTimerVisual();
  renderStats();
  renderFailLogsModal();
  void persistStats();
  void syncFailureToMainState(entry);
}

function setMode(nextMode: PomoMode): void {
  if (mode === 'focus' && running && nextMode !== 'focus') {
    triggerFocusFailure('mode_switch');
  }
  stopTick();
  mode = nextMode;
  selectedMinutes = mode === 'focus' ? 25 : 5;
  totalSeconds = selectedMinutes * 60;
  remainingSeconds = totalSeconds;
  failPenaltyTriggered = false;
  applyThemeAndI18n();
}

function setMinutes(mins: number): void {
  stopTick();
  selectedMinutes = mins;
  totalSeconds = mins * 60;
  remainingSeconds = totalSeconds;
  failPenaltyTriggered = false;
  renderPresets();
  renderTimerVisual();
}

function finishCycle(): void {
  stopTick();
  remainingSeconds = 0;
  failPenaltyTriggered = false;
  playChime();
  const de = lang === 'de';
  if (mode === 'focus') {
    const today = todayKey();
    if (todayStats.date !== today) {
      todayStats = { date: today, completedCount: 0, totalMinutes: 0 };
    }
    todayStats.completedCount += 1;
    todayStats.totalMinutes += selectedMinutes;
    if (rewardPlan.enabled && (rewardPlan.rewardCoins > 0 || rewardPlan.rewardXp > 0)) {
      const taskLabel = (byId<HTMLInputElement>('inp-task-label')?.value || '').trim();
      void GrowthCore.grantReward({
        pts: Number(rewardPlan.rewardCoins) || 0,
        xp: Number(rewardPlan.rewardXp) || 0,
        source: 'pomodoro',
        note: taskLabel || `${selectedMinutes}m`,
      }).then((nextState) => {
        currentBalance = Number(nextState.balance) || 0;
        renderStats();
      });
    }
    renderStats();
    void persistStats();
    showToast(de ? `🎉 Stark! ${selectedMinutes} Min Fokus geschafft!` : `🎉 太棒了！完成 ${selectedMinutes} 分钟专注！`);
  } else {
    showToast(de ? '🌿 Pause vorbei – bereit für die nächste Runde!' : '🌿 休息结束，准备开始下一轮专注吧！');
  }
  renderTimerVisual();
}

function toggleStartPause(): void {
  if (running) {
    remainingSeconds = Math.max(0, Math.ceil((endTimestamp - Date.now()) / 1000));
    stopTick();
    renderTimerVisual();
    return;
  }

  if (remainingSeconds <= 0) {
    remainingSeconds = totalSeconds;
  }
  failPenaltyTriggered = false;
  running = true;
  endTimestamp = Date.now() + remainingSeconds * 1000;
  renderTimerVisual();

  tickTimer = setInterval(() => {
    const left = Math.ceil((endTimestamp - Date.now()) / 1000);
    if (left <= 0) {
      finishCycle();
      return;
    }
    remainingSeconds = left;
    renderTimerVisual();
  }, 500);
}

function resetTimer(): void {
  if (mode === 'focus' && running) {
    triggerFocusFailure('reset');
  }
  stopTick();
  remainingSeconds = totalSeconds;
  failPenaltyTriggered = false;
  renderTimerVisual();
}

async function init(): Promise<void> {
  const mainState = (await GrowthCore.pullMainState()) || GrowthCore.getMainState();
  if (mainState?.theme) themeId = mainState.theme;
  if (mainState?.lang === 'de' || mainState?.lang === 'zh') lang = mainState.lang;
  currentBalance = Number(mainState?.balance) || 0;
  if (mainState?.pomodoroRewardPlan) {
    rewardPlan = { ...DEFAULT_REWARD_PLAN, ...mainState.pomodoroRewardPlan };
  }
  if (Array.isArray(mainState?.pomodoroFailLogs)) {
    failedLogs = mainState.pomodoroFailLogs.slice(0, 50);
  }

  const saved = await GrowthCore.loadModuleData<PomodoroModuleState | null>('pomodoro', null);
  if (saved?.today && saved.today.date === todayKey()) {
    todayStats = {
      date: saved.today.date,
      completedCount: Number(saved.today.completedCount) || 0,
      totalMinutes: Number(saved.today.totalMinutes) || 0,
    };
  }
  if (saved?.rewardPlan) {
    rewardPlan = { ...rewardPlan, ...saved.rewardPlan };
  }
  if (Array.isArray(saved?.failedLogs) && saved.failedLogs.length > failedLogs.length) {
    failedLogs = saved.failedLogs.slice(0, 50);
  }
  if (saved?.pendingFailModal) {
    pendingFailModal = true;
  }

  byId('btn-mode-focus')?.addEventListener('click', () => setMode('focus'));
  byId('btn-mode-break')?.addEventListener('click', () => setMode('break'));
  byId('btn-pomo-start')?.addEventListener('click', toggleStartPause);
  byId('btn-pomo-reset')?.addEventListener('click', resetTimer);
  byId('btn-close-fail-modal')?.addEventListener('click', () => {
    pendingFailModal = false;
    renderFailLogsModal();
    void persistStats();
  });
  byId('btn-toggle-lang')?.addEventListener('click', () => {
    lang = lang === 'zh' ? 'de' : 'zh';
    applyThemeAndI18n();
  });
  byId('btn-toggle-sound')?.addEventListener('click', () => {
    const next = !isSoundEnabled();
    setSoundEnabled(next);
    setText('sound-icon', next ? '🔊' : '🔇');
    if (next) playChime();
  });
  byId('preset-minutes')?.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-mins]');
    if (!btn) return;
    const mins = Number(btn.dataset.mins);
    if (mins > 0) setMinutes(mins);
  });
  byId('pomo-quick-tags')?.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-tag-id]');
    if (!btn) return;
    const tag = QUICK_TAGS.find((t) => t.id === btn.dataset.tagId);
    if (!tag) return;
    activeTagId = tag.id;
    const inp = byId<HTMLInputElement>('inp-task-label');
    if (inp) inp.value = lang === 'de' ? `${tag.de} (${tag.zh})` : `${tag.zh} (${tag.de})`;
    renderQuickTags();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && mode === 'focus' && running) {
      triggerFocusFailure('tab_hidden');
    } else if (!document.hidden && pendingFailModal) {
      renderFailLogsModal();
    }
  });

  window.addEventListener('beforeunload', (e) => {
    if (mode === 'focus' && running) {
      triggerFocusFailure('page_leave');
      e.preventDefault();
      e.returnValue = '';
    }
  });

  applyThemeAndI18n();
}

void init();
