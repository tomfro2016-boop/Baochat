'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { ls, uid, num, fmt, Row, In } from './kit';

type It = { id: string; t: string; done: boolean };
function useList(key: string) {
  const [l, setL] = useState<It[]>([]);
  useEffect(() => setL(ls.get<It[]>(key, [])), [key]);
  const save = (n: It[]) => { setL(n); ls.set(key, n); };
  return [l, save] as const;
}
function Checklist({ k, title, hint, templates }: { k: string; title: string; hint?: string; templates?: [string, string[]][] }) {
  const { tr } = useApp();
  const [l, save] = useList(k);
  const [t, setT] = useState('');
  const done = l.filter((x) => x.done).length;
  const add = (txt: string) => txt.trim() && save([...l, { id: uid(), t: txt.trim().slice(0, 80), done: false }]);
  return (
    <Section title={title} hint={hint}>
      {templates && <div className="mb-3 flex flex-wrap gap-2">{templates.map(([n, items]) => <button key={n} className="chip hover:text-ink" onClick={() => save([...l, ...items.filter((i) => !l.some((x) => x.t === i)).map((i) => ({ id: uid(), t: i, done: false }))])}>+ {n}</button>)}</div>}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add(t); setT(''); }}><input className="input" value={t} onChange={(e) => setT(e.target.value)} placeholder={tr('Thêm mục rồi Enter', 'Add an item, press Enter')} /><button className="btn-ghost"><Plus size={15} /></button></form>
      {l.length > 0 && (
        <>
          <div className="mt-3 flex items-center gap-3 text-xs text-muted"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line"><div className="h-full origin-left bg-primary transition-transform duration-300" style={{ transform: `scaleX(${done / l.length})` }} /></div><span className="font-mono">{done}/{l.length}</span><button className="hover:text-ink" onClick={() => save(l.filter((x) => !x.done))}>{tr('Xóa mục đã xong', 'Clear done')}</button></div>
          <ul className="mt-2 divide-y divide-line">{l.map((x) => <li key={x.id} className="flex items-center gap-3 py-2"><input type="checkbox" className="h-5 w-5 accent-[rgb(var(--primary))]" checked={x.done} onChange={() => save(l.map((y) => (y.id === x.id ? { ...y, done: !y.done } : y)))} /><span className={`flex-1 text-sm ${x.done ? 'text-muted line-through' : ''}`}>{x.t}</span><button className="icon-btn !h-7 !w-7 hover:!text-danger" onClick={() => save(l.filter((y) => y.id !== x.id))} aria-label="delete"><Trash2 size={13} /></button></li>)}</ul>
        </>
      )}
    </Section>
  );
}

const PACK: [string, string[]][] = [
  ['Đi biển', ['Đồ bơi', 'Kem chống nắng', 'Mũ/nón', 'Kính râm', 'Dép đi biển', 'Khăn tắm', 'Túi chống nước']],
  ['Công tác', ['Laptop và sạc', 'Danh thiếp', 'Quần áo công sở', 'Giấy tờ tùy thân', 'Sạc dự phòng', 'Sổ và bút']],
  ['Đi nước ngoài', ['Hộ chiếu', 'Visa', 'Vé máy bay', 'Bảo hiểm du lịch', 'Tiền mặt ngoại tệ', 'Ổ cắm chuyển đổi', 'SIM/eSIM', 'Thuốc cá nhân']],
  ['Cắm trại', ['Lều', 'Túi ngủ', 'Đèn pin', 'Bật lửa', 'Dao đa năng', 'Nước uống', 'Thuốc chống muỗi']],
];

