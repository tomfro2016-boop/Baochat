'use client';

import { useEffect, useRef, useState } from 'react';
import { Copy, Download, Mic, Square, Trash2, Undo2, Volume2 } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';

const kb = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(2)} MB` : `${Math.round(n / 1024)} KB`);

function Reader() {
  const { tr, lang } = useApp();
  const [t, setT] = useState('');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [vi, setVi] = useState(0);
  const [rate, setRate] = useState(1);
  const [pitch, setPitch] = useState(1);
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const f = () => {
      const all = window.speechSynthesis.getVoices();
      const pre = lang === 'en' ? 'en' : 'vi';
      setVoices([...all.filter((v) => v.lang.toLowerCase().startsWith(pre)), ...all.filter((v) => !v.lang.toLowerCase().startsWith(pre))]);
    };
    f();
    window.speechSynthesis.addEventListener('voiceschanged', f);
    return () => { window.speechSynthesis.removeEventListener('voiceschanged', f); window.speechSynthesis.cancel(); };
  }, [lang]);
  const go = () => {
    if (!t.trim() || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const chunks = t.match(/[^.!?;\n]+[.!?;]?/g)?.map((x) => x.trim()).filter(Boolean) ?? [t];
    setSpeaking(true);
    chunks.forEach((c, i) => {
      const u = new SpeechSynthesisUtterance(c);
      const v = voices[vi];
      if (v) { u.voice = v; u.lang = v.lang; }
      u.rate = rate; u.pitch = pitch;
      if (i === chunks.length - 1) u.onend = () => setSpeaking(false);
      u.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(u);
    });
  };
  return (
    <Section title={tr('Đọc văn bản thành tiếng', 'Text to speech')} hint={tr('Dùng giọng có sẵn trên máy bạn, miễn phí. Máy chưa có giọng tiếng Việt thì dùng Microsoft Edge sẽ có giọng tốt hơn.', 'Uses your device voices, free.')}>
      <textarea className="input min-h-[100px] resize-y text-sm" value={t} onChange={(e) => setT(e.target.value)} placeholder={tr('Dán hoặc gõ văn bản cần đọc…', 'Paste text to read…')} />
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <select className="input" value={vi} onChange={(e) => setVi(Number(e.target.value))}>{voices.length === 0 && <option>{tr('Không có giọng', 'No voices')}</option>}{voices.map((v, i) => <option key={v.name + i} value={i}>{v.name} ({v.lang})</option>)}</select>
        <label className="flex items-center gap-2 text-xs text-muted">{tr('Tốc độ', 'Rate')} <input type="range" min={0.5} max={2} step={0.1} value={rate} onChange={(e) => setRate(Number(e.target.value))} className="flex-1 accent-[rgb(var(--primary))]" /></label>
        <label className="flex items-center gap-2 text-xs text-muted">{tr('Cao độ', 'Pitch')} <input type="range" min={0.5} max={1.5} step={0.1} value={pitch} onChange={(e) => setPitch(Number(e.target.value))} className="flex-1 accent-[rgb(var(--primary))]" /></label>
      </div>
      <div className="mt-3 flex gap-2"><button className="btn-primary !h-9" onClick={go} disabled={speaking}><Volume2 size={15} /> {tr('Đọc', 'Speak')}</button><button className="btn-ghost !h-9" onClick={() => { window.speechSynthesis.cancel(); setSpeaking(false); }}><Square size={14} /> {tr('Dừng', 'Stop')}</button></div>
    </Section>
  );
}

function Dictation() {
  const { tr } = useApp();
  const [t, setT] = useState('');
  const [on, setOn] = useState(false);
  const [vl, setVl] = useState('vi-VN');
  const rec = useRef<any>(null);
  useEffect(() => () => rec.current?.stop?.(), []);
  const toggle = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { alert(tr('Trình duyệt này chưa hỗ trợ nhận giọng nói. Hãy dùng Chrome, Edge hoặc Safari.', 'Speech recognition is not supported here. Use Chrome, Edge or Safari.')); return; }
    if (on) { rec.current?.stop(); return; }
    const r = new SR();
    r.lang = vl; r.continuous = true; r.interimResults = false;
    r.onresult = (e: any) => { let x = ''; for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) x += e.results[i][0].transcript; if (x) setT((c) => (c ? c.replace(/\s*$/, ' ') : '') + x.trim()); };
    r.onend = () => setOn(false);
    r.onerror = () => setOn(false);
    rec.current = r; setOn(true); r.start();
  };
  return (
    <Section title={tr('Chép lời nói thành chữ', 'Dictation')} hint={tr('Trình duyệt xử lý giọng nói và cần có mạng.', 'Your browser does the recognition and needs a network.')}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button className={`btn-primary !h-10 ${on ? '!bg-danger' : ''}`} onClick={toggle}>{on ? <><Square size={14} /> {tr('Dừng', 'Stop')}</> : <><Mic size={15} /> {tr('Bắt đầu nói', 'Start')}</>}</button>
        <div className="seg"><button aria-pressed={vl === 'vi-VN'} onClick={() => setVl('vi-VN')} disabled={on}>VI</button><button aria-pressed={vl === 'en-US'} onClick={() => setVl('en-US')} disabled={on}>EN</button></div>
        {on && <span className="flex items-center gap-1.5 text-xs text-danger"><span className="h-2 w-2 animate-pulse rounded-full bg-danger" /> {tr('Đang nghe', 'Listening')}</span>}
      </div>
      <textarea className="input min-h-[140px] resize-y text-sm" value={t} onChange={(e) => setT(e.target.value)} />
      <div className="mt-2 flex gap-2"><button className="btn-ghost !h-8 !text-xs" onClick={() => navigator.clipboard?.writeText(t)}><Copy size={13} /> {tr('Chép', 'Copy')}</button><button className="btn-ghost !h-8 !text-xs" onClick={() => setT('')}>{tr('Xóa', 'Clear')}</button></div>
    </Section>
  );
}

function Recorder() {
  const { tr } = useApp();
  const [on, setOn] = useState(false);
  const [url, setUrl] = useState('');
  const [sec, setSec] = useState(0);
  const [err, setErr] = useState('');
  const mr = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => setSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [on]);
  useEffect(() => () => { mr.current?.stream.getTracks().forEach((t) => t.stop()); }, []);
  const start = async () => {
    setErr('');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(s);
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = () => { s.getTracks().forEach((t) => t.stop()); const b = new Blob(chunks.current, { type: r.mimeType || 'audio/webm' }); setUrl((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(b); }); };
      mr.current = r; setSec(0); setUrl(''); r.start(); setOn(true);
    } catch {
      setErr(tr('Không mở được micro. Hãy cho phép quyền micro cho trang này.', 'Cannot open the microphone. Allow microphone access.'));
    }
  };
  const stop = () => { mr.current?.stop(); setOn(false); };
  return (
    <Section title={tr('Ghi âm', 'Voice recorder')} hint={tr('Bản ghi chỉ nằm trong trình duyệt của bạn cho đến khi bạn tải về; không gửi đi đâu.', 'Recordings stay in your browser until you download them; nothing is uploaded.')}>
      <div className="flex items-center gap-3">
        <button className={`btn-primary !h-11 ${on ? '!bg-danger' : ''}`} onClick={on ? stop : start}>{on ? <><Square size={14} /> {tr('Dừng', 'Stop')}</> : <><Mic size={16} /> {tr('Ghi âm', 'Record')}</>}</button>
        <span className="font-mono text-xl tabular-nums">{String(Math.floor(sec / 60)).padStart(2, '0')}:{String(sec % 60).padStart(2, '0')}</span>
        {on && <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-danger" />}
      </div>
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
      {url && <div className="mt-3 space-y-2"><audio controls src={url} className="w-full" /><a className="btn-ghost !h-9 inline-flex" href={url} download={`ghi-am-${Date.now()}.webm`}><Download size={14} /> {tr('Tải về', 'Download')}</a></div>}
    </Section>
  );
}

function ImageTool() {
  const { tr } = useApp();
  const [src, setSrc] = useState<HTMLImageElement | null>(null);
  const [name, setName] = useState('');
  const [orig, setOrig] = useState(0);
  const [w, setW] = useState(1280);
  const [q, setQ] = useState(0.8);
  const [fmt, setFmt] = useState<'image/jpeg' | 'image/webp' | 'image/png'>('image/jpeg');
  const [out, setOut] = useState<{ url: string; size: number; w: number; h: number } | null>(null);
  const onFile = (f?: File) => {
    if (!f || !f.type.startsWith('image/')) return;
    setName(f.name.replace(/\.[^.]+$/, '')); setOrig(f.size);
    const img = new Image();
    img.onload = () => { setSrc(img); setW(Math.min(1280, img.naturalWidth)); };
    img.src = URL.createObjectURL(f);
  };
  useEffect(() => {
    if (!src) return;
    const ratio = Math.min(1, w / src.naturalWidth);
    const cw = Math.max(1, Math.round(src.naturalWidth * ratio)), ch = Math.max(1, Math.round(src.naturalHeight * ratio));
    const c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    const g = c.getContext('2d')!;
    if (fmt === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, cw, ch); }
    g.drawImage(src, 0, 0, cw, ch);
    c.toBlob((b) => { if (!b) return; setOut((o) => { if (o) URL.revokeObjectURL(o.url); return { url: URL.createObjectURL(b), size: b.size, w: cw, h: ch }; }); }, fmt, q);
  }, [src, w, q, fmt]);
  const ext = fmt === 'image/png' ? 'png' : fmt === 'image/webp' ? 'webp' : 'jpg';
  return (
    <Section title={tr('Thu nhỏ và nén ảnh', 'Resize & compress image')} hint={tr('Xử lý ngay trong trình duyệt, ảnh không bị tải lên máy chủ.', 'Done in your browser; the image is not uploaded.')}>
      <input type="file" accept="image/*" onChange={(e) => onFile(e.target.files?.[0])} className="text-sm" />
      {src && out && (
        <div className="mt-4 grid gap-4 md:grid-cols-[1fr_16rem]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={out.url} alt="" className="max-h-72 w-full rounded-xl border border-line object-contain" />
          <div className="space-y-3 text-sm">
            <label className="block"><span className="label">{tr('Chiều rộng tối đa', 'Max width')}: {w}px</span><input type="range" min={100} max={src.naturalWidth} value={w} onChange={(e) => setW(Number(e.target.value))} className="w-full accent-[rgb(var(--primary))]" /></label>
            <label className="block"><span className="label">{tr('Chất lượng', 'Quality')}: {Math.round(q * 100)}%</span><input type="range" min={0.3} max={1} step={0.05} value={q} onChange={(e) => setQ(Number(e.target.value))} disabled={fmt === 'image/png'} className="w-full accent-[rgb(var(--primary))]" /></label>
            <div className="seg">{([['image/jpeg', 'JPG'], ['image/webp', 'WebP'], ['image/png', 'PNG']] as const).map(([k, l]) => <button key={k} aria-pressed={fmt === k} onClick={() => setFmt(k)}>{l}</button>)}</div>
            <p className="font-mono text-xs text-muted">{src.naturalWidth}×{src.naturalHeight} · {kb(orig)} → {out.w}×{out.h} · {kb(out.size)} ({Math.round((out.size / orig) * 100)}%)</p>
            <a className="btn-primary !h-9 inline-flex" href={out.url} download={`${name || 'anh'}-nho.${ext}`}><Download size={14} /> {tr('Tải về', 'Download')}</a>
          </div>
        </div>
      )}
    </Section>
  );
}

function Pad() {
  const { tr } = useApp();
  const cv = useRef<HTMLCanvasElement>(null);
  const [col, setCol] = useState('#2a251f');
  const [size, setSize] = useState(4);
  const [eraser, setEraser] = useState(false);
  const stack = useRef<ImageData[]>([]);
  const drawing = useRef(false);
  const last = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const c = cv.current!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = c.parentElement!.clientWidth;
    c.width = w * dpr; c.height = 320 * dpr; c.style.width = `${w}px`; c.style.height = '320px';
    const g = c.getContext('2d')!;
    g.scale(dpr, dpr); g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, 320); g.lineCap = 'round'; g.lineJoin = 'round';
  }, []);
  const pt = (e: React.PointerEvent) => { const r = cv.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const down = (e: React.PointerEvent) => {
    const c = cv.current!; c.setPointerCapture(e.pointerId);
    stack.current.push(c.getContext('2d')!.getImageData(0, 0, c.width, c.height)); if (stack.current.length > 20) stack.current.shift();
    drawing.current = true; last.current = pt(e);
    move(e);
  };
  const move = (e: React.PointerEvent) => {
    if (!drawing.current) return;
    const g = cv.current!.getContext('2d')!; const p = pt(e);
    g.strokeStyle = eraser ? '#ffffff' : col; g.lineWidth = eraser ? size * 4 : size;
    g.beginPath(); g.moveTo(last.current.x, last.current.y); g.lineTo(p.x + 0.01, p.y + 0.01); g.stroke(); last.current = p;
  };
  const undo = () => { const s = stack.current.pop(); if (s) cv.current!.getContext('2d')!.putImageData(s, 0, 0); };
  const clear = () => { const c = cv.current!; const g = c.getContext('2d')!; stack.current.push(g.getImageData(0, 0, c.width, c.height)); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.restore(); };
  const save = () => { const a = document.createElement('a'); a.href = cv.current!.toDataURL('image/png'); a.download = 'ban-ve.png'; a.click(); };
  return (
    <Section title={tr('Bảng vẽ', 'Drawing pad')} hint={tr('Vẽ bằng chuột, bút hoặc ngón tay; cũng dùng để ký tên. Tải về dạng PNG.', 'Draw with mouse, pen or finger; also for signatures. Download as PNG.')}>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
        {['#2a251f', '#C2562E', '#3F7FA0', '#5E8F63', '#E0A030'].map((c) => <button key={c} className={`h-7 w-7 rounded-full border-2 ${col === c && !eraser ? 'border-ink' : 'border-line'}`} style={{ background: c }} onClick={() => { setCol(c); setEraser(false); }} aria-label={c} />)}
        <input type="range" min={1} max={20} value={size} onChange={(e) => setSize(Number(e.target.value))} className="w-24 accent-[rgb(var(--primary))]" aria-label="size" />
        <button className={`chip ${eraser ? '!border-primary !text-ink' : ''}`} onClick={() => setEraser(!eraser)}>{tr('Tẩy', 'Eraser')}</button>
        <button className="icon-btn border border-line" onClick={undo} aria-label="undo"><Undo2 size={14} /></button>
        <button className="icon-btn border border-line hover:!text-danger" onClick={clear} aria-label="clear"><Trash2 size={14} /></button>
        <button className="btn-primary !h-8 !text-xs ml-auto" onClick={save}><Download size={13} /> PNG</button>
      </div>
      <div className="overflow-hidden rounded-xl border border-line"><canvas ref={cv} className="block touch-none" onPointerDown={down} onPointerMove={move} onPointerUp={() => (drawing.current = false)} onPointerCancel={() => (drawing.current = false)} /></div>
    </Section>
  );
}

export default function MediaTools() {
  return (
    <>
      <Reader />
      <Dictation />
      <Recorder />
      <ImageTool />
      <Pad />
    </>
  );
}
