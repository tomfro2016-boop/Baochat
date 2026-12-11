'use client';

import { getLite } from '@/lib/client/skinextras';
import { useEffect, useRef, useState } from 'react';
import { fxMeta, getSkinOpts, getSkinPref, SKIN_EVENT, type SkinOpts } from '@/lib/client/skin';
import { layerEnabled } from '@/lib/client/skinfx';
import { getNoelPref, noelState, NOEL_EVENT } from '@/lib/client/noel';

type Sys = { step: (dt: number, W: number, H: number) => void; draw: (g: CanvasRenderingContext2D, dark: boolean) => void };
type Ctx = { W: number; H: number; n: (base: number) => number; sp: number; color: string; density: number };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const TAU = Math.PI * 2;

// ---------- Hạt cơ bản ----------
function petals(c: Ctx, o: { sz?: number; al?: number; vy?: number; n?: number } = {}): Sys {
  const sz = o.sz ?? 1, al = o.al ?? 1, vy = o.vy ?? 1;
  const p = Array.from({ length: c.n(o.n ?? 26) }, () => ({ x: rnd(0, c.W), y: rnd(-c.H, c.H), s: rnd(5, 9) * sz, r: rnd(0, 6.28), vr: rnd(-1.5, 1.5), vy: rnd(22, 48) * vy, ph: rnd(0, 6.28), a: rnd(0.55, 0.9) * al }));
  return {
    step(dt, w, h) { for (const q of p) { q.y += q.vy * c.sp * dt; q.ph += dt * 0.9; q.x += (Math.sin(q.ph) * 26 + 14) * c.sp * dt; q.r += q.vr * dt; if (q.y > h + 12) { q.y = -12; q.x = rnd(-20, w); } if (q.x > w + 12) q.x = -12; } },
    draw(g) {
      g.fillStyle = c.color;
      for (const q of p) { g.save(); g.translate(q.x, q.y); g.rotate(q.r); g.globalAlpha = q.a; petalPath(g, q.s); g.fill(); g.restore(); }
    },
  };
}
function petalPath(g: CanvasRenderingContext2D, s: number) {
  g.beginPath(); g.moveTo(0, -s); g.bezierCurveTo(s * 0.95, -s * 0.5, s * 0.8, s * 0.75, 0, s); g.bezierCurveTo(-s * 0.8, s * 0.75, -s * 0.95, -s * 0.5, 0, -s);
}
function bubbles(c: Ctx): Sys {
  const b = Array.from({ length: c.n(22) }, () => ({ x: rnd(0, c.W), y: rnd(0, c.H), r: rnd(2, 8), vy: rnd(18, 46), ph: rnd(0, 6.28) }));
  return {
    step(dt, w, h) { for (const q of b) { q.y -= q.vy * c.sp * dt; q.ph += dt * 1.6; q.x += Math.sin(q.ph) * 10 * dt; if (q.y < -12) { q.y = h + 12; q.x = rnd(0, w); } } },
    draw(g) {
      g.strokeStyle = c.color; g.fillStyle = c.color; g.lineWidth = 1.2;
      for (const q of b) {
        g.globalAlpha = 0.55; g.beginPath(); g.arc(q.x, q.y, q.r, 0, TAU); g.stroke();
        g.globalAlpha = 0.14; g.fill();
        g.globalAlpha = 0.8; g.beginPath(); g.arc(q.x - q.r * 0.35, q.y - q.r * 0.35, Math.max(0.8, q.r * 0.18), 0, TAU); g.fill();
      }
    },
  };
}
function fireflies(c: Ctx): Sys {
  const f = Array.from({ length: c.n(18) }, () => ({ x: rnd(0, c.W), y: rnd(0, c.H), a: rnd(0, 6.28), va: 0, ph: rnd(0, 6.28), sp: rnd(14, 30) }));
  return {
    step(dt, w, h) { for (const q of f) { q.va += rnd(-3, 3) * dt; q.va *= 0.96; q.a += q.va * dt * 3; q.x += Math.cos(q.a) * q.sp * c.sp * dt; q.y += Math.sin(q.a) * q.sp * c.sp * dt; q.ph += dt * 2.2; if (q.x < -10) q.x = w + 10; if (q.x > w + 10) q.x = -10; if (q.y < -10) q.y = h + 10; if (q.y > h + 10) q.y = -10; } },
    draw(g, dark) {
      for (const q of f) {
        const k = 0.5 + 0.5 * Math.sin(q.ph), r = 14 * (0.6 + k * 0.6);
        const gr = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, r);
        gr.addColorStop(0, c.color); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.globalAlpha = (dark ? 0.8 : 0.55) * (0.3 + k * 0.7); g.fillStyle = gr; g.beginPath(); g.arc(q.x, q.y, r, 0, TAU); g.fill();
        g.globalAlpha = 0.95; g.fillStyle = c.color; g.beginPath(); g.arc(q.x, q.y, 1.6, 0, TAU); g.fill();
      }
    },
  };
}
function leaves(c: Ctx): Sys {
  const cols = ['#5f8f3e', '#8aa43c', '#c28a2c', '#b5602a'];
  const l = Array.from({ length: c.n(9) }, () => ({ x: rnd(0, c.W), y: rnd(-c.H, c.H), s: rnd(6, 11), r: 0, ph: rnd(0, 6.28), vy: rnd(20, 40), c: pick(cols) }));
  return {
    step(dt, w, h) { for (const q of l) { q.y += q.vy * c.sp * dt; q.ph += dt * 1.1; q.x += Math.sin(q.ph) * 30 * c.sp * dt; q.r = Math.sin(q.ph) * 0.9 + q.ph * 0.05; if (q.y > h + 14) { q.y = -14; q.x = rnd(0, w); } } },
    draw(g) { for (const q of l) { g.save(); g.translate(q.x, q.y); g.rotate(q.r); g.globalAlpha = 0.8; leafPath(g, q.s, q.c); g.restore(); } },
  };
}
function leafPath(g: CanvasRenderingContext2D, s: number, col: string) {
  g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, s * 0.55, s, 0, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, -s); g.lineTo(0, s); g.stroke();
}
function codeRain(c: Ctx): Sys {
  const SZ = 16, gap = c.density === 1 ? 44 : c.density === 3 ? 20 : 30, chars = '01<>{}[]/;=+*#$%&ABCDEFxyz';
  const cols = Array.from({ length: Math.ceil(c.W / gap) }, (_, i) => ({ x: i * gap + 6, y: rnd(-c.H, 0), v: rnd(60, 150), t: Array.from({ length: 9 }, () => chars[Math.floor(rnd(0, chars.length))]), acc: 0 }));
  return {
    step(dt, w, h) { for (const q of cols) { q.y += q.v * c.sp * dt; q.acc += dt; if (q.acc > 0.12) { q.acc = 0; q.t.pop(); q.t.unshift(chars[Math.floor(rnd(0, chars.length))]); } if (q.y - q.t.length * SZ > h) { q.y = rnd(-120, 0); q.v = rnd(60, 150); } } },
    draw(g, dark) {
      g.font = `${SZ - 2}px ui-monospace, monospace`; g.fillStyle = c.color;
      for (const q of cols) q.t.forEach((ch, i) => { g.globalAlpha = (dark ? 0.55 : 0.4) * (1 - i / q.t.length); g.fillText(ch, q.x, q.y - i * SZ); });
      for (const q of cols) { g.globalAlpha = dark ? 0.9 : 0.7; g.fillStyle = '#ffffff'; g.fillText(q.t[0], q.x, q.y); g.fillStyle = c.color; }
    },
  };
}
function dust(c: Ctx, color = c.color, base = 34): Sys {
  const d = Array.from({ length: c.n(base) }, () => ({ x: rnd(0, c.W), y: rnd(0, c.H), r: rnd(0.6, 2.2), vx: rnd(4, 14), vy: rnd(-8, 8), ph: rnd(0, 6.28), a: rnd(0.2, 0.5) }));
  return {
    step(dt, w, h) { for (const q of d) { q.ph += dt * 0.7; q.x += (q.vx + Math.sin(q.ph) * 6) * c.sp * dt; q.y += (q.vy + Math.cos(q.ph) * 5) * c.sp * dt; if (q.x > w + 6) q.x = -6; if (q.y < -6) q.y = h + 6; if (q.y > h + 6) q.y = -6; } },
    draw(g) { g.fillStyle = color; for (const q of d) { g.globalAlpha = q.a * (0.6 + 0.4 * Math.sin(q.ph * 2)); g.beginPath(); g.arc(q.x, q.y, q.r, 0, TAU); g.fill(); } },
  };
}
function stars(c: Ctx): Sys {
  const s = Array.from({ length: c.n(46) }, () => ({ x: rnd(0, c.W), y: rnd(0, c.H * 0.75), r: rnd(0.6, 1.8), ph: rnd(0, 6.28), v: rnd(1, 3) }));
  let shoot: { x: number; y: number; life: number } | null = null, wait = rnd(3, 7);
  return {
    step(dt, w) {
      for (const q of s) q.ph += dt * q.v * c.sp;
      wait -= dt;
      if (!shoot && wait <= 0) { shoot = { x: rnd(w * 0.3, w), y: rnd(0, 120), life: 0 }; wait = rnd(7, 14); }
      if (shoot) { shoot.life += dt * 1.6 * c.sp; shoot.x -= 420 * dt * c.sp; shoot.y += 200 * dt * c.sp; if (shoot.life > 1) shoot = null; }
    },
    draw(g, dark) {
      g.fillStyle = c.color;
      for (const q of s) {
        const k = 0.5 + 0.5 * Math.sin(q.ph);
        g.globalAlpha = (dark ? 0.9 : 0.55) * (0.25 + k * 0.75);
        g.beginPath(); g.arc(q.x, q.y, q.r * (0.8 + k * 0.5), 0, TAU); g.fill();
        if (q.r > 1.4) { g.globalAlpha *= 0.6; g.fillRect(q.x - q.r * 3, q.y - 0.4, q.r * 6, 0.8); g.fillRect(q.x - 0.4, q.y - q.r * 3, 0.8, q.r * 6); }
      }
      if (shoot) {
        const gr = g.createLinearGradient(shoot.x, shoot.y, shoot.x + 90, shoot.y - 43);
        gr.addColorStop(0, c.color); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.globalAlpha = 1 - shoot.life; g.strokeStyle = gr; g.lineWidth = 2; g.beginPath(); g.moveTo(shoot.x, shoot.y); g.lineTo(shoot.x + 90, shoot.y - 43); g.stroke();
      }
    },
  };
}
// Sao bốn cánh lấp lánh (sakura / mặc định)
function sparkles(c: Ctx): Sys {
  const s = Array.from({ length: c.n(28) }, () => ({ x: rnd(0, c.W), y: rnd(0, c.H), r: rnd(3, 8), ph: rnd(0, 6.28), v: rnd(0.8, 2.2), dx: rnd(-4, 4) }));
  return {
    step(dt, w) { for (const q of s) { q.ph += dt * q.v * c.sp; q.x += q.dx * dt; if (q.x < -10) q.x = w + 10; if (q.x > w + 10) q.x = -10; } },
    draw(g, dark) {
      g.fillStyle = c.color;
      for (const q of s) {
        const k = Math.max(0, Math.sin(q.ph)), r = q.r * k;
        if (r < 0.5) continue;
        g.globalAlpha = (dark ? 0.9 : 0.7) * k;
        g.beginPath(); g.moveTo(q.x, q.y - r); g.quadraticCurveTo(q.x, q.y, q.x + r, q.y); g.quadraticCurveTo(q.x, q.y, q.x, q.y + r); g.quadraticCurveTo(q.x, q.y, q.x - r, q.y); g.quadraticCurveTo(q.x, q.y, q.x, q.y - r); g.fill();
      }
    },
  };
}
// Bướm / bướm đêm: bay lượn ngẫu nhiên, đập cánh
function flyers(c: Ctx, pal: string[], size: number, n: number, flap: number): Sys {
  const f = Array.from({ length: c.n(n) }, () => ({ x: rnd(0, c.W), y: rnd(0, c.H), a: rnd(0, TAU), va: 0, ph: rnd(0, 6.28), s: size * rnd(0.8, 1.3), col: pick(pal), v: rnd(26, 46) }));
  return {
    step(dt, w, h) {
      for (const q of f) {
        q.va += rnd(-4, 4) * dt; q.va *= 0.95; q.a += q.va * dt * 2; q.ph += dt * flap;
        q.x += Math.cos(q.a) * q.v * c.sp * dt; q.y += Math.sin(q.a) * q.v * c.sp * dt;
        if (q.x < -20 || q.x > w + 20 || q.y < -20 || q.y > h + 20) q.a = Math.atan2(h / 2 - q.y, w / 2 - q.x);
      }
    },
    draw(g) {
      for (const q of f) {
        g.save(); g.translate(q.x, q.y); g.rotate(q.a + Math.PI / 2); g.globalAlpha = 0.85;
        const w = 0.2 + 0.8 * Math.abs(Math.sin(q.ph));
        g.fillStyle = q.col;
        g.save(); g.scale(w, 1); g.beginPath(); g.ellipse(-q.s * 0.7, -q.s * 0.25, q.s * 0.7, q.s * 0.95, 0.4, 0, TAU); g.ellipse(q.s * 0.7, -q.s * 0.25, q.s * 0.7, q.s * 0.95, -0.4, 0, TAU); g.fill(); g.restore();
        g.fillStyle = 'rgba(40,30,30,.8)'; g.fillRect(-0.9, -q.s * 0.8, 1.8, q.s * 1.7);
        g.restore();
      }
    },
  };
}
function lanterns(c: Ctx): Sys {
  const l = Array.from({ length: c.n(5) }, () => ({ x: rnd(0, c.W), y: rnd(0, c.H), s: rnd(10, 17), vy: rnd(12, 24), ph: rnd(0, 6.28) }));
  return {
    step(dt, w, h) { for (const q of l) { q.y -= q.vy * c.sp * dt; q.ph += dt * 0.8; q.x += Math.sin(q.ph) * 9 * dt; if (q.y < -40) { q.y = h + 40; q.x = rnd(0, w); } } },
    draw(g) {
      for (const q of l) {
        const gr = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.s * 2.6);
        gr.addColorStop(0, 'rgba(255,170,80,.5)'); gr.addColorStop(1, 'rgba(255,170,80,0)');
        g.globalAlpha = 0.7; g.fillStyle = gr; g.beginPath(); g.arc(q.x, q.y, q.s * 2.6, 0, TAU); g.fill();
        g.globalAlpha = 0.9; g.fillStyle = '#ff9a4d'; g.beginPath(); g.ellipse(q.x, q.y, q.s * 0.7, q.s, 0, 0, TAU); g.fill();
        g.fillStyle = '#8a4a1c'; g.fillRect(q.x - q.s * 0.45, q.y - q.s - 2, q.s * 0.9, 3); g.fillRect(q.x - q.s * 0.35, q.y + q.s - 1, q.s * 0.7, 3);
        g.strokeStyle = 'rgba(138,74,28,.6)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(q.x, q.y - q.s); g.lineTo(q.x, q.y + q.s); g.stroke();
      }
    },
  };
}
function fish(c: Ctx): Sys {
  const pal = ['#ff9f5a', '#ffd166', '#7fd6f0', '#f78fb3'];
  const f = Array.from({ length: c.n(8) }, () => ({ x: rnd(0, c.W), y: rnd(c.H * 0.15, c.H * 0.9), dir: Math.random() < 0.5 ? 1 : -1, v: rnd(30, 70), s: rnd(8, 15), col: pick(pal), ph: rnd(0, 6.28) }));
  return {
    step(dt, w, h) { for (const q of f) { q.x += q.dir * q.v * c.sp * dt; q.ph += dt * 4; q.y += Math.sin(q.ph * 0.5) * 8 * dt; if (q.x > w + 50 || q.x < -50) { q.dir = q.dir > 0 ? -1 : 1; q.x = q.dir > 0 ? -40 : w + 40; q.y = rnd(h * 0.15, h * 0.9); } } },
    draw(g) {
      for (const q of f) {
        g.save(); g.translate(q.x, q.y); g.scale(q.dir, 1); g.globalAlpha = 0.7; g.fillStyle = q.col;
        g.beginPath(); g.ellipse(0, 0, q.s, q.s * 0.5, 0, 0, TAU); g.fill();
        const tw = Math.sin(q.ph) * q.s * 0.25;
        g.beginPath(); g.moveTo(-q.s * 0.9, 0); g.lineTo(-q.s * 1.65, -q.s * 0.5 + tw); g.lineTo(-q.s * 1.65, q.s * 0.5 + tw); g.closePath(); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(q.s * 0.5, -q.s * 0.1, q.s * 0.11, 0, TAU); g.fill();
        g.restore();
      }
    },
  };
}
function jelly(c: Ctx): Sys {
  const j = Array.from({ length: c.n(4) }, () => ({ x: rnd(0, c.W), y: rnd(0, c.H), s: rnd(14, 24), ph: rnd(0, 6.28), col: pick(['255,150,200', '190,150,255', '150,200,255']) }));
  return {
    step(dt, w, h) { for (const q of j) { q.ph += dt * 1.6 * c.sp; q.y += (-5 + Math.sin(q.ph) * 14) * c.sp * dt; q.x += Math.sin(q.ph * 0.4) * 6 * dt; if (q.y < -50) q.y = h + 50; if (q.y > h + 60) q.y = -40; } },
    draw(g) {
      for (const q of j) {
        const p = 1 + 0.12 * Math.sin(q.ph);
        g.save(); g.translate(q.x, q.y); g.globalAlpha = 0.5;
        g.fillStyle = `rgba(${q.col},.55)`; g.beginPath(); g.ellipse(0, 0, q.s * p, q.s * 0.85 / p, 0, Math.PI, 0); g.fill();
        g.strokeStyle = `rgba(${q.col},.7)`; g.lineWidth = 1.4;
        for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(k * q.s * 0.35, 0); g.quadraticCurveTo(k * q.s * 0.35 + Math.sin(q.ph + k) * 6, q.s * 0.9, k * q.s * 0.3 + Math.sin(q.ph * 1.3 + k) * 8, q.s * 1.8); g.stroke(); }
        g.restore();
      }
    },
  };
}
function seeds(c: Ctx): Sys {
  const s = Array.from({ length: c.n(10) }, () => ({ x: rnd(0, c.W), y: rnd(0, c.H), s: rnd(8, 14), vx: rnd(10, 24), vy: rnd(-10, -22), ph: rnd(0, 6.28) }));
  return {
    step(dt, w, h) { for (const q of s) { q.ph += dt; q.x += (q.vx + Math.sin(q.ph) * 8) * c.sp * dt; q.y += q.vy * c.sp * dt; if (q.x > w + 20) q.x = -20; if (q.y < -20) { q.y = h + 20; q.x = rnd(0, w); } } },
    draw(g, dark) {
      g.strokeStyle = dark ? '#ffffff' : '#9a9378'; g.fillStyle = g.strokeStyle; g.lineWidth = 0.8;
      for (const q of s) {
        g.save(); g.translate(q.x, q.y); g.rotate(Math.sin(q.ph) * 0.3); g.globalAlpha = 0.75;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(0, q.s); g.stroke();
        for (let k = -3; k <= 3; k++) { const a = (k * 0.42) - Math.PI / 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * q.s * 0.8, Math.sin(a) * q.s * 0.8); g.stroke(); g.beginPath(); g.arc(Math.cos(a) * q.s * 0.8, Math.sin(a) * q.s * 0.8, 0.9, 0, TAU); g.fill(); }
        g.restore();
      }
    },
  };
}
// Đàn chim / máy bay giấy: thỉnh thoảng bay ngang màn hình
function crossing(c: Ctx, kind: 'bird' | 'plane'): Sys {
  type B = { x: number; y: number; ph: number };
  let birds: B[] = [], dir = 1, wait = rnd(2, 5);
  return {
    step(dt, w, h) {
      if (!birds.length) {
        wait -= dt;
        if (wait <= 0) {
          dir = Math.random() < 0.5 ? 1 : -1;
          const y = rnd(h * 0.1, h * 0.4), n = kind === 'bird' ? 7 : 1;
          birds = Array.from({ length: n }, (_, i) => ({ x: (dir > 0 ? -40 : w + 40) - dir * Math.ceil(i / 2) * 26, y: y + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 11, ph: rnd(0, 6) }));
        }
        return;
      }
      for (const b of birds) { b.x += dir * (kind === 'bird' ? 70 : 90) * c.sp * dt; b.ph += dt * 8; if (kind === 'plane') b.y -= 8 * dt; }
      if (birds.every((b) => (dir > 0 ? b.x > w + 60 : b.x < -60))) { birds = []; wait = rnd(10, 20) / c.sp; }
    },
    draw(g, dark) {
      for (const b of birds) {
        g.save(); g.translate(b.x, b.y); g.scale(dir, 1); g.globalAlpha = 0.75;
        if (kind === 'bird') {
          g.strokeStyle = dark ? '#d8e4d0' : '#2c3a2a'; g.lineWidth = 1.6; const w = Math.sin(b.ph) * 4;
          g.beginPath(); g.moveTo(-9, -3 + w); g.quadraticCurveTo(-4, -6, 0, 0); g.quadraticCurveTo(4, -6, 9, -3 + w); g.stroke();
        } else {
          g.fillStyle = dark ? '#efe3c4' : '#fbf3de'; g.strokeStyle = dark ? '#8a7b57' : '#9a8a60'; g.lineWidth = 1;
          g.beginPath(); g.moveTo(16, 0); g.lineTo(-12, -7); g.lineTo(-6, 0); g.lineTo(-12, 6); g.closePath(); g.fill(); g.stroke();
          g.beginPath(); g.moveTo(16, 0); g.lineTo(-6, 0); g.stroke();
        }
        g.restore();
      }
    },
  };
}
function pages(c: Ctx): Sys {
  const p = Array.from({ length: c.n(8) }, () => ({ x: rnd(0, c.W), y: rnd(-c.H, c.H), s: rnd(10, 16), ph: rnd(0, 6.28), vy: rnd(20, 38), r: rnd(-0.5, 0.5) }));
  return {
    step(dt, w, h) { for (const q of p) { q.ph += dt * 1.3; q.y += q.vy * c.sp * dt; q.x += Math.sin(q.ph * 0.8) * 24 * c.sp * dt; if (q.y > h + 24) { q.y = -24; q.x = rnd(0, w); } } },
    draw(g, dark) {
      for (const q of p) {
        g.save(); g.translate(q.x, q.y); g.rotate(q.r + Math.sin(q.ph) * 0.4); g.scale(Math.max(0.2, Math.abs(Math.cos(q.ph))), 1); g.globalAlpha = 0.8;
        g.fillStyle = dark ? '#d9c9a0' : '#f6ecd2'; g.strokeStyle = dark ? '#8a7b57' : '#b8a47a'; g.lineWidth = 0.8;
        g.fillRect(-q.s * 0.4, -q.s * 0.5, q.s * 0.8, q.s); g.strokeRect(-q.s * 0.4, -q.s * 0.5, q.s * 0.8, q.s);
        g.beginPath(); for (let k = -2; k <= 2; k++) { g.moveTo(-q.s * 0.28, k * q.s * 0.16); g.lineTo(q.s * 0.28, k * q.s * 0.16); } g.stroke();
        g.restore();
      }
    },
  };
}
function inkdrops(c: Ctx): Sys {
  type D = { x: number; y: number; t: number; max: number };
  const d: D[] = []; let wait = 0.5;
  return {
    step(dt, w, h) { wait -= dt; if (wait <= 0 && d.length < 8) { d.push({ x: rnd(0, w), y: rnd(0, h), t: 0, max: rnd(30, 70) }); wait = rnd(1.4, 3.2) / c.sp; } for (const q of d) q.t += dt * 0.45 * c.sp; for (let i = d.length - 1; i >= 0; i--) if (d[i].t >= 1) d.splice(i, 1); },
    draw(g, dark) {
      g.strokeStyle = dark ? '#d6c3a0' : '#3b2a1e'; g.fillStyle = g.strokeStyle; g.lineWidth = 1.2;
      for (const q of d) {
        const k = 1 - (1 - q.t) * (1 - q.t);
        g.globalAlpha = 0.32 * (1 - q.t); g.beginPath(); g.arc(q.x, q.y, q.max * k, 0, TAU); g.stroke();
        g.globalAlpha = 0.4 * (1 - q.t); g.beginPath(); g.arc(q.x, q.y, Math.max(1, q.max * 0.14 * (1 - q.t * 0.6)), 0, TAU); g.fill();
      }
    },
  };
}
function embers(c: Ctx): Sys {
  const e = Array.from({ length: c.n(22) }, () => ({ x: rnd(0, c.W), y: rnd(0, c.H), s: rnd(1.2, 3), vy: rnd(18, 44), ph: rnd(0, 6.28) }));
  return {
    step(dt, w, h) { for (const q of e) { q.ph += dt * 3; q.y -= q.vy * c.sp * dt; q.x += Math.sin(q.ph) * 12 * dt; if (q.y < -10) { q.y = h + 10; q.x = rnd(0, w); } } },
    draw(g, dark) {
      for (const q of e) {
        const k = 0.5 + 0.5 * Math.sin(q.ph * 1.7), r = q.s * 4;
        const gr = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, r);
        gr.addColorStop(0, c.color); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.globalAlpha = (dark ? 0.8 : 0.6) * (0.4 + k * 0.6); g.fillStyle = gr; g.beginPath(); g.arc(q.x, q.y, r, 0, TAU); g.fill();
        g.globalAlpha = 0.95; g.fillStyle = c.color; g.beginPath(); g.arc(q.x, q.y, q.s * 0.7, 0, TAU); g.fill();
      }
    },
  };
}
function net(c: Ctx): Sys {
  const p = Array.from({ length: c.n(38) }, () => ({ x: rnd(0, c.W), y: rnd(0, c.H), vx: rnd(-14, 14), vy: rnd(-14, 14) }));
  return {
    step(dt, w, h) { for (const q of p) { q.x += q.vx * c.sp * dt; q.y += q.vy * c.sp * dt; if (q.x < 0 || q.x > w) q.vx *= -1; if (q.y < 0 || q.y > h) q.vy *= -1; } },
    draw(g, dark) {
      g.strokeStyle = c.color; g.fillStyle = c.color; g.lineWidth = 0.8;
      for (let i = 0; i < p.length; i++) {
        for (let j = i + 1; j < p.length; j++) { const d = Math.hypot(p[i].x - p[j].x, p[i].y - p[j].y); if (d < 130) { g.globalAlpha = (dark ? 0.35 : 0.3) * (1 - d / 130); g.beginPath(); g.moveTo(p[i].x, p[i].y); g.lineTo(p[j].x, p[j].y); g.stroke(); } }
        g.globalAlpha = dark ? 0.7 : 0.5; g.beginPath(); g.arc(p[i].x, p[i].y, 1.8, 0, TAU); g.fill();
      }
    },
  };
}

