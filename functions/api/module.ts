import { CORS_HEADERS, jsonRes, normalizeMod, normalizeRoom, verifyRoomAuth, type Env } from './_lib/env';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const room = normalizeRoom(url.searchParams.get('room'));
  const mod = normalizeMod(url.searchParams.get('mod'));
  if (!mod || !(await verifyRoomAuth(env, room, request))) {
    return jsonRes({ error: '未授权的模块访问' }, 401);
  }
  const data = await env.ACCOMPANYING_KV.get(`mod:${mod}:${room}`);
  return new Response(data || 'null', {
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const room = normalizeRoom(url.searchParams.get('room'));
  const mod = normalizeMod(url.searchParams.get('mod'));
  if (!mod || !(await verifyRoomAuth(env, room, request))) {
    return jsonRes({ error: '未授权的模块访问' }, 401);
  }
  const body = await request.text();
  await env.ACCOMPANYING_KV.put(`mod:${mod}:${room}`, body);
  return jsonRes({ ok: true });
};
