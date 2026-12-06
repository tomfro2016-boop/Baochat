'use client';

import { useState } from 'react';
import { Copy, RefreshCw } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { Row, In, fmt, num } from './kit';

const copy = (t: string) => navigator.clipboard?.writeText(t).catch(() => {});

function Base() {
  const { tr } = useApp();
  const [v, setV] = useState('255');
  const [b, setB] = useState(10);
  let n: bigint | null = null;
  try {
    const s = v.trim().toLowerCase();
    if (s && [...s].every((c) => parseInt(c, 36) < b)) {
      n = 0n;
      for (const c of s) n = n * BigInt(b) + BigInt(parseInt(c, 36));
    }
  } catch { n = null; }
  return (
    <Section title={tr('Đổi hệ cơ số', 'Number base converter')} hint={tr('Nhị phân, bát phân, thập phân, thập lục phân; số lớn vẫn chính xác.', 'Binary, octal, decimal, hex; big numbers stay exact.')}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input className="input !w-48 font-mono" value={v} onChange={(e) => setV(e.target.value)} />
        <div className="seg">{[2, 8, 10, 16].map((x) => <button key={x} aria-pressed={b === x} onClick={() => setB(x)}>{x}</button>)}</div>
      </div>
      {n === null ? <p className="text-sm text-danger">{tr('Giá trị không hợp lệ cho hệ này.', 'Invalid value for this base.')}</p> : [2, 8, 10, 16].map((x) => <Row key={x} label={x === 2 ? tr('Nhị phân', 'Binary') : x === 8 ? tr('Bát phân', 'Octal') : x === 10 ? tr('Thập phân', 'Decimal') : 'Hex'} value={n!.toString(x).toUpperCase()} />)}
    </Section>
  );
}

const ROM: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
function Roman() {
  const { tr } = useApp();
  const [n, setN] = useState('2026');
  const [r, setR] = useState('MMXXVI');
  const toR = (x: number) => { let o = ''; for (const [v, s] of ROM) while (x >= v) { o += s; x -= v; } return o; };
  const fromR = (s: string) => {
    const t = s.toUpperCase().replace(/\s/g, '');
    if (!/^[MDCLXVI]+$/.test(t)) return NaN;
    let i = 0, tot = 0;
    for (const [v, sym] of ROM) while (t.startsWith(sym, i)) { tot += v; i += sym.length; }
    return i === t.length && toR(tot) === t ? tot : NaN;
  };
  const x = Math.round(num(n));
  const back = fromR(r);
  return (
    <Section title={tr('Số La Mã', 'Roman numerals')} hint={tr('Từ 1 đến 3999.', '1 to 3999.')}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><In label={tr('Số thường', 'Number')} value={n} onChange={setN} /><p className="mt-2 font-display text-3xl">{x >= 1 && x <= 3999 ? toR(x) : '—'}</p></div>
        <div><label className="block"><span className="label">{tr('Số La Mã', 'Roman')}</span><input className="input font-mono uppercase" value={r} onChange={(e) => setR(e.target.value)} /></label><p className="mt-2 font-display text-3xl">{Number.isFinite(back) ? back : '—'}</p></div>
      </div>
    </Section>
  );
}

