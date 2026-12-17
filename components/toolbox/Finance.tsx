'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Download, Trash2, Upload, Copy, Check, Image as ImageIcon, X, Pencil } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { ls, uid, todayKey, fmt } from './kit';

/* ---------- kiểu dữ liệu (lưu trên máy này) ---------- */
type Tx = { id: string; d: string; t: 'in' | 'out'; c: string; v: number; n: string; r?: string; p?: 1 };
type Rec = { id: string; n: string; v: number; t: 'in' | 'out'; c: string; freq: 'month' | 'week' | 'year'; day: number; start: string; done: string[] };
type Dep = { d: string; v: number };
type Goal = { id: string; n: string; target: number; due: string; dep: Dep[] };

const CO: [string, string, string, string][] = [
  ['an', 'Ăn uống', 'Food', '#C2562E'],
  ['di', 'Đi lại', 'Transport', '#E0A030'],
  ['nha', 'Nhà ở & hoá đơn', 'Home & bills', '#3F7FA0'],
  ['mua', 'Mua sắm', 'Shopping', '#8D63A8'],
  ['hoc', 'Học tập', 'Study', '#5E8F63'],
  ['vui', 'Giải trí', 'Fun', '#D0627F'],
  ['yte', 'Sức khoẻ', 'Health', '#2F9E8F'],
  ['khac', 'Khác', 'Other', '#7A7A52'],
];
const CI: [string, string, string, string][] = [
  ['luong', 'Lương / tiền tiêu vặt', 'Salary / allowance', '#5E8F63'],
  ['thuong', 'Thưởng / quà', 'Bonus / gift', '#E0A030'],
  ['khac', 'Khác', 'Other', '#7A7A52'],
];
const WD = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

/* ---------- tiện ích ---------- */
const p2 = (n: number) => String(n).padStart(2, '0');
const dim = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const addDays = (d: string, n: number) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const addMonths = (m: string, n: number) => {
  const [y, mo] = m.split('-').map(Number);
  const t = y * 12 + (mo - 1) + n;
  return `${Math.floor(t / 12)}-${p2((t % 12) + 1)}`;
};
const slash = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

/** Hiểu "50k", "1,5tr", "2 triệu", "50.000", "1200000". */
export function parseMoney(s: string): number {
  const t = s.trim().toLowerCase().replace(/\s+/g, '');
  const m = /^([\d.,]+)(k|nghìn|ngàn|tr|triệu|m)?$/.exec(t);
  if (!m) return NaN;
  let raw = m[1];
  if (/^\d{1,3}([.,]\d{3})+$/.test(raw)) raw = raw.replace(/[.,]/g, '');
  else raw = raw.replace(',', '.');
  const n = parseFloat(raw);
  if (!Number.isFinite(n)) return NaN;
  const u = m[2];
  const mul = !u ? 1 : u === 'k' || u === 'nghìn' || u === 'ngàn' ? 1e3 : 1e6;
  return Math.round(n * mul);
}

function occurrences(r: Rec, until: string): string[] {
  const out: string[] = [];
  const [sy, sm, sd] = r.start.split('-').map(Number);
  if (r.freq === 'month') {
    let y = sy;
    let m = sm;
    for (let i = 0; i < 600; i++) {
      const ds = `${y}-${p2(m)}-${p2(Math.min(r.day, dim(y, m)))}`;
      if (ds > until) break;
      if (ds >= r.start) out.push(ds);
      m++;
      if (m > 12) { m = 1; y++; }
    }
  } else if (r.freq === 'week') {
    let t = Date.parse(r.start + 'T00:00:00Z');
    let guard = 0;
    while (new Date(t).getUTCDay() !== r.day && guard++ < 8) t += 864e5;
    for (let i = 0; i < 1500; i++) {
      const ds = new Date(t).toISOString().slice(0, 10);
      if (ds > until) break;
      out.push(ds);
      t += 7 * 864e5;
    }
  } else {
    for (let y = sy; y < sy + 60; y++) {
      const ds = `${y}-${p2(sm)}-${p2(Math.min(sd, dim(y, sm)))}`;
      if (ds > until) break;
      out.push(ds);
    }
  }
  return out;
}

const catOf = (t: 'in' | 'out', k: string) => (t === 'in' ? CI : CO).find((x) => x[0] === k) || (t === 'in' ? CI : CO)[(t === 'in' ? CI : CO).length - 1];

function download(name: string, text: string, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ---------- ảnh chụp màn hình / hoá đơn: lưu trong IndexedDB trên máy ---------- */
function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined') return rej(new Error('no idb'));
    const q = indexedDB.open('bc_fin_img', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('img');
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
}
async function imgPut(id: string, b: Blob) {
  const db = await idb();
  await new Promise<void>((res, rej) => { const t = db.transaction('img', 'readwrite'); t.objectStore('img').put(b, id); t.oncomplete = () => res(); t.onerror = () => rej(t.error); });
  db.close();
}
async function imgGet(id: string): Promise<Blob | null> {
  const db = await idb();
  const r = await new Promise<Blob | null>((res, rej) => { const q = db.transaction('img').objectStore('img').get(id); q.onsuccess = () => res((q.result as Blob) || null); q.onerror = () => rej(q.error); });
  db.close();
  return r;
}
async function imgDel(ids: string[]) {
  try {
    const db = await idb();
    await new Promise<void>((res) => { const t = db.transaction('img', 'readwrite'); ids.forEach((i) => t.objectStore('img').delete(i)); t.oncomplete = () => res(); t.onerror = () => res(); });
    db.close();
  } catch { /* bỏ qua */ }
}
/** Thu nhỏ về tối đa 1280px, JPEG 0.8 để đỡ tốn dung lượng. */
function shrink(f: Blob): Promise<Blob> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(f);
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, 1280 / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(im.width * k));
      c.height = Math.max(1, Math.round(im.height * k));
      const g = c.getContext('2d');
      if (!g) { URL.revokeObjectURL(url); return rej(new Error('canvas')); }
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? res(b) : rej(new Error('blob'))), 'image/jpeg', 0.8);
    };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('img')); };
    im.src = url;
  });
}
function Thumb({ id, onOpen }: { id: string; onOpen: (u: string) => void }) {
  const [u, setU] = useState('');
  useEffect(() => {
    let url = '';
    let dead = false;
    imgGet(id).then((b) => { if (b && !dead) { url = URL.createObjectURL(b); setU(url); } }).catch(() => undefined);
    return () => { dead = true; if (url) URL.revokeObjectURL(url); };
  }, [id]);
  if (!u) return <span className="flex h-8 w-8 items-center justify-center rounded border border-line text-muted"><ImageIcon size={13} /></span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <button onClick={() => onOpen(u)} aria-label="xem ảnh" className="shrink-0"><img src={u} alt="" className="h-8 w-8 rounded border border-line object-cover" /></button>;
}

