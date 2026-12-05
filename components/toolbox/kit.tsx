'use client';

export const ls = {
  get<T>(k: string, d: T): T {
    try {
      const v = localStorage.getItem(k);
      return v ? (JSON.parse(v) as T) : d;
    } catch {
      return d;
    }
  },
  set(k: string, v: unknown) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {
      /* bỏ qua */
    }
  },
};
export const num = (s: string) => {
  const n = parseFloat(String(s).replace(/,/g, '.'));
  return Number.isFinite(n) ? n : NaN;
};
export const fmt = (n: number, d = 0) => (Number.isFinite(n) ? new Intl.NumberFormat('vi-VN', { maximumFractionDigits: d }).format(n) : '—');
export const todayKey = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
export const uid = () => Math.random().toString(36).slice(2, 10);

export function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line py-1.5 text-sm last:border-0">
      <span className="text-muted">{label}</span>
      <span className="font-mono tabular-nums">{value}</span>
    </div>
  );
}
export function In({ label, value, onChange, suffix, type }: { label: string; value: string; onChange: (v: string) => void; suffix?: string; type?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <div className="relative">
        <input className="input" type={type} inputMode={type ? undefined : 'decimal'} value={value} onChange={(e) => onChange(e.target.value)} />
        {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">{suffix}</span>}
      </div>
    </label>
  );
}
