'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarPlus, Camera, Check, Search, Trash2, X } from 'lucide-react';
import { ErrorNote, Page, Section, Spinner } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { api } from '@/lib/client/api';
import { fmtNum } from '@/lib/client/util';
import { cacheGet, cacheSet, enqueue, flushQueue, isOfflineError, queueSize } from '@/lib/client/offline';
import BirthdayCard from '@/components/BirthdayCard';

type Item = { id: string; kind: string; title: string; note: string; due_date: string; due_time: string | null; repeat: string; weekdays?: number[] | null; done: boolean; next: string };
const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const RLABEL = (r: string, wd: number[] | null | undefined, tr: (a: string, b: string) => string) =>
  r === 'yearly' ? tr('hằng năm', 'yearly') : r === 'monthly' ? tr('hằng tháng', 'monthly') : r === 'daily' ? tr('hằng ngày', 'daily') : r === 'weekly' ? tr(`hằng tuần${wd?.length ? ' (' + wd.map((d) => WD[d]).join(', ') + ')' : ''}`, 'weekly') : '';
type Exp = { id: string; amount: string; category: string; note: string; spent_on: string };

const KINDS: [string, string, string][] = [
  ['event', 'Lịch hẹn', 'Event'],
  ['birthday', 'Sinh nhật', 'Birthday'],
  ['commitment', 'Cam kết', 'Commitment'],
  ['due', 'Đến hạn / đóng tiền', 'Due / bill'],
  ['person', 'Ghi chú về người', 'Person note'],
  ['note', 'Ghi chú đồ vật / vị trí', 'Item / location note'],
];
const CATS = ['Ăn uống', 'Đi lại', 'Mua sắm', 'Hóa đơn', 'Giải trí', 'Sức khỏe', 'Học tập', 'Khác'];

const today = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const daysTo = (d: string) => Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(today() + 'T00:00:00Z')) / 86400e3);

const PIE_COLORS = ['#F0A528', '#6FAE8B', '#7BA7D9', '#D98A7A', '#B79AD9', '#C9C27A', '#8FA3A8', '#A0907F'];

