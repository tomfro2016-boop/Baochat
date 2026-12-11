'use client';

import { useEffect, useRef, useState } from 'react';
import { Page } from '@/components/ui';

type BC = { mount: (el: HTMLElement) => { destroy: () => void } };

export default function GamesPage() {
  const ref = useRef<HTMLDivElement>(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    let inst: { destroy: () => void } | null = null;
    let dead = false;
    const go = () => {
      const w = window as unknown as { BCGames?: BC };
      if (dead || !ref.current || !w.BCGames) return setErr(true);
      inst = w.BCGames.mount(ref.current);
    };
    if ((window as unknown as { BCGames?: BC }).BCGames) go();
    else {
      const s = document.createElement('script');
      s.src = '/games.js';
      s.onload = go;
      s.onerror = () => setErr(true);
      document.body.appendChild(s);
    }
    return () => {
      dead = true;
      inst?.destroy();
    };
  }, []);

  return (
    <Page title="Trò chơi" subtitle="46 trò chơi lưu sẵn trên thiết bị, vẫn chơi được khi mất mạng.">
      <p className="mb-3 text-xs text-muted">Các trò chơi được lưu sẵn trên thiết bị, nên vẫn chơi được khi mất mạng (sau lần mở đầu tiên). Điểm kỷ lục lưu cục bộ.</p>
      {err && <p className="text-sm text-red-500">Không tải được trò chơi. Hãy thử lại khi có mạng.</p>}
      <div ref={ref} />
    </Page>
  );
}
