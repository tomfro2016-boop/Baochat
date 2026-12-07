'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, FileCode2, Trash2, Upload } from 'lucide-react';
import { ErrorNote, Spinner } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { api } from '@/lib/client/api';
import { BOT_BRIDGE_DOC, BOT_TEMPLATE } from '@/lib/client/bot-template';

type Form = { name: string; emoji: string; tagline: string; intro: string; personality: string; instructions: string; greeting: string; starters: string; ui_mode: 'default' | 'html'; html: string; is_public: boolean };
const EMPTY: Form = { name: '', emoji: '🤖', tagline: '', intro: '', personality: '', instructions: '', greeting: '', starters: '', ui_mode: 'default', html: '', is_public: false };
const EMOJIS = ['🤖', '🧠', '🦊', '🐱', '🐼', '🦉', '🧙', '👩‍🏫', '👨‍🍳', '💬', '📚', '🎨', '🎮', '💡', '🌱', '🚀'];

export default function BotEditor({ id }: { id?: string }) {
  const { tr } = useApp();
  const router = useRouter();
  const [f, setF] = useState<Form>(EMPTY);
  const [loading, setLoading] = useState(!!id);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [doc, setDoc] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!id) return;
    api<{ bot: Record<string, any> }>(`/api/bots/${id}`)
      .then(({ bot }) => {
        if (!bot.mine) { router.replace(`/bots/${id}`); return; }
        setF({ name: bot.name, emoji: bot.emoji, tagline: bot.tagline, intro: bot.intro, personality: bot.personality ?? '', instructions: bot.instructions ?? '', greeting: bot.greeting, starters: (bot.starters as string[]).join('\n'), ui_mode: bot.ui_mode, html: bot.html ?? '', is_public: bot.is_public });
      })
      .catch((e) => setErr(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, [id, router]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));

  const pickFile = async (file: File) => {
    setErr('');
    if (file.size > 300_000) { setErr(tr('Tệp HTML tối đa 300 KB.', 'HTML file is limited to 300 KB.')); return; }
    set('html', await file.text());
  };

  const save = async () => {
    setErr('');
    if (!f.name.trim()) { setErr(tr('Hãy đặt tên cho chatbot.', 'Please name your chatbot.')); return; }
    const body = {
      name: f.name.trim(),
      emoji: f.emoji.trim() || '🤖',
      tagline: f.tagline.trim(),
      intro: f.intro.trim(),
      personality: f.personality.trim(),
      instructions: f.instructions.trim(),
      greeting: f.greeting.trim(),
      starters: f.starters.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 4),
      ui_mode: f.ui_mode,
      html: f.ui_mode === 'html' ? f.html : null,
      is_public: f.is_public,
    };
    setBusy(true);
    try {
      const d = id ? await api<{ id: string }>(`/api/bots/${id}`, { method: 'PATCH', body }) : await api<{ id: string }>('/api/bots', { method: 'POST', body });
      router.push(`/bots/${d.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };
  const del = async () => {
    if (!id || !confirm(tr('Xóa chatbot này? Không thể hoàn tác.', 'Delete this chatbot? This cannot be undone.'))) return;
    try { await api(`/api/bots/${id}`, { method: 'DELETE' }); router.push('/bots'); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  };

  if (loading) return <div className="flex h-full items-center justify-center text-muted"><Spinner /></div>;

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8">
        <Link href={id ? `/bots/${id}` : '/bots'} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft size={15} /> {tr('Quay lại', 'Back')}</Link>
        <h1 className="font-display mb-6 text-3xl">{id ? tr('Sửa chatbot', 'Edit chatbot') : tr('Tạo chatbot con', 'Create a chatbot')}</h1>

        <div className="space-y-6">
          <section className="card space-y-4 p-5">
            <h2 className="text-base font-semibold">{tr('Nhận diện', 'Identity')}</h2>
            <div>
              <label className="label">{tr('Ảnh đại diện (biểu tượng)', 'Avatar (emoji)')}</label>
              <div className="flex flex-wrap items-center gap-1.5">
                {EMOJIS.map((e) => <button key={e} type="button" onClick={() => set('emoji', e)} className={`grid h-10 w-10 place-items-center rounded-xl border text-xl ${f.emoji === e ? 'border-primary bg-primary/10' : 'border-line'}`}>{e}</button>)}
                <input className="input !w-20 text-center" maxLength={8} value={f.emoji} onChange={(e) => set('emoji', e.target.value)} aria-label="emoji" />
              </div>
            </div>
            <div>
              <label className="label">{tr('Tên chatbot', 'Name')}</label>
              <input className="input" maxLength={40} value={f.name} onChange={(e) => set('name', e.target.value)} placeholder={tr('VD: Cô giáo Tiếng Anh', 'e.g. English Tutor')} />
            </div>
            <div>
              <label className="label">{tr('Mô tả ngắn (hiện trong thư viện, giúp người khác tìm thấy)', 'Short description (shown in the library)')}</label>
              <input className="input" maxLength={80} value={f.tagline} onChange={(e) => set('tagline', e.target.value)} placeholder={tr('VD: Luyện giao tiếp tiếng Anh mỗi ngày', 'e.g. Practice English every day')} />
            </div>
            <div>
              <label className="label">{tr('Giới thiệu (hiện ở màn hình chào)', 'Introduction (shown on the welcome screen)')}</label>
              <textarea className="input min-h-[5rem]" maxLength={600} value={f.intro} onChange={(e) => set('intro', e.target.value)} />
            </div>
          </section>

          <section className="card space-y-4 p-5">
            <h2 className="text-base font-semibold">{tr('Cách chatbot suy nghĩ và trả lời', 'How it thinks and answers')}</h2>
            <div>
              <label className="label">{tr('Tính cách và giọng điệu', 'Personality and tone')}</label>
              <textarea className="input min-h-[5rem]" maxLength={1000} value={f.personality} onChange={(e) => set('personality', e.target.value)} placeholder={tr('VD: Vui vẻ, kiên nhẫn, hay khích lệ, dùng ví dụ đời thường.', 'e.g. Cheerful, patient, encouraging.')} />
            </div>
            <div>
              <label className="label">{tr('Hướng dẫn chi tiết', 'Detailed instructions')}</label>
              <textarea className="input min-h-[9rem]" maxLength={4000} value={f.instructions} onChange={(e) => set('instructions', e.target.value)} placeholder={tr('VD: Luôn sửa lỗi ngữ pháp của người dùng, giải thích ngắn gọn rồi đặt một câu hỏi tiếp theo…', 'e.g. Always correct grammar, explain briefly, then ask a follow-up question…')} />
              <p className="mt-1 text-[11px] text-muted">{f.instructions.length}/4000 · {tr('Người dùng khác không xem được phần này.', 'Other users cannot see this.')}</p>
            </div>
            <div>
              <label className="label">{tr('Lời chào đầu tiên', 'First greeting')}</label>
              <textarea className="input min-h-[4rem]" maxLength={300} value={f.greeting} onChange={(e) => set('greeting', e.target.value)} />
            </div>
            <div>
              <label className="label">{tr('Gợi ý câu hỏi (mỗi dòng một câu, tối đa 4)', 'Starter questions (one per line, max 4)')}</label>
              <textarea className="input min-h-[5rem]" value={f.starters} onChange={(e) => set('starters', e.target.value)} />
            </div>
          </section>

          <section className="card space-y-4 p-5">
            <h2 className="text-base font-semibold">{tr('Giao diện', 'Interface')}</h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {([['default', tr('Baochat làm giao diện', 'Baochat builds the interface'), tr('Khung chat gọn đẹp có sẵn, dùng ngay.', 'A clean ready-made chat, use it right away.')], ['html', tr('Tải lên giao diện HTML', 'Upload an HTML interface'), tr('Tự thiết kế giao diện riêng bằng một tệp HTML.', 'Design your own with a single HTML file.')]] as const).map(([k, l, d]) => (
                <button key={k} type="button" onClick={() => set('ui_mode', k)} aria-pressed={f.ui_mode === k} className={`rounded-xl border p-4 text-left transition-colors ${f.ui_mode === k ? 'border-primary bg-primary/10' : 'border-line hover:bg-surface2'}`}>
                  <span className="block text-sm font-medium">{l}</span><span className="mt-1 block text-xs text-muted">{d}</span>
                </button>
              ))}
            </div>
            {f.ui_mode === 'html' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn btn-ghost" onClick={() => fileRef.current?.click()}><Upload size={15} /> {tr('Chọn tệp .html', 'Choose .html file')}</button>
                  <button type="button" className="btn btn-ghost" onClick={() => { if (!f.html.trim() || confirm(tr('Thay nội dung hiện tại bằng mẫu?', 'Replace current content with the template?'))) set('html', BOT_TEMPLATE); }}><FileCode2 size={15} /> {tr('Dùng mẫu có sẵn', 'Use the template')}</button>
                  <input ref={fileRef} type="file" accept=".html,.htm,text/html" hidden onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ''; if (x) void pickFile(x); }} />
                </div>
                <textarea className="input mono min-h-[14rem] font-mono text-xs" spellCheck={false} value={f.html} onChange={(e) => set('html', e.target.value)} placeholder="<!doctype html> ..." />
                <p className="text-[11px] text-muted">{f.html.length.toLocaleString()} / 300.000 {tr('ký tự', 'chars')}</p>
                <div className="rounded-xl border border-line bg-surface2 p-3 text-xs text-muted">
                  <p>{tr('Giao diện chạy trong khung cô lập để an toàn cho người dùng: HTML phải tự chứa (CSS và JavaScript viết thẳng trong tệp, ảnh dạng data:), không tải được thư viện hay ảnh từ internet, không gọi được mạng. Mọi trao đổi với chatbot đi qua cầu nối bên dưới.', 'The interface runs in an isolated frame: the HTML must be self-contained (inline CSS/JS, images as data:), with no external libraries, images or network calls. All chat goes through the bridge below.')}</p>
                  <button type="button" className="mt-2 underline" onClick={() => setDoc((d) => !d)}>{doc ? tr('Ẩn cách kết nối', 'Hide bridge docs') : tr('Xem cách kết nối với chatbot', 'Show bridge docs')}</button>
                  {doc && <pre className="mt-2 overflow-x-auto rounded-lg bg-bg p-3 font-mono text-[11px] text-ink">{BOT_BRIDGE_DOC}</pre>}
                </div>
              </div>
            )}
          </section>

          <section className="card p-5">
            <button type="button" role="switch" aria-checked={f.is_public} onClick={() => set('is_public', !f.is_public)} className="flex w-full items-center gap-3 text-left">
              <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{tr('Công khai trong thư viện chatbot', 'Publish to the chatbot library')}</span><span className="block text-xs text-muted">{tr('Ai cũng tìm thấy và trò chuyện được. Họ dùng token của chính họ; hướng dẫn chi tiết của bạn vẫn được giữ kín.', 'Anyone can find and chat. They use their own tokens; your detailed instructions stay private.')}</span></span>
              <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${f.is_public ? 'bg-primary' : 'bg-line'}`}><span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-150 ${f.is_public ? 'translate-x-5' : ''}`} /></span>
            </button>
          </section>

          {err && <ErrorNote>{err}</ErrorNote>}
          <div className="flex flex-wrap items-center gap-2 pb-6">
            <button className="btn btn-primary" onClick={() => void save()} disabled={busy}>{busy ? <Spinner /> : id ? tr('Lưu thay đổi', 'Save changes') : tr('Tạo chatbot', 'Create chatbot')}</button>
            {id && <button className="btn btn-danger ml-auto" onClick={() => void del()}><Trash2 size={15} /> {tr('Xóa', 'Delete')}</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
