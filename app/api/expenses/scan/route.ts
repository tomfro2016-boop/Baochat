import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q1 } from '@/lib/db';
import { requireVerifiedUser } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';
import { listAvailableModels, orderModels, completeWithFallback } from '@/lib/ai/providers';
import { chargeTokens, estimateTokens } from '@/lib/tokens';
import { isImage } from '@/lib/files';
import { todayVN } from '@/lib/life';

export const runtime = 'nodejs';
export const maxDuration = 60;

const CATS = ['Ăn uống', 'Đi lại', 'Mua sắm', 'Hóa đơn', 'Giải trí', 'Sức khỏe', 'Học tập', 'Khác'];
const body = z.object({ fileId: z.string().uuid() });

const SYS = `Bạn đọc ảnh hóa đơn/biên lai. Trả về DUY NHẤT một đối tượng JSON: {"amount": tổng số tiền thanh toán là số nguyên đồng VND (không dấu chấm phẩy), "category": một trong ${JSON.stringify(CATS)}, "note": tên cửa hàng hoặc nội dung ngắn (<= 60 ký tự), "date": "YYYY-MM-DD" nếu thấy ngày trên hóa đơn, ngược lại null}. Nếu không đọc được số tiền, đặt "amount": null. Không bịa.`;

// AI chỉ ĐỀ XUẤT; người dùng xem lại và bấm Lưu thì mới ghi vào sổ chi tiêu.
export const POST = handler(async (req) => {
  const u = await requireVerifiedUser();
  await rateLimit(`scan:${u.id}`, 20, 3600);
  const b = await parseBody(req, body);
  const f = await q1<{ mime: string; data: Buffer }>('SELECT mime, data FROM files WHERE id = $1 AND user_id = $2', [b.fileId, u.id]);
  if (!f || !isImage(f.mime)) throw new ApiError(400, 'Hãy chọn ảnh hóa đơn (PNG, JPG, WebP).');
  const models = orderModels(await listAvailableModels(), null, true);
  if (!models.length) throw new ApiError(400, 'Chưa có model hỗ trợ hình ảnh được bật. Hãy bật model có Vision trong Admin.');
  const r = await completeWithFallback(models, [{ role: 'system', content: SYS }, { role: 'user', content: `Hôm nay là ${todayVN()}. Đọc hóa đơn này.`, images: [{ mime: f.mime, b64: f.data.toString('base64') }] }], { maxTokens: 300, temperature: 0, signal: req.signal });
  try {
    await chargeTokens(u, ((r.usage.input || estimateTokens(SYS) + 900) + (r.usage.output || 80)) * (r.model?.multiplier ?? 1), { reason: 'chat', model: r.model?.id });
  } catch {
    /* không chặn kết quả */
  }
  let out: { amount: number | null; category: string; note: string; date: string | null } = { amount: null, category: 'Khác', note: '', date: null };
  try {
    const m = /\{[\s\S]*\}/.exec(r.text);
    const o = m ? JSON.parse(m[0]) : {};
    const amount = Number(o.amount);
    out = {
      amount: Number.isFinite(amount) && amount > 0 ? Math.round(amount) : null,
      category: CATS.includes(o.category) ? o.category : 'Khác',
      note: typeof o.note === 'string' ? o.note.slice(0, 60) : '',
      date: typeof o.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.date) && !Number.isNaN(Date.parse(o.date)) ? o.date : null,
    };
  } catch {
    /* trả về đề xuất rỗng */
  }
  return json({ proposal: out });
});
