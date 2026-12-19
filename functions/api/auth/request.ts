import { escapeHtml, getConfig, jsonRes, sendEmail, type Env } from '../_lib/env';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const body = (await request.json().catch(() => ({}))) as { email?: string; childName?: string };
  const cleanEmail = String(body.email || '').trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return jsonRes({ error: '请输入有效的邮箱地址' }, 400);
  }

  const approveTicket = crypto.randomUUID();
  const record = {
    email: cleanEmail,
    childName: String(body.childName || '小勇士').trim().slice(0, 40) || '小勇士',
    approveTicket,
    createdAt: Date.now(),
  };

  await env.ACCOMPANYING_KV.put(`auth:pending:${cleanEmail}`, JSON.stringify(record), {
    expirationTtl: 86400 * 7,
  });

  const adminEmail = await getConfig(env, 'ADMIN_EMAIL');
  const approveUrl = `${url.origin}/api/auth/approve?email=${encodeURIComponent(cleanEmail)}&ticket=${approveTicket}`;
  const mailRes = await sendEmail(env, {
    to: adminEmail,
    subject: `【Accompanying 新空间申请】${record.childName} (${cleanEmail})`,
    html: `
      <h3>收到新的儿童陪伴成长系统开通申请</h3>
      <p><strong>申请邮箱：</strong>${escapeHtml(cleanEmail)}</p>
      <p><strong>孩子昵称：</strong>${escapeHtml(record.childName)}</p>
      <p><a href="${approveUrl}" style="display:inline-block;padding:12px 20px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold;">✅ 点击同意并自动派发房间号</a></p>
    `,
  });

  return jsonRes({
    ok: true,
    mailSent: mailRes.ok,
    mailDetail: mailRes.detail,
    message: '申请已提交！管理员审核通过后，房间号与登录链接将发送至您的邮箱。',
  });
};
