'use client';

import { useEffect, useRef, useState } from 'react';
import { Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { ls } from './kit';
import { animate, burst, reducedMotion } from '@/lib/client/pm';

const PALETTE = ['#C2562E', '#E0A030', '#5E8F63', '#3F7FA0', '#8D63A8', '#C25A7A', '#7A7A52', '#B27B50'];
const rnd = (n: number) => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] % n;
};

function Wheel() {
  const { tr } = useApp();
  const [txt, setTxt] = useState('Phở\nBún chả\nCơm tấm\nBánh mì\nMì Quảng');
  const [rot, setRot] = useState(0);
  const [win, setWin] = useState('');
  const [busy, setBusy] = useState(false);
  const items = txt.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 20);
  const n = Math.max(items.length, 1);
  useEffect(() => setTxt(ls.get('bc_wheel', 'Phở\nBún chả\nCơm tấm\nBánh mì\nMì Quảng')), []);
  const spin = () => {
    if (busy || items.length < 2) return;
    setBusy(true);
    setWin('');
    const pick = rnd(items.length);
    const seg = 360 / n;
    // mũi tên ở trên cùng (0 độ). Cần đưa tâm lát "pick" về 0 độ.
    const end = rot - (rot % 360) + 360 * 6 + (360 - (pick * seg + seg / 2));
    const from = rot;
    if (reducedMotion()) {
      setRot(end);
      setWin(items[pick]);
      setBusy(false);
      return;
    }
    animate({ from, to: end, duration: 4200, ease: (t: number) => 1 - Math.pow(1 - t, 4), onUpdate: (v: number) => setRot(v), onComplete: () => { setWin(items[pick]); setBusy(false); burst(window.innerWidth / 2, window.innerHeight / 2.5, 40); } });
  };
  const R = 120;
  const slices = items.map((it, i) => {
    const a0 = ((i * 360) / n - 90) * (Math.PI / 180);
    const a1 = (((i + 1) * 360) / n - 90) * (Math.PI / 180);
    const large = 360 / n > 180 ? 1 : 0;
    const d = n === 1 ? '' : `M0 0 L${R * Math.cos(a0)} ${R * Math.sin(a0)} A${R} ${R} 0 ${large} 1 ${R * Math.cos(a1)} ${R * Math.sin(a1)}Z`;
    const am = (a0 + a1) / 2;
    return { it, d, tx: R * 0.62 * Math.cos(am), ty: R * 0.62 * Math.sin(am), am: (am * 180) / Math.PI, c: PALETTE[i % PALETTE.length] };
  });
  return (
    <Section title={tr('Vòng quay may mắn', 'Decision wheel')} hint={tr('Mỗi dòng là một lựa chọn (tối đa 20). Kết quả chọn ngẫu nhiên thật, không thiên vị.', 'One option per line (max 20). Truly random.')}>
      <div className="grid gap-4 md:grid-cols-[1fr_16rem]">
        <div className="flex flex-col items-center">
          <div className="relative">
            <div className="absolute -top-1 left-1/2 z-10 h-0 w-0 -translate-x-1/2 border-x-[9px] border-t-[16px] border-x-transparent border-t-ink" />
            <svg viewBox="-130 -130 260 260" className="h-72 w-72" style={{ transform: `rotate(${rot}deg)`, willChange: 'transform' }}>
              {n === 1 ? <circle r={R} fill={PALETTE[0]} /> : slices.map((s, i) => <path key={i} d={s.d} fill={s.c} stroke="rgb(255 255 255 / .6)" strokeWidth="1" />)}
              {slices.map((s, i) => (
                <text key={i} x={s.tx} y={s.ty} fill="#fff" fontSize={n > 10 ? 8 : 11} fontWeight="600" textAnchor="middle" dominantBaseline="middle" transform={`rotate(${s.am + 90} ${s.tx} ${s.ty})`}>{s.it.length > 12 ? `${s.it.slice(0, 11)}…` : s.it}</text>
              ))}
              <circle r="14" fill="rgb(var(--surface))" stroke="rgb(var(--line))" />
            </svg>
          </div>
          <button className="btn-primary mt-3" onClick={spin} disabled={busy || items.length < 2}>{busy ? tr('Đang quay…', 'Spinning…') : tr('Quay', 'Spin')}</button>
          {win && <p className="font-display mt-3 text-2xl">{win}</p>}
        </div>
        <textarea className="input min-h-[240px] resize-none text-sm leading-6" value={txt} onChange={(e) => { setTxt(e.target.value); ls.set('bc_wheel', e.target.value); }} />
      </div>
    </Section>
  );
}

