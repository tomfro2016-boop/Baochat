'use client';

import { AlignCenter, AlignHorizontalJustifyCenter, AlignHorizontalJustifyEnd, AlignHorizontalJustifyStart, AlignLeft, AlignRight, AlignVerticalJustifyCenter, AlignVerticalJustifyEnd, AlignVerticalJustifyStart, ArrowDownToLine, ArrowUpToLine, ChevronDown, ChevronUp, Copy, Eye, EyeOff, Lock, Trash2, Unlock } from 'lucide-react';
import { FONTS, FORMATS, alignLayers, distributeLayers, reorder, resizeDesign, solid, type AlignKind, type Design, type Fill, type Layer } from '@/lib/design';
import { fitTextHeight } from '@/lib/client/designRender';
import { useApp } from '@/components/Providers';
import { Box, ColorField, Field, NumField, Seg } from './ui';

type Props = {
  design: Design; sel: string[]; palette: string[];
  commit: (fn: (d: Design) => Design, key?: string) => void;
  onDuplicate: () => void; onDelete: () => void; onReplaceImage: (id: string) => void;
};

const FillEditor = ({ label, fill, onChange, palette }: { label: string; fill: Fill; onChange: (f: Fill) => void; palette: string[] }) => (
  <div className="space-y-2">
    <Seg value={fill.type} options={[['solid', 'Màu'], ['gradient', 'Chuyển màu']]} onChange={(t) => onChange(t === 'solid' ? solid(fill.type === 'solid' ? fill.color : fill.from) : { type: 'gradient', from: fill.type === 'solid' ? fill.color : fill.from, to: fill.type === 'solid' ? '#E0A030' : fill.to, angle: fill.type === 'gradient' ? fill.angle : 135 })} />
    {fill.type === 'solid' ? <ColorField label={label} value={fill.color} swatches={palette} allowClear onChange={(c) => onChange(solid(c))} /> : (
      <>
        <ColorField label="Màu đầu" value={fill.from} swatches={palette} onChange={(c) => onChange({ ...fill, from: c })} />
        <ColorField label="Màu cuối" value={fill.to} swatches={palette} onChange={(c) => onChange({ ...fill, to: c })} />
        <NumField label="Góc" value={fill.angle} min={0} max={360} suffix="°" onChange={(a) => onChange({ ...fill, angle: a })} />
      </>
    )}
  </div>
);

export { FillEditor };

