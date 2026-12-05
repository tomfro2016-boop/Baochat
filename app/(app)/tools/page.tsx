'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Download, History, Languages, ListChecks, Mail, Minimize2, Maximize2, PenLine, SpellCheck, Trash2, Type, Lightbulb, Sparkles, Share2, ListTodo } from 'lucide-react';
import { ErrorNote, Page, Spinner } from '@/components/ui';
import Markdown from '@/components/Markdown';
import { useApp } from '@/components/Providers';
import { api } from '@/lib/client/api';

type Action = 'rewrite' | 'shorten' | 'expand' | 'proofread' | 'translate' | 'summarize' | 'email' | 'titles' | 'explain' | 'names' | 'social' | 'checklist';
const TOOLS: { id: Action; vi: string; en: string; hint: string; icon: typeof PenLine; tone?: boolean; lang?: boolean }[] = [
  { id: 'rewrite', vi: 'Viết lại', en: 'Rewrite', hint: 'Đổi giọng văn, giữ nguyên ý', icon: PenLine, tone: true },
  { id: 'shorten', vi: 'Rút gọn', en: 'Shorten', hint: 'Còn khoảng một nửa độ dài', icon: Minimize2 },
  { id: 'expand', vi: 'Triển khai', en: 'Expand', hint: 'Biến ý ngắn thành bài đầy đủ', icon: Maximize2 },
  { id: 'proofread', vi: 'Soát lỗi', en: 'Proofread', hint: 'Chính tả, ngữ pháp, kèm danh sách chỗ sửa', icon: SpellCheck },
  { id: 'translate', vi: 'Dịch', en: 'Translate', hint: 'Dịch tự nhiên, có chế độ song ngữ', icon: Languages, lang: true },
  { id: 'summarize', vi: 'Tóm tắt', en: 'Summarize', hint: 'Dán văn bản hoặc một đường link', icon: ListChecks },
  { id: 'email', vi: 'Soạn email', en: 'Email', hint: 'Ghi ý chính, nhận email hoàn chỉnh', icon: Mail, tone: true },
  { id: 'titles', vi: 'Gợi ý tiêu đề', en: 'Titles', hint: '10 tiêu đề theo 3 phong cách', icon: Type },
  { id: 'names', vi: 'Đặt tên & slogan', en: 'Names & slogans', hint: '12 ý tưởng tên kèm slogan', icon: Sparkles },
  { id: 'social', vi: 'Bài mạng xã hội', en: 'Social post', hint: '3 phiên bản kèm hashtag', icon: Share2, tone: true },
  { id: 'checklist', vi: 'Văn bản → checklist', en: 'Text to checklist', hint: 'Biến ghi chú thành danh sách việc', icon: ListTodo },
  { id: 'explain', vi: 'Giải thích dễ hiểu', en: 'Explain simply', hint: 'Như đang nói với người mới', icon: Lightbulb },
];
const TONES = [['neutral', 'Trung tính'], ['formal', 'Trang trọng'], ['friendly', 'Thân thiện'], ['persuasive', 'Thuyết phục'], ['funny', 'Vui vẻ']] as const;
const LANGS = [['en', 'Tiếng Anh'], ['vi', 'Tiếng Việt'], ['ja', 'Tiếng Nhật'], ['ko', 'Tiếng Hàn'], ['zh', 'Tiếng Trung'], ['fr', 'Tiếng Pháp'], ['de', 'Tiếng Đức'], ['es', 'Tiếng Tây Ban Nha']] as const;

type Hist = { id: string; action: Action; input: string; output: string; at: number };

function loadHist(): Hist[] {
  try {
    const a = JSON.parse(localStorage.getItem('bc_write_hist') || '[]');
    return Array.isArray(a) ? a.slice(0, 20) : [];
  } catch {
    return [];
  }
}

