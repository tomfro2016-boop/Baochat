'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Copy, Eraser, LogOut, Play, Send, Square, Trash2, UserX } from 'lucide-react';
import { useApp } from '@/components/Providers';
import { api } from '@/lib/client/api';
import { Spinner } from '@/components/ui';

type Msg = { seq: number; kind: 'user' | 'agent' | 'system'; user_id: string | null; agent_id: string | null; author: string; content: string };
type Agent = { id: string; name: string; persona: string };
type Detail = { room: { id: string; title: string; topic: string; ownerName: string }; role: 'owner' | 'member'; me: string; shareToken: string | null; agents: Agent[]; members: { id: string; name: string; banned?: boolean }[] };

const COLORS = ['#F0A528', '#6FAE8B', '#7BA7D9', '#D98BB0', '#B59AE0'];

export default function RoomPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { tr, refresh } = useApp();
  const [d, setD] = useState<Detail | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [rounds, setRounds] = useState(6);
  const [err, setErr] = useState('');
  const [auto, setAuto] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [live, setLive] = useState<{ author: string; text: string } | null>(null);
  const [edit, setEdit] = useState(false);
  const [eTitle, setETitle] = useState('');
  const [eTopic, setETopic] = useState('');
  const [eAgents, setEAgents] = useState<{ name: string; persona: string }[]>([]);
  const last = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);
  const stop = useRef(false);

  const loadDetail = useCallback(() => {
    api<Detail>(`/api/rooms/${id}`).then(setD).catch((e) => {
      if (e?.status === 404) router.replace('/rooms');
      else setErr(String(e?.message || e));
    });
  }, [id, router]);
  useEffect(loadDetail, [loadDetail]);

  const poll = useCallback(async () => {
    try {
      const r = await api<{ messages: Msg[]; busy: boolean }>(`/api/rooms/${id}/messages?after=${last.current}`);
      setThinking(r.busy);
      if (r.messages.length) {
        last.current = r.messages[r.messages.length - 1].seq;
        setMsgs((m) => {
          const seen = new Set(m.map((x) => x.seq));
          return [...m, ...r.messages.filter((x) => !seen.has(x.seq))];
        });
      }
    } catch (e: any) {
      if (e?.status === 404) router.replace('/rooms');
    }
  }, [id, router]);
  useEffect(() => {
    poll();
    const iv = setInterval(() => {
      if (!document.hidden) poll();
    }, 1500);
    return () => clearInterval(iv);
  }, [poll]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [msgs.length, live?.text]);

  const colorOf = (m: Msg) => {
    const i = d?.agents.findIndex((a) => a.id === m.agent_id) ?? -1;
    return COLORS[(i < 0 ? 0 : i) % COLORS.length];
  };

  const send = async () => {
    const c = text.trim();
    if (!c) return;
    setText('');
    try {
      await api(`/api/rooms/${id}/messages`, { body: { content: c } });
      poll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };
  const turn = async (): Promise<boolean> => {
    try {
      const res = await fetch(`/api/rooms/${id}/turn`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || `Lỗi ${res.status}`);
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      setLive({ author: '', text: '' });
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const cut = buf.search(/[\u0001\u0002]/);
        setLive({ author: '', text: cut >= 0 ? buf.slice(0, cut) : buf });
      }
      setLive(null);
      const cut = buf.search(/[\u0001\u0002]/);
      if (cut >= 0 && buf[cut] === '\u0002') throw new Error(buf.slice(cut + 1));
      if (cut >= 0) {
        const m = JSON.parse(buf.slice(cut + 1)).message as Msg;
        last.current = Math.max(last.current, m.seq);
        setMsgs((l) => (l.some((x) => x.seq === m.seq) ? l : [...l, m]));
      }
      refresh();
      return true;
    } catch (e) {
      setLive(null);
      setErr(e instanceof Error ? e.message : String(e));
      return false;
    }
  };
  const run = async (n: number) => {
    stop.current = false;
    setAuto(true);
    setErr('');
    for (let i = 0; i < n && !stop.current; i++) {
      if (!(await turn())) break;
      await new Promise((r) => setTimeout(r, 1500));
    }
    setAuto(false);
  };

  const exportTxt = () => {
    const t = `${d?.room.title ?? ''}\n${d?.room.topic ?? ''}\n\n` + msgs.map((m) => `[${m.author}${m.kind === 'agent' ? ' (AI)' : ''}] ${m.content}`).join('\n\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([t], { type: 'text/plain;charset=utf-8' }));
    a.download = 'phong-ai.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const owner = d?.role === 'owner';
  const link = d?.shareToken ? `${typeof window !== 'undefined' ? window.location.origin : ''}/r/${d.shareToken}` : '';
  const share = async (enable: boolean) => {
    await api(`/api/rooms/${id}/share`, { body: { enable } });
    loadDetail();
  };
  const startEdit = () => {
    if (!d) return;
    setETitle(d.room.title);
    setETopic(d.room.topic);
    setEAgents(d.agents.map((a) => ({ name: a.name, persona: a.persona })));
    setEdit(true);
  };
  const saveEdit = async () => {
    try {
      await api(`/api/rooms/${id}`, { method: 'PATCH', body: { title: eTitle, topic: eTopic, agents: eAgents.filter((a) => a.name.trim()) } });
      setEdit(false);
      loadDetail();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  if (!d) return <div className="p-8"><Spinner /></div>;
  return (
    <div className="flex h-full min-h-0 flex-col lg:flex-row">
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="border-b border-line px-4 py-3">
          <h1 className="truncate font-medium">{d.room.title}</h1>
          <p className="truncate text-xs text-muted">{d.room.topic}</p>
        </div>
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-4">
          {msgs.length === 0 && <p className="text-sm text-muted">{tr('Chưa có tin nhắn. Bấm "Cho AI nói tiếp" hoặc "Bắt đầu cãi" để mở màn.', 'No messages yet. Press "Next AI turn" or "Start the debate".')}</p>}
          {msgs.map((m) =>
            m.kind === 'system' ? (
              <p key={m.seq} className="whitespace-pre-wrap rounded-md bg-surface2 px-3 py-2 text-center text-xs text-muted">{m.content}</p>
            ) : (
              <div key={m.seq} className={`flex ${m.kind === 'user' && m.user_id === d.me ? 'justify-end' : ''}`}>
                <div className="max-w-[85%] rounded-lg border border-line bg-surface px-3 py-2 text-sm" style={m.kind === 'agent' ? { borderLeft: `3px solid ${colorOf(m)}` } : undefined}>
                  <p className="mb-0.5 text-xs font-medium" style={m.kind === 'agent' ? { color: colorOf(m) } : undefined}>{m.author}{m.kind === 'agent' ? ' · AI' : ''}</p>
                  <p className="whitespace-pre-wrap break-words">{m.content}</p>
                </div>
              </div>
            ),
          )}
          {live && live.text && <div className="max-w-[85%] rounded-lg border border-line bg-surface px-3 py-2 text-sm opacity-90"><p className="whitespace-pre-wrap break-words">{live.text}</p></div>}
          {(thinking || auto) && !live?.text && <p className="flex items-center gap-2 text-xs text-muted"><Spinner /> {tr('AI đang soạn câu trả lời…', 'An AI is typing…')}</p>}
          <div ref={endRef} />
        </div>
        {err && <p className="px-4 pb-1 text-sm text-danger">{err}</p>}
        <div className="space-y-2 border-t border-line p-3">
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-ghost !text-xs" disabled={auto || thinking} onClick={() => turn()}>{tr('Cho AI nói tiếp', 'Next AI turn')}</button>
            {auto ? (
              <button className="btn btn-ghost !text-xs" onClick={() => (stop.current = true)}><Square size={13} /> {tr('Dừng', 'Stop')}</button>
            ) : (
              <button className="btn btn-primary !text-xs" disabled={thinking} onClick={() => run(rounds)}><Play size={13} /> {tr(`Bắt đầu cãi (${rounds} lượt)`, `Start debate (${rounds} turns)`)}</button>
            )}
            {!auto && (
              <select className="input !w-auto !py-1 !text-xs" value={rounds} onChange={(e) => setRounds(Number(e.target.value))} aria-label={tr('Số lượt', 'Turns')}>
                {[3, 6, 10, 15, 20].map((n) => <option key={n} value={n}>{n} {tr('lượt', 'turns')}</option>)}
              </select>
            )}
            <button className="btn btn-ghost !text-xs" disabled={auto || thinking} onClick={() => api(`/api/rooms/${id}/summary`, { body: {} }).then(() => { poll(); refresh(); }).catch((e) => setErr(String(e?.message || e)))}>{tr('Trọng tài tóm tắt', 'Referee summary')}</button>
            <button className="btn btn-ghost !text-xs" disabled={msgs.length === 0} onClick={exportTxt}>{tr('Tải cuộc trò chuyện', 'Download chat')}</button>
            <span className="self-center text-[11px] text-muted">{tr('Token tính cho người bấm.', 'Tokens are charged to whoever presses.')}</span>
          </div>
          <div className="flex gap-2">
            <input className="input flex-1" maxLength={600} placeholder={tr('Nhắn vào phòng, chen vào cuộc cãi…', 'Message the room, jump into the debate…')} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} />
            <button className="btn btn-primary" onClick={send} disabled={!text.trim()} aria-label={tr('Gửi', 'Send')}><Send size={15} /></button>
          </div>
        </div>
      </div>

      <aside className="max-h-[45vh] shrink-0 space-y-4 overflow-y-auto border-t border-line p-4 text-sm lg:max-h-none lg:w-72 lg:border-l lg:border-t-0">
        <div>
          <p className="mono-label mb-1.5">AI trong phòng</p>
          <ul className="space-y-1">
            {d.agents.map((a, i) => (
              <li key={a.id}><span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />{a.name}{owner && a.persona ? <span className="block pl-3.5 text-xs text-muted">{a.persona}</span> : null}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mono-label mb-1.5">Người trong phòng</p>
          <ul className="space-y-1">
            <li>{d.room.ownerName} <span className="text-xs text-muted">· chủ phòng</span></li>
            {d.members.map((m) => (
              <li key={m.id} className="flex items-center gap-2">
                <span className={`min-w-0 flex-1 truncate ${m.banned ? 'text-muted line-through' : ''}`}>{m.name}</span>
                {owner && !m.banned && <button className="text-muted hover:text-danger" title={tr('Đuổi khỏi phòng', 'Kick')} onClick={() => confirm(tr(`Đuổi ${m.name} khỏi phòng?`, `Kick ${m.name}?`)) && api(`/api/rooms/${id}/members/${m.id}`, { method: 'DELETE' }).then(loadDetail)}><UserX size={14} /></button>}
              </li>
            ))}
          </ul>
        </div>
        {owner ? (
          <div className="space-y-2">
            <p className="mono-label">Quản lý phòng (chủ phòng)</p>
            {d.shareToken ? (
              <div className="space-y-1.5">
                <input className="input w-full !text-xs" readOnly value={link} onFocus={(e) => e.target.select()} />
                <div className="flex flex-wrap gap-1.5">
                  <button className="btn btn-ghost !text-xs" onClick={() => navigator.clipboard?.writeText(link)}><Copy size={13} /> {tr('Chép link', 'Copy link')}</button>
                  <button className="btn btn-ghost !text-xs" onClick={() => share(true)}>{tr('Đổi link mới', 'New link')}</button>
                  <button className="btn btn-ghost !text-xs" onClick={() => share(false)}>{tr('Thu hồi link', 'Revoke')}</button>
                </div>
              </div>
            ) : (
              <button className="btn btn-primary !text-xs" onClick={() => share(true)}>{tr('Tạo link mời', 'Create invite link')}</button>
            )}
            <button className="btn btn-ghost !text-xs w-full justify-start" onClick={startEdit}>{tr('Sửa chủ đề và AI', 'Edit topic and AIs')}</button>
            <button className="btn btn-ghost !text-xs w-full justify-start" onClick={() => confirm(tr('Xóa toàn bộ tin nhắn trong phòng?', 'Clear all messages?')) && api(`/api/rooms/${id}/messages`, { method: 'DELETE' }).then(() => { last.current = 0; setMsgs([]); })}><Eraser size={13} /> {tr('Xóa tin nhắn', 'Clear messages')}</button>
            <button className="btn btn-ghost !text-xs w-full justify-start text-danger" onClick={() => confirm(tr('Xóa hẳn phòng này?', 'Delete this room?')) && api(`/api/rooms/${id}`, { method: 'DELETE' }).then(() => router.replace('/rooms'))}><Trash2 size={13} /> {tr('Xóa phòng', 'Delete room')}</button>
          </div>
        ) : (
          <button className="btn btn-ghost !text-xs" onClick={() => confirm(tr('Rời phòng này?', 'Leave this room?')) && api(`/api/rooms/${id}`, { method: 'DELETE' }).then(() => router.replace('/rooms'))}><LogOut size={13} /> {tr('Rời phòng', 'Leave')}</button>
        )}
      </aside>

      {edit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setEdit(false)}>
          <div className="max-h-[90vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-xl border border-line bg-surface p-4" onClick={(e) => e.stopPropagation()}>
            <input className="input w-full" maxLength={80} value={eTitle} onChange={(e) => setETitle(e.target.value)} />
            <textarea className="input h-20 w-full" maxLength={400} value={eTopic} onChange={(e) => setETopic(e.target.value)} />
            {eAgents.map((a, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-[130px_1fr_auto]">
                <input className="input" maxLength={30} value={a.name} onChange={(e) => setEAgents((l) => l.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                <input className="input" maxLength={400} value={a.persona} onChange={(e) => setEAgents((l) => l.map((x, j) => (j === i ? { ...x, persona: e.target.value } : x)))} />
                <button className="icon-btn" disabled={eAgents.length <= 2} onClick={() => setEAgents((l) => l.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
              </div>
            ))}
            <div className="flex gap-2">
              <button className="btn btn-ghost" disabled={eAgents.length >= 5} onClick={() => setEAgents((l) => [...l, { name: '', persona: '' }])}>+ AI</button>
              <button className="btn btn-primary ml-auto" onClick={saveEdit}>{tr('Lưu', 'Save')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
