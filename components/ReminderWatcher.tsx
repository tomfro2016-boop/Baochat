'use client';

import { useEffect, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { useApp } from './Providers';
import { api } from '@/lib/client/api';

type N = { id: string; title: string; kind: string; next: string; time: string | null; days: number };

// Khi Baochat đang MỞ, cứ mỗi phút kiểm tra mục đến giờ hôm nay và báo một lần (toast + tiếng bíp + thông báo trình duyệt nếu đã cho phép).
// Không thể báo khi đã đóng ứng dụng vì web không chạy nền được.
export default function ReminderWatcher() {
  const { me } = useApp();
  const [toasts, setToasts] = useState<N[]>([]);

  useEffect(() => {
    if (!me) return;
    let alive = true;
    const nowVN = () => {
      const d = new Date(Date.now() + 7 * 3600e3);
      return { date: d.toISOString().slice(0, 10), hm: d.toISOString().slice(11, 16) };
    };
    const beep = () => {
      try {
        const A = (window.AudioContext || (window as any).webkitAudioContext) as typeof AudioContext;
        const ctx = new A();
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = 880;
        g.gain.value = 0.08;
        o.connect(g);
        g.connect(ctx.destination);
        o.start();
        setTimeout(() => {
          o.stop();
          ctx.close();
        }, 350);
      } catch {}
    };
    const tick = async () => {
      if (document.hidden && !('Notification' in window && Notification.permission === 'granted')) return;
      try {
        const d = await api<{ items: N[] }>('/api/life/nudges?today=1');
        const { date, hm } = nowVN();
        let seen: Record<string, string> = {};
        try {
          seen = JSON.parse(localStorage.getItem('bc_fired') || '{}');
        } catch {}
        const due = d.items.filter((n) => n.next === date && n.time && n.time <= hm && seen[n.id] !== date);
        if (!due.length || !alive) return;
        for (const n of due) seen[n.id] = date;
        // dọn các khóa cũ
        for (const k of Object.keys(seen)) if (seen[k] !== date) delete seen[k];
        try {
          localStorage.setItem('bc_fired', JSON.stringify(seen));
        } catch {}
        setToasts((t) => [...t, ...due]);
        beep();
        if ('Notification' in window && Notification.permission === 'granted') for (const n of due) new Notification(n.title, { body: `${n.time}`, icon: '/icon.png' });
      } catch {}
    };
    const t0 = setTimeout(tick, 4000);
    const iv = setInterval(tick, 60_000);
    return () => {
      alive = false;
      clearTimeout(t0);
      clearInterval(iv);
    };
  }, [me?.user.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!toasts.length) return null;
  return (
    <div className="fixed right-4 top-4 z-[60] w-72 space-y-2">
      {toasts.map((n, i) => (
        <div key={n.id + i} className="flex items-start gap-2 rounded-lg border border-line bg-surface p-3 text-sm shadow-lg">
          <BellRing size={16} className="mt-0.5 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="break-words font-medium">{n.title}</p>
            <p className="text-xs text-muted">{n.time}</p>
          </div>
          <button className="text-muted hover:text-ink" onClick={() => setToasts((t) => t.filter((_, j) => j !== i))} aria-label="Đóng"><X size={14} /></button>
        </div>
      ))}
    </div>
  );
}
