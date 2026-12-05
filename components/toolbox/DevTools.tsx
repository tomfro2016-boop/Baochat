'use client';

import { useMemo, useState } from 'react';
import { Copy } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';

const copy = (t: string) => navigator.clipboard?.writeText(t).catch(() => {});
const enc = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const dec = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.trim()), (c) => c.charCodeAt(0)));

function Convert() {
  const { tr } = useApp();
  const [mode, setMode] = useState<'json' | 'b64' | 'url' | 'sha'>('json');
  const [inp, setInp] = useState('');
  const [sha, setSha] = useState('');
  const out = useMemo(() => {
    try {
      if (mode === 'json') return { v: JSON.stringify(JSON.parse(inp), null, 2), e: '' };
      if (mode === 'b64') return { v: '', e: '' };
      return { v: '', e: '' };
    } catch (e: any) {
      return { v: '', e: String(e.message || e) };
    }
  }, [inp, mode]);
  const run = (kind: string) => {
    try {
      if (kind === 'enc') setSha(enc(inp));
      if (kind === 'dec') setSha(dec(inp));
      if (kind === 'uenc') setSha(encodeURIComponent(inp));
      if (kind === 'udec') setSha(decodeURIComponent(inp));
      if (kind === 'min') setSha(JSON.stringify(JSON.parse(inp)));
    } catch (e: any) {
      setSha(`⚠ ${e.message || 'Lỗi'}`);
    }
  };
  const hash = async () => {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(inp));
    setSha([...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''));
  };
  const shown = mode === 'json' ? out.v || (out.e && inp ? `⚠ ${out.e}` : '') : sha;
  return (
    <Section title={tr('JSON · Base64 · URL · SHA-256', 'JSON · Base64 · URL · SHA-256')} hint={tr('Xử lý hoàn toàn trên máy bạn.', 'Processed entirely on your device.')}>
      <div className="seg mb-3 flex-wrap">
        {([['json', 'JSON'], ['b64', 'Base64'], ['url', 'URL'], ['sha', 'SHA-256']] as const).map(([k, l]) => <button key={k} aria-pressed={mode === k} onClick={() => { setMode(k); setSha(''); }}>{l}</button>)}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <textarea className="input min-h-[180px] resize-y font-mono text-xs" value={inp} onChange={(e) => setInp(e.target.value)} placeholder={tr('Dán nội dung vào đây', 'Paste here')} />
        <div className="relative">
          <pre className="input min-h-[180px] overflow-auto whitespace-pre-wrap break-all font-mono text-xs">{shown}</pre>
          {shown && <button className="icon-btn absolute right-2 top-2" aria-label="copy" onClick={() => copy(shown)}><Copy size={13} /></button>}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        {mode === 'json' && <span className="text-muted">{tr('Tự định dạng đẹp khi JSON hợp lệ.', 'Pretty-prints when valid.')}</span>}
        {mode === 'json' && <button className="btn-ghost !h-8" onClick={() => run('min')}>{tr('Nén gọn', 'Minify')}</button>}
        {mode === 'b64' && <><button className="btn-primary !h-8" onClick={() => run('enc')}>{tr('Mã hóa', 'Encode')}</button><button className="btn-ghost !h-8" onClick={() => run('dec')}>{tr('Giải mã', 'Decode')}</button></>}
        {mode === 'url' && <><button className="btn-primary !h-8" onClick={() => run('uenc')}>{tr('Mã hóa', 'Encode')}</button><button className="btn-ghost !h-8" onClick={() => run('udec')}>{tr('Giải mã', 'Decode')}</button></>}
        {mode === 'sha' && <button className="btn-primary !h-8" onClick={hash}>{tr('Tạo mã băm', 'Hash')}</button>}
      </div>
    </Section>
  );
}

