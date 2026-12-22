'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Copy, Download, LayoutTemplate, RefreshCw, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { useApp } from '@/components/Providers';
import { api } from '@/lib/client/api';
import { b64ToBlob, blobToDataUrl, deleteImg, getImgBlob, listImgs, saveImg, type ImgMeta } from '@/lib/client/imagedb';
import { fileToImage } from '@/lib/client/designRender';
import { saveDesign } from '@/lib/client/designdb';
import { mkImage, newDesign, uid } from '@/lib/design';

const ASPECTS: [string, string, number, number][] = [['1:1', 'Vuông', 1, 1], ['16:9', 'Ngang 16:9', 16, 9], ['9:16', 'Dọc 9:16', 9, 16], ['4:3', 'Ngang 4:3', 4, 3], ['3:4', 'Dọc 3:4', 3, 4]];
const DESIGN_SIZE: Record<string, [number, number]> = { '1:1': [1080, 1080], '16:9': [1280, 720], '9:16': [1080, 1920], '4:3': [1200, 900], '3:4': [1080, 1440] };
const STYLES: [string, string, string][] = [
  ['none', 'Tự nhiên', ''],
  ['photo', 'Ảnh thật', 'ảnh chụp chân thực, ánh sáng tự nhiên, độ chi tiết cao'],
  ['cartoon', 'Hoạt hình', 'phong cách hoạt hình vui nhộn, màu rực rỡ, nét viền rõ'],
  ['water', 'Màu nước', 'tranh màu nước mềm mại, nền giấy, nét loang tự nhiên'],
  ['flat', 'Minh hoạ phẳng', 'minh hoạ vector phẳng, bảng màu gọn, bố cục sạch'],
  ['3d', '3D dễ thương', 'mô hình 3D dễ thương, vật liệu mềm, ánh sáng studio'],
  ['anime', 'Anime', 'phong cách anime, màu sắc tươi, bố cục điện ảnh'],
  ['sketch', 'Phác thảo', 'bút chì phác thảo trắng đen, nét tay'],
];
const IDEAS = ['Một con mèo cam ngủ trên cuốn sách cũ bên cửa sổ nắng', 'Phố cổ Hà Nội ngày mưa, đèn lồng đỏ, phong cách điện ảnh', 'Logo quán cà phê tối giản, màu nâu ấm', 'Ảnh sản phẩm: chai nước hoa trên nền đá cẩm thạch'];

type Item = ImgMeta & { url: string };

