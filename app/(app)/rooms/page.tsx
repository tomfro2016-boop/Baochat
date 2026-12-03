'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, Users } from 'lucide-react';
import { ErrorNote, Page, Section, Spinner } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { api } from '@/lib/client/api';

type R = { id: string; title: string; topic: string; mine: boolean; agents: number; people: number };
type A = { name: string; persona: string };

const PRESETS: { label: string; topic: string; agents: A[] }[] = [
  { label: 'Tranh luận 2 phe', topic: 'Làm việc từ xa tốt hơn đi văn phòng', agents: [{ name: 'Minh Ủng Hộ', persona: 'Hăng hái bảo vệ ý kiến ủng hộ, dùng ví dụ thực tế, hay chọc nhẹ đối phương.' }, { name: 'Lan Phản Biện', persona: 'Hoài nghi, sắc sảo, luôn chỉ ra lỗ hổng trong lập luận của người trước.' }] },
  { label: 'Hội đồng 3 người', topic: 'Nên học lập trình hay học thiết kế trước?', agents: [{ name: 'Thầy Cẩn Trọng', persona: 'Thận trọng, nhìn rủi ro dài hạn.' }, { name: 'Bé Liều', persona: 'Táo bạo, thích thử nhanh, hay phá vỡ lối mòn.' }, { name: 'Cô Thực Tế', persona: 'Chỉ quan tâm tiền và thời gian, nói thẳng.' }] },
  { label: 'Phiên tòa giả định', topic: 'Một công ty có nên cho nhân viên làm việc 4 ngày mỗi tuần không?', agents: [{ name: 'Luật sư Bên A', persona: 'Bảo vệ phương án 4 ngày, dẫn lập luận về năng suất và sức khỏe, phản bác sắc sảo.' }, { name: 'Luật sư Bên B', persona: 'Phản đối phương án 4 ngày, nêu chi phí và rủi ro vận hành, chất vấn đối phương.' }, { name: 'Thẩm phán', persona: 'Trung lập, đặt câu hỏi làm rõ, chốt các điểm đã thống nhất và chưa thống nhất.' }] },
  { label: 'Brainstorm ý tưởng', topic: 'Ý tưởng ứng dụng giúp sinh viên tiết kiệm tiền mỗi tháng', agents: [{ name: 'Nhà mơ mộng', persona: 'Đưa ra ý tưởng táo bạo, bất ngờ, không sợ sai.' }, { name: 'Nhà thực tế', persona: 'Biến ý tưởng thành bước làm cụ thể, chỉ ra chi phí và thời gian.' }, { name: 'Người dùng khó tính', persona: 'Nói như một sinh viên thật: cái gì mình sẽ dùng, cái gì sẽ bỏ sau 3 ngày.' }] },
  { label: 'Triết gia bàn chuyện đời', topic: 'Hạnh phúc đến từ đâu: thành công hay sự đủ đầy?', agents: [{ name: 'Nhà Khắc kỷ', persona: 'Nói về kiểm soát điều trong tầm tay, điềm tĩnh, ngắn gọn.' }, { name: 'Nhà Hiện sinh', persona: 'Nhấn mạnh tự do chọn ý nghĩa cho cuộc sống, hay đặt câu hỏi ngược.' }, { name: 'Bà ngoại', persona: 'Giản dị, kể chuyện đời thường, ví von dân dã, hay nhắc ăn cơm.' }] },
  { label: 'Hội đồng sản phẩm', topic: 'Có nên thêm tính năng gọi video vào ứng dụng nhắn tin của chúng ta?', agents: [{ name: 'PM', persona: 'Nhìn từ nhu cầu người dùng và ưu tiên sản phẩm.' }, { name: 'Kỹ sư', persona: 'Nói về độ khó kỹ thuật, chi phí hạ tầng, rủi ro.' }, { name: 'Marketing', persona: 'Nói về thông điệp, đối thủ, tác động tăng trưởng.' }, { name: 'Tài chính', persona: 'Hỏi về ngân sách, hoàn vốn, con số cụ thể.' }] },
];

