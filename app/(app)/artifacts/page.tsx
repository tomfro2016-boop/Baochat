'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Code2, Copy, Download, Pin, PinOff, Sparkles, Trash2, Upload } from 'lucide-react';
import { Page } from '@/components/ui';
import ArtifactThumb from '@/components/ArtifactThumb';
import { ARTIFACT_STORE_EVENT, download, duplicateArtifact, importFile, listArtifacts, openArtifact, removeArtifact, saveArtifact, togglePin, type Artifact } from '@/lib/client/artifacts';
import { aiArtifact } from '@/lib/client/artifactai';

export default function ArtifactsPage() {
  const [items, setItems] = useState<Artifact[] | null>(null);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'new' | 'name'>('new');
  const [ask, setAsk] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const f = () => setItems(listArtifacts());
    f();
    window.addEventListener(ARTIFACT_STORE_EVENT, f);
    return () => window.removeEventListener(ARTIFACT_STORE_EVENT, f);
  }, []);
  const flash = (t: string) => { setNote(t); setTimeout(() => setNote(''), 2600); };
  const shown = useMemo(() => {
    const l = (items || []).filter((a) => !q || a.title.toLowerCase().includes(q.toLowerCase()));
    l.sort((a, b) => (Number(!!b.pin) - Number(!!a.pin)) || (sort === 'name' ? a.title.localeCompare(b.title, 'vi') : b.at - a.at));
    return l;
  }, [items, q, sort]);
  const make = async () => {
    if (ask.trim().length < 3 || busy) return;
    setBusy(true);
    try {
      const r = await aiArtifact(ask);
      const s = saveArtifact({ title: r.title, lang: 'html', code: r.code });
      openArtifact({ id: s?.id, title: r.title, lang: 'html', code: r.code });
      setAsk('');
    } catch (e) { flash(e instanceof Error ? e.message : 'Không tạo được'); }
    setBusy(false);
  };
  return (
    <Page title="Artifact của tôi" wide subtitle="Trang web, ứng dụng nhỏ, hình SVG bạn đã lưu. Lưu trên thiết bị này. Mở ra để xem, sửa mã, nhờ AI chỉnh, xem phiên bản cũ.">
      <div className="card mb-5 p-4">
        <div className="flex flex-wrap gap-2">
          <input className="input min-w-[12rem] flex-1" placeholder="Nhờ AI tạo một trang mới…" value={ask} onChange={(e) => setAsk(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void make(); }} />
          <button className="btn btn-primary" disabled={busy || ask.trim().length < 3} onClick={() => void make()}><Sparkles size={14} /> {busy ? 'Đang tạo…' : 'Tạo bằng AI'}</button>
          <button className="btn-ghost" onClick={() => file.current?.click()}><Upload size={14} /> Nhập tệp</button>
          <input ref={file} type="file" accept=".html,.htm,.svg,text/html,image/svg+xml" multiple hidden onChange={async (e) => { for (const f of Array.from(e.target.files || [])) await importFile(f); e.target.value = ''; flash('Đã nhập tệp'); }} />
        </div>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input className="input !w-auto min-w-[10rem] flex-1" placeholder="Tìm artifact…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input !w-auto" value={sort} onChange={(e) => setSort(e.target.value as 'new' | 'name')}><option value="new">Mới nhất</option><option value="name">Theo tên</option></select>
      </div>
      {note && <p className="mb-3 text-sm text-primary">{note}</p>}
      {items && items.length === 0 && <p className="text-sm text-muted">Chưa có artifact nào. Thử vào <a className="text-primary underline" href="/explore">Khám phá</a> để lấy mẫu hoặc nhờ AI tạo ở trên.</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((a) => (
          <div key={a.id} className="card flex flex-col gap-2 p-3">
            <button className="text-left" onClick={() => openArtifact(a)} aria-label={`Mở ${a.title}`}><ArtifactThumb lang={a.lang} code={a.code} /></button>
            <div className="flex items-center gap-2 text-xs text-muted"><Code2 size={13} /> {a.lang.toUpperCase()} · {new Date(a.at).toLocaleDateString('vi-VN')}{a.vers && a.vers.length > 0 ? ` · ${a.vers.length + 1} bản` : ''}{a.pin && <Pin size={12} className="ml-auto text-primary" />}</div>
            <p className="truncate font-medium">{a.title}</p>
            <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
              <button className="btn btn-primary !py-1.5 text-xs" onClick={() => openArtifact(a)}>Mở</button>
              <button className="icon-btn !h-8 !w-8" title={a.pin ? 'Bỏ ghim' : 'Ghim lên đầu'} onClick={() => togglePin(a.id)}>{a.pin ? <PinOff size={15} /> : <Pin size={15} />}</button>
              <button className="icon-btn !h-8 !w-8" title="Nhân bản" onClick={() => { duplicateArtifact(a.id); flash('Đã nhân bản'); }}><Copy size={15} /></button>
              <button className="icon-btn !h-8 !w-8" title="Tải về" onClick={() => download(`${a.title}.${a.lang}`, a.code, a.lang === 'svg' ? 'image/svg+xml' : 'text/html;charset=utf-8')}><Download size={15} /></button>
              <button className="icon-btn !h-8 !w-8" title="Xoá" onClick={() => { if (confirm('Xoá artifact này?')) removeArtifact(a.id); }}><Trash2 size={15} /></button>
            </div>
          </div>
        ))}
      </div>
    </Page>
  );
}
