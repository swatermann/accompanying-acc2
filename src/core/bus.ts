import type {
  Credentials,
  LeaderboardEntry,
  MainState,
  SnapshotSummary,
} from './types';

export const CRED_KEY = 'accompanying_credentials_v1';
export const MAIN_STATE_KEY = 'accompanying_core_state_v1';
export const ACTIVE_ROOM_GUARD_KEY = 'accompanying_active_room_guard';

export const ALL_LOCAL_CACHE_KEYS = [
  MAIN_STATE_KEY,
  'accompanying_mod_challenge_v1',
  'accompanying_mod_countdown_v1',
  'accompanying_mod_diktat_v1',
  'accompanying_mod_hanzi_v1',
  'accompanying_mod_math_v1',
  'accompanying_diktat_local_v2',
  'accompanying_hanzi_master_v2',
  'gc_hanzi_state_v3',
  'accompanying_math_adaptive_v3',
];

function isFileProtocol(): boolean {
  return typeof window !== 'undefined' && window.location.protocol === 'file:';
}

export function getCredentials(): Credentials {
  try {
    const raw = localStorage.getItem(CRED_KEY);
    if (raw) return JSON.parse(raw) as Credentials;
  } catch {
    // ignore malformed credentials
  }
  return {
    room: localStorage.getItem('accompanying_room_code') || '',
    token: localStorage.getItem('accompanying_access_token') || '',
  };
}

export function setCredentials(room: string, token: string): Credentials {
  const clean: Credentials = {
    room: (room || '').trim().toUpperCase(),
    token: (token || '').trim(),
  };
  localStorage.setItem(CRED_KEY, JSON.stringify(clean));
  return clean;
}

export function getAuthHeaders(): Record<string, string> {
  const { token } = getCredentials();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export function clearPreviousRoomLocalCaches(newRoom: string, guardKey = ACTIVE_ROOM_GUARD_KEY): boolean {
  const cleanRoom = (newRoom || '').trim().toUpperCase();
  const prevRoom = localStorage.getItem(guardKey) || '';
  if (cleanRoom && prevRoom !== cleanRoom) {
    ALL_LOCAL_CACHE_KEYS.forEach((k) => localStorage.removeItem(k));
    localStorage.setItem(guardKey, cleanRoom);
    return true;
  }
  return false;
}

export function clearAllBrowserCaches(): void {
  Object.keys(localStorage).forEach((k) => {
    if (k.startsWith('accompanying_') || k.startsWith('growth_') || k.startsWith('gc_hanzi_')) {
      localStorage.removeItem(k);
    }
  });
  sessionStorage.clear();
}

export function captureUrlCredentials(): Credentials | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const room = (params.get('room') || '').trim().toUpperCase();
  const token = (params.get('token') || '').trim();
  if (room && token) {
    clearPreviousRoomLocalCaches(room);
    const creds = setCredentials(room, token);
    window.history.replaceState({}, document.title, window.location.pathname);
    return creds;
  }
  return null;
}

export function getMainState(): MainState | null {
  try {
    const raw = localStorage.getItem(MAIN_STATE_KEY);
    return raw ? (JSON.parse(raw) as MainState) : null;
  } catch {
    return null;
  }
}

export function saveLocalMainState(state: MainState): void {
  if (!state) return;
  state.updatedAt = Date.now();
  localStorage.setItem(MAIN_STATE_KEY, JSON.stringify(state));
}

export async function pullMainState(): Promise<MainState | null> {
  const { room, token } = getCredentials();
  if (!room || !token || isFileProtocol()) return getMainState();
  try {
    const res = await fetch(`/api/sync?room=${encodeURIComponent(room)}&t=${Date.now()}`, {
      headers: getAuthHeaders(),
    });
    if (res.ok) {
      const remote = (await res.json()) as MainState | null;
      if (remote && typeof remote === 'object') {
        localStorage.setItem(MAIN_STATE_KEY, JSON.stringify(remote));
        return remote;
      }
    }
  } catch {
    // fallback to local cache
  }
  return getMainState();
}

