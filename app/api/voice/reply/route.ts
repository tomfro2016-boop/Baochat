import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { requireVerifiedUser } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';
import { listAvailableModels, orderModels, completeWithFallback } from '@/lib/ai/providers';
import { chargeTokens, estimateTokens, applyResetIfDue, loadFreshUserTokens } from '@/lib/tokens';

export const runtime = 'nodejs';
export const maxDuration = 60;

const body = z.object({
  lang: z.enum(['vi', 'en']).default('vi'),
  messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().min(1).max(2000) })).min(1).max(14),
});

const SYS_VI =
  'Bạn là trợ lý giọng nói của Baochat, đang trò chuyện trực tiếp bằng lời. Trả lời bằng tiếng Việt tự nhiên như người nói chuyện, ngắn gọn 1 đến 3 câu. Tuyệt đối không dùng markdown, gạch đầu dòng, bảng, emoji hay ký hiệu đặc biệt; viết số và đơn vị thành lời dễ đọc. Nếu câu hỏi mơ hồ hoặc nghe có vẻ bị nhận dạng sai, hãy hỏi lại ngắn gọn. Nếu cần trả lời dài (công thức, code, danh sách dài), hãy tóm tắt bằng lời và gợi ý người dùng chuyển sang khung chat để xem đầy đủ. Không bịa thông tin; không chắc thì nói không chắc.';
const SYS_EN =
  'You are the Baochat voice assistant, speaking live with the user. Reply in natural spoken English, 1 to 3 short sentences. Never use markdown, bullet points, tables, emoji or special symbols; write numbers and units the way they are spoken. If the question is ambiguous or may have been misheard, briefly ask. For long answers (code, long lists), summarize aloud and suggest switching to the text chat. Do not make things up; say so when unsure.';

export const POST = handler(async (req) => {
  const u = await requireVerifiedUser();
  await rateLimit(`voice:${u.id}`, u.isAdmin ? 120 : 40, 600);
  const b = await parseBody(req, body, 40_000);
  if (!u.isAdmin) {
    await applyResetIfDue(u);
    const t = await loadFreshUserTokens(u.id);
    if (!t || t.token_balance <= 0) throw new ApiError(402, 'Bạn đã hết token');
  }
  const models = orderModels(await listAvailableModels(), null, false);
  if (!models.length) throw new ApiError(503, 'Chưa có model nào khả dụng');
  const sys = b.lang === 'en' ? SYS_EN : SYS_VI;
  const r = await completeWithFallback(models, [{ role: 'system', content: sys }, ...b.messages], { maxTokens: 400, temperature: 0.6, signal: req.signal });
  const out = r.text.trim();
  if (!out) throw new ApiError(502, 'AI không trả lời, hãy thử lại');
  try {
    const inTok = r.usage.input || estimateTokens(sys + b.messages.map((m) => m.content).join(' '));
    await chargeTokens(u, (inTok + (r.usage.output || estimateTokens(out))) * (r.model?.multiplier ?? 1), { reason: 'chat', model: r.model?.id });
  } catch {
    /* không chặn câu trả lời */
  }
  return json({ text: out });
});
