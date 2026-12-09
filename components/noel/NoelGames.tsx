'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, RotateCcw, Undo2 } from 'lucide-react';
import { readBest, saveBest } from '@/lib/client/noel';

const shuffle = <T,>(a: T[]): T[] => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
};

function Shell({ children, info }: { children: React.ReactNode; info?: React.ReactNode }) {
  return (
    <div className="card mx-auto w-full max-w-md p-4">
      {info && <div className="mb-3 flex items-center justify-between text-sm">{info}</div>}
      {children}
    </div>
  );
}

/* 1. Bắt quà ------------------------------------------------------------- */
type Item = { x: number; y: number; v: number; kind: 'gift' | 'star' | 'coal'; c: string };
export function CatchGame() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<'idle' | 'play' | 'end'>('idle');
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(30);
  const [best, setBest] = useState(0);
  const [isNew, setIsNew] = useState(false);
  const bx = useRef(180);
  const keys = useRef({ l: false, r: false });
  const W = 360, H = 480;

  useEffect(() => { setBest(readBest('catch')); }, []);

  useEffect(() => {
    if (phase !== 'play') return;
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    let raf = 0, last = performance.now(), spawn = 0, sc = 0, tl = 30, lastSec = 30;
    const items: Item[] = [];
    const colors = ['#e53935', '#1e88e5', '#43a047', '#8e24aa', '#fb8c00'];
    const onMove = (e: PointerEvent) => {
      const r = c.getBoundingClientRect();
      bx.current = Math.max(30, Math.min(W - 30, ((e.clientX - r.left) / r.width) * W));
    };
    const kd = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft') keys.current.l = true; if (e.key === 'ArrowRight') keys.current.r = true; };
    const ku = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft') keys.current.l = false; if (e.key === 'ArrowRight') keys.current.r = false; };
    c.addEventListener('pointermove', onMove);
    c.addEventListener('pointerdown', onMove);
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);

    const drawStar = (x: number, y: number, r: number) => {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
    };
    const loop = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      tl -= dt;
      if (keys.current.l) bx.current = Math.max(30, bx.current - 320 * dt);
      if (keys.current.r) bx.current = Math.min(W - 30, bx.current + 320 * dt);
      spawn -= dt;
      if (spawn <= 0) {
        spawn = 0.55 + Math.random() * 0.4;
        const k = Math.random();
        items.push({ x: 20 + Math.random() * (W - 40), y: -20, v: 130 + Math.random() * 110 + (30 - tl) * 3, kind: k < 0.12 ? 'star' : k < 0.3 ? 'coal' : 'gift', c: colors[Math.floor(Math.random() * colors.length)] });
      }
      ctx.clearRect(0, 0, W, H);
      const by = H - 40;
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        it.y += it.v * dt;
        if (it.y > by - 14 && it.y < by + 14 && Math.abs(it.x - bx.current) < 38) {
          sc = Math.max(0, sc + (it.kind === 'gift' ? 10 : it.kind === 'star' ? 30 : -20));
          setScore(sc);
          items.splice(i, 1);
          continue;
        }
        if (it.y > H + 20) { items.splice(i, 1); continue; }
        if (it.kind === 'gift') {
          ctx.fillStyle = it.c; ctx.fillRect(it.x - 14, it.y - 14, 28, 28);
          ctx.fillStyle = '#fff'; ctx.fillRect(it.x - 2, it.y - 14, 4, 28); ctx.fillRect(it.x - 14, it.y - 2, 28, 4);
        } else if (it.kind === 'star') { ctx.fillStyle = '#fbc02d'; drawStar(it.x, it.y, 16); }
        else { ctx.fillStyle = '#37474f'; ctx.beginPath(); ctx.arc(it.x, it.y, 13, 0, 6.283); ctx.fill(); }
      }
      ctx.fillStyle = '#8d5524';
      ctx.beginPath(); ctx.moveTo(bx.current - 38, by - 12); ctx.lineTo(bx.current + 38, by - 12); ctx.lineTo(bx.current + 28, by + 18); ctx.lineTo(bx.current - 28, by + 18); ctx.closePath(); ctx.fill();
      if (Math.ceil(tl) !== lastSec) { lastSec = Math.ceil(tl); setLeft(Math.max(0, lastSec)); }
      if (tl <= 0) {
        setIsNew(saveBest('catch', sc));
        setBest(readBest('catch'));
        setPhase('end');
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      c.removeEventListener('pointermove', onMove);
      c.removeEventListener('pointerdown', onMove);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
    };
  }, [phase]);

  const start = () => { setScore(0); setLeft(30); setIsNew(false); setPhase('play'); };
  return (
    <Shell info={<><span>Điểm: <b>{score}</b></span><span className="font-mono">{left}s</span><span className="text-muted">Kỷ lục: {best}</span></>}>
      <div className="relative overflow-hidden rounded-xl bg-gradient-to-b from-sky-900 to-sky-700">
        <canvas ref={ref} width={W} height={H} className="block w-full touch-none" style={{ aspectRatio: `${W}/${H}` }} />
        {phase !== 'play' && (
          <div className="absolute inset-0 grid place-items-center bg-black/55 p-6 text-center text-white">
            <div>
              {phase === 'end' && <p className="font-display mb-1 text-2xl">{score} điểm{isNew ? ' - kỷ lục mới!' : ''}</p>}
              <p className="mb-4 text-sm opacity-90">Di chuyển giỏ (chuột, chạm hoặc phím mũi tên) để bắt quà. Sao +30, quà +10, than đen -20. Có 30 giây.</p>
              <button className="btn btn-primary" onClick={start}>{phase === 'end' ? 'Chơi lại' : 'Bắt đầu'}</button>
            </div>
          </div>
        )}
      </div>
    </Shell>
  );
}

