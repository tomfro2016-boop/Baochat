'use client';

import { useMemo, useState } from 'react';
import { Copy } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { Row, fmt } from './kit';

const copy = (t: string) => navigator.clipboard?.writeText(t).catch(() => {});

function Lines() {
  const { tr } = useApp();
  const [t, setT] = useState('cam\nbưởi\nxoài\ncam\n\nổi\nbưởi');
  const [out, setOut] = useState('');
  const L = () => t.split('\n');
  const ops: [string, () => string][] = [
    [tr('Sắp xếp A→Z', 'Sort A→Z'), () => L().sort((a, b) => a.localeCompare(b, 'vi')).join('\n')],
    [tr('Sắp xếp Z→A', 'Sort Z→A'), () => L().sort((a, b) => b.localeCompare(a, 'vi')).join('\n')],
    [tr('Bỏ dòng trùng', 'Remove duplicates'), () => [...new Set(L())].join('\n')],
    [tr('Bỏ dòng trống', 'Remove empty lines'), () => L().filter((x) => x.trim()).join('\n')],
    [tr('Cắt khoảng trắng', 'Trim spaces'), () => L().map((x) => x.trim().replace(/\s+/g, ' ')).join('\n')],
    [tr('Đánh số dòng', 'Number lines'), () => L().map((x, i) => `${i + 1}. ${x}`).join('\n')],
    [tr('Đảo thứ tự', 'Reverse order'), () => L().reverse().join('\n')],
    [tr('Trộn ngẫu nhiên', 'Shuffle'), () => { const a = L(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.join('\n'); }],
    [tr('Nối thành một dòng', 'Join with commas'), () => L().filter((x) => x.trim()).join(', ')],
  ];
  return (
    <Section title={tr('Xử lý danh sách theo dòng', 'Line tools')}>
      <textarea className="input min-h-[110px] resize-y text-sm" value={t} onChange={(e) => setT(e.target.value)} />
      <div className="my-3 flex flex-wrap gap-1.5">{ops.map(([n, f]) => <button key={n} className="chip hover:text-ink" onClick={() => setOut(f())}>{n}</button>)}</div>
      {out && <div className="relative"><pre className="whitespace-pre-wrap rounded-xl border border-line bg-surface2 p-3 text-sm">{out}</pre><button className="icon-btn absolute right-2 top-2" onClick={() => copy(out)} aria-label="copy"><Copy size={13} /></button><button className="btn-ghost mt-2 !h-8 !text-xs" onClick={() => { setT(out); setOut(''); }}>{tr('Dùng kết quả làm đầu vào', 'Use as input')}</button></div>}
    </Section>
  );
}

function Freq() {
  const { tr } = useApp();
  const [t, setT] = useState('');
  const st = useMemo(() => {
    const words = t.toLocaleLowerCase('vi').match(/[\p{L}\p{N}]+/gu) ?? [];
    const m = new Map<string, number>();
    words.forEach((w) => w.length > 1 && m.set(w, (m.get(w) ?? 0) + 1));
    const top = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
    const sentences = (t.match(/[^.!?\n]+[.!?]?/g) ?? []).filter((x) => x.trim()).length;
    return { words: words.length, chars: [...t].length, noSpace: [...t.replace(/\s/g, '')].length, sentences, top, mins: words.length / 200 };
  }, [t]);
  const max = st.top[0]?.[1] ?? 1;
  return (
    <Section title={tr('Phân tích văn bản', 'Text analysis')} hint={tr('Đếm từ, ước tính thời gian đọc (200 từ/phút) và từ lặp nhiều nhất.', 'Word count, reading time (200 wpm) and most repeated words.')}>
      <textarea className="input min-h-[120px] resize-y text-sm" value={t} onChange={(e) => setT(e.target.value)} placeholder={tr('Dán văn bản vào đây…', 'Paste text…')} />
      <div className="mt-3 grid gap-x-6 sm:grid-cols-2"><div><Row label={tr('Số từ', 'Words')} value={fmt(st.words)} /><Row label={tr('Số ký tự', 'Characters')} value={fmt(st.chars)} /><Row label={tr('Không tính khoảng trắng', 'Without spaces')} value={fmt(st.noSpace)} /><Row label={tr('Số câu', 'Sentences')} value={fmt(st.sentences)} /><Row label={tr('Thời gian đọc', 'Reading time')} value={st.words ? `${st.mins < 1 ? '<1' : Math.round(st.mins)} ${tr('phút', 'min')}` : '—'} /></div>
        <ul className="mt-2 space-y-1 text-sm sm:mt-0">{st.top.map(([w, c]) => <li key={w} className="flex items-center gap-2"><span className="w-20 truncate">{w}</span><div className="h-2 flex-1 overflow-hidden rounded-full bg-line"><div className="h-full origin-left bg-primary/70" style={{ transform: `scaleX(${c / max})` }} /></div><span className="w-6 text-right font-mono text-xs text-muted">{c}</span></li>)}</ul></div>
    </Section>
  );
}

function Replace() {
  const { tr } = useApp();
  const [t, setT] = useState('Hôm nay trời đẹp. Hôm nay tôi vui.');
  const [a, setA] = useState('Hôm nay');
  const [b, setB] = useState('Ngày mai');
  const [cs, setCs] = useState(false);
  const [rx, setRx] = useState(false);
  let out = t, n = 0, err = '';
  try {
    if (a) { const re = new RegExp(rx ? a : a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), cs ? 'g' : 'gi'); out = t.replace(re, () => { n++; return b; }); }
  } catch (e: any) { err = String(e.message); }
  return (
    <Section title={tr('Tìm và thay thế hàng loạt', 'Find & replace')}>
      <textarea className="input min-h-[80px] resize-y text-sm" value={t} onChange={(e) => setT(e.target.value)} />
      <div className="mt-2 grid gap-2 sm:grid-cols-2"><input className="input" value={a} onChange={(e) => setA(e.target.value)} placeholder={tr('Tìm', 'Find')} /><input className="input" value={b} onChange={(e) => setB(e.target.value)} placeholder={tr('Thay bằng', 'Replace with')} /></div>
      <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-muted"><label className="flex items-center gap-1.5"><input type="checkbox" checked={cs} onChange={(e) => setCs(e.target.checked)} /> {tr('Phân biệt hoa thường', 'Match case')}</label><label className="flex items-center gap-1.5"><input type="checkbox" checked={rx} onChange={(e) => setRx(e.target.checked)} /> Regex</label><span>{n} {tr('chỗ được thay', 'replaced')}</span></div>
      {err ? <p className="mt-2 text-xs text-danger">{err}</p> : <div className="relative mt-3"><p className="whitespace-pre-wrap rounded-xl border border-line bg-surface2 p-3 text-sm">{out}</p><button className="icon-btn absolute right-2 top-2" onClick={() => copy(out)} aria-label="copy"><Copy size={13} /></button></div>}
    </Section>
  );
}

