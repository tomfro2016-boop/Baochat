'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Crown, Plus, Search, Sparkles, UserRound } from 'lucide-react';
import { ErrorNote, Page, Spinner } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { api } from '@/lib/client/api';
import { CATEGORY_IDS, PERSONA_IDS } from '@/lib/bot-meta';
import BotCard from '@/components/bots/BotCard';
import type { AuthorItem, BotItem } from '@/components/bots/types';

type Tab = 'discover' | 'rank' | 'authors' | 'mine';
type Rank = 'week' | 'all' | 'liked' | 'authors';

function useDebounced(v: string, ms = 250) {
  const [d, setD] = useState(v);
  useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t); }, [v, ms]);
  return d;
}

function AuthorRow({ a, rank }: { a: AuthorItem; rank?: number }) {
  const { tr } = useApp();
  return (
    <Link href={`/bots/author/${a.id}`} className="card flex items-center gap-3 p-3.5 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md">
      {rank !== undefined && <span className={`w-7 shrink-0 text-center font-mono text-sm ${rank <= 3 ? 'font-bold text-primary' : 'text-muted'}`}>{rank}</span>}
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary/15 font-display text-lg text-primary">{a.name.slice(0, 1).toUpperCase()}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{a.name}</span>
        <span className="block truncate text-xs text-muted">{a.bio || tr('Chưa có giới thiệu', 'No bio yet')}</span>
      </span>
      <span className="shrink-0 text-right text-[11px] text-muted"><span className="block">{a.bots} chatbot</span><span className="block">{a.uses} {tr('lượt', 'chats')} · {a.likes} {tr('thích', 'likes')}</span></span>
    </Link>
  );
}

