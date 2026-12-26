// 가게마다 사람이 확인해 따로 쓴 글(src/data/venue-own-text.json)이 있는 쪽 — 틀 문장 대신 그 글만 보여 준다.
// closed('closed' 폐업 확인 · 'unclear' 폐업 기록)인 가게는 예약 · 찜 · 행사 띠 없이 안내만 둔다. 검색용 판(prerender-seo)도 같은 자료를 읽는다.
import { lazy, Suspense, useState } from 'react';
import { Link } from '../ui/SafeLink';
import Breadcrumb from '@/components/layout/Breadcrumb';
import VenueHero from '@/components/venue/VenueHero';
import VenueGallery from '@/components/venue/VenueGallery';
import RelatedVenues30 from '@/components/venue/RelatedVenues30';
import ShareButtons from '@/components/interactive/ShareButtons';
import { isAdVenue, regionLabel } from '@/lib/venue-order';
import type { Venue } from '@/types';
import type { OwnText } from '@/lib/venue-own-text';

const VenueReportModal = lazy(() => import('@/components/venue/VenueReportModal'));

interface Props {
  venue: Venue;
  own: OwnText;
  categoryLabel: string;
  categoryPath: string;
  regionKo: string;
  regionPath: string;
}

export default function OwnTextVenue({ venue, own, categoryLabel, categoryPath, regionKo, regionPath }: Props) {
  const [reportOpen, setReportOpen] = useState(false);
  const closed = !!own.closed;

  return (
    <div className="bg-neon-bg">
      <section className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6">
        <Breadcrumb items={[
          { label: categoryLabel, href: categoryPath },
          ...(venue.nameKo.includes(regionKo) ? [] : [{ label: regionKo, href: regionPath }]),
          { label: venue.nameKo },
        ]} />
      </section>

      <VenueHero name={venue.nameKo} category={venue.category} regionLabel={regionLabel(venue)} slug={venue.slug} isAd={isAdVenue(venue)} />

      <article className="mx-auto max-w-[760px] px-4 sm:px-6">
        <p className="mt-4 rounded-2xl border border-[#111] bg-white p-4 text-[16px] font-bold text-[#111]" style={{ lineHeight: 1.75 }} data-venue-answer>
          {own.answer}
        </p>

        {venue.address && (
          <p className="mt-4 text-[15px] text-neon-text" style={{ lineHeight: 1.7 }}>
            <strong>{own.closed === 'closed' ? '예전 위치' : own.closed ? '알려진 주소' : '주소'}</strong> {venue.address}
            {!closed && venue.nearbyStation ? ` · 가까운 역 ${venue.nearbyStation.replace(/역$/, '')}역` : ''}
          </p>
        )}

        {own.sections.map((s) => (
          <section key={s.h} className="mt-8">
            <h2 className="text-lg font-bold text-neon-text">{s.h}</h2>
            {s.p.map((p) => (
              <p key={p} className="mt-3 text-[16px] text-neon-text" style={{ lineHeight: 1.8 }}>{p}</p>
            ))}
          </section>
        ))}

        <section className="mt-8">
          <h2 className="text-lg font-bold text-neon-text">많이 묻는 것</h2>
          <dl>
            {own.faq.map((f) => (
              <div key={f.q} className="mt-4">
                <dt className="text-[16px] font-bold text-neon-text">{f.q}</dt>
                <dd className="mt-1 text-[16px] text-neon-text" style={{ lineHeight: 1.8 }}>{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <p className="mt-8">
          <Link to={categoryPath} className="inline-flex items-center text-base font-bold text-[#6D28D9] underline underline-offset-4" style={{ minHeight: 48 }}>
            {categoryLabel} 전체 목록에서 다른 곳 고르기 →
          </Link>
        </p>
        <div data-read-end aria-hidden="true" />
      </article>

      {!closed && (
        <section className="mx-auto max-w-[1200px] px-4 pt-8 sm:px-6">
          <VenueGallery slug={venue.slug} name={venue.nameKo} />
        </section>
      )}

      <section className="mx-auto max-w-[760px] px-4 pt-6 sm:px-6">
        <ShareButtons title={venue.nameKo} description={own.answer} />
      </section>

      <RelatedVenues30 venue={venue} />

      <section className="mx-auto max-w-[1200px] px-4 pb-8 text-center sm:px-6">
        <button
          type="button"
          onClick={() => setReportOpen(true)}
          className="text-sm text-[#555] underline underline-offset-2"
          style={{ minHeight: 48, padding: '8px 12px' }}
        >
          정보가 다르면 알려 주세요 (신고)
        </button>
      </section>

      {reportOpen && (
        <Suspense fallback={null}>
          <VenueReportModal venueSlug={venue.slug} venueName={venue.nameKo} onClose={() => setReportOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}
