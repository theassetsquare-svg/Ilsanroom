
import NcH1 from '@/components/seo/NcH1';
import { useState, useEffect, useMemo, memo, lazy, Suspense, startTransition } from 'react';
import { Link } from '../components/ui/SafeLink';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { trackEvent } from '@/lib/visitor-tracker';
import { usePageBlock } from '@/hooks/usePageBlock';
import { VENUES_TOTAL_OPEN, VENUES_BY_CATEGORY } from '@/data/venues-counts';
import { VENUES_TOP4 } from '@/data/venues-top4';
import TopSearchBar from '@/components/home/TopSearchBar'; // [놀쿨11-4] 네이버형 홈 — 상단 검색창(로컬 자동완성 · 외부 호출 0)
import type { Venue } from '@/types';
import { createClient } from '@/lib/supabase';
import JsonLd from '@/components/seo/JsonLd';
import { useFavorites as useFavoritesHook } from '@/hooks/useFavorites';
// [놀쿨86-1 · 대표님 11-22 18:26] 홈 가게 그림 = 광고주 넉 줄 카드만(광고문의 석 줄 카드 0) — 고르는 자리는 home-ad-cards 한 곳
import { homeCardImg } from '@/lib/home-ad-cards';
import HomeAdShowcase from '@/components/home/HomeAdShowcase';
import MonthlyEventStrip from '@/components/home/MonthlyEventStrip'; // [이달의 엘리트 · 대표님 12-06 07:44] 첫 화면 띠 — 작은 고정 글이라 lazy 아님
// 아래로 접힌 무거운 위젯들은 lazy — TBT(메인 스레드 블로킹) 감소가 목적.
// 모두 above-the-fold 아래에 위치 → LCP/FCP 영향 0.
const HomeFeed = lazy(() => import('@/components/community/HomeFeed').then(m => ({ default: m.HomeFeed })));
const MonthlyEventBox = lazy(() => import('@/components/home/MonthlyEventBox'));
const RecentlyUpdatedWidget = lazy(() => import('@/components/widgets/RecentlyUpdatedWidget'));
const LiveStats = lazy(() => import('@/components/live/LiveStats'));
const FreshPostsZone = lazy(() => import('@/components/home/FreshPostsZone'));
const StreakBadge = lazy(() => import('@/components/home/StreakBadge'));
// [놀쿨 첫 화면 속도 · 대표님 2026-12-13 01:01] 매거진 장부(압축 105KB)는 첫 화면 짐에서 뺐다 — 맨 아래 「놀쿨 매거진」 3칸만 쓰므로 한가할 때 따로 받는다
type MagazineTeaser = { id: string; title: string; excerpt: string; date: string; tag: string };
import { useAuth } from '@/hooks/useAuth';
import { useCommunityActive } from '@/hooks/useCommunityActive';
import { popularity, popularityOrder } from '@/lib/popularity';
import { sortVenues } from '@/lib/venue-order';
import { RankingBasisInline } from '@/components/ui/RankingBasisNote';
import WeeklyVoteWidget from '@/components/community/WeeklyVoteWidget';

/* ── Helpers ── */
function getCategoryHref(category: string, slug: string, region: string) {
  const pathMap: Record<string, string> = {
    club: `/clubs/${region}/${slug}/`,
    night: `/nights/${slug}/`,
    lounge: `/lounges/${slug}/`,
    room: `/rooms/${region}/${slug}/`,
    yojeong: `/yojeong/${region}/${slug}/`,
    hoppa: `/hoppa/${slug}/`,
  };
  return pathMap[category] || `/${category}/${slug}/`;
}

const catLabel: Record<string, string> = { club: '클럽', night: '나이트', lounge: '라운지', room: '룸', yojeong: '요정', hoppa: '호빠' };

/* ── Region labels for 지역별 tab filter ── */
const regionLabels = ['전체', '강남', '압구정', '홍대', '이태원', '부산', '대구', '광주', '대전', '수원', '일산', '인천', '성남', '천안', '울산'];

/* ── 이야기 나눠 볼 주제 (예시 주제 — 실제 글·댓글 수가 아니다) ── */
const allSeedDebates = [
  { id: 'db-1', topic: '클럽 vs 나이트, 진짜 만남 확률 높은 곳은?', side: ['클럽이지', '나이트 압승'] },
  { id: 'db-2', topic: '강남 vs 홍대, 분위기는 어디가 나아?', side: ['강남이 강남', '홍대가 진짜'] },
  { id: 'db-3', topic: '혼자 가면 진짜 눈치 보여? 솔직하게', side: ['상관없음', '좀 그렇지..'] },
  { id: 'db-4', topic: '룸 vs 오픈 테이블, 접대는 어디서?', side: ['룸이 답', '오픈이 분위기'] },
  { id: 'db-5', topic: '금요일밤 vs 토요일밤, 언제가 더 미쳤어?', side: ['불금이지', '토요일 진짜'] },
  { id: 'db-6', topic: '호빠 처음인데 뭐 입고 가야함?', side: ['캐주얼 OK', '꾸며야지'] },
  { id: 'db-7', topic: '나이트 부킹 vs 클럽 헌팅, 뭐가 더 자연스러움?', side: ['부킹 편함', '헌팅이 진짜'] },
  { id: 'db-8', topic: '양주 vs 맥주, 분위기 잡으려면?', side: ['양주 한병이면 끝', '맥주가 편해'] },
  { id: 'db-9', topic: '서울 vs 지방 나이트, 수준 차이 있음?', side: ['서울이 다름', '지방도 꿀잼'] },
  { id: 'db-10', topic: '나이트 갈 때 향수 뿌려야함 말아야함?', side: ['필수임', '자연이 최고'] },
  { id: 'db-11', topic: '클럽 새벽 1시 vs 11시, 갈 타이밍은?', side: ['새벽이 진짜', '일찍 가야 자리'] },
  { id: 'db-12', topic: '혼술 후 나이트 vs 처음부터 나이트?', side: ['한잔 하고가', '맨정신이 나음'] },
  { id: 'db-13', topic: '라운지 데이트 vs 레스토랑 데이트?', side: ['라운지가 분위기', '밥이 먼저지'] },
  { id: 'db-14', topic: '택시 vs 대리, 새벽 귀가 어떻게 함?', side: ['택시 무조건', '대리가 편해'] },
  { id: 'db-15', topic: '요정 가봄? 솔직히 어때?', side: ['인생 바뀜', '생각보다 그냥'] },
];
// 토론도 시간별 회전
function getSeedDebates() {
  const d = new Date();
  const seed = d.getDate() * 3 + Math.floor(d.getHours() / 4);
  const result = [];
  for (let i = 0; i < 6; i++) result.push(allSeedDebates[(seed + i) % allSeedDebates.length]);
  return result;
}
const seedDebates = getSeedDebates();

