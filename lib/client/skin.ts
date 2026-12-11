import { FX, fxCss, type FxMeta } from './skinfx';
import { getNoelPref, noelState } from './noel';

// Giao diện tổng thể: lưu cục bộ trên thiết bị (localStorage), không gọi máy chủ, không tốn token.
export type Vars = { bg: string; surface: string; surface2: string; line: string; ink: string; muted: string; primary: string; accent: string; onPrimary: string };
export type Skin = { id: string; name: string; desc: string; light: Vars; dark: Vars; serif?: boolean; mono?: boolean; radius?: number; until?: string; layers: { id: string; label: string }[]; tints: { id: string; label: string; color: string }[] };
export type SkinOpts = { primary?: string; radius?: number; font?: 'default' | 'serif' | 'mono'; pattern?: 'none' | 'dots' | 'grid'; layers?: Record<string, boolean>; tint?: string; density?: 1 | 2 | 3; speed?: 1 | 2 | 3; glass?: boolean; shadow?: 'flat' | 'soft' | 'deep' };
export type SkinPref = { id: string; custom?: { name: string; vars: Vars; hasImg: boolean; dim: number } };

export const SKIN_EVENT = 'bc-skin-change';
const KEY = 'bc_skin';
const IMG = 'bc_skin_img';

const v = (bg: string, surface: string, surface2: string, line: string, ink: string, muted: string, primary: string, accent: string, onPrimary = '255 255 255'): Vars => ({ bg, surface, surface2, line, ink, muted, primary, accent, onPrimary });

