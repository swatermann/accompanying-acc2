import '@styles/app.css';
import {
  DEFAULT_THRESHOLDS,
  GrowthCore,
  GrowthThemes,
  MAIN_STATE_KEY,
  escapeHtml,
  getLocalDateStr,
  getStageInfo,
  isSoundEnabled,
  playSound,
  registerServiceWorker,
  resolveCountdownTarget,
  setSoundEnabled,
  t,
  type ChallengeState,
  type CountdownItem,
  type CountdownModuleState,
  type MainState,
  type TaskItem,
} from '@core/index';

registerServiceWorker();

type TaskStatusCode = 'ready' | 'pending' | 'cooldown' | 'done' | 'offday';

interface TaskStatusInfo {
  code: TaskStatusCode;
  order: number;
  remainMs?: number;
}

let state: MainState = {
  theme: 'dragon',
  lang: 'zh',
  childName: '小勇士',
  balance: 0,
  xp: 0,
  stageThresholds: [...DEFAULT_THRESHOLDS],
  activeRelic: null,
  resonanceEggs: 0,
  tasks: [],
  taskLogs: {},
  pendingRequests: [],
  updatedAt: Date.now(),
};

let countdownItems: CountdownItem[] = [];
let challengeCache: ChallengeState = {
  active: false,
  titleZh: '21天书包与文具自主整理特训营',
  titleDe: '21-Tage Ranzen- & Ordnung-Challenge',
  totalDays: 21,
  dailyPts: 5,
  dailyXp: 10,
  completedDates: [],
};

// 独立双轨道无缝平滑轮播状态与 DOM 签名缓存（杜绝周期轮询导致的重置闪烁）
let tasksScrollY = 0;
let tasksPaused = false;
let tasksNeedLoop = false;
let lastTasksSignature = '';

let cdScrollY = 0;
let cdPaused = false;
let cdNeedLoop = false;
let lastCdSignature = '';

let lastHeroSignature = '';

function byId<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

function setText(id: string, text: string): void {
  const el = byId(id);
  if (el) el.textContent = text;
}

function playCelebrateSound(): void {
  playSound('ultimate', 1, state.theme);
}

function toggleDashboardAudio(): void {
  const next = !isSoundEnabled();
  setSoundEnabled(next);
  setText('dash-audio-icon', next ? '🔊' : '🔇');
  if (next) playCelebrateSound();
}

function tapStageAvatar(): void {
  const wrap = byId('dash-stage-wrap');
  if (wrap) {
    wrap.classList.remove('stage-tap-wobble');
    void wrap.offsetWidth;
    wrap.classList.add('stage-tap-wobble');
  }
  playCelebrateSound();
}

function getDateKeys(now = new Date()): { dateKey: string; dayOfWeek: number; dayOfMonth: number } {
  const dateKey = getLocalDateStr(now);
  const tmp = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayNum = tmp.getUTCDay() || 7;
  return { dateKey, dayOfWeek: dayNum, dayOfMonth: now.getDate() };
}

function getTaskStatus(task: TaskItem): TaskStatusInfo {
  const now = Date.now();
  const keys = getDateKeys(new Date(now));
  const pendingReq = (state.pendingRequests || []).find((r) => r.type === 'task' && r.itemId === task.id);
  if (pendingReq) return { code: 'pending', order: 2 };

  const log = (state.taskLogs || {})[task.id] || {};
  if (task.freqType === 'weekly') {
    const days = Array.isArray(task.weeklyDays) && task.weeklyDays.length ? task.weeklyDays : [1];
    if (!days.includes(keys.dayOfWeek)) return { code: 'offday', order: 5 };
    return log.dateKey === keys.dateKey && (log.count || 0) >= 1
      ? { code: 'done', order: 4 }
      : { code: 'ready', order: 1 };
  }
  if (task.freqType === 'monthly') {
    const dates = Array.isArray(task.monthlyDates) && task.monthlyDates.length ? task.monthlyDates : [1];
    if (!dates.includes(keys.dayOfMonth)) return { code: 'offday', order: 5 };
    return log.dateKey === keys.dateKey && (log.count || 0) >= 1
      ? { code: 'done', order: 4 }
      : { code: 'ready', order: 1 };
  }

  const limit = Math.max(1, Number(task.dailyLimit) || 1);
  const count = log.dateKey === keys.dateKey ? log.count || 0 : 0;
  if (count >= limit) return { code: 'done', order: 4 };

  const cooldownMs = (Number(task.cooldownHours) || 0) * 3600 * 1000;
  if (cooldownMs > 0 && count > 0 && log.lastApprovedTs && now - log.lastApprovedTs < cooldownMs) {
    return { code: 'cooldown', order: 3, remainMs: cooldownMs - (now - log.lastApprovedTs) };
  }
  return { code: 'ready', order: 1 };
}

