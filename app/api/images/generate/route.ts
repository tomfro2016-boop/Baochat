import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { requireVerifiedUser } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';
import { applyResetIfDue, loadFreshUserTokens, chargeTokens } from '@/lib/tokens';
import { logActivity } from '@/lib/log';
import { ASPECTS, ImageError, generateImage, pickProvider } from '@/lib/ai/images';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const cost = () => Math.max(0, Number(process.env.IMAGE_COST_TOKENS || 1500));

const schema = z.object({
  prompt: z.string().trim().min(3).max(1500),
  aspect: z.enum(ASPECTS as [string, ...string[]]).default('1:1'),
  ref: z.object({ mime: z.enum(['image/png', 'image/jpeg', 'image/webp']), data: z.string().max(5_500_000).regex(/^[A-Za-z0-9+/=]+$/) }).optional(),
});

// Cho giao diện biết có dùng được không và tốn bao nhiêu token.
export const GET = handler(async () => {
  await requireVerifiedUser();
  const p = pickProvider(process.env);
  return json({ available: !!p, provider: p, canRef: p === 'gemini', cost: cost() });
});

export const POST = handler(async (req) => {
  const user = await requireVerifiedUser();
  const b = await parseBody(req, schema, 8_000_000);
  await rateLimit(`img:${user.id}`, user.isAdmin ? 30 : 5, 60);
  await rateLimit(`img-day:${user.id}`, user.isAdmin ? 500 : 25, 86400); // chặn dùng quá tay vì mỗi ảnh tốn tiền dịch vụ

  const price = cost();
  await applyResetIfDue(user);
  const tk = (await loadFreshUserTokens(user.id))!;
  if (!user.isAdmin && price > 0 && tk.token_balance < price) {
    throw new ApiError(402, `Tạo một ảnh tốn ${price.toLocaleString('vi-VN')} token, bạn chưa đủ. Hãy chờ đến lần reset tiếp theo.`, { code: 'OUT_OF_TOKENS', resetAt: tk.token_reset_at });
  }

  let out;
  try {
    out = await generateImage({ prompt: b.prompt, aspect: b.aspect as (typeof ASPECTS)[number], ref: b.ref }, { signal: req.signal });
  } catch (e) {
    if (e instanceof ImageError) throw new ApiError(e.status, e.message);
    throw e;
  }
  // Chỉ trừ token khi đã có ảnh.
  const balance = await chargeTokens(user, price, { reason: 'studio', model: `image:${out.model}`, ref: 'image' });
  await logActivity(user.id, 'studio_generate', { kind: 'image', model: out.model, tokens: price });
  return json({ mime: out.mime, data: out.data, balance, cost: price });
});