/* ── Community hot posts — DB에서 가져옴 ── */
interface JogakItem { id: string; title: string; region: string; gender: string; current: number | null; max: number | null; time: string; }

/* ── Tabs ── */
const feedTabs = ['🔥인기', '🆕신규', '📞예약담당', '📍지역별'] as const;

/* ── VenueCard — 재사용 카드 컴포넌트 (memo로 불필요한 리렌더링 방지) ── */
const VenueCard = memo(function VenueCard({ venue, isFavorite, toggleFavorite, rank, priority }: { venue: Venue; isFavorite: boolean; toggleFavorite: (id: string) => void; rank?: number; priority?: boolean }) {
  // [놀쿨86-1 · 대표님 11-22 18:26] 그림은 광고주 넉 줄 카드만 — 광고주가 아닌 가게는 이름 칸(광고문의 석 줄 카드 0)
  // 이름 · 업종은 그림 밑 줄에 둔다(넉 줄 카드의 아래 줄을 가리지 않게)
  const img = homeCardImg(venue.slug);
  return (
    <div className="relative">
      <Link to={getCategoryHref(venue.category, venue.slug, venue.region)} className="block">
        <div className="overflow-hidden rounded-xl bg-white shadow-[0_2px_8px_rgba(0,0,0,0.08)] transition-transform hover:scale-[1.02]">
          <div className="relative w-full overflow-hidden" style={{ aspectRatio: '1/1' }}>
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-neon-bg px-3 text-center">
              <span className="text-[15px] font-black leading-snug text-neon-text break-keep">{venue.nameKo}</span>
              <span className="mt-1 text-[11px] text-neon-text-subtle">{venue.regionKo} · {catLabel[venue.category]}</span>
            </div>
            {/* R4-2 — TOP 4 첫 카드는 LCP 후보 → eager + fetchPriority high */}
            {img && (
              <img src={img} alt={`${venue.nameKo} 안내 카드`}
                loading={priority ? 'eager' : 'lazy'}
                {...(priority ? { fetchPriority: 'high' as const } : {})}
                width={300} height={300}
                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                className="absolute inset-0 z-[1] h-full w-full bg-neon-text object-cover" />
            )}
            {rank && (
              <span className={`absolute top-2 left-2 z-[2] flex h-6 w-6 items-center justify-center rounded-full text-xs font-black text-white ${rank <= 3 ? 'bg-[#7C3AED]' : 'bg-black/50'}`}>
                {rank}
              </span>
            )}
          </div>
          <div className="py-2 pl-2.5 pr-11">
            <h3 className="truncate text-sm font-bold leading-tight text-neon-text">{venue.nameKo}</h3>
            <div className="mt-0.5 flex items-center justify-between gap-1">
              <p className="truncate text-[11px] text-neon-text-subtle">{catLabel[venue.category]} · {venue.regionKo}</p>
              {img && <span className="shrink-0 rounded bg-neon-text px-1 text-[10px] font-bold text-white">예약담당</span>}
            </div>
          </div>
        </div>
      </Link>
      {/* 찜 단추는 이름 줄 오른쪽 — 카드 그림 위를 가리지 않게 */}
      <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleFavorite(venue.id); }}
        className="absolute bottom-0 right-0 z-[3] flex h-11 w-11 items-center justify-center rounded-full" aria-label="찜하기">
        <svg className={`h-4 w-4 ${isFavorite ? 'text-red-600 fill-red-600' : 'text-neon-text-subtle'}`} fill={isFavorite ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
        </svg>
      </button>
    </div>
  );
});

/* ══════════════════════════════════════════════════════ */
/*                    HOMEPAGE                            */
/* ══════════════════════════════════════════════════════ */

