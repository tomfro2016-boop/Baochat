import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { requireVerifiedUser } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';
import { getSettings } from '@/lib/settings';
import { applyResetIfDue, loadFreshUserTokens, chargeTokens, estimateTokens } from '@/lib/tokens';
import { listAvailableModels, orderModels, completeWithFallback } from '@/lib/ai/providers';
import { logActivity } from '@/lib/log';
import { extractJson, sanitizeAiDesign } from '@/lib/design';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const schema = z.object({
  prompt: z.string().trim().min(3).max(1000),
  w: z.number().int().min(64).max(6000),
  h: z.number().int().min(64).max(6000),
  modelId: z.string().max(80).nullable().optional(),
});

const SYSTEM = (w: number, h: number) => `Bạn là nhà thiết kế đồ họa. Hãy trả về DUY NHẤT một JSON hợp lệ (không giải thích, không dùng markdown) mô tả bản thiết kế khổ ${w}x${h}px.

Toạ độ và kích thước tính theo PHẦN TRĂM của trang: x, y, w, h nằm trong 0-100. Riêng "size" (cỡ chữ) là phần trăm của BỀ RỘNG trang, ví dụ size 8 nghĩa là 8% bề rộng.

Cấu trúc:
{"name":"tên ngắn","bg":{"type":"solid","color":"#RRGGBB"} hoặc {"type":"gradient","from":"#RRGGBB","to":"#RRGGBB","angle":135},"layers":[...]}

Mỗi phần tử trong layers là một trong hai loại:
{"type":"text","text":"nội dung","x":10,"y":20,"w":80,"size":9,"weight":800,"color":"#RRGGBB","align":"left|center|right","font":"sans|serif|mono|Impact|Georgia","upper":false}
{"type":"shape","shape":"rect|ellipse|triangle|star|line","x":0,"y":0,"w":100,"h":30,"fill":"#RRGGBB","radius":0,"opacity":1}
(shape có thể dùng "gradient":{"from":"#RRGGBB","to":"#RRGGBB","angle":135} thay cho "fill"; weight chỉ dùng 400, 600 hoặc 800.)

Quy tắc:
- Thứ tự layers từ dưới lên trên: hình trang trí và nền trước, chữ sau.
- Chữ phải đọc rõ: tương phản mạnh với nền phía sau. Chữ không được tràn trang: x + w <= 100.
- Có phân cấp rõ: một tiêu đề lớn, phụ đề vừa, nội dung nhỏ; chừa khoảng trắng hợp lý, căn lề nhất quán.
- Tối đa 20 phần tử. Viết chữ bằng tiếng Việt (trừ khi người dùng yêu cầu khác), ngắn gọn, đúng chủ đề.
- Có thể dùng emoji làm biểu tượng bên trong phần tử "text". Không dùng ảnh.`;

export const POST = handler(async (req) => {
  const user = await requireVerifiedUser();
  const b = await parseBody(req, schema, 20_000);
  const s = await getSettings();
  await rateLimit(`design-ai:${user.id}`, user.isAdmin ? 60 : 8, 60);

  await applyResetIfDue(user);
  const tk = (await loadFreshUserTokens(user.id))!;
  if (!user.isAdmin && tk.token_balance <= 0) {
    throw new ApiError(402, 'Bạn đã hết token. Vui lòng chờ đến lần reset tiếp theo.', { code: 'OUT_OF_TOKENS', resetAt: tk.token_reset_at });
  }
  const models = orderModels(await listAvailableModels(), b.modelId ?? (s.studio_model || s.default_model), false);
  if (!models.length) throw new ApiError(503, 'Chưa có AI provider nào được cấu hình.', { code: 'NO_MODEL' });

  const msgs = [
    { role: 'system' as const, content: SYSTEM(b.w, b.h) },
    { role: 'user' as const, content: `Thiết kế theo mô tả sau:\n${b.prompt}` },
  ];
  const estIn = estimateTokens(msgs.map((m) => m.content).join('\n'));
  const maxOut = user.isAdmin ? 4096 : Math.max(512, Math.min(4096, Math.floor(tk.token_balance - estIn)));
  const { text, usage, model } = await completeWithFallback(models, msgs, { maxTokens: maxOut, temperature: 0.7, signal: req.signal, totalMs: 100_000 });
  const total = ((usage.input || estIn) + (usage.output || estimateTokens(text))) * model.multiplier;
  const balance = await chargeTokens(user, total, { reason: 'studio', model: model.id });

  let design;
  try {
    design = sanitizeAiDesign(extractJson(text), b.w, b.h);
  } catch (e) {
    throw new ApiError(422, `AI trả về kết quả không đọc được: ${e instanceof Error ? e.message : 'định dạng sai'}. Hãy thử mô tả lại (đã tính token cho lần gọi này).`, { balance });
  }
  await logActivity(user.id, 'studio_generate', { kind: 'design', model: model.id, tokens: Math.ceil(total) });
  return json({ ...design, balance });
});