function Strength() {
  const { tr } = useApp();
  const [p, setP] = useState('');
  const [show, setShow] = useState(false);
  let pool = 0;
  if (/[a-z]/.test(p)) pool += 26;
  if (/[A-Z]/.test(p)) pool += 26;
  if (/\d/.test(p)) pool += 10;
  if (/[^A-Za-z0-9]/.test(p)) pool += 32;
  const common = /^(123456|password|matkhau|qwerty|111111|abc123|12345678|iloveyou)/i.test(p) || /(.)\1{3,}/.test(p);
  const bits = p ? Math.log2(Math.max(pool, 1)) * p.length * (common ? 0.3 : 1) : 0;
  const lvl = bits < 28 ? 0 : bits < 45 ? 1 : bits < 60 ? 2 : bits < 80 ? 3 : 4;
  const names = [tr('Rất yếu', 'Very weak'), tr('Yếu', 'Weak'), tr('Trung bình', 'Fair'), tr('Khá mạnh', 'Good'), tr('Mạnh', 'Strong')];
  const cols = ['#C2402E', '#D9772F', '#D9A20A', '#7FA650', '#3F8F5E'];
  return (
    <Section title={tr('Kiểm tra độ mạnh mật khẩu', 'Password strength')} hint={tr('Ước tính độ phức tạp ngay trên máy bạn, mật khẩu không được gửi đi đâu. Đây chỉ là ước lượng thô, đừng nhập mật khẩu thật đang dùng nếu bạn không yên tâm.', 'A rough local estimate; nothing is sent. Avoid typing a password you currently use if unsure.')}>
      <div className="flex gap-2"><input className="input font-mono" type={show ? 'text' : 'password'} value={p} onChange={(e) => setP(e.target.value)} autoComplete="off" /><button className="btn-ghost" onClick={() => setShow(!show)}>{show ? tr('Ẩn', 'Hide') : tr('Hiện', 'Show')}</button></div>
      {p && <><div className="mt-3 flex gap-1">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-2 flex-1 rounded-full" style={{ background: i <= lvl ? cols[lvl] : 'rgb(var(--line))' }} />)}</div><p className="mt-2 text-sm">{names[lvl]} · <span className="text-muted">~{Math.round(bits)} bit · {p.length} {tr('ký tự', 'chars')}</span></p>{common && <p className="text-xs text-danger">{tr('Có mẫu dễ đoán (lặp ký tự hoặc mật khẩu phổ biến).', 'Predictable pattern detected.')}</p>}</>}
    </Section>
  );
}

function parseCsv(s: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cur = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"' && s[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',' || c === ';' || c === '\t') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}
function Csv() {
  const { tr } = useApp();
  const [t, setT] = useState('ten,tuoi\nAn,20\nBình,22');
  const out = useMemo(() => {
    const s = t.trim();
    if (!s) return '';
    try {
      if (s.startsWith('[')) {
        const arr = JSON.parse(s) as Record<string, unknown>[];
        const keys = [...new Set(arr.flatMap((o) => Object.keys(o)))];
        const esc = (v: unknown) => { const x = v == null ? '' : String(v); return /[",\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
        return [keys.join(','), ...arr.map((o) => keys.map((k) => esc(o[k])).join(','))].join('\n');
      }
      const rows = parseCsv(s);
      const [h, ...rest] = rows;
      return JSON.stringify(rest.map((r) => Object.fromEntries(h.map((k, i) => [k.trim(), r[i] ?? '']))), null, 2);
    } catch (e: any) { return `⚠ ${e.message}`; }
  }, [t]);
  return (
    <Section title={tr('CSV ↔ JSON', 'CSV ↔ JSON')} hint={tr('Dán CSV để ra JSON, hoặc dán mảng JSON để ra CSV (tự nhận dạng).', 'Paste CSV for JSON or a JSON array for CSV (auto-detected).')}>
      <div className="grid gap-3 md:grid-cols-2"><textarea className="input min-h-[150px] resize-y font-mono text-xs" value={t} onChange={(e) => setT(e.target.value)} /><div className="relative"><pre className="input min-h-[150px] overflow-auto whitespace-pre-wrap font-mono text-xs">{out}</pre>{out && <button className="icon-btn absolute right-2 top-2" onClick={() => copy(out)} aria-label="copy"><Copy size={13} /></button>}</div></div>
    </Section>
  );
}

export default function TextExtra() {
  return (
    <>
      <Lines />
      <Freq />
      <Replace />
      <Strength />
      <Csv />
    </>
  );
}
