import '@styles/app.css';
import {
  GrowthCore,
  GrowthThemes,
  escapeHtml,
  getLocalDateStr,
  registerServiceWorker,
  showToast,
  type ChallengeChecklistItem,
  type ChallengeMilestone,
  type ChallengeState,
  type MainState,
} from '@core/index';

registerServiceWorker();

const CHALLENGE_LOCAL_KEY = 'accompanying_mod_challenge_v1';

const DEFAULT_CHECKLIST: ChallengeChecklistItem[] = [
  { id: 'chk1', icon: '✏️', zh: '铅笔盒清空桌面，铅笔削好、橡皮尺子归位', de: 'Federmäppchen komplett einräumen' },
  { id: 'chk2', icon: '📂', zh: '今日作业与老师通知单放入专用文件夹', de: 'Hausaufgaben & Elternbriefe in die Mappe' },
  { id: 'chk3', icon: '📚', zh: '对照明日课表装好课本，书包拉链拉好放玄关', de: 'Stundenplan prüfen & Ranzen bereitstellen' },
  { id: 'chk4', icon: '🍶', zh: '水壶与餐盒拿出清洗放到厨房台面', de: 'Trinkflasche & Brotdose in die Küche' },
];

const DEFAULT_MILESTONES: ChallengeMilestone[] = [
  { day: 7, titleZh: '第1周：睡前打包小能手', titleDe: 'Woche 1: Abend-Packprofi', rewardZh: '周末自选电影夜 + 20金币', rewardDe: 'Filmabend am Wochenende + 20 Münzen', bonusPts: 20, claimed: false },
  { day: 14, titleZh: '第2周：文具归位零遗漏', titleDe: 'Woche 2: Null-Vergessen-Meister', rewardZh: '心愿小盲盒 + 40金币', rewardDe: 'Überraschungsbox + 40 Münzen', bonusPts: 40, claimed: false },
  { day: 21, titleZh: '第3周：自主闭环大满贯', titleDe: 'Woche 3: Ordnungs-Champion', rewardZh: '终极心愿大奖 + 80金币', rewardDe: 'Großer Wunschpreis + 80 Münzen', bonusPts: 80, claimed: false },
];

function createDefaultChallenge(): ChallengeState {
  return {
    active: false,
    titleZh: '21天书包与文具自主整理特训营',
    titleDe: '21-Tage Ranzen- & Ordnung-Challenge',
    totalDays: 21,
    dailyPts: 5,
    dailyXp: 10,
    completedDates: [],
    checklist: DEFAULT_CHECKLIST.map((item) => ({ ...item })),
    milestones: DEFAULT_MILESTONES.map((item) => ({ ...item })),
  };
}

let mainState: MainState = {
  theme: 'dragon',
  lang: 'zh',
  childName: '小勇士',
  balance: 0,
  xp: 0,
};

let chData: ChallengeState = createDefaultChallenge();
const checkedIds = new Set<string>();

function byId<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

function setText(id: string, text: string): void {
  const el = byId(id);
  if (el) el.textContent = text;
}

function toggleCheckItem(id: string): void {
  const todayStr = getLocalDateStr();
  if ((chData.completedDates || []).includes(todayStr)) return;
  if (checkedIds.has(id)) checkedIds.delete(id);
  else checkedIds.add(id);
  renderChecklist();
}

function renderChecklist(): void {
  const isDe = mainState.lang === 'de';
  const items = Array.isArray(chData.checklist) ? chData.checklist : DEFAULT_CHECKLIST;
  const todayStr = getLocalDateStr();
  const alreadyDone = (chData.completedDates || []).includes(todayStr);

  if (alreadyDone) {
    items.forEach((it) => checkedIds.add(it.id));
  }

  setText('ui-check-counter', `${checkedIds.size} / ${items.length}`);

  const listEl = byId('ui-checklist-items');
  if (listEl) {
    listEl.innerHTML = items
      .map((it) => {
        const isChecked = checkedIds.has(it.id);
        const safeId = escapeHtml(it.id);
        const label = escapeHtml(isDe ? it.de || it.zh : it.zh);
        return `
          <div data-check-id="${safeId}" class="pill-surface rounded-2xl p-3 flex items-center gap-3 cursor-pointer transition ${
            isChecked ? 'border-emerald-400/60 bg-emerald-950/30' : 'hover:border-amber-400/50'
          }">
            <div class="w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
              isChecked
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-900 border border-white/20 text-transparent'
            }">
              ✓
            </div>
            <span class="text-xl shrink-0">${escapeHtml(it.icon || '✅')}</span>
            <div class="text-xs font-bold ${
              isChecked ? 'text-emerald-200 line-through opacity-85' : 'text-white'
            }">
              ${label}
            </div>
          </div>
        `;
      })
      .join('');
  }

  const btn = byId<HTMLButtonElement>('btn-complete-today');
  if (btn) {
    if (alreadyDone) {
      btn.disabled = true;
      btn.textContent = isDe
        ? '✅ Heute bereits abgeschlossen! Super!'
        : '✅ 今日整理挑战已完成！太棒啦！';
      btn.className =
        'w-full py-3.5 rounded-2xl bg-emerald-500/25 border border-emerald-400/50 text-emerald-300 font-black text-sm cursor-default';
    } else {
      btn.disabled = false;
      btn.textContent = isDe
        ? '🎉 Alles ordentlich! Jetzt einchecken'
        : '🎉 我已全部整理好，完成今日打卡！';
      btn.className =
        'w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 font-black text-sm shadow-lg active:scale-95 transition';
    }
  }
}

