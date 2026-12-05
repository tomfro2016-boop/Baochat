import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { requireVerifiedUser } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';
import { listAvailableModels, orderModels, completeWithFallback } from '@/lib/ai/providers';
import { chargeTokens, estimateTokens, applyResetIfDue, loadFreshUserTokens } from '@/lib/tokens';
import { readPage } from '@/lib/search';

export const runtime = 'nodejs';
export const maxDuration = 60;

const body = z.object({
  action: z.enum(['rewrite', 'shorten', 'expand', 'proofread', 'translate', 'summarize', 'email', 'titles', 'explain', 'names', 'social', 'checklist']),
  text: z.string().trim().min(1, 'Hãy nhập nội dung').max(12000),
  tone: z.enum(['formal', 'friendly', 'persuasive', 'neutral', 'funny']).optional(),
  lang: z.enum(['vi', 'en', 'ja', 'ko', 'zh', 'fr', 'de', 'es']).optional(),
  bilingual: z.boolean().optional(),
});

const TONE: Record<string, string> = {
  formal: 'trang trọng, lịch sự, chuyên nghiệp',
  friendly: 'thân thiện, gần gũi, tự nhiên',
  persuasive: 'thuyết phục, rõ lợi ích, có lời kêu gọi hành động',
  neutral: 'trung tính, khách quan, mạch lạc',
  funny: 'vui vẻ, hài hước nhẹ nhàng nhưng vẫn lịch sự',
};
const LANG: Record<string, string> = { vi: 'tiếng Việt', en: 'tiếng Anh', ja: 'tiếng Nhật', ko: 'tiếng Hàn', zh: 'tiếng Trung giản thể', fr: 'tiếng Pháp', de: 'tiếng Đức', es: 'tiếng Tây Ban Nha' };

