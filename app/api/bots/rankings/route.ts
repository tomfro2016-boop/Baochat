import { handler, json } from '@/lib/http';
import { q } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { LIST_COLS, LIST_JOIN, dbGuard, shapeList } from '@/lib/bots';

export const runtime = 'nodejs';

export const GET = handler(async (req) => {
  const u = await requireUser();
  const kind = new URL(req.url).searchParams.get('kind') || 'week';
  const pub = 'b.is_public AND b.reports < 5';
  if (kind === 'authors') {
    const rows = await dbGuard(() => q(
      `SELECT ap.id, COALESCE(NULLIF(ap.pen_name,''), u.display_name) AS name, ap.bio, count(b.id)::int AS bots, COALESCE(sum(b.uses),0)::int AS uses, COALESCE(sum(b.likes),0)::int AS likes
       FROM author_profiles ap JOIN users u ON u.id = ap.user_id JOIN bots b ON b.owner_id = ap.user_id AND ${pub}
       GROUP BY ap.id, ap.pen_name, ap.bio, u.display_name ORDER BY uses DESC, likes DESC, bots DESC LIMIT 30`,
    ));
    return json({ kind, authors: rows });
  }
  let sql: string;
  if (kind === 'all') sql = `SELECT ${LIST_COLS}, b.uses AS score ${LIST_JOIN} WHERE ${pub} AND b.uses > 0 ORDER BY b.uses DESC, b.created_at DESC LIMIT 30`;
  else if (kind === 'liked') sql = `SELECT ${LIST_COLS}, b.likes AS score ${LIST_JOIN} WHERE ${pub} AND b.likes > 0 ORDER BY b.likes DESC, b.uses DESC LIMIT 30`;
  else sql = `SELECT ${LIST_COLS}, w.n AS score ${LIST_JOIN} JOIN (SELECT bot_id, sum(n)::int AS n FROM bot_uses WHERE day >= current_date - 6 GROUP BY bot_id) w ON w.bot_id = b.id WHERE ${pub} ORDER BY w.n DESC, b.uses DESC LIMIT 30`;
  const rows = await dbGuard(() => q<Record<string, any>>(sql));
  return json({ kind, bots: shapeList(rows, u.id) });
});
