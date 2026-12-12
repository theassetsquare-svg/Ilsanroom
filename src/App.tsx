import { lazy, Suspense, useEffect, useState, createElement, type ComponentType } from 'react';
import { Routes, Route, Navigate, useLocation, matchPath } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import { setRoutePreloader } from './components/ui/SafeLink';
import AdminLayout from './layouts/AdminLayout';
import ErrorBoundary from './components/ui/ErrorBoundary';
import { RewardToastProvider } from './components/community/RewardToast';
import { installVisitorTracker, trackPageView } from './lib/visitor-tracker';
import { installMonthlyEvent } from './lib/monthly-event';

/* chunk load 실패 시 자동 재시도 (배포 후 구 chunk 404 대응)
 * [놀쿨 첫 화면 속도 · 대표님 2026-12-13 01:01 「클릭하자마자 들어가게」]
 *   preload() 로 그 쪽 묶음을 미리 받아 두면, 이미 받은 쪽은 lazy 를 거치지 않고 바로 그린다
 *   → 프리렌더 화면 → 빙글빙글(Suspense 대기) → 진짜 화면 순서에서 가운데 빙글빙글이 빠진다.
 *   (React 공식 문서 lazy: 「미리 import 를 시작해 두면 기다림이 줄어든다」 · web.dev rendering-on-the-web: 서버 화면을 빈 화면으로 바꾸지 않기) */
type Preloadable = ComponentType<any> & { preload: () => Promise<unknown> };
function lazyRetry(factory: () => Promise<any>): Preloadable {
  let loaded: { default: ComponentType<any> } | null = null;
  let pending: Promise<any> | null = null;
  const load = () => {
    if (!pending) {
      pending = factory()
        .catch(() =>
          // 1회 재시도 후에도 실패하면 새로고침
          factory().catch(() => {
            window.location.reload();
            return { default: () => null };
          }),
        )
        .then((m) => { loaded = m; return m; });
    }
    return pending;
  };
  const Lazy = lazy(load);
  function RoutePage(props: any) {
    // 처음 그릴 때 이미 받아져 있으면 그 모양 그대로(바뀌지 않게 한 번만 정한다 — 중간에 바뀌면 쪽이 새로 그려져 상태가 날아간다)
    const [Direct] = useState(() => (loaded ? loaded.default : null));
    return Direct ? createElement(Direct, props) : createElement(Lazy, props);
  }
  return Object.assign(RoutePage, { preload: load });
}

