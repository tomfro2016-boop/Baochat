'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Heart, MessageSquare, Pencil } from 'lucide-react';
import { ErrorNote, Page, Spinner } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { api } from '@/lib/client/api';
import { timeAgo } from '@/lib/client/util';
import BotCard from '@/components/bots/BotCard';
import type { BotItem } from '@/components/bots/types';

type Author = { id: string; name: string; bio: string; since: string; me: boolean; bots: number; uses: number; likes: number };

export default function AuthorPage() {
  const { id } = useParams<{ id: string }>();
  const { tr, lang } = useApp();
  const [a, setA] = useState<Author | null>(null);
  const [bots, setBots] = useState<BotItem[]>([]);
  const [err, setErr] = useState('');

  useEffect(() => {
    let dead = false;
    api<{ author: Author; bots: BotItem[] }>(`/api/bots/authors/${id}`)
      .then((d) => { if (!dead) { setA(d.author); setBots(d.bots); } })
      .catch((e) => { if (!dead) setErr(e instanceof Error ? e.message : String(e)); });
    return () => { dead = true; };
  }, [id]);

  return (
    <Page title={a?.name ?? tr('Tác giả', 'Author')} wide actions={<Link href="/bots" className="btn btn-ghost"><ArrowLeft size={15} /> {tr('Thư viện chatbot', 'Bots')}</Link>}>
      {err && <ErrorNote>{err}</ErrorNote>}
      {!a && !err && <div className="flex justify-center py-16 text-muted"><Spinner /></div>}
      {a && (
        <>
          <div className="card mb-6 flex flex-wrap items-start gap-4 p-5">
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-primary/15 font-display text-3xl text-primary">{a.name.slice(0, 1).toUpperCase()}</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-muted">{a.bio || tr('Tác giả này chưa viết giới thiệu.', 'This author has no bio yet.')}</p>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                <span><b>{a.bots}</b> <span className="text-muted">chatbot</span></span>
                <span className="inline-flex items-center gap-1"><MessageSquare size={14} className="text-muted" /> <b>{a.uses}</b> <span className="text-muted">{tr('lượt trò chuyện', 'chats')}</span></span>
                <span className="inline-flex items-center gap-1"><Heart size={14} className="text-muted" /> <b>{a.likes}</b> <span className="text-muted">{tr('lượt thích', 'likes')}</span></span>
                <span className="text-muted">{tr('Tham gia', 'Joined')} {timeAgo(a.since, lang)}</span>
              </div>
            </div>
            {a.me && <Link href="/bots/profile" className="btn btn-ghost"><Pencil size={14} /> {tr('Sửa hồ sơ', 'Edit profile')}</Link>}
          </div>
          {bots.length === 0 ? <p className="py-10 text-center text-sm text-muted">{tr('Chưa có chatbot công khai.', 'No public chatbots yet.')}</p> : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{bots.map((b) => <BotCard key={b.id} b={b} />)}</div>
          )}
        </>
      )}
    </Page>
  );
}
