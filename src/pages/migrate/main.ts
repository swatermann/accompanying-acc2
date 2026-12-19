import '@styles/app.css';
import {
  ACTIVE_ROOM_GUARD_KEY,
  GrowthCore,
  GrowthThemes,
  clearAllBrowserCaches,
  decodeSaveCode,
  escapeHtml,
  registerServiceWorker,
  type LangCode,
  type MainState,
} from '@core/index';

registerServiceWorker();

interface MigrateI18nBundle {
  langBtn: string;
  title: string;
  desc: string;
  step1: string;
  roomPh: string;
  tokenPh: string;
  step2: string;
  autoBtn: string;
  codePh: string;
  previewOk: string;
  btnPreview: string;
  btnExec: string;
  noLocal: string;
  noCode: string;
  checkOk: string;
  badCode: string;
  noCreds: string;
  success: string;
  fail: string;
  resetHint: string;
  resetBtn: string;
  resetDone: string;
}

const I18N: Record<LangCode, MigrateI18nBundle> = {
  zh: {
    langBtn: 'DE',
    title: '老系统数据无损迁移助手',
    desc: '将原打卡系统中的龙珠/金加隆余额、累计 XP、孵化阶段、七星共鸣进度、荣誉殿堂以及自定义任务/奖励完整迁移至新的 Accompanying 空间。',
    step1: '第 1 步：确认目标新家庭空间凭证',
    roomPh: '新房间号 (如 ACC-1234)',
    tokenPh: '访问密钥 (Access Token)',
    step2: '第 2 步：粘贴老系统「复制存档码」内容',
    autoBtn: '自动读取本机老存档',
    codePh: '请打开老系统 -> 家长设置 -> 点击「复制存档码」，然后粘贴到这里...',
    previewOk: '✅ 解析成功，即将迁移以下完整资产：',
    btnPreview: '解析预览',
    btnExec: '确认写入新空间 KV',
    noLocal: '⚠️ 当前浏览器未检测到老系统本地缓存，请从老系统点击「复制存档码」粘贴。',
    noCode: '⚠️ 请先粘贴老系统存档码！',
    checkOk: '✅ 存档校验通过，点击右侧按钮即可同步到新云端 KV！',
    badCode: '❌ 存档码格式不正确，请重新从老系统复制。',
    noCreds: '⚠️ 请填写新家庭房间号与访问密钥！',
    success: '🎉 迁移大功告成！正在跳转至新的 Accompanying 系统首页...',
    fail: '❌ 写入云端失败，请检查新房间号与访问密钥是否正确。',
    resetHint: '切换新孩子 / 新房间前，可彻底清空本机旧缓存：',
    resetBtn: '🧹 一键重置本机全部缓存',
    resetDone: '🧹 已彻底清空本机所有房间凭证与本地记录！正在返回首页...',
  },
  de: {
    langBtn: '中文',
    title: 'Daten-Migration (Altes System ➔ Neu)',
    desc: 'Übertrage Guthaben, XP, Entwicklungsstufe, Ruhmeshalle sowie alle eigenen Aufgaben & Belohnungen verlustfrei in deinen neuen Accompanying-Raum.',
    step1: 'Schritt 1: Zugangsdaten für den neuen Raum',
    roomPh: 'Raum-Code (z.B. ACC-1234)',
    tokenPh: 'Zugangsschlüssel (Access Token)',
    step2: 'Schritt 2: Backup-Code aus dem alten System einfügen',
    autoBtn: 'Lokales Backup suchen',
    codePh: 'Altes System öffnen -> Eltern-Einstellungen -> Backup-Code kopieren und hier einfügen...',
    previewOk: '✅ Backup erkannt! Folgende Daten werden übertragen:',
    btnPreview: 'Vorschau prüfen',
    btnExec: 'Jetzt in neuen Raum übertragen',
    noLocal: '⚠️ Kein lokales Backup gefunden. Bitte kopiere den Code aus dem alten System.',
    noCode: '⚠️ Bitte zuerst den Backup-Code einfügen!',
    checkOk: '✅ Backup gültig! Klicke rechts auf Übertragen.',
    badCode: '❌ Ungültiger Backup-Code. Bitte erneut kopieren.',
    noCreds: '⚠️ Bitte Raum-Code und Access Token eingeben!',
    success: '🎉 Migration erfolgreich! Weiterleitung zur Startseite...',
    fail: '❌ Speichern fehlgeschlagen. Bitte Raum-Code und Token prüfen.',
    resetHint: 'Vor dem Wechsel zu einem anderen Kind/Raum lokalen Cache leeren:',
    resetBtn: '🧹 Lokale Daten komplett zurücksetzen',
    resetDone: '🧹 Alle lokalen Raumdaten & Caches wurden gelöscht! Weiterleitung...',
  },
};

