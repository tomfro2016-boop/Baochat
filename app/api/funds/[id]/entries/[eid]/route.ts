import { handler, json, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { isUuid } from '@/lib/bank';

async function ctxFor(id: string, eid: string, userId: string) {
  if (!isUuid(id) || !isUuid(eid)) throw new ApiError(404, 'Không tìm thấy');
  const m = await q1<{ role: string }>('SELECT role FROM fund_members WHERE fund_id = $1 AND user_id = $2', [id, userId]);
  if (!m) throw new ApiError(404, 'Không tìm thấy');
  const e = await q1<{ id: string; user_id: string | null; confirmed: boolean }>(
    'SELECT id, user_id, confirmed FROM fund_entries WHERE id = $1 AND fund_id = $2',
    [eid, id],
  );
  if (!e) throw new ApiError(404, 'Không tìm thấy');
  return { role: m.role, entry: e };
}

// Chủ quỹ xác nhận khoản góp của thành viên.
export const POST = handler(async (_req, ctx) => {
  const u = await requireUser();
  const { id, eid } = await ctx.params;
  const c = await ctxFor(id, eid, u.id);
  if (c.role !== 'owner') throw new ApiError(403, 'Chỉ chủ quỹ được xác nhận');
  await q('UPDATE fund_entries SET confirmed = true WHERE id = $1', [eid]);
  return json({ ok: true });
});

// Chủ quỹ xoá mọi khoản; thành viên chỉ xoá khoản của mình khi chưa được xác nhận.
export const DELETE = handler(async (_req, ctx) => {
  const u = await requireUser();
  const { id, eid } = await ctx.params;
  const c = await ctxFor(id, eid, u.id);
  const own = c.entry.user_id === u.id && !c.entry.confirmed;
  if (c.role !== 'owner' && !own) throw new ApiError(403, 'Không có quyền xoá khoản này');
  await q('DELETE FROM fund_entries WHERE id = $1', [eid]);
  return json({ ok: true });
});
