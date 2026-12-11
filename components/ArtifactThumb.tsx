'use client';

import { useEffect, useRef, useState } from 'react';
import { toDoc, withProbe } from '@/lib/client/artifacts';

// Ảnh xem trước sống của artifact: chỉ nạp khi cuộn tới, không nhận chuột.
export default function ArtifactThumb({ lang, code, className = '' }: { lang: 'html' | 'svg'; code: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') { setOn(true); return; }
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setOn(true); io.disconnect(); } }, { rootMargin: '120px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-line bg-white ${className}`} aria-hidden>
      {on && <iframe title="xem trước" tabIndex={-1} loading="lazy" sandbox="allow-scripts" srcDoc={lang === 'html' ? withProbe(toDoc(lang, code)) : toDoc(lang, code)} className="pointer-events-none absolute left-0 top-0 border-0" style={{ width: '200%', height: '200%', transform: 'scale(.5)', transformOrigin: '0 0' }} />}
    </div>
  );
}
