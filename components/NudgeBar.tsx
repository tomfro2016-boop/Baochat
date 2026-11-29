'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BellRing, X } from 'lucide-react';
import { useApp } from './Providers';
import { api } from '@/lib/client/api';

type Nudge = { id: string; title: string; kind: string; next: string; time: string | null; days: number };

// Nhắc việc trong ứng dụng khi bạn mở Baochat (không phải thông báo đẩy).
export default function NudgeBar() {
  const { me, tr } = useApp();
  const [data, setData] = useState<{ items: Nudge[]; budget: { spent: number; monthly: number } | null } | null>(null);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if (!me) return;
    try {
      if (sessionStorage.getItem('bc_nudge_off') === '1') return;
    } catch {}
    api<{ items: Nudge[]; budget: { spent: number; monthly: number } | null }>('/api/life/nudges')
      .then((d) => {
        setData(d);
        setHidden(!d.items.length && !d.budget);
      })
      .catch(() => {});
  }, [me?.user.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (hidden || !data) return null;
  const when = (n: Nudge) => (n.days === 0 ? tr('hôm nay', 'today') : n.days === 1 ? tr('ngày mai', 'tomorrow') : n.days < 0 ? tr(`quá hạn ${-n.days} ngày`, `${-n.days}d overdue`) : tr(`${n.days} ngày nữa`, `in ${n.days}d`));
  return (
    <div className="hide-in-focus flex items-start gap-3 border-b border-line bg-surface px-4 py-2 text-sm">
      <BellRing size={15} strokeWidth={1.5} className="mt-0.5 shrink-0 text-primary" />
      <div className="min-w-0 flex-1 space-y-0.5">
        {data.items.slice(0, 3).map((n) => (
          <p key={n.id} className="truncate">
            <span className="font-medium">{n.title}</span> <span className="text-muted">· {when(n)}{n.time ? ` ${n.time}` : ''}</span>
          </p>
        ))}
        {data.budget && (
          <p className="text-muted">{tr(`Chi tiêu tháng này đã dùng ${Math.round((data.budget.spent / data.budget.monthly) * 100)}% ngân sách.`, `You've used ${Math.round((data.budget.spent / data.budget.monthly) * 100)}% of this month's budget.`)}</p>
        )}
      </div>
      <Link href="/life" className="shrink-0 text-primary hover:underline">{tr('Mở Sổ tay', 'Open')}</Link>
      <button
        className="shrink-0 text-muted hover:text-ink"
        aria-label={tr('Ẩn', 'Dismiss')}
        onClick={() => {
          setHidden(true);
          try {
            sessionStorage.setItem('bc_nudge_off', '1');
          } catch {}
        }}
      >
        <X size={15} />
      </button>
    </div>
  );
}
