import '@styles/app.css';
import {
  DEFAULT_THRESHOLDS,
  GrowthCore,
  GrowthModules,
  GrowthThemes,
  escapeHtml,
  formatCountdownDiff,
  getLocalDateStr,
  getStageInfo,
  isSoundEnabled,
  playSound,
  registerServiceWorker,
  resolveCountdownTarget,
  showToast,
  spawnStageParticles,
  t,
  toggleFullscreen,
  toggleSound,
  type ChallengeState,
  type CountdownItem,
  type CountdownModuleState,
  type MainState,
} from '@core/index';

registerServiceWorker();

const isFileProtocol = window.location.protocol === 'file:';

let state: MainState = {
  theme: 'dragon',
  lang: 'zh',
  childName: '小勇士',
  balance: 0,
  xp: 0,
  stageThresholds: [...DEFAULT_THRESHOLDS],
  pendingRequests: [],
  updatedAt: Date.now(),
};

let challengeCache: ChallengeState = {
  active: false,
  titleZh: '21天书包与文具自主整理特训营',
  titleDe: '21-Tage Ranzen- & Ordnung-Challenge',
  totalDays: 21,
  dailyPts: 5,
  dailyXp: 10,
  completedDates: [],
};

let allCountdowns: CountdownItem[] = [];
let comboCount = 0;
let lastTapTime = 0;

function byId<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

async function forcePullAllFromCloud(): Promise<void> {
  const { room, token } = GrowthCore.getCredentials();
  if (!room || !token || isFileProtocol) return;

  const [remoteMain, remoteCh, remoteCd] = await Promise.all([
    GrowthCore.pullMainState(),
    GrowthCore.loadModuleData<ChallengeState | null>('challenge', null),
    GrowthCore.loadModuleData<CountdownModuleState | null>('countdown', null),
  ]);

  if (remoteMain) state = { ...state, ...remoteMain };
  if (remoteCh) challengeCache = { ...challengeCache, ...remoteCh };
  if (remoteCd && Array.isArray(remoteCd.items)) allCountdowns = remoteCd.items;
}

function updateAuthModalI18n(): void {
  const isDe = state.lang === 'de';
  const setText = (id: string, text: string) => {
    const el = byId(id);
    if (el) el.textContent = text;
  };
  setText('ui-auth-title', isDe ? 'Accompanying Familien-Zugang' : 'Accompanying 家庭空间通行证');
  setText('auth-tab-login', isDe ? '🔑 Mit Raumcode anmelden' : '🔑 已有房间号登录');
  setText('auth-tab-apply', isDe ? '✉️ Neuen Raum beantragen' : '✉️ 邮箱申请新空间');
  const loginDesc = byId('ui-login-desc');
  if (loginDesc) {
    loginDesc.innerHTML = isDe
      ? 'Bitte gib deinen <strong>Raumcode</strong> und <strong>Zugangsschlüssel</strong> aus der Bestätigungs-E-Mail ein:'
      : '请输入审批邮件收到的<strong>家庭房间号</strong>与<strong>访问密钥</strong>：';
  }
  const roomInput = byId<HTMLInputElement>('login-room-code');
  if (roomInput) roomInput.placeholder = isDe ? 'Raumcode (z. B. ACC-1234)' : '家庭房间号 (例如 ACC-1234)';
  const tokInput = byId<HTMLInputElement>('login-access-token');
  if (tokInput) {
    tokInput.placeholder = isDe
      ? '32-stelliger Zugangsschlüssel (Access Token)'
      : '32位访问密钥 (Access Token)';
  }
  setText('btn-submit-login', isDe ? 'Prüfen & Cloud-Raum verbinden' : '验证并连接云端 KV 空间');
  setText('ui-migrate-hint', isDe ? 'Backup-Code aus altem System?' : '有老系统的存档码？');
  setText('ui-migrate-link', isDe ? 'Zur Daten-Migration ➔' : '前往老数据无损迁移 ➔');
  setText(
    'ui-apply-desc',
    isDe
      ? 'Zum Schutz der Kinderdaten wird jeder neue Familienraum kurz per E-Mail freigegeben:'
      : '为保障儿童数据隐私与 AI 资源安全，新空间需经管理员邮件审核：'
  );
  const emailInput = byId<HTMLInputElement>('apply-parent-email');
  if (emailInput) {
    emailInput.placeholder = isDe
      ? 'Eltern-E-Mail (z. B. parent@example.com)'
      : '家长接收邮箱 (例如 parent@example.com)';
  }
  const childInput = byId<HTMLInputElement>('apply-child-name');
  if (childInput) {
    childInput.placeholder = isDe
      ? 'Spitzname des Kindes (z. B. Lukas)'
      : '孩子昵称 (例如 Lukas / 小勇士)';
  }
  setText('btn-submit-apply', isDe ? '📨 Antrag per E-Mail absenden' : '📨 发送开通申请邮件');
}

