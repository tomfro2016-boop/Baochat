'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, KeyRound, Plus, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useApp } from '@/components/Providers';
import VerifiedBadge from '@/components/VerifiedBadge';
import { api } from '@/lib/client/api';
import { ageOn } from '@/lib/age';
import { DOC_LABEL, requiredSides, type DocType, type Side } from '@/lib/kycShared';

type App = { id: string; kind: 'maker' | 'business'; status: 'draft' | 'pending' | 'approved' | 'rejected' | 'cancelled'; full_name: string; birth_date: string; org_name: string | null; tax_code: string | null; website: string | null; purpose: string; doc_type: DocType; submitted_at: string | null; decided_at: string | null; reject_reason: string | null };
type Status = { kycEnabled: boolean; minAge: number; badge: 'maker' | 'business' | null; application: App | null; docs: Side[]; keys: { id: string; name: string; prefix: string; created_at: string; last_used_at: string | null }[] };

const CONSENT = 'Tôi đồng ý để Baochat thu thập và xử lý họ tên, ngày sinh và ảnh giấy tờ tùy thân của tôi chỉ nhằm xác minh độ tuổi (từ đủ 18 tuổi) và danh tính khi đăng ký tài khoản nhà phát triển. Ảnh giấy tờ được mã hoá, chỉ quản trị viên được phân công xem khi duyệt hồ sơ (mọi lượt xem đều được ghi nhật ký) và bị xoá ngay sau khi hồ sơ được duyệt hoặc từ chối, hoặc khi tôi rút hồ sơ. Baochat không dùng ảnh giấy tờ cho mục đích khác và không chia sẻ cho bên thứ ba. Họ tên, ngày sinh và kết quả duyệt được lưu để quản lý tài khoản cho đến khi tôi yêu cầu xoá tài khoản.';

async function toJpegB64(file: File, max = 1600): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Chỉ nhận tệp ảnh');
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85).split(',')[1];
}

