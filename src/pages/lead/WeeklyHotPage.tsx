import NcH1 from '@/components/seo/NcH1';
import { Link } from '../../components/ui/SafeLink';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import hot from '@/data/weekly-hot.json';
import ManagerBadge from '@/components/venue/ManagerBadge';

const CAT: Record<string, string> = { club: '클럽', night: '나이트', lounge: '라운지', room: '룸', yojeong: '요정', hoppa: '호빠' };
const md = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;

/** 숫자 출처 = scripts/gen-weekly-hot.mjs (인기 엔진 주간 기록 두 개의 차이 · 빌드 때마다 새로 만듦) */
export default function WeeklyHotPage() {
  useDocumentMeta(
    '일주일 새 조회가 갑자기 뛴 가게 — 이번 주 열 곳',
    '원래 유명한 곳 말고, 지난주보다 찾는 사람이 갑자기 늘어난 가게만 모았다. 얼마나 늘었는지 숫자까지 적었으니 이번 주 어디로 몰리는지 한눈에 보인다.'
  );
  const top = hot.items[0];

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <NcH1 className="mb-3 text-2xl font-bold text-neon-text md:text-3xl">일주일 새 조회가 갑자기 뛴 가게</NcH1>
      <p className="mb-6 text-base leading-[1.7] text-neon-text">
        원래 유명한 순서가 아니다. {md(hot.prevDate)}보다 {md(hot.date)}에 찾아본 사람이 더 늘어난 순서다. 이번 주는 {top.name}가 {top.up}번 더 열려서 맨 위에 올랐다.
      </p>
      <ol className="space-y-3">
        {hot.items.map((v, i) => (
          <li key={v.slug}>
            <Link to={v.href} className="flex min-h-[44px] items-center gap-4 rounded-xl border border-neon-border bg-neon-surface p-4 hover:border-neon-primary">
              <span className="w-8 shrink-0 text-center text-2xl font-bold text-neon-primary">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block break-keep text-base font-bold text-neon-text"><ManagerBadge slug={v.slug} />{v.name}</span>
                <span className="block text-sm leading-[1.6] text-neon-text-muted">
                  {v.regionKo} {CAT[v.category]}{v.openHours ? ` · ${v.openHours}` : ''}
                </span>
              </span>
              <span className="shrink-0 text-right text-sm font-bold text-neon-text">+{v.up}번</span>
            </Link>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-base leading-[1.7] text-neon-text">
        숫자는 가게 쪽을 연 횟수를 28일씩 세어 지난 기록과 뺀 값이다. 일주일마다 새로 세니 다음 주에는 순서가 바뀐다. 많이 찾는 순서 그대로 보고 싶으면 랭킹으로 가면 된다.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link to="/ranking" className="inline-flex min-h-[44px] items-center rounded-xl bg-neon-primary px-5 py-3 text-base font-bold text-white">
          28일 전체 순위 보기
        </Link>
        <Link to="/weekend" className="inline-flex min-h-[44px] items-center rounded-xl border border-neon-border px-5 py-3 text-base font-bold text-neon-text">
          이번 주말 갈 곳
        </Link>
      </div>
    </div>
  );
}
