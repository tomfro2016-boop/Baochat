import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q, q1, tx } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { FUND_KINDS, randomCode } from '@/lib/bank';

export const GET = handler(async () => {
  const u = await requireUser();
  const items = await q(
    `SELECT f.id, f.name, f.kind, f.target, f.note, f.pay_info, f.code, m.role,
            (SELECT count(*) FROM fund_members x WHERE x.fund_id = f.id) AS members,
            COALESCE((SELECT sum(CASE WHEN e.kind = 'in' THEN e.amount ELSE -e.amount END)
                        FROM fund_entries e WHERE e.fund_id = f.id AND e.confirmed), 0) AS balance,
            (SELECT count(*) FROM fund_entries e WHERE e.fund_id = f.id AND NOT e.confirmed) AS pending
       FROM funds f JOIN fund_members m ON m.fund_id = f.id AND m.user_id = $1
      ORDER BY f.created_at DESC`,
    [u.id],
  );
  return json({ items });
});

const body = z.object({
  name: z.string().trim().min(1).max(60),
  kind: z.enum(FUND_KINDS).default('saving'),
  target: z.number().int().min(0).max(1_000_000_000_000).default(0),
  note: z.string().trim().max(200).default(''),
  payInfo: z.string().trim().max(200).default(''),
});

export const POST = handler(async (req) => {
  const u = await requireUser();
  if (u.is_guest) throw new ApiError(403, 'Tài khoản khách không dùng được tính năng này');
  const b = await parseBody(req, body);
  const n = await q1<{ n: number }>('SELECT count(*) AS n FROM funds WHERE owner_id = $1', [u.id]);
  if ((n?.n ?? 0) >= 20) throw new ApiError(400, 'Mỗi người tạo tối đa 20 quỹ');

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const fund = await tx(async (c) => {
        const r = await c.query(
          `INSERT INTO funds (owner_id, name, kind, target, note, pay_info, code, invite_code)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
           RETURNING id, name, kind, target, note, pay_info, code`,
          [u.id, b.name, b.kind, b.target, b.note, b.payInfo, randomCode(5, 'BCQ'), randomCode(8)],
        );
        await c.query(`INSERT INTO fund_members (fund_id, user_id, role) VALUES ($1,$2,'owner')`, [r.rows[0].id, u.id]);
        return r.rows[0];
      });
      return json({ item: { ...fund, role: 'owner', members: 1, balance: 0, pending: 0 } });
    } catch (e: any) {
      if (e?.code !== '23505') throw e; // trùng mã ngẫu nhiên: thử lại
    }
  }
  throw new ApiError(500, 'Không tạo được quỹ, vui lòng thử lại');
});
