import { escapeHtml, getConfig, htmlRes, safeEqual, type Env } from './_lib/env';

interface PendingApplication {
  email: string;
  childName: string;
  approveTicket: string;
  createdAt?: number;
}

export const onRequest: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const configuredSecret = await getConfig(env, 'ADMIN_SECRET');
  let providedSecret = url.searchParams.get('secret') || '';

  if (request.method === 'POST') {
    const formData = await request.formData();
    providedSecret = String(formData.get('secret') || '').trim();
  }

  if (!configuredSecret || !safeEqual(providedSecret, configuredSecret)) {
    const loginHtml = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>管理员验证</title></head>
      <body style="font-family:sans-serif;max-width:420px;margin:60px auto;padding:20px;background:#0f172a;color:#f8fafc;">
        <div style="background:#1e293b;padding:24px;border-radius:16px;border:1px solid #334155;">
          <h2 style="margin-top:0;">🛡️ 管理员空间审批台</h2>
          <p style="font-size:13px;color:#94a3b8;">请输入 ADMIN_SECRET 管理员密码查看并批准申请：</p>
          <form method="POST" action="/api/admin">
            <input type="password" name="secret" placeholder="输入 ADMIN_SECRET..." required style="width:100%;box-sizing:border-box;padding:10px 12px;border-radius:8px;border:1px solid #475569;background:#0f172a;color:#fff;margin-bottom:12px;" />
            <button type="submit" style="width:100%;padding:10px;border:none;border-radius:8px;background:#f59e0b;color:#0f172a;font-weight:bold;cursor:pointer;">进入审批列表</button>
          </form>
        </div>
      </body></html>`;
    return htmlRes(loginHtml);
  }

  const list = await env.ACCOMPANYING_KV.list({ prefix: 'auth:pending:' });
  const items: PendingApplication[] = [];
  for (const k of list.keys) {
    const raw = await env.ACCOMPANYING_KV.get(k.name);
    if (raw) {
      try {
        items.push(JSON.parse(raw) as PendingApplication);
      } catch {
        // skip corrupted pending record
      }
    }
  }

  const cardsHtml =
    items.length === 0
      ? '<p style="color:#94a3b8;">当前没有待审批的申请。</p>'
      : items
          .map(
            (it) => `
          <div style="background:#1e293b;padding:14px;border-radius:12px;margin-bottom:12px;border:1px solid #334155;">
            <div><strong>申请邮箱：</strong>${escapeHtml(it.email)}</div>
            <div><strong>孩子昵称：</strong>${escapeHtml(it.childName)}</div>
            <div style="margin-top:10px;">
              <a href="/api/auth/approve?email=${encodeURIComponent(it.email)}&ticket=${encodeURIComponent(it.approveTicket)}" style="display:inline-block;padding:8px 16px;background:#10b981;color:#022c22;font-weight:bold;border-radius:8px;text-decoration:none;">✅ 批准并生成房间号</a>
            </div>
          </div>`
          )
          .join('');

  const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>管理员审批台</title></head>
    <body style="font-family:sans-serif;max-width:600px;margin:20px auto;padding:16px;background:#0f172a;color:#f8fafc;">
      <h2>🛡️ Accompanying 空间申请审批台 (${items.length})</h2>
      ${cardsHtml}
    </body></html>`;
  return htmlRes(html);
};
