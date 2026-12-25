'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, Eye, ShieldAlert, X } from 'lucide-react';
import { useApp } from '@/components/Providers';
import VerifiedBadge from '@/components/VerifiedBadge';
import { api } from '@/lib/client/api';
import { DOC_LABEL, type DocType } from '@/lib/kycShared';

type Row = { id: string; kind: 'maker' | 'business'; status: string; full_name: string; birth_date: string; age: number; doc_type: DocType; submitted_at: string | null; decided_at: string | null; reject_reason: string | null; display_name: string; email: string; seq: number; badge: string | null; docs: number };
type Detail = Omit<Row, 'docs'> & { org_name: string | null; tax_code: string | null; website: string | null; purpose: string; consent_at: string; consent_ver: string; docs: string[]; log: { action: string; created_at: string; admin: string | null }[] };

const QUICK = ['Ảnh mờ hoặc không đọc được thông tin', 'Họ tên không khớp với giấy tờ', 'Ngày sinh không khớp hoặc chưa đủ 18 tuổi', 'Giấy tờ hết hạn hoặc không hợp lệ', 'Thông tin doanh nghiệp chưa đủ để xác minh', 'Mục đích sử dụng chưa rõ ràng'];
const code = (n: number) => 'BC-' + String(n).padStart(6, '0');
const fmt = (s: string | null) => (s ? new Date(s).toLocaleString('vi-VN', { hour12: false }) : '—');

