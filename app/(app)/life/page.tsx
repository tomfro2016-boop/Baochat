'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarPlus, Camera, Check, Trash2 } from 'lucide-react';
import { ErrorNote, Page, Section, Spinner } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { api } from '@/lib/client/api';
import { fmtNum } from '@/lib/client/util';

type Item = { id: string; kind: string; title: string; note: string; due_date: string; due_time: string | null; repeat: string; done: boolean; next: string };
type Exp = { id: string; amount: string; category: string; note: string; spent_on: string };

const KINDS: [string, string, string][] = [
  ['event', 'Lịch hẹn', 'Event'],
  ['birthday', 'Sinh nhật', 'Birthday'],
  ['commitment', 'Cam kết', 'Commitment'],
  ['due', 'Đến hạn / đóng tiền', 'Due / bill'],
  ['person', 'Ghi chú về người', 'Person note'],
];
const CATS = ['Ăn uống', 'Đi lại', 'Mua sắm', 'Hóa đơn', 'Giải trí', 'Sức khỏe', 'Học tập', 'Khác'];

const today = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const daysTo = (d: string) => Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(today() + 'T00:00:00Z')) / 86400e3);

function downloadIcs(it: Item) {
  const d = it.next.replace(/-/g, '');
  const esc = (s: string) => s.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  const t = it.due_time ? it.due_time.replace(':', '') + '00' : null;
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Baochat//VI', 'BEGIN:VEVENT',
    `UID:${it.id}@baochat`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    t ? `DTSTART:${d}T${t}` : `DTSTART;VALUE=DATE:${d}`,
    ...(it.repeat === 'yearly' ? ['RRULE:FREQ=YEARLY'] : it.repeat === 'monthly' ? ['RRULE:FREQ=MONTHLY'] : []),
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

  // ---- lịch
  const [items, setItems] = useState<Item[] | null>(null);
  const [f, setF] = useState({ kind: 'event', title: '', date: today(), time: '', repeat: 'none', note: '' });
  const loadItems = useCallback(() => {
    api<{ items: Item[] }>('/api/life').then((d) => setItems(d.items)).catch((e) => setErr(String(e?.message || e)));
  }, []);
  useEffect(loadItems, [loadItems]);
  const addItem = async () => {
    if (!f.title.trim()) return;
    setErr('');
    try {
      await api('/api/life', { body: { kind: f.kind, title: f.title.trim(), due_date: f.date, due_time: f.time || null, repeat: f.repeat, note: f.note.trim() } });
      setF({ ...f, title: '', note: '', time: '' });
      loadItems();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };
  const toggle = async (it: Item) => {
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
  const scanRef = useRef<HTMLInputElement>(null);
  const loadExp = useCallback(() => {
    api<{ items: Exp[]; spent: number; budget: number | null }>(`/api/expenses?month=${month}`)
      .then((d) => {
        setExps(d.items);
        setSpent(d.spent);
        setBudget(d.budget);
        setBudgetIn(d.budget !== null ? String(d.budget) : '');
      })
      .catch((x) => setErr(String(x?.message || x)));
  }, [month]);
  useEffect(() => {
    if (tab === 'money') loadExp();
  }, [tab, loadExp]);
  const addExp = async () => {
    const amount = Math.round(Number(e.amount.replace(/[^\d]/g, '')));
    if (!amount) return;
    setErr('');
    try {
      await api('/api/expenses', { body: { amount, category: e.category, note: e.note.trim(), date: e.date } });
      setE({ ...e, amount: '', note: '' });
      loadExp();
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
              </select>
              <input className="input" placeholder={tr('Ghi chú (sở thích, quà, nội dung…)', 'Note')} maxLength={500} value={f.note} onChange={(x) => setF({ ...f, note: x.target.value })} />
            </div>
            <button className="btn btn-primary mt-3" onClick={addItem}>{tr('Thêm', 'Add')}</button>
          </Section>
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
                          {it.repeat !== 'none' && ` · ${it.repeat === 'yearly' ? tr('hằng năm', 'yearly') : tr('hằng tháng', 'monthly')}`} · {tr(KINDS.find((k) => k[0] === it.kind)?.[1] ?? '', KINDS.find((k) => k[0] === it.kind)?.[2] ?? '')}
                        </p>
                        {it.note && <p className="break-words text-xs text-muted">{it.note}</p>}
                      </div>
                      <button className="shrink-0 text-muted hover:text-ink" onClick={() => downloadIcs(it)} title={tr('Tải .ics để thêm vào Google/Apple Calendar', 'Download .ics for your calendar app')} aria-label=".ics"><CalendarPlus size={15} /></button>
                      <button className="shrink-0 text-muted hover:text-danger" onClick={() => delItem(it.id)} aria-label={tr('Xóa', 'Delete')}><Trash2 size={15} /></button>
                    </li>
                  );
                })}
              </ul>
            )}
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
          <Section title={tr('Ghi chi tiêu', 'Add expense')} hint={tr('Chụp hóa đơn để AI đọc giúp số tiền (bạn xem lại rồi mới lưu).', 'Photograph a receipt and the AI reads it; you review before saving.')}>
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
