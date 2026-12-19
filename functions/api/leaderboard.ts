import { jsonRes, normalizeMod, normalizeRoom, verifyRoomAuth, type Env } from './_lib/env';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const mod = normalizeMod(url.searchParams.get('mod'), 'diktat');
  if (!env.ACCOMPANYING_KV) return jsonRes({ entries: [] });

  const list = await env.ACCOMPANYING_KV.list({ prefix: `leaderboard:${mod}:` });
  const entries: unknown[] = [];
  for (const k of list.keys) {
    const raw = await env.ACCOMPANYING_KV.get(k.name);
    if (raw) {
      try {
        entries.push(JSON.parse(raw));
      } catch {
        // skip corrupted leaderboard entry
      }
    }
  }
  return jsonRes({ entries });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const mod = normalizeMod(url.searchParams.get('mod'), 'diktat');
  const room = normalizeRoom(url.searchParams.get('room'));
  if (!(await verifyRoomAuth(env, room, request))) {
    return jsonRes({ error: '未授权的排行榜同步' }, 401);
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const kvKey = `leaderboard:${mod}:${room}`;
  if (!body || body.enabled === false) {
    await env.ACCOMPANYING_KV.delete(kvKey);
    return jsonRes({ ok: true, removed: true });
  }

  const sanitized = {
    room,
    childName: String(body.childName || '小勇士').slice(0, 24),
    totalStars: Math.max(0, Number(body.totalStars) || 0),
    completedCount: Math.max(0, Number(body.completedCount) || 0),
    bestTimeSeconds: Number(body.bestTimeSeconds) > 0 ? Number(body.bestTimeSeconds) : 0,
    bestCompScore: Math.max(0, Number(body.bestCompScore) || 0),
    bestWpm: Math.max(0, Number(body.bestWpm) || 0),
    bestDiffMult: Number(body.bestDiffMult) > 0 ? Number(body.bestDiffMult) : 1,
    updatedAt: Date.now(),
  };
  await env.ACCOMPANYING_KV.put(kvKey, JSON.stringify(sanitized));
  return jsonRes({ ok: true, entry: sanitized });
};