/* 2. Ghép cặp ------------------------------------------------------------ */
const FACES = ['🎄', '🎅', '⛄', '🎁', '🔔', '⭐'];
export function MemoryGame() {
  const [cards, setCards] = useState<string[]>(() => shuffle([...FACES, ...FACES]));
  const [open, setOpen] = useState<number[]>([]);
  const [done, setDone] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [best, setBest] = useState(0);
  const [isNew, setIsNew] = useState(false);
  const lock = useRef(false);

  useEffect(() => { setBest(readBest('memory')); }, []);

  const flip = (i: number) => {
    if (lock.current || open.includes(i) || done.includes(i)) return;
    const next = [...open, i];
    setOpen(next);
    if (next.length === 2) {
      setMoves((m) => m + 1);
      lock.current = true;
      const [a, b] = next;
      setTimeout(() => {
        if (cards[a] === cards[b]) {
          setDone((d) => {
            const nd = [...d, a, b];
            if (nd.length === cards.length) { /* kết quả tính ở effect */ }
            return nd;
          });
        }
        setOpen([]);
        lock.current = false;
      }, 700);
    }
  };
  const won = done.length === cards.length;
  useEffect(() => {
    if (won) { setIsNew(saveBest('memory', moves, true)); setBest(readBest('memory')); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [won]);
  const reset = () => { setCards(shuffle([...FACES, ...FACES])); setOpen([]); setDone([]); setMoves(0); setIsNew(false); lock.current = false; };

  return (
    <Shell info={<><span>Lượt: <b>{moves}</b></span><span className="text-muted">Ít nhất: {best || '-'}</span><button className="icon-btn" onClick={reset} aria-label="reset"><RotateCcw size={15} /></button></>}>
      <div className="grid grid-cols-4 gap-2">
        {cards.map((f, i) => {
          const shown = open.includes(i) || done.includes(i);
          return (
            <button key={i} onClick={() => flip(i)} aria-label={shown ? f : 'card'} className={`grid aspect-square place-items-center rounded-xl border text-3xl transition-colors ${done.includes(i) ? 'border-ok/50 bg-ok/10' : shown ? 'border-primary bg-surface2' : 'border-line bg-primary/15 hover:bg-primary/25'}`}>
              {shown ? f : ''}
            </button>
          );
        })}
      </div>
      {won && <p className="mt-3 text-center text-sm">Hoàn thành sau <b>{moves}</b> lượt{isNew ? ' - kỷ lục mới!' : ''}. <button className="underline" onClick={reset}>Chơi lại</button></p>}
    </Shell>
  );
}

/* 3. Hái bông tuyết ------------------------------------------------------ */
type Cell = { cell: number; kind: 'flake' | 'gift'; ttl: number };
export function TapGame() {
  const [phase, setPhase] = useState<'idle' | 'play' | 'end'>('idle');
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(30);
  const [, force] = useState(0);
  const [best, setBest] = useState(0);
  const [isNew, setIsNew] = useState(false);
  const cells = useRef<Cell[]>([]);
  const sc = useRef(0);

  useEffect(() => { setBest(readBest('tap')); }, []);
  useEffect(() => {
    if (phase !== 'play') return;
    let tl = 30, tick = 0;
    const id = setInterval(() => {
      tl -= 0.1; tick++;
      cells.current = cells.current.map((c) => ({ ...c, ttl: c.ttl - 0.1 })).filter((c) => c.ttl > 0);
      if (tick % 6 === 0) {
        const free = Array.from({ length: 12 }, (_, i) => i).filter((i) => !cells.current.some((c) => c.cell === i));
        if (free.length) cells.current.push({ cell: free[Math.floor(Math.random() * free.length)], kind: Math.random() < 0.18 ? 'gift' : 'flake', ttl: 1.1 });
      }
      setLeft(Math.max(0, Math.ceil(tl)));
      force((n) => n + 1);
      if (tl <= 0) {
        clearInterval(id);
        setIsNew(saveBest('tap', sc.current));
        setBest(readBest('tap'));
        setPhase('end');
      }
    }, 100);
    return () => clearInterval(id);
  }, [phase]);

  const hit = (i: number) => {
    const c = cells.current.find((x) => x.cell === i);
    if (!c || phase !== 'play') return;
    sc.current += c.kind === 'gift' ? 3 : 1;
    setScore(sc.current);
    cells.current = cells.current.filter((x) => x !== c);
    force((n) => n + 1);
  };
  const start = () => { sc.current = 0; cells.current = []; setScore(0); setLeft(30); setIsNew(false); setPhase('play'); };

  return (
    <Shell info={<><span>Điểm: <b>{score}</b></span><span className="font-mono">{left}s</span><span className="text-muted">Kỷ lục: {best}</span></>}>
      <div className="relative">
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: 12 }, (_, i) => {
            const c = cells.current.find((x) => x.cell === i);
            return <button key={i} onPointerDown={() => hit(i)} className="grid aspect-square place-items-center rounded-xl border border-line bg-surface2 text-4xl" aria-label="cell">{c ? (c.kind === 'gift' ? '🎁' : '❄️') : ''}</button>;
          })}
        </div>
        {phase !== 'play' && (
          <div className="absolute inset-0 grid place-items-center rounded-xl bg-black/55 p-6 text-center text-white">
            <div>
              {phase === 'end' && <p className="font-display mb-1 text-2xl">{score} điểm{isNew ? ' - kỷ lục mới!' : ''}</p>}
              <p className="mb-4 text-sm opacity-90">Chạm thật nhanh vào bông tuyết (+1) và hộp quà (+3) trước khi chúng biến mất. Có 30 giây.</p>
              <button className="btn btn-primary" onClick={start}>{phase === 'end' ? 'Chơi lại' : 'Bắt đầu'}</button>
            </div>
          </div>
        )}
      </div>
    </Shell>
  );
}

