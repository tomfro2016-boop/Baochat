// Lõi của trình thiết kế (Đợt 29): kiểu dữ liệu, hình học, căn chỉnh, bắt dính, bọc chữ, đổi khổ, đọc kết quả AI.
// Thuần hàm, không phụ thuộc trình duyệt nên kiểm thử được bằng `npx tsx scripts/test-design.ts`.

export type Shadow = { color: string; blur: number; x: number; y: number };
export type Fill = { type: 'solid'; color: string } | { type: 'gradient'; from: string; to: string; angle: number };
type Base = { id: string; name: string; x: number; y: number; w: number; h: number; rot: number; opacity: number; locked?: boolean; hidden?: boolean; shadow?: Shadow };
export type TextLayer = Base & { type: 'text'; text: string; font: string; size: number; weight: number; italic?: boolean; color: string; align: 'left' | 'center' | 'right'; lh: number; ls: number; upper?: boolean };
export type ShapeKind = 'rect' | 'ellipse' | 'triangle' | 'star' | 'line';
export type ShapeLayer = Base & { type: 'shape'; shape: ShapeKind; fill: Fill; stroke: string; sw: number; radius: number };
export type ImageLayer = Base & { type: 'image'; img: string; fit: 'cover' | 'contain' | 'fill'; radius: number; flipX?: boolean };
export type Layer = TextLayer | ShapeLayer | ImageLayer;
export type Design = { v: 1; id: string; name: string; w: number; h: number; bg: Fill; layers: Layer[]; images: Record<string, string>; createdAt: number; updatedAt: number };

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const round = (n: number, d = 1) => { const k = 10 ** d; return Math.round(n * k) / k; };

export const FORMATS: { id: string; vi: string; en: string; w: number; h: number }[] = [
  { id: 'ig', vi: 'Bài Instagram', en: 'Instagram post', w: 1080, h: 1080 },
  { id: 'ig-portrait', vi: 'Instagram dọc', en: 'Instagram portrait', w: 1080, h: 1350 },
  { id: 'story', vi: 'Story / Reels', en: 'Story / Reels', w: 1080, h: 1920 },
  { id: 'fb', vi: 'Bài Facebook', en: 'Facebook post', w: 1200, h: 630 },
  { id: 'fb-cover', vi: 'Ảnh bìa Facebook', en: 'Facebook cover', w: 1640, h: 624 },
  { id: 'yt', vi: 'Thumbnail YouTube', en: 'YouTube thumbnail', w: 1280, h: 720 },
  { id: 'a4', vi: 'Poster A4', en: 'A4 poster', w: 1240, h: 1754 },
  { id: 'logo', vi: 'Logo', en: 'Logo', w: 1000, h: 1000 },
  { id: 'card', vi: 'Danh thiếp', en: 'Business card', w: 1050, h: 600 },
  { id: 'banner', vi: 'Banner', en: 'Banner', w: 1500, h: 500 },
];
export const MAX_SIDE = 6000;
export const MIN_SIDE = 64;

export const FONTS: { key: string; label: string }[] = [
  { key: 'sans', label: 'Baochat Sans' },
  { key: 'serif', label: 'Baochat Serif' },
  { key: 'mono', label: 'Baochat Mono' },
  { key: 'Arial', label: 'Arial' },
  { key: 'Georgia', label: 'Georgia' },
  { key: 'Times New Roman', label: 'Times New Roman' },
  { key: 'Trebuchet MS', label: 'Trebuchet MS' },
  { key: 'Verdana', label: 'Verdana' },
  { key: 'Tahoma', label: 'Tahoma' },
  { key: 'Impact', label: 'Impact' },
  { key: 'Courier New', label: 'Courier New' },
  { key: 'Brush Script MT', label: 'Brush Script' },
];
export const FONT_KEYS = FONTS.map((f) => f.key);

