'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, LogOut, Plus, RefreshCw, Trash2, UserPlus, X } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { api } from '@/lib/client/api';
import { fmt } from './kit';
import { parseMoney } from './Finance';

type Fund = { id: string; name: string; kind: string; target: number; note: string; pay_info: string; code: string; role: 'owner' | 'member'; members: number; balance: number; pending: number };
type Member = { user_id: string; role: string; display_name: string; contributed: number };
type Entry = { id: string; kind: 'in' | 'out'; amount: number; note: string; source: 'manual' | 'bank'; confirmed: boolean; user_id: string | null; display_name: string | null; day: string };
type Detail = { fund: { id: string; name: string; kind: string; target: number; note: string; payInfo: string; code: string; role: 'owner' | 'member'; inviteCode?: string }; members: Member[]; entries: Entry[]; me: string };

const KINDS: [string, string, string][] = [
  ['saving', 'Tiết kiệm theo mục tiêu', 'Savings goal'],
  ['shared', 'Quỹ chung (nhóm, gia đình)', 'Shared fund (group, family)'],
  ['emergency', 'Quỹ khẩn cấp', 'Emergency fund'],
  ['invest', 'Đầu tư / chứng chỉ quỹ (nhập tay)', 'Investment (manual)'],
  ['other', 'Quỹ khác / ví', 'Other / wallet'],
];

