'use client';

import { useEffect, useState } from 'react';
import { ErrorNote, OkNote, Section } from './ui';
import { useApp } from './Providers';
import { api } from '@/lib/client/api';
import { getAppName, setAppName } from '@/lib/client/prefs';

// Đổi tên ứng dụng (trên thiết bị này) và chế độ Học bài do phụ huynh bật.
export default function SettingsExtras() {
  const { tr } = useApp();
  const [name, setName] = useState('');
  const [nameOk, setNameOk] = useState('');
  const [study, setStudy] = useState<boolean | null>(null);
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const n = getAppName();
    setName(n === 'Baochat' ? '' : n);
    api<{ enabled: boolean }>('/api/study').then((d) => setStudy(d.enabled)).catch(() => setStudy(false));
  }, []);
  const saveName = () => {
    setAppName(name);
    setNameOk(tr('Đã đổi tên hiển thị trên thiết bị này.', 'Display name updated on this device.'));
    setTimeout(() => setNameOk(''), 2500);
  };
  const toggleStudy = async (action: 'on' | 'off') => {
    setErr('');
    setBusy(true);
    try {
      const d = await api<{ enabled: boolean }>('/api/study', { body: { action, pin } });
      setStudy(d.enabled);
      setPin('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Section title={tr('Đặt tên riêng cho ứng dụng', 'Rename the app')} hint={tr('Tên này hiện ở logo, ô nhắn tin và bản xuất chat, chỉ trên thiết bị này. Tên của trợ lý AI trong câu trả lời đặt ở mục Cá nhân hóa.', 'Shown on the logo, message box and exports on this device only. The AI\'s own name is set in Personalize.')}>
        <div className="flex flex-wrap gap-2">
          <input className="input max-w-xs" maxLength={24} placeholder="Baochat" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn btn-primary" onClick={saveName}>{tr('Lưu', 'Save')}</button>
          {name && <button className="btn btn-ghost" onClick={() => { setName(''); setAppName(''); }}>{tr('Về mặc định', 'Reset')}</button>}
        </div>
        {nameOk && <OkNote>{nameOk}</OkNote>}
      </Section>
      <Section
        title={tr('Chế độ Học bài (dành cho phụ huynh)', 'Study mode (for parents)')}
        hint={tr('Khi bật, trợ lý chỉ hỗ trợ việc học và hướng dẫn từng bước thay vì đưa ngay đáp án. Cần nhập mã PIN để tắt. Lưu ý: đây là quy tắc dặn AI nên không tuyệt đối; trẻ biết cách lách vẫn có thể thành công, và tài khoản này vẫn dùng được trên thiết bị khác. Hãy dùng kèm sự đồng hành của bạn.', 'When on, the assistant only helps with schoolwork and guides step by step. A PIN is required to turn it off. Note: this is an instruction to the AI, so it is not airtight and applies to this account only.')}
      >
        {study === null ? null : (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className={`rounded-full px-2.5 py-0.5 text-xs ${study ? 'bg-primary text-[rgb(var(--on-primary))]' : 'bg-surface2 text-muted'}`}>{study ? tr('Đang bật', 'On') : tr('Đang tắt', 'Off')}</span>
            <input className="input max-w-[150px]" inputMode="numeric" type="password" maxLength={8} placeholder={study ? tr('Nhập PIN để tắt', 'PIN to turn off') : tr('Đặt PIN 4-8 số', 'Set a 4-8 digit PIN')} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
            <button className="btn btn-primary" disabled={busy || pin.length < 4} onClick={() => toggleStudy(study ? 'off' : 'on')}>{study ? tr('Tắt chế độ', 'Turn off') : tr('Bật chế độ', 'Turn on')}</button>
          </div>
        )}
        {err && <ErrorNote>{err}</ErrorNote>}
      </Section>
    </>
  );
}
