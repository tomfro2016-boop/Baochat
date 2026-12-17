import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q1, tx } from '@/lib/db';
import { sha256 } from '@/lib/crypto';
import { rateLimit } from '@/lib/ratelimit';
import { FUND_CODE_RE, parseSepayDate, safeEq, vnDay } from '@/lib/bank';

// Nhận biến động số dư từ SePay (webhook). Định dạng theo tài liệu SePay:
// POST JSON, xác thực bằng header "Authorization: Apikey <key>", phản hồi 200 {"success": true}.
const payload = z.object({
  id: z.union([z.number(), z.string()]).transform(String),
  gateway: z.string().max(60).nullish(),
  transactionDate: z.string().max(40).nullish(),
  accountNumber: z.string().max(40).nullish(),
  content: z.string().max(1000).nullish(),
  description: z.string().max(1000).nullish(),
  transferType: z.enum(['in', 'out']),
  transferAmount: z.number().int().positive().max(1_000_000_000_000),
  accumulated: z.number().int().nullish(),
  referenceCode: z.string().max(100).nullish(),
});

export const POST = handler(async (req, ctx) => {
  const { token } = await ctx.params;
  if (typeof token !== 'string' || token.length < 20 || token.length > 100) throw new ApiError(404, 'Not found');

  const link = await q1<{ id: string; user_id: string; key_hash: string; active: boolean }>(
    'SELECT id, user_id, key_hash, active FROM bank_links WHERE token_hash = $1',
    [sha256(token)],
  );
  if (!link || !link.active) throw new ApiError(404, 'Not found');
  await rateLimit(`bankhook:${link.id}`, 300, 60);

  const auth = req.headers.get('authorization') || '';
  if (!/^Apikey /i.test(auth) || !safeEq(sha256(auth.slice(7).trim()), link.key_hash)) {
    throw new ApiError(401, 'Unauthorized');
  }

  const b = await parseBody(req, payload, 20_000);
  const at = parseSepayDate(b.transactionDate);
  const text = [b.content, b.description].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim().slice(0, 500);

  await tx(async (c) => {
    // UNIQUE (link_id, ext_id): SePay có thể gửi lại cùng giao dịch, chỉ ghi một lần.
    const ins = await c.query(
      `INSERT INTO bank_txns (user_id, link_id, ext_id, direction, amount, content, balance_after, occurred_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (link_id, ext_id) DO NOTHING RETURNING id`,
      [link.user_id, link.id, b.id, b.transferType, b.transferAmount, text, b.accumulated ?? null, at],
    );
    await c.query('UPDATE bank_links SET last_event_at = now() WHERE id = $1', [link.id]);
    if (!ins.rowCount || b.transferType !== 'in') return;

    // Tiền vào có mã quỹ trong nội dung -> tự ghi nhận góp quỹ (chỉ quỹ do chính chủ tài khoản này lập).
    const m = FUND_CODE_RE.exec(text.toUpperCase());
    if (!m) return;
    const fund = await c.query('SELECT id FROM funds WHERE code = $1 AND owner_id = $2', [m[0], link.user_id]);
    if (!fund.rowCount) return;
    await c.query(
      `INSERT INTO fund_entries (fund_id, user_id, kind, amount, note, source, bank_txn_id, confirmed, occurred_on)
       VALUES ($1, NULL, 'in', $2, $3, 'bank', $4, true, $5)`,
      [fund.rows[0].id, b.transferAmount, text.slice(0, 200), ins.rows[0].id, vnDay(at)],
    );
  });

  return json({ success: true });
});
