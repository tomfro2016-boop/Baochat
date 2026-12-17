'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ls, fmt, todayKey } from '../kit';
import type { Debt, Goal, Meta, Rec, Rule, Tx, Wallet, Xfer } from '@/lib/fin';

export type FinData = {
  tx: Tx[]; bud: Record<string, number>; recs: Rec[]; goals: Goal[]; debts: Debt[];
  wallets: Wallet[]; xfers: Xfer[]; meta: Meta; rules: Rule[]; defW: string; today: string;
};

const KEYS = {
  tx: 'bc_fin_tx', bud: 'bc_fin_bud', recs: 'bc_fin_rec', goals: 'bc_fin_goal', debts: 'bc_fin_debt',
  wallets: 'bc_fin_wallets', xfers: 'bc_fin_xfer', meta: 'bc_fin_meta', rules: 'bc_fin_rules', defW: 'bc_fin_wdef',
} as const;

function load(): FinData {
  return {
    tx: ls.get(KEYS.tx, []), bud: ls.get(KEYS.bud, {}), recs: ls.get(KEYS.recs, []), goals: ls.get(KEYS.goals, []), debts: ls.get(KEYS.debts, []),
    wallets: ls.get(KEYS.wallets, []), xfers: ls.get(KEYS.xfers, []), meta: ls.get(KEYS.meta, {}), rules: ls.get(KEYS.rules, []),
    defW: ls.get(KEYS.defW, ''), today: todayKey(),
  };
}

/** Dữ liệu tài chính trên máy này; tự tải lại khi có thay đổi (nhập ngân hàng, tab khác...). */
export function useFin() {
  const [d, setD] = useState<FinData | null>(null);
  const reload = useCallback(() => setD(load()), []);
  useEffect(() => {
    reload();
    window.addEventListener('bc:fin-sync', reload);
    window.addEventListener('storage', reload);
    return () => { window.removeEventListener('bc:fin-sync', reload); window.removeEventListener('storage', reload); };
  }, [reload]);
  const save = useCallback(<K extends keyof typeof KEYS>(k: K, v: FinData[K]) => {
    ls.set(KEYS[k], k === 'tx' ? (v as Tx[]).slice(-5000) : v);
    window.dispatchEvent(new Event('bc:fin-sync'));
  }, []);
  return { d, save, reload };
}

/* ---------- ẩn số dư ---------- */
export const HideCtx = createContext(false);
export const useHide = () => useContext(HideCtx);
/** Hiển thị số tiền, che đi khi bật "ẩn số dư". */
export function M({ v, sign, className }: { v: number; sign?: boolean; className?: string }) {
  const hide = useHide();
  if (hide) return <span className={className}>•••••</span>;
  const s = sign && v > 0 ? '+' : '';
  return <span className={`tabular-nums ${className || ''}`}>{s}{fmt(Math.round(v))}đ</span>;
}

/* ---------- biểu đồ SVG nhỏ ---------- */
export function Donut({ data, size = 150 }: { data: { label: string; value: number; color: string }[]; size?: number }) {
  const total = data.reduce((a, x) => a + x.value, 0);
  const r = size / 2 - 12, c = 2 * Math.PI * r;
  let off = 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="donut">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--line))" strokeWidth={18} />
      {total > 0 && data.map((x) => {
        const len = (x.value / total) * c;
        const el = <circle key={x.label} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={x.color} strokeWidth={18} strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-off} transform={`rotate(-90 ${size / 2} ${size / 2})`} />;
        off += len;
        return el;
      })}
    </svg>
  );
}

export function Bars({ data, height = 120 }: { data: { label: string; a: number; b: number }[]; height?: number }) {
  const max = Math.max(1, ...data.map((x) => Math.max(x.a, x.b)));
  const w = 100 / data.length;
  return (
    <svg viewBox={`0 0 100 ${height / 4 + 8}`} preserveAspectRatio="none" className="w-full" style={{ height }} role="img" aria-label="bars">
      {data.map((x, i) => {
        const ha = (x.a / max) * (height / 4), hb = (x.b / max) * (height / 4);
        return (
          <g key={x.label}>
            <rect x={i * w + w * 0.14} y={height / 4 - ha} width={w * 0.34} height={ha} rx={0.6} fill="#5E8F63" />
            <rect x={i * w + w * 0.5} y={height / 4 - hb} width={w * 0.34} height={hb} rx={0.6} fill="#C2562E" />
            <text x={i * w + w / 2} y={height / 4 + 6} textAnchor="middle" fontSize={3.2} fill="rgb(var(--muted))">{x.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function Line({ points, height = 70 }: { points: number[]; height?: number }) {
  if (points.length < 2) return <p className="text-xs text-muted">Cần ít nhất 2 mốc để vẽ đường.</p>;
  const min = Math.min(...points), max = Math.max(...points), span = max - min || 1;
  const xy = points.map((p, i) => `${(i / (points.length - 1)) * 100},${height - 6 - ((p - min) / span) * (height - 12)}`).join(' ');
  return (
    <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="w-full" style={{ height }} role="img" aria-label="line">
      <polyline points={xy} fill="none" stroke="rgb(var(--primary))" strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export const Stat = ({ label, children, sub }: { label: string; children: React.ReactNode; sub?: React.ReactNode }) => (
  <div className="rounded-xl border border-line p-3">
    <div className="text-xs text-muted">{label}</div>
    <div className="mt-1 text-lg font-semibold">{children}</div>
    {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
  </div>
);
