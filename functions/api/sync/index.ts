import { CORS_HEADERS, jsonRes, normalizeRoom, saveHistorySnapshot, verifyRoomAuth, type Env } from '../_lib/env';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const room = normalizeRoom(url.searchParams.get('room'));
  if (!(await verifyRoomAuth(env, room, request))) {
    return jsonRes({ error: '未授权的房间访问或密钥无效' }, 401);
  }
  const data = await env.ACCOMPANYING_KV.get(`core:state:${room}`);
  return new Response(data || 'null', {
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const room = normalizeRoom(url.searchParams.get('room'));
  if (!(await verifyRoomAuth(env, room, request))) {
    return jsonRes({ error: '未授权的房间访问或密钥无效' }, 401);
  }
  const body = await request.text();
  const prevRaw = await env.ACCOMPANYING_KV.get(`core:state:${room}`);
  if (prevRaw) {
    await saveHistorySnapshot(env, room, prevRaw, { force: false });
  }
  await env.ACCOMPANYING_KV.put(`core:state:${room}`, body);
  return jsonRes({ ok: true });
};
