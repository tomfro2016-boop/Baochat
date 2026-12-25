import { handler, json, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireVerifiedUser } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';
import { sendMail } from '@/lib/mail';
import { env } from '@/lib/env';
import { requiredSides, type DocType } from '@/lib/kyc';

export const POST = handler(async () => {
  const u = await requireVerifiedUser();
  await rateLimit(`dev-submit:${u.id}`, 10, 3600);
  const app = await q1<{ id: string; doc_type: DocType; kind: string; full_name: string }>(`SELECT id, doc_type, kind, full_name FROM dev_applications WHERE user_id = $1 AND status = 'draft'`, [u.id]);
  if (!app) throw new ApiError(409, 'Chưa có hồ sơ nháp để gửi.');
  const have = (await q<{ side: string }>('SELECT side FROM dev_documents WHERE application_id = $1', [app.id])).map((d) => d.side);
  const miss = requiredSides(app.doc_type).filter((s) => !have.includes(s));
  if (miss.length) throw new ApiError(400, `Còn thiếu ảnh giấy tờ: ${miss.map((s) => (s === 'front' ? 'mặt trước' : 'mặt sau')).join(', ')}.`);
  await q(`UPDATE dev_applications SET status = 'pending', submitted_at = now() WHERE id = $1`, [app.id]);

  // Báo cho quản trị viên và xác nhận với người nộp. Lỗi gửi mail không làm hỏng việc nộp hồ sơ.
  const admins = (process.env.ADMIN_NOTIFY_EMAIL || process.env.ADMIN_EMAILS || '').split(',').map((e) => e.trim()).filter(Boolean);
  const link = `${env.appUrl}/admin/verification`;
  const kind = app.kind === 'business' ? 'doanh nghiệp' : 'nhà sản xuất';
  for (const to of admins) await sendMail(to, '[Baochat] Hồ sơ xác minh mới cần duyệt', `<p>${u.display_name} (${u.email}) vừa nộp hồ sơ xác minh <b>${kind}</b>.</p><p>Duyệt tại <a href="${link}">${link}</a></p>`, `Hồ sơ xác minh ${kind} mới từ ${u.email}. Duyệt tại ${link}`).catch(() => false);
  await sendMail(u.email, '[Baochat] Đã nhận hồ sơ xác minh của bạn', `<p>Chào ${u.display_name},</p><p>Baochat đã nhận hồ sơ xác minh tài khoản ${kind}. Chúng tôi sẽ xem xét trong vài ngày làm việc và gửi email báo kết quả. Ảnh giấy tờ được mã hoá và sẽ bị xoá ngay sau khi có quyết định.</p>`, `Baochat đã nhận hồ sơ xác minh của bạn. Kết quả sẽ được gửi qua email trong vài ngày làm việc.`).catch(() => false);
  return json({ ok: true });
});
