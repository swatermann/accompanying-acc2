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

interface PomodoroRecentEntry {
  id: string;
  ts: number;
  taskLabel: string;
  minutes: number;
  status: 'done' | 'fail';
  coinsDelta: number;
}

interface PomodoroModuleState {
  today?: PomodoroRecord;
  failedLogs?: PomodoroFailLog[];
  recentLogs?: PomodoroRecentEntry[];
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

const RING_RADIUS = 96;
const RING_CENTER = 120;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const FOCUS_STEPS = [5, 10, 15, 20, 25, 30];
const BREAK_STEPS = [1, 5, 10];
const MIN_REWARD_FOCUS_MINUTES = 15;
const PENDING_FAIL_STORAGE_KEY = 'accompanying_pomo_pending_fail_v1';

const QUICK_TAGS: BilingualTag[] = [
  { id: 'math', zh: '数学', de: 'Mathe', icon: '🧮' },
  { id: 'hanzi', zh: '中文', de: 'Chinesisch', icon: '🀄' },
  { id: 'german', zh: '德语', de: 'Deutsch', icon: '🇩🇪' },
  { id: 'reading', zh: '阅读', de: 'Lesen', icon: '📚' },
  { id: 'piano', zh: '练琴', de: 'Klavier', icon: '🎹' },
  { id: 'pack', zh: '整理', de: 'Aufräumen', icon: '🎒' },
];

const DEFAULT_REWARD_PLAN: PomodoroRewardPlan = {
  enabled: false,
  rewardCoins: 10,
  rewardXp: 15,
  penaltyCoins: 10,
  labelZh: '番茄专注奖励计划',
  labelDe: 'Pomodoro Belohnungsplan',
};

let lang: LangCode = 'zh';
let themeId = 'dragon';
let mode: PomoMode = 'focus';
let selectedMinutes = 15;
let totalSeconds = 15 * 60;
let remainingSeconds = 15 * 60;
let running = false;
let endTimestamp = 0;
let tickTimer: ReturnType<typeof setInterval> | null = null;
let audioCtx: AudioContext | null = null;
let activeTagId = 'math';
let failPenaltyTriggered = false;
let rewardPlan: PomodoroRewardPlan = { ...DEFAULT_REWARD_PLAN };
let failedLogs: PomodoroFailLog[] = [];
let recentLogs: PomodoroRecentEntry[] = [];
let pendingFailModal = false;
let currentBalance = 0;
let draggingDial = false;
const HIDDEN_GRACE_MS = 15000;
let hiddenSinceTs = 0;
let hiddenGraceTimer: ReturnType<typeof setTimeout> | null = null;
let wakeLockSentinel: { release: () => Promise<void> } | null = null;
let keepAwakeVideo: HTMLVideoElement | null = null;
let keepAwakeCanvasTimer: ReturnType<typeof setInterval> | null = null;

function clearHiddenGrace(): void {
  hiddenSinceTs = 0;
  if (hiddenGraceTimer) {
    clearTimeout(hiddenGraceTimer);
    hiddenGraceTimer = null;
  }
}

function startVideoKeepAwake(): void {
  try {
    if (!keepAwakeVideo) {
      const canvas = document.createElement('canvas');
      canvas.width = 2;
      canvas.height = 2;
      const ctx = canvas.getContext('2d');
      let tick = 0;
      const drawFrame = () => {
        if (!ctx) return;
        tick = (tick + 1) % 2;
        ctx.fillStyle = tick ? '#000000' : '#010101';
        ctx.fillRect(0, 0, 2, 2);
      };
      drawFrame();

      const stream = typeof canvas.captureStream === 'function' ? canvas.captureStream(1) : null;
      if (!stream) return;

      const video = document.createElement('video');
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.setAttribute('playsinline', '');
      video.setAttribute('webkit-playsinline', '');
      video.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0.001;pointer-events:none;bottom:0;right:0;z-index:-1;';
      video.srcObject = stream;
      document.body.appendChild(video);
      keepAwakeVideo = video;
      keepAwakeCanvasTimer = setInterval(drawFrame, 1000);
    }
    void keepAwakeVideo.play().catch(() => {});
  } catch {
    // Ignore if canvas.captureStream or autoplay is unavailable
  }
}

function stopVideoKeepAwake(): void {
  if (keepAwakeCanvasTimer) {
    clearInterval(keepAwakeCanvasTimer);
    keepAwakeCanvasTimer = null;
  }
  if (keepAwakeVideo) {
    try {
      keepAwakeVideo.pause();
      const stream = keepAwakeVideo.srcObject as MediaStream | null;
      stream?.getTracks().forEach((t) => t.stop());
      keepAwakeVideo.srcObject = null;
      keepAwakeVideo.remove();
    } catch {
      // ignore
    }
    keepAwakeVideo = null;
  }
}

async function requestWakeLock(): Promise<void> {
  // Start hidden looping video stream immediately inside user-gesture context (works even when Wake Lock API is blocked in iframes/iOS)
  startVideoKeepAwake();
  try {
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (!nav.wakeLock || wakeLockSentinel) return;
    wakeLockSentinel = await nav.wakeLock.request('screen');
  } catch {
    // Wake Lock not supported or rejected; video keep-awake remains active
  }
}

function releaseWakeLock(): void {
  stopVideoKeepAwake();
  if (!wakeLockSentinel) return;
  const sentinel = wakeLockSentinel;
  wakeLockSentinel = null;
  void sentinel.release().catch(() => {});
}

let alarmRinging = false;
let alarmInterval: ReturnType<typeof setInterval> | null = null;
let alarmAudioEl: HTMLAudioElement | null = null;
let alarmAudioUrl: string | null = null;

function buildAlarmWavUrl(): string {
  if (alarmAudioUrl) return alarmAudioUrl;
  const sampleRate = 22050;
  const durationSec = 1.6;
  const numSamples = Math.floor(sampleRate * durationSec);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  const notes = [
    { freq: 587.33, start: 0.0, end: 0.22 },
    { freq: 739.99, start: 0.24, end: 0.46 },
    { freq: 880.0, start: 0.48, end: 0.72 },
    { freq: 1174.66, start: 0.74, end: 1.25 },
  ];

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    let sample = 0;
    for (const n of notes) {
      if (t >= n.start && t <= n.end) {
        const localT = t - n.start;
        const len = n.end - n.start;
        const env = Math.min(1, localT / 0.015) * Math.max(0, 1 - localT / len);
        sample += (Math.sin(2 * Math.PI * n.freq * t) * 0.7 + Math.sin(2 * Math.PI * n.freq * 2 * t) * 0.25) * env;
      }
    }
    const clamped = Math.max(-1, Math.min(1, sample * 0.85));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }
  const blob = new Blob([buffer], { type: 'audio/wav' });
  alarmAudioUrl = URL.createObjectURL(blob);
  return alarmAudioUrl;
}

