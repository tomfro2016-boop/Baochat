'use client';

import { useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { LayoutGrid, MessageSquare, ChevronDown, Archive, BarChart3, Wrench, BookOpen, Check, Coins, Download, Folder, HeartPulse, LogOut, Menu, MoreHorizontal, Moon, Pencil, PenLine, Pin, PinOff, Plus, Search, Settings, Shield, SlidersHorizontal, Star, Sun, Trash2, Users, Wand2, X } from 'lucide-react';
import { Avatar, Countdown, Logo, Spinner } from './ui';
import CountUp from './fx/CountUp';
import CommandPalette from './CommandPalette';
import NudgeBar from './NudgeBar';
import ReminderWatcher from './ReminderWatcher';
import GuestBar from './GuestBar';
import HabitWatcher from './HabitWatcher';
import FocusMode from './FocusMode';
import Shortcuts from './Shortcuts';
import { useApp } from './Providers';
import { api } from '@/lib/client/api';
import { timeAgo } from '@/lib/client/util';

type Conv = { id: string; title: string; updated_at: string; pinned?: boolean; starred?: boolean; archived?: boolean; folder?: string | null };
type View = 'all' | 'starred' | 'archived';

function groupLabel(iso: string, tr: (a: string, b: string) => string) {
  const d = new Date(iso);
  const now = new Date();
  const day = (x: Date) => Math.floor(new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime() / 86400000);
  const diff = day(now) - day(d);
  if (diff <= 0) return tr('Hôm nay', 'Today');
  if (diff === 1) return tr('Hôm qua', 'Yesterday');
  if (diff <= 7) return tr('7 ngày qua', 'Last 7 days');
  if (diff <= 30) return tr('30 ngày qua', 'Last 30 days');
  return tr('Cũ hơn', 'Older');
}

function NavLink({ n, active, gid, onNavigate }: { n: { href: string; icon: typeof Pin; label: string }; active: boolean; gid: string; onNavigate?: () => void }) {
  return (
    <Link href={n.href} onClick={onNavigate} className={`relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors duration-150 ${active ? 'bg-surface2 text-ink' : 'text-muted hover:bg-surface hover:text-ink'}`}>
      <n.icon size={16} strokeWidth={1.5} className={`relative ${active ? 'text-primary' : ''}`} /> <span className="relative">{n.label}</span>
    </Link>
  );
}

function Sidebar({ onNavigate, variant = 'full' }: { onNavigate?: () => void; variant?: 'full' | 'panel' }) {
  const { me, tr, lang, convVersion, bumpConvs, theme, setTheme } = useApp();
  const gid = useId();
  const pathname = usePathname();
  const router = useRouter();
  const [convs, setConvs] = useState<Conv[] | null>(null);
  const [query, setQuery] = useState('');
  const [view, setView] = useState<View>('all');
  const [folder, setFolder] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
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

  useEffect(() => {
    if (!menuFor) return;
    const close = () => setMenuFor(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [menuFor]);

  async function del(id: string) {
    if (!confirm(tr('Xóa cuộc trò chuyện này?', 'Delete this conversation?'))) return;
    await api(`/api/conversations/${id}`, { method: 'DELETE' });
    bumpConvs();
    if (activeId === id) router.push('/');
  }
  async function patch(id: string, body: Record<string, unknown>) {
    await api(`/api/conversations/${id}`, { method: 'PATCH', body });
    bumpConvs();
  }
  async function rename(id: string) {
    const title = renameVal.trim();
    setRenaming(null);
    if (!title) return;
    await patch(id, { title });
  }
  async function moveFolder(c: Conv) {
    const hint = folders.length ? `\n${tr('Đã có', 'Existing')}: ${folders.join(', ')}` : '';
    const v = prompt(`${tr('Tên thư mục (để trống để bỏ khỏi thư mục)', 'Folder name (empty to remove)')}${hint}`, c.folder ?? '');
    if (v === null) return;
    await patch(c.id, { folder: v.trim().slice(0, 40) || null });
  }

  const folders = Array.from(new Set((convs ?? []).filter((c) => c.folder && !c.archived).map((c) => c.folder as string))).sort();
  const searching = !!query.trim();
  const shown = (convs ?? []).filter((c) => {
    if (searching) return true;
    if (view === 'archived') return !!c.archived;
    if (c.archived) return false;
    if (view === 'starred') return !!c.starred;
    return folder ? c.folder === folder : true;
  });
  const pinned = !searching && view === 'all' && !folder ? shown.filter((c) => c.pinned) : [];
  const rest = shown.filter((c) => !pinned.includes(c));
  const groups: { label: string; items: Conv[] }[] = [];
  if (pinned.length) groups.push({ label: tr('Đã ghim', 'Pinned'), items: pinned });
  for (const c of rest) {
    const label = searching ? tr('Kết quả', 'Results') : groupLabel(c.updated_at, tr);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(c);
    else groups.push({ label, items: [c] });
  }

  const main = [
    { href: '/studio', icon: Wand2, label: 'Studio' },
    { href: '/life', icon: BookOpen, label: tr('Sổ tay', 'Notebook') },
    { href: '/rooms', icon: Users, label: tr('Phòng AI', 'AI rooms') },
  ];
  const tools = [
    { href: '/tools', icon: PenLine, label: tr('Công cụ viết', 'Writing tools') },
    { href: '/toolbox', icon: Wrench, label: tr('Hộp đồ nghề', 'Toolbox') },
    { href: '/care', icon: HeartPulse, label: tr('Tiện ích đời sống', 'Life toolkit') },
    { href: '/stats', icon: BarChart3, label: tr('Thống kê', 'Statistics') },
  ];
  const quick = [
    { href: '/personalize', icon: SlidersHorizontal, label: tr('Cá nhân hóa', 'Personalize') },
    { href: '/settings', icon: Settings, label: tr('Cài đặt', 'Settings') },
    ...(me?.user.isAdmin ? [{ href: '/admin', icon: Shield, label: tr('Quản trị', 'Admin') }] : []),
  ];
  const isOn = (h: string) => pathname === h || pathname.startsWith(h + '/');
  const toolsActive = tools.some((x) => isOn(x.href));
  const [toolsOpen, setToolsOpen] = useState(false);
  const showTools = toolsOpen || toolsActive;

  const t = me?.tokens;
  const pct = t && !t.unlimited && t.quota ? Math.max(0, Math.min(100, ((t.balance ?? 0) / t.quota) * 100)) : 100;

  const MenuItem = ({ icon: Icon, label, onClick, danger }: { icon: typeof Pin; label: string; onClick: () => void; danger?: boolean }) => (
    <button
      className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-surface2 ${danger ? 'text-danger' : 'text-ink'}`}
      onClick={(e) => {
        e.stopPropagation();
        setMenuFor(null);
        onClick();
      }}
    >
      <Icon size={13} strokeWidth={1.5} /> {label}
    </button>
  );

  return (
    <div className="flex h-full flex-col bg-bg">
      <div className="flex items-center justify-between px-4 pb-3 pt-5">
        {variant === 'full' ? (
          <Link href="/" onClick={onNavigate}>
            <Logo />
          </Link>
        ) : (
          <h2 className="text-base font-semibold tracking-tight">{tr('Hội thoại', 'Conversations')}</h2>
        )}
      </div>

      <div className="px-3">
        <Link href="/" onClick={onNavigate} className="btn-primary w-full !h-9 justify-start !px-3">
          <Plus size={16} strokeWidth={1.75} /> {tr('Cuộc trò chuyện mới', 'New chat')}
          <span className="ml-auto hidden gap-1 opacity-80 lg:flex"><kbd className="!border-white/30 !bg-white/10 !text-inherit">Alt</kbd><kbd className="!border-white/30 !bg-white/10 !text-inherit">N</kbd></span>
        </Link>
        <div className="relative mt-2">
          <Search size={14} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input !bg-transparent pl-9 pr-16" placeholder={tr('Tìm cuộc trò chuyện', 'Search conversations')} value={query} onChange={(e) => setQuery(e.target.value)} />
          <span className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 gap-1 lg:flex">
            <kbd>Ctrl</kbd>
            <kbd>K</kbd>
          </span>
        </div>
        <div className="seg mt-2 w-full">
          {([['all', tr('Tất cả', 'All'), null], ['starred', tr('Sao', 'Starred'), Star], ['archived', tr('Lưu trữ', 'Archive'), Archive]] as const).map(([k, l, Ic]) => (
            <button key={k} aria-pressed={view === k} className="flex flex-1 items-center justify-center gap-1" onClick={() => { setView(k); setFolder(null); }}>
              {Ic && <Ic size={12} strokeWidth={1.75} />} {l}
            </button>
          ))}
        </div>
        {view === 'all' && folders.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            <button className={`chip transition-colors ${folder === null ? '!border-primary !text-ink' : 'hover:text-ink'}`} onClick={() => setFolder(null)}>{tr('Mọi thư mục', 'All')}</button>
            {folders.map((f) => (
              <button key={f} className={`chip transition-colors ${folder === f ? '!border-primary !text-ink' : 'hover:text-ink'}`} onClick={() => setFolder(folder === f ? null : f)}>
                <Folder size={11} strokeWidth={1.75} /> {f}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-3 flex-1 overflow-y-auto px-2 pb-2">
        {convs === null && (
          <div className="flex justify-center py-6 text-muted">
            <Spinner />
          </div>
        )}
        {convs !== null && shown.length === 0 && (
          <p className="px-2 py-3 text-sm text-muted">
            {searching ? tr('Không tìm thấy.', 'No results.') : view === 'starred' ? tr('Chưa gắn sao cuộc nào.', 'Nothing starred.') : view === 'archived' ? tr('Kho lưu trữ trống.', 'Archive is empty.') : tr('Chưa có cuộc trò chuyện nào.', 'No conversations yet.')}
          </p>
        )}
        {groups.map((g) => (
          <div key={g.label} className="mb-2">
            <p className="mono-label px-3 pb-1 pt-2">{g.label}</p>
            <ul className="space-y-0.5">
              {g.items.map((c) => (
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
                        className={`conv-row relative block rounded-lg px-3 py-2 pr-9 text-sm transition-colors duration-150 ${activeId === c.id ? 'bg-surface2 text-ink' : 'text-muted hover:bg-surface hover:text-ink'}`}
                      >
                        <span className="relative flex items-center gap-1.5 truncate">
                          {c.pinned && <Pin size={11} strokeWidth={1.75} className="shrink-0 text-primary" />}
                          {c.starred && <Star size={11} strokeWidth={1.75} className="shrink-0 fill-current text-primary" />}
                          <span className="truncate">{c.title}</span>
                        </span>
                        <span className="relative block truncate font-mono text-[11px] opacity-70">
                          {timeAgo(c.updated_at, lang)}{c.folder ? ` · ${c.folder}` : ''}
                        </span>
                      </Link>
                      <button
                        className={`icon-btn absolute right-1.5 top-1/2 !h-7 !w-7 -translate-y-1/2 ${menuFor === c.id ? '!flex' : 'hidden group-hover:flex max-lg:flex'}`}
                        aria-label={tr('Tùy chọn', 'Options')}
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuFor(menuFor === c.id ? null : c.id);
                        }}
                      >
                        <MoreHorizontal size={15} strokeWidth={1.75} />
                      </button>
                      {menuFor === c.id && (
                        <div className="absolute right-1 top-full z-30 mt-0.5 w-44 rounded-xl border border-line bg-surface p-1 shadow-xl" onClick={(e) => e.stopPropagation()}>
                          <MenuItem icon={c.pinned ? PinOff : Pin} label={c.pinned ? tr('Bỏ ghim', 'Unpin') : tr('Ghim lên đầu', 'Pin to top')} onClick={() => patch(c.id, { pinned: !c.pinned })} />
                          <MenuItem icon={Star} label={c.starred ? tr('Bỏ gắn sao', 'Unstar') : tr('Gắn sao', 'Star')} onClick={() => patch(c.id, { starred: !c.starred })} />
                          <MenuItem icon={Pencil} label={tr('Đổi tên', 'Rename')} onClick={() => { setRenaming(c.id); setRenameVal(c.title); }} />
                          <MenuItem icon={Folder} label={tr('Chuyển thư mục', 'Move to folder')} onClick={() => moveFolder(c)} />
                          <MenuItem icon={Archive} label={c.archived ? tr('Bỏ lưu trữ', 'Unarchive') : tr('Lưu trữ', 'Archive')} onClick={() => patch(c.id, { archived: !c.archived })} />
                          <MenuItem icon={Trash2} danger label={tr('Xóa', 'Delete')} onClick={() => del(c.id)} />
                        </div>
                      )}
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
        {convs !== null && convs.length > 0 && (
          <a href="/api/conversations/export" className="mx-1 mt-1 flex items-center gap-2 rounded-lg px-3 py-1.5 text-[11px] text-muted transition-colors hover:bg-surface hover:text-ink">
            <Download size={13} strokeWidth={1.5} /> {tr('Xuất tất cả hội thoại (.md)', 'Export all chats (.md)')}
          </a>
        )}
      </div>

      {variant === 'full' && <nav className="border-t border-line px-2 py-2">
        {main.map((n) => (
          <NavLink key={n.href} n={n} active={isOn(n.href)} gid={gid} onNavigate={onNavigate} />
        ))}
        <button
          onClick={() => setToolsOpen((o) => !o)}
          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors duration-150 ${toolsActive ? 'text-ink' : 'text-muted hover:bg-surface hover:text-ink'}`}
          aria-expanded={showTools}
        >
          <Wrench size={16} strokeWidth={1.5} className={toolsActive ? 'text-primary' : ''} /> {tr('Công cụ', 'Tools')}
          <ChevronDown size={14} strokeWidth={1.5} className={`ml-auto transition-transform duration-150 ${showTools ? 'rotate-180' : ''}`} />
        </button>
        {showTools && (
          <div className="ml-4 border-l border-line pl-1">
            {tools.map((n) => (
              <NavLink key={n.href} n={n} active={isOn(n.href)} gid={gid} onNavigate={onNavigate} />
            ))}
          </div>
        )}
      </nav>}

      {variant === 'full' && me && (
        <div className="border-t border-line p-3">
          <Link href="/tokens" onClick={onNavigate} className="mb-4 block rounded-md border border-line px-3 py-2 transition-colors duration-150 hover:border-primary">
            <div className="flex items-baseline justify-between">
              <span className="mono-label">token</span>
              <span className="font-mono text-sm">{t?.unlimited ? '∞' : <CountUp value={t?.balance} />}</span>
            </div>
            <div className="mt-2 h-px bg-line">
              <motion.div className="h-px w-full origin-left bg-primary" initial={false} animate={{ scaleX: pct / 100 }} transition={{ duration: 0.6, ease: [0.2, 0, 0, 1] }} />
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
            {quick.map((n) => (
              <Link key={n.href} href={n.href} onClick={onNavigate} title={n.label} aria-label={n.label} className={`icon-btn ${isOn(n.href) ? '!text-primary' : ''}`}>
                <n.icon size={16} strokeWidth={1.5} />
              </Link>
            ))}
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

/** Thanh biểu tượng bên trái (máy tính): điều hướng chính luôn nằm một chỗ, nội dung được nhiều chỗ hơn. */
function Rail({ panelOn, onTogglePanel }: { panelOn: boolean; onTogglePanel: () => void }) {
  const { me, tr, theme, setTheme } = useApp();
  const pathname = usePathname();
  const [toolsOpen, setToolsOpen] = useState(false);
  const isOn = (h: string) => pathname === h || pathname.startsWith(h + '/');
  const isChat = pathname === '/' || pathname.startsWith('/c/');
  useEffect(() => setToolsOpen(false), [pathname]);
  useEffect(() => {
    if (!toolsOpen) return;
    const close = () => setToolsOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [toolsOpen]);

  const main = [
    { href: '/studio', icon: Wand2, label: 'Studio' },
    { href: '/life', icon: BookOpen, label: tr('Sổ tay', 'Notebook') },
    { href: '/rooms', icon: Users, label: tr('Phòng AI', 'AI rooms') },
  ];
  const tools = [
    { href: '/tools', icon: PenLine, label: tr('Công cụ viết', 'Writing tools') },
    { href: '/toolbox', icon: Wrench, label: tr('Hộp đồ nghề', 'Toolbox') },
    { href: '/care', icon: HeartPulse, label: tr('Tiện ích đời sống', 'Life toolkit') },
    { href: '/stats', icon: BarChart3, label: tr('Thống kê', 'Statistics') },
  ];
  const low = [
    { href: '/personalize', icon: SlidersHorizontal, label: tr('Cá nhân hóa', 'Personalize') },
    { href: '/settings', icon: Settings, label: tr('Cài đặt', 'Settings') },
    ...(me?.user.isAdmin ? [{ href: '/admin', icon: Shield, label: tr('Quản trị', 'Admin') }] : []),
  ];
  const toolsActive = tools.some((x) => isOn(x.href));
  const t = me?.tokens;
  const pct = t && !t.unlimited && t.quota ? Math.max(0, Math.min(100, ((t.balance ?? 0) / t.quota) * 100)) : 100;
  const R = 15;
  const C = 2 * Math.PI * R;
  const btn = (on: boolean) => `relative flex h-11 w-11 items-center justify-center rounded-xl transition-colors duration-150 ${on ? 'bg-primary/15 text-primary' : 'text-muted hover:bg-surface2 hover:text-ink'}`;

  return (
    <nav className="hide-in-focus hidden w-16 shrink-0 flex-col items-center gap-1 border-r border-line bg-surface py-4 lg:flex" aria-label={tr('Điều hướng chính', 'Main navigation')}>
      <Link href="/" className="mb-3" title="Baochat" aria-label="Baochat">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" width={34} height={34} className="h-[34px] w-[34px]" />
      </Link>
      <Link href="/" className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-[rgb(var(--on-primary))] transition-transform duration-150 active:scale-95" title={tr('Cuộc trò chuyện mới (Alt+N)', 'New chat (Alt+N)')} aria-label={tr('Cuộc trò chuyện mới', 'New chat')}>
        <Plus size={20} strokeWidth={1.75} />
      </Link>
      {isChat ? (
        <button className={btn(panelOn)} onClick={onTogglePanel} title={tr('Danh sách hội thoại', 'Conversations')} aria-label={tr('Danh sách hội thoại', 'Conversations')} aria-pressed={panelOn}>
          <MessageSquare size={19} strokeWidth={1.5} />
        </button>
      ) : (
        <Link href="/" className={btn(false)} title={tr('Trò chuyện', 'Chat')} aria-label={tr('Trò chuyện', 'Chat')}>
          <MessageSquare size={19} strokeWidth={1.5} />
        </Link>
      )}
      {main.map((n) => (
        <Link key={n.href} href={n.href} className={btn(isOn(n.href))} title={n.label} aria-label={n.label}>
          <n.icon size={19} strokeWidth={1.5} />
        </Link>
      ))}
      <div className="relative">
        <button className={btn(toolsActive || toolsOpen)} title={tr('Công cụ', 'Tools')} aria-label={tr('Công cụ', 'Tools')} aria-expanded={toolsOpen} onClick={(e) => { e.stopPropagation(); setToolsOpen((o) => !o); }}>
          <LayoutGrid size={19} strokeWidth={1.5} />
        </button>
        {toolsOpen && (
          <div className="absolute left-full top-0 z-50 ml-2 w-52 rounded-xl border border-line bg-surface p-1.5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            {tools.map((n) => (
              <Link key={n.href} href={n.href} className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${isOn(n.href) ? 'bg-surface2 text-ink' : 'text-muted hover:bg-surface2 hover:text-ink'}`}>
                <n.icon size={16} strokeWidth={1.5} className={isOn(n.href) ? 'text-primary' : ''} /> {n.label}
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="mt-auto flex flex-col items-center gap-1">
        <Link href="/tokens" className="relative mb-1 flex h-11 w-11 items-center justify-center rounded-xl text-muted transition-colors duration-150 hover:bg-surface2 hover:text-ink" title={t?.unlimited ? tr('Token: không giới hạn', 'Tokens: unlimited') : `${tr('Token còn', 'Tokens left')}: ${new Intl.NumberFormat('vi-VN').format(t?.balance ?? 0)}`} aria-label="Token">
          <svg viewBox="0 0 36 36" className="h-9 w-9 -rotate-90">
            <circle cx="18" cy="18" r={R} fill="none" stroke="rgb(var(--line))" strokeWidth="3" />
            <circle cx="18" cy="18" r={R} fill="none" stroke={pct < 15 ? 'rgb(var(--danger))' : 'rgb(var(--primary))'} strokeWidth="3" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} />
          </svg>
          <Coins size={13} strokeWidth={1.75} className="absolute" />
        </Link>
        {low.map((n) => (
          <Link key={n.href} href={n.href} className={btn(isOn(n.href))} title={n.label} aria-label={n.label}>
            <n.icon size={18} strokeWidth={1.5} />
          </Link>
        ))}
        <button className={btn(false)} title={tr('Đổi giao diện sáng tối', 'Toggle theme')} aria-label={tr('Đổi giao diện sáng tối', 'Toggle theme')} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
          {theme === 'dark' ? <Sun size={18} strokeWidth={1.5} /> : <Moon size={18} strokeWidth={1.5} />}
        </button>
        {me && (
          <button
            className="mt-1 rounded-full transition-opacity hover:opacity-80"
            title={`${me.user.displayName} · ${tr('Đăng xuất', 'Sign out')}`}
            aria-label={tr('Đăng xuất', 'Sign out')}
            onClick={async () => {
              if (!confirm(tr('Đăng xuất khỏi Baochat?', 'Sign out of Baochat?'))) return;
              await api('/api/auth/logout', { method: 'POST' });
              window.location.href = '/login';
            }}
          >
            <Avatar name={me.user.displayName} url={me.user.avatarUrl} size={34} />
          </button>
        )}
      </div>
    </nav>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { me, loading, tr } = useApp();
  const [open, setOpen] = useState(false);
  const [panelOn, setPanelOn] = useState(true);
  const pathname = usePathname();
  const isChat = pathname === '/' || pathname.startsWith('/c/');

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    try {
      if (localStorage.getItem('bc_panel') === '0') setPanelOn(false);
    } catch {
      /* bỏ qua */
    }
  }, []);
  const togglePanel = () =>
    setPanelOn((o) => {
      try {
        localStorage.setItem('bc_panel', o ? '0' : '1');
      } catch {
        /* bỏ qua */
      }
      return !o;
    });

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
      <Rail panelOn={panelOn && isChat} onTogglePanel={togglePanel} />
      {isChat && panelOn && (
        <aside className="hide-in-focus hidden w-72 shrink-0 border-r border-line lg:block">
          <Sidebar variant="panel" />
        </aside>
      )}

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
      <Shortcuts />
    </div>
  );
}