/* ---------- tạo đối tượng ---------- */
export const solid = (color: string): Fill => ({ type: 'solid', color });
export function newDesign(name: string, w: number, h: number): Design {
  const t = Date.now();
  return { v: 1, id: uid(), name, w, h, bg: solid('#FFFFFF'), layers: [], images: {}, createdAt: t, updatedAt: t };
}
const base = (name: string, x: number, y: number, w: number, h: number): Base => ({ id: uid(), name, x, y, w, h, rot: 0, opacity: 1 });
export function mkText(text: string, o: Partial<TextLayer> & { x: number; y: number; w: number }): TextLayer {
  const size = o.size ?? 64;
  const lh = o.lh ?? 1.2;
  const lines = Math.max(1, text.split('\n').length);
  return { ...base(o.name ?? 'Chữ', o.x, o.y, o.w, o.h ?? Math.ceil(lines * size * lh)), type: 'text', text, font: 'sans', size, weight: 600, color: '#111111', align: 'left', lh, ls: 0, ...o } as TextLayer;
}
export function mkShape(shape: ShapeKind, o: Partial<ShapeLayer> & { x: number; y: number; w: number; h: number }): ShapeLayer {
  return { ...base(o.name ?? 'Hình', o.x, o.y, o.w, o.h), type: 'shape', shape, fill: solid('#C2562E'), stroke: '#000000', sw: 0, radius: 0, ...o } as ShapeLayer;
}
export function mkImage(img: string, o: Partial<ImageLayer> & { x: number; y: number; w: number; h: number }): ImageLayer {
  return { ...base(o.name ?? 'Ảnh', o.x, o.y, o.w, o.h), type: 'image', img, fit: 'cover', radius: 0, ...o } as ImageLayer;
}

/* ---------- hình học ---------- */
export type Pt = { x: number; y: number };
export const rot = (p: Pt, deg: number): Pt => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return { x: p.x * c - p.y * s, y: p.x * s + p.y * c }; };
export const centerOf = (l: { x: number; y: number; w: number; h: number }): Pt => ({ x: l.x + l.w / 2, y: l.y + l.h / 2 });
export function corners(l: Layer): Pt[] {
  const c = centerOf(l);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => { const r = rot({ x: (sx * l.w) / 2, y: (sy * l.h) / 2 }, l.rot); return { x: c.x + r.x, y: c.y + r.y }; });
}
export type Box = { x: number; y: number; w: number; h: number };
export function aabb(layers: Layer[]): Box | null {
  if (!layers.length) return null;
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const l of layers) for (const p of corners(l)) { x1 = Math.min(x1, p.x); y1 = Math.min(y1, p.y); x2 = Math.max(x2, p.x); y2 = Math.max(y2, p.y); }
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}
/** Điểm (px,py) trong hệ trang có nằm trong lớp (đã xoay) không. Đường kẻ mỏng được nới vùng chạm. */
export function hitTest(l: Layer, px: number, py: number, pad = 0): boolean {
  const c = centerOf(l);
  const p = rot({ x: px - c.x, y: py - c.y }, -l.rot);
  const extra = l.type === 'shape' && l.shape === 'line' ? Math.max(8, l.sw) : 0;
  const hh = l.type === 'shape' && l.shape === 'line' ? Math.max(l.h, 0) / 2 + extra : l.h / 2 + pad;
  return Math.abs(p.x) <= l.w / 2 + pad && Math.abs(p.y) <= hh;
}
export function pickTop(layers: Layer[], px: number, py: number): Layer | null {
  for (let i = layers.length - 1; i >= 0; i--) { const l = layers[i]; if (!l.hidden && !l.locked && hitTest(l, px, py)) return l; }
  return null;
}
export function inRect(l: Layer, r: Box): boolean {
  const b = aabb([l])!;
  return b.x < r.x + r.w && b.x + b.w > r.x && b.y < r.y + r.h && b.y + b.h > r.y;
}

