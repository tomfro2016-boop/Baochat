import { handler, json } from '@/lib/http';
import { q } from '@/lib/db';
import { requireUser } from '@/lib/auth';

export const runtime = 'nodejs';

// Tệp bạn đã gửi trong các cuộc trò chuyện (chỉ tệp còn gắn với một tin nhắn)
export const GET = handler(async (req) => {
  const u = await requireUser();
  const sp = new URL(req.url).searchParams;
  const type = sp.get('type') ?? 'all';
  const search = sp.get('q')?.trim().slice(0, 80);
  const where: string[] = ["f.user_id = $1", "f.purpose = 'attachment'"];
  const vals: unknown[] = [u.id];
  if (search) {
    vals.push(`%${search.replace(/[%_\\]/g, '\\$&')}%`);
    where.push(`f.name ILIKE $${vals.length}`);
  }
  if (type === 'starred') where.push('f.starred');
  else if (type === 'image') where.push("f.mime LIKE 'image/%'");
  else if (type === 'media') where.push("(f.mime LIKE 'audio/%' OR f.mime LIKE 'video/%')");
  else if (type === 'doc') where.push("(f.mime NOT LIKE 'image/%' AND f.mime NOT LIKE 'audio/%' AND f.mime NOT LIKE 'video/%')");
  const rows = await q(
    `SELECT f.id, f.name, f.mime, f.size, f.starred, f.created_at, x.conversation_id, x.title AS conversation_title
       FROM files f
       JOIN LATERAL (
         SELECT m.conversation_id, c.title FROM messages m JOIN conversations c ON c.id = m.conversation_id
          WHERE m.user_id = f.user_id AND m.attachments @> jsonb_build_array(jsonb_build_object('id', f.id::text))
          ORDER BY m.created_at DESC LIMIT 1
       ) x ON true
      WHERE ${where.join(' AND ')}
      ORDER BY f.created_at DESC LIMIT 300`,
    vals,
  );
  const stat = await q<{ n: string; bytes: string | null }>(
    `SELECT count(*)::text AS n, sum(f.size)::text AS bytes FROM files f WHERE f.user_id = $1 AND f.purpose = 'attachment'`,
    [u.id],
  );
  return json({ files: rows, totalBytes: Number(stat[0]?.bytes ?? 0) });
});
