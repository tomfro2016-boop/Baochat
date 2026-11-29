import { randomBytes } from 'crypto';
import { z } from 'zod';
import { handler, json, parseBody } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireUser } from '@/lib/auth';

export const GET = handler(async () => {
  const u = await requireUser();
  const r = await q1<{ token: string; kinds: string[]; include_notes: boolean }>('SELECT token, kinds, include_notes FROM life_shares WHERE user_id = $1', [u.id]);
  return json({ share: r });
});

// Ghi chú về người (person) không bao giờ được chia sẻ.
const body = z.object({
  kinds: z.array(z.enum(['event', 'birthday', 'commitment', 'due'])).min(1).max(4),
  includeNotes: z.boolean().default(false),
});

export const POST = handler(async (req) => {
  const u = await requireUser();
  const b = await parseBody(req, body);
  const ex = await q1<{ token: string }>('SELECT token FROM life_shares WHERE user_id = $1', [u.id]);
  const token = ex?.token ?? randomBytes(18).toString('base64url');
  await q(
    `INSERT INTO life_shares (token, user_id, kinds, include_notes) VALUES ($1,$2,$3,$4)
     ON CONFLICT (user_id) DO UPDATE SET kinds = EXCLUDED.kinds, include_notes = EXCLUDED.include_notes`,
    [token, u.id, b.kinds, b.includeNotes ?? false],
  );
  return json({ share: { token, kinds: b.kinds, include_notes: b.includeNotes ?? false } });
});

export const DELETE = handler(async () => {
  const u = await requireUser();
  await q('DELETE FROM life_shares WHERE user_id = $1', [u.id]);
  return json({ ok: true });
});
