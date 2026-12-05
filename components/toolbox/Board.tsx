'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Plus, Trash2, X } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { ls, uid } from './kit';
import { animate, clamp, reducedMotion } from '@/lib/client/pm';

type Note = { id: string; t: string; c: number; x: number; y: number; r: number };
const COLORS = ['#FBE7A1', '#F7C6B7', '#C9E4C5', '#C7DCF2', '#E3D0F0'];

function Sticky() {
  const { tr } = useApp();
  const [notes, setNotes] = useState<Note[]>([]);
  const area = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  useEffect(() => setNotes(ls.get<Note[]>('bc_sticky', [])), []);
  const save = (n: Note[]) => {
    setNotes(n);
    ls.set('bc_sticky', n);
  };
  const add = () => {
    const w = area.current?.clientWidth ?? 600;
    const n: Note = { id: uid(), t: '', c: notes.length % COLORS.length, x: clamp(0, Math.max(0, w - 180), 20 + (notes.length % 5) * 34), y: 20 + (notes.length % 4) * 30, r: Math.round((Math.random() - 0.5) * 6) };
    save([...notes, n]);
  };
  const onDown = (e: React.PointerEvent, n: Note) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const b = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
    drag.current = { id: n.id, dx: e.clientX - b.left, dy: e.clientY - b.top };
    // đưa lên trên cùng
    setNotes((all) => [...all.filter((x) => x.id !== n.id), n]);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const box = area.current?.getBoundingClientRect();
    if (!d || !box) return;
    const x = clamp(0, box.width - 172, e.clientX - box.left - d.dx);
    const y = clamp(0, box.height - 60, e.clientY - box.top - d.dy);
    setNotes((all) => all.map((n) => (n.id === d.id ? { ...n, x, y } : n)));
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    // thả xuống: lò xo xoay nhẹ cho cảm giác "dán" lên bảng
    const cur = notes.find((n) => n.id === d.id);
    if (cur && !reducedMotion()) {
      animate({ from: cur.r + 5, to: cur.r, type: 'spring', stiffness: 300, damping: 9, onUpdate: (v: number) => setNotes((all) => all.map((n) => (n.id === d.id ? { ...n, r: v } : n))), onComplete: () => setNotes((all) => { ls.set('bc_sticky', all); return all; }) });
    } else ls.set('bc_sticky', notes);
  };
  return (
    <Section title={tr('Bảng giấy dán', 'Sticky board')} hint={tr('Kéo phần đầu mỗi tờ để di chuyển. Tự lưu trên máy.', 'Drag a note by its top to move it. Autosaved on this device.')}>
      <div className="mb-3 flex gap-2">
        <button className="btn-primary !h-9" onClick={add}><Plus size={15} /> {tr('Thêm tờ giấy', 'Add note')}</button>
        {notes.length > 0 && <button className="btn-ghost !h-9" onClick={() => confirm(tr('Xóa tất cả giấy dán?', 'Clear all notes?')) && save([])}>{tr('Xóa hết', 'Clear all')}</button>}
      </div>
      <div ref={area} className="relative h-[420px] overflow-hidden rounded-xl border border-line bg-surface2" style={{ backgroundImage: 'radial-gradient(rgb(var(--line)) 1px, transparent 1px)', backgroundSize: '20px 20px' }}>
        {notes.length === 0 && <p className="absolute inset-0 flex items-center justify-center text-sm text-muted">{tr('Bảng trống. Bấm "Thêm tờ giấy".', 'Empty board. Press "Add note".')}</p>}
        {notes.map((n) => (
          <div key={n.id} className="absolute w-[172px] rounded-md shadow-md" style={{ left: n.x, top: n.y, transform: `rotate(${n.r}deg)`, background: COLORS[n.c] }}>
            <div className="flex h-7 cursor-grab touch-none items-center justify-between rounded-t-md px-1.5 active:cursor-grabbing" style={{ background: 'rgb(0 0 0 / 0.07)' }} onPointerDown={(e) => onDown(e, n)} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
              <button className="flex gap-1" aria-label="color" onPointerDown={(e) => e.stopPropagation()} onClick={() => save(notes.map((x) => (x.id === n.id ? { ...x, c: (x.c + 1) % COLORS.length } : x)))}>
                {COLORS.map((c, i) => <span key={i} className="h-2.5 w-2.5 rounded-full border border-black/20" style={{ background: c, opacity: i === n.c ? 1 : 0.45 }} />)}
              </button>
              <button className="text-black/50 hover:text-black" aria-label="delete" onPointerDown={(e) => e.stopPropagation()} onClick={() => save(notes.filter((x) => x.id !== n.id))}><X size={14} /></button>
            </div>
            <textarea className="h-28 w-full resize-none bg-transparent p-2 text-sm leading-5 text-[#2a251f] outline-none placeholder:text-black/35" value={n.t} maxLength={300} placeholder={tr('Ghi gì đó…', 'Write something…')} onChange={(e) => setNotes(notes.map((x) => (x.id === n.id ? { ...x, t: e.target.value } : x)))} onBlur={() => ls.set('bc_sticky', notes)} />
          </div>
        ))}
      </div>
    </Section>
  );
}

