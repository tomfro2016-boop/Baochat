import { handler, json } from '@/lib/http';
import { requireUser } from '@/lib/auth';
import { loadLife, todayVN, daysBetween, monthSpend } from '@/lib/life';

// Nhắc việc trong ứng dụng: các mục trong 3 ngày tới và cảnh báo ngân sách
export const GET = handler(async () => {
  const u = await requireUser();
  const today = todayVN();
  const items = (await loadLife(u.id))
    .filter((r) => (r.repeat !== 'none' || !r.done) && daysBetween(today, r.next) <= 3 && daysBetween(today, r.next) >= -3)
    .slice(0, 6)
    .map((r) => ({ id: r.id, title: r.title, kind: r.kind, next: r.next, time: r.due_time, days: daysBetween(today, r.next) }));
  const { spent, budget } = await monthSpend(u.id);
  return json({ items, budget: budget !== null && budget > 0 && spent / budget >= 0.8 ? { spent, monthly: budget } : null });
});
