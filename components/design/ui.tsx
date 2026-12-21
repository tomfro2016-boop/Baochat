'use client';

import { useState, type ReactNode } from 'react';
import { round } from '@/lib/design';

export const Field = ({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) => (
  <label className={`block ${className}`}>
    <span className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-muted">{label}</span>
    {children}
  </label>
);

export function NumField({ label, value, onChange, step = 1, min, max, suffix }: { label: string; value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; suffix?: string }) {
  return (
    <Field label={label}>
      <div className="relative">
        <input className="input !h-8 !px-2 !text-sm" type="number" step={step} min={min} max={max} value={Number.isFinite(value) ? round(value, 2) : 0} onChange={(e) => { const v = parseFloat(e.target.value); if (Number.isFinite(v)) onChange(max !== undefined || min !== undefined ? Math.min(max ?? Infinity, Math.max(min ?? -Infinity, v)) : v); }} />
        {suffix && <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted">{suffix}</span>}
      </div>
    </Field>
  );
}

export const SWATCHES = ['#FFFFFF', '#F9F6F0', '#111111', '#26211B', '#C2562E', '#E0A030', '#5E8F63', '#3F7FA0', '#8D63A8', '#D0627F', '#DC2626', '#FDE047'];

export function ColorField({ label, value, onChange, swatches = SWATCHES, allowClear }: { label: string; value: string; onChange: (v: string) => void; swatches?: string[]; allowClear?: boolean }) {
  const hex = /^#[0-9a-fA-F]{6}$/.test(value) ? value : '#000000';
  const [open, setOpen] = useState(false);
  return (
    <div>
      <span className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-muted">{label}</span>
      <div className="flex items-center gap-2">
        <input type="color" aria-label={label} value={hex} onChange={(e) => onChange(e.target.value.toUpperCase())} className="h-8 w-9 shrink-0 cursor-pointer rounded-md border border-line bg-transparent p-0.5" />
        <input className="input !h-8 !px-2 !text-sm font-mono" value={value === 'rgba(0,0,0,0)' ? 'trong suốt' : value} onChange={(e) => { const v = e.target.value.trim(); if (/^#[0-9a-fA-F]{0,6}$/.test(v)) onChange(v.length === 7 ? v.toUpperCase() : v); }} aria-label={label + ' hex'} />
        <button type="button" className="btn !h-8 !px-2 text-xs" onClick={() => setOpen(!open)}>{open ? '▴' : '▾'}</button>
      </div>
      {open && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {allowClear && <button type="button" title="Trong suốt" className="h-6 w-6 rounded-full border border-line text-[10px] text-muted" onClick={() => onChange('rgba(0,0,0,0)')}>∅</button>}
          {swatches.map((c) => <button key={c} type="button" aria-label={c} className="h-6 w-6 rounded-full border border-line" style={{ background: c }} onClick={() => onChange(c)} />)}
        </div>
      )}
    </div>
  );
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, ReactNode, string?][]; onChange: (v: T) => void }) {
  return (
    <div className="flex overflow-hidden rounded-lg border border-line">
      {options.map(([k, label, title]) => (
        <button key={k} type="button" title={title} aria-pressed={value === k} onClick={() => onChange(k)} className={`flex-1 px-2 py-1.5 text-sm transition-colors ${value === k ? 'bg-primary text-on-primary' : 'hover:bg-line/50'}`}>{label}</button>
      ))}
    </div>
  );
}

export const Box = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-2.5 border-b border-line px-3 py-3">
    <h3 className="text-xs font-semibold text-muted">{title}</h3>
    {children}
  </section>
);
