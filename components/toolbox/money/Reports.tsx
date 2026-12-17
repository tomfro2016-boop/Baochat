'use client';

import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Copy, Download, FileText } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { fmt } from '../kit';
import { CAT_OUT, catInfo, pctChange, periodRange, shiftPeriod, summarize, toCsv, type PeriodKind } from '@/lib/fin';
import { M, Stat, useFin } from './shared';

const save = (name: string, text: string, type: string) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export default function Reports() {
  const { tr } = useApp();
  const { d } = useFin();
  const [kind, setKind] = useState<PeriodKind>('month');
  const [anchor, setAnchor] = useState('');
  const [copied, setCopied] = useState(false);

  const a = anchor || d?.today || '';
  const r = useMemo(() => {
    if (!d || !a) return null;
    const cur = periodRange(kind, a), prevA = shiftPeriod(kind, a, -1), prev = periodRange(kind, prevA);
    return { cur, prev, s: summarize(d.tx, cur.from, cur.to), p: summarize(d.tx, prev.from, prev.to) };
  }, [d, kind, a]);
  if (!d || !r) return <p className="text-sm text-muted">…</p>;

  const { cur, prev, s, p } = r;
  const cats = CAT_OUT.map((c) => ({ id: c[0], name: tr(c[1], c[2]), color: c[3], v: s.byCat[c[0]] || 0, pv: p.byCat[c[0]] || 0 })).filter((x) => x.v > 0 || x.pv > 0).sort((x, y) => y.v - x.v);
  const ch = (x: number, y: number) => { const v = pctChange(x, y); return v === null ? '' : `${v >= 0 ? '+' : ''}${Math.round(v)}%`; };

  const aiText = [
    tr(`Hãy phân tích tài chính cá nhân của mình, kỳ ${cur.label} so với ${prev.label}, rồi đưa 3 gợi ý cụ thể để tiết kiệm.`, `Analyse my finances for ${cur.label} vs ${prev.label} and give 3 concrete savings tips.`),
    `${tr('Thu', 'Income')}: ${fmt(s.in)}đ (${tr('kỳ trước', 'prev')} ${fmt(p.in)}đ)`,
    `${tr('Chi', 'Spend')}: ${fmt(s.out)}đ (${tr('kỳ trước', 'prev')} ${fmt(p.out)}đ)`,
    s.saveRate !== null ? `${tr('Tỷ lệ tiết kiệm', 'Savings rate')}: ${Math.round(s.saveRate)}%` : '',
    `${tr('Chi theo danh mục', 'By category')}: ${cats.filter((c) => c.v > 0).map((c) => `${c.name} ${fmt(c.v)}đ`).join('; ')}`,
    `${tr('Chi lớn nhất', 'Top spend')}: ${s.top.map((t) => `${t.n} ${fmt(t.v)}đ`).join('; ')}`,
  ].filter(Boolean).join('\n');
  const copyAi = () => navigator.clipboard?.writeText(aiText).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }).catch(() => {});

  const exportCsv = () => {
    const rows = d.tx.filter((t) => t.d >= cur.from && t.d <= cur.to).sort((x, y) => (x.d < y.d ? -1 : 1));
    save(`baochat-${cur.label.replace('/', '-')}.csv`, toCsv([['Ngày', 'Loại', 'Danh mục', 'Số tiền', 'Nội dung'], ...rows.map((t) => [t.d, t.t === 'in' ? 'Thu' : 'Chi', catInfo(t.t, t.c)[1], t.v, t.n])]), 'text/csv;charset=utf-8');
  };
  const exportHtml = () => {
    const money = (v: number) => `${fmt(Math.round(v))}đ`;
    const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Báo cáo ${esc(cur.label)}</title>
<style>body{font-family:system-ui,Segoe UI,sans-serif;max-width:720px;margin:24px auto;padding:0 16px;color:#26211B}h1{font-size:22px}table{border-collapse:collapse;width:100%;margin:12px 0}td,th{padding:6px 8px;border-bottom:1px solid #ddd;text-align:left}td:last-child,th:last-child{text-align:right}.k{display:flex;gap:12px;flex-wrap:wrap}.k div{flex:1;min-width:140px;border:1px solid #ddd;border-radius:10px;padding:10px}.k b{display:block;font-size:18px}small{color:#736A5E}</style></head><body>
<h1>Báo cáo thu chi ${esc(cur.label)}</h1><small>Tạo bởi Baochat ngày ${esc(d.today)}. So sánh với ${esc(prev.label)}.</small>
<div class="k"><div><small>Thu</small><b>${money(s.in)}</b></div><div><small>Chi</small><b>${money(s.out)}</b></div><div><small>Còn lại</small><b>${money(s.net)}</b></div><div><small>Tỷ lệ tiết kiệm</small><b>${s.saveRate === null ? '—' : Math.round(s.saveRate) + '%'}</b></div></div>
<h2>Chi theo danh mục</h2><table><tr><th>Danh mục</th><th>Kỳ này</th><th>Kỳ trước</th></tr>${cats.map((c) => `<tr><td>${esc(c.name)}</td><td>${money(c.v)}</td><td>${money(c.pv)}</td></tr>`).join('')}</table>
<h2>Khoản chi nhiều nhất</h2><table>${s.top.map((t) => `<tr><td>${esc(t.n)} (${t.c} lần)</td><td>${money(t.v)}</td></tr>`).join('')}</table></body></html>`;
    save(`baochat-bao-cao-${cur.label.replace('/', '-')}.html`, html, 'text/html;charset=utf-8');
  };

  return (
    <Section title={tr('Báo cáo', 'Reports')} hint={tr('Xem theo tháng, quý hoặc năm và so với kỳ liền trước.', 'By month, quarter or year, compared with the previous period.')}>
      <div className="flex flex-wrap items-center gap-2">
        {(['month', 'quarter', 'year'] as const).map((k) => <button key={k} className={`btn ${kind === k ? 'btn-primary' : ''}`} onClick={() => setKind(k)}>{k === 'month' ? tr('Tháng', 'Month') : k === 'quarter' ? tr('Quý', 'Quarter') : tr('Năm', 'Year')}</button>)}
        <div className="ml-auto flex items-center gap-2">
          <button className="btn" onClick={() => setAnchor(shiftPeriod(kind, a, -1))} aria-label="prev"><ArrowLeft size={14} /></button>
          <b className="w-20 text-center">{cur.label}</b>
          <button className="btn" onClick={() => setAnchor(shiftPeriod(kind, a, 1))} aria-label="next"><ArrowRight size={14} /></button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label={tr('Thu', 'Income')} sub={ch(s.in, p.in) && `${ch(s.in, p.in)} ${tr('so kỳ trước', 'vs prev')}`}><M v={s.in} /></Stat>
        <Stat label={tr('Chi', 'Spent')} sub={ch(s.out, p.out) && `${ch(s.out, p.out)} ${tr('so kỳ trước', 'vs prev')}`}><M v={s.out} /></Stat>
        <Stat label={tr('Còn lại', 'Net')}><M v={s.net} sign /></Stat>
        <Stat label={tr('Tỷ lệ tiết kiệm', 'Savings rate')}>{s.saveRate === null ? '—' : `${Math.round(s.saveRate)}%`}</Stat>
      </div>
      <p className="mt-2 text-xs text-muted">{tr('Trung bình ', 'Average ')}<M v={s.avgPerDay} />/{tr('ngày', 'day')} · {s.spendDays} {tr('ngày có chi', 'days with spending')}{s.biggest && <> · {tr('chi lớn nhất ', 'biggest ')}<M v={s.biggest.v} /> ({s.biggest.n})</>}</p>

      <div className="mt-4 overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-sm">
          <thead className="text-xs text-muted"><tr><th className="px-3 py-2 text-left">{tr('Danh mục', 'Category')}</th><th className="px-3 py-2 text-right">{tr('Kỳ này', 'This')}</th><th className="px-3 py-2 text-right">{tr('Kỳ trước', 'Prev')}</th><th className="px-3 py-2 text-right">±</th></tr></thead>
          <tbody>
            {cats.map((c) => (
              <tr key={c.id} className="border-t border-line">
                <td className="px-3 py-2"><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />{c.name}</td>
                <td className="px-3 py-2 text-right"><M v={c.v} /></td><td className="px-3 py-2 text-right text-muted"><M v={c.pv} /></td>
                <td className={`px-3 py-2 text-right text-xs ${c.v > c.pv ? 'text-red-600' : 'text-emerald-600'}`}>{ch(c.v, c.pv)}</td>
              </tr>
            ))}
            {!cats.length && <tr><td className="px-3 py-3 text-muted" colSpan={4}>{tr('Chưa có khoản chi trong kỳ này.', 'No spending in this period.')}</td></tr>}
          </tbody>
        </table>
      </div>
      {s.top.length > 0 && (
        <div className="mt-3 text-sm">
          <div className="mb-1 font-medium">{tr('Chi nhiều nhất theo nội dung', 'Top spending')}</div>
          <ul className="divide-y divide-line rounded-xl border border-line">{s.top.map((t, i) => <li key={i} className="flex items-center gap-2 px-3 py-2"><span className="min-w-0 flex-1 truncate">{t.n}</span><span className="text-xs text-muted">{t.c} {tr('lần', 'x')}</span><M v={t.v} /></li>)}</ul>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn" onClick={exportCsv}><Download size={14} /> {tr('Xuất CSV kỳ này', 'Export CSV')}</button>
        <button className="btn" onClick={exportHtml}><FileText size={14} /> {tr('Xuất báo cáo (mở và in ra PDF)', 'Export report')}</button>
        <button className="btn" onClick={copyAi}>{copied ? <Check size={14} /> : <Copy size={14} />} {tr('Chép tóm tắt để hỏi AI', 'Copy summary for AI')}</button>
        <a className="btn" href="/" target="_blank" rel="noreferrer">{tr('Mở cuộc trò chuyện mới', 'Open a new chat')}</a>
      </div>
    </Section>
  );
}
