'use client';

import { useEffect, useRef, useState } from 'react';
import { Languages, Plus, Trash2, Bookmark } from 'lucide-react';
import { useApp } from './Providers';
import { loadPrompts, savePrompts, type SavedPrompt } from '@/lib/client/prefs';
import { PROMPT_LIB, fillPrompt, promptVars } from '@/lib/client/promptLib';

// "Prompt của tôi" (lưu trên thiết bị), thư viện mẫu có biến {{...}} và nút Dịch ảnh.
export default function PromptTools({ input, onInsert, onTranslateImage }: { input: string; onInsert: (t: string) => void; onTranslateImage: () => void }) {
  const { tr } = useApp();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'mine' | 'lib'>('mine');
  const [cat, setCat] = useState('Tất cả');
  const [list, setList] = useState<SavedPrompt[]>([]);
  const [pend, setPend] = useState<{ text: string; vars: string[]; values: Record<string, string> } | null>(null);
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
  const use = (text: string) => {
    const vars = promptVars(text);
    if (!vars.length) {
      onInsert(text);
      setOpen(false);
      return;
    }
    setPend({ text, vars, values: {} });
  };
  const cats = ['Tất cả', ...Array.from(new Set(PROMPT_LIB.map((p) => p.cat)))];
  return (
    <>
      <button className="icon-btn" onClick={onTranslateImage} title={tr('Dịch chữ trong ảnh: chọn ảnh rồi gửi', 'Translate text in an image: pick an image then send')} aria-label={tr('Dịch ảnh', 'Translate image')}>
        <Languages size={16} strokeWidth={1.5} />
      </button>
      <div className="relative" ref={ref}>
        <button className="icon-btn" onClick={() => setOpen((o) => !o)} title={tr('Thư viện prompt', 'Prompt library')} aria-label={tr('Thư viện prompt', 'Prompt library')}>
          <Bookmark size={16} strokeWidth={1.5} />
        </button>
        {open && (
          <div className="absolute bottom-10 left-0 z-30 w-80 rounded-xl border border-line bg-surface p-2 shadow-xl">
            {pend ? (
              <div className="space-y-2 p-1">
                <p className="text-xs text-muted">{tr('Điền các chỗ trống rồi chèn vào ô chat', 'Fill the blanks, then insert')}</p>
                {pend.vars.map((v, i) => (
                  <label key={v} className="block">
                    <span className="label">{v}</span>
                    <input autoFocus={i === 0} className="input !py-1.5" value={pend.values[v] ?? ''} onChange={(e) => setPend({ ...pend, values: { ...pend.values, [v]: e.target.value } })} />
                  </label>
                ))}
                <div className="flex gap-2 pt-1">
                  <button className="btn-primary !h-8 flex-1 !text-xs" onClick={() => { onInsert(fillPrompt(pend.text, pend.values)); setPend(null); setOpen(false); }}>
                    {tr('Chèn', 'Insert')}
                  </button>
                  <button className="btn-ghost !h-8 !text-xs" onClick={() => setPend(null)}>{tr('Quay lại', 'Back')}</button>
                </div>
              </div>
            ) : (
              <>
                <div className="seg mb-2 w-full">
                  <button aria-pressed={tab === 'mine'} className="flex-1" onClick={() => setTab('mine')}>{tr('Của tôi', 'Mine')}</button>
                  <button aria-pressed={tab === 'lib'} className="flex-1" onClick={() => setTab('lib')}>{tr('Mẫu có sẵn', 'Templates')}</button>
                </div>
                {tab === 'mine' ? (
                  <>
                    <button className="btn btn-ghost mb-1 w-full justify-start !text-xs" disabled={!input.trim()} onClick={saveCurrent}>
                      <Plus size={14} /> {tr('Lưu nội dung đang gõ', 'Save what I typed')}
                    </button>
                    <ul className="max-h-60 space-y-0.5 overflow-y-auto">
                      {list.length === 0 && <li className="px-2 py-3 text-xs text-muted">{tr('Chưa có prompt nào. Gõ câu lệnh hay dùng rồi bấm "Lưu". Dùng {{tên}} để tạo chỗ trống.', 'Nothing saved yet. Type a prompt you reuse, then press Save. Use {{name}} for blanks.')}</li>}
                      {list.map((p) => (
                        <li key={p.id} className="group flex items-center gap-1 rounded-md hover:bg-surface2">
                          <button className="min-w-0 flex-1 truncate px-2 py-1.5 text-left text-sm" title={p.text} onClick={() => use(p.text)}>
                            {p.title}
                          </button>
                          <button className="shrink-0 px-2 text-muted opacity-0 hover:text-danger group-hover:opacity-100" onClick={() => commit(list.filter((x) => x.id !== p.id))} aria-label={tr('Xóa', 'Delete')}>
                            <Trash2 size={13} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <>
                    <div className="mb-1 flex flex-wrap gap-1">
                      {cats.map((c) => (
                        <button key={c} className={`chip transition-colors ${cat === c ? '!border-primary !text-ink' : 'hover:text-ink'}`} onClick={() => setCat(c)}>{c}</button>
                      ))}
                    </div>
                    <ul className="max-h-60 space-y-0.5 overflow-y-auto">
                      {PROMPT_LIB.filter((p) => cat === 'Tất cả' || p.cat === cat).map((p) => (
                        <li key={p.title}>
                          <button className="w-full rounded-md px-2 py-1.5 text-left hover:bg-surface2" title={p.text} onClick={() => use(p.text)}>
                            <span className="block text-sm">{p.title}</span>
                            <span className="block truncate text-[11px] text-muted">{p.text}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                <p className="px-2 pt-1 text-[11px] text-muted">{tr('Lưu trên thiết bị này, không tốn token.', 'Stored on this device; costs no tokens.')}</p>
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
}
