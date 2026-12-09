'use client';

import { useEffect } from 'react';
import { applySkin, SKIN_EVENT } from '@/lib/client/skin';

// Áp giao diện tổng thể đã lưu trên thiết bị này.
export default function SkinApplier() {
  useEffect(() => {
    applySkin();
    const h = () => applySkin();
    window.addEventListener(SKIN_EVENT, h);
    window.addEventListener('storage', h);
    return () => { window.removeEventListener(SKIN_EVENT, h); window.removeEventListener('storage', h); };
  }, []);
  return null;
}