function measureAndSyncLoop(
  viewportId: string,
  groupAId: string,
  groupBId: string,
  trackId: string,
  setNeedLoop: (v: boolean) => void,
  resetScrollFn: () => void
): void {
  const viewport = byId(viewportId);
  const groupA = byId(groupAId);
  const groupB = byId(groupBId);
  const track = byId(trackId);
  if (!viewport || !groupA || !groupB || !track) return;

  const singleHeight = groupA.offsetHeight;
  const viewHeight = viewport.clientHeight;
  if (singleHeight > viewHeight + 6 && viewHeight > 60) {
    setNeedLoop(true);
    groupB.classList.remove('hidden');
    viewport.classList.add('loop-mask');
  } else {
    setNeedLoop(false);
    groupB.classList.add('hidden');
    viewport.classList.remove('loop-mask');
    resetScrollFn();
    track.style.transform = 'translate3d(0, 0px, 0)';
  }
}

function renderTasksColumn(isDe: boolean, unit: string, mult: number, forceRebuild = false): void {
  let doneCount = 0;
  let activeCount = 0;
  const sorted = (state.tasks || [])
    .map((task) => {
      const st = getTaskStatus(task);
      if (st.code !== 'offday') activeCount++;
      if (st.code === 'done') doneCount++;
      return { task, st };
    })
    .sort((a, b) => a.st.order - b.st.order);

  // 特训营置顶优先权重逻辑（开启时纳入计分统计并置顶展示）
  const chActive = Boolean(challengeCache && challengeCache.active === true);
  const chDoneArr = Array.isArray(challengeCache.completedDates) ? challengeCache.completedDates : [];
  const chTodayDone = chDoneArr.includes(getLocalDateStr());
  const chTotalDays = Math.max(7, Number(challengeCache.totalDays) || 21);
  const chPts = Number(challengeCache.dailyPts) || 5;
  const chXp = Number(challengeCache.dailyXp) || 10;

  if (chActive) {
    activeCount += 1;
    if (chTodayDone) doneCount += 1;
  }

  const sig = `${isDe}|${unit}|${mult}|ch:${chActive}:${chDoneArr.length}:${chTotalDays}:${chTodayDone}:${challengeCache.titleZh}:${challengeCache.titleDe}:${chPts}:${chXp}|${sorted.map((x) => `${x.task.id}:${x.task.zh}:${x.task.de}:${x.task.pts}:${x.st.code}`).join(';')}`;
  if (!forceRebuild && sig === lastTasksSignature) return;
  lastTasksSignature = sig;

  // 更新置顶特训营卡片状态
  const pinnedEl = byId('dash-challenge-pinned');
  if (pinnedEl) {
    pinnedEl.classList.toggle('hidden', !chActive);
    if (chActive) {
      const pct = Math.min(100, Math.round((chDoneArr.length / chTotalDays) * 100));
      setText('dash-ch-tag', isDe ? 'FOKUS' : '特训置顶');
      setText(
        'dash-ch-title',
        isDe
          ? challengeCache.titleDe || challengeCache.titleZh
          : challengeCache.titleZh || '21天书包与文具自主整理特训营'
      );
      setText(
        'dash-ch-sub',
        isDe
          ? `Abend-Check · +${chPts} ${unit} · +${chXp} XP / Tag`
          : `睡前整理核对 · +${chPts} ${unit} · +${chXp} XP / 日`
      );
      setText('dash-ch-days', `${chDoneArr.length} / ${chTotalDays} ${isDe ? 'Tage' : '天'}`);
      const chBar = byId('dash-ch-bar');
      if (chBar) chBar.style.width = `${pct}%`;

      const statusEl = byId('dash-ch-status');
      if (statusEl) {
        if (chTodayDone) {
          statusEl.textContent = isDe ? '✅ Erledigt' : '✅ 今日已完成';
          statusEl.className =
            'inline-block mt-0.5 px-1.5 py-0.5 rounded bg-emerald-500/25 text-emerald-300 text-[10px] font-extrabold';
        } else {
          statusEl.textContent = isDe ? '⏳ Heute offen' : '⏳ 今日待打卡';
          statusEl.className =
            'inline-block mt-0.5 px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-200 text-[10px] font-extrabold animate-pulse';
        }
      }
    }
  }

  setText('dash-tasks-title', isDe ? 'Aufgaben-Status' : '今日打卡状态墙');
  setText('dash-tasks-loop-tag', isDe ? '🔄 Loop' : '🔄 轮播');
  setText('dash-done-ratio', `${doneCount} / ${activeCount}`);

  const readyTasks: string[] = [];
  if (chActive && !chTodayDone) {
    readyTasks.push(`🎒${isDe ? challengeCache.titleDe || challengeCache.titleZh : challengeCache.titleZh}`);
  }
  sorted
    .filter((x) => x.st.code === 'ready')
    .forEach((x) => {
      readyTasks.push(`${x.task.icon}${isDe ? x.task.de || x.task.zh : x.task.zh}`);
    });

  setText(
    'dash-pending-ticker',
    readyTasks.length > 0
      ? (isDe ? `Offen (${readyTasks.length}): ` : `待完成 (${readyTasks.length}项)：`) + readyTasks.join(' · ')
      : isDe
        ? '🎉 Alle Aufgaben erledigt!'
        : '🎉 今日所有任务已全部完成！'
  );

  const buildCard = ({ task, st }: { task: TaskItem; st: TaskStatusInfo }): string => {
    const finalPts = Math.round((Number(task.pts) || 5) * mult);
    const title = escapeHtml(isDe ? task.de || task.zh : task.zh);
    const icon = escapeHtml(task.icon || '✨');
    const unitSafe = escapeHtml(unit);

    let badgeHtml = '';
    if (st.code === 'ready') {
      badgeHtml = `<span class="px-2 py-0.5 rounded-lg bg-amber-500/25 border border-amber-400/50 text-amber-300 text-[11px] font-extrabold">${isDe ? 'Offen' : '待完成'}</span>`;
    } else if (st.code === 'pending') {
      badgeHtml = `<span class="px-2 py-0.5 rounded-lg bg-sky-500/25 text-sky-300 text-[11px] font-bold">⏳ ${isDe ? 'Prüfung' : '审核中'}</span>`;
    } else if (st.code === 'cooldown') {
      const hours = Math.ceil((st.remainMs || 0) / 3600000);
      badgeHtml = `<span class="px-2 py-0.5 rounded-lg bg-white/10 text-slate-300 text-[11px] font-bold">⏳ ${hours}h</span>`;
    } else if (st.code === 'done') {
      badgeHtml = `<span class="px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-[11px] font-bold">✅ ${isDe ? 'Erledigt' : '已完成'}</span>`;
    } else {
      badgeHtml = `<span class="px-2 py-0.5 rounded-lg bg-white/5 text-slate-400 text-[11px]">${isDe ? 'Pause' : '非今日'}</span>`;
    }

    return `
      <a href="/checkin.html" class="block rounded-2xl bg-slate-950/65 hover:bg-slate-900/80 border border-white/10 px-3 py-2.5 flex items-center justify-between gap-2 transition">
        <div class="flex items-center gap-2 min-w-0">
          <span class="text-xl shrink-0">${icon}</span>
          <div class="min-w-0">
            <div class="text-xs sm:text-sm font-bold text-white truncate">${title}</div>
            <div class="text-[11px] text-amber-300 font-semibold">+${finalPts} ${unitSafe} · +${task.pts} XP</div>
          </div>
        </div>
        <div class="shrink-0">${badgeHtml}</div>
      </a>
    `;
  };

  const singleHtml =
    sorted.length > 0
      ? sorted.map(buildCard).join('')
      : `<div class="text-center text-xs text-slate-400 py-8">${isDe ? 'Keine Aufgaben' : '暂无任务'}</div>`;

  const groupA = byId('dash-tasks-group-a');
  const groupB = byId('dash-tasks-group-b');
  if (groupA) groupA.innerHTML = singleHtml;
  if (groupB) groupB.innerHTML = singleHtml;

  requestAnimationFrame(() => {
    measureAndSyncLoop(
      'dash-tasks-viewport',
      'dash-tasks-group-a',
      'dash-tasks-group-b',
      'dash-tasks-track',
      (v) => {
        tasksNeedLoop = v;
      },
      () => {
        tasksScrollY = 0;
      }
    );
  });
}

