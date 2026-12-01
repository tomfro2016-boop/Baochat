import { handler, json, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireVerifiedUser } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';
import { listAvailableModels, orderModels, completeWithFallback } from '@/lib/ai/providers';
import { chargeTokens, estimateTokens, applyResetIfDue, loadFreshUserTokens } from '@/lib/tokens';
import { roomAccess } from '@/lib/rooms';

export const runtime = 'nodejs';
export const maxDuration = 60;

const SYS =
  'Bạn là trọng tài trung lập của một phòng thảo luận nhiều AI và người. Hãy tóm tắt cuộc tranh luận bằng tiếng Việt, dưới 160 từ: (1) các phe và lập luận chính của từng bên; (2) điểm đồng thuận nếu có; (3) "Trọng tài chấm": bên nào lập luận chặt chẽ hơn và vì sao (nói rõ đây chỉ là nhận xét về lý lẽ, không phải sự thật tuyệt đối); (4) một câu hỏi mở đáng bàn tiếp. Không thiên vị, không thêm thông tin ngoài cuộc trò chuyện.';

// Trọng tài tóm tắt phòng. Kết quả đăng vào phòng như tin hệ thống; token tính cho người bấm.
export const POST = handler(async (req, ctx) => {
  const u = await requireVerifiedUser();
  const { id } = await ctx.params;
  await roomAccess(id, u);
  await rateLimit(`roomsum:${u.id}`, 10, 600);
  if (!u.isAdmin) {
    await applyResetIfDue(u);
    const t = await loadFreshUserTokens(u.id);
    if (!t || t.token_balance <= 0) throw new ApiError(402, 'Bạn đã hết token');
  }
  const recent = await q<{ author: string; content: string }>(`SELECT * FROM (SELECT author, content, seq FROM room_messages WHERE room_id = $1 AND kind <> 'system' ORDER BY seq DESC LIMIT 40) t ORDER BY seq`, [id]);
  if (recent.length < 3) throw new ApiError(400, 'Chưa đủ nội dung để tóm tắt');
  const topic = await q1<{ topic: string; title: string }>('SELECT topic, title FROM rooms WHERE id = $1', [id]);
  const models = orderModels(await listAvailableModels(), null, false);
  if (!models.length) throw new ApiError(400, 'Chưa có model nào được bật.');
  const user = `Chủ đề: ${topic?.topic || topic?.title}\n\n${recent.map((m) => `[${m.author}]: ${m.content}`).join('\n')}`;
  const r = await completeWithFallback(models, [{ role: 'system', content: SYS }, { role: 'user', content: user }], { maxTokens: 2500, temperature: 0.3, signal: req.signal });
  const text = r.text.trim().slice(0, 1500);
  if (!text) throw new ApiError(502, 'AI không trả lời, thử lại');
  const row = await q1(`INSERT INTO room_messages (room_id, kind, author, content) VALUES ($1,'system','Trọng tài',$2) RETURNING seq::int AS seq`, [id, `Trọng tài tóm tắt:\n${text}`]);
  try {
    await chargeTokens(u, ((r.usage.input || estimateTokens(SYS + user)) + (r.usage.output || estimateTokens(text))) * (r.model?.multiplier ?? 1), { reason: 'chat', model: r.model?.id });
  } catch {
    /* không chặn kết quả */
  }
  return json({ ok: true, seq: (row as { seq: number } | null)?.seq });
});
