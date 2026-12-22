# Đợt 30: Tạo ảnh bằng AI và Tác vụ AI theo lịch

## Tạo ảnh bằng AI  (/images, hoặc tab Ảnh trong trình Thiết kế)
- Mô tả bằng lời, chọn tỉ lệ (1:1, 16:9, 9:16, 4:3, 3:4) và phong cách; có thể thêm ảnh mẫu (khi dùng Gemini).
- Ảnh lưu trong trình duyệt của bạn (IndexedDB), tải về được, dùng lại mô tả, hoặc "Đưa vào Thiết kế" thành một thiết kế mới.
- Trong trình Thiết kế: tab Ảnh có ô "Tạo ảnh bằng AI", ảnh được thêm thẳng vào trang.
- Mỗi ảnh trừ IMAGE_COST_TOKENS token (mặc định 1500), chỉ trừ khi tạo thành công. Giới hạn 5 ảnh/phút và 25 ảnh/ngày mỗi người (quản trị viên cao hơn).

### Biến môi trường (Vercel → Settings → Environment Variables)
- GEMINI_API_KEY  (đã có sẵn cho giọng nói) hoặc OPENAI_API_KEY: dùng cái nào có, ưu tiên Gemini.
- IMAGE_PROVIDER = gemini | openai   (tuỳ chọn, khi có cả hai khoá)
- GEMINI_IMAGE_MODEL  (mặc định gemini-2.5-flash-image)   OPENAI_IMAGE_MODEL (mặc định gpt-image-1)
- IMAGE_COST_TOKENS   (mặc định 1500)
Tên mô hình ảnh của nhà cung cấp có thể đổi theo thời gian; nếu báo lỗi mô hình, hãy đặt GEMINI_IMAGE_MODEL theo tên hiện hành.

## Tác vụ AI theo lịch  (/tasks)
- Tạo tác vụ: mỗi ngày / tuần / tháng / một lần, giờ Việt Nam; tuỳ chọn tìm web trước khi trả lời; tuỳ chọn gửi kết quả qua email.
- 4 gợi ý nhanh (tin công nghệ mỗi sáng, kế hoạch tuần, một điều hay mỗi ngày, ôn tập cuối tuần).
- "Chạy thử ngay" luôn dùng được; xem kết quả từng lần (Markdown), tạm dừng, xoá. Tối đa 10 tác vụ/người.
- Mỗi lần chạy trừ token như một lượt chat; hết token thì bỏ qua lần đó.

### Cài bộ hẹn giờ để tác vụ tự chạy (bắt buộc nếu muốn chạy tự động)
1. Đặt biến CRON_SECRET (một chuỗi ngẫu nhiên dài) trên Vercel.
2. File vercel.json trong gói đăng ký Vercel Cron gọi /api/cron/tasks mỗi ngày lúc 00:00 UTC (= 07:00 giờ VN). Gói Hobby chỉ cho phép tối đa 1 lần/ngày, nên tác vụ đặt giờ khác sẽ chạy trễ đến 07:00 hôm sau.
3. Muốn đúng giờ hơn: dùng dịch vụ cron miễn phí (ví dụ cron-job.org) gọi mỗi 15 phút
   GET https://<tên-miền>/api/cron/tasks   với header   x-cron-secret: <CRON_SECRET>

## Cập nhật cơ sở dữ liệu
`npm run db:migrate` (thêm 2 bảng ai_tasks, ai_task_runs; có cả bảng ngân hàng/quỹ của Đợt 28 nếu chưa chạy).

## Kiểm thử
npx tsx scripts/test-images.ts (7), scripts/test-tasks.ts (6), scripts/test-design.ts (15), scripts/test-fin.ts (13).