let parsedOldData: Partial<MainState> | null = null;
let uiLang: LangCode = 'zh';

function byId<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

function setText(id: string, text: string): void {
  const el = byId(id);
  if (el) el.textContent = text;
}

function encodeRawUtf8ToBase64(raw: string): string {
  const bytes = new TextEncoder().encode(raw);
  let bin = '';
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin);
}

function showStatus(msg: string): void {
  const el = byId('status-msg');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
}

function applyLang(): void {
  const tr = I18N[uiLang];
  setText('ui-lang-btn', tr.langBtn);
  setText('ui-title', tr.title);
  setText('ui-desc', tr.desc);
  setText('ui-step1-title', tr.step1);
  const roomInput = byId<HTMLInputElement>('target-room');
  if (roomInput) roomInput.placeholder = tr.roomPh;
  const tokenInput = byId<HTMLInputElement>('target-token');
  if (tokenInput) tokenInput.placeholder = tr.tokenPh;
  setText('ui-step2-title', tr.step2);
  setText('ui-auto-btn', tr.autoBtn);
  const codeArea = byId<HTMLTextAreaElement>('old-save-code');
  if (codeArea) codeArea.placeholder = tr.codePh;
  setText('ui-preview-ok', tr.previewOk);
  setText('ui-btn-preview', tr.btnPreview);
  setText('ui-btn-exec', tr.btnExec);
  setText('ui-reset-hint', tr.resetHint);
  setText('ui-btn-hard-reset', tr.resetBtn);
}

function toggleLang(): void {
  uiLang = uiLang === 'zh' ? 'de' : 'zh';
  applyLang();
  if (parsedOldData) previewMigration();
}

function autoDetectLocalOldSave(): void {
  const tr = I18N[uiLang];
  const raw =
    localStorage.getItem('growth_quest_v15_state') ||
    localStorage.getItem('growth_quest_v14_state');
  if (!raw) {
    showStatus(tr.noLocal);
    return;
  }
  const encoded = encodeRawUtf8ToBase64(raw);
  const codeArea = byId<HTMLTextAreaElement>('old-save-code');
  if (codeArea) codeArea.value = encoded;
  previewMigration();
}

function previewMigration(): void {
  const tr = I18N[uiLang];
  const code = (byId<HTMLTextAreaElement>('old-save-code')?.value || '').trim();
  if (!code) {
    showStatus(tr.noCode);
    return;
  }
  try {
    const data = decodeSaveCode<Partial<MainState>>(code);
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid state payload');
    }
    parsedOldData = data;

    const previewBox = byId('preview-box');
    const previewDetails = byId('preview-details');
    previewBox?.classList.remove('hidden');

    const childName = escapeHtml(data.childName || (uiLang === 'de' ? 'Kind' : '小勇士'));
    const theme = escapeHtml(data.theme || 'dragon');
    const balance = Number(data.balance) || 0;
    const xp = Number(data.xp) || 0;
    const eggs = Number(data.resonanceEggs) || 0;
    const hallLen = Array.isArray(data.hallOfFame) ? data.hallOfFame.length : 0;
    const tasksLen = Array.isArray(data.tasks) ? data.tasks.length : 0;
    const rewardsLen = Array.isArray(data.rewards) ? data.rewards.length : 0;

    if (previewDetails) {
      previewDetails.innerHTML =
        uiLang === 'de'
          ? `
            <div>• Name: <strong>${childName}</strong> (Theme: ${theme})</div>
            <div>• Guthaben: <strong>${balance}</strong> | XP: <strong>${xp} XP</strong></div>
            <div>• 7-Sterne-Kreis: <strong>${eggs} / 7</strong> | Ruhmeshalle: <strong>${hallLen}</strong></div>
            <div>• Aufgaben: <strong>${tasksLen}</strong> | Belohnungen: <strong>${rewardsLen}</strong></div>
          `
          : `
            <div>• 孩子昵称：<strong>${childName}</strong>（主题：${theme}）</div>
            <div>• 当前余额：<strong>${balance}</strong> | 累计经验：<strong>${xp} XP</strong></div>
            <div>• 七星共鸣进度：<strong>${eggs} / 7</strong> | 荣誉殿堂：<strong>${hallLen} 项</strong></div>
            <div>• 自定义任务数：<strong>${tasksLen} 项</strong> | 许愿奖励数：<strong>${rewardsLen} 项</strong></div>
          `;
    }
    showStatus(tr.checkOk);
  } catch {
    parsedOldData = null;
    showStatus(tr.badCode);
  }
}