function Pie({ data }: { data: [string, number][] }) {
  const total = data.reduce((a, [, v]) => a + v, 0);
  if (!total) return null;
  let acc = 0;
  const R = 52;
  const arcs = data.map(([name, v], i) => {
    const a0 = (acc / total) * 2 * Math.PI;
    acc += v;
    const a1 = (acc / total) * 2 * Math.PI;
    const pt = (a: number) => `${60 + R * Math.sin(a)} ${60 - R * Math.cos(a)}`;
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const d = data.length === 1 ? `M60 ${60 - R} A${R} ${R} 0 1 1 59.99 ${60 - R} Z` : `M60 60 L${pt(a0)} A${R} ${R} 0 ${large} 1 ${pt(a1)} Z`;
    return <path key={name} d={d} fill={PIE_COLORS[i % PIE_COLORS.length]} stroke="var(--surface)" strokeWidth="1.5" />;
  });
  return (
    <div className="flex flex-wrap items-center gap-6">
      <svg viewBox="0 0 120 120" className="h-36 w-36 shrink-0" role="img" aria-label="pie">{arcs}</svg>
      <ul className="space-y-1 text-sm">
        {data.map(([name, v], i) => (
          <li key={name} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
            <span>{name}</span>
            <span className="font-mono text-xs tabular-nums text-muted">{fmtNum(v)}đ · {Math.round((v / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const prevMonth = (m: string) => {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(Date.UTC(y, mo - 2, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};

const DEFAULT_QUICK: { label: string; amount: number; category: string }[] = [
  { label: 'Cà phê', amount: 85000, category: 'Ăn uống' },
  { label: 'Xăng', amount: 100000, category: 'Đi lại' },
  { label: 'Ăn trưa', amount: 50000, category: 'Ăn uống' },
];

function downloadIcs(it: Item) {
  const d = it.next.replace(/-/g, '');
  const esc = (s: string) => s.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  const t = it.due_time ? it.due_time.replace(':', '') + '00' : null;
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Baochat//VI', 'BEGIN:VEVENT',
    `UID:${it.id}@baochat`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    t ? `DTSTART:${d}T${t}` : `DTSTART;VALUE=DATE:${d}`,
    ...(it.repeat === 'yearly' ? ['RRULE:FREQ=YEARLY'] : it.repeat === 'monthly' ? ['RRULE:FREQ=MONTHLY'] : it.repeat === 'daily' ? ['RRULE:FREQ=DAILY'] : it.repeat === 'weekly' ? [`RRULE:FREQ=WEEKLY${it.weekdays?.length ? ';BYDAY=' + it.weekdays.map((d) => ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][d]).join(',') : ''}`] : []),
    `SUMMARY:${esc(it.title)}`,
    ...(it.note ? [`DESCRIPTION:${esc(it.note)}`] : []),
    'END:VEVENT', 'END:VCALENDAR',
  ];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'baochat-su-kien.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export default function LifePage() {
  const { tr } = useApp();
  const [tab, setTab] = useState<'cal' | 'money'>('cal');
  const [err, setErr] = useState('');

  // ---- hỏi Sổ tay bằng câu tự nhiên
  const [askQ, setAskQ] = useState('');
  const [askBusy, setAskBusy] = useState(false);
  const [askRes, setAskRes] = useState<{ answer: string; rows: { title: string; date: string; time?: string | null; amount?: number }[] } | null>(null);
  const ask = async () => {
    if (askQ.trim().length < 2) return;
    setAskBusy(true);
    setErr('');
    try {
      setAskRes(await api('/api/life/ask', { body: { question: askQ.trim() } }));
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : String(e2));
    } finally {
      setAskBusy(false);
    }
  };

  // ---- chia sẻ lịch
  const [share, setShare] = useState<{ token: string; kinds: string[]; include_notes: boolean } | null>(null);
  const [shKinds, setShKinds] = useState<string[]>(['event']);
  const [shNotes, setShNotes] = useState(false);
  useEffect(() => {
    api<{ share: { token: string; kinds: string[]; include_notes: boolean } | null }>('/api/life/share')
      .then((d) => {
        setShare(d.share);
        if (d.share) {
          setShKinds(d.share.kinds);
          setShNotes(d.share.include_notes);
        }
      })
      .catch(() => {});
  }, []);
  const saveShare = async () => {
    try {
      const r = await api<{ share: { token: string; kinds: string[]; include_notes: boolean } }>('/api/life/share', { body: { kinds: shKinds, includeNotes: shNotes } });
      setShare(r.share);
      try {
        await navigator.clipboard.writeText(`${window.location.origin}/n/${r.share.token}`);
      } catch {}
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : String(e2));
    }
  };
  const stopShare = async () => {
    await api('/api/life/share', { method: 'DELETE' }).catch(() => {});
    setShare(null);
  };

  // ---- lịch
  const [items, setItems] = useState<Item[] | null>(null);
  const [f, setF] = useState<{ kind: string; title: string; date: string; time: string; repeat: string; note: string; wd: number[] }>({ kind: 'event', title: '', date: today(), time: '', repeat: 'none', note: '', wd: [] });
  const [offlineNote, setOfflineNote] = useState('');
  const [cardFor, setCardFor] = useState<Item | null>(null);
  const loadItems = useCallback(() => {
    api<{ items: Item[] }>('/api/life')
      .then((d) => {
        setItems(d.items);
        cacheSet('life', d.items);
        setOfflineNote('');
      })
      .catch((e) => {
        const c = cacheGet<Item[]>('life');
        if (isOfflineError(e) && c) {
          setItems(c);
          setOfflineNote('Đang ngoại tuyến: hiển thị bản đã lưu gần nhất. Mục thêm lúc này sẽ tự đồng bộ khi có mạng.');
        } else setErr(String(e?.message || e));
      });
  }, []);
  useEffect(() => {
    const h = () => {
      flushQueue().then((n) => {
        if (n) {
          loadItems();
          setOk(`Đã đồng bộ ${n} mục thêm lúc ngoại tuyến.`);
        }
      });
    };
    h();
    window.addEventListener('online', h);
    return () => window.removeEventListener('online', h);
  }, [loadItems]);
  useEffect(loadItems, [loadItems]);
  const addItem = async () => {
    if (!f.title.trim()) return;
    setErr('');
    try {
      const payload = { kind: f.kind, title: f.title.trim(), due_date: f.date, due_time: f.time || null, repeat: f.repeat, weekdays: f.repeat === 'weekly' ? f.wd : undefined, note: f.note.trim() };
      try {
        await api('/api/life', { body: payload });
        loadItems();
      } catch (e) {
        if (!isOfflineError(e)) throw e;
        enqueue('/api/life', payload);
        const tmp: Item = { id: 'q-' + Date.now(), kind: payload.kind, title: payload.title, note: payload.note, due_date: payload.due_date, due_time: payload.due_time, repeat: payload.repeat, weekdays: payload.weekdays ?? null, done: false, next: payload.due_date };
        setItems((l) => [tmp, ...(l ?? [])]);
        setOfflineNote(`Đang ngoại tuyến: đã lưu tạm ${queueSize()} mục, sẽ tự đồng bộ khi có mạng.`);
      }
      setF({ ...f, title: '', note: '', time: '' });
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };
  const toggle = async (it: Item) => {
    if (it.id.startsWith('q-')) return;
    setItems((l) => (l ?? []).map((x) => (x.id === it.id ? { ...x, done: !x.done } : x)));
    await api(`/api/life/${it.id}`, { method: 'PATCH', body: { done: !it.done } }).catch(() => {});
  };
  const delItem = async (id: string) => {
    setItems((l) => (l ?? []).filter((x) => x.id !== id));
    await api(`/api/life/${id}`, { method: 'DELETE' }).catch(() => {});
  };

  // ---- chi tiêu
  const [month, setMonth] = useState(today().slice(0, 7));
  const [exps, setExps] = useState<Exp[] | null>(null);
  const [spent, setSpent] = useState(0);
  const [budget, setBudget] = useState<number | null>(null);
  const [budgetIn, setBudgetIn] = useState('');
  const [e, setE] = useState({ amount: '', category: 'Ăn uống', note: '', date: today() });
  const [scanBusy, setScanBusy] = useState(false);
  const [prevSpent, setPrevSpent] = useState<number | null>(null);
  const [quick, setQuick] = useState(DEFAULT_QUICK);
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem('bc_quick') || 'null');
      if (Array.isArray(v) && v.length) setQuick(v.filter((x: any) => x && typeof x.label === 'string' && Number.isFinite(x.amount)).slice(0, 12));
    } catch {}
  }, []);
  const saveQuick = (list: typeof DEFAULT_QUICK) => {
    setQuick(list);
    try {
      localStorage.setItem('bc_quick', JSON.stringify(list));
    } catch {}
  };
  const quickAdd = async (x: (typeof DEFAULT_QUICK)[number]) => {
    setErr('');
    try {
      await api('/api/expenses', { body: { amount: x.amount, category: x.category, note: x.label, date: today() } });
      setOk(`${tr('Đã ghi', 'Logged')}: ${x.label} ${fmtNum(x.amount)}đ`);
      if (month === today().slice(0, 7)) loadExp();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : String(e2));
    }
  };
  const [ok, setOk] = useState('');
  const scanRef = useRef<HTMLInputElement>(null);
  const loadExp = useCallback(() => {
    api<{ items: Exp[]; spent: number; budget: number | null }>(`/api/expenses?month=${month}`)
      .then((d) => {
        setExps(d.items);
        setSpent(d.spent);
        setBudget(d.budget);
        setBudgetIn(d.budget !== null ? String(d.budget) : '');
        cacheSet('exp_' + month, d);
      })
      .catch((x) => {
        const c = cacheGet<{ items: Exp[]; spent: number; budget: number | null }>('exp_' + month);
        if (isOfflineError(x) && c) {
          setExps(c.items);
          setSpent(c.spent);
          setBudget(c.budget);
          setBudgetIn(c.budget !== null ? String(c.budget) : '');
        } else setErr(String(x?.message || x));
      });
    api<{ spent: number }>(`/api/expenses?month=${prevMonth(month)}`).then((d) => setPrevSpent(d.spent)).catch(() => setPrevSpent(null));
  }, [month]);
  useEffect(() => {
    if (tab === 'money') loadExp();
  }, [tab, loadExp]);
  const addExp = async () => {
    const amount = Math.round(Number(e.amount.replace(/[^\d]/g, '')));
    if (!amount) return;
    setErr('');
    try {
      const payload = { amount, category: e.category, note: e.note.trim(), date: e.date };
      try {
        await api('/api/expenses', { body: payload });
        loadExp();
      } catch (x) {
        if (!isOfflineError(x)) throw x;
        enqueue('/api/expenses', payload);
        setExps((l) => [{ id: 'q-' + Date.now(), amount: String(amount), category: e.category, note: e.note.trim(), spent_on: e.date }, ...(l ?? [])]);
        setSpent((v) => v + amount);
        setOk(`Đang ngoại tuyến: đã lưu tạm ${queueSize()} khoản, sẽ tự đồng bộ khi có mạng.`);
      }
      setE({ ...e, amount: '', note: '' });
    } catch (x) {
      setErr(x instanceof Error ? x.message : String(x));
    }
  };
  const saveBudget = async () => {
    const monthly = Math.round(Number(budgetIn.replace(/[^\d]/g, '')));
    await api('/api/expenses', { method: 'PUT', body: { monthly } }).catch((x) => setErr(String(x?.message || x)));
    loadExp();
  };
  const scan = async (file: File) => {
    setScanBusy(true);
    setErr('');
    try {
      const form = new FormData();
      form.append('file', file);
      const up = await api<{ id: string }>('/api/files', { form });
      const r = await api<{ proposal: { amount: number | null; category: string; note: string; date: string | null } }>('/api/expenses/scan', { body: { fileId: up.id } });
      const p = r.proposal;
      if (!p.amount) setErr(tr('Không đọc được số tiền trên ảnh. Hãy nhập tay.', 'Could not read the amount. Enter it manually.'));
      setE({ amount: p.amount ? String(p.amount) : '', category: p.category, note: p.note, date: p.date ?? today() });
    } catch (x) {
      setErr(x instanceof Error ? x.message : String(x));
    } finally {
      setScanBusy(false);
    }
  };
  const byCat = (exps ?? []).reduce<Record<string, number>>((m, x) => ({ ...m, [x.category]: (m[x.category] ?? 0) + Number(x.amount) }), {});
  const pct = budget ? Math.min(100, Math.round((spent / budget) * 100)) : 0;

  const tabBtn = (id: 'cal' | 'money', label: string) => (
    <button className={`rounded-md px-3 py-1.5 text-sm ${tab === id ? 'bg-surface2 text-ink' : 'text-muted hover:text-ink'}`} onClick={() => setTab(id)}>{label}</button>
  );

  return (
    <Page title={tr('Sổ tay', 'Notebook')} subtitle={tr('Lịch hẹn, sinh nhật, cam kết, hóa đơn định kỳ và chi tiêu của bạn. AI trong Baochat đọc sổ này để nhắc việc và kiểm tra trùng lịch. Dữ liệu do bạn tự nhập, Baochat không đọc email hay ngân hàng.', 'Your events, birthdays, commitments, bills and spending. The AI reads this to remind you and check conflicts. You enter the data yourself; Baochat never reads email or banks.')}>
      <div className="mb-4 flex gap-1">{tabBtn('cal', tr('Lịch & nhắc', 'Calendar & reminders'))}{tabBtn('money', tr('Chi tiêu', 'Spending'))}</div>
      {err && <ErrorNote>{err}</ErrorNote>}
      {ok && <p className="mb-3 text-sm text-ok">{ok}</p>}
      <div className="mb-4">
        <div className="flex gap-2">
          <input className="input flex-1" maxLength={300} value={askQ} placeholder={tr('Hỏi Sổ tay: "tháng này tôi xài cà phê bao nhiêu?", "tuần sau có lịch gì?"', 'Ask your notebook: "how much did I spend on coffee this month?"')} onChange={(x) => setAskQ(x.target.value)} onKeyDown={(x) => { if (x.key === 'Enter' && !x.nativeEvent.isComposing) ask(); }} />
          <button className="btn btn-primary" onClick={ask} disabled={askBusy || askQ.trim().length < 2}><Search size={15} strokeWidth={1.5} /> {askBusy ? tr('Đang tìm…', 'Searching…') : tr('Hỏi', 'Ask')}</button>
        </div>
        {askRes && (
          <div className="card mt-2 p-4 text-sm">
            <div className="flex items-start gap-2"><p className="flex-1 font-medium">{askRes.answer}</p><button className="text-muted hover:text-ink" onClick={() => setAskRes(null)} aria-label="close"><X size={14} /></button></div>
            {askRes.rows.length > 0 && (
              <ul className="mt-2 space-y-1">
                {askRes.rows.map((r, i) => (
                  <li key={i} className="flex gap-3 text-xs text-muted"><span className="w-24 shrink-0 font-mono">{r.date}{r.time ? ` ${r.time}` : ''}</span><span className="min-w-0 flex-1 truncate">{r.title}</span>{r.amount !== undefined && <span className="font-mono tabular-nums">{fmtNum(r.amount)}đ</span>}</li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-xs text-muted">{tr('Con số được cộng trực tiếp từ dữ liệu trong Sổ tay, AI chỉ giúp hiểu câu hỏi.', 'Numbers are summed directly from your data; the AI only interprets the question.')}</p>
          </div>
        )}
      </div>

      {tab === 'cal' && (
        <>
          <Section title={tr('Thêm mục mới', 'Add item')}>
            <div className="grid gap-2 sm:grid-cols-2">
              <select className="input" value={f.kind} onChange={(x) => setF({ ...f, kind: x.target.value })}>
                {KINDS.map((k) => <option key={k[0]} value={k[0]}>{tr(k[1], k[2])}</option>)}
              </select>
              <input className="input" placeholder={tr('Tiêu đề (ví dụ: Sinh nhật mẹ)', 'Title')} maxLength={120} value={f.title} onChange={(x) => setF({ ...f, title: x.target.value })} />
              <input className="input" type="date" value={f.date} onChange={(x) => setF({ ...f, date: x.target.value })} />
              <input className="input" type="time" value={f.time} onChange={(x) => setF({ ...f, time: x.target.value })} />
              <select className="input" value={f.repeat} onChange={(x) => setF({ ...f, repeat: x.target.value })}>
                <option value="none">{tr('Không lặp', 'No repeat')}</option>
                <option value="yearly">{tr('Hằng năm', 'Yearly')}</option>
                <option value="monthly">{tr('Hằng tháng', 'Monthly')}</option>
                <option value="weekly">{tr('Hằng tuần (chọn thứ)', 'Weekly (pick days)')}</option>
                <option value="daily">{tr('Hằng ngày', 'Daily')}</option>
              </select>
              {f.repeat === 'weekly' && (
                <div className="flex flex-wrap items-center gap-1.5 sm:col-span-2">
                  {WD.map((d, i) => (
                    <button key={d} type="button" className={`h-8 w-9 rounded-md text-xs ${f.wd.includes(i) ? 'bg-primary text-[rgb(var(--on-primary))]' : 'bg-surface2 text-muted hover:text-ink'}`} onClick={() => setF({ ...f, wd: f.wd.includes(i) ? f.wd.filter((x) => x !== i) : [...f.wd, i] })}>{d}</button>
                  ))}
                  <span className="text-xs text-muted">{tr('Không chọn thì lặp đúng thứ của ngày bắt đầu', 'None selected = same weekday as the start date')}</span>
                </div>
              )}
              <input className="input" placeholder={tr('Ghi chú (sở thích, quà, nội dung…)', 'Note')} maxLength={500} value={f.note} onChange={(x) => setF({ ...f, note: x.target.value })} />
            </div>
            <button className="btn btn-primary mt-3" onClick={addItem}>{tr('Thêm', 'Add')}</button>
          </Section>
          {typeof Notification !== 'undefined' && Notification.permission === 'default' && (
            <button className="text-left text-sm text-primary hover:underline" onClick={() => Notification.requestPermission().then(() => setItems((l) => (l ? [...l] : l)))}>{tr('Bật thông báo trình duyệt để được nhắc đúng giờ khi Baochat đang mở', 'Enable browser notifications for timed reminders while the app is open')}</button>
          )}
          {offlineNote && <p className="rounded-md border border-line bg-surface2 px-3 py-2 text-sm text-muted">{offlineNote}</p>}
          {cardFor && <BirthdayCard name={cardFor.title} onClose={() => setCardFor(null)} />}
          <Section title={tr('Sắp tới', 'Upcoming')}>
            {items === null ? <Spinner /> : items.length === 0 ? <p className="text-sm text-muted">{tr('Chưa có mục nào. Bạn cũng có thể nhờ AI: "thêm sinh nhật mẹ ngày 12/3 hằng năm".', 'Nothing yet. You can also ask the AI to add items.')}</p> : (
              <ul className="space-y-2">
                {items.map((it) => {
                  const d = daysTo(it.next);
                  return (
                    <li key={it.id} className={`flex items-start gap-3 rounded-md bg-surface2 px-3 py-2 text-sm ${it.done && it.repeat === 'none' ? 'opacity-50' : ''}`}>
                      <button className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border border-line" onClick={() => toggle(it)} aria-label="done">{it.done && <Check size={13} />}</button>
                      <div className="min-w-0 flex-1">
                        <p className="break-words font-medium">{it.title}</p>
                        <p className="text-xs text-muted">
                          {it.next}{it.due_time ? ` ${it.due_time}` : ''} · {d === 0 ? tr('hôm nay', 'today') : d === 1 ? tr('ngày mai', 'tomorrow') : d < 0 ? tr(`quá hạn ${-d} ngày`, `${-d}d overdue`) : tr(`${d} ngày nữa`, `in ${d}d`)}
                          {it.repeat !== 'none' && ` · ${RLABEL(it.repeat, it.weekdays, tr)}`} · {tr(KINDS.find((k) => k[0] === it.kind)?.[1] ?? '', KINDS.find((k) => k[0] === it.kind)?.[2] ?? '')}
                        </p>
                        {it.note && <p className="break-words text-xs text-muted">{it.note}</p>}
                      </div>
                      {it.kind === 'birthday' && <button className="shrink-0 text-xs text-primary hover:underline" onClick={() => setCardFor(it)}>{tr('Thiệp', 'Card')}</button>}
                      <button className="shrink-0 text-muted hover:text-ink" onClick={() => downloadIcs(it)} title={tr('Tải .ics để thêm vào Google/Apple Calendar', 'Download .ics for your calendar app')} aria-label=".ics"><CalendarPlus size={15} /></button>
                      <button className="shrink-0 text-muted hover:text-danger" onClick={() => delItem(it.id)} aria-label={tr('Xóa', 'Delete')}><Trash2 size={15} /></button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>
          <Section title={tr('Chia sẻ lịch cho bạn bè', 'Share your calendar')} hint={tr('Tạo liên kết chỉ đọc, luôn cập nhật theo Sổ tay. Ghi chú về người thân không bao giờ được chia sẻ.', 'Read-only link that stays up to date. Person notes are never shared.')}>
            <div className="flex flex-wrap gap-3 text-sm">
              {KINDS.filter((k) => k[0] !== 'person' && k[0] !== 'note').map((k) => (
                <label key={k[0]} className="flex items-center gap-1.5"><input type="checkbox" checked={shKinds.includes(k[0])} onChange={(x) => setShKinds((l) => (x.target.checked ? [...l, k[0]] : l.filter((y) => y !== k[0])))} /> {tr(k[1], k[2])}</label>
              ))}
              <label className="flex items-center gap-1.5 text-muted"><input type="checkbox" checked={shNotes} onChange={(x) => setShNotes(x.target.checked)} /> {tr('Kèm ghi chú', 'Include notes')}</label>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <button className="btn btn-primary" disabled={!shKinds.length} onClick={saveShare}>{share ? tr('Cập nhật & chép link', 'Update & copy link') : tr('Tạo liên kết chia sẻ', 'Create share link')}</button>
              {share && (
                <>
                  <span className="max-w-[260px] truncate font-mono text-xs text-muted">/n/{share.token}</span>
                  <button className="text-danger hover:underline" onClick={stopShare}>{tr('Thu hồi', 'Revoke')}</button>
                </>
              )}
            </div>
          </Section>
        </>
      )}

      {tab === 'money' && (
        <>
          <Section title={tr('Ngân sách tháng', 'Monthly budget')}>
            <div className="flex flex-wrap items-center gap-2">
              <input className="input w-44" type="month" value={month} onChange={(x) => setMonth(x.target.value)} />
              <input className="input w-44" inputMode="numeric" placeholder={tr('Ngân sách (đồng)', 'Budget (VND)')} value={budgetIn} onChange={(x) => setBudgetIn(x.target.value)} />
              <button className="btn btn-ghost" onClick={saveBudget}>{tr('Lưu ngân sách', 'Save budget')}</button>
            </div>
            <p className="mt-3 text-sm">{tr('Đã chi', 'Spent')}: <span className="font-mono tabular-nums">{fmtNum(spent)}đ</span>{budget ? <span className="text-muted"> / {fmtNum(budget)}đ ({pct}%)</span> : null}</p>
            {budget ? (
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded bg-surface2">
                <div className={`h-full ${pct >= 100 ? 'bg-danger' : pct >= 80 ? 'bg-primary' : 'bg-ok'}`} style={{ width: `${pct}%` }} />
              </div>
            ) : null}
            {budget && pct >= 80 && <p className="mt-2 text-sm text-primary">{pct >= 100 ? tr('Bạn đã vượt ngân sách tháng này.', 'You are over budget this month.') : tr('Sắp chạm ngân sách tháng này.', 'You are close to your monthly budget.')}</p>}
            {Object.keys(byCat).length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => <span key={c} className="chip">{c}: {fmtNum(v)}đ</span>)}
              </div>
            )}
          </Section>
          <Section title={tr('Thống kê tháng', 'Monthly stats')}>
            <p className="mb-3 text-sm">
              {tr('Tháng này', 'This month')}: <span className="font-mono tabular-nums">{fmtNum(spent)}đ</span>
              {prevSpent !== null && (
                <span className="text-muted">
                  {' '}· {tr('tháng trước', 'last month')} <span className="font-mono tabular-nums">{fmtNum(prevSpent)}đ</span>
                  {prevSpent > 0 ? (
                    <span className={spent > prevSpent ? 'text-danger' : 'text-ok'}> ({spent >= prevSpent ? '+' : '−'}{Math.abs(Math.round(((spent - prevSpent) / prevSpent) * 100))}%)</span>
                  ) : null}
                </span>
              )}
            </p>
            {Object.keys(byCat).length > 0 ? <Pie data={Object.entries(byCat).sort((a, b) => b[1] - a[1])} /> : <p className="text-sm text-muted">{tr('Chưa có dữ liệu để vẽ biểu đồ.', 'No data to chart yet.')}</p>}
          </Section>
          <Section title={tr('Ghi chi tiêu', 'Add expense')} hint={tr('Chụp hóa đơn để AI đọc giúp số tiền (bạn xem lại rồi mới lưu).', 'Photograph a receipt and the AI reads it; you review before saving.')}>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {quick.map((x, i) => (
                <span key={x.label + i} className="chip !py-1">
                  <button onClick={() => quickAdd(x)} title={tr('Bấm để ghi ngay hôm nay', 'Click to log now')}>{x.label} {fmtNum(x.amount)}đ</button>
                  <button className="ml-1.5 text-muted hover:text-danger" onClick={() => saveQuick(quick.filter((_, j) => j !== i))} aria-label={tr('Xóa mẫu', 'Remove')}>×</button>
                </span>
              ))}
              <button
                className="text-xs text-primary hover:underline"
                onClick={() => {
                  const amount = Math.round(Number(e.amount.replace(/[^\d]/g, '')));
                  if (!amount || !e.note.trim()) return setErr(tr('Điền số tiền và ghi chú ở form bên dưới rồi bấm lại để lưu thành mẫu nhanh.', 'Fill amount and note below, then click again to save as a quick button.'));
                  saveQuick([...quick, { label: e.note.trim().slice(0, 20), amount, category: e.category }].slice(0, 12));
                }}
              >
                {tr('+ Lưu form thành mẫu nhanh', '+ Save form as quick button')}
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <input className="input" inputMode="numeric" placeholder={tr('Số tiền (đồng)', 'Amount (VND)')} value={e.amount} onChange={(x) => setE({ ...e, amount: x.target.value })} />
              <select className="input" value={e.category} onChange={(x) => setE({ ...e, category: x.target.value })}>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
              <input className="input" placeholder={tr('Ghi chú', 'Note')} maxLength={200} value={e.note} onChange={(x) => setE({ ...e, note: x.target.value })} />
              <input className="input" type="date" value={e.date} onChange={(x) => setE({ ...e, date: x.target.value })} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn btn-primary" onClick={addExp}>{tr('Lưu', 'Save')}</button>
              <input ref={scanRef} type="file" accept="image/*" className="hidden" onChange={(x) => { const fl = x.target.files?.[0]; if (fl) scan(fl); x.target.value = ''; }} />
              <button className="btn btn-ghost" onClick={() => scanRef.current?.click()} disabled={scanBusy}><Camera size={15} strokeWidth={1.5} /> {scanBusy ? tr('Đang đọc…', 'Reading…') : tr('Quét hóa đơn', 'Scan receipt')}</button>
            </div>
          </Section>
          <Section title={tr('Các khoản chi trong tháng', 'This month')}>
            {exps === null ? <Spinner /> : exps.length === 0 ? <p className="text-sm text-muted">{tr('Chưa có khoản chi nào.', 'No expenses.')}</p> : (
              <ul className="space-y-1.5">
                {exps.map((x) => (
                  <li key={x.id} className="flex items-center gap-3 rounded-md bg-surface2 px-3 py-2 text-sm">
                    <span className="w-24 shrink-0 font-mono text-xs text-muted">{x.spent_on}</span>
                    <span className="min-w-0 flex-1 truncate">{x.category}{x.note ? ` · ${x.note}` : ''}</span>
                    <span className="font-mono tabular-nums">{fmtNum(Number(x.amount))}đ</span>
                    <button className="text-muted hover:text-danger" onClick={async () => { await api(`/api/expenses/${x.id}`, { method: 'DELETE' }).catch(() => {}); loadExp(); }} aria-label={tr('Xóa', 'Delete')}><Trash2 size={15} /></button>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </>
      )}
    </Page>
  );
}
