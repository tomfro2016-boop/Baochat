import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q1 } from '@/lib/db';
import { requireVerifiedUser } from '@/lib/auth';
import { newApiKey } from '@/lib/apikeys';

const MAX_KEYS = 5;

export const POST = handler(async (req) => {
  const u = await requireVerifiedUser();
  if (!u.badge) throw new ApiError(403, 'Chỉ tài khoản đã được xác minh mới tạo được khoá API.');
  const b = await parseBody(req, z.object({ name: z.string().trim().min(1).max(40) }), 2_000);
  const n = await q1<{ n: number }>('SELECT count(*) AS n FROM api_keys WHERE user_id = $1 AND revoked_at IS NULL', [u.id]);
  if ((n?.n ?? 0) >= MAX_KEYS) throw new ApiError(400, `Tối đa ${MAX_KEYS} khoá đang dùng. Hãy thu hồi bớt khoá cũ.`);
  const k = newApiKey();
  const row = await q1<{ id: string }>('INSERT INTO api_keys (user_id, name, prefix, key_hash) VALUES ($1,$2,$3,$4) RETURNING id', [u.id, b.name, k.prefix, k.hash]);
  return json({ id: row!.id, key: k.key }); // khoá đầy đủ chỉ hiện đúng một lần
});
