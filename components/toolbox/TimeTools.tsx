'use client';

import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Plus, RotateCcw, Trash2, Flag, Minus } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { ls, uid, num } from './kit';

let actx: AudioContext | null = null;
const ctx = () => {
  if (!actx) actx = new (window.AudioContext || (window as any).webkitAudioContext)();
  if (actx.state === 'suspended') void actx.resume();
  return actx;
};
function beep(freq = 880, dur = 0.12, when = 0, vol = 0.25) {
  const c = ctx();
  const o = c.createOscillator();
  const g = c.createGain();
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol, c.currentTime + when);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + when + dur);
  o.connect(g).connect(c.destination);
  o.start(c.currentTime + when);
  o.stop(c.currentTime + when + dur + 0.02);
}
const ring = () => {
  try { [0, 0.25, 0.5].forEach((w) => beep(990, 0.18, w)); navigator.vibrate?.([200, 100, 200]); } catch { /* bỏ qua */ }
};
const pad = (n: number, l = 2) => String(Math.floor(n)).padStart(l, '0');

function Stopwatch() {
  const { tr } = useApp();
  const [run, setRun] = useState(false);
  const [el, setEl] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);
  const base = useRef(0);
  useEffect(() => {
    if (!run) return;
    const t0 = performance.now() - base.current;
    const id = setInterval(() => { base.current = performance.now() - t0; setEl(base.current); }, 40);
    return () => clearInterval(id);
  }, [run]);
  const f = (ms: number) => `${pad(ms / 60000)}:${pad((ms / 1000) % 60)}.${pad((ms % 1000) / 10)}`;
  return (
    <Section title={tr('Đồng hồ bấm giờ', 'Stopwatch')}>
      <p className="font-mono text-5xl tabular-nums">{f(el)}</p>
      <div className="mt-3 flex gap-2">
        <button className="btn-primary !h-10" onClick={() => setRun(!run)}>{run ? <><Pause size={15} /> {tr('Dừng', 'Pause')}</> : <><Play size={15} /> {el ? tr('Tiếp tục', 'Resume') : tr('Bắt đầu', 'Start')}</>}</button>
        <button className="btn-ghost !h-10" disabled={!run} onClick={() => setLaps([el, ...laps])}><Flag size={15} /> {tr('Vòng', 'Lap')}</button>
        <button className="btn-ghost !h-10" onClick={() => { setRun(false); setEl(0); base.current = 0; setLaps([]); }}><RotateCcw size={15} /></button>
      </div>
      {laps.length > 0 && <ol className="mt-3 max-h-40 space-y-1 overflow-auto font-mono text-sm">{laps.map((l, i) => <li key={i} className="flex justify-between border-b border-line py-1"><span className="text-muted">#{laps.length - i}</span><span>{f(l)}</span><span className="text-muted">+{f(l - (laps[i + 1] ?? 0))}</span></li>)}</ol>}
    </Section>
  );
}

function Timer() {
  const { tr } = useApp();
  const [m, setM] = useState('5');
  const [s, setS] = useState('0');
  const [end, setEnd] = useState<number | null>(null);
  const [left, setLeft] = useState(0);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!end) return;
    const id = setInterval(() => {
      const l = end - Date.now();
      if (l <= 0) { setEnd(null); setLeft(0); setDone(true); ring(); } else setLeft(l);
    }, 200);
    return () => clearInterval(id);
  }, [end]);
  const total = Math.max(1, Math.round(num(m) * 60 + num(s)));
  const start = (secs: number) => { setDone(false); setEnd(Date.now() + secs * 1000); setLeft(secs * 1000); ctx(); };
  const sec = Math.ceil(left / 1000);
  return (
    <Section title={tr('Hẹn giờ đếm ngược', 'Countdown timer')} hint={tr('Chỉ kêu khi trang này còn mở trên máy.', 'Rings only while this page stays open.')}>
      {end || done ? (
        <div className="text-center">
          <p className={`font-mono text-6xl tabular-nums ${done ? 'text-primary' : ''}`}>{done ? '00:00' : `${pad(sec / 60)}:${pad(sec % 60)}`}</p>
          {done && <p className="mt-1 text-sm text-primary">{tr('Hết giờ!', "Time's up!")}</p>}
          <button className="btn-ghost mt-3" onClick={() => { setEnd(null); setDone(false); }}>{done ? tr('Xong', 'OK') : tr('Hủy', 'Cancel')}</button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">{[1, 3, 5, 10, 15, 25, 45].map((x) => <button key={x} className="chip hover:text-ink" onClick={() => start(x * 60)}>{x} {tr('phút', 'min')}</button>)}</div>
          <div className="mt-3 flex items-center gap-2">
            <input className="input !w-20 text-center" inputMode="numeric" value={m} onChange={(e) => setM(e.target.value)} /> <span className="text-muted">{tr('phút', 'min')}</span>
            <input className="input !w-20 text-center" inputMode="numeric" value={s} onChange={(e) => setS(e.target.value)} /> <span className="text-muted">{tr('giây', 'sec')}</span>
            <button className="btn-primary !h-10 ml-auto" onClick={() => start(total)}><Play size={15} /> {tr('Bắt đầu', 'Start')}</button>
          </div>
        </>
      )}
    </Section>
  );
}

