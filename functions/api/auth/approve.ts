import { escapeHtml, getConfig, safeEqual, sendEmail, type Env, type RoomMeta } from '../_lib/env';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const cleanEmail = (url.searchParams.get('email') || '').trim().toLowerCase();
  const ticket = url.searchParams.get('ticket') || '';
  const adminSecret = url.searchParams.get('secret') || '';
  const configuredSecret = await getConfig(env, 'ADMIN_SECRET');

  const pendingRaw = await env.ACCOMPANYING_KV.get(`auth:pending:${cleanEmail}`);
  if (!pendingRaw) {
    return new Response('申请不存在或已过期。', {
      status: 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  const pending = JSON.parse(pendingRaw) as { email: string; childName: string; approveTicket: string };
  const ticketValid = Boolean(ticket && safeEqual(pending.approveTicket, ticket));
  const secretValid = Boolean(configuredSecret && adminSecret && safeEqual(adminSecret, configuredSecret));

  if (!ticketValid && !secretValid) {
    return new Response('无权执行审批操作。', {
      status: 403,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  let roomCode = `ACC-${Math.floor(1000 + Math.random() * 9000)}`;
  for (let i = 0; i < 8; i++) {
    const exists = await env.ACCOMPANYING_KV.get(`auth:room:${roomCode}`);
    if (!exists) break;
    roomCode = `ACC-${Math.floor(1000 + Math.random() * 9000)}`;
  }

  const accessToken = crypto.randomUUID().replace(/-/g, '');
  const roomMeta: RoomMeta = {
    roomCode,
    accessToken,
    email: cleanEmail,
    childName: pending.childName || '小勇士',
    approvedAt: Date.now(),
  };

  await env.ACCOMPANYING_KV.put(`auth:room:${roomCode}`, JSON.stringify(roomMeta));
  await env.ACCOMPANYING_KV.delete(`auth:pending:${cleanEmail}`);

  const magicLink = `${url.origin}/?room=${roomCode}&token=${accessToken}`;
  const mailOut = await sendEmail(env, {
    to: cleanEmail,
    subject: `🎉 您的 Accompanying 陪伴成长空间已开通 (${roomCode})`,
    html: `
      <h3>欢迎加入 Accompanying 儿童陪伴成长系统！</h3>
      <p>您的专属家庭房间已审核通过：</p>
      <ul>
        <li><strong>家庭房间号：</strong><code>${escapeHtml(roomCode)}</code></li>
        <li><strong>访问密钥：</strong><code>${escapeHtml(accessToken)}</code></li>
      </ul>
      <p><a href="${magicLink}" style="display:inline-block;padding:12px 20px;background:#10b981;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold;">🚀 点击一键登录家庭空间</a></p>
    `,
  });

  return new Response(
    `✅ 审批成功！\n房间号：${roomCode}\n访问密钥：${accessToken}\n一键登录链接：${magicLink}\n\n邮件发送状态：${mailOut.ok ? '成功' : '未发送 (' + mailOut.detail + ')'}`,
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
  );
};
