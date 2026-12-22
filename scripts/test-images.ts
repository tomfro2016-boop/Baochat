import assert from 'node:assert/strict';
import * as I from '@/lib/ai/images';

let n = 0; const ok = async (name: string, fn: () => void | Promise<void>) => { await fn(); n++; console.log('✔', name); };
const resp = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

(async () => {
  await ok('chọn nhà cung cấp theo khoá có sẵn', () => {
    assert.equal(I.pickProvider({}), null);
    assert.equal(I.pickProvider({ OPENAI_API_KEY: 'x' }), 'openai');
    assert.equal(I.pickProvider({ GEMINI_API_KEY: 'g', OPENAI_API_KEY: 'x' }), 'gemini');
    assert.equal(I.pickProvider({ GEMINI_API_KEY: 'g', OPENAI_API_KEY: 'x', IMAGE_PROVIDER: 'openai' }), 'openai');
    assert.equal(I.pickProvider({ GEMINI_API_KEY: 'g', IMAGE_PROVIDER: 'openai' }), 'gemini'); // muốn openai nhưng không có khoá
  });
  await ok('dựng yêu cầu Gemini (khoá ở header, không ở URL)', () => {
    const r = I.buildGemini('gemini-2.5-flash-image', { prompt: 'con mèo', aspect: '16:9', ref: { mime: 'image/png', data: 'AAAA' } }, 'KEY');
    assert.ok(!r.url.includes('KEY')); assert.equal((r.init.headers as any)['x-goog-api-key'], 'KEY');
    const b = JSON.parse(r.init.body as string);
    assert.equal(b.generationConfig.imageConfig.aspectRatio, '16:9'); assert.equal(b.contents[0].parts.length, 2); assert.equal(b.contents[0].parts[1].inlineData.data, 'AAAA');
  });
  await ok('đọc phản hồi Gemini: thành công, bị chặn, không có ảnh', () => {
    assert.deepEqual(I.parseGemini({ candidates: [{ content: { parts: [{ text: 'ok' }, { inlineData: { mimeType: 'image/jpeg', data: 'QQ==' } }] } }] }), { mime: 'image/jpeg', data: 'QQ==' });
    assert.throws(() => I.parseGemini({ promptFeedback: { blockReason: 'SAFETY' } }), (e: any) => e.status === 422);
    assert.throws(() => I.parseGemini({ candidates: [{ finishReason: 'IMAGE_SAFETY' }] }), (e: any) => e.status === 422);
    assert.throws(() => I.parseGemini({ candidates: [{ content: { parts: [{ text: 'Xin lỗi' }] } }] }), /Xin lỗi/);
  });
  await ok('dựng và đọc OpenAI', () => {
    const r = I.buildOpenAI('gpt-image-1', { prompt: 'p', aspect: '9:16' }, 'K');
    assert.equal(JSON.parse(r.init.body as string).size, '1024x1536'); assert.equal((r.init.headers as any).authorization, 'Bearer K');
    assert.deepEqual(I.parseOpenAI({ data: [{ b64_json: 'QQ==' }] }), { mime: 'image/png', data: 'QQ==' });
    assert.throws(() => I.parseOpenAI({ error: { code: 'content_policy_violation', message: 'x' } }), (e: any) => e.status === 422);
    assert.throws(() => I.parseOpenAI({ data: [] }));
  });
  await ok('generateImage nối đủ: Gemini thành công', async () => {
    let seen = '';
    const f = (async (u: string) => { seen = u; return resp({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: 'QUJD' } }] } }] }); }) as any;
    const r = await I.generateImage({ prompt: 'x', aspect: '1:1' }, { env: { GEMINI_API_KEY: 'k' }, fetchImpl: f });
    assert.equal(r.data, 'QUJD'); assert.equal(r.provider, 'gemini'); assert.ok(seen.includes('gemini-2.5-flash-image'));
  });
  await ok('generateImage: lỗi 429, thiếu khoá, ảnh mẫu với OpenAI', async () => {
    const f429 = (async () => resp({ error: { message: 'Quota exceeded' } }, 429)) as any;
    await assert.rejects(I.generateImage({ prompt: 'x', aspect: '1:1' }, { env: { GEMINI_API_KEY: 'k' }, fetchImpl: f429 }), (e: any) => e.status === 429);
    await assert.rejects(I.generateImage({ prompt: 'x', aspect: '1:1' }, { env: {} }), (e: any) => e.status === 503);
    await assert.rejects(I.generateImage({ prompt: 'x', aspect: '1:1', ref: { mime: 'image/png', data: 'A' } }, { env: { OPENAI_API_KEY: 'k' } }), (e: any) => e.status === 400);
    const fNet = (async () => { throw new Error('net'); }) as any;
    await assert.rejects(I.generateImage({ prompt: 'x', aspect: '1:1' }, { env: { OPENAI_API_KEY: 'k' }, fetchImpl: fNet }), (e: any) => e.status === 504);
  });
  await ok('đổi địa chỉ dịch vụ bằng biến môi trường (proxy / thử nghiệm)', async () => {
    let seen = '';
    const f = (async (u: string) => { seen = u; return resp({ data: [{ b64_json: 'QQ==' }] }); }) as any;
    await I.generateImage({ prompt: 'x', aspect: '1:1' }, { env: { OPENAI_API_KEY: 'k', OPENAI_BASE_URL: 'http://localhost:9/' }, fetchImpl: f });
    assert.equal(seen, 'http://localhost:9/v1/images/generations');
  });
  console.log(`\n${n} nhóm kiểm thử đạt`);
})();
