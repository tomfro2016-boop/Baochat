'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Braces, CalendarClock, CalendarDays, Calculator, Check, Copy, Dices, Heart, KeyRound, Pause, Palette, PenLine, Play, RotateCcw, Ruler, StickyNote, Timer, Trash2, Volume2, GraduationCap, Leaf, Wallet, AlarmClock, CalendarRange, Binary, Mic, Gamepad2, ListChecks, TextCursorInput, type LucideIcon } from 'lucide-react';
import { Page, Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { numberToVietnamese } from '@/lib/client/vnWords';
import { noAccent } from '@/lib/fin';
import { Search as SearchIcon, Star, X as XIcon } from 'lucide-react';
import { ls, num, fmt, todayKey, Row, In } from '@/components/toolbox/kit';
import { burst } from '@/lib/client/pm';
import Board from '@/components/toolbox/Board';
import Random from '@/components/toolbox/Random';
import Events from '@/components/toolbox/Events';
import ColorTools from '@/components/toolbox/ColorTools';
import DevTools from '@/components/toolbox/DevTools';
import WriteExtra from '@/components/toolbox/WriteExtra';
import LifeCalc from '@/components/toolbox/LifeCalc';
import Pocket from '@/components/toolbox/Pocket';
import Study from '@/components/toolbox/Study';
import Wellness from '@/components/toolbox/Wellness';
import Money from '@/components/toolbox/Money';
import TimeTools from '@/components/toolbox/TimeTools';
import CalendarTools from '@/components/toolbox/CalendarTools';
import NumTools from '@/components/toolbox/NumTools';
import MediaTools from '@/components/toolbox/MediaTools';
import Games from '@/components/toolbox/Games';
import Plan from '@/components/toolbox/Plan';
import TextExtra from '@/components/toolbox/TextExtra';


type Tab = 'focus' | 'pocket' | 'calc' | 'units' | 'dates' | 'text' | 'board' | 'random' | 'events' | 'color' | 'dev' | 'write' | 'life' | 'study' | 'well' | 'money' | 'time' | 'cal' | 'num' | 'media' | 'games' | 'plan' | 'textx';

/* ---------- Tập trung: Pomodoro + việc + âm nền ---------- */
function Focus() {
  const { tr } = useApp();
  const MODES = { focus: 25, short: 5, long: 15 } as const;
  type M = keyof typeof MODES;
  const [mode, setMode] = useState<M>('focus');
  const [mins, setMins] = useState<Record<M, number>>({ focus: 25, short: 5, long: 15 });
  const [left, setLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const endAt = useRef(0);
  const [done, setDone] = useState(0);
  const [tasks, setTasks] = useState<{ id: string; t: string; ok: boolean }[]>([]);
  const [nt, setNt] = useState('');
  const [noise, setNoise] = useState<'off' | 'white' | 'brown' | 'rain'>('off');
  const [vol, setVol] = useState(0.3);
  const ctx = useRef<AudioContext | null>(null);
  const src = useRef<AudioBufferSourceNode | null>(null);
  const gain = useRef<GainNode | null>(null);

  useEffect(() => {
    setMins(ls.get('bc_pomo_mins', { focus: 25, short: 5, long: 15 }));
    setDone(ls.get(`bc_pomo_${todayKey()}`, 0));
    setTasks(ls.get('bc_focus_tasks', []));
  }, []);
  useEffect(() => {
    if (!running) setLeft(mins[mode] * 60);
  }, [mode, mins, running]);

  const beep = useCallback(() => {
    try {
      const c = new (window.AudioContext || (window as any).webkitAudioContext)();
      [0, 0.25, 0.5].forEach((t) => {
        const o = c.createOscillator();
        const g = c.createGain();
        o.frequency.value = 880;
        g.gain.setValueAtTime(0.15, c.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + t + 0.2);
        o.connect(g).connect(c.destination);
        o.start(c.currentTime + t);
        o.stop(c.currentTime + t + 0.22);
      });
    } catch {
      /* bỏ qua */
    }
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const l = Math.max(0, Math.round((endAt.current - Date.now()) / 1000));
      setLeft(l);
      if (l <= 0) {
        setRunning(false);
        beep();
        burst(window.innerWidth / 2, window.innerHeight / 3);
        if (mode === 'focus') {
          setDone((d) => {
            ls.set(`bc_pomo_${todayKey()}`, d + 1);
            return d + 1;
          });
        }
        try {
          if ('Notification' in window && Notification.permission === 'granted') new Notification(mode === 'focus' ? 'Hết phiên tập trung, nghỉ chút nhé' : 'Hết giờ nghỉ, quay lại làm việc');
        } catch {
          /* bỏ qua */
        }
      }
    }, 500);
    return () => clearInterval(id);
  }, [running, mode, beep]);

  useEffect(() => {
    const mm = String(Math.floor(left / 60)).padStart(2, '0');
    const ss = String(left % 60).padStart(2, '0');
    document.title = running ? `${mm}:${ss} · Baochat` : 'Baochat';
    return () => {
      document.title = 'Baochat';
    };
  }, [left, running]);

  const toggle = () => {
    if (running) {
      setRunning(false);
      return;
    }
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
    endAt.current = Date.now() + left * 1000;
    setRunning(true);
  };

  // Âm nền tạo bằng WebAudio, không tải file, không tốn token
  const stopNoise = () => {
    try {
      src.current?.stop();
    } catch {
      /* bỏ qua */
    }
    src.current = null;
  };
  const startNoise = (kind: 'white' | 'brown' | 'rain') => {
    stopNoise();
    const c = ctx.current ?? new (window.AudioContext || (window as any).webkitAudioContext)();
    ctx.current = c;
    const len = c.sampleRate * 3;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'white') data[i] = w * 0.5;
      else {
        last = (last + 0.02 * w) / 1.02;
        data[i] = last * (kind === 'brown' ? 3.5 : 2);
      }
    }
    const s = c.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    const g = c.createGain();
    g.gain.value = vol;
    gain.current = g;
    if (kind === 'rain') {
      const f = c.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 800;
      s.connect(f).connect(g).connect(c.destination);
    } else s.connect(g).connect(c.destination);
    s.start();
    src.current = s;
  };
  useEffect(() => {
    if (gain.current) gain.current.gain.value = vol;
  }, [vol]);
  useEffect(() => () => stopNoise(), []);
  const pickNoise = (k: 'off' | 'white' | 'brown' | 'rain') => {
    setNoise(k);
    if (k === 'off') stopNoise();
    else startNoise(k);
  };

  const saveTasks = (t: typeof tasks) => {
    setTasks(t);
    ls.set('bc_focus_tasks', t);
  };
  const total = mins[mode] * 60;
  const pct = total ? ((total - left) / total) * 100 : 0;
  const R = 88;
  const C = 2 * Math.PI * R;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Section title={tr('Đồng hồ tập trung', 'Focus timer')} hint={tr('Làm theo từng phiên, nghỉ ngắn giữa các phiên. Tiêu đề tab hiện thời gian còn lại.', 'Work in sessions with short breaks. The tab title shows time left.')}>
        <div className="seg mb-4">
          {(['focus', 'short', 'long'] as M[]).map((m) => (
            <button key={m} aria-pressed={mode === m} onClick={() => { setRunning(false); setMode(m); }}>
              {m === 'focus' ? tr('Tập trung', 'Focus') : m === 'short' ? tr('Nghỉ ngắn', 'Short break') : tr('Nghỉ dài', 'Long break')}
            </button>
          ))}
        </div>
        <div className="flex flex-col items-center">
          <div className="relative h-52 w-52">
            <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90">
              <circle cx="100" cy="100" r={R} fill="none" stroke="rgb(var(--line))" strokeWidth="8" />
              <circle cx="100" cy="100" r={R} fill="none" stroke="rgb(var(--primary))" strokeWidth="8" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-5xl font-medium tabular-nums">{String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}</span>
              <span className="mono-label mt-1">{tr('hôm nay', 'today')}: {done} {tr('phiên', 'sessions')}</span>
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <button className="btn-primary" onClick={toggle}>{running ? <><Pause size={15} /> {tr('Tạm dừng', 'Pause')}</> : <><Play size={15} /> {tr('Bắt đầu', 'Start')}</>}</button>
            <button className="btn-ghost" onClick={() => { setRunning(false); setLeft(mins[mode] * 60); }}><RotateCcw size={15} /> {tr('Đặt lại', 'Reset')}</button>
          </div>
          <div className="mt-4 flex items-center gap-2 text-sm text-muted">
            {tr('Độ dài (phút):', 'Length (min):')}
            {(['focus', 'short', 'long'] as M[]).map((m) => (
              <input key={m} type="number" min={1} max={120} className="input !w-16 !py-1 text-center" value={mins[m]} disabled={running} onChange={(e) => { const v = Math.max(1, Math.min(120, Number(e.target.value) || 1)); const n = { ...mins, [m]: v }; setMins(n); ls.set('bc_pomo_mins', n); }} aria-label={m} />
            ))}
          </div>
        </div>
      </Section>

      <div className="space-y-4">
        <Section title={tr('Việc cần xong trong phiên', 'Session tasks')}>
          <form className="mb-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!nt.trim()) return; saveTasks([...tasks, { id: Math.random().toString(36).slice(2), t: nt.trim().slice(0, 120), ok: false }]); setNt(''); }}>
            <input className="input" value={nt} onChange={(e) => setNt(e.target.value)} placeholder={tr('Thêm việc rồi Enter', 'Add a task, press Enter')} />
          </form>
          <ul className="space-y-1">
            {tasks.length === 0 && <li className="text-sm text-muted">{tr('Chưa có việc nào.', 'No tasks yet.')}</li>}
            {tasks.map((t) => (
              <li key={t.id} className="group flex items-center gap-2 text-sm">
                <input type="checkbox" checked={t.ok} onChange={(e) => { if (!t.ok) { const r = e.currentTarget.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 26); } saveTasks(tasks.map((x) => (x.id === t.id ? { ...x, ok: !x.ok } : x))); }} />
                <span className={`flex-1 ${t.ok ? 'text-muted line-through' : ''}`}>{t.t}</span>
                <button className="text-muted opacity-0 hover:text-danger group-hover:opacity-100 max-lg:opacity-100" onClick={() => saveTasks(tasks.filter((x) => x.id !== t.id))} aria-label="Delete"><Trash2 size={13} /></button>
              </li>
            ))}
          </ul>
          {tasks.some((t) => t.ok) && <button className="mt-2 text-xs text-muted hover:text-ink" onClick={() => saveTasks(tasks.filter((t) => !t.ok))}>{tr('Xóa việc đã xong', 'Clear done')}</button>}
        </Section>
        <Section title={tr('Âm nền', 'Background sound')} hint={tr('Tạo ngay trên máy bạn, không cần mạng.', 'Generated on your device, works offline.')}>
          <div className="seg mb-3">
            {([['off', tr('Tắt', 'Off')], ['white', tr('Ồn trắng', 'White')], ['brown', tr('Ồn nâu', 'Brown')], ['rain', tr('Mưa', 'Rain')]] as const).map(([k, l]) => (
              <button key={k} aria-pressed={noise === k} onClick={() => pickNoise(k)}>{l}</button>
            ))}
          </div>
          <label className="flex items-center gap-3 text-sm text-muted">
            <Volume2 size={15} /> <input type="range" min={0} max={1} step={0.05} value={vol} onChange={(e) => setVol(Number(e.target.value))} className="flex-1" />
          </label>
        </Section>
      </div>
    </div>
  );
}

