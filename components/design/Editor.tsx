'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Download, Minus, Plus, Redo2, Undo2 } from 'lucide-react';
import { mkImage, reorder as reorderIds, uid, type Design, type Fill, type Layer, type TextLayer } from '@/lib/design';
import { jpegToPdf } from '@/lib/pdf';
import { exportJpg, exportPng, fileToImage, fitTextHeight, loadImages, safeScale, thumbnail, type Imgs } from '@/lib/client/designRender';
import { DEFAULT_BRAND, loadBrand, loadDesign, saveDesign, type Brand } from '@/lib/client/designdb';
import { useApp } from '@/components/Providers';
import Stage from './Stage';
import Props from './Props';
import LeftPanel, { LEFT_TABS, type LeftTab } from './LeftPanel';

const isTyping = (t: EventTarget | null) => { const e = t as HTMLElement | null; return !!e && (e.tagName === 'INPUT' || e.tagName === 'TEXTAREA' || e.tagName === 'SELECT' || e.isContentEditable); };
const safeName = (s: string) => (s.replace(/[\\/:*?"<>|]+/g, '').trim() || 'thiet-ke').slice(0, 50);
function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
const fixText = (l: Layer): Layer => (l.type === 'text' ? { ...l, h: fitTextHeight(l) } : l);

export default function Editor({ id }: { id: string }) {
  const { tr } = useApp();
  const [design, setDesign] = useState<Design | null>(null);
  const [missing, setMissing] = useState(false);
  const ref = useRef<Design | null>(null);
  const past = useRef<Design[]>([]);
  const future = useRef<Design[]>([]);
  const liveStart = useRef<Design | null>(null);
  const lastKey = useRef(''); const lastAt = useRef(0);
  const [, bump] = useState(0);
  const [sel, setSel] = useState<string[]>([]);
  const [editing, setEditing] = useState('');
  const [zoomSet, setZoomSet] = useState<number | null>(null);
  const [fit, setFit] = useState(0.5);
  const [tab, setTab] = useState<LeftTab | 'props'>('templates');
  const [imgs, setImgs] = useState<Imgs>(new Map());
  const [status, setStatus] = useState<'saved' | 'saving'>('saved');
  const [brand, setBrand] = useState<Brand>(DEFAULT_BRAND);
  const [menu, setMenu] = useState(false);
  const [msg, setMsg] = useState('');
  const clip = useRef<Layer[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const replaceId = useRef('');
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  /* ---------- nạp ---------- */
  useEffect(() => {
    setBrand(loadBrand());
    loadDesign(id).then((d) => { if (!d) setMissing(true); else { ref.current = d; setDesign(d); } }).catch(() => setMissing(true));
  }, [id]);

  const imgKeys = design ? Object.keys(design.images).join(',') : '';
  useEffect(() => { if (design) loadImages(design).then(setImgs); }, [imgKeys]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- lưu tự động ---------- */
  const scheduleSave = useCallback(() => {
    setStatus('saving');
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      const d = ref.current;
      if (!d) return;
      try { await saveDesign(d, await thumbnail(d).catch(() => undefined)); setStatus('saved'); } catch { setMsg(tr('Không lưu được (bộ nhớ trình duyệt đầy hoặc bị chặn).', 'Could not save.')); }
    }, 900);
  }, [tr]);
  useEffect(() => () => clearTimeout(saveTimer.current), []);
  useEffect(() => {
    const f = (e: BeforeUnloadEvent) => { if (status === 'saving') { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', f);
    return () => window.removeEventListener('beforeunload', f);
  }, [status]);

  /* ---------- lịch sử ---------- */
  const apply = useCallback((next: Design) => { ref.current = next; setDesign(next); bump((n) => n + 1); scheduleSave(); }, [scheduleSave]);
  const commit = useCallback((fn: (d: Design) => Design, key?: string) => {
    const cur = ref.current!;
    const out = fn(cur);
    if (out === cur) return;
    const next = { ...out, updatedAt: Date.now() };
    const now = Date.now();
    if (!(key && lastKey.current === key && now - lastAt.current < 900)) { past.current.push(cur); if (past.current.length > 100) past.current.shift(); }
    lastKey.current = key ?? ''; lastAt.current = now; future.current = [];
    apply(next);
  }, [apply]);
  const begin = useCallback(() => { liveStart.current = ref.current; }, []);
  const live = useCallback((fn: (d: Design) => Design) => { apply({ ...fn(ref.current!), updatedAt: Date.now() }); }, [apply]);
  const end = useCallback(() => {
    const s = liveStart.current; liveStart.current = null;
    if (s && s !== ref.current) { past.current.push(s); if (past.current.length > 100) past.current.shift(); future.current = []; lastKey.current = ''; bump((n) => n + 1); }
  }, []);
  const undo = () => { const p = past.current.pop(); if (!p) return; future.current.push(ref.current!); apply(p); setEditing(''); };
  const redo = () => { const f = future.current.pop(); if (!f) return; past.current.push(ref.current!); apply(f); setEditing(''); };

  /* ---------- thao tác ---------- */
  const addLayers = (ls: Layer[]) => { commit((d) => ({ ...d, layers: [...d.layers, ...ls.map(fixText)] })); setSel(ls.map((l) => l.id)); setTab('props'); };
  const del = () => { const ids = new Set(sel); commit((d) => ({ ...d, layers: d.layers.filter((l) => !ids.has(l.id) || l.locked) })); setSel([]); };
  const copy = () => { clip.current = ref.current!.layers.filter((l) => sel.includes(l.id)); };
  const paste = (offset = 28) => {
    if (!clip.current.length) return;
    const ls = clip.current.map((l) => ({ ...l, id: uid(), name: l.name, x: l.x + offset, y: l.y + offset, locked: false }));
    clip.current = ls.map((l) => ({ ...l }));
    commit((d) => ({ ...d, layers: [...d.layers, ...ls] })); setSel(ls.map((l) => l.id));
  };
  const duplicate = () => { copy(); paste(28); };

  const addImage = async (file: File) => {
    try {
      const im = await fileToImage(file);
      const key = uid();
      const s = Math.min(1, (ref.current!.w * 0.6) / im.w, (ref.current!.h * 0.6) / im.h);
      const w = Math.round(im.w * s), h = Math.round(im.h * s);
      const layer = mkImage(key, { x: (ref.current!.w - w) / 2, y: (ref.current!.h - h) / 2, w, h, name: file.name.slice(0, 30) || 'Ảnh', fit: 'cover' });
      commit((d) => ({ ...d, images: { ...d.images, [key]: im.src }, layers: [...d.layers, layer] }));
      setSel([layer.id]); setTab('props');
    } catch (e: any) { setMsg(e?.message || tr('Không thêm được ảnh', 'Could not add image')); }
  };
  const addFiles = async (fs: File[]) => { for (const f of fs.filter((x) => x.type.startsWith('image/')).slice(0, 10)) await addImage(f); };
  const addImageKey = (key: string) => {
    const d = ref.current!, src = d.images[key];
    if (!src) return;
    const t = new Image();
    t.onload = () => {
      const s = Math.min(1, (d.w * 0.5) / t.width, (d.h * 0.5) / t.height), w = Math.round(t.width * s), h = Math.round(t.height * s);
      addLayers([mkImage(key, { x: (d.w - w) / 2, y: (d.h - h) / 2, w, h })]);
    };
    t.src = src;
  };
  const addAiImage = (src: string) => {
    const key = uid();
    const t = new Image();
    t.onload = () => {
      const d = ref.current!, k = Math.min(1, (d.w * 0.7) / t.width, (d.h * 0.7) / t.height), w = Math.round(t.width * k), h = Math.round(t.height * k);
      const layer = mkImage(key, { x: (d.w - w) / 2, y: (d.h - h) / 2, w, h, name: 'Ảnh AI' });
      commit((x) => ({ ...x, images: { ...x.images, [key]: src }, layers: [...x.layers, layer] })); setSel([layer.id]); setTab('props');
    };
    t.src = src;
  };
  const addLogo = async (src: string) => {
    const key = uid();
    const t = new Image();
    t.onload = () => {
      const d = ref.current!, w = Math.round(d.w * 0.22), h = Math.round((w * t.height) / t.width);
      const layer = mkImage(key, { x: d.w - w - 40, y: d.h - h - 40, w, h, fit: 'contain', name: 'Logo' });
      commit((x) => ({ ...x, images: { ...x.images, [key]: src }, layers: [...x.layers, layer] })); setSel([layer.id]);
    };
    t.src = src;
  };
  const replaceImage = async (file?: File) => {
    const lid = replaceId.current;
    if (!file || !lid) return;
    try { const im = await fileToImage(file); const key = uid(); commit((d) => ({ ...d, images: { ...d.images, [key]: im.src }, layers: d.layers.map((l) => (l.id === lid && l.type === 'image' ? { ...l, img: key } : l)) })); } catch (e: any) { setMsg(e?.message || ''); }
  };
  const applyBrandFonts = (head: string, body: string) => commit((d) => {
    const sizes = d.layers.filter((l): l is TextLayer => l.type === 'text').map((l) => l.size);
    const big = Math.max(0, ...sizes) * 0.75;
    return { ...d, layers: d.layers.map((l) => (l.type === 'text' ? fixText({ ...l, font: l.size >= big ? head : body }) : l)) };
  });
  const applyTemplate = (t: Design) => { commit((d) => ({ ...d, w: t.w, h: t.h, bg: t.bg, layers: t.layers.map(fixText) })); setSel([]); setZoomSet(null); };
  const setBg = (bg: Fill) => commit((d) => ({ ...d, bg }), 'bg');
  const onAi = (r: { name: string; bg: Fill; layers: Layer[] }) => { commit((d) => ({ ...d, name: d.layers.length ? d.name : r.name, bg: r.bg, layers: r.layers.map(fixText) })); setSel([]); setMsg(tr('Đã dựng xong. Bạn có thể chỉnh sửa tiếp hoặc bấm Ctrl+Z để quay lại.', 'Done. Keep editing, or undo with Ctrl+Z.')); };

  /* ---------- xuất ---------- */
  const exportAs = async (kind: 'png' | 'png2' | 'png-t' | 'jpg' | 'pdf' | 'json') => {
    const d = ref.current!;
    setMenu(false); setMsg(tr('Đang xuất…', 'Exporting…'));
    try {
      const n = safeName(d.name);
      if (kind === 'png') download(await exportPng(d, 1), `${n}.png`);
      else if (kind === 'png2') download(await exportPng(d, 2), `${n}@2x.png`);
      else if (kind === 'png-t') download(await exportPng(d, 1, true), `${n}-nen-trong.png`);
      else if (kind === 'jpg') download(await exportJpg(d, 1), `${n}.jpg`);
      else if (kind === 'pdf') {
        const s = safeScale(d, 2);
        const jpg = new Uint8Array(await (await exportJpg(d, 2, 0.92)).arrayBuffer());
        download(new Blob([jpegToPdf(jpg, Math.round(d.w * s), Math.round(d.h * s), 96 * s)], { type: 'application/pdf' }), `${n}.pdf`);
      } else download(new Blob([JSON.stringify(d)], { type: 'application/json' }), `${n}.baochat-design.json`);
      setMsg('');
    } catch (e: any) { setMsg(e?.message || tr('Xuất không thành công', 'Export failed')); }
  };

  /* ---------- phím tắt, dán ảnh, kéo thả ---------- */
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if (isTyping(e.target) || !ref.current) return;
      const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (mod && k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      else if (mod && k === 'y') { e.preventDefault(); redo(); }
      else if (mod && k === 'a') { e.preventDefault(); setSel(ref.current.layers.filter((l) => !l.hidden && !l.locked).map((l) => l.id)); }
      else if (mod && k === 'c') { copy(); }
      else if (mod && k === 'v') { if (clip.current.length) { e.preventDefault(); paste(); } }
      else if (mod && k === 'd') { e.preventDefault(); if (sel.length) duplicate(); }
      else if (mod && e.key === ']') { e.preventDefault(); commit((d) => ({ ...d, layers: reorderIds(d.layers, sel, 'forward') })); }
      else if (mod && e.key === '[') { e.preventDefault(); commit((d) => ({ ...d, layers: reorderIds(d.layers, sel, 'backward') })); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { if (sel.length) { e.preventDefault(); del(); } }
      else if (e.key === 'Escape') { setSel([]); setMenu(false); }
      else if (e.key === 'Enter') { const l = ref.current.layers.find((x) => x.id === sel[0]); if (sel.length === 1 && l?.type === 'text') { e.preventDefault(); setEditing(l.id); } }
      else if (e.key.startsWith('Arrow') && sel.length) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1, dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0, dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        commit((d) => ({ ...d, layers: d.layers.map((l) => (sel.includes(l.id) && !l.locked ? { ...l, x: l.x + dx, y: l.y + dy } : l)) }), 'nudge');
      }
    };
    const ps = (e: ClipboardEvent) => {
      if (isTyping(e.target)) return;
      const f = [...(e.clipboardData?.files || [])].filter((x) => x.type.startsWith('image/'));
      if (f.length) { e.preventDefault(); addFiles(f); }
    };
    window.addEventListener('keydown', kd); window.addEventListener('paste', ps);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('paste', ps); };
  });

  /* ---------- khung nhìn ---------- */
  useEffect(() => {
    const el = box.current;
    if (!el || !design) return;
    const f = () => setFit(Math.max(0.05, Math.min((el.clientWidth - 48) / design.w, (el.clientHeight - 48) / design.h, 1.5)));
    f();
    const ro = new ResizeObserver(f);
    ro.observe(el);
    return () => ro.disconnect();
  }, [design?.w, design?.h]); // eslint-disable-line react-hooks/exhaustive-deps
  const zoom = zoomSet ?? fit;
  const palette = useMemo(() => [...new Set([...brand.colors, '#FFFFFF', '#111111', '#26211B', '#C2562E', '#E0A030', '#5E8F63', '#3F7FA0'])], [brand.colors]);

  if (missing) return <div className="fixed inset-0 z-[60] grid place-items-center bg-bg p-6 text-center"><div><p className="mb-3">{tr('Không tìm thấy thiết kế này trên máy bạn.', 'Design not found on this device.')}</p><Link className="btn btn-primary" href="/design">{tr('Về danh sách thiết kế', 'Back to designs')}</Link></div></div>;
  if (!design) return <div className="fixed inset-0 z-[60] grid place-items-center bg-bg text-muted">…</div>;

  const showProps = tab === 'props';
  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-bg text-ink">
      {/* thanh trên */}
      <header className="flex items-center gap-2 border-b border-line px-2 py-2 sm:px-3">
        <Link href="/design" className="btn !h-9 !px-2.5" aria-label="back"><ArrowLeft size={16} /></Link>
        <input className="input !h-9 min-w-0 max-w-[16rem] flex-1 !text-sm font-medium" value={design.name} maxLength={60} onChange={(e) => commit((d) => ({ ...d, name: e.target.value }), 'name')} aria-label="name" />
        <span className="hidden text-xs text-muted sm:inline">{status === 'saving' ? tr('Đang lưu…', 'Saving…') : tr('Đã lưu trên máy', 'Saved on device')}</span>
        <div className="ml-auto flex items-center gap-1">
          <button className="btn !h-9 !px-2.5" onClick={undo} disabled={!past.current.length} aria-label="undo" title="Ctrl+Z"><Undo2 size={16} /></button>
          <button className="btn !h-9 !px-2.5" onClick={redo} disabled={!future.current.length} aria-label="redo" title="Ctrl+Shift+Z"><Redo2 size={16} /></button>
          <div className="mx-1 hidden items-center gap-1 sm:flex">
            <button className="btn !h-9 !px-2" onClick={() => setZoomSet(Math.max(0.05, zoom / 1.25))} aria-label="zoom out"><Minus size={14} /></button>
            <button className="btn !h-9 !px-2 text-xs tabular-nums" onClick={() => setZoomSet(null)} title={tr('Vừa khung', 'Fit')}>{Math.round(zoom * 100)}%</button>
            <button className="btn !h-9 !px-2" onClick={() => setZoomSet(Math.min(4, zoom * 1.25))} aria-label="zoom in"><Plus size={14} /></button>
          </div>
          <div className="relative">
            <button className="btn btn-primary !h-9" onClick={() => setMenu(!menu)}><Download size={15} /> <span className="hidden sm:inline">{tr('Xuất', 'Export')}</span></button>
            {menu && (
              <div className="absolute right-0 top-11 z-10 w-60 space-y-0.5 rounded-xl border border-line bg-surface p-1.5 text-sm shadow-xl">
                {([['png', 'PNG', `${design.w}×${design.h}`], ['png2', 'PNG nét gấp đôi', `${design.w * 2}×${design.h * 2}`], ['png-t', 'PNG nền trong suốt', ''], ['jpg', 'JPG', 'nhẹ hơn'], ['pdf', 'PDF', '1 trang'], ['json', tr('Lưu bản thiết kế (.json)', 'Save design file (.json)'), tr('để sao lưu', 'backup')]] as const).map(([k, n, s]) => (
                  <button key={k} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-line/50" onClick={() => exportAs(k)}><span>{n}</span><span className="text-xs text-muted">{s}</span></button>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>
      {msg && <div className="flex items-center gap-2 border-b border-line bg-surface px-3 py-1.5 text-sm"><span className="min-w-0 flex-1">{msg}</span><button className="text-muted" onClick={() => setMsg('')} aria-label="close">✕</button></div>}

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* bảng trái (máy tính) */}
        <aside className="hidden w-[300px] shrink-0 flex-col border-r border-line md:flex">
          <nav className="flex flex-wrap gap-1 border-b border-line p-2">
            {LEFT_TABS.map(([k, vi, en]) => <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-2.5 py-1.5 text-xs transition-colors ${tab === k ? 'bg-primary text-on-primary' : 'text-muted hover:bg-line/50 hover:text-ink'}`}>{tr(vi, en)}</button>)}
          </nav>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <LeftPanel tab={LEFT_TABS.some((x) => x[0] === tab) ? (tab as LeftTab) : 'templates'} design={design} addLayers={addLayers} applyTemplate={applyTemplate} setBg={setBg} addFiles={addFiles} addImageKey={addImageKey} addLogo={addLogo} addAiImage={addAiImage} applyBrandFonts={applyBrandFonts} onAi={onAi} brand={brand} setBrand={setBrand} />
          </div>
        </aside>

        {/* vùng thiết kế */}
        <main
          ref={box}
          className="relative min-h-0 flex-1 overflow-auto bg-[rgb(var(--line)/0.35)]"
          onWheel={(e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); setZoomSet(Math.min(4, Math.max(0.05, zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)))); } }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); addFiles([...e.dataTransfer.files]); }}
        >
          <div className="flex min-h-full min-w-full p-6"><div className="m-auto">
            <Stage design={design} imgs={imgs} sel={sel} setSel={setSel} zoom={zoom} begin={begin} live={live} end={end} commit={commit} editing={editing} setEditing={setEditing} />
          </div></div>
        </main>

        {/* bảng phải: thuộc tính (máy tính) */}
        <aside className="hidden w-[290px] shrink-0 overflow-y-auto border-l border-line md:block">
          <Props design={design} sel={sel.filter((i) => design.layers.some((l) => l.id === i))} palette={palette} commit={commit} onDuplicate={duplicate} onDelete={del} onReplaceImage={(lid) => { replaceId.current = lid; picker.current?.click(); }} />
        </aside>

        {/* điện thoại: thanh tab + bảng dưới */}
        <div className="flex max-h-[46vh] flex-col border-t border-line md:hidden">
          <nav className="no-scrollbar flex gap-1 overflow-x-auto p-1.5">
            {[...LEFT_TABS.map(([k, vi, en]) => [k, vi, en] as [string, string, string]), ['props', 'Thuộc tính', 'Properties'] as [string, string, string]].map(([k, vi, en]) => <button key={k} onClick={() => setTab(k as LeftTab | 'props')} className={`shrink-0 rounded-lg px-3 py-1.5 text-xs ${tab === k ? 'bg-primary text-on-primary' : 'text-muted'}`}>{tr(vi, en)}</button>)}
          </nav>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {showProps ? <Props design={design} sel={sel.filter((i) => design.layers.some((l) => l.id === i))} palette={palette} commit={commit} onDuplicate={duplicate} onDelete={del} onReplaceImage={(lid) => { replaceId.current = lid; picker.current?.click(); }} /> : <LeftPanel tab={tab as LeftTab} design={design} addLayers={addLayers} applyTemplate={applyTemplate} setBg={setBg} addFiles={addFiles} addImageKey={addImageKey} addLogo={addLogo} addAiImage={addAiImage} applyBrandFonts={applyBrandFonts} onAi={onAi} brand={brand} setBrand={setBrand} />}
          </div>
        </div>
      </div>
      <input ref={picker} type="file" accept="image/*" className="hidden" onChange={(e) => { replaceImage(e.target.files?.[0]); e.target.value = ''; }} />
    </div>
  );
}

