'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Target } from 'lucide-react';
import { useApp } from './Providers';

const SESSION = 25 * 60;

function ting() {
  try {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AC();
    [880, 1318].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      o.connect(g);
      g.connect(ctx.destination);
      const t0 = ctx.currentTime + i * 0.28;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
      o.start(t0);
      o.stop(t0 + 1);
    });
    setTimeout(() => ctx.close().catch(() => {}), 2500);
  } catch {
    /* thiết bị không hỗ trợ âm thanh */
  }
}

// Chế độ Tập trung: ẩn thanh bên, nhắc Sổ tay và gợi ý; có đồng hồ Pomodoro 25 phút, hết giờ kêu "ting".
export default function FocusMode() {
  const { tr } = useApp();
  const [on, setOn] = useState(false);
  const [left, setLeft] = useState(SESSION);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const endRef = useRef(0);

  useEffect(() => {
    try {
      if (localStorage.getItem('bc_focus') === '1') setOn(true);
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.dataset.focus = on ? '1' : '0';
    try {
      localStorage.setItem('bc_focus', on ? '1' : '0');
    } catch {}
    return () => {
      document.documentElement.dataset.focus = '0';
    };
  }, [on]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const rem = Math.max(0, Math.round((endRef.current - Date.now()) / 1000));
      setLeft(rem);
      if (rem <= 0) {
        setRunning(false);
        setFinished(true);
        ting();
      }
    }, 500);
    return () => clearInterval(id);
  }, [running]);

  const start = useCallback(() => {
    setFinished(false);
    endRef.current = Date.now() + (left > 0 ? left : SESSION) * 1000;
    if (left <= 0) setLeft(SESSION);
    setRunning(true);
  }, [left]);
  const reset = () => {
    setRunning(false);
    setFinished(false);
    setLeft(SESSION);
  };

  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');

  return (
    <div className="fixed right-3 top-3 z-30 flex items-center gap-2">
      {on && (
        <div className="flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 text-sm">
          <span className={`font-mono tabular-nums ${finished ? 'text-primary' : ''}`}>{finished ? tr('Hết giờ!', 'Done!') : `${mm}:${ss}`}</span>
          {running ? (
            <button className="icon-btn !h-7 !w-7" onClick={() => setRunning(false)} aria-label={tr('Tạm dừng', 'Pause')}><Pause size={14} strokeWidth={1.5} /></button>
          ) : (
            <button className="icon-btn !h-7 !w-7" onClick={start} aria-label={tr('Bắt đầu', 'Start')}><Play size={14} strokeWidth={1.5} /></button>
          )}
          <button className="icon-btn !h-7 !w-7" onClick={reset} aria-label={tr('Đặt lại', 'Reset')}><RotateCcw size={14} strokeWidth={1.5} /></button>
        </div>
      )}
      <button
        className={`icon-btn border border-line bg-surface ${on ? '!text-primary' : ''}`}
        onClick={() => setOn((v) => !v)}
        title={on ? tr('Tắt chế độ Tập trung', 'Exit Focus mode') : tr('Bật chế độ Tập trung (ẩn nhắc việc, có đồng hồ 25 phút)', 'Focus mode (hides nudges, 25-min timer)')}
        aria-label={tr('Chế độ Tập trung', 'Focus mode')}
        aria-pressed={on}
      >
        <Target size={15} strokeWidth={1.5} />
      </button>
    </div>
  );
}
