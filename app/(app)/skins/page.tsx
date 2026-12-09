'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, ImagePlus, RotateCcw, TreePine, Upload } from 'lucide-react';
import { ErrorNote, OkNote, Page, Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { analyzeHtml, analyzeImage, getSkinPref, SKINS, SKIN_EVENT, setSkinPref, type SkinPref, type Vars } from '@/lib/client/skin';

const rgb = (t: string) => `rgb(${t.split(' ').join(',')})`;
const swatch = (x: Vars) => [x.bg, x.surface2, x.primary, x.accent, x.ink];

function Sw({ cols }: { cols: string[] }) {
  return <span className="flex gap-1">{cols.map((c, i) => <span key={i} className="h-6 w-6 rounded-full border border-line" style={{ background: rgb(c) }} />)}</span>;
}

export default function SkinsPage() {
  const { tr, theme } = useApp();
  const [pref, setPref] = useState<SkinPref>({ id: 'default' });
  const [draft, setDraft] = useState<{ name: string; vars: Vars; img: string } | null>(null);
  const [dim, setDim] = useState(0.75);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const f = () => setPref(getSkinPref());
    f();
    window.addEventListener(SKIN_EVENT, f);
    return () => window.removeEventListener(SKIN_EVENT, f);
  }, []);

  const apply = (id: string) => { setErr(''); setOk(''); setSkinPref({ id }, ''); setOk(tr('Đã đổi giao diện.', 'Theme applied.')); };

  const onFile = async (f: File | null) => {
    if (!f) return;
    setErr(''); setOk(''); setBusy(true);
    try {
      if (f.size > 8 * 1024 * 1024) throw new Error(tr('File quá lớn (tối đa 8 MB).', 'File too large (max 8 MB).'));
      if (f.type.startsWith('image/')) {
        const r = await analyzeImage(f);
        setDraft({ name: f.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'Ảnh của tôi', vars: r.vars, img: r.dataUrl });
      } else if (/\.html?$/i.test(f.name) || f.type === 'text/html') {
        const vars = analyzeHtml(await f.text());
        setDraft({ name: f.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'HTML của tôi', vars, img: '' });
      } else throw new Error(tr('Chỉ nhận ảnh hoặc file .html.', 'Images or .html files only.'));
    } catch (e) {
      setDraft(null);
      setErr(e instanceof Error ? e.message : tr('Không đọc được file.', 'Could not read file.'));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const saveDraft = () => {
    if (!draft) return;
    const good = setSkinPref({ id: 'custom', custom: { name: draft.name, vars: draft.vars, hasImg: !!draft.img, dim } }, draft.img || '');
    if (!good) { setErr(tr('Bộ nhớ trình duyệt đầy, không lưu được ảnh. Thử ảnh nhỏ hơn.', 'Browser storage is full. Try a smaller image.')); return; }
    setOk(tr('Đã áp dụng giao diện của bạn.', 'Your theme is applied.'));
    setDraft(null);
  };

  const cur = pref.id === 'custom' ? pref.custom?.name || 'Tuỳ chỉnh' : SKINS.find((s) => s.id === pref.id)?.name || tr('Mặc định', 'Default');

  return (
    <Page title={tr('Giao diện tổng thể', 'Whole-app theme')} subtitle={tr('Đổi diện mạo toàn bộ web. Lưu ngay trên thiết bị này, không tốn token.', 'Restyle the whole app. Stored on this device; no tokens used.')}>
      <div className="space-y-8">
        {err && <ErrorNote>{err}</ErrorNote>}
        {ok && <OkNote>{ok}</OkNote>}

        <Section title={tr('Đang dùng', 'Current')} hint={cur}>
          <button onClick={() => apply('default')} disabled={pref.id === 'default'} className="btn btn-ghost disabled:opacity-50"><RotateCcw size={15} /> {tr('Về giao diện mặc định', 'Back to default')}</button>
        </Section>

        <Section title={tr('Giao diện nhà phát hành', 'Released themes')} hint={tr('Do Baochat phát hành. Mỗi giao diện có cả bản sáng và tối theo nút chủ đề của bạn.', 'Released by Baochat. Each has a light and dark variant.')}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Link href="/noel" className="rounded-xl border border-line p-4 text-left transition-colors hover:bg-surface2">
              <span className="mb-3 flex items-center gap-2 text-sm font-medium"><TreePine size={15} /> {tr('Sự kiện Noel', 'Christmas event')}</span>
              <span className="block text-xs text-muted">{tr('Giao diện đỏ xanh, dây đèn, tuyết rơi và nhiều trò chơi. Mở trang sự kiện để bật.', 'Red/green look, lights, snow and games. Open the event page to switch it on.')}</span>
            </Link>
            {SKINS.map((s) => {
              const x = theme === 'dark' ? s.dark : s.light;
              const on = pref.id === s.id;
              return (
                <button key={s.id} type="button" onClick={() => apply(s.id)} aria-pressed={on} className={`rounded-xl border p-4 text-left transition-colors ${on ? 'border-primary bg-primary/10' : 'border-line hover:bg-surface2'}`}>
                  <span className="mb-3 flex items-center justify-between gap-2"><Sw cols={swatch(x)} />{on && <Check size={16} className="text-primary" />}</span>
                  <span className="block text-sm font-medium">{s.name}</span>
                  <span className="mt-1 block text-xs text-muted">{s.desc}</span>
                </button>
              );
            })}
          </div>
        </Section>

        <Section title={tr('Tải lên giao diện của bạn', 'Upload your own')} hint={tr('Chọn ảnh (làm hình nền và lấy bảng màu) hoặc file .html (chỉ lấy bảng màu). File được xử lý ngay trên máy bạn, không gửi đi đâu.', 'Pick an image (becomes the background and palette) or an .html file (palette only). Processed on your device, never uploaded.')}>
          <input ref={fileRef} type="file" accept="image/*,.html,.htm,text/html" className="hidden" onChange={(e) => onFile(e.target.files?.[0] || null)} />
          <button onClick={() => fileRef.current?.click()} disabled={busy} className="btn btn-ghost"><Upload size={15} /> {busy ? tr('Đang đọc…', 'Reading…') : tr('Chọn ảnh hoặc file HTML', 'Choose image or HTML')}</button>
          <p className="mt-2 text-xs text-muted">{tr('Lưu ý: web không dựng lại bố cục từ file của bạn; nó đổi màu sắc, nền và độ tương phản cho toàn bộ giao diện.', 'Note: the layout is not rebuilt from your file; colours, background and contrast change app-wide.')}</p>

          {draft && (
            <div className="mt-4 space-y-3 rounded-xl border border-line p-4">
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="flex items-center gap-2 text-sm font-medium">{draft.img && <ImagePlus size={15} />} {draft.name}</span><Sw cols={swatch(draft.vars)} /></div>
              {draft.img && (
                <>
                  <div className="h-28 overflow-hidden rounded-lg border border-line" style={{ backgroundImage: `linear-gradient(rgba(${draft.vars.bg.split(' ').join(',')},${dim}),rgba(${draft.vars.bg.split(' ').join(',')},${dim})),url(${draft.img})`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
                  <label className="block text-xs text-muted">{tr('Độ phủ màu nền (để chữ dễ đọc)', 'Overlay strength (for readability)')}: {Math.round(dim * 100)}%
                    <input type="range" min={0.4} max={0.95} step={0.05} value={dim} onChange={(e) => setDim(Number(e.target.value))} className="mt-1 w-full" />
                  </label>
                </>
              )}
              <div className="flex gap-2">
                <button onClick={saveDraft} className="btn btn-primary">{tr('Áp dụng', 'Apply')}</button>
                <button onClick={() => setDraft(null)} className="btn btn-ghost">{tr('Huỷ', 'Cancel')}</button>
              </div>
            </div>
          )}
        </Section>
      </div>
    </Page>
  );
}