function binaryRise(c: Ctx): Sys {
  const d = Array.from({ length: c.n(46) }, () => ({ x: rnd(0, c.W), y: rnd(0, c.H), v: rnd(30, 90), ch: Math.random() < 0.5 ? '0' : '1', s: rnd(10, 17), a: rnd(0.2, 0.6), t: rnd(0, 3) }));
  return {
    step(dt, w, h) { for (const q of d) { q.y -= q.v * c.sp * dt; q.t += dt; if (q.t > 0.8) { q.t = 0; q.ch = Math.random() < 0.5 ? '0' : '1'; } if (q.y < -12) { q.y = h + 12; q.x = rnd(0, w); } } },
    draw(g) { g.fillStyle = c.color; for (const q of d) { g.globalAlpha = q.a; g.font = `${q.s}px ui-monospace, monospace`; g.fillText(q.ch, q.x, q.y); } },
  };
}
function hexDrift(c: Ctx): Sys {
  const H = '0123456789ABCDEF', mk = () => H[Math.floor(rnd(0, 16))] + H[Math.floor(rnd(0, 16))];
  const d = Array.from({ length: c.n(22) }, () => ({ x: rnd(0, c.W), y: rnd(0, c.H), v: rnd(14, 46), t: mk(), a: rnd(0.15, 0.45), k: rnd(0, 2) }));
  return {
    step(dt, w) { for (const q of d) { q.x += q.v * c.sp * dt; q.k += dt; if (q.k > 1.4) { q.k = 0; q.t = mk(); } if (q.x > w + 20) { q.x = -20; } } },
    draw(g) { g.fillStyle = c.color; g.font = '13px ui-monospace, monospace'; for (const q of d) { g.globalAlpha = q.a; g.fillText(q.t, q.x, q.y); } },
  };
}
function packets(c: Ctx): Sys {
  const rows = Array.from({ length: c.n(7) }, (_, i) => ({ y: ((i + 1) / (c.n(7) + 1)) * c.H, x: rnd(0, c.W), v: rnd(120, 280) * (Math.random() < 0.5 ? 1 : -1) }));
  return {
    step(dt, w) { for (const q of rows) { q.x += q.v * c.sp * dt; if (q.x > w + 30) q.x = -30; if (q.x < -30) q.x = w + 30; } },
    draw(g, dark) {
      g.strokeStyle = c.color; g.lineWidth = 1; g.fillStyle = c.color;
      for (const q of rows) { g.globalAlpha = 0.08; g.beginPath(); g.moveTo(0, q.y); g.lineTo(c.W, q.y); g.stroke(); g.globalAlpha = dark ? 0.85 : 0.65; g.fillRect(q.x, q.y - 2, 12, 4); g.globalAlpha = 0.3; g.fillRect(q.x - Math.sign(q.v) * 16, q.y - 1.5, 10, 3); }
    },
  };
}
function balloons(c: Ctx): Sys {
  const cols = ['#ff7a59', '#ffb347', '#c06ad8', '#ff8fb1', '#ffd27a'];
  const b = Array.from({ length: c.n(5) }, () => ({ x: rnd(0, c.W), y: rnd(c.H * 0.2, c.H), v: rnd(8, 20), r: rnd(14, 26), ph: rnd(0, 6.28), col: cols[Math.floor(rnd(0, cols.length))] }));
  return {
    step(dt, w, h) { for (const q of b) { q.ph += dt * 0.6; q.y -= q.v * c.sp * dt; q.x += Math.sin(q.ph) * 10 * c.sp * dt; if (q.y < -80) { q.y = h + 80; q.x = rnd(0, w); } } },
    draw(g, dark) {
      for (const q of b) {
        g.globalAlpha = dark ? 0.75 : 0.6; g.fillStyle = q.col; g.beginPath(); g.ellipse(q.x, q.y, q.r, q.r * 1.15, 0, 0, TAU); g.fill();
        g.globalAlpha = 0.35; g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(q.x - q.r * 0.3, q.y - q.r * 0.3, q.r * 0.25, q.r * 0.4, -0.5, 0, TAU); g.fill();
        g.globalAlpha = 0.6; g.strokeStyle = '#6b4a3a'; g.lineWidth = 1; g.beginPath(); g.moveTo(q.x - q.r * 0.5, q.y + q.r); g.lineTo(q.x - 4, q.y + q.r * 1.7); g.moveTo(q.x + q.r * 0.5, q.y + q.r); g.lineTo(q.x + 4, q.y + q.r * 1.7); g.stroke(); g.fillStyle = '#8a5a3a'; g.fillRect(q.x - 4, q.y + q.r * 1.7, 8, 6);
      }
    },
  };
}

