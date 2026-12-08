import { handler, json, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { LIST_COLS, LIST_JOIN, dbGuard, shapeList } from '@/lib/bots';

export const runtime = 'nodejs';

export const GET = handler(async (_req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ApiError(404, 'Không tìm thấy tác giả');
  const a = await dbGuard(() => q1<{ id: string; user_id: string; name: string; bio: string; since: string }>(
    `SELECT ap.id, ap.user_id, COALESCE(NULLIF(ap.pen_name,''), u.display_name) AS name, ap.bio, u.created_at AS since
     FROM author_profiles ap JOIN users u ON u.id = ap.user_id WHERE ap.id = $1`, [id]));
  if (!a) throw new ApiError(404, 'Không tìm thấy tác giả');
  const rows = await q<Record<string, any>>(`SELECT ${LIST_COLS} ${LIST_JOIN} WHERE b.owner_id = $1 AND b.is_public AND b.reports < 5 ORDER BY b.uses DESC, b.created_at DESC LIMIT 60`, [a.user_id]);
  const bots = shapeList(rows, u.id);
  return json({
    author: { id: a.id, name: a.name, bio: a.bio, since: a.since, me: a.user_id === u.id, bots: bots.length, uses: bots.reduce((s, b) => s + (b.uses || 0), 0), likes: bots.reduce((s, b) => s + (b.likes || 0), 0) },
    bots,
  });
});
