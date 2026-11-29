'use client';

import { useState } from 'react';
import { Check, Copy, Download, LifeBuoy } from 'lucide-react';
import { useApp } from './Providers';

export type Handoff = { domain: string; reason: string; summary: string };

const DOMAIN: Record<string, [string, string]> = {
  emergency: ['Khẩn cấp', 'Emergency'],
  medical: ['Y tế', 'Medical'],
  mental_health: ['Sức khỏe tinh thần', 'Mental health'],
  legal: ['Pháp lý', 'Legal'],
  financial: ['Tài chính', 'Financial'],
  other: ['Chuyên gia', 'Specialist'],
};

export function parseHandoff(text: string): Handoff | null {
  try {
    const o = JSON.parse(text);
    if (!o || typeof o.summary !== 'string' || typeof o.reason !== 'string') return null;
    const domain = typeof o.domain === 'string' && o.domain in DOMAIN ? o.domain : 'other';
    return { domain, reason: o.reason.slice(0, 300), summary: o.summary.slice(0, 2000) };
  } catch {
    return null;
  }
}

export default function HandoffCard({ h }: { h: Handoff }) {
  const { tr } = useApp();
  const [copied, setCopied] = useState(false);
  const label = DOMAIN[h.domain] ?? DOMAIN.other;
  const body = `${h.summary}\n\n(${tr('Tóm tắt do Baochat soạn từ lời kể của người dùng, chưa được kiểm chứng.', 'Summary drafted by Baochat from the user\'s own words; not verified.')})`;
  const download = () => {
    const blob = new Blob([`# ${tr('Tóm tắt để gặp chuyên gia', 'Summary for a specialist')} (${label[0]})\n\n${body}\n`], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'tom-tat-gap-chuyen-gia.md';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  return (
    <div className="my-3 rounded-lg border border-primary/50 bg-surface p-4 text-sm">
      <div className="mb-2 flex items-center gap-2">
        <LifeBuoy size={16} strokeWidth={1.5} className="text-primary" />
        <span className="font-medium">{tr('Nên trao đổi với chuyên gia thật', 'Best handled with a real professional')}</span>
        <span className="chip !py-0.5 text-[10px]">{tr(label[0], label[1])}</span>
      </div>
      <p className="text-muted">{h.reason}</p>
      {h.domain === 'emergency' && (
        <p className="mt-2 rounded-md bg-surface2 px-3 py-2">{tr('Nếu có nguy hiểm ngay lúc này, hãy gọi số khẩn cấp: 113 (công an), 114 (cứu hỏa), 115 (cấp cứu), hoặc nhờ người ở gần giúp.', 'If you are in immediate danger, call your local emergency number (Vietnam: 113 police, 114 fire, 115 ambulance) or ask someone nearby for help.')}</p>
      )}
      <p className="mono-label mb-1 mt-3">{tr('tóm tắt để đưa cho chuyên gia', 'summary to give the specialist')}</p>
      <p className="whitespace-pre-wrap break-words rounded-md bg-surface2 px-3 py-2">{h.summary}</p>
      <div className="mt-3 flex gap-2">
        <button
          className="btn btn-ghost !h-8 text-xs"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(body);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            } catch {
              /* không sao chép được */
            }
          }}
        >
          {copied ? <Check size={14} strokeWidth={1.5} /> : <Copy size={14} strokeWidth={1.5} />} {copied ? tr('Đã chép', 'Copied') : tr('Sao chép tóm tắt', 'Copy summary')}
        </button>
        <button className="btn btn-ghost !h-8 text-xs" onClick={download}>
          <Download size={14} strokeWidth={1.5} /> {tr('Tải về', 'Download')}
        </button>
      </div>
    </div>
  );
}
