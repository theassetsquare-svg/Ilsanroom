import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import NcH1 from '@/components/seo/NcH1';
import KakaoIdCopy from '@/components/feedback/KakaoIdCopy';
import { Link } from '../../components/ui/SafeLink';

export default function OnboardingPage() {
  useDocumentMeta('입점 신청 안내 — 문의부터 등록까지 3단계', '놀쿨에 가게를 올리고 싶은 분을 위한 안내입니다. 카카오톡으로 문의하고 상호명·주소·연락처·사진을 보내 주시면, 검토한 뒤 등록을 마쳤는지 알려 드립니다.');

  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <NcH1 className="text-2xl font-bold text-center mb-2" style={{ color: '#111' }}>입점 신청 안내</NcH1>
      <p className="text-center text-base mb-8" style={{ color: '#555', lineHeight: 1.7 }}>놀쿨에 가게를 올리고 싶으시면 아래 아이디로 문의해 주세요.</p>

      {/* 카톡 문의 — 아이디를 누르면 복사된다(글자뿐이라 눌러서 문의할 길이 없었다 · 2026-12-13 길 걷기) */}
      <div className="rounded-2xl border p-8 text-center mb-6" style={{ borderColor: '#E5E7EB', backgroundColor: '#FFFFFF' }}>
        <p className="text-lg font-bold mb-4" style={{ color: '#111' }}>카카오톡으로 문의</p>
        <KakaoIdCopy statusColor="#555" />
      </div>

      {/* 안내 */}
      <div className="rounded-2xl border p-6 mb-6" style={{ borderColor: '#E5E7EB', backgroundColor: '#F9FAFB' }}>
        <h2 className="text-base font-bold mb-3" style={{ color: '#111' }}>입점 절차</h2>
        <div className="space-y-3 text-base" style={{ color: '#555', lineHeight: 1.7 }}>
          <div className="flex items-center gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white" style={{ backgroundColor: '#8B5CF6' }}>1</span>
            <span>카카오톡 besta12로 문의</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white" style={{ backgroundColor: '#8B5CF6' }}>2</span>
            <span>가게 정보 전달 (상호명, 주소, 연락처, 사진)</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white" style={{ backgroundColor: '#8B5CF6' }}>3</span>
            <span>검토 후 등록 완료 안내</span>
          </div>
        </div>
      </div>

      <p className="text-xs text-center mb-6" style={{ color: '#767676' }}>카드 결제 서비스는 준비 중입니다.</p>

      <Link to="/" className="block w-full rounded-xl py-3 text-center text-sm font-bold text-white" style={{ backgroundColor: '#8B5CF6', minHeight: 48 }}>
        홈으로 돌아가기
      </Link>
    </div>
  );
}