function renderAll(): void {
  const theme = GrowthThemes.get(mainState.theme);
  const isDe = mainState.lang === 'de';
  const unit = isDe ? theme.currencyUnit.de : theme.currencyUnit.zh;
  document.body.className = `accompanying-shell ${theme.bodyClass || ''} pb-16`;
  document.title = isDe
    ? 'Accompanying · Spezial-Challenge'
    : 'Accompanying · Spezial-Challenge / 自主习惯特训营';

  setText('ui-back', isDe ? 'Startseite' : '返回看板');
  setText('ui-header-title', isDe ? '🎒 Spezial-Challenge' : '🎒 书包整理挑战营');
  setText(
    'ui-header-sub',
    isDe ? 'Jeden Abend prüfen · Gute Gewohnheiten aufbauen' : '每晚自主核对 · 养成终身好习惯'
  );
  setText('ui-lang', isDe ? '中文' : 'DE');
  setText('ui-badge', isDe ? 'Intensiv-Training' : '限时习惯特训营');
  setText('ui-days-lbl', isDe ? 'Geschafft' : '累计打卡');

  const checklistTitle = byId('ui-checklist-title');
  if (checklistTitle) {
    checklistTitle.innerHTML = isDe
      ? '<span>📋</span> <span>Heutige Abend-Checkliste</span>'
      : '<span>📋</span> <span>今日睡前自主检查清单</span>';
  }
  setText(
    'ui-checklist-sub',
    isDe
      ? 'Alle Punkte abhaken und unten einchecken (oder Smart-Button drücken)'
      : '全部核对打钩后，点击下方按钮完成今日打卡（也可按桌面智能按钮）'
  );
  setText(
    'ui-ha-status-lbl',
    isDe
      ? '🏠 Home Assistant Smart-Button / NFC bereit'
      : '🏠 Home Assistant 智能书桌按钮 / NFC 联动已就绪'
  );
  setText('ui-sync-btn', isDe ? 'Aktualisieren' : '刷新状态');

  const msTitle = byId('ui-ms-title');
  if (msTitle) {
    msTitle.innerHTML = isDe
      ? '<span>🏆</span> <span>Etappen-Meilensteine & Preise</span>'
      : '<span>🏆</span> <span>阶段里程碑大奖（坚持解锁）</span>';
  }

  setText('ui-ch-title', isDe ? chData.titleDe || chData.titleZh : chData.titleZh);

  const totalDays = Math.max(7, Number(chData.totalDays) || 21);
  const doneArr = Array.isArray(chData.completedDates) ? chData.completedDates : [];
  const doneCount = doneArr.length;
  const pct = Math.min(100, Math.round((doneCount / totalDays) * 100));

  setText('ui-days-count', `${doneCount} / ${totalDays}`);
  setText('ui-pct-lbl', `${pct}%`);
  const fill = byId('ui-progress-fill');
  if (fill) fill.style.width = `${pct}%`;
  setText(
    'ui-reward-hint',
    isDe
      ? `✨ Täglich +${chData.dailyPts || 5} ${unit} · +${chData.dailyXp || 10} XP`
      : `✨ 每次完成 +${chData.dailyPts || 5} ${unit} · +${chData.dailyXp || 10} XP`
  );

  // 渲染天数方格墙
  const calGrid = byId('ui-calendar-grid');
  if (calGrid) {
    const msDays = new Set((chData.milestones || []).map((m) => Number(m.day)));
    let gridHtml = '';
    for (let d = 1; d <= totalDays; d++) {
      const isDone = d <= doneCount;
      const isMilestone = msDays.has(d);
      gridHtml += `
        <div class="aspect-square rounded-xl flex flex-col items-center justify-center text-xs font-black border ${
          isDone
            ? 'bg-emerald-500/30 border-emerald-400 text-emerald-200'
            : isMilestone
              ? 'bg-amber-500/15 border-amber-400/50 text-amber-300'
              : 'bg-slate-950/60 border-white/10 text-slate-400'
        }">
          <span>${isDone ? '⭐' : isMilestone ? '🎁' : d}</span>
        </div>
      `;
    }
    calGrid.innerHTML = gridHtml;
  }

  // 渲染里程碑
  const msList = byId('ui-milestones-list');
  if (msList) {
    const milestones = Array.isArray(chData.milestones) ? chData.milestones : DEFAULT_MILESTONES;
    msList.innerHTML = milestones
      .map((ms) => {
        const reached = doneCount >= Number(ms.day);
        const rwText = escapeHtml(isDe ? ms.rewardDe || ms.rewardZh : ms.rewardZh);
        const titleText = escapeHtml(isDe ? ms.titleDe || ms.titleZh : ms.titleZh);
        return `
          <div class="pill-surface rounded-2xl p-3 flex items-center justify-between gap-2 ${
            reached ? 'border-amber-400/60 bg-amber-500/15' : 'opacity-80'
          }">
            <div class="min-w-0">
              <div class="text-xs font-extrabold ${reached ? 'text-amber-300' : 'text-white'}">
                ${reached ? '🏆' : '🔒'} ${titleText}
              </div>
              <div class="text-[11px] text-slate-300 mt-0.5">${rwText}</div>
            </div>
            <span class="px-2.5 py-1 rounded-full text-[11px] font-black shrink-0 ${
              reached ? 'bg-emerald-500 text-slate-950' : 'bg-white/10 text-slate-300'
            }">
              ${reached ? (isDe ? 'Erreicht!' : '已解锁') : `${ms.day}${isDe ? 'T' : '天'}`}
            </span>
          </div>
        `;
      })
      .join('');
  }

  renderChecklist();
}

