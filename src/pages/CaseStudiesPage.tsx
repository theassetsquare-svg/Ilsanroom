import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import InfoPage from '@/components/seo/InfoPage';

export default function CaseStudiesPage() {
  useDocumentMeta('입점 사례 — 확인된 이야기만 싣는 곳', '아직 실은 사례가 없습니다. 싣기 전에 무엇을 확인하는지, 가게 쪽이 잘 읽히게 하려면 무엇을 챙길지 적었습니다.');
  return <InfoPage path="/case-studies" />;
}
