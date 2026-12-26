import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import InfoPage from '@/components/seo/InfoPage';

export default function ReferralPage() {
  useDocumentMeta('친구 초대 — 한 명이 가입하면 15점', '내 주소로 친구를 초대하면 이번 달 점수가 쌓입니다. 친구가 가입하고 글이나 댓글을 하나 쓰면 15점입니다.');
  return <InfoPage path="/referral" />;
}