/* ---------- Máy tính nhanh ---------- */
function Calc() {
  const { tr } = useApp();
  const [bill, setBill] = useState('500000'), [tip, setTip] = useState('10'), [ppl, setPpl] = useState('4');
  const [price, setPrice] = useState('1200000'), [disc, setDisc] = useState('30'), [disc2, setDisc2] = useState('0');
  const [loan, setLoan] = useState('100000000'), [rate, setRate] = useState('9'), [months, setMonths] = useState('24');
  const [a, setA] = useState('15'), [b, setB] = useState('200'), [c, setC] = useState('80'), [d, setD] = useState('100');
  const total = num(bill) * (1 + num(tip) / 100);
  const afterOne = num(price) * (1 - num(disc) / 100);
  const final = afterOne * (1 - (num(disc2) || 0) / 100);
  const P = num(loan), r = num(rate) / 100 / 12, n = num(months);
  const pay = r === 0 ? P / n : (P * r) / (1 - Math.pow(1 + r, -n));
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Section title={tr('Chia tiền', 'Split the bill')}>
        <div className="grid grid-cols-3 gap-2"><In label={tr('Hóa đơn', 'Bill')} value={bill} onChange={setBill} /><In label={tr('Tip', 'Tip')} value={tip} onChange={setTip} suffix="%" /><In label={tr('Số người', 'People')} value={ppl} onChange={setPpl} /></div>
        <div className="mt-3"><Row label={tr('Tổng', 'Total')} value={`${fmt(total)} đ`} /><Row label={tr('Mỗi người', 'Per person')} value={`${fmt(total / (num(ppl) || 1))} đ`} /></div>
      </Section>
      <Section title={tr('Giảm giá', 'Discount')} hint={tr('Có thể cộng thêm mã giảm thứ hai.', 'Optionally stack a second discount.')}>
        <div className="grid grid-cols-3 gap-2"><In label={tr('Giá gốc', 'Price')} value={price} onChange={setPrice} /><In label={tr('Giảm', 'Off')} value={disc} onChange={setDisc} suffix="%" /><In label={tr('Giảm thêm', 'Extra')} value={disc2} onChange={setDisc2} suffix="%" /></div>
        <div className="mt-3"><Row label={tr('Giá cuối', 'Final price')} value={`${fmt(final)} đ`} /><Row label={tr('Tiết kiệm', 'You save')} value={`${fmt(num(price) - final)} đ`} /></div>
      </Section>
      <Section title={tr('Vay trả góp (gốc + lãi giảm dần)', 'Loan payment')} hint={tr('Ước tính để tham khảo. Ngân hàng có thể tính khác.', 'An estimate; your lender may compute differently.')}>
        <div className="grid grid-cols-3 gap-2"><In label={tr('Số tiền vay', 'Amount')} value={loan} onChange={setLoan} /><In label={tr('Lãi/năm', 'Rate/yr')} value={rate} onChange={setRate} suffix="%" /><In label={tr('Số tháng', 'Months')} value={months} onChange={setMonths} /></div>
        <div className="mt-3"><Row label={tr('Trả mỗi tháng', 'Monthly')} value={`${fmt(pay)} đ`} /><Row label={tr('Tổng lãi', 'Total interest')} value={`${fmt(pay * n - P)} đ`} /></div>
      </Section>
      <Section title={tr('Phần trăm', 'Percent')}>
        <div className="grid grid-cols-2 gap-2"><In label="X %" value={a} onChange={setA} suffix="%" /><In label={tr('của Y', 'of Y')} value={b} onChange={setB} /></div>
        <Row label={tr('Kết quả', 'Result')} value={fmt((num(a) / 100) * num(b), 2)} />
        <div className="mt-3 grid grid-cols-2 gap-2"><In label={tr('Giá trị cũ', 'Old')} value={c} onChange={setC} /><In label={tr('Giá trị mới', 'New')} value={d} onChange={setD} /></div>
        <Row label={tr('Thay đổi', 'Change')} value={`${fmt(((num(d) - num(c)) / num(c)) * 100, 2)}%`} />
      </Section>
    </div>
  );
}

