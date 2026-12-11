'use client';

import { useEffect, useState } from 'react';

// Hiện thanh nhắc nhỏ khi thiết bị mất mạng, kèm đường vào khu trò chơi ngoại tuyến.
export default function OfflineBanner() {
  const [off, setOff] = useState(false);
  const [hide, setHide] = useState(false);

  useEffect(() => {
    const upd = () => {
      setOff(!navigator.onLine);
      if (navigator.onLine) setHide(false);
    };
    upd();
    window.addEventListener('online', upd);
    window.addEventListener('offline', upd);
    return () => {
      window.removeEventListener('online', upd);
      window.removeEventListener('offline', upd);
    };
  }, []);

  if (!off || hide) return null;
  return (
    <div className="fixed inset-x-0 bottom-3 z-[60] mx-auto flex w-[min(92vw,420px)] items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm shadow-lg">
      <span className="flex-1">Bạn đang mất mạng. Chơi game trong lúc chờ nhé?</span>
      <a href="/offline.html" className="rounded-lg bg-primary px-3 py-1.5 font-medium text-on-primary">Chơi</a>
      <button onClick={() => setHide(true)} aria-label="Đóng" className="text-muted">✕</button>
    </div>
  );
}
