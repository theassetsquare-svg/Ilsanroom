import NcH1 from '@/components/seo/NcH1';
import PolicySections from '@/components/seo/PolicySections';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { DISCLAIMER } from '@/data/policy-pages';

export default function DisclaimerPage() {
  useDocumentMeta('법적 고지 및 면책사항', '본 사이트 정보는 참고 목적이며 법적 보증을 하지 않습니다. 업소 정보 변경 시 책임 한계, 사용자 콘텐츠 면책, 외부 링크 책임 범위까지 안내.');
  return (
    <div className="min-h-screen bg-neon-bg text-neon-text">
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="mb-8 text-center">
          <NcH1 className="mb-3 text-3xl font-bold md:text-4xl">면책조항</NcH1>
          <p className="text-base leading-[1.7] text-neon-text-muted">가게 정보는 참고용이며, 매장을 알선하거나 중개하지 않습니다. 이용하기 전에 읽어 주세요.</p>
        </div>
        <PolicySections sections={DISCLAIMER} />
        <p className="mt-8 text-center text-base text-neon-text-muted">
          문의: <span className="font-bold text-neon-primary-light">theassetsquare@gmail.com</span>
        </p>
      </div>
    </div>
  );
}
