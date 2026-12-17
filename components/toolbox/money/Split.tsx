'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Plus, Trash2, X } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { fmt, ls, uid } from '../kit';
import { parseMoney, splitBill, type SplitExp } from '@/lib/fin';
import { M } from './shared';

type Exp = SplitExp & { id: string; note: string };

export default function Split() {
  const { tr } = useApp();
  const [people, setPeople] = useState<string[]>([]);
  const [exps, setExps] = useState<Exp[]>([]);
  const [np, setNp] = useState('');
  const [payer, setPayer] = useState('');
  const [amt, setAmt] = useState('');
  const [note, setNote] = useState('');
  const [who, setWho] = useState<string[]>([]);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => { setPeople(ls.get('bc_fin_split_p', [])); setExps(ls.get('bc_fin_split_e', [])); }, []);
  const persist = (p: string[], e: Exp[]) => { setPeople(p); setExps(e); ls.set('bc_fin_split_p', p); ls.set('bc_fin_split_e', e); };

  const addPerson = () => {
    const n = np.trim().slice(0, 20);
    if (!n || people.includes(n) || people.length >= 20) return;
    persist([...people, n], exps); setNp('');
  };
  const removePerson = (p: string) => persist(people.filter((x) => x !== p), exps.filter((e) => e.payer !== p).map((e) => ({ ...e, for: e.for.filter((x) => x !== p) })).filter((e) => e.for.length));
  const addExp = () => {
    setErr('');
    const v = parseMoney(amt);
    const forW = who.length ? who : people;
    if (!payer) { setErr(tr('Chọn người trả tiền', 'Pick who paid')); return; }
    if (!(v > 0)) { setErr(tr('Số tiền không hợp lệ (vd: 450k)', 'Invalid amount')); return; }
    persist(people, [...exps, { id: uid(), payer, v, for: forW, note: note.trim().slice(0, 40) }]);
    setAmt(''); setNote(''); setWho([]);
  };

  const r = splitBill(people, exps);
  const total = exps.reduce((a, e) => a + e.v, 0);
  const summary = [
    tr('Chia tiền nhóm', 'Group split'),
    ...exps.map((e) => `• ${e.note || tr('Khoản chi', 'Expense')}: ${fmt(e.v)}đ (${e.payer} trả, chia ${e.for.length} người)`),
    '',
    ...(r.payments.length ? r.payments.map((p) => `→ ${p.from} chuyển ${p.to} ${fmt(p.v)}đ`) : [tr('Không ai nợ ai.', 'All settled.')]),
  ].join('\n');
  const copy = () => navigator.clipboard?.writeText(summary).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => {});

  return (
    <Section title={tr('Chia tiền nhóm', 'Split the bill')} hint={tr('Ăn chung, đi chơi chung: ghi ai trả, chia cho ai, app tính ra ai chuyển ai bao nhiêu với ít lần chuyển nhất. Dữ liệu lưu trên máy bạn.', 'Who paid, who shares it; get the fewest transfers to settle.')}>
      <div className="flex flex-wrap items-center gap-2">
        {people.map((p) => <span key={p} className="chip">{p}<button className="ml-1 text-muted hover:text-red-600" onClick={() => removePerson(p)} aria-label="remove"><X size={12} /></button></span>)}
        <input className="input w-36" placeholder={tr('Thêm người…', 'Add person…')} value={np} maxLength={20} onChange={(e) => setNp(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addPerson(); }} />
        <button className="btn" onClick={addPerson}><Plus size={14} /></button>
      </div>

      {people.length >= 2 && (
        <div className="mt-4 rounded-xl border border-line p-3">
          <div className="mb-2 text-sm font-medium">{tr('Thêm khoản chi', 'Add expense')}</div>
          <div className="grid gap-2 sm:grid-cols-4">
            <select className="input" value={payer} onChange={(e) => setPayer(e.target.value)}><option value="">{tr('Ai trả?', 'Who paid?')}</option>{people.map((p) => <option key={p}>{p}</option>)}</select>
            <input className="input" placeholder={tr('Số tiền (450k)', 'Amount')} value={amt} onChange={(e) => setAmt(e.target.value)} />
            <input className="input sm:col-span-2" placeholder={tr('Nội dung (vd: lẩu)', 'Note')} value={note} maxLength={40} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
            <span className="text-xs text-muted">{tr('Chia cho (bỏ trống = tất cả):', 'Shared by (empty = everyone):')}</span>
            {people.map((p) => <label key={p} className="flex items-center gap-1"><input type="checkbox" checked={who.includes(p)} onChange={() => setWho(who.includes(p) ? who.filter((x) => x !== p) : [...who, p])} />{p}</label>)}
          </div>
          <button className="btn btn-primary mt-2" onClick={addExp}>{tr('Thêm khoản', 'Add')}</button>
          {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
        </div>
      )}

      {exps.length > 0 && (
        <>
          <ul className="mt-4 divide-y divide-line rounded-xl border border-line text-sm">
            {exps.map((e) => (
              <li key={e.id} className="flex items-center gap-2 px-3 py-2">
                <span className="min-w-0 flex-1 truncate">{e.note || tr('Khoản chi', 'Expense')} <span className="text-xs text-muted">· {e.payer} {tr('trả', 'paid')} · {tr('chia', 'for')} {e.for.length}</span></span>
                <M v={e.v} />
                <button className="text-muted hover:text-red-600" aria-label="delete" onClick={() => persist(people, exps.filter((x) => x.id !== e.id))}><Trash2 size={14} /></button>
              </li>
            ))}
          </ul>
          <div className="mt-4 rounded-xl border border-primary/40 p-3 text-sm">
            <div className="mb-1 font-medium">{tr('Kết quả', 'Result')} · {tr('tổng chi', 'total')} <M v={total} /></div>
            {r.payments.length === 0 ? <p className="text-muted">{tr('Không ai nợ ai.', 'All settled.')}</p> : (
              <ul className="space-y-1">{r.payments.map((p, i) => <li key={i}>💸 <b>{p.from}</b> {tr('chuyển cho', 'pays')} <b>{p.to}</b> <M v={p.v} /></li>)}</ul>
            )}
            <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted">
              {people.map((p) => <span key={p} className="chip">{p}: {r.balances[p] >= 0 ? '+' : '−'}{fmt(Math.abs(r.balances[p]))}đ</span>)}
            </div>
            <div className="mt-3 flex gap-2">
              <button className="btn" onClick={copy}>{copied ? <Check size={14} /> : <Copy size={14} />} {tr('Chép kết quả để gửi nhóm', 'Copy result')}</button>
              <button className="btn" onClick={() => persist(people, [])}>{tr('Làm lại từ đầu (giữ danh sách người)', 'Clear expenses')}</button>
            </div>
          </div>
        </>
      )}
    </Section>
  );
}
