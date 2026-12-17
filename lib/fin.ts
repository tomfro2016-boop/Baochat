// Lõi tính toán cho phần Tiền bạc (Đợt 28). Thuần hàm, không phụ thuộc React.
// Dữ liệu người dùng lưu trên máy (localStorage); file này chỉ tính toán.

export type Dir = 'in' | 'out';
export type Tx = { id: string; d: string; t: Dir; c: string; v: number; n: string; r?: string; p?: 1; b?: string };
export type Rec = { id: string; n: string; v: number; t: Dir; c: string; freq: 'month' | 'week' | 'year'; day: number; start: string; done: string[] };
export type Debt = { id: string; who: string; v: number; dir: 'owe' | 'lent'; d: string; n: string; paid?: string };
export type Goal = { id: string; n: string; target: number; due: string; dep: { d: string; v: number }[] };
export type Wallet = { id: string; name: string; kind: 'cash' | 'bank' | 'ewallet' | 'other'; cur: string; open: number; rate: number };
export type Xfer = { id: string; d: string; from: string; to: string; v: number; vTo: number; n: string };
export type Meta = Record<string, { tags?: string[]; w?: string; img?: boolean }>;
export type Rule = { id: string; kw: string; c: string; t?: Dir };

export const CAT_OUT: [string, string, string, string][] = [
  ['an', 'Ăn uống', 'Food', '#C2562E'],
  ['di', 'Đi lại', 'Transport', '#E0A030'],
  ['nha', 'Nhà ở & hoá đơn', 'Home & bills', '#3F7FA0'],
  ['mua', 'Mua sắm', 'Shopping', '#8D63A8'],
  ['hoc', 'Học tập', 'Study', '#5E8F63'],
  ['vui', 'Giải trí', 'Fun', '#D0627F'],
  ['yte', 'Sức khoẻ', 'Health', '#2F9E8F'],
  ['khac', 'Khác', 'Other', '#7A7A52'],
];
export const CAT_IN: [string, string, string, string][] = [
  ['luong', 'Lương / tiền tiêu vặt', 'Salary / allowance', '#5E8F63'],
  ['thuong', 'Thưởng / quà', 'Bonus / gift', '#E0A030'],
  ['khac', 'Khác', 'Other', '#7A7A52'],
];
export const catInfo = (t: Dir, k: string) => {
  const L = t === 'in' ? CAT_IN : CAT_OUT;
  return L.find((x) => x[0] === k) || L[L.length - 1];
};

