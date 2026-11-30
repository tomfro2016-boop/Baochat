'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, Trash2 } from 'lucide-react';
import { ErrorNote, Page, Section, Spinner } from '@/components/ui';
import Markdown from '@/components/Markdown';
import { useApp } from '@/components/Providers';
import { api } from '@/lib/client/api';

type Tab = 'health' | 'brain' | 'shield' | 'people' | 'practice';
type Item = { id: string; kind: string; title: string; note: string; due_date: string; repeat: string; done: boolean; next: string };
const today = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const daysAgo = (d: string) => Math.round((Date.parse(today()) - Date.parse(d)) / 86400e3);
const lsGet = <T,>(k: string, d: T): T => {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : d;
  } catch {
    return d;
  }
};
const lsSet = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
};

/** Gọi AI cho các tiện ích dạng "nhập vào, nhận Markdown". */
function useAsk() {
  const { refresh } = useApp();
  const [out, setOut] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (payload: Record<string, unknown>) => {
    setBusy(true);
    setErr('');
    setOut('');
    try {
      const r = await api<{ text: string }>('/api/care/ask', { body: payload });
      setOut(r.text);
      refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return { out, err, busy, run };
}
const Result = ({ a }: { a: ReturnType<typeof useAsk> }) => (
  <>
    {a.busy && <p className="mt-2 flex items-center gap-2 text-sm text-muted"><Spinner /> Đang xử lý…</p>}
    <ErrorNote>{a.err}</ErrorNote>
    {a.out && <div className="mt-3 rounded-lg border border-line bg-surface p-3 text-sm"><Markdown>{a.out}</Markdown></div>}
  </>
);

// ---------------------------------------------------------------- Sức khỏe
type Habits = { water: boolean; waterMin: number; stand: boolean; standMin: number };
type Meal = { id: string; date: string; kcal: number; label: string };

function Health() {
  const { tr } = useApp();
  const [h, setH] = useState<Habits>({ water: true, waterMin: 60, stand: true, standMin: 120 });
  const [meals, setMeals] = useState<Meal[]>([]);
  const [goal, setGoal] = useState('');
  const [target, setTarget] = useState(2000);
  const [mealOut, setMealOut] = useState<{ kcal: number | null; text: string } | null>(null);
  const [mealBusy, setMealBusy] = useState(false);
  const [mealErr, setMealErr] = useState('');
  const [sleep, setSleep] = useState(7);
  const [energy, setEnergy] = useState(3);
  const [note, setNote] = useState('');
  const energyAsk = useAsk();
  const fileRef = useRef<HTMLInputElement>(null);
  const [breath, setBreath] = useState<null | string>(null);
  const { refresh } = useApp();

  useEffect(() => {
    setH(lsGet('bc_habits', { water: true, waterMin: 60, stand: true, standMin: 120 }));
    setMeals(lsGet<Meal[]>('bc_meals', []));
    setGoal(lsGet('bc_goal', ''));
    setTarget(lsGet('bc_target', 2000));
  }, []);
  const setHabits = (n: Habits) => {
    setH(n);
    lsSet('bc_habits', n);
  };
  const eaten = meals.filter((m) => m.date === today()).reduce((s, m) => s + m.kcal, 0);

  // Nhịp thở 4-4-6 (chạy trên máy, không tốn token)
  useEffect(() => {
    if (breath === null) return;
    const seq = [['Hít vào…', 4], ['Giữ…', 4], ['Thở ra…', 6]] as const;
    let i = 0;
    let n = 0;
    const set = () => setBreath(seq[i][0]);
    set();
    const iv = setInterval(() => {
      n++;
      if (n >= seq[i][1]) {
        n = 0;
        i = (i + 1) % 3;
        set();
      }
    }, 1000);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [breath === null]);

  const analyze = async (file: File) => {
    setMealBusy(true);
    setMealErr('');
    setMealOut(null);
    lsSet('bc_goal', goal);
    lsSet('bc_target', target);
    try {
      const form = new FormData();
      form.append('file', file);
      const up = await api<{ id: string }>('/api/files', { form });
      const r = await api<{ kcal: number | null; text: string }>('/api/care/meal', { body: { fileId: up.id, goal, eatenKcal: eaten, targetKcal: target } });
      setMealOut(r);
      refresh();
    } catch (e) {
      setMealErr(e instanceof Error ? e.message : String(e));
    } finally {
      setMealBusy(false);
    }
  };
  const addMeal = () => {
    if (!mealOut?.kcal) return;
    const n = [...meals, { id: Math.random().toString(36).slice(2), date: today(), kcal: mealOut.kcal, label: new Date().toTimeString().slice(0, 5) }].slice(-200);
    setMeals(n);
    lsSet('bc_meals', n);
    setMealOut(null);
  };
  const delMeal = (id: string) => {
    const n = meals.filter((m) => m.id !== id);
    setMeals(n);
    lsSet('bc_meals', n);
  };

  return (
    <>
      <Section title={tr('Nhắc thói quen nhỏ', 'Micro-habits')} hint={tr('Baochat chỉ theo dõi thời gian bạn làm việc liên tục khi tab này đang mở (không có camera, không đọc đồng hồ). Đóng tab thì không nhắc được.', 'Works only while this tab is open and you are active. No camera, no wearable.')}>
        <div className="space-y-2 text-sm">
          <label className="flex flex-wrap items-center gap-2">
            <input type="checkbox" checked={h.water} onChange={(e) => setHabits({ ...h, water: e.target.checked })} /> {tr('Nhắc uống nước mỗi', 'Water reminder every')}
            <input className="input !w-20" type="number" min={15} max={240} value={h.waterMin} onChange={(e) => setHabits({ ...h, waterMin: Math.max(15, Number(e.target.value) || 60) })} /> {tr('phút', 'min')}
          </label>
          <label className="flex flex-wrap items-center gap-2">
            <input type="checkbox" checked={h.stand} onChange={(e) => setHabits({ ...h, stand: e.target.checked })} /> {tr('Nhắc đứng dậy, giãn cơ sau', 'Stand-up reminder after')}
            <input className="input !w-20" type="number" min={20} max={300} value={h.standMin} onChange={(e) => setHabits({ ...h, standMin: Math.max(20, Number(e.target.value) || 120) })} /> {tr('phút làm việc liên tục', 'min of continuous work')}
          </label>
          <div className="flex items-center gap-3">
            <button className="btn btn-ghost" onClick={() => setBreath(breath === null ? 'Chuẩn bị…' : null)}>{breath === null ? tr('Bài thở 4-4-6 (1 phút)', 'Breathing 4-4-6') : tr('Dừng', 'Stop')}</button>
            {breath !== null && <span className="text-lg text-primary">{breath}</span>}
          </div>
        </div>
      </Section>

      <Section title={tr('Huấn luyện viên dinh dưỡng', 'Nutrition coach')} hint={tr('Chụp hoặc chọn ảnh món ăn, AI ước tính calo (sai số khoảng ±30%) và gợi ý bữa kế tiếp. Nhật ký lưu trên thiết bị này. Đây là tham khảo, không phải tư vấn y tế.', 'Pick a food photo for a rough calorie estimate and next-meal ideas. Log stays on this device. Not medical advice.')}>
        <div className="grid gap-2 sm:grid-cols-[1fr_140px_auto]">
          <input className="input" maxLength={200} placeholder={tr('Mục tiêu (vd: giảm 3kg trong 2 tháng)', 'Goal (e.g. lose 3kg in 2 months)')} value={goal} onChange={(e) => setGoal(e.target.value)} />
          <input className="input" type="number" min={500} max={6000} value={target} onChange={(e) => setTarget(Number(e.target.value) || 2000)} title="kcal/ngày" />
          <button className="btn btn-primary" disabled={mealBusy} onClick={() => fileRef.current?.click()}>{mealBusy ? <Spinner /> : <Camera size={15} />} {tr('Chọn ảnh món ăn', 'Food photo')}</button>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) analyze(f); e.target.value = ''; }} />
        </div>
        <p className="mt-2 text-sm">{tr('Hôm nay đã ghi', 'Logged today')}: <b>{eaten}</b> / {target} kcal</p>
        <ErrorNote>{mealErr}</ErrorNote>
        {mealOut && (
          <div className="mt-3 rounded-lg border border-line bg-surface p-3 text-sm">
            <Markdown>{mealOut.text}</Markdown>
            {mealOut.kcal ? <button className="btn btn-primary mt-2" onClick={addMeal}>{tr(`Ghi ${mealOut.kcal} kcal vào hôm nay`, `Log ${mealOut.kcal} kcal`)}</button> : null}
          </div>
        )}
        {meals.filter((m) => m.date === today()).length > 0 && (
          <ul className="mt-2 space-y-1 text-sm">
            {meals.filter((m) => m.date === today()).map((m) => (
              <li key={m.id} className="flex items-center gap-2"><span className="text-muted">{m.label}</span> {m.kcal} kcal <button className="text-muted hover:text-danger" onClick={() => delMeal(m.id)} aria-label="Xóa"><Trash2 size={13} /></button></li>
            ))}
          </ul>
        )}
      </Section>

      <Section title={tr('Điều chỉnh lịch theo năng lượng', 'Energy-based plan')} hint={tr('Không kết nối được đồng hồ thông minh trên web, nên bạn tự nhập giờ ngủ và mức năng lượng; AI đọc Sổ tay và chỉ ĐỀ XUẤT việc nên dời, bạn tự quyết.', 'No wearable access on the web: enter sleep and energy yourself; the AI reads your notebook and only suggests.')}>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {tr('Ngủ', 'Slept')} <input className="input !w-20" type="number" min={0} max={24} step={0.5} value={sleep} onChange={(e) => setSleep(Number(e.target.value))} /> {tr('giờ', 'h')}
          {tr('Năng lượng', 'Energy')}
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} className={`h-8 w-8 rounded-md text-xs ${energy === n ? 'bg-primary text-[rgb(var(--on-primary))]' : 'bg-surface2 text-muted hover:text-ink'}`} onClick={() => setEnergy(n)}>{n}</button>
          ))}
          <input className="input min-w-[160px] flex-1" maxLength={200} placeholder={tr('Ghi chú (nhịp tim cao, đau đầu…)', 'Note')} value={note} onChange={(e) => setNote(e.target.value)} />
          <button className="btn btn-primary" disabled={energyAsk.busy} onClick={() => energyAsk.run({ action: 'energy', sleep, energy, text: note })}>{tr('Gợi ý', 'Suggest')}</button>
        </div>
        <Result a={energyAsk} />
      </Section>
    </>
  );
}

