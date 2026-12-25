import { z } from 'zod';
import { ApiError, parseBody } from '@/lib/http';
import { authApiKey } from '@/lib/apikeys';
import { rateLimit } from '@/lib/ratelimit';
import { getSettings } from '@/lib/settings';
import { applyResetIfDue, chargeTokens, estimateTokens, loadFreshUserTokens } from '@/lib/tokens';
import { completeWithFallback, listAvailableModels, orderModels, streamWithFallback, type ChatMsg, type ModelRow } from '@/lib/ai/providers';
import { logActivity } from '@/lib/log';
import { v1Error } from '@/lib/v1';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const part = z.object({ type: z.literal('text'), text: z.string().max(40_000) });
const schema = z.object({
  model: z.string().max(80).optional(),
  messages: z.array(z.object({ role: z.enum(['system', 'user', 'assistant']), content: z.union([z.string().max(40_000), z.array(part).max(20)]) })).min(1).max(60),
  max_tokens: z.number().int().min(1).max(4096).optional(),
  temperature: z.number().min(0).max(2).optional(),
  stream: z.boolean().optional(),
  stream_options: z.object({ include_usage: z.boolean().optional() }).optional(),
});
const text = (c: string | { text: string }[]) => (typeof c === 'string' ? c : c.map((p) => p.text).join('\n'));

/** Điểm vào công khai tương thích OpenAI cho nhà phát triển đã được xác minh. Token trừ vào tài khoản chủ khoá. */
export async function POST(req: Request) {
  try {
    const { user, keyId } = await authApiKey(req);
    await rateLimit(`v1:${keyId}`, user.isAdmin ? 120 : 30, 60);
    const b = await parseBody(req, schema, 400_000);
    const total = b.messages.reduce((a, m) => a + text(m.content).length, 0);
    if (total > 200_000) throw new ApiError(413, 'Nội dung quá dài (tối đa khoảng 200.000 ký tự).');
    const msgs: ChatMsg[] = b.messages.map((m) => ({ role: m.role, content: text(m.content) }));

    await applyResetIfDue(user);
    const tk = (await loadFreshUserTokens(user.id))!;
    if (!user.isAdmin && tk.token_balance <= 0) throw new ApiError(402, 'Hết token trong chu kỳ này. Token được cấp lại ở lần reset tiếp theo.', { code: 'insufficient_quota' });

    const s = await getSettings();
    const all = await listAvailableModels();
    if (b.model && !all.some((m) => m.id === b.model)) throw new ApiError(404, `Không có mô hình "${b.model}". Xem danh sách tại GET /api/v1/models.`, { code: 'model_not_found' });
    const models = orderModels(all, b.model ?? s.default_model, false);
    if (!models.length) throw new ApiError(503, 'Hiện chưa có mô hình nào khả dụng.');

    const estIn = estimateTokens(msgs.map((m) => m.content).join('\n'));
    const cap = b.max_tokens ?? 1024;
    const maxTokens = user.isAdmin ? cap : Math.max(16, Math.min(cap, Math.floor(tk.token_balance - estIn)));
    const opts = { maxTokens, temperature: b.temperature ?? 0.7, signal: req.signal, totalMs: 100_000 };
    const id = `chatcmpl-bc-${Math.random().toString(36).slice(2, 12)}`, created = Math.floor(Date.now() / 1000);

    const settle = async (out: string, model: ModelRow, usage?: { input: number; output: number }) => {
      const pin = usage?.input || estIn, pout = usage?.output || estimateTokens(out);
      await chargeTokens(user, (pin + pout) * model.multiplier, { reason: 'chat', model: model.id, ref: 'api' });
      await logActivity(user.id, 'studio_generate', { kind: 'api', model: model.id, tokens: Math.ceil((pin + pout) * model.multiplier) });
      return { prompt_tokens: pin, completion_tokens: pout, total_tokens: pin + pout };
    };

    if (!b.stream) {
      const r = await completeWithFallback(models, msgs, opts);
      const usage = await settle(r.text, r.model, r.usage);
      return Response.json({ id, object: 'chat.completion', created, model: r.model.id, choices: [{ index: 0, message: { role: 'assistant', content: r.text }, finish_reason: 'stop' }], usage });
    }

    const enc = new TextEncoder();
    const stream = new ReadableStream({
      async start(ctrl) {
        const send = (o: unknown) => ctrl.enqueue(enc.encode(`data: ${JSON.stringify(o)}\n\n`));
        const chunk = (delta: object, finish: string | null, model: string) => ({ id, object: 'chat.completion.chunk', created, model, choices: [{ index: 0, delta, finish_reason: finish }] });
        let out = '', model: ModelRow | null = null, usage: { input: number; output: number } | undefined, failed = '';
        try {
          for await (const ev of streamWithFallback(models, msgs, opts)) {
            if (ev.model) { model = ev.model; send(chunk({ role: 'assistant', content: '' }, null, model.id)); }
            if (ev.delta) { out += ev.delta; send(chunk({ content: ev.delta }, null, (model ?? models[0]).id)); }
            if (ev.usage) usage = ev.usage;
          }
        } catch (e) {
          failed = e instanceof Error ? e.message : 'Lỗi không rõ';
          if (!req.signal.aborted) send({ error: { message: failed, type: 'server_error', code: null } });
        }
        const m = model ?? models[0];
        if (out || !failed) {
          const u = await settle(out, m, usage).catch(() => undefined); // dù khách ngắt giữa chừng vẫn tính phần đã sinh
          if (!failed) { send(chunk({}, 'stop', m.id)); if (b.stream_options?.include_usage && u) send({ id, object: 'chat.completion.chunk', created, model: m.id, choices: [], usage: u }); }
        }
        ctrl.enqueue(enc.encode('data: [DONE]\n\n'));
        ctrl.close();
      },
    });
    return new Response(stream, { headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' } });
  } catch (e) { return v1Error(e); }
}
