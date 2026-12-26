import { Link } from '../ui/SafeLink';
import { lazy, Suspense, useEffect, useState, useMemo, startTransition } from 'react';
import Breadcrumb from '@/components/layout/Breadcrumb';
import VenueHero from '@/components/venue/VenueHero';
import StickyPhoneBar from '@/components/venue/StickyPhoneBar';
import VenueDetailTabs from '@/components/venue/VenueDetailTabs';
import VenueGallery from '@/components/venue/VenueGallery';
import Card from '@/components/ui/Card';
import ShareButtons from '@/components/interactive/ShareButtons';
import { MidContentHook } from '@/components/engagement/ReadingEngagement';
import RelatedVenues30 from '@/components/venue/RelatedVenues30';
import InlineJoinCard from '@/components/member/JoinCard'; // [놀쿨11-5] 동의를 거치는 가입 카드
import RelatedMagazineForVenue from '@/components/venue/RelatedMagazineForVenue';
import LiveStats from '@/components/live/LiveStats';
import VenueLivePulse from '@/components/venue/VenueLivePulse';
import MonthlyEventStrip from '@/components/home/MonthlyEventStrip'; // [12-06 12:14] 가게 쪽에도 놀쿨왕 띠
import type { Venue } from '@/types';
import { useRecentVenues } from '@/hooks/useRecentVenues';
import { useFavorites } from '@/hooks/useFavorites';
import { getVenueBySlug } from '@/data/venues';
import { isAdVenue, isPageOnlyAd, regionLabel } from '@/lib/venue-order';
import { OWN_TEXT } from '@/lib/venue-own-text';
import OwnTextVenue from '@/components/venue/OwnTextVenue';
import { pageCardOf, pageCardAlt, pageKey } from '@/lib/venue-file-ver'; // [놀쿨61-1] 쪽 카드 표 — 가게 쪽에 다른 가게(명단 광고주)의 광고 카드가 걸린 쪽(장안동호빠 빵빵·플렉스 = 큐브 카드)
import { trackEvent } from '@/lib/visitor-tracker'; // [상위89-1] 「입점 문의」 한 줄 누름 셈
import NC_ROSTER from '@/data/advertisers.nolcool.json'; // [놀쿨70-1] 카드 그림 설명(alt)에 명단의 닉네임·번호를 쓰는 쪽(altFull · 일산룸 쪽) — 프리렌더 withPageCard 와 같은 줄을 찾는다
import ManagerBadge from '@/components/venue/ManagerBadge';

const VenueSeoContent = lazy(() => import('@/components/venue/VenueSeoContent'));
const VenueReportModal = lazy(() => import('@/components/venue/VenueReportModal'));

interface FAQ {
  question: string;
  answer: string;
}

interface VenueDetailPageProps {
  venue: Venue;
  categoryLabel: string;
  categoryPath: string;
  regionKo: string;
  regionPath: string;
  detailPath: string;
  /** 그 가게만의 문답(확인된 사실) — 없으면 비운다. 업종마다 돌려 쓰던 질문 여덟 개는 뺐다(2026-12-27 · 확인 안 된 답) */
  faqs?: FAQ[];
  related: Venue[];
  relatedHrefFn: (v: Venue) => string;
  extraContent?: React.ReactNode;
  topContent?: React.ReactNode;
}