function ProsCons() {
  const { tr } = useApp();
  const [pros, setPros] = useState<{ id: string; t: string; w: number }[]>([]);
  const [cons, setCons] = useState<{ id: string; t: string; w: number }[]>([]);
  const [q, setQ] = useState('');
  useEffect(() => { const s = ls.get<any>('bc_proscons', null); if (s) { setPros(s.pros); setCons(s.cons); setQ(s.q ?? ''); } }, []);
  const persist = (p = pros, c = cons, qq = q) => ls.set('bc_proscons', { pros: p, cons: c, q: qq });
  const sum = (a: { w: number }[]) => a.reduce((x, y) => x + y.w, 0);
  const col = (name: string, list: typeof pros, set: typeof setPros, isPro: boolean) => (
    <div className="rounded-xl border border-line bg-surface2 p-3">
      <p className={`mono-label mb-2 ${isPro ? '!text-ok' : '!text-danger'}`}>{name} · {sum(list)}</p>
      <form className="mb-2 flex gap-1" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); const t = String(f.get('t') || '').trim(); if (!t) return; const n = [...list, { id: uid(), t: t.slice(0, 80), w: 3 }]; set(n); persist(isPro ? n : pros, isPro ? cons : n); e.currentTarget.reset(); }}><input name="t" className="input !py-1.5" placeholder={tr('Thêm ý', 'Add')} /></form>
      <ul className="space-y-1.5">{list.map((x) => <li key={x.id} className="flex items-center gap-2 rounded-lg bg-surface px-2.5 py-1.5 text-sm"><span className="flex-1">{x.t}</span><select className="rounded border border-line bg-surface text-xs" value={x.w} onChange={(e) => { const n = list.map((y) => (y.id === x.id ? { ...y, w: Number(e.target.value) } : y)); set(n); persist(isPro ? n : pros, isPro ? cons : n); }}>{[1, 2, 3, 4, 5].map((w) => <option key={w} value={w}>{w}</option>)}</select><button className="text-muted hover:text-danger" onClick={() => { const n = list.filter((y) => y.id !== x.id); set(n); persist(isPro ? n : pros, isPro ? cons : n); }} aria-label="delete"><Trash2 size={12} /></button></li>)}</ul>
    </div>
  );
  const d = sum(pros) - sum(cons);
  return (
    <Section title={tr('Cân nhắc ưu và nhược điểm', 'Pros and cons')} hint={tr('Chấm mức quan trọng từ 1 đến 5 cho từng ý. Kết quả chỉ là tổng điểm để bạn tham khảo, quyết định là của bạn.', 'Rate each point 1–5. The total is only a guide; the decision is yours.')}>
      <input className="input mb-3" value={q} onChange={(e) => { setQ(e.target.value); persist(pros, cons, e.target.value); }} placeholder={tr('Bạn đang cân nhắc điều gì?', 'What are you deciding?')} />
      <div className="grid gap-3 md:grid-cols-2">{col(tr('Ưu điểm', 'Pros'), pros, setPros, true)}{col(tr('Nhược điểm', 'Cons'), cons, setCons, false)}</div>
      {(pros.length > 0 || cons.length > 0) && <p className="mt-3 text-center text-sm">{d > 0 ? tr(`Nghiêng về phía ưu điểm (+${d})`, `Leaning positive (+${d})`) : d < 0 ? tr(`Nghiêng về phía nhược điểm (${d})`, `Leaning negative (${d})`) : tr('Cân bằng', 'Balanced')}</p>}
    </Section>
  );
}

function Eisenhower() {
  const { tr } = useApp();
  type Q = 'a' | 'b' | 'c' | 'd';
  const [items, setItems] = useState<(It & { q: Q })[]>([]);
  useEffect(() => setItems(ls.get('bc_eisen2', [])), []);
  const put = (n: typeof items) => { setItems(n); ls.set('bc_eisen2', n); };
  const quads: [Q, string, string][] = [['a', tr('Gấp & quan trọng: làm ngay', 'Urgent & important: do now'), 'border-danger/50'], ['b', tr('Quan trọng: lên lịch', 'Important: schedule'), 'border-primary/50'], ['c', tr('Gấp: nhờ người khác', 'Urgent: delegate'), 'border-line'], ['d', tr('Không gấp, không quan trọng: bỏ', 'Neither: drop'), 'border-line']];
  return (
    <Section title={tr('Ma trận Eisenhower', 'Eisenhower matrix')} hint={tr('Phân loại việc theo mức gấp và mức quan trọng.', 'Sort tasks by urgency and importance.')}>
      <div className="grid gap-3 sm:grid-cols-2">
        {quads.map(([k, name, bd]) => (
          <div key={k} className={`rounded-xl border bg-surface2 p-3 ${bd}`}>
            <p className="mb-2 text-xs font-medium">{name}</p>
            <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); const t = String(f.get('t') || '').trim(); if (!t) return; put([...items, { id: uid(), t: t.slice(0, 80), done: false, q: k }]); e.currentTarget.reset(); }}><input name="t" className="input !py-1.5" placeholder="+" /></form>
            <ul className="mt-2 space-y-1">{items.filter((x) => x.q === k).map((x) => <li key={x.id} className="flex items-center gap-2 rounded-lg bg-surface px-2.5 py-1.5 text-sm"><input type="checkbox" checked={x.done} onChange={() => put(items.map((y) => (y.id === x.id ? { ...y, done: !y.done } : y)))} /><span className={`flex-1 ${x.done ? 'text-muted line-through' : ''}`}>{x.t}</span><select className="w-12 rounded border border-line bg-surface text-[10px]" value={x.q} onChange={(e) => put(items.map((y) => (y.id === x.id ? { ...y, q: e.target.value as Q } : y)))} aria-label="move">{['a', 'b', 'c', 'd'].map((o) => <option key={o} value={o}>{o.toUpperCase()}</option>)}</select><button className="text-muted hover:text-danger" onClick={() => put(items.filter((y) => y.id !== x.id))} aria-label="delete"><Trash2 size={12} /></button></li>)}</ul>
          </div>
        ))}
      </div>
    </Section>
  );
}

