import { q, q1 } from './db';

export type LifeKind = 'event' | 'birthday' | 'commitment' | 'due' | 'person' | 'note';
export type LifeRow = { id: string; kind: LifeKind; title: string; note: string; due_date: string; due_time: string | null; repeat: 'none' | 'yearly' | 'monthly' | 'daily' | 'weekly'; weekdays: number[] | null; done: boolean };

/** Ngày hôm nay theo giờ Việt Nam (UTC+7), dạng YYYY-MM-DD. */
export const todayVN = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

const toUtc = (d: string) => {
  const [y, m, day] = d.split('-').map(Number);
  return Date.UTC(y, m - 1, day);
};
export const daysBetween = (from: string, to: string) => Math.round((toUtc(to) - toUtc(from)) / 86400e3);

/** Lần xuất hiện kế tiếp (>= hôm nay) của một mục; mục không lặp trả về chính ngày đó (có thể đã quá hạn). */
export function nextDate(r: Pick<LifeRow, 'due_date' | 'repeat'> & { weekdays?: number[] | null }, today = todayVN()): string {
  if (r.repeat === 'none' || r.due_date >= today) return r.due_date;
  if (r.repeat === 'daily') return today;
  if (r.repeat === 'weekly') {
    // weekdays: 0=CN ... 6=T7; rỗng thì lặp đúng thứ của ngày gốc
    const base = new Date(toUtc(r.due_date)).getUTCDay();
    const set = r.weekdays && r.weekdays.length ? r.weekdays : [base];
    for (let i = 0; i < 7; i++) {
      const t = toUtc(today) + i * 86400e3;
      if (set.includes(new Date(t).getUTCDay())) return new Date(t).toISOString().slice(0, 10);
    }
    return today;
  }
  const [y0, m0, d0] = r.due_date.split('-').map(Number);
  const [ty, tm] = today.split('-').map(Number);
  const mk = (y: number, m: number) => {
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(Math.min(d0, last)).padStart(2, '0')}`;
  };
  if (r.repeat === 'yearly') {
    let c = mk(ty, m0);
    if (c < today) c = mk(ty + 1, m0);
    return c;
  }
  let y = ty;
  let m = tm;
  let c = mk(y, m);
  if (c < today) {
    m++;
    if (m > 12) { m = 1; y++; }
    c = mk(y, m);
  }
  return c;
}

export async function loadLife(userId: string): Promise<(LifeRow & { next: string })[]> {
  const rows = await q<LifeRow>(
    `SELECT id, kind, title, note, to_char(due_date,'YYYY-MM-DD') AS due_date, due_time, repeat, weekdays, done FROM life_items WHERE user_id = $1 ORDER BY due_date LIMIT 500`,
    [userId],
  );
  return rows.map((r) => ({ ...r, next: nextDate(r) })).sort((a, b) => (a.next + (a.due_time ?? '')).localeCompare(b.next + (b.due_time ?? '')));
}

const KIND_VI: Record<string, string> = { event: 'lịch hẹn', birthday: 'sinh nhật', commitment: 'cam kết', due: 'đến hạn/đóng tiền', person: 'ghi chú về người', note: 'ghi chú/vị trí đồ' };

export async function monthSpend(userId: string, month = todayVN().slice(0, 7)) {
  const spent = await q1<{ t: string | null }>(`SELECT COALESCE(sum(amount),0)::text AS t FROM expenses WHERE user_id = $1 AND to_char(spent_on,'YYYY-MM') = $2`, [userId, month]);
  const b = await q1<{ monthly: string }>('SELECT monthly::text FROM budgets WHERE user_id = $1', [userId]);
  return { spent: Number(spent?.t ?? 0), budget: b ? Number(b.monthly) : null };
}

/** Văn bản ngữ cảnh ngắn đưa vào prompt: chỉ dữ liệu người dùng đã tự nhập. */
export async function lifeContext(userId: string): Promise<string> {
  const today = todayVN();
  const all = await loadLife(userId);
  const items = all.filter((r) => r.kind !== 'note' && (r.repeat !== 'none' || !r.done) && daysBetween(today, r.next) <= 45 && daysBetween(today, r.next) >= -7).slice(0, 25);
  const people = all.filter((r) => r.kind === 'person').slice(0, 10);
  const { spent, budget } = await monthSpend(userId);
  const lines: string[] = [];
  for (const r of items) {
    const d = daysBetween(today, r.next);
    const when = d === 0 ? 'hôm nay' : d === 1 ? 'ngày mai' : d < 0 ? `quá hạn ${-d} ngày` : `${d} ngày nữa`;
    lines.push(`- ${r.next}${r.due_time ? ' ' + r.due_time : ''} (${when}) [${KIND_VI[r.kind]}] ${r.title}${r.note ? ': ' + r.note.slice(0, 80) : ''}`);
  }
  const notes = all.filter((r) => r.kind === 'note').slice(0, 12);
  for (const r of notes) lines.push(`- [ghi chú] ${r.title}${r.note ? ': ' + r.note.slice(0, 100) : ''}`);
  for (const r of people) if (!items.some((x) => x.id === r.id)) lines.push(`- [ghi chú về người] ${r.title}${r.note ? ': ' + r.note.slice(0, 120) : ''}`);
  if (budget !== null || spent > 0) lines.push(`- Chi tiêu tháng này: ${spent.toLocaleString('vi-VN')}đ${budget !== null ? ` / ngân sách ${budget.toLocaleString('vi-VN')}đ` : ''}`);
  return lines.join('\n').slice(0, 2500);
}