export default function DevView() {
  const { tr } = useApp();
  const [st, setSt] = useState<Status | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [step, setStep] = useState(1);
  const [kind, setKind] = useState<'maker' | 'business'>('maker');
  const [fullName, setFullName] = useState('');
  const [birth, setBirth] = useState('');
  const [org, setOrg] = useState('');
  const [tax, setTax] = useState('');
  const [site, setSite] = useState('');
  const [purpose, setPurpose] = useState('');
  const [docType, setDocType] = useState<DocType>('cccd');
  const [consent, setConsent] = useState(false);
  const [showConsent, setShowConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [previews, setPreviews] = useState<Partial<Record<Side, string>>>({});
  const [uploaded, setUploaded] = useState<Side[]>([]);
  const [keyName, setKeyName] = useState('');
  const [newKey, setNewKey] = useState('');
  const [copied, setCopied] = useState('');
  const [askRevoke, setAskRevoke] = useState('');
  const [askCancel, setAskCancel] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const sideRef = useRef<Side>('front');

  const load = useCallback(async () => {
    try {
      const s = await api<Status>('/api/dev/status');
      setSt(s); setUploaded(s.docs);
      if (s.application?.status === 'draft') {
        const a = s.application;
        setKind(a.kind); setFullName(a.full_name); setBirth(a.birth_date); setOrg(a.org_name || ''); setTax(a.tax_code || ''); setSite(a.website || ''); setPurpose(a.purpose); setDocType(a.doc_type); setConsent(true);
      }
    } catch (e: any) { setErr(e?.message || tr('Không tải được trạng thái', 'Could not load')); }
  }, [tr]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => () => Object.values(previews).forEach((u) => u && URL.revokeObjectURL(u)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const copy = (k: string, v: string) => navigator.clipboard?.writeText(v).then(() => { setCopied(k); setTimeout(() => setCopied(''), 1500); }).catch(() => {});
  const age = birth ? ageOn(birth) : NaN;
  const base = typeof window === 'undefined' ? '' : window.location.origin;

  const saveInfo = async () => {
    setErr(''); setBusy(true);
    try {
      await api('/api/dev/apply', { body: { kind, fullName, birthDate: birth, orgName: org || undefined, taxCode: tax || undefined, website: site || undefined, purpose, docType, consent: true } });
      await load(); setStep(3);
    } catch (e: any) { setErr(e?.message || ''); } finally { setBusy(false); }
  };
  const pick = (side: Side) => { sideRef.current = side; fileRef.current?.click(); };
  const onFile = async (f?: File) => {
    if (!f) return;
    const side = sideRef.current; setErr(''); setBusy(true);
    try {
      const data = await toJpegB64(f);
      await api('/api/dev/apply/doc', { body: { side, data } });
      setPreviews((p) => { if (p[side]) URL.revokeObjectURL(p[side]!); return { ...p, [side]: URL.createObjectURL(f) }; });
      setUploaded((u) => (u.includes(side) ? u : [...u, side]));
    } catch (e: any) { setErr(e?.message || tr('Không tải được ảnh', 'Upload failed')); } finally { setBusy(false); }
  };
  const submit = async () => { setErr(''); setBusy(true); try { await api('/api/dev/apply/submit', { body: {} }); setMsg(tr('Đã gửi hồ sơ. Kết quả sẽ được thông báo qua email.', 'Submitted. You will get an email.')); await load(); } catch (e: any) { setErr(e?.message || ''); } finally { setBusy(false); } };
  const cancel = async () => { setBusy(true); try { await api('/api/dev/apply/cancel', { body: {} }); setAskCancel(false); setStep(1); setUploaded([]); setPreviews({}); await load(); } catch (e: any) { setErr(e?.message || ''); } finally { setBusy(false); } };
  const createKey = async () => { setErr(''); try { const r = await api<{ key: string }>('/api/dev/keys', { body: { name: keyName.trim() } }); setNewKey(r.key); setKeyName(''); load(); } catch (e: any) { setErr(e?.message || ''); } };
  const revoke = async (id: string) => { try { await api(`/api/dev/keys/${id}`, { method: 'DELETE' }); setAskRevoke(''); load(); } catch (e: any) { setErr(e?.message || ''); } };

  if (!st) return <div className="mx-auto max-w-3xl p-8 text-sm text-muted">{err || '…'}</div>;
  const app = st.application;
  const sides = requiredSides(docType);
  const infoOk = fullName.trim().length >= 2 && /^\d{4}-\d{2}-\d{2}$/.test(birth) && age >= st.minAge && age <= 110 && purpose.trim().length >= 20 && consent && (kind === 'maker' || (org.trim() && tax.trim()));
  const docsOk = sides.every((s) => uploaded.includes(s));

  const Code = ({ k, text }: { k: string; text: string }) => (
    <div className="relative">
      <pre className="overflow-x-auto rounded-lg border border-line bg-bg p-3 text-xs leading-5"><code>{text}</code></pre>
      <button className="btn absolute right-2 top-2 !h-7 !px-2" onClick={() => copy(k, text)} aria-label="copy">{copied === k ? <Check size={13} /> : <Copy size={13} />}</button>
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-7 px-4 py-6 sm:px-6">
      <header>
        <h1 className="flex items-center gap-2 font-serif text-3xl font-semibold">{tr('Nhà phát triển', 'Developers')} <VerifiedBadge kind={st.badge} label size={22} /></h1>
        <p className="mt-1 text-sm text-muted">{tr('Dành cho nhà sản xuất và doanh nghiệp muốn dùng AI của Baochat trong sản phẩm của mình: nhận huy hiệu vàng đã xác minh và khoá API tương thích OpenAI.', 'For makers and businesses: verified gold badge and an OpenAI-compatible API key.')}</p>
      </header>
      {err && <p className="rounded-lg border border-line px-3 py-2 text-sm text-red-600">{err}</p>}
      {msg && <p className="rounded-lg border border-line px-3 py-2 text-sm">{msg}</p>}

      {/* ---- đã duyệt ---- */}
      {st.badge && (
        <>
          <section className="rounded-2xl border border-line p-4 sm:p-5">
            <h2 className="mb-3 flex items-center gap-2 font-medium"><KeyRound size={17} /> {tr('Khoá API', 'API keys')}</h2>
            {newKey && (
              <div className="mb-4 space-y-2 rounded-xl border border-primary/50 p-3">
                <p className="text-sm font-medium">{tr('Chép khoá này ngay, bạn sẽ không xem lại được:', 'Copy this key now; it is shown only once:')}</p>
                <div className="flex gap-2"><code className="min-w-0 flex-1 break-all rounded-lg border border-line bg-bg px-2 py-1.5 text-xs">{newKey}</code><button className="btn" onClick={() => copy('nk', newKey)}>{copied === 'nk' ? <Check size={14} /> : <Copy size={14} />}</button></div>
                <button className="btn" onClick={() => setNewKey('')}>{tr('Tôi đã lưu xong', 'I saved it')}</button>
              </div>
            )}
            <ul className="mb-3 divide-y divide-line rounded-xl border border-line text-sm">
              {st.keys.map((k) => (
                <li key={k.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                  <span className="font-medium">{k.name}</span><code className="text-xs text-muted">{k.prefix}…</code>
                  <span className="text-xs text-muted">{k.last_used_at ? tr('dùng lần cuối ', 'last used ') + new Date(k.last_used_at).toLocaleString('vi-VN') : tr('chưa dùng', 'unused')}</span>
                  <span className="ml-auto">{askRevoke === k.id ? <><button className="btn btn-danger !h-8 text-xs" onClick={() => revoke(k.id)}>{tr('Thu hồi luôn', 'Revoke')}</button> <button className="btn !h-8 text-xs" onClick={() => setAskRevoke('')}>{tr('Huỷ', 'Cancel')}</button></> : <button className="btn !h-8 !px-2" onClick={() => setAskRevoke(k.id)} aria-label="revoke"><Trash2 size={14} /></button>}</span>
                </li>
              ))}
              {!st.keys.length && <li className="px-3 py-3 text-muted">{tr('Chưa có khoá nào.', 'No keys yet.')}</li>}
            </ul>
            <div className="flex gap-2"><input className="input" placeholder={tr('Tên khoá (vd: Website cửa hàng)', 'Key name')} maxLength={40} value={keyName} onChange={(e) => setKeyName(e.target.value)} /><button className="btn btn-primary" onClick={createKey} disabled={!keyName.trim()}><Plus size={14} /> {tr('Tạo khoá', 'Create')}</button></div>
            <p className="mt-2 text-xs text-muted">{tr('Tối đa 5 khoá. Token được trừ vào tài khoản của bạn như khi chat (giới hạn 30 yêu cầu/phút mỗi khoá). Cần thêm hạn mức? Liên hệ quản trị viên.', 'Max 5 keys. Tokens come from your account balance. 30 req/min per key.')}</p>
          </section>
          <section className="space-y-3 rounded-2xl border border-line p-4 sm:p-5">
            <h2 className="font-medium">{tr('Bắt đầu nhanh', 'Quick start')}</h2>
            <p className="text-sm text-muted">{tr('Địa chỉ gốc:', 'Base URL:')} <code>{base}/api/v1</code>. {tr('Dùng được với thư viện OpenAI (đổi base_url và api_key).', 'Works with OpenAI SDKs (set base_url and api_key).')}</p>
            <Code k="curl" text={`curl ${base}/api/v1/chat/completions \\\n  -H "Authorization: Bearer bck_live_..." \\\n  -H "Content-Type: application/json" \\\n  -d '{"messages":[{"role":"user","content":"Xin chào!"}]}'`} />
            <Code k="py" text={`from openai import OpenAI\nclient = OpenAI(base_url="${base}/api/v1", api_key="bck_live_...")\nr = client.chat.completions.create(\n    model="ten-mo-hinh",  # xem GET /api/v1/models\n    messages=[{"role": "user", "content": "Xin chào!"}],\n)\nprint(r.choices[0].message.content)`} />
            <p className="text-xs text-muted">{tr('Có hỗ trợ stream: true. Liệt kê mô hình: GET /api/v1/models. Lỗi trả về theo định dạng của OpenAI.', 'Supports stream: true. List models: GET /api/v1/models.')}</p>
          </section>
        </>
      )}

      {/* ---- đang chờ duyệt ---- */}
      {!st.badge && app?.status === 'pending' && (
        <section className="space-y-3 rounded-2xl border border-line p-5">
          <h2 className="flex items-center gap-2 font-medium"><ShieldCheck size={18} className="text-primary" /> {tr('Hồ sơ đang chờ duyệt', 'Under review')}</h2>
          <p className="text-sm text-muted">{tr('Đã gửi lúc ', 'Submitted ')}{app.submitted_at ? new Date(app.submitted_at).toLocaleString('vi-VN') : ''}. {tr('Việc xem xét thường mất vài ngày làm việc. Kết quả sẽ được gửi qua email của bạn. Ảnh giấy tờ sẽ bị xoá ngay sau khi có quyết định.', 'Review usually takes a few working days. You will be emailed. Your documents are deleted right after the decision.')}</p>
          {askCancel ? <div className="flex gap-2"><button className="btn btn-danger" onClick={cancel} disabled={busy}>{tr('Rút hồ sơ và xoá ảnh', 'Withdraw and delete photos')}</button><button className="btn" onClick={() => setAskCancel(false)}>{tr('Huỷ', 'Cancel')}</button></div> : <button className="btn" onClick={() => setAskCancel(true)}>{tr('Rút hồ sơ', 'Withdraw')}</button>}
        </section>
      )}

      {/* ---- bị từ chối ---- */}
      {!st.badge && app?.status === 'rejected' && (
        <section className="space-y-2 rounded-2xl border border-red-500/40 p-5">
          <h2 className="font-medium text-red-600">{tr('Hồ sơ lần trước chưa được duyệt', 'Previous application was not approved')}</h2>
          <p className="text-sm"><b>{tr('Lý do:', 'Reason:')}</b> {app.reject_reason}</p>
          <p className="text-xs text-muted">{tr('Ảnh giấy tờ đã bị xoá. Bạn có thể nộp lại hồ sơ mới bên dưới.', 'Photos were deleted. You can apply again below.')}</p>
        </section>
      )}

      {/* ---- biểu mẫu đăng ký ---- */}
      {!st.badge && app?.status !== 'pending' && (
        <section className="space-y-5 rounded-2xl border border-line p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs text-muted">{[1, 2, 3, 4].map((n) => <span key={n} className="grid h-6 w-6 place-items-center rounded-full border border-line" style={step >= n ? { background: 'rgb(var(--primary))', color: '#fff', borderColor: 'transparent' } : undefined}>{n}</span>)}<span className="ml-2">{[tr('Loại tài khoản', 'Type'), tr('Thông tin', 'Details'), tr('Giấy tờ', 'Documents'), tr('Gửi hồ sơ', 'Submit')][step - 1]}</span></div>
          {!st.kycEnabled && <p className="rounded-lg border border-line px-3 py-2 text-sm text-red-600">{tr('Tính năng đăng ký chưa được bật trên máy chủ. Quản trị viên cần đặt KYC_ENC_KEY.', 'Registration is not enabled on the server (KYC_ENC_KEY missing).')}</p>}

          {step === 1 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {([['maker', 'Nhà sản xuất', 'Cá nhân hoặc nhóm làm ứng dụng, bot, công cụ dùng AI.', 'Maker'], ['business', 'Doanh nghiệp', 'Công ty, hộ kinh doanh, tổ chức có mã số thuế.', 'Business']] as const).map(([k, vi, desc, en]) => (
                <button key={k} onClick={() => { setKind(k); setStep(2); }} className={`rounded-xl border p-4 text-left transition-colors hover:border-primary ${kind === k ? 'border-primary' : 'border-line'}`}>
                  <div className="flex items-center gap-2 font-medium"><VerifiedBadge kind={k} size={18} /> {tr(vi, en)}</div>
                  <p className="mt-1 text-sm text-muted">{tr(desc, desc)}</p>
                </button>
              ))}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <input className="input" placeholder={tr('Họ và tên đúng như trên giấy tờ', 'Full name as on your ID')} value={fullName} maxLength={80} onChange={(e) => setFullName(e.target.value)} />
              <label className="block text-sm"><span className="mb-1 block text-xs text-muted">{tr('Ngày sinh (phải đủ 18 tuổi)', 'Date of birth (18+)')}</span><input className="input" type="date" value={birth} onChange={(e) => setBirth(e.target.value)} />{birth && age < st.minAge && <span className="mt-1 block text-xs text-red-600">{tr(`Chỉ nhận hồ sơ từ đủ ${st.minAge} tuổi.`, `Must be ${st.minAge}+.`)}</span>}</label>
              {kind === 'business' && <div className="grid gap-3 sm:grid-cols-2"><input className="input" placeholder={tr('Tên doanh nghiệp', 'Company name')} value={org} maxLength={120} onChange={(e) => setOrg(e.target.value)} /><input className="input" placeholder={tr('Mã số thuế', 'Tax code')} value={tax} maxLength={20} onChange={(e) => setTax(e.target.value)} /></div>}
              <input className="input" placeholder={tr('Website hoặc trang sản phẩm (tuỳ chọn)', 'Website (optional)')} value={site} maxLength={200} onChange={(e) => setSite(e.target.value)} />
              <textarea className="input min-h-[100px]" placeholder={tr('Bạn định dùng API vào việc gì? (ít nhất 20 ký tự)', 'What will you build? (20+ chars)')} value={purpose} maxLength={1000} onChange={(e) => setPurpose(e.target.value)} />
              <label className="block text-sm"><span className="mb-1 block text-xs text-muted">{tr('Giấy tờ sẽ nộp', 'Document')}</span>
                <select className="input" value={docType} onChange={(e) => { setDocType(e.target.value as DocType); setUploaded([]); setPreviews({}); }}>{(Object.keys(DOC_LABEL) as DocType[]).map((d) => <option key={d} value={d}>{DOC_LABEL[d]}</option>)}</select></label>
              <div className="rounded-xl border border-line p-3 text-sm">
                <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={consent} onChange={(e) => setConsent(e.target.checked)} /><span>{tr('Tôi đã đọc và đồng ý với việc xử lý dữ liệu cá nhân để xác minh.', 'I have read and agree to the data processing for verification.')} <button className="underline" onClick={() => setShowConsent(!showConsent)}>{showConsent ? tr('Ẩn nội dung', 'Hide') : tr('Xem nội dung', 'Read')}</button></span></label>
                {showConsent && <p className="mt-2 text-xs leading-5 text-muted">{CONSENT}</p>}
              </div>
              <div className="flex gap-2"><button className="btn" onClick={() => setStep(1)}>{tr('Quay lại', 'Back')}</button><button className="btn btn-primary" onClick={saveInfo} disabled={!infoOk || busy || !st.kycEnabled}>{tr('Tiếp tục: tải giấy tờ', 'Next: documents')}</button></div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="rounded-lg bg-bg p-3 text-sm leading-6 text-muted">
                <b className="text-ink">{tr('Lưu ý khi chụp:', 'Tips:')}</b> {tr('ảnh rõ nét, đủ bốn góc, không loá. Bạn có thể che số giấy tờ và địa chỉ thường trú, chỉ cần thấy rõ họ tên, ngày sinh và ảnh chân dung. Ảnh được mã hoá và xoá ngay sau khi có quyết định.', 'Sharp, all corners visible. You may cover the ID number and address; name, date of birth and photo must be readable.')}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {sides.map((s) => (
                  <div key={s} className="rounded-xl border border-line p-3">
                    <div className="mb-2 text-sm font-medium">{DOC_LABEL[docType]} · {s === 'front' ? tr('mặt trước / trang ảnh', 'front / photo page') : tr('mặt sau', 'back')}</div>
                    <div className="grid h-36 place-items-center overflow-hidden rounded-lg border border-dashed border-line bg-bg">
                      {previews[s] ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={previews[s]} alt="" className="max-h-full max-w-full" /> : uploaded.includes(s) ? <span className="flex items-center gap-1 text-sm text-emerald-600"><Check size={16} /> {tr('Đã tải lên', 'Uploaded')}</span> : <Upload className="text-muted" />}
                    </div>
                    <button className="btn mt-2 w-full" onClick={() => pick(s)} disabled={busy}>{uploaded.includes(s) ? tr('Chọn ảnh khác', 'Replace') : tr('Chụp hoặc chọn ảnh', 'Take or choose photo')}</button>
                  </div>
                ))}
              </div>
              <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
              <div className="flex gap-2"><button className="btn" onClick={() => setStep(2)}>{tr('Quay lại', 'Back')}</button><button className="btn btn-primary" onClick={() => setStep(4)} disabled={!docsOk}>{tr('Tiếp tục', 'Next')}</button></div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3 text-sm">
              <dl className="grid gap-x-4 gap-y-1.5 sm:grid-cols-[10rem_1fr]">
                <dt className="text-muted">{tr('Loại tài khoản', 'Type')}</dt><dd>{kind === 'business' ? tr('Doanh nghiệp', 'Business') : tr('Nhà sản xuất', 'Maker')}</dd>
                <dt className="text-muted">{tr('Họ tên', 'Name')}</dt><dd>{fullName}</dd>
                <dt className="text-muted">{tr('Ngày sinh', 'Birth date')}</dt><dd>{birth.split('-').reverse().join('/')} ({age} {tr('tuổi', 'y/o')})</dd>
                {kind === 'business' && <><dt className="text-muted">{tr('Doanh nghiệp', 'Company')}</dt><dd>{org} · MST {tax}</dd></>}
                <dt className="text-muted">{tr('Giấy tờ', 'Document')}</dt><dd>{DOC_LABEL[docType]} ({sides.length} {tr('ảnh', 'photos')})</dd>
                <dt className="text-muted">{tr('Mục đích', 'Purpose')}</dt><dd className="whitespace-pre-wrap">{purpose}</dd>
              </dl>
              <p className="text-xs text-muted">{tr('Sau khi gửi, bạn không sửa được hồ sơ (chỉ rút lại). Kết quả gửi qua email, thường trong vài ngày làm việc.', 'After submitting you can only withdraw. Result by email in a few working days.')}</p>
              <div className="flex gap-2"><button className="btn" onClick={() => setStep(3)}>{tr('Quay lại', 'Back')}</button><button className="btn btn-primary" onClick={submit} disabled={busy}>{tr('Gửi hồ sơ xác minh', 'Submit for verification')}</button></div>
              {app?.status === 'draft' && <button className="text-xs text-muted underline" onClick={cancel}>{tr('Huỷ bản nháp và xoá ảnh đã tải', 'Discard draft')}</button>}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
