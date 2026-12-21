import '@styles/app.css';
import {
  DEFAULT_THRESHOLDS,
  GrowthCore,
  GrowthThemes,
  MAIN_STATE_KEY,
  decodeSaveCode,
  encodeSaveCode,
  escapeHtml,
  extractJsonFromAiOutput,
  getLocalDateStr,
  readClipboardText,
  registerServiceWorker,
  showToast,
  toggleFullscreen,
  type ChallengeChecklistItem,
  type ChallengeState,
  type MainState,
  type PenaltyItem,
  type RewardItem,
  type SnapshotSummary,
  type TaskItem,
  type ThemeStage,
} from '@core/index';
import {
  COLLAPSIBLE_SECTIONS,
  DEFAULT_CHALLENGE,
  DEFAULT_PENALTIES,
  DEFAULT_REWARDS,
  DEFAULT_TASKS,
  buildHaYaml,
  createDefaultChallenge,
  getGateRiddles,
  getParentAiPrompt,
  type DiktatModuleCache,
  type GateType,
  type HanziModuleCache,
  type MathModuleCache,
} from './defaults';

registerServiceWorker();

const UNLOCKED_SESSION_KEY = 'accompanying_parent_unlocked';

let state: MainState = {
  theme: 'dragon',
  lang: 'zh',
  childName: '小勇士',
  parentPin: '',
  balance: 0,
  xp: 0,
  stageThresholds: [...DEFAULT_THRESHOLDS],
  relicMaxUses: 5,
  activeRelic: null,
  relicDailyClaims: {},
  resonanceSubCount: 0,
  resonanceEggs: 0,
  hallOfFame: [],
  tasks: [...DEFAULT_TASKS],
  rewards: [...DEFAULT_REWARDS],
  penalties: [...DEFAULT_PENALTIES],
  taskLogs: {},
  pendingRequests: [],
  rewardLogs: [],
};

let challengeCache: ChallengeState = createDefaultChallenge();
let currentGateType: GateType = 'math';
let currentGateAnswer = '';
let editingTaskId: string | null = null;
let editingRewardId: string | null = null;
let editingPenaltyId: string | null = null;
let editingCheckItemId: string | null = null;
let selectedWeeklyDays: number[] = [1, 3, 5];
let selectedMonthlyDates: number[] = [1];

let diktatModCache: DiktatModuleCache = {
  vocabList: [],
  customPassages: [],
  sessionLogs: [],
  bestTimeSeconds: 0,
  bestCompScore: 0,
  leaderboardOptIn: false,
};

let hanziModCache: HanziModuleCache = {
  customLessons: [],
  reviewLogs: [],
  bestCompScore: 0,
  leaderboardOptIn: false,
};

let mathModCache: MathModuleCache = {
  customSheets: [],
  sessionLogs: [],
  bestCompScore: 0,
  leaderboardOptIn: false,
};

function byId<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

function setText(id: string, text: string): void {
  const el = byId(id);
  if (el) el.textContent = text;
}

function setInputValue(id: string, value: string | number): void {
  const el = byId<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(id);
  if (el) el.value = String(value);
}

function getInputValue(id: string): string {
  const el = byId<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(id);
  return el ? el.value : '';
}

function escapeJsAttr(val: string): string {
  return String(val).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function toast(msg: string, tone: 'success' | 'warn' | 'info' = 'success'): void {
  showToast(msg, tone);
}

function copyText(text: string, fallbackEl?: HTMLInputElement | HTMLTextAreaElement | null): void {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).catch(() => {
      if (fallbackEl) {
        fallbackEl.select();
        document.execCommand('copy');
      }
    });
  } else if (fallbackEl) {
    fallbackEl.select();
    document.execCommand('copy');
  }
}

function toggleFullscreenMode(): void {
  toggleFullscreen(() => {
    toast(
      state.lang === 'de'
        ? 'Tipp: Zum Startbildschirm hinzufügen für Vollbild'
        : '提示：点击浏览器菜单「添加到主屏幕」可永久全屏无地址栏',
      'info'
    );
  });
}

type ParentTabId = 'review' | 'rules' | 'challenge' | 'system';
type RulesSubTabId = 'tasks' | 'rewards' | 'adjust';
type SubjectFilterId = 'all' | 'math' | 'diktat' | 'hanzi';

let activeParentTab: ParentTabId = 'review';
let activeRulesSubTab: RulesSubTabId = 'tasks';
let activeSubjectFilter: SubjectFilterId = 'all';

function switchParentTab(tab: ParentTabId, subTab?: RulesSubTabId): void {
  activeParentTab = tab;
  const tabs: ParentTabId[] = ['review', 'rules', 'challenge', 'system'];
  tabs.forEach((t) => {
    byId(`ptab-panel-${t}`)?.classList.toggle('hidden', t !== tab);
    const btn = byId(`ptab-btn-${t}`);
    if (btn) {
      btn.className =
        t === tab
          ? 'parent-tab-btn py-2 px-1.5 rounded-xl text-xs font-extrabold bg-amber-500 text-slate-950 flex items-center justify-center gap-1 relative'
          : 'parent-tab-btn py-2 px-1.5 rounded-xl text-xs font-bold text-slate-200 hover:bg-white/10 flex items-center justify-center gap-1 relative';
    }
  });
  if (tab === 'rules' && subTab) {
    switchRulesSubTab(subTab);
  }
}

function switchRulesSubTab(sub: RulesSubTabId): void {
  activeRulesSubTab = sub;
  const subs: RulesSubTabId[] = ['tasks', 'rewards', 'adjust'];
  const activeColors: Record<RulesSubTabId, string> = {
    tasks: 'bg-emerald-500 text-slate-950',
    rewards: 'bg-pink-500 text-slate-950',
    adjust: 'bg-sky-500 text-slate-950',
  };
  subs.forEach((s) => {
    byId(`rtab-panel-${s}`)?.classList.toggle('hidden', s !== sub);
    const btn = byId(`rtab-btn-${s}`);
    if (btn) {
      btn.className =
        s === sub
          ? `parent-tab-btn py-2 rounded-xl text-xs font-extrabold ${activeColors[s]} flex items-center justify-center gap-1`
          : 'parent-tab-btn py-2 rounded-xl text-xs font-bold text-slate-200 hover:bg-white/5 flex items-center justify-center gap-1';
    }
  });
}

function switchSubjectFilter(filter: SubjectFilterId): void {
  activeSubjectFilter = filter;
  (['all', 'math', 'diktat', 'hanzi'] as SubjectFilterId[]).forEach((f) => {
    const btn = byId(`subj-filter-${f}`);
    if (btn) {
      btn.className =
        f === filter
          ? 'parent-tab-btn py-1.5 rounded-lg text-xs font-extrabold bg-sky-500 text-slate-950'
          : 'parent-tab-btn py-1.5 rounded-lg text-xs font-bold text-slate-300 hover:bg-white/5';
    }
  });
  byId('subj-block-math')?.classList.toggle('hidden', filter !== 'all' && filter !== 'math');
  byId('subj-block-diktat')?.classList.toggle('hidden', filter !== 'all' && filter !== 'diktat');
  byId('subj-block-hanzi')?.classList.toggle('hidden', filter !== 'all' && filter !== 'hanzi');
}

function toggleSection(id: string, forceOpen: boolean | null = null): void {
  const el = byId(id);
  const chev = byId(`chev-${id}`);
  if (!el) return;
  const shouldOpen = forceOpen !== null ? forceOpen : el.classList.contains('hidden');
  el.classList.toggle('hidden', !shouldOpen);
  if (chev) chev.textContent = shouldOpen ? '▲' : '▼';
}

function expandOrCollapseAll(open: boolean): void {
  COLLAPSIBLE_SECTIONS.forEach((id) => toggleSection(id, open));
}

// ==================== 家长安全验证锁 ====================
function switchGateType(type: GateType): void {
  currentGateType = type;
  const isDe = state.lang === 'de';
  const hasPin = /^\d{4}$/.test(String(state.parentPin || ''));

  const tabPin = byId('gate-tab-pin');
  if (tabPin) {
    tabPin.classList.toggle('hidden', !hasPin);
    tabPin.textContent = isDe ? '🔑 4-stellige PIN' : '🔑 4位密码';
  }

  setText('gate-tab-math', isDe ? '🧮 Mathe' : '🧮 进阶算术');
  setText('gate-tab-chinese', isDe ? '📜 Rätsel' : '📜 诗词成语');

  (['pin', 'math', 'chinese'] as GateType[]).forEach((k) => {
    const btn = byId(`gate-tab-${k}`);
    if (!btn) return;
    btn.className = `${k === 'pin' && !hasPin ? 'hidden ' : ''}flex-1 py-1.5 rounded-xl text-xs font-bold ${
      type === k ? 'bg-amber-500 text-slate-950' : 'bg-white/10 text-slate-200'
    }`;
  });

  generateGateQuestion();
}

function generateGateQuestion(): void {
  const inp = byId<HTMLInputElement>('gate-answer-input');
  if (inp) inp.value = '';
  const isDe = state.lang === 'de';
  setText('gate-title', isDe ? '🔐 Eltern-Schutz' : '🔐 家长安全验证锁');
  setText('gate-back-link', isDe ? 'Zurück' : '返回看板');
  setText('gate-refresh-btn', isDe ? 'Neu' : '换一题');
  setText('gate-submit-btn', isDe ? 'Entsperren' : '验证进入后台');

  const refreshBtn = byId('gate-refresh-btn');

  if (currentGateType === 'pin' && /^\d{4}$/.test(String(state.parentPin || ''))) {
    currentGateAnswer = String(state.parentPin);
    if (inp) {
      inp.type = 'password';
      inp.inputMode = 'numeric';
      inp.maxLength = 4;
      inp.placeholder = isDe ? '4-stellige PIN...' : '输入 4 位数字密码...';
    }
    refreshBtn?.classList.add('hidden');
    setText(
      'gate-question-hint',
      isDe ? 'Bitte gib deine 4-stellige Eltern-PIN ein:' : '请输入已设置的 4 位数字管理密码：'
    );
    setText('gate-question-text', '• • • •');
    return;
  }

  if (inp) {
    inp.type = 'text';
    inp.inputMode = 'text';
    inp.removeAttribute('maxlength');
    inp.placeholder = isDe ? 'Antwort...' : '输入答案...';
  }
  refreshBtn?.classList.remove('hidden');

  if (currentGateType === 'math') {
    const a = 12 + Math.floor(Math.random() * 8);
    const b = 11 + Math.floor(Math.random() * 9);
    const c = 15 + Math.floor(Math.random() * 35);
    currentGateAnswer = String(a * b - c);
    setText(
      'gate-question-hint',
      isDe ? 'Bitte löse diese Rechenaufgabe:' : '请计算下列两位数混合运算：'
    );
    setText('gate-question-text', `${a} × ${b} − ${c} = ?`);
  } else {
    const riddles = getGateRiddles(isDe);
    const pick = riddles[Math.floor(Math.random() * riddles.length)];
    currentGateAnswer = pick.a;
    setText('gate-question-hint', isDe ? 'Wissensfrage für Eltern:' : '请补全括号中的汉字：');
    setText('gate-question-text', pick.q);
  }
}

function verifyParentGate(): void {
  const val = getInputValue('gate-answer-input').trim();
  if (val.toLowerCase() === currentGateAnswer.toLowerCase()) {
    sessionStorage.setItem(UNLOCKED_SESSION_KEY, '1');
    byId('parent-gate-overlay')?.classList.add('hidden');
    byId('parent-main-panel')?.classList.remove('hidden');
    renderAll();
  } else {
    toast(
      state.lang === 'de' ? '❌ Falsche Antwort / PIN!' : '❌ 验证答案或密码不正确，请重试！',
      'warn'
    );
    generateGateQuestion();
  }
}

function lockParentPanel(): void {
  sessionStorage.removeItem(UNLOCKED_SESSION_KEY);
  byId('parent-main-panel')?.classList.add('hidden');
  byId('parent-gate-overlay')?.classList.remove('hidden');
  switchGateType(/^\d{4}$/.test(String(state.parentPin || '')) ? 'pin' : 'math');
}

async function saveParentPin(): Promise<void> {
  const raw = getInputValue('input-parent-pin').trim();
  if (raw && !/^\d{4}$/.test(raw)) {
    toast(
      state.lang === 'de' ? 'Bitte genau 4 Ziffern eingeben!' : '请输入恰好 4 位数字密码！',
      'warn'
    );
    return;
  }
  state.parentPin = raw;
  await persist();
  renderAll();
  toast(
    raw
      ? state.lang === 'de'
        ? '🔑 4-stellige PIN gespeichert!'
        : '🔑 4 位管理密码已设置并同步云端！'
      : state.lang === 'de'
        ? 'PIN entfernt'
        : '已清除管理密码'
  );
}

async function clearParentPin(): Promise<void> {
  state.parentPin = '';
  setInputValue('input-parent-pin', '');
  await persist();
  renderAll();
  toast(state.lang === 'de' ? 'PIN gelöscht' : '已清除 4 位管理密码');
}

// ==================== 日期 / 成长阶段 / 持久化 ====================
function getDateKeys(now = new Date()): { dateKey: string; weekKey: string; monthKey: string } {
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
  return { dateKey, weekKey, monthKey };
}

function getStageInfoByXp(xp: number): { idx: number; stageNum: number; stageData: ThemeStage } {
  const thresholds = state.stageThresholds || DEFAULT_THRESHOLDS;
  let idx = 0;
  for (let i = 0; i < thresholds.length; i++) {
    if (xp >= thresholds[i]) idx = i;
  }
  const theme = GrowthThemes.get(state.theme);
  const stageData = theme.stages[idx] || theme.stages[0];
  return { idx, stageNum: idx + 1, stageData };
}