function Regex() {
  const { tr } = useApp();
  const [pat, setPat] = useState('\\b\\w+@\\w+\\.\\w+\\b');
  const [flags, setFlags] = useState('g');
  const [text, setText] = useState('Liên hệ: an@mail.com hoặc binh@site.vn');
  const res = useMemo(() => {
    try {
      const re = new RegExp(pat, flags.includes('g') ? flags : flags + 'g');
      const m = [...text.matchAll(re)].slice(0, 200);
      return { m, e: '' };
    } catch (e: any) {
      return { m: [] as RegExpMatchArray[], e: String(e.message) };
    }
  }, [pat, flags, text]);
  const parts = useMemo(() => {
    const out: { t: string; hit: boolean }[] = [];
    let i = 0;
    for (const m of res.m) {
      const s = m.index ?? 0;
      if (!m[0]) continue;
      if (s > i) out.push({ t: text.slice(i, s), hit: false });
      out.push({ t: m[0], hit: true });
      i = s + m[0].length;
    }
    out.push({ t: text.slice(i), hit: false });
    return out;
  }, [res, text]);
  return (
    <Section title={tr('Thử biểu thức chính quy', 'Regex tester')}>
      <div className="mb-2 flex gap-2">
        <input className="input flex-1 font-mono text-sm" value={pat} onChange={(e) => setPat(e.target.value)} aria-invalid={!!res.e} />
        <input className="input !w-20 text-center font-mono text-sm" value={flags} onChange={(e) => setFlags(e.target.value.replace(/[^gimsuy]/g, ''))} aria-label="flags" />
      </div>
      {res.e && <p className="mb-2 text-xs text-danger">{res.e}</p>}
      <textarea className="input mb-2 min-h-[80px] resize-y text-sm" value={text} onChange={(e) => setText(e.target.value)} />
      <p className="whitespace-pre-wrap rounded-xl border border-line bg-surface2 p-3 text-sm">{parts.map((p, i) => p.hit ? <mark key={i} className="rounded bg-primary/25 px-0.5 text-ink">{p.t}</mark> : <span key={i}>{p.t}</span>)}</p>
      <p className="mt-2 text-xs text-muted">{res.m.length} {tr('kết quả khớp', 'matches')}</p>
    </Section>
  );
}

function Diff() {
  const { tr } = useApp();
  const [a, setA] = useState('Hôm nay trời đẹp\nTôi đi học\nVề nhà ăn cơm');
  const [b, setB] = useState('Hôm nay trời mưa\nTôi đi học\nVề nhà ăn cơm\nRồi đi ngủ');
  const rows = useMemo(() => {
    const x = a.split('\n').slice(0, 400), y = b.split('\n').slice(0, 400);
    const L: number[][] = Array.from({ length: x.length + 1 }, () => new Array(y.length + 1).fill(0));
    for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const out: { k: ' ' | '-' | '+'; t: string }[] = [];
    let i = 0, j = 0;
    while (i < x.length && j < y.length) {
      if (x[i] === y[j]) { out.push({ k: ' ', t: x[i] }); i++; j++; }
      else if (L[i + 1][j] >= L[i][j + 1]) out.push({ k: '-', t: x[i++] });
      else out.push({ k: '+', t: y[j++] });
    }
    while (i < x.length) out.push({ k: '-', t: x[i++] });
    while (j < y.length) out.push({ k: '+', t: y[j++] });
    return out;
  }, [a, b]);
  return (
    <Section title={tr('So sánh hai văn bản', 'Text diff')} hint={tr('So từng dòng (tối đa 400 dòng mỗi bên).', 'Line by line (max 400 lines per side).')}>
      <div className="grid gap-3 md:grid-cols-2">
        <textarea className="input min-h-[110px] resize-y font-mono text-xs" value={a} onChange={(e) => setA(e.target.value)} />
        <textarea className="input min-h-[110px] resize-y font-mono text-xs" value={b} onChange={(e) => setB(e.target.value)} />
      </div>
      <div className="mt-3 overflow-hidden rounded-xl border border-line font-mono text-xs">
        {rows.map((r, i) => (
          <div key={i} className={`flex gap-2 px-3 py-0.5 ${r.k === '+' ? 'bg-ok/15' : r.k === '-' ? 'bg-danger/15' : ''}`}>
            <span className="w-3 text-muted">{r.k}</span><span className="whitespace-pre-wrap break-all">{r.t || ' '}</span>
          </div>
        ))}
      </div>
    </Section>
  );
}

export default function DevTools() {
  return (
    <>
      <Convert />
      <Regex />
      <Diff />
    </>
  );
}
