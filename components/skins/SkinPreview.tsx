'use client';

import type { Vars } from '@/lib/client/skin';

const c = (t: string, a = 1) => `rgb(${t.split(' ').join(',')}${a < 1 ? `,${a}` : ''})`;

// Ảnh minh hoạ nhỏ của một giao diện: thanh bên, tiêu đề, khung chat và ô nhập, vẽ bằng đúng bảng màu đó.
export default function SkinPreview({ vars, radius = 8, mono = false, serif = false, img = '', dim = 0.75, noel = false, className = '' }: {
  vars: Vars; radius?: number; mono?: boolean; serif?: boolean; img?: string; dim?: number; noel?: boolean; className?: string;
}) {
  const r = Math.min(radius, 12);
  const ff = mono ? 'ui-monospace, monospace' : serif ? 'Georgia, serif' : 'inherit';
  const bg = img ? { backgroundImage: `linear-gradient(${c(vars.bg, dim)},${c(vars.bg, dim)}),url(${img})`, backgroundSize: 'cover', backgroundPosition: 'center' } : { background: c(vars.bg) };
  return (
    <div aria-hidden className={`relative aspect-[16/10] w-full select-none overflow-hidden border border-line ${className}`} style={{ ...bg, borderRadius: r + 2, fontFamily: ff }}>
      <div className="absolute inset-y-0 left-0 w-[28%] p-[5%]" style={{ background: c(vars.surface, img ? 0.85 : 1), borderRight: `1px solid ${c(vars.line)}` }}>
        <div className="h-[9%] w-[70%] rounded-full" style={{ background: c(vars.ink, 0.85) }} />
        <div className="mt-[14%] h-[11%] w-full" style={{ background: c(vars.primary), borderRadius: r / 2 }} />
        {[0.7, 0.5, 0.6].map((w, i) => <div key={i} className="mt-[10%] h-[6%]" style={{ width: `${w * 100}%`, background: c(vars.muted, 0.5), borderRadius: 4 }} />)}
      </div>
      <div className="absolute inset-y-0 right-0 flex w-[72%] flex-col justify-between p-[4%]">
        <div className="h-[8%] w-[34%] rounded-full" style={{ background: c(vars.ink, 0.8) }} />
        <div className="space-y-[3%]">
          <div className="ml-auto h-[17%] w-[52%]" style={{ background: c(vars.primary), borderRadius: r }} />
          <div className="h-[28%] w-[78%] p-[3%]" style={{ background: c(vars.surface2), border: `1px solid ${c(vars.line)}`, borderRadius: r }}>
            <div className="h-[14%] w-[90%] rounded-full" style={{ background: c(vars.ink, 0.35) }} />
            <div className="mt-[6%] h-[14%] w-[65%] rounded-full" style={{ background: c(vars.muted, 0.45) }} />
          </div>
          <div className="h-[9%] w-[24%]" style={{ background: c(vars.accent), borderRadius: 99 }} />
        </div>
        <div className="h-[15%] w-full" style={{ background: c(vars.surface, img ? 0.85 : 1), border: `1px solid ${c(vars.line)}`, borderRadius: r }} />
      </div>
      {noel && (
        <>
          <div className="absolute inset-x-0 top-0 flex justify-around px-1">
            {['#e53935', '#fbc02d', '#43a047', '#1e88e5', '#e53935', '#fbc02d', '#43a047', '#1e88e5'].map((k, i) => <span key={i} className="mt-0.5 h-1.5 w-1.5 rounded-full" style={{ background: k, boxShadow: `0 0 5px ${k}` }} />)}
          </div>
          {[[12, 20], [30, 60], [55, 35], [70, 75], [88, 25], [45, 82], [92, 58]].map(([x, y], i) => <span key={i} className="absolute h-1 w-1 rounded-full bg-white" style={{ left: `${x}%`, top: `${y}%`, opacity: 0.85 }} />)}
        </>
      )}
    </div>
  );
}
