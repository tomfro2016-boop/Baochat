'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { BarChart3, BookOpen, CalendarClock, Calculator, Eye, EyeOff, Landmark, LayoutDashboard, Lock, PiggyBank, Search as SearchIcon, ShieldCheck, Users, Wallet as WalletIcon, type LucideIcon } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { ls } from '../kit';
import { reminders, type Debt, type Rec } from '@/lib/fin';
import Finance from '../Finance';
import BankLinks from '../BankLinks';
import Funds from '../Funds';
import Overview from './Overview';
import SearchTab from './Search';
import Wallets from './Wallets';
import Planner from './Planner';
import Split from './Split';
import Reports from './Reports';
import ImportRules from './ImportRules';
import { HideCtx } from './shared';

type TabKey = 'overview' | 'ledger' | 'search' | 'wallets' | 'plan' | 'split' | 'reports' | 'bank' | 'funds' | 'tools';
const TABS: [TabKey, string, string, LucideIcon][] = [
  ['overview', 'Tổng quan', 'Overview', LayoutDashboard],
  ['ledger', 'Sổ thu chi', 'Ledger', BookOpen],
  ['search', 'Giao dịch+', 'Search', SearchIcon],
  ['wallets', 'Ví', 'Wallets', WalletIcon],
  ['plan', 'Kế hoạch', 'Plan', CalendarClock],
  ['split', 'Chia tiền', 'Split', Users],
  ['reports', 'Báo cáo', 'Reports', BarChart3],
  ['bank', 'Ngân hàng', 'Bank', Landmark],
  ['funds', 'Quỹ', 'Funds', PiggyBank],
  ['tools', 'Công cụ', 'Tools', Calculator],
];