function cleanupExpiredRequests(): void {
  const now = Date.now();
  const maxAge = 24 * 3600 * 1000;
  if (!Array.isArray(state.pendingRequests)) state.pendingRequests = [];
  state.pendingRequests = state.pendingRequests.filter((req) => now - (req.createdAt || now) < maxAge);
}

async function persist(): Promise<void> {
  await GrowthCore.pushMainState(state);
}

// ==================== 主渲染 ====================
function renderAll(): void {
  cleanupExpiredRequests();
  const theme = GrowthThemes.get(state.theme);
  const isDe = state.lang === 'de';
  const unit = isDe ? theme.currencyUnit.de : theme.currencyUnit.zh;
  document.body.className = `accompanying-shell ${theme.bodyClass || ''} pb-16`.replace(/\s+/g, ' ').trim();

  const creds = GrowthCore.getCredentials();
  setText('ui-back-home', isDe ? 'Start' : '返回看板');
  setText('ui-page-title', isDe ? '🛡️ Eltern-Zentrale' : '🛡️ 中央家长管理面板');
  setText(
    'ui-room-info',
    creds.room
      ? `${isDe ? 'Raum' : '已绑定空间'}: ${creds.room}`
      : isDe
        ? 'Lokalmodus'
        : '本地离线模式'
  );
  setText('ui-lang-btn', isDe ? '中文' : 'DE');
  setText('ui-bulk-btn', isDe ? 'KI-Setup' : 'AI 配置');
  setText('ui-kpi-pending-lbl', isDe ? 'Offene Anträge' : '待审打卡');
  setText('ui-kpi-unrated-lbl', isDe ? 'Offene Fächer' : '待评学科');
  setText('ui-kpi-balance-lbl', isDe ? 'Guthaben / XP' : '余额 / XP');
  setText('ui-ptab-review', isDe ? 'Prüfen' : '审核');
  setText('ui-ptab-rules', isDe ? 'Aufgaben' : '任务激励');
  setText('ui-ptab-challenge', isDe ? 'Challenge' : '挑战联动');
  setText('ui-ptab-system', isDe ? 'System' : '档案数据');
  setText('ui-rtab-tasks', isDe ? 'Aufgaben' : '打卡任务');
  setText('ui-rtab-rewards', isDe ? 'Belohnungen' : '奖励警钟');
  setText('ui-rtab-adjust', isDe ? 'Korrektur' : '余额修正');
  setText('subj-filter-all', isDe ? 'Alle' : '全部');
  setText('subj-filter-math', isDe ? '🧮 Mathe' : '🧮 数学');
  setText('subj-filter-diktat', isDe ? '✍️ Diktat' : '✍️ 德语');
  setText('subj-filter-hanzi', isDe ? '🀄 Hanzi' : '🀄 中文');

  // 1. 待审核列表
  setText('ui-pending-title', isDe ? 'Offene Anfragen' : '待审核打卡与兑换申请');
  const pending = state.pendingRequests || [];
  setText('pending-count-badge', String(pending.length));
  setText('kpi-pending-num', String(pending.length));
  const approveAllBtn = byId('btn-approve-all');
  if (approveAllBtn) {
    approveAllBtn.classList.toggle('hidden', pending.length < 2);
    approveAllBtn.textContent = isDe ? `✅ Alle ${pending.length} annehmen` : `✅ 一键全部通过 (${pending.length})`;
  }
  const pendingBox = byId('pending-list');
  if (pendingBox) {
    if (pending.length === 0) {
      pendingBox.innerHTML = `<div class="text-xs text-slate-400 text-center py-2">${
        isDe ? 'Keine offenen Anfragen.' : '当前没有待审核的申请'
      }</div>`;
    } else {
      const now = Date.now();
      pendingBox.innerHTML = pending
        .map((req) => {
          const remainH = Math.max(
            1,
            Math.ceil((24 * 3600000 - (now - (req.createdAt || now))) / 3600000)
          );
          const isReward = req.type === 'reward';
          const xpVal = req.bonusXp ?? req.xp ?? 0;
          const relicTag = req.relicBonus && req.relicBonus > 0 ? ` (+${req.relicBonus})` : '';
          const reqIdJs = escapeJsAttr(req.id);
          return `
            <div class="pill-surface rounded-xl p-3 flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0 flex-1">
                <span class="text-xl shrink-0">${escapeHtml(req.icon || '⭐')}</span>
                <div class="min-w-0">
                  <div class="text-xs font-bold text-white truncate">${escapeHtml(
                    isDe ? req.titleDe || req.titleZh : req.titleZh
                  )}</div>
                  <div class="text-[11px] ${isReward ? 'text-pink-300' : 'text-amber-300'} font-semibold">
                    ${
                      isReward
                        ? `-${req.pts} ${escapeHtml(unit)}`
                        : `+${req.pts} ${escapeHtml(unit)} · +${xpVal} XP${relicTag}`
                    } · ⏳ ${remainH}h
                  </div>
                </div>
              </div>
              <div class="flex gap-1.5 shrink-0">
                <button type="button" onclick="approveRequest('${reqIdJs}')" class="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-black text-xs active:scale-95">${
                  isDe ? 'OK' : '通过'
                }</button>
                <button type="button" onclick="rejectRequest('${reqIdJs}')" class="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold text-xs active:scale-95">${
                  isDe ? 'Nein' : '拒绝'
                }</button>
              </div>
            </div>
          `;
        })
        .join('');
    }
  }

  // 2. 挑战营
  renderChallengeAdminSection();

  // 3. 学科记录
  setText(
    'ui-subjects-panel-title',
    isDe ? 'Fächer-Bewertung & Ranglisten' : '学科记录补评星级与云端排行'
  );
  const unratedCount =
    (mathModCache.sessionLogs || []).filter((x) => !((Number(x.parentStars ?? x.stars) || 0) > 0))
      .length +
    (diktatModCache.sessionLogs || []).filter((x) => !(Number(x.parentStars) > 0)).length +
    (hanziModCache.reviewLogs || []).filter((x) => !((Number(x.stars ?? x.parentStars) || 0) > 0))
      .length;
  const unratedBadge = byId('subjects-unrated-badge');
  setText('kpi-unrated-num', String(unratedCount));
  const totalReviewBadge = pending.length + unratedCount;
  const ptabBadge = byId('ptab-badge-review');
  if (ptabBadge) {
    ptabBadge.textContent = String(totalReviewBadge);
    ptabBadge.classList.toggle('hidden', totalReviewBadge === 0);
  }
  if (unratedBadge) {
    unratedBadge.textContent = isDe ? `${unratedCount} Offen` : `${unratedCount} 待评`;
    unratedBadge.className =
      unratedCount > 0
        ? 'px-2 py-0.5 rounded-full bg-amber-500/25 text-amber-300 text-[10px] font-extrabold'
        : 'px-2 py-0.5 rounded-full bg-white/10 text-slate-300 text-[10px] font-bold';
  }
  renderMathLogsSection();
  renderDiktatLogsSection();
  renderHanziLogsSection();

  // 4. 数值校准
  setText('ui-adjust-title', isDe ? 'Guthaben & XP korrigieren' : '金币余额与累计 XP 修正');
  setText('ui-bal-label', isDe ? `Guthaben (${unit})` : `当前${unit}余额`);
  setText('ui-xp-label', isDe ? 'Gesamt-XP' : '累计成长 XP');
  const adjReasonInput = byId<HTMLInputElement>('input-adjust-reason');
  if (adjReasonInput) adjReasonInput.placeholder = isDe ? 'Notiz (optional)' : '备注原因（可选）';
  setText('ui-save-adjust-btn', isDe ? 'Speichern' : '保存修正并同步');
  setText('currency-badge', `${theme.currencyIcon} ${state.balance} · ${state.xp} XP`);
  setInputValue('input-balance', state.balance);
  setInputValue('input-xp', state.xp);

  // 5. 基础参数与 4 位 PIN 密码
  setText(
    'ui-profile-title',
    isDe ? 'Profil, 4-stellige PIN & Stufen' : '孩子档案、4位安全密码与进化门槛'
  );
  const hasPin = /^\d{4}$/.test(String(state.parentPin || ''));
  const pinBadge = byId('pin-status-badge');
  if (pinBadge) {
    pinBadge.textContent = hasPin
      ? isDe
        ? 'PIN Aktiv'
        : 'PIN 已启用'
      : isDe
        ? 'Rechen-Lock'
        : '算术锁';
    pinBadge.className = hasPin
      ? 'px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold'
      : 'px-2 py-0.5 rounded-full bg-white/10 text-slate-300 text-[10px] font-bold';
  }
  setText(
    'ui-pin-lbl',
    isDe ? '🔑 4-stellige Eltern-PIN (Cloud-Sync)' : '🔑 家长管理台 4 位数字密码（云端同步）'
  );
  const pinInput = byId<HTMLInputElement>('input-parent-pin');
  if (pinInput) {
    pinInput.placeholder = isDe ? '4 Ziffern eingeben' : '输入4位数字 (留空不设密码)';
    pinInput.value = state.parentPin || '';
  }
  setText('ui-save-pin-btn', isDe ? 'PIN setzen' : '设置密码');
  const clearPinBtn = byId('btn-clear-pin');
  if (clearPinBtn) {
    clearPinBtn.classList.toggle('hidden', !hasPin);
    clearPinBtn.textContent = isDe ? 'Löschen' : '清除密码';
  }

  setText('ui-name-lbl', isDe ? 'Spitzname des Kindes' : '孩子昵称');
  setText('ui-save-name-btn', isDe ? 'OK' : '保存');
  setText('ui-relic-lbl', isDe ? 'Relikt-Nutzungen' : '圣物激活可用次数');
  setText('ui-save-relic-btn', isDe ? 'OK' : '应用');
  setInputValue('input-child-name', state.childName || '');
  setInputValue('input-relic-uses', state.relicMaxUses || 5);

  setText('ui-thresholds-title', isDe ? '🎚️ XP-Stufenschwellen' : '🎚️ 各成长阶段所需 XP 门槛');
  setText('ui-save-th-btn', isDe ? 'Speichern' : '保存门槛');
  const thContainer = byId('admin-stage-thresholds');
  if (thContainer) {
    thContainer.innerHTML = theme.stages
      .map(
        (st, idx) => `
        <div class="pill-surface rounded-xl p-2">
          <div class="text-[10px] text-slate-400 truncate">${
            isDe ? `Stufe ${st.stage}` : `阶段${st.stage}`
          }: ${escapeHtml(isDe ? st.de : st.zh)}</div>
          <div class="flex items-center gap-1 mt-1">
            <input id="stage-th-${idx}" type="number" min="0" value="${
              (state.stageThresholds || DEFAULT_THRESHOLDS)[idx] ?? DEFAULT_THRESHOLDS[idx]
            }" ${
              idx === 0 ? 'disabled' : ''
            } class="w-full px-2 py-1 rounded bg-slate-950 border border-white/10 text-xs text-amber-300 font-bold text-center" />
            <span class="text-[10px] text-slate-400">XP</span>
          </div>
        </div>
      `
      )
      .join('');
  }

  // 6. 任务管理
  setText('tasks-count-pill', String((state.tasks || []).length));
  if (!editingTaskId) {
    setText('task-form-title', isDe ? 'Aufgaben verwalten' : '打卡任务管理');
    setText('btn-save-task', isDe ? 'Aufgabe hinzufügen' : '添加到任务列表');
  }
  setText('btn-cancel-edit-task', isDe ? 'Abbrechen' : '取消编辑');
  const taskZhInput = byId<HTMLInputElement>('task-zh-input');
  if (taskZhInput) taskZhInput.placeholder = isDe ? 'Chinesisch' : '中文任务名';
  setText('opt-freq-daily', isDe ? 'Täglich' : '每日重复 / Täglich');
  setText('opt-freq-weekly', isDe ? 'Wöchentlich' : '每周重复 / Wöchentlich');
  setText('opt-freq-monthly', isDe ? 'Monatlich' : '每月重复 / Monatlich');
  setText('ui-freq-day-lbl', isDe ? 'Pro Tag' : '每天');
  setText('ui-freq-times-lbl', isDe ? '× · Pause' : '次 · 间隔');
  setText('ui-freq-hrs-lbl', isDe ? 'Std.' : '小时');

  const tasksListEl = byId('admin-tasks-list');
  if (tasksListEl) {
    tasksListEl.innerHTML = (state.tasks || [])
      .map((tk) => {
        const tkIdJs = escapeJsAttr(tk.id);
        return `
        <div class="pill-surface rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs">
          <div onclick="editTaskItem('${tkIdJs}')" class="truncate flex-1 cursor-pointer text-slate-200 hover:text-amber-300">
            ${escapeHtml(tk.icon)} ${escapeHtml(isDe ? tk.de || tk.zh : tk.zh)} <span class="text-amber-400 font-bold">(+${tk.pts})</span>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" onclick="editTaskItem('${tkIdJs}')" class="px-1.5 py-1 rounded bg-white/10 text-amber-300">✏️</button>
            <button type="button" onclick="deleteTaskItem('${tkIdJs}')" class="px-1.5 py-1 rounded bg-white/10 text-rose-300">🗑️</button>
          </div>
        </div>
      `;
      })
      .join('');
  }

  // 6.5 番茄钟奖励计划与失败记录
  const pomoPlan = state.pomodoroRewardPlan || {
    enabled: false,
    rewardCoins: 10,
    rewardXp: 15,
    penaltyCoins: 10,
    labelZh: '番茄专注奖励计划',
    labelDe: 'Pomodoro Belohnungsplan',
  };
  const pomoEnabledEl = byId<HTMLInputElement>('pomo-plan-enabled');
  const pomoCoinsEl = byId<HTMLInputElement>('pomo-reward-coins');
  const pomoXpEl = byId<HTMLInputElement>('pomo-reward-xp');
  const pomoPenaltyEl = byId<HTMLInputElement>('pomo-penalty-coins');
  if (pomoEnabledEl) pomoEnabledEl.checked = Boolean(pomoPlan.enabled);
  if (pomoCoinsEl) pomoCoinsEl.value = String(pomoPlan.rewardCoins ?? 10);
  if (pomoXpEl) pomoXpEl.value = String(pomoPlan.rewardXp ?? 15);
  if (pomoPenaltyEl) pomoPenaltyEl.value = String(pomoPlan.penaltyCoins ?? 10);
  setText('pomo-plan-title', isDe ? '🍅 Pomodoro Belohnungsplan & Fehlschläge' : '🍅 番茄钟奖励计划与失败记录');
  setText('ui-pomo-plan-enabled', isDe ? 'Aktiv (ab 15 Min. Fokus)' : '启用（仅 ≥15 分钟专注生效）');
  setText('ui-pomo-reward-coins', isDe ? 'Münzen' : '完成金币');
  setText('ui-pomo-reward-xp', isDe ? 'XP' : '完成 XP');
  setText('ui-pomo-penalty-coins', isDe ? 'Strafe' : '切出扣币');
  setText('btn-save-pomo-plan', isDe ? 'Pomodoro-Plan speichern' : '保存番茄钟奖励计划');
  const failListEl = byId('parent-pomo-fail-logs');
  if (failListEl) {
    const logs = Array.isArray(state.pomodoroFailLogs) ? state.pomodoroFailLogs : [];
    if (logs.length === 0) {
      failListEl.innerHTML = `<div class="text-slate-400 text-[11px]">${isDe ? 'Keine Fehlschläge' : '暂无历史失败记录'}</div>`;
    } else {
      failListEl.innerHTML = logs
        .slice(0, 12)
        .map((it) => {
          const dt = new Date(it.ts || Date.now()).toLocaleString(isDe ? 'de-DE' : 'zh-CN', {
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
          });
          return `<div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-950/60 border border-white/10">
            <span class="truncate text-slate-200">${dt} · ${escapeHtml(it.taskLabel || '专注')} (${escapeHtml(it.reason || 'leave')})</span>
            <span class="text-rose-300 font-mono shrink-0">-${Number(it.penaltyCoins) || 0}</span>
          </div>`;
        })
        .join('');
    }
  }

  // 7. 奖励与扣分
  setText('ui-rw-pen-title', isDe ? 'Wünsche & Regeln' : '许愿奖励 & 自律扣分规则');
  setText(
    'rw-pen-count-pill',
    `${(state.rewards || []).length} / ${(state.penalties || []).length}`
  );
  if (!editingRewardId) {
    setText('reward-form-title', isDe ? '🎁 Wunsch-Belohnungen' : '🎁 许愿宝库奖励');
    setText('btn-save-reward', isDe ? 'Wunsch hinzufügen' : '添加到许愿宝库');
  }
  setText('btn-cancel-edit-reward', isDe ? 'Abbrechen' : '取消编辑');
  const rewardZhInput = byId<HTMLInputElement>('reward-zh-input');
  if (rewardZhInput) rewardZhInput.placeholder = isDe ? 'Chinesisch' : '中文奖励';

  if (!editingPenaltyId) {
    setText('penalty-form-title', isDe ? '⚡ Abzugsregeln' : '⚡ 自律警钟扣分项');
    setText('btn-save-penalty', isDe ? 'Regel hinzufügen' : '添加到警钟规则');
  }
  setText('btn-cancel-edit-penalty', isDe ? 'Abbrechen' : '取消编辑');
  const penaltyZhInput = byId<HTMLInputElement>('penalty-zh-input');
  if (penaltyZhInput) penaltyZhInput.placeholder = isDe ? 'Chinesisch' : '中文规则';

  const rewardsListEl = byId('admin-rewards-list');
  if (rewardsListEl) {
    rewardsListEl.innerHTML = (state.rewards || [])
      .map((rw) => {
        const rwIdJs = escapeJsAttr(rw.id);
        return `
        <div class="pill-surface rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs">
          <div onclick="editRewardItem('${rwIdJs}')" class="truncate flex-1 cursor-pointer text-slate-200 hover:text-pink-300">
            ${escapeHtml(rw.icon)} ${escapeHtml(isDe ? rw.de || rw.zh : rw.zh)} <span class="text-pink-400 font-bold">(-${rw.cost})</span>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" onclick="editRewardItem('${rwIdJs}')" class="px-1.5 py-1 rounded bg-white/10 text-pink-300">✏️</button>
            <button type="button" onclick="deleteRewardItem('${rwIdJs}')" class="px-1.5 py-1 rounded bg-white/10 text-rose-300">🗑️</button>
          </div>
        </div>
      `;
      })
      .join('');
  }

  const penaltiesListEl = byId('admin-penalties-list');
  if (penaltiesListEl) {
    penaltiesListEl.innerHTML = (state.penalties || [])
      .map((p) => {
        const pIdJs = escapeJsAttr(p.id);
        return `
        <div class="pill-surface rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs">
          <div onclick="editPenaltyItem('${pIdJs}')" class="truncate flex-1 cursor-pointer text-slate-200 hover:text-rose-300">
            ${escapeHtml(p.icon)} ${escapeHtml(isDe ? p.de || p.zh : p.zh)} <span class="text-rose-400 font-bold">(-${p.cost})</span>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" onclick="editPenaltyItem('${pIdJs}')" class="px-1.5 py-1 rounded bg-white/10 text-rose-300">✏️</button>
            <button type="button" onclick="deletePenaltyItem('${pIdJs}')" class="px-1.5 py-1 rounded bg-white/10 text-rose-300">🗑️</button>
          </div>
        </div>
      `;
      })
      .join('');
  }

  // 8. 备份与快照
  setText(
    'ui-backup-title',
    isDe ? 'Cloud-Snapshots, Backup & KV' : '云端历史快照、存档码与 KV 空间压缩'
  );
  setText('ui-history-btn', isDe ? '🕰️ Cloud-Snapshots' : '🕰️ 云端历史快照');
  setText('ui-migrate-btn', isDe ? '📦 Migration' : '📦 数据迁移助手');
  setText('ui-copy-code-btn', isDe ? '📋 Backup-Code' : '📋 复制存档码');
  const importCodeInput = byId<HTMLInputElement>('import-code-input');
  if (importCodeInput) {
    importCodeInput.placeholder = isDe ? 'Backup-Code einfügen...' : '粘贴存档码恢复...';
  }
  setText('ui-restore-code-btn', isDe ? '📥 Laden' : '📥 恢复');
  setText('ui-prune-kv-btn', isDe ? '🧹 KV komprimieren' : '🧹 压缩 KV 空间（含旧快照）');
  setText('ui-reset-zero-btn', isDe ? 'Auf 0 setzen' : '一键清零');
}

