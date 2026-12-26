import NcH1 from '@/components/seo/NcH1';
import PolicySections from '@/components/seo/PolicySections';
import { Link } from '../ui/SafeLink';
import { INFO_PAGES } from '@/data/policy-pages';

/** 짧은 안내 쪽(오픈 체크 · 친구 초대 · 입점 사례 · 가게 인터뷰) — 글은 프리렌더와 한 자리(src/data/policy-pages.mjs INFO_PAGES) */
export default function InfoPage({ path }: { path: keyof typeof INFO_PAGES }) {
  const { h1, lead, sections, links } = INFO_PAGES[path];
  return (
    <div className="min-h-screen bg-neon-bg text-neon-text">
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="mb-8 text-center">
          <NcH1 className="mb-3 text-3xl font-bold md:text-4xl">{h1}</NcH1>
          <p className="text-base leading-[1.7] text-neon-text-muted">{lead}</p>
        </div>
        <PolicySections sections={sections} />
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          {links.map(([label, to], i) => (
            <Link key={to} to={to} className={`inline-flex min-h-[48px] items-center justify-center rounded-xl px-6 text-base font-bold transition hover:opacity-90 ${i === 0 ? 'bg-neon-primary text-white' : 'border border-neon-border bg-neon-surface text-neon-text'}`}>
              {label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