// ---------------------------------------------------------------- Bộ não thứ hai
function Brain() {
  const { tr } = useApp();
  const [idea, setIdea] = useState('');
  const [goals, setGoals] = useState('');
  const [src, setSrc] = useState('');
  const brain = useAsk();
  const digest = useAsk();
  useEffect(() => setGoals(lsGet('bc_goals', '')), []);
  return (
    <>
      <Section title={tr('Kết nối với ghi chú cũ', 'Connect to old notes')} hint={tr('Nhập ý tưởng mới. AI tìm trong ký ức, tin nhắn cũ và ghi chú Sổ tay của bạn để chỉ ra điểm giống và mâu thuẫn (tìm theo từ khóa, không phải toàn bộ lịch sử).', 'Enter a new idea; the AI looks through your memories, past messages and notes for overlaps and contradictions.')}>
        <textarea className="input h-24 w-full" maxLength={4000} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder={tr('Ý tưởng hoặc điều vừa đọc được…', 'A new idea or something you just read…')} />
        <button className="btn btn-primary mt-2" disabled={brain.busy || !idea.trim()} onClick={() => brain.run({ action: 'brain', text: idea })}>{tr('Tìm liên kết', 'Find links')}</button>
        <Result a={brain} />
      </Section>
      <Section title={tr('Bản tin 5 phút (lọc nhiễu)', '5-minute digest')} hint={tr('Dán link bài báo (mỗi dòng một link, tối đa 5) hoặc nội dung. Baochat không tự đọc email hay podcast của bạn; bạn chọn nguồn, AI chỉ giữ phần liên quan mục tiêu.', 'Paste article links (one per line, up to 5) or text. Baochat does not read your email or podcasts on its own.')}>
        <input className="input w-full" maxLength={500} value={goals} onChange={(e) => { setGoals(e.target.value); lsSet('bc_goals', e.target.value); }} placeholder={tr('Mục tiêu của bạn (vd: học AI, theo dõi thị trường vàng)', 'Your goals')} />
        <textarea className="input mt-2 h-28 w-full" maxLength={8000} value={src} onChange={(e) => setSrc(e.target.value)} placeholder="https://…" />
        <button className="btn btn-primary mt-2" disabled={digest.busy || !src.trim()} onClick={() => digest.run({ action: 'digest', text: src, goals })}>{tr('Lập bản tin', 'Make digest')}</button>
        <Result a={digest} />
      </Section>
    </>
  );
}

