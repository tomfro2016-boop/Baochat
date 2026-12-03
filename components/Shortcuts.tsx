'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useApp } from './Providers';

const GO: Record<string, string> = { h: '/', s: '/studio', w: '/tools', b: '/toolbox', i: '/stats', l: '/life', c: '/care', r: '/rooms', p: '/personalize', t: '/tokens', e: '/settings' };

function typing(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  if (!el) return false;
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable;
}

/** Phím tắt toàn cục + bảng trợ giúp (nhấn ?). */
export default function Shortcuts() {
  const { tr } = useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const gAt = useRef(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        router.push('/');
        return;
      }
      if (e.key === 'Escape') {
        setOpen(false);
        return;
      }
      if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '?') {
        e.preventDefault();
        setOpen((o) => !o);
        return;
      }
      if (e.key === '/') {
        const ta = document.querySelector('textarea');
        if (ta) {
          e.preventDefault();
          (ta as HTMLTextAreaElement).focus();
        }
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'g') {
        gAt.current = Date.now();
        return;
      }
      if (gAt.current && Date.now() - gAt.current < 1200 && GO[k]) {
        gAt.current = 0;
        router.push(GO[k]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [router]);

  const rows: [string[], string][] = [
    [['Ctrl', 'K'], tr('Tìm kiếm và bảng lệnh', 'Search and command palette')],
    [['Alt', 'N'], tr('Cuộc trò chuyện mới', 'New chat')],
    [['/'], tr('Đặt con trỏ vào ô chat', 'Focus the composer')],
    [['Enter'], tr('Gửi tin nhắn', 'Send message')],
    [['Shift', 'Enter'], tr('Xuống dòng', 'New line')],
    [['?'], tr('Mở/đóng bảng phím tắt này', 'Toggle this help')],
    [['G', 'H'], tr('Đi tới Trang chủ', 'Go to Home')],
    [['G', 'S'], tr('Đi tới Studio', 'Go to Studio')],
    [['G', 'W'], tr('Đi tới Công cụ viết', 'Go to Writing tools')],
    [['G', 'B'], tr('Đi tới Hộp đồ nghề', 'Go to Toolbox')],
    [['G', 'I'], tr('Đi tới Thống kê', 'Go to Statistics')],
    [['G', 'L'], tr('Đi tới Sổ tay', 'Go to Notebook')],
    [['G', 'C'], tr('Đi tới Tiện ích', 'Go to Toolkit')],
    [['G', 'R'], tr('Đi tới Phòng AI', 'Go to AI rooms')],
    [['G', 'P'], tr('Đi tới Cá nhân hóa', 'Go to Personalize')],
    [['G', 'T'], tr('Đi tới Token', 'Go to Tokens')],
    [['G', 'E'], tr('Đi tới Cài đặt', 'Go to Settings')],
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)}>
          <motion.div className="card w-full max-w-md p-5 shadow-2xl" initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 8, opacity: 0 }} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={tr('Phím tắt', 'Keyboard shortcuts')}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold">{tr('Phím tắt', 'Keyboard shortcuts')}</h2>
              <button className="icon-btn" onClick={() => setOpen(false)} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <ul className="max-h-[60vh] space-y-1.5 overflow-y-auto text-sm">
              {rows.map(([keys, label]) => (
                <li key={label} className="flex items-center justify-between gap-3">
                  <span className="text-muted">{label}</span>
                  <span className="flex shrink-0 gap-1">
                    {keys.map((k, i) => (
                      <span key={i} className="flex items-center gap-1">
                        {i > 0 && keys[0] === 'G' && <span className="text-[10px] text-muted">{tr('rồi', 'then')}</span>}
                        <kbd>{k}</kbd>
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
