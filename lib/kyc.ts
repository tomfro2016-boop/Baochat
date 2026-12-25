// Xác minh danh tính nhà phát triển: mã hoá ảnh giấy tờ, kiểm tra ảnh, tính tuổi. Thuần hàm để kiểm thử.
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export const CONSENT_VERSION = '2026-12-v1';
export const MIN_AGE = 18;
export const MAX_DOC_BYTES = 3 * 1024 * 1024;
export { DOC_LABEL, requiredSides, type DocType, type Side } from './kycShared';

/** KYC_ENC_KEY: 64 ký tự hex hoặc base64 của đúng 32 byte. Không có khoá hợp lệ thì tính năng bị tắt (không bao giờ lưu rõ). */
export function kycKey(env: Record<string, string | undefined> = process.env): Buffer | null {
  const v = (env.KYC_ENC_KEY || '').trim();
  if (!v) return null;
  const b = /^[0-9a-fA-F]{64}$/.test(v) ? Buffer.from(v, 'hex') : Buffer.from(v, 'base64');
  return b.length === 32 ? b : null;
}
/** aad gắn bản mã với hồ sơ và mặt giấy tờ: chép sang hồ sơ khác sẽ không giải mã được. */
export function encryptDoc(plain: Buffer, aad: string, key: Buffer): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv);
  c.setAAD(Buffer.from(aad));
  const ct = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]);
}
export function decryptDoc(blob: Buffer, aad: string, key: Buffer): Buffer {
  if (blob.length < 29) throw new Error('Dữ liệu mã hoá không hợp lệ');
  const d = createDecipheriv('aes-256-gcm', key, blob.subarray(0, 12));
  d.setAAD(Buffer.from(aad));
  d.setAuthTag(blob.subarray(12, 28));
  return Buffer.concat([d.update(blob.subarray(28)), d.final()]);
}

export function sniffImage(b: Buffer): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.length > 12 && b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
}

export { ageOn } from './age';