function renderDashboardCountdowns(): void {
  const box = byId('dashboard-countdown-widget');
  if (!box) return;
  const isDe = state.lang === 'de';
  const now = Date.now();
  const topFive = [...allCountdowns]
    .sort((a, b) => {
      const ta = resolveCountdownTarget(a, now);
      const tb = resolveCountdownTarget(b, now);
      const doneA = ta <= now;
      const doneB = tb <= now;
      if (doneA !== doneB) return doneA ? 1 : -1;
      return doneA ? tb - ta : ta - tb;
    })
    .slice(0, 5);

  if (topFive.length === 0) {
    box.innerHTML = `
      <a href="/countdown.html" class="col-span-full pill-surface rounded-xl p-3 text-center text-xs text-slate-300 hover:border-amber-400/50 transition">
        ${isDe ? '⏳ Tippe hier, um deinen ersten Countdown zu erstellen!' : '⏳ 点击这里添加你的第一个重要日倒计时（生日 / 假期 / 比赛）！'}
      </a>`;
    return;
  }

  box.innerHTML = topFive
    .map((item, idx) => {
      const effTarget = resolveCountdownTarget(item, now);
      const diff = effTarget - now;
      const isDone = diff <= 0;
      const isUrgent = !isDone && diff <= 24 * 3600 * 1000;
      const timeStr = formatCountdownDiff(diff, state.lang, item.doneMsg);
      const spanClass = idx === 0 ? 'sm:col-span-2 border-amber-400/50' : '';

      return `
        <a href="/countdown.html" class="${spanClass} pill-surface hover:border-amber-400/60 transition rounded-xl p-2.5 flex items-center justify-between gap-2 ${isDone ? 'border-emerald-400/60 bg-emerald-950/30' : ''}">
          <div class="flex items-center gap-2 min-w-0">
            <span class="text-xl shrink-0">${escapeHtml(item.icon || '⏳')}</span>
            <div class="min-w-0">
              <div class="text-xs font-bold text-white truncate">${escapeHtml(item.title)}</div>
              ${idx === 0 && !isDone ? `<div class="text-[10px] text-amber-300/90 font-semibold">${isDe ? 'Nächster Termin' : '最近即将到来'}</div>` : ''}
            </div>
          </div>
          <span data-dash-cd-target="${effTarget}" data-dash-cd-done="${escapeHtml(item.doneMsg || 'COMPLETED')}" class="px-2 py-1 rounded-lg ${
            isDone
              ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/50'
              : isUrgent
                ? 'bg-rose-500/25 text-rose-200 animate-pulse'
                : 'bg-amber-500/20 text-amber-300'
          } font-mono font-black text-xs shrink-0">${escapeHtml(timeStr)}</span>
        </a>`;
    })
    .join('');
}

function tickDashboardCountdowns(): void {
  const now = Date.now();
  let needResort = false;
  document.querySelectorAll<HTMLElement>('[data-dash-cd-target]').forEach((el) => {
    const target = Number(el.getAttribute('data-dash-cd-target'));
    const doneLabel = el.getAttribute('data-dash-cd-done') || undefined;
    const diff = target - now;
    if (diff <= 0) {
      const nextText = formatCountdownDiff(0, state.lang, doneLabel);
      if (el.textContent !== nextText) needResort = true;
      el.textContent = nextText;
      return;
    }
    el.textContent = formatCountdownDiff(diff, state.lang);
  });
  if (needResort) renderDashboardCountdowns();
}

