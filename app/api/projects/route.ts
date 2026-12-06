import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireUser } from '@/lib/auth';

export const runtime = 'nodejs';

const name = z.string().trim().min(1).max(40);
const instr = z.string().max(4000);

// Dự án = nhóm cuộc trò chuyện (folder) kèm hướng dẫn riêng cho AI
export const GET = handler(async () => {
  const u = await requireUser();
  const rows = await q<{ name: string; instructions: string; count: string; updated_at: string | null }>(
    `SELECT n.name, coalesce(p.instructions, '') AS instructions, coalesce(c.cnt, 0)::text AS count, c.last AS updated_at
       FROM (SELECT name FROM projects WHERE user_id = $1 UNION SELECT folder FROM conversations WHERE user_id = $1 AND folder IS NOT NULL) n
       LEFT JOIN projects p ON p.user_id = $1 AND p.name = n.name
       LEFT JOIN (SELECT folder, count(*) AS cnt, max(updated_at) AS last FROM conversations WHERE user_id = $1 AND folder IS NOT NULL GROUP BY folder) c ON c.folder = n.name
      ORDER BY c.last DESC NULLS LAST, n.name`,
    [u.id],
  );
  return json({ projects: rows.map((r) => ({ ...r, count: Number(r.count) })) });
});

const createBody = z.object({ name, instructions: instr.optional() });
export const POST = handler(async (req) => {
  const u = await requireUser();
  const b = await parseBody(req, createBody);
  const n = await q1<{ n: string }>('SELECT count(*)::text AS n FROM projects WHERE user_id = $1', [u.id]);
  if (Number(n?.n ?? 0) >= 50) throw new ApiError(400, 'Tối đa 50 dự án');
  await q(
    `INSERT INTO projects (user_id, name, instructions) VALUES ($1,$2,$3)
     ON CONFLICT (user_id, name) DO UPDATE SET instructions = EXCLUDED.instructions`,
    [u.id, b.name, b.instructions ?? ''],
  );
  return json({ ok: true });
});

const patchBody = z.object({ name, newName: name.optional(), instructions: instr.optional() });
export const PATCH = handler(async (req) => {
  const u = await requireUser();
  const b = await parseBody(req, patchBody);
  // Bảo đảm có dòng dự án (các nhóm cũ chỉ tồn tại dưới dạng folder)
  await q(`INSERT INTO projects (user_id, name) VALUES ($1,$2) ON CONFLICT (user_id, name) DO NOTHING`, [u.id, b.name]);
  if (b.instructions !== undefined) await q('UPDATE projects SET instructions = $3 WHERE user_id = $1 AND name = $2', [u.id, b.name, b.instructions]);
  if (b.newName && b.newName !== b.name) {
    const clash = await q1('SELECT 1 FROM projects WHERE user_id = $1 AND name = $2', [u.id, b.newName]);
    if (clash) throw new ApiError(409, 'Đã có dự án trùng tên');
    await q('UPDATE projects SET name = $3 WHERE user_id = $1 AND name = $2', [u.id, b.name, b.newName]);
    await q('UPDATE conversations SET folder = $3 WHERE user_id = $1 AND folder = $2', [u.id, b.name, b.newName]);
  }
  return json({ ok: true });
});

const delBody = z.object({ name });
// Xóa dự án: giữ nguyên các cuộc trò chuyện, chỉ bỏ nhóm
export const DELETE = handler(async (req) => {
  const u = await requireUser();
  const b = await parseBody(req, delBody);
  await q('DELETE FROM projects WHERE user_id = $1 AND name = $2', [u.id, b.name]);
  await q('UPDATE conversations SET folder = NULL WHERE user_id = $1 AND folder = $2', [u.id, b.name]);
  return json({ ok: true });
});