export default function ImagesView() {
  const { tr } = useApp();
  const router = useRouter();
  const [cfg, setCfg] = useState<{ available: boolean; canRef: boolean; cost: number } | null>(null);
  const [prompt, setPrompt] = useState('');
  const [aspect, setAspect] = useState('1:1');
  const [style, setStyle] = useState('none');
  const [ref, setRef] = useState<{ mime: string; data: string; preview: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [view, setView] = useState<Item | null>(null);
  const [askDel, setAskDel] = useState('');
  const urls = useRef<string[]>([]);
  const file = useRef<HTMLInputElement>(null);

  const reload = useCallback(async () => {
    try {
      const ms = await listImgs();
      urls.current.forEach(URL.revokeObjectURL); urls.current = [];
      const out: Item[] = [];
      for (const m of ms) { const b = await getImgBlob(m.id); if (b) { const url = URL.createObjectURL(b); urls.current.push(url); out.push({ ...m, url }); } }
      setItems(out);
    } catch { setErr(tr('Trình duyệt không cho lưu thư viện ảnh (chế độ riêng tư?).', 'Cannot store images in this browser.')); }
  }, [tr]);
  useEffect(() => { reload(); api<{ available: boolean; canRef: boolean; cost: number }>('/api/images/generate').then(setCfg).catch(() => setCfg({ available: false, canRef: false, cost: 0 })); return () => { urls.current.forEach(URL.revokeObjectURL); }; }, [reload]);

  const pickRef = async (f?: File) => {
    if (!f) return;
    try {
      const im = await fileToImage(f, 1024);
      const m = /^data:(image\/[a-z]+);base64,(.*)$/.exec(im.src);
      if (m) setRef({ mime: m[1], data: m[2], preview: im.src });
    } catch (e: any) { setErr(e?.message || ''); }
  };

  const generate = async () => {
    setErr(''); setBusy(true);
    const st = STYLES.find((s) => s[0] === style)?.[2];
    try {
      const r = await api<{ mime: string; data: string }>('/api/images/generate', { body: { prompt: st ? `${prompt.trim()}. Phong cách: ${st}.` : prompt.trim(), aspect, ref: ref ? { mime: ref.mime, data: ref.data } : undefined } });
      await saveImg({ id: uid(), prompt: prompt.trim(), aspect, createdAt: Date.now(), mime: r.mime }, b64ToBlob(r.data, r.mime));
      await reload();
    } catch (e: any) { setErr(e?.message || tr('Không tạo được ảnh', 'Could not generate')); } finally { setBusy(false); }
  };

  const download = (it: Item) => { const a = document.createElement('a'); a.href = it.url; a.download = `baochat-${it.id}.${it.mime.includes('jpeg') ? 'jpg' : 'png'}`; a.click(); };
  const toDesign = async (it: Item) => {
    const b = await getImgBlob(it.id);
    if (!b) return;
    const src = await blobToDataUrl(b);
    const [w, h] = DESIGN_SIZE[it.aspect] || [1080, 1080];
    const d = newDesign(tr('Thiết kế từ ảnh AI', 'Design from AI image'), w, h);
    const key = uid();
    d.images[key] = src;
    d.layers = [mkImage(key, { x: 0, y: 0, w, h, fit: 'cover', name: 'Ảnh AI' })];
    await saveDesign(d);
    router.push(`/design/${d.id}`);
  };
  const del = async (id: string) => { await deleteImg(id); setAskDel(''); setView(null); reload(); };

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-6 sm:px-6">
      <header>
        <h1 className="font-serif text-3xl font-semibold">{tr('Tạo ảnh bằng AI', 'AI images')}</h1>
        <p className="mt-1 text-sm text-muted">{tr('Mô tả điều bạn muốn thấy, AI vẽ thành ảnh. Ảnh lưu trên máy bạn, có thể đưa thẳng vào trình Thiết kế.', 'Describe what you want; AI draws it. Images stay on your device and can go straight into Design.')}</p>
      </header>

      <section className="space-y-4 rounded-2xl border border-line p-4 sm:p-5">
        {cfg && !cfg.available && <p className="rounded-lg border border-line px-3 py-2 text-sm text-red-600">{tr('Máy chủ chưa cấu hình dịch vụ tạo ảnh. Quản trị viên cần đặt GEMINI_API_KEY (hoặc OPENAI_API_KEY).', 'No image service is configured on the server.')}</p>}
        <textarea className="input min-h-[110px]" maxLength={1500} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={tr('Ví dụ: một con mèo cam ngủ trên cuốn sách cũ bên cửa sổ nắng…', 'e.g. an orange cat sleeping on an old book by a sunny window…')} />
        <div className="flex flex-wrap gap-1.5">{IDEAS.map((i) => <button key={i} className="chip" onClick={() => setPrompt(i)}>{i.length > 34 ? i.slice(0, 34) + '…' : i}</button>)}</div>

        <div>
          <div className="mb-1.5 text-xs font-semibold text-muted">{tr('Tỉ lệ khung hình', 'Aspect ratio')}</div>
          <div className="flex flex-wrap gap-2">
            {ASPECTS.map(([k, label, w, h]) => (
              <button key={k} onClick={() => setAspect(k)} className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition-colors ${aspect === k ? 'border-primary bg-primary/10' : 'border-line hover:border-primary/60'}`}>
                <span className="inline-block rounded-[2px] border border-current" style={{ width: w >= h ? 18 : 18 * (w / h), height: h >= w ? 18 : 18 * (h / w) }} />{tr(label, k)}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-1.5 text-xs font-semibold text-muted">{tr('Phong cách', 'Style')}</div>
          <div className="flex flex-wrap gap-1.5">{STYLES.map(([k, label]) => <button key={k} onClick={() => setStyle(k)} className="chip" style={style === k ? { background: 'rgb(var(--primary))', color: '#fff', borderColor: 'transparent' } : undefined}>{tr(label, label)}</button>)}</div>
        </div>
        {cfg?.canRef && (
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn" onClick={() => file.current?.click()}><Upload size={14} /> {tr('Thêm ảnh mẫu (tuỳ chọn)', 'Reference image (optional)')}</button>
            <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => { pickRef(e.target.files?.[0]); e.target.value = ''; }} />
            {ref && <span className="flex items-center gap-2 text-xs text-muted">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={ref.preview} alt="" className="h-10 w-10 rounded object-cover" />{tr('AI sẽ dựa theo ảnh này', 'AI will use this as a guide')}<button onClick={() => setRef(null)} aria-label="remove"><X size={14} /></button></span>}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn btn-primary" onClick={generate} disabled={busy || prompt.trim().length < 3 || (cfg ? !cfg.available : false)}><Sparkles size={15} /> {busy ? tr('Đang vẽ… (có thể mất 10–40 giây)', 'Drawing… (10–40 s)') : tr('Tạo ảnh', 'Generate')}</button>
          {cfg && cfg.cost > 0 && <span className="text-xs text-muted">{tr(`Mỗi ảnh tốn ${cfg.cost.toLocaleString('vi-VN')} token, chỉ trừ khi tạo thành công.`, `${cfg.cost} tokens per image, charged only on success.`)}</span>}
        </div>
        {err && <p className="text-sm text-red-600">{err}</p>}
      </section>

      <section>
        <h2 className="mono-label mb-3">{tr('Ảnh của tôi', 'My images')}</h2>
        {!items.length && <p className="text-sm text-muted">{tr('Chưa có ảnh nào. Mô tả và bấm Tạo ảnh.', 'Nothing yet.')}</p>}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((it) => (
            <button key={it.id} onClick={() => setView(it)} className="group overflow-hidden rounded-xl border border-line text-left transition-shadow hover:shadow-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={it.url} alt={it.prompt} className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-105" />
              <span className="block truncate px-2.5 py-1.5 text-xs text-muted">{it.prompt}</span>
            </button>
          ))}
        </div>
        <p className="mt-4 text-xs leading-5 text-muted">{tr('Ảnh lưu trong trình duyệt của bạn. Xoá dữ liệu trình duyệt thì mất, hãy tải về những ảnh muốn giữ.', 'Images live in your browser; download the ones you want to keep.')}</p>
      </section>

      {view && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/75 p-4" onClick={() => setView(null)}>
          <div className="max-h-full w-full max-w-2xl space-y-3 overflow-y-auto rounded-2xl bg-surface p-3" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={view.url} alt={view.prompt} className="mx-auto max-h-[60vh] rounded-lg" />
            <p className="text-sm">{view.prompt}</p>
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-primary" onClick={() => download(view)}><Download size={14} /> {tr('Tải về', 'Download')}</button>
              <button className="btn" onClick={() => toDesign(view)}><LayoutTemplate size={14} /> {tr('Đưa vào Thiết kế', 'Open in Design')}</button>
              <button className="btn" onClick={() => { setPrompt(view.prompt); setAspect(view.aspect); setView(null); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><RefreshCw size={14} /> {tr('Dùng lại mô tả', 'Reuse prompt')}</button>
              <button className="btn" onClick={() => navigator.clipboard?.writeText(view.prompt)}><Copy size={14} /></button>
              {askDel === view.id ? <><button className="btn btn-danger" onClick={() => del(view.id)}>{tr('Xoá luôn', 'Delete')}</button><button className="btn" onClick={() => setAskDel('')}>{tr('Huỷ', 'Cancel')}</button></> : <button className="btn" onClick={() => setAskDel(view.id)}><Trash2 size={14} /></button>}
              <button className="btn ml-auto" onClick={() => setView(null)}>{tr('Đóng', 'Close')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
