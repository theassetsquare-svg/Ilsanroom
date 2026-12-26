import { useParams } from 'react-router-dom';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';

import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import Breadcrumb from '@/components/layout/Breadcrumb';
import { getVenuesByCategoryAndRegion } from '@/data/venues';
import type { Venue } from '@/types';

import { CategoryHero, FeaturedVenueCard, BrowseOtherCategories, BottomFinishCounter, ListMidHook, TopPicksMini } from '@/components/venue/CategoryListingEngagement';
import { RelatedMagazine } from '@/components/venue/CategoryExtras';
import ManagerBadge from '@/components/venue/ManagerBadge';


const regionNames: Record<string, string> = {
  gangnam: '강남', hongdae: '홍대', ilsan: '일산', cheongdam: '청담',
};

/** 일산 = scripts/prerender-seo.mjs ILSAN_HUB_TEXT['yojeong:ilsan'] 의 제목 · 설명과 같은 글자 */
const REGION_TEXT: Record<string, { title: string; desc: string; hook: string }> = {
  ilsan: {
    title: '일산 요정 명월관 — 방 15개, 몇 명이면 어느 방에 앉을까',
    desc: '일산 요정을 찾는다면 마두역 쪽 일산명월관부터 보면 된다. 여섯 명이면 좌식 방, 열 명이면 한실, 스무 명이 넘으면 대연회장이다. 철마다 바뀌는 15첩 궁중 상차림과 쉬는 날, 예약할 때 말할 것까지 한 쪽에 모았다.',
    hook: '여섯 명이면 좌식 방, 열 명이면 한실, 스무 명이 넘으면 대연회장이다.',
  },
};

function YojeongCard({ venue, region }: { venue: Venue; region: string }) {
  const hasPerformance = venue.features?.some((f) =>
    f.includes('공연') || f.includes('국악') || f.includes('연주') || f.includes('전통')
  );
  return (
    <Card href={`/yojeong/${region}/${venue.slug}/`}>
      <div className="flex flex-wrap gap-2 mb-3">
        {hasPerformance && (
          <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
            전통 공연
          </span>
        )}
      </div>
      <h3 className="text-lg font-bold text-neon-text mb-1"><ManagerBadge slug={venue.slug} />{venue.nameKo}</h3>
      <div className="mb-2 flex items-center gap-3 text-sm text-neon-text-muted">
        {!venue.nameKo.includes(venue.regionKo) && <span>{venue.regionKo}</span>}
        {venue.dressCode && <span>복장: {venue.dressCode}</span>}
      </div>
      <p className="text-sm text-neon-text-muted line-clamp-2">{venue.shortDescription}</p>
      {venue.atmosphere?.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {venue.atmosphere.slice(0, 3).map((a) => (
            <span key={a} className="text-xs text-amber-600">#{a}</span>
          ))}
        </div>
      )}
    </Card>
  );
}

export default function RegionalYojeongPage() {
  const { region = '' } = useParams<{ region: string }>();
  const regionKo = regionNames[region] || region;
  const own = REGION_TEXT[region];
  // [2026-12-27] 제목 · 설명은 프리렌더(ILSAN_HUB_TEXT)가 주인이다 — 여기 글자는 그 값을 못 읽을 때만 쓰이므로 같은 글자로 둔다(그린 뒤 제목이 달라지면 구글 제목 링크가 갈린다)
  useDocumentMeta(own?.title || `${regionKo} 요정 — 자리와 상차림 안내`, own?.desc || `${regionKo} 요정의 위치와 여는 시간, 상차림, 방 크기를 모았습니다.`);
  const yojeongs = getVenuesByCategoryAndRegion('yojeong', region);
  const featured = yojeongs.find(v => v.isPremium) || yojeongs[0];

  return (
    <div className="bg-neon-bg">
      <section className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
        <Breadcrumb items={[{ label: '요정', href: '/yojeong' }, { label: regionKo }]} />
      </section>

      {/* Category Hero */}
      <section className="mx-auto max-w-[1200px] px-4 pb-6 sm:px-6">
        <CategoryHero
          emoji="🏮"
          title={own?.title || `${regionKo} 요정`}
          hook={own?.hook || `${regionKo} 요정의 위치와 상차림, 방 크기를 모았다.`}
          venueCount={yojeongs.length}
          gradient="from-emerald-600 via-teal-700 to-cyan-800"
          accentColor="emerald"
        />
      </section>

      {/* Featured #1 */}
      {featured && (
        <section className="mx-auto max-w-[1200px] px-4 pb-6 sm:px-6">
          <FeaturedVenueCard
            venue={featured}
            href={`/yojeong/${region}/${featured.slug}/`}
            accentColor="emerald"
            categoryLabel={`${regionKo} 요정`}
          />
        </section>
      )}

      <section className="mx-auto max-w-[1200px] px-4 pb-8 sm:px-6">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {yojeongs.map((venue, idx) => {
            const elements = [];
            if (idx > 0 && idx % 12 === 0) {
              elements.push(<TopPicksMini key={`top-${idx}`} venues={yojeongs} hrefPattern={`/yojeong/${region}/{slug}/`} accentColor="emerald" />);
            } else if (idx > 0 && idx % 6 === 0) {
              elements.push(<ListMidHook key={`hook-${idx}`} index={Math.floor(idx / 6) - 1} />);
            }
            elements.push(<YojeongCard key={venue.id} venue={venue} region={region} />);
            return elements;
          })}
        </div>
        {yojeongs.length === 0 && (
          <p className="py-20 text-center text-neon-text-muted">{regionKo} 일대에 등록된 매장이 없습니다.</p>
        )}
      </section>

      {/* [2026-12-27] 「요정이란 어떤 곳?」 · 「코스 요리 살펴보기」(8-10첩 · 12첩 · 귀빈 코스) 두 칸을 뺐다 — 근거 자료가 없는 말이고, 가게 자료(15첩)와도 어긋났다. 본문은 프리렌더 글(SsrArticle)이 맡는다. */}
      <section className="mx-auto max-w-[1200px] px-4 pb-20 sm:px-6 space-y-8">
        <RelatedMagazine category="yojeong" region={regionKo} />
        <BrowseOtherCategories currentPath="/yojeong" />
        <BottomFinishCounter baseCount={65} />
      </section>
    </div>
  );
}
