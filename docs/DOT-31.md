# Đợt 31: Nhà phát triển, xác minh danh tính, huy hiệu vàng, API key

## Luồng cho người dùng (/developers)
1. Chọn loại: Nhà sản xuất hoặc Doanh nghiệp (doanh nghiệp cần tên và mã số thuế).
2. Điền họ tên, ngày sinh (phải đủ 18 tuổi), mục đích dùng API, chọn giấy tờ (căn cước, bằng lái hoặc hộ chiếu) và tích đồng ý xử lý dữ liệu.
3. Chụp hoặc chọn ảnh giấy tờ (CCCD và bằng lái: 2 mặt; hộ chiếu: trang ảnh). Ảnh được thu nhỏ trên máy trước khi gửi.
4. Gửi hồ sơ, chờ duyệt vài ngày, nhận email kết quả. Có thể rút hồ sơ bất cứ lúc nào (ảnh xoá ngay).
5. Được duyệt: huy hiệu vàng + nhãn "Nhà sản xuất" / "Doanh nghiệp" (hiện ở thanh bên, trang bot...), tạo tối đa 5 khoá API.
   Bị từ chối: nhận lý do qua email, nộp lại hồ sơ mới.

## Luồng cho quản trị viên (/admin/verification, hoặc nút "Duyệt nhà phát triển" ở /admin)
- Danh sách chờ duyệt, thông tin khai, tuổi tính từ ngày sinh khai (cảnh báo nếu dưới 18).
- "Xem mặt trước/sau" giải mã ảnh để đối chiếu; mỗi lượt xem được ghi nhật ký.
- Duyệt hoặc từ chối (từ chối bắt buộc có lý do, có sẵn lý do gợi ý). Ngay khi quyết định, ảnh giấy tờ bị XOÁ khỏi cơ sở dữ liệu.
- Thu hồi huy hiệu của hồ sơ đã duyệt: gỡ huy hiệu, vô hiệu mọi khoá API, gửi email kèm lý do.
- Chỉ tài khoản quản trị thật (đăng nhập Google, nằm trong ADMIN_EMAILS) mới truy cập được.

## Bảo vệ dữ liệu giấy tờ
- Ảnh mã hoá AES-256-GCM (khoá KYC_ENC_KEY chỉ nằm trong biến môi trường), gắn với đúng hồ sơ và mặt giấy tờ nên không chép sang chỗ khác được.
- Không lưu số giấy tờ; chỉ lưu họ tên, ngày sinh, loại giấy tờ, kết quả và thời điểm đồng ý (kèm phiên bản điều khoản).
- Kiểm tra ảnh theo nội dung thật (JPG/PNG/WebP, tối đa 3 MB), giới hạn số lần tải.
- Trình duyệt quản trị nhận ảnh với "no-store", không lưu cache.
- Nếu thiếu KYC_ENC_KEY, tính năng đăng ký tự tắt (không bao giờ lưu ảnh dạng rõ).
- Thay KYC_ENC_KEY sẽ làm các ảnh đang chờ duyệt không đọc được; hãy yêu cầu người nộp tải lại.
- Lưu ý pháp lý: đây là dữ liệu cá nhân nhạy cảm. Tại Việt Nam áp dụng Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân. Bạn nên công bố chính sách quyền riêng tư, và hỏi người am hiểu luật về nghĩa vụ của bên xử lý dữ liệu (thông báo, đánh giá tác động...). Phần mềm này không thay thế tư vấn pháp lý.

## API công khai (tương thích OpenAI)
- Địa chỉ gốc: https://<tên-miền>/api/v1   (đưa vào base_url của thư viện OpenAI)
- POST /api/v1/chat/completions   (hỗ trợ stream: true, stream_options.include_usage)
- GET  /api/v1/models
- Header: Authorization: Bearer bck_live_...   Giới hạn 30 yêu cầu/phút mỗi khoá. Token trừ vào tài khoản chủ khoá. Lỗi theo định dạng OpenAI.

## Biến môi trường mới (Vercel → Settings → Environment Variables)
- KYC_ENC_KEY (BẮT BUỘC để bật đăng ký): 64 ký tự hex ngẫu nhiên. Tạo bằng CMD:
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  Hãy sao lưu khoá này ở nơi an toàn riêng, không đưa lên Git hay chat.
- ADMIN_EMAILS (đã có): email của bạn, dùng cả để nhận thông báo có hồ sơ mới. Tuỳ chọn: ADMIN_NOTIFY_EMAIL để đổi nơi nhận.
- Email báo kết quả dùng cấu hình SMTP sẵn có của dự án.

## Cập nhật cơ sở dữ liệu
npm run db:migrate   (thêm cột users.badge và các bảng dev_applications, dev_documents, dev_access_log, api_keys)

## Kiểm thử
npx tsx scripts/test-kyc.ts (6 nhóm). Đã chạy thử đầu-cuối 45 bước với đăng nhập thật: nộp hồ sơ, mã hoá, duyệt, xoá ảnh, huy hiệu, khoá API, API công khai (stream và không stream), thu hồi.