function renderAll(): void {
  const theme = GrowthThemes.get(state.theme);
  const isDe = state.lang === 'de';
  document.body.className = `accompanying-shell ${theme.bodyClass || ''} pb-14`;
  document.title = isDe ? 'Accompanying · Kinder-Begleiter' : 'Accompanying · 儿童陪伴成长看板';

  const setText = (id: string, text: string) => {
    const el = byId(id);
    if (el) el.textContent = text;
  };

  setText('header-emblem', theme.emblem);
  setText('app-main-title', t(theme.appTitle, state.lang));
  setText('app-sub-greeting', `${state.childName} · ${t(theme.greeting, state.lang)}`);
  setText('currency-icon', theme.currencyIcon);
  setText('currency-name-label', t(theme.currencyBalanceLabel, state.lang));
  setText('currency-balance', String(state.balance));
  setText('lang-label', isDe ? 'DE / 中文' : '中文 / DE');
  setText('sound-toggle-icon', isSoundEnabled() ? '🔊' : '🔇');
  const fsBtn = byId('btn-fullscreen-top');
  if (fsBtn) fsBtn.title = isDe ? 'Vollbild' : '全屏';
  setText('ui-help-btn', isDe ? 'Hilfe' : '帮助');

  const nextTheme = GrowthThemes.getNextTheme(state.theme);
  setText('theme-switch-icon', nextTheme.emblem);
  setText('theme-switch-label', t(nextTheme.appTitle, state.lang));

  setText('ui-checkin-badge', isDe ? 'Check-in' : '每日打卡');
  setText('ui-checkin-title', isDe ? 'Aufgaben & Wünsche' : '冒险任务 & 宝库');
  setText('ui-checkin-sub', isDe ? 'Punkte sammeln & einlösen' : '打卡赚积分 · 兑换心愿奖励');

  const pendingCount = (state.pendingRequests || []).length;
  const pPill = byId('pending-badge-pill');
  if (pPill) {
    pPill.textContent = isDe ? `${pendingCount} Offen` : `${pendingCount} 待审`;
    pPill.className =
      pendingCount > 0
        ? 'px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold animate-pulse'
        : 'px-2 py-0.5 rounded-full bg-white/10 text-slate-300 text-[10px] font-bold';
  }
  setText('ui-parent-title', isDe ? 'Eltern-Zentrale' : '中央家长管理台');
  setText('ui-parent-sub', isDe ? 'Prüfen · Aufgaben & Regeln' : '审批申请 · 自定义任务与奖励');

  const chBanner = byId('challenge-banner-entry');
  if (chBanner) {
    const isChActive = Boolean(challengeCache && challengeCache.active === true);
    chBanner.classList.toggle('hidden', !isChActive);
    if (isChActive) {
      const chDone = Array.isArray(challengeCache.completedDates) ? challengeCache.completedDates : [];
      const chTotal = Math.max(7, Number(challengeCache.totalDays) || 21);
      const todayDone = chDone.includes(getLocalDateStr());
      const pct = Math.min(100, Math.round((chDone.length / chTotal) * 100));

      setText('ui-ch-badge', isDe ? 'Challenge' : '限时特训');
      setText('ui-ch-banner-title', isDe ? challengeCache.titleDe || challengeCache.titleZh : challengeCache.titleZh);
      setText('ui-ch-banner-days', `${chDone.length} / ${chTotal} ${isDe ? 'Tage' : '天'}`);
      setText('ui-ch-banner-cta', isDe ? 'Öffnen ➔' : '去打卡 ➔');
      const bar = byId('ui-ch-banner-bar');
      if (bar) bar.style.width = `${pct}%`;

      const statusEl = byId('ui-ch-today-status');
      if (statusEl) {
        statusEl.textContent = todayDone
          ? isDe
            ? '✅ Heute erledigt'
            : '✅ 今日已完成'
          : isDe
            ? '⏳ Heute noch offen'
            : '⏳ 今日待打卡';
        statusEl.className = todayDone ? 'text-[10px] font-bold text-emerald-300' : 'text-[10px] font-bold text-amber-300';
      }
    }
  }

  setText('ui-cd-widget-title', isDe ? 'Nächste Termine · Top 5' : '即将到来 · 倒计时 Top 5');
  setText('ui-cd-manage-btn', isDe ? '＋ Verwalten' : '＋ 添加 / 管理');
  renderDashboardCountdowns();

  const creds = GrowthCore.getCredentials();
  const pill = byId('sync-status-pill');
  const dot = byId('sync-status-dot');
  if (pill && dot) {
    if (creds.room && creds.token) {
      pill.className =
        'flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[11px] font-bold shrink-0 max-w-[135px]';
      dot.className = 'w-2 h-2 rounded-full bg-emerald-400 shrink-0';
      setText('sync-status-text', creds.room);
    } else {
      pill.className =
        'flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-200 text-[11px] font-bold shrink-0 max-w-[135px]';
      dot.className = 'w-2 h-2 rounded-full bg-amber-400 shrink-0';
      setText(
        'sync-status-text',
        isFileProtocol ? (isDe ? 'Lokal-Vorschau' : '本地预览模式') : isDe ? 'Anmelden' : '登录 / 申请'
      );
    }
  }

  const info = getStageInfo(state.xp, theme, state.stageThresholds);
  setText('stage-badge', isDe ? `Stufe ${info.stageNum} / 9` : `阶段 ${info.stageNum} / 9`);
  setText('ui-gallery-btn', isDe ? 'Lexikon' : '图鉴');
  setText('stage-mult-badge', `✨ ${info.stageData.mult}x ${t(theme.currencyUnit, state.lang)}`);
  const svgStage = byId('partner-svg-stage');
  if (svgStage) svgStage.innerHTML = theme.renderStageSvg(info.stageNum, 'main');
  setText('partner-name', isDe ? info.stageData.de : info.stageData.zh);
  setText('partner-desc', isDe ? info.stageData.descDe : info.stageData.descZh);

  const progressFill = byId('progress-bar-fill');
  if (info.nextMin !== null) {
    const need = Math.max(1, info.nextMin - info.curMin);
    const have = Math.max(0, Math.min(need, state.xp - info.curMin));
    const pct = Math.min(100, Math.round((have / need) * 100));
    setText(
      'progress-stage-label',
      isDe ? `Stufe ${info.stageNum} ➔ ${info.stageNum + 1}` : `阶段 ${info.stageNum} ➔ ${info.stageNum + 1}`
    );
    setText('progress-xp-label', `${have} / ${need} XP`);
    if (progressFill) progressFill.style.width = `${pct}%`;
    setText('next-chest-hint', isDe ? `🎁 Truhe +${info.stageData.chest}` : `🎁 晋级宝箱 +${info.stageData.chest}`);
  } else {
    setText('progress-stage-label', isDe ? 'Stufe 9 · MAX' : '阶段 9 · 满级完全体');
    setText('progress-xp-label', `${state.xp} XP`);
    if (progressFill) progressFill.style.width = '100%';
  }
  setText('total-xp-label', isDe ? `Gesamt ${state.xp} XP` : `累计 ${state.xp} XP`);

  setText('ui-workshop-title', isDe ? 'Lern-Werkstatt (Punkte-Sync)' : '学科学习工坊（积分自动同步）');
  setText('ui-workshop-tag', isDe ? 'Module' : '可插拔扩展中心');
  setText('ui-dash-entry-title', isDe ? 'Live-Dashboard (Hoch- & Querformat)' : '客厅 & 平板一屏三联展示看板');
  setText(
    'ui-dash-entry-sub',
    isDe ? 'Partner · Aufgaben-Wall · Countdowns live' : '自动适配横竖屏 · 伙伴进度 · 任务墙 · 倒计时实时轮播'
  );
  setText('ui-dash-entry-btn', isDe ? 'Öffnen ➔' : '进入看板 ➔');

  updateAuthModalI18n();

  const modGrid = byId('modules-grid');
  if (modGrid) {
    const allModules = GrowthModules.getAllModules();
    const waitMsg = isDe ? 'Dieses Lernmodul folgt bald!' : '该学科模块正在开发中，敬请期待！';
    modGrid.innerHTML = allModules
      .map((mod) => {
        const ready = mod.status === 'ready';
        const badgeText = ready ? mod.badge || 'LIVE' : isDe ? 'Bald' : '即将上线';
        const badgeClass = mod.isNew
          ? 'bg-gradient-to-r from-rose-500 to-amber-500 text-white shadow-xs animate-pulse'
          : 'bg-black/25 text-white';
        return `
          <a href="${ready ? mod.url : '#'}" data-mod-ready="${ready ? '1' : '0'}" class="block rounded-2xl p-3 bg-gradient-to-br ${mod.accentClass} border transition hover:scale-[1.02]">
            <div class="flex items-center justify-between">
              <span class="text-xl">${mod.icon}</span>
              <span class="text-[10px] font-black px-2 py-0.5 rounded-full ${badgeClass}">${escapeHtml(badgeText)}</span>
            </div>
            <div class="font-bold text-xs text-white mt-1.5">${escapeHtml(t(mod.title, state.lang))}</div>
            <div class="text-[10px] text-slate-300 mt-0.5 line-clamp-2">${escapeHtml(t(mod.desc, state.lang))}</div>
          </a>`;
      })
      .join('');

    modGrid.querySelectorAll<HTMLAnchorElement>('a[data-mod-ready="0"]').forEach((link) => {
      link.addEventListener('click', (ev) => {
        ev.preventDefault();
        showToast(waitMsg);
      });
    });
  }
}