function Interest() {
  const { tr } = useApp();
  const [p, setP] = useState('50000000');
  const [add, setAdd] = useState('2000000');
  const [r, setR] = useState('6');
  const [yrs, setYrs] = useState('10');
  const P = num(p), A = num(add), mr = num(r) / 100 / 12, N = Math.round(num(yrs) * 12);
  let bal = P;
  const rows: { y: number; v: number }[] = [];
  for (let i = 1; i <= Math.min(N, 600); i++) { bal = bal * (1 + mr) + A; if (i % 12 === 0) rows.push({ y: i / 12, v: bal }); }
  const paid = P + A * Math.min(N, 600);
  // Mục tiêu tiết kiệm: cần góp bao nhiêu mỗi tháng
  const [goal, setGoal] = useState('500000000');
  const G = num(goal);
  const need = N > 0 ? (mr > 0 ? ((G - P * Math.pow(1 + mr, N)) * mr) / (Math.pow(1 + mr, N) - 1) : (G - P) / N) : 0;
  const max = Math.max(1, ...rows.map((x) => x.v));
  return (
    <Section title={tr('Lãi kép và mục tiêu tiết kiệm', 'Compound interest & savings goal')} hint={tr('Giả định lãi suất cố định, ghép lãi hằng tháng, chưa tính lạm phát hay thuế. Chỉ là ước tính.', 'Fixed rate, monthly compounding, no inflation or tax. Estimate only.')}>
      <div className="grid gap-3 sm:grid-cols-4"><In label={tr('Vốn ban đầu', 'Initial')} value={p} onChange={setP} /><In label={tr('Góp mỗi tháng', 'Monthly')} value={add} onChange={setAdd} /><In label={tr('Lãi/năm', 'Rate/yr')} value={r} onChange={setR} suffix="%" /><In label={tr('Số năm', 'Years')} value={yrs} onChange={setYrs} /></div>
      <div className="mt-3"><Row label={tr('Số tiền cuối kỳ', 'Final amount')} value={fmt(bal)} /><Row label={tr('Tổng bạn bỏ ra', 'You contributed')} value={fmt(paid)} /><Row label={tr('Tiền lãi', 'Interest earned')} value={fmt(bal - paid)} /></div>
      {rows.length > 0 && <div className="mt-3 flex h-24 items-end gap-1">{rows.slice(0, 40).map((x) => <div key={x.y} className="flex-1 rounded-t bg-primary/70" style={{ height: `${(x.v / max) * 100}%` }} title={`${x.y}: ${fmt(x.v)}`} />)}</div>}
      <div className="mt-5 border-t border-line pt-4"><div className="grid gap-3 sm:grid-cols-2"><In label={tr('Mục tiêu muốn đạt', 'Target')} value={goal} onChange={setGoal} /></div><div className="mt-2"><Row label={tr(`Cần góp mỗi tháng trong ${yrs} năm`, `Monthly needed for ${yrs} years`)} value={need > 0 ? fmt(need) : tr('Đã đạt mục tiêu', 'Already reached')} /></div></div>
    </Section>
  );
}

function Gen() {
  const { tr } = useApp();
  const [ids, setIds] = useState<string[]>([]);
  const gen = () => setIds(Array.from({ length: 5 }, () => crypto.randomUUID()));
  const WORDS = 'mùa thu lá vàng rơi trên con đường làng quen thuộc nắng sớm chiếu qua khung cửa sổ gió nhẹ thổi mang theo hương lúa chín người nông dân cần mẫn ra đồng buổi sáng trẻ em cười vang sân trường cây phượng đỏ rực góc phố ly cà phê nóng sách cũ thư viện yên tĩnh dòng sông lững lờ trôi chiều xuống hoàng hôn nhuộm tím bầu trời'.split(' ');
  const [lorem, setLorem] = useState('');
  const mk = () => { const para = () => Array.from({ length: 5 }, () => { const n = 8 + Math.floor(Math.random() * 8); const s = Array.from({ length: n }, () => WORDS[Math.floor(Math.random() * WORDS.length)]).join(' '); return s[0].toUpperCase() + s.slice(1) + '.'; }).join(' '); setLorem(Array.from({ length: 3 }, para).join('\n\n')); };
  return (
    <>
      <Section title={tr('Tạo UUID', 'UUID generator')}>
        <button className="btn-primary !h-9" onClick={gen}><RefreshCw size={14} /> {tr('Tạo 5 mã', 'Generate 5')}</button>
        <ul className="mt-3 space-y-1 font-mono text-xs">{ids.map((i) => <li key={i} className="flex items-center justify-between rounded-lg border border-line px-3 py-1.5">{i}<button className="icon-btn !h-6 !w-6" onClick={() => copy(i)} aria-label="copy"><Copy size={12} /></button></li>)}</ul>
      </Section>
      <Section title={tr('Văn bản mẫu tiếng Việt', 'Vietnamese placeholder text')} hint={tr('Dùng để điền thử vào thiết kế, không có nghĩa thực.', 'Filler text for mockups; not meaningful.')}>
        <button className="btn-primary !h-9" onClick={mk}>{tr('Tạo 3 đoạn', 'Generate 3 paragraphs')}</button>
        {lorem && <div className="relative mt-3"><p className="whitespace-pre-wrap rounded-xl border border-line bg-surface2 p-3 text-sm">{lorem}</p><button className="icon-btn absolute right-2 top-2" onClick={() => copy(lorem)} aria-label="copy"><Copy size={13} /></button></div>}
      </Section>
    </>
  );
}