export default function ToolsPage() {
  const { tr, refresh } = useApp();
  const [action, setAction] = useState<Action>('rewrite');
  const [text, setText] = useState('');
  const [tone, setTone] = useState<string>('neutral');
  const [lang, setLang] = useState<string>('en');
  const [bilingual, setBilingual] = useState(false);
  const [out, setOut] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  const [hist, setHist] = useState<Hist[]>([]);
  useEffect(() => setHist(loadHist()), []);

  const tool = TOOLS.find((t) => t.id === action)!;

  const run = async () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    setErr('');
    setOut('');
    try {
      const r = await api<{ text: string }>('/api/tools/write', {
        body: { action, text, tone: tool.tone ? tone : undefined, lang: tool.lang ? lang : undefined, bilingual: action === 'translate' ? bilingual : undefined },
      });
      setOut(r.text);
      const h = [{ id: Math.random().toString(36).slice(2), action, input: text.slice(0, 3000), output: r.text.slice(0, 6000), at: Date.now() }, ...hist].slice(0, 20);
      setHist(h);
      try {
        localStorage.setItem('bc_write_hist', JSON.stringify(h));
      } catch {
        /* bỏ qua */
      }
      refresh();
    } catch (e: any) {
      setErr(e?.message || tr('Có lỗi xảy ra', 'Something went wrong'));
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    await navigator.clipboard.writeText(out);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([out], { type: 'text/markdown;charset=utf-8' }));
    a.download = `baochat-${action}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <Page title={tr('Công cụ viết', 'Writing tools')} subtitle={tr('Chín công cụ xử lý văn bản bằng AI. Mỗi lần chạy tính token như một lượt chat ngắn.', 'Nine AI text tools. Each run costs tokens like a short chat.')} wide>
      <div className="grid gap-4 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              onClick={() => { setAction(t.id); setOut(''); setErr(''); }}
              className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors ${action === t.id ? 'bg-surface2 text-ink' : 'text-muted hover:bg-surface hover:text-ink'}`}
            >
              <t.icon size={16} strokeWidth={1.5} className={action === t.id ? 'text-primary' : ''} /> {tr(t.vi, t.en)}
            </button>
          ))}
        </nav>

        <div className="min-w-0 space-y-4">
          <div className="card p-4">
            <p className="mb-2 text-sm text-muted">{tool.hint}</p>
            <textarea
              className="input min-h-[170px] resize-y leading-6"
              value={text}
              maxLength={12000}
              onChange={(e) => setText(e.target.value)}
              placeholder={action === 'summarize' ? tr('Dán văn bản hoặc một đường link bài viết…', 'Paste text or an article link…') : tr('Dán hoặc gõ nội dung ở đây…', 'Paste or type your text here…')}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') run();
              }}
            />
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {tool.tone && (
                <select className="input !w-auto !py-1.5" value={tone} onChange={(e) => setTone(e.target.value)} aria-label="Tone">
                  {TONES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              )}
              {tool.lang && (
                <>
                  <select className="input !w-auto !py-1.5" value={lang} onChange={(e) => setLang(e.target.value)} aria-label="Language">
                    {LANGS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                  <label className="flex items-center gap-2 text-sm text-muted">
                    <input type="checkbox" checked={bilingual} onChange={(e) => setBilingual(e.target.checked)} /> {tr('Song ngữ', 'Bilingual')}
                  </label>
                </>
              )}
              <span className="ml-auto font-mono text-xs text-muted">{words} {tr('từ', 'words')}</span>
              <button className="btn-primary" onClick={run} disabled={busy || !text.trim()}>
                {busy && <Spinner />} {tr('Chạy', 'Run')} <kbd className="!border-white/30 !bg-white/10 !text-inherit">Ctrl</kbd><kbd className="!border-white/30 !bg-white/10 !text-inherit">↵</kbd>
              </button>
            </div>
          </div>

          {err && <ErrorNote>{err}</ErrorNote>}

          {out && (
            <div className="card p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="mono-label">{tr('kết quả', 'result')}</span>
                <div className="flex gap-1">
                  <button className="icon-btn" onClick={() => { setText(out); setOut(''); }} title={tr('Dùng kết quả làm đầu vào mới', 'Use result as new input')} aria-label="Reuse"><PenLine size={15} strokeWidth={1.5} /></button>
                  <button className="icon-btn" onClick={copy} title={tr('Sao chép', 'Copy')} aria-label="Copy">{copied ? <Check size={15} className="text-ok" /> : <Copy size={15} strokeWidth={1.5} />}</button>
                  <button className="icon-btn" onClick={download} title={tr('Tải .md', 'Download .md')} aria-label="Download"><Download size={15} strokeWidth={1.5} /></button>
                </div>
              </div>
              <Markdown>{out}</Markdown>
            </div>
          )}

          {hist.length > 0 && (
            <div className="card p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="mono-label flex items-center gap-1.5"><History size={12} /> {tr('gần đây (lưu trên thiết bị)', 'recent (stored on device)')}</span>
                <button className="text-xs text-muted hover:text-danger" onClick={() => { setHist([]); try { localStorage.removeItem('bc_write_hist'); } catch { /* bỏ qua */ } }}>
                  <Trash2 size={12} className="mr-1 inline" />{tr('Xóa', 'Clear')}
                </button>
              </div>
              <ul className="divide-y divide-line">
                {hist.map((h) => (
                  <li key={h.id}>
                    <button className="w-full py-2 text-left text-sm hover:text-ink" onClick={() => { setAction(h.action); setText(h.input); setOut(h.output); }}>
                      <span className="chip mr-2">{tr(TOOLS.find((t) => t.id === h.action)?.vi ?? '', TOOLS.find((t) => t.id === h.action)?.en ?? '')}</span>
                      <span className="text-muted">{h.input.slice(0, 80).replace(/\s+/g, ' ')}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </Page>
  );
}
