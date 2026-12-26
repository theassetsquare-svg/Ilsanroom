import NcH1 from '@/components/seo/NcH1';
import PolicySections from '@/components/seo/PolicySections';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { PRIVACY, PRIVACY_INTRO, POLICY_FIXED } from '@/data/policy-pages';

export default function PrivacyPage() {
  useDocumentMeta('개인정보 수집·이용·파기 안내', '수집 항목·보유 기간·제3자 제공 여부 투명 공개. 개인정보보호법 준수, SSL 암호화, 자동 파기 정책, 회원 탈퇴 시 즉시 삭제. 안전하고 투명한 데이터 처리 방침 전문 공시.');
  return (
    <div className="min-h-screen bg-neon-bg text-neon-text">
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="mb-8 text-center">
          <NcH1 className="mb-3 text-3xl font-bold md:text-4xl">개인정보처리방침</NcH1>
          <p className="text-base leading-[1.7] text-neon-text-muted">시행일: 2026년 3월 14일<br />최종 수정일: {POLICY_FIXED}</p>
        </div>
        <p className="mb-8 rounded-2xl border border-violet-500/20 bg-neon-primary-light/5 p-5 text-base leading-[1.7] text-neon-text md:p-8">{PRIVACY_INTRO}</p>
        <PolicySections sections={PRIVACY} numbered />
        <p className="mt-8 rounded-xl border border-neon-border bg-neon-surface p-5 text-center text-base leading-[1.7] text-neon-text-muted">
          방침에 대해 궁금한 점은 <span className="font-bold text-neon-primary-light">카카오톡 besta12</span>로 물어봐 주세요.
        </p>
      </div>
    </div>
  );
}