export async function pushMainState(state: MainState): Promise<boolean> {
  saveLocalMainState(state);
  const { room, token } = getCredentials();
  if (!room || !token || isFileProtocol()) return false;
  try {
    const res = await fetch(`/api/sync?room=${encodeURIComponent(room)}`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(state),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function grantReward(params: {
  pts?: number;
  xp?: number;
  source?: string;
  note?: string;
}): Promise<MainState> {
  const { pts = 0, xp = 0, source = 'module', note = '' } = params;
  const current: MainState = (await pullMainState()) || {
    theme: 'dragon',
    lang: 'zh',
    childName: '小勇士',
    balance: 0,
    xp: 0,
  };
  current.balance = (Number(current.balance) || 0) + Number(pts);
  current.xp = (Number(current.xp) || 0) + Number(xp);
  if (!Array.isArray(current.rewardLogs)) current.rewardLogs = [];
  current.rewardLogs.unshift({ source, note, pts, xp, ts: Date.now() });
  current.rewardLogs = current.rewardLogs.slice(0, 100);
  await pushMainState(current);
  return current;
}

export async function loadModuleData<T>(modKey: string, fallback: T): Promise<T> {
  const localKey = `accompanying_mod_${modKey}_v1`;
  const { room, token } = getCredentials();
  if (room && token && !isFileProtocol()) {
    try {
      const res = await fetch(
        `/api/module?room=${encodeURIComponent(room)}&mod=${encodeURIComponent(modKey)}&t=${Date.now()}`,
        { headers: getAuthHeaders() }
      );
      if (res.ok) {
        const remote = (await res.json()) as T | null;
        if (remote) {
          localStorage.setItem(localKey, JSON.stringify(remote));
          return remote;
        }
      }
    } catch {
      // fallback to local cache
    }
  }
  try {
    const raw = localStorage.getItem(localKey);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function saveModuleData<T extends Record<string, unknown>>(
  modKey: string,
  data: T
): Promise<boolean> {
  const localKey = `accompanying_mod_${modKey}_v1`;
  const payload = { ...data, updatedAt: Date.now() };
  localStorage.setItem(localKey, JSON.stringify(payload));
  const { room, token } = getCredentials();
  if (!room || !token || isFileProtocol()) return false;
  try {
    const res = await fetch(
      `/api/module?room=${encodeURIComponent(room)}&mod=${encodeURIComponent(modKey)}`,
      {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function callAiOcr<T = unknown>(payload: unknown): Promise<T> {
  const { room, token } = getCredentials();
  if (!room || !token) {
    throw new Error('请先绑定已审批的家庭房间号与密钥');
  }
  const res = await fetch(`/api/ocr?room=${encodeURIComponent(room)}`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ payload }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `AI 请求失败 (${res.status})`);
  }
  return (await res.json()) as T;
}

export async function verifyRoom(room: string, token: string): Promise<boolean> {
  const res = await fetch(`/api/auth/verify?room=${encodeURIComponent(room)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.ok;
}

export async function applyNewSpace(email: string, childName: string): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch('/api/auth/request', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, childName }),
  });
  return (await res.json().catch(() => ({ ok: false }))) as { ok: boolean; error?: string };
}

export async function fetchHistorySnapshots(): Promise<SnapshotSummary[]> {
  const { room, token } = getCredentials();
  if (!room || !token) return [];
  const res = await fetch(`/api/sync/history?room=${encodeURIComponent(room)}`, {
    headers: getAuthHeaders(),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { snapshots?: SnapshotSummary[] };
  return data.snapshots || [];
}

export async function postHistoryAction(body: Record<string, unknown>): Promise<Record<string, unknown>> {
  const { room, token } = getCredentials();
  if (!room || !token) throw new Error('Not authenticated');
  const res = await fetch(`/api/sync/history?room=${encodeURIComponent(room)}`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(body),
  });
  return (await res.json()) as Record<string, unknown>;
}

export async function fetchLeaderboard(mod: string): Promise<LeaderboardEntry[]> {
  const res = await fetch(`/api/leaderboard?mod=${encodeURIComponent(mod)}&t=${Date.now()}`);
  if (!res.ok) return [];
  const data = (await res.json()) as { entries?: LeaderboardEntry[] };
  return data.entries || [];
}

export async function syncLeaderboard(mod: string, payload: Record<string, unknown>): Promise<boolean> {
  const { room, token } = getCredentials();
  if (!room || !token || isFileProtocol()) return false;
  try {
    const res = await fetch(
      `/api/leaderboard?mod=${encodeURIComponent(mod)}&room=${encodeURIComponent(room)}`,
      {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export const GrowthCore = {
  getCredentials,
  setCredentials,
  getAuthHeaders,
  getMainState,
  saveLocalMainState,
  pullMainState,
  pushMainState,
  grantReward,
  loadModuleData,
  saveModuleData,
  callAiOcr,
  verifyRoom,
  applyNewSpace,
  fetchHistorySnapshots,
  postHistoryAction,
  fetchLeaderboard,
  syncLeaderboard,
  clearPreviousRoomLocalCaches,
  clearAllBrowserCaches,
  captureUrlCredentials,
};

// Auto-capture magic-link credentials on module load & expose globally for compatibility
if (typeof window !== 'undefined') {
  captureUrlCredentials();
  (window as unknown as { GrowthCore: typeof GrowthCore }).GrowthCore = GrowthCore;
}
