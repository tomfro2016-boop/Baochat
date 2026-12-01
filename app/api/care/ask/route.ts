import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q } from '@/lib/db';
import { requireVerifiedUser } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';
import { listAvailableModels, orderModels, completeWithFallback } from '@/lib/ai/providers';
import { chargeTokens, estimateTokens, applyResetIfDue, loadFreshUserTokens } from '@/lib/tokens';
import { lifeContext, todayVN } from '@/lib/life';
import { readPage } from '@/lib/search';

export const runtime = 'nodejs';
export const maxDuration = 60;

const body = z.object({
  action: z.enum(['scan', 'brain', 'digest', 'brief', 'energy', 'daily', 'decide', 'journal', 'flashcards']),
  text: z.string().trim().max(8000).default(''),
  goals: z.string().trim().max(500).optional(),
  name: z.string().trim().max(80).optional(),
  sleep: z.number().min(0).max(24).optional(),
  energy: z.number().int().min(1).max(5).optional(),
});

const RULE = 'Trả lời tiếng Việt, rõ ràng, dùng Markdown gọn (tiêu đề nhỏ, gạch đầu dòng). Chỉ dựa trên thông tin được cung cấp, không bịa; chỗ nào không chắc thì nói rõ.';

const SYS: Record<string, string> = {
  scan:
    'Bạn là chuyên gia chống lừa đảo trực tuyến tại Việt Nam. Người dùng dán một tin nhắn, email, đường link hoặc nội dung cuộc gọi lạ. ' +
    'Hãy trả lời theo đúng cấu trúc: dòng đầu "**Mức rủi ro: X/100 - (Thấp|Trung bình|Cao|Rất cao)**"; mục "Dấu hiệu đáng ngờ" (gạch đầu dòng, trích đúng phần đáng ngờ); mục "Nên làm ngay"; mục "Tuyệt đối không làm". ' +
    'Các kiểu cần để ý: giả danh ngân hàng/công an/shipper/EVN, trúng thưởng, việc nhẹ lương cao, đầu tư hứa lãi, yêu cầu OTP/chuyển tiền gấp, link rút gọn hoặc tên miền giả. Bạn KHÔNG truy cập được link nên đừng khẳng định link an toàn; chỉ đánh giá dựa vào dấu hiệu trong nội dung. Không thể xác minh 100%, hãy nhắc người dùng gọi số chính thức của tổ chức để kiểm tra.',
  brain:
    'Bạn là "bộ não thứ hai" của người dùng. Họ đưa một ý tưởng hoặc ghi chú mới, kèm các ghi chú/ký ức cũ của họ (có thể không liên quan). ' +
    'Hãy: (1) "Liên quan" - chỉ ra những ghi chú cũ có điểm tương đồng và nói rõ giống ở đâu; (2) "Mâu thuẫn" - chỗ ý mới trái với điều họ từng ghi, nếu có; (3) "Gợi ý" - 1-3 câu hỏi hoặc việc nên làm tiếp để phát triển ý này. Nếu không có ghi chú nào liên quan thì nói thẳng, đừng gượng ép.',
  digest:
    'Bạn lập "bản tin 5 phút" cho người dùng từ các nguồn họ cung cấp, chỉ giữ thứ liên quan tới MỤC TIÊU của họ và bỏ nhiễu. ' +
    'Cấu trúc: "Tóm tắt 3 dòng"; "Đáng chú ý cho mục tiêu của bạn" (tối đa 5 ý, mỗi ý nói vì sao liên quan); "Bỏ qua được" (1 dòng); "Việc nên làm tiếp". Có thể đọc hết trong 5 phút.',
  brief:
    'Bạn soạn "thẻ chuẩn bị trước cuộc gặp" gọn trong một màn hình, dựa trên ghi chú về người đó và lịch/cam kết liên quan của người dùng. ' +
    'Cấu trúc: "Người này là ai"; "Lần gần nhất"; "Nên nhắc/hỏi" (3 ý); "Lưu ý"; "Gợi ý mở đầu câu chuyện" (2 câu). Thiếu thông tin thì ghi "chưa có ghi chú" và gợi ý người dùng bổ sung, không bịa.',
  daily:
    'Bạn lập "bản tin buổi sáng" ngắn gọn cho người dùng từ Sổ tay của họ: (1) Hôm nay cần làm gì (theo giờ nếu có); (2) Sắp tới trong 1-2 tuần cần chuẩn bị; (3) Cảnh báo (quá hạn, sắp vượt ngân sách, lâu chưa liên lạc ai); (4) Một ưu tiên số 1 nên làm trước. Dưới 180 từ. Sổ tay trống thì nói thẳng và gợi ý cách bắt đầu.',
  decide:
    'Bạn là người hỗ trợ ra quyết định. Người dùng mô tả tình huống và các lựa chọn. Hãy: (1) nêu 3-5 tiêu chí quan trọng; (2) bảng so sánh Markdown từng lựa chọn theo tiêu chí (điểm 1-5, kèm lý do ngắn); (3) "Nghiêng về" lựa chọn nào và trong điều kiện nào kết luận sẽ đổi; (4) 2-3 câu người dùng nên tự hỏi. Bạn chỉ hỗ trợ, quyết định thuộc về người dùng; thiếu thông tin quan trọng thì nói rõ cần biết gì.',
  journal:
    'Bạn là người bạn biết lắng nghe, giúp người dùng nhìn lại nhật ký cảm xúc gần đây (mỗi dòng: ngày | tâm trạng 1-5 | nội dung). Hãy chỉ ra: điều tích cực đã xảy ra; mô thức lặp lại (việc/ngữ cảnh đi cùng ngày tốt hoặc xấu); 2-3 gợi ý nhỏ, khả thi cho tuần tới. Giọng ấm áp, không phán xét, không chẩn đoán. Nếu nội dung cho thấy buồn kéo dài, tuyệt vọng hoặc ý nghĩ làm hại bản thân, hãy nhẹ nhàng khuyến khích nói với người thân hoặc chuyên gia và nêu đường dây hỗ trợ khẩn cấp ở địa phương.',
  flashcards:
    'Bạn tạo thẻ ghi nhớ (flashcard) từ tài liệu người dùng dán. Trả về DUY NHẤT một mảng JSON, không chữ nào khác: [{"q":"câu hỏi ngắn","a":"đáp án ngắn gọn"}]. Tạo 6-15 thẻ về ý quan trọng nhất, mỗi thẻ kiểm tra một ý duy nhất, đáp án dưới 200 ký tự, chỉ dựa vào tài liệu.',
  energy:
    'Bạn là trợ lý quản lý năng lượng. Người dùng tự báo số giờ ngủ và mức năng lượng (1-5), kèm lịch hôm nay/sắp tới của họ. ' +
    'Hãy đề xuất: việc nên làm ngay, việc nặng nên dời sang lúc khác (chỉ ĐỀ XUẤT, người dùng tự quyết), 2 khoảng nghỉ cụ thể, và 1 mẹo ngắn. Không chẩn đoán bệnh. Nếu ngủ quá ít kéo dài hoặc mệt bất thường, khuyên gặp bác sĩ.',
};