/* ---------- ngày tháng ---------- */
export const p2 = (n: number) => String(n).padStart(2, '0');
export const dim = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const addDays = (d: string, n: number) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const addMonths = (ym: string, n: number) => {
  const [y, m] = ym.split('-').map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${p2((t % 12) + 1)}`;
};
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);

/* ---------- chuỗi, tiền ---------- */
export const noAccent = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
export const hashStr = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };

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

/** Số trong sao kê: "1.234.567", "1,234,567.50", "-50 000", "(500.000)". */
export function parseAmount(raw: string): number {
  let s = raw.trim();
  if (!s) return NaN;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (/^-/.test(s)) { neg = true; s = s.replace(/^-/, ''); }
  s = s.replace(/[^\d.,]/g, '');
  if (!s) return NaN;
  const lastDot = s.lastIndexOf('.');
  const lastCom = s.lastIndexOf(',');
  let v: number;
  if (lastDot >= 0 && lastCom >= 0) {
    const dec = Math.max(lastDot, lastCom);
    v = parseFloat(s.slice(0, dec).replace(/[.,]/g, '') + '.' + s.slice(dec + 1));
  } else if (/^\d{1,3}([.,]\d{3})+$/.test(s)) v = parseFloat(s.replace(/[.,]/g, ''));
  else v = parseFloat(s.replace(',', '.'));
  if (!Number.isFinite(v)) return NaN;
  return neg ? -v : v;
}

/* ---------- phân loại ---------- */
const KEYS: [string, string[]][] = [
  ['di', ['grab', ' be ', 'gojek', 'xang', 'taxi', 'xanh sm', 'parking', 'gui xe']],
  ['an', ['an uong', ' com ', 'pho ', 'cafe', 'coffee', 'highlands', 'phuc long', ' bun ', 'tra sua', 'coop', 'bach hoa', 'winmart', 'grabfood', 'shopeefood', 'an trua', 'an sang', 'an toi']],
  ['mua', ['shopee', 'lazada', 'tiki', 'tiktok shop', 'mua hang', 'thegioididong', 'dien may']],
  ['nha', ['tien dien', 'tien nuoc', 'internet', 'viettel', 'vnpt', 'thue nha', 'tien nha', 'chung cu', 'hoa don']],
  ['hoc', ['hoc phi', 'khoa hoc', 'sach']],
  ['vui', ['netflix', 'spotify', 'youtube', 'cgv', 'game', 'steam']],
  ['yte', ['thuoc', 'benh vien', 'phong kham', 'pharmacity', 'long chau']],
];
export function guessCat(dir: Dir, text: string): string {
  const s = ' ' + noAccent(text) + ' ';
  if (dir === 'in') return /luong|salary/.test(s) ? 'luong' : /thuong|bonus|qua tang|li xi|mung/.test(s) ? 'thuong' : 'khac';
  for (const [k, words] of KEYS) if (words.some((w) => s.includes(w))) return k;
  return 'khac';
}
/** Quy tắc của người dùng được ưu tiên hơn đoán tự động. */
export function classify(dir: Dir, text: string, rules: Rule[] = []): string {
  const s = noAccent(text);
  for (const r of rules) {
    if (r.t && r.t !== dir) continue;
    const kw = noAccent(r.kw).trim();
    if (kw && s.includes(kw)) return r.c;
  }
  return guessCat(dir, text);
}

/* ---------- tổng hợp ---------- */
export function monthTotals(tx: Tx[], ym: string) {
  let i = 0, o = 0, n = 0;
  for (const t of tx) if (t.d.startsWith(ym)) { if (t.t === 'in') i += t.v; else o += t.v; n++; }
  return { in: i, out: o, net: i - o, count: n };
}
export function catTotals(tx: Tx[], from: string, to: string, dir: Dir = 'out') {
  const m: Record<string, number> = {};
  for (const t of tx) if (t.t === dir && t.d >= from && t.d <= to) m[t.c] = (m[t.c] || 0) + t.v;
  return m;
}
export function monthlySeries(tx: Tx[], endYm: string, n: number) {
  return Array.from({ length: n }, (_, i) => {
    const ym = addMonths(endYm, i - (n - 1));
    const t = monthTotals(tx, ym);
    return { ym, in: t.in, out: t.out };
  });
}

/* ---------- khoản định kỳ ---------- */
export function occurrences(r: Rec, until: string): string[] {
  const out: string[] = [];
  const [sy, sm, sd] = r.start.split('-').map(Number);
  if (r.freq === 'month') {
    let y = sy, m = sm;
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

/** Dự báo thu chi đến cuối tháng: đã phát sinh + nhịp chi 14 ngày gần nhất (không tính khoản định kỳ) + định kỳ còn lại trong tháng. */
export function forecastMonth(tx: Tx[], recs: Rec[], today: string) {
  const [y, m, day] = today.split('-').map(Number);
  const days = dim(y, m);
  const ym = today.slice(0, 7);
  const monthEnd = `${ym}-${p2(days)}`;
  let spent = 0, earned = 0;
  for (const t of tx) if (t.d.startsWith(ym) && t.d <= today) { if (t.t === 'out') spent += t.v; else earned += t.v; }
  const win = Math.min(14, day);
  const from = addDays(today, -(win - 1));
  let base = 0;
  for (const t of tx) if (t.t === 'out' && !t.r && t.d >= from && t.d <= today && t.d.startsWith(ym)) base += t.v;
  const daily = base / win;
  let pendOut = 0, pendIn = 0;
  for (const r of recs) {
    for (const d of occurrences(r, monthEnd)) {
      if (d > today && d.startsWith(ym) && !r.done.includes(d)) { if (r.t === 'out') pendOut += r.v; else pendIn += r.v; }
    }
  }
  const remaining = days - day;
  return { spent, earned, daily, remaining, pendOut, pendIn, projectedOut: Math.round(spent + daily * remaining + pendOut), projectedIn: Math.round(earned + pendIn) };
}

/** Hôm nay còn tiêu được bao nhiêu để không vượt ngân sách tháng (tính cả hôm nay). */
export function dailyAllowance(budgetTotal: number, spent: number, today: string): number | null {
  if (!(budgetTotal > 0)) return null;
  const [y, m, day] = today.split('-').map(Number);
  const left = dim(y, m) - day + 1;
  return Math.round((budgetTotal - spent) / left);
}

export type BudgetAlert = { c: string; spent: number; limit: number; pct: number; level: 'ok' | 'warn' | 'over' };
export function budgetAlerts(bud: Record<string, number>, spentByCat: Record<string, number>): BudgetAlert[] {
  return Object.entries(bud)
    .filter(([, limit]) => limit > 0)
    .map(([c, limit]) => {
      const spent = spentByCat[c] || 0;
      const pct = (spent / limit) * 100;
      return { c, spent, limit, pct, level: (pct >= 100 ? 'over' : pct >= 80 ? 'warn' : 'ok') as BudgetAlert['level'] };
    })
    .sort((a, b) => b.pct - a.pct);
}

/* ---------- phát hiện khoản định kỳ từ lịch sử ---------- */
export type RecSuggestion = { key: string; name: string; v: number; t: Dir; c: string; freq: 'month' | 'week'; day: number; count: number; last: string };
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); const k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
export const noteKey = (n: string) => noAccent(n).replace(/[^a-z0-9 ]+/g, ' ').trim().split(/\s+/).filter((w) => w && !/^\d+$/.test(w)).slice(0, 3).join(' ');

export function detectRecurring(tx: Tx[], recs: Rec[]): RecSuggestion[] {
  const known = recs.map((r) => noteKey(r.n)).filter(Boolean);
  const groups = new Map<string, Tx[]>();
  for (const t of tx) {
    if (t.r) continue;
    const k = noteKey(t.n);
    if (k.length < 3) continue;
    const g = groups.get(t.t + '|' + k) || [];
    g.push(t);
    groups.set(t.t + '|' + k, g);
  }
  const out: RecSuggestion[] = [];
  for (const [gk, list] of groups) {
    if (list.length < 3) continue;
    const key = gk.split('|')[1];
    if (known.some((k) => k === key || k.includes(key) || key.includes(k))) continue;
    const L = [...list].sort((a, b) => (a.d < b.d ? -1 : 1));
    const vals = L.map((t) => t.v);
    const mv = median(vals);
    if (vals.filter((v) => Math.abs(v - mv) <= mv * 0.15).length < Math.ceil(vals.length * 0.8)) continue;
    const gaps = L.slice(1).map((t, i) => daysBetween(L[i].d, t.d));
    const mg = median(gaps);
    const share = (lo: number, hi: number) => gaps.filter((g) => g >= lo && g <= hi).length / gaps.length;
    const last = L[L.length - 1];
    const lastDate = new Date(last.d + 'T00:00:00Z');
    if (mg >= 26 && mg <= 35 && share(24, 38) >= 0.7) {
      out.push({ key, name: last.n.slice(0, 40), v: Math.round(mv), t: last.t, c: last.c, freq: 'month', day: lastDate.getUTCDate(), count: L.length, last: last.d });
    } else if (mg >= 6 && mg <= 8 && share(5, 9) >= 0.7) {
      out.push({ key, name: last.n.slice(0, 40), v: Math.round(mv), t: last.t, c: last.c, freq: 'week', day: lastDate.getUTCDay(), count: L.length, last: last.d });
    }
  }
  return out.sort((a, b) => b.count - a.count);
}

/* ---------- nhắc hạn ---------- */
export type Reminder = { kind: 'rec' | 'debt'; label: string; d: string; v: number; t: Dir; overdue: boolean; days: number };
export function reminders(recs: Rec[], debts: Debt[], today: string, horizon = 7): Reminder[] {
  const out: Reminder[] = [];
  const end = addDays(today, horizon);
  for (const r of recs) {
    for (const d of occurrences(r, end)) {
      if (r.done.includes(d) || d < addDays(today, -60)) continue;
      out.push({ kind: 'rec', label: r.n, d, v: r.v, t: r.t, overdue: d < today, days: daysBetween(today, d) });
    }
  }
  for (const x of debts) {
    if (x.paid) continue;
    const age = daysBetween(x.d, today);
    if (age >= 30) out.push({ kind: 'debt', label: x.who + (x.dir === 'owe' ? ' (bạn nợ)' : ' (nợ bạn)'), d: x.d, v: x.v, t: x.dir === 'owe' ? 'out' : 'in', overdue: true, days: -age });
  }
  return out.sort((a, b) => a.days - b.days);
}

/* ---------- mục tiêu tiết kiệm ---------- */
export function goalPlan(g: Goal, today: string) {
  const saved = g.dep.reduce((a, x) => a + x.v, 0);
  const remaining = Math.max(0, g.target - saved);
  const left = g.due ? daysBetween(today, g.due) : null;
  const monthsLeft = left === null ? null : Math.max(0, Math.ceil(left / 30.44));
  const monthlyNeeded = remaining === 0 ? 0 : monthsLeft && monthsLeft > 0 ? Math.ceil(remaining / monthsLeft) : null;
  const from = addDays(today, -90);
  const recent = g.dep.filter((x) => x.d >= from && x.d <= today).reduce((a, x) => a + x.v, 0);
  const avgMonthly = recent / 3;
  let eta: string | null = null;
  if (remaining > 0 && avgMonthly > 0) eta = addDays(today, Math.ceil((remaining / avgMonthly) * 30.44));
  const status: 'done' | 'overdue' | 'ontrack' | 'behind' | 'nodue' =
    remaining === 0 ? 'done' : left === null ? 'nodue' : left < 0 ? 'overdue' : monthlyNeeded !== null && avgMonthly >= monthlyNeeded ? 'ontrack' : 'behind';
  return { saved, remaining, pct: g.target > 0 ? Math.min(100, (saved / g.target) * 100) : 0, monthsLeft, monthlyNeeded, avgMonthly, eta, status };
}

/* ---------- máy tính trả nợ ---------- */
export type DebtIn = { name: string; bal: number; apr: number; min: number };
export function debtPlan(debts: DebtIn[], extra: number, strategy: 'snowball' | 'avalanche') {
  const ds = debts.filter((d) => d.bal > 0).map((d) => ({ ...d }));
  const budget = ds.reduce((a, d) => a + d.min, 0) + Math.max(0, extra);
  const payoff: { name: string; month: number }[] = [];
  let months = 0, interest = 0, paid = 0;
  while (ds.some((d) => d.bal > 0.5) && months < 600) {
    months++;
    for (const d of ds) if (d.bal > 0) { const i = (d.bal * d.apr) / 1200; d.bal += i; interest += i; }
    let pool = budget;
    for (const d of ds) if (d.bal > 0) { const p = Math.min(d.bal, d.min, pool); d.bal -= p; pool -= p; paid += p; }
    const order = ds.filter((d) => d.bal > 0.5).sort((a, b) => (strategy === 'snowball' ? a.bal - b.bal : b.apr - a.apr || a.bal - b.bal));
    for (const d of order) { if (pool <= 0) break; const p = Math.min(d.bal, pool); d.bal -= p; pool -= p; paid += p; }
    for (const d of ds) if (d.bal <= 0.5 && d.bal > -1 && !payoff.some((x) => x.name === d.name)) { d.bal = 0; payoff.push({ name: d.name, month: months }); }
  }
  return { months, interest: Math.round(interest), paid: Math.round(paid), payoff, ok: months < 600 && !ds.some((d) => d.bal > 0.5) };
}

/* ---------- chia tiền nhóm ---------- */
export type SplitExp = { payer: string; v: number; for: string[] };
export function splitBill(people: string[], exps: SplitExp[]) {
  const bal: Record<string, number> = Object.fromEntries(people.map((p) => [p, 0]));
  for (const e of exps) {
    const who = e.for.filter((p) => p in bal);
    if (!(e.v > 0) || !who.length || !(e.payer in bal)) continue;
    bal[e.payer] += e.v;
    const base = Math.floor(e.v / who.length);
    let rest = e.v - base * who.length;
    for (const p of who) { bal[p] -= base + (rest > 0 ? 1 : 0); if (rest > 0) rest--; }
  }
  const cred = Object.entries(bal).filter(([, v]) => v > 0).map(([p, v]) => ({ p, v })).sort((a, b) => b.v - a.v);
  const debt = Object.entries(bal).filter(([, v]) => v < 0).map(([p, v]) => ({ p, v: -v })).sort((a, b) => b.v - a.v);
  const pay: { from: string; to: string; v: number }[] = [];
  let i = 0, j = 0;
  while (i < debt.length && j < cred.length) {
    const x = Math.min(debt[i].v, cred[j].v);
    if (x > 0) pay.push({ from: debt[i].p, to: cred[j].p, v: x });
    debt[i].v -= x; cred[j].v -= x;
    if (debt[i].v === 0) i++;
    if (cred[j].v === 0) j++;
  }
  return { balances: bal, payments: pay };
}

/* ---------- nhập nhanh bằng câu ---------- */
export function parseQuickAdd(text: string, today: string, rules: Rule[] = []): { t: Dir; v: number; n: string; d: string; c: string } | null {
  const raw = text.trim();
  if (!raw) return null;
  let toks = raw.split(/\s+/);
  let t: Dir = 'out';
  const first = noAccent(toks[0]);
  if (['thu', 'nhan', '+'].includes(first)) { t = 'in'; toks = toks.slice(1); }
  else if (['chi', 'mua', 'tieu', '-'].includes(first)) toks = toks.slice(1);
  let d = today;
  const lower = noAccent(toks.join(' '));
  if (/\bhom qua\b/.test(lower)) { d = addDays(today, -1); toks = toks.filter((x, i, a) => !(noAccent(x) === 'hom' && noAccent(a[i + 1] || '') === 'qua') && !(noAccent(x) === 'qua' && noAccent(a[i - 1] || '') === 'hom')); }
  else if (/\bhom kia\b/.test(lower)) { d = addDays(today, -2); toks = toks.filter((x, i, a) => !(noAccent(x) === 'hom' && noAccent(a[i + 1] || '') === 'kia') && !(noAccent(x) === 'kia' && noAccent(a[i - 1] || '') === 'hom')); }
  const di = toks.findIndex((x) => /^\d{1,2}\/\d{1,2}(\/\d{2,4})?$/.test(x));
  if (di >= 0) {
    const [dd, mm, yy] = toks[di].split('/').map(Number);
    const y = yy ? (yy < 100 ? 2000 + yy : yy) : Number(today.slice(0, 4));
    if (dd >= 1 && dd <= 31 && mm >= 1 && mm <= 12) d = `${y}-${p2(mm)}-${p2(dd)}`;
    toks.splice(di, 1);
  }
  let best = -1, bestV = NaN, hasUnit = false;
  toks.forEach((x, i) => {
    const v = parseMoney(x);
    if (!Number.isFinite(v)) return;
    const unit = /[a-zà-ỹ]+$/i.test(x);
    if (unit && (!hasUnit || v > bestV)) { best = i; bestV = v; hasUnit = true; }
    else if (!unit && !hasUnit && v >= 1000 && (best < 0 || v > bestV)) { best = i; bestV = v; }
  });
  if (best < 0 || !(bestV > 0)) return null;
  toks.splice(best, 1);
  const n = toks.join(' ').trim() || (t === 'in' ? 'Thu nhập' : 'Chi tiêu');
  return { t, v: bestV, n: n.slice(0, 80), d, c: classify(t, n, rules) };
}

/* ---------- sao kê CSV ---------- */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '');
  const first = src.split(/\r?\n/).find((l) => l.trim()) || '';
  const delim = [',', ';', '\t'].map((d) => [d, first.split(d).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = [];
  let row: string[] = [], cur = '', q = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (q) {
      if (ch === '"') { if (src[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && src[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some((c) => c.trim())) rows.push(row); row = []; }
    else cur += ch;
  }
  row.push(cur);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

export function parseDateLoose(s: string): string | null {
  const t = s.trim();
  let m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(t);
  if (m) return `${m[1]}-${p2(+m[2])}-${p2(+m[3])}`;
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/.exec(t);
  if (m) { const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; if (+m[1] > 31 || +m[2] > 12) return null; return `${y}-${p2(+m[2])}-${p2(+m[1])}`; }
  return null;
}

export type StatementResult = { items: { d: string; t: Dir; v: number; n: string; key: string }[]; skipped: number; found: { date: boolean; desc: boolean; amount: boolean } };
export function mapStatement(rows: string[][]): StatementResult {
  const empty: StatementResult = { items: [], skipped: 0, found: { date: false, desc: false, amount: false } };
  if (rows.length < 2) return empty;
  const hi = rows.findIndex((r) => r.filter((c) => /[a-zA-ZÀ-ỹ]/.test(c)).length >= 2 && r.some((c) => /ngay|date|so tien|amount|debit|credit|ghi no|ghi co|noi dung|description/.test(noAccent(c))));
  if (hi < 0) return empty;
  const head = rows[hi].map((c) => noAccent(c).trim());
  const find = (re: RegExp) => head.findIndex((h) => re.test(h));
  const cDate = find(/ngay|date|thoi gian|^time/);
  const cDesc = find(/noi dung|dien giai|mo ta|description|detail|narrative|chi tiet|remark/);
  const cDebit = find(/ghi no|debit|rut|chi ra|tien ra|withdraw/);
  const cCredit = find(/ghi co|credit|nap|thu vao|tien vao|deposit/);
  const cAmt = find(/^(so tien|amount|gia tri|so tien giao dich)/);
  const found = { date: cDate >= 0, desc: cDesc >= 0, amount: cAmt >= 0 || cDebit >= 0 || cCredit >= 0 };
  if (!found.date || !found.amount) return { ...empty, found };
  const items: StatementResult['items'] = [];
  let skipped = 0;
  for (const r of rows.slice(hi + 1)) {
    const d = parseDateLoose(r[cDate] || '');
    let v = NaN, t: Dir = 'out';
    if (cDebit >= 0 || cCredit >= 0) {
      const dv = cDebit >= 0 ? parseAmount(r[cDebit] || '') : NaN;
      const cv = cCredit >= 0 ? parseAmount(r[cCredit] || '') : NaN;
      if (Number.isFinite(cv) && Math.abs(cv) > 0) { v = Math.abs(cv); t = 'in'; }
      else if (Number.isFinite(dv) && Math.abs(dv) > 0) { v = Math.abs(dv); t = 'out'; }
    } else {
      const a = parseAmount(r[cAmt] || '');
      if (Number.isFinite(a) && a !== 0) { v = Math.abs(a); t = a < 0 ? 'out' : 'in'; }
    }
    if (!d || !Number.isFinite(v) || v <= 0) { skipped++; continue; }
    const n = (cDesc >= 0 ? r[cDesc] || '' : '').replace(/\s+/g, ' ').trim().slice(0, 80) || (t === 'in' ? 'Thu nhập' : 'Chi tiêu');
    items.push({ d, t, v: Math.round(v), n, key: `csv:${hashStr(`${d}|${t}|${Math.round(v)}|${n}`)}` });
  }
  return { items, skipped, found };
}

/* ---------- báo cáo ---------- */
export type PeriodKind = 'month' | 'quarter' | 'year';
export function periodRange(kind: PeriodKind, anchor: string) {
  const [y, m] = anchor.split('-').map(Number);
  if (kind === 'month') return { from: `${y}-${p2(m)}-01`, to: `${y}-${p2(m)}-${p2(dim(y, m))}`, label: `${p2(m)}/${y}` };
  if (kind === 'quarter') {
    const q = Math.floor((m - 1) / 3);
    const sm = q * 3 + 1, em = sm + 2;
    return { from: `${y}-${p2(sm)}-01`, to: `${y}-${p2(em)}-${p2(dim(y, em))}`, label: `Q${q + 1}/${y}` };
  }
  return { from: `${y}-01-01`, to: `${y}-12-31`, label: String(y) };
}
export function shiftPeriod(kind: PeriodKind, anchor: string, n: number) {
  const ym = anchor.slice(0, 7);
  return addMonths(ym, n * (kind === 'month' ? 1 : kind === 'quarter' ? 3 : 12)) + '-01';
}
export function summarize(tx: Tx[], from: string, to: string) {
  let inc = 0, out = 0, biggest: Tx | null = null;
  const byCat: Record<string, number> = {};
  const byNote = new Map<string, { n: string; v: number; c: number }>();
  const days = new Set<string>();
  for (const t of tx) {
    if (t.d < from || t.d > to) continue;
    if (t.t === 'in') { inc += t.v; continue; }
    out += t.v;
    byCat[t.c] = (byCat[t.c] || 0) + t.v;
    days.add(t.d);
    if (!biggest || t.v > biggest.v) biggest = t;
    const k = noteKey(t.n) || 'khac';
    const e = byNote.get(k) || { n: t.n, v: 0, c: 0 };
    e.v += t.v; e.c++; byNote.set(k, e);
  }
  const span = Math.max(1, daysBetween(from, to) + 1);
  return {
    in: inc, out, net: inc - out, byCat, biggest,
    top: [...byNote.values()].sort((a, b) => b.v - a.v).slice(0, 5),
    spendDays: days.size, avgPerDay: out / span, saveRate: inc > 0 ? ((inc - out) / inc) * 100 : null,
  };
}
export const pctChange = (cur: number, prev: number): number | null => (prev > 0 ? ((cur - prev) / prev) * 100 : null);

/* ---------- ví, tài sản ròng ---------- */
export function walletBalances(wallets: Wallet[], tx: Tx[], meta: Meta, xfers: Xfer[], defId: string) {
  const bal: Record<string, number> = {};
  for (const w of wallets) bal[w.id] = w.open;
  for (const t of tx) {
    const id = meta[t.id]?.w && bal[meta[t.id].w!] !== undefined ? meta[t.id].w! : defId;
    const w = wallets.find((x) => x.id === id);
    if (!w || w.cur !== 'VND') continue;
    bal[id] += t.t === 'in' ? t.v : -t.v;
  }
  for (const x of xfers) {
    if (bal[x.from] !== undefined) bal[x.from] -= x.v;
    if (bal[x.to] !== undefined) bal[x.to] += x.vTo;
  }
  return bal;
}
export function netWorth(wallets: Wallet[], bal: Record<string, number>, goals: Goal[], debts: Debt[]) {
  const toVnd = (w: Wallet, v: number) => (w.cur === 'VND' ? v : v * (w.rate || 0));
  const cash = wallets.reduce((a, w) => a + toVnd(w, bal[w.id] || 0), 0);
  const saved = goals.reduce((a, g) => a + g.dep.reduce((s, x) => s + x.v, 0), 0);
  const lent = debts.filter((d) => !d.paid && d.dir === 'lent').reduce((a, d) => a + d.v, 0);
  const owe = debts.filter((d) => !d.paid && d.dir === 'owe').reduce((a, d) => a + d.v, 0);
  return { cash, saved, lent, owe, total: cash + saved + lent - owe };
}

/* ---------- xuất ---------- */
export function toCsv(rows: (string | number)[][]): string {
  const esc = (v: string | number) => { const s = String(v); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return '\uFEFF' + rows.map((r) => r.map(esc).join(',')).join('\n');
}
