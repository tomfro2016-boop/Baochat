import assert from 'node:assert/strict';
import { describeSchedule, nextRun, validTime } from '@/lib/tasks';

let n = 0; const ok = (name: string, fn: () => void) => { fn(); n++; console.log('✔', name); };
const vn = (d: Date | null) => (d ? new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' ') : null); // hiển thị giờ VN
const U = (s: string) => new Date(s); // UTC

ok('hằng ngày: chưa tới giờ thì hôm nay, qua giờ thì ngày mai', () => {
  assert.equal(vn(nextRun({ freq: 'daily', time: '07:00' }, U('2026-12-20T20:00:00Z'))), '2026-12-21 07:00'); // 03:00 VN ngày 21
  assert.equal(vn(nextRun({ freq: 'daily', time: '07:00' }, U('2026-12-21T01:00:00Z'))), '2026-12-22 07:00'); // 08:00 VN, đã qua 07:00
  assert.equal(vn(nextRun({ freq: 'daily', time: '07:00' }, U('2026-12-21T00:00:00Z'))), '2026-12-22 07:00'); // đúng 07:00 VN: lấy lần sau
});
ok('qua nửa đêm theo giờ VN', () => {
  assert.equal(vn(nextRun({ freq: 'daily', time: '00:30' }, U('2026-12-20T16:45:00Z'))), '2026-12-21 00:30'); // 23:45 VN ngày 20
  assert.equal(vn(nextRun({ freq: 'daily', time: '23:59' }, U('2026-12-31T16:59:00Z'))), '2027-01-01 23:59'); // 23:59 VN 31/12 đã tới, sang năm
});
ok('hằng tuần', () => {
  // 21/12/2026 là Thứ hai. Đặt Thứ sáu (5) 09:00
  assert.equal(vn(nextRun({ freq: 'weekly', weekday: 5, time: '09:00' }, U('2026-12-21T03:00:00Z'))), '2026-12-25 09:00');
  // đặt Thứ hai 09:00, đang 10:00 VN thứ hai -> tuần sau
  assert.equal(vn(nextRun({ freq: 'weekly', weekday: 1, time: '09:00' }, U('2026-12-21T03:00:00Z'))), '2026-12-28 09:00');
  assert.equal(vn(nextRun({ freq: 'weekly', weekday: 0, time: '08:00' }, U('2026-12-21T03:00:00Z'))), '2026-12-27 08:00'); // Chủ nhật
});
ok('hằng tháng: ngày 31 co về ngày cuối tháng ngắn', () => {
  assert.equal(vn(nextRun({ freq: 'monthly', monthDay: 31, time: '08:00' }, U('2027-02-10T00:00:00Z'))), '2027-02-28 08:00');
  assert.equal(vn(nextRun({ freq: 'monthly', monthDay: 15, time: '08:00' }, U('2026-12-20T00:00:00Z'))), '2027-01-15 08:00');
  assert.equal(vn(nextRun({ freq: 'monthly', monthDay: 31, time: '08:00' }, U('2026-12-31T05:00:00Z'))), '2027-01-31 08:00');
});
ok('một lần', () => {
  assert.equal(nextRun({ freq: 'once', time: '07:00', onceAt: '2026-12-25T01:00:00Z' }, U('2026-12-21T00:00:00Z'))?.toISOString(), '2026-12-25T01:00:00.000Z');
  assert.equal(nextRun({ freq: 'once', time: '07:00', onceAt: '2026-12-01T01:00:00Z' }, U('2026-12-21T00:00:00Z')), null);
  assert.equal(nextRun({ freq: 'once', time: '07:00' }, U('2026-12-21T00:00:00Z')), null);
});
ok('giờ sai và mô tả lịch', () => {
  assert.ok(validTime('07:05') && !validTime('7:5') && !validTime('24:00') && !validTime('12:60'));
  assert.equal(nextRun({ freq: 'daily', time: '99:99' }), null);
  assert.equal(describeSchedule({ freq: 'weekly', weekday: 0, time: '08:00' }), 'Mỗi Chủ nhật lúc 08:00');
  assert.equal(describeSchedule({ freq: 'monthly', monthDay: 5, time: '20:30' }), 'Ngày 5 hằng tháng lúc 20:30');
});
console.log(`\n${n} nhóm kiểm thử đạt`);