/* ---------- Đổi đơn vị ---------- */
const UNITS: Record<string, { label: string; to: Record<string, number> }> = {
  length: { label: 'Chiều dài', to: { mm: 0.001, cm: 0.01, m: 1, km: 1000, inch: 0.0254, ft: 0.3048, yard: 0.9144, dặm: 1609.344 } },
  weight: { label: 'Khối lượng', to: { g: 0.001, kg: 1, tạ: 100, tấn: 1000, oz: 0.028349523, lb: 0.45359237, lượng: 0.0375 } },
  area: { label: 'Diện tích', to: { 'm²': 1, 'km²': 1e6, ha: 1e4, 'ft²': 0.09290304, acre: 4046.8564, công: 1000 } },
  volume: { label: 'Thể tích', to: { ml: 0.001, lít: 1, 'm³': 1000, 'fl oz': 0.0295735, cup: 0.236588, gallon: 3.78541 } },
  data: { label: 'Dung lượng', to: { B: 1, KB: 1024, MB: 1048576, GB: 1073741824, TB: 1099511627776 } },
  speed: { label: 'Tốc độ', to: { 'm/s': 1, 'km/h': 1 / 3.6, mph: 0.44704, 'nút': 0.514444 } },
  temp: { label: 'Nhiệt độ', to: { '°C': 1, '°F': 1, K: 1 } },
};
function Units() {
  const { tr } = useApp();
  const [cat, setCat] = useState('length');
  const keys = Object.keys(UNITS[cat].to);
  const [from, setFrom] = useState('m'), [to, setTo] = useState('cm'), [v, setV] = useState('1');
  const pick = (c: string) => { setCat(c); const k = Object.keys(UNITS[c].to); setFrom(k[0]); setTo(k[1] ?? k[0]); };
  const x = num(v);
  let out = NaN;
  if (cat === 'temp') {
    const c = from === '°C' ? x : from === '°F' ? ((x - 32) * 5) / 9 : x - 273.15;
    out = to === '°C' ? c : to === '°F' ? (c * 9) / 5 + 32 : c + 273.15;
  } else out = (x * UNITS[cat].to[from]) / UNITS[cat].to[to];
  return (
    <Section title={tr('Đổi đơn vị', 'Unit converter')}>
      <div className="seg mb-4 flex-wrap">
        {Object.entries(UNITS).map(([k, u]) => <button key={k} aria-pressed={cat === k} onClick={() => pick(k)}>{u.label}</button>)}
      </div>
      <div className="grid items-end gap-3 sm:grid-cols-[1fr_8rem_auto_1fr_8rem]">
        <In label={tr('Giá trị', 'Value')} value={v} onChange={setV} />
        <select className="input" value={from} onChange={(e) => setFrom(e.target.value)}>{keys.map((k) => <option key={k}>{k}</option>)}</select>
        <button className="btn-ghost !px-3" onClick={() => { setFrom(to); setTo(from); }} aria-label="swap">⇄</button>
        <div><span className="label">{tr('Kết quả', 'Result')}</span><div className="input font-mono tabular-nums">{fmt(out, 6)}</div></div>
        <select className="input" value={to} onChange={(e) => setTo(e.target.value)}>{keys.map((k) => <option key={k}>{k}</option>)}</select>
      </div>
      <p className="mt-3 text-xs text-muted">{tr('1 lượng = 37,5 g, 1 công = 1.000 m² (công đất phổ biến miền Nam).', '1 lượng = 37.5 g, 1 công = 1,000 m².')}</p>
    </Section>
  );
}

