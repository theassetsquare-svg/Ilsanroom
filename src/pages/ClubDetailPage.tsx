import { useParams, Navigate } from 'react-router-dom';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import VenueDetailPage from '@/components/venue/VenueDetailPage';
import { getHookingTitle, getHookingDescription } from '@/lib/seo-hooks';
import { getVenueOgImageBySlug } from '@/lib/og-image';
import { getVenueBySlug, getRelatedVenues } from '@/data/venues';

const regionNames: Record<string, string> = {
  gangnam: '강남', hongdae: '홍대', itaewon: '이태원', apgujeong: '압구정', sinchon: '신촌', geondae: '건대',
  busan: '부산', daegu: '대구', daejeon: '대전', incheon: '인천', gwangju: '광주', suwon: '수원', jeju: '제주',
};

export default function ClubDetailPage() {
  const { region, slug } = useParams<{ region: string; slug: string }>();
  const venue = getVenueBySlug(slug!);
  // [놀쿨12-2 · P39·P40] 훅은 일찍 돌아가기(Navigate) 전에 — 같은 쪽 틀에서 잘못된 주소 → 맞는 주소로 옮길 때 React 오류 #310(훅 수가 달라짐)이 나던 것
  const valid = !!venue && venue.category === 'club';
  useDocumentMeta(valid ? getHookingTitle(venue!) + '' : '', valid ? getHookingDescription(venue!) : '', valid ? getVenueOgImageBySlug(venue!.slug) : undefined);
  if (!valid || !venue) return <Navigate to="/404" replace />;
  const regionKo = regionNames[region!] || region!;
  const related = getRelatedVenues(venue, 6);

  return (
    <VenueDetailPage
      venue={venue}
      categoryLabel="클럽"
      categoryPath="/clubs"
      regionKo={regionKo}
      regionPath={`/clubs/${region}`}
      detailPath={`/clubs/${region}/${slug}/`}
      related={related}
      relatedHrefFn={(v) => `/clubs/${v.region}/${v.slug}/`}
    />
  );
}
