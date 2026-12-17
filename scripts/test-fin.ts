import assert from 'node:assert/strict';
import * as F from '@/lib/fin';

let n = 0; const ok = (name: string, fn: () => void) => { fn(); n++; console.log('✔', name); };

ok('parseMoney', () => { assert.equal(F.parseMoney('50k'), 50000); assert.equal(F.parseMoney('1,5tr'), 1500000); assert.equal(F.parseMoney('2.000.000'), 2000000); });
ok('parseAmount', () => {
  assert.equal(F.parseAmount('1.234.567'), 1234567); assert.equal(F.parseAmount('1,234,567.50'), 1234567.5);
  assert.equal(F.parseAmount('-50 000'), -50000); assert.equal(F.parseAmount('(500.000)'), -500000); assert.equal(F.parseAmount('1.234.567,89'), 1234567.89);
});
ok('classify + rules', () => {
  assert.equal(F.classify('out', 'Grab Bike'), 'di'); assert.equal(F.classify('in', 'Luong thang 12'), 'luong');
  assert.equal(F.classify('out', 'Ahamove giao hang', [{ id: '1', kw: 'ahamove', c: 'mua' }]), 'mua');
});
ok('quick add', () => {
  const a = F.parseQuickAdd('chi 45k cafe', '2026-12-15')!; assert.deepEqual([a.t, a.v, a.n, a.d, a.c], ['out', 45000, 'cafe', '2026-12-15', 'an']);
  const b = F.parseQuickAdd('thu 8tr lương tháng 12', '2026-12-15')!; assert.deepEqual([b.t, b.v, b.c], ['in', 8000000, 'luong']);
  const c = F.parseQuickAdd('ăn trưa 50k hôm qua', '2026-12-15')!; assert.deepEqual([c.v, c.d, c.n], [50000, '2026-12-14', 'ăn trưa']);
  const d = F.parseQuickAdd('xăng 120000 10/12', '2026-12-15')!; assert.deepEqual([d.v, d.d, d.c], [120000, '2026-12-10', 'di']);
  assert.equal(F.parseQuickAdd('xin chào', '2026-12-15'), null); assert.equal(F.parseQuickAdd('cafe 2 ly', '2026-12-15'), null);
});
ok('csv statement (debit/credit, ;)', () => {
  const csv = 'Ngày giao dịch;Diễn giải;Ghi nợ;Ghi có;Số dư\n15/12/2026;GRAB TRIP;45.000;;955.000\n14/12/2026;LUONG T12;;8.000.000;9.000.000\nxx;bad;1;;\n';
  const r = F.mapStatement(F.parseCsv(csv)); assert.equal(r.items.length, 2); assert.equal(r.skipped, 1);
  assert.deepEqual([r.items[0].t, r.items[0].v, r.items[0].d], ['out', 45000, '2026-12-15']); assert.deepEqual([r.items[1].t, r.items[1].v], ['in', 8000000]);
});
ok('csv statement (single signed amount, quotes)', () => {
  const csv = 'Date,Description,Amount\n2026-12-01,"Shopee, order 1",-250000\n2026-12-02,Salary,"12,000,000"\n';
  const r = F.mapStatement(F.parseCsv(csv)); assert.equal(r.items.length, 2);
  assert.deepEqual([r.items[0].t, r.items[0].v, r.items[0].n], ['out', 250000, 'Shopee, order 1']); assert.deepEqual([r.items[1].t, r.items[1].v], ['in', 12000000]);
});
ok('forecast + allowance + alerts', () => {
  const tx: F.Tx[] = []; let i = 0; const add = (d: string, v: number, r?: string) => tx.push({ id: 'x' + i++, d, t: 'out', c: 'an', v, n: 'an', r });
  for (let d = 1; d <= 10; d++) add(`2026-12-${F.p2(d)}`, 100000);
  const rec: F.Rec = { id: 'r', n: 'Net', v: 200000, t: 'out', c: 'nha', freq: 'month', day: 20, start: '2026-01-20', done: [] };
  const f = F.forecastMonth(tx, [rec], '2026-12-10');
  assert.equal(f.spent, 1000000); assert.equal(f.daily, 100000); assert.equal(f.remaining, 21); assert.equal(f.pendOut, 200000); assert.equal(f.projectedOut, 1000000 + 2100000 + 200000);
  assert.equal(F.dailyAllowance(3000000, 1000000, '2026-12-10'), Math.round(2000000 / 22));
  const al = F.budgetAlerts({ an: 1100000, di: 100 }, { an: 1000000 }); assert.equal(al[0].c, 'an'); assert.equal(al[0].level, 'warn'); assert.equal(al[1].level, 'ok');
});
ok('detect recurring', () => {
  const tx: F.Tx[] = ['2026-09-05', '2026-10-05', '2026-11-04', '2026-12-05'].map((d, i) => ({ id: 'n' + i, d, t: 'out' as const, c: 'vui', v: 79000, n: 'Netflix' }));
  tx.push({ id: 'z', d: '2026-12-01', t: 'out', c: 'an', v: 30000, n: 'Cafe' });
  const s = F.detectRecurring(tx, []); assert.equal(s.length, 1); assert.deepEqual([s[0].freq, s[0].v, s[0].count], ['month', 79000, 4]);
  assert.equal(F.detectRecurring(tx, [{ id: 'r', n: 'Netflix', v: 79000, t: 'out', c: 'vui', freq: 'month', day: 5, start: '2026-01-05', done: [] }]).length, 0);
});
ok('goal plan', () => {
  const g: F.Goal = { id: 'g', n: 'Laptop', target: 12000000, due: '2027-06-15', dep: [{ d: '2026-11-15', v: 1000000 }, { d: '2026-12-10', v: 2000000 }] };
  const p = F.goalPlan(g, '2026-12-15'); assert.equal(p.saved, 3000000); assert.equal(p.remaining, 9000000); assert.equal(p.monthsLeft, 6); assert.equal(p.monthlyNeeded, Math.ceil(9000000 / 6)); assert.equal(p.status, 'behind');
  assert.equal(F.goalPlan({ ...g, dep: [{ d: '2026-12-01', v: 12000000 }] }, '2026-12-15').status, 'done');
});
ok('debt plan: avalanche < snowball interest', () => {
  const debts = [{ name: 'The A', bal: 10000000, apr: 30, min: 500000 }, { name: 'The B', bal: 3000000, apr: 10, min: 200000 }];
  const a = F.debtPlan(debts, 1000000, 'avalanche'), s = F.debtPlan(debts, 1000000, 'snowball');
  assert.ok(a.ok && s.ok); assert.ok(a.interest <= s.interest); assert.equal(a.payoff.length, 2);
  assert.equal(F.debtPlan([{ name: 'X', bal: 1000000, apr: 60, min: 1000 }], 0, 'snowball').ok, false);
});
ok('split bill', () => {
  const r = F.splitBill(['An', 'Binh', 'Chi'], [{ payer: 'An', v: 300000, for: ['An', 'Binh', 'Chi'] }, { payer: 'Binh', v: 100001, for: ['Binh', 'Chi'] }]);
  assert.equal(Object.values(r.balances).reduce((a, b) => a + b, 0), 0);
  const net = Object.fromEntries(Object.keys(r.balances).map((k) => [k, r.balances[k]]));
  for (const p of r.payments) { net[p.from] += p.v; net[p.to] -= p.v; }
  assert.ok(Object.values(net).every((v) => v === 0));
});
ok('periods + summary', () => {
  assert.deepEqual(F.periodRange('quarter', '2026-12-15'), { from: '2026-10-01', to: '2026-12-31', label: 'Q4/2026' });
  assert.equal(F.shiftPeriod('quarter', '2026-12-15', 1), '2027-03-01');
  const tx: F.Tx[] = [{ id: '1', d: '2026-12-02', t: 'in', c: 'luong', v: 10000000, n: 'Luong' }, { id: '2', d: '2026-12-03', t: 'out', c: 'an', v: 2000000, n: 'An uong' }];
  const s = F.summarize(tx, '2026-12-01', '2026-12-31'); assert.equal(s.net, 8000000); assert.equal(s.saveRate, 80); assert.equal(F.pctChange(150, 100), 50);
});
ok('wallets + net worth + reminders', () => {
  const ws: F.Wallet[] = [{ id: 'a', name: 'Tien mat', kind: 'cash', cur: 'VND', open: 1000000, rate: 1 }, { id: 'u', name: 'USD', kind: 'other', cur: 'USD', open: 100, rate: 25000 }];
  const tx: F.Tx[] = [{ id: '1', d: '2026-12-02', t: 'in', c: 'luong', v: 500000, n: 'x' }, { id: '2', d: '2026-12-03', t: 'out', c: 'an', v: 200000, n: 'y' }];
  const b = F.walletBalances(ws, tx, {}, [{ id: 't', d: '2026-12-04', from: 'a', to: 'u', v: 2500000, vTo: 100, n: '' }], 'a');
  assert.deepEqual(b, { a: 1000000 + 500000 - 200000 - 2500000, u: 200 });
  const nw = F.netWorth(ws, b, [], [{ id: 'd', who: 'X', v: 1000000, dir: 'owe', d: '2026-10-01', n: '' }]); assert.equal(nw.total, -1200000 + 200 * 25000 - 1000000);
  const r = F.reminders([{ id: 'r', n: 'Net', v: 1, t: 'out', c: 'nha', freq: 'month', day: 17, start: '2026-01-17', done: [] }], [{ id: 'd', who: 'X', v: 1000000, dir: 'owe', d: '2026-10-01', n: '' }], '2026-12-15', 7);
  assert.ok(r.some((x) => x.kind === 'rec' && x.d === '2026-12-17' && x.days === 2)); assert.ok(r.some((x) => x.kind === 'debt'));
});
console.log(`\n${n} nhóm kiểm thử đạt`);
