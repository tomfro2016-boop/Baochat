'use client';

import { useEffect, useState } from 'react';
import { Droplets, X } from 'lucide-react';
import { useApp } from './Providers';

// Nhắc uống nước / đứng dậy dựa trên thời gian bạn thao tác liên tục trên Baochat. Chỉ chạy khi tab đang mở.
export default function HabitWatcher() {
  const { me } = useApp();
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!me) return;
    let lastActive = Date.now();
    let streakStart = Date.now();
    let lastWater = Date.now();
    let lastStand = Date.now();
    const act = () => {
      const now = Date.now();
      if (now - lastActive > 5 * 60_000) streakStart = now; // nghỉ trên 5 phút thì tính lại
      lastActive = now;
    };
    const evs = ['mousemove', 'keydown', 'scroll', 'touchstart', 'click'] as const;
    evs.forEach((e) => window.addEventListener(e, act, { passive: true }));
    const iv = setInterval(() => {
      let h = { water: false, waterMin: 60, stand: false, standMin: 120 };
      try {
        h = { ...h, ...JSON.parse(localStorage.getItem('bc_habits') || '{"water":true,"stand":true}') };
      } catch {}
      const now = Date.now();
      if (now - lastActive > 5 * 60_000) return; // đang không dùng
      if (h.stand && now - streakStart >= h.standMin * 60_000 && now - lastStand >= h.standMin * 60_000) {
        lastStand = now;
        lastWater = now;
        setToast(`Bạn đã làm việc liên tục ${Math.round((now - streakStart) / 60_000)} phút. Đứng dậy đi lại, giãn cơ cổ vai và uống một ly nước nhé.`);
      } else if (h.water && now - lastWater >= h.waterMin * 60_000) {
        lastWater = now;
        setToast('Đến giờ uống nước rồi. Hít thở sâu vài nhịp nữa nhé.');
      }
    }, 30_000);
    return () => {
      evs.forEach((e) => window.removeEventListener(e, act));
      clearInterval(iv);
    };
  }, [me?.user.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!toast) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[60] flex w-72 items-start gap-2 rounded-lg border border-line bg-surface p-3 text-sm shadow-lg">
      <Droplets size={16} className="mt-0.5 shrink-0 text-primary" />
      <p className="flex-1">{toast}</p>
      <button className="text-muted hover:text-ink" onClick={() => setToast(null)} aria-label="Đóng"><X size={14} /></button>
    </div>
  );
}
