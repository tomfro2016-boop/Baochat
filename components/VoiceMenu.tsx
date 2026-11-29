'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useApp } from './Providers';
import { getVoicePrefs, setVoicePrefs, type VoicePrefs } from '@/lib/client/prefs';

// Chọn giọng nam/nữ và tốc độ đọc, lưu trên thiết bị này.
export default function VoiceMenu() {
  const { tr } = useApp();
  const [open, setOpen] = useState(false);
  const [p, setP] = useState<VoicePrefs>({ voice: 'female', speed: 'normal' });
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setP(getVoicePrefs());
  }, []);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);
  const upd = (n: VoicePrefs) => {
    setP(n);
    setVoicePrefs(n);
  };
  const opt = (on: boolean) => `rounded-md px-2.5 py-1 text-xs ${on ? 'bg-primary text-[rgb(var(--on-primary))]' : 'bg-surface2 text-muted hover:text-ink'}`;
  return (
    <div className="relative" ref={ref}>
      <button className="icon-btn !h-8 !w-5" onClick={() => setOpen((o) => !o)} title={tr('Giọng đọc: nam/nữ, nhanh/chậm', 'Voice: male/female, speed')} aria-label={tr('Tùy chọn giọng đọc', 'Voice options')}>
        <ChevronDown size={12} strokeWidth={1.5} />
      </button>
      {open && (
        <div className="absolute bottom-9 left-0 z-30 w-56 space-y-2 rounded-lg border border-line bg-surface p-3 shadow-lg">
          <p className="mono-label">{tr('Giọng', 'Voice')}</p>
          <div className="flex gap-1.5">
            <button className={opt(p.voice === 'female')} onClick={() => upd({ ...p, voice: 'female' })}>{tr('Nữ', 'Female')}</button>
            <button className={opt(p.voice === 'male')} onClick={() => upd({ ...p, voice: 'male' })}>{tr('Nam', 'Male')}</button>
          </div>
          <p className="mono-label">{tr('Tốc độ', 'Speed')}</p>
          <div className="flex gap-1.5">
            <button className={opt(p.speed === 'slow')} onClick={() => upd({ ...p, speed: 'slow' })}>{tr('Chậm', 'Slow')}</button>
            <button className={opt(p.speed === 'normal')} onClick={() => upd({ ...p, speed: 'normal' })}>{tr('Vừa', 'Normal')}</button>
            <button className={opt(p.speed === 'fast')} onClick={() => upd({ ...p, speed: 'fast' })}>{tr('Nhanh', 'Fast')}</button>
          </div>
          <p className="text-[11px] leading-4 text-muted">{tr('Áp dụng cho lần đọc tiếp theo. Giọng của chính bạn (nhân bản giọng) chưa hỗ trợ.', 'Applies to the next read-aloud. Cloning your own voice is not supported.')}</p>
        </div>
      )}
    </div>
  );
}