// Các giao diện do nhà xuất bản (Baochat) phát hành. Thêm giao diện mới = thêm một mục vào đây.
export const SKINS: Skin[] = [
  {
    id: 'sakura', name: 'Hoa anh đào', desc: 'Hồng phấn dịu, bo tròn mềm mại.', radius: 18,
    layers: [{ id: 'petals', label: 'Cánh hoa rơi' }, { id: 'mist', label: 'Sương hồng' }],
    tints: [{ id: 'pink', label: 'Hồng', color: '#f4a6c0' }, { id: 'white', label: 'Trắng', color: '#fff0f5' }, { id: 'red', label: 'Đỏ', color: '#e0607e' }],
    light: v('253 246 248', '255 251 252', '250 232 238', '240 212 222', '60 36 46', '140 106 118', '214 80 120', '120 170 140'),
    dark: v('28 20 24', '37 27 32', '49 36 43', '72 54 63', '248 236 241', '186 156 168', '236 110 148', '130 190 160'),
  },
  {
    id: 'ocean', name: 'Đại dương', desc: 'Xanh biển mát mắt, nhiều khoảng thở.',
    layers: [{ id: 'bubbles', label: 'Bọt nước nổi lên' }, { id: 'waves', label: 'Sóng ở đáy' }, { id: 'rays', label: 'Tia nắng xuyên nước' }],
    tints: [{ id: 'aqua', label: 'Xanh ngọc', color: '#7fd6f0' }, { id: 'white', label: 'Trắng', color: '#ffffff' }, { id: 'teal', label: 'Lục bảo', color: '#4ad2b8' }],
    light: v('242 248 251', '250 253 254', '226 238 245', '200 220 232', '22 44 60', '90 120 138', '14 120 180', '0 160 150'),
    dark: v('12 22 32', '17 31 44', '24 42 58', '40 64 84', '230 242 250', '140 170 188', '56 160 220', '45 200 180'),
  },
  {
    id: 'forest', name: 'Rừng sâu', desc: 'Xanh lá trầm, ấm áp như ngồi giữa rừng.', serif: true,
    layers: [{ id: 'fireflies', label: 'Đom đóm' }, { id: 'leaves', label: 'Lá rơi' }, { id: 'fog', label: 'Sương mù' }],
    tints: [{ id: 'yellow', label: 'Vàng', color: '#f5e56b' }, { id: 'green', label: 'Xanh lá', color: '#9be86a' }, { id: 'blue', label: 'Xanh lam', color: '#8fd0ff' }],
    light: v('244 247 240', '251 253 248', '230 238 224', '208 220 200', '34 48 32', '104 124 100', '56 122 66', '176 130 50'),
    dark: v('16 24 17', '22 33 23', '30 45 32', '50 70 52', '234 244 230', '150 172 148', '96 178 108', '214 170 80'),
  },
  {
    id: 'terminal', name: 'Terminal', desc: 'Chữ đơn cách, xanh lá trên nền đen, góc vuông.', mono: true, radius: 2,
    layers: [{ id: 'rain', label: 'Mưa mã' }, { id: 'scan', label: 'Đường quét màn hình' }, { id: 'cursor', label: 'Con trỏ nhấp nháy' }],
    tints: [{ id: 'green', label: 'Xanh lá', color: '#33ff66' }, { id: 'amber', label: 'Hổ phách', color: '#ffb000' }, { id: 'cyan', label: 'Xanh lơ', color: '#40e0ff' }],
    light: v('240 244 240', '248 251 248', '226 234 226', '190 206 190', '20 40 24', '80 110 84', '22 130 60', '90 90 90'),
    dark: v('8 12 9', '12 18 13', '18 28 19', '34 56 36', '170 240 180', '100 160 108', '60 220 100', '160 200 160', '5 15 8'),
  },
  {
    id: 'paper', name: 'Giấy cổ', desc: 'Màu giấy ngả vàng, mực nâu, chữ có chân.', serif: true,
    layers: [{ id: 'dust', label: 'Bụi giấy bay' }, { id: 'vignette', label: 'Viền tối cổ điển' }, { id: 'grain', label: 'Vân giấy' }],
    tints: [{ id: 'sepia', label: 'Nâu đất', color: '#a0703c' }, { id: 'gold', label: 'Vàng đồng', color: '#c9a227' }, { id: 'grey', label: 'Xám tro', color: '#8a8a8a' }],
    light: v('245 238 222', '251 246 234', '234 224 200', '214 200 170', '60 44 28', '128 108 84', '150 70 30', '90 110 60'),
    dark: v('30 25 18', '40 33 24', '52 44 32', '76 64 46', '240 230 208', '176 160 132', '210 120 60', '150 170 100'),
  },
  {
    id: 'glass', name: 'Kính Liquid', desc: 'Kính mờ trong suốt kiểu iPhone: bo tròn, viền sáng, nền nhoè màu.', radius: 22,
    layers: [], tints: [{ id: 'blue', label: 'Xanh iOS', color: '#0a84ff' }, { id: 'pink', label: 'Hồng', color: '#ff6482' }, { id: 'mint', label: 'Bạc hà', color: '#63e6be' }],
    light: v('222 234 252', '255 255 255', '236 243 255', '206 220 244', '18 26 44', '92 108 138', '10 132 255', '94 92 230'),
    dark: v('9 13 26', '30 38 62', '44 54 84', '70 82 118', '240 244 255', '150 164 196', '64 156 255', '125 122 255', '255 255 255'),
  },
  {
    id: 'sunset', name: 'Hoàng hôn', desc: 'Cam tím ấm áp, năng động.',
    layers: [{ id: 'stars', label: 'Sao lấp lánh & sao băng' }, { id: 'clouds', label: 'Mây trôi' }, { id: 'glow', label: 'Mặt trời toả sáng' }],
    tints: [{ id: 'gold', label: 'Vàng', color: '#ffd27a' }, { id: 'pink', label: 'Hồng', color: '#ff9ec4' }, { id: 'white', label: 'Trắng', color: '#ffffff' }],
    light: v('252 246 241', '255 251 248', '249 232 222', '238 210 196', '56 32 38', '138 104 104', '224 90 50', '150 70 160'),
    dark: v('26 17 24', '36 24 33', '49 33 45', '72 50 66', '250 236 232', '190 158 160', '244 120 70', '190 110 210'),
  },
];