function unlockAlarmAudio(): void {
  try {
    ensureAudioCtx();
    if (!alarmAudioEl) {
      const el = document.createElement('audio');
      el.src = buildAlarmWavUrl();
      el.loop = true;
      el.preload = 'auto';
      el.setAttribute('playsinline', '');
      alarmAudioEl = el;
    }
    alarmAudioEl.muted = true;
    void alarmAudioEl
      .play()
      .then(() => {
        if (!alarmRinging && alarmAudioEl) {
          alarmAudioEl.pause();
          alarmAudioEl.currentTime = 0;
          alarmAudioEl.muted = false;
        }
      })
      .catch(() => {
        if (alarmAudioEl) alarmAudioEl.muted = false;
      });
  } catch {
    // ignore
  }
}

function renderAlarmModal(): void {
  const modal = byId('pomo-alarm-modal');
  if (!modal) return;
  modal.classList.toggle('hidden', !alarmRinging);
  const de = lang === 'de';
  setText(
    'ui-alarm-modal-title',
    mode === 'focus'
      ? de
        ? '🎉 Fokuszeit geschafft!'
        : '🎉 专注时间到啦！'
      : de
        ? '🌿 Pause vorbei!'
        : '🌿 休息时间结束啦！'
  );
  setText(
    'ui-alarm-modal-desc',
    mode === 'focus'
      ? de
        ? `Super! ${selectedMinutes} Min Fokus beendet. Tippe unten, um den Alarm zu stoppen.`
        : `太棒了！已完成 ${selectedMinutes} 分钟专注，点击下方按钮关闭铃声。`
      : de
        ? 'Bereit für die nächste Runde! Tippe unten, um den Alarm zu stoppen.'
        : '休息结束，准备好开始下一轮专注了吗？点击下方按钮关闭铃声。'
  );
  setText('ui-alarm-stop-btn', de ? 'Alarm stoppen' : '停止铃声');
}