const CANVAS: Record<string, (c: Ctx) => Sys> = {
  'glass.sparkles': sparkles, 'default.embers': embers, 'default.net': net, 'default.sparkles': sparkles,
  'sakura.petals': (c) => petals(c), 'sakura.petalsfar': (c) => petals(c, { sz: 0.55, al: 0.45, vy: 0.55, n: 30 }), 'sakura.lanterns': lanterns,
  'sakura.butterflies': (c) => flyers(c, ['#f7a8c4', '#ffd36b', '#c9a0ff', '#8fd0ff'], 7, 6, 9), 'sakura.sparkles': sparkles,
  'ocean.bubbles': bubbles, 'ocean.fish': fish, 'ocean.jelly': jelly, 'ocean.plankton': (c) => dust(c, '#a8ecff', 50),
  'forest.fireflies': fireflies, 'forest.leaves': leaves, 'forest.butterflies': (c) => flyers(c, ['#e8d26a', '#9be86a', '#ffb14a', '#d6f0ff'], 6.5, 5, 8),
  'forest.seeds': seeds, 'forest.pollen': (c) => dust(c, '#f2d675', 40), 'forest.birds': (c) => crossing(c, 'bird'),
  'paper.dust': (c) => dust(c), 'paper.pages': pages, 'paper.inkdrops': inkdrops, 'paper.moths': (c) => flyers(c, ['#cdb68a', '#bfa77a'], 5, 4, 14), 'paper.planes': (c) => crossing(c, 'plane'),
  'terminal.rain': codeRain, 'terminal.binary': binaryRise, 'terminal.hex': hexDrift, 'terminal.packets': packets,
  'sunset.stars': stars, 'sunset.birds': (c) => crossing(c, 'bird'), 'sunset.lanterns': lanterns, 'sunset.sparkles': sparkles, 'sunset.balloons': balloons, 'sunset.fireflies': fireflies,
};

