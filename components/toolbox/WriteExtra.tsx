'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Download, RotateCcw } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import Markdown from '@/components/Markdown';
import { ls } from './kit';

const copy = (t: string) => navigator.clipboard?.writeText(t).catch(() => {});
const strip = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');

function MdEditor() {
  const { tr } = useApp();
  const [md, setMd] = useState('# Tiêu đề\n\nViết **Markdown** ở bên trái, xem kết quả ở bên phải.\n\n- Mục một\n- Mục hai\n\n| Cột A | Cột B |\n|---|---|\n| 1 | 2 |\n');
  useEffect(() => setMd((m) => ls.get('bc_md', m)), []);
  const dl = () => {
    const u = URL.createObjectURL(new Blob([md], { type: 'text/markdown;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = u;
    a.download = 'ghi-chu.md';
    a.click();
    URL.revokeObjectURL(u);
  };
  return (
    <Section title={tr('Soạn Markdown', 'Markdown editor')} hint={tr('Xem trước trực tiếp, tự lưu trên máy.', 'Live preview, autosaved on this device.')}>
      <div className="mb-2 flex gap-2">
        <button className="btn-ghost !h-8 !text-xs" onClick={() => copy(md)}><Copy size={13} /> {tr('Chép', 'Copy')}</button>
        <button className="btn-ghost !h-8 !text-xs" onClick={dl}><Download size={13} /> .md</button>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <textarea className="input min-h-[300px] resize-y font-mono text-xs leading-5" value={md} onChange={(e) => { setMd(e.target.value); ls.set('bc_md', e.target.value); }} />
        <div className="prose-bc min-h-[300px] overflow-auto rounded-xl border border-line bg-surface p-4 text-sm"><Markdown>{md}</Markdown></div>
      </div>
    </Section>
  );
}

function CaseTools() {
  const { tr } = useApp();
  const [t, setT] = useState('Xin chào Việt Nam, đây là Baochat');
  const words = t.trim() ? t.trim().split(/\s+/) : [];
  const outs: [string, string][] = [
    [tr('Bỏ dấu tiếng Việt', 'Strip accents'), strip(t)],
    ['Slug URL', strip(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')],
    ['camelCase', strip(words.join(' ')).toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ').filter(Boolean).map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w)).join('')],
    ['snake_case', strip(t).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')],
    [tr('VIẾT HOA', 'UPPERCASE'), t.toLocaleUpperCase('vi')],
    [tr('viết thường', 'lowercase'), t.toLocaleLowerCase('vi')],
    [tr('Viết Hoa Từng Từ', 'Title Case'), words.map((w) => w.charAt(0).toLocaleUpperCase('vi') + w.slice(1).toLocaleLowerCase('vi')).join(' ')],
    [tr('Đảo ngược', 'Reverse'), [...t].reverse().join('')],
  ];
  const chars = [...t].length;
  return (
    <Section title={tr('Đổi kiểu chữ', 'Case and slug')} hint={tr(`${chars} ký tự · ${words.length} từ`, `${chars} chars · ${words.length} words`)}>
      <textarea className="input mb-3 min-h-[70px] resize-y text-sm" value={t} onChange={(e) => setT(e.target.value)} />
      <div className="grid gap-2 sm:grid-cols-2">
        {outs.map(([l, v]) => (
          <button key={l} className="card group flex items-start justify-between gap-2 p-3 text-left" onClick={() => copy(v)}>
            <span className="min-w-0"><span className="mono-label block">{l}</span><span className="block break-words text-sm">{v || '—'}</span></span>
            <Copy size={13} className="mt-1 shrink-0 text-muted opacity-0 group-hover:opacity-100" />
          </button>
        ))}
      </div>
    </Section>
  );
}

const SAMPLES = [
  'Trời xanh mây trắng nắng vàng, con đường làng quen thuộc dẫn về nhà.',
  'Học một điều mới mỗi ngày, sau một năm bạn sẽ biết thêm ba trăm sáu mươi lăm điều.',
  'Công nghệ giúp con người làm việc nhanh hơn nhưng sự tử tế vẫn là điều quan trọng nhất.',
];
function Typing() {
  const { tr } = useApp();
  const [idx, setIdx] = useState(0);
  const [v, setV] = useState('');
  const [start, setStart] = useState<number | null>(null);
  const [end, setEnd] = useState<number | null>(null);
  const [best, setBest] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  const target = SAMPLES[idx];
  useEffect(() => setBest(ls.get('bc_typing_best', 0)), []);
  const onChange = (x: string) => {
    if (end) return;
    if (start === null && x) setStart(Date.now());
    setV(x);
    if (x === target) {
      const now = Date.now();
      setEnd(now);
      const mins = (now - (start ?? now)) / 60000;
      const w = Math.round(target.split(' ').length / Math.max(mins, 0.01));
      if (w > best) { setBest(w); ls.set('bc_typing_best', w); }
    }
  };
  const reset = (next?: boolean) => {
    setV(''); setStart(null); setEnd(null);
    if (next) setIdx((i) => (i + 1) % SAMPLES.length);
    setTimeout(() => ref.current?.focus(), 0);
  };
  const secs = start && end ? (end - start) / 1000 : 0;
  const wpm = secs ? Math.round(target.split(' ').length / (secs / 60)) : 0;
  let correct = 0;
  for (let i = 0; i < v.length; i++) if (v[i] === target[i]) correct++;
  const acc = v.length ? Math.round((correct / v.length) * 100) : 100;
  return (
    <Section title={tr('Thử tốc độ gõ phím', 'Typing speed test')} hint={tr('Gõ đúng nguyên câu (có dấu). Kỷ lục lưu trên máy.', 'Type the full sentence. Best is stored locally.')}>
      <p className="rounded-xl border border-line bg-surface2 p-3 text-base leading-7">
        {[...target].map((ch, i) => {
          const s = i < v.length ? (v[i] === ch ? 'text-ok' : 'bg-danger/20 text-danger') : i === v.length ? 'border-b-2 border-primary' : 'text-muted';
          return <span key={i} className={s}>{ch}</span>;
        })}
      </p>
      <input ref={ref} className="input mt-3" value={v} onChange={(e) => onChange(e.target.value)} disabled={!!end} placeholder={tr('Bắt đầu gõ để tính giờ…', 'Start typing to begin…')} autoComplete="off" spellCheck={false} />
      <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
        <span className="font-mono">{end ? `${wpm} ${tr('từ/phút', 'wpm')}` : '— wpm'}</span>
        <span className="text-muted">{tr('Chính xác', 'Accuracy')} {acc}%</span>
        <span className="text-muted">{tr('Kỷ lục', 'Best')} {best || '—'}</span>
        <button className="btn-ghost !h-8 !text-xs ml-auto" onClick={() => reset()}><RotateCcw size={13} /> {tr('Làm lại', 'Retry')}</button>
        <button className="btn-ghost !h-8 !text-xs" onClick={() => reset(true)}>{tr('Câu khác', 'Next')}</button>
      </div>
    </Section>
  );
}

export default function WriteExtra() {
  const m = useMemo(() => null, []);
  void m;
  return (
    <>
      <MdEditor />
      <CaseTools />
      <Typing />
    </>
  );
}