type LockCfg = { salt: string; hash: string };
async function hashPin(pin: string, salt: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pin}`));
  return [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
const newSalt = () => [...crypto.getRandomValues(new Uint8Array(12))].map((x) => x.toString(16).padStart(2, '0')).join('');

function PinGate({ cfg, onOk }: { cfg: LockCfg; onOk: () => void }) {
  const { tr } = useApp();
  const [pin, setPin] = useState('');
  const [fails, setFails] = useState(0);
  const [wait, setWait] = useState(0);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);
  const go = async () => {
    if (wait > 0) return;
    if ((await hashPin(pin, cfg.salt)) === cfg.hash) { sessionStorage.setItem('bc_fin_ok', '1'); onOk(); return; }
    const f = fails + 1;
    setFails(f); setPin('');
    if (f % 5 === 0) setWait(30);
  };
  return (
    <Section title={tr('Tiền bạc đang khoá', 'Locked')}>
      <div className="flex max-w-xs flex-col gap-2">
        <input className="input" type="password" inputMode="numeric" autoFocus placeholder={tr('Nhập mã PIN', 'Enter PIN')} value={pin} maxLength={8} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => { if (e.key === 'Enter') go(); }} />
        <button className="btn btn-primary" onClick={go} disabled={pin.length < 4 || wait > 0}><Lock size={14} /> {wait > 0 ? tr(`Thử lại sau ${wait}s`, `Retry in ${wait}s`) : tr('Mở khoá', 'Unlock')}</button>
        {fails > 0 && wait === 0 && <p className="text-sm text-red-600">{tr('Mã PIN chưa đúng.', 'Wrong PIN.')}</p>}
      </div>
    </Section>
  );
}

function Security({ cfg, setCfg }: { cfg: LockCfg | null; setCfg: (c: LockCfg | null) => void }) {
  const { tr } = useApp();
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [msg, setMsg] = useState('');
  const set = async () => {
    if (!/^\d{4,8}$/.test(a)) { setMsg(tr('PIN gồm 4 đến 8 chữ số.', 'PIN is 4 to 8 digits.')); return; }
    if (a !== b) { setMsg(tr('Hai lần nhập chưa khớp.', 'PINs do not match.')); return; }
    const salt = newSalt();
    const c = { salt, hash: await hashPin(a, salt) };
    ls.set('bc_fin_lock', c); sessionStorage.setItem('bc_fin_ok', '1');
    setCfg(c); setA(''); setB(''); setMsg(tr('Đã đặt mã PIN.', 'PIN set.'));
  };
  const remove = () => { ls.set('bc_fin_lock', null); setCfg(null); setMsg(tr('Đã tắt khoá.', 'Lock removed.')); };
  return (
    <Section title={tr('Riêng tư', 'Privacy')} hint={tr('Khoá PIN chỉ ngăn người khác mở nhanh phần Tiền bạc trên máy này. Nó không mã hoá dữ liệu: ai có thể mở trình duyệt của bạn vẫn có thể đọc dữ liệu lưu trong đó. Nếu quên PIN, đăng xuất hoặc xoá dữ liệu trình duyệt sẽ gỡ khoá (và mất dữ liệu trên máy này, nên hãy xuất bản sao lưu).', 'The PIN only stops casual access; it does not encrypt data.')}>
      <div className="flex flex-wrap items-end gap-2">
        <input className="input w-36" type="password" inputMode="numeric" maxLength={8} placeholder={cfg ? tr('PIN mới', 'New PIN') : tr('Đặt PIN', 'Set PIN')} value={a} onChange={(e) => setA(e.target.value.replace(/\D/g, ''))} />
        <input className="input w-36" type="password" inputMode="numeric" maxLength={8} placeholder={tr('Nhập lại', 'Repeat')} value={b} onChange={(e) => setB(e.target.value.replace(/\D/g, ''))} />
        <button className="btn btn-primary" onClick={set} disabled={a.length < 4}>{cfg ? tr('Đổi PIN', 'Change PIN') : tr('Bật khoá PIN', 'Enable PIN')}</button>
        {cfg && <><button className="btn" onClick={() => { sessionStorage.removeItem('bc_fin_ok'); window.dispatchEvent(new Event('bc:fin-lock')); }}><Lock size={14} /> {tr('Khoá ngay', 'Lock now')}</button><button className="btn" onClick={remove}>{tr('Tắt khoá', 'Remove lock')}</button></>}
      </div>
      {msg && <p className="mt-2 text-sm">{msg}</p>}
    </Section>
  );
}

/** Trung tâm Tiền bạc (Đợt 28): tổng quan, sổ thu chi, ví, kế hoạch, báo cáo, ngân hàng, quỹ... */
export default function Hub({ tools }: { tools: ReactNode }) {
  const { tr } = useApp();
  const [tab, setTab] = useState<TabKey>('overview');
  const [hide, setHide] = useState(false);
  const [peek, setPeek] = useState(false);
  const [cfg, setCfg] = useState<LockCfg | null>(null);
  const [ok, setOk] = useState(true);
  const [ready, setReady] = useState(false);
  const [sec, setSec] = useState(false);

  const refreshLock = useCallback(() => { const c = ls.get<LockCfg | null>('bc_fin_lock', null); setCfg(c); setOk(!c || sessionStorage.getItem('bc_fin_ok') === '1'); }, []);
  useEffect(() => {
    const t = ls.get<TabKey>('bc_money_tab', 'overview');
    if (TABS.some((x) => x[0] === t)) setTab(t);
    setHide(ls.get('bc_fin_hide', false));
    refreshLock(); setReady(true);
    window.addEventListener('bc:fin-lock', refreshLock);
    return () => window.removeEventListener('bc:fin-lock', refreshLock);
  }, [refreshLock]);

  // nhắc hạn bằng thông báo (nếu đã bật), tối đa một lần mỗi ngày
  useEffect(() => {
    if (!ready || !ok || typeof Notification === 'undefined' || Notification.permission !== 'granted' || !ls.get('bc_fin_notif', false)) return;
    const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
    if (ls.get<string>('bc_fin_notified', '') === today) return;
    const list = reminders(ls.get<Rec[]>('bc_fin_rec', []), ls.get<Debt[]>('bc_fin_debt', []), today, 1).filter((r) => r.kind === 'rec');
    if (!list.length) return;
    ls.set('bc_fin_notified', today);
    const body = list.slice(0, 3).map((r) => `${r.label}: ${r.v.toLocaleString('vi-VN')}đ`).join('\n');
    const title = 'Baochat · Nhắc khoản đến hạn';
    if (navigator.serviceWorker) navigator.serviceWorker.ready.then((r) => r.showNotification(title, { body, icon: '/pwa-192.png' })).catch(() => new Notification(title, { body }));
    else new Notification(title, { body });
  }, [ready, ok]);

  const go = (k: TabKey) => { setTab(k); setPeek(false); ls.set('bc_money_tab', k); };
  const toggleHide = () => { setHide(!hide); setPeek(false); ls.set('bc_fin_hide', !hide); };

  if (!ready) return <p className="text-sm text-muted">…</p>;
  if (!ok && cfg) return <PinGate cfg={cfg} onOk={() => setOk(true)} />;

  return (
    <HideCtx.Provider value={hide}>
      <div className="sticky top-0 z-20 -mx-1 mb-4 flex items-center gap-1 bg-bg/90 px-1 py-2 backdrop-blur">
        <div className="no-scrollbar flex min-w-0 flex-1 gap-1 overflow-x-auto" role="tablist">
          {TABS.map(([k, vi, en, Icon]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => go(k)} className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-colors ${tab === k ? 'bg-primary text-on-primary' : 'text-muted hover:bg-line/50 hover:text-ink'}`}>
              <Icon size={15} />{tr(vi, en)}
            </button>
          ))}
        </div>
        <button className="icon-btn" onClick={toggleHide} aria-label={hide ? 'show' : 'hide'} title={hide ? tr('Hiện số dư', 'Show amounts') : tr('Ẩn số dư', 'Hide amounts')}>{hide ? <EyeOff size={16} /> : <Eye size={16} />}</button>
        <button className={`icon-btn ${sec ? 'text-primary' : ''}`} onClick={() => setSec(!sec)} aria-label="privacy" title={tr('Riêng tư', 'Privacy')}><ShieldCheck size={16} /></button>
      </div>

      {sec && <Security cfg={cfg} setCfg={(c) => { setCfg(c); if (!c) setOk(true); }} />}

      {tab === 'overview' && <Overview />}
      {tab === 'ledger' && (
        hide && !peek ? (
          <div className="relative">
            <div className="pointer-events-none select-none blur-md" aria-hidden><Finance /></div>
            <div className="absolute inset-0 grid place-items-start justify-center pt-24"><button className="btn btn-primary" onClick={() => setPeek(true)}><Eye size={14} /> {tr('Số liệu đang ẩn, bấm để xem tạm', 'Hidden: tap to peek')}</button></div>
          </div>
        ) : <Finance />
      )}
      {tab === 'search' && <SearchTab />}
      {tab === 'wallets' && <Wallets />}
      {tab === 'plan' && <Planner />}
      {tab === 'split' && <Split />}
      {tab === 'reports' && <Reports />}
      {tab === 'bank' && <><BankLinks /><ImportRules /></>}
      {tab === 'funds' && <Funds />}
      {tab === 'tools' && tools}
    </HideCtx.Provider>
  );
}
