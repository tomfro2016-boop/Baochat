'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { ls } from './kit';

/* ---------- 2048 ---------- */
type Grid = number[][];
const empty = (): Grid => Array.from({ length: 4 }, () => [0, 0, 0, 0]);
function addTile(g: Grid): Grid {
  const cells: [number, number][] = [];
  g.forEach((r, i) => r.forEach((v, j) => !v && cells.push([i, j])));
  if (!cells.length) return g;
  const [i, j] = cells[Math.floor(Math.random() * cells.length)];
  const n = g.map((r) => [...r]);
  n[i][j] = Math.random() < 0.9 ? 2 : 4;
  return n;
}
function slide(row: number[]): { row: number[]; gain: number } {
  const a = row.filter(Boolean);
  let gain = 0;
  for (let i = 0; i < a.length - 1; i++) if (a[i] === a[i + 1]) { a[i] *= 2; gain += a[i]; a.splice(i + 1, 1); }
  while (a.length < 4) a.push(0);
  return { row: a, gain };
}
function move(g: Grid, dir: 'l' | 'r' | 'u' | 'd') {
  let gain = 0;
  const get = (i: number) => (dir === 'l' || dir === 'r' ? [...g[i]] : g.map((r) => r[i]));
  const rev = dir === 'r' || dir === 'd';
  const res: number[][] = [];
  for (let i = 0; i < 4; i++) {
    let line = get(i);
    if (rev) line.reverse();
    const s = slide(line);
    gain += s.gain;
    line = s.row;
    if (rev) line.reverse();
    res.push(line);
  }
  const out = dir === 'l' || dir === 'r' ? res : empty().map((_, i) => res.map((r) => r[i]));
  const moved = out.some((r, i) => r.some((v, j) => v !== g[i][j]));
  return { g: out, gain, moved };
}
const dead = (g: Grid) => !(['l', 'r', 'u', 'd'] as const).some((d) => move(g, d).moved);
const TILE: Record<number, string> = { 0: 'bg-surface2', 2: 'bg-[#EFE4D2] text-[#5b4a36]', 4: 'bg-[#EAD6B5] text-[#5b4a36]', 8: 'bg-[#F0A66B] text-white', 16: 'bg-[#EC8A4F] text-white', 32: 'bg-[#E86B3F] text-white', 64: 'bg-[#E04A25] text-white', 128: 'bg-[#E8C25A] text-white', 256: 'bg-[#E5B93F] text-white', 512: 'bg-[#E0AE22] text-white', 1024: 'bg-[#D9A20A] text-white', 2048: 'bg-[#C2562E] text-white' };

function Game2048() {
  const { tr } = useApp();
  const [g, setG] = useState<Grid>(empty());
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const gref = useRef<Grid>(empty());
  const sref = useRef(0);
  const init = useCallback(() => { const n = addTile(addTile(empty())); gref.current = n; sref.current = 0; setG(n); setScore(0); }, []);
  useEffect(() => { init(); setBest(ls.get('bc_2048_best', 0)); }, [init]);
  const act = useCallback((d: 'l' | 'r' | 'u' | 'd') => {
    const r = move(gref.current, d);
    if (!r.moved) return;
    const n = addTile(r.g);
    gref.current = n;
    sref.current += r.gain;
    setG(n);
    setScore(sref.current);
    setBest((b) => { if (sref.current > b) { ls.set('bc_2048_best', sref.current); return sref.current; } return b; });
  }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const m: Record<string, 'l' | 'r' | 'u' | 'd'> = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd' };
      if (m[e.key] && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) { e.preventDefault(); act(m[e.key]); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [act]);
  const over = dead(g);
  return (
    <Section title="2048" hint={tr('Dùng phím mũi tên hoặc vuốt trên khung.', 'Arrow keys or swipe on the board.')}>
      <div className="mb-3 flex items-center gap-4 text-sm"><span>{tr('Điểm', 'Score')}: <b className="font-mono">{score}</b></span><span className="text-muted">{tr('Cao nhất', 'Best')}: {best}</span><button className="btn-ghost !h-8 !text-xs ml-auto" onClick={init}><RotateCcw size={13} /> {tr('Ván mới', 'New')}</button></div>
      <div className="relative mx-auto w-full max-w-[22rem] touch-none select-none rounded-xl bg-line p-2" onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })} onTouchEnd={(e) => { const s = touch.current; if (!s) return; const dx = e.changedTouches[0].clientX - s.x, dy = e.changedTouches[0].clientY - s.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; act(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : dy > 0 ? 'd' : 'u'); }}>
        <div className="grid grid-cols-4 gap-2">{g.flat().map((v, i) => <div key={i} className={`grid aspect-square place-items-center rounded-lg font-display text-xl font-semibold ${TILE[v] ?? 'bg-[#8D63A8] text-white'}`}>{v || ''}</div>)}</div>
        {over && <div className="absolute inset-0 grid place-items-center rounded-xl bg-bg/80"><p className="font-display text-2xl">{tr('Hết nước đi!', 'Game over!')}</p></div>}
      </div>
    </Section>
  );
}

