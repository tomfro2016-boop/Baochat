'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Code2, CalendarClock, ImagePlus, Shapes, AudioLines, Compass, Boxes, Gamepad2, Bot, TreePine, BarChart3, Bookmark, EyeOff, Moon, NotebookPen, Palette, Library, FolderKanban, Wrench, BookOpen, Coins, HeartPulse, PenLine, CornerDownLeft, MessageSquare, Plus, Search, Settings, Shield, SlidersHorizontal, Users, Wand2, type LucideIcon } from 'lucide-react';
import { useApp } from './Providers';
import { api } from '@/lib/client/api';
import { VOICE_EVENT } from './VoiceChat';
import { getUi, setUi } from '@/lib/client/uiprefs';
import { commitQuickAdd, previewQuickAdd } from '@/lib/client/finquick';
import { noAccent } from '@/lib/fin';

type Item = { id: string; label: string; hint?: string; icon: LucideIcon; href: string; run?: () => void };

/** Ctrl/⌘ + K: nhảy tới trang hoặc cuộc trò chuyện bằng bàn phím. */
export default function CommandPalette() {
  const { me, tr, theme, setTheme } = useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [convs, setConvs] = useState<{ id: string; title: string }[]>([]);
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  useEffect(() => {
    if (!open) return;
    setQ('');
    setIdx(0);
    setTimeout(() => inputRef.current?.focus(), 30);
    api<{ conversations: { id: string; title: string }[] }>('/api/conversations')
      .then((d) => setConvs(d.conversations.slice(0, 30)))
      .catch(() => setConvs([]));
  }, [open]);

  const items = useMemo<Item[]>(() => {
    const base: Item[] = [
      { id: 'new', label: tr('Cuộc trò chuyện mới', 'New chat'), icon: Plus, href: '/' },
      { id: 'bots', label: tr('Chatbot con', 'Chatbots'), icon: Bot, href: '/bots' },
      { id: 'library', label: tr('Thư viện', 'Library'), icon: Library, href: '/library' },
      { id: 'projects', label: tr('Dự án', 'Projects'), icon: FolderKanban, href: '/projects' },
      { id: 'prompts', label: tr('Lời nhắc đã lưu', 'Saved prompts'), icon: Bookmark, href: '/prompts' },
      { id: 'studio', label: 'Studio', icon: Wand2, href: '/studio' },
      { id: 'developers', label: tr('Nhà phát triển và API key', 'Developers & API keys'), icon: Code2, href: '/developers' },
      { id: 'tasks', label: tr('Tác vụ AI theo lịch', 'Scheduled AI tasks'), icon: CalendarClock, href: '/tasks' },
      { id: 'images', label: tr('Tạo ảnh bằng AI', 'AI images'), icon: ImagePlus, href: '/images' },
      { id: 'design', label: tr('Thiết kế (poster, logo, mạng xã hội)', 'Design (posters, logos, social)'), icon: Shapes, href: '/design' },
      { id: 'life', label: tr('Sổ tay', 'Notebook'), icon: BookOpen, href: '/life' },
      { id: 'care', label: tr('Tiện ích đời sống', 'Life toolkit'), icon: HeartPulse, href: '/care' },
      { id: 'rooms', label: tr('Phòng AI', 'AI rooms'), icon: Users, href: '/rooms' },
      { id: 'toolbox', label: tr('Hộp đồ nghề', 'Toolbox'), icon: Wrench, href: '/toolbox' },
      { id: 'tb-money', label: tr('Tiền bạc (thu chi, ví, quỹ, ngân hàng)', 'Money (ledger, wallets, funds)'), hint: tr('hộp đồ nghề', 'toolbox'), icon: Coins, href: '/toolbox#money' },
      { id: 'tb-focus', label: tr('Tập trung (Pomodoro)', 'Focus (Pomodoro)'), hint: tr('hộp đồ nghề', 'toolbox'), icon: Wrench, href: '/toolbox#focus' },
      { id: 'tb-plan', label: tr('Kế hoạch (OKR, Eisenhower)', 'Planning'), hint: tr('hộp đồ nghề', 'toolbox'), icon: Wrench, href: '/toolbox#plan' },
      { id: 'stats', label: tr('Thống kê', 'Statistics'), icon: BarChart3, href: '/stats' },
      { id: 'tools', label: tr('Công cụ viết', 'Writing tools'), icon: PenLine, href: '/tools' },
      { id: 'personalize', label: tr('Cá nhân hóa', 'Personalize'), icon: SlidersHorizontal, href: '/personalize' },
      { id: 'tokens', label: tr('Token', 'Tokens'), icon: Coins, href: '/tokens' },
      { id: 'settings', label: tr('Cài đặt', 'Settings'), icon: Settings, href: '/settings' },
      ...(me?.user.isAdmin ? [{ id: 'admin', label: tr('Quản trị', 'Admin'), icon: Shield, href: '/admin' }] : []),
    ];
    const act: Item[] = [
      { id: 'a-theme', label: tr('Đổi giao diện sáng/tối', 'Toggle light/dark'), hint: tr('hành động', 'action'), icon: Moon, href: '', run: () => setTheme(theme === 'dark' ? 'light' : 'dark') },
      { id: 'a-voice', label: tr('Trò chuyện giọng nói', 'Voice chat'), hint: tr('hành động', 'action'), icon: AudioLines, href: '', run: () => window.dispatchEvent(new Event(VOICE_EVENT)) },
      { id: 'a-note', label: tr('Ghi nhanh', 'Quick note'), hint: tr('hành động', 'action'), icon: NotebookPen, href: '', run: () => window.dispatchEvent(new Event('bc-quicknote-open')) },
      { id: 'skins', label: tr('Giao diện tổng thể (trong Cài đặt)', 'Whole-app theme (in Settings)'), icon: Palette, href: '/settings' },
      { id: 'explore', label: tr('Khám phá mẫu', 'Explore'), icon: Compass, href: '/explore' },
      { id: 'artifacts', label: tr('Artifact của tôi', 'My artifacts'), icon: Boxes, href: '/artifacts' },
      { id: 'games', label: tr('Trò chơi (chơi được khi mất mạng)', 'Games (work offline)'), icon: Gamepad2, href: '/games' },
      { id: 'noel', label: tr('Sự kiện Noel', 'Christmas event'), icon: TreePine, href: '/noel' },
      { id: 'a-priv', label: tr('Bật/tắt chế độ riêng tư', 'Toggle privacy mode'), hint: tr('hành động', 'action'), icon: EyeOff, href: '', run: () => setUi({ privacy: !getUi().privacy }) },
      { id: 'saved', label: tr('Tin nhắn đã lưu', 'Saved messages'), icon: Bookmark, href: '/saved' },
      { id: 'appearance', label: tr('Giao diện & dữ liệu', 'Appearance & data'), icon: Palette, href: '/appearance' },
    ];
    let pr: Item[] = [];
    try {
      const l = JSON.parse(localStorage.getItem('bc_prompts') || '[]') as { id: string; title: string; text: string }[];
      if (Array.isArray(l) && q.trim()) pr = l.filter((x) => x && x.text && !/\{\{/.test(x.text)).map((x) => ({ id: `p-${x.id}`, label: x.title, hint: tr('lời nhắc', 'prompt'), icon: Bookmark, href: `/?prompt=${encodeURIComponent(x.text)}` }));
    } catch { /* bỏ qua */ }
    const chats: Item[] = convs.map((c) => ({ id: c.id, label: c.title, hint: tr('trò chuyện', 'chat'), icon: MessageSquare, href: `/c/${c.id}` }));
    const all = [...base, ...act, ...pr, ...chats];
    const k = q.trim().toLowerCase();
    const found = k ? all.filter((i) => i.label.toLowerCase().includes(k)) : all.slice(0, 10);
    // Ghi nhanh thu chi: chỉ khi câu mở đầu rõ ràng bằng "chi/thu/mua/tiêu/nhận" hoặc dấu +/-, tránh ghi nhầm khi đang tìm trang
    if (/^(chi|thu|mua|tieu|nhan|\+|-)\s/.test(noAccent(q.trim()) + ' ')) {
      const p = previewQuickAdd(q);
      if (p) {
        const qa: Item = { id: 'qa', label: `${p.t === 'in' ? tr('Ghi thu', 'Add income') : tr('Ghi chi', 'Add expense')} ${p.v.toLocaleString('vi-VN')}đ · ${p.n}`, hint: tr('ghi nhanh', 'quick add'), icon: Coins, href: '', run: () => { commitQuickAdd(q); } };
        return [qa, ...found];
      }
    }
    return found;
  }, [q, convs, me, tr, theme, setTheme]);

  useEffect(() => setIdx(0), [q]);

  const go = (i?: Item) => {
    if (!i) return;
    setOpen(false);
    if (i.run) i.run();
    else router.push(i.href);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[16vh]">
          <motion.div className="absolute inset-0 bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} onClick={() => setOpen(false)} />
          <motion.div
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-lg overflow-hidden rounded-lg border border-line bg-surface"
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
          >
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search size={16} strokeWidth={1.5} className="text-muted" />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setIdx((i) => Math.min(items.length - 1, i + 1));
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setIdx((i) => Math.max(0, i - 1));
                  }
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) go(items[idx]);
                }}
                placeholder={tr('Tìm trang hoặc cuộc trò chuyện', 'Find a page or conversation')}
                className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
              />
              <kbd>Esc</kbd>
            </div>
            <ul className="max-h-80 overflow-y-auto p-1">
              {items.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted">{tr('Không tìm thấy', 'No results')}</li>}
              {items.map((it, n) => (
                <li key={it.id}>
                  <button
                    onMouseMove={() => setIdx(n)}
                    onClick={() => go(it)}
                    className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors duration-100 ${n === idx ? 'bg-surface2 text-ink' : 'text-muted'}`}
                  >
                    <it.icon size={16} strokeWidth={1.5} />
                    <span className="min-w-0 flex-1 truncate">{it.label}</span>
                    {it.hint && <span className="mono-label">{it.hint}</span>}
                    {n === idx && <CornerDownLeft size={14} strokeWidth={1.5} />}
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
