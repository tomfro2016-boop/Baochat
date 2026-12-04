'use client';

import { useEffect } from 'react';
import { animate, reducedMotion } from '@/lib/client/pm';

/** Hiệu ứng gợn sóng khi bấm nút chính (Popmotion). Gắn một lần cho cả ứng dụng. */
export default function Interactions() {
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (reducedMotion()) return;
      const t = (e.target as HTMLElement | null)?.closest?.('.btn-primary') as HTMLElement | null;
      if (!t || (t as HTMLButtonElement).disabled) return;
      const b = t.getBoundingClientRect();
      const size = Math.max(b.width, b.height) * 2.2;
      const r = document.createElement('span');
      r.style.cssText = `position:absolute;left:${e.clientX - b.left - size / 2}px;top:${e.clientY - b.top - size / 2}px;width:${size}px;height:${size}px;border-radius:9999px;background:rgb(255 255 255 / 0.35);pointer-events:none;transform:scale(0);opacity:1`;
      t.appendChild(r);
      animate({
        from: 0,
        to: 1,
        duration: 520,
        ease: (k: number) => 1 - Math.pow(1 - k, 3),
        onUpdate: (k: number) => {
          r.style.transform = `scale(${k})`;
          r.style.opacity = String(1 - k);
        },
        onComplete: () => r.remove(),
      });
    };
    document.addEventListener('pointerdown', onDown, { passive: true });
    return () => document.removeEventListener('pointerdown', onDown);
  }, []);
  return null;
}