function handleStageTap(): void {
  const now = Date.now();
  comboCount = now - lastTapTime < 1300 ? comboCount + 1 : 1;
  lastTapTime = now;
  const pill = byId('combo-level-pill');
  const wrap = byId('stage-canvas-wrapper');
  const isDe = state.lang === 'de';
  const theme = GrowthThemes.get(state.theme);
  const emojis = theme.tapEmojis || ['🔥', '✨', '🔮', '⭐'];

  const ringColorMap: Record<string, string> = {
    kungfupanda: 'rgba(74,222,128,0.82)',
    nezha: 'rgba(249,115,22,0.88)',
  };
  const ringColor = ringColorMap[state.theme] || 'rgba(251,191,36,0.6)';

  if (comboCount >= 12) {
    comboCount = 0;
    playSound('ultimate', 12, state.theme);
    if (pill) {
      pill.classList.remove('hidden');
      pill.textContent = isDe ? '👑 Lv.4 ULTIMATIV!' : '👑 4级终极奥义！';
    }
    const ultEmojis =
      state.theme === 'kungfupanda'
        ? ['🐼', '🥟', '🎋', '💥']
        : state.theme === 'nezha'
          ? ['🔥', '🪷', '⚡', '💫']
          : ['👑', '🌟', '✨', '🌈'];
    spawnStageParticles(wrap, ultEmojis, 16, state.theme === 'nezha' ? 'rgba(239,68,68,0.9)' : 'rgba(250,204,21,0.85)');
  } else {
    playSound('tap', comboCount, state.theme);
    if (comboCount >= 3 && pill) {
      pill.classList.remove('hidden');
      pill.textContent = `⚡ Lv.${comboCount >= 6 ? 2 : 1}`;
    }
    spawnStageParticles(wrap, emojis, comboCount >= 6 ? 10 : 6, ringColor);
  }

  setTimeout(() => {
    if (Date.now() - lastTapTime >= 1500 && pill) pill.classList.add('hidden');
  }, 1600);
}