// ---------- Hiệu ứng theo con trỏ ----------
type P = { x: number; y: number; vx: number; vy: number; t: number; life: number; r: number; rot: number; k: string; col?: string };
const POINTER: Record<string, { trail: string; burst: string }> = {
  default: { trail: 'spark', burst: 'spark' }, sakura: { trail: 'petal', burst: 'petal' }, ocean: { trail: 'ring', burst: 'bubble' },
  forest: { trail: 'glow', burst: 'leaf' }, paper: { trail: 'ink', burst: 'ink' },
  glass: { trail: 'spark', burst: 'spark' }, terminal: { trail: 'code', burst: 'code' }, sunset: { trail: 'spark', burst: 'spark' },
};
const CH = '01<>{}/;=$#&*';
function drawP(g: CanvasRenderingContext2D, p: P, color: string, dark: boolean) {
  const k = p.t / p.life, a = 1 - k;
  g.save(); g.translate(p.x, p.y);
  switch (p.k) {
    case 'petal': g.rotate(p.rot); g.globalAlpha = a * 0.9; g.fillStyle = color; petalPath(g, p.r); g.fill(); break;
    case 'ring': g.globalAlpha = a * 0.7; g.strokeStyle = color; g.lineWidth = 1.4; g.beginPath(); g.arc(0, 0, 3 + k * 26, 0, TAU); g.stroke(); break;
    case 'bubble': g.globalAlpha = a * 0.8; g.strokeStyle = color; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, p.r, 0, TAU); g.stroke(); break;
    case 'glow': { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 10); gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a * (dark ? 0.9 : 0.6); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.fill(); break; }
    case 'leaf': g.rotate(p.rot); g.globalAlpha = a; leafPath(g, p.r, p.col || '#7aa23c'); break;
    case 'code': g.globalAlpha = a * 0.9; g.fillStyle = color; g.font = '13px ui-monospace, monospace'; g.fillText(CH[Math.floor(p.rot * 7) % CH.length], 0, 0); break;
    case 'ink': g.globalAlpha = a * 0.55; g.fillStyle = dark ? '#d6c3a0' : '#3b2a1e'; g.beginPath(); g.arc(0, 0, Math.max(0.5, p.r * (1 - k * 0.5)), 0, TAU); g.fill(); break;
    default: { const r = p.r * (1 - k * 0.4); g.globalAlpha = a; g.fillStyle = color; g.beginPath(); g.moveTo(0, -r); g.quadraticCurveTo(0, 0, r, 0); g.quadraticCurveTo(0, 0, 0, r); g.quadraticCurveTo(0, 0, -r, 0); g.quadraticCurveTo(0, 0, 0, -r); g.fill(); }
  }
  g.restore();
}

