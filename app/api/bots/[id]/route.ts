import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireUser, requireVerifiedUser } from '@/lib/auth';
import { botFields, checkBot, dbGuard, ensureAuthor } from '@/lib/bots';

export const runtime = 'nodejs';
const uuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

type Row = Record<string, any> & { owner_id: string };

export const GET = handler(async (_req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  if (!uuid(id)) throw new ApiError(404, 'Không tìm thấy chatbot');
  const b = await dbGuard(() => q1<Row>(
    `SELECT b.id, b.owner_id, b.name, b.emoji, b.tagline, b.intro, b.greeting, b.starters, b.ui_mode, b.html, b.is_public, b.uses, b.likes, b.reports, b.categories, b.persona,
            EXISTS (SELECT 1 FROM bot_likes l WHERE l.bot_id = b.id AND l.user_id = $2) AS liked,
            b.personality, b.instructions, (b.cover IS NOT NULL) AS has_cover, (extract(epoch FROM b.updated_at))::bigint AS ver,
            u.display_name AS owner_name, u.badge AS owner_badge, ap.id AS author_id, ap.pen_name AS author_name
     FROM bots b JOIN users u ON u.id = b.owner_id LEFT JOIN author_profiles ap ON ap.user_id = b.owner_id WHERE b.id = $1`, [id, u.id]));
  if (!b) throw new ApiError(404, 'Không tìm thấy chatbot');
  const mine = b.owner_id === u.id;
  if (!mine && !u.isAdmin && (!b.is_public || b.reports >= 5)) throw new ApiError(404, 'Không tìm thấy chatbot');
  const pub = {
    id: b.id, name: b.name, emoji: b.emoji, tagline: b.tagline, intro: b.intro, greeting: b.greeting, starters: b.starters,
    ui_mode: b.ui_mode, html: b.ui_mode === 'html' ? b.html : null, is_public: b.is_public, uses: b.uses, likes: b.likes, liked: b.liked, mine,
    categories: b.categories, persona: b.persona, has_cover: b.has_cover, ver: b.ver, author_id: b.author_id, author_name: b.author_name || b.owner_name,
  };
  return json({ bot: mine ? { ...pub, personality: b.personality, instructions: b.instructions } : pub });
});

export const PATCH = handler(async (req, ctx) => {
  const u = await requireVerifiedUser();
  const { id } = await ctx.params;
  if (!uuid(id)) throw new ApiError(404, 'Không tìm thấy chatbot');
  const b = await parseBody(req, botFields, 600_000);
  checkBot(b);
  if (b.is_public) await ensureAuthor(u.id);
  // cover: undefined giữ nguyên, null xóa, chuỗi thay mới
  const r = await q(
    `UPDATE bots SET name=$3, emoji=$4, tagline=$5, intro=$6, personality=$7, persona=$8, categories=$9::text[], instructions=$10, greeting=$11, starters=$12::jsonb, ui_mode=$13, html=$14,
       cover = CASE WHEN $15::boolean THEN $16 ELSE cover END, is_public=$17, updated_at=now()
     WHERE id=$1 AND owner_id=$2 RETURNING id`,
    [id, u.id, b.name, b.emoji, b.tagline, b.intro, b.personality, b.persona, b.categories, b.instructions, b.greeting, JSON.stringify(b.starters), b.ui_mode, b.ui_mode === 'html' ? b.html : null, b.cover !== undefined, b.cover ?? null, b.is_public],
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
