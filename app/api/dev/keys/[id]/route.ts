import { handler, json, ApiError } from '@/lib/http';
import { q } from '@/lib/db';
import { requireVerifiedUser } from '@/lib/auth';
import { isUuid } from '@/lib/bank';

export const DELETE = handler(async (_req, ctx) => {
  const u = await requireVerifiedUser();
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new ApiError(404, 'Không tìm thấy khoá');
  await q('UPDATE api_keys SET revoked_at = now() WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL', [id, u.id]);
  return json({ ok: true });
});
