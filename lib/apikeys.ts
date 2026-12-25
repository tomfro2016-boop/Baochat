import { randomBytes } from 'node:crypto';
import { q1, q } from './db';
import { sha256 } from './crypto';
import { ApiError } from './http';

const ALPHA = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
/** Khoá dạng bck_live_xxxxxxxx...: chỉ hiện đầy đủ một lần, DB chỉ giữ bản băm SHA-256. */
export function newApiKey() {
  const b = randomBytes(40);
  let s = '';
  for (let i = 0; i < 40; i++) s += ALPHA[b[i] % ALPHA.length];
  const key = `bck_live_${s}`;
  return { key, prefix: key.slice(0, 16), hash: sha256(key) };
}
export const KEY_RE = /^bck_live_[A-Za-z0-9]{40}$/;
export function parseBearer(h: string | null): string | null {
  const m = /^Bearer\s+(\S+)$/i.exec(h || '');
  return m && KEY_RE.test(m[1]) ? m[1] : null;
}

export type ApiAuth = { keyId: string; user: { id: string; isAdmin: boolean; email: string; name: string } };
/** Xác thực khoá API của nhà phát triển đã được duyệt (có huy hiệu). */
export async function authApiKey(req: Request): Promise<ApiAuth> {
  const key = parseBearer(req.headers.get('authorization'));
  if (!key) throw new ApiError(401, 'Thiếu hoặc sai khoá API. Dùng header "Authorization: Bearer bck_live_...".');
  const r = await q1<{ id: string; user_id: string; role: string; status: string; badge: string | null; email: string; display_name: string; last_used_at: string | null }>(
    `SELECT k.id, k.user_id, k.last_used_at, u.role, u.status, u.badge, u.email, u.display_name
       FROM api_keys k JOIN users u ON u.id = k.user_id WHERE k.key_hash = $1 AND k.revoked_at IS NULL`,
    [sha256(key)],
  );
  if (!r) throw new ApiError(401, 'Khoá API không đúng hoặc đã bị thu hồi.');
  if (r.status !== 'active') throw new ApiError(403, 'Tài khoản đang bị khoá.');
  if (!r.badge) throw new ApiError(403, 'Tài khoản chưa (hoặc không còn) được xác minh là nhà phát triển.');
  if (!r.last_used_at || Date.now() - new Date(r.last_used_at).getTime() > 60_000) await q('UPDATE api_keys SET last_used_at = now() WHERE id = $1', [r.id]);
  return { keyId: r.id, user: { id: r.user_id, isAdmin: r.role === 'admin', email: r.email, name: r.display_name } };
}
