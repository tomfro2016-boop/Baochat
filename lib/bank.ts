import { timingSafeEqual } from 'node:crypto';
import { randomToken, secureRandomInt, sha256 } from './crypto';

// Bảng chữ cái bỏ các ký tự dễ nhầm (0/O, 1/I) để mã đọc và gõ trong nội dung chuyển khoản không sai.
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function randomCode(len: number, prefix = ''): string {
  let s = '';
  for (let i = 0; i < len; i++) s += ALPHA[secureRandomInt(0, ALPHA.length - 1)];
  return prefix + s;
}

/** Mã quỹ nằm trong nội dung chuyển khoản, ví dụ BCQK7M2P. */
export const FUND_CODE_RE = /BCQ[A-HJ-NP-Z2-9]{5}/;

/** Sinh bộ bí mật cho một liên kết: URL webhook + API key. Chỉ lưu bản băm. */
export function newLinkSecrets() {
  const urlToken = randomToken(24);
  const apiKey = 'bck_' + randomToken(24);
  return { urlToken, apiKey, tokenHash: sha256(urlToken), keyHash: sha256(apiKey) };
}

export function safeEq(a: string, b: string): boolean {
  const A = Buffer.from(a);
  const B = Buffer.from(b);
  return A.length === B.length && timingSafeEqual(A, B);
}

/** SePay gửi 'YYYY-MM-DD HH:mm:ss' theo giờ Việt Nam. */
export function parseSepayDate(s?: string | null): Date {
  if (s) {
    const d = new Date(s.trim().replace(' ', 'T') + '+07:00');
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

export const vnDay = (d: Date) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10);

export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

export const FUND_KINDS = ['saving', 'shared', 'emergency', 'invest', 'other'] as const;
