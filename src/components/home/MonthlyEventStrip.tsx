import { useEffect, useState } from 'react';
import { getEventInfo, getLeader, kstMonth, EVENT_RULES_DEFAULT, type RankRow } from '@/lib/monthly-event';

/**
 * [놀쿨왕 띠 · 대표님 2026-12-06 07:44 · 07:57 「맨위에 · 들어가자마자 보이게 · 입에 잘 붙게 · 자랑하게」]
 *  - 홈 맨 위(제목보다 위). 이름은 누구나 아는 말 「놀쿨왕」 — 쉽고 구체적인 말이 입에 붙는다(『스틱!』).
 *  - 맨 위라도 광고처럼 보이면 안 본다(닐슨 노먼 그룹) → 움직임 없이 「지금 점수 1등」 같은 진짜 정보.
 *  - 숫자는 서버 기준, 못 받으면 이달 기준(가짜 숫자 0). 1등 줄은 높이를 미리 잡아 화면 밀림 0.
 */
export default function MonthlyEventStrip() {
  const [rules, setRules] = useState(EVENT_RULES_DEFAULT);
  const [leader, setLeader] = useState<RankRow | null | undefined>(undefined);
  const { m, last, left } = kstMonth();

  useEffect(() => {
    let alive = true;
    getEventInfo().then((i) => { if (alive && i) setRules(i); });
    getLeader().then((r) => { if (alive) setLeader(r); });
    return () => { alive = false; };
  }, []);

  const go = () => document.getElementById('nc-monthly-elite')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="mb-3 rounded-2xl border border-yellow-300/60 bg-black/40 p-3.5" data-nc-event="nolcool-king-strip">
      <p className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
        <span className="text-[19px] font-black text-yellow-200">👑 이번 달 {m}월 놀쿨왕</span>
        <span className="text-[14px] font-bold text-white/90">
          {left > 0 ? `${m}월 ${last}일 마감 · ${left}일 남았어요` : '오늘 밤 12시 마감이에요'}
        </span>
      </p>
      <p className="mt-1 text-[16px] leading-[1.7] text-white">
        한 달에 딱 1명, <b className="text-yellow-200">점수 1등</b>은 <b>룸 이용권</b>!
        <br />
        가게는 1등이 직접 골라요.
      </p>
      <p className="mt-1 min-h-[27px] text-[15px] font-bold leading-[1.7] text-white">
        {leader === undefined
          ? '지금 1등을 불러오고 있어요…'
          : leader
            ? `지금 점수 1등: ${leader.nickname} · ${leader.score}점`
            : '아직 1등이 없어요. 지금 글 하나면 1등!'}
      </p>
      <p className="mt-0.5 text-[14px] leading-[1.6] text-white/80">
        도전 조건: 글 {rules.min_posts}개 · 댓글 {rules.min_comments}개 · 공유로 {rules.min_share_visits}명 · 친구 {rules.min_friends}명
      </p>
      <button
        type="button"
        onClick={go}
        className="mt-2 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-yellow-300 px-4 text-[16px] font-black text-black transition active:scale-[0.98]"
      >
        나도 놀쿨왕 도전하기 ↓
      </button>
    </div>
  );
}