function openGalleryModal(): void {
  const theme = GrowthThemes.get(state.theme);
  const isDe = state.lang === 'de';
  const unit = t(theme.currencyUnit, state.lang);
  const titleEl = byId('gallery-modal-title');
  if (titleEl) titleEl.textContent = `📖 ${t(theme.appTitle, state.lang)}`;
  const listEl = byId('gallery-list');
  if (listEl) {
    listEl.innerHTML = theme.stages
      .map((st, idx) => {
        const reqXp = (state.stageThresholds || DEFAULT_THRESHOLDS)[idx] ?? DEFAULT_THRESHOLDS[idx];
        const unlocked = state.xp >= reqXp;
        return `
          <div class="rounded-2xl p-3 border ${unlocked ? 'bg-amber-500/10 border-amber-400/40' : 'bg-slate-950/60 border-white/10 opacity-75'} flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0 flex-1">
              <div class="w-16 h-16 rounded-2xl bg-slate-950/70 border border-white/10 p-1 shrink-0 flex items-center justify-center">${theme.renderStageSvg(st.stage, `gal_${st.stage}`)}</div>
              <div class="min-w-0">
                <div class="text-xs font-extrabold text-amber-300">${isDe ? `Stufe ${st.stage}` : `阶段 ${st.stage}`} · ${escapeHtml(isDe ? st.de : st.zh)}</div>
                <div class="text-[11px] text-slate-300 mt-0.5">${escapeHtml(isDe ? st.descDe : st.descZh)}</div>
                <div class="text-[10px] text-emerald-300 mt-1">${escapeHtml(unit)} ×${st.mult} · 🎁 +${st.chest}</div>
              </div>
            </div>
            <span class="px-2.5 py-1 rounded-full text-xs font-black shrink-0 ${unlocked ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-slate-400'}">${unlocked ? '✅' : '🔒'} ${reqXp} XP</span>
          </div>`;
      })
      .join('');
  }
  byId('gallery-modal')?.classList.remove('hidden');
}

