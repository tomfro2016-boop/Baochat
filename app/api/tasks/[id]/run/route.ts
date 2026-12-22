import { handler, json, ApiError } from '@/lib/http';
import { q1 } from '@/lib/db';
import { requireVerifiedUser } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';
import { isUuid } from '@/lib/bank';
import { executeTask, type TaskRow } from '@/lib/tasksRunner';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

// Chạy thử ngay (không đổi lịch). Dùng được cả khi chưa cấu hình bộ hẹn giờ.
export const POST = handler(async (req, ctx) => {
  const u = await requireVerifiedUser();
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new ApiError(404, 'Không tìm thấy tác vụ');
  await rateLimit(`task-run:${u.id}`, u.isAdmin ? 20 : 4, 60);
  const t = await q1<TaskRow>('SELECT * FROM ai_tasks WHERE id = $1 AND user_id = $2', [id, u.id]);
  if (!t) throw new ApiError(404, 'Không tìm thấy tác vụ');
  const r = await executeTask(t, 'manual', req.signal);
  return json({ run: r });
});