function CanvasFx({ skin, ids, trail, burst, density, speed, color }: { skin: string; ids: string[]; trail: boolean; burst: boolean; density: 1 | 2 | 3; speed: 1 | 2 | 3; color: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const key = ids.join(',') + (trail ? 't' : '') + (burst ? 'b' : '');
  useEffect(() => {
    const cv = ref.current;
    const g = cv?.getContext('2d');
    if (!cv || !g) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const sp = speed === 1 ? 0.6 : speed === 3 ? 1.6 : 1, dm = density === 1 ? 0.5 : density === 3 ? 1.7 : 1;
    let W = 0, H = 0, raf = 0, last = 0, systems: Sys[] = [];
    const pts: P[] = [];
    const st = POINTER[skin] || POINTER.default;
    const build = () => {
      const mobile = W < 640;
      const ctx: Ctx = { W, H, sp, color, density, n: (b) => Math.max(3, Math.round(b * dm * (mobile ? 0.55 : 1))) };
      systems = ids.map((id) => CANVAS[id]?.(ctx)).filter(Boolean) as Sys[];
    };
    const resize = () => {
      W = window.innerWidth; H = window.innerHeight;
      cv.width = W * dpr; cv.height = H * dpr; cv.style.width = `${W}px`; cv.style.height = `${H}px`;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
    };
    resize();
    let lx = -99, ly = -99, lt = 0;
    const onMove = (e: PointerEvent) => {
      if (still || !trail) return;
      const now = performance.now();
      if (now - lt < 45 || Math.hypot(e.clientX - lx, e.clientY - ly) < 6) return;
      lt = now; lx = e.clientX; ly = e.clientY;
      pts.push({ x: e.clientX, y: e.clientY, vx: rnd(-12, 12), vy: st.trail === 'petal' || st.trail === 'ink' ? rnd(8, 26) : rnd(-18, 4), t: 0, life: rnd(0.7, 1.2), r: st.trail === 'petal' ? rnd(4, 7) : rnd(1.5, 3), rot: rnd(0, 6), k: st.trail });
      if (pts.length > 160) pts.splice(0, pts.length - 160);
    };
    const onDown = (e: PointerEvent) => {
      if (still || !burst) return;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU + rnd(-0.2, 0.2), v = rnd(60, 150);
        pts.push({ x: e.clientX, y: e.clientY, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (st.burst === 'bubble' ? 30 : 0), t: 0, life: rnd(0.7, 1.3), r: st.burst === 'bubble' ? rnd(2, 6) : st.burst === 'leaf' ? rnd(4, 7) : st.burst === 'ink' ? rnd(1.5, 4) : st.burst === 'petal' ? rnd(4, 7) : rnd(3, 6), rot: rnd(0, 6), k: st.burst, col: pick(['#5f8f3e', '#8aa43c', '#c28a2c']) });
      }
      if (pts.length > 200) pts.splice(0, pts.length - 200);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    const frame = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
      last = t;
      if (!document.hidden) {
        const dark = document.documentElement.dataset.theme === 'dark';
        g.clearRect(0, 0, W, H);
        for (const s of systems) { if (!still) s.step(dt, W, H); g.save(); s.draw(g, dark); g.restore(); }
        for (let i = pts.length - 1; i >= 0; i--) {
          const p = pts[i];
          p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 2;
          if (p.k === 'leaf' || p.k === 'ink') p.vy += 140 * dt; else p.vx *= 0.98;
          if (p.t >= p.life) pts.splice(i, 1); else drawP(g, p, color, dark);
        }
      }
      if (!still) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    window.addEventListener('resize', resize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerdown', onDown); };
  }, [key, skin, density, speed, color]); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[54]" />;
}

const BOOT = ['[ OK ] khởi tạo nhân hệ thống', '[ OK ] nạp mô-đun mạng', '[ OK ] mount /dev/baochat', '[ OK ] bật dịch vụ chat', '[ .. ] chờ kết nối', '[ OK ] sẵn sàng', '[ OK ] đồng bộ bộ nhớ', '[ OK ] kiểm tra token'];
const Blossom = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    {[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={Math.cos((i / 5) * TAU) * 6} cy={Math.sin((i / 5) * TAU) * 6} r={5.2} fill="#f6b4cb" />)}
    <circle r={2.6} fill="#f9d86a" />
  </g>
);
const Vine = ({ h, left, i }: { h: number; left: string; i: number }) => (
  <svg className="fx-vine" width="26" height={h} viewBox={`0 0 26 ${h}`} style={{ left, animationDelay: `${-i * 0.9}s`, animationDuration: `${4 + (i % 3)}s` }}>
    <path d={`M13,0 C5,${h * 0.3} 21,${h * 0.6} 13,${h - 8}`} fill="none" stroke="rgb(var(--primary) / .55)" strokeWidth="2" />
    {[0.25, 0.5, 0.75].map((t, k) => <ellipse key={k} cx={k % 2 ? 20 : 6} cy={h * t} rx="6" ry="3" fill="rgb(var(--primary) / .5)" transform={`rotate(${k % 2 ? 30 : -30} ${k % 2 ? 20 : 6} ${h * t})`} />)}
    <ellipse cx="13" cy={h - 6} rx="5" ry="3" fill="rgb(var(--accent) / .55)" />
  </svg>
);

function Dom({ k, tint }: { k: string; tint: string }) {
  switch (k) {
    case 'sakura.mist': return <div aria-hidden className="fx-mist-pink" />;
    case 'sakura.branch': return (
      <svg aria-hidden className="fx-branch" viewBox="0 0 240 170"><path d="M240,6 C190,22 150,28 110,58 C84,78 62,96 30,104 M170,28 C165,50 150,62 140,78 M120,52 C112,40 98,34 90,22 M78,84 C70,100 52,108 44,124" fill="none" stroke="#7a5238" strokeWidth="3" strokeLinecap="round" />{[[110, 58], [150, 28], [140, 78], [90, 22], [62, 96], [30, 104], [44, 124], [190, 20]].map(([x, y], i) => <Blossom key={i} x={x} y={y} />)}</svg>
    );
    case 'sakura.breeze': return <div aria-hidden className="fx-breeze"><i /><i /><i /><i /></div>;
    case 'ocean.rays': return <div aria-hidden className="fx-rays"><i /><i /><i /></div>;
    case 'ocean.waves': return (
      <div aria-hidden className="fx-waves" style={{ color: tint }}>
        {[0, 1].map((n) => (
          <div key={n} className={`fx-wave-track ${n ? 'fx-wave-b' : ''}`}>
            {[0, 1].map((j) => <svg key={j} viewBox="0 0 1200 60" preserveAspectRatio="none"><path d="M0,30 C75,0 225,60 300,30 C375,0 525,60 600,30 C675,0 825,60 900,30 C975,0 1125,60 1200,30 L1200,60 L0,60 Z" fill="currentColor" /></svg>)}
          </div>
        ))}
      </div>
    );
    case 'ocean.caustics': return <div aria-hidden className="fx-caustics"><i /><i /><i /><i /></div>;
    case 'ocean.seaweed': return (
      <div aria-hidden className="fx-seaweed">{['6%', '22%', '44%', '63%', '80%', '93%'].map((l, i) => (
        <svg key={i} width="44" height="92" viewBox="0 0 44 92" style={{ left: l, animationDelay: `${-i * 0.7}s` }}><path d="M12,92 C4,66 22,50 10,20 M22,92 C18,60 34,44 26,8 M32,92 C26,70 40,58 34,36" fill="none" strokeWidth="5" strokeLinecap="round" /></svg>
      ))}</div>
    );
    case 'forest.fog': return <div aria-hidden className="fx-fog"><i /><i /></div>;
    case 'forest.shafts': return <div aria-hidden className="fx-shafts"><i /><i /><i /></div>;
    case 'forest.vines': return <div aria-hidden className="fx-vines">{['34%', '48%', '61%', '73%', '84%', '94%'].map((l, i) => <Vine key={i} left={l} h={56 + (i % 3) * 26} i={i} />)}</div>;
    case 'paper.candle': return <div aria-hidden className="fx-candle"><i /><b /></div>;
    case 'paper.lightleak': return <div aria-hidden className="fx-leak"><i /></div>;
    case 'paper.curl': return <div aria-hidden className="fx-curl" />;
    case 'paper.caret': return <div aria-hidden className="fx-caret" />;
    case 'glass.orbs':
    case 'default.orbs': return <div aria-hidden className="fx-orbs"><i /><i /><i /><i /></div>;
    case 'glass.aurora':
    case 'default.aurora': return <div aria-hidden className="fx-aurora"><i /></div>;
    case 'default.shapes': return <div aria-hidden className="fx-shapes"><i /><i /><i /><i /><i /><i /><i /></div>;
    case 'default.topline': return <div aria-hidden className="fx-topline"><i /></div>;
    case 'terminal.scan': return <div aria-hidden className="fx-scan"><i /></div>;
    case 'terminal.cursor': return <div aria-hidden className="fx-cursor" style={{ background: tint }} />;
    case 'terminal.glitch': return <div aria-hidden className="fx-glitch"><i /><i /><i /></div>;
    case 'terminal.radar': return <div aria-hidden className="fx-radar" style={{ color: tint }}><i /></div>;
    case 'terminal.boot': return <div aria-hidden className="fx-boot" style={{ color: tint }}><div>{BOOT.map((t, i) => <p key={i}>{t}</p>)}{BOOT.map((t, i) => <p key={`b${i}`}>{t}</p>)}</div></div>;
    case 'terminal.flicker': return <div aria-hidden className="fx-flicker" />;
    case 'sunset.rays': return <div aria-hidden className="fx-sunrays"><i /></div>;
    case 'sunset.sea': return <div aria-hidden className="fx-sea"><i /><i /><i /><i /></div>;
    case 'sunset.haze': return <div aria-hidden className="fx-haze" />;
    case 'sunset.clouds': return <div aria-hidden className="fx-clouds"><i /><i /><i /></div>;
    case 'sunset.glow': return <div aria-hidden className="fx-sun" />;
    default: return null;
  }
}

// Hiệu ứng nền riêng của từng giao diện tổng thể (tắt khi Noel đang bật).
export default function SkinFx() {
  const [id, setId] = useState('default');
  const [o, setO] = useState<SkinOpts>({});
  const [lite, setLiteS] = useState(false);
  useEffect(() => {
    const sync = () => {
      setLiteS(getLite());
      const noel = getNoelPref() && noelState().active;
      const p = getSkinPref();
      const sid = noel ? '' : p.id === 'custom' ? '' : p.id;
      setId(sid);
      setO(sid ? getSkinOpts(sid) : {});
    };
    sync();
    window.addEventListener(SKIN_EVENT, sync);
    window.addEventListener(NOEL_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener(SKIN_EVENT, sync); window.removeEventListener(NOEL_EVENT, sync); window.removeEventListener('storage', sync); };
  }, []);
  const meta = id ? fxMeta(id) : null;
  if (!meta || lite) return null;
  const tint = (meta.tints.find((t) => t.id === o.tint) || meta.tints[0]).color;
  const act = meta.layers.filter((l) => !l.css && layerEnabled(l, o.layers)).map((l) => l.id);
  const canvasIds = act.map((l) => `${id}.${l}`).filter((k) => CANVAS[k]);
  const trail = act.includes('trail'), burst = act.includes('burst');
  return (
    <>
      {act.map((l) => <Dom key={l} k={`${id}.${l}`} tint={tint} />)}
      {(canvasIds.length > 0 || trail || burst) && <CanvasFx skin={id} ids={canvasIds} trail={trail} burst={burst} density={o.density || 2} speed={o.speed || 2} color={tint} />}
    </>
  );
}
