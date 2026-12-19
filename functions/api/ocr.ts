import { CORS_HEADERS, getConfig, jsonRes, normalizeRoom, verifyRoomAuth, type Env } from './_lib/env';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const room = normalizeRoom(url.searchParams.get('room'));
  if (!(await verifyRoomAuth(env, room, request))) {
    return jsonRes({ error: '请先登录已审批的家庭空间再使用 AI 识图' }, 401);
  }

  const body = (await request.json().catch(() => ({}))) as { payload?: unknown };
  const geminiKey = await getConfig(env, 'GEMINI_API_KEY');
  if (!geminiKey) {
    return jsonRes({ error: '服务端未配置 GEMINI_API_KEY' }, 500);
  }

  const model = (await getConfig(env, 'GEMINI_MODEL')) || 'gemini-3-flash-preview';
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`;
  const aiRes = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body.payload),
  });
  const aiText = await aiRes.text();
  return new Response(aiText, {
    status: aiRes.status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
};