// Một cổng chung cho các tiện ích: AI chỉ đề xuất, không tự sửa dữ liệu của người dùng.
export const POST = handler(async (req) => {
  const u = await requireVerifiedUser();
  await rateLimit(`care:${u.id}`, 30, 3600);
  const b0 = await parseBody(req, body, 40_000);
  const b = { ...b0, text: b0.text ?? '' };
  if (!u.isAdmin) {
    await applyResetIfDue(u);
    const t = await loadFreshUserTokens(u.id);
    if (!t || t.token_balance <= 0) throw new ApiError(402, 'Bạn đã hết token');
  }

  let ctx = '';
  const words = b.text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3).slice(0, 8);
  if (b.action === 'brain') {
    if (!b.text) throw new ApiError(400, 'Hãy nhập ý tưởng hoặc ghi chú mới');
    const pats = words.map((w) => `%${w}%`);
    const [mem, msgs, notes] = await Promise.all([
      q<{ content: string }>(`SELECT content FROM memories WHERE user_id = $1 ORDER BY created_at DESC LIMIT 40`, [u.id]),
      pats.length
        ? q<{ content: string; d: string }>(
            `SELECT m.content, to_char(m.created_at,'YYYY-MM-DD') AS d FROM messages m JOIN conversations c ON c.id = m.conversation_id
              WHERE c.user_id = $1 AND m.role = 'user' AND m.content ILIKE ANY($2::text[]) ORDER BY m.created_at DESC LIMIT 12`,
            [u.id, pats],
          )
        : Promise.resolve([] as { content: string; d: string }[]),
      q<{ title: string; note: string; d: string }>(`SELECT title, note, to_char(due_date,'YYYY-MM-DD') AS d FROM life_items WHERE user_id = $1 AND kind IN ('note','person') ORDER BY due_date DESC LIMIT 30`, [u.id]),
    ]);
    ctx =
      `Ký ức đã lưu:\n${mem.map((m) => '- ' + m.content.slice(0, 200)).join('\n') || '(không có)'}\n\n` +
      `Tin nhắn cũ có từ khóa liên quan:\n${msgs.map((m) => `- (${m.d}) ${m.content.slice(0, 240)}`).join('\n') || '(không có)'}\n\n` +
      `Ghi chú Sổ tay:\n${notes.map((n) => `- (${n.d}) ${n.title}${n.note ? ': ' + n.note.slice(0, 160) : ''}`).join('\n') || '(không có)'}`;
  } else if (b.action === 'digest') {
    // Mỗi dòng là một link (đọc trang công khai) hoặc đoạn văn bản dán trực tiếp
    const lines = b.text.split('\n').map((l) => l.trim()).filter(Boolean);
    const urls = lines.filter((l) => /^https?:\/\/\S+$/i.test(l)).slice(0, 5);
    const rest = lines.filter((l) => !urls.includes(l)).join('\n').slice(0, 5000);
    const pages = await Promise.all(urls.map((x) => readPage(x, 3500).then((t) => `# ${x}\n${t}`).catch(() => `# ${x}\n(không đọc được trang này)`)));
    if (!pages.length && !rest) throw new ApiError(400, 'Hãy dán link bài báo (mỗi dòng một link) hoặc nội dung cần lọc');
    ctx = `Mục tiêu của người dùng: ${b.goals || '(chưa nêu, hãy lọc theo mức hữu ích chung)'}\n\nNguồn:\n${[...pages, rest ? '# Văn bản dán\n' + rest : ''].filter(Boolean).join('\n\n')}`;
  } else if (b.action === 'brief') {
    if (!b.name) throw new ApiError(400, 'Thiếu tên người cần chuẩn bị');
    const people = await q<{ title: string; note: string; d: string }>(`SELECT title, note, to_char(due_date,'YYYY-MM-DD') AS d FROM life_items WHERE user_id = $1 AND kind = 'person' AND lower(title) LIKE $2 LIMIT 3`, [u.id, `%${b.name.toLowerCase()}%`]);
    ctx = `Người cần gặp: ${b.name}\nGhi chú về người này (kèm ngày liên lạc gần nhất):\n${people.map((p) => `- liên lạc gần nhất ${p.d}: ${p.note || '(không có ghi chú)'}`).join('\n') || '(chưa có ghi chú)'}\n\nBối cảnh Sổ tay:\n${(await lifeContext(u.id).catch(() => '')).slice(0, 2500)}\n\nGhi chú thêm của người dùng: ${b.text || '(không)'}`;
  } else if (b.action === 'energy') {
    ctx = `Hôm nay: ${todayVN()}\nGiờ ngủ đêm qua: ${b.sleep ?? '?'} giờ. Mức năng lượng: ${b.energy ?? '?'}/5.\nGhi chú: ${b.text || '(không)'}\n\nLịch và việc:\n${(await lifeContext(u.id).catch(() => '')).slice(0, 3000) || '(Sổ tay trống)'}`;
  } else if (b.action === 'daily') {
    ctx = `Hôm nay: ${todayVN()}\n\nSổ tay:\n${(await lifeContext(u.id).catch(() => '')).slice(0, 4000) || '(trống)'}`;
  } else if (b.action === 'decide' || b.action === 'journal' || b.action === 'flashcards') {
    if (!b.text) throw new ApiError(400, 'Hãy nhập nội dung');
    ctx = b.text;
  } else {
    if (!b.text) throw new ApiError(400, 'Hãy dán nội dung cần kiểm tra');
    ctx = `Nội dung cần kiểm tra:\n"""\n${b.text}\n"""`;
  }

  const models = orderModels(await listAvailableModels(), null, false);
  if (!models.length) throw new ApiError(400, 'Chưa có model nào được bật.');
  const system = b.action === 'flashcards' ? SYS.flashcards : `${SYS[b.action]}\n${RULE}`;
  const user = b.action === 'brain' ? `Ý tưởng/ghi chú mới:\n${b.text}\n\n${ctx}` : ctx;
  const r = await completeWithFallback(models, [{ role: 'system', content: system }, { role: 'user', content: user }], { maxTokens: 2500, temperature: b.action === 'flashcards' ? 0.2 : 0.4, signal: req.signal });
  try {
    await chargeTokens(u, ((r.usage.input || estimateTokens(system + user)) + (r.usage.output || estimateTokens(r.text))) * (r.model?.multiplier ?? 1), { reason: 'chat', model: r.model?.id });
  } catch {
    /* không chặn kết quả */
  }
  if (!r.text.trim()) throw new ApiError(502, 'AI không trả lời, thử lại');
  return json({ text: r.text.trim() });
});