export default function VenueDetailPage({
  venue,
  categoryLabel,
  categoryPath,
  regionKo,
  regionPath,
  detailPath,
  faqs = [],
  related,
  relatedHrefFn,
  extraContent,
  topContent,
}: VenueDetailPageProps) {
  // 업소 상세페이지: 전화바와 겹치는 하단 engagement 요소 숨기기
  useEffect(() => {
    document.body.classList.add('venue-detail-page');
    return () => { document.body.classList.remove('venue-detail-page'); };
  }, []);

  // 시즌157A — 최근 본 venue 영구 바에 push (Zillow·Coupang recently-viewed)
  const { push: pushRecent } = useRecentVenues();
  useEffect(() => {
    pushRecent({
      path: detailPath,
      nameKo: venue.nameKo,
      category: venue.category,
      regionKo: venue.regionKo,
      slug: venue.slug,
    });
  }, [detailPath, venue.nameKo, venue.category, venue.regionKo, venue.slug, pushRecent]);

  // 찜 — 상세페이지에서 저장 → SavedVenuesBar로 사이트 전역 재노출(재방문 동선). localStorage·0 PII.
  const { isFavorite, toggleFavorite } = useFavorites();
  const saved = isFavorite(venue.id);
  // 파트4 S2a③ — ⭐ 클릭 순간에만 인라인 가입 카드 노출 (팝업 아님, 로그인 상태면 카드 자체가 null)
  const [favTouched, setFavTouched] = useState(false);

  // "지금 N명 보는 중" — 시드 기반 가짜 카운터 제거 (놀쿨 신뢰 규칙).
  // VenueLivePulse 자체가 null 컴포넌트라 0을 넘겨도 무시됨.
  const viewingNow = 0;

  // 시즌64 — 폐업/오정보 신고 모달
  const [reportOpen, setReportOpen] = useState(false);

  // 비슷한 업소 — 동적 hook text
  const relatedHookText = useMemo(() => {
    const hooks = [
      '같은 업종의 다른 가게',
      '같은 지역의 다른 가게',
      '같은 업종·지역의 다른 가게',
    ];
    const hash = venue.slug.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    return hooks[hash % hooks.length];
  }, [venue.slug]);

  // [놀쿨61-1] 쪽 카드(PAGE_CARD · kind 'ad')가 있는 가게 쪽 — 첫 그림·「광고」 표시를 프리렌더(withPageCard: og:image · heroAd)와 같게 한다(담당 줄은 그대로 — 그 가게의 담당이 아니다)
  const pageCard = pageCardOf(detailPath);
  const heroCard = pageCard && pageCard.kind === 'ad' ? pageCard : null;
  // [놀쿨70-1] 이 쪽이 적힌 명단 줄(프리렌더 withPageCard 와 같은 찾기) — altFull 인 카드는 alt 에 가게 이름·닉네임·번호(pageCardAlt 한 곳)
  const heroAdRow = heroCard ? (NC_ROSTER as { advertisers: { shop: string; nickname: string; phone: string; pages: string[] }[] }).advertisers.find((a) => a.pages.some((p) => pageKey(p) === pageKey(detailPath))) : undefined;

  // [상위89-1 · 2026-12-13] 「입점 문의」 한 줄(제목 아래 · 맨 아래)을 누르면 바닥글 문의 띠로 내려간다 — 어느 자리에서 눌렀는지 센다
  const goOwnerInquiry = (from: 'venue_top' | 'venue_bottom') => {
    trackEvent('inquiry_click', { from });
    document.getElementById('owner-inquiry')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  // 사람이 확인해 따로 쓴 글이 있는 가게(폐업 포함) — 틀 문장 · 예약 칸 없이 그 글만
  const own = OWN_TEXT[venue.slug];
  if (own) {
    return (
      <OwnTextVenue venue={venue} own={own} categoryLabel={categoryLabel} categoryPath={categoryPath} regionKo={regionKo} regionPath={regionPath} />
    );
  }

  return (
    <div className="bg-neon-bg">
      {/* JSON-LD (NightClub/BarOrPub + BreadcrumbList + FAQPage) is emitted by SSR prerender-seo.mjs.
          Runtime React duplicate removed 2026-05-19 to fix Google Rich Results "FAQPage 입력란이 중복되었습니다" error. */}

      {/* ═══ 1. Breadcrumb ═══ */}
      <section className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6">
        <Breadcrumb items={[
          { label: categoryLabel, href: categoryPath },
          ...(venue.nameKo.includes(regionKo) ? [] : [{ label: regionKo, href: regionPath }]),
          { label: venue.nameKo },
        ]} />
      </section>

      {/* ═══ 2. Hero ═══ */}
      <VenueHero
        name={venue.nameKo}
        staffNickname={venue.staffNickname}
        isAd={isAdVenue(venue) || isPageOnlyAd(venue) || !!heroCard}
        category={venue.category}
        regionLabel={regionLabel(venue)}
        slug={venue.slug}
        cardFile={heroCard ? heroCard.file : undefined}
        cardAlt={heroCard ? pageCardAlt(heroCard, heroAdRow) : undefined}
      />

      {/* [상위89-1 · 2026-12-13] 가게를 운영하는 분의 길 — 제목 바로 아래 작은 한 줄(길 걷기 ⑥ · 지도 서비스의 「이 가게의 주인이신가요?」 자리).
          예약담당이 걸린 쪽에는 두지 않는다(그 쪽은 손님이 담당에게 가는 길이 먼저다). 주소(#)는 바꾸지 않고 바닥글 문의 띠로 내려간다 */}
      {!(isAdVenue(venue) || isPageOnlyAd(venue) || !!heroCard) && (
        <div className="mx-auto max-w-[1200px] px-4 pt-2 sm:px-6">
          <button
            type="button"
            data-owner-inquiry="top"
            onClick={() => goOwnerInquiry('venue_top')}
            className="text-sm underline underline-offset-4"
            style={{ minHeight: 48, padding: '10px 0', color: '#6D28D9', lineHeight: 1.6, textAlign: 'left' }}
          >
            이 가게를 운영하시나요? 입점 문의
          </button>
        </div>
      )}

      {/* [놀쿨12-2 · 13:18-4] 같은 가게 둘째 쪽 — 주소는 그대로 두고 같은 가게임을 밝혀 본 쪽으로 잇는다(목록·숫자에는 본 쪽만) */}
      {venue.sameAs && !topContent && (() => {
        const main = getVenueBySlug(venue.sameAs!);
        if (!main) return null;
        const mainHref = relatedHrefFn(main);
        return (
          <section className="mx-auto max-w-[1200px] px-4 pt-4 sm:px-6" data-same-as={venue.sameAs}>
            <Link to={mainHref} className="block rounded-2xl border border-[#111] bg-white p-4" style={{ minHeight: 48 }}>
              <p className="text-sm font-bold text-[#111]">같은 가게 안내 — <ManagerBadge slug={main.slug} />{main.nameKo} 쪽에서 이어서 보기 →</p>
              {venue.sameAsNote && <p className="mt-1 text-xs text-[#444]">{venue.sameAsNote}</p>}
            </Link>
          </section>
        );
      })()}

      {/* ═══ 3. 라이브 펄스 — 보는중/조회/찜 회전 메시지 ═══ */}
      <div className="mx-auto max-w-[1200px] px-4 pt-3 sm:px-6">
        <VenueLivePulse slug={venue.slug} isPremium={venue.isPremium} initialViewing={viewingNow} />
      </div>

      {/* ═══ 4. 한눈 요약 — 모바일 첫 화면에서 "왜 이 가게인가" 즉시 전달 (첫인상 이탈 방지) ═══ */}
      {(venue.features.length > 0 || venue.shortDescription) && (
        <section className="mx-auto max-w-[1200px] px-4 pt-4 sm:px-6">
          {venue.features.length > 0 && (
            /* 파트2 — 칩(버튼 외형)이 dead click을 유발(Clarity 실측) → 정보는 유지하고 버튼 모양만 제거 */
            <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1">
              {venue.features.slice(0, 4).map((f, i) => (
                <span key={f} className="inline-flex items-center text-sm font-bold text-[#7C3AED]">
                  {i > 0 && <span className="mr-2 text-[#C9BFF5]" aria-hidden="true">·</span>}
                  {f}
                </span>
              ))}
            </div>
          )}
          {venue.shortDescription && (
            <p className="text-[15px] leading-relaxed text-neon-text">
              {venue.shortDescription}
            </p>
          )}
          <button
            type="button"
            onClick={() => startTransition(() => { toggleFavorite(venue.id); setFavTouched(true); })} /* [놀쿨12-2 · INP] 찜 뒤 가입 카드·찜 막대 다시 그리기는 급하지 않은 갱신으로 */
            aria-pressed={saved}
            aria-label={saved ? `${venue.nameKo} 찜 해제` : `${venue.nameKo} 찜하기`}
            className={`mt-3 inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-bold transition ${
              saved
                ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                : 'border-[#E9E5FF] bg-white text-[#7C3AED] active:bg-[#F3F0FF]'
            }`}
            style={{ minHeight: 48 }}
          >
            <svg className="h-4 w-4" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
            {saved ? '찜한 곳 — 나중에 다시 보기' : '찜하기'}
          </button>
          {saved && (
            <Link to="/my/favorites" className="mt-2 ml-2 inline-flex items-center text-xs font-bold text-[#6D28D9]" style={{ minHeight: 48 }}>
              ⭐ 내 단골 목록 보기 →
            </Link>
          )}
          {favTouched && (
            <div className="mt-3">
              <InlineJoinCard context="favorite" />
            </div>
          )}
        </section>
      )}

      {/* [놀쿨왕 · 대표님 2026-12-06 12:14 「모든광고에 놀쿨왕도 같이」 · 12:22 「광고는 전부 놀쿨 메인사이트 페이지」]
          광고로 들어오는 가게 쪽에도 홈과 같은 놀쿨왕 띠 — 구글애즈 공식 「광고에 쓴 행사는 도착 쪽에도」(support.google.com/adwords/answer/6167131).
          가게 쪽 바탕은 밝아서(#F5F5F5) 검은 틀로 흰 · 노란 글자 대비를 지킨다. */}
      <section className="mx-auto max-w-[1200px] px-4 pt-4 sm:px-6" data-nc-king-venue>
        <div className="rounded-2xl bg-[#111]"><MonthlyEventStrip /></div>
      </section>


      {/* [놀쿨12-2 · 13:18-11 「네이버처럼 가게 쪽 — 찾아가는 길」] 주소·가까운 역을 글자로(지도 넣지 않는 규칙 · 가게 장부 주소) */}
      {venue.address && (
        <section className="mx-auto max-w-[1200px] px-4 pt-6 sm:px-6" data-venue-directions>
          <h2 className="text-lg font-bold text-neon-text">찾아가는 길</h2>
          <p className="mt-1 text-[15px] text-neon-text">{venue.address}</p>
          {venue.nearbyStation && <p className="mt-1 text-sm text-[#444]">가까운 역: {venue.nearbyStation.replace(/역$/, '')}역</p>}
        </section>
      )}

      {/* Top Content — 히어로 바로 아래 */}
      {topContent && (
        <section className="mx-auto max-w-[1200px] px-4 pt-8 sm:px-6">
          {topContent}
        </section>
      )}

      {/* ═══ 5. Venue Photo Gallery (moved up before tabs) ═══ */}
      <section className="mx-auto max-w-[1200px] px-4 pt-8 sm:px-6">
        <VenueGallery slug={venue.slug} name={venue.nameKo} />
      </section>

      {/* ═══ 6. 8-Tab Content ═══ */}
      <section className="mx-auto max-w-[1200px] px-4 pt-8 sm:px-6">
        <VenueDetailTabs venue={venue} faqs={faqs} categoryLabel={categoryLabel} />
      </section>

      {/* ═══ 7. Mid-content hook divider ═══ */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <MidContentHook seed={venue.slug} variant={3} />
      </section>

      {/* ═══ 8. SEO Content — 모든 업소에 자동 1000자+ 고유 콘텐츠 ═══ */}
      <section className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
        <Suspense fallback={null}>
          <VenueSeoContent venue={venue} />
        </Suspense>
      </section>

      {/* Extra Content (e.g. 일산명월관 전용 2000자 SEO) */}
      {extraContent && (
        <section className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
          {extraContent}
        </section>
      )}

      {/* [12-11] 본문 끝 표시 — 여기가 화면에 들어오면 끝까지읽기(scroll_100) */}
      <div data-read-end aria-hidden="true" />

      {/* ═══ 9. Share — 바이럴 루프 (읽은 뒤에 공유) ═══ */}
      <section className="mx-auto max-w-[1200px] px-4 pt-2 pb-4 sm:px-6">
        <div className="rounded-2xl bg-gradient-to-r from-[#F3F0FF] to-white border border-[#E9E5FF] p-4">
          <p className="text-center text-xs font-bold text-[#7C3AED] mb-2">함께 갈 사람에게 이 가게를 보내세요</p>
          <ShareButtons
            title={venue.nameKo}
            description={venue.shortDescription || venue.description.slice(0, 80)}
          />
        </div>
      </section>

      {/* ═══ 10. 첫 방문 가이드 ═══ */}
      <section className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
        <Link to="/guide" className="block rounded-2xl border border-neon-gold/30 bg-neon-gold/5 p-5 transition hover:border-neon-gold/50 card-hover">
          <div className="flex items-center gap-3">
            <span className="text-2xl">{'\uD83D\uDCD6'}</span>
            <div>
              <p className="text-sm font-bold text-neon-text">처음 방문이세요?</p>
              <p className="text-xs text-neon-text-muted">복장, 예산, 매너 — 첫 방문 완벽 가이드 보기</p>
            </div>
          </div>
        </Link>
      </section>

      {/* ═══ 10-b. 관련 매거진 — 본문 키워드 기반 자동 cross-link (역방향) ═══ */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <RelatedMagazineForVenue venue={venue} />
      </section>

      {/* ═══ 10-c. 다음 읽을거리 — 커뮤니티 (재방문 레버: 후기·Q&A 내부링크, fetch 0·가짜 0) ═══ */}
      <section className="mx-auto max-w-[1200px] px-4 pt-6 sm:px-6">
        <div className="rounded-2xl border border-[#E9E5FF] bg-gradient-to-r from-[#F7F5FF] to-white p-4">
          <p className="text-sm font-bold text-neon-text">놀쿨 커뮤니티 후기·질문 게시판</p>
          <p className="mt-0.5 text-xs text-neon-text-muted mb-3">다녀왔다면 후기를 남기고, 궁금한 건 물어보세요</p>
          <div className="grid grid-cols-3 gap-2">
            <Link to="/community/reviews" className="flex flex-col items-center gap-1 rounded-xl border border-[#E9E5FF] bg-white py-3 text-center active:scale-[0.97] transition" style={{ minHeight: 64 }}>
              <span className="text-lg">{'\uD83D\uDCDD'}</span>
              <span className="text-[11px] font-bold text-neon-text leading-tight">후기 보기</span>
            </Link>
            <Link to="/community/qna" className="flex flex-col items-center gap-1 rounded-xl border border-[#E9E5FF] bg-white py-3 text-center active:scale-[0.97] transition" style={{ minHeight: 64 }}>
              <span className="text-lg">{'\u2753'}</span>
              <span className="text-[11px] font-bold text-neon-text leading-tight">처음인데 물어보기</span>
            </Link>
            <Link to="/community" className="flex flex-col items-center gap-1 rounded-xl border border-[#E9E5FF] bg-white py-3 text-center active:scale-[0.97] transition" style={{ minHeight: 64 }}>
              <span className="text-lg">{'\uD83D\uDCAC'}</span>
              <span className="text-[11px] font-bold text-neon-text leading-tight">지금 올라온 글</span>
            </Link>
          </div>
        </div>
      </section>

      {/* ═══ 11. 30개 추천 카드 (비교 늪) ═══ */}
      <RelatedVenues30 venue={venue} />

      {/* ═══ 11-b. 실시간 현황 ═══ */}
      <section className="mx-auto max-w-[1200px] px-4 pb-6 sm:px-6">
        <LiveStats />
      </section>

      {/* ═══ 12. 숨은 명소 ═══ */}
      <section className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
        <Link to="/hidden" className="block rounded-2xl border border-neon-accent/30 bg-neon-accent/5 p-5 transition hover:border-neon-accent/50 card-hover">
          <div className="flex items-center gap-3">
            <span className="text-2xl">{'\uD83D\uDC8E'}</span>
            <div>
              <p className="text-sm font-bold text-neon-text">숨은 명소 보기</p>
              <p className="text-xs text-neon-text-muted">놀쿨이 골라 둔 덜 알려진 가게를 소개합니다</p>
            </div>
          </div>
        </Link>
      </section>


      {/* ═══ 13. 폐업/오정보 신고 — 작고 눈에 띄지 않게 (시즌64) ═══ */}
      <section className="mx-auto max-w-[1200px] px-4 pb-8 sm:px-6">
        <div className="text-center">
          {/* 가게를 운영하는 분이 문의 띠(바닥글)로 바로 가게 — 주소(#)는 바꾸지 않는다 (2026-12-13 길 걷기) */}
          <div>
            <button
              type="button"
              onClick={() => goOwnerInquiry('venue_bottom')}
              className="text-base underline underline-offset-4"
              style={{ minHeight: 44, padding: '8px 12px', color: '#7C3AED', lineHeight: 1.7 }}
            >
              이 가게를 운영하시나요? 입점 문의
            </button>
          </div>
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="text-[11px] text-[#999] underline-offset-2 hover:text-[#666] hover:underline"
            style={{ minHeight: 44, padding: '8px 12px' }}
          >
            이 업소 폐업이거나 정보가 잘못됐나요? 신고
          </button>
        </div>
      </section>

      {/* 일산명월관요정 — 일산요정 정보 가이드로 역방향 내부링크 (양방향 연결) · 하단 고정 전화 바(번호만)는 틀의 PageAdBar 가 명단 쪽에 띄운다([놀쿨44-1]) */}
      {venue.slug === 'ilsanmyeongwolgwanyojeong' && (
        <section className="mx-auto max-w-[1200px] px-4 pb-8 sm:px-6">
          <Link to="/guide/ilsan-yojeong" className="block rounded-2xl border border-neon-border bg-neon-surface p-5 transition hover:border-neon-primary/50 card-hover">
            <p className="text-sm font-bold text-neon-text">일산요정 처음이라면 — 유래·위치·예약 가이드</p>
            <p className="mt-1 text-xs text-neon-text-muted">전통 한정식 정찬과 국악 접객 문화, 마두역 인근 위치와 예약 방법을 한 페이지에 정리했다</p>
          </Link>
        </section>
      )}

      {/* ═══ 14. Sticky Phone Bar ═══ */}
      <StickyPhoneBar
        phone={venue.staffPhone}
        staffName={venue.staffNickname}
        venueName={venue.nameKo}
      />

      {/* 신고 모달 — 열렸을 때만 로드 (lazy) */}
      {reportOpen && (
        <Suspense fallback={null}>
          <VenueReportModal
            venueSlug={venue.slug}
            venueName={venue.nameKo}
            onClose={() => setReportOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
