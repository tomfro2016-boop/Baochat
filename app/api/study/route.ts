import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';
import { hashPassword, verifyPassword } from '@/lib/crypto';

export const GET = handler(async () => {
  const u = await requireUser();
  const r = await q1<{ enabled: boolean }>('SELECT enabled FROM study_mode WHERE user_id = $1', [u.id]);
  return json({ enabled: !!r?.enabled });
});

const body = z.object({ action: z.enum(['on', 'off']), pin: z.string().regex(/^\d{4,8}$/, 'Mã PIN gồm 4 đến 8 chữ số') });

// Bật: đặt PIN. Tắt: phải nhập đúng PIN (chống trẻ tự tắt). Quên PIN thì liên hệ quản trị viên.
export const POST = handler(async (req) => {
  const u = await requireUser();
  await rateLimit(`study:${u.id}`, 10, 600);
  const b = await parseBody(req, body);
  const cur = await q1<{ enabled: boolean; pin_hash: string }>('SELECT enabled, pin_hash FROM study_mode WHERE user_id = $1', [u.id]);
  if (b.action === 'on') {
    if (cur?.enabled) throw new ApiError(400, 'Chế độ Học bài đang bật');
    await q(
      `INSERT INTO study_mode (user_id, enabled, pin_hash) VALUES ($1, true, $2)
       ON CONFLICT (user_id) DO UPDATE SET enabled = true, pin_hash = EXCLUDED.pin_hash`,
      [u.id, await hashPassword(b.pin)],
    );
    return json({ enabled: true });
  }
  if (!cur?.enabled) return json({ enabled: false });
  if (!(await verifyPassword(b.pin, cur.pin_hash))) throw new ApiError(403, 'Sai mã PIN');
  await q('UPDATE study_mode SET enabled = false WHERE user_id = $1', [u.id]);
  return json({ enabled: false });
});
