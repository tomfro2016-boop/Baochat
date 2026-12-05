'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { ls, uid, todayKey } from './kit';

type Card = { id: string; q: string; a: string; box: number; due: string };
const GAPS = [0, 1, 3, 7, 16, 35]; // ngày giữa các lần ôn theo hộp Leitner

const addDays = (k: string, n: number) => new Date(new Date(`${k}T00:00:00Z`).getTime() + n * 864e5).toISOString().slice(0, 10);

export default function Study() {
  const { tr } = useApp();
  const [cards, setCards] = useState<Card[]>([]);
  const [q, setQ] = useState('');
  const [a, setA] = useState('');
  const [show, setShow] = useState(false);
  const [bulk, setBulk] = useState('');
  useEffect(() => setCards(ls.get<Card[]>('bc_cards', [])), []);
  const save = (c: Card[]) => {
    setCards(c);
    ls.set('bc_cards', c);
  };
  const today = todayKey();
  const due = cards.filter((c) => c.due <= today);
  const cur = due[0];
  const answer = (ok: boolean) => {
    if (!cur) return;
    const box = ok ? Math.min(5, cur.box + 1) : 0;
    save(cards.map((c) => (c.id === cur.id ? { ...c, box, due: addDays(today, ok ? GAPS[box] : 0) } : c)));
    setShow(false);
  };
  const add = () => {
    if (!q.trim() || !a.trim()) return;
    save([...cards, { id: uid(), q: q.trim().slice(0, 300), a: a.trim().slice(0, 500), box: 0, due: today }]);
    setQ('');
    setA('');
  };
  const importBulk = () => {
    // Mỗi dòng: câu hỏi | đáp án
    const add2 = bulk.split('\n').map((l) => l.split('|')).filter((p) => p.length >= 2 && p[0].trim() && p[1].trim()).map((p) => ({ id: uid(), q: p[0].trim().slice(0, 300), a: p.slice(1).join('|').trim().slice(0, 500), box: 0, due: today }));
    if (add2.length) save([...cards, ...add2].slice(0, 500));
    setBulk('');
  };
  const mastered = cards.filter((c) => c.box >= 4).length;
  return (
    <>
      <Section title={tr('Ôn thẻ ghi nhớ', 'Flashcards')} hint={tr('Ôn theo hộp Leitner: nhớ thì lần sau hỏi thưa dần (1, 3, 7, 16, 35 ngày), quên thì hỏi lại ngay.', 'Leitner boxes: remembered cards return less often; forgotten ones come right back.')}>
        <div className="mb-3 flex gap-4 text-xs text-muted">
          <span>{tr('Cần ôn hôm nay', 'Due today')}: <b className="text-ink">{due.length}</b></span>
          <span>{tr('Tổng', 'Total')}: <b className="text-ink">{cards.length}</b></span>
          <span>{tr('Đã thuộc', 'Mastered')}: <b className="text-ink">{mastered}</b></span>
        </div>
        {cur ? (
          <div>
            <button className="card flex min-h-[150px] w-full flex-col items-center justify-center gap-3 p-6 text-center" onClick={() => setShow(true)}>
              <p className="font-display text-2xl">{cur.q}</p>
              {show ? <p className="border-t border-line pt-3 text-base text-primary">{cur.a}</p> : <p className="text-xs text-muted">{tr('Chạm để xem đáp án', 'Tap to reveal')}</p>}
            </button>
            {show && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button className="btn-ghost !h-11" onClick={() => answer(false)}>{tr('Chưa nhớ', 'Forgot')}</button>
                <button className="btn-primary !h-11" onClick={() => answer(true)}>{tr('Nhớ rồi', 'Got it')}</button>
              </div>
            )}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted">{cards.length ? tr('Hôm nay bạn đã ôn hết thẻ. Quay lại vào ngày mai nhé.', 'All done for today. Come back tomorrow.') : tr('Chưa có thẻ nào. Thêm thẻ bên dưới.', 'No cards yet. Add some below.')}</p>
        )}
      </Section>
      <Section title={tr('Thêm thẻ', 'Add cards')}>
        <div className="grid gap-2 sm:grid-cols-2">
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Câu hỏi / từ vựng', 'Question / term')} />
          <input className="input" value={a} onChange={(e) => setA(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} placeholder={tr('Đáp án', 'Answer')} />
        </div>
        <button className="btn-primary mt-2 !h-9" onClick={add}><Plus size={15} /> {tr('Thêm thẻ', 'Add')}</button>
        <details className="mt-4">
          <summary className="cursor-pointer text-sm text-muted">{tr('Nhập nhiều thẻ cùng lúc', 'Bulk import')}</summary>
          <textarea className="input mt-2 min-h-[100px] resize-y text-sm" value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={'hello | xin chào\nthank you | cảm ơn'} />
          <button className="btn-ghost mt-2 !h-8 !text-xs" onClick={importBulk}>{tr('Nhập (mỗi dòng: hỏi | đáp)', 'Import (question | answer)')}</button>
        </details>
        {cards.length > 0 && (
          <ul className="mt-4 max-h-56 space-y-1 overflow-auto text-sm">
            {cards.map((c) => (
              <li key={c.id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-1.5">
                <span className="min-w-0 flex-1 truncate">{c.q} <span className="text-muted">→ {c.a}</span></span>
                <span className="font-mono text-[10px] text-muted">H{c.box}</span>
                <button className="icon-btn !h-6 !w-6 hover:!text-danger" aria-label="delete" onClick={() => save(cards.filter((x) => x.id !== c.id))}><Trash2 size={12} /></button>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
