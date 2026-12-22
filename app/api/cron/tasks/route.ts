import { timingSafeEqual } from 'node:crypto';
import { handler, json, ApiError } from '@/lib/http';
import { q, tx } from '@/lib/db';
import { nextRun } from '@/lib/tasks';
import { executeTask, type TaskRow } from '@/lib/tasksRunner';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const same = (a: string, b: string) => { const A = Buffer.from(a), B = Buffer.from(b); return A.length === B.length && timingSafeEqual(A, B); };

// Bộ hẹn giờ gọi vào đây (Vercel Cron gửi "Authorization: Bearer <CRON_SECRET>"; dịch vụ cron ngoài có thể dùng header x-cron-secret).
async function run(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) throw new ApiError(503, 'Chưa cấu hình CRON_SECRET.');
  const got = req.headers.get('x-cron-secret') ?? (req.headers.get('authorization') || '').replace(/^Bearer /i, '');
  if (!got || !same(got, secret)) throw new ApiError(401, 'Unauthorized');

  // Nhận việc: đặt luôn lần chạy kế tiếp để hai lượt gọi chồng nhau không chạy trùng một tác vụ.
  const due = await tx(async (c) => {
    const r = await c.query<TaskRow & { next_run_at: string }>(
      `SELECT * FROM ai_tasks WHERE active AND next_run_at IS NOT NULL AND next_run_at <= now() ORDER BY next_run_at LIMIT 3 FOR UPDATE SKIP LOCKED`,
    );
    for (const t of r.rows) {
      const next = nextRun({ freq: t.freq as any, time: t.at_time, weekday: t.weekday, monthDay: t.month_day, onceAt: t.once_at }, new Date());
      await c.query('UPDATE ai_tasks SET next_run_at = $2, active = $3 WHERE id = $1', [t.id, next, t.freq === 'once' ? false : true]);
    }
    return r.rows;
  });

  const started = Date.now(), out: { id: string; status: string }[] = [];
  for (const t of due) {
    if (Date.now() - started > 85_000) { await q('UPDATE ai_tasks SET next_run_at = now() WHERE id = $1', [t.id]); continue; } // hết giờ: để lượt sau
    const r = await executeTask(t, 'schedule', req.signal);
    out.push({ id: t.id, status: r.status });
  }
  return json({ due: due.length, ran: out });
}
export const GET = handler(async (req) => run(req));
export const POST = handler(async (req) => run(req));
