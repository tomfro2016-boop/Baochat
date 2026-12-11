'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { ErrorNote, OkNote, Section } from '@/components/ui';
import { SKINS } from '@/lib/client/skin';
import { exportBackup, getAuto, getLite, importBackup, setAuto, setLite, type AutoPref } from '@/lib/client/skinextras';

export default function SkinExtras() {
  const [a, setA] = useState<AutoPref>({ mode: 'off', day: 'sunset', night: 'terminal' });
  const [lite, setL] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const fr = useRef<HTMLInputElement>(null);
  useEffect(() => { setA(getAuto()); setL(getLite()); }, []);
  const upd = (p: Partial<AutoPref>) => { const n = { ...a, ...p }; setA(n); setAuto(n); };
  const sel = 'input !py-1.5 text-sm';
  const opts = SKINS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>);

  function dl() {
    const b = new Blob([exportBackup()], { type: 'application/json' });
    const u = URL.createObjectURL(b);
    const l = document.createElement('a'); l.href = u; l.download = 'baochat-giao-dien.json'; l.click();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  }
  async function up(f?: File) {
    setErr(''); setMsg('');
    if (!f) return;
    try { const n = importBackup(await f.text()); setMsg(`Đã khôi phục ${n} mục cài đặt giao diện.`); } catch (e) { setErr((e as Error).message); }
  }

  return (
    <Section title="Tiện ích giao diện" hint="Tự động hoá và sao lưu. Chỉ lưu trên thiết bị này.">
      <div className="space-y-4 text-sm">
        <div>
          <p className="mb-1.5 font-medium">Tự đổi giao diện</p>
          <div className="flex flex-wrap gap-2">
            {([['off', 'Tắt'], ['time', 'Theo giờ (ngày / đêm)'], ['daily', 'Mỗi ngày một giao diện']] as const).map(([k, l]) => (
              <button key={k} onClick={() => upd({ mode: k })} className={`rounded-full border px-3 py-1.5 ${a.mode === k ? 'border-transparent bg-primary text-on-primary' : 'border-line text-muted'}`}>{l}</button>
            ))}
          </div>
          {a.mode === 'time' && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-muted">6h–18h:</span><select className={sel} value={a.day} onChange={(e) => upd({ day: e.target.value })}>{opts}</select>
              <span className="text-muted">18h–6h:</span><select className={sel} value={a.night} onChange={(e) => upd({ night: e.target.value })}>{opts}</select>
            </div>
          )}
          <p className="mt-1.5 text-xs text-muted">Chạy khi bạn mở hoặc quay lại Baochat. Không ghi đè giao diện tự tải lên.</p>
        </div>
        <button type="button" role="switch" aria-checked={lite} onClick={() => { setL(!lite); setLite(!lite); }} className="flex w-full items-center gap-3 rounded-xl border border-line px-4 py-2.5 text-left hover:bg-surface2">
          <span className="flex-1"><span className="block">Chế độ nhẹ</span><span className="block text-xs text-muted">Tắt mọi hiệu ứng động nền để tiết kiệm pin và giúp máy yếu mượt hơn.</span></span>
          <span className={`relative h-6 w-11 shrink-0 rounded-full ${lite ? 'bg-primary' : 'bg-line'}`}><span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${lite ? 'translate-x-5' : ''}`} /></span>
        </button>
        <div>
          <p className="mb-1.5 font-medium">Sao lưu giao diện</p>
          <div className="flex flex-wrap gap-2">
            <button onClick={dl} className="btn-ghost inline-flex items-center gap-1.5"><Download size={15} /> Xuất tệp</button>
            <button onClick={() => fr.current?.click()} className="btn-ghost inline-flex items-center gap-1.5"><Upload size={15} /> Nhập tệp</button>
            <input ref={fr} type="file" accept="application/json,.json" hidden onChange={(e) => { up(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
          <p className="mt-1.5 text-xs text-muted">Gồm giao diện, tuỳ chỉnh hiệu ứng, Noel, kỷ lục trò chơi. Ảnh nền tự tải lên không nằm trong tệp.</p>
          {msg && <OkNote>{msg}</OkNote>}{err && <ErrorNote>{err}</ErrorNote>}
        </div>
      </div>
    </Section>
  );
}
