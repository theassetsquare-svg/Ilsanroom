import { useEffect, useState } from 'react';
import { getLeader, kstMonth, type RankRow } from '@/lib/monthly-event';

/**
 * [놀쿨왕 띠 · 대표님 2026-12-06 07:44 · 07:57 · 08:25 「맨위에 · 입에 잘 붙게 · 휴대폰에서 한눈에」]
 *  - 홈 맨 위(제목 위). 한 화면에 메시지 하나(토스 One Thing): 「1등은 룸 이용권」.
 *  - 휴대폰 한눈에: 제목 · D-day · 핵심 한 줄 · 지금 1등 · 단추만. 도전 조건은 아래 상자에.
 *  - 글자 15px 이상 · 단추 48px(라이트하우스) · 어두운 바탕에 흰 글씨(대비) · 움직임 없음(광고처럼 보이지 않게).
 *  - 1등 줄은 높이를 미리 잡아 화면 밀림 0.
 */
export default function MonthlyEventStrip() {
  const [leader, setLeader] = useState<RankRow | null | undefined>(undefined);
  const { m, last, left } = kstMonth();

  useEffect(() => {
    let alive = true;
    getLeader().then((r) => { if (alive) setLeader(r); });
    return () => { alive = false; };
  }, []);

  const go = () => document.getElementById('nc-monthly-elite')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="mb-3 rounded-2xl border border-yellow-300/70 bg-black/55 p-3.5" data-nc-event="nolcool-king-strip">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[20px] font-black leading-tight text-white">
          👑 이번 달 {m}월 <span className="text-[#FFE066]">놀쿨왕</span>
        </p>
        <span className="shrink-0 rounded-full bg-yellow-300 px-2.5 py-1 text-[14px] font-black text-black" title={`${m}월 ${last}일 밤 12시 마감`}>
          {left > 0 ? `D-${left}` : 'D-DAY'}
        </span>
      </div>
      <p className="mt-2 text-[19px] font-black leading-snug text-white">1등은 룸 이용권 🎁</p>
      <p className="mt-0.5 text-[15px] leading-[1.6] text-white/90">가게는 1등이 직접 골라요 · 한 달에 딱 1명</p>
      <p className="mt-1 min-h-[24px] text-[15px] font-bold leading-[1.6] text-[#FFE066]">
        {leader === undefined
          ? '지금 1등을 불러오고 있어요…'
          : leader
            ? `지금 1등: ${leader.nickname} · ${leader.score}점`
            : '아직 1등이 없어요. 지금 글 하나면 1등!'}
      </p>
      <button
        type="button"
        onClick={go}
        className="mt-2 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-yellow-300 px-4 text-[17px] font-black text-black transition active:scale-[0.98]"
      >
        나도 놀쿨왕 도전하기 ↓
      </button>
    </div>
  );
}