/* ---------- Memory ---------- */
const EMO = ['🍎', '🐱', '🚀', '🎸', '🌵', '🍕', '🐳', '⚽'];
function Memory() {
  const { tr } = useApp();
  const mk = () => [...EMO, ...EMO].map((e, i) => ({ id: i, e })).sort(() => Math.random() - 0.5);
  const [cards, setCards] = useState(mk);
  const [open, setOpen] = useState<number[]>([]);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [moves, setMoves] = useState(0);
  const [best, setBest] = useState(0);
  useEffect(() => setBest(ls.get('bc_mem_best', 0)), []);
  const flip = (i: number) => {
    if (open.length === 2 || open.includes(i) || done.has(i)) return;
    const o = [...open, i];
    setOpen(o);
    if (o.length === 2) {
      setMoves((m) => m + 1);
      if (cards[o[0]].e === cards[o[1]].e) {
        const nd = new Set(done); nd.add(o[0]); nd.add(o[1]); setDone(nd); setOpen([]);
        if (nd.size === cards.length) { const mv = moves + 1; if (!best || mv < best) { setBest(mv); ls.set('bc_mem_best', mv); } }
      } else setTimeout(() => setOpen([]), 700);
    }
  };
  const reset = () => { setCards(mk()); setOpen([]); setDone(new Set()); setMoves(0); };
  return (
    <Section title={tr('Lật thẻ trí nhớ', 'Memory match')}>
      <div className="mb-3 flex items-center gap-4 text-sm"><span>{tr('Lượt', 'Moves')}: <b className="font-mono">{moves}</b></span><span className="text-muted">{tr('Ít nhất', 'Best')}: {best || '—'}</span>{done.size === cards.length && <span className="text-ok">{tr('Hoàn thành!', 'Done!')}</span>}<button className="btn-ghost !h-8 !text-xs ml-auto" onClick={reset}><RotateCcw size={13} /> {tr('Chơi lại', 'Restart')}</button></div>
      <div className="mx-auto grid max-w-sm grid-cols-4 gap-2">{cards.map((c, i) => { const up = open.includes(i) || done.has(i); return <button key={c.id} onClick={() => flip(i)} className={`aspect-square rounded-xl border text-3xl transition-colors ${up ? 'border-primary/50 bg-surface' : 'border-line bg-surface2'} ${done.has(i) ? 'opacity-60' : ''}`} aria-label="card">{up ? c.e : ''}</button>; })}</div>
    </Section>
  );
}

