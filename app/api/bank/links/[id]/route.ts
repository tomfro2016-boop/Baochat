import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { env } from '@/lib/env';
import { isUuid, newLinkSecrets } from '@/lib/bank';

const patch = z.object({
  label: z.string().trim().min(1).max(40).optional(),
  active: z.boolean().optional(),
  rotate: z.boolean().optional(), // tạo lại URL + API key (khi lộ hoặc quên)
});

export const PATCH = handler(async (req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new ApiError(404, 'Không tìm thấy');
  const b = await parseBody(req, patch);
  const cur = await q1('SELECT id FROM bank_links WHERE id = $1 AND user_id = $2', [id, u.id]);
  if (!cur) throw new ApiError(404, 'Không tìm thấy');
  if (b.label !== undefined) await q('UPDATE bank_links SET label = $1 WHERE id = $2', [b.label, id]);
  if (b.active !== undefined) await q('UPDATE bank_links SET active = $1 WHERE id = $2', [b.active, id]);
  if (b.rotate) {
    const s = newLinkSecrets();
    await q('UPDATE bank_links SET token_hash = $1, key_hash = $2 WHERE id = $3', [s.tokenHash, s.keyHash, id]);
    return json({ ok: true, webhookUrl: `${env.appUrl}/api/bank/hook/${s.urlToken}`, apiKey: s.apiKey });
  }
  return json({ ok: true });
});

export const DELETE = handler(async (_req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new ApiError(404, 'Không tìm thấy');
  await q('DELETE FROM bank_links WHERE id = $1 AND user_id = $2', [id, u.id]);
  return json({ ok: true });
});