function switchAuthTab(tab: 'login' | 'apply'): void {
  const isLogin = tab === 'login';
  const tabLogin = byId('auth-tab-login');
  const tabApply = byId('auth-tab-apply');
  if (tabLogin) {
    tabLogin.className = isLogin
      ? 'py-2 rounded-xl text-xs font-black bg-amber-500 text-slate-950 transition'
      : 'py-2 rounded-xl text-xs font-bold text-slate-300 hover:text-white transition';
  }
  if (tabApply) {
    tabApply.className = !isLogin
      ? 'py-2 rounded-xl text-xs font-black bg-amber-500 text-slate-950 transition'
      : 'py-2 rounded-xl text-xs font-bold text-slate-300 hover:text-white transition';
  }
  byId('auth-panel-login')?.classList.toggle('hidden', !isLogin);
  byId('auth-panel-apply')?.classList.toggle('hidden', isLogin);
}

function openAuthModal(): void {
  const creds = GrowthCore.getCredentials();
  const roomInput = byId<HTMLInputElement>('login-room-code');
  const tokenInput = byId<HTMLInputElement>('login-access-token');
  if (roomInput) roomInput.value = creds.room || '';
  if (tokenInput) tokenInput.value = creds.token || '';
  updateAuthModalI18n();
  switchAuthTab('login');
  byId('auth-space-modal')?.classList.remove('hidden');
}

async function submitRoomLogin(): Promise<void> {
  const isDe = state.lang === 'de';
  const room = (byId<HTMLInputElement>('login-room-code')?.value || '').trim().toUpperCase();
  const token = (byId<HTMLInputElement>('login-access-token')?.value || '').trim();
  if (!room || !token) {
    showToast(isDe ? 'Bitte Raumcode und Token eingeben!' : '请输入完整的房间号与访问密钥！', 'warn');
    return;
  }

  if (isFileProtocol) {
    GrowthCore.clearPreviousRoomLocalCaches(room);
    GrowthCore.setCredentials(room, token);
    byId('auth-space-modal')?.classList.add('hidden');
    renderAll();
    showToast(isDe ? `✅ Lokal-Vorschau für ${room} aktiviert!` : `✅ 本地预览模式已绑定 ${room}！`, 'success');
    return;
  }

  try {
    const valid = await GrowthCore.verifyRoom(room, token);
    if (!valid) {
      showToast(isDe ? '❌ Ungültiger Raumcode oder Token!' : '❌ 房间号或访问密钥无效！', 'warn');
      return;
    }
    GrowthCore.clearPreviousRoomLocalCaches(room);
    GrowthCore.setCredentials(room, token);
    await forcePullAllFromCloud();
    byId('auth-space-modal')?.classList.add('hidden');
    renderAll();
    showToast(isDe ? `✅ Mit Raum ${room} verbunden!` : `✅ 已连接家庭空间 ${room}！`, 'success');
  } catch {
    showToast(isDe ? 'Netzwerkfehler' : '网络请求失败', 'warn');
  }
}