export default function HomePage() {
  useDocumentMeta(`놀쿨 — 전국 ${VENUES_TOTAL_OPEN}곳의 밤을 한눈에`, `놀쿨은 전국 클럽·나이트·라운지·룸·요정·호빠 ${VENUES_TOTAL_OPEN}곳의 정보를 모은 플랫폼입니다. 가게마다 소개와 특징을 같은 순서로 정리했습니다. 마음에 드는 곳은 놀쿨 링크로 보내 함께 갈 사람과 고르세요.`); // [놀쿨86-1 · 2026-11-22] = scripts/prerender-seo.mjs 의 홈 제목 · 설명
  const { user } = useAuth();
  // 파트2.5 정직화 — 홈 커뮤니티 섹션 자동 스위치(실제 7일 회원 글 임계값 이상일 때만 노출)
  const { active: communityActive } = useCommunityActive();

  // 단계 5 — 관리자가 /admin/blocks에서 덮어쓸 수 있는 블록들
  const heroH1Override = usePageBlock('home', 'hero_h1', '');
  const heroSubtitle = usePageBlock('home', 'hero_subtitle', '클럽·나이트·라운지·룸·요정·호빠. 가게 이름이나 지역으로 찾고, 처음 가는 곳도 미리 살펴보세요.');
  // [놀쿨86-1] 「링크 보내기」(utm_source=invite)로 홈을 연 방문자 — invite_open 1회(환영 쪽과 같은 이벤트 · 개인 식별 0)
  useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    if (qs.get('utm_source') === 'invite') trackEvent('invite_open', { channel: 'home' });
  }, []);

  // R3-2 — Hero 네온 파티클 동적 카운트 (mobile 6 / pc 12 / reduced-motion 0)
  const [particleCount, setParticleCount] = useState(12);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mobile = window.matchMedia('(max-width: 768px)').matches;
    setParticleCount(reduced ? 0 : mobile ? 6 : 12);
  }, []);

  // venues 341KB chunk를 첫 페인트에서 제외 → LCP 단축.
  // idle 시 dynamic import해 검색/필터/추천 활성화. 위 fold UI는 정적 카운트로 즉시 표시.
  const [openVenues, setOpenVenues] = useState<Venue[]>([]);
  // 초기값 = 빌드 시 추출된 TOP4 정적 임베드 → 위폴드 "지금 핫한 곳" 4카드 즉시 렌더.
  // venues.ts(341KB) idle 로드 끝나면 setPopularVenues(getPopularVenues(20))으로 덮어쓰기.
  const [popularVenues, setPopularVenues] = useState<Venue[]>(() => VENUES_TOP4 as unknown as Venue[]);
  useEffect(() => {
    let cancelled = false;
    const run = () => import('@/data/venues').then(m => {
      if (cancelled) return;
      const open = m.venues.filter(v => v.status !== 'closed_or_unclear' && !v.sameAs);
      setOpenVenues(open);
      setPopularVenues(m.getPopularVenues(20));
    });
    // requestIdleCallback 우선, 없으면 setTimeout. FCP/LCP 측정 끝난 뒤 로드.
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void) => number;
      cancelIdleCallback?: (h: number) => void;
    };
    const hasIdle = typeof w.requestIdleCallback === 'function';
    const id = hasIdle ? w.requestIdleCallback!(run) : setTimeout(run, 200);
    return () => {
      cancelled = true;
      if (hasIdle) w.cancelIdleCallback?.(id as number);
      else clearTimeout(id as number);
    };
  }, []);

  // === COMMUNITY DATA FROM SUPABASE ===
  const [jogakList, setJogakList] = useState<JogakItem[]>([]);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    // 조각모임 최신 4개
    (async () => {
      try {
        const { data } = await supabase.from('posts')
          .select('id, title, content, created_at, users!posts_user_id_fkey(nickname)')
          .eq('category', 'party')
          .order('created_at', { ascending: false })
          .limit(4);
        if (data && data.length > 0) {
          setJogakList(data.map((p: any) => {
            let parsed: any = {};
            try { parsed = JSON.parse(p.content); } catch {}
            return {
              id: p.id,
              title: p.title,
              region: parsed.region || '',
              gender: parsed.genderPref || '',
              current: Number(parsed.currentPeople) > 0 ? Number(parsed.currentPeople) : null,
              max: Number(parsed.maxPeople) > 0 ? Number(parsed.maxPeople) : null,
              time: parsed.meetDate ? `${parsed.meetDate} ${parsed.meetTime || ''}` : '',
            };
          }));
        }
      } catch {}
    })();
  }, []);

  const displayJogak = jogakList;

  // === TAB STATE ===
  const [activeTab, setActiveTab] = useState(0);

  // === REGION FILTER (지역별 탭 전용) ===
  const [activeRegion, setActiveRegion] = useState('all');


  // === FEED DATA ===
  const filteredVenues = useMemo(() => {
    let list = openVenues;
    // 지역 필터는 지역별 탭(탭3)에서만 적용
    if (activeTab === 3 && activeRegion !== 'all') list = list.filter(v => v.regionKo.includes(activeRegion));
    return list;
  }, [openVenues, activeRegion, activeTab]);

  const feedVenues = useMemo(() => {
    // 인기: 28일 GA4+GSC 실측 점수순 (미축적분은 최신 등록순 — popularity.ts 침묵 원칙)
    if (activeTab === 0) return popularityOrder(filteredVenues).slice(0, 30);
    // 신규: 최근 등록순 (배열 뒤쪽 = 최신)
    if (activeTab === 1) return [...filteredVenues].reverse().slice(0, 30);
    // 추천: 「광고」 가게 먼저 → 인기 점수 순위 → 가나다 (업종 목록과 같은 순서)
    if (activeTab === 2) return sortVenues(filteredVenues, 'rec', popularity.venues).slice(0, 30);
    // 지역별: 지역 그룹으로 정렬
    return filteredVenues.slice(0, 30);
  }, [filteredVenues, activeTab]);

  // 지역별 탭용 그룹핑 데이터
  const regionGroupedVenues = useMemo(() => {
    if (activeTab !== 3) return null;
    const groups: Record<string, Venue[]> = {};
    filteredVenues.forEach(v => {
      if (!groups[v.regionKo]) groups[v.regionKo] = [];
      if (groups[v.regionKo].length < 6) groups[v.regionKo].push(v);
    });
    return Object.entries(groups).filter(([, list]) => list.length > 0);
  }, [filteredVenues, activeTab]);

  // === Favorites (하이브리드: localStorage + Supabase) ===
  const { favorites, toggleFavorite } = useFavoritesHook();

  // === Category counts (정적 — 빌드 시점 venues-counts.ts에서 주입) ===
  const catCounts = VENUES_BY_CATEGORY;

  // === Magazine teasers (실제 발행일 최신순 3개) — 배열순 대신 date 정렬로 신선 콘텐츠 노출 ===
  const [magazineTeasers, setMagazineTeasers] = useState<MagazineTeaser[]>([]);
  useEffect(() => {
    let cancelled = false;
    const load = () => import('@/data/magazine-articles').then((m) => {
      if (cancelled) return;
      setMagazineTeasers([...m.articles].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 3));
    }).catch(() => {});
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number; cancelIdleCallback?: (h: number) => void };
    const id = typeof w.requestIdleCallback === 'function' ? w.requestIdleCallback(load) : window.setTimeout(load, 300);
    return () => {
      cancelled = true;
      if (typeof w.cancelIdleCallback === 'function') w.cancelIdleCallback(id); else window.clearTimeout(id);
    };
  }, []);

  // 가짜 실시간 접속자 카운터 제거 — 출처 검증 불가 (놀쿨 신뢰 규칙)

  return (
    <div className="bg-white min-h-screen">
      {/* JSON-LD — [놀쿨34-1 · G7] WebSite 는 프리렌더가 홈 머리(head)에 넣는 것 하나만 쓴다(여기서 한 번 더 그리던 것을 뺐다 · 그린 뒤 홈에 WebSite 가 셋이었다) */}
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'ItemList', name: '인기 매장',
        itemListElement: popularVenues.slice(0, 10).map((v, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'LocalBusiness', name: v.nameKo, address: v.address } })),
      }} />
      {/* FAQPage JSON-LD은 SSR prerender-seo.mjs(HOME_FAQ_JSONLD)에서만 방출.
          런타임 React 중복 제거 2026-06-01 — Google Rich Results "FAQPage 입력란이 중복되었습니다" 해결 (VenueDetailPage와 동일 패턴). */}

      {/* ═══ 1. HERO V2 (다크 + 네온) + 6개 카테고리 ═══ */}
      <section className="relative overflow-hidden" style={{ background: 'linear-gradient(135deg, #0A0A0F 0%, #1F0A2A 50%, #0A0A1F 100%)' }}>
        {/* 네온 글로우 파티클 */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {[...Array(particleCount)].map((_, i) => (
            <div key={i} className="absolute rounded-full animate-pulse" style={{
              width: `${4 + (i % 3) * 4}px`, height: `${4 + (i % 3) * 4}px`,
              top: `${8 + (i * 8) % 84}%`, left: `${4 + (i * 11) % 92}%`,
              background: i % 3 === 0 ? '#FF2E93' : i % 3 === 1 ? '#A855F7' : '#FFD700',
              opacity: 0.4, animationDelay: `${i * 0.25}s`, animationDuration: `${2 + i % 3}s`,
              boxShadow: i % 3 === 0 ? '0 0 12px #FF2E93' : i % 3 === 1 ? '0 0 12px #A855F7' : '0 0 12px #FFD700',
            }} />
          ))}
        </div>

        <div className="relative z-10 px-4 pt-4 pb-3 max-w-3xl lg:max-w-5xl xl:max-w-6xl mx-auto">
          {/* 0. 놀쿨왕 띠 — 홈 맨 위, 들어오자마자 보이게(대표님 12-06 07:44 · 07:57) */}
          <MonthlyEventStrip />

          {/* 실시간 접속자 + 타이틀 — 한 줄 */}
          <div className="flex flex-wrap items-center justify-between mb-2">
            <NcH1 className="text-[22px] sm:text-[28px] font-black text-white leading-tight">
              {heroH1Override || '전국의 밤을 한눈에'}
            </NcH1>
            {heroSubtitle && (
              <p className="mt-1 text-[13px] sm:text-sm text-white/80 w-full">{heroSubtitle}</p>
            )}
            {/* 가짜 라이브 접속자 배지 제거 (놀쿨 신뢰 규칙) */}
          </div>

          {/* [놀쿨11-4] 네이버형 홈 — 검색창을 맨 위에(가게이름·지역·업종 자동완성 → /search) */}
          <TopSearchBar />

          {/* 지역 퀵셀렉터 — 터치 한 번으로 "내 동네 있다" 확인 */}
          <div className="flex items-center gap-1.5 mb-2 overflow-x-auto scrollbar-hide pb-0.5" style={{ WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none' }}>
            <span className="text-[10px] text-white/40 shrink-0 mr-0.5">전국 {VENUES_TOTAL_OPEN}곳</span>
            {/* 파트2 — 홈 quickback 3일 연속 실측 → 첫 뷰에서 1클릭으로 갈 목적지(인기 랭킹) 추가 */}
            <Link to="/ranking" className="shrink-0 rounded-full border border-pink-400/40 bg-gradient-to-r from-pink-500/25 to-purple-500/25 px-3 py-1.5 text-[10px] font-bold text-white active:bg-white/20 transition" style={{ minHeight: 44 }}>
              🔥 인기 TOP
            </Link>
            {['강남', '홍대', '부산', '일산', '대구', '대전', '수원', '인천', '광주', '울산', '제주'].map(r => (
              <button key={r} onClick={() => { startTransition(() => { setActiveTab(3); setActiveRegion(r); }); document.getElementById('feed-section')?.scrollIntoView({ behavior: 'smooth' }); }} /* [놀쿨12-2 · INP] 무거운 목록 다시 그리기는 급하지 않은 갱신으로 — 누른 뒤 다음 그림이 먼저 */
                className="shrink-0 rounded-full bg-white/10 px-3 py-1.5 text-[10px] text-white/70 font-medium active:bg-white/20 transition" style={{ minHeight: 44, minWidth: 44 }}>
                {r}
              </button>
            ))}
          </div>

          {/* 6개 카테고리 — 큰 터치 영역 */}
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {([
              { key: 'club', emoji: '🎵', label: '클럽', desc: 'EDM·힙합', href: '/clubs', gradient: 'from-violet-500/90 to-indigo-600/90' },
              { key: 'night', emoji: '🌙', label: '나이트', desc: '소셜댄스', href: '/nights', gradient: 'from-blue-500/90 to-purple-600/90' },
              { key: 'lounge', emoji: '🍸', label: '라운지', desc: '분위기 좋은 바', href: '/lounges', gradient: 'from-amber-500/90 to-orange-600/90' },
              { key: 'room', emoji: '🚪', label: '룸', desc: '프라이빗', href: '/rooms', gradient: 'from-rose-500/90 to-pink-600/90' },
              { key: 'yojeong', emoji: '🏮', label: '요정', desc: '전통 한정식', href: '/yojeong', gradient: 'from-emerald-500/90 to-teal-600/90' },
              { key: 'hoppa', emoji: '🥂', label: '호빠', desc: '여성 전용', href: '/hoppa', gradient: 'from-pink-500/90 to-rose-600/90' },
            ] as const).map(cat => (
              <Link
                key={cat.key}
                to={cat.href}
                className={`relative flex flex-col items-center justify-center rounded-2xl bg-gradient-to-br ${cat.gradient} backdrop-blur-sm p-2.5 sm:p-3 transition-all hover:scale-105 active:scale-95`}
                style={{ minHeight: 76 }}
              >
                <span className="text-xl sm:text-2xl mb-0.5">{cat.emoji}</span>
                <span className="text-[13px] font-black text-white">{cat.label}</span>
                <span className="text-[10px] text-white/60 mt-0.5 leading-tight">{cat.desc}</span>
                <span className="absolute top-1 right-1.5 text-[9px] font-bold text-white/40">{catCounts[cat.key] || 0}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ 1.30 놀쿨 광고주 진열장 — [놀쿨86-1 · 대표님 11-22 18:26] 홈 그림은 광고주 넉 줄 카드만 · 보자마자 광고문의
              (옛 「첫 100명 창립멤버」 띠는 막 연 사이트처럼 보여 뺐다) ═══ */}
      <HomeAdShowcase />

      {/* ═══ 1.305 이달의 엘리트 — 한 달 기준 넷(글 · 댓글 · 공유로 온 사람 · 친구) + 룸 이용권 한 분(대표님 06:01 · 06:53) ═══ */}
      <div id="nc-monthly-elite" style={{ scrollMarginTop: 72 }}>
        <Suspense fallback={<div style={{ minHeight: 360 }} aria-hidden="true" />}>
          <MonthlyEventBox />
        </Suspense>
      </div>

      {/* ═══ 한마디 남기기 — 회원/비회원 분기 ═══ */}
      <section className="px-4 py-2 max-w-3xl lg:max-w-5xl xl:max-w-6xl mx-auto">
        <Link to="/community/free?write=true" className="block rounded-2xl border border-purple-100 bg-gradient-to-r from-[#F5F3FF] to-white p-4 active:bg-purple-50 transition">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#7C3AED]/10">
              <span className="text-lg">✏️</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[16px] font-bold text-[#222]">오늘 밤 어땠어? 한마디 남겨봐</p>
            </div>
            <span className="shrink-0 rounded-full bg-[#7C3AED] px-3 py-1.5 text-xs font-bold text-white">글쓰기</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-[13px] text-[#555]">
            <span>📝 30자 넘게 쓰면 놀쿨왕 10점</span>
            <span>·</span>
            <span>💬 다녀온 사람만 아는 디테일</span>
          </div>
        </Link>
      </section>

      {/* ═══ 1.4 커뮤니티 섹션 — 파트2.5 정직화: 실제 7일 회원 글 임계값 이상일 때만 노출.
              미만이면 은닉(가짜로 채우지 않음). 아래 실데이터 위젯이 그 자리를 대신한다. ═══ */}
      {communityActive && (
        <Suspense fallback={null}>
          <FreshPostsZone />
        </Suspense>
      )}

      {/* ═══ 1.45 단골 뱃지 — 로그인 회원에게만(비로그인 홈에서 제거). #4 매일 중독 ═══ */}
      {user && (
        <section className="px-4 pt-2 pb-1 max-w-3xl lg:max-w-5xl xl:max-w-6xl mx-auto">
          <Suspense fallback={null}>
            <StreakBadge />
          </Suspense>
        </section>
      )}

      {/* ═══ 1.7 커뮤니티 피드 — 활동 있을 때만(가짜 0) · [86-1] 「커뮤니티를 시작하는 중」 안내는 막 연 사이트처럼 보여 뺐다 ═══ */}
      {communityActive && (
        <Suspense fallback={<div className="h-96" aria-hidden="true" />}>
          <HomeFeed />
        </Suspense>
      )}

      {/* ═══ 5. 커뮤니티 보드 퀵링크 (인기글 리스트는 위 HomeFeed가 담당) ═══ */}
      <section className="px-4 py-3 max-w-3xl lg:max-w-5xl xl:max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-base font-bold text-[#111]">게시판 바로가기</h2>
          <Link to="/community/free?write=true" className="inline-flex items-center rounded-full bg-[#7C3AED] px-3 py-1.5 text-xs font-bold text-white" style={{ minHeight: 44 }}>글쓰기</Link>
        </div>
        <div className="flex gap-2 overflow-x-auto scrollbar-hide">
          {[
            { label: '후기', href: '/community/reviews', emoji: '📝' },
            { label: 'Q&A', href: '/community/qna', emoji: '❓' },
            { label: '꿀팁', href: '/community/tips', emoji: '💡' },
            { label: '조각모임', href: '/community/jogak', emoji: '👥' },
            { label: '패션', href: '/community/fashion', emoji: '👔' },
          ].map(b => (
            <Link key={b.label} to={b.href} className="shrink-0 flex items-center gap-1 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-[11px] font-medium text-[#555] active:bg-gray-50">
              <span>{b.emoji}</span>{b.label}
            </Link>
          ))}
        </div>
      </section>

      {/* ═══ 5.5 이야기 나눠 볼 주제 ═══ */}
      <section className="px-4 py-2 max-w-3xl lg:max-w-5xl xl:max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-[#111]">이야기 나눠 볼 주제</h2>
          </div>
          <Link to="/community/free" className="text-xs text-[#7C3AED] font-medium inline-block py-1.5 -my-1.5">자유게시판 →</Link>
        </div>
        <div className="space-y-2">
          {seedDebates.slice(0, 3).map(debate => (
            <Link key={debate.id} to="/community/free" className="block rounded-xl border border-orange-100 bg-gradient-to-r from-orange-50/40 to-white p-3 active:bg-orange-50 transition">
              <p className="text-[13px] font-bold text-[#111] leading-snug mb-1.5">{debate.topic}</p>
              <div className="flex items-center gap-2">
                <div className="flex gap-1.5 flex-1">
                  {debate.side.map((s, i) => (
                    <span key={i} className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${i === 0 ? 'bg-[#7C3AED]/10 text-[#7C3AED]' : 'bg-pink-100 text-pink-600'}`}>{s}</span>
                  ))}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ═══ 1.38 원터치 투표 — 실측 상위 2곳, 손가락 한 번 참여 (파트4.5) ═══ */}
      <section className="px-4 pt-2 pb-1 max-w-3xl lg:max-w-5xl xl:max-w-6xl mx-auto" aria-label="원터치 투표">
        <WeeklyVoteWidget />
      </section>

      {/* ═══ v28 최근 업데이트 — 광고주가 실제로 갱신한 venue (updated_at 가짜 터치 X) ═══ */}
      <Suspense fallback={null}>
        <RecentlyUpdatedWidget />
      </Suspense>

      {/* ═══ 4. 인기 점수 TOP 4 — 핵심 업소 즉시 노출 ═══ */}
      <section className="px-4 py-2 max-w-3xl lg:max-w-5xl xl:max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-base font-bold text-[#111]">인기 점수 높은 곳</h2>
          <Link to="/ranking" className="text-xs text-[#7C3AED] font-medium inline-block py-1.5 -my-1.5">전체 순위 →</Link>
        </div>
        <div className="mb-2"><RankingBasisInline /></div>
        <div className="grid grid-cols-2 gap-2.5">
          {popularVenues.slice(0, 4).map((v, i) => (
            <VenueCard key={v.id} venue={v} isFavorite={favorites.has(v.id)} toggleFavorite={toggleFavorite} rank={i + 1} priority={i === 0} />
          ))}
        </div>
      </section>

      {/* ═══ 7. 조각모임 — 회원이 올린 모임 글만 보여 준다 ═══ */}
      <section className="px-4 py-3 max-w-3xl lg:max-w-5xl xl:max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-[#111]">조각모임</h2>
            {displayJogak.length > 0 && <span className="rounded-full bg-orange-700 px-1.5 py-0.5 text-[9px] font-bold text-white">모집중</span>}
          </div>
          <div className="flex items-center gap-2">
            <Link to="/community/jogak?write=true" className="inline-flex items-center rounded-full bg-[#7C3AED] px-3 py-1.5 text-xs font-bold text-white" style={{ minHeight: 44 }}>모임만들기</Link>
            <Link to="/community/jogak" className="text-xs text-[#7C3AED] font-medium inline-block py-1.5 -my-1.5">전체 →</Link>
          </div>
        </div>
        <div className="space-y-2">
          {displayJogak.length === 0 && (
            <Link to="/community/jogak?write=true" className="block rounded-xl border border-dashed border-gray-200 bg-white p-4 text-center text-[13px] text-[#555] active:bg-gray-50 transition">
              아직 올라온 모임이 없습니다. 첫 모임을 만들어 보세요.
            </Link>
          )}
          {displayJogak.slice(0, 4).map((j, idx) => {
            const hasCount = j.current != null && j.max != null && j.max > 0;
            const fillRate = hasCount ? Math.min(1, (j.current as number) / (j.max as number)) : 0;
            const isAlmostFull = hasCount && fillRate >= 0.7;
            return (
              <Link key={j.id} to="/community/jogak" className={`block rounded-xl border bg-white p-3 active:bg-gray-50 transition ${isAlmostFull ? 'border-red-200 bg-red-50/30' : 'border-gray-100'}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    {isAlmostFull && <span className="shrink-0 rounded bg-red-600 px-1.5 py-0.5 text-[9px] font-bold text-white">마감임박</span>}
                    <p className="text-sm font-medium text-[#111] truncate">{j.title}</p>
                  </div>
                  <span className={`ml-2 flex-shrink-0 rounded-full px-3 py-1 text-[11px] font-bold text-white ${isAlmostFull ? 'bg-red-600' : 'bg-[#7C3AED]'}`}>참여</span>
                </div>
                <div className="flex items-center gap-3 mt-1.5">
                  {j.region && <span className="text-[11px] text-[#555]">📍{j.region}</span>}
                  {j.gender && <span className="text-[11px] text-[#555]">👤{j.gender}</span>}
                  {j.time && <span className="text-[11px] text-[#555]">🕐{j.time}</span>}
                  {hasCount && (
                  <div className="flex-1 flex items-center gap-1.5">
                    <div className="flex-1 h-1.5 rounded-full bg-gray-100 overflow-hidden">
                      <div className={`h-full rounded-full transition-all ${isAlmostFull ? 'bg-red-600' : 'bg-[#7C3AED]'}`} style={{ width: `${fillRate * 100}%` }} />
                    </div>
                    <span className={`text-[11px] font-bold ${isAlmostFull ? 'text-red-600' : 'text-[#111]'}`}>{j.current}/{j.max}</span>
                  </div>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
        <p className="text-center text-[11px] text-[#666] mt-2">혼자 가기 심심하면 여기서 크루를 만들어봐</p>
      </section>

      {/* ═══ 9. 매거진 스토리 — 콘텐츠 깊이 유도 (→ /magazine/*) ═══ */}
      <section className="py-3 max-w-3xl lg:max-w-5xl xl:max-w-6xl mx-auto">
        <div className="flex items-center justify-between px-4 mb-2">
          <h2 className="text-base font-bold text-[#111]">놀쿨 매거진</h2>
          <Link to="/magazine" className="text-xs text-[#7C3AED] font-medium inline-block py-1.5 -my-1.5">전체 →</Link>
        </div>
        <div className="flex gap-3 px-4 overflow-x-auto scrollbar-hide pb-1" style={{ WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none' }}>
          {magazineTeasers.map(article => (
            <Link key={article.id} to={`/magazine/${article.id}`} className="flex-shrink-0" style={{ width: 240 }}>
              <div className="rounded-2xl border border-gray-100 bg-white overflow-hidden shadow-sm active:scale-[0.98] transition-transform">
                <div className="bg-gradient-to-br from-[#1a0533] to-[#2d1b69] px-4 py-3 flex items-center justify-between">
                  <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold text-white">{article.tag}</span>
                  {(Date.now() - new Date(article.date).getTime()) < 14 * 86400000 && (
                    <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[9px] font-black text-white">NEW</span>
                  )}
                </div>
                <div className="p-3">
                  <p className="text-[13px] font-bold text-[#111] leading-snug line-clamp-2 mb-1">{article.title}</p>
                  <p className="text-[11px] text-[#555] line-clamp-2 leading-relaxed">{article.excerpt.slice(0, 60)}...</p>
                  <div className="flex items-center justify-between mt-1.5">
                    <span className="text-[11px] font-bold text-[#7C3AED] inline-block">읽어보기 →</span>
                    <time dateTime={article.date} className="text-[10px] text-[#6b7280]">{article.date.replace(/-/g, '.')}</time>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ═══ FEED — 정렬 탭 ═══ */}
      <section id="feed-section" className="mt-2 max-w-3xl lg:max-w-5xl xl:max-w-6xl mx-auto">
        {/* 정렬 탭 */}
        <div className="flex border-b border-gray-100">
          {feedTabs.map((tab, i) => (
            <button
              key={tab}
              onClick={() => startTransition(() => { setActiveTab(i); if (i !== 3) setActiveRegion('all'); })}
              className={`flex-1 py-2.5 text-center text-sm font-medium transition-all relative ${
                activeTab === i ? 'text-[#7C3AED] font-bold' : 'text-[#555]'
              }`}
              style={{ minHeight: 40 }}
            >
              {tab}
              {activeTab === i && <span className="absolute bottom-0 left-1/4 right-1/4 h-[2px] rounded-full bg-[#7C3AED]" />}
            </button>
          ))}
        </div>
        {/* 지역별 탭 선택 시에만 지역 필터 표시 */}
        {activeTab === 3 && (
          <div
            className="scrollbar-hide px-4 py-2 bg-gray-50/80"
            style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', msOverflowStyle: 'none', scrollbarWidth: 'none' }}
          >
            <div className="flex gap-2" style={{ minWidth: 'max-content' }}>
              {regionLabels.map(r => (
                <button
                  key={r}
                  onClick={() => startTransition(() => setActiveRegion(r === '전체' ? 'all' : r))}
                  className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-all whitespace-nowrap flex-shrink-0 ${
                    (r === '전체' && activeRegion === 'all') || (r !== '전체' && activeRegion === r)
                      ? 'bg-[#7C3AED] text-white shadow-sm'
                      : 'bg-white text-[#555] border border-gray-200'
                  }`}
                  style={{ minHeight: 44 }}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* ═══ VENUE FEED — 2 Column Cards ═══ */}
      <section className="px-4 py-4 max-w-3xl lg:max-w-5xl xl:max-w-6xl mx-auto">
        {/* 탭 라벨 */}
        {activeTab === 0 && <div className="mb-3"><span className="text-xs font-medium text-[#7C3AED]">인기 점수 순</span> <RankingBasisInline /></div>}
        {activeTab === 1 && <p className="text-xs font-medium text-[#7C3AED] mb-3">최근 등록된 업소 순</p>}
        {activeTab === 2 && <p className="text-xs font-medium text-[#7C3AED] mb-3">예약담당이 있는 가게 먼저 · 그다음 인기 순위</p>}
        {activeTab === 3 && <p className="text-xs font-medium text-[#7C3AED] mb-3">지역별로 한눈에 보기</p>}

        {/* 지역별 탭 — 지역 그룹 레이아웃 */}
        {activeTab === 3 && regionGroupedVenues ? (
          <div className="space-y-6">
            {regionGroupedVenues.map(([region, list]) => (
              <div key={region}>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-base font-bold text-[#111]">📍 {region}</h3>
                  <span className="text-xs text-[#666]">{list.length}곳</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {list.map(venue => (
                    <VenueCard key={venue.id} venue={venue} isFavorite={favorites.has(venue.id)} toggleFavorite={toggleFavorite} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* 인기/신규/추천 — 일반 그리드 */
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {feedVenues.map((venue, idx) => {
              const cards = [];

              cards.push(<VenueCard key={venue.id} venue={venue} isFavorite={favorites.has(venue.id)} toggleFavorite={toggleFavorite} rank={activeTab === 0 ? idx + 1 : undefined} />);

              // 4번째 — 성향테스트 CTA
              if (idx + 1 === 4) {
                cards.push(
                  <Link key={`quiz-cta-${idx}`} to="/quiz" className="col-span-2 sm:col-span-3 lg:col-span-4 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] p-3 active:scale-[0.98] transition text-center">
                    <p className="text-sm font-bold text-white">🎯 나한테 딱 맞는 업소 찾기 — 성향테스트 GO →</p>
                  </Link>
                );
              }

              // 8번째 — 커뮤니티 CTA
              if (idx + 1 === 8) {
                cards.push(
                  <Link key={`cta-${idx}`} to="/community" className="col-span-2 sm:col-span-3 lg:col-span-4 rounded-xl bg-gradient-to-r from-[#F3F0FF] to-white border border-purple-100 p-3 active:bg-gray-50 transition text-center">
                    <p className="text-sm font-bold text-[#7C3AED]">💬 커뮤니티에서 후기·꿀팁·조각모임 확인하기 →</p>
                  </Link>
                );
              }

              // 12번째 — TOP5
              if (idx + 1 === 12) {
                cards.push(
                  <div key={`top5-${idx}`} className="col-span-2 sm:col-span-3 lg:col-span-4 rounded-xl bg-gradient-to-r from-violet-50 to-white p-4">
                    <p className="text-xs font-bold text-[#7C3AED] mb-0.5">🏆 인기 점수 TOP 5</p>
                    <p className="mb-2"><RankingBasisInline /></p>
                    <div className="space-y-1">
                      {popularVenues.slice(0, 5).map((v, i) => (
                        <Link key={v.id} to={getCategoryHref(v.category, v.slug, v.region)} className="flex items-center gap-2 py-1">
                          <span className={`flex h-5 w-5 items-center justify-center rounded text-xs font-bold ${i < 3 ? 'bg-[#7C3AED] text-white' : 'bg-gray-200 text-gray-600'}`}>{i + 1}</span>
                          <span className="text-sm text-[#111] truncate">{v.nameKo}</span>
                          <span className="ml-auto text-xs text-[#555]">{v.regionKo}</span>
                        </Link>
                      ))}
                    </div>
                  </div>
                );
              }

              // 16번째 — 매거진 CTA
              if (idx + 1 === 16) {
                cards.push(
                  <Link key={`mag-cta-${idx}`} to="/magazine" className="col-span-2 sm:col-span-3 lg:col-span-4 rounded-xl bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-100 p-3 active:bg-gray-50 transition text-center">
                    <p className="text-sm font-bold text-[#111]">📰 놀쿨 매거진 — 지역 안내·업종 비교 글 읽기 →</p>
                  </Link>
                );
              }

              // 20번째 — VS 고르기 CTA
              if (idx + 1 === 20) {
                cards.push(
                  <Link key={`vs-cta-${idx}`} to="/vs" className="col-span-2 sm:col-span-3 lg:col-span-4 rounded-xl bg-gradient-to-r from-pink-50 to-violet-50 border border-pink-100 p-3 active:bg-gray-50 transition text-center">
                    <p className="text-sm font-bold text-[#7C3AED]">🆚 둘 중 하나만 골라 봐 — VS 골라 보기 →</p>
                  </Link>
                );
              }

              // 24번째 — 이야기 나눠 볼 주제
              if (idx + 1 === 24) {
                const debate = seedDebates[new Date().getDate() % seedDebates.length];
                cards.push(
                  <Link key={`debate-cta-${idx}`} to="/community/free" className="col-span-2 sm:col-span-3 lg:col-span-4 rounded-xl border border-orange-100 bg-orange-50/50 p-3 active:bg-orange-50 transition">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[11px] text-[#7C3AED] font-bold">오늘의 이야깃거리</span>
                    </div>
                    <p className="text-sm font-bold text-[#111]">💬 {debate.topic}</p>
                  </Link>
                );
              }

              // 28번째 — 글쓰기 강력 유도
              if (idx + 1 === 28) {
                cards.push(
                  <Link key={`write-cta-${idx}`} to="/community/free?write=true" className="col-span-2 sm:col-span-3 lg:col-span-4 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#7C3AED] p-4 active:scale-[0.98] transition text-center">
                    <p className="text-base font-bold text-white">여기까지 봤으면 한마디 남기고 가</p>
                    <p className="text-[11px] text-white/70 mt-0.5">단골만 아는 디테일이 다음 사람을 살린다</p>
                  </Link>
                );
              }

              return cards;
            })}
          </div>
        )}

        {feedVenues.length === 0 && (
          <div className="text-center py-12 text-[#666]">
            <p className="text-sm">이 지역에 등록된 업소가 없습니다</p>
          </div>
        )}
      </section>

      {/* ═══ QUICK LINKS — 확장된 "더 놀기" 그리드 ═══ */}
      <section className="px-4 py-3 max-w-3xl lg:max-w-5xl xl:max-w-6xl mx-auto space-y-3">
        <h2 className="text-base font-bold text-[#111]">더 놀기</h2>
        <div className="grid grid-cols-4 gap-2">
          {[
            { icon: '🔍', title: '비교', href: '/compare', desc: '업소 맞대결' },
            { icon: '📖', title: '가이드', href: '/guide', desc: '입문자 필독' },
            { icon: '🆚', title: 'VS 고르기', href: '/vs', desc: '둘 중 하나' },
            { icon: '📰', title: '매거진', href: '/magazine', desc: '읽을거리' },
            { icon: '🏆', title: '랭킹', href: '/ranking', desc: '전국 순위' },
            { icon: '🎰', title: '룰렛', href: '/roulette', desc: '랜덤 추천' },
            { icon: '🧠', title: '성향 테스트', href: '/quiz', desc: '내 취향 분석' },
            { icon: '🎉', title: '이벤트', href: '/events', desc: '행사 일정' },
          ].map(card => (
            <Link key={card.title} to={card.href}
              className="flex flex-col items-center gap-0.5 rounded-xl border border-gray-200 bg-white p-2 text-center shadow-sm active:scale-[0.97] transition" style={{ minHeight: 56 }}>
              <span className="text-lg">{card.icon}</span>
              <span className="text-[12px] font-bold text-[#111]">{card.title}</span>
              <span className="text-[9px] text-[#666]">{card.desc}</span>
            </Link>
          ))}
        </div>

        {/* 카테고리 전체 바로가기 */}
        <div className="rounded-2xl border border-gray-100 bg-[#FAFAFE] p-3">
          <p className="text-[11px] font-bold text-[#7C3AED] mb-2">카테고리 바로가기</p>
          <div className="grid grid-cols-3 gap-2">
            {[
              { emoji: '🎵', label: '클럽', href: '/clubs' },
              { emoji: '🌙', label: '나이트', href: '/nights' },
              { emoji: '🍸', label: '라운지', href: '/lounges' },
              { emoji: '🚪', label: '룸', href: '/rooms' },
              { emoji: '🏮', label: '요정', href: '/yojeong' },
              { emoji: '🥂', label: '호빠', href: '/hoppa' },
            ].map(cat => (
              <Link key={cat.label} to={cat.href}
                className="flex items-center gap-1.5 rounded-lg bg-white border border-gray-100 px-2.5 py-2 active:bg-gray-50 transition" style={{ minHeight: 36 }}>
                <span>{cat.emoji}</span>
                <span className="text-[13px] font-medium text-[#111]">{cat.label}</span>
                <span className="ml-auto text-[11px] text-[#7C3AED]">→</span>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-violet-50 border border-violet-200 px-5 py-3 text-center">
          <p className="text-sm font-bold text-[#111]">
            밤 약속이 잡히면, <span className="text-lg text-[#7C3AED]" style={{ fontWeight: 300, letterSpacing: '0.05em' }}>놀쿨</span>부터.
          </p>
          <p className="mt-1 text-xs text-[#555]">다음에 오실 때는 nolcool.com 으로 들어오시거나 즐겨찾기에 두세요.</p>
        </div>

        {/* 실시간 현황 위젯 */}
        <Suspense fallback={null}>
          <LiveStats />
        </Suspense>
      </section>

      {/* ═══ SEO TEXT ═══ */}
      <section className="px-4 pb-8 max-w-3xl lg:max-w-5xl xl:max-w-6xl mx-auto">
        <div className="rounded-2xl border border-gray-100 bg-[#F5F5F5] p-5">
          <h2 className="mb-2 text-base font-bold text-[#111]">전국 클럽·나이트·라운지·룸·요정·호빠 정보</h2>
          <div className="space-y-2 text-sm leading-relaxed text-[#555]">
            <p>
              놀쿨은 전국 {VENUES_TOTAL_OPEN}곳을 클럽·나이트·라운지·룸·요정·호빠 여섯 업종으로 나눠 정리했습니다.
              같은 업종이라도 지역에 따라 음악과 분위기가 다르기 때문에, 업종을 먼저 고르고 지역으로 좁히는 순서를 권합니다.
              소개와 특징은 모든 가게에 같은 순서로 실려 있고, 주소가 등록된 곳은 찾아가는 길도 함께 적었습니다.
            </p>
            <h3 className="mt-3 mb-1 text-[13px] font-bold text-[#333]">여섯 업종은 어떻게 다른가요</h3>
            <ul className="space-y-1 pl-1">
              <li>· <b>클럽</b> — EDM·힙합 사운드에 스탠딩 플로어. 춤추러 가는 밤.</li>
              <li>· <b>나이트</b> — 웨이터가 자리를 안내하는 소셜 댄스. 같은 나이트라도 가게마다 음악과 연령대가 다릅니다.</li>
              <li>· <b>라운지</b> — 대화가 끊기지 않는 조용한 바. 한 잔 놓고 길게 앉는 자리.</li>
              <li>· <b>룸</b> — 일행끼리만 쓰는 독립된 방.</li>
              <li>· <b>요정</b> — 전통 한정식과 격식, 조용히 모시는 자리.</li>
              <li>· <b>호빠</b> — 여성 손님을 위한 호스트바.</li>
            </ul>
            <h3 className="mt-3 mb-1 text-[13px] font-bold text-[#333]">혼자 정하기 어렵다면</h3>
            <p>
              조각모임에서 같은 날 같은 지역으로 가는 사람을 찾을 수 있습니다.
              다녀온 뒤 커뮤니티에 한 줄을 남기면 다음 방문자가 헛걸음을 줄일 수 있습니다.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
