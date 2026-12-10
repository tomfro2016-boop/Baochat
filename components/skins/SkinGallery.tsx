'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, Lock, Gamepad2, RotateCcw, Upload } from 'lucide-react';
import { ErrorNote, OkNote, Section } from '@/components/ui';
import { useApp } from '@/components/Providers';
import SkinPreview from './SkinPreview';
import {
  analyzeHtml, analyzeImage, fxMeta, getSkinImg, getSkinOpts, getSkinPref, resolveVars, setSkinOpts, setSkinPref, SKINS, SKIN_EVENT, tripletToHex,
  type SkinOpts, type SkinPref, type Vars,
} from '@/lib/client/skin';
import { layerEnabled } from '@/lib/client/skinfx';
import { getNoelOpts, getNoelPref, NOEL_VARS, noelState, NOEL_EVENT, setNoelOpts, setNoelPref, type NoelOpts } from '@/lib/client/noel';

const DEFAULT_VARS: { light: Vars; dark: Vars } = {
  light: { bg: '249 246 240', surface: '255 253 249', surface2: '240 235 225', line: '222 214 200', ink: '38 33 27', muted: '115 106 94', primary: '194 86 46', accent: '150 62 28', onPrimary: '255 255 255' },
  dark: { bg: '25 22 19', surface: '33 29 25', surface2: '44 39 33', line: '62 55 47', ink: '240 234 224', muted: '160 150 136', primary: '224 118 76', accent: '236 150 112', onPrimary: '255 255 255' },
};
const ACCENTS = ['#c2562e', '#d65078', '#0e78b4', '#387a42', '#8e44ad', '#e05a32', '#b8860b', '#455a64'];

function Row({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center gap-3 rounded-xl border border-line px-4 py-2.5 text-left transition-colors hover:bg-surface2">
      <span className="min-w-0 flex-1"><span className="block text-sm">{label}</span>{hint && <span className="block text-xs text-muted">{hint}</span>}</span>
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? 'bg-primary' : 'bg-line'}`}><span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-150 ${on ? 'translate-x-5' : ''}`} /></span>
    </button>
  );
}
function Seg<T extends string | number>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: [T, string][] }) {
  return <div className="seg">{items.map(([k, l]) => <button key={String(k)} type="button" aria-pressed={value === k} onClick={() => onChange(k)}>{l}</button>)}</div>;
}