/* ---------- Ngày tháng ---------- */
function Dates() {
  const { tr } = useApp();
  const t = todayKey();
  const [d1, setD1] = useState(t), [d2, setD2] = useState(t), [base, setBase] = useState(t), [add, setAdd] = useState('30');
  const dd = Math.round((Date.parse(d2) - Date.parse(d1)) / 86400e3);
  const target = new Date(Date.parse(base) + (num(add) || 0) * 86400e3);
  const wd = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
  const ok = !Number.isNaN(target.getTime());
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Section title={tr('Khoảng cách giữa hai ngày', 'Days between dates')}>
        <div className="grid grid-cols-2 gap-2">
          <label><span className="label">{tr('Từ', 'From')}</span><input type="date" className="input" value={d1} onChange={(e) => setD1(e.target.value)} /></label>
          <label><span className="label">{tr('Đến', 'To')}</span><input type="date" className="input" value={d2} onChange={(e) => setD2(e.target.value)} /></label>
        </div>
        <div className="mt-3">
          <Row label={tr('Số ngày', 'Days')} value={Number.isNaN(dd) ? '—' : fmt(Math.abs(dd))} />
          <Row label={tr('Số tuần', 'Weeks')} value={Number.isNaN(dd) ? '—' : `${fmt(Math.floor(Math.abs(dd) / 7))} + ${Math.abs(dd) % 7}`} />
          <Row label={tr('Xấp xỉ', 'About')} value={Number.isNaN(dd) ? '—' : `${(Math.abs(dd) / 30.44).toFixed(1)} ${tr('tháng', 'months')}`} />
        </div>
      </Section>
      <Section title={tr('Cộng/trừ ngày', 'Add or subtract days')} hint={tr('Nhập số âm để lùi về trước.', 'Use a negative number to go back.')}>
        <div className="grid grid-cols-2 gap-2">
          <label><span className="label">{tr('Từ ngày', 'Start')}</span><input type="date" className="input" value={base} onChange={(e) => setBase(e.target.value)} /></label>
          <In label={tr('Số ngày', 'Days')} value={add} onChange={setAdd} />
        </div>
        <div className="mt-3">
          <Row label={tr('Ngày kết quả', 'Result date')} value={ok ? target.toISOString().slice(0, 10) : '—'} />
          <Row label={tr('Thứ', 'Weekday')} value={ok ? wd[target.getUTCDay()] : '—'} />
        </div>
      </Section>
    </div>
  );
}

