import NcH1 from '@/components/seo/NcH1';
import { Link } from '../components/ui/SafeLink';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';

/**
 * 가게 관리 화면 미리보기 — 가짜 통계/후기 일괄 제거.
 * 실제 화면 갈무리/짧은 영상이 준비되는 대로 다시 게시한다.
 * [상위89-1 · 2026-12-13] 없는 화면을 있는 것처럼 적은 제목 · 설명을 사실대로 고쳤다(가짜 0).
 *   공개 쪽에 있던 「관리자 진입」 단추는 뺐다 — 가게를 올리려는 분이 누르면 로그인 화면에서 막힌다(운영자는 /admin 주소로 직접 간다).
 */
export default function DemoPage() {
  useDocumentMeta(
    '가게 관리 화면, 지금 볼 수 있나요? 아직 열지 않았습니다',
    '가게 관리 화면 미리보기는 지금 볼 수 없습니다. 지어낸 예시 숫자로 꾸민 화면을 내렸고, 실제 화면이 준비되면 이 쪽에 올립니다. 입점 신청은 카카오톡 문의로 받습니다.'
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 text-center">
      <NcH1 className="text-2xl font-extrabold text-neon-text mb-3">가게 관리 화면 미리보기</NcH1>
      <p className="text-sm text-neon-text-muted mb-6 leading-relaxed">
        가게 관리 화면 미리보기는 지금 볼 수 없습니다.
        <br />
        지어낸 예시 숫자로 꾸민 화면을 내렸고, 실제 화면이 준비되면 이 쪽에 올립니다.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/onboarding"
          className="inline-flex items-center rounded-full bg-neon-primary px-5 py-2 text-sm font-semibold text-white"
          style={{ minHeight: 48 }}
        >
          입점 신청 안내
        </Link>
        <Link
          to="/venue-terms"
          className="inline-flex items-center rounded-full border border-neon-border px-5 py-2 text-sm text-neon-text"
          style={{ minHeight: 48 }}
        >
          게재 약관
        </Link>
      </div>
    </div>
  );
}