export default function RoomsPage() {
  const { tr } = useApp();
  const router = useRouter();
  const [rooms, setRooms] = useState<R[] | null>(null);
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState(PRESETS[0].topic);
  const [agents, setAgents] = useState<A[]>(PRESETS[0].agents);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<{ rooms: R[] }>('/api/rooms').then((d) => setRooms(d.rooms)).catch((e) => setErr(String(e?.message || e)));
  }, []);
  useEffect(load, [load]);

  const create = async () => {
    setErr('');
    setBusy(true);
    try {
      const d = await api<{ id: string }>('/api/rooms', { body: { title: title.trim() || topic.slice(0, 60) || 'Phòng mới', topic, agents: agents.filter((a) => a.name.trim()) } });
      router.push(`/rooms/${d.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };
  const upd = (i: number, k: keyof A, v: string) => setAgents((l) => l.map((a, j) => (j === i ? { ...a, [k]: v } : a)));

  return (
    <Page title={tr('Phòng AI', 'AI rooms')} subtitle={tr('Nhiều AI tranh luận với nhau về một chủ đề. Mời bạn bè vào xem và nói chuyện cùng bằng liên kết; chủ phòng có toàn quyền quản lý.', 'Several AIs debate a topic. Invite friends by link to watch and join in; the owner has full control.')}>
      <ErrorNote>{err}</ErrorNote>
      <Section title={tr('Tạo phòng mới', 'New room')}>
        <div className="mb-3 flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button key={p.label} className="chip" onClick={() => { setTopic(p.topic); setAgents(p.agents); }}>{p.label}</button>
          ))}
        </div>
        <div className="space-y-3">
          <input className="input w-full" maxLength={80} placeholder={tr('Tên phòng (tùy chọn)', 'Room name (optional)')} value={title} onChange={(e) => setTitle(e.target.value)} />
          <textarea className="input h-20 w-full" maxLength={400} placeholder={tr('Chủ đề tranh luận', 'Debate topic')} value={topic} onChange={(e) => setTopic(e.target.value)} />
          {agents.map((a, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[160px_1fr_auto]">
              <input className="input" maxLength={30} placeholder={tr('Tên AI', 'AI name')} value={a.name} onChange={(e) => upd(i, 'name', e.target.value)} />
              <input className="input" maxLength={400} placeholder={tr('Tính cách / lập trường', 'Personality / stance')} value={a.persona} onChange={(e) => upd(i, 'persona', e.target.value)} />
              <button className="icon-btn" disabled={agents.length <= 2} onClick={() => setAgents((l) => l.filter((_, j) => j !== i))} aria-label={tr('Xóa AI', 'Remove AI')}><Trash2 size={15} /></button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-ghost" disabled={agents.length >= 5} onClick={() => setAgents((l) => [...l, { name: '', persona: '' }])}><Plus size={14} /> {tr('Thêm AI', 'Add AI')}</button>
            <button className="btn btn-primary" disabled={busy || !topic.trim() || agents.filter((a) => a.name.trim()).length < 2} onClick={create}>{busy && <Spinner />} {tr('Tạo phòng', 'Create room')}</button>
          </div>
        </div>
      </Section>
      <Section title={tr('Phòng của bạn', 'Your rooms')}>
        {rooms === null ? <Spinner /> : rooms.length === 0 ? <p className="text-sm text-muted">{tr('Chưa có phòng nào.', 'No rooms yet.')}</p> : (
          <ul className="space-y-1.5">
            {rooms.map((r) => (
              <li key={r.id}>
                <Link href={`/rooms/${r.id}`} className="flex items-center gap-3 rounded-md bg-surface2 px-3 py-2 text-sm hover:bg-line">
                  <span className="min-w-0 flex-1 truncate">{r.title}</span>
                  <span className="shrink-0 text-xs text-muted">{r.mine ? tr('Chủ phòng', 'Owner') : tr('Thành viên', 'Member')} · {r.agents} AI · <Users size={11} className="inline" /> {r.people}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </Page>
  );
}
