import { z } from 'zod';
import { handler, json, parseBody } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';
import { roomAccess, requireOwner } from '@/lib/rooms';

// Thăm dò tin mới: ?after=<seq>. after=0 lấy 100 tin gần nhất.
export const GET = handler(async (req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  await roomAccess(id, u);
  const after = Math.max(0, Number(new URL(req.url).searchParams.get('after') || 0) || 0);
  const rows = after
    ? await q('SELECT seq::int AS seq, kind, user_id, agent_id, author, content, created_at FROM room_messages WHERE room_id = $1 AND seq > $2 ORDER BY seq LIMIT 100', [id, after])
    : await q('SELECT * FROM (SELECT seq::int AS seq, kind, user_id, agent_id, author, content, created_at FROM room_messages WHERE room_id = $1 ORDER BY seq DESC LIMIT 100) t ORDER BY seq', [id]);
  const lock = await q1<{ busy: boolean }>('SELECT (turn_lock_until IS NOT NULL AND turn_lock_until > now()) AS busy FROM rooms WHERE id = $1', [id]);
  return json({ messages: rows, busy: !!lock?.busy });
});

const body = z.object({ content: z.string().trim().min(1).max(600) });

export const POST = handler(async (req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  await roomAccess(id, u);
  await rateLimit(`roommsg:${u.id}`, 20, 60);
  const b = await parseBody(req, body);
  const row = await q1(
    `INSERT INTO room_messages (room_id, kind, user_id, author, content) VALUES ($1,'user',$2,$3,$4)
     RETURNING seq::int AS seq, kind, user_id, agent_id, author, content, created_at`,
    [id, u.id, u.display_name, b.content],
  );
  return json({ message: row });
});

// Chủ phòng: xóa toàn bộ tin nhắn
export const DELETE = handler(async (_req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  requireOwner(await roomAccess(id, u));
  await q('DELETE FROM room_messages WHERE room_id = $1', [id]);
  return json({ ok: true });
});
