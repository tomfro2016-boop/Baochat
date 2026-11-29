import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';
import { listAvailableModels, orderModels, completeWithFallback } from '@/lib/ai/providers';
import { chargeTokens, estimateTokens } from '@/lib/tokens';

export const runtime = 'nodejs';
export const maxDuration = 60;

const body = z.object({ delete: z.array(z.string().uuid()).max(100).optional() });

const SYS = `Bạn dọn dẹp bộ nhớ về một người dùng. Dưới đây là danh sách mục đánh số (mới nhất ở đầu). Chọn những mục NÊN XÓA vì: trùng ý với mục khác (giữ mục tốt hơn), đã lỗi thời hoặc bị mục mới hơn mâu thuẫn/thay thế, chỉ là thông tin tạm thời, hoặc quá vụn vặt không giúp ích cho các cuộc trò chuyện sau. KHÔNG xóa thông tin cốt lõi (tên, nghề nghiệp, mục tiêu lâu dài, sở thích rõ ràng). Chỉ trả về MỘT mảng JSON [{"n":số thứ tự,"why":"lý do ngắn"}]; nếu không có mục nào cần xóa trả về [].`;

// Không có body.delete: AI đề xuất các mục nên xóa. Có body.delete: xóa đúng các mục người dùng đã xác nhận.
export const POST = handler(async (req) => {
  const u = await requireUser();
  const b = await parseBody(req, body);
  if (b.delete) {
    if (b.delete.length) await q('DELETE FROM memories WHERE user_id = $1 AND id = ANY($2::uuid[])', [u.id, b.delete]);
    return json({ deleted: b.delete.length });
  }
  await rateLimit(`memclean:${u.id}`, 10, 3600);
  const rows = await q<{ id: string; content: string }>('SELECT id, content FROM memories WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100', [u.id]);
  if (rows.length < 4) return json({ proposals: [] });
  const models = orderModels(await listAvailableModels(), null, false);
  if (!models.length) throw new ApiError(400, 'Chưa có model nào được bật.');
  const list = rows.map((r, i) => `${i + 1}. ${r.content}`).join('\n');
  const r = await completeWithFallback(models, [{ role: 'system', content: SYS }, { role: 'user', content: list }], { maxTokens: 600, temperature: 0, signal: req.signal });
  try {
    await chargeTokens(u, ((r.usage.input || estimateTokens(list) + 200) + (r.usage.output || 100)) * (r.model?.multiplier ?? 1), { reason: 'memory', model: r.model?.id });
  } catch {
    /* không chặn kết quả */
  }
  let proposals: { id: string; content: string; why: string }[] = [];
  try {
    const m = /\[[\s\S]*\]/.exec(r.text);
    const arr = m ? JSON.parse(m[0]) : [];
    const seen = new Set<number>();
    for (const x of Array.isArray(arr) ? arr : []) {
      const n = Number(x?.n);
      if (!Number.isInteger(n) || n < 1 || n > rows.length || seen.has(n)) continue;
      seen.add(n);
      proposals.push({ id: rows[n - 1].id, content: rows[n - 1].content, why: String(x?.why ?? '').slice(0, 120) });
    }
  } catch {
    proposals = [];
  }
  return json({ proposals });
});
