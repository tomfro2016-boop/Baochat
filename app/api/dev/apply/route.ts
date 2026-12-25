import { z } from 'zod';
import { handler, json, parseBody, ApiError } from '@/lib/http';
import { q1, tx } from '@/lib/db';
import { requireVerifiedUser } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';
import { CONSENT_VERSION, MIN_AGE, ageOn, kycKey } from '@/lib/kyc';

const body = z.object({
  kind: z.enum(['maker', 'business']),
  fullName: z.string().trim().min(2).max(80),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  orgName: z.string().trim().max(120).optional(),
  taxCode: z.string().trim().max(20).regex(/^[0-9-]*$/, 'Mã số thuế chỉ gồm chữ số').optional(),
  website: z.string().trim().max(200).url().optional().or(z.literal('')),
  purpose: z.string().trim().min(20, 'Hãy mô tả mục đích dùng API (ít nhất 20 ký tự)').max(1000),
  docType: z.enum(['cccd', 'driver_license', 'passport']),
  consent: z.literal(true, { errorMap: () => ({ message: 'Bạn cần đồng ý với điều khoản xử lý dữ liệu để tiếp tục' }) }),
});

// Tạo hoặc cập nhật bản nháp hồ sơ. Giấy tờ được tải lên riêng ở /api/dev/apply/doc.
export const POST = handler(async (req) => {
  const u = await requireVerifiedUser();
  if (!kycKey()) throw new ApiError(503, 'Tính năng xác minh chưa được bật trên máy chủ (thiếu KYC_ENC_KEY).');
  await rateLimit(`dev-apply:${u.id}`, 15, 3600);
  const b = await parseBody(req, body, 10_000);
  if (u.badge) throw new ApiError(409, 'Tài khoản của bạn đã được xác minh.');
  const age = ageOn(b.birthDate);
  if (!Number.isFinite(age) || age > 110) throw new ApiError(400, 'Ngày sinh không hợp lệ.');
  if (age < MIN_AGE) throw new ApiError(400, `Chỉ nhận hồ sơ của người từ đủ ${MIN_AGE} tuổi.`);
  if (b.kind === 'business' && (!b.orgName || !b.taxCode)) throw new ApiError(400, 'Tài khoản doanh nghiệp cần tên doanh nghiệp và mã số thuế.');

  const open = await q1<{ id: string; status: string; doc_type: string }>(`SELECT id, status, doc_type FROM dev_applications WHERE user_id = $1 AND status IN ('draft','pending')`, [u.id]);
  if (open?.status === 'pending') throw new ApiError(409, 'Hồ sơ đang chờ duyệt. Hãy huỷ hồ sơ nếu muốn sửa.');
  const vals = [b.kind, b.fullName, b.birthDate, b.orgName || null, b.taxCode || null, b.website || null, b.purpose, b.docType, CONSENT_VERSION];
  if (open) {
    await tx(async (c) => {
      if (open.doc_type !== b.docType) await c.query('DELETE FROM dev_documents WHERE application_id = $1', [open.id]); // đổi loại giấy tờ thì phải nộp lại ảnh
      await c.query(
        `UPDATE dev_applications SET kind=$2, full_name=$3, birth_date=$4, org_name=$5, tax_code=$6, website=$7, purpose=$8, doc_type=$9, consent_ver=$10, consent_at=now() WHERE id=$1`,
        [open.id, ...vals],
      );
    });
    return json({ id: open.id });
  }
  const r = await q1<{ id: string }>(
    `INSERT INTO dev_applications (user_id, kind, full_name, birth_date, org_name, tax_code, website, purpose, doc_type, consent_ver, consent_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10, now()) RETURNING id`,
    [u.id, ...vals],
  );
  return json({ id: r!.id });
});