// ==================== 限时习惯挑战营管理 ====================
function renderChallengeAdminSection(): void {
  const isDe = state.lang === 'de';
  const isActive = Boolean(challengeCache.active);

  setText(
    'ui-ch-admin-title',
    isDe ? 'Spezial-Challenge & Home Assistant' : '限时习惯挑战营 & Home Assistant'
  );

  const pill = byId('ch-status-pill');
  if (pill) {
    pill.textContent = isActive ? (isDe ? 'Aktiv' : '已开启') : isDe ? 'Aus' : '已关闭';
    pill.className = isActive
      ? 'px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold'
      : 'px-2 py-0.5 rounded-full bg-white/10 text-slate-300 text-[10px] font-bold';
  }

  const toggleBtn = byId('btn-toggle-challenge-active');
  if (toggleBtn) {
    toggleBtn.textContent = isActive
      ? isDe
        ? '✅ Aktiviert (Klicken zum Deaktivieren)'
        : '✅ 已开启 (点击关闭)'
      : isDe
        ? '🔒 Aus (Klicken zum Aktivieren)'
        : '🔒 已关闭 (点击开启)';
    toggleBtn.className = isActive
      ? 'px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black shadow transition'
      : 'px-3 py-1.5 rounded-xl bg-white/10 text-slate-300 text-xs font-black transition';
  }

  setText('ui-ch-preview-btn', isDe ? 'Vorschau ➔' : '孩子页 ➔');
  setText('ui-ch-ha-btn', isDe ? '🏠 HA-Setup' : '🏠 HA 接入');
  setText('ui-ch-name-zh-lbl', isDe ? 'Name (Chinesisch)' : '特训营名称 (中文)');
  setText('ui-ch-name-de-lbl', isDe ? 'Name (Deutsch)' : '特训营名称 (Deutsch)');
  setText('ui-ch-days-lbl', isDe ? 'Dauer' : '挑战周期');
  setText('opt-ch-21', isDe ? '21 Tage (3 Wo.)' : '21 天 (3周)');
  setText('opt-ch-28', isDe ? '28 Tage (4 Wo.)' : '28 天 (4周)');
  setText('opt-ch-35', isDe ? '35 Tage (5 Wo.)' : '35 天 (5周)');
  setText('ui-ch-pts-lbl', isDe ? 'Bonus/Tag' : '加速金币/日');
  setText('ui-ch-xp-lbl', isDe ? 'XP/Tag' : '加速 XP/日');
  setText('ui-ch-prog-lbl', isDe ? 'Abgeschlossene Tage' : '当前累计完成天数');
  setText('ui-ch-toggle-today', isDe ? '✅ Heute umschalten' : '✅ 补签/撤销今日');
  setText('ui-ch-reset-btn', isDe ? '🔄 Neustart' : '🔄 开启新一轮');
  setText('ui-ch-save-btn', isDe ? '💾 Speichern & Sync' : '💾 保存配置并同步云端');

  if (!editingCheckItemId) {
    setText('ch-chk-form-title', isDe ? '➕ Checklisten-Punkt' : '➕ 添加 / 修改睡前整理检查项');
    setText('btn-save-ch-chk', isDe ? 'Zur Checkliste hinzufügen' : '添加到检查清单');
  }
  setText('btn-cancel-edit-chk', isDe ? 'Abbrechen' : '取消编辑');
  const chkZhInput = byId<HTMLInputElement>('ch-chk-zh-input');
  if (chkZhInput) chkZhInput.placeholder = isDe ? 'Chinesisch' : '中文检查项';

  setInputValue('ch-title-zh', challengeCache.titleZh || DEFAULT_CHALLENGE.titleZh);
  setInputValue('ch-title-de', challengeCache.titleDe || DEFAULT_CHALLENGE.titleDe);
  setInputValue('ch-total-days', String(challengeCache.totalDays || 21));
  setInputValue('ch-daily-pts', challengeCache.dailyPts ?? 5);
  setInputValue('ch-daily-xp', challengeCache.dailyXp ?? 10);

  const doneCount = (challengeCache.completedDates || []).length;
  const totalDays = Number(challengeCache.totalDays) || 21;
  setText(
    'ch-progress-stat',
    isDe ? `${doneCount} / ${totalDays} Tage` : `${doneCount} / ${totalDays} 天`
  );

  const list = Array.isArray(challengeCache.checklist) ? challengeCache.checklist : [];
  const chkListEl = byId('admin-ch-checklist');
  if (chkListEl) {
    chkListEl.innerHTML = list
      .map((it) => {
        const itIdJs = escapeJsAttr(it.id);
        return `
        <div class="pill-surface rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs">
          <div onclick="editChallengeCheckItem('${itIdJs}')" class="truncate flex-1 cursor-pointer text-slate-200 hover:text-amber-300">
            ${escapeHtml(it.icon || '✅')} ${escapeHtml(isDe ? it.de || it.zh : it.zh)}
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" onclick="editChallengeCheckItem('${itIdJs}')" class="px-1.5 py-1 rounded bg-white/10 text-amber-300">✏️</button>
            <button type="button" onclick="deleteChallengeCheckItem('${itIdJs}')" class="px-1.5 py-1 rounded bg-white/10 text-rose-300">🗑️</button>
          </div>
        </div>
      `;
      })
      .join('');
  }
}

async function persistChallengeData(): Promise<void> {
  localStorage.setItem('accompanying_mod_challenge_v1', JSON.stringify(challengeCache));
  await GrowthCore.saveModuleData(
    'challenge',
    challengeCache as unknown as Record<string, unknown>
  );
}

async function toggleChallengeActive(): Promise<void> {
  challengeCache.active = !challengeCache.active;
  await persistChallengeData();
  renderChallengeAdminSection();
  toast(
    challengeCache.active
      ? state.lang === 'de'
        ? '✅ Spezial-Challenge aktiviert!'
        : '✅ 已开启限时习惯挑战营！'
      : state.lang === 'de'
        ? '🔒 Spezial-Challenge ausgeblendet'
        : '🔒 已关闭并隐藏挑战营'
  );
}

