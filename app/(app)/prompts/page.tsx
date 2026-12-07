'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Pencil, Pin, Play, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { Page } from '@/components/ui';
import { useApp } from '@/components/Providers';

type P = { id: string; title: string; text: string; at: number; pin?: boolean; uses?: number };
const VARS = /\{\{\s*([^{}\n]{1,30}?)\s*\}\}/g;
const varsOf = (t: string) => [...new Set([...t.matchAll(VARS)].map((m) => m[1]))];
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
  const [fill, setFill] = useState<{ p: P; names: string[]; vals: Record<string, string> } | null>(null);
  const [note, setNote] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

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
  const go = (p: P, text: string) => {
    setList((l) => l.map((x) => (x.id === p.id ? { ...x, uses: (x.uses ?? 0) + 1 } : x)));
    // lưu ngay để trang mới không làm mất lượt dùng
    try {
      const cur = JSON.parse(localStorage.getItem(KEY) || '[]') as P[];
      localStorage.setItem(KEY, JSON.stringify(cur.map((x) => (x.id === p.id ? { ...x, uses: (x.uses ?? 0) + 1 } : x))));
    } catch { /* bỏ qua */ }
    window.location.href = `/?prompt=${encodeURIComponent(text)}`;
  };
  const use = (p: P) => {
    const names = varsOf(p.text);
    if (names.length) setFill({ p, names, vals: {} });
    else go(p, p.text);
  };
  const exportAll = () => {
    const blob = new Blob([JSON.stringify({ app: 'baochat-prompts', v: 1, prompts: list }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'baochat-loi-nhac.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const importAll = async (f: File) => {
    try {
      const j = JSON.parse(await f.text()) as { app?: string; prompts?: P[] };
      if (j.app !== 'baochat-prompts' || !Array.isArray(j.prompts)) throw new Error('x');
      const have = new Set(list.map((x) => x.title + '\n' + x.text));
      const add = j.prompts.filter((x) => x && typeof x.title === 'string' && typeof x.text === 'string' && !have.has(x.title + '\n' + x.text)).slice(0, 200).map((x, i) => ({ id: `${Date.now()}${i}${Math.random().toString(36).slice(2, 5)}`, title: x.title.slice(0, 60), text: x.text.slice(0, 4000), at: Date.now(), pin: !!x.pin, uses: 0 }));
      setList((l) => [...add, ...l]);
      setNote(tr(`Đã nhập ${add.length} lời nhắc mới.`, `Imported ${add.length} new prompts.`));
    } catch {
      setNote(tr('Tệp không đúng định dạng lời nhắc của Baochat.', 'Not a valid Baochat prompts file.'));
    }
  };
  const k = q.trim().toLowerCase();
  const filtered = k ? list.filter((p) => (p.title + p.text).toLowerCase().includes(k)) : list;
  const shown = [...filtered].sort((a, b) => Number(!!b.pin) - Number(!!a.pin) || (b.uses ?? 0) - (a.uses ?? 0) || b.at - a.at);

  return (
    <Page title={tr('Lời nhắc đã lưu', 'Saved prompts')} subtitle={tr('Lưu những câu lệnh hay dùng, bấm "Dùng" là điền sẵn vào khung chat mới. Lưu ngay trên thiết bị này.', 'Save prompts you reuse; "Use" fills a new chat. Stored on this device.')}>
      <div className="mb-5 flex flex-wrap gap-2">
        <div className="relative min-w-[12rem] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input !pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Tìm lời nhắc', 'Search prompts')} />
        </div>
        <button className="btn btn-primary" onClick={() => setEdit({ id: null, title: '', text: '' })}><Plus size={15} /> {tr('Thêm', 'Add')}</button>
        <button className="icon-btn border border-line" onClick={exportAll} title={tr('Xuất tất cả', 'Export all')} aria-label={tr('Xuất tất cả', 'Export all')}><Download size={15} /></button>
        <button className="icon-btn border border-line" onClick={() => fileRef.current?.click()} title={tr('Nhập từ tệp', 'Import')} aria-label={tr('Nhập từ tệp', 'Import')}><Upload size={15} /></button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importAll(f); }} />
      </div>
      {note && <p className="mb-3 text-sm text-muted">{note}</p>}
      <p className="mb-4 text-xs text-muted">{tr('Mẹo: viết {{tên biến}} trong lời nhắc, khi bấm "Dùng" mình sẽ hỏi bạn điền giá trị. VD: Dịch sang {{ngôn ngữ}}: ...', 'Tip: write {{variable}} in a prompt and you will be asked to fill it when you press Use.')}</p>
      {ready && shown.length === 0 && <p className="rounded-2xl border border-dashed border-line px-6 py-12 text-center text-sm text-muted">{tr('Chưa có lời nhắc nào.', 'No prompts yet.')}</p>}
      <ul className="space-y-3">
        {shown.map((p) => (
          <li key={p.id} className="card p-4">
            <div className="flex items-start gap-2">
              <p className="min-w-0 flex-1 truncate font-medium">{p.pin && <Pin size={12} className="mr-1 inline text-primary" />}{p.title}{(p.uses ?? 0) > 0 && <span className="ml-2 font-mono text-[10px] font-normal text-muted">{p.uses}×</span>}</p>
              <button className={`icon-btn !h-8 !w-8 ${p.pin ? '!text-primary' : ''}`} onClick={() => setList((l) => l.map((x) => (x.id === p.id ? { ...x, pin: !x.pin } : x)))} aria-label={tr('Ghim', 'Pin')} title={tr('Ghim lên đầu', 'Pin to top')}><Pin size={14} /></button>
              <button className="icon-btn !h-8 !w-8" onClick={() => void copy(p)} aria-label={tr('Sao chép', 'Copy')} title={tr('Sao chép', 'Copy')}>{copied === p.id ? <Check size={14} /> : <Copy size={14} />}</button>
              <button className="icon-btn !h-8 !w-8" onClick={() => setEdit({ id: p.id, title: p.title, text: p.text })} aria-label={tr('Sửa', 'Edit')}><Pencil size={14} /></button>
              <button className="icon-btn !h-8 !w-8 hover:!text-danger" onClick={() => { if (confirm(tr('Xóa lời nhắc này?', 'Delete this prompt?'))) setList((l) => l.filter((x) => x.id !== p.id)); }} aria-label={tr('Xóa', 'Delete')}><Trash2 size={14} /></button>
            </div>
            <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm text-muted">{p.text}</p>
            <button onClick={() => use(p)} className="btn btn-ghost mt-3 !py-1.5 text-sm"><Play size={13} /> {tr('Dùng trong chat mới', 'Use in new chat')}</button>
          </li>
        ))}
      </ul>
      {fill && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-black/50 p-4" onClick={() => setFill(null)} role="dialog" aria-modal="true">
          <div className="card w-full max-w-md p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center"><h2 className="font-display flex-1 text-xl">{fill.p.title}</h2><button className="icon-btn" onClick={() => setFill(null)} aria-label="close"><X size={18} /></button></div>
            <div className="space-y-3">
              {fill.names.map((n, i) => (
                <div key={n}>
                  <label className="label">{n}</label>
                  <input className="input" autoFocus={i === 0} value={fill.vals[n] ?? ''} onChange={(e) => setFill({ ...fill, vals: { ...fill.vals, [n]: e.target.value } })} />
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn btn-ghost" onClick={() => setFill(null)}>{tr('Hủy', 'Cancel')}</button>
              <button className="btn btn-primary" onClick={() => go(fill.p, fill.p.text.replace(VARS, (_m, n: string) => fill.vals[n] || `[${n}]`))}>{tr('Dùng', 'Use')}</button>
            </div>
          </div>
        </div>
      )}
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
