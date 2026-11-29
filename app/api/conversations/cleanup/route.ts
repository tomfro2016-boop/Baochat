import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';
import { listAvailableModels, orderModels, completeWithFallback } from '@/lib/ai/providers';
import { chargeTokens, estimateTokens } from '@/lib/tokens';

export const runtime = 'nodejs';
export const maxDuration = 60;

const uid = z.string().uuid();
const body = z.object({
  apply: z
    .object({
      deleteIds: z.array(uid).max(200).default([]),
      merges: z.array(z.object({ keepId: uid, mergeIds: z.array(uid).min(1).max(20) })).max(20).default([]),
    })
    .optional(),
});

const SYS = `Bạn giúp dọn danh sách cuộc trò chuyện. Dưới đây là các cuộc trò chuyện đánh số, mỗi dòng gồm tiêu đề và câu hỏi đầu tiên. Tìm các NHÓM trùng CHỦ ĐỀ CỤ THỂ (cùng một việc/bài toán/tài liệu, không phải chỉ cùng lĩnh vực chung). Với mỗi nhóm chọn cuộc nên giữ (đầy đủ nhất) và các cuộc nên gộp vào đó. Chỉ trả về MỘT mảng JSON [{"keep":số,"merge":[số,...],"why":"lý do ngắn"}], tối đa 8 nhóm, mỗi nhóm có ít nhất 1 cuộc trong "merge". Nếu không có nhóm nào chắc chắn, trả về [].`;

type Conv = { id: string; title: string; first: string | null; n: number; len: number; pinned: boolean };

// Không có apply: đề xuất. Có apply: thực hiện đúng các mục người dùng đã xác nhận.
export const POST = handler(async (req) => {
  const u = await requireUser();
  const b = await parseBody(req, body);

  if (b.apply) {
    let deleted = 0;
    let merged = 0;
    for (const m of b.apply.merges ?? []) {
      const keep = await q1('SELECT id FROM conversations WHERE id = $1 AND user_id = $2', [m.keepId, u.id]);
      if (!keep) continue;
      const ids = m.mergeIds.filter((x) => x !== m.keepId);
      if (!ids.length) continue;
      await q('UPDATE messages SET conversation_id = $1 WHERE conversation_id = ANY($2::uuid[]) AND user_id = $3', [m.keepId, ids, u.id]);
      const del = await q('DELETE FROM conversations WHERE id = ANY($1::uuid[]) AND user_id = $2 RETURNING id', [ids, u.id]);
      merged += del.length;
    }
    if (b.apply.deleteIds?.length) {
      const del = await q('DELETE FROM conversations WHERE id = ANY($1::uuid[]) AND user_id = $2 RETURNING id', [b.apply.deleteIds, u.id]);
      deleted = del.length;
    }
    return json({ deleted, merged });
  }

  await rateLimit(`convclean:${u.id}`, 10, 3600);
  const rows = await q<Conv>(
    `SELECT c.id, c.title, c.pinned,
            (SELECT left(m.content, 80) FROM messages m WHERE m.conversation_id = c.id AND m.role = 'user' ORDER BY m.created_at LIMIT 1) AS first,
            (SELECT count(*)::int FROM messages m WHERE m.conversation_id = c.id) AS n,
            (SELECT COALESCE(sum(length(m.content)),0)::int FROM messages m WHERE m.conversation_id = c.id) AS len
       FROM conversations c WHERE c.user_id = $1 AND NOT c.pinned ORDER BY c.updated_at DESC LIMIT 120`,
    [u.id],
  );

  // 1) Cuộc trò chuyện rỗng hoặc chỉ vài ký tự ("hi", "test"): máy tự nhận biết, không tốn token
  const trivial = rows.filter((r) => r.n <= 2 && r.len <= 30).map((r) => ({ id: r.id, title: r.title, why: r.n === 0 ? 'Cuộc trò chuyện trống' : 'Chỉ có vài ký tự (như "hi", "test")' }));
  const trivialIds = new Set(trivial.map((t) => t.id));

  // 2) Trùng chủ đề: nhờ AI nhóm (có tốn ít token)
  const rest = rows.filter((r) => !trivialIds.has(r.id));
  const merges: { keep: { id: string; title: string }; merge: { id: string; title: string }[]; why: string }[] = [];
  if (rest.length >= 4) {
    const models = orderModels(await listAvailableModels(), null, false);
    if (!models.length) throw new ApiError(400, 'Chưa có model nào được bật.');
    const list = rest.map((r, i) => `${i + 1}. ${r.title.slice(0, 60)} | ${(r.first ?? '').replace(/\s+/g, ' ').slice(0, 70)}`).join('\n');
    const r = await completeWithFallback(models, [{ role: 'system', content: SYS }, { role: 'user', content: list }], { maxTokens: 700, temperature: 0, signal: req.signal });
    try {
      await chargeTokens(u, ((r.usage.input || estimateTokens(list) + 250) + (r.usage.output || 120)) * (r.model?.multiplier ?? 1), { reason: 'chat', model: r.model?.id });
    } catch {
      /* không chặn kết quả */
    }
    try {
      const mm = /\[[\s\S]*\]/.exec(r.text);
      const arr = mm ? JSON.parse(mm[0]) : [];
      const used = new Set<number>();
      for (const g of Array.isArray(arr) ? arr.slice(0, 8) : []) {
        const keep = Number(g?.keep);
        const ms = (Array.isArray(g?.merge) ? g.merge : []).map(Number).filter((n: number) => Number.isInteger(n) && n >= 1 && n <= rest.length && n !== keep && !used.has(n));
        if (!Number.isInteger(keep) || keep < 1 || keep > rest.length || used.has(keep) || !ms.length) continue;
        used.add(keep);
        ms.forEach((n: number) => used.add(n));
        merges.push({ keep: { id: rest[keep - 1].id, title: rest[keep - 1].title }, merge: ms.map((n: number) => ({ id: rest[n - 1].id, title: rest[n - 1].title })), why: String(g?.why ?? '').slice(0, 120) });
      }
    } catch {
      /* không có đề xuất gộp */
    }
  }
  return json({ trivial, merges });
});