type Goal = { id: string; t: string; krs: { id: string; t: string; p: number }[] };
function Goals() {
  const { tr } = useApp();
  const [gs, setGs] = useState<Goal[]>([]);
  const [t, setT] = useState('');
  useEffect(() => setGs(ls.get<Goal[]>('bc_goals', [])), []);
  const put = (n: Goal[]) => { setGs(n); ls.set('bc_goals', n); };
  return (
    <Section title={tr('Mục tiêu và kết quả then chốt (OKR)', 'Goals & key results')} hint={tr('Mỗi mục tiêu có vài kết quả đo được; kéo thanh để cập nhật tiến độ.', 'Each goal has measurable results; drag to update progress.')}>
      <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!t.trim()) return; put([...gs, { id: uid(), t: t.trim().slice(0, 80), krs: [] }]); setT(''); }}><input className="input" value={t} onChange={(e) => setT(e.target.value)} placeholder={tr('Mục tiêu mới (ví dụ: Đọc 12 cuốn sách)', 'New goal')} /><button className="btn-primary"><Plus size={15} /></button></form>
      <div className="space-y-3">
        {gs.map((g) => {
          const pr = g.krs.length ? Math.round(g.krs.reduce((a, k) => a + k.p, 0) / g.krs.length) : 0;
          return (
            <div key={g.id} className="card p-3">
              <div className="flex items-center gap-3"><p className="flex-1 text-sm font-medium">{g.t}</p><span className="font-mono text-sm">{pr}%</span><button className="icon-btn hover:!text-danger" onClick={() => put(gs.filter((x) => x.id !== g.id))} aria-label="delete"><Trash2 size={13} /></button></div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full origin-left bg-primary transition-transform duration-300" style={{ transform: `scaleX(${pr / 100})` }} /></div>
              <ul className="mt-3 space-y-2">{g.krs.map((k) => <li key={k.id} className="flex items-center gap-2 text-sm"><span className="w-1/3 truncate">{k.t}</span><input type="range" min={0} max={100} value={k.p} onChange={(e) => put(gs.map((x) => (x.id === g.id ? { ...x, krs: x.krs.map((y) => (y.id === k.id ? { ...y, p: Number(e.target.value) } : y)) } : x)))} className="flex-1 accent-[rgb(var(--primary))]" /><span className="w-9 text-right font-mono text-xs">{k.p}%</span></li>)}</ul>
              <form className="mt-2" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); const v = String(f.get('k') || '').trim(); if (!v) return; put(gs.map((x) => (x.id === g.id ? { ...x, krs: [...x.krs, { id: uid(), t: v.slice(0, 60), p: 0 }] } : x))); e.currentTarget.reset(); }}><input name="k" className="input !py-1.5 text-sm" placeholder={tr('+ Kết quả đo được', '+ Key result')} /></form>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function Pay() {
  const { tr } = useApp();
  const [rate, setRate] = useState('35000');
  const [hrs, setHrs] = useState('8');
  const [days, setDays] = useState('22');
  const [ot, setOt] = useState('10');
  const [mult, setMult] = useState('1.5');
  const base = num(rate) * num(hrs) * num(days), over = num(rate) * num(ot) * num(mult);
  return (
    <Section title={tr('Tính tiền công theo giờ', 'Hourly pay')} hint={tr('Hệ số tăng ca do bạn nhập (luật thường là 150%, 200%, 300% tùy ngày). Chưa tính thuế, bảo hiểm.', 'Overtime multiplier is yours to set. Taxes and insurance not included.')}>
      <div className="grid gap-3 sm:grid-cols-5"><In label={tr('Tiền/giờ', 'Per hour')} value={rate} onChange={setRate} /><In label={tr('Giờ/ngày', 'Hours/day')} value={hrs} onChange={setHrs} /><In label={tr('Số ngày', 'Days')} value={days} onChange={setDays} /><In label={tr('Giờ tăng ca', 'OT hours')} value={ot} onChange={setOt} /><In label={tr('Hệ số', 'Multiplier')} value={mult} onChange={setMult} /></div>
      <div className="mt-3"><Row label={tr('Lương giờ thường', 'Regular pay')} value={fmt(base)} /><Row label={tr('Tiền tăng ca', 'Overtime pay')} value={fmt(over)} /><Row label={tr('Tổng (chưa trừ gì)', 'Total (gross)')} value={fmt(base + over)} /></div>
    </Section>
  );
}

export default function Plan() {
  const { tr } = useApp();
  return (
    <>
      <Checklist k="bc_shop" title={tr('Danh sách mua sắm', 'Shopping list')} hint={tr('Tự lưu trên máy. Tick để gạch bỏ.', 'Autosaved. Tick to cross off.')} />
      <Checklist k="bc_pack" title={tr('Danh sách đồ cần mang', 'Packing list')} hint={tr('Bấm một mẫu để thêm các mục gợi ý, rồi chỉnh theo ý bạn.', 'Tap a template to add suggestions, then edit.')} templates={PACK} />
      <ProsCons />
      <Eisenhower />
      <Goals />
      <Pay />
    </>
  );
}