function renderCountdownColumn(isDe: boolean, forceRebuild = false): void {
  const now = Date.now();
  const sorted = [...countdownItems].sort((a, b) => {
    const ta = resolveCountdownTarget(a, now);
    const tb = resolveCountdownTarget(b, now);
    const doneA = ta <= now;
    const doneB = tb <= now;
    if (doneA !== doneB) return doneA ? 1 : -1;
    return doneA ? tb - ta : ta - tb;
  });

  const sig = `${isDe}|${sorted.map((x) => `${x.id}:${x.icon}:${x.title}:${resolveCountdownTarget(x, now)}:${x.doneMsg || ''}`).join(';')}`;
  if (!forceRebuild && sig === lastCdSignature) return;
  lastCdSignature = sig;

  setText('dash-cd-title', isDe ? 'Meine Countdowns' : '重要日倒计时');
  setText('dash-cd-add-link', isDe ? '＋ Verwalten' : '＋ 管理');

  const nextUpcoming = sorted.find((x) => resolveCountdownTarget(x, now) > now);
  if (nextUpcoming) {
    const eff = resolveCountdownTarget(nextUpcoming, now);
    const days = Math.floor((eff - now) / 86400000);
    setText('dash-cd-next-label', `${nextUpcoming.icon || '⏳'} ${nextUpcoming.title}`);
    setText(
      'dash-cd-next-badge',
      days > 0 ? `${days}${isDe ? 'T' : '天'}` : isDe ? 'Heute!' : '就是今天！'
    );
  } else {
    setText('dash-cd-next-label', isDe ? '⏳ Alle Termine erreicht!' : '⏳ 期待的日子都已到来！');
    setText('dash-cd-next-badge', '🎉');
  }

  const buildCdCard = (item: CountdownItem): string => {
    const eff = resolveCountdownTarget(item, now);
    const diff = eff - now;
    const isDone = diff <= 0;
    const totalSec = Math.max(0, Math.floor(diff / 1000));
    const d = Math.floor(totalSec / 86400);
    const h = String(Math.floor((totalSec % 86400) / 3600)).padStart(2, '0');
    const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
    const s = String(totalSec % 60).padStart(2, '0');
    const doneLabel = item.doneMsg || 'COMPLETED';
    const timeStr = isDone
      ? escapeHtml(doneLabel)
      : d > 0
        ? `${d}${isDe ? 'T' : '天'} ${h}:${m}:${s}`
        : `${h}:${m}:${s}`;

    return `
      <a href="/countdown.html" class="block rounded-2xl ${isDone ? 'bg-emerald-950/60 border-emerald-400/50' : 'bg-slate-950/65 border-white/10'} hover:border-sky-400/50 border px-3 py-2.5 flex items-center justify-between gap-2 transition">
        <div class="flex items-center gap-2 min-w-0">
          <span class="text-xl shrink-0">${escapeHtml(item.icon || '⏳')}</span>
          <div class="min-w-0">
            <div class="text-xs sm:text-sm font-bold text-white truncate">${escapeHtml(item.title)}</div>
            <div class="text-[10px] text-slate-400 mt-0.5">${escapeHtml(new Date(eff).toLocaleDateString(isDe ? 'de-DE' : 'zh-CN'))}</div>
          </div>
        </div>
        <span data-live-target="${eff}" data-live-done="${escapeHtml(doneLabel)}" class="px-2.5 py-1 rounded-xl ${isDone ? 'bg-emerald-500/25 text-emerald-300 font-black' : 'bg-sky-500/20 text-sky-300 font-mono font-black'} text-xs shrink-0">
          ${timeStr}
        </span>
      </a>
    `;
  };

  const singleHtml =
    sorted.length > 0
      ? sorted.map(buildCdCard).join('')
      : `<a href="/countdown.html" class="block text-center text-xs text-slate-300 py-8">${isDe ? '＋ Countdown hinzufügen' : '＋ 点击添加倒计时'}</a>`;

  const groupA = byId('dash-cd-group-a');
  const groupB = byId('dash-cd-group-b');
  if (groupA) groupA.innerHTML = singleHtml;
  if (groupB) groupB.innerHTML = singleHtml;

  requestAnimationFrame(() => {
    measureAndSyncLoop(
      'dash-cd-viewport',
      'dash-cd-group-a',
      'dash-cd-group-b',
      'dash-cd-track',
      (v) => {
        cdNeedLoop = v;
      },
      () => {
        cdScrollY = 0;
      }
    );
  });
}

