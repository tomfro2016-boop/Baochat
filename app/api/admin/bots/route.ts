import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export const runtime = 'nodejs';

export const GET = handler(async (req) => {
  await requireAdmin();
  const only = new URL(req.url).searchParams.get('filter') === 'reported';
  const rows = await q(
    `SELECT b.id, b.name, b.emoji, b.tagline, b.ui_mode, b.is_public, b.uses, b.reports, b.created_at, u.display_name AS owner_name, u.email AS owner_email
     FROM bots b JOIN users u ON u.id = b.owner_id
     ${only ? 'WHERE b.reports > 0' : ''}
     ORDER BY b.reports DESC, b.created_at DESC LIMIT 100`,
  );
  return json({ bots: rows });
});

const patch = z.object({ id: z.string().uuid(), action: z.enum(['unpublish', 'clear_reports']) });
const del = z.object({ id: z.string().uuid() });

export const PATCH = handler(async (req) => {
  await requireAdmin();
  const b = await parseBody(req, patch);
  if (b.action === 'unpublish') await q('UPDATE bots SET is_public = false WHERE id = $1', [b.id]);
  else {
    await q('DELETE FROM bot_reports WHERE bot_id = $1', [b.id]);
    await q('UPDATE bots SET reports = 0 WHERE id = $1', [b.id]);
  }
  return json({ ok: true });
});

export const DELETE = handler(async (req) => {
  await requireAdmin();
  const b = await parseBody(req, del);
  const r = await q('DELETE FROM bots WHERE id = $1 RETURNING id', [b.id]);
  if (!r.length) throw new ApiError(404, 'Không tìm thấy chatbot');
  return json({ ok: true });
});
