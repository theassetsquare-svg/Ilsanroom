import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import InfoPage from '@/components/seo/InfoPage';

export default function LaunchChecklistPage() {
  useDocumentMeta('오픈 전 마지막 체크', '가게를 올리기 전에 챙길 것 다섯 가지와 올린 뒤에 할 일을 정리했습니다.');
  return <InfoPage path="/launch" />;
}
