'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, Code2, Copy, Download, ExternalLink, Eye, History, Maximize2, Monitor, RotateCw, Save, Smartphone, Sparkles, Tablet, X } from 'lucide-react';
import { ARTIFACT_EVENT, download, getArtifact, openInTab, saveArtifact, toDoc, withProbe } from '@/lib/client/artifacts';
import { aiArtifact } from '@/lib/client/artifactai';

type Det = { id?: string; title: string; lang: 'html' | 'svg'; code: string };
type Msg = { k: 'err' | 'log'; m: string };

// Khung xem Artifact: chạy trong iframe cách ly, xem/sửa mã, lịch sử phiên bản, nhờ AI sửa, bảng lỗi/nhật ký.
export default function ArtifactPanel() {
  const [a, setA] = useState<Det | null>(null);
  const [tab, setTab] = useState<'view' | 'code'>('view');
  const [w, setW] = useState<'full' | 'tab' | 'mob'>('full');
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [msg, setMsg] = useState('');
  const [run, setRun] = useState(0);
  const [logs, setLogs] = useState<Msg[]>([]);
  const [con, setCon] = useState(false);
  const [ai, setAi] = useState(false);
  const [ask, setAsk] = useState('');
  const [busy, setBusy] = useState(false);
  const [hist, setHist] = useState(false);
  const [fs, setFs] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const h = (e: Event) => {
      const d = (e as CustomEvent<Det>).detail;
      setA(d); setCode(d.code); setTitle(d.title); setTab('view'); setW('full'); setMsg(''); setLogs([]); setCon(false); setAi(false); setHist(false); setFs(false); setRun((n) => n + 1);
    };
    window.addEventListener(ARTIFACT_EVENT, h);
    return () => window.removeEventListener(ARTIFACT_EVENT, h);
  }, []);
  useEffect(() => {
    if (!a) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (fs) setFs(false); else setA(null); } };
    const m = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      const d = e.data as { bcArt?: string; m?: string };
      if (d && (d.bcArt === 'err' || d.bcArt === 'log')) setLogs((l) => [...l.slice(-80), { k: d.bcArt as 'err' | 'log', m: d.m || '' }]);
    };
    window.addEventListener('keydown', k);
    window.addEventListener('message', m);
    return () => { window.removeEventListener('keydown', k); window.removeEventListener('message', m); };
  }, [a, fs]);
  if (!a) return null;

  const flash = (t: string) => { setMsg(t); setTimeout(() => setMsg(''), 2200); };
  const doc = toDoc(a.lang, code);
  const rerun = () => { setLogs([]); setRun((n) => n + 1); };
  const widths = { full: '100%', tab: '768px', mob: '390px' } as const;
  const errs = logs.filter((l) => l.k === 'err').length;
  const saved = a.id ? getArtifact(a.id) : null;
  const doSave = (note?: string) => { const s = saveArtifact({ id: a.id, title, lang: a.lang, code, note }); if (s) { setA({ ...a, id: s.id }); flash('Đã lưu vào Artifact của tôi'); } else flash('Không lưu được (bộ nhớ đầy)'); };
  const doAi = async () => {
    if (!ask.trim() || busy) return;
    setBusy(true);
    try {
      const r = await aiArtifact(ask, a.lang === 'html' ? { title, code } : undefined);
      if (a.id) saveArtifact({ id: a.id, title, lang: a.lang, code, note: 'Trước khi nhờ AI sửa' });
      setCode(r.code); setAsk(''); setTab('view'); rerun(); flash('AI đã cập nhật. Bấm Lưu để giữ bản mới.');
    } catch (e) { flash(e instanceof Error ? e.message : 'Lỗi'); }
    setBusy(false);
  };
  const box = fs ? 'fixed inset-0 z-[90] flex flex-col bg-white' : 'min-h-0 flex-1 overflow-auto p-2 sm:p-4';

  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-bg/95 backdrop-blur-sm" role="dialog" aria-label="Artifact">
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface px-3 py-2">
        <input value={title} onChange={(e) => setTitle(e.target.value)} className="input !w-auto min-w-0 flex-1 !py-1.5 text-sm font-medium" aria-label="Tên" />
        <div className="flex rounded-lg border border-line p-0.5">
          <button onClick={() => setTab('view')} className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs ${tab === 'view' ? 'bg-primary text-on-primary' : 'text-muted'}`}><Eye size={13} /> Xem</button>
          <button onClick={() => setTab('code')} className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs ${tab === 'code' ? 'bg-primary text-on-primary' : 'text-muted'}`}><Code2 size={13} /> Mã</button>
        </div>
        {tab === 'view' && (
          <div className="hidden gap-0.5 sm:flex">
            {([['full', Monitor], ['tab', Tablet], ['mob', Smartphone]] as const).map(([k, I]) => (
              <button key={k} onClick={() => setW(k)} className={`icon-btn !h-8 !w-8 ${w === k ? 'text-primary' : ''}`} aria-label={k}><I size={15} /></button>
            ))}
          </div>
        )}
        <button className="icon-btn !h-8 !w-8" title="Chạy lại" onClick={rerun}><RotateCw size={15} /></button>
        <button className="icon-btn !h-8 !w-8" title="Toàn màn hình" onClick={() => { setTab('view'); setFs(true); }}><Maximize2 size={15} /></button>
        <button className="icon-btn !h-8 !w-8" title="Mở ở thẻ mới" onClick={() => openInTab(doc)}><ExternalLink size={15} /></button>
        <button className={`icon-btn !h-8 !w-8 ${ai ? 'text-primary' : ''}`} title="Nhờ AI sửa" onClick={() => setAi((v) => !v)}><Sparkles size={15} /></button>
        {saved?.vers && saved.vers.length > 0 && <button className={`icon-btn !h-8 !w-8 ${hist ? 'text-primary' : ''}`} title="Phiên bản cũ" onClick={() => setHist((v) => !v)}><History size={15} /></button>}
        <button className="icon-btn !h-8 !w-8" title="Sao chép mã" onClick={async () => { await navigator.clipboard.writeText(code); flash('Đã sao chép'); }}><Copy size={15} /></button>
        <button className="icon-btn !h-8 !w-8" title="Tải về" onClick={() => download(`${title || 'artifact'}.${a.lang === 'svg' ? 'svg' : 'html'}`, a.lang === 'svg' ? code : doc, a.lang === 'svg' ? 'image/svg+xml' : 'text/html;charset=utf-8')}><Download size={15} /></button>
        <button className="btn btn-primary !py-1.5 text-xs" onClick={() => doSave()}>{msg === 'Đã lưu vào Artifact của tôi' ? <Check size={14} /> : <Save size={14} />} Lưu</button>
        <button className="icon-btn !h-8 !w-8" onClick={() => setA(null)} aria-label="Đóng"><X size={16} /></button>
      </div>
      {ai && (
        <div className="flex items-center gap-2 border-b border-line bg-surface px-3 py-2">
          <Sparkles size={14} className="shrink-0 text-primary" />
          <input className="input !py-1.5 text-sm" placeholder={a.lang === 'svg' ? 'SVG chưa hỗ trợ nhờ AI sửa, hãy sửa tay ở tab Mã' : 'Ví dụ: đổi sang tông tối, thêm nút đặt lại, phóng to chữ…'} value={ask} disabled={a.lang !== 'html'} onChange={(e) => setAsk(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void doAi(); }} />
          <button className="btn btn-primary !py-1.5 text-xs" disabled={busy || a.lang !== 'html'} onClick={() => void doAi()}>{busy ? 'Đang sửa…' : 'Sửa'}</button>
        </div>
      )}
      {hist && saved?.vers && (
        <div className="flex flex-wrap gap-2 border-b border-line bg-surface px-3 py-2 text-xs">
          <span className="text-muted">Phiên bản cũ:</span>
          {saved.vers.map((v, i) => <button key={i} className="rounded-full border border-line px-2.5 py-1 hover:bg-surface2" onClick={() => { setCode(v.code); rerun(); flash('Đã nạp bản cũ. Bấm Lưu để giữ lại.'); }}>{new Date(v.at).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}{v.note ? ` · ${v.note}` : ''}</button>)}
        </div>
      )}
      {msg && <p className="bg-primary/10 px-3 py-1 text-center text-xs text-primary">{msg}</p>}
      <div className={box}>
        {fs && <button className="absolute right-3 top-3 z-10 rounded-full bg-black/60 p-2 text-white" onClick={() => setFs(false)} aria-label="Thoát toàn màn hình"><X size={16} /></button>}
        {tab === 'view' ? (
          <div className={fs ? 'h-full w-full' : 'mx-auto h-full overflow-hidden rounded-xl border border-line bg-white shadow-sm'} style={fs ? undefined : { maxWidth: widths[w] }}>
            <iframe ref={frame} key={run} title="artifact" sandbox="allow-scripts allow-forms allow-modals" srcDoc={a.lang === 'html' ? withProbe(doc) : doc} className="h-full min-h-[60vh] w-full bg-white" />
          </div>
        ) : (
          <textarea value={code} onChange={(e) => setCode(e.target.value)} spellCheck={false} className="input h-full min-h-[60vh] w-full resize-none font-mono text-xs leading-5" />
        )}
      </div>
      {tab === 'view' && a.lang === 'html' && (
        <div className="border-t border-line bg-surface text-xs">
          <button className="flex w-full items-center gap-2 px-3 py-1.5 text-left" onClick={() => setCon((v) => !v)}>
            {errs > 0 ? <AlertTriangle size={13} className="text-red-500" /> : <Check size={13} className="text-green-600" />}
            <span>{errs > 0 ? `${errs} lỗi trong trang` : 'Không có lỗi'}{logs.length - errs > 0 ? ` · ${logs.length - errs} nhật ký` : ''}</span>
            <span className="ml-auto text-muted">{con ? 'Ẩn' : 'Xem'} bảng điều khiển</span>
          </button>
          {con && <div className="max-h-36 overflow-y-auto border-t border-line px-3 py-2 font-mono">{logs.length === 0 ? <span className="text-muted">Trống</span> : logs.map((l, i) => <div key={i} className={l.k === 'err' ? 'text-red-500' : 'text-muted'}>{l.k === 'err' ? '✖ ' : '› '}{l.m}</div>)}</div>}
        </div>
      )}
      <p className="border-t border-line bg-surface px-3 py-1 text-[11px] text-muted">Chạy trong khung cách ly, không đọc được dữ liệu Baochat của bạn. Lưu giữ tối đa 8 phiên bản cũ cho mỗi artifact.</p>
    </div>
  );
}
