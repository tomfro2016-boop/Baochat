'use client';

import { useState } from 'react';
import { Plus, Trash2, Upload, Wand2 } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { fmt, uid } from '../kit';
import { CAT_IN, CAT_OUT, catInfo, classify, mapStatement, parseCsv, type Dir, type StatementResult } from '@/lib/fin';
import { useFin } from './shared';

const ALL_CATS = [...CAT_OUT, ...CAT_IN.filter((c) => !CAT_OUT.some((o) => o[0] === c[0]))];

export default function ImportRules() {
  const { tr } = useApp();
  const { d, save } = useFin();
  const [res, setRes] = useState<StatementResult | null>(null);
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  const [kw, setKw] = useState('');
  const [rc, setRc] = useState('an');
  const [rt, setRt] = useState<'' | Dir>('');
  if (!d) return <p className="text-sm text-muted">…</p>;

  const pick = async (f?: File) => {
    if (!f) return;
    setMsg(''); setName(f.name);
    try { setRes(mapStatement(parseCsv(await f.text()))); } catch { setRes(null); setMsg(tr('Không đọc được file này.', 'Could not read this file.')); }
  };
  const doImport = () => {
    if (!res) return;
    const have = new Set(d.tx.map((t) => t.b).filter(Boolean));
    const fresh = res.items.filter((i) => !have.has(i.key));
    save('tx', [...d.tx, ...fresh.map((i) => ({ id: uid(), d: i.d, t: i.t, c: classify(i.t, i.n, d.rules), v: i.v, n: i.n, b: i.key }))]);
    setMsg(tr(`Đã nhập ${fresh.length} giao dịch (bỏ qua ${res.items.length - fresh.length} dòng đã có).`, `Imported ${fresh.length} (skipped ${res.items.length - fresh.length} duplicates).`));
    setRes(null);
  };
  const addRule = () => { if (kw.trim()) { save('rules', [...d.rules, { id: uid(), kw: kw.trim().slice(0, 40), c: rc, t: rt || undefined }]); setKw(''); } };
  const reclassify = () => {
    let n = 0;
    const next = d.tx.map((t) => { if (t.c !== 'khac') return t; const c = classify(t.t, t.n, d.rules); if (c !== t.c) n++; return { ...t, c }; });
    save('tx', next);
    setMsg(tr(`Đã phân loại lại ${n} giao dịch đang ở “Khác”.`, `Re-categorised ${n} items.`));
  };

  return (
    <>
      <Section title={tr('Nhập sao kê ngân hàng (CSV)', 'Import a bank statement (CSV)')} hint={tr('Dùng cho mọi ngân hàng và ví kể cả Agribank, Techcombank, Vietcombank cá nhân, ShopeePay, ZaloPay, ngân hàng nước ngoài: tải sao kê dạng CSV/Excel→CSV từ app ngân hàng rồi chọn file. App tự nhận cột ngày, nội dung, số tiền (hoặc ghi nợ/ghi có). Giao dịch trùng sẽ bị bỏ qua.', 'Works with any bank or wallet that exports CSV. Duplicates are skipped.')}>
        <label className="btn inline-flex cursor-pointer"><Upload size={14} /> {tr('Chọn file CSV', 'Choose CSV')}<input type="file" accept=".csv,text/csv,text/plain" className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} /></label>
        {name && <span className="ml-2 text-sm text-muted">{name}</span>}
        {res && (
          <div className="mt-3 rounded-xl border border-line p-3 text-sm">
            {res.items.length === 0 ? (
              <p className="text-red-600">{tr('Không nhận được dòng giao dịch nào. ', 'No transactions found. ')}{!res.found.date && tr('Thiếu cột ngày. ', 'No date column. ')}{!res.found.amount && tr('Thiếu cột số tiền. ', 'No amount column. ')}{tr('Hãy kiểm tra dòng tiêu đề của file (cần có chữ như “Ngày”, “Số tiền” hoặc “Ghi nợ/Ghi có”).', 'Check the header row.')}</p>
            ) : (
              <>
                <p>{tr(`Đọc được ${res.items.length} giao dịch`, `${res.items.length} transactions found`)}{res.skipped > 0 && tr(`, bỏ qua ${res.skipped} dòng không hợp lệ`, `, ${res.skipped} skipped`)}. {tr('Xem trước 5 dòng đầu:', 'First 5:')}</p>
                <ul className="my-2 divide-y divide-line rounded-lg border border-line text-xs">
                  {res.items.slice(0, 5).map((i) => <li key={i.key} className="flex gap-2 px-2 py-1.5"><span className="text-muted">{i.d}</span><span className="min-w-0 flex-1 truncate">{i.n}</span><span className={i.t === 'in' ? 'text-emerald-600' : 'text-red-600'}>{i.t === 'in' ? '+' : '−'}{fmt(i.v)}đ</span></li>)}
                </ul>
                <button className="btn btn-primary" onClick={doImport}>{tr('Nhập vào sổ thu chi', 'Import')}</button>
              </>
            )}
          </div>
        )}
        {msg && <p className="mt-3 text-sm">{msg}</p>}
      </Section>

      <Section title={tr('Quy tắc tự phân loại', 'Auto-categorisation rules')} hint={tr('Nội dung giao dịch có chữ khoá thì tự vào danh mục bạn chọn (áp dụng cho ghi nhanh, nhập sao kê và giao dịch từ ngân hàng). Quy tắc xếp trên được ưu tiên.', 'If a note contains the keyword it goes to your chosen category.')}>
        <div className="grid gap-2 sm:grid-cols-4">
          <input className="input" placeholder={tr('Chữ khoá (vd: ahamove)', 'Keyword')} value={kw} maxLength={40} onChange={(e) => setKw(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addRule(); }} />
          <select className="input" value={rt} onChange={(e) => setRt(e.target.value as '' | Dir)}><option value="">{tr('Thu và chi', 'Both')}</option><option value="out">{tr('Chỉ chi', 'Out')}</option><option value="in">{tr('Chỉ thu', 'In')}</option></select>
          <select className="input" value={rc} onChange={(e) => setRc(e.target.value)}>{ALL_CATS.map((c) => <option key={c[0]} value={c[0]}>{tr(c[1], c[2])}</option>)}</select>
          <button className="btn btn-primary" onClick={addRule} disabled={!kw.trim()}><Plus size={14} /> {tr('Thêm quy tắc', 'Add rule')}</button>
        </div>
        {d.rules.length > 0 && (
          <ul className="mt-3 divide-y divide-line rounded-xl border border-line text-sm">
            {d.rules.map((r) => (
              <li key={r.id} className="flex items-center gap-2 px-3 py-2"><code className="rounded bg-bg px-1.5">{r.kw}</code><span className="text-muted">→</span><span>{catInfo(r.t || 'out', r.c)[1]}</span>{r.t && <span className="chip">{r.t === 'in' ? tr('thu', 'in') : tr('chi', 'out')}</span>}
                <button className="ml-auto text-muted hover:text-red-600" aria-label="delete" onClick={() => save('rules', d.rules.filter((x) => x.id !== r.id))}><Trash2 size={14} /></button></li>
            ))}
          </ul>
        )}
        <button className="btn mt-3" onClick={reclassify}><Wand2 size={14} /> {tr('Áp dụng cho giao dịch cũ đang ở “Khác”', 'Apply to old “Other” items')}</button>
      </Section>
    </>
  );
}