function Dice() {
  const { tr } = useApp();
  const [n, setN] = useState(2);
  const [dice, setDice] = useState<number[]>([]);
  const [coin, setCoin] = useState<string>('');
  const [flip, setFlip] = useState(0);
  const roll = () => {
    const base = Array.from({ length: n }, () => rnd(6) + 1);
    if (reducedMotion()) return setDice(base);
    let i = 0;
    const id = setInterval(() => {
      i++;
      setDice(Array.from({ length: n }, () => rnd(6) + 1));
      if (i > 8) {
        clearInterval(id);
        setDice(base);
      }
    }, 60);
  };
  const toss = () => {
    const heads = rnd(2) === 0;
    const to = flip + 1080 + (heads ? 0 : 180) - (flip % 360);
    if (reducedMotion()) {
      setFlip(to);
      setCoin(heads ? tr('Sấp', 'Heads') : tr('Ngửa', 'Tails'));
      return;
    }
    animate({ from: flip, to, duration: 900, ease: (t: number) => 1 - Math.pow(1 - t, 3), onUpdate: (v: number) => setFlip(v), onComplete: () => setCoin(heads ? tr('Sấp', 'Heads') : tr('Ngửa', 'Tails')) });
    setCoin('');
  };
  const pips: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  return (
    <Section title={tr('Xúc xắc và đồng xu', 'Dice and coin')}>
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <div className="mb-3 flex items-center gap-2 text-sm text-muted">
            {tr('Số xúc xắc', 'Dice')}
            <div className="seg">{[1, 2, 3, 4].map((k) => <button key={k} aria-pressed={n === k} onClick={() => setN(k)}>{k}</button>)}</div>
            <button className="btn-primary !h-8 !text-xs" onClick={roll}>{tr('Gieo', 'Roll')}</button>
          </div>
          <div className="flex min-h-[64px] flex-wrap gap-3">
            {dice.map((d, i) => (
              <div key={i} className="grid h-14 w-14 grid-cols-3 grid-rows-3 gap-0.5 rounded-xl border border-line bg-surface p-2 shadow-sm">
                {Array.from({ length: 9 }, (_, k) => <span key={k} className={`m-auto h-2 w-2 rounded-full ${pips[d].includes(k) ? 'bg-ink' : ''}`} />)}
              </div>
            ))}
          </div>
          {dice.length > 0 && <p className="mt-2 font-mono text-sm text-muted">{tr('Tổng', 'Sum')}: {dice.reduce((a, b) => a + b, 0)}</p>}
        </div>
        <div className="flex flex-col items-center">
          <div className="h-20 w-20" style={{ perspective: 400 }}>
            <div className="flex h-full w-full items-center justify-center rounded-full border-4 border-[#c9962e] bg-[#e8b84a] font-display text-xl text-[#5b3d08] shadow-md" style={{ transform: `rotateX(${flip}deg)`, willChange: 'transform' }}>{coin || '?'}</div>
          </div>
          <button className="btn-ghost mt-3 !h-8 !text-xs" onClick={toss}>{tr('Tung đồng xu', 'Flip coin')}</button>
        </div>
      </div>
    </Section>
  );
}

function Teams() {
  const { tr } = useApp();
  const [names, setNames] = useState('An\nBình\nChi\nDũng\nEm\nGiang');
  const [k, setK] = useState(2);
  const [out, setOut] = useState<string[][]>([]);
  const [one, setOne] = useState('');
  const list = names.split('\n').map((s) => s.trim()).filter(Boolean);
  const split = () => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = rnd(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    const g: string[][] = Array.from({ length: k }, () => []);
    a.forEach((x, i) => g[i % k].push(x));
    setOut(g);
  };
  return (
    <Section title={tr('Chia nhóm và chọn người', 'Teams and picker')}>
      <div className="grid gap-4 md:grid-cols-2">
        <textarea className="input min-h-[150px] resize-none text-sm leading-6" value={names} onChange={(e) => setNames(e.target.value)} placeholder={tr('Mỗi dòng một tên', 'One name per line')} />
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm text-muted">
            {tr('Số nhóm', 'Teams')}
            <div className="seg">{[2, 3, 4, 5].map((x) => <button key={x} aria-pressed={k === x} onClick={() => setK(x)}>{x}</button>)}</div>
            <button className="btn-primary !h-8 !text-xs" onClick={split} disabled={list.length < k}>{tr('Chia ngẫu nhiên', 'Shuffle')}</button>
            <button className="btn-ghost !h-8 !text-xs" onClick={() => list.length && setOne(list[rnd(list.length)])} disabled={!list.length}>{tr('Chọn 1 người', 'Pick one')}</button>
          </div>
          {one && <p className="font-display mb-2 text-2xl">{one}</p>}
          <div className="grid grid-cols-2 gap-2">
            {out.map((g, i) => (
              <div key={i} className="rounded-xl border border-line bg-surface2 p-2.5 text-sm">
                <p className="mono-label mb-1">{tr('Nhóm', 'Team')} {i + 1}</p>
                {g.map((x, j) => <p key={j}>{x}</p>)}
              </div>
            ))}
          </div>
        </div>
      </div>
    </Section>
  );
}

export default function Random() {
  const ref = useRef(null);
  return (
    <div ref={ref}>
      <Wheel />
      <Dice />
      <Teams />
    </div>
  );
}
