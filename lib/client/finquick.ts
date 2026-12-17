import { parseQuickAdd, type Rule, type Tx } from '@/lib/fin';

const todayVN = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

/** Xem trước câu nhập nhanh ("chi 45k cafe") mà chưa ghi. */
export function previewQuickAdd(text: string) {
  let rules: Rule[] = [];
  try { rules = JSON.parse(localStorage.getItem('bc_fin_rules') || '[]'); } catch { /* bỏ qua */ }
  return parseQuickAdd(text, todayVN(), rules);
}

/** Ghi giao dịch vào sổ thu chi trên máy và báo cho các màn hình đang mở. */
export function commitQuickAdd(text: string): Tx | null {
  const p = previewQuickAdd(text);
  if (!p) return null;
  let cur: Tx[] = [];
  try { cur = JSON.parse(localStorage.getItem('bc_fin_tx') || '[]'); } catch { /* bỏ qua */ }
  const tx: Tx = { id: Math.random().toString(36).slice(2, 10), d: p.d, t: p.t, c: p.c, v: p.v, n: p.n };
  try { localStorage.setItem('bc_fin_tx', JSON.stringify([...cur, tx].slice(-5000))); } catch { return null; }
  window.dispatchEvent(new Event('bc:fin-sync'));
  return tx;
}
