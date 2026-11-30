'use client';

import { useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Check, Coins, HeartPulse, LogOut, Menu, Moon, Pencil, Pin, PinOff, Plus, Search, Settings, Shield, SlidersHorizontal, Sun, Trash2, Users, Wand2, X } from 'lucide-react';
import { Avatar, Countdown, Logo, Spinner } from './ui';
import CountUp from './fx/CountUp';
import CommandPalette from './CommandPalette';
import NudgeBar from './NudgeBar';
import ReminderWatcher from './ReminderWatcher';
import GuestBar from './GuestBar';
import HabitWatcher from './HabitWatcher';
import FocusMode from './FocusMode';
import { useApp } from './Providers';
import { api } from '@/lib/client/api';
import { timeAgo } from '@/lib/client/util';

type Conv = { id: string; title: string; updated_at: string; pinned?: boolean };

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { me, tr, lang, convVersion, bumpConvs, theme, setTheme } = useApp();
  const gid = useId();
  const pathname = usePathname();
  const router = useRouter();
  const [convs, setConvs] = useState<Conv[] | null>(null);
  const [query, setQuery] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState('');
  const activeId = pathname.match(/^\/c\/([0-9a-f-]{36})$/)?.[1];

  useEffect(() => {
    const t = setTimeout(
      () => {
        api<{ conversations: Conv[] }>(`/api/conversations${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''}`)
          .then((d) => setConvs(d.conversations))
          .catch(() => setConvs([]));
      },
      query ? 250 : 0,
    );
    return () => clearTimeout(t);
  }, [query, convVersion]);

  async function del(id: string) {
    if (!confirm(tr('Xóa cuộc trò chuyện này?', 'Delete this conversation?'))) return;
    await api(`/api/conversations/${id}`, { method: 'DELETE' });
    bumpConvs();
    if (activeId === id) router.push('/');
  }
  async function togglePin(c: Conv) {
    await api(`/api/conversations/${c.id}`, { method: 'PATCH', body: { pinned: !c.pinned } });
    bumpConvs();
  }
  async function rename(id: string) {
    const title = renameVal.trim();
    setRenaming(null);
    if (!title) return;
    await api(`/api/conversations/${id}`, { method: 'PATCH', body: { title } });
    bumpConvs();
  }

  const nav = [
    { href: '/studio', icon: Wand2, label: 'Studio' },
    { href: '/life', icon: BookOpen, label: tr('Sổ tay', 'Notebook') },
    { href: '/care', icon: HeartPulse, label: tr('Tiện ích', 'Toolkit') },
    { href: '/rooms', icon: Users, label: tr('Phòng AI', 'AI rooms') },
    { href: '/personalize', icon: SlidersHorizontal, label: tr('Cá nhân hóa', 'Personalize') },
    { href: '/tokens', icon: Coins, label: tr('Token', 'Tokens') },
    { href: '/settings', icon: Settings, label: tr('Cài đặt', 'Settings') },
    ...(me?.user.isAdmin ? [{ href: '/admin', icon: Shield, label: tr('Quản trị', 'Admin') }] : []),
  ];

  const t = me?.tokens;
  const pct = t && !t.unlimited && t.quota ? Math.max(0, Math.min(100, ((t.balance ?? 0) / t.quota) * 100)) : 100;

  return (
    <div className="flex h-full flex-col bg-bg">
      <div className="flex items-center justify-between px-4 pb-4 pt-5">
        <Link href="/" onClick={onNavigate}>
          <Logo />
        </Link>
      </div>

      <div className="px-3">
        <Link href="/" onClick={onNavigate} className="btn-ghost w-full justify-start !px-3 hover:border-primary hover:!bg-transparent">
          <Plus size={16} strokeWidth={1.5} /> {tr('Cuộc trò chuyện mới', 'New chat')}
        </Link>
        <div className="relative mt-2">
          <Search size={14} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input !bg-transparent pl-9 pr-16" placeholder={tr('Tìm cuộc trò chuyện', 'Search conversations')} value={query} onChange={(e) => setQuery(e.target.value)} />
          <span className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 gap-1 lg:flex">
            <kbd>Ctrl</kbd>
            <kbd>K</kbd>
          </span>
        </div>
      </div>

      <div className="mt-4 flex-1 overflow-y-auto px-2">
        <p className="mono-label px-3 pb-2">{tr('gần đây', 'recent')}</p>
        {convs === null && (
          <div className="flex justify-center py-6 text-muted">
            <Spinner />
          </div>
        )}
        {convs?.length === 0 && <p className="px-2 py-3 text-sm text-muted">{query ? tr('Không tìm thấy.', 'No results.') : tr('Chưa có cuộc trò chuyện nào.', 'No conversations yet.')}</p>}
        <ul className="space-y-0.5">
          {convs?.map((c) => (
            <li key={c.id} className="group relative">
              {renaming === c.id ? (
                <div className="flex items-center gap-1 px-1 py-1">
                  <input
                    autoFocus
                    className="input !py-1.5"
                    value={renameVal}
                    onChange={(e) => setRenameVal(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') rename(c.id);
                      if (e.key === 'Escape') setRenaming(null);
                    }}
                  />
                  <button className="icon-btn !h-8 !w-8" onClick={() => rename(c.id)} aria-label="OK">
                    <Check size={15} strokeWidth={1.5} />
                  </button>
                </div>
              ) : (
                <>
                  <Link
                    href={`/c/${c.id}`}
                    onClick={onNavigate}
                    className={`relative block rounded-md px-3 py-2 pr-24 text-sm transition-colors duration-150 ${activeId === c.id ? 'text-ink' : 'text-muted hover:bg-surface hover:text-ink'}`}
                  >
                    {activeId === c.id && <motion.span layoutId={`conv-${gid}`} className="absolute inset-0 rounded-md bg-surface2" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
                    <span className="relative flex items-center gap-1.5 truncate">{c.pinned && <Pin size={11} strokeWidth={1.5} className="shrink-0 text-primary" />}<span className="truncate">{c.title}</span></span>
                    <span className="relative block font-mono text-[11px] opacity-70">{timeAgo(c.updated_at, lang)}</span>
                  </Link>
                  <div className="absolute right-1.5 top-1/2 hidden -translate-y-1/2 gap-0.5 group-hover:flex max-lg:flex">
                    <button className="icon-btn !h-7 !w-7" aria-label={tr('Ghim', 'Pin')} title={c.pinned ? tr('Bỏ ghim', 'Unpin') : tr('Ghim', 'Pin')} onClick={() => togglePin(c)}>
                      {c.pinned ? <PinOff size={13} strokeWidth={1.5} /> : <Pin size={13} strokeWidth={1.5} />}
                    </button>
                    <button
                      className="icon-btn !h-7 !w-7"
                      aria-label={tr('Đổi tên', 'Rename')}
                      onClick={() => {
                        setRenaming(c.id);
                        setRenameVal(c.title);
                      }}
                    >
                      <Pencil size={13} strokeWidth={1.5} />
                    </button>
                    <button className="icon-btn !h-7 !w-7 hover:!text-danger" aria-label={tr('Xóa', 'Delete')} onClick={() => del(c.id)}>
                      <Trash2 size={13} strokeWidth={1.5} />
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      </div>

      <nav className="border-t border-line px-2 py-3">
        {nav.map((n) => {
          const active = pathname === n.href || pathname.startsWith(n.href + '/');
          return (
            <Link key={n.href} href={n.href} onClick={onNavigate} className={`relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors duration-150 ${active ? 'text-ink' : 'text-muted hover:bg-surface hover:text-ink'}`}>
              {active && <motion.span layoutId={`nav-${gid}`} className="absolute inset-0 rounded-md bg-surface2" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
              <n.icon size={16} strokeWidth={1.5} className={`relative ${active ? 'text-primary' : ''}`} /> <span className="relative">{n.label}</span>
            </Link>
          );
        })}
      </nav>

      {me && (
        <div className="border-t border-line p-3">
          <Link href="/tokens" onClick={onNavigate} className="mb-4 block rounded-md border border-line px-3 py-2 transition-colors duration-150 hover:border-primary">
            <div className="flex items-baseline justify-between">
              <span className="mono-label">token</span>
              <span className="font-mono text-sm">{t?.unlimited ? '∞' : <CountUp value={t?.balance} />}</span>
            </div>
            <div className="mt-2 h-px bg-line">
              <motion.div className="h-px bg-primary" initial={false} animate={{ width: `${pct}%` }} transition={{ duration: 0.6, ease: [0.2, 0, 0, 1] }} />
            </div>
            {t && !t.unlimited && (t.balance ?? 0) <= 0 && (
              <p className="mt-2 font-mono text-[11px] text-danger">
                {tr('reset sau', 'resets in')} <Countdown resetAt={t.resetAt} serverNow={t.serverNow} />
              </p>
            )}
          </Link>
          <div className="flex items-center gap-1">
            <Avatar name={me.user.displayName} url={me.user.avatarUrl} size={34} />
            <div className="ml-3 min-w-0 flex-1">
              <p className="truncate text-sm">{me.user.displayName}</p>
              <p className="truncate font-mono text-[11px] text-muted">{me.user.publicId}</p>
            </div>
            <button className="icon-btn" aria-label={tr('Đổi giao diện sáng tối', 'Toggle theme')} title={tr('Đổi giao diện sáng tối', 'Toggle theme')} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={theme} initial={{ rotate: -60, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 60, opacity: 0 }} transition={{ duration: 0.15 }} className="inline-flex">
                  {theme === 'dark' ? <Sun size={16} strokeWidth={1.5} /> : <Moon size={16} strokeWidth={1.5} />}
                </motion.span>
              </AnimatePresence>
            </button>
            <button
              className="icon-btn"
              aria-label={tr('Đăng xuất', 'Sign out')}
              title={tr('Đăng xuất', 'Sign out')}
              onClick={async () => {
                await api('/api/auth/logout', { method: 'POST' });
                window.location.href = '/login';
              }}
            >
              <LogOut size={16} strokeWidth={1.5} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { me, loading, tr } = useApp();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);

  // Cookie hết hạn/bị khóa: xóa cookie rồi về trang đăng nhập (tránh vòng lặp redirect với middleware)
  useEffect(() => {
    if (!loading && !me) {
      fetch('/api/auth/logout', { method: 'POST' }).finally(() => {
        window.location.href = '/login';
      });
    }
  }, [loading, me]);

  if (loading || !me) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-muted">
          <Logo size={44} />
          <Spinner />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[100dvh] overflow-hidden">
      <aside className="hide-in-focus hidden w-64 shrink-0 border-r border-line lg:block">
        <Sidebar />
      </aside>

      <AnimatePresence>
        {open && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-black/50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.aside
              className="fixed inset-y-0 left-0 z-50 w-[82%] max-w-xs border-r border-line lg:hidden"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
            >
              <button className="icon-btn absolute right-2 top-3 z-10" onClick={() => setOpen(false)} aria-label="Close">
                <X size={16} strokeWidth={1.5} />
              </button>
              <Sidebar onNavigate={() => setOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 items-center gap-2 border-b border-line px-3 lg:hidden">
          <button className="icon-btn" onClick={() => setOpen(true)} aria-label={tr('Mở menu', 'Open menu')}>
            <Menu size={18} strokeWidth={1.5} />
          </button>
          <Logo size={26} />
        </header>
        <main className="flex min-h-0 flex-1 flex-col"><GuestBar /><HabitWatcher /><ReminderWatcher /><NudgeBar /><div className="min-h-0 flex-1">{children}</div></main>
      </div>
      <CommandPalette />
      <FocusMode />
    </div>
  );
}
