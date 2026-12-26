/**
 * [대표님 2026-12-11] 커뮤니티 글 숫자가 적을 때 대신 보이는 「놀쿨 실제 활동」 상자.
 * 숫자 출처 = src/data/popularity-scores.json (scripts/popularity-engine.mjs 가 GA4 · 서치콘솔에서 주 1회 집계한 실측값).
 * 지어낸 숫자 · 부풀린 숫자 0. 데이터가 없거나 적으면 상자 자체를 숨긴다.
 */
import { Link } from '../ui/SafeLink';
import { popularity, popularityOrder } from '@/lib/popularity';
import { venues } from '@/data/venues';
import { venuePath } from '@/lib/home-ad-cards';
import ManagerBadge from '@/components/venue/ManagerBadge';

const MIN_VIEWS_TO_SHOW = 100;

const entries = Object.values(popularity.venues || {});
const totalViews = entries.reduce((s, e) => s + (e.views || 0), 0);
const totalPhone = entries.reduce((s, e) => s + (e.phoneClicks || 0), 0);
const weeks = Math.max(1, Math.round((popularity.windowDays || 28) / 7));

const openVenues = venues.filter((v) => v.status !== 'closed_or_unclear' && !v.sameAs);
const top5 = popularityOrder(openVenues)
  .filter((v) => popularity.venues[v.slug]?.ranked)
  .slice(0, 5);

export default function SiteActivityProof() {
  if (!popularity.generatedAt || totalViews < MIN_VIEWS_TO_SHOW) return null;

  return (
    <div className="mt-1" data-activity-proof="real">
      <p className="text-sm font-bold mb-3" style={{ color: '#333' }}>
        최근 {weeks}주 동안 놀쿨에서 일어난 일
      </p>
      <div className="flex items-center justify-center gap-4 sm:gap-8 mb-4 flex-wrap">
        <div className="flex flex-col items-center">
          <span className="text-2xl sm:text-3xl font-black" style={{ color: '#10B981' }}>
            {totalViews.toLocaleString()}번
          </span>
          <span className="text-xs mt-1" style={{ color: '#595959' }}>가게 정보를 본 횟수</span>
        </div>
        {totalPhone > 0 && (
          <>
            <div className="h-8 w-px" style={{ backgroundColor: '#E5E7EB' }} />
            <div className="flex flex-col items-center">
              <span className="text-2xl sm:text-3xl font-black" style={{ color: '#7C3AED' }}>
                {totalPhone.toLocaleString()}번
              </span>
              <span className="text-xs mt-1" style={{ color: '#595959' }}>가게에 전화 건 횟수</span>
            </div>
          </>
        )}
      </div>

      {top5.length > 0 && (
        <div className="text-left rounded-xl bg-white/70 border border-neon-border p-3">
          <p className="text-sm font-bold mb-2" style={{ color: '#111' }}>요즘 사람들이 가장 많이 보는 가게</p>
          <ol className="space-y-1">
            {top5.map((v, i) => (
              <li key={v.slug}>
                <Link
                  to={venuePath(v.category, v.slug, v.region)}
                  className="flex items-center gap-2 rounded-lg px-2 active:bg-violet-50"
                  style={{ minHeight: 44 }}
                >
                  <span className="w-5 text-center text-sm font-black" style={{ color: i < 3 ? '#7C3AED' : '#6b7280' }}>{i + 1}</span>
                  <span className="flex-1 min-w-0 truncate text-[15px] font-medium" style={{ color: '#111' }}><ManagerBadge slug={v.slug} />{v.nameKo}</span>
                  <span className="shrink-0 text-xs" style={{ color: '#595959' }}>{v.regionKo}</span>
                </Link>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-[11px]" style={{ color: '#6b7280' }}>방문 기록으로 매긴 순서입니다.</p>
        </div>
      )}
    </div>
  );
}
