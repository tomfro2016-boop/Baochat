'use client';

import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, ChevronDown, ChevronUp, Pause, Play, Plus, Trash2, Zap } from 'lucide-react';
import { useApp } from '@/components/Providers';
import Markdown from '@/components/Markdown';
import { api } from '@/lib/client/api';
import { describeSchedule, type Freq } from '@/lib/tasks';

type Task = { id: string; title: string; prompt: string; freq: Freq; at_time: string; weekday: number | null; month_day: number | null; once_at: string | null; use_search: boolean; notify_email: boolean; active: boolean; next_run_at: string | null; last_run_at: string | null; last_status: string | null; unseen: number };
type Run = { id: string; started_at: string; status: 'ok' | 'error' | 'skipped'; trigger: 'schedule' | 'manual'; output: string | null; error: string | null; tokens: number };

const WD = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
const PRESETS: { vi: string; en: string; title: string; prompt: string; freq: Freq; time: string; weekday?: number; search?: boolean }[] = [
  { vi: 'Tin công nghệ mỗi sáng', en: 'Morning tech news', title: 'Tin công nghệ mỗi sáng', prompt: 'Tóm tắt 5 tin công nghệ và AI nổi bật nhất hôm nay, mỗi tin 2 câu, kèm nguồn.', freq: 'daily', time: '07:00', search: true },
  { vi: 'Kế hoạch tuần', en: 'Weekly plan', title: 'Kế hoạch tuần mới', prompt: 'Gợi ý khung kế hoạch cho tuần mới gồm 3 ưu tiên chính, lịch học tập, thể dục và nghỉ ngơi cân bằng. Trình bày dạng bảng theo thứ trong tuần.', freq: 'weekly', time: '20:00', weekday: 0 },
  { vi: 'Câu chuyện truyền cảm hứng', en: 'Daily inspiration', title: 'Một điều hay mỗi ngày', prompt: 'Viết một đoạn ngắn (khoảng 80 từ) truyền cảm hứng cho người đi làm, mới mẻ và không sáo rỗng, kèm một việc nhỏ có thể làm ngay hôm nay.', freq: 'daily', time: '06:30' },
  { vi: 'Ôn bài (hằng tuần)', en: 'Weekly review', title: 'Ôn tập cuối tuần', prompt: 'Đặt cho tôi 5 câu hỏi ôn tập kiến thức tổng hợp (tiếng Anh, toán tư duy, kiến thức chung) kèm đáp án ẩn ở cuối.', freq: 'weekly', time: '09:00', weekday: 6 },
];

