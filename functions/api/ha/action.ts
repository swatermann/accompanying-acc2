import { jsonRes, normalizeRoom, verifyRoomAuth, type Env } from '../_lib/env';

interface HaRequestBody {
  mode?: 'challenge_checkin' | 'pending_request' | 'direct';
  eventType?: string;
  reason?: string;
  deltaBalance?: number;
  deltaXp?: number;
  icon?: string;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const room = normalizeRoom(url.searchParams.get('room'));
  if (!(await verifyRoomAuth(env, room, request))) {
    return jsonRes({ error: '未授权的房间访问或密钥无效' }, 401);
  }

  const body = (await request.json().catch(() => ({}))) as HaRequestBody;
  const {
    mode = 'challenge_checkin',
    eventType = 'tidy_up',
    reason = 'Home Assistant 智能打卡',
    deltaBalance = 5,
    deltaXp = 10,
    icon = '🎒',
  } = body;

  const now = Date.now();
  const d = new Date(now + 3600 * 1000);
  const todayStr = d.toISOString().slice(0, 10);

  const raw = await env.ACCOMPANYING_KV.get(`core:state:${room}`);
  const current = raw
    ? (JSON.parse(raw) as Record<string, unknown>)
    : {
        theme: 'dragon',
        lang: 'zh',
        childName: '小勇士',
        balance: 0,
        xp: 0,
        pendingRequests: [],
        rewardLogs: [],
      };

  const lastHa = current.lastHaEvent as { at?: number; eventType?: string } | undefined;
  if (lastHa && now - (lastHa.at || 0) < 60000 && lastHa.eventType === eventType) {
    return jsonRes({
      ok: true,
      deduplicated: true,
      message: '60秒内重复触发已自动忽略',
      balance: current.balance,
      xp: current.xp,
    });
  }

  if (mode === 'challenge_checkin') {
    const chKey = `mod:challenge:${room}`;
    const chRaw = await env.ACCOMPANYING_KV.get(chKey);
    const chData = chRaw
      ? JSON.parse(chRaw)
      : {
          active: true,
          titleZh: '21天书包与文具自主整理特训营',
          titleDe: '21-Tage Ranzen- & Ordnung-Challenge',
          totalDays: 21,
          dailyPts: Number(deltaBalance) || 5,
          dailyXp: Number(deltaXp) || 10,
          completedDates: [],
          milestones: [
            {
              day: 7,
              titleZh: '第1周：睡前打包小能手',
              titleDe: 'Woche 1: Abend-Packprofi',
              rewardZh: '周末电影夜 + 20金币',
              rewardDe: 'Filmabend + 20 Münzen',
              bonusPts: 20,
              claimed: false,
            },
            {
              day: 14,
              titleZh: '第2周：文具归位零遗漏',
              titleDe: 'Woche 2: Null-Vergessen-Meister',
              rewardZh: '心愿小盲盒 + 40金币',
              rewardDe: 'Überraschungsbox + 40 Münzen',
              bonusPts: 40,
              claimed: false,
            },
            {
              day: 21,
              titleZh: '第3周：自主闭环大满贯',
              titleDe: 'Woche 3: Ordnungs-Champion',
              rewardZh: '终极心愿大奖 + 80金币',
              rewardDe: 'Großer Wunschpreis + 80 Münzen',
              bonusPts: 80,
              claimed: false,
            },
          ],
        };

    if (!Array.isArray(chData.completedDates)) chData.completedDates = [];
    const alreadyToday = chData.completedDates.includes(todayStr);

    let milestoneBonus = 0;
    let unlockedMilestone: string | null = null;

    if (!alreadyToday) {
      chData.completedDates.push(todayStr);
      chData.completedDates.sort();
      const doneDays = chData.completedDates.length;

      const gainPts = Number(chData.dailyPts ?? deltaBalance) || 5;
      const gainXp = Number(chData.dailyXp ?? deltaXp) || 10;
      current.balance = Math.max(0, Number(current.balance || 0) + gainPts);
      current.xp = Math.max(0, Number(current.xp || 0) + gainXp);

      if (Array.isArray(chData.milestones)) {
        for (const ms of chData.milestones) {
          if (doneDays >= Number(ms.day) && !ms.claimed) {
            ms.claimed = true;
            ms.claimedAt = now;
            milestoneBonus += Number(ms.bonusPts) || 0;
            unlockedMilestone = ms.titleZh;
          }
        }
      }
      if (milestoneBonus > 0) {
        current.balance = Number(current.balance || 0) + milestoneBonus;
      }

      await env.ACCOMPANYING_KV.put(chKey, JSON.stringify(chData));
    }

    current.updatedAt = now;
    current.lastHaEvent = { mode, eventType, reason, todayStr, alreadyToday, milestoneBonus, at: now };
    await env.ACCOMPANYING_KV.put(`core:state:${room}`, JSON.stringify(current));

    return jsonRes({
      ok: true,
      alreadyToday,
      completedDays: chData.completedDates.length,
      totalDays: chData.totalDays || 21,
      milestoneBonus,
      unlockedMilestone,
      balance: current.balance,
      xp: current.xp,
    });
  }

  if (mode === 'pending_request') {
    if (!Array.isArray(current.pendingRequests)) current.pendingRequests = [];
    (current.pendingRequests as unknown[]).push({
      id: `ha_req_${now}`,
      type: 'task',
      itemId: `ha_${eventType}`,
      titleZh: reason,
      titleDe: reason,
      icon,
      pts: Number(deltaBalance) || 5,
      bonusXp: Number(deltaXp) || 10,
      createdAt: now,
    });
  } else {
    current.balance = Math.max(0, Number(current.balance || 0) + Number(deltaBalance || 0));
    current.xp = Math.max(0, Number(current.xp || 0) + Number(deltaXp || 0));
  }

  current.updatedAt = now;
  current.lastHaEvent = { mode, eventType, reason, deltaBalance, deltaXp, at: now };
  await env.ACCOMPANYING_KV.put(`core:state:${room}`, JSON.stringify(current));

  return jsonRes({ ok: true, mode, balance: current.balance, xp: current.xp, updatedAt: now });
};
