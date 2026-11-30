import { q, q1, tx } from './db';
import { randomToken, sha256 } from './crypto';
import { ApiError } from './http';

export const GUEST_TOKENS = 1_000_000;

/**
 * Tạo tài khoản Khách. Hạn mức 1.000.000 token tính theo IP (băm), không reset:
 * xóa cookie rồi tạo Khách mới trên cùng IP sẽ chỉ nhận phần còn lại trong 30 ngày.
 * Lịch sử chat của Khách chỉ giữ 3 ngày; hàng tài khoản Khách giữ 30 ngày để còn nhớ lượng đã dùng.
 */
export async function createGuest(ip: string) {
  // dọn dẹp lười: chat Khách quá 3 ngày, tài khoản Khách quá 30 ngày
  await q(`DELETE FROM conversations WHERE user_id IN (SELECT id FROM users WHERE is_guest AND last_seen_at < now() - interval '3 days')`).catch(() => {});
  await q(`DELETE FROM users WHERE is_guest AND last_seen_at < now() - interval '30 days'`).catch(() => {});

  const ipHash = sha256('guest:' + ip);
  const prior = await q1<{ used: string }>(
    `SELECT COALESCE(sum(u.token_used_total),0)::text AS used FROM guest_ips g JOIN users u ON u.id = g.user_id
      WHERE g.ip_hash = $1 AND g.created_at > now() - interval '30 days'`,
    [ipHash],
  );
  const granted = GUEST_TOKENS - Number(prior?.used ?? 0);
  if (granted <= 0) throw new ApiError(403, 'Bạn đã hết lượt dùng thử, hãy đăng nhập bằng Google để tiếp tục', { code: 'GUEST_EXHAUSTED' });
  const n = await q1<{ n: number }>(`SELECT count(*)::int AS n FROM guest_ips WHERE ip_hash = $1 AND created_at > now() - interval '1 day'`, [ipHash]);
  if ((n?.n ?? 0) >= 5) throw new ApiError(429, 'Quá nhiều phiên Khách từ mạng này, hãy thử lại sau hoặc đăng nhập bằng Google');

  const tag = randomToken(6).replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase();
  return tx(async (c) => {
    const r = await c.query(
      `INSERT INTO users (email, email_verified, display_name, token_quota, token_balance, token_reset_at, is_guest)
       VALUES ($1, true, $2, $3, $3, now() + interval '100 years', true) RETURNING *`,
      [`guest-${randomToken(12).toLowerCase()}@guest.invalid`, `Khách ${tag}`, granted],
    );
    const u = r.rows[0];
    await c.query(`INSERT INTO ai_profiles (user_id, name, is_active) VALUES ($1,'Mặc định',true)`, [u.id]);
    await c.query(`INSERT INTO guest_ips (ip_hash, user_id) VALUES ($1,$2)`, [ipHash, u.id]);
    return u as { id: string };
  });
}

/** Khi Khách đăng nhập Google: chuyển dữ liệu sang tài khoản thật rồi xóa tài khoản Khách. */
export async function migrateGuest(guestId: string, toId: string) {
  if (guestId === toId) return;
  for (const t of ['conversations', 'files', 'memories', 'life_items', 'expenses', 'assistants']) {
    await q(`UPDATE ${t} SET user_id = $2 WHERE user_id = $1`, [guestId, toId]).catch(() => {});
  }
  await q('DELETE FROM users WHERE id = $1 AND is_guest', [guestId]).catch(() => {});
}
