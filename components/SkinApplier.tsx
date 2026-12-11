'use client';

import { useEffect } from 'react';
import { applySkin, SKIN_EVENT } from '@/lib/client/skin';
import { NOEL_EVENT } from '@/lib/client/noel';
import { getLite, runAuto } from '@/lib/client/skinextras';

// Áp giao diện tổng thể đã lưu trên thiết bị này.
export default function SkinApplier() {
  useEffect(() => {
    runAuto();
    document.documentElement.classList.toggle('bc-lite', getLite());
    applySkin();
    const vis = () => { if (!document.hidden) runAuto(); };
    document.addEventListener('visibilitychange', vis);
    const h = () => applySkin();
    window.addEventListener(SKIN_EVENT, h);
    window.addEventListener(NOEL_EVENT, h);
    window.addEventListener('storage', h);
    return () => { document.removeEventListener('visibilitychange', vis); window.removeEventListener(NOEL_EVENT, h); window.removeEventListener(SKIN_EVENT, h); window.removeEventListener('storage', h); };
  }, []);
  return null;
}
