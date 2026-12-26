import NcH1 from '@/components/seo/NcH1';
import { useParams } from 'react-router-dom';
import { Link } from '../../components/ui/SafeLink';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { venues } from '@/data/venues';
import ManagerBadge from '@/components/venue/ManagerBadge';
import { isListed, sortVenues } from '@/lib/venue-order';
import venueAdded from '@/data/venue-added.json'; // 실은 날(저장소 기록)

const added = venueAdded.added as Record<string, string>;

const catPathMap: Record<string, string> = { club: 'clubs', night: 'nights', lounge: 'lounges', room: 'rooms', yojeong: 'yojeong', hoppa: 'hoppa' };
const catLabelMap: Record<string, string> = { club: '클럽', night: '나이트', lounge: '라운지', room: '룸', yojeong: '요정', hoppa: '호빠' };

function getHref(v: { category: string; region: string; slug: string }) {
  const base = catPathMap[v.category] || v.category;
  return ['club', 'room', 'yojeong'].includes(v.category) ? `/${base}/${v.region}/${v.slug}/` : `/${base}/${v.slug}/`;
}

export default function NewCategoryPage() {
  const { category } = useParams<{ category: string }>();
  const catKey = Object.entries(catPathMap).find(([, v]) => v === category)?.[0] || category || '';
  const catKo = catLabelMap[catKey] || catKey;
  const filtered = sortVenues(venues.filter(v => v.category === catKey && isListed(v)), 'new', {});

  useDocumentMeta(
    `${catKo} ${filtered.length}곳 — 최근에 실은 곳부터`,
    `실려 있는 ${catKo} ${filtered.length}곳을 나중에 실은 곳부터 늘어놓았습니다. 곳마다 위치와 특징을 한 줄로 적었습니다.`
  );

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <NcH1 className="mb-6 text-2xl font-bold">{catKo} {filtered.length}곳 — 최근에 실은 곳부터</NcH1>
      <p className="mb-8 text-base leading-[1.7] text-gray-700">나중에 실은 곳이 먼저 나옵니다. 가게가 문을 연 날이 아니라 이 사이트에 실은 차례입니다.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {filtered.map(v => (
          <Link key={v.id} to={getHref(v)} className="rounded-xl bg-white p-4 shadow-sm transition hover:shadow-md">
            <h2 className="font-semibold"><ManagerBadge slug={v.slug} />{v.nameKo}</h2>
            {added[v.slug] && <p className="mt-0.5 text-sm font-bold text-[#7C3AED]">{Number(added[v.slug].slice(5, 7))}월 {Number(added[v.slug].slice(8, 10))}일에 실음</p>}
            <p className="mt-1 text-sm text-[#444] line-clamp-2">{v.regionKo} · {v.shortDescription}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