async function saveChallengeCheckItem(): Promise<void> {
  const icon = getInputValue('ch-chk-icon-input').trim() || '✅';
  const zh = getInputValue('ch-chk-zh-input').trim();
  const de = getInputValue('ch-chk-de-input').trim() || zh;
  if (!zh) {
    toast(state.lang === 'de' ? 'Bitte Text eingeben!' : '请输入检查项内容！', 'warn');
    return;
  }

  if (!Array.isArray(challengeCache.checklist)) challengeCache.checklist = [];
  if (editingCheckItemId) {
    const idx = challengeCache.checklist.findIndex((x) => x.id === editingCheckItemId);
    if (idx !== -1) {
      challengeCache.checklist[idx] = { id: editingCheckItemId, icon, zh, de };
    }
  } else {
    challengeCache.checklist.push({ id: `chk_${Date.now()}`, icon, zh, de });
  }
  resetCheckItemForm();
  await persistChallengeData();
  renderChallengeAdminSection();
  toast(state.lang === 'de' ? '✅ Checklisten-Punkt gespeichert!' : '✅ 检查项已保存！');
}

function editChallengeCheckItem(id: string): void {
  const it = (challengeCache.checklist || []).find((x) => x.id === id);
  if (!it) return;
  const isDe = state.lang === 'de';
  editingCheckItemId = id;
  setText('ch-chk-form-title', isDe ? '✏️ Punkt bearbeiten' : '✏️ 正在编辑检查项');
  byId('btn-cancel-edit-chk')?.classList.remove('hidden');
  setText('btn-save-ch-chk', isDe ? 'Änderung speichern' : '保存检查项修改');
  setInputValue('ch-chk-icon-input', it.icon || '✅');
  setInputValue('ch-chk-zh-input', it.zh || '');
  setInputValue('ch-chk-de-input', it.de || '');
}

function resetCheckItemForm(): void {
  const isDe = state.lang === 'de';
  editingCheckItemId = null;
  setText('ch-chk-form-title', isDe ? '➕ Checklisten-Punkt' : '➕ 添加 / 修改睡前整理检查项');
  byId('btn-cancel-edit-chk')?.classList.add('hidden');
  setText('btn-save-ch-chk', isDe ? 'Zur Checkliste hinzufügen' : '添加到检查清单');
  setInputValue('ch-chk-icon-input', '✏️');
  setInputValue('ch-chk-zh-input', '');
  setInputValue('ch-chk-de-input', '');
}

async function deleteChallengeCheckItem(id: string): Promise<void> {
  challengeCache.checklist = (challengeCache.checklist || []).filter((x) => x.id !== id);
  await persistChallengeData();
  renderChallengeAdminSection();
}

async function saveChallengeConfig(): Promise<void> {
  const titleZh = getInputValue('ch-title-zh').trim() || DEFAULT_CHALLENGE.titleZh;
  const titleDe = getInputValue('ch-title-de').trim() || titleZh;
  const totalDays = Math.max(7, Number(getInputValue('ch-total-days')) || 21);
  const dailyPts = Math.max(1, Number(getInputValue('ch-daily-pts')) || 5);
  const dailyXp = Math.max(1, Number(getInputValue('ch-daily-xp')) || 10);
  const doneCount = (challengeCache.completedDates || []).length;

  challengeCache = {
    ...challengeCache,
    titleZh,
    titleDe,
    totalDays,
    dailyPts,
    dailyXp,
    milestones: [
      {
        day: Math.round(totalDays / 3),
        titleZh: '阶段一：睡前打包小能手',
        titleDe: 'Etappe 1: Abend-Packprofi',
        rewardZh: '周末自选电影夜 + 20金币',
        rewardDe: 'Filmabend + 20 Münzen',
        bonusPts: 20,
        claimed: doneCount >= Math.round(totalDays / 3),
      },
      {
        day: Math.round((totalDays * 2) / 3),
        titleZh: '阶段二：文具归位零遗漏',
        titleDe: 'Etappe 2: Null-Vergessen-Meister',
        rewardZh: '心愿小盲盒 + 40金币',
        rewardDe: 'Überraschungsbox + 40 Münzen',
        bonusPts: 40,
        claimed: doneCount >= Math.round((totalDays * 2) / 3),
      },
      {
        day: totalDays,
        titleZh: '阶段三：自主闭环大满贯',
        titleDe: 'Etappe 3: Ordnungs-Champion',
        rewardZh: '终极心愿大奖 + 80金币',
        rewardDe: 'Großer Wunschpreis + 80 Münzen',
        bonusPts: 80,
        claimed: doneCount >= totalDays,
      },
    ],
  };

  await persistChallengeData();
  renderChallengeAdminSection();
  toast(state.lang === 'de' ? '✅ Challenge gespeichert!' : '✅ 挑战营配置已保存并同步云端！');
}

async function adminToggleChallengeToday(): Promise<void> {
  const today = getLocalDateStr();
  if (!Array.isArray(challengeCache.completedDates)) challengeCache.completedDates = [];
  const idx = challengeCache.completedDates.indexOf(today);
  if (idx >= 0) {
    challengeCache.completedDates.splice(idx, 1);
    toast(state.lang === 'de' ? 'Heutiger Check-in entfernt' : '已撤销今日打卡记录', 'warn');
  } else {
    challengeCache.completedDates.push(today);
    challengeCache.completedDates.sort();
    toast(state.lang === 'de' ? '✅ Heute nachgetragen!' : '✅ 已补签今日打卡记录！');
  }
  await persistChallengeData();
  renderChallengeAdminSection();
}

async function resetChallengeCycle(): Promise<void> {
  challengeCache.completedDates = [];
  if (Array.isArray(challengeCache.milestones)) {
    challengeCache.milestones.forEach((m) => {
      m.claimed = false;
    });
  }
  await persistChallengeData();
  renderChallengeAdminSection();
  toast(state.lang === 'de' ? '🔄 Neue Runde gestartet!' : '🔄 已开启新一轮挑战周期！');
}

function openHaYamlModal(): void {
  const isDe = state.lang === 'de';
  const creds = GrowthCore.getCredentials();
  setText('ui-ha-modal-title', '🏠 Home Assistant YAML');
  setText('ui-copy-ha-btn', isDe ? '📋 YAML kopieren' : '📋 复制 YAML 代码');
  setInputValue(
    'ha-yaml-textarea',
    buildHaYaml(
      window.location.origin,
      creds.room,
      creds.token,
      challengeCache.dailyPts || 5,
      challengeCache.dailyXp || 10
    )
  );
  byId('ha-yaml-modal')?.classList.remove('hidden');
}

function closeHaYamlModal(): void {
  byId('ha-yaml-modal')?.classList.add('hidden');
}

function copyHaYaml(): void {
  const ta = byId<HTMLTextAreaElement>('ha-yaml-textarea');
  if (!ta) return;
  copyText(ta.value, ta);
  toast(state.lang === 'de' ? '📋 YAML kopiert!' : '📋 YAML 已复制！');
}

// ==================== 云端历史快照：查询、手动创建、恢复与压缩 ====================
async function openHistoryModal(): Promise<void> {
  const isDe = state.lang === 'de';
  setText(
    'ui-hist-modal-title',
    isDe ? '🕰️ Cloud-Snapshots (Letzte 10)' : '🕰️ 云端历史状态快照（最近10次）'
  );
  setText(
    'ui-hist-modal-sub',
    isDe ? 'Komplett oder nur Aufgaben/Wünsche wiederherstellen' : '支持全量回滚或仅恢复打卡任务清单'
  );
  setText('ui-create-snap-btn', isDe ? '📸 Jetzt Snapshot erstellen' : '📸 立即拍摄当前快照');
  setText('ui-hist-prune-btn', isDe ? '🧹 Alte komprimieren' : '🧹 压缩旧快照');

  const box = byId('history-snapshots-list');
  if (box) {
    box.innerHTML = `<div class="text-center text-slate-400 py-4">${
      isDe ? 'Lade...' : '正在加载云端快照...'
    }</div>`;
  }
  byId('history-modal')?.classList.remove('hidden');

  const creds = GrowthCore.getCredentials();
  if (!creds.room || !creds.token) {
    if (box) {
      box.innerHTML = `<div class="text-center text-rose-300 py-4">${
        isDe ? 'Bitte zuerst einloggen!' : '未连接云端空间'
      }</div>`;
    }
    return;
  }

  try {
    const res = await fetch(`/api/sync/history?room=${encodeURIComponent(creds.room)}`, {
      headers: GrowthCore.getAuthHeaders(),
    });
    const data = (await res.json()) as { snapshots?: SnapshotSummary[] };
    const snaps = Array.isArray(data.snapshots) ? data.snapshots : [];
    if (!box) return;
    if (snaps.length === 0) {
      box.innerHTML = `<div class="text-center text-slate-400 py-4">${
        isDe
          ? 'Noch keine Snapshots vorhanden.'
          : '暂无历史快照记录，可点击上方按钮立即备份当前配置'
      }</div>`;
      return;
    }
    box.innerHTML = snaps
      .map((s, idx) => {
        const dt = new Date(s.ts).toLocaleString(isDe ? 'de-DE' : 'zh-CN');
        const snapIdJs = escapeJsAttr(s.id);
        return `
            <div class="pill-surface rounded-2xl p-3 space-y-2">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <div class="font-bold text-white truncate">#${idx + 1} · ${escapeHtml(
                    s.childName || ''
                  )} <span class="text-[10px] text-indigo-300 font-normal">${
                    s.label ? `(${escapeHtml(s.label)})` : ''
                  }</span></div>
                  <div class="text-[11px] text-amber-300 mt-0.5">💰 ${s.balance} · ✨ ${s.xp} XP · 📋 ${
                    s.taskCount || 0
                  }${isDe ? ' Aufg.' : '任务'} / 🎁 ${s.rewardCount || 0}${
                    isDe ? ' Wün.' : '奖励'
                  }</div>
                  <div class="text-[10px] text-slate-400 mt-0.5">${escapeHtml(dt)}</div>
                </div>
              </div>
              <div class="flex gap-1.5 pt-1 border-t border-white/10">
                <button type="button" onclick="restoreCloudSnapshot('${snapIdJs}', 'rules_only')" class="flex-1 py-1.5 rounded-xl bg-sky-500/20 border border-sky-400/40 text-sky-200 font-bold text-[11px]">
                  ${isDe ? '📋 Nur Aufgaben/Wünsche' : '📋 仅恢复任务与奖励'}
                </button>
                <button type="button" onclick="restoreCloudSnapshot('${snapIdJs}', 'all')" class="flex-1 py-1.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-[11px]">
                  ${isDe ? '♻️ Komplett' : '♻️ 全部恢复'}
                </button>
              </div>
            </div>
          `;
      })
      .join('');
  } catch {
    if (box) {
      box.innerHTML = `<div class="text-center text-rose-300 py-4">Load Error</div>`;
    }
  }
}

function closeHistoryModal(): void {
  byId('history-modal')?.classList.add('hidden');
}

async function createManualCloudSnapshot(): Promise<void> {
  const creds = GrowthCore.getCredentials();
  if (!creds.room || !creds.token) return;
  try {
    const res = await fetch(`/api/sync/history?room=${encodeURIComponent(creds.room)}`, {
      method: 'POST',
      headers: GrowthCore.getAuthHeaders(),
      body: JSON.stringify({
        action: 'create_manual',
        label: state.lang === 'de' ? 'Manuell' : '手动快照',
      }),
    });
    if (res.ok) {
      toast(
        state.lang === 'de' ? '📸 Snapshot gespeichert!' : '📸 已拍摄当前完整状态快照！'
      );
      await openHistoryModal();
    }
  } catch {
    // ignore network failure
  }
}

async function restoreCloudSnapshot(
  snapshotId: string,
  restoreMode: 'all' | 'rules_only' = 'all'
): Promise<void> {
  const creds = GrowthCore.getCredentials();
  if (!creds.room || !creds.token) return;
  try {
    const res = await fetch(`/api/sync/history?room=${encodeURIComponent(creds.room)}`, {
      method: 'POST',
      headers: GrowthCore.getAuthHeaders(),
      body: JSON.stringify({ snapshotId, restoreMode }),
    });
    const data = (await res.json()) as { ok?: boolean; state?: Partial<MainState> };
    if (res.ok && data.ok && data.state) {
      state = { ...state, ...data.state };
      localStorage.setItem(MAIN_STATE_KEY, JSON.stringify(state));
      renderAll();
      closeHistoryModal();
      toast(state.lang === 'de' ? '✅ Wiederhergestellt!' : '✅ 已成功恢复所选版本！');
    }
  } catch {
    toast('Restore failed', 'warn');
  }
}

// ==================== 学科记录审阅（数学 / 德语听写 / 中文笔顺）与排行榜同步 ====================
function toggleMathLogDetails(logId: string): void {
  const el = byId(`math-parent-detail-${logId}`);
  if (el) el.classList.toggle('hidden');
}

