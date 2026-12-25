'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Code2, CalendarClock, ImagePlus, Shapes, AudioLines, Compass, Boxes, Gamepad2, TreePine, Bot, Bookmark, Flame, Palette, Library, FolderKanban, NotebookPen, LayoutGrid, MessageSquare, ChevronDown, Archive, BarChart3, Wrench, BookOpen, Check, Coins, Download, Folder, HeartPulse, LogOut, Menu, MoreHorizontal, Moon, Pencil, PenLine, Pin, PinOff, Plus, Search, Settings, Shield, SlidersHorizontal, Star, Sun, Trash2, Users, Wand2, X } from 'lucide-react';
import { Avatar, Countdown, Logo, Spinner } from './ui';
import CountUp from './fx/CountUp';
import CommandPalette from './CommandPalette';
import NudgeBar from './NudgeBar';
import ReminderWatcher from './ReminderWatcher';
import GuestBar from './GuestBar';
import HabitWatcher from './HabitWatcher';
import FocusMode from './FocusMode';
import Shortcuts from './Shortcuts';
import QuickNote from './QuickNote';
import PrefsApplier from './PrefsApplier';
import SkinApplier from './SkinApplier';
import NoelFx from './NoelFx';
import OfflineBanner from './OfflineBanner';
import ArtifactPanel from './ArtifactPanel';
import SkinFx from './SkinFx';
import { readStreak } from '@/lib/client/uiprefs';
import { noelState, getNoelPref, NOEL_EVENT } from '@/lib/client/noel';
import VoiceChat, { VOICE_EVENT } from './VoiceChat';
import Interactions from './Interactions';
import { pctColor } from '@/lib/client/pm';
import VerifiedBadge from '@/components/VerifiedBadge';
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
    { href: '/bots', icon: Bot, label: tr('Chatbot con', 'Chatbots') },
    { href: '/explore', icon: Compass, label: tr('Khám phá', 'Explore') },
    { href: '/artifacts', icon: Boxes, label: 'Artifact' },
    { href: '/library', icon: Library, label: tr('Thư viện', 'Library') },
    { href: '/projects', icon: FolderKanban, label: tr('Dự án', 'Projects') },
    { href: '/studio', icon: Wand2, label: 'Studio' },
    { href: '/design', icon: Shapes, label: tr('Thiết kế', 'Design') },
    { href: '/images', icon: ImagePlus, label: tr('Tạo ảnh', 'AI images') },
    { href: '/developers', icon: Code2, label: tr('Nhà phát triển', 'Developers') },
    { href: '/tasks', icon: CalendarClock, label: tr('Tác vụ theo lịch', 'Scheduled tasks') },
    { href: '/life', icon: BookOpen, label: tr('Sổ tay', 'Notebook') },
    { href: '/rooms', icon: Users, label: tr('Phòng AI', 'AI rooms') },
  ];
  const tools = [
    { href: '/tools', icon: PenLine, label: tr('Công cụ viết', 'Writing tools') },
    { href: '/toolbox', icon: Wrench, label: tr('Hộp đồ nghề', 'Toolbox') },
    { href: '/care', icon: HeartPulse, label: tr('Tiện ích đời sống', 'Life toolkit') },
    { href: '/games', icon: Gamepad2, label: tr('Trò chơi (ngoại tuyến)', 'Games (offline)') },
    { href: '/stats', icon: BarChart3, label: tr('Thống kê', 'Statistics') },
  ];
  const account = [
    { href: '/saved', icon: Bookmark, label: tr('Tin nhắn đã lưu', 'Saved messages') },
    { href: '/prompts', icon: Bookmark, label: tr('Lời nhắc đã lưu', 'Saved prompts') },
    { href: '/appearance', icon: Palette, label: tr('Giao diện & dữ liệu', 'Appearance & data') },
    { href: '/personalize', icon: SlidersHorizontal, label: tr('Cá nhân hóa', 'Personalize') },
    { href: '/settings', icon: Settings, label: tr('Hồ sơ & cài đặt', 'Profile & settings') },
  ];
  const isOn = (h: string) => pathname === h || pathname.startsWith(h + '/');
  const [acctOpen, setAcctOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  useEffect(() => { try { setNavOpen(localStorage.getItem('bc_navopen') === '1'); } catch { /* bỏ qua */ } }, []);
  const toggleNav = () => setNavOpen((v) => { const n = !v; try { localStorage.setItem('bc_navopen', n ? '1' : '0'); } catch { /* bỏ qua */ } return n; });
  const [streakN, setStreakN] = useState(0);
  const [noelOn, setNoelOn] = useState(false);
  useEffect(() => {
    const f = () => setNoelOn(getNoelPref() && noelState().active);
    f();
    window.addEventListener(NOEL_EVENT, f);
    return () => window.removeEventListener(NOEL_EVENT, f);
  }, []);
  useEffect(() => { if (acctOpen) setStreakN(readStreak().n); }, [acctOpen]);
  const acctRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!acctOpen) return;
    const down = (e: MouseEvent | TouchEvent) => { if (acctRef.current && !acctRef.current.contains(e.target as Node)) setAcctOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setAcctOpen(false); };
    document.addEventListener('mousedown', down);
    document.addEventListener('touchstart', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('touchstart', down); document.removeEventListener('keydown', key); };
  }, [acctOpen]);
  const doLogout = async () => {
    await api('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  };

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
    <div className="flex h-full flex-col">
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
        <Link href="/" onClick={onNavigate} title="Alt + N" className="btn-primary w-full !h-9 justify-start !px-3">
          <Plus size={16} strokeWidth={1.75} className="shrink-0" /> <span className="min-w-0 truncate whitespace-nowrap">{tr('Cuộc trò chuyện mới', 'New chat')}</span>
        </Link>
        <div className="relative mt-2">
          <Search size={14} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input !bg-transparent pl-9 pr-16" placeholder={tr('Tìm trò chuyện', 'Search chats')} value={query} onChange={(e) => setQuery(e.target.value)} />
          <span className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 gap-1 lg:flex">
            <kbd>Ctrl</kbd>
            <kbd>K</kbd>
          </span>
        </div>
        <div className="seg mt-2 w-full">
          {([['all', tr('Tất cả', 'All'), null], ['starred', tr('Sao', 'Starred'), Star], ['archived', tr('Lưu trữ', 'Archive'), Archive]] as const).map(([k, l, Ic]) => (
            <button key={k} aria-pressed={view === k} className="flex min-w-0 flex-1 items-center justify-center gap-1 whitespace-nowrap !px-1.5 text-xs" onClick={() => { setView(k); setFolder(null); }}>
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

      {variant === 'full' && (
        <nav className="shrink-0 border-t border-line px-2 py-1.5">
          <div className="flex items-start gap-1">
            <div className={`flex min-w-0 flex-1 flex-wrap items-center gap-0.5 ${navOpen ? 'hidden' : ''}`}>
              {[{ href: '', icon: AudioLines, label: tr('Trò chuyện giọng nói', 'Voice chat') }, ...main].map((n) => n.href ? (
                <Link key={n.href} href={n.href} onClick={onNavigate} title={n.label} aria-label={n.label} className={`icon-btn !h-8 !w-8 shrink-0 ${isOn(n.href) ? '!bg-surface2 !text-primary' : ''}`}><n.icon size={16} strokeWidth={1.6} /></Link>
              ) : (
                <button key="voice" title={n.label} aria-label={n.label} onClick={() => { onNavigate?.(); window.dispatchEvent(new Event(VOICE_EVENT)); }} className="icon-btn !h-8 !w-8 shrink-0"><n.icon size={16} strokeWidth={1.6} /></button>
              ))}
            </div>
            {navOpen && <span className="mono-label min-w-0 flex-1 px-2">{tr('công cụ', 'tools')}</span>}
            <button onClick={toggleNav} aria-expanded={navOpen} title={navOpen ? tr('Thu gọn', 'Collapse') : tr('Mở rộng', 'Expand')} aria-label={navOpen ? tr('Thu gọn công cụ', 'Collapse tools') : tr('Mở rộng công cụ', 'Expand tools')} className="icon-btn !h-8 !w-8 shrink-0"><ChevronDown size={15} className={`transition-transform duration-200 ${navOpen ? 'rotate-180' : ''}`} /></button>
          </div>
          {navOpen && (
            <div className="mt-1 max-h-[34vh] overflow-y-auto [&_a]:!py-1.5 [&>button]:!py-1.5">
              <button onClick={() => { onNavigate?.(); window.dispatchEvent(new Event(VOICE_EVENT)); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted transition-colors duration-150 hover:bg-surface hover:text-ink">
                <AudioLines size={16} strokeWidth={1.5} /> {tr('Trò chuyện giọng nói', 'Voice chat')}
              </button>
              {main.map((n) => (
                <NavLink key={n.href} n={n} active={isOn(n.href)} gid={gid} onNavigate={onNavigate} />
              ))}
            </div>
          )}
          <button onClick={() => { onNavigate?.(); window.dispatchEvent(new Event('bc-quicknote-open')); }} className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-1.5 text-sm text-muted transition-colors duration-150 hover:bg-surface hover:text-ink lg:hidden">
            <NotebookPen size={16} strokeWidth={1.5} /> {tr('Ghi nhanh', 'Quick note')}
          </button>
        </nav>
      )}

      {variant === 'full' && me && (
        <div className="shrink-0 border-t border-line p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
          <Link href="/tokens" onClick={onNavigate} className="mb-2 block rounded-md border border-line px-3 py-2 transition-colors duration-150 hover:border-primary">
            <div className="flex items-baseline justify-between">
              <span className="mono-label">token</span>
              <span className="font-mono text-sm">{t?.unlimited ? '∞' : <CountUp value={t?.balance} />}</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
              <motion.div className="h-full w-full origin-left rounded-full" style={{ backgroundColor: pctColor(pct) }} initial={false} animate={{ scaleX: pct / 100 }} transition={{ duration: 0.6, ease: [0.2, 0, 0, 1] }} />
            </div>
            {t && !t.unlimited && (t.balance ?? 0) <= 0 && (
              <p className="mt-2 font-mono text-[11px] text-danger">
                {tr('reset sau', 'resets in')} <Countdown resetAt={t.resetAt} serverNow={t.serverNow} />
              </p>
            )}
          </Link>
          <div className="relative flex items-center gap-1" ref={acctRef}>
            {acctOpen && (
              <div role="menu" className="absolute bottom-full left-0 right-0 z-50 mb-2 max-h-[65vh] overflow-y-auto rounded-xl border border-line bg-surface p-1.5 shadow-2xl">
                {streakN > 0 && <p className="flex items-center gap-1.5 px-2.5 pb-1 pt-1.5 text-xs text-muted"><Flame size={13} className="text-primary" /> {streakN} {tr('ngày dùng liên tiếp', 'day streak')}</p>}
                <p className="mono-label px-2.5 pb-1 pt-1.5">{tr('Công cụ', 'Tools')}</p>
                {tools.map((n) => (
                  <Link key={n.href} href={n.href} role="menuitem" onClick={() => { setAcctOpen(false); onNavigate?.(); }} className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors hover:bg-surface2 ${isOn(n.href) ? 'text-primary' : 'text-ink'}`}>
                    <n.icon size={15} strokeWidth={1.5} /> {n.label}
                  </Link>
                ))}
                <div className="my-1.5 border-t border-line" />
                {account.map((n) => (
                  <Link key={n.href} href={n.href} role="menuitem" onClick={() => { setAcctOpen(false); onNavigate?.(); }} className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors hover:bg-surface2 ${isOn(n.href) ? 'text-primary' : 'text-ink'}`}>
                    <n.icon size={15} strokeWidth={1.5} /> {n.label}
                  </Link>
                ))}
                <Link href="/noel" role="menuitem" onClick={() => { setAcctOpen(false); onNavigate?.(); }} className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors hover:bg-surface2 ${isOn('/noel') ? 'text-primary' : 'text-ink'}`}>
                  <TreePine size={15} strokeWidth={1.5} /> <span className="flex-1">{tr('Sự kiện Noel', 'Christmas event')}</span>
                  {noelOn && <span className="font-mono text-[10px] text-primary">{tr('đang bật', 'on')}</span>}
                </Link>
                <div className="my-1.5 border-t border-line" />
                <button role="menuitem" onClick={doLogout} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-danger transition-colors hover:bg-surface2">
                  <LogOut size={15} strokeWidth={1.5} /> {tr('Đăng xuất', 'Sign out')}
                </button>
              </div>
            )}
            <button onClick={() => setAcctOpen((o) => !o)} aria-haspopup="menu" aria-expanded={acctOpen} className="flex min-w-0 flex-1 items-center rounded-lg p-1.5 text-left transition-colors hover:bg-surface2">
              <Avatar name={me.user.displayName} url={me.user.avatarUrl} size={34} />
              <div className="ml-3 min-w-0 flex-1">
                <p className="flex min-w-0 items-center gap-1 text-sm"><span className="truncate">{me.user.displayName}</span><VerifiedBadge kind={me.user.badge} /></p>
                <p className="truncate font-mono text-[11px] text-muted">{me.user.publicId}</p>
              </div>
            </button>
            <button className="icon-btn" aria-label={tr('Đổi giao diện sáng tối', 'Toggle theme')} title={tr('Đổi giao diện sáng tối', 'Toggle theme')} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={theme} initial={{ rotate: -60, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 60, opacity: 0 }} transition={{ duration: 0.15 }} className="inline-flex">
                  {theme === 'dark' ? <Sun size={16} strokeWidth={1.5} /> : <Moon size={16} strokeWidth={1.5} />}
                </motion.span>
              </AnimatePresence>
            </button>
            {me.user.isAdmin && (
              <Link href="/admin" onClick={onNavigate} title={tr('Quản trị', 'Admin')} aria-label={tr('Quản trị', 'Admin')} className={`icon-btn ${isOn('/admin') ? '!text-primary' : ''}`}>
                <Shield size={16} strokeWidth={1.5} />
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function mobileTitle(p: string, tr: (a: string, b: string) => string) {
  const m: [string, string][] = [['/developers', tr('Nhà phát triển', 'Developers')], ['/admin/verification', tr('Duyệt hồ sơ', 'Verification')], ['/tasks', tr('Tác vụ theo lịch', 'Scheduled tasks')], ['/images', tr('Tạo ảnh', 'AI images')], ['/design', tr('Thiết kế', 'Design')], ['/bots', tr('Chatbot con', 'Chatbots')], ['/noel', tr('Sự kiện Noel', 'Christmas')], ['/games', tr('Trò chơi', 'Games')], ['/explore', tr('Khám phá', 'Explore')], ['/artifacts', 'Artifact'], ['/library', tr('Thư viện', 'Library')], ['/projects', tr('Dự án', 'Projects')], ['/prompts', tr('Lời nhắc', 'Prompts')], ['/saved', tr('Đã lưu', 'Saved')], ['/appearance', tr('Giao diện', 'Appearance')], ['/studio', 'Studio'], ['/life', tr('Sổ tay', 'Notebook')], ['/rooms', tr('Phòng AI', 'AI rooms')], ['/toolbox', tr('Hộp đồ nghề', 'Toolbox')], ['/tools', tr('Công cụ viết', 'Writing tools')], ['/care', tr('Đời sống', 'Life')], ['/stats', tr('Thống kê', 'Statistics')], ['/settings', tr('Cài đặt', 'Settings')], ['/personalize', tr('Cá nhân hóa', 'Personalize')], ['/admin', 'Admin'], ['/tokens', 'Token']];
  return m.find(([k]) => p.startsWith(k))?.[1] ?? 'Baochat';
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { me, loading, tr } = useApp();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);
  // Vuốt từ mép trái màn hình để mở menu (điện thoại)
  useEffect(() => {
    let sx = 0, sy = 0, on = false;
    const ts = (e: TouchEvent) => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; on = sx < 22; };
    const te = (e: TouchEvent) => {
      if (!on) return;
      const t = e.changedTouches[0];
      if (t.clientX - sx > 70 && Math.abs(t.clientY - sy) < 50 && window.innerWidth < 1024) setOpen(true);
      on = false;
    };
    window.addEventListener('touchstart', ts, { passive: true });
    window.addEventListener('touchend', te, { passive: true });
    return () => { window.removeEventListener('touchstart', ts); window.removeEventListener('touchend', te); };
  }, []);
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
      <aside className="hide-in-focus hidden w-64 shrink-0 border-r border-line bg-surface lg:block">
        <Sidebar />
      </aside>

      <AnimatePresence>
        {open && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.aside
              className="fixed inset-y-0 left-0 z-50 w-[86%] max-w-[22rem] overflow-hidden border-r border-line bg-surface shadow-2xl lg:hidden"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
            >
              <button className="icon-btn absolute right-2 top-3 z-10" onClick={() => setOpen(false)} aria-label="Close">
                <X size={16} strokeWidth={1.5} />
              </button>
              <div className="h-full" style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}><Sidebar onNavigate={() => setOpen(false)} /></div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="mobile-top flex h-12 shrink-0 items-center gap-2 border-b border-line bg-bg px-3 lg:hidden">
          <button className="icon-btn !h-10 !w-10 -ml-1" onClick={() => setOpen(true)} aria-label={tr('Mở menu', 'Open menu')}><Menu size={22} strokeWidth={1.75} /></button>
          <span className="font-display min-w-0 flex-1 truncate text-lg">{mobileTitle(pathname, tr)}</span>
          <button className="icon-btn !h-9 !w-9" onClick={() => window.dispatchEvent(new Event(VOICE_EVENT))} aria-label={tr('Trò chuyện bằng giọng nói', 'Voice chat')}><AudioLines size={19} strokeWidth={1.75} /></button>
          <Link href="/" className="icon-btn !h-9 !w-9" aria-label={tr('Cuộc trò chuyện mới', 'New chat')}><Plus size={19} strokeWidth={1.75} /></Link>
        </header>
        <main className="flex min-h-0 flex-1 flex-col"><GuestBar /><HabitWatcher /><ReminderWatcher /><NudgeBar /><div className="min-h-0 flex-1">{children}</div></main>
      </div>
      <CommandPalette />
      <FocusMode />
      <Shortcuts />
      <QuickNote />
      <PrefsApplier />
      <SkinApplier />
      <NoelFx />
      <OfflineBanner />
      <ArtifactPanel />
      <SkinFx />
      <VoiceChat />
      <Interactions />
    </div>
  );
}
