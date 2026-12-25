import { handler, json } from '@/lib/http';
import { q1, tx } from '@/lib/db';
import { requireVerifiedUser } from '@/lib/auth';

// Rút hồ sơ đang mở (nháp hoặc chờ duyệt) và xoá ngay ảnh giấy tờ đã tải.
export const POST = handler(async () => {
  const u = await requireVerifiedUser();
  const a = await q1<{ id: string }>(`SELECT id FROM dev_applications WHERE user_id = $1 AND status IN ('draft','pending')`, [u.id]);
  if (!a) return json({ ok: true });
  await tx(async (c) => {
    await c.query('DELETE FROM dev_documents WHERE application_id = $1', [a.id]);
    await c.query(`UPDATE dev_applications SET status='cancelled', docs_purged_at = now(), decided_at = now() WHERE id = $1`, [a.id]);
  });
  return json({ ok: true });
});
