import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { monthSpend, todayVN } from '@/lib/life';

export const GET = handler(async (req) => {
  const u = await requireUser();
  const m = new URL(req.url).searchParams.get('month') || todayVN().slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(m)) throw new ApiError(400, 'Tháng không hợp lệ');
  const items = await q(
    `SELECT id, amount::text, category, note, to_char(spent_on,'YYYY-MM-DD') AS spent_on FROM expenses WHERE user_id = $1 AND to_char(spent_on,'YYYY-MM') = $2 ORDER BY spent_on DESC, created_at DESC LIMIT 500`,
    [u.id, m],
  );
  const { spent, budget } = await monthSpend(u.id, m);
  return json({ items, spent, budget });
});

const body = z.object({
  amount: z.number().int().min(0).max(1_000_000_000_000),
  category: z.string().trim().min(1).max(30).default('Khác'),
  note: z.string().trim().max(200).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const POST = handler(async (req) => {
  const u = await requireUser();
  const b = await parseBody(req, body);
  const d = b.date ?? todayVN();
  if (Number.isNaN(Date.parse(d))) throw new ApiError(400, 'Ngày không hợp lệ');
  const row = await q1(
    `INSERT INTO expenses (user_id, amount, category, note, spent_on) VALUES ($1,$2,$3,$4,$5)
     RETURNING id, amount::text, category, note, to_char(spent_on,'YYYY-MM-DD') AS spent_on`,
    [u.id, b.amount, b.category ?? 'Khác', b.note ?? '', d],
  );
  return json({ item: row });
});

const budgetBody = z.object({ monthly: z.number().int().min(0).max(1_000_000_000_000) });

export const PUT = handler(async (req) => {
  const u = await requireUser();
  const b = await parseBody(req, budgetBody);
  await q('INSERT INTO budgets (user_id, monthly) VALUES ($1,$2) ON CONFLICT (user_id) DO UPDATE SET monthly = EXCLUDED.monthly', [u.id, b.monthly]);
  return json({ ok: true });
});
