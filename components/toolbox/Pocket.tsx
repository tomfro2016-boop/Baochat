'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, Delete, History, Trash2 } from 'lucide-react';
import { ls } from './kit';

/* Trình tính biểu thức an toàn (không dùng eval): + - × ÷ ^ % ! ( ) hàm khoa học, hằng số. */
type Tok = { t: 'n'; v: number } | { t: 'o'; v: string } | { t: 'f'; v: string } | { t: 'c'; v: string };
const FN = ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'ln', 'log', 'sqrt', 'cbrt', 'abs', 'exp'];

function lex(s: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  s = s.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/√/g, 'sqrt').replace(/π/g, 'pi').replace(/,/g, '.');
  while (i < s.length) {
    const c = s[i];
    if (c === ' ') { i++; continue; }
    if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j])) j++;
      if (s[j] === 'e' && /[0-9+-]/.test(s[j + 1] || '') && /\d/.test(s[j - 1])) { j++; if (/[+-]/.test(s[j])) j++; while (j < s.length && /[0-9]/.test(s[j])) j++; }
      const v = Number(s.slice(i, j));
      if (!Number.isFinite(v)) throw new Error('Số không hợp lệ');
      out.push({ t: 'n', v }); i = j; continue;
    }
    if (/[a-z]/i.test(c)) {
      let j = i;
      while (j < s.length && /[a-z]/i.test(s[j])) j++;
      const w = s.slice(i, j).toLowerCase();
      if (w === 'pi' || w === 'e') out.push({ t: 'c', v: w });
      else if (FN.includes(w)) out.push({ t: 'f', v: w });
      else throw new Error('Không hiểu: ' + w);
      i = j; continue;
    }
    if ('+-*/^%!()'.includes(c)) { out.push({ t: 'o', v: c }); i++; continue; }
    throw new Error('Ký tự lạ: ' + c);
  }
  return out;
}

export function evalExpr(src: string, deg: boolean): number {
  const T = lex(src);
  let p = 0;
  const peek = () => T[p];
  const isO = (v: string) => T[p]?.t === 'o' && (T[p] as { v: string }).v === v;
  const toRad = (x: number) => (deg ? (x * Math.PI) / 180 : x);
  const fromRad = (x: number) => (deg ? (x * 180) / Math.PI : x);
  const fact = (n: number) => { if (n < 0 || n !== Math.floor(n) || n > 170) throw new Error('Giai thừa không hợp lệ'); let r = 1; for (let k = 2; k <= n; k++) r *= k; return r; };
  function expr(): number {
    let v = term();
    while (isO('+') || isO('-')) { const o = (T[p++] as { v: string }).v; const r = term(); v = o === '+' ? v + r : v - r; }
    return v;
  }
  function term(): number {
    let v = unary();
    while (true) {
      if (isO('*') || isO('/')) { const o = (T[p++] as { v: string }).v; const r = unary(); if (o === '/' && r === 0) throw new Error('Chia cho 0'); v = o === '*' ? v * r : v / r; }
      else if (peek() && (peek().t === 'n' || peek().t === 'f' || peek().t === 'c' || isO('('))) v *= unary(); // nhân ngầm: 2π, 3(4)
      else break;
    }
    return v;
  }
  function unary(): number {
    if (isO('-')) { p++; return -unary(); }
    if (isO('+')) { p++; return unary(); }
    return power();
  }
  function power(): number {
    let b = post();
    if (isO('^')) { p++; const e = unary(); b = Math.pow(b, e); }
    return b;
  }
  function post(): number {
    let v = atom();
    while (isO('!') || isO('%')) { const o = (T[p++] as { v: string }).v; v = o === '!' ? fact(v) : v / 100; }
    return v;
  }
  function atom(): number {
    const k = T[p++];
    if (!k) throw new Error('Biểu thức chưa đủ');
    if (k.t === 'n') return k.v;
    if (k.t === 'c') return k.v === 'pi' ? Math.PI : Math.E;
    if (k.t === 'o' && k.v === '(') { const v = expr(); if (isO(')')) p++; return v; }
    if (k.t === 'f') {
      const a = atom_arg();
      switch (k.v) {
        case 'sin': return Math.sin(toRad(a));
        case 'cos': return Math.cos(toRad(a));
        case 'tan': return Math.tan(toRad(a));
        case 'asin': return fromRad(Math.asin(a));
        case 'acos': return fromRad(Math.acos(a));
        case 'atan': return fromRad(Math.atan(a));
        case 'ln': return Math.log(a);
        case 'log': return Math.log10(a);
        case 'sqrt': if (a < 0) throw new Error('Căn số âm'); return Math.sqrt(a);
        case 'cbrt': return Math.cbrt(a);
        case 'abs': return Math.abs(a);
        default: return Math.exp(a);
      }
    }
    throw new Error('Cú pháp sai');
  }
  function atom_arg(): number {
    if (isO('(')) { p++; const v = expr(); if (isO(')')) p++; return v; }
    return post();
  }
  const r = expr();
  if (p < T.length) throw new Error('Thừa ký tự');
  if (!Number.isFinite(r)) throw new Error('Kết quả không xác định');
  return r;
}

