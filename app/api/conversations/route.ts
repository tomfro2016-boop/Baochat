import { handler, json } from '@/lib/http';
import { q } from '@/lib/db';
import { requireUser } from '@/lib/auth';

const COLS = 'c.id, c.title, c.updated_at, c.pinned, c.starred, c.archived, c.folder';

export const GET = handler(async (req) => {
  const u = await requireUser();
  const search = new URL(req.url).searchParams.get('q')?.trim().slice(0, 100);
  if (search) {
    const like = `%${search.replace(/[%_\\]/g, '\\$&')}%`;
    const rows = await q(
      `SELECT DISTINCT ${COLS} FROM conversations c
        LEFT JOIN messages m ON m.conversation_id = c.id
       WHERE c.user_id = $1 AND (c.title ILIKE $2 OR m.content ILIKE $2)
       ORDER BY c.pinned DESC, c.updated_at DESC LIMIT 50`,
      [u.id, like],
    );
    return json({ conversations: rows });
  }
  const rows = await q(`SELECT ${COLS} FROM conversations c WHERE c.user_id = $1 ORDER BY c.pinned DESC, c.updated_at DESC LIMIT 300`, [u.id]);
  return json({ conversations: rows });
});
