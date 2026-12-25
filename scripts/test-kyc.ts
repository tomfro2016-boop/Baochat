import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import * as K from '@/lib/kyc';
import { KEY_RE, newApiKey, parseBearer } from '@/lib/apikeys';

let n = 0; const ok = (name: string, fn: () => void) => { fn(); n++; console.log('✔', name); };
const key = randomBytes(32);

ok('khoá mã hoá: hex, base64, sai độ dài, thiếu', () => {
  assert.equal(K.kycKey({})?.length ?? 0, 0);
  assert.equal(K.kycKey({ KYC_ENC_KEY: key.toString('hex') })?.equals(key), true);
  assert.equal(K.kycKey({ KYC_ENC_KEY: key.toString('base64') })?.equals(key), true);
  assert.equal(K.kycKey({ KYC_ENC_KEY: 'abc' }), null);
  assert.equal(K.kycKey({ KYC_ENC_KEY: randomBytes(16).toString('hex') }), null);
});
ok('mã hoá và giải mã ảnh, mỗi lần một iv khác nhau', () => {
  const img = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), randomBytes(5000)]);
  const a = K.encryptDoc(img, 'app1:front', key), b = K.encryptDoc(img, 'app1:front', key);
  assert.ok(!a.equals(b)); assert.ok(a.length === img.length + 28); assert.ok(!a.includes(img.subarray(3, 40)));
  assert.ok(K.decryptDoc(a, 'app1:front', key).equals(img));
});
ok('phát hiện sửa dữ liệu, sai khoá, sai hồ sơ', () => {
  const enc = K.encryptDoc(Buffer.from('bí mật'), 'app1:front', key);
  const bad = Buffer.from(enc); bad[bad.length - 1] ^= 1;
  assert.throws(() => K.decryptDoc(bad, 'app1:front', key));
  assert.throws(() => K.decryptDoc(enc, 'app1:front', randomBytes(32)));
  assert.throws(() => K.decryptDoc(enc, 'app2:front', key)); // chép sang hồ sơ khác
  assert.throws(() => K.decryptDoc(Buffer.alloc(10), 'x', key));
});
ok('nhận dạng ảnh theo nội dung, không tin đuôi tệp', () => {
  assert.equal(K.sniffImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0, 0])), 'image/jpeg');
  assert.equal(K.sniffImage(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(8)])), 'image/png');
  assert.equal(K.sniffImage(Buffer.from('RIFF\0\0\0\0WEBPVP8 ', 'latin1')), 'image/webp');
  assert.equal(K.sniffImage(Buffer.from('<script>alert(1)</script>')), null);
  assert.equal(K.sniffImage(Buffer.from('%PDF-1.4 hello world')), null);
});
ok('tính tuổi: đúng sinh nhật, năm nhuận, ngày không tồn tại', () => {
  const T = new Date(Date.UTC(2026, 11, 22)); // 22/12/2026
  assert.equal(K.ageOn('2008-12-22', T), 18); assert.equal(K.ageOn('2008-12-23', T), 17); assert.equal(K.ageOn('2000-01-01', T), 26);
  assert.equal(K.ageOn('2004-02-29', new Date(Date.UTC(2026, 1, 28))), 21); // chưa tới 29/2 nên 28/2/2026 vẫn 21
  assert.ok(Number.isNaN(K.ageOn('2009-02-30', T))); assert.ok(Number.isNaN(K.ageOn('abc', T)));
  assert.deepEqual(K.requiredSides('passport'), ['front']); assert.deepEqual(K.requiredSides('cccd'), ['front', 'back']);
});
ok('khoá API: định dạng, băm, đọc header', () => {
  const k = newApiKey();
  assert.ok(KEY_RE.test(k.key)); assert.equal(k.prefix.length, 16); assert.equal(k.hash.length, 64); assert.notEqual(newApiKey().key, k.key);
  assert.equal(parseBearer('Bearer ' + k.key), k.key); assert.equal(parseBearer('bearer ' + k.key), k.key);
  assert.equal(parseBearer('Bearer sk-abc'), null); assert.equal(parseBearer(null), null); assert.equal(parseBearer('Basic ' + k.key), null);
});
console.log(`\n${n} nhóm kiểm thử đạt`);
