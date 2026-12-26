import type { ReactNode } from 'react';
import NcH1 from '@/components/seo/NcH1';
import { Link } from '../../components/ui/SafeLink';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { RULES } from '@/data/policy-pages'; // 글은 프리렌더와 한 자리(src/data/policy-pages.mjs) · 숫자는 코드로 확인한 지금 동작

function Card({ icon, title, children }: { icon: string; title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-neon-border bg-neon-surface p-5 md:p-6">
      <h2 className="mb-3 flex items-center gap-2 text-xl font-bold"><span aria-hidden="true">{icon}</span>{title}</h2>
      {children}
    </section>
  );
}
function List({ items }: { items: string[] }) {
  return <ul className="list-disc space-y-2 pl-5 text-base leading-[1.7] text-neon-text">{items.map((t) => <li key={t}>{t}</li>)}</ul>;
}
function Rows({ rows }: { rows: { what: string; up: string }[] }) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {rows.map((r) => (
        <li key={r.what} className="flex min-h-[44px] items-center justify-between gap-3 rounded-lg border border-neon-border bg-neon-bg/50 px-4 py-2.5 text-base">
          <span className="text-neon-text">{r.what}</span>
          <span className="shrink-0 font-bold text-neon-primary-light">{r.up}</span>
        </li>
      ))}
    </ul>
  );
}

export default function GuidelinesPage() {
  useDocumentMeta('이것만 지키면 된다, 커뮤니티 규칙', '딱 1가지만 알면 끝, 우리 동네 매너. 홍보 글·욕설·도배·암시 표현은 즉시 차단. 익명 보장하되 기본 매너만 지키면 자유. 신고·블락 1번 누르면 바로 처리.');
  return (
    <div className="min-h-screen bg-neon-bg text-neon-text">
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="mb-8 text-center">
          <NcH1 className="text-3xl font-bold md:text-4xl">커뮤니티 규칙</NcH1>
          <p className="mx-auto mt-3 max-w-2xl text-base leading-[1.7] text-neon-text-muted">모두가 편하게 이야기하기 위해 함께 지키는 규칙입니다.</p>
        </div>

        <div className="space-y-6">
          <Card icon="📜" title="기본 규칙"><List items={RULES.basic} /></Card>
          <Card icon="🚫" title="올리면 안 되는 글"><List items={RULES.banned} /></Card>
          <Card icon="✍️" title="후기 쓰는 법"><List items={RULES.review} /></Card>

          <Card icon="⚖️" title="신고하면 이렇게 됩니다">
            <ol className="space-y-3">
              {RULES.steps.map((s, i) => (
                <li key={s.step} className="flex gap-3 rounded-xl border border-neon-border bg-neon-bg/50 p-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neon-primary text-sm font-bold text-white">{i + 1}</span>
                  <div>
                    <h3 className="text-base font-bold text-neon-text">{s.step}</h3>
                    <p className="mt-0.5 text-base leading-[1.7] text-neon-text">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>

          <Card icon="🌡️" title="밤의 온도">
            <p className="mb-3 text-base leading-[1.7] text-neon-text">내 프로필에 보이는 활동 온도입니다. 36.5도에서 시작합니다.</p>
            <Rows rows={RULES.tempUp} />
            <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {RULES.temps.map((t) => (
                <li key={t.name} className="rounded-lg bg-neon-bg/50 px-3 py-2.5 text-base leading-snug text-neon-text">
                  <span aria-hidden="true">{t.emoji}</span> <b>{t.name}</b>
                  <br />
                  {t.from}도부터
                </li>
              ))}
            </ul>
          </Card>

          <Card icon="👑" title="놀쿨왕 점수">
            <p className="mb-3 text-base leading-[1.7] text-neon-text">
              한 달 동안 모은 점수로 이번 달 놀쿨왕을 정합니다. 기준과 상품은{' '}
              <Link to="/" className="font-bold text-neon-primary underline">홈</Link>의 「이번 달 놀쿨왕」 칸에 있습니다.
            </p>
            <Rows rows={RULES.points} />
          </Card>

          <Card icon="📞" title="물어볼 것이 있으면">
            <p className="mb-4 text-base leading-[1.7] text-neon-text">규칙이 궁금하거나 조치가 잘못됐다고 생각하면 고객센터로 알려 주세요.</p>
            <Link to="/help" className="inline-flex min-h-[48px] items-center rounded-xl bg-neon-primary px-6 text-base font-bold text-white transition hover:opacity-90">
              고객센터 바로가기
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
