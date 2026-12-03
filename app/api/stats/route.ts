import { handler, json, ApiError } from '@/lib/http';
import { q } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { todayVN } from '@/lib/life';

export const runtime = 'nodejs';

// Thống kê cá nhân: chi tiêu theo năm, hoạt động chat 30 ngày, số mục sổ tay.
export const GET = handler(async (req) => {
  const u = await requireUser();
  const year = new URL(req.url).searchParams.get('year') || todayVN().slice(0, 4);
  if (!/^\d{4}$/.test(year)) throw new ApiError(400, 'Năm không hợp lệ');
  const [months, cats, chat, totals, life] = await Promise.all([
    q<{ m: string; total: string }>(
      `SELECT to_char(spent_on,'MM') AS m, sum(amount)::text AS total FROM expenses WHERE user_id = $1 AND to_char(spent_on,'YYYY') = $2 GROUP BY 1 ORDER BY 1`,
      [u.id, year],
    ),
    q<{ category: string; total: string }>(
      `SELECT category, sum(amount)::text AS total FROM expenses WHERE user_id = $1 AND to_char(spent_on,'YYYY') = $2 GROUP BY 1 ORDER BY sum(amount) DESC LIMIT 12`,
      [u.id, year],
    ),
    q<{ d: string; n: string }>(
      `SELECT to_char(m.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh','YYYY-MM-DD') AS d, count(*)::text AS n
         FROM messages m WHERE m.user_id = $1 AND m.role = 'user' AND m.created_at > now() - interval '30 days' GROUP BY 1 ORDER BY 1`,
      [u.id],
    ),
    q<{ convs: string; msgs: string }>(
      `SELECT (SELECT count(*) FROM conversations WHERE user_id = $1)::text AS convs, (SELECT count(*) FROM messages WHERE user_id = $1)::text AS msgs`,
      [u.id],
    ),
    q<{ kind: string; n: string }>('SELECT kind, count(*)::text AS n FROM life_items WHERE user_id = $1 GROUP BY kind', [u.id]),
  ]);
  const byMonth = Array.from({ length: 12 }, (_, i) => {
    const k = String(i + 1).padStart(2, '0');
    return Number(months.find((r) => r.m === k)?.total ?? 0);
  });
  return json({
    year,
    byMonth,
    categories: cats.map((c) => ({ category: c.category, total: Number(c.total) })),
    chat: chat.map((c) => ({ date: c.d, count: Number(c.n) })),
    conversations: Number(totals[0]?.convs ?? 0),
    messages: Number(totals[0]?.msgs ?? 0),
    life: Object.fromEntries(life.map((l) => [l.kind, Number(l.n)])),
  });
});