const show = (n: number) => {
  if (Math.abs(n) >= 1e15 || (Math.abs(n) < 1e-9 && n !== 0)) return n.toExponential(8).replace(/\.?0+e/, 'e');
  return String(Math.round(n * 1e10) / 1e10);
};
const fmtV = (s: string) => { const [a, b] = s.split('.'); const x = a.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return b !== undefined ? `${x},${b}` : x; };

type H = { e: string; r: string };
const BASIC = [['C', '⌫', '%', '÷'], ['7', '8', '9', '×'], ['4', '5', '6', '−'], ['1', '2', '3', '+'], ['±', '0', '.', '=']];
const SCI = [['sin(', 'cos(', 'tan(', 'ln('], ['log(', '√(', '^', '!'], ['π', 'e', '(', ')'], ['asin(', 'acos(', 'atan(', 'abs(']];

export default function Pocket() {
  const [e, setE] = useState('');
  const [res, setRes] = useState('0');
  const [err, setErr] = useState('');
  const [deg, setDeg] = useState(true);
  const [sci, setSci] = useState(false);
  const [mem, setMem] = useState(0);
  const [his, setHis] = useState<H[]>([]);
  const [showH, setShowH] = useState(false);
  const [done, setDone] = useState(false);
  const [msg, setMsg] = useState('');
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => { setHis(ls.get<H[]>('bc_pocket_his', [])); setDeg(ls.get('bc_pocket_deg', true)); setMem(ls.get('bc_pocket_mem', 0)); }, []);
  const saveH = (h: H[]) => { setHis(h); ls.set('bc_pocket_his', h); };

  // xem trước kết quả khi đang gõ
  useEffect(() => {
    if (!e) { setRes('0'); setErr(''); return; }
    try { setRes(show(evalExpr(e, deg))); setErr(''); } catch { /* chờ gõ tiếp */ }
  }, [e, deg]);

  const equals = useCallback(() => {
    if (!e) return;
    try { const r = show(evalExpr(e, deg)); saveH([{ e, r }, ...his].slice(0, 40)); setRes(r); setE(r); setDone(true); setErr(''); }
    catch (x) { setErr((x as Error).message); }
  }, [e, deg, his]); // eslint-disable-line react-hooks/exhaustive-deps

  const press = useCallback((k: string) => {
    setErr('');
    if (k === 'C') { setE(''); setDone(false); return; }
    if (k === '⌫') { setE((s) => (done ? '' : s.slice(0, -1))); setDone(false); return; }
    if (k === '=') { equals(); return; }
    if (k === '±') { setE((s) => (s.startsWith('-') ? s.slice(1) : s ? '-' + s : s)); return; }
    const isOp = /^[+\-×÷^%!]$|^−$/.test(k);
    setE((s) => (done && !isOp ? k : s + k));
    setDone(false);
  }, [done, equals]);

  useEffect(() => {
    const h = (ev: KeyboardEvent) => {
      const t = ev.target as HTMLElement;
      if (t && /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
      if (!box.current || !box.current.offsetParent) return;
      const k = ev.key;
      if (/^[0-9.]$/.test(k)) press(k === ',' ? '.' : k);
      else if (k === ',') press('.');
      else if ('+-^%!()'.includes(k)) press(k === '-' ? '−' : k);
      else if (k === '*') press('×');
      else if (k === '/') { ev.preventDefault(); press('÷'); }
      else if (k === 'Enter' || k === '=') { ev.preventDefault(); press('='); }
      else if (k === 'Backspace') press('⌫');
      else if (k === 'Escape' || k === 'Delete') press('C');
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [press]);

  const memOp = (op: 'MC' | 'MR' | 'M+' | 'M-') => {
    const cur = Number(res.replace(',', '.')) || 0;
    let m = mem;
    if (op === 'MC') m = 0; else if (op === 'M+') m = mem + cur; else if (op === 'M-') m = mem - cur;
    else { setE((s) => (done ? '' : s) + show(mem)); setDone(false); return; }
    setMem(m); ls.set('bc_pocket_mem', m);
  };
  const copy = async () => { try { await navigator.clipboard.writeText(res); setMsg('Đã chép'); setTimeout(() => setMsg(''), 1200); } catch { /* bỏ qua */ } };
  const btn = (k: string, cls = '') => (
    <button key={k} onClick={() => press(k)} className={`h-12 rounded-xl border border-line text-base font-medium transition active:scale-95 sm:h-14 ${/^[0-9.]$/.test(k) ? 'bg-surface hover:bg-surface2' : k === '=' ? 'border-transparent bg-primary text-on-primary' : /^[÷×−+]$/.test(k) ? 'bg-primary/15 text-primary hover:bg-primary/25' : 'bg-surface2 hover:bg-line/60'} ${cls}`}>{k === '⌫' ? <Delete size={18} className="mx-auto" /> : k}</button>
  );

  return (
    <div ref={box} className="mx-auto grid max-w-3xl gap-4 md:grid-cols-[1fr_15rem]">
      <div className="card p-4">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
          <div className="seg"><button aria-pressed={!sci} onClick={() => setSci(false)}>Cơ bản</button><button aria-pressed={sci} onClick={() => setSci(true)}>Khoa học</button></div>
          {sci && <div className="seg"><button aria-pressed={deg} onClick={() => { setDeg(true); ls.set('bc_pocket_deg', true); }}>Độ</button><button aria-pressed={!deg} onClick={() => { setDeg(false); ls.set('bc_pocket_deg', false); }}>Rad</button></div>}
          <button className="icon-btn !h-8 !w-8 ml-auto md:hidden" onClick={() => setShowH((v) => !v)} aria-label="Lịch sử"><History size={15} /></button>
        </div>
        <div className="mb-3 rounded-2xl bg-surface2 p-4 text-right">
          <div className="min-h-[1.5rem] break-all font-mono text-sm text-muted">{e || ' '}</div>
          <div className="flex items-center justify-end gap-2">
            {mem !== 0 && <span className="rounded bg-primary/15 px-1.5 text-[10px] text-primary">M</span>}
            <div className="min-h-[2.75rem] break-all font-mono text-4xl font-semibold tabular-nums" aria-live="polite">{err ? <span className="text-base text-red-500">{err}</span> : fmtV(res)}</div>
            <button className="icon-btn !h-8 !w-8" onClick={copy} aria-label="Chép kết quả"><Copy size={14} /></button>
          </div>
          {msg && <div className="text-[11px] text-primary">{msg}</div>}
        </div>
        <div className="mb-2 grid grid-cols-4 gap-1 text-xs">
          {(['MC', 'MR', 'M+', 'M-'] as const).map((m) => <button key={m} onClick={() => memOp(m)} className="rounded-lg py-1 text-muted hover:bg-surface2">{m}</button>)}
        </div>
        {sci && <div className="mb-2 grid grid-cols-4 gap-2">{SCI.flat().map((k) => <button key={k} onClick={() => press(k)} className="h-10 rounded-xl border border-line bg-surface2 text-sm hover:bg-line/60 active:scale-95">{k.replace('(', '')}</button>)}</div>}
        <div className="grid grid-cols-4 gap-2">{BASIC.flat().map((k) => btn(k))}</div>
        <p className="mt-3 text-[11px] text-muted">Gõ bằng bàn phím được: số, + − * /, ^, %, !, ngoặc, Enter để tính, Esc để xoá. Hỗ trợ nhân ngầm như 2π hay 3(4+1).</p>
      </div>
      <div className={`card p-3 ${showH ? '' : 'hidden md:block'}`}>
        <div className="mb-2 flex items-center justify-between text-sm font-medium"><span className="inline-flex items-center gap-1.5"><History size={14} /> Lịch sử</span>{his.length > 0 && <button className="icon-btn !h-7 !w-7" onClick={() => saveH([])} aria-label="Xoá lịch sử"><Trash2 size={13} /></button>}</div>
        {his.length === 0 && <p className="text-xs text-muted">Chưa có phép tính nào.</p>}
        <ul className="max-h-[22rem] space-y-1 overflow-y-auto">
          {his.map((h, i) => (
            <li key={i}><button className="w-full rounded-lg px-2 py-1.5 text-right hover:bg-surface2" onClick={() => { setE(h.r); setDone(true); }}><div className="truncate font-mono text-xs text-muted">{h.e}</div><div className="font-mono text-sm font-medium">= {fmtV(h.r)}</div></button></li>
          ))}
        </ul>
      </div>
    </div>
  );
}
