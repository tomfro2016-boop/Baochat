'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, Mic, MicOff, Settings2, Square, X } from 'lucide-react';
import { useApp } from './Providers';
import { getVoicePrefs, SPEED_RATE } from '@/lib/client/prefs';
import { api } from '@/lib/client/api';

type St = 'idle' | 'listening' | 'thinking' | 'speaking';
type Turn = { role: 'user' | 'assistant'; content: string };
export const VOICE_EVENT = 'bc-voice-open';

const plainText = (s: string) => s.replace(/```[\s\S]*?```/g, ' ').replace(/[*_`#>\[\]|]/g, ' ').replace(/\s+/g, ' ').trim();

// Trò chuyện bằng giọng nói: nghe (Web Speech API) → AI trả lời ngắn → đọc to → nghe tiếp.
export default function VoiceChat() {
  const { tr, lang: appLang } = useApp();
  const [open, setOpen] = useState(false);
  const [st, setSt] = useState<St>('idle');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [live, setLive] = useState('');
  const [err, setErr] = useState('');
  const [engine, setEngine] = useState<'browser' | 'ai'>('browser');
  const [vlang, setVlang] = useState<'vi' | 'en'>('vi');
  const [cfg, setCfg] = useState(false);
  const alive = useRef(false);
  const stRef = useRef<St>('idle');
  const turnsRef = useRef<Turn[]>([]);
  const recRef = useRef<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const wakeRef = useRef<any>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const noSpeech = useRef(0);
  const askRef = useRef<(t: string) => void>(() => {});
  const setState = (s: St) => {
    stRef.current = s;
    setSt(s);
  };

  useEffect(() => {
    const h = () => {
      setOpen(true);
      setVlang(appLang === 'en' ? 'en' : 'vi');
      try {
        setEngine(localStorage.getItem('bc_voice_engine') === 'ai' ? 'ai' : 'browser');
      } catch { /* bỏ qua */ }
    };
    window.addEventListener(VOICE_EVENT, h);
    return () => window.removeEventListener(VOICE_EVENT, h);
  }, [appLang]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' });
  }, [turns, live]);

  const stopAll = useCallback(() => {
    try { recRef.current?.abort?.(); } catch { /* bỏ qua */ }
    recRef.current = null;
    abortRef.current?.abort();
    audioRef.current?.pause();
    audioRef.current = null;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }, []);

  const pickVoice = (tag: string, gender: 'female' | 'male') => {
    const pre = tag.slice(0, 2).toLowerCase();
    const all = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(pre));
    const maleRe = /namminh|nam\b|male(?!.*female)|david|mark|james|guy|daniel|george/i;
    const g = all.filter((v) => (gender === 'male' ? maleRe.test(v.name) : !maleRe.test(v.name)));
    const list = g.length ? g : all;
    return list.find((v) => /natural|online/i.test(v.name)) || list.find((v) => /google/i.test(v.name)) || list[0] || null;
  };

  const listen = useCallback(() => {
    if (!alive.current) return;
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setErr(tr('Trình duyệt này chưa hỗ trợ nhận giọng nói. Hãy dùng Chrome, Edge hoặc Safari.', 'This browser has no speech recognition. Use Chrome, Edge or Safari.'));
      setState('idle');
      return;
    }
    const rec = new SR();
    rec.lang = vlang === 'vi' ? 'vi-VN' : 'en-US';
    rec.interimResults = true;
    rec.continuous = false;
    let finalText = '';
    rec.onresult = (e: any) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText += t;
        else interim += t;
      }
      setLive((finalText + interim).trim());
    };
    rec.onerror = (e: any) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        alive.current = false;
        setErr(tr('Chưa được cấp quyền micro. Hãy bấm biểu tượng ổ khóa cạnh địa chỉ trang, cho phép micro rồi thử lại.', 'Microphone permission denied. Allow it from the lock icon next to the address and retry.'));
        setState('idle');
      } else if (e.error === 'network') {
        alive.current = false;
        setErr(tr('Nhận giọng nói cần kết nối mạng. Hãy kiểm tra lại mạng.', 'Speech recognition needs a network connection.'));
        setState('idle');
      }
    };
    rec.onend = () => {
      recRef.current = null;
      if (!alive.current || stRef.current !== 'listening') return;
      const text = finalText.trim();
      setLive('');
      if (!text) {
        // Im lặng: nghe lại, nhưng dừng sau vài lần để khỏi tốn pin
        noSpeech.current += 1;
        if (noSpeech.current >= 4) {
          alive.current = false;
          setState('idle');
          return;
        }
        setTimeout(listen, 250);
        return;
      }
      noSpeech.current = 0;
      askRef.current(text);
    };
    recRef.current = rec;
    setErr('');
    setLive('');
    setState('listening');
    try {
      rec.start();
    } catch {
      setTimeout(listen, 400);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vlang, tr]);

  const speak = useCallback(async (text: string) => {
    const plain = plainText(text).slice(0, 1500);
    if (!plain) return;
    const chunks = plain.match(/[^.!?;\n]+[.!?;]?/g)?.map((x) => x.trim()).filter(Boolean) ?? [plain];
    const vp = getVoicePrefs();
    const useBrowser = () =>
      new Promise<void>((resolve) => {
        if (!('speechSynthesis' in window)) return resolve();
        window.speechSynthesis.cancel();
        const tag = vlang === 'vi' ? 'vi-VN' : 'en-US';
        const voice = pickVoice(tag, vp.voice);
        chunks.forEach((c, i) => {
          const u = new SpeechSynthesisUtterance(c);
          if (voice) u.voice = voice;
          u.lang = voice?.lang ?? tag;
          u.rate = SPEED_RATE[vp.speed];
          if (i === chunks.length - 1) { u.onend = () => resolve(); }
          u.onerror = () => resolve();
          window.speechSynthesis.speak(u);
        });
      });
    if (engine === 'ai') {
      try {
        for (const c of chunks.reduce<string[]>((acc, s) => { const l = acc[acc.length - 1]; if (l && (l + ' ' + s).length < 400) acc[acc.length - 1] = `${l} ${s}`; else acc.push(s); return acc; }, [])) {
          if (!alive.current || stRef.current !== 'speaking') return;
          const res = await fetch('/api/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: c, lang: vlang, mode: 'casual', ...vp }) });
          if (!res.ok) throw new Error('tts');
          const blob = await res.blob();
          if (!alive.current || stRef.current !== 'speaking') return;
          await new Promise<void>((resolve, reject) => {
            const url = URL.createObjectURL(blob);
            const a = new Audio(url);
            audioRef.current = a;
            a.onended = () => { URL.revokeObjectURL(url); resolve(); };
            a.onerror = () => reject(new Error('audio'));
            a.play().catch(reject);
          });
        }
        return;
      } catch {
        if (!alive.current || stRef.current !== 'speaking') return;
        await useBrowser();
        return;
      }
    }
    await useBrowser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, vlang]);

  const ask = useCallback(async (text: string) => {
    const next = [...turnsRef.current, { role: 'user' as const, content: text }];
    turnsRef.current = next;
    setTurns(next);
    setState('thinking');
    const ctl = new AbortController();
    abortRef.current = ctl;
    try {
      const r = await api<{ text: string }>('/api/voice/reply', { body: { lang: vlang, messages: next.slice(-12) }, signal: ctl.signal });
      if (!alive.current) return;
      const all = [...turnsRef.current, { role: 'assistant' as const, content: r.text }];
      turnsRef.current = all;
      setTurns(all);
      setState('speaking');
      await speak(r.text);
      if (alive.current && stRef.current === 'speaking') listen();
    } catch (e: any) {
      if (!alive.current || ctl.signal.aborted) return;
      setErr(e?.message || tr('Có lỗi xảy ra, hãy thử lại.', 'Something went wrong.'));
      setState('idle');
      alive.current = false;
    }
  }, [vlang, speak, listen, tr]);

  askRef.current = (t: string) => { void ask(t); };

  const start = useCallback(() => {
    alive.current = true;
    noSpeech.current = 0;
    setErr('');
    listen();
  }, [listen]);

  const halt = useCallback(() => {
    alive.current = false;
    stopAll();
    setLive('');
    setState('idle');
  }, [stopAll]);

  // Giữ màn hình sáng khi đang trò chuyện
  useEffect(() => {
    if (!open) return;
    (async () => {
      try { wakeRef.current = await (navigator as any).wakeLock?.request('screen'); } catch { /* bỏ qua */ }
    })();
    return () => { try { wakeRef.current?.release?.(); } catch { /* bỏ qua */ } };
  }, [open]);

  useEffect(() => {
    if (open) {
      turnsRef.current = [];
      setTurns([]);
      start();
    } else {
      halt();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open]);

  if (!open) return null;

  const label = err ? err : st === 'listening' ? (live || tr('Mình đang nghe…', 'Listening…')) : st === 'thinking' ? tr('Đang suy nghĩ…', 'Thinking…') : st === 'speaking' ? tr('Đang trả lời… (chạm để ngắt lời)', 'Speaking… (tap to interrupt)') : tr('Chạm vào quả cầu để bắt đầu', 'Tap the orb to start');
  const onOrb = () => {
    if (st === 'idle') start();
    else if (st === 'speaking') { stopAll(); setState('listening'); listen(); }
    else if (st === 'listening') halt();
  };
  const scale = st === 'listening' ? 'voice-orb-listen' : st === 'speaking' ? 'voice-orb-speak' : st === 'thinking' ? 'voice-orb-think' : '';

  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-bg" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }} role="dialog" aria-modal="true" aria-label={tr('Trò chuyện bằng giọng nói', 'Voice chat')}>
      <div className="flex items-center justify-between px-4 py-3">
        <p className="mono-label">{tr('Trò chuyện giọng nói', 'Voice chat')}</p>
        <div className="flex items-center gap-1">
          <button className="icon-btn" onClick={() => setCfg((c) => !c)} aria-label="settings"><Settings2 size={18} /></button>
          <button className="icon-btn" onClick={() => setOpen(false)} aria-label="close"><X size={20} /></button>
        </div>
      </div>
      {cfg && (
        <div className="mx-4 mb-2 space-y-3 rounded-xl border border-line bg-surface p-3 text-sm">
          <div className="flex items-center justify-between gap-3">
            <span>{tr('Ngôn ngữ nói', 'Spoken language')}</span>
            <div className="seg"><button aria-pressed={vlang === 'vi'} onClick={() => { setVlang('vi'); halt(); }}>Tiếng Việt</button><button aria-pressed={vlang === 'en'} onClick={() => { setVlang('en'); halt(); }}>English</button></div>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span>{tr('Giọng đọc', 'Voice')}</span>
            <div className="seg"><button aria-pressed={engine === 'browser'} onClick={() => { setEngine('browser'); try { localStorage.setItem('bc_voice_engine', 'browser'); } catch { /* bỏ qua */ } }}>{tr('Trình duyệt', 'Browser')}</button><button aria-pressed={engine === 'ai'} onClick={() => { setEngine('ai'); try { localStorage.setItem('bc_voice_engine', 'ai'); } catch { /* bỏ qua */ } }}>{tr('AI tự nhiên', 'AI natural')}</button></div>
          </div>
          <p className="text-[11px] leading-4 text-muted">{tr('Giọng trình duyệt miễn phí và nhanh nhất. "AI tự nhiên" có biểu cảm hơn nhưng chậm hơn và có thể bị giới hạn lượt; nếu lỗi sẽ tự quay về giọng trình duyệt. Nhận giọng nói do trình duyệt xử lý và cần có mạng. Mỗi câu trả lời tính token như một tin nhắn chat.', 'Browser voice is free and fastest. "AI natural" is more expressive but slower and may be rate-limited; it falls back to the browser voice on error. Speech recognition is done by your browser and needs a network. Each reply costs tokens like a chat message.')}</p>
        </div>
      )}

      <div ref={logRef} className="mx-auto w-full max-w-xl flex-1 space-y-3 overflow-y-auto px-5 py-2">
        {turns.length === 0 && <p className="pt-8 text-center text-sm text-muted">{tr('Hãy nói như đang trò chuyện với một người bạn. Bạn có thể ngắt lời bất cứ lúc nào bằng cách chạm vào quả cầu.', 'Talk like you would to a friend. Tap the orb anytime to interrupt.')}</p>}
        {turns.map((t, i) => (
          <p key={i} className={`max-w-[88%] rounded-2xl px-3.5 py-2 text-[15px] leading-6 ${t.role === 'user' ? 'ml-auto bg-surface2' : 'border border-line bg-surface'}`}>{t.content}</p>
        ))}
      </div>

      <div className="flex flex-col items-center gap-4 px-6 pb-6 pt-3">
        <p className={`min-h-[2.5rem] max-w-md text-center text-[15px] leading-5 ${err ? 'text-danger' : 'text-muted'}`}>{label}</p>
        <button onClick={onOrb} className="relative grid h-32 w-32 place-items-center rounded-full outline-none" aria-label={st === 'idle' ? 'start' : 'stop'}>
          <span className={`voice-halo absolute inset-0 rounded-full bg-primary/25 ${scale}`} />
          <span className={`voice-core absolute inset-3 rounded-full ${scale}`} style={{ background: 'radial-gradient(circle at 35% 30%, rgb(var(--primary) / .95), rgb(var(--primary) / .65))' }} />
          <span className="relative text-[rgb(var(--on-primary))]">{st === 'idle' ? <Mic size={34} /> : st === 'listening' ? <MicOff size={30} className="opacity-90" /> : st === 'speaking' ? <Square size={26} fill="currentColor" /> : <span className="block h-6 w-6 animate-spin rounded-full border-2 border-current border-t-transparent" />}</span>
        </button>
        <div className="flex gap-2">
          <button className="btn-ghost !h-9 !text-xs" onClick={() => navigator.clipboard?.writeText(turns.map((t) => `${t.role === 'user' ? tr('Tôi', 'Me') : 'AI'}: ${t.content}`).join('\n')).catch(() => {})} disabled={!turns.length}><Copy size={13} /> {tr('Sao chép bản ghi', 'Copy transcript')}</button>
          <button className="btn-danger !h-9 !text-xs" onClick={() => setOpen(false)}>{tr('Kết thúc', 'End')}</button>
        </div>
      </div>
    </div>
  );
}
