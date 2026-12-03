import { handler } from '@/lib/http';
import { q } from '@/lib/db';
import { requireUser } from '@/lib/auth';

export const runtime = 'nodejs';

const esc = (v: unknown) => {
  const s = String(v ?? '');
  // Chống CSV injection khi mở bằng Excel
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

// Xuất toàn bộ Sổ tay (sự kiện, ghi chú, chi tiêu) thành CSV mở được bằng Excel.
export const GET = handler(async () => {
  const u = await requireUser();
  const items = await q<Record<string, string>>(
    `SELECT kind, title, note, to_char(due_date,'YYYY-MM-DD') AS d, coalesce(due_time,'') AS t, repeat, done::text AS done FROM life_items WHERE user_id = $1 ORDER BY due_date DESC LIMIT 5000`,
    [u.id],
  );
  const exps = await q<Record<string, string>>(
    `SELECT category, note, amount::text AS amount, to_char(spent_on,'YYYY-MM-DD') AS d FROM expenses WHERE user_id = $1 ORDER BY spent_on DESC LIMIT 20000`,
    [u.id],
  );
  const lines = ['loai,tieu_de,ghi_chu,ngay,gio,lap_lai,da_xong,so_tien,danh_muc'];
  for (const i of items) lines.push([i.kind, i.title, i.note, i.d, i.t, i.repeat, i.done === 'true' ? 'x' : '', '', ''].map(esc).join(','));
  for (const e of exps) lines.push(['chi_tieu', '', e.note, e.d, '', '', '', e.amount, e.category].map(esc).join(','));
  return new Response('﻿' + lines.join('\r\n'), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="baochat-so-tay.csv"', 'Cache-Control': 'no-store' },
  });
});
