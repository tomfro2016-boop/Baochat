'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, Brain, Gift, LayoutGrid, Lock, Snowflake, TreePine, Type } from 'lucide-react';
import { Page } from '@/components/ui';
import { useApp } from '@/components/Providers';
import { getNoelPref, noelState, NOEL_EVENT, setNoelPref, splitDuration, readBest } from '@/lib/client/noel';
import { CatchGame, MemoryGame, QuizGame, TapGame, TreeGame, WordGame } from '@/components/noel/NoelGames';

type G = { id: string; name: string; desc: string; icon: typeof Gift; el: () => React.ReactElement; best?: string };
const GAMES: G[] = [
  { id: 'catch', name: 'Bắt quà', desc: 'Điều khiển giỏ để bắt quà và sao rơi, tránh than đen. 30 giây.', icon: Gift, el: () => <CatchGame />, best: 'catch' },
  { id: 'memory', name: 'Ghép cặp Noel', desc: 'Lật thẻ tìm các cặp giống nhau với ít lượt nhất.', icon: LayoutGrid, el: () => <MemoryGame />, best: 'memory' },
  { id: 'tap', name: 'Hái bông tuyết', desc: 'Chạm nhanh vào bông tuyết và hộp quà vừa hiện ra.', icon: Snowflake, el: () => <TapGame />, best: 'tap' },
  { id: 'quiz', name: 'Đố vui Noel', desc: '8 câu hỏi về lễ Giáng sinh trên khắp thế giới.', icon: Brain, el: () => <QuizGame />, best: 'quiz' },
  { id: 'word', name: 'Xếp chữ', desc: 'Sắp lại các chữ cái thành từ tiếng Anh về Noel.', icon: Type, el: () => <WordGame />, best: 'word' },
  { id: 'tree', name: 'Trang trí cây thông', desc: 'Gắn bóng, đèn và sao rồi tải ảnh cây thông của bạn.', icon: TreePine, el: () => <TreeGame /> },
];

function Box({ n, l }: { n: number; l: string }) {
  return <div className="min-w-[4.2rem] rounded-xl border border-line bg-surface px-3 py-2 text-center"><p className="font-mono text-2xl tabular-nums">{String(n).padStart(2, '0')}</p><p className="text-[10px] uppercase tracking-wider text-muted">{l}</p></div>;
}

export default function NoelPage() {
  const { tr } = useApp();
  const [now, setNow] = useState<number | null>(null);
  const [on, setOn] = useState(false);
  const [game, setGame] = useState<string | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    const sync = () => setOn(getNoelPref());
    sync();
    window.addEventListener(NOEL_EVENT, sync);
    return () => { clearInterval(t); window.removeEventListener(NOEL_EVENT, sync); };
  }, []);

  if (now === null) return <Page title={tr('Sự kiện Noel', 'Christmas event')}><div /></Page>;
  const st = noelState(now);
  const target = st.active ? st.endsAt! : st.opensAt!;
  const d = splitDuration(target - now);
  const cur = GAMES.find((g) => g.id === game);

  return (
    <Page title={tr('Sự kiện Noel', 'Christmas event')} subtitle={tr('Giao diện Noel, trò chơi và đếm ngược. Sự kiện diễn ra từ 1/12 đến hết 13/1.', 'Festive theme, games and a countdown. Runs from Dec 1 to Jan 13.')} wide>
      <div className="card mb-6 p-5">
        <p className="mono-label mb-3">{st.active ? tr('sự kiện đang mở, kết thúc sau', 'event is open, ends in') : tr('sự kiện đang tạm đóng, mở lại sau', 'event is closed, reopens in')}</p>
        <div className="flex flex-wrap gap-2"><Box n={d.d} l={tr('ngày', 'days')} /><Box n={d.h} l={tr('giờ', 'hours')} /><Box n={d.m} l={tr('phút', 'min')} /><Box n={d.s} l={tr('giây', 'sec')} /></div>
        <p className="mt-3 text-xs text-muted">{st.active ? tr('Sự kiện khép lại vào cuối ngày 13/1 rồi tạm đóng cho đến 1/12 năm sau.', 'The event ends at the end of Jan 13, then closes until Dec 1 next year.') : tr('Sự kiện tạm đóng. Giao diện Noel và trò chơi sẽ mở lại vào ngày 1/12.', 'The event is closed. The theme and games reopen on Dec 1.')}</p>

        {st.active ? (
          <button role="switch" aria-checked={on} onClick={() => setNoelPref(!on)} className="mt-4 flex w-full items-center gap-3 rounded-xl border border-line px-4 py-3 text-left transition-colors hover:bg-surface2 sm:max-w-md">
            <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{tr('Giao diện Noel', 'Christmas theme')}</span><span className="block text-xs text-muted">{tr('Đổi toàn bộ màu sắc sang đỏ-xanh, tuyết rơi và đèn nhấp nháy. Tắt để quay lại giao diện mặc định.', 'Switches to red and green, with falling snow and twinkling lights. Turn off to return to the default.')}</span></span>
            <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? 'bg-primary' : 'bg-line'}`}><span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-150 ${on ? 'translate-x-5' : ''}`} /></span>
          </button>
        ) : (
          <p className="mt-4 inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm text-muted"><Lock size={15} /> {tr('Giao diện Noel và trò chơi đang khóa', 'Theme and games are locked')}</p>
        )}
      </div>

      {st.active && (cur ? (
        <div>
          <button className="btn btn-ghost mb-4" onClick={() => setGame(null)}><ArrowLeft size={15} /> {tr('Tất cả trò chơi', 'All games')}</button>
          <h2 className="font-display mb-3 text-center text-2xl">{cur.name}</h2>
          {cur.el()}
        </div>
      ) : (
        <>
          <h2 className="font-display mb-3 text-xl">{tr('Trò chơi', 'Games')}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {GAMES.map((g) => {
              const b = g.best ? readBest(g.best) : 0;
              return (
                <button key={g.id} onClick={() => setGame(g.id)} className="card flex items-start gap-3 p-4 text-left transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><g.icon size={20} /></span>
                  <span className="min-w-0"><span className="block text-sm font-medium">{g.name}</span><span className="mt-0.5 block text-xs text-muted">{g.desc}</span>{b > 0 && <span className="mt-1 block font-mono text-[11px] text-primary">{g.id === 'memory' ? `${tr('Ít nhất', 'Best')}: ${b} ${tr('lượt', 'moves')}` : `${tr('Kỷ lục', 'Best')}: ${b}`}</span>}</span>
                </button>
              );
            })}
          </div>
        </>
      ))}
    </Page>
  );
}
