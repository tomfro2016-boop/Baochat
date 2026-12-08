'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { ErrorNote, OkNote, Page, Spinner } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { api } from '@/lib/client/api';

export default function AuthorProfilePage() {
  const { tr } = useApp();
  const [ready, setReady] = useState(false);
  const [id, setId] = useState<string | null>(null);
  const [pen, setPen] = useState('');
  const [bio, setBio] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  useEffect(() => {
    api<{ profile: { id: string; pen_name: string; bio: string } | null; displayName: string }>('/api/bots/profile')
      .then((d) => { setId(d.profile?.id ?? null); setPen(d.profile?.pen_name || d.displayName.slice(0, 30)); setBio(d.profile?.bio ?? ''); })
      .catch((e) => setErr(e instanceof Error ? e.message : String(e)))
      .finally(() => setReady(true));
  }, []);

  const save = async () => {
    setBusy(true); setErr(''); setOk('');
    try {
      const d = await api<{ id: string }>('/api/bots/profile', { method: 'PUT', body: { pen_name: pen.trim(), bio: bio.trim() } });
      setId(d.id);
      setOk(tr('Đã lưu hồ sơ tác giả.', 'Author profile saved.'));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page title={tr('Hồ sơ tác giả', 'Author profile')} subtitle={tr('Bút danh và giới thiệu hiển thị cho mọi người trên các chatbot công khai của bạn.', 'Your pen name and bio shown on your public chatbots.')} actions={<Link href="/bots" className="btn btn-ghost"><ArrowLeft size={15} /> {tr('Thư viện chatbot', 'Bots')}</Link>}>
      {!ready ? <div className="flex justify-center py-16 text-muted"><Spinner /></div> : (
        <div className="card max-w-xl space-y-4 p-5">
          <div>
            <label className="label">{tr('Bút danh', 'Pen name')}</label>
            <input className="input" maxLength={30} value={pen} onChange={(e) => setPen(e.target.value)} />
            <p className="mt-1 text-[11px] text-muted">{tr('Bạn có thể dùng bút danh thay cho tên thật. Mọi người tìm bạn bằng tên này.', 'Use a pen name instead of your real name. People search for you by it.')}</p>
          </div>
          <div>
            <label className="label">{tr('Giới thiệu bản thân', 'Bio')}</label>
            <textarea className="input min-h-[7rem]" maxLength={300} value={bio} onChange={(e) => setBio(e.target.value)} />
            <p className="mt-1 text-[11px] text-muted">{bio.length}/300</p>
          </div>
          {err && <ErrorNote>{err}</ErrorNote>}
          {ok && <OkNote>{ok}</OkNote>}
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-primary" onClick={() => void save()} disabled={busy || !pen.trim()}>{busy ? <Spinner /> : tr('Lưu hồ sơ', 'Save profile')}</button>
            {id && <Link href={`/bots/author/${id}`} className="btn btn-ghost">{tr('Xem trang tác giả', 'View author page')}</Link>}
          </div>
        </div>
      )}
    </Page>
  );
}