function system(b: z.infer<typeof body>): string {
  const tone = TONE[b.tone ?? 'neutral'];
  const lang = LANG[b.lang ?? 'en'];
  switch (b.action) {
    case 'rewrite':
      return `Viết lại đoạn văn của người dùng theo giọng ${tone}. Giữ nguyên ý và mọi số liệu, tên riêng; giữ ngôn ngữ gốc. Chỉ trả về bản viết lại, không giải thích.`;
    case 'shorten':
      return 'Rút gọn văn bản còn khoảng một nửa độ dài nhưng giữ ý chính, số liệu và tên riêng. Giữ ngôn ngữ gốc. Chỉ trả về bản rút gọn.';
    case 'expand':
      return 'Triển khai văn bản thành bản đầy đủ hơn: thêm chi tiết hợp lý, ví dụ ngắn, chuyển ý mạch lạc, nhưng KHÔNG bịa số liệu hay sự kiện cụ thể. Giữ ngôn ngữ gốc. Chỉ trả về bản đã triển khai.';
    case 'proofread':
      return 'Soát lỗi chính tả, dấu câu, ngữ pháp, dùng từ. Trả về hai phần: "### Bản đã sửa" (toàn văn đã sửa) và "### Các thay đổi" (gạch đầu dòng: từ cũ -> từ mới, lý do ngắn). Không đổi văn phong hay ý của tác giả. Nếu văn bản đã chuẩn, nói rõ như vậy.';
    case 'translate':
      return b.bilingual
        ? `Dịch văn bản sang ${lang}. Trình bày song ngữ theo từng đoạn: dòng gốc in nghiêng, ngay dưới là bản dịch. Giữ nguyên tên riêng, số liệu và định dạng.`
        : `Dịch văn bản sang ${lang}, tự nhiên như người bản ngữ, giữ nguyên tên riêng, số liệu và định dạng. Chỉ trả về bản dịch.`;
    case 'summarize':
      return 'Tóm tắt nội dung bằng tiếng Việt theo cấu trúc: "### Tóm tắt" (3 câu), "### Ý chính" (3-6 gạch đầu dòng), "### Việc cần làm" (nếu có, nếu không thì bỏ mục). Chỉ dựa vào nội dung cung cấp, không bịa.';
    case 'email':
      return `Soạn một email hoàn chỉnh theo giọng ${tone} từ ý chính người dùng ghi. Gồm dòng "Tiêu đề:", lời chào, nội dung ngắn gọn rõ ràng, lời kết, chữ ký để trống "[Tên của bạn]". Dùng ngôn ngữ của ý chính. Không bịa thông tin cụ thể (ngày, số tiền) nếu người dùng chưa nêu; dùng [chỗ trống] để họ tự điền.`;
    case 'titles':
      return 'Đề xuất 10 tiêu đề hấp dẫn cho nội dung này, chia 3 nhóm: ngắn gọn, gợi tò mò, rõ lợi ích. Mỗi dòng một tiêu đề, đánh số. Không giải thích dài.';
    case 'names':
      return 'Dựa trên mô tả của người dùng, đề xuất 12 ý tưởng tên (sản phẩm, dự án, thương hiệu hoặc kênh) chia 3 nhóm: ngắn dễ nhớ, mô tả rõ, sáng tạo/chơi chữ. Mỗi tên kèm 1 câu giải thích ý nghĩa. Với mỗi nhóm thêm 1 slogan gợi ý. Không khẳng định tên đã/chưa có người dùng; nhắc người dùng tự kiểm tra trùng lặp và tên miền. Dùng ngôn ngữ của mô tả.';
    case 'social':
      return `Viết 3 phiên bản bài đăng mạng xã hội theo giọng ${tone} từ ý người dùng: (1) ngắn dưới 280 ký tự, (2) vừa cho Facebook/LinkedIn, (3) kiểu kể chuyện. Mỗi bản thêm 3-5 hashtag phù hợp. Không bịa số liệu hay sự kiện. Dùng ngôn ngữ của ý gốc.`;
    case 'checklist':
      return 'Biến văn bản thành checklist hành động: nhóm theo giai đoạn hoặc chủ đề với tiêu đề "###", mỗi việc một dòng dạng "- [ ] ..." bắt đầu bằng động từ, ghi rõ người/hạn nếu văn bản có nhắc. Cuối cùng thêm mục "### Còn thiếu thông tin" liệt kê điều chưa rõ. Chỉ dựa vào nội dung cung cấp, không bịa.';
    case 'explain':
      return 'Giải thích nội dung này thật dễ hiểu như đang nói với người mới bắt đầu: dùng ví dụ đời thường, tránh thuật ngữ hoặc giải thích ngay khi dùng. Kết thúc bằng 1 câu hỏi tự kiểm tra. Tiếng Việt.';
  }
}

export const POST = handler(async (req) => {
  const u = await requireVerifiedUser();
  await rateLimit(`wtool:${u.id}`, 40, 3600);
  const b = await parseBody(req, body, 50_000);
  if (!u.isAdmin) {
    await applyResetIfDue(u);
    const t = await loadFreshUserTokens(u.id);
    if (!t || t.token_balance <= 0) throw new ApiError(402, 'Bạn đã hết token');
  }
  let text = b.text;
  // Tóm tắt: cho phép dán đường link, server đọc nội dung trang
  if (b.action === 'summarize' && /^https?:\/\/\S+$/i.test(text)) {
    const page = await readPage(text, 9000).catch(() => '');
    if (!page.trim()) throw new ApiError(422, 'Không đọc được trang này, hãy dán nội dung vào.');
    text = page;
  }
  const models = orderModels(await listAvailableModels(), null, false);
  if (!models.length) throw new ApiError(503, 'Chưa có model nào khả dụng');
  const maxTokens = b.action === 'proofread' || b.action === 'expand' || b.action === 'translate' ? 3000 : 1800;
  const sys = system(b);
  const r = await completeWithFallback(
    models,
    [
      { role: 'system', content: sys },
      { role: 'user', content: text },
    ],
    { maxTokens, temperature: 0.5, signal: req.signal },
  );
  const out = r.text.trim();
  if (!out) throw new ApiError(502, 'AI không trả lời, hãy thử lại');
  try {
    await chargeTokens(u, ((r.usage.input || estimateTokens(sys + text)) + (r.usage.output || estimateTokens(out))) * (r.model?.multiplier ?? 1), { reason: 'chat', model: r.model?.id });
  } catch {
    /* không chặn kết quả */
  }
  return json({ text: out });
});
