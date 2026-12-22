'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ImagePlus, Plus, Sparkles, Trash2, Upload } from 'lucide-react';
import { mkShape, mkText, solid, type Design, type Fill, type Layer, type ShapeKind } from '@/lib/design';
import { TEMPLATES, type Tpl } from '@/lib/designTemplates';
import { drawDesign, ensureFonts, loadImages } from '@/lib/client/designRender';
import { fileToImage } from '@/lib/client/designRender';
import { loadBrand, saveBrand, type Brand } from '@/lib/client/designdb';
import { useApp } from '@/components/Providers';
import { api } from '@/lib/client/api';
import { ColorField, Field } from './ui';
import { FONTS } from '@/lib/design';

export type LeftTab = 'templates' | 'elements' | 'text' | 'images' | 'background' | 'brand' | 'ai';
export const LEFT_TABS: [LeftTab, string, string][] = [['templates', 'Mẫu', 'Templates'], ['elements', 'Phần tử', 'Elements'], ['text', 'Chữ', 'Text'], ['images', 'Ảnh', 'Images'], ['background', 'Nền', 'Background'], ['brand', 'Thương hiệu', 'Brand'], ['ai', 'AI', 'AI']];

const EMOJI = ['⭐', '❤️', '🔥', '✨', '🎉', '🎁', '🌿', '🌸', '☀️', '🌙', '🍀', '🍰', '☕', '🍜', '📍', '📅', '✅', '💡', '🚀', '🏆', '🎵', '📷', '💌', '🛍️'];
const GRADS: [string, string, number][] = [['#F6E7D8', '#EBC9A8', 135], ['#0EA5E9', '#6366F1', 100], ['#111827', '#312E81', 120], ['#FDF2F8', '#FBCFE8', 160], ['#C2562E', '#E0A030', 120], ['#0F172A', '#1D4ED8', 160], ['#5E8F63', '#D9E8C4', 135], ['#26211B', '#7A4A2A', 150], ['#FDE047', '#F97316', 135], ['#A78BFA', '#F472B6', 135]];
const COMBOS: { vi: string; head: [string, number, number]; body: [string, number, number] }[] = [
  { vi: 'Hiện đại đậm', head: ['sans', 800, 110], body: ['sans', 400, 44] },
  { vi: 'Sang trọng', head: ['serif', 600, 120], body: ['sans', 400, 42] },
  { vi: 'Áp phích', head: ['Impact', 400, 180], body: ['Trebuchet MS', 500, 46] },
  { vi: 'Công nghệ', head: ['mono', 700, 90], body: ['mono', 400, 38] },
  { vi: 'Viết tay', head: ['Brush Script MT', 400, 170], body: ['Georgia', 400, 44] },
  { vi: 'Cổ điển', head: ['Georgia', 700, 110], body: ['Times New Roman', 400, 46] },
];

