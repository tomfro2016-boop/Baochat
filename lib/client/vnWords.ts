const D = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];

function three(n: number, full: boolean): string {
  const h = Math.floor(n / 100);
  const t = Math.floor((n % 100) / 10);
  const u = n % 10;
  const out: string[] = [];
  if (h > 0 || full) out.push(`${D[h]} trăm`);
  if (t > 1) {
    out.push(`${D[t]} mươi`);
    if (u === 1) out.push('mốt');
    else if (u === 5) out.push('lăm');
    else if (u > 0) out.push(D[u]);
  } else if (t === 1) {
    out.push('mười');
    if (u === 5) out.push('lăm');
    else if (u > 0) out.push(D[u]);
  } else if (u > 0) {
    if (h > 0 || full) out.push('lẻ');
    out.push(D[u]);
  }
  return out.join(' ');
}

/** Đọc số nguyên không âm thành chữ tiếng Việt (tối đa 999 nghìn tỷ). */
export function numberToVietnamese(n: number): string {
  if (!Number.isFinite(n) || n < 0 || n > 999_999_999_999_999) return '';
  n = Math.floor(n);
  if (n === 0) return 'không';
  const units = ['', ' nghìn', ' triệu', ' tỷ', ' nghìn tỷ'];
  const groups: number[] = [];
  let x = n;
  while (x > 0) {
    groups.push(x % 1000);
    x = Math.floor(x / 1000);
  }
  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i];
    if (g === 0) continue;
    const full = i < groups.length - 1; // nhóm không phải đầu tiên thì đọc đủ "không trăm"
    parts.push(three(g, full) + units[i]);
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}
