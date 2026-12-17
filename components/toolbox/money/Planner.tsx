'use client';

import { useEffect, useMemo, useState } from 'react';
import { Bell, Plus } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { fmt, ls, uid } from '../kit';
import { catInfo, debtPlan, detectRecurring, goalPlan, parseMoney, reminders, type DebtIn, type Rec } from '@/lib/fin';
import { M, Stat, useFin } from './shared';

const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
type DebtRow = { id: string; name: string; bal: string; apr: string; min: string };

export default function Planner() {
  const { tr } = useApp();
  const { d, save } = useFin();
  const [notif, setNotif] = useState<'on' | 'off' | 'denied' | 'na'>('off');
  const [rows, setRows] = useState<DebtRow[]>([]);
  const [extra, setExtra] = useState('0');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    setRows(ls.get<DebtRow[]>('bc_fin_debtplan', [{ id: uid(), name: '', bal: '', apr: '', min: '' }]));
    setExtra(ls.get<string>('bc_fin_debtextra', '0'));
    if (typeof Notification === 'undefined') setNotif('na');
    else setNotif(Notification.permission === 'denied' ? 'denied' : Notification.permission === 'granted' && ls.get('bc_fin_notif', false) ? 'on' : 'off');
  }, []);
  const persist = (r: DebtRow[], e = extra) => { setRows(r); setExtra(e); ls.set('bc_fin_debtplan', r); ls.set('bc_fin_debtextra', e); };

  const sugg = useMemo(() => (d ? detectRecurring(d.tx, d.recs) : []), [d]);
  const rem = useMemo(() => (d ? reminders(d.recs, d.debts, d.today, 14) : []), [d]);
  const inputs: DebtIn[] = rows.map((r) => ({ name: r.name.trim() || '—', bal: parseMoney(r.bal), apr: Number(r.apr.replace(',', '.')) || 0, min: parseMoney(r.min) })).filter((x) => x.bal > 0 && x.min > 0);
  const ex = parseMoney(extra) || 0;
  const plans = useMemo(() => (inputs.length ? { sn: debtPlan(inputs, ex, 'snowball'), av: debtPlan(inputs, ex, 'avalanche') } : null), [rows, extra]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d) return <p className="text-sm text-muted">…</p>;

  const enableNotif = async () => {
    if (typeof Notification === 'undefined') return;
    const p = await Notification.requestPermission();
    if (p === 'granted') { ls.set('bc_fin_notif', true); setNotif('on'); } else setNotif(p === 'denied' ? 'denied' : 'off');
  };
  const addRec = (s: (typeof sugg)[number]) => {
    const r: Rec = { id: uid(), n: s.name, v: s.v, t: s.t, c: s.c, freq: s.freq, day: s.day, start: s.last, done: [s.last] };
    save('recs', [...d.recs, r]);
    setMsg(tr(`Đã thêm “${s.name}” vào khoản định kỳ.`, `Added “${s.name}”.`));
  };
  const subs = d.recs.filter((r) => r.t === 'out' && r.freq !== 'week').map((r) => ({ r, yearly: r.freq === 'month' ? r.v * 12 : r.v })).sort((a, b) => b.yearly - a.yearly);
  const subYear = subs.reduce((a, x) => a + x.yearly, 0);

  return (
    <>
      <Section title={tr('Nhắc hạn trong 14 ngày tới', 'Due in the next 14 days')} hint={tr('Gồm các khoản định kỳ sắp tới hạn hoặc đã trễ, và nợ chưa xử lý quá 30 ngày. Ghi nhận khoản định kỳ ở tab “Sổ thu chi”.', 'Recurring items due soon or overdue, and debts open for over 30 days.')}>
        {rem.length === 0 ? <p className="text-sm text-muted">{tr('Không có khoản nào sắp tới hạn.', 'Nothing due.')}</p> : (
          <ul className="divide-y divide-line rounded-xl border border-line text-sm">
            {rem.map((r, i) => (
              <li key={i} className="flex items-center gap-2 px-3 py-2">
                <span>{r.kind === 'debt' ? '🤝' : r.overdue ? '⚠️' : '📅'}</span>
                <span className="min-w-0 flex-1 truncate">{r.label}</span>
                <span className="text-xs text-muted">{r.days < 0 ? (r.kind === 'debt' ? tr(`${-r.days} ngày`, `${-r.days} d`) : tr(`trễ ${-r.days} ngày`, `${-r.days} d late`)) : r.days === 0 ? tr('hôm nay', 'today') : tr(`còn ${r.days} ngày`, `in ${r.days} d`)}</span>
                <M v={r.v} />
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <button className="btn" onClick={enableNotif} disabled={notif === 'on' || notif === 'denied' || notif === 'na'}><Bell size={14} /> {notif === 'on' ? tr('Đã bật thông báo', 'Notifications on') : tr('Bật thông báo nhắc hạn', 'Enable reminders')}</button>
          {notif === 'denied' && <span className="text-xs text-muted">{tr('Trình duyệt đang chặn thông báo, hãy mở lại trong cài đặt trang.', 'Notifications are blocked in your browser.')}</span>}
          {notif === 'na' && <span className="text-xs text-muted">{tr('Thiết bị này không hỗ trợ thông báo trình duyệt.', 'Not supported here.')}</span>}
        </div>
      </Section>

      <Section title={tr('Gợi ý khoản định kỳ', 'Suggested recurring items')} hint={tr('Tự tìm những khoản lặp lại đều (hằng tháng hoặc hằng tuần, cùng số tiền) trong lịch sử của bạn.', 'Finds repeating payments in your history.')}>
        {msg && <p className="mb-2 text-sm">{msg}</p>}
        {sugg.length === 0 ? <p className="text-sm text-muted">{tr('Chưa phát hiện khoản lặp nào (cần ít nhất 3 lần giống nhau).', 'None found yet (needs at least 3 similar entries).')}</p> : (
          <ul className="space-y-2">
            {sugg.map((s) => (
              <li key={s.key + s.t} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3 text-sm">
                <span className="font-medium">{s.name}</span>
                <span className="chip">{s.freq === 'month' ? tr(`ngày ${s.day} hằng tháng`, `monthly, day ${s.day}`) : tr(`hằng tuần, ${WD[s.day]}`, `weekly, ${WD[s.day]}`)}</span>
                <span className="chip">{catInfo(s.t, s.c)[1]}</span>
                <span className="text-xs text-muted">{s.count} {tr('lần', 'times')}</span>
                <span className="ml-auto"><M v={s.v} /></span>
                <button className="btn" onClick={() => addRec(s)}><Plus size={14} /> {tr('Thêm', 'Add')}</button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title={tr('Theo dõi đăng ký dịch vụ', 'Subscriptions')} hint={tr('Lấy từ các khoản chi định kỳ (hằng tháng, hằng năm).', 'From your recurring spending.')}>
        {subs.length === 0 ? <p className="text-sm text-muted">{tr('Chưa có khoản chi định kỳ nào.', 'No recurring spending yet.')}</p> : (
          <>
            <div className="mb-3 grid grid-cols-2 gap-2"><Stat label={tr('Mỗi tháng', 'Per month')}><M v={subYear / 12} /></Stat><Stat label={tr('Mỗi năm', 'Per year')}><M v={subYear} /></Stat></div>
            <ul className="divide-y divide-line rounded-xl border border-line text-sm">
              {subs.map(({ r, yearly }) => (
                <li key={r.id} className="flex items-center gap-2 px-3 py-2"><span className="min-w-0 flex-1 truncate">{r.n}</span><span className="text-xs text-muted">{r.freq === 'month' ? tr('tháng', 'mo') : tr('năm', 'yr')}</span><M v={r.v} /><span className="w-24 text-right text-xs text-muted"><M v={yearly} />/{tr('năm', 'yr')}</span></li>
              ))}
            </ul>
          </>
        )}
      </Section>

      <Section title={tr('Kế hoạch góp tiết kiệm', 'Savings plan')} hint={tr('Mỗi mục tiêu cho biết mỗi tháng cần góp bao nhiêu và, theo nhịp góp 3 tháng qua, bao giờ sẽ đủ. Thêm mục tiêu ở tab “Sổ thu chi”.', 'Monthly amount needed and an ETA based on your last 3 months.')}>
        {d.goals.length === 0 ? <p className="text-sm text-muted">{tr('Chưa có mục tiêu nào.', 'No goals yet.')}</p> : (
          <ul className="space-y-2">
            {d.goals.map((g) => {
              const p = goalPlan(g, d.today);
              const label = { done: tr('Đã đủ 🎉', 'Done 🎉'), overdue: tr('Quá hạn', 'Overdue'), ontrack: tr('Đúng tiến độ', 'On track'), behind: tr('Đang chậm', 'Behind'), nodue: tr('Chưa đặt hạn', 'No deadline') }[p.status];
              return (
                <li key={g.id} className="rounded-xl border border-line p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2"><span className="font-medium">{g.n}</span><span className={`chip ${p.status === 'behind' || p.status === 'overdue' ? 'text-red-600' : ''}`}>{label}</span><span className="ml-auto"><M v={p.saved} /> / <M v={g.target} /></span></div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-primary" style={{ width: `${p.pct}%` }} /></div>
                  <p className="mt-2 text-xs leading-5 text-muted">
                    {p.monthlyNeeded !== null && p.remaining > 0 && <>{tr('Cần góp ', 'Need ')}<b className="text-ink"><M v={p.monthlyNeeded} /></b>{tr(`/tháng trong ${p.monthsLeft} tháng nữa. `, `/mo for ${p.monthsLeft} more months. `)}</>}
                    {p.avgMonthly > 0 ? <>{tr('Nhịp góp 3 tháng qua ', 'Your 3-month pace ')}<M v={p.avgMonthly} />/{tr('tháng', 'mo')}{p.eta && p.remaining > 0 && <>{tr(`, dự kiến đủ ngày ${p.eta.split('-').reverse().join('/')}.`, `, ETA ${p.eta}.`)}</>}</> : p.remaining > 0 ? tr('Chưa có lần góp nào trong 3 tháng qua.', 'No deposits in 3 months.') : null}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section title={tr('Máy tính trả nợ', 'Debt payoff calculator')} hint={tr('So sánh hai cách: “Tuyết lăn” (trả khoản nhỏ nhất trước) và “Lãi cao trước” (tiết kiệm tiền lãi nhất). Mọi khoản đều trả tối thiểu mỗi tháng, phần dư dồn vào khoản mục tiêu.', 'Snowball vs avalanche.')}>
        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={r.id} className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <input className="input col-span-2 sm:col-span-1" placeholder={tr('Tên khoản nợ', 'Name')} value={r.name} onChange={(e) => persist(rows.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
              <input className="input" placeholder={tr('Còn nợ', 'Balance')} value={r.bal} onChange={(e) => persist(rows.map((x, j) => (j === i ? { ...x, bal: e.target.value } : x)))} />
              <input className="input" placeholder={tr('Lãi %/năm', 'APR %')} value={r.apr} onChange={(e) => persist(rows.map((x, j) => (j === i ? { ...x, apr: e.target.value } : x)))} />
              <input className="input" placeholder={tr('Trả tối thiểu/tháng', 'Min/mo')} value={r.min} onChange={(e) => persist(rows.map((x, j) => (j === i ? { ...x, min: e.target.value } : x)))} />
              <button className="btn" onClick={() => persist(rows.filter((_, j) => j !== i))} disabled={rows.length === 1}>{tr('Bỏ', 'Remove')}</button>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-2">
            <button className="btn" onClick={() => persist([...rows, { id: uid(), name: '', bal: '', apr: '', min: '' }])}><Plus size={14} /> {tr('Thêm khoản nợ', 'Add debt')}</button>
            <label className="flex items-center gap-2 text-sm">{tr('Trả thêm mỗi tháng', 'Extra per month')} <input className="input w-32" value={extra} onChange={(e) => persist(rows, e.target.value)} /></label>
          </div>
        </div>
        {plans && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {([['sn', tr('Tuyết lăn (nhỏ trước)', 'Snowball')], ['av', tr('Lãi cao trước', 'Avalanche')]] as const).map(([k, title]) => {
              const p = plans[k];
              return (
                <div key={k} className="rounded-xl border border-line p-3 text-sm">
                  <div className="font-medium">{title}</div>
                  {p.ok ? (
                    <>
                      <p className="mt-1">{tr('Trả hết sau ', 'Debt-free in ')}<b>{Math.floor(p.months / 12) > 0 ? tr(`${Math.floor(p.months / 12)} năm ${p.months % 12} tháng`, `${Math.floor(p.months / 12)} y ${p.months % 12} m`) : tr(`${p.months} tháng`, `${p.months} months`)}</b></p>
                      <p className="text-muted">{tr('Tổng tiền lãi: ', 'Total interest: ')}<M v={p.interest} /></p>
                      <p className="mt-1 text-xs text-muted">{p.payoff.map((x) => `${x.name} (T${x.month})`).join(' → ')}</p>
                    </>
                  ) : <p className="mt-1 text-red-600">{tr('Với mức trả này nợ không giảm nổi hoặc quá 50 năm. Hãy tăng khoản trả.', 'Payments are too low to ever clear this.')}</p>}
                </div>
              );
            })}
          </div>
        )}
      </Section>
    </>
  );
}