/* ---------- Cờ ca-rô 3x3 (AI minimax, không thể thắng) ---------- */
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const winner = (b: string[]) => { for (const [a, c, d] of LINES) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a]; return b.every(Boolean) ? 'D' : ''; };
function minimax(b: string[], turn: 'X' | 'O'): number {
  const w = winner(b);
  if (w === 'O') return 1;
  if (w === 'X') return -1;
  if (w === 'D') return 0;
  const sc: number[] = [];
  b.forEach((v, i) => { if (!v) { const n = [...b]; n[i] = turn; sc.push(minimax(n, turn === 'X' ? 'O' : 'X')); } });
  return turn === 'O' ? Math.max(...sc) : Math.min(...sc);
}
function TicTac() {
  const { tr } = useApp();
  const [b, setB] = useState<string[]>(Array(9).fill(''));
  const [score, setScore] = useState({ w: 0, d: 0, l: 0 });
  const w = winner(b);
  const play = (i: number) => {
    if (b[i] || w) return;
    let n = [...b]; n[i] = 'X';
    if (!winner(n)) {
      let best = -2, bi = -1;
      n.forEach((v, k) => { if (!v) { const t = [...n]; t[k] = 'O'; const s = minimax(t, 'X'); if (s > best) { best = s; bi = k; } } });
      if (bi >= 0) n[bi] = 'O';
    }
    setB(n);
    const r = winner(n);
    if (r) setScore((s) => (r === 'X' ? { ...s, w: s.w + 1 } : r === 'O' ? { ...s, l: s.l + 1 } : { ...s, d: s.d + 1 }));
  };
  return (
    <Section title={tr('Cờ ca-rô 3×3 với máy', 'Tic-tac-toe vs computer')} hint={tr('Máy chơi tối ưu nên bạn chỉ có thể hòa. Hãy thử!', 'The computer plays perfectly, so the best you can do is draw.')}>
      <div className="mx-auto grid max-w-[15rem] grid-cols-3 gap-2">{b.map((v, i) => <button key={i} onClick={() => play(i)} className={`aspect-square rounded-xl border border-line bg-surface font-display text-4xl ${v === 'X' ? 'text-primary' : ''}`}>{v}</button>)}</div>
      <p className="mt-3 text-center text-sm">{w === 'X' ? tr('Bạn thắng!', 'You win!') : w === 'O' ? tr('Máy thắng', 'Computer wins') : w === 'D' ? tr('Hòa', 'Draw') : tr('Bạn là X, đi trước', 'You are X')}</p>
      <div className="mt-2 flex items-center justify-center gap-4 text-xs text-muted"><span>{tr('Thắng', 'Win')} {score.w}</span><span>{tr('Hòa', 'Draw')} {score.d}</span><span>{tr('Thua', 'Loss')} {score.l}</span><button className="btn-ghost !h-7 !text-xs" onClick={() => setB(Array(9).fill(''))}>{tr('Ván mới', 'New')}</button></div>
    </Section>
  );
}

/* ---------- Đoán số ---------- */
function Guess() {
  const { tr } = useApp();
  const [target, setTarget] = useState(() => 1 + Math.floor(Math.random() * 100));
  const [v, setV] = useState('');
  const [log, setLog] = useState<{ n: number; h: string }[]>([]);
  const won = log.length > 0 && log[0].n === target;
  const go = () => {
    const n = Math.round(Number(v));
    if (!(n >= 1 && n <= 100) || won) return;
    setLog([{ n, h: n === target ? tr('Đúng rồi!', 'Correct!') : n < target ? tr('Cao hơn', 'Higher') : tr('Thấp hơn', 'Lower') }, ...log]);
    setV('');
  };
  return (
    <Section title={tr('Đoán số từ 1 đến 100', 'Guess the number')}>
      <div className="flex gap-2"><input className="input !w-28" inputMode="numeric" value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} disabled={won} placeholder="1–100" /><button className="btn-primary !h-10" onClick={go} disabled={won}>{tr('Đoán', 'Guess')}</button><button className="btn-ghost !h-10" onClick={() => { setTarget(1 + Math.floor(Math.random() * 100)); setLog([]); }}>{tr('Số mới', 'New')}</button></div>
      {won && <p className="mt-2 text-sm text-ok">{tr(`Bạn đoán đúng sau ${log.length} lần.`, `Solved in ${log.length} tries.`)}</p>}
      <ul className="mt-3 space-y-1 text-sm">{log.slice(0, 8).map((l, i) => <li key={i} className="flex justify-between border-b border-line py-1"><span className="font-mono">{l.n}</span><span className="text-muted">{l.h}</span></li>)}</ul>
    </Section>
  );
}

