'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { solarToLunar, lunarToSolar, canChiYear } from '@/lib/client/lunar';
import { Row, fmt, todayKey } from './kit';

const key = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const utc = (k: string) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const fromUtc = (t: number) => new Date(t).toISOString().slice(0, 10);

// Ngày lễ chính thức theo năm (ngày nghỉ bù do Chính phủ công bố hằng năm, ở đây không tính)
export function holidays(y: number): { date: string; name: string; off: boolean }[] {
  const out: { date: string; name: string; off: boolean }[] = [
    { date: key(y, 1, 1), name: 'Tết Dương lịch', off: true },
    { date: key(y, 4, 30), name: 'Giải phóng miền Nam', off: true },
    { date: key(y, 5, 1), name: 'Quốc tế Lao động', off: true },
    { date: key(y, 9, 2), name: 'Quốc khánh', off: true },
    { date: key(y, 2, 14), name: 'Valentine', off: false },
    { date: key(y, 3, 8), name: 'Quốc tế Phụ nữ', off: false },
    { date: key(y, 6, 1), name: 'Quốc tế Thiếu nhi', off: false },
    { date: key(y, 10, 20), name: 'Phụ nữ Việt Nam', off: false },
    { date: key(y, 11, 20), name: 'Nhà giáo Việt Nam', off: false },
    { date: key(y, 12, 25), name: 'Giáng sinh', off: false },
  ];
  const L = (d: number, m: number, name: string, off: boolean) => {
    const s = lunarToSolar(d, m, y, false);
    if (s) out.push({ date: key(s[2], s[1], s[0]), name, off });
  };
  L(1, 1, 'Mùng 1 Tết', true); L(2, 1, 'Mùng 2 Tết', true); L(3, 1, 'Mùng 3 Tết', true);
  L(15, 1, 'Rằm tháng Giêng', false); L(10, 3, 'Giỗ Tổ Hùng Vương', true); L(5, 5, 'Tết Đoan Ngọ', false);
  L(15, 7, 'Vu Lan', false); L(15, 8, 'Tết Trung thu', false); L(23, 12, 'Ông Táo chầu trời', false);
  const t1 = lunarToSolar(1, 1, y, false);
  if (t1) out.push({ date: fromUtc(Date.UTC(t1[2], t1[1] - 1, t1[0]) - 864e5), name: 'Giao thừa (đêm 30 hoặc 29 Tết)', off: true });
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

function Month() {
  const { tr } = useApp();
  const t = todayKey().split('-').map(Number);
  const [y, setY] = useState(t[0]);
  const [m, setM] = useState(t[1]);
  const hol = useMemo(() => new Map([...holidays(y - 1), ...holidays(y), ...holidays(y + 1)].map((h) => [h.date, h])), [y]);
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); // 0 = CN
  const lead = (first + 6) % 7; // thứ Hai đầu tuần
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const go = (d: number) => { let nm = m + d, ny = y; if (nm < 1) { nm = 12; ny--; } if (nm > 12) { nm = 1; ny++; } setM(nm); setY(ny); };
  const today = todayKey();
  const l1 = solarToLunar(1, m, y);
  return (
    <Section title={tr('Lịch tháng âm dương', 'Lunar-solar calendar')} hint={tr('Số nhỏ là ngày âm lịch. Viền đỏ là ngày lễ chính thức.', 'Small number = lunar day. Red outline = official holiday.')}>
      <div className="mb-3 flex items-center justify-between">
        <button className="icon-btn border border-line" onClick={() => go(-1)} aria-label="prev"><ChevronLeft size={16} /></button>
        <div className="text-center"><p className="font-display text-xl">{tr('Tháng', 'Month')} {m}/{y}</p><p className="text-xs text-muted">{tr('Năm', 'Year')} {canChiYear(l1.year)}</p></div>
        <button className="icon-btn border border-line" onClick={() => go(1)} aria-label="next"><ChevronRight size={16} /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted">{['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => <span key={d}>{d}</span>)}</div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <span key={i} />;
          const k = key(y, m, d);
          const l = solarToLunar(d, m, y);
          const h = hol.get(k);
          const isToday = k === today;
          const sun = (lead + d - 1) % 7 === 6;
          return (
            <div key={i} title={h?.name} className={`flex aspect-square flex-col items-center justify-center rounded-lg border text-sm ${isToday ? 'border-primary bg-primary/15' : h?.off ? 'border-danger/60' : 'border-transparent'} ${sun ? 'text-danger' : ''}`}>
              <span className="font-medium leading-none">{d}</span>
              <span className={`mt-0.5 text-[9px] leading-none ${l.day === 1 ? 'font-semibold text-primary' : 'text-muted'}`}>{l.day === 1 ? `${l.day}/${l.month}` : l.day}</span>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function Holidays() {
  const { tr } = useApp();
  const [y, setY] = useState(Number(todayKey().slice(0, 4)));
  const list = useMemo(() => holidays(y), [y]);
  const today = todayKey();
  const wd = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  return (
    <Section title={tr('Ngày lễ trong năm', 'Holidays of the year')} hint={tr('Ngày nghỉ bù và lịch nghỉ cụ thể do Chính phủ công bố hằng năm, hãy đối chiếu thông báo chính thức.', 'Substitute days off are announced yearly; check the official notice.')}>
      <div className="mb-3 flex items-center gap-2"><button className="icon-btn border border-line" onClick={() => setY(y - 1)}><ChevronLeft size={16} /></button><span className="font-display text-xl">{y}</span><button className="icon-btn border border-line" onClick={() => setY(y + 1)}><ChevronRight size={16} /></button></div>
      <ul className="divide-y divide-line text-sm">
        {list.map((h) => {
          const days = Math.round((utc(h.date) - utc(today)) / 864e5);
          return (
            <li key={h.date + h.name} className="flex items-center gap-3 py-2">
              <span className="w-24 font-mono text-xs text-muted">{h.date.slice(8)}/{h.date.slice(5, 7)} · {wd[new Date(utc(h.date)).getUTCDay()]}</span>
              <span className="flex-1">{h.name}{h.off && <span className="ml-2 rounded-full bg-danger/15 px-2 py-0.5 text-[10px] text-danger">{tr('nghỉ lễ', 'day off')}</span>}</span>
              <span className="font-mono text-xs text-muted">{days === 0 ? tr('hôm nay', 'today') : days > 0 ? `${tr('còn', 'in')} ${days}${tr('n', 'd')}` : ''}</span>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function Business() {
  const { tr } = useApp();
  const t = todayKey();
  const [a, setA] = useState(t);
  const [b, setB] = useState(fromUtc(utc(t) + 30 * 864e5));
  const [ex, setEx] = useState(true);
  let n = 0, hol = 0, total = 0;
  if (a && b && a <= b) {
    const set = new Set<string>();
    if (ex) for (let y = Number(a.slice(0, 4)); y <= Number(b.slice(0, 4)); y++) holidays(y).filter((h) => h.off).forEach((h) => set.add(h.date));
    for (let x = utc(a); x <= utc(b); x += 864e5) {
      total++;
      const wd = new Date(x).getUTCDay();
      if (wd === 0 || wd === 6) continue;
      if (set.has(fromUtc(x))) { hol++; continue; }
      n++;
    }
  }
  return (
    <Section title={tr('Đếm ngày làm việc', 'Business days')} hint={tr('Tính cả hai đầu, bỏ thứ Bảy và Chủ nhật.', 'Both ends included, weekends skipped.')}>
      <div className="flex flex-wrap items-center gap-2"><input type="date" className="input !w-auto" value={a} onChange={(e) => setA(e.target.value)} /><span className="text-muted">→</span><input type="date" className="input !w-auto" value={b} onChange={(e) => setB(e.target.value)} /></div>
      <label className="mt-2 flex items-center gap-2 text-sm text-muted"><input type="checkbox" checked={ex} onChange={(e) => setEx(e.target.checked)} /> {tr('Trừ ngày lễ chính thức (chưa tính ngày nghỉ bù)', 'Exclude official holidays (substitute days not included)')}</label>
      <div className="mt-3"><Row label={tr('Ngày làm việc', 'Business days')} value={fmt(n)} /><Row label={tr('Ngày lễ rơi vào ngày thường', 'Holidays on weekdays')} value={fmt(hol)} /><Row label={tr('Tổng số ngày', 'Calendar days')} value={fmt(total)} /></div>
    </Section>
  );
}

function Facts() {
  const { tr } = useApp();
  const [d, setD] = useState(todayKey());
  const [y, m, dd] = d.split('-').map(Number);
  const x = utc(d);
  const doy = Math.round((x - Date.UTC(y, 0, 1)) / 864e5) + 1;
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const left = (leap ? 366 : 365) - doy;
  // Tuần ISO
  const dt = new Date(x); const dn = (dt.getUTCDay() + 6) % 7; dt.setUTCDate(dt.getUTCDate() - dn + 3);
  const fy = new Date(Date.UTC(dt.getUTCFullYear(), 0, 4));
  const wk = 1 + Math.round(((dt.getTime() - fy.getTime()) / 864e5 - 3 + ((fy.getUTCDay() + 6) % 7)) / 7);
  const l = solarToLunar(dd, m, y);
  const wdn = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'][new Date(x).getUTCDay()];
  return (
    <Section title={tr('Thông tin về một ngày', 'Date facts')}>
      <input type="date" className="input mb-3 !w-auto" value={d} onChange={(e) => e.target.value && setD(e.target.value)} />
      <Row label={tr('Thứ', 'Weekday')} value={wdn} />
      <Row label={tr('Âm lịch', 'Lunar')} value={`${l.day}/${l.month}${l.leap ? ' (nhuận)' : ''} ${canChiYear(l.year)}`} />
      <Row label={tr('Ngày thứ mấy trong năm', 'Day of year')} value={`${doy}`} />
      <Row label={tr('Tuần ISO', 'ISO week')} value={`${wk}`} />
      <Row label={tr('Quý', 'Quarter')} value={`Q${Math.ceil(m / 3)}`} />
      <Row label={tr('Còn lại trong năm', 'Days left in year')} value={`${left} ${tr('ngày', 'days')}`} />
      <Row label={tr('Năm nhuận', 'Leap year')} value={leap ? tr('Có', 'Yes') : tr('Không', 'No')} />
    </Section>
  );
}

export default function CalendarTools() {
  return (
    <>
      <Month />
      <Holidays />
      <Business />
      <Facts />
    </>
  );
}
