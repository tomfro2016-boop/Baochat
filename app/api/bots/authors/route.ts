import { handler, json } from '@/lib/http';
import { q } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { dbGuard } from '@/lib/bots';

export const runtime = 'nodejs';

export const GET = handler(async (req) => {
  await requireUser();
  const term = (new URL(req.url).searchParams.get('q') || '').trim().slice(0, 60).replace(/[%_\\]/g, (c) => '\\' + c);
  const params: unknown[] = [];
  let where = '';
  if (term) { params.push(`%${term}%`); where = 'WHERE (ap.pen_name ILIKE $1 OR u.display_name ILIKE $1)'; }
  const rows = await dbGuard(() => q(
    `SELECT ap.id, COALESCE(NULLIF(ap.pen_name,''), u.display_name) AS name, ap.bio, count(b.id)::int AS bots, COALESCE(sum(b.uses),0)::int AS uses, COALESCE(sum(b.likes),0)::int AS likes
     FROM author_profiles ap JOIN users u ON u.id = ap.user_id JOIN bots b ON b.owner_id = ap.user_id AND b.is_public AND b.reports < 5
     ${where} GROUP BY ap.id, ap.pen_name, ap.bio, u.display_name ORDER BY uses DESC, bots DESC LIMIT 40`,
    params,
  ));
  return json({ authors: rows });
});