function renderDashboard(forceRebuild = false): void {
  const theme = GrowthThemes.get(state.theme);
  const isDe = state.lang === 'de';
  const unit = t(theme.currencyUnit, state.lang);
  const creds = GrowthCore.getCredentials();
  const info = getStageInfo(state.xp || 0, theme, state.stageThresholds);

  const heroSig = `${state.theme}|${state.lang}|${state.childName}|${state.balance}|${state.xp}|${info.stageNum}|${state.resonanceEggs || 0}|${JSON.stringify(state.activeRelic || null)}|${creds.room || ''}`;
  if (forceRebuild || heroSig !== lastHeroSignature) {
    lastHeroSignature = heroSig;
    document.body.className = `${theme.bodyClass || ''} accompanying-shell min-h-screen md:h-screen md:overflow-hidden p-3 sm:p-4 flex flex-col gap-3 max-w-7xl mx-auto`;
    setText('ui-back-btn', isDe ? 'Start' : '主页');
    setText('dash-emblem', theme.emblem);
    setText('dash-child-name', state.childName || '小勇士');
    setText(
      'dash-sync-badge',
      creds.room ? `● ${creds.room}` : isDe ? '● Lokal' : '● 本地实时'
    );
    setText('dash-currency-icon', theme.currencyIcon);
    setText('dash-currency-label', t(theme.currencyBalanceLabel, state.lang));
    setText('dash-balance', String(state.balance || 0));
    setText('dash-lang-btn', isDe ? '中文' : 'DE');
    setText('dash-audio-icon', isSoundEnabled() ? '🔊' : '🔇');

    const btnTheme = byId('btn-dash-theme');
    if (btnTheme) btnTheme.title = isDe ? 'Thema wechseln' : '切换主题';
    const btnAudio = byId('btn-dash-audio');
    if (btnAudio) btnAudio.title = isDe ? 'Ton ein/aus' : '音效开关';

    const nextTheme = GrowthThemes.getNextTheme(state.theme);
    setText('dash-theme-icon', nextTheme.emblem);

    const resIconMap: Record<string, string> = {
      hogwarts: '🪄',
      space: '🛸',
      football: '⚽',
      unicorn: '🌈',
      kungfupanda: '🥟',
      nezha: '🪷',
      dragon: '🥚',
    };
    setText('dash-stage-pill', isDe ? `Stufe ${info.stageNum} / 9` : `阶段 ${info.stageNum} / 9`);
    setText('dash-egg-pill', `${state.resonanceEggs || 0} / 7 ${resIconMap[state.theme] || '🥚'}`);

    const svgStage = byId('dash-svg-stage');
    if (svgStage) {
      svgStage.innerHTML =
        typeof theme.renderStageSvg === 'function'
          ? theme.renderStageSvg(info.stageNum, 'dash')
          : `<div class="text-6xl">${escapeHtml(theme.emblem)}</div>`;
    }

    setText('dash-partner-name', isDe ? info.stageData.de : info.stageData.zh);
    setText('dash-partner-desc', isDe ? info.stageData.descDe : info.stageData.descZh);
    setText('dash-goto-checkin', isDe ? 'Zum Check-in ➔' : '去打卡 ➔');

    const dashBuff = byId('dash-buff-overlay');
    if (dashBuff) {
      if (state.activeRelic && state.activeRelic.usesLeft > 0) {
        dashBuff.classList.remove('hidden');
        setText('dash-buff-xp', `+${state.activeRelic.bonusXp} XP`);
        setText('dash-buff-uses', `${state.activeRelic.usesLeft}x`);
      } else {
        dashBuff.classList.add('hidden');
      }
    }

    const progBar = byId('dash-prog-bar');
    if (info.nextMin !== null) {
      const need = Math.max(1, info.nextMin - info.curMin);
      const have = Math.max(0, Math.min(need, (state.xp || 0) - info.curMin));
      const pct = Math.min(100, Math.round((have / need) * 100));
      setText(
        'dash-prog-label',
        isDe ? `Stufe ${info.stageNum} ➔ ${info.stageNum + 1}` : `阶段 ${info.stageNum} ➔ ${info.stageNum + 1}`
      );
      setText('dash-xp-label', `${have} / ${need} XP`);
      if (progBar) progBar.style.width = `${pct}%`;
    } else {
      setText('dash-prog-label', 'MAX');
      setText('dash-xp-label', `${state.xp || 0} XP`);
      if (progBar) progBar.style.width = '100%';
    }
    setText('dash-total-xp', isDe ? `Gesamt ${state.xp || 0} XP` : `累计 ${state.xp || 0} XP`);
  }

  // 中栏：特训营置顶 + 今日打卡任务状态墙
  renderTasksColumn(isDe, unit, info.stageData.mult || 1.0, forceRebuild);

  // 右栏：Countdown 重要日倒计时
  renderCountdownColumn(isDe, forceRebuild);
}