/* ---------- đổi cỡ bằng tay nắm (giữ cố định điểm đối diện) ---------- */
export type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
const HV: Record<Handle, [number, number]> = { nw: [-1, -1], n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0] };
export function resizeBox(l: Box & { rot: number }, handle: Handle, dx: number, dy: number, o: { keepRatio?: boolean; min?: number } = {}): Box {
  const [hx, hy] = HV[handle];
  const min = o.min ?? 8;
  const d = rot({ x: dx, y: dy }, -l.rot);
  let w = l.w + hx * d.x, h = l.h + hy * d.y;
  if (o.keepRatio && hx !== 0 && hy !== 0) {
    const s = Math.max(w / l.w, h / l.h);
    w = l.w * s; h = l.h * s;
  }
  w = Math.max(min, w); h = Math.max(min, h);
  const c0 = centerOf(l);
  const anchorOld = rot({ x: -hx * l.w / 2, y: -hy * l.h / 2 }, l.rot);
  const anchorW = { x: c0.x + anchorOld.x, y: c0.y + anchorOld.y };
  const anchorNew = rot({ x: -hx * w / 2, y: -hy * h / 2 }, l.rot);
  const cx = anchorW.x - anchorNew.x, cy = anchorW.y - anchorNew.y;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

/* ---------- bắt dính và đường gióng ---------- */
export type Guide = { axis: 'x' | 'y'; pos: number };
export function snapMove(box: Box, others: Box[], pageW: number, pageH: number, threshold: number): { dx: number; dy: number; guides: Guide[] } {
  const xs = [0, pageW / 2, pageW], ys = [0, pageH / 2, pageH];
  for (const o of others) { xs.push(o.x, o.x + o.w / 2, o.x + o.w); ys.push(o.y, o.y + o.h / 2, o.y + o.h); }
  const mine = (b: Box, ax: 'x' | 'y') => (ax === 'x' ? [b.x, b.x + b.w / 2, b.x + b.w] : [b.y, b.y + b.h / 2, b.y + b.h]);
  const best = (vals: number[], targets: number[]) => {
    let bd = Infinity, bt = 0;
    for (const v of vals) for (const t of targets) { const d = t - v; if (Math.abs(d) < Math.abs(bd)) { bd = d; bt = t; } }
    return Math.abs(bd) <= threshold ? { d: bd, t: bt } : null;
  };
  const sx = best(mine(box, 'x'), xs), sy = best(mine(box, 'y'), ys);
  const guides: Guide[] = [];
  if (sx) guides.push({ axis: 'x', pos: sx.t });
  if (sy) guides.push({ axis: 'y', pos: sy.t });
  return { dx: sx?.d ?? 0, dy: sy?.d ?? 0, guides };
}

/* ---------- căn chỉnh ---------- */
export type AlignKind = 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom';
export function alignLayers(layers: Layer[], ids: string[], kind: AlignKind, pageW: number, pageH: number): Layer[] {
  const sel = layers.filter((l) => ids.includes(l.id));
  if (!sel.length) return layers;
  const ref: Box = sel.length === 1 ? { x: 0, y: 0, w: pageW, h: pageH } : aabb(sel)!;
  return layers.map((l) => {
    if (!ids.includes(l.id)) return l;
    const b = aabb([l])!;
    let dx = 0, dy = 0;
    if (kind === 'left') dx = ref.x - b.x;
    if (kind === 'right') dx = ref.x + ref.w - (b.x + b.w);
    if (kind === 'hcenter') dx = ref.x + ref.w / 2 - (b.x + b.w / 2);
    if (kind === 'top') dy = ref.y - b.y;
    if (kind === 'bottom') dy = ref.y + ref.h - (b.y + b.h);
    if (kind === 'vcenter') dy = ref.y + ref.h / 2 - (b.y + b.h / 2);
    return { ...l, x: l.x + dx, y: l.y + dy };
  });
}
export function distributeLayers(layers: Layer[], ids: string[], axis: 'h' | 'v'): Layer[] {
  const sel = layers.filter((l) => ids.includes(l.id));
  if (sel.length < 3) return layers;
  const key = axis === 'h' ? 'x' : 'y', size = axis === 'h' ? 'w' : 'h';
  const items = sel.map((l) => ({ l, b: aabb([l])! })).sort((a, b) => a.b[key] - b.b[key]);
  const first = items[0].b, last = items[items.length - 1].b;
  const total = items.reduce((a, i) => a + i.b[size], 0);
  const gap = (last[key] + last[size] - first[key] - total) / (items.length - 1);
  const move = new Map<string, number>();
  let pos = first[key];
  for (const i of items) { move.set(i.l.id, pos - i.b[key]); pos += i.b[size] + gap; }
  return layers.map((l) => (move.has(l.id) ? { ...l, [key]: (l as any)[key] + move.get(l.id)! } as Layer : l));
}

/* ---------- thứ tự lớp ---------- */
export function reorder(layers: Layer[], ids: string[], how: 'front' | 'back' | 'forward' | 'backward'): Layer[] {
  const set = new Set(ids);
  const sel = layers.filter((l) => set.has(l.id));
  const rest = layers.filter((l) => !set.has(l.id));
  if (how === 'front') return [...rest, ...sel];
  if (how === 'back') return [...sel, ...rest];
  const out = [...layers];
  if (how === 'forward') for (let i = out.length - 2; i >= 0; i--) { if (set.has(out[i].id) && !set.has(out[i + 1].id)) [out[i], out[i + 1]] = [out[i + 1], out[i]]; }
  else for (let i = 1; i < out.length; i++) { if (set.has(out[i].id) && !set.has(out[i - 1].id)) [out[i], out[i - 1]] = [out[i - 1], out[i]]; }
  return out;
}

/* ---------- chữ ---------- */
export type Measure = (s: string) => number;
/** Bọc chữ theo bề rộng; giữ xuống dòng thủ công; từ quá dài được bẻ theo ký tự. */
export function wrapText(text: string, maxW: number, measure: Measure): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    if (para === '') { out.push(''); continue; }
    let line = '';
    for (const word of para.split(/(\s+)/)) {
      if (word === '') continue;
      const test = line + word;
      if (measure(test.trimEnd()) <= maxW || line === '') {
        if (measure(word.trim()) > maxW && line === '') {
          let chunk = '';
          for (const ch of word) { if (measure(chunk + ch) > maxW && chunk) { out.push(chunk); chunk = ch; } else chunk += ch; }
          line = chunk;
        } else line = test;
      } else { out.push(line.trimEnd()); line = word.trimStart(); }
    }
    out.push(line.trimEnd());
  }
  return out;
}
export const textHeight = (lines: number, size: number, lh: number) => Math.ceil(Math.max(1, lines) * size * lh);

