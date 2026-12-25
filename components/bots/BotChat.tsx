'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import VerifiedBadge from '@/components/VerifiedBadge';
import { ArrowLeft, ArrowUp, Check, Flag, Heart, Info, Link2, Pencil, RotateCcw, X } from 'lucide-react';
import Markdown from '@/components/Markdown';
import { ErrorNote, Spinner } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { api } from '@/lib/client/api';
import { BOT_CSP } from '@/lib/client/bot-template';
import { BotCover } from '@/components/bots/BotCard';

type Bot = { id: string; name: string; emoji: string; tagline: string; intro: string; greeting: string; starters: string[]; ui_mode: 'default' | 'html'; html: string | null; is_public: boolean; uses: number; likes: number; liked: boolean; mine: boolean; categories: string[]; persona: string; has_cover: boolean; ver: number | string; author_id: string | null; author_name: string; owner_badge?: 'maker' | 'business' | null };
type Msg = { role: 'user' | 'assistant'; content: string };

export default function BotChat({ id }: { id: string }) {
  const { tr } = useApp();
  const [bot, setBot] = useState<Bot | null>(null);
  const [err, setErr] = useState('');
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState('');
  const [info, setInfo] = useState(false);
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState('');
  const msgsRef = useRef<Msg[]>([]);
  const busyRef = useRef(false);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const key = `bc_botchat_${id}`;

  useEffect(() => {
    let dead = false;
    api<{ bot: Bot }>(`/api/bots/${id}`).then((d) => { if (!dead) setBot(d.bot); }).catch((e) => { if (!dead) setErr(e instanceof Error ? e.message : String(e)); });
    try {
      const l = JSON.parse(localStorage.getItem(key) || '[]');
      if (Array.isArray(l)) { msgsRef.current = l; setMsgs(l); }
    } catch { /* bỏ qua */ }
    return () => { dead = true; };
  }, [id, key]);

  const toFrame = useCallback((m: Record<string, unknown>) => {
    frameRef.current?.contentWindow?.postMessage({ ...m }, '*');
  }, []);

  const commit = useCallback((l: Msg[]) => {
    msgsRef.current = l;
    setMsgs(l);
    try { localStorage.setItem(key, JSON.stringify(l.slice(-40))); } catch { /* bỏ qua */ }
  }, [key]);

  const ask = useCallback(async (text: string) => {
    const t = text.trim().slice(0, 4000);
    if (!t || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setErr('');
    const next = [...msgsRef.current, { role: 'user' as const, content: t }];
    commit(next);
    toFrame({ baochat: 'typing', on: true });
    try {
      const win = next.slice(-20);
      while (win.length && win[0].role === 'assistant') win.shift();
      const d = await api<{ text: string }>(`/api/bots/${id}/chat`, { method: 'POST', body: { messages: win } });
      commit([...msgsRef.current, { role: 'assistant', content: d.text }]);
      toFrame({ baochat: 'typing', on: false });
      toFrame({ baochat: 'reply', text: d.text });
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      setErr(m);
      toFrame({ baochat: 'typing', on: false });
      toFrame({ baochat: 'error', message: m });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [id, commit, toFrame]);

  const clear = useCallback(() => {
    commit([]);
    setErr('');
    if (bot) toFrame({ baochat: 'init', bot: { name: bot.name, emoji: bot.emoji, tagline: bot.tagline, intro: bot.intro, greeting: bot.greeting, starters: bot.starters }, history: [] });
  }, [bot, commit, toFrame]);

  // Cầu nối với giao diện HTML (khung cô lập)
  useEffect(() => {
    if (!bot || bot.ui_mode !== 'html') return;
    const h = (e: MessageEvent) => {
      if (e.source !== frameRef.current?.contentWindow) return;
      const d = e.data as { baochat?: string; text?: unknown } | null;
      if (!d || typeof d !== 'object') return;
      if (d.baochat === 'ready') toFrame({ baochat: 'init', bot: { name: bot.name, emoji: bot.emoji, tagline: bot.tagline, intro: bot.intro, greeting: bot.greeting, starters: bot.starters }, history: msgsRef.current });
      else if (d.baochat === 'send' && typeof d.text === 'string') void ask(d.text);
      else if (d.baochat === 'clear') clear();
    };
    window.addEventListener('message', h);
    return () => window.removeEventListener('message', h);
  }, [bot, ask, clear, toFrame]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [msgs, busy]);

  const like = async () => {
    if (!bot) return;
    try {
      const d = await api<{ liked: boolean; likes: number }>(`/api/bots/${id}/like`, { method: 'POST' });
      setBot((b) => (b ? { ...b, liked: d.liked, likes: d.likes } : b));
    } catch (e) { setNote(e instanceof Error ? e.message : String(e)); }
  };
  const share = async () => {
    try { await navigator.clipboard.writeText(`${window.location.origin}/bots/${id}`); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* bỏ qua */ }
  };
  const report = async () => {
    if (!confirm(tr('Báo cáo chatbot này vì nội dung không phù hợp?', 'Report this chatbot for inappropriate content?'))) return;
    try { await api(`/api/bots/${id}/report`, { method: 'POST' }); setNote(tr('Đã gửi báo cáo, cảm ơn bạn.', 'Report sent, thank you.')); } catch (e) { setNote(e instanceof Error ? e.message : String(e)); }
  };

  if (err && !bot) return <div className="p-6"><ErrorNote>{err}</ErrorNote><Link href="/bots" className="btn btn-ghost mt-4 inline-flex"><ArrowLeft size={15} /> {tr('Về thư viện chatbot', 'Back to bots')}</Link></div>;
  if (!bot) return <div className="flex h-full items-center justify-center text-muted"><Spinner /></div>;

  const submit = () => { const v = input; setInput(''); void ask(v); };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b border-line px-3 py-2.5 sm:px-5">
        <Link href="/bots" className="icon-btn" aria-label={tr('Thư viện chatbot', 'Bots')}><ArrowLeft size={18} /></Link>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface2 text-lg">{bot.emoji}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{bot.name}</p>
          <p className="truncate text-[11px] text-muted">{bot.tagline || tr(`bởi ${bot.author_name}`, `by ${bot.author_name}`)}</p>
        </div>
        <button className="icon-btn" onClick={() => setInfo(true)} aria-label={tr('Giới thiệu', 'About')} title={tr('Giới thiệu', 'About')}><Info size={17} /></button>
        <button className="icon-btn" onClick={clear} aria-label={tr('Cuộc trò chuyện mới', 'New conversation')} title={tr('Cuộc trò chuyện mới', 'New conversation')}><RotateCcw size={16} /></button>
        <button className={`icon-btn ${bot.liked ? '!text-danger' : ''}`} onClick={() => void like()} aria-label={tr('Yêu thích', 'Like')} title={`${bot.likes} ${tr('lượt thích', 'likes')}`}><Heart size={16} fill={bot.liked ? 'currentColor' : 'none'} /></button>
        {bot.is_public && <button className="icon-btn" onClick={() => void share()} aria-label={tr('Sao chép liên kết', 'Copy link')} title={tr('Sao chép liên kết', 'Copy link')}>{copied ? <Check size={16} /> : <Link2 size={16} />}</button>}
        {bot.mine ? <Link href={`/bots/${id}/edit`} className="icon-btn" aria-label={tr('Sửa', 'Edit')} title={tr('Sửa', 'Edit')}><Pencil size={16} /></Link> : <button className="icon-btn" onClick={() => void report()} aria-label={tr('Báo cáo', 'Report')} title={tr('Báo cáo', 'Report')}><Flag size={16} /></button>}
      </div>
      {note && <p className="shrink-0 bg-surface2 px-4 py-1.5 text-center text-xs text-muted">{note}</p>}

      {bot.ui_mode === 'html' && bot.html ? (
        <iframe ref={frameRef} title={bot.name} sandbox="allow-scripts" srcDoc={BOT_CSP + bot.html} className="min-h-0 w-full flex-1 border-0 bg-white" onLoad={() => toFrame({ baochat: 'init', bot: { name: bot.name, emoji: bot.emoji, tagline: bot.tagline, intro: bot.intro, greeting: bot.greeting, starters: bot.starters }, history: msgsRef.current })} />
      ) : (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-3xl space-y-5 px-4 py-6 sm:px-6">
              {msgs.length === 0 && (
                <div className="py-6 text-center">
                  <BotCover b={bot} className="mx-auto mb-4 aspect-[2/1] w-full max-w-md rounded-2xl" />
                  <span className="mx-auto -mt-12 grid h-16 w-16 place-items-center rounded-full border-4 border-bg bg-surface2 text-3xl">{bot.emoji}</span>
                  <h1 className="font-display mt-3 text-2xl">{bot.name}</h1>
                  <div className="mt-2 flex flex-wrap justify-center gap-1">
                    {bot.persona && <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs text-primary">{bot.persona}</span>}
                    {bot.categories.map((c) => <span key={c} className="rounded-full bg-surface2 px-2.5 py-0.5 text-xs text-muted">{c}</span>)}
                  </div>
                  {bot.intro && <p className="mx-auto mt-2 max-w-md whitespace-pre-wrap text-sm text-muted">{bot.intro}</p>}
                  {bot.starters.length > 0 && (
                    <div className="mx-auto mt-5 grid max-w-md gap-2">
                      {bot.starters.map((s) => <button key={s} onClick={() => void ask(s)} className="rounded-xl border border-line bg-surface px-4 py-2.5 text-left text-sm transition-colors hover:border-primary/60 hover:bg-surface2">{s}</button>)}
                    </div>
                  )}
                </div>
              )}
              {msgs.length === 0 && bot.greeting && (
                <div className="flex gap-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface2">{bot.emoji}</span><div className="min-w-0 rounded-2xl rounded-tl-md bg-surface2 px-4 py-3 text-sm"><Markdown>{bot.greeting}</Markdown></div></div>
              )}
              {msgs.map((m, i) => m.role === 'user' ? (
                <div key={i} className="flex justify-end"><div data-priv className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-primary/15 px-4 py-3 text-sm leading-7">{m.content}</div></div>
              ) : (
                <div key={i} className="flex gap-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface2">{bot.emoji}</span><div className="min-w-0 flex-1 text-sm"><Markdown>{m.content}</Markdown></div></div>
              ))}
              {busy && <div className="flex items-center gap-3 text-muted"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface2">{bot.emoji}</span><span className="cursor-block" /></div>}
              {err && <ErrorNote>{err}</ErrorNote>}
              <div ref={endRef} />
            </div>
          </div>
          <div className="composer-wrap shrink-0 border-t border-line px-3 py-3 sm:px-5">
            <div className="mx-auto flex max-w-3xl items-end gap-2">
              <textarea
                className="input max-h-40 min-h-[2.75rem] flex-1 resize-none"
                rows={1}
                value={input}
                maxLength={4000}
                placeholder={tr(`Nhắn cho ${bot.name}`, `Message ${bot.name}`)}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) { e.preventDefault(); submit(); } }}
              />
              <button className="btn btn-primary !h-11 !w-11 shrink-0 !p-0" onClick={submit} disabled={busy || !input.trim()} aria-label={tr('Gửi', 'Send')}><ArrowUp size={18} /></button>
            </div>
          </div>
        </>
      )}

      {info && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-black/50 p-4" onClick={() => setInfo(false)} role="dialog" aria-modal="true">
          <div className="card w-full max-w-md p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center"><h2 className="font-display flex-1 text-xl">{bot.emoji} {bot.name}</h2><button className="icon-btn" onClick={() => setInfo(false)} aria-label="close"><X size={18} /></button></div>
            {bot.tagline && <p className="text-sm">{bot.tagline}</p>}
            {bot.intro && <p className="mt-2 whitespace-pre-wrap text-sm text-muted">{bot.intro}</p>}
            <p className="mt-3 text-xs text-muted">{tr('Tạo bởi', 'By')} {bot.author_id ? <Link href={`/bots/author/${bot.author_id}`} className="underline">{bot.author_name}</Link> : bot.author_name} <VerifiedBadge kind={bot.owner_badge} label size={13} /> · {bot.uses} {tr('lượt trò chuyện', 'chats')} · {bot.likes} {tr('lượt thích', 'likes')}</p>
            <p className="mt-2 text-xs text-muted">{tr('Chatbot do người dùng tạo, câu trả lời của AI có thể sai. Trò chuyện với chatbot không tốn token; lịch sử được lưu trên thiết bị này.', 'User-made chatbot; AI answers can be wrong. Chatting is free of tokens; history is stored on this device.')}</p>
            {bot.ui_mode === 'html' && !bot.mine && <p className="mt-2 text-xs text-muted">{tr('Giao diện do người tạo cung cấp, chạy trong khung cô lập: không đọc được tài khoản hay dữ liệu của bạn và không truy cập được mạng.', 'The interface is supplied by the creator and runs in an isolated frame: it cannot read your account or data, or reach the network.')}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
