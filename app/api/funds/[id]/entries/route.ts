import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q1 } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { isUuid } from '@/lib/bank';

const body = z.object({
  kind: z.enum(['in', 'out']),
  amount: z.number().int().min(1).max(1_000_000_000_000),
  note: z.string().trim().max(200).default(''),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

// Chủ quỹ: ghi thu / chi, có hiệu lực ngay.
// Thành viên: chỉ được ghi khoản góp (thu), chờ chủ quỹ xác nhận mới tính vào số dư.
export const POST = handler(async (req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new ApiError(404, 'Không tìm thấy quỹ');
  const m = await q1<{ role: string }>('SELECT role FROM fund_members WHERE fund_id = $1 AND user_id = $2', [id, u.id]);
  if (!m) throw new ApiError(404, 'Không tìm thấy quỹ');
  const b = await parseBody(req, body);
  const owner = m.role === 'owner';
  if (!owner && b.kind === 'out') throw new ApiError(403, 'Chỉ chủ quỹ được ghi khoản chi');

  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const day = b.date ?? today;
  if (Number.isNaN(Date.parse(day))) throw new ApiError(400, 'Ngày không hợp lệ');

  if (b.kind === 'out') {
    const bal = await q1<{ b: number }>(
      `SELECT COALESCE(sum(CASE WHEN kind = 'in' THEN amount ELSE -amount END), 0) AS b FROM fund_entries WHERE fund_id = $1 AND confirmed`,
      [id],
    );
    if (b.amount > (bal?.b ?? 0)) throw new ApiError(400, 'Số tiền chi lớn hơn số dư của quỹ');
  }
  const row = await q1(
    `INSERT INTO fund_entries (fund_id, user_id, kind, amount, note, source, confirmed, occurred_on)
     VALUES ($1,$2,$3,$4,$5,'manual',$6,$7) RETURNING id, confirmed`,
    [id, u.id, b.kind, b.amount, b.note, owner, day],
  );
  return json({ item: row });
});