type Debt = { id: string; who: string; v: number; dir: 'owe' | 'lent'; d: string; n: string; paid?: string };
type View = 'sum' | 'tx' | 'rec' | 'bud' | 'sav' | 'debt';

export default function Finance() {
  const { tr } = useApp();
  const today = todayKey();
  const [view, setView] = useState<View>('sum');
  const [month, setMonth] = useState(today.slice(0, 7));
  const [tx, setTx] = useState<Tx[]>([]);
  const [bud, setBud] = useState<Record<string, number>>({});
  const [recs, setRecs] = useState<Rec[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [copied, setCopied] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const picRef = useRef<HTMLInputElement>(null);
  const [pic, setPic] = useState<Blob | null>(null);
  const [picUrl, setPicUrl] = useState('');
  const [big, setBig] = useState('');

  useEffect(() => {
    let t = ls.get<Tx[] | null>('bc_fin_tx', null);
    if (!t) {
      const old = ls.get<{ id: string; d: string; c: string; v: number; n: string }[]>('bc_expenses', []);
      t = old.map((e) => ({ id: e.id, d: e.d, t: 'out' as const, c: e.c, v: e.v, n: e.n }));
      if (t.length) ls.set('bc_fin_tx', t);
    }
    setTx(t);
    setBud(ls.get('bc_fin_bud', {}));
    setRecs(ls.get('bc_fin_rec', []));
    setGoals(ls.get('bc_fin_goal', []));
    setDebts(ls.get('bc_fin_debt', []));
  }, []);
  // Giao dịch từ liên kết ngân hàng / dán tin nhắn vừa được nhập vào sổ: tải lại danh sách
  useEffect(() => {
    const f = () => setTx(ls.get<Tx[]>('bc_fin_tx', []));
    window.addEventListener('bc:fin-sync', f);
    return () => window.removeEventListener('bc:fin-sync', f);
  }, []);
  const saveTx = (l: Tx[]) => { setTx(l); ls.set('bc_fin_tx', l.slice(-5000)); };
  const saveBud = (b: Record<string, number>) => { setBud(b); ls.set('bc_fin_bud', b); };
  const saveRecs = (l: Rec[]) => { setRecs(l); ls.set('bc_fin_rec', l); };
  const saveGoals = (l: Goal[]) => { setGoals(l); ls.set('bc_fin_goal', l); };
  const saveDebts = (l: Debt[]) => { setDebts(l); ls.set('bc_fin_debt', l); };

  /* --- số liệu tháng --- */
  const mine = useMemo(() => tx.filter((e) => e.d.startsWith(month)), [tx, month]);
  const inc = mine.filter((e) => e.t === 'in').reduce((a, e) => a + e.v, 0);
  const out = mine.filter((e) => e.t === 'out').reduce((a, e) => a + e.v, 0);
  const bal = inc - out;
  const byCat = CO.map(([k, vi, en, col]) => ({ k, name: tr(vi, en), col, sum: mine.filter((e) => e.t === 'out' && e.c === k).reduce((a, e) => a + e.v, 0) }));
  const totalBud = Object.values(bud).reduce((a, b) => a + (b || 0), 0);
  const saved = goals.reduce((a, g) => a + g.dep.reduce((x, d) => x + d.v, 0), 0);

  /* --- chi định kỳ đến hạn --- */
  const due = useMemo(() => {
    const L: { r: Rec; d: string }[] = [];
    recs.forEach((r) => {
      occurrences(r, today).filter((d) => !r.done.includes(d)).slice(-24).forEach((d) => L.push({ r, d }));
    });
    return L.sort((a, b) => (a.d < b.d ? -1 : 1));
  }, [recs, today]);
  const upcoming = useMemo(() => {
    const L: { r: Rec; d: string }[] = [];
    recs.forEach((r) => {
      const n = occurrences(r, addDays(today, 400)).find((d) => d > today);
      if (n) L.push({ r, d: n });
    });
    return L.sort((a, b) => (a.d < b.d ? -1 : 1));
  }, [recs, today]);

  const postRec = (r: Rec, d: string, post: boolean) => {
    if (post) saveTx([...tx, { id: uid(), d, t: r.t, c: r.c, v: r.v, n: r.n, r: `${r.id}@${d}` }]);
    saveRecs(recs.map((x) => (x.id === r.id ? { ...x, done: [...x.done, d] } : x)));
  };

  /* --- biểu mẫu giao dịch --- */
  const [fT, setFT] = useState<'in' | 'out'>('out');
  const [fV, setFV] = useState('');
  const [fC, setFC] = useState('an');
  const [fD, setFD] = useState(today);
  const [fN, setFN] = useState('');
  const [err, setErr] = useState('');
  const pickPic = async (f?: File | Blob | null) => {
    if (!f || !f.type.startsWith('image/')) return;
    try {
      const b = await shrink(f);
      setPic(b);
      setPicUrl((o) => { if (o) URL.revokeObjectURL(o); return URL.createObjectURL(b); });
      setErr('');
    } catch {
      setErr(tr('Không đọc được ảnh này.', 'Could not read this image.'));
    }
  };
  const clearPic = () => { setPic(null); setPicUrl((o) => { if (o) URL.revokeObjectURL(o); return ''; }); };
  const [editId, setEditId] = useState('');
  const [q, setQ] = useState('');
  const [fq, setFq] = useState('all');
  const startEdit = (e: Tx) => {
    setEditId(e.id); setFT(e.t); setFV(String(e.v)); setFC(e.c); setFD(e.d); setFN(e.n); clearPic(); setErr('');
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };
  const cancelEdit = () => { setEditId(''); setFV(''); setFN(''); setFD(today); clearPic(); setErr(''); };
  const addTx = async () => {
    const v = parseMoney(fV);
    if (!(v > 0)) { setErr(tr('Nhập số tiền, ví dụ 50k, 1,5tr hoặc 120000.', 'Enter an amount, e.g. 50k, 1.5m or 120000.')); return; }
    setErr('');
    const old = editId ? tx.find((x) => x.id === editId) : undefined;
    const id = old ? old.id : uid();
    let p: 1 | undefined = old?.p;
    if (pic) {
      try { await imgPut(id, pic); p = 1; } catch { setErr(tr('Không lưu được ảnh (trình duyệt chặn lưu trữ). Khoản chi vẫn được ghi.', 'Could not save the image. The entry was still saved.')); }
    }
    const next: Tx = { id, d: fD || today, t: fT, c: fC, v, n: fN.trim().slice(0, 60), ...(old?.r ? { r: old.r } : {}), ...(p ? { p } : {}) };
    saveTx(old ? tx.map((x) => (x.id === id ? next : x)) : [...tx, next]);
    setEditId('');
    setFV('');
    setFN('');
    clearPic();
  };
  const delTx = (e: Tx) => { if (e.p) imgDel([e.id]); if (editId === e.id) cancelEdit(); saveTx(tx.filter((x) => x.id !== e.id)); };

  const quick = useMemo(() => {
    const m = new Map<string, { t: 'in' | 'out'; c: string; n: string; v: number; k: number }>();
    tx.slice(-300).forEach((e) => {
      if (!e.n) return;
      const k = `${e.t}|${e.c}|${e.n}|${e.v}`;
      const o = m.get(k);
      if (o) o.k++; else m.set(k, { t: e.t, c: e.c, n: e.n, v: e.v, k: 1 });
    });
    return Array.from(m.values()).filter((x) => x.k >= 2).sort((a, b) => b.k - a.k).slice(0, 6);
  }, [tx]);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return mine.filter((e) => (fq === 'all' || (fq === 'in' ? e.t === 'in' : e.t === 'out' && e.c === fq)) && (!t || e.n.toLowerCase().includes(t) || catOf(e.t, e.c)[1].toLowerCase().includes(t)));
  }, [mine, q, fq]);
  const shownSum = shown.reduce((a, e) => a + (e.t === 'in' ? e.v : -e.v), 0);

  /* --- sổ nợ --- */
  const [bW, setBW] = useState('');
  const [bV, setBV] = useState('');
  const [bDir, setBDir] = useState<'owe' | 'lent'>('lent');
  const [bN, setBN] = useState('');
  const addDebt = () => {
    const v = parseMoney(bV);
    if (!bW.trim() || !(v > 0)) { setErr(tr('Nhập tên người và số tiền.', 'Enter a name and an amount.')); return; }
    setErr('');
    saveDebts([...debts, { id: uid(), who: bW.trim().slice(0, 30), v, dir: bDir, d: today, n: bN.trim().slice(0, 60) }]);
    setBW(''); setBV(''); setBN('');
  };
  const openDebts = debts.filter((x) => !x.paid);
  const lentSum = openDebts.filter((x) => x.dir === 'lent').reduce((a, x) => a + x.v, 0);
  const oweSum = openDebts.filter((x) => x.dir === 'owe').reduce((a, x) => a + x.v, 0);

  /* --- biểu mẫu định kỳ --- */
  const [rN, setRN] = useState('');
  const [rV, setRV] = useState('');
  const [rT, setRT] = useState<'in' | 'out'>('out');
  const [rC, setRC] = useState('nha');
  const [rF, setRF] = useState<'month' | 'week' | 'year'>('month');
  const [rDay, setRDay] = useState('1');
  const [rS, setRS] = useState(today);
  const addRec = () => {
    const v = parseMoney(rV);
    if (!rN.trim() || !(v > 0)) return;
    const day = rF === 'month' ? Math.min(31, Math.max(1, parseInt(rDay, 10) || 1)) : rF === 'week' ? Math.min(6, Math.max(0, parseInt(rDay, 10) || 0)) : 0;
    saveRecs([...recs, { id: uid(), n: rN.trim().slice(0, 40), v, t: rT, c: rC, freq: rF, day, start: rS || today, done: [] }]);
    setRN('');
    setRV('');
  };

  /* --- mục tiêu tiết kiệm --- */
  const [gN, setGN] = useState('');
  const [gT, setGT] = useState('');
  const [gD, setGD] = useState('');
  const [dep, setDep] = useState<Record<string, string>>({});
  const addGoal = () => {
    const t = parseMoney(gT);
    if (!gN.trim() || !(t > 0)) return;
    saveGoals([...goals, { id: uid(), n: gN.trim().slice(0, 40), target: t, due: gD, dep: [] }]);
    setGN('');
    setGT('');
    setGD('');
  };
  const deposit = (g: Goal, sign: 1 | -1) => {
    const v = parseMoney(dep[g.id] || '');
    if (!(v > 0)) return;
    const have = g.dep.reduce((a, d) => a + d.v, 0);
    if (sign < 0 && v > have) return;
    saveGoals(goals.map((x) => (x.id === g.id ? { ...x, dep: [...x.dep, { d: today, v: sign * v }].slice(-300) } : x)));
    setDep({ ...dep, [g.id]: '' });
  };
  const [income, setIncome] = useState('');

  /* --- xuất / sao lưu --- */
  const csv = () => {
    const rows = ['Ngày,Loại,Danh mục,Số tiền,Ghi chú', ...[...tx].sort((a, b) => (a.d < b.d ? -1 : 1)).map((e) => `${e.d},${e.t === 'in' ? 'Thu' : 'Chi'},"${catOf(e.t, e.c)[1]}",${e.v},"${e.n.replace(/"/g, '""')}"`)];
    download(`baochat-chi-tieu-${today}.csv`, '﻿' + rows.join('\n'), 'text/csv;charset=utf-8');
  };
  const backup = () => download(`baochat-tai-chinh-${today}.json`, JSON.stringify({ v: 2, tx, bud, recs, goals, debts }), 'application/json');
  const restore = async (f?: File) => {
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (!j || !Array.isArray(j.tx)) throw new Error('bad');
      saveTx(j.tx);
      saveBud(j.bud || {});
      saveRecs(Array.isArray(j.recs) ? j.recs : []);
      saveGoals(Array.isArray(j.goals) ? j.goals : []);
      saveDebts(Array.isArray(j.debts) ? j.debts : []);
    } catch {
      setErr(tr('Tệp sao lưu không hợp lệ.', 'Invalid backup file.'));
    }
  };
  const summary = () => {
    const top = byCat.filter((x) => x.sum > 0).sort((a, b) => b.sum - a.sum).slice(0, 5).map((x) => `${x.name}: ${fmt(x.sum)}`).join('; ');
    const t = `Tháng ${month}: thu ${fmt(inc)}, chi ${fmt(out)}, còn lại ${fmt(bal)}. Chi nhiều nhất: ${top || 'chưa có'}. Đã để dành ${fmt(saved)} cho các mục tiêu.${lentSum || oweSum ? ` Sổ nợ: người khác nợ mình ${fmt(lentSum)}, mình nợ ${fmt(oweSum)}.` : ''} Hãy cho mình vài gợi ý để chi tiêu hợp lý hơn.`;
    navigator.clipboard?.writeText(t).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }).catch(() => undefined);
  };

  const VIEWS: [View, string, string][] = [['sum', 'Tổng quan', 'Overview'], ['tx', 'Thu chi', 'Transactions'], ['rec', 'Định kỳ', 'Recurring'], ['bud', 'Ngân sách', 'Budget'], ['sav', 'Tiết kiệm', 'Savings'], ['debt', 'Sổ nợ', 'Debts']];
  const MonthNav = (
    <div className="flex items-center gap-2">
      <button className="icon-btn" aria-label="prev" onClick={() => setMonth(addMonths(month, -1))}><ArrowLeft size={15} /></button>
      <span className="min-w-[5.5rem] text-center font-mono text-sm">{month}</span>
      <button className="icon-btn" aria-label="next" onClick={() => setMonth(addMonths(month, 1))}><ArrowRight size={15} /></button>
    </div>
  );
  const months6 = [5, 4, 3, 2, 1, 0].map((i) => addMonths(month, -i));
  const series = months6.map((m) => ({ m, i: tx.filter((e) => e.t === 'in' && e.d.startsWith(m)).reduce((a, e) => a + e.v, 0), o: tx.filter((e) => e.t === 'out' && e.d.startsWith(m)).reduce((a, e) => a + e.v, 0) }));
  const maxS = Math.max(1, ...series.map((s) => Math.max(s.i, s.o)));

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {VIEWS.map(([k, vi, en]) => (
          <button key={k} onClick={() => setView(k)} className={`chip !px-3 !py-1.5 text-sm ${view === k ? '!border-primary !bg-primary !text-on-primary' : ''}`}>
            {tr(vi, en)}
            {k === 'rec' && due.length > 0 && <span className="ml-1.5 rounded-full bg-danger px-1.5 text-[10px] text-white">{due.length}</span>}
          </button>
        ))}
        <span className="ml-auto">{view !== 'rec' && view !== 'sav' && view !== 'debt' && MonthNav}</span>
      </div>

      {err && <p className="mb-3 text-sm text-danger">{err}</p>}

      {due.length > 0 && view !== 'rec' && (
        <button className="mb-4 w-full rounded-xl border border-primary/50 bg-primary/10 px-4 py-3 text-left text-sm" onClick={() => setView('rec')}>
          {tr(`Có ${due.length} khoản định kỳ đến hạn, chờ bạn ghi nhận.`, `${due.length} recurring item(s) are due.`)}
        </button>
      )}

      {view === 'sum' && (
        <>
          <Section title={tr('Tháng này', 'This month')} hint={tr('Số liệu lưu ngay trên máy này, không gửi lên máy chủ.', 'Stored on this device only.')}>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-line p-3"><p className="text-xs text-muted">{tr('Thu', 'Income')}</p><p className="font-display text-2xl" style={{ color: '#3E8E5A' }}>{fmt(inc)}</p></div>
              <div className="rounded-xl border border-line p-3"><p className="text-xs text-muted">{tr('Chi', 'Spent')}</p><p className="font-display text-2xl" style={{ color: '#C2562E' }}>{fmt(out)}</p></div>
              <div className="rounded-xl border border-line p-3"><p className="text-xs text-muted">{tr('Còn lại', 'Balance')}</p><p className="font-display text-2xl">{fmt(bal)}</p></div>
            </div>
            {inc > 0 && <p className="mt-3 text-sm text-muted">{tr('Tỉ lệ để dành tháng này', 'Savings rate this month')}: <b className="text-ink">{Math.round((bal / inc) * 100)}%</b></p>}
            {totalBud > 0 && (
              <div className="mt-3">
                <div className="flex justify-between text-xs text-muted"><span>{tr('Ngân sách chi', 'Budget used')}</span><span>{fmt(out)} / {fmt(totalBud)}</span></div>
                <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full" style={{ width: `${Math.min(100, (out / totalBud) * 100)}%`, background: out > totalBud ? '#C0392B' : out > totalBud * 0.8 ? '#E0A030' : '#3E8E5A' }} /></div>
              </div>
            )}
          </Section>

          <Section title={tr('Chi theo danh mục', 'Spending by category')}>
            {out > 0 ? (
              <>
                <div className="flex h-3 overflow-hidden rounded-full bg-line">{byCat.filter((x) => x.sum > 0).map((x) => <div key={x.k} style={{ width: `${(x.sum / out) * 100}%`, background: x.col }} title={x.name} />)}</div>
                <ul className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
                  {byCat.filter((x) => x.sum > 0).sort((a, b) => b.sum - a.sum).map((x) => (
                    <li key={x.k} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: x.col }} />{x.name}<span className="ml-auto font-mono text-xs text-muted">{fmt(x.sum)} · {Math.round((x.sum / out) * 100)}%</span></li>
                  ))}
                </ul>
              </>
            ) : <p className="text-sm text-muted">{tr('Chưa có khoản chi nào trong tháng này.', 'No spending this month yet.')}</p>}
          </Section>

          <Section title={tr('6 tháng gần đây', 'Last 6 months')}>
            <div className="flex h-36 items-end gap-3">
              {series.map((s) => (
                <div key={s.m} className="flex flex-1 flex-col items-center gap-1">
                  <div className="flex h-28 w-full items-end justify-center gap-1">
                    <div className="w-1/3 rounded-t" style={{ height: `${(s.i / maxS) * 100}%`, background: '#3E8E5A', minHeight: s.i ? 2 : 0 }} title={`${tr('Thu', 'Income')} ${fmt(s.i)}`} />
                    <div className="w-1/3 rounded-t" style={{ height: `${(s.o / maxS) * 100}%`, background: '#C2562E', minHeight: s.o ? 2 : 0 }} title={`${tr('Chi', 'Spent')} ${fmt(s.o)}`} />
                  </div>
                  <span className="font-mono text-[10px] text-muted">{s.m.slice(5)}/{s.m.slice(2, 4)}</span>
                </div>
              ))}
            </div>
            <p className="mt-2 flex gap-4 text-xs text-muted"><span><i className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: '#3E8E5A' }} />{tr('Thu', 'Income')}</span><span><i className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: '#C2562E' }} />{tr('Chi', 'Spent')}</span></p>
          </Section>

          <Section title={tr('Sắp đến hạn', 'Coming up')} hint={tr('Các khoản định kỳ sắp tới.', 'Your next recurring items.')}>
            {upcoming.length ? (
              <ul className="space-y-1 text-sm">{upcoming.slice(0, 5).map((u) => (
                <li key={u.r.id + u.d} className="flex items-center gap-2 rounded-lg border border-line px-3 py-1.5"><span className="font-mono text-[11px] text-muted">{slash(u.d)}</span><span className="min-w-0 flex-1 truncate">{u.r.n}</span><span className="font-mono">{u.r.t === 'in' ? '+' : '-'}{fmt(u.r.v)}</span></li>
              ))}</ul>
            ) : <p className="text-sm text-muted">{tr('Chưa có khoản định kỳ nào.', 'No recurring items yet.')}</p>}
          </Section>

          <Section title={tr('Công cụ', 'Tools')}>
            <div className="flex flex-wrap gap-2">
              <button className="btn" onClick={summary}>{copied ? <Check size={14} /> : <Copy size={14} />} {tr('Chép tóm tắt để hỏi AI', 'Copy summary for AI')}</button>
              <button className="btn" onClick={csv}><Download size={14} /> {tr('Xuất CSV', 'Export CSV')}</button>
              <button className="btn" onClick={backup}><Download size={14} /> {tr('Sao lưu', 'Backup')}</button>
              <button className="btn" onClick={() => file.current?.click()}><Upload size={14} /> {tr('Khôi phục', 'Restore')}</button>
              <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { restore(e.target.files?.[0]); e.target.value = ''; }} />
            </div>
            <p className="mt-2 text-xs text-muted">{tr('Sao lưu chỉ gồm số liệu, không gồm ảnh đính kèm. ', 'Backups hold data only, not attached images. ')}{tr('Dán đoạn tóm tắt vào một cuộc trò chuyện để nhờ AI góp ý. Số liệu chỉ rời máy khi bạn tự dán. Tệp sao lưu không chứa ảnh đính kèm.', 'Paste the summary into a chat to ask for advice. Data leaves this device only when you paste it. Backups do not include attached images.')}</p>
          </Section>
        </>
      )}

      {view === 'tx' && (
        <>
          <Section title={tr('Ghi một khoản', 'Add a transaction')} hint={tr('Gõ số tiền kiểu 50k, 1,5tr hoặc 120000.', 'Type amounts like 50k, 1.5m or 120000.')}>
            <div className="mb-2 flex gap-2">
              {(['out', 'in'] as const).map((t) => (
                <button key={t} onClick={() => { setFT(t); setFC(t === 'out' ? 'an' : 'luong'); }} className={`chip !px-3 !py-1.5 text-sm ${fT === t ? '!border-primary !bg-primary !text-on-primary' : ''}`}>{t === 'out' ? tr('Chi', 'Spend') : tr('Thu', 'Income')}</button>
              ))}
            </div>
            <div className="grid gap-2 sm:grid-cols-[8rem_10rem_9rem_1fr_auto]">
              <input className="input" value={fV} onChange={(e) => setFV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addTx()} placeholder={tr('Số tiền', 'Amount')} />
              <select className="input" value={fC} onChange={(e) => setFC(e.target.value)}>{(fT === 'out' ? CO : CI).map(([k, vi, en]) => <option key={k} value={k}>{tr(vi, en)}</option>)}</select>
              <input className="input" type="date" value={fD} onChange={(e) => setFD(e.target.value)} />
              <input className="input" value={fN} onChange={(e) => setFN(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addTx()} placeholder={tr('Ghi chú (tuỳ chọn)', 'Note (optional)')} />
              <button className="btn-primary" onClick={addTx}>{editId ? tr('Lưu', 'Save') : tr('Thêm', 'Add')}</button>
            </div>
            {editId && <p className="mt-2 text-xs text-muted">{tr('Đang sửa một khoản. ', 'Editing an entry. ')}<button className="underline" onClick={cancelEdit}>{tr('Huỷ sửa', 'Cancel')}</button></p>}
            {!editId && quick.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-muted">{tr('Hay dùng:', 'Frequent:')}</span>
                {quick.map((x) => <button key={`${x.t}${x.c}${x.n}${x.v}`} className="chip !px-2.5 !py-1 text-xs" onClick={() => { setFT(x.t); setFC(x.c); setFN(x.n); setFV(String(x.v)); }}>{x.n} · {fmt(x.v)}</button>)}
              </div>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-2" onPaste={(e) => { const it = Array.from(e.clipboardData?.files || []).find((f) => f.type.startsWith('image/')); if (it) { e.preventDefault(); pickPic(it); } }} tabIndex={0}>
              <button className="btn !px-3 !py-1.5 text-sm" onClick={() => picRef.current?.click()}><ImageIcon size={14} /> {tr('Đính kèm ảnh chụp màn hình', 'Attach screenshot')}</button>
              <input ref={picRef} type="file" accept="image/*" className="hidden" onChange={(e) => { pickPic(e.target.files?.[0]); e.target.value = ''; }} />
              {picUrl ? (
                <span className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={picUrl} alt="" className="h-10 w-10 rounded border border-line object-cover" />
                  <button className="icon-btn !h-6 !w-6" aria-label="remove" onClick={clearPic}><X size={12} /></button>
                </span>
              ) : <span className="text-xs text-muted">{tr('Chọn ảnh, hoặc bấm vào đây rồi dán ảnh (Ctrl+V). Ảnh được thu nhỏ và chỉ lưu trên máy này.', 'Pick an image or click here and paste (Ctrl+V). Stored on this device only.')}</span>}
            </div>
          </Section>
          <Section title={`${tr('Giao dịch tháng', 'Transactions')} ${month}`}>
            <div className="mb-3 flex flex-wrap gap-2">
              <input className="input !h-9 min-w-[10rem] flex-1" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Tìm theo ghi chú hoặc danh mục', 'Search note or category')} />
              <select className="input !h-9 !w-44" value={fq} onChange={(e) => setFq(e.target.value)}>
                <option value="all">{tr('Tất cả', 'All')}</option>
                <option value="in">{tr('Chỉ khoản thu', 'Income only')}</option>
                {CO.map(([k, vi, en]) => <option key={k} value={k}>{tr(vi, en)}</option>)}
              </select>
            </div>
            {mine.length > 0 && (q || fq !== 'all') && <p className="mb-2 text-xs text-muted">{shown.length} {tr('khoản, cộng lại', 'items, net')} <b className="text-ink">{shownSum < 0 ? '-' : '+'}{fmt(Math.abs(shownSum))}</b></p>}
            {shown.length ? (
              <ul className="max-h-[28rem] space-y-1 overflow-auto text-sm">
                {[...shown].sort((a, b) => (a.d < b.d ? 1 : -1)).map((e) => (
                  <li key={e.id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-1.5">
                    <span className="font-mono text-[11px] text-muted">{slash(e.d)}</span>
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: catOf(e.t, e.c)[3] }} />
                    {e.p && <Thumb id={e.id} onOpen={setBig} />}
                    <span className="min-w-0 flex-1 truncate">{tr(catOf(e.t, e.c)[1], catOf(e.t, e.c)[2])}{e.n ? ` · ${e.n}` : ''}{e.r ? ' ↻' : ''}</span>
                    <span className="font-mono" style={{ color: e.t === 'in' ? '#3E8E5A' : undefined }}>{e.t === 'in' ? '+' : '-'}{fmt(e.v)}</span>
                    <button className="icon-btn !h-6 !w-6" aria-label="edit" onClick={() => startEdit(e)}><Pencil size={12} /></button>
                    <button className="icon-btn !h-6 !w-6 hover:!text-danger" aria-label="delete" onClick={() => delTx(e)}><Trash2 size={12} /></button>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">{mine.length ? tr('Không có khoản nào khớp.', 'Nothing matches.') : tr('Tháng này chưa có giao dịch.', 'No transactions this month.')}</p>}
          </Section>
        </>
      )}

      {view === 'debt' && (
        <>
          <Section title={tr('Sổ nợ', 'Debts')} hint={tr('Ghi ai đang nợ bạn và bạn đang nợ ai. Khi trả xong bấm Đã trả. Sổ này tách riêng, không tính vào thu chi.', 'Track who owes you and whom you owe. Kept separate from income and spending.')}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-line p-3"><p className="text-xs text-muted">{tr('Người khác nợ bạn', 'Owed to you')}</p><p className="font-display text-2xl" style={{ color: '#3E8E5A' }}>{fmt(lentSum)}</p></div>
              <div className="rounded-xl border border-line p-3"><p className="text-xs text-muted">{tr('Bạn đang nợ', 'You owe')}</p><p className="font-display text-2xl" style={{ color: '#C2562E' }}>{fmt(oweSum)}</p></div>
            </div>
            <div className="mt-4 flex gap-2">
              {(['lent', 'owe'] as const).map((k) => <button key={k} onClick={() => setBDir(k)} className={`chip !px-3 !py-1.5 text-sm ${bDir === k ? '!border-primary !bg-primary !text-on-primary' : ''}`}>{k === 'lent' ? tr('Cho vay', 'I lent') : tr('Đi vay', 'I borrowed')}</button>)}
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-[10rem_8rem_1fr_auto]">
              <input className="input" value={bW} onChange={(e) => setBW(e.target.value)} placeholder={tr('Tên người', 'Person')} />
              <input className="input" value={bV} onChange={(e) => setBV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addDebt()} placeholder={tr('Số tiền', 'Amount')} />
              <input className="input" value={bN} onChange={(e) => setBN(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addDebt()} placeholder={tr('Ghi chú (tuỳ chọn)', 'Note (optional)')} />
              <button className="btn-primary" onClick={addDebt}>{tr('Thêm', 'Add')}</button>
            </div>
          </Section>
          <Section title={tr('Đang còn nợ', 'Open')}>
            {openDebts.length ? (
              <ul className="space-y-1.5 text-sm">
                {openDebts.map((x) => (
                  <li key={x.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-line px-3 py-2">
                    <span className="font-mono text-[11px] text-muted">{slash(x.d)}</span>
                    <span className="min-w-0 flex-1 truncate">{x.dir === 'lent' ? tr(`${x.who} nợ bạn`, `${x.who} owes you`) : tr(`Bạn nợ ${x.who}`, `You owe ${x.who}`)}{x.n ? ` · ${x.n}` : ''}</span>
                    <span className="font-mono" style={{ color: x.dir === 'lent' ? '#3E8E5A' : '#C2562E' }}>{fmt(x.v)}</span>
                    <button className="btn !px-3 !py-1 text-xs" onClick={() => saveDebts(debts.map((y) => (y.id === x.id ? { ...y, paid: today } : y)))}>{tr('Đã trả', 'Settled')}</button>
                    <button className="icon-btn !h-6 !w-6 hover:!text-danger" aria-label="delete" onClick={() => saveDebts(debts.filter((y) => y.id !== x.id))}><Trash2 size={12} /></button>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">{tr('Không còn khoản nợ nào.', 'Nothing outstanding.')}</p>}
          </Section>
          {debts.some((x) => x.paid) && (
            <Section title={tr('Đã trả xong', 'Settled')}>
              <ul className="space-y-1 text-sm text-muted">
                {debts.filter((x) => x.paid).slice(-10).reverse().map((x) => (
                  <li key={x.id} className="flex items-center gap-2"><span className="font-mono text-[11px]">{slash(x.paid as string)}</span><span className="min-w-0 flex-1 truncate">{x.who}{x.n ? ` · ${x.n}` : ''}</span><span className="font-mono">{fmt(x.v)}</span><button className="icon-btn !h-6 !w-6 hover:!text-danger" aria-label="delete" onClick={() => saveDebts(debts.filter((y) => y.id !== x.id))}><Trash2 size={12} /></button></li>
                ))}
              </ul>
            </Section>
          )}
        </>
      )}

      {view === 'rec' && (
        <>
          {due.length > 0 && (
            <Section title={tr('Đến hạn, chờ bạn ghi nhận', 'Due now')} hint={tr('Baochat không tự ghi tiền. Bạn bấm Ghi nhận khi khoản này thật sự đã xảy ra.', 'Nothing is posted automatically. Confirm each one.')}>
              <ul className="space-y-1.5 text-sm">
                {due.map((u) => (
                  <li key={u.r.id + u.d} className="flex flex-wrap items-center gap-2 rounded-lg border border-line px-3 py-2">
                    <span className="font-mono text-[11px] text-muted">{u.d.slice(8, 10)}/{u.d.slice(5, 7)}/{u.d.slice(2, 4)}</span>
                    <span className="min-w-0 flex-1 truncate">{u.r.n}</span>
                    <span className="font-mono">{u.r.t === 'in' ? '+' : '-'}{fmt(u.r.v)}</span>
                    <button className="btn-primary !px-3 !py-1 text-xs" onClick={() => postRec(u.r, u.d, true)}>{tr('Ghi nhận', 'Post')}</button>
                    <button className="btn !px-3 !py-1 text-xs" onClick={() => postRec(u.r, u.d, false)}>{tr('Bỏ qua', 'Skip')}</button>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          <Section title={tr('Thêm khoản định kỳ', 'Add a recurring item')} hint={tr('Tiền nhà, internet, học phí, tiền tiêu vặt hằng tuần, đăng ký hằng năm…', 'Rent, internet, tuition, weekly allowance, yearly subscriptions…')}>
            <div className="grid gap-2 sm:grid-cols-4">
              <input className="input sm:col-span-2" value={rN} onChange={(e) => setRN(e.target.value)} placeholder={tr('Tên khoản (vd: Tiền mạng)', 'Name')} />
              <input className="input" value={rV} onChange={(e) => setRV(e.target.value)} placeholder={tr('Số tiền', 'Amount')} />
              <select className="input" value={rT} onChange={(e) => { const t = e.target.value as 'in' | 'out'; setRT(t); setRC(t === 'out' ? 'nha' : 'luong'); }}><option value="out">{tr('Chi', 'Spend')}</option><option value="in">{tr('Thu', 'Income')}</option></select>
              <select className="input" value={rC} onChange={(e) => setRC(e.target.value)}>{(rT === 'out' ? CO : CI).map(([k, vi, en]) => <option key={k} value={k}>{tr(vi, en)}</option>)}</select>
              <select className="input" value={rF} onChange={(e) => { const f = e.target.value as 'month' | 'week' | 'year'; setRF(f); setRDay(f === 'month' ? '1' : '1'); }}><option value="month">{tr('Hằng tháng', 'Monthly')}</option><option value="week">{tr('Hằng tuần', 'Weekly')}</option><option value="year">{tr('Hằng năm', 'Yearly')}</option></select>
              {rF === 'month' && <input className="input" type="number" min={1} max={31} value={rDay} onChange={(e) => setRDay(e.target.value)} aria-label="day" placeholder={tr('Ngày trong tháng', 'Day of month')} />}
              {rF === 'week' && <select className="input" value={rDay} onChange={(e) => setRDay(e.target.value)}>{WD.map((w, i) => <option key={i} value={i}>{w}</option>)}</select>}
              <input className="input" type="date" value={rS} onChange={(e) => setRS(e.target.value)} aria-label="start" />
              <button className="btn-primary sm:col-span-4" onClick={addRec}>{tr('Thêm khoản định kỳ', 'Add')}</button>
            </div>
            <p className="mt-2 text-xs text-muted">{tr('Ngày bắt đầu là mốc đầu tiên tính. Hằng năm lặp lại đúng ngày tháng của ngày bắt đầu. Tháng ngắn hơn thì lấy ngày cuối tháng.', 'Start date is the first occurrence. Yearly repeats on the start date. Short months use the last day.')}</p>
          </Section>
          <Section title={tr('Danh sách khoản định kỳ', 'Recurring items')}>
            {recs.length ? (
              <ul className="space-y-1.5 text-sm">
                {recs.map((r) => {
                  const nx = upcoming.find((u) => u.r.id === r.id);
                  return (
                    <li key={r.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-line px-3 py-2">
                      <span className="min-w-0 flex-1 truncate">{r.n}<span className="ml-2 text-xs text-muted">{r.freq === 'month' ? tr(`ngày ${r.day} hằng tháng`, `monthly, day ${r.day}`) : r.freq === 'week' ? tr(`${WD[r.day]} hằng tuần`, `weekly, ${WD[r.day]}`) : tr('hằng năm', 'yearly')}</span></span>
                      <span className="font-mono">{r.t === 'in' ? '+' : '-'}{fmt(r.v)}</span>
                      <span className="text-xs text-muted">{nx ? `${tr('kỳ tới', 'next')} ${slash(nx.d)}` : ''}</span>
                      <button className="icon-btn !h-6 !w-6 hover:!text-danger" aria-label="delete" onClick={() => saveRecs(recs.filter((x) => x.id !== r.id))}><Trash2 size={12} /></button>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="text-sm text-muted">{tr('Chưa có khoản nào.', 'Nothing yet.')}</p>}
          </Section>
        </>
      )}

      {view === 'bud' && (
        <>
          <Section title={`${tr('Ngân sách tháng', 'Monthly budget')} ${month}`} hint={tr('Đặt hạn mức cho từng danh mục. Thanh chuyển vàng khi dùng quá 80%, đỏ khi vượt.', 'Set a limit per category. Amber at 80%, red when exceeded.')}>
            <div className="space-y-3">
              {byCat.map((x) => {
                const b = bud[x.k] || 0;
                const pct = b > 0 ? (x.sum / b) * 100 : 0;
                return (
                  <div key={x.k}>
                    <div className="flex items-center gap-2 text-sm">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: x.col }} />
                      <span className="flex-1">{x.name}</span>
                      <span className="font-mono text-xs text-muted">{fmt(x.sum)} /</span>
                      <input className="input !h-8 !w-28 !py-0 text-right" defaultValue={b ? String(b) : ''} placeholder="0" onBlur={(e) => { const v = e.target.value.trim() === '' ? 0 : parseMoney(e.target.value); if (Number.isFinite(v)) saveBud({ ...bud, [x.k]: v }); }} key={x.k + b} />
                    </div>
                    {b > 0 && (
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: pct > 100 ? '#C0392B' : pct > 80 ? '#E0A030' : x.col }} /></div>
                    )}
                    {b > 0 && pct > 100 && <p className="mt-0.5 text-xs text-danger">{tr(`Vượt ${fmt(x.sum - b)}`, `Over by ${fmt(x.sum - b)}`)}</p>}
                  </div>
                );
              })}
            </div>
            <p className="mt-4 text-sm text-muted">{tr('Tổng ngân sách', 'Total budget')}: <b className="text-ink">{fmt(totalBud)}</b></p>
          </Section>
        </>
      )}

      {view === 'sav' && (
        <>
          <Section title={tr('Mục tiêu tiết kiệm', 'Savings goals')} hint={tr('Mỗi mục tiêu có số đã để dành, thanh tiến độ và số tiền cần góp mỗi tháng nếu bạn đặt hạn.', 'Track progress and the monthly amount needed if you set a deadline.')}>
            <div className="grid gap-2 sm:grid-cols-[1fr_9rem_10rem_auto]">
              <input className="input" value={gN} onChange={(e) => setGN(e.target.value)} placeholder={tr('Tên mục tiêu (vd: Mua máy tính)', 'Goal name')} />
              <input className="input" value={gT} onChange={(e) => setGT(e.target.value)} placeholder={tr('Cần bao nhiêu', 'Target')} />
              <input className="input" type="date" value={gD} onChange={(e) => setGD(e.target.value)} aria-label="deadline" />
              <button className="btn-primary" onClick={addGoal}>{tr('Tạo', 'Create')}</button>
            </div>
            <p className="mt-3 text-sm text-muted">{tr('Tổng đã để dành', 'Total saved')}: <b className="text-ink">{fmt(saved)}</b></p>
          </Section>
          {goals.map((g) => {
            const have = g.dep.reduce((a, d) => a + d.v, 0);
            const pct = Math.min(100, (have / g.target) * 100);
            const left = Math.max(0, g.target - have);
            let need = '';
            if (g.due && left > 0) {
              const ms = Math.max(1, Math.ceil((Date.parse(g.due + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / (30.4375 * 864e5)));
              need = Date.parse(g.due) < Date.parse(today) ? tr('Đã quá hạn.', 'Past the deadline.') : tr(`Cần góp khoảng ${fmt(Math.ceil(left / ms))} mỗi tháng trong ${ms} tháng.`, `About ${fmt(Math.ceil(left / ms))}/month for ${ms} month(s).`);
            }
            return (
              <section key={g.id} className="card mb-4 p-5">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1"><h3 className="font-semibold">{g.n}</h3><p className="text-xs text-muted">{fmt(have)} / {fmt(g.target)}{g.due ? ` · ${tr('hạn', 'by')} ${g.due}` : ''}</p></div>
                  <span className="font-display text-2xl">{Math.round(pct)}%</span>
                  <button className="icon-btn !h-7 !w-7 hover:!text-danger" aria-label="delete" onClick={() => saveGoals(goals.filter((x) => x.id !== g.id))}><Trash2 size={13} /></button>
                </div>
                <div className="mt-3 h-3 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: pct >= 100 ? '#3E8E5A' : 'rgb(var(--primary))' }} /></div>
                {pct >= 100 ? <p className="mt-2 text-sm" style={{ color: '#3E8E5A' }}>{tr('Đã đủ mục tiêu. Chúc mừng bạn!', 'Goal reached. Congratulations!')}</p> : need && <p className="mt-2 text-sm text-muted">{need}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <input className="input !w-36" value={dep[g.id] || ''} onChange={(e) => setDep({ ...dep, [g.id]: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && deposit(g, 1)} placeholder={tr('Số tiền', 'Amount')} />
                  <button className="btn-primary" onClick={() => deposit(g, 1)}>{tr('Gửi vào', 'Add')}</button>
                  <button className="btn" onClick={() => deposit(g, -1)}>{tr('Rút ra', 'Withdraw')}</button>
                </div>
              </section>
            );
          })}
          <Section title={tr('Gợi ý chia thu nhập 50/30/20', 'The 50/30/20 rule')} hint={tr('Một quy tắc phổ biến để tham khảo, không phải lời khuyên tài chính: 50% nhu cầu thiết yếu, 30% mong muốn, 20% để dành.', 'A common rule of thumb, not financial advice.')}>
            <div className="max-w-xs"><input className="input" value={income} onChange={(e) => setIncome(e.target.value)} placeholder={tr('Thu nhập hằng tháng', 'Monthly income')} /></div>
            {(() => {
              const v = parseMoney(income);
              if (!(v > 0)) return null;
              return (
                <div className="mt-3 grid gap-2 sm:grid-cols-3 text-sm">
                  <div className="rounded-xl border border-line p-3"><p className="text-xs text-muted">{tr('Thiết yếu 50%', 'Needs 50%')}</p><p className="font-mono">{fmt(v * 0.5)}</p></div>
                  <div className="rounded-xl border border-line p-3"><p className="text-xs text-muted">{tr('Mong muốn 30%', 'Wants 30%')}</p><p className="font-mono">{fmt(v * 0.3)}</p></div>
                  <div className="rounded-xl border border-line p-3"><p className="text-xs text-muted">{tr('Để dành 20%', 'Savings 20%')}</p><p className="font-mono">{fmt(v * 0.2)}</p></div>
                </div>
              );
            })()}
          </Section>
        </>
      )}
      {big && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4" onClick={() => setBig('')} role="dialog" aria-modal="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={big} alt="" className="max-h-full max-w-full rounded-lg bg-white object-contain" />
          <button className="absolute right-4 top-4 rounded-full bg-black/60 p-2 text-white" aria-label="close" onClick={() => setBig('')}><X size={18} /></button>
        </div>
      )}
    </>
  );
}
