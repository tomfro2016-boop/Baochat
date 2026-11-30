import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q } from '@/lib/db';
import { requireUser } from '@/lib/auth';

const isId = (s: string) => /^[0-9a-f-]{36}$/i.test(s);
const patch = z.object({ done: z.boolean().optional(), due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), note: z.string().max(600).optional() });

export const PATCH = handler(async (req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  if (!isId(id)) throw new ApiError(404, 'Không tìm thấy');
  const b = await parseBody(req, patch);
  if (b.done !== undefined) await q('UPDATE life_items SET done = $3 WHERE id = $1 AND user_id = $2', [id, u.id, b.done]);
  if (b.due_date !== undefined) await q('UPDATE life_items SET due_date = $3 WHERE id = $1 AND user_id = $2', [id, u.id, b.due_date]);
  if (b.note !== undefined) await q('UPDATE life_items SET note = $3 WHERE id = $1 AND user_id = $2', [id, u.id, b.note]);
  return json({ ok: true });
});

export const DELETE = handler(async (_req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  if (!isId(id)) throw new ApiError(404, 'Không tìm thấy');
  await q('DELETE FROM life_items WHERE id = $1 AND user_id = $2', [id, u.id]);
  return json({ ok: true });
});
