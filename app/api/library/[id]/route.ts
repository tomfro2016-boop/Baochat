import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q } from '@/lib/db';
import { requireUser } from '@/lib/auth';

export const runtime = 'nodejs';
const uuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

const patch = z.object({ starred: z.boolean() });

export const PATCH = handler(async (req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  if (!uuid(id)) throw new ApiError(404, 'Không tìm thấy');
  const b = await parseBody(req, patch);
  const r = await q("UPDATE files SET starred = $3 WHERE id = $1 AND user_id = $2 AND purpose = 'attachment' RETURNING id", [id, u.id, b.starred]);
  if (!r.length) throw new ApiError(404, 'Không tìm thấy');
  return json({ ok: true });
});

export const DELETE = handler(async (_req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  if (!uuid(id)) throw new ApiError(404, 'Không tìm thấy');
  await q("DELETE FROM files WHERE id = $1 AND user_id = $2 AND purpose = 'attachment'", [id, u.id]);
  return json({ ok: true });
});