export default function Props({ design: d, sel, palette, commit, onDuplicate, onDelete, onReplaceImage }: Props) {
  const { tr } = useApp();
  const layers = d.layers.filter((l) => sel.includes(l.id));
  const l = layers.length === 1 ? layers[0] : null;
  const patch = (fn: (l: Layer) => Layer, key?: string) => commit((x) => ({ ...x, layers: x.layers.map((y) => (sel.includes(y.id) ? fn(y) : y)) }), key);
  const set = <K extends string>(k: K, v: unknown, key = `p:${k}`) => patch((y) => ({ ...y, [k]: v }) as Layer, key);
  const align = (k: AlignKind) => commit((x) => ({ ...x, layers: alignLayers(x.layers, sel, k, x.w, x.h) }));

  /* ---------- không chọn gì: thuộc tính trang ---------- */
  if (!layers.length) {
    const fmt = FORMATS.find((f) => f.w === d.w && f.h === d.h)?.id ?? 'custom';
    return (
      <div>
        <Box title={tr('Trang', 'Page')}>
          <Field label={tr('Tên thiết kế', 'Name')}><input className="input !h-8 !text-sm" value={d.name} maxLength={60} onChange={(e) => commit((x) => ({ ...x, name: e.target.value }), 'name')} /></Field>
          <Field label={tr('Khổ giấy', 'Size')}>
            <select className="input !h-8 !text-sm" value={fmt} onChange={(e) => { const f = FORMATS.find((x) => x.id === e.target.value); if (f) commit((x) => resizeDesign(x, f.w, f.h)); }}>
              {FORMATS.map((f) => <option key={f.id} value={f.id}>{tr(f.vi, f.en)} ({f.w}×{f.h})</option>)}
              {fmt === 'custom' && <option value="custom">{tr('Tuỳ chỉnh', 'Custom')}</option>}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <NumField label={tr('Rộng', 'Width')} value={d.w} min={64} max={6000} suffix="px" onChange={(w) => commit((x) => ({ ...x, w: Math.round(w) }), 'w')} />
            <NumField label={tr('Cao', 'Height')} value={d.h} min={64} max={6000} suffix="px" onChange={(h) => commit((x) => ({ ...x, h: Math.round(h) }), 'h')} />
          </div>
          <p className="text-xs text-muted">{tr('Chọn khổ có sẵn để đổi khổ và tự co giãn nội dung. Sửa số rộng/cao chỉ đổi khung giấy.', 'Pick a preset to resize and scale content. Editing width/height changes the canvas only.')}</p>
        </Box>
        <Box title={tr('Nền', 'Background')}><FillEditor label={tr('Màu nền', 'Background')} fill={d.bg} palette={palette} onChange={(bg) => commit((x) => ({ ...x, bg }), 'bg')} /></Box>
      </div>
    );
  }

  const first = layers[0];
  const lockedAll = layers.every((x) => x.locked);
  return (
    <div>
      <Box title={l ? l.name : tr(`${layers.length} phần tử`, `${layers.length} items`)}>
        <div className="flex flex-wrap gap-1.5">
          <button className="btn !h-8 !px-2.5" onClick={onDuplicate} title="Ctrl+D"><Copy size={14} /></button>
          <button className="btn !h-8 !px-2.5" onClick={() => patch((y) => ({ ...y, locked: !lockedAll }))} title={lockedAll ? tr('Mở khoá', 'Unlock') : tr('Khoá', 'Lock')}>{lockedAll ? <Unlock size={14} /> : <Lock size={14} />}</button>
          <button className="btn !h-8 !px-2.5" onClick={() => patch((y) => ({ ...y, hidden: !first.hidden }))} title={first.hidden ? tr('Hiện', 'Show') : tr('Ẩn', 'Hide')}>{first.hidden ? <EyeOff size={14} /> : <Eye size={14} />}</button>
          <button className="btn !h-8 !px-2.5" onClick={() => commit((x) => ({ ...x, layers: reorder(x.layers, sel, 'front') }))} title={tr('Đưa lên trên cùng', 'Bring to front')}><ArrowUpToLine size={14} /></button>
          <button className="btn !h-8 !px-2.5" onClick={() => commit((x) => ({ ...x, layers: reorder(x.layers, sel, 'forward') }))} title={tr('Lên một lớp', 'Forward')}><ChevronUp size={14} /></button>
          <button className="btn !h-8 !px-2.5" onClick={() => commit((x) => ({ ...x, layers: reorder(x.layers, sel, 'backward') }))} title={tr('Xuống một lớp', 'Backward')}><ChevronDown size={14} /></button>
          <button className="btn !h-8 !px-2.5" onClick={() => commit((x) => ({ ...x, layers: reorder(x.layers, sel, 'back') }))} title={tr('Đưa xuống dưới cùng', 'Send to back')}><ArrowDownToLine size={14} /></button>
          <button className="btn btn-danger !h-8 !px-2.5" onClick={onDelete} title="Delete"><Trash2 size={14} /></button>
        </div>
        <div className="grid grid-cols-6 gap-1">
          {([['left', AlignHorizontalJustifyStart], ['hcenter', AlignHorizontalJustifyCenter], ['right', AlignHorizontalJustifyEnd], ['top', AlignVerticalJustifyStart], ['vcenter', AlignVerticalJustifyCenter], ['bottom', AlignVerticalJustifyEnd]] as const).map(([k, Icon]) => (
            <button key={k} className="btn !h-8 !px-0" onClick={() => align(k)} title={layers.length > 1 ? tr('Căn theo nhóm', 'Align to selection') : tr('Căn theo trang', 'Align to page')}><Icon size={15} /></button>
          ))}
        </div>
        {layers.length >= 3 && (
          <div className="grid grid-cols-2 gap-1.5">
            <button className="btn !h-8 text-xs" onClick={() => commit((x) => ({ ...x, layers: distributeLayers(x.layers, sel, 'h') }))}>{tr('Chia đều ngang', 'Distribute H')}</button>
            <button className="btn !h-8 text-xs" onClick={() => commit((x) => ({ ...x, layers: distributeLayers(x.layers, sel, 'v') }))}>{tr('Chia đều dọc', 'Distribute V')}</button>
          </div>
        )}
      </Box>

      {l && (
        <Box title={tr('Vị trí và kích thước', 'Position & size')}>
          <div className="grid grid-cols-2 gap-2">
            <NumField label="X" value={l.x} onChange={(v) => set('x', v)} />
            <NumField label="Y" value={l.y} onChange={(v) => set('y', v)} />
            <NumField label={tr('Rộng', 'W')} value={l.w} min={1} onChange={(w) => patch((y) => (y.type === 'text' ? { ...y, w, h: fitTextHeight({ ...y, w }) } : { ...y, w }), 'w')} />
            {!(l.type === 'shape' && l.shape === 'line') && l.type !== 'text' && <NumField label={tr('Cao', 'H')} value={l.h} min={1} onChange={(v) => set('h', v)} />}
            <NumField label={tr('Xoay', 'Rotate')} value={l.rot} min={-360} max={360} suffix="°" onChange={(v) => set('rot', v)} />
          </div>
        </Box>
      )}

      <Box title={tr('Độ mờ', 'Opacity')}>
        <input type="range" min={0} max={100} value={Math.round(first.opacity * 100)} onChange={(e) => set('opacity', Number(e.target.value) / 100, 'op')} className="w-full accent-[rgb(var(--primary))]" aria-label="opacity" />
      </Box>

      {l?.type === 'text' && (
        <Box title={tr('Chữ', 'Text')}>
          <Field label={tr('Phông', 'Font')}>
            <select className="input !h-8 !text-sm" value={l.font} onChange={(e) => patch((y) => { const n = { ...(y as typeof l), font: e.target.value }; return { ...n, h: fitTextHeight(n) }; })}>
              {FONTS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <NumField label={tr('Cỡ chữ', 'Size')} value={l.size} min={6} max={800} onChange={(size) => patch((y) => { const n = { ...(y as typeof l), size }; return { ...n, h: fitTextHeight(n) }; }, 'size')} />
            <Field label={tr('Kiểu', 'Style')}>
              <div className="flex gap-1">
                <button className={`btn !h-8 flex-1 font-bold ${l.weight >= 700 ? 'btn-primary' : ''}`} onClick={() => patch((y) => { const n = { ...(y as typeof l), weight: l.weight >= 700 ? 500 : 800 }; return { ...n, h: fitTextHeight(n) }; })}>B</button>
                <button className={`btn !h-8 flex-1 italic ${l.italic ? 'btn-primary' : ''}`} onClick={() => set('italic', !l.italic)}>I</button>
                <button className={`btn !h-8 flex-1 text-xs ${l.upper ? 'btn-primary' : ''}`} onClick={() => patch((y) => { const n = { ...(y as typeof l), upper: !l.upper }; return { ...n, h: fitTextHeight(n) }; })}>Aa</button>
              </div>
            </Field>
          </div>
          <Seg value={l.align} options={[['left', <AlignLeft key="l" size={15} className="mx-auto" />], ['center', <AlignCenter key="c" size={15} className="mx-auto" />], ['right', <AlignRight key="r" size={15} className="mx-auto" />]]} onChange={(a) => set('align', a)} />
          <div className="grid grid-cols-2 gap-2">
            <NumField label={tr('Giãn dòng', 'Line height')} value={l.lh} step={0.05} min={0.8} max={3} onChange={(lh) => patch((y) => { const n = { ...(y as typeof l), lh }; return { ...n, h: fitTextHeight(n) }; }, 'lh')} />
            <NumField label={tr('Giãn chữ', 'Spacing')} value={l.ls} step={0.5} min={-10} max={60} onChange={(ls) => patch((y) => { const n = { ...(y as typeof l), ls }; return { ...n, h: fitTextHeight(n) }; }, 'ls')} />
          </div>
          <ColorField label={tr('Màu chữ', 'Colour')} value={l.color} swatches={palette} onChange={(c) => set('color', c, 'color')} />
        </Box>
      )}

      {l?.type === 'shape' && (
        <Box title={tr('Hình khối', 'Shape')}>
          {l.shape !== 'line' ? <FillEditor label={tr('Màu tô', 'Fill')} fill={l.fill} palette={palette} onChange={(f) => set('fill', f, 'fill')} /> : <ColorField label={tr('Màu đường', 'Colour')} value={l.fill.type === 'solid' ? l.fill.color : '#000000'} swatches={palette} onChange={(c) => set('fill', solid(c), 'fill')} />}
          {l.shape !== 'line' && <ColorField label={tr('Màu viền', 'Stroke')} value={l.stroke} swatches={palette} onChange={(c) => set('stroke', c, 'stroke')} />}
          <div className="grid grid-cols-2 gap-2">
            <NumField label={l.shape === 'line' ? tr('Độ dày', 'Thickness') : tr('Viền', 'Stroke width')} value={l.sw} min={0} max={200} onChange={(v) => set('sw', v, 'sw')} />
            {l.shape === 'rect' && <NumField label={tr('Bo góc', 'Radius')} value={l.radius} min={0} max={1000} onChange={(v) => set('radius', v, 'radius')} />}
          </div>
        </Box>
      )}

      {l?.type === 'image' && (
        <Box title={tr('Ảnh', 'Image')}>
          <Seg value={l.fit} options={[['cover', tr('Phủ kín', 'Cover')], ['contain', tr('Vừa khung', 'Fit')], ['fill', tr('Kéo giãn', 'Stretch')]]} onChange={(f) => set('fit', f)} />
          <NumField label={tr('Bo góc', 'Radius')} value={l.radius} min={0} max={2000} onChange={(v) => set('radius', v, 'radius')} />
          <div className="flex gap-1.5">
            <button className="btn !h-8 flex-1 text-xs" onClick={() => set('flipX', !l.flipX)}>{tr('Lật ngang', 'Flip')}</button>
            <button className="btn !h-8 flex-1 text-xs" onClick={() => onReplaceImage(l.id)}>{tr('Thay ảnh', 'Replace')}</button>
          </div>
        </Box>
      )}

      <Box title={tr('Đổ bóng', 'Shadow')}>
        {first.shadow ? (
          <>
            <ColorField label={tr('Màu bóng', 'Colour')} value={first.shadow.color} swatches={['#000000', '#26211B', '#C2562E', '#FFFFFF']} onChange={(c) => patch((y) => ({ ...y, shadow: { ...y.shadow!, color: c } }), 'shc')} />
            <div className="grid grid-cols-3 gap-2">
              <NumField label={tr('Mờ', 'Blur')} value={first.shadow.blur} min={0} max={200} onChange={(v) => patch((y) => ({ ...y, shadow: { ...y.shadow!, blur: v } }), 'shb')} />
              <NumField label="X" value={first.shadow.x} onChange={(v) => patch((y) => ({ ...y, shadow: { ...y.shadow!, x: v } }), 'shx')} />
              <NumField label="Y" value={first.shadow.y} onChange={(v) => patch((y) => ({ ...y, shadow: { ...y.shadow!, y: v } }), 'shy')} />
            </div>
            <button className="btn !h-8 w-full text-xs" onClick={() => patch((y) => ({ ...y, shadow: undefined }))}>{tr('Bỏ bóng', 'Remove shadow')}</button>
          </>
        ) : <button className="btn !h-8 w-full text-xs" onClick={() => patch((y) => ({ ...y, shadow: { color: '#00000066', blur: 24, x: 0, y: 12 } }))}>{tr('Thêm đổ bóng', 'Add shadow')}</button>}
      </Box>
    </div>
  );
}