export function getSkinPref(): SkinPref {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (o && typeof o.id === 'string') return o as SkinPref;
  } catch { /* bỏ qua */ }
  return { id: 'default' };
}
export function getSkinImg(): string {
  try { return localStorage.getItem(IMG) || ''; } catch { return ''; }
}
export function setSkinPref(p: SkinPref, img?: string | null): boolean {
  let ok = true;
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
    if (img !== undefined) {
      if (img) localStorage.setItem(IMG, img);
      else localStorage.removeItem(IMG);
    }
  } catch { ok = false; }
  window.dispatchEvent(new Event(SKIN_EVENT));
  return ok;
}

const css = (x: Vars) => `--bg:${x.bg};--surface:${x.surface};--surface2:${x.surface2};--line:${x.line};--ink:${x.ink};--muted:${x.muted};--primary:${x.primary} !important;--accent:${x.accent} !important;--on-primary:${x.onPrimary} !important;`;


export function hexToTriplet(hex: string): string | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)).join(' ');
}
export function tripletToHex(t: string): string {
  return '#' + t.split(' ').map((x) => Number(x).toString(16).padStart(2, '0')).join('');
}
export function getSkinOpts(id: string): SkinOpts {
  try {
    const all = JSON.parse(localStorage.getItem('bc_skin_opts') || '{}') as Record<string, SkinOpts>;
    return all[id] || {};
  } catch { return {}; }
}
export function setSkinOpts(id: string, o: SkinOpts) {
  try {
    const all = JSON.parse(localStorage.getItem('bc_skin_opts') || '{}') as Record<string, SkinOpts>;
    all[id] = o;
    localStorage.setItem('bc_skin_opts', JSON.stringify(all));
  } catch { /* bỏ qua */ }
  window.dispatchEvent(new Event(SKIN_EVENT));
}
/** Màu thực tế của một giao diện sau khi áp tuỳ biến (dùng cho cả áp dụng lẫn xem trước). */
export function resolveVars(base: Vars, o: SkinOpts): Vars {
  const t = o.primary ? hexToTriplet(o.primary) : null;
  if (!t) return base;
  const rgbv = t.split(' ').map(Number) as RGB;
  return { ...base, primary: t, onPrimary: lumOf(rgbv) > 0.6 ? '20 20 20' : '255 255 255' };
}

/** Danh sách hiệu ứng của một giao diện (kể cả giao diện mặc định). */
export function fxMeta(id: string): FxMeta | null {
  if (FX[id]) return FX[id];
  const sk = SKINS.find((x) => x.id === id);
  if (!sk) return null;
  return { tints: sk.tints, layers: sk.layers.map((l) => ({ id: l.id, label: l.label, kind: 'anim' as const, on: true })) };
}

