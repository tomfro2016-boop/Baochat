import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireVerifiedUser } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';
import { listAvailableModels, orderModels, completeWithFallback } from '@/lib/ai/providers';
import { chargeTokens, estimateTokens } from '@/lib/tokens';
import { loadLife, todayVN, daysBetween } from '@/lib/life';

export const runtime = 'nodejs';
export const maxDuration = 30;

const CATS = ['Ăn uống', 'Đi lại', 'Mua sắm', 'Hóa đơn', 'Giải trí', 'Sức khỏe', 'Học tập', 'Khác'];
const body = z.object({ question: z.string().trim().min(2).max(300) });

const sysPrompt = (today: string) =>
  `Hôm nay là ${today}. Chuyển câu hỏi của người dùng về Sổ tay (chi tiêu hoặc lịch/sinh nhật/cam kết) thành MỘT đối tượng JSON, không giải thích: {"target":"expenses"|"events"|"notes","metric":"sum"|"count"|"list","keyword":chuỗi ngắn hoặc null,"category":một trong ${JSON.stringify(CATS)} hoặc null,"from":"YYYY-MM-DD" hoặc null,"to":"YYYY-MM-DD" hoặc null}. Quy ước: "tháng này" = từ ngày 1 đến cuối tháng hiện tại; "tháng trước", "tuần này", "hôm qua"... tính từ hôm nay; không nói thời gian thì from và to là null. Hỏi "bao nhiêu tiền/xài/chi" -> target expenses, metric sum. Hỏi "bao nhiêu lần/khoản" -> count. Hỏi đồ vật để ở đâu, tìm đồ, "tôi cất ... ở đâu" -> target notes, keyword là tên đồ vật. Hỏi sắp tới có gì, sinh nhật, lịch hẹn -> target events, metric list. keyword là từ khóa nội dung (ví dụ "cà phê", "xăng"), bỏ từ thừa.`;

const vnd = (n: number) => `${n.toLocaleString('vi-VN')}đ`;

// AI chỉ HIỂU câu hỏi thành bộ lọc; việc cộng/đếm do máy chủ tính trực tiếp trên dữ liệu thật nên không sai số.
export const POST = handler(async (req) => {
  const u = await requireVerifiedUser();
  await rateLimit(`lifeask:${u.id}`, 40, 3600);
  const b = await parseBody(req, body);
  const today = todayVN();
  const models = orderModels(await listAvailableModels(), null, false);
  if (!models.length) throw new ApiError(400, 'Chưa có model nào được bật.');
  const r = await completeWithFallback(models, [{ role: 'system', content: sysPrompt(today) }, { role: 'user', content: b.question }], { maxTokens: 200, temperature: 0, signal: req.signal });
  try {
    await chargeTokens(u, ((r.usage.input || estimateTokens(b.question) + 350) + (r.usage.output || 60)) * (r.model?.multiplier ?? 1), { reason: 'chat', model: r.model?.id });
  } catch {
    /* không chặn kết quả */
  }
  let f: any = {};
  try {
    const m = /\{[\s\S]*\}/.exec(r.text);
    f = m ? JSON.parse(m[0]) : {};
  } catch {
    f = {};
  }
  const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
  const from: string | null = isDate(f.from) ? f.from : null;
  const to: string | null = isDate(f.to) ? f.to : null;
  const keyword: string | null = typeof f.keyword === 'string' && f.keyword.trim() ? f.keyword.trim().slice(0, 40) : null;
  const range = from || to ? ` (${from ?? '…'} → ${to ?? '…'})` : '';

  if (f.target === 'notes') {
    const kw = (keyword ?? '').toLowerCase();
    const rows = (await loadLife(u.id)).filter((x) => x.kind === 'note' && (!kw || (x.title + ' ' + x.note).toLowerCase().includes(kw))).slice(0, 10);
    return json({ kind: 'notes', answer: rows.length ? `Tìm thấy ${rows.length} ghi chú${keyword ? ` về "${keyword}"` : ''}:` : `Không có ghi chú nào${keyword ? ` về "${keyword}"` : ''}. Hãy thêm ghi chú dạng "Chìa khóa xe: ngăn kéo bàn" để lần sau tìm được.`, rows: rows.map((x) => ({ title: x.note ? `${x.title}: ${x.note}` : x.title, date: x.due_date })) });
  }

  if (f.target === 'events') {
    const kw = keyword?.toLowerCase();
    const rows = (await loadLife(u.id))
      .filter((x) => x.kind !== 'note' && (x.repeat !== 'none' || !x.done) && (!from || x.next >= from) && (!to || x.next <= to) && (!kw || (x.title + ' ' + x.note).toLowerCase().includes(kw)))
      .filter((x) => daysBetween(today, x.next) >= (from ? -3650 : -7))
      .slice(0, 15);
    return json({ kind: 'events', answer: rows.length ? `Tìm thấy ${rows.length} mục${range}:` : `Không có mục nào khớp${range}.`, rows: rows.map((x) => ({ title: x.title, date: x.next, time: x.due_time })) });
  }

  const cat = CATS.includes(f.category) ? f.category : null;
  const conds = ['user_id = $1'];
  const vals: any[] = [u.id];
  if (from) { vals.push(from); conds.push(`spent_on >= $${vals.length}`); }
  if (to) { vals.push(to); conds.push(`spent_on <= $${vals.length}`); }
  if (cat) { vals.push(cat); conds.push(`category = $${vals.length}`); }
  if (keyword) { vals.push(`%${keyword.replace(/[%_\\]/g, '\\$&')}%`); conds.push(`(note ILIKE $${vals.length} OR category ILIKE $${vals.length})`); }
  const agg = await q1<{ n: number; t: string }>(`SELECT count(*)::int AS n, COALESCE(sum(amount),0)::text AS t FROM expenses WHERE ${conds.join(' AND ')}`, vals);
  const n = agg?.n ?? 0;
  const total = Number(agg?.t ?? 0);
  const what = [keyword && `"${keyword}"`, cat && `nhóm ${cat}`].filter(Boolean).join(', ') || 'tất cả';
  const rows = f.metric === 'list' || n > 0 ? await q(`SELECT amount::text, category, note, to_char(spent_on,'YYYY-MM-DD') AS spent_on FROM expenses WHERE ${conds.join(' AND ')} ORDER BY spent_on DESC LIMIT 10`, vals) : [];
  const answer = n === 0 ? `Không có khoản chi nào khớp (${what})${range}.` : f.metric === 'count' ? `Có ${n} khoản chi (${what})${range}.` : `Tổng chi (${what})${range}: ${vnd(total)} qua ${n} khoản.`;
  return json({ kind: 'expenses', answer, rows: rows.map((x: any) => ({ title: `${x.category}${x.note ? ' · ' + x.note : ''}`, date: x.spent_on, amount: Number(x.amount) })) });
});
