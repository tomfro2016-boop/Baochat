'use client';

import { useEffect, useRef, useState } from 'react';
import { getNoelPref, noelState, NOEL_EVENT, setNoelPref } from '@/lib/client/noel';

function Snow() {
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
    const N = W < 640 ? 45 : 90;
    const fl = Array.from({ length: N }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 1 + Math.random() * 2.6, v: 20 + Math.random() * 40, s: Math.random() * 6.28, a: 0.45 + Math.random() * 0.5 }));
    const draw = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
      last = t;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = document.documentElement.dataset.theme === 'dark' ? '#ffffff' : '#8fa9c4';
      for (const f of fl) {
        if (!still) {
          f.y += f.v * dt; f.s += dt; f.x += Math.sin(f.s) * 12 * dt;
          if (f.y > H + 5) { f.y = -5; f.x = Math.random() * W; }
        }
        ctx.globalAlpha = f.a;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, 6.283);
        ctx.fill();
      }
      if (!still) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    window.addEventListener('resize', resize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, []);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[55]" />;
}

// Áp giao diện Noel khi người dùng bật và sự kiện còn mở; tự tắt khi hết sự kiện.
export default function NoelFx() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const sync = () => {
      const active = noelState().active;
      const want = getNoelPref();
      if (want && !active) { setNoelPref(false); return; }
      const v = want && active;
      document.documentElement.classList.toggle('noel', v);
      setOn(v);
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
      <div aria-hidden className="noel-garland" />
      <div aria-hidden className="noel-garland noel-garland-b" />
      <Snow />
    </>
  );
}