/* ---------- đổi khổ giấy ---------- */
export function resizeDesign(d: Design, nw: number, nh: number): Design {
  const s = Math.min(nw / d.w, nh / d.h);
  const ox = (nw - d.w * s) / 2, oy = (nh - d.h * s) / 2;
  const layers = d.layers.map((l): Layer => {
    const c = centerOf(l);
    const ncx = ox + c.x * s, ncy = oy + c.y * s, w = l.w * s, h = l.h * s;
    const b = { ...l, x: ncx - w / 2, y: ncy - h / 2, w, h };
    if (b.type === 'text') b.size = b.size * s;
    if (b.type === 'shape') { b.sw = b.sw * s; b.radius = b.radius * s; }
    if (b.type === 'image') b.radius = b.radius * s;
    if (b.shadow) b.shadow = { ...b.shadow, blur: b.shadow.blur * s, x: b.shadow.x * s, y: b.shadow.y * s };
    return b;
  });
  return { ...d, w: nw, h: nh, layers, updatedAt: Date.now() };
}

/* ---------- AI: đọc kết quả ---------- */
const HEX = /^#[0-9a-fA-F]{6}$/;
const col = (v: unknown, d: string) => (typeof v === 'string' && HEX.test(v) ? v : d);
const num = (v: unknown, d: number, a: number, b: number) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : d);

/** Chuyển JSON do AI sinh (toạ độ theo % trang) thành lớp hợp lệ. Bỏ mọi trường lạ, cắt về khoảng cho phép. */
export function sanitizeAiDesign(raw: any, w: number, h: number): { name: string; bg: Fill; layers: Layer[] } {
  if (!raw || typeof raw !== 'object') throw new Error('Không có dữ liệu thiết kế');
  const bgRaw = raw.bg;
  const bg: Fill = bgRaw?.type === 'gradient' ? { type: 'gradient', from: col(bgRaw.from, '#FFFFFF'), to: col(bgRaw.to, '#EEEEEE'), angle: num(bgRaw.angle, 135, 0, 360) } : solid(col(bgRaw?.color, '#FFFFFF'));
  const list = Array.isArray(raw.layers) ? raw.layers.slice(0, 40) : [];
  const layers: Layer[] = [];
  for (const it of list) {
    if (!it || typeof it !== 'object') continue;
    const x = (num(it.x, 0, -20, 120) / 100) * w, y = (num(it.y, 0, -20, 120) / 100) * h, lw = (num(it.w, 20, 1, 150) / 100) * w;
    if (it.type === 'text' && typeof it.text === 'string' && it.text.trim()) {
      const size = (num(it.size, 5, 1, 40) / 100) * w;
      const font = FONT_KEYS.includes(it.font) ? it.font : 'sans';
      const text = it.text.slice(0, 400);
      layers.push(mkText(text, { x, y, w: lw, size, font, weight: num(it.weight, 600, 300, 900) >= 700 ? 800 : num(it.weight, 600, 300, 900) >= 500 ? 600 : 400, color: col(it.color, '#111111'), align: ['left', 'center', 'right'].includes(it.align) ? it.align : 'left', lh: num(it.lh, 1.2, 0.9, 2), upper: !!it.upper }));
    } else if (it.type === 'shape' && ['rect', 'ellipse', 'triangle', 'star', 'line'].includes(it.shape)) {
      const lh = (num(it.h, 10, 0, 150) / 100) * h;
      layers.push(mkShape(it.shape, { x, y, w: lw, h: it.shape === 'line' ? 0 : Math.max(2, lh), fill: it.gradient ? { type: 'gradient', from: col(it.gradient.from, '#C2562E'), to: col(it.gradient.to, '#E0A030'), angle: num(it.gradient.angle, 135, 0, 360) } : solid(col(it.fill, '#C2562E')), stroke: col(it.stroke, '#000000'), sw: (num(it.sw, 0, 0, 20) / 100) * w, radius: (num(it.radius, 0, 0, 50) / 100) * Math.min(lw, lh || lw), opacity: num(it.opacity, 1, 0, 1) }));
    }
  }
  if (!layers.length) throw new Error('AI không tạo được phần tử nào');
  return { name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 60) : 'Thiết kế AI', bg, layers };
}

