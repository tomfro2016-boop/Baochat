'use client';

import Link from 'next/link';
import { Eye, EyeOff, Heart, MessageSquare } from 'lucide-react';
import { useApp } from '@/components/Providers';
import { hueOf, type BotItem } from './types';

export function BotCover({ b, className = '' }: { b: Pick<BotItem, 'id' | 'emoji' | 'has_cover' | 'ver'>; className?: string }) {
  const h = hueOf(b.id);
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ background: `linear-gradient(135deg, hsl(${h} 70% 62%), hsl(${(h + 50) % 360} 70% 48%))` }}>
      {b.has_cover ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/api/bots/${b.id}/cover?v=${b.ver}`} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <span className="absolute inset-0 grid place-items-center text-5xl opacity-70">{b.emoji}</span>
      )}
    </div>
  );
}

export default function BotCard({ b, rank }: { b: BotItem; rank?: number }) {
  const { tr } = useApp();
  return (
    <div className="card group relative overflow-hidden transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <Link href={`/bots/${b.id}`} className="absolute inset-0 z-0" aria-label={b.name} />
      <BotCover b={b} className="aspect-[2/1]" />
      {rank !== undefined && <span className="absolute left-2 top-2 grid h-7 min-w-7 place-items-center rounded-full bg-black/60 px-2 font-mono text-xs text-white">#{rank}</span>}
      <div className="relative -mt-6 px-4 pb-4">
        <span className="grid h-12 w-12 place-items-center rounded-2xl border-2 border-surface bg-surface2 text-2xl shadow">{b.emoji}</span>
        <p className="mt-2 truncate font-medium">{b.name}</p>
        <p className="mt-0.5 line-clamp-2 min-h-[2.5rem] text-sm text-muted">{b.tagline || tr('Chưa có mô tả', 'No description')}</p>
        <div className="mt-2 flex flex-wrap gap-1">
          {b.persona && <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] text-primary">{b.persona}</span>}
          {b.categories.slice(0, 2).map((c) => <span key={c} className="rounded-full bg-surface2 px-2 py-0.5 text-[11px] text-muted">{c}</span>)}
        </div>
        <div className="relative z-10 mt-3 flex items-center gap-3 text-[11px] text-muted">
          {b.author_id ? <Link href={`/bots/author/${b.author_id}`} className="min-w-0 flex-1 truncate hover:text-ink hover:underline">{b.mine ? tr('của bạn', 'yours') : b.author_name}</Link> : <span className="min-w-0 flex-1 truncate">{b.author_name}</span>}
          <span className="inline-flex items-center gap-1"><MessageSquare size={12} /> {b.uses}</span>
          <span className="inline-flex items-center gap-1"><Heart size={12} /> {b.likes}</span>
          {b.mine && (b.is_public ? <Eye size={12} aria-label="public" /> : <EyeOff size={12} aria-label="private" />)}
        </div>
      </div>
    </div>
  );
}
