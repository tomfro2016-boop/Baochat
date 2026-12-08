import { ApiError, handler } from '@/lib/http';
import { q1 } from '@/lib/db';
import { requireUser } from '@/lib/auth';

export const runtime = 'nodejs';

export const GET = handler(async (_req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ApiError(404, 'Không tìm thấy');
  const b = await q1<{ cover: string | null; owner_id: string; is_public: boolean; reports: number }>('SELECT cover, owner_id, is_public, reports FROM bots WHERE id = $1', [id]);
  if (!b || !b.cover || (b.owner_id !== u.id && !u.isAdmin && (!b.is_public || b.reports >= 5))) throw new ApiError(404, 'Không tìm thấy');
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(b.cover);
  if (!m) throw new ApiError(404, 'Không tìm thấy');
  return new Response(Buffer.from(m[2], 'base64'), {
    headers: { 'content-type': m[1], 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff' },
  });
});
