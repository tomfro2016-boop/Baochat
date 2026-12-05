'use client';

import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { ls, uid, todayKey, num, fmt, Row, In } from './kit';

type Ex = { id: string; d: string; c: string; v: number; n: string };
const CATS: [string, string, string][] = [['an', 'Ăn uống', 'Food'], ['di', 'Đi lại', 'Transport'], ['mua', 'Mua sắm', 'Shopping'], ['hoc', 'Học tập', 'Study'], ['vui', 'Giải trí', 'Fun'], ['khac', 'Khác', 'Other']];
const COL = ['#C2562E', '#E0A030', '#5E8F63', '#3F7FA0', '#8D63A8', '#7A7A52'];

function Expenses() {
  const { tr } = useApp();
  const [list, setList] = useState<Ex[]>([]);
  const [v, setV] = useState('');
  const [c, setC] = useState('an');
  const [n, setN] = useState('');
  const month = todayKey().slice(0, 7);
  useEffect(() => setList(ls.get<Ex[]>('bc_expenses', [])), []);
  const save = (l: Ex[]) => {
    setList(l);
    ls.set('bc_expenses', l.slice(-1000));
  };
  const mine = list.filter((e) => e.d.startsWith(month));
  const total = mine.reduce((a, e) => a + e.v, 0);
  const by = CATS.map(([k, vi, en], i) => ({ k, name: tr(vi, en), sum: mine.filter((e) => e.c === k).reduce((a, e) => a + e.v, 0), col: COL[i] })).filter((x) => x.sum > 0).sort((a, b) => b.sum - a.sum);
  const add = () => {
    const x = num(v);
    if (!(x > 0)) return;
    save([...list, { id: uid(), d: todayKey(), c, v: x, n: n.trim().slice(0, 60) }]);
    setV('');
    setN('');
  };
  return (
    <Section title={tr('Sổ chi tiêu nhanh', 'Quick expenses')} hint={tr('Ghi nhanh khoản chi, xem tổng theo tháng. Lưu trên máy này.', 'Log spending and see the monthly total. Stored on this device.')}>
      <div className="grid gap-2 sm:grid-cols-[8rem_9rem_1fr_auto]">
        <input className="input" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} placeholder={tr('Số tiền', 'Amount')} />
        <select className="input" value={c} onChange={(e) => setC(e.target.value)}>{CATS.map(([k, vi, en]) => <option key={k} value={k}>{tr(vi, en)}</option>)}</select>
        <input className="input" value={n} onChange={(e) => setN(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} placeholder={tr('Ghi chú (tùy chọn)', 'Note (optional)')} />
        <button className="btn-primary" onClick={add}>{tr('Thêm', 'Add')}</button>
      </div>
      <p className="mt-4 font-display text-3xl">{fmt(total)}<span className="text-base text-muted"> {tr('trong tháng', 'this month')} {month}</span></p>
      {by.length > 0 && (
        <>
          <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-line">{by.map((x) => <div key={x.k} style={{ width: `${(x.sum / total) * 100}%`, background: x.col }} title={x.name} />)}</div>
          <ul className="mt-3 grid gap-1 text-sm sm:grid-cols-2">{by.map((x) => <li key={x.k} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: x.col }} />{x.name}<span className="ml-auto font-mono text-xs text-muted">{fmt(x.sum)} · {Math.round((x.sum / total) * 100)}%</span></li>)}</ul>
        </>
      )}
      {mine.length > 0 && (
        <ul className="mt-4 max-h-60 space-y-1 overflow-auto text-sm">
          {[...mine].reverse().slice(0, 30).map((e) => (
            <li key={e.id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-1.5">
              <span className="font-mono text-[11px] text-muted">{e.d.slice(5)}</span>
              <span className="min-w-0 flex-1 truncate">{tr(...(CATS.find((x) => x[0] === e.c)!.slice(1) as [string, string]))}{e.n ? ` · ${e.n}` : ''}</span>
              <span className="font-mono">{fmt(e.v)}</span>
              <button className="icon-btn !h-6 !w-6 hover:!text-danger" aria-label="delete" onClick={() => save(list.filter((x) => x.id !== e.id))}><Trash2 size={12} /></button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function Deals() {
  const { tr } = useApp();
  const [p, setP] = useState('500000');
  const [d, setD] = useState('20');
  const [vat, setVat] = useState('8');
  const [tip, setTip] = useState('10');
  const price = num(p), after = price * (1 - num(d) / 100), withVat = after * (1 + num(vat) / 100);
  return (
    <Section title={tr('Giảm giá, VAT và tiền tip', 'Discount, VAT and tip')}>
      <div className="grid gap-3 sm:grid-cols-4">
        <In label={tr('Giá gốc', 'Price')} value={p} onChange={setP} />
        <In label={tr('Giảm', 'Discount')} value={d} onChange={setD} suffix="%" />
        <In label="VAT" value={vat} onChange={setVat} suffix="%" />
        <In label="Tip" value={tip} onChange={setTip} suffix="%" />
      </div>
      <div className="mt-3">
        <Row label={tr('Sau giảm giá', 'After discount')} value={fmt(after)} />
        <Row label={tr('Tiết kiệm', 'You save')} value={fmt(price - after)} />
        <Row label={tr('Sau VAT', 'After VAT')} value={fmt(withVat)} />
        <Row label={tr('Cộng tip', 'Plus tip')} value={fmt(withVat * (1 + num(tip) / 100))} />
      </div>
    </Section>
  );
}

export default function Money() {
  return (
    <>
      <Expenses />
      <Deals />
    </>
  );
}
