'use client';

import { useState, type ReactNode } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { solarToLunar, lunarToSolar, canChiYear, zodiacAnimal } from '@/lib/client/lunar';
import { In, Row, fmt, num, todayKey } from './kit';

function Gpa() {
  const { tr } = useApp();
  const [rows, setRows] = useState([{ n: 'Môn 1', c: '3', s: '8.5' }, { n: 'Môn 2', c: '2', s: '7' }]);
  const set = (i: number, k: 'n' | 'c' | 's', v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const tc = rows.reduce((a, r) => a + Math.max(0, num(r.c)), 0);
  const sum = rows.reduce((a, r) => a + Math.max(0, num(r.c)) * Math.min(10, Math.max(0, num(r.s))), 0);
  const g10 = tc ? sum / tc : 0;
  const g4 = g10 >= 8.5 ? 4 : g10 >= 8 ? 3.5 : g10 >= 7 ? 3 : g10 >= 6.5 ? 2.5 : g10 >= 5.5 ? 2 : g10 >= 5 ? 1.5 : g10 >= 4 ? 1 : 0;
  const rank = g10 >= 9 ? 'Xuất sắc' : g10 >= 8 ? 'Giỏi' : g10 >= 7 ? 'Khá' : g10 >= 5 ? 'Trung bình' : 'Yếu';
  return (
    <Section title={tr('Tính điểm trung bình (GPA)', 'GPA calculator')} hint={tr('Thang 10 và quy đổi gần đúng sang thang 4. Mỗi trường quy đổi khác nhau, chỉ để tham khảo.', 'Scale 10 with approximate 4.0 conversion. Schools differ; reference only.')}>
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center gap-2">
            <input className="input flex-1" value={r.n} onChange={(e) => set(i, 'n', e.target.value)} aria-label="name" />
            <input className="input !w-20 text-center" inputMode="decimal" value={r.c} onChange={(e) => set(i, 'c', e.target.value)} aria-label={tr('Tín chỉ', 'Credits')} />
            <input className="input !w-20 text-center" inputMode="decimal" value={r.s} onChange={(e) => set(i, 's', e.target.value)} aria-label={tr('Điểm', 'Score')} />
            <button className="icon-btn hover:!text-danger" onClick={() => setRows(rows.filter((_, j) => j !== i))} aria-label="delete"><Trash2 size={14} /></button>
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between">
        <button className="btn-ghost !h-8 !text-xs" onClick={() => setRows([...rows, { n: `Môn ${rows.length + 1}`, c: '3', s: '' }])}><Plus size={13} /> {tr('Thêm môn', 'Add')}</button>
        <p className="text-xs text-muted">{tr('Tên · Tín chỉ · Điểm', 'Name · Credits · Score')}</p>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        <Row label={tr('Thang 10', 'Scale 10')} value={fmt(g10, 2)} />
        <Row label={tr('Thang 4 (xấp xỉ)', 'Scale 4 (approx.)')} value={fmt(g4, 1)} />
        <Row label={tr('Xếp loại', 'Rank')} value={tc ? rank : '—'} />
      </div>
    </Section>
  );
}

function Body() {
  const { tr } = useApp();
  const [h, setH] = useState('165');
  const [w, setW] = useState('58');
  const [age, setAge] = useState('25');
  const [male, setMale] = useState(false);
  const [act, setAct] = useState('1.375');
  const hm = num(h) / 100, wk = num(w);
  const bmi = hm > 0 ? wk / (hm * hm) : 0;
  const cat = bmi < 18.5 ? 'Thiếu cân' : bmi < 23 ? 'Bình thường' : bmi < 25 ? 'Thừa cân nhẹ' : bmi < 30 ? 'Tiền béo phì' : 'Béo phì';
  const bmr = 10 * wk + 6.25 * num(h) - 5 * num(age) + (male ? 5 : -161);
  const tdee = bmr * num(act);
  return (
    <Section title={tr('BMI và năng lượng mỗi ngày', 'BMI and daily energy')} hint={tr('Ước tính theo công thức Mifflin-St Jeor và ngưỡng BMI châu Á. Chỉ để tham khảo, không phải lời khuyên y tế.', 'Mifflin-St Jeor estimate with Asian BMI cut-offs. Reference only, not medical advice.')}>
      <div className="grid gap-3 sm:grid-cols-3">
        <In label={tr('Chiều cao', 'Height')} value={h} onChange={setH} suffix="cm" />
        <In label={tr('Cân nặng', 'Weight')} value={w} onChange={setW} suffix="kg" />
        <In label={tr('Tuổi', 'Age')} value={age} onChange={setAge} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
        <div className="seg"><button aria-pressed={!male} onClick={() => setMale(false)}>{tr('Nữ', 'Female')}</button><button aria-pressed={male} onClick={() => setMale(true)}>{tr('Nam', 'Male')}</button></div>
        <select className="input !w-auto" value={act} onChange={(e) => setAct(e.target.value)}>
          <option value="1.2">{tr('Ít vận động', 'Sedentary')}</option>
          <option value="1.375">{tr('Nhẹ (1–3 buổi/tuần)', 'Light')}</option>
          <option value="1.55">{tr('Vừa (3–5 buổi/tuần)', 'Moderate')}</option>
          <option value="1.725">{tr('Nhiều (6–7 buổi/tuần)', 'Heavy')}</option>
        </select>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        <Row label="BMI" value={bmi ? `${fmt(bmi, 1)} · ${cat}` : '—'} />
        <Row label={tr('Năng lượng nền (BMR)', 'BMR')} value={bmr > 0 ? `${fmt(bmr)} kcal` : '—'} />
        <Row label={tr('Tiêu hao/ngày (ước tính)', 'TDEE (est.)')} value={tdee > 0 ? `${fmt(tdee)} kcal` : '—'} />
      </div>
    </Section>
  );
}

function Lunar() {
  const { tr } = useApp();
  const t = todayKey().split('-').map(Number);
  const [mode, setMode] = useState<'s2l' | 'l2s'>('s2l');
  const [d, setD] = useState(String(t[2]));
  const [m, setM] = useState(String(t[1]));
  const [y, setY] = useState(String(t[0]));
  const [leap, setLeap] = useState(false);
  const dd = Math.round(num(d)), mm = Math.round(num(m)), yy = Math.round(num(y));
  const valid = dd >= 1 && dd <= 31 && mm >= 1 && mm <= 12 && yy >= 1900 && yy <= 2100;
  let res = '—';
  let sub = '';
  if (valid) {
    if (mode === 's2l') {
      const l = solarToLunar(dd, mm, yy);
      res = `${l.day}/${l.month}${l.leap ? ' (nhuận)' : ''}/${l.year}`;
      sub = `${tr('Năm', 'Year')} ${canChiYear(l.year)}`;
    } else {
      const s = lunarToSolar(dd, mm, yy, leap);
      res = s ? `${s[0]}/${s[1]}/${s[2]}` : tr('Không có ngày này', 'No such date');
      sub = s ? `${tr('Năm', 'Year')} ${canChiYear(yy)}` : '';
    }
  }
  return (
    <Section title={tr('Đổi lịch âm ↔ dương', 'Lunar ↔ solar')} hint={tr('Múi giờ Việt Nam (UTC+7), từ 1900 đến 2100.', 'Vietnam time (UTC+7), 1900–2100.')}>
      <div className="seg mb-3"><button aria-pressed={mode === 's2l'} onClick={() => setMode('s2l')}>{tr('Dương → Âm', 'Solar → Lunar')}</button><button aria-pressed={mode === 'l2s'} onClick={() => setMode('l2s')}>{tr('Âm → Dương', 'Lunar → Solar')}</button></div>
      <div className="grid grid-cols-3 gap-3">
        <In label={tr('Ngày', 'Day')} value={d} onChange={setD} />
        <In label={tr('Tháng', 'Month')} value={m} onChange={setM} />
        <In label={tr('Năm', 'Year')} value={y} onChange={setY} />
      </div>
      {mode === 'l2s' && <label className="mt-2 flex items-center gap-2 text-sm text-muted"><input type="checkbox" checked={leap} onChange={(e) => setLeap(e.target.checked)} /> {tr('Tháng nhuận', 'Leap month')}</label>}
      <div className="mt-3"><Row label={mode === 's2l' ? tr('Ngày âm lịch', 'Lunar date') : tr('Ngày dương lịch', 'Solar date')} value={res} />{sub && <p className="mt-1 text-xs text-muted">{sub}</p>}</div>
    </Section>
  );
}

const SIGNS: [number, number, string][] = [[1, 20, 'Bảo Bình'], [2, 19, 'Song Ngư'], [3, 21, 'Bạch Dương'], [4, 20, 'Kim Ngưu'], [5, 21, 'Song Tử'], [6, 22, 'Cự Giải'], [7, 23, 'Sư Tử'], [8, 23, 'Xử Nữ'], [9, 23, 'Thiên Bình'], [10, 24, 'Bọ Cạp'], [11, 23, 'Nhân Mã'], [12, 22, 'Ma Kết']];
function sign(m: number, d: number) {
  const s = SIGNS[m - 1];
  return d >= s[1] ? s[2] : SIGNS[(m + 10) % 12][2];
}
function Age() {
  const { tr } = useApp();
  const [dob, setDob] = useState('');
  const t = todayKey();
  let body: ReactNode = <p className="text-sm text-muted">{tr('Chọn ngày sinh để xem.', 'Pick a birth date.')}</p>;
  if (dob && dob <= t) {
    const [by, bm, bd] = dob.split('-').map(Number);
    const [ty, tm, td] = t.split('-').map(Number);
    let years = ty - by, months = tm - bm, days = td - bd;
    if (days < 0) { months--; days += new Date(ty, tm - 1, 0).getDate(); }
    if (months < 0) { years--; months += 12; }
    const total = Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(by, bm - 1, bd)) / 864e5);
    let next = Date.UTC(ty, bm - 1, bd);
    if (next < Date.UTC(ty, tm - 1, td)) next = Date.UTC(ty + 1, bm - 1, bd);
    const left = Math.round((next - Date.UTC(ty, tm - 1, td)) / 864e5);
    body = (
      <div className="grid gap-2 sm:grid-cols-2">
        <Row label={tr('Tuổi', 'Age')} value={`${years} ${tr('tuổi', 'y')} ${months} ${tr('tháng', 'm')} ${days} ${tr('ngày', 'd')}`} />
        <Row label={tr('Đã sống', 'Days lived')} value={`${fmt(total)} ${tr('ngày', 'days')}`} />
        <Row label={tr('Con giáp (năm dương)', 'Zodiac animal')} value={zodiacAnimal(by)} />
        <Row label={tr('Cung hoàng đạo', 'Star sign')} value={sign(bm, bd)} />
        <Row label={tr('Sinh nhật kế tiếp', 'Next birthday')} value={left === 0 ? tr('Hôm nay!', 'Today!') : `${tr('còn', 'in')} ${left} ${tr('ngày', 'days')}`} />
        <Row label={tr('Thứ trong tuần lúc sinh', 'Weekday born')} value={['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'][new Date(Date.UTC(by, bm - 1, bd)).getUTCDay()]} />
      </div>
    );
  }
  return (
    <Section title={tr('Tuổi và ngày sinh', 'Age and birthday')} hint={tr('Con giáp tính theo năm dương; người sinh đầu năm trước Tết có thể thuộc con giáp năm trước theo âm lịch.', 'Zodiac by solar year; those born before Tết may belong to the previous lunar year.')}>
      <input className="input mb-3 !w-auto" type="date" value={dob} max={t} onChange={(e) => setDob(e.target.value)} />
      {body}
    </Section>
  );
}

export default function LifeCalc() {
  return (
    <>
      <Gpa />
      <Body />
      <Lunar />
      <Age />
    </>
  );
}
