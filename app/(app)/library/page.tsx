'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Download, File as FileIcon, FileSpreadsheet, FileText, Globe2, Grid3X3, Image as ImageIcon, List, Music2, Presentation, Search, Star, Trash2, Video, X, MessageSquare, ChevronLeft, ChevronRight, Wand2, CheckSquare, ArrowDownUp } from 'lucide-react';
import { ErrorNote, Page, Spinner } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { api } from '@/lib/client/api';
import { timeAgo } from '@/lib/client/util';

type F = { id: string; name: string; mime: string; size: number; starred: boolean; created_at: string; conversation_id: string; conversation_title: string };
type S = { id: string; kind: 'website' | 'document' | 'presentation' | 'spreadsheet'; title: string; updated_at: string };
type Tab = 'all' | 'starred' | 'image' | 'doc' | 'media' | 'studio';

const isImg = (m: string) => m.startsWith('image/');
const sizeText = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
function iconFor(m: string, name: string) {
  if (isImg(m)) return ImageIcon;
  if (m.startsWith('video/')) return Video;
  if (m.startsWith('audio/')) return Music2;
  if (/sheet|excel|csv/.test(m) || /\.(xlsx?|csv)$/i.test(name)) return FileSpreadsheet;
  if (/html/.test(m) || /\.html?$/i.test(name)) return Globe2;
  if (/pdf|word|text|document/.test(m) || /\.(docx?|txt|md|pdf)$/i.test(name)) return FileText;
  return FileIcon;
}
const KIND_ICON = { website: Globe2, document: FileText, presentation: Presentation, spreadsheet: FileSpreadsheet } as const;
const KIND_NAME: Record<S['kind'], [string, string]> = { website: ['Website', 'Website'], document: ['Tài liệu', 'Document'], presentation: ['Bài thuyết trình', 'Presentation'], spreadsheet: ['Bảng tính', 'Spreadsheet'] };

