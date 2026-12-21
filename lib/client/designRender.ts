// Vẽ thiết kế lên canvas. Dùng chung cho màn hình soạn, ảnh thu nhỏ và xuất file nên hình xuất ra giống hệt hình đang thấy.
import { wrapText, type Design, type Fill, type ImageLayer, type Layer, type ShapeLayer, type TextLayer } from '@/lib/design';

export type Imgs = Map<string, CanvasImageSource & { width: number; height: number }>;
export type RenderOpts = { scale: number; images: Imgs; skip?: Set<string>; transparent?: boolean };

const CSS_VAR: Record<string, string> = { sans: '--font-sans', serif: '--font-serif', mono: '--font-mono' };
const GENERIC: Record<string, string> = { Georgia: 'serif', 'Times New Roman': 'serif', 'Courier New': 'monospace', 'Brush Script MT': 'cursive' };

export function fontStack(key: string): string {
  const v = CSS_VAR[key];
  if (v) {
    const s = getComputedStyle(document.documentElement).getPropertyValue(v).trim();
    if (s) return s;
    return key === 'serif' ? 'Georgia, serif' : key === 'mono' ? 'monospace' : 'system-ui, sans-serif';
  }
  return `"${key}", ${GENERIC[key] || 'sans-serif'}`;
}
export const fontCss = (l: TextLayer) => `${l.italic ? 'italic ' : ''}${l.weight} ${l.size}px ${fontStack(l.font)}`;

let measureCtx: CanvasRenderingContext2D | null = null;
const mctx = () => (measureCtx ??= document.createElement('canvas').getContext('2d')!);

/** Các dòng sau khi bọc chữ theo bề rộng của lớp. */
export function textLines(l: TextLayer, ctx: CanvasRenderingContext2D = mctx()): string[] {
  ctx.font = fontCss(l);
  if ('letterSpacing' in ctx) (ctx as any).letterSpacing = `${l.ls}px`;
  const src = l.upper ? l.text.toUpperCase() : l.text;
  return wrapText(src, l.w, (s) => ctx.measureText(s).width);
}
/** Chiều cao lớp chữ khi tự co giãn theo nội dung. */
export const fitTextHeight = (l: TextLayer) => Math.ceil(Math.max(1, textLines(l).length) * l.size * l.lh);

function gradient(ctx: CanvasRenderingContext2D, f: Extract<Fill, { type: 'gradient' }>, x: number, y: number, w: number, h: number) {
  const a = ((f.angle - 90) * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a);
  const L = (Math.abs(w * dx) + Math.abs(h * dy)) / 2, cx = x + w / 2, cy = y + h / 2;
  const g = ctx.createLinearGradient(cx - dx * L, cy - dy * L, cx + dx * L, cy + dy * L);
  g.addColorStop(0, f.from); g.addColorStop(1, f.to);
  return g;
}
const paint = (ctx: CanvasRenderingContext2D, f: Fill, x: number, y: number, w: number, h: number) => (f.type === 'solid' ? f.color : gradient(ctx, f, x, y, w, h));

function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k); ctx.arcTo(x + w, y + h, x, y + h, k); ctx.arcTo(x, y + h, x, y, k); ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}
function starPath(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 1 : 0.42, a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = (Math.cos(a) * r * w) / 2, py = (Math.sin(a) * r * h) / 2;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawShape(ctx: CanvasRenderingContext2D, l: ShapeLayer) {
  const { w, h } = l, x = -w / 2, y = -h / 2;
  if (l.shape === 'line') {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + w, 0);
    ctx.lineWidth = Math.max(1, l.sw || 4); ctx.lineCap = 'round';
    ctx.strokeStyle = l.fill.type === 'solid' ? l.fill.color : l.stroke; ctx.stroke();
    return;
  }
  if (l.shape === 'rect') rrect(ctx, x, y, w, h, l.radius);
  else if (l.shape === 'ellipse') { ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); }
  else if (l.shape === 'triangle') { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); }
  else starPath(ctx, w, h);
  ctx.fillStyle = paint(ctx, l.fill, x, y, w, h);
  ctx.fill();
  if (l.sw > 0) { ctx.lineWidth = l.sw; ctx.strokeStyle = l.stroke; ctx.lineJoin = 'round'; ctx.stroke(); }
}

function drawText(ctx: CanvasRenderingContext2D, l: TextLayer) {
  ctx.font = fontCss(l);
  if ('letterSpacing' in ctx) (ctx as any).letterSpacing = `${l.ls}px`;
  ctx.fillStyle = l.color; ctx.textBaseline = 'middle'; ctx.textAlign = l.align;
  const lines = textLines(l, ctx);
  const x = l.align === 'left' ? -l.w / 2 : l.align === 'right' ? l.w / 2 : 0;
  lines.forEach((ln, i) => ctx.fillText(ln, x, -l.h / 2 + (i + 0.5) * l.size * l.lh));
}