/* ---------- Tính nhẩm 60 giây ---------- */
function MathQuiz() {
  const { tr } = useApp();
  const [on, setOn] = useState(false);
  const [t, setT] = useState(60);
  const [score, setScore] = useState(0);
  const [q, setQ] = useState({ a: 0, b: 0, op: '+', ans: 0 });
  const [v, setV] = useState('');
  const [best, setBest] = useState(0);
  const [fb, setFb] = useState<'' | 'ok' | 'no'>('');
  useEffect(() => setBest(ls.get('bc_math_best', 0)), []);
  const next = () => {
    const op = ['+', '−', '×'][Math.floor(Math.random() * 3)];
    let a = 2 + Math.floor(Math.random() * (op === '×' ? 11 : 50)), b = 2 + Math.floor(Math.random() * (op === '×' ? 11 : 50));
    if (op === '−' && b > a) [a, b] = [b, a];
    setQ({ a, b, op, ans: op === '+' ? a + b : op === '−' ? a - b : a * b });
  };
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => setT((x) => Math.max(0, x - 1)), 1000);
    return () => clearInterval(id);
  }, [on]);
  useEffect(() => { if (on && t <= 0) setOn(false); }, [on, t]);
  useEffect(() => {
    if (!on && t === 0) setBest((b) => { if (score > b) { ls.set('bc_math_best', score); return score; } return b; });
  }, [on, t, score]);
  const start = () => { setScore(0); setT(60); setOn(true); setV(''); next(); };
  const submit = () => { if (!on || v === '') return; if (Number(v) === q.ans) { setScore((s) => s + 1); setFb('ok'); } else setFb('no'); setV(''); next(); setTimeout(() => setFb(''), 250); };
  return (
    <Section title={tr('Tính nhẩm 60 giây', '60-second mental math')}>
      <div className="mb-3 flex items-center gap-4 text-sm"><span className="font-mono text-lg">{t}s</span><span>{tr('Điểm', 'Score')}: <b className="font-mono">{score}</b></span><span className="text-muted">{tr('Cao nhất', 'Best')}: {best}</span></div>
      {on ? (
        <div className="text-center"><p className={`font-display text-5xl transition-colors ${fb === 'ok' ? 'text-ok' : fb === 'no' ? 'text-danger' : ''}`}>{q.a} {q.op} {q.b}</p><input autoFocus className="input mx-auto mt-4 !w-32 text-center text-lg" inputMode="numeric" value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} /><p className="mt-2 text-xs text-muted">{tr('Bấm Enter để trả lời', 'Press Enter to answer')}</p></div>
      ) : <button className="btn-primary" onClick={start}>{t === 0 ? tr('Chơi lại', 'Play again') : tr('Bắt đầu', 'Start')}</button>}
    </Section>
  );
}

/* ---------- Thử phản xạ ---------- */
function Reaction() {
  const { tr } = useApp();
  const [st, setSt] = useState<'idle' | 'wait' | 'go' | 'early' | 'done'>('idle');
  const [ms, setMs] = useState(0);
  const [best, setBest] = useState(0);
  const t0 = useRef(0);
  const tm = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => { setBest(ls.get('bc_react_best', 0)); return () => clearTimeout(tm.current); }, []);
  const click = () => {
    if (st === 'idle' || st === 'done' || st === 'early') {
      setSt('wait');
      tm.current = setTimeout(() => { t0.current = performance.now(); setSt('go'); }, 1200 + Math.random() * 2800);
    } else if (st === 'wait') { clearTimeout(tm.current); setSt('early'); }
    else if (st === 'go') {
      const r = Math.round(performance.now() - t0.current);
      setMs(r); setSt('done');
      setBest((b) => { if (!b || r < b) { ls.set('bc_react_best', r); return r; } return b; });
    }
  };
  const cls = st === 'go' ? 'bg-ok text-white' : st === 'wait' ? 'bg-danger/80 text-white' : 'bg-surface2';
  const txt = st === 'idle' ? tr('Bấm để bắt đầu', 'Click to start') : st === 'wait' ? tr('Chờ màu xanh…', 'Wait for green…') : st === 'go' ? tr('BẤM!', 'CLICK!') : st === 'early' ? tr('Bấm sớm quá! Thử lại', 'Too early! Retry') : `${ms} ms`;
  return (
    <Section title={tr('Thử tốc độ phản xạ', 'Reaction time')} hint={tr('Kết quả phụ thuộc cả độ trễ màn hình và thiết bị.', 'Results also depend on your display and device latency.')}>
      <button onClick={click} className={`grid h-40 w-full select-none place-items-center rounded-xl font-display text-3xl transition-colors ${cls}`}>{txt}</button>
      <p className="mt-2 text-xs text-muted">{tr('Tốt nhất', 'Best')}: {best ? `${best} ms` : '—'}</p>
    </Section>
  );
}

export default function Games() {
  return (
    <>
      <Game2048 />
      <Memory />
      <TicTac />
      <Guess />
      <MathQuiz />
      <Reaction />
    </>
  );
}