function Metronome() {
  const { tr } = useApp();
  const [bpm, setBpm] = useState(100);
  const [beats, setBeats] = useState(4);
  const [on, setOn] = useState(false);
  const [dot, setDot] = useState(-1);
  const st = useRef({ next: 0, i: 0 });
  useEffect(() => {
    if (!on) { setDot(-1); return; }
    const c = ctx();
    st.current = { next: c.currentTime + 0.05, i: 0 };
    const id = setInterval(() => {
      while (st.current.next < c.currentTime + 0.12) {
        const o = c.createOscillator(), g = c.createGain();
        const accent = st.current.i % beats === 0;
        o.frequency.value = accent ? 1200 : 800;
        g.gain.setValueAtTime(0.3, st.current.next);
        g.gain.exponentialRampToValueAtTime(0.0001, st.current.next + 0.06);
        o.connect(g).connect(c.destination);
        o.start(st.current.next);
        o.stop(st.current.next + 0.08);
        const idx = st.current.i % beats;
        setTimeout(() => setDot(idx), Math.max(0, (st.current.next - c.currentTime) * 1000));
        st.current.next += 60 / bpm;
        st.current.i++;
      }
    }, 25);
    return () => clearInterval(id);
  }, [on, bpm, beats]);
  return (
    <Section title={tr('Máy đếm nhịp (metronome)', 'Metronome')}>
      <div className="flex items-center gap-4">
        <p className="font-display text-5xl">{bpm}<span className="text-base text-muted"> BPM</span></p>
        <button className="btn-primary !h-10 ml-auto" onClick={() => setOn(!on)}>{on ? <><Pause size={15} /> {tr('Dừng', 'Stop')}</> : <><Play size={15} /> {tr('Chạy', 'Start')}</>}</button>
      </div>
      <input type="range" min={30} max={240} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} className="mt-3 w-full accent-[rgb(var(--primary))]" aria-label="BPM" />
      <div className="mt-3 flex items-center gap-3">
        <div className="seg">{[2, 3, 4, 6].map((b) => <button key={b} aria-pressed={beats === b} onClick={() => setBeats(b)}>{b}/4</button>)}</div>
        <div className="flex gap-1.5">{Array.from({ length: beats }, (_, i) => <span key={i} className={`h-3.5 w-3.5 rounded-full border border-line ${dot === i ? (i === 0 ? 'bg-primary' : 'bg-ink') : 'bg-surface2'}`} />)}</div>
      </div>
    </Section>
  );
}

type T = { id: string; n: string; v: number };
function Tally() {
  const { tr } = useApp();
  const [list, setList] = useState<T[]>([]);
  const [n, setN] = useState('');
  useEffect(() => setList(ls.get<T[]>('bc_tally', [{ id: 'a', n: tr('Ly nước', 'Glasses'), v: 0 }])), []);
  const save = (l: T[]) => { setList(l); ls.set('bc_tally', l); };
  const bump = (id: string, d: number) => { save(list.map((x) => (x.id === id ? { ...x, v: Math.max(0, x.v + d) } : x))); try { navigator.vibrate?.(6); } catch { /* bỏ qua */ } };
  return (
    <Section title={tr('Bộ đếm bấm', 'Tally counters')} hint={tr('Đếm bất cứ thứ gì: số lần, số cốc, số vòng. Tự lưu.', 'Count anything. Autosaved.')}>
      <div className="grid gap-2 sm:grid-cols-2">
        {list.map((x) => (
          <div key={x.id} className="card flex items-center gap-2 p-3">
            <div className="min-w-0 flex-1"><p className="truncate text-sm text-muted">{x.n}</p><p className="font-display text-3xl tabular-nums">{x.v}</p></div>
            <button className="icon-btn !h-10 !w-10 border border-line" onClick={() => bump(x.id, -1)} aria-label="minus"><Minus size={16} /></button>
            <button className="btn-primary !h-10 !w-10 !px-0" onClick={() => bump(x.id, 1)} aria-label="plus"><Plus size={18} /></button>
            <button className="icon-btn hover:!text-danger" onClick={() => save(list.filter((y) => y.id !== x.id))} aria-label="delete"><Trash2 size={13} /></button>
          </div>
        ))}
      </div>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!n.trim()) return; save([...list, { id: uid(), n: n.trim().slice(0, 30), v: 0 }]); setN(''); }}>
        <input className="input" value={n} onChange={(e) => setN(e.target.value)} placeholder={tr('Thêm bộ đếm mới', 'New counter')} />
        <button className="btn-ghost"><Plus size={15} /></button>
      </form>
    </Section>
  );
}