/* ── Pages (lazy-loaded with retry) ── */
const HomePage = lazyRetry(() => import('./pages/HomePage'));
const ClubsPage = lazyRetry(() => import('./pages/ClubsPage'));
const RegionalClubsPage = lazyRetry(() => import('./pages/RegionalClubsPage'));
const ClubDetailPage = lazyRetry(() => import('./pages/ClubDetailPage'));
const NightsPage = lazyRetry(() => import('./pages/NightsPage'));
const NightDetailPage = lazyRetry(() => import('./pages/NightDetailPage'));
const LoungesPage = lazyRetry(() => import('./pages/LoungesPage'));
const LoungeDetailPage = lazyRetry(() => import('./pages/LoungeDetailPage'));
const RoomsPage = lazyRetry(() => import('./pages/RoomsPage'));
const RegionalRoomsPage = lazyRetry(() => import('./pages/RegionalRoomsPage'));
const RoomDetailPage = lazyRetry(() => import('./pages/RoomDetailPage'));
const YojeongPage = lazyRetry(() => import('./pages/YojeongPage'));
const RegionalYojeongPage = lazyRetry(() => import('./pages/RegionalYojeongPage'));
const YojeongDetailPage = lazyRetry(() => import('./pages/YojeongDetailPage'));
const HoppaPage = lazyRetry(() => import('./pages/HoppaPage'));
const HoppaDetailPage = lazyRetry(() => import('./pages/HoppaDetailPage'));
const GuidePage = lazyRetry(() => import('./pages/GuidePage'));
const IlsanYojeongGuidePage = lazyRetry(() => import('./pages/IlsanYojeongGuidePage'));
const QuizPage = lazyRetry(() => import('./pages/QuizPage'));
const CafePage = lazyRetry(() => import('./pages/CafePage'));
const RoulettePage = lazyRetry(() => import('./pages/RoulettePage'));
const VSPage = lazyRetry(() => import('./pages/VSPage'));
const RankingPage = lazyRetry(() => import('./pages/RankingPage'));
const PricePage = lazyRetry(() => import('./pages/PricePage'));
const ComparePage = lazyRetry(() => import('./pages/ComparePage'));
const SearchPage = lazyRetry(() => import('./pages/SearchPage'));
const WeekendPage = lazyRetry(() => import('./pages/WeekendPage'));
const BudgetPage = lazyRetry(() => import('./pages/BudgetPage'));
const OccasionPage = lazyRetry(() => import('./pages/OccasionPage'));
const MagazinePage = lazyRetry(() => import('./pages/MagazinePage'));
const MagazineDetailPage = lazyRetry(() => import('./pages/MagazineDetailPage'));
const CommunityPage = lazyRetry(() => import('./pages/community/CommunityPage'));
const QnAPage = lazyRetry(() => import('./pages/community/QnAPage'));
const ReviewsPage = lazyRetry(() => import('./pages/community/ReviewsPage'));
const TipsPage = lazyRetry(() => import('./pages/community/TipsPage'));
const PartyPage = lazyRetry(() => import('./pages/community/PartyPage'));
const FreePage = lazyRetry(() => import('./pages/community/FreePage'));
const FashionPage = lazyRetry(() => import('./pages/community/FashionPage'));
const GuidelinesPage = lazyRetry(() => import('./pages/community/GuidelinesPage'));
const JogakPage = lazyRetry(() => import('./pages/community/JogakPage'));
const PrivacyPage = lazyRetry(() => import('./pages/PrivacyPage'));
const PrivacyPromisePage = lazyRetry(() => import('./pages/PrivacyPromisePage'));
const WelcomePage = lazyRetry(() => import('./pages/WelcomePage'));
const TermsPage = lazyRetry(() => import('./pages/TermsPage'));
const DisclaimerPage = lazyRetry(() => import('./pages/DisclaimerPage'));
const VenueTermsPage = lazyRetry(() => import('./pages/VenueTermsPage'));
const SafetyPage = lazyRetry(() => import('./pages/SafetyPage'));
const LegalPage = lazyRetry(() => import('./pages/LegalPage'));
const HelpPage = lazyRetry(() => import('./pages/HelpPage'));
const TestimonialsPage = lazyRetry(() => import('./pages/TestimonialsPage'));
const StatusPage = lazyRetry(() => import('./pages/StatusPage'));
const ReferralPage = lazyRetry(() => import('./pages/ReferralPage'));
const HiddenPage = lazyRetry(() => import('./pages/HiddenPage'));
const DemoPage = lazyRetry(() => import('./pages/DemoPage'));
const GalleryPage = lazyRetry(() => import('./pages/GalleryPage'));
const CaseStudiesPage = lazyRetry(() => import('./pages/CaseStudiesPage'));
const PricingPage = lazyRetry(() => import('./pages/PricingPage'));
const EventsPage = lazyRetry(() => import('./pages/EventsPage'));
const PrintPage = lazyRetry(() => import('./pages/PrintPage'));
const LoginPage = lazyRetry(() => import('./pages/member/LoginPage')); // [놀쿨11-5] 동의 분리·복귀 — 옛 auth/ 자리는 P6 훅이 편집을 막아 새 자리로(주소 그대로)
const ProfilePage = lazyRetry(() => import('./pages/auth/ProfilePage'));
const AuthCallbackPage = lazyRetry(() => import('./pages/member/AuthCallbackPage')); // [놀쿨11-5] 동의 옮기기·닉네임 자동·복귀
const NaverCallbackPage = lazyRetry(() => import('./pages/auth/NaverCallbackPage'));
const SetupNicknamePage = lazyRetry(() => import('./pages/auth/SetupNicknamePage'));
const DashboardPage = lazyRetry(() => import('./pages/admin/DashboardPage'));
const AnalyticsPage = lazyRetry(() => import('./pages/admin/AnalyticsPage'));
const BillingPage = lazyRetry(() => import('./pages/admin/BillingPage'));
const OnboardingPage = lazyRetry(() => import('./pages/admin/OnboardingPage'));
const LaunchPage = lazyRetry(() => import('./pages/admin/LaunchPage'));
const VenueManagePage = lazyRetry(() => import('./pages/admin/VenueManagePage'));
const MagazineManagePage = lazyRetry(() => import('./pages/admin/MagazineManagePage'));
const MediaLibraryPage = lazyRetry(() => import('./pages/admin/MediaLibraryPage'));
const SeoOverridesPage = lazyRetry(() => import('./pages/admin/SeoOverridesPage'));
const PageBlocksPage = lazyRetry(() => import('./pages/admin/PageBlocksPage'));
const ModerationPage = lazyRetry(() => import('./pages/admin/ModerationPage'));
const MembersPage = lazyRetry(() => import('./pages/admin/MembersPage'));
const StatsPage = lazyRetry(() => import('./pages/admin/StatsPage'));
const VisitorAnalyticsPage = lazyRetry(() => import('./pages/admin/VisitorAnalyticsPage'));
const AuditReportPage = lazyRetry(() => import('./pages/admin/AuditReportPage'));
const PostDetailPage = lazyRetry(() => import('./pages/community/PostDetailPage'));
const NightlifeGuidePage = lazyRetry(() => import('./pages/lead/NightlifeGuidePage'));
const LeadQuizPage = lazyRetry(() => import('./pages/lead/LeadQuizPage'));
const WeeklyHotPage = lazyRetry(() => import('./pages/lead/WeeklyHotPage'));
const WaitlistPage = lazyRetry(() => import('./pages/WaitlistPage'));
const MyReferralsPage = lazyRetry(() => import('./pages/my/MyReferralsPage'));
const MyCustomizePage = lazyRetry(() => import('./pages/my/MyCustomizePage'));
const MyFavoritesPage = lazyRetry(() => import('./pages/my/MyFavoritesPage'));
const MyPrizePage = lazyRetry(() => import('./pages/my/MyPrizePage')); // [내 당첨권 · 대표님 12-06 09:01]
const MessagesPage = lazyRetry(() => import('./pages/MessagesPage'));
const NotFoundPage = lazyRetry(() => import('./pages/NotFoundPage'));
/* ── Lounge Pages ── */
const LoungeIndexPage = lazyRetry(() => import('./pages/community/LoungeIndexPage'));
const LoungePage = lazyRetry(() => import('./pages/community/LoungePage'));
/* ── SEO Dynamic Pages ── */
const BestCategoryPage = lazyRetry(() => import('./pages/seo/BestCategoryPage'));
const NewCategoryPage = lazyRetry(() => import('./pages/seo/NewCategoryPage'));
const RegionLandingPage = lazyRetry(() => import('./pages/seo/RegionLandingPage'));
const RegionCategoryPage = lazyRetry(() => import('./pages/seo/RegionCategoryPage'));
const TagPage = lazyRetry(() => import('./pages/seo/TagPage'));
const NearStationPage = lazyRetry(() => import('./pages/seo/NearStationPage'));

