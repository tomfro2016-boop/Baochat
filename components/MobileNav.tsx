'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MessageSquare, Menu, PenLine, Wand2, Wrench, BookOpen } from 'lucide-react';
import { useApp } from './Providers';

// Thanh điều hướng dưới đáy, chỉ hiện trên điện thoại/máy tính bảng nhỏ.
export default function MobileNav({ onMenu }: { onMenu: () => void }) {
  const { tr } = useApp();
  const path = usePathname();
  const items = [
    { href: '/', icon: MessageSquare, label: tr('Chat', 'Chat'), on: !['/studio', '/toolbox', '/tools', '/life', '/rooms', '/care', '/stats', '/settings', '/personalize', '/admin', '/tokens'].some((k) => path.startsWith(k)) },
    { href: '/studio', icon: Wand2, label: 'Studio', on: path.startsWith('/studio') },
    { href: '/toolbox', icon: Wrench, label: tr('Đồ nghề', 'Toolbox'), on: path.startsWith('/toolbox') || path.startsWith('/tools') },
    { href: '/life', icon: BookOpen, label: tr('Sổ tay', 'Notes'), on: path.startsWith('/life') },
  ];
  const tap = () => {
    try { navigator.vibrate?.(8); } catch { /* bỏ qua */ }
  };
  return (
    <nav className="hide-in-focus mobile-nav grid shrink-0 grid-cols-5 border-t border-line bg-surface lg:hidden" aria-label="Main">
      {items.map((it) => (
        <Link key={it.href} href={it.href} onClick={tap} prefetch={false} className={`relative flex flex-col items-center gap-0.5 py-2 text-[11px] transition-colors active:bg-surface2 ${it.on ? 'text-primary' : 'text-muted'}`}>
          {it.on && <span className="absolute inset-x-5 top-0 h-0.5 rounded-b-full bg-primary" />}
          <it.icon size={21} strokeWidth={it.on ? 2 : 1.5} />
          {it.label}
        </Link>
      ))}
      <button onClick={() => { tap(); onMenu(); }} className="flex flex-col items-center gap-0.5 py-2 text-[11px] text-muted active:bg-surface2">
        <Menu size={21} strokeWidth={1.5} />
        {tr('Menu', 'Menu')}
      </button>
    </nav>
  );
}
