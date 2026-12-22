import { useState, useMemo } from 'react';
import { isAdVenue } from '@/lib/venue-order';
import { useParams } from 'react-router-dom';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';

import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import Breadcrumb from '@/components/layout/Breadcrumb';
import { getVenuesByCategoryAndRegion } from '@/data/venues';
import type { Venue } from '@/types';

import { CategoryHero, FeaturedVenueCard, BrowseOtherCategories, BottomFinishCounter, ListMidHook, TopPicksMini } from '@/components/venue/CategoryListingEngagement';
import { RelatedMagazine } from '@/components/venue/CategoryExtras';
import StickyPhoneBar from '@/components/venue/StickyPhoneBar';
import FirstParaArt from '@/components/seo/FirstParaArt';
import NcH1 from '@/components/seo/NcH1';


const regionNames: Record<string, string> = {
  gangnam: '강남', hongdae: '홍대', itaewon: '이태원', ilsan: '일산',
  cheongdam: '청담', geondae: '건대', nowon: '노원', // [지역 키워드 · 2026-12-13] 노원룸 안내 쪽(가게 0곳)
};

const SIZE_TAGS = [
  { label: '2-4인', min: 2, max: 4 },
  { label: '5-10인', min: 5, max: 10 },
  { label: '10인+', min: 11, max: 999 },
] as const;

const PURPOSE_FILTERS = ['비즈니스 접대용', '친구 모임용'] as const;

function RoomCard({ venue, region }: { venue: Venue; region: string }) {
  const hasBooking = venue.features?.some((f) =>
    f.includes('예약') || f.includes('booking')
  );
  return (
    <Card href={`/rooms/${region}/${venue.slug}/`}>
      <div className="flex flex-wrap gap-2 mb-3">
        {isAdVenue(venue) && <span className="rounded border border-[#111] bg-white px-1.5 py-0.5 text-xs font-bold text-[#111]" data-ad-label>예약담당</span>}
        {hasBooking && (
          <span className="inline-block rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
            예약 가능
          </span>
        )}
      </div>
      <h3 className="text-lg font-bold text-neon-text mb-1">{venue.nameKo}</h3>
      <div className="mb-2 flex items-center gap-3 text-sm text-neon-text-muted">
        {!venue.nameKo.includes(venue.regionKo) && <span>{venue.regionKo}</span>}
        {venue.bestTime && <span>{venue.bestTime}</span>}
      </div>
      <p className="text-sm text-neon-text-muted line-clamp-2">{venue.shortDescription}</p>
      {venue.features?.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {venue.features.slice(0, 3).map((f) => (
            <span key={f} className="text-xs text-teal-600">#{f}</span>
          ))}
        </div>
      )}
    </Card>
  );
}

