import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import InfoPage from '@/components/seo/InfoPage';

export default function TestimonialsPage() {
  useDocumentMeta('가게 인터뷰 — 사장님 이야기를 기다립니다', '아직 실은 인터뷰가 없습니다. 신청하는 법과 싣지 않는 것을 적었습니다.');
  return <InfoPage path="/testimonials" />;
}
