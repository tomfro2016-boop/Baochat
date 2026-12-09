'use client';

import { useEffect, useRef, useState } from 'react';
import { getSkinOpts, getSkinPref, SKINS, SKIN_EVENT, type SkinOpts } from '@/lib/client/skin';
import { getNoelPref, noelState, NOEL_EVENT } from '@/lib/client/noel';

type Sys = { step: (dt: number, W: number, H: number) => void; draw: (g: CanvasRenderingContext2D, dark: boolean) => void };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

// ---------- Mỗi giao diện có hệ hạt riêng, vẽ bằng canvas ----------
function petals(W: number, H: number, n: number, sp: number, color: string): Sys {
  const p = Array.from({ length: n }, () => ({ x: rnd(0, W), y: rnd(-H, H), s: rnd(5, 9), r: rnd(0, 6.28), vr: rnd(-1.5, 1.5), vy: rnd(22, 48), ph: rnd(0, 6.28), a: rnd(0.55, 0.9) }));
  return {
    step(dt, w, h) { for (const q of p) { q.y += q.vy * sp * dt; q.ph += dt * 0.9; q.x += (Math.sin(q.ph) * 26 + 14) * sp * dt; q.r += q.vr * dt; if (q.y > h + 12) { q.y = -12; q.x = rnd(-20, w); } if (q.x > w + 12) q.x = -12; } },
    draw(g) {
      g.fillStyle = color;
      for (const q of p) {
        g.save(); g.translate(q.x, q.y); g.rotate(q.r); g.globalAlpha = q.a; const s = q.s;
        g.beginPath(); g.moveTo(0, -s); g.bezierCurveTo(s * 0.95, -s * 0.5, s * 0.8, s * 0.75, 0, s); g.bezierCurveTo(-s * 0.8, s * 0.75, -s * 0.95, -s * 0.5, 0, -s); g.fill();
        g.globalAlpha = q.a * 0.5; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, -s * 0.35, s * 0.18, s * 0.32, 0, 0, 6.28); g.fill(); g.fillStyle = color;
        g.restore();
      }
    },
  };
}
function bubbles(W: number, H: number, n: number, sp: number, color: string): Sys {
  const b = Array.from({ length: n }, () => ({ x: rnd(0, W), y: rnd(0, H), r: rnd(2, 8), vy: rnd(18, 46), ph: rnd(0, 6.28) }));
  return {
    step(dt, w, h) { for (const q of b) { q.y -= q.vy * sp * dt; q.ph += dt * 1.6; q.x += Math.sin(q.ph) * 10 * dt; if (q.y < -12) { q.y = h + 12; q.x = rnd(0, w); } } },
    draw(g) {
      g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 1.2;
      for (const q of b) {
        g.globalAlpha = 0.55; g.beginPath(); g.arc(q.x, q.y, q.r, 0, 6.28); g.stroke();
        g.globalAlpha = 0.14; g.fill();
        g.globalAlpha = 0.8; g.beginPath(); g.arc(q.x - q.r * 0.35, q.y - q.r * 0.35, Math.max(0.8, q.r * 0.18), 0, 6.28); g.fill();
      }
    },
  };
}
function fireflies(W: number, H: number, n: number, sp: number, color: string): Sys {
  const f = Array.from({ length: n }, () => ({ x: rnd(0, W), y: rnd(0, H), a: rnd(0, 6.28), va: 0, ph: rnd(0, 6.28), sp: rnd(14, 30) }));
  return {
    step(dt, w, h) { for (const q of f) { q.va += rnd(-3, 3) * dt; q.va *= 0.96; q.a += q.va * dt * 3; q.x += Math.cos(q.a) * q.sp * sp * dt; q.y += Math.sin(q.a) * q.sp * sp * dt; q.ph += dt * 2.2; if (q.x < -10) q.x = w + 10; if (q.x > w + 10) q.x = -10; if (q.y < -10) q.y = h + 10; if (q.y > h + 10) q.y = -10; } },
    draw(g, dark) {
      for (const q of f) {
        const k = 0.5 + 0.5 * Math.sin(q.ph);
        const r = 14 * (0.6 + k * 0.6);
        const gr = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, r);
        gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.globalAlpha = (dark ? 0.8 : 0.55) * (0.3 + k * 0.7); g.fillStyle = gr; g.beginPath(); g.arc(q.x, q.y, r, 0, 6.28); g.fill();
        g.globalAlpha = 0.95; g.fillStyle = color; g.beginPath(); g.arc(q.x, q.y, 1.6, 0, 6.28); g.fill();
      }
    },
  };
}
function leaves(W: number, H: number, n: number, sp: number): Sys {
  const cols = ['#5f8f3e', '#8aa43c', '#c28a2c', '#b5602a'];
  const l = Array.from({ length: n }, () => ({ x: rnd(0, W), y: rnd(-H, H), s: rnd(6, 11), r: rnd(0, 6.28), ph: rnd(0, 6.28), vy: rnd(20, 40), c: cols[Math.floor(rnd(0, cols.length))] }));
  return {
    step(dt, w, h) { for (const q of l) { q.y += q.vy * sp * dt; q.ph += dt * 1.1; q.x += Math.sin(q.ph) * 30 * sp * dt; q.r = Math.sin(q.ph) * 0.9 + q.ph * 0.05; if (q.y > h + 14) { q.y = -14; q.x = rnd(0, w); } } },
    draw(g) {
      for (const q of l) {
        g.save(); g.translate(q.x, q.y); g.rotate(q.r); g.globalAlpha = 0.8; g.fillStyle = q.c;
        g.beginPath(); g.ellipse(0, 0, q.s * 0.55, q.s, 0, 0, 6.28); g.fill();
        g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, -q.s); g.lineTo(0, q.s); g.stroke();
        g.restore();
      }
    },
  };
}
function codeRain(W: number, H: number, density: number, sp: number, color: string): Sys {
  const SZ = 16, gap = density === 1 ? 44 : density === 3 ? 20 : 30;
  const chars = '01<>{}[]/;=+*#$%&ABCDEFxyz';
  const cols = Array.from({ length: Math.ceil(W / gap) }, (_, i) => ({ x: i * gap + 6, y: rnd(-H, 0), v: rnd(60, 150), t: Array.from({ length: 9 }, () => chars[Math.floor(rnd(0, chars.length))]), acc: 0 }));
  return {
    step(dt, w, h) { for (const c of cols) { c.y += c.v * sp * dt; c.acc += dt; if (c.acc > 0.12) { c.acc = 0; c.t.pop(); c.t.unshift(chars[Math.floor(rnd(0, chars.length))]); } if (c.y - c.t.length * SZ > h) { c.y = rnd(-120, 0); c.v = rnd(60, 150); } } },
    draw(g, dark) {
      g.font = `${SZ - 2}px ui-monospace, monospace`; g.fillStyle = color;
      for (const c of cols) c.t.forEach((ch, i) => { g.globalAlpha = (dark ? 0.55 : 0.4) * (1 - i / c.t.length); g.fillText(ch, c.x, c.y - i * SZ); });
      for (const c of cols) { g.globalAlpha = dark ? 0.9 : 0.7; g.fillStyle = '#ffffff'; g.fillText(c.t[0], c.x, c.y); g.fillStyle = color; }
    },
  };
}
function dust(W: number, H: number, n: number, sp: number, color: string): Sys {
  const d = Array.from({ length: n }, () => ({ x: rnd(0, W), y: rnd(0, H), r: rnd(0.6, 2.2), vx: rnd(4, 14), vy: rnd(-8, 8), ph: rnd(0, 6.28), a: rnd(0.2, 0.5) }));
  return {
    step(dt, w, h) { for (const q of d) { q.ph += dt * 0.7; q.x += (q.vx + Math.sin(q.ph) * 6) * sp * dt; q.y += (q.vy + Math.cos(q.ph) * 5) * sp * dt; if (q.x > w + 6) q.x = -6; if (q.y < -6) q.y = h + 6; if (q.y > h + 6) q.y = -6; } },
    draw(g) { g.fillStyle = color; for (const q of d) { g.globalAlpha = q.a * (0.6 + 0.4 * Math.sin(q.ph * 2)); g.beginPath(); g.arc(q.x, q.y, q.r, 0, 6.28); g.fill(); } },
  };
}
function stars(W: number, H: number, n: number, sp: number, color: string): Sys {
  const s = Array.from({ length: n }, () => ({ x: rnd(0, W), y: rnd(0, H * 0.75), r: rnd(0.6, 1.8), ph: rnd(0, 6.28), v: rnd(1, 3) }));
  let shoot: { x: number; y: number; life: number } | null = null;
  let wait = rnd(3, 7);
  return {
    step(dt, w) {
      for (const q of s) q.ph += dt * q.v * sp;
      wait -= dt;
      if (!shoot && wait <= 0) { shoot = { x: rnd(w * 0.3, w), y: rnd(0, 120), life: 0 }; wait = rnd(7, 14); }
      if (shoot) { shoot.life += dt * 1.6 * sp; shoot.x -= 420 * dt * sp; shoot.y += 200 * dt * sp; if (shoot.life > 1) shoot = null; }
    },
    draw(g, dark) {
      g.fillStyle = color;
      for (const q of s) {
        const k = 0.5 + 0.5 * Math.sin(q.ph);
        g.globalAlpha = (dark ? 0.9 : 0.55) * (0.25 + k * 0.75);
        g.beginPath(); g.arc(q.x, q.y, q.r * (0.8 + k * 0.5), 0, 6.28); g.fill();
        if (q.r > 1.4) { g.globalAlpha *= 0.6; g.fillRect(q.x - q.r * 3, q.y - 0.4, q.r * 6, 0.8); g.fillRect(q.x - 0.4, q.y - q.r * 3, 0.8, q.r * 6); }
      }
      if (shoot) {
        const gr = g.createLinearGradient(shoot.x, shoot.y, shoot.x + 90, shoot.y - 43);
        gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.globalAlpha = 1 - shoot.life; g.strokeStyle = gr; g.lineWidth = 2; g.beginPath(); g.moveTo(shoot.x, shoot.y); g.lineTo(shoot.x + 90, shoot.y - 43); g.stroke();
      }
    },
  };
}

