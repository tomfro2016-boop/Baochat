import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireUser, requireVerifiedUser } from '@/lib/auth';
import { botFields, checkBot } from '@/lib/bots';

export const runtime = 'nodejs';
const uuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

type Row = Record<string, any> & { owner_id: string };

export const GET = handler(async (_req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  if (!uuid(id)) throw new ApiError(404, 'Không tìm thấy chatbot');
  const b = await q1<Row>('SELECT b.*, u.display_name AS owner_name FROM bots b JOIN users u ON u.id = b.owner_id WHERE b.id = $1', [id]);
  if (!b) throw new ApiError(404, 'Không tìm thấy chatbot');
  const mine = b.owner_id === u.id;
  if (!mine && !u.isAdmin && (!b.is_public || b.reports >= 5)) throw new ApiError(404, 'Không tìm thấy chatbot');
  const pub = {
    id: b.id, name: b.name, emoji: b.emoji, tagline: b.tagline, intro: b.intro, greeting: b.greeting, starters: b.starters,
    ui_mode: b.ui_mode, html: b.ui_mode === 'html' ? b.html : null, is_public: b.is_public, uses: b.uses, owner_name: b.owner_name, mine,
  };
  return json({ bot: mine ? { ...pub, personality: b.personality, instructions: b.instructions } : pub });
});

export const PATCH = handler(async (req, ctx) => {
  const u = await requireVerifiedUser();
  const { id } = await ctx.params;
  if (!uuid(id)) throw new ApiError(404, 'Không tìm thấy chatbot');
  const b = await parseBody(req, botFields, 400_000);
  checkBot(b);
  const r = await q(
    `UPDATE bots SET name=$3, emoji=$4, tagline=$5, intro=$6, personality=$7, instructions=$8, greeting=$9, starters=$10::jsonb, ui_mode=$11, html=$12, is_public=$13, updated_at=now()
     WHERE id=$1 AND owner_id=$2 RETURNING id`,
    [id, u.id, b.name, b.emoji, b.tagline, b.intro, b.personality, b.instructions, b.greeting, JSON.stringify(b.starters), b.ui_mode, b.ui_mode === 'html' ? b.html : null, b.is_public],
  );
  if (!r.length) throw new ApiError(404, 'Không tìm thấy chatbot');
  return json({ id });
});

export const DELETE = handler(async (_req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  if (!uuid(id)) throw new ApiError(404, 'Không tìm thấy chatbot');
  await q('DELETE FROM bots WHERE id = $1 AND owner_id = $2', [id, u.id]);
  return json({ ok: true });
});
