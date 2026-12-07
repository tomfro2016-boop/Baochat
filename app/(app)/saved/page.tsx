'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bookmark, Check, Copy, ImageDown, MessageSquare, Search, Trash2, X } from 'lucide-react';
import { Page } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { readSaved, writeSaved, type Saved } from '@/lib/client/uiprefs';
import { CARD_THEMES, makeQuoteCard, type CardTheme } from '@/lib/client/quotecard';
import { timeAgo } from '@/lib/client/util';

export default function SavedPage() {
  const { tr, lang } = useApp();
  const [list, setList] = useState<Saved[]>([]);
  const [q, setQ] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const [card, setCard] = useState<{ text: string; theme: CardTheme; url: string | null; err: string } | null>(null);

  useEffect(() => {
    const f = () => setList(readSaved());
    f();
    window.addEventListener('bc-saved-change', f);
    return () => window.removeEventListener('bc-saved-change', f);
  }, []);

  useEffect(() => {
    if (!card) return;
    let dead = false;
    let url: string | null = null;
    makeQuoteCard(card.text, card.theme)
      .then((b) => { if (dead) return; url = URL.createObjectURL(b); setCard((c) => (c ? { ...c, url, err: '' } : c)); })
      .catch(() => { if (!dead) setCard((c) => (c ? { ...c, url: null, err: tr('Không tạo được ảnh trên trình duyệt này.', 'Could not create the image in this browser.') } : c)); });
    return () => { dead = true; if (url) URL.revokeObjectURL(url); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card?.text, card?.theme]);

  const remove = (id: string) => writeSaved(readSaved().filter((x) => x.id !== id));
  const copy = async (s: Saved) => {
    try { await navigator.clipboard.writeText(s.text); setCopied(s.id); setTimeout(() => setCopied(null), 1200); } catch { /* bỏ qua */ }
  };
  const k = q.trim().toLowerCase();
  const shown = k ? list.filter((s) => s.text.toLowerCase().includes(k)) : list;

  return (
    <Page title={tr('Tin nhắn đã lưu', 'Saved messages')} subtitle={tr('Những câu trả lời hay bạn đã đánh dấu bằng biểu tượng dấu trang. Lưu trên thiết bị này.', 'Answers you bookmarked. Stored on this device.')}>
      <div className="relative mb-5 sm:max-w-sm">
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input className="input !pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Tìm trong tin nhắn đã lưu', 'Search saved')} />
      </div>
      {shown.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line px-6 py-16 text-center">
          <Bookmark size={30} strokeWidth={1.25} className="mx-auto text-muted" />
          <p className="font-display mt-3 text-xl">{tr('Chưa lưu tin nhắn nào', 'Nothing saved yet')}</p>
          <p className="mt-1 text-sm text-muted">{tr('Bấm biểu tượng dấu trang dưới câu trả lời của AI để lưu vào đây.', 'Tap the bookmark under an AI reply to save it here.')}</p>
        </div>
      )}
      <ul className="space-y-3">
        {shown.map((s) => (
          <li key={s.id} className="card p-4">
            <p className="line-clamp-6 whitespace-pre-wrap text-sm">{s.text}</p>
            <div className="mt-3 flex flex-wrap items-center gap-1">
              <span className="mr-auto text-[11px] text-muted">{timeAgo(new Date(s.at).toISOString(), lang)}</span>
              <button className="icon-btn !h-8 !w-8" onClick={() => void copy(s)} aria-label={tr('Sao chép', 'Copy')} title={tr('Sao chép', 'Copy')}>{copied === s.id ? <Check size={14} /> : <Copy size={14} />}</button>
              <button className="icon-btn !h-8 !w-8" onClick={() => setCard({ text: s.text, theme: 'sun', url: null, err: '' })} aria-label={tr('Tạo ảnh trích dẫn', 'Make quote image')} title={tr('Tạo ảnh trích dẫn', 'Make quote image')}><ImageDown size={14} /></button>
              {s.conv && <Link className="icon-btn !h-8 !w-8" href={`/c/${s.conv}`} aria-label={tr('Mở cuộc trò chuyện', 'Open chat')} title={tr('Mở cuộc trò chuyện', 'Open chat')}><MessageSquare size={14} /></Link>}
              <button className="icon-btn !h-8 !w-8 hover:!text-danger" onClick={() => remove(s.id)} aria-label={tr('Bỏ lưu', 'Remove')} title={tr('Bỏ lưu', 'Remove')}><Trash2 size={14} /></button>
            </div>
          </li>
        ))}
      </ul>

      {card && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4" onClick={() => setCard(null)} role="dialog" aria-modal="true">
          <div className="card flex max-h-full w-full max-w-md flex-col overflow-hidden p-4" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center"><h2 className="font-display flex-1 text-lg">{tr('Ảnh trích dẫn', 'Quote image')}</h2><button className="icon-btn" onClick={() => setCard(null)} aria-label="close"><X size={18} /></button></div>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {CARD_THEMES.map((t) => <button key={t.id} onClick={() => setCard({ ...card, theme: t.id, url: null })} className={`rounded-full border px-3 py-1 text-xs ${card.theme === t.id ? 'border-primary bg-primary/10' : 'border-line text-muted'}`}>{t.name}</button>)}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto rounded-lg bg-surface2">
              {card.url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={card.url} alt="" className="w-full" /> : <p className="p-10 text-center text-sm text-muted">{card.err || tr('Đang tạo ảnh…', 'Creating…')}</p>}
            </div>
            {card.url && <a href={card.url} download="baochat-trich-dan.png" className="btn btn-primary mt-3 justify-center"><ImageDown size={15} /> {tr('Tải ảnh PNG', 'Download PNG')}</a>}
          </div>
        </div>
      )}
    </Page>
  );
}
