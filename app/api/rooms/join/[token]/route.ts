import { handler, json, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';

const find = (token: string) =>
  q1<{ id: string; title: string; topic: string; owner_id: string; owner: string }>(
    `SELECT r.id, r.title, r.topic, r.owner_id, u.display_name AS owner FROM rooms r JOIN users u ON u.id = r.owner_id WHERE r.share_token = $1`,
    [token],
  );

export const GET = handler(async (_req, ctx) => {
  await requireUser();
  const { token } = await ctx.params;
  const r = await find(String(token));
  if (!r) throw new ApiError(404, 'Liên kết mời không còn hiệu lực');
  return json({ title: r.title, topic: r.topic, owner: r.owner });
});

export const POST = handler(async (_req, ctx) => {
  const u = await requireUser();
  await rateLimit(`roomjoin:${u.id}`, 20, 600);
  const { token } = await ctx.params;
  const r = await find(String(token));
  if (!r) throw new ApiError(404, 'Liên kết mời không còn hiệu lực');
  if (r.owner_id === u.id) return json({ id: r.id });
  const m = await q1<{ banned: boolean }>('SELECT banned FROM room_members WHERE room_id = $1 AND user_id = $2', [r.id, u.id]);
  if (m?.banned) throw new ApiError(403, 'Bạn đã bị chủ phòng đuổi khỏi phòng này');
  if (!m) {
    const n = await q1<{ n: number }>('SELECT count(*)::int AS n FROM room_members WHERE room_id = $1 AND NOT banned', [r.id]);
    if ((n?.n ?? 0) >= 20) throw new ApiError(400, 'Phòng đã đủ 20 thành viên');
    await q('INSERT INTO room_members (room_id, user_id) VALUES ($1,$2)', [r.id, u.id]);
    await q(`INSERT INTO room_messages (room_id, kind, author, content) VALUES ($1,'system','Hệ thống',$2)`, [r.id, `${u.display_name} đã vào phòng`]);
  }
  return json({ id: r.id });
});