const MORSE: Record<string, string> = { a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..', '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.' };
const strip = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd');
function Cipher() {
  const { tr } = useApp();
  const [t, setT] = useState('Xin chao Baochat');
  const [shift, setShift] = useState(3);
  const morse = strip(t).toLowerCase().split('').map((c) => (c === ' ' ? '/' : MORSE[c] ?? '')).filter(Boolean).join(' ');
  const rev = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]));
  const [m, setM] = useState('.... .. / -... .- --- -.-. .... .- -');
  const unmorse = m.trim().split(' ').map((x) => (x === '/' ? ' ' : rev[x] ?? '?')).join('');
  const caesar = (s: string, k: number) => s.replace(/[a-z]/gi, (ch) => { const base = ch <= 'Z' ? 65 : 97; return String.fromCharCode(((ch.charCodeAt(0) - base + k + 26 * 10) % 26) + base); });
  return (
    <>
      <Section title={tr('Mã Morse', 'Morse code')} hint={tr('Chữ có dấu được bỏ dấu trước khi mã hóa.', 'Accents are stripped before encoding.')}>
        <input className="input mb-2" value={t} onChange={(e) => setT(e.target.value)} />
        <p className="break-all rounded-xl border border-line bg-surface2 p-3 font-mono text-sm">{morse || '—'}</p>
        <input className="input mb-2 mt-4 font-mono" value={m} onChange={(e) => setM(e.target.value)} placeholder={tr('Dán mã Morse (cách nhau bằng dấu cách, / là khoảng trống)', 'Paste Morse')} />
        <p className="rounded-xl border border-line bg-surface2 p-3 font-mono text-sm uppercase">{unmorse || '—'}</p>
      </Section>
      <Section title={tr('Mật mã Caesar', 'Caesar cipher')} hint={tr('Chỉ là trò giải trí, không dùng để bảo mật thật.', 'For fun only, not real security.')}>
        <div className="mb-3 flex items-center gap-3 text-sm"><span className="text-muted">{tr('Dịch', 'Shift')} {shift}</span><input type="range" min={1} max={25} value={shift} onChange={(e) => setShift(Number(e.target.value))} className="flex-1 accent-[rgb(var(--primary))]" /></div>
        <Row label={tr('Mã hóa', 'Encoded')} value={caesar(strip(t), shift)} />
        <Row label={tr('Giải mã ô trên', 'Decode input')} value={caesar(t, -shift)} />
      </Section>
    </>
  );
}

