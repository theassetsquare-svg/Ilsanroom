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
import FirstParaArt from '@/components/seo/FirstParaArt';
// [7개 키워드 · 2026-12-13 · 작업지 C2 · C3] 이태원 · 홍대 화면 첫 두 줄(설명 칸과 같은 글 · scripts/prerender-seo.mjs REGIONAL_DESC_ONLY)
const CLUB_HOOK: Record<string, string> = {
  itaewon: '이태원클럽은 음악 장르가 가게마다 또렷해서, 오늘 듣고 싶은 음악 하나만 정하면 고르기 쉬워요. 놀쿨에 실린 여섯 곳을 분위기 · 옷차림 · 처음 갈 때 알아 둘 것으로 나눠 적었어요.',
  hongdae: '홍대클럽은 인디 공연 같은 밤과 EDM으로 뛰는 밤이 한 동네에 같이 있어요. 놀쿨에 실린 버뮤다 · 도깨비 · 메이드 · 퍼시픽 네 곳을 처음 가는 사람 눈으로 견줘 적었어요.',
};


const regionNames: Record<string, string> = {
  gangnam: '강남', hongdae: '홍대', itaewon: '이태원', haeundae: '해운대',
  ilsan: '일산', cheongdam: '청담', paju: '파주', suwon: '수원',
  sinlim: '신림', busan: '부산', daejeon: '대전', geondae: '건대',
};

const GENRE_TAGS = ['EDM', '힙합', '하우스', 'R&B', '라틴', '테크노', '올드스쿨'] as const;

function ClubCard({ venue, href }: { venue: Venue; href: string }) {
  return (
    <Card href={href}>
      <div className="flex flex-wrap gap-2 mb-3">
        {isAdVenue(venue) && <span className="rounded border border-[#111] bg-white px-1.5 py-0.5 text-xs font-bold text-[#111]" data-ad-label>예약담당</span>}
        {venue.tags?.slice(0, 2).map((tag) => (
          <span key={tag} className="inline-block rounded-full bg-purple-100 px-2 py-0.5 text-xs text-purple-700">{tag}</span>
        ))}
      </div>
      <h3 className="text-lg font-bold text-neon-text mb-1">{venue.nameKo}</h3>
      <div className="mb-2 flex items-center gap-3 text-sm text-neon-text-muted">
        {!venue.nameKo.includes(venue.regionKo) && <span>{venue.regionKo}</span>}
        {venue.ageGroup && <span>{venue.ageGroup}</span>}
      </div>
      <p className="text-sm text-neon-text-muted line-clamp-2">{venue.shortDescription}</p>
      {venue.atmosphere?.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {venue.atmosphere.slice(0, 3).map((a) => (
            <span key={a} className="text-xs text-purple-500">#{a}</span>
          ))}
        </div>
      )}
    </Card>
  );
}

