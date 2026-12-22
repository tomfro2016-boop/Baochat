// Lịch chạy của tác vụ AI. Mọi giờ giấc tính theo giờ Việt Nam (UTC+7, không có giờ mùa hè).
export type Freq = 'once' | 'daily' | 'weekly' | 'monthly';
export type Sched = { freq: Freq; time: string; weekday?: number | null; monthDay?: number | null; onceAt?: string | Date | null };

const H7 = 7 * 3600e3;
const dim = (y: number, m0: number) => new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate();
export const validTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

/** Thời điểm chạy kế tiếp sau `from` (chặt: phải lớn hơn `from`). Trả null nếu không còn lần nào (chạy một lần đã qua). */
export function nextRun(s: Sched, from: Date = new Date()): Date | null {
  if (s.freq === 'once') {
    const t = s.onceAt ? new Date(s.onceAt) : null;
    return t && !Number.isNaN(t.getTime()) && t > from ? t : null;
  }
  if (!validTime(s.time)) return null;
  const [hh, mm] = s.time.split(':').map(Number);
  const v = new Date(from.getTime() + H7); // "giờ tường" Việt Nam đọc bằng getUTC*
  const at = (y: number, m0: number, d: number) => new Date(Date.UTC(y, m0, d, hh, mm) - H7);
  const y = v.getUTCFullYear(), m0 = v.getUTCMonth(), d = v.getUTCDate();
  if (s.freq === 'daily') {
    let c = at(y, m0, d);
    if (c <= from) c = at(y, m0, d + 1);
    return c;
  }
  if (s.freq === 'weekly') {
    const wd = s.weekday ?? 1;
    const add = (wd - v.getUTCDay() + 7) % 7;
    let c = at(y, m0, d + add);
    if (c <= from) c = at(y, m0, d + add + 7);
    return c;
  }
  const md = s.monthDay ?? 1;
  let c = at(y, m0, Math.min(md, dim(y, m0)));
  if (c <= from) { const ny = m0 === 11 ? y + 1 : y, nm = (m0 + 1) % 12; c = at(ny, nm, Math.min(md, dim(ny, nm))); }
  return c;
}

const WD = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
export function describeSchedule(s: Sched): string {
  if (s.freq === 'once') return s.onceAt ? `Một lần lúc ${new Date(s.onceAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false })}` : 'Một lần';
  if (s.freq === 'daily') return `Mỗi ngày lúc ${s.time}`;
  if (s.freq === 'weekly') return `Mỗi ${WD[s.weekday ?? 1]} lúc ${s.time}`;
  return `Ngày ${s.monthDay ?? 1} hằng tháng lúc ${s.time}`;
}
