import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q1 } from '@/lib/db';
import { requireVerifiedUser } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';
import { listAvailableModels, orderModels, completeWithFallback } from '@/lib/ai/providers';
import { chargeTokens, estimateTokens } from '@/lib/tokens';
import { isImage } from '@/lib/files';

export const runtime = 'nodejs';
export const maxDuration = 60;

const body = z.object({
  fileId: z.string().uuid(),
  goal: z.string().trim().max(200).default(''),
  eatenKcal: z.number().min(0).max(20000).default(0),
  targetKcal: z.number().min(500).max(6000).default(2000),
});

const SYS = `Bạn là huấn luyện viên dinh dưỡng. Người dùng gửi ảnh một món ăn/bữa ăn. Trả lời tiếng Việt theo đúng cấu trúc:
Dòng 1: "KCAL: <số nguyên ước tính tổng calo của phần trong ảnh>" (chỉ số, không chữ khác).
Sau đó Markdown ngắn gọn: "**Món:**" nhận diện từng món và khẩu phần ước lượng; "**Ước tính:**" calo, đạm, tinh bột, béo (nói rõ sai số khoảng ±30%); "**So với mục tiêu:**" đối chiếu với lượng đã ăn hôm nay và mục tiêu calo/cân nặng người dùng cung cấp; "**Gợi ý bữa tối/bữa sau:**" 2 thực đơn cụ thể, dễ nấu hoặc dễ mua ở Việt Nam, bù đắp hợp lý.
Nếu ảnh không phải đồ ăn, ghi "KCAL: 0" rồi nói rõ. Đây chỉ là ước tính tham khảo, không phải tư vấn y tế; nhắc điều đó một câu cuối.`;

// Ước tính calo từ ảnh. Chỉ trả đề xuất; việc có ghi vào nhật ký hay không do người dùng quyết (lưu trên thiết bị).
export const POST = handler(async (req) => {
  const u = await requireVerifiedUser();
  await rateLimit(`meal:${u.id}`, 20, 3600);
  const b = await parseBody(req, body);
  const f = await q1<{ mime: string; data: Buffer }>('SELECT mime, data FROM files WHERE id = $1 AND user_id = $2', [b.fileId, u.id]);
  if (!f || !isImage(f.mime)) throw new ApiError(400, 'Hãy chọn ảnh món ăn (PNG, JPG, WebP).');
  const models = orderModels(await listAvailableModels(), null, true);
  if (!models.length) throw new ApiError(400, 'Chưa có model hỗ trợ hình ảnh được bật.');
  const info = `Mục tiêu cân nặng/ăn uống: ${b.goal || '(chưa nêu)'}\nMục tiêu calo/ngày: ${b.targetKcal}\nĐã ăn hôm nay (chưa tính ảnh này): ${b.eatenKcal} kcal`;
  const r = await completeWithFallback(models, [{ role: 'system', content: SYS }, { role: 'user', content: info, images: [{ mime: f.mime, b64: f.data.toString('base64') }] }], { maxTokens: 2000, temperature: 0.3, signal: req.signal });
  try {
    await chargeTokens(u, ((r.usage.input || estimateTokens(SYS) + 900) + (r.usage.output || 400)) * (r.model?.multiplier ?? 1), { reason: 'chat', model: r.model?.id });
  } catch {
    /* không chặn kết quả */
  }
  const m = /KCAL:\s*(\d{1,5})/i.exec(r.text);
  const kcal = m ? Math.min(5000, Number(m[1])) : null;
  const text = r.text.replace(/^\s*KCAL:\s*\d+\s*\n?/i, '').trim();
  if (!text) throw new ApiError(502, 'AI không trả lời, thử lại');
  return json({ kcal, text });
});
