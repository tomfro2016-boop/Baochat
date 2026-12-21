'use client';

import { useEffect, useRef, useState } from 'react';
import { aabb, hitTest, inRect, pickTop, resizeBox, snapMove, type Design, type Guide, type Handle, type Layer, type TextLayer } from '@/lib/design';
import { drawDesign, ensureFonts, fitTextHeight, fontStack, type Imgs } from '@/lib/client/designRender';

type Drag =
  | { kind: 'move'; sx: number; sy: number; start: Layer[]; box: { x: number; y: number; w: number; h: number } }
  | { kind: 'resize'; handle: Handle; sx: number; sy: number; start: Layer }
  | { kind: 'rotate'; start: Layer }
  | { kind: 'marquee'; sx: number; sy: number; base: string[] };

const HANDLES: [Handle, string, string][] = [['nw', '-left-1.5 -top-1.5', 'nwse-resize'], ['n', 'left-1/2 -top-1.5 -translate-x-1/2', 'ns-resize'], ['ne', '-right-1.5 -top-1.5', 'nesw-resize'], ['e', '-right-1.5 top-1/2 -translate-y-1/2', 'ew-resize'], ['se', '-bottom-1.5 -right-1.5', 'nwse-resize'], ['s', 'left-1/2 -bottom-1.5 -translate-x-1/2', 'ns-resize'], ['sw', '-bottom-1.5 -left-1.5', 'nesw-resize'], ['w', '-left-1.5 top-1/2 -translate-y-1/2', 'ew-resize']];

