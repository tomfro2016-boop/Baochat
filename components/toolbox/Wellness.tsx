'use client';

import { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { ls, todayKey, num } from './kit';

const MOODS = ['😞', '😕', '😐', '🙂', '😄'];
type J = Record<string, { m: number; t: string }>;

function Mood() {
  const { tr } = useApp();
  const k = todayKey();
  const [j, setJ] = useState<J>({});
  useEffect(() => setJ(ls.get<J>('bc_mood', {})), []);
  const cur = j[k] ?? { m: -1, t: '' };
  const put = (v: { m: number; t: string }) => {
    const n = { ...j, [k]: v };
    setJ(n);
    ls.set('bc_mood', n);
  };
  const days = Object.keys(j).sort().slice(-14);
  return (
    <Section title={tr('Nhật ký tâm trạng', 'Mood journal')} hint={tr('Lưu trên máy này. Đây là công cụ ghi chép, không phải đánh giá sức khỏe tinh thần.', 'Stored on this device. A journal, not a mental-health assessment.')}>
      <div className="mb-3 flex gap-2">
        {MOODS.map((e, i) => <button key={i} className={`h-12 w-12 rounded-xl border text-2xl transition-transform active:scale-90 ${cur.m === i ? 'border-primary bg-primary/10' : 'border-line bg-surface'}`} onClick={() => put({ ...cur, m: i })} aria-label={`mood ${i + 1}`}>{e}</button>)}
      </div>
      <textarea className="input min-h-[70px] resize-y text-sm" maxLength={400} value={cur.t} onChange={(e) => put({ ...cur, t: e.target.value })} placeholder={tr('Hôm nay có điều gì biết ơn hoặc đáng nhớ?', 'Anything to be grateful for today?')} />
      {days.length > 0 && (
        <div className="mt-3 flex items-end gap-1" aria-label="mood chart">
          {days.map((d) => (
            <div key={d} className="flex flex-1 flex-col items-center gap-1" title={`${d}: ${j[d].t}`}>
              <div className="w-full rounded-t bg-primary/70" style={{ height: `${(j[d].m + 1) * 10 + 4}px`, opacity: j[d].m < 0 ? 0.15 : 1 }} />
              <span className="font-mono text-[9px] text-muted">{d.slice(8)}</span>
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

function Water() {
  const { tr } = useApp();
  const k = todayKey();
  const [ml, setMl] = useState(0);
  const [goal, setGoal] = useState('2000');
  useEffect(() => {
    setMl(ls.get(`bc_water_${k}`, 0));
    setGoal(String(ls.get('bc_water_goal', 2000)));
  }, [k]);
  const add = (v: number) => {
    const n = Math.max(0, ml + v);
    setMl(n);
    ls.set(`bc_water_${k}`, n);
  };
  const g = Math.max(500, num(goal) || 2000);
  const pct = Math.min(1, ml / g);
  return (
    <Section title={tr('Uống nước hôm nay', 'Water today')} hint={tr('Mục tiêu tự đặt, mỗi người một khác. Không phải lời khuyên y tế.', 'Your own goal; needs differ. Not medical advice.')}>
      <div className="flex items-center gap-5">
        <div className="relative h-28 w-16 shrink-0 overflow-hidden rounded-b-2xl rounded-t-md border-2 border-line bg-surface2">
          <div className="absolute inset-x-0 bottom-0 origin-bottom bg-[#4a90c2]/70 transition-transform duration-700" style={{ height: '100%', transform: `scaleY(${pct})` }} />
        </div>
        <div className="flex-1">
          <p className="font-display text-3xl">{ml}<span className="text-base text-muted"> / {g} ml</span></p>
          <div className="mt-2 flex flex-wrap gap-2">
            {[150, 250, 500].map((v) => <button key={v} className="btn-ghost !h-9 !text-xs" onClick={() => add(v)}><Plus size={12} /> {v}</button>)}
            <button className="icon-btn" onClick={() => add(-250)} aria-label="minus"><Minus size={14} /></button>
          </div>
          <label className="mt-3 flex items-center gap-2 text-xs text-muted">{tr('Mục tiêu', 'Goal')}<input className="input !w-24 !py-1" inputMode="numeric" value={goal} onChange={(e) => { setGoal(e.target.value); const v = num(e.target.value); if (v >= 500) ls.set('bc_water_goal', v); }} />ml</label>
        </div>
      </div>
    </Section>
  );
}

function Sleep() {
  const { tr } = useApp();
  const [wake, setWake] = useState('06:30');
  const [h, m] = wake.split(':').map(Number);
  const base = (Number.isFinite(h) ? h : 6) * 60 + (Number.isFinite(m) ? m : 0);
  const fmtT = (x: number) => { const v = ((x % 1440) + 1440) % 1440; return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`; };
  // Chu kỳ ngủ ~90 phút, cộng 15 phút để chìm vào giấc
  const opts = [6, 5, 4].map((c) => ({ c, t: fmtT(base - c * 90 - 15) }));
  return (
    <Section title={tr('Giờ đi ngủ gợi ý', 'Bedtime planner')} hint={tr('Ước tính theo chu kỳ ngủ khoảng 90 phút và 15 phút để chìm vào giấc. Mỗi người mỗi khác.', 'Estimate from ~90-minute cycles plus 15 min to fall asleep. Individuals vary.')}>
      <label className="mb-3 flex items-center gap-2 text-sm">{tr('Tôi cần dậy lúc', 'I wake at')} <input type="time" className="input !w-auto" value={wake} onChange={(e) => setWake(e.target.value)} /></label>
      <div className="grid grid-cols-3 gap-2">
        {opts.map((o) => (
          <div key={o.c} className="card p-3 text-center">
            <p className="font-display text-2xl">{o.t}</p>
            <p className="text-[11px] text-muted">{o.c} {tr('chu kỳ', 'cycles')} · {(o.c * 1.5).toFixed(1).replace('.0', '')}h</p>
          </div>
        ))}
      </div>
    </Section>
  );
}

export default function Wellness() {
  return (
    <>
      <Mood />
      <Water />
      <Sleep />
    </>
  );
}