function drawImage(ctx: CanvasRenderingContext2D, l: ImageLayer, imgs: Imgs) {
  const img = imgs.get(l.img);
  const { w, h } = l, x = -w / 2, y = -h / 2;
  if (!img) { ctx.fillStyle = '#D9D4CA'; rrect(ctx, x, y, w, h, l.radius); ctx.fill(); return; }
  ctx.save();
  if (l.radius > 0) { rrect(ctx, x, y, w, h, l.radius); ctx.clip(); }
  if (l.flipX) ctx.scale(-1, 1);
  const iw = img.width, ih = img.height;
  if (l.fit === 'fill') ctx.drawImage(img, x, y, w, h);
  else if (l.fit === 'contain') { const s = Math.min(w / iw, h / ih); ctx.drawImage(img, -(iw * s) / 2, -(ih * s) / 2, iw * s, ih * s); }
  else { const s = Math.max(w / iw, h / ih), sw = w / s, sh = h / s; ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h); }
  ctx.restore();
}

function drawLayer(ctx: CanvasRenderingContext2D, l: Layer, o: RenderOpts) {
  ctx.save();
  ctx.translate(l.x + l.w / 2, l.y + l.h / 2);
  ctx.rotate((l.rot * Math.PI) / 180);
  ctx.globalAlpha = l.opacity;
  if (l.shadow) { ctx.shadowColor = l.shadow.color; ctx.shadowBlur = l.shadow.blur * o.scale; ctx.shadowOffsetX = l.shadow.x * o.scale; ctx.shadowOffsetY = l.shadow.y * o.scale; }
  if (l.type === 'shape') drawShape(ctx, l);
  else if (l.type === 'text') drawText(ctx, l);
  else drawImage(ctx, l, o.images);
  ctx.restore();
}

export function drawDesign(ctx: CanvasRenderingContext2D, d: Design, o: RenderOpts) {
  ctx.save();
  ctx.scale(o.scale, o.scale);
  if (!o.transparent) { ctx.fillStyle = paint(ctx, d.bg, 0, 0, d.w, d.h); ctx.fillRect(0, 0, d.w, d.h); }
  for (const l of d.layers) if (!l.hidden && !o.skip?.has(l.id)) drawLayer(ctx, l, o);
  ctx.restore();
}

/* ---------- tải ảnh, phông chữ, xuất file ---------- */
const imgCache = new Map<string, Promise<HTMLImageElement>>();
const load = (src: string) => {
  let p = imgCache.get(src);
  if (!p) {
    p = new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('Không đọc được ảnh')); im.src = src; });
    imgCache.set(src, p);
    if (imgCache.size > 60) imgCache.delete(imgCache.keys().next().value!);
  }
  return p;
};
export async function loadImages(d: Design): Promise<Imgs> {
  const m: Imgs = new Map();
  await Promise.all(Object.entries(d.images).map(async ([k, src]) => { try { m.set(k, await load(src)); } catch { /* ảnh hỏng: vẽ ô xám */ } }));
  return m;
}
export async function ensureFonts(d: Design) {
  const jobs = new Set<string>();
  for (const l of d.layers) if (l.type === 'text') jobs.add(`${l.italic ? 'italic ' : ''}${l.weight} 32px ${fontStack(l.font)}`);
  await Promise.all([...jobs].map((f) => document.fonts.load(f, 'Aàáảãạăắằẳẵặâấầẩẫậđeèéẻẽẹêếềểễệ').catch(() => [])));
}

export async function renderToCanvas(d: Design, scale: number, transparent = false): Promise<HTMLCanvasElement> {
  const [imgs] = await Promise.all([loadImages(d), ensureFonts(d)]);
  const c = document.createElement('canvas');
  c.width = Math.round(d.w * scale); c.height = Math.round(d.h * scale);
  drawDesign(c.getContext('2d')!, d, { scale, images: imgs, transparent });
  return c;
}
const toBlob = (c: HTMLCanvasElement, type: string, q?: number) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Không tạo được ảnh'))), type, q));

/** Giới hạn cạnh dài nhất để không vượt khả năng của trình duyệt (khoảng 8000px). */
export const safeScale = (d: Design, want: number) => Math.min(want, 8000 / Math.max(d.w, d.h));
export async function exportPng(d: Design, scale = 1, transparent = false) { return toBlob(await renderToCanvas(d, safeScale(d, scale), transparent), 'image/png'); }
export async function exportJpg(d: Design, scale = 1, q = 0.92) {
  const c = await renderToCanvas(d, safeScale(d, scale), false);
  return toBlob(c, 'image/jpeg', q);
}
export async function thumbnail(d: Design, maxSide = 360): Promise<string> {
  const c = await renderToCanvas(d, maxSide / Math.max(d.w, d.h));
  return c.toDataURL('image/jpeg', 0.7);
}

/** Đọc ảnh người dùng chọn, thu nhỏ còn tối đa 2000px; giữ PNG nếu có thể có nền trong suốt. */
export async function fileToImage(file: File, max = 2000): Promise<{ src: string; w: number; h: number }> {
  if (!file.type.startsWith('image/')) throw new Error('Chỉ nhận tệp ảnh');
  if (file.size > 20 * 1024 * 1024) throw new Error('Ảnh quá lớn (tối đa 20 MB)');
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
  const alpha = file.type === 'image/png' || file.type === 'image/webp' || file.type === 'image/gif';
  return { src: alpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.88), w, h };
}
