import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q1 } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { loadLife } from '@/lib/life';

export const GET = handler(async () => {
  const u = await requireUser();
  return json({ items: await loadLife(u.id) });
});

const body = z.object({
  kind: z.enum(['event', 'birthday', 'commitment', 'due', 'person', 'note']).default('event'),
  title: z.string().trim().min(1).max(120),
  note: z.string().trim().max(500).optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  due_time: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  repeat: z.enum(['none', 'yearly', 'monthly', 'daily', 'weekly']).default('none'),
  weekdays: z.array(z.number().int().min(0).max(6)).max(7).optional(),
});

export const POST = handler(async (req) => {
  const u = await requireUser();
  const b = await parseBody(req, body);
  if (Number.isNaN(Date.parse(b.due_date))) throw new ApiError(400, 'Ngày không hợp lệ');
  const n = await q1<{ n: number }>('SELECT count(*)::int AS n FROM life_items WHERE user_id = $1', [u.id]);
  if ((n?.n ?? 0) >= 500) throw new ApiError(400, 'Sổ tay đã đầy (500 mục)');
  const row = await q1(
    `INSERT INTO life_items (user_id, kind, title, note, due_date, due_time, repeat, weekdays) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     RETURNING id, kind, title, note, to_char(due_date,'YYYY-MM-DD') AS due_date, due_time, repeat, weekdays, done`,
    [u.id, b.kind ?? 'event', b.title, b.note ?? '', b.due_date, b.due_time ?? null, b.repeat ?? 'none', b.repeat === 'weekly' && b.weekdays?.length ? [...new Set(b.weekdays)] : null],
  );
  return json({ item: row });
});
