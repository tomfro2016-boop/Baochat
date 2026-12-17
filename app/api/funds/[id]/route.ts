import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { FUND_KINDS, isUuid, randomCode } from '@/lib/bank';

async function load(id: string, userId: string) {
  if (!isUuid(id)) throw new ApiError(404, 'Không tìm thấy quỹ');
  const f = await q1<any>(
    `SELECT f.id, f.owner_id, f.name, f.kind, f.target, f.note, f.pay_info, f.code, f.invite_code, m.role
       FROM funds f JOIN fund_members m ON m.fund_id = f.id AND m.user_id = $2 WHERE f.id = $1`,
    [id, userId],
  );
  if (!f) throw new ApiError(404, 'Không tìm thấy quỹ');
  return f;
}

export const GET = handler(async (_req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  const f = await load(id, u.id);
  const members = await q(
    `SELECT m.user_id, m.role, m.joined_at, usr.display_name,
            COALESCE((SELECT sum(CASE WHEN e.kind = 'in' THEN e.amount ELSE -e.amount END)
                        FROM fund_entries e WHERE e.fund_id = m.fund_id AND e.user_id = m.user_id AND e.confirmed), 0) AS contributed
       FROM fund_members m JOIN users usr ON usr.id = m.user_id
      WHERE m.fund_id = $1 ORDER BY m.role = 'owner' DESC, m.joined_at`,
    [id],
  );
  const entries = await q(
    `SELECT e.id, e.kind, e.amount, e.note, e.source, e.confirmed, e.user_id, usr.display_name,
            to_char(e.occurred_on, 'YYYY-MM-DD') AS day
       FROM fund_entries e LEFT JOIN users usr ON usr.id = e.user_id
      WHERE e.fund_id = $1 ORDER BY e.created_at DESC LIMIT 100`,
    [id],
  );
  const owner = f.role === 'owner';
  return json({
    fund: {
      id: f.id, name: f.name, kind: f.kind, target: f.target, note: f.note, payInfo: f.pay_info, code: f.code,
      role: f.role, inviteCode: owner ? f.invite_code : undefined,
    },
    members,
    entries,
    me: u.id,
  });
});

const patch = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  kind: z.enum(FUND_KINDS).optional(),
  target: z.number().int().min(0).max(1_000_000_000_000).optional(),
  note: z.string().trim().max(200).optional(),
  payInfo: z.string().trim().max(200).optional(),
  rotateInvite: z.boolean().optional(),
});

export const PATCH = handler(async (req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  const f = await load(id, u.id);
  if (f.role !== 'owner') throw new ApiError(403, 'Chỉ chủ quỹ được sửa');
  const b = await parseBody(req, patch);
  await q(
    `UPDATE funds SET name = COALESCE($2, name), kind = COALESCE($3, kind), target = COALESCE($4, target),
                      note = COALESCE($5, note), pay_info = COALESCE($6, pay_info) WHERE id = $1`,
    [id, b.name ?? null, b.kind ?? null, b.target ?? null, b.note ?? null, b.payInfo ?? null],
  );
  if (b.rotateInvite) {
    for (let i = 0; i < 5; i++) {
      try {
        const r = await q1<{ invite_code: string }>('UPDATE funds SET invite_code = $2 WHERE id = $1 RETURNING invite_code', [id, randomCode(8)]);
        return json({ ok: true, inviteCode: r?.invite_code });
      } catch (e: any) {
        if (e?.code !== '23505') throw e;
      }
    }
  }
  return json({ ok: true });
});

export const DELETE = handler(async (_req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  const f = await load(id, u.id);
  if (f.role !== 'owner') throw new ApiError(403, 'Chỉ chủ quỹ được xoá quỹ');
  await q('DELETE FROM funds WHERE id = $1', [id]);
  return json({ ok: true });
});
