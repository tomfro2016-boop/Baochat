// Trả lời tức thì ngay trên thiết bị (không cần mạng, không tốn token) cho vài tác vụ cơ bản.

/** Bộ tính biểu thức an toàn (không dùng eval): + - * / ^ % và ngoặc. */
function calc(src: string): number | null {
  const s = src.replace(/,/g, '.').replace(/[x×]/gi, '*').replace(/÷/g, '/').replace(/\s+/g, '');
  if (!/^[\d+\-*/().^%]+$/.test(s) || !/\d/.test(s) || !/[+\-*/^%]/.test(s.replace(/^-/, ''))) return null;
  let i = 0;
  const peek = () => s[i];
  const num = (): number => {
    if (peek() === '(') {
      i++;
      const v = expr();
      if (peek() !== ')') throw new Error('x');
      i++;
      return v;
    }
    if (peek() === '-') {
      i++;
      return -pow();
    }
    const m = /^\d+(\.\d+)?/.exec(s.slice(i));
    if (!m) throw new Error('x');
    i += m[0].length;
    let v = parseFloat(m[0]);
    if (peek() === '%') {
      i++;
      v /= 100;
    }
    return v;
  };
  const pow = (): number => {
    const b = num();
    if (peek() === '^') {
      i++;
      return Math.pow(b, pow());
    }
    return b;
  };
  const term = (): number => {
    let v = pow();
    while (peek() === '*' || peek() === '/') {
      const op = s[i++];
      const r = pow();
      v = op === '*' ? v * r : v / r;
    }
    return v;
  };
  const expr = (): number => {
    let v = term();
    while (peek() === '+' || peek() === '-') {
      const op = s[i++];
      const r = term();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  };
  try {
    const v = expr();
    if (i !== s.length || !isFinite(v)) return null;
    return v;
  } catch {
    return null;
  }
}

const fmt = (n: number) => (Number.isInteger(n) ? n.toLocaleString('vi-VN') : String(parseFloat(n.toPrecision(12))).replace('.', ','));

/** Trả về câu trả lời nếu xử lý được trên máy, ngược lại null (gửi lên AI như thường). */
export function localAnswer(text: string, lang: 'vi' | 'en'): string | null {
  const t = text.trim();
  if (!t || t.length > 80) return null;
  const low = t.toLowerCase().replace(/[?!.]+$/g, '').trim();
  const now = new Date();
  if (/^(bây giờ |hiện tại |giờ )?(là )?mấy giờ( rồi)?$|^what time is it( now)?$|^(giờ|time)( bây giờ| now)?$/.test(low)) {
    const hm = now.toLocaleTimeString(lang === 'vi' ? 'vi-VN' : 'en-US', { hour: '2-digit', minute: '2-digit' });
    return lang === 'vi' ? `Bây giờ là **${hm}**.` : `It's **${hm}**.`;
  }
  if (/^(hôm nay|nay) (là )?(thứ mấy|ngày mấy|ngày bao nhiêu|ngày gì)( rồi)?$|^what('s| is) (the date|today)( today)?$|^(today'?s )?date$/.test(low)) {
    const d = now.toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    return lang === 'vi' ? `Hôm nay là **${d}**.` : `Today is **${d}**.`;
  }
  const expr = low.replace(/^(tính|bằng bao nhiêu|calculate|calc)\s*:?\s*/i, '').replace(/\s*(bằng bao nhiêu|bằng mấy|=)$/i, '');
  const v = calc(expr);
  if (v !== null) return `${expr.replace(/\s+/g, ' ')} = **${fmt(v)}**`;
  return null;
}
