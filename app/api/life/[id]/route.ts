import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q } from '@/lib/db';
import { requireUser } from '@/lib/auth';

const isId = (s: string) => /^[0-9a-f-]{36}$/i.test(s);
const patch = z.object({ done: z.boolean().optional() });

export const PATCH = handler(async (req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  if (!isId(id)) throw new ApiError(404, 'Không tìm thấy');
  const b = await parseBody(req, patch);
  if (b.done !== undefined) await q('UPDATE life_items SET done = $3 WHERE id = $1 AND user_id = $2', [id, u.id, b.done]);
  return json({ ok: true });
});

export const DELETE = handler(async (_req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  if (!isId(id)) throw new ApiError(404, 'Không tìm thấy');
  await q('DELETE FROM life_items WHERE id = $1 AND user_id = $2', [id, u.id]);
  return json({ ok: true });
});