function renderMathLogsSection(): void {
  const box = byId('math-logs-list');
  if (!box) return;
  const isDe = state.lang === 'de';
  setText('ui-math-logs-title', isDe ? '🧮 Mathe-Protokolle' : '🧮 数学探险岛自查记录');
  setText('ui-clear-math-btn', isDe ? '🧹 Bereinigen' : '🧹 清理已评');

  const optIn = Boolean(mathModCache.leaderboardOptIn);
  const lbBtn = byId('btn-toggle-math-lb');
  if (lbBtn) {
    lbBtn.textContent = optIn
      ? isDe
        ? '🌍 Cloud'
        : '🌍 已开启排行'
      : isDe
        ? '🔒 Lokal'
        : '🔒 本机';
    lbBtn.className = optIn
      ? 'px-2.5 py-1 rounded-lg text-[11px] font-black bg-sky-400 text-slate-950'
      : 'px-2.5 py-1 rounded-lg text-[11px] font-black bg-white/10 text-slate-300';
  }

  const logs = Array.isArray(mathModCache.sessionLogs) ? mathModCache.sessionLogs : [];
  if (logs.length === 0) {
    box.innerHTML = `<div class="text-xs text-slate-400 text-center py-2">${
      isDe ? 'Keine Einträge.' : '暂无数学记录'
    }</div>`;
    return;
  }

  box.innerHTML = logs
    .map((lg) => {
      const dt = lg.ts
        ? new Date(lg.ts).toLocaleString(isDe ? 'de-DE' : 'zh-CN', {
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
          })
        : '';
      const stars = Number(lg.parentStars ?? lg.stars) || 0;
      const details = Array.isArray(lg.taskDetails) ? lg.taskDetails : [];
      const statusBadge =
        stars > 0
          ? `<span class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold">${'⭐'.repeat(
              stars
            )}</span>`
          : `<span class="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-extrabold">⏳</span>`;

      const lgIdJs = escapeJsAttr(lg.id);
      const detailHtml =
        details.length > 0
          ? `
          <div id="math-parent-detail-${escapeHtml(lg.id)}" class="hidden pt-2 border-t border-white/10 space-y-1 text-[11px]">
            ${details
              .map(
                (d) => `
              <div class="flex items-start justify-between gap-2 py-0.5">
                <div class="min-w-0">
                  <span class="font-bold ${d.passed ? 'text-emerald-300' : 'text-rose-300'}">#${escapeHtml(
                    d.num
                  )}</span>
                  <span class="text-slate-200">${escapeHtml(d.promptDe)}</span>
                </div>
                <span class="shrink-0 font-mono text-[10px] ${
                  d.passed ? 'text-emerald-300' : 'text-rose-300'
                }">${d.passed ? '✓' : '✗'}</span>
              </div>
            `
              )
              .join('')}
          </div>
        `
          : '';

      return `
          <div class="pill-surface rounded-xl p-2.5 space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <div onclick="toggleMathLogDetails('${lgIdJs}')" class="min-w-0 flex-1 cursor-pointer">
                <div class="text-xs font-extrabold text-white truncate">${escapeHtml(lg.title)}</div>
                <div class="text-[10px] text-slate-300">${escapeHtml(dt)} · ${
                  lg.passedCount || 0
                }/${lg.taskCount || 15} · ${lg.accuracy || 100}%</div>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                ${statusBadge}
                <button type="button" onclick="deleteMathLog('${lgIdJs}')" class="px-1.5 py-1 rounded bg-white/10 text-rose-300 text-xs">🗑️</button>
              </div>
            </div>
            ${detailHtml}
            <div class="flex items-center justify-end gap-1 pt-1 border-t border-white/10">
              ${[1, 2, 3, 4, 5]
                .map(
                  (s) => `
                <button type="button" onclick="rateMathLog('${lgIdJs}', ${s})" class="px-2 py-0.5 rounded text-[10px] font-bold ${
                  stars === s ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-200'
                }">${s}⭐</button>
              `
                )
                .join('')}
            </div>
          </div>
        `;
    })
    .join('');
}

async function saveMathModCache(): Promise<void> {
  localStorage.setItem('accompanying_math_adaptive_v3', JSON.stringify(mathModCache));
  await GrowthCore.saveModuleData('math', {
    customSheets: mathModCache.customSheets || [],
    sessionLogs: mathModCache.sessionLogs || [],
    bestCompScore: mathModCache.bestCompScore || 0,
    leaderboardOptIn: Boolean(mathModCache.leaderboardOptIn),
  });
  await syncMathLeaderboardCloud();
}

async function syncMathLeaderboardCloud(): Promise<void> {
  const logs = Array.isArray(mathModCache.sessionLogs) ? mathModCache.sessionLogs : [];
  const totalStars = logs.reduce((acc, lg) => acc + (Number(lg.parentStars ?? lg.stars) || 0), 0);
  const completedCount = logs.reduce((acc, lg) => acc + (Number(lg.passedCount) || 0), 0);
  const timedSecs = logs.filter((lg) => Number(lg.elapsedSec) > 30).map((lg) => Number(lg.elapsedSec));
  const bestTimeSeconds = timedSecs.length > 0 ? Math.min(...timedSecs) : 0;
  const bestCompScore = Math.max(
    Number(mathModCache.bestCompScore) || 0,
    ...logs.map((lg) => Number(lg.compScore) || 0)
  );

  await GrowthCore.syncLeaderboard('math', {
    enabled: Boolean(mathModCache.leaderboardOptIn),
    childName: state.childName || '小勇士',
    totalStars,
    completedCount,
    bestTimeSeconds,
    bestCompScore,
  });
}

async function toggleMathLeaderboardOptIn(): Promise<void> {
  mathModCache.leaderboardOptIn = !mathModCache.leaderboardOptIn;
  await saveMathModCache();
  renderMathLogsSection();
  toast(mathModCache.leaderboardOptIn ? '🌍 Cloud Aktiv' : '🔒 Nur Lokal');
}

async function rateMathLog(logId: string, stars: number): Promise<void> {
  const target = (mathModCache.sessionLogs || []).find((x) => x.id === logId);
  if (!target) return;
  target.parentStars = stars;
  target.stars = stars;
  target.status = 'rated';
  await saveMathModCache();
  renderAll();
  toast(`✅ ${stars}⭐`);
}

async function deleteMathLog(logId: string): Promise<void> {
  mathModCache.sessionLogs = (mathModCache.sessionLogs || []).filter((x) => x.id !== logId);
  await saveMathModCache();
  renderAll();
}

async function clearRatedMathLogs(): Promise<void> {
  mathModCache.sessionLogs = (mathModCache.sessionLogs || []).filter(
    (x) => !((Number(x.parentStars ?? x.stars) || 0) > 0)
  );
  await saveMathModCache();
  renderAll();
}

function renderDiktatLogsSection(): void {
  const box = byId('diktat-logs-list');
  if (!box) return;
  const isDe = state.lang === 'de';
  setText('ui-diktat-logs-title', isDe ? '✍️ Diktat-Protokolle' : '✍️ 德语听写学习记录');
  setText('ui-clear-rated-btn', isDe ? '🧹 Bereinigen' : '🧹 清理已评');

  const optIn = Boolean(diktatModCache.leaderboardOptIn);
  const lbBtn = byId('btn-toggle-leaderboard');
  if (lbBtn) {
    lbBtn.textContent = optIn
      ? isDe
        ? '🌍 Cloud'
        : '🌍 已开启排行'
      : isDe
        ? '🔒 Lokal'
        : '🔒 本机';
    lbBtn.className = optIn
      ? 'px-2.5 py-1 rounded-lg text-[11px] font-black bg-emerald-500 text-slate-950'
      : 'px-2.5 py-1 rounded-lg text-[11px] font-black bg-white/10 text-slate-300';
  }

  const logs = Array.isArray(diktatModCache.sessionLogs) ? diktatModCache.sessionLogs : [];
  if (logs.length === 0) {
    box.innerHTML = `<div class="text-xs text-slate-400 text-center py-2">${
      isDe ? 'Keine Einträge.' : '暂无听写记录'
    }</div>`;
    return;
  }

  box.innerHTML = logs
    .map((lg) => {
      const dt = lg.ts
        ? new Date(lg.ts).toLocaleString(isDe ? 'de-DE' : 'zh-CN', {
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
          })
        : '';
      const stars = Number(lg.parentStars) || 0;
      const statusBadge =
        stars > 0
          ? `<span class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold">${'⭐'.repeat(
              stars
            )}</span>`
          : `<span class="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-extrabold">⏳</span>`;
      const lgIdJs = escapeJsAttr(lg.id);

      return `
          <div class="pill-surface rounded-xl p-2.5 space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="text-xs font-extrabold text-white truncate">${escapeHtml(lg.title)}</div>
                <div class="text-[10px] text-slate-300">${escapeHtml(dt)} · ${
                  lg.sentenceCount || 5
                }${isDe ? ' Sätze' : '句'}</div>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                ${statusBadge}
                <button type="button" onclick="deleteDiktatLog('${lgIdJs}')" class="px-1.5 py-1 rounded bg-white/10 text-rose-300 text-xs">🗑️</button>
              </div>
            </div>
            <div class="flex items-center justify-end gap-1 pt-1 border-t border-white/10">
              ${[1, 2, 3]
                .map(
                  (s) => `
                <button type="button" onclick="rateDiktatLog('${lgIdJs}', ${s})" class="px-2 py-0.5 rounded text-[10px] font-bold ${
                  stars === s ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-200'
                }">${'⭐'.repeat(s)}</button>
              `
                )
                .join('')}
            </div>
          </div>
        `;
    })
    .join('');
}

async function saveDiktatModCache(): Promise<void> {
  localStorage.setItem('accompanying_diktat_local_v2', JSON.stringify(diktatModCache));
  localStorage.setItem('accompanying_mod_diktat_v1', JSON.stringify(diktatModCache));
  await GrowthCore.saveModuleData('diktat', diktatModCache);
  await syncDiktatLeaderboardCloud();
}

async function syncDiktatLeaderboardCloud(): Promise<void> {
  const logs = Array.isArray(diktatModCache.sessionLogs) ? diktatModCache.sessionLogs : [];
  const totalStars = logs.reduce((acc, lg) => acc + (Number(lg.parentStars) || 0), 0);
  const timedLogs = logs
    .filter((lg) => Number(lg.durationSec) > 5)
    .map((lg) => Number(lg.durationSec));
  const bestTimeSeconds =
    timedLogs.length > 0 ? Math.min(...timedLogs) : Number(diktatModCache.bestTimeSeconds) || 0;
  const bestCompScore = Math.max(
    Number(diktatModCache.bestCompScore) || 0,
    ...logs.map((lg) => Number(lg.compScore) || 0)
  );

  await GrowthCore.syncLeaderboard('diktat', {
    enabled: Boolean(diktatModCache.leaderboardOptIn),
    childName: state.childName || '小勇士',
    totalStars,
    completedCount: logs.length,
    bestTimeSeconds,
    bestCompScore,
  });
}

async function toggleDiktatLeaderboardOptIn(): Promise<void> {
  diktatModCache.leaderboardOptIn = !diktatModCache.leaderboardOptIn;
  await saveDiktatModCache();
  renderDiktatLogsSection();
  toast(diktatModCache.leaderboardOptIn ? '🌍 Cloud Aktiv' : '🔒 Nur Lokal');
}

async function rateDiktatLog(logId: string, stars: number): Promise<void> {
  const target = (diktatModCache.sessionLogs || []).find((x) => x.id === logId);
  if (!target) return;
  target.parentStars = stars;
  target.status = 'rated';
  await saveDiktatModCache();
  renderAll();
  toast(`✅ ${'⭐'.repeat(stars)}`);
}

async function deleteDiktatLog(logId: string): Promise<void> {
  diktatModCache.sessionLogs = (diktatModCache.sessionLogs || []).filter((x) => x.id !== logId);
  await saveDiktatModCache();
  renderAll();
}

async function clearRatedDiktatLogs(): Promise<void> {
  diktatModCache.sessionLogs = (diktatModCache.sessionLogs || []).filter(
    (x) => !(Number(x.parentStars) > 0)
  );
  await saveDiktatModCache();
  renderAll();
}

function renderHanziLogsSection(): void {
  const box = byId('hanzi-logs-list');
  if (!box) return;
  const isDe = state.lang === 'de';
  setText('ui-hanzi-logs-title', isDe ? '🀄 Chinesisch-Protokolle' : '🀄 中文笔顺书写记录');
  setText('ui-clear-hanzi-btn', isDe ? '🧹 Bereinigen' : '🧹 清理已评');

  const optIn = Boolean(hanziModCache.leaderboardOptIn);
  const lbBtn = byId('btn-toggle-hanzi-lb');
  if (lbBtn) {
    lbBtn.textContent = optIn
      ? isDe
        ? '🌍 Cloud'
        : '🌍 已开启排行'
      : isDe
        ? '🔒 Lokal'
        : '🔒 本机';
    lbBtn.className = optIn
      ? 'px-2.5 py-1 rounded-lg text-[11px] font-black bg-teal-400 text-slate-950'
      : 'px-2.5 py-1 rounded-lg text-[11px] font-black bg-white/10 text-slate-300';
  }

  const logs = Array.isArray(hanziModCache.reviewLogs) ? hanziModCache.reviewLogs : [];
  if (logs.length === 0) {
    box.innerHTML = `<div class="text-xs text-slate-400 text-center py-2">${
      isDe ? 'Keine Einträge.' : '暂无中文书写记录'
    }</div>`;
    return;
  }

  box.innerHTML = logs
    .map((lg) => {
      const dt = lg.ts
        ? new Date(lg.ts).toLocaleString(isDe ? 'de-DE' : 'zh-CN', {
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
          })
        : '';
      const stars = Number(lg.stars ?? lg.parentStars) || 0;
      const statusBadge =
        stars > 0
          ? `<span class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold">${'⭐'.repeat(
              stars
            )}</span>`
          : `<span class="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-extrabold">⏳</span>`;
      const lgIdJs = escapeJsAttr(lg.id);

      return `
          <div class="pill-surface rounded-xl p-2.5 space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="text-xs font-extrabold text-white truncate">${escapeHtml(lg.title)}</div>
                <div class="text-[10px] text-slate-300">${escapeHtml(dt)} · ${
                  lg.passedCount || 0
                }/${lg.charCount || 6}</div>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                ${statusBadge}
                <button type="button" onclick="deleteHanziLog('${lgIdJs}')" class="px-1.5 py-1 rounded bg-white/10 text-rose-300 text-xs">🗑️</button>
              </div>
            </div>
            <div class="flex items-center justify-end gap-1 pt-1 border-t border-white/10">
              ${[1, 2, 3, 4, 5]
                .map(
                  (s) => `
                <button type="button" onclick="rateHanziLog('${lgIdJs}', ${s})" class="px-2 py-0.5 rounded text-[10px] font-bold ${
                  stars === s ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-200'
                }">${s}⭐</button>
              `
                )
                .join('')}
            </div>
          </div>
        `;
    })
    .join('');
}

