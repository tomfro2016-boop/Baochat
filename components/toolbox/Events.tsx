'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { ls, uid, todayKey } from './kit';

type Ev = { id: string; name: string; date: string };

function Countdown() {
  const { tr } = useApp();
  const [evs, setEvs] = useState<Ev[]>([]);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [, tick] = useState(0);
  useEffect(() => {
    setEvs(ls.get<Ev[]>('bc_events', []));
    const id = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const save = (e: Ev[]) => {
    const s = [...e].sort((a, b) => a.date.localeCompare(b.date));
    setEvs(s);
    ls.set('bc_events', s);
  };
  const now = Date.now();
  return (
    <Section title={tr('Đếm ngược sự kiện', 'Event countdown')} hint={tr('Tính đến 00:00 giờ máy của ngày đã chọn.', 'Counts to 00:00 local time of the chosen day.')}>
      <form className="mb-4 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (!name.trim() || !date) return; save([...evs, { id: uid(), name: name.trim().slice(0, 60), date }]); setName(''); setDate(''); }}>
        <input className="input min-w-[10rem] flex-1" value={name} onChange={(e) => setName(e.target.value)} placeholder={tr('Tên sự kiện (thi, du lịch, Tết…)', 'Event name')} />
        <input className="input !w-auto" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <button className="btn-primary !h-10"><Plus size={15} /> {tr('Thêm', 'Add')}</button>
      </form>
      {evs.length === 0 && <p className="text-sm text-muted">{tr('Chưa có sự kiện nào.', 'No events yet.')}</p>}
      <ul className="grid gap-2 sm:grid-cols-2">
        {evs.map((e) => {
          const ms = new Date(`${e.date}T00:00:00`).getTime() - now;
          const past = ms < 0;
          const a = Math.abs(ms);
          const d = Math.floor(a / 864e5), h = Math.floor((a % 864e5) / 36e5), m = Math.floor((a % 36e5) / 6e4), s = Math.floor((a % 6e4) / 1e3);
          return (
            <li key={e.id} className="card flex items-center justify-between gap-3 p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{e.name}</p>
                <p className="font-mono text-xs text-muted">{e.date}</p>
              </div>
              <div className="text-right">
                <p className="font-display text-2xl leading-none">{past ? '−' : ''}{d}<span className="ml-0.5 text-xs text-muted">{tr('ngày', 'd')}</span></p>
                <p className="font-mono text-[11px] text-muted">{String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}{past ? tr(' đã qua', ' ago') : ''}</p>
              </div>
              <button className="icon-btn hover:!text-danger" aria-label="delete" onClick={() => save(evs.filter((x) => x.id !== e.id))}><Trash2 size={14} /></button>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

const ZONES = [
  ['Asia/Ho_Chi_Minh', 'Hà Nội / TP.HCM'], ['Asia/Tokyo', 'Tokyo'], ['Asia/Seoul', 'Seoul'], ['Asia/Singapore', 'Singapore'],
  ['Europe/London', 'London'], ['Europe/Paris', 'Paris'], ['America/New_York', 'New York'], ['America/Los_Angeles', 'Los Angeles'], ['Australia/Sydney', 'Sydney'],
];
function WorldClock() {
  const { tr } = useApp();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const hm = (z: string) => new Intl.DateTimeFormat('vi-VN', { timeZone: z, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(now);
  const day = (z: string) => new Intl.DateTimeFormat('vi-VN', { timeZone: z, weekday: 'short', day: '2-digit', month: '2-digit' }).format(now);
  const hour = (z: string) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: z, hour: '2-digit', hour12: false }).format(now)) % 24;
  return (
    <Section title={tr('Giờ thế giới', 'World clock')} hint={tr('Tự tính giờ mùa hè theo trình duyệt.', 'Daylight saving handled by the browser.')}>
      <div className="grid gap-2 sm:grid-cols-3">
        {ZONES.map(([z, label]) => {
          const h = hour(z);
          const night = h < 6 || h >= 19;
          return (
            <div key={z} className="card flex items-center justify-between p-3">
              <div>
                <p className="text-sm font-medium">{label}</p>
                <p className="text-xs text-muted">{day(z)} · {night ? tr('ban đêm', 'night') : tr('ban ngày', 'day')}</p>
              </div>
              <p className="font-mono text-lg">{hm(z)}</p>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function Heatmap() {
  const { tr } = useApp();
  const [cells, setCells] = useState<{ k: string; v: number }[]>([]);
  useEffect(() => {
    const out: { k: string; v: number }[] = [];
    const base = new Date(`${todayKey()}T00:00:00Z`).getTime();
    for (let i = 111; i >= 0; i--) {
      const k = new Date(base - i * 864e5).toISOString().slice(0, 10);
      out.push({ k, v: Number(ls.get<number>(`bc_pomo_${k}`, 0)) || 0 });
    }
    setCells(out);
  }, []);
  const max = Math.max(1, ...cells.map((c) => c.v));
  const total = cells.reduce((a, c) => a + c.v, 0);
  const active = cells.filter((c) => c.v > 0).length;
  return (
    <Section title={tr('Bản đồ nhiệt tập trung', 'Focus heatmap')} hint={tr('16 tuần gần nhất, lấy từ đồng hồ Pomodoro trên máy này.', 'Last 16 weeks from the Pomodoro timer on this device.')}>
      <div className="overflow-x-auto pb-1">
        <div className="grid grid-flow-col grid-rows-7 gap-1" style={{ width: 'max-content' }}>
          {cells.map((c) => {
            const lvl = c.v === 0 ? 0 : Math.ceil((c.v / max) * 4);
            return <div key={c.k} title={`${c.k}: ${c.v}`} className="h-3.5 w-3.5 rounded-[3px] border border-line" style={{ background: lvl ? `rgb(var(--primary) / ${0.2 + lvl * 0.2})` : 'rgb(var(--surface2))' }} />;
          })}
        </div>
      </div>
      <p className="mt-3 text-xs text-muted">{tr(`${total} phiên · ${active} ngày có tập trung`, `${total} sessions · ${active} active days`)}</p>
    </Section>
  );
}

export default function Events() {
  return (
    <>
      <Countdown />
      <WorldClock />
      <Heatmap />
    </>
  );
}
