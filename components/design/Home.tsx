'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Copy, FileUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { FORMATS, importDesign, newDesign, uid, type Design } from '@/lib/design';
import { TEMPLATES } from '@/lib/designTemplates';
import { deleteDesign, listDesigns, loadDesign, saveDesign, type DesignMeta } from '@/lib/client/designdb';
import { thumbnail } from '@/lib/client/designRender';
import { useApp } from '@/components/Providers';
import { TplThumb } from './LeftPanel';

export default function DesignHome() {
  const { tr } = useApp();
  const router = useRouter();
  const [list, setList] = useState<DesignMeta[] | null>(null);
  const [err, setErr] = useState('');
  const [askDel, setAskDel] = useState('');
  const [cw, setCw] = useState('1080');
  const [ch, setCh] = useState('1080');
  const file = useRef<HTMLInputElement>(null);

  const refresh = useCallback(() => { listDesigns().then(setList).catch(() => { setList([]); setErr(tr('Trình duyệt này không cho lưu thiết kế (IndexedDB bị chặn, có thể do chế độ riêng tư).', 'This browser blocks local storage (private mode?).')); }); }, [tr]);
  useEffect(() => { refresh(); }, [refresh]);

  const open = async (d: Design) => { try { await saveDesign(d, await thumbnail(d).catch(() => undefined)); router.push(`/design/${d.id}`); } catch { setErr(tr('Không tạo được thiết kế (không ghi được vào bộ nhớ trình duyệt).', 'Could not create the design.')); } };
  const fromFormat = (w: number, h: number, name: string) => open(newDesign(name, w, h));
  const dup = async (id: string) => { const d = await loadDesign(id); if (!d) return; const c = { ...d, id: uid(), name: d.name + ' (bản sao)', createdAt: Date.now(), updatedAt: Date.now() }; await saveDesign(c, await thumbnail(c).catch(() => undefined)); refresh(); };
  const del = async (id: string) => { await deleteDesign(id); setAskDel(''); refresh(); };
  const importFile = async (f?: File) => {
    if (!f) return;
    try {
      if (f.size > 60 * 1024 * 1024) throw new Error(tr('Tệp quá lớn', 'File too large'));
      await open(importDesign(JSON.parse(await f.text())));
    } catch (e: any) { setErr(e?.message || tr('Không đọc được tệp', 'Could not read the file')); }
  };
  const custom = () => {
    const w = Math.round(Number(cw)), h = Math.round(Number(ch));
    if (!(w >= 64 && w <= 6000 && h >= 64 && h <= 6000)) { setErr(tr('Rộng và cao phải từ 64 đến 6000 px.', 'Width and height must be 64 to 6000 px.')); return; }
    fromFormat(w, h, tr('Thiết kế tuỳ chỉnh', 'Custom design'));
  };

  return (
    <div className="mx-auto max-w-5xl space-y-9 px-4 py-6 sm:px-6">
      <header>
        <h1 className="font-serif text-3xl font-semibold">{tr('Thiết kế', 'Design')}</h1>
        <p className="mt-1 text-sm text-muted">{tr('Tạo poster, bài mạng xã hội, thumbnail, logo, danh thiếp bằng kéo thả. Chọn mẫu, hoặc để AI dựng bố cục giúp bạn. Thiết kế lưu trên máy của bạn.', 'Make posters, social posts, thumbnails, logos and cards by drag and drop. Pick a template or let AI lay it out. Designs are stored on your device.')}</p>
      </header>
      {err && <p className="rounded-lg border border-line px-3 py-2 text-sm text-red-600">{err}</p>}

      <section>
        <h2 className="mono-label mb-3">{tr('Tạo thiết kế mới', 'New design')}</h2>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {FORMATS.map((f) => {
            const ar = f.w / f.h;
            return (
              <button key={f.id} onClick={() => fromFormat(f.w, f.h, tr(f.vi, f.en))} className="card group flex flex-col items-center gap-2 p-3 text-center transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-md">
                <span className="flex h-16 items-center justify-center"><span className="rounded-sm border border-line bg-white shadow-sm transition-transform group-hover:scale-105" style={{ width: ar >= 1 ? 64 : 64 * ar, height: ar >= 1 ? 64 / ar : 64 }} /></span>
                <span className="text-sm font-medium">{tr(f.vi, f.en)}</span>
                <span className="text-xs text-muted">{f.w}×{f.h}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">{tr('Kích thước tuỳ chỉnh', 'Custom size')}</span>
          <input className="input !h-9 w-24" inputMode="numeric" value={cw} onChange={(e) => setCw(e.target.value)} aria-label="width" />×
          <input className="input !h-9 w-24" inputMode="numeric" value={ch} onChange={(e) => setCh(e.target.value)} aria-label="height" />
          <button className="btn" onClick={custom}><Plus size={14} /> {tr('Tạo', 'Create')}</button>
          <button className="btn ml-auto" onClick={() => file.current?.click()}><FileUp size={14} /> {tr('Nhập tệp thiết kế', 'Import file')}</button>
          <input ref={file} type="file" accept=".json,application/json" className="hidden" onChange={(e) => { importFile(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
      </section>

      <section>
        <h2 className="mono-label mb-3">{tr('Bắt đầu từ mẫu', 'Start from a template')}</h2>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">{TEMPLATES.map((t) => <TplThumb key={t.id} t={t} onPick={() => open(t.make())} />)}</div>
      </section>

      <section>
        <h2 className="mono-label mb-3">{tr('Thiết kế của tôi', 'My designs')}</h2>
        {list && list.length === 0 && <p className="text-sm text-muted">{tr('Chưa có thiết kế nào. Hãy chọn một khổ giấy hoặc mẫu ở trên.', 'Nothing yet. Pick a size or template above.')}</p>}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {list?.map((m) => (
            <div key={m.id} className="card overflow-hidden">
              <Link href={`/design/${m.id}`} className="grid h-40 place-items-center bg-[rgb(var(--line)/0.35)] p-2">
                {m.thumb ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={m.thumb} alt={m.name} className="max-h-36 max-w-full rounded shadow" /> : <Pencil className="text-muted" />}
              </Link>
              <div className="space-y-1.5 p-2.5">
                <div className="truncate text-sm font-medium">{m.name}</div>
                <div className="text-xs text-muted">{m.w}×{m.h} · {new Date(m.updatedAt).toLocaleDateString('vi-VN')}</div>
                {askDel === m.id ? (
                  <div className="flex gap-1.5"><button className="btn btn-danger !h-8 flex-1 text-xs" onClick={() => del(m.id)}>{tr('Xoá luôn', 'Delete')}</button><button className="btn !h-8 text-xs" onClick={() => setAskDel('')}>{tr('Huỷ', 'Cancel')}</button></div>
                ) : (
                  <div className="flex gap-1.5"><Link href={`/design/${m.id}`} className="btn btn-primary !h-8 flex-1 text-xs">{tr('Mở', 'Open')}</Link><button className="btn !h-8 !px-2" onClick={() => dup(m.id)} aria-label="duplicate"><Copy size={14} /></button><button className="btn !h-8 !px-2" onClick={() => setAskDel(m.id)} aria-label="delete"><Trash2 size={14} /></button></div>
                )}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs leading-5 text-muted">{tr('Thiết kế lưu trong trình duyệt của bạn. Xoá dữ liệu trình duyệt hoặc đổi máy sẽ mất, nên hãy dùng Xuất → Lưu bản thiết kế (.json) để sao lưu.', 'Designs live in your browser. Clearing site data or switching devices loses them; use Export → Save design file (.json) to back up.')}</p>
      </section>
    </div>
  );
}
