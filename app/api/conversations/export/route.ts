import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { handler } from '@/lib/http';
import { rateLimit } from '@/lib/ratelimit';

export const runtime = 'nodejs';

// Xuất toàn bộ hội thoại của chính người dùng thành một file Markdown.
export const GET = handler(async () => {
  const u = await requireUser();
  await rateLimit(`export:${u.id}`, 6, 3600);
  const convs = await q<{ id: string; title: string; updated_at: string; folder: string | null }>(
    'SELECT id, title, updated_at, folder FROM conversations WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 500',
    [u.id],
  );
  const msgs = await q<{ conversation_id: string; role: string; content: string }>(
    `SELECT m.conversation_id, m.role, m.content FROM messages m
       JOIN conversations c ON c.id = m.conversation_id
      WHERE c.user_id = $1 ORDER BY m.created_at, m.id`,
    [u.id],
  );
  const by = new Map<string, { role: string; content: string }[]>();
  for (const m of msgs) {
    const a = by.get(m.conversation_id) ?? [];
    a.push(m);
    by.set(m.conversation_id, a);
  }
  const out: string[] = [`# Baochat - toàn bộ hội thoại\n\nXuất ngày ${new Date().toISOString().slice(0, 10)} · ${convs.length} cuộc trò chuyện\n`];
  for (const c of convs) {
    out.push(`\n---\n\n## ${c.title}${c.folder ? ` (thư mục: ${c.folder})` : ''}\n`);
    for (const m of by.get(c.id) ?? []) {
      if (m.role === 'system') continue;
      out.push(`**${m.role === 'user' ? 'Bạn' : 'Baochat'}:**\n\n${m.content}\n`);
    }
  }
  return new Response(out.join('\n'), {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': 'attachment; filename="baochat-hoi-thoai.md"',
      'Cache-Control': 'no-store',
    },
  });
});
