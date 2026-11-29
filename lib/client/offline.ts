import { api, ApiErr } from './api';

// Bộ nhớ đệm và hàng đợi ngoại tuyến cho Sổ tay (localStorage trên thiết bị).
const ck = (k: string) => `bc_cache_${k}`;
export function cacheGet<T>(key: string): T | null {
  try {
    const s = localStorage.getItem(ck(key));
    return s ? (JSON.parse(s) as T) : null;
  } catch {
    return null;
  }
}
export function cacheSet(key: string, val: unknown) {
  try {
    localStorage.setItem(ck(key), JSON.stringify(val));
  } catch {}
}

/** Lỗi do mất mạng (không phải máy chủ từ chối). */
export const isOfflineError = (e: unknown) => !(e instanceof ApiErr) && (typeof navigator !== 'undefined' ? !navigator.onLine || e instanceof TypeError : true);

type Q = { url: string; body: unknown; at: number };
const QK = 'bc_queue';
const readQ = (): Q[] => {
  try {
    const a = JSON.parse(localStorage.getItem(QK) || '[]');
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
};
export const queueSize = () => readQ().length;
export function enqueue(url: string, body: unknown) {
  const l = readQ();
  l.push({ url, body, at: Date.now() });
  try {
    localStorage.setItem(QK, JSON.stringify(l.slice(-100)));
  } catch {}
}
/** Gửi lại các mục đã thêm khi offline. Mục bị máy chủ từ chối (4xx) bị bỏ, mất mạng thì giữ lại. Trả về số mục đã đồng bộ. */
export async function flushQueue(): Promise<number> {
  const l = readQ();
  if (!l.length) return 0;
  const left: Q[] = [];
  let sent = 0;
  for (let i = 0; i < l.length; i++) {
    try {
      await api(l[i].url, { body: l[i].body });
      sent++;
    } catch (e) {
      if (isOfflineError(e) || (e instanceof ApiErr && e.status >= 500)) {
        left.push(...l.slice(i));
        break;
      }
    }
  }
  try {
    localStorage.setItem(QK, JSON.stringify(left));
  } catch {}
  return sent;
}