const fmtVN = (iso: string | null) => (iso ? new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', year: 'numeric' }) : '—');

export default function TasksView() {
  const { tr } = useApp();
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [open, setOpen] = useState('');
  const [runs, setRuns] = useState<Record<string, Run[]>>({});
  const [running, setRunning] = useState('');
  const [askDel, setAskDel] = useState('');
  const [form, setForm] = useState(false);
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [freq, setFreq] = useState<Freq>('daily');
  const [time, setTime] = useState('07:00');
  const [weekday, setWeekday] = useState(1);
  const [monthDay, setMonthDay] = useState(1);
  const [onceAt, setOnceAt] = useState('');
  const [search, setSearch] = useState(false);
  const [email, setEmail] = useState(false);

  const load = useCallback(async () => { try { setTasks((await api<{ items: Task[] }>('/api/tasks')).items); } catch (e: any) { setTasks([]); setErr(e?.message || ''); } }, []);
  useEffect(() => { load(); }, [load]);
  const loadRuns = async (id: string) => { try { setRuns((r) => ({ ...r, [id]: [] })); const d = await api<{ items: Run[] }>(`/api/tasks/${id}/runs`); setRuns((r) => ({ ...r, [id]: d.items })); load(); } catch (e: any) { setErr(e?.message || ''); } };
  const toggleOpen = (id: string) => { if (open === id) setOpen(''); else { setOpen(id); loadRuns(id); } };

  const preset = (p: (typeof PRESETS)[number]) => { setForm(true); setTitle(p.title); setPrompt(p.prompt); setFreq(p.freq); setTime(p.time); setWeekday(p.weekday ?? 1); setSearch(!!p.search); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const create = async () => {
    setErr(''); setMsg('');
    try {
      await api('/api/tasks', { body: { title, prompt, freq, time, weekday: freq === 'weekly' ? weekday : null, monthDay: freq === 'monthly' ? monthDay : null, onceAt: freq === 'once' && onceAt ? new Date(`${onceAt}:00+07:00`).toISOString() : null, useSearch: search, notifyEmail: email } });
      setForm(false); setTitle(''); setPrompt(''); setMsg(tr('Đã tạo tác vụ.', 'Task created.')); load();
    } catch (e: any) { setErr(e?.message || tr('Không tạo được tác vụ', 'Could not create')); }
  };
  const runNow = async (id: string) => {
    setErr(''); setMsg(''); setRunning(id);
    try {
      const r = await api<{ run: { status: string; error?: string } }>(`/api/tasks/${id}/run`, { body: {} });
      if (r.run.status !== 'ok') setErr(r.run.error || tr('Tác vụ chạy chưa thành công.', 'The run did not succeed.'));
      setOpen(id); await loadRuns(id);
    } catch (e: any) { setErr(e?.message || ''); } finally { setRunning(''); }
  };
  const toggle = async (t: Task) => { try { await api(`/api/tasks/${t.id}`, { method: 'PATCH', body: { active: !t.active } }); load(); } catch (e: any) { setErr(e?.message || ''); } };
  const del = async (id: string) => { try { await api(`/api/tasks/${id}`, { method: 'DELETE' }); setAskDel(''); load(); } catch (e: any) { setErr(e?.message || ''); } };

  const statusChip = (s: string | null) => s === 'ok' ? <span className="chip text-emerald-600">{tr('Thành công', 'OK')}</span> : s === 'error' ? <span className="chip text-red-600">{tr('Lỗi', 'Error')}</span> : s === 'skipped' ? <span className="chip">{tr('Bỏ qua', 'Skipped')}</span> : null;

  return (
    <div className="mx-auto max-w-4xl space-y-7 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-serif text-3xl font-semibold">{tr('Tác vụ theo lịch', 'Scheduled tasks')}</h1>
          <p className="mt-1 text-sm text-muted">{tr('Đặt AI tự làm việc theo giờ: tóm tắt tin mỗi sáng, lên kế hoạch tuần, ôn bài... Kết quả lưu tại đây và có thể gửi qua email. Mỗi lần chạy trừ token như một lượt chat.', 'Let AI work on a schedule: morning summaries, weekly plans, study quizzes. Results are saved here and can be emailed. Each run uses tokens like a chat.')}</p>
        </div>
        <button className="btn btn-primary" onClick={() => setForm(!form)}><Plus size={15} /> {tr('Tạo tác vụ', 'New task')}</button>
      </header>
      {err && <p className="rounded-lg border border-line px-3 py-2 text-sm text-red-600">{err}</p>}
      {msg && <p className="rounded-lg border border-line px-3 py-2 text-sm">{msg}</p>}

      {form && (
        <section className="space-y-3 rounded-2xl border border-line p-4">
          <input className="input" placeholder={tr('Tên tác vụ', 'Name')} value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} />
          <textarea className="input min-h-[110px]" placeholder={tr('AI cần làm gì mỗi lần chạy? Ví dụ: Tóm tắt 5 tin công nghệ nổi bật hôm nay…', 'What should AI do each run?')} value={prompt} maxLength={2000} onChange={(e) => setPrompt(e.target.value)} />
          <div className="grid gap-2 sm:grid-cols-4">
            <select className="input" value={freq} onChange={(e) => setFreq(e.target.value as Freq)}><option value="daily">{tr('Mỗi ngày', 'Daily')}</option><option value="weekly">{tr('Mỗi tuần', 'Weekly')}</option><option value="monthly">{tr('Mỗi tháng', 'Monthly')}</option><option value="once">{tr('Một lần', 'Once')}</option></select>
            {freq !== 'once' && <input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="time" />}
            {freq === 'weekly' && <select className="input" value={weekday} onChange={(e) => setWeekday(Number(e.target.value))}>{WD.map((w, i) => <option key={i} value={i}>{w}</option>)}</select>}
            {freq === 'monthly' && <input className="input" type="number" min={1} max={31} value={monthDay} onChange={(e) => setMonthDay(Number(e.target.value))} aria-label="day" />}
            {freq === 'once' && <input className="input sm:col-span-2" type="datetime-local" value={onceAt} onChange={(e) => setOnceAt(e.target.value)} aria-label="when" />}
          </div>
          <p className="text-xs text-muted">{tr('Giờ tính theo giờ Việt Nam (UTC+7).', 'Times are Vietnam time (UTC+7).')}</p>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={search} onChange={(e) => setSearch(e.target.checked)} />{tr('Tìm trên web trước khi trả lời', 'Search the web first')}</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} />{tr('Gửi kết quả qua email', 'Email the result')}</label>
          </div>
          <div className="flex gap-2"><button className="btn btn-primary" onClick={create} disabled={!title.trim() || prompt.trim().length < 5}>{tr('Lưu tác vụ', 'Save task')}</button><button className="btn" onClick={() => setForm(false)}>{tr('Huỷ', 'Cancel')}</button></div>
        </section>
      )}

      <section>
        <h2 className="mono-label mb-2.5">{tr('Gợi ý nhanh', 'Quick starts')}</h2>
        <div className="flex flex-wrap gap-2">{PRESETS.map((p) => <button key={p.vi} className="chip" onClick={() => preset(p)}><Zap size={12} className="mr-1 inline" />{tr(p.vi, p.en)}</button>)}</div>
      </section>

      <section className="space-y-3">
        {tasks && !tasks.length && <p className="text-sm text-muted">{tr('Chưa có tác vụ nào.', 'No tasks yet.')}</p>}
        {tasks?.map((t) => (
          <article key={t.id} className="rounded-2xl border border-line">
            <div className="flex flex-wrap items-center gap-2 p-3.5">
              <CalendarClock size={17} className="text-primary" />
              <h3 className="font-medium">{t.title}</h3>
              {!t.active && <span className="chip">{tr('Tạm dừng', 'Paused')}</span>}
              {statusChip(t.last_status)}
              {t.unseen > 0 && <span className="chip !bg-primary !text-on-primary">{t.unseen} {tr('kết quả mới', 'new')}</span>}
              <span className="ml-auto text-xs text-muted">{describeSchedule({ freq: t.freq, time: t.at_time, weekday: t.weekday, monthDay: t.month_day, onceAt: t.once_at })}</span>
            </div>
            <p className="line-clamp-2 px-3.5 text-sm text-muted">{t.prompt}</p>
            <div className="flex flex-wrap items-center gap-2 p-3.5 text-xs text-muted">
              <span>{tr('Lần chạy tới', 'Next run')}: {t.active ? fmtVN(t.next_run_at) : '—'}</span><span>·</span><span>{tr('Gần nhất', 'Last')}: {fmtVN(t.last_run_at)}</span>
              <span className="ml-auto flex flex-wrap gap-1.5">
                <button className="btn !h-8 text-xs" onClick={() => runNow(t.id)} disabled={running === t.id}><Zap size={13} /> {running === t.id ? tr('Đang chạy…', 'Running…') : tr('Chạy thử ngay', 'Run now')}</button>
                <button className="btn !h-8 text-xs" onClick={() => toggle(t)}>{t.active ? <Pause size={13} /> : <Play size={13} />} {t.active ? tr('Tạm dừng', 'Pause') : tr('Tiếp tục', 'Resume')}</button>
                <button className="btn !h-8 text-xs" onClick={() => toggleOpen(t.id)}>{open === t.id ? <ChevronUp size={13} /> : <ChevronDown size={13} />} {tr('Kết quả', 'Results')}</button>
                {askDel === t.id ? <><button className="btn btn-danger !h-8 text-xs" onClick={() => del(t.id)}>{tr('Xoá luôn', 'Delete')}</button><button className="btn !h-8 text-xs" onClick={() => setAskDel('')}>{tr('Huỷ', 'Cancel')}</button></> : <button className="btn !h-8 !px-2" onClick={() => setAskDel(t.id)} aria-label="delete"><Trash2 size={13} /></button>}
              </span>
            </div>
            {open === t.id && (
              <div className="space-y-3 border-t border-line p-3.5">
                {runs[t.id] && !runs[t.id].length && <p className="text-sm text-muted">{tr('Chưa có lần chạy nào. Bấm “Chạy thử ngay” để xem kết quả.', 'No runs yet. Press “Run now”.')}</p>}
                {runs[t.id]?.map((r, i) => (
                  <details key={r.id} open={i === 0} className="rounded-xl border border-line">
                    <summary className="flex cursor-pointer flex-wrap items-center gap-2 px-3 py-2 text-sm">
                      {statusChip(r.status)}<span>{fmtVN(r.started_at)}</span><span className="text-xs text-muted">{r.trigger === 'manual' ? tr('chạy tay', 'manual') : tr('theo lịch', 'scheduled')}</span>{r.tokens > 0 && <span className="ml-auto text-xs text-muted">{r.tokens.toLocaleString('vi-VN')} token</span>}
                    </summary>
                    <div className="border-t border-line px-3 py-3 text-sm">{r.output ? <Markdown>{r.output}</Markdown> : <p className="text-red-600">{r.error}</p>}</div>
                  </details>
                ))}
              </div>
            )}
          </article>
        ))}
      </section>

      <section className="rounded-xl border border-line p-3.5 text-xs leading-5 text-muted">
        {tr('Tác vụ tự chạy khi bộ hẹn giờ của máy chủ gọi đến. Nếu quản trị viên chưa cài bộ hẹn giờ thì tác vụ chỉ chạy khi bạn bấm “Chạy thử ngay”. Có thể có độ trễ vài phút đến vài giờ so với giờ đặt, tuỳ cách cài.', 'Tasks run when the server’s scheduler calls in. Without a scheduler they only run via “Run now”. Delays of minutes to hours are possible depending on setup.')}
      </section>
    </div>
  );
}
