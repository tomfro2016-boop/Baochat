'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, Share2, X } from 'lucide-react';
import { useApp } from './Providers';

const THEMES = [
  { id: 'amber', name: 'Hoàng hôn', bg: ['#F7C873', '#F0A528'], fg: '#2A1D05' },
  { id: 'mint', name: 'Bạc hà', bg: ['#BFE6D0', '#6FAE8B'], fg: '#0F2A1C' },
  { id: 'sky', name: 'Trời xanh', bg: ['#BBD7F2', '#7BA7D9'], fg: '#0E2238' },
  { id: 'night', name: 'Đêm sao', bg: ['#2B2A4A', '#11100E'], fg: '#FBE9B7' },
];

// Thiệp sinh nhật vẽ ngay trên trình duyệt (không tốn token), tải về PNG hoặc chia sẻ.
export default function BirthdayCard({ name, onClose }: { name: string; onClose: () => void }) {
  const { tr } = useApp();
  const clean = name.replace(/^sinh nhật\s*/i, '').trim() || name;
  const [msg, setMsg] = useState(`Chúc mừng sinh nhật ${clean}! Chúc bạn thật nhiều niềm vui, sức khỏe và mọi điều như ý.`);
  const [theme, setTheme] = useState(0);
  const cv = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = cv.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const T = THEMES[theme];
    const W = 900;
    const H = 1200;
    c.width = W;
    c.height = H;
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, T.bg[0]);
    g.addColorStop(1, T.bg[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // chấm trang trí
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = T.fg;
    for (let i = 0; i < 38; i++) {
      const x = (i * 197) % W;
      const y = (i * 311) % H;
      ctx.beginPath();
      ctx.arc(x, y, 6 + ((i * 7) % 16), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // bánh kem đơn giản
    const cx = W / 2;
    ctx.fillStyle = T.fg;
    ctx.globalAlpha = 0.9;
    ctx.fillRect(cx - 170, 330, 340, 130);
    ctx.fillRect(cx - 120, 250, 240, 90);
    ctx.globalAlpha = 1;
    ctx.fillStyle = T.bg[0];
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(cx - 150 + i * 50, 340, 24, 0, Math.PI);
      ctx.fill();
    }
    for (const dx of [-60, 0, 60]) {
      ctx.fillStyle = T.bg[0];
      ctx.fillRect(cx + dx - 6, 190, 12, 60);
      ctx.fillStyle = '#FFD84D';
      ctx.beginPath();
      ctx.ellipse(cx + dx, 176, 10, 18, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = T.fg;
    ctx.textAlign = 'center';
    ctx.font = '700 64px system-ui, sans-serif';
    ctx.fillText('Chúc mừng sinh nhật', cx, 600);
    ctx.font = '700 92px system-ui, sans-serif';
    const wrap = (text: string, max: number, font: string) => {
      ctx.font = font;
      const words = text.split(/\s+/);
      const lines: string[] = [];
      let cur = '';
      for (const w of words) {
        const t = cur ? cur + ' ' + w : w;
        if (ctx.measureText(t).width > max && cur) {
          lines.push(cur);
          cur = w;
        } else cur = t;
      }
      if (cur) lines.push(cur);
      return lines;
    };
    const nm = wrap(clean, W - 140, '700 92px system-ui, sans-serif');
    nm.slice(0, 2).forEach((l, i) => ctx.fillText(l, cx, 710 + i * 100));
    const y0 = 710 + Math.min(nm.length, 2) * 100 + 40;
    wrap(msg, W - 200, '400 38px system-ui, sans-serif').slice(0, 7).forEach((l, i) => ctx.fillText(l, cx, y0 + i * 54));
  }, [clean, msg, theme]);

  const download = () => {
    cv.current?.toBlob((b) => {
      if (!b) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = 'thiep-sinh-nhat.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
  };
  const share = () => {
    cv.current?.toBlob(async (b) => {
      if (!b) return;
      const file = new File([b], 'thiep-sinh-nhat.png', { type: 'image/png' });
      try {
        if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: msg });
        else download();
      } catch {
        /* người dùng hủy */
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-line bg-surface p-4" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <p className="font-medium">{tr('Thiệp sinh nhật', 'Birthday card')}</p>
          <button className="icon-btn" onClick={onClose} aria-label={tr('Đóng', 'Close')}><X size={16} /></button>
        </div>
        <div className="grid gap-4 sm:grid-cols-[260px_1fr]">
          <canvas ref={cv} className="w-full rounded-lg border border-line" style={{ aspectRatio: '3 / 4' }} />
          <div className="space-y-3">
            <textarea className="input h-32 w-full" maxLength={300} value={msg} onChange={(e) => setMsg(e.target.value)} />
            <div className="flex flex-wrap gap-1.5">
              {THEMES.map((t, i) => (
                <button key={t.id} className={`rounded-md px-2.5 py-1 text-xs ${theme === i ? 'bg-primary text-[rgb(var(--on-primary))]' : 'bg-surface2 text-muted hover:text-ink'}`} onClick={() => setTheme(i)}>{t.name}</button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-primary" onClick={download}><Download size={15} /> {tr('Tải ảnh PNG', 'Download PNG')}</button>
              <button className="btn btn-ghost" onClick={share}><Share2 size={15} /> {tr('Chia sẻ', 'Share')}</button>
            </div>
            <p className="text-xs text-muted">{tr('Thiệp được vẽ ngay trên máy bạn, không tốn token. Muốn lời chúc hay hơn, hãy nhờ AI viết trong chat rồi dán vào đây.', 'The card is drawn on your device at no token cost. Ask the AI for a nicer message in chat and paste it here.')}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
