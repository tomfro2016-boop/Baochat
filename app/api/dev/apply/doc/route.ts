import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q, q1 } from '@/lib/db';
import { requireVerifiedUser } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';
import { MAX_DOC_BYTES, encryptDoc, kycKey, requiredSides, sniffImage, type DocType } from '@/lib/kyc';

const body = z.object({ side: z.enum(['front', 'back']), data: z.string().min(100).max(4_300_000).regex(/^[A-Za-z0-9+/=]+$/) });

export const POST = handler(async (req) => {
  const u = await requireVerifiedUser();
  const key = kycKey();
  if (!key) throw new ApiError(503, 'Tính năng xác minh chưa được bật trên máy chủ (thiếu KYC_ENC_KEY).');
  await rateLimit(`dev-doc:${u.id}`, 20, 3600);
  const b = await parseBody(req, body, 4_400_000);
  const app = await q1<{ id: string; doc_type: DocType }>(`SELECT id, doc_type FROM dev_applications WHERE user_id = $1 AND status = 'draft'`, [u.id]);
  if (!app) throw new ApiError(409, 'Hãy điền thông tin hồ sơ trước khi tải giấy tờ.');
  if (!requiredSides(app.doc_type).includes(b.side)) throw new ApiError(400, 'Loại giấy tờ này không cần mặt đó.');
  const img = Buffer.from(b.data, 'base64');
  if (img.length > MAX_DOC_BYTES) throw new ApiError(413, 'Ảnh quá lớn (tối đa 3 MB).');
  if (!sniffImage(img)) throw new ApiError(400, 'Chỉ nhận ảnh JPG, PNG hoặc WebP.');
  const enc = encryptDoc(img, `${app.id}:${b.side}`, key);
  await q(
    `INSERT INTO dev_documents (application_id, side, size, enc) VALUES ($1,$2,$3,$4)
     ON CONFLICT (application_id, side) DO UPDATE SET size = EXCLUDED.size, enc = EXCLUDED.enc, created_at = now()`,
    [app.id, b.side, img.length, enc],
  );
  return json({ ok: true });
});

export const DELETE = handler(async (req) => {
  const u = await requireVerifiedUser();
  const side = new URL(req.url).searchParams.get('side');
  if (side !== 'front' && side !== 'back') throw new ApiError(400, 'Tham số không hợp lệ');
  await q(`DELETE FROM dev_documents d USING dev_applications a WHERE d.application_id = a.id AND a.user_id = $1 AND a.status = 'draft' AND d.side = $2`, [u.id, side]);
  return json({ ok: true });
});