/* [놀쿨 첫 화면 속도] 들어온 주소의 쪽 묶음을 main.tsx 가 React 를 붙이기 전에 미리 받는다(손님이 많이 들어오는 쪽들 · 주소를 바꾸는 코드 아님 — 읽기만) */
const ROUTE_PRELOAD: [string, Preloadable][] = [
  ['/', HomePage],
  ['/clubs', ClubsPage], ['/clubs/:region', RegionalClubsPage], ['/clubs/:region/:slug', ClubDetailPage],
  ['/nights', NightsPage], ['/nights/:slug', NightDetailPage],
  ['/lounges', LoungesPage], ['/lounges/:slug', LoungeDetailPage],
  ['/rooms', RoomsPage], ['/rooms/:region', RegionalRoomsPage], ['/rooms/:region/:slug', RoomDetailPage],
  ['/yojeong', YojeongPage], ['/yojeong/:region', RegionalYojeongPage], ['/yojeong/:region/:slug', YojeongDetailPage],
  ['/hoppa', HoppaPage], ['/hoppa/:slug', HoppaDetailPage],
  ['/magazine', MagazinePage], ['/magazine/:id', MagazineDetailPage],
  ['/guide', GuidePage], ['/guide/ilsan-yojeong', IlsanYojeongGuidePage],
  ['/ranking', RankingPage], ['/community', CommunityPage], ['/search', SearchPage],
  ['/best/:category', BestCategoryPage], ['/new/:category', NewCategoryPage],
  ['/region/:region', RegionLandingPage], ['/region/:region/:category', RegionCategoryPage],
  ['/tag/:tag', TagPage], ['/near/:station', NearStationPage],
];
export function preloadRoute(pathname: string): Promise<unknown> | null {
  const hit = ROUTE_PRELOAD.find(([pattern]) => matchPath({ path: pattern, end: true }, pathname));
  return hit ? hit[1].preload() : null;
}
setRoutePreloader(preloadRoute);