// ---------------------------------------------------------------- Lá chắn
function linkFlags(text: string): string[] {
  const urls = text.match(/https?:\/\/[^\s)]+|\b[a-z0-9-]+(\.[a-z0-9-]+)+\/[^\s]*/gi) ?? [];
  const out: string[] = [];
  for (const u of urls.slice(0, 8)) {
    let host = '';
    try {
      host = new URL(/^https?:/i.test(u) ? u : 'http://' + u).hostname.toLowerCase();
    } catch {
      continue;
    }
    if (/^(bit\.ly|tinyurl\.com|t\.co|cutt\.ly|rb\.gy|is\.gd|shorturl\.at|s\.id)$/.test(host)) out.push(`${host}: link rút gọn, che địa chỉ thật`);
    if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) out.push(`${host}: địa chỉ IP thay vì tên miền`);
    if (host.startsWith('xn--') || host.includes('.xn--')) out.push(`${host}: tên miền dùng ký tự giả dạng (punycode)`);
    if (/(vietcombank|vcb|techcombank|mbbank|bidv|vietinbank|agribank|momo|zalopay|shopee|vneid|gov)/.test(host) && !/\.(com\.vn|vn|gov\.vn)$/.test(host) ) out.push(`${host}: nhắc tên thương hiệu/cơ quan nhưng tên miền lạ`);
    if ((host.match(/-/g) ?? []).length >= 3) out.push(`${host}: tên miền có quá nhiều dấu gạch ngang`);
  }
  return out;
}

