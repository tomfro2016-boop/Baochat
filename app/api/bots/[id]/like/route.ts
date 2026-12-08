import { handler, json, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireVerifiedUser } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';
import { dbGuard } from '@/lib/bots';

export const runtime = 'nodejs';

export const POST = handler(async (_req, ctx) => {
  const u = await requireVerifiedUser();
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ApiError(404, 'Không tìm thấy chatbot');
  await rateLimit(`botlike:${u.id}`, 120, 3600);
  const b = await dbGuard(() => q1<{ owner_id: string; is_public: boolean; reports: number }>('SELECT owner_id, is_public, reports FROM bots WHERE id = $1', [id]));
  if (!b || (b.owner_id !== u.id && (!b.is_public || b.reports >= 5))) throw new ApiError(404, 'Không tìm thấy chatbot');
  const had = await q1('SELECT 1 FROM bot_likes WHERE bot_id = $1 AND user_id = $2', [id, u.id]);
  if (had) await q('DELETE FROM bot_likes WHERE bot_id = $1 AND user_id = $2', [id, u.id]);
  else await q('INSERT INTO bot_likes (bot_id, user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [id, u.id]);
  const r = await q1<{ n: number }>('UPDATE bots SET likes = (SELECT count(*)::int FROM bot_likes WHERE bot_id = $1) WHERE id = $1 RETURNING likes AS n', [id]);
  return json({ liked: !had, likes: r?.n ?? 0 });
});