function startContinuousAlarm(): void {
  alarmRinging = true;
  renderAlarmModal();
  if (!isSoundEnabled()) return;

  // 1. HTML5 Audio loop (loud & reliable on mobile/tablet/iframe)
  try {
    if (!alarmAudioEl) {
      const el = document.createElement('audio');
      el.src = buildAlarmWavUrl();
      el.loop = true;
      el.preload = 'auto';
      alarmAudioEl = el;
    }
    alarmAudioEl.muted = false;
    alarmAudioEl.volume = 1.0;
    alarmAudioEl.currentTime = 0;
    void alarmAudioEl.play().catch(() => {});
  } catch {
    // fallback to WebAudio interval
  }

  // 2. Web Audio API looping backup + vibration
  playChime(true);
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([300, 150, 300, 150, 400]);
    } catch {
      // ignore
    }
  }
  if (alarmInterval) clearInterval(alarmInterval);
  alarmInterval = setInterval(() => {
    if (!alarmRinging || !isSoundEnabled()) return;
    playChime(false);
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate([250, 150, 250]);
      } catch {
        // ignore
      }
    }
  }, 1800);
}

function stopContinuousAlarm(): void {
  alarmRinging = false;
  if (alarmInterval) {
    clearInterval(alarmInterval);
    alarmInterval = null;
  }
  if (alarmAudioEl) {
    try {
      alarmAudioEl.pause();
      alarmAudioEl.currentTime = 0;
    } catch {
      // ignore
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(0);
    } catch {
      // ignore
    }
  }
  renderAlarmModal();
}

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

function currentSteps(): number[] {
  return mode === 'focus' ? FOCUS_STEPS : BREAK_STEPS;
}

function stepAngleDeg(index: number, count: number): number {
  if (count <= 1) return 360;
  return ((index + 1) / count) * 360;
}

function polarToCartesian(degFromTop: number, radius = RING_RADIUS): { x: number; y: number } {
  const rad = ((degFromTop - 90) * Math.PI) / 180;
  return {
    x: RING_CENTER + radius * Math.cos(rad),
    y: RING_CENTER + radius * Math.sin(rad),
  };
}

function ensureAudioCtx(): AudioContext | null {
  if (!isSoundEnabled()) return null;
  try {
    if (!audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    return audioCtx;
  } catch {
    return null;
  }
}

function playTone(freqs: number[], duration = 0.08, step = 0.06, type: OscillatorType = 'sine', volume = 0.12): void {
  const ctx = ensureAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + i * step);
      gain.gain.setValueAtTime(volume, now + i * step);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * step + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * step);
      osc.stop(now + i * step + duration + 0.02);
    });
  } catch {
    // ignore audio block
  }
}

function playTickSound(): void {
  playTone([880], 0.045, 0, 'triangle', 0.09);
}

function playStartSound(): void {
  playTone([440, 659.25], 0.14, 0.08, 'triangle', 0.13);
}

function playPauseSound(): void {
  playTone([523.25, 392], 0.12, 0.07, 'sine', 0.1);
}

function playResetSound(): void {
  playTone([330], 0.09, 0, 'sine', 0.08);
}

function playFailSound(): void {
  playTone([311.13, 261.63, 196], 0.2, 0.12, 'sawtooth', 0.1);
}

