import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q, q1, tx } from '@/lib/db';
import { requireUser } from '@/lib/auth';

export const GET = handler(async () => {
  const u = await requireUser();
  const rooms = await q(
    `SELECT r.id, r.title, r.topic, (r.owner_id = $1) AS mine, r.created_at,
            (SELECT count(*)::int FROM room_agents a WHERE a.room_id = r.id) AS agents,
            (SELECT count(*)::int FROM room_members m WHERE m.room_id = r.id AND NOT m.banned) + 1 AS people
       FROM rooms r
      WHERE r.owner_id = $1 OR EXISTS (SELECT 1 FROM room_members m WHERE m.room_id = r.id AND m.user_id = $1 AND NOT m.banned)
      ORDER BY r.created_at DESC LIMIT 100`,
    [u.id],
  );
  return json({ rooms });
});

const agent = z.object({ name: z.string().trim().min(1).max(30), persona: z.string().trim().max(400).default('') });
const body = z.object({
  title: z.string().trim().min(1).max(80),
  topic: z.string().trim().max(400).default(''),
  agents: z.array(agent).min(2).max(5),
});

export const POST = handler(async (req) => {
  const u = await requireUser();
  const b = await parseBody(req, body);
  const n = await q1<{ n: number }>('SELECT count(*)::int AS n FROM rooms WHERE owner_id = $1', [u.id]);
  if ((n?.n ?? 0) >= (u.is_guest ? 2 : 20)) throw new ApiError(400, u.is_guest ? 'Khách chỉ tạo tối đa 2 phòng' : 'Bạn đã tạo tối đa 20 phòng');
  const id = await tx(async (c) => {
    const r = await c.query('INSERT INTO rooms (owner_id, title, topic) VALUES ($1,$2,$3) RETURNING id', [u.id, b.title, b.topic ?? '']);
    const rid = r.rows[0].id as string;
    let i = 0;
    for (const a of b.agents) await c.query('INSERT INTO room_agents (room_id, name, persona, position) VALUES ($1,$2,$3,$4)', [rid, a.name, a.persona ?? '', i++]);
    return rid;
  });
  return json({ id });
});
