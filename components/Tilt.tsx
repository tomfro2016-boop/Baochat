'use client';

import { useRef } from 'react';
import { animate, reducedMotion } from '@/lib/client/pm';

/** Thẻ nghiêng theo con trỏ rồi bật về chỗ cũ bằng lò xo (Popmotion). Chỉ dùng transform. */
export default function Tilt({ children, className = '', max = 5 }: { children: React.ReactNode; className?: string; max?: number }) {
  const el = useRef<HTMLDivElement>(null);
  const cur = useRef({ x: 0, y: 0 });
  const anim = useRef<{ stop: () => void } | null>(null);

  const apply = (rx: number, ry: number) => {
    cur.current = { x: rx, y: ry };
    if (el.current) el.current.style.transform = `perspective(700px) rotateX(${rx}deg) rotateY(${ry}deg)`;
  };
  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || reducedMotion() || !el.current) return;
    anim.current?.stop();
    const b = el.current.getBoundingClientRect();
    const px = (e.clientX - b.left) / b.width - 0.5;
    const py = (e.clientY - b.top) / b.height - 0.5;
    apply(-py * max * 2, px * max * 2);
  };
  const onLeave = () => {
    if (reducedMotion()) return;
    const from = { ...cur.current };
    anim.current?.stop();
    anim.current = animate({
      from: 1,
      to: 0,
      type: 'spring',
      stiffness: 220,
      damping: 11,
      restDelta: 0.001,
      onUpdate: (k: number) => apply(from.x * k, from.y * k),
      onComplete: () => apply(0, 0),
    });
  };
  return (
    <div ref={el} className={className} style={{ willChange: 'transform' }} onPointerMove={onMove} onPointerLeave={onLeave}>
      {children}
    </div>
  );
}
