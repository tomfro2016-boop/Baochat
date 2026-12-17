'use client';

import { useEffect, useMemo, useState } from 'react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { ls, fmt } from '../kit';
import { previewQuickAdd, commitQuickAdd } from '@/lib/client/finquick';
import { CAT_OUT, addMonths, budgetAlerts, catInfo, catTotals, dailyAllowance, forecastMonth, monthTotals, monthlySeries, netWorth, pctChange, reminders, walletBalances } from '@/lib/fin';
import { Bars, Donut, Line, M, Stat, useFin } from './shared';

export default function Overview() {
  const { tr } = useApp();
  const { d } = useFin();
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');

  const v = useMemo(() => {
    if (!d) return null;
    const ym = d.today.slice(0, 7), prev = addMonths(ym, -1);
    const cur = monthTotals(d.tx, ym), pre = monthTotals(d.tx, prev);
    const cats = catTotals(d.tx, `${ym}-01`, `${ym}-31`, 'out');
    const budTotal = Object.values(d.bud).reduce((a, x) => a + x, 0);
    const fc = forecastMonth(d.tx, d.recs, d.today);
    const bal = walletBalances(d.wallets, d.tx, d.meta, d.xfers, d.defW || d.wallets[0]?.id || '');
    const nw = netWorth(d.wallets, bal, d.goals, d.debts);
    return {
      ym, cur, pre, cats, budTotal, fc, nw,
      allowance: dailyAllowance(budTotal, cur.out, d.today),
      alerts: budgetAlerts(d.bud, cats).filter((a) => a.level !== 'ok'),
      due: reminders(d.recs, d.debts, d.today, 3).filter((r) => r.kind === 'rec' || r.days < -30).slice(0, 4),
      series: monthlySeries(d.tx, ym, 6),
    };
  }, [d]);

  // ghi lại mốc tài sản ròng mỗi tháng để vẽ xu hướng
  const [nwHist, setNwHist] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!v || !d) return;
    const h = ls.get<Record<string, number>>('bc_fin_nw', {});
    if (d.wallets.length || d.goals.length || d.debts.length) { h[v.ym] = Math.round(v.nw.total); ls.set('bc_fin_nw', h); }
    setNwHist(h);
  }, [v, d]);

  if (!d || !v) return <p className="text-sm text-muted">…</p>;
  const prevPct = pctChange(v.cur.out, v.pre.out);
  const quick = q.trim() ? previewQuickAdd(q) : null;
  const add = () => {
    const t = commitQuickAdd(q);
    setMsg(t ? tr(`Đã ghi ${t.t === 'in' ? 'thu' : 'chi'} ${fmt(t.v)}đ: ${t.n}`, `Saved ${fmt(t.v)}đ: ${t.n}`) : tr('Chưa hiểu câu này. Thử: chi 45k cafe', 'Could not parse. Try: chi 45k cafe'));
    if (t) setQ('');
  };
  const donut = CAT_OUT.map((c) => ({ label: c[0], value: v.cats[c[0]] || 0, color: c[3] })).filter((x) => x.value > 0);
  const hist = Object.keys(nwHist).sort().slice(-12).map((k) => nwHist[k]);

  return (
    <>
      <Section title={tr('Ghi nhanh bằng một câu', 'Quick add')} hint={tr('Gõ như nói: “chi 45k cafe”, “thu 8tr lương”, “ăn trưa 50k hôm qua”, “xăng 120000 10/12”.', 'Type naturally: “chi 45k cafe”, “thu 8tr lương”.')}>
        <div className="flex gap-2">
          <input className="input" value={q} onChange={(e) => { setQ(e.target.value); setMsg(''); }} onKeyDown={(e) => { if (e.key === 'Enter' && quick) add(); }} placeholder="chi 45k cafe" />
          <button className="btn btn-primary" onClick={add} disabled={!quick}>{tr('Ghi', 'Add')}</button>
        </div>
        {quick && <p className="mt-2 text-xs text-muted">{quick.t === 'in' ? tr('Thu', 'In') : tr('Chi', 'Out')} · {fmt(quick.v)}đ · {quick.n} · {catInfo(quick.t, quick.c)[1]} · {quick.d}</p>}
        {msg && <p className="mt-2 text-sm">{msg}</p>}
      </Section>

      <Section title={tr('Tháng này', 'This month')}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label={tr('Thu', 'Income')}><M v={v.cur.in} /></Stat>
          <Stat label={tr('Chi', 'Spent')} sub={prevPct === null ? undefined : `${prevPct >= 0 ? '+' : ''}${Math.round(prevPct)}% ${tr('so với tháng trước', 'vs last month')}`}><M v={v.cur.out} /></Stat>
          <Stat label={tr('Còn lại', 'Net')}><M v={v.cur.net} sign /></Stat>
          <Stat label={tr('Hôm nay còn tiêu được', 'Left to spend today')} sub={v.allowance === null ? tr('Đặt ngân sách để tính', 'Set a budget') : undefined}>
            {v.allowance === null ? '—' : <M v={v.allowance} className={v.allowance < 0 ? 'text-red-600' : ''} />}
          </Stat>
        </div>
        <div className="mt-3 rounded-xl border border-line p-3 text-sm leading-6">
          <div className="font-medium">{tr('Dự báo cuối tháng', 'Month-end forecast')}</div>
          <p className="text-muted">
            {tr('Chi dự kiến ', 'Projected spend ')}<b className="text-ink"><M v={v.fc.projectedOut} /></b>
            {v.budTotal > 0 && <> {tr('trên ngân sách ', 'of budget ')}<M v={v.budTotal} /> ({Math.round((v.fc.projectedOut / v.budTotal) * 100)}%)</>}
            {' · '}{tr('thu dự kiến ', 'income ')}<M v={v.fc.projectedIn} />
            {' · '}{tr('còn lại ', 'net ')}<M v={v.fc.projectedIn - v.fc.projectedOut} sign />
          </p>
          <p className="text-xs text-muted">{tr(`Tính từ nhịp chi 14 ngày gần nhất (~${fmt(Math.round(v.fc.daily))}đ/ngày) và các khoản định kỳ còn lại trong tháng.`, 'Based on your last 14 days and remaining recurring items.')}</p>
        </div>
      </Section>

      {(v.alerts.length > 0 || v.due.length > 0) && (
        <Section title={tr('Cần chú ý', 'Heads-up')}>
          <ul className="space-y-1.5 text-sm">
            {v.alerts.map((a) => (
              <li key={a.c} className={`rounded-lg border px-3 py-2 ${a.level === 'over' ? 'border-red-500/60' : 'border-line'}`}>
                {a.level === 'over' ? '⚠️ ' : '🟡 '}{catInfo('out', a.c)[1]}: {tr('đã dùng', 'used')} {Math.round(a.pct)}% ({fmt(a.spent)}/{fmt(a.limit)}đ)
              </li>
            ))}
            {v.due.map((r, i) => (
              <li key={i} className="rounded-lg border border-line px-3 py-2">
                📅 {r.label}: {fmt(r.v)}đ · {r.days < 0 ? tr(`trễ ${-r.days} ngày`, `${-r.days} d overdue`) : r.days === 0 ? tr('hôm nay', 'today') : tr(`còn ${r.days} ngày`, `in ${r.days} d`)}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title={tr('Chi theo danh mục', 'Spending by category')}>
        {donut.length === 0 ? <p className="text-sm text-muted">{tr('Tháng này chưa có khoản chi nào.', 'No spending this month yet.')}</p> : (
          <div className="flex flex-wrap items-center gap-5">
            <Donut data={donut} />
            <ul className="min-w-[10rem] flex-1 space-y-1 text-sm">
              {donut.sort((a, b) => b.value - a.value).map((x) => (
                <li key={x.label} className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: x.color }} />{catInfo('out', x.label)[1]}
                  <span className="ml-auto"><M v={x.value} /> <span className="text-xs text-muted">{Math.round((x.value / v.cur.out) * 100)}%</span></span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Section>

      <Section title={tr('6 tháng gần nhất', 'Last 6 months')} hint={tr('Xanh là thu, cam là chi.', 'Green is income, orange is spending.')}>
        <Bars data={v.series.map((s) => ({ label: s.ym.slice(5), a: s.in, b: s.out }))} />
      </Section>

      <Section title={tr('Tài sản ròng', 'Net worth')} hint={tr('Tiền trong các ví + tiền đã góp vào mục tiêu + tiền người khác nợ bạn − tiền bạn nợ.', 'Wallets + savings + money owed to you − money you owe.')}>
        {d.wallets.length === 0 && d.goals.length === 0 && d.debts.length === 0 ? <p className="text-sm text-muted">{tr('Tạo ví ở tab Ví để bắt đầu theo dõi.', 'Create wallets in the Wallets tab to start.')}</p> : (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label={tr('Tổng', 'Total')}><M v={v.nw.total} sign /></Stat>
              <Stat label={tr('Tiền trong ví', 'In wallets')}><M v={v.nw.cash} /></Stat>
              <Stat label={tr('Đã tiết kiệm', 'Saved')}><M v={v.nw.saved} /></Stat>
              <Stat label={tr('Nợ ròng', 'Net debt')}><M v={v.nw.lent - v.nw.owe} sign /></Stat>
            </div>
            {hist.length >= 2 && <div className="mt-3"><Line points={hist} /></div>}
          </>
        )}
      </Section>
    </>
  );
}
