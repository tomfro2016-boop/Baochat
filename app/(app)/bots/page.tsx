'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Eye, EyeOff, Plus, Search, Sparkles } from 'lucide-react';
import { ErrorNote, Page, Spinner } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { api } from '@/lib/client/api';

type B = { id: string; name: string; emoji: string; tagline: string; ui_mode: 'default' | 'html'; uses: number; is_public: boolean; owner_name: string; mine: boolean };

export default function BotsPage() {
  const { tr } = useApp();
  const [scope, setScope] = useState<'public' | 'mine'>('public');
  const [sort, setSort] = useState<'popular' | 'new'>('popular');
  const [q, setQ] = useState('');
  const [dq, setDq] = useState('');
  const [list, setList] = useState<B[] | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDq(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => {
    let dead = false;
    setList(null);
    setErr('');
    api<{ bots: B[] }>(`/api/bots?scope=${scope}&sort=${sort}${dq ? `&q=${encodeURIComponent(dq)}` : ''}`)
      .then((d) => { if (!dead) setList(d.bots); })
      .catch((e) => { if (!dead) setErr(e instanceof Error ? e.message : String(e)); });
    return () => { dead = true; };
  }, [scope, sort, dq]);

  return (
    <Page
      title={tr('Chatbot con', 'Chatbots')}
      subtitle={tr('Tạo chatbot riêng với tên, tính cách và hướng dẫn của bạn, hoặc tìm chatbot do mọi người chia sẻ.', 'Create your own chatbots, or discover ones shared by others.')}
      wide
      actions={<Link href="/bots/new" className="btn btn-primary"><Plus size={15} /> {tr('Tạo chatbot', 'Create chatbot')}</Link>}
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[12rem] flex-1 sm:max-w-sm">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input !pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Tìm theo tên chatbot', 'Search by name')} />
        </div>
        <div className="seg">
          <button aria-pressed={sort === 'popular'} onClick={() => setSort('popular')}>{tr('Phổ biến', 'Popular')}</button>
          <button aria-pressed={sort === 'new'} onClick={() => setSort('new')}>{tr('Mới nhất', 'Newest')}</button>
        </div>
      </div>
      <div className="mb-5 flex gap-1.5">
        {([['public', tr('Khám phá', 'Discover')], ['mine', tr('Của tôi', 'Mine')]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setScope(k)} className={`rounded-full px-3.5 py-1.5 text-sm transition-colors ${scope === k ? 'bg-surface2 text-ink' : 'text-muted hover:text-ink'}`}>{l}</button>
        ))}
      </div>
      {err && <ErrorNote>{err}</ErrorNote>}
      {list === null && !err && <div className="flex justify-center py-16 text-muted"><Spinner /></div>}
      {list && list.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line px-6 py-16 text-center">
          <Sparkles size={30} strokeWidth={1.25} className="mx-auto text-muted" />
          <p className="font-display mt-3 text-xl">{dq ? tr('Không tìm thấy chatbot nào', 'No chatbots found') : scope === 'mine' ? tr('Bạn chưa tạo chatbot nào', 'You have no chatbots yet') : tr('Chưa có chatbot công khai', 'No public chatbots yet')}</p>
          <p className="mt-1 text-sm text-muted">{scope === 'mine' ? tr('Bấm "Tạo chatbot" để làm chatbot đầu tiên.', 'Press "Create chatbot" to make your first one.') : tr('Hãy là người đầu tiên chia sẻ một chatbot.', 'Be the first to share one.')}</p>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list?.map((b) => (
          <Link key={b.id} href={`/bots/${b.id}`} className="card flex items-start gap-3 p-4 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-surface2 text-2xl">{b.emoji}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{b.name}</span>
              <span className="mt-0.5 line-clamp-2 block text-sm text-muted">{b.tagline || tr('Chưa có mô tả', 'No description')}</span>
              <span className="mt-2 flex items-center gap-2 text-[11px] text-muted">
                <span className="truncate">{b.mine ? tr('của bạn', 'yours') : b.owner_name}</span>
                <span>·</span><span>{b.uses} {tr('lượt', 'chats')}</span>
                {b.ui_mode === 'html' && <span className="rounded bg-surface2 px-1.5 py-0.5">HTML</span>}
                {b.mine && (b.is_public ? <Eye size={12} aria-label="public" /> : <EyeOff size={12} aria-label="private" />)}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </Page>
  );
}
