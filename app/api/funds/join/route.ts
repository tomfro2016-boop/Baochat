import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';

const body = z.object({ code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{8}$/, 'Mã mời gồm 8 ký tự') });

export const POST = handler(async (req) => {
  const u = await requireUser();
  if (u.is_guest) throw new ApiError(403, 'Tài khoản khách không dùng được tính năng này');
  await rateLimit(`fundjoin:${u.id}`, 10, 600); // chống dò mã mời
  const b = await parseBody(req, body);
  const f = await q1<{ id: string; name: string }>('SELECT id, name FROM funds WHERE invite_code = $1', [b.code]);
  if (!f) throw new ApiError(404, 'Mã mời không đúng');
  const n = await q1<{ n: number }>('SELECT count(*) AS n FROM fund_members WHERE fund_id = $1', [f.id]);
  if ((n?.n ?? 0) >= 50) throw new ApiError(400, 'Quỹ đã đủ 50 thành viên');
  await q(`INSERT INTO fund_members (fund_id, user_id, role) VALUES ($1,$2,'member') ON CONFLICT DO NOTHING`, [f.id, u.id]);
  return json({ ok: true, id: f.id, name: f.name });
});