/* ---------- Văn bản & mật khẩu ---------- */
function TextTools() {
  const { tr } = useApp();
  const [txt, setTxt] = useState('');
  const [n, setN] = useState('1250000');
  const [len, setLen] = useState(16), [sym, setSym] = useState(true), [numb, setNumb] = useState(true), [up, setUp] = useState(true);
  const [pw, setPw] = useState('');
  const [copied, setCopied] = useState(false);
  const words = txt.trim() ? txt.trim().split(/\s+/).length : 0;
  const sentences = (txt.match(/[.!?…]+(\s|$)/g) || []).length;
  const gen = useCallback(() => {
    let chars = 'abcdefghijkmnopqrstuvwxyz';
    if (up) chars += 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    if (numb) chars += '23456789';
    if (sym) chars += '!@#$%^&*-_=+?';
    const arr = new Uint32Array(len);
    crypto.getRandomValues(arr);
    setPw(Array.from(arr, (x) => chars[x % chars.length]).join(''));
  }, [len, sym, numb, up]);
  useEffect(gen, [gen]);
  const words2 = numberToVietnamese(num(n));
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Section title={tr('Đếm chữ', 'Word counter')}>
        <textarea className="input min-h-[120px]" value={txt} onChange={(e) => setTxt(e.target.value)} placeholder={tr('Dán văn bản vào đây', 'Paste text here')} />
        <div className="mt-2">
          <Row label={tr('Từ', 'Words')} value={fmt(words)} /><Row label={tr('Ký tự', 'Characters')} value={fmt(txt.length)} />
          <Row label={tr('Ký tự (không khoảng trắng)', 'No spaces')} value={fmt(txt.replace(/\s/g, '').length)} /><Row label={tr('Câu', 'Sentences')} value={fmt(sentences)} />
          <Row label={tr('Thời gian đọc', 'Reading time')} value={`${Math.max(words ? 1 : 0, Math.round(words / 200))} ${tr('phút', 'min')}`} />
        </div>
      </Section>
      <div className="space-y-4">
        <Section title={tr('Số thành chữ (tiếng Việt)', 'Number to Vietnamese words')} hint={tr('Hữu ích khi viết hợp đồng, phiếu thu.', 'Handy for contracts and receipts.')}>
          <In label={tr('Số tiền', 'Amount')} value={n} onChange={setN} suffix="đ" />
          <p className="mt-3 text-sm leading-6">{words2 ? `${words2.charAt(0).toUpperCase()}${words2.slice(1)} đồng` : tr('Nhập số nguyên từ 0 đến 999 nghìn tỷ.', 'Enter an integer up to 999 trillion.')}</p>
        </Section>
        <Section title={tr('Tạo mật khẩu', 'Password generator')} hint={tr('Tạo ngay trên máy bạn, không gửi đi đâu.', 'Generated on your device; never sent anywhere.')}>
          <div className="input flex items-center justify-between gap-2 font-mono text-sm">
            <span className="break-all">{pw}</span>
            <button className="icon-btn shrink-0" onClick={async () => { await navigator.clipboard.writeText(pw); setCopied(true); setTimeout(() => setCopied(false), 1200); }} aria-label="Copy">{copied ? <Check size={15} className="text-ok" /> : <Copy size={15} />}</button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-muted">
            <label className="flex items-center gap-2">{tr('Độ dài', 'Length')} <input type="range" min={8} max={40} value={len} onChange={(e) => setLen(Number(e.target.value))} /> <span className="font-mono text-ink">{len}</span></label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={up} onChange={(e) => setUp(e.target.checked)} /> A-Z</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={numb} onChange={(e) => setNumb(e.target.checked)} /> 0-9</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={sym} onChange={(e) => setSym(e.target.checked)} /> !@#</label>
            <button className="btn-ghost !h-8 !text-xs" onClick={gen}><RotateCcw size={13} /> {tr('Tạo lại', 'New')}</button>
          </div>
        </Section>
      </div>
    </div>
  );
}

