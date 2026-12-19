import { jsonRes, normalizeRoom, verifyRoomAuth, type Env } from '../_lib/env';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const room = normalizeRoom(url.searchParams.get('room'));
  const meta = await verifyRoomAuth(env, room, request);
  if (!meta) {
    return jsonRes({ valid: false, error: '房间号或访问密钥不正确' }, 401);
  }
  return jsonRes({ valid: true, meta });
};
