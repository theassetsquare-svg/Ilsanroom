import { useParams , Navigate } from 'react-router-dom';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import VenueDetailPage from '@/components/venue/VenueDetailPage';
import { getHookingTitle, getHookingDescription } from '@/lib/seo-hooks';
import { getVenueOgImageBySlug } from '@/lib/og-image';
import { pageCardOf, pageCardJpg } from '@/lib/venue-file-ver'; // [나머지86-1] 쪽 카드 표 — 광고 카드가 걸린 나이트 쪽은 og:image 도 그 카드(프리렌더 withPageCard · VenueHero 첫 그림과 같은 파일)
import { getVenueBySlug, getRelatedVenues } from '@/data/venues';

const defaultFaqs = (name: string) => [
  { question: `소셜 댄스 초보자도 ${name}에 갈 수 있나요?`, answer: `물론입니다. 나이트클럽에는 초보자를 위한 간단한 스텝을 알려주는 분위기가 자연스럽게 형성되어 있습니다. 지르박·부르스 같은 기본 스텝만 알아도 충분히 즐길 수 있으며, 현장에서 배우는 분도 많습니다.` },
  { question: `파트너 없이 혼자 가도 되나요?`, answer: `혼자 방문해도 전혀 어색하지 않은 분위기입니다. 홀에서 자연스럽게 댄스 파트너를 만날 수 있고, 파트너 매칭을 도와주는 진행자가 있는 곳도 있습니다.` },
  { question: `라이브 밴드 공연 시간은 언제인가요?`, answer: `보통 저녁 8시~8시 30분경 1부가 시작되고, 밴드 휴식 후 10시경 2부가 진행됩니다. 밴드 구성은 보컬·기타·키보드·드럼·색소폰이 기본이며, 트로트·올드팝·발라드를 주로 연주합니다.` },
  { question: `어떤 연령대가 많고 분위기 매너는 어떤가요?`, answer: `40~60대가 주 고객층이며, 서로 존중하는 매너 문화가 잘 형성되어 있습니다. 댄스 신청 시 고개 숙여 인사하고, 거절당해도 기분 나빠하지 않는 것이 기본 에티켓입니다.` },
  { question: `정장을 꼭 입어야 하나요?`, answer: `필수는 아니지만 깔끔한 복장을 권장합니다. 남성은 셔츠에 슬랙스, 여성은 원피스나 블라우스 차림이 일반적이며, 운동화·반바지·슬리퍼 차림은 분위기에 맞지 않아 지양하는 것이 좋습니다.` },
  { question: `음료 주문 시스템은 어떻게 되나요?`, answer: `테이블 착석 시 웨이터가 주문을 받는 방식이 일반적이며, 양주 세트(양주+안주+믹서)를 주문하는 것이 보편적입니다. 바(Bar) 카운터에서 맥주나 소프트 음료를 개별 구매할 수 있는 곳도 있습니다.` },
  { question: `평일과 주말 분위기 차이가 큰가요?`, answer: `주말(금·토)은 손님이 많아 활기차고 밴드 공연도 풀 세트로 진행되지만, 평일은 비교적 여유로워 댄스 연습이나 조용한 분위기를 원하는 분께 적합합니다.` },
  { question: `막차 이후 귀가 방법은 어떻게 되나요?`, answer: `영업이 새벽까지 이어지는 곳이 많아 끝나고 나면 대중교통 이용이 어려울 수 있습니다. 카카오T 택시·대리운전을 미리 호출하거나, 업소 앞 택시 승강장을 이용하는 것이 일반적입니다.` },
];

export default function NightDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const venue = getVenueBySlug(slug!);
  // [놀쿨12-2 · P39·P40] 훅은 일찍 돌아가기(Navigate) 전에 — 같은 쪽 틀에서 잘못된 주소 → 맞는 주소로 옮길 때 React 오류 #310(훅 수가 달라짐)이 나던 것
  const valid = !!venue && venue.category === 'night';
  // [나머지86-1 · 대표님 2026-11-22 07:25] 쪽 카드(PAGE_CARD · kind 'ad')가 걸린 나이트 쪽(대전원나이트)은 og:image 도 그 카드 파일 — 프리렌더가 박은 값을 수화 뒤 목록용 3줄 판으로 덮어쓰지 않게(룸 틀 일산76-1 과 같은 길)
  const pageCard = valid ? pageCardOf(`/nights/${slug}/`) : null;
  const ogImage = valid ? (pageCard && pageCard.kind === 'ad' ? `https://nolcool.com${pageCardJpg(pageCard.file)}` : getVenueOgImageBySlug(venue!.slug)) : undefined;
  useDocumentMeta(valid ? getHookingTitle(venue!) + '' : '', valid ? getHookingDescription(venue!) : '', ogImage);
  if (!valid || !venue) return <Navigate to="/404" replace />;
  const related = getRelatedVenues(venue, 6);

  // [듀엣93-1 · 대표님 2026-12-27 「대전세븐나이트/대전나이트 모든사이트페이지 광고문의로 전부다 변경해」] 이 쪽에만 있던 담당 머리 카드와 고정 전화 바를 뺐다 — 다른 광고문의 가게와 같은 틀
  return (
    <>
      <VenueDetailPage
        venue={venue}
        categoryLabel="나이트"
        categoryPath="/nights"
        regionKo={venue.regionKo}
        regionPath="/nights"
        detailPath={`/nights/${slug}/`}
        faqs={defaultFaqs(venue.nameKo)}
        related={related}
        relatedHrefFn={(v) => `/nights/${v.slug}/`}
      />
    </>
  );
}