export function applySkin(): void {
  const el = document.documentElement;
  let st = document.getElementById('bc-skin-style') as HTMLStyleElement | null;
  const p = getSkinPref();
  const preset = SKINS.find((x) => x.id === p.id);
  const id = preset ? preset.id : p.id === 'custom' && p.custom ? 'custom' : 'default';
  const o = getSkinOpts(id);
  const noel = getNoelPref() && noelState().active;
  let out = '';
  let img = '';
  let dim = 0.75;
  let font: 'default' | 'serif' | 'mono' = 'default';
  let rad: number | undefined;
  if (preset) {
    out = `html[data-skin][data-theme='light']{${css(resolveVars(preset.light, o))}}html[data-skin][data-theme='dark']{${css(resolveVars(preset.dark, o))}}`;
    font = preset.serif ? 'serif' : preset.mono ? 'mono' : 'default';
    rad = preset.radius;
  } else if (id === 'custom' && p.custom) {
    out = `html[data-skin][data-theme]{${css(resolveVars(p.custom.vars, o))}}`;
    if (p.custom.hasImg) { img = getSkinImg(); dim = p.custom.dim; }
  } else if (o.primary) {
    const t = hexToTriplet(o.primary);
    if (t) out = `html[data-skin][data-theme]{--primary:${t} !important;--on-primary:${lumOf(t.split(' ').map(Number) as RGB) > 0.6 ? '20 20 20' : '255 255 255'} !important;}`;
  }
  if (o.font && o.font !== 'default') font = o.font;
  if (o.shadow === 'flat') out += `html[data-skin] .card{box-shadow:none}`;
  if (o.shadow === 'soft') out += `html[data-skin] .card{box-shadow:0 4px 18px rgb(var(--ink)/.08)}`;
  if (o.shadow === 'deep') out += `html[data-skin] .card{box-shadow:0 12px 36px rgb(var(--ink)/.2)}`;
  if (o.radius !== undefined) rad = o.radius;
  if (font === 'serif') out += `html[data-skin]{--font-sans:var(--font-serif),Georgia,serif}`;
  if (font === 'mono') out += `html[data-skin]{--font-sans:var(--font-mono),ui-monospace,monospace}`;
  if (rad !== undefined) out += `html[data-skin] .card,html[data-skin] .btn,html[data-skin] .input{border-radius:${rad}px}`;
  if (!noel) out += '\n' + fxCss(id, o.layers, fxMeta(id)?.layers);
  if (!st) { st = document.createElement('style'); st.id = 'bc-skin-style'; document.head.appendChild(st); }
  st.textContent = out;
  el.dataset.skin = id;
  if (o.glass) el.dataset.skinGlass = '1'; else delete el.dataset.skinGlass;
  if (o.pattern === 'dots' || o.pattern === 'grid') el.dataset.skinPat = o.pattern; else delete el.dataset.skinPat;
  if (img) { el.dataset.skinImg = '1'; el.style.setProperty('--skin-img', `url("${img}")`); el.style.setProperty('--skin-dim', String(dim)); }
  else { delete el.dataset.skinImg; el.style.removeProperty('--skin-img'); el.style.removeProperty('--skin-dim'); }
}

export function hexToRgb(h: string): RGB | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(h.trim());
  return m ? ([0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) as RGB) : null;
}
export const rgbToHex = (t: string) => '#' + t.split(' ').map((x) => Number(x).toString(16).padStart(2, '0')).join('');

// ---------- Tách bảng màu từ ảnh / HTML ----------
type RGB = [number, number, number];
const clamp = (n: number, a = 0, b = 255) => Math.max(a, Math.min(b, n));
function toHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  let h = 0, s = 0;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}
function fromHsl(h: number, s: number, l: number): RGB {
  h = ((h % 360) + 360) % 360;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}
const tri = (c: RGB) => c.map((x) => clamp(Math.round(x))).join(' ');

export function lumOf([r, g, b]: RGB) { return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; }

/** Từ danh sách màu (kèm trọng số) → bảng màu đủ dùng, chữ luôn đọc được. */
export function derivePalette(colors: { c: RGB; w: number }[]): Vars {
  const list = colors.filter((x) => x.w > 0);
  if (!list.length) return SKINS[1].light;
  const tot = list.reduce((a, x) => a + x.w, 0);
  const avg: RGB = [0, 1, 2].map((i) => list.reduce((a, x) => a + x.c[i] * x.w, 0) / tot) as RGB;
  const [bh, bs, bl] = toHsl(avg);
  const dark = bl < 0.5;
  // màu nhấn: màu bão hoà nhất (có trọng số), tránh quá tối/sáng
  let best: RGB | null = null, bestScore = -1;
  for (const x of list) {
    const [, s, l] = toHsl(x.c);
    const sc = s * (1 - Math.abs(l - 0.5)) * Math.sqrt(x.w);
    if (sc > bestScore) { bestScore = sc; best = x.c; }
  }
  const [ph, ps] = toHsl(best || avg);
  const sat = Math.min(0.55, Math.max(0.05, bs));
  const primary = fromHsl(ph, Math.max(0.55, ps), dark ? 0.62 : 0.45);
  const accent = fromHsl(ph + 150, Math.max(0.4, ps * 0.8), dark ? 0.62 : 0.42);
  const bgc = fromHsl(bh, sat * 0.5, dark ? 0.1 : 0.965);
  const surface = fromHsl(bh, sat * 0.5, dark ? 0.14 : 0.99);
  const surface2 = fromHsl(bh, sat * 0.6, dark ? 0.2 : 0.92);
  const line = fromHsl(bh, sat * 0.6, dark ? 0.3 : 0.84);
  const ink = fromHsl(bh, Math.min(0.3, sat), dark ? 0.94 : 0.14);
  const muted = fromHsl(bh, Math.min(0.2, sat), dark ? 0.7 : 0.42);
  return { bg: tri(bgc), surface: tri(surface), surface2: tri(surface2), line: tri(line), ink: tri(ink), muted: tri(muted), primary: tri(primary), accent: tri(accent), onPrimary: lumOf(primary) > 0.6 ? '20 20 20' : '255 255 255' };
}