export function TplThumb({ t, onPick }: { t: Tpl; onPick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { tr } = useApp();
  const d = useMemo(() => t.make(), [t]);
  useEffect(() => {
    let on = true;
    (async () => {
      await ensureFonts(d);
      const imgs = await loadImages(d);
      const c = ref.current;
      if (!c || !on) return;
      const k = 160 / Math.max(d.w, d.h);
      c.width = Math.round(d.w * k); c.height = Math.round(d.h * k);
      drawDesign(c.getContext('2d')!, d, { scale: k, images: imgs });
    })();
    return () => { on = false; };
  }, [d]);
  return (
    <button onClick={onPick} className="group flex flex-col items-center gap-1.5 rounded-lg border border-line p-2 text-center transition-colors hover:border-primary">
      <span className="flex h-[110px] items-center justify-center"><canvas ref={ref} className="max-h-[110px] max-w-full rounded shadow-sm" /></span>
      <span className="text-xs">{tr(t.vi, t.en)}</span>
    </button>
  );
}

export default function LeftPanel(p: {
  tab: LeftTab; design: Design;
  addLayers: (l: Layer[]) => void; applyTemplate: (d: Design) => void; setBg: (f: Fill) => void;
  addFiles: (f: File[]) => void; addImageKey: (k: string) => void; addLogo: (src: string) => void; addAiImage: (src: string) => void;
  applyBrandFonts: (head: string, body: string) => void; onAi: (r: { name: string; bg: Fill; layers: Layer[] }) => void;
  brand: Brand; setBrand: (b: Brand) => void;
}) {
  const { tr } = useApp();
  const { design: d } = p;
  const [cat, setCat] = useState<'all' | Tpl['cat']>('all');
  const file = useRef<HTMLInputElement>(null);
  const logoRef = useRef<HTMLInputElement>(null);
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [confirmTpl, setConfirmTpl] = useState<Tpl | null>(null);
  const [imgPrompt, setImgPrompt] = useState('');
  const [imgAspect, setImgAspect] = useState('1:1');
  const [imgBusy, setImgBusy] = useState(false);
  const [imgErr, setImgErr] = useState('');

  const center = (w: number, h: number) => ({ x: (d.w - w) / 2, y: (d.h - h) / 2 });
  const addShape = (shape: ShapeKind, extra: Partial<Parameters<typeof mkShape>[1]> = {}) => {
    const s = Math.round(Math.min(d.w, d.h) * 0.3);
    const w = shape === 'line' ? Math.round(d.w * 0.4) : s, h = shape === 'line' ? 0 : shape === 'rect' && extra.radius === undefined ? Math.round(s * 0.7) : s;
    p.addLayers([mkShape(shape, { ...center(w, Math.max(h, 1)), w, h, sw: shape === 'line' ? Math.max(6, Math.round(d.w * 0.006)) : 0, fill: solid(shape === 'line' ? '#26211B' : p.brand.colors[0] || '#C2562E'), ...extra })]);
  };
  const addText = (text: string, font: string, weight: number, size: number, name: string) => {
    const w = Math.round(d.w * 0.8), s = Math.round((size / 1080) * d.w);
    p.addLayers([mkText(text, { ...center(w, s * 1.2), w, name, font, weight, size: s, align: 'center', color: '#26211B' })]);
  };
  const tplPick = (t: Tpl) => { if (d.layers.length) setConfirmTpl(t); else p.applyTemplate(t.make()); };

  const genImage = async () => {
    setImgErr(''); setImgBusy(true);
    try {
      const r = await api<{ mime: string; data: string }>('/api/images/generate', { body: { prompt: imgPrompt.trim(), aspect: imgAspect } });
      p.addAiImage(`data:${r.mime};base64,${r.data}`);
    } catch (e: any) { setImgErr(e?.message || tr('Không tạo được ảnh', 'Could not generate')); } finally { setImgBusy(false); }
  };
  const gen = async () => {
    setErr(''); setBusy(true);
    try {
      const r = await api<{ name: string; bg: Fill; layers: Layer[] }>('/api/design/generate', { body: { prompt, w: d.w, h: d.h } });
      p.onAi(r);
    } catch (e: any) { setErr(e?.message || tr('Không tạo được thiết kế', 'Could not generate')); } finally { setBusy(false); }
  };

  const brand = p.brand;
  const setColors = (colors: string[]) => { const b = { ...brand, colors }; p.setBrand(b); saveBrand(b); };
  const logo = async (f?: File) => {
    if (!f) return;
    try { const im = await fileToImage(f, 400); const b = { ...brand, logo: im.src }; p.setBrand(b); saveBrand(b); } catch (e: any) { setErr(e?.message || ''); }
  };

  return (
    <div className="p-3 text-sm">
      {p.tab === 'templates' && (
        <>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {([['all', 'Tất cả', 'All'], ['social', 'Mạng xã hội', 'Social'], ['video', 'Video', 'Video'], ['print', 'In ấn', 'Print'], ['brand', 'Thương hiệu', 'Brand']] as const).map(([k, vi, en]) => (
              <button key={k} onClick={() => setCat(k)} className="chip" style={cat === k ? { background: 'rgb(var(--primary))', color: '#fff', borderColor: 'transparent' } : undefined}>{tr(vi, en)}</button>
            ))}
          </div>
          {confirmTpl && (
            <div className="mb-3 space-y-2 rounded-lg border border-primary/50 p-3">
              <p>{tr(`Áp mẫu “${confirmTpl.vi}” sẽ thay toàn bộ nội dung đang có (có thể hoàn tác bằng Ctrl+Z).`, 'Applying a template replaces the current content (undo with Ctrl+Z).')}</p>
              <div className="flex gap-2"><button className="btn btn-primary" onClick={() => { p.applyTemplate(confirmTpl.make()); setConfirmTpl(null); }}>{tr('Áp mẫu', 'Apply')}</button><button className="btn" onClick={() => setConfirmTpl(null)}>{tr('Huỷ', 'Cancel')}</button></div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">{TEMPLATES.filter((t) => cat === 'all' || t.cat === cat).map((t) => <TplThumb key={t.id} t={t} onPick={() => tplPick(t)} />)}</div>
        </>
      )}

      {p.tab === 'elements' && (
        <>
          <div className="mb-1 text-xs font-semibold text-muted">{tr('Hình khối', 'Shapes')}</div>
          <div className="mb-4 grid grid-cols-3 gap-2">
            {([['Hình chữ nhật', () => addShape('rect', { radius: 0 })], ['Bo góc', () => addShape('rect', { radius: 40 })], ['Hình tròn', () => addShape('ellipse')], ['Tam giác', () => addShape('triangle')], ['Ngôi sao', () => addShape('star')], ['Đường kẻ', () => addShape('line')]] as [string, () => void][]).map(([n, f]) => (
              <button key={n} onClick={f} className="btn flex-col !h-16 text-xs"><Plus size={16} />{n}</button>
            ))}
          </div>
          <div className="mb-1 text-xs font-semibold text-muted">{tr('Biểu tượng cảm xúc', 'Emoji')}</div>
          <div className="grid grid-cols-6 gap-1.5">
            {EMOJI.map((e) => <button key={e} className="rounded-lg border border-line py-1.5 text-2xl transition-transform hover:scale-110" onClick={() => { const s = Math.round(d.w * 0.2); p.addLayers([mkText(e, { name: 'Biểu tượng', ...center(s, s), w: s, h: Math.round(s * 1.15), size: s * 0.9, align: 'center', lh: 1.15 })]); }}>{e}</button>)}
          </div>
        </>
      )}

      {p.tab === 'text' && (
        <>
          <div className="space-y-2">
            <button className="btn w-full !h-14 !justify-start text-2xl font-bold" onClick={() => addText('Thêm tiêu đề', 'sans', 800, 110, 'Tiêu đề')}>Thêm tiêu đề</button>
            <button className="btn w-full !h-12 !justify-start text-lg font-semibold" onClick={() => addText('Thêm phụ đề', 'sans', 600, 64, 'Phụ đề')}>Thêm phụ đề</button>
            <button className="btn w-full !h-10 !justify-start" onClick={() => addText('Thêm đoạn nội dung của bạn tại đây', 'sans', 400, 44, 'Nội dung')}>Thêm nội dung</button>
          </div>
          <div className="mb-1 mt-5 text-xs font-semibold text-muted">{tr('Cặp phông chữ', 'Font pairs')}</div>
          <div className="space-y-2">
            {COMBOS.map((c) => (
              <button key={c.vi} className="w-full rounded-lg border border-line p-3 text-left transition-colors hover:border-primary" onClick={() => {
                const w = Math.round(d.w * 0.8), hs = Math.round((c.head[2] / 1080) * d.w), bs = Math.round((c.body[2] / 1080) * d.w);
                const y = (d.h - hs * 1.2 - bs * 1.6) / 2;
                p.addLayers([mkText('Tiêu đề', { name: 'Tiêu đề', x: (d.w - w) / 2, y, w, size: hs, font: c.head[0], weight: c.head[1], align: 'center', lh: 1.1, color: '#26211B' }), mkText('Nội dung mô tả ngắn', { name: 'Nội dung', x: (d.w - w) / 2, y: y + hs * 1.2 + bs * 0.4, w, size: bs, font: c.body[0], weight: c.body[1], align: 'center', color: '#5A5048' })]);
              }}>
                <div style={{ fontFamily: c.head[0] === 'sans' || c.head[0] === 'serif' || c.head[0] === 'mono' ? `var(--font-${c.head[0]})` : c.head[0], fontWeight: c.head[1], fontSize: 22 }}>{c.vi}</div>
                <div className="text-xs text-muted" style={{ fontFamily: c.body[0] === 'sans' || c.body[0] === 'serif' || c.body[0] === 'mono' ? `var(--font-${c.body[0]})` : c.body[0] }}>{FONTS.find((f) => f.key === c.head[0])?.label} + {FONTS.find((f) => f.key === c.body[0])?.label}</div>
              </button>
            ))}
          </div>
        </>
      )}

      {p.tab === 'images' && (
        <>
          <button className="btn btn-primary w-full" onClick={() => file.current?.click()}><Upload size={15} /> {tr('Tải ảnh lên', 'Upload images')}</button>
          <input ref={file} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { p.addFiles([...(e.target.files || [])]); e.target.value = ''; }} />
          <p className="mt-2 text-xs leading-5 text-muted">{tr('Bạn cũng có thể kéo thả ảnh vào vùng thiết kế hoặc dán (Ctrl+V). Ảnh chỉ lưu trên máy bạn.', 'You can also drop images onto the canvas or paste (Ctrl+V). Images stay on your device.')}</p>
          {Object.keys(d.images).length > 0 && (
            <>
              <div className="mb-1 mt-4 text-xs font-semibold text-muted">{tr('Ảnh trong thiết kế này', 'Images in this design')}</div>
              <div className="grid grid-cols-3 gap-2">
                {Object.entries(d.images).map(([k, src]) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <button key={k} onClick={() => p.addImageKey(k)} className="overflow-hidden rounded-lg border border-line hover:border-primary"><img src={src} alt="" className="aspect-square w-full object-cover" /></button>
                ))}
              </div>
            </>
          )}
          <div className="mt-5 space-y-2 rounded-lg border border-line p-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted"><ImagePlus size={14} /> {tr('Tạo ảnh bằng AI', 'AI image')}</div>
            <textarea className="input min-h-[70px] !text-sm" maxLength={600} placeholder={tr('Mô tả ảnh bạn cần…', 'Describe the image…')} value={imgPrompt} onChange={(e) => setImgPrompt(e.target.value)} />
            <div className="flex gap-2">
              <select className="input !h-8 !text-sm" value={imgAspect} onChange={(e) => setImgAspect(e.target.value)}><option value="1:1">1:1</option><option value="16:9">16:9</option><option value="9:16">9:16</option><option value="4:3">4:3</option><option value="3:4">3:4</option></select>
              <button className="btn btn-primary !h-8 flex-1 text-xs" disabled={imgBusy || imgPrompt.trim().length < 3} onClick={genImage}>{imgBusy ? tr('Đang vẽ…', 'Drawing…') : tr('Tạo và thêm vào trang', 'Generate & add')}</button>
            </div>
            {imgErr && <p className="text-xs text-red-600">{imgErr}</p>}
          </div>
        </>
      )}

      {p.tab === 'background' && (
        <>
          <div className="mb-1 text-xs font-semibold text-muted">{tr('Màu trơn', 'Solid')}</div>
          <div className="mb-4 flex flex-wrap gap-2">
            {[...new Set(['#FFFFFF', '#F9F6F0', '#FDF2F8', '#EFF6FF', '#ECFDF5', '#FFF4E6', '#111111', '#26211B', '#0F172A', '#C2562E', '#E0A030', '#5E8F63', ...brand.colors])].map((c, i) => <button key={c + i} aria-label={c} onClick={() => p.setBg(solid(c))} className="h-9 w-9 rounded-lg border border-line" style={{ background: c }} />)}
          </div>
          <div className="mb-1 text-xs font-semibold text-muted">{tr('Chuyển màu', 'Gradients')}</div>
          <div className="grid grid-cols-3 gap-2">
            {GRADS.map(([a, b, ang], i) => <button key={i} aria-label="gradient" onClick={() => p.setBg({ type: 'gradient', from: a, to: b, angle: ang })} className="h-14 rounded-lg border border-line" style={{ background: `linear-gradient(${ang}deg, ${a}, ${b})` }} />)}
          </div>
          <p className="mt-3 text-xs text-muted">{tr('Bỏ chọn mọi phần tử (bấm vào vùng trống) để chỉnh màu nền chi tiết ở bảng bên phải.', 'Deselect everything to fine-tune the background on the right.')}</p>
        </>
      )}

      {p.tab === 'brand' && (
        <div className="space-y-4">
          <div>
            <div className="mb-1 text-xs font-semibold text-muted">{tr('Bảng màu thương hiệu', 'Brand colours')}</div>
            <div className="space-y-2">
              {brand.colors.map((c, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input type="color" value={c} onChange={(e) => setColors(brand.colors.map((x, j) => (j === i ? e.target.value.toUpperCase() : x)))} className="h-8 w-10 rounded border border-line" />
                  <code className="flex-1 text-xs">{c}</code>
                  <button className="text-muted hover:text-red-600" aria-label="remove" onClick={() => setColors(brand.colors.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
                </div>
              ))}
              {brand.colors.length < 8 && <button className="btn !h-8 text-xs" onClick={() => setColors([...brand.colors, '#888888'])}><Plus size={14} /> {tr('Thêm màu', 'Add colour')}</button>}
            </div>
            <p className="mt-2 text-xs text-muted">{tr('Các màu này hiện sẵn trong ô chọn màu của mọi thiết kế.', 'These colours appear in every colour picker.')}</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label={tr('Phông tiêu đề', 'Heading font')}><select className="input !h-8 !text-sm" value={brand.heading} onChange={(e) => { const b = { ...brand, heading: e.target.value }; p.setBrand(b); saveBrand(b); }}>{FONTS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}</select></Field>
            <Field label={tr('Phông nội dung', 'Body font')}><select className="input !h-8 !text-sm" value={brand.body} onChange={(e) => { const b = { ...brand, body: e.target.value }; p.setBrand(b); saveBrand(b); }}>{FONTS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}</select></Field>
          </div>
          <button className="btn w-full" onClick={() => p.applyBrandFonts(brand.heading, brand.body)}>{tr('Áp phông thương hiệu cho cả thiết kế', 'Apply brand fonts to this design')}</button>
          <div>
            <div className="mb-1 text-xs font-semibold text-muted">Logo</div>
            {brand.logo ? (
              <div className="space-y-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={brand.logo} alt="logo" className="max-h-24 rounded border border-line bg-white p-1" />
                <div className="flex gap-2"><button className="btn btn-primary !h-8 text-xs" onClick={() => p.addLogo(brand.logo!)}>{tr('Thêm vào thiết kế', 'Add to design')}</button><button className="btn !h-8 text-xs" onClick={() => { const b = { ...brand, logo: undefined }; p.setBrand(b); saveBrand(b); }}>{tr('Xoá logo', 'Remove')}</button></div>
              </div>
            ) : <button className="btn w-full" onClick={() => logoRef.current?.click()}><Upload size={15} /> {tr('Tải logo lên', 'Upload logo')}</button>}
            <input ref={logoRef} type="file" accept="image/*" className="hidden" onChange={(e) => { logo(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
          {err && <p className="text-xs text-red-600">{err}</p>}
        </div>
      )}

      {p.tab === 'ai' && (
        <div className="space-y-3">
          <p className="text-xs leading-5 text-muted">{tr('Mô tả thiết kế bạn muốn, AI sẽ dựng bố cục (chữ, hình khối, màu) theo đúng khổ giấy hiện tại. Bạn chỉnh sửa tiếp được như thiết kế bình thường. Mỗi lần tạo trừ token như Studio.', 'Describe the design; AI lays out text, shapes and colours for the current size. Each run costs tokens, like Studio.')}</p>
          <textarea className="input min-h-[120px]" maxLength={1000} placeholder={tr('Ví dụ: Poster hội chợ ẩm thực cuối tuần, tông cam ấm, tiêu đề lớn, ngày giờ và địa điểm ở dưới, có nút kêu gọi tham gia.', 'e.g. A weekend food fair poster in warm orange…')} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
          <button className="btn btn-primary w-full" disabled={busy || prompt.trim().length < 3} onClick={gen}><Sparkles size={15} /> {busy ? tr('Đang dựng thiết kế…', 'Designing…') : tr('Tạo thiết kế', 'Generate design')}</button>
          {err && <p className="text-sm text-red-600">{err}</p>}
          <p className="text-xs text-muted">{tr('Kết quả sẽ thay nội dung hiện có (hoàn tác được bằng Ctrl+Z).', 'The result replaces current content (undo with Ctrl+Z).')}</p>
        </div>
      )}
    </div>
  );
}
