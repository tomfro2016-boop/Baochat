// Thư viện mẫu prompt dựng sẵn. {{tên}} sẽ được hỏi lại người dùng trước khi chèn vào ô chat.
export type LibPrompt = { cat: string; title: string; text: string };

export const PROMPT_LIB: LibPrompt[] = [
  { cat: 'Viết', title: 'Email chuyên nghiệp', text: 'Viết email gửi {{người nhận}} về {{nội dung chính}}. Giọng {{trang trọng/thân thiện}}, ngắn gọn dưới 150 từ, có tiêu đề và lời kêu gọi hành động rõ ràng.' },
  { cat: 'Viết', title: 'Bài đăng mạng xã hội', text: 'Viết 3 phiên bản bài đăng {{nền tảng}} về {{chủ đề}} cho đối tượng {{đối tượng}}. Mỗi bản có câu mở đầu thu hút và 3 hashtag.' },
  { cat: 'Viết', title: 'Viết lại cho hay hơn', text: 'Viết lại đoạn sau cho mạch lạc và tự nhiên hơn, giữ nguyên ý:\n\n{{đoạn văn}}' },
  { cat: 'Học', title: 'Giải thích như cho người mới', text: 'Giải thích {{khái niệm}} cho người mới bắt đầu, dùng ví dụ đời thường, rồi cho tôi 3 câu hỏi để tự kiểm tra.' },
  { cat: 'Học', title: 'Lộ trình học', text: 'Lập lộ trình học {{kỹ năng}} trong {{số tuần}} tuần, mỗi ngày khoảng {{số phút}} phút. Chia theo tuần, có bài tập nhỏ cuối mỗi tuần.' },
  { cat: 'Học', title: 'Luyện thi trắc nghiệm', text: 'Ra 10 câu trắc nghiệm về {{chủ đề}} mức độ {{dễ/vừa/khó}}, có đáp án và giải thích ngắn sau cùng.' },
  { cat: 'Công việc', title: 'Tóm tắt cuộc họp', text: 'Từ ghi chú cuộc họp dưới đây, hãy tóm tắt quyết định, việc cần làm (ai, hạn chót) và vấn đề còn bỏ ngỏ:\n\n{{ghi chú}}' },
  { cat: 'Công việc', title: 'Phản biện ý tưởng', text: 'Đóng vai người phản biện khó tính, chỉ ra 5 điểm yếu của ý tưởng này và gợi ý cách khắc phục: {{ý tưởng}}' },
  { cat: 'Công việc', title: 'Chuẩn bị phỏng vấn', text: 'Tôi sắp phỏng vấn vị trí {{vị trí}} tại {{công ty}}. Hãy hỏi tôi lần lượt từng câu như nhà tuyển dụng, chờ tôi trả lời rồi mới nhận xét và hỏi câu tiếp.' },
  { cat: 'Code', title: 'Review code', text: 'Review đoạn code {{ngôn ngữ}} sau: tìm lỗi, vấn đề hiệu năng, bảo mật và đề xuất cách viết gọn hơn.\n\n{{code}}' },
  { cat: 'Code', title: 'Giải thích lỗi', text: 'Tôi gặp lỗi sau khi {{làm gì}}. Hãy giải thích nguyên nhân dễ hiểu và cách sửa từng bước:\n\n{{thông báo lỗi}}' },
  { cat: 'Đời sống', title: 'Thực đơn tuần', text: 'Lập thực đơn 7 ngày cho {{số người}} người, ngân sách khoảng {{ngân sách}} mỗi ngày, tránh {{món không ăn}}, kèm danh sách đi chợ.' },
  { cat: 'Đời sống', title: 'Kế hoạch du lịch', text: 'Lập lịch trình {{số ngày}} ngày ở {{địa điểm}} cho {{số người}} người, ngân sách {{ngân sách}}, thích {{sở thích}}. Chia theo buổi và gợi ý cách di chuyển.' },
];

export const VAR_RE = /\{\{([^{}]{1,40})\}\}/g;

export function promptVars(text: string): string[] {
  return Array.from(new Set(Array.from(text.matchAll(VAR_RE)).map((m) => m[1].trim())));
}

export function fillPrompt(text: string, values: Record<string, string>): string {
  return text.replace(VAR_RE, (_all, k: string) => values[k.trim()] ?? '');
}
