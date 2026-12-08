import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireUser, requireVerifiedUser } from '@/lib/auth';
import { botFields, checkBot, dbGuard, ensureAuthor, LIST_COLS, LIST_JOIN, shapeList } from '@/lib/bots';
import { CATEGORY_IDS, PERSONA_IDS } from '@/lib/bot-meta';

export const runtime = 'nodejs';

export const GET = handler(async (req) => {
  const u = await requireUser();
  const sp = new URL(req.url).searchParams;
  const scope = sp.get('scope') === 'mine' ? 'mine' : 'public';
  const term = (sp.get('q') || '').trim().slice(0, 60).replace(/[%_\\]/g, (c) => '\\' + c);
  const cat = sp.get('cat') || '';
  const pers = sp.get('pers') || '';
  const sort = sp.get('sort') === 'new' ? 'b.created_at DESC' : 'b.uses DESC, b.created_at DESC';
  const params: unknown[] = [];
  const add = (v: unknown) => { params.push(v); return `$${params.length}`; };
  let where = scope === 'mine' ? `b.owner_id = ${add(u.id)}` : 'b.is_public AND b.reports < 5';
  if (term) {
    const p = add(`%${term}%`);
    where += ` AND (b.name ILIKE ${p} OR b.tagline ILIKE ${p} OR u.display_name ILIKE ${p} OR ap.pen_name ILIKE ${p})`;
  }
  if ((CATEGORY_IDS as readonly string[]).includes(cat)) where += ` AND b.categories @> ARRAY[${add(cat)}]::text[]`;
  if ((PERSONA_IDS as readonly string[]).includes(pers)) where += ` AND b.persona = ${add(pers)}`;
  const rows = await dbGuard(() => q<Record<string, any>>(`SELECT ${LIST_COLS} ${LIST_JOIN} WHERE ${where} ORDER BY ${sort} LIMIT 60`, params));
  return json({ bots: shapeList(rows, u.id) });
});

export const POST = handler(async (req) => {
  const u = await requireVerifiedUser();
  const b = await parseBody(req, botFields, 600_000);
  checkBot(b);
  const n = await dbGuard(() => q1<{ n: string }>('SELECT count(*)::text AS n FROM bots WHERE owner_id = $1', [u.id]));
  if (Number(n?.n ?? 0) >= 20) throw new ApiError(400, 'Mỗi tài khoản tạo tối đa 20 chatbot con');
  if (b.is_public) await ensureAuthor(u.id);
  const r = await q1<{ id: string }>(
    `INSERT INTO bots (owner_id, name, emoji, tagline, intro, personality, persona, categories, instructions, greeting, starters, ui_mode, html, cover, is_public)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8::text[],$9,$10,$11::jsonb,$12,$13,$14,$15) RETURNING id`,
    [u.id, b.name, b.emoji, b.tagline, b.intro, b.personality, b.persona, b.categories, b.instructions, b.greeting, JSON.stringify(b.starters), b.ui_mode, b.ui_mode === 'html' ? b.html : null, b.cover ?? null, b.is_public],
  );
  return json({ id: r!.id });
});
