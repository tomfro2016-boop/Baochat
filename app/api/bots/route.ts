import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireUser, requireVerifiedUser } from '@/lib/auth';
import { botFields, checkBot } from '@/lib/bots';

export const runtime = 'nodejs';

const COLS = `b.id, b.name, b.emoji, b.tagline, b.ui_mode, b.uses, b.is_public, b.created_at, b.owner_id, u.display_name AS owner_name`;

export const GET = handler(async (req) => {
  const u = await requireUser();
  const sp = new URL(req.url).searchParams;
  const scope = sp.get('scope') === 'mine' ? 'mine' : 'public';
  const term = (sp.get('q') || '').trim().slice(0, 60).replace(/[%_\\]/g, (c) => '\\' + c);
  const sort = sp.get('sort') === 'new' ? 'b.created_at DESC' : 'b.uses DESC, b.created_at DESC';
  const params: unknown[] = [u.id];
  let where = scope === 'mine' ? 'b.owner_id = $1' : 'b.is_public AND b.reports < 5';
  if (term) {
    params.push(`%${term}%`);
    where += ` AND (b.name ILIKE $${params.length} OR b.tagline ILIKE $${params.length})`;
  }
  const rows = await q<Record<string, unknown>>(
    `SELECT ${COLS} FROM bots b JOIN users u ON u.id = b.owner_id WHERE ${where} ORDER BY ${sort} LIMIT 60`,
    params,
  );
  return json({ bots: rows.map((r) => ({ ...r, mine: r.owner_id === u.id, owner_id: undefined })) });
});

export const POST = handler(async (req) => {
  const u = await requireVerifiedUser();
  const b = await parseBody(req, botFields, 400_000);
  checkBot(b);
  const n = await q1<{ n: string }>('SELECT count(*)::text AS n FROM bots WHERE owner_id = $1', [u.id]);
  if (Number(n?.n ?? 0) >= 20) throw new ApiError(400, 'Mỗi tài khoản tạo tối đa 20 chatbot con');
  const r = await q1<{ id: string }>(
    `INSERT INTO bots (owner_id, name, emoji, tagline, intro, personality, instructions, greeting, starters, ui_mode, html, is_public)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12) RETURNING id`,
    [u.id, b.name, b.emoji, b.tagline, b.intro, b.personality, b.instructions, b.greeting, JSON.stringify(b.starters), b.ui_mode, b.ui_mode === 'html' ? b.html : null, b.is_public],
  );
  return json({ id: r!.id });
});
