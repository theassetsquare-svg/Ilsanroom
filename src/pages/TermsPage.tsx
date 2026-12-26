import NcH1 from '@/components/seo/NcH1';
import PolicySections from '@/components/seo/PolicySections';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { TERMS, POLICY_FIXED } from '@/data/policy-pages';

export default function TermsPage() {
  useDocumentMeta('서비스 이용약관', '놀쿨 가입·이용·탈퇴 시 적용되는 회원 권리와 의무 전문. 서비스 운영 정책, 금지 행위, 분쟁 해결, 약관 변경 절차까지 명문화. 입회 전 반드시 확인.');
  return (
    <div className="min-h-screen bg-neon-bg text-neon-text">
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="mb-8 text-center">
          <NcH1 className="mb-3 text-3xl font-bold md:text-4xl">이용약관</NcH1>
          <p className="text-base text-neon-text-muted">최종 수정일: {POLICY_FIXED}</p>
        </div>
        <PolicySections sections={TERMS} />
        <p className="mt-8 rounded-xl border border-neon-border bg-neon-surface p-5 text-center text-base leading-[1.7] text-neon-text-muted">
          약관에 대해 궁금한 점은 <span className="font-bold text-neon-primary-light">theassetsquare@gmail.com</span>으로 물어봐 주세요.
        </p>
      </div>
    </div>
  );
}