/* 4. Đố vui Noel --------------------------------------------------------- */
const QUIZ: { q: string; o: string[]; a: number }[] = [
  { q: 'Lễ Giáng sinh (Noel) được tổ chức vào ngày nào?', o: ['24/12', '25/12', '31/12', '6/1'], a: 1 },
  { q: 'Chú tuần lộc nổi tiếng với chiếc mũi đỏ tên là gì?', o: ['Rudolph', 'Dasher', 'Comet', 'Blitzen'], a: 0 },
  { q: 'Tập tục trang trí cây thông Giáng sinh bắt nguồn phổ biến từ nước nào?', o: ['Ý', 'Đức', 'Mỹ', 'Nhật Bản'], a: 1 },
  { q: 'Từ "Noel" xuất phát từ tiếng của nước nào?', o: ['Pháp', 'Tây Ban Nha', 'Nga', 'Hy Lạp'], a: 0 },
  { q: 'Tác giả của truyện "A Christmas Carol" (Chuyện Giáng sinh) là ai?', o: ['Mark Twain', 'Charles Dickens', 'Jane Austen', 'H. C. Andersen'], a: 1 },
  { q: 'Bánh "Bûche de Noël" của Pháp có hình dáng giống gì?', o: ['Ngôi sao', 'Khúc củi', 'Chuông', 'Cây thông'], a: 1 },
  { q: 'Ngôi sao trên đỉnh cây thông Noel thường tượng trưng cho điều gì?', o: ['Mặt trời', 'Ngôi sao dẫn đường đến Bethlehem', 'Sao Bắc Đẩu của thủy thủ', 'Ngôi sao may mắn'], a: 1 },
  { q: 'Ở Nhật Bản, nhiều gia đình có thói quen ăn món gì vào dịp Noel?', o: ['Sushi', 'Gà rán', 'Mì ramen', 'Bánh gạo'], a: 1 },
];
export function QuizGame() {
  const [order, setOrder] = useState(() => shuffle(QUIZ.map((_, i) => i)));
  const [idx, setIdx] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [isNew, setIsNew] = useState(false);
  useEffect(() => { setBest(readBest('quiz')); }, []);
  const end = idx >= order.length;
  useEffect(() => {
    if (end) { setIsNew(saveBest('quiz', score)); setBest(readBest('quiz')); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [end]);
  const q = QUIZ[order[Math.min(idx, order.length - 1)]];
  const choose = (i: number) => { if (pick !== null) return; setPick(i); if (i === q.a) setScore((s) => s + 1); };
  const next = () => { setPick(null); setIdx((i) => i + 1); };
  const reset = () => { setOrder(shuffle(QUIZ.map((_, i) => i))); setIdx(0); setPick(null); setScore(0); setIsNew(false); };
  return (
    <Shell info={<><span>Câu {Math.min(idx + 1, order.length)}/{order.length}</span><span>Điểm: <b>{score}</b></span><span className="text-muted">Kỷ lục: {best}</span></>}>
      {end ? (
        <div className="py-6 text-center">
          <p className="font-display text-3xl">{score}/{order.length}</p>
          <p className="mt-1 text-sm text-muted">{isNew ? 'Kỷ lục mới!' : score === order.length ? 'Tuyệt đối!' : 'Chơi lại để cải thiện nhé.'}</p>
          <button className="btn btn-primary mt-4" onClick={reset}>Chơi lại</button>
        </div>
      ) : (
        <div>
          <p className="mb-3 font-medium">{q.q}</p>
          <div className="space-y-2">
            {q.o.map((t, i) => (
              <button key={t} onClick={() => choose(i)} className={`w-full rounded-xl border px-4 py-2.5 text-left text-sm transition-colors ${pick === null ? 'border-line hover:bg-surface2' : i === q.a ? 'border-ok bg-ok/10' : i === pick ? 'border-danger bg-danger/10' : 'border-line opacity-60'}`}>{t}</button>
            ))}
          </div>
          {pick !== null && <button className="btn btn-primary mt-4 w-full justify-center" onClick={next}>{idx + 1 >= order.length ? 'Xem kết quả' : 'Câu tiếp theo'}</button>}
        </div>
      )}
    </Shell>
  );
}

/* 5. Xếp chữ ------------------------------------------------------------- */
const WORDS: [string, string][] = [
  ['SANTA', 'Ông già Noel (tiếng Anh)'], ['SNOWMAN', 'Người làm bằng tuyết'], ['REINDEER', 'Con vật kéo xe trượt tuyết'], ['PRESENT', 'Thứ nằm dưới cây thông'],
  ['STOCKING', 'Chiếc tất treo ở lò sưởi'], ['TINSEL', 'Dây kim tuyến trang trí'], ['SLEIGH', 'Xe trượt tuyết'], ['CANDLE', 'Cây nến'], ['ANGEL', 'Thiên thần'], ['COOKIE', 'Bánh quy để lại cho ông già Noel'],
];
const scramble = (w: string) => { let s = w; for (let i = 0; i < 12 && s === w; i++) s = shuffle(w.split('')).join(''); return s; };
export function WordGame() {
  const [deck, setDeck] = useState(() => shuffle(WORDS).slice(0, 6));
  const [idx, setIdx] = useState(0);
  const [val, setVal] = useState('');
  const [score, setScore] = useState(0);
  const [msg, setMsg] = useState('');
  const [best, setBest] = useState(0);
  const [isNew, setIsNew] = useState(false);
  useEffect(() => { setBest(readBest('word')); }, []);
  const end = idx >= deck.length;
  const scr = useMemo(() => (deck[idx] ? scramble(deck[idx][0]) : ''), [deck, idx]);
  useEffect(() => {
    if (end) { setIsNew(saveBest('word', score)); setBest(readBest('word')); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [end]);
  const submit = () => {
    if (!deck[idx]) return;
    if (val.trim().toUpperCase() === deck[idx][0]) { setScore((s) => s + 1); setMsg(''); setVal(''); setIdx((i) => i + 1); }
    else setMsg('Chưa đúng, thử lại hoặc bỏ qua nhé.');
  };
  const skip = () => { setMsg(''); setVal(''); setIdx((i) => i + 1); };
  const reset = () => { setDeck(shuffle(WORDS).slice(0, 6)); setIdx(0); setVal(''); setScore(0); setMsg(''); setIsNew(false); };
  return (
    <Shell info={<><span>Từ {Math.min(idx + 1, deck.length)}/{deck.length}</span><span>Điểm: <b>{score}</b></span><span className="text-muted">Kỷ lục: {best}</span></>}>
      {end ? (
        <div className="py-6 text-center">
          <p className="font-display text-3xl">{score}/{deck.length}</p>
          <p className="mt-1 text-sm text-muted">{isNew ? 'Kỷ lục mới!' : 'Chơi lại để thử bộ từ khác.'}</p>
          <button className="btn btn-primary mt-4" onClick={reset}>Chơi lại</button>
        </div>
      ) : (
        <div className="text-center">
          <p className="text-sm text-muted">Gợi ý: {deck[idx][1]}</p>
          <p className="my-4 font-mono text-3xl tracking-[0.3em]">{scr}</p>
          <input className="input text-center uppercase" value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') submit(); }} placeholder="Gõ từ tiếng Anh đúng" autoFocus />
          {msg && <p className="mt-2 text-xs text-danger">{msg}</p>}
          <div className="mt-3 flex gap-2"><button className="btn btn-ghost flex-1 justify-center" onClick={skip}>Bỏ qua</button><button className="btn btn-primary flex-1 justify-center" onClick={submit}>Kiểm tra</button></div>
        </div>
      )}
    </Shell>
  );
}

/* 6. Trang trí cây thông ------------------------------------------------- */
type Orn = { x: number; y: number; t: string };
const TOOLS: [string, string, string][] = [['red', 'Bóng đỏ', '#e53935'], ['gold', 'Bóng vàng', '#fbc02d'], ['blue', 'Bóng xanh', '#1e88e5'], ['star', 'Ngôi sao', '#ffd54f'], ['light', 'Đèn', '#fff59d']];
export function TreeGame() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState('red');
  const [orns, setOrns] = useState<Orn[]>([]);
  const W = 320, H = 400;

  const draw = useCallback(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0d2438'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 40; i++) { ctx.globalAlpha = 0.5; ctx.fillRect((i * 83) % W, (i * 47) % H, 2, 2); }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#6d4c41'; ctx.fillRect(W / 2 - 14, H - 70, 28, 40);
    ctx.fillStyle = '#2e7d32';
    const tri = (cy: number, hw: number, h: number) => { ctx.beginPath(); ctx.moveTo(W / 2, cy - h); ctx.lineTo(W / 2 + hw, cy); ctx.lineTo(W / 2 - hw, cy); ctx.closePath(); ctx.fill(); };
    tri(H - 70, 120, 120); tri(H - 140, 95, 110); tri(H - 210, 70, 100);
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const r = i % 2 ? 7 : 16; ctx.lineTo(W / 2 + Math.cos(a) * r, H - 322 + Math.sin(a) * r); }
    ctx.closePath(); ctx.fill();
    for (const o of orns) {
      const col = TOOLS.find((t) => t[0] === o.t)?.[2] ?? '#fff';
      ctx.fillStyle = col;
      if (o.t === 'star') {
        ctx.beginPath();
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const r = i % 2 ? 4 : 9; ctx.lineTo(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r); }
        ctx.closePath(); ctx.fill();
      } else { ctx.beginPath(); ctx.arc(o.x, o.y, o.t === 'light' ? 5 : 9, 0, 6.283); ctx.fill(); if (o.t === 'light') { ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(o.x, o.y, 11, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1; } }
    }
  }, [orns]);
  useEffect(() => { draw(); }, [draw]);

  const place = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    setOrns((l) => (l.length >= 120 ? l : [...l, { x, y, t: tool }]));
  };
  const save = () => {
    ref.current?.toBlob((b) => {
      if (!b) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = 'cay-thong-noel.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }, 'image/png');
  };
  return (
    <Shell info={<><span>Chạm vào cây để gắn đồ trang trí</span><span className="flex gap-1"><button className="icon-btn" onClick={() => setOrns((l) => l.slice(0, -1))} aria-label="undo"><Undo2 size={15} /></button><button className="icon-btn" onClick={() => setOrns([])} aria-label="clear"><RotateCcw size={15} /></button><button className="icon-btn" onClick={save} aria-label="save"><Download size={15} /></button></span></>}>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {TOOLS.map(([k, l, c]) => <button key={k} onClick={() => setTool(k)} aria-pressed={tool === k} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs ${tool === k ? 'border-primary bg-primary/10' : 'border-line text-muted'}`}><span className="h-3 w-3 rounded-full" style={{ background: c }} />{l}</button>)}
      </div>
      <canvas ref={ref} width={W} height={H} onPointerDown={place} className="block w-full touch-none rounded-xl" style={{ aspectRatio: `${W}/${H}` }} />
    </Shell>
  );
}
