'use client';

import { useMemo, useState } from 'react';
import { ArrowRightLeft, Plus, Star, Trash2 } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { fmt, uid } from '../kit';
import { netWorth, parseMoney, walletBalances, type Wallet } from '@/lib/fin';
import { M, Stat, useFin } from './shared';

const KINDS: [Wallet['kind'], string, string][] = [['cash', 'Tiền mặt', 'Cash'], ['bank', 'Ngân hàng', 'Bank'], ['ewallet', 'Ví điện tử', 'E-wallet'], ['other', 'Khác', 'Other']];
const CURS = ['VND', 'USD', 'EUR', 'JPY', 'KRW', 'GBP', 'AUD', 'SGD', 'CNY', 'THB'];

export default function Wallets() {
  const { tr } = useApp();
  const { d, save } = useFin();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<Wallet['kind']>('bank');
  const [cur, setCur] = useState('VND');
  const [open, setOpen] = useState('');
  const [rate, setRate] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [vFrom, setVFrom] = useState('');
  const [vTo, setVTo] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [askDel, setAskDel] = useState('');

  const defId = d ? d.defW || d.wallets[0]?.id || '' : '';
  const bal = useMemo(() => (d ? walletBalances(d.wallets, d.tx, d.meta, d.xfers, defId) : {}), [d, defId]);
  if (!d) return <p className="text-sm text-muted">…</p>;
  const nw = netWorth(d.wallets, bal, d.goals, d.debts);
  const wName = (id: string) => d.wallets.find((w) => w.id === id)?.name || '?';
  const wCur = (id: string) => d.wallets.find((w) => w.id === id)?.cur || 'VND';

  const starter = () => {
    const ws: Wallet[] = [
      { id: uid(), name: 'Tiền mặt', kind: 'cash', cur: 'VND', open: 0, rate: 1 },
      { id: uid(), name: 'Tài khoản ngân hàng', kind: 'bank', cur: 'VND', open: 0, rate: 1 },
    ];
    save('wallets', ws);
    save('defW', ws[0].id);
  };
  const add = () => {
    setErr('');
    const o = open.trim() ? parseMoney(open) : 0;
    const r = cur === 'VND' ? 1 : parseMoney(rate);
    if (!name.trim()) { setErr(tr('Nhập tên ví', 'Enter a name')); return; }
    if (Number.isNaN(o)) { setErr(tr('Số dư đầu không hợp lệ', 'Invalid opening balance')); return; }
    if (cur !== 'VND' && !(r > 0)) { setErr(tr('Nhập tỷ giá (1 đơn vị = bao nhiêu VND)', 'Enter the rate (VND per 1 unit)')); return; }
    const w: Wallet = { id: uid(), name: name.trim().slice(0, 30), kind, cur, open: o, rate: r };
    save('wallets', [...d.wallets, w]);
    if (!d.defW && cur === 'VND') save('defW', w.id);
    setName(''); setOpen(''); setRate('');
  };
  const del = (id: string) => {
    save('wallets', d.wallets.filter((w) => w.id !== id));
    save('xfers', d.xfers.filter((x) => x.from !== id && x.to !== id));
    if (d.defW === id) save('defW', '');
    setAskDel('');
  };
  const setRateOf = (id: string, v: string) => {
    const r = parseMoney(v);
    if (r > 0) save('wallets', d.wallets.map((w) => (w.id === id ? { ...w, rate: r } : w)));
  };
  const transfer = () => {
    setErr('');
    const a = parseMoney(vFrom);
    const b = wCur(from) === wCur(to) ? a : parseMoney(vTo);
    if (!from || !to || from === to) { setErr(tr('Chọn hai ví khác nhau', 'Pick two different wallets')); return; }
    if (!(a > 0) || !(b > 0)) { setErr(tr('Số tiền không hợp lệ', 'Invalid amount')); return; }
    save('xfers', [...d.xfers, { id: uid(), d: d.today, from, to, v: a, vTo: b, n: note.trim().slice(0, 60) }]);
    setVFrom(''); setVTo(''); setNote('');
  };

  return (
    <>
      <Section title={tr('Ví và tài khoản', 'Wallets')} hint={tr('Chia tiền của bạn thành nhiều ví: tiền mặt, ngân hàng, ví điện tử, ngoại tệ. Giao dịch chưa gán ví sẽ tính vào ví mặc định (ngôi sao). Gán ví cho giao dịch ở tab “Giao dịch+”.', 'Split your money into wallets. Unassigned transactions go to the default wallet (star).')}>
        {d.wallets.length === 0 ? (
          <div className="flex flex-wrap items-center gap-3"><p className="text-sm text-muted">{tr('Bạn chưa có ví nào.', 'No wallets yet.')}</p><button className="btn btn-primary" onClick={starter}>{tr('Tạo sẵn Tiền mặt + Ngân hàng', 'Create Cash + Bank')}</button></div>
        ) : (
          <>
            <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <Stat label={tr('Tổng tiền trong ví (quy VND)', 'Total in wallets (VND)')}><M v={nw.cash} /></Stat>
              <Stat label={tr('Tài sản ròng', 'Net worth')}><M v={nw.total} sign /></Stat>
            </div>
            <ul className="space-y-2">
              {d.wallets.map((w) => (
                <li key={w.id} className="rounded-xl border border-line p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {w.cur === 'VND' && <button aria-label="default" onClick={() => save('defW', w.id)} className={w.id === defId ? 'text-primary' : 'text-muted'}><Star size={16} fill={w.id === defId ? 'currentColor' : 'none'} /></button>}
                    <span className="font-medium">{w.name}</span>
                    <span className="chip">{tr(KINDS.find((k) => k[0] === w.kind)![1], KINDS.find((k) => k[0] === w.kind)![2])}</span>
                    <span className="chip">{w.cur}</span>
                    <span className="ml-auto text-base font-semibold">{w.cur === 'VND' ? <M v={bal[w.id] || 0} /> : <>{fmt(bal[w.id] || 0, 2)} {w.cur}</>}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
                    {w.cur !== 'VND' && <label className="flex items-center gap-1">{tr('Tỷ giá', 'Rate')} 1 {w.cur} = <input className="input !h-7 w-24 !text-xs" defaultValue={String(w.rate)} onBlur={(e) => setRateOf(w.id, e.target.value)} /> VND ≈ <M v={(bal[w.id] || 0) * w.rate} /></label>}
                    {askDel === w.id ? <><button className="btn btn-danger !h-7" onClick={() => del(w.id)}>{tr('Xoá ví và các lần chuyển liên quan', 'Delete wallet and its transfers')}</button><button className="btn !h-7" onClick={() => setAskDel('')}>{tr('Huỷ', 'Cancel')}</button></> : <button className="ml-auto hover:text-red-600" onClick={() => setAskDel(w.id)}><Trash2 size={14} /></button>}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}

        <div className="mt-4 rounded-xl border border-line p-3">
          <div className="mb-2 text-sm font-medium"><Plus size={14} className="mr-1 inline" />{tr('Thêm ví', 'Add wallet')}</div>
          <div className="grid gap-2 sm:grid-cols-3">
            <input className="input" placeholder={tr('Tên ví (vd: MB, USD tiết kiệm)', 'Name')} value={name} maxLength={30} onChange={(e) => setName(e.target.value)} />
            <select className="input" value={kind} onChange={(e) => setKind(e.target.value as Wallet['kind'])}>{KINDS.map((k) => <option key={k[0]} value={k[0]}>{tr(k[1], k[2])}</option>)}</select>
            <select className="input" value={cur} onChange={(e) => setCur(e.target.value)}>{CURS.map((c) => <option key={c}>{c}</option>)}</select>
            <input className="input" placeholder={tr('Số dư hiện có', 'Opening balance')} value={open} onChange={(e) => setOpen(e.target.value)} />
            {cur !== 'VND' && <input className="input" placeholder={tr(`1 ${cur} = ? VND (vd: 25000)`, `VND per 1 ${cur}`)} value={rate} onChange={(e) => setRate(e.target.value)} />}
            <button className="btn btn-primary" onClick={add}>{tr('Thêm ví', 'Add')}</button>
          </div>
          {cur !== 'VND' && <p className="mt-2 text-xs text-muted">{tr('Ví ngoại tệ chỉ nhận tiền bằng cách “chuyển giữa ví”. Tỷ giá bạn nhập tay và dùng để quy ra VND khi tính tài sản.', 'Foreign wallets get money via transfers. The rate is manual.')}</p>}
        </div>
        {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
      </Section>

      {d.wallets.length >= 2 && (
        <Section title={tr('Chuyển tiền giữa các ví', 'Transfer between wallets')} hint={tr('Chuyển nội bộ không tính là thu hay chi (ví dụ rút tiền mặt, đổi ngoại tệ).', 'Internal transfers are not income or spending.')}>
          <div className="grid gap-2 sm:grid-cols-4">
            <select className="input" value={from} onChange={(e) => setFrom(e.target.value)}><option value="">{tr('Từ ví…', 'From…')}</option>{d.wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
            <select className="input" value={to} onChange={(e) => setTo(e.target.value)}><option value="">{tr('Đến ví…', 'To…')}</option>{d.wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
            <input className="input" placeholder={tr(`Số tiền (${from ? wCur(from) : ''})`, 'Amount')} value={vFrom} onChange={(e) => setVFrom(e.target.value)} />
            {from && to && wCur(from) !== wCur(to) ? <input className="input" placeholder={tr(`Nhận được (${wCur(to)})`, 'Received')} value={vTo} onChange={(e) => setVTo(e.target.value)} /> : <input className="input" placeholder={tr('Ghi chú', 'Note')} value={note} onChange={(e) => setNote(e.target.value)} />}
          </div>
          <button className="btn btn-primary mt-2" onClick={transfer}><ArrowRightLeft size={14} /> {tr('Chuyển', 'Transfer')}</button>
          {d.xfers.length > 0 && (
            <ul className="mt-3 divide-y divide-line rounded-lg border border-line text-sm">
              {[...d.xfers].reverse().slice(0, 15).map((x) => (
                <li key={x.id} className="flex items-center gap-2 px-3 py-2">
                  <span className="text-xs text-muted">{x.d.slice(8, 10)}/{x.d.slice(5, 7)}</span>
                  <span className="min-w-0 flex-1 truncate">{wName(x.from)} → {wName(x.to)}{x.n && <span className="text-muted"> · {x.n}</span>}</span>
                  <span className="tabular-nums">{fmt(x.v, 2)} {wCur(x.from)}{wCur(x.from) !== wCur(x.to) && <> → {fmt(x.vTo, 2)} {wCur(x.to)}</>}</span>
                  <button className="text-muted hover:text-red-600" aria-label="delete" onClick={() => save('xfers', d.xfers.filter((y) => y.id !== x.id))}><Trash2 size={14} /></button>
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}
    </>
  );
}