function tickLiveCountdowns(): void {
  const now = Date.now();
  const isDe = state.lang === 'de';
  let needResort = false;

  document.querySelectorAll<HTMLElement>('[data-live-target]').forEach((el) => {
    const target = Number(el.getAttribute('data-live-target'));
    const doneLabel = el.getAttribute('data-live-done') || 'COMPLETED';
    const diff = target - now;
    if (diff <= 0) {
      if (el.textContent !== doneLabel) {
        needResort = true;
      }
      el.textContent = doneLabel;
      return;
    }
    const totalSec = Math.floor(diff / 1000);
    const d = Math.floor(totalSec / 86400);
    const h = String(Math.floor((totalSec % 86400) / 3600)).padStart(2, '0');
    const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
    const s = String(totalSec % 60).padStart(2, '0');
    el.textContent = d > 0 ? `${d}${isDe ? 'T' : '天'} ${h}:${m}:${s}` : `${h}:${m}:${s}`;
  });

  if (needResort) renderCountdownColumn(isDe, true);
}

// 精确基于第一组高度的无缝衔接循环滚动（GPU translate3d 零卡顿零闪烁）
function animationLoop(): void {
  const isLandscapeWide = window.innerWidth >= 768;
  if (!document.hidden && isLandscapeWide) {
    if (tasksNeedLoop && !tasksPaused) {
      const track = byId('dash-tasks-track');
      const groupA = byId('dash-tasks-group-a');
      const loopHeight = groupA ? groupA.offsetHeight : 0;
      if (track && loopHeight > 40) {
        tasksScrollY += 0.42;
        if (tasksScrollY >= loopHeight) tasksScrollY -= loopHeight;
        track.style.transform = `translate3d(0, -${tasksScrollY}px, 0)`;
      }
    }
    if (cdNeedLoop && !cdPaused) {
      const track = byId('dash-cd-track');
      const groupA = byId('dash-cd-group-a');
      const loopHeight = groupA ? groupA.offsetHeight : 0;
      if (track && loopHeight > 40) {
        cdScrollY += 0.38;
        if (cdScrollY >= loopHeight) cdScrollY -= loopHeight;
        track.style.transform = `translate3d(0, -${cdScrollY}px, 0)`;
      }
    }
  } else if (!isLandscapeWide) {
    const t1 = byId('dash-tasks-track');
    const t2 = byId('dash-cd-track');
    if (t1) t1.style.transform = 'none';
    if (t2) t2.style.transform = 'none';
  }
  requestAnimationFrame(animationLoop);
}