async function executeMigration(): Promise<void> {
  const tr = I18N[uiLang];
  const room = (byId<HTMLInputElement>('target-room')?.value || '').trim().toUpperCase();
  const token = (byId<HTMLInputElement>('target-token')?.value || '').trim();
  if (!room || !token) {
    showStatus(tr.noCreds);
    return;
  }
  if (!parsedOldData) previewMigration();
  if (!parsedOldData) return;

  clearAllBrowserCaches();
  GrowthCore.setCredentials(room, token);
  localStorage.setItem(ACTIVE_ROOM_GUARD_KEY, room);

  const migratedState: MainState = {
    theme: 'dragon',
    lang: uiLang,
    childName: '小勇士',
    balance: 0,
    xp: 0,
    ...parsedOldData,
    syncRoom: room,
    migratedFromLegacyAt: Date.now(),
  };

  const ok = await GrowthCore.pushMainState(migratedState);
  if (ok) {
    showStatus(tr.success);
    setTimeout(() => {
      window.location.href = '/';
    }, 2200);
  } else {
    showStatus(tr.fail);
  }
}

function hardResetLocalBrowser(): void {
  const tr = I18N[uiLang];
  clearAllBrowserCaches();
  const roomInput = byId<HTMLInputElement>('target-room');
  const tokenInput = byId<HTMLInputElement>('target-token');
  const codeArea = byId<HTMLTextAreaElement>('old-save-code');
  if (roomInput) roomInput.value = '';
  if (tokenInput) tokenInput.value = '';
  if (codeArea) codeArea.value = '';
  byId('preview-box')?.classList.add('hidden');
  parsedOldData = null;
  showStatus(tr.resetDone);
  setTimeout(() => {
    window.location.href = '/';
  }, 1500);
}

function wireEvents(): void {
  byId('btn-toggle-lang')?.addEventListener('click', toggleLang);
  byId('ui-auto-btn')?.addEventListener('click', autoDetectLocalOldSave);
  byId('ui-btn-preview')?.addEventListener('click', previewMigration);
  byId('ui-btn-exec')?.addEventListener('click', () => {
    void executeMigration();
  });
  byId('ui-btn-hard-reset')?.addEventListener('click', hardResetLocalBrowser);
}

window.addEventListener('DOMContentLoaded', () => {
  wireEvents();

  const creds = GrowthCore.getCredentials();
  const roomInput = byId<HTMLInputElement>('target-room');
  const tokenInput = byId<HTMLInputElement>('target-token');
  if (creds.room && roomInput) roomInput.value = creds.room;
  if (creds.token && tokenInput) tokenInput.value = creds.token;

  const mainSt = GrowthCore.getMainState();
  if (mainSt) {
    if (mainSt.lang === 'zh' || mainSt.lang === 'de') {
      uiLang = mainSt.lang;
    }
    if (mainSt.theme) {
      const theme = GrowthThemes.get(mainSt.theme);
      document.body.className = `${theme.bodyClass || ''} accompanying-shell min-h-screen flex items-center justify-center p-4`;
    }
  }

  applyLang();
});
