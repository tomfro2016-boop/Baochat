import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { env } from '@/lib/env';
import { newLinkSecrets } from '@/lib/bank';

export const GET = handler(async () => {
  const u = await requireUser();
  const items = await q(
    `SELECT l.id, l.label, l.bank, l.account_tail, l.active, l.last_event_at, l.created_at,
            (SELECT count(*) FROM bank_txns t WHERE t.link_id = l.id) AS txns
       FROM bank_links l WHERE l.user_id = $1 ORDER BY l.created_at DESC`,
    [u.id],
  );
  return json({ items });
});

const body = z.object({
  label: z.string().trim().min(1).max(40),
  bank: z.string().trim().min(1).max(40),
  tail: z.string().trim().regex(/^\d{0,4}$/, 'Chỉ nhập tối đa 4 số cuối').default(''),
});

export const POST = handler(async (req) => {
  const u = await requireUser();
  if (u.is_guest) throw new ApiError(403, 'Tài khoản khách không dùng được tính năng này');
  const b = await parseBody(req, body);
  const n = await q1<{ n: number }>('SELECT count(*) AS n FROM bank_links WHERE user_id = $1', [u.id]);
  if ((n?.n ?? 0) >= 10) throw new ApiError(400, 'Tối đa 10 liên kết');
  const s = newLinkSecrets();
  const row = await q1(
    `INSERT INTO bank_links (user_id, label, bank, account_tail, token_hash, key_hash) VALUES ($1,$2,$3,$4,$5,$6)
     RETURNING id, label, bank, account_tail, active, last_event_at, created_at`,
    [u.id, b.label, b.bank, b.tail, s.tokenHash, s.keyHash],
  );
  // URL và API key chỉ hiện đúng một lần này; server chỉ giữ bản băm.
  return json({ item: row, webhookUrl: `${env.appUrl}/api/bank/hook/${s.urlToken}`, apiKey: s.apiKey });
});
