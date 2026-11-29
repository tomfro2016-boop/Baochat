'use client';

import { useEffect, useState } from 'react';
import { APPNAME_EVENT, getAppName } from './prefs';

/** Tên hiển thị của ứng dụng trên thiết bị này (mặc định Baochat). */
export function useAppName() {
  const [name, setName] = useState('Baochat');
  useEffect(() => {
    const h = () => setName(getAppName());
    h();
    window.addEventListener(APPNAME_EVENT, h);
    return () => window.removeEventListener(APPNAME_EVENT, h);
  }, []);
  return name;
}