async function saveHanziModCache(): Promise<void> {
  localStorage.setItem('accompanying_hanzi_master_v2', JSON.stringify(hanziModCache));
  await GrowthCore.saveModuleData('hanzi', {
    customLessons: hanziModCache.customLessons || [],
    reviewLogs: hanziModCache.reviewLogs || [],
    bestCompScore: hanziModCache.bestCompScore || 0,
    leaderboardOptIn: Boolean(hanziModCache.leaderboardOptIn),
  });
  await syncHanziLeaderboardCloud();
}

async function syncHanziLeaderboardCloud(): Promise<void> {
  const logs = Array.isArray(hanziModCache.reviewLogs) ? hanziModCache.reviewLogs : [];
  const totalStars = logs.reduce((acc, lg) => acc + (Number(lg.stars ?? lg.parentStars) || 0), 0);
  const totalChars = logs.reduce((acc, lg) => acc + (Number(lg.passedCount) || 0), 0);
  const bestCompScore = Math.max(
    Number(hanziModCache.bestCompScore) || 0,
    ...logs.map((lg) => Number(lg.compScore) || 0)
  );

  await GrowthCore.syncLeaderboard('hanzi', {
    enabled: Boolean(hanziModCache.leaderboardOptIn),
    childName: state.childName || '小勇士',
    totalStars,
    completedCount: totalChars,
    bestCompScore,
  });
}

async function toggleHanziLeaderboardOptIn(): Promise<void> {
  hanziModCache.leaderboardOptIn = !hanziModCache.leaderboardOptIn;
  await saveHanziModCache();
  renderHanziLogsSection();
  toast(hanziModCache.leaderboardOptIn ? '🌍 Cloud Aktiv' : '🔒 Nur Lokal');
}

async function rateHanziLog(logId: string, stars: number): Promise<void> {
  const target = (hanziModCache.reviewLogs || []).find((x) => x.id === logId);
  if (!target) return;
  target.stars = stars;
  target.parentStars = stars;
  target.status = 'rated';
  await saveHanziModCache();
  renderAll();
  toast(`✅ ${stars}⭐`);
}

async function deleteHanziLog(logId: string): Promise<void> {
  hanziModCache.reviewLogs = (hanziModCache.reviewLogs || []).filter((x) => x.id !== logId);
  await saveHanziModCache();
  renderAll();
}

async function clearRatedHanziLogs(): Promise<void> {
  hanziModCache.reviewLogs = (hanziModCache.reviewLogs || []).filter(
    (x) => !((Number(x.stars ?? x.parentStars) || 0) > 0)
  );
  await saveHanziModCache();
  renderAll();
}

async function pruneKvStorage(): Promise<void> {
  state.rewardLogs = (state.rewardLogs || []).slice(0, 20);
  const todayKey = getDateKeys().dateKey;
  if (state.relicDailyClaims) {
    const cleaned: Record<string, string> = {};
    Object.entries(state.relicDailyClaims).forEach(([k, v]) => {
      if (v === todayKey) cleaned[k] = v;
    });
    state.relicDailyClaims = cleaned;
  }
  await persist();
  await clearRatedMathLogs();
  await clearRatedDiktatLogs();
  await clearRatedHanziLogs();

  const creds = GrowthCore.getCredentials();
  if (creds.room && creds.token) {
    try {
      await fetch(`/api/sync/history?room=${encodeURIComponent(creds.room)}`, {
        method: 'POST',
        headers: GrowthCore.getAuthHeaders(),
        body: JSON.stringify({ action: 'prune' }),
      });
    } catch {
      // ignore network failure
    }
  }
  toast(
    state.lang === 'de'
      ? '🧹 KV & Snapshots komprimiert!'
      : '🧹 已压缩主账户、学科记录与多余历史快照！'
  );
  const histModal = byId('history-modal');
  if (histModal && !histModal.classList.contains('hidden')) {
    await openHistoryModal();
  }
}

// ==================== 审批与数值修正 ====================
async function approveRequest(reqId: string): Promise<void> {
  if (!Array.isArray(state.pendingRequests)) state.pendingRequests = [];
  const idx = state.pendingRequests.findIndex((r) => r.id === reqId);
  if (idx === -1) return;
  const req = state.pendingRequests[idx];
  state.pendingRequests.splice(idx, 1);

  const theme = GrowthThemes.get(state.theme);
  const unit = state.lang === 'de' ? theme.currencyUnit.de : theme.currencyUnit.zh;

  if (req.type === 'reward') {
    if (state.balance >= req.pts) {
      state.balance -= req.pts;
      toast(`🎁 -${req.pts} ${unit}`);
    } else {
      toast(state.lang === 'de' ? '⚠️ Nicht genug Guthaben' : '⚠️ 余额不足', 'warn');
    }
  } else {
    const oldStage = getStageInfoByXp(state.xp).stageNum;
    const gainXp = Number(req.bonusXp ?? req.xp ?? 0);
    state.balance = (Number(state.balance) || 0) + Number(req.pts || 0);
    state.xp = (Number(state.xp) || 0) + gainXp;

    if (!state.taskLogs) state.taskLogs = {};
    const keys = getDateKeys();
    const prev = state.taskLogs[req.itemId] || {};
    const newCount = prev.dateKey === keys.dateKey ? (prev.count || 0) + 1 : 1;
    state.taskLogs[req.itemId] = {
      dateKey: keys.dateKey,
      weekKey: keys.weekKey,
      monthKey: keys.monthKey,
      count: newCount,
      lastApprovedTs: Date.now(),
    };

    if ((state.resonanceEggs || 0) < 7) {
      state.resonanceSubCount = (state.resonanceSubCount || 0) + 1;
      if (state.resonanceSubCount >= 3) {
        state.resonanceSubCount = 0;
        state.resonanceEggs = Math.min(7, (state.resonanceEggs || 0) + 1);
      }
    }

    const newInfo = getStageInfoByXp(state.xp);
    let chestBonus = 0;
    if (newInfo.stageNum > oldStage) {
      const prevStageObj = theme.stages[oldStage - 1];
      chestBonus = prevStageObj ? prevStageObj.chest : 20;
      state.balance += chestBonus;
    }
    toast(
      `✅ +${req.pts} ${unit} · +${gainXp} XP${chestBonus > 0 ? ` · 🎁 +${chestBonus}` : ''}`
    );
  }

  await persist();
  renderAll();
}

async function approveAllPendingRequests(): Promise<void> {
  if (!Array.isArray(state.pendingRequests) || state.pendingRequests.length === 0) return;
  const ids = state.pendingRequests.map((r) => r.id);
  for (const id of ids) {
    await approveRequest(id);
  }
}

async function rejectRequest(reqId: string): Promise<void> {
  if (!Array.isArray(state.pendingRequests)) state.pendingRequests = [];
  const idx = state.pendingRequests.findIndex((r) => r.id === reqId);
  if (idx === -1) return;
  state.pendingRequests.splice(idx, 1);
  await persist();
  renderAll();
  toast(state.lang === 'de' ? '❌ Abgelehnt' : '❌ 已拒绝申请', 'warn');
}

function nudgeValue(field: 'balance' | 'xp', delta: number): void {
  const el = byId<HTMLInputElement>(field === 'balance' ? 'input-balance' : 'input-xp');
  if (!el) return;
  el.value = String(Math.max(0, parseInt(el.value || '0', 10) + delta));
}

async function saveBalanceAndXp(): Promise<void> {
  const newBal = Math.max(0, parseInt(getInputValue('input-balance') || '0', 10));
  const newXp = Math.max(0, parseInt(getInputValue('input-xp') || '0', 10));
  const reason = getInputValue('input-adjust-reason').trim();

  state.balance = newBal;
  state.xp = newXp;

  if (!Array.isArray(state.rewardLogs)) state.rewardLogs = [];
  state.rewardLogs.unshift({
    source: 'parent_adjust',
    note: reason || '家长后台数值校准',
    pts: 0,
    xp: 0,
    ts: Date.now(),
  });
  state.rewardLogs = state.rewardLogs.slice(0, 60);

  await persist();
  setInputValue('input-adjust-reason', '');
  renderAll();
  toast(
    state.lang === 'de'
      ? '✅ Gespeichert!'
      : `✅ 已更新为 ${newBal} 金币 / ${newXp} XP`
  );
}

async function saveChildProfile(): Promise<void> {
  const val = getInputValue('input-child-name').trim();
  if (!val) return;
  state.childName = val;
  await persist();
  renderAll();
  toast(state.lang === 'de' ? '✅ Gespeichert!' : '✅ 昵称已保存！');
}

async function saveRelicMaxUses(): Promise<void> {
  const val = Math.max(1, Math.min(30, parseInt(getInputValue('input-relic-uses') || '5', 10)));
  state.relicMaxUses = val;
  await persist();
  toast('✅ OK');
}

async function saveStageThresholds(): Promise<void> {
  const next: number[] = [0];
  for (let i = 1; i < 9; i++) {
    const val = Math.max(
      next[i - 1] + 5,
      Number(getInputValue(`stage-th-${i}`)) || DEFAULT_THRESHOLDS[i]
    );
    next.push(val);
  }
  state.stageThresholds = next;
  await persist();
  renderAll();
  toast('✅ OK');
}

// ==================== 周期任务、奖励、扣分规则编辑 ====================
function initWeeklyAndMonthlyPickers(): void {
  const isDe = state.lang === 'de';
  const weekNames = isDe
    ? ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
    : ['一', '二', '三', '四', '五', '六', '日'];
  const weeklyEl = byId('weekly-days-picker');
  if (weeklyEl) {
    weeklyEl.innerHTML = weekNames
      .map((w, i) => {
        const dayNum = i + 1;
        const active = selectedWeeklyDays.includes(dayNum);
        return `<button type="button" onclick="toggleWeeklyDay(${dayNum})" class="py-1.5 rounded-lg text-xs font-bold border ${
          active
            ? 'bg-amber-500 border-amber-300 text-slate-950'
            : 'bg-slate-950 border-white/15 text-slate-300'
        }">${isDe ? w : `周${w}`}</button>`;
      })
      .join('');
  }

  let mHtml = '';
  for (let d = 1; d <= 31; d++) {
    const active = selectedMonthlyDates.includes(d);
    mHtml += `<button type="button" onclick="toggleMonthlyDate(${d})" class="py-1 rounded text-[11px] font-bold border ${
      active
        ? 'bg-sky-500 border-sky-300 text-slate-950'
        : 'bg-slate-900 border-white/10 text-slate-300'
    }">${d}</button>`;
  }
  const monthlyGrid = byId('monthly-dates-grid');
  if (monthlyGrid) monthlyGrid.innerHTML = mHtml;
  setText('monthly-selected-summary', selectedMonthlyDates.sort((a, b) => a - b).join(', '));
}

function toggleWeeklyDay(d: number): void {
  if (selectedWeeklyDays.includes(d)) {
    if (selectedWeeklyDays.length > 1) {
      selectedWeeklyDays = selectedWeeklyDays.filter((x) => x !== d);
    }
  } else {
    selectedWeeklyDays.push(d);
  }
  initWeeklyAndMonthlyPickers();
}

function toggleMonthlyDate(d: number): void {
  if (selectedMonthlyDates.includes(d)) {
    if (selectedMonthlyDates.length > 1) {
      selectedMonthlyDates = selectedMonthlyDates.filter((x) => x !== d);
    }
  } else {
    selectedMonthlyDates.push(d);
  }
  initWeeklyAndMonthlyPickers();
}

function toggleMonthlyDatesDrawer(): void {
  byId('monthly-dates-grid')?.classList.toggle('hidden');
}

function onFreqTypeChange(): void {
  const val = getInputValue('task-freq-type');
  byId('freq-daily-box')?.classList.toggle('hidden', val !== 'daily');
  byId('freq-weekly-box')?.classList.toggle('hidden', val !== 'weekly');
  byId('freq-monthly-box')?.classList.toggle('hidden', val !== 'monthly');
}

async function saveTaskItem(): Promise<void> {
  const icon = getInputValue('task-icon-input').trim() || '⭐';
  const zh = getInputValue('task-zh-input').trim();
  const de = getInputValue('task-de-input').trim() || zh;
  const pts = Math.max(1, Number(getInputValue('task-pts-input')) || 6);
  const rawFreq = getInputValue('task-freq-type');
  const freqType: TaskItem['freqType'] =
    rawFreq === 'weekly' || rawFreq === 'monthly' ? rawFreq : 'daily';

  if (!zh) {
    toast(state.lang === 'de' ? 'Bitte Namen eingeben!' : '请输入任务名称！', 'warn');
    return;
  }

  const payload: TaskItem = {
    id: editingTaskId || `t_${Date.now()}`,
    icon,
    zh,
    de,
    pts,
    freqType,
    dailyLimit: Math.max(1, Number(getInputValue('task-daily-limit')) || 1),
    cooldownHours: Math.max(0, Number(getInputValue('task-cooldown-hours')) || 0),
    weeklyDays: [...selectedWeeklyDays],
    monthlyDates: [...selectedMonthlyDates],
  };

  if (!Array.isArray(state.tasks)) state.tasks = [];
  if (editingTaskId) {
    const idx = state.tasks.findIndex((t) => t.id === editingTaskId);
    if (idx !== -1) state.tasks[idx] = payload;
  } else {
    state.tasks.push(payload);
  }

  resetTaskForm();
  await persist();
  renderAll();
  toast('✅ OK');
}

