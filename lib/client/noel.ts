// Sự kiện Noel: mở từ 1/12 đến hết 13/1 năm sau, sau đó tạm đóng và đếm ngược đến 1/12 kế tiếp.
export type NoelState = { active: boolean; endsAt: number | null; opensAt: number | null };
export const NOEL_EVENT = 'bc-noel-change';
const KEY = 'bc_noel';

export function noelState(now = Date.now()): NoelState {
  const y = new Date(now).getFullYear();
  for (const sy of [y - 1, y]) {
    const start = new Date(sy, 11, 1).getTime();
    const end = new Date(sy + 1, 0, 13, 23, 59, 59, 999).getTime();
    if (now >= start && now <= end) return { active: true, endsAt: end, opensAt: null };
  }
  return { active: false, endsAt: null, opensAt: new Date(y, 11, 1).getTime() };
}

export function getNoelPref(): boolean {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
}
export function setNoelPref(on: boolean) {
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* bỏ qua */ }
  window.dispatchEvent(new Event(NOEL_EVENT));
}

export function splitDuration(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

export function readBest(game: string): number {
  try { return Number(JSON.parse(localStorage.getItem('bc_noel_best') || '{}')[game]) || 0; } catch { return 0; }
}
// lowerIsBetter: dùng cho trò chơi tính số lượt (càng ít càng tốt)
export function saveBest(game: string, v: number, lowerIsBetter = false): boolean {
  try {
    const o = JSON.parse(localStorage.getItem('bc_noel_best') || '{}') as Record<string, number>;
    const cur = o[game];
    const better = cur === undefined || (lowerIsBetter ? v < cur : v > cur);
    if (better) { o[game] = v; localStorage.setItem('bc_noel_best', JSON.stringify(o)); }
    return better;
  } catch { return false; }
}