function Shield() {
  const { tr } = useApp();
  const [text, setText] = useState('');
  const scan = useAsk();
  const [subs, setSubs] = useState<Item[] | null>(null);
  const [f, setF] = useState({ name: '', date: today(), repeat: 'monthly', amount: '' });
  const [err, setErr] = useState('');
  const flags = text ? linkFlags(text) : [];
  const load = useCallback(() => {
    api<{ items: Item[] }>('/api/life').then((d) => setSubs(d.items.filter((i) => i.kind === 'due' && !i.done))).catch((e) => setErr(String(e?.message || e)));
  }, []);
  useEffect(load, [load]);
  const add = async () => {
    setErr('');
    try {
      await api('/api/life', { body: { kind: 'due', title: (f.repeat === 'none' ? 'Hết dùng thử: ' : 'Gói đăng ký: ') + f.name.trim(), due_date: f.date, repeat: f.repeat, note: f.amount.trim() ? `Phí: ${f.amount.trim()}` : '' } });
      setF({ ...f, name: '', amount: '' });
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <>
      <Section title={tr('Kiểm tra tin nhắn, email, link, cuộc gọi lạ', 'Scam check')} hint={tr('Dán nội dung đáng ngờ (hoặc điều người gọi đã nói). AI chấm mức rủi ro; không truy cập link và không thể kiểm tra 100%. Muốn chắc, hãy gọi số chính thức của ngân hàng/cơ quan. Chỉ hoạt động khi bạn dán vào đây, không tự quét điện thoại hay cuộc gọi.', 'Paste suspicious content. Risk estimate only; always verify through official channels.')}>
        <textarea className="input h-28 w-full" maxLength={8000} value={text} onChange={(e) => setText(e.target.value)} placeholder={tr('Dán tin nhắn/email/nội dung cuộc gọi…', 'Paste message…')} />
        {flags.length > 0 && (
          <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm text-danger">
            {flags.map((x, i) => <li key={i}>{x}</li>)}
          </ul>
        )}
        <button className="btn btn-primary mt-2" disabled={scan.busy || !text.trim()} onClick={() => scan.run({ action: 'scan', text })}>{tr('Phân tích bằng AI', 'Analyze')}</button>
        <Result a={scan} />
      </Section>
      <Section title={tr('Gói đăng ký và dùng thử sắp hết hạn', 'Subscriptions & trials')} hint={tr('Baochat không đọc được thẻ hay email của bạn. Bạn nhập từng gói, app nhắc trước ngày gia hạn (hiện ở thanh nhắc việc và Sổ tay).', 'Enter each plan yourself; you get reminders before renewal.')}>
        <ErrorNote>{err}</ErrorNote>
        <div className="grid gap-2 sm:grid-cols-[1fr_120px_140px_140px_auto]">
          <input className="input" maxLength={60} placeholder={tr('Tên dịch vụ (Netflix, iCloud…)', 'Service')} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <input className="input" maxLength={30} placeholder={tr('Phí', 'Fee')} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
          <input className="input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
          <select className="input" value={f.repeat} onChange={(e) => setF({ ...f, repeat: e.target.value })}>
            <option value="monthly">{tr('Gia hạn hằng tháng', 'Monthly')}</option>
            <option value="yearly">{tr('Gia hạn hằng năm', 'Yearly')}</option>
            <option value="none">{tr('Dùng thử hết hạn', 'Trial ends')}</option>
          </select>
          <button className="btn btn-primary" disabled={!f.name.trim()} onClick={add}>{tr('Thêm', 'Add')}</button>
        </div>
        <ul className="mt-3 space-y-1 text-sm">
          {subs === null ? <Spinner /> : subs.length === 0 ? <li className="text-muted">{tr('Chưa có gói nào.', 'None yet.')}</li> : subs.map((s) => {
            const d = -daysAgo(s.next);
            return (
              <li key={s.id} className="flex items-center gap-2 rounded-md bg-surface2 px-3 py-1.5">
                <span className="min-w-0 flex-1 truncate">{s.title}{s.note ? ` · ${s.note}` : ''}</span>
                <span className={`shrink-0 text-xs ${d >= 0 && d <= 7 ? 'text-danger' : 'text-muted'}`}>{d < 0 ? tr('đã qua', 'past') : d === 0 ? tr('hôm nay', 'today') : tr(`còn ${d} ngày`, `${d} days`)}</span>
                <button className="text-muted hover:text-danger" aria-label="Xóa" onClick={() => api(`/api/life/${s.id}`, { method: 'DELETE' }).then(load)}><Trash2 size={13} /></button>
              </li>
            );
          })}
        </ul>
      </Section>
    </>
  );
}

// ---------------------------------------------------------------- Quan hệ
function People() {
  const { tr } = useApp();
  const [list, setList] = useState<Item[] | null>(null);
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const brief = useAsk();
  const [who, setWho] = useState('');
  const load = useCallback(() => {
    api<{ items: Item[] }>('/api/life').then((d) => setList(d.items.filter((i) => i.kind === 'person').sort((a, b) => a.due_date.localeCompare(b.due_date)))).catch((e) => setErr(String(e?.message || e)));
  }, []);
  useEffect(load, [load]);
  const add = async () => {
    try {
      await api('/api/life', { body: { kind: 'person', title: name.trim(), note: note.trim(), due_date: today(), repeat: 'none' } });
      setName('');
      setNote('');
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <Section title={tr('Mạng lưới quan hệ', 'People')} hint={tr('Ghi người quan trọng và lần liên lạc gần nhất. Quá 30 ngày chưa liên lạc, Baochat nhắc bạn. Bấm "Thẻ" để AI soạn tóm tắt trước cuộc gặp từ ghi chú của bạn. Baochat không đọc tin nhắn hay danh bạ.', 'Track people and your last contact; get nudged after 30 days.')}>
      <ErrorNote>{err}</ErrorNote>
      <div className="grid gap-2 sm:grid-cols-[180px_1fr_auto]">
        <input className="input" maxLength={80} placeholder={tr('Tên', 'Name')} value={name} onChange={(e) => setName(e.target.value)} />
        <input className="input" maxLength={500} placeholder={tr('Ghi chú: công việc, chuyện đã bàn, sở thích…', 'Notes')} value={note} onChange={(e) => setNote(e.target.value)} />
        <button className="btn btn-primary" disabled={!name.trim()} onClick={add}>{tr('Thêm', 'Add')}</button>
      </div>
      <ul className="mt-3 space-y-1.5 text-sm">
        {list === null ? <Spinner /> : list.length === 0 ? <li className="text-muted">{tr('Chưa có ai.', 'No one yet.')}</li> : list.map((p) => {
          const d = daysAgo(p.due_date);
          return (
            <li key={p.id} className="rounded-md bg-surface2 px-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <b className="font-medium">{p.title}</b>
                <span className={`text-xs ${d >= 30 ? 'text-danger' : 'text-muted'}`}>{d === 0 ? tr('vừa liên lạc hôm nay', 'contacted today') : tr(`${d} ngày chưa liên lạc`, `${d} days ago`)}</span>
                <span className="ml-auto flex gap-1">
                  <button className="btn btn-ghost !px-2 !py-1 !text-xs" onClick={() => api(`/api/life/${p.id}`, { method: 'PATCH', body: { due_date: today() } }).then(load)}>{tr('Vừa liên lạc', 'Contacted')}</button>
                  <button className="btn btn-ghost !px-2 !py-1 !text-xs" disabled={brief.busy} onClick={() => { setWho(p.title); brief.run({ action: 'brief', name: p.title }); }}>{tr('Thẻ', 'Brief')}</button>
                  <button className="text-muted hover:text-danger" aria-label="Xóa" onClick={() => confirm(tr(`Xóa ${p.title}?`, 'Delete?')) && api(`/api/life/${p.id}`, { method: 'DELETE' }).then(load)}><Trash2 size={13} /></button>
                </span>
              </div>
              {p.note && <p className="mt-1 text-xs text-muted">{p.note}</p>}
            </li>
          );
        })}
      </ul>
      {who && <p className="mt-3 text-xs text-muted">{tr('Thẻ chuẩn bị:', 'Brief:')} {who}</p>}
      <Result a={brief} />
    </Section>
  );
}

// ---------------------------------------------------------------- Luyện tập
function Practice() {
  const { tr } = useApp();
  const router = useRouter();
  const go = (id: string) => {
    try {
      localStorage.setItem('bc_preset', id);
    } catch {}
    router.push('/');
  };
  const cards = [
    ['interviewer', tr('Phỏng vấn xin việc', 'Job interview'), tr('AI đóng nhà tuyển dụng, hỏi từng câu, nhận xét thẳng và chấm điểm cuối buổi.', 'AI interviews you and scores you.')],
    ['customer', tr('Khách hàng khó tính', 'Tough customer'), tr('Luyện xử lý từ chối và thương lượng giá.', 'Practice handling objections.')],
    ['langpal', tr('Luyện ngoại ngữ', 'Language practice'), tr('Trò chuyện và sửa lỗi ngay sau mỗi câu bạn nói.', 'Chat and get instant corrections.')],
  ];
  return (
    <Section title={tr('Người phản biện và luyện hội thoại', 'Practice partners')} hint={tr('Bấm để mở cuộc chat mới với vai tương ứng (đổi lại trong ô vai trò của khung chat).', 'Opens a new chat with that role.')}>
      <div className="grid gap-3 sm:grid-cols-3">
        {cards.map(([id, t, d]) => (
          <button key={id} className="card text-left transition hover:border-primary" onClick={() => go(id)}>
            <p className="font-medium">{t}</p>
            <p className="mt-1 text-xs text-muted">{d}</p>
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted">{tr('Muốn xem nhiều AI cãi nhau về một chủ đề? Vào mục Phòng AI.', 'Want several AIs to debate? Try AI rooms.')}</p>
    </Section>
  );
}

export default function CarePage() {
  const { tr } = useApp();
  const [tab, setTab] = useState<Tab>('health');
  const tabs: [Tab, string][] = [['health', tr('Sức khỏe', 'Health')], ['brain', tr('Bộ não thứ hai', 'Second brain')], ['shield', tr('Lá chắn', 'Shield')], ['people', tr('Quan hệ', 'People')], ['practice', tr('Luyện tập', 'Practice')]];
  return (
    <Page title={tr('Tiện ích đời sống', 'Life toolkit')} subtitle={tr('Sức khỏe, học tập, an toàn và quan hệ. AI chỉ đề xuất, bạn quyết định. Mọi thứ dựa trên dữ liệu bạn nhập hoặc dán vào.', 'Health, learning, safety and relationships. AI suggests, you decide.')}>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {tabs.map(([k, l]) => (
          <button key={k} className={`rounded-md px-3 py-1.5 text-sm ${tab === k ? 'bg-primary text-[rgb(var(--on-primary))]' : 'bg-surface2 text-muted hover:text-ink'}`} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {tab === 'health' && <Health />}
      {tab === 'brain' && <Brain />}
      {tab === 'shield' && <Shield />}
      {tab === 'people' && <People />}
      {tab === 'practice' && <Practice />}
    </Page>
  );
}