function editTaskItem(id: string): void {
  const tk = (state.tasks || []).find((t) => t.id === id);
  if (!tk) return;
  const isDe = state.lang === 'de';
  editingTaskId = id;
  setText('task-form-title', isDe ? '✏️ Aufgabe bearbeiten' : '✏️ 正在编辑任务');
  byId('btn-cancel-edit-task')?.classList.remove('hidden');
  setText('btn-save-task', isDe ? 'Änderungen speichern' : '保存任务修改');
  setInputValue('task-icon-input', tk.icon);
  setInputValue('task-zh-input', tk.zh);
  setInputValue('task-de-input', tk.de || '');
  setInputValue('task-pts-input', tk.pts);
  setInputValue('task-freq-type', tk.freqType || 'daily');
  setInputValue('task-daily-limit', tk.dailyLimit || 1);
  setInputValue('task-cooldown-hours', tk.cooldownHours || 0);
  selectedWeeklyDays =
    Array.isArray(tk.weeklyDays) && tk.weeklyDays.length ? [...tk.weeklyDays] : [1];
  selectedMonthlyDates =
    Array.isArray(tk.monthlyDates) && tk.monthlyDates.length ? [...tk.monthlyDates] : [1];
  initWeeklyAndMonthlyPickers();
  onFreqTypeChange();
}

function resetTaskForm(): void {
  const isDe = state.lang === 'de';
  editingTaskId = null;
  setText('task-form-title', isDe ? 'Aufgaben verwalten' : '打卡任务管理');
  byId('btn-cancel-edit-task')?.classList.add('hidden');
  setText('btn-save-task', isDe ? 'Aufgabe hinzufügen' : '添加到任务列表');
  setInputValue('task-icon-input', '⭐');
  setInputValue('task-zh-input', '');
  setInputValue('task-de-input', '');
  setInputValue('task-pts-input', 6);
}

async function deleteTaskItem(id: string): Promise<void> {
  state.tasks = (state.tasks || []).filter((t) => t.id !== id);
  await persist();
  renderAll();
}

async function saveRewardItem(): Promise<void> {
  const icon = getInputValue('reward-icon-input').trim() || '🎁';
  const zh = getInputValue('reward-zh-input').trim();
  const de = getInputValue('reward-de-input').trim() || zh;
  const cost = Math.max(1, Number(getInputValue('reward-cost-input')) || 50);
  if (!zh) {
    toast(state.lang === 'de' ? 'Bitte Namen eingeben!' : '请输入奖励名称！', 'warn');
    return;
  }

  if (!Array.isArray(state.rewards)) state.rewards = [];
  if (editingRewardId) {
    const idx = state.rewards.findIndex((r) => r.id === editingRewardId);
    if (idx !== -1) state.rewards[idx] = { id: editingRewardId, icon, zh, de, cost };
  } else {
    state.rewards.push({ id: `rw_${Date.now()}`, icon, zh, de, cost });
  }
  resetRewardForm();
  await persist();
  renderAll();
  toast('✅ OK');
}

function editRewardItem(id: string): void {
  const rw = (state.rewards || []).find((r) => r.id === id);
  if (!rw) return;
  const isDe = state.lang === 'de';
  editingRewardId = id;
  setText('reward-form-title', isDe ? '✏️ Wunsch bearbeiten' : '✏️ 正在编辑许愿奖励');
  byId('btn-cancel-edit-reward')?.classList.remove('hidden');
  setText('btn-save-reward', isDe ? 'Änderungen speichern' : '保存奖励修改');
  setInputValue('reward-icon-input', rw.icon);
  setInputValue('reward-zh-input', rw.zh);
  setInputValue('reward-de-input', rw.de || '');
  setInputValue('reward-cost-input', rw.cost);
}

function resetRewardForm(): void {
  const isDe = state.lang === 'de';
  editingRewardId = null;
  setText('reward-form-title', isDe ? '🎁 Wunsch-Belohnungen' : '🎁 许愿宝库奖励');
  byId('btn-cancel-edit-reward')?.classList.add('hidden');
  setText('btn-save-reward', isDe ? 'Wunsch hinzufügen' : '添加到许愿宝库');
  setInputValue('reward-zh-input', '');
  setInputValue('reward-de-input', '');
}

async function deleteRewardItem(id: string): Promise<void> {
  state.rewards = (state.rewards || []).filter((r) => r.id !== id);
  await persist();
  renderAll();
}

async function savePenaltyItem(): Promise<void> {
  const icon = getInputValue('penalty-icon-input').trim() || '⚡';
  const zh = getInputValue('penalty-zh-input').trim();
  const de = getInputValue('penalty-de-input').trim() || zh;
  const cost = Math.max(1, Number(getInputValue('penalty-cost-input')) || 10);
  if (!zh) {
    toast(state.lang === 'de' ? 'Bitte Namen eingeben!' : '请输入扣分规则名称！', 'warn');
    return;
  }

  if (!Array.isArray(state.penalties)) state.penalties = [];
  if (editingPenaltyId) {
    const idx = state.penalties.findIndex((p) => p.id === editingPenaltyId);
    if (idx !== -1) state.penalties[idx] = { id: editingPenaltyId, icon, zh, de, cost };
  } else {
    state.penalties.push({ id: `p_${Date.now()}`, icon, zh, de, cost });
  }
  resetPenaltyForm();
  await persist();
  renderAll();
  toast('✅ OK');
}

function editPenaltyItem(id: string): void {
  const p = (state.penalties || []).find((x) => x.id === id);
  if (!p) return;
  const isDe = state.lang === 'de';
  editingPenaltyId = id;
  setText('penalty-form-title', isDe ? '✏️ Regel bearbeiten' : '✏️ 正在编辑扣分规则');
  byId('btn-cancel-edit-penalty')?.classList.remove('hidden');
  setText('btn-save-penalty', isDe ? 'Änderungen speichern' : '保存规则修改');
  setInputValue('penalty-icon-input', p.icon);
  setInputValue('penalty-zh-input', p.zh);
  setInputValue('penalty-de-input', p.de || '');
  setInputValue('penalty-cost-input', p.cost);
}

function resetPenaltyForm(): void {
  const isDe = state.lang === 'de';
  editingPenaltyId = null;
  setText('penalty-form-title', isDe ? '⚡ Abzugsregeln' : '⚡ 自律警钟扣分项');
  byId('btn-cancel-edit-penalty')?.classList.add('hidden');
  setText('btn-save-penalty', isDe ? 'Regel hinzufügen' : '添加到警钟规则');
  setInputValue('penalty-zh-input', '');
  setInputValue('penalty-de-input', '');
}

async function deletePenaltyItem(id: string): Promise<void> {
  state.penalties = (state.penalties || []).filter((p) => p.id !== id);
  await persist();
  renderAll();
}

// ==================== 存档导出、恢复与清零 ====================
function exportSaveCode(): void {
  try {
    const encoded = encodeSaveCode(state);
    const inp = byId<HTMLInputElement>('import-code-input');
    if (inp) {
      inp.value = encoded;
      copyText(encoded, inp);
    }
    toast(state.lang === 'de' ? '📋 Backup-Code kopiert!' : '📋 存档码已复制！');
  } catch {
    // ignore encoding error
  }
}

async function importSaveCode(): Promise<void> {
  try {
    const raw = getInputValue('import-code-input').trim();
    if (!raw) return;
    const decoded = decodeSaveCode<Partial<MainState>>(raw);
    state = { ...state, ...decoded };
    await persist();
    renderAll();
    toast(state.lang === 'de' ? '📥 Backup wiederhergestellt!' : '📥 存档恢复成功！');
  } catch {
    toast(state.lang === 'de' ? '❌ Ungültiger Code!' : '❌ 存档码无效！', 'warn');
  }
}

async function resetProgressOnly(): Promise<void> {
  state.balance = 0;
  state.xp = 0;
  state.activeRelic = null;
  state.relicDailyClaims = {};
  state.resonanceEggs = 0;
  state.resonanceSubCount = 0;
  state.taskLogs = {};
  state.pendingRequests = [];
  await persist();
  renderAll();
  toast(state.lang === 'de' ? '🔄 Auf 0 zurückgesetzt!' : '🔄 积分与等级已清零！');
}

async function toggleLang(): Promise<void> {
  state.lang = state.lang === 'zh' ? 'de' : 'zh';
  await persist();
  initWeeklyAndMonthlyPickers();
  renderAll();
}

async function reloadFromCloud(): Promise<void> {
  const [remote, chMod, mathMod, dkMod, hzMod] = await Promise.all([
    GrowthCore.pullMainState(),
    GrowthCore.loadModuleData<Partial<ChallengeState> | null>('challenge', null),
    GrowthCore.loadModuleData<Partial<MathModuleCache> | null>('math', null),
    GrowthCore.loadModuleData<Partial<DiktatModuleCache> | null>('diktat', null),
    GrowthCore.loadModuleData<Partial<HanziModuleCache> | null>('hanzi', null),
  ]);
  if (remote) state = { ...state, ...remote };
  if (chMod) challengeCache = { ...challengeCache, ...chMod };
  if (mathMod) mathModCache = { ...mathModCache, ...mathMod };
  if (dkMod) diktatModCache = { ...diktatModCache, ...dkMod };
  if (hzMod) hanziModCache = { ...hanziModCache, ...hzMod };
  renderAll();
  toast(state.lang === 'de' ? '☁️ Synchronisiert!' : '☁️ 已同步最新云端状态');
}

// ==================== AI 批量配置 JSON 导入 / 导出 ====================
function openBulkJsonModal(): void {
  const isDe = state.lang === 'de';
  setText('ui-bulk-modal-title', isDe ? '🤖 KI-Massenkonfiguration' : '🤖 AI 批量配置');
  setText('ui-bulk-modal-sub', isDe ? 'Prompt kopieren & KI-JSON einfügen' : '复制通用提示词生成 JSON');
  setText('ui-prompt-box-title', isDe ? 'Schritt 1: Prompt kopieren' : '第 1 步：复制提示词');
  setText('ui-copy-prompt-btn', isDe ? '📋 Prompt kopieren' : '📋 复制 AI 提示词');
  setText(
    'ui-prompt-box-desc',
    isDe
      ? 'Füge den Prompt in ChatGPT / Gemini ein und ergänze deine Wünsche für Aufgaben, Belohnungen, Regeln & Spezial-Challenge.'
      : '粘贴给 ChatGPT / Gemini / 豆包，补充家庭需求即可生成含任务、奖励、规则及特训营清单的 JSON。'
  );
  setText('ui-json-area-label', isDe ? 'Schritt 2: JSON-Daten' : '第 2 步：JSON 数据');
  setText('ui-paste-bulk-btn', isDe ? '📥 Einfügen' : '📥 一键粘贴');
  setText('ui-export-rules-btn', isDe ? '📤 Exportieren' : '📤 导出当前');
  setText('ui-copy-json-btn', isDe ? 'Kopieren' : '复制');
  setText('opt-mode-merge', isDe ? 'Zusammenführen (Empfohlen)' : '智能合并（推荐）');
  setText('opt-mode-replace', isDe ? 'Vollständig ersetzen' : '全量替换');
  setText('ui-apply-bulk-btn', isDe ? '✅ Importieren & Sync' : '✅ 解析并同步云端');
  previewBulkJsonInput();

  byId('bulk-json-modal')?.classList.remove('hidden');
}

async function pasteBulkJsonFromClipboard(): Promise<void> {
  const text = await readClipboardText();
  const box = byId<HTMLTextAreaElement>('bulk-json-textarea');
  if (text && box) {
    box.value = text;
    previewBulkJsonInput();
    toast(state.lang === 'de' ? '📥 Aus Zwischenablage eingefügt' : '📥 已从剪贴板粘贴');
  } else {
    toast(state.lang === 'de' ? 'Bitte manuell einfügen' : '请手动粘贴内容', 'warn');
  }
}

function previewBulkJsonInput(): void {
  const box = byId('bulk-json-preview');
  if (!box) return;
  const raw = getInputValue('bulk-json-textarea').trim();
  if (!raw) {
    box.classList.add('hidden');
    return;
  }
  const isDe = state.lang === 'de';
  const res = extractJsonFromAiOutput<RawBulkJson>(raw);
  box.classList.remove('hidden');
  if (!res.ok || !res.data) {
    box.className = 'px-3 py-2 rounded-xl text-xs font-bold bg-rose-500/15 border border-rose-400/35 text-rose-200';
    box.textContent = isDe ? '⚠️ JSON noch unvollständig oder ungültig' : '⚠️ JSON 格式尚未完整，请确认已复制完整回复';
    return;
  }
  const d = res.data;
  const tCount = Array.isArray(d.tasks) ? d.tasks.length : 0;
  const rCount = Array.isArray(d.rewards) ? d.rewards.length : 0;
  const pCount = Array.isArray(d.penalties) ? d.penalties.length : 0;
  const hasCh = Boolean(d.challenge && typeof d.challenge === 'object');
  box.className = 'px-3 py-2 rounded-xl text-xs font-bold bg-emerald-500/15 border border-emerald-400/35 text-emerald-200';
  box.textContent = isDe
    ? `✅ Bereit: ${tCount} Aufgaben · ${rCount} Belohnungen · ${pCount} Regeln${hasCh ? ' · Challenge' : ''}`
    : `✅ 校验通过：${tCount} 项任务 · ${rCount} 项奖励 · ${pCount} 条警钟${hasCh ? ' · 含特训营' : ''}`;
}

