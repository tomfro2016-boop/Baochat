'use client';

import { DEFAULT_ACCENT, isLegacyAccent } from '@/lib/client/util';
import { useUiPrefs } from '@/lib/client/appearance';
import { useRef, useState } from 'react';
import { Camera, Check, Moon, Sun, Trash2 } from 'lucide-react';
import { Avatar, ErrorNote, Field, OkNote, Page, Section, Spinner } from '@/components/ui';
import { useApp, type Mode } from '@/components/Providers';
import { api } from '@/lib/client/api';
import SettingsExtras from '@/components/SettingsExtras';
import SkinGallery from '@/components/skins/SkinGallery';
import SkinExtras from '@/components/skins/SkinExtras';

const ACCENTS = ['#C2562E', '#B8860B', '#5B7F3A', '#2F7F79', '#3B6EA5', '#6D5A9C', '#B5476B', '#57534E'];
const MODES: { id: Mode; vi: string; en: string }[] = [
  { id: 'serious', vi: 'Nghiêm túc', en: 'Serious' },
  { id: 'casual', vi: 'Bình thường', en: 'Casual' },
  { id: 'funny', vi: 'Hài hước', en: 'Funny' },
  { id: 'playful', vi: 'Cợt nhả', en: 'Playful' },
];

export default function SettingsPage() {
  const { me, tr, lang, setLang, theme, setTheme, setAccent, refresh, bumpConvs } = useApp();
  const [ui, setUi] = useUiPrefs();

  type CT = { id: string; title: string; why: string };
  type CM = { keep: { id: string; title: string }; merge: { id: string; title: string }[]; why: string };
  const [cc, setCc] = useState<{ trivial: CT[]; merges: CM[] } | null>(null);
  const [ccBusy, setCcBusy] = useState(false);
  const [ccPickDel, setCcPickDel] = useState<Record<string, boolean>>({});
  const [ccPickMerge, setCcPickMerge] = useState<Record<number, boolean>>({});
  const [ccMsg, setCcMsg] = useState('');
  const [ccErr, setCcErr] = useState('');
  const scanConvs = async () => {
    setCcBusy(true);
    setCcErr('');
    setCcMsg('');
    try {
      const r = await api<{ trivial: CT[]; merges: CM[] }>('/api/conversations/cleanup', { body: {} });
      setCc(r);
      setCcPickDel(Object.fromEntries(r.trivial.map((x) => [x.id, true])));
      setCcPickMerge(Object.fromEntries(r.merges.map((_, k) => [k, true])));
    } catch (e) {
      setCcErr(e instanceof Error ? e.message : String(e));
    } finally {
      setCcBusy(false);
    }
  };
  const applyConvs = async () => {
    if (!cc) return;
    setCcBusy(true);
    setCcErr('');
    try {
      const deleteIds = cc.trivial.filter((x) => ccPickDel[x.id]).map((x) => x.id);
      const merges = cc.merges.filter((_, k) => ccPickMerge[k]).map((m) => ({ keepId: m.keep.id, mergeIds: m.merge.map((x) => x.id) }));
      const r = await api<{ deleted: number; merged: number }>('/api/conversations/cleanup', { body: { apply: { deleteIds, merges } } });
      setCcMsg(tr(`Đã xóa ${r.deleted} và gộp ${r.merged} cuộc trò chuyện.`, `Deleted ${r.deleted} and merged ${r.merged} conversations.`));
      setCc(null);
      bumpConvs();
    } catch (e) {
      setCcErr(e instanceof Error ? e.message : String(e));
    } finally {
      setCcBusy(false);
    }
  };
  const u = me!.user;
  const fileRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(u.displayName);
  const [savingName, setSavingName] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [cur, setCur] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [pwOk, setPwOk] = useState('');

  const flash = (m: string) => {
    setOk(m);
    setTimeout(() => setOk(''), 2500);
  };

  const saveName = async () => {
    const v = name.trim();
    if (!v || v === u.displayName) return;
    setSavingName(true);
    setErr('');
    try {
      await api('/api/me', { method: 'PATCH', body: { displayName: v } });
      await refresh();
      flash(tr('Đã cập nhật tên hiển thị.', 'Display name updated.'));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setSavingName(false);
    }
  };

  const uploadAvatar = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setErr('');
    try {
      const form = new FormData();
      form.append('file', file);
      await api('/api/me/avatar', { form });
      await refresh();
      flash(tr('Đã cập nhật ảnh đại diện.', 'Avatar updated.'));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const removeAvatar = async () => {
    setErr('');
    try {
      await api('/api/me/avatar', { method: 'DELETE' });
      await refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  const changePassword = async () => {
    setPwErr('');
    setPwOk('');
    if (pw.length < 8) return setPwErr(tr('Mật khẩu mới tối thiểu 8 ký tự.', 'New password must be at least 8 characters.'));
    if (pw !== pw2) return setPwErr(tr('Mật khẩu nhập lại không khớp.', 'Passwords do not match.'));
    setPwBusy(true);
    try {
      await api('/api/me/password', { body: { current: cur || undefined, password: pw } });
      setCur('');
      setPw('');
      setPw2('');
      setPwOk(tr('Đã đổi mật khẩu.', 'Password changed.'));
      await refresh();
    } catch (e) {
      setPwErr(e instanceof Error ? e.message : String(e));
    } finally {
      setPwBusy(false);
    }
  };

  const setDefaultMode = async (m: Mode) => {
    await api('/api/me', { method: 'PATCH', body: { defaultMode: m } });
    await refresh();
  };

  return (
    <Page title={tr('Cài đặt', 'Settings')} subtitle={tr('Quản lý hồ sơ, giao diện và bảo mật tài khoản.', 'Manage your profile, appearance and account security.')}>
      {err && (
        <div className="mb-4">
          <ErrorNote>{err}</ErrorNote>
        </div>
      )}
      {ok && (
        <div className="mb-4">
          <OkNote>{ok}</OkNote>
        </div>
      )}

      <Section title={tr('Dọn dẹp cuộc trò chuyện', 'Clean up conversations')} hint={tr('Cuộc trò chuyện trống hoặc chỉ có "hi", "test" được tìm bằng quy tắc đơn giản; cuộc trùng chủ đề do AI đề xuất (tốn một ít token). Không có gì bị xóa cho đến khi bạn tick và xác nhận. Cuộc đã ghim luôn được giữ.', 'Empty or trivial chats are found by simple rules; duplicate topics are suggested by AI (uses a few tokens). Nothing is deleted until you confirm. Pinned chats are always kept.')}>
        <button className="btn btn-ghost" onClick={scanConvs} disabled={ccBusy}>{ccBusy ? tr('Đang xem xét…', 'Reviewing…') : tr('Tìm cuộc trò chuyện nên dọn', 'Find chats to clean up')}</button>
        {ccErr && <div className="mt-3"><ErrorNote>{ccErr}</ErrorNote></div>}
        {ccMsg && <p className="mt-3 text-sm text-ok">{ccMsg}</p>}
        {cc && (
          <div className="mt-4 space-y-4 text-sm">
            {cc.trivial.length === 0 && cc.merges.length === 0 && <p className="text-muted">{tr('Không có gì cần dọn.', 'Nothing to clean up.')}</p>}
            {cc.trivial.length > 0 && (
              <div>
                <p className="mb-1.5 font-medium">{tr('Đề xuất xóa', 'Suggested deletions')}</p>
                <ul className="space-y-1.5">
                  {cc.trivial.map((x) => (
                    <li key={x.id} className="flex items-start gap-2">
                      <input type="checkbox" className="mt-1" checked={!!ccPickDel[x.id]} onChange={(e) => setCcPickDel((p) => ({ ...p, [x.id]: e.target.checked }))} />
                      <span className="min-w-0 flex-1 break-words">{x.title}<span className="block text-xs text-muted">{x.why}</span></span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {cc.merges.length > 0 && (
              <div>
                <p className="mb-1.5 font-medium">{tr('Đề xuất gộp (tin nhắn được chuyển vào cuộc được giữ)', 'Suggested merges (messages move into the kept chat)')}</p>
                <ul className="space-y-2">
                  {cc.merges.map((m, k) => (
                    <li key={k} className="flex items-start gap-2">
                      <input type="checkbox" className="mt-1" checked={!!ccPickMerge[k]} onChange={(e) => setCcPickMerge((p) => ({ ...p, [k]: e.target.checked }))} />
                      <span className="min-w-0 flex-1 break-words">
                        {tr('Giữ', 'Keep')}: <b>{m.keep.title}</b>
                        <span className="block text-xs text-muted">{tr('Gộp vào', 'Merge in')}: {m.merge.map((x) => x.title).join(' · ')}</span>
                        {m.why && <span className="block text-xs text-muted">{m.why}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {(cc.trivial.length > 0 || cc.merges.length > 0) && (
              <div className="flex gap-2">
                <button className="btn btn-primary" onClick={applyConvs} disabled={ccBusy}>{tr('Thực hiện mục đã chọn', 'Apply selected')}</button>
                <button className="btn btn-ghost" onClick={() => setCc(null)}>{tr('Hủy', 'Cancel')}</button>
              </div>
            )}
          </div>
        )}
      </Section>
      <SettingsExtras />
      <Section title={tr('Hồ sơ cá nhân', 'Profile')}>
        <div className="flex flex-wrap items-center gap-5">
          <div className="relative">
            <Avatar name={u.displayName} url={u.avatarUrl} size={80} />
            {uploading && (
              <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50">
                <Spinner />
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => uploadAvatar(e.target.files?.[0])} />
            <button className="btn-ghost" onClick={() => fileRef.current?.click()} disabled={uploading}>
              <Camera size={16} /> {tr('Đổi ảnh đại diện', 'Change avatar')}
            </button>
            {u.avatarUrl && (
              <button className="btn-ghost" onClick={removeAvatar}>
                <Trash2 size={16} /> {tr('Xóa ảnh', 'Remove')}
              </button>
            )}
          </div>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label={tr('Tên hiển thị', 'Display name')}>
            <div className="flex gap-2">
              <input
                className="input"
                value={name}
                maxLength={60}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) saveName();
                }}
              />
              <button className="btn-primary shrink-0" onClick={saveName} disabled={savingName || !name.trim() || name.trim() === u.displayName}>
                {savingName ? <Spinner /> : <Check size={16} />}
              </button>
            </div>
          </Field>
          <Field label="Email">
            <input className="input opacity-70" value={u.email} readOnly />
            <p className={`mt-1 text-xs ${u.emailVerified ? 'text-ok' : 'text-muted'}`}>{u.emailVerified ? tr('Đã xác minh', 'Verified') : tr('Chưa xác minh', 'Not verified')}</p>
          </Field>
          <Field label={tr('ID người dùng', 'User ID')}>
            <input className="input opacity-70" value={u.publicId} readOnly />
          </Field>
          <Field label={tr('Đăng nhập bằng', 'Sign-in methods')}>
            <div className="flex flex-wrap gap-2 pt-1">
              {u.hasGoogle && <span className="chip">Google</span>}
              {u.hasPassword && <span className="chip">Email + {tr('mật khẩu', 'password')}</span>}
              {u.isAdmin && <span className="chip !border-primary/50 !text-accent">Admin</span>}
            </div>
          </Field>
        </div>
      </Section>

      <Section title={tr('Giao diện & ngôn ngữ', 'Appearance & language')}>
        <div className="grid gap-6 sm:grid-cols-2">
          <Field label={tr('Ngôn ngữ giao diện', 'Interface language')}>
            <div className="flex gap-2">
              {(['vi', 'en'] as const).map((l) => (
                <button key={l} onClick={() => setLang(l)} className={`flex-1 rounded-md border px-3 py-2 text-sm transition-colors ${lang === l ? 'border-primary bg-surface2' : 'border-line text-muted hover:bg-surface2'}`}>
                  {l === 'vi' ? 'Tiếng Việt' : 'English'}
                </button>
              ))}
            </div>
          </Field>
          <Field label={tr('Chế độ màu', 'Theme')}>
            <div className="flex gap-2">
              {(['dark', 'light'] as const).map((t) => (
                <button key={t} onClick={() => setTheme(t)} className={`flex flex-1 items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors ${theme === t ? 'border-primary bg-surface2' : 'border-line text-muted hover:bg-surface2'}`}>
                  {t === 'dark' ? <Moon size={15} /> : <Sun size={15} />} {t === 'dark' ? 'Dark' : 'Light'}
                </button>
              ))}
            </div>
          </Field>
          <Field label={tr('Màu nhấn', 'Accent color')}>
            <div className="flex flex-wrap items-center gap-2">
              {ACCENTS.map((c) => (
                <button key={c} onClick={() => setAccent(c)} aria-label={c} className={`h-8 w-8 rounded-lg border-2 transition-colors ${(isLegacyAccent(u.accent) ? DEFAULT_ACCENT : u.accent).toLowerCase() === c.toLowerCase() ? 'border-ink' : 'border-transparent'}`} style={{ background: c }} />
              ))}
              <label className="relative flex h-8 w-8 cursor-pointer items-center justify-center overflow-hidden rounded-md border border-dashed border-line text-muted hover:border-primary" title={tr('Tùy chọn màu', 'Custom color')}>
                <span className="font-mono text-xs">#</span>
                <input type="color" value={u.accent} onChange={(e) => setAccent(e.target.value.toUpperCase())} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
              </label>
            </div>
          </Field>
          <Field label={tr('Bố cục', 'Layout')} hint={tr('Lưu riêng cho thiết bị này.', 'Saved on this device only.')}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <span className="mono-label mb-1 block">{tr('Độ rộng khung chat', 'Chat width')}</span>
                <div className="seg">
                  {([['narrow', tr('Hẹp', 'Narrow')], ['normal', tr('Vừa', 'Normal')], ['wide', tr('Rộng', 'Wide')]] as const).map(([k, l]) => (
                    <button key={k} aria-pressed={ui.width === k} onClick={() => setUi({ width: k })}>{l}</button>
                  ))}
                </div>
              </div>
              <div>
                <span className="mono-label mb-1 block">{tr('Cỡ chữ', 'Text size')}</span>
                <div className="seg">
                  {([['s', 'A-'], ['m', 'A'], ['l', 'A+']] as const).map(([k, l]) => (
                    <button key={k} aria-pressed={ui.size === k} onClick={() => setUi({ size: k })}>{l}</button>
                  ))}
                </div>
              </div>
              <div>
                <span className="mono-label mb-1 block">{tr('Mật độ danh sách', 'List density')}</span>
                <div className="seg">
                  {([['cozy', tr('Thoáng', 'Cozy')], ['compact', tr('Gọn', 'Compact')]] as const).map(([k, l]) => (
                    <button key={k} aria-pressed={ui.density === k} onClick={() => setUi({ density: k })}>{l}</button>
                  ))}
                </div>
              </div>
              <div>
                <span className="mono-label mb-1 block">{tr('Hiệu ứng chuyển động', 'Motion')}</span>
                <div className="seg">
                  {([['on', tr('Bật', 'On')], ['off', tr('Giảm', 'Reduced')]] as const).map(([k, l]) => (
                    <button key={k} aria-pressed={ui.motion === k} onClick={() => setUi({ motion: k })}>{l}</button>
                  ))}
                </div>
              </div>
            </div>
          </Field>
          <Field label={tr('Chế độ trò chuyện mặc định', 'Default chat mode')}>
            <select className="input" value={u.defaultMode} onChange={(e) => setDefaultMode(e.target.value as Mode)}>
              {MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {tr(m.vi, m.en)}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </Section>

      <SkinGallery />
      <SkinExtras />

      <Section title={u.hasPassword ? tr('Đổi mật khẩu', 'Change password') : tr('Đặt mật khẩu', 'Set a password')} hint={u.hasPassword ? undefined : tr('Tài khoản của bạn đăng nhập bằng Google. Đặt mật khẩu để có thể đăng nhập thêm bằng email.', 'Your account uses Google sign-in. Set a password to also sign in with email.')}>
        <div className="grid max-w-md gap-4">
          {u.hasPassword && (
            <Field label={tr('Mật khẩu hiện tại', 'Current password')}>
              <input type="password" className="input" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} />
            </Field>
          )}
          <Field label={tr('Mật khẩu mới', 'New password')} hint={tr('Tối thiểu 8 ký tự.', 'At least 8 characters.')}>
            <input type="password" className="input" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          </Field>
          <Field label={tr('Nhập lại mật khẩu mới', 'Confirm new password')}>
            <input type="password" className="input" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
          </Field>
          {pwErr && <ErrorNote>{pwErr}</ErrorNote>}
          {pwOk && <OkNote>{pwOk}</OkNote>}
          <div>
            <button className="btn-primary" onClick={changePassword} disabled={pwBusy || !pw}>
              {pwBusy && <Spinner />} {tr('Cập nhật mật khẩu', 'Update password')}
            </button>
          </div>
        </div>
      </Section>
    </Page>
  );
}
