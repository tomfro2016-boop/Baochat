'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useApp } from '@/components/Providers';
import { api } from '@/lib/client/api';
import { ErrorNote, Spinner } from '@/components/ui';

type Prev = { title: string; topic: string; owner: string };

// Trang lời mời vào phòng AI. Chưa đăng nhập thì cho chọn Khách hoặc Google.
export default function JoinRoom() {
  const { token } = useParams<{ token: string }>();
  const { me, loading, tr } = useApp();
  const router = useRouter();
  const [prev, setPrev] = useState<Prev | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!me) return;
    api<Prev>(`/api/rooms/join/${token}`).then(setPrev).catch((e) => setErr(String(e?.message || e)));
  }, [me, token]);

  const guest = async () => {
    setBusy(true);
    try {
      await api('/api/auth/guest', { body: {} });
      window.location.reload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };
  const join = async () => {
    setBusy(true);
    try {
      const r = await api<{ id: string }>(`/api/rooms/join/${token}`, { body: {} });
      router.replace(`/rooms/${r.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 px-5 py-10 text-center">
      <p className="mono-label">lời mời vào phòng AI</p>
      {loading ? <Spinner /> : !me ? (
        <>
          <h1 className="text-xl font-semibold">{tr('Bạn được mời vào một phòng chat AI', 'You are invited to an AI chat room')}</h1>
          <ErrorNote>{err}</ErrorNote>
          <button className="btn btn-primary" disabled={busy} onClick={guest}>{busy && <Spinner />} {tr('Tiếp tục với tư cách Khách', 'Continue as Guest')}</button>
          <a className="btn btn-ghost" href="/api/auth/google">{tr('Đăng nhập bằng Google', 'Sign in with Google')}</a>
        </>
      ) : (
        <>
          <h1 className="text-xl font-semibold">{prev?.title ?? '…'}</h1>
          {prev && <p className="text-sm text-muted">{prev.topic}<br />{tr('Chủ phòng', 'Owner')}: {prev.owner}</p>}
          <ErrorNote>{err}</ErrorNote>
          <button className="btn btn-primary" disabled={busy || !prev} onClick={join}>{busy && <Spinner />} {tr('Vào phòng', 'Join room')}</button>
        </>
      )}
    </main>
  );
}
