'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, FolderKanban, MessageSquare, Pencil, Plus, Trash2, X } from 'lucide-react';
import { ErrorNote, Page, Spinner } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { api } from '@/lib/client/api';
import { timeAgo } from '@/lib/client/util';

type P = { name: string; instructions: string; count: number; updated_at: string | null };
type C = { id: string; title: string; updated_at: string; folder?: string | null };

export default function ProjectsPage() {
  const { tr, lang } = useApp();
  const [list, setList] = useState<P[] | null>(null);
  const [convs, setConvs] = useState<C[]>([]);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [edit, setEdit] = useState<{ orig: string | null; name: string; instructions: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [p, c] = await Promise.all([
        api<{ projects: P[] }>('/api/projects'),
        api<{ conversations: C[] }>('/api/conversations'),
      ]);
      setList(p.projects);
      setConvs(c.conversations);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    if (!edit) return;
    const name = edit.name.trim();
    if (!name) { setErr(tr('Tên dự án không được để trống.', 'Project name is required.')); return; }
    setBusy(true);
    setErr('');
    try {
      if (edit.orig === null) await api('/api/projects', { method: 'POST', body: { name, instructions: edit.instructions } });
      else await api('/api/projects', { method: 'PATCH', body: { name: edit.orig, newName: name, instructions: edit.instructions } });
      setEdit(null);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const del = async (p: P) => {
    if (!confirm(tr(`Xóa dự án "${p.name}"? Các cuộc trò chuyện vẫn được giữ lại, chỉ bị gỡ khỏi dự án.`, `Delete project "${p.name}"? Its chats are kept, just removed from the project.`))) return;
    try {
      await api('/api/projects', { method: 'DELETE', body: { name: p.name } });
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Page title={tr('Dự án', 'Projects')} subtitle={tr('Gom các cuộc trò chuyện liên quan và đặt hướng dẫn riêng để AI luôn làm theo trong dự án đó.', 'Group related chats and set instructions the AI follows throughout a project.')} wide>
      <div className="mb-5">
        <button className="btn btn-primary" onClick={() => { setErr(''); setEdit({ orig: null, name: '', instructions: '' }); }}><Plus size={15} /> {tr('Dự án mới', 'New project')}</button>
      </div>
      {err && !edit && <ErrorNote>{err}</ErrorNote>}
      {list === null && !err && <div className="flex justify-center py-16 text-muted"><Spinner /></div>}
      {list && list.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line px-6 py-16 text-center">
          <FolderKanban size={32} strokeWidth={1.25} className="mx-auto text-muted" />
          <p className="font-display mt-3 text-xl">{tr('Chưa có dự án nào', 'No projects yet')}</p>
          <p className="mt-1 text-sm text-muted">{tr('Tạo dự án để gom chat và đặt hướng dẫn riêng cho AI.', 'Create a project to group chats and give the AI its own instructions.')}</p>
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {list?.map((p) => {
          const chats = convs.filter((c) => c.folder === p.name);
          const isOpen = open === p.name;
          return (
            <div key={p.name} className="card p-4">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><FolderKanban size={18} /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{p.name}</p>
                  <p className="text-[11px] text-muted">{p.count} {tr('cuộc trò chuyện', 'chats')}{p.updated_at ? ` · ${timeAgo(p.updated_at, lang)}` : ''}</p>
                </div>
                <button className="icon-btn !h-8 !w-8" onClick={() => { setErr(''); setEdit({ orig: p.name, name: p.name, instructions: p.instructions }); }} aria-label={tr('Sửa', 'Edit')} title={tr('Sửa', 'Edit')}><Pencil size={14} /></button>
                <button className="icon-btn !h-8 !w-8 hover:!text-danger" onClick={() => void del(p)} aria-label={tr('Xóa', 'Delete')} title={tr('Xóa', 'Delete')}><Trash2 size={14} /></button>
              </div>
              <p className="mt-3 line-clamp-3 text-sm text-muted">{p.instructions || tr('Chưa có hướng dẫn riêng.', 'No custom instructions.')}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Link href={`/?project=${encodeURIComponent(p.name)}`} className="btn btn-primary !py-1.5 text-sm"><Plus size={14} /> {tr('Chat mới trong dự án', 'New chat in project')}</Link>
                {chats.length > 0 && (
                  <button className="btn btn-ghost !py-1.5 text-sm" onClick={() => setOpen(isOpen ? null : p.name)} aria-expanded={isOpen}>
                    {tr('Xem chat', 'View chats')} <ChevronDown size={14} className={`transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                )}
              </div>
              {isOpen && (
                <ul className="mt-3 divide-y divide-line rounded-lg border border-line">
                  {chats.map((c) => (
                    <li key={c.id}>
                      <Link href={`/c/${c.id}`} className="flex items-center gap-2 px-3 py-2 text-sm transition-colors hover:bg-surface2">
                        <MessageSquare size={14} className="shrink-0 text-muted" />
                        <span className="min-w-0 flex-1 truncate">{c.title}</span>
                        <span className="shrink-0 text-[11px] text-muted">{timeAgo(c.updated_at, lang)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      {edit && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-black/50 p-4" onClick={() => !busy && setEdit(null)} role="dialog" aria-modal="true">
          <div className="card w-full max-w-lg p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center">
              <h2 className="font-display flex-1 text-xl">{edit.orig === null ? tr('Dự án mới', 'New project') : tr('Sửa dự án', 'Edit project')}</h2>
              <button className="icon-btn" onClick={() => setEdit(null)} aria-label="close"><X size={18} /></button>
            </div>
            <label className="label">{tr('Tên dự án', 'Project name')}</label>
            <input className="input mb-4" maxLength={40} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} autoFocus />
            <label className="label">{tr('Hướng dẫn cho AI (tùy chọn)', 'Instructions for the AI (optional)')}</label>
            <textarea className="input min-h-[8rem]" maxLength={4000} value={edit.instructions} onChange={(e) => setEdit({ ...edit, instructions: e.target.value })} placeholder={tr('VD: Luôn trả lời ngắn gọn, bằng tiếng Việt, theo phong cách của dự án game Roblox…', 'e.g. Always answer briefly, in a friendly tone…')} />
            <p className="mt-1 text-[11px] text-muted">{tr('Áp dụng cho các cuộc trò chuyện tạo trong dự án này.', 'Applies to chats created in this project.')}</p>
            {err && <ErrorNote>{err}</ErrorNote>}
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn btn-ghost" onClick={() => setEdit(null)} disabled={busy}>{tr('Hủy', 'Cancel')}</button>
              <button className="btn btn-primary" onClick={() => void save()} disabled={busy}>{busy ? <Spinner /> : tr('Lưu', 'Save')}</button>
            </div>
          </div>
        </div>
      )}
    </Page>
  );
}
