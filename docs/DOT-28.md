# Đợt 28: Tiền bạc nâng cấp toàn diện + nâng cấp Hộp đồ nghề

## Tiền bạc (tab mới trong Hộp đồ nghề → Tiền bạc)
Tổng quan: ghi nhanh bằng một câu, thẻ thu/chi/còn lại so tháng trước, hạn mức tiêu hôm nay, dự báo cuối tháng,
cảnh báo ngân sách (80% / 100%), biểu đồ vòng theo danh mục, biểu đồ cột 6 tháng, tài sản ròng và xu hướng.
Giao dịch+: tìm và lọc nâng cao, chọn nhiều để đổi danh mục / gắn thẻ / gán ví / xoá hàng loạt, thẻ (tag),
ảnh hoá đơn (lưu trên máy), xuất CSV kết quả lọc.
Ví: nhiều ví, chuyển tiền giữa ví, ví ngoại tệ (tỷ giá nhập tay).
Kế hoạch: nhắc hạn (trong app + thông báo trình duyệt), tự phát hiện khoản định kỳ, theo dõi đăng ký dịch vụ,
kế hoạch góp tiết kiệm (cần góp bao nhiêu/tháng, khi nào đủ), máy tính trả nợ (tuyết lăn và lãi cao trước).
Chia tiền nhóm: ai trả, chia cho ai, ai chuyển ai bao nhiêu (ít lần chuyển nhất).
Báo cáo: tháng / quý / năm, so kỳ trước, xuất CSV, xuất báo cáo HTML (in ra PDF), chép tóm tắt để hỏi AI.
Ngân hàng: liên kết SePay (webhook), nhập sao kê CSV mọi ngân hàng, dán tin nhắn biến động số dư, quy tắc tự phân loại.
Quỹ: nhiều loại quỹ, mời bằng mã, góp chung, chủ quỹ xác nhận, tự ghi nhận khoản chuyển có mã quỹ.
Riêng tư: khoá PIN và ẩn số dư.

## Nâng cấp khác
Hộp đồ nghề: ô tìm kiếm công cụ, ghim yêu thích (ngôi sao), mục "Dùng gần đây", liên kết thẳng tới từng công cụ (#money...).
Command Palette (Ctrl/⌘ + K): gõ "chi 45k cafe" hoặc "thu 8tr lương" để ghi nhanh; nhảy thẳng tới Tiền bạc, Tập trung, Kế hoạch.

## Kiểm thử
`npx tsx scripts/test-fin.ts` chạy 13 nhóm kiểm thử cho lõi tính toán (lib/fin.ts).
