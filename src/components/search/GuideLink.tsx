import { Link } from '../ui/SafeLink';
import { CATEGORY_KO, type GuidePage } from '@/lib/venue-search';

/** 「지역 + 업종」을 쳤을 때 그 안내 쪽으로 가는 줄 — 등록된 가게가 없어도 읽을 글이 있다 */
export default function GuideLink({ guide, onClick, className = '' }: { guide: GuidePage | null; onClick?: () => void; className?: string }) {
  if (!guide) return null;
  return (
    <Link to={guide.path} onClick={onClick} className={`flex min-h-[52px] items-center justify-between gap-3 rounded-xl border-2 border-[#7C3AED] bg-white px-4 py-3 text-left ${className}`}>
      <span className="text-base font-bold leading-snug text-[#111]">📖 {guide.region} {CATEGORY_KO[guide.cat]} 안내 글 보기</span>
      <span aria-hidden="true" className="text-lg font-bold text-[#7C3AED]">→</span>
    </Link>
  );
}
