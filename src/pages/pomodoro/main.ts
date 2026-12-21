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
  updatedAt?: number;
}

const RING_CIRCUMFERENCE = 2 * Math.PI * 96;
const FOCUS_PRESETS = [15, 20, 25, 30, 45];
const BREAK_PRESETS = [5, 10, 15];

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
}

async function persistStats(): Promise<void> {
  const payload: PomodoroModuleState & Record<string, unknown> = {
    today: todayStats,
    updatedAt: Date.now(),
  };
  await GrowthCore.saveModuleData('pomodoro', payload);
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
        ? 'text-[11px] font-extrabold uppercase tracking-wider text-rose-300 mb-1'
        : 'text-[11px] font-extrabold uppercase tracking-wider text-emerald-300 mb-1';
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
      startBtn.innerHTML = `▶ <span id="ui-btn-start">${mode === 'focus' ? (de ? 'Fokus starten' : '开始专注') : de ? 'Pause starten' : '开始休息'}</span>`;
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

  renderPresets();
  renderTimerVisual();
  renderStats();
}

function stopTick(): void {
  if (tickTimer) {
    clearInterval(tickTimer);
    tickTimer = null;
  }
  running = false;
}

function setMode(nextMode: PomoMode): void {
  stopTick();
  mode = nextMode;
  selectedMinutes = mode === 'focus' ? 25 : 5;
  totalSeconds = selectedMinutes * 60;
  remainingSeconds = totalSeconds;
  applyThemeAndI18n();
}

function setMinutes(mins: number): void {
  stopTick();
  selectedMinutes = mins;
  totalSeconds = mins * 60;
  remainingSeconds = totalSeconds;
  renderPresets();
  renderTimerVisual();
}

function finishCycle(): void {
  stopTick();
  remainingSeconds = 0;
  playChime();
  const de = lang === 'de';
  if (mode === 'focus') {
    const today = todayKey();
    if (todayStats.date !== today) {
      todayStats = { date: today, completedCount: 0, totalMinutes: 0 };
    }
    todayStats.completedCount += 1;
    todayStats.totalMinutes += selectedMinutes;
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
  stopTick();
  remainingSeconds = totalSeconds;
  renderTimerVisual();
}

async function init(): Promise<void> {
  const mainState = GrowthCore.getMainState() as Partial<MainState> | null;
  if (mainState?.theme) themeId = mainState.theme;
  if (mainState?.lang === 'de' || mainState?.lang === 'zh') lang = mainState.lang;

  const saved = await GrowthCore.loadModuleData<PomodoroModuleState | null>('pomodoro', null);
  if (saved?.today && saved.today.date === todayKey()) {
    todayStats = {
      date: saved.today.date,
      completedCount: Number(saved.today.completedCount) || 0,
      totalMinutes: Number(saved.today.totalMinutes) || 0,
    };
  }

  byId('btn-mode-focus')?.addEventListener('click', () => setMode('focus'));
  byId('btn-mode-break')?.addEventListener('click', () => setMode('break'));
  byId('btn-pomo-start')?.addEventListener('click', toggleStartPause);
  byId('btn-pomo-reset')?.addEventListener('click', resetTimer);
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

  applyThemeAndI18n();
}

void init();