function closeBulkJsonModal(): void {
  byId('bulk-json-modal')?.classList.add('hidden');
}

function copyParentAiPrompt(): void {
  const isDe = state.lang === 'de';
  const promptText = getParentAiPrompt(isDe);
  const doneMsg = isDe ? '📋 KI-Prompt kopiert!' : '📋 通用 AI 提示词已复制！';

  if (navigator.clipboard?.writeText) {
    navigator.clipboard
      .writeText(promptText)
      .then(() => {
        toast(doneMsg);
      })
      .catch(() => {
        const box = byId<HTMLTextAreaElement>('bulk-json-textarea');
        if (box) {
          box.value = promptText;
          box.select();
          document.execCommand('copy');
        }
        toast(doneMsg);
      });
  } else {
    const box = byId<HTMLTextAreaElement>('bulk-json-textarea');
    if (box) {
      box.value = promptText;
      box.select();
      document.execCommand('copy');
    }
    toast(doneMsg);
  }
}

function exportRulesJsonToBox(): void {
  const exportObj = {
    tasks: (state.tasks || []).map(({ id: _id, ...rest }) => rest),
    rewards: (state.rewards || []).map(({ id: _id, ...rest }) => rest),
    penalties: (state.penalties || []).map(({ id: _id, ...rest }) => rest),
    challenge: {
      active: Boolean(challengeCache.active),
      titleZh: challengeCache.titleZh,
      titleDe: challengeCache.titleDe,
      totalDays: challengeCache.totalDays,
      dailyPts: challengeCache.dailyPts,
      dailyXp: challengeCache.dailyXp,
      checklist: (challengeCache.checklist || []).map(({ id: _id, ...rest }) => rest),
    },
  };
  setInputValue('bulk-json-textarea', JSON.stringify(exportObj, null, 2));
  toast(state.lang === 'de' ? '📤 Exportiert!' : '📤 已导出当前配置（含特训营）！');
}

function copyRulesJsonFromBox(): void {
  const box = byId<HTMLTextAreaElement>('bulk-json-textarea');
  if (!box || !box.value.trim()) return;
  copyText(box.value, box);
  toast(state.lang === 'de' ? '📋 Kopiert!' : '📋 已复制！');
}

interface RawBulkTask {
  id?: string;
  icon?: string;
  zh?: string;
  de?: string;
  pts?: number;
  freqType?: string;
  dailyLimit?: number;
  cooldownHours?: number;
  weeklyDays?: unknown[];
  monthlyDates?: unknown[];
}

interface RawBulkItem {
  id?: string;
  icon?: string;
  zh?: string;
  de?: string;
  cost?: number;
}

interface RawBulkChallenge {
  active?: boolean;
  titleZh?: string;
  titleDe?: string;
  totalDays?: number;
  dailyPts?: number;
  dailyXp?: number;
  checklist?: Array<{ id?: string; icon?: string; zh?: string; de?: string }>;
}

interface RawBulkJson {
  tasks?: RawBulkTask[];
  rewards?: RawBulkItem[];
  penalties?: RawBulkItem[];
  challenge?: RawBulkChallenge;
}

async function applyBulkJsonImport(): Promise<void> {
  const raw = getInputValue('bulk-json-textarea').trim();
  if (!raw) {
    toast(state.lang === 'de' ? 'Bitte JSON einfügen!' : '请先粘贴 JSON 内容！', 'warn');
    return;
  }

  try {
    const extracted = extractJsonFromAiOutput<RawBulkJson>(raw);
    if (!extracted.ok || !extracted.data) {
      toast(state.lang === 'de' ? '❌ Ungültiges JSON' : '❌ JSON 格式不符合规范', 'warn');
      return;
    }
    const parsed = extracted.data;
    const mode = getInputValue('bulk-import-mode');

    const hasTasks = Array.isArray(parsed.tasks);
    const hasRewards = Array.isArray(parsed.rewards);
    const hasPenalties = Array.isArray(parsed.penalties);
    const hasChallenge = Boolean(parsed.challenge && typeof parsed.challenge === 'object');

    if (!hasTasks && !hasRewards && !hasPenalties && !hasChallenge) {
      toast(state.lang === 'de' ? '❌ Ungültiges JSON' : '❌ JSON 格式不符合规范', 'warn');
      return;
    }

    const nowBase = Date.now();
    const normTasks: TaskItem[] = (parsed.tasks || [])
      .filter((x): x is RawBulkTask & { zh: string } => Boolean(x && x.zh))
      .map((tk, i) => ({
        id: tk.id || `t_${nowBase}_${i}`,
        icon: String(tk.icon || '⭐').trim(),
        zh: String(tk.zh).trim(),
        de: String(tk.de || tk.zh).trim(),
        pts: Math.max(1, Number(tk.pts) || 6),
        freqType:
          tk.freqType === 'daily' || tk.freqType === 'weekly' || tk.freqType === 'monthly'
            ? tk.freqType
            : 'daily',
        dailyLimit: Math.max(1, Number(tk.dailyLimit) || 1),
        cooldownHours: Math.max(0, Number(tk.cooldownHours) || 0),
        weeklyDays:
          Array.isArray(tk.weeklyDays) && tk.weeklyDays.length ? tk.weeklyDays.map(Number) : [1],
        monthlyDates:
          Array.isArray(tk.monthlyDates) && tk.monthlyDates.length
            ? tk.monthlyDates.map(Number)
            : [1],
      }));

    const normRewards: RewardItem[] = (parsed.rewards || [])
      .filter((x): x is RawBulkItem & { zh: string } => Boolean(x && x.zh))
      .map((rw, i) => ({
        id: rw.id || `rw_${nowBase}_${i}`,
        icon: String(rw.icon || '🎁').trim(),
        zh: String(rw.zh).trim(),
        de: String(rw.de || rw.zh).trim(),
        cost: Math.max(1, Number(rw.cost) || 50),
      }));

    const normPenalties: PenaltyItem[] = (parsed.penalties || [])
      .filter((x): x is RawBulkItem & { zh: string } => Boolean(x && x.zh))
      .map((p, i) => ({
        id: p.id || `p_${nowBase}_${i}`,
        icon: String(p.icon || '⚡').trim(),
        zh: String(p.zh).trim(),
        de: String(p.de || p.zh).trim(),
        cost: Math.max(1, Number(p.cost) || 10),
      }));

    if (mode === 'replace') {
      if (hasTasks) state.tasks = normTasks;
      if (hasRewards) state.rewards = normRewards;
      if (hasPenalties) state.penalties = normPenalties;
    } else {
      const mergeByName = <T extends { id: string; zh: string }>(
        existingList: T[] | undefined,
        incomingList: T[]
      ): T[] => {
        const list = [...(existingList || [])];
        incomingList.forEach((item) => {
          const idx = list.findIndex((x) => x.zh === item.zh);
          if (idx >= 0) list[idx] = { ...item, id: list[idx].id };
          else list.push(item);
        });
        return list;
      };
      if (hasTasks) state.tasks = mergeByName(state.tasks, normTasks);
      if (hasRewards) state.rewards = mergeByName(state.rewards, normRewards);
      if (hasPenalties) state.penalties = mergeByName(state.penalties, normPenalties);
    }

    if (hasChallenge && parsed.challenge) {
      const c = parsed.challenge;
      const incomingChk: ChallengeChecklistItem[] | null = Array.isArray(c.checklist)
        ? c.checklist
            .filter((x): x is { id?: string; icon?: string; zh: string; de?: string } =>
              Boolean(x && x.zh)
            )
            .map((it, idx) => ({
              id: it.id || `chk_${nowBase}_${idx}`,
              icon: String(it.icon || '✅').trim(),
              zh: String(it.zh).trim(),
              de: String(it.de || it.zh).trim(),
            }))
        : null;
      challengeCache = {
        ...challengeCache,
        active: typeof c.active === 'boolean' ? c.active : true,
        titleZh: c.titleZh || challengeCache.titleZh,
        titleDe: c.titleDe || challengeCache.titleDe,
        totalDays: Number(c.totalDays) || challengeCache.totalDays,
        dailyPts: Number(c.dailyPts) || challengeCache.dailyPts,
        dailyXp: Number(c.dailyXp) || challengeCache.dailyXp,
        checklist: incomingChk || challengeCache.checklist,
      };
      await persistChallengeData();
    }

    await persist();
    renderAll();
    closeBulkJsonModal();
    toast(
      state.lang === 'de'
        ? '✅ Konfiguration importiert!'
        : '✅ 批量配置（含挑战营）已同步云端！'
    );
  } catch {
    toast(state.lang === 'de' ? '❌ JSON-Fehler' : '❌ JSON 格式解析失败', 'warn');
  }
}

// ==================== 全局暴露所有内联事件处理函数 ====================
Object.assign(window, {
  switchGateType,
  generateGateQuestion,
  verifyParentGate,
  lockParentPanel,
  saveParentPin,
  clearParentPin,
  toggleFullscreenMode,
  switchParentTab,
  switchRulesSubTab,
  switchSubjectFilter,
  approveAllPendingRequests,
  pasteBulkJsonFromClipboard,
  previewBulkJsonInput,
  toggleSection,
  expandOrCollapseAll,
  toggleLang,
  reloadFromCloud,
  approveRequest,
  rejectRequest,
  toggleChallengeActive,
  saveChallengeCheckItem,
  editChallengeCheckItem,
  resetCheckItemForm,
  deleteChallengeCheckItem,
  saveChallengeConfig,
  adminToggleChallengeToday,
  resetChallengeCycle,
  openHaYamlModal,
  closeHaYamlModal,
  copyHaYaml,
  openHistoryModal,
  closeHistoryModal,
  createManualCloudSnapshot,
  restoreCloudSnapshot,
  toggleMathLogDetails,
  toggleMathLeaderboardOptIn,
  rateMathLog,
  deleteMathLog,
  clearRatedMathLogs,
  toggleDiktatLeaderboardOptIn,
  rateDiktatLog,
  deleteDiktatLog,
  clearRatedDiktatLogs,
  toggleHanziLeaderboardOptIn,
  rateHanziLog,
  deleteHanziLog,
  clearRatedHanziLogs,
  pruneKvStorage,
  nudgeValue,
  saveBalanceAndXp,
  saveChildProfile,
  saveRelicMaxUses,
  saveStageThresholds,
  toggleWeeklyDay,
  toggleMonthlyDate,
  toggleMonthlyDatesDrawer,
  onFreqTypeChange,
  saveTaskItem,
  editTaskItem,
  resetTaskForm,
  deleteTaskItem,
  saveRewardItem,
  editRewardItem,
  resetRewardForm,
  deleteRewardItem,
  savePenaltyItem,
  editPenaltyItem,
  resetPenaltyForm,
  deletePenaltyItem,
  exportSaveCode,
  importSaveCode,
  resetProgressOnly,
  openBulkJsonModal,
  closeBulkJsonModal,
  copyParentAiPrompt,
  exportRulesJsonToBox,
  copyRulesJsonFromBox,
  applyBulkJsonImport,
});

// ==================== 初始化入口 ====================
async function init(): Promise<void> {
  initWeeklyAndMonthlyPickers();

  const [remote, chMod, mathMod, dkMod, hzMod] = await Promise.all([
    GrowthCore.pullMainState(),
    GrowthCore.loadModuleData<Partial<ChallengeState> | null>('challenge', null),
    GrowthCore.loadModuleData<Partial<MathModuleCache> | null>('math', null),
    GrowthCore.loadModuleData<Partial<DiktatModuleCache> | null>('diktat', null),
    GrowthCore.loadModuleData<Partial<HanziModuleCache> | null>('hanzi', null),
  ]);

  if (remote) state = { ...state, ...remote };
  if (chMod) challengeCache = { ...challengeCache, ...chMod };
  if (mathMod) mathModCache = { ...mathModCache, ...mathMod };
  if (dkMod) diktatModCache = { ...diktatModCache, ...dkMod };
  if (hzMod) hanziModCache = { ...hanziModCache, ...hzMod };

  if (sessionStorage.getItem(UNLOCKED_SESSION_KEY) === '1') {
    byId('parent-gate-overlay')?.classList.add('hidden');
    byId('parent-main-panel')?.classList.remove('hidden');
    renderAll();
  } else {
    switchGateType(/^\d{4}$/.test(String(state.parentPin || '')) ? 'pin' : 'math');
  }
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', () => {
    void init();
  });
} else {
  void init();
}

async function savePomodoroPlan(): Promise<void> {
  const enabled = Boolean(byId<HTMLInputElement>('pomo-plan-enabled')?.checked);
  const rewardCoins = Math.max(0, Number(byId<HTMLInputElement>('pomo-reward-coins')?.value) || 0);
  const rewardXp = Math.max(0, Number(byId<HTMLInputElement>('pomo-reward-xp')?.value) || 0);
  const penaltyCoins = Math.max(0, Number(byId<HTMLInputElement>('pomo-penalty-coins')?.value) || 0);
  state.pomodoroRewardPlan = {
    enabled,
    rewardCoins,
    rewardXp,
    penaltyCoins,
    labelZh: '番茄专注奖励计划',
    labelDe: 'Pomodoro Belohnungsplan',
  };
  await persist();
  await GrowthCore.saveModuleData('pomodoro', {
    rewardPlan: state.pomodoroRewardPlan,
    failedLogs: state.pomodoroFailLogs || [],
  });
  toast(state.lang === 'de' ? 'Pomodoro-Plan gespeichert' : '番茄钟奖励计划已保存并同步');
}
(window as unknown as { savePomodoroPlan?: typeof savePomodoroPlan }).savePomodoroPlan = savePomodoroPlan;