export default function Stage(p: {
  design: Design; imgs: Imgs; sel: string[]; setSel: (ids: string[]) => void; zoom: number;
  begin: () => void; live: (fn: (d: Design) => Design) => void; end: () => void; commit: (fn: (d: Design) => Design, key?: string) => void;
  editing: string; setEditing: (id: string) => void;
}) {
  const { design: d, zoom, sel } = p;
  const canvas = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [tick, setTick] = useState(0);

  // phông chữ nạp xong thì vẽ lại
  const fontKey = d.layers.map((l) => (l.type === 'text' ? `${l.font}${l.weight}${l.italic ? 'i' : ''}` : '')).join('|');
  useEffect(() => { let on = true; ensureFonts(d).then(() => on && setTick((t) => t + 1)); return () => { on = false; }; }, [fontKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const k = Math.min(zoom * dpr, 4000 / Math.max(d.w, d.h));
    c.width = Math.round(d.w * k); c.height = Math.round(d.h * k);
    const raf = requestAnimationFrame(() => {
      const ctx = c.getContext('2d')!;
      ctx.clearRect(0, 0, c.width, c.height);
      drawDesign(ctx, d, { scale: k, images: p.imgs, skip: p.editing ? new Set([p.editing]) : undefined });
    });
    return () => cancelAnimationFrame(raf);
  }, [d, p.imgs, zoom, p.editing, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  const toPage = (e: { clientX: number; clientY: number }) => {
    const r = root.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / zoom, y: (e.clientY - r.top) / zoom };
  };
  const selected = d.layers.filter((l) => sel.includes(l.id));
  const movable = selected.filter((l) => !l.locked);

  const down = (e: React.PointerEvent) => {
    if (p.editing || e.button !== 0) return;
    const pt = toPage(e);
    const hit = pickTop(d.layers, pt.x, pt.y);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (hit) {
      let ids = sel;
      if (e.shiftKey) ids = sel.includes(hit.id) ? sel.filter((i) => i !== hit.id) : [...sel, hit.id];
      else if (!sel.includes(hit.id)) ids = [hit.id];
      p.setSel(ids);
      const start = d.layers.filter((l) => ids.includes(l.id) && !l.locked);
      if (!start.length) return;
      p.begin();
      drag.current = { kind: 'move', sx: pt.x, sy: pt.y, start, box: aabb(start)! };
    } else {
      if (!e.shiftKey) p.setSel([]);
      drag.current = { kind: 'marquee', sx: pt.x, sy: pt.y, base: e.shiftKey ? sel : [] };
    }
  };

  const move = (e: React.PointerEvent) => {
    const g = drag.current;
    if (!g) return;
    const pt = toPage(e);
    if (g.kind === 'move') {
      let dx = pt.x - g.sx, dy = pt.y - g.sy;
      if (Math.abs(dx) + Math.abs(dy) < 2 / zoom) return;
      if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
      const ids = new Set(g.start.map((l) => l.id));
      const others = d.layers.filter((l) => !ids.has(l.id) && !l.hidden).map((l) => aabb([l])!);
      const s = e.altKey ? { dx: 0, dy: 0, guides: [] as Guide[] } : snapMove({ ...g.box, x: g.box.x + dx, y: g.box.y + dy }, others, d.w, d.h, 6 / zoom);
      dx += s.dx; dy += s.dy;
      setGuides(s.guides);
      const by = new Map(g.start.map((l) => [l.id, l]));
      p.live((cur) => ({ ...cur, layers: cur.layers.map((l) => { const o = by.get(l.id); return o ? { ...l, x: o.x + dx, y: o.y + dy } : l; }) }));
    } else if (g.kind === 'resize') {
      const dx = pt.x - g.sx, dy = pt.y - g.sy;
      const l0 = g.start;
      const isText = l0.type === 'text';
      const corner = g.handle.length === 2;
      const box = resizeBox(l0, g.handle, dx, dy, { keepRatio: corner && (e.shiftKey || l0.type === 'image' || isText), min: isText ? 20 : 8 });
      p.live((cur) => ({ ...cur, layers: cur.layers.map((l): Layer => {
        if (l.id !== l0.id) return l;
        if (l.type === 'text' && l0.type === 'text') {
          const size = corner ? Math.max(6, l0.size * (box.w / l0.w)) : l0.size;
          const next: TextLayer = { ...l, x: box.x, y: box.y, w: box.w, size };
          return { ...next, h: fitTextHeight(next) };
        }
        return { ...l, x: box.x, y: box.y, w: box.w, h: l.type === 'shape' && l.shape === 'line' ? 0 : box.h };
      }) }));
    } else if (g.kind === 'rotate') {
      const cx = g.start.x + g.start.w / 2, cy = g.start.y + g.start.h / 2;
      let a = (Math.atan2(pt.y - cy, pt.x - cx) * 180) / Math.PI + 90;
      a = ((a % 360) + 360) % 360;
      const snapTo = e.shiftKey ? 15 : 0;
      if (snapTo) a = Math.round(a / snapTo) * snapTo;
      else for (const t of [0, 90, 180, 270, 360]) if (Math.abs(a - t) < 3) a = t % 360;
      p.live((cur) => ({ ...cur, layers: cur.layers.map((l) => (l.id === g.start.id ? { ...l, rot: Math.round(a * 10) / 10 } : l)) }));
    } else {
      const r = { x: Math.min(g.sx, pt.x), y: Math.min(g.sy, pt.y), w: Math.abs(pt.x - g.sx), h: Math.abs(pt.y - g.sy) };
      setMarquee(r);
      p.setSel([...new Set([...g.base, ...d.layers.filter((l) => !l.hidden && !l.locked && inRect(l, r)).map((l) => l.id)])]);
    }
  };
  const up = () => {
    if (drag.current && drag.current.kind !== 'marquee') p.end();
    drag.current = null; setGuides([]); setMarquee(null);
  };

  const startHandle = (e: React.PointerEvent, handle: Handle | 'rot', l: Layer) => {
    e.stopPropagation();
    root.current!.setPointerCapture(e.pointerId);
    const pt = toPage(e);
    p.begin();
    drag.current = handle === 'rot' ? { kind: 'rotate', start: l } : { kind: 'resize', handle, sx: pt.x, sy: pt.y, start: l };
  };

  const single = movable.length === 1 && selected.length === 1 ? movable[0] : null;
  const group = selected.length > 1 ? aabb(selected) : null;
  const edit = p.editing ? (d.layers.find((l) => l.id === p.editing && l.type === 'text') as TextLayer | undefined) : undefined;

  return (
    <div
      ref={root}
      className="relative select-none touch-none shadow-lg"
      style={{ width: d.w * zoom, height: d.h * zoom, cursor: 'default' }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onDoubleClick={(e) => { const pt = toPage(e); const h = pickTop(d.layers, pt.x, pt.y); if (h?.type === 'text') { p.setSel([h.id]); p.setEditing(h.id); } }}
    >
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" style={{ background: 'repeating-conic-gradient(#e5e5e5 0% 25%, #fff 0% 50%) 50% / 20px 20px' }} />

      {/* đường gióng khi kéo */}
      {guides.map((g, i) => <div key={i} className="pointer-events-none absolute bg-[#F43F5E]" style={g.axis === 'x' ? { left: g.pos * zoom, top: 0, width: 1, height: '100%' } : { top: g.pos * zoom, left: 0, height: 1, width: '100%' }} />)}

      {/* viền các lớp đang chọn */}
      {selected.map((l) => (
        <div key={l.id} className={`pointer-events-none absolute border ${l.locked ? 'border-dashed border-muted' : 'border-primary'}`} style={{ left: l.x * zoom, top: l.y * zoom, width: l.w * zoom, height: Math.max(l.h * zoom, 2), transform: `rotate(${l.rot}deg)` }}>
          {single && l.id === single.id && !p.editing && (
            <>
              {HANDLES.filter(([h]) => !(l.type === 'shape' && l.shape === 'line' && (h === 'n' || h === 's' || h.length === 2))).map(([h, pos, cur]) => (
                <span key={h} onPointerDown={(e) => startHandle(e, h, l)} className={`pointer-events-auto absolute h-3 w-3 rounded-sm border-2 border-primary bg-white ${pos}`} style={{ cursor: cur }} />
              ))}
              <span onPointerDown={(e) => startHandle(e, 'rot', l)} className="pointer-events-auto absolute left-1/2 -top-8 h-5 w-5 -translate-x-1/2 cursor-grab rounded-full border-2 border-primary bg-white" title="Xoay" />
              <span className="pointer-events-none absolute left-1/2 -top-3 h-3 w-px -translate-x-1/2 bg-primary" />
            </>
          )}
        </div>
      ))}
      {group && <div className="pointer-events-none absolute border border-dashed border-primary" style={{ left: group.x * zoom, top: group.y * zoom, width: group.w * zoom, height: group.h * zoom }} />}
      {marquee && <div className="pointer-events-none absolute border border-primary bg-primary/10" style={{ left: marquee.x * zoom, top: marquee.y * zoom, width: marquee.w * zoom, height: marquee.h * zoom }} />}

      {edit && (
        <textarea
          autoFocus
          className="absolute resize-none overflow-hidden whitespace-pre-wrap bg-transparent outline outline-2 outline-primary"
          style={{ left: edit.x * zoom, top: edit.y * zoom, width: edit.w * zoom, height: edit.h * zoom, transform: `rotate(${edit.rot}deg)`, fontFamily: fontStack(edit.font), fontSize: edit.size * zoom, fontWeight: edit.weight, fontStyle: edit.italic ? 'italic' : 'normal', lineHeight: edit.lh, letterSpacing: edit.ls * zoom, textAlign: edit.align, color: edit.color, textTransform: edit.upper ? 'uppercase' : 'none', padding: 0, margin: 0, border: 0, opacity: edit.opacity }}
          value={edit.text}
          onChange={(e) => { const text = e.target.value; p.live((cur) => ({ ...cur, layers: cur.layers.map((l) => (l.id === edit.id && l.type === 'text' ? { ...l, text, h: fitTextHeight({ ...l, text }) } : l)) })); }}
          onFocus={() => p.begin()}
          onBlur={() => { p.end(); const cur = d.layers.find((l) => l.id === edit.id); if (cur?.type === 'text' && !cur.text.trim()) p.commit((x) => ({ ...x, layers: x.layers.filter((l) => l.id !== edit.id) })); p.setEditing(''); }}
          onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') (e.target as HTMLTextAreaElement).blur(); }}
          onPointerDown={(e) => e.stopPropagation()}
        />
      )}
    </div>
  );
}
export { hitTest };