async function cycleTheme(): Promise<void> {
  const next = GrowthThemes.getNextTheme(state.theme);
  state.theme = next.id;
  playSound('coin', 1, state.theme);
  await GrowthCore.pushMainState(state);
  renderDashboard(true);
}

async function toggleLanguage(): Promise<void> {
  state.lang = state.lang === 'zh' ? 'de' : 'zh';
  await GrowthCore.pushMainState(state);
  renderDashboard(true);
}

async function syncAllData(playChimeOnChange = false): Promise<void> {
  const prevBal = state.balance;
  const prevXp = state.xp;
  const prevPending = (state.pendingRequests || []).length;
  const prevChDays = (challengeCache.completedDates || []).length;

  const [remoteMain, chMod, cdMod] = await Promise.all([
    GrowthCore.pullMainState(),
    GrowthCore.loadModuleData<ChallengeState | null>('challenge', null),
    GrowthCore.loadModuleData<CountdownModuleState | null>('countdown', null),
  ]);

  if (remoteMain) state = { ...state, ...remoteMain };
  if (chMod) challengeCache = { ...challengeCache, ...chMod };
  if (cdMod && Array.isArray(cdMod.items)) {
    countdownItems = cdMod.items;
  }

  renderDashboard(false);

  if (
    playChimeOnChange &&
    (state.balance !== prevBal ||
      state.xp !== prevXp ||
      (state.pendingRequests || []).length !== prevPending ||
      (challengeCache.completedDates || []).length !== prevChDays)
  ) {
    playCelebrateSound();
  }
}

