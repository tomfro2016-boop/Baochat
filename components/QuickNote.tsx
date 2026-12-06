'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, NotebookPen, Trash2, X } from 'lucide-react';
import { animate, clamp, inertia, reducedMotion } from '@/lib/client/pm';
import { api } from '@/lib/client/api';
import { useApp } from './Providers';

const S = 52; // kích thước nút nổi
const M = 12; // lề

/**
 * Nút "Ghi nhanh" kéo thả được. Thả tay thì trượt theo quán tính, chạm mép thì nảy,
 * cuối cùng hít vào cạnh gần nhất bằng lò xo (Popmotion). Bấm vào để mở ô ghi chú.
 */
export default function QuickNote() {
  const { tr } = useApp();
  const btn = useRef<HTMLButtonElement>(null);
  const pos = useRef({ x: 0, y: 0 });
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [p, setP] = useState({ x: 0, y: 0 });
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const run = useRef<{ stop: () => void }[]>([]);
  const [mobile, setMobile] = useState(false);

  const bounds = () => ({ maxX: window.innerWidth - S - M, maxY: window.innerHeight - S - M });
  const place = useCallback((x: number, y: number) => {
    pos.current = { x, y };
    if (btn.current) btn.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }, []);
  const stopAll = () => {
    run.current.forEach((a) => a.stop());
    run.current = [];
  };

  useEffect(() => {
    const { maxX, maxY } = bounds();
    let x = maxX;
    let y = Math.round(window.innerHeight * 0.6);
    try {
      const s = JSON.parse(localStorage.getItem('bc_fab') || 'null');
      if (s && typeof s.x === 'number') {
        x = clamp(M, maxX, s.x);
        y = clamp(M, maxY, s.y);
      }
      setText(localStorage.getItem('bc_quicknote') || '');
    } catch {
      /* bỏ qua */
    }
    setMounted(true);
    place(x, y);
    setP({ x, y });
  }, [place]);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const f = () => setMobile(mq.matches);
    f();
    mq.addEventListener('change', f);
    const o = () => setOpen(true);
    window.addEventListener('bc-quicknote-open', o);
    return () => { mq.removeEventListener('change', f); window.removeEventListener('bc-quicknote-open', o); };
  }, []);

  useEffect(() => {
    const onResize = () => {
      const { maxX, maxY } = bounds();
      place(clamp(M, maxX, pos.current.x), clamp(M, maxY, pos.current.y));
      setP({ ...pos.current });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [place]);

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem('bc_quicknote', text);
      } catch {
        /* bỏ qua */
      }
    }, 300);
    return () => clearTimeout(t);
  }, [text]);

  const drag = useRef<{ id: number; sx: number; sy: number; ox: number; oy: number; moved: boolean; last: { x: number; y: number; t: number }[] } | null>(null);

  const onDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    stopAll();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: pos.current.x, oy: pos.current.y, moved: false, last: [{ x: e.clientX, y: e.clientY, t: performance.now() }] };
  };
  const onMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    d.moved = true;
    place(d.ox + dx, d.oy + dy);
    d.last.push({ x: e.clientX, y: e.clientY, t: performance.now() });
    if (d.last.length > 5) d.last.shift();
  };
  const finish = (x: number, y: number) => {
    try {
      localStorage.setItem('bc_fab', JSON.stringify({ x, y }));
    } catch {
      /* bỏ qua */
    }
    setP({ x, y });
  };
  const onUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved) {
      setOpen((o) => !o);
      return;
    }
    const a = d.last[0];
    const b = d.last[d.last.length - 1];
    const dt = Math.max(16, b.t - a.t);
    const vx = ((b.x - a.x) / dt) * 1000;
    const vy = ((b.y - a.y) / dt) * 1000;
    const { maxX, maxY } = bounds();
    if (reducedMotion()) {
      const x = pos.current.x + S / 2 < window.innerWidth / 2 ? M : maxX;
      place(x, clamp(M, maxY, pos.current.y));
      finish(pos.current.x, pos.current.y);
      return;
    }
    // Quán tính theo trục dọc, nảy lại ở mép; trục ngang trượt rồi hít vào cạnh gần nhất bằng lò xo
    const iy = inertia({ from: pos.current.y, velocity: vy, min: M, max: maxY, power: 0.5, timeConstant: 500, bounceStiffness: 400, bounceDamping: 18, onUpdate: (v: number) => place(pos.current.x, v) });
    const target = pos.current.x + vx * 0.25;
    const edge = target + S / 2 < window.innerWidth / 2 ? M : maxX;
    const sx = animate({
      from: pos.current.x,
      to: edge,
      type: 'spring',
      velocity: vx,
      stiffness: 170,
      damping: 15,
      restDelta: 0.5,
      onUpdate: (v: number) => place(v, pos.current.y),
      onComplete: () => finish(pos.current.x, pos.current.y),
    });
    run.current = [iy as { stop: () => void }, sx];
  };

  const flash = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(''), 1800);
  };
  const copy = async () => {
    await navigator.clipboard.writeText(text).catch(() => {});
    flash(tr('Đã chép', 'Copied'));
  };
  const toNotebook = async () => {
    const t = text.trim();
    if (!t) return;
    const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
    try {
      await api('/api/life', { body: { kind: 'note', title: t.split('\n')[0].slice(0, 80), note: t.slice(0, 2000), due_date: today, repeat: 'none' } });
      setText('');
      flash(tr('Đã lưu vào Sổ tay', 'Saved to Notebook'));
    } catch (e: any) {
      flash(e?.message || tr('Không lưu được', 'Could not save'));
    }
  };

  if (!mounted) return null;
  const W = typeof window !== 'undefined' ? window.innerWidth : 1000;
  const H = typeof window !== 'undefined' ? window.innerHeight : 800;
  const pw = Math.min(320, W - 2 * M);
  const left = clamp(M, W - pw - M, p.x + S - pw);
  const below = p.y < H / 2;
  const top = below ? p.y + S + 8 : Math.max(M, p.y - 252);

  return (
    <div className="hide-in-focus">
      <button
        ref={btn}
        hidden={mobile}
        aria-label={tr('Ghi nhanh (kéo để di chuyển)', 'Quick note (drag to move)')}
        title={tr('Ghi nhanh: bấm để mở, kéo để di chuyển', 'Quick note: click to open, drag to move')}
        className="fixed left-0 top-0 z-40 flex touch-none select-none items-center justify-center rounded-full border border-line bg-surface text-primary shadow-lg"
        style={{ width: S, height: S, willChange: 'transform' }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        {open ? <X size={20} strokeWidth={1.75} /> : <NotebookPen size={20} strokeWidth={1.75} />}
      </button>
      {open && (
        <div className="fixed z-40 rounded-2xl border border-line bg-surface p-3 shadow-xl" style={mobile ? { left: M, top: 64, width: W - 2 * M } : { left, top, width: pw }}>
          <textarea autoFocus className="input h-36 resize-none text-sm leading-6" maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder={tr('Ghi nhanh ý nghĩ, tự lưu trên máy…', 'Jot something down, autosaved on this device…')} />
          <div className="mt-2 flex items-center gap-1.5">
            <button className="btn-primary !h-8 !px-3 !text-xs" onClick={toNotebook} disabled={!text.trim()}>
              {tr('Lưu vào Sổ tay', 'Save to Notebook')}
            </button>
            <button className="icon-btn" onClick={copy} disabled={!text} aria-label={tr('Sao chép', 'Copy')}>
              <Copy size={15} strokeWidth={1.5} />
            </button>
            <button className="icon-btn" onClick={() => setText('')} disabled={!text} aria-label={tr('Xóa', 'Clear')}>
              <Trash2 size={15} strokeWidth={1.5} />
            </button>
            <span className="ml-auto flex items-center gap-1 text-[11px] text-ok">{msg && <><Check size={12} /> {msg}</>}</span>
          </div>
        </div>
      )}
    </div>
  );
}
