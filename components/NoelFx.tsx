'use client';

import { useEffect, useRef, useState } from 'react';
import { getNoelOpts, getNoelPref, noelState, NOEL_EVENT, setNoelPref, type NoelOpts } from '@/lib/client/noel';

const COLORS = ['#e53935', '#fbc02d', '#43a047', '#1e88e5'];

// Tuyết: hạt tròn (xa) và bông tuyết sáu cánh (gần), gió đưa nhẹ.
function Snow({ density }: { density: 1 | 2 | 3 }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let W = 0, H = 0, raf = 0, last = 0;
    const resize = () => {
      W = window.innerWidth; H = window.innerHeight;
      c.width = W * dpr; c.height = H * dpr;
      c.style.width = `${W}px`; c.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const N = Math.round((W < 640 ? 30 : 60) * (density === 1 ? 0.5 : density === 3 ? 1.7 : 1));
    const fl = Array.from({ length: N }, (_, i) => {
      const big = i % 6 === 0;
      return { x: Math.random() * W, y: Math.random() * H, r: big ? 5 + Math.random() * 4 : 1 + Math.random() * 2.4, v: big ? 30 + Math.random() * 25 : 18 + Math.random() * 40, s: Math.random() * 6.28, a: 0.5 + Math.random() * 0.45, big, rot: Math.random() * 6.28 };
    });
    const draw = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
      last = t;
      ctx.clearRect(0, 0, W, H);
      const dark = document.documentElement.dataset.theme === 'dark';
      const col = dark ? '#ffffff' : '#9db8d4';
      ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 1.1;
      for (const f of fl) {
        if (!still) {
          f.y += f.v * dt; f.s += dt * (f.big ? 0.8 : 1); f.x += Math.sin(f.s) * 14 * dt; f.rot += dt * 0.6;
          if (f.y > H + 12) { f.y = -12; f.x = Math.random() * W; }
          if (f.x > W + 12) f.x = -12; else if (f.x < -12) f.x = W + 12;
        }
        ctx.globalAlpha = f.a;
        if (f.big) {
          ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot);
          ctx.beginPath();
          for (let k = 0; k < 3; k++) { const a = (k * Math.PI) / 3; ctx.moveTo(Math.cos(a) * f.r, Math.sin(a) * f.r); ctx.lineTo(-Math.cos(a) * f.r, -Math.sin(a) * f.r); }
          ctx.stroke(); ctx.restore();
        } else { ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill(); }
      }
      if (!still) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    window.addEventListener('resize', resize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, [density]);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[55]" />;
}

// Dây đèn: dây võng nhiều nhịp, bóng đèn nhiều màu nhấp nháy lệch pha (chỉ động đậm nhạt độ sáng).
function Lights() {
  const [w, setW] = useState(0);
  useEffect(() => {
    const f = () => setW(window.innerWidth);
    f();
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  if (!w) return null;
  const S = w < 640 ? 70 : 96;
  const n = Math.ceil(w / S) + 1;
  let d = 'M0,2';
  const bulbs: { x: number; y: number; k: string; i: number }[] = [];
  for (let i = 0; i < n; i++) {
    const x0 = i * S;
    d += ` Q${x0 + S / 2},${26} ${x0 + S},2`;
    for (const t of [0.3, 0.7]) {
      const y = (1 - t) ** 2 * 2 + 2 * (1 - t) * t * 26 + t * t * 2;
      const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * (x0 + S / 2) + t * t * (x0 + S);
      bulbs.push({ x, y, k: COLORS[(bulbs.length) % 4], i: bulbs.length });
    }
  }
  return (
    <svg aria-hidden className="pointer-events-none fixed left-0 top-0 z-[60]" width={w} height={40} viewBox={`0 0 ${w} 40`}>
      <path d={d} fill="none" stroke="#2e5d34" strokeWidth="1.6" />
      {bulbs.map((b) => (
        <g key={b.i} className="noel-bulb" style={{ animationDelay: `${(b.i % 5) * -0.35}s` }}>
          <circle cx={b.x} cy={b.y + 7} r={10} fill={b.k} opacity={0.22} />
          <rect x={b.x - 2} y={b.y - 1} width={4} height={4} fill="#555" />
          <ellipse cx={b.x} cy={b.y + 7} rx={3.8} ry={5.2} fill={b.k} />
          <ellipse cx={b.x - 1.2} cy={b.y + 5.5} rx={1} ry={1.7} fill="#fff" opacity={0.6} />
        </g>
      ))}
    </svg>
  );
}

// Quả châu đung đưa (xoay quanh điểm treo, chỉ transform).
function Ornaments() {
  const items = [
    { l: '34%', len: 34, c: '#e53935', d: 0 }, { l: '47%', len: 52, c: '#fbc02d', d: -1.1 }, { l: '61%', len: 38, c: '#1e88e5', d: -0.5 }, { l: '74%', len: 56, c: '#43a047', d: -1.7 },
  ];
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[60] hidden lg:block">
      {items.map((o, i) => (
        <div key={i} className="noel-swing absolute top-[14px]" style={{ left: o.l, animationDelay: `${o.d}s`, animationDuration: `${3 + i * 0.4}s` }}>
          <svg width="22" height={o.len + 22} viewBox={`0 0 22 ${o.len + 22}`} style={{ marginLeft: -11 }}>
            <line x1="11" y1="0" x2="11" y2={o.len} stroke="#a0a0a0" strokeWidth="1" />
            <rect x="8" y={o.len - 2} width="6" height="5" rx="1" fill="#d4af37" />
            <circle cx="11" cy={o.len + 10} r="9" fill={o.c} />
            <path d={`M4,${o.len + 10} Q11,${o.len + 3} 18,${o.len + 10}`} fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1.4" />
            <ellipse cx="7.5" cy={o.len + 6} rx="2" ry="3" fill="#fff" opacity=".45" />
          </svg>
        </div>
      ))}
    </div>
  );
}

// Áp giao diện Noel khi người dùng bật và sự kiện còn mở; tự tắt khi hết sự kiện.
export default function NoelFx() {
  const [on, setOn] = useState(false);
  const [o, setO] = useState<NoelOpts>(getNoelOpts());
  useEffect(() => {
    const sync = () => {
      const active = noelState().active;
      const want = getNoelPref();
      if (want && !active) { setNoelPref(false); return; }
      const v = want && active;
      document.documentElement.classList.toggle('noel', v);
      setOn(v);
      setO(getNoelOpts());
    };
    sync();
    window.addEventListener(NOEL_EVENT, sync);
    window.addEventListener('storage', sync);
    const t = setInterval(sync, 60_000);
    return () => {
      window.removeEventListener(NOEL_EVENT, sync);
      window.removeEventListener('storage', sync);
      clearInterval(t);
      document.documentElement.classList.remove('noel');
    };
  }, []);
  if (!on) return null;
  return (
    <>
      {o.lights && <Lights />}
      {o.lights && o.ornaments && <Ornaments />}
      {o.ribbon && <div aria-hidden className="noel-ribbon" />}
      {o.snow && <Snow density={o.density} />}
    </>
  );
}
