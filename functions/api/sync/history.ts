import {
  jsonRes,
  normalizeRoom,
  saveHistorySnapshot,
  verifyRoomAuth,
  type Env,
  type HistorySnapshot,
} from '../_lib/env';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const room = normalizeRoom(url.searchParams.get('room'));
  if (!(await verifyRoomAuth(env, room, request))) {
    return jsonRes({ error: '未授权的房间访问' }, 401);
  }
  const raw = await env.ACCOMPANYING_KV.get(`core:history:${room}`);
  const list: HistorySnapshot[] = raw ? JSON.parse(raw) : [];
  const summaries = list.map(({ id, ts, label, balance, xp, childName, taskCount, rewardCount, penaltyCount }) => ({
    id,
    ts,
    label: label || '',
    balance,
    xp,
    childName,
    taskCount: taskCount ?? 0,
    rewardCount: rewardCount ?? 0,
    penaltyCount: penaltyCount ?? 0,
  }));
  return jsonRes({ snapshots: summaries });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const room = normalizeRoom(url.searchParams.get('room'));
  if (!(await verifyRoomAuth(env, room, request))) {
    return jsonRes({ error: '未授权的房间访问' }, 401);
  }

  const histKey = `core:history:${room}`;
  const body = (await request.json().catch(() => ({}))) as {
    action?: string;
    label?: string;
    snapshotId?: string;
    restoreMode?: 'all' | 'rules_only';
  };

  if (body.action === 'create_manual') {
    const curRaw = await env.ACCOMPANYING_KV.get(`core:state:${room}`);
    if (!curRaw || curRaw === 'null') {
      return jsonRes({ error: '当前云端暂无可备份状态' }, 400);
    }
    await saveHistorySnapshot(env, room, curRaw, {
      force: true,
      label: String(body.label || '家长手动快照').slice(0, 30),
    });
    return jsonRes({ ok: true });
  }

  if (body.action === 'prune') {
    const raw = await env.ACCOMPANYING_KV.get(histKey);
    const list: HistorySnapshot[] = raw ? JSON.parse(raw) : [];
    const trimmed = list.slice(0, 3);
    await env.ACCOMPANYING_KV.put(histKey, JSON.stringify(trimmed));
    return jsonRes({ ok: true, remaining: trimmed.length, removed: Math.max(0, list.length - trimmed.length) });
  }

  const { snapshotId, restoreMode = 'all' } = body;
  const raw = await env.ACCOMPANYING_KV.get(histKey);
  const list: HistorySnapshot[] = raw ? JSON.parse(raw) : [];
  const found = list.find((x) => x.id === snapshotId);
  if (!found || !found.data) {
    return jsonRes({ error: '未找到指定历史快照' }, 404);
  }

  const curRaw = await env.ACCOMPANYING_KV.get(`core:state:${room}`);
  const current = curRaw && curRaw !== 'null' ? (JSON.parse(curRaw) as Record<string, unknown>) : {};

  let restoredState: Record<string, unknown>;
  if (restoreMode === 'rules_only') {
    restoredState = {
      ...current,
      tasks: Array.isArray(found.data.tasks) ? found.data.tasks : (current.tasks || []),
      rewards: Array.isArray(found.data.rewards) ? found.data.rewards : (current.rewards || []),
      penalties: Array.isArray(found.data.penalties) ? found.data.penalties : (current.penalties || []),
      stageThresholds: Array.isArray(found.data.stageThresholds)
        ? found.data.stageThresholds
        : current.stageThresholds,
      updatedAt: Date.now(),
    };
  } else {
    restoredState = { ...found.data, updatedAt: Date.now() };
  }

  await env.ACCOMPANYING_KV.put(`core:state:${room}`, JSON.stringify(restoredState));
  return jsonRes({ ok: true, state: restoredState });
};
