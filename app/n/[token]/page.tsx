import Link from 'next/link';
import { notFound } from 'next/navigation';
import { q1 } from '@/lib/db';
import { loadLife, todayVN, daysBetween } from '@/lib/life';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Lịch được chia sẻ · Baochat', robots: { index: false, follow: false } };

const KIND: Record<string, string> = { event: 'Lịch hẹn', birthday: 'Sinh nhật', commitment: 'Cam kết', due: 'Đến hạn' };

export default async function SharedLife({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) notFound();
  const s = await q1<{ user_id: string; kinds: string[]; include_notes: boolean; name: string }>(
    `SELECT s.user_id, s.kinds, s.include_notes, u.display_name AS name FROM life_shares s JOIN users u ON u.id = s.user_id WHERE s.token = $1`,
    [token],
  );
  if (!s) notFound();
  const today = todayVN();
  const items = (await loadLife(s.user_id))
    .filter((r) => r.kind !== 'person' && s.kinds.includes(r.kind) && (r.repeat !== 'none' || !r.done) && daysBetween(today, r.next) >= 0)
    .slice(0, 100);
  return (
    <main className="mx-auto min-h-screen max-w-2xl px-5 py-10">
      <header className="mb-8 flex items-center justify-between border-b border-line pb-4">
        <div>
          <p className="mono-label mb-1">lịch được chia sẻ</p>
          <h1 className="text-xl font-semibold">Lịch của {s.name}</h1>
        </div>
        <Link href="/" className="btn btn-primary">Dùng Baochat</Link>
      </header>
      {items.length === 0 ? (
        <p className="text-muted">Chưa có mục nào sắp tới.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((r) => {
            const d = daysBetween(today, r.next);
            return (
              <li key={r.id} className="rounded-md border border-line bg-surface px-4 py-3 text-sm">
                <p className="font-medium">{r.title}</p>
                <p className="text-xs text-muted">
                  {r.next}{r.due_time ? ` ${r.due_time}` : ''} · {d === 0 ? 'hôm nay' : d === 1 ? 'ngày mai' : `${d} ngày nữa`} · {KIND[r.kind]}
                  {({ yearly: ' · hằng năm', monthly: ' · hằng tháng', daily: ' · hằng ngày', weekly: ' · hằng tuần' } as Record<string, string>)[r.repeat] ?? ''}
                </p>
                {s.include_notes && r.note && <p className="mt-1 break-words text-xs text-muted">{r.note}</p>}
              </li>
            );
          })}
        </ul>
      )}
      <footer className="mt-10 border-t border-line pt-4 text-xs text-muted">Bản chỉ đọc, cập nhật theo Sổ tay của chủ lịch. Chủ lịch có thể thu hồi liên kết bất cứ lúc nào.</footer>
    </main>
  );
}