const PATTERNS: Record<string, { name: string; ph: [string, number][] }> = {
  s478: { name: '4-7-8', ph: [['in', 4], ['hold', 7], ['out', 8]] },
  box: { name: 'Box 4-4-4-4', ph: [['in', 4], ['hold', 4], ['out', 4], ['hold', 4]] },
  calm: { name: '5-5', ph: [['in', 5], ['out', 5]] },
};
function Breathing() {
  const { tr } = useApp();
  const [p, setP] = useState('calm');
  const [on, setOn] = useState(false);
  const [i, setI] = useState(0);
  const [cycles, setCycles] = useState(0);
  const pat = PATTERNS[p];
  useEffect(() => {
    if (!on) return;
    const [, secs] = pat.ph[i];
    const id = setTimeout(() => {
      const ni = (i + 1) % pat.ph.length;
      if (ni === 0) setCycles((c) => c + 1);
      setI(ni);
    }, secs * 1000);
    return () => clearTimeout(id);
  }, [on, i, pat]);
  const [kind, secs] = pat.ph[i] ?? pat.ph[0];
  const label = { in: tr('Hít vào', 'Inhale'), hold: tr('Giữ', 'Hold'), out: tr('Thở ra', 'Exhale') }[kind as 'in'];
  // Hít vào = to, giữ = giữ nguyên, thở ra = nhỏ. Chỉ animate transform
  const holdBig = kind === 'hold' && pat.ph[(i + pat.ph.length - 1) % pat.ph.length][0] === 'in';
  const scale = !on ? 0.6 : kind === 'in' || holdBig ? 1 : 0.6;
  return (
    <Section title={tr('Tập thở thư giãn', 'Breathing')} hint={tr('Bài tập thư giãn nhẹ, không thay thế tư vấn y tế. Nếu thấy chóng mặt hãy dừng lại.', 'A light relaxation exercise, not medical advice. Stop if you feel dizzy.')}>
      <div className="seg mb-4">{Object.entries(PATTERNS).map(([k, v]) => <button key={k} aria-pressed={p === k} onClick={() => { setP(k); setOn(false); setI(0); }}>{v.name}</button>)}</div>
      <div className="flex flex-col items-center gap-3 py-2">
        <div className="relative grid h-44 w-44 place-items-center">
          <div className="h-44 w-44 rounded-full bg-primary/25" style={{ transform: `scale(${scale})`, transition: on ? `transform ${kind === 'hold' ? 0.2 : secs}s ease-in-out` : 'transform .4s', willChange: 'transform' }} />
          <p className="font-display absolute text-2xl">{on ? label : tr('Sẵn sàng', 'Ready')}</p>
        </div>
        <button className="btn-primary" onClick={() => { setOn(!on); setI(0); setCycles(0); }}>{on ? tr('Dừng', 'Stop') : tr('Bắt đầu', 'Start')}</button>
        {on && <p className="text-xs text-muted">{tr('Số nhịp đã hoàn thành', 'Cycles done')}: {cycles}</p>}
      </div>
    </Section>
  );
}

function EyeRest() {
  const { tr } = useApp();
  const [on, setOn] = useState(false);
  const [phase, setPhase] = useState<'work' | 'rest'>('work');
  const [left, setLeft] = useState(20 * 60);
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => {
      setLeft((l) => {
        if (l > 1) return l - 1;
        ring();
        setPhase((p) => (p === 'work' ? 'rest' : 'work'));
        return phase === 'work' ? 20 : 20 * 60;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [on, phase]);
  return (
    <Section title={tr('Nhắc nghỉ mắt 20-20-20', '20-20-20 eye rest')} hint={tr('Cứ 20 phút nhìn xa khoảng 6 mét trong 20 giây. Chỉ nhắc khi trang này còn mở.', 'Every 20 minutes look ~6 m away for 20 s. Works only while this page is open.')}>
      <div className="flex items-center gap-4">
        <p className={`font-mono text-4xl tabular-nums ${phase === 'rest' && on ? 'text-primary' : ''}`}>{pad(left / 60)}:{pad(left % 60)}</p>
        <p className="text-sm text-muted">{on ? (phase === 'work' ? tr('Đang làm việc', 'Working') : tr('Nhìn ra xa ngay!', 'Look away now!')) : tr('Đang tắt', 'Off')}</p>
        <button className="btn-primary !h-10 ml-auto" onClick={() => { setOn(!on); setPhase('work'); setLeft(20 * 60); ctx(); }}>{on ? tr('Tắt', 'Off') : tr('Bật', 'On')}</button>
      </div>
    </Section>
  );
}

export default function TimeTools() {
  return (
    <>
      <Stopwatch />
      <Timer />
      <Metronome />
      <Tally />
      <Breathing />
      <EyeRest />
    </>
  );
}
