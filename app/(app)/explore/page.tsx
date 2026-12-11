'use client';

import { useEffect, useRef, useState } from 'react';
import { Copy, Play, Save, Sparkles } from 'lucide-react';
import { Page } from '@/components/ui';
import ArtifactThumb from '@/components/ArtifactThumb';
import { EXPLORE_CATS, isSvg, TEMPLATES } from '@/lib/client/explore';
import { TEMPLATES2 } from '@/lib/client/explore2';
import { openArtifact, saveArtifact, listArtifacts, ARTIFACT_STORE_EVENT } from '@/lib/client/artifacts';
import { aiArtifact } from '@/lib/client/artifactai';

const ALL = [...TEMPLATES, ...TEMPLATES2];
const IDEAS = ['Trang giới thiệu quán trà sữa có menu và bản đồ', 'Trò chơi đoán số có điểm cao', 'Bảng tính chi tiêu tuần có biểu đồ cột', 'Đồng hồ thế giới 4 múi giờ', 'Thiệp sinh nhật có pháo hoa'];

export default function ExplorePage() {
  const [cat, setCat] = useState('Tất cả');
  const [q, setQ] = useState('');
  const [note, setNote] = useState('');
  const [ask, setAsk] = useState('');
  const [busy, setBusy] = useState(false);
  const [mine, setMine] = useState(0);
  const box = useRef<HTMLInputElement>(null);
  const list = ALL.filter((t) => (cat === 'Tất cả' || t.cat === cat) && (!q || (t.title + t.desc).toLowerCase().includes(q.toLowerCase())));
  const flash = (t: string) => { setNote(t); setTimeout(() => setNote(''), 2600); };
  useEffect(() => { const f = () => setMine(listArtifacts().length); f(); window.addEventListener(ARTIFACT_STORE_EVENT, f); return () => window.removeEventListener(ARTIFACT_STORE_EVENT, f); }, []);
  const make = async (text = ask) => {
    if (text.trim().length < 3 || busy) return;
    setBusy(true);
    try {
      const r = await aiArtifact(text);
      const s = saveArtifact({ title: r.title, lang: 'html', code: r.code });
      openArtifact({ id: s?.id, title: r.title, lang: 'html', code: r.code });
      setAsk('');
    } catch (e) { flash(e instanceof Error ? e.message : 'Không tạo được'); }
    setBusy(false);
  };
  return (
    <Page title="Khám phá" wide subtitle="Ứng dụng và thiết kế chạy được ngay. Xem trước sống, mở thử, lưu về Artifact của bạn, hoặc nhờ AI làm bản riêng.">
      <div className="card mb-6 p-4">
        <p className="mb-2 flex items-center gap-2 text-sm font-medium"><Sparkles size={15} className="text-primary" /> Tạo một artifact mới bằng AI</p>
        <div className="flex flex-wrap gap-2">
          <input ref={box} className="input min-w-[12rem] flex-1" placeholder="Mô tả trang hoặc ứng dụng bạn muốn…" value={ask} onChange={(e) => setAsk(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void make(); }} />
          <button className="btn btn-primary" disabled={busy || ask.trim().length < 3} onClick={() => void make()}>{busy ? 'Đang tạo…' : 'Tạo'}</button>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">{IDEAS.map((i) => <button key={i} className="rounded-full border border-line px-2.5 py-1 text-[11px] text-muted hover:bg-surface2" onClick={() => setAsk(i)}>{i}</button>)}</div>
        <p className="mt-2 text-[11px] text-muted">Dùng chung hạn mức token với Studio. Kết quả mở ngay trong khung Artifact và tự lưu vào “Artifact của tôi” ({mine} đã lưu).</p>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input className="input !w-auto min-w-[10rem] flex-1" placeholder={`Tìm trong ${ALL.length} mẫu…`} value={q} onChange={(e) => setQ(e.target.value)} />
        {EXPLORE_CATS.map((c) => (
          <button key={c} onClick={() => setCat(c)} className={`rounded-full border px-3 py-1.5 text-xs ${cat === c ? 'border-transparent bg-primary text-on-primary' : 'border-line text-muted'}`}>{c}</button>
        ))}
      </div>
      {note && <p className="mb-3 text-sm text-primary">{note}</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((t) => (
          <div key={t.id} className="card flex flex-col gap-2 p-3">
            <button className="text-left" onClick={() => openArtifact({ title: t.title, lang: isSvg(t) ? 'svg' : 'html', code: t.code })} aria-label={`Mở ${t.title}`}>
              <ArtifactThumb lang={isSvg(t) ? 'svg' : 'html'} code={t.code} />
            </button>
            <p className="flex items-center gap-2 font-medium"><span>{t.ic}</span>{t.title}</p>
            <p className="text-xs text-muted">{t.desc}</p>
            <div className="mt-auto flex flex-wrap gap-2 pt-1">
              <button className="btn btn-primary !py-1.5 text-xs" onClick={() => openArtifact({ title: t.title, lang: isSvg(t) ? 'svg' : 'html', code: t.code })}><Play size={13} /> Mở</button>
              <button className="icon-btn !h-8 !w-8" title="Lưu vào Artifact của tôi" onClick={() => flash(saveArtifact({ title: t.title, lang: isSvg(t) ? 'svg' : 'html', code: t.code }) ? 'Đã lưu vào Artifact của tôi' : 'Không lưu được')}><Save size={15} /></button>
              <button className="icon-btn !h-8 !w-8" title="Dùng làm đề bài để nhờ AI làm bản riêng" onClick={() => { setAsk(t.prompt); window.scrollTo?.(0, 0); box.current?.focus(); box.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}><Sparkles size={15} /></button>
              <button className="icon-btn !h-8 !w-8" title="Chép câu lệnh" onClick={async () => { await navigator.clipboard.writeText(t.prompt); flash('Đã chép câu lệnh, dán vào chat'); }}><Copy size={15} /></button>
            </div>
          </div>
        ))}
      </div>
      {list.length === 0 && <p className="text-sm text-muted">Không có mẫu nào khớp.</p>}
    </Page>
  );
}
