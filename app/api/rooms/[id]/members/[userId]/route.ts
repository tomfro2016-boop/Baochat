import { handler, json } from '@/lib/http';
import { q } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { roomAccess, requireOwner, isId } from '@/lib/rooms';

// Chủ phòng: đuổi thành viên (không vào lại được kể cả khi còn link)
export const DELETE = handler(async (_req, ctx) => {
  const u = await requireUser();
  const { id, userId } = await ctx.params;
  requireOwner(await roomAccess(id, u));
  if (!isId(userId)) return json({ ok: true });
  await q('UPDATE room_members SET banned = true WHERE room_id = $1 AND user_id = $2', [id, userId]);
  return json({ ok: true });
});
