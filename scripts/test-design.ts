import assert from 'node:assert/strict';
import * as D from '@/lib/design';
import { TEMPLATES } from '@/lib/designTemplates';

let n = 0; const ok = (name: string, fn: () => void) => { fn(); n++; console.log('✔', name); };
const near = (a: number, b: number, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} !~ ${b}`);

ok('hit test (có xoay)', () => {
  const l = D.mkShape('rect', { x: 100, y: 100, w: 200, h: 100 });
  assert.ok(D.hitTest(l, 200, 150)); assert.ok(!D.hitTest(l, 350, 150));
  const r = { ...l, rot: 90 }; // sau khi xoay 90°, hộp trở thành 100 rộng x 200 cao quanh tâm (200,150)
  assert.ok(D.hitTest(r, 200, 240)); assert.ok(!D.hitTest(r, 290, 150));
});
ok('aabb của lớp xoay 90°', () => {
  const b = D.aabb([{ ...D.mkShape('rect', { x: 100, y: 100, w: 200, h: 100 }), rot: 90 }])!;
  near(b.x, 150); near(b.y, 50); near(b.w, 100); near(b.h, 200);
});
ok('resize giữ cố định điểm đối diện (không xoay)', () => {
  const r = D.resizeBox({ x: 100, y: 100, w: 200, h: 100, rot: 0 }, 'se', 50, 20);
  near(r.x, 100); near(r.y, 100); near(r.w, 250); near(r.h, 120);
  const r2 = D.resizeBox({ x: 100, y: 100, w: 200, h: 100, rot: 0 }, 'nw', -40, -10);
  near(r2.x, 60); near(r2.y, 90); near(r2.w, 240); near(r2.h, 110);
});
ok('resize có xoay vẫn giữ điểm đối diện', () => {
  const l = { x: 100, y: 100, w: 200, h: 100, rot: 30 };
  const before = D.corners({ ...D.mkShape('rect', l), rot: 30 })[0]; // nw
  const r = D.resizeBox(l, 'se', 40, 25);
  const after = D.corners({ ...D.mkShape('rect', r), rot: 30 })[0];
  near(before.x, after.x, 1e-6); near(before.y, after.y, 1e-6);
});
ok('resize giữ tỉ lệ + cỡ tối thiểu', () => {
  const r = D.resizeBox({ x: 0, y: 0, w: 200, h: 100, rot: 0 }, 'se', 100, 0, { keepRatio: true });
  near(r.w / r.h, 2); near(r.w, 300);
  const m = D.resizeBox({ x: 0, y: 0, w: 50, h: 50, rot: 0 }, 'se', -500, -500); near(m.w, 8);
});
ok('bắt dính vào giữa trang và lề lớp khác', () => {
  const s = D.snapMove({ x: 395, y: 100, w: 200, h: 50 }, [], 1000, 1000, 8);
  near(s.dx, 5); assert.deepEqual(s.guides, [{ axis: 'x', pos: 500 }]);
  const o = D.snapMove({ x: 12, y: 300, w: 50, h: 50 }, [{ x: 0, y: 0, w: 5, h: 5 }], 1000, 1000, 8);
  near(o.dx, -7); // dính vào mép phải (x=5) của lớp kế bên, gần hơn lề trang
  assert.equal(D.snapMove({ x: 200, y: 200, w: 50, h: 50 }, [], 1000, 1000, 8).guides.length, 0);
});
ok('căn chỉnh theo trang và theo nhóm', () => {
  const a = D.mkShape('rect', { x: 10, y: 10, w: 100, h: 100 }), b = D.mkShape('rect', { x: 300, y: 50, w: 100, h: 100 });
  const solo = D.alignLayers([a, b], [a.id], 'hcenter', 1000, 1000); near(solo[0].x, 450);
  const grp = D.alignLayers([a, b], [a.id, b.id], 'right', 1000, 1000); near(grp[0].x, 300); near(grp[1].x, 300);
  const bottom = D.alignLayers([a, b], [a.id, b.id], 'bottom', 1000, 1000); near(bottom[0].y, 50);
});
ok('phân bố đều', () => {
  const m = [0, 100, 600].map((x) => D.mkShape('rect', { x, y: 0, w: 100, h: 100 }));
  const out = D.distributeLayers(m, m.map((l) => l.id), 'h');
  near(out[1].x, 300); near(out[0].x, 0); near(out[2].x, 600);
});
ok('thứ tự lớp', () => {
  const L = ['a', 'b', 'c', 'd'].map((n) => ({ ...D.mkShape('rect', { x: 0, y: 0, w: 1, h: 1 }), id: n }));
  const ids = (x: D.Layer[]) => x.map((l) => l.id).join('');
  assert.equal(ids(D.reorder(L, ['b'], 'front')), 'acdb'); assert.equal(ids(D.reorder(L, ['c'], 'back')), 'cabd');
  assert.equal(ids(D.reorder(L, ['b'], 'forward')), 'acbd'); assert.equal(ids(D.reorder(L, ['c'], 'backward')), 'acbd');
  assert.equal(ids(D.reorder(L, ['d'], 'forward')), 'abcd'); assert.equal(ids(D.reorder(L, ['b', 'c'], 'forward')), 'adbc');
});
ok('bọc chữ', () => {
  const m = (s: string) => s.length * 10; // mỗi ký tự 10px
  assert.deepEqual(D.wrapText('xin chào các bạn', 100, m), ['xin chào', 'các bạn']);
  assert.deepEqual(D.wrapText('a\n\nb', 100, m), ['a', '', 'b']);
  assert.deepEqual(D.wrapText('abcdefghijkl', 50, m), ['abcde', 'fghij', 'kl']);
  assert.equal(D.textHeight(3, 20, 1.5), 90);
});
ok('đổi khổ giữ tỉ lệ và căn giữa', () => {
  const d = D.newDesign('t', 1000, 1000);
  d.layers = [D.mkText('Chào', { x: 100, y: 100, w: 400, size: 80 }), D.mkShape('rect', { x: 0, y: 0, w: 1000, h: 1000, sw: 10, radius: 20 })];
  const r = D.resizeDesign(d, 1920, 1080);
  const sh = r.layers[1] as D.ShapeLayer;
  near(sh.w, 1080); near(sh.h, 1080); near(sh.x, 420); near(sh.sw, 10.8); near((r.layers[0] as D.TextLayer).size, 86.4);
});
ok('đọc kết quả AI: cắt giá trị, bỏ phần lạ', () => {
  const r = D.sanitizeAiDesign({ name: 'Khuyến mãi', bg: { type: 'gradient', from: '#112233', to: 'xx', angle: 999 }, layers: [
    { type: 'text', text: 'SALE 50%', x: 10, y: 20, w: 80, size: 12, weight: 900, color: '#FFFFFF', font: 'Comic', align: 'center' },
    { type: 'shape', shape: 'ellipse', x: -50, y: 10, w: 20, h: 20, fill: 'red' },
    { type: 'script', code: 'alert(1)' }, { type: 'text', text: '   ' }, null ] }, 1000, 500);
  assert.equal(r.layers.length, 2); assert.equal(r.bg.type, 'gradient'); assert.equal((r.bg as any).to, '#EEEEEE'); assert.equal((r.bg as any).angle, 360);
  const t = r.layers[0] as D.TextLayer; near(t.size, 120); near(t.x, 100); near(t.y, 100); assert.equal(t.font, 'sans'); assert.equal(t.weight, 800);
  const s = r.layers[1] as D.ShapeLayer; near(s.x, -200); assert.equal((s.fill as any).color, '#C2562E');
  assert.throws(() => D.sanitizeAiDesign({ layers: [] }, 100, 100));
});
ok('extractJson', () => { assert.deepEqual(D.extractJson('đây:\n```json\n{"a":1}\n```'), { a: 1 }); assert.throws(() => D.extractJson('không có')); });
ok('mẫu có sẵn hợp lệ', () => {
  assert.ok(TEMPLATES.length >= 12);
  const ids = new Set(TEMPLATES.map((t) => t.id)); assert.equal(ids.size, TEMPLATES.length);
  for (const t of TEMPLATES) {
    const d = t.make(); assert.equal(d.w, t.w); assert.equal(d.h, t.h); assert.ok(d.layers.length >= 3, t.id);
    const lid = new Set(d.layers.map((l) => l.id)); assert.equal(lid.size, d.layers.length, t.id + ' trùng id lớp');
    for (const l of d.layers) {
      for (const v of [l.x, l.y, l.w, l.h, l.rot, l.opacity]) assert.ok(Number.isFinite(v), `${t.id}/${l.name} NaN`);
      const b = D.aabb([l])!;
      assert.ok(b.x > -t.w && b.y > -t.h && b.x < t.w && b.y < t.h, `${t.id}/${l.name} nằm ngoài trang`);
      if (l.type === 'text') { assert.ok(l.size > 0 && l.w > 0 && l.h > 0, `${t.id}/${l.name}`); assert.ok(l.x + l.w <= t.w + 1, `${t.id}/${l.name} tràn phải`); }
    }
    assert.notEqual(t.make().id, t.make().id);
  }
});
ok('nhập tệp thiết kế: lọc trường lạ, ép giá trị, cấp id mới', () => {
  const src = TEMPLATES[1].make(); src.images = { a: 'data:image/png;base64,AAAA', evil: 'javascript:alert(1)' };
  src.layers.push(D.mkImage('a', { x: 0, y: 0, w: 50, h: 50 }), D.mkImage('evil', { x: 0, y: 0, w: 50, h: 50 }));
  const raw = JSON.parse(JSON.stringify(src)); raw.w = 999999; raw.layers[0].x = 1e12; raw.layers.push({ type: 'script', code: 'x' }, null);
  const r = D.importDesign(raw);
  assert.notEqual(r.id, src.id); assert.equal(r.w, 6000); assert.deepEqual(Object.keys(r.images), ['a']);
  assert.equal(r.layers.filter((l) => l.type === 'image').length, 1); assert.equal((r.layers[0] as any).x, 20000);
  assert.ok(new Set(r.layers.map((l) => l.id)).size === r.layers.length);
  assert.throws(() => D.importDesign({ v: 2 })); assert.throws(() => D.importDesign(null));
});
console.log(`\n${n} nhóm kiểm thử đạt`);
