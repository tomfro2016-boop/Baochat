import { handler, json, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireVerifiedUser } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';

export const runtime = 'nodejs';

export const POST = handler(async (_req, ctx) => {
  const u = await requireVerifiedUser();
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ApiError(404, 'Không tìm thấy chatbot');
  await rateLimit(`botrep:${u.id}`, 20, 3600);
  const b = await q1<{ owner_id: string; is_public: boolean }>('SELECT owner_id, is_public FROM bots WHERE id = $1', [id]);
  if (!b || !b.is_public) throw new ApiError(404, 'Không tìm thấy chatbot');
  if (b.owner_id === u.id) throw new ApiError(400, 'Bạn không thể báo cáo chatbot của chính mình');
  await q('INSERT INTO bot_reports (bot_id, user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [id, u.id]);
  await q('UPDATE bots SET reports = (SELECT count(*) FROM bot_reports WHERE bot_id = $1) WHERE id = $1', [id]);
  return json({ ok: true });
});