export function extractJson(text: string): unknown {
  const t = text.replace(/```(?:json)?/gi, '');
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('Không thấy JSON trong phản hồi');
  return JSON.parse(t.slice(a, b + 1));
}

/* ---------- nhập thiết kế từ tệp JSON ---------- */
const FILL = (f: any, d: Fill): Fill => (f?.type === 'gradient' ? { type: 'gradient', from: typeof f.from === 'string' ? f.from.slice(0, 30) : '#FFFFFF', to: typeof f.to === 'string' ? f.to.slice(0, 30) : '#EEEEEE', angle: num(f.angle, 135, 0, 360) } : f?.type === 'solid' && typeof f.color === 'string' ? solid(f.color.slice(0, 30)) : d);
/** Đọc tệp thiết kế do người dùng nhập: chỉ giữ các trường đã biết, ép về giá trị hợp lệ, cấp id mới. */
export function importDesign(raw: any): Design {
  if (!raw || typeof raw !== 'object' || raw.v !== 1 || !Array.isArray(raw.layers)) throw new Error('Đây không phải tệp thiết kế của Baochat');
  const t = Date.now();
  const images: Record<string, string> = {};
  if (raw.images && typeof raw.images === 'object') for (const [k, v] of Object.entries(raw.images)) if (typeof v === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,/.test(v) && v.length < 14_000_000) images[String(k).slice(0, 40)] = v;
  const layers: Layer[] = [];
  for (const it of raw.layers.slice(0, 300) as any[]) {
    if (!it || typeof it !== 'object') continue;
    const b = { id: uid(), name: typeof it.name === 'string' ? it.name.slice(0, 40) : 'Lớp', x: num(it.x, 0, -20000, 20000), y: num(it.y, 0, -20000, 20000), w: num(it.w, 100, 0, 20000), h: num(it.h, 100, 0, 20000), rot: num(it.rot, 0, -360, 360), opacity: num(it.opacity, 1, 0, 1), locked: !!it.locked || undefined, hidden: !!it.hidden || undefined,
      shadow: it.shadow && typeof it.shadow.color === 'string' ? { color: it.shadow.color.slice(0, 30), blur: num(it.shadow.blur, 0, 0, 500), x: num(it.shadow.x, 0, -500, 500), y: num(it.shadow.y, 0, -500, 500) } : undefined };
    if (it.type === 'text' && typeof it.text === 'string') layers.push({ ...b, type: 'text', text: it.text.slice(0, 5000), font: FONT_KEYS.includes(it.font) ? it.font : 'sans', size: num(it.size, 48, 1, 2000), weight: num(it.weight, 500, 100, 900), italic: !!it.italic || undefined, color: typeof it.color === 'string' ? it.color.slice(0, 30) : '#111111', align: ['left', 'center', 'right'].includes(it.align) ? it.align : 'left', lh: num(it.lh, 1.2, 0.5, 4), ls: num(it.ls, 0, -50, 200), upper: !!it.upper || undefined });
    else if (it.type === 'shape' && ['rect', 'ellipse', 'triangle', 'star', 'line'].includes(it.shape)) layers.push({ ...b, type: 'shape', shape: it.shape, fill: FILL(it.fill, solid('#C2562E')), stroke: typeof it.stroke === 'string' ? it.stroke.slice(0, 30) : '#000000', sw: num(it.sw, 0, 0, 500), radius: num(it.radius, 0, 0, 5000) });
    else if (it.type === 'image' && typeof it.img === 'string' && images[it.img]) layers.push({ ...b, type: 'image', img: it.img, fit: ['cover', 'contain', 'fill'].includes(it.fit) ? it.fit : 'cover', radius: num(it.radius, 0, 0, 5000), flipX: !!it.flipX || undefined });
  }
  return { v: 1, id: uid(), name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 60) : 'Thiết kế nhập', w: Math.round(num(raw.w, 1080, MIN_SIDE, MAX_SIDE)), h: Math.round(num(raw.h, 1080, MIN_SIDE, MAX_SIDE)), bg: FILL(raw.bg, solid('#FFFFFF')), layers, images, createdAt: t, updatedAt: t };
}
