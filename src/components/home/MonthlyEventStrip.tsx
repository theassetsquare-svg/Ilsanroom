import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Link } from '../ui/SafeLink';
import { getEventInfo, getLeader, kstMonth, type RankRow } from '@/lib/monthly-event';

/**
 * [놀쿨왕 띠 · 대표님 2026-12-06 07:44 · 07:57 · 08:25 · 08:33 · 08:40 · 08:55]
 *  - 홈 맨 위(제목 위). 한 화면에 메시지 하나(토스 One Thing): 「1등은 룸 이용권 N장」.
 *  - 이월(08:33 · 08:55): 그달 놀쿨왕이 없으면 룸 이용권이 다음 달 1등에게 넘어가 쌓인다 → 넘어온 장수를 한 줄로.
 *  - 놀쿨왕이 없는 달은 글 · 댓글 1개라도 쓴 분 중 2명 양주 추첨(작은 한 줄 — 2등 상품은 1등만큼 끌지 않는다 · NBER).
 *  - 큰 단추 = 바로 글쓰기(포그 행동 모델: 마음 + 쉬움 + 지금 해! 신호) · 규칙은 아래 상자로.
 *  - 휴대폰 한눈에: 글자 15px 이상 · 단추 48px · 어두운 바탕에 흰 글씨 · 움직임 없음 · 1등 줄은 높이를 미리 잡아 화면 밀림 0.
 */
export default function MonthlyEventStrip() {
  const [leader, setLeader] = useState<RankRow | null | undefined>(undefined);
  const [vouchers, setVouchers] = useState(1);
  const { m, last, left } = kstMonth();

  useEffect(() => {
    let alive = true;
    getLeader().then((r) => { if (alive) setLeader(r); });
    getEventInfo().then((i) => { if (alive && i?.vouchers) setVouchers(Math.max(1, Number(i.vouchers))); });
    return () => { alive = false; };
  }, []);

  /* [12-06 12:14 「모든광고에 놀쿨왕도 같이」] 가게 쪽에도 이 띠가 뜬다 — 규칙 상자는 홈에만 있으니 가게 쪽에서는 홈으로(→) */
  const onHome = useLocation().pathname === '/';
  const nav = useNavigate();
  const arrow = onHome ? '↓' : '→';
  const go = () => {
    if (!onHome) { nav('/'); return; }
    document.getElementById('nc-monthly-elite')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="mb-3 rounded-2xl border border-yellow-300/70 bg-black/55 p-3.5" data-nc-event="nolcool-king-strip">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[20px] font-black leading-tight text-white">
          👑 이번 달 {m}월 <span style={{ color: '#FFE066' }}>놀쿨왕</span>
        </p>
        <span className="shrink-0 rounded-full bg-yellow-300 px-2.5 py-1 text-[14px] font-black" style={{ color: '#000' }} title={`${m}월 ${last}일 밤 12시 마감`}>
          {left > 0 ? `D-${left}` : 'D-DAY'}
        </span>
      </div>
      <p className="mt-2 text-[19px] font-black leading-snug text-white">1등은 룸 이용권 {vouchers}장 🎁</p>
      <p className="mt-0.5 text-[15px] leading-[1.6] text-white/90">
        {vouchers > 1 ? `지난달 1등이 없어서 ${vouchers - 1}장이 넘어왔어요 · 가게는 1등이 골라요` : '가게는 1등이 직접 골라요'}
      </p>
      <p className="text-[15px] leading-[1.6] text-white/90">1등이 없으면 댓글 1개만 써도 양주 추첨 🍾</p>
      <button
        type="button"
        onClick={go}
        className="mt-0.5 flex min-h-[44px] w-full items-center text-left text-[15px] font-bold leading-[1.6] text-[#FFE066]"
      >
        {leader === undefined
          ? '지금 1등을 불러오고 있어요…'
          : leader
            ? `지금 1등: ${leader.nickname} · ${leader.score}점 ${arrow}`
            : `아직 1등이 없어요 · 글 하나면 1등! ${arrow}`}
      </button>
      <Link
        to="/community/free?write=true"
        className="mt-1 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-yellow-300 px-4 text-[17px] font-black transition active:scale-[0.98]"
        style={{ color: '#000' }}
      >
        ✍️ 글 쓰고 놀쿨왕 도전하기
      </Link>
    </div>
  );
}
