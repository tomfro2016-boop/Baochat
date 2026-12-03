'use client';

import { useCallback, useEffect, useState } from 'react';

export type UiPrefs = { density: 'cozy' | 'compact'; width: 'narrow' | 'normal' | 'wide'; size: 's' | 'm' | 'l'; motion: 'on' | 'off' };
export const UI_DEFAULT: UiPrefs = { density: 'cozy', width: 'normal', size: 'm', motion: 'on' };

export function readUi(): UiPrefs {
  try {
    return { ...UI_DEFAULT, ...JSON.parse(localStorage.getItem('bc_ui') || '{}') };
  } catch {
    return UI_DEFAULT;
  }
}

export function applyUi(p: UiPrefs) {
  const d = document.documentElement.dataset;
  d.density = p.density;
  d.width = p.width;
  d.size = p.size;
  d.motion = p.motion;
}

/** Tuỳ chỉnh giao diện theo từng thiết bị (lưu localStorage, áp dụng ngay). */
export function useUiPrefs() {
  const [p, setP] = useState<UiPrefs>(UI_DEFAULT);
  useEffect(() => setP(readUi()), []);
  const set = useCallback((patch: Partial<UiPrefs>) => {
    setP((old) => {
      const n = { ...old, ...patch };
      try {
        localStorage.setItem('bc_ui', JSON.stringify(n));
      } catch {
        /* bỏ qua */
      }
      applyUi(n);
      return n;
    });
  }, []);
  return [p, set] as const;
}