export default function Funds() {
  const { tr } = useApp();
  const [funds, setFunds] = useState<Fund[] | null>(null);
  const [open, setOpen] = useState('');
  const [det, setDet] = useState<Detail | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [copied, setCopied] = useState('');
  // tạo quỹ
  const [adding, setAdding] = useState(false);
  const [nName, setNName] = useState('');
  const [nKind, setNKind] = useState('saving');
  const [nTarget, setNTarget] = useState('');
  const [nPay, setNPay] = useState('');
  // tham gia
  const [joinCode, setJoinCode] = useState('');
  // ghi khoản
  const [eKind, setEKind] = useState<'in' | 'out'>('in');
  const [eAmt, setEAmt] = useState('');
  const [eNote, setENote] = useState('');
  const [payEdit, setPayEdit] = useState('');
  const [ask, setAsk] = useState('');

  const fail = (e: any) => { setMsg(''); setErr(e?.message || 'Lỗi'); };
  const kindName = (k: string) => { const f = KINDS.find((x) => x[0] === k); return f ? tr(f[1], f[2]) : k; };
  const copy = (k: string, v: string) => { navigator.clipboard?.writeText(v).then(() => { setCopied(k); setTimeout(() => setCopied(''), 1500); }).catch(() => {}); };

  const loadList = useCallback(async () => {
    try { setFunds((await api<{ items: Fund[] }>('/api/funds')).items); } catch (e: any) { setFunds([]); if (e?.status && e.status !== 401) setErr(e.message); }
  }, []);
  const loadDetail = useCallback(async (id: string) => {
    try { const d = await api<Detail>(`/api/funds/${id}`); setDet(d); setPayEdit(d.fund.payInfo); } catch (e: any) { fail(e); }
  }, []);
  useEffect(() => { loadList(); }, [loadList]);
  useEffect(() => { if (open) loadDetail(open); else setDet(null); }, [open, loadDetail]);
  const refresh = () => { loadList(); if (open) loadDetail(open); };

  const create = async () => {
    setErr(''); setMsg('');
    const t = nTarget.trim() ? parseMoney(nTarget) : 0;
    if (Number.isNaN(t)) { setErr(tr('Mục tiêu không hợp lệ (vd: 5tr, 2.000.000)', 'Invalid target (e.g. 5m, 2,000,000)')); return; }
    try {
      const r = await api<{ item: Fund }>('/api/funds', { body: { name: nName, kind: nKind, target: t, payInfo: nPay } });
      setAdding(false); setNName(''); setNTarget(''); setNPay('');
      await loadList(); setOpen(r.item.id);
    } catch (e: any) { fail(e); }
  };
  const join = async () => {
    setErr(''); setMsg('');
    try {
      const r = await api<{ id: string; name: string }>('/api/funds/join', { body: { code: joinCode } });
      setJoinCode(''); setMsg(tr(`Đã tham gia quỹ “${r.name}”.`, `Joined “${r.name}”.`));
      await loadList(); setOpen(r.id);
    } catch (e: any) { fail(e); }
  };
  const addEntry = async () => {
    if (!det) return;
    setErr(''); setMsg('');
    const v = parseMoney(eAmt);
    if (!Number.isFinite(v) || v <= 0) { setErr(tr('Số tiền không hợp lệ (vd: 500k, 1,5tr)', 'Invalid amount (e.g. 500k, 1.5m)')); return; }
    try {
      const r = await api<{ item: { confirmed: boolean } }>(`/api/funds/${det.fund.id}/entries`, { body: { kind: eKind, amount: v, note: eNote } });
      setEAmt(''); setENote('');
      if (!r.item.confirmed) setMsg(tr('Đã ghi. Khoản góp sẽ tính vào quỹ sau khi chủ quỹ xác nhận.', 'Saved. It counts once the owner confirms.'));
      refresh();
    } catch (e: any) { fail(e); }
  };
  const confirmEntry = async (eid: string) => { try { await api(`/api/funds/${open}/entries/${eid}`, { method: 'POST' }); refresh(); } catch (e: any) { fail(e); } };
  const delEntry = async (eid: string) => { try { await api(`/api/funds/${open}/entries/${eid}`, { method: 'DELETE' }); refresh(); } catch (e: any) { fail(e); } };
  const savePay = async () => { try { await api(`/api/funds/${open}`, { method: 'PATCH', body: { payInfo: payEdit } }); setMsg(tr('Đã lưu thông tin nhận tiền.', 'Saved.')); refresh(); } catch (e: any) { fail(e); } };
  const rotateInvite = async () => { try { await api(`/api/funds/${open}`, { method: 'PATCH', body: { rotateInvite: true } }); refresh(); } catch (e: any) { fail(e); } };
  const kick = async (uid: string) => { try { await api(`/api/funds/${open}/members?user=${uid}`, { method: 'DELETE' }); refresh(); } catch (e: any) { fail(e); } };
  const leave = async () => { try { await api(`/api/funds/${open}/members`, { method: 'DELETE' }); setOpen(''); setAsk(''); loadList(); } catch (e: any) { fail(e); } };
  const delFund = async () => { try { await api(`/api/funds/${open}`, { method: 'DELETE' }); setOpen(''); setAsk(''); loadList(); } catch (e: any) { fail(e); } };

  const Bar = ({ f }: { f: { balance: number; target: number } }) => {
    if (!f.target) return null;
    const pct = Math.max(0, Math.min(100, (f.balance / f.target) * 100));
    return (
      <div className="mt-2">
        <div className="h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} /></div>
        <div className="mt-1 text-xs text-muted">{Math.round(pct)}% · {tr('mục tiêu', 'goal')} {fmt(f.target)}đ</div>
      </div>
    );
  };

  const owner = det?.fund.role === 'owner';
  const balance = det ? det.entries.filter((e) => e.confirmed).reduce((a, e) => a + (e.kind === 'in' ? e.amount : -e.amount), 0) : 0;
  const listBal = funds?.find((f) => f.id === open)?.balance ?? balance;

  return (
    <Section
      title={tr('Quỹ tiền', 'Funds')}
      hint={tr(
        'Tạo nhiều quỹ (tiết kiệm, quỹ chung, khẩn cấp, đầu tư...). Mời người khác bằng mã để cùng góp. BaoChat chỉ ghi sổ, không giữ hay chuyển tiền: mọi khoản tiền vẫn nằm ở tài khoản thật của các bạn.',
        'Create as many funds as you like and invite others by code to contribute. BaoChat only keeps the books; it never holds or moves money.',
      )}
    >
      {err && <p className="mb-3 rounded-lg border border-line px-3 py-2 text-sm text-red-600">{err}</p>}
      {msg && <p className="mb-3 rounded-lg border border-line px-3 py-2 text-sm">{msg}</p>}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button className="btn btn-primary" onClick={() => setAdding((v) => !v)}><Plus size={14} /> {tr('Tạo quỹ mới', 'New fund')}</button>
        <div className="flex items-center gap-2">
          <input className="input w-36 uppercase" placeholder={tr('Mã mời 8 ký tự', '8-char invite')} value={joinCode} maxLength={8} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} />
          <button className="btn" onClick={join} disabled={joinCode.length !== 8}><UserPlus size={14} /> {tr('Tham gia', 'Join')}</button>
        </div>
      </div>

      {adding && (
        <div className="mb-4 grid gap-2 rounded-xl border border-line p-3 sm:grid-cols-2">
          <input className="input" placeholder={tr('Tên quỹ (vd: Du lịch Đà Lạt)', 'Fund name')} value={nName} maxLength={60} onChange={(e) => setNName(e.target.value)} />
          <select className="input" value={nKind} onChange={(e) => setNKind(e.target.value)}>{KINDS.map((k) => <option key={k[0]} value={k[0]}>{tr(k[1], k[2])}</option>)}</select>
          <input className="input" placeholder={tr('Mục tiêu (tuỳ chọn, vd: 10tr)', 'Goal (optional)')} value={nTarget} onChange={(e) => setNTarget(e.target.value)} />
          <input className="input" placeholder={tr('Nơi nhận tiền để mọi người chuyển (tuỳ chọn)', 'Where others should send money (optional)')} value={nPay} maxLength={200} onChange={(e) => setNPay(e.target.value)} />
          <div className="flex gap-2 sm:col-span-2">
            <button className="btn btn-primary" onClick={create} disabled={!nName.trim()}>{tr('Tạo quỹ', 'Create')}</button>
            <button className="btn" onClick={() => setAdding(false)}>{tr('Huỷ', 'Cancel')}</button>
          </div>
        </div>
      )}

      {funds && !funds.length && <p className="text-sm text-muted">{tr('Bạn chưa có quỹ nào. Bấm “Tạo quỹ mới” hoặc nhập mã mời để tham gia quỹ của người khác.', 'No funds yet. Create one or join with an invite code.')}</p>}

      <ul className="space-y-2">
        {funds?.map((f) => (
          <li key={f.id} className={`rounded-xl border p-3 ${open === f.id ? 'border-primary/60' : 'border-line'}`}>
            <button className="block w-full text-left" onClick={() => { setOpen(open === f.id ? '' : f.id); setErr(''); setMsg(''); setAsk(''); }}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{f.name}</span>
                <span className="chip">{kindName(f.kind)}</span>
                {f.role === 'owner' && <span className="chip">{tr('Chủ quỹ', 'Owner')}</span>}
                {f.pending > 0 && f.role === 'owner' && <span className="chip">{f.pending} {tr('chờ xác nhận', 'pending')}</span>}
                <span className="ml-auto text-sm tabular-nums">{fmt(f.balance)}đ · {f.members} {tr('người', 'people')}</span>
              </div>
              <Bar f={f} />
            </button>

            {open === f.id && det && (
              <div className="mt-3 space-y-4 border-t border-line pt-3">
                {det.fund.note && <p className="text-sm text-muted">{det.fund.note}</p>}

                <div className="rounded-lg bg-bg p-3 text-sm leading-6">
                  <div className="font-medium">{tr('Cách góp quỹ bằng chuyển khoản', 'Contribute by bank transfer')}</div>
                  <p className="text-muted">
                    {det.fund.payInfo ? <>{tr('Chuyển tới: ', 'Send to: ')}<b className="text-ink">{det.fund.payInfo}</b>. </> : <>{tr('Chủ quỹ chưa ghi nơi nhận tiền. ', 'The owner has not added payment details. ')}</>}
                    {tr('Ghi mã này vào nội dung chuyển khoản: ', 'Put this code in the transfer note: ')}
                    <button className="inline-flex items-center gap-1 font-mono font-semibold text-ink" onClick={() => copy('code', det.fund.code)}>{det.fund.code} {copied === 'code' ? <Check size={12} /> : <Copy size={12} />}</button>
                  </p>
                  <p className="text-xs text-muted">{tr('Nếu chủ quỹ đã liên kết ngân hàng, khoản chuyển có mã trên sẽ tự được ghi vào quỹ. Nếu không, hãy tự ghi khoản góp bên dưới để chủ quỹ xác nhận.', 'If the owner linked their bank, transfers with this code are recorded automatically. Otherwise log your contribution below for the owner to confirm.')}</p>
                </div>

                {owner && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <div className="label">{tr('Mã mời thành viên', 'Invite code')}</div>
                      <div className="flex items-center gap-2">
                        <code className="rounded-lg border border-line bg-bg px-3 py-1.5 font-mono tracking-widest">{det.fund.inviteCode}</code>
                        <button className="btn" onClick={() => copy('inv', det.fund.inviteCode || '')}>{copied === 'inv' ? <Check size={14} /> : <Copy size={14} />}</button>
                        <button className="btn" onClick={rotateInvite} aria-label="rotate"><RefreshCw size={14} /></button>
                      </div>
                    </div>
                    <div>
                      <div className="label">{tr('Nơi nhận tiền (hiện cho mọi thành viên)', 'Payment details (shown to members)')}</div>
                      <div className="flex gap-2">
                        <input className="input" value={payEdit} maxLength={200} onChange={(e) => setPayEdit(e.target.value)} placeholder="MB 0123456789 - NGUYEN VAN A" />
                        <button className="btn" onClick={savePay} disabled={payEdit === det.fund.payInfo}>{tr('Lưu', 'Save')}</button>
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <div className="label">{tr('Thành viên', 'Members')} ({det.members.length})</div>
                  <ul className="divide-y divide-line rounded-lg border border-line text-sm">
                    {det.members.map((m) => (
                      <li key={m.user_id} className="flex items-center gap-2 px-3 py-2">
                        <span className="font-medium">{m.display_name}</span>
                        {m.role === 'owner' && <span className="chip">{tr('Chủ quỹ', 'Owner')}</span>}
                        {m.user_id === det.me && <span className="chip">{tr('Bạn', 'You')}</span>}
                        <span className="ml-auto tabular-nums text-muted">{fmt(m.contributed)}đ</span>
                        {owner && m.role !== 'owner' && <button className="text-muted hover:text-red-600" onClick={() => kick(m.user_id)} aria-label="remove"><X size={14} /></button>}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <div className="label">{owner ? tr('Ghi thu / chi', 'Add income / expense') : tr('Ghi khoản mình đã góp', 'Log my contribution')}</div>
                  <div className="flex flex-wrap gap-2">
                    {owner && (
                      <select className="input w-28" value={eKind} onChange={(e) => setEKind(e.target.value as 'in' | 'out')}>
                        <option value="in">{tr('Thu vào', 'In')}</option><option value="out">{tr('Chi ra', 'Out')}</option>
                      </select>
                    )}
                    <input className="input w-36" inputMode="decimal" placeholder={tr('Số tiền (500k, 1,5tr)', 'Amount')} value={eAmt} onChange={(e) => setEAmt(e.target.value)} />
                    <input className="input min-w-[10rem] flex-1" placeholder={tr('Ghi chú', 'Note')} value={eNote} maxLength={200} onChange={(e) => setENote(e.target.value)} />
                    <button className="btn btn-primary" onClick={addEntry} disabled={!eAmt.trim()}>{tr('Ghi', 'Add')}</button>
                  </div>
                  {owner && eKind === 'out' && <p className="mt-1 text-xs text-muted">{tr('Số dư hiện tại: ', 'Balance: ')}{fmt(listBal)}đ</p>}
                </div>

                <div>
                  <div className="label">{tr('Lịch sử', 'History')}</div>
                  {!det.entries.length && <p className="text-sm text-muted">{tr('Chưa có khoản nào.', 'Nothing yet.')}</p>}
                  <ul className="divide-y divide-line rounded-lg border border-line text-sm">
                    {det.entries.map((e) => (
                      <li key={e.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                        <span className="text-xs text-muted">{e.day.slice(8, 10)}/{e.day.slice(5, 7)}</span>
                        <span className="font-medium">{e.display_name || (e.source === 'bank' ? tr('Chuyển khoản', 'Bank transfer') : '—')}</span>
                        {e.source === 'bank' && <span className="chip">{tr('tự ghi nhận', 'auto')}</span>}
                        {!e.confirmed && <span className="chip">{tr('chờ xác nhận', 'pending')}</span>}
                        {e.note && <span className="min-w-0 flex-1 truncate text-muted">{e.note}</span>}
                        <span className={`ml-auto tabular-nums ${e.kind === 'in' ? 'text-emerald-600' : 'text-red-600'}`}>{e.kind === 'in' ? '+' : '−'}{fmt(e.amount)}đ</span>
                        {owner && !e.confirmed && <button className="btn" onClick={() => confirmEntry(e.id)}><Check size={14} /> {tr('Xác nhận', 'Confirm')}</button>}
                        {(owner || (e.user_id === det.me && !e.confirmed)) && <button className="text-muted hover:text-red-600" onClick={() => delEntry(e.id)} aria-label="delete"><Trash2 size={14} /></button>}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap gap-2">
                  {owner ? (
                    ask === 'del' ? (
                      <>
                        <button className="btn btn-danger" onClick={delFund}>{tr('Xoá hẳn quỹ này (không khôi phục được)', 'Delete this fund for good')}</button>
                        <button className="btn" onClick={() => setAsk('')}>{tr('Huỷ', 'Cancel')}</button>
                      </>
                    ) : <button className="btn" onClick={() => setAsk('del')}><Trash2 size={14} /> {tr('Xoá quỹ', 'Delete fund')}</button>
                  ) : ask === 'leave' ? (
                    <>
                      <button className="btn btn-danger" onClick={leave}>{tr('Rời quỹ', 'Leave fund')}</button>
                      <button className="btn" onClick={() => setAsk('')}>{tr('Huỷ', 'Cancel')}</button>
                    </>
                  ) : <button className="btn" onClick={() => setAsk('leave')}><LogOut size={14} /> {tr('Rời quỹ', 'Leave')}</button>}
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}
