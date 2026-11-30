import { q1 } from './db';
import { ApiError } from './http';
import type { User } from './auth';

export type Room = { id: string; owner_id: string; title: string; topic: string; share_token: string | null };
export type Access = { room: Room; role: 'owner' | 'member' };

export const isId = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

/** Trả về phòng + vai trò của người dùng; không phải chủ/thành viên (hoặc đã bị đuổi) thì 404. */
export async function roomAccess(roomId: string, user: User): Promise<Access> {
  if (!isId(roomId)) throw new ApiError(404, 'Không tìm thấy phòng');
  const room = await q1<Room>('SELECT id, owner_id, title, topic, share_token FROM rooms WHERE id = $1', [roomId]);
  if (!room) throw new ApiError(404, 'Không tìm thấy phòng');
  if (room.owner_id === user.id) return { room, role: 'owner' };
  const m = await q1<{ banned: boolean }>('SELECT banned FROM room_members WHERE room_id = $1 AND user_id = $2', [roomId, user.id]);
  if (!m || m.banned) throw new ApiError(404, 'Không tìm thấy phòng');
  return { room, role: 'member' };
}

export function requireOwner(a: Access) {
  if (a.role !== 'owner') throw new ApiError(403, 'Chỉ chủ phòng mới có quyền này');
}