function bindHoverPause(viewportId: string, setPaused: (v: boolean) => void): void {
  const vp = byId(viewportId);
  if (!vp) return;
  vp.addEventListener('mouseenter', () => setPaused(true));
  vp.addEventListener('mouseleave', () => setPaused(false));
  vp.addEventListener('touchstart', () => setPaused(true), { passive: true });
  vp.addEventListener(
    'touchend',
    () => {
      setTimeout(() => setPaused(false), 1800);
    },
    { passive: true }
  );
}

function updateClock(): void {
  const now = new Date();
  setText(
    'dash-clock',
    `${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')} ${now.toTimeString().slice(0, 8)}`
  );
}

function wireEvents(): void {
  byId('btn-dash-theme')?.addEventListener('click', () => {
    void cycleTheme();
  });
  byId('btn-dash-lang')?.addEventListener('click', () => {
    void toggleLanguage();
  });
  byId('btn-dash-audio')?.addEventListener('click', toggleDashboardAudio);
  byId('dash-stage-wrap')?.addEventListener('click', tapStageAvatar);

  bindHoverPause('dash-tasks-viewport', (v) => {
    tasksPaused = v;
  });
  bindHoverPause('dash-cd-viewport', (v) => {
    cdPaused = v;
  });

  window.addEventListener('resize', () => {
    measureAndSyncLoop(
      'dash-tasks-viewport',
      'dash-tasks-group-a',
      'dash-tasks-group-b',
      'dash-tasks-track',
      (v) => {
        tasksNeedLoop = v;
      },
      () => {
        tasksScrollY = 0;
      }
    );
    measureAndSyncLoop(
      'dash-cd-viewport',
      'dash-cd-group-a',
      'dash-cd-group-b',
      'dash-cd-track',
      (v) => {
        cdNeedLoop = v;
      },
      () => {
        cdScrollY = 0;
      }
    );
  });

  window.addEventListener('storage', (e: StorageEvent) => {
    if (
      e.key === MAIN_STATE_KEY ||
      e.key === 'accompanying_mod_countdown_v1' ||
      e.key === 'accompanying_mod_challenge_v1'
    ) {
      void syncAllData(true);
    }
  });
}

window.addEventListener('DOMContentLoaded', () => {
  GrowthCore.captureUrlCredentials();
  wireEvents();
  updateClock();

  setInterval(() => {
    updateClock();
    tickLiveCountdowns();
  }, 1000);

  setInterval(() => {
    void syncAllData(true);
  }, 4000);

  void syncAllData(false).then(() => {
    animationLoop();
  });
});
