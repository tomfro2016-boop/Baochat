# Đợt 29: Trình thiết kế (kiểu Canva, viết riêng)

Đường dẫn: **/design** (mục "Thiết kế" ở thanh bên, hoặc gõ "Thiết kế" trong Ctrl/⌘+K).

## Có gì
- Khổ giấy dựng sẵn: Instagram (vuông, dọc), Story/Reels, Facebook (bài, ảnh bìa), YouTube thumbnail, poster A4, logo, danh thiếp, banner, hoặc kích thước tuỳ chỉnh (64–6000 px).
- 12 mẫu tự thiết kế (trích dẫn, khuyến mãi, thông báo, story sự kiện, story ưu đãi, thumbnail, ảnh bìa, poster sự kiện, logo, danh thiếp, thiệp sinh nhật, thiệp cảm ơn).
- Kéo thả: chọn, chọn nhiều (Shift hoặc quét khung), di chuyển có đường gióng tự bắt dính, đổi cỡ 8 hướng, xoay (Shift để xoay theo 15°), sửa chữ ngay trên thiết kế (bấm đúp hoặc Enter).
- Phần tử: hình chữ nhật, bo góc, tròn, tam giác, sao, đường kẻ, 24 biểu tượng cảm xúc, ảnh tải lên (kéo thả hoặc dán Ctrl+V).
- Chữ: 12 phông, đậm / nghiêng / IN HOA, căn lề, giãn dòng, giãn chữ, màu, đổ bóng; 6 cặp phông gợi ý.
- Thuộc tính: vị trí, kích thước, xoay, độ mờ, màu tô / chuyển màu, viền, bo góc, lật ảnh, thay ảnh, căn chỉnh (theo trang hoặc theo nhóm), chia đều, thứ tự lớp, khoá, ẩn.
- Nền: màu trơn hoặc chuyển màu. Đổi khổ giấy có tự co giãn nội dung.
- Bộ thương hiệu: bảng màu, phông tiêu đề và nội dung, logo (dùng chung cho mọi thiết kế).
- AI dựng bố cục từ mô tả (trừ token như Studio).
- Hoàn tác / làm lại (Ctrl+Z, Ctrl+Shift+Z), sao chép / dán / nhân đôi (Ctrl+C, V, D), phím mũi tên dịch chuyển, Delete.
- Xuất: PNG, PNG nét gấp đôi, PNG nền trong suốt, JPG, PDF, và tệp .json để sao lưu hoặc chuyển máy (có nút Nhập ở trang danh sách).
- Tự lưu trên máy (IndexedDB), có ảnh thu nhỏ và nhân đôi / xoá thiết kế.

## Lưu ý
- Thiết kế lưu trong trình duyệt của bạn, không lên máy chủ. Xoá dữ liệu trình duyệt thì mất, hãy dùng Xuất → Lưu bản thiết kế (.json) để sao lưu.
- Phông hệ thống (Impact, Georgia...) phụ thuộc thiết bị; "Baochat Sans / Serif / Mono" luôn có.
- Không cần chạy db:migrate cho đợt này.

## Kiểm thử
`npx tsx scripts/test-design.ts` (15 nhóm), `npx tsx scripts/test-fin.ts` (13 nhóm).