const GROUPS: { title: [string, string]; items: { k: Tab; icon: LucideIcon; name: [string, string]; desc: [string, string] }[] }[] = [
  { title: ['Làm việc', 'Work'], items: [
    { k: 'focus', icon: Timer, name: ['Tập trung', 'Focus'], desc: ['Pomodoro, việc cần xong, âm nền', 'Pomodoro, tasks, sound'] },
    { k: 'board', icon: StickyNote, name: ['Giấy dán & Kanban', 'Notes & Kanban'], desc: ['Kéo thả giấy ghi chú và bảng việc', 'Drag notes and a task board'] },
    { k: 'time', icon: AlarmClock, name: ['Đồng hồ & nhịp', 'Clocks'], desc: ['Bấm giờ, hẹn giờ, metronome, tập thở', 'Stopwatch, timer, metronome, breathing'] },
    { k: 'plan', icon: ListChecks, name: ['Kế hoạch', 'Planning'], desc: ['Mua sắm, đồ mang đi, OKR, Eisenhower', 'Lists, OKR, Eisenhower matrix'] },
    { k: 'events', icon: CalendarClock, name: ['Thời gian', 'Time'], desc: ['Đếm ngược, giờ thế giới, bản đồ nhiệt', 'Countdown, world clock, heatmap'] },
    { k: 'study', icon: GraduationCap, name: ['Ôn thẻ ghi nhớ', 'Flashcards'], desc: ['Lặp lại ngắt quãng kiểu Leitner', 'Spaced repetition'] },
    { k: 'write', icon: PenLine, name: ['Soạn thảo', 'Writing'], desc: ['Markdown, đổi kiểu chữ, thử gõ phím', 'Markdown, case, typing test'] },
  ] },
  { title: ['Tính toán', 'Calculate'], items: [
    { k: 'cal', icon: CalendarRange, name: ['Lịch âm dương', 'Calendar'], desc: ['Lịch tháng, ngày lễ, ngày làm việc', 'Lunar calendar, holidays, business days'] },
    { k: 'num', icon: Binary, name: ['Số, mã & CSS', 'Numbers & codes'], desc: ['Cơ số, La Mã, lãi kép, Morse, gradient', 'Bases, Roman, interest, Morse, gradient'] },
    { k: 'pocket', icon: Calculator, name: ['Máy tính bỏ túi', 'Pocket calculator'], desc: ['Cơ bản + khoa học, lịch sử, bàn phím', 'Basic + scientific, history, keyboard'] },
    { k: 'calc', icon: Calculator, name: ['Máy tính nhanh', 'Calculators'], desc: ['Chia tiền, phần trăm, vay vốn', 'Bill split, percent, loans'] },
    { k: 'units', icon: Ruler, name: ['Đổi đơn vị', 'Units'], desc: ['Độ dài, khối lượng, nhiệt độ…', 'Length, mass, temperature…'] },
    { k: 'dates', icon: CalendarDays, name: ['Ngày tháng', 'Dates'], desc: ['Khoảng cách và cộng trừ ngày', 'Date differences and math'] },
    { k: 'money', icon: Wallet, name: ['Tiền bạc', 'Money'], desc: ['Thu chi, ngân sách, tiết kiệm, chi định kỳ, VAT', 'Budget, savings, recurring, VAT'] },
    { k: 'well', icon: Leaf, name: ['Sức khỏe nhẹ nhàng', 'Wellbeing'], desc: ['Tâm trạng, uống nước, giờ ngủ', 'Mood, water, bedtime'] },
    { k: 'life', icon: Heart, name: ['Đời sống', 'Life'], desc: ['GPA, BMI, lịch âm, tuổi', 'GPA, BMI, lunar, age'] },
  ] },
  { title: ['Sáng tạo & vui', 'Create & play'], items: [
    { k: 'games', icon: Gamepad2, name: ['Trò chơi', 'Games'], desc: ['2048, lật thẻ, cờ ca-rô, phản xạ', '2048, memory, tic-tac-toe, reflex'] },
    { k: 'media', icon: Mic, name: ['Âm thanh & ảnh', 'Audio & image'], desc: ['Đọc to, chép lời nói, ghi âm, nén ảnh, vẽ', 'TTS, dictation, recorder, image, draw'] },
    { k: 'random', icon: Dices, name: ['Ngẫu nhiên', 'Random'], desc: ['Vòng quay, xúc xắc, chia nhóm', 'Wheel, dice, teams'] },
    { k: 'color', icon: Palette, name: ['Màu sắc', 'Color'], desc: ['Bảng màu và kiểm tra tương phản', 'Palette and contrast check'] },
  ] },
  { title: ['Cho dân kỹ thuật', 'For developers'], items: [
    { k: 'dev', icon: Braces, name: ['Công cụ dev', 'Dev tools'], desc: ['JSON, Base64, Regex, so sánh văn bản', 'JSON, Base64, Regex, diff'] },
    { k: 'textx', icon: TextCursorInput, name: ['Xử lý văn bản', 'Text utilities'], desc: ['Lọc dòng, phân tích, thay thế, CSV/JSON', 'Lines, analysis, replace, CSV/JSON'] },
    { k: 'text', icon: KeyRound, name: ['Văn bản & mật khẩu', 'Text & passwords'], desc: ['Đếm chữ, tạo mật khẩu, đọc số', 'Counts, passwords, numbers'] },
  ] },
];