function PageLoading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-neon-primary border-t-transparent" />
    </div>
  );
}

export default function App() {
  const location = useLocation();
  useEffect(() => { installVisitorTracker(); }, []);
  useEffect(() => installMonthlyEvent(), []);
  useEffect(() => { trackPageView(location.pathname); }, [location.pathname]);
  return (
    <ErrorBoundary resetKey={location.pathname}>
    <Suspense fallback={<PageLoading />}>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />
          {/* Category listing */}
          <Route path="/clubs" element={<ClubsPage />} />
          <Route path="/clubs/:region" element={<RegionalClubsPage />} />
          <Route path="/clubs/:region/:slug" element={<ErrorBoundary resetKey={location.pathname}><ClubDetailPage /></ErrorBoundary>} />
          <Route path="/nights" element={<NightsPage />} />
          <Route path="/nights/:slug" element={<ErrorBoundary resetKey={location.pathname}><NightDetailPage /></ErrorBoundary>} />
          <Route path="/lounges" element={<LoungesPage />} />
          <Route path="/lounges/:slug" element={<ErrorBoundary resetKey={location.pathname}><LoungeDetailPage /></ErrorBoundary>} />
          <Route path="/rooms" element={<RoomsPage />} />
          <Route path="/rooms/:region" element={<RegionalRoomsPage />} />
          <Route path="/rooms/:region/:slug" element={<ErrorBoundary resetKey={location.pathname}><RoomDetailPage /></ErrorBoundary>} />
          <Route path="/yojeong" element={<YojeongPage />} />
          <Route path="/yojeong/:region" element={<RegionalYojeongPage />} />
          <Route path="/yojeong/:region/:slug" element={<ErrorBoundary resetKey={location.pathname}><YojeongDetailPage /></ErrorBoundary>} />
          <Route path="/hoppa" element={<HoppaPage />} />
          <Route path="/hoppa/:slug" element={<ErrorBoundary resetKey={location.pathname}><HoppaDetailPage /></ErrorBoundary>} />
          {/* Interactive */}
          <Route path="/guide" element={<GuidePage />} />
          <Route path="/guide/ilsan-yojeong" element={<IlsanYojeongGuidePage />} />
          <Route path="/quiz" element={<QuizPage />} />
          <Route path="/cafe" element={<CafePage />} />
          <Route path="/roulette" element={<RoulettePage />} />
          <Route path="/vs" element={<VSPage />} />
          <Route path="/ranking" element={<RankingPage />} />
          <Route path="/venue-info" element={<PricePage />} />
          <Route path="/price" element={<Navigate to="/venue-info" replace />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/weekend" element={<WeekendPage />} />
          <Route path="/budget" element={<BudgetPage />} />
          <Route path="/occasion" element={<OccasionPage />} />
          <Route path="/magazine" element={<MagazinePage />} />
          <Route path="/magazine/:id" element={<MagazineDetailPage />} />
          {/* Community */}
          <Route path="/community" element={<CommunityPage />} />
          <Route path="/community/qna" element={<QnAPage />} />
          <Route path="/community/reviews" element={<ReviewsPage />} />
          <Route path="/community/tips" element={<TipsPage />} />
          <Route path="/community/party" element={<PartyPage />} />
          <Route path="/community/free" element={<FreePage />} />
          <Route path="/community/fashion" element={<FashionPage />} />
          <Route path="/community/jogak" element={<JogakPage />} />
          <Route path="/community/guidelines" element={<GuidelinesPage />} />
          <Route path="/community/post/:id" element={<ErrorBoundary resetKey={location.pathname}><PostDetailPage /></ErrorBoundary>} />
          {/* Lounge */}
          <Route path="/lounge" element={<LoungeIndexPage />} />
          <Route path="/lounge/:type" element={<LoungePage />} />
          <Route path="/messages" element={<MessagesPage />} />
          {/* Legal & Info */}
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/privacy-promise" element={<PrivacyPromisePage />} />
          <Route path="/welcome" element={<WelcomePage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/disclaimer" element={<DisclaimerPage />} />
          <Route path="/venue-terms" element={<VenueTermsPage />} />
          <Route path="/safety" element={<SafetyPage />} />
          <Route path="/legal" element={<LegalPage />} />
          <Route path="/help" element={<HelpPage />} />
          {/* Business */}
          <Route path="/for-business" element={<Navigate to="/pricing" replace />} />
          <Route path="/testimonials" element={<TestimonialsPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/demo" element={<DemoPage />} />
          <Route path="/case-studies" element={<CaseStudiesPage />} />
          {/* Misc */}
          <Route path="/status" element={<StatusPage />} />
          <Route path="/referral" element={<ReferralPage />} />
          {/* Lead magnets */}
          <Route path="/lead/nightlife-guide" element={<NightlifeGuidePage />} />
          <Route path="/lead/quiz" element={<LeadQuizPage />} />
          <Route path="/lead/weekly-hot" element={<WeeklyHotPage />} />
          {/* Growth */}
          <Route path="/waitlist" element={<WaitlistPage />} />
          <Route path="/my/referrals" element={<MyReferralsPage />} />
          <Route path="/my/customize" element={<MyCustomizePage />} />
          <Route path="/my/favorites" element={<MyFavoritesPage />} />
          <Route path="/my/prize" element={<MyPrizePage />} />
          <Route path="/hidden" element={<HiddenPage />} />
          <Route path="/gallery" element={<GalleryPage />} />
          <Route path="/events" element={<EventsPage />} />
          <Route path="/print/:slug" element={<PrintPage />} />
          {/* Auth */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route path="/auth/naver-callback" element={<NaverCallbackPage />} />
          <Route path="/setup-nickname" element={<SetupNicknamePage />} />
          {/* Legacy admin (사이트 레이아웃 유지) */}
          <Route path="/dashboard" element={<Navigate to="/" replace />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/billing" element={<BillingPage />} />
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route path="/launch" element={<LaunchPage />} />
          {/* SEO Dynamic Pages */}
          <Route path="/best/:category" element={<BestCategoryPage />} />
          <Route path="/new/:category" element={<NewCategoryPage />} />
          <Route path="/region/:region" element={<RegionLandingPage />} />
          <Route path="/region/:region/:category" element={<RegionCategoryPage />} />
          <Route path="/tag/:tag" element={<TagPage />} />
          <Route path="/near/:station" element={<NearStationPage />} />
          {/* 404 */}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        {/* Admin (사이드바 레이아웃) — 단계 7 */}
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<ModerationPage />} />
          <Route path="venues" element={<VenueManagePage />} />
          <Route path="magazine" element={<MagazineManagePage />} />
          <Route path="media" element={<MediaLibraryPage />} />
          <Route path="seo" element={<SeoOverridesPage />} />
          <Route path="blocks" element={<PageBlocksPage />} />
          <Route path="moderation" element={<ModerationPage />} />
          <Route path="members" element={<MembersPage />} />
          <Route path="stats" element={<StatsPage />} />
          <Route path="visitors" element={<VisitorAnalyticsPage />} />
          <Route path="audit" element={<AuditReportPage />} />
        </Route>
      </Routes>
    </Suspense>
    <RewardToastProvider />
    </ErrorBoundary>
  );
}
