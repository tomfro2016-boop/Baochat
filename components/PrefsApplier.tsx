'use client';

import { useEffect } from 'react';
import { applyUi, touchStreak, UI_EVENT } from '@/lib/client/uiprefs';

// Áp tuỳ chọn giao diện đã lưu (cỡ chữ, chế độ riêng tư) và ghi nhận chuỗi ngày dùng.
export default function PrefsApplier() {
  useEffect(() => {
    applyUi();
    touchStreak();
    const h = () => applyUi();
    window.addEventListener(UI_EVENT, h);
    window.addEventListener('storage', h);
    return () => { window.removeEventListener(UI_EVENT, h); window.removeEventListener('storage', h); };
  }, []);
  return null;
}