export default function AdminVerification() {
  const { tr } = useApp();
  const [tab, setTab] = useState<'pending' | 'decided'>('pending');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [sel, setSel] = useState<Detail | null>(null);
  const [img, setImg] = useState<{ url: string; side: string } | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [confirm, setConfirm] = useState<'' | 'approve' | 'reject' | 'revoke'>('');

  const load = useCallback(async () => { try { setErr(''); setRows((await api<{ items: Row[] }>(`/api/admin/dev?status=${tab}`)).items); } catch (e: any) { setRows([]); setErr(e?.message || 'Không tải được (cần quyền quản trị).'); } }, [tab]);
  useEffect(() => { load(); setSel(null); }, [load]);
  const refresh = async (id: string) => { try { setSel(await api<Detail>(`/api/admin/dev/${id}`)); } catch (e: any) { setErr(e?.message || ''); } };
  const open = async (id: string) => { setErr(''); setMsg(''); setReason(''); setConfirm(''); closeImg(); await refresh(id); };
  const closeImg = () => setImg((i) => { if (i) URL.revokeObjectURL(i.url); return null; });
  const view = async (side: string) => {
    if (!sel) return;
    setErr('');
    try {
      const r = await fetch(`/api/admin/dev/${sel.id}/doc/${side}`, { credentials: 'same-origin', cache: 'no-store' });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Không xem được ảnh');
      closeImg(); setImg({ url: URL.createObjectURL(await r.blob()), side });
      refresh(sel.id); // làm mới nhật ký truy cập, giữ nguyên ảnh đang xem
    } catch (e: any) { setErr(e?.message || ''); }
  };
  const decide = async (action: 'approve' | 'reject' | 'revoke') => {
    if (!sel) return;
    setBusy(true); setErr('');
    try { await api(`/api/admin/dev/${sel.id}/decide`, { body: { action, reason: reason.trim() || undefined } }); closeImg(); setSel(null); setConfirm(''); setMsg(action === 'approve' ? tr('Đã duyệt, ảnh giấy tờ đã xoá và email đã gửi.', 'Approved.') : action === 'reject' ? tr('Đã từ chối, ảnh giấy tờ đã xoá và email đã gửi.', 'Rejected.') : tr('Đã thu hồi huy hiệu và khoá API.', 'Revoked.')); load(); }
    catch (e: any) { setErr(e?.message || ''); } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
      <header>
        <h1 className="font-serif text-3xl font-semibold">{tr('Duyệt hồ sơ nhà phát triển', 'Developer verification')}</h1>
        <p className="mt-1 text-sm text-muted">{tr('Mỗi lượt xem ảnh giấy tờ đều được ghi nhật ký. Ảnh tự xoá khi bạn duyệt hoặc từ chối. Chỉ xem khi cần để đối chiếu họ tên, ngày sinh (đủ 18 tuổi) và ảnh chân dung.', 'Every document view is logged; photos are deleted on decision.')}</p>
      </header>
      {err && <p className="rounded-lg border border-line px-3 py-2 text-sm text-red-600">{err}</p>}
      {msg && <p className="rounded-lg border border-line px-3 py-2 text-sm">{msg}</p>}
      <div className="flex gap-2">{(['pending', 'decided'] as const).map((k) => <button key={k} className={`btn ${tab === k ? 'btn-primary' : ''}`} onClick={() => setTab(k)}>{k === 'pending' ? tr('Chờ duyệt', 'Pending') : tr('Đã xử lý', 'Decided')}</button>)}</div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <ul className="space-y-2">
          {rows && !rows.length && <li className="text-sm text-muted">{tab === 'pending' ? tr('Không có hồ sơ nào đang chờ.', 'Nothing pending.') : tr('Chưa có hồ sơ nào được xử lý.', 'None yet.')}</li>}
          {rows?.map((r) => (
            <li key={r.id}>
              <button onClick={() => open(r.id)} className={`w-full rounded-xl border p-3 text-left transition-colors hover:border-primary ${sel?.id === r.id ? 'border-primary' : 'border-line'}`}>
                <div className="flex flex-wrap items-center gap-2"><span className="font-medium">{r.full_name}</span><VerifiedBadge kind={r.kind} label size={14} />{r.age < 18 && <span className="chip text-red-600">{tr('chưa đủ 18', 'under 18')}</span>}{r.status === 'approved' && <span className="chip text-emerald-600">{tr('đã duyệt', 'approved')}</span>}{r.status === 'rejected' && <span className="chip text-red-600">{tr('từ chối', 'rejected')}</span>}</div>
                <div className="mt-1 text-xs text-muted">{r.display_name} · {r.email} · {code(r.seq)}</div>
                <div className="mt-0.5 text-xs text-muted">{tr('Nộp', 'Submitted')} {fmt(r.submitted_at)}{r.decided_at && ` · ${tr('xử lý', 'decided')} ${fmt(r.decided_at)}`}</div>
              </button>
            </li>
          ))}
        </ul>

        {sel && (
          <section className="space-y-4 rounded-2xl border border-line p-4">
            <div className="flex flex-wrap items-center gap-2"><h2 className="font-medium">{sel.full_name}</h2><VerifiedBadge kind={sel.kind} label size={15} /><span className="ml-auto text-xs text-muted">{code(sel.seq)}</span></div>
            <dl className="grid gap-x-3 gap-y-1 text-sm sm:grid-cols-[9rem_1fr]">
              <dt className="text-muted">{tr('Tài khoản', 'Account')}</dt><dd>{sel.display_name} · {sel.email}</dd>
              <dt className="text-muted">{tr('Ngày sinh khai', 'Declared DOB')}</dt><dd>{sel.birth_date.split('-').reverse().join('/')} · <b className={sel.age < 18 ? 'text-red-600' : ''}>{sel.age} {tr('tuổi', 'y/o')}</b></dd>
              <dt className="text-muted">{tr('Giấy tờ', 'Document')}</dt><dd>{DOC_LABEL[sel.doc_type]}</dd>
              {sel.org_name && <><dt className="text-muted">{tr('Doanh nghiệp', 'Company')}</dt><dd>{sel.org_name} · MST {sel.tax_code}</dd></>}
              {sel.website && <><dt className="text-muted">Website</dt><dd className="break-all">{sel.website}</dd></>}
              <dt className="text-muted">{tr('Mục đích', 'Purpose')}</dt><dd className="whitespace-pre-wrap">{sel.purpose}</dd>
              <dt className="text-muted">{tr('Đồng ý xử lý dữ liệu', 'Consent')}</dt><dd>{fmt(sel.consent_at)} ({sel.consent_ver})</dd>
              {sel.reject_reason && <><dt className="text-muted">{tr('Lý do', 'Reason')}</dt><dd>{sel.reject_reason}</dd></>}
            </dl>

            {sel.status === 'pending' && (
              <>
                <div className="rounded-lg bg-bg p-3 text-xs leading-5 text-muted"><ShieldAlert size={14} className="mr-1 inline" />{tr('Đối chiếu: họ tên và ngày sinh trên giấy tờ khớp với hồ sơ; giấy tờ còn hạn, ảnh rõ, không có dấu hiệu chỉnh sửa; ảnh chân dung phù hợp. Chỉ mở ảnh khi cần.', 'Match name and DOB; check validity and signs of tampering.')}</div>
                <div className="flex flex-wrap gap-2">{[...sel.docs].sort().reverse().map((s) => <button key={s} className="btn" onClick={() => view(s)}><Eye size={14} /> {s === 'front' ? tr('Xem mặt trước', 'View front') : tr('Xem mặt sau', 'View back')}</button>)}</div>
                {img && (
                  <div className="space-y-2 rounded-xl border border-line p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.url} alt="giấy tờ" className="mx-auto max-h-[55vh] rounded" />
                    <button className="btn" onClick={closeImg}>{tr('Ẩn ảnh', 'Hide')}</button>
                  </div>
                )}
                <div className="space-y-2 border-t border-line pt-3">
                  <textarea className="input min-h-[70px]" placeholder={tr('Lý do (bắt buộc khi từ chối, sẽ gửi cho người nộp)', 'Reason (required to reject; sent to the applicant)')} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
                  <div className="flex flex-wrap gap-1.5">{QUICK.map((q) => <button key={q} className="chip" onClick={() => setReason(q)}>{q}</button>)}</div>
                  {confirm ? (
                    <div className="flex flex-wrap items-center gap-2 text-sm"><span>{confirm === 'approve' ? tr('Duyệt hồ sơ này và cấp huy hiệu?', 'Approve and grant the badge?') : tr('Từ chối hồ sơ này?', 'Reject this application?')}</span><button className={`btn ${confirm === 'approve' ? 'btn-primary' : 'btn-danger'}`} disabled={busy} onClick={() => decide(confirm as 'approve' | 'reject')}>{tr('Xác nhận', 'Confirm')}</button><button className="btn" onClick={() => setConfirm('')}>{tr('Huỷ', 'Cancel')}</button></div>
                  ) : (
                    <div className="flex gap-2"><button className="btn btn-primary" onClick={() => setConfirm('approve')}><Check size={14} /> {tr('Duyệt', 'Approve')}</button><button className="btn" onClick={() => reason.trim().length >= 5 ? setConfirm('reject') : setErr(tr('Hãy nhập lý do (ít nhất 5 ký tự) trước khi từ chối.', 'Enter a reason first.'))}><X size={14} /> {tr('Từ chối', 'Reject')}</button></div>
                  )}
                </div>
              </>
            )}

            {sel.status === 'approved' && (
              <div className="space-y-2 border-t border-line pt-3">
                <p className="text-sm text-muted">{tr('Thu hồi huy hiệu sẽ vô hiệu mọi khoá API của người này và gửi email kèm lý do.', 'Revoking removes the badge and all API keys.')}</p>
                <textarea className="input min-h-[60px]" placeholder={tr('Lý do thu hồi', 'Reason')} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
                {confirm === 'revoke' ? <div className="flex gap-2"><button className="btn btn-danger" disabled={busy} onClick={() => decide('revoke')}>{tr('Xác nhận thu hồi', 'Confirm')}</button><button className="btn" onClick={() => setConfirm('')}>{tr('Huỷ', 'Cancel')}</button></div> : <button className="btn" onClick={() => reason.trim().length >= 5 ? setConfirm('revoke') : setErr(tr('Hãy nhập lý do thu hồi.', 'Enter a reason.'))}>{tr('Thu hồi huy hiệu', 'Revoke badge')}</button>}
              </div>
            )}

            {sel.log.length > 0 && <details className="text-xs text-muted"><summary className="cursor-pointer">{tr('Nhật ký truy cập hồ sơ', 'Access log')} ({sel.log.length})</summary><ul className="mt-1 space-y-0.5">{sel.log.map((l, i) => <li key={i}>{fmt(l.created_at)} · {l.admin || '—'} · {l.action}</li>)}</ul></details>}
          </section>
        )}
      </div>
    </div>
  );
}