type Card = { id: string; t: string; col: 0 | 1 | 2 };
function Kanban() {
  const { tr } = useApp();
  const [cards, setCards] = useState<Card[]>([]);
  const [t, setT] = useState('');
  const [over, setOver] = useState<number | null>(null);
  useEffect(() => setCards(ls.get<Card[]>('bc_kanban', [])), []);
  const save = (c: Card[]) => {
    setCards(c);
    ls.set('bc_kanban', c);
  };
  const cols = [tr('Cần làm', 'To do'), tr('Đang làm', 'Doing'), tr('Xong', 'Done')];
  const done = cards.filter((c) => c.col === 2).length;
  const move = (id: string, col: number) => save(cards.map((c) => (c.id === id ? { ...c, col: clamp(0, 2, col) as 0 | 1 | 2 } : c)));
  return (
    <Section title={tr('Bảng việc Kanban', 'Kanban board')} hint={tr('Kéo thẻ sang cột khác hoặc dùng mũi tên.', 'Drag cards between columns or use the arrows.')}>
      <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!t.trim()) return; save([...cards, { id: uid(), t: t.trim().slice(0, 120), col: 0 }]); setT(''); }}>
        <input className="input" value={t} onChange={(e) => setT(e.target.value)} placeholder={tr('Thêm việc rồi Enter', 'Add a task, press Enter')} />
      </form>
      {cards.length > 0 && (
        <div className="mb-3 flex items-center gap-3 text-xs text-muted">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line"><div className="h-full origin-left rounded-full bg-primary transition-transform duration-500" style={{ transform: `scaleX(${done / cards.length})`, width: '100%' }} /></div>
          <span className="font-mono">{done}/{cards.length}</span>
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-3">
        {cols.map((name, ci) => (
          <div key={ci} className={`min-h-[140px] rounded-xl border p-2 transition-colors ${over === ci ? 'border-primary bg-primary/5' : 'border-line bg-surface2'}`} onDragOver={(e) => { e.preventDefault(); setOver(ci); }} onDragLeave={() => setOver(null)} onDrop={(e) => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData('text/plain'); if (id) move(id, ci); }}>
            <p className="mono-label px-1 pb-2">{name} · {cards.filter((c) => c.col === ci).length}</p>
            <ul className="space-y-1.5">
              {cards.filter((c) => c.col === ci).map((c) => (
                <li key={c.id} draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', c.id)} className="group cursor-grab rounded-lg border border-line bg-surface px-3 py-2 text-sm shadow-sm active:cursor-grabbing">
                  <span className={ci === 2 ? 'text-muted line-through' : ''}>{c.t}</span>
                  <div className="mt-1 flex items-center gap-1 opacity-60 group-hover:opacity-100 max-md:opacity-100">
                    <button className="icon-btn !h-6 !w-6" disabled={ci === 0} onClick={() => move(c.id, ci - 1)} aria-label="left"><ArrowLeft size={12} /></button>
                    <button className="icon-btn !h-6 !w-6" disabled={ci === 2} onClick={() => move(c.id, ci + 1)} aria-label="right"><ArrowRight size={12} /></button>
                    <button className="icon-btn ml-auto !h-6 !w-6 hover:!text-danger" onClick={() => save(cards.filter((x) => x.id !== c.id))} aria-label="delete"><Trash2 size={12} /></button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  );
}

export default function Board() {
  return (
    <>
      <Sticky />
      <Kanban />
    </>
  );
}
