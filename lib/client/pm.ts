'use client';

// Các hiệu ứng tương tác dựng bằng Popmotion (lò xo, quán tính, trộn màu).
// Mọi chuyển động chỉ ghi transform/opacity trực tiếp lên phần tử, không gây re-render React.
import { animate, inertia, mixColor, clamp } from 'popmotion';

export { animate, inertia, clamp };

export function reducedMotion(): boolean {
  if (typeof window === 'undefined') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off';
}

/** Màu CSS biến (dạng "r g b") -> chuỗi rgb() mà Popmotion trộn được. */
export function cssRgb(name: string, fallback = 'rgb(194, 86, 46)'): string {
  if (typeof window === 'undefined') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const p = v.split(/\s+/).map(Number);
  return p.length === 3 && p.every((n) => Number.isFinite(n)) ? `rgb(${p[0]}, ${p[1]}, ${p[2]})` : fallback;
}

/** Trộn từ màu cảnh báo (0) sang màu chính (1) theo tỉ lệ còn lại. */
export function pctColor(pct: number): string {
  try {
    const mix = mixColor(cssRgb('--danger', 'rgb(190, 56, 48)'), cssRgb('--primary'));
    return mix(clamp(0, 1, pct / 100));
  } catch {
    return cssRgb('--primary');
  }
}

/** Pháo giấy: hạt bay theo vận tốc + trọng lực, vẽ trên một canvas tạm. */
export function burst(x: number, y: number, count = 46) {
  if (typeof document === 'undefined' || reducedMotion()) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cv = document.createElement('canvas');
  const W = window.innerWidth;
  const H = window.innerHeight;
  cv.width = W * dpr;
  cv.height = H * dpr;
  cv.style.cssText = `position:fixed;inset:0;width:${W}px;height:${H}px;pointer-events:none;z-index:90`;
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  if (!ctx) {
    cv.remove();
    return;
  }
  ctx.scale(dpr, dpr);
  const palette = [cssRgb('--primary'), cssRgb('--accent', 'rgb(150, 62, 28)'), 'rgb(232, 178, 64)', 'rgb(94, 150, 110)', 'rgb(70, 120, 170)'];
  const parts = Array.from({ length: count }, () => {
    const a = Math.random() * Math.PI * 2;
    const sp = 140 + Math.random() * 260;
    return { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 180, w: 4 + Math.random() * 5, h: 3 + Math.random() * 4, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, c: palette[Math.floor(Math.random() * palette.length)] };
  });
  const DUR = 1300;
  animate({
    from: 0,
    to: 1,
    duration: DUR,
    ease: (t: number) => t,
    onUpdate: (t: number) => {
      const T = (t * DUR) / 1000;
      ctx.clearRect(0, 0, W, H);
      for (const p of parts) {
        const px = x + p.vx * T * 0.9;
        const py = y + p.vy * T + 520 * T * T;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - t * t);
        ctx.translate(px, py);
        ctx.rotate(p.r + p.vr * T);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
    },
    onComplete: () => cv.remove(),
  });
}
