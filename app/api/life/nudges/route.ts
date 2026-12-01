import { handler, json } from '@/lib/http';
import { requireUser } from '@/lib/auth';
import { loadLife, todayVN, daysBetween, monthSpend } from '@/lib/life';

// Nhắc việc trong ứng dụng: các mục trong 3 ngày tới và cảnh báo ngân sách
export const GET = handler(async (req) => {
  const u = await requireUser();
  const today = todayVN();
  if (new URL(req.url).searchParams.get('today') === '1') {
    // Dành cho bộ nhắc giờ: mọi mục có giờ trong hôm nay
    const list = (await loadLife(u.id))
      .filter((r) => r.kind !== 'note' && r.due_time && r.next === today && (r.repeat !== 'none' || !r.done))
      .slice(0, 40)
      .map((r) => ({ id: r.id, title: r.title, kind: r.kind, next: r.next, time: r.due_time, days: 0 }));
    return json({ items: list });
  }
  const items = (await loadLife(u.id))
    .filter((r) => r.kind !== 'note' && r.kind !== 'person' && (r.repeat !== 'none' || !r.done) && daysBetween(today, r.next) <= 3 && daysBetween(today, r.next) >= -3)
    .slice(0, 6)
    .map((r) => ({ id: r.id, title: r.title, kind: r.kind, next: r.next, time: r.due_time, days: daysBetween(today, r.next) }));
  // Quan hệ: người đã hơn 30 ngày chưa liên lạc (ngày liên lạc gần nhất lưu ở due_date của mục "person")
  const cold = (await loadLife(u.id))
    .filter((r) => r.kind === 'person' && !r.done && daysBetween(r.due_date, today) >= 30)
    .sort((a, b) => a.due_date.localeCompare(b.due_date))
    .slice(0, 2)
    .map((r) => ({ id: r.id, title: `Lâu chưa liên lạc với ${r.title} (${daysBetween(r.due_date, today)} ngày)`, kind: 'person' as const, next: today, time: null as string | null, days: 0 }));
  items.push(...cold);
  const { spent, budget } = await monthSpend(u.id);
  return json({ items, budget: budget !== null && budget > 0 && spent / budget >= 0.8 ? { spent, monthly: budget } : null });
});
