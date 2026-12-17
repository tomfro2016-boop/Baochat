import { handler, json, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { isUuid } from '@/lib/bank';

// Rời quỹ (không truyền ?user) hoặc chủ quỹ mời một thành viên ra (?user=<id>). Chủ quỹ không rời được, chỉ xoá quỹ.
export const DELETE = handler(async (req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new ApiError(404, 'Không tìm thấy quỹ');
  const me = await q1<{ role: string }>('SELECT role FROM fund_members WHERE fund_id = $1 AND user_id = $2', [id, u.id]);
  if (!me) throw new ApiError(404, 'Không tìm thấy quỹ');
  const target = new URL(req.url).searchParams.get('user') || u.id;
  if (!isUuid(target)) throw new ApiError(400, 'Tham số không hợp lệ');
  if (target !== u.id && me.role !== 'owner') throw new ApiError(403, 'Chỉ chủ quỹ được xoá thành viên');
  if (target === u.id && me.role === 'owner') throw new ApiError(400, 'Chủ quỹ không rời quỹ được, hãy xoá quỹ nếu không dùng nữa');
  await q(`DELETE FROM fund_members WHERE fund_id = $1 AND user_id = $2 AND role <> 'owner'`, [id, target]);
  return json({ ok: true });
});
