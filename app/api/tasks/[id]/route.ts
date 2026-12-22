import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireVerifiedUser } from '@/lib/auth';
import { isUuid } from '@/lib/bank';
import { nextRun } from '@/lib/tasks';

const patch = z.object({
  active: z.boolean().optional(),
  title: z.string().trim().min(1).max(60).optional(),
  prompt: z.string().trim().min(5).max(2000).optional(),
  useSearch: z.boolean().optional(),
  notifyEmail: z.boolean().optional(),
});

export const PATCH = handler(async (req, ctx) => {
  const u = await requireVerifiedUser();
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new ApiError(404, 'Không tìm thấy tác vụ');
  const b = await parseBody(req, patch, 10_000);
  const t = await q1<any>('SELECT * FROM ai_tasks WHERE id = $1 AND user_id = $2', [id, u.id]);
  if (!t) throw new ApiError(404, 'Không tìm thấy tác vụ');
  let next = t.next_run_at;
  if (b.active === true && !t.active) {
    next = nextRun({ freq: t.freq, time: t.at_time, weekday: t.weekday, monthDay: t.month_day, onceAt: t.once_at }, new Date());
    if (!next) throw new ApiError(400, 'Tác vụ một lần này đã qua giờ chạy. Hãy tạo tác vụ mới.');
  }
  await q(
    `UPDATE ai_tasks SET active = COALESCE($3, active), title = COALESCE($4, title), prompt = COALESCE($5, prompt),
            use_search = COALESCE($6, use_search), notify_email = COALESCE($7, notify_email), next_run_at = $8 WHERE id = $1 AND user_id = $2`,
    [id, u.id, b.active ?? null, b.title ?? null, b.prompt ?? null, b.useSearch ?? null, b.notifyEmail ?? null, next],
  );
  return json({ ok: true });
});

export const DELETE = handler(async (_req, ctx) => {
  const u = await requireVerifiedUser();
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new ApiError(404, 'Không tìm thấy tác vụ');
  await q('DELETE FROM ai_tasks WHERE id = $1 AND user_id = $2', [id, u.id]);
  return json({ ok: true });
});
