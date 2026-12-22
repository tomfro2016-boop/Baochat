import { handler, json, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireVerifiedUser } from '@/lib/auth';
import { isUuid } from '@/lib/bank';

export const GET = handler(async (_req, ctx) => {
  const u = await requireVerifiedUser();
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new ApiError(404, 'Không tìm thấy tác vụ');
  if (!(await q1('SELECT 1 FROM ai_tasks WHERE id = $1 AND user_id = $2', [id, u.id]))) throw new ApiError(404, 'Không tìm thấy tác vụ');
  const items = await q(`SELECT id, started_at, finished_at, status, trigger, output, error, tokens, seen FROM ai_task_runs WHERE task_id = $1 ORDER BY started_at DESC LIMIT 15`, [id]);
  await q(`UPDATE ai_task_runs SET seen = true WHERE task_id = $1 AND NOT seen`, [id]);
  return json({ items });
});
