import { z } from 'zod';
import { handler, json, parseBody } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireUser, requireVerifiedUser } from '@/lib/auth';
import { dbGuard, ensureAuthor } from '@/lib/bots';

export const runtime = 'nodejs';

export const GET = handler(async () => {
  const u = await requireUser();
  const p = await dbGuard(() => q1<{ id: string; pen_name: string; bio: string }>('SELECT id, pen_name, bio FROM author_profiles WHERE user_id = $1', [u.id]));
  return json({ profile: p, displayName: u.display_name });
});

const body = z.object({ pen_name: z.string().trim().min(1, 'Hãy nhập bút danh').max(30), bio: z.string().trim().max(300).default('') });

export const PUT = handler(async (req) => {
  const u = await requireVerifiedUser();
  const b = await parseBody(req, body);
  await dbGuard(() => ensureAuthor(u.id));
  await q('UPDATE author_profiles SET pen_name = $2, bio = $3, updated_at = now() WHERE user_id = $1', [u.id, b.pen_name, b.bio]);
  const p = await q1<{ id: string }>('SELECT id FROM author_profiles WHERE user_id = $1', [u.id]);
  return json({ id: p?.id });
});
