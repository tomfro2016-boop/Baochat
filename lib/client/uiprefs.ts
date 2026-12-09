// Tuỳ chọn giao diện lưu trên thiết bị (localStorage). Không gọi máy chủ, không tốn token.
export type UiPrefs = { font: number; enterSends: boolean; notify: boolean; privacy: boolean };
export const DEFAULT_UI: UiPrefs = { font: 100, enterSends: true, notify: false, privacy: false };
const KEY = 'bc_uip'; // khác 'bc_ui' (Cài đặt > Giao diện) để không ghi đè lẫn nhau
export const UI_EVENT = 'bc-ui-change';

export function getUi(): UiPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_UI };
    const o = JSON.parse(raw) as Partial<UiPrefs>;
    return {
      font: [90, 100, 112, 125].includes(Number(o.font)) ? Number(o.font) : 100,
      enterSends: o.enterSends !== false,
      notify: !!o.notify,
      privacy: !!o.privacy,
    };
  } catch {
    return { ...DEFAULT_UI };
  }
}
export function setUi(patch: Partial<UiPrefs>) {
  const next = { ...getUi(), ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* bỏ qua */ }
  applyUi(next);
  window.dispatchEvent(new Event(UI_EVENT));
  return next;
}
export function applyUi(p: UiPrefs = getUi()) {
  const h = document.documentElement;
  h.style.fontSize = p.font === 100 ? '' : `${p.font}%`;
  h.classList.toggle('bc-private', p.privacy);
}

// Chuỗi ngày dùng liên tiếp
export type Streak = { last: string; n: number; best: number };
const dayStr = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function readStreak(): Streak {
  try {
    const o = JSON.parse(localStorage.getItem('bc_streak') || 'null') as Streak | null;
    if (o && typeof o.n === 'number') return o;
  } catch { /* bỏ qua */ }
  return { last: '', n: 0, best: 0 };
}
export function touchStreak(): Streak {
  const s = readStreak();
  const now = new Date();
  const today = dayStr(now);
  if (s.last === today) return s;
  const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const n = s.last === dayStr(y) ? s.n + 1 : 1;
  const next = { last: today, n, best: Math.max(s.best, n) };
  try { localStorage.setItem('bc_streak', JSON.stringify(next)); } catch { /* bỏ qua */ }
  return next;
}

// Tin nhắn đã lưu
export type Saved = { id: string; text: string; conv: string | null; at: number };
export function readSaved(): Saved[] {
  try {
    const l = JSON.parse(localStorage.getItem('bc_saved') || '[]');
    return Array.isArray(l) ? (l as Saved[]) : [];
  } catch {
    return [];
  }
}
export function writeSaved(l: Saved[]) {
  try { localStorage.setItem('bc_saved', JSON.stringify(l.slice(0, 300))); } catch { /* bỏ qua */ }
  window.dispatchEvent(new Event('bc-saved-change'));
}
export const isSaved = (id: string) => readSaved().some((s) => s.id === id);
export function toggleSaved(id: string, text: string, conv: string | null) {
  const l = readSaved();
  const has = l.some((s) => s.id === id);
  writeSaved(has ? l.filter((s) => s.id !== id) : [{ id, text: text.slice(0, 20000), conv, at: Date.now() }, ...l]);
  return !has;
}

// Sự kiện Noel
export function daysToChristmas(now = new Date()) {
  let t = new Date(now.getFullYear(), 11, 25);
  if (now.getTime() > t.getTime() + 86400000) t = new Date(now.getFullYear() + 1, 11, 25);
  const a = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const b = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate());
  return Math.round((b - a) / 86400000);
}
