import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireVerifiedUser } from '@/lib/auth';
import { nextRun, validTime } from '@/lib/tasks';

export const GET = handler(async () => {
  const u = await requireVerifiedUser();
  const items = await q(
    `SELECT t.id, t.title, t.prompt, t.freq, t.at_time, t.weekday, t.month_day, t.once_at, t.use_search, t.notify_email, t.model_id, t.active,
            t.next_run_at, t.last_run_at, t.last_status, t.created_at,
            (SELECT count(*) FROM ai_task_runs r WHERE r.task_id = t.id AND NOT r.seen AND r.status = 'ok') AS unseen
       FROM ai_tasks t WHERE t.user_id = $1 ORDER BY t.created_at DESC`,
    [u.id],
  );
  return json({ items });
});

const taskBody = z.object({
  title: z.string().trim().min(1).max(60),
  prompt: z.string().trim().min(5).max(2000),
  freq: z.enum(['once', 'daily', 'weekly', 'monthly']),
  time: z.string().refine(validTime, 'Giờ không hợp lệ (HH:MM)').default('07:00'),
  weekday: z.number().int().min(0).max(6).nullish(),
  monthDay: z.number().int().min(1).max(31).nullish(),
  onceAt: z.string().datetime().nullish(),
  useSearch: z.boolean().default(false),
  notifyEmail: z.boolean().default(false),
  modelId: z.string().max(80).nullish(),
});

export const POST = handler(async (req) => {
  const u = await requireVerifiedUser();
  const b = await parseBody(req, taskBody, 10_000);
  const n = await q1<{ n: number }>('SELECT count(*) AS n FROM ai_tasks WHERE user_id = $1', [u.id]);
  if ((n?.n ?? 0) >= (u.isAdmin ? 50 : 10)) throw new ApiError(400, `Tối đa ${u.isAdmin ? 50 : 10} tác vụ. Hãy xoá bớt tác vụ cũ.`);
  if (b.freq === 'once' && !b.onceAt) throw new ApiError(400, 'Hãy chọn thời điểm chạy.');
  const next = nextRun({ freq: b.freq, time: b.time ?? '07:00', weekday: b.weekday ?? (b.freq === 'weekly' ? 1 : null), monthDay: b.monthDay ?? (b.freq === 'monthly' ? 1 : null), onceAt: b.onceAt }, new Date());
  if (!next) throw new ApiError(400, 'Thời điểm chạy đã qua hoặc không hợp lệ.');
  const row = await q1(
    `INSERT INTO ai_tasks (user_id, title, prompt, freq, at_time, weekday, month_day, once_at, use_search, notify_email, model_id, next_run_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
    [u.id, b.title, b.prompt, b.freq, b.time ?? '07:00', b.freq === 'weekly' ? (b.weekday ?? 1) : null, b.freq === 'monthly' ? (b.monthDay ?? 1) : null, b.freq === 'once' ? b.onceAt : null, b.useSearch ?? false, b.notifyEmail ?? false, b.modelId ?? null, next],
  );
  return json({ id: (row as { id: string }).id, nextRunAt: next });
});