export default function RegionalClubsPage() {
  const { region = '' } = useParams<{ region: string }>();
  const regionKo = regionNames[region] || region;
  // 파트2 — SSR(prerender REGIONAL_COPY_OVERRIDE)과 동일 카피로 정합 (CTR 0% 실측 허브 2곳만)
  const metaOverride: Record<string, [string, string]> = {
    daejeon: ['월평동 대전설탕클럽 — 미러볼 12개 도는 지하, 이태원 출신 DJ가 새벽까지 끌어올린다', '월평동 지하 대전설탕클럽 — 게스트 라인업·드레스코드·첫방문 매너를 실측 정보로만 한 페이지에 정리했다. 미러볼 12개 아래, 헛걸음 전에 확인하고 출발하자.'],
    cheongju: ['성안길 청주클럽 슈퍼문 — 드롭 순간 직경 2미터 미러볼이 홀을 뒤덮는다', '성안길 청주클럽 슈퍼문 — 게스트 라인업·드레스코드·부킹 문화·첫방문 매너까지 실측 정보만 모았다. 홍대 DJ 격주 셋에 맞춰 오늘 밤 동선 여기서 정하자.'],
  };
  const [metaTitle, metaDesc] = metaOverride[region] || [`${regionKo} 클럽 — 분위기·드레스코드·영업시간 한눈에`, `${regionKo} EDM·힙합·테크노 클럽 전체 리스트. 분위기 드레스코드 영업시간 비교. 첫방문 코스, 게스트 라인업, 부킹 문화까지 ${regionKo} 나이트라이프 정리.`];
  useDocumentMeta(metaTitle, metaDesc);
  const clubs = getVenuesByCategoryAndRegion('club', region);
  const [selectedGenre, setSelectedGenre] = useState<string | null>(null);
  const featured = clubs.find(v => v.isPremium) || clubs[0];

  const premiumCount = useMemo(() => clubs.filter((v) => v.isPremium).length, [clubs]);

  const filteredClubs = useMemo(() => {
    if (!selectedGenre) return clubs;
    return clubs.filter((v) =>
      v.tags?.some((t) => t.toLowerCase().includes(selectedGenre.toLowerCase())) ||
      v.features?.some((f) => f.toLowerCase().includes(selectedGenre.toLowerCase()))
    );
  }, [clubs, selectedGenre]);

  return (
    <div className="bg-neon-bg">
      <section className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
        <Breadcrumb items={[{ label: '클럽', href: '/clubs' }, { label: regionKo }]} />
      </section>

      {/* Category Hero */}
      <section className="mx-auto max-w-[1200px] px-4 pb-6 sm:px-6">
        <CategoryHero
          emoji="🎵"
          title={`${regionKo} 클럽`}
          hook={CLUB_HOOK[region || ''] || `${regionKo} 지역의 댄스홀과 파티 공간 총정리. 음악 장르, 분위기, 연령대별로 비교해봐.`}
          venueCount={clubs.length}
          gradient="from-violet-600 via-purple-700 to-indigo-800"
          accentColor="violet"
        />
      </section>
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6"><FirstParaArt /></div>

      {/* Featured #1 */}
      {featured && (
        <section className="mx-auto max-w-[1200px] px-4 pb-6 sm:px-6">
          <FeaturedVenueCard
            venue={featured}
            href={`/clubs/${region}/${featured.slug}/`}
            accentColor="violet"
            categoryLabel={`${regionKo} 클럽`}
          />
        </section>
      )}

      {/* 통계 바 */}
      <section className="mx-auto max-w-[1200px] px-4 pb-4 sm:px-6">
        <div className="flex items-center gap-4 rounded-lg border border-neon-border bg-white px-5 py-3">
          <span className="text-sm font-semibold text-neon-text">총 {clubs.length}개</span>
          {premiumCount > 0 && (
            <>
              <span className="h-4 w-px bg-neon-border" />
              <span className="text-sm text-neon-text-muted">추천 <strong className="text-neon-text">{premiumCount}곳</strong></span>
            </>
          )}
        </div>
      </section>

      {/* 인기 장르 섹션 */}
      <section className="mx-auto max-w-[1200px] px-4 pb-4 sm:px-6">
        <h2 className="mb-3 text-base font-bold text-neon-text">이 지역 인기 장르</h2>
        <div className="flex flex-wrap gap-2">
          {GENRE_TAGS.map((genre) => (
            <button
              key={genre}
              onClick={() => setSelectedGenre(selectedGenre === genre ? null : genre)}
              className={`rounded-full border px-3 py-1 text-sm transition-colors ${
                selectedGenre === genre
                  ? 'border-purple-700 bg-purple-700 text-white'
                  : 'border-neon-border bg-white text-neon-text-muted hover:border-purple-300'
              }`}
              style={{ minHeight: 44 }}
            >
              {genre}
            </button>
          ))}
        </div>
      </section>

      {/* 주말 vs 평일 비교 */}
      <section className="mx-auto max-w-[1200px] px-4 pb-8 sm:px-6">
        <div className="rounded-xl border border-neon-border bg-white p-5">
          <h2 className="mb-3 text-base font-bold text-neon-text">주말 vs 평일</h2>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="rounded-lg bg-purple-50 p-3 text-center">
              <p className="font-semibold text-purple-700">금-토 (주말)</p>
              <p className="mt-1 text-neon-text-muted">대형 DJ 이벤트, 높은 에너지</p>
              <p className="mt-1 text-xs text-neon-text-muted">인원 많음 / 드레스코드 엄격</p>
            </div>
            <div className="rounded-lg bg-blue-50 p-3 text-center">
              <p className="font-semibold text-blue-700">일-목 (평일)</p>
              <p className="mt-1 text-neon-text-muted">여유로운 분위기, 테마 나이트</p>
              <p className="mt-1 text-xs text-neon-text-muted">할인 혜택 / 자유로운 복장</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-4 pb-8 sm:px-6">
        {selectedGenre && (
          <p className="mb-4 text-sm text-neon-text-muted">
            &quot;{selectedGenre}&quot; 관련 결과 {filteredClubs.length}건
          </p>
        )}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredClubs.map((venue, idx) => {
            const elements = [];
            if (idx > 0 && idx % 12 === 0) {
              elements.push(<TopPicksMini key={`top-${idx}`} venues={clubs} hrefPattern={`/clubs/${region}/{slug}/`} accentColor="violet" />);
            } else if (idx > 0 && idx % 6 === 0) {
              elements.push(<ListMidHook key={`hook-${idx}`} index={Math.floor(idx / 6) - 1} />);
            }
            elements.push(<ClubCard key={venue.id} venue={venue} href={`/clubs/${region}/${venue.slug}/`} />);
            return elements;
          })}
        </div>
        {filteredClubs.length === 0 && (
          <p className="py-20 text-center text-neon-text-muted">
            {selectedGenre
              ? `${regionKo}에서 "${selectedGenre}" 장르의 댄스홀을 찾지 못했습니다.`
              : `${regionKo} 지역에 등록된 댄스홀이 없습니다.`}
          </p>
        )}
      </section>

      <section className="mx-auto max-w-[1200px] px-4 pb-20 sm:px-6 space-y-8">
        <RelatedMagazine category="club" region={regionKo} />
        <BrowseOtherCategories currentPath="/clubs" />
        <BottomFinishCounter baseCount={88} />
      </section>
    </div>
  );
}
