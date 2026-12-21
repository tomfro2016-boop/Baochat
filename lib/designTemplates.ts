// Mẫu thiết kế do Baochat tự dựng (không sao chép từ dịch vụ nào). Mọi chữ có thể sửa, mọi hình có thể đổi màu.
import { mkShape as S, mkText as T, newDesign, solid, type Design, type Fill } from './design';

export type Tpl = { id: string; vi: string; en: string; cat: 'social' | 'video' | 'print' | 'brand'; w: number; h: number; make: () => Design };
const grad = (from: string, to: string, angle = 135): Fill => ({ type: 'gradient', from, to, angle });
const CLEAR = 'rgba(0,0,0,0)';

function tpl(id: string, vi: string, en: string, cat: Tpl['cat'], w: number, h: number, build: (d: Design) => void): Tpl {
  return { id, vi, en, cat, w, h, make: () => { const d = newDesign(vi, w, h); build(d); return d; } };
}

export const TEMPLATES: Tpl[] = [
  tpl('quote', 'Trích dẫn ấm áp', 'Warm quote', 'social', 1080, 1080, (d) => {
    d.bg = grad('#F6E7D8', '#EBC9A8', 135);
    d.layers = [
      S('ellipse', { name: 'Vòng trang trí', x: -80, y: -80, w: 340, h: 340, fill: solid('#C2562E'), opacity: 0.9 }),
      T('“', { name: 'Dấu trích', x: 90, y: 120, w: 200, h: 220, size: 220, font: 'serif', color: '#C2562E', lh: 1 }),
      T('Mỗi ngày là một trang giấy trắng, hãy viết lên đó điều bạn tự hào.', { name: 'Câu trích', x: 90, y: 360, w: 900, h: 390, size: 68, font: 'serif', weight: 500, color: '#3A2A1E', lh: 1.25 }),
      S('rect', { name: 'Gạch chân', x: 90, y: 800, w: 120, h: 6, fill: solid('#C2562E') }),
      T('— Tên của bạn', { name: 'Tác giả', x: 90, y: 830, w: 700, size: 36, color: '#3A2A1E' }),
      T('@tên.tài.khoản', { name: 'Tài khoản', x: 90, y: 970, w: 600, size: 28, weight: 500, color: '#7A6A5A' }),
    ];
  }),
  tpl('sale', 'Khuyến mãi lớn', 'Big sale', 'social', 1080, 1080, (d) => {
    d.bg = solid('#14110F');
    d.layers = [
      S('rect', { name: 'Dải màu', x: -110, y: 380, w: 1300, h: 260, rot: -8, fill: grad('#E0A030', '#C2562E', 90) }),
      T('SALE', { name: 'Chữ lớn', x: 80, y: 60, w: 920, h: 300, size: 290, font: 'Impact', weight: 400, color: '#FFFFFF', align: 'center', lh: 1 }),
      T('GIẢM TỚI 50%', { name: 'Mức giảm', x: 40, y: 450, w: 1000, h: 121, size: 110, weight: 800, color: '#FFFFFF', align: 'center', rot: -8, lh: 1.1 }),
      T('Chỉ trong 3 ngày · Từ 20/12', { name: 'Thời gian', x: 90, y: 700, w: 900, size: 44, weight: 500, color: '#E8E0D4', align: 'center' }),
      S('rect', { name: 'Nút', x: 340, y: 820, w: 400, h: 110, radius: 55, fill: solid('#FFFFFF') }),
      T('MUA NGAY', { name: 'Chữ nút', x: 340, y: 847, w: 400, h: 56, size: 46, weight: 800, color: '#14110F', align: 'center', lh: 1.2 }),
      T('www.ten-cua-hang.vn', { name: 'Website', x: 90, y: 980, w: 900, size: 32, color: '#A89B8A', align: 'center' }),
    ];
  }),
  tpl('announce', 'Thông báo gọn', 'Clean announcement', 'social', 1080, 1080, (d) => {
    d.bg = solid('#F9F6F0');
    d.layers = [
      S('rect', { name: 'Khối bên', x: 0, y: 0, w: 300, h: 1080, fill: solid('#C2562E') }),
      S('ellipse', { name: 'Vòng', x: -120, y: 760, w: 420, h: 420, fill: solid('#E0A030'), opacity: 0.85 }),
      T('THÔNG BÁO', { name: 'Nhãn', x: 380, y: 160, w: 640, size: 30, weight: 700, color: '#C2562E', ls: 6 }),
      T('Khai trương cửa hàng mới', { name: 'Tiêu đề', x: 380, y: 230, w: 620, h: 330, size: 96, font: 'serif', color: '#26211B', lh: 1.12 }),
      T('Chào đón bạn tới không gian mới với nhiều ưu đãi trong tuần đầu tiên.', { name: 'Nội dung', x: 380, y: 620, w: 620, h: 160, size: 36, weight: 400, color: '#5A5048', lh: 1.45 }),
      S('rect', { name: 'Nút', x: 380, y: 860, w: 360, h: 90, radius: 12, fill: solid('#26211B') }),
      T('Tìm hiểu thêm →', { name: 'Chữ nút', x: 380, y: 883, w: 360, h: 44, size: 34, color: '#FFFFFF', align: 'center', lh: 1.2 }),
    ];
  }),
  tpl('story-event', 'Story sự kiện', 'Event story', 'social', 1080, 1920, (d) => {
    d.bg = grad('#0F172A', '#1D4ED8', 160);
    d.layers = [
      S('ellipse', { name: 'Ánh sáng', x: 540, y: -200, w: 800, h: 800, fill: solid('#60A5FA'), opacity: 0.25 }),
      T('ĐÊM NHẠC\nMÙA ĐÔNG', { name: 'Tiêu đề', x: 60, y: 360, w: 960, h: 400, size: 190, font: 'Impact', weight: 400, color: '#FFFFFF', align: 'center', lh: 1.05 }),
      S('rect', { name: 'Khung ngày', x: 140, y: 900, w: 800, h: 200, radius: 40, fill: solid('#FFFFFF'), opacity: 0.14 }),
      T('20.12.2026', { name: 'Ngày', x: 140, y: 940, w: 800, h: 120, size: 100, weight: 700, color: '#FFFFFF', align: 'center', lh: 1.2 }),
      T('19:30 · Nhà hát Thành phố', { name: 'Địa điểm', x: 90, y: 1180, w: 900, size: 48, weight: 500, color: '#BFDBFE', align: 'center' }),
      T('Vé có tại quầy và trực tuyến', { name: 'Ghi chú', x: 90, y: 1280, w: 900, size: 40, weight: 400, color: '#E2E8F0', align: 'center' }),
      S('rect', { name: 'Nút', x: 290, y: 1560, w: 500, h: 140, radius: 70, fill: solid('#FBBF24') }),
      T('ĐẶT VÉ NGAY', { name: 'Chữ nút', x: 290, y: 1605, w: 500, h: 62, size: 52, weight: 800, color: '#0F172A', align: 'center', lh: 1.2 }),
    ];
  }),
  tpl('story-promo', 'Story ưu đãi', 'Promo story', 'social', 1080, 1920, (d) => {
    d.bg = solid('#FFF4E6');
    d.layers = [
      T('Ưu đãi cuối tuần', { name: 'Tiêu đề', x: 60, y: 140, w: 960, h: 250, size: 120, font: 'serif', color: '#7C2D12', align: 'center', lh: 1.1 }),
      S('ellipse', { name: 'Vòng lớn', x: 140, y: 460, w: 800, h: 800, fill: grad('#FDBA74', '#F97316', 135) }),
      T('🛍️', { name: 'Biểu tượng', x: 140, y: 680, w: 800, h: 400, size: 340, align: 'center', lh: 1.1 }),
      S('ellipse', { name: 'Nhãn giá', x: 700, y: 380, w: 300, h: 300, fill: solid('#DC2626') }),
      T('-30%', { name: 'Giảm giá', x: 700, y: 485, w: 300, h: 100, size: 100, weight: 800, color: '#FFFFFF', align: 'center', lh: 1 }),
      T('Miễn phí vận chuyển toàn quốc', { name: 'Ghi chú', x: 90, y: 1360, w: 900, size: 48, weight: 500, color: '#7C2D12', align: 'center' }),
      S('rect', { name: 'Nút', x: 290, y: 1500, w: 500, h: 140, radius: 70, fill: solid('#7C2D12') }),
      T('Mua ngay', { name: 'Chữ nút', x: 290, y: 1544, w: 500, h: 62, size: 56, color: '#FFFFFF', align: 'center', lh: 1.1 }),
    ];
  }),
  tpl('yt-thumb', 'Thumbnail nổi bật', 'Bold thumbnail', 'video', 1280, 720, (d) => {
    d.bg = grad('#111827', '#312E81', 120);
    d.layers = [
      S('ellipse', { name: 'Vòng hồng', x: 840, y: 90, w: 420, h: 420, fill: solid('#F472B6'), opacity: 0.9 }),
      S('star', { name: 'Sao', x: 1000, y: 400, w: 300, h: 300, rot: 12, fill: solid('#FDE047') }),
      S('rect', { name: 'Nhãn', x: 70, y: 60, w: 260, h: 60, radius: 14, fill: solid('#EF4444') }),
      T('MỚI NHẤT', { name: 'Chữ nhãn', x: 70, y: 70, w: 260, h: 42, size: 34, weight: 800, color: '#FFFFFF', align: 'center', lh: 1.2 }),
      T('BÍ QUYẾT\nHỌC NHANH', { name: 'Tiêu đề', x: 70, y: 150, w: 820, h: 380, size: 190, font: 'Impact', weight: 400, color: '#FDE047', lh: 1, shadow: { color: '#000000', blur: 0, x: 0, y: 8 } }),
      T('🚀', { name: 'Biểu tượng', x: 840, y: 180, w: 420, h: 280, size: 240, align: 'center', lh: 1.1 }),
      T('Xem hết video để biết thêm', { name: 'Phụ đề', x: 70, y: 580, w: 800, size: 50, weight: 500, color: '#FFFFFF' }),
    ];
  }),
  tpl('fb-cover', 'Ảnh bìa Facebook', 'Facebook cover', 'social', 1640, 624, (d) => {
    d.bg = grad('#0EA5E9', '#6366F1', 100);
    d.layers = [
      S('ellipse', { name: 'Vòng 1', x: 1200, y: -200, w: 700, h: 700, fill: solid('#FFFFFF'), opacity: 0.12 }),
      S('ellipse', { name: 'Vòng 2', x: -150, y: 300, w: 500, h: 500, fill: solid('#FFFFFF'), opacity: 0.1 }),
      T('Cùng nhau làm điều tuyệt vời', { name: 'Tiêu đề', x: 120, y: 170, w: 1100, h: 221, size: 96, weight: 700, color: '#FFFFFF', lh: 1.15 }),
      T('Kết nối · Chia sẻ · Phát triển', { name: 'Phụ đề', x: 120, y: 430, w: 1000, size: 44, weight: 500, color: '#E0F2FE' }),
    ];
  }),
  tpl('poster-event', 'Poster sự kiện A4', 'Event poster A4', 'print', 1240, 1754, (d) => {
    d.bg = solid('#FFFBF2');
    d.layers = [
      S('rect', { name: 'Dải đầu', x: 0, y: 0, w: 1240, h: 520, fill: grad('#C2562E', '#E0A030', 120) }),
      S('ellipse', { name: 'Vòng', x: 900, y: -200, w: 600, h: 600, fill: solid('#FFFFFF'), opacity: 0.15 }),
      T('HỘI CHỢ', { name: 'Nhãn', x: 100, y: 120, w: 1040, h: 60, size: 44, weight: 700, color: '#FFFFFF', ls: 10 }),
      T('MÙA XUÂN\nĐOÀN VIÊN', { name: 'Tiêu đề', x: 100, y: 200, w: 1040, h: 340, size: 170, font: 'serif', color: '#FFFFFF', lh: 1 }),
      T('📅  28 - 30 Tháng 1, 2027', { name: 'Ngày', x: 120, y: 640, w: 1000, h: 80, size: 56, color: '#26211B', lh: 1.2 }),
      T('📍  Công viên Thống Nhất, Hà Nội', { name: 'Địa điểm', x: 120, y: 740, w: 1000, h: 80, size: 56, color: '#26211B', lh: 1.2 }),
      T('🕘  08:00 - 21:00 mỗi ngày', { name: 'Giờ', x: 120, y: 840, w: 1000, h: 80, size: 56, color: '#26211B', lh: 1.2 }),
      S('rect', { name: 'Đường kẻ', x: 120, y: 960, w: 1000, h: 4, fill: solid('#E8DCCB') }),
      T('Hơn 100 gian hàng ẩm thực, quà tặng và các tiết mục văn nghệ đặc sắc dành cho cả gia đình.', { name: 'Mô tả', x: 120, y: 1010, w: 1000, h: 240, size: 40, weight: 400, color: '#5A5048', lh: 1.5 }),
      S('rect', { name: 'Chân trang', x: 0, y: 1554, w: 1240, h: 200, fill: solid('#26211B') }),
      T('Vào cửa miễn phí', { name: 'Ghi chú', x: 0, y: 1600, w: 1240, h: 80, size: 64, weight: 700, color: '#E0A030', align: 'center', lh: 1.2 }),
      T('www.ten-su-kien.vn', { name: 'Website', x: 0, y: 1680, w: 1240, size: 36, weight: 400, color: '#D8CFC2', align: 'center' }),
    ];
  }),
  tpl('logo', 'Logo chữ lồng', 'Monogram logo', 'brand', 1000, 1000, (d) => {
    d.bg = solid('#F9F6F0');
    d.layers = [
      S('ellipse', { name: 'Vòng ngoài', x: 150, y: 150, w: 700, h: 700, fill: solid('#26211B') }),
      S('ellipse', { name: 'Viền vàng', x: 190, y: 190, w: 620, h: 620, fill: solid(CLEAR), stroke: '#E0A030', sw: 8 }),
      T('BC', { name: 'Chữ lồng', x: 150, y: 350, w: 700, h: 300, size: 300, font: 'serif', color: '#E0A030', align: 'center', lh: 1 }),
      T('BRAND NAME', { name: 'Tên thương hiệu', x: 0, y: 885, w: 1000, h: 70, size: 56, weight: 700, color: '#26211B', align: 'center', ls: 14, lh: 1.2 }),
    ];
  }),
  tpl('bizcard', 'Danh thiếp', 'Business card', 'print', 1050, 600, (d) => {
    d.bg = solid('#FFFFFF');
    d.layers = [
      S('ellipse', { name: 'Vòng 1', x: 800, y: -120, w: 420, h: 420, fill: solid('#F4E2CF') }),
      S('ellipse', { name: 'Vòng 2', x: 900, y: 380, w: 360, h: 360, fill: solid('#E0A030'), opacity: 0.35 }),
      S('rect', { name: 'Sọc', x: 0, y: 0, w: 40, h: 600, fill: solid('#C2562E') }),
      T('Nguyễn Văn A', { name: 'Họ tên', x: 110, y: 110, w: 800, h: 90, size: 72, font: 'serif', color: '#26211B', lh: 1.2 }),
      T('Giám đốc sáng tạo', { name: 'Chức danh', x: 110, y: 215, w: 800, h: 50, size: 34, weight: 500, color: '#C2562E', ls: 3 }),
      S('rect', { name: 'Đường kẻ', x: 110, y: 290, w: 120, h: 5, fill: solid('#E0A030') }),
      T('📞 0900 000 000', { name: 'Điện thoại', x: 110, y: 335, w: 700, size: 30, weight: 400, color: '#5A5048' }),
      T('✉️ ten@congty.vn', { name: 'Email', x: 110, y: 390, w: 700, size: 30, weight: 400, color: '#5A5048' }),
      T('📍 123 Đường ABC, Quận 1, TP.HCM', { name: 'Địa chỉ', x: 110, y: 445, w: 760, size: 30, weight: 400, color: '#5A5048' }),
      T('BRAND', { name: 'Thương hiệu', x: 700, y: 520, w: 300, h: 50, size: 40, weight: 700, color: '#26211B', ls: 12, align: 'right', lh: 1.2 }),
    ];
  }),
  tpl('birthday', 'Thiệp sinh nhật', 'Birthday invite', 'social', 1080, 1350, (d) => {
    d.bg = grad('#FDF2F8', '#FBCFE8', 160);
    d.layers = [
      S('star', { name: 'Sao 1', x: 80, y: 90, w: 120, h: 120, rot: 15, fill: solid('#FBBF24') }),
      S('star', { name: 'Sao 2', x: 880, y: 140, w: 90, h: 90, rot: -10, fill: solid('#F472B6') }),
      S('ellipse', { name: 'Bóng 1', x: 900, y: 480, w: 120, h: 120, fill: solid('#A78BFA'), opacity: 0.8 }),
      S('ellipse', { name: 'Bóng 2', x: 60, y: 560, w: 90, h: 90, fill: solid('#34D399'), opacity: 0.8 }),
      T('🎂', { name: 'Bánh', x: 140, y: 230, w: 800, h: 380, size: 340, align: 'center', lh: 1.1 }),
      T('Chúc mừng sinh nhật!', { name: 'Tiêu đề', x: 60, y: 650, w: 960, h: 242, size: 110, font: 'serif', color: '#9D174D', align: 'center', lh: 1.1 }),
      T('Bé Bi - 7 tuổi', { name: 'Tên', x: 60, y: 930, w: 960, h: 80, size: 64, weight: 600, color: '#BE185D', align: 'center' }),
      S('rect', { name: 'Khung thông tin', x: 120, y: 1070, w: 840, h: 170, radius: 40, fill: solid('#FFFFFF'), opacity: 0.75 }),
      T('Thứ Bảy, 20/12 · 17:00\nNhà hàng Hoa Sen, 12 Lê Lợi', { name: 'Thông tin', x: 120, y: 1100, w: 840, h: 108, size: 40, weight: 500, color: '#831843', align: 'center', lh: 1.35 }),
    ];
  }),
  tpl('thanks', 'Thiệp cảm ơn', 'Thank-you card', 'print', 1480, 1050, (d) => {
    d.bg = solid('#F6EFE6');
    d.layers = [
      S('rect', { name: 'Khung viền', x: 50, y: 50, w: 1380, h: 950, radius: 30, fill: solid(CLEAR), stroke: '#C2562E', sw: 6 }),
      T('💌', { name: 'Biểu tượng', x: 0, y: 130, w: 1480, h: 230, size: 200, align: 'center', lh: 1.15 }),
      T('Cảm ơn bạn!', { name: 'Tiêu đề', x: 0, y: 360, w: 1480, h: 180, size: 160, font: 'serif', color: '#26211B', align: 'center', lh: 1.1 }),
      T('Sự đồng hành của bạn là động lực lớn nhất để chúng tôi\nluôn hoàn thiện và phát triển mỗi ngày.', { name: 'Nội dung', x: 240, y: 600, w: 1000, h: 156, size: 52, weight: 400, color: '#5A5048', align: 'center', lh: 1.5 }),
      T('Thân mến, Đội ngũ Baochat', { name: 'Chữ ký', x: 0, y: 880, w: 1480, h: 70, size: 48, font: 'serif', italic: true, weight: 500, color: '#C2562E', align: 'center', lh: 1.2 }),
    ];
  }),
];
export const tplById = (id: string) => TEMPLATES.find((t) => t.id === id);
