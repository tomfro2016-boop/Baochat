// Tạo ảnh bằng AI. Hỗ trợ Gemini (GEMINI_API_KEY) và OpenAI (OPENAI_API_KEY).
// Phần dựng yêu cầu và đọc phản hồi là hàm thuần để kiểm thử; hàm generateImage chỉ nối chúng với fetch.

export type Aspect = '1:1' | '16:9' | '9:16' | '4:3' | '3:4';
export const ASPECTS: Aspect[] = ['1:1', '16:9', '9:16', '4:3', '3:4'];
export type ImgReq = { prompt: string; aspect: Aspect; ref?: { mime: string; data: string } };
export type ImgOut = { mime: string; data: string; provider: 'gemini' | 'openai'; model: string };
type Env = Record<string, string | undefined>;

export class ImageError extends Error {
  constructor(message: string, public status = 502) { super(message); }
}

export function pickProvider(env: Env): 'gemini' | 'openai' | null {
  const want = (env.IMAGE_PROVIDER || '').toLowerCase();
  if (want === 'gemini' && env.GEMINI_API_KEY) return 'gemini';
  if (want === 'openai' && env.OPENAI_API_KEY) return 'openai';
  if (env.GEMINI_API_KEY) return 'gemini';
  if (env.OPENAI_API_KEY) return 'openai';
  return null;
}
export const geminiModel = (env: Env) => env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image';
export const openaiModel = (env: Env) => env.OPENAI_IMAGE_MODEL || 'gpt-image-1';

const SIZE: Record<Aspect, string> = { '1:1': '1024x1024', '16:9': '1536x1024', '4:3': '1536x1024', '9:16': '1024x1536', '3:4': '1024x1536' };
const ASPECT_WORDS: Record<Aspect, string> = { '1:1': 'vuông 1:1', '16:9': 'ngang 16:9', '9:16': 'dọc 9:16', '4:3': 'ngang 4:3', '3:4': 'dọc 3:4' };

export function buildGemini(model: string, req: ImgReq, key: string, base = 'https://generativelanguage.googleapis.com') {
  const parts: unknown[] = [{ text: `${req.prompt}\n\n(Tỉ lệ khung hình: ${ASPECT_WORDS[req.aspect]}. Không thêm chữ hay logo nếu không được yêu cầu.)` }];
  if (req.ref) parts.push({ inlineData: { mimeType: req.ref.mime, data: req.ref.data } });
  return {
    url: `${base.replace(/\/+$/, '')}/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    init: {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: req.aspect } } }),
    },
  };
}
export function parseGemini(j: any): { mime: string; data: string } {
  const block = j?.promptFeedback?.blockReason;
  if (block) throw new ImageError('Mô tả này bị bộ lọc an toàn của AI từ chối. Hãy thử diễn đạt khác.', 422);
  const cand = j?.candidates?.[0];
  for (const p of cand?.content?.parts ?? []) {
    const d = p.inlineData ?? p.inline_data;
    if (d?.data) return { mime: d.mimeType ?? d.mime_type ?? 'image/png', data: d.data };
  }
  const why = String(cand?.finishReason || '');
  if (/SAFETY|PROHIBITED|BLOCK|RECITATION/i.test(why)) throw new ImageError('Mô tả này bị bộ lọc an toàn của AI từ chối. Hãy thử diễn đạt khác.', 422);
  const note = (cand?.content?.parts ?? []).map((p: any) => p.text).filter(Boolean).join(' ').slice(0, 200);
  throw new ImageError(note ? `AI không trả về ảnh: ${note}` : 'AI không trả về ảnh. Hãy thử lại hoặc đổi mô tả.', 502);
}

export function buildOpenAI(model: string, req: ImgReq, key: string, base = 'https://api.openai.com') {
  return {
    url: `${base.replace(/\/+$/, '')}/v1/images/generations`,
    init: {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, prompt: req.prompt, size: SIZE[req.aspect], n: 1 }),
    },
  };
}
export function parseOpenAI(j: any): { mime: string; data: string } {
  const e = j?.error;
  if (e) {
    if (/content_policy|safety|moderation/i.test(`${e.code} ${e.type} ${e.message}`)) throw new ImageError('Mô tả này bị bộ lọc an toàn của AI từ chối. Hãy thử diễn đạt khác.', 422);
    throw new ImageError(`Dịch vụ ảnh báo lỗi: ${String(e.message || e.code || 'không rõ').slice(0, 160)}`, 502);
  }
  const d = j?.data?.[0]?.b64_json;
  if (!d) throw new ImageError('AI không trả về ảnh. Hãy thử lại hoặc đổi mô tả.', 502);
  return { mime: 'image/png', data: d };
}

export async function generateImage(req: ImgReq, o: { env?: Env; fetchImpl?: typeof fetch; signal?: AbortSignal } = {}): Promise<ImgOut> {
  const env = o.env ?? (process.env as Env);
  const f = o.fetchImpl ?? fetch;
  const provider = pickProvider(env);
  if (!provider) throw new ImageError('Chưa cấu hình dịch vụ tạo ảnh (cần GEMINI_API_KEY hoặc OPENAI_API_KEY).', 503);
  if (req.ref && provider === 'openai') throw new ImageError('Ảnh mẫu chỉ dùng được khi dịch vụ ảnh là Gemini.', 400);
  const model = provider === 'gemini' ? geminiModel(env) : openaiModel(env);
  const { url, init } = provider === 'gemini' ? buildGemini(model, req, env.GEMINI_API_KEY!, env.GEMINI_BASE_URL || undefined) : buildOpenAI(model, req, env.OPENAI_API_KEY!, env.OPENAI_BASE_URL || undefined);
  const signal = o.signal ? AbortSignal.any([o.signal, AbortSignal.timeout(100_000)]) : AbortSignal.timeout(100_000);
  let res: Response;
  try { res = await f(url, { ...init, signal }); } catch (e: any) { throw new ImageError(e?.name === 'TimeoutError' ? 'Dịch vụ ảnh phản hồi quá lâu, hãy thử lại.' : 'Không kết nối được dịch vụ ảnh.', 504); }
  let j: any = null;
  try { j = await res.json(); } catch { /* không phải JSON */ }
  if (!res.ok && !j?.error && !j?.promptFeedback) throw new ImageError(`Dịch vụ ảnh trả lỗi ${res.status}.`, 502);
  if (!res.ok && provider === 'gemini') {
    const m = String(j?.error?.message || '');
    if (res.status === 429 || /quota|rate/i.test(m)) throw new ImageError('Dịch vụ ảnh đang quá tải hoặc hết hạn mức, hãy thử lại sau.', 429);
    throw new ImageError(`Dịch vụ ảnh báo lỗi: ${m.slice(0, 160) || res.status}`, 502);
  }
  const out = provider === 'gemini' ? parseGemini(j) : parseOpenAI(j);
  return { ...out, provider, model };
}