export default function LibraryPage() {
  const { tr, lang } = useApp();
  const [tab, setTab] = useState<Tab>('all');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [q, setQ] = useState('');
  const [dq, setDq] = useState('');
  const [files, setFiles] = useState<F[] | null>(null);
  const [studio, setStudio] = useState<S[] | null>(null);
  const [bytes, setBytes] = useState(0);
  const [err, setErr] = useState('');
  const [prev, setPrev] = useState<number | null>(null);
  const [sort, setSort] = useState<'new' | 'big' | 'name'>('new');
  const [sel, setSel] = useState<Set<string> | null>(null);

  useEffect(() => {
    try { const v = localStorage.getItem('bc_lib_view'); if (v === 'list' || v === 'grid') setView(v); } catch { /* bỏ qua */ }
  }, []);
  useEffect(() => {
    const t = setTimeout(() => setDq(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    setErr('');
    try {
      if (tab === 'studio') {
        setStudio(null);
        const d = await api<{ items: S[] }>('/api/studio/items');
        setStudio(d.items);
      } else {
        setFiles(null);
        const d = await api<{ files: F[]; totalBytes: number }>(`/api/library?type=${tab}${dq ? `&q=${encodeURIComponent(dq)}` : ''}`);
        setFiles(d.files);
        setBytes(d.totalBytes);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }, [tab, dq]);
  useEffect(() => { void load(); }, [load]);

  const star = async (f: F) => {
    setFiles((l) => (l ? l.map((x) => (x.id === f.id ? { ...x, starred: !f.starred } : x)) : l));
    try { await api(`/api/library/${f.id}`, { method: 'PATCH', body: { starred: !f.starred } }); } catch { void load(); }
    if (tab === 'starred') setFiles((l) => (l ? l.filter((x) => x.starred) : l));
  };
  const del = async (f: F) => {
    if (!confirm(tr(`Xóa "${f.name}" khỏi thư viện? Tệp này cũng sẽ không tải được nữa trong cuộc trò chuyện đã gửi.`, `Delete "${f.name}"? It will no longer be downloadable from the chat it was sent in.`))) return;
    await api(`/api/library/${f.id}`, { method: 'DELETE' }).catch(() => {});
    setPrev(null);
    void load();
  };

  const sorted = useMemo(() => {
    const l = [...(files ?? [])];
    if (sort === 'big') l.sort((a, b) => b.size - a.size);
    else if (sort === 'name') l.sort((a, b) => a.name.localeCompare(b.name));
    return l;
  }, [files, sort]);
  const toggle = (id: string) => setSel((s) => { const n = new Set(s ?? []); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const bulkStar = async () => {
    const ids = [...(sel ?? [])];
    await Promise.all(ids.map((id) => api(`/api/library/${id}`, { method: 'PATCH', body: { starred: true } }).catch(() => {})));
    setSel(null);
    void load();
  };
  const bulkDel = async () => {
    const ids = [...(sel ?? [])];
    if (!ids.length || !confirm(tr(`Xóa ${ids.length} tệp? Các tệp này cũng sẽ không tải được nữa trong cuộc trò chuyện đã gửi.`, `Delete ${ids.length} files? They will no longer be downloadable from their chats.`))) return;
    await Promise.all(ids.map((id) => api(`/api/library/${id}`, { method: 'DELETE' }).catch(() => {})));
    setSel(null);
    void load();
  };
  const images = useMemo(() => sorted.filter((f) => isImg(f.mime)), [sorted]);
  const open = (f: F) => {
    if (sel) { toggle(f.id); return; }
    if (isImg(f.mime)) setPrev(images.findIndex((x) => x.id === f.id));
    else window.location.href = `/api/files/${f.id}`;
  };
  useEffect(() => {
    if (prev === null) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPrev(null);
      if (e.key === 'ArrowRight') setPrev((i) => (i === null ? i : Math.min(images.length - 1, i + 1)));
      if (e.key === 'ArrowLeft') setPrev((i) => (i === null ? i : Math.max(0, i - 1)));
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [prev, images.length]);

  const tabs: [Tab, string][] = [['all', tr('Tất cả', 'All')], ['starred', tr('Yêu thích', 'Favorites')], ['image', tr('Hình ảnh', 'Images')], ['doc', tr('Tài liệu', 'Documents')], ['media', tr('Âm thanh & video', 'Audio & video')], ['studio', tr('Studio', 'Studio')]];
  const cur = prev !== null ? images[prev] : null;

  const Actions = ({ f }: { f: F }) => (
    <div className="flex items-center gap-0.5">
      <button className={`icon-btn !h-7 !w-7 ${f.starred ? '!text-primary' : ''}`} onClick={(e) => { e.stopPropagation(); void star(f); }} aria-label={tr('Yêu thích', 'Favorite')} title={tr('Yêu thích', 'Favorite')}><Star size={14} fill={f.starred ? 'currentColor' : 'none'} /></button>
      <a className="icon-btn !h-7 !w-7" href={`/api/files/${f.id}`} download={f.name} onClick={(e) => e.stopPropagation()} aria-label={tr('Tải về', 'Download')} title={tr('Tải về', 'Download')}><Download size={14} /></a>
      <Link className="icon-btn !h-7 !w-7" href={`/c/${f.conversation_id}`} onClick={(e) => e.stopPropagation()} aria-label={tr('Mở cuộc trò chuyện', 'Open chat')} title={f.conversation_title}><MessageSquare size={14} /></Link>
      <button className="icon-btn !h-7 !w-7 hover:!text-danger" onClick={(e) => { e.stopPropagation(); void del(f); }} aria-label={tr('Xóa', 'Delete')} title={tr('Xóa', 'Delete')}><Trash2 size={14} /></button>
    </div>
  );

  return (
    <Page title={tr('Thư viện', 'Library')} subtitle={tr('Mọi ảnh, tệp và sản phẩm Studio bạn đã gửi hoặc tạo, gom về một chỗ.', 'Every image, file and Studio creation, in one place.')} wide>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[12rem] flex-1 sm:max-w-sm">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input !pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Tìm trong thư viện', 'Search library')} disabled={tab === 'studio'} />
        </div>
        {tab !== 'studio' && (
          <>
            <label className="relative inline-flex items-center" title={tr('Sắp xếp', 'Sort')}>
              <ArrowDownUp size={14} className="pointer-events-none absolute left-2.5 text-muted" />
              <select className="input !w-auto !pl-8 !pr-2 text-sm" value={sort} onChange={(e) => setSort(e.target.value as 'new' | 'big' | 'name')}>
                <option value="new">{tr('Mới nhất', 'Newest')}</option>
                <option value="big">{tr('Dung lượng lớn', 'Largest')}</option>
                <option value="name">{tr('Tên A-Z', 'Name A-Z')}</option>
              </select>
            </label>
            <button className={`btn ${sel ? 'btn-primary' : 'btn-ghost'} !py-2 text-sm`} onClick={() => setSel(sel ? null : new Set())}><CheckSquare size={14} /> {sel ? tr('Xong', 'Done') : tr('Chọn', 'Select')}</button>
          </>
        )}
        <div className="seg ml-auto">
          <button aria-pressed={view === 'grid'} onClick={() => { setView('grid'); try { localStorage.setItem('bc_lib_view', 'grid'); } catch { /* bỏ qua */ } }} aria-label="grid"><Grid3X3 size={14} /></button>
          <button aria-pressed={view === 'list'} onClick={() => { setView('list'); try { localStorage.setItem('bc_lib_view', 'list'); } catch { /* bỏ qua */ } }} aria-label="list"><List size={14} /></button>
        </div>
      </div>
      <div className="no-scrollbar mb-5 flex gap-1.5 overflow-x-auto">
        {tabs.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm transition-colors ${tab === k ? 'bg-surface2 text-ink' : 'text-muted hover:text-ink'}`}>{k === 'starred' && <Star size={12} className="mr-1 inline" />}{l}</button>)}
      </div>

      {sel && (
        <div className="sticky top-0 z-10 mb-3 flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm shadow-sm">
          <span className="flex-1">{tr(`Đã chọn ${sel.size}`, `${sel.size} selected`)}</span>
          <button className="btn btn-ghost !py-1.5 text-sm" disabled={!sel.size} onClick={() => void bulkStar()}><Star size={13} /> {tr('Yêu thích', 'Favorite')}</button>
          <button className="btn btn-danger !py-1.5 text-sm" disabled={!sel.size} onClick={() => void bulkDel()}><Trash2 size={13} /> {tr('Xóa', 'Delete')}</button>
        </div>
      )}
      {err && <ErrorNote>{err}</ErrorNote>}
      {tab !== 'studio' && files === null && !err && <div className="flex justify-center py-16 text-muted"><Spinner /></div>}
      {tab === 'studio' && studio === null && !err && <div className="flex justify-center py-16 text-muted"><Spinner /></div>}

      {tab !== 'studio' && files && files.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line px-6 py-16 text-center">
          <p className="font-display text-xl">{dq ? tr('Không tìm thấy tệp nào', 'No files found') : tab === 'starred' ? tr('Chưa có tệp yêu thích', 'No favorites yet') : tr('Thư viện còn trống', 'Your library is empty')}</p>
          <p className="mt-1 text-sm text-muted">{tab === 'starred' ? tr('Bấm ngôi sao trên một tệp để lưu vào đây.', 'Tap the star on a file to save it here.') : tr('Ảnh và tệp bạn đính kèm khi trò chuyện sẽ xuất hiện ở đây.', 'Images and files you attach in chats show up here.')}</p>
        </div>
      )}

      {tab !== 'studio' && files && files.length > 0 && view === 'grid' && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {sorted.map((f) => {
            const I = iconFor(f.mime, f.name);
            return (
              <div key={f.id} onClick={() => open(f)} className="card group relative flex cursor-pointer flex-col overflow-hidden transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md">
                <div className="grid aspect-square place-items-center bg-surface2">
                  {isImg(f.mime) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/api/files/${f.id}`} alt={f.name} loading="lazy" className="h-full w-full object-cover" />
                  ) : <I size={40} strokeWidth={1.25} className="text-muted" />}
                </div>
                <div className="px-3 py-2">
                  <p className="truncate text-sm" title={f.name}>{f.name}</p>
                  <p className="font-mono text-[10px] text-muted">{sizeText(f.size)} · {timeAgo(f.created_at, lang)}</p>
                </div>
                {sel && <span className={`absolute left-2 top-2 grid h-5 w-5 place-items-center rounded-full border-2 text-[11px] ${sel.has(f.id) ? 'border-primary bg-primary text-on-primary' : 'border-white bg-black/30 text-transparent'}`}>✓</span>}
                <div className={`absolute right-1.5 top-1.5 rounded-lg ${sel ? 'hidden' : ''} bg-bg/85 opacity-0 shadow-sm backdrop-blur transition-opacity group-hover:opacity-100 max-md:opacity-100`}><Actions f={f} /></div>
                {f.starred && <Star size={13} fill="currentColor" className="absolute left-2 top-2 text-primary drop-shadow group-hover:hidden max-md:hidden" />}
              </div>
            );
          })}
        </div>
      )}

      {tab !== 'studio' && files && files.length > 0 && view === 'list' && (
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {sorted.map((f) => {
            const I = iconFor(f.mime, f.name);
            return (
              <li key={f.id} onClick={() => open(f)} className="flex cursor-pointer items-center gap-3 px-3 py-2.5 transition-colors hover:bg-surface2">
                <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-surface2">
                  {isImg(f.mime) ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/api/files/${f.id}`} alt="" loading="lazy" className="h-full w-full object-cover" /> : <I size={18} className="text-muted" />}
                </span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm">{f.name}</span><span className="block truncate text-[11px] text-muted">{f.conversation_title} · {sizeText(f.size)} · {timeAgo(f.created_at, lang)}</span></span>
                {sel ? <span className={`grid h-5 w-5 place-items-center rounded-full border-2 text-[11px] ${sel.has(f.id) ? 'border-primary bg-primary text-on-primary' : 'border-line text-transparent'}`}>✓</span> : <Actions f={f} />}
              </li>
            );
          })}
        </ul>
      )}
      {tab !== 'studio' && files && files.length > 0 && <p className="mt-4 text-xs text-muted">{tr('Tổng dung lượng tệp đã gửi', 'Total size of files you sent')}: {sizeText(bytes)}</p>}

      {tab === 'studio' && studio && (
        studio.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line px-6 py-16 text-center"><p className="font-display text-xl">{tr('Chưa có sản phẩm Studio', 'No Studio creations yet')}</p><Link href="/studio" className="btn-primary mt-4 inline-flex"><Wand2 size={15} /> {tr('Mở Studio', 'Open Studio')}</Link></div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {studio.map((s) => {
              const I = KIND_ICON[s.kind];
              return (
                <Link key={s.id} href={`/studio?open=${s.id}&kind=${s.kind}`} className="card flex items-center gap-3 p-3.5 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><I size={20} /></span>
                  <span className="min-w-0"><span className="block truncate text-sm font-medium">{s.title}</span><span className="block text-[11px] text-muted">{tr(...KIND_NAME[s.kind])} · {timeAgo(s.updated_at, lang)}</span></span>
                </Link>
              );
            })}
          </div>
        )
      )}

      {cur && (
        <div className="fixed inset-0 z-[70] flex flex-col bg-black/90" onClick={() => setPrev(null)} role="dialog" aria-modal="true">
          <div className="flex items-center gap-3 px-4 py-3 text-white" onClick={(e) => e.stopPropagation()} style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}>
            <p className="min-w-0 flex-1 truncate text-sm">{cur.name}</p>
            <button className={`icon-btn !text-white hover:!bg-white/10 ${cur.starred ? '!text-primary' : ''}`} onClick={() => void star(cur)} aria-label="favorite"><Star size={18} fill={cur.starred ? 'currentColor' : 'none'} /></button>
            <a className="icon-btn !text-white hover:!bg-white/10" href={`/api/files/${cur.id}`} download={cur.name} aria-label="download"><Download size={18} /></a>
            <Link className="icon-btn !text-white hover:!bg-white/10" href={`/c/${cur.conversation_id}`} aria-label="chat"><MessageSquare size={18} /></Link>
            <button className="icon-btn !text-white hover:!bg-white/10" onClick={() => setPrev(null)} aria-label="close"><X size={20} /></button>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/files/${cur.id}`} alt={cur.name} className="max-h-full max-w-full object-contain" onClick={(e) => e.stopPropagation()} />
            {prev! > 0 && <button className="absolute left-2 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white" onClick={(e) => { e.stopPropagation(); setPrev(prev! - 1); }} aria-label="prev"><ChevronLeft size={22} /></button>}
            {prev! < images.length - 1 && <button className="absolute right-2 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white" onClick={(e) => { e.stopPropagation(); setPrev(prev! + 1); }} aria-label="next"><ChevronRight size={22} /></button>}
          </div>
        </div>
      )}
    </Page>
  );
}
