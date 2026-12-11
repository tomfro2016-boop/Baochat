// Tính năng bổ sung cho giao diện tổng thể. Mọi thứ lưu cục bộ trên thiết bị này.
import { getSkinPref, setSkinPref, SKINS, SKIN_EVENT } from './skin';

export type AutoPref = { mode: 'off' | 'time' | 'daily'; day: string; night: string };
const AUTO = 'bc_skin_auto', LITE = 'bc_lite', DAILY = 'bc_skin_daily';
const BACKUP_KEYS = ['bc_skin', 'bc_skin_opts', 'bc_skin_auto', 'bc_lite', 'bc_noel', 'bc_noel_opts', 'bc_uip', 'bc_games_best'];

export function getAuto(): AutoPref {
  try { const o = JSON.parse(localStorage.getItem(AUTO) || 'null'); if (o && o.mode) return { mode: o.mode, day: o.day || 'sunset', night: o.night || 'terminal' }; } catch { /* bỏ qua */ }
  return { mode: 'off', day: 'sunset', night: 'terminal' };
}
export function setAuto(a: AutoPref) {
  try { localStorage.setItem(AUTO, JSON.stringify(a)); } catch { /* bỏ qua */ }
  runAuto();
}
export const getLite = () => { try { return localStorage.getItem(LITE) === '1'; } catch { return false; } };
export function setLite(v: boolean) {
  try { localStorage.setItem(LITE, v ? '1' : '0'); } catch { /* bỏ qua */ }
  document.documentElement.classList.toggle('bc-lite', v);
  window.dispatchEvent(new Event(SKIN_EVENT));
}

/** Tự đổi giao diện theo giờ (6h–18h dùng giao diện ngày) hoặc mỗi ngày một giao diện ngẫu nhiên. */
export function runAuto() {
  const a = getAuto();
  if (a.mode === 'off') return;
  const cur = getSkinPref();
  if (cur.id === 'custom') return; // không ghi đè giao diện người dùng tự tải lên
  let want = cur.id;
  if (a.mode === 'time') { const h = new Date().getHours(); want = h >= 6 && h < 18 ? a.day : a.night; }
  else {
    const today = new Date().toISOString().slice(0, 10);
    let saved: { d: string; id: string } | null = null;
    try { saved = JSON.parse(localStorage.getItem(DAILY) || 'null'); } catch { /* bỏ qua */ }
    if (saved && saved.d === today) want = saved.id;
    else { want = SKINS[Math.floor(Math.random() * SKINS.length)].id; try { localStorage.setItem(DAILY, JSON.stringify({ d: today, id: want })); } catch { /* bỏ qua */ } }
  }
  if (want && want !== cur.id) setSkinPref({ id: want });
}

export function exportBackup(): string {
  const o: Record<string, string> = {};
  for (const k of BACKUP_KEYS) { const v = localStorage.getItem(k); if (v != null) o[k] = v; }
  return JSON.stringify({ app: 'baochat', v: 1, data: o }, null, 2);
}
export function importBackup(text: string): number {
  const j = JSON.parse(text);
  if (!j || j.app !== 'baochat' || typeof j.data !== 'object') throw new Error('Tệp sao lưu không hợp lệ');
  let n = 0;
  for (const k of BACKUP_KEYS) if (typeof j.data[k] === 'string') { localStorage.setItem(k, j.data[k]); n++; }
  window.dispatchEvent(new Event(SKIN_EVENT));
  return n;
}
