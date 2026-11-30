import { z } from 'zod';
import { handler, json, parseBody } from '@/lib/http';
import { q } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { randomToken } from '@/lib/crypto';
import { roomAccess, requireOwner } from '@/lib/rooms';

const body = z.object({ enable: z.boolean() });

// Chủ phòng: tạo (hoặc đổi mới) / thu hồi liên kết mời
export const POST = handler(async (req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  requireOwner(await roomAccess(id, u));
  const b = await parseBody(req, body);
  const token = b.enable ? randomToken(16) : null;
  await q('UPDATE rooms SET share_token = $2 WHERE id = $1', [id, token]);
  return json({ shareToken: token });
});
