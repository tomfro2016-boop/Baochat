import { handler, json } from '@/lib/http';
import { q } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { ageOn } from '@/lib/kyc';

// Danh sách hồ sơ: ?status=pending (mặc định) hoặc decided (đã quyết định gần đây).
export const GET = handler(async (req) => {
  await requireAdmin();
  const decided = new URL(req.url).searchParams.get('status') === 'decided';
  const rows = await q<any>(
    `SELECT a.id, a.kind, a.status, a.full_name, to_char(a.birth_date,'YYYY-MM-DD') AS birth_date, a.doc_type, a.submitted_at, a.decided_at, a.reject_reason,
            u.display_name, u.email, u.seq, u.badge,
            (SELECT count(*) FROM dev_documents d WHERE d.application_id = a.id) AS docs
       FROM dev_applications a JOIN users u ON u.id = a.user_id
      WHERE ${decided ? `a.status IN ('approved','rejected')` : `a.status = 'pending'`}
      ORDER BY ${decided ? 'a.decided_at DESC' : 'a.submitted_at ASC'} LIMIT 100`,
  );
  return json({ items: rows.map((r) => ({ ...r, age: ageOn(r.birth_date) })) });
});
