import { ApiError, handler } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { isUuid } from '@/lib/bank';
import { decryptDoc, kycKey, sniffImage } from '@/lib/kyc';

export const dynamic = 'force-dynamic';

// Giải mã và trả ảnh giấy tờ cho quản trị viên. Mỗi lượt xem đều được ghi nhật ký; chỉ xem được khi hồ sơ còn chờ duyệt.
export const GET = handler(async (_req, ctx) => {
  const admin = await requireAdmin();
  const { id, side } = await ctx.params;
  if (!isUuid(id) || (side !== 'front' && side !== 'back')) throw new ApiError(404, 'Không tìm thấy');
  const key = kycKey();
  if (!key) throw new ApiError(503, 'Thiếu KYC_ENC_KEY');
  const row = await q1<{ enc: Buffer; status: string }>(
    `SELECT d.enc, a.status FROM dev_documents d JOIN dev_applications a ON a.id = d.application_id WHERE d.application_id = $1 AND d.side = $2`, [id, side]);
  if (!row || row.status !== 'pending') throw new ApiError(404, 'Ảnh không còn (đã xoá sau khi có quyết định) hoặc hồ sơ chưa nộp.');
  let img: Buffer;
  try { img = decryptDoc(row.enc, `${id}:${side}`, key); } catch { throw new ApiError(500, 'Không giải mã được ảnh (khoá không khớp hoặc dữ liệu bị sửa).'); }
  await q('INSERT INTO dev_access_log (application_id, admin_id, action) VALUES ($1,$2,$3)', [id, admin.id, `view:${side}`]);
  return new Response(new Uint8Array(img), {
    headers: {
      'content-type': sniffImage(img) || 'application/octet-stream',
      'cache-control': 'no-store, private',
      'content-disposition': 'inline',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; sandbox",
    },
  });
});
