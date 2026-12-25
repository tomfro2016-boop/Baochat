import { ZodError } from 'zod';
import { ApiError } from './http';

/** API công khai dùng định dạng lỗi giống OpenAI để các thư viện có sẵn đọc được. */
export function v1Error(e: unknown): Response {
  if (e instanceof ApiError) {
    const type = e.status === 401 ? 'authentication_error' : e.status === 429 ? 'rate_limit_error' : e.status === 402 ? 'insufficient_quota' : e.status >= 500 ? 'server_error' : 'invalid_request_error';
    return Response.json({ error: { message: e.message, type, code: (e as { extra?: { code?: string } }).extra?.code ?? null } }, { status: e.status });
  }
  if (e instanceof ZodError) return Response.json({ error: { message: 'Dữ liệu gửi lên không hợp lệ: ' + e.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).slice(0, 4).join('; '), type: 'invalid_request_error', code: null } }, { status: 400 });
  console.error('[v1]', e);
  return Response.json({ error: { message: 'Lỗi máy chủ', type: 'server_error', code: null } }, { status: 500 });
}
