'use client';

import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { ErrorNote, Page, Section, Spinner } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { api } from '@/lib/client/api';

type Stats = { year: string; byMonth: number[]; categories: { category: string; total: number }[]; chat: { date: string; count: number }[]; conversations: number; messages: number; life: Record<string, number> };

const vnd = (n: number) => new Intl.NumberFormat('vi-VN').format(Math.round(n));
const short = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)} tỷ` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} tr` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));

export default function StatsPage() {
  const { tr } = useApp();
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [d, setD] = useState<Stats | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    setD(null);
    api<Stats>(`/api/stats?year=${year}`).then(setD).catch((e) => setErr(String(e?.message || e)));
  }, [year]);

  const y = Number(year);
  const total = d ? d.byMonth.reduce((a, b) => a + b, 0) : 0;
  const maxM = d ? Math.max(1, ...d.byMonth) : 1;
  const maxC = d ? Math.max(1, ...d.categories.map((c) => c.total)) : 1;
  const days: { date: string; count: number }[] = [];
  if (d) {
    const map = new Map(d.chat.map((c) => [c.date, c.count]));
    for (let i = 29; i >= 0; i--) {
      const dt = new Date(Date.now() + 7 * 3600e3 - i * 86400e3).toISOString().slice(0, 10);
      days.push({ date: dt, count: map.get(dt) ?? 0 });
    }
  }
  const maxD = Math.max(1, ...days.map((x) => x.count));
  const cur = new Date().getMonth();
  const notes = d ? Object.values(d.life).reduce((a, b) => a + b, 0) : 0;

  return (
    <Page title={tr('Thống kê', 'Statistics')} subtitle={tr('Số liệu của riêng bạn, tính từ dữ liệu đã lưu.', 'Your own numbers, computed from saved data.')} wide>
      <ErrorNote>{err}</ErrorNote>
      {!d ? (
        <div className="flex justify-center py-16 text-muted"><Spinner /></div>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              [tr('Cuộc trò chuyện', 'Conversations'), d.conversations],
              [tr('Tin nhắn đã gửi', 'Messages'), d.messages],
              [tr('Mục trong Sổ tay', 'Notebook items'), notes],
              [tr(`Chi tiêu ${year}`, `Spending ${year}`), `${short(total)}`],
            ].map(([l, v]) => (
              <div key={String(l)} className="card p-4">
                <p className="mono-label">{l}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{typeof v === 'number' ? vnd(v) : v}</p>
              </div>
            ))}
          </div>

          <Section
            title={tr('Chi tiêu theo tháng', 'Spending by month')}
            hint={tr('Cộng dồn các khoản bạn đã ghi trong Sổ tay.', 'Sum of expenses you logged in the notebook.')}
          >
            <div className="mb-3 flex items-center gap-2">
              <button className="btn-ghost !h-8 !px-3" onClick={() => setYear(String(y - 1))}>{y - 1}</button>
              <span className="font-mono text-sm">{year}</span>
              <button className="btn-ghost !h-8 !px-3" disabled={y >= new Date().getFullYear()} onClick={() => setYear(String(y + 1))}>{y + 1}</button>
            </div>
            {total === 0 ? (
              <p className="text-sm text-muted">{tr('Chưa có khoản chi nào trong năm này.', 'No expenses this year.')}</p>
            ) : (
              <div className="flex h-44 items-end gap-1.5 sm:gap-2">
                {d.byMonth.map((v, i) => {
                  const hot = String(new Date().getFullYear()) === year && i === cur;
                  return (
                    <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${i + 1}/${year}: ${vnd(v)} đ`}>
                      <span className="font-mono text-[10px] text-muted">{v ? short(v) : ''}</span>
                      <div className={`w-full rounded-t-md ${hot ? 'bg-primary' : 'bg-surface2'}`} style={{ height: `${Math.max(v ? 4 : 1, (v / maxM) * 100)}%` }} />
                      <span className="font-mono text-[10px] text-muted">{i + 1}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </Section>

          <div className="grid gap-4 lg:grid-cols-2">
            <Section title={tr('Theo danh mục', 'By category')}>
              {d.categories.length === 0 ? (
                <p className="text-sm text-muted">{tr('Chưa có dữ liệu.', 'No data.')}</p>
              ) : (
                <ul className="space-y-2.5">
                  {d.categories.map((c, i) => (
                    <li key={c.category}>
                      <div className="flex justify-between text-sm">
                        <span>{c.category}</span>
                        <span className="font-mono text-muted tabular-nums">{vnd(c.total)} đ · {total ? Math.round((c.total / total) * 100) : 0}%</span>
                      </div>
                      <div className="mt-1 h-1.5 rounded-full bg-surface2">
                        <div className={`h-full rounded-full ${i === 0 ? 'bg-primary' : 'bg-muted/60'}`} style={{ width: `${(c.total / maxC) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            <Section title={tr('Hoạt động chat 30 ngày', 'Chat activity, 30 days')} hint={tr('Số tin nhắn bạn gửi mỗi ngày.', 'Messages you sent per day.')}>
              <div className="flex h-28 items-end gap-0.5">
                {days.map((x) => (
                  <div key={x.date} className="flex h-full flex-1 items-end" title={`${x.date}: ${x.count}`}>
                    <div className={`w-full rounded-t-sm ${x.count ? 'bg-primary' : 'bg-surface2'}`} style={{ height: `${Math.max(x.count ? 6 : 2, (x.count / maxD) * 100)}%` }} />
                  </div>
                ))}
              </div>
              <p className="mt-2 font-mono text-[11px] text-muted">{tr('Tổng 30 ngày', '30-day total')}: {days.reduce((a, b) => a + b.count, 0)}</p>
            </Section>
          </div>

          <Section title={tr('Sao lưu dữ liệu', 'Back up your data')} hint={tr('Tải về để giữ riêng hoặc mở bằng Excel.', 'Download to keep or open in Excel.')}>
            <div className="flex flex-wrap gap-2">
              <a className="btn-ghost" href="/api/life/export"><Download size={15} /> {tr('Sổ tay + chi tiêu (.csv)', 'Notebook + expenses (.csv)')}</a>
              <a className="btn-ghost" href="/api/conversations/export"><Download size={15} /> {tr('Tất cả hội thoại (.md)', 'All chats (.md)')}</a>
            </div>
          </Section>
        </>
      )}
    </Page>
  );
}