async function submitTodayChallenge(): Promise<void> {
  const isDe = mainState.lang === 'de';
  const items = Array.isArray(chData.checklist) ? chData.checklist : DEFAULT_CHECKLIST;
  if (checkedIds.size < items.length) {
    showToast(
      isDe
        ? 'Bitte zuerst alle Punkte der Checkliste abhaken!'
        : '请先逐项检查并勾选完所有整理清单哦！',
      'warn'
    );
    return;
  }

  const todayStr = getLocalDateStr();
  if (!Array.isArray(chData.completedDates)) chData.completedDates = [];
  if (chData.completedDates.includes(todayStr)) return;

  chData.completedDates.push(todayStr);
  chData.completedDates.sort();

  const gainPts = Number(chData.dailyPts) || 5;
  const gainXp = Number(chData.dailyXp) || 10;
  mainState.balance = (Number(mainState.balance) || 0) + gainPts;
  mainState.xp = (Number(mainState.xp) || 0) + gainXp;

  const doneCount = chData.completedDates.length;
  let extraMsg = '';
  if (Array.isArray(chData.milestones)) {
    for (const ms of chData.milestones) {
      if (doneCount >= Number(ms.day) && !ms.claimed) {
        ms.claimed = true;
        ms.claimedAt = Date.now();
        const bonus = Number(ms.bonusPts) || 0;
        mainState.balance += bonus;
        extraMsg = isDe
          ? ` · 🏆 Meilenstein-Bonus +${bonus}!`
          : ` · 🏆 解锁里程碑大奖 +${bonus}！`;
      }
    }
  }

  localStorage.setItem(CHALLENGE_LOCAL_KEY, JSON.stringify(chData));
  await GrowthCore.pushMainState(mainState);
  await GrowthCore.saveModuleData(
    'challenge',
    chData as unknown as Record<string, unknown>
  );

  renderAll();
  showToast(
    isDe
      ? `🎉 Check-in erfolgreich! +${gainPts}, +${gainXp} XP${extraMsg}`
      : `🎉 今日整理打卡成功！+${gainPts} 金币, +${gainXp} XP${extraMsg}`,
    'success'
  );
}

async function toggleLang(): Promise<void> {
  mainState.lang = mainState.lang === 'zh' ? 'de' : 'zh';
  await GrowthCore.pushMainState(mainState);
  renderAll();
}

async function pullChallengeData(): Promise<void> {
  const remote = await GrowthCore.pullMainState();
  if (remote) mainState = { ...mainState, ...remote };
  const mod = await GrowthCore.loadModuleData<ChallengeState | null>('challenge', null);
  if (mod) chData = { ...chData, ...mod };
}

async function syncFromCloud(): Promise<void> {
  await pullChallengeData();
  const isDe = mainState.lang === 'de';
  renderAll();
  showToast(isDe ? '☁️ Synchronisiert!' : '☁️ 已同步最新云端挑战进度！', 'success');
}

function bindEvents(): void {
  byId('btn-toggle-lang')?.addEventListener('click', () => void toggleLang());
  byId('btn-complete-today')?.addEventListener('click', () => void submitTodayChallenge());
  byId('ui-sync-btn')?.addEventListener('click', () => void syncFromCloud());

  byId('ui-checklist-items')?.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    const row = target?.closest<HTMLElement>('[data-check-id]');
    if (row?.dataset.checkId) {
      toggleCheckItem(row.dataset.checkId);
    }
  });
}

// Expose actions on window for compatibility
Object.assign(window, {
  toggleCheckItem,
  submitTodayChallenge,
  toggleLang,
  syncFromCloud,
});

async function init(): Promise<void> {
  bindEvents();

  const localCached = localStorage.getItem(CHALLENGE_LOCAL_KEY);
  if (localCached) {
    try {
      const parsed = JSON.parse(localCached) as Partial<ChallengeState>;
      chData = { ...chData, ...parsed };
    } catch {
      // ignore malformed cache
    }
  }

  await syncFromCloud();

  setInterval(() => {
    void (async () => {
      await pullChallengeData();
      renderAll();
    })();
  }, 25000);
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', () => void init());
} else {
  void init();
}