async function submitSpaceApplication(): Promise<void> {
  const isDe = state.lang === 'de';
  if (isFileProtocol) {
    showToast(isDe ? 'Nur auf dem Server verfügbar' : '本地静态预览不支持发送邮件，部署后即可正常申请', 'warn');
    return;
  }
  const email = (byId<HTMLInputElement>('apply-parent-email')?.value || '').trim();
  const childName = (byId<HTMLInputElement>('apply-child-name')?.value || '').trim() || '小勇士';
  if (!email || !email.includes('@')) {
    showToast(isDe ? 'Bitte gültige E-Mail eingeben!' : '请输入有效的邮箱地址！', 'warn');
    return;
  }
  try {
    const data = await GrowthCore.applyNewSpace(email, childName);
    if (data.ok) {
      showToast(isDe ? '📨 Antrag gesendet!' : '📨 申请已提交！', 'success');
      byId('auth-space-modal')?.classList.add('hidden');
    } else {
      showToast(data.error || (isDe ? 'Fehler' : '提交失败'), 'warn');
    }
  } catch {
    showToast(isDe ? 'Netzwerkfehler' : '网络异常', 'warn');
  }
}

function bindEvents(): void {
  byId('sync-status-pill')?.addEventListener('click', openAuthModal);
  byId('btn-cycle-theme')?.addEventListener('click', async () => {
    const next = GrowthThemes.getNextTheme(state.theme);
    state.theme = next.id;
    playSound('coin', 1, state.theme);
    await GrowthCore.pushMainState(state);
    renderAll();
  });
  byId('btn-toggle-lang')?.addEventListener('click', async () => {
    state.lang = state.lang === 'zh' ? 'de' : 'zh';
    await GrowthCore.pushMainState(state);
    renderAll();
  });
  byId('btn-toggle-sound')?.addEventListener('click', () => {
    const enabled = toggleSound();
    const icon = byId('sound-toggle-icon');
    if (icon) icon.textContent = enabled ? '🔊' : '🔇';
  });
  byId('btn-fullscreen-top')?.addEventListener('click', () => {
    toggleFullscreen(() => {
      showToast(
        state.lang === 'de'
          ? 'Tipp: Zum Startbildschirm hinzufügen für Vollbild'
          : '提示：点击浏览器菜单「添加到主屏幕」可永久全屏无地址栏'
      );
    });
  });
  byId('btn-open-gallery')?.addEventListener('click', openGalleryModal);
  byId('btn-close-gallery')?.addEventListener('click', () => byId('gallery-modal')?.classList.add('hidden'));
  byId('gallery-modal')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) byId('gallery-modal')?.classList.add('hidden');
  });
  byId('stage-canvas-wrapper')?.addEventListener('click', handleStageTap);
  byId('btn-close-auth')?.addEventListener('click', () => byId('auth-space-modal')?.classList.add('hidden'));
  byId('auth-space-modal')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) byId('auth-space-modal')?.classList.add('hidden');
  });
  byId('auth-tab-login')?.addEventListener('click', () => switchAuthTab('login'));
  byId('auth-tab-apply')?.addEventListener('click', () => switchAuthTab('apply'));
  byId('btn-submit-login')?.addEventListener('click', () => void submitRoomLogin());
  byId('btn-submit-apply')?.addEventListener('click', () => void submitSpaceApplication());
}

window.addEventListener('DOMContentLoaded', async () => {
  bindEvents();

  const localMain = GrowthCore.getMainState();
  if (localMain) state = { ...state, ...localMain };
  try {
    const localCh = localStorage.getItem('accompanying_mod_challenge_v1');
    if (localCh) challengeCache = { ...challengeCache, ...(JSON.parse(localCh) as ChallengeState) };
    const localCd = localStorage.getItem('accompanying_mod_countdown_v1');
    if (localCd) {
      const parsedCd = JSON.parse(localCd) as CountdownModuleState;
      if (Array.isArray(parsedCd.items)) allCountdowns = parsedCd.items;
    }
  } catch {
    // ignore corrupted local cache
  }

  const creds = GrowthCore.getCredentials();
  if (creds.room && creds.token && !isFileProtocol) {
    GrowthCore.clearPreviousRoomLocalCaches(creds.room);
    await forcePullAllFromCloud();
  }

  if (allCountdowns.length === 0) {
    const christmas = new Date(new Date().getFullYear(), 11, 24, 18, 0, 0);
    if (christmas.getTime() < Date.now()) christmas.setFullYear(christmas.getFullYear() + 1);
    allCountdowns = [
      {
        id: 'cd_default_1',
        icon: '🎄',
        title: 'Weihnachten / 圣诞节平安夜',
        targetTs: christmas.getTime(),
        repeat: 'yearly',
      },
    ];
  }

  renderAll();
  setInterval(tickDashboardCountdowns, 1000);
});
