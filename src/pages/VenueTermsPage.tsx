import NcH1 from '@/components/seo/NcH1';
import PolicySections from '@/components/seo/PolicySections';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import KakaoIdCopy from '@/components/feedback/KakaoIdCopy';
import { VENUE_TERMS, POLICY_FIXED } from '@/data/policy-pages';

export default function VenueTermsPage() {
  useDocumentMeta('업소 등록 및 게재 약관', '업소 게재 조건·환불 정책·삭제 기준 명시. 신청 절차, 콘텐츠 검수 기준, 부적절 게시물 처리, 분쟁 시 환불·중재 절차까지. 가게 등록 전에 반드시 읽으세요.');
  return (
    <div className="min-h-screen bg-neon-bg text-neon-text">
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="mb-8 text-center">
          <NcH1 className="mb-3 text-3xl font-bold md:text-4xl">업소 게재 약관</NcH1>
          <p className="text-base text-neon-text-muted">최종 수정일: {POLICY_FIXED}</p>
        </div>

        {/* [상위89-1 · 2026-12-13] 「입점 문의하기」가 우리 것이 아닌 메일 주소(neon.com)로 가고 있었다 → 실제 문의 창구(카카오톡 아이디 복사)로 */}
        <div className="mb-8 rounded-2xl border border-violet-500/20 bg-neon-primary-light/5 p-5 md:p-8">
          <h2 className="mb-2 text-lg font-bold text-neon-primary-light">가게를 운영하시나요?</h2>
          <p className="mb-4 text-base leading-[1.7] text-neon-text">
            놀쿨에 가게를 올리고 싶으시면 카카오톡으로 문의해 주세요. 신청하기 전에 아래 약관을 먼저 확인해 주세요.
          </p>
          <div className="text-neon-text-muted">
            <KakaoIdCopy statusColor="inherit" align="start" />
          </div>
        </div>

        <PolicySections sections={VENUE_TERMS} numbered />

        <div className="mt-8 rounded-xl border border-neon-border bg-neon-surface p-5 text-center">
          <p className="mb-3 text-base leading-[1.7] text-neon-text-muted">입점 문의는 카카오톡으로 받습니다.</p>
          <div className="text-neon-text-muted">
            <KakaoIdCopy statusColor="inherit" />
          </div>
        </div>
      </div>
    </div>
  );
}