export default function BotsPage() {
  const { tr } = useApp();
  const [tab, setTab] = useState<Tab>('discover');
  const [sort, setSort] = useState<'popular' | 'new'>('popular');
  const [cat, setCat] = useState('');
  const [pers, setPers] = useState('');
  const [q, setQ] = useState('');
  const dq = useDebounced(q.trim());
  const [rank, setRank] = useState<Rank>('week');
  const [bots, setBots] = useState<BotItem[] | null>(null);
  const [authors, setAuthors] = useState<AuthorItem[] | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    let dead = false;
    setErr('');
    const fail = (e: unknown) => { if (!dead) { setErr(e instanceof Error ? e.message : String(e)); setBots([]); setAuthors([]); } };
    if (tab === 'authors') {
      setAuthors(null);
      api<{ authors: AuthorItem[] }>(`/api/bots/authors${dq ? `?q=${encodeURIComponent(dq)}` : ''}`).then((d) => { if (!dead) setAuthors(d.authors); }).catch(fail);
    } else if (tab === 'rank') {
      if (rank === 'authors') {
        setAuthors(null);
        api<{ authors: AuthorItem[] }>('/api/bots/rankings?kind=authors').then((d) => { if (!dead) setAuthors(d.authors); }).catch(fail);
      } else {
        setBots(null);
        api<{ bots: BotItem[] }>(`/api/bots/rankings?kind=${rank}`).then((d) => { if (!dead) setBots(d.bots); }).catch(fail);
      }
    } else {
      setBots(null);
      const p = new URLSearchParams({ scope: tab === 'mine' ? 'mine' : 'public', sort });
      if (dq) p.set('q', dq);
      if (cat) p.set('cat', cat);
      if (pers) p.set('pers', pers);
      api<{ bots: BotItem[] }>(`/api/bots?${p}`).then((d) => { if (!dead) setBots(d.bots); }).catch(fail);
    }
    return () => { dead = true; };
  }, [tab, sort, cat, pers, dq, rank]);

  const tabs: [Tab, string][] = [['discover', tr('Khám phá', 'Discover')], ['rank', tr('Xếp hạng', 'Rankings')], ['authors', tr('Tác giả', 'Authors')], ['mine', tr('Của tôi', 'Mine')]];
  const showBots = tab === 'discover' || tab === 'mine' || (tab === 'rank' && rank !== 'authors');
  const showAuthors = tab === 'authors' || (tab === 'rank' && rank === 'authors');
  const loading = showBots ? bots === null : authors === null;

  return (
    <Page
      title={tr('Chatbot con', 'Chatbots')}
      subtitle={tr('Chatbot do mọi người tạo, miễn phí trò chuyện. Tìm theo tên, tác giả, phân loại hoặc tính cách.', 'Chatbots made by everyone, free to chat with. Search by name, author, category or personality.')}
      wide
      actions={
        <div className="flex gap-2">
          <Link href="/bots/profile" className="btn btn-ghost"><UserRound size={15} /> {tr('Hồ sơ tác giả', 'Author profile')}</Link>
          <Link href="/bots/new" className="btn btn-primary"><Plus size={15} /> {tr('Tạo chatbot', 'Create')}</Link>
        </div>
      }
    >
      <div className="no-scrollbar mb-4 flex gap-1.5 overflow-x-auto">
        {tabs.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-sm transition-colors ${tab === k ? 'bg-ink text-bg' : 'bg-surface2 text-muted hover:text-ink'}`}>
            {k === 'rank' && <Crown size={13} />}{l}
          </button>
        ))}
      </div>

      {tab !== 'rank' && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[12rem] flex-1 sm:max-w-md">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input className="input !pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tab === 'authors' ? tr('Tìm tên tác giả', 'Search authors') : tr('Tìm tên chatbot hoặc tác giả', 'Search by bot or author')} />
          </div>
          {showBots && (
            <div className="seg">
              <button aria-pressed={sort === 'popular'} onClick={() => setSort('popular')}>{tr('Phổ biến', 'Popular')}</button>
              <button aria-pressed={sort === 'new'} onClick={() => setSort('new')}>{tr('Mới nhất', 'Newest')}</button>
            </div>
          )}
        </div>
      )}

      {(tab === 'discover' || tab === 'mine') && (
        <div className="mb-5 space-y-2">
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            <span className="mono-label mr-1 shrink-0 self-center">{tr('loại', 'type')}</span>
            {['', ...CATEGORY_IDS].map((c) => (
              <button key={c || 'all'} onClick={() => setCat(c)} className={`shrink-0 rounded-full border px-3 py-1 text-xs transition-colors ${cat === c ? 'border-primary bg-primary/10 text-ink' : 'border-line text-muted hover:text-ink'}`}>{c || tr('Tất cả', 'All')}</button>
            ))}
          </div>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            <span className="mono-label mr-1 shrink-0 self-center">{tr('tính cách', 'persona')}</span>
            {['', ...PERSONA_IDS].map((c) => (
              <button key={c || 'all'} onClick={() => setPers(c)} className={`shrink-0 rounded-full border px-3 py-1 text-xs transition-colors ${pers === c ? 'border-primary bg-primary/10 text-ink' : 'border-line text-muted hover:text-ink'}`}>{c || tr('Tất cả', 'All')}</button>
            ))}
          </div>
        </div>
      )}

      {tab === 'rank' && (
        <div className="mb-5 flex gap-1.5 overflow-x-auto">
          {([['week', tr('Chatbot tuần này', 'Bots this week')], ['all', tr('Chatbot mọi thời đại', 'Bots all time')], ['liked', tr('Được yêu thích', 'Most liked')], ['authors', tr('Tác giả', 'Authors')]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setRank(k)} className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm ${rank === k ? 'border-primary bg-primary/10' : 'border-line text-muted hover:text-ink'}`}>{l}</button>
          ))}
        </div>
      )}

      {err && <ErrorNote>{err}</ErrorNote>}
      {loading && !err && <div className="flex justify-center py-16 text-muted"><Spinner /></div>}

      {!loading && showBots && bots && bots.length === 0 && !err && (
        <div className="rounded-2xl border border-dashed border-line px-6 py-16 text-center">
          <Sparkles size={30} strokeWidth={1.25} className="mx-auto text-muted" />
          <p className="font-display mt-3 text-xl">{tab === 'rank' ? tr('Chưa có dữ liệu xếp hạng', 'No ranking data yet') : dq || cat || pers ? tr('Không tìm thấy chatbot nào', 'No chatbots found') : tab === 'mine' ? tr('Bạn chưa tạo chatbot nào', 'You have no chatbots yet') : tr('Chưa có chatbot công khai', 'No public chatbots yet')}</p>
          <p className="mt-1 text-sm text-muted">{tab === 'rank' ? tr('Xếp hạng tính theo lượt trò chuyện và lượt thích của chatbot công khai.', 'Rankings use chats and likes of public chatbots.') : tr('Thử bỏ bớt bộ lọc, hoặc tạo chatbot của riêng bạn.', 'Try fewer filters, or create your own.')}</p>
        </div>
      )}
      {showBots && bots && bots.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {bots.map((b, i) => <BotCard key={b.id} b={b} rank={tab === 'rank' ? i + 1 : undefined} />)}
        </div>
      )}
      {!loading && showAuthors && authors && authors.length === 0 && !err && <p className="rounded-2xl border border-dashed border-line px-6 py-12 text-center text-sm text-muted">{dq ? tr('Không tìm thấy tác giả nào.', 'No authors found.') : tr('Chưa có tác giả nào có chatbot công khai.', 'No authors with public chatbots yet.')}</p>}
      {showAuthors && authors && authors.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          {authors.map((a, i) => <AuthorRow key={a.id} a={a} rank={tab === 'rank' ? i + 1 : undefined} />)}
        </div>
      )}
    </Page>
  );
}