export default function SkinGallery() {
  const { tr, theme } = useApp();
  const [sel, setSel] = useState<string>('default');
  const [pref, setPref] = useState<SkinPref>({ id: 'default' });
  const [opts, setOpts] = useState<SkinOpts>({});
  const [noelOn, setNoelOn] = useState(false);
  const [nopts, setNopts] = useState<NoelOpts>(getNoelOpts());
  const [active, setActive] = useState(false);
  const [draft, setDraft] = useState<{ name: string; vars: Vars; img: string } | null>(null);
  const [dim, setDim] = useState(0.75);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const f = () => { setPref(getSkinPref()); setNoelOn(getNoelPref() && noelState().active); setActive(noelState().active); setNopts(getNoelOpts()); };
    f();
    const p = getSkinPref();
    setSel(getNoelPref() && noelState().active ? 'noel' : p.id);
    window.addEventListener(SKIN_EVENT, f);
    window.addEventListener(NOEL_EVENT, f);
    return () => { window.removeEventListener(SKIN_EVENT, f); window.removeEventListener(NOEL_EVENT, f); };
  }, []);
  useEffect(() => { setOpts(getSkinOpts(sel)); setErr(''); setOk(''); setDraft(null); }, [sel, pref]);

  const dk = theme === 'dark' ? 'dark' : 'light';
  const preset = SKINS.find((s) => s.id === sel);
  const meta = fxMeta(sel);
  const editOpts = (patch: Partial<SkinOpts>) => { const n = { ...opts, ...patch }; setOpts(n); setSkinOpts(sel, n); };
  const useSkin = (id: string) => { setSkinPref({ id, custom: pref.custom }); setOk(tr('Đã đổi giao diện.', 'Theme applied.')); setErr(''); };
  const customVars = pref.custom?.vars;

  const onFile = async (f: File | null) => {
    if (!f) return;
    setErr(''); setOk(''); setBusy(true);
    try {
      if (f.size > 8 * 1024 * 1024) throw new Error(tr('File quá lớn (tối đa 8 MB).', 'File too large (max 8 MB).'));
      if (f.type.startsWith('image/')) {
        const r = await analyzeImage(f);
        setDraft({ name: f.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'Ảnh của tôi', vars: r.vars, img: r.dataUrl });
      } else if (/\.html?$/i.test(f.name) || f.type === 'text/html') {
        setDraft({ name: f.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'HTML của tôi', vars: analyzeHtml(await f.text()), img: '' });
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
    if (!setSkinPref({ id: 'custom', custom: { name: draft.name, vars: draft.vars, hasImg: !!draft.img, dim } }, draft.img || '')) { setErr(tr('Bộ nhớ trình duyệt đầy, không lưu được ảnh. Thử ảnh nhỏ hơn.', 'Browser storage is full. Try a smaller image.')); return; }
    setDraft(null); setOk(tr('Đã áp dụng giao diện của bạn.', 'Your theme is applied.'));
  };

  const cards: { id: string; name: string; badge?: string; el: React.ReactNode }[] = [
    { id: 'default', name: tr('Mặc định', 'Default'), el: <SkinPreview vars={resolveVars(DEFAULT_VARS[dk], getSkinOpts('default'))} deco={{ id: 'default', color: '#e0764c' }} /> },
    { id: 'noel', name: 'Noel', badge: tr('Sự kiện', 'Event'), el: <SkinPreview vars={NOEL_VARS[dk]} noel /> },
    ...SKINS.map((s) => { const so = getSkinOpts(s.id); return { id: s.id, name: s.name, el: <SkinPreview vars={resolveVars(s[dk], so)} radius={so.radius ?? s.radius} mono={(so.font || (s.mono ? 'mono' : 'default')) === 'mono'} serif={(so.font || (s.serif ? 'serif' : 'default')) === 'serif'} deco={{ id: s.id, color: ((fxMeta(s.id)?.tints || s.tints).find((t) => t.id === so.tint) || (fxMeta(s.id)?.tints || s.tints)[0]).color }} /> }; }),
    { id: 'custom', name: tr('Của bạn', 'Yours'), el: customVars ? <SkinPreview vars={customVars} img={pref.custom?.hasImg ? getSkinImg() : ''} dim={pref.custom?.dim} /> : <div className="grid aspect-[16/10] w-full place-items-center rounded-xl border border-dashed border-line text-muted"><Upload size={20} /></div> },
  ];
  const usingId = noelOn ? 'noel' : pref.id;

  // Tuỳ biến chung cho giao diện phát hành & của bạn
  const renderOptions = (base: Vars) => (
    <div className="space-y-4">
      {meta && (
        <div className="space-y-4 rounded-xl border border-line p-3">
          {(['static', 'anim'] as const).map((kd) => {
            const ls = meta.layers.filter((l) => l.kind === kd);
            const cnt = ls.filter((l) => layerEnabled(l, opts.layers)).length;
            const setAll = (v: boolean) => editOpts({ layers: { ...opts.layers, ...Object.fromEntries(ls.map((l) => [l.id, v])) } });
            return (
              <details key={kd} open={kd === 'anim'} className="group">
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2">
                  <span className="mono-label">{kd === 'static' ? tr('hiệu ứng thường', 'static effects') : tr('hiệu ứng động', 'animated effects')} · {cnt}/{ls.length}</span>
                  <span className="ml-auto flex gap-1.5">
                    <button type="button" onClick={(e) => { e.preventDefault(); setAll(true); }} className="chip hover:text-ink">{tr('Bật hết', 'All on')}</button>
                    <button type="button" onClick={(e) => { e.preventDefault(); setAll(false); }} className="chip hover:text-ink">{tr('Tắt hết', 'All off')}</button>
                  </span>
                </summary>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {ls.map((l) => <Row key={l.id} on={layerEnabled(l, opts.layers)} onChange={(v) => editOpts({ layers: { ...opts.layers, [l.id]: v } })} label={l.label} />)}
                </div>
              </details>
            );
          })}
          <p className="text-xs text-muted">{tr('Bật nhiều hiệu ứng động cùng lúc có thể làm máy yếu bị giật; hãy giảm mật độ hoặc tắt bớt.', 'Many animated effects at once can slow weak devices; lower the density or switch some off.')}</p>
          <div>
            <p className="mono-label mb-2">{tr('màu hiệu ứng', 'effect colour')}</p>
            <div className="flex flex-wrap gap-2">
              {meta.tints.map((t) => (
                <button key={t.id} type="button" aria-pressed={(opts.tint || meta.tints[0].id) === t.id} onClick={() => editOpts({ tint: t.id })} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs ${(opts.tint || meta.tints[0].id) === t.id ? 'border-primary bg-primary/10' : 'border-line text-muted'}`}>
                  <span className="h-3 w-3 rounded-full border border-line" style={{ background: t.color }} />{t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-x-8 gap-y-3">
            <div><p className="mono-label mb-2">{tr('mật độ', 'density')}</p><Seg value={opts.density || 2} onChange={(v) => editOpts({ density: v })} items={[[1, tr('Thưa', 'Light')], [2, tr('Vừa', 'Medium')], [3, tr('Dày', 'Heavy')]]} /></div>
            <div><p className="mono-label mb-2">{tr('tốc độ', 'speed')}</p><Seg value={opts.speed || 2} onChange={(v) => editOpts({ speed: v })} items={[[1, tr('Chậm', 'Slow')], [2, tr('Vừa', 'Medium')], [3, tr('Nhanh', 'Fast')]]} /></div>
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        <div><p className="mono-label mb-2">{tr('đổ bóng thẻ', 'card shadow')}</p><Seg value={opts.shadow || 'default'} onChange={(v) => editOpts({ shadow: v === 'default' ? undefined : v })} items={[['default', tr('Gốc', 'Default')], ['flat', tr('Phẳng', 'Flat')], ['soft', tr('Mềm', 'Soft')], ['deep', tr('Sâu', 'Deep')]]} /></div>
        <div className="min-w-[14rem] flex-1"><Row on={!!opts.glass} onChange={(v) => editOpts({ glass: v })} label={tr('Thẻ kính mờ', 'Frosted glass cards')} hint={tr('Thẻ trong suốt, nền chuyển sắc.', 'Translucent cards, tinted backdrop.')} /></div>
      </div>
      <div>
        <p className="mono-label mb-2">{tr('màu nhấn', 'accent')}</p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => editOpts({ primary: undefined })} aria-pressed={!opts.primary} className={`rounded-full border px-3 py-1 text-xs ${!opts.primary ? 'border-primary bg-primary/10' : 'border-line text-muted'}`}>{tr('Gốc', 'Original')}</button>
          {ACCENTS.map((a) => <button key={a} type="button" aria-label={a} onClick={() => editOpts({ primary: a })} className={`h-7 w-7 rounded-full border-2 ${opts.primary === a ? 'border-ink' : 'border-line'}`} style={{ background: a }} />)}
          <input type="color" aria-label={tr('Chọn màu tuỳ ý', 'Pick any colour')} value={opts.primary || tripletToHex(base.primary)} onChange={(e) => editOpts({ primary: e.target.value })} className="h-7 w-9 cursor-pointer rounded border border-line bg-transparent p-0" />
        </div>
      </div>
      <div>
        <p className="mono-label mb-2">{tr('độ bo góc', 'corner radius')}: {opts.radius ?? (preset?.radius ?? tr('gốc', 'default'))}</p>
        <input type="range" min={0} max={24} step={2} value={opts.radius ?? preset?.radius ?? 10} onChange={(e) => editOpts({ radius: Number(e.target.value) })} className="w-full max-w-xs" />
      </div>
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        <div><p className="mono-label mb-2">{tr('phông chữ', 'font')}</p><Seg value={opts.font || 'default'} onChange={(v) => editOpts({ font: v })} items={[['default', tr('Gốc', 'Default')], ['serif', tr('Có chân', 'Serif')], ['mono', tr('Đơn cách', 'Mono')]]} /></div>
        <div><p className="mono-label mb-2">{tr('hoa văn nền', 'background pattern')}</p><Seg value={opts.pattern || 'none'} onChange={(v) => editOpts({ pattern: v })} items={[['none', tr('Không', 'None')], ['dots', tr('Chấm', 'Dots')], ['grid', tr('Lưới', 'Grid')]]} /></div>
      </div>
      <button type="button" onClick={() => { setOpts({}); setSkinOpts(sel, {}); }} className="btn btn-ghost"><RotateCcw size={14} /> {tr('Đặt lại tuỳ biến', 'Reset options')}</button>
    </div>
  );

  const useBtn = () => (
    usingId === sel
      ? <button type="button" onClick={() => useSkin('default')} className="btn btn-ghost">{tr('Đang dùng, bấm để về mặc định', 'In use, click to revert')}</button>
      : <button type="button" onClick={() => { if (noelOn) setNoelPref(false); useSkin(sel); }} className="btn btn-primary">{tr('Dùng giao diện này', 'Use this theme')}</button>
  );

  return (
    <Section title={tr('Giao diện tổng thể', 'Whole-app theme')} hint={tr('Chọn một giao diện để xem trước và tuỳ biến riêng. Lưu ngay trên thiết bị này, không tốn token.', 'Pick a theme to preview and customise. Stored on this device; no tokens used.')}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {cards.map((c) => (
          <button key={c.id} type="button" onClick={() => setSel(c.id)} aria-pressed={sel === c.id} className={`group rounded-2xl border p-2 text-left transition-colors ${sel === c.id ? 'border-primary bg-primary/10' : 'border-line hover:bg-surface2'}`}>
            {c.el}
            <span className="mt-2 flex items-center gap-1.5 px-1 text-sm font-medium">
              <span className="min-w-0 flex-1 truncate">{c.name}</span>
              {c.badge && <span className="chip !py-0 text-[10px]">{c.badge}</span>}
              {usingId === c.id && <Check size={14} className="shrink-0 text-primary" />}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-5 rounded-2xl border border-line p-4 sm:p-5">
        {err && <div className="mb-3"><ErrorNote>{err}</ErrorNote></div>}
        {ok && <div className="mb-3"><OkNote>{ok}</OkNote></div>}

        {sel === 'default' && (
          <div className="grid gap-5 md:grid-cols-[minmax(0,18rem)_1fr]">
            <div className="space-y-3">
              <SkinPreview vars={resolveVars(DEFAULT_VARS[dk], opts)} radius={opts.radius} deco={{ id: 'default', color: (meta?.tints.find((t) => t.id === opts.tint) || meta?.tints[0])?.color || '#e0764c' }} />
              <p className="text-sm text-muted">{tr('Giao diện quen thuộc của Baochat, theo nút sáng/tối của bạn. Mặc định mọi hiệu ứng đều tắt; bật những cái bạn thích.', 'The usual Baochat look. All effects are off by default; switch on what you like.')}</p>
              {pref.id === 'default' && !noelOn ? <p className="text-sm text-primary">{tr('Đang dùng', 'In use')}</p> : <button type="button" onClick={() => { if (noelOn) setNoelPref(false); useSkin('default'); }} className="btn btn-primary">{tr('Dùng giao diện này', 'Use this theme')}</button>}
            </div>
            {renderOptions(DEFAULT_VARS[dk])}
          </div>
        )}

        {sel === 'noel' && (
          <div className="space-y-4">
            <p className="text-sm text-muted">{tr('Đỏ xanh Giáng sinh với dây đèn, quả châu đung đưa, tuyết rơi và dải ruy băng. Có sáu trò chơi trong trang sự kiện.', 'Red and green with string lights, swinging baubles, snow and a ribbon. Six games on the event page.')}</p>
            {active ? (
              <Row on={noelOn} onChange={(v) => { setNoelPref(v); if (v) { setSkinPref({ id: 'default', custom: pref.custom }); } }} label={tr('Bật giao diện Noel', 'Christmas theme')} hint={tr('Sự kiện mở đến hết 13/1, sau đó tự tắt.', 'Open until Jan 13, then switches itself off.')} />
            ) : (
              <p className="inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm text-muted"><Lock size={15} /> {tr('Sự kiện đang tạm đóng. Xem đồng hồ đếm ngược ở trang sự kiện.', 'The event is closed. See the countdown on the event page.')}</p>
            )}
            <p className="mono-label">{tr('tuỳ biến hiệu ứng', 'effects')}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Row on={nopts.snow} onChange={(v) => setNopts(setNoelOpts({ snow: v }))} label={tr('Tuyết rơi', 'Snowfall')} />
              <Row on={nopts.lights} onChange={(v) => setNopts(setNoelOpts({ lights: v }))} label={tr('Dây đèn nhấp nháy', 'String lights')} />
              <Row on={nopts.ornaments} onChange={(v) => setNopts(setNoelOpts({ ornaments: v }))} label={tr('Quả châu đung đưa', 'Swinging baubles')} hint={tr('Chỉ hiện trên màn hình rộng.', 'Wide screens only.')} />
              <Row on={nopts.ribbon} onChange={(v) => setNopts(setNoelOpts({ ribbon: v }))} label={tr('Dải ruy băng ở đáy', 'Bottom ribbon')} />
            </div>
            <div><p className="mono-label mb-2">{tr('mật độ tuyết', 'snow density')}</p><Seg value={nopts.density} onChange={(v) => setNopts(setNoelOpts({ density: v }))} items={[[1, tr('Thưa', 'Light')], [2, tr('Vừa', 'Medium')], [3, tr('Dày', 'Heavy')]]} /></div>
            <Link href="/noel" className="btn btn-ghost"><Gamepad2 size={15} /> {tr('Mở trang sự kiện & trò chơi', 'Open event page & games')}</Link>
          </div>
        )}

        {preset && (
          <div className="grid gap-5 md:grid-cols-[minmax(0,18rem)_1fr]">
            <div className="space-y-3">
              <SkinPreview deco={{ id: preset.id, color: ((meta?.tints || preset.tints).find((t) => t.id === opts.tint) || (meta?.tints || preset.tints)[0]).color }} vars={resolveVars(preset[dk], opts)} radius={opts.radius ?? preset.radius} mono={(opts.font || (preset.mono ? 'mono' : 'default')) === 'mono'} serif={(opts.font || (preset.serif ? 'serif' : 'default')) === 'serif'} />
              <p className="text-sm text-muted">{preset.desc}</p>
              {useBtn()}
              {noelOn && <p className="text-xs text-muted">{tr('Giao diện Noel đang bật nên màu Noel được ưu tiên.', 'The Christmas theme is on and takes priority.')}</p>}
            </div>
            {renderOptions(preset[dk])}
          </div>
        )}

        {sel === 'custom' && (
          <div className="space-y-4">
            <p className="text-sm text-muted">{tr('Chọn ảnh (thành hình nền và lấy bảng màu) hoặc file .html (chỉ lấy bảng màu). File được xử lý ngay trên máy bạn, không gửi đi đâu. Web không dựng lại bố cục từ file, chỉ đổi màu, nền và độ tương phản.', 'Pick an image (background + palette) or an .html file (palette only). Processed on your device, never uploaded. The layout is not rebuilt, only colours, background and contrast.')}</p>
            <input ref={fileRef} type="file" accept="image/*,.html,.htm,text/html" className="hidden" onChange={(e) => onFile(e.target.files?.[0] || null)} />
            <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="btn btn-ghost"><Upload size={15} /> {busy ? tr('Đang đọc…', 'Reading…') : tr('Chọn ảnh hoặc file HTML', 'Choose image or HTML')}</button>

            {draft && (
              <div className="space-y-3 rounded-xl border border-line p-4">
                <p className="text-sm font-medium">{draft.name}</p>
                <div className="max-w-xs"><SkinPreview vars={draft.vars} img={draft.img} dim={dim} /></div>
                {draft.img && (
                  <label className="block text-xs text-muted">{tr('Độ phủ màu nền (để chữ dễ đọc)', 'Overlay strength')}: {Math.round(dim * 100)}%
                    <input type="range" min={0.4} max={0.95} step={0.05} value={dim} onChange={(e) => setDim(Number(e.target.value))} className="mt-1 block w-full max-w-xs" />
                  </label>
                )}
                <div className="flex gap-2"><button type="button" onClick={saveDraft} className="btn btn-primary">{tr('Áp dụng', 'Apply')}</button><button type="button" onClick={() => setDraft(null)} className="btn btn-ghost">{tr('Huỷ', 'Cancel')}</button></div>
              </div>
            )}

            {customVars && !draft && (
              <div className="grid gap-5 md:grid-cols-[minmax(0,18rem)_1fr]">
                <div className="space-y-3"><SkinPreview vars={resolveVars(customVars, opts)} radius={opts.radius} /><p className="text-sm">{pref.custom?.name}</p>{useBtn()}</div>
                {renderOptions(customVars)}
              </div>
            )}
          </div>
        )}
      </div>
    </Section>
  );
}
