'use client';

import type { Vars } from '@/lib/client/skin';

const c = (t: string, a = 1) => `rgb(${t.split(' ').join(',')}${a < 1 ? `,${a}` : ''})`;

// Ảnh minh hoạ nhỏ của một giao diện: thanh bên, tiêu đề, khung chat và ô nhập, vẽ bằng đúng bảng màu đó.
export default function SkinPreview({ vars, radius = 8, mono = false, serif = false, img = '', dim = 0.75, noel = false, deco, className = '' }: {
  deco?: { id: string; color: string }; vars: Vars; radius?: number; mono?: boolean; serif?: boolean; img?: string; dim?: number; noel?: boolean; className?: string;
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
      {deco && <Deco id={deco.id} color={deco.color} />}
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

const PTS: [number, number][] = [[8, 12], [22, 58], [36, 24], [48, 70], [58, 10], [66, 44], [78, 80], [86, 22], [92, 62], [14, 88], [72, 6], [40, 90]];

// Hạt minh hoạ đúng chủ đề của từng giao diện (tĩnh, chỉ để xem trước).
function Deco({ id, color }: { id: string; color: string }) {
  const dot = (i: number, st: React.CSSProperties) => <span key={i} className="absolute" style={{ left: `${PTS[i][0]}%`, top: `${PTS[i][1]}%`, ...st }} />;
  if (id === 'default') return <>{PTS.slice(0, 7).map((_, i) => dot(i, { width: 3 + (i % 3) * 2, height: 3 + (i % 3) * 2, background: color, borderRadius: 99, opacity: 0.55, boxShadow: `0 0 6px ${color}` }))}</>;
  if (id === 'sakura') return <>{PTS.slice(0, 9).map((_, i) => dot(i, { width: 7, height: 9, background: color, borderRadius: '60% 60% 60% 60% / 70% 70% 40% 40%', transform: `rotate(${i * 40}deg)`, opacity: 0.85 }))}</>;
  if (id === 'ocean') return <>{PTS.slice(0, 8).map((_, i) => dot(i, { width: 4 + (i % 3) * 3, height: 4 + (i % 3) * 3, border: `1px solid ${color}`, borderRadius: 99, opacity: 0.8 }))}<span className="absolute inset-x-0 bottom-0 h-[10%]" style={{ background: color, opacity: 0.35, borderRadius: '50% 50% 0 0 / 100% 100% 0 0' }} /></>;
  if (id === 'forest') return <>{PTS.slice(0, 9).map((_, i) => dot(i, { width: 3, height: 3, background: color, borderRadius: 99, boxShadow: `0 0 6px 2px ${color}` }))}</>;
  if (id === 'terminal') return <>{[10, 30, 52, 74, 90].map((x, i) => <span key={i} className="absolute top-0 font-mono text-[6px] leading-[7px]" style={{ left: `${x}%`, color, opacity: 0.7, writingMode: 'vertical-rl' }}>{'01{}<>/;'.slice(i, i + 6)}</span>)}</>;
  if (id === 'paper') return <>{PTS.map((_, i) => dot(i, { width: 2, height: 2, background: color, borderRadius: 99, opacity: 0.6 }))}<span className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(70,45,20,.22))' }} /></>;
  if (id === 'glass') return <><span className="absolute left-[8%] top-[10%] h-[55%] w-[45%] rounded-full" style={{ background: color, opacity: 0.5, filter: 'blur(14px)' }} /><span className="absolute bottom-[5%] right-[8%] h-[50%] w-[40%] rounded-full" style={{ background: '#ff7ab0', opacity: 0.4, filter: 'blur(14px)' }} /><span className="absolute inset-[18%] rounded-2xl" style={{ background: 'rgba(255,255,255,.35)', border: '1px solid rgba(255,255,255,.6)', backdropFilter: 'blur(6px)' }} /></>;
  if (id === 'sunset') return <>{PTS.slice(0, 8).map((_, i) => dot(i, { width: 2, height: 2, background: color, borderRadius: 99, boxShadow: `0 0 4px ${color}` }))}<span className="absolute inset-x-[20%] bottom-[-30%] h-[60%] rounded-full" style={{ background: color, opacity: 0.3, filter: 'blur(10px)' }} /></>;
  return null;
}