function CanvasFx({ kinds, density, speed, color }: { kinds: string[]; density: 1 | 2 | 3; speed: 1 | 2 | 3; color: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const key = kinds.join(',');
  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const sp = speed === 1 ? 0.6 : speed === 3 ? 1.6 : 1;
    const dm = density === 1 ? 0.5 : density === 3 ? 1.7 : 1;
    let W = 0, H = 0, raf = 0, last = 0, systems: Sys[] = [];
    const build = () => {
      const mobile = W < 640;
      systems = kinds.map((k) => {
        const n = (base: number) => Math.max(3, Math.round(base * dm * (mobile ? 0.55 : 1)));
        switch (k) {
          case 'petals': return petals(W, H, n(26), sp, color);
          case 'bubbles': return bubbles(W, H, n(22), sp, color);
          case 'fireflies': return fireflies(W, H, n(18), sp, color);
          case 'leaves': return leaves(W, H, n(9), sp);
          case 'rain': return codeRain(W, H, density, sp, color);
          case 'dust': return dust(W, H, n(34), sp, color);
          default: return stars(W, H, n(46), sp, color);
        }
      });
    };
    const resize = () => {
      W = window.innerWidth; H = window.innerHeight;
      c.width = W * dpr; c.height = H * dpr; c.style.width = `${W}px`; c.style.height = `${H}px`;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
    };
    resize();
    const frame = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
      last = t;
      if (!document.hidden) {
        const dark = document.documentElement.dataset.theme === 'dark';
        g.clearRect(0, 0, W, H);
        for (const s of systems) { if (!still) s.step(dt, W, H); g.save(); s.draw(g, dark); g.restore(); }
      }
      if (!still) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    window.addEventListener('resize', resize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, [key, density, speed, color]); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[54]" />;
}

const CANVAS_LAYERS = ['petals', 'bubbles', 'fireflies', 'leaves', 'rain', 'dust', 'stars'];

// Hiệu ứng nền riêng của từng giao diện tổng thể (tắt khi Noel đang bật).
export default function SkinFx() {
  const [id, setId] = useState('default');
  const [o, setO] = useState<SkinOpts>({});
  useEffect(() => {
    const sync = () => {
      const noel = getNoelPref() && noelState().active;
      const p = getSkinPref();
      setId(noel ? 'default' : p.id);
      setO(noel ? {} : getSkinOpts(p.id));
    };
    sync();
    window.addEventListener(SKIN_EVENT, sync);
    window.addEventListener(NOEL_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener(SKIN_EVENT, sync); window.removeEventListener(NOEL_EVENT, sync); window.removeEventListener('storage', sync); };
  }, []);
  const skin = SKINS.find((s) => s.id === id);
  if (!skin) return null;
  const on = (l: string) => o.layers?.[l] !== false;
  const tint = (skin.tints.find((t) => t.id === o.tint) || skin.tints[0]).color;
  const kinds = skin.layers.map((l) => l.id).filter((l) => CANVAS_LAYERS.includes(l) && on(l));
  // Lá rơi đi kèm đom đóm dùng chung một canvas; màu tông áp cho hạt chính.
  return (
    <>
      {id === 'sakura' && on('mist') && <div aria-hidden className="fx-mist-pink" />}
      {id === 'ocean' && on('rays') && <div aria-hidden className="fx-rays"><i /><i /><i /></div>}
      {id === 'ocean' && on('waves') && (
        <div aria-hidden className="fx-waves" style={{ color: tint }}>
          {[0, 1].map((k) => (
            <div key={k} className={`fx-wave-track ${k ? 'fx-wave-b' : ''}`}>
              {[0, 1].map((j) => <svg key={j} viewBox="0 0 1200 60" preserveAspectRatio="none"><path d="M0,30 C75,0 225,60 300,30 C375,0 525,60 600,30 C675,0 825,60 900,30 C975,0 1125,60 1200,30 L1200,60 L0,60 Z" fill="currentColor" /></svg>)}
            </div>
          ))}
        </div>
      )}
      {id === 'forest' && on('fog') && <div aria-hidden className="fx-fog"><i /><i /></div>}
      {id === 'terminal' && on('scan') && <div aria-hidden className="fx-scan"><i /></div>}
      {id === 'terminal' && on('cursor') && <div aria-hidden className="fx-cursor" style={{ background: tint }} />}
      {id === 'paper' && on('vignette') && <div aria-hidden className="fx-vignette" />}
      {id === 'paper' && on('grain') && <div aria-hidden className="fx-grain" />}
      {id === 'sunset' && on('clouds') && <div aria-hidden className="fx-clouds"><i /><i /><i /></div>}
      {id === 'sunset' && on('glow') && <div aria-hidden className="fx-sun" />}
      {kinds.length > 0 && <CanvasFx kinds={kinds} density={o.density || 2} speed={o.speed || 2} color={tint} />}
    </>
  );
}