function pulseTimeDisplay(): void {
  const el = byId('pomo-time-display');
  if (!el) return;
  el.classList.remove('pomo-pop');
  void el.offsetWidth;
  el.classList.add('pomo-pop');
}

function playChime(extended = false): void {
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
    const phrase = [523.25, 659.25, 783.99, 1046.5];
    const repeats = extended ? 3 : 1;
    const phraseGap = 1.25;

    for (let r = 0; r < repeats; r++) {
      const base = now + r * phraseGap;
      phrase.forEach((freq, i) => {
        if (!audioCtx) return;
        const start = base + i * 0.14;
        const isLastNote = r === repeats - 1 && i === phrase.length - 1;
        const dur = isLastNote ? 1.4 : 0.55;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(extended ? 0.22 : 0.16, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(start);
        osc.stop(start + dur + 0.03);
      });
    }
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

function renderRecentLogs(): void {
  const box = byId('pomo-recent-logs');
  if (!box) return;
  const de = lang === 'de';
  if (recentLogs.length === 0) {
    box.innerHTML = `<div class="text-slate-400 text-[11px]">${de ? 'Noch keine Einträge' : '暂无最近专注记录'}</div>`;
    return;
  }
  box.innerHTML = recentLogs
    .slice(0, 8)
    .map((item) => {
      const dt = new Date(item.ts || Date.now()).toLocaleTimeString(de ? 'de-DE' : 'zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const badge = item.status === 'done'
        ? `<span class="px-2 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 font-bold">✓ ${de ? 'Geschafft' : '完成'}</span>`
        : `<span class="px-2 py-0.5 rounded-lg bg-rose-500/20 border border-rose-400/30 text-rose-300 font-bold">✕ ${de ? 'Fehlgeschlagen' : '失败'}</span>`;
      return `<div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-950/60 border border-white/10">
        <div class="min-w-0 flex items-center gap-2">
          <span class="font-bold text-slate-100 truncate">${item.taskLabel || (de ? 'Fokus' : '专注')}</span>
          <span class="text-[11px] text-slate-400 font-mono shrink-0">${dt} · ${item.minutes}m</span>
        </div>
        ${badge}
      </div>`;
    })
    .join('');
}

async function persistStats(): Promise<void> {
  try {
    if (pendingFailModal) {
      localStorage.setItem(PENDING_FAIL_STORAGE_KEY, '1');
    } else {
      localStorage.removeItem(PENDING_FAIL_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
  const payload: PomodoroModuleState & Record<string, unknown> = {
    today: todayStats,
    failedLogs: failedLogs.slice(0, 50),
    recentLogs: recentLogs.slice(0, 30),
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

function isRewardEligibleSession(): boolean {
  return Boolean(rewardPlan.enabled) && mode === 'focus' && selectedMinutes >= MIN_REWARD_FOCUS_MINUTES;
}

function renderRewardPlanBanner(): void {
  const de = lang === 'de';
  if (!rewardPlan.enabled) {
    setText(
      'ui-reward-plan-text',
      de
        ? '🎁 Belohnungen deaktiviert (nur im Elternbereich aktivierbar)'
        : '🎁 奖励默认关闭（需家长在后台开启，当前仅计时）'
    );
    return;
  }
  if (!isRewardEligibleSession()) {
    setText(
      'ui-reward-plan-text',
      de
        ? `🎁 Belohnung erst ab ${MIN_REWARD_FOCUS_MINUTES} Min. Fokus (aktuell freiwillig, ohne Punkte)`
        : `🎁 仅 ≥${MIN_REWARD_FOCUS_MINUTES} 分钟专注可获奖励（当前为自由计时，无奖惩）`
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
  const wasHidden = modal.classList.contains('hidden');
  modal.classList.toggle('hidden', !pendingFailModal);
  if (pendingFailModal && wasHidden) {
    const card = modal.querySelector('.glass-card');
    if (card) {
      card.classList.remove('pomo-shake');
      void (card as HTMLElement).offsetWidth;
      card.classList.add('pomo-shake');
    }
  }
}

function renderDialTicks(): void {
  const ticksEl = byId('pomo-dial-ticks');
  if (!ticksEl) return;
  const steps = currentSteps();
  ticksEl.innerHTML = steps
    .map((m, idx) => {
      const deg = stepAngleDeg(idx, steps.length);
      const dot = polarToCartesian(deg, RING_RADIUS);
      const lbl = polarToCartesian(deg, RING_RADIUS + 18);
      const active = m === selectedMinutes;
      return `<g data-step-mins="${m}" class="cursor-pointer">
        <circle cx="${dot.x.toFixed(1)}" cy="${dot.y.toFixed(1)}" r="${active ? 4.5 : 3}" fill="${active ? '#fde047' : 'rgba(255,255,255,0.45)'}" />
        <text x="${lbl.x.toFixed(1)}" y="${lbl.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="10" font-weight="${active ? '900' : '700'}" fill="${active ? '#fde047' : 'rgba(226,232,240,0.75)'}">${m}</text>
      </g>`;
    })
    .join('');
}

function renderTimerVisual(): void {
  const de = lang === 'de';
  setText('pomo-time-display', formatMMSS(remainingSeconds));
  const ring = byId<SVGCircleElement>('pomo-ring');
  const knob = byId<SVGGElement>('pomo-dial-knob');
  const steps = currentSteps();
  const stepIdx = Math.max(0, steps.indexOf(selectedMinutes));

  let ratio = 1;
  if (running || remainingSeconds < totalSeconds) {
    ratio = totalSeconds > 0 ? Math.max(0, Math.min(1, remainingSeconds / totalSeconds)) : 0;
  } else {
    ratio = (stepIdx + 1) / steps.length;
  }

  const isIdle = !running && remainingSeconds === totalSeconds;
  const ticksEl = byId('pomo-dial-ticks');
  const dialSvgEl = byId('pomo-dial-svg');

  if (ring) {
    ring.style.strokeDasharray = String(RING_CIRCUMFERENCE);
    ring.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - ratio));
    ring.style.stroke = mode === 'focus' ? '#fb7185' : '#34d399';
    ring.classList.toggle('pomo-ring-active', running && mode === 'focus');
    ring.classList.toggle('pomo-ring-active-break', running && mode === 'break');
  }

  if (ticksEl) {
    ticksEl.classList.toggle('pomo-dial-hidden', !isIdle);
  }
  if (dialSvgEl) {
    dialSvgEl.classList.toggle('cursor-pointer', isIdle);
    dialSvgEl.classList.toggle('cursor-default', !isIdle);
  }

  if (knob) {
    const pos = polarToCartesian(ratio * 360, RING_RADIUS);
    const circles = knob.querySelectorAll('circle');
    circles.forEach((c) => {
      c.setAttribute('cx', pos.x.toFixed(1));
      c.setAttribute('cy', pos.y.toFixed(1));
    });
    knob.classList.toggle('pomo-dial-hidden', !isIdle);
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
    setText('pomo-status-text', de ? 'Ring drehen für Zeit' : '拖动圆环拨盘调时长');
    if (startBtn) {
      startBtn.innerHTML = `▶ <span id="ui-btn-start">${de ? 'Start' : '开始'}</span>`;
    }
  }
  renderDialTicks();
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
  setText('ui-anti-exit-tip', de ? '⚠️ Seite während des Fokus nicht verlassen, sonst gilt die Runde als fehlgeschlagen!' : '⚠️ 专注期间请勿退出或切后台，否则本轮判定失败并扣金币！');
  setText('ui-today-title', de ? '🍅 Heutige Fokus-Bilanz' : '🍅 今日番茄收获');
  setText('ui-today-sub', de ? 'Jede abgeschlossene Fokus-Einheit zählt' : '每完成一个专注周期自动累计');
  setText('ui-stat-count-lbl', de ? 'Pomodoros' : '个番茄');
  setText('ui-stat-mins-lbl', de ? 'Minuten' : '分钟');
  setText('ui-recent-title', de ? '📋 Letzte Fokus-Einträge' : '📋 最近专注记录');
  setText('ui-goto-checkin', de ? 'Zu den Aufgaben →' : '去每日任务打卡 →');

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
  playFailSound();
  renderTimerVisual();
  renderStats();
  renderRecentLogs();
  renderFailLogsModal();
}

function stopTick(): void {
  if (tickTimer) {
    clearInterval(tickTimer);
    tickTimer = null;
  }
  clearHiddenGrace();
  releaseWakeLock();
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

  const penalty = isRewardEligibleSession() ? Math.max(0, Number(rewardPlan.penaltyCoins) || 0) : 0;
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
  recentLogs.unshift({
    id: entry.id,
    ts: entry.ts,
    taskLabel: taskLabel || (lang === 'de' ? 'Fokus' : '专注'),
    minutes: selectedMinutes,
    status: 'fail',
    coinsDelta: -penalty,
  });
  recentLogs = recentLogs.slice(0, 30);
  pendingFailModal = true;
  currentBalance = Math.max(0, currentBalance - penalty);

  try {
    localStorage.setItem(PENDING_FAIL_STORAGE_KEY, '1');
  } catch {
    // ignore
  }

  renderTimerVisual();
  renderStats();
  renderRecentLogs();
  renderFailLogsModal();
  void persistStats();
  void syncFailureToMainState(entry);
}

function setMode(nextMode: PomoMode): void {
  stopContinuousAlarm();
  if (mode === 'focus' && running && nextMode !== 'focus') {
    triggerFocusFailure('mode_switch');
  }
  stopTick();
  mode = nextMode;
  selectedMinutes = mode === 'focus' ? 15 : 5;
  totalSeconds = selectedMinutes * 60;
  remainingSeconds = totalSeconds;
  failPenaltyTriggered = false;
  applyThemeAndI18n();
}

function setMinutes(mins: number): void {
  if (running) return;
  selectedMinutes = mins;
  totalSeconds = mins * 60;
  remainingSeconds = totalSeconds;
  failPenaltyTriggered = false;
  renderRewardPlanBanner();
  renderTimerVisual();
}

function pickStepFromPointer(clientX: number, clientY: number): void {
  if (running || remainingSeconds < totalSeconds) return;
  const svg = byId<SVGSVGElement>('pomo-dial-svg');
  if (!svg) return;
  const rect = svg.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const dx = clientX - cx;
  const dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  // Ignore clicks right in the center buttons area
  if (dist < rect.width * 0.26) return;
  let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  if (deg <= 0) deg += 360;
  const steps = currentSteps();
  let bestMins = steps[0];
  let bestDiff = Infinity;
  steps.forEach((m, idx) => {
    const target = stepAngleDeg(idx, steps.length);
    let diff = Math.abs(deg - target);
    if (diff > 180) diff = 360 - diff;
    if (diff < bestDiff) {
      bestDiff = diff;
      bestMins = m;
    }
  });
  if (bestMins !== selectedMinutes) {
    setMinutes(bestMins);
    playTickSound();
    pulseTimeDisplay();
  }
}

function finishCycle(): void {
  stopTick();
  remainingSeconds = 0;
  failPenaltyTriggered = false;
  startContinuousAlarm();
  const de = lang === 'de';
  if (mode === 'focus') {
    const today = todayKey();
    if (todayStats.date !== today) {
      todayStats = { date: today, completedCount: 0, totalMinutes: 0 };
    }
    todayStats.completedCount += 1;
    todayStats.totalMinutes += selectedMinutes;
    const taskLabel = (byId<HTMLInputElement>('inp-task-label')?.value || '').trim();
    const eligible = isRewardEligibleSession();
    recentLogs.unshift({
      id: `pomo_done_${Date.now()}`,
      ts: Date.now(),
      taskLabel: taskLabel || (de ? 'Fokus' : '专注'),
      minutes: selectedMinutes,
      status: 'done',
      coinsDelta: eligible ? Number(rewardPlan.rewardCoins) || 0 : 0,
    });
    recentLogs = recentLogs.slice(0, 30);
    if (eligible && (rewardPlan.rewardCoins > 0 || rewardPlan.rewardXp > 0)) {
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
    renderRecentLogs();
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
    playPauseSound();
    renderTimerVisual();
    return;
  }

  if (remainingSeconds <= 0) {
    remainingSeconds = totalSeconds;
  }
  stopContinuousAlarm();
  failPenaltyTriggered = false;
  clearHiddenGrace();
  running = true;
  endTimestamp = Date.now() + remainingSeconds * 1000;
  unlockAlarmAudio();
  void requestWakeLock();
  playStartSound();
  pulseTimeDisplay();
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
  stopContinuousAlarm();
  if (mode === 'focus' && running) {
    triggerFocusFailure('reset');
  }
  stopTick();
  remainingSeconds = totalSeconds;
  failPenaltyTriggered = false;
  playResetSound();
  pulseTimeDisplay();
  renderTimerVisual();
}

function checkPendingFailOnReturn(): void {
  try {
    if (localStorage.getItem(PENDING_FAIL_STORAGE_KEY) === '1') {
      pendingFailModal = true;
    }
  } catch {
    // ignore
  }
  if (pendingFailModal) {
    renderFailLogsModal();
  }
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
  if (Array.isArray(saved?.recentLogs)) {
    recentLogs = saved.recentLogs.slice(0, 30);
  }
  if (saved?.pendingFailModal) {
    pendingFailModal = true;
  }
  checkPendingFailOnReturn();

  const dialSvg = byId<SVGSVGElement>('pomo-dial-svg');
  if (dialSvg) {
    dialSvg.addEventListener('pointerdown', (e) => {
      if (running) return;
      draggingDial = true;
      dialSvg.setPointerCapture(e.pointerId);
      pickStepFromPointer(e.clientX, e.clientY);
    });
    dialSvg.addEventListener('pointermove', (e) => {
      if (!draggingDial || running) return;
      pickStepFromPointer(e.clientX, e.clientY);
    });
    const stopDrag = () => {
      draggingDial = false;
    };
    dialSvg.addEventListener('pointerup', stopDrag);
    dialSvg.addEventListener('pointercancel', stopDrag);
  }

  byId('btn-mode-focus')?.addEventListener('click', () => setMode('focus'));
  byId('btn-mode-break')?.addEventListener('click', () => setMode('break'));
  byId('btn-pomo-start')?.addEventListener('click', toggleStartPause);
  byId('btn-pomo-reset')?.addEventListener('click', resetTimer);
  byId('btn-stop-alarm')?.addEventListener('click', () => stopContinuousAlarm());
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
    if (!next) stopContinuousAlarm();
    if (next) playChime();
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
    if (document.hidden) {
      if (running && isRewardEligibleSession()) {
        if (!hiddenSinceTs) hiddenSinceTs = Date.now();
        if (!hiddenGraceTimer) {
          hiddenGraceTimer = setTimeout(() => {
            hiddenGraceTimer = null;
            if (document.hidden && running && isRewardEligibleSession()) {
              triggerFocusFailure('tab_hidden');
            }
          }, HIDDEN_GRACE_MS);
        }
      }
      return;
    }

    // Returned to foreground
    const elapsedHidden = hiddenSinceTs > 0 ? Date.now() - hiddenSinceTs : 0;
    clearHiddenGrace();
    if (running && isRewardEligibleSession() && elapsedHidden >= HIDDEN_GRACE_MS) {
      triggerFocusFailure('tab_hidden');
      return;
    }
    if (running) {
      void requestWakeLock();
    }
    checkPendingFailOnReturn();
  });

  window.addEventListener('focus', () => {
    checkPendingFailOnReturn();
  });

  window.addEventListener('pagehide', () => {
    if (running && isRewardEligibleSession()) {
      triggerFocusFailure('page_hide');
    }
  });

  window.addEventListener('beforeunload', (e) => {
    if (running && isRewardEligibleSession()) {
      triggerFocusFailure('page_leave');
      e.preventDefault();
      e.returnValue = '';
    }
  });

  applyThemeAndI18n();
}

void init();
