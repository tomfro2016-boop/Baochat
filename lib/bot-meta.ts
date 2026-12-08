// Phân loại và tính cách chatbot con, dùng chung cho máy chủ và giao diện.
export const CATEGORY_IDS = ['LGBT', 'Gay', 'Les', 'Học tập', 'Ngoại ngữ', 'Công việc', 'Lập trình', 'Sáng tạo', 'Giải trí', 'Game', 'Anime', 'Tâm sự', 'Tình cảm', 'Đời sống', 'Nhân vật', 'Khác'] as const;
export const PERSONA_IDS = ['Vui vẻ', 'Nghiêm túc', 'Dịu dàng', 'Hài hước', 'Lạnh lùng', 'Tsundere', 'Năng động', 'Thông thái', 'Bí ẩn', 'Ngọt ngào', 'Cộc cằn', 'Truyền cảm hứng'] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];
export type PersonaId = (typeof PERSONA_IDS)[number];