export default function RegionalRoomsPage() {
  const { region = '' } = useParams<{ region: string }>();
  const regionKo = regionNames[region] || region;
  useDocumentMeta(`${regionKo} 룸 — 4인부터 30인 단체석까지 모아보기`, `${regionKo} 프라이빗 룸 전체 리스트. 인원별 사이즈 4인 소형부터 단체석, 발렌타인 조니워커 양주 라인업, 예약 팁, 분위기 비교. ${regionKo} 룸 정보 한눈에.`);
  const rooms = getVenuesByCategoryAndRegion('room', region);
  const [activePurpose, setActivePurpose] = useState<string | null>(null);
  const featured = rooms.find(v => v.isPremium) || rooms[0];

  const filtered = useMemo(() => {
    if (!activePurpose) return rooms;
    if (activePurpose === '비즈니스 접대용') {
      return rooms.filter((v) =>
        v.atmosphere?.some((a) => a.includes('비즈니스') || a.includes('접대') || a.includes('격식')) ||
        v.tags?.some((t) => t.includes('접대') || t.includes('비즈니스'))
      );
    }
    return rooms.filter((v) =>
      v.atmosphere?.some((a) => a.includes('친구') || a.includes('캐주얼') || a.includes('편한')) ||
      v.tags?.some((t) => t.includes('모임') || t.includes('친구'))
    );
  }, [rooms, activePurpose]);

  // [강남룸 · 2026-12-13] 등록 가게가 0곳인 지역(지금 강남) — 빈 목록 · 0곳 칸 · 거르기 단추를 그리지 않는다.
  //   이 주소의 글은 프리렌더 안내 쪽(scripts/prerender-seo.mjs GANGNAM_ROOM_BODY)이 아래 SsrArticle 자리에 그대로 실린다.
  if (rooms.length === 0) {
    return (
      <div className="bg-neon-bg">
        <section className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
          <Breadcrumb items={[{ label: '룸', href: '/rooms' }, { label: regionKo }]} />
          {/* [7키워드 · 2026-12-20] 가게 0곳 쪽도 화면 h1 하나(프리렌더 제목 글자) — 없으면 그린 뒤 쪽에 h1 0 */}
          <NcH1 className="mt-4 text-2xl font-bold text-neon-text">{regionKo}룸</NcH1>
        </section>
      </div>
    );
  }

  return (
    <div className="bg-neon-bg">
      <section className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
        <Breadcrumb items={[{ label: '룸', href: '/rooms' }, { label: regionKo }]} />
      </section>

      {/* Category Hero */}
      <section className="mx-auto max-w-[1200px] px-4 pb-6 sm:px-6">
        <CategoryHero
          emoji="🚪"
          title={`${regionKo} 룸`}
          hook={`${regionKo}에서 프라이빗한 자리를 찾는다면. 인원과 목적에 맞는 곳을 골라봐.`}
          venueCount={rooms.length}
          gradient="from-rose-600 via-pink-700 to-fuchsia-800"
          accentColor="rose"
        />
      </section>
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6"><FirstParaArt /></div>

      {/* Featured #1 */}
      {featured && (
        <section className="mx-auto max-w-[1200px] px-4 pb-6 sm:px-6">
          <FeaturedVenueCard
            venue={featured}
            href={`/rooms/${region}/${featured.slug}/`}
            accentColor="rose"
            categoryLabel={`${regionKo} 룸`}
          />
        </section>
      )}

      {/* 인원별 안내 */}
      <section className="mx-auto max-w-[1200px] px-4 pb-4 sm:px-6">
        <h2 className="mb-3 text-base font-bold text-neon-text">인원별 안내</h2>
        <div className="grid grid-cols-3 gap-3">
          {SIZE_TAGS.map(({ label, min, max }) => {
            const count = rooms.filter((v) => {
              const cap = parseInt(v.features?.find((f) => /\d+인/.test(f)) || '0', 10);
              return cap >= min && cap <= max;
            }).length;
            return (
              <div key={label} className="rounded-lg border border-neon-border bg-white p-3 text-center">
                <p className="text-lg font-bold text-teal-600">{label}</p>
                <p className="mt-1 text-xs text-neon-text-muted">{count > 0 ? `${count}곳 확인됨` : '정보 준비 중'}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 목적별 필터 */}
      <section className="mx-auto max-w-[1200px] px-4 pb-8 sm:px-6">
        <h2 className="mb-3 text-base font-bold text-neon-text">용도별 탐색</h2>
        <div className="flex gap-2">
          {PURPOSE_FILTERS.map((purpose) => (
            <button
              key={purpose}
              onClick={() => setActivePurpose(activePurpose === purpose ? null : purpose)}
              className={`rounded-full border px-4 py-1.5 text-sm transition-colors ${
                activePurpose === purpose
                  ? 'border-teal-700 bg-teal-700 text-white'
                  : 'border-neon-border bg-white text-neon-text-muted hover:border-teal-300'
              }`}
              style={{ minHeight: 44 }}
            >
              {purpose}
            </button>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-4 pb-8 sm:px-6">
        {activePurpose && (
          <p className="mb-4 text-sm text-neon-text-muted">
            &quot;{activePurpose}&quot; 필터 적용 - {filtered.length}곳
          </p>
        )}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((venue, idx) => {
            const elements = [];
            if (idx > 0 && idx % 12 === 0) {
              elements.push(<TopPicksMini key={`top-${idx}`} venues={rooms} hrefPattern={`/rooms/${region}/{slug}/`} accentColor="rose" />);
            } else if (idx > 0 && idx % 6 === 0) {
              elements.push(<ListMidHook key={`hook-${idx}`} index={Math.floor(idx / 6) - 1} />);
            }
            elements.push(<RoomCard key={venue.id} venue={venue} region={region} />);
            return elements;
          })}
        </div>
        {filtered.length === 0 && (
          <p className="py-20 text-center text-neon-text-muted">
            {activePurpose
              ? `${regionKo}에서 "${activePurpose}" 조건에 해당하는 프라이빗 공간이 없습니다.`
              : `${regionKo} 동네에 등록된 프라이빗 공간이 없습니다.`}
          </p>
        )}
      </section>

      <section className="mx-auto max-w-[1200px] px-4 pb-20 sm:px-6 space-y-8">
        <RelatedMagazine category="room" region={regionKo} />
        <BrowseOtherCategories currentPath="/rooms" />
        <BottomFinishCounter baseCount={72} />
      </section>

      {/* [놀쿨44-1] 일산 룸 쪽 = 광고문의(번호·전화바 0) — 광고문의 카드는 프리렌더 본문(끌어안은 글) 안에 있다 */}
    </div>
  );
}
