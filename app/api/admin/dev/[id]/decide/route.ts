import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q1, tx } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { isUuid } from '@/lib/bank';
import { sendMail } from '@/lib/mail';
import { env } from '@/lib/env';

const body = z.object({ action: z.enum(['approve', 'reject', 'revoke']), reason: z.string().trim().max(500).optional() });

export const POST = handler(async (req, ctx) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new ApiError(404, 'Không tìm thấy hồ sơ');
  const b = await parseBody(req, body, 3_000);
  const a = await q1<{ id: string; user_id: string; kind: 'maker' | 'business'; status: string; email: string; display_name: string }>(
    `SELECT a.id, a.user_id, a.kind, a.status, u.email, u.display_name FROM dev_applications a JOIN users u ON u.id = a.user_id WHERE a.id = $1`, [id]);
  if (!a) throw new ApiError(404, 'Không tìm thấy hồ sơ');
  if (b.action !== 'approve' && (b.reason || '').length < 5) throw new ApiError(400, 'Hãy nhập lý do (ít nhất 5 ký tự), lý do sẽ được gửi cho người nộp.');

  if (b.action === 'revoke') {
    if (a.status !== 'approved') throw new ApiError(409, 'Chỉ thu hồi được hồ sơ đã duyệt.');
    await tx(async (c) => {
      await c.query('UPDATE users SET badge = NULL, badge_at = NULL WHERE id = $1', [a.user_id]);
      await c.query('UPDATE api_keys SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [a.user_id]);
      await c.query(`UPDATE dev_applications SET status = 'rejected', reject_reason = $2, decided_at = now(), decided_by = $3 WHERE id = $1`, [id, `Thu hồi huy hiệu: ${b.reason}`, admin.id]);
      await c.query('INSERT INTO dev_access_log (application_id, admin_id, action) VALUES ($1,$2,$3)', [id, admin.id, 'revoke']);
    });
    await sendMail(a.email, '[Baochat] Huy hiệu xác minh đã bị thu hồi', `<p>Chào ${a.display_name},</p><p>Huy hiệu xác minh và các khoá API của bạn đã bị thu hồi.</p><p><b>Lý do:</b> ${b.reason}</p><p>Bạn có thể nộp hồ sơ mới tại ${env.appUrl}/developers</p>`, `Huy hiệu xác minh và khoá API của bạn đã bị thu hồi. Lý do: ${b.reason}`).catch(() => false);
    return json({ ok: true });
  }

  if (a.status !== 'pending') throw new ApiError(409, 'Hồ sơ này không còn ở trạng thái chờ duyệt.');
  const approve = b.action === 'approve';
  await tx(async (c) => {
    await c.query('DELETE FROM dev_documents WHERE application_id = $1', [id]); // xoá ảnh giấy tờ ngay khi có quyết định
    await c.query(`UPDATE dev_applications SET status = $2, decided_at = now(), decided_by = $3, reject_reason = $4, docs_purged_at = now() WHERE id = $1`, [id, approve ? 'approved' : 'rejected', admin.id, approve ? null : b.reason]);
    if (approve) await c.query('UPDATE users SET badge = $2, badge_at = now() WHERE id = $1', [a.user_id, a.kind]);
    await c.query('INSERT INTO dev_access_log (application_id, admin_id, action) VALUES ($1,$2,$3)', [id, admin.id, b.action]);
  });
  const label = a.kind === 'business' ? 'Doanh nghiệp' : 'Nhà sản xuất';
  if (approve) await sendMail(a.email, '[Baochat] Hồ sơ xác minh đã được duyệt', `<p>Chào ${a.display_name},</p><p>Chúc mừng! Tài khoản của bạn đã được xác minh với nhãn <b>${label}</b> và huy hiệu vàng. Bạn có thể tạo khoá API tại <a href="${env.appUrl}/developers">${env.appUrl}/developers</a>. Ảnh giấy tờ đã được xoá khỏi hệ thống.</p>`, `Tài khoản của bạn đã được xác minh (${label}). Tạo khoá API tại ${env.appUrl}/developers`).catch(() => false);
  else await sendMail(a.email, '[Baochat] Hồ sơ xác minh chưa được duyệt', `<p>Chào ${a.display_name},</p><p>Rất tiếc, hồ sơ xác minh của bạn chưa được duyệt.</p><p><b>Lý do:</b> ${b.reason}</p><p>Bạn có thể nộp lại hồ sơ tại <a href="${env.appUrl}/developers">${env.appUrl}/developers</a>. Ảnh giấy tờ đã được xoá khỏi hệ thống.</p>`, `Hồ sơ xác minh chưa được duyệt. Lý do: ${b.reason}. Nộp lại tại ${env.appUrl}/developers`).catch(() => false);
  return json({ ok: true });
});