/** Đọc ảnh → thu nhỏ (JPEG) + bảng màu. */
export function analyzeImage(file: File): Promise<{ dataUrl: string; vars: Vars }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      try {
        const scale = Math.min(1, 1280 / Math.max(im.width, im.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.width * scale)); c.height = Math.max(1, Math.round(im.height * scale));
        const g = c.getContext('2d');
        if (!g) throw new Error('canvas');
        g.drawImage(im, 0, 0, c.width, c.height);
        const dataUrl = c.toDataURL('image/jpeg', 0.72);
        const s = document.createElement('canvas');
        s.width = 48; s.height = 48;
        const sg = s.getContext('2d');
        if (!sg) throw new Error('canvas');
        sg.drawImage(im, 0, 0, 48, 48);
        const d = sg.getImageData(0, 0, 48, 48).data;
        const cols: { c: RGB; w: number }[] = [];
        for (let i = 0; i < d.length; i += 4) cols.push({ c: [d[i], d[i + 1], d[i + 2]], w: d[i + 3] / 255 });
        URL.revokeObjectURL(url);
        resolve({ dataUrl, vars: derivePalette(cols) });
      } catch (e) { URL.revokeObjectURL(url); reject(e); }
    };
    im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Không đọc được ảnh.')); };
    im.src = url;
  });
}

function parseColor(s: string): RGB | null {
  s = s.trim().toLowerCase();
  let m = s.match(/^#([0-9a-f]{3})$/);
  if (m) return m[1].split('').map((x) => parseInt(x + x, 16)) as RGB;
  m = s.match(/^#([0-9a-f]{6})(?:[0-9a-f]{2})?$/);
  if (m) return [0, 2, 4].map((i) => parseInt(m![1].slice(i, i + 2), 16)) as RGB;
  m = s.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/);
  if (m) return [clamp(+m[1]), clamp(+m[2]), clamp(+m[3])];
  return null;
}

/** Đọc file HTML → chỉ lấy màu (biến CSS, background/color). Không chạy script, không nhúng HTML vào trang. */
export function analyzeHtml(text: string): Vars {
  const src = text.slice(0, 400000);
  const cols: { c: RGB; w: number }[] = [];
  const re = /(#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\))/g;
  // ưu tiên: khai báo nền của body/html/:root và biến CSS
  const pri = src.match(/(?:body|html|:root)[^{]*\{[^}]*\}/gi) || [];
  for (const blk of pri) {
    for (const mm of blk.matchAll(/(background(?:-color)?|--[\w-]*(?:bg|background|surface)[\w-]*)\s*:\s*([^;}]+)/gi)) {
      const c = parseColor((mm[2].match(re) || [])[0] || '');
      if (c) cols.push({ c, w: 40 });
    }
    for (const mm of blk.matchAll(/--[\w-]*(?:primary|accent|brand|main)[\w-]*\s*:\s*([^;}]+)/gi)) {
      const c = parseColor((mm[1].match(re) || [])[0] || '');
      if (c) cols.push({ c, w: 25 });
    }
  }
  for (const mm of src.matchAll(re)) {
    const c = parseColor(mm[1]);
    if (c) cols.push({ c, w: 1 });
  }
  if (cols.length < 2) throw new Error('Không tìm thấy màu nào trong file HTML này.');
  return derivePalette(cols);
}
