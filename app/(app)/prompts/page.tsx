'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Pencil, Play, Plus, Search, Trash2, X } from 'lucide-react';
import { Page } from '@/components/ui';
import { useApp } from '@/components/Providers';

type P = { id: string; title: string; text: string; at: number };
const KEY = 'bc_prompts';
const SEED: Omit<P, 'id' | 'at'>[] = [
  { title: 'Tóm tắt ngắn gọn', text: 'Tóm tắt nội dung sau thành 5 gạch đầu dòng ngắn gọn, giữ lại số liệu quan trọng:\n\n' },
  { title: 'Giải thích dễ hiểu', text: 'Giải thích khái niệm sau như thể tôi 12 tuổi, kèm 1 ví dụ đời thường:\n\n' },
  { title: 'Sửa văn bản', text: 'Sửa lỗi chính tả, ngữ pháp và làm câu văn mượt hơn nhưng giữ nguyên ý. Liệt kê những chỗ bạn đã sửa:\n\n' },
];

export default function PromptsPage() {
  const { tr } = useApp();
  const [list, setList] = useState<P[]>([]);
  const [ready, setReady] = useState(false);
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState<{ id: string | null; title: string; text: string } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setList(JSON.parse(raw) as P[]);
      else setList(SEED.map((x, i) => ({ ...x, id: `seed${i}`, at: Date.now() - i })));
    } catch { /* bỏ qua */ }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* bỏ qua */ }
  }, [list, ready]);

  const save = () => {
    if (!edit) return;
    const title = edit.title.trim().slice(0, 60);
    const text = edit.text.slice(0, 4000);
    if (!title || !text.trim()) return;
    if (edit.id) setList((l) => l.map((x) => (x.id === edit.id ? { ...x, title, text } : x)));
    else setList((l) => [{ id: `${Date.now()}${Math.random().toString(36).slice(2, 6)}`, title, text, at: Date.now() }, ...l]);
    setEdit(null);
  };
  const copy = async (p: P) => {
    try { await navigator.clipboard.writeText(p.text); setCopied(p.id); setTimeout(() => setCopied(null), 1200); } catch { /* bỏ qua */ }
  };
  const k = q.trim().toLowerCase();
  const shown = k ? list.filter((p) => (p.title + p.text).toLowerCase().includes(k)) : list;

  return (
    <Page title={tr('Lời nhắc đã lưu', 'Saved prompts')} subtitle={tr('Lưu những câu lệnh hay dùng, bấm "Dùng" là điền sẵn vào khung chat mới. Lưu ngay trên thiết bị này.', 'Save prompts you reuse; "Use" fills a new chat. Stored on this device.')}>
      <div className="mb-5 flex flex-wrap gap-2">
        <div className="relative min-w-[12rem] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input !pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Tìm lời nhắc', 'Search prompts')} />
        </div>
        <button className="btn btn-primary" onClick={() => setEdit({ id: null, title: '', text: '' })}><Plus size={15} /> {tr('Thêm', 'Add')}</button>
      </div>
      {ready && shown.length === 0 && <p className="rounded-2xl border border-dashed border-line px-6 py-12 text-center text-sm text-muted">{tr('Chưa có lời nhắc nào.', 'No prompts yet.')}</p>}
      <ul className="space-y-3">
        {shown.map((p) => (
          <li key={p.id} className="card p-4">
            <div className="flex items-start gap-2">
              <p className="min-w-0 flex-1 truncate font-medium">{p.title}</p>
              <button className="icon-btn !h-8 !w-8" onClick={() => void copy(p)} aria-label={tr('Sao chép', 'Copy')} title={tr('Sao chép', 'Copy')}>{copied === p.id ? <Check size={14} /> : <Copy size={14} />}</button>
              <button className="icon-btn !h-8 !w-8" onClick={() => setEdit({ id: p.id, title: p.title, text: p.text })} aria-label={tr('Sửa', 'Edit')}><Pencil size={14} /></button>
              <button className="icon-btn !h-8 !w-8 hover:!text-danger" onClick={() => { if (confirm(tr('Xóa lời nhắc này?', 'Delete this prompt?'))) setList((l) => l.filter((x) => x.id !== p.id)); }} aria-label={tr('Xóa', 'Delete')}><Trash2 size={14} /></button>
            </div>
            <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm text-muted">{p.text}</p>
            <a href={`/?prompt=${encodeURIComponent(p.text)}`} className="btn btn-ghost mt-3 !py-1.5 text-sm"><Play size={13} /> {tr('Dùng trong chat mới', 'Use in new chat')}</a>
          </li>
        ))}
      </ul>
      {edit && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-black/50 p-4" onClick={() => setEdit(null)} role="dialog" aria-modal="true">
          <div className="card w-full max-w-lg p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center"><h2 className="font-display flex-1 text-xl">{edit.id ? tr('Sửa lời nhắc', 'Edit prompt') : tr('Lời nhắc mới', 'New prompt')}</h2><button className="icon-btn" onClick={() => setEdit(null)} aria-label="close"><X size={18} /></button></div>
            <label className="label">{tr('Tiêu đề', 'Title')}</label>
            <input className="input mb-4" maxLength={60} value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} autoFocus />
            <label className="label">{tr('Nội dung', 'Prompt')}</label>
            <textarea className="input min-h-[9rem]" maxLength={4000} value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })} />
            <div className="mt-4 flex justify-end gap-2"><button className="btn btn-ghost" onClick={() => setEdit(null)}>{tr('Hủy', 'Cancel')}</button><button className="btn btn-primary" onClick={save}>{tr('Lưu', 'Save')}</button></div>
          </div>
        </div>
      )}
    </Page>
  );
}
