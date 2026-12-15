'use client';

import { useEffect, useState } from 'react';
import { useApp } from '@/components/Providers';
import './splash.css';

const MIN_MS = 900; // hiện tối thiểu để kịp thấy hiệu ứng, tránh nháy
const LETTERS = 'Baochat'.split('');
// Vị trí cố định (không dùng random) để máy chủ và trình duyệt render giống nhau
const DOTS = Array.from({ length: 14 }, (_, i) => ({
  x: `${(i * 37 + 8) % 96}%`,
  s: `${4 + ((i * 5) % 7)}px`,
  d: `${5 + ((i * 3) % 6)}s`,
  dl: `${-((i * 7) % 9)}s`,
}));

/** Màn hình chờ khi mở app: hiện ngay lúc tải trang, tự mờ đi khi dữ liệu người dùng đã sẵn sàng. */
export default function Splash() {
  const { loading, tr } = useApp();
  const [minDone, setMinDone] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setMinDone(true), MIN_MS);
    return () => clearTimeout(t);
  }, []);

  const leaving = !loading && minDone;
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => setGone(true), 650);
    return () => clearTimeout(t);
  }, [leaving]);

  if (gone) return null;
  return (
    <div className={`bcs${leaving ? ' bcs-out' : ''}`} role="status" aria-label="Baochat">
      <div className="bcs-glow bcs-glow-a" />
      <div className="bcs-glow bcs-glow-b" />
      {DOTS.map((p, i) => (
        <i key={i} className="bcs-dot" style={{ ['--x' as string]: p.x, ['--s' as string]: p.s, ['--d' as string]: p.d, ['--dl' as string]: p.dl }} />
      ))}
      <div className="bcs-stage">
        <div className="bcs-ring" />
        <div className="bcs-ring2" />
        <div className="bcs-orbit"><i /></div>
        <div className="bcs-pulse" />
        <div className="bcs-pulse" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="bcs-logo" src="/logo.png" alt="" width={84} height={84} />
      </div>
      <div className="bcs-title" aria-hidden>
        {LETTERS.map((c, i) => (
          <span key={i} style={{ ['--i' as string]: i }}>{c}</span>
        ))}
      </div>
      <div className="bcs-tag">{tr('Trợ lý AI của bạn', 'Your AI assistant')}</div>
      <div className="bcs-bar"><i /></div>
    </div>
  );
}
