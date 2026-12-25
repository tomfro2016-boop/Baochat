import { handler, json, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { isUuid } from '@/lib/bank';
import { ageOn } from '@/lib/kyc';

export const GET = handler(async (_req, ctx) => {
  await requireAdmin();
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new ApiError(404, 'Không tìm thấy hồ sơ');
  const a = await q1<any>(
    `SELECT a.id, a.kind, a.status, a.full_name, to_char(a.birth_date,'YYYY-MM-DD') AS birth_date, a.org_name, a.tax_code, a.website, a.purpose, a.doc_type,
            a.consent_at, a.consent_ver, a.submitted_at, a.decided_at, a.reject_reason, u.display_name, u.email, u.seq
       FROM dev_applications a JOIN users u ON u.id = a.user_id WHERE a.id = $1`, [id]);
  if (!a) throw new ApiError(404, 'Không tìm thấy hồ sơ');
  const docs = (await q<{ side: string }>('SELECT side FROM dev_documents WHERE application_id = $1 ORDER BY side', [id])).map((d) => d.side);
  const log = await q('SELECT l.action, l.created_at, u.display_name AS admin FROM dev_access_log l LEFT JOIN users u ON u.id = l.admin_id WHERE l.application_id = $1 ORDER BY l.id DESC LIMIT 20', [id]);
  return json({ ...a, age: ageOn(a.birth_date), docs, log });
});
