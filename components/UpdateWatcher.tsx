'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useApp } from '@/components/Providers';

// Mã bản dựng được "đóng" vào mã chạy trên máy lúc build (xem next.config.mjs).
const BUILD = process.env.NEXT_PUBLIC_BUILD_ID || 'dev';
const POLL_MS = 5 * 60 * 1000; // hỏi máy chủ mỗi 5 phút khi đang mở app
const AWAY_RELOAD_MS = 10 * 60 * 1000; // rời app quá 10 phút rồi quay lại: tự tải bản mới, không làm gián đoạn

/** Phát hiện web vừa có bản mới và đưa bản app (TWA) cập nhật theo. */
export default function UpdateWatcher() {
  const { tr } = useApp();
  const [ready, setReady] = useState(false);
  const [hidden, setHidden] = useState(false);
  const found = useRef(false);
  const leftAt = useRef(0);

  // Trả về true nếu có bản mới
  const check = useCallback(async (): Promise<boolean> => {
    if (found.current) return true;
    if (BUILD === 'dev' || (typeof navigator !== 'undefined' && !navigator.onLine)) return false;
    try {
      const r = await fetch('/api/version', { cache: 'no-store' });
      if (!r.ok) return false;
      const { v } = (await r.json()) as { v?: string };
      if (v && v !== 'dev' && v !== BUILD) {
        found.current = true;
        setReady(true);
        navigator.serviceWorker?.getRegistration().then((g) => g?.update()).catch(() => {});
        return true;
      }
    } catch {
      /* mất mạng: thử lại lần sau */
    }
    return false;
  }, []);

  useEffect(() => {
    const first = setTimeout(check, 4000);
    const iv = setInterval(check, POLL_MS);
    const onVis = async () => {
      if (document.visibilityState === 'hidden') {
        leftAt.current = Date.now();
        return;
      }
      const away = leftAt.current ? Date.now() - leftAt.current : 0;
      leftAt.current = 0;
      const has = await check();
      if (has && away > AWAY_RELOAD_MS) window.location.reload();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('online', check);
    return () => {
      clearTimeout(first);
      clearInterval(iv);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('online', check);
    };
  }, [check]);

  if (!ready || hidden) return null;
  return (
    <div
      className="fixed inset-x-0 z-[70] mx-auto flex w-[min(92vw,440px)] animate-rise items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm shadow-lg"
      style={{ top: 'max(0.75rem, env(safe-area-inset-top))' }}
      role="status"
    >
      <RefreshCw size={16} className="shrink-0 text-primary" />
      <span className="flex-1">{tr('Baochat vừa có bản cập nhật mới.', 'A new version of Baochat is available.')}</span>
      <button onClick={() => window.location.reload()} className="rounded-lg bg-primary px-3 py-1.5 font-medium text-on-primary">
        {tr('Cập nhật', 'Update')}
      </button>
      <button onClick={() => setHidden(true)} aria-label={tr('Để sau', 'Later')} className="text-muted">✕</button>
    </div>
  );
}
