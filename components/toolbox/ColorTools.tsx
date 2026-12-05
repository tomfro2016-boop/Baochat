'use client';

import { useState } from 'react';
import { Copy } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';

const hexOk = (s: string) => /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s.trim());
function toRgb(s: string): [number, number, number] {
  let h = s.trim().replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const lum = ([r, g, b]: number[]) => {
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a: string, b: string) => {
  const la = lum(toRgb(a)), lb = lum(toRgb(b));
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};
function toHsl([r, g, b]: number[]): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (mx + mn) / 2;
  const d = mx - mn;
  if (d) {
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}
function hslHex(h: number, s: number, l: number) {
  s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
  return '#' + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

export default function ColorTools() {
  const { tr } = useApp();
  const [c, setC] = useState('#C2562E');
  const [bg, setBg] = useState('#FFFFFF');
  const [fg, setFg] = useState('#1F1B16');
  const ok = hexOk(c);
  const rgb = ok ? toRgb(c) : [0, 0, 0];
  const [h, s, l] = toHsl(rgb);
  const copy = (t: string) => navigator.clipboard?.writeText(t).catch(() => {});
  const palette = ok ? [-30, -15, 0, 15, 30].map((d) => hslHex((h + d + 360) % 360, s, l)) : [];
  const shades = ok ? [90, 75, 60, 45, 30, 15].map((x) => hslHex(h, s, x)) : [];
  const r = hexOk(bg) && hexOk(fg) ? ratio(bg, fg) : 0;
  const b = (t: string, v: boolean) => <span className={`rounded-full px-2 py-0.5 text-[11px] ${v ? 'bg-ok/15 text-ok' : 'bg-danger/15 text-danger'}`}>{t}: {v ? 'Đạt' : 'Trượt'}</span>;
  return (
    <>
      <Section title={tr('Bảng màu', 'Color studio')} hint={tr('Nhập mã HEX hoặc chọn màu.', 'Enter HEX or pick a color.')}>
        <div className="flex flex-wrap items-center gap-3">
          <input type="color" value={ok ? '#' + toRgb(c).map((v) => v.toString(16).padStart(2, '0')).join('') : '#000000'} onChange={(e) => setC(e.target.value)} className="h-12 w-12 cursor-pointer rounded-lg border border-line bg-transparent" />
          <input className="input !w-32 font-mono" value={c} onChange={(e) => setC(e.target.value)} aria-invalid={!ok} />
          {ok && (
            <div className="flex flex-wrap gap-2 text-xs">
              {[`rgb(${rgb.join(', ')})`, `hsl(${h}, ${s}%, ${l}%)`].map((t) => (
                <button key={t} className="chip font-mono" onClick={() => copy(t)}>{t} <Copy size={11} /></button>
              ))}
            </div>
          )}
        </div>
        {ok && (
          <div className="mt-4 space-y-3">
            <div>
              <p className="mono-label mb-1.5">{tr('Màu hài hòa (±30°)', 'Analogous')}</p>
              <div className="flex overflow-hidden rounded-xl border border-line">{palette.map((p) => <button key={p} className="h-14 flex-1 text-[10px] font-mono" style={{ background: p, color: lum(toRgb(p)) > 0.4 ? '#000' : '#fff' }} onClick={() => copy(p)}>{p}</button>)}</div>
            </div>
            <div>
              <p className="mono-label mb-1.5">{tr('Sáng → tối', 'Shades')}</p>
              <div className="flex overflow-hidden rounded-xl border border-line">{shades.map((p) => <button key={p} className="h-10 flex-1 text-[10px] font-mono" style={{ background: p, color: lum(toRgb(p)) > 0.4 ? '#000' : '#fff' }} onClick={() => copy(p)}>{p}</button>)}</div>
            </div>
          </div>
        )}
      </Section>
      <Section title={tr('Kiểm tra độ tương phản', 'Contrast checker')} hint={tr('Theo chuẩn WCAG 2.1: chữ thường cần ≥ 4.5, chữ lớn ≥ 3.', 'WCAG 2.1: body text ≥ 4.5, large text ≥ 3.')}>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm">{tr('Chữ', 'Text')} <input type="color" value={hexOk(fg) ? '#' + toRgb(fg).map((v) => v.toString(16).padStart(2, '0')).join('') : '#000000'} onChange={(e) => setFg(e.target.value)} className="h-8 w-8 rounded border border-line" /><input className="input !w-28 font-mono" value={fg} onChange={(e) => setFg(e.target.value)} /></label>
            <label className="flex items-center gap-2 text-sm">{tr('Nền', 'Background')} <input type="color" value={hexOk(bg) ? '#' + toRgb(bg).map((v) => v.toString(16).padStart(2, '0')).join('') : '#ffffff'} onChange={(e) => setBg(e.target.value)} className="h-8 w-8 rounded border border-line" /><input className="input !w-28 font-mono" value={bg} onChange={(e) => setBg(e.target.value)} /></label>
            <p className="font-display text-3xl">{r ? r.toFixed(2) : '—'}<span className="text-base text-muted"> : 1</span></p>
            {r > 0 && <div className="flex flex-wrap gap-1.5">{b('AA', r >= 4.5)}{b('AA lớn', r >= 3)}{b('AAA', r >= 7)}</div>}
          </div>
          <div className="flex min-h-[120px] flex-col justify-center rounded-xl border border-line p-4" style={{ background: hexOk(bg) ? (bg.startsWith('#') ? bg : '#' + bg) : '#fff', color: hexOk(fg) ? (fg.startsWith('#') ? fg : '#' + fg) : '#000' }}>
            <p className="text-2xl font-semibold">{tr('Xin chào Baochat', 'Hello Baochat')}</p>
            <p className="text-sm">{tr('Đoạn chữ thường để thử độ dễ đọc trên nền này.', 'Body text sample to judge readability.')}</p>
          </div>
        </div>
      </Section>
    </>
  );
}
