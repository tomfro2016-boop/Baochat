import { handler, json } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireVerifiedUser } from '@/lib/auth';
import { kycKey, MIN_AGE } from '@/lib/kyc';

export const GET = handler(async () => {
  const u = await requireVerifiedUser();
  const app = await q1<any>(
    `SELECT id, kind, status, full_name, to_char(birth_date,'YYYY-MM-DD') AS birth_date, org_name, tax_code, website, purpose, doc_type, submitted_at, decided_at, reject_reason
       FROM dev_applications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [u.id],
  );
  const docs = app && (app.status === 'draft' || app.status === 'pending')
    ? (await q<{ side: string }>('SELECT side FROM dev_documents WHERE application_id = $1', [app.id])).map((d) => d.side) : [];
  const keys = u.badge ? await q('SELECT id, name, prefix, created_at, last_used_at FROM api_keys WHERE user_id = $1 AND revoked_at IS NULL ORDER BY created_at DESC', [u.id]) : [];
  return json({ kycEnabled: !!kycKey(), minAge: MIN_AGE, badge: u.badge, application: app, docs, keys });
});
