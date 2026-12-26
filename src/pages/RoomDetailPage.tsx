import { useParams , Navigate } from 'react-router-dom';

import VenueDetailPage from '@/components/venue/VenueDetailPage';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { getHookingTitle, getHookingDescription } from '@/lib/seo-hooks';
import { getVenueOgImageBySlug } from '@/lib/og-image';
import { pageCardOf, pageCardJpg } from '@/lib/venue-file-ver'; // [일산76-1] 쪽 카드 표 — 광고 카드가 걸린 가게 쪽은 og:image 도 그 카드(프리렌더 withPageCard · VenueHero 첫 그림과 같은 파일)
import { getVenueBySlug, getRelatedVenues } from '@/data/venues';

const regionNames: Record<string, string> = {
  gangnam: '강남', hongdae: '홍대', ilsan: '일산', cheongdam: '청담', geondae: '건대',
  suwon: '수원', busan: '부산', daegu: '대구', daejeon: '대전', incheon: '인천', bundang: '분당', anyang: '안양',
};

export default function RoomDetailPage() {
  const { region, slug } = useParams<{ region: string; slug: string }>();
  const venue = getVenueBySlug(slug!);
  // [놀쿨12-2 · P39·P40] 훅은 일찍 돌아가기(Navigate) 전에 — 같은 쪽 틀에서 잘못된 주소 → 맞는 주소로 옮길 때 React 오류 #310(훅 수가 달라짐)이 나던 것
  const valid = !!venue && venue.category === 'room';
  // [일산76-1 · 대표님 2026-11-13 13:30] 쪽 카드(PAGE_CARD · kind 'ad')가 걸린 가게 쪽은 og:image 도 그 카드 파일 — 프리렌더가 박은 값을 수화 뒤 가게 카드(홈·목록용 3줄 판)로 덮어쓰지 않게 한다(호빠 틀의 놀쿨61-1 과 같은 길)
  const pageCard = valid ? pageCardOf(`/rooms/${region}/${slug}/`) : null;
  const ogImage = valid ? (pageCard && pageCard.kind === 'ad' ? `https://nolcool.com${pageCardJpg(pageCard.file)}` : getVenueOgImageBySlug(venue!.slug)) : undefined;
  useDocumentMeta(valid ? getHookingTitle(venue!) + '' : '', valid ? getHookingDescription(venue!) : '', ogImage);
  if (!valid || !venue) return <Navigate to="/404" replace />;

  const regionKo = region ? regionNames[region] || region : '';
  const related = getRelatedVenues(venue, 6);

  return (
    <VenueDetailPage
      venue={venue}
      categoryLabel="룸"
      categoryPath="/rooms"
      regionKo={regionKo}
      regionPath={`/rooms/${region}`}
      detailPath={`/rooms/${region}/${slug}/`}
      related={related}
      relatedHrefFn={(v) => `/rooms/${v.region}/${v.slug}/`}
    />
  );
}
