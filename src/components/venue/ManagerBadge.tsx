import { hasManagerSlug } from '@/lib/venue-order';

/**
 * [놀쿨 · 대표님 2026-12-27 05:54 「예약담당있는것은 예약담당있다고 적어놔 예약담당 적은것도 있고 않적은것도 있고 왜 그러는거야」]
 * 「예약담당」 표시 — 화면에서는 이 부품 하나만 쓴다(모양 = src/index.css 의 .nc-ad-mark · 프리렌더 글도 같은 class).
 *  - 자리: 가게 이름 바로 앞. 좁은 칸(그림 밑 이름 두 줄)은 block 으로 이름 바로 윗줄.
 *  - 명단 한 곳(src/data/manager-venues.mjs)에 없는 가게면 아무것도 그리지 않는다.
 * 가게 이름을 찍는 칸에 이 부품이 빠지면 scripts/manager-label-gate.mjs 가 빌드를 막는다.
 */
export default function ManagerBadge({ slug, block = false }: { slug?: string | null; block?: boolean }) {
  if (!hasManagerSlug(slug)) return null;
  const mark = <span className="nc-ad-mark" data-ad-label>예약담당</span>;
  return block ? <span className="block leading-none mb-1">{mark}</span> : <>{mark}{' '}</>;
}

/** 표시의 뜻 한 줄 — 목록 차례 설명 옆에 둔다(짧게 · 「광고」 낱말 없이 · 대표님 2026-12-27 06:47 ~ 06:48) */
export function ManagerNote({ className = '' }: { className?: string }) {
  return <p className={`text-xs text-[#333] ${className}`}><span className="nc-ad-mark">예약담당</span> = 협찬 가게</p>;
}
