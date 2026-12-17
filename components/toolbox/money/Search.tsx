'use client';

import { useMemo, useRef, useState } from 'react';
import { Download, Image as ImageIcon, Paperclip, Tag, Trash2, X } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { fmt } from '../kit';
import { CAT_IN, CAT_OUT, catInfo, noAccent, toCsv, type Tx } from '@/lib/fin';
import { delImg, getImg, putImg, shrinkImage } from '@/lib/client/idb';
import { M, useFin } from './shared';

const download = (name: string, text: string, type: string) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
const ALL_CATS = [...CAT_OUT, ...CAT_IN.filter((c) => !CAT_OUT.some((o) => o[0] === c[0]))];

export default function Search() {
  const { tr } = useApp();
  const { d, save } = useFin();
  const [text, setText] = useState('');
  const [dir, setDir] = useState<'all' | 'in' | 'out'>('all');
  const [cat, setCat] = useState('');
  const [wal, setWal] = useState('');
  const [tag, setTag] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [limit, setLimit] = useState(100);
  const [bulkCat, setBulkCat] = useState('khac');
  const [bulkTag, setBulkTag] = useState('');
  const [bulkWal, setBulkWal] = useState('');
  const [askDel, setAskDel] = useState(false);
  const [tagEdit, setTagEdit] = useState('');
  const [tagVal, setTagVal] = useState('');
  const [view, setView] = useState<{ url: string; id: string } | null>(null);
  const [err, setErr] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const pending = useRef('');

  const allTags = useMemo(() => {
    const s = new Set<string>();
    if (d) Object.values(d.meta).forEach((m) => m.tags?.forEach((t) => s.add(t)));
    return [...s].sort();
  }, [d]);

  const rows = useMemo(() => {
    if (!d) return [];
    const q = noAccent(text).trim();
    const mn = min ? Number(min.replace(/\D/g, '')) : 0, mx = max ? Number(max.replace(/\D/g, '')) : Infinity;
    const defW = d.defW || d.wallets[0]?.id || '';
    return d.tx
      .filter((t) => {
        if (dir !== 'all' && t.t !== dir) return false;
        if (cat && t.c !== cat) return false;
        if (from && t.d < from) return false;
        if (to && t.d > to) return false;
        if (t.v < mn || t.v > mx) return false;
        if (q && !noAccent(t.n).includes(q)) return false;
        if (tag && !d.meta[t.id]?.tags?.includes(tag)) return false;
        if (wal && (d.meta[t.id]?.w || defW) !== wal) return false;
        return true;
      })
      .sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0));
  }, [d, text, dir, cat, wal, tag, from, to, min, max]);

  if (!d) return <p className="text-sm text-muted">…</p>;
  const sumIn = rows.filter((t) => t.t === 'in').reduce((a, t) => a + t.v, 0);
  const sumOut = rows.filter((t) => t.t === 'out').reduce((a, t) => a + t.v, 0);
  const shown = rows.slice(0, limit);
  const allOn = shown.length > 0 && shown.every((t) => sel.has(t.id));
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const reset = () => { setText(''); setDir('all'); setCat(''); setWal(''); setTag(''); setFrom(''); setTo(''); setMin(''); setMax(''); };
  const vndWallets = d.wallets.filter((w) => w.cur === 'VND');

  const patchTx = (fn: (t: Tx) => Tx) => save('tx', d.tx.map((t) => (sel.has(t.id) ? fn(t) : t)));
  const addTags = (ids: string[], tags: string[]) => {
    const m = { ...d.meta };
    for (const id of ids) m[id] = { ...m[id], tags: [...new Set([...(m[id]?.tags || []), ...tags])] };
    save('meta', m);
  };
  const parseTags = (s: string) => [...new Set(s.split(/[,#\s]+/).map((x) => x.trim().toLowerCase()).filter(Boolean))].slice(0, 8);

  const bulkApplyCat = () => patchTx((t) => ({ ...t, c: ALL_CATS.some((c) => c[0] === bulkCat) ? bulkCat : t.c }));
  const bulkApplyTag = () => { const tg = parseTags(bulkTag); if (tg.length) { addTags([...sel], tg); setBulkTag(''); } };
  const bulkApplyWallet = () => {
    if (!bulkWal) return;
    const m = { ...d.meta };
    sel.forEach((id) => { m[id] = { ...m[id], w: bulkWal }; });
    save('meta', m);
  };
  const bulkDelete = () => {
    sel.forEach((id) => { if (d.meta[id]?.img) delImg(id).catch(() => {}); });
    const m = { ...d.meta };
    sel.forEach((id) => delete m[id]);
    save('meta', m);
    save('tx', d.tx.filter((t) => !sel.has(t.id)));
    setSel(new Set()); setAskDel(false);
  };
  const saveTagEdit = (id: string) => {
    const m = { ...d.meta };
    m[id] = { ...m[id], tags: parseTags(tagVal) };
    save('meta', m); setTagEdit('');
  };

  const attach = async (f: File | undefined) => {
    const id = pending.current;
    if (!f || !id) return;
    setErr('');
    try {
      await putImg(id, await shrinkImage(f));
      save('meta', { ...d.meta, [id]: { ...d.meta[id], img: true } });
    } catch (e: any) { setErr(e?.message || tr('Không lưu được ảnh', 'Could not save photo')); }
  };
  const openImg = async (id: string) => {
    const b = await getImg(id).catch(() => undefined);
    if (b) setView({ url: URL.createObjectURL(b), id }); else setErr(tr('Không tìm thấy ảnh trên máy này.', 'Photo not found on this device.'));
  };
  const closeImg = () => { if (view) URL.revokeObjectURL(view.url); setView(null); };
  const rmImg = async () => {
    if (!view) return;
    await delImg(view.id).catch(() => {});
    save('meta', { ...d.meta, [view.id]: { ...d.meta[view.id], img: false } });
    closeImg();
  };

  const exportCsv = () => download(`baochat-giao-dich-${d.today}.csv`, toCsv([['Ngày', 'Loại', 'Danh mục', 'Số tiền', 'Nội dung', 'Thẻ'], ...rows.map((t) => [t.d, t.t === 'in' ? 'Thu' : 'Chi', catInfo(t.t, t.c)[1], t.v, t.n, (d.meta[t.id]?.tags || []).join(' ')])]), 'text/csv;charset=utf-8');

  return (
    <Section title={tr('Tìm và quản lý giao dịch', 'Search & manage')} hint={tr('Lọc theo chữ, loại, danh mục, ví, thẻ, ngày và số tiền; chọn nhiều dòng để đổi danh mục, gắn thẻ, gán ví hoặc xoá hàng loạt.', 'Filter, then bulk-edit categories, tags, wallets or delete.')}>
      <div className="grid gap-2 sm:grid-cols-4">
        <input className="input sm:col-span-2" placeholder={tr('Tìm trong nội dung…', 'Search notes…')} value={text} onChange={(e) => setText(e.target.value)} />
        <select className="input" value={dir} onChange={(e) => setDir(e.target.value as 'all' | 'in' | 'out')}><option value="all">{tr('Thu và chi', 'All')}</option><option value="in">{tr('Chỉ thu', 'In')}</option><option value="out">{tr('Chỉ chi', 'Out')}</option></select>
        <select className="input" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">{tr('Mọi danh mục', 'All categories')}</option>{ALL_CATS.map((c) => <option key={c[0]} value={c[0]}>{tr(c[1], c[2])}</option>)}</select>
        <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="from" />
        <input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="to" />
        <input className="input" inputMode="numeric" placeholder={tr('Từ số tiền', 'Min')} value={min} onChange={(e) => setMin(e.target.value)} />
        <input className="input" inputMode="numeric" placeholder={tr('Đến số tiền', 'Max')} value={max} onChange={(e) => setMax(e.target.value)} />
        {vndWallets.length > 0 && <select className="input" value={wal} onChange={(e) => setWal(e.target.value)}><option value="">{tr('Mọi ví', 'All wallets')}</option>{vndWallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>}
        {allTags.length > 0 && <select className="input" value={tag} onChange={(e) => setTag(e.target.value)}><option value="">{tr('Mọi thẻ', 'All tags')}</option>{allTags.map((t) => <option key={t} value={t}>#{t}</option>)}</select>}
        <button className="btn" onClick={reset}>{tr('Xoá bộ lọc', 'Reset')}</button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
        <span>{fmt(rows.length)} {tr('giao dịch', 'transactions')}</span>
        <span className="text-emerald-600">+<M v={sumIn} /></span>
        <span className="text-red-600">−<M v={sumOut} /></span>
        <button className="btn ml-auto" onClick={exportCsv} disabled={!rows.length}><Download size={14} /> {tr('Xuất CSV kết quả', 'Export CSV')}</button>
      </div>
      {err && <p className="mt-2 text-sm text-red-600">{err}</p>}

      {sel.size > 0 && (
        <div className="sticky top-2 z-10 mt-3 space-y-2 rounded-xl border border-primary/50 bg-surface p-3 text-sm shadow">
          <div className="flex items-center gap-2"><b>{sel.size}</b> {tr('đã chọn', 'selected')}<button className="btn ml-auto" onClick={() => setSel(new Set())}><X size={14} /></button></div>
          <div className="flex flex-wrap gap-2">
            <select className="input w-40" value={bulkCat} onChange={(e) => setBulkCat(e.target.value)}>{ALL_CATS.map((c) => <option key={c[0]} value={c[0]}>{tr(c[1], c[2])}</option>)}</select>
            <button className="btn" onClick={bulkApplyCat}>{tr('Đổi danh mục', 'Set category')}</button>
            <input className="input w-36" placeholder="#thẻ1 #thẻ2" value={bulkTag} onChange={(e) => setBulkTag(e.target.value)} />
            <button className="btn" onClick={bulkApplyTag} disabled={!bulkTag.trim()}><Tag size={14} /> {tr('Gắn thẻ', 'Add tags')}</button>
            {vndWallets.length > 0 && <><select className="input w-36" value={bulkWal} onChange={(e) => setBulkWal(e.target.value)}><option value="">{tr('Chọn ví', 'Wallet')}</option>{vndWallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select><button className="btn" onClick={bulkApplyWallet} disabled={!bulkWal}>{tr('Gán ví', 'Set wallet')}</button></>}
            {askDel ? <><button className="btn btn-danger" onClick={bulkDelete}>{tr('Xoá luôn', 'Delete now')}</button><button className="btn" onClick={() => setAskDel(false)}>{tr('Huỷ', 'Cancel')}</button></> : <button className="btn" onClick={() => setAskDel(true)}><Trash2 size={14} /> {tr('Xoá', 'Delete')}</button>}
          </div>
        </div>
      )}

      <div className="mt-3 divide-y divide-line rounded-xl border border-line text-sm">
        <label className="flex items-center gap-2 px-3 py-2 text-xs text-muted"><input type="checkbox" checked={allOn} onChange={() => setSel(allOn ? new Set() : new Set(shown.map((t) => t.id)))} /> {tr('Chọn tất cả đang hiện', 'Select all shown')}</label>
        {shown.map((t) => {
          const m = d.meta[t.id];
          return (
            <div key={t.id} className="px-3 py-2">
              <div className="flex items-center gap-2">
                <input type="checkbox" checked={sel.has(t.id)} onChange={() => toggle(t.id)} />
                <span className="text-xs text-muted">{t.d.slice(8, 10)}/{t.d.slice(5, 7)}/{t.d.slice(2, 4)}</span>
                <span className="min-w-0 flex-1 truncate">{t.n}</span>
                <span className="chip hidden sm:inline-flex">{catInfo(t.t, t.c)[1]}</span>
                <span className={t.t === 'in' ? 'text-emerald-600' : 'text-red-600'}>{t.t === 'in' ? '+' : '−'}<M v={t.v} /></span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 pl-6 text-xs">
                {m?.tags?.map((g) => <button key={g} className="chip" onClick={() => setTag(g)}>#{g}</button>)}
                {tagEdit === t.id ? (
                  <>
                    <input className="input !h-7 w-40 !text-xs" autoFocus value={tagVal} onChange={(e) => setTagVal(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') saveTagEdit(t.id); }} placeholder="#an-ngoai #cong-tac" />
                    <button className="btn !h-7" onClick={() => saveTagEdit(t.id)}>OK</button>
                  </>
                ) : <button className="text-muted hover:text-ink" onClick={() => { setTagEdit(t.id); setTagVal((m?.tags || []).map((g) => '#' + g).join(' ')); }}><Tag size={12} className="inline" /> {tr('thẻ', 'tags')}</button>}
                {m?.img ? <button className="text-primary" onClick={() => openImg(t.id)}><ImageIcon size={12} className="inline" /> {tr('xem hoá đơn', 'receipt')}</button>
                  : <button className="text-muted hover:text-ink" onClick={() => { pending.current = t.id; file.current?.click(); }}><Paperclip size={12} className="inline" /> {tr('đính ảnh hoá đơn', 'attach receipt')}</button>}
                {t.b && <span className="chip">{t.b.startsWith('bank:') ? tr('từ ngân hàng', 'bank') : tr('nhập sao kê', 'import')}</span>}
              </div>
            </div>
          );
        })}
        {!shown.length && <p className="px-3 py-4 text-muted">{tr('Không có giao dịch khớp bộ lọc.', 'No matching transactions.')}</p>}
      </div>
      {rows.length > limit && <button className="btn mt-3" onClick={() => setLimit(limit + 100)}>{tr('Xem thêm', 'Show more')} ({rows.length - limit})</button>}
      <input ref={file} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { attach(e.target.files?.[0]); e.target.value = ''; }} />

      {view && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/70 p-4" onClick={closeImg}>
          <div className="max-h-full max-w-lg space-y-3 rounded-xl bg-surface p-3" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={view.url} alt="receipt" className="max-h-[70vh] rounded-lg" />
            <div className="flex gap-2"><button className="btn" onClick={closeImg}>{tr('Đóng', 'Close')}</button><button className="btn btn-danger" onClick={rmImg}><Trash2 size={14} /> {tr('Xoá ảnh', 'Delete photo')}</button></div>
          </div>
        </div>
      )}
    </Section>
  );
}
