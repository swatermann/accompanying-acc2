export interface Env {
  ACCOMPANYING_KV: KVNamespace;
  ADMIN_SECRET?: string;
  ADMIN_EMAIL?: string;
  RESEND_API_KEY?: string;
  SENDER_EMAIL?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
}

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export function jsonRes(data: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...(extraHeaders || {}),
    },
  });
}

export function htmlRes(html: string, status = 200): Response {
  return new Response(html, {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function escapeHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function normalizeRoom(raw: string | null): string {
  return (raw || '').trim().toUpperCase();
}

export function normalizeMod(raw: string | null, fallback = ''): string {
  return (raw || fallback).trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
}

export async function getConfig(env: Env, key: keyof Env | string): Promise<string> {
  const direct = (env as unknown as Record<string, unknown>)[key];
  if (typeof direct === 'string' && direct.trim()) return direct.trim();
  if (env.ACCOMPANYING_KV) {
    const val = await env.ACCOMPANYING_KV.get(key);
    if (val) return val.trim();
  }
  return '';
}

export interface RoomMeta {
  roomCode: string;
  accessToken: string;
  email: string;
  childName: string;
  approvedAt: number;
}

export async function verifyRoomAuth(env: Env, room: string, request: Request): Promise<RoomMeta | null> {
  if (!room || !env.ACCOMPANYING_KV) return null;
  const authHeader = request.headers.get('Authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;

  const metaRaw = await env.ACCOMPANYING_KV.get(`auth:room:${room}`);
  if (!metaRaw) return null;
  try {
    const meta = JSON.parse(metaRaw) as RoomMeta;
    if (meta && typeof meta.accessToken === 'string' && safeEqual(meta.accessToken, token)) {
      return meta;
    }
  } catch {
    return null;
  }
  return null;
}

export async function sendEmail(
  env: Env,
  params: { to: string; subject: string; html: string }
): Promise<{ ok: boolean; detail: string }> {
  const resendKey = await getConfig(env, 'RESEND_API_KEY');
  const sender = (await getConfig(env, 'SENDER_EMAIL')) || 'Accompanying System <onboarding@resend.dev>';
  if (!resendKey) return { ok: false, detail: 'Missing RESEND_API_KEY' };
  if (!params.to) return { ok: false, detail: 'Missing target email' };

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: sender,
        to: [params.to],
        subject: params.subject,
        html: params.html,
      }),
    });
    const text = await res.text();
    return { ok: res.ok, detail: text };
  } catch (e) {
    return { ok: false, detail: e instanceof Error ? e.message : 'Unknown error' };
  }
}

export interface HistorySnapshot {
  id: string;
  ts: number;
  label: string;
  balance: number;
  xp: number;
  childName: string;
  taskCount: number;
  rewardCount: number;
  penaltyCount: number;
  data: Record<string, unknown>;
}

export async function saveHistorySnapshot(
  env: Env,
  room: string,
  rawBody: string,
  options: { force?: boolean; label?: string } = {}
): Promise<void> {
  const { force = false, label = '' } = options;
  if (!env.ACCOMPANYING_KV || !rawBody || rawBody === 'null') return;
  try {
    const parsed = JSON.parse(rawBody) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return;
    const histKey = `core:history:${room}`;
    const histRaw = await env.ACCOMPANYING_KV.get(histKey);
    const histList: HistorySnapshot[] = histRaw ? JSON.parse(histRaw) : [];

    const now = Date.now();
    const taskCount = Array.isArray(parsed.tasks) ? parsed.tasks.length : 0;
    const rewardCount = Array.isArray(parsed.rewards) ? parsed.rewards.length : 0;
    const penaltyCount = Array.isArray(parsed.penalties) ? parsed.penalties.length : 0;
    const childName = String(parsed.childName || '小勇士');

    if (!force && histList.length > 0) {
      const latest = histList[0];
      const sameStructure =
        latest.taskCount === taskCount &&
        latest.rewardCount === rewardCount &&
        latest.penaltyCount === penaltyCount &&
        latest.childName === childName;
      if (sameStructure && now - (latest.ts || 0) < 5 * 60 * 1000) {
        return;
      }
    }

    const snapId = `snap_${now}_${Math.random().toString(36).slice(2, 6)}`;
    histList.unshift({
      id: snapId,
      ts: now,
      label: label || (force ? '手动备份快照' : '自动存档快照'),
      balance: Number(parsed.balance) || 0,
      xp: Number(parsed.xp) || 0,
      childName,
      taskCount,
      rewardCount,
      penaltyCount,
      data: parsed,
    });
    await env.ACCOMPANYING_KV.put(histKey, JSON.stringify(histList.slice(0, 10)));
  } catch {
    // Ignore malformed snapshot body
  }
}
