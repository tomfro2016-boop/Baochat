'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, ClipboardPaste, Copy, Link2, Pause, Play, RefreshCw, Trash2 } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { api } from '@/lib/client/api';
import { ls, uid, todayKey, fmt } from './kit';
import { classify, type Rule } from '@/lib/fin';

type Link = { id: string; label: string; bank: string; account_tail: string; active: boolean; last_event_at: string | null; txns: number };
type BankTx = { id: string; direction: 'in' | 'out'; amount: number; content: string; day: string; created_at: string; label: string; bank: string };
type Reveal = { id: string; url: string; key: string };

// Ngân hàng SePay hỗ trợ webhook theo tài liệu SePay (kiểm tra 12/2026). Vietcombank chỉ có với tài khoản doanh nghiệp / hộ kinh doanh.
const BANKS = ['MBBank', 'ACB', 'BIDV', 'VietinBank', 'VPBank', 'TPBank', 'Sacombank', 'OCB', 'MSB', 'KienlongBank', 'Shinhan Bank', 'Vietcombank'];

const guessCat = (dir: 'in' | 'out', text: string) => classify(dir, text, ls.get<Rule[]>('bc_fin_rules', []));

const djb = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };

/** Đọc các dòng tin nhắn / thông báo biến động số dư dạng "+1,000,000 VND" hoặc "-50.000đ". */
function parsePasted(text: string, today: string) {
  const out: { d: string; t: 'in' | 'out'; v: number; n: string; key: string }[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = /([+-])\s?(\d[\d.,]*)\s*(?:VND|VNĐ|đ|d)(?![a-zA-Z])/i.exec(line);
    if (!m) continue;
    let s = m[2];
    if (/[.,]\d{1,2}$/.test(s) && /[.,]\d{3}/.test(s)) s = s.replace(/[.,]\d{1,2}$/, '');
    const v = Number(s.replace(/[.,]/g, ''));
    if (!Number.isFinite(v) || v <= 0) continue;
    let d = today;
    const dm = /(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/.exec(line);
    if (dm) {
      const dd = Number(dm[1]), mm = Number(dm[2]);
      let yy = dm[3] ? Number(dm[3]) : Number(today.slice(0, 4));
      if (yy < 100) yy += 2000;
      if (dd >= 1 && dd <= 31 && mm >= 1 && mm <= 12) d = `${yy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    }
    const t = m[1] === '+' ? 'in' : 'out';
    out.push({ d, t, v, n: line.slice(0, 80), key: `sms:${djb(`${d}|${t}|${v}|${line}`)}` });
  }
  return out;
}

type LocalTx = { id: string; d: string; t: 'in' | 'out'; c: string; v: number; n: string; b?: string };
function mergeIntoLedger(items: Omit<LocalTx, 'id'>[]): number {
  const cur = ls.get<LocalTx[]>('bc_fin_tx', []);
  const have = new Set(cur.map((t) => t.b).filter(Boolean));
  const add = items.filter((i) => i.b && !have.has(i.b)).map((i) => ({ id: uid(), ...i }));
  if (add.length) {
    ls.set('bc_fin_tx', [...cur, ...add].slice(-5000));
    window.dispatchEvent(new Event('bc:fin-sync'));
  }
  return add.length;
}

export default function BankLinks() {
  const { tr } = useApp();
  const [links, setLinks] = useState<Link[] | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [label, setLabel] = useState('');
  const [bank, setBank] = useState(BANKS[0]);
  const [tail, setTail] = useState('');
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [copied, setCopied] = useState('');
  const [askDel, setAskDel] = useState('');
  const [paste, setPaste] = useState('');
  const [busy, setBusy] = useState(false);

  const sync = useCallback(async (): Promise<number> => {
    try {
      const cursor = ls.get<string | null>('bc_bank_cursor', null);
      const r = await api<{ items: BankTx[] }>(`/api/bank/txns${cursor ? `?after=${encodeURIComponent(cursor)}` : ''}`);
      if (!r.items.length) return 0;
      const n = mergeIntoLedger(r.items.map((i) => ({ d: i.day, t: i.direction, c: guessCat(i.direction, i.content), v: i.amount, n: (i.content || i.bank).slice(0, 80), b: `bank:${i.id}` })));
      ls.set('bc_bank_cursor', r.items[r.items.length - 1].created_at);
      return n;
    } catch {
      return 0;
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const r = await api<{ items: Link[] }>('/api/bank/links');
      setLinks(r.items);
    } catch (e: any) {
      setLinks([]);
      if (e?.status && e.status !== 401) setErr(e.message);
    }
  }, []);

  useEffect(() => {
    load();
    sync();
    const onVis = () => { if (document.visibilityState === 'visible') sync(); };
    document.addEventListener('visibilitychange', onVis);
    const iv = setInterval(sync, 90_000);
    return () => { document.removeEventListener('visibilitychange', onVis); clearInterval(iv); };
  }, [load, sync]);

  const copy = (k: string, v: string) => { navigator.clipboard?.writeText(v).then(() => { setCopied(k); setTimeout(() => setCopied(''), 1500); }).catch(() => {}); };

  const create = async () => {
    setErr(''); setMsg(''); setBusy(true);
    try {
      const r = await api<{ item: Link; webhookUrl: string; apiKey: string }>('/api/bank/links', { body: { label: label.trim() || bank, bank, tail } });
      setReveal({ id: r.item.id, url: r.webhookUrl, key: r.apiKey });
      setLabel(''); setTail('');
      load();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  const toggle = async (l: Link) => { try { await api(`/api/bank/links/${l.id}`, { method: 'PATCH', body: { active: !l.active } }); load(); } catch (e: any) { setErr(e.message); } };
  const rotate = async (l: Link) => {
    try {
      const r = await api<{ webhookUrl: string; apiKey: string }>(`/api/bank/links/${l.id}`, { method: 'PATCH', body: { rotate: true } });
      setReveal({ id: l.id, url: r.webhookUrl, key: r.apiKey });
    } catch (e: any) { setErr(e.message); }
  };
  const remove = async (id: string) => { try { await api(`/api/bank/links/${id}`, { method: 'DELETE' }); setAskDel(''); if (reveal?.id === id) setReveal(null); load(); } catch (e: any) { setErr(e.message); } };
  const doSync = async () => { setMsg(''); const n = await sync(); setMsg(n ? tr(`Đã nhập ${n} giao dịch mới vào sổ thu chi.`, `Imported ${n} new transactions.`) : tr('Chưa có giao dịch mới.', 'No new transactions.')); };
  const importPaste = () => {
    const items = parsePasted(paste, todayKey());
    if (!items.length) { setMsg(tr('Không tìm thấy dòng nào có số tiền dạng +500,000 VND hoặc -50.000đ.', 'No lines with an amount like +500,000 VND were found.')); return; }
    const n = mergeIntoLedger(items.map((i) => ({ d: i.d, t: i.t, c: guessCat(i.t, i.n), v: i.v, n: i.n, b: i.key })));
    setMsg(tr(`Đã nhập ${n} giao dịch (bỏ qua ${items.length - n} dòng đã có). Nhớ kiểm tra lại danh mục.`, `Imported ${n} (skipped ${items.length - n} duplicates). Please review categories.`));
    if (n) setPaste('');
  };

  const Copyable = ({ k, v }: { k: string; v: string }) => (
    <div className="flex items-center gap-2">
      <code className="min-w-0 flex-1 break-all rounded-lg border border-line bg-bg px-2 py-1.5 text-xs">{v}</code>
      <button className="btn" onClick={() => copy(k, v)} aria-label="copy">{copied === k ? <Check size={14} /> : <Copy size={14} />}</button>
    </div>
  );

  return (
    <Section
      title={tr('Liên kết ngân hàng', 'Bank links')}
      hint={tr(
        'Giao dịch thật tự chảy vào sổ thu chi qua SePay. BaoChat không bao giờ hỏi hay lưu mật khẩu ngân hàng của bạn: bạn liên kết tài khoản ngay trên SePay, SePay chỉ báo biến động số dư về đây.',
        'Real transactions flow into your ledger via SePay. BaoChat never asks for or stores your bank password; you link the account on SePay, which only sends balance changes here.',
      )}
    >
      {err && <p className="mb-3 rounded-lg border border-line px-3 py-2 text-sm text-red-600">{err}</p>}
      {msg && <p className="mb-3 rounded-lg border border-line px-3 py-2 text-sm">{msg}</p>}

      {links?.length ? (
        <ul className="mb-4 space-y-2">
          {links.map((l) => (
            <li key={l.id} className="rounded-xl border border-line p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Link2 size={16} className="text-primary" />
                <span className="font-medium">{l.label}</span>
                <span className="chip">{l.bank}{l.account_tail ? ` ••${l.account_tail}` : ''}</span>
                {!l.active && <span className="chip">{tr('Đang tạm dừng', 'Paused')}</span>}
                <span className="ml-auto text-xs text-muted">
                  {l.last_event_at ? tr('Nhận gần nhất: ', 'Last: ') + new Date(l.last_event_at).toLocaleString('vi-VN') : tr('Chưa nhận giao dịch nào', 'Nothing received yet')} · {fmt(l.txns)} {tr('giao dịch', 'txns')}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button className="btn" onClick={() => toggle(l)}>{l.active ? <Pause size={14} /> : <Play size={14} />} {l.active ? tr('Tạm dừng', 'Pause') : tr('Tiếp tục', 'Resume')}</button>
                <button className="btn" onClick={() => rotate(l)}><RefreshCw size={14} /> {tr('Tạo lại URL và khoá', 'Regenerate URL & key')}</button>
                {askDel === l.id ? (
                  <>
                    <button className="btn btn-danger" onClick={() => remove(l.id)}>{tr('Xoá luôn (kèm giao dịch đã nhận)', 'Delete (with received txns)')}</button>
                    <button className="btn" onClick={() => setAskDel('')}>{tr('Huỷ', 'Cancel')}</button>
                  </>
                ) : (
                  <button className="btn" onClick={() => setAskDel(l.id)}><Trash2 size={14} /> {tr('Xoá', 'Delete')}</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {reveal && (
        <div className="mb-4 space-y-3 rounded-xl border border-primary/50 p-4">
          <p className="text-sm font-medium">{tr('Dán 2 thông tin này vào SePay (chỉ hiện một lần, lưu lại ngay):', 'Paste these into SePay (shown only once, save now):')}</p>
          <div><div className="label">Webhook URL</div><Copyable k="url" v={reveal.url} /></div>
          <div><div className="label">API Key</div><Copyable k="key" v={reveal.key} /></div>
          <ol className="list-decimal space-y-1 pl-5 text-sm leading-6 text-muted">
            <li>{tr('Vào my.sepay.vn, mục Tài khoản ngân hàng, liên kết tài khoản của bạn (làm theo hướng dẫn của SePay).', 'Go to my.sepay.vn, Bank accounts, and link your account (follow SePay’s steps).')}</li>
            <li>{tr('Vào mục Webhooks, chọn Thêm webhook, dán Webhook URL ở trên.', 'Open Webhooks, add a webhook, and paste the URL above.')}</li>
            <li>{tr('Kiểu chứng thực chọn API Key, dán khoá ở trên. Kiểu nội dung chọn JSON. Chọn gửi cả tiền vào và tiền ra.', 'Choose API Key authentication and paste the key. Content type: JSON. Send both money in and out.')}</li>
            <li>{tr('Bấm gửi thử trên SePay; khi ở đây hiện “Nhận gần nhất” là đã thông.', 'Send a test from SePay; once “Last” shows here, it works.')}</li>
          </ol>
          <button className="btn" onClick={() => setReveal(null)}>{tr('Tôi đã lưu xong', 'I have saved them')}</button>
        </div>
      )}

      <div className="rounded-xl border border-line p-3">
        <div className="mb-2 text-sm font-medium">{tr('Thêm liên kết ngân hàng', 'Add a bank link')}</div>
        <div className="grid gap-2 sm:grid-cols-4">
          <input className="input" placeholder={tr('Tên gọi (vd: MB lương)', 'Name (e.g. MB salary)')} value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} />
          <select className="input" value={bank} onChange={(e) => setBank(e.target.value)}>{BANKS.map((b) => <option key={b}>{b}</option>)}</select>
          <input className="input" inputMode="numeric" placeholder={tr('4 số cuối TK (tuỳ chọn)', 'Last 4 digits (optional)')} value={tail} onChange={(e) => setTail(e.target.value.replace(/\D/g, '').slice(0, 4))} />
          <button className="btn btn-primary" onClick={create} disabled={busy}>{tr('Tạo liên kết', 'Create link')}</button>
        </div>
        <p className="mt-2 text-xs leading-5 text-muted">
          {tr(
            'Theo tài liệu SePay (kiểm tra 12/2026), SePay chưa hỗ trợ: Agribank, Techcombank, Vietcombank cá nhân, ShopeePay, ZaloPay và các ngân hàng nước ngoài. Với các tài khoản đó, dùng ô dán tin nhắn bên dưới hoặc nhập tay. Có thể có thay đổi, hãy xem danh sách mới nhất khi thêm tài khoản trên SePay.',
            'Per SePay’s docs (checked Dec 2026), SePay does not support Agribank, Techcombank, personal Vietcombank, ShopeePay, ZaloPay or foreign banks. For those, use the paste box below or add entries by hand. The list may change; check it when adding an account on SePay.',
          )}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button className="btn" onClick={doSync}><RefreshCw size={14} /> {tr('Nhập giao dịch mới vào sổ thu chi', 'Pull new transactions')}</button>
        <span className="text-xs text-muted">{tr('Tự động kiểm tra mỗi khi mở lại app và mỗi 90 giây.', 'Checks on reopen and every 90 s.')}</span>
      </div>

      <div className="mt-5 rounded-xl border border-line p-3">
        <div className="mb-1 flex items-center gap-2 text-sm font-medium"><ClipboardPaste size={16} /> {tr('Dán tin nhắn biến động số dư (mọi ngân hàng, ví)', 'Paste balance-change messages (any bank or wallet)')}</div>
        <p className="mb-2 text-xs leading-5 text-muted">{tr('Mỗi dòng một giao dịch, có số tiền dạng +500,000 VND (vào) hoặc -50.000đ (ra). Số liệu đọc tự động nên hãy kiểm tra lại.', 'One transaction per line with an amount like +500,000 VND (in) or -50.000đ (out). Parsed automatically, so please review.')}</p>
        <textarea className="input min-h-[90px]" value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={'TK 1234***: -45,000 VND 15/12 Grab\nTK 1234***: +8,000,000 VND 15/12 Luong thang 12'} />
        <button className="btn mt-2" onClick={importPaste} disabled={!paste.trim()}>{tr('Nhập vào sổ thu chi', 'Import to ledger')}</button>
      </div>
    </Section>
  );
}