export default function ToolboxPage() {
  const { tr } = useApp();
  const [tab, setTab] = useState<Tab | null>(null);
  const [q, setQ] = useState('');
  const [pins, setPins] = useState<Tab[]>([]);
  const [recent, setRecent] = useState<Tab[]>([]);
  const valid = (k: string): k is Tab => GROUPS.some((g) => g.items.some((i) => i.k === k));
  useEffect(() => {
    const h = () => {
      const k = window.location.hash.slice(1);
      if (valid(k)) setTab(k);
      else if (!k) setTab(null);
    };
    h();
    setPins(ls.get<string[]>('bc_tb_pins', []).filter(valid));
    setRecent(ls.get<string[]>('bc_tb_recent', []).filter(valid));
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);
  const open = (k: Tab | null) => {
    setTab(k);
    if (k) {
      const r = [k, ...recent.filter((x) => x !== k)].slice(0, 4);
      setRecent(r);
      ls.set('bc_tb_recent', r);
    }
    history.replaceState(null, '', k ? `#${k}` : window.location.pathname);
    window.scrollTo({ top: 0 });
  };
  const togglePin = (k: Tab) => {
    const n = pins.includes(k) ? pins.filter((x) => x !== k) : [...pins, k];
    setPins(n);
    ls.set('bc_tb_pins', n);
  };
  const cur = GROUPS.flatMap((g) => g.items).find((i) => i.k === tab);
  return (
    <Page title={tr('Hộp đồ nghề', 'Toolbox')} subtitle={tr('Hàng chục công cụ chạy ngay trên máy bạn: không tốn token, phần lớn dùng được khi mất mạng.', 'Dozens of tools that run on your device: no tokens, most work offline.')} wide>
      {!cur ? (
        <div className="space-y-7">
          <div className="relative">
            <SearchIcon size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input className="input !pl-10" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Tìm công cụ… (tiền, giờ, màu, mật khẩu)', 'Search tools…')} aria-label="search" />
            {q && <button className="icon-btn absolute right-1.5 top-1/2 -translate-y-1/2" onClick={() => setQ('')} aria-label="clear"><XIcon size={14} /></button>}
          </div>
          {(() => {
            const all = GROUPS.flatMap((g) => g.items);
            const card = (it: (typeof all)[number]) => (
              <div key={it.k} className="relative">
                <button onClick={() => open(it.k)} className="card group flex h-full w-full flex-col items-start gap-3 p-3.5 text-left sm:p-4 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6"><it.icon size={20} /></span>
                  <span>
                    <span className="block text-sm font-semibold">{tr(it.name[0], it.name[1])}</span>
                    <span className="mt-0.5 block text-xs leading-5 text-muted">{tr(it.desc[0], it.desc[1])}</span>
                  </span>
                </button>
                <button onClick={() => togglePin(it.k)} aria-label={pins.includes(it.k) ? 'unpin' : 'pin'} title={pins.includes(it.k) ? tr('Bỏ ghim', 'Unpin') : tr('Ghim lên đầu', 'Pin to top')} className={`absolute right-2 top-2 rounded-md p-1.5 transition-colors ${pins.includes(it.k) ? 'text-primary' : 'text-muted opacity-60 hover:opacity-100'}`}>
                  <Star size={15} fill={pins.includes(it.k) ? 'currentColor' : 'none'} />
                </button>
              </div>
            );
            const grid = (items: typeof all) => <div className="stagger grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">{items.map(card)}</div>;
            const k = noAccent(q).trim();
            if (k) {
              const hit = all.filter((i) => noAccent(`${i.name[0]} ${i.name[1]} ${i.desc[0]} ${i.desc[1]}`).includes(k));
              return hit.length ? <section><p className="mono-label mb-2.5">{tr(`${hit.length} kết quả`, `${hit.length} results`)}</p>{grid(hit)}</section> : <p className="text-sm text-muted">{tr('Không có công cụ nào khớp.', 'No tools match.')}</p>;
            }
            const pinned = pins.map((p) => all.find((i) => i.k === p)).filter(Boolean) as typeof all;
            const rec = recent.filter((r) => !pins.includes(r)).map((p) => all.find((i) => i.k === p)).filter(Boolean) as typeof all;
            return (
              <>
                {pinned.length > 0 && <section><p className="mono-label mb-2.5">{tr('Đã ghim', 'Pinned')}</p>{grid(pinned)}</section>}
                {rec.length > 0 && <section><p className="mono-label mb-2.5">{tr('Dùng gần đây', 'Recent')}</p>{grid(rec)}</section>}
                {GROUPS.map((g) => <section key={g.title[0]}><p className="mono-label mb-2.5">{tr(g.title[0], g.title[1])}</p>{grid(g.items)}</section>)}
              </>
            );
          })()}
        </div>

      ) : (
        <>
          <div className="mb-4 flex items-center gap-3">
            <button className="btn-ghost !h-9" onClick={() => open(null)}><ArrowLeft size={15} /> {tr('Tất cả công cụ', 'All tools')}</button>
            <span className="flex items-center gap-2 text-sm font-medium"><cur.icon size={16} className="text-primary" /> {tr(cur.name[0], cur.name[1])}</span>
          </div>
          {tab === 'focus' && <Focus />}
          {tab === 'pocket' && <Pocket />}
          {tab === 'calc' && <Calc />}
          {tab === 'units' && <Units />}
          {tab === 'dates' && <Dates />}
          {tab === 'text' && <TextTools />}
          {tab === 'board' && <Board />}
          {tab === 'random' && <Random />}
          {tab === 'events' && <Events />}
          {tab === 'color' && <ColorTools />}
          {tab === 'dev' && <DevTools />}
          {tab === 'write' && <WriteExtra />}
          {tab === 'life' && <LifeCalc />}
          {tab === 'study' && <Study />}
          {tab === 'well' && <Wellness />}
          {tab === 'money' && <Money />}
          {tab === 'time' && <TimeTools />}
          {tab === 'cal' && <CalendarTools />}
          {tab === 'num' && <NumTools />}
          {tab === 'media' && <MediaTools />}
          {tab === 'games' && <Games />}
          {tab === 'plan' && <Plan />}
          {tab === 'textx' && <TextExtra />}
        </>
      )}
    </Page>
  );
}
