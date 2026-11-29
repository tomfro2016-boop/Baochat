'use client';

import { useEffect, useRef, useState } from 'react';
import { Languages, Plus, Trash2, Bookmark } from 'lucide-react';
import { useApp } from './Providers';
import { loadPrompts, savePrompts, type SavedPrompt } from '@/lib/client/prefs';

// "Prompt của tôi" (lưu trên thiết bị) và nút Dịch ảnh.
export default function PromptTools({ input, onInsert, onTranslateImage }: { input: string; onInsert: (t: string) => void; onTranslateImage: () => void }) {
  const { tr } = useApp();
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<SavedPrompt[]>([]);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => setList(loadPrompts()), []);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);
  const commit = (l: SavedPrompt[]) => {
    setList(l);
    savePrompts(l);
  };
  const saveCurrent = () => {
    const t = input.trim();
    if (!t) return;
    commit([{ id: Math.random().toString(36).slice(2), title: t.replace(/\s+/g, ' ').slice(0, 40), text: t.slice(0, 4000) }, ...list]);
  };
  return (
    <>
      <button className="icon-btn" onClick={onTranslateImage} title={tr('Dịch chữ trong ảnh: chọn ảnh rồi gửi', 'Translate text in an image: pick an image then send')} aria-label={tr('Dịch ảnh', 'Translate image')}>
        <Languages size={16} strokeWidth={1.5} />
      </button>
      <div className="relative" ref={ref}>
        <button className="icon-btn" onClick={() => setOpen((o) => !o)} title={tr('Prompt của tôi', 'My prompts')} aria-label={tr('Prompt của tôi', 'My prompts')}>
          <Bookmark size={16} strokeWidth={1.5} />
        </button>
        {open && (
          <div className="absolute bottom-10 left-0 z-30 w-72 rounded-lg border border-line bg-surface p-2 shadow-lg">
            <button className="btn btn-ghost mb-1 w-full justify-start !text-xs" disabled={!input.trim()} onClick={saveCurrent}>
              <Plus size={14} /> {tr('Lưu nội dung đang gõ', 'Save what I typed')}
            </button>
            <ul className="max-h-60 space-y-0.5 overflow-y-auto">
              {list.length === 0 && <li className="px-2 py-3 text-xs text-muted">{tr('Chưa có prompt nào. Gõ câu lệnh hay dùng rồi bấm "Lưu".', 'Nothing saved yet. Type a prompt you reuse, then press Save.')}</li>}
              {list.map((p) => (
                <li key={p.id} className="group flex items-center gap-1 rounded-md hover:bg-surface2">
                  <button
                    className="min-w-0 flex-1 truncate px-2 py-1.5 text-left text-sm"
                    title={p.text}
                    onClick={() => {
                      onInsert(p.text);
                      setOpen(false);
                    }}
                  >
                    {p.title}
                  </button>
                  <button className="shrink-0 px-2 text-muted opacity-0 hover:text-danger group-hover:opacity-100" onClick={() => commit(list.filter((x) => x.id !== p.id))} aria-label={tr('Xóa', 'Delete')}>
                    <Trash2 size={13} />
                  </button>
                </li>
              ))}
            </ul>
            <p className="px-2 pt-1 text-[11px] text-muted">{tr('Lưu trên thiết bị này, không tốn token.', 'Stored on this device; costs no tokens.')}</p>
          </div>
        )}
      </div>
    </>
  );
}
