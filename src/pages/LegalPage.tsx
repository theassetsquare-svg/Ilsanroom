import NcH1 from '@/components/seo/NcH1';
import PolicySections from '@/components/seo/PolicySections';
import { Link } from '../components/ui/SafeLink';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { LEGAL } from '@/data/policy-pages';

const RELATED: [string, string][] = [['개인정보처리방침', '/privacy/'], ['이용약관', '/terms/'], ['면책조항', '/disclaimer/'], ['안전 가이드', '/safety/']];

export default function LegalPage() {
  useDocumentMeta('법적 준수 안내 — 정보통신망법·청소년보호법·개인정보보호법', '지키는 국내 법령과 운영 원칙입니다. 청소년 보호, 콘텐츠 검수, 개인정보 처리, 신고 창구까지 적었습니다.');
  return (
    <div className="min-h-screen bg-neon-bg text-neon-text">
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="mb-8 text-center">
          <NcH1 className="mb-3 text-3xl font-bold md:text-4xl">법적 준수 안내</NcH1>
          <p className="text-base leading-[1.7] text-neon-text-muted">지키는 국내 법령과 운영 원칙입니다. 만 19세 이상을 대상으로 하며, 꾸민 통계와 가짜 후기를 싣지 않고, 매장 알선 · 중개를 하지 않습니다.</p>
        </div>
        <PolicySections sections={LEGAL} />
        <nav aria-label="관련 안내" className="mt-8 grid gap-2 sm:grid-cols-2">
          {RELATED.map(([label, to]) => (
            <Link key={to} to={to} className="flex min-h-[48px] items-center justify-between rounded-xl border border-neon-border bg-neon-surface px-4 text-base font-bold text-neon-text">
              {label}<span aria-hidden="true">→</span>
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
