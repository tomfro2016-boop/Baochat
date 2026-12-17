import { handler, json, ApiError } from '@/lib/http';
import { q } from '@/lib/db';
import { requireUser } from '@/lib/auth';

// Giao dịch ngân hàng mới của tôi (từ lúc con trỏ "after"), để app nhập vào sổ thu chi trên máy.
export const GET = handler(async (req) => {
  const u = await requireUser();
  const after = new URL(req.url).searchParams.get('after');
  if (after && Number.isNaN(Date.parse(after))) throw new ApiError(400, 'Tham số không hợp lệ');
  const items = await q(
    `SELECT t.id, t.direction, t.amount, t.content,
            to_char(t.occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') AS day,
            t.created_at, l.label, l.bank
       FROM bank_txns t JOIN bank_links l ON l.id = t.link_id
      WHERE t.user_id = $1 AND ($2::timestamptz IS NULL OR t.created_at > $2::timestamptz)
      ORDER BY t.created_at ASC LIMIT 500`,
    [u.id, after],
  );
  return json({ items });
});
