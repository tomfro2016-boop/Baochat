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

// Tuỳ biến riêng của giao diện Noel (lưu trên thiết bị)
export type NoelOpts = { snow: boolean; lights: boolean; ornaments: boolean; ribbon: boolean; density: 1 | 2 | 3 };
export const DEFAULT_NOEL_OPTS: NoelOpts = { snow: true, lights: true, ornaments: true, ribbon: true, density: 2 };
export function getNoelOpts(): NoelOpts {
  try {
    const o = JSON.parse(localStorage.getItem('bc_noel_opts') || '{}') as Partial<NoelOpts>;
    return {
      snow: o.snow !== false, lights: o.lights !== false, ornaments: o.ornaments !== false, ribbon: o.ribbon !== false,
      density: o.density === 1 || o.density === 3 ? o.density : 2,
    };
  } catch { return { ...DEFAULT_NOEL_OPTS }; }
}
export function setNoelOpts(patch: Partial<NoelOpts>) {
  const next = { ...getNoelOpts(), ...patch };
  try { localStorage.setItem('bc_noel_opts', JSON.stringify(next)); } catch { /* bỏ qua */ }
  window.dispatchEvent(new Event(NOEL_EVENT));
  return next;
}
// Bảng màu Noel (khớp với CSS html.noel) dùng cho ảnh xem trước
export const NOEL_VARS = {
  light: { bg: '252 245 243', surface: '255 252 250', surface2: '249 231 227', line: '236 210 204', ink: '52 28 28', muted: '130 96 96', primary: '198 40 40', accent: '46 125 50', onPrimary: '255 255 255' },
  dark: { bg: '17 26 21', surface: '23 35 28', surface2: '33 48 39', line: '52 72 60', ink: '244 238 232', muted: '160 182 170', primary: '229 83 83', accent: '102 187 106', onPrimary: '255 255 255' },
};
