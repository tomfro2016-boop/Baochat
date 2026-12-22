import { q, q1 } from './db';
import { getSettings } from './settings';
import { applyResetIfDue, loadFreshUserTokens, chargeTokens, estimateTokens } from './tokens';
import { listAvailableModels, orderModels, completeWithFallback } from './ai/providers';
import { webSearch } from './search';
import { sendMail } from './mail';
import { env } from './env';
import { logActivity } from './log';

export type TaskRow = { id: string; user_id: string; title: string; prompt: string; freq: string; at_time: string; weekday: number | null; month_day: number | null; once_at: string | null; use_search: boolean; notify_email: boolean; model_id: string | null; active: boolean };
export type RunResult = { id: string; status: 'ok' | 'error' | 'skipped'; output?: string; error?: string; tokens: number };

const vnDate = () => new Date(Date.now() + 7 * 3600e3).toLocaleDateString('vi-VN', { timeZone: 'UTC', weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);

/** Chạy một tác vụ ngay: gọi AI, trừ token, lưu kết quả, gửi email nếu được bật. Không ném lỗi ra ngoài, luôn ghi lại một lần chạy. */
export async function executeTask(task: TaskRow, trigger: 'schedule' | 'manual', signal?: AbortSignal): Promise<RunResult> {
  const startedAt = new Date();
  const record = async (status: RunResult['status'], output: string | null, error: string | null, tokens: number): Promise<RunResult> => {
    const r = await q1<{ id: string }>(
      `INSERT INTO ai_task_runs (task_id, user_id, started_at, finished_at, status, trigger, output, error, tokens)
       VALUES ($1,$2,$3,now(),$4,$5,$6,$7,$8) RETURNING id`,
      [task.id, task.user_id, startedAt, status, trigger, output, error, tokens],
    );
    await q('UPDATE ai_tasks SET last_run_at = now(), last_status = $2 WHERE id = $1', [task.id, status]);
    return { id: r!.id, status, output: output ?? undefined, error: error ?? undefined, tokens };
  };

  try {
    const u = await q1<{ id: string; email: string; role: string; status: string; email_verified: boolean }>('SELECT id, email, role, status, email_verified FROM users WHERE id = $1', [task.user_id]);
    if (!u || u.status !== 'active') return record('skipped', null, 'Tài khoản không hoạt động.', 0);
    const user = { id: u.id, isAdmin: u.role === 'admin' };
    await applyResetIfDue(user);
    const tk = (await loadFreshUserTokens(u.id))!;
    if (!user.isAdmin && tk.token_balance <= 0) return record('skipped', null, 'Hết token, tác vụ chưa chạy được. Sẽ thử lại ở lần hẹn tới.', 0);

    const s = await getSettings();
    const models = orderModels(await listAvailableModels(), task.model_id || s.default_model, false);
    if (!models.length) return record('error', null, 'Chưa có AI provider nào được cấu hình.', 0);

    let context = '';
    if (task.use_search) {
      try {
        const rs = await webSearch(task.prompt.slice(0, 200), 6);
        if (rs.length) context = '\n\nKết quả tìm kiếm web mới nhất (trích dẫn nguồn bằng liên kết khi dùng):\n' + rs.map((r, i) => `[${i + 1}] ${r.title}: ${r.snippet} (${r.url})`).join('\n');
      } catch { /* không có kết quả tìm kiếm thì vẫn chạy bằng kiến thức sẵn có */ }
    }
    const msgs = [
      { role: 'system' as const, content: `Bạn đang thực hiện một tác vụ định kỳ do người dùng đặt lịch (tên tác vụ: "${task.title}"). Hôm nay là ${vnDate()} (giờ Việt Nam). Hãy làm đúng yêu cầu, trả lời bằng tiếng Việt (trừ khi yêu cầu khác), rõ ràng, gọn, định dạng Markdown. Không hỏi lại người dùng vì đây là lần chạy tự động.` },
      { role: 'user' as const, content: task.prompt + context },
    ];
    const estIn = estimateTokens(msgs.map((m) => m.content).join('\n'));
    const maxOut = user.isAdmin ? 3000 : Math.max(400, Math.min(3000, Math.floor(tk.token_balance - estIn)));
    const { text, usage, model } = await completeWithFallback(models, msgs, { maxTokens: maxOut, temperature: 0.5, signal, totalMs: 80_000 });
    const total = ((usage.input || estIn) + (usage.output || estimateTokens(text))) * model.multiplier;
    await chargeTokens(user, total, { reason: 'studio', model: model.id, ref: 'task' });
    await logActivity(u.id, 'studio_generate', { kind: 'task', model: model.id, tokens: Math.ceil(total) });
    const out = await record('ok', text.trim() || '(AI không trả về nội dung)', null, Math.ceil(total));

    if (task.notify_email && u.email_verified) {
      const link = `${env.appUrl}/tasks`;
      await sendMail(u.email, `[Baochat] ${task.title}`, `<div style="font-family:system-ui,sans-serif;max-width:640px"><h2 style="margin:0 0 8px">${esc(task.title)}</h2><div style="white-space:pre-wrap;line-height:1.6">${esc(text.trim())}</div><p style="margin-top:20px;color:#736A5E;font-size:13px">Kết quả của tác vụ định kỳ. Xem và quản lý tại <a href="${link}">${link}</a></p></div>`, `${task.title}\n\n${text.trim()}\n\nXem tại ${link}`).catch(() => false);
    }
    return out;
  } catch (e) {
    return record('error', null, (e instanceof Error ? e.message : 'Lỗi không rõ').slice(0, 300), 0);
  }
}
