import { z } from 'zod';
import { handler, json, parseBody } from '@/lib/http';
import { q, tx } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { roomAccess, requireOwner } from '@/lib/rooms';

export const GET = handler(async (_req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  const a = await roomAccess(id, u);
  const [agents, members, owner] = await Promise.all([
    q('SELECT id, name, persona, position FROM room_agents WHERE room_id = $1 ORDER BY position', [id]),
    q(`SELECT m.user_id AS id, u.display_name AS name, m.banned FROM room_members m JOIN users u ON u.id = m.user_id WHERE m.room_id = $1 ORDER BY m.joined_at`, [id]),
    q('SELECT display_name AS name FROM users WHERE id = $1', [a.room.owner_id]),
  ]);
  return json({
    room: { id: a.room.id, title: a.room.title, topic: a.room.topic, ownerName: (owner[0] as any)?.name ?? '' },
    role: a.role,
    me: u.id,
    shareToken: a.role === 'owner' ? a.room.share_token : null,
    agents,
    members: a.role === 'owner' ? members : (members as any[]).filter((m) => !m.banned).map((m) => ({ id: m.id, name: m.name })),
  });
});

const agent = z.object({ name: z.string().trim().min(1).max(30), persona: z.string().trim().max(400).default('') });
const patch = z.object({
  title: z.string().trim().min(1).max(80).optional(),
  topic: z.string().trim().max(400).optional(),
  agents: z.array(agent).min(2).max(5).optional(),
});

// Chủ phòng: sửa tên, chủ đề, danh sách AI
export const PATCH = handler(async (req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  requireOwner(await roomAccess(id, u));
  const b = await parseBody(req, patch);
  await tx(async (c) => {
    if (b.title !== undefined) await c.query('UPDATE rooms SET title = $2 WHERE id = $1', [id, b.title]);
    if (b.topic !== undefined) await c.query('UPDATE rooms SET topic = $2 WHERE id = $1', [id, b.topic]);
    if (b.agents) {
      await c.query('DELETE FROM room_agents WHERE room_id = $1', [id]);
      let i = 0;
      for (const a of b.agents) await c.query('INSERT INTO room_agents (room_id, name, persona, position) VALUES ($1,$2,$3,$4)', [id, a.name, a.persona ?? '', i++]);
    }
  });
  return json({ ok: true });
});

// Chủ phòng: xóa phòng. Thành viên: rời phòng.
export const DELETE = handler(async (_req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  const a = await roomAccess(id, u);
  if (a.role === 'owner') await q('DELETE FROM rooms WHERE id = $1', [id]);
  else await q('DELETE FROM room_members WHERE room_id = $1 AND user_id = $2', [id, u.id]);
  return json({ ok: true });
});