const FANCY: [string, (c: string) => string][] = [
  ['𝐁𝐨𝐥𝐝', (c) => map(c, 0x1d400, 0x1d41a)], ['𝘐𝘵𝘢𝘭𝘪𝘤', (c) => map(c, 0x1d608, 0x1d622)], ['𝓢𝓬𝓻𝓲𝓹𝓽', (c) => map(c, 0x1d4d0, 0x1d4ea)], ['𝔊𝔬𝔱𝔥𝔦𝔠', (c) => map(c, 0x1d504, 0x1d51e)],
  ['𝙼𝚘𝚗𝚘', (c) => map(c, 0x1d670, 0x1d68a)], ['Ｆｕｌｌｗｉｄｔｈ', (c) => (c >= '!' && c <= '~' ? String.fromCharCode(c.charCodeAt(0) + 0xfee0) : c)],
  ['Ⓑⓤⓑⓑⓛⓔ', (c) => (/[A-Z]/.test(c) ? String.fromCodePoint(0x24b6 + c.charCodeAt(0) - 65) : /[a-z]/.test(c) ? String.fromCodePoint(0x24d0 + c.charCodeAt(0) - 97) : c)],
];
function map(c: string, up: number, lo: number) {
  if (/[A-Z]/.test(c)) return String.fromCodePoint(up + c.charCodeAt(0) - 65);
  if (/[a-z]/.test(c)) return String.fromCodePoint(lo + c.charCodeAt(0) - 97);
  return c;
}
const SYMS = '← → ↑ ↓ ↔ ⇒ ⇔ ★ ☆ ♥ ♡ ♪ ♫ ✓ ✗ ✔ ✘ • ◦ ▪ ▫ ■ □ ● ○ ◆ ◇ ※ § ¶ © ® ™ ° ± × ÷ ≠ ≈ ≤ ≥ ∞ √ ∑ π Ω µ € £ ¥ ₫ ¢ ‰ ‱ ½ ⅓ ¼ ¾ ² ³ ☀ ☁ ☂ ☎ ✉ ✂ ✈ ☺ ☻'.split(' ');
function Fancy() {
  const { tr } = useApp();
  const [t, setT] = useState('Baochat');
  const [c, setC] = useState('');
  return (
    <>
      <Section title={tr('Chữ kiểu đẹp', 'Fancy text')} hint={tr('Chữ Unicode để dán vào bio, tên hiển thị. Chữ có dấu tiếng Việt sẽ không đổi kiểu.', 'Unicode styles for bios. Vietnamese accents are not converted.')}>
        <input className="input mb-3" value={t} onChange={(e) => setT(e.target.value)} />
        <div className="grid gap-2 sm:grid-cols-2">{FANCY.map(([name, fn]) => { const o = [...t].map(fn).join(''); return <button key={name} className="card flex items-center justify-between gap-2 p-3 text-left" onClick={() => copy(o)}><span className="break-all text-lg">{o || '—'}</span><Copy size={13} className="shrink-0 text-muted" /></button>; })}</div>
      </Section>
      <Section title={tr('Bảng ký tự đặc biệt', 'Symbol picker')} hint={tr('Bấm để chép.', 'Click to copy.')}>
        <div className="grid grid-cols-8 gap-1 sm:grid-cols-12">{SYMS.map((s) => <button key={s} className="grid h-9 place-items-center rounded-lg border border-line bg-surface text-lg active:scale-90" onClick={() => { copy(s); setC(s); }}>{s}</button>)}</div>
        {c && <p className="mt-2 text-xs text-muted">{tr('Đã chép', 'Copied')}: {c}</p>}
      </Section>
    </>
  );
}

function Css() {
  const { tr } = useApp();
  const [a, setA] = useState('#C2562E');
  const [b, setB] = useState('#E0A030');
  const [ang, setAng] = useState(135);
  const [px, setPx] = useState('24');
  const [w, setW] = useState('1920');
  const [h, setH] = useState('1080');
  const css = `linear-gradient(${ang}deg, ${a}, ${b})`;
  const g = (x: number, y: number): number => (y ? g(y, x % y) : x);
  const W = Math.round(num(w)), H = Math.round(num(h)), d = W > 0 && H > 0 ? g(W, H) : 1;
  return (
    <>
      <Section title={tr('Tạo gradient CSS', 'CSS gradient')}>
        <div className="h-24 rounded-xl border border-line" style={{ background: css }} />
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm"><input type="color" value={a} onChange={(e) => setA(e.target.value)} className="h-9 w-9 rounded border border-line" /><input type="color" value={b} onChange={(e) => setB(e.target.value)} className="h-9 w-9 rounded border border-line" /><span className="text-muted">{ang}°</span><input type="range" min={0} max={360} value={ang} onChange={(e) => setAng(Number(e.target.value))} className="min-w-[8rem] flex-1 accent-[rgb(var(--primary))]" /></div>
        <button className="chip mt-3 font-mono" onClick={() => copy(`background: ${css};`)}>background: {css}; <Copy size={11} /></button>
      </Section>
      <Section title={tr('Đổi px ↔ rem và tỉ lệ khung hình', 'px ↔ rem and aspect ratio')}>
        <div className="grid gap-3 sm:grid-cols-3"><In label="px" value={px} onChange={setPx} /><Row label="rem (16px)" value={fmt(num(px) / 16, 4)} /><Row label="em (16px)" value={fmt(num(px) / 16, 4)} /></div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3"><In label={tr('Rộng', 'Width')} value={w} onChange={setW} /><In label={tr('Cao', 'Height')} value={h} onChange={setH} /><Row label={tr('Tỉ lệ', 'Ratio')} value={W > 0 && H > 0 ? `${W / d}:${H / d}` : '—'} /></div>
      </Section>
    </>
  );
}

export default function NumTools() {
  return (
    <>
      <Base />
      <Roman />
      <Interest />
      <Gen />
      <Cipher />
      <Fancy />
      <Css />
    </>
  );
}
