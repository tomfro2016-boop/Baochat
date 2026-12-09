'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Download, Flame, Palette, TreePine, Upload } from 'lucide-react';
import { OkNote, ErrorNote, Page, Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { getUi, readStreak, setUi, UI_EVENT, type Streak, type UiPrefs } from '@/lib/client/uiprefs';

function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button onClick={() => onChange(!on)} role="switch" aria-checked={on} className="flex w-full items-center gap-3 rounded-xl border border-line px-4 py-3 text-left transition-colors hover:bg-surface2">
      <span className="min-w-0 flex-1"><span className="block text-sm">{label}</span>{hint && <span className="block text-xs text-muted">{hint}</span>}</span>
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? 'bg-primary' : 'bg-line'}`}>
        <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-150 ${on ? 'translate-x-5' : ''}`} />
      </span>
    </button>
  );
}

export default function AppearancePage() {
  const { tr } = useApp();
  const [ui, setU] = useState<UiPrefs>({ font: 100, enterSends: true, notify: false, privacy: false });
  const [streak, setStreak] = useState<Streak>({ last: '', n: 0, best: 0 });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const f = () => setU(getUi());
    f();
    setStreak(readStreak());
    window.addEventListener(UI_EVENT, f);
    return () => window.removeEventListener(UI_EVENT, f);
  }, []);

  const toggleNotify = async (v: boolean) => {
    setErr('');
    if (v && 'Notification' in window && Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch { /* bỏ qua */ }
    }
    setUi({ notify: v });
    if (v && (!('Notification' in window) || Notification.permission !== 'granted')) {
      setMsg(tr('Đã bật. Trình duyệt chưa cấp quyền thông báo nên mình chỉ đổi tiêu đề tab khi AI trả lời xong.', 'On. Notifications are not allowed, so only the tab title changes when a reply is ready.'));
    }
  };

  const exportData = () => {
    const out: Record<string, string> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('bc_') && !k.startsWith('bc_draft_')) out[k] = localStorage.getItem(k) ?? '';
    }
    const blob = new Blob([JSON.stringify({ app: 'baochat', v: 1, at: new Date().toISOString(), data: out }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `baochat-sao-luu-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    setMsg(tr(`Đã xuất ${Object.keys(out).length} mục dữ liệu trên thiết bị.`, `Exported ${Object.keys(out).length} items.`));
  };
  const importData = async (f: File) => {
    setErr('');
    setMsg('');
    try {
      const j = JSON.parse(await f.text()) as { app?: string; data?: Record<string, unknown> };
      if (j.app !== 'baochat' || !j.data || typeof j.data !== 'object') throw new Error('format');
      let n = 0;
      for (const [k, v] of Object.entries(j.data)) {
        if (k.startsWith('bc_') && typeof v === 'string' && v.length < 2_000_000) { localStorage.setItem(k, v); n++; }
      }
      setMsg(tr(`Đã khôi phục ${n} mục. Đang tải lại trang…`, `Restored ${n} items. Reloading…`));
      setTimeout(() => window.location.reload(), 900);
    } catch {
      setErr(tr('Tệp không đúng định dạng sao lưu của Baochat.', 'Not a valid Baochat backup file.'));
    }
  };

  const sizes: [number, string][] = [[90, tr('Nhỏ', 'Small')], [100, tr('Vừa', 'Medium')], [112, tr('Lớn', 'Large')], [125, tr('Rất lớn', 'X-large')]];

  return (
    <Page title={tr('Giao diện & dữ liệu', 'Appearance & data')} subtitle={tr('Các tuỳ chọn lưu ngay trên thiết bị này, không tốn token.', 'Options stored on this device; no tokens used.')}>
      <div className="space-y-8">
        <Section title={tr('Chủ đề sự kiện', 'Event theme')} hint={tr('Sự kiện Noel đổi toàn bộ giao diện và có nhiều trò chơi. Bật/tắt ngay trong trang sự kiện.', 'The Christmas event restyles the whole app and adds games. Switch it on or off on its page.')}>
          <div className="flex flex-wrap gap-2"><Link href="/settings" className="btn btn-ghost"><Palette size={15} /> {tr('Giao diện tổng thể', 'Whole-app theme')}</Link><Link href="/noel" className="btn btn-ghost"><TreePine size={15} /> {tr('Sự kiện Noel', 'Christmas event')}</Link></div>
        </Section>

        <Section title={tr('Chuỗi ngày dùng', 'Usage streak')}>
          <div className="flex items-center gap-4 rounded-xl border border-line px-4 py-4">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary"><Flame size={22} /></span>
            <div>
              <p className="font-display text-2xl">{streak.n} {tr('ngày liên tiếp', 'day streak')}</p>
              <p className="text-xs text-muted">{tr('Kỷ lục', 'Best')}: {streak.best} {tr('ngày', 'days')}. {tr('Tính theo ngày bạn mở Baochat trên thiết bị này.', 'Counted by days you open Baochat on this device.')}</p>
            </div>
          </div>
        </Section>

        <Section title={tr('Cỡ chữ', 'Text size')}>
          <div className="seg w-full sm:w-auto">
            {sizes.map(([v, l]) => <button key={v} aria-pressed={ui.font === v} onClick={() => setUi({ font: v })}>{l}</button>)}
          </div>
          <p className="mt-2 text-xs text-muted">{tr('Áp dụng cho toàn bộ giao diện ngay lập tức.', 'Applies to the whole interface right away.')}</p>
        </Section>

        <Section title={tr('Trò chuyện', 'Chat')}>
          <div className="space-y-2">
            <Toggle on={ui.enterSends} onChange={(v) => setUi({ enterSends: v })} label={tr('Enter để gửi tin nhắn', 'Enter sends the message')} hint={ui.enterSends ? tr('Shift+Enter xuống dòng.', 'Shift+Enter for a new line.') : tr('Đang tắt: dùng Ctrl+Enter (hoặc Cmd+Enter) để gửi, Enter xuống dòng.', 'Off: use Ctrl/Cmd+Enter to send; Enter adds a new line.')} />
            <Toggle on={ui.notify} onChange={(v) => void toggleNotify(v)} label={tr('Báo khi AI trả lời xong', 'Notify when a reply is ready')} hint={tr('Khi bạn đang ở tab khác: đổi tiêu đề tab và gửi thông báo nếu được phép.', 'When you are on another tab: updates the tab title and sends a notification if allowed.')} />
            <Toggle on={ui.privacy} onChange={(v) => setUi({ privacy: v })} label={tr('Chế độ riêng tư', 'Privacy mode')} hint={tr('Làm mờ nội dung chat, rê chuột hoặc chạm giữ để xem. Hữu ích khi dùng nơi đông người.', 'Blurs chat content; hover or press to reveal. Handy in public.')} />
          </div>
        </Section>

        <Section title={tr('Sao lưu dữ liệu trên thiết bị', 'Back up on-device data')}>
          <p className="mb-3 text-sm text-muted">{tr('Gồm lời nhắc đã lưu, tin nhắn đã lưu, chuỗi ngày và các tuỳ chọn giao diện. Không gồm cuộc trò chuyện hay tệp (những thứ đó nằm trên máy chủ, đã gắn với tài khoản).', 'Includes saved prompts, saved messages, streak and interface options. Chats and files live on the server with your account.')}</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-ghost" onClick={exportData}><Download size={15} /> {tr('Xuất tệp sao lưu', 'Export backup')}</button>
            <button className="btn btn-ghost" onClick={() => fileRef.current?.click()}><Upload size={15} /> {tr('Khôi phục từ tệp', 'Restore from file')}</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importData(f); }} />
          </div>
        </Section>
        {msg && <OkNote>{msg}</OkNote>}
        {err && <ErrorNote>{err}</ErrorNote>}
      </div>
    </Page>
  );
}
