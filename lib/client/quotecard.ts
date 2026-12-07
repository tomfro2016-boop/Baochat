// Tạo ảnh thẻ trích dẫn bằng canvas (chạy hoàn toàn trên thiết bị).
export const CARD_THEMES = [
  { id: 'sun', name: 'Hoàng hôn', from: '#f6d365', to: '#fda085', ink: '#3b2312' },
  { id: 'sea', name: 'Biển đêm', from: '#0f2027', to: '#2c5364', ink: '#f1f7fa' },
  { id: 'mint', name: 'Bạc hà', from: '#d4fc79', to: '#96e6a1', ink: '#17341d' },
  { id: 'paper', name: 'Giấy', from: '#faf7f2', to: '#ece4d6', ink: '#262320' },
] as const;
export type CardTheme = (typeof CARD_THEMES)[number]['id'];

export function plainText(md: string) {
  return md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/(\*\*|__|\*|_|~~)/g, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '• ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  const lines: string[] = [];
  for (const para of text.split('\n')) {
    if (!para.trim()) { lines.push(''); continue; }
    let line = '';
    for (const w of para.split(/\s+/)) {
      const t = line ? `${line} ${w}` : w;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
    }
    lines.push(line);
  }
  return lines;
}

export function makeQuoteCard(raw: string, themeId: CardTheme, brand = 'Baochat'): Promise<Blob> {
  const th = CARD_THEMES.find((t) => t.id === themeId) ?? CARD_THEMES[0];
  let text = plainText(raw);
  if (text.length > 700) text = text.slice(0, 700).replace(/\s+\S*$/, '') + '…';
  const W = 1080;
  const pad = 96;
  const fs = text.length > 420 ? 36 : text.length > 220 ? 44 : 54;
  const lh = Math.round(fs * 1.5);
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  if (!ctx) return Promise.reject(new Error('canvas'));
  ctx.font = `${fs}px Georgia, "Times New Roman", serif`;
  const lines = wrap(ctx, text, W - pad * 2);
  const H = Math.max(720, pad + 90 + lines.length * lh + 150);
  c.width = W;
  c.height = H;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, th.from);
  g.addColorStop(1, th.to);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = th.ink;
  ctx.globalAlpha = 0.25;
  ctx.font = 'bold 200px Georgia, serif';
  ctx.fillText('“', pad - 20, pad + 150);
  ctx.globalAlpha = 1;
  ctx.font = `${fs}px Georgia, "Times New Roman", serif`;
  ctx.textBaseline = 'top';
  let y = pad + 110;
  for (const l of lines) { ctx.fillText(l, pad, y); y += lh; }
  ctx.globalAlpha = 0.6;
  ctx.font = '600 28px system-ui, sans-serif';
  ctx.fillText(brand, pad, H - 80);
  ctx.globalAlpha = 1;
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('blob'))), 'image/png'));
}
